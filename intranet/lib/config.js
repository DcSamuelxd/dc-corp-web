const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');

const PORT = process.env.PORT || 3001;

const rootDir = path.join(__dirname, '..');
const dataDir = path.join(rootDir, 'data');
const uploadsDir = path.join(rootDir, 'uploads');
const avatarsDir = path.join(uploadsDir, 'avatars');
const tiDir = path.join(uploadsDir, 'ti');
const waStickersDir = path.join(uploadsDir, 'wa-stickers');
const advisoriesDir = path.join(uploadsDir, 'advisories');
const galleryDir = path.join(uploadsDir, 'solmusic-gallery');
const rcwUploadsDir = path.join(uploadsDir, 'rcw');

if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
if (!fs.existsSync(avatarsDir)) fs.mkdirSync(avatarsDir, { recursive: true });
if (!fs.existsSync(tiDir)) fs.mkdirSync(tiDir, { recursive: true });
if (!fs.existsSync(waStickersDir)) fs.mkdirSync(waStickersDir, { recursive: true });
if (!fs.existsSync(advisoriesDir)) fs.mkdirSync(advisoriesDir, { recursive: true });
if (!fs.existsSync(galleryDir)) fs.mkdirSync(galleryDir, { recursive: true });
if (!fs.existsSync(rcwUploadsDir)) fs.mkdirSync(rcwUploadsDir, { recursive: true });

function loadJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 16) {
    return process.env.JWT_SECRET;
  }
  const secretFile = path.join(dataDir, '.jwt_secret');
  try {
    if (fs.existsSync(secretFile)) {
      const saved = fs.readFileSync(secretFile, 'utf8').trim();
      if (saved.length >= 32) return saved;
    }
    const generated = crypto.randomBytes(48).toString('hex');
    fs.writeFileSync(secretFile, generated, { mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(48).toString('hex');
  }
}

const JWT_SECRET = loadJwtSecret();

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const safeName = Date.now() + '-' + Math.round(Math.random() * 1e6) + '-' + file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, safeName);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 200 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = [
      '.pdf', '.jpg', '.jpeg', '.png', '.webp', '.gif',
      '.mp3', '.wav', '.ogg', '.m4a', '.aac',
      '.mp4', '.mov', '.webm', '.m4v',
      '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt', '.csv', '.zip', '.rar', '.gpx'
    ];
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, allowed.includes(ext));
  }
});

const avatarStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, avatarsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
    const uid = (req.user && req.user.id) ? req.user.id : 'user';
    cb(null, `avatar-${uid}-${Date.now()}${ext}`);
  }
});
const uploadAvatar = multer({
  storage: avatarStorage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, allowed.includes(ext));
  }
});

const tiStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, tiDir),
  filename: (req, file, cb) => {
    const safeName = Date.now() + '-' + Math.round(Math.random() * 1e6) + '-' + file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, safeName);
  }
});
const uploadTi = multer({
  storage: tiStorage,
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.pdf'];
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, allowed.includes(ext));
  }
});

const stickerStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, waStickersDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.webp';
    cb(null, `stk-${Date.now()}-${Math.round(Math.random() * 1e5)}${ext}`);
  }
});
const uploadSticker = multer({
  storage: stickerStorage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.webp', '.png', '.jpg', '.jpeg', '.gif'];
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, allowed.includes(ext));
  }
});

const advisoryStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, advisoriesDir),
  filename: (req, file, cb) => {
    const safeName = Date.now() + '-' + Math.round(Math.random() * 1e6) + '-' + (file.originalname || 'archivo').replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, safeName);
  }
});
const uploadAdvisory = multer({
  storage: advisoryStorage,
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = [
      '.pdf', '.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg',
      '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
      '.zip', '.rar', '.tex', '.txt', '.csv', '.mp4', '.mov', '.webm'
    ];
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, allowed.includes(ext));
  }
});

const galleryStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, galleryDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
    cb(null, `sm-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
  }
});
const uploadGallery = multer({
  storage: galleryStorage,
  limits: { fileSize: 12 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.webp'];
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, allowed.includes(ext));
  }
});

const rcwStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, rcwUploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
    cb(null, `rcw-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
  }
});
const uploadRcw = multer({
  storage: rcwStorage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.pdf'];
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, allowed.includes(ext));
  }
});

module.exports = {
  PORT,
  JWT_SECRET,
  rootDir,
  dataDir,
  uploadsDir,
  avatarsDir,
  tiDir,
  waStickersDir,
  advisoriesDir,
  galleryDir,
  rcwUploadsDir,
  upload,
  uploadAvatar,
  uploadTi,
  uploadSticker,
  uploadAdvisory,
  uploadGallery,
  uploadRcw
};
