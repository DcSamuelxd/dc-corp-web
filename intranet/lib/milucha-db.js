const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const path = require('path');
const { dataDir } = require('./config');

const MILUCHA_DB_PATH = path.join(dataDir, 'milucha_dunas.sqlite');
const PILOT_EXPIRES_AT = '2026-12-31 23:59:59';

const db = new sqlite3.Database(MILUCHA_DB_PATH);

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) return reject(err);
      resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) return reject(err);
      resolve(row || null);
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows || []);
    });
  });
}

/**
 * Returns current date/time in America/Lima (UTC-5, no DST).
 */
function getLimaNow() {
  const nowUtc = Date.now();
  const limaMs = nowUtc - 5 * 60 * 60 * 1000;
  const d = new Date(limaMs);
  const pad = (n) => String(n).padStart(2, '0');
  const year = d.getUTCFullYear();
  const month = pad(d.getUTCMonth() + 1);
  const day = pad(d.getUTCDate());
  const hours = pad(d.getUTCHours());
  const mins = pad(d.getUTCMinutes());
  const secs = pad(d.getUTCSeconds());
  return {
    dateStr: `${year}-${month}-${day}`,
    timeStr: `${hours}:${mins}`,
    fullStr: `${year}-${month}-${day} ${hours}:${mins}:${secs}`,
    iso: `${year}-${month}-${day}T${hours}:${mins}:${secs}-05:00`,
    timestamp: limaMs
  };
}

async function getPilotStatus() {
  const expRow = await get(`SELECT value FROM settings WHERE key = 'pilot_expires_at'`).catch(() => null);
  const licRow = await get(`SELECT value FROM settings WHERE key = 'license_active'`).catch(() => null);
  const expiresAt = (expRow && expRow.value) || PILOT_EXPIRES_AT;
  const licenseActive = licRow ? licRow.value === '1' : false;

  const lima = getLimaNow();
  // Compare YYYY-MM-DD HH:MM:SS lexicographically in Lima time
  const isPastDeadline = lima.fullStr > expiresAt;
  const isExpired = isPastDeadline && !licenseActive;
  const isWarningWindow = !licenseActive && lima.dateStr >= '2026-12-26' && lima.dateStr <= '2026-12-31';

  const expDateMs = Date.parse(expiresAt.replace(' ', 'T') + '-05:00');
  const nowMs = Date.now();
  const daysRemaining = Math.max(0, Math.ceil((expDateMs - nowMs) / (1000 * 60 * 60 * 24)));

  return {
    expiresAt,
    licenseActive,
    isExpired,
    isWarningWindow,
    daysRemaining,
    limaDate: lima.dateStr,
    limaTime: lima.timeStr
  };
}

let initPromise = null;

