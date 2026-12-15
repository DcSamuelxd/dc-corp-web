const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../lib/config');
const { RCW_DB_PATH, rcwRun, rcwGet, rcwAll } = require('../lib/rcw-db');

const router = express.Router();
const JWT_SECRET = config.JWT_SECRET || process.env.JWT_SECRET || 'rcw-apafa-668-7263-secret';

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
        return res.status(403).json({ error: 'Permisos insuficientes' });
      }
      return next();
    } catch (err) {
      return res.status(401).json({ error: 'Sesión inválida o expirada' });
    }
  };
}

// Públicos (para landing index.html y consulta rápida por DNI)
router.get('/public/convocatorias', async (req, res) => {
  try {
    const events = await rcwAll(
      "SELECT id, type, title, event_date, start_time, location, description, status FROM rcw_events WHERE status = 'abierto' ORDER BY event_date ASC LIMIT 6"
    );
    const comunicados = await rcwAll(
      'SELECT id, title, audience, body, event_date FROM rcw_comunicados WHERE published = 1 ORDER BY id DESC LIMIT 6'
    );
    res.json({ events, comunicados });
  } catch (err) {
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
    if (!socio) return res.status(404).json({ error: 'No se encontró un socio con ese DNI' });

    const hijos = await rcwAll('SELECT student_name, level, grade_section FROM rcw_hijos WHERE socio_id = ?', [socio.id]);
    const asistencias = await rcwAll(
      `SELECT a.status, a.mode, a.created_at, e.title, e.event_date
       FROM rcw_attendance a
       JOIN rcw_events e ON e.id = a.event_id
       WHERE a.socio_id = ?
       ORDER BY a.id DESC LIMIT 20`,
      [socio.id]
    );
    const deuda = await rcwGet(
      "SELECT COALESCE(SUM(amount - paid_amount), 0) AS saldo FROM rcw_cuotas_multas WHERE socio_id = ? AND status IN ('pendiente', 'parcial')",
      [socio.id]
    );

    res.json({
      socio,
      hijos,
      asistencias,
      saldoPendiente: deuda ? deuda.saldo : 0
    });
  } catch (err) {
    res.status(500).json({ error: 'Error en consulta por DNI' });
  }
});

// Login JWT
router.post('/auth/login', async (req, res) => {
  try {
    const username = String(req.body.username || '').trim().toLowerCase();
    const password = String(req.body.password || '').trim();
    if (!username || !password) {
      return res.status(400).json({ error: 'Usuario y contraseña requeridos' });
    }

    const user = await rcwGet('SELECT * FROM rcw_users WHERE username = ? AND status = ?', [username, 'Activo']);
    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role, fullName: user.full_name },
      JWT_SECRET,
      { expiresIn: '12h' }
    );

    await rcwRun(
      'INSERT INTO rcw_audit_logs (action, entity, entity_id, details, user_name) VALUES (?, ?, ?, ?, ?)',
      ['LOGIN', 'user', String(user.id), 'Inicio de sesión', user.username]
    );

    res.json({
      token,
      user: { id: user.id, username: user.username, role: user.role, fullName: user.full_name }
    });
  } catch (err) {
    res.status(500).json({ error: 'Error al iniciar sesión' });
  }
});

// KPIs para APAFA y Admin
router.get(
  '/kpis',
  requireRcwAuth(['admin_soporte', 'presidente', 'tesorero', 'vocal_puerta', 'apafa']),
  async (req, res) => {
    try {
      const totalSocios = await rcwGet('SELECT COUNT(*) AS total FROM rcw_socios');
      const porNivel = await rcwAll('SELECT level, COUNT(*) AS total FROM rcw_hijos GROUP BY level');
      const eventosAbiertos = await rcwGet("SELECT COUNT(*) AS total FROM rcw_events WHERE status = 'abierto'");
      const eventosCerrados = await rcwGet("SELECT COUNT(*) AS total FROM rcw_events WHERE status = 'cerrado'");
      const asistenciasPorEstado = await rcwAll('SELECT status, COUNT(*) AS total FROM rcw_attendance GROUP BY status');
      const finanzas = await rcwGet(
        "SELECT COALESCE(SUM(paid_amount), 0) AS recaudado, COALESCE(SUM(CASE WHEN status IN ('pendiente','parcial') THEN amount - paid_amount ELSE 0 END), 0) AS pendiente FROM rcw_cuotas_multas"
      );
      const stickers = await rcwAll('SELECT status, COUNT(*) AS total FROM rcw_sticker_history GROUP BY status');

      res.json({
        totalSocios: totalSocios ? totalSocios.total : 0,
        porNivel,
        eventos: {
          abiertos: eventosAbiertos ? eventosAbiertos.total : 0,
          cerrados: eventosCerrados ? eventosCerrados.total : 0
        },
        asistenciasPorEstado,
        finanzas: finanzas || { recaudado: 0, pendiente: 0 },
        stickers
      });
    } catch (err) {
      res.status(500).json({ error: 'Error al calcular KPIs' });
    }
  }
);

