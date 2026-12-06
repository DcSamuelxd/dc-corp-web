// ============================================================================
// MITAGI v2.0 — Controlador Principal (Portada, Estudiante, Admin, FLIP & UX)
// ============================================================================
let db = loadAcademyState();

const uiState = {
  view: 'landing',
  studentTab: 'classroom',
  studentId: db.students[0]?.id || '',
  classroomCourseId: db.courses[0]?.id || '',
  classroomWeekIdx: 0,
  teacherLoggedIn: false,
  teacherTab: 'courses',
  editorCourseId: db.courses[0]?.id || '',
  editorWeekIdx: 0,
  gradeCourseId: db.courses[0]?.id || '',
  attCourseId: db.courses[0]?.id || '',
  attWeekIdx: 0,
  heroFormulaIdx: 0
};

const HERO_FORMULAS = [
  "\\int_a^b f'(x)\\,dx = f(b) - f(a) \\quad\\cdot\\quad \\lim_{x\\to 0}\\frac{\\sin x}{x}=1",
  '\\sum_{n=1}^{\\infty} \\frac{1}{n^2} = \\frac{\\pi^2}{6} \\quad\\cdot\\quad e^{i\\pi} + 1 = 0',
  '\\text{Proy}_{\\vec{v}}\\vec{u} = \\left(\\frac{\\vec{u}\\cdot\\vec{v}}{\\|\\vec{v}\\|^2}\\right)\\vec{v}',
  'f\'(c) = \\frac{f(b)-f(a)}{b-a} \\quad\\cdot\\quad \\det(A - \\lambda I) = 0'
];

function loadAcademyState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.courses) && parsed.courses.length) {
        if (!parsed.grades) parsed.grades = {};
        if (!parsed.notices) parsed.notices = [];
        if (!parsed.reportConfig) parsed.reportConfig = getInitialSeedData().reportConfig;
        return parsed;
      }
    }
  } catch {}
  return getInitialSeedData();
}

function saveAcademyState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    showMitagiToast('Archivo muy pesado para caché local; usa enlace Drive.');
  }
}

function showMitagiToast(msg) {
  const el = document.getElementById('mitagiToast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showMitagiToast._t);
  showMitagiToast._t = setTimeout(() => el.classList.add('hidden'), 2800);
}

function triggerCardReveal(elOrId) {
  const el = typeof elOrId === 'string' ? document.getElementById(elOrId) : elOrId;
  if (!el) return;
  el.classList.remove('card-reveal-enter');
  void el.offsetWidth;
  el.classList.add('card-reveal-enter');
}

// ==================== TEMA CLARO / OSCURO / AUTO ====================
const mitagiDarkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

function applyMitagiTheme() {
  const mode = localStorage.getItem('dc_mitagi_theme') || 'auto';
  const isDark = mode === 'dark' || (mode === 'auto' && mitagiDarkQuery && mitagiDarkQuery.matches);
  document.body.classList.toggle('theme-dark', Boolean(isDark));
  const btn = document.getElementById('mitagiThemeBtn');
  if (btn) {
    const icon = mode === 'dark' ? 'fa-moon text-sky-300' : (mode === 'light' ? 'fa-sun text-amber-300' : 'fa-circle-half-stroke text-cyan-300');
    const lbl = mode === 'dark' ? 'Oscuro' : (mode === 'light' ? 'Claro' : 'Auto');
    btn.innerHTML = `<i class="fa-solid ${icon}"></i><span class="hidden sm:inline">${lbl}</span>`;
  }
}

function cycleMitagiTheme() {
  const order = ['auto', 'light', 'dark'];
  const cur = localStorage.getItem('dc_mitagi_theme') || 'auto';
  const next = order[(order.indexOf(cur) + 1) % order.length];
  localStorage.setItem('dc_mitagi_theme', next);
  applyMitagiTheme();
  const labels = { auto: 'Tema automático', light: 'Modo claro activado', dark: 'Modo oscuro activado' };
  showMitagiToast(labels[next]);
}

if (mitagiDarkQuery && mitagiDarkQuery.addEventListener) {
  mitagiDarkQuery.addEventListener('change', () => {
    if ((localStorage.getItem('dc_mitagi_theme') || 'auto') === 'auto') applyMitagiTheme();
  });
}

// ==================== MODO ENFOQUE (ANCHO COMPLETO DESKTOP) ====================
function syncMitagiFocusBtns() {
  const collapsed = document.body.classList.contains('sidebar-collapsed');
  document.querySelectorAll('.toggle-focus-btn').forEach(btn => {
    btn.innerHTML = collapsed
      ? '<i class="fa-solid fa-compress text-[#1d4ed8]"></i><span>Mostrar menú</span>'
      : '<i class="fa-solid fa-expand text-[#1d4ed8]"></i><span>Ancho completo</span>';
  });
}

function toggleMitagiSidebarFocus() {
  document.body.classList.toggle('sidebar-collapsed');
  const collapsed = document.body.classList.contains('sidebar-collapsed');
  try { localStorage.setItem('dc_mitagi_sidebar_collapsed', collapsed ? '1' : '0'); } catch {}
  syncMitagiFocusBtns();
}

// ==================== RECIENTES Y PORTAL FLIP DE VIÑETAS ====================
const MITAGI_RECENTS_KEY = 'mitagi_recents_v2';
let lastVignetteTrigger = null;
let vignetteCloseTimer = null;

function pushMitagiRecent(courseId, weekIdx, label) {
  if (!courseId || !label) return;
  let list = [];
  try { list = JSON.parse(localStorage.getItem(MITAGI_RECENTS_KEY) || '[]'); } catch {}
  if (!Array.isArray(list)) list = [];
  list = list.filter(r => !(r.courseId === courseId && Number(r.weekIdx) === Number(weekIdx)));
  list.unshift({ courseId, weekIdx: Number(weekIdx) || 0, label: String(label).slice(0, 75) });
  try { localStorage.setItem(MITAGI_RECENTS_KEY, JSON.stringify(list.slice(0, 4))); } catch {}
}

function renderMitagiRecents() {
  const wrap = document.getElementById('mitagiVignetteRecents');
  const grid = document.getElementById('mitagiVignetteRecentsGrid');
  if (!wrap || !grid) return;
  let list = [];
  try { list = JSON.parse(localStorage.getItem(MITAGI_RECENTS_KEY) || '[]'); } catch {}
  if (!Array.isArray(list) || !list.length) {
    wrap.classList.add('hidden');
    grid.innerHTML = '';
    return;
  }
  grid.innerHTML = list.map(r => `
    <button type="button" onclick="jumpToCourseWeek('${esc(r.courseId)}', ${Number(r.weekIdx)})" class="dc-recent-chip">
      <div class="min-w-0">
        <span class="block font-mono-tech text-[11px] text-sky-300">RECIENTE</span>
        <span class="block text-sm font-semibold truncate">${esc(r.label)}</span>
      </div>
      <i class="fa-solid fa-clock-rotate-left text-xs text-sky-300 shrink-0"></i>
    </button>
  `).join('');
  wrap.classList.remove('hidden');
}

function refreshMitagiVignetteCounts() {
  const totalWeeks = db.courses.reduce((s, c) => s + (c.weeks?.length || 0), 0);
  const stu = db.students.find(s => s.id === uiState.studentId) || db.students[0];
  const setTxt = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };

  setTxt('vigCountCourses', `${db.courses.length} curso(s) activos`);
  setTxt('vigCountWeeks', `${totalWeeks} semana(s) disponibles`);
  if (stu) {
    const c = db.courses.find(x => stu.courses.includes(x.id)) || db.courses[0];
    const gSum = c ? computeStudentGradeSummary(c, stu.id) : { average: null };
    const aSum = c ? computeStudentAttendanceSummary(c, stu.id) : { pct: null };
    setTxt('vigCountMyAvg', gSum.average !== null ? `${c.code}: Prom. ${gSum.average}` : 'Ver promedios 0–20');
    setTxt('vigCountMyAtt', aSum.pct !== null ? `${c.code}: ${aSum.pct}% asistencia` : 'Ver historial');
  }
  setTxt('vigAdmCourses', `${db.courses.length} curso(s) configurados`);
  setTxt('vigAdmWeeks', `${totalWeeks} módulo(s) editables`);
  setTxt('vigAdmGrades', `${db.students.length} alumno(s) en actas`);
  setTxt('vigAdmAtt', `Mínimo ${db.reportConfig?.minPercent ?? 70}% definido`);
  setTxt('vigAdmStudents', `${db.students.length} alumnos • ${db.notices.length} avisos`);
}

function applyPortalClip(portal, triggerEl) {
  const el = triggerEl && triggerEl.getBoundingClientRect ? triggerEl : null;
  if (!el) {
    portal.style.setProperty('--clip-top', '16px');
    portal.style.setProperty('--clip-right', '16px');
    portal.style.setProperty('--clip-bottom', '84%');
    portal.style.setProperty('--clip-left', '16px');
    portal.style.setProperty('--clip-radius', '14px');
    return;
  }
  const rect = el.getBoundingClientRect();
  const vw = window.innerWidth || document.documentElement.clientWidth;
  const vh = window.innerHeight || document.documentElement.clientHeight;
  portal.style.setProperty('--clip-top', `${Math.max(0, Math.round(rect.top))}px`);
  portal.style.setProperty('--clip-right', `${Math.max(0, Math.round(vw - rect.right))}px`);
  portal.style.setProperty('--clip-bottom', `${Math.max(0, Math.round(vh - rect.bottom))}px`);
  portal.style.setProperty('--clip-left', `${Math.max(0, Math.round(rect.left))}px`);
  portal.style.setProperty('--clip-radius', '14px');
}

