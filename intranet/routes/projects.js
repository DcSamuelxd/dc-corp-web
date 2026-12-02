const express = require('express');
const fs = require('fs');
const path = require('path');
const { authMiddleware, adminOnly } = require('../lib/auth');

const router = express.Router();

const PROJECTS_JSON_PATH = path.join(__dirname, '..', '..', 'proyectos', 'proyectos.json');

function readProjectsCatalog() {
  try {
    if (!fs.existsSync(PROJECTS_JSON_PATH)) {
      return { whatsappNumber: '51992507489', projects: [] };
    }
    const raw = fs.readFileSync(PROJECTS_JSON_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      whatsappNumber: parsed.whatsappNumber || '51992507489',
      projects: Array.isArray(parsed.projects) ? parsed.projects : []
    };
  } catch {
    return { whatsappNumber: '51992507489', projects: [] };
  }
}

function writeProjectsCatalog(catalog) {
  const dir = path.dirname(PROJECTS_JSON_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(PROJECTS_JSON_PATH, JSON.stringify(catalog, null, 2) + '\n', 'utf8');
}

router.get('/intranet/api/admin/web-projects', authMiddleware, adminOnly, (req, res) => {
  res.json(readProjectsCatalog());
});

router.post('/intranet/api/admin/web-projects', authMiddleware, adminOnly, (req, res) => {
  const { code, clientName, projectTitle, version, status, previewPath, productionUrl, notes } = req.body || {};
  const cleanCode = String(code || '').trim().toUpperCase();
  if (!cleanCode || !clientName || !String(clientName).trim()) {
    return res.status(400).json({ error: 'El código de cliente y nombre son obligatorios' });
  }

  const catalog = readProjectsCatalog();
  if (catalog.projects.some(p => String(p.code || '').trim().toUpperCase() === cleanCode)) {
    return res.status(400).json({ error: 'Ya existe una maqueta con ese código' });
  }

  const entry = {
    code: cleanCode,
    clientName: String(clientName).trim(),
    projectTitle: String(projectTitle || 'Landing Page Corporativa').trim(),
    version: String(version || 'Borrador v1.0').trim(),
    status: String(status || 'En revisión').trim(),
    updatedAt: new Date().toISOString().slice(0, 10),
    previewPath: String(previewPath || `./${cleanCode.toLowerCase()}/`).trim(),
    productionUrl: String(productionUrl || '').trim(),
    notes: String(notes || '').trim()
  };

  catalog.projects.unshift(entry);
  writeProjectsCatalog(catalog);
  res.json({ ok: true, project: entry });
});

router.put('/intranet/api/admin/web-projects/:code', authMiddleware, adminOnly, (req, res) => {
  const targetCode = String(req.params.code || '').trim().toUpperCase();
  const { code, clientName, projectTitle, version, status, previewPath, productionUrl, notes } = req.body || {};
  const newCode = String(code || targetCode).trim().toUpperCase();

  const catalog = readProjectsCatalog();
  const idx = catalog.projects.findIndex(p => String(p.code || '').trim().toUpperCase() === targetCode);
  if (idx < 0) return res.status(404).json({ error: 'Proyecto no encontrado' });

  if (newCode !== targetCode && catalog.projects.some(p => String(p.code || '').trim().toUpperCase() === newCode)) {
    return res.status(400).json({ error: 'Ese nuevo código ya está en uso' });
  }

  const cur = catalog.projects[idx];
  catalog.projects[idx] = {
    code: newCode,
    clientName: String(clientName !== undefined ? clientName : cur.clientName).trim(),
    projectTitle: String(projectTitle !== undefined ? projectTitle : cur.projectTitle).trim(),
    version: String(version !== undefined ? version : cur.version).trim(),
    status: String(status !== undefined ? status : cur.status).trim(),
    updatedAt: new Date().toISOString().slice(0, 10),
    previewPath: String(previewPath !== undefined ? previewPath : cur.previewPath).trim(),
    productionUrl: String(productionUrl !== undefined ? productionUrl : cur.productionUrl).trim(),
    notes: String(notes !== undefined ? notes : cur.notes).trim()
  };

  writeProjectsCatalog(catalog);
  res.json({ ok: true, project: catalog.projects[idx] });
});

router.delete('/intranet/api/admin/web-projects/:code', authMiddleware, adminOnly, (req, res) => {
  const targetCode = String(req.params.code || '').trim().toUpperCase();
  const catalog = readProjectsCatalog();
  catalog.projects = catalog.projects.filter(p => String(p.code || '').trim().toUpperCase() !== targetCode);
  writeProjectsCatalog(catalog);
  res.json({ ok: true });
});

module.exports = router;
