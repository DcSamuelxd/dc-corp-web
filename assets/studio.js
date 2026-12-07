/* ==========================================================================
   DC CORP · Motor Interactivo Editorial, Portales FLIP, Diagnóstico y Cotizador
   ========================================================================== */

const DIVISION_ORDER = ['web', 'ti', 'datos', 'academia'];

const DIVISION_META = {
  web: { code: '01', name: 'Desarrollo Web & Tiendas WA' },
  ti: { code: '02', name: 'Ingeniería TI, Redes & CCTV' },
  datos: { code: '03', name: 'Asesoría Académica & Tesis' },
  academia: { code: '04', name: 'Academia Matemática & Sol Music' }
};

let activeDivision = null;
let portalTimer = null;
let lastTriggerEl = null;

// ============================================================================
// MOTOR MATRIX + MORPH TIPOGRAFICO CADA 10 SEGUNDOS (HERO)
// ============================================================================
const MATRIX_FONTS = [
  { className: 'typo-sora', label: '01/04 · SORA' },
  { className: 'typo-mono', label: '02/04 · IBM PLEX MONO' },
  { className: 'typo-serif', label: '03/04 · PLAYFAIR' },
  { className: 'typo-archivo', label: '04/04 · ARCHIVO' }
];

const MATRIX_GLYPHS = '01∑λΩ#/<>∆§%+=*[]';
let matrixFontIdx = 0;
let matrixRafId = null;
let matrixIntervalId = null;

function restartMatrixProgressBar() {
  const bar = document.getElementById('matrixProgressBar');
  if (!bar) return;
  bar.classList.remove('is-running');
  void bar.offsetWidth;
  bar.classList.add('is-running');
}

function applyMatrixFontClass(titleEl, fontIndex) {
  MATRIX_FONTS.forEach(f => titleEl.classList.remove(f.className));
  const targetFont = MATRIX_FONTS[fontIndex] || MATRIX_FONTS[0];
  titleEl.classList.add(targetFont.className);
  const labelEl = document.getElementById('matrixFontLabel');
  if (labelEl) {
    labelEl.textContent = `TYPE · ${targetFont.label}`;
  }
}

function runMatrixMorph(nextIndex, immediate = false) {
  const titleEl = document.getElementById('heroMatrixTitle');
  if (!titleEl) return;

  if (matrixRafId) {
    cancelAnimationFrame(matrixRafId);
    matrixRafId = null;
  }

  matrixFontIdx = nextIndex % MATRIX_FONTS.length;
  const tokens = Array.from(titleEl.querySelectorAll('.matrix-token'));

  if (immediate || !tokens.length) {
    applyMatrixFontClass(titleEl, matrixFontIdx);
    tokens.forEach(tok => {
      tok.textContent = tok.getAttribute('data-text') || tok.textContent;
    });
    titleEl.classList.remove('is-scrambling');
    return;
  }

  const tokenMeta = tokens.map(tok => ({
    el: tok,
    target: tok.getAttribute('data-text') || tok.textContent
  }));
  const totalChars = tokenMeta.reduce((sum, item) => sum + item.target.length, 0);
  const durationMs = 640;
  let swappedFont = false;
  let startTime = null;

  titleEl.classList.add('is-scrambling');

  function frame(now) {
    if (!startTime) startTime = now;
    const elapsed = now - startTime;
    const progress = Math.min(1, elapsed / durationMs);

    if (!swappedFont && progress >= 0.28) {
      swappedFont = true;
      applyMatrixFontClass(titleEl, matrixFontIdx);
    }

    const revealedCount = Math.floor(progress * totalChars);
    let globalCharPos = 0;

    tokenMeta.forEach(({ el, target }) => {
      let rendered = '';
      for (let i = 0; i < target.length; i += 1) {
        const ch = target[i];
        if (ch === ' ' || globalCharPos < revealedCount || progress >= 1) {
          rendered += ch;
        } else {
          rendered += MATRIX_GLYPHS[Math.floor(Math.random() * MATRIX_GLYPHS.length)];
        }
        globalCharPos += 1;
      }
      el.textContent = rendered;
    });

    if (progress < 1) {
      matrixRafId = requestAnimationFrame(frame);
    } else {
      tokenMeta.forEach(({ el, target }) => {
        el.textContent = target;
      });
      titleEl.classList.remove('is-scrambling');
      matrixRafId = null;
      restartMatrixProgressBar();
    }
  }

  matrixRafId = requestAnimationFrame(frame);
}

