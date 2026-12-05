// ============================================================================
// CONFIGURACIÓN RÁPIDA DE LA ACADEMIA (Edita estas líneas para personalizar)
// ============================================================================
const CONFIG = {
  nombreAcademia: 'MITAGI',
  subtitulo: 'Matemáticas Universitarias',
  cicloBanner: 'Ciclo Universitario Abierto • 16 Semanas completas por curso con video y PDF (100% Gratuito)',
  whatsappDocente: '51992507489',
  usuarioDocente: 'docente@mitagi.edu.pe',
  claveDocente: 'MITAGI2026'
};

const STORAGE_KEY = 'mitagi_platform_state_v1';

// ============================================================================
// SÍLABOS UNIVERSITARIOS REALES DE 16 SEMANAS (4 CURSOS GRATUITOS INICIALES)
// ============================================================================
function buildWeeksFromTopics(topics, sampleYtId) {
  return topics.map((item, idx) => {
    const num = idx + 1;
    return {
      weekNumber: num,
      title: item[0],
      summary: item[1],
      formula: item[2],
      youtubeUrl: num <= 6 ? `https://www.youtube.com/watch?v=${sampleYtId}` : '',
      pdfTheory: '',
      pdfTheoryName: `Teoria_Semana_${num}.pdf`,
      pdfPractice: '',
      pdfPracticeName: `Guia_Problemas_S${num}.pdf`,
      pdfSolution: '',
      pdfSolutionName: `Solucionario_S${num}.pdf`,
      status: num <= 8 ? 'published' : 'published'
    };
  });
}

