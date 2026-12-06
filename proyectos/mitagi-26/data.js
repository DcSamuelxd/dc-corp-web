// ============================================================================
// MITAGI v3.0 — Intranet Universitaria (UNFV · UNMSM · UCV)
// Docente Principal: Mg. Miguel Ángel Tarazona Giraldo
// ============================================================================
const CONFIG = {
  nombreAcademia: 'MITAGI',
  subtitulo: 'Gestión Académica Universitaria',
  docentePrincipal: 'Mg. Miguel Ángel Tarazona Giraldo',
  whatsappDocente: '51992507489',
  accounts: {
    teacher: {
      email: 'prof.tarazona@mitagi.edu.pe',
      pass: 'MITAGI2026',
      name: 'Mg. Miguel Ángel Tarazona Giraldo',
      role: 'teacher',
      provider: 'local',
      university: 'TODAS'
    },
    admin: {
      email: 'admin@dccorp.lat',
      pass: 'ADMIN2026',
      name: 'Soporte DC CORP (Admin)',
      role: 'admin',
      provider: 'local',
      university: 'TODAS'
    },
    student: {
      email: 'a.quispe@unmsm.edu.pe',
      pass: 'ESTUDIANTE',
      name: 'Quispe Huamán, Alejandro',
      role: 'student',
      studentId: 'st-1',
      provider: 'google',
      university: 'UNMSM'
    }
  }
};

const STORAGE_KEY = 'mitagi_uni_intranet_v3';

const UNIVERSITIES = {
  UNMSM: {
    code: 'UNMSM',
    shortName: 'San Marcos',
    fullName: 'Universidad Nacional Mayor de San Marcos',
    founded: '1551 · Decana de América',
    domain: 'unmsm.edu.pe',
    primary: '#7f1d1d',
    secondary: '#d97706',
    badgeClass: 'bg-red-900 text-white',
    pillBg: 'bg-red-50 text-red-900 border-red-200',
    headerBg: 'bg-[#7f1d1d]'
  },
  UNFV: {
    code: 'UNFV',
    shortName: 'Federico Villarreal',
    fullName: 'Universidad Nacional Federico Villarreal',
    founded: '1963 · Educación Superior',
    domain: 'unfv.edu.pe',
    primary: '#c2410c',
    secondary: '#0f172a',
    badgeClass: 'bg-orange-700 text-white',
    pillBg: 'bg-orange-50 text-orange-900 border-orange-200',
    headerBg: 'bg-[#9a3412]'
  },
  UCV: {
    code: 'UCV',
    shortName: 'César Vallejo',
    fullName: 'Universidad César Vallejo',
    founded: '1991 · Innovación Académica',
    domain: 'ucvvirtual.edu.pe',
    primary: '#1d4ed8',
    secondary: '#dc2626',
    badgeClass: 'bg-blue-700 text-white',
    pillBg: 'bg-blue-50 text-blue-900 border-blue-200',
    headerBg: 'bg-[#1e3a8a]'
  }
};

function getUniLogoSvg(code, size = 40) {
  const s = Number(size) || 40;
  if (code === 'UNMSM') {
    return `<svg width="${s}" height="${s}" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Logo UNMSM">
      <path d="M24 3L42 10V23C42 34.5 34.2 42.3 24 45C13.8 42.3 6 34.5 6 23V10L24 3Z" fill="#7F1D1D" stroke="#F59E0B" stroke-width="2.2"/>
      <path d="M24 8L37 13V23C37 31.3 31.4 37.3 24 39.6C16.6 37.3 11 31.3 11 23V13L24 8Z" fill="#991B1B" stroke="#FCD34D" stroke-width="1" stroke-opacity="0.6"/>
      <circle cx="24" cy="21" r="6" fill="#F59E0B"/>
      <path d="M16 32H32" stroke="#FDE68A" stroke-width="2" stroke-linecap="round"/>
      <text x="24" y="23.5" text-anchor="middle" fill="#450A0A" font-family="Sora, sans-serif" font-size="7" font-weight="800">SM</text>
    </svg>`;
  }
  if (code === 'UNFV') {
    return `<svg width="${s}" height="${s}" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Logo UNFV">
      <rect x="4" y="4" width="40" height="40" rx="12" fill="#0F172A" stroke="#EA580C" stroke-width="2.2"/>
      <path d="M12 16H36L31 35H17L12 16Z" fill="#C2410C"/>
      <path d="M18 19L24 31L30 19" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="24" cy="12" r="2.2" fill="#FB923C"/>
    </svg>`;
  }
  return `<svg width="${s}" height="${s}" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Logo UCV">
    <path d="M24 4L42 12V24C42 35 34.4 42.2 24 45C13.6 42.2 6 35 6 24V12L24 4Z" fill="#1E3A8A" stroke="#60A5FA" stroke-width="2"/>
    <path d="M15 17C15 17 20 14 24 14C28 14 33 17 33 17V30C33 30 28 28 24 28C20 28 15 30 15 30V17Z" fill="#FFFFFF" fill-opacity="0.95"/>
    <path d="M24 14V28" stroke="#DC2626" stroke-width="2.2"/>
    <circle cx="24" cy="35" r="2.5" fill="#EF4444"/>
  </svg>`;
}

