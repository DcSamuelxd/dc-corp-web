(function () {
  const DOSIVER_CONTACT = {
    company: 'DOSIVER — Protección Radiológica',
    tagline: 'Soluciones Integrales',
    rubro: 'Centro de Investigación Educativa y Soluciones en Protección Radiológica',
    phone: '+51 932 725 496',
    waNumber: '51932725496',
    email: 'dosivergroup@gmail.com',
    coverage: 'Todo el Perú (Atención las 24 horas)'
  };

  const DOSIVER_CATALOG = [
    {
      id: 'mandil-emplomado',
      category: 'implementos',
      categoryLabel: 'Implementos Emplomados',
      name: 'Mandil Emplomado',
      availability: 'Disponible • Entrega Nacional',
      shortDesc: 'Protección frontal/integral para operadores y pacientes; equivalencia de plomo configurable y diseño ergonómico de alta resistencia.',
      specs: [
        'Equivalencia de plomo: 0.25 mm Pb, 0.35 mm Pb o 0.50 mm Pb',
        'Tallas disponibles: S, M, L y XL',
        'Recubrimiento lavable de grado médico y ajuste lumbar'
      ],
      hasOptions: true,
      equivalences: ['0.25 mm Pb', '0.35 mm Pb', '0.50 mm Pb'],
      sizes: ['S', 'M', 'L', 'XL'],
      svg: `<svg viewBox="0 0 80 80" width="56" height="56"><path d="M26 14h28l6 14-6 6v32H26V34l-6-6 6-14z" fill="#0B3954" opacity="0.12" stroke="#0B3954" stroke-width="2.5"/><path d="M33 14c0 5 14 5 14 0" fill="none" stroke="#008B8B" stroke-width="2.5"/></svg>`
    },
    {
      id: 'collarin-kiran',
      category: 'implementos',
      categoryLabel: 'Implementos Emplomados',
      name: 'Collarín Emplomado (Línea Kiran)',
      availability: 'Disponible • Entrega Nacional',
      shortDesc: 'Protección tiroidea especializada marca Kiran, ajuste cómodo con velcro de grado médico y recubrimiento lavable.',
      specs: [
        'Equivalencia estándar: 0.50 mm Pb',
        'Cierre de velcro de grado médico y ajuste anatómico',
        'Material hipoalergénico de fácil desinfección'
      ],
      hasOptions: false,
      svg: `<svg viewBox="0 0 80 80" width="56" height="56"><path d="M22 24h36l4 24c-10 8-34 8-44 0l4-24z" fill="#008B8B" opacity="0.15" stroke="#008B8B" stroke-width="2.5"/><rect x="28" y="20" width="24" height="6" rx="3" fill="#0B3954"/></svg>`
    },
    {
      id: 'lentes-emplomados',
      category: 'implementos',
      categoryLabel: 'Implementos Emplomados',
      name: 'Lentes Emplomados',
      availability: 'Disponible • Entrega Nacional',
      shortDesc: 'Lentes de cristal plomado de alta transparencia con protección lateral contra radiación dispersa; incluye estuche rígido protector.',
      specs: [
        'Cristal plomado de 0.75 mm Pb de alta transmisión óptica',
        'Protección lateral integrada contra radiación dispersa',
        'Incluye estuche rígido protector y paño de microfibra'
      ],
      hasOptions: false,
      svg: `<svg viewBox="0 0 80 80" width="56" height="56"><rect x="14" y="30" width="22" height="16" rx="4" fill="#0B3954" opacity="0.14" stroke="#0B3954" stroke-width="2.5"/><rect x="44" y="30" width="22" height="16" rx="4" fill="#0B3954" opacity="0.14" stroke="#0B3954" stroke-width="2.5"/><path d="M36 36h8" stroke="#008B8B" stroke-width="2.5"/></svg>`
    },
    {
      id: 'protector-gonadal',
      category: 'implementos',
      categoryLabel: 'Implementos Emplomados',
      name: 'Protector Gonadal',
      availability: 'Disponible • Entrega Nacional',
      shortDesc: 'Protector anatómico plomado ajustable para radiodiagnóstico en clínicas, hospitales y centros odontológicos.',
      specs: [
        'Equivalencia de plomo: 0.50 mm Pb',
        'Correas regulables con hebilla de liberación rápida',
        'Disponible en tallas S, M y L'
      ],
      hasOptions: true,
      equivalences: ['0.50 mm Pb'],
      sizes: ['S', 'M', 'L'],
      svg: `<svg viewBox="0 0 80 80" width="56" height="56"><path d="M22 26h36l-6 28c-6 8-18 8-24 0l-6-28z" fill="#008B8B" opacity="0.14" stroke="#0B3954" stroke-width="2.5"/><path d="M14 26h52" stroke="#008B8B" stroke-width="2.5" stroke-linecap="round"/></svg>`
    },
    {
      id: 'licencia-rx',
      category: 'licencias',
      categoryLabel: 'Licencias y Capacitación',
      name: 'Asesoría y Trámites para Licencia de Autorización de Equipo de Rayos X',
      availability: 'Consultar tarifa institucional',
      shortDesc: 'Gestión integral de expedientes técnicos y cumplimiento normativo nacional para autorización de equipos de Rayos X.',
      specs: [
        'Elaboración de memoria descriptiva y cálculo de blindajes',
        'Levantamiento radiométrico de sala con detector calibrado',
        'Seguimiento completo hasta la emisión de licencia'
      ],
      hasOptions: false,
      svg: `<svg viewBox="0 0 80 80" width="56" height="56"><rect x="20" y="14" width="40" height="52" rx="6" fill="#0B3954" opacity="0.08" stroke="#0B3954" stroke-width="2.5"/><path d="M28 30h24M28 40h24M28 50h14" stroke="#008B8B" stroke-width="2.5" stroke-linecap="round"/></svg>`
    },
    {
      id: 'capacitacion-pr',
      category: 'licencias',
      categoryLabel: 'Licencias y Capacitación',
      name: 'Cursos de Capacitación en Protección Radiológica',
      availability: 'Consultar tarifa institucional',
      shortDesc: 'Programas de formación especializada en seguridad y protección radiológica en modalidad institucional e individual.',
      specs: [
        'Modalidad presencial en sede o virtual en vivo',
        'Dirigido a tecnólogos médicos, odontólogos y personal ocupacional',
        'Certificación válida para trámites regulatorios'
      ],
      hasOptions: false,
      svg: `<svg viewBox="0 0 80 80" width="56" height="56"><path d="M14 32l26-12 26 12-26 12-26-12z" fill="#008B8B" opacity="0.16" stroke="#0B3954" stroke-width="2.5"/><path d="M24 38v14c0 4 32 4 32 0V38" fill="none" stroke="#008B8B" stroke-width="2.5"/></svg>`
    },
    {
      id: 'cc-mamografo',
      category: 'calidad',
      categoryLabel: 'Servicios de Control de Calidad',
      name: 'Control de Calidad al Mamógrafo',
      availability: 'Consultar tarifa institucional',
      shortDesc: 'Evaluación dosimétrica y de calidad de imagen para mamografía convencional y digital con phantoms certificados.',
      specs: [
        'Pruebas de resolución espacial, contraste y dosis glandular media',
        'Instrumentación calibrada y phantoms acreditados',
        'Informe técnico detallado para auditoría sanitaria'
      ],
      hasOptions: false,
      svg: `<svg viewBox="0 0 80 80" width="56" height="56"><circle cx="40" cy="40" r="22" fill="#0B3954" opacity="0.08" stroke="#0B3954" stroke-width="2.5"/><circle cx="40" cy="40" r="8" fill="none" stroke="#008B8B" stroke-width="2.5"/><path d="M40 18v10M40 52v10M18 40h10M52 40h10" stroke="#008B8B" stroke-width="2"/></svg>`
    },
    {
      id: 'cc-arco-c',
      category: 'calidad',
      categoryLabel: 'Servicios de Control de Calidad',
      name: 'Control de Calidad al Arco en C',
      availability: 'Consultar tarifa institucional',
      shortDesc: 'Pruebas técnicas de rendimiento y tasa de dosis en salas quirúrgicas y de intervencionismo.',
      specs: [
        'Verificación de tasa de kerma en aire y fluoroscopía',
        'Evaluación de cadena de imagen y colimación',
        'Atención programada sin interrumpir cirugías'
      ],
      hasOptions: false,
      svg: `<svg viewBox="0 0 80 80" width="56" height="56"><path d="M52 18a22 22 0 1 0 0 44" fill="none" stroke="#0B3954" stroke-width="4" stroke-linecap="round"/><circle cx="52" cy="18" r="5" fill="#008B8B"/><circle cx="52" cy="62" r="5" fill="#008B8B"/></svg>`
    },
    {
      id: 'cc-tomografo',
      category: 'calidad',
      categoryLabel: 'Servicios de Control de Calidad',
      name: 'Control de Calidad al Tomógrafo',
      availability: 'Consultar tarifa institucional',
      shortDesc: 'Control de calidad integral en tomografía computarizada (CTDI, uniformidad, ruido y exactitud de números CT).',
      specs: [
        'Medición de CTDIvol y DLP con cámara tipo lápiz',
        'Verificación de espesor de corte y resolución de bajo contraste',
        'Entrega de certificado e informe técnico'
      ],
      hasOptions: false,
      svg: `<svg viewBox="0 0 80 80" width="56" height="56"><rect x="16" y="16" width="48" height="48" rx="14" fill="#0B3954" opacity="0.1" stroke="#0B3954" stroke-width="2.5"/><circle cx="40" cy="40" r="12" fill="#fff" stroke="#008B8B" stroke-width="2.5"/></svg>`
    },
    {
      id: 'cc-rayos-x',
      category: 'calidad',
      categoryLabel: 'Servicios de Control de Calidad',
      name: 'Control de Calidad en Equipo de Rayos X (Rx)',
      availability: 'Consultar tarifa institucional',
      shortDesc: 'Evaluación completa de equipos de radiodiagnóstico fijo, portátil, dental y panorámico.',
      specs: [
        'Exactitud y reproducibilidad de kVp, mAs y tiempo de exposición',
        'Capa hemirreductora (HVL) y alineación de haz',
        'Cobertura en clínicas, hospitales y centros odontológicos'
      ],
      hasOptions: false,
      svg: `<svg viewBox="0 0 80 80" width="56" height="56"><rect x="20" y="20" width="40" height="40" rx="8" fill="#008B8B" opacity="0.12" stroke="#008B8B" stroke-width="2.5"/><path d="M30 30l20 20M50 30L30 50" stroke="#0B3954" stroke-width="2.5" stroke-linecap="round"/></svg>`
    }
  ];

  window.DosiverData = { DOSIVER_CONTACT, DOSIVER_CATALOG };
})();
