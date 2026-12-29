(function () {
  'use strict';

  function esc(v) {
    if (v === null || v === undefined) return '';
    return String(v).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }

  function safeIcons() {
    try { if (typeof lucide !== 'undefined') lucide.createIcons(); } catch {}
  }

  function applyLegalInfo(info) {
    if (!info) return;
    document.querySelectorAll('[data-legal]').forEach(function (el) {
      var key = el.getAttribute('data-legal');
      var val = info[key];
      if (val && String(val).trim()) {
        el.textContent = String(val).trim();
      } else if (key === 'legal_ruc') {
        el.textContent = 'Pendiente de registro por la directiva';
      } else if (key === 'legal_representante') {
        el.textContent = 'Pendiente de designación en Configuración';
      } else if (key === 'legal_email') {
        el.textContent = 'Pendiente de configurar';
      } else if (key === 'legal_telefono') {
        el.textContent = 'Pendiente de configurar';
      }
    });
  }

  function initArcoForm() {
    var form = document.getElementById('arco-form');
    if (!form) return;
    var msgBox = document.getElementById('arco-result');

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.textContent = 'Enviando...';
      try {
        var res = await fetch('/intranet/api/rcw/public/arco', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            full_name: document.getElementById('arco-name').value.trim(),
            dni: document.getElementById('arco-dni').value.trim(),
            phone: document.getElementById('arco-phone').value.trim(),
            email: document.getElementById('arco-email').value.trim(),
            right_type: document.getElementById('arco-type').value,
            details: document.getElementById('arco-details').value.trim()
          })
        });
        var d = await res.json();
        if (!res.ok) throw new Error(d.error || 'No se pudo enviar la solicitud');
        form.reset();
        msgBox.innerHTML = '<div class="scan-result ok"><strong>Solicitud ARCO registrada (N.° ' + esc(d.id) + ').</strong> Secretaría o Soporte DC Corp atenderán tu pedido conforme a la Ley N.° 29733.</div>';
      } catch (err) {
        msgBox.innerHTML = '<div class="scan-result err">' + esc(err.message) + '</div>';
      } finally {
        btn.disabled = false;
        btn.textContent = 'Enviar solicitud ARCO';
      }
    });
  }

  function initReclamacionesForm() {
    var form = document.getElementById('reclamacion-form');
    if (!form) return;
    var receiptBox = document.getElementById('reclamacion-receipt');
    var errBox = document.getElementById('reclamacion-error');

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      errBox.innerHTML = '';
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.textContent = 'Registrando...';

      try {
        var fd = new FormData();
        var tipoChecked = form.querySelector('input[name="tipo"]:checked');
        fd.append('tipo', tipoChecked ? tipoChecked.value : 'Reclamo');
        fd.append('categoria', document.getElementById('rec-cat').value);
        fd.append('full_name', document.getElementById('rec-name').value.trim());
        fd.append('dni', document.getElementById('rec-dni').value.trim());
        fd.append('phone', document.getElementById('rec-phone').value.trim());
        fd.append('email', document.getElementById('rec-email').value.trim());
        fd.append('student_grade', document.getElementById('rec-student').value.trim());
        fd.append('detalle', document.getElementById('rec-detalle').value.trim());
        fd.append('pedido', document.getElementById('rec-pedido').value.trim());
        fd.append('privacy_accepted', document.getElementById('rec-privacy').checked ? 'true' : 'false');
        var fileInp = document.getElementById('rec-file');
        if (fileInp && fileInp.files && fileInp.files[0]) {
          fd.append('attachment', fileInp.files[0]);
        }

        var res = await fetch('/intranet/api/rcw/public/reclamaciones', { method: 'POST', body: fd });
        var d = await res.json();
        if (!res.ok) throw new Error(d.error || 'Error registrando reclamo');

        var r = d.reclamacion;
        form.classList.add('hidden');
        receiptBox.classList.remove('hidden');
        receiptBox.innerHTML =
          '<div class="legal-receipt">' +
            '<h2 style="margin:0 0 6px;color:#14532D;">Comprobante de Registro — Libro de Reclamaciones</h2>' +
            '<p class="mono" style="margin:0 0 12px;font-size:1.1rem;font-weight:700;">' + esc(r.code) + '</p>' +
            '<p style="font-size:0.86rem;"><strong>Fecha:</strong> ' + esc(new Date(r.created_at).toLocaleString('es-PE')) + '</p>' +
            '<p style="font-size:0.86rem;"><strong>Tipo:</strong> ' + esc(r.tipo) + ' · <strong>Categoría:</strong> ' + esc(r.categoria) + '</p>' +
            '<p style="font-size:0.86rem;"><strong>Reclamante:</strong> ' + esc(r.full_name) + ' (DNI ' + esc(r.dni) + ')</p>' +
            (r.student_grade ? '<p style="font-size:0.86rem;"><strong>Estudiante / Grado:</strong> ' + esc(r.student_grade) + '</p>' : '') +
            '<p style="font-size:0.86rem;"><strong>Detalle:</strong> ' + esc(r.detalle) + '</p>' +
            '<p style="font-size:0.86rem;"><strong>Pedido concreto:</strong> ' + esc(r.pedido) + '</p>' +
            '<p style="font-size:0.82rem;color:#475569;margin-top:12px;">Plazo de atención de referencia: <strong>15 días hábiles</strong>. Conserva tu código <span class="mono">' + esc(r.code) + '</span> para seguimiento.</p>' +
            '<div class="btn-row" style="margin-top:14px;">' +
              '<button type="button" class="btn btn-primary" id="btn-print-rec">Imprimir / Guardar PDF</button>' +
              '<a class="btn" href="index.html">Volver al inicio</a>' +
            '</div>' +
          '</div>';
        document.getElementById('btn-print-rec').addEventListener('click', function () { window.print(); });
      } catch (err) {
        errBox.innerHTML = '<div class="scan-result err">' + esc(err.message) + '</div>';
      } finally {
        btn.disabled = false;
        btn.textContent = 'Enviar registro';
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    safeIcons();
    var dateEl = document.getElementById('rec-auto-date');
    if (dateEl) dateEl.textContent = new Date().toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });

    fetch('/intranet/api/rcw/public/legal-info')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(applyLegalInfo)
      .catch(function () {});

    initArcoForm();
    initReclamacionesForm();
  });
})();
