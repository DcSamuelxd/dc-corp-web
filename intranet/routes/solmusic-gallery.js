const express = require('express');
const path = require('path');
const fs = require('fs');
const { galleryDir, uploadGallery } = require('../lib/config');
const { db } = require('../lib/db');
const { authMiddleware, staffOnly } = require('../lib/auth');

const router = express.Router();
const seededGalleryDir = path.join(__dirname, '..', 'public', 'assets', 'gallery');

// Servir imágenes públicas de la galería Sol Music
router.get('/intranet/api/public/solmusic/gallery/file/:filename', (req, res) => {
  const safeName = path.basename(req.params.filename || '');
  if (!safeName || safeName === '.' || safeName === '..') {
    return res.status(400).json({ error: 'Nombre de archivo inválido' });
  }
  const uploadedPath = path.join(galleryDir, safeName);
  const seededPath = path.join(seededGalleryDir, safeName);
  const fullPath = fs.existsSync(uploadedPath) ? uploadedPath : (fs.existsSync(seededPath) ? seededPath : null);
  if (!fullPath) {
    return res.status(404).json({ error: 'Imagen no encontrada' });
  }
  res.setHeader('Cache-Control', 'public, max-age=86400');
  return res.sendFile(fullPath);
});

// Listar galería pública de Sol Music
router.get('/intranet/api/public/solmusic/gallery', (req, res) => {
  db.all(
    `SELECT id, section, title, file_name, sort_order, created_by, created_at
     FROM solmusic_gallery
     ORDER BY sort_order ASC, id ASC`,
    [],
    (err, rows) => {
      if (err) return res.status(500).json({ error: 'Error cargando galería' });
      const list = Array.isArray(rows) ? rows : [];
      const photos = list.map((r) => ({
        id: r.id,
        section: r.section || 'Filarmónico',
        title: r.title || '',
        sort_order: Number(r.sort_order || 0),
        url: `/intranet/api/public/solmusic/gallery/file/${encodeURIComponent(r.file_name)}`,
        created_at: r.created_at
      }));
      const sectionSet = new Set();
      photos.forEach((p) => { if (p.section) sectionSet.add(p.section); });
      return res.json({
        sections: Array.from(sectionSet),
        photos
      });
    }
  );
});

// Subir foto a la galería (Docentes Sol Music y Admin)
router.post('/intranet/api/admin/solmusic/gallery', authMiddleware, staffOnly, uploadGallery.single('photo'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Selecciona una imagen válida (.jpg, .jpeg, .png, .webp)' });
  }
  const rawSection = String((req.body && req.body.section) || '').trim();
  const section = rawSection ? rawSection.slice(0, 60) : 'Filarmónico';
  const title = String((req.body && req.body.title) || '').trim().slice(0, 120);

  db.get(`SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_order FROM solmusic_gallery`, [], (mErr, mRow) => {
    const nextOrder = (!mErr && mRow && Number(mRow.next_order)) ? Number(mRow.next_order) : 1;
    db.run(
      `INSERT INTO solmusic_gallery (section, title, file_name, sort_order, created_by) VALUES (?, ?, ?, ?, ?)`,
      [section, title, req.file.filename, nextOrder, req.user.id],
      function (err) {
        if (err) {
          try { fs.unlinkSync(path.join(galleryDir, req.file.filename)); } catch {}
          return res.status(500).json({ error: 'No se pudo guardar la foto en la base de datos' });
        }
        return res.status(201).json({
          id: this.lastID,
          section,
          title,
          sort_order: nextOrder,
          file_name: req.file.filename,
          url: `/intranet/api/public/solmusic/gallery/file/${encodeURIComponent(req.file.filename)}`
        });
      }
    );
  });
});

