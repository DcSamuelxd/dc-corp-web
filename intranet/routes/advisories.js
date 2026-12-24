const express = require('express');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const { db } = require('../lib/db');
const { advisoriesDir, uploadAdvisory } = require('../lib/config');
const { authMiddleware, adminOnly, forbidSolMusic } = require('../lib/auth');

const router = express.Router();
router.use('/intranet/api/admin/advisories', authMiddleware, forbidSolMusic);

function dbAll(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows || [])));
  });
}

function dbGet(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row || null)));
  });
}

function dbRun(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

async function attachAdvisoryFiles(rows) {
  if (!rows || !rows.length) return [];
  const ids = rows.map(r => r.id);
  const placeholders = ids.map(() => '?').join(',');
  const files = await dbAll(
    `SELECT * FROM advisory_files WHERE advisory_id IN (${placeholders}) ORDER BY id ASC`,
    ids
  );
  const map = {};
  files.forEach(f => {
    if (!map[f.advisory_id]) map[f.advisory_id] = { delivered: [], ready: [] };
    if (f.category === 'ready') map[f.advisory_id].ready.push(f);
    else map[f.advisory_id].delivered.push(f);
  });
  return rows.map(r => ({
    ...r,
    delivered_files: map[r.id] ? map[r.id].delivered : [],
    ready_files: map[r.id] ? map[r.id].ready : []
  }));
}

router.get('/intranet/api/advisories', authMiddleware, adminOnly, async (req, res) => {
  try {
    const rows = await dbAll(`SELECT * FROM academic_advisories ORDER BY updated_at DESC, id DESC`);
    const enriched = await attachAdvisoryFiles(rows);
    res.json(enriched);
  } catch {
    res.status(500).json({ error: 'No se pudieron cargar las asesorías académicas' });
  }
});

router.post('/intranet/api/advisories', authMiddleware, adminOnly, async (req, res) => {
  try {
    const b = req.body || {};
    if (!b.client_name || !b.topic) {
      return res.status(400).json({ error: 'Cliente/grupo y tema son obligatorios' });
    }
    const token = crypto.randomBytes(6).toString('hex');
    const pct = Math.max(0, Math.min(100, Number(b.progress_pct ?? 25) || 0));
    const result = await dbRun(
      `INSERT INTO academic_advisories (
        access_token, client_name, client_phone, topic,
        delivered_material, requirements, ready_material,
        status, progress_pct, due_date, project_url, files_unlocked, balance_note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        token,
        String(b.client_name).trim(),
        String(b.client_phone || '').trim(),
        String(b.topic).trim(),
        String(b.delivered_material || '').trim(),
        String(b.requirements || '').trim(),
        String(b.ready_material || '').trim(),
        String(b.status || 'En progreso').trim(),
        pct,
        String(b.due_date || '').trim(),
        String(b.project_url || '').trim(),
        b.files_unlocked ? 1 : 0,
        String(b.balance_note || '').trim()
      ]
    );
    const created = await dbGet(`SELECT * FROM academic_advisories WHERE id = ?`, [result.lastID]);
    const [enriched] = await attachAdvisoryFiles([created]);
    res.json(enriched);
  } catch {
    res.status(500).json({ error: 'No se pudo registrar la asesoría' });
  }
});

router.put('/intranet/api/advisories/:id', authMiddleware, adminOnly, async (req, res) => {
  try {
    const b = req.body || {};
    if (!b.client_name || !b.topic) {
      return res.status(400).json({ error: 'Cliente/grupo y tema son obligatorios' });
    }
    const pct = Math.max(0, Math.min(100, Number(b.progress_pct ?? 0) || 0));
    await dbRun(
      `UPDATE academic_advisories SET
        client_name = ?, client_phone = ?, topic = ?,
        delivered_material = ?, requirements = ?, ready_material = ?,
        status = ?, progress_pct = ?, due_date = ?, project_url = ?, files_unlocked = ?, balance_note = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [
        String(b.client_name).trim(),
        String(b.client_phone || '').trim(),
        String(b.topic).trim(),
        String(b.delivered_material || '').trim(),
        String(b.requirements || '').trim(),
        String(b.ready_material || '').trim(),
        String(b.status || 'En progreso').trim(),
        pct,
        String(b.due_date || '').trim(),
        String(b.project_url || '').trim(),
        b.files_unlocked ? 1 : 0,
        String(b.balance_note || '').trim(),
        Number(req.params.id)
      ]
    );
    const updated = await dbGet(`SELECT * FROM academic_advisories WHERE id = ?`, [Number(req.params.id)]);
    if (!updated) return res.status(404).json({ error: 'Asesoría no encontrada' });
    const [enriched] = await attachAdvisoryFiles([updated]);
    res.json(enriched);
  } catch {
    res.status(500).json({ error: 'No se pudo actualizar la asesoría' });
  }
});

router.patch('/intranet/api/advisories/:id/unlock', authMiddleware, adminOnly, async (req, res) => {
  try {
    const unlocked = req.body && req.body.files_unlocked ? 1 : 0;
    await dbRun(
      `UPDATE academic_advisories SET files_unlocked = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [unlocked, Number(req.params.id)]
    );
    const updated = await dbGet(`SELECT * FROM academic_advisories WHERE id = ?`, [Number(req.params.id)]);
    if (!updated) return res.status(404).json({ error: 'Asesoría no encontrada' });
    const [enriched] = await attachAdvisoryFiles([updated]);
    res.json(enriched);
  } catch {
    res.status(500).json({ error: 'No se pudo actualizar el estado de liberación' });
  }
});

router.post('/intranet/api/advisories/:id/files', authMiddleware, adminOnly, (req, res) => {
  uploadAdvisory.array('files', 50)(req, res, async (uploadErr) => {
    if (uploadErr) {
      return res.status(400).json({ error: uploadErr.message || 'Archivo no permitido o límite excedido' });
    }
    try {
      const advId = Number(req.params.id);
      const adv = await dbGet(`SELECT id FROM academic_advisories WHERE id = ?`, [advId]);
      if (!adv) return res.status(404).json({ error: 'Asesoría no encontrada' });

      const category = req.body && req.body.category === 'ready' ? 'ready' : 'delivered';
      const uploaded = Array.isArray(req.files) ? req.files : [];
      const inserted = [];
      for (const f of uploaded) {
        const r = await dbRun(
          `INSERT INTO advisory_files (advisory_id, category, file_name, original_name, file_size) VALUES (?, ?, ?, ?, ?)`,
          [advId, category, f.filename, f.originalname || f.filename, Number(f.size || 0)]
        );
        const row = await dbGet(`SELECT * FROM advisory_files WHERE id = ?`, [r.lastID]);
        if (row) inserted.push(row);
      }
      await dbRun(`UPDATE academic_advisories SET updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [advId]);
      res.json(inserted);
    } catch {
      res.status(500).json({ error: 'No se pudieron subir los archivos' });
    }
  });
});

