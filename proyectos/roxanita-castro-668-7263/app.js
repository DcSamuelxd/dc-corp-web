(function () {
  'use strict';

  var SESSION_KEY = 'roxanita_session_v2';
  var OFFLINE_QUEUE_KEY = 'rcw_offline_queue_v1';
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

  function safeIcons() {
    try { if (typeof lucide !== 'undefined') lucide.createIcons(); } catch (e) {}
  }

  function getStore() {
    return window.RoxanitaStore || { data: { socios: [], events: [], attendance: [], comunicados: [], auditLogs: [] } };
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

  function getSession() {
    try {
      var raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function saveSession(s) {
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch (e) {}
  }

  function clearSession() {
    try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
  }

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
      badge.textContent = 'Offline (' + q.length + ' pendientes)';
    } else if (q.length > 0) {
      badge.className = 'sync-badge offline';
      badge.textContent = 'Sincronizando (' + q.length + ')';
    } else {
      badge.className = 'sync-badge online';
      badge.textContent = 'En línea';
    }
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
    if (!Array.isArray(store.data.cuotas)) store.data.cuotas = [];
    return store;
  }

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
      var res = typeof store.findByQuery === 'function' ? store.findByQuery(q || '', 1, 100) : { results: store.data.socios };
      var list = (res.results || []).map(function (s) {
        return {
          id: s.id,
          code: s.code,
          dni: s.dni,
          parent_name: s.parentName || s.parent_name,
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
      method: 'POST',
      body: { code: code, mode: mode }
    }).catch(function (err) {
      if (err.status && err.status !== 404) throw err;
      var store = localEnsureData();
      var d = store.data;
      if (d.blockedBarcodes.indexOf(code) !== -1) {
        throw new Error('STICKER ANULADO: este código fue dado de baja.');
      }
      var socio = (d.socios || []).find(function (s) {
        return s.barcode === code || s.code === code.toUpperCase() || s.dni === code;
      });
      if (!socio) throw new Error('Socio no encontrado con ese código.');
      var dup = (d.attendance || []).some(function (a) {
        return String(a.eventId) === String(eventId) && String(a.socioId) === String(socio.id) && a.mode === mode;
      });
      if (dup) throw new Error('Asistencia ya registrada para este socio.');
      d.attendance.push({
        id: 'att-' + Date.now(),
        eventId: eventId,
        socioId: socio.id,
        mode: mode,
        status: 'puntual',
        timestamp: new Date().toISOString()
      });
      if (typeof store.save === 'function') store.save();
      return { status: 'puntual', socio: { ...socio, parent_name: socio.parentName || socio.parent_name } };
    });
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
          method: 'POST',
          body: { code: item.code, mode: item.mode }
        }).catch(function () { remaining.push(item); });
      });
    });
    chain.then(function () {
      saveOfflineQueue(remaining);
      if (remaining.length === 0) showToast('Asistencias offline sincronizadas', 'ok');
    });
  }

  function canManage(session, roles) {
    return session && roles.indexOf(session.role) !== -1;
  }

  function setActiveNav(navName) {
    document.querySelectorAll('.sidebar-nav a[data-nav]').forEach(function (a) {
      if (a.getAttribute('data-nav') === navName) a.classList.add('active');
      else a.classList.remove('active');
    });
  }

  // ==================== CONSULTA PÚBLICA POR DNI ====================
  function openPublicDniModal() {
    var modalRoot = document.getElementById('modal-root');
    if (!modalRoot) return;
    modalRoot.innerHTML =
      '<div class="modal-backdrop"><div class="modal-box">' +
        '<h3>Consulta rápida por DNI</h3>' +
        '<p>Ingresa el DNI del apoderado para ver su estado APAFA, asistencias y carné.</p>' +
        '<form id="public-dni-form" class="scan-form" style="margin-top:12px;">' +
          '<input id="public-dni-input" type="text" placeholder="Ej. 12345678" required>' +
          '<button type="submit">Consultar</button>' +
          '<button type="button" class="btn-secondary-app" id="close-dni-modal">Cerrar</button>' +
        '</form>' +
        '<div id="public-dni-result" style="margin-top:16px;"></div>' +
      '</div></div>';

    document.getElementById('close-dni-modal').addEventListener('click', function () { modalRoot.innerHTML = ''; });
    document.getElementById('public-dni-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var dni = document.getElementById('public-dni-input').value.trim();
      var resEl = document.getElementById('public-dni-result');
      resEl.innerHTML = 'Consultando...';

      fetch('/api/rcw/public/consulta-dni/' + encodeURIComponent(dni))
        .then(function (r) { return r.json().then(function (d) { if (!r.ok) throw new Error(d.error); return d; }); })
        .then(function (data) {
          var s = data.socio;
          var hijosHtml = (data.hijos || []).map(function (h) {
            return '<li>' + esc(h.student_name) + ' — ' + esc(h.level) + ' (' + esc(h.grade_section) + ')</li>';
          }).join('') || '<li>Sin hijos vinculados</li>';
          var asistHtml = (data.asistencias || []).map(function (a) {
            return '<tr><td>' + esc(a.event_date) + '</td><td>' + esc(a.title) + '</td><td><span class="badge badge-ok">' + esc(a.status) + '</span></td></tr>';
          }).join('') || '<tr><td colspan="3">Sin asistencias registradas.</td></tr>';

          resEl.innerHTML =
            '<div class="evento">' +
              '<strong>' + esc(s.parent_name) + '</strong> (' + esc(s.code) + ')<br>' +
              '<span>Sticker: <code>' + esc(s.barcode) + '</code></span> · ' +
              '<span class="badge ' + (data.saldoPendiente > 0 ? 'badge-warn' : 'badge-ok') + '">' +
                (data.saldoPendiente > 0 ? 'Deuda: S/ ' + Number(data.saldoPendiente).toFixed(2) : 'Al día') +
              '</span>' +
              '<ul style="margin:8px 0 0 18px;font-size:0.85rem;">' + hijosHtml + '</ul>' +
            '</div>' +
            '<table><thead><tr><th>Fecha</th><th>Evento</th><th>Estado</th></tr></thead><tbody>' + asistHtml + '</tbody></table>';
        })
        .catch(function (err) {
          resEl.innerHTML = '<div class="scan-feedback err">' + esc(err.message || 'No encontrado') + '</div>';
        });
    });
  }

  // ==================== DASHBOARD KPIs ====================
  function renderDashboard(session) {
    var main = document.getElementById('main-content');
    if (!main) return;
    main.innerHTML = '<div class="page-head"><div><h2>Panel y KPIs — ' + esc(ROLE_LABELS[session.role] || session.role) + '</h2><p>Cargando indicadores en tiempo real...</p></div></div>';

    apiFetch('/kpis').catch(function () {
      var d = localEnsureData().data;
      var lvlCounts = { 'Inicial 668': 0, 'Primaria 7263': 0, 'Secundaria 7263': 0 };
      (d.socios || []).forEach(function (s) {
        if (lvlCounts[s.level] !== undefined) lvlCounts[s.level]++;
      });
      var attCounts = { puntual: 0, tardanza: 0, falta: 0, justificado: 0 };
      (d.attendance || []).forEach(function (a) {
        var st = a.status || 'puntual';
        if (attCounts[st] !== undefined) attCounts[st]++;
      });
      return {
        totalSocios: (d.socios || []).length,
        eventos: { abiertos: (d.events || []).length, cerrados: 0 },
        porNivel: Object.keys(lvlCounts).map(function (k) { return { level: k, total: lvlCounts[k] }; }),
        asistenciasPorEstado: Object.keys(attCounts).map(function (k) { return { status: k, total: attCounts[k] }; }),
        finanzas: { recaudado: 0, pendiente: 0 }
      };
    }).then(function (kpis) {
      var attMap = { puntual: 0, tardanza: 0, falta: 0, justificado: 0 };
      (kpis.asistenciasPorEstado || []).forEach(function (r) { attMap[r.status] = r.total; });
      var nivelesLabels = (kpis.porNivel || []).map(function (n) { return n.level; });
      var nivelesData = (kpis.porNivel || []).map(function (n) { return n.total; });

      main.innerHTML =
        '<div class="page-head card-reveal-enter"><div><h2>Panel y KPIs — ' + esc(ROLE_LABELS[session.role] || session.role) + '</h2>' +
        '<p>Resumen ejecutivo de I.E. 7263 Roxanita Castro Witting (668-7263).</p></div>' +
        '<div class="panel-actions">' +
          (canManage(session, ['admin_soporte', 'presidente', 'vocal_puerta', 'apafa']) ? '<button type="button" id="kpi-go-asist">Marcar asistencia</button>' : '') +
          (canManage(session, ['admin_soporte', 'presidente', 'apafa']) ? '<button type="button" class="btn-secondary-app" id="kpi-go-stick">Stickers</button>' : '') +
        '</div></div>' +
        '<div class="kpi-grid">' +
          '<div class="kpi-card stagger-item" style="--stagger-i:0"><span>Socios activos</span><strong>' + (kpis.totalSocios || 0) + '</strong></div>' +
          '<div class="kpi-card stagger-item" style="--stagger-i:1"><span>Eventos abiertos</span><strong>' + ((kpis.eventos && kpis.eventos.abiertos) || 0) + '</strong></div>' +
          '<div class="kpi-card stagger-item" style="--stagger-i:2"><span>Asistencias puntuales</span><strong>' + attMap.puntual + '</strong></div>' +
          '<div class="kpi-card amber stagger-item" style="--stagger-i:3"><span>Tardanzas / Justif.</span><strong>' + (attMap.tardanza + attMap.justificado) + '</strong></div>' +
          '<div class="kpi-card stagger-item" style="--stagger-i:4"><span>Recaudado (S/)</span><strong>S/ ' + Number((kpis.finanzas && kpis.finanzas.recaudado) || 0).toFixed(2) + '</strong></div>' +
          '<div class="kpi-card danger stagger-item" style="--stagger-i:5"><span>Deuda pendiente (S/)</span><strong>S/ ' + Number((kpis.finanzas && kpis.finanzas.pendiente) || 0).toFixed(2) + '</strong></div>' +
        '</div>' +
        '<div class="panel-grid">' +
          '<div class="panel-card"><h3>Estudiantes por nivel</h3><canvas id="chart-niveles" height="170"></canvas></div>' +
          '<div class="panel-card"><h3>Estado de asistencias</h3><canvas id="chart-asistencia" height="170"></canvas></div>' +
        '</div>';

      var b1 = document.getElementById('kpi-go-asist');
      if (b1) b1.addEventListener('click', function () { navigate('asistencia', session); });
      var b2 = document.getElementById('kpi-go-stick');
      if (b2) b2.addEventListener('click', function () { navigate('stickers', session); });

      if (typeof Chart !== 'undefined') {
        if (chartNiveles) chartNiveles.destroy();
        if (chartAsistencia) chartAsistencia.destroy();
        chartNiveles = new Chart(document.getElementById('chart-niveles'), {
          type: 'bar',
          data: { labels: nivelesLabels.length ? nivelesLabels : ['Inicial 668', 'Primaria 7263', 'Secundaria 7263'], datasets: [{ data: nivelesData.length ? nivelesData : [0, 0, 0], backgroundColor: ['#14532D', '#15803D', '#22C55E'], borderRadius: 6 }] },
          options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
        });
        chartAsistencia = new Chart(document.getElementById('chart-asistencia'), {
          type: 'doughnut',
          data: { labels: ['Puntual', 'Tardanza', 'Falta', 'Justificado'], datasets: [{ data: [attMap.puntual, attMap.tardanza, attMap.falta, attMap.justificado], backgroundColor: ['#15803D', '#D97706', '#DC2626', '#2563EB'] }] }
        });
      }
    }).catch(function () {
      var store = getStore();
      var d = store.data || {};
      main.innerHTML =
        '<div class="page-head"><div><h2>Panel principal (Modo Local)</h2><p>I.E. 7263 Roxanita Castro Witting (668-7263)</p></div></div>' +
        '<div class="kpi-grid">' +
          '<div class="kpi-card"><span>Socios locales</span><strong>' + (d.socios || []).length + '</strong></div>' +
          '<div class="kpi-card"><span>Eventos</span><strong>' + (d.events || []).length + '</strong></div>' +
          '<div class="kpi-card"><span>Asistencias</span><strong>' + (d.attendance || []).length + '</strong></div>' +
          '<div class="kpi-card"><span>Comunicados</span><strong>' + (d.comunicados || []).length + '</strong></div>' +
        '</div>';
    });
  }

  // ==================== ASISTENCIA EN VIVO + OFFLINE + CIERRE ====================
  function renderAsistencia(session) {
    var main = document.getElementById('main-content');
    if (!main) return;

    hybridEvents().then(function (data) {
      var events = data.events || [];
      main.innerHTML =
        '<div class="page-head"><div><h2>Control de Asistencia en Vivo</h2>' +
        '<p>Escanea el sticker APAFA (pistola USB o cámara). Calcula puntualidad/tardanza y bloquea stickers anulados.</p></div>' +
        '<div class="panel-actions">' +
          (canManage(session, ['admin_soporte', 'presidente', 'apafa']) ? '<button type="button" class="btn-secondary-app" id="btn-new-ev">+ Nueva asamblea/faena</button>' : '') +
          (canManage(session, ['admin_soporte', 'presidente', 'apafa']) ? '<button type="button" class="btn-secondary-app" id="btn-close-ev">Cerrar evento y generar acta</button>' : '') +
        '</div></div>' +
        '<div class="panel-card">' +
          '<div class="scan-controls">' +
            '<div class="field"><label for="att-event">Evento</label><select id="att-event">' +
              events.map(function (ev) {
                return '<option value="' + ev.id + '">' + esc(ev.title) + ' (' + esc(ev.event_date) + ' · ' + esc(ev.status) + ')</option>';
              }).join('') +
            '</select></div>' +
            '<div class="field"><label for="att-mode">Marca</label><select id="att-mode"><option value="entrada">Entrada</option><option value="presente">Presente</option><option value="salida">Salida</option></select></div>' +
          '</div>' +
          '<form id="scan-form" class="scan-form">' +
            '<input id="scan-input" type="text" placeholder="Escanea sticker (6687263XXXX) o escribe DNI / SOC..." autocomplete="off" autofocus>' +
            '<button type="submit">Marcar</button>' +
            '<button type="button" class="btn-secondary-app" id="btn-cam">Cámara</button>' +
            (canManage(session, ['admin_soporte', 'presidente', 'apafa']) ? '<button type="button" class="btn-secondary-app" id="btn-justify">Justificar falta</button>' : '') +
          '</form>' +
          '<div id="cam-wrap" hidden class="cam-wrap"><video id="cam-video" autoplay playsinline muted></video><button type="button" class="btn-secondary-app" id="btn-cam-stop">Detener</button></div>' +
          '<div id="scan-feedback" class="scan-feedback">Listo para escanear stickers APAFA.</div>' +
        '</div>' +
        '<div id="att-list-card" class="panel-card"></div>';

      var evSel = document.getElementById('att-event');
      var modeSel = document.getElementById('att-mode');
      var scanInput = document.getElementById('scan-input');
      var feedback = document.getElementById('scan-feedback');
      var listCard = document.getElementById('att-list-card');

      function loadAttendanceList() {
        if (!evSel.value) return;
        apiFetch('/events/' + evSel.value + '/attendance').catch(function () {
          var d = localEnsureData().data;
          var list = (d.attendance || []).filter(function (a) { return String(a.eventId) === String(evSel.value); });
          return {
            attendance: list.map(function (a) {
              var s = (d.socios || []).find(function (item) { return String(item.id) === String(a.socioId); }) || {};
              return {
                created_at: a.timestamp || '',
                code: s.code || a.socioId,
                barcode: s.barcode || '-',
                parent_name: s.parentName || s.parent_name || '-',
                status: a.status || 'puntual'
              };
            })
          };
        }).then(function (res) {
          var rows = (res.attendance || []).slice(0, 25).map(function (a) {
            var cls = a.status === 'puntual' ? 'badge-ok' : (a.status === 'tardanza' || a.status === 'justificado' ? 'badge-warn' : 'badge-err');
            return '<tr><td>' + esc((a.created_at || '').slice(11, 19)) + '</td><td>' + esc(a.code) + '</td><td><code>' + esc(a.barcode) + '</code></td><td>' + esc(a.parent_name) + '</td><td><span class="badge ' + cls + '">' + esc(a.status) + '</span></td></tr>';
          }).join('');
          listCard.innerHTML =
            '<h3>Últimas marcas (' + (res.attendance || []).length + ')</h3>' +
            '<table><thead><tr><th>Hora</th><th>Código</th><th>Sticker</th><th>Apoderado</th><th>Estado</th></tr></thead>' +
            '<tbody>' + (rows || '<tr><td colspan="5">Sin marcas aún.</td></tr>') + '</tbody></table>';
        }).catch(function () {});
      }

      function markCode(rawCode) {
        var code = (rawCode || '').trim();
        if (!code || !evSel.value) return;
        if (!navigator.onLine) {
          var q = getOfflineQueue();
          q.push({ eventId: evSel.value, code: code, mode: modeSel.value, ts: Date.now() });
          saveOfflineQueue(q);
          playBeep(true);
          feedback.className = 'scan-feedback warn';
          feedback.innerHTML = '<strong>Guardado Offline:</strong> <code>' + esc(code) + '</code> se sincronizará al volver el internet.';
          return;
        }
        hybridMarkAttendance(evSel.value, code, modeSel.value).then(function (res) {
          playBeep(true);
          feedback.className = 'scan-feedback ok subst-flash';
          feedback.innerHTML = '<strong>Asistencia marcada (' + esc(res.status.toUpperCase()) + '):</strong> ' + esc(res.socio.parent_name) + ' · <code>' + esc(res.socio.code) + '</code>';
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
          var title = window.prompt('Título de la Asamblea o Faena:', 'Faena General');
          if (!title) return;
          var date = window.prompt('Fecha (AAAA-MM-DD):', new Date().toISOString().slice(0, 10));
          var time = window.prompt('Hora de inicio (HH:MM):', '08:00');
          apiFetch('/events', {
            method: 'POST',
            body: { title: title, event_date: date, start_time: time, tolerance_min: 15, fine_amount: 20 }
          }).then(function () {
            showToast('Evento creado', 'ok');
            renderAsistencia(session);
          }).catch(function (err) { showToast(err.message, 'err'); });
        });
      }

      var btnClose = document.getElementById('btn-close-ev');
      if (btnClose) {
        btnClose.addEventListener('click', function () {
          if (!evSel.value || !window.confirm('¿Cerrar evento, marcar faltas automáticas y generar acta?')) return;
          apiFetch('/events/' + evSel.value + '/close', { method: 'POST' }).then(function (res) {
            showToast('Evento cerrado. Asistentes: ' + res.asistentes + ', Faltos: ' + res.faltos, 'ok');
            var printable = document.getElementById('printable-card');
            if (printable) {
              printable.innerHTML =
                '<h2>ACTA DE CIERRE — I.E. 7263 ROXANITA CASTRO WITTING (668-7263)</h2>' +
                '<p><strong>Evento:</strong> ' + esc(evSel.options[evSel.selectedIndex].text) + '</p>' +
                '<p><strong>Total padrón:</strong> ' + res.total + ' | <strong>Asistentes:</strong> ' + res.asistentes + ' | <strong>Faltos:</strong> ' + res.faltos + '</p>' +
                '<br><br><p>__________________________ &nbsp;&nbsp;&nbsp; __________________________</p><p>Presidencia APAFA &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; Secretaría / Vocal</p>';
              window.print();
            }
            renderAsistencia(session);
          }).catch(function (err) { showToast(err.message, 'err'); });
        });
      }

      var btnJust = document.getElementById('btn-justify');
      if (btnJust) {
        btnJust.addEventListener('click', function () {
          var dni = window.prompt('DNI del socio a justificar:');
          if (!dni) return;
          var reason = window.prompt('Motivo de justificación:', 'Motivo de salud / trabajo');
          if (!reason) return;
          apiFetch('/socios?q=' + encodeURIComponent(dni)).then(function (r) {
            var socio = (r.socios || [])[0];
            if (!socio) throw new Error('Socio no encontrado');
            return apiFetch('/events/' + evSel.value + '/justify', { method: 'POST', body: { socio_id: socio.id, reason: reason } });
          }).then(function () {
            showToast('Falta justificada y multa exonerada', 'ok');
            loadAttendanceList();
          }).catch(function (err) { showToast(err.message, 'err'); });
        });
      }

      var camWrap = document.getElementById('cam-wrap');
      var camVideo = document.getElementById('cam-video');
      document.getElementById('btn-cam').addEventListener('click', function () {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { showToast('Cámara no disponible', 'err'); return; }
        navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(function (stream) {
          cameraStream = stream;
          camVideo.srcObject = stream;
          camWrap.hidden = false;
          if ('BarcodeDetector' in window) {
            var det = new window.BarcodeDetector({ formats: ['code_128', 'ean_13', 'qr_code'] });
            cameraTimer = setInterval(function () {
              det.detect(camVideo).then(function (codes) {
                if (codes && codes.length && codes[0].rawValue) markCode(codes[0].rawValue);
              }).catch(function () {});
            }, 900);
          }
        }).catch(function () { showToast('No se pudo abrir la cámara', 'err'); });
      });
      document.getElementById('btn-cam-stop').addEventListener('click', function () { stopCamera(); camWrap.hidden = true; });

      loadAttendanceList();
    }).catch(function (err) {
      main.innerHTML = '<div class="scan-feedback err">' + esc(err.message) + '</div>';
    });
  }

  // ==================== STICKERS A4 + HISTORIAL ====================
  function renderStickers(session) {
    var main = document.getElementById('main-content');
    if (!main) return;

    main.innerHTML =
      '<div class="page-head"><div><h2>Stickers de Códigos de Barras</h2><p>Imprime hojas A4 calibradas y asocia o reasigna stickers (bloqueando los perdidos).</p></div></div>' +
      '<div class="panel-grid">' +
        '<div class="panel-card">' +
          '<h3>1. Hoja de stickers A4</h3>' +
          '<div class="scan-controls">' +
            '<div class="field"><label for="st-prefix">Prefijo</label><input id="st-prefix" value="6687263"></div>' +
            '<div class="field"><label for="st-start">Inicio</label><input id="st-start" type="number" value="3001"></div>' +
            '<div class="field"><label for="st-tpl">Plantilla A4</label><select id="st-tpl"><option value="24">3×8 (24 stickers)</option><option value="30">3×10 (30 stickers)</option><option value="40">4×10 (40 stickers)</option></select></div>' +
          '</div>' +
          '<div class="panel-actions">' +
            '<button type="button" id="btn-gen-st">Generar</button>' +
            '<button type="button" class="btn-secondary-app" id="btn-print-st">Imprimir hoja A4</button>' +
          '</div>' +
          '<div id="sticker-preview" class="sticker-sheet"></div>' +
        '</div>' +
        '<div class="panel-card">' +
          '<h3>2. Asociar / Reasignar sticker</h3>' +
          '<div class="field"><label for="st-search">Buscar socio (DNI, código o nombre)</label><input id="st-search" type="search" placeholder="Buscar..."></div>' +
          '<div id="st-socios"></div>' +
        '</div>' +
      '</div>';

    function gen() {
      var prefix = document.getElementById('st-prefix').value.trim() || '6687263';
      var start = parseInt(document.getElementById('st-start').value || '3001', 10);
      var qty = parseInt(document.getElementById('st-tpl').value || '24', 10);
      var prev = document.getElementById('sticker-preview');
      prev.className = 'sticker-sheet' + (qty === 40 ? ' cols-4' : '');
      var html = '';
      var codes = [];
      for (var i = 0; i < qty; i++) {
        var c = prefix + String(start + i).padStart(4, '0');
        codes.push(c);
        html += '<div class="sticker-item"><span>APAFA 668-7263</span><svg id="st-svg-' + i + '"></svg></div>';
      }
      prev.innerHTML = html;
      if (typeof JsBarcode !== 'undefined') {
        codes.forEach(function (c, idx) {
          try { JsBarcode('#st-svg-' + idx, c, { format: 'CODE128', width: 1.4, height: 34, fontSize: 10, margin: 3 }); } catch (e) {}
        });
      }
    }

    document.getElementById('btn-gen-st').addEventListener('click', gen);
    document.getElementById('btn-print-st').addEventListener('click', function () {
      var prev = document.getElementById('sticker-preview');
      if (!prev.innerHTML) gen();
      var p = document.getElementById('printable-card');
      p.innerHTML = '<div class="' + prev.className + '">' + prev.innerHTML + '</div>';
      window.print();
    });

    var searchEl = document.getElementById('st-search');
    var listEl = document.getElementById('st-socios');
    function loadSocios(q) {
      hybridSocios(q, '').then(function (res) {
        listEl.innerHTML = (res.socios || []).slice(0, 6).map(function (s) {
          return (
            '<div class="evento">' +
              '<strong>' + esc(s.parent_name) + '</strong> (' + esc(s.code) + ')<br>' +
              '<span>Sticker actual: <code>' + esc(s.barcode || 'Sin asignar') + '</code></span>' +
              '<div class="scan-form" style="margin-top:8px;">' +
                '<input type="text" placeholder="Nuevo código de sticker..." data-new-st="' + s.id + '">' +
                '<button type="button" data-save-st="' + s.id + '">Reasignar</button>' +
              '</div>' +
            '</div>'
          );
        }).join('') || '<p>Sin resultados.</p>';

        listEl.querySelectorAll('[data-save-st]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var id = btn.getAttribute('data-save-st');
            var val = listEl.querySelector('[data-new-st="' + id + '"]').value.trim();
            if (!val) return;
            apiFetch('/socios/' + id + '/reassign-sticker', {
              method: 'POST',
              body: { newBarcode: val, reason: 'Reasignación desde Intranet' }
            }).catch(function (err) {
              if (err.status && err.status !== 404) throw err;
              var store = localEnsureData();
              var socio = (store.data.socios || []).find(function (s) { return String(s.id) === String(id); });
              if (socio && socio.barcode) store.data.blockedBarcodes.push(socio.barcode);
              if (typeof store.reassignBarcode === 'function') store.reassignBarcode(id, val);
              return { ok: true };
            }).then(function () {
              showToast('Sticker actualizado y anterior anulado', 'ok');
              loadSocios(searchEl.value);
            }).catch(function (err) { showToast(err.message, 'err'); });
          });
        });
      }).catch(function () {});
    }
    searchEl.addEventListener('input', function () { loadSocios(searchEl.value); });
    gen();
    loadSocios('');
  }

  // ==================== PADRÓN, HIJOS E IMPORTACIÓN ====================
  function renderCuotas(session) {
    var main = document.getElementById('main-content');
    if (!main) return;
    var isAdmin = canManage(session, ['admin_soporte', 'presidente', 'apafa']);

    main.innerHTML =
      '<div class="page-head"><div><h2>Padrón de Socios y Familias</h2><p>Gestiona apoderados, múltiples hijos por tarjeta e importación masiva CSV.</p></div>' +
      (isAdmin ? '<div class="panel-actions"><button type="button" id="btn-new-socio">+ Nuevo socio</button><button type="button" class="btn-secondary-app" id="btn-import-csv">Importar CSV</button></div>' : '') +
      '</div>' +
      '<div class="panel-card">' +
        '<div class="scan-controls">' +
          '<div class="field"><label for="padron-q">Buscar</label><input id="padron-q" type="search" placeholder="DNI, código, apoderado, hijo o sticker..."></div>' +
          '<div class="field"><label for="padron-lvl">Nivel</label><select id="padron-lvl"><option value="">Todos</option><option value="Inicial 668">Inicial 668</option><option value="Primaria 7263">Primaria 7263</option><option value="Secundaria 7263">Secundaria 7263</option></select></div>' +
        '</div>' +
        '<div id="padron-table"></div>' +
      '</div>';

    var qEl = document.getElementById('padron-q');
    var lvlEl = document.getElementById('padron-lvl');
    var tableEl = document.getElementById('padron-table');

    function load() {
      hybridSocios(qEl.value, lvlEl.value).then(function (res) {
        var rows = (res.socios || []).map(function (s) {
          var hijosTxt = (s.hijos || []).map(function (h) { return esc(h.student_name) + ' (' + esc(h.level) + ')'; }).join('<br>') || '-';
          return '<tr><td>' + esc(s.code) + '</td><td>' + esc(s.dni) + '</td><td>' + esc(s.parent_name) + '</td><td>' + hijosTxt + '</td><td><code>' + esc(s.barcode) + '</code></td><td><span class="badge ' + (s.saldoPendiente > 0 ? 'badge-warn' : 'badge-ok') + '">' + (s.saldoPendiente > 0 ? 'S/ ' + Number(s.saldoPendiente).toFixed(2) : 'Al día') + '</span></td></tr>';
        }).join('');
        tableEl.innerHTML = '<table><thead><tr><th>Código</th><th>DNI</th><th>Apoderado</th><th>Hijos vinculados</th><th>Sticker</th><th>Estado</th></tr></thead><tbody>' + (rows || '<tr><td colspan="6">Sin socios registrados.</td></tr>') + '</tbody></table>';
      }).catch(function () {});
    }

    qEl.addEventListener('input', load);
    lvlEl.addEventListener('change', load);

    var btnNew = document.getElementById('btn-new-socio');
    if (btnNew) {
      btnNew.addEventListener('click', function () {
        var dni = window.prompt('DNI del apoderado:');
        if (!dni) return;
        var parentName = window.prompt('Nombre completo del apoderado:');
        if (!parentName) return;
        var studentName = window.prompt('Nombre del estudiante:');
        var level = window.prompt('Nivel (Inicial 668 / Primaria 7263 / Secundaria 7263):', 'Primaria 7263');
        apiFetch('/socios', {
          method: 'POST',
          body: { dni: dni, parent_name: parentName, hijos: studentName ? [{ student_name: studentName, level: level || 'Primaria 7263' }] : [] }
        }).then(function () { showToast('Socio registrado', 'ok'); load(); }).catch(function (err) { showToast(err.message, 'err'); });
      });
    }

    var btnImp = document.getElementById('btn-import-csv');
    if (btnImp) {
      btnImp.addEventListener('click', function () {
        var inp = document.createElement('input');
        inp.type = 'file';
        inp.accept = '.csv,text/csv';
        inp.onchange = function (ev) {
          var file = ev.target.files[0];
          if (!file) return;
          var reader = new FileReader();
          reader.onload = function () {
            var lines = String(reader.result || '').split(/\r?\n/).filter(Boolean);
            var rows = lines.slice(1).map(function (line) {
              var cols = line.split(',').map(function (c) { return c.replace(/^"|"$/g, '').trim(); });
              return { dni: cols[0], parent_name: cols[1], student_name: cols[2], level: cols[3] || 'Primaria 7263', grade_section: cols[4] || '' };
            });
            apiFetch('/socios/import', { method: 'POST', body: { rows: rows } }).then(function (r) {
              showToast('Importados: ' + r.created + ' nuevos, ' + r.updated + ' actualizados', 'ok');
              load();
            }).catch(function (err) { showToast(err.message, 'err'); });
          };
          reader.readAsText(file);
        };
        inp.click();
      });
    }

    load();
  }

  // ==================== TESORERÍA (CUOTAS Y MULTAS) ====================
  function renderTesoreria() {
    var main = document.getElementById('main-content');
    if (!main) return;
    main.innerHTML = '<div class="page-head"><div><h2>Cuotas y Multas APAFA</h2><p>Control de pagos de cuota anual y multas por inasistencia.</p></div><button type="button" id="btn-new-cuota">+ Registrar cuota / multa</button></div><div id="cuotas-wrap" class="panel-card"></div>';

    function load() {
      apiFetch('/cuotas').then(function (res) {
        var rows = (res.cuotas || []).map(function (c) {
          var cls = c.status === 'pagado' || c.status === 'exonerado' ? 'badge-ok' : 'badge-warn';
          var btn = (c.status === 'pendiente' || c.status === 'parcial') ? '<button type="button" data-pay-id="' + c.id + '" data-pay-rem="' + (c.amount - c.paid_amount) + '">Registrar pago</button>' : '-';
          return '<tr><td>' + esc(c.parent_name) + ' (' + esc(c.dni) + ')</td><td>' + esc(c.concept) + '</td><td>S/ ' + Number(c.amount).toFixed(2) + '</td><td>S/ ' + Number(c.paid_amount).toFixed(2) + '</td><td><span class="badge ' + cls + '">' + esc(c.status) + '</span></td><td>' + btn + '</td></tr>';
        }).join('');
        var wrap = document.getElementById('cuotas-wrap');
        wrap.innerHTML = '<table><thead><tr><th>Socio</th><th>Concepto</th><th>Monto</th><th>Pagado</th><th>Estado</th><th>Acción</th></tr></thead><tbody>' + (rows || '<tr><td colspan="6">Sin registros.</td></tr>') + '</tbody></table>';
        wrap.querySelectorAll('[data-pay-id]').forEach(function (b) {
          b.addEventListener('click', function () {
            var amt = window.prompt('Monto a pagar (S/):', b.getAttribute('data-pay-rem'));
            if (!amt) return;
            apiFetch('/cuotas/' + b.getAttribute('data-pay-id') + '/pay', { method: 'POST', body: { amount: parseFloat(amt) } })
              .then(function () { showToast('Pago registrado', 'ok'); load(); })
              .catch(function (err) { showToast(err.message, 'err'); });
          });
        });
      }).catch(function () {});
    }

    document.getElementById('btn-new-cuota').addEventListener('click', function () {
      var dni = window.prompt('DNI del socio:');
      if (!dni) return;
      var concept = window.prompt('Concepto:', 'Cuota anual APAFA 2026');
      var amount = window.prompt('Monto (S/):', '50');
      apiFetch('/socios?q=' + encodeURIComponent(dni)).then(function (r) {
        var s = (r.socios || [])[0];
        if (!s) throw new Error('Socio no encontrado');
        return apiFetch('/cuotas', { method: 'POST', body: { socio_id: s.id, concept: concept, type: 'cuota', amount: parseFloat(amount) } });
      }).then(function () { showToast('Cuota registrada', 'ok'); load(); }).catch(function (err) { showToast(err.message, 'err'); });
    });

    load();
  }

  // ==================== COMUNICADOS, REPORTES, AUDITORÍA, PERFIL ====================
  function renderDocumentos(session) {
    var main = document.getElementById('main-content');
    if (!main) return;
    var isAdmin = canManage(session, ['admin_soporte', 'presidente', 'apafa']);
    apiFetch('/comunicados').catch(function () {
      var d = localEnsureData().data;
      return {
        comunicados: (d.comunicados || []).map(function (c) {
          return { title: c.title, event_date: c.date || c.event_date || '', audience: c.audience || 'Todos', body: c.body || '' };
        })
      };
    }).then(function (res) {
      main.innerHTML =
        '<h2>Comunicados Institucionales</h2>' +
        (isAdmin ? '<form id="form-com" class="panel-card"><h3>Publicar comunicado</h3><div class="field"><label>Título</label><input id="com-t" required></div><div class="field"><label>Público</label><select id="com-a"><option>Todos</option><option>Inicial 668</option><option>Primaria 7263</option><option>Secundaria 7263</option></select></div><div class="field"><label>Detalle</label><textarea id="com-b" rows="3" required></textarea></div><button type="submit">Publicar</button></form>' : '') +
        '<div class="panel-card">' + ((res.comunicados || []).map(function (c) {
          return '<div class="evento"><strong>' + esc(c.title) + '</strong><div>' + esc(c.event_date || '') + ' · ' + esc(c.audience) + '</div><p>' + esc(c.body) + '</p></div>';
        }).join('') || '<p>Sin comunicados.</p>') + '</div>';

      var f = document.getElementById('form-com');
      if (f) {
        f.addEventListener('submit', function (e) {
          e.preventDefault();
          apiFetch('/comunicados', { method: 'POST', body: { title: document.getElementById('com-t').value, audience: document.getElementById('com-a').value, body: document.getElementById('com-b').value } })
            .then(function () { showToast('Comunicado publicado en Intranet y Web', 'ok'); renderDocumentos(session); });
        });
      }
    }).catch(function () {});
  }

  function renderReportes() {
    var main = document.getElementById('main-content');
    if (!main) return;
    main.innerHTML = '<h2>Reportes</h2><div class="panel-card"><p>Exporta el padrón completo o revisa los KPIs desde el Panel principal.</p><button type="button" id="rep-exp">Exportar socios (CSV)</button></div>';
    document.getElementById('rep-exp').addEventListener('click', function () {
      apiFetch('/socios').then(function (res) {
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
      return {
        logs: (d.auditLogs || []).slice(-30).reverse().map(function (l) {
          return { created_at: l.timestamp || '', user_name: l.userId || 'system', action: l.action || '', details: l.details || '' };
        })
      };
    }).then(function (res) {
      var rows = (res.logs || []).map(function (l) {
        return '<tr><td>' + esc(l.created_at) + '</td><td>' + esc(l.user_name) + '</td><td>' + esc(l.action) + '</td><td>' + esc(l.details) + '</td></tr>';
      }).join('');
      main.innerHTML =
        '<div class="page-head"><div><h2>Auditoría y Respaldo</h2><p>Registro de acciones y descarga de base de datos SQLite.</p></div>' +
        (session.role === 'admin_soporte' ? '<button type="button" id="btn-dl-backup">Descargar Backup (.db)</button>' : '') +
        '</div><div class="panel-card"><table><thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Detalle</th></tr></thead><tbody>' + (rows || '<tr><td colspan="4">Sin registros.</td></tr>') + '</tbody></table></div>';
      var b = document.getElementById('btn-dl-backup');
      if (b) {
        b.addEventListener('click', function () {
          var s = getSession();
          fetch('/api/rcw/backup', { headers: { Authorization: 'Bearer ' + s.token } })
            .then(function (r) { return r.blob(); })
            .then(function (blob) {
              var a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = 'rcw_apafa_backup.db';
              a.click();
            });
        });
      }
    }).catch(function () {});
  }

  function renderPerfil(session) {
    var main = document.getElementById('main-content');
    if (!main) return;
    main.innerHTML = '<h2>Mi Perfil</h2><div class="panel-card"><p><strong>Nombre:</strong> ' + esc(session.fullName) + '</p><p><strong>Usuario:</strong> ' + esc(session.username) + '</p><p><strong>Rol:</strong> ' + esc(ROLE_LABELS[session.role] || session.role) + '</p></div>';
  }

  function navigate(navName, session) {
    stopCamera();
    setActiveNav(navName);
    var main = document.getElementById('main-content');
    if (main) {
      main.classList.remove('card-reveal-enter');
      void main.offsetWidth;
      main.classList.add('card-reveal-enter');
    }
    if (navName === 'dashboard') renderDashboard(session);
    else if (navName === 'asistencia') renderAsistencia(session);
    else if (navName === 'stickers') renderStickers(session);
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

    document.querySelectorAll('.sidebar-nav a[data-role]').forEach(function (link) {
      var allowed = (link.getAttribute('data-role') || '').split(',');
      var li = link.closest('li');
      if (li) li.hidden = allowed.indexOf(session.role) === -1;
    });

    updateSyncBadge();
    syncOfflineQueue();
    navigate('dashboard', session);
  }

  function exitApp() {
    stopCamera();
    clearSession();
    var loginScreen = document.getElementById('login-screen');
    var appShell = document.getElementById('app-shell');
    if (appShell) { appShell.hidden = true; appShell.style.display = 'none'; }
    if (loginScreen) { loginScreen.hidden = false; loginScreen.style.display = 'flex'; }
  }

  function doLogin(username, password) {
    var errEl = document.getElementById('login-error');
    if (errEl) errEl.textContent = '';

    fetch('/api/rcw/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: username, password: password })
    })
      .then(function (r) {
        var ct = r.headers.get('content-type') || '';
        if (ct.indexOf('application/json') === -1) {
          var e = new Error('API no disponible');
          e.isApiUnavailable = true;
          throw e;
        }
        return r.json().then(function (d) { if (!r.ok) throw new Error(d.error); return d; });
      })
      .then(function (data) {
        var session = { token: data.token, username: data.user.username, role: data.user.role, fullName: data.user.fullName };
        saveSession(session);
        enterApp(session);
      })
      .catch(function (err) {
        var u = (username || '').trim().toLowerCase();
        var demo = DEMO_ACCOUNTS[u];
        if (demo && demo.pass === password && (err.isApiUnavailable || !navigator.onLine || !err.status)) {
          var localSession = { token: '', username: u, role: demo.role, fullName: demo.fullName, localMode: true };
          saveSession(localSession);
          enterApp(localSession);
          return;
        }
        if (errEl) errEl.textContent = err.message || 'Usuario o contraseña incorrectos.';
      });
  }

  function init() {
    safeIcons();
    window.addEventListener('online', function () { updateSyncBadge(); syncOfflineQueue(); });
    window.addEventListener('offline', updateSyncBadge);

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
    if (mobileNavBtn && sidebar) {
      mobileNavBtn.addEventListener('click', function () { sidebar.classList.toggle('open'); });
    }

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

    document.querySelectorAll('.sidebar-nav a[data-nav]').forEach(function (link) {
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
