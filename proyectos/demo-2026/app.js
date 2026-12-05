// ============================================================================
// CONFIGURACIÓN DEL CLIENTE (Edita estas líneas para cualquier cafetería)
// ============================================================================
const CONFIG = {
  nombre: 'Aroma Andino',
  subtitulo: 'Café de Especialidad Peruano',
  whatsapp: '51992507489',
  direccion: 'Av. Enrique Palacios 450, Miraflores, Lima',
  horario: 'Lunes a Domingo • 7:30 a.m. – 9:00 p.m.'
};

const FALLBACK_COFFEE_IMG = 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=80';

const MENU_ITEMS = [
  {
    id: 'v60-villa-rica',
    cat: 'Métodos Filtrados',
    name: 'V60 Origen Villa Rica',
    desc: 'Extracción manual en barra. Notas a cacao fino, panela y frutos rojos.',
    origin: 'Pasco • 1,650 m • 86.5 pts SCA',
    price: 16.00,
    img: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=800&q=80'
  },
  {
    id: 'chemex-cajamarca',
    cat: 'Métodos Filtrados',
    name: 'Chemex San Ignacio (2 tazas)',
    desc: 'Cuerpo sedoso y limpio con acidez cítrica dulce a mandarina y miel.',
    origin: 'Cajamarca • 1,800 m • 87.2 pts SCA',
    price: 26.00,
    img: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=800&q=80'
  },
  {
    id: 'flat-white',
    cat: 'Espresso',
    name: 'Flat White Clásico',
    desc: 'Doble ristretto de tueste medio con microespuma sedosa de leche fresca.',
    origin: 'Blend Andino • 180 ml',
    price: 12.00,
    img: 'https://images.unsplash.com/photo-1572442388796-11668a67e53d?auto=format&fit=crop&w=800&q=80'
  },
  {
    id: 'cortado-panela',
    cat: 'Espresso',
    name: 'Cortado con Panela Orgánica',
    desc: 'Espresso doble balanceado con leche vaporizada y toque de panela de Piura.',
    origin: 'Blend Andino • 120 ml',
    price: 11.00,
    img: 'https://images.unsplash.com/photo-1511920170033-f8396924c348?auto=format&fit=crop&w=800&q=80'
  },
  {
    id: 'cold-brew',
    cat: 'Bebidas Frías',
    name: 'Cold Brew Naranja & Romero',
    desc: 'Infusión en frío de 18 horas sobre hielo cristalino con rodaja de naranja.',
    origin: 'Cusco Quillabamba • 300 ml',
    price: 14.00,
    img: 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=800&q=80'
  },
  {
    id: 'croissant-mantequilla',
    cat: 'Bollería',
    name: 'Croissant de Mantequilla & Almendra',
    desc: 'Horneado cada mañana con láminas crujientes y relleno suave de almendras.',
    origin: 'Horneado del día',
    price: 11.50,
    img: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=800&q=80'
  }
];

