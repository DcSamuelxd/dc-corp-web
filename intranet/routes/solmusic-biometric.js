const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { db, getNextZkUserId } = require('../lib/db');
const { authMiddleware, staffOnly } = require('../lib/auth');

const router = express.Router();
const ENV_PATH = path.join(__dirname, '..', '.env');

function loadEnvToken(sede) {
  const key = sede === 'portada' ? 'ZK_TOKEN_PORTADA' : 'ZK_TOKEN_HUERTOS';
  if (process.env[key] && String(process.env[key]).trim()) {
    return String(process.env[key]).trim();
  }
  try {
    if (!fs.existsSync(ENV_PATH)) return '';
    const raw = fs.readFileSync(ENV_PATH, 'utf8');
    const lines = raw.split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const k = trimmed.slice(0, eq).trim();
      if (k === key) {
        let v = trimmed.slice(eq + 1).trim();
        if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
          v = v.slice(1, -1);
        }
        return v;
      }
    }
  } catch {}
  return '';
}

function sha256Buf(str) {
  return crypto.createHash('sha256').update(String(str || ''), 'utf8').digest();
}

function safeEqualString(a, b) {
  if (!a || !b) return false;
  return crypto.timingSafeEqual(sha256Buf(a), sha256Buf(b));
}

function safeEqualHash(plainToken, expectedHexHash) {
  if (!plainToken || !expectedHexHash) return false;
  const computed = crypto.createHash('sha256').update(String(plainToken), 'utf8').digest('hex');
  try {
    const ab = Buffer.from(computed, 'hex');
    const bb = Buffer.from(String(expectedHexHash).trim().toLowerCase(), 'hex');
    if (ab.length !== bb.length || ab.length === 0) return false;
    return crypto.timingSafeEqual(ab, bb);
  } catch {
    return false;
  }
}

function getLimaToday() {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function dbGet(sql, params) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row || null)));
  });
}

function dbAll(sql, params) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows || [])));
  });
}

function dbRun(sql, params) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function getNextZkUserIdAsync(sede) {
  return new Promise((resolve) => getNextZkUserId(sede, resolve));
}