function getInitialSeedData() {
  const courses = [
    {
      id: 'mat-basica',
      code: 'MAT-101',
      name: 'Matemática Básica',
      teacher: 'Mg. Víctor Castro',
      schedule: 'Lun y Mié • 6:00 p.m.',
      level: '1.er Ciclo • Ciencias e Ingeniería (Gratuito)',
      accent: 'from-sky-600 to-blue-700',
      description: 'Fundamentos lógicos y algebraicos indispensables para la universidad: inecuaciones, geometría analítica, cónicas, matrices, determinantes y álgebra vectorial.',
      exams: [
        { id: 'ex-mb-1', title: 'Práctica Calificada 1 Resuelta (Inecuaciones y Rectas)', url: '' },
        { id: 'ex-mb-2', title: 'Examen Parcial Resuelto (Cónicas y Vectores)', url: '' },
        { id: 'ex-mb-3', title: 'Examen Final Tipo UNI / PUCP Resuelto', url: '' }
      ],
      weeks: buildWeeksFromTopics([
        ['Lógica Proposicional y Cuantificadores', 'Tablas de verdad, leyes lógicas, inferencias y demostraciones directas e indirectas.', '(p \\rightarrow q) \\equiv (\\neg p \\lor q)'],
        ['Teoría de Conjuntos y Números Reales', 'Operaciones conjuntistas, axiomas del cuerpo de los números reales e intervalos.', 'A \\triangle B = (A \\cup B) \\setminus (A \\cap B)'],
        ['Ecuaciones e Inecuaciones Polinómicas y Racionales', 'Método de los puntos críticos, factorización superior y restricciones de dominio.', '\\frac{P(x)}{Q(x)} \\geq 0,\\; Q(x) \\neq 0'],
        ['Valor Absoluto y Radicales', 'Propiedades del valor absoluto, desigualdad triangular e inecuaciones irracionales.', '|x + y| \\leq |x| + |y|'],
        ['Sistema Coordenado y La Recta en R²', 'Distancia entre puntos, división de un segmento, pendiente, rectas paralelas y ortogonales.', 'd(P_0, L) = \\frac{|Ax_0 + By_0 + C|}{\\sqrt{A^2 + B^2}}'],
        ['La Circunferencia y La Parábola', 'Ecuación ordinaria y general, recta tangente y aplicaciones geométricas.', '(x - h)^2 = 4p(y - k)'],
        ['La Elipse y La Hipérbola', 'Excentricidad, focos, directrices, asíntotas y reducción mediante completación de cuadrados.', '\\frac{(x-h)^2}{a^2} + \\frac{(y-k)^2}{b^2} = 1'],
        ['Repaso Intensivo — Examen Parcial', 'Resolución íntegra de exámenes parciales pasados (Semanas 1 a 7).', 'c^2 = a^2 - b^2 \\;\\text{(Elipse)}'],
        ['Vectores en R² y R³', 'Norma, vectores unitarios, producto escalar, proyección ortogonal y ángulo entre vectores.', '\\text{Proy}_{\\vec{v}}\\vec{u} = \\left(\\frac{\\vec{u}\\cdot\\vec{v}}{\\|\\vec{v}\\|^2}\\right)\\vec{v}'],
        ['Producto Vectorial y Triple Producto Escalar', 'Área de paralelogramos, volumen de paralelepípedos y rectas/planos en el espacio R³.', 'V = |\\vec{u} \\cdot (\\vec{v} \\times \\vec{w})|'],
        ['Matrices y Operaciones Matriciales', 'Matrices especiales, transpuesta, simétrica, potencia de matrices y modelamiento.', '(AB)^T = B^T A^T'],
        ['Determinantes y Matriz Inversa', 'Regla de Sarrus, cofactores, propiedades de determinantes y método de Gauss-Jordan.', 'A^{-1} = \\frac{1}{\\det(A)}\\,\\text{adj}(A)'],
        ['Sistemas de Ecuaciones Lineales', 'Teorema de Rouché-Frobenius, eliminación gaussiana, sistemas homogéneos y parámetros.', 'Ax = b,\\; \\text{ran}(A) = \\text{ran}(A|b)'],
        ['Números Complejos y Forma Polar', 'Operaciones en C, módulo, argumento, fórmula de Euler y Teorema de De Moivre.', 'z^n = r^n(\\cos(n\\theta) + i\\sin(n\\theta))'],
        ['Relaciones y Gráficas de Regiones en R²', 'Gráfica de sistemas de inecuaciones en el plano e introducción a programación lineal.', 'R = \\{(x,y)\\in\\mathbb{R}^2 : y \\geq x^2 - 4\\}'],
        ['Repaso Intensivo — Examen Final', 'Simulacro completo integrador de las 16 semanas con solucionario detallado.', '\\det(AB) = \\det(A)\\det(B)']
      ], 'WUvTyaaNkzM')
    },
    {
      id: 'fund-calculo',
      code: 'MAT-102',
      name: 'Fundamentos de Cálculo',
      teacher: 'Mg. Víctor Castro',
      schedule: 'Mar y Jue • 6:00 p.m.',
      level: '1.er Ciclo • Estudios Generales (Gratuito)',
      accent: 'from-cyan-600 to-teal-700',
      description: 'Estudio profundo de funciones reales, transformaciones gráficas, funciones exponenciales, logarítmicas, trigonométricas inversas e introducción rigurosa a límites.',
      exams: [
        { id: 'ex-fc-1', title: 'PC1 Resuelta — Dominio, Rango y Gráficas', url: '' },
        { id: 'ex-fc-2', title: 'Examen Parcial Resuelto — Funciones Inversas y Logaritmos', url: '' },
        { id: 'ex-fc-3', title: 'Examen Final Resuelto — Trigonometría y Límites', url: '' }
      ],
      weeks: buildWeeksFromTopics([
        ['Concepto de Función, Dominio y Rango', 'Definición formal, criterio de la recta vertical y cálculo analítico de dominio y rango.', 'f: A \\subset \\mathbb{R} \\to \\mathbb{R},\\; y = f(x)'],
        ['Funciones Elementales y Seccionadas', 'Función lineal, cuadrática, raíz cuadrada, valor absoluto, máximo entero y signo.', 'f(x) = \\lfloor x \\rfloor \\iff n \\leq x < n+1'],
        ['Transformaciones de Gráficas y Simetrías', 'Desplazamientos, dilataciones, reflexiones, funciones pares, impares y periódicas.', 'g(x) = a\\,f(b(x - h)) + k'],
        ['Álgebra y Composición de Funciones', 'Suma, producto, cociente de funciones y dominio de la función compuesta.', '(f \\circ g)(x) = f(g(x))'],
        ['Funciones Inyectivas, Sobreyectivas y Biyectivas', 'Prueba analítica de inyectividad, cálculo de la función inversa y simetría respecto a y = x.', 'f(f^{-1}(x)) = x'],
        ['Modelamiento Matemático con Funciones', 'Construcción de funciones de ingreso, costo, áreas y volúmenes a partir de enunciados.', 'A(x) = x(L - 2x)'],
        ['Función Exponencial y Logarítmica', 'Propiedades algebraicas, cambio de base, gráficas con asíntotas y crecimiento poblacional.', '\\log_b(xy) = \\log_b x + \\log_b y'],
        ['Repaso Intensivo — Examen Parcial', 'Entrenamiento con problemas de parciales universitarios (Semanas 1 a 7).', 'N(t) = N_0 e^{kt}'],
        ['Ecuaciones e Inecuaciones Exponenciales y Logarítmicas', 'Análisis de casos según la base b > 1 o 0 < b < 1 e intersección con restricciones.', '0 < b < 1 \\implies (b^x < b^y \\iff x > y)'],
        ['Circunferencia Trigonométrica y Funciones Sinusoidales', 'Amplitud, periodo, desfase y modelamiento de fenómenos armónicos.', 'y = A\\sin(\\omega x + \\varphi) + D'],
        ['Identidades Trigonométricas y Ángulos Compuestos', 'Identidades pitagóricas, ángulo doble, mitad y transformación de suma a producto.', '\\cos(2x) = \\cos^2 x - \\sin^2 x'],
        ['Funciones Trigonométricas Inversas', 'Restricción de dominios para arcsin, arccos, arctan y evaluación de expresiones mixtas.', '\\arcsin(x) + \\arccos(x) = \\frac{\\pi}{2}'],
        ['Ecuaciones e Inecuaciones Trigonométricas', 'Soluciones generales en R y soluciones particulares en [0, 2π].', '\\sin x = \\sin\\alpha \\implies x = k\\pi + (-1)^k\\alpha'],
        ['Noción Intuitiva de Límite y Límites Laterales', 'Aproximación numérica y gráfica, existencia del límite e indeterminación 0/0.', '\\lim_{x \\to a^-} f(x) = \\lim_{x \\to a^+} f(x) = L'],
        ['Asíntotas Verticales, Horizontales y Oblicuas', 'Comportamiento al infinito y bosquejo completo de funciones racionales.', 'm = \\lim_{x\\to\\infty}\\frac{f(x)}{x},\\; b = \\lim_{x\\to\\infty}(f(x)-mx)'],
        ['Repaso Intensivo — Examen Final', 'Maratón de problemas integradores rumbo al examen final.', '\\lim_{x \\to \\infty}\\left(1 + \\frac{1}{x}\\right)^x = e']
      ], 'kfF40MiS7zA')
    },
    {
      id: 'calculo-1',
      code: 'MAT-201',
      name: 'Cálculo I',
      teacher: 'Mg. Víctor Castro',
      schedule: 'Lun y Jue • 8:00 p.m.',
      level: '2.do Ciclo • Cálculo Diferencial (Gratuito)',
      accent: 'from-blue-700 to-blue-900',
      description: 'Cálculo diferencial de una variable real: límites algebraicos y trigonométricos, continuidad, la derivada, teoremas del valor medio, optimización y trazado de curvas.',
      exams: [
        { id: 'ex-c1-1', title: 'PC1 Resuelta — Límites y Continuidad', url: '' },
        { id: 'ex-c1-2', title: 'Examen Parcial Resuelto — Derivación Implícita y Tasas', url: '' },
        { id: 'ex-c1-3', title: 'Examen Final Resuelto — Optimización y Gráficas', url: '' }
      ],
      weeks: buildWeeksFromTopics([
        ['Definición Rigurosa de Límite y Propiedades', 'Definición ε-δ, leyes de los límites y teorema de compresión (sándwich).', '0 < |x - a| < \\delta \\implies |f(x) - L| < \\varepsilon'],
        ['Límites Algebraicos, Radicales y al Infinito', 'Racionalización doble, cambio de variable y órdenes de infinitud.', '\\lim_{x \\to a} \\frac{x^n - a^n}{x - a} = n a^{n-1}'],
        ['Límites Trigonométricos y Exponenciales Notables', 'Límites fundamentales trigonométricos y exponenciales de la forma 1^∞.', '\\lim_{x \\to 0} \\frac{\\sin x}{x} = 1'],
        ['Continuidad y Teorema del Valor Intermedio (TVI)', 'Tipos de discontinuidad, prolongación continua y existencia de raíces reales.', 'f(a)\\cdot f(b) < 0 \\implies \\exists c\\in(a,b): f(c)=0'],
        ['La Derivada por Definición y Recta Tangente', 'Interpretación geométrica y física, derivabilidad implica continuidad.', 'f\'(x) = \\lim_{h \\to 0} \\frac{f(x+h) - f(x)}{h}'],
        ['Reglas de Derivación y Orden Superior', 'Derivada de productos, cocientes, funciones trigonométricas y n-ésima derivada.', '\\left(\\frac{u}{v}\\right)\' = \\frac{u\'v - uv\'}{v^2}'],
        ['Regla de la Cadena y Derivación Implícita', 'Derivación de funciones compuestas, curvas implícitas y derivación logarítmica.', '\\frac{dy}{dx} = \\frac{dy}{du}\\cdot\\frac{du}{dx}'],
        ['Repaso Intensivo — Examen Parcial', 'Solución paso a paso de exámenes parciales de Cálculo I.', 'y - y_0 = f\'(x_0)(x - x_0)'],
        ['Derivada de la Función Inversa y Trigonométricas Inversas', 'Teorema de la función inversa y derivadas de arcsin, arctan, ln y exponenciales.', '(f^{-1})\'(b) = \\frac{1}{f\'(f^{-1}(b))}'],
        ['Razones de Cambio Relacionadas', 'Modelamiento de tasas respecto al tiempo en conos, escaleras, sombras y fluidos.', '\\frac{dV}{dt} = \\frac{dV}{dh}\\cdot\\frac{dh}{dt}'],
        ['Aproximación Lineal y Diferenciales', 'Linealización local y estimación de propagación de errores en mediciones.', '\\Delta y \\approx dy = f\'(x)\\,dx'],
        ['Teorema de Rolle y Teorema del Valor Medio (Lagrange)', 'Extremos absolutos en intervalos cerrados (Weierstrass) y consecuencias del TVM.', 'f\'(c) = \\frac{f(b) - f(a)}{b - a}'],
        ['Regla de L’Hôpital y Formas Indeterminadas', 'Evaluación de formas 0/0, ∞/∞, 0·∞, ∞−∞, 0^0 y 1^∞.', '\\lim_{x\\to a}\\frac{f(x)}{g(x)} = \\lim_{x\\to a}\\frac{f\'(x)}{g\'(x)}'],
        ['Monotonía, Concavidad y Trazado Completo de Curvas', 'Criterio de primera y segunda derivada, puntos de inflexión y gráfica detallada.', 'f\'\'(x) > 0 \\implies f \\text{ es cóncava hacia arriba}'],
        ['Problemas de Optimización Aplicada', 'Maximización de utilidades, volúmenes y minimización de costos y distancias.', 'f\'(x^*) = 0,\\; f\'\'(x^*) > 0 \\implies \\text{mínimo}'],
        ['Repaso Intensivo — Examen Final', 'Simulacro integral de Cálculo Diferencial con problemas de nivel avanzado.', 'P_n(x) = \\sum_{k=0}^n \\frac{f^{(k)}(a)}{k!}(x-a)^k']
      ], '9vKqVkMQHKk')
    },
    {
      id: 'calculo-2',
      code: 'MAT-202',
      name: 'Cálculo II',
      teacher: 'Mg. Víctor Castro',
      schedule: 'Mié y Vie • 8:00 p.m.',
      level: '3.er Ciclo • Cálculo Integral (Gratuito)',
      accent: 'from-emerald-600 to-cyan-700',
      description: 'Cálculo integral y aplicaciones geométricas/físicas: métodos de integración, Teorema Fundamental del Cálculo, integrales impropias, áreas, volúmenes y coordenadas polares.',
      exams: [
        { id: 'ex-c2-1', title: 'PC1 Resuelta — Métodos de Integración', url: '' },
        { id: 'ex-c2-2', title: 'Examen Parcial Resuelto — TFC e Integrales Definidas', url: '' },
        { id: 'ex-c2-3', title: 'Examen Final Resuelto — Volúmenes, Polares e Impropias', url: '' }
      ],
      weeks: buildWeeksFromTopics([
        ['Antiderivadas e Integral Indefinida', 'Primitivas inmediatas, linealidad de la integral y problemas de valor inicial.', '\\int f\'(x)\\,dx = f(x) + C'],
        ['Integración por Sustitución Algebraica', 'Cambio de variable e integrales que conducen a logaritmos y arcotangentes.', '\\int f(g(x))g\'(x)\\,dx = \\int f(u)\\,du'],
        ['Integración por Partes y Fórmulas de Reducción', 'Método ILATE, integración tabular e integrales cíclicas.', '\\int u\\,dv = u\\,v - \\int v\\,du'],
        ['Integrales de Potencias Trigonométricas', 'Potencias de seno, coseno, tangente, secante y productos de ángulos distintos.', '\\sin^2 x = \\frac{1 - \\cos(2x)}{2}'],
        ['Sustitución Trigonométrica', 'Eliminación de radicales √(a²−x²), √(a²+x²) y √(x²−a²) mediante triángulos.', 'x = a\\tan\\theta \\implies dx = a\\sec^2\\theta\\,d\\theta'],
        ['Descomposición en Fracciones Parciales', 'Factores lineales simples/repetidos y factores cuadráticos irreducibles.', '\\frac{P(x)}{(x-a)(x^2+bx+c)} = \\frac{A}{x-a} + \\frac{Bx+C}{x^2+bx+c}'],
        ['Sumas de Riemann e Integral Definida', 'Particiones, sumatorias notables, propiedades de simetría y acotación.', '\\int_a^b f(x)\\,dx = \\lim_{n\\to\\infty}\\sum_{i=1}^n f(x_i^*)\\Delta x'],
        ['Repaso Intensivo — Examen Parcial', 'Resolución completa de parciales pasados (Técnicas + Sumas de Riemann).', '\\frac{d}{dx}\\int_{g(x)}^{h(x)} f(t)\\,dt = f(h(x))h\'(x)-f(g(x))g\'(x)'],
        ['Primero y Segundo Teorema Fundamental del Cálculo', 'Derivación bajo signo integral (Leibniz), regla de Barrow y valor promedio.', '\\int_a^b f(x)\\,dx = F(b) - F(a)'],
        ['Integrales Impropias de Primera y Segunda Especie', 'Intervalos infinitos, asíntotas verticales y criterios de convergencia (p-integrales).', '\\int_1^{\\infty} \\frac{1}{x^p}\\,dx \\text{ converge } \\iff p > 1'],
        ['Funciones Especiales Gamma y Beta', 'Propiedades recursivas y evaluación rápida de integrales impropias trigonométricas.', '\\Gamma(n+1) = n\\,\\Gamma(n),\\; B(m,n)=\\frac{\\Gamma(m)\\Gamma(n)}{\\Gamma(m+n)}'],
        ['Área de Regiones Planas en Coordenadas Cartesianas', 'Integración respecto a x y respecto a y entre curvas que se intersecan.', 'A = \\int_a^b |f(x) - g(x)|\\,dx'],
        ['Volúmenes de Sólidos de Revolución: Discos, Arandelas y Capas', 'Rotación alrededor de ejes coordenados o rectas paralelas + Teorema de Pappus.', 'V = 2\\pi \\int_a^b r(x)\\,h(x)\\,dx'],
        ['Longitud de Arco y Área de Superficie de Revolución', 'Cálculo diferencial de arco ds en curvas cartesianas y paramétricas.', 'L = \\int_a^b \\sqrt{1 + [f\'(x)]^2}\\,dx'],
        ['Coordenadas Polares: Gráficas, Áreas y Longitud', 'Cardioides, rosas, lemniscatas e intersecciones en coordenadas polares.', 'A = \\frac{1}{2}\\int_{\\alpha}^{\\beta} [r(\\theta)]^2\\,d\\theta'],
        ['Repaso Intensivo — Examen Final', 'Simulacro integral de Cálculo II con solucionario completo.', 'V = \\pi \\int_a^b \\left([R(x)]^2 - [r(x)]^2\\right)dx']
      ], 'rfG8ce4nNh0')
    }
  ];

  const sampleStudents = [
    { id: 'st-1', name: 'Quispe Huamán, Alejandro', code: '20251042', uni: 'UNI', courses: ['mat-basica', 'calculo-1', 'calculo-2'] },
    { id: 'st-2', name: 'Rojas Mendoza, Valeria', code: '20252118', uni: 'PUCP', courses: ['mat-basica', 'fund-calculo', 'calculo-1'] },
    { id: 'st-3', name: 'Paredes Silva, Mateo', code: '20250891', uni: 'UNMSM', courses: ['mat-basica', 'fund-calculo', 'calculo-1', 'calculo-2'] },
    { id: 'st-4', name: 'Fernández Castro, Luciana', code: '20253304', uni: 'UPC', courses: ['fund-calculo', 'calculo-1'] },
    { id: 'st-5', name: 'Salazar Torres, Sebastián', code: '20251975', uni: 'UTEC', courses: ['calculo-1', 'calculo-2'] },
    { id: 'st-6', name: 'Delgado Vargas, Camila', code: '20254120', uni: 'ULima', courses: ['mat-basica', 'fund-calculo'] }
  ];

  // Asistencia precargada realista para Semanas 1..5
  const attendance = {};
  courses.forEach(c => {
    attendance[c.id] = {};
    for (let w = 1; w <= 5; w++) {
      attendance[c.id][w] = {};
      sampleStudents
        .filter(s => s.courses.includes(c.id))
        .forEach((s, idx) => {
          const pattern = (w + idx) % 7 === 0 ? 'T' : ((w + idx) % 11 === 0 ? 'F' : 'P');
          attendance[c.id][w][s.id] = pattern;
        });
    }
  });

  return {
    courses,
    students: sampleStudents,
    attendance,
    sessionDates: {},
    completedWeeks: {},
    studentNotes: {}
  };
}

