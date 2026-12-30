(function () {
  'use strict';

  var WA_NUMBER = '51944149087';

  var CATALOG = [
    { name: 'Violín', family: 'Cuerdas frotadas', desc: 'Técnica de arco, afinación y repertorio clásico y contemporáneo.' },
    { name: 'Viola', family: 'Cuerdas frotadas', desc: 'Sonoridad media y lectura en clave de Do para ensamble.' },
    { name: 'Violoncello', family: 'Cuerdas frotadas', desc: 'Postura, emisión cálida y acompañamiento orquestal.' },

    { name: 'Guitarra acústica', family: 'Cuerdas pulsadas', desc: 'Acordes, arpegios, ritmo y repertorio solista o grupal.' },
    { name: 'Guitarra eléctrica', family: 'Cuerdas pulsadas', desc: 'Tono, riffs, improvisación y ejecución en banda.' },
    { name: 'Bajo eléctrico', family: 'Cuerdas pulsadas', desc: 'Base rítmico-armónica, groove y acople con batería.' },
    { name: 'Ukelele', family: 'Cuerdas pulsadas', desc: 'Iniciación ágil en acordes y acompañamiento musical.' },
    { name: 'Charango', family: 'Cuerdas pulsadas', desc: 'Rasgueos y repertorio andino tradicional y moderno.' },

    { name: 'Trompeta', family: 'Vientos metal', desc: 'Embocadura firme, ataque limpio y lectura en banda.' },
    { name: 'Eufonio', family: 'Vientos metal', desc: 'Sonido redondo y contramelodía en ensambles sinfónicos.' },
    { name: 'Trombón', family: 'Vientos metal', desc: 'Dominio de vara, afinación y potencia controlada.' },

    { name: 'Flauta dulce', family: 'Vientos madera', desc: 'Lectura musical básica, digitación y ensamble escolar.' },
    { name: 'Flauta traversa', family: 'Vientos madera', desc: 'Respiración, embocadura y agilidad melódica.' },
    { name: 'Quena', family: 'Vientos madera', desc: 'Sonido andino expresivo, respiración, digitación tradicional y repertorio folklórico.' },
    { name: 'Zampoña', family: 'Vientos madera', desc: 'Técnica de soplo andino y ejecución en dúo o conjunto.' },
    { name: 'Melódica', family: 'Vientos madera', desc: 'Coordinación de teclado y soplo ideal para formación inicial.' },
    { name: 'Saxofón alto', family: 'Vientos madera', desc: 'Proyección sonora, fraseo y repertorio moderno y clásico.' },
    { name: 'Saxofón tenor', family: 'Vientos madera', desc: 'Cuerpo armónico, timbre profundo y ensamble.' },
    { name: 'Saxofón soprano', family: 'Vientos madera', desc: 'Control de afinación en registro agudo y línea melódica.' },
    { name: 'Clarinete', family: 'Vientos madera', desc: 'Articulación, ligadura y amplio registro expresivo.' },

    { name: 'Batería', family: 'Percusión y ritmo', desc: 'Coordinación de extremidades, tempo y estilos modernos.' },
    { name: 'Congas', family: 'Percusión y ritmo', desc: 'Golpes fundamentales y patrones de percusión latina.' },
    { name: 'Bongós', family: 'Percusión y ritmo', desc: 'Articulación de dedos y acompañamiento rítmico.' },
    { name: 'Timbal', family: 'Percusión y ritmo', desc: 'Cáscara, repiques y dirección rítmica en conjunto.' },
    { name: 'Cajón', family: 'Percusión y ritmo', desc: 'Ritmos peruanos y fusión con técnica precisa.' },
    { name: 'Percusión aditiva', family: 'Percusión y ritmo', desc: 'Güiro, pandereta, shaker, campana y accesorios de ensamble.' },

    { name: 'Piano', family: 'Piano', desc: 'Independencia de manos, armonía, lectura e interpretación.' },
    {
      name: 'Canto',
      family: 'Canto',
      isFreeBenefit: true,
      desc: 'Beneficio extra gratuito como extensión de cualquier especialidad instrumental. Técnica vocal, respiración, afinación y expresión escénica abierta para todo alumno matriculado.',
      schedule: 'Beneficio extra gratuito · Verano: Viernes 6:30 p. m.',
      scheduleFixed: true
    }
  ];

  var currentFamily = 'Todas';
  var currentQuery = '';

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }

  function renderCatalog() {
    var grid = document.getElementById('sm-catalog-grid');
    if (!grid) return;

    var q = currentQuery.trim().toLowerCase();
    var filtered = CATALOG.filter(function (item) {
      var matchFamily = currentFamily === 'Todas' || item.family === currentFamily;
      var matchQuery = !q ||
        item.name.toLowerCase().indexOf(q) !== -1 ||
        item.desc.toLowerCase().indexOf(q) !== -1 ||
        item.family.toLowerCase().indexOf(q) !== -1;
      return matchFamily && matchQuery;
    });

    var countEl = document.getElementById('sm-catalog-count');
    if (countEl) countEl.textContent = filtered.length + ' de ' + CATALOG.length + ' especialidades';

    if (!filtered.length) {
      grid.innerHTML = '<div class="sm-empty">No se encontraron especialidades para tu búsqueda. Prueba con otro instrumento o limpia el filtro.</div>';
      return;
    }

    grid.innerHTML = filtered.map(function (item) {
      var msgText = item.isFreeBenefit
        ? 'Hola Sol Music, quisiera informes sobre las clases de ' + item.name + ' (beneficio extra gratuito, extensión de cualquier especialidad; verano: viernes 6:30 p. m.).'
        : 'Hola Sol Music, quisiera consultar horarios y disponibilidad para clases de ' + item.name + '.';
      var msg = encodeURIComponent(msgText);
      var familyLabel = item.isFreeBenefit ? 'Canto · Beneficio extra gratuito' : item.family;
      var scheduleHtml = item.scheduleFixed
        ? '<p class="sm-inst-schedule sm-inst-schedule--fixed">' + esc(item.schedule) + '</p>'
        : '<p class="sm-inst-schedule">Horario a consultar directamente con la academia</p>';
      var ctaLabel = item.isFreeBenefit ? 'Confirmar asistencia' : 'Consultar al 944 149 087';
      return (
        '<article class="sm-inst-card' + (item.isFreeBenefit ? ' sm-inst-card--featured' : '') + '">' +
          '<span class="sm-inst-family">' + esc(familyLabel) + '</span>' +
          '<h3>' + esc(item.name) + '</h3>' +
          '<p>' + esc(item.desc) + '</p>' +
          scheduleHtml +
          '<a class="sm-inst-cta" href="https://wa.me/' + WA_NUMBER + '?text=' + msg + '" target="_blank" rel="noopener noreferrer">' +
            '<span>' + ctaLabel + '</span>' +
            '<span aria-hidden="true">→</span>' +
          '</a>' +
        '</article>'
      );
    }).join('');
  }

  function initHeaderAndMenu() {
    var header = document.getElementById('sm-header');
    if (header) {
      window.addEventListener('scroll', function () {
        if (window.scrollY > 12) header.classList.add('scrolled');
        else header.classList.remove('scrolled');
      }, { passive: true });
    }

    var menuBtn = document.getElementById('sm-menu-btn');
    var mobileNav = document.getElementById('sm-mobile-nav');
    if (menuBtn && mobileNav) {
      menuBtn.addEventListener('click', function () {
        var open = mobileNav.classList.toggle('open');
        menuBtn.setAttribute('aria-expanded', String(open));
      });
      mobileNav.querySelectorAll('a').forEach(function (a) {
        a.addEventListener('click', function () {
          mobileNav.classList.remove('open');
          menuBtn.setAttribute('aria-expanded', 'false');
        });
      });
    }

    var backTop = document.getElementById('sm-back-top');
    if (backTop) {
      backTop.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
      window.addEventListener('scroll', function () {
        if (window.scrollY > 520) backTop.classList.add('visible');
        else backTop.classList.remove('visible');
      }, { passive: true });
    }
  }

  function showSmToast(msg) {
    var toast = document.getElementById('sm-toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.remove('hidden');
    clearTimeout(showSmToast._t);
    showSmToast._t = setTimeout(function () { toast.classList.add('hidden'); }, 2800);
  }

  function initShareButton() {
    var btn = document.getElementById('sm-share-btn');
    if (!btn) return;
    btn.addEventListener('click', function () {
      var shareData = {
        title: 'Academia de Música Sol Music',
        text: '«La música es el arte que refleja nuestros mejores sentidos.» 27 especialidades en Portada 1 (Manchay Alto) y Huertos de Manchay.',
        url: window.location.origin + '/'
      };
      if (navigator.share) {
        navigator.share(shareData).catch(function () {});
        return;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(shareData.url)
          .then(function () { showSmToast('Enlace de Sol Music copiado al portapapeles'); })
          .catch(function () { showSmToast('Copia este enlace: ' + shareData.url); });
      } else {
        showSmToast('Comparte: ' + shareData.url);
      }
    });
  }

  function initGallery() {
    var grid = document.getElementById('sm-gallery-grid');
    var filtersEl = document.getElementById('sm-gallery-filters');
    if (!grid || !filtersEl) return;

    var allPhotos = [];
    var visiblePhotos = [];
    var activeSection = 'Todas';
    var lbIndex = 0;

    var fallbackPhoto = {
      id: 0,
      section: 'Filarmónico',
      title: 'Filarmónica de la Academia de Música Sol Music',
      url: '/intranet/assets/gallery/sm-filarmonico-01.jpg?v=20261230a'
    };

    var lb = document.getElementById('sm-lightbox');
    var lbImg = document.getElementById('sm-lb-img');
    var lbCap = document.getElementById('sm-lb-caption');

    function openLb(idx) {
      if (!visiblePhotos.length || !lb || !lbImg) return;
      lbIndex = (idx + visiblePhotos.length) % visiblePhotos.length;
      var p = visiblePhotos[lbIndex];
      lbImg.src = p.url;
      lbImg.alt = p.title || p.section || 'Sol Music';
      if (lbCap) lbCap.textContent = p.title ? (p.section + ' · ' + p.title) : p.section;
      lb.classList.remove('hidden');
      document.body.style.overflow = 'hidden';
    }

    function closeLb() {
      if (!lb) return;
      lb.classList.add('hidden');
      document.body.style.overflow = '';
    }

    function renderGallery() {
      var sectionSet = {};
      allPhotos.forEach(function (p) { sectionSet[p.section || 'Filarmónico'] = true; });
      var sections = ['Todas'].concat(Object.keys(sectionSet));

      if (sections.length <= 2 && sections[1] === 'Filarmónico') {
        filtersEl.innerHTML = '';
      } else {
        filtersEl.innerHTML = sections.map(function (sec) {
          return '<button type="button" class="sm-filter' + (sec === activeSection ? ' active' : '') + '" data-sm-gal="' + esc(sec) + '">' + esc(sec) + '</button>';
        }).join('');

        filtersEl.querySelectorAll('[data-sm-gal]').forEach(function (b) {
          b.addEventListener('click', function () {
            activeSection = b.getAttribute('data-sm-gal') || 'Todas';
            renderGallery();
          });
        });
      }

      visiblePhotos = activeSection === 'Todas'
        ? allPhotos.slice()
        : allPhotos.filter(function (p) { return (p.section || 'Filarmónico') === activeSection; });

      // Pure full-bleed photography: no captions or pills over/under thumbnails
      grid.innerHTML = visiblePhotos.map(function (p, i) {
        return (
          '<button type="button" class="sm-gallery-tile" data-lb-idx="' + i + '" aria-label="Ampliar fotografía: ' + esc(p.title || p.section || 'Sol Music') + '">' +
            '<img src="' + esc(p.url) + '" alt="' + esc(p.title || p.section || 'Sol Music') + '" loading="lazy">' +
          '</button>'
        );
      }).join('');

      grid.querySelectorAll('[data-lb-idx]').forEach(function (tile) {
        tile.addEventListener('click', function () {
          openLb(Number(tile.getAttribute('data-lb-idx') || 0));
        });
      });
    }

    var closeBtn = document.getElementById('sm-lb-close');
    var prevBtn = document.getElementById('sm-lb-prev');
    var nextBtn = document.getElementById('sm-lb-next');
    if (closeBtn) closeBtn.addEventListener('click', closeLb);
    if (prevBtn) prevBtn.addEventListener('click', function () { openLb(lbIndex - 1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { openLb(lbIndex + 1); });
    if (lb) lb.addEventListener('click', function (e) { if (e.target === lb) closeLb(); });
    document.addEventListener('keydown', function (e) {
      if (!lb || lb.classList.contains('hidden')) return;
      if (e.key === 'Escape') closeLb();
      else if (e.key === 'ArrowLeft') openLb(lbIndex - 1);
      else if (e.key === 'ArrowRight') openLb(lbIndex + 1);
    });

    fetch('/intranet/api/public/solmusic/gallery')
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        var list = data && Array.isArray(data.photos) ? data.photos : [];
        allPhotos = list.length ? list : [fallbackPhoto];
        renderGallery();
      })
      .catch(function () {
        allPhotos = [fallbackPhoto];
        renderGallery();
      });
  }

  function init() {
    document.querySelectorAll('[data-sm-family]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.querySelectorAll('[data-sm-family]').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        currentFamily = btn.getAttribute('data-sm-family') || 'Todas';
        renderCatalog();
      });
    });

    var search = document.getElementById('sm-search');
    if (search) {
      search.addEventListener('input', function () {
        currentQuery = search.value;
        renderCatalog();
      });
    }

    var instSel = document.getElementById('sm-f-inst');
    if (instSel) {
      instSel.innerHTML = CATALOG.map(function (c) {
        return '<option value="' + esc(c.name) + '">' + esc(c.name) + ' (' + esc(c.family) + ')</option>';
      }).join('');
    }

    var leadForm = document.getElementById('sm-lead-form');
    if (leadForm) {
      leadForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var name = document.getElementById('sm-f-name').value.trim();
        var inst = document.getElementById('sm-f-inst').value;
        var fmt = document.getElementById('sm-f-format').value;
        var sede = document.getElementById('sm-f-sede').value;
        var msg = 'Hola Sol Music, soy ' + name + '. Quisiera agendar una clase informativa de ' + inst + ' (Formato: ' + fmt + ', Sede: ' + sede + ').';
        window.open('https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(msg), '_blank', 'noopener');
      });
    }

    renderCatalog();
    initHeaderAndMenu();
    initShareButton();
    initGallery();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
