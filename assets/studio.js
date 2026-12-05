/* ==========================================================================
   DC CORP · Motor Interactivo Editorial, Portales FLIP, Diagnóstico y Cotizador
   ========================================================================== */

const DIVISION_ORDER = ['web', 'ti', 'datos', 'academia'];

const DIVISION_META = {
  web: { code: '01', name: 'Desarrollo Web & Tiendas WA' },
  ti: { code: '02', name: 'Ingeniería TI, Redes & CCTV' },
  datos: { code: '03', name: 'Estadística, Datos & Tesis' },
  academia: { code: '04', name: 'Academia Matemática & Sol Music' }
};

let activeDivision = null;
let portalTimer = null;
let lastTriggerEl = null;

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
      ? 'symptom-btn st-btn px-3.5 py-2.5 rounded-xl border border-[#38bdf8] bg-[#38bdf8]/20 text-white text-xs font-bold inline-flex items-center gap-2'
      : 'symptom-btn st-btn px-3.5 py-2.5 rounded-xl border border-white/15 bg-white/[0.04] hover:bg-white/10 text-slate-200 text-xs font-semibold inline-flex items-center gap-2';
  });

  document.getElementById('diagTitle').innerText = data.title;
  document.getElementById('diagDescription').innerText = data.desc;
  document.getElementById('diagSolution').innerText = data.solution;
  document.getElementById('diagContactBtn').href = `https://wa.me/51992507489?text=${encodeURIComponent(data.waText)}`;
}

// ============================================================================
// COTIZADOR INTERACTIVO DC CORP
// ============================================================================
const serviceOptionsMap = {
  'Desarrollo de Página Web / Tienda': {
    scaleLabel: '2. Tipo de Sitio Web & Alcance',
    options: [
      { text: 'Plan Emprendedor (Landing Pro + Dominio .com + Hosting 1 año)', mult: 1.0 },
      { text: 'Plan Tienda WhatsApp (Catálogo + Carrito WA + Cotizador + .com)', mult: 1.25 },
      { text: 'Plan Academia / Sistema Pro (16 Semanas + Intranet + Excel + .com)', mult: 1.5 },
      { text: 'Add-on Dominio Peruano (.pe / .com.pe) sobre plan base', mult: 1.25 }
    ]
  },
  'Servicio Técnico PC / Laptop': {
    scaleLabel: '2. Tipo de Soporte Técnico',
    options: [
      { text: 'Mantenimiento Preventivo (Limpieza + Pasta térmica) - 1 PC', mult: 1.0 },
      { text: 'Mantenimiento Correctivo + Formateo y Respaldo - 1 PC', mult: 1.4 },
      { text: 'Repotenciación Completa (Instalación SSD + Clonación)', mult: 1.6 },
      { text: 'Pack Corporativo / Oficina (3 a 5 PCs en lote)', mult: 3.5 }
    ]
  },
  'Cableado de Red LAN (Cat6)': {
    scaleLabel: '2. Cantidad de Puntos de Red',
    options: [
      { text: '1 a 2 Puntos de red (Hogar / Habitación / Router)', mult: 1.8 },
      { text: '3 a 6 Puntos de red LAN (Pequeña Oficina)', mult: 4.2 },
      { text: '7 a 15 Puntos + Peinado de Rack / Switch', mult: 8.5 },
      { text: 'Reorganización y etiquetado de rack existente', mult: 3.0 }
    ]
  },
  'CCTV y Videovigilancia': {
    scaleLabel: '2. Sistema de Cámaras',
    options: [
      { text: 'Kit 2 Cámaras de Seguridad + DVR + Configuración Móvil', mult: 3.8 },
      { text: 'Kit 4 Cámaras de Seguridad + DVR + Disco Duro 1TB', mult: 7.2 },
      { text: 'Kit 8 Cámaras de Seguridad para negocio o almacén', mult: 13.5 },
      { text: 'Mantenimiento y reconfiguración de cámaras existentes', mult: 1.5 }
    ]
  },
  'Ensamble y Venta de PC': {
    scaleLabel: '2. Gama de Computadora',
    options: [
      { text: 'PC Ofimática / Estudiante (Gama Económica)', mult: 1.0 },
      { text: 'PC Para Oficina Rápida / Facturación (Core i3 / Ryzen 3)', mult: 1.25 },
      { text: 'Workstation Diseño / Ciencia de Datos (Core i5 + RTX)', mult: 2.2 },
      { text: 'PC Gamer Alta Tasa de FPS (Core i7 / Ryzen 7 + RTX)', mult: 2.9 }
    ]
  },
  'Asesoría en Proyectos de Estadística': {
    scaleLabel: '2. Alcance Estadístico / Clases',
    options: [
      { text: 'Procesamiento descriptivo + Tablas APA y gráficos (SPSS / Excel)', mult: 1.0 },
      { text: 'Prueba de hipótesis, normalidad y correlación (Tesis / Artículo)', mult: 1.6 },
      { text: 'Modelos avanzados (Regresión, ANOVA, R / Python) + Interpretación', mult: 2.3 },
      { text: 'Paquete Mensual Clases Particulares (Matemática o Música Sol Music)', mult: 1.0 }
    ]
  }
};

function getSelectedServiceRadio() {
  return document.querySelector('input[name="service_type"]:checked') || { value: 'Desarrollo de Página Web / Tienda', dataset: { baseCost: 280 } };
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
      data.options.forEach(opt => {
        const el = document.createElement('option');
        el.value = opt.text;
        el.text = opt.text;
        el.dataset.multiplier = opt.mult;
        scaleSelect.appendChild(el);
      });
    }
  }
  calculateLiveQuote();
}

function calculateLiveQuote() {
  const selectedRadio = getSelectedServiceRadio();
  const serviceName = selectedRadio.value;
  const baseCost = parseFloat(selectedRadio.dataset.baseCost) || 280;

  const scaleSelect = document.getElementById('projectScale');
  const scaleOption = scaleSelect?.options[scaleSelect.selectedIndex] || { text: 'Estándar', dataset: { multiplier: 1 } };
  const scaleMultiplier = parseFloat(scaleOption.dataset.multiplier) || 1;

  const urgencySelect = document.getElementById('urgencyLevel');
  const urgencyOption = urgencySelect?.options[urgencySelect.selectedIndex] || { text: 'Estándar', dataset: { urgencyMult: 1 } };
  const urgencyMultiplier = parseFloat(urgencyOption.dataset.urgencyMult) || 1;

  const currency = document.getElementById('currencySelect')?.value || 'PEN';
  const name = document.getElementById('clientName')?.value.trim() || 'No especificado';
  const location = document.getElementById('clientLocation')?.value.trim() || 'Lima / Virtual';

  let total = baseCost * scaleMultiplier * urgencyMultiplier;
  let symbol = 'S/.';
  if (currency === 'USD') {
    total = total / 3.75;
    symbol = '$';
  }

  const displayEl = document.getElementById('priceDisplay');
  if (displayEl) displayEl.innerText = `${symbol} ${Math.round(total).toLocaleString()}.00`;

  const summary = `Hola Víctor (DC CORP), quisiera coordinar una cotización:\n\n• Área: ${serviceName}\n• Detalle: ${scaleOption.text}\n• Modalidad: ${urgencyOption.text}\n• Presupuesto aprox: ${symbol} ${Math.round(total).toLocaleString()}.00\n• Contacto: ${name}\n• Ubicación / Modalidad: ${location}\n\n¿Tienes disponibilidad para coordinar?`;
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