// Auditoría
router.get('/audit', requireRcwAuth(['admin_soporte', 'presidente']), async (req, res) => {
  try {
    const logs = await rcwAll('SELECT * FROM rcw_audit_logs ORDER BY id DESC LIMIT 100');
    res.json({ logs });
  } catch (err) {
    res.status(500).json({ error: 'Error al cargar auditoría' });
  }
});

// Backup manual de rcw_apafa.db
router.get('/backup', requireRcwAuth(['admin_soporte']), (req, res) => {
  res.download(RCW_DB_PATH, 'rcw_apafa_backup.db');
});

// ==================== SOCIOS, HIJOS E IMPORTACIÓN ====================
router.get('/socios', requireRcwAuth(['admin_soporte', 'presidente', 'tesorero', 'vocal_puerta', 'apafa']), async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const level = String(req.query.level || '').trim();
    const socios = await rcwAll('SELECT * FROM rcw_socios ORDER BY id DESC LIMIT 300');
    const hijos = await rcwAll('SELECT * FROM rcw_hijos');
    const deudas = await rcwAll(
      "SELECT socio_id, COALESCE(SUM(amount - paid_amount), 0) AS saldo FROM rcw_cuotas_multas WHERE status IN ('pendiente','parcial') GROUP BY socio_id"
    );

    const hijosMap = new Map();
    for (const h of hijos) {
      if (!hijosMap.has(h.socio_id)) hijosMap.set(h.socio_id, []);
      hijosMap.get(h.socio_id).push(h);
    }
    const deudaMap = new Map(deudas.map((d) => [d.socio_id, d.saldo]));

    let list = socios.map((s) => ({
      ...s,
      hijos: hijosMap.get(s.id) || [],
      saldoPendiente: deudaMap.get(s.id) || 0
    }));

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
    res.json({ socios: list });
  } catch (err) {
    res.status(500).json({ error: 'Error al listar socios' });
  }
});

router.post('/socios', requireRcwAuth(['admin_soporte', 'presidente', 'apafa']), async (req, res) => {
  try {
    const { dni, parent_name, phone, barcode, hijos } = req.body;
    if (!dni || !parent_name) return res.status(400).json({ error: 'DNI y nombre de apoderado requeridos' });

    const countRow = await rcwGet('SELECT COUNT(*) AS total FROM rcw_socios');
    const nextNum = (countRow ? countRow.total : 0) + 1;
    const code = req.body.code || ('SOC-' + String(nextNum).padStart(4, '0'));
    const finalBarcode = barcode || ('6687263' + String(nextNum).padStart(4, '0'));

    const ins = await rcwRun(
      'INSERT INTO rcw_socios (code, dni, parent_name, phone, barcode) VALUES (?, ?, ?, ?, ?)',
      [code, String(dni).trim(), parent_name.trim(), phone || '', finalBarcode]
    );

    if (Array.isArray(hijos)) {
      for (const h of hijos) {
        if (h && h.student_name) {
          await rcwRun(
            'INSERT INTO rcw_hijos (socio_id, student_name, level, grade_section) VALUES (?, ?, ?, ?)',
            [ins.lastID, h.student_name.trim(), h.level || 'Primaria 7263', h.grade_section || '']
          );
        }
      }
    }

    await rcwRun(
      'INSERT INTO rcw_sticker_history (socio_id, barcode, status, reason, changed_by) VALUES (?, ?, ?, ?, ?)',
      [ins.lastID, finalBarcode, 'activo', 'Asignación inicial', req.rcwUser.username]
    );
    await rcwRun(
      'INSERT INTO rcw_audit_logs (action, entity, entity_id, details, user_name) VALUES (?, ?, ?, ?, ?)',
      ['CREATE', 'socio', String(ins.lastID), 'Socio ' + code + ' creado', req.rcwUser.username]
    );

    res.status(201).json({ id: ins.lastID, code, barcode: finalBarcode });
  } catch (err) {
    res.status(400).json({ error: err.message || 'No se pudo crear el socio (DNI o sticker duplicado)' });
  }
});