function openMitagiVignettes(triggerEl) {
  const portal = document.getElementById('mitagiVignettePortal');
  if (!portal) return;
  if (vignetteCloseTimer) { clearTimeout(vignetteCloseTimer); vignetteCloseTimer = null; }
  lastVignetteTrigger = triggerEl || lastVignetteTrigger;
  refreshMitagiVignetteCounts();
  renderMitagiRecents();
  const search = document.getElementById('mitagiVignetteSearch');
  if (search) search.value = '';
  filterMitagiVignettes('');
  applyPortalClip(portal, lastVignetteTrigger);
  portal.classList.remove('is-hidden', 'is-open');
  document.body.style.overflow = 'hidden';
  void portal.offsetWidth;
  requestAnimationFrame(() => portal.classList.add('is-open'));
  if (window.innerWidth >= 768 && search) setTimeout(() => search.focus(), 180);
}

function closeMitagiVignettes() {
  const portal = document.getElementById('mitagiVignettePortal');
  if (!portal || portal.classList.contains('is-hidden')) return;
  applyPortalClip(portal, lastVignetteTrigger);
  portal.classList.remove('is-open');
  document.body.style.overflow = '';
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  vignetteCloseTimer = setTimeout(() => {
    portal.classList.add('is-hidden');
    vignetteCloseTimer = null;
  }, reduced ? 0 : 360);
}

function filterMitagiVignettes(rawQuery) {
  const q = String(rawQuery || '').trim().toLowerCase();
  document.querySelectorAll('#mitagiVignettePortal .dc-flip-tile').forEach(tile => {
    if (!q) { tile.style.display = ''; return; }
    const hay = `${tile.getAttribute('data-vlabel') || ''} ${tile.textContent || ''}`.toLowerCase();
    tile.style.display = hay.includes(q) ? '' : 'none';
  });

  const wrap = document.getElementById('mitagiVignetteQuickResults');
  const grid = document.getElementById('mitagiVignetteQuickGrid');
  if (!wrap || !grid) return;
  if (q.length < 2) { wrap.classList.add('hidden'); grid.innerHTML = ''; return; }

  const hits = [];
  db.courses.forEach(c => {
    if (`${c.name} ${c.code}`.toLowerCase().includes(q)) {
      hits.push(`
        <button type="button" onclick="jumpToCourseWeek('${esc(c.id)}', 0)"
          class="text-left px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center justify-between gap-2">
          <div class="min-w-0">
            <span class="block font-mono-tech text-[11px] text-sky-300">CURSO · ${esc(c.code)}</span>
            <span class="block text-sm font-semibold truncate">${esc(c.name)}</span>
          </div>
          <i class="fa-solid fa-arrow-right text-xs text-sky-300 shrink-0"></i>
        </button>`);
    }
    (c.weeks || []).forEach((w, idx) => {
      if (`${w.label} ${w.title}`.toLowerCase().includes(q) && hits.length < 6) {
        hits.push(`
          <button type="button" onclick="jumpToCourseWeek('${esc(c.id)}', ${idx})"
            class="text-left px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center justify-between gap-2">
            <div class="min-w-0">
              <span class="block font-mono-tech text-[11px] text-amber-300">${esc(c.code)} · ${esc(w.label)}</span>
              <span class="block text-sm font-semibold truncate">${esc(w.title)}</span>
            </div>
            <i class="fa-solid fa-arrow-right text-xs text-amber-300 shrink-0"></i>
          </button>`);
      }
    });
  });

  if (!hits.length) { wrap.classList.add('hidden'); grid.innerHTML = ''; return; }
  grid.innerHTML = hits.slice(0, 6).join('');
  wrap.classList.remove('hidden');
}

function vignetteJump(view, subTab) {
  closeMitagiVignettes();
  if (view === 'teacher' && subTab) uiState.teacherTab = subTab;
  if (view === 'student' && subTab) uiState.studentTab = subTab;
  switchAppView(view);
}

function jumpToCourseWeek(courseId, weekIdx) {
  closeMitagiVignettes();
  enterCourseClassroom(courseId, weekIdx);
}

