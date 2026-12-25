const express = require('express');
const path = require('path');
const fs = require('fs');
const { galleryDir, uploadGallery } = require('../lib/config');
const { db } = require('../lib/db');
const { authMiddleware, staffOnly } = require('../lib/auth');

const router = express.Router();

// Servir imágenes públicas de la galería Sol Music
router.get('/intranet/api/public/solmusic/gallery/file/:filename', (req, res) => {
  const safeName = path.basename(req.params.filename || '');
  if (!safeName || safeName === '.' || safeName === '..') {
    return res.status(400).json({ error: 'Nombre de archivo inválido' });
  }
  const fullPath = path.join(galleryDir, safeName);
  if (!fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'Imagen no encontrada' });
  }
  res.setHeader('Cache-Control', 'public, max-age=86400');
  return res.sendFile(fullPath);
});

// Listar galería pública de Sol Music
router.get('/intranet/api/public/solmusic/gallery', (req, res) => {
  db.all(
    `SELECT id, section, title, file_name, created_by, created_at
     FROM solmusic_gallery
     ORDER BY created_at DESC, id DESC`,
    [],
    (err, rows) => {
      if (err) return res.status(500).json({ error: 'Error cargando galería' });
      const list = Array.isArray(rows) ? rows : [];
      const photos = list.map((r) => ({
        id: r.id,
        section: r.section || 'Filarmónico',
        title: r.title || '',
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

  db.run(
    `INSERT INTO solmusic_gallery (section, title, file_name, created_by) VALUES (?, ?, ?, ?)`,
    [section, title, req.file.filename, req.user.id],
    function (err) {
      if (err) {
        try { fs.unlinkSync(path.join(galleryDir, req.file.filename)); } catch {}
        return res.status(500).json({ error: 'No se pudo guardar la foto en la base de datos' });
      }
      return res.status(201).json({
        id: this.lastID,
        section,
        title,
        file_name: req.file.filename,
        url: `/intranet/api/public/solmusic/gallery/file/${encodeURIComponent(req.file.filename)}`
      });
    }
  );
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
