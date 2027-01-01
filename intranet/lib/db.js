const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const path = require('path');
const { dataDir } = require('./config');

const db = new sqlite3.Database(path.join(dataDir, 'intranet.db'));

function ensureColumn(table, column, definition) {
  db.all(`PRAGMA table_info(${table})`, [], (err, cols) => {
    if (err || !Array.isArray(cols)) return;
    const exists = cols.some((c) => c.name === column);
    if (!exists) {
      db.run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`, () => {});
    }
  });
}

db.serialize(() => {
  db.run(`PRAGMA journal_mode = WAL`);
  db.run(`PRAGMA synchronous = NORMAL`);
  db.run(`PRAGMA busy_timeout = 5000`);
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'student',
    group_id INTEGER,
    schedule TEXT,
    monthly_quota INTEGER DEFAULT 8,
    bio TEXT DEFAULT '',
    avatar_file TEXT DEFAULT '',
    plain_hint TEXT DEFAULT '',
    instrument TEXT DEFAULT 'Guitarra acustica',
    whatsapp TEXT DEFAULT '',
    specialty TEXT DEFAULT '',
    is_faculty INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`ALTER TABLE users ADD COLUMN schedule TEXT`, () => {});
  db.run(`ALTER TABLE users ADD COLUMN monthly_quota INTEGER DEFAULT 8`, () => {});
  db.run(`ALTER TABLE users ADD COLUMN bio TEXT DEFAULT ''`, () => {});
  db.run(`ALTER TABLE users ADD COLUMN avatar_file TEXT DEFAULT ''`, () => {});
  db.run(`ALTER TABLE users ADD COLUMN plain_hint TEXT DEFAULT ''`, () => {});
  db.run(`ALTER TABLE users ADD COLUMN instrument TEXT DEFAULT 'Guitarra acustica'`, () => {});
  db.run(`ALTER TABLE users ADD COLUMN whatsapp TEXT DEFAULT ''`, () => {});
  db.run(`ALTER TABLE users ADD COLUMN specialty TEXT DEFAULT ''`, () => {});
  db.run(`ALTER TABLE users ADD COLUMN is_faculty INTEGER DEFAULT 0`, () => {});
  db.run(`ALTER TABLE users ADD COLUMN grade TEXT DEFAULT ''`, () => {});
  db.run(`ALTER TABLE users ADD COLUMN linked_email TEXT DEFAULT ''`, () => {});
  db.run(`ALTER TABLE users ADD COLUMN oauth_provider TEXT DEFAULT ''`, () => {});
  db.run(`ALTER TABLE users ADD COLUMN oauth_sub TEXT DEFAULT ''`, () => {});

  // Sectorización defensiva AUREA vs Sol Music
  ensureColumn('users', 'sector', "TEXT DEFAULT 'aurea'");
  ensureColumn('users', 'sede', "TEXT DEFAULT 'general'");
  ensureColumn('users', 'becado', 'INTEGER DEFAULT 0');
  ensureColumn('users', 'zk_user_id', 'INTEGER');
  ensureColumn('groups', 'sector', "TEXT DEFAULT 'aurea'");
  ensureColumn('groups', 'sede', "TEXT DEFAULT 'general'");
  ensureColumn('materials', 'sector', "TEXT DEFAULT 'aurea'");
  ensureColumn('attendance', 'sector', "TEXT DEFAULT 'aurea'");
  ensureColumn('announcements', 'sector', "TEXT DEFAULT 'aurea'");

  // Índice único parcial para zk_user_id (SQLite no admite UNIQUE en ALTER TABLE ADD COLUMN)
  db.all(`PRAGMA table_info(users)`, [], (pErr, cols) => {
    const finishZkIndex = () => {
      db.run(`CREATE UNIQUE INDEX IF NOT EXISTS idx_users_zk_user_id ON users(zk_user_id) WHERE zk_user_id IS NOT NULL`, () => {
        // Asignar ID 1 automáticamente al Admin si está libre y vincular marcaciones históricas
        db.get(`SELECT id FROM users WHERE zk_user_id = 1 LIMIT 1`, [], (e1, taken) => {
          if (e1) return;
          if (taken) {
            db.run(`UPDATE solmusic_biometric_logs SET student_id = ? WHERE zk_user_id = 1 AND student_id IS NULL`, [taken.id], () => {});
            return;
          }
          db.get(`SELECT id FROM users WHERE role = 'admin' ORDER BY id ASC LIMIT 1`, [], (e2, adm) => {
            if (e2 || !adm) return;
            db.run(`UPDATE users SET zk_user_id = 1 WHERE id = ? AND zk_user_id IS NULL`, [adm.id], () => {
              db.run(`UPDATE solmusic_biometric_logs SET student_id = ? WHERE zk_user_id = 1 AND student_id IS NULL`, [adm.id], () => {});
            });
          });
        });
      });
    };

    if (!pErr && Array.isArray(cols) && cols.some((c) => c.name === 'zk_user_id')) {
      finishZkIndex();
    } else {
      db.run(`ALTER TABLE users ADD COLUMN zk_user_id INTEGER`, finishZkIndex);
    }
  });

  // Tablas biométricas ZKTeco — Sector Sol Music
  db.run(`CREATE TABLE IF NOT EXISTS solmusic_biometric_devices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    serial_number TEXT UNIQUE NOT NULL,
    label TEXT NOT NULL DEFAULT '',
    sede TEXT NOT NULL DEFAULT 'huertos',
    token_hash TEXT DEFAULT '',
    last_seen_at TEXT DEFAULT NULL,
    active INTEGER NOT NULL DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`, () => {
    db.run(
      `INSERT OR IGNORE INTO solmusic_biometric_devices (serial_number, label, sede, active) VALUES (?, ?, ?, ?)`,
      ['6226582050009', 'Lector Huertos', 'huertos', 1],
      () => {}
    );
  });

  db.run(`CREATE TABLE IF NOT EXISTS solmusic_biometric_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_serial TEXT NOT NULL,
    sede TEXT NOT NULL DEFAULT 'huertos',
    zk_user_id INTEGER NOT NULL,
    student_id INTEGER DEFAULT NULL,
    punched_at TEXT NOT NULL,
    status INTEGER DEFAULT 0,
    event_type TEXT DEFAULT 'entry',
    wa_notified INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(device_serial, zk_user_id, punched_at)
  )`, () => {
    ensureColumn('solmusic_biometric_logs', 'event_type', "TEXT DEFAULT 'entry'");
    ensureColumn('solmusic_biometric_logs', 'wa_notified', 'INTEGER DEFAULT 0');
    db.run(`CREATE INDEX IF NOT EXISTS idx_sm_bio_logs_sede_date ON solmusic_biometric_logs (sede, punched_at DESC)`, () => {});
  });

  db.run(`CREATE TABLE IF NOT EXISTS solmusic_biometric_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`, () => {
    db.run(`INSERT OR IGNORE INTO solmusic_biometric_settings (key, value) VALUES ('wa_notify_enabled', '1')`, () => {});
    db.run(`INSERT OR IGNORE INTO solmusic_biometric_settings (key, value) VALUES ('cooldown_minutes', '5')`, () => {});
    db.run(`INSERT OR IGNORE INTO solmusic_biometric_settings (key, value) VALUES ('freshness_minutes', '15')`, () => {});
  });

  db.run(`UPDATE users SET sector = 'aurea' WHERE sector IS NULL OR sector = ''`, () => {});
  db.run(`UPDATE users SET sede = 'general' WHERE sede IS NULL OR sede = ''`, () => {});
  db.run(`UPDATE groups SET sector = 'aurea' WHERE sector IS NULL OR sector = ''`, () => {});
  db.run(`UPDATE groups SET sede = 'general' WHERE sede IS NULL OR sede = ''`, () => {});
  db.run(`UPDATE materials SET sector = 'aurea' WHERE sector IS NULL OR sector = ''`, () => {});
  db.run(`UPDATE attendance SET sector = 'aurea' WHERE sector IS NULL OR sector = ''`, () => {});
  db.run(`UPDATE announcements SET sector = 'aurea' WHERE sector IS NULL OR sector = ''`, () => {});

  // Auto-clasificación segura de registros existentes de Sol Music
  db.run(`UPDATE groups SET sector = 'solmusic' WHERE LOWER(COALESCE(category, '')) = 'sol music' OR LOWER(COALESCE(name, '')) LIKE '%sol music%'`, () => {});
  db.run(`UPDATE groups SET sede = 'portada' WHERE sector = 'solmusic' AND LOWER(COALESCE(name, '')) LIKE '%portada%'`, () => {});
  db.run(`UPDATE groups SET sede = 'huertos' WHERE sector = 'solmusic' AND LOWER(COALESCE(name, '')) LIKE '%huertos%'`, () => {});
  db.run(`UPDATE groups SET sede = 'todas' WHERE sector = 'solmusic' AND (sede IS NULL OR sede = '' OR sede = 'general')`, () => {});

  db.run(`UPDATE users SET sector = 'solmusic' WHERE role = 'teacher'`, () => {});
  db.run(
    `UPDATE users SET sector = 'solmusic'
     WHERE role = 'student' AND (
       group_id IN (SELECT id FROM groups WHERE sector = 'solmusic' OR LOWER(COALESCE(category, '')) = 'sol music')
       OR id IN (
         SELECT sg.student_id FROM student_groups sg
         INNER JOIN groups g ON g.id = sg.group_id
         WHERE g.sector = 'solmusic' OR LOWER(COALESCE(g.category, '')) = 'sol music'
       )
     )`,
    () => {}
  );
  db.run(
    `UPDATE materials SET sector = 'solmusic'
     WHERE group_id IN (SELECT id FROM groups WHERE sector = 'solmusic' OR LOWER(COALESCE(category, '')) = 'sol music')`,
    () => {}
  );
  db.run(
    `UPDATE attendance SET sector = 'solmusic'
     WHERE group_id IN (SELECT id FROM groups WHERE sector = 'solmusic' OR LOWER(COALESCE(category, '')) = 'sol music')`,
    () => {}
  );

  db.run(`CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    otp_code TEXT NOT NULL,
    channel TEXT NOT NULL DEFAULT 'whatsapp',
    expires_at INTEGER NOT NULL,
    used INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS submissions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    material_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,
    file_name TEXT NOT NULL,
    original_name TEXT NOT NULL,
    grade_score REAL,
    feedback TEXT DEFAULT '',
    annotations_json TEXT DEFAULT '{}',
    submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(material_id, student_id)
  )`);
  db.run(`ALTER TABLE submissions ADD COLUMN annotations_json TEXT DEFAULT '{}'`, () => {});

  db.run(`CREATE TABLE IF NOT EXISTS submission_files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    submission_id INTEGER NOT NULL,
    file_name TEXT NOT NULL,
    original_name TEXT NOT NULL,
    file_type TEXT NOT NULL DEFAULT 'image'
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL,
    category TEXT NOT NULL DEFAULT 'Particulares',
    description TEXT,
    schedule TEXT DEFAULT '',
    created_by INTEGER
  )`);

  db.run(`ALTER TABLE groups ADD COLUMN category TEXT NOT NULL DEFAULT 'Particulares'`, () => {});
  db.run(`ALTER TABLE groups ADD COLUMN description TEXT`, () => {});
  db.run(`ALTER TABLE groups ADD COLUMN schedule TEXT DEFAULT ''`, () => {});
  db.run(`ALTER TABLE groups ADD COLUMN created_by INTEGER`, () => {});

  db.run(`CREATE TABLE IF NOT EXISTS student_groups (
    student_id INTEGER NOT NULL,
    group_id INTEGER NOT NULL,
    PRIMARY KEY (student_id, group_id)
  )`);

  db.run(`INSERT OR IGNORE INTO student_groups (student_id, group_id)
          SELECT id, group_id FROM users WHERE role = 'student' AND group_id IS NOT NULL`, () => {});

  db.run(`CREATE TABLE IF NOT EXISTS teacher_groups (
    teacher_id INTEGER NOT NULL,
    group_id INTEGER NOT NULL,
    PRIMARY KEY (teacher_id, group_id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL,
    group_id INTEGER NOT NULL,
    date TEXT NOT NULL,
    status TEXT NOT NULL,
    note TEXT,
    session_type TEXT NOT NULL DEFAULT 'Regular',
    arrival_time TEXT,
    recorded_by_id INTEGER,
    recorded_by_name TEXT,
    departure_time TEXT DEFAULT '',
    UNIQUE(student_id, date, session_type)
  )`);
  db.run(`ALTER TABLE attendance ADD COLUMN departure_time TEXT DEFAULT ''`, () => {});

  db.all(`PRAGMA table_info(attendance)`, [], (err, cols) => {
    if (!err && Array.isArray(cols)) {
      const hasSessionType = cols.some(c => c.name === 'session_type');
      if (!hasSessionType) {
        db.serialize(() => {
          db.run(`ALTER TABLE attendance RENAME TO attendance_old`);
          db.run(`CREATE TABLE attendance (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id INTEGER NOT NULL,
            group_id INTEGER NOT NULL,
            date TEXT NOT NULL,
            status TEXT NOT NULL,
            note TEXT,
            session_type TEXT NOT NULL DEFAULT 'Regular',
            arrival_time TEXT,
            recorded_by_id INTEGER,
            recorded_by_name TEXT,
            UNIQUE(student_id, date, session_type)
          )`);
          db.run(`INSERT INTO attendance (id, student_id, group_id, date, status, note, session_type)
                  SELECT id, student_id, group_id, date, status, note, 'Regular' FROM attendance_old`);
          db.run(`DROP TABLE attendance_old`);
        });
      }
    }
  });

  db.run(`CREATE TABLE IF NOT EXISTS materials (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    group_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    file_name TEXT,
    original_name TEXT,
    external_url TEXT,
    publish_format TEXT NOT NULL DEFAULT 'music',
    evaluation_enabled INTEGER NOT NULL DEFAULT 1,
    target_grade TEXT DEFAULT '',
    target_student_id INTEGER DEFAULT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`ALTER TABLE materials ADD COLUMN publish_format TEXT NOT NULL DEFAULT 'music'`, () => {});
  db.run(`ALTER TABLE materials ADD COLUMN evaluation_enabled INTEGER NOT NULL DEFAULT 1`, () => {});
  db.run(`ALTER TABLE materials ADD COLUMN target_grade TEXT DEFAULT ''`, () => {});
  db.run(`ALTER TABLE materials ADD COLUMN target_student_id INTEGER DEFAULT NULL`, () => {});

  db.run(`CREATE TABLE IF NOT EXISTS material_files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    material_id INTEGER NOT NULL,
    label TEXT NOT NULL DEFAULT 'General',
    file_name TEXT NOT NULL,
    original_name TEXT NOT NULL,
    file_type TEXT NOT NULL DEFAULT 'other'
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS material_notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    material_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,
    sender_role TEXT NOT NULL DEFAULT 'student',
    sender_name TEXT NOT NULL,
    note_type TEXT NOT NULL DEFAULT 'consulta',
    content TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS announcements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    target_category TEXT NOT NULL DEFAULT 'Todos',
    event_date TEXT DEFAULT '',
    created_by_name TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS notifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    type TEXT NOT NULL DEFAULT 'info',
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    link_hash TEXT DEFAULT '',
    reference_id INTEGER,
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id, is_read, created_at DESC)`);

  db.run(`CREATE TABLE IF NOT EXISTS student_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender_id INTEGER NOT NULL,
    receiver_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE INDEX IF NOT EXISTS idx_student_messages_pair ON student_messages (sender_id, receiver_id, created_at DESC)`);

  db.run(`CREATE TABLE IF NOT EXISTS solmusic_gallery (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    section TEXT NOT NULL DEFAULT 'Filarmónico',
    title TEXT DEFAULT '',
    file_name TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_by INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`, () => {
    db.all(`PRAGMA table_info(solmusic_gallery)`, [], (pErr, cols) => {
      if (!pErr && Array.isArray(cols) && !cols.some(c => c.name === 'sort_order')) {
        db.run(`ALTER TABLE solmusic_gallery ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0`);
      }

      const batch1Photos = [
        ['Filarmónico', 'Coro y sección de violines en concierto', 'sm-filarmonico-01.jpg', 1],
        ['Filarmónico', 'Cuerdas y vientos metal en ensamble', 'sm-filarmonico-02.jpg', 2],
        ['Filarmónico', 'Sección de violines en presentación', 'sm-filarmonico-03.jpg', 3],
        ['Filarmónico', 'Guitarras y cuerdas en concierto', 'sm-filarmonico-04.jpg', 4],
        ['Filarmónico', 'Trompetas en presentación filarmónica', 'sm-filarmonico-05.jpg', 5],
        ['Filarmónico', 'Fila de violinistas Sol Music', 'sm-filarmonico-06.jpg', 6],
        ['Filarmónico', 'Jóvenes violinistas en escena', 'sm-filarmonico-07.jpg', 7],
        ['Filarmónico', 'Teclado y campanas en concierto', 'sm-filarmonico-08.jpg', 8],
        ['Filarmónico', 'Sección de metales en vivo', 'sm-filarmonico-09.jpg', 9],
        ['Filarmónico', 'Trombón y lectura de partitura', 'sm-filarmonico-10.jpg', 10],
        ['Rock', 'Ensamble Rock en vivo', 'sm-rock-01.jpg', 11],
        ['Rock', 'Teclados y banda en escenario', 'sm-rock-02.jpg', 12],
        ['Ensayos y Clases', 'Ensayo de vientos — clarinete y trompetas', 'sm-ensayos-01.jpg', 13],
        ['Ensayos y Clases', 'Práctica individual de violín', 'sm-ensayos-02.jpg', 14],
        ['Ensayos y Clases', 'Clase de teclado y piano', 'sm-ensayos-03.jpg', 15]
      ];

      const batch2Photos = [
        ['Filarmónico', 'Elenco de vientos madera y metal', 'sm-filarmonico-11.jpg', 16],
        ['Filarmónico', 'Elenco de cuerdas frotadas — violines y violoncello', 'sm-filarmonico-12.jpg', 17],
        ['Rock', 'Ensamble de banda Rock en vivo', 'sm-rock-03.jpg', 18],
        ['Rock', 'Integrantes del ensamble Rock Sol Music', 'sm-rock-04.jpg', 19],
        ['Recitales', 'Recital Día de la Madre — Sol Music', 'sm-recitales-01.jpg', 20],
        ['Recitales', 'Cierre de Verano — Sol Music', 'sm-recitales-02.jpg', 21],
        ['Ensayos y Clases', 'Clase de violín en aula Sol Music', 'sm-ensayos-04.jpg', 22],
        ['Ensayos y Clases', 'Ensayo grupal de clarinete y trompetas', 'sm-ensayos-05.jpg', 23],
        ['Ensayos y Clases', 'Ensayo grupal de sección de violines', 'sm-ensayos-06.jpg', 24],
        ['Ensayos y Clases', 'Alumna de violín en práctica', 'sm-ensayos-07.jpg', 25],
        ['Ensayos y Clases', 'Práctica de violín en aula', 'sm-ensayos-08.jpg', 26]
      ];

      db.run(`CREATE TABLE IF NOT EXISTS solmusic_gallery_batches (
        batch_key TEXT PRIMARY KEY,
        applied_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`, () => {
        db.get(`SELECT COUNT(*) AS cnt FROM solmusic_gallery`, [], (cErr, row) => {
          const isEmpty = !cErr && row && Number(row.cnt) === 0;
          if (isEmpty) {
            const stmt = db.prepare(`INSERT INTO solmusic_gallery (section, title, file_name, sort_order) VALUES (?, ?, ?, ?)`);
            batch1Photos.concat(batch2Photos).forEach(p => stmt.run(p));
            stmt.finalize(() => {
              db.run(`INSERT OR IGNORE INTO solmusic_gallery_batches (batch_key) VALUES ('batch2_20261230')`);
            });
            return;
          }

          db.get(`SELECT batch_key FROM solmusic_gallery_batches WHERE batch_key = 'batch2_20261230'`, [], (bErr, bRow) => {
            if (bErr || bRow) return;
            db.all(`SELECT file_name FROM solmusic_gallery`, [], (fErr, existingRows) => {
              if (fErr) return;
              const existing = new Set((existingRows || []).map(r => r.file_name));
              db.get(`SELECT COALESCE(MAX(sort_order), 0) AS max_order FROM solmusic_gallery`, [], (mErr, mRow) => {
                let nextOrder = (!mErr && mRow && Number(mRow.max_order)) ? Number(mRow.max_order) + 1 : 1;
                const toInsert = batch2Photos.filter(p => !existing.has(p[2]));
                if (toInsert.length) {
                  const stmt = db.prepare(`INSERT INTO solmusic_gallery (section, title, file_name, sort_order) VALUES (?, ?, ?, ?)`);
                  toInsert.forEach(p => {
                    stmt.run([p[0], p[1], p[2], nextOrder++]);
                  });
                  stmt.finalize(() => {
                    db.run(`INSERT OR IGNORE INTO solmusic_gallery_batches (batch_key) VALUES ('batch2_20261230')`);
                  });
                } else {
                  db.run(`INSERT OR IGNORE INTO solmusic_gallery_batches (batch_key) VALUES ('batch2_20261230')`);
                }
              });
            });
          });
        });
      });
    });
  });

  db.all(`SELECT id, file_name, original_name FROM materials WHERE file_name IS NOT NULL AND file_name != ''`, [], (err, legacyRows) => {
    if (!err && Array.isArray(legacyRows)) {
      legacyRows.forEach(r => {
        db.get(`SELECT id FROM material_files WHERE material_id = ? AND file_name = ?`, [r.id, r.file_name], (e2, exists) => {
          if (!exists) {
            const ext = path.extname(r.original_name || '').toLowerCase();
            const fType = ext === '.pdf' ? 'pdf' : (['.mp3', '.wav', '.ogg', '.m4a'].includes(ext) ? 'audio' : 'other');
            db.run(
              `INSERT INTO material_files (material_id, label, file_name, original_name, file_type) VALUES (?, 'General', ?, ?, ?)`,
              [r.id, r.file_name, r.original_name, fType]
            );
          }
        });
      });
    }
  });

  const adminCode = 'admin';
  const defaultPass = 'DcCorp2026!';
  db.get(`SELECT id FROM users WHERE code = ?`, [adminCode], (err, row) => {
    if (!row) {
      const hash = bcrypt.hashSync(defaultPass, 10);
      db.run(
        `INSERT INTO users (code, full_name, password_hash, role, specialty, bio, is_faculty) VALUES (?, ?, ?, 'admin', 'Dirección y Docencia', 'Fundador y docente de DC CORP y Sol Music.', 1)`,
        [adminCode, 'Víctor Samuel Castro Delgado', hash]
      );
      console.log('Admin inicializado -> Usuario: admin | Clave: DcCorp2026!');
      db.run(`UPDATE users SET is_faculty = 1 WHERE role = 'admin'`, () => {});
    }
  });

  // --- Módulo DC CORP TI, Redes & Facturación ---
  db.run(`CREATE TABLE IF NOT EXISTS ti_clients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    subtitle TEXT DEFAULT '',
    ruc_dni TEXT DEFAULT '',
    location TEXT DEFAULT '',
    contact_name TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    share_token TEXT UNIQUE,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS ti_assets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER NOT NULL,
    asset_code TEXT DEFAULT '',
    category TEXT NOT NULL DEFAULT 'PC',
    name TEXT NOT NULL,
    brand_model TEXT DEFAULT '',
    serial_number TEXT DEFAULT '',
    area_level TEXT DEFAULT '',
    network_info TEXT DEFAULT '',
    specs TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Operativo',
    notes TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS ti_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER NOT NULL,
    asset_id INTEGER,
    order_type TEXT NOT NULL DEFAULT 'Reparación',
    ref_code TEXT DEFAULT '',
    act_code TEXT DEFAULT '',
    area_level TEXT DEFAULT '',
    title TEXT NOT NULL,
    diagnosis TEXT DEFAULT '',
    work_done TEXT DEFAULT '',
    parts_used TEXT DEFAULT '',
    warranty_months INTEGER DEFAULT 6,
    subtotal REAL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Completado',
    service_date TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS ti_evidences (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER NOT NULL,
    asset_id INTEGER,
    order_id INTEGER,
    stage TEXT NOT NULL DEFAULT 'Después',
    caption TEXT DEFAULT '',
    file_name TEXT NOT NULL,
    original_name TEXT NOT NULL,
    file_type TEXT NOT NULL DEFAULT 'image',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS ti_invoices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    doc_type TEXT NOT NULL DEFAULT 'RECIBO DE CAJA / EGRESO',
    doc_number TEXT UNIQUE NOT NULL,
    issue_date TEXT NOT NULL,
    currency TEXT NOT NULL DEFAULT 'Soles Peruanos (S/)',
    client_id INTEGER,
    client_name TEXT NOT NULL,
    client_subtitle TEXT DEFAULT '',
    client_location TEXT DEFAULT '',
    general_concept TEXT NOT NULL,
    concept_subtitle TEXT DEFAULT '',
    actas_ref TEXT DEFAULT '',
    items_json TEXT NOT NULL DEFAULT '[]',
    total_amount REAL NOT NULL DEFAULT 0,
    amount_words TEXT DEFAULT '',
    payment_method TEXT DEFAULT 'Pago al contado / Transferencia contra entrega de conformidad.',
    warranty_text TEXT DEFAULT '',
    conformity_text TEXT DEFAULT '',
    sign_client_title TEXT DEFAULT 'POR CLIENTE / ENTIDAD (ENTREGUÉ CONFORME)',
    sign_client_sub TEXT DEFAULT 'Representante / Solicitante',
    sign_vb_title TEXT DEFAULT 'V.° B.° DIRECCIÓN / CONFORMIDAD',
    sign_vb_sub TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Emitido',
    service_category TEXT NOT NULL DEFAULT 'Soporte TI & Redes',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  db.run(`ALTER TABLE ti_invoices ADD COLUMN service_category TEXT NOT NULL DEFAULT 'Soporte TI & Redes'`, () => {});

  db.run(`CREATE TABLE IF NOT EXISTS academic_advisories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    access_token TEXT UNIQUE NOT NULL,
    client_name TEXT NOT NULL,
    client_phone TEXT DEFAULT '',
    topic TEXT NOT NULL,
    delivered_material TEXT DEFAULT '',
    requirements TEXT DEFAULT '',
    ready_material TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'En progreso',
    progress_pct INTEGER NOT NULL DEFAULT 25,
    due_date TEXT DEFAULT '',
    project_url TEXT DEFAULT '',
    files_unlocked INTEGER NOT NULL DEFAULT 0,
    balance_note TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  db.run(`ALTER TABLE academic_advisories ADD COLUMN project_url TEXT DEFAULT ''`, () => {});
  db.run(`ALTER TABLE academic_advisories ADD COLUMN files_unlocked INTEGER NOT NULL DEFAULT 0`, () => {});
  db.run(`ALTER TABLE academic_advisories ADD COLUMN balance_note TEXT DEFAULT ''`, () => {});

  db.run(`CREATE TABLE IF NOT EXISTS advisory_files (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    advisory_id INTEGER NOT NULL,
    category TEXT NOT NULL DEFAULT 'delivered',
    file_name TEXT NOT NULL,
    original_name TEXT NOT NULL,
    file_size INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  // --- Control de Mensualidades e Ingresos Academia ---
  db.run(`CREATE TABLE IF NOT EXISTS student_payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL,
    month_key TEXT NOT NULL,
    amount REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Pagado',
    note TEXT DEFAULT '',
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(student_id, month_key)
  )`);

  // --- Índices de rendimiento para VPS 1x1 ---
  db.run(`CREATE INDEX IF NOT EXISTS idx_att_group_date ON attendance (group_id, date)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_sg_group ON student_groups (group_id)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_sub_mat_stu ON submissions (material_id, student_id)`);
  db.run(`CREATE INDEX IF NOT EXISTS idx_notif_user_type ON notifications (user_id, type, reference_id)`);

  // --- Historial de Chats WhatsApp ---
  db.run(`CREATE TABLE IF NOT EXISTS wa_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    peer_phone TEXT NOT NULL,
    peer_jid TEXT DEFAULT '',
    peer_name TEXT DEFAULT '',
    direction TEXT NOT NULL DEFAULT 'in',
    category TEXT NOT NULL DEFAULT 'libre',
    media_type TEXT NOT NULL DEFAULT 'text',
    media_file TEXT DEFAULT '',
    body TEXT NOT NULL DEFAULT '',
    wa_msg_id TEXT DEFAULT '',
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  db.run(`ALTER TABLE wa_messages ADD COLUMN peer_jid TEXT DEFAULT ''`, () => {});
  db.run(`ALTER TABLE wa_messages ADD COLUMN category TEXT DEFAULT 'libre'`, () => {});
  db.run(`ALTER TABLE wa_messages ADD COLUMN media_type TEXT DEFAULT 'text'`, () => {});
  db.run(`ALTER TABLE wa_messages ADD COLUMN media_file TEXT DEFAULT ''`, () => {});
  db.run(`CREATE INDEX IF NOT EXISTS idx_wa_messages_peer ON wa_messages (peer_phone, created_at DESC)`);

  db.run(`CREATE TABLE IF NOT EXISTS wa_stickers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    file_name TEXT UNIQUE NOT NULL,
    sha256 TEXT UNIQUE,
    label TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS wa_auth_state (
    k TEXT PRIMARY KEY,
    v TEXT NOT NULL
  )`);
});

function verifyGroupAccess(user, groupId, cb) {
  if (user.role === 'admin') return cb(true);
  if (user.role === 'teacher') {
    db.get(`SELECT category FROM groups WHERE id = ?`, [groupId], (err, row) => {
      cb(!!(row && row.category === 'Sol Music'));
    });
    return;
  }
  cb(false);
}

function syncStudentGroups(studentId, groupIds, primaryGroupId, cb) {
  const cleanIds = Array.from(new Set((groupIds || []).map(Number).filter(n => n > 0)));
  if (primaryGroupId && !cleanIds.includes(Number(primaryGroupId))) {
    cleanIds.unshift(Number(primaryGroupId));
  }
  const mainGroup = cleanIds.length ? cleanIds[0] : (primaryGroupId || null);

  db.serialize(() => {
    db.run(`UPDATE users SET group_id = ? WHERE id = ?`, [mainGroup, studentId]);
    db.run(`DELETE FROM student_groups WHERE student_id = ?`, [studentId], () => {
      if (!cleanIds.length) return cb();
      const stmt = db.prepare(`INSERT OR IGNORE INTO student_groups (student_id, group_id) VALUES (?, ?)`);
      cleanIds.forEach(gid => stmt.run(studentId, gid));
      stmt.finalize(() => cb());
    });
  });
}

function attachGroupsToStudents(rows, cb) {
  if (!rows || !rows.length) return cb([]);
  const ids = rows.map(r => r.id);
  const placeholders = ids.map(() => '?').join(',');
  db.all(
    `SELECT sg.student_id, g.id, g.name, g.category, g.schedule
     FROM student_groups sg
     INNER JOIN groups g ON g.id = sg.group_id
     WHERE sg.student_id IN (${placeholders})`,
    ids,
    (err, links) => {
      const mapByStu = {};
      (links || []).forEach(l => {
        if (!mapByStu[l.student_id]) mapByStu[l.student_id] = [];
        mapByStu[l.student_id].push(l);
      });

      const enriched = rows.map(r => {
        let gList = mapByStu[r.id] || [];
        if (!gList.length && r.group_id) {
          gList = [{ student_id: r.id, id: r.group_id, name: r.group_name || 'Sin grupo', category: r.category || 'Particulares' }];
        }
        return {
          ...r,
          groups: gList,
          group_ids: gList.map(x => Number(x.id)),
          group_names: gList.map(x => x.name).join(', ')
        };
      });
      cb(enriched);
    }
  );
}

function attachFilesToMaterials(materials, cb) {
  if (!materials || !materials.length) return cb([]);
  const ids = materials.map(m => m.id);
  const placeholders = ids.map(() => '?').join(',');
  db.all(
    `SELECT * FROM material_files WHERE material_id IN (${placeholders}) ORDER BY id ASC`,
    ids,
    (err, files) => {
      const byMat = {};
      (files || []).forEach(f => {
        if (!byMat[f.material_id]) byMat[f.material_id] = [];
        byMat[f.material_id].push(f);
      });
      cb(materials.map(m => ({ ...m, files: byMat[m.id] || [] })));
    }
  );
}

function attachFilesToSubmissions(subs, cb) {
  if (!subs || !subs.length) return cb([]);
  const subIds = subs.map(s => s.id);
  const placeholders = subIds.map(() => '?').join(',');
  db.all(
    `SELECT * FROM submission_files WHERE submission_id IN (${placeholders}) ORDER BY id ASC`,
    subIds,
    (err, fRows) => {
      const bySub = {};
      (fRows || []).forEach(fr => {
        if (!bySub[fr.submission_id]) bySub[fr.submission_id] = [];
        bySub[fr.submission_id].push(fr);
      });
      cb(subs.map(s => {
        let fl = bySub[s.id] || [];
        if (!fl.length && s.file_name) {
          const ext = path.extname(s.original_name || '').toLowerCase();
          const ft = ext === '.pdf' ? 'pdf' : 'image';
          fl = [{ id: s.id, submission_id: s.id, file_name: s.file_name, original_name: s.original_name, file_type: ft }];
        }
        return { ...s, files: fl };
      }));
    }
  );
}

function getNextZkUserId(sede, cb) {
  const norm = String(sede || '').toLowerCase() === 'portada' ? 'portada' : 'huertos';
  const minId = norm === 'portada' ? 2001 : 1001;
  const maxId = norm === 'portada' ? 999999 : 1999;
  db.get(
    `SELECT MAX(zk_user_id) AS max_id FROM users WHERE zk_user_id >= ? AND zk_user_id <= ?`,
    [minId, maxId],
    (err, row) => {
      if (err || !row || !row.max_id) return cb(minId);
      return cb(Number(row.max_id) + 1);
    }
  );
}

module.exports = {
  db,
  verifyGroupAccess,
  syncStudentGroups,
  attachGroupsToStudents,
  attachFilesToMaterials,
  attachFilesToSubmissions,
  getNextZkUserId
};
