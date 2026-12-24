const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { JWT_SECRET } = require("../lib/config");
const { db } = require("../lib/db");
const { authMiddleware } = require("../lib/auth");
const { sseClients } = require("../lib/sse");
const { sendWhatsAppNow } = require("../lib/whatsapp");

const router = express.Router();

// ================= CANAL SSE TIEMPO REAL (CHAT CONSULTAS) =================
router.get('/intranet/api/chat/stream', authMiddleware, (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const client = { id: Date.now() + Math.random(), user: req.user, res };
  sseClients.add(client);
  res.write(`data: ${JSON.stringify({ type: 'connected' })}\n\n`);

  const keepAlive = setInterval(() => {
    try {
      res.write(`: ping\n\n`);
    } catch {
      clearInterval(keepAlive);
      sseClients.delete(client);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(client);
  });
});

// ================= AUTENTICACIÓN (CON LÍMITE ANTI-FUERZA BRUTA) =================
const loginAttempts = new Map();
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_FAILS = 10;

function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

router.post('/intranet/api/login', (req, res) => {
  const ip = getClientIp(req);
  const now = Date.now();
  const rec = loginAttempts.get(ip);
  if (rec && now < rec.resetAt && rec.count >= LOGIN_MAX_FAILS) {
    return res.status(429).json({ error: 'Demasiados intentos fallidos. Espera 15 minutos.' });
  }

  const { code, password } = req.body;
  if (!code || !password) return res.status(400).json({ error: 'Completa usuario y contraseña' });

  db.get(
    `SELECT * FROM users WHERE LOWER(code) = LOWER(?) OR (linked_email != '' AND LOWER(linked_email) = LOWER(?))`,
    [code.trim(), code.trim()],
    (err, user) => {
    const recordFail = () => {
      if (loginAttempts.size > 500) {
        for (const [k, v] of loginAttempts.entries()) {
          if (now >= v.resetAt) loginAttempts.delete(k);
        }
      }
      const current = loginAttempts.get(ip);
      if (!current || now >= current.resetAt) {
        loginAttempts.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
      } else {
        current.count += 1;
      }
    };

    if (err || !user) {
      recordFail();
      return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
    }
    if (!bcrypt.compareSync(password, user.password_hash)) {
      recordFail();
      return res.status(401).json({ error: 'Usuario o contraseña incorrectos' });
    }
    loginAttempts.delete(ip);
    const reqBrand = String(req.body.brand || '').toLowerCase();
    const host = String(req.headers.host || '').toLowerCase();
    const isSolMusicPortal = reqBrand === 'solmusic' || host.includes('academiasolmusic') || host.startsWith('solmusic.');

    const finishLogin = (resolvedSector, resolvedSede) => {
      if (isSolMusicPortal && user.role !== 'admin' && resolvedSector !== 'solmusic') {
        return res.status(403).json({ error: 'Esta cuenta no pertenece a Sol Music.' });
      }
      const token = jwt.sign(
        { id: user.id, code: user.code, full_name: user.full_name, role: user.role, group_id: user.group_id, sector: resolvedSector, sede: resolvedSede },
        JWT_SECRET,
        { expiresIn: '7d' }
      );
      return res.json({ token, role: user.role, full_name: user.full_name, sector: resolvedSector, sede: resolvedSede });
    };

    const baseSector = user.role === 'teacher' ? 'solmusic' : (user.sector || 'aurea');
    const baseSede = user.sede || 'general';

    if (user.role === 'student' && baseSector !== 'solmusic') {
      db.get(
        `SELECT g.id, g.sede FROM groups g
         LEFT JOIN student_groups sg ON sg.group_id = g.id AND sg.student_id = ?
         WHERE (g.id = ? OR sg.student_id IS NOT NULL)
           AND (g.sector = 'solmusic' OR LOWER(COALESCE(g.category, '')) = 'sol music')
         LIMIT 1`,
        [user.id, user.group_id],
        (eG, solGroup) => {
          if (!eG && solGroup) {
            const fixedSede = solGroup.sede && solGroup.sede !== 'general' ? solGroup.sede : 'todas';
            db.run(`UPDATE users SET sector = 'solmusic', sede = ? WHERE id = ?`, [fixedSede, user.id], () => {});
            return finishLogin('solmusic', fixedSede);
          }
          return finishLogin(baseSector, baseSede);
        }
      );
      return;
    }

    return finishLogin(baseSector, baseSede);
  });
});

router.post('/intranet/api/change-password', authMiddleware, (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword) {
    return res.status(400).json({ error: 'Debes ingresar tu contraseña actual' });
  }
  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres' });
  }

  db.get(`SELECT password_hash, role FROM users WHERE id = ?`, [req.user.id], (err, row) => {
    if (err || !row) return res.status(404).json({ error: 'Usuario no encontrado' });

    if (!bcrypt.compareSync(currentPassword, row.password_hash)) {
      return res.status(400).json({ error: 'La contraseña actual es incorrecta' });
    }

    const hash = bcrypt.hashSync(newPassword, 10);
    const hint = row.role === 'admin' ? '' : newPassword;
    db.run(`UPDATE users SET password_hash = ?, plain_hint = ? WHERE id = ?`, [hash, hint, req.user.id], (err2) => {
      if (err2) return res.status(500).json({ error: 'Error actualizando contraseña' });
      res.json({ ok: true });
    });
  });
});

