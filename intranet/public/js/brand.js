(function () {
  'use strict';

  var SOLMUSIC_LOGO = '/intranet/assets/solmusic-logo.png?v=20261224a';
  var ADMIN_SECTOR_KEY = 'dc_admin_sector_view';

  function detectBrand() {
    var host = String(window.location.hostname || '').toLowerCase();
    var path = String(window.location.pathname || '').toLowerCase();
    var params = new URLSearchParams(window.location.search || '');
    var qBrand = String(params.get('brand') || '').toLowerCase();

    if (qBrand === 'solmusic') return 'solmusic';
    if (qBrand === 'aurea') return 'aurea';
    if (host.indexOf('academiasolmusic') !== -1 || host.indexOf('solmusic.') === 0) return 'solmusic';
    if (path.indexOf('/solmusic') === 0) return 'solmusic';

    var role = localStorage.getItem('dc_role');
    var sector = localStorage.getItem('dc_sector');
    if (role === 'admin') {
      var view = localStorage.getItem(ADMIN_SECTOR_KEY);
      if (view === 'solmusic') return 'solmusic';
      return 'aurea';
    }
    if (sector === 'solmusic') return 'solmusic';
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
    el.innerHTML = '<span>Patrocinado por <strong>AUREA</strong></span>';
    container.appendChild(el);
  }

  function applyBrand() {
    var brand = detectBrand();
    if (!document.body) return;
    document.body.dataset.brand = brand;

    var sel = document.getElementById('dcSectorSwitcher');
    if (sel && localStorage.getItem('dc_role') === 'admin') {
      sel.value = localStorage.getItem(ADMIN_SECTOR_KEY) || 'all';
    }

    if (brand === 'solmusic') {
      document.title = 'Sol Music — Intranet Académica';
      applyFavicon(SOLMUSIC_LOGO);

      document.querySelectorAll('img[alt="AUREA"]').forEach(function (img) {
        img.src = SOLMUSIC_LOGO;
        img.alt = 'Sol Music';
      });

      document.querySelectorAll('span.font-display, h1.font-display').forEach(function (el) {
        if (el.textContent.trim() === 'AUREA') el.textContent = 'Sol Music';
        if (el.textContent.trim() === 'Intranet AUREA.') el.textContent = 'Academia Sol Music.';
      });

      var sidebar = document.querySelector('.aurora-sidebar');
      if (sidebar) injectPoweredBy(sidebar);

      if (document.body.classList.contains('page-login')) {
        var main = document.querySelector('main');
        if (main) injectPoweredBy(main);
      }

      // Ocultar accesos DC Corp exclusivos para usuarios no-admin de Sol Music
      if (localStorage.getItem('dc_role') !== 'admin') {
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
    applyBrand();
    if (typeof window.refreshAureaKpis === 'function') window.refreshAureaKpis();
    if (typeof window.loadGroups === 'function') window.loadGroups();
    if (typeof window.loadStudents === 'function') window.loadStudents();
    window.location.reload();
  }

  // Adjuntar header X-DC-Sector en peticiones fetch internas de admin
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
