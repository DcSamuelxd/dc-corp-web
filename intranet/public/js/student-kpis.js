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

  function initStudentKpis() {
    var pctEl = document.getElementById('statPct');
    if (!pctEl) return;
    syncStudentBar();
    if (typeof MutationObserver !== 'undefined') {
      var obs = new MutationObserver(syncStudentBar);
      obs.observe(pctEl, { childList: true, characterData: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initStudentKpis);
  else initStudentKpis();
})();
