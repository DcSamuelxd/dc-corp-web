const express = require('express');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const multer = require('multer');
const { authMiddleware, adminOnly, forbidSolMusic } = require('../lib/auth');
const { db } = require('../lib/db');
const { createNotification } = require('../lib/notifications');

const router = express.Router();
router.use('/intranet/api/admin/projects', authMiddleware, forbidSolMusic);

const PROYECTOS_ROOT = path.join(__dirname, '..', '..', 'proyectos');
const PROJECTS_JSON_PATH = path.join(PROYECTOS_ROOT, 'proyectos.json');
const RESERVED_SLUGS = new Set(['.', '..', 'portal.js', 'index.html', 'proyectos.json']);

function sanitizeSlug(raw) {
  const clean = String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-_]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  if (!clean || RESERVED_SLUGS.has(clean)) return '';
  return clean.slice(0, 60);
}

function sanitizeCode(raw) {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '-')
    .replace(/[^A-Z0-9-_]/g, '')
    .slice(0, 28);
}

function compactCode(raw) {
  return sanitizeCode(raw).replace(/[-_]/g, '');
}

function matchesProjectCode(projectCode, inputCode) {
  const cleanProj = sanitizeCode(projectCode);
  const cleanIn = sanitizeCode(inputCode);
  if (!cleanIn) return false;
  if (cleanProj === cleanIn) return true;
  const compProj = compactCode(cleanProj);
  const compIn = compactCode(cleanIn);
  if (compProj === compIn) return true;
  if (compIn.length >= 5 && compProj.startsWith(compIn)) return true;
  return false;
}

function slugFromPreviewPath(previewPath, fallbackCode) {
  const raw = String(previewPath || '').replace(/^\.?\//, '').replace(/\/+$/, '').split('/')[0];
  return sanitizeSlug(raw) || sanitizeSlug(fallbackCode);
}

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
  if (!fs.existsSync(PROYECTOS_ROOT)) fs.mkdirSync(PROYECTOS_ROOT, { recursive: true });
  fs.writeFileSync(PROJECTS_JSON_PATH, JSON.stringify(catalog, null, 2) + '\n', 'utf8');
}

