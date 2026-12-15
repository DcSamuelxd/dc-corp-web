(function () {
  'use strict';

  var SESSION_KEY = 'roxanita_session_v1';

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
    return window.RoxanitaStore || { data: { socios: [], events: [], attendance: [], comunicados: [], users: [], auditLogs: [] } };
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
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch (e) {}
  }

  function clearSession() {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch (e) {}
  }

  function authenticate(selectedRole, username, password) {
    var u = (username || '').trim().toLowerCase();
    var p = (password || '').trim();
    if (!u || !p) {
      return { ok: false, error: 'Ingresa tu usuario y contraseña.' };
    }

    var roleOrder = [selectedRole].concat(Object.keys(ACCOUNTS).filter(function (r) { return r !== selectedRole; }));
    for (var r = 0; r < roleOrder.length; r++) {
      var roleKey = roleOrder[r];
      var roleAccounts = ACCOUNTS[roleKey] || [];
      for (var i = 0; i < roleAccounts.length; i++) {
        if (roleAccounts[i].user === u && roleAccounts[i].pass === p) {
          return {
            ok: true,
            session: {
              username: u,
              role: roleKey,
              fullName: roleAccounts[i].name
            }
          };
        }
      }
    }

    return { ok: false, error: 'Usuario o contraseña incorrectos.' };
  }

  function setActiveNav(navName) {
    document.querySelectorAll('.sidebar-nav a[data-nav]').forEach(function (link) {
      if (link.getAttribute('data-nav') === navName) {
        link.classList.add('active');
      } else {
        link.classList.remove('active');
      }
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

    var eventsHtml = events.slice(0, 5).map(function (ev) {
      return (
        '<div class="evento">' +
          '<strong>' + escapeHtml(ev.title || ev.nombre || 'Evento') + '</strong>' +
          '<div>' + escapeHtml(ev.date || ev.fecha || '') + '</div>' +
          '<p>' + escapeHtml(ev.description || '') + '</p>' +
        '</div>'
      );
    }).join('') || '<p>No hay eventos registrados.</p>';

    var comHtml = comunicados.slice(0, 5).map(function (c) {
      return (
        '<div class="evento">' +
          '<strong>' + escapeHtml(c.title || 'Comunicado') + '</strong>' +
          '<div>' + escapeHtml(c.date || '') + ' · ' + escapeHtml(c.audience || 'Todos') + '</div>' +
          '<p>' + escapeHtml(c.body || '') + '</p>' +
        '</div>'
      );
    }).join('') || '<p>No hay comunicados publicados.</p>';

    main.innerHTML =
      '<h2>Panel principal — ' + escapeHtml(ROLE_LABELS[session.role] || session.role) + '</h2>' +
      '<p>Bienvenido, <strong>' + escapeHtml(session.fullName) + '</strong>. Resumen institucional de la I.E. 7263 Roxanita Castro Witting (668-7263).</p>' +
      '<table>' +
        '<thead><tr><th>Socios registrados</th><th>Eventos</th><th>Asistencias</th><th>Comunicados</th></tr></thead>' +
        '<tbody><tr><td>' + socios.length + '</td><td>' + events.length + '</td><td>' + attendance.length + '</td><td>' + comunicados.length + '</td></tr></tbody>' +
      '</table>' +
      '<h3>Próximas asambleas y faenas</h3>' + eventsHtml +
      '<h3>Últimos comunicados</h3>' + comHtml;
  }

  function renderDocumentos(session) {
    var store = getStore();
    var comunicados = (store.data && store.data.comunicados) || [];
    var main = document.getElementById('main-content');
    if (!main) return;

    var listHtml = comunicados.map(function (c) {
      return (
        '<div class="evento">' +
          '<strong>' + escapeHtml(c.title) + '</strong>' +
          '<div>' + escapeHtml(c.date || '') + ' · ' + escapeHtml(c.audience || 'Todos') + '</div>' +
          '<p>' + escapeHtml(c.body || '') + '</p>' +
        '</div>'
      );
    }).join('') || '<p>No hay comunicados registrados.</p>';

    main.innerHTML =
      '<h2>Documentos y Comunicados</h2>' +
      '<form id="form-comunicado" class="evento">' +
        '<h3>Publicar nuevo comunicado</h3>' +
        '<div class="field"><label for="com-title">Título</label><input id="com-title" type="text" required></div>' +
        '<div class="field"><label for="com-audience">Dirigido a</label><select id="com-audience"><option value="Todos">Todos</option><option value="Inicial 668">Inicial 668</option><option value="Primaria 7263">Primaria 7263</option><option value="Secundaria 7263">Secundaria 7263</option></select></div>' +
        '<div class="field"><label for="com-body">Detalle</label><textarea id="com-body" rows="3" required></textarea></div>' +
        '<button type="submit">Publicar comunicado</button>' +
      '</form>' +
      '<h3>Comunicados publicados</h3>' +
      listHtml;

    var form = document.getElementById('form-comunicado');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var title = document.getElementById('com-title').value.trim();
        var audience = document.getElementById('com-audience').value;
        var body = document.getElementById('com-body').value.trim();
        if (!title || !body) return;
        store.data.comunicados.unshift({
          id: 'com-' + Date.now(),
          title: title,
          audience: audience,
          body: body,
          date: new Date().toISOString().slice(0, 10)
        });
        if (typeof store.save === 'function') store.save();
        renderDocumentos(session);
      });
    }
  }

  function renderCarne(socio) {
    var modalRoot = document.getElementById('modal-root');
    if (!modalRoot || !socio) return;

    modalRoot.innerHTML =
      '<div class="evento" style="margin:24px; max-width:480px;">' +
        '<h3>Carné Digital APAFA</h3>' +
        '<p><strong>Apoderado:</strong> ' + escapeHtml(socio.parentName) + '</p>' +
        '<p><strong>Estudiante:</strong> ' + escapeHtml(socio.studentName) + '</p>' +
        '<p><strong>Nivel:</strong> ' + escapeHtml(socio.level) + ' (' + escapeHtml(socio.gradeSection) + ')</p>' +
        '<p><strong>Código:</strong> ' + escapeHtml(socio.code) + ' · <strong>DNI:</strong> ' + escapeHtml(socio.dni) + '</p>' +
        '<svg id="carne-barcode"></svg>' +
        '<div id="carne-qr" style="margin-top:12px;"></div>' +
        '<button type="button" id="close-carne" style="margin-top:12px;">Cerrar</button>' +
      '</div>';

    try {
      if (typeof JsBarcode !== 'undefined') {
        JsBarcode('#carne-barcode', socio.barcode || socio.code, { format: 'CODE128', width: 2, height: 48 });
      }
    } catch (e) {}

    try {
      if (typeof QRCode !== 'undefined') {
        var qrEl = document.getElementById('carne-qr');
        if (qrEl) new QRCode(qrEl, { text: socio.code + '|' + socio.dni, width: 96, height: 96 });
      }
    } catch (e) {}

    var closeBtn = document.getElementById('close-carne');
    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        modalRoot.innerHTML = '';
      });
    }
  }

  function renderCuotas() {
    var store = getStore();
    var main = document.getElementById('main-content');
    if (!main) return;

    main.innerHTML =
      '<h2>Cuotas, Padrón de Socios y Carné</h2>' +
      '<div class="field"><label for="socio-search">Buscar por código, DNI, apoderado, estudiante o nivel</label><input id="socio-search" type="search" placeholder="Ej. SOC-0001, Inicial 668..."></div>' +
      '<div id="socio-table-wrap"></div>';

    var input = document.getElementById('socio-search');
    var wrap = document.getElementById('socio-table-wrap');

    function updateTable(query) {
      var res = typeof store.findByQuery === 'function'
        ? store.findByQuery(query, 1, 20)
        : { total: 0, results: [] };

      var rows = res.results.map(function (s) {
        return (
          '<tr>' +
            '<td>' + escapeHtml(s.code) + '</td>' +
            '<td>' + escapeHtml(s.dni) + '</td>' +
            '<td>' + escapeHtml(s.parentName) + '</td>' +
            '<td>' + escapeHtml(s.studentName) + '</td>' +
            '<td>' + escapeHtml(s.level) + '</td>' +
            '<td>' + escapeHtml(s.status) + '</td>' +
            '<td><button type="button" data-carne-id="' + escapeHtml(s.id) + '">Carné</button></td>' +
          '</tr>'
        );
      }).join('');

      wrap.innerHTML =
        '<p>Mostrando ' + res.results.length + ' de ' + res.total + ' socios.</p>' +
        '<table>' +
          '<thead><tr><th>Código</th><th>DNI</th><th>Apoderado</th><th>Estudiante</th><th>Nivel</th><th>Estado</th><th>Acción</th></tr></thead>' +
          '<tbody>' + (rows || '<tr><td colspan="7">Sin resultados.</td></tr>') + '</tbody>' +
        '</table>';

      wrap.querySelectorAll('[data-carne-id]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.getAttribute('data-carne-id');
          var socio = (store.data.socios || []).find(function (item) { return item.id === id; });
          renderCarne(socio);
        });
      });
    }

    updateTable('');
    if (input) {
      input.addEventListener('input', function () {
        updateTable(input.value);
      });
    }
  }

  function renderReportes() {
    var store = getStore();
    var data = store.data || {};
    var main = document.getElementById('main-content');
    if (!main) return;

    main.innerHTML =
      '<h2>Reportes y Exportación</h2>' +
      '<p>Exporta el padrón completo de socios o revisa las asistencias registradas.</p>' +
      '<button type="button" id="btn-export-socios">Exportar padrón de socios (CSV)</button>' +
      '<table>' +
        '<thead><tr><th>Evento</th><th>Asistencias</th></tr></thead>' +
        '<tbody>' +
          (data.events || []).map(function (ev) {
            var count = (data.attendance || []).filter(function (a) { return a.eventId === ev.id; }).length;
            return '<tr><td>' + escapeHtml(ev.title) + '</td><td>' + count + '</td></tr>';
          }).join('') +
        '</tbody>' +
      '</table>';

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
      '<table>' +
        '<thead><tr><th>Usuario</th><th>Nombre</th><th>Rol</th><th>Estado</th></tr></thead>' +
        '<tbody>' +
          (data.users || []).map(function (u) {
            return '<tr><td>' + escapeHtml(u.username) + '</td><td>' + escapeHtml(u.fullName) + '</td><td>' + escapeHtml(u.role) + '</td><td>' + escapeHtml(u.status) + '</td></tr>';
          }).join('') +
        '</tbody>' +
      '</table>' +
      '<h3>Últimos registros de auditoría</h3>' +
      '<table>' +
        '<thead><tr><th>Acción</th><th>Entidad</th><th>Detalle</th></tr></thead>' +
        '<tbody>' +
          (data.auditLogs || []).slice(-10).reverse().map(function (log) {
            return '<tr><td>' + escapeHtml(log.action) + '</td><td>' + escapeHtml(log.entity) + '</td><td>' + escapeHtml(log.details) + '</td></tr>';
          }).join('') +
        '</tbody>' +
      '</table>';
  }

  function renderPerfil(session) {
    var main = document.getElementById('main-content');
    if (!main) return;

    main.innerHTML =
      '<h2>Perfil de Usuario</h2>' +
      '<div class="evento">' +
        '<p><strong>Nombre:</strong> ' + escapeHtml(session.fullName) + '</p>' +
        '<p><strong>Usuario:</strong> ' + escapeHtml(session.username) + '</p>' +
        '<p><strong>Rol activo:</strong> ' + escapeHtml(ROLE_LABELS[session.role] || session.role) + '</p>' +
        '<p><strong>Institución:</strong> I.E. 7263 Roxanita Castro Witting (668-7263) · UGEL 01</p>' +
      '</div>';
  }

  function navigate(navName, session) {
    setActiveNav(navName);
    if (navName === 'dashboard') renderDashboard(session);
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

    if (loginScreen) {
      loginScreen.hidden = true;
      loginScreen.style.display = 'none';
    }
    if (appShell) {
      appShell.hidden = false;
      appShell.style.display = 'flex';
    }
    if (activeUser) activeUser.textContent = session.fullName;
    if (activeRole) activeRole.textContent = ROLE_LABELS[session.role] || session.role;
    if (sidebarWelcome) sidebarWelcome.textContent = 'Hola, ' + session.fullName;

    document.querySelectorAll('.sidebar-nav a[data-role]').forEach(function (link) {
      var allowed = (link.getAttribute('data-role') || '').split(',');
      var li = link.closest('li');
      if (li) {
        li.hidden = allowed.indexOf(session.role) === -1;
      }
    });

    navigate('dashboard', session);
  }

  function exitApp() {
    clearSession();
    var loginScreen = document.getElementById('login-screen');
    var appShell = document.getElementById('app-shell');
    var form = document.getElementById('login-form');
    var errEl = document.getElementById('login-error');

    if (appShell) {
      appShell.hidden = true;
      appShell.style.display = 'none';
    }
    if (loginScreen) {
      loginScreen.hidden = false;
      loginScreen.style.display = 'flex';
    }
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
    if (btnLogout) {
      btnLogout.addEventListener('click', exitApp);
    }

    var togglePass = document.getElementById('toggle-pass');
    var passInput = document.getElementById('login-pass');
    if (togglePass && passInput) {
      togglePass.addEventListener('click', function () {
        var isPass = passInput.type === 'password';
        passInput.type = isPass ? 'text' : 'password';
      });
    }

    document.querySelectorAll('.demo-quick-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var role = btn.getAttribute('data-demo-role');
        var user = btn.getAttribute('data-demo-user');
        var pass = btn.getAttribute('data-demo-pass');
        var radio = document.querySelector('input[name="role"][value="' + role + '"]');
        if (radio) radio.checked = true;
        var userEl = document.getElementById('login-user');
        var passEl = document.getElementById('login-pass');
        if (userEl) userEl.value = user;
        if (passEl) passEl.value = pass;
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
        if (!session) {
          exitApp();
          return;
        }
        navigate(link.getAttribute('data-nav'), session);
      });
    });

    var existingSession = getSession();
    if (existingSession && existingSession.role) {
      enterApp(existingSession);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
