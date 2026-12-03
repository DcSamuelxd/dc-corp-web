// ============================================================================
// CONFIGURACIÓN RÁPIDA DEL CLIENTE (Edita estas líneas para cualquier panadería)
// ============================================================================
const CONFIG = {
  nombreNegocio: 'La Miga Dorada',
  subtitulo: 'Panadería & Pastelería Fina',
  whatsapp: '51992507489',
  direccion: 'Av. Primavera 1240, Santiago de Surco, Lima',
  costoDelivery: 7.00,
  cuponCodigo: 'HORNO10',
  cuponDescuentoPct: 10
};

// ============================================================================
// HORARIO DE HORNEADAS DEL DÍA
// ============================================================================
const OVEN_BATCHES = [
  {
    id: 'batch-morning',
    hourDecimal: 7.0,
    timeLabel: '7:00 a.m.',
    title: 'Primera Tanda Matutina',
    items: 'Pan francés crocante, ciabatta rústica y pan de yema tibio.',
    linkedProductId: 'pan-ciabatta'
  },
  {
    id: 'batch-mid',
    hourDecimal: 9.5,
    timeLabel: '9:30 a.m.',
    title: 'Bollería & Hojaldres de Mantequilla',
    items: 'Croissants franceses, pain au chocolat, milhojas y empanadas.',
    linkedProductId: 'croissant-mantequilla'
  },
  {
    id: 'batch-afternoon',
    hourDecimal: 17.0,
    timeLabel: '5:00 p.m.',
    title: 'Tanda Caliente del Lonche',
    items: 'Pan de masa madre recién cortado, cachitos de manjar y baguettes.',
    linkedProductId: 'pan-masa-madre'
  }
];

// ============================================================================
// CATÁLOGO DE PRODUCTOS EN VITRINA
// ============================================================================
const FALLBACK_BAKERY_IMG = 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=700&q=80';

const CATALOG = [
  {
    id: 'pan-masa-madre',
    category: 'Panadería',
    name: 'Hogaza de Masa Madre (750g)',
    desc: 'Fermentación lenta de 36 horas, corteza dorada crujiente y miga alveolada.',
    price: 18.00,
    badge: 'Estrella',
    img: 'https://images.unsplash.com/photo-1586444248902-2f64eddc13df?auto=format&fit=crop&w=700&q=80'
  },
  {
    id: 'croissant-mantequilla',
    category: 'Panadería',
    name: 'Pack x4 Croissants Franceses',
    desc: 'Laminado artesanal con 100% mantequilla sin sal, dorados al horno cada mañana.',
    price: 22.00,
    badge: 'Recién horneado',
    img: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=700&q=80'
  },
  {
    id: 'pan-ciabatta',
    category: 'Panadería',
    name: 'Bolsa x10 Panes Ciabatta & Francés',
    desc: 'Mix recién salido del horno con aceite de oliva extra virgen y corteza crocante.',
    price: 9.50,
    badge: 'Para el desayuno',
    img: 'https://images.unsplash.com/photo-1549931319-a545dcf3bc73?auto=format&fit=crop&w=700&q=80'
  },
  {
    id: 'torta-frutos-rojos',
    category: 'Pastelería',
    name: 'Cheesecake de Frutos del Bosque',
    desc: 'Base crocante de galleta de vainilla, crema de queso horneada y reducción de berries.',
    price: 68.00,
    badge: 'Más pedido',
    img: 'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=700&q=80'
  },
  {
    id: 'torta-chocolate-belga',
    category: 'Pastelería',
    name: 'Torta Húmeda de Chocolate & Fudge',
    desc: 'Tres capas de keke húmedo de cacao al 70% relleno con doble fudge artesanal de olla.',
    price: 75.00,
    badge: '12-14 porciones',
    img: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=700&q=80'
  },
  {
    id: 'tartaleta-fresas',
    category: 'Pastelería',
    name: 'Tartaleta Sablée de Fresas & Pastelera',
    desc: 'Masa sablée de almendras, crema pastelera a la vainilla natural y fresas frescas.',
    price: 56.00,
    badge: 'Fruta del día',
    img: 'https://images.unsplash.com/photo-1519915028121-7d3463d20b13?auto=format&fit=crop&w=700&q=80'
  },
  {
    id: 'empanadas-mix',
    category: 'Salados',
    name: 'Caja x6 Empanadas Artesanales',
    desc: 'Elige entre lomo picado a cuchillo, ají de gallina cremoso o triple queso.',
    price: 38.00,
    badge: 'Salen calientes',
    img: 'https://images.unsplash.com/photo-1604467715878-83e57e8bc129?auto=format&fit=crop&w=700&q=80'
  },
  {
    id: 'bocaditos-50',
    category: 'Salados',
    name: 'Bandeja x50 Bocaditos Mixtos',
    desc: '25 salados (empanaditas, enrollados, quiches) + 25 dulces (alfajorcitos, trufas, mini tartas).',
    price: 65.00,
    badge: 'Ideal reuniones',
    img: 'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?auto=format&fit=crop&w=700&q=80'
  },
  {
    id: 'box-desayuno',
    category: 'Desayunos',
    name: 'Box Desayuno Sorpresa Artesanal',
    desc: '2 croissants, sándwich caprese en ciabatta, jugo de naranja natural, mini torta y tarjeta.',
    price: 48.00,
    badge: 'Regalo estrella',
    img: 'https://images.unsplash.com/photo-1495147466023-ac5c588e2e94?auto=format&fit=crop&w=700&q=80'
  }
];

