(function () {
  'use strict';

  function esc(v) {
    if (v === null || v === undefined) return '';
    return String(v).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }

  function renderBarcodeInto(el, value, opts) {
    if (!el || !value || typeof JsBarcode === 'undefined') return;
    try {
      JsBarcode(el, String(value), Object.assign({
        format: 'CODE128',
        width: 1.6,
        height: 44,
        displayValue: true,
        fontSize: 11,
        margin: 2
      }, opts || {}));
    } catch {}
  }

  function renderQrInto(el, text, size) {
    if (!el || !text || typeof QRCode === 'undefined') return;
    el.innerHTML = '';
    try {
      new QRCode(el, {
        text: String(text),
        width: size || 84,
        height: size || 84,
        colorDark: '#0F172A',
        colorLight: '#FFFFFF',
        correctLevel: QRCode.CorrectLevel.M
      });
    } catch {}
  }

  function money(n) {
    return 'S/ ' + Number(n || 0).toFixed(2);
  }

  function getVerifyUrl(ticketCode) {
    var origin = window.location.origin || '';
    var path = window.location.pathname || '/proyectos/roxanita-castro-668-7263/intranet.html';
    return origin + path + '?verify_ticket=' + encodeURIComponent(ticketCode);
  }

  function printThermalTicket(ticket, settings, widthMm, isCopy) {
    var box = document.getElementById('printable-card');
    if (!box || !ticket) return;
    var cls = String(widthMm) === '58' ? 'print-thermal-58' : 'print-thermal-80';
    var items = Array.isArray(ticket.items) ? ticket.items : [];
    var hijos = Array.isArray(ticket.hijos) ? ticket.hijos : [];
    var dt = ticket.created_at ? new Date(ticket.created_at).toLocaleString('es-PE') : new Date().toLocaleString('es-PE');
    var stampHtml = '';
    if (ticket.status === 'anulado') {
      stampHtml = '<div class="ticket-stamp">ANULADO</div><p style="text-align:center;font-size:10px;margin:0 0 6px;">Motivo: ' + esc(ticket.void_reason || 'Sin especificar') + '</p>';
    } else if (isCopy || Number(ticket.reprint_count || 0) > 0) {
      stampHtml = '<div class="ticket-stamp">COPIA</div>';
    }

    var hijosStr = hijos.length
      ? hijos.map(function (h) { return esc(h.student_name) + ' (' + esc(h.level) + (h.grade_section ? ' ' + esc(h.grade_section) : '') + ')'; }).join('; ')
      : '';

    var rowsHtml = items.map(function (it) {
      return '<tr><td>' + esc(it.concept || it.type) + '</td><td style="text-align:right;white-space:nowrap;">' + money(it.amount) + '</td></tr>';
    }).join('');

    box.innerHTML =
      '<div class="' + cls + '">' +
        '<div class="ticket-head">' +
          '<img src="assets/logo-rcw-negro.png?v=20261229d" alt="Escudo I.E. Roxanita Castro Witting" style="height:38px;width:auto;margin:0 auto 4px;display:block;object-fit:contain;">' +
          '<h2>Institución Educativa Roxanita Castro Witting</h2>' +
          '<div>APAFA · Código 668-7263 · UGEL 01 – Cono Sur</div>' +
          '<div>Los Huertos de Manchay, Pachacámac, Lima</div>' +
        '</div>' +
        stampHtml +
        '<div><strong>Ticket:</strong> ' + esc(ticket.ticket_code) + '</div>' +
        '<div><strong>Fecha:</strong> ' + esc(dt) + '</div>' +
        '<div><strong>Apoderado:</strong> ' + esc(ticket.parent_name) + '</div>' +
        '<div><strong>DNI:</strong> ' + esc(ticket.dni) + '</div>' +
        (hijosStr ? '<div><strong>Estudiante(s):</strong> ' + hijosStr + '</div>' : '') +
        '<div><strong>Método:</strong> ' + esc(ticket.payment_method || 'Efectivo') + '</div>' +
        (ticket.operation_code ? '<div><strong>N.° Operación:</strong> ' + esc(ticket.operation_code) + '</div>' : '') +
        '<div><strong>Cobrado por:</strong> ' + esc(ticket.created_by || 'tesoreria') + '</div>' +
        '<table class="ticket-table">' +
          rowsHtml +
        '</table>' +
        '<div class="ticket-total"><span>TOTAL</span><span>' + money(ticket.total_amount) + '</span></div>' +
        '<div class="ticket-qr">' +
          '<div id="print-ticket-qr"></div>' +
          '<div>Verificación: ' + esc(ticket.ticket_code) + '</div>' +
          '<div style="font-size:9px;">DC Corp · dccorp.lat</div>' +
        '</div>' +
      '</div>';

    renderQrInto(document.getElementById('print-ticket-qr'), getVerifyUrl(ticket.ticket_code), String(widthMm) === '58' ? 76 : 92);
    setTimeout(function () { window.print(); }, 250);
  }

  function printBatchA4Cards(socios) {
    var box = document.getElementById('printable-card');
    if (!box || !Array.isArray(socios) || !socios.length) return;

    box.innerHTML =
      '<div class="print-a4-sheet">' +
        socios.map(function (s, idx) {
          var code = s.barcode || s.code || ('RCW-26-' + s.id);
          var kids = (s.hijos || []).map(function (h) { return esc(h.student_name); }).join(', ');
          return (
            '<div class="print-card-cell">' +
              '<div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">' +
                '<img src="assets/logo-rcw-color.png?v=20261229d" alt="Escudo I.E. Roxanita Castro Witting" style="height:36px;width:auto;object-fit:contain;flex-shrink:0;">' +
                '<div><h4 style="margin:0;">I.E. Roxanita Castro Witting</h4><div style="font-size:8px;color:#526056;">668-7263 · UGEL 01 – Cono Sur</div></div>' +
              '</div>' +
              '<p><strong>' + esc(s.parent_name) + '</strong> · DNI ' + esc(s.dni) + '</p>' +
              (kids ? '<p style="font-size:9px;color:#334155;">Hijos: ' + kids + '</p>' : '') +
              '<div class="print-card-codes">' +
                '<div id="pcard-qr-' + idx + '"></div>' +
                '<svg id="pcard-bc-' + idx + '"></svg>' +
              '</div>' +
            '</div>'
          );
        }).join('') +
      '</div>';

    socios.forEach(function (s, idx) {
      var code = s.barcode || s.code || ('RCW-26-' + s.id);
      renderQrInto(document.getElementById('pcard-qr-' + idx), code, 58);
      renderBarcodeInto(document.getElementById('pcard-bc-' + idx), code, { width: 1.2, height: 34, fontSize: 9, margin: 1 });
    });

    setTimeout(function () { window.print(); }, 300);
  }

  function printNoAdeudo(data) {
    var box = document.getElementById('printable-card');
    if (!box || !data || !data.socio) return;
    var s = data.socio;
    var st = data.settings || {};
    var hijos = (data.hijos || []).map(function (h) {
      return esc(h.student_name) + ' (' + esc(h.level) + (h.grade_section ? ' ' + esc(h.grade_section) : '') + ')';
    }).join(', ');
    var today = new Date().toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' });
    var sigPres = st.firma_presidente_file ? '<img class="print-sig-img" src="/intranet/api/rcw/uploads/' + encodeURIComponent(st.firma_presidente_file) + '" alt="Firma Presidencia">' : '<div style="height:56px;"></div>';
    var sigTes = st.firma_tesoreria_file ? '<img class="print-sig-img" src="/intranet/api/rcw/uploads/' + encodeURIComponent(st.firma_tesoreria_file) + '" alt="Firma Tesorería">' : '<div style="height:56px;"></div>';

    box.innerHTML =
      '<div class="print-constancia" style="position:relative;">' +
        '<img class="print-watermark" src="assets/logo-rcw-verde.png?v=20261229d" alt="">' +
        '<div class="print-doc-header" style="display:flex;align-items:center;gap:14px;">' +
          '<img src="assets/logo-rcw-verde.png?v=20261229d" alt="Escudo I.E. Roxanita Castro Witting" style="height:64px;width:auto;object-fit:contain;flex-shrink:0;">' +
          '<div>' +
            '<h2 style="margin:0;color:#1E5631;">Institución Educativa Roxanita Castro Witting</h2>' +
            '<div style="font-size:12px;color:#526056;">APAFA · Código Institucional 668-7263 · UGEL 01 – Cono Sur · Los Huertos de Manchay, Pachacámac, Lima</div>' +
          '</div>' +
        '</div>' +
        '<h1 style="text-align:center;font-size:20px;margin:24px 0 18px;color:#1E5631;">CONSTANCIA DE NO ADEUDO APAFA</h1>' +
        '<p style="font-size:13px;line-height:1.75;text-align:justify;">' +
          'La Directiva de la Asociación de Padres de Familia (APAFA) de la <strong>Institución Educativa Roxanita Castro Witting (668-7263)</strong> deja constancia que el(la) apoderado(a) ' +
          '<strong>' + esc(s.parent_name) + '</strong>, identificado(a) con DNI <strong>' + esc(s.dni) + '</strong> (Código familiar <strong>' + esc(s.code) + '</strong>)' +
          (hijos ? ', padre/madre de: <strong>' + hijos + '</strong>' : '') +
          ', <strong>NO MANTIENE DEUDA PENDIENTE</strong> por concepto de cuota anual ni multas por inasistencia a asambleas o faenas a la fecha.' +
        '</p>' +
        '<p style="font-size:12px;margin-top:20px;">Los Huertos de Manchay, Pachacámac, ' + esc(today) + '.</p>' +
        '<div class="print-signatures">' +
          '<div>' + sigPres + '<div class="print-sig-line"><strong>Presidencia APAFA</strong><br>I.E. Roxanita Castro Witting (668-7263)</div></div>' +
          '<div>' + sigTes + '<div class="print-sig-line"><strong>Tesorería APAFA</strong><br>I.E. Roxanita Castro Witting (668-7263)</div></div>' +
        '</div>' +
        '<p style="margin-top:32px;font-size:10px;color:#526056;text-align:center;">Documento generado por la Intranet APAFA · Desarrollado por DC Corp — dccorp.lat</p>' +
      '</div>';

    setTimeout(function () { window.print(); }, 250);
  }

  function printActaAsamblea(data) {
    var box = document.getElementById('printable-card');
    if (!box || !data || !data.event) return;
    var ev = data.event;
    var q = data.quorum || {};
    var st = data.settings || {};
    var sigPres = st.firma_presidente_file ? '<img class="print-sig-img" src="/intranet/api/rcw/uploads/' + encodeURIComponent(st.firma_presidente_file) + '" alt="Firma Presidencia">' : '<div style="height:48px;"></div>';
    var sigTes = st.firma_tesoreria_file ? '<img class="print-sig-img" src="/intranet/api/rcw/uploads/' + encodeURIComponent(st.firma_tesoreria_file) + '" alt="Firma Secretaría">' : '<div style="height:48px;"></div>';

    var rows = (data.records || []).map(function (r, idx) {
      return '<tr>' +
        '<td>' + (idx + 1) + '</td>' +
        '<td>' + esc(r.dni) + '</td>' +
        '<td>' + esc(r.parent_name) + '</td>' +
        '<td>' + esc(r.status.toUpperCase()) + '</td>' +
        '<td>' + esc(r.justification || '') + '</td>' +
      '</tr>';
    }).join('');

    box.innerHTML =
      '<div class="print-acta" style="position:relative;">' +
        '<img class="print-watermark" src="assets/logo-rcw-verde.png?v=20261229d" alt="">' +
        '<div class="print-doc-header" style="display:flex;align-items:center;gap:14px;">' +
          '<img src="assets/logo-rcw-verde.png?v=20261229d" alt="Escudo I.E. Roxanita Castro Witting" style="height:56px;width:auto;object-fit:contain;flex-shrink:0;">' +
          '<div>' +
            '<h2 style="margin:0;color:#1E5631;">Institución Educativa Roxanita Castro Witting (668-7263)</h2>' +
            '<div style="font-size:12px;color:#526056;">ACTA DE CONTROL DE ASISTENCIA Y QUÓRUM · ' + esc(ev.type) + ' · UGEL 01 – Cono Sur</div>' +
          '</div>' +
        '</div>' +
        '<p style="margin:0 0 6px;font-size:13px;"><strong>Evento:</strong> ' + esc(ev.title) + '</p>' +
        '<p style="margin:0 0 12px;font-size:12px;"><strong>Fecha:</strong> ' + esc(ev.event_date) + ' · <strong>Hora:</strong> ' + esc(ev.start_time) + ' · <strong>Lugar:</strong> ' + esc(ev.location) + '</p>' +
        '<div class="print-quorum-grid">' +
          '<div class="print-quorum-box"><div style="font-size:10px;">Habilitados</div><strong>' + (q.habilitados || 0) + '</strong></div>' +
          '<div class="print-quorum-box"><div style="font-size:10px;">Presentes</div><strong>' + (q.presentes || 0) + '</strong></div>' +
          '<div class="print-quorum-box"><div style="font-size:10px;">Tardanzas</div><strong>' + (q.tardanzas || 0) + '</strong></div>' +
          '<div class="print-quorum-box"><div style="font-size:10px;">Faltas</div><strong>' + (q.faltas || 0) + '</strong></div>' +
          '<div class="print-quorum-box"><div style="font-size:10px;">% Asistencia</div><strong>' + (q.pctAsistencia || 0) + '%</strong></div>' +
        '</div>' +
        '<table style="width:100%;border-collapse:collapse;font-size:10.5px;margin-top:10px;">' +
          '<thead><tr style="background:#F1F5F9;">' +
            '<th style="border:1px solid #CBD5E1;padding:4px;text-align:left;">#</th>' +
            '<th style="border:1px solid #CBD5E1;padding:4px;text-align:left;">DNI</th>' +
            '<th style="border:1px solid #CBD5E1;padding:4px;text-align:left;">Apoderado</th>' +
            '<th style="border:1px solid #CBD5E1;padding:4px;text-align:left;">Estado</th>' +
            '<th style="border:1px solid #CBD5E1;padding:4px;text-align:left;">Observación</th>' +
          '</tr></thead>' +
          '<tbody>' + (rows || '<tr><td colspan="5" style="padding:8px;text-align:center;">Sin registros</td></tr>') + '</tbody>' +
        '</table>' +
        '<div class="print-signatures">' +
          '<div>' + sigPres + '<div class="print-sig-line"><strong>Presidencia APAFA</strong></div></div>' +
          '<div>' + sigTes + '<div class="print-sig-line"><strong>Secretaría APAFA</strong></div></div>' +
        '</div>' +
      '</div>';

    setTimeout(function () { window.print(); }, 250);
  }

  function printTestTicket(widthMm) {
    var box = document.getElementById('printable-card');
    if (!box) return;
    var cls = String(widthMm) === '58' ? 'print-thermal-58' : 'print-thermal-80';
    var now = new Date().toLocaleString('es-PE');
    var testCode = 'RCW-TEST-80MM';

    box.innerHTML =
      '<div class="' + cls + '">' +
        '<div class="ticket-head">' +
          '<img src="assets/logo-rcw-negro.png?v=20261229d" alt="Escudo I.E. Roxanita Castro Witting" style="height:38px;width:auto;margin:0 auto 4px;display:block;object-fit:contain;">' +
          '<h2>Institución Educativa Roxanita Castro Witting</h2>' +
          '<div>APAFA · Código 668-7263 · UGEL 01 – Cono Sur</div>' +
        '</div>' +
        '<div class="ticket-stamp">PRUEBA DE EQUIPO — SIN VALOR</div>' +
        '<div><strong>Ancho útil:</strong> ' + (String(widthMm) === '58' ? '54 mm' : '72 mm') + '</div>' +
        '<div><strong>Fecha:</strong> ' + esc(now) + '</div>' +
        '<div><strong>Alineación:</strong> |----------|----------|</div>' +
        '<div><strong>Números:</strong> 0123456789 · S/ 125.00</div>' +
        '<div class="ticket-total"><span>TEST TOTAL</span><span>S/ 0.00</span></div>' +
        '<div class="ticket-qr">' +
          '<div id="print-test-qr"></div>' +
          '<div>Escanea este QR con tu lector USB</div>' +
          '<div>' + esc(testCode) + '</div>' +
        '</div>' +
      '</div>';

    renderQrInto(document.getElementById('print-test-qr'), testCode, String(widthMm) === '58' ? 76 : 92);
    setTimeout(function () { window.print(); }, 250);
  }

  window.RcwPrint = {
    renderBarcodeInto: renderBarcodeInto,
    renderQrInto: renderQrInto,
    printThermalTicket: printThermalTicket,
    printTestTicket: printTestTicket,
    printBatchA4Cards: printBatchA4Cards,
    printNoAdeudo: printNoAdeudo,
    printActaAsamblea: printActaAsamblea
  };
})();
