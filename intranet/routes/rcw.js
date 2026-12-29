const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../lib/config');
const {
  RCW_DB_PATH,
  rcwRun,
  rcwGet,
  rcwAll,
  runDailyRcwBackup,
  getLatestBackupInfo
} = require('../lib/rcw-db');

const router = express.Router();
const JWT_SECRET = config.JWT_SECRET || process.env.JWT_SECRET || 'rcw-apafa-668-7263-secret';

const ALL_ROLES = ['presidente', 'vicepresidente', 'secretaria', 'tesoreria', 'vocal', 'padres_familia', 'admin_soporte'];
const STAFF_ROLES = ['presidente', 'vicepresidente', 'secretaria', 'tesoreria', 'vocal', 'admin_soporte'];
const MANAGERS = ['presidente', 'vicepresidente', 'secretaria', 'admin_soporte'];
const DIRECTIVA_FULL = ['admin_soporte', 'presidente', 'vicepresidente'];
const FINANCE_ROLES = ['admin_soporte', 'presidente', 'vicepresidente', 'tesoreria', 'secretaria'];
const FINANCE_WRITE = ['admin_soporte', 'presidente', 'vicepresidente', 'tesoreria'];
const VALID_METHODS = ['Efectivo', 'Yape', 'Plin', 'Transferencia'];

function normalizeBarcode(raw) {
  return String(raw || '').replace(/[\r\n\t\x00-\x1F\x7F]+/g, '').trim().replace(/['´`]/g, '-').toUpperCase();
}

function isStrongDirectivePassword(pwd) {
  const s = String(pwd || '').trim();
  return s.length >= 8 && /[A-Z]/.test(s) && /\d/.test(s);
}

function logAudit(action, entity, entityId, details, userName) {
  return rcwRun(
    'INSERT INTO rcw_audit_logs (action, entity, entity_id, details, user_name) VALUES (?, ?, ?, ?, ?)',
    [action, entity, String(entityId || ''), String(details || ''), String(userName || 'system')]
  ).catch(() => {});
}

function requireRcwAuth(allowedRoles) {
  return (req, res, next) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
    if (!token) {
      return res.status(401).json({ error: 'Token requerido' });
    }
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      req.rcwUser = payload;
      if (Array.isArray(allowedRoles) && allowedRoles.length > 0 && !allowedRoles.includes(payload.role)) {
        return res.status(403).json({ error: 'Permisos insuficientes para esta acción' });
      }
      return next();
    } catch {
      return res.status(401).json({ error: 'Sesión inválida o expirada' });
    }
  };
}

async function getSettingsRow() {
  const row = await rcwGet('SELECT * FROM rcw_settings WHERE id = 1');
  if (row) return row;
  return {
    id: 1,
    cuota_anual_monto: 50,
    multa_asamblea_monto: 20,
    multa_faena_monto: 25,
    tolerancia_minutos: 15,
    firma_presidente_file: '',
    firma_tesoreria_file: ''
  };
}

async function computeSocioDebt(socioId) {
  const rows = await rcwAll(
    "SELECT id, concept, type, amount, paid_amount, status, event_id FROM rcw_cuotas_multas WHERE socio_id = ? AND status IN ('pendiente','parcial','pagado','exonerado')",
    [socioId]
  );
  let cuotaPendiente = 0;
  let cuotaPagada = false;
  let multasPendientes = 0;
  let multasCount = 0;

  for (const r of rows) {
    const saldo = Math.max(0, Number(r.amount || 0) - Number(r.paid_amount || 0));
    if (r.type === 'cuota') {
      if (r.status === 'pagado' || r.status === 'exonerado') cuotaPagada = true;
      else cuotaPendiente += saldo;
    } else if (r.type === 'multa' && (r.status === 'pendiente' || r.status === 'parcial')) {
      multasPendientes += saldo;
      multasCount++;
    }
  }
  const saldoPendiente = cuotaPendiente + multasPendientes;
  return {
    status: saldoPendiente > 0 ? 'con_deuda' : 'al_dia',
    cuotaPagada,
    cuotaPendiente,
    multasPendientes,
    multasCount,
    saldoPendiente
  };
}

// ==================== ARCHIVOS ADJUNTOS RCW ====================
router.get('/uploads/:filename', (req, res) => {
  const safeName = path.basename(req.params.filename || '');
  if (!safeName || safeName === '.' || safeName === '..') {
    return res.status(400).json({ error: 'Archivo inválido' });
  }
  const fullPath = path.join(config.rcwUploadsDir, safeName);
  if (!fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'Archivo no encontrado' });
  }
  res.setHeader('Cache-Control', 'public, max-age=3600');
  return res.sendFile(fullPath);
});

// ==================== PÚBLICOS ====================
router.get('/public/convocatorias', async (req, res) => {
  try {
    const events = await rcwAll(
      "SELECT id, type, title, event_date, start_time, location, description, status FROM rcw_events WHERE status = 'abierto' ORDER BY event_date ASC LIMIT 6"
    );
    const comunicados = await rcwAll(
      'SELECT id, title, audience, body, event_date FROM rcw_comunicados WHERE published = 1 ORDER BY id DESC LIMIT 6'
    );
    res.json({ events, comunicados });
  } catch {
    res.status(500).json({ error: 'Error al cargar convocatorias' });
  }
});

router.get('/public/consulta-dni/:dni', async (req, res) => {
  try {
    const dni = String(req.params.dni || '').trim();
    if (!dni) return res.status(400).json({ error: 'DNI requerido' });

    const socio = await rcwGet(
      'SELECT id, code, dni, parent_name, barcode, status FROM rcw_socios WHERE dni = ?',
      [dni]
    );
    if (!socio) return res.status(404).json({ error: 'No se encontró una familia con ese DNI' });

    const hijos = await rcwAll('SELECT student_name, level, grade_section FROM rcw_hijos WHERE socio_id = ?', [socio.id]);
    const asistencias = await rcwAll(
      `SELECT a.status, a.mode, a.created_at, e.title, e.event_date
       FROM rcw_attendance a
       JOIN rcw_events e ON e.id = a.event_id
       WHERE a.socio_id = ?
       ORDER BY a.id DESC LIMIT 20`,
      [socio.id]
    );
    const debt = await computeSocioDebt(socio.id);
    res.json({ socio, hijos, asistencias, saldoPendiente: debt.saldoPendiente, deuda: debt });
  } catch {
    res.status(500).json({ error: 'Error en consulta por DNI' });
  }
});

// Verificación pública de comprobante térmico vía QR
router.get('/public/verify-ticket/:code', async (req, res) => {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    if (!code) return res.status(400).json({ error: 'Código de ticket requerido' });

    const ticket = await rcwGet(
      `SELECT t.ticket_code, t.payment_method, t.total_amount, t.status, t.void_reason,
              t.reprint_count, t.items_json, t.created_by, t.created_at,
              s.parent_name, s.dni, s.code AS socio_code
       FROM rcw_tickets t
       JOIN rcw_socios s ON s.id = t.socio_id
       WHERE UPPER(t.ticket_code) = ?`,
      [code]
    );
    if (!ticket) {
      return res.status(404).json({ authentic: false, error: 'Comprobante no encontrado en el registro oficial APAFA' });
    }
    let items = [];
    try { items = JSON.parse(ticket.items_json || '[]'); } catch {}
    res.json({
      authentic: true,
      ticket: { ...ticket, items }
    });
  } catch {
    res.status(500).json({ error: 'Error verificando comprobante' });
  }
});

// ==================== AUTENTICACIÓN (7 ROLES + PADRES POR DNI) ====================
router.post('/auth/login', async (req, res) => {
  try {
    const rawUser = String(req.body.username || '').trim();
    const username = rawUser.toLowerCase();
    const password = String(req.body.password || '').trim();
    if (!username || !password) {
      return res.status(400).json({ error: 'Usuario/DNI y contraseña requeridos' });
    }

    let user = await rcwGet(
      'SELECT * FROM rcw_users WHERE LOWER(username) = ? AND status = ?',
      [username, 'Activo']
    );

    // Permitir acceso a padres_familia usando su DNI del padrón (con clave personal si la cambió)
    let linkedSocio = null;
    if (!user && /^\d{8,12}$/.test(rawUser)) {
      const socio = await rcwGet('SELECT * FROM rcw_socios WHERE dni = ?', [rawUser]);
      if (socio) {
        const okPass = socio.password_hash
          ? bcrypt.compareSync(password, socio.password_hash)
          : (password === rawUser);
        if (okPass) {
          linkedSocio = socio;
          user = {
            id: -socio.id,
            username: socio.dni,
            full_name: socio.parent_name,
            role: 'padres_familia',
            linked_dni: socio.dni
          };
        }
      }
    }

    if (!user) {
      return res.status(401).json({ error: 'Usuario/DNI o contraseña incorrectos' });
    }
    if (!linkedSocio && !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ error: 'Usuario/DNI o contraseña incorrectos' });
    }

    if (!linkedSocio && user.role === 'padres_familia') {
      if (user.linked_dni) {
        linkedSocio = await rcwGet('SELECT * FROM rcw_socios WHERE dni = ?', [user.linked_dni]);
      }
      if (!linkedSocio) {
        linkedSocio = await rcwGet('SELECT * FROM rcw_socios ORDER BY id ASC LIMIT 1');
      }
    }

    const tokenPayload = {
      id: user.id,
      username: user.username,
      role: user.role,
      fullName: user.full_name,
      socioId: linkedSocio ? linkedSocio.id : null,
      dni: linkedSocio ? linkedSocio.dni : (user.linked_dni || '')
    };

    const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: '12h' });
    await logAudit('LOGIN', 'user', user.id, `Inicio de sesión (${user.role})`, user.username);

    res.json({
      token,
      user: tokenPayload
    });
  } catch {
    res.status(500).json({ error: 'Error al iniciar sesión' });
  }
});

// ==================== GESTIÓN DE CUENTAS DIRECTIVAS Y VOCALES ====================
router.get('/users', requireRcwAuth(['admin_soporte', 'presidente']), async (req, res) => {
  try {
    const users = await rcwAll(
      'SELECT id, username, full_name, role, linked_dni, status, created_at FROM rcw_users ORDER BY id ASC'
    );
    res.json({ users });
  } catch {
    res.status(500).json({ error: 'Error al listar usuarios' });
  }
});

router.post('/users', requireRcwAuth(['admin_soporte', 'presidente']), async (req, res) => {
  try {
    const username = String(req.body.username || '').trim().toLowerCase();
    const fullName = String(req.body.full_name || '').trim();
    const role = String(req.body.role || '').trim();
    const password = String(req.body.password || '').trim();
    const linkedDni = String(req.body.linked_dni || '').trim();
    if (req.rcwUser.role === 'presidente' && role === 'admin_soporte') {
      return res.status(403).json({ error: 'Presidencia no puede crear cuentas de soporte técnico.' });
    }
    if (!username || !fullName || !password || !ALL_ROLES.includes(role)) {
      return res.status(400).json({ error: 'Usuario, nombre, rol válido y contraseña requeridos' });
    }
    if (!isStrongDirectivePassword(password)) {
      return res.status(400).json({ error: 'La contraseña debe tener mínimo 8 caracteres, al menos 1 mayúscula y 1 número.' });
    }
    const hash = bcrypt.hashSync(password, 10);
    const ins = await rcwRun(
      'INSERT INTO rcw_users (username, password_hash, full_name, role, linked_dni, status) VALUES (?, ?, ?, ?, ?, ?)',
      [username, hash, fullName, role, linkedDni, 'Activo']
    );
    await logAudit('CREATE_USER', 'user', ins.lastID, `Cuenta ${username} (${role}) creada`, req.rcwUser.username);
    res.status(201).json({ id: ins.lastID });
  } catch {
    res.status(400).json({ error: 'No se pudo crear el usuario (posible duplicado)' });
  }
});

router.put('/users/:id', requireRcwAuth(['admin_soporte', 'presidente']), async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { full_name, role, status, new_password } = req.body;
    if (req.rcwUser.role === 'presidente' && role === 'admin_soporte') {
      return res.status(403).json({ error: 'Presidencia no puede asignar el rol admin_soporte.' });
    }
    if (role && !ALL_ROLES.includes(role)) {
      return res.status(400).json({ error: 'Rol inválido' });
    }
    if (new_password && String(new_password).trim().length > 0) {
      if (!isStrongDirectivePassword(new_password)) {
        return res.status(400).json({ error: 'La nueva contraseña debe tener mínimo 8 caracteres, al menos 1 mayúscula y 1 número.' });
      }
      const hash = bcrypt.hashSync(String(new_password).trim(), 10);
      await rcwRun(
        'UPDATE rcw_users SET full_name = COALESCE(?, full_name), role = COALESCE(?, role), status = COALESCE(?, status), password_hash = ? WHERE id = ?',
        [full_name || null, role || null, status || null, hash, id]
      );
    } else {
      await rcwRun(
        'UPDATE rcw_users SET full_name = COALESCE(?, full_name), role = COALESCE(?, role), status = COALESCE(?, status) WHERE id = ?',
        [full_name || null, role || null, status || null, id]
      );
    }
    await logAudit('UPDATE_USER', 'user', id, `Cuenta actualizada (${status || 'sin cambio estado'})`, req.rcwUser.username);
    res.json({ ok: true });
  } catch {
    res.status(400).json({ error: 'Error actualizando usuario' });
  }
});

// ==================== CONFIGURACIÓN Y FIRMAS DIGITALES ====================
router.get('/settings', requireRcwAuth(ALL_ROLES), async (req, res) => {
  try {
    const settings = await getSettingsRow();
    res.json({ settings });
  } catch {
    res.status(500).json({ error: 'Error cargando configuración' });
  }
});

router.put('/settings', requireRcwAuth(DIRECTIVA_FULL), async (req, res) => {
  try {
    const cuota = Math.max(0, parseFloat(req.body.cuota_anual_monto ?? 50));
    const multaAsamblea = Math.max(0, parseFloat(req.body.multa_asamblea_monto ?? 20));
    const multaFaena = Math.max(0, parseFloat(req.body.multa_faena_monto ?? 25));
    const tolerancia = Math.max(0, parseInt(req.body.tolerancia_minutos ?? 15, 10));
    const moraEnabled = req.body.mora_enabled ? 1 : 0;
    const moraDeadline = String(req.body.mora_deadline || '').trim();
    const moraAmount = Math.max(0, parseFloat(req.body.mora_amount ?? 10));
    const waTemplatesJson = req.body.wa_templates_json !== undefined
      ? (typeof req.body.wa_templates_json === 'string' ? req.body.wa_templates_json : JSON.stringify(req.body.wa_templates_json))
      : null;

    await rcwRun(
      `UPDATE rcw_settings
       SET cuota_anual_monto = ?, multa_asamblea_monto = ?, multa_faena_monto = ?,
           tolerancia_minutos = ?, mora_enabled = ?, mora_deadline = ?, mora_amount = ?,
           wa_templates_json = COALESCE(?, wa_templates_json),
           updated_by = ?, updated_at = datetime('now')
       WHERE id = 1`,
      [cuota, multaAsamblea, multaFaena, tolerancia, moraEnabled, moraDeadline, moraAmount, waTemplatesJson, req.rcwUser.username]
    );
    await logAudit(
      'UPDATE_SETTINGS',
      'settings',
      1,
      `Cuota: S/ ${cuota}, Multa Asamblea: S/ ${multaAsamblea}, Multa Faena: S/ ${multaFaena}, Tolerancia: ${tolerancia} min, Mora: ${moraEnabled ? 'Sí S/ ' + moraAmount : 'No'}`,
      req.rcwUser.username
    );
    res.json({ ok: true, settings: await getSettingsRow() });
  } catch {
    res.status(500).json({ error: 'Error guardando configuración' });
  }
});

router.post('/settings/signature/:roleKey', requireRcwAuth(DIRECTIVA_FULL), config.uploadRcw.single('file'), async (req, res) => {
  try {
    const roleKey = req.params.roleKey;
    if (!['presidente', 'tesoreria'].includes(roleKey)) {
      return res.status(400).json({ error: 'Firma inválida (presidente o tesoreria)' });
    }
    if (!req.file) return res.status(400).json({ error: 'Selecciona una imagen PNG/JPG/WEBP válida' });

    const col = roleKey === 'presidente' ? 'firma_presidente_file' : 'firma_tesoreria_file';
    await rcwRun(`UPDATE rcw_settings SET ${col} = ?, updated_by = ?, updated_at = datetime('now') WHERE id = 1`, [
      req.file.filename,
      req.rcwUser.username
    ]);
    await logAudit('UPLOAD_SIGNATURE', 'settings', 1, `Firma/sello de ${roleKey} actualizado`, req.rcwUser.username);
    res.json({ ok: true, file: req.file.filename, url: `/api/rcw/uploads/${encodeURIComponent(req.file.filename)}` });
  } catch {
    res.status(500).json({ error: 'Error subiendo firma digital' });
  }
});