router.put('/socios/:id', requireRcwAuth(['admin_soporte', 'presidente', 'apafa']), async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { parent_name, phone, status, hijos } = req.body;
    await rcwRun(
      'UPDATE rcw_socios SET parent_name = COALESCE(?, parent_name), phone = COALESCE(?, phone), status = COALESCE(?, status) WHERE id = ?',
      [parent_name, phone, status, id]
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
    await rcwRun(
      'INSERT INTO rcw_audit_logs (action, entity, entity_id, details, user_name) VALUES (?, ?, ?, ?, ?)',
      ['UPDATE', 'socio', String(id), 'Datos de socio/hijos actualizados', req.rcwUser.username]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: 'Error al actualizar socio' });
  }
});

router.post('/socios/import', requireRcwAuth(['admin_soporte', 'presidente', 'apafa']), async (req, res) => {
  try {
    const rows = Array.isArray(req.body.rows) ? req.body.rows : [];
    let created = 0;
    let updated = 0;
    let skipped = 0;

    for (const r of rows) {
      const dni = String(r.dni || '').trim();
      const parentName = String(r.parent_name || r.apoderado || '').trim();
      if (!dni || !parentName) { skipped++; continue; }

      const existing = await rcwGet('SELECT id FROM rcw_socios WHERE dni = ?', [dni]);
      if (existing) {
        await rcwRun('UPDATE rcw_socios SET parent_name = ?, phone = COALESCE(?, phone) WHERE id = ?', [parentName, r.phone || '', existing.id]);
        if (r.student_name) {
          await rcwRun(
            'INSERT INTO rcw_hijos (socio_id, student_name, level, grade_section) VALUES (?, ?, ?, ?)',
            [existing.id, String(r.student_name).trim(), r.level || 'Primaria 7263', r.grade_section || '']
          );
        }
        updated++;
      } else {
        const countRow = await rcwGet('SELECT COUNT(*) AS total FROM rcw_socios');
        const nextNum = (countRow ? countRow.total : 0) + 1;
        const code = 'SOC-' + String(nextNum).padStart(4, '0');
        const barcode = r.barcode || ('6687263' + String(nextNum).padStart(4, '0'));
        const ins = await rcwRun(
          'INSERT INTO rcw_socios (code, dni, parent_name, phone, barcode) VALUES (?, ?, ?, ?, ?)',
          [code, dni, parentName, r.phone || '', barcode]
        );
        if (r.student_name) {
          await rcwRun(
            'INSERT INTO rcw_hijos (socio_id, student_name, level, grade_section) VALUES (?, ?, ?, ?)',
            [ins.lastID, String(r.student_name).trim(), r.level || 'Primaria 7263', r.grade_section || '']
          );
        }
        await rcwRun(
          'INSERT INTO rcw_sticker_history (socio_id, barcode, status, reason, changed_by) VALUES (?, ?, ?, ?, ?)',
          [ins.lastID, barcode, 'activo', 'Importación masiva', req.rcwUser.username]
        );
        created++;
      }
    }

    await rcwRun(
      'INSERT INTO rcw_audit_logs (action, entity, entity_id, details, user_name) VALUES (?, ?, ?, ?, ?)',
      ['IMPORT', 'socios', '', `Creados: ${created}, Actualizados: ${updated}, Omitidos: ${skipped}`, req.rcwUser.username]
    );
    res.json({ created, updated, skipped });
  } catch (err) {
    res.status(500).json({ error: 'Error en importación masiva' });
  }
});

