// ============================================================================
// MITAGI v2.0 — Modelo de Datos, Reglas de Notas/Asistencia y Semillas Reales
// ============================================================================
const CONFIG = {
  nombreAcademia: 'MITAGI',
  subtitulo: 'Matemáticas Universitarias',
  cicloBanner: 'Ciclo Universitario Abierto • Cursos y Semanas Personalizadas • Notas, Asistencia y Aula Virtual',
  whatsappDocente: '51992507489',
  usuarioDocente: 'docente@mitagi.edu.pe',
  claveDocente: 'MITAGI2026'
};

const STORAGE_KEY = 'mitagi_platform_state_v2';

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
      youtubeUrl: num <= 6 ? `https://www.youtube.com/watch?v=${sampleYtId}` : '',
      resources: [
        { id: makeId('res'), kind: 'Teoría PDF', title: `Teoria_${prefix}_${num}.pdf`, url: '' },
        { id: makeId('res'), kind: 'Guía Práctica', title: `Guia_Problemas_S${num}.pdf`, url: '' },
        { id: makeId('res'), kind: 'Solucionario', title: `Solucionario_S${num}.pdf`, url: '' }
      ],
      status: 'published'
    };
  });
}

function defaultEvalSchema() {
  return [
    { id: 'ev-pc1', name: 'PC 1', weight: 15 },
    { id: 'ev-pc2', name: 'PC 2', weight: 15 },
    { id: 'ev-par', name: 'Parcial', weight: 30 },
    { id: 'ev-fin', name: 'Final', weight: 40 }
  ];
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
      accent: 'bg-[#0a1628]',
      weekPrefix: 'Semana',
      passingGrade: 11,
      evalSchema: defaultEvalSchema(),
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
      accent: 'bg-[#0b242b]',
      weekPrefix: 'Semana',
      passingGrade: 11,
      evalSchema: defaultEvalSchema(),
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
      accent: 'bg-[#102a4c]',
      weekPrefix: 'Semana',
      passingGrade: 11,
      evalSchema: defaultEvalSchema(),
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
        ['Repaso Intensivo — Examen Final', 'Simulacro integral de Cálculo Diferencial con nivel avanzado.', 'P_n(x) = \\sum_{k=0}^n \\frac{f^{(k)}(a)}{k!}(x-a)^k']
      ], '9vKqVkMQHKk')
    },
    {
      id: 'calculo-2',
      code: 'MAT-202',
      name: 'Cálculo II',
      teacher: 'Mg. Víctor Castro',
      schedule: 'Mié y Vie • 8:00 p.m.',
      level: '3.er Ciclo • Cálculo Integral (Gratuito)',
      accent: 'bg-[#1e293b]',
      weekPrefix: 'Semana',
      passingGrade: 11,
      evalSchema: defaultEvalSchema(),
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

  const attendance = {};
  const grades = {};
  courses.forEach((c, cIdx) => {
    attendance[c.id] = {};
    grades[c.id] = {};
    c.weeks.slice(0, 5).forEach((w, wIdx) => {
      attendance[c.id][w.id] = {};
      sampleStudents
        .filter(s => s.courses.includes(c.id))
        .forEach((s, idx) => {
          const pattern = (wIdx + idx + 1) % 7 === 0 ? 'T' : ((wIdx + idx + 1) % 11 === 0 ? 'F' : 'P');
          attendance[c.id][w.id][s.id] = pattern;
        });
    });

    sampleStudents
      .filter(s => s.courses.includes(c.id))
      .forEach((s, idx) => {
        const base = 12 + ((idx * 2 + cIdx) % 7);
        grades[c.id][s.id] = {
          scores: {
            'ev-pc1': Math.min(20, base + 1),
            'ev-pc2': Math.min(20, Math.max(8, base - 1)),
            'ev-par': Math.min(20, base),
            'ev-fin': Math.min(20, base + (idx % 2 === 0 ? 2 : -1))
          },
          note: base >= 15 ? 'Destacado' : ''
        };
      });
  });

  const notices = [
    {
      id: 'nt-1',
      title: 'Maratón de Examen Parcial — Cálculo I y II',
      courseName: 'Todos los cursos',
      date: '2026-12-08',
      body: 'Este sábado revisaremos exámenes pasados PUCP, UNI y UNMSM en vivo. Descarguen la separata de la Semana 8 antes de ingresar.'
    },
    {
      id: 'nt-2',
      title: 'Publicación de Notas PC1 y PC2',
      courseName: 'Matemática Básica',
      date: '2026-12-05',
      body: 'Ya pueden revisar su promedio ponderado actualizado en la pestaña Mis Notas dentro del Portal del Estudiante.'
    }
  ];

  return {
    courses,
    students: sampleStudents,
    attendance,
    grades,
    notices,
    sessionDates: {},
    completedWeeks: {},
    studentNotes: {},
    reportConfig: {
      weights: { P: 100, T: 75, J: 100, F: 0 },
      minPercent: 70,
      title: 'Reporte Oficial de Asistencia',
      cycle: 'Ciclo Universitario 2026-I',
      signer: 'Mg. Víctor Castro — Dirección Académica',
      footerNote: 'Documento generado desde la Intranet Académica MITAGI.',
      cols: { code: true, uni: true, weekly: true, totals: true, percent: true, status: true }
    }
  };
}

// ============================================================================
// HELPERS PUROS DE CÁLCULO, FORMATO Y RENDER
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

function getCourseRosterStudents(courseId) {
  return (db.students || []).filter(s => Array.isArray(s.courses) && s.courses.includes(courseId));
}

function computeStudentGradeSummary(course, studentId) {
  const schema = Array.isArray(course?.evalSchema) ? course.evalSchema : [];
  const entry = ((db.grades || {})[course?.id] || {})[studentId] || { scores: {}, note: '' };
  const scores = entry.scores || {};
  const passing = Number(course?.passingGrade ?? 11);

  let weightedSum = 0;
  let gradedWeight = 0;
  let totalWeight = 0;

  schema.forEach(ev => {
    const w = Number(ev.weight) || 0;
    totalWeight += w;
    const raw = scores[ev.id];
    if (raw !== undefined && raw !== null && raw !== '' && !Number.isNaN(Number(raw))) {
      weightedSum += Number(raw) * w;
      gradedWeight += w;
    }
  });

  if (gradedWeight === 0) {
    return { average: null, gradedWeight: 0, totalWeight, status: 'Sin notas', note: entry.note || '' };
  }

  const avg = Number((weightedSum / gradedWeight).toFixed(2));
  let status = 'Desaprobado';
  if (avg >= passing) status = 'Aprobado';
  else if (avg >= passing - 1.5) status = 'En riesgo';

  return { average: avg, gradedWeight, totalWeight, status, note: entry.note || '' };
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

  if (recorded === 0) {
    return { P, T, J, F, recorded: 0, pct: null, status: 'Sin registro' };
  }
  const pct = Math.round(scoreSum / recorded);
  const status = pct >= Number(cfg.minPercent ?? 70) ? 'Habilitado' : 'En riesgo';
  return { P, T, J, F, recorded, pct, status };
}
