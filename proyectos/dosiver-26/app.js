(function () {
  const { DOSIVER_CONTACT, DOSIVER_PRODUCTS, DOSIVER_SERVICES, DOSIVER_VCARDS } = window.DosiverData;
  let activeServiceId = DOSIVER_SERVICES[0].id;
  let activeVcardId = 'corporativa';
  let cart = [];
  const productSelections = {};

  DOSIVER_PRODUCTS.forEach(p => {
    productSelections[p.id] = { eq: p.equivalences[0], size: p.sizes[0] };
  });

  function safeIcons() {
    try {
      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        if (window.lucide.icons) window.lucide.createIcons({ icons: window.lucide.icons });
        else window.lucide.createIcons();
      }
    } catch (_) {}
  }

  function renderBentoStore() {
    const grid = document.getElementById('bentoStore');
    if (!grid) return;

    grid.innerHTML = DOSIVER_PRODUCTS.map(p => {
      const sel = productSelections[p.id];
      const spec = p.specMap[sel.eq] || Object.values(p.specMap)[0];
      return `
        <article class="bento-card ${p.featured ? 'bento-featured' : ''}">
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
              <span class="mono" style="color:var(--teal);">${p.code}</span>
              <span class="mono" style="color:var(--slate-soft);">DISPONIBLE · PERÚ</span>
            </div>
            <h3 style="font-size:${p.featured ? '24px' : '18px'}; margin-bottom:8px;">${p.name}</h3>
            <p style="margin:0 0 14px; font-size:13.5px; color:var(--slate-muted);">${p.desc}</p>

            <div style="margin-bottom:10px;">
              <span class="label">Equivalencia de Plomo</span>
              <div class="pill-group">
                ${p.equivalences.map(eq => `
                  <button type="button" class="pill-opt ${sel.eq === eq ? 'active' : ''}" onclick="selectProductEq('${p.id}', '${eq}')">${eq}</button>
                `).join('')}
              </div>
            </div>

            <div style="margin-bottom:10px;">
              <span class="label">Talla / Presentación</span>
              <div class="pill-group">
                ${p.sizes.map(sz => `
                  <button type="button" class="pill-opt ${sel.size === sz ? 'active' : ''}" onclick="selectProductSize('${p.id}', '${sz}')">${sz}</button>
                `).join('')}
              </div>
            </div>

            <div class="spec-readout">
              <div><strong>Protección:</strong> ${spec.protection}</div>
              <div class="mono" style="margin-top:4px; color:var(--navy);">PESO EST.: ${spec.weight} · USO: ${spec.use}</div>
            </div>
          </div>

          <button id="addBtn-${p.id}" class="btn btn-primary" style="width:100%; margin-top:16px;" onclick="addConfiguredProduct('${p.id}')">
            Añadir al Carrito
          </button>
        </article>
      `;
    }).join('');
  }

  function renderServices() {
    const tabsEl = document.getElementById('serviceTabs');
    const panelEl = document.getElementById('serviceDetailPanel');
    if (!tabsEl || !panelEl) return;

    tabsEl.innerHTML = DOSIVER_SERVICES.map(s => `
      <button type="button" class="svc-tab ${s.id === activeServiceId ? 'active' : ''}" onclick="selectService('${s.id}')">
        <span><span class="mono" style="opacity:0.75; margin-right:8px;">[${s.num}]</span><strong>${s.shortTitle}</strong></span>
        <span class="mono">&rarr;</span>
      </button>
    `).join('');

    const active = DOSIVER_SERVICES.find(s => s.id === activeServiceId) || DOSIVER_SERVICES[0];
    panelEl.innerHTML = `
      <div class="svc-panel">
        <span class="mono" style="color:var(--teal);">FICHA TÉCNICA // ${active.num}</span>
        <h3 style="font-size:22px; margin:6px 0 14px;">${active.fullTitle}</h3>
        <div style="margin-bottom:14px;">
          <strong style="font-size:13px; display:block; margin-bottom:6px;">¿Qué evaluamos / Qué incluye?</strong>
          <ul style="margin:0; padding-left:18px; font-size:13.5px; color:var(--slate-muted); display:grid; gap:5px;">
            ${active.includes.map(i => `<li>${i}</li>`).join('')}
          </ul>
        </div>
        <div style="display:grid; gap:8px; padding:12px; background:var(--lab); border:1px solid var(--line); border-radius:4px; font-size:12.5px; margin-bottom:18px;">
          <div><strong>Instrumentos:</strong> ${active.instruments}</div>
          <div><strong>Normativa Perú:</strong> ${active.normativa}</div>
          <div class="mono" style="color:var(--navy);">TIEMPO ESTIMADO: ${active.eta}</div>
        </div>
        <button class="btn btn-teal" onclick="addServiceToCart('${active.id}')">
          Agregar Servicio al Pedido / Solicitar Inspección
        </button>
      </div>
    `;
  }

  function renderVcard() {
    const box = document.getElementById('vcardContainer');
    const qrBox = document.getElementById('vcardQr');
    const vc = DOSIVER_VCARDS[activeVcardId] || DOSIVER_VCARDS.corporativa;
    if (box) {
      box.innerHTML = `
        <div id="vcard3d" class="vcard-3d">
          <div class="vcard-sheen"></div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
            <svg viewBox="0 0 170 40" width="146" height="34">
              <path d="M2 5h12c8 0 12 5 12 12s-4 12-12 12H2V5zm5 5v14h7c4 0 7-3 7-7s-3-7-7-7H7z" fill="#2dd4bf"/>
              <path d="M16 5l9 16L34 5h-6l-3 6-3-6h-6z" fill="#ffffff"/>
              <text x="42" y="24" font-family="Space Grotesk, sans-serif" font-weight="700" font-size="19" fill="#ffffff">DOSIVER</text>
            </svg>
            <span class="mono" style="background:rgba(255,255,255,0.14); padding:3px 8px; border-radius:3px;">${vc.badge}</span>
          </div>
          <h3 style="color:#ffffff; font-size:19px; margin-bottom:4px;">${vc.title}</h3>
          <p style="margin:0 0 16px; font-size:12.5px; opacity:0.82;">${vc.subtitle}</p>
          <div style="display:grid; gap:6px; font-size:13.5px;">
            <div><strong>WhatsApp:</strong> ${vc.phone}</div>
            <div><strong>Correo:</strong> ${vc.email}</div>
            <div><strong>Cobertura:</strong> ${vc.coverage}</div>
          </div>
        </div>
      `;
      const card = document.getElementById('vcard3d');
      if (card) {
        card.addEventListener('mousemove', e => {
          const r = card.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width - 0.5;
          const y = (e.clientY - r.top) / r.height - 0.5;
          card.style.transform = `perspective(900px) rotateY(${x * 9}deg) rotateX(${-y * 9}deg)`;
        });
        card.addEventListener('mouseleave', () => {
          card.style.transform = 'perspective(900px) rotateY(0deg) rotateX(0deg)';
        });
      }
    }
    if (qrBox && window.QRCode) {
      qrBox.innerHTML = '';
      new window.QRCode(qrBox, { text: `https://wa.me/${DOSIVER_CONTACT.waNumber}`, width: 132, height: 132, colorDark: '#072538', colorLight: '#ffffff' });
    }
  }

  function updateCartBadge() {
    const b = document.getElementById('cartCountBadge');
    if (b) b.textContent = cart.reduce((a, i) => a + i.qty, 0);
  }

  function pushToCart(id, name, options) {
    const key = `${id}|${options}`;
    const found = cart.find(c => c.key === key);
    if (found) found.qty += 1;
    else cart.push({ key, id, name, options, qty: 1 });
    updateCartBadge();
  }

  window.selectProductEq = (id, eq) => {
    productSelections[id].eq = eq;
    renderBentoStore();
  };

  window.selectProductSize = (id, size) => {
    productSelections[id].size = size;
    renderBentoStore();
  };

  window.addConfiguredProduct = id => {
    const p = DOSIVER_PRODUCTS.find(x => x.id === id);
    const sel = productSelections[id];
    if (!p) return;
    pushToCart(p.id, p.name, `${sel.eq} · ${sel.size}`);
    const btn = document.getElementById(`addBtn-${id}`);
    if (btn) {
      btn.textContent = '✓ Añadido al Carrito';
      btn.classList.add('btn-teal');
      setTimeout(() => { btn.textContent = 'Añadir al Carrito'; btn.classList.remove('btn-teal'); }, 1100);
    }
  };

  window.selectService = id => {
    activeServiceId = id;
    renderServices();
  };

  window.addServiceToCart = id => {
    const s = DOSIVER_SERVICES.find(x => x.id === id);
    if (!s) return;
    pushToCart(s.id, s.fullTitle, 'Servicio Técnico');
    window.toggleCart(true);
  };

  window.switchVcard = id => {
    activeVcardId = id;
    document.querySelectorAll('.vcard-tab-btn').forEach(b => b.classList.toggle('active', b.dataset.vc === id));
    renderVcard();
  };

  window.toggleCart = open => {
    const root = document.getElementById('cartDrawerRoot');
    if (!open) { root.style.display = 'none'; root.innerHTML = ''; return; }
    root.style.display = 'block';
    root.innerHTML = `
      <div class="drawer-backdrop" onclick="if(event.target===this) toggleCart(false)">
        <div class="cart-drawer">
          <div style="padding:18px 20px; border-bottom:1px solid var(--line); display:flex; justify-content:space-between; align-items:center;">
            <strong style="font-size:16px;">Orden de Pedido DOSIVER (${cart.reduce((a, i) => a + i.qty, 0)})</strong>
            <button class="btn btn-outline btn-sm" onclick="toggleCart(false)">✕</button>
          </div>
          <div style="flex:1; overflow-y:auto; padding:18px 20px; display:grid; gap:10px; align-content:start;">
            ${cart.length ? cart.map((c, idx) => `
              <div style="padding:12px; border:1px solid var(--line); border-radius:4px; background:var(--lab);">
                <div style="display:flex; justify-content:space-between; gap:8px;">
                  <strong style="font-size:13.5px;">${c.name}</strong>
                  <button class="btn btn-outline btn-sm" style="padding:2px 8px;" onclick="removeCartItem(${idx})">✕</button>
                </div>
                <div class="mono" style="color:var(--teal); margin-top:4px;">${c.options}</div>
                <div style="display:flex; align-items:center; gap:8px; margin-top:10px;">
                  <button class="btn btn-outline btn-sm" onclick="changeCartQty(${idx}, -1)">-</button>
                  <strong>${c.qty}</strong>
                  <button class="btn btn-outline btn-sm" onclick="changeCartQty(${idx}, 1)">+</button>
                </div>
              </div>
            `).join('') : '<p style="color:var(--slate-soft); font-size:13.5px;">Tu carrito está vacío. Configura un implemento o agrega un servicio técnico.</p>'}
          </div>
          ${cart.length ? `
            <div style="padding:16px 20px; border-top:1px solid var(--line); background:var(--lab); display:grid; gap:8px;">
              <input id="cartOrg" class="input" placeholder="Nombre de Clínica / Empresa" />
              <input id="cartRuc" class="input" placeholder="RUC (Opcional)" />
              <button class="btn btn-primary" onclick="checkoutWhatsApp()">Enviar Orden por WhatsApp</button>
              <button class="btn btn-outline btn-sm" onclick="checkoutEmail()">Enviar por Correo</button>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  };

  window.changeCartQty = (idx, d) => {
    if (!cart[idx]) return;
    cart[idx].qty += d;
    if (cart[idx].qty <= 0) cart.splice(idx, 1);
    updateCartBadge();
    window.toggleCart(true);
  };

  window.removeCartItem = idx => {
    cart.splice(idx, 1);
    updateCartBadge();
    window.toggleCart(true);
  };

  function buildOrderText() {
    const org = document.getElementById('cartOrg')?.value.trim() || 'No especificado';
    const ruc = document.getElementById('cartRuc')?.value.trim() || 'No especificado';
    const lines = cart.map(c => `- ${c.qty}x ${c.name} [${c.options}]`);
    return `Hola DOSIVER, solicito atención para la siguiente orden:\n\nClínica/Empresa: ${org}\nRUC: ${ruc}\n\nDetalle:\n${lines.join('\n')}`;
  }

  window.checkoutWhatsApp = () => window.open(`https://wa.me/${DOSIVER_CONTACT.waNumber}?text=${encodeURIComponent(buildOrderText())}`, '_blank', 'noopener');
  window.checkoutEmail = () => { window.location.href = `mailto:${DOSIVER_CONTACT.email}?subject=${encodeURIComponent('Orden DOSIVER')}&body=${encodeURIComponent(buildOrderText())}`; };

  window.downloadVcf = () => {
    const vc = DOSIVER_VCARDS[activeVcardId] || DOSIVER_VCARDS.corporativa;
    const vcf = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${vc.title}`, `ORG:${vc.title}`, `TEL;TYPE=CELL,VOICE:${vc.phone}`, `EMAIL:${vc.email}`, 'END:VCARD'].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([vcf], { type: 'text/vcard;charset=utf-8;' }));
    a.download = `DOSIVER_${activeVcardId}.vcf`;
    a.click();
  };

  window.copyContactData = () => {
    const vc = DOSIVER_VCARDS[activeVcardId] || DOSIVER_VCARDS.corporativa;
    if (navigator.clipboard) navigator.clipboard.writeText(`${vc.title}\nWhatsApp: ${vc.phone}\nCorreo: ${vc.email}`).catch(() => {});
    const t = document.getElementById('copyToast');
    if (t) { t.style.display = 'inline-block'; setTimeout(() => { t.style.display = 'none'; }, 2400); }
  };

  window.submitDirectContact = e => {
    e.preventDefault();
    const msg = `Hola DOSIVER, soy ${document.getElementById('cName').value} de ${document.getElementById('cOrg').value} (RUC: ${document.getElementById('cRuc').value || 'N/A'}, Ciudad: ${document.getElementById('cCity').value}).\nRequerimiento: ${document.getElementById('cReq').value}`;
    window.open(`https://wa.me/${DOSIVER_CONTACT.waNumber}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
  };

  function initHeroParallax() {
    const stage = document.getElementById('heroStage');
    if (!stage) return;
    stage.addEventListener('mousemove', e => {
      const r = stage.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      stage.querySelectorAll('.float-metric').forEach(el => {
        const d = Number(el.dataset.depth) || 12;
        el.style.transform = `translate3d(${x * d}px, ${y * d}px, 0)`;
      });
    });
    stage.addEventListener('mouseleave', () => {
      stage.querySelectorAll('.float-metric').forEach(el => { el.style.transform = 'translate3d(0,0,0)'; });
    });
  }

  renderBentoStore();
  renderServices();
  renderVcard();
  updateCartBadge();
  initHeroParallax();
  safeIcons();
})();
