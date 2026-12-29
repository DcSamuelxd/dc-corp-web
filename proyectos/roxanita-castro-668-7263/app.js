(function () {
  'use strict';

  var SESSION_KEY = 'rcw_session_v3';
  var OFFLINE_QUEUE_KEY = 'rcw_offline_queue_v2';
  var THEME_KEY = 'rcw_theme_v2';
  var AUTOPRINT_KEY = 'rcw_kiosk_autoprint';
  var SOUND_MUTED_KEY = 'rcw_sound_muted';
  var SOUND_VOL_KEY = 'rcw_sound_vol';

  var ROLE_LABELS = {
    presidente: 'Presidencia',
    vicepresidente: 'Vicepresidencia',
    secretaria: 'Secretaría',
    tesoreria: 'Tesorería',
    vocal: 'Vocal de Puerta',
    padres_familia: 'Padre de Familia',
    admin_soporte: 'Soporte DC Corp'
  };

  var cameraStream = null;
  var cameraTimer = null;
  var html5QrScanner = null;
  var deferredInstallPrompt = null;
  var chartA = null;
  var chartB = null;
  var currentView = 'dashboard';
  var cachedSettings = null;
  var cachedEvents = [];
  var activeEventId = null;
  var selectedBatchIds = new Set();

  function esc(v) {
    if (v === null || v === undefined) return '';
    return String(v).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }

  function money(n) {
    return 'S/ ' + Number(n || 0).toFixed(2);
  }

  function waLink(phone, text) {
    var digits = String(phone || '').replace(/\D/g, '');
    if (digits.length === 9 && digits.startsWith('9')) digits = '51' + digits;
    if (!digits) return '';
    return 'https://wa.me/' + digits + '?text=' + encodeURIComponent(text || '');
  }

  function safeIcons() {
    try { if (typeof lucide !== 'undefined') lucide.createIcons(); } catch {}
  }

  function normalizeScanInput(raw) {
    var cleaned = String(raw || '')
      .replace(/[\r\n\t\x00-\x1F\x7F]+/g, '')
      .trim()
      .replace(/['´`]/g, '-');
    // Si el QR contiene JSON
    if (cleaned.startsWith('{') && cleaned.endsWith('}')) {
      try {
        var obj = JSON.parse(cleaned);
        var val = obj.code || obj.barcode || obj.dni || obj.sticker || obj.ticket_code || '';
        if (val) cleaned = String(val).replace(/['´`]/g, '-').trim();
      } catch {}
    } else if (/^https?:\/\//i.test(cleaned)) {
      try {
        var u = new URL(cleaned);
        var q = u.searchParams.get('code') || u.searchParams.get('dni') || u.searchParams.get('verify_ticket') || '';
        if (q) cleaned = q.replace(/['´`]/g, '-').trim();
      } catch {}
    }
    return cleaned.toUpperCase();
  }

  function normalizeBarcode(raw) {
    return normalizeScanInput(raw);
  }

  function getSoundVolumeGain() {
    var lvl = localStorage.getItem(SOUND_VOL_KEY) || 'alto';
    if (lvl === 'bajo') return 0.14;
    if (lvl === 'medio') return 0.32;
    return 0.55;
  }

  function playScanTone(type) {
    if (localStorage.getItem(SOUND_MUTED_KEY) === '1') return;
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      var ctx = new Ctx();
      var vol = getSoundVolumeGain();

      function beep(freq, startOffset, durSec, wave) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = wave || 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
        gain.gain.setValueAtTime(vol, ctx.currentTime + startOffset);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startOffset + durSec);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + startOffset);
        osc.stop(ctx.currentTime + startOffset + durSec + 0.01);
      }

      if (type === 'ok') {
        // Doble tono agudo corto y nítido (880 Hz -> 1175 Hz, 90 ms c/u)
        beep(880, 0, 0.09, 'sine');
        beep(1175, 0.11, 0.09, 'sine');
      } else if (type === 'duplicate') {
        // Tono corto medio repetido (520 Hz, 140 ms)
        beep(520, 0, 0.14, 'triangle');
        beep(520, 0.18, 0.14, 'triangle');
      } else {
        // Tono grave largo (220 Hz, 380 ms)
        beep(220, 0, 0.38, 'sawtooth');
      }
    } catch {}
  }

  function playTone(kind) {
    if (kind === 'ok') return playScanTone('ok');
    if (kind === 'warn') return playScanTone('duplicate');
    return playScanTone('alert');
  }

  function showToast(msg, type) {
    var root = document.getElementById('toast-root');
    if (!root) return;
    var el = document.createElement('div');
    el.className = 'toast toast-' + (type || 'ok');
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3400);
  }

  function openModal(opts) {
    var root = document.getElementById('modal-root');
    if (!root) return;
    root.innerHTML =
      '<div class="modal-backdrop" id="rcw-modal-backdrop">' +
        '<div class="modal-box' + (opts.wide ? ' wide' : '') + '" role="dialog" aria-modal="true">' +
          '<div class="modal-head">' +
            '<h3>' + esc(opts.title || '') + '</h3>' +
            '<button type="button" class="modal-close" id="rcw-modal-close" aria-label="Cerrar">✕</button>' +
          '</div>' +
          (opts.subtitle ? '<p style="margin:0 0 14px;font-size:0.84rem;color:var(--ink-muted);">' + esc(opts.subtitle) + '</p>' : '') +
          '<div id="rcw-modal-body">' + (opts.bodyHtml || '') + '</div>' +
        '</div>' +
      '</div>';

    function close() { root.innerHTML = ''; }
    document.getElementById('rcw-modal-close').addEventListener('click', close);
    document.getElementById('rcw-modal-backdrop').addEventListener('click', function (e) {
      if (e.target.id === 'rcw-modal-backdrop') close();
    });
    safeIcons();
    if (typeof opts.onMount === 'function') opts.onMount(close);
  }

  function getSession() {
    try {
      var raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }

  function setSession(sess) {
    if (sess) localStorage.setItem(SESSION_KEY, JSON.stringify(sess));
    else localStorage.removeItem(SESSION_KEY);
  }

  async function apiFetch(endpoint, opts) {
    opts = opts || {};
    var sess = getSession();
    var headers = new Headers(opts.headers || {});
    if (sess && sess.token) headers.set('Authorization', 'Bearer ' + sess.token);
    if (!(opts.body instanceof FormData) && !headers.has('Content-Type') && opts.body) {
      headers.set('Content-Type', 'application/json');
    }
    var res = await fetch('/intranet/api/rcw' + endpoint, Object.assign({}, opts, { headers: headers }));
    var data = await res.json().catch(function () { return {}; });
    if (res.status === 401 && !endpoint.startsWith('/auth/')) {
      setSession(null);
      renderLoginState();
      throw new Error('Sesión expirada. Vuelve a iniciar sesión.');
    }
    if (!res.ok) {
      var err = new Error(data.error || ('Error HTTP ' + res.status));
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  // ==================== CÁMARAS Y MODO OFFLINE ====================
  function stopAllCameras() {
    if (cameraTimer) { clearInterval(cameraTimer); cameraTimer = null; }
    if (html5QrScanner) {
      try {
        var sc = html5QrScanner;
        html5QrScanner = null;
        sc.stop().then(function () { return sc.clear(); }).catch(function () {});
      } catch { html5QrScanner = null; }
    }
    var qrBox = document.getElementById('qr-reader-box');
    if (qrBox) qrBox.classList.add('hidden');
    if (cameraStream) {
      try { cameraStream.getTracks().forEach(function (t) { t.stop(); }); } catch {}
      cameraStream = null;
    }
    var video = document.getElementById('qr-video');
    if (video) {
      video.srcObject = null;
      video.classList.add('hidden');
    }
  }

  function getOfflineQueue() {
    try { return JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]'); } catch { return []; }
  }
  function saveOfflineQueue(q) {
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(q || []));
    updateNetworkBadges();
  }

  function updateNetworkBadges() {
    var syncBadge = document.getElementById('sync-badge');
    var qBadge = document.getElementById('offline-queue-badge');
    var online = navigator.onLine;
    if (syncBadge) {
      syncBadge.textContent = online ? 'En línea' : 'Sin conexión';
      syncBadge.className = 'sync-badge ' + (online ? 'online' : 'offline');
    }
    var qLen = getOfflineQueue().length;
    if (qBadge) {
      qBadge.textContent = qLen + ' pend.';
      qBadge.classList.toggle('hidden', qLen === 0);
    }
  }

  async function flushOfflineQueue() {
    if (!navigator.onLine || !getSession()) return;
    var q = getOfflineQueue();
    if (!q.length) return;
    var remaining = [];
    var synced = 0;
    for (var i = 0; i < q.length; i++) {
      var item = q[i];
      try {
        await apiFetch('/events/' + item.eventId + '/attendance', {
          method: 'POST',
          body: JSON.stringify({ code: item.code, mode: item.mode || 'entrada' })
        });
        synced++;
      } catch (err) {
        if (err.status === 409 || err.status === 404) {
          // Ya registrado o código inválido: no bloquear la cola
        } else {
          remaining.push(item);
        }
      }
    }
    saveOfflineQueue(remaining);
    if (synced > 0) showToast('Sincronizadas ' + synced + ' marcación(es) offline.');
  }

  // ==================== TEMA ====================
  function applySavedTheme() {
    var t = localStorage.getItem(THEME_KEY) || 'light';
    document.body.classList.toggle('theme-dark', t === 'dark');
  }

  // ==================== CONSULTA PÚBLICA DNI Y VERIFICACIÓN DE TICKET ====================
  function openPublicDniModal() {
    openModal({
      title: 'Consulta rápida por DNI',
      subtitle: 'Revisa el estado de asistencia y aportes familiares.',
      bodyHtml:
        '<form id="pub-dni-form" class="toolbar">' +
          '<input id="pub-dni-inp" class="grow mono" type="text" required placeholder="Ingresa DNI del apoderado">' +
          '<button type="submit" class="btn btn-primary">Consultar</button>' +
        '</form>' +
        '<div id="pub-dni-out"></div>',
      onMount: function () {
        document.getElementById('pub-dni-form').addEventListener('submit', async function (e) {
          e.preventDefault();
          var dni = document.getElementById('pub-dni-inp').value.trim();
          var out = document.getElementById('pub-dni-out');
          out.innerHTML = '<p style="font-size:0.84rem;color:var(--ink-muted);">Consultando...</p>';
          try {
            var res = await fetch('/intranet/api/rcw/public/consulta-dni/' + encodeURIComponent(dni));
            var d = await res.json();
            if (!res.ok) throw new Error(d.error || 'No encontrado');
            var kids = (d.hijos || []).map(function (h) {
              return esc(h.student_name) + ' (' + esc(h.level) + (h.grade_section ? ' ' + esc(h.grade_section) : '') + ')';
            }).join(', ');
            var atts = (d.asistencias || []).slice(0, 8).map(function (a) {
              return '<tr><td>' + esc(a.event_date) + '</td><td>' + esc(a.title) + '</td><td><span class="badge badge-muted">' + esc(a.status) + '</span></td></tr>';
            }).join('');
            out.innerHTML =
              '<div class="panel" style="margin-top:10px;">' +
                '<strong>' + esc(d.socio.parent_name) + '</strong> · <span class="mono">' + esc(d.socio.code) + '</span>' +
                (kids ? '<p style="margin:4px 0;font-size:0.8rem;color:var(--ink-muted);">Hijos: ' + kids + '</p>' : '') +
                '<p style="margin:6px 0 0;font-size:0.84rem;">Saldo pendiente: <strong class="mono">' + money(d.saldoPendiente) + '</strong></p>' +
              '</div>' +
              (atts ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Fecha</th><th>Evento</th><th>Estado</th></tr></thead><tbody>' + atts + '</tbody></table></div>' : '');
          } catch (err) {
            out.innerHTML = '<div class="scan-result err">' + esc(err.message) + '</div>';
          }
        });
      }
    });
  }

  function openVerifyTicketModal(prefillCode) {
    openModal({
      title: 'Verificar comprobante / ticket APAFA',
      subtitle: 'Confirma si un ticket térmico es auténtico y se encuentra vigente.',
      bodyHtml:
        '<form id="vt-form" class="toolbar">' +
          '<input id="vt-inp" class="grow mono" type="text" required placeholder="Ej: TKT-2026-0001" value="' + esc(prefillCode || '') + '">' +
          '<button type="submit" class="btn btn-primary">Verificar</button>' +
        '</form>' +
        '<div id="vt-out"></div>',
      onMount: function () {
        async function run(code) {
          var out = document.getElementById('vt-out');
          out.innerHTML = '<p style="font-size:0.84rem;color:var(--ink-muted);">Verificando...</p>';
          try {
            var res = await fetch('/intranet/api/rcw/public/verify-ticket/' + encodeURIComponent(code));
            var d = await res.json();
            if (!res.ok || !d.authentic) throw new Error(d.error || 'No encontrado');
            var t = d.ticket;
            var ok = t.status === 'vigente';
            out.innerHTML =
              '<div class="scan-result ' + (ok ? 'ok' : 'err') + '">' +
                '<strong class="mono">' + esc(t.ticket_code) + ' — ' + (ok ? 'VIGENTE / AUTÉNTICO' : 'ANULADO') + '</strong>' +
                '<p style="margin:6px 0 0;font-size:0.82rem;">Apoderado: <strong>' + esc(t.parent_name) + '</strong> (DNI ' + esc(t.dni) + ')</p>' +
                '<p style="margin:2px 0 0;font-size:0.82rem;">Total: <strong class="mono">' + money(t.total_amount) + '</strong> · Método: ' + esc(t.payment_method) + '</p>' +
                (t.void_reason ? '<p style="margin:4px 0 0;font-size:0.8rem;">Motivo anulación: ' + esc(t.void_reason) + '</p>' : '') +
              '</div>';
          } catch (err) {
            out.innerHTML = '<div class="scan-result err">' + esc(err.message) + '</div>';
          }
        }
        document.getElementById('vt-form').addEventListener('submit', function (e) {
          e.preventDefault();
          run(document.getElementById('vt-inp').value.trim());
        });
        if (prefillCode) run(prefillCode);
      }
    });
  }

  // ==================== LOGIN / SHELL ====================
  function renderLoginState() {
    stopAllCameras();
    document.getElementById('login-screen').hidden = false;
    document.getElementById('app-shell').hidden = true;
    safeIcons();
  }

  function applyRoleMenu(role) {
    document.querySelectorAll('[data-role]').forEach(function (el) {
      var allowed = String(el.getAttribute('data-role') || '').split(',').map(function (s) { return s.trim(); });
      var show = allowed.includes(role);
      var li = el.closest('li');
      if (li) li.classList.toggle('hidden', !show);
      else el.classList.toggle('hidden', !show);
    });
  }

  function enterApp() {
    var sess = getSession();
    if (!sess || !sess.user) return renderLoginState();
    var u = sess.user;
    document.getElementById('login-screen').hidden = true;
    document.getElementById('app-shell').hidden = false;
    document.getElementById('active-user').textContent = u.fullName || u.username;
    document.getElementById('active-role').textContent = ROLE_LABELS[u.role] || u.role;
    document.getElementById('sidebar-welcome').textContent = u.fullName || u.username;
    applyRoleMenu(u.role);
    updateNetworkBadges();
    flushOfflineQueue();
    navigate(u.role === 'vocal' ? 'asistencia' : (u.role === 'padres_familia' ? 'tarjeta' : (u.role === 'tesoreria' ? 'tesoreria' : 'dashboard')));
  }

  function destroyCharts() {
    if (chartA) { try { chartA.destroy(); } catch {} chartA = null; }
    if (chartB) { try { chartB.destroy(); } catch {} chartB = null; }
  }

  function navigate(view) {
    stopAllCameras();
    destroyCharts();
    currentView = view;
    document.getElementById('app-sidebar').classList.remove('open');
    document.querySelectorAll('[data-nav]').forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('data-nav') === view);
    });
    var main = document.getElementById('main-content');
    main.innerHTML = '<div class="panel"><p style="margin:0;color:var(--ink-muted);font-size:0.86rem;">Cargando...</p></div>';

    if (view === 'dashboard') renderDashboard(main);
    else if (view === 'asistencia') renderScannerView(main);
    else if (view === 'tarjeta') renderParentCardView(main, 'card');
    else if (view === 'padre_pagos') renderParentCardView(main, 'pagos');
    else if (view === 'padre_asistencias') renderParentCardView(main, 'asistencias');
    else if (view === 'stickers') renderStickersBatchView(main);
    else if (view === 'padron') renderPadronView(main);
    else if (view === 'justificaciones') renderJustificationsView(main);
    else if (view === 'tesoreria') renderTesoreriaView(main);
    else if (view === 'comunicados') renderComunicadosView(main);
    else if (view === 'reclamaciones') renderReclamacionesView(main);
    else if (view === 'configuracion') renderConfigView(main);
    else if (view === 'diagnostico') renderDiagnosticoView(main);
    else if (view === 'sistema') renderSistemaView(main);
    else if (view === 'feedback') {
      if (getSession().user.role === 'admin_soporte' && window.RcwFeedback) {
        window.RcwFeedback.renderAdminFeedbackInbox(main, {
          showToast: showToast,
          onCountChange: function (n) {
            var b = document.getElementById('fb-pending-badge');
            if (b) { b.textContent = String(n); b.classList.toggle('hidden', n === 0); }
          }
        });
      }
    }
  }

  // ==================== VISTA: DASHBOARD & KPIs POR ROL ====================
  async function renderDashboard(main) {
    var role = getSession().user.role;
    if (role === 'padres_familia') {
      return renderParentCardView(main);
    }
    try {
      var k = await apiFetch('/kpis');
      var cards = [];
      if (role === 'presidente' || role === 'vicepresidente') {
        cards = [
          { l: 'Saldo neto en caja', v: money(k.saldoNeto || 0), s: 'Ing: ' + money(k.totalIngresos || 0) + ' · Egr: ' + money(k.totalEgresos || 0), cls: 'accent-green', icon: 'landmark', go: 'tesoreria' },
          { l: 'Vouchers por validar', v: k.vouchersPendientes || 0, s: 'Compromisos hoy: ' + (k.compromisosHoy || 0), cls: (k.vouchersPendientes > 0 ? 'accent-yellow' : 'accent-green'), icon: 'badge-check', go: 'tesoreria' },
          { l: 'Familias empadronadas', v: k.totalSocios + ' / ' + k.metaFamilias, s: 'Capacidad hasta 5,000 familias', icon: 'users', pct: Math.min(100, Math.round((k.totalSocios / (k.metaFamilias || 5000)) * 100)), go: 'padron' },
          { l: 'Asistencia última Asamblea', v: k.ultimaAsamblea.pct + '%', s: k.ultimaAsamblea.title, icon: 'calendar-check', pct: k.ultimaAsamblea.pct, go: 'asistencia' },
          { l: 'Recaudación cuota anual', v: k.cuotaAnual.pct + '%', s: money(k.cuotaAnual.cobrado) + ' de ' + money(k.cuotaAnual.proyectado), icon: 'wallet', pct: k.cuotaAnual.pct, go: 'tesoreria' },
          { l: 'Multas pendientes', v: money(k.multas.pendientes), s: 'Cobradas: ' + money(k.multas.cobradas), cls: (k.multas.pendientes > 0 ? 'accent-red' : 'accent-green'), icon: 'alert-triangle', go: 'tesoreria' },
          { l: 'Aprobaciones pendientes', v: (k.justificaciones.pendientes || 0) + (k.voidRequestsPendientes || 0), s: 'Justif: ' + k.justificaciones.pendientes + ' · Anul: ' + (k.voidRequestsPendientes || 0), icon: 'clipboard-check', go: 'justificaciones' }
        ];
      } else if (role === 'secretaria') {
        cards = [
          { l: 'Familias completas', v: k.completos, s: 'Pendientes de datos: ' + k.pendientesDatos, cls: 'accent-green', icon: 'users', go: 'padron' },
          { l: 'Hermanos agrupados', v: k.hermanosAgrupados, s: 'Familias con 2+ hijos', icon: 'user-plus', go: 'padron' },
          { l: 'Stickers emitidos', v: k.stickers.emitidos, s: 'Pendientes: ' + k.stickers.pendientes + ' · Anulados: ' + k.stickers.anulados, icon: 'printer', go: 'stickers' },
          { l: 'Convocatorias activas', v: k.eventos.abiertos, s: 'Cerradas: ' + k.eventos.cerrados, icon: 'megaphone', go: 'comunicados' },
          { l: 'Justificaciones recibidas', v: k.justificaciones.recibidas, s: 'Pendientes: ' + k.justificaciones.pendientes, cls: 'accent-yellow', icon: 'file-check-2', go: 'justificaciones' },
          { l: 'Reclamos / ARCO', v: ((k.reclamaciones && k.reclamaciones.pendientes) || 0) + ((k.arco && k.arco.pendientes) || 0), s: 'Por responder', icon: 'book-open-text', go: 'reclamaciones' }
        ];
      } else if (role === 'tesoreria') {
        var byM = { Efectivo: 0, Yape: 0, Plin: 0, Transferencia: 0 };
        (k.cajaHoy || []).forEach(function (r) { byM[r.payment_method] = r.total; });
        var hoyTotal = byM.Efectivo + byM.Yape + byM.Plin + byM.Transferencia;
        cards = [
          { l: 'Ingreso de hoy', v: money(hoyTotal), s: 'Ef: ' + money(byM.Efectivo) + ' · Yape: ' + money(byM.Yape), cls: 'accent-green', icon: 'wallet', go: 'tesoreria' },
          { l: 'Saldo neto en caja', v: money(k.saldoNeto || 0), s: 'Ing: ' + money(k.totalIngresos || 0) + ' · Egr: ' + money(k.totalEgresos || 0), icon: 'landmark', go: 'tesoreria' },
          { l: 'Cuota anual acumulada', v: money(k.cuotaAnual.cobrado), s: k.cuotaAnual.pct + '% de la meta', pct: k.cuotaAnual.pct, icon: 'trending-up', go: 'tesoreria' },
          { l: 'Multas pendientes', v: money(k.multas.pendientes), s: 'Cobradas: ' + money(k.multas.cobradas), cls: (k.multas.pendientes > 0 ? 'accent-yellow' : 'accent-green'), icon: 'alert-triangle', go: 'tesoreria' },
          { l: 'Tickets hoy', v: k.ticketsHoy.emitidos, s: 'Anulados hoy: ' + k.ticketsHoy.anulados, icon: 'receipt', go: 'tesoreria' }
        ];
      } else if (role === 'vocal') {
        cards = [
          { l: 'Puntuales (evento activo)', v: k.vocalLive.puntuales, s: k.vocalLive.eventTitle || 'Sin evento abierto', cls: 'accent-green', icon: 'check-circle-2', go: 'asistencia' },
          { l: 'Tardanzas', v: k.vocalLive.tardanzas, s: 'Registradas en puerta', cls: 'accent-yellow', icon: 'clock', go: 'asistencia' },
          { l: 'Pendientes por marcar', v: k.vocalLive.pendientes, s: 'Familias habilitadas', icon: 'users', go: 'asistencia' },
          { l: 'Cola offline', v: getOfflineQueue().length, s: 'Pendientes de sincronizar', icon: 'wifi-off', go: 'diagnostico' }
        ];
      } else {
        var totalUsers = (k.usersByRole || []).reduce(function (a, b) { return a + (b.total || 0); }, 0);
        cards = [
          { l: 'Familias en BD', v: k.totalSocios, s: 'Capacidad hasta 5,000 familias', cls: 'accent-green', icon: 'database', pct: Math.min(100, Math.round((k.totalSocios / 5000) * 100)), go: 'padron' },
          { l: 'Cuentas padres activas', v: k.dniValidos !== undefined ? k.dniValidos : k.totalSocios, s: 'Falta DNI: ' + (k.sinDni || 0) + ' · Directiva: ' + totalUsers, cls: (k.sinDni > 0 ? 'accent-yellow' : 'accent-green'), icon: 'shield-check', go: 'sistema' },
          { l: 'Recaudación cuota anual', v: k.cuotaAnual.pct + '%', s: money(k.cuotaAnual.cobrado) + ' de ' + money(k.cuotaAnual.proyectado), icon: 'wallet', pct: k.cuotaAnual.pct, go: 'tesoreria' },
          { l: 'Stickers emitidos', v: k.stickers.emitidos, s: 'Pendientes: ' + k.stickers.pendientes, icon: 'printer', go: 'stickers' },
          { l: 'Tickets emitidos hoy', v: k.ticketsHoy.emitidos, s: 'Anulados: ' + k.ticketsHoy.anulados, icon: 'receipt', go: 'tesoreria' },
          { l: 'Eventos abiertos', v: k.eventos.abiertos, s: 'Cerrados: ' + k.eventos.cerrados, icon: 'calendar', go: 'asistencia' }
        ];
      }

      main.innerHTML =
        '<div class="page-head">' +
          '<div><h1>Panel Ejecutivo · ' + esc(ROLE_LABELS[role] || role) + '</h1><p>I.E. Roxanita Castro Witting (668-7263) · UGEL 01 – Cono Sur · Indicadores en tiempo real</p></div>' +
          '<div class="btn-row">' +
            (role !== 'tesoreria' ? '<button type="button" class="btn btn-primary" data-go="asistencia"><i data-lucide="scan-barcode"></i> Ir a Escáner</button>' : '') +
            (role === 'tesoreria' || role === 'presidente' ? '<button type="button" class="btn btn-gold" data-go="tesoreria"><i data-lucide="receipt"></i> Abrir Caja y Tickets</button>' : '') +
          '</div>' +
        '</div>' +
        '<div class="kpi-grid">' +
          cards.map(function (c) {
            return '<div class="kpi-card ' + (c.cls || '') + (c.go ? ' clickable' : '') + '"' + (c.go ? ' data-kpi-go="' + c.go + '"' : '') + '>' +
              '<div class="kpi-top"><span class="kpi-label">' + esc(c.l) + '</span><span class="kpi-icon-chip"><i data-lucide="' + (c.icon || 'activity') + '"></i></span></div>' +
              '<strong class="kpi-val">' + esc(c.v) + '</strong>' +
              '<span class="kpi-sub">' + esc(c.s) + '</span>' +
              (c.pct !== undefined ? '<div class="kpi-bar-track"><div class="kpi-bar-fill" style="width:' + Math.max(0, Math.min(100, c.pct)) + '%"></div></div>' : '') +
            '</div>';
          }).join('') +
        '</div>' +
        '<div class="charts-grid">' +
          '<div class="panel"><div class="panel-head"><h3>Estado del Padrón Familiar</h3></div><div class="chart-box"><canvas id="rcw-chart-a"></canvas></div></div>' +
          '<div class="panel"><div class="panel-head"><h3>Distribución de asistencias</h3></div><div class="chart-box" id="rcw-chart-b-box"><canvas id="rcw-chart-b"></canvas></div></div>' +
        '</div>';

      main.querySelectorAll('[data-go]').forEach(function (b) {
        b.addEventListener('click', function () { navigate(b.getAttribute('data-go')); });
      });
      main.querySelectorAll('[data-kpi-go]').forEach(function (card) {
        card.addEventListener('click', function () { navigate(card.getAttribute('data-kpi-go')); });
      });
      safeIcons();

      if (chartA) { chartA.destroy(); chartA = null; }
      if (chartB) { chartB.destroy(); chartB = null; }

      if (typeof Chart !== 'undefined') {
        chartA = new Chart(document.getElementById('rcw-chart-a'), {
          type: 'bar',
          data: {
            labels: ['DNI válido', 'Falta DNI', 'Con WhatsApp', 'Cuota pagada'],
            datasets: [{
              label: 'Familias',
              data: [
                k.dniValidos !== undefined ? k.dniValidos : k.totalSocios,
                k.sinDni || 0,
                k.conWhatsapp || 0,
                k.cuotaPagadaCount || 0
              ],
              backgroundColor: ['#1E5631', '#C1272D', '#25683C', '#C9973E'],
              borderRadius: 8,
              maxBarThickness: 56
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false }, tooltip: { backgroundColor: '#143B21', padding: 10, cornerRadius: 8 } },
            scales: { y: { beginAtZero: true, grid: { color: 'rgba(24,32,27,0.06)' }, border: { display: false } }, x: { grid: { display: false }, border: { display: false } } }
          }
        });
        var ast = k.asistenciasPorEstado || [];
        var astMap = {};
        ast.forEach(function (a) { astMap[a.status] = a.total; });
        var vals = [astMap.puntual || 0, astMap.tardanza || 0, astMap.falta || 0, astMap.justificado || 0];
        var hasData = vals.some(function (v) { return v > 0; });
        if (!hasData) {
          var boxB = document.getElementById('rcw-chart-b-box');
          if (boxB) {
            boxB.innerHTML =
              '<div class="chart-empty-state">' +
                '<i data-lucide="calendar-clock" style="width:28px;height:28px;opacity:0.6;"></i>' +
                '<div><strong>Aún no hay marcaciones de asistencia registradas</strong><br>Cuando inicie la próxima asamblea o faena verás la distribución aquí.</div>' +
                (role !== 'tesoreria' ? '<button type="button" class="btn btn-sm btn-primary" id="btn-empty-go-scan">Ir a Escáner</button>' : '') +
              '</div>';
            var goScanBtn = document.getElementById('btn-empty-go-scan');
            if (goScanBtn) goScanBtn.addEventListener('click', function () { navigate('asistencia'); });
            safeIcons();
          }
        } else {
          chartB = new Chart(document.getElementById('rcw-chart-b'), {
            type: 'doughnut',
            data: {
              labels: ['Puntual', 'Tardanza', 'Falta', 'Justificado'],
              datasets: [{ data: vals, backgroundColor: ['#1E5631', '#C9973E', '#C1272D', '#526056'], borderWidth: 0 }]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              cutout: '72%',
              plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, usePointStyle: true, padding: 14 } }, tooltip: { backgroundColor: '#143B21', padding: 10, cornerRadius: 8 } }
            }
          });
        }
      }
    } catch (err) {
      main.innerHTML = '<div class="scan-result err">' + esc(err.message) + '</div>';
    }
  }

  // ==================== VISTA: ESCÁNER DUAL (QR + PISTOLA USB HID) ====================
  async function renderScannerView(main) {
    var role = getSession().user.role;
    try {
      var evRes = await apiFetch('/events');
      cachedEvents = evRes.events || [];
      if (!activeEventId && cachedEvents.length) {
        var openEv = cachedEvents.find(function (e) { return e.status === 'abierto'; });
        activeEventId = openEv ? openEv.id : cachedEvents[0].id;
      }
      var currentEv = cachedEvents.find(function (e) { return Number(e.id) === Number(activeEventId); }) || null;
      var canManageEvents = ['presidente', 'secretaria', 'admin_soporte'].includes(role);
      var isPres = role === 'presidente';

      main.innerHTML =
        '<div class="page-head">' +
          '<div><h1>Escáner y Control en Puerta</h1><p>Pistola USB HID (Code 128), cámara QR o respaldo por DNI.</p></div>' +
          '<div class="btn-row">' +
            '<button type="button" class="btn" id="btn-patio-mode"><i data-lucide="sun"></i> ' + (document.body.classList.contains('patio-mode') ? 'Salir Modo Patio' : 'Modo Patio') + '</button>' +
            (canManageEvents ? '<button type="button" class="btn btn-primary" id="btn-new-event"><i data-lucide="calendar-plus"></i> Nuevo evento</button>' : '') +
            (currentEv && currentEv.status === 'abierto' && canManageEvents ? '<button type="button" class="btn btn-danger" id="btn-close-event"><i data-lucide="lock"></i> Cerrar evento</button>' : '') +
            (currentEv && currentEv.status === 'cerrado' && isPres ? '<button type="button" class="btn btn-gold" id="btn-reopen-event"><i data-lucide="unlock"></i> Reabrir evento</button>' : '') +
            (currentEv && canManageEvents ? '<button type="button" class="btn" id="btn-acta-event"><i data-lucide="file-text"></i> Acta PDF/Excel</button>' : '') +
          '</div>' +
        '</div>' +
        (!cachedEvents.length
          ? '<div class="panel" style="text-align:center;padding:32px;">' +
              '<h3>Aún no hay faenas ni asambleas creadas</h3>' +
              '<p style="color:var(--ink-muted);font-size:0.86rem;">Crea tu primera convocatoria para habilitar el escáner en puerta.</p>' +
              (canManageEvents ? '<button type="button" class="btn btn-primary" id="btn-empty-new-ev"><i data-lucide="calendar-plus"></i> Crear primera faena</button>' : '') +
            '</div>'
          : '<div class="toolbar">' +
              '<select id="scan-event-sel" class="grow">' +
                cachedEvents.map(function (e) {
                  return '<option value="' + e.id + '"' + (Number(e.id) === Number(activeEventId) ? ' selected' : '') + '>' +
                    esc(e.event_date) + ' · ' + esc(e.title) + ' (' + (e.status === 'cerrado' ? 'CERRADO' : 'ABIERTO') + ')' +
                  '</option>';
                }).join('') +
              '</select>' +
              '<button type="button" class="usb-focus-pill paused" id="usb-focus-pill"><i data-lucide="scan-barcode"></i><span>Lector USB en pausa</span></button>' +
              '<button type="button" class="btn" id="btn-sound-mute"><i data-lucide="' + (localStorage.getItem(SOUND_MUTED_KEY) === '1' ? 'volume-x' : 'volume-2') + '"></i> ' + (localStorage.getItem(SOUND_MUTED_KEY) === '1' ? 'Silencio' : 'Sonido') + '</button>' +
              '<select id="scan-vol-select" class="btn btn-sm" aria-label="Volumen de audio">' +
                '<option value="bajo"' + ((localStorage.getItem(SOUND_VOL_KEY) || 'alto') === 'bajo' ? ' selected' : '') + '>Vol: Bajo</option>' +
                '<option value="medio"' + ((localStorage.getItem(SOUND_VOL_KEY) || 'alto') === 'medio' ? ' selected' : '') + '>Vol: Medio</option>' +
                '<option value="alto"' + ((localStorage.getItem(SOUND_VOL_KEY) || 'alto') === 'alto' ? ' selected' : '') + '>Vol: Alto</option>' +
              '</select>' +
              '<button type="button" class="btn" id="btn-sync-offline"><i data-lucide="refresh-cw"></i> Sincronizar cola (' + getOfflineQueue().length + ')</button>' +
            '</div>' +
            '<div class="scanner-grid">' +
              '<div class="panel">' +
                '<div class="panel-head"><h3>Marcar asistencia (Pistola USB / QR / DNI)</h3>' +
                  (currentEv && currentEv.status === 'cerrado' ? '<span class="badge badge-red">CERRADO Y BLOQUEADO</span>' : '<span class="badge badge-green">ABIERTO</span>') +
                '</div>' +
                '<form id="scan-form">' +
                  '<input id="scan-input" class="scanner-input" type="text" autocomplete="off" placeholder="Escanea código RCW-26-XXXX o ingresa DNI + Enter">' +
                  '<div class="btn-row" style="margin-top:10px;">' +
                    '<button type="submit" class="btn btn-primary"><i data-lucide="check-circle-2"></i> Registrar</button>' +
                    '<button type="button" class="btn" id="btn-toggle-cam"><i data-lucide="camera"></i> Cámara QR</button>' +
                  '</div>' +
                '</form>' +
                '<div id="qr-reader-box" class="hidden" style="margin-top:10px;max-width:360px;border-radius:10px;overflow:hidden;"></div>' +
                '<video id="qr-video" class="hidden" playsinline muted></video>' +
                '<div id="scan-feedback"></div>' +
              '</div>' +
              '<div class="panel">' +
                '<div class="panel-head"><h3>Últimos ingresos en vivo</h3></div>' +
                '<div id="scan-live-list" class="table-wrap"></div>' +
              '</div>' +
            '</div>');

      safeIcons();

      function triggerPatioFlash(kind) {
        document.body.classList.remove('patio-flash-ok', 'patio-flash-warn', 'patio-flash-err');
        void document.body.offsetWidth;
        document.body.classList.add('patio-flash-' + kind);
        try {
          if (navigator.vibrate) navigator.vibrate(kind === 'err' ? [120, 60, 120] : (kind === 'warn' ? [80, 40, 80] : 70));
        } catch {}
      }

      document.getElementById('btn-patio-mode').addEventListener('click', function () {
        var on = document.body.classList.toggle('patio-mode');
        this.innerHTML = '<i data-lucide="sun"></i> ' + (on ? 'Salir Modo Patio' : 'Modo Patio');
        safeIcons();
      });

      var emptyNewBtn = document.getElementById('btn-empty-new-ev');
      if (emptyNewBtn) {
        emptyNewBtn.addEventListener('click', function () {
          var topBtn = document.getElementById('btn-new-event');
          if (topBtn) topBtn.click();
        });
      }

      if (document.getElementById('btn-new-event')) {
        document.getElementById('btn-new-event').addEventListener('click', function () {
          openModal({
            title: 'Convocar nuevo evento',
            bodyHtml:
              '<form id="ev-form">' +
                '<div class="field"><label>Tipo</label><select id="ev-type"><option value="Asamblea APAFA">Asamblea APAFA</option><option value="Faena comunal">Faena comunal</option></select></div>' +
                '<div class="field"><label>Título *</label><input id="ev-title" required placeholder="Ej: Asamblea General Q1"></div>' +
                '<div class="grid-2">' +
                  '<div class="field"><label>Fecha *</label><input id="ev-date" type="date" required value="' + new Date().toISOString().slice(0, 10) + '"></div>' +
                  '<div class="field"><label>Hora inicio</label><input id="ev-time" type="time" value="08:00"></div>' +
                '</div>' +
                '<div class="field"><label>Lugar</label><input id="ev-loc" value="Local institucional, Huertos de Manchay"></div>' +
                '<div class="btn-row" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">Crear evento</button></div>' +
              '</form>',
            onMount: function (close) {
              document.getElementById('ev-form').addEventListener('submit', async function (e) {
                e.preventDefault();
                try {
                  var r = await apiFetch('/events', {
                    method: 'POST',
                    body: JSON.stringify({
                      type: document.getElementById('ev-type').value,
                      title: document.getElementById('ev-title').value,
                      event_date: document.getElementById('ev-date').value,
                      start_time: document.getElementById('ev-time').value,
                      location: document.getElementById('ev-loc').value
                    })
                  });
                  activeEventId = r.id;
                  close();
                  showToast('Evento creado correctamente.');
                  renderScannerView(main);
                } catch (err) { showToast(err.message, 'err'); }
              });
            }
          });
        });
      }

      if (!cachedEvents.length) return;

      var inp = document.getElementById('scan-input');
      var pill = document.getElementById('usb-focus-pill');
      function updateFocusPill(focused) {
        if (!pill) return;
        pill.className = 'usb-focus-pill ' + (focused ? 'active' : 'paused');
        pill.innerHTML = '<i data-lucide="scan-barcode"></i><span>' + (focused ? 'Lector USB activo' : 'En pausa — clic para reactivar') + '</span>';
        safeIcons();
      }
      if (inp) {
        inp.addEventListener('focus', function () { updateFocusPill(true); });
        inp.addEventListener('blur', function () { updateFocusPill(false); });
        inp.focus();
      }
      if (pill && inp) {
        pill.addEventListener('click', function () { inp.focus(); });
      }

      document.getElementById('scan-event-sel').addEventListener('change', function () {
        activeEventId = Number(this.value);
        renderScannerView(main);
      });

      document.getElementById('btn-sync-offline').addEventListener('click', async function () {
        await flushOfflineQueue();
        loadLiveList();
        this.innerHTML = '<i data-lucide="refresh-cw"></i> Sincronizar cola (' + getOfflineQueue().length + ')';
        safeIcons();
      });

      var muteBtn = document.getElementById('btn-sound-mute');
      if (muteBtn) {
        muteBtn.addEventListener('click', function () {
          var muted = localStorage.getItem(SOUND_MUTED_KEY) === '1';
          localStorage.setItem(SOUND_MUTED_KEY, muted ? '0' : '1');
          this.innerHTML = '<i data-lucide="' + (muted ? 'volume-2' : 'volume-x') + '"></i> ' + (muted ? 'Sonido' : 'Silencio');
          safeIcons();
          if (muted) playScanTone('ok');
        });
      }
      var volSel = document.getElementById('scan-vol-select');
      if (volSel) {
        volSel.addEventListener('change', function () {
          localStorage.setItem(SOUND_VOL_KEY, this.value);
          playScanTone('ok');
        });
      }

      async function loadLiveList() {
        if (!activeEventId) return;
        try {
          var res = await apiFetch('/events/' + activeEventId + '/attendance');
          var rows = (res.attendance || []).slice(0, 15);
          var el = document.getElementById('scan-live-list');
          if (!el) return;
          el.innerHTML = rows.length
            ? '<table class="data-table"><thead><tr><th>Apoderado</th><th>Hora</th><th>Estado</th></tr></thead><tbody>' +
              rows.map(function (r) {
                var badgeCls = r.status === 'puntual' ? 'badge-green' : (r.status === 'tardanza' ? 'badge-yellow' : (r.status === 'falta' ? 'badge-red' : 'badge-blue'));
                var timeStr = r.created_at ? String(r.created_at).slice(11, 16) : '';
                return '<tr><td><strong>' + esc(r.parent_name) + '</strong><br><span class="mono" style="font-size:0.7rem;color:var(--ink-soft);">' + esc(r.barcode || r.code) + '</span></td>' +
                  '<td class="mono">' + esc(timeStr) + '</td>' +
                  '<td><span class="badge ' + badgeCls + '">' + esc(r.status) + '</span></td></tr>';
              }).join('') +
              '</tbody></table>'
            : '<p style="font-size:0.82rem;color:var(--ink-muted);">Aún no hay marcaciones en este evento.</p>';
        } catch {}
      }

      async function submitCode(rawCode) {
        var code = normalizeBarcode(rawCode);
        if (!code || !activeEventId) return;
        var fb = document.getElementById('scan-feedback');
        try {
          var res = await apiFetch('/events/' + activeEventId + '/attendance', {
            method: 'POST',
            body: JSON.stringify({ code: code, mode: 'entrada' })
          });
          var d = res.deuda || {};
          if (d.saldoPendiente > 0) playScanTone('alert');
          else playScanTone('ok');
          triggerPatioFlash(d.saldoPendiente > 0 || res.status === 'tardanza' ? 'warn' : 'ok');
          var debtHtml = d.saldoPendiente > 0
            ? '<span class="badge badge-yellow">' + (d.cuotaPendiente > 0 ? 'Pendiente cuota · ' : '') + 'Debe ' + money(d.multasPendientes || d.saldoPendiente) + '</span>'
            : '<span class="badge badge-green">Al día</span>';
          fb.innerHTML =
            '<div class="scan-result ' + (res.status === 'tardanza' ? 'warn' : 'ok') + '">' +
              '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">' +
                '<div><strong>' + esc(res.socio.parent_name) + ' — ' + esc(res.status.toUpperCase()) + '</strong> ' + debtHtml + '</div>' +
                '<button type="button" class="btn btn-sm" id="btn-undo-scan">Deshacer (5s)</button>' +
              '</div>' +
              '<p style="margin:4px 0 0;font-size:0.78rem;">DNI <span class="mono">' + esc(res.socio.dni) + '</span> · Sticker <span class="mono">' + esc(res.socio.barcode || res.socio.code) + '</span></p>' +
            '</div>';
          var undoBtn = document.getElementById('btn-undo-scan');
          var secsLeft = 5;
          var undoTimer = setInterval(function () {
            secsLeft--;
            if (!document.getElementById('btn-undo-scan')) { clearInterval(undoTimer); return; }
            if (secsLeft <= 0) {
              clearInterval(undoTimer);
              undoBtn.remove();
            } else {
              undoBtn.textContent = 'Deshacer (' + secsLeft + 's)';
            }
          }, 1000);
          if (undoBtn) {
            undoBtn.addEventListener('click', async function () {
              clearInterval(undoTimer);
              try {
                await apiFetch('/events/' + activeEventId + '/attendance/' + res.id, { method: 'DELETE' });
                fb.innerHTML = '<div class="scan-result">Marcación deshecha correctamente.</div>';
                loadLiveList();
              } catch (uErr) { showToast(uErr.message, 'err'); }
            });
          }
          loadLiveList();
        } catch (err) {
          if (!navigator.onLine) {
            var q = getOfflineQueue();
            q.push({ eventId: activeEventId, code: code, mode: 'entrada', queuedAt: new Date().toISOString() });
            saveOfflineQueue(q);
            playTone('warn');
            triggerPatioFlash('warn');
            fb.innerHTML = '<div class="scan-result warn"><strong>Guardado sin conexión</strong> — Se sincronizará automáticamente al recuperar señal (<span class="mono">' + esc(code) + '</span>).</div>';
            return;
          }
          if (err.data && err.data.duplicate) playScanTone('duplicate');
          else playScanTone('alert');
          triggerPatioFlash(err.data && err.data.duplicate ? 'warn' : 'err');
          var extra = '';
          if (err.data && err.data.duplicate && err.data.socio) {
            extra = '<p style="margin:4px 0 0;font-size:0.78rem;">' + esc(err.data.socio.parent_name) + ' · Primera marca: <strong class="mono">' + esc(err.data.firstScanAt) + '</strong> (' + esc(err.data.markedBy || 'puerta') + ')</p>';
          }
          fb.innerHTML = '<div class="scan-result err"><strong>' + esc(err.message) + '</strong>' + extra + '</div>';
        } finally {
          inp.value = '';
          inp.focus();
        }
      }

      document.getElementById('scan-form').addEventListener('submit', function (e) {
        e.preventDefault();
        submitCode(inp.value);
      });

      document.getElementById('btn-toggle-cam').addEventListener('click', async function () {
        if (cameraStream || html5QrScanner) { stopAllCameras(); return; }
        if (window.Html5Qrcode && document.getElementById('qr-reader-box')) {
          try {
            var qrBox = document.getElementById('qr-reader-box');
            qrBox.classList.remove('hidden');
            html5QrScanner = new window.Html5Qrcode('qr-reader-box');
            var lastQr = '';
            await html5QrScanner.start(
              { facingMode: 'environment' },
              { fps: 10, qrbox: { width: 220, height: 220 } },
              function (decodedText) {
                if (decodedText && decodedText !== lastQr) {
                  lastQr = decodedText;
                  submitCode(decodedText);
                  setTimeout(function () { lastQr = ''; }, 2500);
                }
              },
              function () {}
            );
            return;
          } catch {
            stopAllCameras();
          }
        }
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          showToast('Cámara no soportada en este navegador', 'err');
          return;
        }
        try {
          var stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
          cameraStream = stream;
          var video = document.getElementById('qr-video');
          video.srcObject = stream;
          video.classList.remove('hidden');
          await video.play();
          if ('BarcodeDetector' in window) {
            var detector = new window.BarcodeDetector({ formats: ['qr_code', 'code_128', 'code_39'] });
            var lastVal = '';
            cameraTimer = setInterval(async function () {
              if (!cameraStream) return;
              try {
                var codes = await detector.detect(video);
                if (codes && codes[0] && codes[0].rawValue && codes[0].rawValue !== lastVal) {
                  lastVal = codes[0].rawValue;
                  submitCode(lastVal);
                  setTimeout(function () { lastVal = ''; }, 2500);
                }
              } catch {}
            }, 450);
          } else {
            showToast('Navegador sin BarcodeDetector nativo: usa lector USB o ingreso por DNI.', 'warn');
          }
        } catch {
          showToast('No se pudo activar la cámara QR.', 'err');
        }
      });

      if (document.getElementById('btn-close-event')) {
        document.getElementById('btn-close-event').addEventListener('click', async function () {
          if (!confirm('¿Cerrar y bloquear este evento? Se generarán multas automáticas para las familias sin asistencia ni justificación aprobada.')) return;
          try {
            var r = await apiFetch('/events/' + activeEventId + '/close', { method: 'POST' });
            showToast('Evento cerrado. Asistentes: ' + r.asistentes + ', Faltas/multas: ' + r.faltos);
            renderScannerView(main);
          } catch (err) { showToast(err.message, 'err'); }
        });
      }

      if (document.getElementById('btn-reopen-event')) {
        document.getElementById('btn-reopen-event').addEventListener('click', function () {
          openModal({
            title: 'Reabrir evento cerrado (Presidencia)',
            subtitle: 'Esta acción queda registrada en la auditoría institucional.',
            bodyHtml:
              '<form id="reopen-form">' +
                '<div class="field"><label>Motivo obligatorio *</label><textarea id="reopen-reason" rows="3" required minlength="5" placeholder="Ej: Error de hora límite en puerta"></textarea></div>' +
                '<div class="btn-row" style="justify-content:flex-end;"><button type="submit" class="btn btn-gold">Confirmar reapertura</button></div>' +
              '</form>',
            onMount: function (close) {
              document.getElementById('reopen-form').addEventListener('submit', async function (e) {
                e.preventDefault();
                try {
                  await apiFetch('/events/' + activeEventId + '/reopen', {
                    method: 'POST',
                    body: JSON.stringify({ reason: document.getElementById('reopen-reason').value })
                  });
                  close();
                  showToast('Evento reabierto.');
                  renderScannerView(main);
                } catch (err) { showToast(err.message, 'err'); }
              });
            }
          });
        });
      }

      if (document.getElementById('btn-acta-event')) {
        document.getElementById('btn-acta-event').addEventListener('click', async function () {
          try {
            var data = await apiFetch('/events/' + activeEventId + '/acta');
            openModal({
              title: 'Acta de Asamblea / Faena',
              subtitle: data.event.title + ' · Quórum: ' + data.quorum.pctAsistencia + '%',
              bodyHtml:
                '<div class="kpi-grid">' +
                  '<div class="kpi-card"><span class="kpi-label">Presentes</span><strong class="kpi-val">' + data.quorum.presentes + '</strong></div>' +
                  '<div class="kpi-card"><span class="kpi-label">Tardanzas</span><strong class="kpi-val">' + data.quorum.tardanzas + '</strong></div>' +
                  '<div class="kpi-card"><span class="kpi-label">Faltas</span><strong class="kpi-val">' + data.quorum.faltas + '</strong></div>' +
                '</div>' +
                '<div class="btn-row" style="justify-content:flex-end;">' +
                  '<button type="button" class="btn" id="acta-xls"><i data-lucide="file-spreadsheet"></i> Exportar Excel</button>' +
                  '<button type="button" class="btn btn-primary" id="acta-pdf"><i data-lucide="printer"></i> Imprimir / PDF</button>' +
                '</div>',
              onMount: function (close) {
                document.getElementById('acta-xls').addEventListener('click', function () { window.RcwImporter.exportActaExcel(data); });
                document.getElementById('acta-pdf').addEventListener('click', function () { close(); window.RcwPrint.printActaAsamblea(data); });
              }
            });
          } catch (err) { showToast(err.message, 'err'); }
        });
      }

      loadLiveList();
    } catch (err) {
      main.innerHTML = '<div class="scan-result err">' + esc(err.message) + '</div>';
    }
  }

  // ==================== VISTA: PADRÓN (HASTA 5,000 FAMILIAS) ====================
  function copyTextWithToast(text, label) {
    var val = String(text || '').trim();
    if (!val) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(val).then(function () {
        showToast((label || 'Texto') + ' copiado: ' + val);
      }).catch(function () {
        showToast((label || 'Texto') + ': ' + val, 'warn');
      });
    } else {
      var ta = document.createElement('textarea');
      ta.value = val;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); showToast((label || 'Texto') + ' copiado: ' + val); } catch { showToast(val, 'warn'); }
      ta.remove();
    }
  }

  function renderTableSkeleton(rowsCount) {
    var n = rowsCount || 6;
    var html = '<div class="skeleton-stack">';
    for (var i = 0; i < n; i++) html += '<div class="skeleton-row"></div>';
    return html + '</div>';
  }

  function openSocioQrBarcodeModal(socio) {
    var codeVal = String(socio.barcode || socio.code || socio.dni || '').trim();
    openModal({
      title: 'Identificación QR y Código de Barras',
      subtitle: 'Escaneable directamente desde la pantalla · Zona de silencio blanca.',
      bodyHtml:
        '<div class="qr-preview-card">' +
          '<img class="qr-preview-crest" src="assets/logo-rcw-color.png?v=20261229o" alt="Escudo I.E. Roxanita Castro Witting">' +
          '<p class="qr-preview-title">I.E. Roxanita Castro Witting · 668-7263</p>' +
          '<p class="qr-preview-name">' + esc(socio.parent_name || '') + '</p>' +
          '<div class="qr-preview-meta mono">DNI: ' + esc(socio.dni || '—') + ' · ID: <strong>' + esc(codeVal) + '</strong></div>' +
          '<div class="qr-preview-box"><div id="qr-preview-box"></div></div>' +
          '<div class="barcode-preview-wrap"><svg id="barcode-preview-svg"></svg></div>' +
        '</div>' +
        '<div class="btn-row" style="justify-content:center;margin-top:14px;">' +
          '<button type="button" class="btn" id="btn-qr-copy"><i data-lucide="copy"></i> Copiar ID</button>' +
          '<button type="button" class="btn btn-gold" id="btn-qr-png"><i data-lucide="download"></i> Descargar PNG</button>' +
          '<button type="button" class="btn btn-primary" id="btn-qr-print"><i data-lucide="printer"></i> Imprimir carné</button>' +
        '</div>',
      onMount: function () {
        var qrBox = document.getElementById('qr-preview-box');
        if (qrBox && typeof QRCode !== 'undefined') {
          new QRCode(qrBox, { text: codeVal, width: 176, height: 176, correctLevel: QRCode.CorrectLevel.M });
        }
        var svgEl = document.getElementById('barcode-preview-svg');
        if (svgEl && typeof JsBarcode !== 'undefined') {
          try {
            JsBarcode(svgEl, codeVal, { format: 'CODE128', width: 1.9, height: 56, displayValue: true, fontSize: 13, margin: 8, background: '#FFFFFF', lineColor: '#18201B' });
          } catch {}
        }
        document.getElementById('btn-qr-copy').addEventListener('click', function () {
          copyTextWithToast(codeVal, 'ID');
        });
        document.getElementById('btn-qr-print').addEventListener('click', function () {
          if (window.RcwPrint && typeof window.RcwPrint.printBatchA4Cards === 'function') {
            window.RcwPrint.printBatchA4Cards([socio]);
          } else {
            window.print();
          }
        });
        document.getElementById('btn-qr-png').addEventListener('click', function () {
          try {
            var canvas = document.createElement('canvas');
            canvas.width = 640;
            canvas.height = 760;
            var ctx = canvas.getContext('2d');
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.strokeStyle = '#1E5631';
            ctx.lineWidth = 8;
            ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);
            ctx.fillStyle = '#1E5631';
            ctx.font = 'bold 24px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('I.E. ROXANITA CASTRO WITTING (668-7263)', canvas.width / 2, 74);
            ctx.fillStyle = '#526056';
            ctx.font = '18px sans-serif';
            ctx.fillText('CARNÉ FAMILIAR APAFA', canvas.width / 2, 106);
            ctx.fillStyle = '#18201B';
            ctx.font = 'bold 28px sans-serif';
            ctx.fillText(String(socio.parent_name || '').slice(0, 34), canvas.width / 2, 160);
            ctx.fillStyle = '#526056';
            ctx.font = '20px monospace';
            ctx.fillText('DNI: ' + (socio.dni || '—') + '  ·  ID: ' + codeVal, canvas.width / 2, 198);

            var triggerDownload = function () {
              var a = document.createElement('a');
              a.download = 'carne_' + codeVal.replace(/[^A-Za-z0-9_-]/g, '') + '.png';
              a.href = canvas.toDataURL('image/png');
              a.click();
              showToast('Carné PNG descargado.');
            };

            var drawBarcodeAndFinish = function () {
              if (!svgEl) { triggerDownload(); return; }
              var xml = new XMLSerializer().serializeToString(svgEl);
              var svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
              var url = URL.createObjectURL(svgBlob);
              var bImg = new Image();
              bImg.onload = function () {
                var bw = Math.min(500, bImg.width || 440);
                var bh = Math.round((bImg.height || 100) * (bw / (bImg.width || 440)));
                ctx.drawImage(bImg, (canvas.width - bw) / 2, 540, bw, Math.min(160, bh));
                URL.revokeObjectURL(url);
                triggerDownload();
              };
              bImg.onerror = function () { URL.revokeObjectURL(url); triggerDownload(); };
              bImg.src = url;
            };

            var qrImg = qrBox ? qrBox.querySelector('img') : null;
            var qrCanvas = qrBox ? qrBox.querySelector('canvas') : null;
            if (qrCanvas) {
              ctx.drawImage(qrCanvas, (canvas.width - 280) / 2, 232, 280, 280);
              drawBarcodeAndFinish();
            } else if (qrImg && qrImg.src) {
              var img = new Image();
              img.onload = function () {
                ctx.drawImage(img, (canvas.width - 280) / 2, 232, 280, 280);
                drawBarcodeAndFinish();
              };
              img.onerror = drawBarcodeAndFinish;
              img.src = qrImg.src;
            } else {
              drawBarcodeAndFinish();
            }
          } catch {
            showToast('No se pudo generar la imagen PNG.', 'err');
          }
        });
        safeIcons();
      }
    });
  }

  function initScrollTopAndShortcuts() {
    if (!document.getElementById('btn-scroll-top')) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'btn-scroll-top';
      btn.className = 'btn-scroll-top';
      btn.setAttribute('aria-label', 'Volver arriba');
      btn.innerHTML = '<i data-lucide="arrow-up" aria-hidden="true"></i>';
      document.body.appendChild(btn);
      var mainEl = document.getElementById('main-content');
      var toggleBtn = function () {
        var top = Math.max(window.scrollY || 0, mainEl ? mainEl.scrollTop : 0);
        btn.classList.toggle('show', top > 320);
      };
      window.addEventListener('scroll', toggleBtn, { passive: true });
      if (mainEl) mainEl.addEventListener('scroll', toggleBtn, { passive: true });
      btn.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        if (mainEl) mainEl.scrollTo({ top: 0, behavior: 'smooth' });
      });
      safeIcons();
    }
    if (!window.__rcwSlashBound) {
      window.__rcwSlashBound = true;
      document.addEventListener('keydown', function (e) {
        if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
        var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable)) return;
        var target = document.getElementById('pad-search') || document.getElementById('sys-parents-search');
        if (target) {
          e.preventDefault();
          target.focus();
          target.select();
        }
      });
    }
  }

  function openEditSocioModal(socio, onSaved) {
    openModal({
      title: 'Editar DNI / Datos de familia',
      subtitle: 'Código: ' + (socio.code || '—') + ' · El DNI válido se usa como usuario y clave inicial.',
      bodyHtml:
        '<form id="edit-soc-form">' +
          '<div class="grid-2">' +
            '<div class="field"><label>DNI (usuario de acceso) *</label><input id="es-dni" class="mono" required value="' + esc(socio.dni || '') + '"></div>' +
            '<div class="field"><label>Teléfono / WhatsApp</label><input id="es-phone" value="' + esc(socio.phone || '') + '" placeholder="987654321"></div>' +
          '</div>' +
          '<div class="field"><label>Nombre completo apoderado *</label><input id="es-name" required value="' + esc(socio.parent_name || '') + '"></div>' +
          '<div class="grid-2">' +
            '<div class="field"><label>Ocupación</label><input id="es-occ" value="' + esc(socio.occupation || '') + '"></div>' +
            '<div class="field"><label>Estado</label><select id="es-status">' +
              '<option value="Habilitado"' + (socio.status === 'Habilitado' ? ' selected' : '') + '>Habilitado</option>' +
              '<option value="Suspendido"' + (socio.status === 'Suspendido' ? ' selected' : '') + '>Suspendido</option>' +
              '<option value="Retirado"' + (socio.status === 'Retirado' ? ' selected' : '') + '>Retirado</option>' +
            '</select></div>' +
          '</div>' +
          '<div class="btn-row" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">Guardar cambios</button></div>' +
        '</form>',
      onMount: function (close) {
        document.getElementById('edit-soc-form').addEventListener('submit', async function (e) {
          e.preventDefault();
          try {
            await apiFetch('/socios/' + socio.id, {
              method: 'PUT',
              body: JSON.stringify({
                dni: document.getElementById('es-dni').value.trim(),
                parent_name: document.getElementById('es-name').value.trim(),
                phone: document.getElementById('es-phone').value.trim(),
                occupation: document.getElementById('es-occ').value.trim(),
                status: document.getElementById('es-status').value
              })
            });
            close();
            showToast('Datos de familia actualizados.');
            if (typeof onSaved === 'function') onSaved();
          } catch (err) { showToast(err.message, 'err'); }
        });
      }
    });
  }

  async function renderPadronView(main) {
    var role = getSession().user.role;
    var canEdit = ['presidente', 'vicepresidente', 'admin_soporte'].includes(role);
    var canCreate = canEdit || role === 'vocal';
    var page = 1;
    var limit = 50;
    var query = '';
    var level = '';
    var dniFilter = '';

    main.innerHTML =
      '<div class="page-head">' +
        '<div><h1>Padrón y Familias</h1><p>Optimizado para hasta 5,000 familias · Atajo <kbd>/</kbd> para buscar al instante.</p></div>' +
        '<div class="btn-row">' +
          (role === 'secretaria' ? '<span class="badge badge-yellow">Modo consulta (solo lectura)</span>' : '') +
          (canEdit ? '<button type="button" class="btn" id="btn-bulk-import"><i data-lucide="file-spreadsheet"></i> Importar Excel/CSV</button>' : '') +
          (canCreate ? '<button type="button" class="btn btn-primary" id="btn-new-socio"><i data-lucide="user-plus"></i> Nueva familia</button>' : '') +
        '</div>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="filter-chips" id="pad-chips">' +
          '<button type="button" class="filter-chip active" data-chip-dni="">Todos <span class="chip-count" id="chip-cnt-all">—</span></button>' +
          '<button type="button" class="filter-chip" data-chip-dni="valid">Con DNI válido <span class="chip-count" id="chip-cnt-valid">—</span></button>' +
          '<button type="button" class="filter-chip" data-chip-dni="pending">Falta DNI <span class="chip-count" id="chip-cnt-pending">—</span></button>' +
        '</div>' +
        '<div class="toolbar">' +
          '<input type="search" id="pad-search" class="grow" placeholder="Buscar por apoderado, DNI, código, sticker o estudiante... (tecla /)">' +
          '<select id="pad-dni-filter"><option value="">Todos los DNIs</option><option value="valid">Con DNI válido</option><option value="pending">Falta DNI (PEND)</option></select>' +
          '<select id="pad-level"><option value="">Todos los niveles</option><option value="Inicial 668">Inicial 668</option><option value="Primaria 7263">Primaria 7263</option><option value="Secundaria 7263">Secundaria 7263</option></select>' +
          '<select id="pad-limit" title="Filas por página"><option value="25">25 / pág.</option><option value="50" selected>50 / pág.</option><option value="100">100 / pág.</option></select>' +
          '<span id="pad-total" class="mono" style="font-size:0.78rem;color:var(--ink-muted);">0 familias</span>' +
        '</div>' +
        '<div id="pad-table" class="table-wrap"></div>' +
        '<div id="pad-pager" class="btn-row" style="justify-content:flex-end;margin-top:12px;"></div>' +
      '</div>';

    safeIcons();
    initScrollTopAndShortcuts();

    function syncChips() {
      document.querySelectorAll('#pad-chips .filter-chip').forEach(function (c) {
        c.classList.toggle('active', c.getAttribute('data-chip-dni') === dniFilter);
      });
      var sel = document.getElementById('pad-dni-filter');
      if (sel && sel.value !== dniFilter) sel.value = dniFilter;
    }

    async function load() {
      var tableEl = document.getElementById('pad-table');
      if (tableEl) tableEl.innerHTML = renderTableSkeleton(6);
      var res = await apiFetch('/socios?page=' + page + '&limit=' + limit + '&q=' + encodeURIComponent(query) + '&level=' + encodeURIComponent(level) + '&dniFilter=' + encodeURIComponent(dniFilter));
      document.getElementById('pad-total').textContent = res.total + ' familias';
      if (res.counts) {
        var cAll = document.getElementById('chip-cnt-all');
        var cVal = document.getElementById('chip-cnt-valid');
        var cPen = document.getElementById('chip-cnt-pending');
        if (cAll) cAll.textContent = res.counts.all;
        if (cVal) cVal.textContent = res.counts.valid;
        if (cPen) cPen.textContent = res.counts.pending;
      }
      var list = res.socios || [];
      tableEl.innerHTML = list.length
        ? '<table class="data-table"><thead><tr><th>Código / Sticker</th><th>Apoderado / DNI</th><th>Estudiante(s)</th><th>Estado pago</th><th>Acciones</th></tr></thead><tbody>' +
          list.map(function (s) {
            var kids = (s.hijos || []).map(function (h) {
              return esc(h.student_name) + ' <span style="color:var(--ink-soft);">(' + esc(h.level) + ')</span>';
            }).join('<br>');
            var msg = 'Hola ' + s.parent_name + ', le saludamos de la APAFA de la Institución Educativa Roxanita Castro Witting (668-7263).' + (s.saldoPendiente > 0 ? ' Le recordamos su saldo pendiente de ' + money(s.saldoPendiente) + '.' : '');
            var wa = waLink(s.phone, msg);
            return '<tr>' +
              '<td class="mono"><strong>' + esc(s.code) + '</strong>' +
                '<button type="button" class="copy-chip-btn" data-copy-val="' + esc(s.code) + '" data-copy-lbl="Código" title="Copiar código"><i data-lucide="copy"></i></button>' +
                '<br><span style="font-size:0.72rem;color:var(--ink-soft);">' + esc(s.barcode || '—') + '</span></td>' +
              '<td><strong>' + esc(s.parent_name) + '</strong>' + (s.hermanosCount >= 2 ? ' <span class="badge badge-yellow">' + s.hermanosCount + ' hnos.</span>' : '') + (String(s.dni || '').indexOf('PEND-') === 0 ? ' <span class="badge badge-red">Falta DNI</span>' : '') + '<br><span class="mono" style="font-size:0.72rem;color:var(--ink-muted);">DNI ' + esc(s.dni) +
                '<button type="button" class="copy-chip-btn" data-copy-val="' + esc(s.dni) + '" data-copy-lbl="DNI" title="Copiar DNI"><i data-lucide="copy"></i></button>' +
                (s.phone ? ' · ' + esc(s.phone) : '') + '</span>' + (s.occupation ? '<br><span style="font-size:0.72rem;color:var(--ink-soft);">' + esc(s.occupation) + '</span>' : '') + '</td>' +
              '<td style="font-size:0.78rem;">' + (kids || '<span style="color:var(--ink-soft);">Sin registrar</span>') + '</td>' +
              '<td>' + (s.saldoPendiente > 0 ? '<span class="badge badge-yellow">Debe ' + money(s.saldoPendiente) + '</span>' : '<span class="badge badge-green">Al día</span>') + '</td>' +
              '<td><div class="btn-row">' +
                '<button type="button" class="btn btn-sm" data-qr-soc-id="' + s.id + '"><i data-lucide="qr-code"></i> QR / Barras</button>' +
                (wa ? '<a class="btn btn-sm btn-wa" href="' + wa + '" target="_blank" rel="noopener noreferrer">WA</a>' : '') +
                (canEdit ? '<button type="button" class="btn btn-sm" data-edit-soc-id="' + s.id + '">Editar</button>' : '') +
                (canEdit ? '<button type="button" class="btn btn-sm" data-stk-id="' + s.id + '" data-stk-name="' + esc(s.parent_name) + '">Sticker</button>' : '') +
                '<button type="button" class="btn btn-sm" data-const-id="' + s.id + '">Constancia</button>' +
              '</div></td>' +
            '</tr>';
          }).join('') +
          '</tbody></table>'
        : '<p style="font-size:0.84rem;color:var(--ink-muted);padding:12px 0;">No se encontraron familias.</p>';

      tableEl.querySelectorAll('[data-copy-val]').forEach(function (b) {
        b.addEventListener('click', function () {
          copyTextWithToast(b.getAttribute('data-copy-val'), b.getAttribute('data-copy-lbl'));
        });
      });

      tableEl.querySelectorAll('[data-qr-soc-id]').forEach(function (b) {
        b.addEventListener('click', function () {
          var sid = Number(b.getAttribute('data-qr-soc-id'));
          var socio = list.find(function (x) { return Number(x.id) === sid; });
          if (socio) openSocioQrBarcodeModal(socio);
        });
      });

      document.querySelectorAll('[data-edit-soc-id]').forEach(function (b) {
        b.addEventListener('click', function () {
          var sid = Number(b.getAttribute('data-edit-soc-id'));
          var socio = list.find(function (x) { return Number(x.id) === sid; });
          if (socio) openEditSocioModal(socio, load);
        });
      });

      document.querySelectorAll('[data-stk-id]').forEach(function (b) {
        b.addEventListener('click', function () {
          var sid = b.getAttribute('data-stk-id');
          var sname = b.getAttribute('data-stk-name');
          openModal({
            title: 'Reasignar sticker',
            subtitle: sname + ' — Mantiene intactos pagos, multas e historial de asistencia.',
            bodyHtml:
              '<form id="stk-form">' +
                '<div class="field"><label>Nuevo código de sticker (QR / Code 128) *</label><input id="stk-new" class="mono" required placeholder="Ej: RCW-26-0999"></div>' +
                '<div class="field"><label>Motivo</label><input id="stk-reason" value="Pérdida o deterioro de sticker"></div>' +
                '<div class="btn-row" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">Reasignar</button></div>' +
              '</form>',
            onMount: function (close) {
              document.getElementById('stk-form').addEventListener('submit', async function (e) {
                e.preventDefault();
                try {
                  await apiFetch('/socios/' + sid + '/reassign-sticker', {
                    method: 'POST',
                    body: JSON.stringify({
                      newBarcode: document.getElementById('stk-new').value,
                      reason: document.getElementById('stk-reason').value
                    })
                  });
                  close();
                  showToast('Sticker reasignado con éxito.');
                  load();
                } catch (err) { showToast(err.message, 'err'); }
              });
            }
          });
        });
      });

      document.querySelectorAll('[data-const-id]').forEach(function (b) {
        b.addEventListener('click', async function () {
          try {
            var data = await apiFetch('/constancia/' + b.getAttribute('data-const-id'));
            window.RcwPrint.printNoAdeudo(data);
          } catch (err) { showToast(err.message, 'warn'); }
        });
      });

      var totalPages = Math.max(1, Math.ceil((res.total || 0) / limit));
      document.getElementById('pad-pager').innerHTML =
        '<button type="button" class="btn btn-sm" id="pg-prev"' + (page <= 1 ? ' disabled' : '') + '>Anterior</button>' +
        '<span class="mono" style="font-size:0.78rem;">Página ' + page + ' / ' + totalPages + '</span>' +
        '<label class="pager-jump">Ir a <input type="number" id="pg-jump" min="1" max="' + totalPages + '" value="' + page + '"></label>' +
        '<button type="button" class="btn btn-sm" id="pg-next"' + (page >= totalPages ? ' disabled' : '') + '>Siguiente</button>';
      document.getElementById('pg-prev').addEventListener('click', function () { page--; load(); });
      document.getElementById('pg-next').addEventListener('click', function () { page++; load(); });
      var jumpInp = document.getElementById('pg-jump');
      var doJump = function () {
        var n = Math.max(1, Math.min(totalPages, parseInt(jumpInp.value || '1', 10) || 1));
        if (n !== page) { page = n; load(); }
      };
      jumpInp.addEventListener('change', doJump);
      jumpInp.addEventListener('keydown', function (e) { if (e.key === 'Enter') doJump(); });
      safeIcons();
    }

    var searchTimer = null;
    document.getElementById('pad-search').addEventListener('input', function () {
      query = this.value.trim();
      page = 1;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(load, 220);
    });
    document.querySelectorAll('#pad-chips .filter-chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        dniFilter = chip.getAttribute('data-chip-dni') || '';
        page = 1;
        syncChips();
        load();
      });
    });
    document.getElementById('pad-dni-filter').addEventListener('change', function () { dniFilter = this.value; page = 1; syncChips(); load(); });
    document.getElementById('pad-level').addEventListener('change', function () { level = this.value; page = 1; load(); });
    document.getElementById('pad-limit').addEventListener('change', function () { limit = parseInt(this.value, 10) || 50; page = 1; load(); });

    if (document.getElementById('btn-bulk-import')) {
      document.getElementById('btn-bulk-import').addEventListener('click', function () {
        window.RcwImporter.openBulkImportModal({ openModal: openModal, apiFetch: apiFetch, showToast: showToast, onSuccess: load });
      });
    }

    if (document.getElementById('btn-new-socio')) {
      document.getElementById('btn-new-socio').addEventListener('click', function () {
        openModal({
          title: 'Registrar familia',
          subtitle: 'Si el DNI ya existe, el estudiante se agrupará automáticamente como hermano.',
          bodyHtml:
            '<form id="new-soc-form">' +
              '<div class="grid-2">' +
                '<div class="field"><label>DNI apoderado *</label><input id="ns-dni" class="mono" required></div>' +
                '<div class="field"><label>Teléfono / WhatsApp</label><input id="ns-phone" placeholder="987654321"></div>' +
              '</div>' +
              '<div class="field"><label>Nombre completo apoderado *</label><input id="ns-name" required></div>' +
              '<div class="grid-2">' +
                '<div class="field"><label>Estudiante *</label><input id="ns-kid" required></div>' +
                '<div class="field"><label>Nivel</label><select id="ns-level"><option>Inicial 668</option><option selected>Primaria 7263</option><option>Secundaria 7263</option></select></div>' +
              '</div>' +
              '<div class="field"><label>Grado / Sección</label><input id="ns-grade" placeholder="Ej: 4to A"></div>' +
              '<label style="display:flex;align-items:flex-start;gap:8px;font-size:0.78rem;margin-bottom:12px;cursor:pointer;"><input type="checkbox" id="ns-privacy" required><span>El apoderado fue informado de la <a href="privacidad.html" target="_blank" style="color:var(--green-800);font-weight:600;">Política de Privacidad (Ley N.° 29733)</a>.</span></label>' +
              '<div class="btn-row" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">Guardar familia</button></div>' +
            '</form>',
          onMount: function (close) {
            document.getElementById('new-soc-form').addEventListener('submit', async function (e) {
              e.preventDefault();
              try {
                var r = await apiFetch('/socios', {
                  method: 'POST',
                  body: JSON.stringify({
                    dni: document.getElementById('ns-dni').value,
                    parent_name: document.getElementById('ns-name').value,
                    phone: document.getElementById('ns-phone').value,
                    privacy_accepted: document.getElementById('ns-privacy').checked,
                    hijos: [{
                      student_name: document.getElementById('ns-kid').value,
                      level: document.getElementById('ns-level').value,
                      grade_section: document.getElementById('ns-grade').value
                    }]
                  })
                });
                close();
                showToast(r.merged ? 'Hermano agrupado a la familia existente.' : 'Familia registrada: ' + r.code);
                load();
              } catch (err) { showToast(err.message, 'err'); }
            });
          }
        });
      });
    }

    load();
  }

  // ==================== VISTA: CARNÉS Y STICKERS A4 (LOTES DE 100 — #9) ====================
  async function renderStickersBatchView(main) {
    var batchPage = 1;
    var batchLimit = 100;

    async function loadBatch() {
      var res = await apiFetch('/socios?page=' + batchPage + '&limit=' + batchLimit);
      var list = res.socios || [];
      var total = res.total || list.length;
      var totalPages = Math.max(1, Math.ceil(total / batchLimit));

      main.innerHTML =
        '<div class="page-head">' +
          '<div><h1>Carnés y Stickers A4</h1><p>Lote ' + batchPage + ' de ' + totalPages + ' · ' + total + ' familias totales (máx. 100 por impresión para evitar saturar el navegador).</p></div>' +
          '<div class="btn-row">' +
            '<button type="button" class="btn btn-sm" id="stk-prev"' + (batchPage <= 1 ? ' disabled' : '') + '>Lote anterior</button>' +
            '<button type="button" class="btn btn-sm" id="stk-next"' + (batchPage >= totalPages ? ' disabled' : '') + '>Siguiente lote</button>' +
            '<button type="button" class="btn" id="stk-sel-all">Seleccionar lote</button>' +
            '<button type="button" class="btn btn-primary" id="stk-print-a4"><i data-lucide="printer"></i> Imprimir lote A4</button>' +
          '</div>' +
        '</div>' +
        '<div class="panel table-wrap">' +
          '<table class="data-table"><thead><tr><th></th><th>Código / Sticker</th><th>Apoderado</th><th>DNI</th></tr></thead><tbody>' +
          list.map(function (s) {
            var checked = selectedBatchIds.has(s.id) ? ' checked' : '';
            return '<tr><td><input type="checkbox" data-batch-id="' + s.id + '"' + checked + '></td>' +
              '<td class="mono">' + esc(s.barcode || s.code) + '</td><td><strong>' + esc(s.parent_name) + '</strong></td><td class="mono">' + esc(s.dni) + '</td></tr>';
          }).join('') +
          '</tbody></table>' +
        '</div>';
      safeIcons();

      main.querySelectorAll('[data-batch-id]').forEach(function (cb) {
        cb.addEventListener('change', function () {
          var id = Number(cb.getAttribute('data-batch-id'));
          if (cb.checked) selectedBatchIds.add(id);
          else selectedBatchIds.delete(id);
        });
      });
      document.getElementById('stk-prev').addEventListener('click', function () { if (batchPage > 1) { batchPage--; selectedBatchIds.clear(); loadBatch(); } });
      document.getElementById('stk-next').addEventListener('click', function () { if (batchPage < totalPages) { batchPage++; selectedBatchIds.clear(); loadBatch(); } });
      document.getElementById('stk-sel-all').addEventListener('click', function () {
        var allSelected = list.length > 0 && list.every(function (s) { return selectedBatchIds.has(s.id); });
        selectedBatchIds.clear();
        if (!allSelected) list.forEach(function (s) { selectedBatchIds.add(s.id); });
        main.querySelectorAll('[data-batch-id]').forEach(function (cb) { cb.checked = !allSelected; });
      });
      document.getElementById('stk-print-a4').addEventListener('click', function () {
        var chosen = list.filter(function (s) { return selectedBatchIds.has(s.id); }).slice(0, 100);
        if (!chosen.length) { showToast('Selecciona al menos una familia de este lote.', 'warn'); return; }
        window.RcwPrint.printBatchA4Cards(chosen);
      });
    }
    loadBatch();
  }

  // ==================== VISTA: JUSTIFICACIONES Y EXONERACIONES ====================
  async function renderJustificationsView(main) {
    var role = getSession().user.role;
    var isPres = role === 'presidente';
    var res = await apiFetch('/justifications');
    var list = res.justifications || [];

    main.innerHTML =
      '<div class="page-head">' +
        '<div><h1>Justificaciones y Exoneraciones</h1><p>Recepción con sustento adjunto (foto/PDF) y aprobación en un clic por Presidencia.</p></div>' +
        '<button type="button" class="btn btn-primary" id="btn-new-just"><i data-lucide="file-plus"></i> Nueva justificación</button>' +
      '</div>' +
      '<div class="panel table-wrap">' +
        (list.length
          ? '<table class="data-table"><thead><tr><th>Evento</th><th>Apoderado</th><th>Motivo</th><th>Adjunto</th><th>Estado</th><th>Acción</th></tr></thead><tbody>' +
            list.map(function (j) {
              var badge = j.status === 'aprobado' ? 'badge-green' : (j.status === 'rechazado' ? 'badge-red' : 'badge-yellow');
              return '<tr>' +
                '<td><strong>' + esc(j.event_title) + '</strong><br><span class="mono" style="font-size:0.7rem;">' + esc(j.event_date) + '</span></td>' +
                '<td>' + esc(j.parent_name) + '<br><span class="mono" style="font-size:0.7rem;">DNI ' + esc(j.dni) + '</span></td>' +
                '<td style="max-width:240px;">' + esc(j.reason) + '</td>' +
                '<td>' + (j.attachment_file ? '<a class="btn btn-sm" href="/intranet/api/rcw/uploads/' + encodeURIComponent(j.attachment_file) + '" target="_blank" rel="noopener noreferrer">Ver archivo</a>' : '—') + '</td>' +
                '<td><span class="badge ' + badge + '">' + esc(j.status) + '</span></td>' +
                '<td>' + (isPres && j.status === 'pendiente'
                  ? '<div class="btn-row"><button type="button" class="btn btn-sm btn-primary" data-jrev="aprobado" data-jid="' + j.id + '">Aprobar</button><button type="button" class="btn btn-sm btn-danger" data-jrev="rechazado" data-jid="' + j.id + '">Rechazar</button></div>'
                  : '—') + '</td>' +
              '</tr>';
            }).join('') +
            '</tbody></table>'
          : '<p style="font-size:0.84rem;color:var(--ink-muted);">No hay justificaciones registradas.</p>') +
      '</div>';
    safeIcons();

    main.querySelectorAll('[data-jrev]').forEach(function (b) {
      b.addEventListener('click', async function () {
        try {
          await apiFetch('/justifications/' + b.getAttribute('data-jid') + '/review', {
            method: 'POST',
            body: JSON.stringify({ status: b.getAttribute('data-jrev') })
          });
          showToast('Justificación ' + b.getAttribute('data-jrev') + '.');
          renderJustificationsView(main);
        } catch (err) { showToast(err.message, 'err'); }
      });
    });

    document.getElementById('btn-new-just').addEventListener('click', async function () {
      var evRes = await apiFetch('/events');
      var socRes = role === 'padres_familia' ? { socios: [] } : await apiFetch('/socios?all=1');
      openModal({
        title: 'Registrar justificación',
        bodyHtml:
          '<form id="just-form">' +
            '<div class="field"><label>Evento *</label><select id="jf-ev">' +
              (evRes.events || []).map(function (e) { return '<option value="' + e.id + '">' + esc(e.event_date) + ' · ' + esc(e.title) + '</option>'; }).join('') +
            '</select></div>' +
            (role !== 'padres_familia'
              ? '<div class="field"><label>Familia *</label><select id="jf-soc">' +
                  (socRes.socios || []).map(function (s) { return '<option value="' + s.id + '">' + esc(s.parent_name) + ' (DNI ' + esc(s.dni) + ')</option>'; }).join('') +
                '</select></div>'
              : '') +
            '<div class="field"><label>Motivo *</label><textarea id="jf-reason" rows="3" required></textarea></div>' +
            '<div class="field"><label>Adjunto (foto o PDF, opcional)</label><input id="jf-file" type="file" accept="image/*,application/pdf"></div>' +
            '<div class="btn-row" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">Enviar</button></div>' +
          '</form>',
        onMount: function (close) {
          document.getElementById('just-form').addEventListener('submit', async function (e) {
            e.preventDefault();
            var fd = new FormData();
            fd.append('event_id', document.getElementById('jf-ev').value);
            if (document.getElementById('jf-soc')) fd.append('socio_id', document.getElementById('jf-soc').value);
            fd.append('reason', document.getElementById('jf-reason').value);
            var f = document.getElementById('jf-file').files[0];
            if (f) fd.append('attachment', f);
            try {
              await apiFetch('/justifications', { method: 'POST', body: fd });
              close();
              showToast('Justificación registrada.');
              renderJustificationsView(main);
            } catch (err) { showToast(err.message, 'err'); }
          });
        }
      });
    });
  }

  // ==================== VISTA: TESORERÍA COMPLETA (6 SUB-PESTAÑAS) ====================
  async function renderTesoreriaView(main) {
    if (window.RcwTesoreria && typeof window.RcwTesoreria.render === 'function') {
      return window.RcwTesoreria.render(main, {
        apiFetch: apiFetch,
        esc: esc,
        money: money,
        waLink: waLink,
        openModal: openModal,
        showToast: showToast,
        safeIcons: safeIcons,
        normalizeScanInput: normalizeScanInput,
        getSession: getSession,
        ROLE_LABELS: ROLE_LABELS
      });
    }
    var role = getSession().user.role;
    var canExcept = ['presidente', 'admin_soporte'].includes(role);
    var today = new Date().toISOString().slice(0, 10);
    var widthMm = '80';
    var autoPrint = localStorage.getItem(AUTOPRINT_KEY) === '1';
    var pendingClosure = null;

    try {
      var pcRes = await apiFetch('/caja/pending-closure');
      pendingClosure = pcRes ? pcRes.pending : null;
    } catch {}

    var pendingBannerHtml = pendingClosure
      ? '<div class="scan-result err" id="pending-closure-banner" style="margin-bottom:16px;">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">' +
            '<div>' +
              '<strong>Arqueo pendiente del ' + esc(pendingClosure.date) + '</strong>' +
              '<p style="margin:4px 0 0;font-size:0.82rem;">' +
                'Total: <strong class="mono">' + money(pendingClosure.total) + '</strong> · ' +
                'Ef: <span class="mono">' + money(pendingClosure.byMethod.Efectivo) + '</span> · ' +
                'Yape: <span class="mono">' + money(pendingClosure.byMethod.Yape) + '</span> · ' +
                'Plin: <span class="mono">' + money(pendingClosure.byMethod.Plin) + '</span> · ' +
                'Transf: <span class="mono">' + money(pendingClosure.byMethod.Transferencia) + '</span>' +
              '</p>' +
            '</div>' +
            '<div class="btn-row">' +
              '<button type="button" class="btn btn-primary btn-sm" id="btn-close-pending-cash">Cerrar caja del ' + esc(pendingClosure.date) + '</button>' +
              (canExcept ? '<button type="button" class="btn btn-gold btn-sm" id="btn-except-pending-cash">Omitir (Excepción)</button>' : '') +
            '</div>' +
          '</div>' +
        '</div>'
      : '';

    main.innerHTML =
      pendingBannerHtml +
      '<div class="page-head">' +
        '<div><h1>Cuotas, Tickets Térmicos y Caja</h1><p>Cobro completo por concepto, bloqueo de operaciones duplicadas, voucher y arqueo diario.</p></div>' +
        '<div class="btn-row">' +
          '<label class="btn btn-sm" style="cursor:pointer;"><input type="checkbox" id="chk-autoprint"' + (autoPrint ? ' checked' : '') + '> Impresión rápida automática (1 clic)</label>' +
          '<select id="tkt-width" class="btn btn-sm"><option value="80">Ticket 80 mm</option><option value="58">Ticket 58 mm</option></select>' +
          '<button type="button" class="btn btn-primary" id="btn-new-cobro"' + (pendingClosure ? ' disabled title="Cierra el arqueo pendiente primero"' : '') + '><i data-lucide="receipt"></i> Registrar cobro / Ticket</button>' +
        '</div>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="panel-head"><h3>Arqueo de caja</h3>' +
          '<div class="btn-row">' +
            '<input type="date" id="arq-from" value="' + today + '" class="btn btn-sm">' +
            '<input type="date" id="arq-to" value="' + today + '" class="btn btn-sm">' +
            '<button type="button" class="btn btn-sm" id="arq-load">Filtrar</button>' +
            '<button type="button" class="btn btn-sm" id="arq-xls"><i data-lucide="file-spreadsheet"></i> Excel</button>' +
          '</div>' +
        '</div>' +
        '<div id="arq-kpis" class="kpi-grid"></div>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="panel-head"><h3>Historial de tickets</h3></div>' +
        '<div id="tkt-table" class="table-wrap"></div>' +
      '</div>';

    safeIcons();
    var lastArqueo = null;

    async function loadArqueo() {
      var from = document.getElementById('arq-from').value || today;
      var to = document.getElementById('arq-to').value || from;
      var arq = await apiFetch('/caja/arqueo?from=' + encodeURIComponent(from) + '&to=' + encodeURIComponent(to));
      lastArqueo = arq;
      document.getElementById('arq-kpis').innerHTML =
        '<div class="kpi-card accent-green"><span class="kpi-label">Total cobrado</span><strong class="kpi-val">' + money(arq.totalCobrado) + '</strong><span class="kpi-sub">' + arq.emitidos + ' emitidos · ' + arq.anulados + ' anulados</span></div>' +
        '<div class="kpi-card"><span class="kpi-label">Efectivo</span><strong class="kpi-val">' + money(arq.byMethod.Efectivo) + '</strong></div>' +
        '<div class="kpi-card"><span class="kpi-label">Yape</span><strong class="kpi-val">' + money(arq.byMethod.Yape) + '</strong></div>' +
        '<div class="kpi-card"><span class="kpi-label">Plin</span><strong class="kpi-val">' + money(arq.byMethod.Plin) + '</strong></div>' +
        '<div class="kpi-card"><span class="kpi-label">Transferencia</span><strong class="kpi-val">' + money(arq.byMethod.Transferencia) + '</strong></div>';

      var rows = arq.tickets || [];
      document.getElementById('tkt-table').innerHTML = rows.length
        ? '<table class="data-table"><thead><tr><th>Ticket</th><th>Apoderado</th><th>Método</th><th>Total</th><th>Voucher</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>' +
          rows.map(function (t) {
            var ok = t.status === 'vigente';
            return '<tr>' +
              '<td class="mono"><strong>' + esc(t.ticket_code) + '</strong>' + (t.reprint_count > 0 ? ' <span class="badge badge-muted">COPIA x' + t.reprint_count + '</span>' : '') + '</td>' +
              '<td>' + esc(t.parent_name) + '<br><span class="mono" style="font-size:0.7rem;">DNI ' + esc(t.dni) + '</span></td>' +
              '<td>' + esc(t.payment_method) + '</td>' +
              '<td class="mono"><strong>' + money(t.total_amount) + '</strong></td>' +
              '<td>' + (t.voucher_file ? '<a class="btn btn-sm" href="/intranet/api/rcw/uploads/' + encodeURIComponent(t.voucher_file) + '" target="_blank" rel="noopener noreferrer">Ver</a>' : '—') + '</td>' +
              '<td><span class="badge ' + (ok ? 'badge-green' : 'badge-red') + '">' + esc(t.status.toUpperCase()) + '</span></td>' +
              '<td><div class="btn-row">' +
                '<button type="button" class="btn btn-sm" data-reprint="' + t.id + '">COPIA</button>' +
                (ok ? '<button type="button" class="btn btn-sm btn-danger" data-void="' + t.id + '" data-vcode="' + esc(t.ticket_code) + '">Anular</button>' : '') +
              '</div></td>' +
            '</tr>';
          }).join('') +
          '</tbody></table>'
        : '<p style="font-size:0.84rem;color:var(--ink-muted);">Sin tickets en el rango seleccionado.</p>';

      document.querySelectorAll('[data-reprint]').forEach(function (b) {
        b.addEventListener('click', async function () {
          try {
            var r = await apiFetch('/tickets/' + b.getAttribute('data-reprint') + '/reprint', { method: 'POST' });
            window.RcwPrint.printThermalTicket(r.ticket, r.settings, document.getElementById('tkt-width').value, true);
            loadArqueo();
          } catch (err) { showToast(err.message, 'err'); }
        });
      });

      document.querySelectorAll('[data-void]').forEach(function (b) {
        b.addEventListener('click', function () {
          var tid = b.getAttribute('data-void');
          var tcode = b.getAttribute('data-vcode');
          openModal({
            title: 'Anular ticket ' + tcode,
            subtitle: 'El ticket permanecerá visible como ANULADO en el historial y los conceptos volverán a pendiente.',
            bodyHtml:
              '<form id="void-form">' +
                '<div class="field"><label>Motivo obligatorio *</label><textarea id="void-reason" rows="2" required minlength="4"></textarea></div>' +
                '<div class="btn-row" style="justify-content:flex-end;"><button type="submit" class="btn btn-danger">Confirmar anulación</button></div>' +
              '</form>',
            onMount: function (close) {
              document.getElementById('void-form').addEventListener('submit', async function (e) {
                e.preventDefault();
                try {
                  await apiFetch('/tickets/' + tid + '/void', {
                    method: 'POST',
                    body: JSON.stringify({ reason: document.getElementById('void-reason').value })
                  });
                  close();
                  showToast('Ticket ' + tcode + ' anulado.');
                  loadArqueo();
                } catch (err) { showToast(err.message, 'err'); }
              });
            }
          });
        });
      });
    }

    document.getElementById('chk-autoprint').addEventListener('change', function () {
      autoPrint = this.checked;
      localStorage.setItem(AUTOPRINT_KEY, autoPrint ? '1' : '0');
      showToast(autoPrint ? 'Impresión rápida 1 clic activada.' : 'Impresión rápida desactivada.');
    });

    var closePendBtn = document.getElementById('btn-close-pending-cash');
    if (closePendBtn && pendingClosure) {
      closePendBtn.addEventListener('click', function () {
        openModal({
          title: 'Cerrar caja del ' + pendingClosure.date,
          subtitle: 'Total a cerrar: ' + money(pendingClosure.total) + ' (' + pendingClosure.emitidos + ' tickets emitidos)',
          bodyHtml:
            '<form id="pc-close-form">' +
              '<div class="field"><label>Observación de cierre (opcional)</label><textarea id="pc-obs" rows="2" placeholder="Ej: Efectivo cuadrado y entregado a Presidencia"></textarea></div>' +
              '<div class="btn-row" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">Confirmar cierre</button></div>' +
            '</form>',
          onMount: function (close) {
            document.getElementById('pc-close-form').addEventListener('submit', async function (e) {
              e.preventDefault();
              try {
                await apiFetch('/caja/close', {
                  method: 'POST',
                  body: JSON.stringify({ closure_date: pendingClosure.date, observation: document.getElementById('pc-obs').value })
                });
                close();
                showToast('Caja del ' + pendingClosure.date + ' cerrada.');
                renderTesoreriaView(main);
              } catch (err) { showToast(err.message, 'err'); }
            });
          }
        });
      });
    }

    var exceptPendBtn = document.getElementById('btn-except-pending-cash');
    if (exceptPendBtn && pendingClosure) {
      exceptPendBtn.addEventListener('click', function () {
        openModal({
          title: 'Omitir arqueo pendiente (Excepción)',
          subtitle: 'Solo Presidencia o Soporte DC Corp. Se registrará en auditoría.',
          bodyHtml:
            '<form id="pc-exc-form">' +
              '<div class="field"><label>Motivo obligatorio *</label><textarea id="pc-exc-reason" rows="2" required minlength="5"></textarea></div>' +
              '<div class="btn-row" style="justify-content:flex-end;"><button type="submit" class="btn btn-gold">Registrar excepción</button></div>' +
            '</form>',
          onMount: function (close) {
            document.getElementById('pc-exc-form').addEventListener('submit', async function (e) {
              e.preventDefault();
              try {
                await apiFetch('/caja/close', {
                  method: 'POST',
                  body: JSON.stringify({
                    closure_date: pendingClosure.date,
                    is_exception: true,
                    exception_reason: document.getElementById('pc-exc-reason').value
                  })
                });
                close();
                showToast('Excepción registrada en auditoría.');
                renderTesoreriaView(main);
              } catch (err) { showToast(err.message, 'err'); }
            });
          }
        });
      });
    }

    document.getElementById('tkt-width').addEventListener('change', function () { widthMm = this.value; });
    document.getElementById('arq-load').addEventListener('click', loadArqueo);
    document.getElementById('arq-xls').addEventListener('click', function () { window.RcwImporter.exportArqueoExcel(lastArqueo); });

    document.getElementById('btn-new-cobro').addEventListener('click', async function () {
      var socRes = await apiFetch('/socios?all=1');
      var socios = socRes.socios || [];
      openModal({
        title: 'Registrar cobro y emitir ticket térmico',
        subtitle: 'Vista previa en vivo (80mm / 58mm) con numeración correlativa inalterable.',
        wide: true,
        bodyHtml:
          '<div class="ticket-split-grid">' +
            '<form id="cobro-form">' +
              '<div class="field"><label>Familia *</label><select id="cb-soc" required>' +
                '<option value="">Selecciona apoderado...</option>' +
                socios.map(function (s) {
                  return '<option value="' + s.id + '">' + esc(s.parent_name) + ' (DNI ' + esc(s.dni) + ') — Saldo: ' + money(s.saldoPendiente) + '</option>';
                }).join('') +
              '</select></div>' +
              '<div id="cb-items" style="margin-bottom:12px;"></div>' +
              '<div class="grid-2">' +
                '<div class="field"><label>Método de pago *</label><select id="cb-method"><option>Efectivo</option><option>Yape</option><option>Plin</option><option>Transferencia</option></select></div>' +
                '<div class="field"><label>Voucher / Comprobante (opcional)</label><input id="cb-voucher" type="file" accept="image/*,application/pdf"></div>' +
              '</div>' +
              '<div class="field hidden" id="cb-op-wrap"><label>N.° de operación (obligatorio para Yape / Plin / Transf.) *</label><input id="cb-op-code" class="mono" placeholder="Ej: 12345678" autocomplete="off"></div>' +
              '<div id="cb-error-box"></div>' +
              '<div class="btn-row" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary" id="cb-submit" disabled>Emitir Ticket e Imprimir</button></div>' +
            '</form>' +
            '<div id="cb-live-preview" class="ticket-live-preview' + (widthMm === '58' ? ' w58' : '') + '">' +
              '<h4>Institución Educativa Roxanita Castro Witting</h4>' +
              '<div style="text-align:center;font-size:0.7rem;">APAFA · 668-7263 · Vista previa (' + esc(widthMm) + 'mm)</div>' +
              '<div class="tl-div"></div>' +
              '<div style="color:#64748B;text-align:center;">Selecciona una familia para previsualizar el recibo térmico.</div>' +
            '</div>' +
          '</div>',
        onMount: function (close) {
          var sel = document.getElementById('cb-soc');
          var itemsBox = document.getElementById('cb-items');
          var subBtn = document.getElementById('cb-submit');
          var previewBox = document.getElementById('cb-live-preview');
          var methodSel = document.getElementById('cb-method');
          var opWrap = document.getElementById('cb-op-wrap');
          var opInput = document.getElementById('cb-op-code');
          var errBox = document.getElementById('cb-error-box');
          var pendingCache = [];

          function syncOpField() {
            var needs = ['Yape', 'Plin', 'Transferencia'].includes(methodSel.value);
            if (opWrap) opWrap.classList.toggle('hidden', !needs);
            if (opInput) opInput.required = needs;
          }
          syncOpField();

          function refreshLivePreview() {
            var soc = socios.find(function (x) { return String(x.id) === String(sel.value); });
            if (!soc) return;
            var checkedIds = Array.from(document.querySelectorAll('input[name="cb-item"]:checked')).map(function (el) { return Number(el.value); });
            var chosen = pendingCache.filter(function (c) { return checkedIds.includes(Number(c.id)); });
            var total = chosen.reduce(function (sum, c) { return sum + Math.max(0, Number(c.amount) - Number(c.paid_amount || 0)); }, 0);
            var rows = chosen.map(function (c) {
              var sld = Math.max(0, Number(c.amount) - Number(c.paid_amount || 0));
              return '<div class="tl-row"><span>' + esc(c.concept) + '</span><span>' + money(sld) + '</span></div>';
            }).join('') || '<div style="color:#64748B;">Sin conceptos marcados</div>';
            var opVal = opInput ? opInput.value.replace(/\s+/g, '').toUpperCase() : '';
            previewBox.className = 'ticket-live-preview' + (widthMm === '58' ? ' w58' : '');
            previewBox.innerHTML =
              '<h4>Institución Educativa Roxanita Castro Witting</h4>' +
              '<div style="text-align:center;font-size:0.7rem;">APAFA · 668-7263 · ' + esc(widthMm) + 'mm</div>' +
              '<div class="tl-div"></div>' +
              '<div><strong>Apoderado:</strong> ' + esc(soc.parent_name) + '</div>' +
              '<div><strong>DNI:</strong> ' + esc(soc.dni) + '</div>' +
              '<div><strong>Método:</strong> ' + esc(methodSel.value) + '</div>' +
              (opVal ? '<div><strong>N.° Operación:</strong> ' + esc(opVal) + '</div>' : '') +
              '<div class="tl-div"></div>' +
              rows +
              '<div class="tl-total"><span>TOTAL</span><span>' + money(total) + '</span></div>' +
              '<div style="text-align:center;margin-top:8px;font-size:0.65rem;color:#64748B;">QR de verificación al emitir · TKT-2026-XXXX</div>';
          }

          methodSel.addEventListener('change', function () { syncOpField(); refreshLivePreview(); });
          if (opInput) opInput.addEventListener('input', refreshLivePreview);
          sel.addEventListener('change', async function () {
            if (!sel.value) { itemsBox.innerHTML = ''; subBtn.disabled = true; return; }
            var cRes = await apiFetch('/cuotas?socio_id=' + encodeURIComponent(sel.value));
            pendingCache = (cRes.cuotas || []).filter(function (c) { return c.status === 'pendiente' || c.status === 'parcial'; });
            if (!pendingCache.length) {
              itemsBox.innerHTML = '<div class="scan-result ok">Esta familia no tiene cuotas ni multas pendientes.</div>';
              subBtn.disabled = true;
              refreshLivePreview();
              return;
            }
            itemsBox.innerHTML = pendingCache.map(function (c) {
              var saldo = Math.max(0, Number(c.amount) - Number(c.paid_amount || 0));
              return '<label style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border:1px solid var(--border);border-radius:8px;margin-bottom:6px;cursor:pointer;">' +
                '<span><input type="checkbox" name="cb-item" value="' + c.id + '" checked> ' + esc(c.concept) + '</span>' +
                '<strong class="mono">' + money(saldo) + '</strong></label>';
            }).join('');
            itemsBox.querySelectorAll('input[name="cb-item"]').forEach(function (cb) {
              cb.addEventListener('change', refreshLivePreview);
            });
            subBtn.disabled = false;
            refreshLivePreview();
          });

          document.getElementById('cobro-form').addEventListener('submit', async function (e) {
            e.preventDefault();
            if (errBox) errBox.innerHTML = '';
            var ids = Array.from(document.querySelectorAll('input[name="cb-item"]:checked')).map(function (el) { return Number(el.value); });
            if (!ids.length) { showToast('Selecciona al menos un concepto.', 'warn'); return; }
            var method = document.getElementById('cb-method').value;
            var opCode = opInput ? opInput.value.replace(/\s+/g, '').toUpperCase() : '';
            if (['Yape', 'Plin', 'Transferencia'].includes(method) && !opCode) {
              if (errBox) errBox.innerHTML = '<div class="scan-result err" style="margin-bottom:10px;">Ingresa el número de operación para pagos por ' + esc(method) + '.</div>';
              return;
            }
            var fd = new FormData();
            fd.append('socio_id', sel.value);
            fd.append('payment_method', method);
            fd.append('operation_code', opCode);
            fd.append('item_ids', JSON.stringify(ids));
            var v = document.getElementById('cb-voucher').files[0];
            if (v) fd.append('voucher', v);
            try {
              var r = await apiFetch('/tickets', { method: 'POST', body: fd });
              close();
              showToast('Ticket emitido: ' + r.ticket.ticket_code);
              window.RcwPrint.printThermalTicket(r.ticket, r.settings, widthMm, false);
              loadArqueo();
            } catch (err) {
              if (errBox) errBox.innerHTML = '<div class="scan-result err" style="margin-bottom:10px;"><strong>' + esc(err.message) + '</strong></div>';
              showToast(err.message, 'err');
            }
          });
        }
      });
    });

    loadArqueo();
  }

  // ==================== VISTA: COMUNICADOS ====================
  async function renderComunicadosView(main) {
    var role = getSession().user.role;
    var canPost = ['presidente', 'vicepresidente', 'admin_soporte'].includes(role);
    var res = await apiFetch('/comunicados');
    var list = res.comunicados || [];
    main.innerHTML =
      '<div class="page-head"><div><h1>Comunicados Oficiales</h1><p>Avisos vigentes para toda la comunidad educativa 668-7263.</p></div>' +
      (canPost ? '<button type="button" class="btn btn-primary" id="btn-new-com">Publicar comunicado</button>' : '') + '</div>' +
      '<div class="grid-2">' +
        list.map(function (c) {
          return '<div class="panel"><span class="badge badge-green">' + esc(c.audience) + '</span><h3 style="margin:8px 0 6px;">' + esc(c.title) + '</h3><p style="margin:0;font-size:0.86rem;color:var(--ink-muted);">' + esc(c.body) + '</p><p class="mono" style="margin:10px 0 0;font-size:0.72rem;color:var(--ink-soft);">' + esc(c.event_date) + '</p></div>';
        }).join('') +
      '</div>';

    if (document.getElementById('btn-new-com')) {
      document.getElementById('btn-new-com').addEventListener('click', function () {
        openModal({
          title: 'Publicar comunicado',
          bodyHtml:
            '<form id="com-form">' +
              '<div class="field"><label>Título *</label><input id="cm-title" required></div>' +
              '<div class="field"><label>Dirigido a</label><select id="cm-aud"><option>Todos</option><option>Inicial 668</option><option>Primaria 7263</option><option>Secundaria 7263</option></select></div>' +
              '<div class="field"><label>Mensaje *</label><textarea id="cm-body" rows="3" required></textarea></div>' +
              '<div class="btn-row" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">Publicar</button></div>' +
            '</form>',
          onMount: function (close) {
            document.getElementById('com-form').addEventListener('submit', async function (e) {
              e.preventDefault();
              try {
                await apiFetch('/comunicados', {
                  method: 'POST',
                  body: JSON.stringify({
                    title: document.getElementById('cm-title').value,
                    audience: document.getElementById('cm-aud').value,
                    body: document.getElementById('cm-body').value
                  })
                });
                close();
                showToast('Comunicado publicado.');
                renderComunicadosView(main);
              } catch (err) { showToast(err.message, 'err'); }
            });
          }
        });
      });
    }
  }

  // ==================== VISTA: CONFIGURACIÓN Y FIRMAS (PRESIDENCIA) ====================
  async function renderConfigView(main) {
    var stRes = await apiFetch('/settings');
    var st = stRes.settings || {};
    cachedSettings = st;

    main.innerHTML =
      '<div class="page-head"><div><h1>Configuración y Firmas Digitales</h1><p>Montos oficiales de cuota anual, multas diferenciadas y sellos para constancias.</p></div></div>' +
      '<div class="grid-2">' +
        '<div class="panel">' +
          '<div class="panel-head"><h3>Cuotas, multas y tolerancia</h3></div>' +
          '<form id="cfg-form">' +
            '<div class="field"><label>Cuota anual APAFA (S/)</label><input id="cfg-cuota" type="number" step="0.5" min="0" value="' + Number(st.cuota_anual_monto || 50) + '"></div>' +
            '<div class="field"><label>Multa por falta a Asamblea (S/)</label><input id="cfg-asamblea" type="number" step="0.5" min="0" value="' + Number(st.multa_asamblea_monto || 20) + '"></div>' +
            '<div class="field"><label>Multa por falta a Faena (S/)</label><input id="cfg-faena" type="number" step="0.5" min="0" value="' + Number(st.multa_faena_monto || 25) + '"></div>' +
            '<div class="field"><label>Tolerancia de ingreso (minutos)</label><input id="cfg-tol" type="number" min="0" max="120" value="' + Number(st.tolerancia_minutos || 15) + '"></div>' +
            '<button type="submit" class="btn btn-primary">Guardar configuración</button>' +
          '</form>' +
        '</div>' +
        '<div class="panel">' +
          '<div class="panel-head"><h3>Firmas y sellos digitales</h3></div>' +
          '<div class="field"><label>Firma / Sello de Presidencia</label>' +
            (st.firma_presidente_file ? '<img src="/intranet/api/rcw/uploads/' + encodeURIComponent(st.firma_presidente_file) + '" style="max-height:70px;margin-bottom:8px;border:1px solid var(--border);border-radius:8px;padding:4px;">' : '') +
            '<input type="file" id="sig-pres" accept="image/png,image/jpeg,image/webp">' +
          '</div>' +
          '<div class="field"><label>Firma / Sello de Tesorería</label>' +
            (st.firma_tesoreria_file ? '<img src="/intranet/api/rcw/uploads/' + encodeURIComponent(st.firma_tesoreria_file) + '" style="max-height:70px;margin-bottom:8px;border:1px solid var(--border);border-radius:8px;padding:4px;">' : '') +
            '<input type="file" id="sig-tes" accept="image/png,image/jpeg,image/webp">' +
          '</div>' +
        '</div>' +
      '</div>';

    document.getElementById('cfg-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      try {
        await apiFetch('/settings', {
          method: 'PUT',
          body: JSON.stringify({
            cuota_anual_monto: document.getElementById('cfg-cuota').value,
            multa_asamblea_monto: document.getElementById('cfg-asamblea').value,
            multa_faena_monto: document.getElementById('cfg-faena').value,
            tolerancia_minutos: document.getElementById('cfg-tol').value
          })
        });
        showToast('Configuración guardada.');
      } catch (err) { showToast(err.message, 'err'); }
    });

    function bindSig(inputId, roleKey) {
      document.getElementById(inputId).addEventListener('change', async function () {
        var f = this.files[0];
        if (!f) return;
        var fd = new FormData();
        fd.append('file', f);
        try {
          await apiFetch('/settings/signature/' + roleKey, { method: 'POST', body: fd });
          showToast('Firma de ' + roleKey + ' actualizada.');
          renderConfigView(main);
        } catch (err) { showToast(err.message, 'err'); }
      });
    }
    bindSig('sig-pres', 'presidente');
    bindSig('sig-tes', 'tesoreria');
  }

  // ==================== VISTA: PORTAL PADRES DE FAMILIA ====================
  async function renderParentCardView(main, subtab) {
    try {
      var data = await apiFetch('/padre/portal');
      var s = data.socio;
      var d = data.deuda || {};
      var code = s.barcode || s.code;
      var kids = (data.hijos || []).map(function (h) {
        return esc(h.student_name) + ' (' + esc(h.level) + (h.grade_section ? ' ' + esc(h.grade_section) : '') + ')';
      }).join(' · ');

      var privacyBanner = !s.privacy_accepted_at
        ? '<div class="scan-result warn" style="margin-bottom:14px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;">' +
            '<span><span class="support-hand">🤝🏿</span> Para continuar usando el portal, confirma que leíste la <a href="privacidad.html" target="_blank" style="font-weight:700;color:var(--green-900);">Política de Privacidad (Ley N.° 29733)</a>.</span>' +
            '<button type="button" class="btn btn-primary btn-sm" id="btn-accept-privacy">Acepto y confirmo</button>' +
          '</div>'
        : '';

      var semLabel = d.saldoPendiente === 0 ? 'Al día' : (d.cuotaPendiente > 0 ? 'Falta cuota anual' : 'Debe faena/asamblea');
      var semCls = d.saldoPendiente === 0 ? 'badge-green' : 'badge-yellow';

      var cardBlock =
        '<div class="apafa-card">' +
          '<div class="apafa-card-head"><div style="display:flex;align-items:center;gap:10px;"><img src="assets/logo-rcw-color.png?v=20261229e" alt="Escudo I.E. Roxanita Castro Witting" class="rcw-crest-card"><div><strong>I.E. Roxanita Castro Witting</strong><div class="mono" style="font-size:0.72rem;color:#C9973E;">APAFA · 668-7263</div></div></div><span class="badge ' + semCls + '">' + esc(semLabel) + '</span></div>' +
          '<div class="apafa-card-body">' +
            '<div><strong style="font-size:1.05rem;">' + esc(s.parent_name) + '</strong><div class="mono" style="font-size:0.8rem;color:#475569;">DNI ' + esc(s.dni) + ' · ' + esc(s.code) + '</div>' +
            (kids ? '<div style="font-size:0.78rem;color:#334155;margin-top:4px;">' + kids + '</div>' : '') + '</div>' +
            '<div class="apafa-card-codes"><div id="parent-qr"></div><svg id="parent-bc"></svg></div>' +
            '<div class="btn-row" style="margin-top:8px;">' +
              '<button type="button" class="btn btn-sm btn-primary" id="btn-dl-card-png"><i data-lucide="download"></i> Descargar PNG</button>' +
              '<button type="button" class="btn btn-sm" id="btn-parent-pass"><i data-lucide="key-round"></i> Cambiar clave</button>' +
            '</div>' +
          '</div>' +
        '</div>';

      var vouchersHtml = (data.vouchers || []).length
        ? '<div class="panel" style="margin-top:16px;"><div class="panel-head"><h3>Mis vouchers reportados (Yape / Plin / Transf.)</h3></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Concepto</th><th>Método / Op.</th><th>Monto</th><th>Estado</th></tr></thead><tbody>' +
          data.vouchers.map(function (v) {
            var vb = v.status === 'APROBADO' ? 'badge-green' : (v.status === 'RECHAZADO' ? 'badge-red' : 'badge-yellow');
            return '<tr><td>' + esc(v.concept_name) + '</td><td>' + esc(v.payment_method) + ' <span class="mono">' + esc(v.operation_code) + '</span></td><td class="mono">' + money(v.amount) + '</td><td><span class="badge ' + vb + '">' + esc(v.status) + '</span>' + (v.review_note ? '<br><span style="font-size:0.7rem;color:var(--danger);">' + esc(v.review_note) + '</span>' : '') + '</td></tr>';
          }).join('') + '</tbody></table></div></div>'
        : '';

      var stickerHistHtml = (data.stickerHistory || []).length
        ? '<div class="panel" style="margin-top:16px;"><div class="panel-head"><h3>Historial de stickers</h3></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Código</th><th>Estado</th><th>Motivo</th><th>Fecha</th></tr></thead><tbody>' +
          data.stickerHistory.map(function (sh) {
            return '<tr><td class="mono">' + esc(sh.barcode) + '</td><td><span class="badge badge-muted">' + esc(sh.status) + '</span></td><td>' + esc(sh.reason || '—') + '</td><td class="mono" style="font-size:0.72rem;">' + esc(String(sh.created_at || '').slice(0, 10)) + '</td></tr>';
          }).join('') + '</tbody></table></div></div>'
        : '';

      var waConsulta = (data.settings && data.settings.legal_telefono)
        ? waLink(data.settings.legal_telefono, 'Hola Secretaría/Tesorería APAFA, soy ' + s.parent_name + ' (Código familiar ' + s.code + ', DNI ' + s.dni + '). Quiero realizar una consulta.')
        : '';

      var pagosBlock =
        '<div class="panel"><div class="panel-head"><h3>Mis comprobantes / tickets</h3></div>' +
          ((data.tickets || []).length
            ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Ticket</th><th>Total</th><th>Estado</th><th>Voucher</th></tr></thead><tbody>' +
              data.tickets.map(function (t) {
                return '<tr><td class="mono">' + esc(t.ticket_code) + '</td><td class="mono">' + money(t.total_amount) + '</td><td><span class="badge ' + (t.status === 'vigente' ? 'badge-green' : 'badge-red') + '">' + esc(t.status === 'vigente' ? 'Pagado' : 'Anulado') + '</span></td>' +
                  '<td>' + (t.voucher_file ? '<a class="btn btn-sm" href="/intranet/api/rcw/uploads/' + encodeURIComponent(t.voucher_file) + '" target="_blank" rel="noopener noreferrer">Ver</a>' : '<span class="badge badge-muted">Sin voucher</span>') + '</td></tr>';
              }).join('') + '</tbody></table></div>'
            : '<p style="font-size:0.84rem;color:var(--ink-muted);">Aún no registras tickets emitidos.</p>') +
        '</div>';

      var attBlock =
        '<div class="panel"><div class="panel-head"><h3>Historial de asistencias</h3></div>' +
          ((data.asistencias || []).length
            ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Fecha</th><th>Evento</th><th>Estado</th></tr></thead><tbody>' +
              data.asistencias.map(function (a) {
                var lbl = a.status === 'justificado' ? 'Exonerado' : (a.status === 'puntual' ? 'Puntual' : (a.status === 'tardanza' ? 'Tardanza' : 'Falta'));
                var bcls = a.status === 'puntual' || a.status === 'justificado' ? 'badge-green' : (a.status === 'tardanza' ? 'badge-yellow' : 'badge-red');
                return '<tr><td class="mono">' + esc(a.event_date) + '</td><td>' + esc(a.title) + '</td><td><span class="badge ' + bcls + '">' + esc(lbl) + '</span></td></tr>';
              }).join('') + '</tbody></table></div>'
            : '<p style="font-size:0.84rem;color:var(--ink-muted);">Sin asistencias registradas aún.</p>') +
        '</div>';

      main.innerHTML =
        privacyBanner +
        '<div class="page-head"><div><h1>' + (subtab === 'pagos' ? 'Mis Pagos y Tickets' : (subtab === 'asistencias' ? 'Mis Asistencias' : 'Mi Tarjeta APAFA')) + '</h1><p>Presenta tu código QR o de barras en puerta para registrar tu asistencia.</p></div>' +
        '<div class="btn-row">' +
          '<button type="button" class="btn btn-gold" id="btn-report-voucher"><i data-lucide="upload"></i> Reportar pago Yape/Plin</button>' +
          '<button type="button" class="btn" id="btn-parent-annual"><i data-lucide="file-text"></i> Resumen anual</button>' +
          (d.saldoPendiente === 0 ? '<button type="button" class="btn btn-primary" id="btn-parent-const">No Adeudo</button>' : '') +
          (data.nextEvent ? '<button type="button" class="btn" id="btn-parent-ics"><i data-lucide="calendar-plus"></i> Agenda (.ics)</button>' : '') +
          (waConsulta ? '<a class="btn btn-wa" href="' + waConsulta + '" target="_blank" rel="noopener noreferrer">Consulta WA</a>' : '') +
          '<a class="btn" href="libro-reclamaciones.html">Libro de Reclamaciones</a>' +
        '</div></div>' +
        '<div class="kpi-grid">' +
          '<div class="kpi-card accent-green">' +
            '<div class="kpi-top"><span class="kpi-label">Cumplimiento propio</span><span class="kpi-icon-chip"><i data-lucide="calendar-check"></i></span></div>' +
            '<strong class="kpi-val">' + data.pctCumplimiento + '%</strong>' +
            '<div class="kpi-bar-track"><div class="kpi-bar-fill" style="width:' + Math.max(0, Math.min(100, data.pctCumplimiento)) + '%"></div></div>' +
          '</div>' +
          '<div class="kpi-card ' + (d.cuotaPagada ? 'accent-green' : 'accent-yellow') + '">' +
            '<div class="kpi-top"><span class="kpi-label">Cuota anual</span><span class="kpi-icon-chip"><i data-lucide="wallet"></i></span></div>' +
            '<strong class="kpi-val">' + (d.cuotaPagada ? 'Al día' : 'Pendiente') + '</strong>' +
          '</div>' +
          '<div class="kpi-card ' + (d.multasPendientes > 0 ? 'accent-red' : 'accent-green') + '">' +
            '<div class="kpi-top"><span class="kpi-label">Multas pendientes</span><span class="kpi-icon-chip"><i data-lucide="alert-triangle"></i></span></div>' +
            '<strong class="kpi-val">' + money(d.multasPendientes) + '</strong>' +
          '</div>' +
          '<div class="kpi-card">' +
            '<div class="kpi-top"><span class="kpi-label">Próximo evento</span><span class="kpi-icon-chip"><i data-lucide="calendar-days"></i></span></div>' +
            '<strong class="kpi-val" style="font-size:1.1rem;">' + esc(data.nextEvent ? data.nextEvent.event_date : 'Sin fecha') + '</strong>' +
            '<span class="kpi-sub">' + esc(data.nextEvent ? data.nextEvent.title : '') + '</span>' +
          '</div>' +
        '</div>' +
        (subtab === 'pagos' ? pagosBlock + vouchersHtml : (subtab === 'asistencias' ? attBlock : '<div class="grid-2">' + cardBlock + pagosBlock + '</div>' + vouchersHtml + stickerHistHtml + '<div style="margin-top:16px;">' + attBlock + '</div>'));

      safeIcons();
      if (document.getElementById('parent-qr')) {
        window.RcwPrint.renderQrInto(document.getElementById('parent-qr'), code, 96);
        window.RcwPrint.renderBarcodeInto(document.getElementById('parent-bc'), code);
      }

      var dlPng = document.getElementById('btn-dl-card-png');
      if (dlPng) dlPng.addEventListener('click', function () {
        if (window.RcwPrint && window.RcwPrint.downloadCardPng) window.RcwPrint.downloadCardPng(s, data.hijos || []);
      });
      var pPass = document.getElementById('btn-parent-pass');
      if (pPass) pPass.addEventListener('click', function () {
        openModal({
          title: 'Cambiar mi contraseña',
          subtitle: 'Deja de usar tu DNI como clave inicial para mayor seguridad.',
          bodyHtml: '<form id="pp-form"><div class="field"><label>Nueva contraseña (mín. 6 caracteres) *</label><input id="pp-new" type="password" required minlength="6"></div><button type="submit" class="btn btn-primary">Guardar nueva clave</button></form>',
          onMount: function (close) {
            document.getElementById('pp-form').addEventListener('submit', async function (e) {
              e.preventDefault();
              try {
                await apiFetch('/padre/change-password', { method: 'POST', body: JSON.stringify({ new_password: document.getElementById('pp-new').value }) });
                close(); showToast('Contraseña actualizada correctamente.');
              } catch (err) { showToast(err.message, 'err'); }
            });
          }
        });
      });
      var repV = document.getElementById('btn-report-voucher');
      if (repV) repV.addEventListener('click', function () {
        var pend = (data.cuotas || []).filter(function (c) { return c.status === 'pendiente' || c.status === 'parcial'; });
        openModal({
          title: 'Reportar pago Yape / Plin / Transferencia',
          subtitle: 'Tesorería validará tu operación y emitirá tu ticket oficial TKT-2026-XXXX.',
          bodyHtml: '<form id="pv-form">' +
            '<div class="field"><label>Concepto *</label><select id="pv-cuota">' +
              pend.map(function (c) { return '<option value="' + c.id + '" data-amt="' + (Number(c.amount) - Number(c.paid_amount || 0)) + '" data-name="' + esc(c.concept) + '">' + esc(c.concept) + ' (' + money(Number(c.amount) - Number(c.paid_amount || 0)) + ')</option>'; }).join('') +
              '<option value="" data-amt="50" data-name="Cuota Anual APAFA">Otro / Cuota Anual</option>' +
            '</select></div>' +
            '<div class="grid-2"><div class="field"><label>Método *</label><select id="pv-method"><option>Yape</option><option>Plin</option><option>Transferencia</option></select></div><div class="field"><label>Monto (S/) *</label><input id="pv-amt" type="number" step="0.5" min="1" class="mono" value="' + (pend[0] ? (Number(pend[0].amount) - Number(pend[0].paid_amount || 0)) : 50) + '" required></div></div>' +
            '<div class="field"><label>N.° de operación *</label><input id="pv-op" class="mono" required placeholder="Ej: 12345678"></div>' +
            '<div class="field"><label>Captura del comprobante (imagen o PDF)</label><input id="pv-file" type="file" accept="image/*,application/pdf"></div>' +
            '<button type="submit" class="btn btn-primary">Enviar a Tesorería</button></form>',
          onMount: function (close) {
            document.getElementById('pv-cuota').addEventListener('change', function () {
              var opt = this.options[this.selectedIndex];
              if (opt && opt.getAttribute('data-amt')) document.getElementById('pv-amt').value = opt.getAttribute('data-amt');
            });
            document.getElementById('pv-form').addEventListener('submit', async function (e) {
              e.preventDefault();
              try {
                var cSel = document.getElementById('pv-cuota');
                var opt = cSel.options[cSel.selectedIndex];
                var fd = new FormData();
                fd.append('cuota_id', cSel.value);
                fd.append('concept_name', (opt && opt.getAttribute('data-name')) || 'Cuota Anual APAFA');
                fd.append('payment_method', document.getElementById('pv-method').value);
                fd.append('amount', document.getElementById('pv-amt').value);
                fd.append('operation_code', document.getElementById('pv-op').value.trim());
                var fi = document.getElementById('pv-file');
                if (fi && fi.files && fi.files[0]) fd.append('attachment', fi.files[0]);
                await apiFetch('/padre/vouchers', { method: 'POST', body: fd });
                close(); showToast('Voucher enviado. Tesorería lo validará en breve.');
                renderParentCardView(main, subtab);
              } catch (err) { showToast(err.message, 'err'); }
            });
          }
        });
      });
      var pAnnual = document.getElementById('btn-parent-annual');
      if (pAnnual) pAnnual.addEventListener('click', function () {
        if (window.RcwPrint && window.RcwPrint.printParentAnnualSummary) window.RcwPrint.printParentAnnualSummary(data);
      });
      var pIcs = document.getElementById('btn-parent-ics');
      if (pIcs && data.nextEvent) pIcs.addEventListener('click', function () {
        var ev = data.nextEvent;
        var dt = String(ev.event_date || '').replace(/-/g, '');
        var ics = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nSUMMARY:' + ev.title + '\r\nDTSTART:' + dt + 'T080000\r\nDTEND:' + dt + 'T100000\r\nLOCATION:' + (ev.location || 'Huertos de Manchay') + '\r\nEND:VEVENT\r\nEND:VCALENDAR';
        var a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
        a.download = 'evento-apafa.ics';
        a.click();
      });

      var accBtn = document.getElementById('btn-accept-privacy');
      if (accBtn) {
        accBtn.addEventListener('click', async function () {
          try {
            await apiFetch('/padre/accept-privacy', { method: 'POST' });
            showToast('Consentimiento de privacidad registrado.');
            renderParentCardView(main, subtab);
          } catch (err) { showToast(err.message, 'err'); }
        });
      }

      var btnConst = document.getElementById('btn-parent-const');
      if (btnConst) {
        btnConst.addEventListener('click', async function () {
          try {
            var c = await apiFetch('/constancia/' + s.id);
            window.RcwPrint.printNoAdeudo(c);
          } catch (err) { showToast(err.message, 'warn'); }
        });
      }
    } catch (err) {
      main.innerHTML = '<div class="scan-result err">' + esc(err.message) + '</div>';
    }
  }

  // ==================== VISTA: BANDEJA LIBRO DE RECLAMACIONES Y ARCO ====================
  async function renderReclamacionesView(main) {
    var role = getSession().user.role;
    var canReply = ['admin_soporte', 'presidente', 'vicepresidente'].includes(role);
    var statusFilter = '';
    main.innerHTML =
      '<div class="page-head"><div><h1>Libro de Reclamaciones y ARCO</h1><p>Seguimiento con contador de días, respuesta oficial y notificación por WhatsApp.</p></div>' +
      '<select id="rec-filter" class="btn btn-sm"><option value="">Todos los estados</option><option value="Pendiente">Pendiente</option><option value="En revisión">En revisión</option><option value="Respondido">Respondido</option></select></div>' +
      '<div class="panel"><div class="panel-head"><h3>Reclamos y Quejas</h3></div><div id="rec-list" class="table-wrap"></div></div>' +
      '<div class="panel"><div class="panel-head"><h3>Solicitudes de Derechos ARCO (Ley N.° 29733)</h3></div><div id="arco-list" class="table-wrap"></div></div>';

    async function load() {
      var res = await apiFetch('/reclamaciones' + (statusFilter ? '?status=' + encodeURIComponent(statusFilter) : ''));
      var rows = res.reclamaciones || [];
      document.getElementById('rec-list').innerHTML = rows.length
        ? '<table class="data-table"><thead><tr><th>Código</th><th>Tipo / Cat.</th><th>Reclamante</th><th>Días</th><th>Estado</th><th>Acción</th></tr></thead><tbody>' +
          rows.map(function (r) {
            var b = r.status === 'Respondido' ? 'badge-green' : (r.status === 'En revisión' ? 'badge-yellow' : 'badge-red');
            var wa = waLink(r.phone, 'Hola ' + r.full_name + ', respecto a su registro ' + r.code + ' en el Libro de Reclamaciones APAFA 668-7263: ' + (r.response_text || 'se encuentra ' + r.status));
            return '<tr>' +
              '<td class="mono"><strong>' + esc(r.code) + '</strong></td>' +
              '<td>' + esc(r.tipo) + '<br><span style="font-size:0.72rem;color:var(--ink-muted);">' + esc(r.categoria) + '</span></td>' +
              '<td>' + esc(r.full_name) + '<br><span class="mono" style="font-size:0.7rem;">DNI ' + esc(r.dni) + '</span></td>' +
              '<td class="mono">' + r.daysElapsed + ' d</td>' +
              '<td><span class="badge ' + b + '">' + esc(r.status) + '</span></td>' +
              '<td><div class="btn-row">' +
                (canReply ? '<button type="button" class="btn btn-sm btn-primary" data-rec-edit="' + r.id + '">Responder</button>' : '') +
                (wa ? '<a class="btn btn-sm btn-wa" href="' + wa + '" target="_blank" rel="noopener noreferrer">WA</a>' : '') +
              '</div></td>' +
            '</tr>';
          }).join('') + '</tbody></table>'
        : '<p style="font-size:0.84rem;color:var(--ink-muted);">Sin reclamos registrados.</p>';

      document.querySelectorAll('[data-rec-edit]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var item = rows.find(function (x) { return String(x.id) === String(btn.getAttribute('data-rec-edit')); });
          if (!item) return;
          openModal({
            title: 'Atender ' + item.code,
            subtitle: item.tipo + ' · ' + item.categoria + ' · ' + item.full_name,
            bodyHtml:
              '<p style="font-size:0.84rem;"><strong>Detalle:</strong> ' + esc(item.detalle) + '</p>' +
              '<p style="font-size:0.84rem;"><strong>Pedido:</strong> ' + esc(item.pedido) + '</p>' +
              (item.attachment_file ? '<p><a class="btn btn-sm" href="/intranet/api/rcw/uploads/' + encodeURIComponent(item.attachment_file) + '" target="_blank" rel="noopener noreferrer">Ver adjunto</a></p>' : '') +
              '<form id="rec-resp-form">' +
                '<div class="field"><label>Estado</label><select id="rr-status"><option' + (item.status === 'Pendiente' ? ' selected' : '') + '>Pendiente</option><option' + (item.status === 'En revisión' ? ' selected' : '') + '>En revisión</option><option' + (item.status === 'Respondido' ? ' selected' : '') + '>Respondido</option></select></div>' +
                '<div class="field"><label>Respuesta oficial</label><textarea id="rr-text" rows="3" required>' + esc(item.response_text || '') + '</textarea></div>' +
                '<div class="btn-row" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">Guardar respuesta</button></div>' +
              '</form>',
            onMount: function (close) {
              document.getElementById('rec-resp-form').addEventListener('submit', async function (e) {
                e.preventDefault();
                try {
                  await apiFetch('/reclamaciones/' + item.id, {
                    method: 'PUT',
                    body: JSON.stringify({
                      status: document.getElementById('rr-status').value,
                      response_text: document.getElementById('rr-text').value
                    })
                  });
                  close();
                  showToast('Respuesta guardada.');
                  load();
                } catch (err) { showToast(err.message, 'err'); }
              });
            }
          });
        });
      });

      var arcoRes = await apiFetch('/arco');
      var aRows = arcoRes.requests || [];
      document.getElementById('arco-list').innerHTML = aRows.length
        ? '<table class="data-table"><thead><tr><th>Derecho</th><th>Solicitante</th><th>Detalle</th><th>Estado</th></tr></thead><tbody>' +
          aRows.map(function (a) {
            return '<tr><td><span class="badge badge-blue">' + esc(a.right_type) + '</span></td><td>' + esc(a.full_name) + '<br><span class="mono" style="font-size:0.7rem;">DNI ' + esc(a.dni) + '</span></td><td style="font-size:0.8rem;">' + esc(a.details) + '</td><td><span class="badge badge-muted">' + esc(a.status) + '</span></td></tr>';
          }).join('') + '</tbody></table>'
        : '<p style="font-size:0.84rem;color:var(--ink-muted);">Sin solicitudes ARCO pendientes.</p>';
    }

    document.getElementById('rec-filter').addEventListener('change', function () { statusFilter = this.value; load(); });
    load();
  }

  // ==================== VISTA: AUDITORÍA, SISTEMA Y RESPALDOS ====================
  async function renderSistemaView(main) {
    initScrollTopAndShortcuts();
    var role = getSession().user.role;
    var isAdmin = role === 'admin_soporte';
    var auditRes = await apiFetch('/audit');
    var sys = isAdmin ? await apiFetch('/system/status') : null;
    var usersRes = isAdmin || role === 'presidente' ? await apiFetch('/users') : { users: [] };
    var legalRes = isAdmin ? await fetch('/intranet/api/rcw/public/legal-info').then(function (r) { return r.json(); }).catch(function () { return {}; }) : {};

    main.innerHTML =
      '<div class="page-head"><div><h1>Auditoría y Respaldos</h1><p>Trazabilidad completa de acciones críticas y descarga de copias en un clic.</p></div>' +
        '<div class="btn-row">' +
          ((isAdmin || role === 'presidente') ? '<button type="button" class="btn btn-gold" id="btn-handover">Cambio de directiva</button>' : '') +
          (isAdmin ? '<button type="button" class="btn btn-primary" id="btn-dl-db">Descargar SQLite (.db)</button><button type="button" class="btn" id="btn-dl-json">Descargar JSON</button>' : '') +
        '</div>' +
      '</div>' +
      (isAdmin
        ? '<div class="panel"><div class="panel-head"><h3>Datos legales editables (Privacidad y Libro de Reclamaciones)</h3></div>' +
            '<form id="legal-form" class="grid-2">' +
              '<div class="field"><label>Denominación institucional</label><input id="lg-den" value="' + esc(legalRes.legal_denominacion || '') + '"></div>' +
              '<div class="field"><label>RUC (dejar en blanco si no aplica)</label><input id="lg-ruc" class="mono" value="' + esc(legalRes.legal_ruc || '') + '"></div>' +
              '<div class="field"><label>Dirección oficial</label><input id="lg-dir" value="' + esc(legalRes.legal_direccion || '') + '"></div>' +
              '<div class="field"><label>Representante legal / Presidencia</label><input id="lg-rep" value="' + esc(legalRes.legal_representante || '') + '"></div>' +
              '<div class="field"><label>Correo de contacto</label><input id="lg-mail" type="email" value="' + esc(legalRes.legal_email || '') + '"></div>' +
              '<div class="field"><label>Teléfono / WhatsApp</label><input id="lg-tel" value="' + esc(legalRes.legal_telefono || '') + '"></div>' +
              '<div class="field"><label>Año de gestión</label><input id="lg-anio" type="number" class="mono" value="' + esc(legalRes.gestion_anio || 2026) + '"></div>' +
              '<div class="field" style="display:flex;align-items:flex-end;"><button type="submit" class="btn btn-primary">Guardar datos legales</button></div>' +
            '</form></div>'
        : '') +
      (sys && Array.isArray(sys.alerts) && sys.alerts.length
        ? '<div class="scan-result err" style="margin-bottom:14px;"><strong>Alertas del servidor:</strong><br>' + sys.alerts.map(function (a) { return '• ' + esc(a); }).join('<br>') + '</div>'
        : '') +
      (sys
        ? '<div class="kpi-grid">' +
            '<div class="kpi-card accent-green"><span class="kpi-label">Uptime servidor</span><strong class="kpi-val">' + Math.round((sys.uptimeSec || 0) / 60) + ' min</strong><span class="kpi-sub">SQLite ' + esc(sys.dbMode || 'wal') + '</span></div>' +
            '<div class="kpi-card"><span class="kpi-label">Tamaño BD</span><strong class="kpi-val">' + ((sys.dbSizeBytes || 0) / 1024).toFixed(1) + ' KB</strong></div>' +
            '<div class="kpi-card"><span class="kpi-label">Familias / Tickets</span><strong class="kpi-val">' + sys.sociosTotal + ' / ' + sys.ticketsTotal + '</strong></div>' +
            '<div class="kpi-card"><span class="kpi-label">Último backup auto</span><strong class="kpi-val" style="font-size:0.9rem;">' + esc(sys.latestBackup ? sys.latestBackup.filename : 'Hoy') + '</strong>' + (sys.backupAgeHours !== null ? '<span class="kpi-sub">Hace ' + sys.backupAgeHours + ' h</span>' : '') + '</div>' +
            '<div class="kpi-card ' + (sys.diskUsedPct !== null && sys.diskUsedPct >= 80 ? 'accent-red' : 'accent-green') + '"><span class="kpi-label">Disco servidor</span><strong class="kpi-val">' + (sys.diskUsedPct !== null ? sys.diskUsedPct + '%' : 'OK') + '</strong>' + (sys.diskFreeMb !== null ? '<span class="kpi-sub">' + sys.diskFreeMb + ' MB libres</span>' : '') + '</div>' +
          '</div>'
        : '') +
      '<div class="panel"><div class="panel-head"><h3>Cuentas directivas y vocales</h3>' + ((isAdmin || role === 'presidente') ? '<button type="button" class="btn btn-sm btn-primary" id="btn-new-user">+ Crear cuenta</button>' : '') + '</div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Usuario</th><th>Nombre</th><th>Rol</th><th>Estado</th></tr></thead><tbody>' +
        (usersRes.users || []).map(function (u) {
          return '<tr><td class="mono">' + esc(u.username) + '</td><td>' + esc(u.full_name) + '</td><td><span class="badge badge-green">' + esc(ROLE_LABELS[u.role] || u.role) + '</span></td><td>' + esc(u.status) + '</td></tr>';
        }).join('') +
        '</tbody></table></div></div>' +
      ((isAdmin || role === 'presidente')
        ? '<div class="panel"><div class="panel-head"><h3>Cuentas de Padres de Familia (Acceso con DNI)</h3><span id="sys-parents-total" class="mono" style="font-size:0.78rem;color:var(--ink-muted);">0 cuentas</span></div>' +
            '<div class="toolbar">' +
              '<input type="search" id="sys-parents-search" class="grow" placeholder="Buscar por DNI, nombre o código...">' +
              '<select id="sys-parents-filter"><option value="">Todos</option><option value="valid">Con DNI válido</option><option value="pending">Falta DNI</option></select>' +
            '</div>' +
            '<div id="sys-parents-table" class="table-wrap"></div>' +
            '<div id="sys-parents-pager" class="btn-row" style="justify-content:flex-end;margin-top:12px;"></div>' +
          '</div>'
        : '') +
      '<div class="panel"><div class="panel-head"><h3>Logs de auditoría recientes</h3></div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Detalle</th></tr></thead><tbody>' +
        (auditRes.logs || []).slice(0, 60).map(function (l) {
          return '<tr><td class="mono" style="font-size:0.72rem;">' + esc(l.created_at) + '</td><td class="mono">' + esc(l.user_name) + '</td><td><span class="badge badge-muted">' + esc(l.action) + '</span></td><td style="font-size:0.78rem;">' + esc(l.details) + '</td></tr>';
        }).join('') +
        '</tbody></table></div></div>';

    var handoverBtn = document.getElementById('btn-handover');
    if (handoverBtn) {
      handoverBtn.addEventListener('click', function () {
        openModal({
          title: 'Flujo guiado: Cambio de directiva',
          subtitle: 'Cierra y bloquea los eventos abiertos en solo lectura, actualiza el año de gestión y rota las contraseñas de cargos.',
          bodyHtml:
            '<form id="ho-form">' +
              '<div class="field"><label>Nuevo año de gestión *</label><input id="ho-year" type="number" class="mono" value="' + (new Date().getFullYear() + 1) + '" required></div>' +
              '<div class="field"><label>Nueva contraseña temporal para cargos (mín. 6) *</label><input id="ho-pass" type="text" required minlength="6" placeholder="Ej: Apafa2027!"></div>' +
              '<div class="btn-row" style="justify-content:flex-end;"><button type="submit" class="btn btn-danger">Ejecutar cierre y traspaso</button></div>' +
            '</form>',
          onMount: function (close) {
            document.getElementById('ho-form').addEventListener('submit', async function (e) {
              e.preventDefault();
              try {
                var r = await apiFetch('/admin/handover', {
                  method: 'POST',
                  body: JSON.stringify({
                    new_year: Number(document.getElementById('ho-year').value),
                    new_password: document.getElementById('ho-pass').value
                  })
                });
                close();
                showToast('Traspaso completado a gestión ' + r.newYear + '. Roles rotados: ' + r.rotated.join(', '));
                renderSistemaView(main);
              } catch (err) { showToast(err.message, 'err'); }
            });
          }
        });
      });
    }

    if (isAdmin) {
      var legalForm = document.getElementById('legal-form');
      if (legalForm) {
        legalForm.addEventListener('submit', async function (e) {
          e.preventDefault();
          try {
            await apiFetch('/settings/legal', {
              method: 'PUT',
              body: JSON.stringify({
                legal_denominacion: document.getElementById('lg-den').value,
                legal_ruc: document.getElementById('lg-ruc').value,
                legal_direccion: document.getElementById('lg-dir').value,
                legal_representante: document.getElementById('lg-rep').value,
                legal_email: document.getElementById('lg-mail').value,
                legal_telefono: document.getElementById('lg-tel').value,
                gestion_anio: document.getElementById('lg-anio').value
              })
            });
            showToast('Datos legales actualizados.');
          } catch (err) { showToast(err.message, 'err'); }
        });
      }
      var dlWithAuth = async function (endpoint, fileName) {
        var sess = getSession();
        var res = await fetch('/intranet/api/rcw' + endpoint, { headers: { Authorization: 'Bearer ' + sess.token } });
        if (!res.ok) { showToast('No se pudo descargar el respaldo', 'err'); return; }
        var blob = await res.blob();
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = fileName;
        a.click();
        URL.revokeObjectURL(a.href);
      };
      document.getElementById('btn-dl-db').addEventListener('click', function () { dlWithAuth('/backup', 'rcw_apafa_backup.db'); });
      document.getElementById('btn-dl-json').addEventListener('click', function () { dlWithAuth('/backup/json', 'rcw_apafa_backup.json'); });
    }
    if (isAdmin || role === 'presidente') {
      var pPage = 1;
      var pQuery = '';
      var pFilter = '';
      var pTimer = null;

      async function loadParentAccounts() {
        var tblEl = document.getElementById('sys-parents-table');
        if (tblEl) tblEl.innerHTML = renderTableSkeleton(5);
        var res = await apiFetch('/socios?page=' + pPage + '&limit=25&q=' + encodeURIComponent(pQuery) + '&dniFilter=' + encodeURIComponent(pFilter));
        var list = res.socios || [];
        var totalEl = document.getElementById('sys-parents-total');
        if (totalEl) totalEl.textContent = (res.total || 0) + ' cuentas';
        if (!tblEl) return;

        tblEl.innerHTML = list.length
          ? '<table class="data-table"><thead><tr><th>Usuario (DNI)</th><th>Código</th><th>Apoderado</th><th>WhatsApp</th><th>Acceso / Clave</th><th>Acciones</th></tr></thead><tbody>' +
            list.map(function (s) {
              var isPend = String(s.dni || '').indexOf('PEND-') === 0;
              var accessBadge = isPend
                ? '<span class="badge badge-red">Bloqueada (Falta DNI)</span>'
                : (s.hasCustomPassword
                    ? '<span class="badge badge-yellow">Personalizada</span>'
                    : '<span class="badge badge-green">Inicial = DNI</span>');
              return '<tr>' +
                '<td class="mono"><strong>' + esc(s.dni) + '</strong><button type="button" class="copy-chip-btn" data-sys-copy="' + esc(s.dni) + '" data-sys-lbl="DNI" title="Copiar DNI"><i data-lucide="copy"></i></button></td>' +
                '<td class="mono" style="font-size:0.76rem;">' + esc(s.code) + '<button type="button" class="copy-chip-btn" data-sys-copy="' + esc(s.code) + '" data-sys-lbl="Código" title="Copiar código"><i data-lucide="copy"></i></button></td>' +
                '<td><strong>' + esc(s.parent_name) + '</strong>' + (s.occupation ? '<br><span style="font-size:0.72rem;color:var(--ink-soft);">' + esc(s.occupation) + '</span>' : '') + '</td>' +
                '<td class="mono" style="font-size:0.76rem;">' + esc(s.phone || '—') + '</td>' +
                '<td>' + accessBadge + '</td>' +
                '<td><div class="btn-row">' +
                  '<button type="button" class="btn btn-sm" data-sys-qr-soc="' + s.id + '"><i data-lucide="qr-code"></i> QR / Barras</button>' +
                  '<button type="button" class="btn btn-sm" data-sys-edit-soc="' + s.id + '">Editar DNI/Datos</button>' +
                  (!isPend ? '<button type="button" class="btn btn-sm btn-gold" data-sys-reset-soc="' + s.id + '">Restablecer clave</button>' : '') +
                '</div></td>' +
              '</tr>';
            }).join('') +
            '</tbody></table>'
          : '<p style="font-size:0.84rem;color:var(--ink-muted);padding:12px 0;">No se encontraron cuentas de padres.</p>';

        tblEl.querySelectorAll('[data-sys-copy]').forEach(function (b) {
          b.addEventListener('click', function () {
            copyTextWithToast(b.getAttribute('data-sys-copy'), b.getAttribute('data-sys-lbl'));
          });
        });

        tblEl.querySelectorAll('[data-sys-qr-soc]').forEach(function (b) {
          b.addEventListener('click', function () {
            var sid = Number(b.getAttribute('data-sys-qr-soc'));
            var socio = list.find(function (x) { return Number(x.id) === sid; });
            if (socio) openSocioQrBarcodeModal(socio);
          });
        });

        tblEl.querySelectorAll('[data-sys-edit-soc]').forEach(function (b) {
          b.addEventListener('click', function () {
            var sid = Number(b.getAttribute('data-sys-edit-soc'));
            var socio = list.find(function (x) { return Number(x.id) === sid; });
            if (socio) openEditSocioModal(socio, loadParentAccounts);
          });
        });

        tblEl.querySelectorAll('[data-sys-reset-soc]').forEach(function (b) {
          b.addEventListener('click', async function () {
            var sid = Number(b.getAttribute('data-sys-reset-soc'));
            if (!window.confirm('¿Restablecer la contraseña de este apoderado a su DNI inicial?')) return;
            try {
              await apiFetch('/socios/' + sid + '/reset-password', { method: 'POST' });
              showToast('Clave restablecida al DNI inicial.');
              loadParentAccounts();
            } catch (err) { showToast(err.message, 'err'); }
          });
        });

        var totalPages = Math.max(1, Math.ceil((res.total || 0) / 25));
        var pagerEl = document.getElementById('sys-parents-pager');
        if (pagerEl) {
          pagerEl.innerHTML =
            '<button type="button" class="btn btn-sm" id="sys-pg-prev"' + (pPage <= 1 ? ' disabled' : '') + '>Anterior</button>' +
            '<span class="mono" style="font-size:0.78rem;">Página ' + pPage + ' / ' + totalPages + '</span>' +
            '<button type="button" class="btn btn-sm" id="sys-pg-next"' + (pPage >= totalPages ? ' disabled' : '') + '>Siguiente</button>';
          document.getElementById('sys-pg-prev').addEventListener('click', function () { pPage--; loadParentAccounts(); });
          document.getElementById('sys-pg-next').addEventListener('click', function () { pPage++; loadParentAccounts(); });
        }
        safeIcons();
      }

      var spSearch = document.getElementById('sys-parents-search');
      if (spSearch) {
        spSearch.addEventListener('input', function () {
          pQuery = this.value.trim();
          pPage = 1;
          clearTimeout(pTimer);
          pTimer = setTimeout(loadParentAccounts, 220);
        });
      }
      var spFilter = document.getElementById('sys-parents-filter');
      if (spFilter) {
        spFilter.addEventListener('change', function () {
          pFilter = this.value;
          pPage = 1;
          loadParentAccounts();
        });
      }
      loadParentAccounts();
    }

    var newUserBtn = document.getElementById('btn-new-user');
    if (newUserBtn) {
      newUserBtn.addEventListener('click', function () {
        openModal({
          title: 'Crear cuenta directiva / vocal',
          bodyHtml:
            '<form id="nu-form">' +
              '<div class="grid-2"><div class="field"><label>Usuario *</label><input id="nu-user" required></div><div class="field"><label>Contraseña (mín. 8, 1 Mayús., 1 núm.) *</label><input id="nu-pass" required minlength="8"></div></div>' +
              '<div class="field"><label>Nombre completo *</label><input id="nu-name" required></div>' +
              '<div class="field"><label>Rol *</label><select id="nu-role"><option value="vocal">Vocal de Puerta</option><option value="secretaria">Secretaría (solo lectura)</option><option value="tesoreria">Tesorería</option><option value="vicepresidente">Vicepresidencia</option><option value="presidente">Presidencia</option>' + (isAdmin ? '<option value="admin_soporte">Soporte DC Corp</option>' : '') + '</select></div>' +
              '<div class="btn-row" style="justify-content:flex-end;"><button type="submit" class="btn btn-primary">Crear cuenta</button></div>' +
            '</form>',
          onMount: function (close) {
            document.getElementById('nu-form').addEventListener('submit', async function (e) {
              e.preventDefault();
              try {
                await apiFetch('/users', {
                  method: 'POST',
                  body: JSON.stringify({
                    username: document.getElementById('nu-user').value,
                    password: document.getElementById('nu-pass').value,
                    full_name: document.getElementById('nu-name').value,
                    role: document.getElementById('nu-role').value
                  })
                });
                close();
                showToast('Cuenta creada.');
                renderSistemaView(main);
              } catch (err) { showToast(err.message, 'err'); }
            });
          }
        });
      });
    }
  }

  // ==================== VISTA: AUTODIAGNÓSTICO ("PROBAR EQUIPO") ====================
  function renderDiagnosticoView(main) {
    var online = navigator.onLine;
    var qLen = getOfflineQueue().length;
    var muted = localStorage.getItem(SOUND_MUTED_KEY) === '1';
    var vol = localStorage.getItem(SOUND_VOL_KEY) || 'alto';

    main.innerHTML =
      '<div class="page-head">' +
        '<div><h1>Probar equipo (Autodiagnóstico)</h1><p>Verifica pistola 2D USB, ticketera térmica 80 mm, red/cola offline y audio de patio en 10 segundos.</p></div>' +
      '</div>' +
      '<div class="grid-2">' +
        '<div class="panel">' +
          '<div class="panel-head"><h3>1. Lector 2D USB (Zebra / Honeywell)</h3><span id="diag-usb-pill" class="usb-focus-pill paused">En pausa</span></div>' +
          '<p style="font-size:0.8rem;color:var(--ink-muted);margin:0 0 10px;">Dispara un código de barras o QR aquí. Verifica que <code>\'</code> y <code>´</code> se conviertan a <code>-</code>.</p>' +
          '<form id="diag-scan-form">' +
            '<input id="diag-scan-inp" class="scanner-input" type="text" autocomplete="off" placeholder="Escanea aquí + Enter">' +
          '</form>' +
          '<div id="diag-scan-out" style="margin-top:10px;font-size:0.82rem;"></div>' +
        '</div>' +
        '<div class="panel">' +
          '<div class="panel-head"><h3>2. Ticketera térmica 80 mm</h3><span class="badge badge-muted">72 mm útil</span></div>' +
          '<p style="font-size:0.8rem;color:var(--ink-muted);margin:0 0 12px;">Imprime un ticket de alineación sin valor contable con QR escaneable para probarlo de vuelta con el lector USB.</p>' +
          '<div class="btn-row">' +
            '<button type="button" class="btn btn-primary" id="diag-print-80"><i data-lucide="printer"></i> Imprimir ticket de prueba</button>' +
            '<button type="button" class="btn" id="diag-print-58">Probar 58 mm</button>' +
          '</div>' +
        '</div>' +
        '<div class="panel">' +
          '<div class="panel-head"><h3>3. Red y cola offline</h3><span class="sync-badge ' + (online ? 'online' : 'offline') + '">' + (online ? 'Online' : 'Offline') + '</span></div>' +
          '<p style="font-size:0.86rem;margin:0 0 12px;">Registros pendientes en cola local: <strong class="mono" id="diag-q-count">' + qLen + '</strong></p>' +
          '<button type="button" class="btn btn-primary" id="diag-sync-btn"><i data-lucide="refresh-cw"></i> Sincronizar ahora</button>' +
        '</div>' +
        '<div class="panel">' +
          '<div class="panel-head"><h3>4. Audio de patio (Web Audio API)</h3><span class="badge ' + (muted ? 'badge-yellow' : 'badge-green') + '">' + (muted ? 'Silenciado' : ('Vol: ' + vol)) + '</span></div>' +
          '<p style="font-size:0.8rem;color:var(--ink-muted);margin:0 0 12px;">Prueba los 3 tonos diferenciados en el parlante externo (100% offline).</p>' +
          '<div class="btn-row">' +
            '<button type="button" class="btn btn-primary btn-sm" id="diag-tone-ok">OK (880→1175 Hz)</button>' +
            '<button type="button" class="btn btn-gold btn-sm" id="diag-tone-dup">Duplicado (520 Hz)</button>' +
            '<button type="button" class="btn btn-danger btn-sm" id="diag-tone-alert">Alerta / Deuda (220 Hz)</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    safeIcons();

    var dInp = document.getElementById('diag-scan-inp');
    var dPill = document.getElementById('diag-usb-pill');
    function syncDiagPill(active) {
      dPill.className = 'usb-focus-pill ' + (active ? 'active' : 'paused');
      dPill.textContent = active ? 'Lector activo' : 'En pausa — clic para activar';
    }
    dInp.addEventListener('focus', function () { syncDiagPill(true); });
    dInp.addEventListener('blur', function () { syncDiagPill(false); });
    dPill.addEventListener('click', function () { dInp.focus(); });
    dInp.focus();

    document.getElementById('diag-scan-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var raw = dInp.value;
      var norm = normalizeScanInput(raw);
      var out = document.getElementById('diag-scan-out');
      var kind = /^\d{8}$/.test(norm) ? 'DNI (8 dígitos)' : (norm ? 'Código / QR' : 'Vacío');
      out.innerHTML =
        '<div class="scan-result ok">' +
          '<div><strong>Crudo recibido:</strong> <span class="mono">' + esc(JSON.stringify(raw)) + '</span></div>' +
          '<div><strong>Normalizado:</strong> <span class="mono">' + esc(norm) + '</span></div>' +
          '<div><strong>Tipo detectado:</strong> ' + esc(kind) + '</div>' +
        '</div>';
      playScanTone(norm ? 'ok' : 'alert');
      dInp.value = '';
      dInp.focus();
    });

    document.getElementById('diag-print-80').addEventListener('click', function () { window.RcwPrint.printTestTicket('80'); });
    document.getElementById('diag-print-58').addEventListener('click', function () { window.RcwPrint.printTestTicket('58'); });
    document.getElementById('diag-sync-btn').addEventListener('click', async function () {
      await flushOfflineQueue();
      document.getElementById('diag-q-count').textContent = String(getOfflineQueue().length);
    });
    document.getElementById('diag-tone-ok').addEventListener('click', function () { localStorage.setItem(SOUND_MUTED_KEY, '0'); playScanTone('ok'); });
    document.getElementById('diag-tone-dup').addEventListener('click', function () { localStorage.setItem(SOUND_MUTED_KEY, '0'); playScanTone('duplicate'); });
    document.getElementById('diag-tone-alert').addEventListener('click', function () { localStorage.setItem(SOUND_MUTED_KEY, '0'); playScanTone('alert'); });
  }

  // ==================== INICIALIZACIÓN ====================
  function init() {
    applySavedTheme();
    safeIcons();

    if (window.RcwFeedback) {
      window.RcwFeedback.renderDemoAccessPanel('demo-access-panel');
      var updateFbBadge = function () {
        var n = window.RcwFeedback.getPendingCount();
        var b = document.getElementById('fb-pending-badge');
        if (b) { b.textContent = String(n); b.classList.toggle('hidden', n === 0); }
      };
      updateFbBadge();
      var fbBtn = document.getElementById('btn-open-feedback');
      if (fbBtn) {
        fbBtn.addEventListener('click', function (e) {
          e.preventDefault();
          var sess = getSession();
          var u = sess && sess.user;
          window.RcwFeedback.openFeedbackModal({
            defaultSender: u ? (u.fullName + ' (' + (ROLE_LABELS[u.role] || u.role) + ')') : 'Evaluador',
            defaultModule: currentView === 'tesoreria' ? 'Tesorería' : (currentView === 'asistencia' ? 'Asistencia / Escáner' : 'Otro'),
            onSaved: updateFbBadge
          });
        });
      }
    }

    document.getElementById('toggle-pass').addEventListener('click', function () {
      var p = document.getElementById('login-pass');
      p.type = p.type === 'password' ? 'text' : 'password';
    });

    document.getElementById('btn-open-dni-public').addEventListener('click', openPublicDniModal);
    document.getElementById('btn-open-verify-ticket').addEventListener('click', function () { openVerifyTicketModal(''); });

    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredInstallPrompt = e;
      var ib = document.getElementById('btn-install-pwa');
      if (ib) ib.classList.remove('hidden');
    });
    var pwaBtn = document.getElementById('btn-install-pwa');
    if (pwaBtn) {
      pwaBtn.addEventListener('click', async function () {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice.catch(function () {});
        deferredInstallPrompt = null;
        pwaBtn.classList.add('hidden');
      });
    }

    document.getElementById('btn-theme-toggle').addEventListener('click', function () {
      var isDark = document.body.classList.toggle('theme-dark');
      localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    });

    var guideBtn = document.getElementById('btn-role-guide');
    if (guideBtn) {
      guideBtn.addEventListener('click', function () {
        var r = (getSession() && getSession().user && getSession().user.role) || 'padres_familia';
        var guides = {
          tesoreria: ['Usa la pestaña Cobrar y Tickets para buscar por DNI/pistola USB y emitir TKT-2026-XXXX.', 'Valida los pagos Yape/Plin reportados por padres en Vouchers por Validar.', 'Al terminar el día, ingresa el efectivo físico contado en Arqueo y Cierre.'],
          vocal: ['Activa el Modo Patio si estás al sol y verifica que el lector USB indique activo.', 'Escanea QR/código de barras o escribe DNI/nombre del estudiante.', 'Si un padre vino sin carné, registra una incidencia en puerta.'],
          secretaria: ['Importa familias con Excel detectando DNIs duplicados y hermanos automáticamente.', 'Gestiona Justificaciones, Reclamaciones (REC-) y Solicitudes ARCO.', 'Emite convocatorias listas para copiar por WhatsApp.'],
          presidente: ['Revisa KPIs sincronizados de Tesorería (Saldo neto, Vouchers pendientes) y quórum.', 'Aprueba exoneraciones, reaperturas de eventos y anulaciones de días cerrados.', 'Descarga la Rendición de Cuentas para Asamblea.'],
          padres_familia: ['Presenta tu Tarjeta APAFA (QR o código de barras) en puerta o descárgala en PNG.', 'Reporta tus pagos Yape/Plin/Transferencia para recibir tu ticket.', 'Cambia tu contraseña inicial (DNI) para mayor seguridad.']
        };
        var steps = guides[r] || guides.presidente;
        openModal({
          title: 'Guía rápida — ' + (ROLE_LABELS[r] || r),
          subtitle: 'Primeros pasos para operar la Intranet APAFA (668-7263).',
          bodyHtml: steps.map(function (st, i) {
            return '<div class="guide-step"><span class="guide-step-num">' + (i + 1) + '</span><span>' + esc(st) + '</span></div>';
          }).join('')
        });
      });
    }

    document.getElementById('mobile-nav-btn').addEventListener('click', function () {
      document.getElementById('app-sidebar').classList.toggle('open');
    });

    document.getElementById('btn-logout').addEventListener('click', function () {
      stopAllCameras();
      setSession(null);
      renderLoginState();
    });

    document.querySelectorAll('[data-nav]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var target = a.getAttribute('data-nav');
        if (target === 'index' || target === 'external') return;
        e.preventDefault();
        navigate(target);
      });
    });

    document.getElementById('login-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var errEl = document.getElementById('login-error');
      var btn = document.getElementById('btn-login-submit');
      errEl.classList.remove('show');
      btn.disabled = true;
      btn.textContent = 'Verificando...';
      try {
        var res = await apiFetch('/auth/login', {
          method: 'POST',
          body: JSON.stringify({
            username: document.getElementById('login-user').value.trim(),
            password: document.getElementById('login-pass').value
          })
        });
        setSession(res);
        enterApp();
      } catch (err) {
        errEl.textContent = err.message || 'Credenciales incorrectas';
        errEl.classList.add('show');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Ingresar a la Intranet';
      }
    });

    window.addEventListener('online', function () { updateNetworkBadges(); flushOfflineQueue(); });
    window.addEventListener('offline', updateNetworkBadges);
    document.addEventListener('visibilitychange', function () { if (document.hidden) stopAllCameras(); });

    // Verificar si se abrió desde el QR de un ticket térmico
    var params = new URLSearchParams(window.location.search || '');
    var vt = params.get('verify_ticket');
    if (vt) {
      openVerifyTicketModal(vt);
    }

    if (getSession()) enterApp();
    else renderLoginState();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
