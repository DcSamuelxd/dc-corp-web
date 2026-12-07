const express = require('express');
const crypto = require('crypto');
const { db } = require('../lib/db');
const { authMiddleware, adminOnly } = require('../lib/auth');

const router = express.Router();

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

router.get('/intranet/api/advisories', authMiddleware, adminOnly, async (req, res) => {
  try {
    const rows = await dbAll(`SELECT * FROM academic_advisories ORDER BY updated_at DESC, id DESC`);
    res.json(rows);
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
        status, progress_pct, due_date
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
        String(b.due_date || '').trim()
      ]
    );
    const created = await dbGet(`SELECT * FROM academic_advisories WHERE id = ?`, [result.lastID]);
    res.json(created);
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
        status = ?, progress_pct = ?, due_date = ?, updated_at = CURRENT_TIMESTAMP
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
        Number(req.params.id)
      ]
    );
    const updated = await dbGet(`SELECT * FROM academic_advisories WHERE id = ?`, [Number(req.params.id)]);
    if (!updated) return res.status(404).json({ error: 'Asesoría no encontrada' });
    res.json(updated);
  } catch {
    res.status(500).json({ error: 'No se pudo actualizar la asesoría' });
  }
});

router.delete('/intranet/api/advisories/:id', authMiddleware, adminOnly, async (req, res) => {
  try {
    await dbRun(`DELETE FROM academic_advisories WHERE id = ?`, [Number(req.params.id)]);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'No se pudo eliminar la asesoría' });
  }
});

router.get('/intranet/api/public/advisory/:token', async (req, res) => {
  try {
    const row = await dbGet(
      `SELECT topic, client_name, delivered_material, requirements, ready_material, status, progress_pct, due_date, updated_at
       FROM academic_advisories WHERE access_token = ?`,
      [String(req.params.token || '').trim()]
    );
    if (!row) return res.status(404).json({ error: 'Enlace de avance no encontrado' });
    res.json(row);
  } catch {
    res.status(500).json({ error: 'No se pudo consultar el avance' });
  }
});

module.exports = router;
