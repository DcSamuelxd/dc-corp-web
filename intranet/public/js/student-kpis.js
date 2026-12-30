(function () {
  'use strict';

  function syncStudentBar() {
    var pctEl = document.getElementById('statPct');
    var barEl = document.getElementById('studentAttBar');
    if (!pctEl || !barEl) return;
    var num = parseInt(String(pctEl.textContent || '0').replace(/[^0-9]/g, ''), 10);
    if (isNaN(num)) num = 0;
    num = Math.max(0, Math.min(100, num));
    barEl.style.width = num + '%';
  }

  function computeStreak(attendances) {
    if (!Array.isArray(attendances) || !attendances.length) return 0;
    var regular = attendances
      .filter(function (a) {
        return !a.session_type || a.session_type === 'Regular' || a.session_type === 'Recuperacion';
      })
      .slice()
      .sort(function (a, b) {
        return String(b.date || '').localeCompare(String(a.date || ''));
      });

    var streak = 0;
    for (var i = 0; i < regular.length; i++) {
      var st = String(regular[i].status || '').toLowerCase();
      if (st === 'presente' || st === 'tardanza' || st === 'p' || st === 't') {
        streak++;
      } else if (st === 'falta' || st === 'f') {
        break;
      }
    }
    return streak;
  }

  function sedeLabel(sede) {
    var s = String(sede || '').toLowerCase();
    if (s === 'portada') return 'Sede Portada 1 (Manchay Alto)';
    if (s === 'huertos') return 'Sede Huertos de Manchay';
    return '';
  }

  function renderStudentHighlights(detail) {
    var stu = (detail && detail.student) || {};
    var atts = (detail && detail.attendances) || [];

    // Item 16: Racha de asistencia
    var streakBadge = document.getElementById('studentStreakBadge');
    if (streakBadge) {
      var streak = computeStreak(atts);
      if (streak >= 1) {
        streakBadge.textContent = '';
        streakBadge.innerHTML = '<i class="fa-solid fa-fire text-amber-500 mr-1"></i>Racha: ' + streak + (streak === 1 ? ' clase' : ' clases');
        streakBadge.classList.remove('hidden');
      } else {
        streakBadge.classList.add('hidden');
      }
    }

    // Item 17: Tarjeta destacada de próxima clase / horario y sede
    var nextCard = document.getElementById('studentNextClassCard');
    var nextText = document.getElementById('studentNextClassText');
    if (nextCard && nextText) {
      var schedule = stu.group_schedule || stu.schedule || '';
      var sede = sedeLabel(stu.sede || localStorage.getItem('dc_sede'));
      var groupName = stu.group_name || '';
      if (schedule || sede) {
        var parts = [];
        if (schedule) parts.push(schedule);
        if (sede) parts.push(sede);
        else if (groupName) parts.push(groupName);
        nextText.textContent = parts.join(' · ');
        nextCard.classList.remove('hidden');
      } else {
        nextCard.classList.add('hidden');
      }
    }
  }

  function initStudentKpis() {
    var pctEl = document.getElementById('statPct');
    if (pctEl) {
      syncStudentBar();
      if (typeof MutationObserver !== 'undefined') {
        var obs = new MutationObserver(syncStudentBar);
        obs.observe(pctEl, { childList: true, characterData: true, subtree: true });
      }
    }

    window.addEventListener('dc:student-dashboard-loaded', function (ev) {
      syncStudentBar();
      renderStudentHighlights(ev.detail || {});
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initStudentKpis);
  else initStudentKpis();
})();