// ================= VINCULACIÓN GOOGLE / OUTLOOK (PERFIL) =================
router.get('/intranet/api/me/linked-account', authMiddleware, (req, res) => {
  db.get(
    `SELECT id, code, full_name, role, whatsapp, linked_email, oauth_provider, sector, sede FROM users WHERE id = ?`,
    [req.user.id],
    (err, row) => {
      if (err || !row) return res.status(404).json({ error: 'Usuario no encontrado' });
      res.json(row);
    }
  );
});

router.post('/intranet/api/me/link-account', authMiddleware, (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const provider = String(req.body?.provider || '').trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Ingresa un correo electrónico válido' });
  }
  if (provider !== 'google' && provider !== 'outlook') {
    return res.status(400).json({ error: 'Selecciona Google u Outlook' });
  }

  db.get(`SELECT id FROM users WHERE LOWER(linked_email) = LOWER(?) AND id != ?`, [email, req.user.id], (err, dup) => {
    if (err) return res.status(500).json({ error: 'Error verificando correo' });
    if (dup) return res.status(409).json({ error: 'Ese correo ya está vinculado a otra cuenta' });

    db.run(
      `UPDATE users SET linked_email = ?, oauth_provider = ? WHERE id = ?`,
      [email, provider, req.user.id],
      (err2) => {
        if (err2) return res.status(500).json({ error: 'No se pudo vincular el correo' });
        res.json({ ok: true, linked_email: email, oauth_provider: provider });
      }
    );
  });
});

router.delete('/intranet/api/me/link-account', authMiddleware, (req, res) => {
  db.run(
    `UPDATE users SET linked_email = '', oauth_provider = '', oauth_sub = '' WHERE id = ?`,
    [req.user.id],
    (err) => {
      if (err) return res.status(500).json({ error: 'No se pudo desvincular' });
      res.json({ ok: true });
    }
  );
});

// ================= OAUTH 2.0 REAL (GOOGLE & OUTLOOK) =================
function getPublicBaseUrl(req) {
  if (process.env.PUBLIC_BASE_URL) return process.env.PUBLIC_BASE_URL.replace(/\/$/, '');
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'https';
  const host = req.headers['x-forwarded-host'] || req.get('host');
  return `${proto}://${host}`;
}