// ==================== MONITOREO Y RESPALDOS (ADMIN SOPORTE) ====================
router.get('/system/status', requireRcwAuth(['admin_soporte']), async (req, res) => {
  try {
    let dbSizeBytes = 0;
    try { dbSizeBytes = fs.statSync(RCW_DB_PATH).size; } catch {}
    const walMode = await rcwGet('PRAGMA journal_mode');
    const usersByRole = await rcwAll("SELECT role, COUNT(*) AS total FROM rcw_users WHERE status = 'Activo' GROUP BY role");
    const sociosTotal = await rcwGet('SELECT COUNT(*) AS total FROM rcw_socios');
    const ticketsTotal = await rcwGet('SELECT COUNT(*) AS total FROM rcw_tickets');
    const latestBackup = getLatestBackupInfo();

    let diskUsedPct = null;
    let diskFreeMb = null;
    try {
      if (typeof fs.statfsSync === 'function') {
        const st = fs.statfsSync(path.dirname(RCW_DB_PATH));
        const total = Number(st.blocks || 0) * Number(st.bsize || 0);
        const free = Number(st.bavail || st.bfree || 0) * Number(st.bsize || 0);
        if (total > 0) {
          diskFreeMb = Math.round(free / (1024 * 1024));
          diskUsedPct = Math.round(((total - free) / total) * 100);
        }
      }
    } catch {}

    let backupAgeHours = null;
    if (latestBackup && latestBackup.createdAt) {
      backupAgeHours = (Date.now() - new Date(latestBackup.createdAt).getTime()) / 3600000;
    }

    const alerts = [];
    if (!latestBackup) alerts.push('No se encontró ningún respaldo automático diario reciente.');
    else if (backupAgeHours !== null && backupAgeHours > 26) alerts.push(`El último respaldo automático tiene ${Math.round(backupAgeHours)} horas de antigüedad.`);
    if (diskUsedPct !== null && diskUsedPct >= 80) alerts.push(`Espacio en disco del servidor al ${diskUsedPct}% (${diskFreeMb} MB libres).`);

    res.json({
      uptimeSec: Math.round(process.uptime()),
      dbSizeBytes,
      dbMode: walMode ? walMode.journal_mode : 'wal',
      sociosTotal: sociosTotal ? sociosTotal.total : 0,
      ticketsTotal: ticketsTotal ? ticketsTotal.total : 0,
      usersByRole,
      latestBackup,
      diskUsedPct,
      diskFreeMb,
      backupAgeHours: backupAgeHours !== null ? Math.round(backupAgeHours * 10) / 10 : null,
      alerts
    });
  } catch {
    res.status(500).json({ error: 'Error obteniendo estado del sistema' });
  }
});

router.get('/audit', requireRcwAuth(MANAGERS), async (req, res) => {
  try {
    const action = String(req.query.action || '').trim();
    const user = String(req.query.role || req.query.user || '').trim();
    const from = String(req.query.from || '').trim();
    const to = String(req.query.to || '').trim();
    let sql = 'SELECT * FROM rcw_audit_logs WHERE 1=1';
    const params = [];
    if (action) { sql += ' AND UPPER(action) LIKE ?'; params.push(`%${action.toUpperCase()}%`); }
    if (user) { sql += ' AND LOWER(user_name) LIKE ?'; params.push(`%${user.toLowerCase()}%`); }
    if (/^\d{4}-\d{2}-\d{2}$/.test(from)) { sql += ' AND substr(created_at, 1, 10) >= ?'; params.push(from); }
    if (/^\d{4}-\d{2}-\d{2}$/.test(to)) { sql += ' AND substr(created_at, 1, 10) <= ?'; params.push(to); }
    sql += ' ORDER BY id DESC LIMIT 200';
    const logs = await rcwAll(sql, params);
    res.json({ logs });
  } catch {
    res.status(500).json({ error: 'Error al cargar auditoría' });
  }
});

// Mejora #46: Verificación de integridad de correlativos (TKT-, EGR-, REC-)
router.get('/system/correlatives-check', requireRcwAuth(['admin_soporte', 'presidente']), async (req, res) => {
  try {
    async function checkSeries(table, col, prefix) {
      const rows = await rcwAll(`SELECT ${col} AS code FROM ${table} WHERE ${col} IS NOT NULL AND ${col} != '' ORDER BY id ASC`);
      const nums = [];
      for (const r of rows) {
        const m = String(r.code).match(/-(\d+)$/);
        if (m) nums.push(parseInt(m[1], 10));
      }
      nums.sort((a, b) => a - b);
      const gaps = [];
      for (let i = 1; i < nums.length; i++) {
        if (nums[i] > nums[i - 1] + 1) {
          for (let g = nums[i - 1] + 1; g < nums[i] && gaps.length < 20; g++) {
            gaps.push(`${prefix}-${String(g).padStart(4, '0')}`);
          }
        }
      }
      return { total: nums.length, last: nums.length ? nums[nums.length - 1] : 0, gaps };
    }
    const year = new Date().getFullYear();
    const tickets = await checkSeries('rcw_tickets', 'ticket_code', `TKT-${year}`);
    const expenses = await checkSeries('rcw_expenses', 'expense_code', `EGR-${year}`);
    const reclamaciones = await checkSeries('rcw_reclamaciones', 'code', `REC-${year}`);
    res.json({ tickets, expenses, reclamaciones });
  } catch {
    res.status(500).json({ error: 'Error verificando correlativos' });
  }
});

router.get('/backup', requireRcwAuth(['admin_soporte']), (req, res) => {
  runDailyRcwBackup();
  const stamp = new Date().toISOString().slice(0, 10);
  res.download(RCW_DB_PATH, `rcw_apafa_backup_${stamp}.db`);
});

