const fs = require('fs');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');

const DATA_DIR = path.join(__dirname, '..', 'data');
const BACKUP_DIR = path.join(DATA_DIR, 'backups', 'rcw');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(BACKUP_DIR)) {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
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

async function ensureRcwColumn(table, column, definition) {
  const cols = await rcwAll(`PRAGMA table_info(${table})`);
  const exists = Array.isArray(cols) && cols.some((c) => c.name === column);
  if (!exists) {
    await rcwRun(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

function getLatestBackupInfo() {
  try {
    if (!fs.existsSync(BACKUP_DIR)) return null;
    const files = fs.readdirSync(BACKUP_DIR)
      .filter((f) => f.endsWith('.db'))
      .sort()
      .reverse();
    if (!files.length) return null;
    const latest = files[0];
    const stat = fs.statSync(path.join(BACKUP_DIR, latest));
    return { filename: latest, sizeBytes: stat.size, createdAt: stat.mtime.toISOString() };
  } catch {
    return null;
  }
}

function runDailyRcwBackup() {
  try {
    if (!fs.existsSync(RCW_DB_PATH)) return null;
    const today = new Date().toISOString().slice(0, 10);
    const dest = path.join(BACKUP_DIR, `rcw_apafa_${today}.db`);
    if (!fs.existsSync(dest)) {
      fs.copyFileSync(RCW_DB_PATH, dest);
    }
    // Conservar solo los últimos 14 respaldos diarios
    const files = fs.readdirSync(BACKUP_DIR)
      .filter((f) => f.startsWith('rcw_apafa_') && f.endsWith('.db'))
      .sort();
    while (files.length > 14) {
      const old = files.shift();
      try { fs.unlinkSync(path.join(BACKUP_DIR, old)); } catch {}
    }
    return dest;
  } catch (err) {
    console.error('Error en backup diario RCW:', err.message);
    return null;
  }
}

let backupIntervalStarted = false;

async function initRcwDb() {
  await rcwRun('PRAGMA journal_mode = WAL');
  await rcwRun('PRAGMA synchronous = NORMAL');
  await rcwRun('PRAGMA busy_timeout = 5000');
  await rcwRun('PRAGMA cache_size = -16000');
  await rcwRun('PRAGMA temp_store = MEMORY');
  await rcwRun('PRAGMA foreign_keys = ON');

  await rcwRun(`CREATE TABLE IF NOT EXISTS rcw_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL,
    linked_dni TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Activo',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);

  await rcwRun(`CREATE TABLE IF NOT EXISTS rcw_socios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    dni TEXT UNIQUE NOT NULL,
    parent_name TEXT NOT NULL,
    phone TEXT DEFAULT '',
    email TEXT DEFAULT '',
    address TEXT DEFAULT '',
    barcode TEXT UNIQUE,
    status TEXT NOT NULL DEFAULT 'Habilitado',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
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
    type TEXT NOT NULL DEFAULT 'Asamblea APAFA',
    title TEXT NOT NULL,
    event_date TEXT NOT NULL,
    start_time TEXT DEFAULT '08:00',
    tolerance_min INTEGER NOT NULL DEFAULT 15,
    location TEXT DEFAULT 'Local institucional, Huertos de Manchay',
    description TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'abierto',
    locked INTEGER NOT NULL DEFAULT 0,
    reopen_count INTEGER NOT NULL DEFAULT 0,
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
    ticket_id INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (socio_id) REFERENCES rcw_socios(id) ON DELETE CASCADE
  )`);

  await rcwRun(`CREATE TABLE IF NOT EXISTS rcw_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    cuota_anual_monto REAL NOT NULL DEFAULT 50,
    multa_asamblea_monto REAL NOT NULL DEFAULT 20,
    multa_faena_monto REAL NOT NULL DEFAULT 25,
    tolerancia_minutos INTEGER NOT NULL DEFAULT 15,
    firma_presidente_file TEXT DEFAULT '',
    firma_tesoreria_file TEXT DEFAULT '',
    updated_by TEXT DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);

  await rcwRun(`CREATE TABLE IF NOT EXISTS rcw_tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_code TEXT UNIQUE NOT NULL,
    socio_id INTEGER NOT NULL,
    items_json TEXT NOT NULL DEFAULT '[]',
    payment_method TEXT NOT NULL DEFAULT 'Efectivo',
    total_amount REAL NOT NULL DEFAULT 0,
    voucher_file TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'vigente',
    void_reason TEXT DEFAULT '',
    voided_by TEXT DEFAULT '',
    voided_at TEXT DEFAULT '',
    reprint_count INTEGER NOT NULL DEFAULT 0,
    verify_hash TEXT NOT NULL DEFAULT '',
    created_by TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (socio_id) REFERENCES rcw_socios(id) ON DELETE CASCADE
  )`);

  await rcwRun(`CREATE TABLE IF NOT EXISTS rcw_justifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    socio_id INTEGER NOT NULL,
    reason TEXT NOT NULL,
    attachment_file TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pendiente',
    reviewed_by TEXT DEFAULT '',
    review_note TEXT DEFAULT '',
    created_by TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    reviewed_at TEXT DEFAULT '',
    FOREIGN KEY (event_id) REFERENCES rcw_events(id) ON DELETE CASCADE,
    FOREIGN KEY (socio_id) REFERENCES rcw_socios(id) ON DELETE CASCADE
  )`);

  await rcwRun(`CREATE TABLE IF NOT EXISTS rcw_comunicados (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    audience TEXT NOT NULL DEFAULT 'Todos',
    body TEXT NOT NULL,
    event_date TEXT DEFAULT '',
    published INTEGER NOT NULL DEFAULT 1,
    created_by TEXT DEFAULT 'secretaria',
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

  // Migraciones defensivas sobre bases de datos existentes
  await ensureRcwColumn('rcw_users', 'linked_dni', "TEXT DEFAULT ''");
  await ensureRcwColumn('rcw_socios', 'email', "TEXT DEFAULT ''");
  await ensureRcwColumn('rcw_socios', 'address', "TEXT DEFAULT ''");
  await ensureRcwColumn('rcw_socios', 'occupation', "TEXT DEFAULT ''");
  await ensureRcwColumn('rcw_socios', 'updated_at', "TEXT DEFAULT ''");
  await ensureRcwColumn('rcw_events', 'locked', 'INTEGER NOT NULL DEFAULT 0');
  await ensureRcwColumn('rcw_events', 'reopen_count', 'INTEGER NOT NULL DEFAULT 0');
  await ensureRcwColumn('rcw_cuotas_multas', 'ticket_id', 'INTEGER');
  await ensureRcwColumn('rcw_tickets', 'operation_code', "TEXT DEFAULT ''");
  await ensureRcwColumn('rcw_tickets', 'payment_date', "TEXT DEFAULT ''");
  await rcwRun("UPDATE rcw_tickets SET payment_date = substr(created_at, 1, 10) WHERE payment_date IS NULL OR payment_date = ''");

  await rcwRun(`CREATE TABLE IF NOT EXISTS rcw_cash_closures (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    closure_date TEXT UNIQUE NOT NULL,
    efectivo REAL NOT NULL DEFAULT 0,
    yape REAL NOT NULL DEFAULT 0,
    plin REAL NOT NULL DEFAULT 0,
    transferencia REAL NOT NULL DEFAULT 0,
    total REAL NOT NULL DEFAULT 0,
    tickets_emitidos INTEGER NOT NULL DEFAULT 0,
    tickets_anulados INTEGER NOT NULL DEFAULT 0,
    observation TEXT DEFAULT '',
    closed_by TEXT DEFAULT '',
    is_exception INTEGER NOT NULL DEFAULT 0,
    exception_reason TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);

  await rcwRun(`CREATE UNIQUE INDEX IF NOT EXISTS idx_rcw_unique_operation
    ON rcw_tickets (payment_method, operation_code, payment_date, total_amount)
    WHERE status != 'anulado' AND operation_code IS NOT NULL AND operation_code != ''`);
  await ensureRcwColumn('rcw_socios', 'privacy_accepted_at', "TEXT DEFAULT ''");
  await ensureRcwColumn('rcw_settings', 'legal_denominacion', "TEXT DEFAULT 'APAFA — I.E. 7263 Roxanita Castro Witting (668-7263)'");
  await ensureRcwColumn('rcw_settings', 'legal_ruc', "TEXT DEFAULT ''");
  await ensureRcwColumn('rcw_settings', 'legal_direccion', "TEXT DEFAULT 'Huertos de Manchay, Pachacámac, Lima (UGEL 01)'");
  await ensureRcwColumn('rcw_settings', 'legal_representante', "TEXT DEFAULT ''");
  await ensureRcwColumn('rcw_settings', 'legal_email', "TEXT DEFAULT ''");
  await ensureRcwColumn('rcw_settings', 'legal_telefono', "TEXT DEFAULT ''");
  await ensureRcwColumn('rcw_settings', 'gestion_anio', 'INTEGER NOT NULL DEFAULT 2026');
  await ensureRcwColumn('rcw_settings', 'mora_enabled', 'INTEGER NOT NULL DEFAULT 0');
  await ensureRcwColumn('rcw_settings', 'mora_deadline', "TEXT DEFAULT ''");
  await ensureRcwColumn('rcw_settings', 'mora_amount', 'REAL NOT NULL DEFAULT 10');
  await ensureRcwColumn('rcw_settings', 'wa_templates_json', "TEXT DEFAULT ''");

  await ensureRcwColumn('rcw_socios', 'scholarship_pct', 'INTEGER NOT NULL DEFAULT 0');
  await ensureRcwColumn('rcw_socios', 'scholarship_note', "TEXT DEFAULT ''");
  await ensureRcwColumn('rcw_socios', 'password_hash', "TEXT DEFAULT ''");
  await ensureRcwColumn('rcw_events', 'photo_file', "TEXT DEFAULT ''");
  await ensureRcwColumn('rcw_tickets', 'activity_tag', "TEXT DEFAULT ''");
  await ensureRcwColumn('rcw_cash_closures', 'opening_fund', 'REAL NOT NULL DEFAULT 0');
  await ensureRcwColumn('rcw_cash_closures', 'cash_expenses', 'REAL NOT NULL DEFAULT 0');
  await ensureRcwColumn('rcw_cash_closures', 'counted_cash', 'REAL NOT NULL DEFAULT 0');
  await ensureRcwColumn('rcw_cash_closures', 'difference', 'REAL NOT NULL DEFAULT 0');

  await rcwRun(`CREATE TABLE IF NOT EXISTS rcw_payment_concepts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL,
    category TEXT NOT NULL DEFAULT 'Aporte',
    default_amount REAL NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);

  await rcwRun(`CREATE TABLE IF NOT EXISTS rcw_voucher_submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    socio_id INTEGER NOT NULL,
    concept_name TEXT NOT NULL,
    cuota_id INTEGER,
    amount REAL NOT NULL DEFAULT 0,
    payment_method TEXT NOT NULL DEFAULT 'Yape',
    operation_code TEXT NOT NULL,
    payment_date TEXT NOT NULL DEFAULT '',
    attachment_file TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'PENDIENTE',
    review_note TEXT DEFAULT '',
    reviewed_by TEXT DEFAULT '',
    reviewed_at TEXT DEFAULT '',
    ticket_id INTEGER,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (socio_id) REFERENCES rcw_socios(id) ON DELETE CASCADE
  )`);

  await rcwRun(`CREATE TABLE IF NOT EXISTS rcw_expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    expense_code TEXT UNIQUE NOT NULL,
    category TEXT NOT NULL DEFAULT 'Mantenimiento',
    concept TEXT NOT NULL,
    amount REAL NOT NULL DEFAULT 0,
    payment_method TEXT NOT NULL DEFAULT 'Efectivo',
    supplier TEXT DEFAULT '',
    receipt_no TEXT DEFAULT '',
    received_by TEXT DEFAULT '',
    activity_tag TEXT DEFAULT '',
    attachment_file TEXT DEFAULT '',
    expense_date TEXT NOT NULL,
    created_by TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);

  await rcwRun(`CREATE TABLE IF NOT EXISTS rcw_payment_commitments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    socio_id INTEGER NOT NULL,
    amount REAL NOT NULL DEFAULT 0,
    promised_date TEXT NOT NULL,
    note TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pendiente',
    created_by TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (socio_id) REFERENCES rcw_socios(id) ON DELETE CASCADE
  )`);

  await rcwRun(`CREATE TABLE IF NOT EXISTS rcw_door_incidents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id INTEGER NOT NULL,
    socio_id INTEGER,
    student_or_person TEXT DEFAULT '',
    incident_type TEXT NOT NULL DEFAULT 'Sin carné',
    notes TEXT DEFAULT '',
    created_by TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (event_id) REFERENCES rcw_events(id) ON DELETE CASCADE
  )`);

  await rcwRun(`CREATE TABLE IF NOT EXISTS rcw_void_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ticket_id INTEGER NOT NULL,
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pendiente',
    requested_by TEXT DEFAULT '',
    reviewed_by TEXT DEFAULT '',
    review_note TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    reviewed_at TEXT DEFAULT '',
    FOREIGN KEY (ticket_id) REFERENCES rcw_tickets(id) ON DELETE CASCADE
  )`);

  await rcwRun(`CREATE TABLE IF NOT EXISTS rcw_reclamaciones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    tipo TEXT NOT NULL DEFAULT 'Reclamo',
    categoria TEXT NOT NULL DEFAULT 'Atención de directiva',
    full_name TEXT NOT NULL,
    dni TEXT NOT NULL,
    phone TEXT DEFAULT '',
    email TEXT DEFAULT '',
    student_grade TEXT DEFAULT '',
    detalle TEXT NOT NULL,
    pedido TEXT NOT NULL,
    attachment_file TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Pendiente',
    response_text TEXT DEFAULT '',
    responded_by TEXT DEFAULT '',
    responded_at TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);

  await rcwRun(`CREATE TABLE IF NOT EXISTS rcw_arco_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    dni TEXT NOT NULL,
    full_name TEXT NOT NULL,
    phone TEXT DEFAULT '',
    email TEXT DEFAULT '',
    right_type TEXT NOT NULL DEFAULT 'Acceso',
    details TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Pendiente',
    response_text TEXT DEFAULT '',
    responded_by TEXT DEFAULT '',
    responded_at TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);

  // Índices para ~500 familias y consultas rápidas
  await rcwRun('CREATE INDEX IF NOT EXISTS idx_rcw_socios_dni ON rcw_socios(dni)');
  await rcwRun('CREATE INDEX IF NOT EXISTS idx_rcw_socios_barcode ON rcw_socios(barcode)');
  await rcwRun('CREATE INDEX IF NOT EXISTS idx_rcw_att_event_socio ON rcw_attendance(event_id, socio_id)');
  await rcwRun('CREATE INDEX IF NOT EXISTS idx_rcw_cuotas_socio ON rcw_cuotas_multas(socio_id, status)');
  await rcwRun('CREATE INDEX IF NOT EXISTS idx_rcw_tickets_socio ON rcw_tickets(socio_id)');
  await rcwRun('CREATE INDEX IF NOT EXISTS idx_rcw_tickets_code ON rcw_tickets(ticket_code)');
  await rcwRun('CREATE INDEX IF NOT EXISTS idx_rcw_just_event_socio ON rcw_justifications(event_id, socio_id, status)');
  await rcwRun('CREATE INDEX IF NOT EXISTS idx_rcw_hijos_socio ON rcw_hijos(socio_id)');
  await rcwRun('CREATE INDEX IF NOT EXISTS idx_rcw_rec_code ON rcw_reclamaciones(code)');
  await rcwRun('CREATE INDEX IF NOT EXISTS idx_rcw_rec_status ON rcw_reclamaciones(status)');
  await rcwRun('CREATE INDEX IF NOT EXISTS idx_rcw_arco_status ON rcw_arco_requests(status)');
  await rcwRun('CREATE INDEX IF NOT EXISTS idx_rcw_vouchers_status ON rcw_voucher_submissions(status, socio_id)');
  await rcwRun('CREATE INDEX IF NOT EXISTS idx_rcw_expenses_date ON rcw_expenses(expense_date, category)');
  await rcwRun('CREATE INDEX IF NOT EXISTS idx_rcw_commitments_date ON rcw_payment_commitments(promised_date, status)');
  await rcwRun('CREATE INDEX IF NOT EXISTS idx_rcw_incidents_event ON rcw_door_incidents(event_id)');
  await rcwRun('CREATE INDEX IF NOT EXISTS idx_rcw_socios_name ON rcw_socios(parent_name)');
  await rcwRun('CREATE INDEX IF NOT EXISTS idx_rcw_socios_status ON rcw_socios(status)');
  await rcwRun('CREATE INDEX IF NOT EXISTS idx_rcw_hijos_name ON rcw_hijos(student_name)');
  await rcwRun('CREATE INDEX IF NOT EXISTS idx_rcw_hijos_level ON rcw_hijos(level)');

  // Conceptos de cobro configurables por defecto
  const defaultConcepts = [
    ['Cuota Anual APAFA', 'cuota', 50, 1],
    ['Multa Faena', 'multa', 25, 2],
    ['Multa Asamblea', 'multa', 20, 3],
    ['Actividad / Rifa', 'actividad', 10, 4],
    ['Aporte Extraordinario', 'aporte', 15, 5],
    ['Otro', 'otro', 0, 6]
  ];
  for (const c of defaultConcepts) {
    await rcwRun(
      'INSERT OR IGNORE INTO rcw_payment_concepts (name, category, default_amount, sort_order) VALUES (?, ?, ?, ?)',
      c
    );
  }

  // Configuración por defecto (fila única id = 1)
  await rcwRun(
    `INSERT OR IGNORE INTO rcw_settings (id, cuota_anual_monto, multa_asamblea_monto, multa_faena_monto, tolerancia_minutos, updated_by)
     VALUES (1, 50, 20, 25, 15, 'system')`
  );

  // Normalizar roles heredados a los 7 roles exactos y eliminar duplicados (tesorero/tesoreria, apafa/secretaria)
  await rcwRun("UPDATE rcw_users SET role = 'tesoreria' WHERE role = 'tesorero'");
  await rcwRun("UPDATE rcw_users SET role = 'vocal' WHERE role = 'vocal_puerta'");
  await rcwRun("UPDATE rcw_users SET role = 'secretaria' WHERE role = 'apafa'");
  await rcwRun("DELETE FROM rcw_users WHERE LOWER(username) = 'tesorero' AND EXISTS (SELECT 1 FROM rcw_users WHERE LOWER(username) = 'tesoreria')");
  await rcwRun("DELETE FROM rcw_users WHERE LOWER(username) = 'apafa' AND EXISTS (SELECT 1 FROM rcw_users WHERE LOWER(username) = 'secretaria')");

  // Asegurar las 7 cuentas base sin sobrescribir contraseñas ya cambiadas
  const defaultHash = bcrypt.hashSync('1234', 10);
  const seedUsers = [
    ['admin', defaultHash, 'Soporte Técnico DC Corp', 'admin_soporte'],
    ['presidente', defaultHash, 'Presidencia APAFA', 'presidente'],
    ['vicepresidente', defaultHash, 'Vicepresidencia APAFA', 'vicepresidente'],
    ['secretaria', defaultHash, 'Secretaría APAFA', 'secretaria'],
    ['tesoreria', defaultHash, 'Tesorería APAFA', 'tesoreria'],
    ['vocal', defaultHash, 'Vocal de Puerta 1', 'vocal'],
    ['padre', defaultHash, 'Carlos García Pérez (Padre Demo)', 'padres_familia']
  ];
  for (const u of seedUsers) {
    await rcwRun(
      'INSERT OR IGNORE INTO rcw_users (username, password_hash, full_name, role) VALUES (?, ?, ?, ?)',
      u
    );
  }
  await rcwRun("UPDATE rcw_users SET linked_dni = '45891234' WHERE LOWER(username) = 'padre' AND (linked_dni IS NULL OR linked_dni = '')");

  // Familia demo garantizada para pruebas del portal de padres (DNI: 45891234)
  const demoSocio = await rcwGet("SELECT id FROM rcw_socios WHERE dni = '45891234'");
  if (!demoSocio) {
    const insSocio = await rcwRun(
      `INSERT OR IGNORE INTO rcw_socios (code, dni, parent_name, phone, barcode, status)
       VALUES ('RCW-26-0001', '45891234', 'Carlos García Pérez', '987654321', 'RCW-26-0001', 'Habilitado')`
    );
    if (insSocio && insSocio.lastID) {
      await rcwRun(
        "INSERT INTO rcw_hijos (socio_id, student_name, level, grade_section) VALUES (?, 'Lucía García', 'Primaria 7263', '3ro A')",
        [insSocio.lastID]
      );
      await rcwRun(
        "INSERT INTO rcw_hijos (socio_id, student_name, level, grade_section) VALUES (?, 'Mateo García', 'Inicial 668', '5 años')",
        [insSocio.lastID]
      );
      await rcwRun(
        "INSERT INTO rcw_cuotas_multas (socio_id, concept, type, amount, paid_amount, status) VALUES (?, 'Cuota Anual APAFA 2026', 'cuota', 50, 0, 'pendiente')",
        [insSocio.lastID]
      );
    }
  }

  // Carga idempotente del padrón real 2026 desde intranet/data/padron_rcw_2026.json
  const padronPath = path.join(DATA_DIR, 'padron_rcw_2026.json');
  if (fs.existsSync(padronPath)) {
    try {
      const padronRows = JSON.parse(fs.readFileSync(padronPath, 'utf8'));
      if (Array.isArray(padronRows) && padronRows.length > 0) {
        const settingsRow = await rcwGet('SELECT cuota_anual_monto FROM rcw_settings WHERE id = 1');
        const cuotaMonto = settingsRow && Number(settingsRow.cuota_anual_monto) > 0
          ? Number(settingsRow.cuota_anual_monto)
          : 50;
        const existingSocios = await rcwAll('SELECT dni, code FROM rcw_socios');
        const existingDnis = new Set(existingSocios.map((r) => String(r.dni || '').trim()));
        const existingCodes = new Set(existingSocios.map((r) => String(r.code || '').trim().toUpperCase()));
        const toInsert = padronRows.filter((r) => {
          const dni = String(r.dni || '').trim();
          const code = String(r.code || '').trim().toUpperCase();
          return dni && code && !existingDnis.has(dni) && !existingCodes.has(code);
        });

        if (toInsert.length > 0) {
          await rcwRun('BEGIN TRANSACTION');
          try {
            let inserted = 0;
            for (const r of toInsert) {
              const code = String(r.code || '').trim();
              const barcode = String(r.barcode || code).trim();
              const dni = String(r.dni || '').trim();
              const parentName = String(r.parent_name || '').trim();
              const phone = String(r.phone || '').trim();
              const occupation = String(r.occupation || '').trim();
              const status = String(r.status || 'Habilitado').trim();
              const ins = await rcwRun(
                `INSERT OR IGNORE INTO rcw_socios (code, dni, parent_name, phone, occupation, barcode, status)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [code, dni, parentName, phone, occupation, barcode, status]
              );
              if (ins && ins.changes > 0 && ins.lastID) {
                await rcwRun(
                  `INSERT INTO rcw_sticker_history (socio_id, barcode, status, reason, changed_by)
                   VALUES (?, ?, 'activo', 'Carga inicial padrón 2026', 'system')`,
                  [ins.lastID, barcode]
                );
                await rcwRun(
                  `INSERT INTO rcw_cuotas_multas (socio_id, concept, type, amount, paid_amount, status)
                   VALUES (?, 'Cuota Anual APAFA 2026', 'cuota', ?, 0, 'pendiente')`,
                  [ins.lastID, cuotaMonto]
                );
                inserted++;
              }
            }
            await rcwRun('COMMIT');
            if (inserted > 0) {
              console.log(`[RCW] Padrón 2026 cargado: ${inserted} familias nuevas (sin duplicados).`);
            }
          } catch (txErr) {
            await rcwRun('ROLLBACK').catch(() => {});
            console.error('[RCW] Error en transacción de carga de padrón 2026:', txErr.message);
          }
        }
      }
    } catch (loadErr) {
      console.error('[RCW] Error leyendo padron_rcw_2026.json:', loadErr.message);
    }
  }

  const eventCount = await rcwGet('SELECT COUNT(*) AS total FROM rcw_events');
  if (!eventCount || eventCount.total === 0) {
    await rcwRun(
      `INSERT INTO rcw_events (type, title, event_date, start_time, tolerance_min, location, description, status, locked, fine_amount)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'abierto', 0, ?)`,
      [
        'Asamblea APAFA',
        'Asamblea general de padres de familia',
        new Date().toISOString().slice(0, 10),
        '08:30',
        15,
        'Local institucional, Huertos de Manchay',
        'Espacio de información, acuerdo y participación sobre la marcha institucional y gestión APAFA.',
        20
      ]
    );
    await rcwRun(
      `INSERT INTO rcw_events (type, title, event_date, start_time, tolerance_min, location, description, status, locked, fine_amount)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'abierto', 0, ?)`,
      [
        'Faena comunal',
        'Faena de limpieza y mantenimiento de ambientes',
        new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
        '08:00',
        15,
        'Local institucional, Huertos de Manchay',
        'Jornada comunitaria de cuidado de los espacios educativos con apoyo de madres y padres de familia.',
        25
      ]
    );
  }

  const comCount = await rcwGet('SELECT COUNT(*) AS total FROM rcw_comunicados');
  if (!comCount || comCount.total === 0) {
    const today = new Date().toISOString().slice(0, 10);
    await rcwRun(
      'INSERT INTO rcw_comunicados (title, audience, body, event_date, published, created_by) VALUES (?, ?, ?, ?, 1, ?)',
      ['Asamblea general de padres de familia', 'Todos', 'Se convoca a todos los apoderados de Inicial 668, Primaria 7263 y Secundaria 7263.', today, 'secretaria']
    );
    await rcwRun(
      'INSERT INTO rcw_comunicados (title, audience, body, event_date, published, created_by) VALUES (?, ?, ?, ?, 1, ?)',
      ['Faena de limpieza y mantenimiento', 'Todos', 'Traer herramientas de limpieza según lo indicado por su comité de aula.', today, 'secretaria']
    );
  }

  // Backup automático diario al iniciar y cada 24h
  runDailyRcwBackup();
  if (!backupIntervalStarted) {
    backupIntervalStarted = true;
    const timer = setInterval(runDailyRcwBackup, 24 * 60 * 60 * 1000);
    if (typeof timer.unref === 'function') timer.unref();
  }
}

module.exports = {
  db,
  RCW_DB_PATH,
  BACKUP_DIR,
  rcwRun,
  rcwGet,
  rcwAll,
  initRcwDb,
  runDailyRcwBackup,
  getLatestBackupInfo
};