// POST /api/solmusic/biometric/sync — Autenticado con X-Biometric-Token (sin cookies humanas)
router.post('/sync', async (req, res) => {
  try {
    const providedToken = String(req.headers['x-biometric-token'] || '').trim();
    if (!providedToken) {
      return res.status(401).json({ error: 'Header X-Biometric-Token requerido' });
    }

    const body = req.body || {};
    const serial = String(body.serial || '').trim();
    const rawSede = String(body.sede || '').trim().toLowerCase();
    const logs = Array.isArray(body.logs) ? body.logs : null;

    if (!serial || !['huertos', 'portada'].includes(rawSede) || !logs) {
      return res.status(400).json({ error: 'Payload inválido: se requiere serial, sede (huertos|portada) y logs[]' });
    }
    if (logs.length > 2000) {
      return res.status(400).json({ error: 'Máximo 2000 marcaciones por lote' });
    }

    const device = await dbGet(
      `SELECT id, serial_number, label, sede, token_hash, active
       FROM solmusic_biometric_devices
       WHERE serial_number = ? LIMIT 1`,
      [serial]
    );

    if (!device || Number(device.active) !== 1) {
      return res.status(401).json({ error: 'Dispositivo biométrico no autorizado o inactivo' });
    }

    const deviceSede = ['huertos', 'portada'].includes(String(device.sede || '').toLowerCase())
      ? String(device.sede).toLowerCase()
      : rawSede;

    const envToken = loadEnvToken(deviceSede);
    const hasHash = Boolean(device.token_hash && String(device.token_hash).trim());
    if (!envToken && !hasHash) {
      return res.status(503).json({ error: 'Token biométrico no configurado en el servidor para esta sede' });
    }

    const validEnv = envToken ? safeEqualString(providedToken, envToken) : false;
    const validHash = hasHash ? safeEqualHash(providedToken, device.token_hash) : false;
    if (!validEnv && !validHash) {
      return res.status(401).json({ error: 'Token biométrico inválido' });
    }

    const nowIso = new Date().toISOString();
    await dbRun(
      `UPDATE solmusic_biometric_devices SET last_seen_at = ? WHERE serial_number = ?`,
      [nowIso, serial]
    );

    let inserted = 0;
    let skipped = 0;

    for (const item of logs) {
      if (!item || typeof item !== 'object') {
        skipped++;
        continue;
      }
      const rawUid = item.user_id;
      const zkUid = parseInt(rawUid, 10);
      const punchedAt = String(item.punched_at || '').trim();
      const status = Number.isFinite(Number(item.status)) ? parseInt(item.status, 10) : 0;

      if (!Number.isFinite(zkUid) || zkUid <= 0 || !punchedAt || punchedAt.length < 10) {
        skipped++;
        continue;
      }

      // Resolver alumno: 1) por zk_user_id, 2) respaldo por coincidencia exacta con users.code
      let stu = await dbGet(
        `SELECT id FROM users
         WHERE role = 'student' AND COALESCE(sector, 'aurea') = 'solmusic' AND zk_user_id = ?
         LIMIT 1`,
        [zkUid]
      );
      if (!stu) {
        stu = await dbGet(
          `SELECT id FROM users
           WHERE role = 'student' AND COALESCE(sector, 'aurea') = 'solmusic' AND LOWER(TRIM(code)) = LOWER(TRIM(?))
           LIMIT 1`,
          [String(rawUid)]
        );
      }

      const studentId = stu ? stu.id : null;
      const result = await dbRun(
        `INSERT OR IGNORE INTO solmusic_biometric_logs (device_serial, sede, zk_user_id, student_id, punched_at, status)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [serial, deviceSede, zkUid, studentId, punchedAt, status]
      );
      if (result.changes > 0) inserted++;
      else skipped++;
    }

    return res.json({ inserted, skipped, server_time: nowIso });
  } catch (err) {
    console.error('Error en biometric/sync:', err);
    return res.status(500).json({ error: 'Error interno procesando marcaciones biométricas' });
  }
});

// GET /api/solmusic/biometric/devices — Estado de lectores (en línea < 2 min)
router.get('/devices', authMiddleware, staffOnly, async (req, res) => {
  try {
    const rows = await dbAll(
      `SELECT id, serial_number, label, sede, last_seen_at, active, created_at
       FROM solmusic_biometric_devices
       ORDER BY sede ASC, id ASC`,
      []
    );
    const now = Date.now();
    const devices = rows.map((d) => {
      const seenMs = d.last_seen_at ? Date.parse(d.last_seen_at) : NaN;
      const online = Number.isFinite(seenMs) && (now - seenMs) < 120000;
      return {
        id: d.id,
        serial_number: d.serial_number,
        label: d.label,
        sede: d.sede,
        last_seen_at: d.last_seen_at,
        active: Number(d.active) === 1,
        online
      };
    });
    return res.json({ devices, server_time: new Date().toISOString() });
  } catch (err) {
    console.error('Error en biometric/devices:', err);
    return res.status(500).json({ error: 'Error cargando lectores biométricos' });
  }
});

// GET /api/solmusic/biometric/arrivals?sede=todas|huertos|portada&date=YYYY-MM-DD
router.get('/arrivals', authMiddleware, staffOnly, async (req, res) => {
  try {
    const rawSede = String(req.query.sede || 'huertos').toLowerCase();
    const sede = ['todas', 'huertos', 'portada'].includes(rawSede) ? rawSede : 'huertos';
    const rawDate = String(req.query.date || '').trim();
    const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : getLimaToday();

    let sql = `
      SELECT l.id, l.device_serial, l.sede, l.zk_user_id, l.student_id, l.punched_at, l.status, l.created_at,
             u.full_name, u.code AS student_code, u.instrument
      FROM solmusic_biometric_logs l
      LEFT JOIN users u ON u.id = l.student_id
      WHERE substr(l.punched_at, 1, 10) = ?
    `;
    const params = [date];

    if (sede !== 'todas') {
      sql += ` AND l.sede = ?`;
      params.push(sede);
    }

    sql += ` ORDER BY l.punched_at DESC, l.id DESC`;

    const rows = await dbAll(sql, params);
    const arrivals = rows.map((r) => ({
      id: r.id,
      device_serial: r.device_serial,
      sede: r.sede,
      zk_user_id: r.zk_user_id,
      student_id: r.student_id,
      full_name: r.full_name || null,
      student_code: r.student_code || null,
      instrument: r.instrument || null,
      punched_at: r.punched_at,
      status: r.status,
      linked: Boolean(r.student_id)
    }));
    const unlinkedCount = arrivals.filter((a) => !a.linked).length;

    return res.json({ date, sede, arrivals, unlinked_count: unlinkedCount });
  } catch (err) {
    console.error('Error en biometric/arrivals:', err);
    return res.status(500).json({ error: 'Error cargando llegadas biométricas' });
  }
});

// PATCH /api/solmusic/biometric/students/:id/zk-id — Asignar/editar/autogenerar ID ZKTeco de un alumno
router.patch('/students/:id/zk-id', authMiddleware, staffOnly, async (req, res) => {
  try {
    const studentId = parseInt(req.params.id, 10);
    if (!Number.isFinite(studentId) || studentId <= 0) {
      return res.status(400).json({ error: 'ID de alumno inválido' });
    }

    const stu = await dbGet(
      `SELECT u.id, u.code, u.full_name, u.sector, u.sede, u.group_id, g.sede AS group_sede, g.sector AS group_sector, g.category AS group_category
       FROM users u
       LEFT JOIN groups g ON g.id = u.group_id
       WHERE u.id = ? AND u.role = 'student' LIMIT 1`,
      [studentId]
    );
    if (!stu) return res.status(404).json({ error: 'Alumno no encontrado' });

    const isSol = String(stu.sector || '').toLowerCase() === 'solmusic' ||
      String(stu.group_sector || '').toLowerCase() === 'solmusic' ||
      String(stu.group_category || '').toLowerCase() === 'sol music';
    if (!isSol && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Solo alumnos de Sol Music pueden tener ID biométrico' });
    }

    const body = req.body || {};
    let newZkId = null;

    if (body.auto === true) {
      const targetSede = ['portada', 'huertos'].includes(String(body.sede || '').toLowerCase())
        ? String(body.sede).toLowerCase()
        : (['portada', 'huertos'].includes(String(stu.sede || '').toLowerCase())
            ? String(stu.sede).toLowerCase()
            : (['portada', 'huertos'].includes(String(stu.group_sede || '').toLowerCase())
                ? String(stu.group_sede).toLowerCase()
                : 'huertos'));
      newZkId = await getNextZkUserIdAsync(targetSede);
    } else if (body.zk_user_id === null || body.zk_user_id === '' || body.zk_user_id === undefined) {
      newZkId = null;
    } else {
      const parsed = parseInt(body.zk_user_id, 10);
      if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 999999) {
        return res.status(400).json({ error: 'El ID ZKTeco debe ser un número entero positivo' });
      }
      newZkId = parsed;
    }

    if (newZkId !== null) {
      const dup = await dbGet(
        `SELECT id, full_name FROM users WHERE zk_user_id = ? AND id != ? LIMIT 1`,
        [newZkId, studentId]
      );
      if (dup) {
        return res.status(400).json({ error: `El ID ZKTeco ${newZkId} ya está asignado a ${dup.full_name}` });
      }
    }

    await dbRun(`UPDATE users SET zk_user_id = ? WHERE id = ?`, [newZkId, studentId]);

    if (newZkId !== null) {
      await dbRun(
        `UPDATE solmusic_biometric_logs SET student_id = ? WHERE zk_user_id = ? AND student_id IS NULL`,
        [studentId, newZkId]
      );
    }

    return res.json({ ok: true, id: studentId, zk_user_id: newZkId });
  } catch (err) {
    console.error('Error en biometric/students/:id/zk-id:', err);
    return res.status(500).json({ error: 'Error actualizando ID biométrico' });
  }
});

// POST /api/solmusic/biometric/students/auto-assign — Autogenerar IDs ZKTeco faltantes por sede
router.post('/students/auto-assign', authMiddleware, staffOnly, async (req, res) => {
  try {
    const missing = await dbAll(
      `SELECT u.id, u.full_name, u.sede, g.sede AS group_sede
       FROM users u
       LEFT JOIN groups g ON g.id = u.group_id
       WHERE u.role = 'student'
         AND COALESCE(u.sector, 'aurea') = 'solmusic'
         AND u.zk_user_id IS NULL
       ORDER BY u.full_name ASC, u.id ASC`,
      []
    );

    const assigned = [];
    for (const stu of missing) {
      const stuSede = ['portada', 'huertos'].includes(String(stu.sede || '').toLowerCase())
        ? String(stu.sede).toLowerCase()
        : (['portada', 'huertos'].includes(String(stu.group_sede || '').toLowerCase())
            ? String(stu.group_sede).toLowerCase()
            : 'huertos');
      const nextId = await getNextZkUserIdAsync(stuSede);
      await dbRun(`UPDATE users SET zk_user_id = ? WHERE id = ?`, [nextId, stu.id]);
      await dbRun(
        `UPDATE solmusic_biometric_logs SET student_id = ? WHERE zk_user_id = ? AND student_id IS NULL`,
        [stu.id, nextId]
      );
      assigned.push({ id: stu.id, full_name: stu.full_name, sede: stuSede, zk_user_id: nextId });
    }

    return res.json({ ok: true, assigned_count: assigned.length, assigned });
  } catch (err) {
    console.error('Error en biometric/students/auto-assign:', err);
    return res.status(500).json({ error: 'Error autogenerando IDs biométricos' });
  }
});

module.exports = router;