function issueUserJwtAndRedirect(res, email, provider, sub) {
  db.get(
    `SELECT * FROM users WHERE LOWER(linked_email) = LOWER(?)`,
    [email],
    (err, user) => {
      if (err || !user) {
        return res.redirect('/intranet?oauth_error=email_not_linked');
      }
      if (sub && !user.oauth_sub) {
        db.run(`UPDATE users SET oauth_sub = ?, oauth_provider = ? WHERE id = ?`, [sub, provider, user.id]);
      }
      const token = jwt.sign(
        { id: user.id, code: user.code, full_name: user.full_name, role: user.role, group_id: user.group_id },
        JWT_SECRET,
        { expiresIn: '7d' }
      );
      const q = new URLSearchParams({
        oauth_token: token,
        role: user.role,
        name: user.full_name
      });
      res.redirect(`/intranet?${q.toString()}`);
    }
  );
}

router.get('/intranet/auth/google', (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return res.redirect('/intranet?oauth_error=google_not_configured');
  }
  const redirectUri = `${getPublicBaseUrl(req)}/intranet/auth/google/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    prompt: 'select_account'
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

router.get('/intranet/auth/google/callback', async (req, res) => {
  try {
    const code = String(req.query.code || '');
    if (!code) return res.redirect('/intranet?oauth_error=oauth_cancelled');
    const redirectUri = `${getPublicBaseUrl(req)}/intranet/auth/google/callback`;
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID || '',
        client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
        redirect_uri: redirectUri,
        grant_type: 'authorization_code'
      })
    });
    const tok = await tokenRes.json();
    if (!tok.access_token) return res.redirect('/intranet?oauth_error=oauth_failed');
    const uRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tok.access_token}` }
    });
    const info = await uRes.json();
    if (!info.email) return res.redirect('/intranet?oauth_error=oauth_failed');
    return issueUserJwtAndRedirect(res, info.email, 'google', info.sub || '');
  } catch {
    return res.redirect('/intranet?oauth_error=oauth_failed');
  }
});

router.get('/intranet/auth/outlook', (req, res) => {
  const clientId = process.env.MICROSOFT_CLIENT_ID;
  const clientSecret = process.env.MICROSOFT_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return res.redirect('/intranet?oauth_error=outlook_not_configured');
  }
  const redirectUri = `${getPublicBaseUrl(req)}/intranet/auth/outlook/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    response_mode: 'query',
    scope: 'openid profile email User.Read'
  });
  res.redirect(`https://login.microsoftonline.com/common/oauth2/v2.0/authorize?${params.toString()}`);
});

router.get('/intranet/auth/outlook/callback', async (req, res) => {
  try {
    const code = String(req.query.code || '');
    if (!code) return res.redirect('/intranet?oauth_error=oauth_cancelled');
    const redirectUri = `${getPublicBaseUrl(req)}/intranet/auth/outlook/callback`;
    const tokenRes = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.MICROSOFT_CLIENT_ID || '',
        client_secret: process.env.MICROSOFT_CLIENT_SECRET || '',
        code,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code'
      })
    });
    const tok = await tokenRes.json();
    if (!tok.access_token) return res.redirect('/intranet?oauth_error=oauth_failed');
    const uRes = await fetch('https://graph.microsoft.com/v1.0/me', {
      headers: { Authorization: `Bearer ${tok.access_token}` }
    });
    const info = await uRes.json();
    const email = info.mail || info.userPrincipalName;
    if (!email) return res.redirect('/intranet?oauth_error=oauth_failed');
    return issueUserJwtAndRedirect(res, email, 'outlook', info.id || '');
  } catch {
    return res.redirect('/intranet?oauth_error=oauth_failed');
  }
});

