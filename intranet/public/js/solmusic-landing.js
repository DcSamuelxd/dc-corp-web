(function () {
  'use strict';

  var WA_NUMBER = '51944149087';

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

    grid.innerHTML = filtered.map(function (item) {
      var msg = encodeURIComponent('Hola Sol Music, quisiera informes sobre clases de ' + item.name + '.');
      return (
        '<article class="sm-inst-card">' +
          '<span class="sm-card-tag">' + esc(item.family) + '</span>' +
          '<h3>' + esc(item.name) + '</h3>' +
          '<p>' + esc(item.desc) + '</p>' +
          '<a class="sm-inst-cta" href="https://wa.me/' + WA_NUMBER + '?text=' + msg + '" target="_blank" rel="noopener noreferrer">' +
            '<span>Consultar por WhatsApp</span>' +
            '<span aria-hidden="true">→</span>' +
          '</a>' +
        '</article>'
      );
    }).join('');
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
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