// ==================== NAVEGACIÓN PRINCIPAL ====================
function switchAppView(view) {
  uiState.view = view;
  document.getElementById('viewLanding').classList.toggle('hidden', view !== 'landing');
  document.getElementById('viewStudent').classList.toggle('hidden', view !== 'student');
  document.getElementById('viewTeacher').classList.toggle('hidden', view !== 'teacher');

  [['navBtnLanding', 'landing'], ['navBtnStudent', 'student'], ['navBtnTeacher', 'teacher']].forEach(([id, v]) => {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.classList.toggle('active', view === v);
    btn.classList.toggle('text-slate-200', view !== v);
  });

  if (view === 'landing') renderPublicLanding();
  if (view === 'student') renderStudentPortal();
  if (view === 'teacher') renderTeacherPortal();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderAllActiveViews() {
  if (uiState.view === 'landing') renderPublicLanding();
  if (uiState.view === 'student') renderStudentPortal();
  if (uiState.view === 'teacher') renderTeacherPortal();
}

function enterCourseClassroom(courseId, weekIdx = 0) {
  if (courseId && db.courses.some(c => c.id === courseId)) {
    uiState.classroomCourseId = courseId;
  } else if (!db.courses.some(c => c.id === uiState.classroomCourseId)) {
    uiState.classroomCourseId = db.courses[0]?.id || '';
  }
  uiState.classroomWeekIdx = Number(weekIdx) || 0;
  uiState.studentTab = 'classroom';
  switchAppView('student');
}

// ==================== VISTA 1: PORTADA PÚBLICA ====================
function cycleHeroFormula() {
  uiState.heroFormulaIdx = (uiState.heroFormulaIdx + 1) % HERO_FORMULAS.length;
  renderLatexInto(document.getElementById('heroMathPreview'), HERO_FORMULAS[uiState.heroFormulaIdx]);
}

function renderPublicLanding() {
  document.getElementById('brandTitleNav').textContent = CONFIG.nombreAcademia;
  document.getElementById('brandSubNav').textContent = CONFIG.subtitulo;
  document.getElementById('topCycleBanner').textContent = CONFIG.cicloBanner;
  document.getElementById('footerBrandName').textContent = `${CONFIG.nombreAcademia} — ${CONFIG.subtitulo}`;

  const totalWeeks = db.courses.reduce((s, c) => s + (c.weeks?.length || 0), 0);
  document.getElementById('statCoursesCount').textContent = String(db.courses.length);
  document.getElementById('statTopicsCount').textContent = String(totalWeeks);
  document.getElementById('statStudentsCount').textContent = String(db.students.length);

  renderLatexInto(document.getElementById('heroMathPreview'), HERO_FORMULAS[uiState.heroFormulaIdx]);

  const routeEl = document.getElementById('heroRouteList');
  if (routeEl) {
    routeEl.innerHTML = db.courses.slice(0, 3).map((c, idx) => `
      <div class="py-3 flex items-center justify-between gap-2">
        <div class="flex items-center gap-2.5 min-w-0">
          <span class="w-7 h-7 rounded-lg bg-sky-500/20 text-sky-300 font-bold flex items-center justify-center tabular-nums shrink-0">0${idx + 1}</span>
          <div class="min-w-0">
            <p class="font-bold text-white truncate">${esc(c.name)}</p>
            <p class="text-xs text-slate-300 truncate">${esc(c.level || '')}</p>
          </div>
        </div>
        <span class="text-emerald-300 font-bold text-xs tabular-nums shrink-0">${c.weeks?.length || 0} sem.</span>
      </div>
    `).join('');
  }

  const q = (document.getElementById('publicCourseSearch')?.value || '').trim().toLowerCase();
  const visible = q
    ? db.courses.filter(c => `${c.name} ${c.code} ${c.description}`.toLowerCase().includes(q))
    : db.courses;

  const grid = document.getElementById('publicCoursesGrid');
  if (!grid) return;
  if (!visible.length) {
    grid.innerHTML = '<div class="col-span-full mitagi-card p-8 text-center text-sm text-slate-600">No se encontraron cursos con ese filtro.</div>';
    return;
  }

  grid.innerHTML = visible.map(c => {
    const wkCount = (c.weeks || []).length;
    const vidCount = (c.weeks || []).filter(w => Boolean(extractYoutubeEmbedId(w.youtubeUrl))).length;
    const evalCount = (c.evalSchema || []).length;
    const sampleTopics = (c.weeks || []).slice(0, 3).map(w => `${w.label}: ${w.title}`);

    const headerBg = c.accent && c.accent.startsWith('bg-') ? c.accent : 'bg-[#0a1628]';
    return `
      <article class="mitagi-card overflow-hidden flex flex-col justify-between">
        <div>
          <div class="p-6 ${esc(headerBg)} text-white space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="px-2.5 py-0.5 rounded-lg bg-white/15 font-mono-tech text-xs font-bold">${esc(c.code)}</span>
              <span class="px-3 py-0.5 rounded-full bg-emerald-700 text-white text-xs font-bold">${wkCount} ${esc(c.weekPrefix || 'Semanas')}</span>
            </div>
            <h3 class="font-display font-bold text-2xl leading-tight">${esc(c.name)}</h3>
            <p class="text-xs text-slate-200 font-medium">${esc(c.level || 'Ciclo Universitario')}</p>
          </div>

          <div class="p-6 space-y-4">
            <p class="text-sm text-slate-600 leading-relaxed">${esc(c.description)}</p>
            <div class="flex flex-wrap gap-3 text-xs font-bold text-slate-700">
              <span><i class="fa-brands fa-youtube text-red-600 mr-1"></i>${vidCount} videos</span>
              <span><i class="fa-solid fa-award text-[#1d4ed8] mr-1"></i>${evalCount} evaluaciones</span>
              <span><i class="fa-solid fa-user-tie text-slate-700 mr-1"></i>${esc(c.teacher || 'Docente MITAGI')}</span>
            </div>
            <div class="pt-3 border-t border-slate-200 space-y-1">
              <span class="text-xs font-bold uppercase tracking-wider text-slate-600 block">Primeros módulos:</span>
              ${sampleTopics.map(t => `<p class="text-xs text-slate-700 truncate">• ${esc(t)}</p>`).join('')}
            </div>
          </div>
        </div>
        <div class="px-6 pb-6 flex flex-wrap items-center justify-between gap-3">
          <span class="text-xs text-slate-600 font-semibold"><i class="fa-regular fa-clock mr-1"></i>${esc(c.schedule || 'Acceso 24/7')}</span>
          <button type="button" onclick="enterCourseClassroom('${esc(c.id)}', 0)"
            class="px-5 py-2.5 rounded-full bg-[#0a1628] hover:bg-[#1d4ed8] text-white text-xs font-bold inline-flex items-center gap-2 transition">
            <span>Entrar al Curso</span><i class="fa-solid fa-arrow-right text-xs"></i>
          </button>
        </div>
      </article>
    `;
  }).join('');
}

function openFreeSignupModal() {
  const sel = document.getElementById('pubRegCourse');
  if (sel) sel.innerHTML = db.courses.map(c => `<option value="${esc(c.id)}">${esc(c.code)} — ${esc(c.name)}</option>`).join('');
  document.getElementById('freeSignupModal')?.classList.remove('hidden');
}

function closeFreeSignupModal() {
  document.getElementById('freeSignupModal')?.classList.add('hidden');
}

function submitPublicFreeSignup() {
  const name = document.getElementById('pubRegName').value.trim();
  const uni = document.getElementById('pubRegUni').value.trim();
  const phone = document.getElementById('pubRegPhone').value.trim();
  const courseId = document.getElementById('pubRegCourse').value || db.courses[0]?.id;
  if (!name) return;

  const newStu = {
    id: makeId('st'),
    name,
    code: String(Math.floor(20260000 + Math.random() * 8999)),
    uni: uni || 'Por definir',
    phone,
    courses: courseId ? [courseId] : []
  };
  db.students.unshift(newStu);
  uiState.studentId = newStu.id;
  saveAcademyState();
  closeFreeSignupModal();
  document.getElementById('pubRegName').value = '';
  document.getElementById('pubRegUni').value = '';
  document.getElementById('pubRegPhone').value = '';
  showMitagiToast(`¡Bienvenido ${name}! Ya estás registrado en el portal.`);
  enterCourseClassroom(courseId, 0);
}

// ==================== VISTA 2: PORTAL DEL ESTUDIANTE ====================
function renderStudentPortal() {
  const sel = document.getElementById('studentProfileSelect');
  if (sel) {
    sel.innerHTML = db.students.map(s => `<option value="${esc(s.id)}">${esc(s.name)} (${esc(s.code)})</option>`).join('');
    if (!db.students.some(s => s.id === uiState.studentId)) uiState.studentId = db.students[0]?.id || '';
    sel.value = uiState.studentId;
  }
  const activeStu = db.students.find(s => s.id === uiState.studentId);
  const sideName = document.getElementById('sidebarStudentName');
  if (sideName) sideName.textContent = activeStu ? activeStu.name : 'Estudiante';

  switchStudentSubTab(uiState.studentTab || 'classroom');
}

function onStudentProfileChange(stuId) {
  uiState.studentId = stuId;
  renderStudentPortal();
}

function switchStudentSubTab(tab) {
  uiState.studentTab = tab;
  ['classroom', 'grades', 'attendance', 'notices'].forEach(k => {
    document.getElementById(`stTab${k[0].toUpperCase() + k.slice(1)}`)?.classList.toggle('hidden', k !== tab);
    document.getElementById(`stNav${k[0].toUpperCase() + k.slice(1)}`)?.classList.toggle('is-active', k === tab);
  });
  if (tab === 'classroom') renderStudentClassroom();
  if (tab === 'grades') renderStudentGradesTab();
  if (tab === 'attendance') renderStudentAttendanceTab();
  if (tab === 'notices') renderStudentNoticesTab();
}

function renderStudentClassroom() {
  if (!db.courses.length) return;
  if (!db.courses.some(c => c.id === uiState.classroomCourseId)) uiState.classroomCourseId = db.courses[0].id;
  const course = db.courses.find(c => c.id === uiState.classroomCourseId) || db.courses[0];
  const weeks = course.weeks || [];
  if (uiState.classroomWeekIdx >= weeks.length) uiState.classroomWeekIdx = Math.max(0, weeks.length - 1);

  const pillsEl = document.getElementById('classroomCoursePills');
  if (pillsEl) {
    pillsEl.innerHTML = db.courses.map(c => {
      const act = c.id === course.id;
      return `<button type="button" onclick="selectClassroomCourse('${esc(c.id)}')"
        class="px-3.5 py-1.5 rounded-full text-xs font-bold transition ${act ? 'bg-[#1d4ed8] text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-800'}">
        ${esc(c.code)} • ${esc(c.name)}
      </button>`;
    }).join('');
  }

  document.getElementById('sidebarCourseName').textContent = course.name;
  document.getElementById('sidebarTeacherInfo').textContent = `${course.teacher || 'Docente MITAGI'} • ${course.schedule || ''}`;
  document.getElementById('sidebarWeekCountBadge').textContent = `${weeks.length} temas`;

  const doneIds = db.completedWeeks[course.id] || [];
  const pct = weeks.length ? Math.round((doneIds.length / weeks.length) * 100) : 0;
  document.getElementById('studentProgressLabel').textContent = `${doneIds.length} / ${weeks.length} (${pct}%)`;
  document.getElementById('studentProgressBar').style.width = `${pct}%`;

  const sideList = document.getElementById('weeksSidebarList');
  if (sideList) {
    sideList.innerHTML = weeks.map((w, idx) => {
      const act = idx === uiState.classroomWeekIdx;
      const done = doneIds.includes(w.id);
      return `
        <button type="button" onclick="selectClassroomWeek(${idx})"
          class="week-item-btn w-full text-left px-3 py-2.5 flex items-center justify-between gap-2 ${act ? 'active' : ''}">
          <div class="min-w-0">
            <span class="block font-mono-tech text-[11px] font-bold ${act ? 'week-sub-muted' : 'text-[#1d4ed8]'}">${esc(w.label)}</span>
            <span class="block text-xs font-semibold truncate">${esc(w.title)}</span>
          </div>
          ${done ? '<i class="fa-solid fa-circle-check text-emerald-500 text-xs shrink-0"></i>' : ''}
        </button>`;
    }).join('');
  }

  const wk = weeks[uiState.classroomWeekIdx];
  if (!wk) return;
  pushMitagiRecent(course.id, uiState.classroomWeekIdx, `${course.code} • ${wk.label}: ${wk.title}`);

  document.getElementById('activeWeekBadge').textContent = wk.label;
  document.getElementById('activeWeekStatusChip').textContent =
    wk.status === 'upcoming' ? 'Próximamente' : (wk.status === 'draft' ? 'Borrador' : 'Publicado');
  document.getElementById('activeWeekTitle').textContent = wk.title;
  document.getElementById('activeWeekSummary').textContent = wk.summary || 'Sin resumen registrado.';
  renderLatexInto(document.getElementById('activeWeekFormula'), wk.formula);

  const isDone = doneIds.includes(wk.id);
  const btnDone = document.getElementById('btnToggleWeekDone');
  if (btnDone) {
    btnDone.className = isDone
      ? 'px-4 py-2 rounded-full bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1.5 transition'
      : 'px-4 py-2 rounded-full border border-slate-300 hover:border-emerald-600 text-xs font-bold inline-flex items-center gap-1.5 transition';
    btnDone.innerHTML = isDone
      ? '<i class="fa-solid fa-circle-check"></i><span>Completada</span>'
      : '<i class="fa-regular fa-circle-check"></i><span>Marcar completada</span>';
  }

  const ytId = extractYoutubeEmbedId(wk.youtubeUrl);
  const vidBox = document.getElementById('activeVideoContainer');
  if (vidBox) {
    vidBox.innerHTML = ytId
      ? `<iframe src="https://www.youtube.com/embed/${esc(ytId)}?rel=0" title="${esc(wk.title)}" allowfullscreen loading="lazy"></iframe>`
      : `<div class="yt-placeholder flex flex-col items-center justify-center text-slate-300 p-6 text-center space-y-2">
           <i class="fa-brands fa-youtube text-4xl text-red-500/80"></i>
           <p class="text-xs font-semibold">Clase pendiente de enlace YouTube. El docente puede agregarlo desde Intranet Admin.</p>
         </div>`;
  }

  const matGrid = document.getElementById('activeWeekMaterialsGrid');
  if (matGrid) {
    const resList = Array.isArray(wk.resources) ? wk.resources : [];
    matGrid.innerHTML = resList.length
      ? resList.map(r => `
          <button type="button" onclick="openResourceItem('${esc(course.id)}', '${esc(wk.id)}', '${esc(r.id)}')"
            class="text-left p-3.5 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 transition flex items-center justify-between gap-2">
            <div class="min-w-0">
              <span class="block text-[11px] font-bold text-[#1d4ed8]">${esc(r.kind || 'Material')}</span>
              <span class="block text-xs font-semibold text-slate-900 truncate">${esc(r.title)}</span>
            </div>
            <i class="fa-solid fa-arrow-up-right-from-square text-xs text-slate-500 shrink-0"></i>
          </button>`).join('')
      : '<p class="col-span-full text-xs text-slate-500">Sin materiales adjuntos en esta semana.</p>';
  }

  const examsEl = document.getElementById('courseExamsList');
  if (examsEl) {
    examsEl.innerHTML = (course.exams || []).length
      ? course.exams.map(ex => `
          <div class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <span class="font-semibold truncate">${esc(ex.title)}</span>
            ${ex.url
              ? `<a href="${esc(ex.url)}" target="_blank" rel="noopener" class="px-3 py-1 rounded-full bg-[#1d4ed8] text-white text-[11px] font-bold shrink-0">Abrir</a>`
              : `<span class="text-[11px] text-slate-500 shrink-0">En preparación</span>`}
          </div>`).join('')
      : '<p class="text-xs text-slate-500">Sin exámenes publicados aún.</p>';
  }

  const noteKey = `${course.id}:${wk.id}`;
  const noteArea = document.getElementById('studentWeekNotes');
  if (noteArea) noteArea.value = (db.studentNotes || {})[noteKey] || '';
}

function selectClassroomCourse(courseId) {
  uiState.classroomCourseId = courseId;
  uiState.classroomWeekIdx = 0;
  renderStudentClassroom();
  triggerCardReveal('studentWeekDetailCol');
}

function selectClassroomWeek(idx) {
  uiState.classroomWeekIdx = idx;
  renderStudentClassroom();
  triggerCardReveal('studentWeekDetailCol');
}

function stepWeek(delta) {
  const course = db.courses.find(c => c.id === uiState.classroomCourseId);
  if (!course) return;
  const next = Math.max(0, Math.min((course.weeks?.length || 1) - 1, uiState.classroomWeekIdx + delta));
  selectClassroomWeek(next);
}

function toggleCurrentWeekCompleted() {
  const course = db.courses.find(c => c.id === uiState.classroomCourseId);
  const wk = course?.weeks?.[uiState.classroomWeekIdx];
  if (!course || !wk) return;
  const list = db.completedWeeks[course.id] || [];
  if (list.includes(wk.id)) db.completedWeeks[course.id] = list.filter(id => id !== wk.id);
  else db.completedWeeks[course.id] = [...list, wk.id];
  saveAcademyState();
  renderStudentClassroom();
}

function saveStudentWeekNote() {
  const course = db.courses.find(c => c.id === uiState.classroomCourseId);
  const wk = course?.weeks?.[uiState.classroomWeekIdx];
  if (!course || !wk) return;
  db.studentNotes[`${course.id}:${wk.id}`] = document.getElementById('studentWeekNotes').value;
  saveAcademyState();
}

function openResourceItem(courseId, weekId, resId) {
  const c = db.courses.find(x => x.id === courseId);
  const w = c?.weeks?.find(x => x.id === weekId);
  const r = w?.resources?.find(x => x.id === resId);
  if (!r) return;
  if (r.url) {
    window.open(r.url, '_blank', 'noopener');
    return;
  }
  showMitagiToast(`"${r.title}" aún no tiene archivo subido. Agrégalo en Intranet Admin.`);
}

function askTeacherAboutTopic() {
  const c = db.courses.find(x => x.id === uiState.classroomCourseId);
  const w = c?.weeks?.[uiState.classroomWeekIdx];
  const txt = encodeURIComponent(`Hola profesor MITAGI, tengo una duda sobre ${c?.name || ''} (${w?.label || ''}: ${w?.title || ''}).`);
  window.open(`https://wa.me/${CONFIG.whatsappDocente}?text=${txt}`, '_blank', 'noopener');
}

function renderStudentGradesTab() {
  const box = document.getElementById('studentGradesBoleta');
  const stu = db.students.find(s => s.id === uiState.studentId);
  if (!box || !stu) return;
  const enrolled = db.courses.filter(c => (stu.courses || []).includes(c.id));

  box.innerHTML = `
    <div class="flex flex-wrap items-start justify-between gap-3 pb-4 border-b-2 border-slate-900">
      <div>
        <span class="font-mono-tech text-[11px] font-bold text-[#1d4ed8]">MITAGI • BOLETA DE CALIFICACIONES</span>
        <h3 class="font-display text-xl font-bold text-slate-900">${esc(stu.name)}</h3>
        <p class="text-xs text-slate-600">Código: ${esc(stu.code || '—')} · Universidad: ${esc(stu.uni || '—')}</p>
      </div>
      <span class="font-mono-tech text-xs text-slate-600">Escala Vigesimal 0–20</span>
    </div>
    ${enrolled.map(c => {
      const sum = computeStudentGradeSummary(c, stu.id);
      const entry = ((db.grades[c.id] || {})[stu.id]) || { scores: {}, note: '' };
      const badge = sum.status === 'Aprobado' ? 'bg-emerald-100 text-emerald-800'
        : sum.status === 'En riesgo' ? 'bg-amber-100 text-amber-800'
        : sum.status === 'Desaprobado' ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700';
      return `
        <div class="p-4 rounded-xl border border-slate-200 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span class="font-mono-tech text-[11px] font-bold text-[#1d4ed8]">${esc(c.code)}</span>
              <h4 class="font-display font-bold text-base text-slate-900">${esc(c.name)}</h4>
            </div>
            <div class="flex items-center gap-2">
              <span class="font-mono-tech text-lg font-bold text-slate-900">${sum.average === null ? '—' : sum.average}</span>
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ${badge}">${esc(sum.status)}</span>
            </div>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
            ${(c.evalSchema || []).map(ev => `
              <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <span class="block text-[11px] text-slate-600">${esc(ev.name)} (${ev.weight}%)</span>
                <strong class="font-mono-tech text-base text-slate-900">${entry.scores?.[ev.id] ?? '—'}</strong>
              </div>`).join('')}
          </div>
          ${sum.note ? `<p class="text-xs text-slate-600">Observación docente: <strong>${esc(sum.note)}</strong></p>` : ''}
        </div>`;
    }).join('') || '<p class="text-sm text-slate-500">Este estudiante aún no está inscrito en ningún curso.</p>'}
  `;
}

function renderStudentAttendanceTab() {
  const box = document.getElementById('studentAttendanceCards');
  const stu = db.students.find(s => s.id === uiState.studentId);
  if (!box || !stu) return;
  const enrolled = db.courses.filter(c => (stu.courses || []).includes(c.id));

  box.innerHTML = enrolled.map(c => {
    const s = computeStudentAttendanceSummary(c, stu.id);
    const badge = s.status === 'Habilitado' ? 'bg-emerald-100 text-emerald-800'
      : s.status === 'En riesgo' ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700';
    return `
      <div class="mitagi-card p-5 space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span class="font-mono-tech text-[11px] font-bold text-[#1d4ed8]">${esc(c.code)}</span>
            <h3 class="font-display font-bold text-lg text-slate-900">${esc(c.name)}</h3>
          </div>
          <div class="flex items-center gap-2">
            <span class="font-mono-tech text-xl font-bold">${s.pct === null ? '—' : `${s.pct}%`}</span>
            <span class="px-3 py-0.5 rounded-full text-[11px] font-bold ${badge}">${esc(s.status)}</span>
          </div>
        </div>
        <div class="flex flex-wrap gap-2">
          ${(c.weeks || []).map(w => {
            const v = ((db.attendance[c.id] || {})[w.id] || {})[stu.id] || '—';
            const cls = v === 'P' ? 'bg-emerald-100 text-emerald-800'
              : v === 'T' ? 'bg-amber-100 text-amber-800'
              : v === 'J' ? 'bg-sky-100 text-sky-800'
              : v === 'F' ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-600';
            return `<span class="px-2.5 py-1 rounded-lg text-[11px] font-mono-tech font-bold ${cls}">${esc(w.label)}: ${esc(v)}</span>`;
          }).join('')}
        </div>
      </div>`;
  }).join('') || '<p class="text-sm text-slate-500">Sin cursos asignados.</p>';
}

function renderStudentNoticesTab() {
  const box = document.getElementById('studentNoticesList');
  if (!box) return;
  box.innerHTML = (db.notices || []).map(n => `
    <article class="mitagi-card p-5 space-y-2">
      <div class="flex items-center justify-between text-[11px] font-mono-tech text-slate-500">
        <span class="text-[#1d4ed8] font-bold">${esc(n.courseName || 'MITAGI')}</span>
        <span>${esc(n.date || '')}</span>
      </div>
      <h3 class="font-display font-bold text-base text-slate-900">${esc(n.title)}</h3>
      <p class="text-xs text-slate-600 leading-relaxed">${esc(n.body)}</p>
    </article>`).join('') || '<p class="text-xs text-slate-500">No hay avisos publicados.</p>';
}

// ==================== VISTA 3: INTRANET ADMIN & DOCENTE ====================
function renderTeacherPortal() {
  document.getElementById('teacherLoginCard').classList.toggle('hidden', uiState.teacherLoggedIn);
  document.getElementById('teacherWorkspace').classList.toggle('hidden', !uiState.teacherLoggedIn);
  if (uiState.teacherLoggedIn) switchTeacherTab(uiState.teacherTab || 'courses');
}

function submitTeacherLogin() {
  const u = document.getElementById('tLoginUser').value.trim();
  const p = document.getElementById('tLoginPass').value.trim();
  const err = document.getElementById('tLoginError');
  if (u === CONFIG.usuarioDocente && p === CONFIG.claveDocente) {
    err.classList.add('hidden');
    uiState.teacherLoggedIn = true;
    renderTeacherPortal();
    showMitagiToast('Bienvenido a la Intranet Admin MITAGI.');
  } else {
    err.textContent = 'Credenciales inválidas. Usa docente@mitagi.edu.pe / MITAGI2026.';
    err.classList.remove('hidden');
  }
}

function logoutTeacher() {
  uiState.teacherLoggedIn = false;
  renderTeacherPortal();
}

function switchTeacherTab(tab) {
  uiState.teacherTab = tab;
  const map = {
    courses: ['Courses', 'Creador de Cursos Personalizados'],
    weeks: ['Weeks', 'Constructor de Semanas & Materiales'],
    grades: ['Grades', 'Sistema de Notas (0–20)'],
    attendance: ['Attendance', 'Asistencia & Reporte Configurable'],
    admin: ['Admin', 'Alumnado, Avisos & Respaldo JSON']
  };
  Object.keys(map).forEach(k => {
    const [suffix] = map[k];
    document.getElementById(`teacherTab${suffix}`)?.classList.toggle('hidden', k !== tab);
    document.getElementById(`tTabBtn${suffix}`)?.classList.toggle('is-active', k === tab);
  });
  const titleEl = document.getElementById('adminCurrentSectionTitle');
  if (titleEl && map[tab]) titleEl.textContent = map[tab][1];

  if (tab === 'courses') renderTeacherCoursesManager();
  if (tab === 'weeks') renderTeacherWeeksEditor();
  if (tab === 'grades') renderTeacherGradesTab();
  if (tab === 'attendance') renderTeacherAttendanceTab();
  if (tab === 'admin') renderAdminNoticesManager();
}

// --- TAB 1: CREADOR DE CURSOS ---
function renderTeacherCoursesManager() {
  const list = document.getElementById('teacherCoursesManageList');
  if (!list) return;
  list.innerHTML = db.courses.map(c => `
    <div class="mitagi-card p-5 flex flex-wrap items-center justify-between gap-3">
      <div class="min-w-0 flex-1">
        <div class="flex items-center gap-2">
          <span class="px-2 py-0.5 rounded bg-[#0a1628] text-white font-mono-tech text-[11px] font-bold">${esc(c.code)}</span>
          <span class="text-xs font-bold text-[#1d4ed8]">${c.weeks?.length || 0} ${esc(c.weekPrefix || 'Semanas')}</span>
        </div>
        <h4 class="font-display font-bold text-base text-slate-900 mt-1">${esc(c.name)}</h4>
        <p class="text-xs text-slate-600 truncate">${esc(c.teacher)} • ${esc(c.schedule)}</p>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <button type="button" onclick="openCourseInWeekEditor('${esc(c.id)}')" class="px-3 py-1.5 rounded-full bg-[#1d4ed8] text-white text-xs font-bold">Semanas</button>
        <button type="button" onclick="loadCourseIntoEditForm('${esc(c.id)}')" class="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold">Editar</button>
        <button type="button" onclick="deleteCourseById('${esc(c.id)}')" class="px-3 py-1.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold">Quitar</button>
      </div>
    </div>`).join('');
}

function openCourseInWeekEditor(courseId) {
  uiState.editorCourseId = courseId;
  uiState.editorWeekIdx = 0;
  switchTeacherTab('weeks');
}

function loadCourseIntoEditForm(courseId) {
  const c = db.courses.find(x => x.id === courseId);
  if (!c) return;
  document.getElementById('cfEditId').value = c.id;
  document.getElementById('cfName').value = c.name;
  document.getElementById('cfCode').value = c.code;
  document.getElementById('cfTeacher').value = c.teacher || '';
  document.getElementById('cfSchedule').value = c.schedule || '';
  document.getElementById('cfWeekCount').value = c.weeks?.length || 16;
  document.getElementById('cfWeekPrefix').value = c.weekPrefix || 'Semana';
  document.getElementById('cfAccent').value = c.accent || 'from-blue-700 to-blue-900';
  document.getElementById('cfLevel').value = c.level || '';
  document.getElementById('cfDesc').value = c.description || '';
  document.getElementById('courseFormBadge').textContent = 'Editando Curso';
}

function resetCourseForm() {
  document.getElementById('cfEditId').value = '';
  document.getElementById('cfName').value = '';
  document.getElementById('cfCode').value = '';
  document.getElementById('cfTeacher').value = '';
  document.getElementById('cfSchedule').value = '';
  document.getElementById('cfWeekCount').value = '12';
  document.getElementById('cfLevel').value = '';
  document.getElementById('cfDesc').value = '';
  document.getElementById('courseFormBadge').textContent = 'Nuevo Curso';
}

function saveCourseFromForm() {
  const editId = document.getElementById('cfEditId').value.trim();
  const name = document.getElementById('cfName').value.trim();
  const code = document.getElementById('cfCode').value.trim().toUpperCase();
  const teacher = document.getElementById('cfTeacher').value.trim() || 'Docente MITAGI';
  const schedule = document.getElementById('cfSchedule').value.trim() || 'Horario abierto';
  const weekCount = Math.max(1, Math.min(36, Number(document.getElementById('cfWeekCount').value || 12)));
  const weekPrefix = document.getElementById('cfWeekPrefix').value || 'Semana';
  const accent = document.getElementById('cfAccent').value || 'from-blue-700 to-blue-900';
  const level = document.getElementById('cfLevel').value.trim() || 'Ciclo Universitario';
  const description = document.getElementById('cfDesc').value.trim() || 'Curso con módulos personalizados.';
  if (!name || !code) return;

  if (editId) {
    const c = db.courses.find(x => x.id === editId);
    if (c) {
      Object.assign(c, { name, code, teacher, schedule, weekPrefix, accent, level, description });
      showMitagiToast(`Curso "${name}" actualizado.`);
    }
  } else {
    const weeks = Array.from({ length: weekCount }, (_, i) => ({
      id: makeId(`wk${i + 1}`),
      weekNumber: i + 1,
      label: `${weekPrefix} ${i + 1}`,
      title: `Tema de ${weekPrefix} ${i + 1}`,
      summary: 'Descripción y objetivos de esta sesión.',
      formula: 'f(x) = \\text{Por definir}',
      youtubeUrl: '',
      resources: [{ id: makeId('res'), kind: 'Teoría PDF', title: `Material_${i + 1}.pdf`, url: '' }],
      status: 'published'
    }));
    const newId = makeId('crs');
    db.courses.push({
      id: newId, code, name, teacher, schedule, level, accent, weekPrefix,
      passingGrade: 11, evalSchema: defaultEvalSchema(), description, exams: [], weeks
    });
    uiState.editorCourseId = newId;
    showMitagiToast(`Curso "${name}" creado con ${weekCount} ${weekPrefix.toLowerCase()}(s).`);
  }
  saveAcademyState();
  resetCourseForm();
  renderTeacherCoursesManager();
}

function deleteCourseById(courseId) {
  if (db.courses.length <= 1) {
    showMitagiToast('Debe existir al menos un curso en la plataforma.');
    return;
  }
  db.courses = db.courses.filter(c => c.id !== courseId);
  saveAcademyState();
  renderTeacherCoursesManager();
  showMitagiToast('Curso eliminado.');
}

// --- TAB 2: SEMANAS PERSONALIZADAS ---
function renderTeacherWeeksEditor() {
  const sel = document.getElementById('tEditorCourseSelect');
  if (!sel || !db.courses.length) return;
  if (!db.courses.some(c => c.id === uiState.editorCourseId)) uiState.editorCourseId = db.courses[0].id;
  sel.innerHTML = db.courses.map(c => `<option value="${esc(c.id)}">${esc(c.code)} — ${esc(c.name)} (${c.weeks.length})</option>`).join('');
  sel.value = uiState.editorCourseId;

  const course = db.courses.find(c => c.id === uiState.editorCourseId);
  const weeks = course?.weeks || [];
  if (uiState.editorWeekIdx >= weeks.length) uiState.editorWeekIdx = Math.max(0, weeks.length - 1);

  const list = document.getElementById('tEditorWeeksList');
  if (list) {
    list.innerHTML = weeks.map((w, idx) => {
      const act = idx === uiState.editorWeekIdx;
      return `
        <button type="button" onclick="selectTeacherWeekToEdit(${idx})"
          class="w-full text-left px-3 py-2 rounded-xl border text-xs transition flex items-center justify-between gap-2 ${act ? 'bg-[#0a1628] text-white border-[#0a1628]' : 'bg-slate-50 hover:bg-blue-50 border-slate-200 text-slate-800'}">
          <span class="truncate"><strong>${esc(w.label)}:</strong> ${esc(w.title)}</span>
          <span class="font-mono-tech text-[11px] shrink-0">${w.resources?.length || 0} adj.</span>
        </button>`;
    }).join('');
  }

  renderTeacherExamsManageList(course);
  loadWeekIntoTeacherForm(course, uiState.editorWeekIdx);
}

function onTeacherEditorCourseChange() {
  uiState.editorCourseId = document.getElementById('tEditorCourseSelect').value;
  uiState.editorWeekIdx = 0;
  renderTeacherWeeksEditor();
}

function selectTeacherWeekToEdit(idx) {
  uiState.editorWeekIdx = idx;
  renderTeacherWeeksEditor();
}

function loadWeekIntoTeacherForm(course, idx) {
  const wk = course?.weeks?.[idx];
  if (!wk) return;
  document.getElementById('tFormWeekChip').textContent = `${course.code} • ${wk.label}`;
  document.getElementById('twLabel').value = wk.label || '';
  document.getElementById('twTitle').value = wk.title || '';
  document.getElementById('twStatus').value = wk.status || 'published';
  document.getElementById('twSummary').value = wk.summary || '';
  document.getElementById('twYoutubeUrl').value = wk.youtubeUrl || '';
  document.getElementById('twFormula').value = wk.formula || '';
  updateTeacherYoutubePreview();
  updateTeacherFormulaPreview();
  renderWeekResourcesEditor(wk.resources || []);
}

function renderWeekResourcesEditor(resources) {
  const box = document.getElementById('twResourcesList');
  if (!box) return;
  box.innerHTML = resources.map((r, idx) => `
    <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-white border border-slate-200">
      <input type="text" value="${esc(r.kind || 'Material')}" placeholder="Tipo (PDF / Drive)"
        onchange="updateWeekResourceField(${idx}, 'kind', this.value)"
        class="sm:col-span-3 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold">
      <input type="text" value="${esc(r.title || '')}" placeholder="Título visible"
        onchange="updateWeekResourceField(${idx}, 'title', this.value)"
        class="sm:col-span-4 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs">
      <input type="text" value="${esc(r.url || '')}" placeholder="URL Drive / PDF..."
        onchange="updateWeekResourceField(${idx}, 'url', this.value)"
        class="sm:col-span-3 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-mono">
      <div class="sm:col-span-2 flex items-center justify-end gap-1">
        <label class="px-2 py-1.5 rounded-lg bg-blue-50 text-[#1d4ed8] text-[11px] font-bold cursor-pointer" title="Subir PDF local">
          <i class="fa-solid fa-upload"></i>
          <input type="file" accept=".pdf" class="hidden" onchange="uploadWeekResourcePdf(event, ${idx})">
        </label>
        <button type="button" onclick="removeWeekResourceRow(${idx})" class="px-2 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-[11px] font-bold">
          <i class="fa-solid fa-trash"></i>
        </button>
      </div>
    </div>`).join('') || '<p class="text-xs text-slate-500">Sin materiales aún. Pulsa "+ Añadir Material / Link".</p>';
}

function updateWeekResourceField(idx, field, val) {
  const wk = db.courses.find(c => c.id === uiState.editorCourseId)?.weeks?.[uiState.editorWeekIdx];
  if (!wk || !wk.resources[idx]) return;
  wk.resources[idx][field] = val;
  saveAcademyState();
}

function addWeekResourceRow() {
  const wk = db.courses.find(c => c.id === uiState.editorCourseId)?.weeks?.[uiState.editorWeekIdx];
  if (!wk) return;
  if (!Array.isArray(wk.resources)) wk.resources = [];
  wk.resources.push({ id: makeId('res'), kind: 'Guía PDF', title: 'Nuevo material', url: '' });
  saveAcademyState();
  renderWeekResourcesEditor(wk.resources);
}

function removeWeekResourceRow(idx) {
  const wk = db.courses.find(c => c.id === uiState.editorCourseId)?.weeks?.[uiState.editorWeekIdx];
  if (!wk) return;
  wk.resources.splice(idx, 1);
  saveAcademyState();
  renderWeekResourcesEditor(wk.resources);
}

function uploadWeekResourcePdf(event, idx) {
  const file = event?.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const wk = db.courses.find(c => c.id === uiState.editorCourseId)?.weeks?.[uiState.editorWeekIdx];
    if (!wk || !wk.resources[idx]) return;
    wk.resources[idx].title = file.name;
    wk.resources[idx].url = String(reader.result || '');
    saveAcademyState();
    renderWeekResourcesEditor(wk.resources);
    showMitagiToast(`PDF "${file.name}" cargado.`);
  };
  reader.readAsDataURL(file);
}

function addCustomWeekToCourse() {
  const course = db.courses.find(c => c.id === uiState.editorCourseId);
  if (!course) return;
  const num = course.weeks.length + 1;
  course.weeks.push({
    id: makeId(`wk${num}`),
    weekNumber: num,
    label: `${course.weekPrefix || 'Semana'} ${num}`,
    title: `Sesión Personalizada ${num}`,
    summary: 'Contenido personalizado agregado por el administrador.',
    formula: '',
    youtubeUrl: '',
    resources: [],
    status: 'published'
  });
  uiState.editorWeekIdx = course.weeks.length - 1;
  saveAcademyState();
  renderTeacherWeeksEditor();
  showMitagiToast('Nueva semana personalizada añadida.');
}

function moveEditedWeek(delta) {
  const course = db.courses.find(c => c.id === uiState.editorCourseId);
  if (!course) return;
  const i = uiState.editorWeekIdx;
  const j = i + delta;
  if (j < 0 || j >= course.weeks.length) return;
  const [item] = course.weeks.splice(i, 1);
  course.weeks.splice(j, 0, item);
  course.weeks.forEach((w, idx) => { w.weekNumber = idx + 1; });
  uiState.editorWeekIdx = j;
  saveAcademyState();
  renderTeacherWeeksEditor();
}

function duplicateEditedWeek() {
  const course = db.courses.find(c => c.id === uiState.editorCourseId);
  const wk = course?.weeks?.[uiState.editorWeekIdx];
  if (!wk) return;
  const copy = JSON.parse(JSON.stringify(wk));
  copy.id = makeId('wk');
  copy.label = `${wk.label} (Copia)`;
  course.weeks.splice(uiState.editorWeekIdx + 1, 0, copy);
  course.weeks.forEach((w, idx) => { w.weekNumber = idx + 1; });
  uiState.editorWeekIdx++;
  saveAcademyState();
  renderTeacherWeeksEditor();
  showMitagiToast('Semana duplicada.');
}

function deleteEditedWeek() {
  const course = db.courses.find(c => c.id === uiState.editorCourseId);
  if (!course || course.weeks.length <= 1) {
    showMitagiToast('El curso debe tener al menos una semana.');
    return;
  }
  course.weeks.splice(uiState.editorWeekIdx, 1);
  course.weeks.forEach((w, idx) => { w.weekNumber = idx + 1; });
  uiState.editorWeekIdx = Math.max(0, uiState.editorWeekIdx - 1);
  saveAcademyState();
  renderTeacherWeeksEditor();
  showMitagiToast('Semana eliminada.');
}

function saveTeacherWeekChanges() {
  const course = db.courses.find(c => c.id === uiState.editorCourseId);
  const wk = course?.weeks?.[uiState.editorWeekIdx];
  if (!wk) return;
  wk.label = document.getElementById('twLabel').value.trim() || wk.label;
  wk.title = document.getElementById('twTitle').value.trim() || wk.title;
  wk.status = document.getElementById('twStatus').value || 'published';
  wk.summary = document.getElementById('twSummary').value.trim();
  wk.youtubeUrl = document.getElementById('twYoutubeUrl').value.trim();
  wk.formula = document.getElementById('twFormula').value.trim();
  saveAcademyState();
  renderTeacherWeeksEditor();
  showMitagiToast(`Cambios guardados en ${wk.label}.`);
}

function previewEditedWeekInClassroom() {
  saveTeacherWeekChanges();
  enterCourseClassroom(uiState.editorCourseId, uiState.editorWeekIdx);
}

function updateTeacherYoutubePreview() {
  const ytId = extractYoutubeEmbedId(document.getElementById('twYoutubeUrl').value);
  const info = document.getElementById('twYoutubePreviewInfo');
  if (info) info.textContent = ytId ? `Video válido detectado (ID: ${ytId})` : 'Sin video configurado aún.';
}

function insertLatexSnippet(snippet) {
  const inp = document.getElementById('twFormula');
  if (!inp) return;
  inp.value = snippet;
  updateTeacherFormulaPreview();
}

function updateTeacherFormulaPreview() {
  renderLatexInto(document.getElementById('twFormulaLivePreview'), document.getElementById('twFormula').value);
}

function renderTeacherExamsManageList(course) {
  const el = document.getElementById('tEditorExamsManageList');
  if (!el || !course) return;
  el.innerHTML = (course.exams || []).map(ex => `
    <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px]">
      <span class="truncate font-semibold">${esc(ex.title)}</span>
      <button type="button" onclick="deleteExamFromCourse('${esc(ex.id)}')" class="text-rose-600 font-bold">✕</button>
    </div>`).join('');
}

function addExamToCurrentCourse() {
  const course = db.courses.find(c => c.id === uiState.editorCourseId);
  const title = document.getElementById('newExamTitleInput').value.trim();
  const url = document.getElementById('newExamUrlInput').value.trim();
  if (!course || !title) return;
  course.exams.push({ id: makeId('ex'), title, url });
  document.getElementById('newExamTitleInput').value = '';
  document.getElementById('newExamUrlInput').value = '';
  saveAcademyState();
  renderTeacherExamsManageList(course);
}

function deleteExamFromCourse(examId) {
  const course = db.courses.find(c => c.id === uiState.editorCourseId);
  if (!course) return;
  course.exams = course.exams.filter(e => e.id !== examId);
  saveAcademyState();
  renderTeacherExamsManageList(course);
}

// --- TAB 3: SISTEMA DE NOTAS (0-20) ---
function renderTeacherGradesTab() {
  const sel = document.getElementById('gradeCourseSelect');
  if (!sel || !db.courses.length) return;
  if (!db.courses.some(c => c.id === uiState.gradeCourseId)) uiState.gradeCourseId = db.courses[0].id;
  sel.innerHTML = db.courses.map(c => `<option value="${esc(c.id)}">${esc(c.code)} — ${esc(c.name)}</option>`).join('');
  sel.value = uiState.gradeCourseId;

  const course = db.courses.find(c => c.id === uiState.gradeCourseId);
  if (!course.evalSchema) course.evalSchema = defaultEvalSchema();
  document.getElementById('gradePassingInput').value = course.passingGrade ?? 11;

  const totalW = course.evalSchema.reduce((s, e) => s + Number(e.weight || 0), 0);
  const sumBadge = document.getElementById('evalWeightSumBadge');
  if (sumBadge) {
    sumBadge.textContent = `${totalW}%`;
    sumBadge.className = totalW === 100
      ? 'font-mono-tech px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800'
      : 'font-mono-tech px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800';
  }

  document.getElementById('evalSchemaList').innerHTML = course.evalSchema.map((ev, idx) => `
    <div class="flex items-center gap-1.5 p-2 rounded-xl bg-white border border-slate-200">
      <input type="text" value="${esc(ev.name)}" onchange="updateCourseEval(${idx}, 'name', this.value)"
        class="flex-1 min-w-0 rounded-lg border border-slate-200 px-2 py-1 text-xs font-bold">
      <input type="number" min="0" max="100" value="${ev.weight}" onchange="updateCourseEval(${idx}, 'weight', this.value)"
        class="w-14 rounded-lg border border-slate-200 px-1.5 py-1 text-xs font-mono text-center">%
      <button type="button" onclick="removeCourseEval(${idx})" class="text-rose-600 px-1.5 font-bold text-xs">✕</button>
    </div>`).join('');

  const roster = getCourseRosterStudents(course.id);
  const schema = course.evalSchema;
  let sumAvg = 0, gradedCnt = 0, passedCnt = 0;

  document.getElementById('gradeTableHead').innerHTML = `
    <tr class="bg-[#0a1628] text-white text-[11px] uppercase tracking-wider">
      <th class="py-2.5 px-3">#</th>
      <th class="py-2.5 px-3">Estudiante</th>
      ${schema.map(ev => `<th class="py-2.5 px-2 text-center">${esc(ev.name)} (${ev.weight}%)</th>`).join('')}
      <th class="py-2.5 px-3 text-center">Promedio</th>
      <th class="py-2.5 px-3 text-center">Estado</th>
      <th class="py-2.5 px-3">Observación</th>
    </tr>`;

  document.getElementById('gradeTableBody').innerHTML = roster.map((stu, i) => {
    const entry = ((db.grades[course.id] || {})[stu.id]) || { scores: {}, note: '' };
    const sum = computeStudentGradeSummary(course, stu.id);
    if (sum.average !== null) {
      sumAvg += sum.average;
      gradedCnt++;
      if (sum.status === 'Aprobado') passedCnt++;
    }
    const badge = sum.status === 'Aprobado' ? 'bg-emerald-100 text-emerald-800'
      : sum.status === 'En riesgo' ? 'bg-amber-100 text-amber-800'
      : sum.status === 'Desaprobado' ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700';
    return `
      <tr>
        <td class="py-2 px-3 font-mono-tech text-slate-500">${i + 1}</td>
        <td class="py-2 px-3 font-bold">${esc(stu.name)}</td>
        ${schema.map(ev => `
          <td class="py-1.5 px-2 text-center">
            <input type="number" min="0" max="20" step="0.5" value="${entry.scores?.[ev.id] ?? ''}"
              onchange="setStudentGradeScore('${esc(stu.id)}', '${esc(ev.id)}', this.value)"
              class="w-16 rounded-lg border border-slate-200 px-2 py-1 text-xs font-mono text-center">
          </td>`).join('')}
        <td class="py-2 px-3 text-center font-mono-tech font-bold text-sm">${sum.average === null ? '—' : sum.average}</td>
        <td class="py-2 px-3 text-center"><span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ${badge}">${esc(sum.status)}</span></td>
        <td class="py-1.5 px-3">
          <input type="text" value="${esc(entry.note || '')}" placeholder="Comentario..."
            onchange="setStudentGradeNote('${esc(stu.id)}', this.value)"
            class="w-full rounded-lg border border-slate-200 px-2.5 py-1 text-xs">
        </td>
      </tr>`;
  }).join('') || '<tr><td colspan="12" class="py-6 text-center text-slate-500">Sin alumnos inscritos en este curso.</td></tr>';

  const avgSalon = gradedCnt ? (sumAvg / gradedCnt).toFixed(2) : '—';
  const passPct = gradedCnt ? Math.round((passedCnt / gradedCnt) * 100) : 0;
  document.getElementById('gradeCourseKpis').innerHTML = `
    <div class="p-3 rounded-xl bg-slate-50 border border-slate-200"><span class="block text-[11px] text-slate-500">Alumnos</span><strong class="font-mono-tech text-lg">${roster.length}</strong></div>
    <div class="p-3 rounded-xl bg-blue-50 border border-blue-200"><span class="block text-[11px] text-blue-800">Promedio Salón</span><strong class="font-mono-tech text-lg text-blue-900">${avgSalon}</strong></div>
    <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200"><span class="block text-[11px] text-emerald-800">Aprobados</span><strong class="font-mono-tech text-lg text-emerald-900">${passedCnt} (${passPct}%)</strong></div>
    <div class="p-3 rounded-xl bg-amber-50 border border-amber-200"><span class="block text-[11px] text-amber-800">Nota Mínima</span><strong class="font-mono-tech text-lg text-amber-900">${course.passingGrade ?? 11}</strong></div>
  `;
}

function onGradeCourseChange(id) { uiState.gradeCourseId = id; renderTeacherGradesTab(); }

function updateCoursePassingGrade(val) {
  const c = db.courses.find(x => x.id === uiState.gradeCourseId);
  if (!c) return;
  c.passingGrade = Math.max(1, Math.min(20, Number(val || 11)));
  saveAcademyState();
  renderTeacherGradesTab();
}

function addCourseEvaluation() {
  const c = db.courses.find(x => x.id === uiState.gradeCourseId);
  if (!c) return;
  c.evalSchema.push({ id: makeId('ev'), name: `Eval ${c.evalSchema.length + 1}`, weight: 10 });
  saveAcademyState();
  renderTeacherGradesTab();
}

function updateCourseEval(idx, field, val) {
  const c = db.courses.find(x => x.id === uiState.gradeCourseId);
  if (!c || !c.evalSchema[idx]) return;
  c.evalSchema[idx][field] = field === 'weight' ? Math.max(0, Math.min(100, Number(val || 0))) : val.trim();
  saveAcademyState();
  renderTeacherGradesTab();
}

function removeCourseEval(idx) {
  const c = db.courses.find(x => x.id === uiState.gradeCourseId);
  if (!c || c.evalSchema.length <= 1) return;
  c.evalSchema.splice(idx, 1);
  saveAcademyState();
  renderTeacherGradesTab();
}

function setStudentGradeScore(stuId, evalId, val) {
  const cId = uiState.gradeCourseId;
  if (!db.grades[cId]) db.grades[cId] = {};
  if (!db.grades[cId][stuId]) db.grades[cId][stuId] = { scores: {}, note: '' };
  if (val === '') delete db.grades[cId][stuId].scores[evalId];
  else db.grades[cId][stuId].scores[evalId] = Math.max(0, Math.min(20, Number(val)));
  saveAcademyState();
  renderTeacherGradesTab();
}

function setStudentGradeNote(stuId, val) {
  const cId = uiState.gradeCourseId;
  if (!db.grades[cId]) db.grades[cId] = {};
  if (!db.grades[cId][stuId]) db.grades[cId][stuId] = { scores: {}, note: '' };
  db.grades[cId][stuId].note = val.trim();
  saveAcademyState();
}

// --- TAB 4: ASISTENCIA + REPORTE CONFIGURABLE ---
function renderTeacherAttendanceTab() {
  const cSel = document.getElementById('attCourseSelect');
  const wSel = document.getElementById('attWeekSelect');
  if (!cSel || !wSel || !db.courses.length) return;
  if (!db.courses.some(c => c.id === uiState.attCourseId)) uiState.attCourseId = db.courses[0].id;
  cSel.innerHTML = db.courses.map(c => `<option value="${esc(c.id)}">${esc(c.code)} — ${esc(c.name)}</option>`).join('');
  cSel.value = uiState.attCourseId;

  const course = db.courses.find(c => c.id === uiState.attCourseId);
  const weeks = course?.weeks || [];
  if (uiState.attWeekIdx >= weeks.length) uiState.attWeekIdx = Math.max(0, weeks.length - 1);
  wSel.innerHTML = weeks.map((w, idx) => `<option value="${idx}">${esc(w.label)} — ${esc(w.title)}</option>`).join('');
  wSel.value = String(uiState.attWeekIdx);

  const wk = weeks[uiState.attWeekIdx];
  const dateInp = document.getElementById('attDateInput');
  if (dateInp && wk) dateInp.value = (db.sessionDates || {})[`${course.id}:${wk.id}`] || '';

  const fromSel = document.getElementById('repWeekFrom');
  const toSel = document.getElementById('repWeekTo');
  if (fromSel && toSel && weeks.length) {
    const opts = weeks.map((w, idx) => `<option value="${idx}">${esc(w.label)}</option>`).join('');
    fromSel.innerHTML = opts;
    toSel.innerHTML = opts;
    if (Number(toSel.value || 0) === 0 || Number(toSel.value) >= weeks.length) toSel.value = String(weeks.length - 1);
  }

  syncReportConfigInputs();
  renderAttendanceRosterTable();
  renderAdminAttendanceReportPreview();
}

function syncReportConfigInputs() {
  const cfg = db.reportConfig || {};
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
  const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = Boolean(v); };
  setVal('repWeightP', cfg.weights?.P ?? 100);
  setVal('repWeightT', cfg.weights?.T ?? 75);
  setVal('repWeightJ', cfg.weights?.J ?? 100);
  setVal('repWeightF', cfg.weights?.F ?? 0);
  setVal('repMinPercent', cfg.minPercent ?? 70);
  setVal('repTitleInput', cfg.title || 'Reporte Oficial de Asistencia');
  setVal('repCycleInput', cfg.cycle || '');
  setVal('repSignerInput', cfg.signer || '');
  setChk('repColCode', cfg.cols?.code ?? true);
  setChk('repColUni', cfg.cols?.uni ?? true);
  setChk('repColWeekly', cfg.cols?.weekly ?? true);
  setChk('repColTotals', cfg.cols?.totals ?? true);
  setChk('repColPercent', cfg.cols?.percent ?? true);
  setChk('repColStatus', cfg.cols?.status ?? true);
}