// Reordenar fotos de la galería (Docentes Sol Music y Admin)
router.put('/intranet/api/admin/solmusic/gallery/reorder', authMiddleware, staffOnly, (req, res) => {
  const body = req.body || {};
  let updates = [];

  if (Array.isArray(body.items) && body.items.length) {
    updates = body.items
      .map((it, idx) => ({
        id: Number(it && it.id),
        sort_order: Number.isFinite(Number(it && it.sort_order)) ? Number(it.sort_order) : idx + 1,
        section: typeof (it && it.section) === 'string' && it.section.trim() ? it.section.trim().slice(0, 60) : null
      }))
      .filter((it) => it.id > 0);
  } else if (Array.isArray(body.ids) && body.ids.length) {
    updates = body.ids
      .map((id, idx) => ({ id: Number(id), sort_order: idx + 1, section: null }))
      .filter((it) => it.id > 0);
  }

  if (!updates.length) {
    return res.status(400).json({ error: 'Envía una lista válida de fotos para reordenar' });
  }

  db.serialize(() => {
    db.run('BEGIN TRANSACTION');
    updates.forEach((u) => {
      if (u.section) {
        db.run(`UPDATE solmusic_gallery SET sort_order = ?, section = ? WHERE id = ?`, [u.sort_order, u.section, u.id]);
      } else {
        db.run(`UPDATE solmusic_gallery SET sort_order = ? WHERE id = ?`, [u.sort_order, u.id]);
      }
    });
    db.run('COMMIT', (err) => {
      if (err) {
        db.run('ROLLBACK');
        return res.status(500).json({ error: 'No se pudo guardar el nuevo orden' });
      }
      return res.json({ ok: true, updated: updates.length });
    });
  });
});

// Editar ensamble (sección) o título de una foto (Docentes Sol Music y Admin)
router.patch('/intranet/api/admin/solmusic/gallery/:id', authMiddleware, staffOnly, (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'ID inválido' });

  const fields = [];
  const params = [];

  if (req.body && typeof req.body.section === 'string') {
    const section = req.body.section.trim().slice(0, 60);
    if (!section) return res.status(400).json({ error: 'El ensamble/sección no puede estar vacío' });
    fields.push('section = ?');
    params.push(section);
  }
  if (req.body && typeof req.body.title === 'string') {
    fields.push('title = ?');
    params.push(req.body.title.trim().slice(0, 120));
  }
  if (req.body && req.body.sort_order !== undefined && Number.isFinite(Number(req.body.sort_order))) {
    fields.push('sort_order = ?');
    params.push(Number(req.body.sort_order));
  }

  if (!fields.length) {
    return res.status(400).json({ error: 'Nada para actualizar' });
  }

  params.push(id);
  db.run(`UPDATE solmusic_gallery SET ${fields.join(', ')} WHERE id = ?`, params, function (err) {
    if (err) return res.status(500).json({ error: 'No se pudo actualizar la foto' });
    if (this.changes === 0) return res.status(404).json({ error: 'Foto no encontrada' });
    return res.json({ ok: true, id });
  });
});

// Eliminar foto de la galería (Docentes Sol Music y Admin)
router.delete('/intranet/api/admin/solmusic/gallery/:id', authMiddleware, staffOnly, (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: 'ID inválido' });

  db.get(`SELECT file_name FROM solmusic_gallery WHERE id = ?`, [id], (err, row) => {
    if (err) return res.status(500).json({ error: 'Error consultando la foto' });
    if (!row) return res.status(404).json({ error: 'Foto no encontrada' });

    db.run(`DELETE FROM solmusic_gallery WHERE id = ?`, [id], (errDel) => {
      if (errDel) return res.status(500).json({ error: 'No se pudo eliminar el registro' });
      if (row.file_name) {
        // Solo eliminar archivos subidos en galleryDir; nunca borrar los assets iniciales del repo
        const fullPath = path.join(galleryDir, path.basename(row.file_name));
        try {
          if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
        } catch {}
      }
      return res.json({ ok: true });
    });
  });
});

module.exports = router;