router.get('/backup/json', requireRcwAuth(['admin_soporte']), async (req, res) => {
  try {
    const payload = {
      exportedAt: new Date().toISOString(),
      institution: 'I.E. 7263 Roxanita Castro Witting (668-7263)',
      settings: await getSettingsRow(),
      socios: await rcwAll('SELECT * FROM rcw_socios'),
      hijos: await rcwAll('SELECT * FROM rcw_hijos'),
      sticker_history: await rcwAll('SELECT * FROM rcw_sticker_history'),
      events: await rcwAll('SELECT * FROM rcw_events'),
      attendance: await rcwAll('SELECT * FROM rcw_attendance'),
      cuotas_multas: await rcwAll('SELECT * FROM rcw_cuotas_multas'),
      tickets: await rcwAll('SELECT * FROM rcw_tickets'),
      justifications: await rcwAll('SELECT * FROM rcw_justifications'),
      comunicados: await rcwAll('SELECT * FROM rcw_comunicados'),
      audit_logs: await rcwAll('SELECT * FROM rcw_audit_logs ORDER BY id DESC LIMIT 500')
    };
    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="rcw_apafa_backup_${stamp}.json"`);
    res.send(JSON.stringify(payload, null, 2));
  } catch {
    res.status(500).json({ error: 'Error exportando respaldo JSON' });
  }
});

// ==================== KPIs SEGMENTADOS POR ROL ====================
function getLimaDateStr(d = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(d);
  } catch {
    return new Date(d.getTime() - 5 * 3600000).toISOString().slice(0, 10);
  }
}

router.get('/kpis', requireRcwAuth(STAFF_ROLES), async (req, res) => {
  try {
    const today = getLimaDateStr();
    const settings = await getSettingsRow();
    const totalSociosRow = await rcwGet('SELECT COUNT(*) AS total FROM rcw_socios');
    const habilitadosRow = await rcwGet("SELECT COUNT(*) AS total FROM rcw_socios WHERE status = 'Habilitado'");
    const completosRow = await rcwGet("SELECT COUNT(*) AS total FROM rcw_socios WHERE dni NOT LIKE 'PEND-%' AND length(dni) = 8 AND phone != '' AND barcode IS NOT NULL AND barcode != ''");
    const dniValidosRow = await rcwGet("SELECT COUNT(*) AS total FROM rcw_socios WHERE dni NOT LIKE 'PEND-%' AND length(dni) = 8");
    const sinDniRow = await rcwGet("SELECT COUNT(*) AS total FROM rcw_socios WHERE dni LIKE 'PEND-%' OR length(dni) != 8");
    const conWhatsappRow = await rcwGet("SELECT COUNT(*) AS total FROM rcw_socios WHERE phone IS NOT NULL AND phone != ''");
    const cuotaPagadaCountRow = await rcwGet("SELECT COUNT(DISTINCT socio_id) AS total FROM rcw_cuotas_multas WHERE type = 'cuota' AND status IN ('pagado','exonerado')");
    const hermanosRow = await rcwGet('SELECT COUNT(*) AS total FROM (SELECT socio_id FROM rcw_hijos GROUP BY socio_id HAVING COUNT(*) >= 2)');
    const porNivel = await rcwAll('SELECT level, COUNT(*) AS total FROM rcw_hijos GROUP BY level');
    const stickersEmitidos = await rcwGet("SELECT COUNT(DISTINCT socio_id) AS total FROM rcw_sticker_history WHERE status = 'activo'");
    const stickersAnulados = await rcwGet("SELECT COUNT(*) AS total FROM rcw_sticker_history WHERE status = 'anulado'");
    const eventosAbiertos = await rcwGet("SELECT COUNT(*) AS total FROM rcw_events WHERE status = 'abierto'");
    const eventosCerrados = await rcwGet("SELECT COUNT(*) AS total FROM rcw_events WHERE status = 'cerrado'");
    const justPendientes = await rcwGet("SELECT COUNT(*) AS total FROM rcw_justifications WHERE status = 'pendiente'");
    const justRecibidas = await rcwGet('SELECT COUNT(*) AS total FROM rcw_justifications');
    const asistenciasPorEstado = await rcwAll('SELECT status, COUNT(*) AS total FROM rcw_attendance GROUP BY status');

    const totalSocios = totalSociosRow ? totalSociosRow.total : 0;
    const habilitados = habilitadosRow ? habilitadosRow.total : 0;
    const cuotaProyectada = habilitados * Number(settings.cuota_anual_monto || 50);

    const cuotaCobradaRow = await rcwGet(
      "SELECT COALESCE(SUM(paid_amount), 0) AS total FROM rcw_cuotas_multas WHERE type = 'cuota'"
    );
    const multasResumen = await rcwGet(
      `SELECT COALESCE(SUM(amount), 0) AS generadas,
              COALESCE(SUM(CASE WHEN status = 'pagado' THEN paid_amount ELSE 0 END), 0) AS cobradas,
              COALESCE(SUM(CASE WHEN status IN ('pendiente','parcial') THEN amount - paid_amount ELSE 0 END), 0) AS pendientes
       FROM rcw_cuotas_multas WHERE type = 'multa'`
    );
    const finanzas = await rcwGet(
      "SELECT COALESCE(SUM(paid_amount), 0) AS recaudado, COALESCE(SUM(CASE WHEN status IN ('pendiente','parcial') THEN amount - paid_amount ELSE 0 END), 0) AS pendiente FROM rcw_cuotas_multas"
    );

    const cajaHoy = await rcwAll(
      `SELECT payment_method, COALESCE(SUM(total_amount), 0) AS total, COUNT(*) AS tickets
       FROM rcw_tickets
       WHERE status = 'vigente' AND substr(created_at, 1, 10) = ?
       GROUP BY payment_method`,
      [today]
    );
    const ticketsHoy = await rcwGet(
      `SELECT SUM(CASE WHEN status = 'vigente' THEN 1 ELSE 0 END) AS emitidos,
              SUM(CASE WHEN status = 'anulado' THEN 1 ELSE 0 END) AS anulados
       FROM rcw_tickets
       WHERE substr(created_at, 1, 10) = ?`,
      [today]
    );

    const lastAsamblea = await rcwGet("SELECT id, title, event_date FROM rcw_events WHERE LOWER(type) LIKE '%asamblea%' ORDER BY id DESC LIMIT 1");
    const lastFaena = await rcwGet("SELECT id, title, event_date FROM rcw_events WHERE LOWER(type) LIKE '%faena%' ORDER BY id DESC LIMIT 1");
    const calcEventPct = async (ev) => {
      if (!ev || habilitados === 0) return { title: ev ? ev.title : 'Sin registro', pct: 0 };
      const cnt = await rcwGet("SELECT COUNT(DISTINCT socio_id) AS total FROM rcw_attendance WHERE event_id = ? AND status IN ('puntual','tardanza')", [ev.id]);
      return { title: ev.title, pct: Math.min(100, Math.round(((cnt ? cnt.total : 0) / habilitados) * 100)) };
    };

    const activeEvent = await rcwGet("SELECT id, title, type, event_date, start_time FROM rcw_events WHERE status = 'abierto' ORDER BY id DESC LIMIT 1");
    let vocalLive = { puntuales: 0, tardanzas: 0, pendientes: habilitados, ultimos: [] };
    if (activeEvent) {
      const stats = await rcwAll('SELECT status, COUNT(*) AS total FROM rcw_attendance WHERE event_id = ? GROUP BY status', [activeEvent.id]);
      const map = new Map(stats.map((s) => [s.status, s.total]));
      const puntuales = map.get('puntual') || 0;
      const tardanzas = map.get('tardanza') || 0;
      const ultimos = await rcwAll(
        `SELECT a.status, a.created_at, s.parent_name, s.code, s.barcode
         FROM rcw_attendance a JOIN rcw_socios s ON s.id = a.socio_id
         WHERE a.event_id = ? ORDER BY a.id DESC LIMIT 6`,
        [activeEvent.id]
      );
      vocalLive = {
        eventId: activeEvent.id,
        eventTitle: activeEvent.title,
        puntuales,
        tardanzas,
        pendientes: Math.max(0, habilitados - puntuales - tardanzas),
        ultimos
      };
    }

    const usersByRole = await rcwAll("SELECT role, COUNT(*) AS total FROM rcw_users WHERE status = 'Activo' GROUP BY role");
    const recPend = await rcwGet("SELECT COUNT(*) AS total FROM rcw_reclamaciones WHERE status != 'Respondido'");
    const recTot = await rcwGet('SELECT COUNT(*) AS total FROM rcw_reclamaciones');
    const arcoPend = await rcwGet("SELECT COUNT(*) AS total FROM rcw_arco_requests WHERE status != 'Respondido'");
    const ingRow = await rcwGet("SELECT COALESCE(SUM(total_amount), 0) AS total FROM rcw_tickets WHERE status = 'vigente'");
    const egrRow = await rcwGet('SELECT COALESCE(SUM(amount), 0) AS total FROM rcw_expenses');
    const vouchPend = await rcwGet("SELECT COUNT(*) AS total FROM rcw_voucher_submissions WHERE status = 'PENDIENTE'");
    const voidPend = await rcwGet("SELECT COUNT(*) AS total FROM rcw_void_requests WHERE status = 'pendiente'");
    const todayStr = getLimaDateStr();
    const compHoy = await rcwGet("SELECT COUNT(*) AS total FROM rcw_payment_commitments WHERE status = 'pendiente' AND promised_date <= ?", [todayStr]);
    const totalIngresos = ingRow ? Number(ingRow.total || 0) : 0;
    const totalEgresos = egrRow ? Number(egrRow.total || 0) : 0;

    res.json({
      metaFamilias: 5000,
      totalSocios,
      habilitados,
      completos: completosRow ? completosRow.total : 0,
      pendientesDatos: Math.max(0, totalSocios - (completosRow ? completosRow.total : 0)),
      dniValidos: dniValidosRow ? dniValidosRow.total : 0,
      sinDni: sinDniRow ? sinDniRow.total : 0,
      conWhatsapp: conWhatsappRow ? conWhatsappRow.total : 0,
      cuotaPagadaCount: cuotaPagadaCountRow ? cuotaPagadaCountRow.total : 0,
      hermanosAgrupados: hermanosRow ? hermanosRow.total : 0,
      porNivel,
      stickers: {
        emitidos: stickersEmitidos ? stickersEmitidos.total : 0,
        pendientes: Math.max(0, totalSocios - (stickersEmitidos ? stickersEmitidos.total : 0)),
        anulados: stickersAnulados ? stickersAnulados.total : 0
      },
      eventos: {
        abiertos: eventosAbiertos ? eventosAbiertos.total : 0,
        cerrados: eventosCerrados ? eventosCerrados.total : 0
      },
      ultimaAsamblea: await calcEventPct(lastAsamblea),
      ultimaFaena: await calcEventPct(lastFaena),
      justificaciones: {
        pendientes: justPendientes ? justPendientes.total : 0,
        recibidas: justRecibidas ? justRecibidas.total : 0
      },
      asistenciasPorEstado,
      cuotaAnual: {
        montoUnitario: settings.cuota_anual_monto,
        cobrado: cuotaCobradaRow ? cuotaCobradaRow.total : 0,
        proyectado: cuotaProyectada,
        pct: cuotaProyectada > 0 ? Math.min(100, Math.round(((cuotaCobradaRow ? cuotaCobradaRow.total : 0) / cuotaProyectada) * 100)) : 0
      },
      multas: multasResumen || { generadas: 0, cobradas: 0, pendientes: 0 },
      finanzas: finanzas || { recaudado: 0, pendiente: 0 },
      totalIngresos,
      totalEgresos,
      saldoNeto: totalIngresos - totalEgresos,
      vouchersPendientes: vouchPend ? vouchPend.total : 0,
      compromisosHoy: compHoy ? compHoy.total : 0,
      voidRequestsPendientes: voidPend ? voidPend.total : 0,
      cajaHoy,
      ticketsHoy: { emitidos: (ticketsHoy && ticketsHoy.emitidos) || 0, anulados: (ticketsHoy && ticketsHoy.anulados) || 0 },
      vocalLive,
      usersByRole,
      reclamaciones: { pendientes: (recPend && recPend.total) || 0, total: (recTot && recTot.total) || 0 },
      arco: { pendientes: (arcoPend && arcoPend.total) || 0 }
    });
  } catch (err) {
    res.status(500).json({ error: 'Error al calcular KPIs' });
  }
});

// ==================== PORTAL PADRES DE FAMILIA ====================
router.get('/padre/portal', requireRcwAuth(['padres_familia', 'admin_soporte']), async (req, res) => {
  try {
    let socio = null;
    if (req.rcwUser.socioId) {
      socio = await rcwGet('SELECT * FROM rcw_socios WHERE id = ?', [req.rcwUser.socioId]);
    } else if (req.rcwUser.dni) {
      socio = await rcwGet('SELECT * FROM rcw_socios WHERE dni = ?', [req.rcwUser.dni]);
    }
    if (!socio) {
      socio = await rcwGet('SELECT * FROM rcw_socios ORDER BY id ASC LIMIT 1');
    }
    if (!socio) return res.status(404).json({ error: 'No hay datos familiares vinculados' });

    const hijos = await rcwAll('SELECT * FROM rcw_hijos WHERE socio_id = ?', [socio.id]);
    const debt = await computeSocioDebt(socio.id);
    const cuotas = await rcwAll('SELECT * FROM rcw_cuotas_multas WHERE socio_id = ? ORDER BY id DESC', [socio.id]);
    const tickets = await rcwAll('SELECT * FROM rcw_tickets WHERE socio_id = ? ORDER BY id DESC', [socio.id]);
    const asistencias = await rcwAll(
      `SELECT a.status, a.mode, a.created_at, e.title, e.type, e.event_date
       FROM rcw_attendance a JOIN rcw_events e ON e.id = a.event_id
       WHERE a.socio_id = ? ORDER BY a.id DESC LIMIT 30`,
      [socio.id]
    );
    const totalAtt = asistencias.length;
    const validAtt = asistencias.filter((a) => ['puntual', 'tardanza', 'justificado'].includes(a.status)).length;
    const nextEvent = await rcwGet("SELECT id, type, title, event_date, start_time, location FROM rcw_events WHERE status = 'abierto' ORDER BY event_date ASC LIMIT 1");
    const comunicados = await rcwAll('SELECT * FROM rcw_comunicados WHERE published = 1 ORDER BY id DESC LIMIT 10');
    const settings = await getSettingsRow();
    const vouchers = await rcwAll('SELECT * FROM rcw_voucher_submissions WHERE socio_id = ? ORDER BY id DESC LIMIT 30', [socio.id]);
    const commitments = await rcwAll('SELECT * FROM rcw_payment_commitments WHERE socio_id = ? ORDER BY id DESC LIMIT 20', [socio.id]);
    const stickerHistory = await rcwAll('SELECT * FROM rcw_sticker_history WHERE socio_id = ? ORDER BY id DESC LIMIT 20', [socio.id]);

    res.json({
      socio: { ...socio, password_hash: undefined, hasCustomPassword: Boolean(socio.password_hash) },
      hijos,
      deuda: debt,
      cuotas,
      tickets: tickets.map((t) => ({ ...t, items: (() => { try { return JSON.parse(t.items_json || '[]'); } catch { return []; } })() })),
      vouchers,
      commitments,
      stickerHistory,
      asistencias,
      pctCumplimiento: totalAtt > 0 ? Math.round((validAtt / totalAtt) * 100) : 100,
      nextEvent,
      comunicados,
      settings
    });
  } catch {
    res.status(500).json({ error: 'Error cargando portal familiar' });
  }
});

// ==================== PADRÓN (HASTA 5,000 FAMILIAS), HERMANOS E IMPORTACIÓN ====================
router.get('/socios', requireRcwAuth(STAFF_ROLES), async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const level = String(req.query.level || '').trim();
    const dniFilter = String(req.query.dniFilter || '').trim();
    const allFlag = req.query.all === '1';
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = allFlag ? 250 : Math.min(200, Math.max(10, parseInt(req.query.limit || '50', 10)));

    const socios = await rcwAll('SELECT * FROM rcw_socios ORDER BY parent_name ASC');
    const hijos = await rcwAll('SELECT * FROM rcw_hijos');
    const cuotas = await rcwAll("SELECT socio_id, type, amount, paid_amount, status FROM rcw_cuotas_multas");

    const hijosMap = new Map();
    for (const h of hijos) {
      if (!hijosMap.has(h.socio_id)) hijosMap.set(h.socio_id, []);
      hijosMap.get(h.socio_id).push(h);
    }

    const debtMap = new Map();
    for (const c of cuotas) {
      if (!debtMap.has(c.socio_id)) {
        debtMap.set(c.socio_id, { cuotaPagada: false, cuotaPendiente: 0, multasPendientes: 0, saldoPendiente: 0 });
      }
      const d = debtMap.get(c.socio_id);
      const saldo = Math.max(0, Number(c.amount || 0) - Number(c.paid_amount || 0));
      if (c.type === 'cuota') {
        if (c.status === 'pagado' || c.status === 'exonerado') d.cuotaPagada = true;
        else if (c.status === 'pendiente' || c.status === 'parcial') d.cuotaPendiente += saldo;
      } else if (c.type === 'multa' && (c.status === 'pendiente' || c.status === 'parcial')) {
        d.multasPendientes += saldo;
      }
      d.saldoPendiente = d.cuotaPendiente + d.multasPendientes;
    }

    let list = socios.map((s) => {
      const { password_hash, ...safeSocio } = s;
      const hList = hijosMap.get(s.id) || [];
      const debt = debtMap.get(s.id) || { cuotaPagada: false, cuotaPendiente: 0, multasPendientes: 0, saldoPendiente: 0 };
      return {
        ...safeSocio,
        hasCustomPassword: Boolean(password_hash),
        hijos: hList,
        hermanosCount: hList.length,
        saldoPendiente: debt.saldoPendiente,
        cuotaPagada: debt.cuotaPagada,
        cuotaPendiente: debt.cuotaPendiente,
        multasPendientes: debt.multasPendientes
      };
    });

    const counts = {
      all: list.length,
      valid: list.filter((s) => /^\d{8}$/.test(String(s.dni || ''))).length,
      pending: list.filter((s) => String(s.dni || '').startsWith('PEND-')).length
    };

    if (dniFilter === 'pending') {
      list = list.filter((s) => String(s.dni || '').startsWith('PEND-'));
    } else if (dniFilter === 'valid') {
      list = list.filter((s) => /^\d{8}$/.test(String(s.dni || '')));
    }
    if (level) {
      list = list.filter((s) => s.hijos.some((h) => h.level === level));
    }
    if (q) {
      list = list.filter((s) =>
        s.code.toLowerCase().includes(q) ||
        s.dni.includes(q) ||
        s.parent_name.toLowerCase().includes(q) ||
        (s.barcode || '').toLowerCase().includes(q) ||
        s.hijos.some((h) => h.student_name.toLowerCase().includes(q))
      );
    }

    const total = list.length;
    const offset = (page - 1) * limit;
    const paginated = allFlag ? list : list.slice(offset, offset + limit);

    res.json({ total, page, limit, counts, socios: paginated });
  } catch {
    res.status(500).json({ error: 'Error al listar padrón' });
  }
});

router.post('/socios', requireRcwAuth(['admin_soporte', 'presidente', 'vicepresidente', 'vocal']), async (req, res) => {
  try {
    const dni = String(req.body.dni || '').trim();
    const parentName = String(req.body.parent_name || '').trim();
    const phone = String(req.body.phone || '').trim();
    const email = String(req.body.email || '').trim();
    const address = String(req.body.address || '').trim();
    const hijos = Array.isArray(req.body.hijos) ? req.body.hijos : [];
    if (!dni || !parentName) return res.status(400).json({ error: 'DNI y nombre de apoderado requeridos' });

    // Detección automática de hermanos: si el DNI ya existe, agrupa los hijos bajo la misma familia
    const existing = await rcwGet('SELECT * FROM rcw_socios WHERE dni = ?', [dni]);
    if (existing) {
      let addedKids = 0;
      for (const h of hijos) {
        if (h && h.student_name) {
          await rcwRun(
            'INSERT INTO rcw_hijos (socio_id, student_name, level, grade_section) VALUES (?, ?, ?, ?)',
            [existing.id, h.student_name.trim(), h.level || 'Primaria 7263', h.grade_section || '']
          );
          addedKids++;
        }
      }
      await rcwRun(
        "UPDATE rcw_socios SET parent_name = ?, phone = COALESCE(NULLIF(?,''), phone), updated_at = datetime('now') WHERE id = ?",
        [parentName, phone, existing.id]
      );
      await logAudit('GROUP_SIBLINGS', 'socio', existing.id, `Agrupados ${addedKids} hijo(s) bajo DNI ${dni}`, req.rcwUser.username);
      return res.json({ id: existing.id, code: existing.code, barcode: existing.barcode, merged: true });
    }

    const maxRow = await rcwGet('SELECT COALESCE(MAX(id), 0) AS maxId FROM rcw_socios');
    const nextNum = (maxRow ? maxRow.maxId : 0) + 1;
    const code = req.body.code || ('RCW-26-' + String(nextNum).padStart(4, '0'));
    const finalBarcode = normalizeBarcode(req.body.barcode || code);

    const privacyAcceptedAt = req.body.privacy_accepted ? new Date().toISOString() : '';

    const ins = await rcwRun(
      'INSERT INTO rcw_socios (code, dni, parent_name, phone, email, address, barcode, privacy_accepted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [code, dni, parentName, phone, email, address, finalBarcode, privacyAcceptedAt]
    );

    for (const h of hijos) {
      if (h && h.student_name) {
        await rcwRun(
          'INSERT INTO rcw_hijos (socio_id, student_name, level, grade_section) VALUES (?, ?, ?, ?)',
          [ins.lastID, h.student_name.trim(), h.level || 'Primaria 7263', h.grade_section || '']
        );
      }
    }

    // Generar cuota anual pendiente automática según configuración vigente
    const settings = await getSettingsRow();
    if (Number(settings.cuota_anual_monto) > 0) {
      await rcwRun(
        "INSERT INTO rcw_cuotas_multas (socio_id, concept, type, amount, paid_amount, status) VALUES (?, 'Cuota anual APAFA 2026', 'cuota', ?, 0, 'pendiente')",
        [ins.lastID, Number(settings.cuota_anual_monto)]
      );
    }

    await rcwRun(
      'INSERT INTO rcw_sticker_history (socio_id, barcode, status, reason, changed_by) VALUES (?, ?, ?, ?, ?)',
      [ins.lastID, finalBarcode, 'activo', 'Asignación inicial', req.rcwUser.username]
    );
    await logAudit('CREATE', 'socio', ins.lastID, `Familia ${code} (${dni}) registrada`, req.rcwUser.username);
    res.status(201).json({ id: ins.lastID, code, barcode: finalBarcode });
  } catch (err) {
    res.status(400).json({ error: err.message || 'No se pudo registrar la familia (DNI o sticker duplicado)' });
  }
});

router.put('/socios/:id', requireRcwAuth(DIRECTIVA_FULL), async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { parent_name, phone, email, address, status, hijos, occupation } = req.body;
    const rawDni = req.body.dni !== undefined ? String(req.body.dni || '').trim() : null;
    const cleanDni = rawDni ? rawDni : null;
    const cleanOcc = occupation !== undefined ? String(occupation || '').trim() : null;
    await rcwRun(
      `UPDATE rcw_socios
       SET dni = COALESCE(?, dni),
           parent_name = COALESCE(?, parent_name), phone = COALESCE(?, phone),
           email = COALESCE(?, email), address = COALESCE(?, address),
           occupation = COALESCE(?, occupation),
           status = COALESCE(?, status), updated_at = datetime('now')
       WHERE id = ?`,
      [cleanDni, parent_name, phone, email, address, cleanOcc, status, id]
    );
    if (Array.isArray(hijos)) {
      await rcwRun('DELETE FROM rcw_hijos WHERE socio_id = ?', [id]);
      for (const h of hijos) {
        if (h && h.student_name) {
          await rcwRun(
            'INSERT INTO rcw_hijos (socio_id, student_name, level, grade_section) VALUES (?, ?, ?, ?)',
            [id, h.student_name.trim(), h.level || 'Primaria 7263', h.grade_section || '']
          );
        }
      }
    }
    await logAudit('UPDATE', 'socio', id, 'Datos de familia/hijos actualizados', req.rcwUser.username);
    res.json({ ok: true });
  } catch {
    res.status(400).json({ error: 'Error al actualizar familia (verifique que el DNI no esté duplicado)' });
  }
});

router.post('/socios/:id/reset-password', requireRcwAuth(['admin_soporte', 'presidente']), async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    await rcwRun(
      "UPDATE rcw_socios SET password_hash = '', updated_at = datetime('now') WHERE id = ?",
      [id]
    );
    await logAudit('RESET_PARENT_PASS', 'socio', id, 'Clave restablecida al DNI inicial', req.rcwUser.username);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'No se pudo restablecer la clave' });
  }
});

router.post('/socios/import', requireRcwAuth(DIRECTIVA_FULL), async (req, res) => {
  try {
    const rows = Array.isArray(req.body.rows) ? req.body.rows : [];
    const settings = await getSettingsRow();
    let created = 0;
    let groupedSiblings = 0;
    let skipped = 0;

    await rcwRun('BEGIN TRANSACTION');
    try {
      for (const r of rows) {
        const dni = String(r.dni || '').trim();
        const parentName = String(r.parent_name || r.apoderado || '').trim();
        if (!dni || !parentName) { skipped++; continue; }

        const studentName = String(r.student_name || r.estudiante || '').trim();
        const level = String(r.level || r.nivel || 'Primaria 7263').trim();
        const gradeSection = String(r.grade_section || r.grado_seccion || '').trim();

        const existing = await rcwGet('SELECT id FROM rcw_socios WHERE dni = ?', [dni]);
        if (existing) {
          await rcwRun(
            "UPDATE rcw_socios SET parent_name = ?, phone = COALESCE(NULLIF(?,''), phone), updated_at = datetime('now') WHERE id = ?",
            [parentName, String(r.phone || r.telefono || '').trim(), existing.id]
          );
          if (studentName) {
            const dupKid = await rcwGet('SELECT id FROM rcw_hijos WHERE socio_id = ? AND LOWER(student_name) = LOWER(?)', [existing.id, studentName]);
            if (!dupKid) {
              await rcwRun('INSERT INTO rcw_hijos (socio_id, student_name, level, grade_section) VALUES (?, ?, ?, ?)', [existing.id, studentName, level, gradeSection]);
              groupedSiblings++;
            }
          }
        } else {
          const maxRow = await rcwGet('SELECT COALESCE(MAX(id), 0) AS maxId FROM rcw_socios');
          const nextNum = (maxRow ? maxRow.maxId : 0) + 1;
          const code = 'RCW-26-' + String(nextNum).padStart(4, '0');
          const barcode = normalizeBarcode(r.barcode || r.sticker || code);

          const ins = await rcwRun(
            'INSERT INTO rcw_socios (code, dni, parent_name, phone, barcode) VALUES (?, ?, ?, ?, ?)',
            [code, dni, parentName, String(r.phone || r.telefono || '').trim(), barcode]
          );
          if (studentName) {
            await rcwRun('INSERT INTO rcw_hijos (socio_id, student_name, level, grade_section) VALUES (?, ?, ?, ?)', [ins.lastID, studentName, level, gradeSection]);
          }
          if (Number(settings.cuota_anual_monto) > 0) {
            await rcwRun(
              "INSERT INTO rcw_cuotas_multas (socio_id, concept, type, amount, paid_amount, status) VALUES (?, 'Cuota anual APAFA 2026', 'cuota', ?, 0, 'pendiente')",
              [ins.lastID, Number(settings.cuota_anual_monto)]
            );
          }
          await rcwRun(
            'INSERT INTO rcw_sticker_history (socio_id, barcode, status, reason, changed_by) VALUES (?, ?, ?, ?, ?)',
            [ins.lastID, barcode, 'activo', 'Importación masiva', req.rcwUser.username]
          );
          created++;
        }
      }
      await rcwRun('COMMIT');
    } catch (txErr) {
      await rcwRun('ROLLBACK').catch(() => {});
      throw txErr;
    }

    await logAudit('IMPORT', 'socios', '', `Creadas: ${created}, Hermanos agrupados: ${groupedSiblings}, Omitidas: ${skipped}`, req.rcwUser.username);
    res.json({ created, groupedSiblings, updated: groupedSiblings, skipped });
  } catch {
    res.status(500).json({ error: 'Error en importación masiva' });
  }
});

// ==================== STICKERS E HISTORIAL ====================
router.post('/socios/:id/reassign-sticker', requireRcwAuth(DIRECTIVA_FULL), async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const newBarcode = normalizeBarcode(req.body.newBarcode);
    const reason = String(req.body.reason || 'Reasignación por pérdida o deterioro').trim();
    if (!newBarcode) return res.status(400).json({ error: 'Nuevo código de sticker requerido' });

    const inUse = await rcwGet('SELECT id FROM rcw_socios WHERE barcode = ? AND id != ?', [newBarcode, id]);
    if (inUse) return res.status(409).json({ error: 'Ese código ya pertenece a otra familia' });

    const blocked = await rcwGet("SELECT id FROM rcw_sticker_history WHERE barcode = ? AND status = 'anulado'", [newBarcode]);
    if (blocked) return res.status(409).json({ error: 'Ese código fue anulado anteriormente por pérdida o deterioro' });

    await rcwRun("UPDATE rcw_sticker_history SET status = 'anulado', reason = ? WHERE socio_id = ? AND status = 'activo'", [reason, id]);
    await rcwRun("UPDATE rcw_socios SET barcode = ?, updated_at = datetime('now') WHERE id = ?", [newBarcode, id]);
    await rcwRun(
      'INSERT INTO rcw_sticker_history (socio_id, barcode, status, reason, changed_by) VALUES (?, ?, ?, ?, ?)',
      [id, newBarcode, 'activo', reason, req.rcwUser.username]
    );
    await logAudit('REASSIGN_STICKER', 'socio', id, `Sticker reasignado a ${newBarcode} (${reason})`, req.rcwUser.username);
    res.json({ ok: true, barcode: newBarcode });
  } catch {
    res.status(500).json({ error: 'Error al reasignar sticker' });
  }
});

router.get('/socios/:id/stickers', requireRcwAuth(MANAGERS), async (req, res) => {
  try {
    const history = await rcwAll('SELECT * FROM rcw_sticker_history WHERE socio_id = ? ORDER BY id DESC', [parseInt(req.params.id, 10)]);
    res.json({ history });
  } catch {
    res.status(500).json({ error: 'Error al cargar historial de stickers' });
  }
});

// ==================== EVENTOS, ESCÁNER, CIERRE, BLOQUEO Y REAPERTURA ====================
router.get('/events', requireRcwAuth(ALL_ROLES), async (req, res) => {
  try {
    const events = await rcwAll('SELECT * FROM rcw_events ORDER BY id DESC');
    res.json({ events });
  } catch {
    res.status(500).json({ error: 'Error al listar eventos' });
  }
});

router.post('/events', requireRcwAuth(DIRECTIVA_FULL), async (req, res) => {
  try {
    const { type, title, event_date, start_time, tolerance_min, location, description, fine_amount } = req.body;
    if (!title || !event_date) return res.status(400).json({ error: 'Título y fecha requeridos' });
    const settings = await getSettingsRow();
    const isFaena = String(type || '').toLowerCase().includes('faena');
    const finalFine = fine_amount !== undefined && fine_amount !== ''
      ? parseFloat(fine_amount)
      : (isFaena ? Number(settings.multa_faena_monto) : Number(settings.multa_asamblea_monto));
    const finalTol = tolerance_min !== undefined && tolerance_min !== ''
      ? parseInt(tolerance_min, 10)
      : Number(settings.tolerancia_minutos);

    const ins = await rcwRun(
      `INSERT INTO rcw_events (type, title, event_date, start_time, tolerance_min, location, description, status, locked, fine_amount)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'abierto', 0, ?)`,
      [type || 'Asamblea APAFA', title.trim(), event_date, start_time || '08:00', finalTol, location || 'Local institucional, Huertos de Manchay', description || '', finalFine]
    );
    await logAudit('CREATE_EVENT', 'event', ins.lastID, `${title} (multa S/ ${finalFine})`, req.rcwUser.username);
    res.status(201).json({ id: ins.lastID });
  } catch {
    res.status(500).json({ error: 'Error al crear evento' });
  }
});

router.get('/events/:id/attendance', requireRcwAuth(STAFF_ROLES), async (req, res) => {
  try {
    const eventId = parseInt(req.params.id, 10);
    const rows = await rcwAll(
      `SELECT a.*, s.code, s.dni, s.parent_name, s.barcode, s.phone
       FROM rcw_attendance a
       JOIN rcw_socios s ON s.id = a.socio_id
       WHERE a.event_id = ?
       ORDER BY a.id DESC`,
      [eventId]
    );
    const byVocalMap = {};
    for (const r of rows) {
      const v = r.marked_by || 'puerta';
      byVocalMap[v] = (byVocalMap[v] || 0) + 1;
    }
    const byVocal = Object.keys(byVocalMap).map((k) => ({ marked_by: k, total: byVocalMap[k] })).sort((a, b) => b.total - a.total);
    const incidents = await rcwAll('SELECT * FROM rcw_door_incidents WHERE event_id = ? ORDER BY id DESC LIMIT 50', [eventId]);
    res.json({ attendance: rows, byVocal, incidents });
  } catch {
    res.status(500).json({ error: 'Error al listar asistencia' });
  }
});

router.post('/events/:id/attendance', requireRcwAuth(['admin_soporte', 'presidente', 'vicepresidente', 'vocal']), async (req, res) => {
  try {
    const eventId = parseInt(req.params.id, 10);
    const code = normalizeBarcode(req.body.code);
    const mode = String(req.body.mode || 'entrada').trim();
    if (!code) return res.status(400).json({ error: 'Código o DNI requerido' });

    const ev = await rcwGet('SELECT * FROM rcw_events WHERE id = ?', [eventId]);
    if (!ev) return res.status(404).json({ error: 'Evento no encontrado' });
    if (ev.status === 'cerrado' || ev.locked === 1) {
      return res.status(409).json({ error: 'EVENTO CERRADO Y BLOQUEADO: solo Presidencia puede reabrirlo con motivo.' });
    }

    const anulado = await rcwGet("SELECT * FROM rcw_sticker_history WHERE UPPER(barcode) = ? AND status = 'anulado'", [code]);
    if (anulado) {
      return res.status(409).json({ error: 'STICKER ANULADO: este código fue dado de baja por pérdida o deterioro.' });
    }

    let socio = await rcwGet(
      'SELECT * FROM rcw_socios WHERE UPPER(barcode) = ? OR UPPER(code) = ? OR dni = ?',
      [code, code, code]
    );
    // Mejora #18: Búsqueda por nombre de estudiante en puerta si no coincide código/DNI
    if (!socio && code.length >= 3) {
      const childMatch = await rcwGet(
        'SELECT s.* FROM rcw_hijos h JOIN rcw_socios s ON s.id = h.socio_id WHERE UPPER(h.student_name) LIKE ? LIMIT 1',
        [`%${code}%`]
      );
      if (childMatch) socio = childMatch;
    }
    if (!socio) return res.status(404).json({ error: 'Familia no encontrada con ese código, DNI o nombre de estudiante' });

    const dup = await rcwGet(
      'SELECT * FROM rcw_attendance WHERE event_id = ? AND socio_id = ? AND mode = ?',
      [eventId, socio.id, mode]
    );
    const hijos = await rcwAll('SELECT student_name, level, grade_section FROM rcw_hijos WHERE socio_id = ?', [socio.id]);
    const deuda = await computeSocioDebt(socio.id);

    if (dup) {
      return res.status(409).json({
        duplicate: true,
        error: `DUPLICADO: ya marcó ingreso (${dup.created_at}) por ${dup.marked_by || 'puerta'}.`,
        firstScanAt: dup.created_at,
        markedBy: dup.marked_by,
        socio: { ...socio, hijos },
        deuda
      });
    }

    let attStatus = 'puntual';
    if (ev.start_time) {
      const now = new Date();
      const parts = ev.start_time.split(':');
      const limit = new Date();
      limit.setHours(parseInt(parts[0] || '8', 10), parseInt(parts[1] || '0', 10) + Number(ev.tolerance_min || 15), 0, 0);
      if (now > limit) attStatus = 'tardanza';
    }

    const ins = await rcwRun(
      'INSERT INTO rcw_attendance (event_id, socio_id, mode, status, marked_by) VALUES (?, ?, ?, ?, ?)',
      [eventId, socio.id, mode, attStatus, req.rcwUser.username]
    );
    res.status(201).json({
      id: ins.lastID,
      status: attStatus,
      marked_by: req.rcwUser.username,
      created_at: new Date().toISOString(),
      socio: { ...socio, hijos },
      deuda
    });
  } catch {
    res.status(500).json({ error: 'Error al registrar asistencia' });
  }
});

router.post('/events/:id/close', requireRcwAuth(DIRECTIVA_FULL), async (req, res) => {
  try {
    const eventId = parseInt(req.params.id, 10);
    const ev = await rcwGet('SELECT * FROM rcw_events WHERE id = ?', [eventId]);
    if (!ev) return res.status(404).json({ error: 'Evento no encontrado' });
    if (ev.status === 'cerrado' && ev.locked === 1) {
      return res.status(409).json({ error: 'El evento ya está cerrado y bloqueado' });
    }

    const socios = await rcwAll("SELECT id FROM rcw_socios WHERE status = 'Habilitado'");
    const presentes = await rcwAll('SELECT DISTINCT socio_id FROM rcw_attendance WHERE event_id = ?', [eventId]);
    const justAprobadas = await rcwAll("SELECT DISTINCT socio_id FROM rcw_justifications WHERE event_id = ? AND status = 'aprobado'", [eventId]);
    const exemptSet = new Set([...presentes.map((p) => p.socio_id), ...justAprobadas.map((j) => j.socio_id)]);

    let faltos = 0;
    for (const s of socios) {
      if (!exemptSet.has(s.id)) {
        faltos++;
        await rcwRun(
          "INSERT INTO rcw_attendance (event_id, socio_id, mode, status, marked_by) VALUES (?, ?, 'cierre', 'falta', ?)",
          [eventId, s.id, req.rcwUser.username]
        );
        if (Number(ev.fine_amount) > 0) {
          const existsFine = await rcwGet("SELECT id FROM rcw_cuotas_multas WHERE event_id = ? AND socio_id = ? AND type = 'multa'", [eventId, s.id]);
          if (!existsFine) {
            await rcwRun(
              "INSERT INTO rcw_cuotas_multas (socio_id, concept, type, amount, paid_amount, status, event_id) VALUES (?, ?, 'multa', ?, 0, 'pendiente', ?)",
              [s.id, `Multa por falta (${ev.type}): ${ev.title}`, Number(ev.fine_amount), eventId]
            );
          }
        }
      }
    }

    await rcwRun("UPDATE rcw_events SET status = 'cerrado', locked = 1 WHERE id = ?", [eventId]);
    await logAudit('CLOSE_EVENT', 'event', eventId, `Cerrado y bloqueado. Asistentes: ${presentes.length}, Faltas: ${faltos}`, req.rcwUser.username);
    res.json({ ok: true, asistentes: presentes.length, faltos, total: socios.length });
  } catch {
    res.status(500).json({ error: 'Error al cerrar evento' });
  }
});

// EXCLUSIVO de Presidencia: reabrir un evento cerrado con motivo obligatorio
router.post('/events/:id/reopen', requireRcwAuth(['presidente']), async (req, res) => {
  try {
    const eventId = parseInt(req.params.id, 10);
    const reason = String(req.body.reason || '').trim();
    if (!reason || reason.length < 5) {
      return res.status(400).json({ error: 'Debes registrar un motivo obligatorio (mín. 5 caracteres) para reabrir el evento.' });
    }
    const ev = await rcwGet('SELECT * FROM rcw_events WHERE id = ?', [eventId]);
    if (!ev) return res.status(404).json({ error: 'Evento no encontrado' });

    await rcwRun("UPDATE rcw_events SET status = 'abierto', locked = 0, reopen_count = reopen_count + 1 WHERE id = ?", [eventId]);
    await logAudit('REOPEN_EVENT', 'event', eventId, `Evento reabierto por Presidencia. Motivo: ${reason}`, req.rcwUser.username);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Error al reabrir evento' });
  }
});

// Acta de Asamblea con quórum
router.get('/events/:id/acta', requireRcwAuth(MANAGERS), async (req, res) => {
  try {
    const eventId = parseInt(req.params.id, 10);
    const ev = await rcwGet('SELECT * FROM rcw_events WHERE id = ?', [eventId]);
    if (!ev) return res.status(404).json({ error: 'Evento no encontrado' });

    const habilitadosRow = await rcwGet("SELECT COUNT(*) AS total FROM rcw_socios WHERE status = 'Habilitado'");
    const records = await rcwAll(
      `SELECT a.socio_id, a.status, a.mode, a.justification, a.marked_by, a.created_at,
              s.code, s.dni, s.parent_name, s.phone
       FROM rcw_attendance a JOIN rcw_socios s ON s.id = a.socio_id
       WHERE a.event_id = ? ORDER BY s.parent_name ASC`,
      [eventId]
    );
    const attendedIds = new Set(records.map((r) => r.socio_id));
    const allEnabled = await rcwAll("SELECT id, code, dni, parent_name, phone FROM rcw_socios WHERE status = 'Habilitado' ORDER BY parent_name ASC");
    const absentees = allEnabled.filter((s) => !attendedIds.has(s.id));
    const presentes = records.filter((r) => r.status === 'puntual').length;
    const tardanzas = records.filter((r) => r.status === 'tardanza').length;
    const justificados = records.filter((r) => r.status === 'justificado').length;
    const faltas = records.filter((r) => r.status === 'falta').length;
    const habilitados = habilitadosRow ? habilitadosRow.total : 0;
    const pctAsistencia = habilitados > 0 ? Math.round(((presentes + tardanzas) / habilitados) * 100) : 0;

    res.json({
      event: ev,
      settings: await getSettingsRow(),
      quorum: { habilitados, presentes, tardanzas, justificados, faltas, pctAsistencia },
      records,
      absentees
    });
  } catch {
    res.status(500).json({ error: 'Error generando acta' });
  }
});

// ==================== JUSTIFICACIONES Y EXONERACIONES ====================
router.get('/justifications', requireRcwAuth(['admin_soporte', 'presidente', 'vicepresidente', 'secretaria', 'padres_familia']), async (req, res) => {
  try {
    let sql = `SELECT j.*, e.title AS event_title, e.event_date, e.type AS event_type,
                      s.parent_name, s.dni, s.code AS socio_code
               FROM rcw_justifications j
               JOIN rcw_events e ON e.id = j.event_id
               JOIN rcw_socios s ON s.id = j.socio_id`;
    const params = [];
    if (req.rcwUser.role === 'padres_familia' && req.rcwUser.socioId) {
      sql += ' WHERE j.socio_id = ?';
      params.push(req.rcwUser.socioId);
    }
    sql += ' ORDER BY j.id DESC LIMIT 150';
    const rows = await rcwAll(sql, params);
    res.json({ justifications: rows });
  } catch {
    res.status(500).json({ error: 'Error al listar justificaciones' });
  }
});

router.post('/justifications', requireRcwAuth(['admin_soporte', 'presidente', 'vicepresidente', 'padres_familia']), config.uploadRcw.single('attachment'), async (req, res) => {
  try {
    const eventId = parseInt(req.body.event_id, 10);
    const socioId = req.rcwUser.role === 'padres_familia' && req.rcwUser.socioId
      ? req.rcwUser.socioId
      : parseInt(req.body.socio_id, 10);
    const reason = String(req.body.reason || '').trim();
    if (!eventId || !socioId || !reason) {
      return res.status(400).json({ error: 'Evento, familia y motivo requeridos' });
    }
    const attachment = req.file ? req.file.filename : '';
    const ins = await rcwRun(
      'INSERT INTO rcw_justifications (event_id, socio_id, reason, attachment_file, status, created_by) VALUES (?, ?, ?, ?, ?, ?)',
      [eventId, socioId, reason, attachment, 'pendiente', req.rcwUser.username]
    );
    await logAudit('CREATE_JUSTIFICATION', 'justification', ins.lastID, `Evento ${eventId}, Socio ${socioId}`, req.rcwUser.username);
    res.status(201).json({ id: ins.lastID, attachment });
  } catch {
    res.status(500).json({ error: 'Error registrando justificación' });
  }
});

router.post('/justifications/:id/review', requireRcwAuth(['presidente']), async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const decision = String(req.body.status || '').trim();
    const note = String(req.body.review_note || '').trim();
    if (!['aprobado', 'rechazado'].includes(decision)) {
      return res.status(400).json({ error: 'Decisión inválida (aprobado o rechazado)' });
    }
    const j = await rcwGet('SELECT * FROM rcw_justifications WHERE id = ?', [id]);
    if (!j) return res.status(404).json({ error: 'Justificación no encontrada' });

    await rcwRun(
      "UPDATE rcw_justifications SET status = ?, reviewed_by = ?, review_note = ?, reviewed_at = datetime('now') WHERE id = ?",
      [decision, req.rcwUser.username, note, id]
    );

    if (decision === 'aprobado') {
      const att = await rcwGet('SELECT id FROM rcw_attendance WHERE event_id = ? AND socio_id = ?', [j.event_id, j.socio_id]);
      if (att) {
        await rcwRun("UPDATE rcw_attendance SET status = 'justificado', justification = ? WHERE id = ?", [j.reason, att.id]);
      } else {
        await rcwRun(
          "INSERT INTO rcw_attendance (event_id, socio_id, mode, status, justification, marked_by) VALUES (?, ?, 'justificado', 'justificado', ?, ?)",
          [j.event_id, j.socio_id, j.reason, req.rcwUser.username]
        );
      }
      await rcwRun(
        "UPDATE rcw_cuotas_multas SET status = 'exonerado', updated_at = datetime('now') WHERE event_id = ? AND socio_id = ? AND type = 'multa' AND status IN ('pendiente','parcial')",
        [j.event_id, j.socio_id]
      );
    }

    await logAudit('REVIEW_JUSTIFICATION', 'justification', id, `Decisión: ${decision} (${note || 'sin nota'})`, req.rcwUser.username);
    res.json({ ok: true, status: decision });
  } catch {
    res.status(500).json({ error: 'Error revisando justificación' });
  }
});

// ==================== CUOTAS, MULTAS, TICKETERA TÉRMICA Y CAJA ====================
router.get('/cuotas', requireRcwAuth(FINANCE_ROLES.concat(['secretaria'])), async (req, res) => {
  try {
    const socioId = req.query.socio_id ? parseInt(req.query.socio_id, 10) : null;
    let sql = `SELECT c.*, s.code, s.dni, s.parent_name, s.phone
               FROM rcw_cuotas_multas c
               JOIN rcw_socios s ON s.id = c.socio_id`;
    const params = [];
    if (socioId) {
      sql += ' WHERE c.socio_id = ?';
      params.push(socioId);
    }
    sql += ' ORDER BY c.id DESC LIMIT 400';
    const rows = await rcwAll(sql, params);
    res.json({ cuotas: rows });
  } catch {
    res.status(500).json({ error: 'Error al listar cuotas y multas' });
  }
});

router.post('/cuotas', requireRcwAuth(FINANCE_WRITE), async (req, res) => {
  try {
    const { socio_id, concept, type, amount } = req.body;
    if (!socio_id || !concept || !amount) return res.status(400).json({ error: 'Datos incompletos' });
    const ins = await rcwRun(
      "INSERT INTO rcw_cuotas_multas (socio_id, concept, type, amount, paid_amount, status) VALUES (?, ?, ?, ?, 0, 'pendiente')",
      [socio_id, concept.trim(), type === 'multa' ? 'multa' : 'cuota', parseFloat(amount)]
    );
    res.status(201).json({ id: ins.lastID });
  } catch {
    res.status(500).json({ error: 'Error al registrar cuota/multa' });
  }
});

// Emitir Ticket Térmico Correlativo (cobro completo por concepto + voucher + bloqueo operación repetida y arqueo pendiente)
router.post('/tickets', requireRcwAuth(FINANCE_WRITE), config.uploadRcw.single('voucher'), async (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);

    // Mejora #5: Bloquear cobro si existe fecha anterior con pagos vigentes sin cierre en rcw_cash_closures
    const pendingDateRow = await rcwGet(
      `SELECT substr(t.created_at, 1, 10) AS pdate
       FROM rcw_tickets t
       LEFT JOIN rcw_cash_closures c ON c.closure_date = substr(t.created_at, 1, 10)
       WHERE t.status != 'anulado'
         AND substr(t.created_at, 1, 10) < ?
         AND c.id IS NULL
       ORDER BY pdate ASC LIMIT 1`,
      [today]
    );
    if (pendingDateRow && pendingDateRow.pdate) {
      return res.status(409).json({
        pendingClosure: true,
        pendingDate: pendingDateRow.pdate,
        error: `Arqueo pendiente del ${pendingDateRow.pdate}. Cierra la caja de esa fecha antes de emitir nuevos tickets.`
      });
    }

    const socioId = parseInt(req.body.socio_id, 10);
    const paymentMethod = VALID_METHODS.includes(req.body.payment_method) ? req.body.payment_method : 'Efectivo';
    const rawOpCode = String(req.body.operation_code || '').replace(/\s+/g, '').toUpperCase();
    const needsOpCode = ['Yape', 'Plin', 'Transferencia'].includes(paymentMethod);
    if (needsOpCode && !rawOpCode) {
      return res.status(400).json({ error: `El número de operación es obligatorio para pagos por ${paymentMethod}.` });
    }
    const operationCode = needsOpCode ? rawOpCode : '';

    let itemIds = [];
    if (req.body.item_ids) {
      try { itemIds = typeof req.body.item_ids === 'string' ? JSON.parse(req.body.item_ids) : req.body.item_ids; } catch {}
    }
    let extraItems = [];
    if (req.body.extra_items) {
      try { extraItems = typeof req.body.extra_items === 'string' ? JSON.parse(req.body.extra_items) : req.body.extra_items; } catch {}
    }
    if (!Array.isArray(itemIds)) itemIds = [];
    if (!Array.isArray(extraItems)) extraItems = [];
    extraItems = extraItems
      .filter((x) => x && x.concept && Number(x.amount) > 0)
      .map((x) => ({ id: null, concept: String(x.concept).trim(), type: String(x.type || 'otro').trim(), amount: Number(x.amount) }));

    if (!socioId || (!itemIds.length && !extraItems.length)) {
      return res.status(400).json({ error: 'Selecciona la familia y al menos un concepto para cobrar.' });
    }

    const socio = await rcwGet('SELECT * FROM rcw_socios WHERE id = ?', [socioId]);
    if (!socio) return res.status(404).json({ error: 'Familia no encontrada' });

    let pendingRows = [];
    if (itemIds.length) {
      const placeholders = itemIds.map(() => '?').join(',');
      pendingRows = await rcwAll(
        `SELECT * FROM rcw_cuotas_multas WHERE id IN (${placeholders}) AND socio_id = ? AND status IN ('pendiente','parcial')`,
        [...itemIds, socioId]
      );
    }
    const items = pendingRows.map((r) => ({
      id: r.id,
      concept: r.concept,
      type: r.type,
      amount: Math.max(0, Number(r.amount) - Number(r.paid_amount || 0))
    })).concat(extraItems);
    if (!items.length) {
      return res.status(400).json({ error: 'Los conceptos seleccionados ya fueron pagados o no son válidos.' });
    }
    const totalAmount = items.reduce((acc, it) => acc + it.amount, 0);
    const activityTag = String(req.body.activity_tag || '').trim();

    // Mejora #4: Bloquear operación Yape/Plin/Transferencia duplicada
    if (operationCode) {
      const dupOp = await rcwGet(
        `SELECT ticket_code, payment_date, total_amount FROM rcw_tickets
         WHERE payment_method = ? AND operation_code = ? AND payment_date = ? AND total_amount = ? AND status != 'anulado'`,
        [paymentMethod, operationCode, today, totalAmount]
      );
      if (dupOp) {
        return res.status(409).json({
          duplicateOperation: true,
          existingTicket: dupOp.ticket_code,
          error: `Esta operación ya fue registrada en el ticket ${dupOp.ticket_code} el ${dupOp.payment_date} por S/ ${Number(dupOp.total_amount).toFixed(2)}`
        });
      }
    }

    const lastTicket = await rcwGet('SELECT COALESCE(MAX(id), 0) AS maxId FROM rcw_tickets');
    const year = new Date().getFullYear();
    const ticketCode = `TKT-${year}-${String((lastTicket ? lastTicket.maxId : 0) + 1).padStart(4, '0')}`;
    const verifyHash = crypto.createHash('sha256').update(`${ticketCode}|${socio.dni}|${totalAmount}`).digest('hex').slice(0, 12).toUpperCase();
    const voucherFile = req.file ? req.file.filename : '';

    const ins = await rcwRun(
      `INSERT INTO rcw_tickets (ticket_code, socio_id, items_json, payment_method, operation_code, payment_date, total_amount, voucher_file, activity_tag, status, verify_hash, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'vigente', ?, ?)`,
      [ticketCode, socioId, JSON.stringify(items), paymentMethod, operationCode, today, totalAmount, voucherFile, activityTag, verifyHash, req.rcwUser.username]
    );

    for (const r of pendingRows) {
      await rcwRun(
        "UPDATE rcw_cuotas_multas SET paid_amount = amount, status = 'pagado', ticket_id = ?, updated_at = datetime('now') WHERE id = ?",
        [ins.lastID, r.id]
      );
    }

    await logAudit('ISSUE_TICKET', 'ticket', ins.lastID, `${ticketCode} · S/ ${totalAmount.toFixed(2)} (${paymentMethod}${operationCode ? ' Op:' + operationCode : ''})`, req.rcwUser.username);
    const hijos = await rcwAll('SELECT student_name, level, grade_section FROM rcw_hijos WHERE socio_id = ?', [socioId]);

    res.status(201).json({
      ticket: {
        id: ins.lastID,
        ticket_code: ticketCode,
        socio_id: socioId,
        parent_name: socio.parent_name,
        dni: socio.dni,
        socio_code: socio.code,
        hijos,
        items,
        payment_method: paymentMethod,
        operation_code: operationCode,
        payment_date: today,
        total_amount: totalAmount,
        voucher_file: voucherFile,
        status: 'vigente',
        verify_hash: verifyHash,
        created_by: req.rcwUser.username,
        created_at: new Date().toISOString(),
        reprint_count: 0
      },
      settings: await getSettingsRow()
    });
  } catch (err) {
    if (String(err && err.message || '').includes('UNIQUE constraint')) {
      return res.status(409).json({ duplicateOperation: true, error: 'Esta operación ya fue registrada previamente en otro ticket vigente.' });
    }
    res.status(500).json({ error: 'Error emitiendo comprobante' });
  }
});

router.get('/tickets', requireRcwAuth(FINANCE_ROLES.concat(['padres_familia'])), async (req, res) => {
  try {
    let sql = `SELECT t.*, s.parent_name, s.dni, s.code AS socio_code, s.phone
               FROM rcw_tickets t
               JOIN rcw_socios s ON s.id = t.socio_id`;
    const params = [];
    if (req.rcwUser.role === 'padres_familia' && req.rcwUser.socioId) {
      sql += ' WHERE t.socio_id = ?';
      params.push(req.rcwUser.socioId);
    }
    sql += ' ORDER BY t.id DESC LIMIT 200';
    const rows = await rcwAll(sql, params);
    const list = rows.map((t) => ({
      ...t,
      items: (() => { try { return JSON.parse(t.items_json || '[]'); } catch { return []; } })()
    }));
    res.json({ tickets: list });
  } catch {
    res.status(500).json({ error: 'Error al listar tickets' });
  }
});

// Anulación de ticket (NUNCA se borra la fila; motivo obligatorio)
router.post('/tickets/:id/void', requireRcwAuth(FINANCE_WRITE), async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const reason = String(req.body.reason || '').trim();
    if (!reason || reason.length < 4) {
      return res.status(400).json({ error: 'El motivo de anulación es obligatorio.' });
    }
    const ticket = await rcwGet('SELECT * FROM rcw_tickets WHERE id = ?', [id]);
    if (!ticket) return res.status(404).json({ error: 'Ticket no encontrado' });
    if (ticket.status === 'anulado') return res.status(409).json({ error: 'El ticket ya se encuentra anulado' });

    const ticketDate = String(ticket.payment_date || String(ticket.created_at || '').slice(0, 10));
    const closedRow = await rcwGet('SELECT id FROM rcw_cash_closures WHERE closure_date = ?', [ticketDate]);
    if (closedRow && req.rcwUser.role === 'tesoreria') {
      return res.status(403).json({
        requiresApproval: true,
        error: `El día ${ticketDate} ya está cerrado. Envía una solicitud de anulación para aprobación de Presidencia.`
      });
    }

    await rcwRun(
      "UPDATE rcw_tickets SET status = 'anulado', void_reason = ?, voided_by = ?, voided_at = datetime('now') WHERE id = ?",
      [reason, req.rcwUser.username, id]
    );
    await rcwRun(
      "UPDATE rcw_cuotas_multas SET paid_amount = 0, status = 'pendiente', ticket_id = NULL, updated_at = datetime('now') WHERE ticket_id = ?",
      [id]
    );
    await logAudit('VOID_TICKET', 'ticket', id, `${ticket.ticket_code} ANULADO. Motivo: ${reason}`, req.rcwUser.username);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Error anulando comprobante' });
  }
});

// Reimpresión con sello COPIA + auditoría
router.post('/tickets/:id/reprint', requireRcwAuth(FINANCE_WRITE), async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const ticket = await rcwGet(
      `SELECT t.*, s.parent_name, s.dni, s.code AS socio_code
       FROM rcw_tickets t JOIN rcw_socios s ON s.id = t.socio_id
       WHERE t.id = ?`,
      [id]
    );
    if (!ticket) return res.status(404).json({ error: 'Ticket no encontrado' });

    await rcwRun('UPDATE rcw_tickets SET reprint_count = reprint_count + 1 WHERE id = ?', [id]);
    await logAudit('REPRINT_TICKET', 'ticket', id, `Reimpresión COPIA #${ticket.reprint_count + 1} de ${ticket.ticket_code}`, req.rcwUser.username);
    const hijos = await rcwAll('SELECT student_name, level, grade_section FROM rcw_hijos WHERE socio_id = ?', [ticket.socio_id]);

    res.json({
      ticket: {
        ...ticket,
        hijos,
        reprint_count: ticket.reprint_count + 1,
        items: (() => { try { return JSON.parse(ticket.items_json || '[]'); } catch { return []; } })(),
        isCopy: true
      },
      settings: await getSettingsRow()
    });
  } catch {
    res.status(500).json({ error: 'Error reimprimiendo ticket' });
  }
});