// ==================== STICKERS E HISTORIAL ====================
router.post('/socios/:id/reassign-sticker', requireRcwAuth(['admin_soporte', 'presidente', 'apafa']), async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const newBarcode = String(req.body.newBarcode || '').trim();
    const reason = String(req.body.reason || 'Reasignación por pérdida o deterioro').trim();
    if (!newBarcode) return res.status(400).json({ error: 'Nuevo código de sticker requerido' });

    const inUse = await rcwGet('SELECT id FROM rcw_socios WHERE barcode = ? AND id != ?', [newBarcode, id]);
    if (inUse) return res.status(409).json({ error: 'Ese código de sticker ya pertenece a otro socio' });

    const blocked = await rcwGet("SELECT id FROM rcw_sticker_history WHERE barcode = ? AND status = 'anulado'", [newBarcode]);
    if (blocked) return res.status(409).json({ error: 'Ese código de sticker fue anulado anteriormente' });

    await rcwRun("UPDATE rcw_sticker_history SET status = 'anulado', reason = ? WHERE socio_id = ? AND status = 'activo'", [reason, id]);
    await rcwRun('UPDATE rcw_socios SET barcode = ? WHERE id = ?', [newBarcode, id]);
    await rcwRun(
      'INSERT INTO rcw_sticker_history (socio_id, barcode, status, reason, changed_by) VALUES (?, ?, ?, ?, ?)',
      [id, newBarcode, 'activo', reason, req.rcwUser.username]
    );
    await rcwRun(
      'INSERT INTO rcw_audit_logs (action, entity, entity_id, details, user_name) VALUES (?, ?, ?, ?, ?)',
      ['REASSIGN_STICKER', 'socio', String(id), `Nuevo sticker ${newBarcode} (${reason})`, req.rcwUser.username]
    );
    res.json({ ok: true, barcode: newBarcode });
  } catch (err) {
    res.status(500).json({ error: 'Error al reasignar sticker' });
  }
});

router.get('/socios/:id/stickers', requireRcwAuth(['admin_soporte', 'presidente', 'apafa']), async (req, res) => {
  try {
    const history = await rcwAll('SELECT * FROM rcw_sticker_history WHERE socio_id = ? ORDER BY id DESC', [parseInt(req.params.id, 10)]);
    res.json({ history });
  } catch (err) {
    res.status(500).json({ error: 'Error al cargar historial de stickers' });
  }
});

// ==================== EVENTOS, ASISTENCIA Y CIERRE ====================
router.get('/events', requireRcwAuth(['admin_soporte', 'presidente', 'tesorero', 'vocal_puerta', 'apafa', 'padres_familia']), async (req, res) => {
  try {
    const events = await rcwAll('SELECT * FROM rcw_events ORDER BY id DESC');
    res.json({ events });
  } catch (err) {
    res.status(500).json({ error: 'Error al listar eventos' });
  }
});

router.post('/events', requireRcwAuth(['admin_soporte', 'presidente', 'apafa']), async (req, res) => {
  try {
    const { type, title, event_date, start_time, tolerance_min, location, description, fine_amount } = req.body;
    if (!title || !event_date) return res.status(400).json({ error: 'Título y fecha requeridos' });
    const ins = await rcwRun(
      `INSERT INTO rcw_events (type, title, event_date, start_time, tolerance_min, location, description, status, fine_amount)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'abierto', ?)`,
      [type || 'Asamblea APAFA', title.trim(), event_date, start_time || '08:00', parseInt(tolerance_min || 15, 10), location || 'Local institucional', description || '', parseFloat(fine_amount || 20)]
    );
    res.status(201).json({ id: ins.lastID });
  } catch (err) {
    res.status(500).json({ error: 'Error al crear evento' });
  }
});

router.get('/events/:id/attendance', requireRcwAuth(['admin_soporte', 'presidente', 'tesorero', 'vocal_puerta', 'apafa']), async (req, res) => {
  try {
    const rows = await rcwAll(
      `SELECT a.*, s.code, s.dni, s.parent_name, s.barcode
       FROM rcw_attendance a
       JOIN rcw_socios s ON s.id = a.socio_id
       WHERE a.event_id = ?
       ORDER BY a.id DESC`,
      [parseInt(req.params.id, 10)]
    );
    res.json({ attendance: rows });
  } catch (err) {
    res.status(500).json({ error: 'Error al listar asistencia' });
  }
});