function updateReportConfigFromUI() {
  const num = (id, def) => {
    const v = Number(document.getElementById(id)?.value);
    return Number.isNaN(v) ? def : Math.max(0, Math.min(100, v));
  };
  db.reportConfig = {
    weights: {
      P: num('repWeightP', 100),
      T: num('repWeightT', 75),
      J: num('repWeightJ', 100),
      F: num('repWeightF', 0)
    },
    minPercent: num('repMinPercent', 70),
    title: document.getElementById('repTitleInput')?.value || 'Reporte Oficial de Asistencia',
    cycle: document.getElementById('repCycleInput')?.value || '',
    signer: document.getElementById('repSignerInput')?.value || '',
    footerNote: db.reportConfig?.footerNote || 'Documento generado desde la Intranet Académica MITAGI.',
    cols: {
      code: Boolean(document.getElementById('repColCode')?.checked),
      uni: Boolean(document.getElementById('repColUni')?.checked),
      weekly: Boolean(document.getElementById('repColWeekly')?.checked),
      totals: Boolean(document.getElementById('repColTotals')?.checked),
      percent: Boolean(document.getElementById('repColPercent')?.checked),
      status: Boolean(document.getElementById('repColStatus')?.checked)
    }
  };
  saveAcademyState();
  renderAttendanceRosterTable();
  renderAdminAttendanceReportPreview();
}

