/* Demo interactivo de AUREA (Alumno, Docente y Admin) — 100% cliente */
(function () {
  const STUDENTS = [
    { id: 1, name: 'Mateo Quispe González', grade: '4to Sec.', code: 'DEMO-01', status: 'P', pc1: 16, pc2: 15, ep: 14, ef: 16 },
    { id: 2, name: 'Valeria Rojas Mendoza', grade: '4to Sec.', code: 'DEMO-02', status: 'P', pc1: 18, pc2: 17, ep: 16, ef: 18 },
    { id: 3, name: 'Sofía Paredes Silva', grade: '4to Sec.', code: 'DEMO-03', status: 'T', pc1: 14, pc2: 15, ep: 13, ef: 15 },
    { id: 4, name: 'Camila Torres Vega', grade: '4to Sec.', code: 'DEMO-04', status: 'P', pc1: 15, pc2: 14, ep: 15, ef: 16 }
  ];

  const SUBMISSIONS = [
    { id: 101, student: 'Mateo Quispe González', file: 'Practica_Derivadas_Demo.pdf', info: 'PDF · 1.2 MB · Hace 2 h', grade: 17, comment: 'Buen procedimiento en los 4 ejercicios.' },
    { id: 102, student: 'Valeria Rojas Mendoza', file: 'Resolucion_Ejercicios_03.jpg', info: 'Imagen · 840 KB · Ayer', grade: 18, comment: 'Excelente orden y limpieza.' }
  ];

  const ROLE_META = {
    student: {
      label: 'Alumno Demo',
      eyebrow: 'PORTAL DEL ESTUDIANTE · ENTORNO DEMO',
      title: 'Mateo Quispe González',
      subtitle: '4to Secundaria · Matemática & Razonamiento · Prueba entregas con barra %, vista previa y consulta de notas.',
      modules: [
        { id: 'sec-student-upload', icon: 'fa-cloud-arrow-up', label: 'Material y Entregas' },
        { id: 'sec-student-grades', icon: 'fa-chart-line', label: 'Mis Notas y Asistencia' }
      ]
    },
    teacher: {
      label: 'Docente Demo',
      eyebrow: 'PANEL DOCENTE · ENTORNO DEMO',
      title: 'Prof. Demo AUREA',
      subtitle: 'Cálculo y Razonamiento · Marca asistencia P/T/J/F, califica entregas y edita el registro de notas (0–20).',
      modules: [
        { id: 'sec-teacher-att', icon: 'fa-clipboard-check', label: 'Asistencia P/T/J/F' },
        { id: 'sec-teacher-review', icon: 'fa-file-circle-check', label: 'Revisión de Entregas' },
        { id: 'sec-teacher-grades', icon: 'fa-table', label: 'Registro de Notas' }
      ]
    },
    admin: {
      label: 'Admin Demo',
      eyebrow: 'DIRECCIÓN ACADÉMICA · ENTORNO DEMO',
      title: 'Panel Administrativo AUREA',
      subtitle: 'Hub de módulos, gestión de alumnos en vivo y control global de entregas por aula.',
      modules: [
        { id: 'sec-admin-hub', icon: 'fa-grid-2', label: 'Hub de Módulos' },
        { id: 'sec-admin-users', icon: 'fa-users', label: 'Alumnos y Grupos' },
        { id: 'sec-admin-global', icon: 'fa-chart-pie', label: 'Control Global' }
      ]
    }
  };

  let currentRole = 'student';
  let queuedFiles = [];
  let isUploading = false;
  let nextId = 5;

  const els = {
    headerRoleLabel: document.getElementById('headerRoleLabel'),
    roleEyebrow: document.getElementById('roleEyebrow'),
    roleTitle: document.getElementById('roleTitle'),
    roleSubtitle: document.getElementById('roleSubtitle'),
    sidebarModuleNav: document.getElementById('sidebarModuleNav'),
    views: {
      student: document.getElementById('view-student'),
      teacher: document.getElementById('view-teacher'),
      admin: document.getElementById('view-admin')
    },
    // Student
    studentKpiAtt: document.getElementById('studentKpiAtt'),
    studentKpiAvg: document.getElementById('studentKpiAvg'),
    fileInput: document.getElementById('demoFileInput'),
    btnLoadSample: document.getElementById('btnLoadSampleFiles'),
    btnSimulateUpload: document.getElementById('btnSimulateUpload'),
    fileQueue: document.getElementById('demoFileQueue'),
    progressWrap: document.getElementById('demoUploadProgressWrap'),
    uploadPercent: document.getElementById('demoUploadPercent'),
    uploadBar: document.getElementById('demoUploadBar'),
    submittedList: document.getElementById('demoSubmittedList'),
    studentGradesSummary: document.getElementById('studentGradesSummary'),
    studentAttendanceList: document.getElementById('studentAttendanceList'),
    // Teacher
    teacherAttBadge: document.getElementById('teacherAttBadge'),
    teacherAttendanceList: document.getElementById('teacherAttendanceList'),
    teacherReviewList: document.getElementById('teacherReviewList'),
    teacherSalonAvg: document.getElementById('teacherSalonAvg'),
    gradesBody: document.getElementById('demoGradesBody'),
    // Admin
    adminTotalStudents: document.getElementById('adminTotalStudents'),
    adminAddStudentForm: document.getElementById('adminAddStudentForm'),
    adminNewStudentName: document.getElementById('adminNewStudentName'),
    adminNewStudentGrade: document.getElementById('adminNewStudentGrade'),
    adminStudentsList: document.getElementById('adminStudentsList'),
    adminGlobalSummary: document.getElementById('adminGlobalSummary'),
    toast: document.getElementById('demoToast')
  };

  let toastTimer = null;
  function showToast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.add('hidden'), 2600);
  }

  function calcAvg(st) {
    const pp = (Number(st.pc1) + Number(st.pc2)) / 2;
    return pp * 0.4 + Number(st.ep) * 0.3 + Number(st.ef) * 0.3;
  }

  function calcGlobalAttPct() {
    const total = STUDENTS.reduce((acc, st) => {
      if (st.status === 'P') return acc + 100;
      if (st.status === 'T' || st.status === 'J') return acc + 75;
      return acc;
    }, 0);
    return Math.round(total / STUDENTS.length);
  }

  function applyTheme(dark) {
    document.body.classList.toggle('theme-dark', dark);
    document.querySelectorAll('.demo-theme-icon').forEach((icon) => {
      icon.className = dark ? 'demo-theme-icon fa-solid fa-sun text-xs text-amber-300' : 'demo-theme-icon fa-solid fa-moon text-xs';
    });
    document.querySelectorAll('.demo-theme-label').forEach((lbl) => {
      lbl.textContent = dark ? 'Modo Claro' : 'Modo Oscuro';
    });
  }

  function renderSidebarModules() {
    const mods = ROLE_META[currentRole].modules;
    els.sidebarModuleNav.innerHTML = mods.map((m, idx) => (
      '<a href="#' + m.id + '" class="w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition ' +
      (idx === 0 ? 'bg-white/10 text-white' : 'text-slate-300 hover:bg-white/10 hover:text-white') + '">' +
        '<i class="fa-solid ' + m.icon + ' w-4 text-center text-[#93c5fd]"></i>' +
        '<span>' + m.label + '</span>' +
      '</a>'
    )).join('');
  }

  function renderStudentView() {
    const st = STUDENTS[0];
    els.studentKpiAtt.textContent = calcGlobalAttPct() + '%';
    els.studentKpiAvg.textContent = calcAvg(st).toFixed(1);

    els.submittedList.innerHTML = SUBMISSIONS.slice(0, 4).map((s) => (
      '<div class="flex items-center justify-between gap-2 py-2 border-b border-[#e2e8f0] last:border-b-0 text-xs">' +
        '<div class="min-w-0">' +
          '<span class="font-bold text-[#0b1120] block truncate"><i class="fa-solid fa-circle-check text-[#059669] mr-1.5"></i>' + s.file + '</span>' +
          '<span class="font-mono-tech text-[10px] text-[#475569]">' + s.info + '</span>' +
        '</div>' +
        '<span class="px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#166534] font-mono-tech text-[11px] font-bold shrink-0">' + s.grade + '/20</span>' +
      '</div>'
    )).join('');

    const gradeItems = [
      { label: 'Práctica Calificada 1', val: st.pc1 },
      { label: 'Práctica Calificada 2', val: st.pc2 },
      { label: 'Examen Parcial', val: st.ep },
      { label: 'Examen Final', val: st.ef }
    ];
    els.studentGradesSummary.innerHTML = gradeItems.map((g) => (
      '<div class="flex items-center justify-between text-xs py-1.5 border-b border-[#e2e8f0] last:border-b-0">' +
        '<span class="font-semibold text-[#475569]">' + g.label + '</span>' +
        '<span class="font-mono-tech font-extrabold text-[#0b1120] tabular-nums">' + g.val + ' / 20</span>' +
      '</div>'
    )).join('');

    const attRows = [
      { date: 'Lun 02 Dic', topic: 'Límites y Continuidad', status: st.status },
      { date: 'Mié 04 Dic', topic: 'Derivadas por Definición', status: 'P' },
      { date: 'Vie 06 Dic', topic: 'Regla de la Cadena', status: 'P' }
    ];
    const map = {
      P: { label: 'Presente', cls: 'bg-[#dcfce7] text-[#166534]' },
      T: { label: 'Tardanza', cls: 'bg-[#fef3c7] text-[#92400e]' },
      J: { label: 'Justificado', cls: 'bg-[#e0f2fe] text-[#075985]' },
      F: { label: 'Falta', cls: 'bg-[#fee2e2] text-[#991b1b]' }
    };
    els.studentAttendanceList.innerHTML = attRows.map((r) => {
      const badge = map[r.status] || map.P;
      return (
        '<div class="flex items-center justify-between text-xs py-1.5 border-b border-[#e2e8f0] last:border-b-0">' +
          '<div><span class="font-bold text-[#0b1120] block">' + r.topic + '</span><span class="font-mono-tech text-[10px] text-[#475569]">' + r.date + '</span></div>' +
          '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold ' + badge.cls + '">' + badge.label + '</span>' +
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
        '<div class="flex items-center justify-between gap-3 py-2 border-b border-[#e2e8f0]">' +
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

  function renderTeacherView() {
    els.teacherAttBadge.textContent = calcGlobalAttPct() + '%';
    const statuses = [
      { key: 'P', active: 'bg-[#059669] text-white border-[#059669]' },
      { key: 'T', active: 'bg-[#d97706] text-white border-[#d97706]' },
      { key: 'J', active: 'bg-[#0284c7] text-white border-[#0284c7]' },
      { key: 'F', active: 'bg-[#dc2626] text-white border-[#dc2626]' }
    ];
    els.teacherAttendanceList.innerHTML = STUDENTS.map((st) => {
      const btns = statuses.map((s) => {
        const cls = st.status === s.key ? s.active : 'bg-[#f8fafd] text-[#475569] border-[#d2dce8] hover:border-[#0062d6]';
        return '<button type="button" data-att-id="' + st.id + '" data-att-val="' + s.key + '" class="w-8 h-8 rounded-lg border text-xs font-bold transition ' + cls + '">' + s.key + '</button>';
      }).join('');
      return (
        '<div class="flex items-center justify-between gap-2 py-2 border-b border-[#e2e8f0] last:border-b-0">' +
          '<div class="min-w-0"><span class="font-bold text-xs text-[#0b1120] block truncate">' + st.name + '</span><span class="font-mono-tech text-[10px] text-[#475569]">' + st.code + '</span></div>' +
          '<div class="flex items-center gap-1 shrink-0">' + btns + '</div>' +
        '</div>'
      );
    }).join('');

    els.teacherReviewList.innerHTML = SUBMISSIONS.slice(0, 3).map((sub) => (
      '<div class="py-2.5 border-b border-[#e2e8f0] last:border-b-0 space-y-2 text-xs">' +
        '<div class="flex items-center justify-between gap-2">' +
          '<div><span class="font-bold text-[#0b1120] block">' + sub.student + '</span><span class="font-mono-tech text-[10px] text-[#0062d6]">' + sub.file + '</span></div>' +
          '<span class="font-mono-tech text-[10px] text-[#475569]">' + sub.info + '</span>' +
        '</div>' +
        '<div class="flex flex-wrap items-center gap-2">' +
          '<input type="number" min="0" max="20" value="' + sub.grade + '" data-sub-grade="' + sub.id + '" class="w-16 text-center font-mono-tech font-bold py-1 rounded-lg border border-[#d2dce8] bg-[#f8fafd] text-[#0b1120]">' +
          '<input type="text" value="' + sub.comment + '" data-sub-comment="' + sub.id + '" class="flex-1 min-w-[160px] px-2.5 py-1 rounded-lg border border-[#d2dce8] bg-[#f8fafd] text-[#0b1120]">' +
          '<button type="button" data-save-sub="' + sub.id + '" class="px-3 py-1.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-white font-bold">Guardar</button>' +
        '</div>' +
      '</div>'
    )).join('');

    const salonAvg = STUDENTS.reduce((acc, st) => acc + calcAvg(st), 0) / STUDENTS.length;
    els.teacherSalonAvg.textContent = salonAvg.toFixed(1);

    els.gradesBody.innerHTML = STUDENTS.map((st) => {
      const avg = calcAvg(st);
      const passed = avg >= 10.5;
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
          '<td class="py-2 pl-2 text-right"><span data-badge-id="' + st.id + '" class="px-2 py-0.5 rounded-full text-[10px] font-bold ' + (passed ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#fee2e2] text-[#991b1b]') + '">' + (passed ? 'Aprobado' : 'En proceso') + '</span></td>' +
        '</tr>'
      );
    }).join('');
  }

  function renderAdminView() {
    els.adminTotalStudents.textContent = String(STUDENTS.length);
    els.adminStudentsList.innerHTML = STUDENTS.map((st) => (
      '<div class="py-2.5 flex items-center justify-between gap-2 text-xs">' +
        '<div><span class="font-bold text-[#0b1120] block">' + st.name + '</span><span class="font-mono-tech text-[10px] text-[#475569]">' + st.code + ' · ' + st.grade + '</span></div>' +
        '<span class="px-2 py-0.5 rounded-full bg-[#e0f2fe] text-[#0369a1] font-bold text-[10px]">Activo</span>' +
      '</div>'
    )).join('');

    const pct = Math.min(100, Math.round((SUBMISSIONS.length / STUDENTS.length) * 100));
    els.adminGlobalSummary.innerHTML =
      '<div class="py-2 border-b border-[#e2e8f0] space-y-1.5">' +
        '<div class="flex items-center justify-between font-bold text-[#0b1120]"><span>Cálculo · Grupo A</span><span class="font-mono-tech tabular-nums">' + SUBMISSIONS.length + ' / ' + STUDENTS.length + ' entregas</span></div>' +
        '<div class="w-full h-2 rounded-full bg-[#e2e8f0] overflow-hidden"><div class="h-full bg-[#059669]" style="width:' + pct + '%"></div></div>' +
      '</div>' +
      '<div class="py-2 flex items-center justify-between text-[#475569]"><span>Asistencia promedio</span><strong class="text-[#059669] font-mono-tech tabular-nums">' + calcGlobalAttPct() + '%</strong></div>' +
      '<div class="py-2 flex items-center justify-between text-[#475569]"><span>Promedio general</span><strong class="text-[#0062d6] font-mono-tech tabular-nums">' + (STUDENTS.reduce((a, s) => a + calcAvg(s), 0) / STUDENTS.length).toFixed(1) + ' / 20</strong></div>';
  }

  function switchRole(role) {
    currentRole = role;
    const meta = ROLE_META[role];
    els.headerRoleLabel.textContent = meta.label;
    els.roleEyebrow.textContent = meta.eyebrow;
    els.roleTitle.textContent = meta.title;
    els.roleSubtitle.textContent = meta.subtitle;

    Object.keys(els.views).forEach((k) => {
      els.views[k].classList.toggle('hidden', k !== role);
    });

    document.querySelectorAll('.demo-role-btn').forEach((btn) => {
      const active = btn.getAttribute('data-role') === role;
      btn.className = 'demo-role-btn w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 transition ' +
        (active ? 'bg-[#0062d6] text-white' : 'text-slate-300 hover:bg-white/10');
    });

    document.querySelectorAll('.demo-role-pill').forEach((btn) => {
      const active = btn.getAttribute('data-role') === role;
      const isMobile = btn.closest('header');
      if (isMobile) {
        btn.className = 'demo-role-pill px-2.5 py-1 rounded-full text-[11px] font-bold ' + (active ? 'bg-[#0062d6] text-white' : 'text-slate-300');
      } else {
        btn.className = 'demo-role-pill px-3.5 py-2 rounded-lg text-xs font-bold transition ' + (active ? 'bg-[#0b1120] text-white' : 'text-[#475569]');
      }
    });

    renderSidebarModules();
    renderStudentView();
    renderTeacherView();
    renderAdminView();
    showToast('Vista cambiada a ' + meta.label);
  }

  // Global Listeners
  document.addEventListener('click', (e) => {
    const roleTrigger = e.target.closest('[data-role]');
    if (roleTrigger) {
      switchRole(roleTrigger.getAttribute('data-role'));
      return;
    }

    if (e.target.closest('.demo-theme-btn')) {
      const nextDark = !document.body.classList.contains('theme-dark');
      applyTheme(nextDark);
      showToast(nextDark ? 'Modo Oscuro activado' : 'Modo Claro activado');
      return;
    }

    const attBtn = e.target.closest('[data-att-id]');
    if (attBtn) {
      const st = STUDENTS.find((x) => x.id === Number(attBtn.getAttribute('data-att-id')));
      if (st) {
        st.status = attBtn.getAttribute('data-att-val');
        renderTeacherView();
        renderStudentView();
        renderAdminView();
        showToast('Asistencia de ' + st.name + ' → ' + st.status);
      }
      return;
    }

    const saveSubBtn = e.target.closest('[data-save-sub]');
    if (saveSubBtn) {
      const id = Number(saveSubBtn.getAttribute('data-save-sub'));
      const sub = SUBMISSIONS.find((s) => s.id === id);
      if (sub) {
        const gInp = els.teacherReviewList.querySelector('[data-sub-grade="' + id + '"]');
        const cInp = els.teacherReviewList.querySelector('[data-sub-comment="' + id + '"]');
        if (gInp) sub.grade = Math.max(0, Math.min(20, Number(gInp.value) || 0));
        if (cInp) sub.comment = cInp.value.trim() || sub.comment;
        renderStudentView();
        showToast('Nota y comentario guardados (' + sub.grade + '/20)');
      }
      return;
    }

    const remBtn = e.target.closest('[data-remove-idx]');
    if (remBtn) {
      const idx = Number(remBtn.getAttribute('data-remove-idx'));
      const removed = queuedFiles.splice(idx, 1)[0];
      if (removed && removed.previewUrl && removed.previewUrl.startsWith('blob:')) URL.revokeObjectURL(removed.previewUrl);
      renderFileQueue();
      showToast('Archivo quitado de la cola');
    }
  });

  els.fileInput?.addEventListener('change', (e) => {
    Array.from(e.target.files || []).forEach((file) => {
      const isImg = file.type.startsWith('image/');
      const isVid = file.type.startsWith('video/');
      const kb = Math.max(1, Math.round(file.size / 1024));
      queuedFiles.push({
        name: file.name,
        sizeLabel: kb > 1024 ? (kb / 1024).toFixed(1) + ' MB' : kb + ' KB',
        icon: isVid ? 'fa-video' : (file.type === 'application/pdf' ? 'fa-file-pdf' : 'fa-file'),
        previewUrl: isImg ? URL.createObjectURL(file) : null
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
    showToast('Archivos de muestra cargados');
  });

  els.btnSimulateUpload?.addEventListener('click', () => {
    if (queuedFiles.length === 0 || isUploading) return;
    isUploading = true;
    els.btnSimulateUpload.disabled = true;
    els.progressWrap.classList.remove('hidden');
    let pct = 0;
    const timer = setInterval(() => {
      pct = Math.min(100, pct + 15);
      els.uploadPercent.textContent = pct + '%';
      els.uploadBar.style.width = pct + '%';
      if (pct >= 100) {
        clearInterval(timer);
        setTimeout(() => {
          queuedFiles.forEach((f) => {
            SUBMISSIONS.unshift({
              id: Date.now() + Math.random(),
              student: STUDENTS[0].name,
              file: f.name,
              info: f.sizeLabel + ' · Recién enviado',
              grade: 18,
              comment: 'Pendiente de revisión'
            });
            if (f.previewUrl && f.previewUrl.startsWith('blob:')) URL.revokeObjectURL(f.previewUrl);
          });
          queuedFiles = [];
          isUploading = false;
          els.progressWrap.classList.add('hidden');
          els.uploadBar.style.width = '0%';
          renderFileQueue();
          renderStudentView();
          renderTeacherView();
          renderAdminView();
          showToast('Entrega enviada al 100%');
        }, 220);
      }
    }, 85);
  });

  els.gradesBody?.addEventListener('input', (e) => {
    const inp = e.target.closest('[data-grade-id]');
    if (!inp) return;
    const id = Number(inp.getAttribute('data-grade-id'));
    const key = inp.getAttribute('data-grade-key');
    let val = Number(inp.value);
    if (Number.isNaN(val)) val = 0;
    val = Math.max(0, Math.min(20, val));
    const st = STUDENTS.find((x) => x.id === id);
    if (!st) return;
    st[key] = val;
    const avg = calcAvg(st);
    const avgCell = els.gradesBody.querySelector('[data-avg-id="' + id + '"]');
    const badge = els.gradesBody.querySelector('[data-badge-id="' + id + '"]');
    if (avgCell) avgCell.textContent = avg.toFixed(1);
    if (badge) {
      const passed = avg >= 10.5;
      badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold ' + (passed ? 'bg-[#dcfce7] text-[#166534]' : 'bg-[#fee2e2] text-[#991b1b]');
      badge.textContent = passed ? 'Aprobado' : 'En proceso';
    }
    const salonAvg = STUDENTS.reduce((acc, s) => acc + calcAvg(s), 0) / STUDENTS.length;
    els.teacherSalonAvg.textContent = salonAvg.toFixed(1);
    renderStudentView();
    renderAdminView();
  });

  els.adminAddStudentForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = els.adminNewStudentName.value.trim();
    if (!name) return;
    const grade = els.adminNewStudentGrade.value.trim() || '4to Sec.';
    STUDENTS.push({
      id: Date.now(),
      name,
      grade,
      code: 'DEMO-0' + nextId++,
      status: 'P',
      pc1: 15,
      pc2: 16,
      ep: 15,
      ef: 16
    });
    els.adminNewStudentName.value = '';
    renderAdminView();
    renderTeacherView();
    renderStudentView();
    showToast('Alumno "' + name + '" agregado al entorno demo');
  });

  // Init
  switchRole('student');
})();