router.post('/events/:id/attendance', requireRcwAuth(['admin_soporte', 'presidente', 'vocal_puerta', 'apafa']), async (req, res) => {
  try {
    const eventId = parseInt(req.params.id, 10);
    const code = String(req.body.code || '').trim();
    const mode = String(req.body.mode || 'entrada').trim();
    if (!code) return res.status(400).json({ error: 'Código requerido' });

    const ev = await rcwGet('SELECT * FROM rcw_events WHERE id = ?', [eventId]);
    if (!ev) return res.status(404).json({ error: 'Evento no encontrado' });
    if (ev.status === 'cerrado') return res.status(409).json({ error: 'El evento ya está cerrado' });

    const anulado = await rcwGet("SELECT * FROM rcw_sticker_history WHERE barcode = ? AND status = 'anulado'", [code]);
    if (anulado) {
      return res.status(409).json({ error: 'STICKER ANULADO: este código fue dado de baja por pérdida o deterioro.' });
    }

    const socio = await rcwGet('SELECT * FROM rcw_socios WHERE barcode = ? OR code = ? OR dni = ?', [code, code.toUpperCase(), code]);
    if (!socio) return res.status(404).json({ error: 'Socio no encontrado con ese código' });

    const dup = await rcwGet('SELECT id FROM rcw_attendance WHERE event_id = ? AND socio_id = ? AND mode = ?', [eventId, socio.id, mode]);
    if (dup) return res.status(409).json({ error: 'Asistencia ya registrada para este socio', socio });

    let attStatus = 'puntual';
    if (ev.start_time) {
      const now = new Date();
      const parts = ev.start_time.split(':');
      const limit = new Date();
      limit.setHours(parseInt(parts[0] || '8', 10), parseInt(parts[1] || '0', 10) + (ev.tolerance_min || 15), 0, 0);
      if (now > limit) attStatus = 'tardanza';
    }

    const ins = await rcwRun(
      'INSERT INTO rcw_attendance (event_id, socio_id, mode, status, marked_by) VALUES (?, ?, ?, ?, ?)',
      [eventId, socio.id, mode, attStatus, req.rcwUser.username]
    );
    const hijos = await rcwAll('SELECT student_name, level, grade_section FROM rcw_hijos WHERE socio_id = ?', [socio.id]);
    res.status(201).json({ id: ins.lastID, status: attStatus, socio: { ...socio, hijos } });
  } catch (err) {
    res.status(500).json({ error: 'Error al registrar asistencia' });
  }
});