// Mejora #5: Verificar si existe arqueo pendiente de días anteriores
router.get('/caja/pending-closure', requireRcwAuth(FINANCE_ROLES), async (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const pendingRow = await rcwGet(
      `SELECT substr(t.created_at, 1, 10) AS pdate
       FROM rcw_tickets t
       LEFT JOIN rcw_cash_closures c ON c.closure_date = substr(t.created_at, 1, 10)
       WHERE t.status != 'anulado'
         AND substr(t.created_at, 1, 10) < ?
         AND c.id IS NULL
       ORDER BY pdate ASC LIMIT 1`,
      [today]
    );
    if (!pendingRow || !pendingRow.pdate) {
      return res.json({ pending: null });
    }
    const pdate = pendingRow.pdate;
    const rows = await rcwAll('SELECT payment_method, total_amount, status FROM rcw_tickets WHERE substr(created_at, 1, 10) = ?', [pdate]);
    const byMethod = { Efectivo: 0, Yape: 0, Plin: 0, Transferencia: 0 };
    let total = 0, emitidos = 0, anulados = 0;
    for (const r of rows) {
      if (r.status === 'vigente') {
        emitidos++;
        total += Number(r.total_amount || 0);
        const m = VALID_METHODS.includes(r.payment_method) ? r.payment_method : 'Efectivo';
        byMethod[m] += Number(r.total_amount || 0);
      } else {
        anulados++;
      }
    }
    res.json({ pending: { date: pdate, byMethod, total, emitidos, anulados } });
  } catch {
    res.status(500).json({ error: 'Error verificando arqueo pendiente' });
  }
});

