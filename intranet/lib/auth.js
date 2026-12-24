const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('./config');

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  const queryToken = req.query.token;
  const token = authHeader ? authHeader.split(' ')[1] : queryToken;
  if (!token) return res.status(401).json({ error: 'Token requerido' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Sesión expirada o inválida' });
  }
}

function adminOnly(req, res, next) {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Acceso solo para administrador' });
  next();
}

function staffOnly(req, res, next) {
  if (req.user.role !== 'admin' && req.user.role !== 'teacher') {
    return res.status(403).json({ error: 'Acceso solo para docentes o administrador' });
  }
  next();
}

function forbidSolMusic(req, res, next) {
  if (req.user && req.user.role !== 'admin' && req.user.sector === 'solmusic') {
    return res.status(403).json({ error: 'Módulo no disponible para el sector Sol Music' });
  }
  next();
}

function resolveSectorScope(req) {
  if (req.user && req.user.role === 'admin') {
    const requested = String(req.query.sector || req.headers['x-dc-sector'] || 'all').toLowerCase();
    const sede = String(req.query.sede || req.headers['x-dc-sede'] || 'todas').toLowerCase();
    return {
      sector: ['aurea', 'solmusic', 'all'].includes(requested) ? requested : 'all',
      sede: ['portada', 'huertos', 'todas'].includes(sede) ? sede : 'todas',
      isAdmin: true
    };
  }
  return {
    sector: (req.user && req.user.sector) ? req.user.sector : 'aurea',
    sede: (req.user && req.user.sede) ? req.user.sede : 'general',
    isAdmin: false
  };
}

module.exports = { authMiddleware, adminOnly, staffOnly, forbidSolMusic, resolveSectorScope };