function onAttendanceFilterChange() {
  uiState.attCourseId = document.getElementById('attCourseSelect').value;
  uiState.attWeekIdx = Number(document.getElementById('attWeekSelect').value || 0);
  renderTeacherAttendanceTab();
}

function saveAttendanceSessionDate() {
  const c = db.courses.find(x => x.id === uiState.attCourseId);
  const wk = c?.weeks?.[uiState.attWeekIdx];
  if (!c || !wk) return;
  db.sessionDates[`${c.id}:${wk.id}`] = document.getElementById('attDateInput').value;
  saveAcademyState();
}

function renderAttendanceRosterTable() {
  const course = db.courses.find(c => c.id === uiState.attCourseId);
  const wk = course?.weeks?.[uiState.attWeekIdx];
  if (!course || !wk) return;
  const roster = getCourseRosterStudents(course.id);
  const weekMap = (db.attendance[course.id] || {})[wk.id] || {};
  let cntP = 0, cntT = 0, cntJ = 0, cntF = 0;

  document.getElementById('attendanceTableBody').innerHTML = roster.map((stu, idx) => {
    const cur = weekMap[stu.id] || '';
    if (cur === 'P') cntP++; else if (cur === 'T') cntT++; else if (cur === 'J') cntJ++; else if (cur === 'F') cntF++;
    const stats = computeStudentAttendanceSummary(course, stu.id);
    return `
      <tr>
        <td class="py-2.5 px-3 font-mono-tech text-slate-500">${idx + 1}</td>
        <td class="py-2.5 px-3 font-bold">${esc(stu.name)}</td>
        <td class="py-2.5 px-3 font-mono-tech text-slate-600">${esc(stu.code || '—')} · ${esc(stu.uni || '')}</td>
        <td class="py-2 px-3 text-center">
          <div class="inline-flex gap-1">
            ${['P', 'T', 'J', 'F'].map(s => `
              <button type="button" onclick="setStudentAttendance('${esc(stu.id)}', '${s}')"
                class="att-pill ${cur === s ? `active-${s}` : ''}">${s}</button>`).join('')}
          </div>
        </td>
        <td class="py-2.5 px-3 text-center font-mono-tech font-bold">${stats.pct === null ? '—' : `${stats.pct}%`}</td>
        <td class="py-2.5 px-3 text-right">
          <button type="button" onclick="removeStudentFromCourse('${esc(stu.id)}')" class="text-rose-600 text-xs font-bold">Quitar</button>
        </td>
      </tr>`;
  }).join('') || '<tr><td colspan="6" class="py-6 text-center text-slate-500">Sin estudiantes inscritos.</td></tr>';

  document.getElementById('attSummaryKpis').innerHTML = `
    <div class="p-3 rounded-xl bg-slate-50 border border-slate-200"><span class="block text-[11px] text-slate-500">Total</span><strong class="font-mono-tech text-base">${roster.length}</strong></div>
    <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200"><span class="block text-[11px] text-emerald-800">Presentes (P)</span><strong class="font-mono-tech text-base text-emerald-800">${cntP}</strong></div>
    <div class="p-3 rounded-xl bg-amber-50 border border-amber-200"><span class="block text-[11px] text-amber-800">Tardanzas (T)</span><strong class="font-mono-tech text-base text-amber-800">${cntT}</strong></div>
    <div class="p-3 rounded-xl bg-sky-50 border border-sky-200"><span class="block text-[11px] text-sky-800">Justificados (J)</span><strong class="font-mono-tech text-base text-sky-800">${cntJ}</strong></div>
    <div class="p-3 rounded-xl bg-rose-50 border border-rose-200"><span class="block text-[11px] text-rose-800">Faltas (F)</span><strong class="font-mono-tech text-base text-rose-800">${cntF}</strong></div>
  `;
}