// ================= RESTABLECER CONTRASEÑA (OTP WHATSAPP / ADMIN) =================
router.post('/intranet/api/forgot-password', (req, res) => {
  const identifier = String(req.body?.identifier || '').trim();
  if (!identifier) return res.status(400).json({ error: 'Ingresa tu usuario, DNI o correo vinculado' });

  db.get(
    `SELECT * FROM users WHERE LOWER(code) = LOWER(?) OR (linked_email != '' AND LOWER(linked_email) = LOWER(?))`,
    [identifier, identifier],
    async (err, user) => {
      if (err || !user) {
        return res.status(404).json({ error: 'No encontramos una cuenta con ese usuario o correo vinculado' });
      }

      const otp = String(Math.floor(100000 + Math.random() * 900000));
      const expiresAt = Date.now() + 15 * 60 * 1000;
      const hasWa = Boolean(String(user.whatsapp || '').trim());
      const channel = hasWa ? 'whatsapp' : 'admin';

      db.run(
        `INSERT INTO password_reset_tokens (user_id, otp_code, channel, expires_at) VALUES (?, ?, ?, ?)`,
        [user.id, otp, channel, expiresAt],
        async (err2) => {
          if (err2) return res.status(500).json({ error: 'No se pudo generar el código' });

          if (hasWa) {
            try {
              await sendWhatsAppNow(
                user.whatsapp,
                `🔐 *AUREA · Recuperación de Contraseña*\nHola ${user.full_name}, tu código de verificación es: *${otp}*\nVálido por 15 minutos.`
              );
              return res.json({
                ok: true,
                channel: 'whatsapp',
                message: 'Enviamos un código de 6 dígitos a tu WhatsApp registrado.'
              });
            } catch {}
          }

          db.all(`SELECT id FROM users WHERE role = 'admin'`, [], (eAdm, admins) => {
            (admins || []).forEach(adm => {
              db.run(
                `INSERT INTO notifications (user_id, type, title, body) VALUES (?, 'password_reset', ?, ?)`,
                [
                  adm.id,
                  'Solicitud de restablecimiento de clave',
                  `${user.full_name} (${user.code}) solicitó restablecer su contraseña. Código OTP temporal: ${otp}`
                ]
              );
            });
            res.json({
              ok: true,
              channel: 'admin',
              message: 'Tu solicitud fue enviada al Administrador de AUREA. Pídele tu código de 6 dígitos o que restablezca tu clave.'
            });
          });
        }
      );
    }
  );
});

router.post('/intranet/api/reset-password', (req, res) => {
  const identifier = String(req.body?.identifier || '').trim();
  const otp = String(req.body?.otp_code || '').trim();
  const newPass = String(req.body?.new_password || '');

  if (!identifier || !otp) return res.status(400).json({ error: 'Ingresa tu usuario/correo y el código de 6 dígitos' });
  if (newPass.length < 6) return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 6 caracteres' });

  db.get(
    `SELECT * FROM users WHERE LOWER(code) = LOWER(?) OR (linked_email != '' AND LOWER(linked_email) = LOWER(?))`,
    [identifier, identifier],
    (err, user) => {
      if (err || !user) return res.status(404).json({ error: 'Usuario no encontrado' });

      db.get(
        `SELECT * FROM password_reset_tokens WHERE user_id = ? AND otp_code = ? AND used = 0 ORDER BY id DESC LIMIT 1`,
        [user.id, otp],
        (eTok, tok) => {
          if (eTok || !tok) return res.status(400).json({ error: 'Código de verificación inválido' });
          if (Date.now() > Number(tok.expires_at)) return res.status(400).json({ error: 'El código expiró. Solicita uno nuevo.' });

          const hash = bcrypt.hashSync(newPass, 10);
          const hint = user.role === 'admin' ? '' : newPass;
          db.run(`UPDATE users SET password_hash = ?, plain_hint = ? WHERE id = ?`, [hash, hint, user.id], (eUpd) => {
            if (eUpd) return res.status(500).json({ error: 'No se pudo actualizar la contraseña' });
            db.run(`UPDATE password_reset_tokens SET used = 1 WHERE id = ?`, [tok.id]);
            res.json({ ok: true });
          });
        }
      );
    }
  );
});


module.exports = router;