function buildStarterTemplateHtml({ template = 'corporativo', clientName, projectTitle, clientPhone }) {
  const safeName = String(clientName || 'Mi Empresa').replace(/</g, '&lt;');
  const safeTitle = String(projectTitle || 'Soluciones Profesionales').replace(/</g, '&lt;');
  const waDigits = String(clientPhone || '51992507489').replace(/\D/g, '') || '51992507489';

  const palettes = {
    corporativo: {
      bg: '#0b1220',
      accent: 'from-sky-500 to-blue-600',
      badge: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
      btn: 'bg-sky-500 hover:bg-sky-400 text-slate-950',
      icon: 'fa-building',
      tag: 'Servicios Profesionales',
      cards: [
        ['Atención Personalizada', 'Diagnóstico claro y acompañamiento en cada etapa de tu proyecto.'],
        ['Calidad Garantizada', 'Estándares modernos, entregas puntuales y soporte continuo.'],
        ['Cotización Rápida', 'Respuesta inmediata por WhatsApp y propuestas a medida.']
      ]
    },
    restaurante: {
      bg: '#1c1410',
      accent: 'from-amber-500 to-orange-600',
      badge: 'bg-amber-500/15 text-amber-300 border-amber-400/30',
      btn: 'bg-amber-500 hover:bg-amber-400 text-slate-950',
      icon: 'fa-utensils',
      tag: 'Gastronomía & Experiencia',
      cards: [
        ['Ingredientes Frescos', 'Selección diaria de insumos locales con preparación artesanal.'],
        ['Carta Digital', 'Especialidades de casa, bebidas de autor y postres recién horneados.'],
        ['Reservas & Delivery', 'Pedidos directos por WhatsApp sin comisiones adicionales.']
      ]
    },
    salud: {
      bg: '#091e22',
      accent: 'from-teal-400 to-emerald-600',
      badge: 'bg-teal-500/15 text-teal-200 border-teal-400/30',
      btn: 'bg-teal-400 hover:bg-teal-300 text-slate-950',
      icon: 'fa-heart-pulse',
      tag: 'Salud & Bienestar Especializado',
      cards: [
        ['Especialistas Certificados', 'Evaluación integral con tecnología moderna y trato humano.'],
        ['Citas sin Espera', 'Agenda tu consulta fácilmente por WhatsApp en el horario que prefieras.'],
        ['Seguimiento Continuo', 'Acompañamiento personalizado para cuidar tu recuperación.']
      ]
    },
    tienda: {
      bg: '#131126',
      accent: 'from-fuchsia-500 to-indigo-600',
      badge: 'bg-fuchsia-500/15 text-fuchsia-200 border-fuchsia-400/30',
      btn: 'bg-fuchsia-500 hover:bg-fuchsia-400 text-white',
      icon: 'fa-bag-shopping',
      tag: 'Catálogo & Tienda Online',
      cards: [
        ['Catálogo Destacado', 'Productos seleccionados con garantía oficial y stock inmediato.'],
        ['Envíos Seguros', 'Entrega rápida a domicilio y recojo en tienda coordinado.'],
        ['Compra por WhatsApp', 'Asesoría en vivo para elegir el producto ideal para ti.']
      ]
    }
  };

  if (template === 'blank') {
    return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${safeName}</title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center p-8">
  <div class="max-w-xl text-center space-y-3">
    <h1 class="text-3xl font-extrabold">${safeName}</h1>
    <p class="text-slate-600">${safeTitle}</p>
  </div>
</body>
</html>
`;
  }

  const p = palettes[template] || palettes.corporativo;
  return `<!DOCTYPE html>
<html lang="es" class="scroll-smooth">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${safeName} — ${safeTitle}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css">
</head>
<body class="min-h-screen text-white antialiased" style="background-color: ${p.bg};">
  <header class="sticky top-0 z-20 backdrop-blur-xl bg-black/30 border-b border-white/10">
    <div class="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between">
      <div class="flex items-center gap-3">
        <span class="w-10 h-10 rounded-xl bg-gradient-to-br ${p.accent} flex items-center justify-center text-white shadow-lg">
          <i class="fa-solid ${p.icon}"></i>
        </span>
        <span class="font-extrabold text-base tracking-tight">${safeName}</span>
      </div>
      <nav class="hidden md:flex items-center gap-6 text-xs font-semibold text-white/75">
        <a href="#servicios" class="hover:text-white transition">Servicios</a>
        <a href="#nosotros" class="hover:text-white transition">Nosotros</a>
        <a href="#contacto" class="hover:text-white transition">Contacto</a>
      </nav>
      <a href="https://wa.me/${waDigits}" target="_blank" class="px-4 py-2 rounded-full ${p.btn} text-xs font-extrabold transition">
        Contactar
      </a>
    </div>
  </header>

  <section class="max-w-6xl mx-auto px-5 py-20 sm:py-28 text-center space-y-6">
    <span class="inline-flex items-center gap-2 px-3.5 py-1 rounded-full border ${p.badge} text-xs font-bold">
      ${p.tag}
    </span>
    <h1 class="text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.08] max-w-3xl mx-auto">
      ${safeTitle}
    </h1>
    <p class="max-w-xl mx-auto text-sm sm:text-base text-white/70 leading-relaxed">
      Bienvenido a la presencia digital de ${safeName}. Calidad, confianza y atención inmediata pensada para nuestros clientes.
    </p>
    <div class="flex flex-wrap items-center justify-center gap-3 pt-2">
      <a href="https://wa.me/${waDigits}" target="_blank" class="px-7 py-3.5 rounded-full ${p.btn} text-sm font-extrabold shadow-xl inline-flex items-center gap-2 transition">
        <i class="fa-brands fa-whatsapp text-base"></i>
        <span>Escribir por WhatsApp</span>
      </a>
      <a href="#servicios" class="px-7 py-3.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-sm font-bold transition">
        Conocer más
      </a>
    </div>
  </section>

  <section id="servicios" class="max-w-6xl mx-auto px-5 py-12 grid grid-cols-1 md:grid-cols-3 gap-5">
    ${p.cards.map(([t, d]) => `
    <div class="p-6 rounded-3xl bg-white/[0.06] border border-white/10 space-y-2.5">
      <h3 class="text-lg font-extrabold">${t}</h3>
      <p class="text-xs sm:text-sm text-white/70 leading-relaxed">${d}</p>
    </div>`).join('')}
  </section>

  <section id="nosotros" class="max-w-6xl mx-auto px-5 py-14">
    <div class="p-8 sm:p-10 rounded-3xl bg-gradient-to-r ${p.accent} text-white flex flex-col sm:flex-row items-center justify-between gap-6 shadow-2xl">
      <div class="space-y-1.5 text-center sm:text-left">
        <h2 class="text-2xl font-extrabold">¿Listo para dar el siguiente paso con ${safeName}?</h2>
        <p class="text-xs sm:text-sm text-white/90">Escríbenos hoy mismo y recibe atención directa.</p>
      </div>
      <a id="contacto" href="https://wa.me/${waDigits}" target="_blank" class="shrink-0 px-6 py-3 rounded-full bg-slate-950 hover:bg-black text-white text-xs font-extrabold transition">
        Hablar con un asesor
      </a>
    </div>
  </section>

  <footer class="border-t border-white/10 py-8 text-center text-xs text-white/50">
    © ${new Date().getFullYear()} ${safeName} • Diseño Web por DC CORP
  </footer>
</body>
</html>
`;
}

// --- Generador ZIP estándar en Node puro (sin dependencias externas) ---
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32Buf(buf) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function collectFilesRecursive(baseDir, relPrefix = '') {
  let results = [];
  if (!fs.existsSync(baseDir)) return results;
  const entries = fs.readdirSync(baseDir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const fullPath = path.join(baseDir, entry.name);
    const relPath = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      results = results.concat(collectFilesRecursive(fullPath, relPath));
    } else if (entry.isFile()) {
      results.push({ fullPath, relPath });
    }
  }
  return results;
}

function createZipBufferFromDir(dirPath) {
  const files = collectFilesRecursive(dirPath);
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const f of files) {
    const rawData = fs.readFileSync(f.fullPath);
    const compressed = zlib.deflateRawSync(rawData);
    const nameBuf = Buffer.from(f.relPath, 'utf8');
    const crc = crc32Buf(rawData);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8
    localHeader.writeUInt16LE(8, 8);      // Deflate
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(rawData.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(rawData.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDirSize = centralParts.reduce((acc, b) => acc + b.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralDirSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, ...centralParts, eocd]);
}

const uploadProjectAssets = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = [
      '.html', '.htm', '.css', '.js', '.mjs', '.json', '.txt', '.xml',
      '.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.ico', '.avif',
      '.woff', '.woff2', '.ttf', '.otf', '.mp4', '.webm', '.mp3', '.pdf'
    ];
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, allowed.includes(ext));
  }
});

// ================= ENDPOINTS PÚBLICOS PARA EL CLIENTE (/proyectos/) =================
router.get('/intranet/api/public/web-projects/:code', (req, res) => {
  const code = sanitizeCode(req.params.code);
  const catalog = readProjectsCatalog();
  const proj = catalog.projects.find(p => matchesProjectCode(p.code, code));
  if (!proj) return res.status(404).json({ error: 'Código de cliente no encontrado' });
  res.json({
    whatsappNumber: catalog.whatsappNumber || '51992507489',
    project: {
      code: proj.code,
      clientName: proj.clientName,
      projectTitle: proj.projectTitle,
      version: proj.version,
      status: proj.status,
      updatedAt: proj.updatedAt,
      previewPath: proj.previewPath,
      productionUrl: proj.productionUrl,
      notes: proj.notes,
      feedbackHistory: Array.isArray(proj.feedbackHistory) ? proj.feedbackHistory : []
    }
  });
});

router.post('/intranet/api/public/web-projects/:code/feedback', (req, res) => {
  const code = sanitizeCode(req.params.code);
  const { action, comment } = req.body || {};
  const catalog = readProjectsCatalog();
  const idx = catalog.projects.findIndex(
    p => sanitizeCode(p.code) === code || compactCode(p.code) === compactCode(code)
  );
  if (idx < 0) return res.status(404).json({ error: 'Proyecto no encontrado' });

  const proj = catalog.projects[idx];
  const isApprove = action === 'approve';
  const cleanComment = String(comment || '').trim().slice(0, 800);
  if (!isApprove && !cleanComment) {
    return res.status(400).json({ error: 'Escribe los cambios que deseas solicitar' });
  }

  if (!Array.isArray(proj.feedbackHistory)) proj.feedbackHistory = [];
  const item = {
    id: Date.now(),
    type: isApprove ? 'aprobacion' : 'cambios',
    comment: cleanComment || 'Maqueta aprobada para migrar a dominio propio.',
    createdAt: new Date().toISOString()
  };
  proj.feedbackHistory.unshift(item);
  proj.status = isApprove ? 'Aprobado' : 'Cambios solicitados';
  proj.updatedAt = new Date().toISOString().slice(0, 10);
  writeProjectsCatalog(catalog);

  db.all(`SELECT id FROM users WHERE role = 'admin'`, [], (err, admins) => {
    (admins || []).forEach(a => {
      createNotification({
        userId: a.id,
        type: 'info',
        title: isApprove ? `Maqueta aprobada: ${proj.clientName}` : `Cambios en maqueta: ${proj.clientName}`,
        message: item.comment.slice(0, 140),
        linkHash: ''
      });
    });
  });

  res.json({ ok: true, status: proj.status, feedback: item });
});

// ================= ENDPOINTS ADMIN (ESTUDIO DE MAQUETAS WEB) =================
router.get('/intranet/api/admin/web-projects', authMiddleware, adminOnly, (req, res) => {
  const catalog = readProjectsCatalog();
  const enriched = catalog.projects.map(p => {
    const slug = slugFromPreviewPath(p.previewPath, p.code);
    const folderDir = slug ? path.join(PROYECTOS_ROOT, slug) : '';
    const filesCount = folderDir && fs.existsSync(folderDir) ? collectFilesRecursive(folderDir).length : 0;
    return { ...p, slug, filesCount };
  });
  res.json({ whatsappNumber: catalog.whatsappNumber, projects: enriched });
});

router.post('/intranet/api/admin/web-projects', authMiddleware, adminOnly, (req, res) => {
  const {
    code,
    clientName,
    clientPhone,
    category,
    projectTitle,
    version,
    status,
    folderSlug,
    previewPath,
    productionUrl,
    priceQuote,
    advancePaid,
    notes,
    starterTemplate
  } = req.body || {};

  const cleanCode = sanitizeCode(code);
  if (!cleanCode || !clientName || !String(clientName).trim()) {
    return res.status(400).json({ error: 'El código de cliente y el nombre son obligatorios' });
  }

  const catalog = readProjectsCatalog();
  if (catalog.projects.some(p => sanitizeCode(p.code) === cleanCode)) {
    return res.status(400).json({ error: 'Ya existe una maqueta con ese código' });
  }

  const slug = sanitizeSlug(folderSlug || slugFromPreviewPath(previewPath, cleanCode) || cleanCode);
  if (!slug) {
    return res.status(400).json({ error: 'Nombre de carpeta inválido' });
  }

  const finalPreviewPath = `./${slug}/`;
  const targetDir = path.join(PROYECTOS_ROOT, slug);
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  const indexFile = path.join(targetDir, 'index.html');
  if (!fs.existsSync(indexFile) && starterTemplate !== 'none') {
    const panaderiaSeedDir = path.join(PROYECTOS_ROOT, 'panaderia-26');
    const academiaSeedDir = path.join(PROYECTOS_ROOT, 'mitagi-26');

    if (starterTemplate === 'academia' && fs.existsSync(academiaSeedDir) && targetDir !== academiaSeedDir) {
      for (const fname of ['index.html', 'styles.css', 'app.js']) {
        const srcFile = path.join(academiaSeedDir, fname);
        if (!fs.existsSync(srcFile)) continue;
        let content = fs.readFileSync(srcFile, 'utf8');
        if (fname === 'app.js') {
          const cleanName = String(clientName).trim().replace(/'/g, "\\'");
          const cleanWa = String(clientPhone || catalog.whatsappNumber || '51992507489').replace(/\D/g, '') || '51992507489';
          content = content
            .replace(/nombreAcademia:\s*'[^']*'/, `nombreAcademia: '${cleanName}'`)
            .replace(/whatsappDocente:\s*'[^']*'/, `whatsappDocente: '${cleanWa}'`)
            .replace(/STORAGE_KEY\s*=\s*'[^']*'/, `STORAGE_KEY = '${slug}_state_v1'`);
        } else if (fname === 'index.html') {
          const safeHtmlName = String(clientName).trim().replace(/</g, '&lt;');
          content = content.replace(/MITAGI/g, safeHtmlName);
        }
        fs.writeFileSync(path.join(targetDir, fname), content, 'utf8');
      }
    } else if (starterTemplate === 'panaderia' && fs.existsSync(panaderiaSeedDir) && targetDir !== panaderiaSeedDir) {
      for (const fname of ['index.html', 'styles.css', 'app.js']) {
        const srcFile = path.join(panaderiaSeedDir, fname);
        if (!fs.existsSync(srcFile)) continue;
        let content = fs.readFileSync(srcFile, 'utf8');
        if (fname === 'app.js') {
          const cleanName = String(clientName).trim().replace(/'/g, "\\'");
          const cleanWa = String(clientPhone || catalog.whatsappNumber || '51992507489').replace(/\D/g, '') || '51992507489';
          content = content
            .replace(/nombreNegocio:\s*'[^']*'/, `nombreNegocio: '${cleanName}'`)
            .replace(/whatsapp:\s*'[^']*'/, `whatsapp: '${cleanWa}'`);
        } else if (fname === 'index.html') {
          const safeHtmlName = String(clientName).trim().replace(/</g, '&lt;');
          content = content.replace(/La Miga Dorada/g, safeHtmlName);
        }
        fs.writeFileSync(path.join(targetDir, fname), content, 'utf8');
      }
    } else {
      const html = buildStarterTemplateHtml({
        template: starterTemplate || 'corporativo',
        clientName: String(clientName).trim(),
        projectTitle: String(projectTitle || 'Sitio Web Oficial').trim(),
        clientPhone: String(clientPhone || catalog.whatsappNumber || '51992507489').trim()
      });
      fs.writeFileSync(indexFile, html, 'utf8');
    }
  }

  const entry = {
    code: cleanCode,
    clientName: String(clientName).trim(),
    clientPhone: String(clientPhone || '').trim(),
    category: String(category || 'Corporativo').trim(),
    projectTitle: String(projectTitle || 'Sitio Web Corporativo').trim(),
    version: String(version || 'Borrador v1.0').trim(),
    status: String(status || 'En revisión').trim(),
    updatedAt: new Date().toISOString().slice(0, 10),
    previewPath: finalPreviewPath,
    productionUrl: String(productionUrl || '').trim(),
    priceQuote: Number(priceQuote) || 0,
    advancePaid: Number(advancePaid) || 0,
    notes: String(notes || '').trim(),
    feedbackHistory: []
  };

  catalog.projects.unshift(entry);
  writeProjectsCatalog(catalog);
  res.json({ ok: true, project: { ...entry, slug, filesCount: collectFilesRecursive(targetDir).length } });
});

router.put('/intranet/api/admin/web-projects/:code', authMiddleware, adminOnly, (req, res) => {
  const targetCode = sanitizeCode(req.params.code);
  const body = req.body || {};
  const newCode = sanitizeCode(body.code || targetCode);
  if (!newCode) return res.status(400).json({ error: 'Código inválido' });

  const catalog = readProjectsCatalog();
  const idx = catalog.projects.findIndex(p => sanitizeCode(p.code) === targetCode);
  if (idx < 0) return res.status(404).json({ error: 'Proyecto no encontrado' });

  if (newCode !== targetCode && catalog.projects.some(p => sanitizeCode(p.code) === newCode)) {
    return res.status(400).json({ error: 'Ese nuevo código ya está en uso' });
  }

  const cur = catalog.projects[idx];
  const nextSlug = body.folderSlug
    ? sanitizeSlug(body.folderSlug)
    : slugFromPreviewPath(body.previewPath !== undefined ? body.previewPath : cur.previewPath, newCode);
  const nextPreviewPath = nextSlug ? `./${nextSlug}/` : cur.previewPath;

  if (nextSlug) {
    const dir = path.join(PROYECTOS_ROOT, nextSlug);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  }

  catalog.projects[idx] = {
    ...cur,
    code: newCode,
    clientName: String(body.clientName !== undefined ? body.clientName : cur.clientName).trim(),
    clientPhone: String(body.clientPhone !== undefined ? body.clientPhone : (cur.clientPhone || '')).trim(),
    category: String(body.category !== undefined ? body.category : (cur.category || 'Corporativo')).trim(),
    projectTitle: String(body.projectTitle !== undefined ? body.projectTitle : cur.projectTitle).trim(),
    version: String(body.version !== undefined ? body.version : cur.version).trim(),
    status: String(body.status !== undefined ? body.status : cur.status).trim(),
    updatedAt: new Date().toISOString().slice(0, 10),
    previewPath: nextPreviewPath,
    productionUrl: String(body.productionUrl !== undefined ? body.productionUrl : cur.productionUrl).trim(),
    priceQuote: body.priceQuote !== undefined ? (Number(body.priceQuote) || 0) : (Number(cur.priceQuote) || 0),
    advancePaid: body.advancePaid !== undefined ? (Number(body.advancePaid) || 0) : (Number(cur.advancePaid) || 0),
    notes: String(body.notes !== undefined ? body.notes : cur.notes).trim()
  };

  writeProjectsCatalog(catalog);
  res.json({ ok: true, project: catalog.projects[idx] });
});

router.delete('/intranet/api/admin/web-projects/:code', authMiddleware, adminOnly, (req, res) => {
  const targetCode = sanitizeCode(req.params.code);
  const deleteFiles = req.query.delete_files === '1';
  const catalog = readProjectsCatalog();
  const proj = catalog.projects.find(p => sanitizeCode(p.code) === targetCode);
  catalog.projects = catalog.projects.filter(p => sanitizeCode(p.code) !== targetCode);
  writeProjectsCatalog(catalog);

  if (deleteFiles && proj) {
    const slug = slugFromPreviewPath(proj.previewPath, proj.code);
    if (slug) {
      const targetDir = path.join(PROYECTOS_ROOT, slug);
      if (fs.existsSync(targetDir) && targetDir.startsWith(PROYECTOS_ROOT + path.sep)) {
        fs.rmSync(targetDir, { recursive: true, force: true });
      }
    }
  }
  res.json({ ok: true });
});

// ================= GESTOR DE ARCHIVOS Y EDITOR EN VIVO DE LA MAQUETA =================
function resolveProjectDirOrFail(code, res) {
  const cleanCode = sanitizeCode(code);
  const catalog = readProjectsCatalog();
  const proj = catalog.projects.find(p => sanitizeCode(p.code) === cleanCode);
  if (!proj) {
    res.status(404).json({ error: 'Proyecto no encontrado' });
    return null;
  }
  const slug = slugFromPreviewPath(proj.previewPath, proj.code);
  if (!slug) {
    res.status(400).json({ error: 'Carpeta de proyecto inválida' });
    return null;
  }
  const dir = path.join(PROYECTOS_ROOT, slug);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return { proj, slug, dir };
}

function safeResolveInside(baseDir, relFile) {
  const cleanRel = String(relFile || '').replace(/^\/+/, '').replace(/\\/g, '/');
  if (!cleanRel || cleanRel.includes('..')) return null;
  const full = path.resolve(baseDir, cleanRel);
  if (!full.startsWith(path.resolve(baseDir) + path.sep)) return null;
  return { full, cleanRel };
}

router.get('/intranet/api/admin/web-projects/:code/files', authMiddleware, adminOnly, (req, res) => {
  const ctx = resolveProjectDirOrFail(req.params.code, res);
  if (!ctx) return;
  const list = collectFilesRecursive(ctx.dir).map(f => {
    const stat = fs.statSync(f.fullPath);
    const ext = path.extname(f.relPath).toLowerCase();
    const editable = ['.html', '.htm', '.css', '.js', '.mjs', '.json', '.txt', '.svg', '.xml'].includes(ext);
    return {
      name: f.relPath,
      size: stat.size,
      editable,
      updatedAt: stat.mtime.toISOString()
    };
  });
  res.json({ slug: ctx.slug, files: list });
});

router.get('/intranet/api/admin/web-projects/:code/file-content', authMiddleware, adminOnly, (req, res) => {
  const ctx = resolveProjectDirOrFail(req.params.code, res);
  if (!ctx) return;
  const target = safeResolveInside(ctx.dir, req.query.file);
  if (!target || !fs.existsSync(target.full)) {
    return res.status(404).json({ error: 'Archivo no encontrado' });
  }
  const content = fs.readFileSync(target.full, 'utf8');
  res.json({ file: target.cleanRel, content });
});

router.put('/intranet/api/admin/web-projects/:code/file-content', authMiddleware, adminOnly, (req, res) => {
  const ctx = resolveProjectDirOrFail(req.params.code, res);
  if (!ctx) return;
  const { file, content } = req.body || {};
  const target = safeResolveInside(ctx.dir, file);
  if (!target) return res.status(400).json({ error: 'Nombre de archivo inválido' });

  const parent = path.dirname(target.full);
  if (!fs.existsSync(parent)) fs.mkdirSync(parent, { recursive: true });
  fs.writeFileSync(target.full, String(content ?? ''), 'utf8');

  const catalog = readProjectsCatalog();
  const idx = catalog.projects.findIndex(p => sanitizeCode(p.code) === sanitizeCode(ctx.proj.code));
  if (idx >= 0) {
    catalog.projects[idx].updatedAt = new Date().toISOString().slice(0, 10);
    writeProjectsCatalog(catalog);
  }
  res.json({ ok: true, file: target.cleanRel });
});

router.post('/intranet/api/admin/web-projects/:code/upload', authMiddleware, adminOnly, uploadProjectAssets.array('files', 30), (req, res) => {
  const ctx = resolveProjectDirOrFail(req.params.code, res);
  if (!ctx) return;
  const subFolder = String(req.body?.subfolder || '').trim().replace(/[^a-zA-Z0-9-_/]/g, '').replace(/\.\./g, '');
  const uploaded = req.files || [];
  if (!uploaded.length) return res.status(400).json({ error: 'Selecciona al menos un archivo válido' });

  const saved = [];
  for (const f of uploaded) {
    const cleanBase = path.basename(f.originalname || 'file').replace(/[^a-zA-Z0-9._-]/g, '_');
    const rel = subFolder ? `${subFolder}/${cleanBase}` : cleanBase;
    const target = safeResolveInside(ctx.dir, rel);
    if (!target) continue;
    const parent = path.dirname(target.full);
    if (!fs.existsSync(parent)) fs.mkdirSync(parent, { recursive: true });
    fs.writeFileSync(target.full, f.buffer);
    saved.push(target.cleanRel);
  }
  res.json({ ok: true, saved });
});

router.delete('/intranet/api/admin/web-projects/:code/files', authMiddleware, adminOnly, (req, res) => {
  const ctx = resolveProjectDirOrFail(req.params.code, res);
  if (!ctx) return;
  const target = safeResolveInside(ctx.dir, req.query.file);
  if (!target || !fs.existsSync(target.full)) {
    return res.status(404).json({ error: 'Archivo no encontrado' });
  }
  fs.unlinkSync(target.full);
  res.json({ ok: true });
});

router.get('/intranet/api/admin/web-projects/:code/export-zip', authMiddleware, adminOnly, (req, res) => {
  const ctx = resolveProjectDirOrFail(req.params.code, res);
  if (!ctx) return;
  const zipBuf = createZipBufferFromDir(ctx.dir);
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${ctx.slug}-migracion-dominio.zip"`);
  res.send(zipBuf);
});

module.exports = { router, readProjectsCatalog };
