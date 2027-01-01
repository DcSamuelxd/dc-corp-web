(function () {
  'use strict';

  var bioSede = 'huertos';
  var bioStatusFilter = 'todas';
  var bioPollTimer = null;
  var bioPollPaused = false;
  var bioInitialized = false;
  var bioLastDevices = [];
  var bioLastArrivals = [];
  var bioLastWaSettings = { enabled: true, cooldown_minutes: 5, freshness_minutes: 15, wa_ready: false };
  var bioLinkingRowId = null;

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }

  function norm(v) {
    return String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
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

  function formatTimeParts(isoOrSql) {
    if (!isoOrSql) return { t12: '—', t24: '' };
    var m = String(isoOrSql).match(/(\d{2}):(\d{2})(?::(\d{2}))?/);
    if (!m) return { t12: String(isoOrSql), t24: '' };
    var h24 = parseInt(m[1], 10);
    var min = m[2];
    var sec = m[3] || '00';
    var suf = h24 >= 12 ? 'p. m.' : 'a. m.';
    var h12 = h24 % 12 || 12;
    return {
      t12: h12 + ':' + min + ' ' + suf,
      t24: m[1] + ':' + min + ':' + sec
    };
  }

  function formatRelativeSeen(iso) {
    if (!iso) return 'sin conexión';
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

  function updateLiveIndicator() {
    var dot = document.getElementById('bioLiveDot');
    var lbl = document.getElementById('bioLiveLabel');
    var btn = document.getElementById('bioPauseBtn');
    if (!dot || !lbl || !btn) return;
    if (bioPollPaused) {
      dot.className = 'w-1.5 h-1.5 rounded-full bg-slate-400';
      lbl.textContent = 'Pausado · Reanudar';
      btn.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-500/10 border border-slate-400/25 text-slate-600 text-[10px] font-bold hover:opacity-85 transition';
    } else {
      dot.className = 'w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse';
      lbl.textContent = 'En vivo · 15s';
      btn.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 text-[10px] font-bold hover:opacity-85 transition';
    }
  }

  function updateWaToggleButton() {
    var btn = document.getElementById('bioWaToggleBtn');
    var lbl = document.getElementById('bioWaToggleLabel');
    if (!btn || !lbl) return;
    if (bioLastWaSettings.enabled) {
      btn.className = 'btn-interactive px-3 py-2 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 text-[11px] font-semibold inline-flex items-center gap-1.5';
      lbl.textContent = bioLastWaSettings.wa_ready ? 'WhatsApp: Activo' : 'WhatsApp: Activo (sin sesión)';
    } else {
      btn.className = 'btn-interactive px-3 py-2 rounded-full bg-slate-500/10 border border-slate-400/25 text-slate-600 text-[11px] font-semibold inline-flex items-center gap-1.5';
      lbl.textContent = 'WhatsApp: Pausado';
    }
  }

  function renderDevices(devices) {
    bioLastDevices = Array.isArray(devices) ? devices : [];
    var box = document.getElementById('bioDevicesBar');
    var kpiOnline = document.getElementById('bioKpiOnline');
    var onlineCount = bioLastDevices.filter(function (d) { return d.online; }).length;
    if (kpiOnline) kpiOnline.textContent = onlineCount + ' / ' + bioLastDevices.length;
    if (!box) return;

    if (!bioLastDevices.length) {
      box.innerHTML = '<span class="text-[11px] text-[#6e6e73]">Sin lectores configurados</span>';
      return;
    }

    box.innerHTML = bioLastDevices.map(function (d) {
      var dotCls = d.online ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400';
      var borderCls = d.online ? 'border-emerald-500/30' : 'border-black/[0.07]';
      var statusTxt = d.online ? 'En línea' : 'Sin señal';
      var statusColor = d.online ? 'text-emerald-700' : 'text-slate-600';
      var exact = d.last_seen_at ? new Date(d.last_seen_at).toLocaleString('es-PE') : 'Nunca reportado';
      return (
        '<div class="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-[#f8fafc] border ' + borderCls + '" title="Último reporte: ' + esc(exact) + '">' +
          '<div class="flex items-center gap-2.5 min-w-0">' +
            '<span class="w-2.5 h-2.5 rounded-full shrink-0 ' + dotCls + '"></span>' +
            '<div class="min-w-0">' +
              '<p class="text-xs font-bold text-[#1d1d1f] truncate">' + esc(d.label || d.serial_number) + '</p>' +
              '<p class="text-[10px] text-[#6e6e73] font-mono truncate">' + esc(formatSede(d.sede)) + ' · ' + esc(d.serial_number) + '</p>' +
            '</div>' +
          '</div>' +
          '<div class="text-right shrink-0">' +
            '<span class="block text-[10px] font-bold ' + statusColor + '">' + statusTxt + '</span>' +
            '<span class="block text-[10px] text-[#6e6e73]">' + esc(formatRelativeSeen(d.last_seen_at)) + '</span>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  function roleOrInstrumentHtml(a) {
    if (!a.linked) return '';
    if (a.user_role === 'admin') {
      return '<span class="inline-flex items-center px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-400 text-[9px] font-bold ml-1.5">Dirección / Admin</span>';
    }
    if (a.user_role === 'teacher') {
      return '<span class="inline-flex items-center px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-400 text-[9px] font-bold ml-1.5">Docente</span>';
    }
    if (a.instrument) {
      return '<span class="block text-[10px] text-[#6e6e73]">' + esc(a.instrument) + '</span>';
    }
    return '';
  }

  function eventBadgeHtml(a) {
    var waIcon = a.wa_notified
      ? ' <i class="fa-brands fa-whatsapp text-emerald-500 ml-1" title="Aviso enviado al WhatsApp del apoderado"></i>'
      : '';
    if (a.event_type === 'exit') {
      return '<span class="inline-flex items-center px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-500 text-[10px] font-bold"><i class="fa-solid fa-right-from-bracket mr-1"></i>Salida</span>' + waIcon;
    }
    if (a.event_type === 'duplicate') {
      return '<span class="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-500/15 text-slate-500 text-[10px] font-semibold">Re-marcación</span>';
    }
    return '<span class="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 text-[10px] font-bold"><i class="fa-solid fa-right-to-bracket mr-1"></i>Ingreso</span>' + waIcon;
  }

  function avatarHtml(a) {
    if (a.avatar_file) {
      return '<img src="/intranet/api/avatars/' + encodeURIComponent(a.avatar_file) + '" class="w-8 h-8 rounded-full object-cover border border-black/10 shrink-0" alt="">';
    }
    var initial = a.linked && a.full_name ? a.full_name.charAt(0).toUpperCase() : '#';
    var cls = a.linked ? 'bg-[#0511F2]/10 text-[#020873]' : 'bg-amber-500/15 text-amber-700';
    return '<div class="w-8 h-8 rounded-full ' + cls + ' flex items-center justify-center text-xs font-bold shrink-0">' + esc(initial) + '</div>';
  }

  function quickLinkControlHtml(a) {
    if (bioLinkingRowId !== a.id) {
      return (
        '<button type="button" onclick="openQuickLinkZk(' + a.id + ')" class="px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 text-[10px] font-bold inline-flex items-center gap-1">' +
          '<i class="fa-solid fa-link"></i>Vincular' +
        '</button>'
      );
    }
    var list = (typeof studentsCache !== 'undefined' && Array.isArray(studentsCache)) ? studentsCache : [];
    var opts = list
      .filter(function (s) { return typeof isMusicStudent !== 'function' || isMusicStudent(s); })
      .map(function (s) {
        return '<option value="' + s.id + '">' + esc(s.full_name) + (s.zk_user_id ? ' (ZK ' + s.zk_user_id + ')' : '') + '</option>';
      }).join('');
    return (
      '<div class="flex items-center gap-1">' +
        '<select id="bioQuickLinkSel-' + a.id + '" class="max-w-[160px] rounded-lg px-2 py-1 text-[10px] border border-black/10 bg-white text-[#1d1d1f]">' +
          '<option value="">Elegir alumno...</option>' + opts +
        '</select>' +
        '<button type="button" onclick="saveQuickLinkZk(' + a.id + ', ' + a.zk_user_id + ')" class="px-2 py-1 rounded-lg bg-[#0511F2] text-white text-[10px] font-bold">OK</button>' +
        '<button type="button" onclick="openQuickLinkZk(null)" class="px-1.5 py-1 rounded-lg text-[#6e6e73] text-[10px]">✕</button>' +
      '</div>'
    );
  }

  function getFilteredArrivals() {
    var q = norm((document.getElementById('bioSearchInput') || {}).value || '');
    return bioLastArrivals.filter(function (a) {
      if (bioStatusFilter === 'linked' && !a.linked) return false;
      if (bioStatusFilter === 'unlinked' && a.linked) return false;
      if (!q) return true;
      var hay = norm((a.full_name || '') + ' ' + (a.student_code || '') + ' ' + String(a.zk_user_id || '') + ' ' + (a.instrument || ''));
      return hay.indexOf(q) !== -1;
    });
  }

  window.renderBiometricArrivals = function () {
    var tbody = document.getElementById('bioArrivalsBody');
    var mobile = document.getElementById('bioArrivalsMobile');
    var noticeEl = document.getElementById('bioUnlinkedNotice');

    var total = bioLastArrivals.length;
    var unlinked = bioLastArrivals.filter(function (a) { return !a.linked; }).length;
    var uniqueSet = {};
    bioLastArrivals.forEach(function (a) { uniqueSet[a.sede + ':' + a.zk_user_id] = true; });

    var elTotal = document.getElementById('bioKpiTotal');
    var elUnique = document.getElementById('bioKpiUnique');
    var elUnlinked = document.getElementById('bioKpiUnlinked');
    if (elTotal) elTotal.textContent = String(total);
    if (elUnique) elUnique.textContent = String(Object.keys(uniqueSet).length);
    if (elUnlinked) elUnlinked.textContent = String(unlinked);

    if (noticeEl) {
      if (unlinked > 0) {
        noticeEl.textContent = unlinked + ' marcación(es) con ID ZKTeco aún sin vincular. Usa el botón "Vincular" en la fila o asigna el ID en Subgrupos y Alumnado.';
        noticeEl.classList.remove('hidden');
      } else {
        noticeEl.classList.add('hidden');
      }
    }

    var filtered = getFilteredArrivals();
    var anyOnline = bioLastDevices.some(function (d) { return d.online; });
    var emptyHtml = total === 0
      ? (
        '<div class="py-10 px-4 text-center space-y-1.5">' +
          '<i class="fa-solid fa-fingerprint text-2xl text-[#6e6e73]/60"></i>' +
          '<p class="text-xs font-bold text-[#1d1d1f]">Sin marcaciones para esta fecha y sede</p>' +
          '<p class="text-[11px] text-[#6e6e73]">' + (anyOnline ? 'El lector está en línea esperando el primer escaneo facial.' : 'Verifica que el puente local zk-bridge esté encendido en la PC de la sede.') + '</p>' +
        '</div>'
      )
      : '<div class="py-8 text-center text-xs text-[#6e6e73]">No hay marcaciones que coincidan con el filtro actual.</div>';

    if (tbody) {
      if (!filtered.length) {
        tbody.innerHTML = '<tr><td colspan="7">' + emptyHtml + '</td></tr>';
      } else {
        tbody.innerHTML = filtered.map(function (a) {
          var t = formatTimeParts(a.punched_at);
          var nameCell = a.linked
            ? '<div class="flex items-center gap-2.5 min-w-0">' + avatarHtml(a) + '<div class="min-w-0"><span class="font-bold text-[#1d1d1f]">' + esc(a.full_name) + '</span>' + roleOrInstrumentHtml(a) + '</div></div>'
            : '<div class="flex items-center gap-2.5">' + avatarHtml(a) + '<span class="text-xs italic text-amber-700 font-medium">ID no vinculado</span></div>';
          var statusCell = a.linked
            ? '<span class="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 text-[10px] font-bold">Vinculado</span>'
            : quickLinkControlHtml(a);

          return (
            '<tr class="hover:bg-[#0511F2]/[0.03] transition">' +
              '<td class="px-4 py-3 whitespace-nowrap"><span class="block font-mono tabular-nums text-xs font-bold text-[#020873]">' + esc(t.t12) + '</span><span class="block font-mono tabular-nums text-[10px] text-[#6e6e73]">' + esc(t.t24) + '</span></td>' +
              '<td class="px-4 py-3 text-xs">' + nameCell + '</td>' +
              '<td class="px-4 py-3 whitespace-nowrap">' + eventBadgeHtml(a) + '</td>' +
              '<td class="px-4 py-3 whitespace-nowrap">' + (a.student_code ? '<span class="font-mono text-[11px] text-[#424245]">' + esc(a.student_code) + '</span>' : '<span class="text-[11px] text-[#6e6e73]">—</span>') + '</td>' +
              '<td class="px-4 py-3 whitespace-nowrap"><button type="button" onclick="copyZkId(' + a.zk_user_id + ')" title="Copiar ID ZKTeco" class="px-2 py-0.5 rounded-md bg-[#0511F2]/10 hover:opacity-80 text-[#020873] font-mono text-[11px] font-bold">' + esc(a.zk_user_id) + '</button></td>' +
              '<td class="px-4 py-3 text-[11px] text-[#424245] whitespace-nowrap">' + esc(formatSede(a.sede)) + '</td>' +
              '<td class="px-4 py-3 whitespace-nowrap">' + statusCell + '</td>' +
            '</tr>'
          );
        }).join('');
      }
    }

    if (mobile) {
      if (!filtered.length) {
        mobile.innerHTML = '<div class="rounded-2xl bg-white/95 border border-black/[0.07]">' + emptyHtml + '</div>';
      } else {
        mobile.innerHTML = filtered.map(function (a) {
          var t = formatTimeParts(a.punched_at);
          return (
            '<div class="rounded-2xl bg-white/95 border border-black/[0.07] p-3.5 space-y-2">' +
              '<div class="flex items-center justify-between gap-2">' +
                '<div class="flex items-center gap-2.5 min-w-0">' + avatarHtml(a) +
                  '<div class="min-w-0">' +
                    '<p class="text-xs font-bold text-[#1d1d1f] truncate">' + (a.linked ? esc(a.full_name) : '<span class="italic text-amber-700">ID no vinculado</span>') + '</p>' +
                    '<p class="text-[10px] text-[#6e6e73] font-mono">ZK ' + esc(a.zk_user_id) + ' · ' + esc(formatSede(a.sede)) + '</p>' +
                  '</div>' +
                '</div>' +
                '<div class="text-right shrink-0">' +
                  '<span class="block font-mono tabular-nums text-xs font-bold text-[#020873]">' + esc(t.t12) + '</span>' +
                  '<span class="block text-[10px] text-[#6e6e73] font-mono">' + esc(t.t24) + '</span>' +
                '</div>' +
              '</div>' +
              '<div class="flex items-center justify-between gap-2 pt-1 border-t border-black/[0.05]">' +
                '<div>' + eventBadgeHtml(a) + '</div>' +
                '<div>' + (a.linked ? '<span class="text-[10px] font-bold text-emerald-700">Vinculado</span>' : quickLinkControlHtml(a)) + '</div>' +
              '</div>' +
            '</div>'
          );
        }).join('');
      }
    }
  };

  window.openQuickLinkZk = function (rowId) {
    bioLinkingRowId = rowId;
    window.renderBiometricArrivals();
  };

  window.saveQuickLinkZk = function (rowId, zkUserId) {
    var sel = document.getElementById('bioQuickLinkSel-' + rowId);
    var studentId = sel ? sel.value : '';
    if (!studentId) {
      notify('Selecciona un alumno primero', 'error');
      return;
    }
    fetch('/intranet/api/solmusic/biometric/students/' + studentId + '/zk-id', {
      method: 'PATCH',
      headers: headers(),
      body: JSON.stringify({ zk_user_id: Number(zkUserId) })
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (!res.ok) {
          notify(res.d.error || 'No se pudo vincular el ID', 'error');
          return;
        }
        bioLinkingRowId = null;
        notify('ID ZKTeco ' + zkUserId + ' vinculado correctamente', 'success');
        if (typeof loadAllData === 'function') loadAllData();
        window.loadBiometricPanel();
      })
      .catch(function () { notify('Error de red al vincular ID', 'error'); });
  };

  window.copyZkId = function (zkId) {
    var txt = String(zkId || '');
    if (!txt) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt)
        .then(function () { notify('ID ZKTeco copiado: ' + txt, 'success'); })
        .catch(function () { notify('ID ZKTeco: ' + txt, 'info'); });
    } else {
      notify('ID ZKTeco: ' + txt, 'info');
    }
  };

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

  window.setBiometricStatusFilter = function (st) {
    bioStatusFilter = ['todas', 'linked', 'unlinked'].indexOf(st) !== -1 ? st : 'todas';
    ['todas', 'linked', 'unlinked'].forEach(function (s) {
      var btn = document.getElementById('bio-st-' + s);
      if (!btn) return;
      btn.className = (s === bioStatusFilter)
        ? 'bio-st-btn px-2.5 py-1 rounded-lg bg-white text-[#1d1d1f] shadow-sm font-bold'
        : 'bio-st-btn px-2.5 py-1 rounded-lg text-[#6e6e73] font-semibold';
    });
    window.renderBiometricArrivals();
  };

  window.setBiometricQuickDate = function (offsetDays) {
    var today = getLimaToday();
    var parts = today.split('-').map(Number);
    var d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + offsetDays));
    var val = d.toISOString().slice(0, 10);
    var inp = document.getElementById('bioDateInput');
    if (inp) inp.value = val;
    window.loadBiometricPanel();
  };

  window.shiftBiometricDate = function (deltaDays) {
    var inp = document.getElementById('bioDateInput');
    var cur = (inp && inp.value) ? inp.value : getLimaToday();
    var parts = cur.split('-').map(Number);
    var d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + deltaDays));
    if (inp) inp.value = d.toISOString().slice(0, 10);
    window.loadBiometricPanel();
  };

  window.toggleBiometricWhatsApp = function () {
    var next = !bioLastWaSettings.enabled;
    fetch('/intranet/api/solmusic/biometric/settings', {
      method: 'PUT',
      headers: headers(),
      body: JSON.stringify({ enabled: next })
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (!res.ok) {
          notify(res.d.error || 'No se pudo actualizar alertas de WhatsApp', 'error');
          return;
        }
        bioLastWaSettings = res.d;
        updateWaToggleButton();
        notify(next ? 'Alertas automáticas de WhatsApp activadas' : 'Alertas automáticas de WhatsApp pausadas', 'success');
      })
      .catch(function () { notify('Error de red al guardar configuración', 'error'); });
  };

  window.exportBiometricCsv = function () {
    var rows = getFilteredArrivals();
    if (!rows.length) {
      notify('No hay marcaciones para exportar en esta vista', 'info');
      return;
    }
    var dateVal = (document.getElementById('bioDateInput') || {}).value || getLimaToday();
    var header = ['Fecha/Hora', 'Persona', 'Rol/Especialidad', 'Evento', 'WhatsApp Enviado', 'Usuario', 'ID ZKTeco', 'Sede', 'Estado'];
    var csvLines = [header.join(',')];
    rows.forEach(function (a) {
      var roleTxt = a.user_role === 'admin' ? 'Direccion/Admin' : (a.user_role === 'teacher' ? 'Docente' : (a.instrument || 'Alumno'));
      var evTxt = a.event_type === 'exit' ? 'Salida' : (a.event_type === 'duplicate' ? 'Re-marcacion' : 'Ingreso');
      var cells = [
        a.punched_at || '',
        a.full_name || 'No vinculado',
        roleTxt,
        evTxt,
        a.wa_notified ? 'Si' : 'No',
        a.student_code || '',
        a.zk_user_id,
        formatSede(a.sede),
        a.linked ? 'Vinculado' : 'Sin vincular'
      ].map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; });
      csvLines.push(cells.join(','));
    });
    var blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = 'asistencia-biometrica-' + bioSede + '-' + dateVal + '.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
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
        if (res[1]) {
          bioLastArrivals = Array.isArray(res[1].arrivals) ? res[1].arrivals : [];
          if (res[1].wa_settings) {
            bioLastWaSettings = res[1].wa_settings;
            updateWaToggleButton();
          }
          window.renderBiometricArrivals();
        }
        if (updatedEl) {
          var now = new Date();
          updatedEl.textContent = '· Actualizado ' + String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0') + ':' + String(now.getSeconds()).padStart(2, '0');
        }
      })
      .catch(function () {
        var tbody = document.getElementById('bioArrivalsBody');
        if (tbody) tbody.innerHTML = '<tr><td colspan="7" class="px-4 py-8 text-center text-xs text-red-600">No se pudieron cargar las llegadas biométricas.</td></tr>';
      });
  };

  window.toggleBiometricPolling = function () {
    bioPollPaused = !bioPollPaused;
    updateLiveIndicator();
    if (bioPollPaused) {
      if (bioPollTimer) { clearInterval(bioPollTimer); bioPollTimer = null; }
    } else {
      window.startBiometricPolling();
    }
  };

  window.startBiometricPolling = function () {
    ensureBioInit();
    updateLiveIndicator();
    window.loadBiometricPanel();
    if (bioPollPaused) return;
    if (bioPollTimer) clearInterval(bioPollTimer);
    bioPollTimer = setInterval(function () {
      if (bioPollPaused || (typeof activeAdminTab !== 'undefined' && activeAdminTab !== 'biometria')) {
        if (bioPollTimer) { clearInterval(bioPollTimer); bioPollTimer = null; }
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
    if (!confirm('¿Asignar automáticamente IDs ZKTeco a los alumnos de Sol Music que aún no tengan uno? (1001+ Huertos, 2001+ Portada 1)')) return;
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