// ============================================================================
// ESTADO DE LA APLICACIÓN + PERSISTENCIA LOCAL
// ============================================================================
let db = loadAcademyState();

const uiState = {
  view: 'landing',
  classroomCourseId: db.courses[0]?.id || '',
  classroomWeek: 1,
  teacherLoggedIn: false,
  teacherTab: 'weeks',
  editorCourseId: db.courses[0]?.id || '',
  editorWeek: 1,
  attCourseId: db.courses[0]?.id || '',
  attWeek: 1
};

function loadAcademyState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.courses) && parsed.courses.length) {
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
    showMitagiToast('Aviso: archivo PDF muy grande para caché local, usa link Drive para archivos pesados.');
  }
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showMitagiToast(msg) {
  const el = document.getElementById('mitagiToast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showMitagiToast._t);
  showMitagiToast._t = setTimeout(() => el.classList.add('hidden'), 2800);
}

function renderLatexInto(el, latexStr) {
  if (!el) return;
  const clean = String(latexStr || '').trim();
  if (!clean) {
    el.textContent = '—';
    return;
  }
  if (window.katex) {
    try {
      window.katex.render(clean, el, { throwOnError: false, displayMode: false });
      return;
    } catch {}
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
    /youtube\.com\/shorts\/([A-Za-z0-9_-]{11})/,
    /youtube\.com\/live\/([A-Za-z0-9_-]{11})/
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m && m[1]) return m[1];
  }
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  return '';
}

