(function () {
  'use strict';

  var barChart = null;
  var donutChart = null;
  var selectedDate = '';

  function getLocalToday() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function getHeaders() {
    var t = localStorage.getItem('dc_token');
    return t ? { Authorization: 'Bearer ' + t } : {};
  }

  function safeJson(url) {
    return fetch(url, { headers: getHeaders() })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function animateCount(el, target, suffix) {
    if (!el) return;
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) { el.textContent = target + (suffix || ''); return; }
    var start = performance.now();
    var duration = 650;
    function step(now) {
      var p = Math.min(1, (now - start) / duration);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased) + (suffix || '');
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function normalizeArray(res, key) {
    if (Array.isArray(res)) return res;
    if (res && Array.isArray(res[key])) return res[key];
    return [];
  }

  function isSolMusicStudent(s) {
    return s && (s.sector === 'solmusic' || String(s.category || '').toLowerCase() === 'sol music');
  }

  function loadAndRender() {
    var container = document.getElementById('aureaExecutiveKpis');
    if (!container) return;

    if (!selectedDate) selectedDate = getLocalToday();
    var role = localStorage.getItem('dc_role');
    var isAdmin = role === 'admin';

    Promise.all([
      safeJson('/intranet/api/admin/groups'),
      safeJson('/intranet/api/admin/students'),
      safeJson('/intranet/api/admin/daily-summary?date=' + encodeURIComponent(selectedDate)),
      safeJson('/intranet/api/admin/materials'),
      isAdmin ? safeJson('/intranet/api/admin/teachers') : Promise.resolve(null),
      safeJson('/intranet/api/admin/absence-alerts')
    ]).then(function (results) {
      var groups = normalizeArray(results[0], 'groups');
      var students = normalizeArray(results[1], 'students');
      var daily = results[2] || {};
      var materials = normalizeArray(results[3], 'materials');
      var teachers = normalizeArray(results[4], 'teachers');
      var alertsData = results[5] || {};
      var absenceAlerts = Array.isArray(alertsData.alerts) ? alertsData.alerts : [];

      var solStudents = students.filter(isSolMusicStudent);
      var partStudents = students.filter(function (s) { return !isSolMusicStudent(s); });
      var solGroups = groups.filter(function (g) { return g.sector === 'solmusic' || String(g.category || '').toLowerCase() === 'sol music'; });

      var records = Array.isArray(daily.records) ? daily.records : [];
      var presente = 0, tardanza = 0, justificado = 0, falta = 0;
      var regularCount = 0, reforzamientoCount = 0, recuperacionCount = 0;

      records.forEach(function (r) {
        var st = String(r.status || '').toLowerCase();
        if (st === 'presente' || st === 'p') presente++;
        else if (st === 'tardanza' || st === 't') tardanza++;
        else if (st === 'justificado' || st === 'j') justificado++;
        else if (st === 'falta' || st === 'f') falta++;

        var type = String(r.session_type || 'Regular').toLowerCase();
        if (type.indexOf('reforz') !== -1) reforzamientoCount++;
        else if (type.indexOf('recup') !== -1) recuperacionCount++;
        else regularCount++;
      });

      var totalMarks = presente + tardanza + justificado + falta;
      var pctAsist = totalMarks > 0 ? Math.round(((presente + tardanza) / totalMarks) * 100) : 0;
      var pctLabel = totalMarks > 0 ? (pctAsist + '%') : '—';
      var pctSub = totalMarks > 0 ? ('Asistencia (' + selectedDate + ')') : ('Sin marcas el ' + selectedDate);

      var groupCounts = {};
      groups.forEach(function (g) { groupCounts[g.name || ('Grupo ' + g.id)] = 0; });
      students.forEach(function (s) {
        var gName = s.group_name || s.groupName;
        if (gName && groupCounts[gName] !== undefined) groupCounts[gName]++;
        else {
          var found = groups.find(function (g) { return g.id === s.group_id; });
          if (found) groupCounts[found.name] = (groupCounts[found.name] || 0) + 1;
        }
      });

      var topLabels = Object.keys(groupCounts).slice(0, 6);
      var topValues = topLabels.map(function (k) { return groupCounts[k]; });

      var kpiCardsHtml = isAdmin
        ? '<div class="aurea-kpi-card aurea-stagger" style="--stagger-i:0"><div class="aurea-kpi-top"><span class="aurea-kpi-icon amber"><i class="fa-solid fa-music"></i></span><span class="aurea-kpi-trend">' + solGroups.length + ' aulas</span></div><strong class="aurea-kpi-val" data-kval="' + solStudents.length + '">0</strong><span class="aurea-kpi-sub">Alumnado Sol Music</span></div>' +
          '<div class="aurea-kpi-card aurea-stagger" style="--stagger-i:1"><div class="aurea-kpi-top"><span class="aurea-kpi-icon"><i class="fa-solid fa-user-graduate"></i></span><span class="aurea-kpi-trend">AUREA</span></div><strong class="aurea-kpi-val" data-kval="' + partStudents.length + '">0</strong><span class="aurea-kpi-sub">Alumnado Particulares</span></div>' +
          '<div class="aurea-kpi-card aurea-stagger" style="--stagger-i:2"><div class="aurea-kpi-top"><span class="aurea-kpi-icon emerald"><i class="fa-solid fa-calendar-check"></i></span><span class="aurea-kpi-trend">' + totalMarks + ' marcas</span></div><strong class="aurea-kpi-val" ' + (totalMarks > 0 ? 'data-kval="' + pctAsist + '" data-ksuf="%"' : '') + '>' + pctLabel + '</strong><span class="aurea-kpi-sub">' + esc(pctSub) + '</span><div class="aurea-kpi-bar emerald"><span data-kbar="' + pctAsist + '%"></span></div></div>' +
          '<div class="aurea-kpi-card aurea-stagger" style="--stagger-i:3"><div class="aurea-kpi-top"><span class="aurea-kpi-icon sky"><i class="fa-solid fa-bolt"></i></span><span class="aurea-kpi-trend">Recup: ' + recuperacionCount + '</span></div><strong class="aurea-kpi-val" data-kval="' + reforzamientoCount + '">0</strong><span class="aurea-kpi-sub">Reforzamientos del día</span></div>' +
          '<div class="aurea-kpi-card aurea-stagger" style="--stagger-i:4"><div class="aurea-kpi-top"><span class="aurea-kpi-icon red"><i class="fa-solid fa-triangle-exclamation"></i></span><span class="aurea-kpi-trend">Alerta</span></div><strong class="aurea-kpi-val" data-kval="' + (tardanza + falta) + '">0</strong><span class="aurea-kpi-sub">Tardanzas y faltas</span></div>' +
          '<div class="aurea-kpi-card aurea-stagger" style="--stagger-i:5"><div class="aurea-kpi-top"><span class="aurea-kpi-icon"><i class="fa-solid fa-chalkboard-user"></i></span><span class="aurea-kpi-trend">' + materials.length + ' mat.</span></div><strong class="aurea-kpi-val" data-kval="' + teachers.length + '">0</strong><span class="aurea-kpi-sub">Docentes activos</span></div>'
        : '<div class="aurea-kpi-card aurea-stagger" style="--stagger-i:0"><div class="aurea-kpi-top"><span class="aurea-kpi-icon amber"><i class="fa-solid fa-music"></i></span><span class="aurea-kpi-trend">' + solGroups.length + ' aulas</span></div><strong class="aurea-kpi-val" data-kval="' + solStudents.length + '">0</strong><span class="aurea-kpi-sub">Alumnado Sol Music</span></div>' +
          '<div class="aurea-kpi-card aurea-stagger" style="--stagger-i:1"><div class="aurea-kpi-top"><span class="aurea-kpi-icon emerald"><i class="fa-solid fa-calendar-check"></i></span><span class="aurea-kpi-trend">' + totalMarks + ' marcas</span></div><strong class="aurea-kpi-val" ' + (totalMarks > 0 ? 'data-kval="' + pctAsist + '" data-ksuf="%"' : '') + '>' + pctLabel + '</strong><span class="aurea-kpi-sub">' + esc(pctSub) + '</span><div class="aurea-kpi-bar emerald"><span data-kbar="' + pctAsist + '%"></span></div></div>' +
          '<div class="aurea-kpi-card aurea-stagger" style="--stagger-i:2"><div class="aurea-kpi-top"><span class="aurea-kpi-icon sky"><i class="fa-solid fa-bolt"></i></span><span class="aurea-kpi-trend">Recup: ' + recuperacionCount + '</span></div><strong class="aurea-kpi-val" data-kval="' + reforzamientoCount + '">0</strong><span class="aurea-kpi-sub">Reforzamientos del día</span></div>' +
          '<div class="aurea-kpi-card aurea-stagger" style="--stagger-i:3"><div class="aurea-kpi-top"><span class="aurea-kpi-icon amber"><i class="fa-solid fa-clock"></i></span><span class="aurea-kpi-trend">Hoy</span></div><strong class="aurea-kpi-val" data-kval="' + (tardanza + justificado) + '">0</strong><span class="aurea-kpi-sub">Tardanzas y justificados</span></div>' +
          '<div class="aurea-kpi-card aurea-stagger" style="--stagger-i:4"><div class="aurea-kpi-top"><span class="aurea-kpi-icon red"><i class="fa-solid fa-triangle-exclamation"></i></span><span class="aurea-kpi-trend">Alerta</span></div><strong class="aurea-kpi-val" data-kval="' + falta + '">0</strong><span class="aurea-kpi-sub">Faltas del día</span></div>' +
          '<div class="aurea-kpi-card aurea-stagger" style="--stagger-i:5"><div class="aurea-kpi-top"><span class="aurea-kpi-icon"><i class="fa-solid fa-book-open"></i></span><span class="aurea-kpi-trend">Recursos</span></div><strong class="aurea-kpi-val" data-kval="' + materials.length + '">0</strong><span class="aurea-kpi-sub">Materiales publicados</span></div>';

      container.innerHTML =
        '<div class="aurea-kpi-header">' +
          '<div class="aurea-kpi-title">' +
            '<h2>' + (isAdmin ? 'Resumen Ejecutivo AUREA / Sol Music' : 'Resumen Sol Music Intranet') + '</h2>' +
            '<span class="aurea-kpi-badge">EN VIVO</span>' +
          '</div>' +
          '<div class="aurea-kpi-actions">' +
            '<input type="date" id="aureaKpiDate" class="aurea-kpi-btn" value="' + esc(selectedDate) + '" aria-label="Fecha del resumen">' +
            '<button type="button" class="aurea-kpi-btn" id="aureaOpenGallery"><i class="fa-solid fa-images"></i><span>Galería Web</span></button>' +
            '<button type="button" class="aurea-kpi-btn" id="aureaKpiRefresh"><i class="fa-solid fa-rotate-right"></i><span>Actualizar</span></button>' +
            '<button type="button" class="aurea-kpi-btn" id="aureaGoAsistencia"><i class="fa-solid fa-calendar-week"></i><span>Ir a Asistencia</span></button>' +
          '</div>' +
        '</div>' +
        '<div class="aurea-kpi-grid">' + kpiCardsHtml + '</div>' +
        '<div class="aurea-charts-grid">' +
          '<div class="aurea-chart-card aurea-stagger" style="--stagger-i:6">' +
            '<div class="aurea-chart-head"><h3>Alumnado por Subgrupo</h3><p>Distribución en los principales grupos activos</p></div>' +
            '<div class="aurea-chart-box"><canvas id="aureaBarChart"></canvas></div>' +
          '</div>' +
          '<div class="aurea-chart-card aurea-stagger" style="--stagger-i:7">' +
            '<div class="aurea-chart-head"><h3>Asistencia del Día</h3><p>Regular: ' + regularCount + ' · Reforzamiento: ' + reforzamientoCount + ' · Recuperación: ' + recuperacionCount + '</p></div>' +
            '<div class="aurea-chart-box"><canvas id="aureaDonutChart"></canvas><div class="aurea-donut-center"><strong>' + totalMarks + '</strong><span>Marcas</span></div></div>' +
            '<div class="aurea-legend-grid">' +
              '<div class="aurea-legend-pill"><span class="aurea-legend-left"><span class="aurea-legend-dot" style="background:#059669"></span>Presente</span><strong>' + presente + '</strong></div>' +
              '<div class="aurea-legend-pill"><span class="aurea-legend-left"><span class="aurea-legend-dot" style="background:#D97706"></span>Tardanza</span><strong>' + tardanza + '</strong></div>' +
              '<div class="aurea-legend-pill"><span class="aurea-legend-left"><span class="aurea-legend-dot" style="background:#0284C7"></span>Justificado</span><strong>' + justificado + '</strong></div>' +
              '<div class="aurea-legend-pill"><span class="aurea-legend-left"><span class="aurea-legend-dot" style="background:#DC2626"></span>Falta</span><strong>' + falta + '</strong></div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="aurea-chart-card aurea-stagger" style="--stagger-i:8;margin-top:16px">' +
          '<div class="aurea-chart-head"><h3><i class="fa-solid fa-bell text-rose-500 mr-1.5"></i>Alertas de inasistencias del mes</h3><p>Estudiantes con 2 o más faltas registradas en ' + esc(alertsData.month || 'el mes actual') + '</p></div>' +
          (absenceAlerts.length
            ? '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px;margin-top:10px">' +
              absenceAlerts.map(function (a) {
                var sedeTxt = a.sede === 'portada' ? ' · Portada I' : (a.sede === 'huertos' ? ' · Huertos' : '');
                return '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:12px;background:rgba(220,38,38,0.06);border:1px solid rgba(220,38,38,0.2)">' +
                  '<div style="min-width:0"><strong style="display:block;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(a.full_name) + '</strong><span style="font-size:11px;opacity:.75">' + esc(a.group_name) + esc(sedeTxt) + '</span></div>' +
                  '<span style="flex-shrink:0;padding:3px 8px;border-radius:999px;background:#DC2626;color:#fff;font-size:10px;font-weight:700">' + a.falta_count + ' faltas</span>' +
                '</div>';
              }).join('') +
              '</div>'
            : '<p style="font-size:12px;opacity:.72;padding:10px 0 2px">Sin alertas de faltas reiteradas este mes.</p>') +
        '</div>';

      container.querySelectorAll('[data-kval]').forEach(function (el) {
        animateCount(el, Number(el.getAttribute('data-kval') || 0), el.getAttribute('data-ksuf') || '');
      });
      requestAnimationFrame(function () {
        container.querySelectorAll('[data-kbar]').forEach(function (bar) {
          bar.style.width = bar.getAttribute('data-kbar');
        });
      });

      document.getElementById('aureaKpiDate').addEventListener('change', function () {
        selectedDate = this.value || getLocalToday();
        loadAndRender();
      });
      var galBtn = document.getElementById('aureaOpenGallery');
      if (galBtn) galBtn.addEventListener('click', function () {
        if (typeof openSolMusicGalleryModal === 'function') openSolMusicGalleryModal();
      });
      document.getElementById('aureaKpiRefresh').addEventListener('click', loadAndRender);
      document.getElementById('aureaGoAsistencia').addEventListener('click', function () {
        if (typeof switchTab === 'function') switchTab('asistencia');
      });

      if (typeof Chart !== 'undefined') {
        if (barChart) barChart.destroy();
        if (donutChart) donutChart.destroy();
        var isDark = document.body.classList.contains('theme-dark');
        var tickColor = isDark ? '#94A3B8' : '#475569';
        var gridColor = isDark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(15, 23, 42, 0.07)';
        var emptyDonut = isDark ? 'rgba(148, 163, 184, 0.18)' : '#E2E8F0';
        var shortLabels = topLabels.map(function (l) { return l.length > 24 ? l.slice(0, 22) + '…' : l; });

        var barCanvas = document.getElementById('aureaBarChart');
        var donutCanvas = document.getElementById('aureaDonutChart');
        if (barCanvas) {
          barChart = new Chart(barCanvas, {
            type: 'bar',
            data: {
              labels: shortLabels.length ? shortLabels.map(esc) : ['Sin subgrupos'],
              datasets: [{ data: topValues.length ? topValues : [0], backgroundColor: isDark ? '#38BDF8' : (isAdmin ? '#0066FF' : '#B45309'), borderRadius: 6, maxBarThickness: 22 }]
            },
            options: {
              indexAxis: 'y',
              responsive: true,
              maintainAspectRatio: false,
              animation: { duration: 850, easing: 'easeOutQuart' },
              plugins: {
                legend: { display: false },
                tooltip: {
                  callbacks: {
                    title: function (items) { return topLabels[items[0] ? items[0].dataIndex : 0] || 'Subgrupo'; }
                  }
                }
              },
              scales: {
                x: { beginAtZero: true, ticks: { color: tickColor }, grid: { color: gridColor } },
                y: { ticks: { color: tickColor, font: { size: 11 } }, grid: { display: false } }
              }
            }
          });
        }
        if (donutCanvas) {
          var donutData = totalMarks > 0 ? [presente, tardanza, justificado, falta] : [1, 0, 0, 0];
          donutChart = new Chart(donutCanvas, {
            type: 'doughnut',
            data: {
              labels: ['Presente', 'Tardanza', 'Justificado', 'Falta'],
              datasets: [{ data: donutData, backgroundColor: totalMarks > 0 ? ['#059669', '#D97706', '#0284C7', '#DC2626'] : [emptyDonut, emptyDonut, emptyDonut, emptyDonut], borderWidth: 0 }]
            },
            options: {
              responsive: true,
              maintainAspectRatio: false,
              cutout: '76%',
              animation: { duration: 850, easing: 'easeOutQuart' },
              plugins: { legend: { display: false } }
            }
          });
        }
      }
    });
  }

  var lastDark = document.body.classList.contains('theme-dark');
  if (typeof MutationObserver !== 'undefined') {
    new MutationObserver(function () {
      var curDark = document.body.classList.contains('theme-dark');
      if (curDark !== lastDark) { lastDark = curDark; loadAndRender(); }
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  window.refreshAureaKpis = loadAndRender;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', loadAndRender);
  else loadAndRender();
})();
