const ua = navigator.userAgent || '';
const isAndroid = /Android/i.test(ua);
const isIOS = /iPhone|iPad|iPod/i.test(ua);
const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;

const badge = document.getElementById('deviceBadge');
const hintBox = document.getElementById('installHint');
const hintText = document.getElementById('installHintText');

if (isAndroid) {
  badge.innerHTML = '<i class="fa-brands fa-android text-emerald-600 mr-1"></i> Vista Móvil Android';
  if (!isStandalone) {
    hintText.innerHTML = 'Tip Android: toca el menú <strong>⋮</strong> de Chrome y elige <strong>"Añadir a pantalla de inicio"</strong> para usarla como app.';
    hintBox.classList.remove('hidden');
  }
} else if (isIOS) {
  badge.innerHTML = '<i class="fa-brands fa-apple mr-1"></i> Vista Móvil iOS';
  if (!isStandalone) {
    hintText.innerHTML = 'Tip iPhone: toca <strong>Compartir</strong> en Safari y elige <strong>"Agregar a inicio"</strong>.';
    hintBox.classList.remove('hidden');
  }
}

function togglePassVisibility() {
  const inp = document.getElementById('password');
  const icon = document.getElementById('eyeIcon');
  if (inp.type === 'password') {
    inp.type = 'text';
    icon.className = 'fa-regular fa-eye-slash';
  } else {
    inp.type = 'password';
    icon.className = 'fa-regular fa-eye';
  }
}

// Manejar retorno OAuth 2.0 (Google / Outlook / redirección AUREA -> Sol Music)
(function handleOAuthReturn() {
  const params = new URLSearchParams(window.location.search);
  const oauthToken = params.get('oauth_token');
  const oauthRole = params.get('role');
  const oauthName = params.get('name');
  const oauthError = params.get('oauth_error');

  if (oauthToken && oauthRole) {
    localStorage.setItem('dc_token', oauthToken);
    localStorage.setItem('dc_role', oauthRole);
    localStorage.setItem('dc_name', oauthName || 'Usuario');
    if (params.get('sector')) localStorage.setItem('dc_sector', params.get('sector'));
    if (params.get('sede')) localStorage.setItem('dc_sede', params.get('sede'));
    if (oauthRole === 'admin') window.location.replace('/intranet/hub');
    else if (oauthRole === 'teacher') window.location.replace('/intranet/panel');
    else window.location.replace('/intranet/estudiante');
    return;
  }

  const existingToken = localStorage.getItem('dc_token');
  const existingRole = localStorage.getItem('dc_role');
  if (existingToken && existingRole && !oauthError) {
    const existingSector = localStorage.getItem('dc_sector') || '';
    const curHost = String(window.location.hostname || '').toLowerCase();
    const isLocalHost = curHost === 'localhost' || curHost === '127.0.0.1';
    const isSolHost = curHost.includes('academiasolmusic') || curHost.startsWith('solmusic.');
    if ((existingRole === 'teacher' || existingSector === 'solmusic') && !isSolHost && !isLocalHost) {
      const qs = new URLSearchParams({
        oauth_token: existingToken,
        role: existingRole,
        name: localStorage.getItem('dc_name') || 'Usuario',
        sector: existingSector || 'solmusic',
        sede: localStorage.getItem('dc_sede') || 'todas'
      });
      window.location.replace('https://academiasolmusic.dccorp.lat/solmusic?' + qs.toString());
      return;
    }
    if (existingRole === 'admin') window.location.replace('/intranet/hub');
    else if (existingRole === 'teacher') window.location.replace('/intranet/panel');
    else window.location.replace('/intranet/estudiante');
    return;
  }

  if (oauthError) {
    const errBox = document.getElementById('errorBox');
    const msgs = {
      email_not_linked: 'Tu correo aún no está vinculado. Ingresa primero con tu usuario/DNI y vincúlalo en Mi Perfil.',
      google_not_configured: 'Inicio con Google pendiente de claves OAuth en el servidor (.env).',
      outlook_not_configured: 'Inicio con Outlook pendiente de claves OAuth en el servidor (.env).',
      oauth_cancelled: 'Inicio de sesión cancelado.',
      oauth_failed: 'No se pudo completar la autenticación externa.'
    };
    if (errBox) {
      errBox.textContent = msgs[oauthError] || 'Error de autenticación externa.';
      errBox.classList.remove('hidden');
    }
    history.replaceState({}, '', '/intranet');
  }
})();

