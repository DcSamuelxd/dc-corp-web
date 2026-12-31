(function () {
  'use strict';

  var bioSede = 'huertos';
  var bioPollTimer = null;
  var bioInitialized = false;

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }

  function getLimaToday() {
    try {
      return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Lima',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(new Date());
    } catch (e) {
      var d = new Date();
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
  }

  function formatSede(s) {
    var v = String(s || '').toLowerCase();
    if (v === 'portada') return 'Portada 1 (Manchay Alto)';
    if (v === 'huertos') return 'Huertos de Manchay';
    return s || '—';
  }

  function formatTime(isoOrSql) {
    if (!isoOrSql) return '—';
    var str = String(isoOrSql);
    var m = str.match(/(\d{2}:\d{2})(:\d{2})?/);
    return m ? m[1] + (m[2] || '') : str;
  }

  function formatRelativeSeen(iso) {
    if (!iso) return 'nunca';
    var ms = Date.now() - Date.parse(iso);
    if (!Number.isFinite(ms) || ms < 0) return 'ahora';
    var sec = Math.floor(ms / 1000);
    if (sec < 60) return 'hace ' + sec + 's';
    var min = Math.floor(sec / 60);
    if (min < 60) return 'hace ' + min + ' min';
    var hr = Math.floor(min / 60);
    if (hr < 24) return 'hace ' + hr + ' h';
    return 'hace ' + Math.floor(hr / 24) + ' d';
  }

  function headers() {
    if (typeof authHeaders === 'function') return authHeaders();
    var t = localStorage.getItem('dc_token');
    return t ? { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' };
  }

  function notify(msg, type) {
    if (typeof showToast === 'function') showToast(msg, type || 'info');
    else alert(msg);
  }

  function ensureBioInit() {
    if (bioInitialized) return;
    bioInitialized = true;
    var dateInput = document.getElementById('bioDateInput');
    if (dateInput && !dateInput.value) dateInput.value = getLimaToday();
  }

  function renderDevices(devices) {
    var box = document.getElementById('bioDevicesBar');
    if (!box) return;
    if (!Array.isArray(devices) || !devices.length) {
      box.innerHTML = '<span class="text-[11px] text-[#6e6e73]">Sin lectores configurados</span>';
      return;
    }
    box.innerHTML = devices.map(function (d) {
      var dotCls = d.online ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400';
      var pillCls = d.online
        ? 'bg-emerald-500/10 text-emerald-700 border-emerald-500/25'
        : 'bg-slate-500/10 text-slate-600 border-slate-400/25';
      var statusTxt = d.online ? 'En línea' : 'Sin señal';
      var seenTxt = d.last_seen_at ? ' · ' + formatRelativeSeen(d.last_seen_at) : '';
      return (
        '<div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border text-[11px] font-semibold ' + pillCls + '" title="Serie: ' + esc(d.serial_number) + '">' +
          '<span class="w-2 h-2 rounded-full ' + dotCls + '"></span>' +
          '<span>' + esc(d.label || d.serial_number) + '</span>' +
          '<span class="font-normal opacity-80">' + statusTxt + esc(seenTxt) + '</span>' +
        '</div>'
      );
    }).join('');
  }

  function renderArrivals(data) {
    var tbody = document.getElementById('bioArrivalsBody');
    var countEl = document.getElementById('bioArrivalsCount');
    var noticeEl = document.getElementById('bioUnlinkedNotice');
    if (!tbody) return;

    var arrivals = (data && Array.isArray(data.arrivals)) ? data.arrivals : [];
    var unlinked = (data && Number(data.unlinked_count)) || 0;

    if (countEl) {
      countEl.textContent = arrivals.length + (arrivals.length === 1 ? ' marcación' : ' marcaciones');
    }
    if (noticeEl) {
      if (unlinked > 0) {
        noticeEl.textContent = unlinked + ' marcación(es) con ID ZKTeco aún sin vincular. Asigna el ID en Subgrupos y Alumnado para asociarlas automáticamente.';
        noticeEl.classList.remove('hidden');
      } else {
        noticeEl.classList.add('hidden');
      }
    }

    if (!arrivals.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="px-4 py-10 text-center text-xs text-[#6e6e73]">No hay marcaciones biométricas registradas para esta fecha y sede.</td></tr>';
      return;
    }

    tbody.innerHTML = arrivals.map(function (a) {
      var nameHtml = a.linked
        ? '<span class="font-bold text-[#1d1d1f]">' + esc(a.full_name) + '</span>' +
          (a.instrument ? '<span class="block text-[10px] text-[#6e6e73]">' + esc(a.instrument) + '</span>' : '')
        : '<span class="text-xs italic text-amber-700">ID no vinculado</span>';
      var codeHtml = a.student_code
        ? '<span class="font-mono text-[11px] text-[#424245]">' + esc(a.student_code) + '</span>'
        : '<span class="text-[11px] text-[#6e6e73]">—</span>';
      var statusBadge = a.linked
        ? '<span class="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 text-[10px] font-bold">Vinculado</span>'
        : '<span class="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 text-[10px] font-bold">Sin vincular</span>';

      return (
        '<tr class="hover:bg-[#0511F2]/[0.03] transition">' +
          '<td class="px-4 py-3 font-mono text-xs font-semibold text-[#020873] whitespace-nowrap">' + esc(formatTime(a.punched_at)) + '</td>' +
          '<td class="px-4 py-3 text-xs">' + nameHtml + '</td>' +
          '<td class="px-4 py-3 whitespace-nowrap">' + codeHtml + '</td>' +
          '<td class="px-4 py-3 whitespace-nowrap"><span class="px-2 py-0.5 rounded-md bg-[#0511F2]/10 text-[#020873] font-mono text-[11px] font-bold">' + esc(a.zk_user_id) + '</span></td>' +
          '<td class="px-4 py-3 text-[11px] text-[#424245] whitespace-nowrap">' + esc(formatSede(a.sede)) + '</td>' +
          '<td class="px-4 py-3 whitespace-nowrap">' + statusBadge + '</td>' +
        '</tr>'
      );
    }).join('');
  }

  window.setBiometricSedeFilter = function (sede) {
    bioSede = ['huertos', 'portada', 'todas'].indexOf(sede) !== -1 ? sede : 'huertos';
    ['huertos', 'portada', 'todas'].forEach(function (s) {
      var btn = document.getElementById('bio-sede-' + s);
      if (!btn) return;
      btn.className = (s === bioSede)
        ? 'bio-sede-btn px-3 py-1.5 rounded-lg bg-white text-[#020873] shadow-sm font-bold'
        : 'bio-sede-btn px-3 py-1.5 rounded-lg text-[#6e6e73] hover:text-[#1d1d1f] font-semibold';
    });
    window.loadBiometricPanel();
  };

  window.loadBiometricPanel = function () {
    ensureBioInit();
    var dateInput = document.getElementById('bioDateInput');
    var dateVal = (dateInput && dateInput.value) ? dateInput.value : getLimaToday();
    var updatedEl = document.getElementById('bioLastUpdated');

    Promise.all([
      fetch('/intranet/api/solmusic/biometric/devices', { headers: headers() }).then(function (r) { return r.ok ? r.json() : null; }),
      fetch('/intranet/api/solmusic/biometric/arrivals?sede=' + encodeURIComponent(bioSede) + '&date=' + encodeURIComponent(dateVal), { headers: headers() }).then(function (r) { return r.ok ? r.json() : null; })
    ])
      .then(function (res) {
        if (res[0]) renderDevices(res[0].devices || []);
        if (res[1]) renderArrivals(res[1]);
        if (updatedEl) {
          var now = new Date();
          updatedEl.textContent = 'Actualizado ' + String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0') + ':' + String(now.getSeconds()).padStart(2, '0');
        }
      })
      .catch(function () {
        var tbody = document.getElementById('bioArrivalsBody');
        if (tbody) tbody.innerHTML = '<tr><td colspan="6" class="px-4 py-8 text-center text-xs text-red-600">No se pudieron cargar las llegadas biométricas.</td></tr>';
      });
  };

  window.startBiometricPolling = function () {
    ensureBioInit();
    window.loadBiometricPanel();
    if (bioPollTimer) clearInterval(bioPollTimer);
    bioPollTimer = setInterval(function () {
      if (typeof activeAdminTab !== 'undefined' && activeAdminTab !== 'biometria') {
        window.stopBiometricPolling();
        return;
      }
      window.loadBiometricPanel();
    }, 15000);
  };

  window.stopBiometricPolling = function () {
    if (bioPollTimer) {
      clearInterval(bioPollTimer);
      bioPollTimer = null;
    }
  };

  window.autoAssignMissingZkIds = function () {
    if (!confirm('¿Asignar automáticamente IDs ZKTeco a los alumnos de Sol Music que aún no tengan uno? (1001+ Huertos, 2001+ Portada I)')) return;
    fetch('/intranet/api/solmusic/biometric/students/auto-assign', {
      method: 'POST',
      headers: headers()
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (!res.ok) {
          notify(res.d.error || 'Error asignando IDs biométricos', 'error');
          return;
        }
        var count = res.d.assigned_count || 0;
        notify(count > 0 ? (count + ' ID(s) biométrico(s) asignado(s)') : 'Todos los alumnos de Sol Music ya tienen ID biométrico', 'success');
        if (typeof loadAllData === 'function') loadAllData();
        window.loadBiometricPanel();
      })
      .catch(function () { notify('Error de red al asignar IDs', 'error'); });
  };

  window.assignSingleStudentZkId = function (studentId, targetInputId) {
    if (!studentId) return;
    fetch('/intranet/api/solmusic/biometric/students/' + studentId + '/zk-id', {
      method: 'PATCH',
      headers: headers(),
      body: JSON.stringify({ auto: true })
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (!res.ok) {
          notify(res.d.error || 'No se pudo asignar el ID ZKTeco', 'error');
          return;
        }
        notify('ID ZKTeco asignado: ' + res.d.zk_user_id, 'success');
        if (targetInputId) {
          var inp = document.getElementById(targetInputId);
          if (inp) inp.value = res.d.zk_user_id;
        }
        if (typeof studentsCache !== 'undefined' && Array.isArray(studentsCache)) {
          var stu = studentsCache.find(function (s) { return Number(s.id) === Number(studentId); });
          if (stu) stu.zk_user_id = res.d.zk_user_id;
        }
        if (typeof renderStudentsViews === 'function') renderStudentsViews();
        var modal = document.getElementById('studentDetailModal');
        if (modal && !modal.classList.contains('hidden') && typeof openStudentDetailModal === 'function') {
          openStudentDetailModal(studentId);
        }
      })
      .catch(function () { notify('Error de red al asignar ID ZKTeco', 'error'); });
  };
})();