router.post('/caja/close', requireRcwAuth(FINANCE_WRITE), async (req, res) => {
  try {
    const closureDate = String(req.body.closure_date || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(closureDate)) {
      return res.status(400).json({ error: 'Fecha de cierre inválida (YYYY-MM-DD)' });
    }
    const isException = Boolean(req.body.is_exception);
    const exceptionReason = String(req.body.exception_reason || '').trim();
    const observation = String(req.body.observation || '').trim();
    const openingFund = Math.max(0, Number(req.body.opening_fund || 0));
    const countedCash = req.body.counted_cash !== undefined && req.body.counted_cash !== '' ? Number(req.body.counted_cash) : null;

    if (isException) {
      if (!['presidente', 'admin_soporte'].includes(req.rcwUser.role)) {
        return res.status(403).json({ error: 'Solo Presidencia o Soporte DC Corp pueden omitir un cierre con excepción.' });
      }
      if (exceptionReason.length < 5) {
        return res.status(400).json({ error: 'Indica un motivo obligatorio (mín. 5 caracteres) para la excepción.' });
      }
    }

    const rows = await rcwAll('SELECT payment_method, total_amount, status FROM rcw_tickets WHERE substr(created_at, 1, 10) = ?', [closureDate]);
    const byMethod = { Efectivo: 0, Yape: 0, Plin: 0, Transferencia: 0 };
    let total = 0, emitidos = 0, anulados = 0;
    for (const r of rows) {
      if (r.status === 'vigente') {
        emitidos++;
        total += Number(r.total_amount || 0);
        const m = VALID_METHODS.includes(r.payment_method) ? r.payment_method : 'Efectivo';
        byMethod[m] += Number(r.total_amount || 0);
      } else {
        anulados++;
      }
    }

    const expCashRow = await rcwGet("SELECT COALESCE(SUM(amount), 0) AS total FROM rcw_expenses WHERE expense_date = ? AND payment_method = 'Efectivo'", [closureDate]);
    const cashExpenses = expCashRow ? Number(expCashRow.total || 0) : 0;
    const expectedCash = openingFund + byMethod.Efectivo - cashExpenses;
    const finalCounted = countedCash !== null && !Number.isNaN(countedCash) ? countedCash : expectedCash;
    const difference = Number((finalCounted - expectedCash).toFixed(2));

    await rcwRun(
      `INSERT INTO rcw_cash_closures (closure_date, efectivo, yape, plin, transferencia, total, opening_fund, cash_expenses, counted_cash, difference, tickets_emitidos, tickets_anulados, observation, closed_by, is_exception, exception_reason)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(closure_date) DO UPDATE SET
         efectivo = excluded.efectivo, yape = excluded.yape, plin = excluded.plin,
         transferencia = excluded.transferencia, total = excluded.total,
         opening_fund = excluded.opening_fund, cash_expenses = excluded.cash_expenses,
         counted_cash = excluded.counted_cash, difference = excluded.difference,
         tickets_emitidos = excluded.tickets_emitidos, tickets_anulados = excluded.tickets_anulados,
         observation = excluded.observation, closed_by = excluded.closed_by,
         is_exception = excluded.is_exception, exception_reason = excluded.exception_reason`,
      [
        closureDate, byMethod.Efectivo, byMethod.Yape, byMethod.Plin, byMethod.Transferencia,
        total, openingFund, cashExpenses, finalCounted, difference,
        emitidos, anulados, observation, req.rcwUser.username, isException ? 1 : 0, exceptionReason
      ]
    );
    await logAudit(
      isException ? 'CASH_CLOSURE_EXCEPTION' : 'CLOSE_CASH',
      'cash_closure',
      closureDate,
      isException ? `Excepción registrada: ${exceptionReason}` : `Cierre caja S/ ${total.toFixed(2)} (${emitidos} tickets, dif: S/ ${difference.toFixed(2)})`,
      req.rcwUser.username
    );
    res.json({ ok: true, closure_date: closureDate, total, byMethod, openingFund, cashExpenses, countedCash: finalCounted, difference, emitidos, anulados });
  } catch {
    res.status(500).json({ error: 'Error cerrando caja' });
  }
});

