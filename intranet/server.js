const express = require('express');
const path = require('path');
const { PORT } = require('./lib/config');
require('./lib/db');

const authRoutes = require('./routes/auth');
const usersRoutes = require('./routes/users');
const attendanceRoutes = require('./routes/attendance');
const materialsRoutes = require('./routes/materials');
const notificationsRoutes = require('./routes/notifications');
const messagesRoutes = require('./routes/messages');
const tiRoutes = require('./routes/ti');
const advisoriesRoutes = require('./routes/advisories');
const whatsappRoutes = require('./routes/whatsapp');
const { router: projectsRoutes } = require('./routes/projects');
const solmusicGalleryRoutes = require('./routes/solmusic-gallery');
const solmusicBiometricRoutes = require('./routes/solmusic-biometric');
const { initRcwDb } = require('./lib/rcw-db');
const rcwRoutes = require('./routes/rcw');
const { startReminderScheduler } = require('./lib/notifications');
const { initWhatsAppIfLinked } = require('./lib/whatsapp');

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
app.use(express.json({ limit: '10mb' }));

// Redirecciones de URLs antiguas .html a rutas limpias
app.get('/intranet/admin.html', (req, res) => res.redirect(301, '/intranet/panel'));
app.get('/intranet/student.html', (req, res) => res.redirect(301, '/intranet/estudiante'));
app.get('/intranet/login.html', (req, res) => res.redirect(301, '/intranet'));

app.use('/intranet', express.static(path.join(__dirname, 'public')));
app.use('/proyectos', express.static(path.join(__dirname, '..', 'proyectos'), {
  setHeaders: (res, filePath) => {
    if (String(filePath).toLowerCase().endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
  }
}));

function isSolMusicHost(req) {
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
  return host.includes('academiasolmusic') || host.startsWith('solmusic.');
}

app.get(['/solmusic', '/solmusic/'], (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

app.get(['/solmusic/inicio', '/solmusic/landing'], (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.sendFile(path.join(__dirname, 'public', 'solmusic-landing.html'));
});

app.get('/', (req, res, next) => {
  if (isSolMusicHost(req)) {
    res.setHeader('Cache-Control', 'no-store');
    return res.sendFile(path.join(__dirname, 'public', 'solmusic-landing.html'));
  }
  return next();
});

app.use(authRoutes);
app.use(usersRoutes);
app.use(attendanceRoutes);
app.use(materialsRoutes);
app.use(notificationsRoutes);
app.use(messagesRoutes);
app.use(tiRoutes);
app.use(advisoriesRoutes);
app.use(whatsappRoutes);
app.use(projectsRoutes);
app.use(solmusicGalleryRoutes);
app.use(['/api/solmusic/biometric', '/intranet/api/solmusic/biometric'], solmusicBiometricRoutes);
app.use(['/intranet/api/rcw', '/api/rcw'], rcwRoutes);

initRcwDb().catch((err) => console.error('Error initRcwDb:', err));

startReminderScheduler();
initWhatsAppIfLinked();

app.get('/intranet', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

app.get('/intranet/panel', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.get('/intranet/estudiante', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'student.html'));
});

app.get('/intranet/ti', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'ti.html'));
});

app.get('/intranet/hub', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'hub.html'));
});

app.get('/intranet/whatsapp', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'whatsapp.html'));
});

app.get('/intranet/maquetas', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'maquetas.html'));
});

app.get('/intranet/demo', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'demo.html'));
});

app.get('/intranet/avance/:token', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'avance.html'));
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`Intranet DC CORP corriendo en http://127.0.0.1:${PORT}/intranet`);
});
