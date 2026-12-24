/* DC CORP · Extras UX compartidos (admin/docente y estudiante)
   1. Recientes ("Continuar donde quedaste")  2. Atajos g + letra
   3. Tema claro/oscuro en admin             4. Aviso para instalar la app */
(function () {
  'use strict';

  const isAdminPage = document.body.classList.contains('page-admin');
  const scope = isAdminPage ? 'admin' : 'student';
  const RECENTS_KEY = `dc_recents_${scope}`;
  const MAX_RECENTS = 4;
  const handlers = {};

  function esc(str) {
    return String(str || '').replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s]));
  }

  // ---------- 1. Recientes ----------
  function readRecents() {
    try {
      const list = JSON.parse(localStorage.getItem(RECENTS_KEY) || '[]');
      return Array.isArray(list) ? list : [];
    } catch { return []; }
  }

  function pushRecent(kind, id, label) {
    if (!id || !label) return;
    const list = readRecents().filter(r => !(r.kind === kind && String(r.id) === String(id)));
    list.unshift({ kind, id, label: String(label).slice(0, 80), ts: Date.now() });
    try { localStorage.setItem(RECENTS_KEY, JSON.stringify(list.slice(0, MAX_RECENTS))); } catch {}
  }

  function renderRecents() {
    const wrap = document.getElementById(`${scope}VignetteRecents`);
    const grid = document.getElementById(`${scope}VignetteRecentsGrid`);
    if (!wrap || !grid) return;
    const list = readRecents();
    if (!list.length) {
      wrap.classList.add('hidden');
      grid.innerHTML = '';
      return;
    }
    grid.innerHTML = list.map((r, i) => `
      <button type="button" class="dc-recent-chip" onclick="DcUX.openRecent(${i})">
        <span class="min-w-0">
          <span class="block font-mono-tech text-[11px] text-sky-300">${r.kind === 'aula' ? 'AULA' : 'TEMA'}</span>
          <span class="block text-sm font-semibold truncate">${esc(r.label)}</span>
        </span>
        <i class="fa-solid fa-clock-rotate-left text-xs text-sky-300 shrink-0"></i>
      </button>`).join('');
    wrap.classList.remove('hidden');
  }

  function openRecent(index) {
    const r = readRecents()[index];
    if (r && handlers[r.kind]) handlers[r.kind](r.id);
  }

  function register(kind, fn) { handlers[kind] = fn; }

  // ---------- 2. Atajos g + letra ----------
  const SHORTCUTS = {
    admin: { a: 'asistencia', m: 'materiales', e: 'entregas', g: 'alumnos', v: 'avisos', p: 'profesores', c: 'mensajes' },
    student: { m: 'materiales', a: 'asistencia', c: 'companeros', h: 'mensajes', p: 'perfil' }
  };
  let awaitingSecondKey = false;
  let secondKeyTimer = null;

  function isTyping(el) {
    if (!el) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
  }

  function goTo(section) {
    if (scope === 'admin') {
      if (section === 'profesores' && typeof isAdmin !== 'undefined' && !isAdmin) return;
      if (typeof closeMobileAdminDrawer === 'function') closeMobileAdminDrawer();
      if (typeof switchTab === 'function') switchTab(section);
    } else {
      if (typeof closeStudentVignetteMenu === 'function') closeStudentVignetteMenu();
      if (typeof switchStudentTab === 'function') switchStudentTab(section);
    }
  }

  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (isTyping(e.target)) return;
    const key = (e.key || '').toLowerCase();
    if (!awaitingSecondKey) {
      if (key === 'g') {
        awaitingSecondKey = true;
        clearTimeout(secondKeyTimer);
        secondKeyTimer = setTimeout(() => { awaitingSecondKey = false; }, 900);
      }
      return;
    }
    awaitingSecondKey = false;
    clearTimeout(secondKeyTimer);
    const section = (SHORTCUTS[scope] || {})[key];
    if (section) {
      e.preventDefault();
      goTo(section);
    }
  });

  // ---------- 3. Tema claro/oscuro (solo admin; el estudiante ya lo gestiona student.js) ----------
  const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function themeMode() { return localStorage.getItem('dc_theme_mode') || 'auto'; }

  function applyAdminTheme() {
    if (!isAdminPage) return;
    const mode = themeMode();
    const dark = mode === 'dark' || (mode === 'auto' && darkQuery && darkQuery.matches);
    document.body.classList.toggle('theme-dark', Boolean(dark));
    const btn = document.getElementById('adminThemeBtn');
    if (btn) {
      const icon = mode === 'dark' ? 'fa-moon' : (mode === 'light' ? 'fa-sun' : 'fa-circle-half-stroke');
      const label = mode === 'dark' ? 'Oscuro' : (mode === 'light' ? 'Claro' : 'Auto');
      btn.innerHTML = `<i class="fa-solid ${icon} text-[#0062d6]"></i><span>${label}</span>`;
    }
  }

  function cycleTheme() {
    if (!isAdminPage) return;
    const order = ['auto', 'light', 'dark'];
    const next = order[(order.indexOf(themeMode()) + 1) % order.length];
    try { localStorage.setItem('dc_theme_mode', next); } catch {}
    applyAdminTheme();
  }

  if (darkQuery && darkQuery.addEventListener) {
    darkQuery.addEventListener('change', () => { if (themeMode() === 'auto') applyAdminTheme(); });
  }
  applyAdminTheme();

  // ---------- 4. Instalar como app ----------
  const INSTALL_KEY = 'dc_install_dismissed';
  let deferredPrompt = null;

  function isStandalone() {
    return window.navigator.standalone === true ||
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  }

  function recentlyDismissed() {
    const ts = Number(localStorage.getItem(INSTALL_KEY) || 0);
    return ts && (Date.now() - ts) < 14 * 24 * 3600 * 1000;
  }

  function dismissInstall() {
    try { localStorage.setItem(INSTALL_KEY, String(Date.now())); } catch {}
    document.getElementById('dcInstallBanner')?.remove();
  }

  async function runInstall() {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    try { await deferredPrompt.userChoice; } catch {}
    deferredPrompt = null;
    dismissInstall();
  }

  function showInstallBanner() {
    if (document.getElementById('dcInstallBanner') || isStandalone() || recentlyDismissed()) return;
    const ua = navigator.userAgent || '';
    const isIOS = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
    const isSafari = /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(ua);
    let body;
    let action = '';
    if (deferredPrompt) {
      body = 'Ábrela como app, sin la barra del navegador.';
      action = '<button type="button" class="dc-install-btn" onclick="DcUX.install()">Instalar</button>';
    } else if (isIOS && isSafari) {
      body = 'Toca <b>Compartir</b> y luego <b>Añadir a pantalla de inicio</b>.';
    } else if (isSafari) {
      body = 'En Safari: menú <b>Archivo</b> ▸ <b>Añadir al Dock</b>.';
    } else {
      return;
    }
    const el = document.createElement('div');
    el.id = 'dcInstallBanner';
    el.className = 'dc-install-banner';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Instalar la intranet como app');
    const appLabel = (window.DcBrand && window.DcBrand.getBrand() === 'solmusic') ? 'Sol Music' : 'AUREA';
    el.innerHTML = `<p><strong>Instala ${appLabel}</strong>${body}</p>${action}
      <button type="button" class="dc-install-close" aria-label="Cerrar aviso" onclick="DcUX.dismissInstall()"><i class="fa-solid fa-xmark"></i></button>`;
    document.body.appendChild(el);
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
  });

  window.addEventListener('load', () => setTimeout(showInstallBanner, 4500));

  window.DcUX = {
    pushRecent, renderRecents, openRecent, register,
    cycleTheme, install: runInstall, dismissInstall
  };
})();