function openForgotModal() {
  document.getElementById('forgotStep1')?.classList.remove('hidden');
  document.getElementById('forgotStep2')?.classList.add('hidden');
  document.getElementById('forgotMsg1')?.classList.add('hidden');
  document.getElementById('forgotMsg2')?.classList.add('hidden');
  document.getElementById('forgotPassModal')?.classList.remove('hidden');
}

function closeForgotModal() {
  document.getElementById('forgotPassModal')?.classList.add('hidden');
}

async function requestPasswordResetOtp() {
  const identifier = document.getElementById('forgotIdentifier')?.value.trim();
  const msg1 = document.getElementById('forgotMsg1');
  if (!identifier) return;
  try {
    const res = await fetch('/intranet/api/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier })
    });
    const d = await res.json();
    if (!res.ok) throw new Error(d.error || 'Error enviando código');
    document.getElementById('forgotStep1').classList.add('hidden');
    document.getElementById('forgotStep2').classList.remove('hidden');
    document.getElementById('forgotStep2Hint').textContent = d.message || 'Código enviado.';
  } catch (err) {
    if (msg1) {
      msg1.textContent = err.message;
      msg1.className = 'p-2.5 rounded-xl text-xs font-semibold bg-rose-50 text-rose-700';
      msg1.classList.remove('hidden');
    }
  }
}

async function confirmPasswordResetOtp() {
  const identifier = document.getElementById('forgotIdentifier')?.value.trim();
  const otp_code = document.getElementById('forgotOtpInput')?.value.trim();
  const new_password = document.getElementById('forgotNewPass')?.value;
  const msg2 = document.getElementById('forgotMsg2');
  try {
    const res = await fetch('/intranet/api/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, otp_code, new_password })
    });
    const d = await res.json();
    if (!res.ok) throw new Error(d.error || 'No se pudo restablecer');
    if (msg2) {
      msg2.textContent = '¡Contraseña actualizada! Ya puedes iniciar sesión.';
      msg2.className = 'p-2.5 rounded-xl text-xs font-semibold bg-emerald-50 text-emerald-800';
      msg2.classList.remove('hidden');
    }
    setTimeout(closeForgotModal, 1400);
  } catch (err) {
    if (msg2) {
      msg2.textContent = err.message;
      msg2.className = 'p-2.5 rounded-xl text-xs font-semibold bg-rose-50 text-rose-700';
      msg2.classList.remove('hidden');
    }
  }
}

document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const errorBox = document.getElementById('errorBox');
  const btn = document.getElementById('submitBtn');
  errorBox.classList.add('hidden');
  btn.disabled = true;
  btn.innerText = 'Verificando...';

  try {
    const res = await fetch('/intranet/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: document.getElementById('code').value,
        password: document.getElementById('password').value,
        brand: window.DcBrand ? window.DcBrand.getBrand() : 'aurea'
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Error al iniciar sesión');

    localStorage.setItem('dc_token', data.token);
    localStorage.setItem('dc_role', data.role);
    localStorage.setItem('dc_name', data.full_name);
    localStorage.setItem('dc_sector', data.sector || 'aurea');
    localStorage.setItem('dc_sede', data.sede || 'general');

    const host = String(window.location.hostname || '').toLowerCase();
    const isLocalHost = host === 'localhost' || host === '127.0.0.1';
    const isSolHost = host.includes('academiasolmusic') || host.startsWith('solmusic.');
    if ((data.role === 'teacher' || data.sector === 'solmusic') && !isSolHost && !isLocalHost) {
      const qs = new URLSearchParams({
        oauth_token: data.token,
        role: data.role,
        name: data.full_name || 'Usuario',
        sector: data.sector || 'solmusic',
        sede: data.sede || 'todas'
      });
      window.location.replace('https://academiasolmusic.dccorp.lat/solmusic?' + qs.toString());
      return;
    }

    if (data.role === 'admin') window.location.replace('/intranet/hub');
    else if (data.role === 'teacher') window.location.replace('/intranet/panel');
    else window.location.replace('/intranet/estudiante');
  } catch (err) {
    errorBox.innerText = err.message;
    errorBox.classList.remove('hidden');
    btn.disabled = false;
    btn.innerText = 'Ingresar a la Intranet';
  }
});