// Cierre y arqueo diario / por rango de fechas
router.get('/caja/arqueo', requireRcwAuth(FINANCE_ROLES), async (req, res) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const from = req.query.from && /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.from)) ? String(req.query.from) : today;
    const to = req.query.to && /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.to)) ? String(req.query.to) : from;

    const tickets = await rcwAll(
      `SELECT t.*, s.parent_name, s.dni, s.code AS socio_code
       FROM rcw_tickets t JOIN rcw_socios s ON s.id = t.socio_id
       WHERE substr(t.created_at, 1, 10) BETWEEN ? AND ?
       ORDER BY t.id DESC`,
      [from, to]
    );

    const byMethod = { Efectivo: 0, Yape: 0, Plin: 0, Transferencia: 0 };
    let totalCobrado = 0;
    let emitidos = 0;
    let anulados = 0;

    for (const t of tickets) {
      if (t.status === 'vigente') {
        emitidos++;
        totalCobrado += Number(t.total_amount || 0);
        const m = VALID_METHODS.includes(t.payment_method) ? t.payment_method : 'Efectivo';
        byMethod[m] += Number(t.total_amount || 0);
      } else {
        anulados++;
      }
    }

    const expRows = await rcwAll('SELECT * FROM rcw_expenses WHERE expense_date BETWEEN ? AND ? ORDER BY id DESC', [from, to]);
    const cashExpenses = expRows.filter((e) => e.payment_method === 'Efectivo').reduce((s, e) => s + Number(e.amount || 0), 0);
    const totalExpenses = expRows.reduce((s, e) => s + Number(e.amount || 0), 0);
    const closuresHistory = await rcwAll('SELECT * FROM rcw_cash_closures ORDER BY closure_date DESC LIMIT 30');

    res.json({
      from,
      to,
      totalCobrado,
      emitidos,
      anulados,
      byMethod,
      cashExpenses,
      totalExpenses,
      expenses: expRows,
      closuresHistory,
      tickets: tickets.map((t) => ({
        ...t,
        items: (() => { try { return JSON.parse(t.items_json || '[]'); } catch { return []; } })()
      }))
    });
  } catch {
    res.status(500).json({ error: 'Error calculando arqueo de caja' });
  }
});

// Constancia de No Adeudo APAFA
router.get('/constancia/:socioId', requireRcwAuth(FINANCE_ROLES.concat(['secretaria', 'padres_familia'])), async (req, res) => {
  try {
    const socioId = req.rcwUser.role === 'padres_familia' && req.rcwUser.socioId
      ? req.rcwUser.socioId
      : parseInt(req.params.socioId, 10);
    const socio = await rcwGet('SELECT * FROM rcw_socios WHERE id = ?', [socioId]);
    if (!socio) return res.status(404).json({ error: 'Familia no encontrada' });

    const debt = await computeSocioDebt(socio.id);
    if (debt.saldoPendiente > 0) {
      return res.status(409).json({
        eligible: false,
        error: `La familia mantiene un saldo pendiente de S/ ${debt.saldoPendiente.toFixed(2)}.`,
        deuda: debt
      });
    }
    const hijos = await rcwAll('SELECT student_name, level, grade_section FROM rcw_hijos WHERE socio_id = ?', [socio.id]);
    res.json({
      eligible: true,
      socio,
      hijos,
      settings: await getSettingsRow(),
      issuedAt: new Date().toISOString()
    });
  } catch {
    res.status(500).json({ error: 'Error generando constancia' });
  }
});

// ==================== COMUNICADOS ====================
router.get('/comunicados', requireRcwAuth(ALL_ROLES), async (req, res) => {
  try {
    const comunicados = await rcwAll('SELECT * FROM rcw_comunicados ORDER BY id DESC');
    res.json({ comunicados });
  } catch {
    res.status(500).json({ error: 'Error al listar comunicados' });
  }
});

router.post('/comunicados', requireRcwAuth(DIRECTIVA_FULL), async (req, res) => {
  try {
    const { title, audience, body } = req.body;
    if (!title || !body) return res.status(400).json({ error: 'Título y detalle requeridos' });
    const ins = await rcwRun(
      'INSERT INTO rcw_comunicados (title, audience, body, event_date, published, created_by) VALUES (?, ?, ?, ?, 1, ?)',
      [title.trim(), audience || 'Todos', body.trim(), new Date().toISOString().slice(0, 10), req.rcwUser.username]
    );
    res.status(201).json({ id: ins.lastID });
  } catch {
    res.status(500).json({ error: 'Error al publicar comunicado' });
  }
});

// ==================== DESHACER MARCACIÓN EN PUERTA (VENTANA INMEDIATA) ====================
router.delete('/events/:id/attendance/:attId', requireRcwAuth(['admin_soporte', 'presidente', 'vicepresidente', 'vocal']), async (req, res) => {
  try {
    const eventId = parseInt(req.params.id, 10);
    const attId = parseInt(req.params.attId, 10);
    const ev = await rcwGet('SELECT * FROM rcw_events WHERE id = ?', [eventId]);
    if (!ev) return res.status(404).json({ error: 'Evento no encontrado' });
    if (ev.status === 'cerrado' || ev.locked === 1) {
      return res.status(409).json({ error: 'Evento cerrado y bloqueado' });
    }
    const att = await rcwGet('SELECT * FROM rcw_attendance WHERE id = ? AND event_id = ?', [attId, eventId]);
    if (!att) return res.status(404).json({ error: 'Marcación no encontrada' });

    await rcwRun('DELETE FROM rcw_attendance WHERE id = ?', [attId]);
    await logAudit('UNDO_ATTENDANCE', 'attendance', attId, `Deshacer marcación evento ${eventId}, socio ${att.socio_id}`, req.rcwUser.username);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Error al deshacer marcación' });
  }
});

// ==================== INFORMACIÓN LEGAL EDITABLE (LEY 29733 + RECLAMACIONES) ====================
router.get('/public/legal-info', async (req, res) => {
  try {
    const st = await getSettingsRow();
    res.json({
      legal_denominacion: st.legal_denominacion || 'APAFA — I.E. 7263 Roxanita Castro Witting (668-7263)',
      legal_ruc: st.legal_ruc || '',
      legal_direccion: st.legal_direccion || 'Huertos de Manchay, Pachacámac, Lima (UGEL 01)',
      legal_representante: st.legal_representante || '',
      legal_email: st.legal_email || '',
      legal_telefono: st.legal_telefono || '',
      gestion_anio: st.gestion_anio || 2026
    });
  } catch {
    res.status(500).json({ error: 'Error cargando datos legales' });
  }
});

router.put('/settings/legal', requireRcwAuth(['admin_soporte']), async (req, res) => {
  try {
    const {
      legal_denominacion,
      legal_ruc,
      legal_direccion,
      legal_representante,
      legal_email,
      legal_telefono,
      gestion_anio
    } = req.body;
    await rcwRun(
      `UPDATE rcw_settings
       SET legal_denominacion = ?, legal_ruc = ?, legal_direccion = ?,
           legal_representante = ?, legal_email = ?, legal_telefono = ?,
           gestion_anio = ?, updated_by = ?, updated_at = datetime('now')
       WHERE id = 1`,
      [
        String(legal_denominacion || '').trim(),
        String(legal_ruc || '').trim(),
        String(legal_direccion || '').trim(),
        String(legal_representante || '').trim(),
        String(legal_email || '').trim(),
        String(legal_telefono || '').trim(),
        parseInt(gestion_anio || '2026', 10),
        req.rcwUser.username
      ]
    );
    await logAudit('UPDATE_LEGAL', 'settings', 1, 'Datos legales institucionales actualizados', req.rcwUser.username);
    res.json({ ok: true, settings: await getSettingsRow() });
  } catch {
    res.status(500).json({ error: 'Error guardando datos legales' });
  }
});

// ==================== VERIFICADOR PÚBLICO SIN EXPONER DATOS PRIVADOS ====================
router.get('/public/verify-constancia/:code', async (req, res) => {
  try {
    const code = String(req.params.code || '').trim().toUpperCase();
    if (!code) return res.status(400).json({ valid: false, error: 'Código requerido' });

    if (code.startsWith('TKT-')) {
      const t = await rcwGet('SELECT ticket_code, status, created_at FROM rcw_tickets WHERE UPPER(ticket_code) = ?', [code]);
      if (!t) return res.status(404).json({ valid: false, error: 'Ticket no encontrado en el registro oficial.' });
      return res.json({
        valid: t.status === 'vigente',
        type: 'ticket',
        code: t.ticket_code,
        status: t.status === 'vigente' ? 'Vigente y auténtico' : 'Anulado',
        date: String(t.created_at || '').slice(0, 10)
      });
    }

    const s = await rcwGet('SELECT id, code, status FROM rcw_socios WHERE UPPER(code) = ? OR UPPER(barcode) = ?', [code, code]);
    if (!s) return res.status(404).json({ valid: false, error: 'Código de constancia/familia no encontrado.' });
    const debt = await computeSocioDebt(s.id);
    return res.json({
      valid: debt.saldoPendiente === 0,
      type: 'constancia',
      code: s.code,
      status: debt.saldoPendiente === 0 ? 'Constancia No Adeudo válida (Al día)' : 'No elegible para constancia de No Adeudo',
      date: new Date().toISOString().slice(0, 10)
    });
  } catch {
    res.status(500).json({ valid: false, error: 'Error verificando código' });
  }
});

// ==================== CONSENTIMIENTO DE PRIVACIDAD (PADRES) ====================
router.post('/padre/accept-privacy', requireRcwAuth(['padres_familia', 'admin_soporte']), async (req, res) => {
  try {
    let socioId = req.rcwUser.socioId;
    if (!socioId && req.rcwUser.dni) {
      const s = await rcwGet('SELECT id FROM rcw_socios WHERE dni = ?', [req.rcwUser.dni]);
      if (s) socioId = s.id;
    }
    if (!socioId) return res.status(404).json({ error: 'No hay familia vinculada' });
    const ts = new Date().toISOString();
    await rcwRun('UPDATE rcw_socios SET privacy_accepted_at = ? WHERE id = ?', [ts, socioId]);
    await logAudit('ACCEPT_PRIVACY', 'socio', socioId, 'Consentimiento Ley N.° 29733 registrado', req.rcwUser.username);
    res.json({ ok: true, privacy_accepted_at: ts });
  } catch {
    res.status(500).json({ error: 'Error registrando consentimiento' });
  }
});

// ==================== LIBRO DE RECLAMACIONES VIRTUAL ====================
router.post('/public/reclamaciones', config.uploadRcw.single('attachment'), async (req, res) => {
  try {
    const tipo = req.body.tipo === 'Queja' ? 'Queja' : 'Reclamo';
    const categoria = String(req.body.categoria || 'Atención de directiva').trim();
    const fullName = String(req.body.full_name || '').trim();
    const dni = String(req.body.dni || '').trim();
    const phone = String(req.body.phone || '').trim();
    const email = String(req.body.email || '').trim();
    const studentGrade = String(req.body.student_grade || '').trim();
    const detalle = String(req.body.detalle || '').trim();
    const pedido = String(req.body.pedido || '').trim();
    const privacyOk = req.body.privacy_accepted === 'true' || req.body.privacy_accepted === true || req.body.privacy_accepted === '1';

    if (!fullName || !dni || !detalle || !pedido) {
      return res.status(400).json({ error: 'Completa nombres, DNI, detalle y pedido concreto.' });
    }
    if (!privacyOk) {
      return res.status(400).json({ error: 'Debes confirmar la lectura de la Política de Privacidad.' });
    }

    const last = await rcwGet('SELECT COALESCE(MAX(id), 0) AS maxId FROM rcw_reclamaciones');
    const year = new Date().getFullYear();
    const code = `REC-${year}-${String((last ? last.maxId : 0) + 1).padStart(4, '0')}`;
    const attachmentFile = req.file ? req.file.filename : '';

    const ins = await rcwRun(
      `INSERT INTO rcw_reclamaciones (code, tipo, categoria, full_name, dni, phone, email, student_grade, detalle, pedido, attachment_file, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pendiente')`,
      [code, tipo, categoria, fullName, dni, phone, email, studentGrade, detalle, pedido, attachmentFile]
    );
    await logAudit('NEW_RECLAMACION', 'reclamacion', ins.lastID, `${code} (${tipo} - ${categoria})`, dni);

    res.status(201).json({
      reclamacion: {
        id: ins.lastID,
        code,
        tipo,
        categoria,
        full_name: fullName,
        dni,
        phone,
        email,
        student_grade: studentGrade,
        detalle,
        pedido,
        attachment_file: attachmentFile,
        status: 'Pendiente',
        created_at: new Date().toISOString(),
        plazo_referencia: '15 días hábiles'
      },
      legal: await getSettingsRow()
    });
  } catch {
    res.status(500).json({ error: 'Error registrando reclamo/queja' });
  }
});

router.get('/reclamaciones', requireRcwAuth(MANAGERS), async (req, res) => {
  try {
    const status = String(req.query.status || '').trim();
    let sql = 'SELECT * FROM rcw_reclamaciones';
    const params = [];
    if (status && ['Pendiente', 'En revisión', 'Respondido'].includes(status)) {
      sql += ' WHERE status = ?';
      params.push(status);
    }
    sql += ' ORDER BY id DESC LIMIT 200';
    const rows = await rcwAll(sql, params);
    const now = Date.now();
    const list = rows.map((r) => {
      const created = new Date(r.created_at + 'Z').getTime();
      const daysElapsed = isNaN(created) ? 0 : Math.max(0, Math.floor((now - created) / 86400000));
      return { ...r, daysElapsed };
    });
    res.json({ reclamaciones: list });
  } catch {
    res.status(500).json({ error: 'Error listando reclamaciones' });
  }
});

router.put('/reclamaciones/:id', requireRcwAuth(DIRECTIVA_FULL), async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const status = ['Pendiente', 'En revisión', 'Respondido'].includes(req.body.status) ? req.body.status : 'En revisión';
    const responseText = String(req.body.response_text || '').trim();
    await rcwRun(
      `UPDATE rcw_reclamaciones
       SET status = ?, response_text = ?, responded_by = ?, responded_at = datetime('now')
       WHERE id = ?`,
      [status, responseText, req.rcwUser.username, id]
    );
    await logAudit('UPDATE_RECLAMACION', 'reclamacion', id, `Estado: ${status}`, req.rcwUser.username);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Error actualizando reclamación' });
  }
});

// ==================== DERECHOS ARCO (LEY N.° 29733) ====================
router.post('/public/arco', async (req, res) => {
  try {
    const dni = String(req.body.dni || '').trim();
    const fullName = String(req.body.full_name || '').trim();
    const phone = String(req.body.phone || '').trim();
    const email = String(req.body.email || '').trim();
    const rightType = ['Acceso', 'Rectificación', 'Cancelación', 'Oposición'].includes(req.body.right_type)
      ? req.body.right_type
      : 'Acceso';
    const details = String(req.body.details || '').trim();
    if (!dni || !fullName || !details) {
      return res.status(400).json({ error: 'DNI, nombre completo y detalle son obligatorios.' });
    }
    const ins = await rcwRun(
      'INSERT INTO rcw_arco_requests (dni, full_name, phone, email, right_type, details, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [dni, fullName, phone, email, rightType, details, 'Pendiente']
    );
    await logAudit('NEW_ARCO', 'arco', ins.lastID, `Solicitud ARCO (${rightType}) de ${dni}`, dni);
    res.status(201).json({ ok: true, id: ins.lastID });
  } catch {
    res.status(500).json({ error: 'Error registrando solicitud ARCO' });
  }
});

