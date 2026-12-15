function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/[&<>"']/g, function (m) {
    return {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[m];
  });
}

function safeIcons() {
  try {
    if (typeof lucide !== 'undefined' && typeof lucide.createIcons === 'function') {
      lucide.createIcons();
    }
  } catch (e) {
    console.warn('safeIcons error:', e);
  }
}

function renderConvocatoriasList(items) {
  var list = document.getElementById('convocatorias-list');
  if (!list || !Array.isArray(items) || items.length === 0) return;

  list.innerHTML = items.map(function (item) {
    var titulo = escapeHtml(item.title || item.titulo || 'Comunicado institucional');
    var tipo = escapeHtml(item.type || item.tipo || 'Convocatoria APAFA');
    var estado = escapeHtml(item.status || item.estado || 'Vigente');
    var fecha = escapeHtml(item.event_date || item.fecha || 'Por confirmar en Intranet APAFA');
    var lugar = escapeHtml(item.location || item.lugar || 'Local institucional, Huertos de Manchay');
    var descripcion = escapeHtml(item.description || item.body || item.descripcion || '');

    return (
      '<article class="convocatoria-card">' +
        '<div class="convocatoria-head">' +
          '<span class="convocatoria-tag">' +
            '<i data-lucide="megaphone" aria-hidden="true"></i>' +
            '<span>' + tipo + '</span>' +
          '</span>' +
          '<span class="convocatoria-status status-active">' + estado + '</span>' +
        '</div>' +
        '<h3>' + titulo + '</h3>' +
        (descripcion ? '<p>' + descripcion + '</p>' : '') +
        '<ul class="convocatoria-meta">' +
          '<li><i data-lucide="calendar-days" aria-hidden="true"></i><span>' + fecha + '</span></li>' +
          '<li><i data-lucide="map-pin" aria-hidden="true"></i><span>' + lugar + '</span></li>' +
        '</ul>' +
        '<a class="btn btn-outline btn-sm" href="intranet.html">' +
          '<span>Ver en Intranet APAFA</span>' +
          '<i data-lucide="arrow-up-right" aria-hidden="true"></i>' +
        '</a>' +
      '</article>'
    );
  }).join('');

  safeIcons();
}

function renderConvocatorias() {
  fetch('/api/rcw/public/convocatorias')
    .then(function (res) { return res.ok ? res.json() : null; })
    .then(function (data) {
      if (data && Array.isArray(data.events) && data.events.length > 0) {
        renderConvocatoriasList(data.events);
        return;
      }
      throw new Error('empty');
    })
    .catch(function () {
      var items = [];
      try {
        var raw = localStorage.getItem('roxanita_apafa_668_7263_v1');
        if (raw) {
          var parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) items = parsed;
          else if (parsed && Array.isArray(parsed.convocatorias)) items = parsed.convocatorias;
        }
      } catch (e) {
        items = [];
      }
      if (Array.isArray(items) && items.length > 0) {
        renderConvocatoriasList(items);
      }
    });
}

function initMobileMenu() {
  var btn = document.querySelector('[data-mobile-menu-btn]') || document.getElementById('mobile-menu-btn');
  var nav = document.querySelector('[data-mobile-menu]') || document.getElementById('mobile-menu');
  if (!btn || !nav) return;

  btn.addEventListener('click', function () {
    var expanded = btn.getAttribute('aria-expanded') === 'true';
    btn.setAttribute('aria-expanded', String(!expanded));
    nav.classList.toggle('open');
    nav.setAttribute('aria-hidden', String(expanded));
  });

  nav.querySelectorAll('a').forEach(function (link) {
    link.addEventListener('click', function () {
      btn.setAttribute('aria-expanded', 'false');
      nav.classList.remove('open');
      nav.setAttribute('aria-hidden', 'true');
    });
  });
}

document.addEventListener('DOMContentLoaded', function () {
  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
  renderConvocatorias();
  initMobileMenu();
  safeIcons();
});
