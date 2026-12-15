(function () {
  'use strict';

  var barChart = null;
  var donutChart = null;
  var collapsed = localStorage.getItem('aurea_kpi_collapsed') === '1';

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
    if (reduced) {
      el.textContent = target + (suffix || '');
      return;
    }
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

  function loadAndRender() {
    var container = document.getElementById('aureaExecutiveKpis');
    if (!container) return;

    var role = localStorage.getItem('dc_role');
    var reqs = [
      safeJson('/intranet/api/admin/groups'),
      safeJson('/intranet/api/admin/students'),
      safeJson('/intranet/api/admin/daily-summary'),
      safeJson('/intranet/api/admin/materials'),
      role === 'admin' ? safeJson('/intranet/api/admin/teachers') : Promise.resolve(null)
    ];

    Promise.all(reqs).then(function (results) {
      var groups = normalizeArray(results[0], 'groups');
      var students = normalizeArray(results[1], 'students');
      var daily = results[2] || {};
      var materials = normalizeArray(results[3], 'materials');
      var teachers = normalizeArray(results[4], 'teachers');

      var summaryRows = Array.isArray(daily.records) ? daily.records : (Array.isArray(daily.rows) ? daily.rows : (Array.isArray(daily) ? daily : []));
      var presente = 0, tardanza = 0, justificado = 0, falta = 0;

      if (daily.counts) {
        presente = Number(daily.counts.presente || daily.counts.P || 0);
        tardanza = Number(daily.counts.tardanza || daily.counts.T || 0);
        justificado = Number(daily.counts.justificado || daily.counts.J || 0);
        falta = Number(daily.counts.falta || daily.counts.F || 0);
      } else {
        summaryRows.forEach(function (r) {
          var st = String(r.status || r.estado || '').toUpperCase();
          if (st === 'P' || st === 'PRESENTE') presente++;
          else if (st === 'T' || st === 'TARDANZA') tardanza++;
          else if (st === 'J' || st === 'JUSTIFICADO') justificado++;
          else if (st === 'F' || st === 'FALTA') falta++;
        });
      }

      var totalMarks = presente + tardanza + justificado + falta;
      var pctAsist = totalMarks > 0 ? Math.round(((presente + tardanza) / totalMarks) * 100) : 0;
      var pctLabel = totalMarks > 0 ? (pctAsist + '%') : '—';
      var pctSub = totalMarks > 0 ? 'Asistencia del día' : 'Sin marcas hoy';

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

      container.innerHTML =
        '<div class="aurea-kpi-header">' +
          '<div class="aurea-kpi-title">' +
            '<h2>Resumen Ejecutivo AUREA</h2>' +
            '<span class="aurea-kpi-badge">EN VIVO</span>' +
          '</div>' +
          '<div class="aurea-kpi-actions">' +
            '<button type="button" class="aurea-kpi-btn" id="aureaKpiRefresh"><i class="fa-solid fa-rotate-right"></i><span>Actualizar</span></button>' +
            '<button type="button" class="aurea-kpi-btn" id="aureaKpiToggle"><i class="fa-solid ' + (collapsed ? 'fa-chevron-down' : 'fa-chevron-up') + '"></i><span>' + (collapsed ? 'Mostrar KPIs' : 'Ocultar KPIs') + '</span></button>' +
          '</div>' +
        '</div>' +
        '<div id="aureaKpiBody" style="' + (collapsed ? 'display:none;' : '') + '">' +
          '<div class="aurea-kpi-grid">' +
            '<div class="aurea-kpi-card aurea-stagger" style="--stagger-i:0"><div class="aurea-kpi-top"><span class="aurea-kpi-icon"><i class="fa-solid fa-user-graduate"></i></span><span class="aurea-kpi-trend">' + groups.length + ' aulas</span></div><strong class="aurea-kpi-val" data-kval="' + students.length + '">0</strong><span class="aurea-kpi-sub">Alumnado activo</span></div>' +
            '<div class="aurea-kpi-card aurea-stagger" style="--stagger-i:1"><div class="aurea-kpi-top"><span class="aurea-kpi-icon emerald"><i class="fa-solid fa-calendar-check"></i></span><span class="aurea-kpi-trend">Hoy</span></div><strong class="aurea-kpi-val" ' + (totalMarks > 0 ? 'data-kval="' + pctAsist + '" data-ksuf="%"' : '') + '>' + pctLabel + '</strong><span class="aurea-kpi-sub">' + pctSub + '</span><div class="aurea-kpi-bar emerald"><span data-kbar="' + pctAsist + '%"></span></div></div>' +
            '<div class="aurea-kpi-card aurea-stagger" style="--stagger-i:2"><div class="aurea-kpi-top"><span class="aurea-kpi-icon amber"><i class="fa-solid fa-clock"></i></span><span class="aurea-kpi-trend">Hoy</span></div><strong class="aurea-kpi-val" data-kval="' + (tardanza + justificado) + '">0</strong><span class="aurea-kpi-sub">Tardanzas y justificados</span></div>' +
            '<div class="aurea-kpi-card aurea-stagger" style="--stagger-i:3"><div class="aurea-kpi-top"><span class="aurea-kpi-icon red"><i class="fa-solid fa-triangle-exclamation"></i></span><span class="aurea-kpi-trend">Alerta</span></div><strong class="aurea-kpi-val" data-kval="' + falta + '">0</strong><span class="aurea-kpi-sub">Faltas registradas hoy</span></div>' +
            '<div class="aurea-kpi-card aurea-stagger" style="--stagger-i:4"><div class="aurea-kpi-top"><span class="aurea-kpi-icon sky"><i class="fa-solid fa-book-open"></i></span><span class="aurea-kpi-trend">Recursos</span></div><strong class="aurea-kpi-val" data-kval="' + materials.length + '">0</strong><span class="aurea-kpi-sub">Materiales publicados</span></div>' +
            '<div class="aurea-kpi-card aurea-stagger" style="--stagger-i:5"><div class="aurea-kpi-top"><span class="aurea-kpi-icon"><i class="fa-solid fa-chalkboard-user"></i></span><span class="aurea-kpi-trend">Staff</span></div><strong class="aurea-kpi-val" data-kval="' + (role === 'admin' ? teachers.length : groups.length) + '">0</strong><span class="aurea-kpi-sub">' + (role === 'admin' ? 'Docentes activos' : 'Subgrupos asignados') + '</span></div>' +
          '</div>' +
          '<div class="aurea-charts-grid" style="margin-top:14px;">' +
            '<div class="aurea-chart-card aurea-stagger" style="--stagger-i:6">' +
              '<div class="aurea-chart-head"><h3>Alumnado por Subgrupo</h3><p>Distribución en los principales grupos activos</p></div>' +
              '<div class="aurea-chart-box"><canvas id="aureaBarChart"></canvas></div>' +
            '</div>' +
            '<div class="aurea-chart-card aurea-stagger" style="--stagger-i:7">' +
              '<div class="aurea-chart-head"><h3>Asistencia de Hoy</h3><p>Resumen consolidado por estado</p></div>' +
              '<div class="aurea-chart-box"><canvas id="aureaDonutChart"></canvas><div class="aurea-donut-center"><strong>' + totalMarks + '</strong><span>Marcas</span></div></div>' +
              '<div class="aurea-legend-grid">' +
                '<div class="aurea-legend-pill"><span class="aurea-legend-left"><span class="aurea-legend-dot" style="background:#059669"></span>Presente</span><strong>' + presente + '</strong></div>' +
                '<div class="aurea-legend-pill"><span class="aurea-legend-left"><span class="aurea-legend-dot" style="background:#D97706"></span>Tardanza</span><strong>' + tardanza + '</strong></div>' +
                '<div class="aurea-legend-pill"><span class="aurea-legend-left"><span class="aurea-legend-dot" style="background:#0284C7"></span>Justificado</span><strong>' + justificado + '</strong></div>' +
                '<div class="aurea-legend-pill"><span class="aurea-legend-left"><span class="aurea-legend-dot" style="background:#DC2626"></span>Falta</span><strong>' + falta + '</strong></div>' +
              '</div>' +
            '</div>' +
          '</div>' +
        '</div>';

      container.querySelectorAll('[data-kval]').forEach(function (el) {
        animateCount(el, Number(el.getAttribute('data-kval') || 0), el.getAttribute('data-ksuf') || '');
      });
      requestAnimationFrame(function () {
        container.querySelectorAll('[data-kbar]').forEach(function (bar) {
          bar.style.width = bar.getAttribute('data-kbar');
        });
      });

      document.getElementById('aureaKpiRefresh').addEventListener('click', loadAndRender);
      document.getElementById('aureaKpiToggle').addEventListener('click', function () {
        collapsed = !collapsed;
        localStorage.setItem('aurea_kpi_collapsed', collapsed ? '1' : '0');
        var body = document.getElementById('aureaKpiBody');
        if (body) body.style.display = collapsed ? 'none' : '';
        this.querySelector('span').textContent = collapsed ? 'Mostrar KPIs' : 'Ocultar KPIs';
      });

      if (typeof Chart !== 'undefined' && !collapsed) {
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
              datasets: [{ data: topValues.length ? topValues : [0], backgroundColor: isDark ? '#38BDF8' : '#0066FF', borderRadius: 6, maxBarThickness: 22 }]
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
                    title: function (items) {
                      var idx = items[0] ? items[0].dataIndex : 0;
                      return topLabels[idx] || 'Subgrupo';
                    }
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
      if (curDark !== lastDark) {
        lastDark = curDark;
        loadAndRender();
      }
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', loadAndRender);
  else loadAndRender();
})();
