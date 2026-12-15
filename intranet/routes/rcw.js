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

module.exports = router;
