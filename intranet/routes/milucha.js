const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../lib/config');
const {
  run,
  get,
  all,
  initMiluchaDb,
  getLimaNow,
  getPilotStatus,
  getWhatsappAddonEnabled
} = require('../lib/milucha-db');

const router = express.Router();

const ALLOWED_ROLES = new Set([
  'admin_dccorp',
  'direccion',
  'contabilidad',
  'profesor',
  'coordinadora',
  'alumno'
]);

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  cookieHeader.split(';').forEach((part) => {
    const idx = part.indexOf('=');
    if (idx > -1) {
      const k = part.slice(0, idx).trim();
      const v = decodeURIComponent(part.slice(idx + 1).trim());
      out[k] = v;
    }
  });
  return out;
}

function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies.milucha_token) return cookies.milucha_token;
  if (req.query && req.query.token) return String(req.query.token);
  return null;
}

async function miluchaAuth(req, res, next) {
  await initMiluchaDb();
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Sesión requerida' });
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (payload.iss !== 'milucha-dunas') {
      return res.status(401).json({ error: 'Token inválido para Sede Dunas' });
    }
    const user = await get(
      `SELECT id, username, full_name, role, active, sede, phone, student_id FROM users WHERE id = ?`,
      [payload.id]
    );
    if (!user || !user.active) {
      return res.status(401).json({ error: 'Usuario inactivo o no encontrado' });
    }
    req.miluchaUser = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Sesión expirada o inválida' });
  }
}

async function enforcePilotActive(req, res, next) {
  const pilot = await getPilotStatus();
  req.pilotStatus = pilot;
  if (pilot.isExpired && !pilot.licenseActive && req.miluchaUser.role !== 'admin_dccorp') {
    return res.status(403).json({
      error: 'Periodo Piloto Finalizado (31 Dic 2026) — Contacte a DC Corp (+51 992 507 489) para activar su plan comercial.',
      code: 'PILOT_EXPIRED',
      pilot
    });
  }
  next();
}

function requireRoles(...roles) {
  return (req, res, next) => {
    if (!req.miluchaUser || !roles.includes(req.miluchaUser.role)) {
      return res.status(403).json({ error: 'No tiene permisos para esta acción' });
    }
    next();
  };
}

function csvEscape(val) {
  const s = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r;]/.test(s)) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

function toCsv(headers, rows) {
  const headLine = headers.map(csvEscape).join(',');
  const bodyLines = rows.map((r) => r.map(csvEscape).join(','));
  return '\uFEFF' + [headLine, ...bodyLines].join('\r\n');
}

// ============================================================================
// PUBLIC STATUS & AUTH
// ============================================================================
router.get('/status', async (req, res) => {
  try {
    await initMiluchaDb();
    const pilot = await getPilotStatus();
    const whatsappAddonEnabled = await getWhatsappAddonEnabled();
    res.json({ sede: 'Sede Dunas', district: 'Manchay, Pachacámac', pilot, whatsappAddonEnabled });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/auth/login', async (req, res) => {
  try {
    await initMiluchaDb();
    const username = String(req.body.username || '').trim();
    const password = String(req.body.password || '');
    if (!username || !password) {
      return res.status(400).json({ error: 'Ingrese usuario y contraseña' });
    }

    const user = await get(
      `SELECT * FROM users WHERE LOWER(username) = LOWER(?)`,
      [username]
    );
    if (!user || !user.active) {
      return res.status(401).json({ error: 'Credenciales incorrectas o cuenta inactiva' });
    }

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      return res.status(401).json({ error: 'Credenciales incorrectas' });
    }

    const pilot = await getPilotStatus();
    if (pilot.isExpired && !pilot.licenseActive && user.role !== 'admin_dccorp') {
      return res.status(403).json({
        error: 'Periodo Piloto Finalizado (31 Dic 2026) — Contacte a DC Corp (+51 992 507 489) para activar su plan comercial y conservar todos los registros de Sede Dunas.',
        code: 'PILOT_EXPIRED',
        pilot
      });
    }

    const token = jwt.sign(
      {
        id: user.id,
        username: user.username,
        fullName: user.full_name,
        role: user.role,
        studentId: user.student_id || null,
        sede: user.sede || 'Sede Dunas',
        iss: 'milucha-dunas'
      },
      JWT_SECRET,
      { expiresIn: '12h' }
    );

    res.cookie('milucha_token', token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 12 * 60 * 60 * 1000
    });

    let student = null;
    if (user.student_id) {
      student = await get(`SELECT * FROM students WHERE id = ?`, [user.student_id]);
    }
    const whatsappAddonEnabled = await getWhatsappAddonEnabled();

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        fullName: user.full_name,
        role: user.role,
        sede: user.sede,
        phone: user.phone,
        studentId: user.student_id,
        teacherCode: user.teacher_code || ''
      },
      student,
      pilot,
      whatsappAddonEnabled
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/auth/logout', (req, res) => {
  res.clearCookie('milucha_token', { path: '/' });
  res.json({ ok: true });
});

