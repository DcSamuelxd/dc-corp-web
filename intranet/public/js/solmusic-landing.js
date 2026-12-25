(function () {
  'use strict';

  var WA_NUMBER = '51944149087';
  var WA_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.79 14.02c-.24.68-1.41 1.3-1.94 1.38-.5.08-1.13.11-1.83-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.94-4.38-.14-.2-1.18-1.57-1.18-3s.75-2.13 1.02-2.42c.27-.29.59-.36.79-.36h.56c.18 0 .42-.07.66.5.24.58.82 2 .89 2.14.07.14.12.31.02.5-.1.19-.15.31-.29.48-.14.17-.3.37-.43.5-.14.14-.29.3-.12.59.17.29.75 1.24 1.61 2 1.11.99 2.04 1.3 2.33 1.44.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.38-.24.64-.14.26.1 1.67.79 1.96.93.29.14.48.22.55.34.07.12.07.69-.17 1.37z"/></svg>';

  var FAM_CLASS = {
    'Cuerdas': 'fam-cuerdas',
    'Vientos Madera y Andinos': 'fam-madera',
    'Vientos Metal': 'fam-metal',
    'Piano y Canto': 'fam-piano',
    'Percusión y Ritmo': 'fam-percusion'
  };

  var CATALOG = [
    { name: 'Violín', family: 'Cuerdas', desc: 'Técnica de arco, afinación y repertorio clásico y contemporáneo.' },
    { name: 'Viola', family: 'Cuerdas', desc: 'Sonoridad media y lectura en clave de Do para ensamble.' },
    { name: 'Violoncello', family: 'Cuerdas', desc: 'Postura, emisión cálida y acompañamiento orquestal.' },
    { name: 'Guitarra', family: 'Cuerdas', desc: 'Acordes, arpegios, ritmo y repertorio solista o grupal.' },
    { name: 'Guitarra eléctrica', family: 'Cuerdas', desc: 'Tono, riffs, improvisación y ejecución en banda.' },
    { name: 'Bajo eléctrico', family: 'Cuerdas', desc: 'Base rítmico-armónica, groove y acople con batería.' },
    { name: 'Ukelele', family: 'Cuerdas', desc: 'Iniciación ágil en acordes y acompañamiento musical.' },
    { name: 'Charango', family: 'Cuerdas', desc: 'Rasgueos y repertorio andino tradicional y moderno.' },

    { name: 'Flauta traversa', family: 'Vientos Madera y Andinos', desc: 'Respiración, embocadura y agilidad melódica.' },
    { name: 'Melódica', family: 'Vientos Madera y Andinos', desc: 'Coordinación de teclado y soplo ideal para formación inicial.' },
    { name: 'Flauta dulce', family: 'Vientos Madera y Andinos', desc: 'Lectura musical básica, digitación y ensamble escolar.' },
    { name: 'Zampoña', family: 'Vientos Madera y Andinos', desc: 'Técnica de soplo andino y ejecución en dúo o conjunto.' },
    { name: 'Saxofón alto', family: 'Vientos Madera y Andinos', desc: 'Proyección sonora, fraseo y repertorio moderno y clásico.' },
    { name: 'Saxofón tenor', family: 'Vientos Madera y Andinos', desc: 'Cuerpo armónico, timbre profundo y ensamble.' },
    { name: 'Saxofón soprano', family: 'Vientos Madera y Andinos', desc: 'Control de afinación en registro agudo y línea melódica.' },
    { name: 'Clarinete', family: 'Vientos Madera y Andinos', desc: 'Articulación, ligadura y amplio registro expresivo.' },

    { name: 'Trompeta', family: 'Vientos Metal', desc: 'Embocadura firme, ataque limpio y lectura en banda.' },
    { name: 'Eufonio', family: 'Vientos Metal', desc: 'Sonido redondo y contramelodía en ensambles sinfónicos.' },
    { name: 'Trombón', family: 'Vientos Metal', desc: 'Dominio de vara, afinación y potencia controlada.' },

    { name: 'Piano', family: 'Piano y Canto', desc: 'Independencia de manos, armonía, lectura e interpretación.' },
    { name: 'Canto', family: 'Piano y Canto', desc: 'Técnica vocal, respiración, afinación y expresión escénica.' },

    { name: 'Batería', family: 'Percusión y Ritmo', desc: 'Coordinación de extremidades, tempo y estilos modernos.' },
    { name: 'Congas', family: 'Percusión y Ritmo', desc: 'Golpes fundamentales y patrones de percusión latina.' },
    { name: 'Bongós', family: 'Percusión y Ritmo', desc: 'Articulación de dedos y acompañamiento rítmico.' },
    { name: 'Timbal', family: 'Percusión y Ritmo', desc: 'Cáscara, repiques y dirección rítmica en conjunto.' },
    { name: 'Cajón', family: 'Percusión y Ritmo', desc: 'Ritmos peruanos y fusión con técnica precisa.' },
    { name: 'Percusión aditiva', family: 'Percusión y Ritmo', desc: 'Güiro, pandereta, shaker, campana y accesorios de ensamble.' }
  ];

  var currentFamily = 'Todas';
  var currentQuery = '';

  function esc(v) {
    return String(v || '').replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }

  function renderCatalog() {
    var grid = document.getElementById('sm-catalog-grid');
    if (!grid) return;

    var q = currentQuery.trim().toLowerCase();
    var filtered = CATALOG.filter(function (item) {
      var matchFamily = currentFamily === 'Todas' || item.family === currentFamily;
      var matchQuery = !q || item.name.toLowerCase().indexOf(q) !== -1 || item.desc.toLowerCase().indexOf(q) !== -1 || item.family.toLowerCase().indexOf(q) !== -1;
      return matchFamily && matchQuery;
    });

    var countEl = document.getElementById('sm-catalog-count');
    if (countEl) countEl.textContent = filtered.length + ' de ' + CATALOG.length + ' especialidades';

    if (!filtered.length) {
      grid.innerHTML = '<div class="sm-empty">No se encontraron especialidades para tu búsqueda.</div>';
      return;
    }

    grid.innerHTML = filtered.map(function (item, idx) {
      var msg = encodeURIComponent('Hola Sol Music, quisiera informes sobre clases de ' + item.name + '.');
      var cls = FAM_CLASS[item.family] || 'fam-cuerdas';
      return (
        '<article class="sm-inst-card stagger" style="--i:' + Math.min(idx, 12) + '">' +
          '<span class="sm-card-tag ' + cls + '">' + esc(item.family) + '</span>' +
          '<h3>' + esc(item.name) + '</h3>' +
          '<p>' + esc(item.desc) + '</p>' +
          '<a class="sm-inst-cta" href="https://wa.me/' + WA_NUMBER + '?text=' + msg + '" target="_blank" rel="noopener noreferrer">' +
            '<span class="sm-inst-cta-left">' + WA_ICON + '<span>Consultar por WhatsApp</span></span>' +
            '<span aria-hidden="true">→</span>' +
          '</a>' +
        '</article>'
      );
    }).join('');
  }

  function animateCount(el) {
    var target = Number(el.getAttribute('data-count') || 0);
    var suffix = el.getAttribute('data-suffix') || '';
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) { el.textContent = target + suffix; return; }
    var start = performance.now();
    var duration = 850;
    function step(now) {
      var p = Math.min(1, (now - start) / duration);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased) + suffix;
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function initObservers() {
    var reveals = document.querySelectorAll('.reveal');
    if ('IntersectionObserver' in window) {
      var obs = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12 });
      reveals.forEach(function (el) { obs.observe(el); });

      var stats = document.querySelector('.sm-stats');
      if (stats) {
        var statsObs = new IntersectionObserver(function (entries) {
          if (entries[0].isIntersecting) {
            stats.querySelectorAll('[data-count]').forEach(animateCount);
            statsObs.disconnect();
          }
        }, { threshold: 0.25 });
        statsObs.observe(stats);
      }
    } else {
      reveals.forEach(function (el) { el.classList.add('is-visible'); });
    }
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

    renderCatalog();
    initObservers();
    initHeaderAndMenu();

    // Poblar selector del mini-formulario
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

    // Volver arriba + ScrollSpy
    var backTop = document.getElementById('sm-back-top');
    if (backTop) {
      backTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
      window.addEventListener('scroll', function () {
        if (window.scrollY > 520) backTop.classList.add('visible');
        else backTop.classList.remove('visible');
      }, { passive: true });
    }

    initShareButton();
    initGallery();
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
        text: '“La música es el arte que refleja nuestros mejores sentidos.” 27 especialidades en Portada I y Huertos.',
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
      url: '/intranet/assets/solmusic-filarmonica.jpg?v=20261225a'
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

      filtersEl.innerHTML = sections.map(function (sec) {
        return '<button type="button" class="sm-pill' + (sec === activeSection ? ' active' : '') + '" data-sm-gal="' + esc(sec) + '">' + esc(sec) + '</button>';
      }).join('');

      filtersEl.querySelectorAll('[data-sm-gal]').forEach(function (b) {
        b.addEventListener('click', function () {
          activeSection = b.getAttribute('data-sm-gal') || 'Todas';
          renderGallery();
        });
      });

      visiblePhotos = activeSection === 'Todas'
        ? allPhotos.slice()
        : allPhotos.filter(function (p) { return (p.section || 'Filarmónico') === activeSection; });

      grid.innerHTML = visiblePhotos.map(function (p, i) {
        return (
          '<button type="button" class="sm-gallery-tile" data-lb-idx="' + i + '" aria-label="' + esc(p.title || p.section) + '">' +
            '<img src="' + esc(p.url) + '" alt="' + esc(p.title || p.section) + '" loading="lazy">' +
            '<span class="sm-gallery-badge">' + esc(p.section || 'Sol Music') + '</span>' +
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

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