function initMiluchaDb() {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    await run(`PRAGMA journal_mode = WAL`);
    await run(`PRAGMA synchronous = NORMAL`);
    await run(`PRAGMA busy_timeout = 5000`);
    await run(`PRAGMA foreign_keys = ON`);

    await run(`CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )`);

    await run(`CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      sede TEXT NOT NULL DEFAULT 'Sede Dunas',
      phone TEXT DEFAULT '',
      student_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    await run(`CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      dni TEXT NOT NULL,
      full_name TEXT NOT NULL,
      sede TEXT NOT NULL DEFAULT 'Sede Dunas',
      ciclo TEXT NOT NULL DEFAULT 'Anual San Marcos',
      aula TEXT NOT NULL DEFAULT 'Aula 301',
      turno TEXT NOT NULL DEFAULT 'Mañana',
      apoderado TEXT DEFAULT '',
      whatsapp_apoderado TEXT DEFAULT '',
      mensualidad REAL NOT NULL DEFAULT 240,
      beca_pct REAL NOT NULL DEFAULT 0,
      estado_pago TEXT NOT NULL DEFAULT 'Al día',
      active INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    await run(`CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      codigo TEXT NOT NULL,
      sede TEXT NOT NULL DEFAULT 'Sede Dunas',
      fecha TEXT NOT NULL,
      hora TEXT NOT NULL,
      estado TEXT NOT NULL,
      metodo TEXT NOT NULL DEFAULT 'USB_HID',
      registrado_por TEXT DEFAULT '',
      wa_notified INTEGER NOT NULL DEFAULT 0,
      wa_status TEXT NOT NULL DEFAULT 'Pendiente',
      client_uid TEXT UNIQUE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    await run(`CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      receipt_no TEXT UNIQUE NOT NULL,
      monto REAL NOT NULL,
      metodo TEXT NOT NULL,
      concepto TEXT NOT NULL DEFAULT 'Mensualidad',
      periodo TEXT DEFAULT '',
      referencia TEXT DEFAULT '',
      estado TEXT NOT NULL DEFAULT 'VALIDADO',
      reported_by TEXT DEFAULT '',
      validated_by TEXT DEFAULT '',
      fecha TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    await run(`CREATE TABLE IF NOT EXISTS simulacros (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      numero INTEGER NOT NULL,
      titulo TEXT NOT NULL,
      fecha TEXT NOT NULL,
      puntaje REAL NOT NULL,
      puesto INTEGER DEFAULT 0,
      buenas INTEGER DEFAULT 0,
      malas INTEGER DEFAULT 0,
      blanco INTEGER DEFAULT 0,
      aciertos_curso_json TEXT DEFAULT '{}',
      registrado_por TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    await run(`CREATE TABLE IF NOT EXISTS communications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      titulo TEXT NOT NULL,
      mensaje TEXT NOT NULL,
      destino TEXT NOT NULL DEFAULT 'Todos',
      canal TEXT NOT NULL DEFAULT 'Intranet + WhatsApp',
      sede TEXT NOT NULL DEFAULT 'Sede Dunas',
      autor TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    await run(`CREATE TABLE IF NOT EXISTS materials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      curso TEXT NOT NULL,
      titulo TEXT NOT NULL,
      ciclo TEXT NOT NULL DEFAULT 'Anual San Marcos',
      tipo TEXT NOT NULL DEFAULT 'Boletín PDF',
      url_o_archivo TEXT NOT NULL,
      autor TEXT NOT NULL,
      sede TEXT NOT NULL DEFAULT 'Sede Dunas',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    await run(`CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      channel TEXT NOT NULL DEFAULT 'general',
      sender_id INTEGER,
      sender_name TEXT NOT NULL,
      sender_role TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    await run(`CREATE TABLE IF NOT EXISTS justifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      fecha_falta TEXT NOT NULL,
      motivo TEXT NOT NULL,
      evidencia TEXT DEFAULT '',
      estado TEXT NOT NULL DEFAULT 'PENDIENTE',
      respuesta TEXT DEFAULT '',
      revisado_por TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Seed settings idempotently
    const defaultSettings = [
      ['pilot_expires_at', PILOT_EXPIRES_AT],
      ['license_active', '0'],
      ['sede_name', 'Sede Dunas'],
      ['sede_district', 'Manchay, Pachacámac'],
      ['late_cutoff', '07:50']
    ];
    for (const [k, v] of defaultSettings) {
      await run(`INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)`, [k, v]);
    }

    // Seed initial student ML-DUNAS-001
    await run(
      `INSERT OR IGNORE INTO students (code, dni, full_name, sede, ciclo, aula, turno, apoderado, whatsapp_apoderado, mensualidad, beca_pct, estado_pago)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ['ML-DUNAS-001', '74906789', 'Vásquez León, Daniela', 'Sede Dunas', 'Anual San Marcos', 'Aula 301', 'Mañana', 'Carmen León', '921876543', 240, 0, 'Al día']
    );

    const demoStudent = await get(`SELECT id FROM students WHERE code = 'ML-DUNAS-001'`);
    const demoStudentId = demoStudent ? demoStudent.id : null;

    if (demoStudentId) {
      const simCount = await get(`SELECT COUNT(*) AS cnt FROM simulacros WHERE student_id = ?`, [demoStudentId]);
      if (!simCount || simCount.cnt === 0) {
        await run(
          `INSERT INTO simulacros (student_id, numero, titulo, fecha, puntaje, puesto, buenas, malas, blanco, aciertos_curso_json, registrado_por)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [demoStudentId, 1, 'Simulacro Diagnóstico Sede Dunas', '2026-12-09', 1325.5, 4, 68, 18, 14, JSON.stringify({ RM: 16, RV: 15, Algebra: 12, Fisica: 13, Quimica: 12 }), 'direccion.dunas']
        );
      }

      const payCount = await get(`SELECT COUNT(*) AS cnt FROM payments WHERE student_id = ?`, [demoStudentId]);
      if (!payCount || payCount.cnt === 0) {
        await run(
          `INSERT OR IGNORE INTO payments (student_id, receipt_no, monto, metodo, concepto, periodo, referencia, estado, reported_by, validated_by, fecha)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [demoStudentId, 'BOL-DUN-20261209-0001', 240, 'Yape', 'Mensualidad Diciembre 2026', '2026-12', 'YP-921876', 'VALIDADO', 'caja.dunas', 'caja.dunas', '2026-12-09']
        );
      }
    }

    // Seed 6 base accounts idempotently
    const seedUsers = [
      ['admin@dccorp.lat', 'Soporte DC Corp', 'DcCorp#2026', 'admin_dccorp', '992507489', null],
      ['direccion.dunas', 'Dirección Sede Dunas', 'MiluchaDir#2026', 'direccion', '', null],
      ['caja.dunas', 'Contabilidad / Caja Dunas', 'MiluchaCaja#2026', 'contabilidad', '', null],
      ['coord.dunas', 'Coordinadora Puerta Dunas', 'MiluchaCoord#2026', 'coordinadora', '', null],
      ['docente.dunas', 'Docente Sede Dunas', 'MiluchaDoc#2026', 'profesor', '', null],
      ['ML-DUNAS-001', 'Vásquez León, Daniela', '74906789', 'alumno', '921876543', demoStudentId]
    ];

    for (const [username, fullName, plainPass, role, phone, studentId] of seedUsers) {
      const existing = await get(`SELECT id FROM users WHERE username = ?`, [username]);
      if (!existing) {
        const hash = bcrypt.hashSync(plainPass, 10);
        await run(
          `INSERT INTO users (username, full_name, password_hash, role, active, sede, phone, student_id)
           VALUES (?, ?, ?, ?, 1, 'Sede Dunas', ?, ?)`,
          [username, fullName, hash, role, phone, studentId]
        );
      }
    }
  })();

  return initPromise;
}

module.exports = {
  db,
  run,
  get,
  all,
  initMiluchaDb,
  getLimaNow,
  getPilotStatus,
  PILOT_EXPIRES_AT,
  MILUCHA_DB_PATH
};