router.post('/events/:id/justify', requireRcwAuth(['admin_soporte', 'presidente', 'apafa']), async (req, res) => {
  try {
    const eventId = parseInt(req.params.id, 10);
    const { socio_id, reason } = req.body;
    if (!socio_id || !reason) return res.status(400).json({ error: 'Socio y motivo requeridos' });

    const existing = await rcwGet('SELECT id FROM rcw_attendance WHERE event_id = ? AND socio_id = ?', [eventId, socio_id]);
    if (existing) {
      await rcwRun("UPDATE rcw_attendance SET status = 'justificado', justification = ? WHERE id = ?", [reason.trim(), existing.id]);
    } else {
      await rcwRun(
        "INSERT INTO rcw_attendance (event_id, socio_id, mode, status, justification, marked_by) VALUES (?, ?, 'justificado', 'justificado', ?, ?)",
        [eventId, socio_id, reason.trim(), req.rcwUser.username]
      );
    }
    await rcwRun("UPDATE rcw_cuotas_multas SET status = 'exonerado', updated_at = datetime('now') WHERE event_id = ? AND socio_id = ? AND type = 'multa'", [eventId, socio_id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Error al justificar falta' });
  }
});

router.post('/events/:id/close', requireRcwAuth(['admin_soporte', 'presidente', 'apafa']), async (req, res) => {
  try {
    const eventId = parseInt(req.params.id, 10);
    const ev = await rcwGet('SELECT * FROM rcw_events WHERE id = ?', [eventId]);
    if (!ev) return res.status(404).json({ error: 'Evento no encontrado' });

    const socios = await rcwAll("SELECT id FROM rcw_socios WHERE status = 'Habilitado'");
    const presentes = await rcwAll('SELECT DISTINCT socio_id FROM rcw_attendance WHERE event_id = ?', [eventId]);
    const presenteSet = new Set(presentes.map((p) => p.socio_id));

    let faltos = 0;
    for (const s of socios) {
      if (!presenteSet.has(s.id)) {
        faltos++;
        await rcwRun(
          "INSERT INTO rcw_attendance (event_id, socio_id, mode, status, marked_by) VALUES (?, ?, 'cierre', 'falta', ?)",
          [eventId, s.id, req.rcwUser.username]
        );
        if (ev.fine_amount > 0) {
          await rcwRun(
            "INSERT INTO rcw_cuotas_multas (socio_id, concept, type, amount, paid_amount, status, event_id) VALUES (?, ?, 'multa', ?, 0, 'pendiente', ?)",
            [s.id, 'Multa por inasistencia: ' + ev.title, ev.fine_amount, eventId]
          );
        }
      }
    }

    await rcwRun("UPDATE rcw_events SET status = 'cerrado' WHERE id = ?", [eventId]);
    await rcwRun(
      'INSERT INTO rcw_audit_logs (action, entity, entity_id, details, user_name) VALUES (?, ?, ?, ?, ?)',
      ['CLOSE_EVENT', 'event', String(eventId), `Evento cerrado. Asistentes: ${presentes.length}, Faltos: ${faltos}`, req.rcwUser.username]
    );
    res.json({ ok: true, asistentes: presentes.length, faltos, total: socios.length });
  } catch (err) {
    res.status(500).json({ error: 'Error al cerrar evento' });
  }
});

// ==================== CUOTAS Y MULTAS ====================
router.get('/cuotas', requireRcwAuth(['admin_soporte', 'presidente', 'tesorero', 'apafa']), async (req, res) => {
  try {
    const rows = await rcwAll(
      `SELECT c.*, s.code, s.dni, s.parent_name
       FROM rcw_cuotas_multas c
       JOIN rcw_socios s ON s.id = c.socio_id
       ORDER BY c.id DESC LIMIT 200`
    );
    res.json({ cuotas: rows });
  } catch (err) {
    res.status(500).json({ error: 'Error al listar cuotas y multas' });
  }
});

router.post('/cuotas', requireRcwAuth(['admin_soporte', 'presidente', 'tesorero', 'apafa']), async (req, res) => {
  try {
    const { socio_id, concept, type, amount } = req.body;
    if (!socio_id || !concept || !amount) return res.status(400).json({ error: 'Datos incompletos' });
    const ins = await rcwRun(
      "INSERT INTO rcw_cuotas_multas (socio_id, concept, type, amount, paid_amount, status) VALUES (?, ?, ?, ?, 0, 'pendiente')",
      [socio_id, concept.trim(), type || 'cuota', parseFloat(amount)]
    );
    res.status(201).json({ id: ins.lastID });
  } catch (err) {
    res.status(500).json({ error: 'Error al registrar cuota/multa' });
  }
});

router.post('/cuotas/:id/pay', requireRcwAuth(['admin_soporte', 'presidente', 'tesorero', 'apafa']), async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const payAmount = parseFloat(req.body.amount || 0);
    const row = await rcwGet('SELECT * FROM rcw_cuotas_multas WHERE id = ?', [id]);
    if (!row) return res.status(404).json({ error: 'Registro no encontrado' });

    const newPaid = Math.min(row.amount, (row.paid_amount || 0) + payAmount);
    const newStatus = newPaid >= row.amount ? 'pagado' : 'parcial';
    await rcwRun("UPDATE rcw_cuotas_multas SET paid_amount = ?, status = ?, updated_at = datetime('now') WHERE id = ?", [newPaid, newStatus, id]);
    res.json({ ok: true, paid_amount: newPaid, status: newStatus });
  } catch (err) {
    res.status(500).json({ error: 'Error al registrar pago' });
  }
});

// ==================== COMUNICADOS ====================
router.get('/comunicados', requireRcwAuth(['admin_soporte', 'presidente', 'tesorero', 'vocal_puerta', 'apafa', 'padres_familia']), async (req, res) => {
  try {
    const comunicados = await rcwAll('SELECT * FROM rcw_comunicados ORDER BY id DESC');
    res.json({ comunicados });
  } catch (err) {
    res.status(500).json({ error: 'Error al listar comunicados' });
  }
});

router.post('/comunicados', requireRcwAuth(['admin_soporte', 'presidente', 'apafa']), async (req, res) => {
  try {
    const { title, audience, body } = req.body;
    if (!title || !body) return res.status(400).json({ error: 'Título y detalle requeridos' });
    const ins = await rcwRun(
      'INSERT INTO rcw_comunicados (title, audience, body, event_date, published, created_by) VALUES (?, ?, ?, ?, 1, ?)',
      [title.trim(), audience || 'Todos', body.trim(), new Date().toISOString().slice(0, 10), req.rcwUser.username]
    );
    res.status(201).json({ id: ins.lastID });
  } catch (err) {
    res.status(500).json({ error: 'Error al publicar comunicado' });
  }
});

module.exports = router;