function setStudentAttendance(stuId, status) {
  const c = db.courses.find(x => x.id === uiState.attCourseId);
  const wk = c?.weeks?.[uiState.attWeekIdx];
  if (!c || !wk) return;
  if (!db.attendance[c.id]) db.attendance[c.id] = {};
  if (!db.attendance[c.id][wk.id]) db.attendance[c.id][wk.id] = {};
  db.attendance[c.id][wk.id][stuId] = status;
  saveAcademyState();
  renderAttendanceRosterTable();
  renderAdminAttendanceReportPreview();
}

function markAllStudentsAttendance(status) {
  const c = db.courses.find(x => x.id === uiState.attCourseId);
  const wk = c?.weeks?.[uiState.attWeekIdx];
  if (!c || !wk) return;
  if (!db.attendance[c.id]) db.attendance[c.id] = {};
  if (!db.attendance[c.id][wk.id]) db.attendance[c.id][wk.id] = {};
  getCourseRosterStudents(c.id).forEach(s => { db.attendance[c.id][wk.id][s.id] = status; });
  saveAcademyState();
  renderAttendanceRosterTable();
  renderAdminAttendanceReportPreview();
}

function toggleAddStudentBox() {
  document.getElementById('addStudentInlineForm')?.classList.toggle('hidden');
}