// ============================================================================
// OPCIONES DEL ARMADOR DE TORTAS
// ============================================================================
const CAKE_SIZES = [
  { id: '12p', label: '12 porciones', sub: 'Diámetro 18 cm', basePrice: 75 },
  { id: '20p', label: '20–25 porciones', sub: 'Diámetro 22 cm', basePrice: 115 },
  { id: '35p', label: '35–40 porciones', sub: 'Diámetro 26 cm', basePrice: 165 },
  { id: '50p', label: '50 porciones (2 pisos)', sub: 'Evento especial', basePrice: 240 }
];

const CAKE_SPONGES = [
  { id: 'vainilla', label: 'Vainilla Francesa', extra: 0 },
  { id: 'chocolate', label: 'Chocolate Húmedo 70%', extra: 8 },
  { id: 'redvelvet', label: 'Red Velvet', extra: 12 },
  { id: 'zanahoria', label: 'Zanahoria & Pecanas', extra: 12 },
  { id: 'naranja', label: 'Naranja & Amapola', extra: 6 }
];

const CAKE_FILLINGS = [
  { id: 'manjar', label: 'Manjar Blanco de Olla', extra: 0 },
  { id: 'fudge', label: 'Fudge Casero Intenso', extra: 6 },
  { id: 'frutos', label: 'Compota de Frutos Rojos', extra: 10 },
  { id: 'lucuma', label: 'Mousse de Lúcuma', extra: 10 },
  { id: 'maracuya', label: 'Curd de Maracuyá', extra: 8 }
];

const CAKE_FROSTINGS = [
  { id: 'buttercream', label: 'Buttercream Suizo Estético', extra: 0 },
  { id: 'chantilly', label: 'Chantilly & Frutas Naturales', extra: 10 },
  { id: 'ganache', label: 'Ganache de Chocolate Belga', extra: 15 },
  { id: 'tematico', label: 'Diseño Temático / Personalizado', extra: 30 }
];