router.get('/auth/me', miluchaAuth, enforcePilotActive, async (req, res) => {
  try {
    let student = null;
    if (req.miluchaUser.student_id) {
      student = await get(`SELECT * FROM students WHERE id = ?`, [req.miluchaUser.student_id]);
    }
    const whatsappAddonEnabled = await getWhatsappAddonEnabled();
    res.json({
      user: {
        id: req.miluchaUser.id,
        username: req.miluchaUser.username,
        fullName: req.miluchaUser.full_name,
        role: req.miluchaUser.role,
        sede: req.miluchaUser.sede,
        phone: req.miluchaUser.phone,
        studentId: req.miluchaUser.student_id,
        teacherCode: req.miluchaUser.teacher_code || ''
      },
      student,
      pilot: req.pilotStatus,
      whatsappAddonEnabled
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================================
// LICENSE CONTROL (ADMIN DC CORP)
// ============================================================================
router.put('/license', miluchaAuth, requireRoles('admin_dccorp'), async (req, res) => {
  try {
    const licenseActive = req.body.licenseActive ? '1' : '0';
    await run(
      `INSERT INTO settings (key, value) VALUES ('license_active', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [licenseActive]
    );
    if (req.body.pilotExpiresAt) {
      await run(
        `INSERT INTO settings (key, value) VALUES ('pilot_expires_at', ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        [String(req.body.pilotExpiresAt)]
      );
    }
    const pilot = await getPilotStatus();
    res.json({ ok: true, pilot });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================================
// USERS MANAGEMENT
// ============================================================================
router.get('/users', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion'), async (req, res) => {
  try {
    const rows = await all(
      `SELECT id, username, full_name, role, active, sede, phone, student_id, created_at
       FROM users ORDER BY id ASC`
    );
    res.json({ users: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/users', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion'), async (req, res) => {
  try {
    const username = String(req.body.username || '').trim();
    const fullName = String(req.body.fullName || '').trim();
    const password = String(req.body.password || '');
    const role = String(req.body.role || '').trim();
    const phone = String(req.body.phone || '').trim();

    if (!username || !fullName || !password || !ALLOWED_ROLES.has(role)) {
      return res.status(400).json({ error: 'Datos de usuario inválidos o incompletos' });
    }
    if (role === 'admin_dccorp' && req.miluchaUser.role !== 'admin_dccorp') {
      return res.status(403).json({ error: 'Solo Soporte DC Corp puede crear cuentas admin_dccorp' });
    }

    const hash = await bcrypt.hash(password, 10);
    const result = await run(
      `INSERT INTO users (username, full_name, password_hash, role, active, sede, phone)
       VALUES (?, ?, ?, ?, 1, 'Sede Dunas', ?)`,
      [username, fullName, hash, role, phone]
    );
    res.status(201).json({ id: result.lastID, username, fullName, role, active: 1, sede: 'Sede Dunas', phone });
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'El nombre de usuario ya existe' });
    }
    res.status(500).json({ error: err.message });
  }
});

router.put('/users/:id', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const existing = await get(`SELECT * FROM users WHERE id = ?`, [id]);
    if (!existing) return res.status(404).json({ error: 'Usuario no encontrado' });

    if (existing.role === 'admin_dccorp' && req.miluchaUser.role !== 'admin_dccorp') {
      return res.status(403).json({ error: 'No puede modificar cuentas de Soporte DC Corp' });
    }

    const fullName = req.body.fullName !== undefined ? String(req.body.fullName).trim() : existing.full_name;
    const role = req.body.role !== undefined && ALLOWED_ROLES.has(req.body.role) ? req.body.role : existing.role;
    const active = req.body.active !== undefined ? (req.body.active ? 1 : 0) : existing.active;
    const phone = req.body.phone !== undefined ? String(req.body.phone).trim() : existing.phone;

    await run(
      `UPDATE users SET full_name = ?, role = ?, active = ?, phone = ? WHERE id = ?`,
      [fullName, role, active, phone, id]
    );

    if (req.body.newPassword && String(req.body.newPassword).trim().length >= 4) {
      const hash = await bcrypt.hash(String(req.body.newPassword).trim(), 10);
      await run(`UPDATE users SET password_hash = ? WHERE id = ?`, [hash, id]);
    }

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/users/:id', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (id === req.miluchaUser.id) {
      return res.status(400).json({ error: 'No puede eliminar su propia cuenta activa' });
    }
    const existing = await get(`SELECT role FROM users WHERE id = ?`, [id]);
    if (!existing) return res.status(404).json({ error: 'Usuario no encontrado' });
    if (existing.role === 'admin_dccorp' && req.miluchaUser.role !== 'admin_dccorp') {
      return res.status(403).json({ error: 'No puede eliminar cuentas de Soporte DC Corp' });
    }
    await run(`DELETE FROM users WHERE id = ?`, [id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================================
// STUDENTS (SEDE DUNAS) + MASS IMPORT
// ============================================================================
router.get('/students', miluchaAuth, enforcePilotActive, async (req, res) => {
  try {
    if (req.miluchaUser.role === 'alumno') {
      const st = await get(`SELECT * FROM students WHERE id = ?`, [req.miluchaUser.student_id]);
      return res.json({ students: st ? [st] : [] });
    }
    const q = String(req.query.q || '').trim().toLowerCase();
    let rows = await all(`SELECT * FROM students WHERE sede = 'Sede Dunas' ORDER BY full_name ASC`);
    if (q) {
      rows = rows.filter((r) =>
        `${r.code} ${r.dni} ${r.full_name} ${r.ciclo} ${r.aula}`.toLowerCase().includes(q)
      );
    }
    res.json({ students: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

async function ensureStudentUserAccount(studentId, code, dni, fullName, phone) {
  const existing = await get(`SELECT id FROM users WHERE username = ?`, [code]);
  if (!existing) {
    const hash = await bcrypt.hash(String(dni || code), 10);
    await run(
      `INSERT INTO users (username, full_name, password_hash, role, active, sede, phone, student_id)
       VALUES (?, ?, ?, 'alumno', 1, 'Sede Dunas', ?, ?)`,
      [code, fullName, hash, phone || '', studentId]
    );
  }
}

router.post('/students', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion', 'contabilidad', 'coordinadora'), async (req, res) => {
  try {
    let code = String(req.body.code || '').trim().toUpperCase();
    const dni = String(req.body.dni || '').trim();
    const fullName = String(req.body.fullName || '').trim();
    if (!dni || !fullName) {
      return res.status(400).json({ error: 'DNI y Apellidos y Nombres son obligatorios' });
    }
    if (!code) {
      const cntRow = await get(`SELECT COUNT(*) AS cnt FROM students`);
      let num = (cntRow ? cntRow.cnt : 0) + 1;
      while (await get(`SELECT id FROM students WHERE code = ?`, [`ML-DUNAS-${String(num).padStart(3, '0')}`])) {
        num++;
      }
      code = `ML-DUNAS-${String(num).padStart(3, '0')}`;
    }
    const ciclo = String(req.body.ciclo || 'Anual San Marcos').trim();
    const aula = String(req.body.aula || 'Aula 301').trim();
    const turno = String(req.body.turno || 'Mañana').trim();
    const apoderado = String(req.body.apoderado || '').trim();
    const whatsapp = String(req.body.whatsappApoderado || req.body.whatsapp || '').trim();
    const mensualidad = Number(req.body.mensualidad || 240);
    const becaPct = Number(req.body.becaPct || 0);
    const estadoPago = String(req.body.estadoPago || 'Al día').trim();

    const result = await run(
      `INSERT INTO students (code, dni, full_name, sede, ciclo, aula, turno, apoderado, whatsapp_apoderado, mensualidad, beca_pct, estado_pago)
       VALUES (?, ?, ?, 'Sede Dunas', ?, ?, ?, ?, ?, ?, ?, ?)`,
      [code, dni, fullName, ciclo, aula, turno, apoderado, whatsapp, mensualidad, becaPct, estadoPago]
    );

    await ensureStudentUserAccount(result.lastID, code, dni, fullName, whatsapp);
    const student = await get(`SELECT * FROM students WHERE id = ?`, [result.lastID]);
    res.status(201).json({ student });
  } catch (err) {
    if (String(err.message).includes('UNIQUE')) {
      return res.status(409).json({ error: 'Ya existe un alumno con ese código' });
    }
    res.status(500).json({ error: err.message });
  }
});

router.put('/students/:id', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion', 'contabilidad', 'coordinadora'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const st = await get(`SELECT * FROM students WHERE id = ?`, [id]);
    if (!st) return res.status(404).json({ error: 'Alumno no encontrado' });

    await run(
      `UPDATE students
       SET dni = ?, full_name = ?, ciclo = ?, aula = ?, turno = ?, apoderado = ?, whatsapp_apoderado = ?, mensualidad = ?, beca_pct = ?, estado_pago = ?, active = ?
       WHERE id = ?`,
      [
        req.body.dni !== undefined ? String(req.body.dni).trim() : st.dni,
        req.body.fullName !== undefined ? String(req.body.fullName).trim() : st.full_name,
        req.body.ciclo !== undefined ? String(req.body.ciclo).trim() : st.ciclo,
        req.body.aula !== undefined ? String(req.body.aula).trim() : st.aula,
        req.body.turno !== undefined ? String(req.body.turno).trim() : st.turno,
        req.body.apoderado !== undefined ? String(req.body.apoderado).trim() : st.apoderado,
        req.body.whatsappApoderado !== undefined ? String(req.body.whatsappApoderado).trim() : st.whatsapp_apoderado,
        req.body.mensualidad !== undefined ? Number(req.body.mensualidad) : st.mensualidad,
        req.body.becaPct !== undefined ? Number(req.body.becaPct) : st.beca_pct,
        req.body.estadoPago !== undefined ? String(req.body.estadoPago).trim() : st.estado_pago,
        req.body.active !== undefined ? (req.body.active ? 1 : 0) : st.active,
        id
      ]
    );
    const updated = await get(`SELECT * FROM students WHERE id = ?`, [id]);
    res.json({ student: updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/students/import', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion'), async (req, res) => {
  try {
    let rows = Array.isArray(req.body.rows) ? req.body.rows : [];
    if (!rows.length && typeof req.body.rawText === 'string') {
      const lines = req.body.rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      for (let i = 0; i < lines.length; i++) {
        const sep = lines[i].includes('\t') ? '\t' : (lines[i].includes(';') ? ';' : ',');
        const cols = lines[i].split(sep).map((c) => c.trim().replace(/^"|"$/g, ''));
        if (i === 0 && /c[oó]digo|dni|nombre/i.test(cols[0] + ' ' + (cols[1] || ''))) {
          continue; // skip header row
        }
        if (cols.length >= 3) {
          rows.push({
            code: cols[0],
            dni: cols[1],
            fullName: cols[2],
            ciclo: cols[3] || 'Anual San Marcos',
            aula: cols[4] || 'Aula 301',
            turno: cols[5] || 'Mañana',
            apoderado: cols[6] || '',
            whatsappApoderado: cols[7] || '',
            mensualidad: Number(cols[8] || 240),
            becaPct: Number(cols[9] || 0)
          });
        }
      }
    }

    let imported = 0;
    let updated = 0;
    const errors = [];

    for (const r of rows) {
      const code = String(r.code || '').trim().toUpperCase();
      const dni = String(r.dni || '').trim();
      const fullName = String(r.fullName || '').trim();
      if (!code || !dni || !fullName) {
        errors.push(`Fila omitida (falta código/DNI/nombre): ${JSON.stringify(r)}`);
        continue;
      }
      const existing = await get(`SELECT id FROM students WHERE code = ?`, [code]);
      if (existing) {
        await run(
          `UPDATE students SET dni = ?, full_name = ?, ciclo = ?, aula = ?, turno = ?, apoderado = ?, whatsapp_apoderado = ?, mensualidad = ?, beca_pct = ? WHERE id = ?`,
          [dni, fullName, r.ciclo || 'Anual San Marcos', r.aula || 'Aula 301', r.turno || 'Mañana', r.apoderado || '', r.whatsappApoderado || '', Number(r.mensualidad || 240), Number(r.becaPct || 0), existing.id]
        );
        updated++;
      } else {
        const ins = await run(
          `INSERT INTO students (code, dni, full_name, sede, ciclo, aula, turno, apoderado, whatsapp_apoderado, mensualidad, beca_pct, estado_pago)
           VALUES (?, ?, ?, 'Sede Dunas', ?, ?, ?, ?, ?, ?, ?, 'Al día')`,
          [code, dni, fullName, r.ciclo || 'Anual San Marcos', r.aula || 'Aula 301', r.turno || 'Mañana', r.apoderado || '', r.whatsappApoderado || '', Number(r.mensualidad || 240), Number(r.becaPct || 0)]
        );
        await ensureStudentUserAccount(ins.lastID, code, dni, fullName, r.whatsappApoderado || '');
        imported++;
      }
    }

    res.json({ imported, updated, errors });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================================
// ATTENDANCE + OFFLINE SYNC
// ============================================================================
router.get('/attendance', miluchaAuth, enforcePilotActive, async (req, res) => {
  try {
    const fecha = req.query.fecha ? String(req.query.fecha).trim() : null;
    const studentId = req.miluchaUser.role === 'alumno'
      ? req.miluchaUser.student_id
      : (req.query.studentId ? Number(req.query.studentId) : null);

    let sql = `
      SELECT a.*, s.full_name, s.dni, s.ciclo, s.aula, s.turno, s.apoderado, s.whatsapp_apoderado
      FROM attendance a
      JOIN students s ON s.id = a.student_id
      WHERE a.sede = 'Sede Dunas'
    `;
    const params = [];
    if (fecha) {
      sql += ` AND a.fecha = ?`;
      params.push(fecha);
    }
    if (studentId) {
      sql += ` AND a.student_id = ?`;
      params.push(studentId);
    }
    sql += ` ORDER BY a.fecha DESC, a.hora DESC, a.id DESC LIMIT 300`;
    const rows = await all(sql, params);
    res.json({ attendance: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

function normalizeScanCode(raw) {
  let s = String(raw || '').replace(/[\r\n\t\u200B-\u200D\uFEFF]/g, '').trim();
  if (!s) return '';
  if (s.startsWith('{') && s.endsWith('}')) {
    try {
      const parsed = JSON.parse(s);
      if (parsed && (parsed.code || parsed.codigo)) s = String(parsed.code || parsed.codigo);
    } catch { /* ignore */ }
  } else if (s.includes('?code=') || s.includes('&code=')) {
    try {
      const u = new URL(s.startsWith('http') ? s : `https://dccorp.lat/${s.replace(/^\/+/, '')}`);
      const c = u.searchParams.get('code');
      if (c) s = c;
    } catch { /* ignore */ }
  }
  const parts = s.split('|').map((p) => p.trim());
  if (parts.length >= 2 && parts[0].toUpperCase() === 'MILUCHA') {
    s = parts[1];
  }
  return s.replace(/'/g, '-').replace(/\s+/g, '').toUpperCase();
}

async function recordSingleAttendance(payload, registrarUsername) {
  const rawCode = normalizeScanCode(payload.code || payload.codigo || payload.dni || '');
  let student = null;
  if (payload.studentId) {
    student = await get(`SELECT * FROM students WHERE id = ?`, [Number(payload.studentId)]);
  } else if (rawCode) {
    student = await get(
      `SELECT * FROM students WHERE UPPER(code) = UPPER(?) OR dni = ? LIMIT 1`,
      [rawCode, rawCode]
    );
  }
  if (!student) {
    return { error: `Alumno no encontrado para código "${rawCode}"` };
  }

  const lima = getLimaNow();
  const fecha = payload.fecha || lima.dateStr;
  const hora = payload.hora || lima.timeStr;
  const toleranceTime = String(payload.toleranceTime || '08:05').trim();
  const lateMinutes = Math.max(0, diffMinutes(toleranceTime, hora));
  const estado = payload.estado || (lateMinutes > 0 ? 'TARDANZA' : 'PUNTUAL');
  const metodo = payload.metodo || 'USB_HID';
  const clientUid = payload.clientUid || null;

  if (clientUid) {
    const dup = await get(`SELECT id FROM attendance WHERE client_uid = ?`, [clientUid]);
    if (dup) {
      return { skipped: true, student, id: dup.id };
    }
  }

  if (!payload.forceDuplicate) {
    const existingToday = await get(
      `SELECT * FROM attendance WHERE student_id = ? AND fecha = ? ORDER BY id DESC LIMIT 1`,
      [student.id, fecha]
    );
    if (existingToday) {
      return {
        alreadyMarked: true,
        id: existingToday.id,
        student,
        fecha,
        hora: existingToday.hora,
        estado: existingToday.estado,
        lateMinutes: existingToday.late_minutes || 0
      };
    }
  }

  const waText = `🦉 *Academia MI LUCHA - Sede Dunas*: Estimado(a) ${student.apoderado || 'Apoderado'}, su hijo(a) ${student.full_name} registró ingreso *${estado}* a las ${hora} (${fecha}).`;

  const res = await run(
    `INSERT INTO attendance (student_id, codigo, sede, fecha, hora, estado, late_minutes, metodo, registrado_por, wa_notified, wa_status, client_uid)
     VALUES (?, ?, 'Sede Dunas', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [student.id, student.code, fecha, hora, estado, lateMinutes, metodo, registrarUsername, payload.waNotified ? 1 : 0, payload.waNotified ? 'Enviado' : 'Listo para enviar', clientUid]
  );

  return {
    id: res.lastID,
    student,
    fecha,
    hora,
    estado,
    lateMinutes,
    metodo,
    waText
  };
}

router.post('/attendance', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion', 'coordinadora', 'profesor'), async (req, res) => {
  try {
    const raw = normalizeScanCode(req.body.code || req.body.codigo || '');
    if (raw.startsWith('DOC-')) {
      const teacher = await get(`SELECT * FROM users WHERE UPPER(teacher_code) = ? AND role = 'profesor'`, [raw]);
      if (!teacher) return res.status(404).json({ error: `Docente no encontrado para código "${raw}"` });
      const lima = getLimaNow();
      const sched = await get(`SELECT * FROM teacher_schedules WHERE user_id = ? LIMIT 1`, [teacher.id]);
      const startTime = (sched && sched.start_time) || '08:00';
      const lateMinutes = diffMinutes(startTime, lima.timeStr);
      const status = lateMinutes > 5 ? 'Tardanza' : 'Puntual';
      const ins = await run(
        `INSERT INTO teacher_attendance (user_id, teacher_code, teacher_name, fecha, check_in, status, late_minutes, method, recorded_by, sede)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Sede Dunas')`,
        [teacher.id, teacher.teacher_code || raw, teacher.full_name, lima.dateStr, lima.timeStr, status, Math.max(0, lateMinutes), req.body.metodo || 'USB_HID', req.miluchaUser.username]
      );
      return res.status(201).json({
        isTeacher: true,
        id: ins.lastID,
        teacher: { id: teacher.id, full_name: teacher.full_name, teacher_code: teacher.teacher_code || raw },
        fecha: lima.dateStr,
        hora: lima.timeStr,
        estado: status,
        lateMinutes: Math.max(0, lateMinutes)
      });
    }

    const out = await recordSingleAttendance(req.body, req.miluchaUser.username);
    if (out.error) return res.status(404).json({ error: out.error });
    if (out.alreadyMarked) return res.status(200).json(out);
    res.status(201).json(out);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/attendance/:id', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion', 'coordinadora'), async (req, res) => {
  try {
    await run(`DELETE FROM attendance WHERE id = ?`, [Number(req.params.id)]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/attendance/sync', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion', 'coordinadora'), async (req, res) => {
  try {
    const records = Array.isArray(req.body.records) ? req.body.records : [];
    let synced = 0;
    let skipped = 0;
    const errors = [];

    for (const rec of records) {
      const out = await recordSingleAttendance(rec, req.miluchaUser.username);
      if (out.error) errors.push(out.error);
      else if (out.skipped) skipped++;
      else synced++;
    }

    res.json({ synced, skipped, errors });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================================
// PAYMENTS & RECEIPTS
// ============================================================================
router.get('/payments', miluchaAuth, enforcePilotActive, async (req, res) => {
  try {
    let sql = `
      SELECT p.*, s.code AS student_code, s.full_name AS student_name, s.ciclo, s.aula, s.estado_pago
      FROM payments p
      JOIN students s ON s.id = p.student_id
    `;
    const params = [];
    if (req.miluchaUser.role === 'alumno') {
      sql += ` WHERE p.student_id = ?`;
      params.push(req.miluchaUser.student_id);
    }
    sql += ` ORDER BY p.id DESC LIMIT 300`;
    const rows = await all(sql, params);
    res.json({ payments: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/payments', miluchaAuth, enforcePilotActive, async (req, res) => {
  try {
    const isAlumno = req.miluchaUser.role === 'alumno';
    if (!isAlumno && !['admin_dccorp', 'direccion', 'contabilidad'].includes(req.miluchaUser.role)) {
      return res.status(403).json({ error: 'No tiene permisos para registrar pagos' });
    }

    const studentId = isAlumno ? req.miluchaUser.student_id : Number(req.body.studentId);
    const monto = Number(req.body.monto || 0);
    const metodo = String(req.body.metodo || 'Yape').trim();
    const concepto = String(req.body.concepto || 'Mensualidad').trim();
    const periodo = String(req.body.periodo || '').trim();
    const referencia = String(req.body.referencia || '').trim();

    if (!studentId || monto <= 0) {
      return res.status(400).json({ error: 'Alumno y monto válido son obligatorios' });
    }

    const lima = getLimaNow();
    const ymd = lima.dateStr.replace(/-/g, '');
    const countRow = await get(`SELECT COUNT(*) AS cnt FROM payments`);
    const seq = String((countRow ? countRow.cnt : 0) + 1).padStart(4, '0');
    const receiptNo = `BOL-DUN-${ymd}-${seq}`;

    const estado = isAlumno ? 'PENDIENTE_VALIDACION' : 'VALIDADO';
    const validatedBy = isAlumno ? '' : req.miluchaUser.username;

    const result = await run(
      `INSERT INTO payments (student_id, receipt_no, monto, metodo, concepto, periodo, referencia, estado, reported_by, validated_by, fecha)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [studentId, receiptNo, monto, metodo, concepto, periodo, referencia, estado, req.miluchaUser.username, validatedBy, lima.dateStr]
    );

    if (estado === 'VALIDADO') {
      await run(`UPDATE students SET estado_pago = 'Al día' WHERE id = ?`, [studentId]);
    }

    res.status(201).json({ id: result.lastID, receiptNo, estado, fecha: lima.dateStr });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/payments/:id/validate', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion', 'contabilidad'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const action = req.body.estado === 'RECHAZADO' ? 'RECHAZADO' : 'VALIDADO';
    const pay = await get(`SELECT * FROM payments WHERE id = ?`, [id]);
    if (!pay) return res.status(404).json({ error: 'Pago no encontrado' });

    await run(
      `UPDATE payments SET estado = ?, validated_by = ? WHERE id = ?`,
      [action, req.miluchaUser.username, id]
    );
    if (action === 'VALIDADO') {
      await run(`UPDATE students SET estado_pago = 'Al día' WHERE id = ?`, [pay.student_id]);
    }
    res.json({ ok: true, estado: action });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================================
// SIMULACROS
// ============================================================================
router.get('/simulacros', miluchaAuth, enforcePilotActive, async (req, res) => {
  try {
    let sql = `
      SELECT sim.*, s.code AS student_code, s.full_name AS student_name, s.ciclo, s.aula
      FROM simulacros sim
      JOIN students s ON s.id = sim.student_id
    `;
    const params = [];
    if (req.miluchaUser.role === 'alumno') {
      sql += ` WHERE sim.student_id = ?`;
      params.push(req.miluchaUser.student_id);
    } else if (req.query.studentId) {
      sql += ` WHERE sim.student_id = ?`;
      params.push(Number(req.query.studentId));
    }
    sql += ` ORDER BY sim.numero DESC, sim.puntaje DESC LIMIT 300`;
    const rows = await all(sql, params);
    res.json({ simulacros: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/simulacros', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion', 'profesor'), async (req, res) => {
  try {
    const studentId = Number(req.body.studentId);
    const numero = Number(req.body.numero || 1);
    const titulo = String(req.body.titulo || `Simulacro #${numero}`).trim();
    const fecha = String(req.body.fecha || getLimaNow().dateStr).trim();
    const puntaje = Number(req.body.puntaje || 0);
    const puesto = Number(req.body.puesto || 0);
    const buenas = Number(req.body.buenas || 0);
    const malas = Number(req.body.malas || 0);
    const blanco = Number(req.body.blanco || 0);
    const aciertosCurso = req.body.aciertosCurso ? JSON.stringify(req.body.aciertosCurso) : '{}';

    if (!studentId) return res.status(400).json({ error: 'Seleccione un alumno' });

    const result = await run(
      `INSERT INTO simulacros (student_id, numero, titulo, fecha, puntaje, puesto, buenas, malas, blanco, aciertos_curso_json, registrado_por)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [studentId, numero, titulo, fecha, puntaje, puesto, buenas, malas, blanco, aciertosCurso, req.miluchaUser.username]
    );
    res.status(201).json({ id: result.lastID });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================================
// COMMUNICATIONS, MATERIALS, CHAT, JUSTIFICATIONS
// ============================================================================
router.get('/communications', miluchaAuth, enforcePilotActive, async (req, res) => {
  try {
    const rows = await all(`SELECT * FROM communications ORDER BY id DESC LIMIT 100`);
    res.json({ communications: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/communications', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion', 'coordinadora'), async (req, res) => {
  try {
    const titulo = String(req.body.titulo || '').trim();
    const mensaje = String(req.body.mensaje || '').trim();
    const destino = String(req.body.destino || 'Todos').trim();
    const canal = String(req.body.canal || 'Intranet + WhatsApp').trim();
    if (!titulo || !mensaje) return res.status(400).json({ error: 'Título y mensaje son obligatorios' });

    const result = await run(
      `INSERT INTO communications (titulo, mensaje, destino, canal, sede, autor) VALUES (?, ?, ?, ?, 'Sede Dunas', ?)`,
      [titulo, mensaje, destino, canal, req.miluchaUser.full_name]
    );
    res.status(201).json({ id: result.lastID });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/materials', miluchaAuth, enforcePilotActive, async (req, res) => {
  try {
    const rows = await all(`SELECT * FROM materials ORDER BY id DESC LIMIT 150`);
    res.json({ materials: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/materials', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion', 'profesor', 'coordinadora'), async (req, res) => {
  try {
    const curso = String(req.body.curso || '').trim();
    const titulo = String(req.body.titulo || '').trim();
    const ciclo = String(req.body.ciclo || 'Anual San Marcos').trim();
    const tipo = String(req.body.tipo || 'Boletín PDF').trim();
    const urlOArchivo = String(req.body.urlOArchivo || '').trim();
    if (!curso || !titulo || !urlOArchivo) {
      return res.status(400).json({ error: 'Curso, título y enlace/archivo son obligatorios' });
    }
    const result = await run(
      `INSERT INTO materials (curso, titulo, ciclo, tipo, url_o_archivo, autor, sede) VALUES (?, ?, ?, ?, ?, ?, 'Sede Dunas')`,
      [curso, titulo, ciclo, tipo, urlOArchivo, req.miluchaUser.full_name]
    );
    res.status(201).json({ id: result.lastID });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/chat', miluchaAuth, enforcePilotActive, async (req, res) => {
  try {
    const channel = String(req.query.channel || 'general').trim();
    const rows = await all(
      `SELECT * FROM chat_messages WHERE channel = ? ORDER BY id ASC LIMIT 120`,
      [channel]
    );
    res.json({ messages: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/chat', miluchaAuth, enforcePilotActive, async (req, res) => {
  try {
    const channel = String(req.body.channel || 'general').trim();
    const message = String(req.body.message || '').trim();
    if (!message) return res.status(400).json({ error: 'Mensaje vacío' });

    const result = await run(
      `INSERT INTO chat_messages (channel, sender_id, sender_name, sender_role, message) VALUES (?, ?, ?, ?, ?)`,
      [channel, req.miluchaUser.id, req.miluchaUser.full_name, req.miluchaUser.role, message]
    );
    res.status(201).json({ id: result.lastID });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/justifications', miluchaAuth, enforcePilotActive, async (req, res) => {
  try {
    let sql = `
      SELECT j.*, s.code AS student_code, s.full_name AS student_name, s.aula
      FROM justifications j
      JOIN students s ON s.id = j.student_id
    `;
    const params = [];
    if (req.miluchaUser.role === 'alumno') {
      sql += ` WHERE j.student_id = ?`;
      params.push(req.miluchaUser.student_id);
    }
    sql += ` ORDER BY j.id DESC LIMIT 150`;
    const rows = await all(sql, params);
    res.json({ justifications: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/justifications', miluchaAuth, enforcePilotActive, async (req, res) => {
  try {
    const studentId = req.miluchaUser.role === 'alumno' ? req.miluchaUser.student_id : Number(req.body.studentId);
    const fechaFalta = String(req.body.fechaFalta || getLimaNow().dateStr).trim();
    const motivo = String(req.body.motivo || '').trim();
    const evidencia = String(req.body.evidencia || '').trim();
    if (!studentId || !motivo) return res.status(400).json({ error: 'Alumno y motivo son obligatorios' });

    const result = await run(
      `INSERT INTO justifications (student_id, fecha_falta, motivo, evidencia, estado) VALUES (?, ?, ?, ?, 'PENDIENTE')`,
      [studentId, fechaFalta, motivo, evidencia]
    );
    res.status(201).json({ id: result.lastID });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/justifications/:id', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion', 'coordinadora'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const estado = req.body.estado === 'RECHAZADA' ? 'RECHAZADA' : 'APROBADA';
    const respuesta = String(req.body.respuesta || '').trim();
    await run(
      `UPDATE justifications SET estado = ?, respuesta = ?, revisado_por = ? WHERE id = ?`,
      [estado, respuesta, req.miluchaUser.username, id]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================================
// DASHBOARD AGGREGATIONS & BACKUP EXPORT
// ============================================================================
router.get('/dashboard', miluchaAuth, enforcePilotActive, async (req, res) => {
  try {
    const lima = getLimaNow();
    const totalStudentsRow = await get(`SELECT COUNT(*) AS cnt FROM students WHERE sede = 'Sede Dunas' AND active = 1`);
    const attTodayRows = await all(`SELECT estado FROM attendance WHERE sede = 'Sede Dunas' AND fecha = ?`, [lima.dateStr]);
    const puntualToday = attTodayRows.filter((r) => r.estado === 'PUNTUAL').length;
    const tardanzaToday = attTodayRows.filter((r) => r.estado === 'TARDANZA').length;

    const payMonthRow = await get(
      `SELECT COALESCE(SUM(monto), 0) AS total FROM payments WHERE estado = 'VALIDADO' AND substr(fecha, 1, 7) = ?`,
      [lima.dateStr.slice(0, 7)]
    );
    const pendingPayRow = await get(`SELECT COUNT(*) AS cnt FROM payments WHERE estado = 'PENDIENTE_VALIDACION'`);
    const avgSimRow = await get(`SELECT COALESCE(AVG(puntaje), 0) AS avg_pts FROM simulacros`);
    const pendingJustRow = await get(`SELECT COUNT(*) AS cnt FROM justifications WHERE estado = 'PENDIENTE'`);
    const teachersTodayRow = await get(`SELECT COUNT(DISTINCT user_id) AS cnt FROM teacher_attendance WHERE fecha = ?`, [lima.dateStr]);
    const totalTeachersRow = await get(`SELECT COUNT(*) AS cnt FROM users WHERE role = 'profesor' AND active = 1`);
    const overdueRow = await get(`SELECT COUNT(*) AS cnt FROM students WHERE sede = 'Sede Dunas' AND active = 1 AND estado_pago != 'Al día'`);
    const expMonthRow = await get(
      `SELECT COALESCE(SUM(monto), 0) AS total FROM expenses WHERE substr(fecha, 1, 7) = ?`,
      [lima.dateStr.slice(0, 7)]
    );
    const collectionMonth = payMonthRow ? Number(payMonthRow.total.toFixed(2)) : 0;
    const expensesMonth = expMonthRow ? Number(expMonthRow.total.toFixed(2)) : 0;
    const cicloBreakdown = await all(
      `SELECT ciclo, COUNT(*) AS total FROM students WHERE sede = 'Sede Dunas' AND active = 1 GROUP BY ciclo`
    );
    const recentAttendance = await all(
      `SELECT a.*, s.full_name, s.aula FROM attendance a JOIN students s ON s.id = a.student_id WHERE a.fecha = ? ORDER BY a.id DESC LIMIT 10`,
      [lima.dateStr]
    );

    res.json({
      sede: 'Sede Dunas',
      limaDate: lima.dateStr,
      totalStudents: totalStudentsRow ? totalStudentsRow.cnt : 0,
      attendanceToday: attTodayRows.length,
      puntualToday,
      tardanzaToday,
      collectionMonth,
      expensesMonth,
      netBalanceMonth: Number((collectionMonth - expensesMonth).toFixed(2)),
      pendingPayments: pendingPayRow ? pendingPayRow.cnt : 0,
      avgSimulacro: avgSimRow ? Number(avgSimRow.avg_pts.toFixed(1)) : 0,
      pendingJustifications: pendingJustRow ? pendingJustRow.cnt : 0,
      teachersToday: teachersTodayRow ? teachersTodayRow.cnt : 0,
      totalTeachers: totalTeachersRow ? totalTeachersRow.cnt : 0,
      overdueCount: overdueRow ? overdueRow.cnt : 0,
      cicloBreakdown,
      recentAttendance,
      pilot: req.pilotStatus
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/export', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion', 'contabilidad'), async (req, res) => {
  try {
    const type = String(req.query.type || 'students').toLowerCase();
    const lima = getLimaNow();
    let csv = '';
    let filename = `milucha_dunas_${type}_${lima.dateStr}.csv`;

    if (type === 'attendance') {
      const rows = await all(
        `SELECT a.fecha, a.hora, a.codigo, s.dni, s.full_name, s.ciclo, s.aula, a.estado, a.metodo, a.registrado_por
         FROM attendance a JOIN students s ON s.id = a.student_id ORDER BY a.fecha DESC, a.hora DESC`
      );
      csv = toCsv(
        ['Fecha', 'Hora', 'Código', 'DNI', 'Alumno', 'Ciclo', 'Aula', 'Estado', 'Método', 'Registrado Por'],
        rows.map((r) => [r.fecha, r.hora, r.codigo, r.dni, r.full_name, r.ciclo, r.aula, r.estado, r.metodo, r.registrado_por])
      );
    } else if (type === 'payments') {
      const rows = await all(
        `SELECT p.fecha, p.receipt_no, s.code, s.full_name, p.concepto, p.periodo, p.metodo, p.monto, p.referencia, p.estado, p.validated_by
         FROM payments p JOIN students s ON s.id = p.student_id ORDER BY p.id DESC`
      );
      csv = toCsv(
        ['Fecha', 'Boleta', 'Código', 'Alumno', 'Concepto', 'Periodo', 'Método', 'Monto (S/)', 'Referencia', 'Estado', 'Validado Por'],
        rows.map((r) => [r.fecha, r.receipt_no, r.code, r.full_name, r.concepto, r.periodo, r.metodo, r.monto, r.referencia, r.estado, r.validated_by])
      );
    } else if (type === 'expenses') {
      const rows = await all(`SELECT * FROM expenses ORDER BY fecha DESC, id DESC`);
      csv = toCsv(
        ['Fecha', 'Categoría', 'Descripción', 'Método', 'Monto (S/)', 'Comprobante', 'Registrado Por'],
        rows.map((r) => [r.fecha, r.categoria, r.descripcion, r.metodo, r.monto, r.comprobante, r.registrado_por])
      );
    } else if (type === 'payroll') {
      const rows = await all(
        `SELECT u.teacher_code, u.full_name, COALESCE(u.hourly_rate, 40) AS hourly_rate,
                COALESCE(SUM(ta.effective_hours), 0) AS total_hours,
                COUNT(ta.id) AS sessions
         FROM users u
         LEFT JOIN teacher_attendance ta ON ta.user_id = u.id
         WHERE u.role = 'profesor'
         GROUP BY u.id`
      );
      csv = toCsv(
        ['Código Docente', 'Docente', 'Sesiones', 'Horas Efectivas', 'Tarifa/Hora (S/)', 'Total a Pagar (S/)'],
        rows.map((r) => [r.teacher_code || '-', r.full_name, r.sessions, Number(r.total_hours).toFixed(2), r.hourly_rate, (Number(r.total_hours) * Number(r.hourly_rate)).toFixed(2)])
      );
    } else {
      const rows = await all(`SELECT * FROM students WHERE sede = 'Sede Dunas' ORDER BY full_name ASC`);
      csv = toCsv(
        ['Código', 'DNI', 'Apellidos y Nombres', 'Sede', 'Ciclo', 'Aula', 'Turno', 'Apoderado', 'WhatsApp', 'Mensualidad', 'Beca %', 'Estado Pago'],
        rows.map((r) => [r.code, r.dni, r.full_name, r.sede, r.ciclo, r.aula, r.turno, r.apoderado, r.whatsapp_apoderado, r.mensualidad, r.beca_pct, r.estado_pago])
      );
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================================
// HELPERS FOR MODULES 1-4
// ============================================================================
function diffMinutes(startHHMM, endHHMM) {
  const [sh, sm] = String(startHHMM || '08:00').split(':').map(Number);
  const [eh, em] = String(endHHMM || '08:00').split(':').map(Number);
  return (eh * 60 + em) - (sh * 60 + sm);
}

function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

// ============================================================================
// MODULE 1: TEACHER ATTENDANCE & PAYROLL
// ============================================================================
router.get('/teacher-attendance', miluchaAuth, enforcePilotActive, async (req, res) => {
  try {
    const fecha = req.query.fecha ? String(req.query.fecha) : getLimaNow().dateStr;
    const records = await all(`SELECT * FROM teacher_attendance WHERE fecha = ? ORDER BY id DESC`, [fecha]);
    const teachers = await all(
      `SELECT u.id, u.username, u.full_name, u.teacher_code, u.hourly_rate,
              ts.course, ts.aula, ts.start_time, ts.end_time
       FROM users u
       LEFT JOIN teacher_schedules ts ON ts.user_id = u.id
       WHERE u.role = 'profesor' AND u.active = 1
       ORDER BY u.full_name ASC`
    );
    res.json({ fecha, records, teachers });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/teacher-attendance/checkin', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion', 'coordinadora', 'profesor'), async (req, res) => {
  try {
    const lima = getLimaNow();
    let targetUser = req.miluchaUser;
    if (req.body.teacherCode && req.miluchaUser.role !== 'profesor') {
      targetUser = await get(`SELECT * FROM users WHERE UPPER(teacher_code) = UPPER(?) AND role = 'profesor'`, [String(req.body.teacherCode).trim()]);
      if (!targetUser) return res.status(404).json({ error: 'Docente no encontrado' });
    }
    const sched = await get(`SELECT * FROM teacher_schedules WHERE user_id = ? LIMIT 1`, [targetUser.id]);
    const startTime = (sched && sched.start_time) || '08:00';
    const lateMinutes = Math.max(0, diffMinutes(startTime, lima.timeStr));
    const status = lateMinutes > 5 ? 'Tardanza' : 'Puntual';

    let gpsDistance = null;
    const lat = req.body.lat !== undefined ? Number(req.body.lat) : null;
    const lng = req.body.lng !== undefined ? Number(req.body.lng) : null;
    if (lat !== null && lng !== null && !Number.isNaN(lat) && !Number.isNaN(lng)) {
      const sLat = await get(`SELECT value FROM settings WHERE key = 'sede_lat'`);
      const sLng = await get(`SELECT value FROM settings WHERE key = 'sede_lng'`);
      gpsDistance = haversineMeters(lat, lng, Number((sLat && sLat.value) || -12.1195), Number((sLng && sLng.value) || -76.8722));
    }

    const ins = await run(
      `INSERT INTO teacher_attendance (user_id, teacher_code, teacher_name, fecha, check_in, status, late_minutes, gps_lat, gps_lng, gps_distance_m, method, recorded_by, sede)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Sede Dunas')`,
      [targetUser.id, targetUser.teacher_code || 'DOC-001', targetUser.full_name, lima.dateStr, lima.timeStr, status, lateMinutes, lat, lng, gpsDistance, req.body.method || 'WEB', req.miluchaUser.username]
    );
    res.status(201).json({ id: ins.lastID, fecha: lima.dateStr, checkIn: lima.timeStr, status, lateMinutes, gpsDistance });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/teacher-attendance/checkout', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion', 'coordinadora', 'profesor'), async (req, res) => {
  try {
    const lima = getLimaNow();
    const id = req.body.id ? Number(req.body.id) : null;
    const topic = String(req.body.topic || '').trim();
    const record = id
      ? await get(`SELECT * FROM teacher_attendance WHERE id = ?`, [id])
      : await get(`SELECT * FROM teacher_attendance WHERE user_id = ? AND fecha = ? AND check_out = '' ORDER BY id DESC LIMIT 1`, [req.miluchaUser.id, lima.dateStr]);

    if (!record) return res.status(404).json({ error: 'No hay ingreso abierto para cerrar' });

    const mins = Math.max(0, diffMinutes(record.check_in || lima.timeStr, lima.timeStr) - Number(record.late_minutes || 0));
    const effectiveHours = Number((mins / 60).toFixed(2));

    await run(
      `UPDATE teacher_attendance SET check_out = ?, topic = ?, effective_hours = ? WHERE id = ?`,
      [lima.timeStr, topic, effectiveHours, record.id]
    );
    res.json({ ok: true, checkOut: lima.timeStr, effectiveHours, topic });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/teacher-attendance/quick', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion', 'coordinadora'), async (req, res) => {
  try {
    const lima = getLimaNow();
    const userId = Number(req.body.userId);
    const status = String(req.body.status || 'Puntual');
    const teacher = await get(`SELECT * FROM users WHERE id = ? AND role = 'profesor'`, [userId]);
    if (!teacher) return res.status(404).json({ error: 'Docente no encontrado' });

    const effectiveHours = status === 'Falta' ? 0 : 2;
    const ins = await run(
      `INSERT INTO teacher_attendance (user_id, teacher_code, teacher_name, fecha, check_in, status, effective_hours, method, recorded_by, sede)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'MANUAL_GRID', ?, 'Sede Dunas')`,
      [teacher.id, teacher.teacher_code || 'DOC-001', teacher.full_name, lima.dateStr, lima.timeStr, status, effectiveHours, req.miluchaUser.username]
    );
    res.status(201).json({ id: ins.lastID, status });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/teacher-payroll', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion', 'contabilidad'), async (req, res) => {
  try {
    const month = String(req.query.month || getLimaNow().dateStr.slice(0, 7));
    const rows = await all(
      `SELECT u.id, u.teacher_code, u.full_name, COALESCE(u.hourly_rate, 40) AS hourly_rate,
              COALESCE(SUM(ta.effective_hours), 0) AS total_hours,
              COUNT(ta.id) AS sessions
       FROM users u
       LEFT JOIN teacher_attendance ta ON ta.user_id = u.id AND substr(ta.fecha, 1, 7) = ?
       WHERE u.role = 'profesor'
       GROUP BY u.id`,
      [month]
    );
    const payroll = rows.map((r) => ({
      ...r,
      total_hours: Number(Number(r.total_hours).toFixed(2)),
      total_pagar: Number((Number(r.total_hours) * Number(r.hourly_rate)).toFixed(2))
    }));
    res.json({ month, payroll });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================================
// MODULE 2: VIRTUALIZED WHATSAPP BOT + COMMERCIAL SWITCH
// ============================================================================
router.post('/settings/whatsapp-toggle', miluchaAuth, requireRoles('admin_dccorp'), async (req, res) => {
  try {
    const enabled = req.body.enabled ? '1' : '0';
    await run(
      `INSERT INTO settings (key, value) VALUES ('whatsapp_addon_enabled', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [enabled]
    );
    res.json({ ok: true, whatsappAddonEnabled: enabled === '1' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/whatsapp/overview', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion', 'coordinadora', 'contabilidad'), async (req, res) => {
  try {
    const enabled = await getWhatsappAddonEnabled();
    const templates = await all(`SELECT * FROM whatsapp_templates ORDER BY id ASC`);
    const queue = enabled ? await all(`SELECT * FROM whatsapp_queue ORDER BY id DESC LIMIT 100`) : [];
    res.json({ enabled, templates, queue });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/whatsapp/templates/:id', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion', 'coordinadora'), async (req, res) => {
  try {
    const enabled = await getWhatsappAddonEnabled();
    if (!enabled) {
      return res.status(403).json({ error: 'Módulo WhatsApp Bot inactivo. Solicite activación a DC Corp.', code: 'WHATSAPP_ADDON_DISABLED' });
    }
    await run(`UPDATE whatsapp_templates SET body = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [String(req.body.body || ''), Number(req.params.id)]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/whatsapp/queue', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion', 'coordinadora', 'contabilidad'), async (req, res) => {
  try {
    const enabled = await getWhatsappAddonEnabled();
    if (!enabled) {
      return res.status(403).json({ error: 'Módulo WhatsApp Bot inactivo. Solicite activación a DC Corp.', code: 'WHATSAPP_ADDON_DISABLED' });
    }
    const { recipientName, phone, type, message } = req.body;
    if (!phone || !message) return res.status(400).json({ error: 'Teléfono y mensaje obligatorios' });
    const ins = await run(
      `INSERT INTO whatsapp_queue (recipient_name, phone, type, message, status, created_by, sent_at)
       VALUES (?, ?, ?, ?, 'ENVIADO', ?, CURRENT_TIMESTAMP)`,
      [String(recipientName || 'Apoderado'), String(phone), String(type || 'Manual'), String(message), req.miluchaUser.username]
    );
    res.status(201).json({ id: ins.lastID, status: 'ENVIADO' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================================
// MODULE 3: STUDENT EVOLUTION KPIs & ANALYTICS
// ============================================================================
router.get('/student-analytics', miluchaAuth, enforcePilotActive, async (req, res) => {
  try {
    let student = null;
    if (req.miluchaUser.role === 'alumno') {
      student = await get(`SELECT * FROM students WHERE id = ?`, [req.miluchaUser.student_id]);
    } else if (req.query.studentId) {
      student = await get(`SELECT * FROM students WHERE id = ?`, [Number(req.query.studentId)]);
    }
    if (!student) {
      student = await get(`SELECT * FROM students WHERE sede = 'Sede Dunas' ORDER BY id ASC LIMIT 1`);
    }
    if (!student) return res.status(404).json({ error: 'No hay alumnos registrados en Sede Dunas' });
    const studentId = student.id;

    const mySims = await all(`SELECT * FROM simulacros WHERE student_id = ? ORDER BY numero ASC`, [studentId]);
    const lastSim = mySims.length ? mySims[mySims.length - 1] : null;
    const prevSim = mySims.length > 1 ? mySims[mySims.length - 2] : null;
    const lastScore = lastSim ? Number(lastSim.puntaje) : 0;
    const scoreDelta = lastSim && prevSim ? Number((lastSim.puntaje - prevSim.puntaje).toFixed(1)) : 0;

    const aulaAvgs = await all(
      `SELECT sim.numero, AVG(sim.puntaje) AS aula_avg
       FROM simulacros sim
       JOIN students s ON s.id = sim.student_id
       WHERE s.aula = ?
       GROUP BY sim.numero`,
      [student.aula]
    );
    const avgMap = Object.fromEntries(aulaAvgs.map((a) => [a.numero, Number(Number(a.aula_avg).toFixed(1))]));
    const simulacroCurve = mySims.map((s) => ({
      numero: s.numero,
      fecha: s.fecha,
      puntaje: Number(s.puntaje),
      aulaAvg: avgMap[s.numero] || Number(s.puntaje)
    }));

    const courseTotals = {};
    const courseCounts = {};
    for (const sim of mySims) {
      try {
        const obj = JSON.parse(sim.aciertos_curso_json || '{}');
        for (const [k, v] of Object.entries(obj)) {
          courseTotals[k] = (courseTotals[k] || 0) + Number(v || 0);
          courseCounts[k] = (courseCounts[k] || 0) + 1;
        }
      } catch {
        // ignore invalid json
      }
    }
    const courseAverages = Object.keys(courseTotals).map((k) => ({
      course: k,
      avg: Number((courseTotals[k] / courseCounts[k]).toFixed(1))
    })).sort((a, b) => b.avg - a.avg);

    const attRows = await all(`SELECT estado FROM attendance WHERE student_id = ? ORDER BY fecha DESC, id DESC`, [studentId]);
    const totalAtt = attRows.length;
    const punctualCount = attRows.filter((a) => a.estado === 'PUNTUAL').length;
    const attendancePct = totalAtt ? Math.round((punctualCount / totalAtt) * 100) : 100;
    let punctualStreak = 0;
    for (const a of attRows) {
      if (a.estado === 'PUNTUAL') punctualStreak++;
      else break;
    }

    const totalSedeRow = await get(`SELECT COUNT(*) AS cnt FROM students WHERE sede = 'Sede Dunas' AND active = 1`);
    const totalAulaRow = await get(`SELECT COUNT(*) AS cnt FROM students WHERE sede = 'Sede Dunas' AND aula = ? AND active = 1`, [student.aula]);

    res.json({
      student,
      lastScore,
      scoreDelta,
      rankSede: lastSim ? (lastSim.puesto || 1) : 1,
      totalSede: totalSedeRow ? totalSedeRow.cnt : 1,
      rankAula: lastSim ? (lastSim.puesto || 1) : 1,
      totalAula: totalAulaRow ? totalAulaRow.cnt : 1,
      attendancePct,
      punctualStreak,
      simulacroCurve,
      courseAverages,
      strongestCourses: courseAverages.slice(0, 2),
      weakestCourses: courseAverages.slice(-2).reverse()
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/student-goal', miluchaAuth, enforcePilotActive, async (req, res) => {
  try {
    const studentId = req.miluchaUser.role === 'alumno' ? req.miluchaUser.student_id : Number(req.body.studentId);
    await run(
      `UPDATE students SET target_career = ?, target_score = ? WHERE id = ?`,
      [String(req.body.targetCareer || 'Medicina Humana UNMSM'), Number(req.body.targetScore || 1550), studentId]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ============================================================================
// MODULE 4: EXTENDED ACCOUNTING SUITE
// ============================================================================
router.get('/accounting/summary', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion', 'contabilidad'), async (req, res) => {
  try {
    const lima = getLimaNow();
    const from = String(req.query.from || lima.dateStr.slice(0, 7) + '-01');
    const to = String(req.query.to || lima.dateStr);

    const payRows = await all(
      `SELECT metodo, SUM(monto) AS total, COUNT(*) AS count
       FROM payments WHERE estado = 'VALIDADO' AND fecha >= ? AND fecha <= ?
       GROUP BY metodo`,
      [from, to]
    );
    const expRow = await get(
      `SELECT COALESCE(SUM(monto), 0) AS total FROM expenses WHERE fecha >= ? AND fecha <= ?`,
      [from, to]
    );
    const totalIngresos = payRows.reduce((acc, r) => acc + Number(r.total || 0), 0);
    const totalEgresos = expRow ? Number(expRow.total) : 0;
    const overdueStudents = await all(`SELECT * FROM students WHERE sede = 'Sede Dunas' AND estado_pago != 'Al día' ORDER BY full_name ASC`);

    res.json({
      from,
      to,
      byMethod: payRows,
      totalIngresos: Number(totalIngresos.toFixed(2)),
      totalEgresos: Number(totalEgresos.toFixed(2)),
      balanceNeto: Number((totalIngresos - totalEgresos).toFixed(2)),
      overdueStudents
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/expenses', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion', 'contabilidad'), async (req, res) => {
  try {
    const rows = await all(`SELECT * FROM expenses ORDER BY fecha DESC, id DESC LIMIT 200`);
    res.json({ expenses: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/expenses', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion', 'contabilidad'), async (req, res) => {
  try {
    const fecha = String(req.body.fecha || getLimaNow().dateStr);
    const categoria = String(req.body.categoria || 'Otros');
    const descripcion = String(req.body.descripcion || '').trim();
    const monto = Number(req.body.monto || 0);
    const metodo = String(req.body.metodo || 'Efectivo');
    const comprobante = String(req.body.comprobante || '');
    if (!descripcion || monto <= 0) return res.status(400).json({ error: 'Descripción y monto válido obligatorios' });

    const ins = await run(
      `INSERT INTO expenses (fecha, categoria, descripcion, monto, metodo, comprobante, registrado_por, sede)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'Sede Dunas')`,
      [fecha, categoria, descripcion, monto, metodo, comprobante, req.miluchaUser.username]
    );
    res.status(201).json({ id: ins.lastID });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/commitments', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion', 'contabilidad'), async (req, res) => {
  try {
    const rows = await all(
      `SELECT c.*, s.code AS student_code, s.full_name AS student_name, s.apoderado, s.whatsapp_apoderado
       FROM payment_commitments c
       JOIN students s ON s.id = c.student_id
       ORDER BY c.fecha_compromiso ASC`
    );
    res.json({ commitments: rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/commitments', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion', 'contabilidad'), async (req, res) => {
  try {
    const studentId = Number(req.body.studentId);
    const fechaCompromiso = String(req.body.fechaCompromiso || '').trim();
    const montoPendiente = Number(req.body.montoPendiente || 0);
    const nota = String(req.body.nota || '').trim();
    if (!studentId || !fechaCompromiso) return res.status(400).json({ error: 'Alumno y fecha de compromiso obligatorios' });

    const ins = await run(
      `INSERT INTO payment_commitments (student_id, fecha_compromiso, monto_pendiente, nota, estado, registrado_por)
       VALUES (?, ?, ?, ?, 'PENDIENTE', ?)`,
      [studentId, fechaCompromiso, montoPendiente, nota, req.miluchaUser.username]
    );
    res.status(201).json({ id: ins.lastID });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/commitments/:id', miluchaAuth, enforcePilotActive, requireRoles('admin_dccorp', 'direccion', 'contabilidad'), async (req, res) => {
  try {
    await run(`UPDATE payment_commitments SET estado = ? WHERE id = ?`, [String(req.body.estado || 'CUMPLIDO'), Number(req.params.id)]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
