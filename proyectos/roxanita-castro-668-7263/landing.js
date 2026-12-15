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

function renderConvocatorias() {
  const list = document.getElementById('convocatorias-list');
  if (!list) return;

  let items = [];
  try {
    const raw = localStorage.getItem('roxanita_apafa_668_7263_v1');
    if (raw) items = JSON.parse(raw);
  } catch (e) {
    items = [];
  }

  if (!Array.isArray(items) || items.length === 0) {
    items = [
      { titulo: 'Asamblea General', fecha: 'Pronto', descripcion: 'Reunión de apoderados y directiva.' },
      { titulo: 'Faena de Mantenimiento', fecha: 'Por definir', descripcion: 'Limpieza y mejoras en instalaciones.' }
    ];
  }

  list.innerHTML = items.map(function (item) {
    return (
      '<article class="convocatoria">' +
      '<h3>' + escapeHtml(item.titulo || 'Sin título') + '</h3>' +
      (item.fecha ? '<time>' + escapeHtml(item.fecha) + '</time>' : '') +
      (item.descripcion ? '<p>' + escapeHtml(item.descripcion) + '</p>' : '') +
      '</article>'
    );
  }).join('');

  safeIcons();
}

function initMobileMenu() {
  const btn = document.querySelector('[data-mobile-menu-btn]') || document.getElementById('mobile-menu-btn');
  const nav = document.querySelector('[data-mobile-menu]') || document.getElementById('mobile-menu');
  if (!btn || !nav) return;

  btn.addEventListener('click', function () {
    const expanded = btn.getAttribute('aria-expanded') === 'true';
    btn.setAttribute('aria-expanded', String(!expanded));
    nav.classList.toggle('open');
    nav.setAttribute('aria-hidden', String(expanded));
  });
}

document.addEventListener('DOMContentLoaded', function () {
  renderConvocatorias();
  initMobileMenu();
  safeIcons();
});