router.get('/arco', requireRcwAuth(MANAGERS), async (req, res) => {
  try {
    const rows = await rcwAll('SELECT * FROM rcw_arco_requests ORDER BY id DESC LIMIT 100');
    res.json({ requests: rows });
  } catch {
    res.status(500).json({ error: 'Error listando solicitudes ARCO' });
  }
});

router.put('/arco/:id', requireRcwAuth(DIRECTIVA_FULL), async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const status = ['Pendiente', 'En revisión', 'Respondido'].includes(req.body.status) ? req.body.status : 'Respondido';
    const responseText = String(req.body.response_text || '').trim();
    await rcwRun(
      "UPDATE rcw_arco_requests SET status = ?, response_text = ?, responded_by = ?, responded_at = datetime('now') WHERE id = ?",
      [status, responseText, req.rcwUser.username, id]
    );
    await logAudit('UPDATE_ARCO', 'arco', id, `ARCO ${status}`, req.rcwUser.username);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Error actualizando solicitud ARCO' });
  }
});

// ==================== CAMBIO DE DIRECTIVA (CIERRE DE GESTIÓN + ROTACIÓN) ====================
router.post('/admin/handover', requireRcwAuth(['admin_soporte', 'presidente']), async (req, res) => {
  try {
    const newYear = parseInt(req.body.new_year || String(new Date().getFullYear() + 1), 10);
    const newPass = String(req.body.new_password || '').trim();
    const targetRoles = Array.isArray(req.body.roles) ? req.body.roles : ['presidente', 'vicepresidente', 'secretaria', 'tesoreria', 'vocal'];
    if (!isStrongDirectivePassword(newPass)) {
      return res.status(400).json({ error: 'La nueva contraseña debe tener mínimo 8 caracteres, al menos 1 mayúscula y 1 número.' });
    }

    // Bloquear todos los eventos abiertos (solo lectura de gestión cerrada)
    await rcwRun("UPDATE rcw_events SET status = 'cerrado', locked = 1 WHERE status = 'abierto'");
    await rcwRun("UPDATE rcw_settings SET gestion_anio = ?, updated_by = ?, updated_at = datetime('now') WHERE id = 1", [newYear, req.rcwUser.username]);

    const hash = bcrypt.hashSync(newPass, 10);
    const rotated = [];
    for (const r of targetRoles) {
      if (['presidente', 'vicepresidente', 'secretaria', 'tesoreria', 'vocal'].includes(r)) {
        await rcwRun('UPDATE rcw_users SET password_hash = ? WHERE role = ?', [hash, r]);
        rotated.push(r);
      }
    }
    await logAudit('HANDOVER', 'settings', 1, `Cambio de directiva a gestión ${newYear}. Roles rotados: ${rotated.join(', ')}`, req.rcwUser.username);
    res.json({ ok: true, newYear, rotated });
  } catch {
    res.status(500).json({ error: 'Error ejecutando cambio de directiva' });
  }
});

// ==================== CONCEPTOS DE COBRO CONFIGURABLES ====================
router.get('/concepts', requireRcwAuth(ALL_ROLES), async (req, res) => {
  try {
    const concepts = await rcwAll('SELECT * FROM rcw_payment_concepts ORDER BY sort_order ASC, id ASC');
    res.json({ concepts });
  } catch {
    res.status(500).json({ error: 'Error cargando conceptos de cobro' });
  }
});

router.post('/concepts', requireRcwAuth(FINANCE_WRITE), async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const category = String(req.body.category || 'aporte').trim();
    const defaultAmount = Math.max(0, Number(req.body.default_amount || 0));
    if (!name) return res.status(400).json({ error: 'Nombre del concepto requerido' });
    const ins = await rcwRun(
      'INSERT INTO rcw_payment_concepts (name, category, default_amount, active, sort_order) VALUES (?, ?, ?, 1, 10)',
      [name, category, defaultAmount]
    );
    await logAudit('CREATE_CONCEPT', 'payment_concept', ins.lastID, `${name} · S/ ${defaultAmount.toFixed(2)}`, req.rcwUser.username);
    res.status(201).json({ id: ins.lastID });
  } catch {
    res.status(400).json({ error: 'El concepto ya existe o es inválido' });
  }
});

router.put('/concepts/:id', requireRcwAuth(FINANCE_WRITE), async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const name = req.body.name !== undefined ? String(req.body.name).trim() : null;
    const defaultAmount = req.body.default_amount !== undefined ? Math.max(0, Number(req.body.default_amount)) : null;
    const active = req.body.active !== undefined ? (req.body.active ? 1 : 0) : null;
    await rcwRun(
      'UPDATE rcw_payment_concepts SET name = COALESCE(?, name), default_amount = COALESCE(?, default_amount), active = COALESCE(?, active) WHERE id = ?',
      [name, defaultAmount, active, id]
    );
    await logAudit('UPDATE_CONCEPT', 'payment_concept', id, `Concepto actualizado (${name || ''} S/ ${defaultAmount ?? ''})`, req.rcwUser.username);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Error actualizando concepto' });
  }
});

// ==================== BECA / EXONERACIÓN SOCIAL (#3) ====================
router.put('/socios/:id/scholarship', requireRcwAuth(['presidente', 'admin_soporte']), async (req, res) => {
  try {
    const socioId = parseInt(req.params.id, 10);
    const pct = Math.min(100, Math.max(0, parseInt(req.body.scholarship_pct || '0', 10)));
    const note = String(req.body.scholarship_note || '').trim();
    const socio = await rcwGet('SELECT * FROM rcw_socios WHERE id = ?', [socioId]);
    if (!socio) return res.status(404).json({ error: 'Familia no encontrada' });

    await rcwRun(
      "UPDATE rcw_socios SET scholarship_pct = ?, scholarship_note = ?, updated_at = datetime('now') WHERE id = ?",
      [pct, note, socioId]
    );
    const settings = await getSettingsRow();
    const baseCuota = Number(settings.cuota_anual_monto || 50);
    const newAmount = Number((baseCuota * (1 - pct / 100)).toFixed(2));
    if (pct === 100) {
      await rcwRun(
        "UPDATE rcw_cuotas_multas SET amount = 0, status = 'exonerado', updated_at = datetime('now') WHERE socio_id = ? AND type = 'cuota' AND status IN ('pendiente','parcial')",
        [socioId]
      );
    } else {
      await rcwRun(
        "UPDATE rcw_cuotas_multas SET amount = ?, status = 'pendiente', updated_at = datetime('now') WHERE socio_id = ? AND type = 'cuota' AND status IN ('pendiente','exonerado')",
        [newAmount, socioId]
      );
    }
    await logAudit('SCHOLARSHIP', 'socio', socioId, `Exoneración ${pct}% (${note || 'sin nota'})`, req.rcwUser.username);
    res.json({ ok: true, scholarship_pct: pct, newCuotaAmount: newAmount });
  } catch {
    res.status(500).json({ error: 'Error asignando beca/exoneración' });
  }
});

// ==================== CAMBIO DE CONTRASEÑA PADRE (#23) ====================
router.post('/padre/change-password', requireRcwAuth(['padres_familia', 'admin_soporte']), async (req, res) => {
  try {
    const socioId = req.rcwUser.socioId;
    if (!socioId) return res.status(400).json({ error: 'No hay familia vinculada a esta sesión' });
    const newPass = String(req.body.new_password || '').trim();
    if (newPass.length < 6) {
      return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres.' });
    }
    const hash = bcrypt.hashSync(newPass, 10);
    await rcwRun("UPDATE rcw_socios SET password_hash = ?, updated_at = datetime('now') WHERE id = ?", [hash, socioId]);
    await logAudit('PARENT_CHANGE_PASSWORD', 'socio', socioId, 'Apoderado actualizó su contraseña personal', req.rcwUser.username);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Error actualizando contraseña' });
  }
});

// ==================== VOUCHERS REPORTADOS POR PADRES ====================
router.post('/padre/vouchers', requireRcwAuth(['padres_familia', 'admin_soporte']), config.uploadRcw.single('attachment'), async (req, res) => {
  try {
    const socioId = req.rcwUser.socioId || parseInt(req.body.socio_id, 10);
    if (!socioId) return res.status(400).json({ error: 'Familia no identificada' });
    const method = ['Yape', 'Plin', 'Transferencia'].includes(req.body.payment_method) ? req.body.payment_method : 'Yape';
    const opCode = String(req.body.operation_code || '').replace(/\s+/g, '').toUpperCase();
    const amount = Number(req.body.amount || 0);
    const conceptName = String(req.body.concept_name || 'Cuota Anual APAFA').trim();
    const cuotaId = req.body.cuota_id ? parseInt(req.body.cuota_id, 10) : null;
    const notes = String(req.body.notes || '').trim();
    const payDate = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body.payment_date || '')) ? String(req.body.payment_date) : new Date().toISOString().slice(0, 10);

    if (!opCode) return res.status(400).json({ error: 'Ingresa el número de operación.' });
    if (amount <= 0) return res.status(400).json({ error: 'Ingresa un monto válido mayor a 0.' });

    const dupTicket = await rcwGet(
      "SELECT ticket_code FROM rcw_tickets WHERE payment_method = ? AND operation_code = ? AND status != 'anulado' LIMIT 1",
      [method, opCode]
    );
    if (dupTicket) {
      return res.status(409).json({ error: `Esta operación ya fue aprobada en el ticket ${dupTicket.ticket_code}.` });
    }
    const dupVoucher = await rcwGet(
      "SELECT id FROM rcw_voucher_submissions WHERE payment_method = ? AND operation_code = ? AND status = 'PENDIENTE' LIMIT 1",
      [method, opCode]
    );
    if (dupVoucher) {
      return res.status(409).json({ error: 'Ya enviaste un voucher pendiente con ese número de operación.' });
    }

    const attachmentFile = req.file ? req.file.filename : '';
    const ins = await rcwRun(
      `INSERT INTO rcw_voucher_submissions (socio_id, concept_name, cuota_id, amount, payment_method, operation_code, payment_date, attachment_file, notes, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDIENTE')`,
      [socioId, conceptName, cuotaId, amount, method, opCode, payDate, attachmentFile, notes]
    );
    await logAudit('SUBMIT_VOUCHER', 'voucher', ins.lastID, `${method} Op:${opCode} · S/ ${amount.toFixed(2)}`, req.rcwUser.username);
    res.status(201).json({ id: ins.lastID, status: 'PENDIENTE' });
  } catch {
    res.status(500).json({ error: 'Error registrando voucher' });
  }
});

router.get('/vouchers', requireRcwAuth(FINANCE_ROLES), async (req, res) => {
  try {
    const status = String(req.query.status || '').trim().toUpperCase();
    let sql = `SELECT v.*, s.parent_name, s.dni, s.code AS socio_code, s.phone
               FROM rcw_voucher_submissions v
               JOIN rcw_socios s ON s.id = v.socio_id`;
    const params = [];
    if (['PENDIENTE', 'APROBADO', 'RECHAZADO'].includes(status)) {
      sql += ' WHERE v.status = ?';
      params.push(status);
    }
    sql += ' ORDER BY v.id DESC LIMIT 200';
    const rows = await rcwAll(sql, params);
    const vouchers = [];
    for (const r of rows) {
      const hijos = await rcwAll('SELECT student_name, level, grade_section FROM rcw_hijos WHERE socio_id = ?', [r.socio_id]);
      vouchers.push({ ...r, hijos });
    }
    const pendingCount = await rcwGet("SELECT COUNT(*) AS total FROM rcw_voucher_submissions WHERE status = 'PENDIENTE'");
    res.json({ vouchers, pendingCount: pendingCount ? pendingCount.total : 0 });
  } catch {
    res.status(500).json({ error: 'Error cargando vouchers' });
  }
});

router.post('/vouchers/:id/approve', requireRcwAuth(FINANCE_WRITE), async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const v = await rcwGet('SELECT * FROM rcw_voucher_submissions WHERE id = ?', [id]);
    if (!v) return res.status(404).json({ error: 'Voucher no encontrado' });
    if (v.status !== 'PENDIENTE') return res.status(409).json({ error: 'Este voucher ya fue revisado.' });

    const today = new Date().toISOString().slice(0, 10);
    const dupTicket = await rcwGet(
      "SELECT ticket_code, payment_date, total_amount FROM rcw_tickets WHERE payment_method = ? AND operation_code = ? AND payment_date = ? AND total_amount = ? AND status != 'anulado'",
      [v.payment_method, v.operation_code, today, Number(v.amount)]
    );
    if (dupTicket) {
      return res.status(409).json({
        error: `Operación duplicada: ya existe en el ticket ${dupTicket.ticket_code} el ${dupTicket.payment_date}.`
      });
    }

    const socio = await rcwGet('SELECT * FROM rcw_socios WHERE id = ?', [v.socio_id]);
    const lastTicket = await rcwGet('SELECT COALESCE(MAX(id), 0) AS maxId FROM rcw_tickets');
    const year = new Date().getFullYear();
    const ticketCode = `TKT-${year}-${String((lastTicket ? lastTicket.maxId : 0) + 1).padStart(4, '0')}`;
    const verifyHash = crypto.createHash('sha256').update(`${ticketCode}|${socio.dni}|${v.amount}`).digest('hex').slice(0, 12).toUpperCase();
    const items = [{ id: v.cuota_id || null, concept: v.concept_name, type: 'voucher', amount: Number(v.amount) }];

    const ins = await rcwRun(
      `INSERT INTO rcw_tickets (ticket_code, socio_id, items_json, payment_method, operation_code, payment_date, total_amount, voucher_file, status, verify_hash, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'vigente', ?, ?)`,
      [ticketCode, v.socio_id, JSON.stringify(items), v.payment_method, v.operation_code, today, Number(v.amount), v.attachment_file || '', verifyHash, req.rcwUser.username]
    );
    if (v.cuota_id) {
      await rcwRun("UPDATE rcw_cuotas_multas SET paid_amount = amount, status = 'pagado', ticket_id = ?, updated_at = datetime('now') WHERE id = ?", [ins.lastID, v.cuota_id]);
    }
    await rcwRun(
      "UPDATE rcw_voucher_submissions SET status = 'APROBADO', reviewed_by = ?, reviewed_at = datetime('now'), ticket_id = ? WHERE id = ?",
      [req.rcwUser.username, ins.lastID, id]
    );
    await logAudit('APPROVE_VOUCHER', 'voucher', id, `Aprobado -> ${ticketCode} (${v.payment_method} Op:${v.operation_code})`, req.rcwUser.username);
    const hijos = await rcwAll('SELECT student_name, level, grade_section FROM rcw_hijos WHERE socio_id = ?', [v.socio_id]);
    res.json({
      ok: true,
      ticket: {
        id: ins.lastID, ticket_code: ticketCode, socio_id: v.socio_id,
        parent_name: socio.parent_name, dni: socio.dni, socio_code: socio.code,
        hijos, items, payment_method: v.payment_method, operation_code: v.operation_code,
        payment_date: today, total_amount: Number(v.amount), voucher_file: v.attachment_file || '',
        status: 'vigente', created_by: req.rcwUser.username, created_at: new Date().toISOString()
      },
      settings: await getSettingsRow()
    });
  } catch {
    res.status(500).json({ error: 'Error aprobando voucher' });
  }
});

router.post('/vouchers/:id/reject', requireRcwAuth(FINANCE_WRITE), async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const note = String(req.body.review_note || '').trim();
    if (note.length < 4) return res.status(400).json({ error: 'Indica el motivo del rechazo.' });
    await rcwRun(
      "UPDATE rcw_voucher_submissions SET status = 'RECHAZADO', review_note = ?, reviewed_by = ?, reviewed_at = datetime('now') WHERE id = ?",
      [note, req.rcwUser.username, id]
    );
    await logAudit('REJECT_VOUCHER', 'voucher', id, `Rechazado: ${note}`, req.rcwUser.username);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Error rechazando voucher' });
  }
});

// ==================== EGRESOS Y CAJA CHICA (#4, #8) ====================
router.get('/expenses', requireRcwAuth(FINANCE_ROLES), async (req, res) => {
  try {
    const expenses = await rcwAll('SELECT * FROM rcw_expenses ORDER BY expense_date DESC, id DESC LIMIT 200');
    const ingRow = await rcwGet("SELECT COALESCE(SUM(total_amount), 0) AS total FROM rcw_tickets WHERE status = 'vigente'");
    const egrRow = await rcwGet('SELECT COALESCE(SUM(amount), 0) AS total FROM rcw_expenses');
    const pendRow = await rcwGet("SELECT COALESCE(SUM(amount - paid_amount), 0) AS total FROM rcw_cuotas_multas WHERE status IN ('pendiente','parcial')");
    res.json({
      expenses,
      totals: {
        ingresos: ingRow ? Number(ingRow.total || 0) : 0,
        egresos: egrRow ? Number(egrRow.total || 0) : 0,
        saldoNeto: (ingRow ? Number(ingRow.total || 0) : 0) - (egrRow ? Number(egrRow.total || 0) : 0),
        porCobrar: pendRow ? Number(pendRow.total || 0) : 0
      }
    });
  } catch {
    res.status(500).json({ error: 'Error cargando egresos' });
  }
});

