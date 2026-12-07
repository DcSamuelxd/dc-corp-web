/* ==========================================================================
   Módulo Admin: Asesorías Académicas (Tema, Material Entregado, Requerimiento, Material Listo + WhatsApp)
   ========================================================================== */
let advisoriesListCache = [];

async function loadAdvisories() {
  if (!isAdmin) return;
  const listEl = document.getElementById('advisoriesList');
  if (!listEl) return;
  try {
    const res = await fetch('/intranet/api/advisories', { headers: authHeaders() });
    if (!res.ok) throw new Error('Error al cargar asesorías');
    advisoriesListCache = await res.json();
    renderAdvisories();
  } catch (err) {
    listEl.innerHTML = `<div class="glass-bento rounded-2xl p-6 text-center text-xs text-rose-600">${escapeHtml(err.message)}</div>`;
  }
}

function renderAdvisories() {
  const listEl = document.getElementById('advisoriesList');
  if (!listEl) return;
  const filterStatus = document.getElementById('advStatusFilter')?.value || 'ALL';
  const rows = filterStatus === 'ALL'
    ? advisoriesListCache
    : advisoriesListCache.filter(a => a.status === filterStatus);

  const badgeEl = document.getElementById('vigCountAsesorias');
  if (badgeEl) badgeEl.textContent = `${advisoriesListCache.length} registro(s)`;

  if (!rows.length) {
    listEl.innerHTML = `<div class="glass-bento rounded-2xl p-8 text-center text-xs text-[#6e6e73]">No hay asesorías académicas registradas en este filtro. Haz clic en <strong>+ Nueva Asesoría</strong> para crear una.</div>`;
    return;
  }

  const badgeMap = {
    'Pendiente': 'bg-slate-100 text-slate-700',
    'En progreso': 'bg-sky-100 text-sky-800',
    'Listo para entregar': 'bg-amber-100 text-amber-800',
    'Entregado': 'bg-emerald-100 text-emerald-800'
  };

  listEl.innerHTML = rows.map(a => {
    const pct = Math.max(0, Math.min(100, Number(a.progress_pct || 0)));
    const bCls = badgeMap[a.status] || 'bg-sky-100 text-sky-800';
    return `
      <article class="glass-bento rounded-2xl p-5 border border-[#d2dce8] space-y-4">
        <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div class="space-y-1 min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ${bCls}">${escapeHtml(a.status)}</span>
              <span class="font-mono-tech text-[11px] font-bold text-[#0062d6] tabular-nums">${pct}% avance</span>
              ${a.due_date ? `<span class="text-[11px] text-[#475569]">· Entrega: <strong>${escapeHtml(a.due_date)}</strong></span>` : ''}
            </div>
            <h3 class="font-display text-base sm:text-lg font-extrabold text-[#0b1120]">${escapeHtml(a.topic)}</h3>
            <p class="text-xs text-[#475569]">Cliente / Grupo: <strong class="text-[#0b1120]">${escapeHtml(a.client_name)}</strong> ${a.client_phone ? `· WA: ${escapeHtml(a.client_phone)}` : ''}</p>
          </div>
          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <button type="button" onclick="sendAdvisoryWhatsApp(${a.id})" class="btn-interactive px-3 py-1.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold inline-flex items-center gap-1.5">
              <i class="fa-brands fa-whatsapp"></i>
              <span>Enviar Avance WA</span>
            </button>
            <button type="button" onclick="copyAdvisoryLink('${escapeHtml(a.access_token)}')" class="btn-interactive px-3 py-1.5 rounded-xl bg-[#eef3fb] hover:bg-[#dce6f4] border border-[#d2dce8] text-[#0b1120] text-xs font-bold">
              <i class="fa-solid fa-link mr-1"></i>Copiar Link
            </button>
            <button type="button" onclick="openAdvisoryModal(${a.id})" class="btn-interactive px-3 py-1.5 rounded-xl bg-[#0b1120] hover:bg-[#0062d6] text-white text-xs font-bold">
              Editar
            </button>
            <button type="button" onclick="deleteAdvisory(${a.id})" class="btn-interactive px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold" title="Eliminar">
              <i class="fa-solid fa-trash"></i>
            </button>
          </div>
        </div>

        <div class="w-full h-2 rounded-full bg-[#e2e8f0] overflow-hidden">
          <div class="h-full bg-[#0062d6]" style="width:${pct}%"></div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs pt-1">
          <div class="p-3 rounded-xl bg-[#f8fafd] border border-[#e2e8f0] space-y-1">
            <span class="font-mono-tech text-[10px] font-bold text-[#0062d6] block">MATERIAL ENTREGADO</span>
            <p class="text-[#334155] whitespace-pre-line">${escapeHtml(a.delivered_material || 'Sin registrar')}</p>
          </div>
          <div class="p-3 rounded-xl bg-[#f8fafd] border border-[#e2e8f0] space-y-1">
            <span class="font-mono-tech text-[10px] font-bold text-[#d97706] block">REQUERIMIENTO PEDIDO</span>
            <p class="text-[#334155] whitespace-pre-line">${escapeHtml(a.requirements || 'Sin registrar')}</p>
          </div>
          <div class="p-3 rounded-xl bg-[#f8fafd] border border-[#e2e8f0] space-y-1">
            <span class="font-mono-tech text-[10px] font-bold text-[#059669] block">MATERIAL LISTO PARA ENTREGAR</span>
            <p class="text-[#334155] whitespace-pre-line">${escapeHtml(a.ready_material || 'En preparación')}</p>
          </div>
        </div>
      </article>
    `;
  }).join('');
}

