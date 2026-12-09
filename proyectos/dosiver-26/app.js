(function () {
  const { DOSIVER_CONTACT, DOSIVER_CATALOG } = window.DosiverData;
  let activeCategory = 'all';
  let searchQuery = '';
  let cart = [];

  function safeIcons() {
    try {
      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        if (window.lucide.icons) window.lucide.createIcons({ icons: window.lucide.icons });
        else window.lucide.createIcons();
      }
    } catch (_) {}
  }

  function renderCatalog() {
    const grid = document.getElementById('catalogGrid');
    if (!grid) return;
    const list = DOSIVER_CATALOG.filter(item => {
      const okCat = activeCategory === 'all' || item.category === activeCategory;
      const q = searchQuery.trim().toLowerCase();
      const okSearch = !q || item.name.toLowerCase().includes(q) || item.shortDesc.toLowerCase().includes(q);
      return okCat && okSearch;
    });

    if (!list.length) {
      grid.innerHTML = `<div class="card" style="grid-column:1/-1; text-align:center; padding:32px;">No se encontraron productos o servicios para "${searchQuery}".</div>`;
      return;
    }

    grid.innerHTML = list.map(item => `
      <article class="card card-hover" style="display:flex; flex-direction:column; justify-content:space-between;">
        <div>
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:14px;">
            <div style="width:68px; height:68px; border-radius:14px; background:var(--lab); border:1px solid var(--border); display:flex; align-items:center; justify-content:center;">
              ${item.svg}
            </div>
            <span class="badge ${item.category === 'implementos' ? 'badge-teal' : ''}" style="font-size:11px;">${item.categoryLabel}</span>
          </div>
          <h3 style="margin:0 0 8px; font-size:16.5px; line-height:1.3;">${item.name}</h3>
          <p style="margin:0 0 14px; font-size:13px; color:var(--slate-muted);">${item.shortDesc}</p>
        </div>
        <div>
          <div style="font-size:12px; font-weight:600; color:var(--teal); margin-bottom:12px;">${item.availability}</div>
          <div style="display:flex; gap:8px;">
            <button class="btn btn-outline btn-sm" style="flex:1;" onclick="openQuickView('${item.id}')">Ver Detalle</button>
            <button class="btn btn-primary btn-sm" style="flex:1;" onclick="quickAdd('${item.id}')">+ Agregar</button>
          </div>
        </div>
      </article>
    `).join('');
  }

  function updateCartBadge() {
    const total = cart.reduce((acc, i) => acc + i.qty, 0);
    const b = document.getElementById('cartCountBadge');
    if (b) b.textContent = total;
  }

  function addToCart(itemId, optionsLabel = '', qty = 1) {
    const item = DOSIVER_CATALOG.find(x => x.id === itemId);
    if (!item) return;
    const key = `${itemId}|${optionsLabel}`;
    const existing = cart.find(c => c.key === key);
    if (existing) existing.qty += qty;
    else cart.push({ key, id: item.id, name: item.name, options: optionsLabel, qty });
    updateCartBadge();
    toggleCart(true);
  }

  window.quickAdd = id => {
    const item = DOSIVER_CATALOG.find(x => x.id === id);
    if (!item) return;
    if (item.hasOptions) {
      openQuickView(id);
    } else {
      addToCart(id, '', 1);
    }
  };

  window.openQuickView = id => {
    const item = DOSIVER_CATALOG.find(x => x.id === id);
    if (!item) return;
    const root = document.getElementById('quickViewRoot');
    root.style.display = 'block';
    root.innerHTML = `
      <div class="modal-backdrop" onclick="if(event.target===this) closeQuickView()">
        <div class="modal-card">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; margin-bottom:14px;">
            <div>
              <span class="badge badge-teal" style="margin-bottom:6px;">${item.categoryLabel}</span>
              <h3 style="margin:0; font-size:20px;">${item.name}</h3>
            </div>
            <button class="btn btn-outline btn-sm" onclick="closeQuickView()">✕</button>
          </div>
          <p style="margin:0 0 14px; font-size:13.5px; color:var(--slate-muted);">${item.shortDesc}</p>
          <ul style="margin:0 0 16px; padding-left:18px; font-size:13px; color:var(--slate); display:grid; gap:5px;">
            ${item.specs.map(s => `<li>${s}</li>`).join('')}
          </ul>
          ${item.hasOptions ? `
            <div class="grid-2" style="gap:10px; margin-bottom:14px;">
              <div>
                <label class="label">Equivalencia de Plomo</label>
                <select id="qvEq" class="select">${item.equivalences.map(e => `<option>${e}</option>`).join('')}</select>
              </div>
              <div>
                <label class="label">Talla</label>
                <select id="qvSize" class="select">${item.sizes.map(s => `<option>${s}</option>`).join('')}</select>
              </div>
            </div>
          ` : ''}
          <div style="display:flex; gap:10px; align-items:center; justify-content:flex-end;">
            <input id="qvQty" class="input" type="number" min="1" value="1" style="width:76px;" />
            <button class="btn btn-primary" onclick="confirmQuickAdd('${item.id}', ${item.hasOptions})">Agregar al Pedido</button>
          </div>
        </div>
      </div>
    `;
  };

  window.closeQuickView = () => {
    const root = document.getElementById('quickViewRoot');
    root.style.display = 'none';
    root.innerHTML = '';
  };

  window.confirmQuickAdd = (id, hasOpts) => {
    const qty = Math.max(1, Number(document.getElementById('qvQty')?.value) || 1);
    let opts = '';
    if (hasOpts) {
      const eq = document.getElementById('qvEq')?.value || '';
      const sz = document.getElementById('qvSize')?.value || '';
      opts = `${eq} · Talla ${sz}`;
    }
    window.closeQuickView();
    addToCart(id, opts, qty);
  };

  window.toggleCart = open => {
    const root = document.getElementById('cartDrawerRoot');
    if (!open) {
      root.style.display = 'none';
      root.innerHTML = '';
      return;
    }
    root.style.display = 'block';
    root.innerHTML = `
      <div class="drawer-backdrop" onclick="if(event.target===this) toggleCart(false)">
        <div class="cart-drawer">
          <div style="padding:18px 20px; border-bottom:1px solid var(--border); display:flex; justify-content:space-between; align-items:center;">
            <strong style="font-size:17px;">Tu Pedido DOSIVER (${cart.reduce((a, i) => a + i.qty, 0)})</strong>
            <button class="btn btn-outline btn-sm" onclick="toggleCart(false)">✕</button>
          </div>
          <div style="flex:1; overflow-y:auto; padding:18px 20px; display:grid; gap:12px; align-content:start;">
            ${cart.length ? cart.map((c, idx) => `
              <div style="padding:12px; border:1px solid var(--border); border-radius:12px; background:var(--lab);">
                <div style="display:flex; justify-content:space-between; gap:8px;">
                  <strong style="font-size:13.5px;">${c.name}</strong>
                  <button class="btn btn-outline btn-sm" style="padding:2px 8px;" onclick="removeCartItem(${idx})">✕</button>
                </div>
                ${c.options ? `<div style="font-size:12px; color:var(--teal); margin-top:4px;">${c.options}</div>` : ''}
                <div style="display:flex; align-items:center; gap:8px; margin-top:10px;">
                  <button class="btn btn-outline btn-sm" onclick="changeCartQty(${idx}, -1)">-</button>
                  <strong style="font-size:13.5px;">${c.qty}</strong>
                  <button class="btn btn-outline btn-sm" onclick="changeCartQty(${idx}, 1)">+</button>
                </div>
              </div>
            `).join('') : '<p style="color:var(--slate-soft); font-size:14px;">Tu carrito está vacío. Agrega implementos emplomados o servicios técnicos.</p>'}
          </div>
          ${cart.length ? `
            <div style="padding:16px 20px; border-top:1px solid var(--border); background:var(--lab); display:grid; gap:10px;">
              <input id="cartOrg" class="input" placeholder="Clínica / Institución / Empresa" />
              <input id="cartRuc" class="input" placeholder="RUC (Opcional)" />
              <button class="btn btn-primary" onclick="checkoutWhatsApp()">Finalizar Pedido por WhatsApp</button>
              <button class="btn btn-outline btn-sm" onclick="checkoutEmail()">Enviar Pedido por Correo</button>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  };

  window.changeCartQty = (idx, delta) => {
    if (!cart[idx]) return;
    cart[idx].qty += delta;
    if (cart[idx].qty <= 0) cart.splice(idx, 1);
    updateCartBadge();
    toggleCart(true);
  };

  window.removeCartItem = idx => {
    cart.splice(idx, 1);
    updateCartBadge();
    toggleCart(true);
  };

  function buildOrderText() {
    const org = document.getElementById('cartOrg')?.value.trim() || 'No especificado';
    const ruc = document.getElementById('cartRuc')?.value.trim() || 'No especificado';
    const lines = cart.map(c => `- ${c.qty}x ${c.name}${c.options ? ` (${c.options})` : ''}`);
    return `Hola DOSIVER, solicito atención para el siguiente pedido:\n\nInstitución: ${org}\nRUC: ${ruc}\n\nDetalle:\n${lines.join('\n')}`;
  }

  window.checkoutWhatsApp = () => {
    const url = `https://wa.me/${DOSIVER_CONTACT.waNumber}?text=${encodeURIComponent(buildOrderText())}`;
    window.open(url, '_blank', 'noopener');
  };

  window.checkoutEmail = () => {
    const url = `mailto:${DOSIVER_CONTACT.email}?subject=${encodeURIComponent('Solicitud de Pedido - DOSIVER')}&body=${encodeURIComponent(buildOrderText())}`;
    window.location.href = url;
  };

  window.filterCategory = cat => {
    activeCategory = cat;
    document.querySelectorAll('#storeTabs .tab-btn').forEach(b => b.classList.toggle('active', b.dataset.cat === cat));
    renderCatalog();
  };

  window.setStoreSearch = val => {
    searchQuery = val;
    renderCatalog();
  };

  window.downloadVcf = () => {
    const vcf = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      'FN:DOSIVER — Protección Radiológica',
      'ORG:DOSIVER — Protección Radiológica: Soluciones Integrales',
      'TITLE:Centro de Investigación Educativa y Soluciones en Protección Radiológica',
      `TEL;TYPE=CELL,VOICE:${DOSIVER_CONTACT.phone}`,
      `EMAIL:${DOSIVER_CONTACT.email}`,
      'ADR;TYPE=WORK:;;Todo el Perú (Atención 24 horas);;;Perú',
      'END:VCARD'
    ].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([vcf], { type: 'text/vcard;charset=utf-8;' }));
    a.download = 'DOSIVER_Proteccion_Radiologica.vcf';
    a.click();
  };

  window.copyContactData = () => {
    const txt = `DOSIVER — Protección Radiológica\nWhatsApp: ${DOSIVER_CONTACT.phone}\nCorreo: ${DOSIVER_CONTACT.email}\nCobertura: ${DOSIVER_CONTACT.coverage}`;
    if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => {});
    const toast = document.getElementById('copyToast');
    if (toast) {
      toast.style.display = 'inline-flex';
      setTimeout(() => { toast.style.display = 'none'; }, 2600);
    }
  };

  window.submitDirectContact = e => {
    e.preventDefault();
    const msg = `Hola DOSIVER, soy ${document.getElementById('cName').value} de ${document.getElementById('cOrg').value} (RUC: ${document.getElementById('cRuc').value || 'N/A'}, Ciudad: ${document.getElementById('cCity').value}).\nRequerimiento: ${document.getElementById('cReq').value}`;
    window.open(`https://wa.me/${DOSIVER_CONTACT.waNumber}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
  };

  function initQrAnd3dCard() {
    const qrBox = document.getElementById('vcardQr');
    if (qrBox && window.QRCode) {
      new window.QRCode(qrBox, { text: `https://wa.me/${DOSIVER_CONTACT.waNumber}`, width: 138, height: 138, colorDark: '#0B3954', colorLight: '#ffffff' });
    }
    const card = document.getElementById('vcard3d');
    if (card) {
      card.addEventListener('mousemove', e => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `perspective(900px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg)`;
      });
      card.addEventListener('mouseleave', () => {
        card.style.transform = 'perspective(900px) rotateY(0deg) rotateX(0deg)';
      });
    }
  }

  function initReveal() {
    if (!('IntersectionObserver' in window)) {
      document.querySelectorAll('.reveal').forEach(el => el.classList.add('visible'));
      return;
    }
    const obs = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          en.target.classList.add('visible');
          obs.unobserve(en.target);
        }
      });
    }, { threshold: 0.12 });
    document.querySelectorAll('.reveal').forEach(el => obs.observe(el));
  }

  renderCatalog();
  updateCartBadge();
  initQrAnd3dCard();
  initReveal();
  safeIcons();
})();