function makeId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function buildWeeksFromTopics(topics, sampleYtId, prefix = 'Semana') {
  return topics.map((item, idx) => {
    const num = idx + 1;
    return {
      id: makeId(`wk${num}`),
      weekNumber: num,
      label: `${prefix} ${num}`,
      title: item[0],
      summary: item[1],
      formula: item[2],
      youtubeUrl: num <= 4 ? `https://www.youtube.com/watch?v=${sampleYtId}` : '',
      resources: [
        { id: makeId('res'), kind: 'Teoría PDF', title: `Teoria_${prefix}_${num}.pdf`, url: '' },
        { id: makeId('res'), kind: 'Práctica', title: `Practica_S${num}.pdf`, url: '' }
      ],
      status: 'published'
    };
  });
}

function defaultPractices() {
  return [
    { id: 'pc1', name: 'PC 1' },
    { id: 'pc2', name: 'PC 2' },
    { id: 'pc3', name: 'PC 3' },
    { id: 'pc4', name: 'PC 4' }
  ];
}

function getInitialSeedData() {
  const courses = [
    {
      id: 'unmsm-calc1',
      university: 'UNMSM',
      code: 'MAT-201',
      section: 'Sec. 01',
      name: 'Cálculo Diferencial (Cálculo I)',
      teacher: CONFIG.docentePrincipal,
      scheduleSlots: [
        { id: 'sl-1', day: 'Lunes', start: '08:00', end: '10:00', room: 'Pabellón Ciencias · Aula 204' },
        { id: 'sl-2', day: 'Miércoles', start: '08:00', end: '10:00', room: 'Pabellón Ciencias · Aula 204' }
      ],
      weekPrefix: 'Semana',
      passingGrade: 11,
      practices: defaultPractices(),
      description: 'Límites, continuidad, derivadas, teoremas del valor medio y optimización aplicada.',
      exams: [{ id: 'ex-1', title: 'Banco Parciales UNMSM', url: '' }],
      weeks: buildWeeksFromTopics([
        ['Límites Algebraicos y Definición ε-δ', 'Existencia del límite, límites laterales y sándwich.', '\\lim_{x\\to a} f(x) = L'],
        ['Continuidad y Teorema del Valor Intermedio', 'Clasificación de discontinuidades y raíces reales.', 'f(a)f(b)<0 \\implies \\exists c: f(c)=0'],
        ['La Derivada y Regla de la Cadena', 'Derivación implícita, logarítmica y de orden superior.', '\\frac{dy}{dx}=\\frac{dy}{du}\\cdot\\frac{du}{dx}'],
        ['Razones de Cambio y Optimización', 'Máximos, mínimos, L’Hôpital y trazado de curvas.', 'f\'(x^*)=0,\\; f\'\'(x^*)>0'],
        ['Repaso Examen Parcial', 'Resolución de exámenes parciales pasados.', 'y-y_0=f\'(x_0)(x-x_0)'],
        ['Integración Inmediata y Cambio de Variable', 'Antiderivadas e introducción al cálculo integral.', '\\int f(g(x))g\'(x)dx']
      ], '9vKqVkMQHKk')
    },
    {
      id: 'unmsm-alg',
      university: 'UNMSM',
      code: 'MAT-104',
      section: 'Sec. 02',
      name: 'Álgebra Lineal',
      teacher: CONFIG.docentePrincipal,
      scheduleSlots: [
        { id: 'sl-3', day: 'Martes', start: '10:00', end: '12:00', room: 'Lab. Cómputo 03' }
      ],
      weekPrefix: 'Semana',
      passingGrade: 11,
      practices: defaultPractices(),
      description: 'Matrices, determinantes, espacios vectoriales, transformaciones lineales y autovalores.',
      exams: [{ id: 'ex-2', title: 'Guía Matrices y Autovalores', url: '' }],
      weeks: buildWeeksFromTopics([
        ['Matrices y Eliminación Gaussiana', 'Sistemas lineales, rango y teorema de Rouché-Frobenius.', 'Ax=b'],
        ['Determinantes y Matriz Inversa', 'Cofactores, Sarrus y propiedades matriciales.', 'A^{-1}=\\frac{1}{\\det A}\\text{adj}(A)'],
        ['Espacios Vectoriales y Bases', 'Independencia lineal, dimensión y subespacios.', '\\dim(V)=\\dim(\\ker T)+\\text{ran}(T)'],
        ['Valores y Vectores Propios', 'Polinomio característico y diagonalización.', '\\det(A-\\lambda I)=0']
      ], 'WUvTyaaNkzM')
    },
    {
      id: 'unfv-calc2',
      university: 'UNFV',
      code: 'FI-202',
      section: 'A-1',
      name: 'Cálculo Integral (Cálculo II)',
      teacher: CONFIG.docentePrincipal,
      scheduleSlots: [
        { id: 'sl-4', day: 'Martes', start: '18:00', end: '20:00', room: 'FIEI · Aula B-301' },
        { id: 'sl-5', day: 'Jueves', start: '18:00', end: '20:00', room: 'FIEI · Aula B-301' }
      ],
      weekPrefix: 'Semana',
      passingGrade: 11,
      practices: defaultPractices(),
      description: 'Técnicas de integración, Teorema Fundamental del Cálculo, volúmenes e integrales impropias.',
      exams: [{ id: 'ex-3', title: 'Prácticas Calificadas UNFV', url: '' }],
      weeks: buildWeeksFromTopics([
        ['Sustitución e Integración por Partes', 'Método ILATE, tabular e integrales cíclicas.', '\\int u\\,dv = uv - \\int v\\,du'],
        ['Sustitución Trigonométrica y Fracciones Parciales', 'Descomposición racional y radicales.', '\\frac{P(x)}{Q(x)}'],
        ['Teorema Fundamental del Cálculo y Áreas', 'Regla de Barrow, áreas entre curvas y Riemann.', '\\int_a^b f(x)dx = F(b)-F(a)'],
        ['Volúmenes de Revolución e Impropias', 'Discos, arandelas, capas y convergencia.', 'V = 2\\pi\\int_a^b r(x)h(x)dx']
      ], 'rfG8ce4nNh0')
    },
    {
      id: 'unfv-edo',
      university: 'UNFV',
      code: 'FI-301',
      section: 'B-2',
      name: 'Ecuaciones Diferenciales',
      teacher: CONFIG.docentePrincipal,
      scheduleSlots: [
        { id: 'sl-6', day: 'Viernes', start: '19:00', end: '21:00', room: 'Virtual Meet UNFV' }
      ],
      weekPrefix: 'Semana',
      passingGrade: 11,
      practices: defaultPractices(),
      description: 'EDO de primer y segundo orden, Transformada de Laplace y sistemas diferenciales.',
      exams: [],
      weeks: buildWeeksFromTopics([
        ['EDO Variables Separables y Lineales', 'Factor integrante y aplicaciones de crecimiento.', 'y\'+P(x)y=Q(x)'],
        ['EDO Segundo Orden Coeficientes Constantes', 'Ecuación característica y variación de parámetros.', 'ay\'\'+by\'+cy=g(x)'],
        ['Transformada de Laplace', 'Teoremas de traslación, convolución y PVI.', '\\mathcal{L}\\{f\'(t)\\}=sF(s)-f(0)']
      ], 'kfF40MiS7zA')
    },
    {
      id: 'ucv-mat1',
      university: 'UCV',
      code: 'UCV-101',
      section: 'T-04',
      name: 'Matemática para Ingeniería I',
      teacher: CONFIG.docentePrincipal,
      scheduleSlots: [
        { id: 'sl-7', day: 'Miércoles', start: '19:00', end: '21:00', room: 'Campus Los Olivos · 402' },
        { id: 'sl-8', day: 'Sábado', start: '09:00', end: '11:00', room: 'Campus Los Olivos · 402' }
      ],
      weekPrefix: 'Sesión',
      passingGrade: 11,
      practices: defaultPractices(),
      description: 'Funciones reales, geometría analítica, límites y derivación aplicada a ingeniería.',
      exams: [{ id: 'ex-4', title: 'Evaluaciones T1 y Parcial UCV', url: '' }],
      weeks: buildWeeksFromTopics([
        ['Funciones Reales y Transformaciones', 'Dominio, rango, composición y función inversa.', '(f\\circ g)(x)=f(g(x))'],
        ['La Recta, Circunferencia y Parábola', 'Ecuaciones canónicas y aplicaciones en planta.', '(x-h)^2=4p(y-k)'],
        ['Límites y Derivadas Básicas', 'Reglas de derivación y aplicaciones prácticas.', 'f\'(x)=\\lim_{h\\to 0}\\frac{f(x+h)-f(x)}{h}'],
        ['Optimización en Ingeniería', 'Problemas de costos mínimos y áreas máximas.', 'C\'(q)=0']
      ], 'WUvTyaaNkzM')
    },
    {
      id: 'ucv-est',
      university: 'UCV',
      code: 'UCV-204',
      section: 'M-02',
      name: 'Estadística y Probabilidades',
      teacher: CONFIG.docentePrincipal,
      scheduleSlots: [
        { id: 'sl-9', day: 'Sábado', start: '14:00', end: '16:30', room: 'Virtual Zoom UCV' }
      ],
      weekPrefix: 'Sesión',
      passingGrade: 11,
      practices: defaultPractices(),
      description: 'Estadística descriptiva, variables aleatorias, distribución normal e inferencia.',
      exams: [],
      weeks: buildWeeksFromTopics([
        ['Medidas de Tendencia y Dispersión', 'Media, varianza, desviación estándar y cuartiles.', '\\sigma^2 = \\frac{\\sum (x_i-\\bar{x})^2}{n-1}'],
        ['Probabilidad Condicional y Bayes', 'Eventos independientes y teorema de Bayes.', 'P(A|B)=\\frac{P(B|A)P(A)}{P(B)}'],
        ['Distribución Normal y Pruebas de Hipótesis', 'Tipificación Z, intervalos de confianza y t-Student.', 'Z=\\frac{X-\\mu}{\\sigma}']
      ], '9vKqVkMQHKk')
    }
  ];

  const students = [
    { id: 'st-1', name: 'Quispe Huamán, Alejandro', code: '20251042', uni: 'UNMSM', email: 'a.quispe@unmsm.edu.pe', provider: 'google', courses: ['unmsm-calc1', 'unmsm-alg'] },
    { id: 'st-2', name: 'Rojas Mendoza, Valeria', code: '20252118', uni: 'UNMSM', email: 'v.rojas@unmsm.edu.pe', provider: 'google', courses: ['unmsm-calc1', 'unmsm-alg'] },
    { id: 'st-3', name: 'Paredes Silva, Mateo', code: '20250891', uni: 'UNMSM', email: 'm.paredes@unmsm.edu.pe', provider: 'local', courses: ['unmsm-calc1'] },
    { id: 'st-4', name: 'Huamán Castillo, Sofía', code: '20253304', uni: 'UNMSM', email: 's.huaman@unmsm.edu.pe', provider: 'google', courses: ['unmsm-calc1', 'unmsm-alg'] },

    { id: 'st-5', name: 'Salazar Torres, Sebastián', code: '20241975', uni: 'UNFV', email: '20241975@unfv.edu.pe', provider: 'outlook', courses: ['unfv-calc2', 'unfv-edo'] },
    { id: 'st-6', name: 'Delgado Vargas, Camila', code: '20244120', uni: 'UNFV', email: '20244120@unfv.edu.pe', provider: 'outlook', courses: ['unfv-calc2', 'unfv-edo'] },
    { id: 'st-7', name: 'Cárdenas Ruiz, Diego', code: '20245509', uni: 'UNFV', email: '20245509@unfv.edu.pe', provider: 'outlook', courses: ['unfv-calc2'] },
    { id: 'st-8', name: 'Flores Gálvez, Luciana', code: '20246012', uni: 'UNFV', email: '20246012@unfv.edu.pe', provider: 'local', courses: ['unfv-calc2', 'unfv-edo'] },

    { id: 'st-9', name: 'Mendoza Cruz, Fabricio', code: '70024189', uni: 'UCV', email: 'fmendoza@ucvvirtual.edu.pe', provider: 'outlook', courses: ['ucv-mat1', 'ucv-est'] },
    { id: 'st-10', name: 'Vásquez León, Daniela', code: '70024910', uni: 'UCV', email: 'dvasquez@ucvvirtual.edu.pe', provider: 'google', courses: ['ucv-mat1', 'ucv-est'] },
    { id: 'st-11', name: 'Torres Medina, Piero', code: '70025301', uni: 'UCV', email: 'ptorres@ucvvirtual.edu.pe', provider: 'outlook', courses: ['ucv-mat1'] },
    { id: 'st-12', name: 'Chávez Romero, Ariana', code: '70026044', uni: 'UCV', email: 'achavez@ucvvirtual.edu.pe', provider: 'google', courses: ['ucv-mat1', 'ucv-est'] }
  ];

  const attendance = {};
  const grades = {};

  courses.forEach((c) => {
    attendance[c.id] = {};
    grades[c.id] = {};
    const enrolled = students.filter(s => s.courses.includes(c.id));

    c.weeks.slice(0, 3).forEach((w, wIdx) => {
      attendance[c.id][w.id] = {};
      enrolled.forEach((s, idx) => {
        attendance[c.id][w.id][s.id] = (wIdx + idx) % 6 === 0 ? 'T' : ((wIdx + idx) % 9 === 0 ? 'F' : 'P');
      });
    });

    enrolled.forEach((s, idx) => {
      const base = 11 + ((idx * 2) % 7);
      const hasSust = idx === 1 || idx === 2;
      grades[c.id][s.id] = {
        practices: {
          pc1: Math.min(20, base + 2),
          pc2: Math.min(20, base),
          pc3: Math.min(20, Math.max(8, base - 1)),
          pc4: Math.min(20, base + 1)
        },
        ep: idx === 1 ? 8 : Math.min(20, base + 1),
        ef: idx === 2 ? 9 : Math.min(20, base),
        sust: hasSust ? 15 : null,
        note: hasSust ? 'Aprobó con Sustitutorio' : (base >= 15 ? 'Excelente desempeño' : '')
      };
    });
  });

  const notices = [
    {
      id: 'nt-1',
      university: 'UNMSM',
      title: 'Simulacro Pre-Parcial Cálculo I — San Marcos',
      date: '2026-12-08',
      body: 'Repaso intensivo de límites trigonométricos y derivación implícita en el Aula 204.'
    },
    {
      id: 'nt-2',
      university: 'UNFV',
      title: 'Registro de Examen Sustitutorio habilitado',
      date: '2026-12-06',
      body: 'El sustitutorio reemplaza automáticamente la nota más baja entre Parcial (30%) y Final (30%).'
    },
    {
      id: 'nt-3',
      university: 'UCV',
      title: 'Entrega de Práctica Calificada 4',
      date: '2026-12-07',
      body: 'Subir la resolución en PDF antes del sábado. Promedio de prácticas vale 40%.'
    }
  ];

  const authLogs = [
    { name: 'Mg. Miguel Ángel Tarazona Giraldo', email: 'prof.tarazona@mitagi.edu.pe', role: 'Docente', provider: 'Local', date: '2026-12-06 12:30' },
    { name: 'Quispe Huamán, Alejandro', email: 'a.quispe@unmsm.edu.pe', role: 'Estudiante', provider: 'Google', date: '2026-12-06 11:45' },
    { name: 'Salazar Torres, Sebastián', email: '20241975@unfv.edu.pe', role: 'Estudiante', provider: 'Outlook', date: '2026-12-06 10:20' }
  ];

  return {
    courses,
    students,
    attendance,
    grades,
    notices,
    authLogs,
    sessionDates: {},
    completedWeeks: {},
    studentNotes: {},
    reportConfig: {
      weights: { P: 100, T: 75, J: 100, F: 0 },
      minPercent: 70,
      title: 'Reporte Oficial de Asistencia Universitaria',
      cycle: 'Ciclo Académico 2026-II',
      signer: CONFIG.docentePrincipal,
      footerNote: 'Generado desde Intranet MITAGI — Soporte DC CORP.',
      cols: { code: true, uni: true, weekly: true, totals: true, percent: true, status: true }
    }
  };
}

