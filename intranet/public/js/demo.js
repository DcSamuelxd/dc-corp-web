/* Demo interactivo de AUREA — 100% cliente, sin datos reales ni autenticación */
(function () {
  const DEMO_STUDENTS = [
    { id: 1, name: 'Mateo Quispe', code: 'DEMO-01', status: 'P', pc1: 16, pc2: 15, ep: 14, ef: 16 },
    { id: 2, name: 'Valeria Rojas', code: 'DEMO-02', status: 'P', pc1: 18, pc2: 17, ep: 16, ef: 18 },
    { id: 3, name: 'Sofía Paredes', code: 'DEMO-03', status: 'T', pc1: 14, pc2: 15, ep: 13, ef: 15 },
    { id: 4, name: 'Camila Torres', code: 'DEMO-04', status: 'P', pc1: 15, pc2: 14, ep: 15, ef: 16 }
  ];

  const DEMO_FEED = [
    { time: 'Hace 5 min', title: 'Guía Semana 04 publicada', detail: 'Cálculo · Grupo A — PDF descargable disponible.' },
    { time: 'Hace 1 hora', title: 'Asistencia registrada', detail: 'Sesión presencial marcada correctamente en plataforma.' },
    { time: 'Ayer', title: 'Nota actualizada en Registro', detail: 'Práctica Calificada 2 evaluada con retroalimentación.' }
  ];

  const DEMO_SUBMITTED = [
    { name: 'Practica_Derivadas_Demo.pdf', info: 'PDF · 1.2 MB · Enviado hace 2 h' },
    { name: 'Resolucion_Ejercicios_03.jpg', info: 'Imagen · 840 KB · Enviado ayer' }
  ];

  let currentRole = 'student'; // 'student' | 'teacher'
  let queuedFiles = [];
  let isUploading = false;

  const els = {
    themeToggle: document.getElementById('demoThemeToggle'),
    themeIcon: document.getElementById('demoThemeIcon'),
    themeLabel: document.getElementById('demoThemeLabel'),
    btnRoleStudent: document.getElementById('btnRoleStudent'),
    btnRoleTeacher: document.getElementById('btnRoleTeacher'),
    roleHeadline: document.getElementById('demoRoleHeadline'),
    attendanceBadge: document.getElementById('attendanceModeBadge'),
    attendanceHelper: document.getElementById('attendanceHelperText'),
    attendanceContainer: document.getElementById('demoAttendanceContainer'),
    kpiAttendance: document.getElementById('kpiAttendancePct'),
    kpiSubmissions: document.getElementById('kpiSubmissionsCount'),
    kpiGradesAvg: document.getElementById('kpiGradesAvg'),
    fileInput: document.getElementById('demoFileInput'),
    btnLoadSample: document.getElementById('btnLoadSampleFiles'),
    fileQueue: document.getElementById('demoFileQueue'),
    progressWrap: document.getElementById('demoUploadProgressWrap'),
    uploadPercent: document.getElementById('demoUploadPercent'),
    uploadBar: document.getElementById('demoUploadBar'),
    btnSimulateUpload: document.getElementById('btnSimulateUpload'),
    submittedLabel: document.getElementById('demoSubmittedLabel'),
    submittedList: document.getElementById('demoSubmittedList'),
    gradesBody: document.getElementById('demoGradesBody'),
    feedList: document.getElementById('demoFeedList'),
    toast: document.getElementById('demoToast')
  };

  let toastTimer = null;
  function showToast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.add('hidden'), 2800);
  }

  function applyTheme(dark) {
    document.body.classList.toggle('theme-dark', dark);
    if (els.themeIcon) {
      els.themeIcon.className = dark ? 'fa-solid fa-sun text-xs text-amber-300' : 'fa-solid fa-moon text-xs';
    }
    if (els.themeLabel) {
      els.themeLabel.textContent = dark ? 'Modo Claro' : 'Modo Oscuro';
    }
  }

  function calcStudentAvg(st) {
    const pp = (Number(st.pc1) + Number(st.pc2)) / 2;
    return pp * 0.4 + Number(st.ep) * 0.3 + Number(st.ef) * 0.3;
  }

  function updateKPIs() {
    const presentScore = DEMO_STUDENTS.reduce((acc, st) => {
      if (st.status === 'P') return acc + 100;
      if (st.status === 'T' || st.status === 'J') return acc + 75;
      return acc;
    }, 0);
    const pct = Math.round(presentScore / DEMO_STUDENTS.length);
    els.kpiAttendance.textContent = pct + '%';

    const avgAll = DEMO_STUDENTS.reduce((acc, st) => acc + calcStudentAvg(st), 0) / DEMO_STUDENTS.length;
    els.kpiGradesAvg.textContent = avgAll.toFixed(1);

    els.kpiSubmissions.textContent = String(DEMO_SUBMITTED.length);
    els.submittedLabel.textContent = String(DEMO_SUBMITTED.length);
  }

  function renderAttendance() {
    if (currentRole === 'student') {
      els.attendanceBadge.textContent = 'Modo Estudiante';
      els.attendanceHelper.textContent = 'Vista del estudiante Mateo Quispe (Demo). Cambia a Vista Docente para marcar estados P / T / J / F.';
      const rows = [
        { date: 'Lun 02 Dic', topic: 'Límites y Continuidad', status: DEMO_STUDENTS[0].status },
        { date: 'Mié 04 Dic', topic: 'Derivadas por Definición', status: 'P' },
        { date: 'Vie 06 Dic', topic: 'Regla de la Cadena', status: 'P' }
      ];
      els.attendanceContainer.innerHTML = rows.map((r) => {
        const map = {
          P: { label: 'Presente', cls: 'bg-[#dcfce7] text-[#166534]' },
          T: { label: 'Tardanza', cls: 'bg-[#fef3c7] text-[#92400e]' },
          J: { label: 'Justificado', cls: 'bg-[#e0f2fe] text-[#075985]' },
          F: { label: 'Falta', cls: 'bg-[#fee2e2] text-[#991b1b]' }
        }[r.status] || { label: 'Presente', cls: 'bg-[#dcfce7] text-[#166534]' };
        return (
          '<div class="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#f8fafd] border border-[#e2e8f0]">' +
            '<div><span class="font-bold text-xs text-[#0b1120] block">' + r.topic + '</span>' +
            '<span class="font-mono-tech text-[11px] text-[#475569]">' + r.date + '</span></div>' +
            '<span class="px-2.5 py-1 rounded-full text-[11px] font-bold ' + map.cls + '">' + map.label + '</span>' +
          '</div>'
        );
      }).join('');
      return;
    }

    els.attendanceBadge.textContent = 'Modo Docente';
    els.attendanceHelper.textContent = 'Haz clic en P, T, J o F para actualizar la asistencia y recalcular el porcentaje global.';
    const statuses = [
      { key: 'P', label: 'P', active: 'bg-[#059669] text-white border-[#059669]' },
      { key: 'T', label: 'T', active: 'bg-[#d97706] text-white border-[#d97706]' },
      { key: 'J', label: 'J', active: 'bg-[#0284c7] text-white border-[#0284c7]' },
      { key: 'F', label: 'F', active: 'bg-[#dc2626] text-white border-[#dc2626]' }
    ];

    els.attendanceContainer.innerHTML = DEMO_STUDENTS.map((st) => {
      const btns = statuses.map((s) => {
        const isActive = st.status === s.key;
        const cls = isActive ? s.active : 'bg-white text-[#475569] border-[#d2dce8] hover:border-[#0062d6]';
        return '<button type="button" data-att-id="' + st.id + '" data-att-val="' + s.key + '" class="w-8 h-8 rounded-lg border text-xs font-bold transition ' + cls + '">' + s.label + '</button>';
      }).join('');
      return (
        '<div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#f8fafd] border border-[#e2e8f0]">' +
          '<div><span class="font-bold text-xs text-[#0b1120] block">' + st.name + '</span>' +
          '<span class="font-mono-tech text-[10px] text-[#475569]">' + st.code + '</span></div>' +
          '<div class="flex items-center gap-1.5">' + btns + '</div>' +
        '</div>'
      );
    }).join('');
  }

  function renderFileQueue() {
    els.btnSimulateUpload.disabled = queuedFiles.length === 0 || isUploading;
    if (queuedFiles.length === 0) {
      els.fileQueue.innerHTML = '';
      return;
    }

    els.fileQueue.innerHTML = queuedFiles.map((item, idx) => {
      const thumb = item.previewUrl
        ? '<img src="' + item.previewUrl + '" alt="" class="w-10 h-10 rounded-lg object-cover border border-[#d2dce8] shrink-0">'
        : '<div class="w-10 h-10 rounded-lg bg-[#e0f2fe] text-[#0369a1] flex items-center justify-center shrink-0"><i class="fa-solid ' + item.icon + '"></i></div>';
      return (
        '<div class="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-[#f8fafd] border border-[#d2dce8]">' +
          '<div class="flex items-center gap-2.5 min-w-0">' +
            thumb +
            '<div class="min-w-0">' +
              '<span class="text-xs font-bold text-[#0b1120] block truncate">' + item.name + '</span>' +
              '<span class="font-mono-tech text-[10px] text-[#475569]">' + item.sizeLabel + '</span>' +
            '</div>' +
          '</div>' +
          '<button type="button" data-remove-idx="' + idx + '" class="w-7 h-7 rounded-full bg-[#fee2e2] hover:bg-[#fecaca] text-[#991b1b] text-xs font-bold flex items-center justify-center shrink-0" title="Quitar archivo" aria-label="Quitar archivo">✕</button>' +
        '</div>'
      );
    }).join('');
  }

  function renderSubmitted() {
    els.submittedList.innerHTML = DEMO_SUBMITTED.slice(0, 4).map((s) => (
      '<div class="flex items-center justify-between gap-2 text-xs py-1.5">' +
        '<span class="font-semibold text-[#0b1120] truncate"><i class="fa-solid fa-circle-check text-[#059669] mr-1.5"></i>' + s.name + '</span>' +
        '<span class="font-mono-tech text-[10px] text-[#475569] shrink-0">' + s.info + '</span>' +
      '</div>'
    )).join('');
  }

  function renderGrades() {
    els.gradesBody.innerHTML = DEMO_STUDENTS.map((st) => {
      const avg = calcStudentAvg(st);
      const passed = avg >= 10.5;
      const badgeCls = passed ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#fee2e2] text-[#991b1b]';
      const badgeTxt = passed ? 'Aprobado' : 'En proceso';
      const fields = ['pc1', 'pc2', 'ep', 'ef'].map((k) => (
        '<td class="py-2 px-1.5 text-center">' +
          '<input type="number" min="0" max="20" step="1" data-grade-id="' + st.id + '" data-grade-key="' + k + '" value="' + st[k] + '" ' +
          'class="w-12 text-center font-mono-tech font-bold text-xs py-1 rounded-lg border border-[#d2dce8] bg-[#f8fafd] text-[#0b1120]">' +
        '</td>'
      )).join('');
      return (
        '<tr>' +
          '<td class="py-2.5 pr-3"><span class="font-bold text-[#0b1120] block">' + st.name + '</span><span class="font-mono-tech text-[10px] text-[#475569]">' + st.code + '</span></td>' +
          fields +
          '<td class="py-2 px-2 text-center font-mono-tech font-extrabold text-[#0062d6] tabular-nums" data-avg-id="' + st.id + '">' + avg.toFixed(1) + '</td>' +
          '<td class="py-2 pl-2 text-right"><span data-badge-id="' + st.id + '" class="px-2 py-0.5 rounded-full text-[10px] font-bold ' + badgeCls + '">' + badgeTxt + '</span></td>' +
        '</tr>'
      );
    }).join('');
  }

  function renderFeed() {
    els.feedList.innerHTML = DEMO_FEED.map((f) => (
      '<div class="p-3 rounded-xl bg-[#f8fafd] border border-[#e2e8f0] space-y-1">' +
        '<div class="flex items-center justify-between gap-2">' +
          '<span class="font-bold text-[#0b1120]">' + f.title + '</span>' +
          '<span class="font-mono-tech text-[10px] text-[#0062d6] shrink-0">' + f.time + '</span>' +
        '</div>' +
        '<p class="text-[11px] text-[#475569]">' + f.detail + '</p>' +
      '</div>'
    )).join('');
  }

  function switchRole(role) {
    currentRole = role;
    const isStudent = role === 'student';
    els.roleHeadline.textContent = isStudent ? 'Estudiante Demo' : 'Docente Demo';
    els.btnRoleStudent.className = isStudent
      ? 'px-4 py-2 rounded-lg text-xs font-bold transition bg-[#0b1120] text-white'
      : 'px-4 py-2 rounded-lg text-xs font-bold transition text-[#475569] hover:text-[#0b1120]';
    els.btnRoleTeacher.className = !isStudent
      ? 'px-4 py-2 rounded-lg text-xs font-bold transition bg-[#0b1120] text-white'
      : 'px-4 py-2 rounded-lg text-xs font-bold transition text-[#475569] hover:text-[#0b1120]';
    renderAttendance();
    showToast(isStudent ? 'Cambiado a Vista Estudiante Demo' : 'Cambiado a Vista Docente Demo');
  }

  // Event listeners
  els.themeToggle?.addEventListener('click', () => {
    const nextDark = !document.body.classList.contains('theme-dark');
    applyTheme(nextDark);
    showToast(nextDark ? 'Modo Oscuro activado' : 'Modo Claro activado');
  });

  els.btnRoleStudent?.addEventListener('click', () => switchRole('student'));
  els.btnRoleTeacher?.addEventListener('click', () => switchRole('teacher'));

  els.attendanceContainer?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-att-id]');
    if (!btn) return;
    const id = Number(btn.getAttribute('data-att-id'));
    const val = btn.getAttribute('data-att-val');
    const st = DEMO_STUDENTS.find((x) => x.id === id);
    if (!st) return;
    st.status = val;
    renderAttendance();
    updateKPIs();
    showToast('Asistencia de ' + st.name + ' actualizada a ' + val);
  });

  els.fileInput?.addEventListener('change', (e) => {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      const isImg = file.type.startsWith('image/');
      const isVid = file.type.startsWith('video/');
      const icon = isVid ? 'fa-video' : (file.type === 'application/pdf' ? 'fa-file-pdf' : 'fa-file');
      const previewUrl = isImg ? URL.createObjectURL(file) : null;
      const kb = Math.max(1, Math.round(file.size / 1024));
      queuedFiles.push({
        name: file.name,
        sizeLabel: kb > 1024 ? (kb / 1024).toFixed(1) + ' MB' : kb + ' KB',
        icon,
        previewUrl
      });
    });
    e.target.value = '';
    renderFileQueue();
  });

  els.btnLoadSample?.addEventListener('click', () => {
    queuedFiles.push(
      { name: 'Apuntes_Calculo_Hoja1.jpg', sizeLabel: '620 KB', icon: 'fa-image', previewUrl: '/intranet/img/aurea-icon-180.png' },
      { name: 'Video_Explicacion_Ejercicio.mp4', sizeLabel: '4.8 MB', icon: 'fa-video', previewUrl: null }
    );
    renderFileQueue();
    showToast('Archivos de muestra cargados en la cola');
  });

  els.fileQueue?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-remove-idx]');
    if (!btn) return;
    const idx = Number(btn.getAttribute('data-remove-idx'));
    const removed = queuedFiles.splice(idx, 1)[0];
    if (removed && removed.previewUrl && removed.previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(removed.previewUrl);
    }
    renderFileQueue();
    showToast('Archivo quitado de la cola');
  });

  els.btnSimulateUpload?.addEventListener('click', () => {
    if (queuedFiles.length === 0 || isUploading) return;
    isUploading = true;
    els.btnSimulateUpload.disabled = true;
    els.progressWrap.classList.remove('hidden');
    let pct = 0;
    const timer = setInterval(() => {
      pct = Math.min(100, pct + 14);
      els.uploadPercent.textContent = pct + '%';
      els.uploadBar.style.width = pct + '%';
      if (pct >= 100) {
        clearInterval(timer);
        setTimeout(() => {
          queuedFiles.forEach((f) => {
            DEMO_SUBMITTED.unshift({ name: f.name, info: f.sizeLabel + ' · Recién enviado' });
            if (f.previewUrl && f.previewUrl.startsWith('blob:')) URL.revokeObjectURL(f.previewUrl);
          });
          DEMO_FEED.unshift({ time: 'Ahora', title: 'Entrega recibida en Demo', detail: queuedFiles.length + ' archivo(s) subidos al 100%.' });
          queuedFiles = [];
          isUploading = false;
          els.progressWrap.classList.add('hidden');
          els.uploadBar.style.width = '0%';
          renderFileQueue();
          renderSubmitted();
          renderFeed();
          updateKPIs();
          showToast('Entrega simulada al 100%');
        }, 250);
      }
    }, 90);
  });

  els.gradesBody?.addEventListener('input', (e) => {
    const inp = e.target.closest('[data-grade-id]');
    if (!inp) return;
    const id = Number(inp.getAttribute('data-grade-id'));
    const key = inp.getAttribute('data-grade-key');
    let val = Number(inp.value);
    if (Number.isNaN(val)) val = 0;
    if (val < 0) val = 0;
    if (val > 20) val = 20;
    const st = DEMO_STUDENTS.find((x) => x.id === id);
    if (!st) return;
    st[key] = val;
    const avg = calcStudentAvg(st);
    const avgCell = els.gradesBody.querySelector('[data-avg-id="' + id + '"]');
    const badge = els.gradesBody.querySelector('[data-badge-id="' + id + '"]');
    if (avgCell) avgCell.textContent = avg.toFixed(1);
    if (badge) {
      const passed = avg >= 10.5;
      badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold ' + (passed ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#fee2e2] text-[#991b1b]');
      badge.textContent = passed ? 'Aprobado' : 'En proceso';
    }
    updateKPIs();
  });

  // Init
  renderAttendance();
  renderFileQueue();
  renderSubmitted();
  renderGrades();
  renderFeed();
  updateKPIs();
})();