function openAdvisoryModal(id = null) {
  const modal = document.getElementById('advisoryModal');
  if (!modal) return;
  const adv = id ? advisoriesListCache.find(x => Number(x.id) === Number(id)) : null;
  document.getElementById('advModalTitle').textContent = adv ? 'Editar Asesoría Académica' : 'Nueva Asesoría Académica';
  document.getElementById('advIdInput').value = adv ? adv.id : '';
  document.getElementById('advClientInput').value = adv ? adv.client_name : '';
  document.getElementById('advPhoneInput').value = adv ? (adv.client_phone || '') : '';
  document.getElementById('advTopicInput').value = adv ? adv.topic : '';
  document.getElementById('advStatusInput').value = adv ? adv.status : 'En progreso';
  document.getElementById('advProgressInput').value = adv ? Number(adv.progress_pct || 0) : 25;
  document.getElementById('advDueInput').value = adv ? (adv.due_date || '') : '';
  document.getElementById('advDeliveredInput').value = adv ? (adv.delivered_material || '') : '';
  document.getElementById('advReqInput').value = adv ? (adv.requirements || '') : '';
  document.getElementById('advReadyInput').value = adv ? (adv.ready_material || '') : '';
  modal.classList.remove('hidden');
}

function closeAdvisoryModal() {
  const modal = document.getElementById('advisoryModal');
  if (modal) modal.classList.add('hidden');
}

async function saveAdvisory(e) {
  e.preventDefault();
  const id = document.getElementById('advIdInput').value;
  const payload = {
    client_name: document.getElementById('advClientInput').value.trim(),
    client_phone: document.getElementById('advPhoneInput').value.trim(),
    topic: document.getElementById('advTopicInput').value.trim(),
    status: document.getElementById('advStatusInput').value,
    progress_pct: Number(document.getElementById('advProgressInput').value || 0),
    due_date: document.getElementById('advDueInput').value.trim(),
    delivered_material: document.getElementById('advDeliveredInput').value.trim(),
    requirements: document.getElementById('advReqInput').value.trim(),
    ready_material: document.getElementById('advReadyInput').value.trim()
  };
  try {
    const res = await fetch(id ? `/intranet/api/advisories/${id}` : '/intranet/api/advisories', {
      method: id ? 'PUT' : 'POST',
      headers: authHeaders(),
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'No se pudo guardar');
    }
    closeAdvisoryModal();
    await loadAdvisories();
    showToast(id ? 'Asesoría actualizada' : 'Asesoría creada con enlace de avance', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function deleteAdvisory(id) {
  try {
    const res = await fetch(`/intranet/api/advisories/${id}`, { method: 'DELETE', headers: authHeaders() });
    if (!res.ok) throw new Error('No se pudo eliminar');
    await loadAdvisories();
    showToast('Asesoría eliminada', 'info');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function copyAdvisoryLink(token) {
  const url = `${window.location.origin}/intranet/avance/${token}`;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(() => showToast('Enlace de avance copiado al portapapeles', 'success'));
  } else {
    showToast(url, 'info');
  }
}

function sendAdvisoryWhatsApp(id) {
  const adv = advisoriesListCache.find(x => Number(x.id) === Number(id));
  if (!adv) return;
  const url = `${window.location.origin}/intranet/avance/${adv.access_token}`;
  const rawPhone = String(adv.client_phone || '').replace(/\D/g, '');
  const phone = rawPhone.length === 9 ? `51${rawPhone}` : rawPhone;
  const msg = [
    `Hola *${adv.client_name}*, te comparto el enlace en vivo con el avance de tu asesoría en *AUREA · DC CORP*:`,
    ``,
    `📌 *Tema:* ${adv.topic}`,
    `📊 *Estado:* ${adv.status} (${adv.progress_pct}%)`,
    `🔗 *Ver avance y material listo:* ${url}`
  ].join('\n');
  const waUrl = phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
    : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  window.open(waUrl, '_blank', 'noopener,noreferrer');
}
