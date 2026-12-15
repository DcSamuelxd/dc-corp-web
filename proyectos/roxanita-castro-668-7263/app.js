(function () {
  'use strict';

  var SESSION_KEY = 'roxanita_session_v2';
  var OFFLINE_QUEUE_KEY = 'rcw_offline_queue_v1';
  var THEME_KEY = 'rcw_theme_v1';
  var cameraStream = null;
  var cameraTimer = null;
  var chartNiveles = null;
  var chartAsistencia = null;

  var ROLE_LABELS = {
    admin_soporte: 'Admin Soporte',
    presidente: 'Presidencia',
    tesorero: 'Tesorería',
    vocal_puerta: 'Vocal Puerta',
    apafa: 'APAFA',
    padres_familia: 'Padres de Familia'
  };

  var DEMO_ACCOUNTS = {
    admin: { pass: '1234', role: 'admin_soporte', fullName: 'Administrador de Soporte' },
    apafa: { pass: '1234', role: 'apafa', fullName: 'Directiva APAFA' },
    vocal: { pass: '1234', role: 'vocal_puerta', fullName: 'Vocal de Puerta' },
    padre: { pass: '1234', role: 'padres_familia', fullName: 'Padre / Apoderado' }
  };

  function esc(v) {
    if (v === null || v === undefined) return '';
    return String(v).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }

  function getInitials(name) {
    var parts = String(name || 'AP').trim().split(/\s+/);
    return ((parts[0] ? parts[0][0] : 'A') + (parts[1] ? parts[1][0] : '')).toUpperCase();
  }

  function safeIcons() {
    try { if (typeof lucide !== 'undefined') lucide.createIcons(); } catch (e) {}
  }

  function animateCountUp(el, target, prefix, decimals) {
    if (!el) return;
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      el.textContent = (prefix || '') + Number(target).toFixed(decimals || 0);
      return;
    }
    var start = performance.now();
    var duration = 650;
    function step(now) {
      var p = Math.min(1, (now - start) / duration);
      var eased = 1 - Math.pow(1 - p, 3);
      var val = target * eased;
      el.textContent = (prefix || '') + (decimals ? val.toFixed(decimals) : Math.round(val).toLocaleString('es-PE'));
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function getStore() {
    return window.RoxanitaStore || { data: { socios: [], events: [], attendance: [], comunicados: [], auditLogs: [] } };
  }

  function localEnsureData() {
    var store = getStore();
    if (!store.data) store.data = {};
    if (!Array.isArray(store.data.socios)) store.data.socios = [];
    if (!Array.isArray(store.data.events)) store.data.events = [];
    if (!Array.isArray(store.data.attendance)) store.data.attendance = [];
    if (!Array.isArray(store.data.comunicados)) store.data.comunicados = [];
    if (!Array.isArray(store.data.auditLogs)) store.data.auditLogs = [];
    if (!Array.isArray(store.data.blockedBarcodes)) store.data.blockedBarcodes = [];
    if (!Array.isArray(store.data.cuotas) || store.data.cuotas.length === 0) {
      var s1 = store.data.socios[0] || { id: 's-1', dni: '45891234', parentName: 'Carlos García' };
      var s2 = store.data.socios[1] || { id: 's-2', dni: '41239876', parentName: 'María Rodríguez' };
      store.data.cuotas = [
        { id: 'c-1', socio_id: s1.id, parent_name: s1.parentName, dni: s1.dni, concept: 'Cuota anual APAFA 2026', type: 'cuota', amount: 50, paid_amount: 50, status: 'pagado' },
        { id: 'c-2', socio_id: s2.id, parent_name: s2.parentName, dni: s2.dni, concept: 'Cuota anual APAFA 2026', type: 'cuota', amount: 50, paid_amount: 20, status: 'parcial' }
      ];
    }
    return store;
  }

  function showToast(msg, type) {
    var root = document.getElementById('toast-root');
    if (!root) return;
    var el = document.createElement('div');
    el.className = 'toast toast-' + (type || 'ok');
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3200);
  }

  function openModal(opts) {
    var root = document.getElementById('modal-root');
    if (!root) return;
    root.innerHTML =
      '<div class="modal-backdrop" id="rcw-modal-backdrop">' +
        '<div class="modal-box" role="dialog" aria-modal="true">' +
          '<div class="modal-head">' +
            '<h3>' + esc(opts.title || '') + '</h3>' +
            '<button type="button" class="modal-close" id="rcw-modal-close" aria-label="Cerrar">✕</button>' +
          '</div>' +
          (opts.subtitle ? '<p style="margin:0 0 14px;font-size:0.85rem;color:var(--ink-muted);">' + esc(opts.subtitle) + '</p>' : '') +
          '<div id="rcw-modal-body">' + (opts.bodyHtml || '') + '</div>' +
        '</div>' +
      '</div>';

    function close() { root.innerHTML = ''; }
    document.getElementById('rcw-modal-close').addEventListener('click', close);
    document.getElementById('rcw-modal-backdrop').addEventListener('click', function (e) {
      if (e.target.id === 'rcw-modal-backdrop') close();
    });
    if (typeof opts.onMount === 'function') opts.onMount(close);
  }

  function playBeep(ok) {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      var ctx = new Ctx();
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = ok ? 'sine' : 'triangle';
      osc.frequency.value = ok ? 880 : 240;
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + (ok ? 0.14 : 0.25));
      osc.stop(ctx.currentTime + (ok ? 0.15 : 0.26));
    } catch (e) {}
  }

  function stopCamera() {
    if (cameraTimer) { clearInterval(cameraTimer); cameraTimer = null; }
    if (cameraStream && cameraStream.getTracks) {
      cameraStream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
    }
    cameraStream = null;
  }

  function initTheme() {
    var saved = localStorage.getItem(THEME_KEY) || 'light';
    document.documentElement.setAttribute('data-theme', saved);
    var btn = document.getElementById('btn-theme-toggle');
    if (btn) {
      btn.addEventListener('click', function () {
        var cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', cur);
        localStorage.setItem(THEME_KEY, cur);
      });
    }
  }

  function getSession() {
    try { var raw = sessionStorage.getItem(SESSION_KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  function saveSession(s) { try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch (e) {} }
  function clearSession() { try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {} }

  function getOfflineQueue() {
    try { return JSON.parse(localStorage.getItem(OFFLINE_QUEUE_KEY) || '[]'); } catch (e) { return []; }
  }
  function saveOfflineQueue(q) {
    try { localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(q)); } catch (e) {}
    updateSyncBadge();
  }

  function updateSyncBadge() {
    var badge = document.getElementById('sync-badge');
    if (!badge) return;
    var q = getOfflineQueue();
    if (!navigator.onLine) {
      badge.className = 'sync-badge offline';
      badge.textContent = 'Offline (' + q.length + ')';
    } else if (q.length > 0) {
      badge.className = 'sync-badge offline';
      badge.textContent = 'Sincronizando (' + q.length + ')';
    } else {
      badge.className = 'sync-badge online';
      badge.textContent = 'En línea';
    }
  }

  function apiFetch(path, options) {
    var session = getSession();
    var opts = options || {};
    opts.headers = opts.headers || {};
    if (session && session.token) opts.headers['Authorization'] = 'Bearer ' + session.token;
    if (opts.body && typeof opts.body === 'object' && !(opts.body instanceof FormData)) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(opts.body);
    }
    return fetch('/api/rcw' + path, opts).then(function (res) {
      var ct = res.headers.get('content-type') || '';
      if (ct.indexOf('application/json') === -1) {
        var e = new Error('API no disponible');
        e.isApiUnavailable = true;
        throw e;
      }
      return res.json().then(function (data) {
        if (!res.ok) {
          var err = new Error(data.error || 'Error de servidor');
          err.status = res.status;
          throw err;
        }
        return data;
      });
    });
  }

  function syncOfflineQueue() {
    if (!navigator.onLine) return;
    var q = getOfflineQueue();
    if (!q.length) { updateSyncBadge(); return; }
    var remaining = [];
    var chain = Promise.resolve();
    q.forEach(function (item) {
      chain = chain.then(function () {
        return apiFetch('/events/' + item.eventId + '/attendance', {
          method: 'POST', body: { code: item.code, mode: item.mode }
        }).catch(function () { remaining.push(item); });
      });
    });
    chain.then(function () {
      saveOfflineQueue(remaining);
      if (remaining.length === 0) showToast('Asistencias offline sincronizadas', 'ok');
    });
  }

  function canManage(session, roles) { return session && roles.indexOf(session.role) !== -1; }

  function setActiveNav(navName) {
    document.querySelectorAll('.sidebar-nav a[data-nav], .mobile-dock a[data-nav]').forEach(function (a) {
      if (a.getAttribute('data-nav') === navName) a.classList.add('active');
      else a.classList.remove('active');
    });
  }

  // ==================== HELPERS HÍBRIDOS ====================
  function hybridEvents() {
    return apiFetch('/events').catch(function () {
      var d = localEnsureData().data;
      return {
        events: (d.events || []).map(function (ev, idx) {
          return {
            id: ev.id || ('evt-' + idx),
            title: ev.title || ev.nombre || 'Evento',
            event_date: ev.event_date || ev.date || new Date().toISOString().slice(0, 10),
            start_time: ev.start_time || '08:30',
            tolerance_min: ev.tolerance_min || 15,
            status: ev.status || 'abierto',
            fine_amount: ev.fine_amount || 20
          };
        })
      };
    });
  }

  function hybridSocios(q, level) {
    return apiFetch('/socios?q=' + encodeURIComponent(q || '') + '&level=' + encodeURIComponent(level || '')).catch(function () {
      var store = localEnsureData();
      var res = typeof store.findByQuery === 'function' ? store.findByQuery(q || '', 1, 80) : { results: store.data.socios };
      var list = (res.results || []).map(function (s) {
        return {
          id: s.id, code: s.code, dni: s.dni, parent_name: s.parentName || s.parent_name,
          barcode: s.barcode,
          hijos: s.hijos || (s.studentName ? [{ student_name: s.studentName, level: s.level, grade_section: s.gradeSection || '' }] : []),
          saldoPendiente: 0
        };
      });
      if (level) list = list.filter(function (s) { return s.hijos.some(function (h) { return h.level === level; }); });
      return { socios: list };
    });
  }

  function hybridMarkAttendance(eventId, code, mode) {
    return apiFetch('/events/' + eventId + '/attendance', {
      method: 'POST', body: { code: code, mode: mode }
    }).catch(function (err) {
      if (err.status && err.status !== 404) throw err;
      var store = localEnsureData();
      var d = store.data;
      if (d.blockedBarcodes.indexOf(code) !== -1) throw new Error('STICKER ANULADO: código dado de baja.');
      var socio = (d.socios || []).find(function (s) {
        return s.barcode === code || s.code === code.toUpperCase() || s.dni === code;
      });
      if (!socio) throw new Error('Socio no encontrado con ese código.');
      var dup = (d.attendance || []).some(function (a) {
        return String(a.eventId) === String(eventId) && String(a.socioId) === String(socio.id) && a.mode === mode;
      });
      if (dup) throw new Error('Asistencia ya registrada para este socio.');
      d.attendance.push({ id: 'att-' + Date.now(), eventId: eventId, socioId: socio.id, mode: mode, status: 'puntual', timestamp: new Date().toISOString() });
      if (typeof store.save === 'function') store.save();
      return { status: 'puntual', socio: { ...socio, parent_name: socio.parentName || socio.parent_name } };
    });
  }

  // ==================== CONSULTA PÚBLICA POR DNI ====================
  function openPublicDniModal() {
    openModal({
      title: 'Consulta rápida por DNI',
      subtitle: 'Ingresa el DNI del apoderado para ver su estado APAFA, asistencias y carné.',
      bodyHtml:
        '<form id="public-dni-form" class="scan-form">' +
          '<input id="public-dni-input" type="text" placeholder="Ej. 12345678" required>' +
          '<button type="submit">Consultar</button>' +
        '</form>' +
        '<div id="public-dni-result" style="margin-top:16px;"></div>',
      onMount: function () {
        document.getElementById('public-dni-form').addEventListener('submit', function (e) {
          e.preventDefault();
          var dni = document.getElementById('public-dni-input').value.trim();
          var resEl = document.getElementById('public-dni-result');
          resEl.innerHTML = 'Consultando...';
          fetch('/api/rcw/public/consulta-dni/' + encodeURIComponent(dni))
            .then(function (r) {
              var ct = r.headers.get('content-type') || '';
              if (ct.indexOf('application/json') === -1) throw new Error('local');
              return r.json().then(function (d) { if (!r.ok) throw new Error(d.error); return d; });
            })
            .catch(function () {
              var d = localEnsureData().data;
              var s = (d.socios || []).find(function (item) { return item.dni === dni; });
              if (!s) throw new Error('No se encontró un socio con ese DNI.');
              return {
                socio: { code: s.code, dni: s.dni, parent_name: s.parentName, barcode: s.barcode },
                hijos: [{ student_name: s.studentName, level: s.level, grade_section: s.gradeSection || '' }],
                asistencias: [],
                saldoPendiente: 0
              };
            })
            .then(function (data) {
              var s = data.socio;
              var hijosHtml = (data.hijos || []).map(function (h) {
                return '<li>' + esc(h.student_name) + ' — ' + esc(h.level) + '</li>';
              }).join('');
              resEl.innerHTML =
                '<div class="evento">' +
                  '<strong>' + esc(s.parent_name) + '</strong> (' + esc(s.code) + ')<br>' +
                  '<span>Sticker: <code>' + esc(s.barcode) + '</code></span> · ' +
                  '<span class="badge ' + (data.saldoPendiente > 0 ? 'badge-warn' : 'badge-ok') + '">' +
                    (data.saldoPendiente > 0 ? 'Deuda: S/ ' + Number(data.saldoPendiente).toFixed(2) : 'Al día') +
                  '</span>' +
                  '<ul style="margin:8px 0 0 18px;font-size:0.85rem;">' + hijosHtml + '</ul>' +
                '</div>';
            })
            .catch(function (err) {
              resEl.innerHTML = '<div class="scan-feedback err">' + esc(err.message) + '</div>';
            });
        });
      }
    });
  }

  // ==================== DASHBOARD BENTO ====================
  function renderDashboard(session) {
    var main = document.getElementById('main-content');
    if (!main) return;

    apiFetch('/kpis').catch(function () {
      var d = localEnsureData().data;
      var lvlCounts = { 'Inicial 668': 0, 'Primaria 7263': 0, 'Secundaria 7263': 0 };
      (d.socios || []).forEach(function (s) { if (lvlCounts[s.level] !== undefined) lvlCounts[s.level]++; });
      var attCounts = { puntual: 0, tardanza: 0, falta: 0, justificado: 0 };
      (d.attendance || []).forEach(function (a) { var st = a.status || 'puntual'; if (attCounts[st] !== undefined) attCounts[st]++; });
      var rec = 0, pend = 0;
      (d.cuotas || []).forEach(function (c) { rec += Number(c.paid_amount || 0); if (c.status !== 'pagado' && c.status !== 'exonerado') pend += Math.max(0, Number(c.amount) - Number(c.paid_amount || 0)); });
      return {
        totalSocios: (d.socios || []).length,
        eventos: { abiertos: (d.events || []).length, cerrados: 0 },
        porNivel: Object.keys(lvlCounts).map(function (k) { return { level: k, total: lvlCounts[k] }; }),
        asistenciasPorEstado: Object.keys(attCounts).map(function (k) { return { status: k, total: attCounts[k] }; }),
        finanzas: { recaudado: rec, pendiente: pend }
      };
    }).then(function (kpis) {
      var attMap = { puntual: 0, tardanza: 0, falta: 0, justificado: 0 };
      (kpis.asistenciasPorEstado || []).forEach(function (r) { attMap[r.status] = r.total; });
      var totalAtt = attMap.puntual + attMap.tardanza + attMap.falta + attMap.justificado;
      var pctAsist = kpis.totalSocios ? Math.min(100, Math.round(((attMap.puntual + attMap.tardanza) / kpis.totalSocios) * 100)) : 0;
      var rec = Number((kpis.finanzas && kpis.finanzas.recaudado) || 0);
      var pend = Number((kpis.finanzas && kpis.finanzas.pendiente) || 0);
      var pctRec = (rec + pend) > 0 ? Math.round((rec / (rec + pend)) * 100) : 100;

      main.innerHTML =
        '<div class="hero-banner card-reveal-enter">' +
          '<div>' +
            '<h2>Bienvenido, ' + esc(session.fullName) + '</h2>' +
            '<p>I.E. 7263 Roxanita Castro Witting (668-7263) · ' + esc(ROLE_LABELS[session.role] || session.role) + '</p>' +
          '</div>' +
          '<div class="hero-banner-actions">' +
            (canManage(session, ['admin_soporte', 'presidente', 'vocal_puerta', 'apafa']) ? '<button type="button" class="btn-banner" id="kpi-go-asist">Abrir Escáner de Puerta</button>' : '') +
            (canManage(session, ['admin_soporte', 'presidente', 'apafa']) ? '<button type="button" class="btn-banner-ghost" id="kpi-go-stick">Imprimir Stickers</button>' : '') +
          '</div>' +
        '</div>' +
        '<div class="kpi-grid">' +
          '<div class="kpi-card stagger-item" style="--stagger-i:0"><div class="kpi-top"><span class="kpi-icon"><i data-lucide="users"></i></span><span class="kpi-trend">Padrón</span></div><strong data-count-target="' + (kpis.totalSocios || 0) + '">0</strong><span class="kpi-sub">Familias registradas</span></div>' +
          '<div class="kpi-card stagger-item" style="--stagger-i:1"><div class="kpi-top"><span class="kpi-icon"><i data-lucide="calendar-check"></i></span><span class="kpi-trend">Activos</span></div><strong data-count-target="' + ((kpis.eventos && kpis.eventos.abiertos) || 0) + '">0</strong><span class="kpi-sub">Asambleas y faenas</span></div>' +
          '<div class="kpi-card stagger-item" style="--stagger-i:2"><div class="kpi-top"><span class="kpi-icon"><i data-lucide="check-circle-2"></i></span><span class="kpi-trend">' + pctAsist + '%</span></div><strong data-count-target="' + attMap.puntual + '">0</strong><span class="kpi-sub">Asistencias puntuales</span><div class="kpi-progress"><span style="width:0%" data-target-width="' + pctAsist + '%"></span></div></div>' +
          '<div class="kpi-card stagger-item" style="--stagger-i:3"><div class="kpi-top"><span class="kpi-icon amber"><i data-lucide="clock"></i></span><span class="kpi-trend">Total ' + totalAtt + '</span></div><strong data-count-target="' + (attMap.tardanza + attMap.justificado) + '">0</strong><span class="kpi-sub">Tardanzas y justificados</span></div>' +
          '<div class="kpi-card stagger-item" style="--stagger-i:4"><div class="kpi-top"><span class="kpi-icon"><i data-lucide="wallet"></i></span><span class="kpi-trend">' + pctRec + '%</span></div><strong data-count-target="' + rec + '" data-count-prefix="S/ " data-count-decimals="2">S/ 0.00</strong><span class="kpi-sub">Recaudado APAFA</span><div class="kpi-progress"><span style="width:0%" data-target-width="' + pctRec + '%"></span></div></div>' +
          '<div class="kpi-card stagger-item" style="--stagger-i:5"><div class="kpi-top"><span class="kpi-icon danger"><i data-lucide="alert-circle"></i></span><span class="kpi-trend">Por cobrar</span></div><strong data-count-target="' + pend + '" data-count-prefix="S/ " data-count-decimals="2">S/ 0.00</strong><span class="kpi-sub">Saldo pendiente</span></div>' +
        '</div>' +
        '<div class="panel-grid">' +
          '<div class="panel-card chart-card stagger-item" style="--stagger-i:6">' +
            '<div><h3>Estudiantes por nivel educativo</h3><p class="chart-sub">Distribución actual del padrón escolar</p></div>' +
            '<div class="chart-box"><canvas id="chart-niveles"></canvas></div>' +
          '</div>' +
          '<div class="panel-card chart-card stagger-item" style="--stagger-i:7">' +
            '<div><h3>Distribución de asistencias</h3><p class="chart-sub">Resumen consolidado de marcas registradas</p></div>' +
            '<div class="chart-box">' +
              '<canvas id="chart-asistencia"></canvas>' +
              '<div class="donut-center"><strong>' + totalAtt + '</strong><span>Marcas</span></div>' +
            '</div>' +
            '<div class="chart-legend-grid">' +
              '<div class="legend-pill"><span class="legend-left"><span class="legend-dot" style="background:#059669"></span>Puntual</span><strong>' + attMap.puntual + '</strong></div>' +
              '<div class="legend-pill"><span class="legend-left"><span class="legend-dot" style="background:#D97706"></span>Tardanza</span><strong>' + attMap.tardanza + '</strong></div>' +
              '<div class="legend-pill"><span class="legend-left"><span class="legend-dot" style="background:#DC2626"></span>Falta</span><strong>' + attMap.falta + '</strong></div>' +
              '<div class="legend-pill"><span class="legend-left"><span class="legend-dot" style="background:#2563EB"></span>Justificado</span><strong>' + attMap.justificado + '</strong></div>' +
            '</div>' +
          '</div>' +
        '</div>';

      main.querySelectorAll('[data-count-target]').forEach(function (el) {
        animateCountUp(
          el,
          parseFloat(el.getAttribute('data-count-target') || '0'),
          el.getAttribute('data-count-prefix') || '',
          parseInt(el.getAttribute('data-count-decimals') || '0', 10)
        );
      });
      requestAnimationFrame(function () {
        main.querySelectorAll('[data-target-width]').forEach(function (bar) {
          bar.style.width = bar.getAttribute('data-target-width');
        });
      });

      var b1 = document.getElementById('kpi-go-asist');
      if (b1) b1.addEventListener('click', function () { navigate('asistencia', session); });
      var b2 = document.getElementById('kpi-go-stick');
      if (b2) b2.addEventListener('click', function () { navigate('stickers', session); });

      if (typeof Chart !== 'undefined') {
        if (chartNiveles) chartNiveles.destroy();
        if (chartAsistencia) chartAsistencia.destroy();
        var nivelesLabels = (kpis.porNivel || []).map(function (n) { return n.level; });
        var nivelesData = (kpis.porNivel || []).map(function (n) { return n.total; });
        chartNiveles = new Chart(document.getElementById('chart-niveles'), {
          type: 'bar',
          data: {
            labels: nivelesLabels.length ? nivelesLabels : ['Inicial 668', 'Primaria 7263', 'Secundaria 7263'],
            datasets: [{ data: nivelesData.length ? nivelesData : [0, 0, 0], backgroundColor: ['#059669', '#10B981', '#34D399'], borderRadius: 8, maxBarThickness: 44 }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: { duration: 850, easing: 'easeOutQuart' },
            plugins: { legend: { display: false } },
            scales: {
              x: { grid: { display: false } },
              y: { beginAtZero: true, grid: { color: 'rgba(148, 163, 184, 0.16)' } }
            }
          }
        });
        chartAsistencia = new Chart(document.getElementById('chart-asistencia'), {
          type: 'doughnut',
          data: {
            labels: ['Puntual', 'Tardanza', 'Falta', 'Justificado'],
            datasets: [{ data: [attMap.puntual, attMap.tardanza, attMap.falta, attMap.justificado], backgroundColor: ['#059669', '#D97706', '#DC2626', '#2563EB'], borderWidth: 0 }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '76%',
            animation: { duration: 850, easing: 'easeOutQuart' },
            plugins: { legend: { display: false } }
          }
        });
      }
      safeIcons();
    });
  }

  // ==================== ESTACIÓN DE ASISTENCIA "MODO PUERTA" ====================
  function renderAsistencia(session) {
    var main = document.getElementById('main-content');
    if (!main) return;

    hybridEvents().then(function (data) {
      var events = data.events || [];
      var currentMode = 'entrada';

      main.innerHTML =
        '<div class="page-head"><div><h2>Estación de Asistencia — Modo Puerta</h2>' +
        '<p>Elige entre lector de código de barras (USB) o cámara, o usa el simulador para presentar la maqueta.</p></div>' +
        '<div class="panel-actions">' +
          (canManage(session, ['admin_soporte', 'presidente', 'apafa']) ? '<button type="button" class="btn-secondary-app" id="btn-new-ev">+ Nueva asamblea/faena</button>' : '') +
          (canManage(session, ['admin_soporte', 'presidente', 'apafa']) ? '<button type="button" class="btn-secondary-app" id="btn-close-ev">Cerrar evento y acta</button>' : '') +
        '</div></div>' +
        '<div class="kiosk-grid">' +
          '<div class="panel-card">' +
            '<div class="scanner-status"><span class="scanner-dot"></span><span id="scanner-status-txt">Pistola USB lista — escanea el sticker</span></div>' +
            '<div class="field"><label for="att-event">Evento activo</label><select id="att-event">' +
              events.map(function (ev) {
                return '<option value="' + ev.id + '">' + esc(ev.title) + ' (' + esc(ev.event_date) + ' · ' + esc(ev.status) + ')</option>';
              }).join('') +
            '</select></div>' +
            '<div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;">' +
              '<div class="seg-control" id="method-seg">' +
                '<button type="button" class="seg-btn active" data-method="usb">Lector USB</button>' +
                '<button type="button" class="seg-btn" data-method="cam">Cámara</button>' +
              '</div>' +
              '<div class="seg-control" id="mode-seg">' +
                '<button type="button" class="seg-btn active" data-mode="entrada">Entrada</button>' +
                '<button type="button" class="seg-btn" data-mode="presente">Presente</button>' +
                '<button type="button" class="seg-btn" data-mode="salida">Salida</button>' +
              '</div>' +
            '</div>' +
            '<form id="scan-form" class="scan-form">' +
              '<input id="scan-input" class="scan-input-lg" type="text" placeholder="Escanea sticker (6687263XXXX) o DNI..." autocomplete="off" autofocus>' +
              '<button type="submit">Marcar</button>' +
            '</form>' +
            '<div id="cam-wrap" hidden class="cam-wrap">' +
              '<div class="cam-viewport">' +
                '<video id="cam-video" autoplay playsinline muted hidden></video>' +
                '<div id="cam-placeholder" class="cam-placeholder">Visor de cámara listo.<br>Activa la cámara real o simula una lectura.</div>' +
                '<div class="cam-overlay"><div class="scan-laser"></div></div>' +
              '</div>' +
              '<div class="panel-actions">' +
                '<button type="button" id="btn-cam-start">Activar cámara real</button>' +
                '<button type="button" class="btn-secondary-app" id="btn-cam-sim">Simular lectura cámara</button>' +
                '<button type="button" class="btn-secondary-app" id="btn-cam-stop" hidden>Detener</button>' +
              '</div>' +
            '</div>' +
            '<div id="scan-feedback" class="scan-feedback">Esperando lectura de tarjeta APAFA...</div>' +
            '<div class="demo-sim-bar">' +
              '<span>Demo cliente:</span>' +
              '<button type="button" class="btn-secondary-app" id="sim-ok">Simular válido</button>' +
              '<button type="button" class="btn-secondary-app" id="sim-dup">Simular duplicado</button>' +
              '<button type="button" class="btn-secondary-app" id="sim-anulado">Simular anulado</button>' +
              (canManage(session, ['admin_soporte', 'presidente', 'apafa']) ? '<button type="button" class="btn-secondary-app" id="btn-justify">Justificar falta</button>' : '') +
            '</div>' +
          '</div>' +
          '<div class="panel-card">' +
            '<h3>Últimas entradas (Live Feed)</h3>' +
            '<div id="att-live-feed" class="live-feed"></div>' +
          '</div>' +
        '</div>';

      var evSel = document.getElementById('att-event');
      var scanInput = document.getElementById('scan-input');
      var feedback = document.getElementById('scan-feedback');
      var feedEl = document.getElementById('att-live-feed');

      document.querySelectorAll('#mode-seg .seg-btn').forEach(function (b) {
        b.addEventListener('click', function () {
          document.querySelectorAll('#mode-seg .seg-btn').forEach(function (x) { x.classList.remove('active'); });
          b.classList.add('active');
          currentMode = b.getAttribute('data-mode');
          scanInput.focus();
        });
      });

      function loadAttendanceList() {
        if (!evSel.value) return;
        apiFetch('/events/' + evSel.value + '/attendance').catch(function () {
          var d = localEnsureData().data;
          var list = (d.attendance || []).filter(function (a) { return String(a.eventId) === String(evSel.value); });
          return {
            attendance: list.slice(-12).reverse().map(function (a) {
              var s = (d.socios || []).find(function (item) { return String(item.id) === String(a.socioId); }) || {};
              return { created_at: a.timestamp || '', code: s.code || a.socioId, barcode: s.barcode || '-', parent_name: s.parentName || s.parent_name || '-', status: a.status || 'puntual' };
            })
          };
        }).then(function (res) {
          var items = (res.attendance || []).slice(0, 10);
          feedEl.innerHTML = items.map(function (a) {
            var cls = a.status === 'puntual' ? 'badge-ok' : (a.status === 'tardanza' || a.status === 'justificado' ? 'badge-warn' : 'badge-err');
            return (
              '<div class="feed-item">' +
                '<div class="feed-left"><span class="avatar-circle">' + esc(getInitials(a.parent_name)) + '</span><div><strong style="font-size:0.85rem;">' + esc(a.parent_name) + '</strong><div style="font-size:0.75rem;color:var(--ink-muted);"><code>' + esc(a.barcode) + '</code> · ' + esc((a.created_at || '').slice(11, 19)) + '</div></div></div>' +
                '<span class="badge ' + cls + '">' + esc(a.status) + '</span>' +
              '</div>'
            );
          }).join('') || '<p style="color:var(--ink-muted);font-size:0.85rem;">Aún no hay marcas en este evento.</p>';
        });
      }

      function markCode(rawCode) {
        var code = (rawCode || '').trim();
        if (!code || !evSel.value) return;
        if (!navigator.onLine) {
          var q = getOfflineQueue();
          q.push({ eventId: evSel.value, code: code, mode: currentMode, ts: Date.now() });
          saveOfflineQueue(q);
          playBeep(true);
          feedback.className = 'scan-feedback warn subst-flash';
          feedback.innerHTML = '<strong>Guardado Offline:</strong> <code>' + esc(code) + '</code> se sincronizará al volver el internet.';
          return;
        }
        hybridMarkAttendance(evSel.value, code, currentMode).then(function (res) {
          playBeep(true);
          feedback.className = 'scan-feedback ok subst-flash';
          feedback.innerHTML =
            '<div class="cell-user"><span class="avatar-circle">' + esc(getInitials(res.socio.parent_name)) + '</span><div><strong>' + esc(res.socio.parent_name) + '</strong> · <span class="badge badge-ok">' + esc(res.status.toUpperCase()) + '</span><div style="font-size:0.8rem;">Código: <code>' + esc(res.socio.code) + '</code></div></div></div>';
          showToast('Marcado: ' + res.socio.parent_name, 'ok');
          loadAttendanceList();
        }).catch(function (err) {
          playBeep(false);
          feedback.className = 'scan-feedback err subst-flash';
          feedback.innerHTML = '<strong>Alerta:</strong> ' + esc(err.message);
          showToast(err.message, 'err');
        });
      }

      document.getElementById('scan-form').addEventListener('submit', function (e) {
        e.preventDefault();
        markCode(scanInput.value);
        scanInput.value = '';
        scanInput.focus();
      });
      evSel.addEventListener('change', loadAttendanceList);

      var btnNew = document.getElementById('btn-new-ev');
      if (btnNew) {
        btnNew.addEventListener('click', function () {
          openModal({
            title: 'Nueva Asamblea o Faena',
            bodyHtml:
              '<form id="form-new-ev">' +
                '<div class="field"><label>Título</label><input id="ev-t" required placeholder="Ej. Faena General"></div>' +
                '<div class="field"><label>Fecha</label><input id="ev-d" type="date" value="' + new Date().toISOString().slice(0, 10) + '" required></div>' +
                '<div class="field"><label>Hora inicio</label><input id="ev-h" type="time" value="08:00"></div>' +
                '<div class="modal-foot"><button type="submit">Crear evento</button></div>' +
              '</form>',
            onMount: function (close) {
              document.getElementById('form-new-ev').addEventListener('submit', function (e) {
                e.preventDefault();
                var payload = { title: document.getElementById('ev-t').value, event_date: document.getElementById('ev-d').value, start_time: document.getElementById('ev-h').value, tolerance_min: 15, fine_amount: 20 };
                apiFetch('/events', { method: 'POST', body: payload }).catch(function () {
                  var st = localEnsureData();
                  st.data.events.unshift({ id: 'evt-' + Date.now(), ...payload, status: 'abierto' });
                  if (typeof st.save === 'function') st.save();
                }).then(function () {
                  close();
                  showToast('Evento creado', 'ok');
                  renderAsistencia(session);
                });
              });
            }
          });
        });
      }

      var btnJust = document.getElementById('btn-justify');
      if (btnJust) {
        btnJust.addEventListener('click', function () {
          openModal({
            title: 'Justificar Inasistencia',
            bodyHtml:
              '<form id="form-just">' +
                '<div class="field"><label>DNI del apoderado</label><input id="j-dni" required></div>' +
                '<div class="field"><label>Motivo</label><textarea id="j-mot" rows="2" required>Motivo de salud / laboral</textarea></div>' +
                '<div class="modal-foot"><button type="submit">Justificar y exonerar multa</button></div>' +
              '</form>',
            onMount: function (close) {
              document.getElementById('form-just').addEventListener('submit', function (e) {
                e.preventDefault();
                var dni = document.getElementById('j-dni').value.trim();
                var reason = document.getElementById('j-mot').value.trim();
                hybridSocios(dni, '').then(function (r) {
                  var socio = (r.socios || [])[0];
                  if (!socio) throw new Error('Socio no encontrado');
                  return apiFetch('/events/' + evSel.value + '/justify', { method: 'POST', body: { socio_id: socio.id, reason: reason } }).catch(function () {
                    var st = localEnsureData();
                    st.data.attendance.push({ id: 'att-' + Date.now(), eventId: evSel.value, socioId: socio.id, mode: 'justificado', status: 'justificado', timestamp: new Date().toISOString() });
                    if (typeof st.save === 'function') st.save();
                  });
                }).then(function () {
                  close();
                  showToast('Falta justificada', 'ok');
                  loadAttendanceList();
                }).catch(function (err) { showToast(err.message, 'err'); });
              });
            }
          });
        });
      }

      var btnClose = document.getElementById('btn-close-ev');
      if (btnClose) {
        btnClose.addEventListener('click', function () {
          openModal({
            title: 'Cerrar evento y generar Acta',
            subtitle: 'Se marcará falta a quienes no asistieron y se abrirá la vista de impresión del acta.',
            bodyHtml: '<div class="modal-foot"><button type="button" id="confirm-close-ev">Confirmar cierre</button></div>',
            onMount: function (close) {
              document.getElementById('confirm-close-ev').addEventListener('click', function () {
                apiFetch('/events/' + evSel.value + '/close', { method: 'POST' }).catch(function () {
                  var d = localEnsureData().data;
                  var total = (d.socios || []).length;
                  var asist = (d.attendance || []).filter(function (a) { return String(a.eventId) === String(evSel.value); }).length;
                  return { total: total, asistentes: asist, faltos: Math.max(0, total - asist) };
                }).then(function (res) {
                  close();
                  var printable = document.getElementById('printable-card');
                  if (printable) {
                    printable.innerHTML =
                      '<h2>ACTA DE CIERRE — I.E. 7263 ROXANITA CASTRO WITTING (668-7263)</h2>' +
                      '<p><strong>Evento:</strong> ' + esc(evSel.options[evSel.selectedIndex].text) + '</p>' +
                      '<p><strong>Total padrón:</strong> ' + res.total + ' | <strong>Asistentes:</strong> ' + res.asistentes + ' | <strong>Faltos:</strong> ' + res.faltos + '</p>' +
                      '<br><br><p>__________________________ &nbsp;&nbsp;&nbsp; __________________________</p><p>Presidencia APAFA &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; Secretaría / Vocal</p>';
                    window.print();
                  }
                  showToast('Evento cerrado', 'ok');
                });
              });
            }
          });
        });
      }

      var camWrap = document.getElementById('cam-wrap');
      var camVideo = document.getElementById('cam-video');
      var camPlaceholder = document.getElementById('cam-placeholder');
      var btnCamStart = document.getElementById('btn-cam-start');
      var btnCamStop = document.getElementById('btn-cam-stop');
      var statusTxt = document.getElementById('scanner-status-txt');

      document.querySelectorAll('#method-seg .seg-btn').forEach(function (b) {
        b.addEventListener('click', function () {
          document.querySelectorAll('#method-seg .seg-btn').forEach(function (x) { x.classList.remove('active'); });
          b.classList.add('active');
          var isCam = b.getAttribute('data-method') === 'cam';
          camWrap.hidden = !isCam;
          if (statusTxt) statusTxt.textContent = isCam ? 'Modo Cámara activo — apunta al sticker' : 'Pistola USB lista — escanea el sticker';
          if (!isCam) { stopCamera(); camVideo.hidden = true; camPlaceholder.hidden = false; btnCamStop.hidden = true; scanInput.focus(); }
        });
      });

      btnCamStart.addEventListener('click', function () {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { showToast('Cámara no disponible', 'err'); return; }
        navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(function (stream) {
          cameraStream = stream; camVideo.srcObject = stream;
          camVideo.hidden = false; camPlaceholder.hidden = true; btnCamStop.hidden = false;
          if ('BarcodeDetector' in window) {
            var det = new window.BarcodeDetector({ formats: ['code_128', 'ean_13', 'qr_code'] });
            cameraTimer = setInterval(function () {
              det.detect(camVideo).then(function (codes) { if (codes && codes.length && codes[0].rawValue) markCode(codes[0].rawValue); }).catch(function () {});
            }, 900);
          }
        }).catch(function () { showToast('No se pudo abrir la cámara', 'err'); });
      });

      btnCamStop.addEventListener('click', function () {
        stopCamera(); camVideo.hidden = true; camPlaceholder.hidden = false; btnCamStop.hidden = true;
      });

      function simulateValidScan() {
        var d = localEnsureData().data;
        var s = (d.socios || [])[Math.floor(Math.random() * Math.min(20, (d.socios || []).length))];
        if (!s) return;
        scanInput.value = s.barcode;
        markCode(s.barcode);
      }

      document.getElementById('btn-cam-sim').addEventListener('click', simulateValidScan);
      document.getElementById('sim-ok').addEventListener('click', simulateValidScan);
      document.getElementById('sim-dup').addEventListener('click', function () {
        var d = localEnsureData().data;
        var s = (d.socios || [])[0];
        if (!s) return;
        scanInput.value = s.barcode;
        markCode(s.barcode);
        setTimeout(function () { markCode(s.barcode); }, 180);
      });
      document.getElementById('sim-anulado').addEventListener('click', function () {
        var d = localEnsureData().data;
        var bad = '66872639999';
        if (d.blockedBarcodes.indexOf(bad) === -1) d.blockedBarcodes.push(bad);
        scanInput.value = bad;
        markCode(bad);
      });

      loadAttendanceList();
    });
  }

  // ==================== STICKERS A4 ====================
  function renderStickers() {
    var main = document.getElementById('main-content');
    if (!main) return;
    main.innerHTML =
      '<div class="page-head"><div><h2>Stickers de Códigos de Barras</h2><p>Imprime hojas A4 calibradas y asocia o reasigna stickers.</p></div></div>' +
      '<div class="panel-grid">' +
        '<div class="panel-card"><h3>1. Hoja de stickers A4</h3>' +
          '<div class="scan-controls">' +
            '<div class="field"><label for="st-prefix">Prefijo</label><input id="st-prefix" value="6687263"></div>' +
            '<div class="field"><label for="st-start">Inicio</label><input id="st-start" type="number" value="3001"></div>' +
            '<div class="field"><label for="st-tpl">Plantilla A4</label><select id="st-tpl"><option value="24">3×8 (24)</option><option value="30">3×10 (30)</option><option value="40">4×10 (40)</option></select></div>' +
          '</div>' +
          '<div class="panel-actions"><button type="button" id="btn-gen-st">Generar</button><button type="button" class="btn-secondary-app" id="btn-print-st">Imprimir A4</button></div>' +
          '<div id="sticker-preview" class="sticker-sheet"></div>' +
        '</div>' +
        '<div class="panel-card"><h3>2. Asociar / Reasignar sticker</h3>' +
          '<div class="field"><label for="st-search">Buscar socio</label><input id="st-search" type="search" placeholder="DNI, código o nombre..."></div>' +
          '<div id="st-socios"></div>' +
        '</div>' +
      '</div>';

    function gen() {
      var prefix = document.getElementById('st-prefix').value.trim() || '6687263';
      var start = parseInt(document.getElementById('st-start').value || '3001', 10);
      var qty = parseInt(document.getElementById('st-tpl').value || '24', 10);
      var prev = document.getElementById('sticker-preview');
      prev.className = 'sticker-sheet' + (qty === 40 ? ' cols-4' : '');
      var html = '', codes = [];
      for (var i = 0; i < qty; i++) {
        var c = prefix + String(start + i).padStart(4, '0');
        codes.push(c);
        html += '<div class="sticker-item"><span>APAFA 668-7263</span><svg id="st-svg-' + i + '"></svg></div>';
      }
      prev.innerHTML = html;
      if (typeof JsBarcode !== 'undefined') {
        codes.forEach(function (c, idx) { try { JsBarcode('#st-svg-' + idx, c, { format: 'CODE128', width: 1.4, height: 34, fontSize: 10, margin: 3 }); } catch (e) {} });
      }
    }
    document.getElementById('btn-gen-st').addEventListener('click', gen);
    document.getElementById('btn-print-st').addEventListener('click', function () {
      var prev = document.getElementById('sticker-preview');
      if (!prev.innerHTML) gen();
      document.getElementById('printable-card').innerHTML = '<div class="' + prev.className + '">' + prev.innerHTML + '</div>';
      window.print();
    });

    var searchEl = document.getElementById('st-search');
    var listEl = document.getElementById('st-socios');
    function loadSocios(q) {
      hybridSocios(q, '').then(function (res) {
        listEl.innerHTML = (res.socios || []).slice(0, 6).map(function (s) {
          return '<div class="evento"><strong>' + esc(s.parent_name) + '</strong> (' + esc(s.code) + ')<br><span>Actual: <code>' + esc(s.barcode || 'Sin asignar') + '</code></span><div class="scan-form" style="margin-top:8px;"><input type="text" placeholder="Nuevo código..." data-new-st="' + s.id + '"><button type="button" data-save-st="' + s.id + '">Reasignar</button></div></div>';
        }).join('') || '<p>Sin resultados.</p>';
        listEl.querySelectorAll('[data-save-st]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var id = btn.getAttribute('data-save-st');
            var val = listEl.querySelector('[data-new-st="' + id + '"]').value.trim();
            if (!val) return;
            apiFetch('/socios/' + id + '/reassign-sticker', { method: 'POST', body: { newBarcode: val, reason: 'Reasignación' } }).catch(function (err) {
              if (err.status && err.status !== 404) throw err;
              var store = localEnsureData();
              var socio = (store.data.socios || []).find(function (s) { return String(s.id) === String(id); });
              if (socio && socio.barcode) store.data.blockedBarcodes.push(socio.barcode);
              if (typeof store.reassignBarcode === 'function') store.reassignBarcode(id, val);
            }).then(function () {
              showToast('Sticker actualizado y anterior anulado', 'ok');
              loadSocios(searchEl.value);
            }).catch(function (err) { showToast(err.message, 'err'); });
          });
        });
      });
    }
    searchEl.addEventListener('input', function () { loadSocios(searchEl.value); });
    gen(); loadSocios('');
  }

  // ==================== PADRÓN SAAS ====================
  function renderCuotas(session) {
    var main = document.getElementById('main-content');
    if (!main) return;
    var isAdmin = canManage(session, ['admin_soporte', 'presidente', 'apafa']);
    var currentLevel = '';

    main.innerHTML =
      '<div class="page-head"><div><h2>Padrón de Socios y Familias</h2><p>Apoderados, hijos vinculados e importación masiva CSV.</p></div>' +
      (isAdmin ? '<div class="panel-actions"><button type="button" id="btn-new-socio">+ Nuevo socio</button><button type="button" class="btn-secondary-app" id="btn-import-csv">Importar CSV</button></div>' : '') +
      '</div>' +
      '<div class="panel-card">' +
        '<div class="table-toolbar">' +
          '<input id="padron-q" type="search" style="max-width:320px;" placeholder="Buscar DNI, código, apoderado o sticker...">' +
          '<div class="filter-pills" id="lvl-pills">' +
            '<button type="button" class="pill-btn active" data-lvl="">Todos</button>' +
            '<button type="button" class="pill-btn" data-lvl="Inicial 668">Inicial 668</button>' +
            '<button type="button" class="pill-btn" data-lvl="Primaria 7263">Primaria 7263</button>' +
            '<button type="button" class="pill-btn" data-lvl="Secundaria 7263">Secundaria 7263</button>' +
          '</div>' +
        '</div>' +
        '<div id="padron-table"></div>' +
      '</div>';

    var qEl = document.getElementById('padron-q');
    var tableEl = document.getElementById('padron-table');

    function load() {
      hybridSocios(qEl.value, currentLevel).then(function (res) {
        var rows = (res.socios || []).slice(0, 30).map(function (s) {
          var hijosTxt = (s.hijos || []).map(function (h) { return esc(h.student_name) + ' <span class="badge badge-info">' + esc(h.level) + '</span>'; }).join('<br>') || '-';
          return '<tr><td><code>' + esc(s.code) + '</code></td><td>' + esc(s.dni) + '</td><td><div class="cell-user"><span class="avatar-circle">' + esc(getInitials(s.parent_name)) + '</span><strong>' + esc(s.parent_name) + '</strong></div></td><td>' + hijosTxt + '</td><td><code>' + esc(s.barcode) + '</code></td><td><span class="badge ' + (s.saldoPendiente > 0 ? 'badge-warn' : 'badge-ok') + '">' + (s.saldoPendiente > 0 ? 'S/ ' + Number(s.saldoPendiente).toFixed(2) : 'Al día') + '</span></td></tr>';
        }).join('');
        tableEl.innerHTML = '<table><thead><tr><th>Código</th><th>DNI</th><th>Apoderado</th><th>Hijos</th><th>Sticker</th><th>Estado</th></tr></thead><tbody>' + (rows || '<tr><td colspan="6">Sin resultados.</td></tr>') + '</tbody></table>';
      });
    }

    document.querySelectorAll('#lvl-pills .pill-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        document.querySelectorAll('#lvl-pills .pill-btn').forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active');
        currentLevel = b.getAttribute('data-lvl');
        load();
      });
    });
    qEl.addEventListener('input', load);

    var btnNew = document.getElementById('btn-new-socio');
    if (btnNew) {
      btnNew.addEventListener('click', function () {
        openModal({
          title: 'Registrar Nuevo Socio',
          bodyHtml:
            '<form id="form-new-socio">' +
              '<div class="field"><label>DNI del apoderado</label><input id="ns-dni" required></div>' +
              '<div class="field"><label>Nombre completo</label><input id="ns-nom" required></div>' +
              '<div class="field"><label>Estudiante</label><input id="ns-est"></div>' +
              '<div class="field"><label>Nivel</label><select id="ns-lvl"><option>Inicial 668</option><option selected>Primaria 7263</option><option>Secundaria 7263</option></select></div>' +
              '<div class="modal-foot"><button type="submit">Guardar socio</button></div>' +
            '</form>',
          onMount: function (close) {
            document.getElementById('form-new-socio').addEventListener('submit', function (e) {
              e.preventDefault();
              var dni = document.getElementById('ns-dni').value.trim();
              var nom = document.getElementById('ns-nom').value.trim();
              var est = document.getElementById('ns-est').value.trim();
              var lvl = document.getElementById('ns-lvl').value;
              apiFetch('/socios', { method: 'POST', body: { dni: dni, parent_name: nom, hijos: est ? [{ student_name: est, level: lvl }] : [] } }).catch(function () {
                var st = localEnsureData();
                var n = st.data.socios.length + 1;
                st.data.socios.unshift({ id: 's-' + Date.now(), code: 'SOC-' + String(n).padStart(4, '0'), dni: dni, parentName: nom, studentName: est || 'Estudiante', level: lvl, barcode: '6687263' + String(n).padStart(4, '0'), status: 'Habilitado' });
                if (typeof st.save === 'function') st.save();
              }).then(function () { close(); showToast('Socio registrado', 'ok'); load(); });
            });
          }
        });
      });
    }

    var btnImp = document.getElementById('btn-import-csv');
    if (btnImp) {
      btnImp.addEventListener('click', function () {
        var inp = document.createElement('input');
        inp.type = 'file'; inp.accept = '.csv,text/csv';
        inp.onchange = function (ev) {
          var file = ev.target.files[0]; if (!file) return;
          var reader = new FileReader();
          reader.onload = function () {
            var lines = String(reader.result || '').split(/\r?\n/).filter(Boolean);
            var rows = lines.slice(1).map(function (line) {
              var cols = line.split(',').map(function (c) { return c.replace(/^"|"$/g, '').trim(); });
              return { dni: cols[0], parent_name: cols[1], student_name: cols[2], level: cols[3] || 'Primaria 7263' };
            });
            apiFetch('/socios/import', { method: 'POST', body: { rows: rows } }).catch(function () {
              return { created: rows.length, updated: 0 };
            }).then(function (r) { showToast('Importados: ' + r.created + ' nuevos', 'ok'); load(); });
          };
          reader.readAsText(file);
        };
        inp.click();
      });
    }
    load();
  }

  // ==================== TESORERÍA, COMUNICADOS, REPORTES, AUDITORÍA, PERFIL ====================
  function renderTesoreria() {
    var main = document.getElementById('main-content');
    if (!main) return;
    main.innerHTML = '<div class="page-head"><div><h2>Cuotas y Multas APAFA</h2><p>Control de pagos anuales y multas por inasistencia.</p></div><button type="button" id="btn-new-cuota">+ Registrar cuota / multa</button></div><div id="cuotas-wrap" class="panel-card"></div>';

    function load() {
      apiFetch('/cuotas').catch(function () {
        return { cuotas: localEnsureData().data.cuotas };
      }).then(function (res) {
        var rows = (res.cuotas || []).map(function (c) {
          var cls = c.status === 'pagado' || c.status === 'exonerado' ? 'badge-ok' : 'badge-warn';
          var btn = (c.status === 'pendiente' || c.status === 'parcial') ? '<button type="button" data-pay-id="' + c.id + '" data-pay-rem="' + (c.amount - c.paid_amount) + '">Pagar</button>' : '-';
          return '<tr><td><strong>' + esc(c.parent_name) + '</strong><div style="font-size:0.75rem;color:var(--ink-muted);">' + esc(c.dni) + '</div></td><td>' + esc(c.concept) + '</td><td>S/ ' + Number(c.amount).toFixed(2) + '</td><td>S/ ' + Number(c.paid_amount).toFixed(2) + '</td><td><span class="badge ' + cls + '">' + esc(c.status) + '</span></td><td>' + btn + '</td></tr>';
        }).join('');
        var wrap = document.getElementById('cuotas-wrap');
        wrap.innerHTML = '<table><thead><tr><th>Socio</th><th>Concepto</th><th>Monto</th><th>Pagado</th><th>Estado</th><th>Acción</th></tr></thead><tbody>' + (rows || '<tr><td colspan="6">Sin registros.</td></tr>') + '</tbody></table>';
        wrap.querySelectorAll('[data-pay-id]').forEach(function (b) {
          b.addEventListener('click', function () {
            var id = b.getAttribute('data-pay-id');
            var rem = b.getAttribute('data-pay-rem');
            openModal({
              title: 'Registrar Pago',
              bodyHtml: '<form id="form-pay"><div class="field"><label>Monto a pagar (S/)</label><input id="pay-amt" type="number" step="0.5" value="' + esc(rem) + '" required></div><div class="modal-foot"><button type="submit">Confirmar pago</button></div></form>',
              onMount: function (close) {
                document.getElementById('form-pay').addEventListener('submit', function (e) {
                  e.preventDefault();
                  var amt = parseFloat(document.getElementById('pay-amt').value || '0');
                  apiFetch('/cuotas/' + id + '/pay', { method: 'POST', body: { amount: amt } }).catch(function () {
                    var st = localEnsureData();
                    var item = st.data.cuotas.find(function (x) { return String(x.id) === String(id); });
                    if (item) { item.paid_amount = Math.min(item.amount, Number(item.paid_amount || 0) + amt); item.status = item.paid_amount >= item.amount ? 'pagado' : 'parcial'; if (typeof st.save === 'function') st.save(); }
                  }).then(function () { close(); showToast('Pago registrado', 'ok'); load(); });
                });
              }
            });
          });
        });
      });
    }

    document.getElementById('btn-new-cuota').addEventListener('click', function () {
      openModal({
        title: 'Nueva Cuota o Multa',
        bodyHtml:
          '<form id="form-nc">' +
            '<div class="field"><label>DNI del socio</label><input id="nc-dni" required></div>' +
            '<div class="field"><label>Concepto</label><input id="nc-con" value="Cuota anual APAFA 2026" required></div>' +
            '<div class="field"><label>Monto (S/)</label><input id="nc-amt" type="number" value="50" required></div>' +
            '<div class="modal-foot"><button type="submit">Registrar</button></div>' +
          '</form>',
        onMount: function (close) {
          document.getElementById('form-nc').addEventListener('submit', function (e) {
            e.preventDefault();
            var dni = document.getElementById('nc-dni').value.trim();
            var concept = document.getElementById('nc-con').value.trim();
            var amount = parseFloat(document.getElementById('nc-amt').value || '50');
            hybridSocios(dni, '').then(function (r) {
              var s = (r.socios || [])[0];
              if (!s) throw new Error('Socio no encontrado');
              return apiFetch('/cuotas', { method: 'POST', body: { socio_id: s.id, concept: concept, type: 'cuota', amount: amount } }).catch(function () {
                var st = localEnsureData();
                st.data.cuotas.unshift({ id: 'c-' + Date.now(), socio_id: s.id, parent_name: s.parent_name, dni: s.dni, concept: concept, type: 'cuota', amount: amount, paid_amount: 0, status: 'pendiente' });
                if (typeof st.save === 'function') st.save();
              });
            }).then(function () { close(); showToast('Cuota registrada', 'ok'); load(); }).catch(function (err) { showToast(err.message, 'err'); });
          });
        }
      });
    });

    load();
  }

  function renderDocumentos(session) {
    var main = document.getElementById('main-content');
    if (!main) return;
    var isAdmin = canManage(session, ['admin_soporte', 'presidente', 'apafa']);
    apiFetch('/comunicados').catch(function () {
      var d = localEnsureData().data;
      return { comunicados: (d.comunicados || []).map(function (c) { return { title: c.title, event_date: c.date || c.event_date || '', audience: c.audience || 'Todos', body: c.body || '' }; }) };
    }).then(function (res) {
      main.innerHTML =
        '<div class="page-head"><div><h2>Comunicados Institucionales</h2><p>Avisos oficiales sincronizados con el sitio web.</p></div></div>' +
        (isAdmin ? '<form id="form-com" class="panel-card"><h3>Publicar comunicado</h3><div class="field"><label>Título</label><input id="com-t" required></div><div class="field"><label>Público</label><select id="com-a"><option>Todos</option><option>Inicial 668</option><option>Primaria 7263</option><option>Secundaria 7263</option></select></div><div class="field"><label>Detalle</label><textarea id="com-b" rows="3" required></textarea></div><button type="submit">Publicar</button></form>' : '') +
        '<div class="panel-card">' + ((res.comunicados || []).map(function (c) {
          return '<div class="evento"><strong>' + esc(c.title) + '</strong> <span class="badge badge-info">' + esc(c.audience) + '</span><div style="font-size:0.78rem;color:var(--ink-muted);margin:4px 0;">' + esc(c.event_date || '') + '</div><p style="margin:0;">' + esc(c.body) + '</p></div>';
        }).join('') || '<p>Sin comunicados.</p>') + '</div>';

      var f = document.getElementById('form-com');
      if (f) {
        f.addEventListener('submit', function (e) {
          e.preventDefault();
          var payload = { title: document.getElementById('com-t').value, audience: document.getElementById('com-a').value, body: document.getElementById('com-b').value };
          apiFetch('/comunicados', { method: 'POST', body: payload }).catch(function () {
            var st = localEnsureData();
            st.data.comunicados.unshift({ id: 'com-' + Date.now(), ...payload, date: new Date().toISOString().slice(0, 10) });
            if (typeof st.save === 'function') st.save();
          }).then(function () { showToast('Comunicado publicado', 'ok'); renderDocumentos(session); });
        });
      }
    });
  }

  function renderReportes() {
    var main = document.getElementById('main-content');
    if (!main) return;
    main.innerHTML = '<div class="page-head"><div><h2>Reportes y Exportación</h2><p>Descarga el padrón completo en formato CSV compatible con Excel.</p></div></div><div class="panel-card"><button type="button" id="rep-exp">Exportar socios (CSV)</button></div>';
    document.getElementById('rep-exp').addEventListener('click', function () {
      hybridSocios('', '').then(function (res) {
        var store = getStore();
        if (typeof store.exportCsv === 'function') store.exportCsv(res.socios || [], 'padron_rcw_668_7263.csv');
      });
    });
  }

  function renderUsuarios(session) {
    var main = document.getElementById('main-content');
    if (!main) return;
    apiFetch('/audit').catch(function () {
      var d = localEnsureData().data;
      return { logs: (d.auditLogs || []).slice(-30).reverse().map(function (l) { return { created_at: l.timestamp || '', user_name: l.userId || 'system', action: l.action || '', details: l.details || '' }; }) };
    }).then(function (res) {
      var rows = (res.logs || []).map(function (l) {
        return '<tr><td>' + esc(l.created_at) + '</td><td>' + esc(l.user_name) + '</td><td><span class="badge badge-info">' + esc(l.action) + '</span></td><td>' + esc(l.details) + '</td></tr>';
      }).join('');
      main.innerHTML =
        '<div class="page-head"><div><h2>Auditoría y Respaldo</h2><p>Registro de acciones y descarga de base de datos.</p></div>' +
        (session.role === 'admin_soporte' ? '<button type="button" id="btn-dl-backup">Descargar Backup (.db)</button>' : '') +
        '</div><div class="panel-card"><table><thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Detalle</th></tr></thead><tbody>' + (rows || '<tr><td colspan="4">Sin registros.</td></tr>') + '</tbody></table></div>';
      var b = document.getElementById('btn-dl-backup');
      if (b) {
        b.addEventListener('click', function () {
          var s = getSession();
          fetch('/api/rcw/backup', { headers: { Authorization: 'Bearer ' + (s ? s.token : '') } })
            .then(function (r) { if (!r.ok) throw new Error('Solo disponible con backend activo'); return r.blob(); })
            .then(function (blob) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'rcw_apafa_backup.db'; a.click(); })
            .catch(function (err) { showToast(err.message, 'warn'); });
        });
      }
    });
  }

  function renderPerfil(session) {
    var main = document.getElementById('main-content');
    if (!main) return;
    main.innerHTML = '<div class="page-head"><div><h2>Mi Perfil</h2></div></div><div class="panel-card"><div class="cell-user" style="margin-bottom:14px;"><span class="avatar-circle">' + esc(getInitials(session.fullName)) + '</span><div><strong>' + esc(session.fullName) + '</strong><div style="font-size:0.85rem;color:var(--ink-muted);">' + esc(ROLE_LABELS[session.role] || session.role) + '</div></div></div><p><strong>Usuario:</strong> <code>' + esc(session.username) + '</code></p><p><strong>Institución:</strong> I.E. 7263 Roxanita Castro Witting (668-7263) · UGEL 01</p></div>';
  }

  function navigate(navName, session) {
    stopCamera();
    setActiveNav(navName);
    var main = document.getElementById('main-content');
    if (main) { main.classList.remove('card-reveal-enter'); void main.offsetWidth; main.classList.add('card-reveal-enter'); }
    if (navName === 'dashboard') renderDashboard(session);
    else if (navName === 'asistencia') renderAsistencia(session);
    else if (navName === 'stickers') renderStickers();
    else if (navName === 'cuotas') renderCuotas(session);
    else if (navName === 'tesoreria') renderTesoreria();
    else if (navName === 'documentos') renderDocumentos(session);
    else if (navName === 'reportes') renderReportes();
    else if (navName === 'usuarios') renderUsuarios(session);
    else if (navName === 'perfil') renderPerfil(session);
    safeIcons();
  }

  function enterApp(session) {
    var loginScreen = document.getElementById('login-screen');
    var appShell = document.getElementById('app-shell');
    if (loginScreen) { loginScreen.hidden = true; loginScreen.style.display = 'none'; }
    if (appShell) { appShell.hidden = false; appShell.style.display = 'flex'; }
    document.getElementById('active-user').textContent = session.fullName;
    document.getElementById('active-role').textContent = ROLE_LABELS[session.role] || session.role;
    document.getElementById('sidebar-welcome').textContent = session.fullName;

    document.querySelectorAll('.sidebar-nav a[data-role], .mobile-dock a[data-role]').forEach(function (link) {
      var allowed = (link.getAttribute('data-role') || '').split(',');
      var show = allowed.indexOf(session.role) !== -1;
      if (link.closest('li')) link.closest('li').hidden = !show;
      else link.hidden = !show;
    });

    updateSyncBadge();
    syncOfflineQueue();
    navigate('dashboard', session);
  }

  function exitApp() {
    stopCamera(); clearSession();
    var loginScreen = document.getElementById('login-screen');
    var appShell = document.getElementById('app-shell');
    if (appShell) { appShell.hidden = true; appShell.style.display = 'none'; }
    if (loginScreen) { loginScreen.hidden = false; loginScreen.style.display = 'flex'; }
  }

  function doLogin(username, password) {
    var errEl = document.getElementById('login-error');
    if (errEl) errEl.textContent = '';

    fetch('/api/rcw/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username, password: password })
    })
      .then(function (r) {
        var ct = r.headers.get('content-type') || '';
        if (ct.indexOf('application/json') === -1) { var e = new Error('API no disponible'); e.isApiUnavailable = true; throw e; }
        return r.json().then(function (d) { if (!r.ok) throw new Error(d.error); return d; });
      })
      .then(function (data) {
        var session = { token: data.token, username: data.user.username, role: data.user.role, fullName: data.user.fullName };
        saveSession(session); enterApp(session);
      })
      .catch(function (err) {
        var u = (username || '').trim().toLowerCase();
        var demo = DEMO_ACCOUNTS[u];
        if (demo && demo.pass === password && (err.isApiUnavailable || !navigator.onLine || !err.status)) {
          var localSession = { token: '', username: u, role: demo.role, fullName: demo.fullName, localMode: true };
          saveSession(localSession); enterApp(localSession);
          return;
        }
        if (errEl) errEl.textContent = err.message || 'Usuario o contraseña incorrectos.';
      });
  }

  function init() {
    initTheme();
    safeIcons();
    window.addEventListener('online', function () { updateSyncBadge(); syncOfflineQueue(); });
    window.addEventListener('offline', updateSyncBadge);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        var root = document.getElementById('modal-root');
        if (root) root.innerHTML = '';
      }
    });

    var loginForm = document.getElementById('login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', function (e) {
        e.preventDefault();
        doLogin(document.getElementById('login-user').value, document.getElementById('login-pass').value);
      });
    }

    var btnLogout = document.getElementById('btn-logout');
    if (btnLogout) btnLogout.addEventListener('click', exitApp);

    var togglePass = document.getElementById('toggle-pass');
    var passInput = document.getElementById('login-pass');
    if (togglePass && passInput) {
      togglePass.addEventListener('click', function () { passInput.type = passInput.type === 'password' ? 'text' : 'password'; });
    }

    var btnDniPublic = document.getElementById('btn-open-dni-public');
    if (btnDniPublic) btnDniPublic.addEventListener('click', openPublicDniModal);

    var mobileNavBtn = document.getElementById('mobile-nav-btn');
    var sidebar = document.getElementById('app-sidebar');
    if (mobileNavBtn && sidebar) mobileNavBtn.addEventListener('click', function () { sidebar.classList.toggle('open'); });

    document.querySelectorAll('.demo-quick-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var role = btn.getAttribute('data-demo-role');
        var user = btn.getAttribute('data-demo-user');
        var pass = btn.getAttribute('data-demo-pass');
        var radio = document.querySelector('input[name="role"][value="' + role + '"]');
        if (radio) radio.checked = true;
        document.getElementById('login-user').value = user;
        document.getElementById('login-pass').value = pass;
        doLogin(user, pass);
      });
    });

    document.querySelectorAll('.sidebar-nav a[data-nav], .mobile-dock a[data-nav]').forEach(function (link) {
      if (link.classList.contains('nav-external')) return;
      link.addEventListener('click', function (e) {
        e.preventDefault();
        var s = getSession();
        if (!s) { exitApp(); return; }
        if (sidebar) sidebar.classList.remove('open');
        navigate(link.getAttribute('data-nav'), s);
      });
    });

    var existing = getSession();
    if (existing && existing.role) enterApp(existing);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
