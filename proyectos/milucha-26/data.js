(function () {
  const STORAGE_KEY = 'milucha_intranet_v1';

  const SEDES = [
    { id: '3-marias', name: 'Sede 3 Marías', district: 'Manchay, Pachacámac' },
    { id: 'portada', name: 'Sede Portada', district: 'Manchay, Pachacámac' },
    { id: 'dunas', name: 'Sede Dunas', district: 'Manchay, Pachacámac' }
  ];

  const CICLOS = [
    { id: 'anual-sm', name: 'Anual San Marcos', turno: 'Mañana / Tarde', pension: 220 },
    { id: 'semestral-uni', name: 'Semestral UNI', turno: 'Mañana', pension: 260 },
    { id: 'repaso', name: 'Repaso Intensivo', turno: 'Tarde', pension: 240 },
    { id: 'escolar', name: 'Ciclo Escolar', turno: 'Tarde', pension: 180 }
  ];

  const AULAS = [
    { id: '3M-A1', sedeId: '3-marias', cicloId: 'anual-sm', name: 'Aula A-101', turno: 'Mañana', capacidad: 40 },
    { id: '3M-U1', sedeId: '3-marias', cicloId: 'semestral-uni', name: 'Aula UNI-1', turno: 'Mañana', capacidad: 35 },
    { id: 'PO-A1', sedeId: 'portada', cicloId: 'anual-sm', name: 'Aula P-201', turno: 'Mañana', capacidad: 38 },
    { id: 'PO-R1', sedeId: 'portada', cicloId: 'repaso', name: 'Aula Repaso P', turno: 'Tarde', capacidad: 36 },
    { id: 'DU-A1', sedeId: 'dunas', cicloId: 'anual-sm', name: 'Aula D-101', turno: 'Mañana', capacidad: 34 },
    { id: 'DU-E1', sedeId: 'dunas', cicloId: 'escolar', name: 'Aula Escolar D', turno: 'Tarde', capacidad: 32 }
  ];

  function calcScore(b, m) {
    return Number((b * 20 - m * 1.125).toFixed(2));
  }

  const STUDENTS = [
    { id: 'st-1', dni: '74128901', code: 'ML26-001', name: 'Quispe Huamán, Mateo', sedeId: '3-marias', aulaId: '3M-A1', cicloId: 'anual-sm', turno: 'Mañana', apoderado: 'Rosa Huamán', phone: '987654321', pensionStatus: 'Al día', monto: 220, ultimoPago: '02/12/2026', simulacros: [1120, 1185, 1240, 1295, 1340, 1412.5], buenas: 72, malas: 24, blanco: 4 },
    { id: 'st-2', dni: '75239012', code: 'ML26-002', name: 'Rojas Mendoza, Valeria', sedeId: '3-marias', aulaId: '3M-U1', cicloId: 'semestral-uni', turno: 'Mañana', apoderado: 'Carlos Rojas', phone: '991234567', pensionStatus: 'Al día', monto: 260, ultimoPago: '03/12/2026', simulacros: [1290, 1345, 1380, 1420, 1495, 1545], buenas: 79, malas: 31, blanco: 10 },
    { id: 'st-3', dni: '76340123', code: 'ML26-003', name: 'Paredes Silva, Diego', sedeId: '3-marias', aulaId: '3M-A1', cicloId: 'anual-sm', turno: 'Mañana', apoderado: 'Elena Silva', phone: '984512309', pensionStatus: 'Por vencer', monto: 220, ultimoPago: '05/11/2026', simulacros: [980, 1025, 1090, 1110, 1175, 1215], buenas: 62, malas: 22, blanco: 16 },
    { id: 'st-4', dni: '73451234', code: 'ML26-004', name: 'Cárdenas Ruiz, Camila', sedeId: '3-marias', aulaId: '3M-U1', cicloId: 'semestral-uni', turno: 'Mañana', apoderado: 'Jorge Cárdenas', phone: '976543210', pensionStatus: 'Vencido', monto: 260, ultimoPago: '01/11/2026', simulacros: [1080, 1120, 1150, 1195, 1220, 1265], buenas: 65, malas: 31, blanco: 24 },
    { id: 'st-5', dni: '74562345', code: 'ML26-005', name: 'Flores Gálvez, Luciana', sedeId: '3-marias', aulaId: '3M-A1', cicloId: 'anual-sm', turno: 'Mañana', apoderado: 'María Gálvez', phone: '965432198', pensionStatus: 'Al día', monto: 220, ultimoPago: '04/12/2026', simulacros: [1150, 1190, 1260, 1310, 1365, 1390], buenas: 71, malas: 26, blanco: 3 },

    { id: 'st-6', dni: '75673456', code: 'ML26-006', name: 'Salazar Torres, Sebastián', sedeId: 'portada', aulaId: 'PO-A1', cicloId: 'anual-sm', turno: 'Mañana', apoderado: 'Luis Salazar', phone: '954321876', pensionStatus: 'Al día', monto: 220, ultimoPago: '02/12/2026', simulacros: [1050, 1110, 1165, 1210, 1280, 1325], buenas: 68, malas: 31, blanco: 1 },
    { id: 'st-7', dni: '76784567', code: 'ML26-007', name: 'Delgado Vargas, Sofía', sedeId: 'portada', aulaId: 'PO-R1', cicloId: 'repaso', turno: 'Tarde', apoderado: 'Ana Vargas', phone: '943218765', pensionStatus: 'Por vencer', monto: 240, ultimoPago: '06/11/2026', simulacros: [1220, 1275, 1310, 1350, 1405, 1460], buenas: 75, malas: 35, blanco: 10 },
    { id: 'st-8', dni: '73895678', code: 'ML26-008', name: 'Mendoza Cruz, Fabricio', sedeId: 'portada', aulaId: 'PO-A1', cicloId: 'anual-sm', turno: 'Mañana', apoderado: 'Pedro Mendoza', phone: '932187654', pensionStatus: 'Vencido', monto: 220, ultimoPago: '28/10/2026', simulacros: [890, 940, 995, 1030, 1085, 1130], buenas: 58, malas: 26, blanco: 16 },
    { id: 'st-9', dni: '74906789', code: 'ML26-009', name: 'Vásquez León, Daniela', sedeId: 'portada', aulaId: 'PO-R1', cicloId: 'repaso', turno: 'Tarde', apoderado: 'Carmen León', phone: '921876543', pensionStatus: 'Al día', monto: 240, ultimoPago: '01/12/2026', simulacros: [1190, 1240, 1290, 1330, 1380, 1425], buenas: 73, malas: 31, blanco: 16 },
    { id: 'st-10', dni: '75017890', code: 'ML26-010', name: 'Torres Medina, Piero', sedeId: 'portada', aulaId: 'PO-A1', cicloId: 'anual-sm', turno: 'Mañana', apoderado: 'Juan Torres', phone: '912345678', pensionStatus: 'Al día', monto: 220, ultimoPago: '05/12/2026', simulacros: [1010, 1060, 1105, 1155, 1205, 1250], buenas: 64, malas: 26, blanco: 10 },

    { id: 'st-11', dni: '76128902', code: 'ML26-011', name: 'Chávez Romero, Ariana', sedeId: 'dunas', aulaId: 'DU-A1', cicloId: 'anual-sm', turno: 'Mañana', apoderado: 'Silvia Romero', phone: '988776655', pensionStatus: 'Al día', monto: 220, ultimoPago: '03/12/2026', simulacros: [1160, 1215, 1265, 1300, 1355, 1405], buenas: 72, malas: 31, blanco: 17 },
    { id: 'st-12', dni: '74239013', code: 'ML26-012', name: 'Huamán Castillo, Rodrigo', sedeId: 'dunas', aulaId: 'DU-E1', cicloId: 'escolar', turno: 'Tarde', apoderado: 'Marco Huamán', phone: '977665544', pensionStatus: 'Por vencer', monto: 180, ultimoPago: '07/11/2026', simulacros: [780, 825, 870, 910, 960, 1015], buenas: 52, malas: 22, blanco: 26 },
    { id: 'st-13', dni: '75340124', code: 'ML26-013', name: 'Gutiérrez Napa, Valeria', sedeId: 'dunas', aulaId: 'DU-A1', cicloId: 'anual-sm', turno: 'Mañana', apoderado: 'Lucía Napa', phone: '966554433', pensionStatus: 'Al día', monto: 220, ultimoPago: '02/12/2026', simulacros: [1240, 1280, 1320, 1370, 1420, 1480], buenas: 76, malas: 35, blanco: 9 },
    { id: 'st-14', dni: '76451235', code: 'ML26-014', name: 'Alarcón Pérez, Bruno', sedeId: 'dunas', aulaId: 'DU-E1', cicloId: 'escolar', turno: 'Tarde', apoderado: 'Raúl Alarcón', phone: '955443322', pensionStatus: 'Vencido', monto: 180, ultimoPago: '25/10/2026', simulacros: [740, 790, 830, 865, 905, 955], buenas: 49, malas: 22, blanco: 29 },
    { id: 'st-15', dni: '73562346', code: 'ML26-015', name: 'Sánchez Díaz, Fernanda', sedeId: 'dunas', aulaId: 'DU-A1', cicloId: 'anual-sm', turno: 'Mañana', apoderado: 'Patricia Díaz', phone: '944332211', pensionStatus: 'Al día', monto: 220, ultimoPago: '04/12/2026', simulacros: [1110, 1150, 1200, 1255, 1310, 1365], buenas: 70, malas: 31, blanco: 19 }
  ];

  const ATTENDANCE = [
    { id: 'att-1', studentId: 'st-1', sedeId: '3-marias', aulaId: '3M-A1', date: '09/12/2026', time: '07:48', status: 'Puntual', method: 'Pistola USB', waSent: true, note: '' },
    { id: 'att-2', studentId: 'st-2', sedeId: '3-marias', aulaId: '3M-U1', date: '09/12/2026', time: '07:52', status: 'Puntual', method: 'Pistola USB', waSent: true, note: '' },
    { id: 'att-3', studentId: 'st-3', sedeId: '3-marias', aulaId: '3M-A1', date: '09/12/2026', time: '08:14', status: 'Tardanza', method: 'Pistola USB', waSent: true, note: '' },
    { id: 'att-4', studentId: 'st-4', sedeId: '3-marias', aulaId: '3M-U1', date: '09/12/2026', time: '--:--', status: 'Falta', method: 'Sistema', waSent: false, note: '' },
    { id: 'att-5', studentId: 'st-6', sedeId: 'portada', aulaId: 'PO-A1', date: '09/12/2026', time: '07:55', status: 'Puntual', method: 'QR Móvil', waSent: true, note: '' },
    { id: 'att-6', studentId: 'st-11', sedeId: 'dunas', aulaId: 'DU-A1', date: '09/12/2026', time: '07:50', status: 'Puntual', method: 'Pistola USB', waSent: true, note: '' }
  ];

  const MATERIALES = [
    { id: 'mat-1', curso: 'Álgebra', titulo: 'Boletín Sem. 06: Polinomios y Factorización', ciclo: 'Anual San Marcos', fecha: '08/12/2026', archivo: 'boletin_algebra_s06.pdf' },
    { id: 'mat-2', curso: 'Geometría', titulo: 'Boletín Sem. 06: Triángulos y Congruencia', ciclo: 'Anual San Marcos', fecha: '08/12/2026', archivo: 'boletin_geometria_s06.pdf' },
    { id: 'mat-3', curso: 'Física', titulo: 'Seminario UNI: Dinámica y Trabajo Mecánico', ciclo: 'Semestral UNI', fecha: '07/12/2026', archivo: 'seminario_fisica_uni.pdf' },
    { id: 'mat-4', curso: 'Química', titulo: 'Tabla Periódica y Enlace Químico', ciclo: 'Anual San Marcos', fecha: '07/12/2026', archivo: 'boletin_quimica_s06.pdf' },
    { id: 'mat-5', curso: 'RV', titulo: 'Comprensión Lectora: Textos Filosóficos', ciclo: 'Repaso Intensivo', fecha: '06/12/2026', archivo: 'rv_textos_repaso.pdf' },
    { id: 'mat-6', curso: 'RM', titulo: 'Razonamiento Lógico y Certezas', ciclo: 'Ciclo Escolar', fecha: '06/12/2026', archivo: 'rm_certezas_escolar.pdf' }
  ];

  const WA_QUEUE = [
    { id: 'wa-1', time: '07:48', sede: 'Sede 3 Marías', to: 'Rosa Huamán (987654321)', type: 'Ingreso Puntual', status: 'Enviado', text: '🦉 *Academia MI LUCHA (Sede 3 Marías)*: Estimada Rosa, su hijo(a) Mateo Quispe registró su ingreso PUNTUAL a las 07:48 a.m.' },
    { id: 'wa-2', time: '08:14', sede: 'Sede 3 Marías', to: 'Elena Silva (984512309)', type: 'Tardanza', status: 'Enviado', text: '🦉 *Academia MI LUCHA (Sede 3 Marías)*: Estimada Elena, su hijo(a) Diego Paredes ingresó con TARDANZA a las 08:14 a.m.' },
    { id: 'wa-3', time: '08:30', sede: 'Sede Portada', to: 'Pedro Mendoza (932187654)', type: 'Recordatorio Pensión', status: 'En cola', text: '🦉 *Academia MI LUCHA (Sede Portada)*: Estimado Pedro, le recordamos que la pensión de Fabricio Mendoza (S/ 220) se encuentra pendiente.' }
  ];

  const DASHBOARD_METRICS = {
    alumnosActivos: 342,
    alumnosDelta: '+14 esta semana',
    asistenciaPct: 91.8,
    puntuales: 294,
    tardanzas: 20,
    faltas: 28,
    riesgoDesercion: 9,
    ultimoSimulacro: 1168,
    simulacroDelta: '+42 pts vs. Sem #07',
    zonaComputo: 48,
    recaudacionPct: 85.4,
    porCobrar: 14850,
    vencidos: 27,
    docentesActivos: 18,
    docentesTotal: 19,
    coordinadoresActivos: 4,
    coordinadoresTotal: 4,
    tardanzasDocente: 1,
    evolucionSimulacros: {
      labels: ['Sem 04', 'Sem 05', 'Sem 06', 'Sem 07', 'Sem 08'],
      anualSM: [1020, 1065, 1090, 1126, 1168],
      semestralUNI: [980, 1015, 1040, 1085, 1120],
      repaso: [1150, 1190, 1210, 1245, 1290]
    },
    rendimientoCursos: {
      labels: ['Habilidad Verbal (RV)', 'Habilidad Lógico-Matemática (RM)', 'Álgebra', 'Física', 'Química'],
      values: [74, 68, 54, 46, 41]
    }
  };

  const STAFF = [
    { id: 'stf-1', dni: '42189012', code: 'DOC-001', name: 'Prof. Carlos Mendoza', role: 'Docente', specialty: 'Álgebra', area: 'Aula 101 (Anual SM)', scheduleStart: '08:00', scheduleEnd: '10:00', checkIn: '07:52', status: 'Puntual', lateMinutes: 0, monthlyHours: 64, hourlyRate: 35, replacement: '' },
    { id: 'stf-2', dni: '45890123', code: 'DOC-002', name: 'Prof. Valeria Quispe', role: 'Docente', specialty: 'Habilidad Verbal', area: 'Aula 102 (Semestral UNI)', scheduleStart: '08:00', scheduleEnd: '10:00', checkIn: '08:11', status: 'Tardanza', lateMinutes: 11, monthlyHours: 58, hourlyRate: 35, replacement: '' },
    { id: 'stf-3', dni: '41234567', code: 'DOC-003', name: 'Prof. Jorge Huamán', role: 'Docente', specialty: 'Física', area: 'Aula 201 (Repaso)', scheduleStart: '10:00', scheduleEnd: '12:00', checkIn: '--:--', status: 'Pendiente', lateMinutes: 0, monthlyHours: 48, hourlyRate: 35, replacement: '' },
    { id: 'stf-4', dni: '46789012', code: 'COR-001', name: 'Lic. Andrea Paredes', role: 'Coordinador', specialty: 'Coordinadora Académica', area: 'Piso 1 - Dirección', scheduleStart: '07:30', scheduleEnd: '16:30', checkIn: '07:25', status: 'Puntual', lateMinutes: 0, monthlyHours: 160, hourlyRate: 18, replacement: '' },
    { id: 'stf-5', dni: '47890123', code: 'COR-002', name: 'Br. Luis Tello', role: 'Coordinador', specialty: 'Coordinador / Auxiliar Puerta', area: 'Puerta Principal', scheduleStart: '07:30', scheduleEnd: '16:30', checkIn: '07:28', status: 'Puntual', lateMinutes: 0, monthlyHours: 160, hourlyRate: 18, replacement: '' }
  ];

  const TEACHER_MATERIALS = [
    { id: 'tm-1', target: 'ALL', type: 'Boletín General', title: 'Directiva Sem. 09: Estructura del Simulacro Dominical', week: 'Sem 09', uploadedBy: 'Lic. Andrea Paredes', date: '09/12/2026', fileName: 'directiva_simulacro_s09.pdf' },
    { id: 'tm-2', target: 'stf-1', type: 'Tema Asignado', title: 'Temario Álgebra Sem. 09: Funciones y Logaritmos', week: 'Sem 09', uploadedBy: 'Lic. Andrea Paredes', date: '09/12/2026', fileName: 'temario_algebra_s09.pdf' },
    { id: 'tm-3', target: 'stf-2', type: 'Tema Asignado', title: 'Temario RV Sem. 09: Inferencia y Extrapolación', week: 'Sem 09', uploadedBy: 'Lic. Andrea Paredes', date: '08/12/2026', fileName: 'temario_rv_s09.pdf' },
    { id: 'tm-4', target: 'stf-3', type: 'Tema Asignado', title: 'Guía Física Sem. 09: Electrostática y Campo Eléctrico', week: 'Sem 09', uploadedBy: 'Br. Luis Tello', date: '08/12/2026', fileName: 'guia_fisica_s09.pdf' }
  ];

  const INTERNAL_CHAT = [
    { id: 'ch-1', channel: 'general', sender: 'Lic. Andrea Paredes', role: 'Coordinación', time: '07:45', text: 'Buenos días equipo. Ya se subió la directiva del Simulacro Sem. 09 para todos los docentes.' },
    { id: 'ch-2', channel: 'general', sender: 'Prof. Carlos Mendoza', role: 'Profesor', time: '07:54', text: 'Recibido Lic. Andrea, ya estoy en Aula 101 con el temario de Funciones listo.' },
    { id: 'ch-3', channel: 'reemplazos', sender: 'Br. Luis Tello', role: 'Coordinación', time: '09:50', text: 'Alerta: Prof. Jorge Huamán aún no marca ingreso para Aula 201 (10:00 a.m.).' },
    { id: 'ch-4', channel: 'temarios', sender: 'Dirección General', role: 'Dirección', time: '08:15', text: 'Por favor priorizar ejercicios tipo San Marcos Deco en los boletines de esta semana.' }
  ];

  const USERS_ACCOUNTS = [
    { id: 'usr-1', user: 'ADMIN-DC', name: 'Soporte DC Corp', role: 'Admin', status: 'Activo', lastLogin: '09/12/2026 07:10' },
    { id: 'usr-2', user: 'DIR-01', name: 'Dirección General', role: 'Dirección', status: 'Activo', lastLogin: '09/12/2026 07:30' },
    { id: 'usr-3', user: 'CONTA-01', name: 'Área Contabilidad', role: 'Contabilidad', status: 'Activo', lastLogin: '09/12/2026 08:05' },
    { id: 'usr-4', user: 'DOC-001', name: 'Prof. Carlos Mendoza', role: 'Profesores', status: 'Activo', lastLogin: '09/12/2026 07:52' },
    { id: 'usr-5', user: 'COR-001', name: 'Lic. Andrea Paredes', role: 'Coordinadoras', status: 'Activo', lastLogin: '09/12/2026 07:25' },
    { id: 'usr-6', user: '74128901', name: 'Mateo Quispe Huamán', role: 'Alumnos', status: 'Activo', lastLogin: '09/12/2026 07:48' }
  ];

  const AUDIT_LOGS = [
    { id: 'log-1', time: '08:14', user: 'COR-002', action: 'Registro tardanza alumno Diego Paredes (Pistola USB)' },
    { id: 'log-2', time: '08:05', user: 'CONTA-01', action: 'Emisión de recibo REC-0042 (Yape S/ 220)' },
    { id: 'log-3', time: '07:45', user: 'COR-001', action: 'Publicación de Boletín General Sem. 09 para Profesores' },
    { id: 'log-4', time: '03:00', user: 'SISTEMA', action: 'Backup automático diario completado (Cloud DC Corp)' }
  ];

  const PAYMENT_RECEIPTS = [
    { id: 'REC-0042', date: '09/12/2026', studentName: 'Quispe Huamán, Mateo', sede: 'Sede 3 Marías', amount: 220, method: 'Yape' },
    { id: 'REC-0041', date: '08/12/2026', studentName: 'Rojas Mendoza, Valeria', sede: 'Sede 3 Marías', amount: 260, method: 'Transferencia' },
    { id: 'REC-0040', date: '08/12/2026', studentName: 'Vásquez León, Daniela', sede: 'Sede Portada', amount: 240, method: 'Plin' }
  ];

  function getSeed() {
    return JSON.parse(JSON.stringify({
      sedes: SEDES,
      ciclos: CICLOS,
      aulas: AULAS,
      students: STUDENTS,
      attendance: ATTENDANCE,
      materiales: MATERIALES,
      waQueue: WA_QUEUE,
      dashboardMetrics: DASHBOARD_METRICS,
      staff: STAFF,
      teacherMaterials: TEACHER_MATERIALS,
      internalChat: INTERNAL_CHAT,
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
      if (!parsed || !Array.isArray(parsed.students)) return getSeed();
      if (!parsed.dashboardMetrics) parsed.dashboardMetrics = JSON.parse(JSON.stringify(DASHBOARD_METRICS));
      if (!Array.isArray(parsed.staff)) parsed.staff = JSON.parse(JSON.stringify(STAFF));
      if (!Array.isArray(parsed.teacherMaterials)) parsed.teacherMaterials = JSON.parse(JSON.stringify(TEACHER_MATERIALS));
      if (!Array.isArray(parsed.internalChat)) parsed.internalChat = JSON.parse(JSON.stringify(INTERNAL_CHAT));
      if (!Array.isArray(parsed.usersAccounts)) parsed.usersAccounts = JSON.parse(JSON.stringify(USERS_ACCOUNTS));
      if (!Array.isArray(parsed.auditLogs)) parsed.auditLogs = JSON.parse(JSON.stringify(AUDIT_LOGS));
      if (!Array.isArray(parsed.paymentReceipts)) parsed.paymentReceipts = JSON.parse(JSON.stringify(PAYMENT_RECEIPTS));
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

  window.MiLuchaData = {
    loadState,
    saveState,
    resetDemoState,
    calcScore
  };
})();
