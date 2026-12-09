(function () {
  const DOSIVER_CONTACT = {
    company: 'DOSIVER — Protección Radiológica',
    tagline: 'Soluciones Integrales',
    phone: '+51 932 725 496',
    waNumber: '51932725496',
    email: 'dosivergroup@gmail.com',
    coverage: 'Todo el Perú (Atención 24 horas)'
  };

  const DOSIVER_PRODUCTS = [
    {
      id: 'mandil-emplomado',
      code: 'PRD-01',
      name: 'Mandil Emplomado',
      featured: true,
      desc: 'Protección frontal/integral para operadores y pacientes; diseño ergonómico de alta resistencia con recubrimiento lavable de grado médico.',
      equivalences: ['0.25 mm Pb', '0.35 mm Pb', '0.50 mm Pb'],
      sizes: ['S', 'M', 'L', 'XL'],
      specMap: {
        '0.25 mm Pb': { protection: 'Atenuación estándar radiodiagnóstico ligero', weight: '~3.1 kg', use: 'Odontología y Rx portátil' },
        '0.35 mm Pb': { protection: 'Balance óptimo peso/protección clínica', weight: '~3.8 kg', use: 'Salas Rx convencional y digital' },
        '0.50 mm Pb': { protection: 'Máxima atenuación en alta exposición', weight: '~4.6 kg', use: 'Fluoroscopía, Arco en C y TC' }
      }
    },
    {
      id: 'collarin-kiran',
      code: 'PRD-02',
      name: 'Collarín Emplomado (Línea Kiran)',
      featured: false,
      desc: 'Protección tiroidea especializada marca Kiran, ajuste cómodo con velcro de grado médico y recubrimiento lavable.',
      equivalences: ['0.35 mm Pb', '0.50 mm Pb'],
      sizes: ['Estándar Ajustable'],
      specMap: {
        '0.35 mm Pb': { protection: 'Protección tiroidea ligera', weight: '~0.38 kg', use: 'Radiodiagnóstico general' },
        '0.50 mm Pb': { protection: 'Blindaje tiroideo de alta densidad', weight: '~0.45 kg', use: 'Arco en C, TC y salas Rx' }
      }
    },
    {
      id: 'lentes-emplomados',
      code: 'PRD-03',
      name: 'Lentes Emplomados',
      featured: false,
      desc: 'Cristal plomado de alta transparencia con protección lateral contra radiación dispersa; incluye estuche rígido protector.',
      equivalences: ['0.50 mm Pb', '0.75 mm Pb'],
      sizes: ['Estándar + Estuche Rígido'],
      specMap: {
        '0.50 mm Pb': { protection: 'Protección ocular frontal y lateral', weight: '~0.07 kg', use: 'Salas de Rx y odontología' },
        '0.75 mm Pb': { protection: 'Máxima atenuación cristalino', weight: '~0.09 kg', use: 'Hemodinámica e intervencionismo' }
      }
    },
    {
      id: 'protector-gonadal',
      code: 'PRD-04',
      name: 'Protector Gonadal',
      featured: false,
      desc: 'Protector anatómico plomado ajustable para radiodiagnóstico en clínicas, hospitales y centros odontológicos.',
      equivalences: ['0.50 mm Pb'],
      sizes: ['S', 'M', 'L'],
      specMap: {
        '0.50 mm Pb': { protection: 'Blindaje gonadal anatómico certificado', weight: '~0.65 kg', use: 'Clínicas, hospitales y odontología' }
      }
    }
  ];

  const DOSIVER_SERVICES = [
    {
      id: 'svc-licencia',
      num: '01',
      shortTitle: 'Licencias de Autorización Rayos X',
      fullTitle: 'Asesoría y Trámites para Licencia de Autorización de Equipo de Rayos X',
      includes: [
        'Elaboración de memoria descriptiva y cálculo de blindajes de sala',
        'Levantamiento radiométrico ambiental con detector calibrado',
        'Armado de expediente técnico y seguimiento integral hasta resolución'
      ],
      instruments: 'Cámara de ionización presurizada, detector Geiger-Müller calibrado y software de cálculo de barreras.',
      normativa: 'Reglamento de Seguridad Radiológica · IPEN / OTAN (Perú)',
      eta: '24–48 horas (inspección y expediente técnico)'
    },
    {
      id: 'svc-mamografo',
      num: '02',
      shortTitle: 'Control de Calidad: Mamógrafo',
      fullTitle: 'Control de Calidad al Mamógrafo (Convencional y Digital)',
      includes: [
        'Evaluación de dosis glandular media (DGM) y capa hemirreductora (HVL)',
        'Pruebas de resolución espacial, alto/bajo contraste y artefactos',
        'Informe técnico certificado para auditoría sanitaria'
      ],
      instruments: 'Phantom de mamografía acreditado (ACR), dosímetro de estado sólido calibrado y placas de aluminio.',
      normativa: 'Norma Técnica de Protección Radiológica en Mamografía · IPEN/OTAN',
      eta: '2–3 horas por equipo en sala'
    },
    {
      id: 'svc-tomografo',
      num: '03',
      shortTitle: 'Control de Calidad: Tomógrafo',
      fullTitle: 'Control de Calidad al Tomógrafo Computarizado (TC)',
      includes: [
        'Medición de índice de dosis en tomografía (CTDIvol) y DLP',
        'Verificación de uniformidad, ruido, linealidad y exactitud de números CT',
        'Evaluación de espesor de corte y resolución espacial'
      ],
      instruments: 'Cámara de ionización tipo lápiz (100 mm), phantoms de cabeza y cuerpo PMMA, phantom de calidad de imagen.',
      normativa: 'Estándares IPEN / OTAN y protocolos IAEA para Tomografía',
      eta: '3–4 horas por equipo'
    },
    {
      id: 'svc-arcoc',
      num: '04',
      shortTitle: 'Control de Calidad: Arco en C',
      fullTitle: 'Control de Calidad al Arco en C (Salas Quirúrgicas e Intervencionismo)',
      includes: [
        'Medición de tasa de kerma en aire en entrada de paciente (fluoroscopía)',
        'Verificación de colimación, alineación de haz y resolución de imagen',
        'Programación flexible sin interrumpir cirugías'
      ],
      instruments: 'Dosímetro de fluoroscopía en tiempo real, phantom de atenuación PMMA y patrón de resolución.',
      normativa: 'Normativa Nacional IPEN / OTAN para Intervencionismo',
      eta: '2 horas por sala quirúrgica'
    },
    {
      id: 'svc-rx',
      num: '05',
      shortTitle: 'Control de Calidad: Equipos Rx',
      fullTitle: 'Control de Calidad en Equipo de Rayos X (Fijo, Portátil y Dental)',
      includes: [
        'Exactitud y reproducibilidad de kVp, mAs y tiempo de exposición',
        'Evaluación de rendimiento del tubo, filtración total (HVL) y radiación de fuga',
        'Emisión de certificado e informe técnico oficial'
      ],
      instruments: 'Multímetro invasivo/no invasivo de Rayos X calibrado y herramienta de alineación de haz.',
      normativa: 'Reglamento IPEN / OTAN · Radiodiagnóstico Médico y Dental',
      eta: '1.5–2 horas por equipo'
    },
    {
      id: 'svc-capacitacion',
      num: '06',
      shortTitle: 'Capacitación en Protección Radiológica',
      fullTitle: 'Cursos de Capacitación en Protección Radiológica',
      includes: [
        'Modalidad institucional (in-house) e individual con certificación',
        'Fundamentos de radiación ionizante, dosimetría y blindaje operativo',
        'Preparación para obtención o renovación de licencia individual'
      ],
      instruments: 'Material técnico actualizado, casos clínicos reales y evaluación certificada.',
      normativa: 'Lineamientos de Capacitación IPEN / OTAN (Perú)',
      eta: 'Modalidad intensiva o programada'
    }
  ];

  const DOSIVER_VCARDS = {
    corporativa: {
      id: 'corporativa',
      label: 'Tarjeta Corporativa General',
      badge: 'OFICIAL · PERÚ',
      title: 'DOSIVER — Protección Radiológica',
      subtitle: 'Centro de Investigación Educativa y Soluciones en Protección Radiológica',
      phone: '+51 932 725 496',
      email: 'dosivergroup@gmail.com',
      coverage: 'Todo el Perú (Atención las 24 horas)'
    },
    soporte: {
      id: 'soporte',
      label: 'Soporte & Ventas 24h',
      badge: 'ATENCIÓN 24/7',
      title: 'DOSIVER — Ventas & Soporte Técnico',
      subtitle: 'Cotizaciones B2B/B2C, Control de Calidad y Licencias IPEN/OTAN',
      phone: '+51 932 725 496',
      email: 'dosivergroup@gmail.com',
      coverage: 'Respuesta inmediata · Lima y Provincias'
    }
  };

  window.DosiverData = { DOSIVER_CONTACT, DOSIVER_PRODUCTS, DOSIVER_SERVICES, DOSIVER_VCARDS };
})();
