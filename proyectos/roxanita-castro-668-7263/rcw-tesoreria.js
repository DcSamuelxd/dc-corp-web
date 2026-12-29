(function () {
  'use strict';

  var AUTOPRINT_KEY = 'rcw_kiosk_autoprint';
  var expChart = null;

  function render(main, ctx) {
    var apiFetch = ctx.apiFetch;
    var esc = ctx.esc;
    var money = ctx.money;
    var waLink = ctx.waLink;
    var openModal = ctx.openModal;
    var showToast = ctx.showToast;
    var safeIcons = ctx.safeIcons;
    var normalizeScanInput = ctx.normalizeScanInput;
    var role = (ctx.getSession().user && ctx.getSession().user.role) || 'tesoreria';
    var canWrite = ['admin_soporte', 'presidente', 'vicepresidente', 'tesoreria'].includes(role);

    var activeTab = 'caja';
    var cachedConcepts = [];
    var cachedSocios = [];
    var cachedSettings = {};
    var cachedKpis = {};
    var pendingClosure = null;
    var pendingVouchersCount = 0;
    var dueTodayCount = 0;
    var morosidadTotal = 0;
    var widthMm = '80';

    function destroyExpChart() {
      if (expChart) { try { expChart.destroy(); } catch {} expChart = null; }
    }

    async function bootstrap() {
      var results = await Promise.all([
        apiFetch('/concepts').catch(function () { return { concepts: [] }; }),
        apiFetch('/socios?all=1').catch(function () { return { socios: [] }; }),
        apiFetch('/settings').catch(function () { return { settings: {} }; }),
        apiFetch('/caja/pending-closure').catch(function () { return { pending: null }; }),
        apiFetch('/vouchers?status=PENDIENTE').catch(function () { return { vouchers: [], pendingCount: 0 }; }),
        apiFetch('/morosidad').catch(function () { return { items: [], dueTodayCount: 0, totalPendiente: 0 }; }),
        apiFetch('/kpis').catch(function () { return {}; })
      ]);
      cachedConcepts = results[0].concepts || [];
      cachedSocios = results[1].socios || [];
      cachedSettings = results[2].settings || {};
      pendingClosure = results[3].pending || null;
      pendingVouchersCount = results[4].pendingCount || 0;
      dueTodayCount = results[5].dueTodayCount || 0;
      morosidadTotal = results[5].totalPendiente || 0;
      cachedKpis = results[6] || {};
      drawShell();
    }

    function drawShell() {
      var byM = { Efectivo: 0, Yape: 0, Plin: 0, Transferencia: 0 };
      (cachedKpis.cajaHoy || []).forEach(function (r) { byM[r.payment_method] = r.total; });
      var hoyTotal = byM.Efectivo + byM.Yape + byM.Plin + byM.Transferencia;
      var saldoNeto = Number(cachedKpis.saldoNeto || 0);
      var totalIng = Number(cachedKpis.totalIngresos || 0);
      var totalEgr = Number(cachedKpis.totalEgresos || 0);

      var tabs = [
        { id: 'caja', label: 'Cobrar y Tickets', icon: 'receipt' },
        { id: 'vouchers', label: 'Vouchers por Validar', icon: 'badge-check', count: pendingVouchersCount },
        { id: 'egresos', label: 'Egresos y Caja Chica', icon: 'arrow-down-circle' },
        { id: 'arqueo', label: 'Arqueo y Cierre', icon: 'calculator' },
        { id: 'morosidad', label: 'Morosidad', icon: 'alert-triangle', count: dueTodayCount },
        { id: 'reportes', label: 'Reportes', icon: 'file-spreadsheet' }
      ];

      main.innerHTML =
        '<div class="page-head">' +
          '<div><h1>Tesorería APAFA</h1><p>Cobros térmicos 80 mm, validación Yape/Plin, egresos, arqueo diario, morosidad y rendición de cuentas.</p></div>' +
          '<div class="btn-row">' +
            '<label class="rcw-switch" title="Disparar impresión directa sin diálogo interno (--kiosk-printing)">' +
              '<input type="checkbox" id="teso-autoprint"' + (localStorage.getItem(AUTOPRINT_KEY) === '1' ? ' checked' : '') + '>' +
              '<span class="rcw-switch-track"></span>' +
              '<span>Impresión rápida</span>' +
            '</label>' +
            '<div class="rcw-segmented" role="group" aria-label="Ancho de ticket">' +
              '<button type="button" class="rcw-seg-btn' + (widthMm === '80' ? ' active' : '') + '" data-wmm="80">80mm</button>' +
              '<button type="button" class="rcw-seg-btn' + (widthMm === '58' ? ' active' : '') + '" data-wmm="58">58mm</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="kpi-grid">' +
          '<div class="kpi-card accent-green clickable" data-kpi-tab="arqueo">' +
            '<div class="kpi-top"><span class="kpi-label">Ingreso de hoy</span><span class="kpi-icon-chip"><i data-lucide="wallet"></i></span></div>' +
            '<strong class="kpi-val">' + money(hoyTotal) + '</strong>' +
            '<span class="kpi-sub">Ef: ' + money(byM.Efectivo) + ' · Yape: ' + money(byM.Yape) + '</span>' +
          '</div>' +
          '<div class="kpi-card ' + (saldoNeto >= 0 ? 'accent-green' : 'accent-red') + ' clickable" data-kpi-tab="egresos">' +
            '<div class="kpi-top"><span class="kpi-label">Saldo neto en caja</span><span class="kpi-icon-chip"><i data-lucide="landmark"></i></span></div>' +
            '<strong class="kpi-val">' + money(saldoNeto) + '</strong>' +
            '<span class="kpi-sub">Ing: ' + money(totalIng) + ' · Egr: ' + money(totalEgr) + '</span>' +
          '</div>' +
          '<div class="kpi-card ' + (pendingVouchersCount > 0 ? 'accent-yellow' : 'accent-green') + ' clickable" data-kpi-tab="vouchers">' +
            '<div class="kpi-top"><span class="kpi-label">Vouchers por validar</span><span class="kpi-icon-chip"><i data-lucide="badge-check"></i></span></div>' +
            '<strong class="kpi-val">' + pendingVouchersCount + '</strong>' +
            '<span class="kpi-sub">' + (pendingVouchersCount > 0 ? 'Clic para revisar ahora' : 'Todo validado al día') + '</span>' +
          '</div>' +
          '<div class="kpi-card ' + (morosidadTotal > 0 ? 'accent-red' : 'accent-green') + ' clickable" data-kpi-tab="morosidad">' +
            '<div class="kpi-top"><span class="kpi-label">Morosidad pendiente</span><span class="kpi-icon-chip"><i data-lucide="alert-triangle"></i></span></div>' +
            '<strong class="kpi-val">' + money(morosidadTotal) + '</strong>' +
            '<span class="kpi-sub">' + (dueTodayCount > 0 ? dueTodayCount + ' compromiso(s) vencidos/hoy' : 'Sin compromisos vencidos hoy') + '</span>' +
          '</div>' +
        '</div>' +
        (dueTodayCount > 0 ? '<div class="due-banner"><span><i data-lucide="bell-ring"></i> Hay <strong>' + dueTodayCount + '</strong> compromiso(s) de pago vencido(s) o para hoy.</span><button type="button" class="btn btn-sm btn-gold" id="btn-go-morosidad">Ver compromisos</button></div>' : '') +
        (pendingClosure ? '<div class="scan-result warn" style="margin-bottom:14px;"><strong>Arqueo pendiente del ' + esc(pendingClosure.date) + '</strong> · Total vigente: <span class="mono">' + money(pendingClosure.total) + '</span> (' + pendingClosure.emitidos + ' tickets). <button type="button" class="btn btn-sm btn-primary" id="btn-go-close-prev" style="margin-left:8px;">Cerrar caja del ' + esc(pendingClosure.date) + '</button></div>' : '') +
        '<div class="subtabs-bar" role="tablist">' +
          tabs.map(function (t) {
            return '<button type="button" role="tab" class="subtab-btn' + (activeTab === t.id ? ' active' : '') + '" data-teso-tab="' + t.id + '">' +
              '<i data-lucide="' + t.icon + '"></i><span>' + esc(t.label) + '</span>' +
              (t.count > 0 ? '<span class="subtab-count">' + t.count + '</span>' : '') +
            '</button>';
          }).join('') +
        '</div>' +
        '<div id="teso-pane" class="teso-pane"></div>';

      safeIcons();
      document.getElementById('teso-autoprint').addEventListener('change', function () {
        localStorage.setItem(AUTOPRINT_KEY, this.checked ? '1' : '0');
        showToast(this.checked ? 'Impresión rápida 1 clic activada (--kiosk-printing).' : 'Impresión rápida desactivada.');
      });
      main.querySelectorAll('[data-wmm]').forEach(function (b) {
        b.addEventListener('click', function () {
          widthMm = b.getAttribute('data-wmm');
          main.querySelectorAll('[data-wmm]').forEach(function (x) { x.classList.toggle('active', x === b); });
          loadTab(activeTab);
        });
      });
      main.querySelectorAll('[data-kpi-tab]').forEach(function (card) {
        card.addEventListener('click', function () {
          activeTab = card.getAttribute('data-kpi-tab');
          main.querySelectorAll('[data-teso-tab]').forEach(function (x) { x.classList.toggle('active', x.getAttribute('data-teso-tab') === activeTab); });
          loadTab(activeTab);
        });
      });
      var goMor = document.getElementById('btn-go-morosidad');
      if (goMor) goMor.addEventListener('click', function () { activeTab = 'morosidad'; drawShell(); });
      var goClose = document.getElementById('btn-go-close-prev');
      if (goClose) goClose.addEventListener('click', function () { activeTab = 'arqueo'; drawShell(); });

      main.querySelectorAll('[data-teso-tab]').forEach(function (b) {
        b.addEventListener('click', function () {
          activeTab = b.getAttribute('data-teso-tab');
          main.querySelectorAll('[data-teso-tab]').forEach(function (x) { x.classList.toggle('active', x === b); });
          loadTab(activeTab);
        });
      });

      loadTab(activeTab);
    }

    function loadTab(tab) {
      destroyExpChart();
      var pane = document.getElementById('teso-pane');
      if (!pane) return;
      pane.className = 'teso-pane';
      void pane.offsetWidth;
      pane.innerHTML = '<div class="panel"><p style="margin:0;color:var(--ink-muted);font-size:0.86rem;">Cargando...</p></div>';
      if (tab === 'caja') renderCajaTab(pane);
      else if (tab === 'vouchers') renderVouchersTab(pane);
      else if (tab === 'egresos') renderEgresosTab(pane);
      else if (tab === 'arqueo') renderArqueoTab(pane);
      else if (tab === 'morosidad') renderMorosidadTab(pane);
      else if (tab === 'reportes') renderReportesTab(pane);
    }

    // ==================== TAB 1: COBRAR Y EMITIR TICKET ====================
    async function renderCajaTab(pane) {
      var ticketsRes = await apiFetch('/tickets');
      var tickets = ticketsRes.tickets || [];
      var activeConcepts = cachedConcepts.filter(function (c) { return c.active !== 0; });

      pane.innerHTML =
        (canWrite
          ? '<div class="panel">' +
              '<div class="panel-head"><h3>Cobrar y emitir ticket correlativo (TKT-2026-XXXX)</h3><span class="badge badge-green">Ancho útil ' + (widthMm === '58' ? '54' : '72') + ' mm</span></div>' +
              '<div class="grid-2" style="align-items:start;">' +
                '<form id="caja-form">' +
                  '<div class="field"><label>Buscar apoderado (DNI, apellidos o pistola USB/QR)</label>' +
                    '<div class="toolbar" style="margin:0;">' +
                      '<input id="caja-search" class="grow mono" placeholder="Escanea código o escribe DNI / apellido">' +
                      '<button type="button" class="btn btn-sm" id="caja-find-btn">Buscar</button>' +
                    '</div>' +
                  '</div>' +
                  '<div class="field"><label>Familia seleccionada *</label><select id="caja-socio" required><option value="">Selecciona una familia...</option>' +
                    cachedSocios.map(function (s) { return '<option value="' + s.id + '">' + esc(s.parent_name) + ' · DNI ' + esc(s.dni) + ' (' + esc(s.code) + ')</option>'; }).join('') +
                  '</select></div>' +
                  '<div id="caja-pending-box" style="margin-bottom:12px;"></div>' +
                  '<div class="field"><label>Agregar concepto adicional (Rifa, Aporte, Otro)</label>' +
                    '<div class="toolbar" style="margin:0;">' +
                      '<select id="caja-extra-sel" class="grow"><option value="">— Opcional —</option>' +
                        activeConcepts.map(function (c) { return '<option value="' + esc(c.name) + '" data-amt="' + Number(c.default_amount || 0) + '" data-cat="' + esc(c.category || 'otro') + '">' + esc(c.name) + (c.default_amount > 0 ? ' (' + money(c.default_amount) + ')' : '') + '</option>'; }).join('') +
                      '</select>' +
                      '<input id="caja-extra-amt" type="number" step="0.5" min="0" class="mono" style="width:92px;" placeholder="S/">' +
                      '<button type="button" class="btn btn-sm" id="caja-add-extra">+ Sumar</button>' +
                    '</div>' +
                  '</div>' +
                  '<div id="caja-extra-list" style="margin-bottom:10px;"></div>' +
                  '<div class="grid-2">' +
                    '<div class="field"><label>Método de pago *</label><select id="caja-method"><option>Efectivo</option><option>Yape</option><option>Plin</option><option>Transferencia</option></select></div>' +
                    '<div class="field"><label>Etiqueta actividad (opcional)</label><input id="caja-activity" placeholder="Ej: Kermesse 2026"></div>' +
                  '</div>' +
                  '<div class="field hidden" id="caja-op-wrap"><label>N.° de operación (único y obligatorio) *</label><input id="caja-op-code" class="mono" placeholder="Ej: 12345678" autocomplete="off"></div>' +
                  '<div class="grid-2" id="caja-cash-wrap">' +
                    '<div class="field"><label>Recibido en efectivo (S/)</label><input id="caja-received" type="number" step="0.5" min="0" class="mono" placeholder="0.00"></div>' +
                    '<div class="field"><label>Vuelto calculado</label><div id="caja-change" class="mono" style="padding:10px;border-radius:8px;background:var(--surface-subtle);font-weight:700;color:var(--brand-primary);">S/ 0.00</div></div>' +
                  '</div>' +
                  '<div class="field"><label>Voucher / Comprobante (opcional)</label><input id="caja-voucher" type="file" accept="image/*,application/pdf"></div>' +
                  '<div id="caja-err"></div>' +
                  '<div class="btn-row" style="justify-content:flex-end;">' +
                    '<button type="submit" class="btn btn-primary" id="caja-submit" disabled><i data-lucide="printer"></i> Emitir Ticket e Imprimir</button>' +
                  '</div>' +
                '</form>' +
                '<div id="caja-preview" class="ticket-live-preview' + (widthMm === '58' ? ' w58' : '') + '">' +
                  '<h4>Institución Educativa Roxanita Castro Witting</h4>' +
                  '<div style="text-align:center;font-size:0.7rem;">APAFA · 668-7263 · Vista previa (' + esc(widthMm) + 'mm)</div>' +
                  '<div class="tl-div"></div>' +
                  '<div style="color:var(--ink-muted);text-align:center;">Selecciona una familia para ver el recibo en vivo.</div>' +
                '</div>' +
              '</div>' +
            '</div>'
          : '') +
        '<div class="panel">' +
          '<div class="panel-head"><h3>Historial de tickets emitidos</h3><span class="badge badge-muted mono">' + tickets.length + '</span></div>' +
          (tickets.length
            ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Ticket</th><th>Apoderado</th><th>Método / Op.</th><th>Total</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>' +
              tickets.map(function (t) {
                var wa = waLink(t.phone, 'Hola ' + t.parent_name + ', su comprobante APAFA I.E. Roxanita Castro Witting ' + t.ticket_code + ' por ' + money(t.total_amount) + ' (' + t.payment_method + ') fue emitido correctamente.');
                return '<tr>' +
                  '<td class="mono"><strong>' + esc(t.ticket_code) + '</strong><br><span style="font-size:0.68rem;color:var(--ink-muted);">' + esc(String(t.created_at || '').slice(0, 16)) + '</span></td>' +
                  '<td>' + esc(t.parent_name) + '<br><span class="mono" style="font-size:0.7rem;">DNI ' + esc(t.dni) + '</span></td>' +
                  '<td>' + esc(t.payment_method) + (t.operation_code ? '<br><span class="mono" style="font-size:0.7rem;">Op: ' + esc(t.operation_code) + '</span>' : '') + '</td>' +
                  '<td class="mono"><strong>' + money(t.total_amount) + '</strong></td>' +
                  '<td><span class="badge ' + (t.status === 'vigente' ? 'badge-green' : 'badge-red') + '">' + esc(t.status === 'vigente' ? 'Vigente' : 'Anulado') + '</span></td>' +
                  '<td><div class="btn-row">' +
                    '<button type="button" class="btn btn-sm" data-tkt-reprint="' + t.id + '">COPIA</button>' +
                    (wa ? '<a class="btn btn-sm btn-wa" href="' + wa + '" target="_blank" rel="noopener noreferrer">WA</a>' : '') +
                    (canWrite && t.status === 'vigente' ? '<button type="button" class="btn btn-sm btn-danger" data-tkt-void="' + t.id + '">Anular</button>' : '') +
                  '</div></td>' +
                '</tr>';
              }).join('') + '</tbody></table></div>'
            : '<div class="empty-state-action"><p>Aún no hay tickets emitidos.</p></div>') +
        '</div>';

      safeIcons();

      if (canWrite) {
        var sel = document.getElementById('caja-socio');
        var searchInp = document.getElementById('caja-search');
        var pendingBox = document.getElementById('caja-pending-box');
        var methodSel = document.getElementById('caja-method');
        var opWrap = document.getElementById('caja-op-wrap');
        var opInp = document.getElementById('caja-op-code');
        var cashWrap = document.getElementById('caja-cash-wrap');
        var recInp = document.getElementById('caja-received');
        var chgEl = document.getElementById('caja-change');
        var extraSel = document.getElementById('caja-extra-sel');
        var extraAmt = document.getElementById('caja-extra-amt');
        var extraList = document.getElementById('caja-extra-list');
        var subBtn = document.getElementById('caja-submit');
        var preview = document.getElementById('caja-preview');
        var errBox = document.getElementById('caja-err');
        var pendingItems = [];
        var extraItems = [];

        function getTotal() {
          var checkedIds = Array.from(document.querySelectorAll('input[name="caja-item"]:checked')).map(function (x) { return Number(x.value); });
          var t1 = pendingItems.filter(function (c) { return checkedIds.includes(Number(c.id)); }).reduce(function (s, c) { return s + Math.max(0, Number(c.amount) - Number(c.paid_amount || 0)); }, 0);
          var t2 = extraItems.reduce(function (s, x) { return s + Number(x.amount || 0); }, 0);
          return t1 + t2;
        }

        function refreshPreview() {
          var total = getTotal();
          var rec = Number(recInp.value || 0);
          chgEl.textContent = rec > total ? money(rec - total) : 'S/ 0.00';
          subBtn.disabled = !sel.value || total <= 0;

          var soc = cachedSocios.find(function (x) { return String(x.id) === String(sel.value); });
          if (!soc) return;
          var checkedIds = Array.from(document.querySelectorAll('input[name="caja-item"]:checked')).map(function (x) { return Number(x.value); });
          var rows = pendingItems.filter(function (c) { return checkedIds.includes(Number(c.id)); }).map(function (c) {
            return '<div class="tl-row"><span>' + esc(c.concept) + '</span><span>' + money(Number(c.amount) - Number(c.paid_amount || 0)) + '</span></div>';
          }).concat(extraItems.map(function (x) {
            return '<div class="tl-row"><span>' + esc(x.concept) + '</span><span>' + money(x.amount) + '</span></div>';
          })).join('') || '<div style="color:var(--ink-muted);">Sin conceptos marcados</div>';
          var opVal = opInp.value.replace(/\s+/g, '').toUpperCase();
          preview.innerHTML =
            '<h4>Institución Educativa Roxanita Castro Witting</h4>' +
            '<div style="text-align:center;font-size:0.7rem;">APAFA · 668-7263 · ' + esc(widthMm) + 'mm</div>' +
            '<div class="tl-div"></div>' +
            '<div><strong>Apoderado:</strong> ' + esc(soc.parent_name) + '</div>' +
            '<div><strong>DNI:</strong> ' + esc(soc.dni) + '</div>' +
            '<div><strong>Método:</strong> ' + esc(methodSel.value) + '</div>' +
            (opVal ? '<div><strong>Op.:</strong> ' + esc(opVal) + '</div>' : '') +
            '<div class="tl-div"></div>' + rows +
            '<div class="tl-total"><span>TOTAL</span><span>' + money(total) + '</span></div>' +
            '<div style="text-align:center;margin-top:8px;font-size:0.65rem;color:var(--ink-muted);">QR verificable al emitir · TKT-2026-XXXX</div>';
        }

        function syncMethodUI() {
          var isDigital = ['Yape', 'Plin', 'Transferencia'].includes(methodSel.value);
          opWrap.classList.toggle('hidden', !isDigital);
          opInp.required = isDigital;
          cashWrap.classList.toggle('hidden', isDigital);
          refreshPreview();
        }
        methodSel.addEventListener('change', syncMethodUI);
        opInp.addEventListener('input', refreshPreview);
        recInp.addEventListener('input', refreshPreview);
        syncMethodUI();

        extraSel.addEventListener('change', function () {
          var opt = extraSel.options[extraSel.selectedIndex];
          if (opt && opt.getAttribute('data-amt')) extraAmt.value = opt.getAttribute('data-amt');
        });
        document.getElementById('caja-add-extra').addEventListener('click', function () {
          var opt = extraSel.options[extraSel.selectedIndex];
          var name = extraSel.value;
          var amt = Number(extraAmt.value || 0);
          if (!name || amt <= 0) { showToast('Elige un concepto y monto mayor a 0.', 'err'); return; }
          extraItems.push({ concept: name, type: (opt && opt.getAttribute('data-cat')) || 'otro', amount: amt });
          extraSel.value = ''; extraAmt.value = '';
          drawExtras();
        });
        function drawExtras() {
          extraList.innerHTML = extraItems.map(function (x, i) {
            return '<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 10px;border:1px solid var(--border);border-radius:8px;margin-bottom:4px;font-size:0.82rem;">' +
              '<span>' + esc(x.concept) + ' · <strong class="mono">' + money(x.amount) + '</strong></span>' +
              '<button type="button" class="btn btn-sm btn-danger" data-rm-extra="' + i + '">×</button></div>';
          }).join('');
          extraList.querySelectorAll('[data-rm-extra]').forEach(function (b) {
            b.addEventListener('click', function () { extraItems.splice(Number(b.getAttribute('data-rm-extra')), 1); drawExtras(); });
          });
          refreshPreview();
        }

        async function loadPendingForSocio(id) {
          if (!id) { pendingBox.innerHTML = ''; pendingItems = []; refreshPreview(); return; }
          var r = await apiFetch('/cuotas?socio_id=' + id);
          pendingItems = (r.cuotas || []).filter(function (c) { return c.status === 'pendiente' || c.status === 'parcial'; });
          if (!pendingItems.length) {
            pendingBox.innerHTML = '<div class="badge badge-green">Familia al día en cuotas y multas (puedes agregar conceptos adicionales).</div>';
          } else {
            pendingBox.innerHTML = '<div style="font-size:0.78rem;font-weight:700;margin-bottom:6px;">Saldo pendiente desglosado:</div>' +
              pendingItems.map(function (c) {
                var sld = Math.max(0, Number(c.amount) - Number(c.paid_amount || 0));
                return '<label style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border:1px solid var(--border);border-radius:8px;margin-bottom:4px;cursor:pointer;font-size:0.82rem;">' +
                  '<span><input type="checkbox" name="caja-item" value="' + c.id + '" checked> ' + esc(c.concept) + '</span>' +
                  '<strong class="mono">' + money(sld) + '</strong></label>';
              }).join('');
            pendingBox.querySelectorAll('input[name="caja-item"]').forEach(function (cb) { cb.addEventListener('change', refreshPreview); });
          }
          refreshPreview();
        }

        sel.addEventListener('change', function () { loadPendingForSocio(sel.value); });
        async function findSocioFromSearch() {
          var q = normalizeScanInput(searchInp.value);
          if (!q) return;
          var match = cachedSocios.find(function (s) {
            return String(s.dni || '').toUpperCase() === q ||
              String(s.barcode || '').toUpperCase() === q ||
              String(s.code || '').toUpperCase() === q ||
              String(s.parent_name || '').toUpperCase().includes(q);
          });
          if (!match) {
            try {
              var srv = await apiFetch('/socios?q=' + encodeURIComponent(q) + '&limit=25');
              var found = (srv && srv.socios) || [];
              if (found.length) {
                match = found[0];
                found.forEach(function (fs) {
                  if (!cachedSocios.some(function (x) { return x.id === fs.id; })) {
                    cachedSocios.push(fs);
                    var opt = document.createElement('option');
                    opt.value = String(fs.id);
                    opt.textContent = fs.parent_name + ' · DNI ' + fs.dni + ' (' + fs.code + ')';
                    sel.appendChild(opt);
                  }
                });
              }
            } catch {}
          }
          if (match) {
            sel.value = String(match.id);
            loadPendingForSocio(match.id);
            showToast('Familia encontrada: ' + match.parent_name);
          } else {
            showToast('No se encontró ninguna familia con ese dato.', 'err');
          }
        }
        document.getElementById('caja-find-btn').addEventListener('click', findSocioFromSearch);
        searchInp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); findSocioFromSearch(); } });

        document.getElementById('caja-form').addEventListener('submit', async function (e) {
          e.preventDefault();
          errBox.innerHTML = '';
          subBtn.disabled = true;
          try {
            var checkedIds = Array.from(document.querySelectorAll('input[name="caja-item"]:checked')).map(function (x) { return Number(x.value); });
            var fd = new FormData();
            fd.append('socio_id', sel.value);
            fd.append('payment_method', methodSel.value);
            fd.append('operation_code', opInp.value.replace(/\s+/g, '').toUpperCase());
            fd.append('activity_tag', document.getElementById('caja-activity').value.trim());
            fd.append('item_ids', JSON.stringify(checkedIds));
            fd.append('extra_items', JSON.stringify(extraItems));
            var vf = document.getElementById('caja-voucher');
            if (vf && vf.files && vf.files[0]) fd.append('voucher', vf.files[0]);

            var res = await apiFetch('/tickets', { method: 'POST', body: fd });
            showToast('Ticket ' + res.ticket.ticket_code + ' emitido correctamente.');
            extraItems = [];
            if (localStorage.getItem(AUTOPRINT_KEY) === '1' || confirm('Ticket ' + res.ticket.ticket_code + ' emitido. ¿Imprimir ahora en ' + widthMm + 'mm?')) {
              window.RcwPrint.printThermalTicket(res.ticket, res.settings, widthMm, false);
            }
            renderCajaTab(pane);
          } catch (err) {
            errBox.innerHTML = '<div class="scan-result err">' + esc(err.message) + '</div>';
          } finally {
            subBtn.disabled = false;
          }
        });
      }

      pane.querySelectorAll('[data-tkt-reprint]').forEach(function (b) {
        b.addEventListener('click', async function () {
          try {
            var r = await apiFetch('/tickets/' + b.getAttribute('data-tkt-reprint') + '/reprint', { method: 'POST' });
            window.RcwPrint.printThermalTicket(r.ticket, r.settings, widthMm, true);
          } catch (err) { showToast(err.message, 'err'); }
        });
      });

      pane.querySelectorAll('[data-tkt-void]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = b.getAttribute('data-tkt-void');
          var reason = prompt('Motivo obligatorio de anulación:');
          if (!reason || reason.trim().length < 4) return;
          apiFetch('/tickets/' + id + '/void', { method: 'POST', body: JSON.stringify({ reason: reason.trim() }) })
            .then(function () { showToast('Ticket anulado.'); renderCajaTab(pane); })
            .catch(async function (err) {
              if (err.data && err.data.requiresApproval) {
                if (confirm(err.message + '\n\n¿Deseas enviar solicitud de anulación a Presidencia?')) {
                  await apiFetch('/tickets/' + id + '/void-request', { method: 'POST', body: JSON.stringify({ reason: reason.trim() }) });
                  showToast('Solicitud enviada a Presidencia.');
                }
              } else {
                showToast(err.message, 'err');
              }
            });
        });
      });
    }

    // ==================== TAB 2: VOUCHERS POR VALIDAR ====================
    async function renderVouchersTab(pane) {
      var res = await apiFetch('/vouchers');
      var list = res.vouchers || [];
      pendingVouchersCount = res.pendingCount || 0;

      pane.innerHTML =
        '<div class="panel"><div class="panel-head"><h3>Vouchers reportados por padres (Yape / Plin / Transferencia)</h3><span class="badge badge-yellow">' + pendingVouchersCount + ' pendientes</span></div>' +
          (list.length
            ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Familia</th><th>Concepto</th><th>Método / Op.</th><th>Monto</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>' +
              list.map(function (v) {
                var badge = v.status === 'APROBADO' ? 'badge-green' : (v.status === 'RECHAZADO' ? 'badge-red' : 'badge-yellow');
                var kids = (v.hijos || []).map(function (h) { return esc(h.student_name); }).join(', ');
                var wa = waLink(v.phone, 'Hola ' + v.parent_name + ', respecto a su voucher ' + v.payment_method + ' Op. ' + v.operation_code + ' (' + money(v.amount) + '): ' + (v.review_note || v.status));
                return '<tr>' +
                  '<td><strong>' + esc(v.parent_name) + '</strong><br><span class="mono" style="font-size:0.7rem;">DNI ' + esc(v.dni) + '</span>' + (kids ? '<br><span style="font-size:0.7rem;color:var(--ink-muted);">' + kids + '</span>' : '') + '</td>' +
                  '<td>' + esc(v.concept_name) + '</td>' +
                  '<td>' + esc(v.payment_method) + '<br><span class="mono" style="font-size:0.72rem;">Op: ' + esc(v.operation_code) + '</span></td>' +
                  '<td class="mono"><strong>' + money(v.amount) + '</strong></td>' +
                  '<td><span class="badge ' + badge + '">' + esc(v.status) + '</span>' + (v.review_note ? '<br><span style="font-size:0.7rem;color:var(--danger);">' + esc(v.review_note) + '</span>' : '') + '</td>' +
                  '<td><div class="btn-row">' +
                    (v.attachment_file ? '<a class="btn btn-sm" href="/intranet/api/rcw/uploads/' + encodeURIComponent(v.attachment_file) + '" target="_blank" rel="noopener noreferrer">Captura</a>' : '') +
                    (canWrite && v.status === 'PENDIENTE' ? '<button type="button" class="btn btn-sm btn-primary" data-v-ok="' + v.id + '">Aprobar</button><button type="button" class="btn btn-sm btn-danger" data-v-no="' + v.id + '">Rechazar</button>' : '') +
                    (wa ? '<a class="btn btn-sm btn-wa" href="' + wa + '" target="_blank" rel="noopener noreferrer">WA</a>' : '') +
                  '</div></td>' +
                '</tr>';
              }).join('') + '</tbody></table></div>'
            : '<div class="empty-state-action"><p>Aún no hay vouchers reportados por los padres desde su portal.</p></div>') +
        '</div>';
      safeIcons();

      pane.querySelectorAll('[data-v-ok]').forEach(function (b) {
        b.addEventListener('click', async function () {
          try {
            var r = await apiFetch('/vouchers/' + b.getAttribute('data-v-ok') + '/approve', { method: 'POST' });
            showToast('Voucher aprobado. Ticket emitido: ' + r.ticket.ticket_code);
            if (confirm('¿Imprimir ticket ' + r.ticket.ticket_code + '?')) {
              window.RcwPrint.printThermalTicket(r.ticket, r.settings, widthMm, false);
            }
            renderVouchersTab(pane);
          } catch (err) { showToast(err.message, 'err'); }
        });
      });
      pane.querySelectorAll('[data-v-no]').forEach(function (b) {
        b.addEventListener('click', async function () {
          var note = prompt('Motivo obligatorio del rechazo:');
          if (!note || note.trim().length < 4) return;
          try {
            await apiFetch('/vouchers/' + b.getAttribute('data-v-no') + '/reject', { method: 'POST', body: JSON.stringify({ review_note: note.trim() }) });
            showToast('Voucher rechazado.');
            renderVouchersTab(pane);
          } catch (err) { showToast(err.message, 'err'); }
        });
      });
    }

    // ==================== TAB 3: EGRESOS Y CAJA CHICA (#4, #8) ====================
    async function renderEgresosTab(pane) {
      var res = await Promise.all([apiFetch('/expenses'), apiFetch('/reportes/rendicion')]);
      var expenses = res[0].expenses || [];
      var totals = res[0].totals || { ingresos: 0, egresos: 0, saldoNeto: 0, porCobrar: 0 };
      var series = (res[1] && res[1].monthlySeries) || [];

      pane.innerHTML =
        '<div class="kpi-grid">' +
          '<div class="kpi-card accent-green"><span class="kpi-label">Total Ingresos</span><strong class="kpi-val">' + money(totals.ingresos) + '</strong></div>' +
          '<div class="kpi-card"><span class="kpi-label">Total Egresos</span><strong class="kpi-val">' + money(totals.egresos) + '</strong></div>' +
          '<div class="kpi-card accent-yellow"><span class="kpi-label">Saldo Neto en Caja</span><strong class="kpi-val">' + money(totals.saldoNeto) + '</strong></div>' +
          '<div class="kpi-card"><span class="kpi-label">Pendiente por Cobrar</span><strong class="kpi-val">' + money(totals.porCobrar) + '</strong></div>' +
        '</div>' +
        '<div class="grid-2" style="align-items:start;">' +
          (canWrite
            ? '<div class="panel"><div class="panel-head"><h3>Registrar egreso / gasto (EGR-2026-XXXX)</h3></div>' +
                '<form id="exp-form">' +
                  '<div class="grid-2">' +
                    '<div class="field"><label>Categoría *</label><select id="exp-cat"><option>Mantenimiento</option><option>Limpieza</option><option>Servicios</option><option>Actividades</option><option>Papelería</option><option>Movilidad</option><option>Otros</option></select></div>' +
                    '<div class="field"><label>Fecha *</label><input id="exp-date" type="date" value="' + new Date().toISOString().slice(0, 10) + '" required></div>' +
                  '</div>' +
                  '<div class="field"><label>Concepto *</label><input id="exp-concept" required placeholder="Ej: Compra de escobas y desinfectante"></div>' +
                  '<div class="grid-2">' +
                    '<div class="field"><label>Monto (S/) *</label><input id="exp-amt" type="number" step="0.5" min="0.5" class="mono" required></div>' +
                    '<div class="field"><label>Método *</label><select id="exp-method"><option>Efectivo</option><option>Yape</option><option>Plin</option><option>Transferencia</option></select></div>' +
                  '</div>' +
                  '<div class="grid-2">' +
                    '<div class="field"><label>Proveedor</label><input id="exp-sup"></div>' +
                    '<div class="field"><label>N.° Boleta / Recibo</label><input id="exp-rec" class="mono"></div>' +
                  '</div>' +
                  '<div class="grid-2">' +
                    '<div class="field"><label>Recibido por (firma)</label><input id="exp-recv" placeholder="Nombre de quien recibe"></div>' +
                    '<div class="field"><label>Actividad (opcional)</label><input id="exp-act" placeholder="Ej: Kermesse 2026"></div>' +
                  '</div>' +
                  '<div class="field"><label>Adjunto / boleta</label><input id="exp-file" type="file" accept="image/*,application/pdf"></div>' +
                  '<button type="submit" class="btn btn-primary">Registrar egreso</button>' +
                '</form></div>'
            : '') +
          '<div class="panel"><div class="panel-head"><h3>Ingresos vs. Egresos (mensual)</h3></div><div class="chart-box"><canvas id="teso-exp-chart"></canvas></div></div>' +
        '</div>' +
        '<div class="panel"><div class="panel-head"><h3>Historial de egresos</h3></div>' +
          (expenses.length
            ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Código</th><th>Fecha</th><th>Categoría / Concepto</th><th>Método</th><th>Monto</th><th>Acciones</th></tr></thead><tbody>' +
              expenses.map(function (e) {
                return '<tr><td class="mono"><strong>' + esc(e.expense_code) + '</strong></td><td class="mono">' + esc(e.expense_date) + '</td>' +
                  '<td><strong>' + esc(e.category) + '</strong><br><span style="font-size:0.78rem;color:var(--ink-muted);">' + esc(e.concept) + '</span></td>' +
                  '<td>' + esc(e.payment_method) + '</td><td class="mono">' + money(e.amount) + '</td>' +
                  '<td><button type="button" class="btn btn-sm" data-exp-print="' + e.id + '">Recibo</button></td></tr>';
              }).join('') + '</tbody></table></div>'
            : '<div class="empty-state-action"><p>Aún no hay egresos registrados.</p></div>') +
        '</div>';

      if (typeof Chart !== 'undefined' && document.getElementById('teso-exp-chart')) {
        expChart = new Chart(document.getElementById('teso-exp-chart'), {
          type: 'bar',
          data: {
            labels: series.length ? series.map(function (s) { return s.month; }) : [new Date().toISOString().slice(0, 7)],
            datasets: [
              { label: 'Ingresos', data: series.length ? series.map(function (s) { return s.ingresos; }) : [totals.ingresos], backgroundColor: '#1E5631', borderRadius: 6 },
              { label: 'Egresos', data: series.length ? series.map(function (s) { return s.egresos; }) : [totals.egresos], backgroundColor: '#C1272D', borderRadius: 6 }
            ]
          },
          options: { responsive: true, maintainAspectRatio: false }
        });
      }

      var form = document.getElementById('exp-form');
      if (form) {
        form.addEventListener('submit', async function (e) {
          e.preventDefault();
          try {
            var fd = new FormData();
            fd.append('category', document.getElementById('exp-cat').value);
            fd.append('expense_date', document.getElementById('exp-date').value);
            fd.append('concept', document.getElementById('exp-concept').value.trim());
            fd.append('amount', document.getElementById('exp-amt').value);
            fd.append('payment_method', document.getElementById('exp-method').value);
            fd.append('supplier', document.getElementById('exp-sup').value.trim());
            fd.append('receipt_no', document.getElementById('exp-rec').value.trim());
            fd.append('received_by', document.getElementById('exp-recv').value.trim());
            fd.append('activity_tag', document.getElementById('exp-act').value.trim());
            var fi = document.getElementById('exp-file');
            if (fi && fi.files && fi.files[0]) fd.append('attachment', fi.files[0]);
            var r = await apiFetch('/expenses', { method: 'POST', body: fd });
            showToast('Egreso registrado: ' + r.expense.expense_code);
            renderEgresosTab(pane);
          } catch (err) { showToast(err.message, 'err'); }
        });
      }

      pane.querySelectorAll('[data-exp-print]').forEach(function (b) {
        b.addEventListener('click', function () {
          var item = expenses.find(function (x) { return String(x.id) === String(b.getAttribute('data-exp-print')); });
          if (item && window.RcwPrint && window.RcwPrint.printExpenseReceipt) {
            window.RcwPrint.printExpenseReceipt(item, cachedSettings);
          }
        });
      });
    }

    // ==================== TAB 4: ARQUEO Y CIERRE DIARIO ====================
    async function renderArqueoTab(pane) {
      var targetDate = pendingClosure ? pendingClosure.date : new Date().toISOString().slice(0, 10);
      var res = await apiFetch('/caja/arqueo?from=' + targetDate + '&to=' + targetDate);
      var bm = res.byMethod || { Efectivo: 0, Yape: 0, Plin: 0, Transferencia: 0 };
      var cashExp = Number(res.cashExpenses || 0);
      var history = res.closuresHistory || [];

      pane.innerHTML =
        '<div class="panel"><div class="panel-head"><h3>Arqueo y cierre diario (' + esc(targetDate) + ')</h3><span class="badge badge-green">' + res.emitidos + ' tickets vigentes</span></div>' +
          '<div class="kpi-grid">' +
            '<div class="kpi-card accent-green"><span class="kpi-label">Efectivo cobrado</span><strong class="kpi-val">' + money(bm.Efectivo) + '</strong></div>' +
            '<div class="kpi-card"><span class="kpi-label">Yape</span><strong class="kpi-val">' + money(bm.Yape) + '</strong></div>' +
            '<div class="kpi-card"><span class="kpi-label">Plin / Transf.</span><strong class="kpi-val">' + money(bm.Plin + bm.Transferencia) + '</strong></div>' +
            '<div class="kpi-card"><span class="kpi-label">Egresos en efectivo</span><strong class="kpi-val">' + money(cashExp) + '</strong></div>' +
          '</div>' +
          (canWrite
            ? '<form id="arq-form" class="grid-2">' +
                '<div class="field"><label>Fecha de cierre</label><input id="arq-date" type="date" class="mono" value="' + esc(targetDate) + '" required></div>' +
                '<div class="field"><label>Fondo inicial de caja (sencillo S/)</label><input id="arq-open" type="number" step="0.5" min="0" class="mono" value="0"></div>' +
                '<div class="field"><label>Efectivo físico contado (S/)</label><input id="arq-counted" type="number" step="0.5" min="0" class="mono" value="' + (Number(bm.Efectivo) - cashExp).toFixed(2) + '" required></div>' +
                '<div class="field"><label>Diferencia calculada en vivo</label><div id="arq-diff" class="diff-badge exacto">EXACTO · S/ 0.00</div></div>' +
                '<div class="field" style="grid-column:1/-1;"><label>Observación</label><input id="arq-obs" placeholder="Ej: Todo conforme"></div>' +
                '<div style="grid-column:1/-1;" class="btn-row">' +
                  '<button type="submit" class="btn btn-primary">Cerrar caja del día</button>' +
                  '<button type="button" class="btn" id="arq-export">Exportar arqueo Excel</button>' +
                '</div>' +
              '</form>'
            : '') +
        '</div>' +
        '<div class="panel"><div class="panel-head"><h3>Historial de cierres</h3></div>' +
          (history.length
            ? '<div class="table-wrap"><table class="data-table"><thead><tr><th>Fecha</th><th>Total cobrado</th><th>Fondo</th><th>Contado</th><th>Diferencia</th><th>Cerrado por</th></tr></thead><tbody>' +
              history.map(function (c) {
                var d = Number(c.difference || 0);
                var cls = Math.abs(d) < 0.01 ? 'exacto' : (d > 0 ? 'sobrante' : 'faltante');
                return '<tr><td class="mono"><strong>' + esc(c.closure_date) + '</strong></td><td class="mono">' + money(c.total) + '</td><td class="mono">' + money(c.opening_fund) + '</td><td class="mono">' + money(c.counted_cash) + '</td><td><span class="diff-badge ' + cls + '">' + money(d) + '</span></td><td>' + esc(c.closed_by) + '</td></tr>';
              }).join('') + '</tbody></table></div>'
            : '<div class="empty-state-action"><p>Aún no hay cierres registrados.</p></div>') +
        '</div>';

      var form = document.getElementById('arq-form');
      if (form) {
        var openInp = document.getElementById('arq-open');
        var cntInp = document.getElementById('arq-counted');
        var diffEl = document.getElementById('arq-diff');
        function calcDiff() {
          var expected = Number(openInp.value || 0) + Number(bm.Efectivo || 0) - cashExp;
          var diff = Number(cntInp.value || 0) - expected;
          if (Math.abs(diff) < 0.01) { diffEl.className = 'diff-badge exacto'; diffEl.textContent = 'EXACTO · S/ 0.00'; }
          else if (diff > 0) { diffEl.className = 'diff-badge sobrante'; diffEl.textContent = 'SOBRANTE · +' + money(diff); }
          else { diffEl.className = 'diff-badge faltante'; diffEl.textContent = 'FALTANTE · ' + money(diff); }
        }
        openInp.addEventListener('input', calcDiff);
        cntInp.addEventListener('input', calcDiff);
        calcDiff();

        form.addEventListener('submit', async function (e) {
          e.preventDefault();
          try {
            await apiFetch('/caja/close', {
              method: 'POST',
              body: JSON.stringify({
                closure_date: document.getElementById('arq-date').value,
                opening_fund: Number(openInp.value || 0),
                counted_cash: Number(cntInp.value || 0),
                observation: document.getElementById('arq-obs').value.trim()
              })
            });
            pendingClosure = null;
            showToast('Caja cerrada correctamente.');
            drawShell();
          } catch (err) { showToast(err.message, 'err'); }
        });
        document.getElementById('arq-export').addEventListener('click', function () {
          if (window.RcwImporter && window.RcwImporter.exportArqueoExcel) window.RcwImporter.exportArqueoExcel(res);
        });
      }
    }

    // ==================== TAB 5: MOROSIDAD Y COMPROMISOS (#7, #12) ====================
    async function renderMorosidadTab(pane) {
      var res = await apiFetch('/morosidad');
      var items = res.items || [];
      pane.innerHTML =
        '<div class="panel"><div class="panel-head"><h3>Morosidad y compromisos de pago</h3>' +
          '<div class="btn-row">' +
            (canWrite && cachedSettings.mora_enabled ? '<button type="button" class="btn btn-sm btn-gold" id="mor-apply-mora">Aplicar mora configurada</button>' : '') +
            '<button type="button" class="btn btn-sm" id="mor-export">Exportar Excel</button>' +
          '</div>' +
        '</div>' +
        '<div class="toolbar">' +
          '<select id="mor-lvl" class="btn btn-sm"><option value="">Todos los niveles</option><option value="inicial">Inicial</option><option value="primaria">Primaria</option><option value="secundaria">Secundaria</option></select>' +
          '<select id="mor-type" class="btn btn-sm"><option value="todo">Toda deuda</option><option value="cuota">Solo cuota</option><option value="multa">Solo multa</option></select>' +
          '<select id="mor-stat" class="btn btn-sm"><option value="todo">Todos los estados</option><option value="vencido">Vencido</option><option value="por_vencer">Por vencer</option><option value="con_compromiso">Con compromiso</option></select>' +
          '<span class="badge badge-red mono">Total: ' + money(res.totalPendiente || 0) + '</span>' +
        '</div>' +
        '<div id="mor-table" class="table-wrap"></div></div>';

      function drawRows(list) {
        var box = document.getElementById('mor-table');
        if (!list.length) {
          box.innerHTML = '<div class="empty-state-action">' +
            '<span class="empty-icon"><i data-lucide="check-circle-2"></i></span>' +
            '<h4 class="empty-title">Sin familias morosas con estos filtros</h4>' +
            '<p class="empty-desc">Todas las familias consultadas se encuentran al día o no coinciden con el nivel/estado elegido.</p>' +
            '<button type="button" class="btn btn-sm btn-primary" id="mor-reset-filters">Limpiar filtros</button>' +
          '</div>';
          safeIcons();
          var rst = document.getElementById('mor-reset-filters');
          if (rst) rst.addEventListener('click', function () {
            document.getElementById('mor-lvl').value = '';
            document.getElementById('mor-type').value = 'todo';
            document.getElementById('mor-stat').value = 'todo';
            reloadFiltered();
          });
          return;
        }
        box.innerHTML = '<table class="data-table"><thead><tr><th>Apoderado</th><th>Deuda</th><th>Estado</th><th>Compromiso</th><th>Acciones</th></tr></thead><tbody>' +
          list.map(function (it) {
            var b = it.estado === 'vencido' ? 'badge-red' : (it.estado === 'con_compromiso' ? 'badge-blue' : 'badge-yellow');
            var wa = waLink(it.phone, 'Hola ' + it.parent_name + ', le recordamos de la APAFA I.E. Roxanita Castro Witting (668-7263) su saldo pendiente de ' + money(it.deuda.saldoPendiente) + '.');
            return '<tr><td><strong>' + esc(it.parent_name) + '</strong><br><span class="mono" style="font-size:0.7rem;">DNI ' + esc(it.dni) + '</span></td>' +
              '<td class="mono"><strong>' + money(it.deuda.saldoPendiente) + '</strong><br><span style="font-size:0.7rem;color:var(--ink-muted);">Cuota: ' + money(it.deuda.cuotaPendiente) + ' · Multas: ' + money(it.deuda.multasPendientes) + '</span></td>' +
              '<td><span class="badge ' + b + '">' + esc(it.estado.replace('_', ' ')) + '</span></td>' +
              '<td class="mono" style="font-size:0.76rem;">' + (it.commitment ? esc(it.commitment.promised_date) + '<br><span style="color:var(--ink-muted);">' + esc(it.commitment.note) + '</span>' : '—') + '</td>' +
              '<td><div class="btn-row">' +
                (canWrite ? '<button type="button" class="btn btn-sm btn-primary" data-comp-soc="' + it.socio_id + '" data-comp-amt="' + it.deuda.saldoPendiente + '">Compromiso</button>' : '') +
                (wa ? '<a class="btn btn-sm btn-wa" href="' + wa + '" target="_blank" rel="noopener noreferrer">WA</a>' : '') +
              '</div></td></tr>';
          }).join('') + '</tbody></table>';

        box.querySelectorAll('[data-comp-soc]').forEach(function (b) {
          b.addEventListener('click', function () {
            openModal({
              title: 'Registrar compromiso de pago',
              bodyHtml: '<form id="comp-form"><div class="field"><label>Fecha prometida *</label><input id="cp-date" type="date" required></div><div class="field"><label>Monto (S/)</label><input id="cp-amt" type="number" step="0.5" class="mono" value="' + esc(b.getAttribute('data-comp-amt')) + '"></div><div class="field"><label>Nota</label><input id="cp-note" placeholder="Ej: Pagará quincena"></div><button type="submit" class="btn btn-primary">Guardar compromiso</button></form>',
              onMount: function (close) {
                document.getElementById('comp-form').addEventListener('submit', async function (e) {
                  e.preventDefault();
                  await apiFetch('/commitments', { method: 'POST', body: JSON.stringify({ socio_id: Number(b.getAttribute('data-comp-soc')), promised_date: document.getElementById('cp-date').value, amount: Number(document.getElementById('cp-amt').value || 0), note: document.getElementById('cp-note').value.trim() }) });
                  close(); showToast('Compromiso guardado.'); renderMorosidadTab(pane);
                });
              }
            });
          });
        });
      }
      drawRows(items);

      async function reloadFiltered() {
        var q = '?level=' + encodeURIComponent(document.getElementById('mor-lvl').value) +
          '&debt_type=' + encodeURIComponent(document.getElementById('mor-type').value) +
          '&status=' + encodeURIComponent(document.getElementById('mor-stat').value);
        var r = await apiFetch('/morosidad' + q);
        items = r.items || [];
        drawRows(items);
      }
      document.getElementById('mor-lvl').addEventListener('change', reloadFiltered);
      document.getElementById('mor-type').addEventListener('change', reloadFiltered);
      document.getElementById('mor-stat').addEventListener('change', reloadFiltered);
      document.getElementById('mor-export').addEventListener('click', function () {
        if (window.RcwImporter && window.RcwImporter.exportMorosidadExcel) window.RcwImporter.exportMorosidadExcel(items);
      });
      var moraBtn = document.getElementById('mor-apply-mora');
      if (moraBtn) {
        moraBtn.addEventListener('click', async function () {
          if (!confirm('¿Aplicar recargo por mora a todas las familias con cuota anual pendiente?')) return;
          try {
            var r = await apiFetch('/cuotas/apply-mora', { method: 'POST' });
            showToast('Mora aplicada a ' + r.applied + ' familia(s).');
            reloadFiltered();
          } catch (err) { showToast(err.message, 'err'); }
        });
      }
    }

    // ==================== TAB 6: REPORTES Y CONSTANCIAS (#8, #11) ====================
    async function renderReportesTab(pane) {
      var rep = await apiFetch('/reportes/rendicion');
      pane.innerHTML =
        '<div class="grid-2">' +
          '<div class="panel"><div class="panel-head"><h3>Constancia de No Adeudo APAFA</h3></div>' +
            '<p style="font-size:0.84rem;color:var(--ink-muted);">Solo disponible para familias al día (con logo verde, marca de agua al 6% y firmas digitales).</p>' +
            '<div class="toolbar" style="margin-bottom:8px;">' +
              '<input type="search" id="rep-soc-search" class="grow" placeholder="Buscar entre las 5,000 familias (DNI, apellido o código)...">' +
              '<button type="button" class="btn btn-sm" id="rep-soc-find">Buscar</button>' +
            '</div>' +
            '<div class="field"><select id="rep-soc-sel"><option value="">Selecciona familia...</option>' +
              cachedSocios.map(function (s) { return '<option value="' + s.id + '">' + esc(s.parent_name) + ' · DNI ' + esc(s.dni) + '</option>'; }).join('') +
            '</select></div>' +
            '<button type="button" class="btn btn-primary" id="rep-const-btn">Generar Constancia PDF</button>' +
          '</div>' +
          '<div class="panel"><div class="panel-head"><h3>Rendición de Cuentas para Asamblea</h3></div>' +
            '<p style="font-size:0.86rem;">Ingresos: <strong class="mono">' + money(rep.totalIngresos) + '</strong> · Egresos: <strong class="mono">' + money(rep.totalEgresos) + '</strong> · Neto: <strong class="mono">' + money(rep.saldoNeto) + '</strong></p>' +
            '<div class="btn-row">' +
              '<button type="button" class="btn btn-primary" id="rep-print-btn">Imprimir Rendición PDF</button>' +
              '<button type="button" class="btn btn-gold" id="rep-xls-btn">Exportar Libro Ingresos/Egresos</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        ((rep.activitiesBalance || []).length
          ? '<div class="panel"><div class="panel-head"><h3>Balance por actividad (Kermesse / Rifa / Bingo)</h3></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Actividad</th><th>Ingresos</th><th>Egresos</th><th>Neto</th></tr></thead><tbody>' +
            rep.activitiesBalance.map(function (a) {
              return '<tr><td><strong>' + esc(a.tag) + '</strong></td><td class="mono">' + money(a.ingresos) + '</td><td class="mono">' + money(a.egresos) + '</td><td class="mono"><strong>' + money(a.neto) + '</strong></td></tr>';
            }).join('') + '</tbody></table></div></div>'
          : '');

      var repTimer = null;
      async function searchRepSocios() {
        var q = document.getElementById('rep-soc-search').value.trim();
        var r = await apiFetch('/socios?q=' + encodeURIComponent(q) + '&limit=25');
        var list = (r && r.socios) || [];
        var sel = document.getElementById('rep-soc-sel');
        sel.innerHTML = list.length
          ? list.map(function (s) { return '<option value="' + s.id + '">' + esc(s.parent_name) + ' · DNI ' + esc(s.dni) + ' (' + esc(s.code) + ')</option>'; }).join('')
          : '<option value="">Sin coincidencias</option>';
      }
      document.getElementById('rep-soc-find').addEventListener('click', searchRepSocios);
      document.getElementById('rep-soc-search').addEventListener('input', function () { clearTimeout(repTimer); repTimer = setTimeout(searchRepSocios, 250); });

      document.getElementById('rep-const-btn').addEventListener('click', async function () {
        var id = document.getElementById('rep-soc-sel').value;
        if (!id) return showToast('Selecciona una familia.', 'err');
        try {
          var d = await apiFetch('/constancia/' + id);
          window.RcwPrint.printNoAdeudo(d);
        } catch (err) { showToast(err.message, 'err'); }
      });
      document.getElementById('rep-print-btn').addEventListener('click', function () {
        if (window.RcwPrint && window.RcwPrint.printRendicionCuentas) window.RcwPrint.printRendicionCuentas(rep, cachedSettings);
      });
      document.getElementById('rep-xls-btn').addEventListener('click', function () {
        if (window.RcwImporter && window.RcwImporter.exportLibroContableExcel) window.RcwImporter.exportLibroContableExcel(rep);
      });
    }

    bootstrap().catch(function (err) {
      main.innerHTML = '<div class="scan-result err">' + esc(err.message) + '</div>';
    });
  }

  window.RcwTesoreria = { render: render };
})();
