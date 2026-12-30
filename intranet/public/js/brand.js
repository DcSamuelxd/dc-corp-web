(function () {
  'use strict';

  var SOLMUSIC_LOGO = '/intranet/assets/solmusic-logo.png?v=20261230a';
  var SOLMUSIC_FAVICON = '/intranet/assets/solmusic-favicon.png?v=20261230a';
  var SOLMUSIC_APPLE_ICON = '/intranet/assets/solmusic-icon-180.png?v=20261230a';
  var SOLMUSIC_MANIFEST = '/intranet/manifest-solmusic.json?v=20261230a';
  var ADMIN_SECTOR_KEY = 'dc_admin_sector_view';

  function detectBrand() {
    var role = localStorage.getItem('dc_role');
    var hasToken = Boolean(localStorage.getItem('dc_token'));

    if (hasToken && role) {
      if (role === 'admin') return 'aurea';
      if (role === 'teacher') return 'solmusic';
      return localStorage.getItem('dc_sector') === 'solmusic' ? 'solmusic' : 'aurea';
    }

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

  function applySolMusicHead() {
    document.querySelectorAll('link[rel*="icon"]').forEach(function (el) {
      el.href = SOLMUSIC_FAVICON;
      if (el.type) el.type = 'image/png';
    });
    document.querySelectorAll('link[rel="apple-touch-icon"]').forEach(function (el) {
      el.href = SOLMUSIC_APPLE_ICON;
    });
    var manifest = document.querySelector('link[rel="manifest"]');
    if (manifest) manifest.href = SOLMUSIC_MANIFEST;
    var themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.content = '#080D0A';
    var appleTitle = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    if (appleTitle) appleTitle.content = 'Sol Music';
    var appName = document.querySelector('meta[name="application-name"]');
    if (appName) appName.content = 'Sol Music';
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

    if (role === 'admin' && localStorage.getItem('dc_token')) {
      document.querySelectorAll('span.font-display').forEach(function (el) {
        if (el.textContent.trim() === 'AUREA') el.textContent = 'AUREA / Sol Music';
      });
      return;
    }

    if (brand === 'solmusic') {
      document.title = 'Sol Music Intranet · Patrocinado por AUREA';
      applySolMusicHead();

      document.querySelectorAll('img[alt="AUREA"]').forEach(function (img) {
        img.src = SOLMUSIC_LOGO;
        img.alt = 'Sol Music Intranet';
        img.classList.add('solmusic-wordmark');

        var parent = img.parentElement;
        if (parent) {
          parent.querySelectorAll('span.font-display').forEach(function (sp) {
            if (sp.textContent.trim() === 'AUREA') sp.classList.add('solmusic-hide-dup');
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
          el.textContent = 'ACADEMIA DE MÚSICA · SEDES PORTADA 1 (MANCHAY ALTO) Y HUERTOS DE MANCHAY';
        }
        if (el.textContent.trim() === 'PORTAL ACADÉMICO') {
          el.textContent = 'SOL MUSIC INTRANET';
        }
      });

      if (document.body.classList.contains('page-login')) {
        // Quitar mención a TI y estudio web y mostrar lema oficial
        document.querySelectorAll('p').forEach(function (p) {
          if (p.textContent.indexOf('estudio web') !== -1 || p.textContent.indexOf('TI y') !== -1) {
            p.textContent = '“La música es el arte que refleja nuestros mejores sentidos.” — Formatos Filarmónico, Rock y Andino (Portada 1 - Manchay Alto y Huertos de Manchay).';
          }
        });
        // Botón volver a landing de Sol Music
        var curHost = String(window.location.hostname || '').toLowerCase();
        var homeHref = (curHost.indexOf('academiasolmusic') !== -1 || curHost.indexOf('solmusic.') === 0) ? '/' : '/solmusic/inicio';
        document.querySelectorAll('a[href="/"]').forEach(function (a) {
          if (a.textContent.indexOf('dccorp.lat') !== -1) {
            a.href = homeHref;
            var sp = a.querySelector('span');
            if (sp) sp.textContent = 'Volver a Sol Music';
          }
        });
        // Enlace soporte WhatsApp con marca Sol Music
        document.querySelectorAll('a[href*="wa.me"]').forEach(function (a) {
          a.href = 'https://wa.me/51944149087?text=Hola%20Sol%20Music%2C%20tengo%20problemas%20para%20ingresar%20a%20Sol%20Music%20Intranet.';
        });
        var main = document.querySelector('main');
        if (main) injectPoweredBy(main);
      }

      if (role !== 'admin') {
        document.querySelectorAll('a[href="/intranet/ti"], a[href="/intranet/whatsapp"], a[href="/intranet/maquetas"], a[href="/intranet/hub"]').forEach(function (el) {
          el.classList.add('hidden');
        });
        // Ocultar fila contenedora de accesos DC Corp para que el perfil quede pegado abajo
        document.querySelectorAll('.aurora-sidebar .grid').forEach(function (g) {
          var links = g.querySelectorAll('a');
          if (links.length && Array.prototype.every.call(links, function (l) { return l.classList.contains('hidden'); })) {
            g.classList.add('hidden');
          }
        });
      }

      var sidebar = document.querySelector('.aurora-sidebar');
      if (sidebar) {
        var foot = sidebar.querySelector('.mt-auto') || sidebar.lastElementChild;
        injectPoweredBy(foot || sidebar);
        var sede = localStorage.getItem('dc_sede');
        if ((sede === 'portada' || sede === 'huertos') && !sidebar.querySelector('.solmusic-sede-chip')) {
          var chip = document.createElement('div');
          chip.className = 'solmusic-sede-chip solmusic-intranet-pill';
          chip.style.margin = '0 14px 8px';
          chip.textContent = sede === 'portada' ? 'Sede Portada 1 (Manchay Alto)' : 'Sede Huertos de Manchay';
          sidebar.insertBefore(chip, sidebar.firstChild);
        }
      }
    }
  }

  function getActiveSector() {
    var role = localStorage.getItem('dc_role');
    if (role === 'admin') return localStorage.getItem(ADMIN_SECTOR_KEY) || 'all';
    return localStorage.getItem('dc_sector') || 'aurea';
  }

  function setAdminSector(sector) {
    if (localStorage.getItem('dc_role') !== 'admin') return;
    localStorage.setItem(ADMIN_SECTOR_KEY, sector || 'all');
    window.location.reload();
  }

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