router.post('/expenses', requireRcwAuth(FINANCE_WRITE), config.uploadRcw.single('attachment'), async (req, res) => {
  try {
    const category = String(req.body.category || 'Mantenimiento').trim();
    const concept = String(req.body.concept || '').trim();
    const amount = Number(req.body.amount || 0);
    const paymentMethod = VALID_METHODS.includes(req.body.payment_method) ? req.body.payment_method : 'Efectivo';
    const supplier = String(req.body.supplier || '').trim();
    const receiptNo = String(req.body.receipt_no || '').trim();
    const receivedBy = String(req.body.received_by || '').trim();
    const activityTag = String(req.body.activity_tag || '').trim();
    const expDate = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body.expense_date || '')) ? String(req.body.expense_date) : new Date().toISOString().slice(0, 10);
    if (!concept || amount <= 0) return res.status(400).json({ error: 'Concepto y monto válido requeridos' });

    const lastExp = await rcwGet('SELECT COALESCE(MAX(id), 0) AS maxId FROM rcw_expenses');
    const year = new Date().getFullYear();
    const expenseCode = `EGR-${year}-${String((lastExp ? lastExp.maxId : 0) + 1).padStart(4, '0')}`;
    const attachmentFile = req.file ? req.file.filename : '';

    const ins = await rcwRun(
      `INSERT INTO rcw_expenses (expense_code, category, concept, amount, payment_method, supplier, receipt_no, received_by, activity_tag, attachment_file, expense_date, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [expenseCode, category, concept, amount, paymentMethod, supplier, receiptNo, receivedBy, activityTag, attachmentFile, expDate, req.rcwUser.username]
    );
    await logAudit('CREATE_EXPENSE', 'expense', ins.lastID, `${expenseCode} · S/ ${amount.toFixed(2)} (${category})`, req.rcwUser.username);
    const row = await rcwGet('SELECT * FROM rcw_expenses WHERE id = ?', [ins.lastID]);
    res.status(201).json({ expense: row });
  } catch {
    res.status(500).json({ error: 'Error registrando egreso' });
  }
});

router.delete('/expenses/:id', requireRcwAuth(['admin_soporte', 'presidente']), async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    await rcwRun('DELETE FROM rcw_expenses WHERE id = ?', [id]);
    await logAudit('DELETE_EXPENSE', 'expense', id, 'Egreso eliminado por administración', req.rcwUser.username);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Error eliminando egreso' });
  }
});

// ==================== MOROSIDAD, COMPROMISOS (#12) Y MORA (#7) ====================
router.get('/morosidad', requireRcwAuth(FINANCE_ROLES.concat(['secretaria'])), async (req, res) => {
  try {
    const level = String(req.query.level || '').trim().toLowerCase();
    const grade = String(req.query.grade_section || '').trim().toLowerCase();
    const debtType = String(req.query.debt_type || 'todo').trim().toLowerCase();
    const statusFilter = String(req.query.status || '').trim().toLowerCase();
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.min(200, Math.max(20, parseInt(req.query.limit || '100', 10)));
    const today = new Date().toISOString().slice(0, 10);

    // Consulta en lote optimizada para hasta 5,000 familias (elimina problema N+1)
    const rows = await rcwAll(`
      SELECT s.id, s.code, s.dni, s.parent_name, s.phone,
             COALESCE(SUM(CASE WHEN cm.type = 'cuota' AND cm.status IN ('pendiente','parcial') THEN MAX(0, cm.amount - cm.paid_amount) ELSE 0 END), 0) AS cuota_pend,
             COALESCE(SUM(CASE WHEN cm.type = 'multa' AND cm.status IN ('pendiente','parcial') THEN MAX(0, cm.amount - cm.paid_amount) ELSE 0 END), 0) AS multa_pend,
             (SELECT GROUP_CONCAT(LOWER(h.level) || '|' || LOWER(h.grade_section), ';;') FROM rcw_hijos h WHERE h.socio_id = s.id) AS hijos_meta
      FROM rcw_socios s
      LEFT JOIN rcw_cuotas_multas cm ON cm.socio_id = s.id
      WHERE s.status = 'Habilitado'
      GROUP BY s.id
      HAVING (cuota_pend + multa_pend) > 0
      ORDER BY s.parent_name ASC
    `);
    const commitmentsRows = await rcwAll("SELECT * FROM rcw_payment_commitments WHERE status = 'pendiente' ORDER BY promised_date ASC");
    const commMap = new Map();
    for (const c of commitmentsRows) {
      if (!commMap.has(c.socio_id)) commMap.set(c.socio_id, c);
    }

    const filtered = [];
    let dueTodayCount = 0;
    let totalPendiente = 0;

    for (const r of rows) {
      const meta = String(r.hijos_meta || '');
      if (level && !meta.includes(level)) continue;
      if (grade && !meta.includes(grade)) continue;
      const cuotaPendiente = Number(r.cuota_pend || 0);
      const multasPendientes = Number(r.multa_pend || 0);
      const saldoPendiente = cuotaPendiente + multasPendientes;
      if (debtType === 'cuota' && cuotaPendiente <= 0) continue;
      if (debtType === 'multa' && multasPendientes <= 0) continue;

      const commitment = commMap.get(r.id) || null;
      let estado = 'vencido';
      if (commitment) {
        if (commitment.promised_date <= today) { estado = 'vencido'; dueTodayCount++; }
        else estado = 'con_compromiso';
      } else if (multasPendientes === 0 && cuotaPendiente > 0) {
        estado = 'por_vencer';
      }
      if (statusFilter && statusFilter !== 'todo' && estado !== statusFilter) continue;

      totalPendiente += saldoPendiente;
      filtered.push({
        socio_id: r.id, code: r.code, dni: r.dni, parent_name: r.parent_name, phone: r.phone,
        hijos: [],
        deuda: { status: 'con_deuda', cuotaPendiente, multasPendientes, saldoPendiente },
        commitment,
        estado
      });
    }

    const offset = (page - 1) * limit;
    res.json({
      items: filtered.slice(offset, offset + limit),
      totalItems: filtered.length,
      page,
      limit,
      dueTodayCount,
      totalPendiente
    });
  } catch {
    res.status(500).json({ error: 'Error calculando morosidad' });
  }
});

router.post('/commitments', requireRcwAuth(FINANCE_WRITE), async (req, res) => {
  try {
    const socioId = parseInt(req.body.socio_id, 10);
    const amount = Math.max(0, Number(req.body.amount || 0));
    const promisedDate = String(req.body.promised_date || '').trim();
    const note = String(req.body.note || '').trim();
    if (!socioId || !/^\d{4}-\d{2}-\d{2}$/.test(promisedDate)) {
      return res.status(400).json({ error: 'Familia y fecha de compromiso requeridas.' });
    }
    const ins = await rcwRun(
      "INSERT INTO rcw_payment_commitments (socio_id, amount, promised_date, note, status, created_by) VALUES (?, ?, ?, ?, 'pendiente', ?)",
      [socioId, amount, promisedDate, note, req.rcwUser.username]
    );
    await logAudit('CREATE_COMMITMENT', 'commitment', ins.lastID, `Compromiso ${promisedDate} · S/ ${amount.toFixed(2)}`, req.rcwUser.username);
    res.status(201).json({ id: ins.lastID });
  } catch {
    res.status(500).json({ error: 'Error registrando compromiso' });
  }
});

router.post('/cuotas/apply-mora', requireRcwAuth(FINANCE_WRITE), async (req, res) => {
  try {
    const settings = await getSettingsRow();
    if (!settings.mora_enabled) return res.status(400).json({ error: 'La mora opcional está desactivada en Configuración.' });
    const moraAmount = Math.max(0, Number(settings.mora_amount || 0));
    if (moraAmount <= 0) return res.status(400).json({ error: 'Configura un monto de mora mayor a 0.' });
    const pendingCuotas = await rcwAll("SELECT DISTINCT socio_id FROM rcw_cuotas_multas WHERE type = 'cuota' AND status IN ('pendiente','parcial')");
    let applied = 0;
    for (const r of pendingCuotas) {
      const exists = await rcwGet("SELECT id FROM rcw_cuotas_multas WHERE socio_id = ? AND concept LIKE 'Recargo por mora%' AND status != 'exonerado'", [r.socio_id]);
      if (!exists) {
        await rcwRun(
          "INSERT INTO rcw_cuotas_multas (socio_id, concept, type, amount, paid_amount, status) VALUES (?, ?, 'multa', ?, 0, 'pendiente')",
          [r.socio_id, `Recargo por mora (${settings.mora_deadline || new Date().toISOString().slice(0, 10)})`, moraAmount]
        );
        applied++;
      }
    }
    await logAudit('APPLY_MORA', 'cuotas', 0, `Mora S/ ${moraAmount.toFixed(2)} aplicada a ${applied} familias`, req.rcwUser.username);
    res.json({ ok: true, applied });
  } catch {
    res.status(500).json({ error: 'Error aplicando mora' });
  }
});

// ==================== SOLICITUDES DE ANULACIÓN (DÍA CERRADO) ====================
router.post('/tickets/:id/void-request', requireRcwAuth(FINANCE_WRITE), async (req, res) => {
  try {
    const ticketId = parseInt(req.params.id, 10);
    const reason = String(req.body.reason || '').trim();
    if (reason.length < 4) return res.status(400).json({ error: 'Motivo obligatorio para solicitar anulación.' });
    const ins = await rcwRun(
      "INSERT INTO rcw_void_requests (ticket_id, reason, status, requested_by) VALUES (?, ?, 'pendiente', ?)",
      [ticketId, reason, req.rcwUser.username]
    );
    await logAudit('VOID_REQUEST', 'ticket', ticketId, `Solicitud anulación: ${reason}`, req.rcwUser.username);
    res.status(201).json({ id: ins.lastID });
  } catch {
    res.status(500).json({ error: 'Error enviando solicitud de anulación' });
  }
});

router.get('/void-requests', requireRcwAuth(FINANCE_ROLES), async (req, res) => {
  try {
    const rows = await rcwAll(
      `SELECT vr.*, t.ticket_code, t.total_amount, t.payment_method, t.payment_date, s.parent_name
       FROM rcw_void_requests vr
       JOIN rcw_tickets t ON t.id = vr.ticket_id
       JOIN rcw_socios s ON s.id = t.socio_id
       ORDER BY vr.id DESC LIMIT 100`
    );
    res.json({ requests: rows });
  } catch {
    res.status(500).json({ error: 'Error cargando solicitudes de anulación' });
  }
});

router.post('/void-requests/:id/review', requireRcwAuth(['presidente', 'admin_soporte']), async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const action = req.body.action === 'aprobar' ? 'aprobado' : 'rechazado';
    const note = String(req.body.review_note || '').trim();
    const vr = await rcwGet('SELECT * FROM rcw_void_requests WHERE id = ?', [id]);
    if (!vr) return res.status(404).json({ error: 'Solicitud no encontrada' });
    await rcwRun(
      "UPDATE rcw_void_requests SET status = ?, reviewed_by = ?, review_note = ?, reviewed_at = datetime('now') WHERE id = ?",
      [action, req.rcwUser.username, note, id]
    );
    if (action === 'aprobado') {
      await rcwRun("UPDATE rcw_tickets SET status = 'anulado', void_reason = ?, voided_by = ?, voided_at = datetime('now') WHERE id = ?", [vr.reason, req.rcwUser.username, vr.ticket_id]);
      await rcwRun("UPDATE rcw_cuotas_multas SET paid_amount = 0, status = 'pendiente', ticket_id = NULL, updated_at = datetime('now') WHERE ticket_id = ?", [vr.ticket_id]);
    }
    await logAudit('REVIEW_VOID_REQUEST', 'ticket', vr.ticket_id, `Solicitud ${action}: ${note || vr.reason}`, req.rcwUser.username);
    res.json({ ok: true, status: action });
  } catch {
    res.status(500).json({ error: 'Error revisando solicitud' });
  }
});

// ==================== RENDICIÓN DE CUENTAS Y BALANCE POR ACTIVIDAD (#8, #11) ====================
router.get('/reportes/rendicion', requireRcwAuth(FINANCE_ROLES), async (req, res) => {
  try {
    const tickets = await rcwAll("SELECT total_amount, items_json, payment_date, created_at, activity_tag FROM rcw_tickets WHERE status = 'vigente'");
    const expenses = await rcwAll('SELECT * FROM rcw_expenses ORDER BY expense_date DESC');
    const byConcept = {};
    const byMonth = {};
    const byActivity = {};
    let totalIngresos = 0;

    for (const t of tickets) {
      const amt = Number(t.total_amount || 0);
      totalIngresos += amt;
      const month = String(t.payment_date || t.created_at || '').slice(0, 7);
      if (month) {
        if (!byMonth[month]) byMonth[month] = { month, ingresos: 0, egresos: 0 };
        byMonth[month].ingresos += amt;
      }
      if (t.activity_tag) {
        if (!byActivity[t.activity_tag]) byActivity[t.activity_tag] = { tag: t.activity_tag, ingresos: 0, egresos: 0 };
        byActivity[t.activity_tag].ingresos += amt;
      }
      let items = [];
      try { items = JSON.parse(t.items_json || '[]'); } catch {}
      for (const it of items) {
        const key = it.concept || it.type || 'Otros';
        byConcept[key] = (byConcept[key] || 0) + Number(it.amount || 0);
      }
    }

    const byExpenseCategory = {};
    let totalEgresos = 0;
    for (const e of expenses) {
      const amt = Number(e.amount || 0);
      totalEgresos += amt;
      byExpenseCategory[e.category] = (byExpenseCategory[e.category] || 0) + amt;
      const month = String(e.expense_date || '').slice(0, 7);
      if (month) {
        if (!byMonth[month]) byMonth[month] = { month, ingresos: 0, egresos: 0 };
        byMonth[month].egresos += amt;
      }
      if (e.activity_tag) {
        if (!byActivity[e.activity_tag]) byActivity[e.activity_tag] = { tag: e.activity_tag, ingresos: 0, egresos: 0 };
        byActivity[e.activity_tag].egresos += amt;
      }
    }

    const morRow = await rcwGet("SELECT COALESCE(SUM(amount - paid_amount), 0) AS total FROM rcw_cuotas_multas WHERE status IN ('pendiente','parcial')");
    res.json({
      totalIngresos,
      totalEgresos,
      saldoNeto: totalIngresos - totalEgresos,
      morosidadTotal: morRow ? Number(morRow.total || 0) : 0,
      incomeByConcept: Object.keys(byConcept).map((k) => ({ concept: k, total: byConcept[k] })),
      expensesByCategory: Object.keys(byExpenseCategory).map((k) => ({ category: k, total: byExpenseCategory[k] })),
      monthlySeries: Object.values(byMonth).sort((a, b) => a.month.localeCompare(b.month)).slice(-6),
      activitiesBalance: Object.values(byActivity).map((a) => ({ ...a, neto: a.ingresos - a.egresos }))
    });
  } catch {
    res.status(500).json({ error: 'Error generando rendición de cuentas' });
  }
});

// ==================== PUERTA: INCIDENCIAS, FOTO FAENA (#21) Y BÚSQUEDA (#18) ====================
router.post('/events/:id/incidents', requireRcwAuth(STAFF_ROLES), async (req, res) => {
  try {
    const eventId = parseInt(req.params.id, 10);
    const incidentType = String(req.body.incident_type || 'Sin carné').trim();
    const studentOrPerson = String(req.body.student_or_person || '').trim();
    const notes = String(req.body.notes || '').trim();
    const socioId = req.body.socio_id ? parseInt(req.body.socio_id, 10) : null;
    const ins = await rcwRun(
      'INSERT INTO rcw_door_incidents (event_id, socio_id, student_or_person, incident_type, notes, created_by) VALUES (?, ?, ?, ?, ?, ?)',
      [eventId, socioId, studentOrPerson, incidentType, notes, req.rcwUser.username]
    );
    await logAudit('DOOR_INCIDENT', 'event', eventId, `${incidentType}: ${studentOrPerson} ${notes}`, req.rcwUser.username);
    res.status(201).json({ id: ins.lastID });
  } catch {
    res.status(500).json({ error: 'Error registrando incidencia en puerta' });
  }
});

router.post('/events/:id/photo', requireRcwAuth(['admin_soporte', 'presidente', 'vicepresidente', 'vocal']), config.uploadRcw.single('photo'), async (req, res) => {
  try {
    const eventId = parseInt(req.params.id, 10);
    if (!req.file) return res.status(400).json({ error: 'Foto requerida' });
    await rcwRun('UPDATE rcw_events SET photo_file = ? WHERE id = ?', [req.file.filename, eventId]);
    await logAudit('EVENT_PHOTO', 'event', eventId, `Foto adjunta: ${req.file.filename}`, req.rcwUser.username);
    res.json({ ok: true, photo_file: req.file.filename });
  } catch {
    res.status(500).json({ error: 'Error guardando foto del evento' });
  }
});

module.exports = router;