function initHeroMatrixTypography() {
  const titleEl = document.getElementById('heroMatrixTitle');
  const cycleBtn = document.getElementById('matrixCycleBtn');
  const labelEl = document.getElementById('matrixFontLabel');
  if (!titleEl) return;

  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  applyMatrixFontClass(titleEl, 0);

  if (prefersReduced) {
    if (labelEl) labelEl.textContent = 'TYPE · SORA';
    if (cycleBtn) {
      cycleBtn.addEventListener('click', () => {
        runMatrixMorph((matrixFontIdx + 1) % MATRIX_FONTS.length, true);
      });
    }
    return;
  }

  const triggerNext = () => {
    if (document.hidden) return;
    runMatrixMorph((matrixFontIdx + 1) % MATRIX_FONTS.length, false);
  };

  const resetInterval = () => {
    if (matrixIntervalId) clearInterval(matrixIntervalId);
    matrixIntervalId = setInterval(triggerNext, 10000);
  };

  restartMatrixProgressBar();
  resetInterval();

  if (cycleBtn) {
    cycleBtn.addEventListener('click', () => {
      runMatrixMorph((matrixFontIdx + 1) % MATRIX_FONTS.length, false);
      restartMatrixProgressBar();
      resetInterval();
    });
  }
}

// ============================================================================
// RELOJ EN VIVO DE LIMA (AMÉRICA/LIMA)
// ============================================================================
function updateLimaClock() {
  const el = document.getElementById('limaClock');
  if (!el) return;
  try {
    const now = new Date();
    const formatted = now.toLocaleTimeString('es-PE', {
      timeZone: 'America/Lima',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
    el.textContent = `LIMA ${formatted}`;
  } catch {
    el.textContent = 'LIMA, PE';
  }
}

// ============================================================================
// MOTOR DE PORTAL FLIP A PANTALLA COMPLETA (CLIP-PATH GPU)
// ============================================================================
function computeClipFromElement(el) {
  if (!el) {
    return { top: '8%', right: '8%', bottom: '8%', left: '8%', radius: '14px' };
  }
  const rect = el.getBoundingClientRect();
  const vw = window.innerWidth || document.documentElement.clientWidth;
  const vh = window.innerHeight || document.documentElement.clientHeight;
  return {
    top: `${Math.max(0, Math.round(rect.top))}px`,
    right: `${Math.max(0, Math.round(vw - rect.right))}px`,
    bottom: `${Math.max(0, Math.round(vh - rect.bottom))}px`,
    left: `${Math.max(0, Math.round(rect.left))}px`,
    radius: '14px'
  };
}

function applyPortalClip(portal, clip) {
  portal.style.setProperty('--clip-top', clip.top);
  portal.style.setProperty('--clip-right', clip.right);
  portal.style.setProperty('--clip-bottom', clip.bottom);
  portal.style.setProperty('--clip-left', clip.left);
  portal.style.setProperty('--clip-radius', clip.radius);
}

function setPortalActivePanel(divisionId, dirClass = '') {
  activeDivision = divisionId;
  const portal = document.getElementById('divisionPortal');
  if (!portal) return;

  portal.setAttribute('data-theme', divisionId);

  const meta = DIVISION_META[divisionId] || { code: '01', name: '' };
  const codeEl = document.getElementById('portalActiveCode');
  const titleEl = document.getElementById('portalActiveTitle');
  if (codeEl) codeEl.textContent = meta.code;
  if (titleEl) titleEl.textContent = meta.name;

  DIVISION_ORDER.forEach(id => {
    const panel = document.getElementById(`panel-${id}`);
    const swBtn = document.getElementById(`portalSwitch-${id}`);
    if (panel) {
      panel.classList.remove('anim-enter-next', 'anim-enter-prev');
      const isShow = id === divisionId;
      panel.classList.toggle('hidden', !isShow);
      if (isShow && dirClass) {
        panel.classList.add(dirClass);
      }
    }
    if (swBtn) {
      swBtn.classList.toggle('is-active', id === divisionId);
    }
  });

  const stage = document.getElementById('portalStageScroll');
  if (stage) stage.scrollTop = 0;
}

function openDivisionPortal(divisionId, triggerEl) {
  const portal = document.getElementById('divisionPortal');
  if (!portal) return;

  if (portalTimer) {
    clearTimeout(portalTimer);
    portalTimer = null;
  }

  lastTriggerEl = triggerEl || document.querySelector(`[data-vignette="${divisionId}"]`);
  const clip = computeClipFromElement(lastTriggerEl);

  setPortalActivePanel(divisionId, '');
  portal.classList.remove('is-hidden', 'is-open');
  applyPortalClip(portal, clip);

  document.body.classList.add('portal-locked');

  // Fuerza reflow para que clip-path anime desde la coordenada exacta de la viñeta
  void portal.offsetWidth;
  requestAnimationFrame(() => {
    portal.classList.add('is-open');
  });
}

function switchDivisionPortal(nextId) {
  if (!nextId || nextId === activeDivision) return;
  const curIdx = DIVISION_ORDER.indexOf(activeDivision);
  const nextIdx = DIVISION_ORDER.indexOf(nextId);
  const dirClass = nextIdx >= curIdx ? 'anim-enter-next' : 'anim-enter-prev';
  lastTriggerEl = document.querySelector(`[data-vignette="${nextId}"]`) || lastTriggerEl;
  setPortalActivePanel(nextId, dirClass);
}

function closeDivisionPortal() {
  const portal = document.getElementById('divisionPortal');
  if (!portal || portal.classList.contains('is-hidden')) return;

  if (portalTimer) clearTimeout(portalTimer);

  const targetEl = document.querySelector(`[data-vignette="${activeDivision}"]`) || lastTriggerEl;
  const clip = computeClipFromElement(targetEl);
  applyPortalClip(portal, clip);

  portal.classList.remove('is-open');

  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const waitMs = prefersReduced ? 0 : 380;

  portalTimer = setTimeout(() => {
    portal.classList.add('is-hidden');
    document.body.classList.remove('portal-locked');
    activeDivision = null;
  }, waitMs);
}

function portalNavigateAndQuote(serviceValue) {
  closeDivisionPortal();
  const radio = document.querySelector(`input[name="service_type"][value="${serviceValue}"]`);
  if (radio) {
    radio.checked = true;
    updateServiceInputs();
  }
  setTimeout(() => {
    document.getElementById('cotizador')?.scrollIntoView({ behavior: 'smooth' });
  }, 390);
}

// ============================================================================
// ASISTENTE DE DIAGNÓSTICO TI (DENTRO DEL PORTAL 02)
// ============================================================================
const symptomData = {
  slowness: {
    title: 'Diagnóstico preliminar: Lentitud en inicio y carga',
    desc: 'Frecuentemente provocado por discos mecánicos (HDD) degradados, saturación de Windows o memoria RAM insuficiente para multitarea.',
    solution: '✓ Solución DC CORP: Clonación a SSD M.2 NVMe ultrarrápido, ampliación de RAM y limpieza lógica de arranque.',
    waText: 'Hola Víctor, mi PC presenta lentitud extrema y quisiera cotizar un mantenimiento preventivo o repotenciación con SSD.'
  },
  overheating: {
    title: 'Diagnóstico preliminar: Sobrecalentamiento y apagados repentinos',
    desc: 'La pasta térmica del procesador se secó o los ventiladores/disipadores acumularon obstrucción por polvo.',
    solution: '✓ Solución DC CORP: Mantenimiento térmico profundo con pasta térmica de alta conductividad y calibración térmica.',
    waText: 'Hola Víctor, mi computadora calienta mucho y se apaga sola. Necesito cotizar un mantenimiento térmico profundo.'
  },
  bsod: {
    title: 'Diagnóstico preliminar: Pantallas Azules (Blue Screen)',
    desc: 'Suele deberse a módulos RAM con errores de paridad, sectores dañados en almacenamiento o controladores corruptos.',
    solution: '✓ Solución DC CORP: Testeo de hardware pieza por pieza e instalación limpia certificada de controladores.',
    waText: 'Hola Víctor, mi PC me tira pantalla azul frecuentemente. Quisiera cotizar revisión y diagnóstico.'
  },
  novideo: {
    title: 'Diagnóstico preliminar: Enciende ventiladores pero no da video',
    desc: 'Fallo típico en contactos de slots RAM, sulfatación, línea de 12V en fuente de poder o BIOS desconfigurada.',
    solution: '✓ Solución DC CORP: Medición de voltajes, limpieza de sockets y descarte en banco de prueba.',
    waText: 'Hola Víctor, mi computadora prende pero la pantalla no da video. ¿Cuándo podrías revisarla?'
  },
  network: {
    title: 'Diagnóstico preliminar: Internet inestable o caídas continuas',
    desc: 'Conectores RJ45 fracturados, cable UTP dañado o router saturado por exceso de dispositivos simultáneos.',
    solution: '✓ Solución DC CORP: Cableado estructurado Cat6 certificado, crimpado profesional e instalación de Switch / AP.',
    waText: 'Hola Víctor, tengo caídas constantes de internet en mi local/casa y necesito revisar el cableado y router.'
  },
  cctv: {
    title: 'Diagnóstico preliminar: Cámaras de seguridad sin señal u offline',
    desc: 'Fallo en la fuente centralizada de 12V, baluns dañados o pérdida de enlace en la red local del DVR/NVR.',
    solution: '✓ Solución DC CORP: Sustitución de fuentes, ajuste de video y restablecimiento de acceso en celulares.',
    waText: 'Hola Víctor, mis cámaras de seguridad se desconectaron. Quisiera coordinar una visita técnica.'
  }
};

function selectSymptom(key) {
  const data = symptomData[key];
  if (!data) return;

  document.querySelectorAll('.symptom-btn').forEach(btn => {
    const isSel = btn.getAttribute('data-sym') === key;
    btn.className = isSel
      ? 'symptom-btn st-btn px-3.5 py-2.5 rounded-xl border border-[#60a5fa] bg-[#60a5fa]/20 text-white text-xs font-bold inline-flex items-center gap-2'
      : 'symptom-btn st-btn px-3.5 py-2.5 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/10 text-slate-200 text-xs font-semibold inline-flex items-center gap-2';
  });

  document.getElementById('diagTitle').innerText = data.title;
  document.getElementById('diagDescription').innerText = data.desc;
  document.getElementById('diagSolution').innerText = data.solution;
  document.getElementById('diagContactBtn').href = `https://wa.me/51992507489?text=${encodeURIComponent(data.waText)}`;
}

// ============================================================================
// CONFIGURADOR BRIEF SIN PRECIOS FIJOS (DC CORP)
// ============================================================================
const serviceOptionsMap = {
  'Desarrollo de Página Web / Tienda': {
    scaleLabel: '02 · TIPO DE SITIO WEB & ALCANCE',
    options: [
      'Landing Pro (Presentación profesional + Dominio .com + SSL)',
      'Tienda WhatsApp (Catálogo filtrable + Carrito WA + .com)',
      'Academia / Sistema Pro (Aula 16 Semanas + Intranet + Excel + .com)',
      'Proyecto Web a Medida + Dominio Peruano (.pe / .com.pe)'
    ]
  },
  'Servicio Técnico PC / Laptop': {
    scaleLabel: '02 · TIPO DE SOPORTE TÉCNICO',
    options: [
      'Mantenimiento Preventivo (Limpieza + Pasta térmica) - 1 PC',
      'Mantenimiento Correctivo + Formateo y Respaldo - 1 PC',
      'Repotenciación Completa (Instalación SSD + Clonación)',
      'Pack Corporativo / Oficina (3 a 5 PCs en lote)'
    ]
  },
  'Cableado de Red LAN (Cat6)': {
    scaleLabel: '02 · CANTIDAD DE PUNTOS DE RED',
    options: [
      '1 a 2 Puntos de red (Hogar / Habitación / Router)',
      '3 a 6 Puntos de red LAN (Pequeña Oficina)',
      '7 a 15 Puntos + Peinado de Rack / Switch',
      'Reorganización y etiquetado de rack existente'
    ]
  },
  'CCTV y Videovigilancia': {
    scaleLabel: '02 · SISTEMA DE CÁMARAS',
    options: [
      'Kit 2 Cámaras de Seguridad + DVR + Configuración Móvil',
      'Kit 4 Cámaras de Seguridad + DVR + Almacenamiento NVR',
      'Kit 8 Cámaras de Seguridad para negocio o almacén',
      'Mantenimiento y reconfiguración de cámaras existentes'
    ]
  },
  'Ensamble y Venta de PC': {
    scaleLabel: '02 · GAMA DE COMPUTADORA',
    options: [
      'PC Ofimática / Estudiante (Rendimiento equilibrado)',
      'PC Para Oficina Rápida / Facturación (Core i3 / Ryzen 3)',
      'Workstation Diseño / Ciencia de Datos (Core i5 + RTX)',
      'PC Elite Alta Tasa de FPS (Core i7 / Ryzen 7 + RTX)'
    ]
  },
  'Asesoría Académica': {
    scaleLabel: '02 · ALCANCE DE ASESORÍA ACADÉMICA',
    options: [
      'Asesoría integral de Tesis / Trabajo de Investigación (Estructura + APA 7)',
      'Procesamiento de resultados, tablas y gráficos (Excel / SPSS / R / Python)',
      'Revisión de avances, redacción de capítulos y preparación de sustentación',
      'Refuerzo y nivelación en cursos universitarios o escolares (Mate / Sol Music)'
    ]
  }
};

function getSelectedServiceRadio() {
  return document.querySelector('input[name="service_type"]:checked') || { value: 'Desarrollo de Página Web / Tienda' };
}

function updateServiceInputs() {
  const selectedRadio = getSelectedServiceRadio();
  const data = serviceOptionsMap[selectedRadio.value];
  if (data) {
    const labelEl = document.getElementById('scaleLabel');
    const scaleSelect = document.getElementById('projectScale');
    if (labelEl) labelEl.innerText = data.scaleLabel;
    if (scaleSelect) {
      scaleSelect.innerHTML = '';
      data.options.forEach(text => {
        const el = document.createElement('option');
        el.value = text;
        el.text = text;
        scaleSelect.appendChild(el);
      });
    }
  }
  calculateLiveQuote();
}

function calculateLiveQuote() {
  const selectedRadio = getSelectedServiceRadio();
  const serviceName = selectedRadio.value;

  const scaleSelect = document.getElementById('projectScale');
  const scaleOption = scaleSelect?.options[scaleSelect.selectedIndex] || { text: 'Estándar' };

  const urgencySelect = document.getElementById('urgencyLevel');
  const urgencyOption = urgencySelect?.options[urgencySelect.selectedIndex] || { text: 'Estándar' };

  const name = document.getElementById('clientName')?.value.trim() || 'No especificado';
  const location = document.getElementById('clientLocation')?.value.trim() || 'Lima / Virtual';

  const summary = `Hola Víctor (DC CORP), quisiera solicitar una cotización a medida:\n\n• Área: ${serviceName}\n• Alcance: ${scaleOption.text}\n• Modalidad: ${urgencyOption.text}\n• Contacto: ${name}\n• Ubicación / Modalidad: ${location}\n\n¿Podemos coordinar los detalles?`;
  const prevEl = document.getElementById('quotePreview');
  if (prevEl) prevEl.innerText = summary;
  return { summary };
}

function sendToWhatsApp() {
  const { summary } = calculateLiveQuote();
  window.open(`https://wa.me/51992507489?text=${encodeURIComponent(summary)}`, '_blank');
}

function submitContactForm() {
  const name = document.getElementById('formName').value.trim();
  const phone = document.getElementById('formPhone').value.trim();
  const service = document.getElementById('formServiceInterest').value;
  const msg = document.getElementById('formMessage').value.trim();
  const statusBox = document.getElementById('contactStatusBox');

  if (!name || !phone || !msg) {
    statusBox.className = 'p-3 rounded-xl text-xs font-medium bg-red-500/10 border border-red-500/25 text-red-700';
    statusBox.innerText = 'Por favor completa los campos requeridos (*)';
    statusBox.classList.remove('hidden');
    return;
  }

  const waText = `Hola Víctor (DC CORP),\nMi nombre es ${name} (Tel: ${phone}).\nÁrea de interés: ${service}\n\nDetalle:\n${msg}`;
  statusBox.className = 'p-3 rounded-xl text-xs font-medium bg-emerald-500/10 border border-emerald-500/25 text-emerald-700';
  statusBox.innerText = 'Abriendo chat de WhatsApp...';
  statusBox.classList.remove('hidden');

  setTimeout(() => {
    window.open(`https://wa.me/51992507489?text=${encodeURIComponent(waText)}`, '_blank');
  }, 300);
}

// ============================================================================
// ARRANQUE E INTERRUPCIONES DE TECLADO
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
  updateLimaClock();
  setInterval(updateLimaClock, 1000);
  updateServiceInputs();
  initHeroMatrixTypography();

  const mobileMenuBtn = document.getElementById('mobileMenuBtn');
  const mobileMenu = document.getElementById('mobileMenu');
  const menuIcon = document.getElementById('menuIcon');
  if (mobileMenuBtn && mobileMenu && menuIcon) {
    mobileMenuBtn.addEventListener('click', () => {
      const isHidden = mobileMenu.classList.contains('hidden');
      mobileMenu.classList.toggle('hidden', !isHidden);
      menuIcon.classList.toggle('fa-bars', !isHidden);
      menuIcon.classList.toggle('fa-xmark', isHidden);
    });
    mobileMenu.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        mobileMenu.classList.add('hidden');
        menuIcon.classList.add('fa-bars');
        menuIcon.classList.remove('fa-xmark');
      });
    });
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && activeDivision) {
    closeDivisionPortal();
  }
});
