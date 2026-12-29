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
        '<a class="btn btn-outline btn-sm" href="intranet.html?v=20261229d">' +
          '<span>Ver en Intranet APAFA</span>' +
          '<i data-lucide="arrow-up-right" aria-hidden="true"></i>' +
        '</a>' +
      '</article>'
    );
  }).join('');

  safeIcons();
  observeRevealTargets(list);
}

function renderConvocatorias() {
  fetch('/intranet/api/rcw/public/convocatorias')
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

function initPublicVerifier() {
  var form = document.getElementById('landing-verify-form');
  var out = document.getElementById('landing-verify-out');
  var nextLine = document.getElementById('next-event-line');

  fetch('/intranet/api/rcw/public/convocatorias')
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (nextLine && d && Array.isArray(d.events) && d.events[0]) {
        var ev = d.events[0];
        nextLine.innerHTML = 'Próxima convocatoria: <strong>' + escapeHtml(ev.title) + '</strong> (' + escapeHtml(ev.event_date) + '). Verifica un código <span class="mono">TKT-2026-XXXX</span> o <span class="mono">RCW-26-XXXX</span> sin exponer datos privados.';
      }
    })
    .catch(function () {});

  if (!form || !out) return;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var code = document.getElementById('landing-verify-input').value.trim().toUpperCase();
    if (!code) return;
    out.textContent = 'Verificando...';
    fetch('/intranet/api/rcw/public/verify-constancia/' + encodeURIComponent(code))
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (!res.ok) {
          out.innerHTML = '<div style="padding:12px;border-radius:10px;background:#FEF2F2;border:1px solid #FECACA;color:#991B1B;font-size:0.9rem;font-weight:600;">' + escapeHtml(res.d.error || 'Código no encontrado.') + '</div>';
          return;
        }
        var bg = res.d.valid ? '#F0FDF4' : '#FFFBEB';
        var bd = res.d.valid ? '#16A34A' : '#EAB308';
        var ink = res.d.valid ? '#14532D' : '#713F12';
        out.innerHTML = '<div style="padding:12px;border-radius:10px;background:' + bg + ';border:1px solid ' + bd + ';color:' + ink + ';font-size:0.9rem;"><strong>' + escapeHtml(res.d.code) + '</strong>: ' + escapeHtml(res.d.status) + ' <span style="opacity:0.75;">(' + escapeHtml(res.d.date || '') + ')</span></div>';
      })
      .catch(function () {
        out.innerHTML = '<div style="padding:12px;border-radius:10px;background:#FEF2F2;border:1px solid #FECACA;color:#991B1B;font-size:0.9rem;">No se pudo conectar con el servidor.</div>';
      });
  });
}

var revealObserver = null;

function observeRevealTargets(scope) {
  var root = scope || document;
  var targets = root.querySelectorAll('.info-item, .section-head, .level-card, .convocatoria-card, .cta-band, .verifier-band');
  if (!targets.length) return;
  if (typeof IntersectionObserver === 'undefined') {
    targets.forEach(function (el) { el.classList.add('reveal', 'is-visible'); });
    return;
  }
  if (!revealObserver) {
    revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  }
  targets.forEach(function (el) {
    el.classList.add('reveal');
    revealObserver.observe(el);
  });
}

document.addEventListener('DOMContentLoaded', function () {
  var yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());
  renderConvocatorias();
  initMobileMenu();
  initPublicVerifier();
  observeRevealTargets(document);
  safeIcons();
});
