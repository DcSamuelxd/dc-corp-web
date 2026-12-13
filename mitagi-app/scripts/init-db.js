require('dotenv').config();
const bcrypt = require('bcryptjs');
const { db, initSchema } = require('../server/db');

initSchema();

const docentePass = process.env.DOCENTE_INIT_PASS || 'MitagiDocente2026!';
const adminPass = process.env.ADMIN_INIT_PASS || 'DcCorpAdmin2026!';

const docenteHash = bcrypt.hashSync(docentePass, 10);
const adminHash = bcrypt.hashSync(adminPass, 10);

db.run(
  `INSERT OR IGNORE INTO users (username, full_name, role, password) VALUES (?, ?, ?, ?)`,
  ['mtarazona', 'Mg. Miguel Ángel Tarazona Giraldo', 'docente', docenteHash]
);
db.run(
  `INSERT OR IGNORE INTO users (username, full_name, role, password) VALUES (?, ?, ?, ?)`,
  ['dccorp', 'Soporte DC Corp', 'admin', adminHash]
);

const mode = db.pragma('journal_mode', { simple: true });
console.log(`journal_mode: ${mode}`);
console.log('Base de datos inicializada correctamente');