function submitNewStudentRoster() {
  const name = document.getElementById('nsName').value.trim();
  const code = document.getElementById('nsCode').value.trim() || String(Math.floor(20260000 + Math.random() * 8999));
  const uni = document.getElementById('nsUni').value.trim() || 'Por definir';
  if (!name) return;
  db.students.unshift({ id: makeId('st'), name, code, uni, courses: [uiState.attCourseId] });
  document.getElementById('nsName').value = '';
  document.getElementById('nsCode').value = '';
  document.getElementById('nsUni').value = '';
  saveAcademyState();
  renderAttendanceRosterTable();
  renderAdminAttendanceReportPreview();
  showMitagiToast(`Alumno "${name}" inscrito.`);
}

function removeStudentFromCourse(stuId) {
  const s = db.students.find(x => x.id === stuId);
  if (!s) return;
  s.courses = (s.courses || []).filter(c => c !== uiState.attCourseId);
  saveAcademyState();
  renderAttendanceRosterTable();
  renderAdminAttendanceReportPreview();
}

// --- TAB 5: AVISOS Y RESPALDO ---
function renderAdminNoticesManager() {
  const el = document.getElementById('adminNoticesManageList');
  if (!el) return;
  el.innerHTML = (db.notices || []).map(n => `
    <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-2 text-xs">
      <div><strong>${esc(n.title)}</strong> <span class="text-slate-500">(${esc(n.courseName)})</span><p class="text-slate-600 mt-0.5">${esc(n.body)}</p></div>
      <button type="button" onclick="deleteAdminNotice('${esc(n.id)}')" class="text-rose-600 font-bold">✕</button>
    </div>`).join('');
}

