(function () {
  'use strict';

  var SESSION_KEY = 'roxanita_session_v1';
  var cameraStream = null;
  var cameraTimer = null;
  var dashboardChart = null;

  var ACCOUNTS = {
    admin_soporte: [
      { user: 'admin', pass: '1234', name: 'Administrador de Soporte' },
      { user: 'admin_soporte', pass: 'admin123', name: 'Administrador de Soporte' }
    ],
    apafa: [
      { user: 'apafa', pass: '1234', name: 'Directiva APAFA' },
      { user: 'apafa', pass: 'apafa123', name: 'Directiva APAFA' }
    ],
    padres_familia: [
      { user: 'padre', pass: '1234', name: 'Padre / Apoderado' },
      { user: 'padres_familia', pass: 'padres123', name: 'Representantes Padres de Familia' }
    ]
  };

  var ROLE_LABELS = {
    admin_soporte: 'Admin Soporte',
    apafa: 'APAFA',
    padres_familia: 'Padres de Familia'
  };

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeIcons() {
    try {
      if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') {
        lucide.createIcons();
      }
    } catch (e) {}
  }

  function getStore() {
    return window.RoxanitaStore || {
      data: { socios: [], events: [], attendance: [], comunicados: [], users: [], auditLogs: [] }
    };
  }

  function showToast(message, type) {
    var root = document.getElementById('toast-root');
    if (!root) return;
    var el = document.createElement('div');
    el.className = 'toast toast-' + (type || 'ok');
    el.textContent = message;
    root.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 3200);
  }

  function playBeep(ok) {
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      var ctx = new Ctx();
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = ok ? 'sine' : 'triangle';
      osc.frequency.value = ok ? 880 : 260;
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + (ok ? 0.14 : 0.24));
      osc.stop(ctx.currentTime + (ok ? 0.15 : 0.25));
    } catch (e) {}
  }

  function stopCamera() {
    if (cameraTimer) {
      clearInterval(cameraTimer);
      cameraTimer = null;
    }
    if (cameraStream && cameraStream.getTracks) {
      cameraStream.getTracks().forEach(function (t) {
        try { t.stop(); } catch (e) {}
      });
    }
    cameraStream = null;
  }

  function getSession() {
    try {
      var raw = sessionStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveSession(session) {
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch (e) {}
  }

  function clearSession() {
    try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
  }

  function authenticate(selectedRole, username, password) {
    var u = (username || '').trim().toLowerCase();
    var p = (password || '').trim();
    if (!u || !p) return { ok: false, error: 'Ingresa tu usuario y contraseña.' };

    var roleOrder = [selectedRole].concat(Object.keys(ACCOUNTS).filter(function (r) { return r !== selectedRole; }));
    for (var r = 0; r < roleOrder.length; r++) {
      var roleKey = roleOrder[r];
      var roleAccounts = ACCOUNTS[roleKey] || [];
      for (var i = 0; i < roleAccounts.length; i++) {
        if (roleAccounts[i].user === u && roleAccounts[i].pass === p) {
          return {
            ok: true,
            session: { username: u, role: roleKey, fullName: roleAccounts[i].name }
          };
        }
      }
    }
    return { ok: false, error: 'Usuario o contraseña incorrectos.' };
  }

  function canManageAttendance(session) {
    return session && (session.role === 'admin_soporte' || session.role === 'apafa');
  }

  function findSocioByAnyCode(rawCode) {
    var store = getStore();
    var term = (rawCode || '').trim();
    if (!term) return null;

    if (typeof store.findByBarcode === 'function') {
      var byBar = store.findByBarcode(term);
      if (byBar) return byBar;
    }

    var lower = term.toLowerCase();
    var socios = (store.data && store.data.socios) || [];
    for (var i = 0; i < socios.length; i++) {
      var s = socios[i];
      if ((s.barcode && s.barcode.toLowerCase() === lower) ||
          (s.code && s.code.toLowerCase() === lower) ||
          (s.dni && s.dni === term)) {
        return s;
      }
    }
    return null;
  }

  function setActiveNav(navName) {
    document.querySelectorAll('.sidebar-nav a[data-nav]').forEach(function (link) {
      if (link.getAttribute('data-nav') === navName) link.classList.add('active');
      else link.classList.remove('active');
    });
  }

  function renderDashboard(session) {
    var store = getStore();
    var data = store.data || {};
    var socios = data.socios || [];
    var events = data.events || [];
    var attendance = data.attendance || [];
    var comunicados = data.comunicados || [];
    var main = document.getElementById('main-content');
    if (!main) return;

    var quickAction = canManageAttendance(session)
      ? '<div class="panel-actions"><button type="button" id="dash-go-asistencia">Ir a marcar asistencia</button><button type="button" class="btn-secondary-app" id="dash-go-stickers">Imprimir / asociar stickers</button></div>'
      : '';

    main.innerHTML =
      '<div class="page-head"><div><h2>Panel principal — ' + escapeHtml(ROLE_LABELS[session.role] || session.role) + '</h2>' +
      '<p>Bienvenido, <strong>' + escapeHtml(session.fullName) + '</strong>. I.E. 7263 Roxanita Castro Witting (668-7263).</p></div>' +
      quickAction + '</div>' +
      '<div class="kpi-grid">' +
        '<div class="kpi-card"><span>Socios activos</span><strong>' + socios.length + '</strong></div>' +
        '<div class="kpi-card"><span>Asambleas / Faenas</span><strong>' + events.length + '</strong></div>' +
        '<div class="kpi-card"><span>Asistencias marcadas</span><strong>' + attendance.length + '</strong></div>' +
        '<div class="kpi-card"><span>Comunicados</span><strong>' + comunicados.length + '</strong></div>' +
      '</div>' +
      '<div class="panel-grid">' +
        '<div class="panel-card"><h3>Socios por nivel educativo</h3><canvas id="chart-niveles" height="170"></canvas></div>' +
        '<div class="panel-card"><h3>Próximas asambleas y faenas</h3>' +
          (events.slice(0, 4).map(function (ev) {
            return '<div class="evento"><strong>' + escapeHtml(ev.title) + '</strong><div>' + escapeHtml(ev.date || '') + '</div><p>' + escapeHtml(ev.description || '') + '</p></div>';
          }).join('') || '<p>No hay eventos registrados.</p>') +
        '</div>' +
      '</div>';

    var btnAsist = document.getElementById('dash-go-asistencia');
    if (btnAsist) btnAsist.addEventListener('click', function () { navigate('asistencia', session); });
    var btnStick = document.getElementById('dash-go-stickers');
    if (btnStick) btnStick.addEventListener('click', function () { navigate('stickers', session); });

    try {
      if (typeof Chart !== 'undefined') {
        var canvas = document.getElementById('chart-niveles');
        if (canvas) {
          if (dashboardChart) dashboardChart.destroy();
          var counts = { 'Inicial 668': 0, 'Primaria 7263': 0, 'Secundaria 7263': 0 };
          socios.forEach(function (s) {
            if (counts[s.level] !== undefined) counts[s.level]++;
          });
          dashboardChart = new Chart(canvas, {
            type: 'bar',
            data: {
              labels: Object.keys(counts),
              datasets: [{
                label: 'Socios',
                data: Object.values(counts),
                backgroundColor: ['#14532D', '#15803D', '#22C55E'],
                borderRadius: 6
              }]
            },
            options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
          });
        }
      }
    } catch (e) {}
  }

  function renderAsistencia(session) {
    if (!canManageAttendance(session)) {
      navigate('dashboard', session);
      return;
    }

    var store = getStore();
    var data = store.data || {};
    var events = data.events || [];
    var socios = data.socios || [];
    var main = document.getElementById('main-content');
    if (!main) return;

    var selectedEventId = events[0] ? events[0].id : '';

    main.innerHTML =
      '<div class="page-head"><div><h2>Control de Asistencia en Vivo</h2>' +
      '<p>Escanea el sticker de código de barras de la tarjeta APAFA o ingresa DNI / código de socio.</p></div>' +
      '<button type="button" class="btn-secondary-app" id="btn-new-event">+ Nueva asamblea / faena</button></div>' +
      '<div class="panel-card scan-box">' +
        '<div class="scan-controls">' +
          '<div class="field"><label for="att-event">Evento activo</label><select id="att-event">' +
            events.map(function (ev) {
              return '<option value="' + escapeHtml(ev.id) + '">' + escapeHtml(ev.title) + ' (' + escapeHtml(ev.date || '') + ')</option>';
            }).join('') +
          '</select></div>' +
          '<div class="field"><label for="att-mode">Tipo de marca</label><select id="att-mode">' +
            '<option value="entrada">Entrada</option>' +
            '<option value="presente">Presente</option>' +
            '<option value="salida">Salida</option>' +
          '</select></div>' +
        '</div>' +
        '<form id="scan-form" class="scan-form">' +
          '<input id="scan-input" type="text" placeholder="Escanea sticker (ej. 66872630001) o escribe DNI / SOC-0001..." autocomplete="off" autofocus>' +
          '<button type="submit">Marcar asistencia</button>' +
          '<button type="button" class="btn-secondary-app" id="btn-cam-scan">Cámara</button>' +
        '</form>' +
        '<div id="cam-wrap" hidden class="cam-wrap"><video id="cam-video" autoplay playsinline muted></video><button type="button" class="btn-secondary-app" id="btn-cam-stop">Detener cámara</button></div>' +
        '<div id="scan-feedback" class="scan-feedback">Listo para escanear stickers APAFA.</div>' +
      '</div>' +
      '<div id="att-summary" class="panel-card"></div>';

    var eventSelect = document.getElementById('att-event');
    var modeSelect = document.getElementById('att-mode');
    var scanInput = document.getElementById('scan-input');
    var feedbackEl = document.getElementById('scan-feedback');
    var summaryEl = document.getElementById('att-summary');

    function renderSummary() {
      var evId = eventSelect.value;
      var list = (data.attendance || []).filter(function (a) { return a.eventId === evId; });
      var uniqueSocios = {};
      list.forEach(function (a) { uniqueSocios[a.socioId] = true; });
      var totalUnique = Object.keys(uniqueSocios).length;
      var pct = socios.length ? Math.round((totalUnique / socios.length) * 100) : 0;

      var rows = list.slice(-15).reverse().map(function (a) {
        var s = socios.find(function (item) { return item.id === a.socioId; }) || {};
        return (
          '<tr>' +
            '<td>' + escapeHtml((a.timestamp || '').replace('T', ' ').slice(0, 19)) + '</td>' +
            '<td>' + escapeHtml(s.code || a.socioId) + '</td>' +
            '<td>' + escapeHtml(s.barcode || '-') + '</td>' +
            '<td>' + escapeHtml(s.parentName || '-') + '</td>' +
            '<td>' + escapeHtml(s.level || '-') + '</td>' +
            '<td>' + escapeHtml(a.mode) + '</td>' +
          '</tr>'
        );
      }).join('');

      summaryEl.innerHTML =
        '<div class="page-head"><div><h3>Asistencia del evento: ' + totalUnique + ' / ' + socios.length + ' (' + pct + '%)</h3></div>' +
        '<button type="button" class="btn-secondary-app" id="btn-export-ev">Exportar CSV</button></div>' +
        '<table><thead><tr><th>Hora</th><th>Código</th><th>Sticker</th><th>Apoderado</th><th>Nivel</th><th>Marca</th></tr></thead>' +
        '<tbody>' + (rows || '<tr><td colspan="6">Aún no hay marcas en este evento.</td></tr>') + '</tbody></table>';

      var expBtn = document.getElementById('btn-export-ev');
      if (expBtn && typeof store.exportCsv === 'function') {
        expBtn.addEventListener('click', function () {
          var exportRows = list.map(function (a) {
            var s = socios.find(function (item) { return item.id === a.socioId; }) || {};
            return {
              fecha_hora: a.timestamp,
              codigo: s.code || '',
              sticker: s.barcode || '',
              dni: s.dni || '',
              apoderado: s.parentName || '',
              estudiante: s.studentName || '',
              nivel: s.level || '',
              marca: a.mode
            };
          });
          store.exportCsv(exportRows, 'asistencia_' + evId + '.csv');
        });
      }
    }

    function processCode(raw) {
      var code = (raw || '').trim();
      if (!code) return;
      var evId = eventSelect.value;
      var mode = modeSelect.value;
      var socio = findSocioByAnyCode(code);

      if (!socio) {
        playBeep(false);
        feedbackEl.className = 'scan-feedback err';
        feedbackEl.innerHTML = '<strong>No encontrado:</strong> Ningún socio asociado al código <code>' + escapeHtml(code) + '</code>.';
        showToast('Código no encontrado', 'err');
        return;
      }

      var already = (data.attendance || []).some(function (a) {
        return a.eventId === evId && a.socioId === socio.id && a.mode === mode;
      });
      if (already) {
        playBeep(false);
        feedbackEl.className = 'scan-feedback warn';
        feedbackEl.innerHTML = '<strong>Ya registrado (' + escapeHtml(mode) + '):</strong> ' + escapeHtml(socio.parentName) + ' · ' + escapeHtml(socio.code);
        showToast('Asistencia ya registrada', 'warn');
        return;
      }

      try {
        store.registerAttendance(evId, socio.id, mode);
        playBeep(true);
        feedbackEl.className = 'scan-feedback ok';
        feedbackEl.innerHTML =
          '<strong>Asistencia marcada (' + escapeHtml(mode.toUpperCase()) + ')</strong>' +
          '<div>' + escapeHtml(socio.parentName) + ' — Estudiante: ' + escapeHtml(socio.studentName) + ' (' + escapeHtml(socio.level) + ')</div>' +
          '<div>Código: <code>' + escapeHtml(socio.code) + '</code> · Sticker: <code>' + escapeHtml(socio.barcode) + '</code></div>';
        showToast('Asistencia registrada: ' + socio.parentName, 'ok');
        renderSummary();
      } catch (err) {
        playBeep(false);
        showToast(err.message || 'Error al registrar', 'err');
      }
    }

    var scanForm = document.getElementById('scan-form');
    scanForm.addEventListener('submit', function (e) {
      e.preventDefault();
      processCode(scanInput.value);
      scanInput.value = '';
      scanInput.focus();
    });

    eventSelect.addEventListener('change', renderSummary);

    var btnNewEv = document.getElementById('btn-new-event');
    btnNewEv.addEventListener('click', function () {
      var title = window.prompt('Nombre de la Asamblea o Faena:', 'Asamblea Extraordinaria');
      if (!title) return;
      var date = window.prompt('Fecha (AAAA-MM-DD):', new Date().toISOString().slice(0, 10)) || new Date().toISOString().slice(0, 10);
      var newEv = { id: 'evt-' + Date.now(), title: title.trim(), date: date.trim(), description: 'Creado desde Intranet APAFA' };
      data.events.unshift(newEv);
      if (typeof store.save === 'function') store.save();
      renderAsistencia(session);
      showToast('Evento creado: ' + newEv.title, 'ok');
    });

    var camWrap = document.getElementById('cam-wrap');
    var camVideo = document.getElementById('cam-video');
    document.getElementById('btn-cam-scan').addEventListener('click', function () {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showToast('Tu navegador no permite acceso a cámara', 'err');
        return;
      }
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(function (stream) {
        cameraStream = stream;
        camVideo.srcObject = stream;
        camWrap.hidden = false;
        if ('BarcodeDetector' in window) {
          var detector = new window.BarcodeDetector({ formats: ['code_128', 'ean_13', 'qr_code'] });
          cameraTimer = setInterval(function () {
            detector.detect(camVideo).then(function (codes) {
              if (codes && codes.length > 0 && codes[0].rawValue) {
                processCode(codes[0].rawValue);
              }
            }).catch(function () {});
          }, 900);
        } else {
          showToast('Cámara activa. Si no detecta automático, usa pistola USB.', 'warn');
        }
      }).catch(function () {
        showToast('No se pudo abrir la cámara', 'err');
      });
    });

    document.getElementById('btn-cam-stop').addEventListener('click', function () {
      stopCamera();
      camWrap.hidden = true;
    });

    if (selectedEventId) eventSelect.value = selectedEventId;
    renderSummary();
  }

  function renderStickers(session) {
    if (!canManageAttendance(session)) {
      navigate('dashboard', session);
      return;
    }

    var store = getStore();
    var data = store.data || {};
    var socios = data.socios || [];
    var main = document.getElementById('main-content');
    if (!main) return;

    main.innerHTML =
      '<h2>Stickers de Códigos de Barras y Tarjetas APAFA</h2>' +
      '<div class="panel-grid">' +
        '<div class="panel-card">' +
          '<h3>1. Generar e imprimir hoja de stickers</h3>' +
          '<p>Imprime códigos de barras listos para pegar en las tarjetas físicas de APAFA.</p>' +
          '<div class="scan-controls">' +
            '<div class="field"><label for="st-prefix">Prefijo</label><input id="st-prefix" type="text" value="6687263"></div>' +
            '<div class="field"><label for="st-start">Número inicial</label><input id="st-start" type="number" value="2001"></div>' +
            '<div class="field"><label for="st-qty">Cantidad</label><select id="st-qty"><option value="12">12 stickers</option><option value="24" selected>24 stickers</option><option value="48">48 stickers</option></select></div>' +
          '</div>' +
          '<div class="panel-actions">' +
            '<button type="button" id="btn-gen-stickers">Generar vista previa</button>' +
            '<button type="button" class="btn-secondary-app" id="btn-print-stickers">Imprimir hoja</button>' +
          '</div>' +
          '<div id="sticker-preview" class="sticker-sheet"></div>' +
        '</div>' +
        '<div class="panel-card">' +
          '<h3>2. Asociar o reasignar sticker a un socio</h3>' +
          '<p>Úsalo cuando entregas una tarjeta nueva o cuando un padre pierde o malogra su sticker.</p>' +
          '<div class="field"><label for="asoc-search">Buscar socio (DNI, código SOC o nombre)</label><input id="asoc-search" type="search" placeholder="Ej. SOC-0001 o nombre..."></div>' +
          '<div id="asoc-results"></div>' +
        '</div>' +
      '</div>';

    function generateStickers() {
      var prefix = (document.getElementById('st-prefix').value || '6687263').trim();
      var start = parseInt(document.getElementById('st-start').value || '2001', 10);
      var qty = parseInt(document.getElementById('st-qty').value || '24', 10);
      var preview = document.getElementById('sticker-preview');
      var html = '';
      var codes = [];
      for (var i = 0; i < qty; i++) {
        var code = prefix + String(start + i).padStart(4, '0');
        codes.push(code);
        html += '<div class="sticker-item"><span>APAFA 668-7263</span><svg id="st-svg-' + i + '"></svg></div>';
      }
      preview.innerHTML = html;

      if (typeof JsBarcode !== 'undefined') {
        codes.forEach(function (c, idx) {
          try {
            JsBarcode('#st-svg-' + idx, c, { format: 'CODE128', width: 1.5, height: 38, fontSize: 11, margin: 4 });
          } catch (e) {}
        });
      }
    }

    document.getElementById('btn-gen-stickers').addEventListener('click', generateStickers);
    document.getElementById('btn-print-stickers').addEventListener('click', function () {
      var preview = document.getElementById('sticker-preview');
      var printable = document.getElementById('printable-card');
      if (!preview.innerHTML) generateStickers();
      if (printable) {
        printable.innerHTML = '<div class="sticker-sheet">' + preview.innerHTML + '</div>';
        window.print();
      }
    });

    var searchInput = document.getElementById('asoc-search');
    var resultsEl = document.getElementById('asoc-results');

    function renderSocioList(q) {
      var res = typeof store.findByQuery === 'function' ? store.findByQuery(q, 1, 6) : { results: [] };
      resultsEl.innerHTML = res.results.map(function (s) {
        return (
          '<div class="evento">' +
            '<strong>' + escapeHtml(s.parentName) + '</strong> (' + escapeHtml(s.code) + ')<br>' +
            '<span>Estudiante: ' + escapeHtml(s.studentName) + ' · ' + escapeHtml(s.level) + '</span><br>' +
            '<span>Sticker actual: <code>' + escapeHtml(s.barcode || 'Sin asignar') + '</code></span>' +
            '<div class="scan-form" style="margin-top:8px;">' +
              '<input type="text" placeholder="Nuevo código de sticker..." data-new-bar="' + escapeHtml(s.id) + '">' +
              '<button type="button" data-save-bar="' + escapeHtml(s.id) + '">Asociar / Reasignar</button>' +
            '</div>' +
          '</div>'
        );
      }).join('') || '<p>No se encontraron socios.</p>';

      resultsEl.querySelectorAll('[data-save-bar]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var socioId = btn.getAttribute('data-save-bar');
          var inputEl = resultsEl.querySelector('[data-new-bar="' + socioId + '"]');
          var newCode = inputEl ? inputEl.value.trim() : '';
          if (!newCode) {
            showToast('Ingresa o escanea el nuevo código de sticker', 'warn');
            return;
          }
          try {
            store.reassignBarcode(socioId, newCode);
            showToast('Sticker actualizado a ' + newCode, 'ok');
            renderSocioList(searchInput.value);
          } catch (err) {
            showToast(err.message || 'No se pudo reasignar', 'err');
          }
        });
      });
    }

    searchInput.addEventListener('input', function () { renderSocioList(searchInput.value); });
    generateStickers();
    renderSocioList('');
  }

  function renderDocumentos(session) {
    var store = getStore();
    var comunicados = (store.data && store.data.comunicados) || [];
    var main = document.getElementById('main-content');
    if (!main) return;

    var formHtml = canManageAttendance(session)
      ? '<form id="form-comunicado" class="panel-card">' +
          '<h3>Publicar nuevo comunicado</h3>' +
          '<div class="field"><label for="com-title">Título</label><input id="com-title" type="text" required></div>' +
          '<div class="field"><label for="com-audience">Dirigido a</label><select id="com-audience"><option value="Todos">Todos</option><option value="Inicial 668">Inicial 668</option><option value="Primaria 7263">Primaria 7263</option><option value="Secundaria 7263">Secundaria 7263</option></select></div>' +
          '<div class="field"><label for="com-body">Detalle</label><textarea id="com-body" rows="3" required></textarea></div>' +
          '<button type="submit">Publicar comunicado</button>' +
        '</form>'
      : '';

    main.innerHTML =
      '<h2>Comunicados Institucionales</h2>' +
      formHtml +
      '<div class="panel-card"><h3>Comunicados vigentes</h3>' +
      (comunicados.map(function (c) {
        return '<div class="evento"><strong>' + escapeHtml(c.title) + '</strong><div>' + escapeHtml(c.date || '') + ' · ' + escapeHtml(c.audience || 'Todos') + '</div><p>' + escapeHtml(c.body || '') + '</p></div>';
      }).join('') || '<p>No hay comunicados registrados.</p>') +
      '</div>';

    var form = document.getElementById('form-comunicado');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var title = document.getElementById('com-title').value.trim();
        var audience = document.getElementById('com-audience').value;
        var body = document.getElementById('com-body').value.trim();
        if (!title || !body) return;
        store.data.comunicados.unshift({ id: 'com-' + Date.now(), title: title, audience: audience, body: body, date: new Date().toISOString().slice(0, 10) });
        if (typeof store.save === 'function') store.save();
        showToast('Comunicado publicado', 'ok');
        renderDocumentos(session);
      });
    }
  }

  function renderCarne(socio) {
    var modalRoot = document.getElementById('modal-root');
    if (!modalRoot || !socio) return;

    modalRoot.innerHTML =
      '<div class="modal-backdrop">' +
        '<div class="modal-box">' +
          '<h3>Carné Digital APAFA — 668-7263</h3>' +
          '<p><strong>Apoderado:</strong> ' + escapeHtml(socio.parentName) + '</p>' +
          '<p><strong>Estudiante:</strong> ' + escapeHtml(socio.studentName) + '</p>' +
          '<p><strong>Nivel:</strong> ' + escapeHtml(socio.level) + ' (' + escapeHtml(socio.gradeSection) + ')</p>' +
          '<p><strong>Código:</strong> ' + escapeHtml(socio.code) + ' · <strong>Sticker:</strong> ' + escapeHtml(socio.barcode) + '</p>' +
          '<svg id="carne-barcode"></svg>' +
          '<div id="carne-qr" style="margin-top:12px;"></div>' +
          '<div class="panel-actions" style="margin-top:16px;">' +
            '<button type="button" id="print-carne">Imprimir carné</button>' +
            '<button type="button" class="btn-secondary-app" id="close-carne">Cerrar</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    try {
      if (typeof JsBarcode !== 'undefined') JsBarcode('#carne-barcode', socio.barcode || socio.code, { format: 'CODE128', width: 2, height: 48 });
    } catch (e) {}
    try {
      if (typeof QRCode !== 'undefined') new QRCode(document.getElementById('carne-qr'), { text: socio.barcode || socio.code, width: 96, height: 96 });
    } catch (e) {}

    document.getElementById('close-carne').addEventListener('click', function () { modalRoot.innerHTML = ''; });
    document.getElementById('print-carne').addEventListener('click', function () {
      var printable = document.getElementById('printable-card');
      if (printable) {
        printable.innerHTML = modalRoot.querySelector('.modal-box').innerHTML;
        window.print();
      }
    });
  }

  function renderCuotas() {
    var store = getStore();
    var main = document.getElementById('main-content');
    if (!main) return;

    main.innerHTML =
      '<h2>Padrón de Socios y Tarjetas APAFA</h2>' +
      '<div class="panel-card"><div class="field"><label for="socio-search">Buscar por código, sticker, DNI, apoderado o nivel</label>' +
      '<input id="socio-search" type="search" placeholder="Ej. SOC-0001, 66872630001, Inicial 668..."></div>' +
      '<div id="socio-table-wrap"></div></div>';

    var input = document.getElementById('socio-search');
    var wrap = document.getElementById('socio-table-wrap');

    function updateTable(query) {
      var res = typeof store.findByQuery === 'function' ? store.findByQuery(query, 1, 20) : { total: 0, results: [] };
      var rows = res.results.map(function (s) {
        return (
          '<tr>' +
            '<td>' + escapeHtml(s.code) + '</td>' +
            '<td><code>' + escapeHtml(s.barcode) + '</code></td>' +
            '<td>' + escapeHtml(s.parentName) + '</td>' +
            '<td>' + escapeHtml(s.studentName) + '</td>' +
            '<td>' + escapeHtml(s.level) + '</td>' +
            '<td><button type="button" data-carne-id="' + escapeHtml(s.id) + '">Ver carné</button></td>' +
          '</tr>'
        );
      }).join('');

      wrap.innerHTML =
        '<p>Mostrando ' + res.results.length + ' de ' + res.total + ' socios.</p>' +
        '<table><thead><tr><th>Código</th><th>Sticker</th><th>Apoderado</th><th>Estudiante</th><th>Nivel</th><th>Acción</th></tr></thead>' +
        '<tbody>' + (rows || '<tr><td colspan="6">Sin resultados.</td></tr>') + '</tbody></table>';

      wrap.querySelectorAll('[data-carne-id]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.getAttribute('data-carne-id');
          var socio = (store.data.socios || []).find(function (item) { return item.id === id; });
          renderCarne(socio);
        });
      });
    }

    updateTable('');
    input.addEventListener('input', function () { updateTable(input.value); });
  }

  function renderReportes() {
    var store = getStore();
    var data = store.data || {};
    var main = document.getElementById('main-content');
    if (!main) return;

    main.innerHTML =
      '<h2>Reportes y Exportación</h2>' +
      '<div class="panel-card"><p>Exporta el padrón completo de socios con sus códigos de sticker asignados.</p>' +
      '<button type="button" id="btn-export-socios">Exportar padrón de socios (CSV)</button>' +
      '<table><thead><tr><th>Evento</th><th>Fecha</th><th>Asistencias</th></tr></thead><tbody>' +
      (data.events || []).map(function (ev) {
        var count = (data.attendance || []).filter(function (a) { return a.eventId === ev.id; }).length;
        return '<tr><td>' + escapeHtml(ev.title) + '</td><td>' + escapeHtml(ev.date || '') + '</td><td>' + count + '</td></tr>';
      }).join('') +
      '</tbody></table></div>';

    var btn = document.getElementById('btn-export-socios');
    if (btn && typeof store.exportCsv === 'function') {
      btn.addEventListener('click', function () {
        store.exportCsv(data.socios || [], 'socios_roxanita_668_7263.csv');
      });
    }
  }

  function renderUsuarios() {
    var store = getStore();
    var data = store.data || {};
    var main = document.getElementById('main-content');
    if (!main) return;

    main.innerHTML =
      '<h2>Usuarios y Auditoría</h2>' +
      '<div class="panel-card"><table><thead><tr><th>Usuario</th><th>Nombre</th><th>Rol</th><th>Estado</th></tr></thead><tbody>' +
      (data.users || []).map(function (u) {
        return '<tr><td>' + escapeHtml(u.username) + '</td><td>' + escapeHtml(u.fullName) + '</td><td>' + escapeHtml(u.role) + '</td><td>' + escapeHtml(u.status) + '</td></tr>';
      }).join('') +
      '</tbody></table><h3>Últimos movimientos</h3><table><thead><tr><th>Acción</th><th>Entidad</th><th>Detalle</th></tr></thead><tbody>' +
      (data.auditLogs || []).slice(-12).reverse().map(function (log) {
        return '<tr><td>' + escapeHtml(log.action) + '</td><td>' + escapeHtml(log.entity) + '</td><td>' + escapeHtml(log.details) + '</td></tr>';
      }).join('') +
      '</tbody></table></div>';
  }

  function renderPerfil(session) {
    var main = document.getElementById('main-content');
    if (!main) return;
    main.innerHTML =
      '<h2>Perfil de Usuario</h2>' +
      '<div class="panel-card">' +
        '<p><strong>Nombre:</strong> ' + escapeHtml(session.fullName) + '</p>' +
        '<p><strong>Usuario:</strong> ' + escapeHtml(session.username) + '</p>' +
        '<p><strong>Rol activo:</strong> ' + escapeHtml(ROLE_LABELS[session.role] || session.role) + '</p>' +
        '<p><strong>Institución:</strong> I.E. 7263 Roxanita Castro Witting (668-7263) · UGEL 01</p>' +
      '</div>';
  }

  function navigate(navName, session) {
    stopCamera();
    setActiveNav(navName);
    if (navName === 'dashboard') renderDashboard(session);
    else if (navName === 'asistencia') renderAsistencia(session);
    else if (navName === 'stickers') renderStickers(session);
    else if (navName === 'documentos') renderDocumentos(session);
    else if (navName === 'cuotas') renderCuotas();
    else if (navName === 'reportes') renderReportes();
    else if (navName === 'usuarios') renderUsuarios();
    else if (navName === 'perfil') renderPerfil(session);
    safeIcons();
  }

  function enterApp(session) {
    var loginScreen = document.getElementById('login-screen');
    var appShell = document.getElementById('app-shell');
    var activeUser = document.getElementById('active-user');
    var activeRole = document.getElementById('active-role');
    var sidebarWelcome = document.getElementById('sidebar-welcome');

    if (loginScreen) { loginScreen.hidden = true; loginScreen.style.display = 'none'; }
    if (appShell) { appShell.hidden = false; appShell.style.display = 'flex'; }
    if (activeUser) activeUser.textContent = session.fullName;
    if (activeRole) activeRole.textContent = ROLE_LABELS[session.role] || session.role;
    if (sidebarWelcome) sidebarWelcome.textContent = 'Hola, ' + session.fullName;

    document.querySelectorAll('.sidebar-nav a[data-role]').forEach(function (link) {
      var allowed = (link.getAttribute('data-role') || '').split(',');
      var li = link.closest('li');
      if (li) li.hidden = allowed.indexOf(session.role) === -1;
    });

    navigate('dashboard', session);
  }

  function exitApp() {
    stopCamera();
    clearSession();
    var loginScreen = document.getElementById('login-screen');
    var appShell = document.getElementById('app-shell');
    var form = document.getElementById('login-form');
    var errEl = document.getElementById('login-error');

    if (appShell) { appShell.hidden = true; appShell.style.display = 'none'; }
    if (loginScreen) { loginScreen.hidden = false; loginScreen.style.display = 'flex'; }
    if (form) form.reset();
    if (errEl) errEl.textContent = '';
  }

  function init() {
    safeIcons();

    var loginForm = document.getElementById('login-form');
    var errEl = document.getElementById('login-error');

    if (loginForm) {
      loginForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var roleEl = document.querySelector('input[name="role"]:checked');
        var role = roleEl ? roleEl.value : 'admin_soporte';
        var user = document.getElementById('login-user').value;
        var pass = document.getElementById('login-pass').value;
        var res = authenticate(role, user, pass);
        if (!res.ok) {
          if (errEl) errEl.textContent = res.error;
          return;
        }
        if (errEl) errEl.textContent = '';
        saveSession(res.session);
        enterApp(res.session);
      });
    }

    var btnLogout = document.getElementById('btn-logout');
    if (btnLogout) btnLogout.addEventListener('click', exitApp);

    var togglePass = document.getElementById('toggle-pass');
    var passInput = document.getElementById('login-pass');
    if (togglePass && passInput) {
      togglePass.addEventListener('click', function () {
        passInput.type = passInput.type === 'password' ? 'text' : 'password';
      });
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
        var res = authenticate(role, user, pass);
        if (res.ok) {
          if (errEl) errEl.textContent = '';
          saveSession(res.session);
          enterApp(res.session);
        }
      });
    });

    document.querySelectorAll('.sidebar-nav a[data-nav]').forEach(function (link) {
      if (link.classList.contains('nav-external')) return;
      link.addEventListener('click', function (e) {
        e.preventDefault();
        var session = getSession();
        if (!session) { exitApp(); return; }
        navigate(link.getAttribute('data-nav'), session);
      });
    });

    var existingSession = getSession();
    if (existingSession && existingSession.role) enterApp(existingSession);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
