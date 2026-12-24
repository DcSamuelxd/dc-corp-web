(function () {
  'use strict';

  var SOLMUSIC_LOGO = '/intranet/assets/solmusic-logo.png?v=20261224b';
  var ADMIN_SECTOR_KEY = 'dc_admin_sector_view';

  function detectBrand() {
    var role = localStorage.getItem('dc_role');
    var hasToken = Boolean(localStorage.getItem('dc_token'));

    // Regla estricta con sesión iniciada
    if (hasToken && role) {
      if (role === 'admin') return 'aurea';
      if (role === 'teacher') return 'solmusic';
      return localStorage.getItem('dc_sector') === 'solmusic' ? 'solmusic' : 'aurea';
    }

    // Pantalla de login (sin sesión)
    var host = String(window.location.hostname || '').toLowerCase();
    var path = String(window.location.pathname || '').toLowerCase();
    var params = new URLSearchParams(window.location.search || '');
    var qBrand = String(params.get('brand') || '').toLowerCase();

    if (qBrand === 'solmusic') return 'solmusic';
    if (qBrand === 'aurea') return 'aurea';
    if (host.indexOf('academiasolmusic') !== -1 || host.indexOf('solmusic.') === 0) return 'solmusic';
    if (path.indexOf('/solmusic') === 0) return 'solmusic';
    return 'aurea';
  }

  function applyFavicon(href) {
    var link = document.querySelector('link[rel="icon"]');
    if (link) link.href = href;
  }

  function injectPoweredBy(container) {
    if (!container || container.querySelector('.solmusic-powered-by')) return;
    var el = document.createElement('div');
    el.className = 'solmusic-powered-by';
    el.innerHTML = '<span>Patrocinado por <strong>AUREA</strong> · <strong>DC CORP</strong></span>';
    container.appendChild(el);
  }

  function applyBrand() {
    if (!document.body) return;
    var brand = detectBrand();
    var role = localStorage.getItem('dc_role');
    document.body.dataset.brand = brand;

    var sel = document.getElementById('dcSectorSwitcher');
    if (sel && role === 'admin') {
      sel.value = localStorage.getItem(ADMIN_SECTOR_KEY) || 'all';
    }

    // Admin siempre mantiene identidad AUREA / Sol Music
    if (role === 'admin' && localStorage.getItem('dc_token')) {
      document.querySelectorAll('span.font-display').forEach(function (el) {
        if (el.textContent.trim() === 'AUREA') el.textContent = 'AUREA / Sol Music';
      });
      return;
    }

    if (brand === 'solmusic') {
      document.title = 'Sol Music Intranet · Patrocinado por AUREA';
      applyFavicon(SOLMUSIC_LOGO);

      document.querySelectorAll('img[alt="AUREA"]').forEach(function (img) {
        img.src = SOLMUSIC_LOGO;
        img.alt = 'Sol Music Intranet';
        img.classList.add('solmusic-wordmark');

        var parent = img.parentElement;
        if (parent) {
          parent.querySelectorAll('span.font-display').forEach(function (sp) {
            if (sp.textContent.trim() === 'AUREA') {
              sp.classList.add('solmusic-hide-dup');
            }
          });
          if (!document.body.classList.contains('page-login') && !parent.querySelector('.solmusic-intranet-pill')) {
            var pill = document.createElement('span');
            pill.className = 'solmusic-intranet-pill';
            pill.textContent = 'Intranet';
            parent.appendChild(pill);
          }
        }
      });

      document.querySelectorAll('h1.font-display').forEach(function (el) {
        if (el.textContent.trim() === 'Intranet AUREA.') el.textContent = 'Sol Music Intranet';
      });

      document.querySelectorAll('span.font-mono-tech').forEach(function (el) {
        if (el.textContent.indexOf('ACCESO UNIFICADO') !== -1) {
          el.textContent = 'ACADEMIA DE MÚSICA · SEDES PORTADA I Y HUERTOS';
        }
        if (el.textContent.trim() === 'PORTAL ACADÉMICO') {
          el.textContent = 'SOL MUSIC INTRANET';
        }
      });

      var sidebar = document.querySelector('.aurora-sidebar');
      if (sidebar) injectPoweredBy(sidebar);

      if (document.body.classList.contains('page-login')) {
        var main = document.querySelector('main');
        if (main) injectPoweredBy(main);
      }

      // Ocultar accesos exclusivos de DC Corp para usuarios no-admin de Sol Music
      if (role !== 'admin') {
        document.querySelectorAll('a[href="/intranet/ti"], a[href="/intranet/whatsapp"], a[href="/intranet/maquetas"], a[href="/intranet/hub"]').forEach(function (el) {
          el.classList.add('hidden');
        });
      }
    }
  }

  function getActiveSector() {
    var role = localStorage.getItem('dc_role');
    if (role === 'admin') {
      return localStorage.getItem(ADMIN_SECTOR_KEY) || 'all';
    }
    return localStorage.getItem('dc_sector') || 'aurea';
  }

  function setAdminSector(sector) {
    if (localStorage.getItem('dc_role') !== 'admin') return;
    localStorage.setItem(ADMIN_SECTOR_KEY, sector || 'all');
    window.location.reload();
  }

  // Adjuntar header X-DC-Sector en peticiones fetch internas
  if (typeof window.fetch === 'function' && !window.__dcBrandFetchPatched) {
    window.__dcBrandFetchPatched = true;
    var origFetch = window.fetch.bind(window);
    window.fetch = function (input, init) {
      var url = typeof input === 'string' ? input : (input && input.url ? input.url : '');
      if (url.indexOf('/intranet/api/') !== -1) {
        init = init || {};
        var headers = new Headers(init.headers || {});
        var activeSector = getActiveSector();
        if (activeSector) headers.set('X-DC-Sector', activeSector);
        init.headers = headers;
      }
      return origFetch(input, init);
    };
  }

  window.DcBrand = {
    getBrand: detectBrand,
    getActiveSector: getActiveSector,
    setAdminSector: setAdminSector,
    applyBrand: applyBrand
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyBrand);
  else applyBrand();
})();
