(function () {
  'use strict';

  function esc(v) {
    if (v === null || v === undefined) return '';
    return String(v).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }

  function downloadPadronTemplate() {
    if (typeof XLSX === 'undefined') {
      alert('La librería Excel (SheetJS) no está disponible. Verifica conexión a internet.');
      return;
    }
    var rows = [
      {
        dni: '45891234',
        parent_name: 'Carlos García Pérez',
        phone: '987654321',
        student_name: 'Lucía García',
        level: 'Primaria 7263',
        grade_section: '3ro A',
        barcode: ''
      },
      {
        dni: '45891234',
        parent_name: 'Carlos García Pérez',
        phone: '987654321',
        student_name: 'Mateo García',
        level: 'Inicial 668',
        grade_section: '5 años',
        barcode: ''
      }
    ];
    var ws = XLSX.utils.json_to_sheet(rows);
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Padron_APAFA');
    XLSX.writeFile(wb, 'Plantilla_Padron_APAFA_668-7263.xlsx');
  }

  function exportArqueoExcel(arqueo) {
    if (typeof XLSX === 'undefined' || !arqueo) return;
    var summary = [
      { Concepto: 'Rango', Valor: (arqueo.from || '') + ' a ' + (arqueo.to || '') },
      { Concepto: 'Total Cobrado (S/)', Valor: Number(arqueo.totalCobrado || 0).toFixed(2) },
      { Concepto: 'Efectivo (S/)', Valor: Number((arqueo.byMethod && arqueo.byMethod.Efectivo) || 0).toFixed(2) },
      { Concepto: 'Yape (S/)', Valor: Number((arqueo.byMethod && arqueo.byMethod.Yape) || 0).toFixed(2) },
      { Concepto: 'Plin (S/)', Valor: Number((arqueo.byMethod && arqueo.byMethod.Plin) || 0).toFixed(2) },
      { Concepto: 'Transferencia (S/)', Valor: Number((arqueo.byMethod && arqueo.byMethod.Transferencia) || 0).toFixed(2) },
      { Concepto: 'Tickets Emitidos', Valor: arqueo.emitidos || 0 },
      { Concepto: 'Tickets Anulados', Valor: arqueo.anulados || 0 }
    ];
    var detail = (arqueo.tickets || []).map(function (t) {
      return {
        Ticket: t.ticket_code,
        Fecha: t.created_at,
        DNI: t.dni,
        Apoderado: t.parent_name,
        Metodo: t.payment_method,
        Total: Number(t.total_amount || 0).toFixed(2),
        Estado: t.status,
        Motivo_Anulacion: t.void_reason || '',
        Cobrado_Por: t.created_by || ''
      };
    });
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summary), 'Resumen_Arqueo');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(detail), 'Detalle_Tickets');
    XLSX.writeFile(wb, 'Arqueo_Caja_APAFA_' + (arqueo.from || 'hoy') + '.xlsx');
  }

  function exportActaExcel(data) {
    if (typeof XLSX === 'undefined' || !data || !data.event) return;
    var q = data.quorum || {};
    var summary = [
      { Campo: 'Evento', Valor: data.event.title },
      { Campo: 'Tipo', Valor: data.event.type },
      { Campo: 'Fecha', Valor: data.event.event_date },
      { Campo: 'Habilitados', Valor: q.habilitados || 0 },
      { Campo: 'Presentes', Valor: q.presentes || 0 },
      { Campo: 'Tardanzas', Valor: q.tardanzas || 0 },
      { Campo: 'Justificados', Valor: q.justificados || 0 },
      { Campo: 'Faltas', Valor: q.faltas || 0 },
      { Campo: '% Asistencia', Valor: (q.pctAsistencia || 0) + '%' }
    ];
    var rows = (data.records || []).map(function (r) {
      return {
        DNI: r.dni,
        Codigo: r.code,
        Apoderado: r.parent_name,
        Telefono: r.phone || '',
        Estado: r.status,
        Justificacion: r.justification || '',
        Registrado_Por: r.marked_by || ''
      };
    });
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summary), 'Quorum');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Asistencia');
    XLSX.writeFile(wb, 'Acta_' + (data.event.event_date || 'evento') + '.xlsx');
  }

  function normalizeRow(raw) {
    function pick(keys) {
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        if (raw[k] !== undefined && raw[k] !== null && String(raw[k]).trim() !== '') {
          return String(raw[k]).trim();
        }
      }
      return '';
    }
    return {
      dni: pick(['dni', 'DNI', 'DNI_Apoderado', 'dni_apoderado']),
      parent_name: pick(['parent_name', 'apoderado', 'Apoderado', 'APODERADO', 'nombre']),
      phone: pick(['phone', 'telefono', 'Telefono', 'celular', 'Celular']),
      student_name: pick(['student_name', 'estudiante', 'Estudiante', 'alumno', 'Alumno']),
      level: pick(['level', 'nivel', 'Nivel']) || 'Primaria 7263',
      grade_section: pick(['grade_section', 'grado_seccion', 'Grado_Seccion', 'grado', 'seccion']),
      barcode: pick(['barcode', 'sticker', 'Sticker_Opcional', 'codigo_barra'])
    };
  }

  function openBulkImportModal(opts) {
    var openModal = opts.openModal;
    var apiFetch = opts.apiFetch;
    var showToast = opts.showToast;
    var onSuccess = opts.onSuccess;
    var parsedRows = [];

    var bodyHtml =
      '<div class="btn-row" style="margin-bottom:12px;">' +
        '<button type="button" id="imp-dl-tpl" class="btn btn-sm"><i data-lucide="download"></i> Descargar plantilla Excel</button>' +
        '<label class="btn btn-primary btn-sm" style="cursor:pointer;">' +
          '<i data-lucide="upload"></i> Seleccionar .xlsx / .csv' +
          '<input type="file" id="imp-file" accept=".xlsx,.xls,.csv" hidden>' +
        '</label>' +
      '</div>' +
      '<div id="imp-summary" style="font-size:0.8rem;color:var(--ink-muted);margin-bottom:10px;">Sube un archivo Excel o CSV para previsualizar, detectar DNIs duplicados y agrupar hermanos antes de confirmar.</div>' +
      '<div id="imp-preview-wrap" class="table-wrap" style="max-height:300px;overflow-y:auto;"></div>' +
      '<div class="btn-row" style="justify-content:flex-end;margin-top:14px;">' +
        '<button type="button" id="imp-confirm" class="btn btn-primary" disabled>Confirmar importación</button>' +
      '</div>';

    openModal({
      title: 'Importador masivo de padrón (Excel / CSV)',
      subtitle: 'Agrupa automáticamente a hermanos bajo el mismo DNI del apoderado.',
      wide: true,
      bodyHtml: bodyHtml,
      onMount: function (close) {
        if (typeof lucide !== 'undefined') { try { lucide.createIcons(); } catch {} }
        document.getElementById('imp-dl-tpl').addEventListener('click', downloadPadronTemplate);

        function renderPreview() {
          var counts = {};
          parsedRows.forEach(function (r) {
            if (r.dni) counts[r.dni] = (counts[r.dni] || 0) + 1;
          });
          var dupFamilies = Object.keys(counts).filter(function (k) { return counts[k] >= 2; }).length;
          document.getElementById('imp-summary').innerHTML =
            '<strong>' + parsedRows.length + '</strong> fila(s) listas · ' +
            '<strong>' + Object.keys(counts).length + '</strong> apoderado(s) único(s) · ' +
            '<strong>' + dupFamilies + '</strong> familia(s) con hermanos detectados.';

          var wrap = document.getElementById('imp-preview-wrap');
          wrap.innerHTML =
            '<table class="data-table"><thead><tr>' +
              '<th>DNI</th><th>Apoderado</th><th>Teléfono</th><th>Estudiante</th><th>Nivel</th><th>Grado/Sec.</th><th></th>' +
            '</tr></thead><tbody>' +
            parsedRows.map(function (r, idx) {
              var isDup = r.dni && counts[r.dni] >= 2;
              return '<tr>' +
                '<td class="mono">' + esc(r.dni) + (isDup ? ' <span class="badge badge-yellow">Hnos.</span>' : '') + '</td>' +
                '<td><input data-imp-idx="' + idx + '" data-imp-field="parent_name" value="' + esc(r.parent_name) + '" style="width:150px;padding:4px 6px;"></td>' +
                '<td><input data-imp-idx="' + idx + '" data-imp-field="phone" value="' + esc(r.phone) + '" style="width:96px;padding:4px 6px;"></td>' +
                '<td><input data-imp-idx="' + idx + '" data-imp-field="student_name" value="' + esc(r.student_name) + '" style="width:130px;padding:4px 6px;"></td>' +
                '<td>' + esc(r.level) + '</td>' +
                '<td>' + esc(r.grade_section) + '</td>' +
                '<td><button type="button" class="btn btn-sm" data-imp-rm="' + idx + '">✕</button></td>' +
              '</tr>';
            }).join('') +
            '</tbody></table>';

          wrap.querySelectorAll('input[data-imp-idx]').forEach(function (inp) {
            inp.addEventListener('change', function () {
              var i = Number(inp.getAttribute('data-imp-idx'));
              var f = inp.getAttribute('data-imp-field');
              if (parsedRows[i]) parsedRows[i][f] = inp.value.trim();
            });
          });
          wrap.querySelectorAll('button[data-imp-rm]').forEach(function (b) {
            b.addEventListener('click', function () {
              parsedRows.splice(Number(b.getAttribute('data-imp-rm')), 1);
              renderPreview();
            });
          });

          document.getElementById('imp-confirm').disabled = parsedRows.length === 0;
        }

        document.getElementById('imp-file').addEventListener('change', function (e) {
          var file = e.target.files && e.target.files[0];
          if (!file) return;
          if (typeof XLSX === 'undefined') {
            showToast('Librería Excel no disponible', 'err');
            return;
          }
          var reader = new FileReader();
          reader.onload = function (ev) {
            try {
              var wb = XLSX.read(ev.target.result, { type: 'array' });
              var sheet = wb.Sheets[wb.SheetNames[0]];
              var json = XLSX.utils.sheet_to_json(sheet, { defval: '' });
              parsedRows = json.map(normalizeRow).filter(function (r) { return r.dni && r.parent_name; });
              renderPreview();
            } catch {
              showToast('No se pudo leer el archivo Excel/CSV', 'err');
            }
          };
          reader.readAsArrayBuffer(file);
        });

        document.getElementById('imp-confirm').addEventListener('click', async function () {
          var btn = document.getElementById('imp-confirm');
          btn.disabled = true;
          btn.textContent = 'Importando...';
          try {
            var res = await apiFetch('/socios/import', {
              method: 'POST',
              body: JSON.stringify({ rows: parsedRows })
            });
            showToast('Importado: ' + res.created + ' familias nuevas, ' + res.groupedSiblings + ' hermano(s) agrupados.');
            close();
            if (typeof onSuccess === 'function') onSuccess();
          } catch (err) {
            showToast(err.message || 'Error importando padrón', 'err');
            btn.disabled = false;
            btn.textContent = 'Confirmar importación';
          }
        });
      }
    });
  }

  function exportLibroContableExcel(rep) {
    if (typeof XLSX === 'undefined' || !rep) return;
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([
      { Concepto: 'Total Ingresos (S/)', Monto: Number(rep.totalIngresos || 0).toFixed(2) },
      { Concepto: 'Total Egresos (S/)', Monto: Number(rep.totalEgresos || 0).toFixed(2) },
      { Concepto: 'Saldo Neto (S/)', Monto: Number(rep.saldoNeto || 0).toFixed(2) },
      { Concepto: 'Morosidad Total (S/)', Monto: Number(rep.morosidadTotal || 0).toFixed(2) }
    ]), 'Resumen');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rep.incomeByConcept || []), 'Ingresos');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rep.expensesByCategory || []), 'Egresos');
    XLSX.writeFile(wb, 'Libro_Ingresos_Egresos_APAFA.xlsx');
  }

  function exportMorosidadExcel(items) {
    if (typeof XLSX === 'undefined') return;
    var rows = (items || []).map(function (it) {
      return {
        DNI: it.dni, Apoderado: it.parent_name, Telefono: it.phone || '',
        Cuota_Pendiente: Number(it.deuda.cuotaPendiente || 0).toFixed(2),
        Multas_Pendientes: Number(it.deuda.multasPendientes || 0).toFixed(2),
        Total_Pendiente: Number(it.deuda.saldoPendiente || 0).toFixed(2),
        Estado: it.estado,
        Compromiso: it.commitment ? it.commitment.promised_date : ''
      };
    });
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Morosidad');
    XLSX.writeFile(wb, 'Morosidad_APAFA_668-7263.xlsx');
  }

  function exportAbsenteesExcel(data) {
    if (typeof XLSX === 'undefined' || !data) return;
    var rows = (data.absentees || []).map(function (a) {
      return { Codigo: a.code, DNI: a.dni, Apoderado: a.parent_name, Telefono: a.phone || '' };
    });
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Ausentes');
    XLSX.writeFile(wb, 'Ausentes_' + ((data.event && data.event.event_date) || 'evento') + '.xlsx');
  }

  window.RcwImporter = {
    downloadPadronTemplate: downloadPadronTemplate,
    openBulkImportModal: openBulkImportModal,
    exportArqueoExcel: exportArqueoExcel,
    exportActaExcel: exportActaExcel,
    exportLibroContableExcel: exportLibroContableExcel,
    exportMorosidadExcel: exportMorosidadExcel,
    exportAbsenteesExcel: exportAbsenteesExcel
  };
})();