const GALLERY_ITEMS = [
  { caption: 'Torta Vintage en Buttercream Suizo', img: 'https://images.unsplash.com/photo-1535141192574-5d4897c12636?auto=format&fit=crop&w=800&q=80' },
  { caption: 'Hogazas de Masa Madre Recién Cortadas', img: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80' },
  { caption: 'Torta de Celebración con Frutos Rojos', img: 'https://images.unsplash.com/photo-1565958011703-44f9829ba187?auto=format&fit=crop&w=800&q=80' },
  { caption: 'Laminado de Croissants de Mantequilla', img: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=800&q=80' }
];

// ============================================================================
// ESTADO INTERACTIVO
// ============================================================================
const state = {
  activeCategory: 'Todos',
  cart: [],
  couponApplied: false,
  deliveryMode: 'pickup',
  cake: {
    size: CAKE_SIZES[0],
    sponge: CAKE_SPONGES[0],
    filling: CAKE_FILLINGS[0],
    frosting: CAKE_FROSTINGS[0],
    message: '',
    date: '',
    hasRefPhoto: false
  },
  currentEventPack: null
};

function showBakeryToast(msg) {
  const el = document.getElementById('bakeryToast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showBakeryToast._t);
  showBakeryToast._t = setTimeout(() => el.classList.add('hidden'), 2600);
}

// ============================================================================
// INICIALIZACIÓN DE MARCA Y RELOJ DE HORNEADAS
// ============================================================================
function applyBrandConfig() {
  document.title = `${CONFIG.nombreNegocio} — ${CONFIG.subtitulo}`;
  document.getElementById('brandNameNav').textContent = CONFIG.nombreNegocio;
  document.getElementById('brandSubNav').textContent = CONFIG.subtitulo;
  document.getElementById('brandNameFooter').textContent = CONFIG.nombreNegocio;
  document.getElementById('brandCopyName').textContent = CONFIG.nombreNegocio;
  document.getElementById('footerAddress').textContent = CONFIG.direccion;
  document.getElementById('topPromoCode').textContent = CONFIG.cuponCodigo;
  const waMsg = `Hola ${CONFIG.nombreNegocio}, quisiera hacer una consulta sobre sus productos del día.`;
  document.getElementById('footerWaBtn').href = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(waMsg)}`;
}

function renderOvenSchedule() {
  const now = new Date();
  const curDec = now.getHours() + now.getMinutes() / 60;
  const clockEl = document.getElementById('currentLimaClock');
  if (clockEl) {
    clockEl.textContent = `Hora actual: ${now.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}`;
  }

  let bannerMessage = '🔥 Pedidos abiertos para recojo hoy o programación de mañana temprano';
  const grid = document.getElementById('ovenScheduleGrid');
  if (!grid) return;

  grid.innerHTML = OVEN_BATCHES.map(b => {
    const diff = curDec - b.hourDecimal;
    let statusBadge = '';
    let cardHighlight = '';

    if (diff >= 0 && diff <= 2.5) {
      statusBadge = '<span class="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">🔥 Recién salido en vitrina</span>';
      cardHighlight = 'ring-2 ring-emerald-500/50';
      bannerMessage = `🔥 En vitrina ahora (${b.timeLabel}): ${b.items}`;
    } else if (diff < 0) {
      statusBadge = '<span class="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-[#8c4a12] text-[10px] font-extrabold">⏳ Próxima horneada hoy</span>';
    } else {
      statusBadge = '<span class="px-2.5 py-0.5 rounded-full bg-black/5 text-[#5b4438] text-[10px] font-bold">Disponible mañana</span>';
    }

    return `
      <div class="bakery-card rounded-3xl p-5 flex flex-col justify-between gap-4 ${cardHighlight}">
        <div class="space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span class="font-editorial font-bold text-xl text-[#b84a27]">${b.timeLabel}</span>
            ${statusBadge}
          </div>
          <h3 class="font-extrabold text-sm text-[#241711]">${b.title}</h3>
          <p class="text-xs text-[#5b4438] leading-relaxed">${b.items}</p>
        </div>
        <button type="button" onclick="addProductToCart('${b.linkedProductId}')"
          class="w-full py-2.5 rounded-full bg-[#f5ede0] hover:bg-[#c67d30] hover:text-white text-[#241711] text-xs font-extrabold transition">
          Separar en mi pedido
        </button>
      </div>
    `;
  }).join('');

  const topBanner = document.getElementById('liveOvenBannerText');
  if (topBanner) topBanner.textContent = bannerMessage;
}

// ============================================================================
// CATÁLOGO Y VITRINA
// ============================================================================
function renderCatalogTabs() {
  const categories = ['Todos', 'Panadería', 'Pastelería', 'Salados', 'Desayunos'];
  const tabsEl = document.getElementById('catalogCategoryTabs');
  if (!tabsEl) return;
  tabsEl.innerHTML = categories.map(cat => `
    <button type="button" onclick="setCatalogCategory('${cat}')"
      class="choice-pill px-4 py-2 rounded-full text-xs font-extrabold ${state.activeCategory === cat ? 'active' : ''}">
      ${cat}
    </button>
  `).join('');
}

function setCatalogCategory(cat) {
  state.activeCategory = cat;
  renderCatalogTabs();
  renderCatalogGrid();
}

function renderCatalogGrid() {
  const grid = document.getElementById('catalogProductsGrid');
  if (!grid) return;
  const items = state.activeCategory === 'Todos'
    ? CATALOG
    : CATALOG.filter(p => p.category === state.activeCategory);

  grid.innerHTML = items.map(p => {
    const inCart = state.cart.find(it => it.id === p.id);
    return `
      <article class="bakery-card rounded-3xl overflow-hidden flex flex-col justify-between">
        <div>
          <div class="product-img-wrap h-52">
            <img src="${p.img}" alt="${p.name}" loading="lazy"
              onerror="if(!this.dataset.fbk){this.dataset.fbk='1';this.src=FALLBACK_BAKERY_IMG;}"
              class="w-full h-full object-cover">
            <span class="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#241711]/85 backdrop-blur-md text-amber-200 text-[10px] font-extrabold">
              ${p.badge}
            </span>
          </div>
          <div class="p-5 space-y-1.5">
            <span class="text-[10px] font-extrabold uppercase tracking-wider text-[#a35e18]">${p.category}</span>
            <h3 class="font-editorial font-bold text-lg text-[#241711] leading-snug">${p.name}</h3>
            <p class="text-xs text-[#5b4438] leading-relaxed">${p.desc}</p>
          </div>
        </div>

        <div class="px-5 pb-5 pt-2 flex items-center justify-between gap-3">
          <span class="font-editorial font-bold text-xl text-[#241711]">S/ ${p.price.toFixed(2)}</span>
          ${inCart ? `
            <div class="inline-flex items-center gap-2 bg-[#241711] text-white rounded-full px-2.5 py-1">
              <button type="button" onclick="changeCartQty('${p.id}', -1)" class="w-6 h-6 rounded-full hover:bg-white/15 font-bold">−</button>
              <span class="text-xs font-extrabold min-w-[16px] text-center">${inCart.qty}</span>
              <button type="button" onclick="changeCartQty('${p.id}', 1)" class="w-6 h-6 rounded-full hover:bg-white/15 font-bold">+</button>
            </div>
          ` : `
            <button type="button" onclick="addProductToCart('${p.id}')"
              class="px-4 py-2 rounded-full bg-[#c67d30] hover:bg-[#a35e18] text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition">
              <i class="fa-solid fa-plus text-[10px]"></i> Agregar
            </button>
          `}
        </div>
      </article>
    `;
  }).join('');
}

// ============================================================================
// ARMADOR DE TORTAS PERSONALIZADAS
// ============================================================================
function renderCakeBuilderOptions() {
  document.getElementById('cakeSizesOptions').innerHTML = CAKE_SIZES.map(s => `
    <button type="button" onclick="selectCakeOption('size', '${s.id}')"
      class="p-2.5 rounded-2xl border text-left transition ${state.cake.size.id === s.id ? 'bg-amber-400 text-[#241711] border-amber-300 font-extrabold' : 'bg-white/5 border-white/15 text-amber-50 hover:border-amber-300/50'}">
      <span class="block text-xs font-bold">${s.label}</span>
      <span class="block text-[10px] opacity-80">${s.sub} • S/ ${s.basePrice}</span>
    </button>
  `).join('');

  document.getElementById('cakeSpongeOptions').innerHTML = CAKE_SPONGES.map(s => `
    <button type="button" onclick="selectCakeOption('sponge', '${s.id}')"
      class="px-3.5 py-2 rounded-full border text-xs font-bold transition ${state.cake.sponge.id === s.id ? 'bg-amber-400 text-[#241711] border-amber-300' : 'bg-white/5 border-white/15 text-amber-50 hover:border-amber-300/50'}">
      ${s.label}${s.extra ? ` (+S/ ${s.extra})` : ''}
    </button>
  `).join('');

  document.getElementById('cakeFillingOptions').innerHTML = CAKE_FILLINGS.map(f => `
    <button type="button" onclick="selectCakeOption('filling', '${f.id}')"
      class="px-3.5 py-2 rounded-full border text-xs font-bold transition ${state.cake.filling.id === f.id ? 'bg-amber-400 text-[#241711] border-amber-300' : 'bg-white/5 border-white/15 text-amber-50 hover:border-amber-300/50'}">
      ${f.label}${f.extra ? ` (+S/ ${f.extra})` : ''}
    </button>
  `).join('');

  document.getElementById('cakeFrostingOptions').innerHTML = CAKE_FROSTINGS.map(fr => `
    <button type="button" onclick="selectCakeOption('frosting', '${fr.id}')"
      class="px-3.5 py-2.5 rounded-2xl border text-left text-xs font-bold transition ${state.cake.frosting.id === fr.id ? 'bg-amber-400 text-[#241711] border-amber-300' : 'bg-white/5 border-white/15 text-amber-50 hover:border-amber-300/50'}">
      ${fr.label}${fr.extra ? ` (+S/ ${fr.extra})` : ''}
    </button>
  `).join('');

  updateCakeBuilderSummary();
}

function selectCakeOption(group, id) {
  const pools = { size: CAKE_SIZES, sponge: CAKE_SPONGES, filling: CAKE_FILLINGS, frosting: CAKE_FROSTINGS };
  const found = pools[group].find(x => x.id === id);
  if (found) {
    state.cake[group] = found;
    renderCakeBuilderOptions();
  }
}

function getCakeTotal() {
  return state.cake.size.basePrice + state.cake.sponge.extra + state.cake.filling.extra + state.cake.frosting.extra;
}

function updateCakeBuilderSummary() {
  state.cake.message = document.getElementById('cakeMessageInput')?.value.trim() || '';
  state.cake.date = document.getElementById('cakeDateInput')?.value || '';
  state.cake.hasRefPhoto = Boolean(document.getElementById('cakeRefPhotoCheck')?.checked);

  const total = getCakeTotal();
  document.getElementById('cakeEstimatedPrice').textContent = `S/ ${total.toFixed(2)}`;
  document.getElementById('cakeDepositPrice').textContent = `S/ ${(total * 0.5).toFixed(2)}`;

  document.getElementById('cakeSummaryList').innerHTML = [
    `<li><strong class="text-[#241711]">Tamaño:</strong> ${state.cake.size.label} (${state.cake.size.sub})</li>`,
    `<li><strong class="text-[#241711]">Keke:</strong> ${state.cake.sponge.label}</li>`,
    `<li><strong class="text-[#241711]">Relleno:</strong> ${state.cake.filling.label}</li>`,
    `<li><strong class="text-[#241711]">Cobertura:</strong> ${state.cake.frosting.label}</li>`,
    state.cake.message ? `<li><strong class="text-[#241711]">Dedicatoria:</strong> "${state.cake.message}"</li>` : '',
    state.cake.date ? `<li><strong class="text-[#241711]">Fecha requerida:</strong> ${state.cake.date}</li>` : '',
    state.cake.hasRefPhoto ? `<li class="text-[#b84a27] font-bold">📷 Adjuntaré foto referencial en WhatsApp</li>` : ''
  ].filter(Boolean).join('');
}

function buildCustomCakeDescription() {
  const parts = [
    `${state.cake.size.label}`,
    `Keke ${state.cake.sponge.label}`,
    `Relleno ${state.cake.filling.label}`,
    `${state.cake.frosting.label}`
  ];
  if (state.cake.message) parts.push(`Dedicatoria: "${state.cake.message}"`);
  if (state.cake.date) parts.push(`Fecha: ${state.cake.date}`);
  if (state.cake.hasRefPhoto) parts.push('Con foto de referencia');
  return parts.join(' • ');
}

function addCustomCakeToCart() {
  const total = getCakeTotal();
  const desc = buildCustomCakeDescription();
  state.cart.push({
    id: 'custom-cake-' + Date.now(),
    name: `🎂 Torta Personalizada (${state.cake.size.label})`,
    meta: desc,
    price: total,
    qty: 1,
    requiresDeposit: true
  });
  syncCartUI();
  toggleCartDrawer(true);
  showBakeryToast('¡Torta personalizada agregada a tu pedido!');
}

function sendCustomCakeDirectWhatsApp() {
  const total = getCakeTotal();
  const msg =
    `Hola *${CONFIG.nombreNegocio}*, deseo cotizar y reservar esta *Torta Personalizada*:\n\n` +
    `• *Tamaño:* ${state.cake.size.label}\n` +
    `• *Keke:* ${state.cake.sponge.label}\n` +
    `• *Relleno:* ${state.cake.filling.label}\n` +
    `• *Cobertura:* ${state.cake.frosting.label}\n` +
    `${state.cake.message ? `• *Dedicatoria:* "${state.cake.message}"\n` : ''}` +
    `${state.cake.date ? `• *Fecha del evento:* ${state.cake.date}\n` : ''}` +
    `${state.cake.hasRefPhoto ? `• 📷 *Enviaré mi foto de referencia a continuación.*\n` : ''}` +
    `\n💰 *Precio referencial:* S/ ${total.toFixed(2)} (Adelanto 50%: S/ ${(total * 0.5).toFixed(2)})`;

  window.open(`https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(msg)}`, '_blank');
}

// ============================================================================
// CALCULADORA DE EVENTOS
// ============================================================================
function calculateEventPack() {
  const guests = Number(document.getElementById('eventGuestsRange')?.value) || 25;
  const type = document.getElementById('eventTypeSelect')?.value || 'cumple';
  document.getElementById('eventGuestsLabel').textContent = `${guests} personas`;

  const savoryCount = guests * 4;
  const sweetCount = guests * 3;
  let cakeText = '';
  let cakeCost = 0;

  if (type === 'cumple') {
    if (guests <= 15) { cakeText = '1 Torta artesanal de 15 porciones'; cakeCost = 80; }
    else if (guests <= 30) { cakeText = '1 Torta artesanal de 25-30 porciones'; cakeCost = 125; }
    else if (guests <= 50) { cakeText = '1 Torta especial de 45 porciones'; cakeCost = 185; }
    else { cakeText = 'Torta de 2 pisos + mesa dulce complementaria'; cakeCost = 270; }
  }

  const bocaditosCost = Math.round((savoryCount + sweetCount) * 1.25);
  const packPrice = Math.round((cakeCost + bocaditosCost) * 0.92); // 8% ahorro por pack

  state.currentEventPack = {
    guests,
    type,
    price: packPrice,
    summary: `${cakeText ? cakeText + ' + ' : ''}${savoryCount} bocaditos salados + ${sweetCount} dulces`
  };

  document.getElementById('eventPackTotal').textContent = `S/ ${packPrice.toFixed(2)}`;
  document.getElementById('eventPackBreakdown').innerHTML = `
    ${cakeText ? `<div class="flex items-center gap-2"><i class="fa-solid fa-cake-candles text-[#b84a27] w-4"></i><span><strong>${cakeText}</strong></span></div>` : ''}
    <div class="flex items-center gap-2"><i class="fa-solid fa-cheese text-[#c67d30] w-4"></i><span><strong>${savoryCount} bocaditos salados</strong> (empanaditas, quiches, enrollados)</span></div>
    <div class="flex items-center gap-2"><i class="fa-solid fa-cookie-bite text-[#c67d30] w-4"></i><span><strong>${sweetCount} bocaditos dulces</strong> (mini tartaletas, trufas, alfajorcitos)</span></div>
    <p class="text-[11px] text-emerald-800 font-bold pt-1">✨ Incluye 8% de descuento por Pack Evento (Reserva con 50%: S/ ${(packPrice * 0.5).toFixed(2)})</p>
  `;
}

function addEventPackToCart() {
  if (!state.currentEventPack) calculateEventPack();
  const pk = state.currentEventPack;
  state.cart.push({
    id: 'event-pack-' + Date.now(),
    name: `🎉 Pack Evento (${pk.guests} invitados)`,
    meta: pk.summary,
    price: pk.price,
    qty: 1,
    requiresDeposit: true
  });
  syncCartUI();
  toggleCartDrawer(true);
  showBakeryToast('¡Pack de evento agregado a tu canasta!');
}

// ============================================================================
// GALERÍA CON LIGHTBOX
// ============================================================================
function renderGallery() {
  const grid = document.getElementById('galleryGrid');
  if (!grid) return;
  grid.innerHTML = GALLERY_ITEMS.map((g, i) => `
    <button type="button" onclick="openGalleryLightbox(${i})"
      class="group relative rounded-3xl overflow-hidden aspect-square bg-[#e6d5be] shadow-md">
      <img src="${g.img}" alt="${g.caption}" loading="lazy"
        onerror="if(!this.dataset.fbk){this.dataset.fbk='1';this.src=FALLBACK_BAKERY_IMG;}"
        class="w-full h-full object-cover group-hover:scale-105 transition duration-500">
      <div class="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/75 to-transparent text-left">
        <span class="text-[11px] font-bold text-white leading-tight block">${g.caption}</span>
      </div>
    </button>
  `).join('');
}

function openGalleryLightbox(idx) {
  const item = GALLERY_ITEMS[idx];
  if (!item) return;
  document.getElementById('lightboxImg').src = item.img;
  document.getElementById('lightboxCaption').textContent = item.caption;
  document.getElementById('galleryLightbox').classList.remove('hidden');
}

function closeGalleryLightbox() {
  document.getElementById('galleryLightbox').classList.add('hidden');
}

// ============================================================================
// CARRITO, CUPÓN Y PEDIDO WHATSAPP
// ============================================================================
function addProductToCart(productId) {
  const prod = CATALOG.find(p => p.id === productId);
  if (!prod) return;
  const existing = state.cart.find(it => it.id === productId);
  if (existing) {
    existing.qty += 1;
  } else {
    state.cart.push({
      id: prod.id,
      name: prod.name,
      meta: prod.category,
      price: prod.price,
      qty: 1,
      requiresDeposit: false
    });
  }
  syncCartUI();
  renderCatalogGrid();
  showBakeryToast(`Agregado: ${prod.name}`);
}

function changeCartQty(itemId, delta) {
  const idx = state.cart.findIndex(it => it.id === itemId);
  if (idx < 0) return;
  state.cart[idx].qty += delta;
  if (state.cart[idx].qty <= 0) {
    state.cart.splice(idx, 1);
  }
  syncCartUI();
  renderCatalogGrid();
}

function toggleCartDrawer(open) {
  document.getElementById('cartDrawerWrap').classList.toggle('hidden', !open);
  if (open) syncCartUI();
}

function setDeliveryMode(mode) {
  state.deliveryMode = mode;
  document.getElementById('delivBtn-pickup').classList.toggle('active', mode === 'pickup');
  document.getElementById('delivBtn-delivery').classList.toggle('active', mode === 'delivery');
  document.getElementById('orderAddressWrap').classList.toggle('hidden', mode !== 'delivery');
  syncCartUI();
}

function applyCouponQuick() {
  document.getElementById('cartCouponInput').value = CONFIG.cuponCodigo;
  applyCartCoupon();
  toggleCartDrawer(true);
}

function applyCartCoupon() {
  const raw = (document.getElementById('cartCouponInput')?.value || '').trim().toUpperCase();
  const fb = document.getElementById('cartCouponFeedback');
  if (!fb) return;
  fb.classList.remove('hidden');
  if (raw === CONFIG.cuponCodigo.toUpperCase()) {
    state.couponApplied = true;
    fb.textContent = `✅ Cupón ${CONFIG.cuponCodigo} activado (${CONFIG.cuponDescuentoPct}% de descuento)`;
    fb.className = 'text-[11px] font-bold text-emerald-700';
  } else {
    state.couponApplied = false;
    fb.textContent = 'Código no válido. Prueba con ' + CONFIG.cuponCodigo;
    fb.className = 'text-[11px] font-bold text-rose-700';
  }
  syncCartUI();
}

function computeTotals() {
  const subtotal = state.cart.reduce((s, it) => s + it.price * it.qty, 0);
  const discount = state.couponApplied ? +(subtotal * (CONFIG.cuponDescuentoPct / 100)).toFixed(2) : 0;
  const delivery = (subtotal > 0 && state.deliveryMode === 'delivery') ? CONFIG.costoDelivery : 0;
  const total = Math.max(0, subtotal - discount + delivery);
  const count = state.cart.reduce((s, it) => s + it.qty, 0);
  const hasCustomOrder = state.cart.some(it => it.requiresDeposit);
  return { subtotal, discount, delivery, total, count, hasCustomOrder };
}

function syncCartUI() {
  const { subtotal, discount, delivery, total, count, hasCustomOrder } = computeTotals();

  document.getElementById('navCartBadge').textContent = String(count);
  document.getElementById('navCartTotal').textContent = `S/ ${total.toFixed(2)}`;
  document.getElementById('mobCartCount').textContent = String(count);
  document.getElementById('mobCartTotal').textContent = `S/ ${total.toFixed(2)}`;

  const listEl = document.getElementById('cartItemsContainer');
  if (!state.cart.length) {
    listEl.innerHTML = `
      <div class="text-center py-8 text-xs text-[#5b4438]">
        <i class="fa-solid fa-basket-shopping text-2xl text-[#c67d30]/60 mb-2 block"></i>
        Tu canasta está vacía. Agrega panes recién horneados o arma tu torta personalizada.
      </div>
    `;
  } else {
    listEl.innerHTML = state.cart.map(it => `
      <div class="p-3 rounded-2xl bg-white border border-[#5b4438]/12 flex items-start justify-between gap-2.5">
        <div class="min-w-0">
          <p class="text-xs font-extrabold text-[#241711]">${it.name}</p>
          ${it.meta ? `<p class="text-[10px] text-[#5b4438] leading-snug mt-0.5">${it.meta}</p>` : ''}
          <span class="text-xs font-bold text-[#b84a27] mt-1 inline-block">S/ ${(it.price * it.qty).toFixed(2)}</span>
        </div>
        <div class="flex items-center gap-1.5 bg-[#fcf8f2] border border-[#5b4438]/15 rounded-full px-2 py-0.5 shrink-0">
          <button type="button" onclick="changeCartQty('${it.id}', -1)" class="w-5 h-5 font-bold text-xs">−</button>
          <span class="text-xs font-extrabold">${it.qty}</span>
          <button type="button" onclick="changeCartQty('${it.id}', 1)" class="w-5 h-5 font-bold text-xs">+</button>
        </div>
      </div>
    `).join('');
  }

  document.getElementById('cartTotalsSummary').innerHTML = `
    <div class="flex justify-between text-[#5b4438]"><span>Subtotal:</span><span>S/ ${subtotal.toFixed(2)}</span></div>
    ${discount > 0 ? `<div class="flex justify-between text-emerald-700 font-bold"><span>Cupón ${CONFIG.cuponCodigo} (-${CONFIG.cuponDescuentoPct}%):</span><span>- S/ ${discount.toFixed(2)}</span></div>` : ''}
    ${delivery > 0 ? `<div class="flex justify-between text-[#5b4438]"><span>Delivery:</span><span>S/ ${delivery.toFixed(2)}</span></div>` : ''}
    <div class="flex justify-between text-sm font-extrabold text-[#241711] pt-1 border-t border-[#5b4438]/10">
      <span>Total a pagar:</span><span>S/ ${total.toFixed(2)}</span>
    </div>
    ${hasCustomOrder ? `<div class="flex justify-between text-[11px] font-bold text-[#b84a27]"><span>Adelanto 50% para reservar hoy:</span><span>S/ ${(total * 0.5).toFixed(2)}</span></div>` : ''}
  `;
}

function submitCartOrderWhatsApp() {
  if (!state.cart.length) {
    showBakeryToast('Agrega al menos un producto a tu canasta');
    return;
  }
  const customer = document.getElementById('orderCustomerName')?.value.trim();
  if (!customer) {
    showBakeryToast('Ingresa tu nombre para registrar el pedido');
    document.getElementById('orderCustomerName')?.focus();
    return;
  }
  const addr = document.getElementById('orderAddressInput')?.value.trim();
  if (state.deliveryMode === 'delivery' && !addr) {
    showBakeryToast('Ingresa tu dirección de entrega');
    document.getElementById('orderAddressInput')?.focus();
    return;
  }

  const timeSlot = document.getElementById('orderTimeSlot')?.value.trim() || 'Lo antes posible';
  const payMethod = document.getElementById('orderPayMethod')?.value || 'Yape';
  const { subtotal, discount, delivery, total, hasCustomOrder } = computeTotals();

  const itemLines = state.cart.map(it =>
    `• ${it.qty}x *${it.name}* — S/ ${(it.price * it.qty).toFixed(2)}${it.meta ? `\n   _(${it.meta})_` : ''}`
  ).join('\n');

  const msg =
    `🥐 *NUEVO PEDIDO WEB — ${CONFIG.nombreNegocio}*\n\n` +
    `👤 *Cliente:* ${customer}\n` +
    `🚚 *Modalidad:* ${state.deliveryMode === 'delivery' ? `Delivery (${addr})` : `Recojo en tienda (${CONFIG.direccion})`}\n` +
    `🕒 *Horario deseado:* ${timeSlot}\n` +
    `💳 *Medio de pago:* ${payMethod}\n\n` +
    `*Detalle del pedido:*\n${itemLines}\n\n` +
    `Subtotal: S/ ${subtotal.toFixed(2)}\n` +
    `${discount > 0 ? `Descuento (${CONFIG.cuponCodigo}): -S/ ${discount.toFixed(2)}\n` : ''}` +
    `${delivery > 0 ? `Delivery: S/ ${delivery.toFixed(2)}\n` : ''}` +
    `💰 *TOTAL: S/ ${total.toFixed(2)}*` +
    `${hasCustomOrder ? `\n📌 *Adelanto 50% para reservar: S/ ${(total * 0.5).toFixed(2)}*` : ''}`;

  window.open(`https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(msg)}`, '_blank');
}

document.addEventListener('DOMContentLoaded', () => {
  applyBrandConfig();
  renderOvenSchedule();
  renderCatalogTabs();
  renderCatalogGrid();
  renderCakeBuilderOptions();
  calculateEventPack();
  renderGallery();
  syncCartUI();
});