let activeCategory = 'Todos';
const orderItems = {};

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function renderCafeMenu() {
  const tabsEl = document.getElementById('cafeMenuTabs');
  const gridEl = document.getElementById('cafeMenuGrid');
  if (!tabsEl || !gridEl) return;

  const cats = ['Todos', 'Espresso', 'Métodos Filtrados', 'Bebidas Frías', 'Bollería'];
  tabsEl.innerHTML = cats.map(c => `
    <button type="button" onclick="setCafeCategory('${c}')"
      class="cafe-btn cafe-tab ${activeCategory === c ? 'active' : ''} px-4 py-2 rounded-full border border-[#dfd4c4] bg-white text-xs font-bold">
      ${c}
    </button>
  `).join('');

  const items = activeCategory === 'Todos'
    ? MENU_ITEMS
    : MENU_ITEMS.filter(m => m.cat === activeCategory);

  gridEl.innerHTML = items.map(item => {
    const qty = orderItems[item.id] || 0;
    return `
      <article class="cafe-card overflow-hidden flex flex-col justify-between">
        <div>
          <div class="cafe-photo-frame rounded-none rounded-t-[13px] border-0 aspect-[4/3]">
            <img src="${item.img}" alt="${esc(item.name)}" loading="lazy"
              onerror="if(!this.dataset.fbk){this.dataset.fbk='1';this.src=FALLBACK_COFFEE_IMG;}"
              class="w-full h-full object-cover">
          </div>
          <div class="p-5 space-y-2">
            <div class="flex items-start justify-between gap-2">
              <h3 class="font-serif-cafe font-bold text-lg text-[#1c1410] leading-snug">${esc(item.name)}</h3>
              <span class="font-bold text-sm text-[#9a4d22] tabular-nums shrink-0">S/ ${item.price.toFixed(2)}</span>
            </div>
            <p class="text-xs text-[#5e4b40] leading-relaxed">${esc(item.desc)}</p>
            <p class="text-[11px] font-semibold text-[#7c3b17] tabular-nums">${esc(item.origin)}</p>
          </div>
        </div>
        <div class="px-5 pb-5">
          ${qty > 0 ? `
            <div class="flex items-center justify-between bg-[#1c1410] text-[#f7f3ec] rounded-full px-3 py-1.5">
              <button type="button" onclick="adjustCafeItem('${item.id}', -1)" class="cafe-btn w-7 h-7 rounded-full hover:bg-white/15 font-bold">−</button>
              <span class="text-xs font-bold tabular-nums">${qty} en pedido</span>
              <button type="button" onclick="adjustCafeItem('${item.id}', 1)" class="cafe-btn w-7 h-7 rounded-full hover:bg-white/15 font-bold">+</button>
            </div>
          ` : `
            <button type="button" onclick="adjustCafeItem('${item.id}', 1)"
              class="cafe-btn w-full py-2.5 rounded-full bg-[#f7f3ec] hover:bg-[#9a4d22] hover:text-white border border-[#dfd4c4] text-xs font-bold text-[#1c1410]">
              + Agregar al pedido
            </button>
          `}
        </div>
      </article>
    `;
  }).join('');
}

function setCafeCategory(cat) {
  activeCategory = cat;
  renderCafeMenu();
}

function adjustCafeItem(id, delta) {
  const next = Math.max(0, (orderItems[id] || 0) + delta);
  if (next === 0) delete orderItems[id];
  else orderItems[id] = next;
  renderCafeMenu();
  syncCafeOrderSummary();
}

function syncCafeOrderSummary() {
  const bar = document.getElementById('cafeOrderFloating');
  const label = document.getElementById('cafeOrderLabel');
  if (!bar || !label) return;

  let count = 0;
  let total = 0;
  Object.entries(orderItems).forEach(([id, qty]) => {
    const it = MENU_ITEMS.find(m => m.id === id);
    if (it) {
      count += qty;
      total += it.price * qty;
    }
  });

  if (count === 0) {
    bar.classList.add('hidden');
    return;
  }
  bar.classList.remove('hidden');
  label.textContent = `${count} producto(s) • S/ ${total.toFixed(2)}`;
}

function sendCafeWhatsAppOrder() {
  const lines = [];
  let total = 0;
  Object.entries(orderItems).forEach(([id, qty]) => {
    const it = MENU_ITEMS.find(m => m.id === id);
    if (it) {
      const sub = it.price * qty;
      total += sub;
      lines.push(`• ${qty}x ${it.name} — S/ ${sub.toFixed(2)}`);
    }
  });
  if (!lines.length) return;
  const msg = `Hola *${CONFIG.nombre}*, deseo hacer este pedido para recoger en barra:\n\n${lines.join('\n')}\n\n*Total: S/ ${total.toFixed(2)}*`;
  window.open(`https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(msg)}`, '_blank');
}

function submitTableReservation() {
  const name = document.getElementById('resName').value.trim();
  const people = document.getElementById('resPeople').value;
  const time = document.getElementById('resTime').value;
  if (!name) return;
  const msg = `Hola *${CONFIG.nombre}*, quiero reservar mesa:\n• Nombre: ${name}\n• Personas: ${people}\n• Hora aprox: ${time}`;
  window.open(`https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(msg)}`, '_blank');
}

document.addEventListener('DOMContentLoaded', () => {
  renderCafeMenu();
  syncCafeOrderSummary();
});
