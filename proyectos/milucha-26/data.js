(function () {
  const STORAGE_KEY = 'milucha_intranet_v2';

  const SEDES = [
    { id: '3-marias', name: 'Sede 3 Marías', district: 'Manchay, Pachacámac' },
    { id: 'portada', name: 'Sede Portada', district: 'Manchay, Pachacámac' },
    { id: 'dunas', name: 'Sede Dunas', district: 'Manchay, Pachacámac' }
  ];

  const CICLOS = [
    { id: 'anual-sm', name: 'Anual San Marcos', turno: 'Mañana / Tarde', pension: 240 },
    { id: 'semestral-uni', name: 'Semestral UNI', turno: 'Mañana', pension: 260 },
    { id: 'repaso', name: 'Repaso Intensivo', turno: 'Tarde', pension: 220 },
    { id: 'escolar', name: 'Ciclo Escolar', turno: 'Tarde', pension: 180 }
  ];

  const AULAS = [
    { id: '3M-A1', sedeId: '3-marias', cicloId: 'anual-sm', name: 'Aula 101', turno: 'Mañana', capacidad: 50, ocupados: 48 },
    { id: '3M-A2', sedeId: '3-marias', cicloId: 'anual-sm', name: 'Aula 102', turno: 'Mañana', capacidad: 50, ocupados: 47 },
    { id: '3M-A3', sedeId: '3-marias', cicloId: 'anual-sm', name: 'Aula 103', turno: 'Tarde', capacidad: 50, ocupados: 50 },
    { id: 'PO-U1', sedeId: 'portada', cicloId: 'semestral-uni', name: 'Aula 201', turno: 'Mañana', capacidad: 45, ocupados: 42 },
    { id: 'PO-U2', sedeId: 'portada', cicloId: 'semestral-uni', name: 'Aula 202', turno: 'Mañana', capacidad: 45, ocupados: 38 },
    { id: 'PO-U3', sedeId: 'portada', cicloId: 'semestral-uni', name: 'Aula 203', turno: 'Tarde', capacidad: 45, ocupados: 32 },
    { id: 'DU-R1', sedeId: 'dunas', cicloId: 'repaso', name: 'Aula 301', turno: 'Mañana', capacidad: 45, ocupados: 45 },
    { id: 'DU-R2', sedeId: 'dunas', cicloId: 'repaso', name: 'Aula 302', turno: 'Tarde', capacidad: 45, ocupados: 40 }
  ];

  function calcScore(b, m) {
    return Number((b * 20 - m * 1.125).toFixed(2));
  }

  const STUDENTS = [
    { id: 'st-1', dni: '74128901', code: 'ML-2026-0148', name: 'Vargas Quispe, Mateo', sedeId: '3-marias', aulaId: '3M-A1', cicloId: 'anual-sm', turno: 'Mañana', apoderado: 'Rosa Quispe', phone: '987654321', pensionStatus: 'Al día', monto: 240, ultimoPago: '02/12/2026', simulacros: [1080, 1125, 1180, 1220, 1265, 1310, 1365, 1412.5], buenas: 72, malas: 24, blanco: 4 },
    { id: 'st-2', dni: '75239012', code: 'ML-2026-0149', name: 'Rojas Mendoza, Valeria', sedeId: '3-marias', aulaId: 'PO-U1', cicloId: 'semestral-uni', turno: 'Mañana', apoderado: 'Carlos Rojas', phone: '991234567', pensionStatus: 'Al día', monto: 260, ultimoPago: '03/12/2026', simulacros: [1190, 1230, 1280, 1330, 1380, 1420, 1495, 1545], buenas: 79, malas: 31, blanco: 10 },
    { id: 'st-3', dni: '76340123', code: 'ML-2026-0150', name: 'Paredes Silva, Diego', sedeId: '3-marias', aulaId: '3M-A1', cicloId: 'anual-sm', turno: 'Mañana', apoderado: 'Elena Silva', phone: '984512309', pensionStatus: 'Por vencer', monto: 240, ultimoPago: '05/11/2026', simulacros: [920, 960, 1005, 1045, 1090, 1120, 1175, 1215], buenas: 62, malas: 22, blanco: 16 },
    { id: 'st-4', dni: '73451234', code: 'ML-2026-0151', name: 'Cárdenas Ruiz, Camila', sedeId: '3-marias', aulaId: 'PO-U2', cicloId: 'semestral-uni', turno: 'Mañana', apoderado: 'Jorge Cárdenas', phone: '976543210', pensionStatus: 'Vencido', monto: 260, ultimoPago: '01/11/2026', simulacros: [1010, 1050, 1085, 1120, 1150, 1195, 1220, 1265], buenas: 65, malas: 31, blanco: 24 },
    { id: 'st-5', dni: '74562345', code: 'ML-2026-0152', name: 'Flores Gálvez, Luciana', sedeId: '3-marias', aulaId: '3M-A2', cicloId: 'anual-sm', turno: 'Mañana', apoderado: 'María Gálvez', phone: '965432198', pensionStatus: 'Al día', monto: 240, ultimoPago: '04/12/2026', simulacros: [1090, 1140, 1185, 1220, 1260, 1310, 1365, 1390], buenas: 71, malas: 26, blanco: 3 },
    { id: 'st-6', dni: '75673456', code: 'ML-2026-0153', name: 'Salazar Torres, Sebastián', sedeId: 'portada', aulaId: 'PO-U1', cicloId: 'semestral-uni', turno: 'Mañana', apoderado: 'Luis Salazar', phone: '954321876', pensionStatus: 'Al día', monto: 260, ultimoPago: '02/12/2026', simulacros: [990, 1040, 1080, 1120, 1165, 1210, 1280, 1325], buenas: 68, malas: 31, blanco: 1 },
    { id: 'st-7', dni: '76784567', code: 'ML-2026-0154', name: 'Delgado Vargas, Sofía', sedeId: 'portada', aulaId: 'DU-R1', cicloId: 'repaso', turno: 'Mañana', apoderado: 'Ana Vargas', phone: '943218765', pensionStatus: 'Por vencer', monto: 220, ultimoPago: '06/11/2026', simulacros: [1150, 1195, 1230, 1275, 1310, 1350, 1405, 1460], buenas: 75, malas: 35, blanco: 10 },
    { id: 'st-8', dni: '73895678', code: 'ML-2026-0155', name: 'Mendoza Cruz, Fabricio', sedeId: 'portada', aulaId: '3M-A3', cicloId: 'anual-sm', turno: 'Tarde', apoderado: 'Pedro Mendoza', phone: '932187654', pensionStatus: 'Vencido', monto: 240, ultimoPago: '28/10/2026', simulacros: [840, 880, 915, 955, 995, 1030, 1085, 1130], buenas: 58, malas: 26, blanco: 16 },
    { id: 'st-9', dni: '74906789', code: 'ML-2026-0156', name: 'Vásquez León, Daniela', sedeId: 'dunas', aulaId: 'DU-R1', cicloId: 'repaso', turno: 'Mañana', apoderado: 'Carmen León', phone: '921876543', pensionStatus: 'Al día', monto: 220, ultimoPago: '01/12/2026', simulacros: [1120, 1160, 1205, 1240, 1290, 1330, 1380, 1425], buenas: 73, malas: 31, blanco: 16 },
    { id: 'st-10', dni: '75017890', code: 'ML-2026-0157', name: 'Torres Medina, Piero', sedeId: 'dunas', aulaId: 'DU-R2', cicloId: 'repaso', turno: 'Tarde', apoderado: 'Juan Torres', phone: '912345678', pensionStatus: 'Al día', monto: 220, ultimoPago: '05/12/2026', simulacros: [950, 995, 1035, 1075, 1105, 1155, 1205, 1250], buenas: 64, malas: 26, blanco: 10 }
  ];

  const ATTENDANCE = [
    { id: 'att-1', studentId: 'st-1', sedeId: '3-marias', aulaId: '3M-A1', date: '09/12/2026', time: '07:41', status: 'Puntual', method: 'Pistola USB', waSent: true },
    { id: 'att-2', studentId: 'st-2', sedeId: '3-marias', aulaId: 'PO-U1', date: '09/12/2026', time: '07:38', status: 'Puntual', method: 'QR Móvil', waSent: true },
    { id: 'att-3', studentId: 'st-3', sedeId: '3-marias', aulaId: '3M-A1', date: '09/12/2026', time: '07:58', status: 'Tardanza', method: 'Pistola USB', waSent: true },
    { id: 'att-4', studentId: 'st-4', sedeId: '3-marias', aulaId: 'PO-U2', date: '09/12/2026', time: '--:--', status: 'Falta', method: 'Sistema', waSent: false },
    { id: 'att-5', studentId: 'st-6', sedeId: 'portada', aulaId: 'PO-U1', date: '09/12/2026', time: '07:43', status: 'Puntual', method: 'Pistola USB', waSent: true }
  ];

  const MATERIALES = [
    { id: 'mat-1', curso: 'Álgebra', titulo: 'Boletín Sem. 08: Polinomios y Factorización', ciclo: 'Anual San Marcos', tipo: 'Boletín PDF', fecha: '08/12/2026', archivo: 'boletin_algebra_s08.pdf' },
    { id: 'mat-2', curso: 'Geometría', titulo: 'Práctica Dirigida: Triángulos y Congruencia', ciclo: 'Anual San Marcos', tipo: 'Práctica Dirigida', fecha: '08/12/2026', archivo: 'practica_geometria_s08.pdf' },
    { id: 'mat-3', curso: 'Física', titulo: 'Seminario UNI: Dinámica y Trabajo Mecánico', ciclo: 'Semestral UNI', tipo: 'Boletín PDF', fecha: '07/12/2026', archivo: 'seminario_fisica_uni.pdf' },
    { id: 'mat-4', curso: 'Química', titulo: 'Tabla Periódica y Enlace Químico', ciclo: 'Anual San Marcos', tipo: 'Boletín PDF', fecha: '07/12/2026', archivo: 'boletin_quimica_s08.pdf' },
    { id: 'mat-5', curso: 'RV', titulo: 'Comprensión Lectora: Textos Filosóficos', ciclo: 'Repaso Intensivo', tipo: 'Práctica Dirigida', fecha: '06/12/2026', archivo: 'rv_textos_repaso.pdf' },
    { id: 'mat-6', curso: 'RM', titulo: 'Clase Grabada: Razonamiento Lógico y Certezas', ciclo: 'Anual San Marcos', tipo: 'Enlace de Video', fecha: '06/12/2026', archivo: 'https://dccorp.lat/clases/rm-s08' },
    { id: 'mat-7', curso: 'Historia', titulo: 'Solucionario: Culturas Preíncas e Incas', ciclo: 'Anual San Marcos', tipo: 'Boletín PDF', fecha: '05/12/2026', archivo: 'historia_solucionario_s08.pdf' }
  ];

  const WA_QUEUE = [
    { id: 'wa-1', time: '07:41', sede: 'Sede 3 Marías', to: 'Rosa Quispe (987654321)', type: 'Ingreso Puntual', status: 'Enviado', text: '🦉 *Academia MI LUCHA*: Estimada Rosa, su hijo(a) Mateo Vargas registró ingreso PUNTUAL a las 07:41 a.m.' },
    { id: 'wa-2', time: '07:58', sede: 'Sede 3 Marías', to: 'Elena Silva (984512309)', type: 'Tardanza', status: 'Enviado', text: '🦉 *Academia MI LUCHA*: Estimada Elena, su hijo(a) Diego Paredes ingresó con TARDANZA a las 07:58 a.m.' },
    { id: 'wa-3', time: '08:30', sede: 'Sede Portada', to: 'Pedro Mendoza (932187654)', type: 'Recordatorio Pensión', status: 'En cola', text: '🦉 *Academia MI LUCHA*: Estimado Pedro, le recordamos que la pensión de Fabricio Mendoza (S/ 240) se encuentra vencida.' }
  ];

  const STAFF = [
    { id: 'stf-1', dni: '42189012', code: 'DOC-001', name: 'Prof. Carlos Mendoza', role: 'Docente', specialty: 'Álgebra', area: 'Aula 101 (Anual SM)', scheduleStart: '08:00', scheduleEnd: '10:00', checkIn: '07:52', status: 'Puntual', lateMinutes: 0, monthlyHours: 64, hourlyRate: 40, paid: false, replacement: '' },
    { id: 'stf-2', dni: '45890123', code: 'DOC-002', name: 'Prof. Valeria Quispe', role: 'Docente', specialty: 'Habilidad Verbal', area: 'Aula 102 (Semestral UNI)', scheduleStart: '08:00', scheduleEnd: '10:00', checkIn: '08:11', status: 'Tardanza', lateMinutes: 11, monthlyHours: 58, hourlyRate: 38, paid: false, replacement: '' },
    { id: 'stf-3', dni: '41234567', code: 'DOC-003', name: 'Prof. Jorge Huamán', role: 'Docente', specialty: 'Física', area: 'Aula 201 (Repaso)', scheduleStart: '10:00', scheduleEnd: '12:00', checkIn: '--:--', status: 'Pendiente', lateMinutes: 0, monthlyHours: 48, hourlyRate: 40, paid: false, replacement: '' },
    { id: 'stf-4', dni: '46789012', code: 'COR-001', name: 'Lic. Andrea Paredes', role: 'Coordinador', specialty: 'Coordinadora Académica', area: 'Piso 1 - Dirección', scheduleStart: '07:30', scheduleEnd: '16:30', checkIn: '07:25', status: 'Puntual', lateMinutes: 0, monthlyHours: 160, hourlyRate: 20, paid: true, replacement: '' },
    { id: 'stf-5', dni: '47890123', code: 'COR-002', name: 'Br. Luis Tello', role: 'Coordinador', specialty: 'Coordinador / Auxiliar Puerta', area: 'Puerta Principal', scheduleStart: '07:30', scheduleEnd: '16:30', checkIn: '07:28', status: 'Puntual', lateMinutes: 0, monthlyHours: 160, hourlyRate: 18, paid: true, replacement: '' }
  ];

  const KPI_DETAILS = {
    ocupacionPct: 91.2,
    ciclosDesglose: [
      { ciclo: 'Anual San Marcos', total: 145, aulas: [
        { name: 'Aula 101 Mañana', count: 48, cap: 50, lleno: false },
        { name: 'Aula 102 Mañana', count: 47, cap: 50, lleno: false },
        { name: 'Aula 103 Tarde', count: 50, cap: 50, lleno: true }
      ]},
      { ciclo: 'Semestral UNI', total: 112, aulas: [
        { name: 'Aula 201 Mañana', count: 42, cap: 45, lleno: false },
        { name: 'Aula 202 Mañana', count: 38, cap: 45, lleno: false },
        { name: 'Aula 203 Tarde', count: 32, cap: 45, lleno: false }
      ]},
      { ciclo: 'Repaso Intensivo', total: 85, aulas: [
        { name: 'Aula 301 Mañana', count: 45, cap: 45, lleno: true },
        { name: 'Aula 302 Tarde', count: 40, cap: 45, lleno: false }
      ]}
    ],
    asistenciaHoy: { pct: 91.8, puntuales: 294, tardanzas: 20, faltas: 28 },
    riesgoDesercion: [
      { id: 'rd-1', dni: '76340123', name: 'Paredes Silva, Diego', ciclo: 'Anual SM', aula: 'Aula 101', phone: '984512309', motivo: '2 faltas seguidas (Lun-Mar)', status: 'Pendiente' },
      { id: 'rd-2', dni: '73451234', name: 'Cárdenas Ruiz, Camila', ciclo: 'Semestral UNI', aula: 'Aula 202', phone: '976543210', motivo: '3 faltas esta semana', status: 'Pendiente' },
      { id: 'rd-3', dni: '73895678', name: 'Mendoza Cruz, Fabricio', ciclo: 'Anual SM', aula: 'Aula 103', phone: '932187654', motivo: '2 faltas + pensión vencida', status: 'Pendiente' },
      { id: 'rd-4', dni: '76451235', name: 'Alarcón Pérez, Bruno', ciclo: 'Repaso', aula: 'Aula 302', phone: '955443322', motivo: '2 faltas injustificadas', status: 'Pendiente' },
      { id: 'rd-5', dni: '74239013', name: 'Huamán Castillo, Rodrigo', ciclo: 'Anual SM', aula: 'Aula 102', phone: '977665544', motivo: '2 faltas (salud)', status: 'Contactado' },
      { id: 'rd-6', dni: '75112233', name: 'Castillo Vega, Piero', ciclo: 'Semestral UNI', aula: 'Aula 201', phone: '988112233', motivo: '2 faltas consecutivas', status: 'Pendiente' },
      { id: 'rd-7', dni: '74998877', name: 'Ramos Tito, Lucía', ciclo: 'Repaso', aula: 'Aula 301', phone: '977889900', motivo: '2 faltas sin aviso', status: 'Pendiente' },
      { id: 'rd-8', dni: '76554433', name: 'Napa Ortiz, Kevin', ciclo: 'Anual SM', aula: 'Aula 101', phone: '966554411', motivo: '3 faltas en la semana', status: 'Pendiente' },
      { id: 'rd-9', dni: '73221100', name: 'Gómez Luján, Sofía', ciclo: 'Semestral UNI', aula: 'Aula 203', phone: '955221100', motivo: '2 faltas injustificadas', status: 'Contactado' }
    ],
    simulacro08: {
      promedio: 1168,
      delta: '+42 pts vs. Sem #07',
      zonaComputo: 48,
      top5: [
        { name: 'Rojas Mendoza, Valeria', ciclo: 'Semestral UNI', score: 1545 },
        { name: 'Delgado Vargas, Sofía', ciclo: 'Repaso Intensivo', score: 1460 },
        { name: 'Vásquez León, Daniela', ciclo: 'Repaso Intensivo', score: 1425 },
        { name: 'Vargas Quispe, Mateo', ciclo: 'Anual San Marcos', score: 1412.5 },
        { name: 'Flores Gálvez, Luciana', ciclo: 'Anual San Marcos', score: 1390 }
      ],
      cursos: [
        { name: 'Habilidad Verbal (RV)', pct: 74 },
        { name: 'Habilidad Lógico-Matemática (RM)', pct: 68 },
        { name: 'Aritmética', pct: 61 },
        { name: 'Álgebra', pct: 54 },
        { name: 'Geometría', pct: 51 },
        { name: 'Física', pct: 46 },
        { name: 'Química', pct: 41 }
      ],
      evolucionLabels: ['Sem 01', 'Sem 02', 'Sem 03', 'Sem 04', 'Sem 05', 'Sem 06', 'Sem 07', 'Sem 08'],
      anualSM: [940, 965, 990, 1020, 1065, 1090, 1126, 1168],
      semestralUNI: [910, 935, 960, 980, 1015, 1040, 1085, 1120],
      repaso: [1060, 1090, 1120, 1150, 1190, 1210, 1245, 1290]
    },
    recaudacion: {
      pctAlDia: 85.4,
      recaudadoMes: 86400,
      recaudadoHoy: 3150,
      porCobrar: 14850,
      vencidos: 27,
      egresos: 34200,
      medios: { yapePlin: 58, transferencia: 27, efectivo: 15 }
    }
  };

  const TEACHER_MATERIALS = [
    { id: 'tm-1', target: 'ALL', type: 'Boletín General', title: 'Directiva Sem. 09: Estructura del Simulacro Dominical', uploadedBy: 'Lic. Andrea Paredes', date: '09/12/2026', fileName: 'directiva_simulacro_s09.pdf' },
    { id: 'tm-2', target: 'stf-1', type: 'Tema Asignado', title: 'Temario Álgebra Sem. 09: Funciones y Logaritmos', uploadedBy: 'Lic. Andrea Paredes', date: '09/12/2026', fileName: 'temario_algebra_s09.pdf' },
    { id: 'tm-3', target: 'stf-2', type: 'Tema Asignado', title: 'Temario RV Sem. 09: Inferencia y Extrapolación', uploadedBy: 'Lic. Andrea Paredes', date: '08/12/2026', fileName: 'temario_rv_s09.pdf' }
  ];

  const INTERNAL_CHAT = [
    { id: 'ch-1', channel: 'sala-docentes-y-coordinacion', sender: 'Lic. Andrea Paredes', role: 'Coordinación', time: '07:45', text: 'Buenos días equipo. Ya se subió la directiva del Simulacro #09 para todos los docentes.', ref: '' },
    { id: 'ch-2', channel: 'sala-docentes-y-coordinacion', sender: 'Prof. Carlos Mendoza', role: 'Profesor', time: '07:54', text: 'Recibido Lic. Andrea, ya estoy en Aula 101 con el material de Álgebra listo.', ref: 'Aula 101' },
    { id: 'ch-3', channel: 'direccion-y-coordinacion', sender: 'Dirección General', role: 'Dirección', time: '08:15', text: 'Priorizar llamadas de tutoría a los 9 alumnos en riesgo de deserción antes del mediodía.', ref: '' },
    { id: 'ch-4', channel: 'soporte-tecnico-dccorp', sender: 'Admin DC Corp', role: 'Admin', time: '08:20', text: 'Pistola USB de Sede Portada calibrada correctamente. Servidor al 99.98% Uptime.', ref: '' },
    { id: 'ch-5', channel: 'dm-carlos', sender: 'Prof. Carlos Mendoza', role: 'Profesor', time: '08:32', text: 'Hola, ¿me confirman si el seminario de Logaritmos va el sábado?', ref: 'Aula 101' }
  ];

  const ANNOUNCEMENTS = [
    { id: 'ann-1', title: 'Rol de Aulas — Simulacro Dominical #09', body: 'El ingreso este domingo será desde las 07:30 a.m. con Carné Digital QR/USB obligatorio en las 3 sedes.', target: 'Todos los Alumnos', priority: 'Importante', channel: 'Intranet + WhatsApp', author: 'Dirección General', date: '09/12/2026 08:10', isNew: true },
    { id: 'ann-2', title: 'Seminario Extraordinario de Física y Álgebra', body: 'Este sábado de 3:00 p.m. a 6:00 p.m. en Sede 3 Marías (Aula 101) para reforzar Logaritmos y Electrostática.', target: 'Anual San Marcos', priority: 'Informativo', channel: 'Intranet', author: 'Lic. Andrea Paredes', date: '08/12/2026 17:40', isNew: true },
    { id: 'ann-3', title: 'Entrega de Solucionarios Sem. 08', body: 'Docentes: subir los solucionarios en PDF antes de las 6:00 p.m. para habilitar la descarga a los alumnos.', target: 'Todos los Docentes', priority: 'Urgente', channel: 'Intranet + Correo', author: 'Dirección General', date: '08/12/2026 11:20', isNew: false }
  ];

  const SCHOLARSHIPS = [
    { id: 'bec-1', student: 'Rojas Mendoza, Valeria', ciclo: 'Semestral UNI', type: 'Beca Integral (100%)', minScore: 1400, currentScore: 1545, status: 'Cumple' },
    { id: 'bec-2', student: 'Delgado Vargas, Sofía', ciclo: 'Repaso Intensivo', type: 'Media Beca (50%)', minScore: 1300, currentScore: 1460, status: 'Cumple' },
    { id: 'bec-3', student: 'Vargas Quispe, Mateo', ciclo: 'Anual San Marcos', type: 'Media Beca (50%)', minScore: 1350, currentScore: 1412.5, status: 'Cumple' }
  ];

  const JUSTIFICATIONS = [
    { id: 'jus-1', student: 'Huamán Castillo, Rodrigo', aula: 'Aula 102', date: '08/12/2026', reason: 'Descanso médico (adjunta receta)', status: 'Pendiente' },
    { id: 'jus-2', student: 'Paredes Silva, Diego', aula: 'Aula 101', date: '07/12/2026', reason: 'Trámite de DNI con apoderado', status: 'Pendiente' },
    { id: 'jus-3', student: 'Cárdenas Ruiz, Camila', aula: 'Aula 202', date: '08/12/2026', reason: 'Cita odontológica programada', status: 'Pendiente' },
    { id: 'jus-4', student: 'Mendoza Cruz, Fabricio', aula: 'Aula 103', date: '07/12/2026', reason: 'Emergencia familiar (comunicó padre)', status: 'Pendiente' },
    { id: 'jus-5', student: 'Alarcón Pérez, Bruno', aula: 'Aula 302', date: '06/12/2026', reason: 'Certificado médico por gripe', status: 'Pendiente' },
    { id: 'jus-6', student: 'Ramos Tito, Lucía', aula: 'Aula 301', date: '06/12/2026', reason: 'Permiso por viaje familiar', status: 'Pendiente' }
  ];

  const SYSTEM_RULES = {
    horaLimiteManana: '07:45',
    toleranciaMin: 10,
    sistemaCalificacion: 'DECO San Marcos (+20 buena / -1.125 mala / 0 blanco)'
  };

  const USERS_ACCOUNTS = [
    { id: 'usr-1', user: 'ADMIN-DC', name: 'Soporte DC Corp', role: 'Admin', status: 'Activo', lastLogin: '09/12/2026 07:10' },
    { id: 'usr-2', user: 'DIR-01', name: 'Dirección General', role: 'Dirección', status: 'Activo', lastLogin: '09/12/2026 07:30' },
    { id: 'usr-3', user: 'CONTA-01', name: 'Área Contabilidad', role: 'Contabilidad', status: 'Activo', lastLogin: '09/12/2026 08:05' },
    { id: 'usr-4', user: 'DOC-001', name: 'Prof. Carlos Mendoza', role: 'Profesores', status: 'Activo', lastLogin: '09/12/2026 07:52' },
    { id: 'usr-5', user: 'COR-001', name: 'Lic. Andrea Paredes', role: 'Coordinadoras', status: 'Activo', lastLogin: '09/12/2026 07:25' },
    { id: 'usr-6', user: '74128901', name: 'Mateo Vargas Quispe', role: 'Alumnos', status: 'Activo', lastLogin: '09/12/2026 07:41' }
  ];

  const AUDIT_LOGS = [
    { id: 'log-1', ip: '190.236.44.12', user: 'COR-002', role: 'Coordinadora', action: 'Registro tardanza alumno Diego Paredes (Pistola USB)', time: '07:58' },
    { id: 'log-2', ip: '190.236.44.15', user: 'CONTA-01', role: 'Contabilidad', action: 'Emisión de recibo REC-0042 (Yape S/ 240)', time: '08:05' },
    { id: 'log-3', ip: '190.236.44.10', user: 'DIR-01', role: 'Dirección', action: 'Publicación de Comunicado: Simulacro Dominical #09', time: '08:10' },
    { id: 'log-4', ip: '127.0.0.1', user: 'SISTEMA', role: 'Admin', action: 'Backup automático diario PostgreSQL completado', time: '03:00' }
  ];

  const PAYMENT_RECEIPTS = [
    { id: 'REC-0042', date: '09/12/2026', studentName: 'Vargas Quispe, Mateo', concepto: 'Pensión Diciembre', sede: 'Sede 3 Marías', amount: 240, method: 'Yape', op: 'OP-884120' },
    { id: 'REC-0041', date: '08/12/2026', studentName: 'Rojas Mendoza, Valeria', concepto: 'Pensión Diciembre', sede: 'Sede Portada', amount: 260, method: 'Transferencia', op: 'OP-773109' },
    { id: 'REC-0040', date: '08/12/2026', studentName: 'Vásquez León, Daniela', concepto: 'Pensión Diciembre', sede: 'Sede Dunas', amount: 220, method: 'Plin', op: 'OP-662091' }
  ];

  const ROLE_KPIS = {
    admin: {
      services: [
        { name: 'Servidor Web Ubuntu/Nginx', status: 'Activo', detail: '99.98% Uptime · Latencia 24 ms' },
        { name: 'Base de Datos PostgreSQL', status: 'Activo', detail: '420 MB / 50 GB usados' },
        { name: 'Certificado SSL', status: 'Vigente', detail: 'Vigente hasta 2027 (TLS 1.3)' },
        { name: 'Servidor Notificaciones WhatsApp', status: 'Conectado', detail: 'Instancia virtualizada 24/7' }
      ],
      cpuPct: 28,
      ramPct: 44,
      usersBreakdown: [
        { role: 'Alumnos', count: 342 },
        { role: 'Profesores', count: 19 },
        { role: 'Coordinadoras', count: 4 },
        { role: 'Dirección', count: 3 },
        { role: 'Contabilidad', count: 2 },
        { role: 'Admin / Soporte', count: 2 }
      ],
      backups: [
        { date: '09/12/2026 03:00 AM', file: 'milucha_20261209.sql.gz', size: '18.4 MB', status: 'Verificado' },
        { date: '08/12/2026 03:00 AM', file: 'milucha_20261208.sql.gz', size: '18.2 MB', status: 'Verificado' },
        { date: '07/12/2026 03:00 AM', file: 'milucha_20261207.sql.gz', size: '18.1 MB', status: 'Verificado' },
        { date: '06/12/2026 03:00 AM', file: 'milucha_20261206.sql.gz', size: '18.0 MB', status: 'Verificado' },
        { date: '05/12/2026 03:00 AM', file: 'milucha_20261205.sql.gz', size: '17.9 MB', status: 'Verificado' }
      ],
      tickets: [
        { id: 'TK-104', title: 'Ticket #104: Cambio de horario Aula 201 — Prof. Huamán', from: 'Coordinación', status: 'Abierto' },
        { id: 'TK-105', title: 'Ticket #105: Reimpresión de carné QR — Alumno M. Vargas', from: 'Dirección', status: 'Abierto' }
      ]
    },
    contabilidad: {
      canales: [
        { name: 'Yape / Plin', amount: 50112, pct: 58 },
        { name: 'Transferencia BCP / Interbank', amount: 23328, pct: 27 },
        { name: 'Efectivo en Caja', amount: 12960, pct: 15 }
      ],
      ciclosIngresos: [
        { name: 'Anual San Marcos', amount: 36800 },
        { name: 'Semestral UNI', amount: 30240 },
        { name: 'Repaso Intensivo', amount: 19360 }
      ],
      morosos: [
        { studentId: 'st-4', name: 'Cárdenas Ruiz, Camila', dni: '73451234', ciclo: 'Semestral UNI', dias: 14, monto: 260 },
        { studentId: 'st-8', name: 'Mendoza Cruz, Fabricio', dni: '73895678', ciclo: 'Anual SM', dias: 18, monto: 240 },
        { studentId: 'st-3', name: 'Paredes Silva, Diego', dni: '76340123', ciclo: 'Anual SM', dias: 6, monto: 240 },
        { studentId: 'st-7', name: 'Delgado Vargas, Sofía', dni: '76784567', ciclo: 'Repaso', dias: 5, monto: 220 }
      ]
    },
    profesor: {
      horasCiclo: [
        { ciclo: 'Anual San Marcos', horas: 32, monto: 1280 },
        { ciclo: 'Semestral UNI', horas: 20, monto: 800 },
        { ciclo: 'Repaso Intensivo', horas: 12, monto: 480 }
      ],
      marcaciones: [
        { fecha: '09/12/2026', prog: '08:00', real: '07:52', estado: 'Puntual' },
        { fecha: '08/12/2026', prog: '08:00', real: '07:55', estado: 'Puntual' },
        { fecha: '06/12/2026', prog: '08:00', real: '07:50', estado: 'Puntual' },
        { fecha: '05/12/2026', prog: '08:00', real: '07:54', estado: 'Puntual' }
      ],
      temas: [
        { name: 'Ecuaciones Polinomiales', pct: 72, tag: 'Óptimo' },
        { name: 'Funciones Reales', pct: 58, tag: 'Regular' },
        { name: 'Logaritmos (Tema crítico a reforzar)', pct: 34, tag: 'Crítico' }
      ],
      descargasAulas: [
        { aula: 'Aula 101 (Anual SM)', descargas: '45 / 48', pct: 94 },
        { aula: 'Aula 102 (Anual SM)', descargas: '43 / 47', pct: 91 },
        { aula: 'Aula 201 (Semestral UNI)', descargas: '38 / 42', pct: 90 }
      ]
    },
    coordinacion: {
      asistenciaAulas: [
        { aula: 'Aula 101', pct: '95.2%', punt: 46, tard: 2, falt: 0 },
        { aula: 'Aula 102', pct: '89.4%', punt: 40, tard: 2, falt: 5 },
        { aula: 'Aula 201', pct: '90.8%', punt: 36, tard: 2, falt: 4 }
      ],
      ausentesSimulacro: [
        { name: 'Mendoza Cruz, Fabricio', dni: '73895678', ciclo: 'Anual SM', aula: 'Aula 103', phone: '932187654' },
        { name: 'Alarcón Pérez, Bruno', dni: '76451235', ciclo: 'Repaso', aula: 'Aula 302', phone: '955443322' },
        { name: 'Castillo Vega, Piero', dni: '75112233', ciclo: 'Semestral UNI', aula: 'Aula 201', phone: '988112233' },
        { name: 'Ramos Tito, Lucía', dni: '74998877', ciclo: 'Repaso', aula: 'Aula 301', phone: '977889900' }
      ]
    }
  };

  function getSeed() {
    return JSON.parse(JSON.stringify({
      sedes: SEDES,
      ciclos: CICLOS,
      aulas: AULAS,
      students: STUDENTS,
      attendance: ATTENDANCE,
      materiales: MATERIALES,
      waQueue: WA_QUEUE,
      staff: STAFF,
      kpiDetails: KPI_DETAILS,
      roleKpis: ROLE_KPIS,
      teacherMaterials: TEACHER_MATERIALS,
      internalChat: INTERNAL_CHAT,
      announcements: ANNOUNCEMENTS,
      scholarships: SCHOLARSHIPS,
      justifications: JUSTIFICATIONS,
      systemRules: SYSTEM_RULES,
      usersAccounts: USERS_ACCOUNTS,
      auditLogs: AUDIT_LOGS,
      paymentReceipts: PAYMENT_RECEIPTS
    }));
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return getSeed();
      const parsed = JSON.parse(raw);
      if (
        !parsed ||
        !Array.isArray(parsed.students) ||
        !parsed.kpiDetails ||
        !Array.isArray(parsed.staff) ||
        !Array.isArray(parsed.announcements) ||
        !Array.isArray(parsed.internalChat) ||
        !Array.isArray(parsed.scholarships) ||
        !Array.isArray(parsed.justifications)
      ) {
        return getSeed();
      }
      if (!parsed.roleKpis) parsed.roleKpis = JSON.parse(JSON.stringify(ROLE_KPIS));
      return parsed;
    } catch (_) {
      return getSeed();
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function resetDemoState() {
    const seed = getSeed();
    saveState(seed);
    return seed;
  }

  window.MiLuchaData = { loadState, saveState, resetDemoState, calcScore };
})();