// ============================================================================
// CÁLCULO OFICIAL DE NOTAS (40% PP + 30% EP + 30% EF + SUSTITUTORIO)
// ============================================================================
function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderLatexInto(el, latexStr) {
  if (!el) return;
  const clean = String(latexStr || '').trim();
  if (!clean) { el.textContent = '—'; return; }
  if (window.katex) {
    try { window.katex.render(clean, el, { throwOnError: false, displayMode: false }); return; } catch {}
  }
  el.textContent = clean;
}

function extractYoutubeEmbedId(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return '';
  const patterns = [
    /[?&]v=([A-Za-z0-9_-]{11})/,
    /youtu\.be\/([A-Za-z0-9_-]{11})/,
    /youtube\.com\/embed\/([A-Za-z0-9_-]{11})/,
    /youtube\.com\/shorts\/([A-Za-z0-9_-]{11})/
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m && m[1]) return m[1];
  }
  return /^[A-Za-z0-9_-]{11}$/.test(s) ? s : '';
}

function getCourseRosterStudents(courseId) {
  return (db.students || []).filter(s => Array.isArray(s.courses) && s.courses.includes(courseId));
}

function computeUniversityGrade(course, studentId) {
  const practicesList = Array.isArray(course?.practices) ? course.practices : defaultPractices();
  const entry = ((db.grades || {})[course?.id] || {})[studentId] || { practices: {}, ep: null, ef: null, sust: null, note: '' };
  const pScores = entry.practices || {};

  const validP = [];
  practicesList.forEach(p => {
    const v = pScores[p.id];
    if (v !== undefined && v !== null && v !== '' && !Number.isNaN(Number(v))) {
      validP.push(Number(v));
    }
  });
  const pp = validP.length ? Number((validP.reduce((a, b) => a + b, 0) / validP.length).toFixed(2)) : null;

  const ep = entry.ep !== undefined && entry.ep !== null && entry.ep !== '' ? Number(entry.ep) : null;
  const ef = entry.ef !== undefined && entry.ef !== null && entry.ef !== '' ? Number(entry.ef) : null;
  const sust = entry.sust !== undefined && entry.sust !== null && entry.sust !== '' ? Number(entry.sust) : null;

  let epEff = ep;
  let efEff = ef;
  let sustReplaced = null;

  if (sust !== null && (ep !== null || ef !== null)) {
    const epVal = ep ?? 0;
    const efVal = ef ?? 0;
    if (epVal <= efVal && sust > epVal) {
      epEff = sust;
      sustReplaced = 'ep';
    } else if (efVal < epVal && sust > efVal) {
      efEff = sust;
      sustReplaced = 'ef';
    }
  }

  if (pp === null && epEff === null && efEff === null) {
    return { pp: null, ep, ef, sust, epEff: null, efEff: null, sustReplaced: null, average: null, status: 'Sin notas', note: entry.note || '' };
  }

  const rawAvg = 0.4 * (pp ?? 0) + 0.3 * (epEff ?? 0) + 0.3 * (efEff ?? 0);
  const average = Number(rawAvg.toFixed(2));
  const passing = Number(course?.passingGrade ?? 11);

  let status = 'Desaprobado';
  if (average >= passing) status = 'Aprobado';
  else if (average >= passing - 1.5) status = 'En riesgo';

  return { pp, ep, ef, sust, epEff, efEff, sustReplaced, average, status, note: entry.note || '' };
}