function addAdminNotice() {
  const title = document.getElementById('noticeTitleInput').value.trim();
  const courseName = document.getElementById('noticeCourseInput').value.trim() || 'Todos los cursos';
  const body = document.getElementById('noticeBodyInput').value.trim();
  if (!title || !body) return;
  db.notices.unshift({ id: makeId('nt'), title, courseName, date: new Date().toISOString().slice(0, 10), body });
  document.getElementById('noticeTitleInput').value = '';
  document.getElementById('noticeCourseInput').value = '';
  document.getElementById('noticeBodyInput').value = '';
  saveAcademyState();
  renderAdminNoticesManager();
  showMitagiToast('Aviso publicado.');
}

function deleteAdminNotice(id) {
  db.notices = (db.notices || []).filter(n => n.id !== id);
  saveAcademyState();
  renderAdminNoticesManager();
}

function resetDemoAcademyData() {
  db = getInitialSeedData();
  saveAcademyState();
  renderAllActiveViews();
  showMitagiToast('Datos demo MITAGI v2.0 restaurados.');
}

// ==================== ATAJOS DE TECLADO (⌘K, ESC, g + letra) ====================
let awaitingGShortcut = false;
let gShortcutTimer = null;

document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    const portal = document.getElementById('mitagiVignettePortal');
    if (portal && !portal.classList.contains('is-hidden')) closeMitagiVignettes();
    else openMitagiVignettes(document.querySelector('header button[onclick*="openMitagiVignettes"]'));
    return;
  }
  if (e.key === 'Escape') {
    closeMitagiVignettes();
    closeFreeSignupModal();
    return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;

  const k = (e.key || '').toLowerCase();
  if (!awaitingGShortcut) {
    if (k === 'g') {
      awaitingGShortcut = true;
      clearTimeout(gShortcutTimer);
      gShortcutTimer = setTimeout(() => { awaitingGShortcut = false; }, 900);
    }
    return;
  }
  awaitingGShortcut = false;
  clearTimeout(gShortcutTimer);
  const map = {
    i: ['landing'],
    a: ['student', 'classroom'],
    n: ['student', 'grades'],
    s: ['student', 'attendance'],
    c: ['teacher', 'courses'],
    w: ['teacher', 'weeks'],
    r: ['teacher', 'attendance']
  };
  if (map[k]) {
    e.preventDefault();
    vignetteJump(map[k][0], map[k][1]);
  }
});

// ==================== INICIALIZACIÓN ====================
try {
  if (localStorage.getItem('dc_mitagi_sidebar_collapsed') === '1') {
    document.body.classList.add('sidebar-collapsed');
  }
} catch {}
applyMitagiTheme();
syncMitagiFocusBtns();
renderPublicLanding();
