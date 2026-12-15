const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');

const DATA_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const RCW_DB_PATH = path.join(DATA_DIR, 'rcw_apafa.db');
const db = new sqlite3.Database(RCW_DB_PATH);

function rcwRun(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ lastID: this.lastID, changes: this.changes });
    });
  });
}

function rcwGet(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function rcwAll(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

async function initRcwDb() {
  await rcwRun(`CREATE TABLE IF NOT EXISTS rcw_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Activo',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);

  await rcwRun(`CREATE TABLE IF NOT EXISTS rcw_socios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    dni TEXT UNIQUE NOT NULL,
    parent_name TEXT NOT NULL,
    phone TEXT DEFAULT '',
    barcode TEXT UNIQUE,
    status TEXT NOT NULL DEFAULT 'Habilitado',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);

  await rcwRun(`CREATE TABLE IF NOT EXISTS rcw_hijos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    socio_id INTEGER NOT NULL,
    student_name TEXT NOT NULL,
    level TEXT NOT NULL,
    grade_section TEXT NOT NULL DEFAULT '',
    FOREIGN KEY (socio_id) REFERENCES rcw_socios(id) ON DELETE CASCADE
  )`);

  await rcwRun(`CREATE TABLE IF NOT EXISTS rcw_sticker_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    socio_id INTEGER NOT NULL,
    barcode TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'activo',
    reason TEXT DEFAULT '',
    changed_by TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (socio_id) REFERENCES rcw_socios(id) ON DELETE CASCADE
  )`);

  await rcwRun(`CREATE TABLE IF NOT EXISTS rcw_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL DEFAULT 'Asamblea',
    title TEXT NOT NULL,
    event_date TEXT NOT NULL,
    start_time TEXT DEFAULT '08:00',
    tolerance_min INTEGER NOT NULL DEFAULT 15,
    location TEXT DEFAULT 'Local institucional, Huertos de Manchay',
    description TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'abierto',
    fine_amount REAL NOT NULL DEFAULT 20.0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);

  await rcwRun(`CREATE TABLE IF NOT EXISTS rcw_attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    socio_id INTEGER NOT NULL,
    mode TEXT NOT NULL DEFAULT 'entrada',
    status TEXT NOT NULL DEFAULT 'puntual',
    justification TEXT DEFAULT '',
    marked_by TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (event_id) REFERENCES rcw_events(id) ON DELETE CASCADE,
    FOREIGN KEY (socio_id) REFERENCES rcw_socios(id) ON DELETE CASCADE
  )`);

  await rcwRun(`CREATE TABLE IF NOT EXISTS rcw_cuotas_multas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    socio_id INTEGER NOT NULL,
    concept TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'cuota',
    amount REAL NOT NULL DEFAULT 0,
    paid_amount REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pendiente',
    event_id INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (socio_id) REFERENCES rcw_socios(id) ON DELETE CASCADE
  )`);

  await rcwRun(`CREATE TABLE IF NOT EXISTS rcw_comunicados (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    audience TEXT NOT NULL DEFAULT 'Todos',
    body TEXT NOT NULL,
    event_date TEXT DEFAULT '',
    published INTEGER NOT NULL DEFAULT 1,
    created_by TEXT DEFAULT 'apafa',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);

  await rcwRun(`CREATE TABLE IF NOT EXISTS rcw_audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    action TEXT NOT NULL,
    entity TEXT NOT NULL,
    entity_id TEXT DEFAULT '',
    details TEXT DEFAULT '',
    user_name TEXT DEFAULT 'system',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);

  const userCount = await rcwGet('SELECT COUNT(*) AS total FROM rcw_users');
  if (!userCount || userCount.total === 0) {
    const passHash = bcrypt.hashSync('1234', 10);
    const seedUsers = [
      ['admin', passHash, 'Administrador de Soporte', 'admin_soporte'],
      ['apafa', passHash, 'Directiva APAFA', 'apafa'],
      ['presidente', passHash, 'Presidencia APAFA', 'presidente'],
      ['tesorero', passHash, 'Tesorería APAFA', 'tesorero'],
      ['vocal', passHash, 'Vocal de Puerta', 'vocal_puerta'],
      ['padre', passHash, 'Padre / Apoderado', 'padres_familia']
    ];
    for (const u of seedUsers) {
      await rcwRun(
        'INSERT INTO rcw_users (username, password_hash, full_name, role) VALUES (?, ?, ?, ?)',
        u
      );
    }
  }

  const eventCount = await rcwGet('SELECT COUNT(*) AS total FROM rcw_events');
  if (!eventCount || eventCount.total === 0) {
    await rcwRun(
      `INSERT INTO rcw_events (type, title, event_date, start_time, tolerance_min, location, description, status, fine_amount)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        'Asamblea APAFA',
        'Asamblea general de padres de familia',
        new Date().toISOString().slice(0, 10),
        '08:30',
        15,
        'Local institucional, Huertos de Manchay',
        'Espacio de información, acuerdo y participación sobre la marcha institucional y gestión APAFA.',
        'abierto',
        20
      ]
    );
    await rcwRun(
      `INSERT INTO rcw_events (type, title, event_date, start_time, tolerance_min, location, description, status, fine_amount)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        'Faena comunal',
        'Faena de limpieza y mantenimiento de ambientes',
        new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
        '08:00',
        20,
        'Local institucional, Huertos de Manchay',
        'Jornada comunitaria de cuidado de los espacios educativos con apoyo de madres y padres de familia.',
        'abierto',
        25
      ]
    );
  }

  const comCount = await rcwGet('SELECT COUNT(*) AS total FROM rcw_comunicados');
  if (!comCount || comCount.total === 0) {
    const today = new Date().toISOString().slice(0, 10);
    await rcwRun(
      'INSERT INTO rcw_comunicados (title, audience, body, event_date, published, created_by) VALUES (?, ?, ?, ?, 1, ?)',
      ['Asamblea general de padres de familia', 'Todos', 'Se convoca a todos los apoderados de Inicial 668, Primaria 7263 y Secundaria 7263.', today, 'apafa']
    );
    await rcwRun(
      'INSERT INTO rcw_comunicados (title, audience, body, event_date, published, created_by) VALUES (?, ?, ?, ?, 1, ?)',
      ['Faena de limpieza y mantenimiento', 'Todos', 'Traer herramientas de limpieza según lo indicado por su comité de aula.', today, 'apafa']
    );
    await rcwRun(
      'INSERT INTO rcw_comunicados (title, audience, body, event_date, published, created_by) VALUES (?, ?, ?, ?, 1, ?)',
      ['Asambleas por nivel educativo', 'Inicial · Primaria · Secundaria', 'Reuniones informativas por nivel educativo y turno.', today, 'apafa']
    );
  }
}

module.exports = {
  db,
  RCW_DB_PATH,
  rcwRun,
  rcwGet,
  rcwAll,
  initRcwDb
};