router.delete('/intranet/api/advisories/:id/files/:fileId', authMiddleware, adminOnly, async (req, res) => {
  try {
    const advId = Number(req.params.id);
    const fileId = Number(req.params.fileId);
    const row = await dbGet(`SELECT * FROM advisory_files WHERE id = ? AND advisory_id = ?`, [fileId, advId]);
    if (!row) return res.status(404).json({ error: 'Archivo no encontrado' });

    const fullPath = path.join(advisoriesDir, row.file_name);
    fs.unlink(fullPath, () => {});
    await dbRun(`DELETE FROM advisory_files WHERE id = ?`, [fileId]);
    await dbRun(`UPDATE academic_advisories SET updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [advId]);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'No se pudo eliminar el archivo' });
  }
});

router.delete('/intranet/api/advisories/:id', authMiddleware, adminOnly, async (req, res) => {
  try {
    const advId = Number(req.params.id);
    const files = await dbAll(`SELECT file_name FROM advisory_files WHERE advisory_id = ?`, [advId]);
    files.forEach(f => fs.unlink(path.join(advisoriesDir, f.file_name), () => {}));
    await dbRun(`DELETE FROM advisory_files WHERE advisory_id = ?`, [advId]);
    await dbRun(`DELETE FROM academic_advisories WHERE id = ?`, [advId]);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'No se pudo eliminar la asesoría' });
  }
});

router.get('/intranet/api/public/advisory/:token', async (req, res) => {
  try {
    const token = String(req.params.token || '').trim();
    const row = await dbGet(
      `SELECT id, topic, client_name, delivered_material, requirements, ready_material, status, progress_pct, due_date, project_url, files_unlocked, balance_note, updated_at
       FROM academic_advisories WHERE access_token = ?`,
      [token]
    );
    if (!row) return res.status(404).json({ error: 'Enlace de avance no encontrado' });
    const unlocked = Boolean(row.files_unlocked);
    const files = await dbAll(`SELECT id, category, original_name, file_size FROM advisory_files WHERE advisory_id = ? ORDER BY id ASC`, [row.id]);
    const mapDelivered = f => ({
      id: f.id,
      original_name: f.original_name,
      file_size: f.file_size,
      url: `/intranet/api/public/advisory/${encodeURIComponent(token)}/file/${f.id}`
    });
    const mapReady = f => ({
      id: f.id,
      original_name: f.original_name,
      file_size: f.file_size,
      locked: !unlocked,
      url: unlocked ? `/intranet/api/public/advisory/${encodeURIComponent(token)}/file/${f.id}` : null
    });
    res.json({
      topic: row.topic,
      client_name: row.client_name,
      delivered_material: row.delivered_material,
      requirements: row.requirements,
      ready_material: row.ready_material,
      status: row.status,
      progress_pct: row.progress_pct,
      due_date: row.due_date,
      project_url: row.project_url || '',
      files_unlocked: unlocked,
      balance_note: row.balance_note || '',
      updated_at: row.updated_at,
      delivered_files: files.filter(f => f.category !== 'ready').map(mapDelivered),
      ready_files: files.filter(f => f.category === 'ready').map(mapReady)
    });
  } catch {
    res.status(500).json({ error: 'No se pudo consultar el avance' });
  }
});

router.get('/intranet/api/public/advisory/:token/file/:fileId', async (req, res) => {
  try {
    const token = String(req.params.token || '').trim();
    const fileId = Number(req.params.fileId);
    const adv = await dbGet(`SELECT id, files_unlocked FROM academic_advisories WHERE access_token = ?`, [token]);
    if (!adv) return res.status(404).send('No encontrado');

    const fileRow = await dbGet(`SELECT * FROM advisory_files WHERE id = ? AND advisory_id = ?`, [fileId, adv.id]);
    if (!fileRow) return res.status(404).send('Archivo no encontrado');
    if (fileRow.category === 'ready' && !adv.files_unlocked) {
      return res.status(403).send('Entregables bloqueados hasta confirmar la cancelación del saldo restante.');
    }

    const fullPath = path.join(advisoriesDir, fileRow.file_name);
    if (!fs.existsSync(fullPath)) return res.status(404).send('Archivo no disponible');

    const forceDownload = req.query.download === '1';
    const ext = path.extname(fileRow.original_name || '').toLowerCase();
    const inlineExts = ['.pdf', '.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg', '.mp4', '.mov', '.webm', '.txt'];
    if (forceDownload || !inlineExts.includes(ext)) {
      return res.download(fullPath, fileRow.original_name);
    }
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(fileRow.original_name)}"`);
    return res.sendFile(fullPath);
  } catch {
    res.status(500).send('Error al servir archivo');
  }
});

module.exports = router;