function computeStudentAttendanceSummary(course, studentId, fromIdx = 0, toIdx = null) {
  const weeks = Array.isArray(course?.weeks) ? course.weeks : [];
  const end = toIdx === null ? weeks.length - 1 : Math.min(weeks.length - 1, Math.max(0, toIdx));
  const start = Math.max(0, Math.min(fromIdx, end));
  const slice = weeks.slice(start, end + 1);
  const cfg = db.reportConfig || { weights: { P: 100, T: 75, J: 100, F: 0 }, minPercent: 70 };
  const wMap = cfg.weights || { P: 100, T: 75, J: 100, F: 0 };

  let P = 0, T = 0, J = 0, F = 0, scoreSum = 0, recorded = 0;
  slice.forEach(w => {
    const val = ((db.attendance[course.id] || {})[w.id] || {})[studentId];
    if (val === 'P') { P++; recorded++; scoreSum += Number(wMap.P ?? 100); }
    else if (val === 'T') { T++; recorded++; scoreSum += Number(wMap.T ?? 75); }
    else if (val === 'J') { J++; recorded++; scoreSum += Number(wMap.J ?? 100); }
    else if (val === 'F') { F++; recorded++; scoreSum += Number(wMap.F ?? 0); }
  });

  if (recorded === 0) return { P, T, J, F, recorded: 0, pct: null, status: 'Sin registro' };
  const pct = Math.round(scoreSum / recorded);
  const status = pct >= Number(cfg.minPercent ?? 70) ? 'Habilitado' : 'En riesgo';
  return { P, T, J, F, recorded, pct, status };
}
