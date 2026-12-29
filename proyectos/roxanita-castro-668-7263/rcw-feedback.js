(function () {
  'use strict';

  var DEMO_MODE = true;
  var STORAGE_KEY = 'roxanita_feedback_v1';
  var WA_PHONE = '51992507489';

  var DEMO_ACCOUNTS = [
    { role: 'admin_soporte', label: 'Admin Soporte (DC Corp)', user: 'admin', pass: '1234' },
    { role: 'presidente', label: 'Presidente APAFA', user: 'presidente', pass: '1234' },
    { role: 'vicepresidente', label: 'Vicepresidente APAFA', user: 'vicepresidente', pass: '1234' },
    { role: 'secretaria', label: 'Secretaría APAFA (consulta)', user: 'secretaria', pass: '1234' },
    { role: 'tesoreria', label: 'Tesorería APAFA', user: 'tesoreria', pass: '1234' },
    { role: 'vocal', label: 'Vocal de Puerta', user: 'vocal', pass: '1234' },
    { role: 'padres_familia', label: 'Padre de Familia (demo)', user: 'padre', pass: '1234', hint: 'o DNI 45891234' }
  ];

  function esc(v) {
    if (v === null || v === undefined) return '';
    return String(v).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }

  function safeIcons() {
    try { if (typeof lucide !== 'undefined') lucide.createIcons(); } catch {}
  }

  function loadFeedback() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  function saveFeedback(list) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list || []));
  }

  function getPendingCount() {
    return loadFeedback().filter(function (f) { return f.status !== 'Implementado'; }).length;
  }

  function nextCode(list) {
    var max = 0;
    (list || []).forEach(function (item) {
      var m = String(item.code || '').match(/(\d+)$/);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    });
    return 'FB-' + String(max + 1).padStart(4, '0');
  }

  function buildWaUrl(item) {
    var text =
      'Hola DC Corp, dejo una observación sobre la plataforma I.E. Roxanita Castro Witting (668-7263):\n' +
      '• Código: ' + item.code + '\n' +
      '• Tipo: ' + item.type + '\n' +
      '• Módulo: ' + item.module + '\n' +
      '• Prioridad: ' + item.priority + '\n' +
      '• Remitente: ' + item.sender + '\n' +
      '• Descripción: ' + item.description;
    return 'https://wa.me/' + WA_PHONE + '?text=' + encodeURIComponent(text);
  }

  function renderDemoAccessPanel(containerId, onFill) {
    var el = document.getElementById(containerId);
    if (!el) return;
    if (!DEMO_MODE) {
      el.innerHTML = '';
      el.style.display = 'none';
      return;
    }

    el.innerHTML =
      '<div class="demo-access-box">' +
        '<div class="demo-access-head">' +
          '<i data-lucide="flask-conical" aria-hidden="true"></i>' +
          '<span>Accesos de prueba (solo evaluación)</span>' +
        '</div>' +
        '<div class="demo-access-wrap">' +
          '<table class="demo-access-table">' +
            '<thead><tr><th>Rol</th><th>Usuario</th><th>Clave</th><th></th></tr></thead>' +
            '<tbody>' +
              DEMO_ACCOUNTS.map(function (a, i) {
                return '<tr>' +
                  '<td><strong>' + esc(a.label) + '</strong></td>' +
                  '<td class="mono">' + esc(a.user) + (a.hint ? '<br><span class="demo-hint">' + esc(a.hint) + '</span>' : '') + '</td>' +
                  '<td class="mono">' + esc(a.pass) + '</td>' +
                  '<td style="text-align:right;"><button type="button" class="demo-fill-btn" data-demo-idx="' + i + '">Autocompletar</button></td>' +
                '</tr>';
              }).join('') +
            '</tbody>' +
          '</table>' +
        '</div>' +
      '</div>';

    safeIcons();
    el.querySelectorAll('[data-demo-idx]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var acc = DEMO_ACCOUNTS[Number(btn.getAttribute('data-demo-idx'))];
        if (!acc) return;
        if (typeof onFill === 'function') {
          onFill(acc);
        } else {
          var u = document.getElementById('login-user');
          var p = document.getElementById('login-pass');
          if (u) u.value = acc.user;
          if (p) p.value = acc.pass;
          var sub = document.getElementById('btn-login-submit');
          if (sub) sub.focus();
        }
      });
    });
  }

  function ensureModalRoot() {
    var root = document.getElementById('modal-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'modal-root';
      document.body.appendChild(root);
    }
    return root;
  }

  function openFeedbackModal(opts) {
    opts = opts || {};
    var root = ensureModalRoot();
    var defaultType = opts.defaultType || 'Mejora visual';
    var defaultModule = opts.defaultModule || 'Tesorería';
    var defaultSender = opts.defaultSender || 'Invitado / Evaluador';

    function selOpt(list, active) {
      return list.map(function (v) {
        return '<option value="' + esc(v) + '"' + (v === active ? ' selected' : '') + '>' + esc(v) + '</option>';
      }).join('');
    }

    root.innerHTML =
      '<div class="rcw-fb-backdrop" id="rcw-fb-backdrop">' +
        '<div class="rcw-fb-box" role="dialog" aria-modal="true" aria-label="Buzón de mejoras y observaciones">' +
          '<div class="rcw-fb-head">' +
            '<div><h3>Enviar mejora u observación</h3><p>Tu comentario queda registrado para revisión técnica de DC Corp.</p></div>' +
            '<button type="button" class="rcw-fb-close" id="rcw-fb-close" aria-label="Cerrar">✕</button>' +
          '</div>' +
          '<form id="rcw-fb-form">' +
            '<div class="rcw-fb-grid">' +
              '<label class="rcw-fb-field"><span>Tipo</span><select id="fb-type">' +
                selOpt(['Mejora visual', 'Nueva función', 'Error o ajuste', 'Consulta de cotización'], defaultType) +
              '</select></label>' +
              '<label class="rcw-fb-field"><span>Módulo</span><select id="fb-module">' +
                selOpt(['Landing', 'Propuesta y Cotización', 'Tesorería', 'Asistencia / Escáner', 'Secretaría', 'Padres de Familia', 'Otro'], defaultModule) +
              '</select></label>' +
            '</div>' +
            '<div class="rcw-fb-grid">' +
              '<label class="rcw-fb-field"><span>Prioridad</span><select id="fb-priority">' +
                selOpt(['Baja', 'Media', 'Alta'], 'Media') +
              '</select></label>' +
              '<label class="rcw-fb-field"><span>Remitente / Rol</span><input id="fb-sender" type="text" value="' + esc(defaultSender) + '" required></label>' +
            '</div>' +
            '<label class="rcw-fb-field"><span>Descripción (mínimo 10 caracteres) *</span><textarea id="fb-desc" rows="4" required minlength="10" placeholder="Cuéntanos qué deseas ajustar, mejorar o consultar..."></textarea></label>' +
            '<div id="fb-form-err" class="rcw-fb-err"></div>' +
            '<div class="rcw-fb-actions">' +
              '<button type="button" class="rcw-fb-btn" id="rcw-fb-cancel">Cancelar</button>' +
              '<button type="submit" class="rcw-fb-btn primary">Guardar observación</button>' +
            '</div>' +
          '</form>' +
          '<div id="rcw-fb-done" class="rcw-fb-done" hidden></div>' +
        '</div>' +
      '</div>';

    if (!document.getElementById('rcw-fb-inline-style')) {
      var st = document.createElement('style');
      st.id = 'rcw-fb-inline-style';
      st.textContent =
        '.rcw-fb-backdrop{position:fixed;inset:0;background:rgba(14,41,23,.55);display:flex;align-items:center;justify-content:center;padding:16px;z-index:2000;backdrop-filter:blur(2px);}' +
        '.rcw-fb-box{width:100%;max-width:520px;background:#fff;border:1px solid #D5E0D4;border-radius:16px;padding:22px;font-family:"Plus Jakarta Sans",system-ui,sans-serif;color:#18201B;box-shadow:0 24px 60px rgba(14,41,23,.24);}' +
        '.rcw-fb-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:14px;}' +
        '.rcw-fb-head h3{margin:0;font-size:1.05rem;font-weight:700;color:#1E5631;}' +
        '.rcw-fb-head p{margin:3px 0 0;font-size:.8rem;color:#526056;}' +
        '.rcw-fb-close{border:1px solid #D5E0D4;background:#F6F8F6;border-radius:8px;width:32px;height:32px;cursor:pointer;font-size:.9rem;color:#18201B;}' +
        '.rcw-fb-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;}' +
        '.rcw-fb-field{display:flex;flex-direction:column;gap:4px;font-size:.78rem;font-weight:600;color:#18201B;margin-bottom:10px;}' +
        '.rcw-fb-field input,.rcw-fb-field select,.rcw-fb-field textarea{font:inherit;font-weight:400;padding:9px 11px;border:1px solid #B7C7B6;border-radius:8px;background:#fff;color:#18201B;}' +
        '.rcw-fb-field input:focus,.rcw-fb-field select:focus,.rcw-fb-field textarea:focus{outline:none;border-color:#1E5631;box-shadow:0 0 0 3px rgba(30,86,49,.14);}' +
        '.rcw-fb-err{color:#C1272D;font-size:.78rem;font-weight:600;margin-bottom:8px;min-height:1em;}' +
        '.rcw-fb-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:8px;}' +
        '.rcw-fb-btn{padding:9px 14px;border-radius:8px;border:1px solid #B7C7B6;background:#fff;color:#18201B;font:inherit;font-size:.82rem;font-weight:600;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;gap:6px;}' +
        '.rcw-fb-btn.primary{background:#1E5631;border-color:#1E5631;color:#fff;}' +
        '.rcw-fb-btn.wa{background:#15803D;border-color:#15803D;color:#fff;}' +
        '.rcw-fb-done{padding:14px;border-radius:12px;background:#E4F2E3;border:1px solid #C3DBC1;color:#143B21;font-size:.85rem;}' +
        '@media(max-width:520px){.rcw-fb-grid{grid-template-columns:1fr;}}';
      document.head.appendChild(st);
    }

    function close() { root.innerHTML = ''; }
    document.getElementById('rcw-fb-close').addEventListener('click', close);
    document.getElementById('rcw-fb-cancel').addEventListener('click', close);
    document.getElementById('rcw-fb-backdrop').addEventListener('click', function (e) {
      if (e.target.id === 'rcw-fb-backdrop') close();
    });

    document.getElementById('rcw-fb-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var desc = document.getElementById('fb-desc').value.trim();
      var errEl = document.getElementById('fb-form-err');
      if (desc.length < 10) {
        errEl.textContent = 'Escribe al menos 10 caracteres para detallar tu observación.';
        return;
      }
      errEl.textContent = '';

      var list = loadFeedback();
      var item = {
        code: nextCode(list),
        created_at: new Date().toISOString(),
        type: document.getElementById('fb-type').value,
        module: document.getElementById('fb-module').value,
        priority: document.getElementById('fb-priority').value,
        sender: document.getElementById('fb-sender').value.trim() || 'Anónimo',
        description: desc,
        status: 'Recibido',
        internal_notes: ''
      };
      list.unshift(item);
      saveFeedback(list);
      if (typeof opts.onSaved === 'function') opts.onSaved(item);

      document.getElementById('rcw-fb-form').style.display = 'none';
      var done = document.getElementById('rcw-fb-done');
      done.hidden = false;
      done.innerHTML =
        '<strong>¡Observación registrada (' + esc(item.code) + ')!</strong>' +
        '<p style="margin:6px 0 12px;">Se guardó en el Buzón de Feedback de soporte DC Corp. Si estás probando desde otro celular, puedes enviar también una copia por WhatsApp:</p>' +
        '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
          '<a class="rcw-fb-btn wa" href="' + buildWaUrl(item) + '" target="_blank" rel="noopener noreferrer">Enviar copia por WhatsApp a DC Corp</a>' +
          '<button type="button" class="rcw-fb-btn" id="rcw-fb-ok-close">Cerrar</button>' +
        '</div>';
      document.getElementById('rcw-fb-ok-close').addEventListener('click', close);
    });
  }

  function exportCsv(list) {
    var headers = ['Codigo', 'Fecha', 'Tipo', 'Modulo', 'Prioridad', 'Remitente', 'Estado', 'Descripcion', 'Notas_Internas'];
    var rows = (list || []).map(function (it) {
      return [it.code, it.created_at, it.type, it.module, it.priority, it.sender, it.status, it.description, it.internal_notes || '']
        .map(function (v) { return '"' + String(v || '').replace(/"/g, '""') + '"'; }).join(',');
    });
    var csv = '\uFEFF' + headers.join(',') + '\n' + rows.join('\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = 'Feedback_RCW_668-7263.csv';
    a.click();
  }

  function renderAdminFeedbackInbox(main, helpers) {
    helpers = helpers || {};
    var showToast = helpers.showToast || function (m) { alert(m); };
    var onCountChange = helpers.onCountChange || function () {};
    var fType = '';
    var fStatus = '';

    function draw() {
      var all = loadFeedback();
      var pending = all.filter(function (f) { return f.status !== 'Implementado'; }).length;
      onCountChange(pending);

      var filtered = all.filter(function (f) {
        if (fType && f.type !== fType) return false;
        if (fStatus && f.status !== fStatus) return false;
        return true;
      });

      main.innerHTML =
        '<div class="page-head">' +
          '<div><h1>Buzón de Feedback</h1><p>Observaciones y mejoras enviadas desde la Intranet y la Propuesta Comercial.</p></div>' +
          '<div class="btn-row">' +
            '<span class="badge badge-yellow mono">' + pending + ' pendiente(s)</span>' +
            '<button type="button" class="btn btn-sm" id="fb-copy-summary"><i data-lucide="copy"></i> Copiar resumen</button>' +
            '<button type="button" class="btn btn-sm btn-primary" id="fb-export-csv"><i data-lucide="download"></i> Exportar CSV</button>' +
          '</div>' +
        '</div>' +
        '<div class="panel">' +
          '<div class="toolbar">' +
            '<select id="fb-filter-type"><option value="">Todos los tipos</option><option value="Mejora visual"' + (fType === 'Mejora visual' ? ' selected' : '') + '>Mejora visual</option><option value="Nueva función"' + (fType === 'Nueva función' ? ' selected' : '') + '>Nueva función</option><option value="Error o ajuste"' + (fType === 'Error o ajuste' ? ' selected' : '') + '>Error o ajuste</option><option value="Consulta de cotización"' + (fType === 'Consulta de cotización' ? ' selected' : '') + '>Consulta de cotización</option></select>' +
            '<select id="fb-filter-status"><option value="">Todos los estados</option><option value="Recibido"' + (fStatus === 'Recibido' ? ' selected' : '') + '>Recibido</option><option value="En revisión"' + (fStatus === 'En revisión' ? ' selected' : '') + '>En revisión</option><option value="Implementado"' + (fStatus === 'Implementado' ? ' selected' : '') + '>Implementado</option></select>' +
            '<button type="button" class="btn btn-sm btn-gold" id="fb-new-btn"><i data-lucide="plus"></i> Nueva observación</button>' +
          '</div>' +
          (filtered.length
            ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Código</th><th>Tipo / Módulo</th><th>Prioridad</th><th>Remitente</th><th>Descripción</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>' +
              filtered.map(function (it) {
                var pCls = it.priority === 'Alta' ? 'badge-red' : (it.priority === 'Media' ? 'badge-yellow' : 'badge-muted');
                return '<tr>' +
                  '<td class="mono"><strong>' + esc(it.code) + '</strong><br><span style="font-size:0.68rem;color:var(--ink-muted);">' + esc(String(it.created_at || '').slice(0, 10)) + '</span></td>' +
                  '<td><strong>' + esc(it.type) + '</strong><br><span style="font-size:0.72rem;color:var(--ink-muted);">' + esc(it.module) + '</span></td>' +
                  '<td><span class="badge ' + pCls + '">' + esc(it.priority) + '</span></td>' +
                  '<td style="font-size:0.78rem;">' + esc(it.sender) + '</td>' +
                  '<td style="font-size:0.8rem;max-width:300px;">' + esc(it.description) + (it.internal_notes ? '<br><span style="font-size:0.72rem;color:var(--brand-primary);">Nota: ' + esc(it.internal_notes) + '</span>' : '') + '</td>' +
                  '<td><select class="btn btn-sm" data-fb-status="' + esc(it.code) + '">' +
                    '<option value="Recibido"' + (it.status === 'Recibido' ? ' selected' : '') + '>Recibido</option>' +
                    '<option value="En revisión"' + (it.status === 'En revisión' ? ' selected' : '') + '>En revisión</option>' +
                    '<option value="Implementado"' + (it.status === 'Implementado' ? ' selected' : '') + '>Implementado</option>' +
                  '</select></td>' +
                  '<td><div class="btn-row">' +
                    '<button type="button" class="btn btn-sm" data-fb-note="' + esc(it.code) + '">Nota</button>' +
                    '<button type="button" class="btn btn-sm btn-danger" data-fb-del="' + esc(it.code) + '">Eliminar</button>' +
                  '</div></td>' +
                '</tr>';
              }).join('') + '</tbody></table></div>'
            : '<div class="empty-state-action"><span class="empty-icon"><i data-lucide="inbox"></i></span><h4 class="empty-title">Sin observaciones registradas</h4><p class="empty-desc">Cuando los evaluadores o directivos envíen feedback aparecerá aquí.</p><button type="button" class="btn btn-sm btn-primary" id="fb-empty-new">Registrar primera observación</button></div>') +
        '</div>';

      safeIcons();
      document.getElementById('fb-filter-type').addEventListener('change', function () { fType = this.value; draw(); });
      document.getElementById('fb-filter-status').addEventListener('change', function () { fStatus = this.value; draw(); });
      document.getElementById('fb-export-csv').addEventListener('click', function () { exportCsv(filtered); });
      document.getElementById('fb-copy-summary').addEventListener('click', function () {
        var txt = filtered.map(function (f) { return f.code + ' [' + f.status + ' | ' + f.priority + '] ' + f.type + ' (' + f.module + ') - ' + f.description; }).join('\n');
        if (!txt) return showToast('No hay elementos para copiar.', 'err');
        try { navigator.clipboard.writeText(txt); showToast('Resumen copiado al portapapeles.'); } catch { showToast('No se pudo copiar automáticamente.', 'err'); }
      });
      var openNew = function () { openFeedbackModal({ defaultSender: 'Admin Soporte (DC Corp)', onSaved: draw }); };
      document.getElementById('fb-new-btn').addEventListener('click', openNew);
      var emptyNew = document.getElementById('fb-empty-new');
      if (emptyNew) emptyNew.addEventListener('click', openNew);

      main.querySelectorAll('[data-fb-status]').forEach(function (sel) {
        sel.addEventListener('change', function () {
          var code = sel.getAttribute('data-fb-status');
          var list = loadFeedback();
          var target = list.find(function (x) { return x.code === code; });
          if (target) { target.status = sel.value; saveFeedback(list); draw(); showToast('Estado actualizado: ' + target.status); }
        });
      });
      main.querySelectorAll('[data-fb-note]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var code = btn.getAttribute('data-fb-note');
          var list = loadFeedback();
          var target = list.find(function (x) { return x.code === code; });
          if (!target) return;
          var n = prompt('Nota interna para ' + code + ':', target.internal_notes || '');
          if (n !== null) { target.internal_notes = n.trim(); saveFeedback(list); draw(); }
        });
      });
      main.querySelectorAll('[data-fb-del]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var code = btn.getAttribute('data-fb-del');
          if (!confirm('¿Eliminar la observación ' + code + '?')) return;
          var list = loadFeedback().filter(function (x) { return x.code !== code; });
          saveFeedback(list);
          draw();
          showToast('Observación eliminada.');
        });
      });
    }

    draw();
  }

  window.DEMO_MODE = DEMO_MODE;
  window.RcwFeedback = {
    DEMO_MODE: DEMO_MODE,
    DEMO_ACCOUNTS: DEMO_ACCOUNTS,
    renderDemoAccessPanel: renderDemoAccessPanel,
    openFeedbackModal: openFeedbackModal,
    renderAdminFeedbackInbox: renderAdminFeedbackInbox,
    getPendingCount: getPendingCount
  };
})();