// ============================================================================
// NAVEGACIÓN PRINCIPAL (PORTADA | AULA VIRTUAL | INTRANET DOCENTE)
// ============================================================================
function switchAppView(view) {
  uiState.view = view;
  document.getElementById('viewLanding').classList.toggle('hidden', view !== 'landing');
  document.getElementById('viewClassroom').classList.toggle('hidden', view !== 'classroom');
  document.getElementById('viewTeacher').classList.toggle('hidden', view !== 'teacher');

  const mapping = [
    ['navBtnLanding', view === 'landing'],
    ['navBtnClassroom', view === 'classroom'],
    ['navBtnTeacher', view === 'teacher']
  ];
  mapping.forEach(([id, active]) => {
    const btn = document.getElementById(id);
    if (!btn) return;
    btn.classList.toggle('active', active);
    btn.classList.toggle('text-slate-300', !active);
  });

  if (view === 'landing') renderPublicLanding();
  if (view === 'classroom') renderClassroomView();
  if (view === 'teacher') renderTeacherPortal();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function enterCourseClassroom(courseId, weekNum = 1) {
  if (courseId) uiState.classroomCourseId = courseId;
  else if (!db.courses.some(c => c.id === uiState.classroomCourseId)) {
    uiState.classroomCourseId = db.courses[0]?.id || '';
  }
  uiState.classroomWeek = weekNum || 1;
  switchAppView('classroom');
}

// ============================================================================
// VISTA 1: PORTADA PÚBLICA Y MODAL DE INSCRIPCIÓN GRATUITA
// ============================================================================
function renderPublicLanding() {
  document.getElementById('brandTitleNav').textContent = CONFIG.nombreAcademia;
  document.getElementById('brandSubNav').textContent = CONFIG.subtitulo;
  document.getElementById('topCycleBanner').textContent = CONFIG.cicloBanner;
  document.getElementById('footerBrandName').textContent = `${CONFIG.nombreAcademia} — Academia de ${CONFIG.subtitulo}`;

  const totalCourses = db.courses.length;
  const totalWeeks = db.courses.reduce((acc, c) => acc + (c.weeks?.length || 16), 0);
  document.getElementById('statCoursesCount').textContent = String(totalCourses);
  document.getElementById('statTopicsCount').textContent = String(totalWeeks);

  renderLatexInto(
    document.getElementById('heroMathPreview'),
    '\\int_a^b f\'(x)\\,dx = f(b) - f(a) \\quad\\cdot\\quad \\lim_{x\\to 0}\\frac{\\sin x}{x}=1'
  );

  const grid = document.getElementById('publicCoursesGrid');
  if (!grid) return;

  grid.innerHTML = db.courses.map(c => {
    const publishedCount = (c.weeks || []).filter(w => w.status !== 'upcoming').length;
    const videoCount = (c.weeks || []).filter(w => Boolean(extractYoutubeEmbedId(w.youtubeUrl))).length;
    const sampleTopics = (c.weeks || []).slice(0, 4).map(w => `S${w.weekNumber}: ${w.title}`);

    return `
      <article class="mitagi-card rounded-3xl overflow-hidden flex flex-col justify-between">
        <div>
          <div class="p-6 bg-gradient-to-r ${esc(c.accent || 'from-blue-600 to-cyan-700')} text-white space-y-2">
            <div class="flex items-center justify-between gap-2">
              <span class="px-2.5 py-0.5 rounded-lg bg-black/25 font-mono text-[11px] font-bold">${esc(c.code)}</span>
              <span class="px-3 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-[10px] font-extrabold uppercase">Acceso 100% Gratuito</span>
            </div>
            <h3 class="font-math-display font-bold text-2xl leading-tight">${esc(c.name)}</h3>
            <p class="text-xs text-white/85 font-medium">${esc(c.level || 'Ciclo Universitario')}</p>
          </div>

          <div class="p-6 space-y-4">
            <p class="text-xs sm:text-sm text-slate-600 leading-relaxed">${esc(c.description)}</p>

            <div class="flex flex-wrap gap-2 text-[11px] font-bold text-slate-700">
              <span class="px-2.5 py-1 rounded-xl bg-slate-100"><i class="fa-solid fa-calendar-week text-blue-600 mr-1"></i>${publishedCount} / 16 semanas activas</span>
              <span class="px-2.5 py-1 rounded-xl bg-slate-100"><i class="fa-brands fa-youtube text-red-600 mr-1"></i>${videoCount} clases en video</span>
              <span class="px-2.5 py-1 rounded-xl bg-slate-100"><i class="fa-solid fa-user-tie text-indigo-600 mr-1"></i>${esc(c.teacher || 'Docente MITAGI')}</span>
            </div>

            <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-1">
              <span class="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">Primeros temas del sílabo:</span>
              ${sampleTopics.map(t => `<p class="text-xs text-slate-700 truncate">• ${esc(t)}</p>`).join('')}
            </div>
          </div>
        </div>

        <div class="px-6 pb-6 flex flex-wrap items-center justify-between gap-3">
          <span class="text-xs text-slate-500 font-semibold"><i class="fa-regular fa-clock mr-1"></i>${esc(c.schedule || 'Acceso 24/7')}</span>
          <button type="button" onclick="enterCourseClassroom('${esc(c.id)}', 1)"
            class="px-5 py-2.5 rounded-full bg-slate-900 hover:bg-blue-700 text-white text-xs font-extrabold inline-flex items-center gap-2 transition shadow-md">
            <span>Entrar Gratis (16 Semanas)</span>
            <i class="fa-solid fa-arrow-right text-[10px]"></i>
          </button>
        </div>
      </article>
    `;
  }).join('');
}

function openFreeSignupModal() {
  const sel = document.getElementById('pubRegCourse');
  if (sel) {
    sel.innerHTML = db.courses.map(c => `<option value="${esc(c.id)}">${esc(c.name)} (${esc(c.code)})</option>`).join('');
  }
  document.getElementById('freeSignupModal').classList.remove('hidden');
}

function closeFreeSignupModal() {
  document.getElementById('freeSignupModal').classList.add('hidden');
}

function submitPublicFreeSignup() {
  const name = document.getElementById('pubRegName').value.trim();
  const uni = document.getElementById('pubRegUni').value.trim();
  const courseId = document.getElementById('pubRegCourse').value;
  if (!name || !courseId) return;

  const codeGenerated = '2026' + String(Math.floor(1000 + Math.random() * 9000));
  db.students.push({
    id: 'st-' + Date.now(),
    name,
    code: codeGenerated,
    uni: uni || 'Universidad',
    courses: [courseId]
  });
  saveAcademyState();
  closeFreeSignupModal();
  document.getElementById('pubRegName').value = '';
  document.getElementById('pubRegUni').value = '';
  document.getElementById('pubRegPhone').value = '';
  showMitagiToast(`¡Inscrito gratis! Ya figuras en el padrón del curso (${codeGenerated}).`);
  enterCourseClassroom(courseId, 1);
}

// ============================================================================
// VISTA 2: AULA VIRTUAL DEL ESTUDIANTE (16 SEMANAS + YOUTUBE + PDFs)
// ============================================================================
function getActiveClassroomCourse() {
  return db.courses.find(c => c.id === uiState.classroomCourseId) || db.courses[0] || null;
}

function renderClassroomView() {
  const course = getActiveClassroomCourse();
  if (!course) return;
  uiState.classroomCourseId = course.id;

  // Píldoras de cursos
  const pillsEl = document.getElementById('classroomCoursePills');
  pillsEl.innerHTML = db.courses.map(c => {
    const active = c.id === course.id;
    return `
      <button type="button" onclick="selectClassroomCourse('${esc(c.id)}')"
        class="px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${active ? 'bg-slate-900 text-white shadow-md' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'}">
        ${esc(c.name)}
      </button>
    `;
  }).join('');

  document.getElementById('sidebarCourseName').textContent = `${course.name} (${course.code})`;
  document.getElementById('sidebarTeacherInfo').textContent = `${course.teacher || 'Docente MITAGI'} • ${course.schedule || 'Acceso libre'}`;

  // Progreso del estudiante
  const doneMap = db.completedWeeks[course.id] || {};
  const doneCount = Object.values(doneMap).filter(Boolean).length;
  const pct = Math.round((doneCount / 16) * 100);
  document.getElementById('studentProgressLabel').textContent = `${doneCount} / 16 semanas (${pct}%)`;
  document.getElementById('studentProgressBar').style.width = `${pct}%`;

  // Lista lateral de las 16 semanas
  const listEl = document.getElementById('weeksSidebarList');
  listEl.innerHTML = (course.weeks || []).map(w => {
    const isAct = w.weekNumber === uiState.classroomWeek;
    const isDone = Boolean(doneMap[w.weekNumber]);
    const hasVid = Boolean(extractYoutubeEmbedId(w.youtubeUrl));
    const isExamWeek = w.weekNumber === 8 || w.weekNumber === 16;

    return `
      <button type="button" onclick="selectClassroomWeek(${w.weekNumber})"
        class="week-item-btn ${isAct ? 'active' : ''} w-full text-left p-3 rounded-2xl flex items-start justify-between gap-2.5">
        <div class="min-w-0">
          <div class="flex items-center gap-1.5">
            <span class="text-[10px] font-extrabold uppercase tracking-wider ${isExamWeek ? 'text-amber-500' : 'week-sub-muted text-blue-600'}">
              Semana ${w.weekNumber}${w.weekNumber === 8 ? ' • Parcial' : (w.weekNumber === 16 ? ' • Final' : '')}
            </span>
            ${hasVid ? '<i class="fa-brands fa-youtube text-red-500 text-[11px]" title="Con video de YouTube"></i>' : ''}
          </div>
          <p class="text-xs font-bold leading-snug mt-0.5 line-clamp-2">${esc(w.title)}</p>
        </div>
        <span class="shrink-0 mt-1 text-sm ${isDone ? 'text-emerald-400' : 'opacity-30'}">
          <i class="fa-solid fa-circle-check"></i>
        </span>
      </button>
    `;
  }).join('');

  renderActiveWeekDetail(course);
  renderClassroomExams(course);
}

function selectClassroomCourse(courseId) {
  uiState.classroomCourseId = courseId;
  uiState.classroomWeek = 1;
  renderClassroomView();
}

function selectClassroomWeek(weekNumber) {
  uiState.classroomWeek = weekNumber;
  renderClassroomView();
}

function stepWeek(delta) {
  const next = Math.min(16, Math.max(1, uiState.classroomWeek + delta));
  selectClassroomWeek(next);
}

function renderActiveWeekDetail(course) {
  const week = (course.weeks || []).find(w => w.weekNumber === uiState.classroomWeek) || course.weeks[0];
  if (!week) return;

  document.getElementById('activeWeekBadge').textContent = `Semana ${week.weekNumber} de 16`;
  const chip = document.getElementById('activeWeekStatusChip');
  if (week.status === 'upcoming') {
    chip.textContent = '⏳ En preparación por el docente';
    chip.className = 'px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold';
  } else {
    chip.textContent = '✅ Clase Gratuita Habilitada';
    chip.className = 'px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold';
  }

  document.getElementById('activeWeekTitle').textContent = week.title;
  document.getElementById('activeWeekSummary').textContent = week.summary || 'Revisa el video explicativo y resuelve la guía práctica de esta semana.';
  renderLatexInto(document.getElementById('activeWeekFormula'), week.formula);

  // Botón completada
  const isDone = Boolean((db.completedWeeks[course.id] || {})[week.weekNumber]);
  const doneBtn = document.getElementById('btnToggleWeekDone');
  doneBtn.className = isDone
    ? 'px-4 py-2 rounded-full bg-emerald-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition'
    : 'px-4 py-2 rounded-full border border-slate-200 hover:border-emerald-500 text-slate-700 text-xs font-extrabold inline-flex items-center gap-1.5 transition';
  doneBtn.innerHTML = isDone
    ? '<i class="fa-solid fa-circle-check"></i><span>Semana completada</span>'
    : '<i class="fa-regular fa-circle-check"></i><span>Marcar completada</span>';

  // Video YouTube
  const ytId = extractYoutubeEmbedId(week.youtubeUrl);
  const videoBox = document.getElementById('activeVideoContainer');
  if (ytId) {
    videoBox.innerHTML = `
      <iframe
        src="https://www.youtube.com/embed/${ytId}?rel=0"
        title="${esc(week.title)}"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowfullscreen>
      </iframe>
    `;
  } else {
    videoBox.innerHTML = `
      <div class="yt-placeholder flex flex-col items-center justify-center text-center p-6 text-white bg-gradient-to-br from-[#071124] to-[#132a52]">
        <div class="w-14 h-14 rounded-2xl bg-white/10 text-cyan-300 flex items-center justify-center text-2xl mb-3">
          <i class="fa-brands fa-youtube"></i>
        </div>
        <p class="font-bold text-sm sm:text-base">Video de la Semana ${week.weekNumber} listo para vincular</p>
        <p class="text-xs text-slate-300 max-w-md mt-1">El docente puede pegar el link de su clase de YouTube desde la pestaña <strong>Intranet Docente → 16 Semanas &amp; Material</strong>.</p>
      </div>
    `;
  }

  // Tarjetas de PDFs / Materiales
  const matGrid = document.getElementById('activeWeekMaterialsGrid');
  const materials = [
    { key: 'theory', label: 'Teoría & Diapositivas', sub: week.pdfTheory ? 'PDF del docente listo' : 'Ficha teórica imprimible', icon: 'fa-book-open', color: 'text-blue-600 bg-blue-50', url: week.pdfTheory },
    { key: 'practice', label: 'Separata de Problemas', sub: week.pdfPractice ? 'PDF del docente listo' : 'Ejercicios propuestos PDF', icon: 'fa-file-pen', color: 'text-indigo-600 bg-indigo-50', url: week.pdfPractice },
    { key: 'solution', label: 'Solucionario Paso a Paso', sub: week.pdfSolution ? 'PDF del docente listo' : 'Desarrollo de referencia', icon: 'fa-file-circle-check', color: 'text-emerald-600 bg-emerald-50', url: week.pdfSolution }
  ];

  matGrid.innerHTML = materials.map(m => `
    <button type="button" onclick="openOrGenerateWeekMaterial('${esc(course.id)}', ${week.weekNumber}, '${m.key}')"
      class="p-3.5 rounded-2xl border border-slate-200 hover:border-blue-500 bg-white text-left flex items-center gap-3 transition group">
      <div class="w-10 h-10 rounded-xl ${m.color} flex items-center justify-center text-base shrink-0 group-hover:scale-105 transition">
        <i class="fa-solid ${m.icon}"></i>
      </div>
      <div class="min-w-0 flex-1">
        <span class="text-xs font-extrabold text-slate-900 block truncate">${m.label}</span>
        <span class="text-[11px] text-slate-500 block truncate">${m.sub}</span>
      </div>
      <i class="fa-solid fa-download text-slate-400 group-hover:text-blue-600 text-xs"></i>
    </button>
  `).join('');

  // Apuntes personales de esta semana
  const noteKey = `${course.id}_W${week.weekNumber}`;
  document.getElementById('studentWeekNotes').value = db.studentNotes[noteKey] || '';
}

function openOrGenerateWeekMaterial(courseId, weekNum, type) {
  const course = db.courses.find(c => c.id === courseId);
  const week = course?.weeks?.find(w => w.weekNumber === weekNum);
  if (!course || !week) return;

  const directUrl = type === 'theory' ? week.pdfTheory : (type === 'practice' ? week.pdfPractice : week.pdfSolution);
  if (directUrl && directUrl.trim()) {
    const win = window.open(directUrl.trim(), '_blank');
    if (!win) window.location.href = directUrl.trim();
    return;
  }

  // Si aún no hay PDF externo cargado, genera una hoja académica imprimible en vivo
  const docTitle = type === 'theory'
    ? 'Resumen Teórico y Propiedades'
    : (type === 'practice' ? 'Separata de Problemas Propuestos' : 'Solucionario Guía Paso a Paso');

  const htmlSheet = `<!DOCTYPE html>
  <html lang="es"><head><meta charset="UTF-8"><title>MITAGI - ${esc(course.name)} - Semana ${week.weekNumber}</title>
  <style>
    body { font-family: 'DM Sans', system-ui, sans-serif; max-width: 780px; margin: 36px auto; color: #0f172a; line-height: 1.6; padding: 0 20px; }
    .head { border-bottom: 3px solid #1d4ed8; padding-bottom: 12px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center; }
    .badge { background: #dbeafe; color: #1e40af; padding: 4px 10px; border-radius: 99px; font-size: 12px; font-weight: bold; }
    .box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 12px; padding: 16px; margin: 16px 0; }
    .btn { background: #0f172a; color: #fff; border: 0; padding: 10px 18px; border-radius: 8px; cursor: pointer; font-weight: bold; }
    @media print { .no-print { display: none; } }
  </style></head><body>
    <div class="no-print" style="text-align:right;margin-bottom:14px;">
      <button class="btn" onclick="window.print()">🖨️ Imprimir / Guardar como PDF</button>
    </div>
    <div class="head">
      <div>
        <strong style="font-size:20px;">MITAGI • Academia de Matemáticas Universitarias</strong><br>
        <span style="color:#475569;font-size:13px;">Curso Gratuito: ${esc(course.name)} (${esc(course.code)}) — ${esc(course.teacher)}</span>
      </div>
      <span class="badge">Semana ${week.weekNumber} de 16</span>
    </div>
    <h1 style="font-size:22px;margin-bottom:4px;">${docTitle}: ${esc(week.title)}</h1>
    <p>${esc(week.summary)}</p>
    <div class="box">
      <strong>Expresión / Propiedad Central (LaTeX):</strong><br>
      <code style="font-size:15px;color:#1d4ed8;">${esc(week.formula)}</code>
    </div>
    <h3>Ejercicios Tipo Examen Universitario</h3>
    <ol>
      <li>Demuestre analíticamente la propiedad fundamental estudiada en <em>${esc(week.title)}</em> justificando cada axioma o teorema empleado.</li>
      <li>Determine el conjunto de valores o condiciones de existencia para el problema modelo desarrollado en la clase en video de la Semana ${week.weekNumber}.</li>
      <li>Problema reto nivel Práctica Calificada / Examen Parcial aplicado a ciencias e ingeniería.</li>
    </ol>
    <p style="margin-top:36px;font-size:12px;color:#64748b;border-top:1px solid #e2e8f0;padding-top:10px;">
      Material académico gratuito generado en MITAGI. El docente puede reemplazar esta ficha subiendo su propio PDF desde la Intranet Docente.
    </p>
  </body></html>`;

  const blob = new Blob([htmlSheet], { type: 'text/html;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  window.open(blobUrl, '_blank');
}

function toggleCurrentWeekCompleted() {
  const course = getActiveClassroomCourse();
  if (!course) return;
  if (!db.completedWeeks[course.id]) db.completedWeeks[course.id] = {};
  const cur = Boolean(db.completedWeeks[course.id][uiState.classroomWeek]);
  db.completedWeeks[course.id][uiState.classroomWeek] = !cur;
  saveAcademyState();
  renderClassroomView();
  showMitagiToast(!cur ? `¡Semana ${uiState.classroomWeek} marcada como completada!` : `Semana ${uiState.classroomWeek} desmarcada.`);
}

function saveStudentWeekNote() {
  const course = getActiveClassroomCourse();
  if (!course) return;
  const key = `${course.id}_W${uiState.classroomWeek}`;
  db.studentNotes[key] = document.getElementById('studentWeekNotes').value;
  saveAcademyState();
  const hint = document.getElementById('studentNotesSavedHint');
  if (hint) hint.textContent = '✓ Guardado';
}

function renderClassroomExams(course) {
  const box = document.getElementById('courseExamsList');
  if (!box) return;
  const exams = course.exams || [];
  if (!exams.length) {
    box.innerHTML = '<p class="text-xs text-slate-400">El docente aún no ha publicado exámenes pasados en este curso.</p>';
    return;
  }
  box.innerHTML = exams.map(ex => `
    <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2">
      <div class="flex items-center gap-2.5 min-w-0">
        <i class="fa-solid fa-file-pdf text-rose-500"></i>
        <span class="text-xs font-bold text-slate-800 truncate">${esc(ex.title)}</span>
      </div>
      <button type="button" onclick="openExamResource('${esc(course.id)}', '${esc(ex.id)}')"
        class="px-3 py-1 rounded-full bg-white border border-slate-200 hover:border-blue-500 text-[11px] font-extrabold text-blue-700 shrink-0">
        Abrir
      </button>
    </div>
  `).join('');
}

function openExamResource(courseId, examId) {
  const course = db.courses.find(c => c.id === courseId);
  const ex = (course?.exams || []).find(e => e.id === examId);
  if (!ex) return;
  if (ex.url && ex.url.trim()) {
    window.open(ex.url.trim(), '_blank');
  } else {
    openOrGenerateWeekMaterial(courseId, 8, 'practice');
  }
}

function askTeacherAboutTopic() {
  const course = getActiveClassroomCourse();
  const week = course?.weeks?.find(w => w.weekNumber === uiState.classroomWeek);
  if (!course || !week) return;
  const msg = `Hola profesor de MITAGI, tengo una consulta sobre *${course.name}* — *Semana ${week.weekNumber}: ${week.title}*.`;
  window.open(`https://wa.me/${CONFIG.whatsappDocente}?text=${encodeURIComponent(msg)}`, '_blank');
}

// ============================================================================
// VISTA 3: INTRANET DOCENTE (LOGIN + 16 SEMANAS + ASISTENCIA EXCEL + CURSOS)
// ============================================================================
function renderTeacherPortal() {
  document.getElementById('teacherLoginCard').classList.toggle('hidden', uiState.teacherLoggedIn);
  document.getElementById('teacherWorkspace').classList.toggle('hidden', !uiState.teacherLoggedIn);
  if (uiState.teacherLoggedIn) {
    switchTeacherTab(uiState.teacherTab);
  }
}

function submitTeacherLogin() {
  const pass = document.getElementById('tLoginPass').value.trim();
  const errEl = document.getElementById('tLoginError');
  if (pass !== CONFIG.claveDocente && pass !== '123456') {
    errEl.textContent = `Clave incorrecta. Para esta maqueta usa: ${CONFIG.claveDocente}`;
    errEl.classList.remove('hidden');
    return;
  }
  errEl.classList.add('hidden');
  uiState.teacherLoggedIn = true;
  renderTeacherPortal();
  showMitagiToast('Bienvenido al Panel Docente de MITAGI');
}

function logoutTeacher() {
  uiState.teacherLoggedIn = false;
  renderTeacherPortal();
}

function switchTeacherTab(tab) {
  uiState.teacherTab = tab;
  document.getElementById('teacherTabWeeks').classList.toggle('hidden', tab !== 'weeks');
  document.getElementById('teacherTabAttendance').classList.toggle('hidden', tab !== 'attendance');
  document.getElementById('teacherTabCourses').classList.toggle('hidden', tab !== 'courses');

  const tabs = [
    ['tTabBtnWeeks', tab === 'weeks'],
    ['tTabBtnAttendance', tab === 'attendance'],
    ['tTabBtnCourses', tab === 'courses']
  ];
  tabs.forEach(([id, active]) => {
    const b = document.getElementById(id);
    if (!b) return;
    b.className = active
      ? 'px-3.5 py-2 rounded-xl bg-white text-slate-900 transition font-extrabold'
      : 'px-3.5 py-2 rounded-xl text-slate-200 hover:bg-white/10 transition font-extrabold';
  });

  if (tab === 'weeks') renderTeacherWeeksEditor();
  if (tab === 'attendance') renderTeacherAttendance();
  if (tab === 'courses') renderTeacherCoursesManager();
}

// -------------------- SUB-TAB 1: EDITOR DE 16 SEMANAS Y MATERIALES --------------------
function renderTeacherWeeksEditor() {
  if (!db.courses.length) return;
  if (!db.courses.some(c => c.id === uiState.editorCourseId)) {
    uiState.editorCourseId = db.courses[0].id;
  }

  const sel = document.getElementById('tEditorCourseSelect');
  sel.innerHTML = db.courses.map(c =>
    `<option value="${esc(c.id)}" ${c.id === uiState.editorCourseId ? 'selected' : ''}>[${esc(c.code)}] ${esc(c.name)}</option>`
  ).join('');

  const course = db.courses.find(c => c.id === uiState.editorCourseId);
  if (!course) return;

  const wGrid = document.getElementById('tEditorWeeksGrid');
  wGrid.innerHTML = (course.weeks || []).map(w => {
    const active = w.weekNumber === uiState.editorWeek;
    const hasYt = Boolean(extractYoutubeEmbedId(w.youtubeUrl));
    const hasPdf = Boolean(w.pdfTheory || w.pdfPractice || w.pdfSolution);
    return `
      <button type="button" onclick="selectTeacherWeekToEdit(${w.weekNumber})"
        class="p-2.5 rounded-xl border text-center transition ${active ? 'bg-slate-900 text-white border-slate-900 shadow-md' : 'bg-slate-50 hover:bg-blue-50 border-slate-200 text-slate-800'}">
        <span class="text-xs font-extrabold block">S${w.weekNumber}</span>
        <div class="flex items-center justify-center gap-1 mt-1 text-[9px]">
          <i class="fa-brands fa-youtube ${hasYt ? 'text-red-500' : 'opacity-25'}"></i>
          <i class="fa-solid fa-file-pdf ${hasPdf ? 'text-blue-500' : 'opacity-25'}"></i>
        </div>
      </button>
    `;
  }).join('');

  loadWeekIntoTeacherForm(course, uiState.editorWeek);
  renderTeacherExamsManageList(course);
}

function onTeacherEditorCourseChange() {
  uiState.editorCourseId = document.getElementById('tEditorCourseSelect').value;
  uiState.editorWeek = 1;
  renderTeacherWeeksEditor();
}

function selectTeacherWeekToEdit(weekNum) {
  uiState.editorWeek = weekNum;
  renderTeacherWeeksEditor();
}

function loadWeekIntoTeacherForm(course, weekNum) {
  const w = (course.weeks || []).find(x => x.weekNumber === weekNum);
  if (!w) return;
  document.getElementById('tFormWeekChip').textContent = `${course.name} • Semana ${w.weekNumber} de 16`;
  document.getElementById('twTitle').value = w.title || '';
  document.getElementById('twStatus').value = w.status || 'published';
  document.getElementById('twSummary').value = w.summary || '';
  document.getElementById('twYoutubeUrl').value = w.youtubeUrl || '';
  document.getElementById('twFormula').value = w.formula || '';
  document.getElementById('twPdfTheory').value = w.pdfTheory || '';
  document.getElementById('twPdfPractice').value = w.pdfPractice || '';
  document.getElementById('twPdfSolution').value = w.pdfSolution || '';

  updateTeacherYoutubePreview();
  updateTeacherFormulaPreview();
}

function updateTeacherYoutubePreview() {
  const url = document.getElementById('twYoutubeUrl').value.trim();
  const info = document.getElementById('twYoutubePreviewInfo');
  const id = extractYoutubeEmbedId(url);
  if (!url) {
    info.innerHTML = '<span class="text-slate-500">Sin enlace de YouTube aún (se mostrará aviso en el aula).</span>';
  } else if (id) {
    info.innerHTML = `<span class="text-emerald-700 font-bold"><i class="fa-solid fa-circle-check mr-1"></i>Video detectado correctamente (ID: <code>${id}</code>) — listo para reproducirse en el Aula Virtual.</span>`;
  } else {
    info.innerHTML = '<span class="text-amber-700 font-bold">Verifica el link: pega una dirección válida de YouTube (ej. youtube.com/watch?v=... o youtu.be/...).</span>';
  }
}

function insertLatexSnippet(snippet) {
  const input = document.getElementById('twFormula');
  input.value = snippet;
  updateTeacherFormulaPreview();
}

function updateTeacherFormulaPreview() {
  const val = document.getElementById('twFormula').value;
  renderLatexInto(document.getElementById('twFormulaLivePreview'), val);
}

function handleLocalPdfUpload(event, targetInputId) {
  const file = event.target.files?.[0];
  if (!file) return;
  if (file.size > 2.5 * 1024 * 1024) {
    // Para PDFs mayores a 2.5MB usamos Blob URL de sesión y avisamos
    const tempUrl = URL.createObjectURL(file);
    document.getElementById(targetInputId).value = tempUrl;
    showMitagiToast(`PDF "${file.name}" cargado para esta sesión.`);
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    document.getElementById(targetInputId).value = String(reader.result || '');
    showMitagiToast(`PDF "${file.name}" adjuntado correctamente.`);
  };
  reader.readAsDataURL(file);
}

function saveTeacherWeekChanges() {
  const course = db.courses.find(c => c.id === uiState.editorCourseId);
  const w = (course?.weeks || []).find(x => x.weekNumber === uiState.editorWeek);
  if (!course || !w) return;

  w.title = document.getElementById('twTitle').value.trim() || `Tema Semana ${w.weekNumber}`;
  w.status = document.getElementById('twStatus').value;
  w.summary = document.getElementById('twSummary').value.trim();
  w.youtubeUrl = document.getElementById('twYoutubeUrl').value.trim();
  w.formula = document.getElementById('twFormula').value.trim();
  w.pdfTheory = document.getElementById('twPdfTheory').value.trim();
  w.pdfPractice = document.getElementById('twPdfPractice').value.trim();
  w.pdfSolution = document.getElementById('twPdfSolution').value.trim();

  saveAcademyState();
  renderTeacherWeeksEditor();
  showMitagiToast(`¡Guardado! Semana ${w.weekNumber} de ${course.name} actualizada.`);
}

function previewEditedWeekInClassroom() {
  saveTeacherWeekChanges();
  enterCourseClassroom(uiState.editorCourseId, uiState.editorWeek);
}

function renderTeacherExamsManageList(course) {
  const list = document.getElementById('tEditorExamsManageList');
  const exams = course.exams || [];
  list.innerHTML = exams.map(ex => `
    <div class="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-[11px]">
      <span class="font-semibold text-slate-700 truncate">${esc(ex.title)}</span>
      <button type="button" onclick="deleteExamFromCourse('${esc(ex.id)}')" class="text-rose-600 hover:text-rose-800 font-bold shrink-0">
        <i class="fa-solid fa-trash"></i>
      </button>
    </div>
  `).join('');
}

function addExamToCurrentCourse() {
  const course = db.courses.find(c => c.id === uiState.editorCourseId);
  if (!course) return;
  const title = document.getElementById('newExamTitleInput').value.trim();
  const url = document.getElementById('newExamUrlInput').value.trim();
  if (!title) {
    showMitagiToast('Escribe el título de la práctica o examen.');
    return;
  }
  if (!Array.isArray(course.exams)) course.exams = [];
  course.exams.push({ id: 'ex-' + Date.now(), title, url });
  document.getElementById('newExamTitleInput').value = '';
  document.getElementById('newExamUrlInput').value = '';
  saveAcademyState();
  renderTeacherExamsManageList(course);
  showMitagiToast('Examen agregado al curso.');
}

function deleteExamFromCourse(examId) {
  const course = db.courses.find(c => c.id === uiState.editorCourseId);
  if (!course) return;
  course.exams = (course.exams || []).filter(e => e.id !== examId);
  saveAcademyState();
  renderTeacherExamsManageList(course);
}

// -------------------- SUB-TAB 2: ASISTENCIA + EXPORTACIÓN EXCEL (.XLS) --------------------
function renderTeacherAttendance() {
  if (!db.courses.length) return;
  if (!db.courses.some(c => c.id === uiState.attCourseId)) {
    uiState.attCourseId = db.courses[0].id;
  }

  const cSel = document.getElementById('attCourseSelect');
  cSel.innerHTML = db.courses.map(c =>
    `<option value="${esc(c.id)}" ${c.id === uiState.attCourseId ? 'selected' : ''}>[${esc(c.code)}] ${esc(c.name)}</option>`
  ).join('');

  const course = db.courses.find(c => c.id === uiState.attCourseId);
  const wSel = document.getElementById('attWeekSelect');
  wSel.innerHTML = (course?.weeks || []).map(w =>
    `<option value="${w.weekNumber}" ${w.weekNumber === uiState.attWeek ? 'selected' : ''}>Semana ${w.weekNumber}: ${esc(w.title.slice(0, 34))}</option>`
  ).join('');

  const dateKey = `${uiState.attCourseId}_W${uiState.attWeek}`;
  const dateInput = document.getElementById('attDateInput');
  dateInput.value = db.sessionDates[dateKey] || new Date().toISOString().slice(0, 10);

  renderAttendanceRosterTable();
}

function onAttendanceFilterChange() {
  uiState.attCourseId = document.getElementById('attCourseSelect').value;
  uiState.attWeek = Number(document.getElementById('attWeekSelect').value) || 1;
  renderTeacherAttendance();
}

function saveAttendanceSessionDate() {
  const dateKey = `${uiState.attCourseId}_W${uiState.attWeek}`;
  db.sessionDates[dateKey] = document.getElementById('attDateInput').value;
  saveAcademyState();
}

function getCourseRosterStudents(courseId) {
  return db.students.filter(s => (s.courses || []).includes(courseId));
}

function computeStudentCourseStats(courseId, studentId) {
  const courseAtt = db.attendance[courseId] || {};
  let P = 0, T = 0, J = 0, F = 0, recorded = 0;
  for (let w = 1; w <= 16; w++) {
    const val = courseAtt[w]?.[studentId];
    if (!val) continue;
    recorded++;
    if (val === 'P') P++;
    else if (val === 'T') T++;
    else if (val === 'J') J++;
    else if (val === 'F') F++;
  }
  // P y J cuentan 100%, T cuenta 0.5 para porcentaje efectivo
  const effective = P + J + T * 0.5;
  const pct = recorded > 0 ? Math.round((effective / recorded) * 100) : 100;
  return { P, T, J, F, recorded, pct };
}

function renderAttendanceRosterTable() {
  const courseId = uiState.attCourseId;
  const weekNum = uiState.attWeek;
  const students = getCourseRosterStudents(courseId);
  const weekRecords = db.attendance[courseId]?.[weekNum] || {};

  let cP = 0, cT = 0, cJ = 0, cF = 0;
  students.forEach(s => {
    const st = weekRecords[s.id];
    if (st === 'P') cP++;
    else if (st === 'T') cT++;
    else if (st === 'J') cJ++;
    else if (st === 'F') cF++;
  });

  document.getElementById('attSummaryKpis').innerHTML = `
    <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200">
      <span class="text-[10px] font-bold uppercase text-slate-400 block">Matriculados</span>
      <span class="text-lg font-extrabold text-slate-900">${students.length}</span>
    </div>
    <div class="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
      <span class="text-[10px] font-bold uppercase text-emerald-700 block">Presentes (P)</span>
      <span class="text-lg font-extrabold text-emerald-800">${cP}</span>
    </div>
    <div class="p-3 rounded-2xl bg-amber-50 border border-amber-200">
      <span class="text-[10px] font-bold uppercase text-amber-700 block">Tardanzas (T)</span>
      <span class="text-lg font-extrabold text-amber-800">${cT}</span>
    </div>
    <div class="p-3 rounded-2xl bg-sky-50 border border-sky-200">
      <span class="text-[10px] font-bold uppercase text-sky-700 block">Justificados (J)</span>
      <span class="text-lg font-extrabold text-sky-800">${cJ}</span>
    </div>
    <div class="p-3 rounded-2xl bg-rose-50 border border-rose-200">
      <span class="text-[10px] font-bold uppercase text-rose-700 block">Faltas (F)</span>
      <span class="text-lg font-extrabold text-rose-800">${cF}</span>
    </div>
  `;

  const tbody = document.getElementById('attendanceTableBody');
  if (!students.length) {
    tbody.innerHTML = `
      <tr><td colspan="6" class="py-8 text-center text-slate-400 font-semibold">
        No hay estudiantes registrados en este curso. Usa el botón "+ Alumno" para inscribir.
      </td></tr>
    `;
    return;
  }

  tbody.innerHTML = students.map((s, idx) => {
    const cur = weekRecords[s.id] || '';
    const stats = computeStudentCourseStats(courseId, s.id);
    const lowAlert = stats.recorded > 0 && stats.pct < 70;

    return `
      <tr class="hover:bg-slate-50/80 transition">
        <td class="py-3 px-4 font-mono text-slate-400 font-bold">${idx + 1}</td>
        <td class="py-3 px-4 font-bold text-slate-900">${esc(s.name)}</td>
        <td class="py-3 px-4">
          <span class="font-mono text-[11px] text-slate-600">${esc(s.code || 'S/C')}</span>
          <span class="ml-1.5 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-extrabold">${esc(s.uni || 'UNIV')}</span>
        </td>
        <td class="py-3 px-4">
          <div class="flex items-center justify-center gap-1.5">
            ${['P', 'T', 'J', 'F'].map(mark => `
              <button type="button" onclick="setStudentAttendance('${esc(s.id)}', '${mark}')"
                class="att-pill ${cur === mark ? `active-${mark}` : ''}"
                title="${mark === 'P' ? 'Presente' : mark === 'T' ? 'Tardanza' : mark === 'J' ? 'Justificado' : 'Falta'}">
                ${mark}
              </button>
            `).join('')}
          </div>
        </td>
        <td class="py-3 px-4 text-center">
          <span class="px-2.5 py-1 rounded-full text-[11px] font-extrabold ${lowAlert ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-800'}">
            ${stats.pct}% (${stats.P}P / ${stats.F}F)
          </span>
        </td>
        <td class="py-3 px-4 text-right">
          <button type="button" onclick="removeStudentFromCourse('${esc(s.id)}')" title="Retirar del curso"
            class="text-slate-400 hover:text-rose-600 px-2 py-1">
            <i class="fa-solid fa-user-minus"></i>
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

function setStudentAttendance(studentId, status) {
  const cId = uiState.attCourseId;
  const w = uiState.attWeek;
  if (!db.attendance[cId]) db.attendance[cId] = {};
  if (!db.attendance[cId][w]) db.attendance[cId][w] = {};
  db.attendance[cId][w][studentId] = status;
  saveAcademyState();
  renderAttendanceRosterTable();
}

function markAllStudentsAttendance(status) {
  const cId = uiState.attCourseId;
  const w = uiState.attWeek;
  if (!db.attendance[cId]) db.attendance[cId] = {};
  if (!db.attendance[cId][w]) db.attendance[cId][w] = {};
  getCourseRosterStudents(cId).forEach(s => {
    db.attendance[cId][w][s.id] = status;
  });
  saveAcademyState();
  renderAttendanceRosterTable();
  showMitagiToast(`Semana ${w}: todos marcados como Presente (P).`);
}

function toggleAddStudentBox() {
  document.getElementById('addStudentInlineForm').classList.toggle('hidden');
}

function submitNewStudentRoster() {
  const name = document.getElementById('nsName').value.trim();
  const code = document.getElementById('nsCode').value.trim() || ('2026' + Math.floor(1000 + Math.random() * 9000));
  const uni = document.getElementById('nsUni').value.trim() || 'UNIV';
  if (!name) return;

  db.students.push({
    id: 'st-' + Date.now(),
    name,
    code,
    uni,
    courses: [uiState.attCourseId]
  });
  document.getElementById('nsName').value = '';
  document.getElementById('nsCode').value = '';
  document.getElementById('nsUni').value = '';
  document.getElementById('addStudentInlineForm').classList.add('hidden');
  saveAcademyState();
  renderAttendanceRosterTable();
  showMitagiToast(`Estudiante ${name} agregado al registro.`);
}

function removeStudentFromCourse(studentId) {
  const st = db.students.find(s => s.id === studentId);
  if (!st) return;
  if (!confirm(`¿Retirar a ${st.name} de este curso?`)) return;
  st.courses = (st.courses || []).filter(c => c !== uiState.attCourseId);
  saveAcademyState();
  renderAttendanceRosterTable();
}

// Exporta Matriz Completa de 16 Semanas en formato Excel (.xls con colores y tildes UTF-8)
function exportAttendanceExcel() {
  const course = db.courses.find(c => c.id === uiState.attCourseId);
  if (!course) return;
  const students = getCourseRosterStudents(course.id);
  const courseAtt = db.attendance[course.id] || {};

  const cellColor = (v) => {
    if (v === 'P') return 'background:#dcfce7;color:#166534;font-weight:bold;';
    if (v === 'T') return 'background:#fef3c7;color:#92400e;font-weight:bold;';
    if (v === 'J') return 'background:#e0f2fe;color:#075985;font-weight:bold;';
    if (v === 'F') return 'background:#fee2e2;color:#991b1b;font-weight:bold;';
    return 'color:#94a3b8;';
  };

  let weekHeaders = '';
  for (let w = 1; w <= 16; w++) {
    weekHeaders += `<th style="background:#0f172a;color:#ffffff;padding:6px;border:1px solid #334155;">S${w}</th>`;
  }

  const rowsHtml = students.map((s, idx) => {
    const stats = computeStudentCourseStats(course.id, s.id);
    let weekCells = '';
    for (let w = 1; w <= 16; w++) {
      const val = courseAtt[w]?.[s.id] || '-';
      weekCells += `<td style="text-align:center;border:1px solid #cbd5e1;padding:5px;${cellColor(val)}">${val}</td>`;
    }
    const pctStyle = stats.pct < 70
      ? 'background:#fee2e2;color:#991b1b;font-weight:bold;'
      : 'background:#ecfdf5;color:#065f46;font-weight:bold;';

    return `
      <tr>
        <td style="border:1px solid #cbd5e1;padding:5px;text-align:center;">${idx + 1}</td>
        <td style="border:1px solid #cbd5e1;padding:5px;font-weight:bold;">${esc(s.name)}</td>
        <td style="border:1px solid #cbd5e1;padding:5px;text-align:center;">${esc(s.code)}</td>
        <td style="border:1px solid #cbd5e1;padding:5px;text-align:center;">${esc(s.uni)}</td>
        ${weekCells}
        <td style="border:1px solid #cbd5e1;padding:5px;text-align:center;">${stats.P}</td>
        <td style="border:1px solid #cbd5e1;padding:5px;text-align:center;">${stats.T}</td>
        <td style="border:1px solid #cbd5e1;padding:5px;text-align:center;">${stats.J}</td>
        <td style="border:1px solid #cbd5e1;padding:5px;text-align:center;">${stats.F}</td>
        <td style="border:1px solid #cbd5e1;padding:5px;text-align:center;${pctStyle}">${stats.pct}%</td>
      </tr>
    `;
  }).join('');

  const excelDoc = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
    <head><meta charset="UTF-8"></head>
    <body>
      <table>
        <tr>
          <td colspan="25" style="font-size:16px;font-weight:bold;background:#071124;color:#ffffff;padding:10px;">
            MITAGI — REGISTRO OFICIAL DE ASISTENCIA UNIVERSITARIA (16 SEMANAS)
          </td>
        </tr>
        <tr>
          <td colspan="25" style="font-size:12px;background:#e2e8f0;padding:6px;">
            <strong>Curso:</strong> ${esc(course.name)} (${esc(course.code)}) &nbsp;|&nbsp;
            <strong>Docente:</strong> ${esc(course.teacher)} &nbsp;|&nbsp;
            <strong>Fecha exportación:</strong> ${new Date().toLocaleDateString('es-PE')}
          </td>
        </tr>
        <tr>
          <th style="background:#0f172a;color:#ffffff;padding:6px;border:1px solid #334155;">N°</th>
          <th style="background:#0f172a;color:#ffffff;padding:6px;border:1px solid #334155;">Apellidos y Nombres</th>
          <th style="background:#0f172a;color:#ffffff;padding:6px;border:1px solid #334155;">Código</th>
          <th style="background:#0f172a;color:#ffffff;padding:6px;border:1px solid #334155;">Universidad</th>
          ${weekHeaders}
          <th style="background:#065f46;color:#ffffff;padding:6px;border:1px solid #334155;">Total P</th>
          <th style="background:#92400e;color:#ffffff;padding:6px;border:1px solid #334155;">Total T</th>
          <th style="background:#075985;color:#ffffff;padding:6px;border:1px solid #334155;">Total J</th>
          <th style="background:#991b1b;color:#ffffff;padding:6px;border:1px solid #334155;">Total F</th>
          <th style="background:#1d4ed8;color:#ffffff;padding:6px;border:1px solid #334155;">% Asist.</th>
        </tr>
        ${rowsHtml}
      </table>
    </body></html>
  `;

  const blob = new Blob(['\ufeff', excelDoc], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Asistencia_MITAGI_${course.code}_16_Semanas.xls`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  showMitagiToast('¡Archivo Excel (.xls) descargado con las 16 semanas!');
}

function exportCurrentWeekCsv() {
  const course = db.courses.find(c => c.id === uiState.attCourseId);
  if (!course) return;
  const w = uiState.attWeek;
  const students = getCourseRosterStudents(course.id);
  const weekAtt = db.attendance[course.id]?.[w] || {};

  const lines = [
    ['N', 'Estudiante', 'Codigo', 'Universidad', `Semana_${w}`, 'Porcentaje_Ciclo'].join(',')
  ];
  students.forEach((s, i) => {
    const st = computeStudentCourseStats(course.id, s.id);
    const safeName = `"${String(s.name).replace(/"/g, '""')}"`;
    lines.push([i + 1, safeName, s.code, s.uni, weekAtt[s.id] || 'Sin marcar', `${st.pct}%`].join(','));
  });

  const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Asistencia_${course.code}_Semana_${w}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  showMitagiToast(`CSV de la Semana ${w} descargado.`);
}

// -------------------- SUB-TAB 3: CREAR, MODIFICAR O QUITAR CURSOS --------------------
function renderTeacherCoursesManager() {
  const list = document.getElementById('teacherCoursesManageList');
  list.innerHTML = db.courses.map(c => `
    <div class="mitagi-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
      <div class="space-y-1 min-w-0 flex-1">
        <div class="flex items-center gap-2">
          <span class="px-2.5 py-0.5 rounded-lg bg-slate-900 text-white font-mono text-[11px] font-bold">${esc(c.code)}</span>
          <h4 class="font-bold text-sm sm:text-base text-slate-900 truncate">${esc(c.name)}</h4>
          <span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">Gratuito • 16 sem.</span>
        </div>
        <p class="text-xs text-slate-500 truncate">${esc(c.teacher)} • ${esc(c.schedule)}</p>
      </div>
      <div class="flex items-center gap-1.5 shrink-0">
        <button type="button" onclick="openCourseInWeekEditor('${esc(c.id)}')"
          class="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-extrabold">
          Editar 16 Temas
        </button>
        <button type="button" onclick="loadCourseIntoEditForm('${esc(c.id)}')"
          class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold">
          Modificar
        </button>
        <button type="button" onclick="deleteCourseById('${esc(c.id)}')"
          class="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold">
          Quitar
        </button>
      </div>
    </div>
  `).join('');
}

function openCourseInWeekEditor(courseId) {
  uiState.editorCourseId = courseId;
  uiState.editorWeek = 1;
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
  document.getElementById('cfLevel').value = c.level || '';
  document.getElementById('cfDesc').value = c.description || '';
  document.getElementById('courseFormBadge').textContent = `Editando ${c.code}`;
  document.getElementById('courseFormHeading').textContent = `Modificar: ${c.name}`;
}

function resetCourseForm() {
  document.getElementById('cfEditId').value = '';
  document.getElementById('cfName').value = '';
  document.getElementById('cfCode').value = '';
  document.getElementById('cfTeacher').value = '';
  document.getElementById('cfSchedule').value = '';
  document.getElementById('cfLevel').value = '';
  document.getElementById('cfDesc').value = '';
  document.getElementById('courseFormBadge').textContent = 'Nuevo Curso Gratuito';
  document.getElementById('courseFormHeading').textContent = 'Crear o Editar Curso';
}

function saveCourseFromForm() {
  const editId = document.getElementById('cfEditId').value.trim();
  const name = document.getElementById('cfName').value.trim();
  const code = document.getElementById('cfCode').value.trim().toUpperCase();
  const teacher = document.getElementById('cfTeacher').value.trim() || 'Mg. Docente MITAGI';
  const schedule = document.getElementById('cfSchedule').value.trim() || 'Acceso Libre 24/7';
  const level = document.getElementById('cfLevel').value.trim() || 'Universitario • Acceso Gratuito';
  const description = document.getElementById('cfDesc').value.trim() || 'Curso universitario gratuito estructurado en 16 semanas completas.';

  if (!name || !code) return;

  if (editId) {
    const c = db.courses.find(x => x.id === editId);
    if (c) {
      c.name = name;
      c.code = code;
      c.teacher = teacher;
      c.schedule = schedule;
      c.level = level;
      c.description = description;
    }
    showMitagiToast(`Curso "${name}" actualizado.`);
  } else {
    const newId = 'curso-' + Date.now();
    const defaultWeeks = Array.from({ length: 16 }, (_, idx) => {
      const n = idx + 1;
      const defaultTitle = n === 8
        ? 'Repaso Intensivo — Examen Parcial'
        : (n === 16 ? 'Repaso Intensivo — Examen Final' : `Tema Universitario — Semana ${n}`);
      return {
        weekNumber: n,
        title: defaultTitle,
        summary: `Contenido teórico y práctico correspondiente a la Semana ${n} del curso ${name}.`,
        formula: 'f(x) = \\sum_{n=0}^{\\infty} a_n x^n',
        youtubeUrl: '',
        pdfTheory: '',
        pdfPractice: '',
        pdfSolution: '',
        status: 'published'
      };
    });

    db.courses.push({
      id: newId,
      code,
      name,
      teacher,
      schedule,
      level,
      accent: 'from-blue-600 to-indigo-700',
      description,
      exams: [],
      weeks: defaultWeeks
    });
    showMitagiToast(`¡Curso gratuito "${name}" creado con sus 16 semanas!`);
  }

  saveAcademyState();
  resetCourseForm();
  renderTeacherCoursesManager();
}

function deleteCourseById(courseId) {
  if (db.courses.length <= 1) {
    showMitagiToast('Debe quedar al menos un curso activo en la plataforma.');
    return;
  }
  const c = db.courses.find(x => x.id === courseId);
  if (!c) return;
  if (!confirm(`¿Seguro que deseas quitar el curso "${c.name}" y sus 16 semanas?`)) return;
  db.courses = db.courses.filter(x => x.id !== courseId);
  saveAcademyState();
  renderTeacherCoursesManager();
  showMitagiToast(`Curso "${c.name}" eliminado.`);
}

function resetDemoAcademyData() {
  if (!confirm('¿Restaurar los 4 cursos iniciales (Matemática Básica, Fundamentos de Cálculo, Cálculo I y Cálculo II) y asistencias de ejemplo?')) return;
  localStorage.removeItem(STORAGE_KEY);
  db = getInitialSeedData();
  uiState.classroomCourseId = db.courses[0].id;
  uiState.editorCourseId = db.courses[0].id;
  uiState.attCourseId = db.courses[0].id;
  renderTeacherPortal();
  showMitagiToast('Datos iniciales de MITAGI restaurados.');
}

// ============================================================================
// ARRANQUE INICIAL
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
  renderPublicLanding();
});
