/* ==========================================================================
   Módulo Admin: Asesorías Académicas (Subida de archivos, Avance % y Enlace WA)
   ========================================================================== */
let advisoriesListCache = [];
let pendingDeliveredFiles = [];
let pendingReadyFiles = [];
let editingAdvisoryId = null;

function formatBytesShort(bytes) {
  const b = Number(bytes || 0);
  if (b >= 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)} MB`;
  if (b >= 1024) return `${Math.round(b / 1024)} KB`;
  return `${b} B`;
}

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
    'Culminado': 'bg-emerald-100 text-emerald-800',
    'Entregado': 'bg-emerald-100 text-emerald-800'
  };

  listEl.innerHTML = rows.map(a => {
    const pct = Math.max(0, Math.min(100, Number(a.progress_pct || 0)));
    const bCls = badgeMap[a.status] || 'bg-sky-100 text-sky-800';
    const delFiles = Array.isArray(a.delivered_files) ? a.delivered_files : [];
    const rdyFiles = Array.isArray(a.ready_files) ? a.ready_files : [];
    const unlocked = Boolean(a.files_unlocked);
    const publicUrl = `/intranet/avance/${encodeURIComponent(a.access_token)}`;

    return `
      <article class="glass-bento rounded-2xl p-5 border border-[#d2dce8] space-y-4">
        <div class="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
          <div class="space-y-1 min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ${bCls}">${escapeHtml(a.status)}</span>
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ${unlocked ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
                ${unlocked ? '🔓 Entregables liberados' : '🔒 Bloqueado por saldo'}
              </span>
              <span class="font-mono-tech text-[11px] font-bold text-[#0062d6] tabular-nums">${pct}% avance</span>
              ${a.due_date ? `<span class="text-[11px] text-[#475569]">· Entrega: <strong>${escapeHtml(a.due_date)}</strong></span>` : ''}
            </div>
            <h3 class="font-display text-base sm:text-lg font-extrabold text-[#0b1120]">${escapeHtml(a.topic)}</h3>
            <p class="text-xs text-[#475569]">Cliente / Grupo: <strong class="text-[#0b1120]">${escapeHtml(a.client_name)}</strong> ${a.client_phone ? `· WA: ${escapeHtml(a.client_phone)}` : ''}</p>
          </div>
          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <button type="button" onclick="toggleAdvisoryUnlock(${a.id}, ${unlocked ? 0 : 1})" class="btn-interactive px-3 py-1.5 rounded-xl ${unlocked ? 'bg-amber-100 hover:bg-amber-200 text-amber-900' : 'bg-[#059669] hover:bg-[#047857] text-white'} text-xs font-bold inline-flex items-center gap-1.5">
              <i class="fa-solid ${unlocked ? 'fa-lock' : 'fa-lock-open'}"></i><span>${unlocked ? 'Bloquear' : 'Liberar archivos'}</span>
            </button>
            ${a.project_url ? `<a href="${escapeHtml(a.project_url)}" target="_blank" rel="noopener noreferrer" class="btn-interactive px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5"><i class="fa-solid fa-globe"></i><span>Proyecto</span></a>` : ''}
            <a href="${publicUrl}" target="_blank" rel="noopener noreferrer" class="btn-interactive px-3 py-1.5 rounded-xl bg-[#eef3fb] hover:bg-[#dce6f4] border border-[#d2dce8] text-[#0b1120] text-xs font-bold inline-flex items-center gap-1.5">
              <i class="fa-solid fa-eye"></i><span>Ver enlace</span>
            </a>
            <button type="button" onclick="sendAdvisoryWhatsApp(${a.id})" class="btn-interactive px-3 py-1.5 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold inline-flex items-center gap-1.5">
              <i class="fa-brands fa-whatsapp"></i><span>Enviar WA</span>
            </button>
            <button type="button" onclick="copyAdvisoryLink('${escapeHtml(a.access_token)}')" class="btn-interactive px-3 py-1.5 rounded-xl bg-[#eef3fb] hover:bg-[#dce6f4] border border-[#d2dce8] text-[#0b1120] text-xs font-bold">
              <i class="fa-solid fa-link mr-1"></i>Copiar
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
          <div class="h-full ${pct >= 100 ? 'bg-[#059669]' : 'bg-[#0062d6]'}" style="width:${pct}%"></div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs pt-1">
          <div class="p-3 rounded-xl bg-[#f8fafd] border border-[#e2e8f0] space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <span class="font-mono-tech text-[10px] font-bold text-[#0062d6]">MATERIAL ENTREGADO</span>
              <span class="font-mono-tech text-[10px] text-[#475569]">${delFiles.length} archivo(s)</span>
            </div>
            <p class="text-[#334155] whitespace-pre-line">${escapeHtml(a.delivered_material || 'Sin notas')}</p>
            ${delFiles.length ? `<div class="flex flex-wrap gap-1 pt-1">${delFiles.map(f => `<span class="px-2 py-0.5 rounded-md bg-white border border-[#d2dce8] text-[10px] font-semibold text-[#0b1120] truncate max-w-[180px]"><i class="fa-solid fa-file mr-1 text-[#0062d6]"></i>${escapeHtml(f.original_name)}</span>`).join('')}</div>` : ''}
          </div>
          <div class="p-3 rounded-xl bg-[#f8fafd] border border-[#e2e8f0] space-y-1.5">
            <span class="font-mono-tech text-[10px] font-bold text-[#d97706] block">REQUERIMIENTO PEDIDO</span>
            <p class="text-[#334155] whitespace-pre-line">${escapeHtml(a.requirements || 'Sin registrar')}</p>
          </div>
          <div class="p-3 rounded-xl bg-[#f8fafd] border border-[#e2e8f0] space-y-1.5">
            <div class="flex items-center justify-between gap-2">
              <span class="font-mono-tech text-[10px] font-bold text-[#059669]">MATERIAL LISTO</span>
              <span class="font-mono-tech text-[10px] text-[#475569]">${rdyFiles.length} archivo(s)</span>
            </div>
            <p class="text-[#334155] whitespace-pre-line">${escapeHtml(a.ready_material || 'En preparación')}</p>
            ${rdyFiles.length ? `<div class="flex flex-wrap gap-1 pt-1">${rdyFiles.map(f => `<span class="px-2 py-0.5 rounded-md bg-white border border-[#d2dce8] text-[10px] font-semibold text-[#0b1120] truncate max-w-[180px]"><i class="fa-solid fa-circle-check mr-1 text-[#059669]"></i>${escapeHtml(f.original_name)}</span>`).join('')}</div>` : ''}
          </div>
        </div>
      </article>
    `;
  }).join('');
}

function renderModalFileLists() {
  const adv = editingAdvisoryId ? advisoriesListCache.find(x => Number(x.id) === Number(editingAdvisoryId)) : null;

  const renderBucket = (containerId, savedFiles, pendingFiles, category) => {
    const el = document.getElementById(containerId);
    if (!el) return;
    const savedHtml = (savedFiles || []).map(f => `
      <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-[#d2dce8] text-[11px]">
        <span class="truncate font-semibold text-[#0b1120]"><i class="fa-solid fa-check text-[#059669] mr-1.5"></i>${escapeHtml(f.original_name)} <span class="text-[#64748b] font-normal">(${formatBytesShort(f.file_size)})</span></span>
        <button type="button" onclick="deleteSavedAdvisoryFile(${adv.id}, ${f.id})" class="text-rose-600 hover:text-rose-800 font-bold px-1.5">✕</button>
      </div>
    `).join('');

    const pendingHtml = (pendingFiles || []).map((f, idx) => `
      <div class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#e0f2fe] border border-[#bae6fd] text-[11px]">
        <span class="truncate font-semibold text-[#0369a1]"><i class="fa-solid fa-clock mr-1.5"></i>${escapeHtml(f.name)} (${formatBytesShort(f.size)}) · por subir</span>
        <button type="button" onclick="removePendingAdvisoryFile('${category}', ${idx})" class="text-rose-700 font-bold px-1.5">✕</button>
      </div>
    `).join('');

    el.innerHTML = savedHtml + pendingHtml;
  };

  renderBucket('advDeliveredFilesList', adv ? adv.delivered_files : [], pendingDeliveredFiles, 'delivered');
  renderBucket('advReadyFilesList', adv ? adv.ready_files : [], pendingReadyFiles, 'ready');
}

function handleAdvisoryFilePick(category, inputEl) {
  const files = Array.from(inputEl.files || []);
  if (category === 'ready') pendingReadyFiles.push(...files);
  else pendingDeliveredFiles.push(...files);
  inputEl.value = '';
  renderModalFileLists();
}

function removePendingAdvisoryFile(category, idx) {
  if (category === 'ready') pendingReadyFiles.splice(idx, 1);
  else pendingDeliveredFiles.splice(idx, 1);
  renderModalFileLists();
}

async function deleteSavedAdvisoryFile(advId, fileId) {
  try {
    const res = await fetch(`/intranet/api/advisories/${advId}/files/${fileId}`, {
      method: 'DELETE',
      headers: authHeaders()
    });
    if (!res.ok) throw new Error('No se pudo eliminar el archivo');
    const adv = advisoriesListCache.find(x => Number(x.id) === Number(advId));
    if (adv) {
      adv.delivered_files = (adv.delivered_files || []).filter(f => Number(f.id) !== Number(fileId));
      adv.ready_files = (adv.ready_files || []).filter(f => Number(f.id) !== Number(fileId));
    }
    renderModalFileLists();
    renderAdvisories();
    showToast('Archivo eliminado', 'info');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function openAdvisoryModal(id = null) {
  const modal = document.getElementById('advisoryModal');
  if (!modal) return;
  editingAdvisoryId = id;
  pendingDeliveredFiles = [];
  pendingReadyFiles = [];
  const adv = id ? advisoriesListCache.find(x => Number(x.id) === Number(id)) : null;

  document.getElementById('advModalTitle').textContent = adv ? 'Editar Asesoría Académica' : 'Nueva Asesoría Académica';
  document.getElementById('advIdInput').value = adv ? adv.id : '';
  document.getElementById('advClientInput').value = adv ? adv.client_name : '';
  document.getElementById('advPhoneInput').value = adv ? (adv.client_phone || '') : '';
  document.getElementById('advTopicInput').value = adv ? adv.topic : '';
  document.getElementById('advStatusInput').value = adv ? adv.status : 'En progreso';
  document.getElementById('advProgressInput').value = adv ? Number(adv.progress_pct || 0) : 25;
  document.getElementById('advDueInput').value = adv ? (adv.due_date || '') : '';
  const urlEl = document.getElementById('advProjectUrlInput');
  if (urlEl) urlEl.value = adv ? (adv.project_url || '') : '';
  const unlEl = document.getElementById('advUnlockedInput');
  if (unlEl) unlEl.value = adv && adv.files_unlocked ? '1' : '0';
  const balEl = document.getElementById('advBalanceNoteInput');
  if (balEl) balEl.value = adv ? (adv.balance_note || '') : '';
  document.getElementById('advDeliveredInput').value = adv ? (adv.delivered_material || '') : '';
  document.getElementById('advReqInput').value = adv ? (adv.requirements || '') : '';
  document.getElementById('advReadyInput').value = adv ? (adv.ready_material || '') : '';

  const pWrap = document.getElementById('advUploadProgressWrap');
  if (pWrap) pWrap.classList.add('hidden');
  renderModalFileLists();
  modal.classList.remove('hidden');
}

function closeAdvisoryModal() {
  const modal = document.getElementById('advisoryModal');
  if (modal) modal.classList.add('hidden');
}

async function uploadAdvisoryFilesXhr(advId, category, files) {
  if (!files || !files.length) return [];
  const pWrap = document.getElementById('advUploadProgressWrap');
  const pBar = document.getElementById('advUploadBar');
  const pPct = document.getElementById('advUploadPercent');
  if (pWrap) pWrap.classList.remove('hidden');

  const totalBytes = files.reduce((acc, f) => acc + Math.max(1, Number(f.size || 0)), 0);
  let uploadedBeforeBatch = 0;
  const results = [];
  const BATCH_SIZE = 3;

  for (let i = 0; i < files.length; i += BATCH_SIZE) {
    const batch = files.slice(i, i + BATCH_SIZE);
    const batchBytes = batch.reduce((acc, f) => acc + Math.max(1, Number(f.size || 0)), 0);

    const batchRes = await new Promise((resolve, reject) => {
      const fd = new FormData();
      fd.append('category', category);
      batch.forEach(f => fd.append('files', f));

      const xhr = new XMLHttpRequest();
      xhr.open('POST', `/intranet/api/advisories/${advId}/files`);
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);

      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && pBar && pPct) {
          const overall = Math.min(100, Math.round(((uploadedBeforeBatch + Math.min(batchBytes, ev.loaded)) / totalBytes) * 100));
          pBar.style.width = `${overall}%`;
          pPct.textContent = `${overall}%`;
        }
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(JSON.parse(xhr.responseText || '[]'));
        } else {
          let errMsg = `Error ${xhr.status} subiendo archivos`;
          try {
            const parsed = JSON.parse(xhr.responseText || '{}');
            if (parsed.error) errMsg = parsed.error;
          } catch {}
          reject(new Error(errMsg));
        }
      };
      xhr.onerror = () => reject(new Error('Error de red al subir archivos'));
      xhr.send(fd);
    });

    uploadedBeforeBatch += batchBytes;
    results.push(...batchRes);
  }
  return results;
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
    project_url: document.getElementById('advProjectUrlInput')?.value.trim() || '',
    files_unlocked: document.getElementById('advUnlockedInput')?.value === '1' ? 1 : 0,
    balance_note: document.getElementById('advBalanceNoteInput')?.value.trim() || '',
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
    const saved = await res.json();
    if (pendingDeliveredFiles.length) {
      await uploadAdvisoryFilesXhr(saved.id, 'delivered', pendingDeliveredFiles);
    }
    if (pendingReadyFiles.length) {
      await uploadAdvisoryFilesXhr(saved.id, 'ready', pendingReadyFiles);
    }
    closeAdvisoryModal();
    await loadAdvisories();
    showToast(id ? 'Asesoría y archivos actualizados' : 'Asesoría creada con enlace de avance', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function toggleAdvisoryUnlock(id, nextState) {
  try {
    const res = await fetch(`/intranet/api/advisories/${id}/unlock`, {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ files_unlocked: Boolean(nextState) })
    });
    if (!res.ok) throw new Error('No se pudo cambiar el acceso');
    await loadAdvisories();
    showToast(nextState ? 'Entregables liberados para el cliente' : 'Entregables bloqueados nuevamente', nextState ? 'success' : 'info');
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

function copyAdvisoryLink(tokenStr) {
  const url = `${window.location.origin}/intranet/avance/${tokenStr}`;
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
    `Hola *${adv.client_name}*, te comparto el enlace en vivo con el avance de tu proyecto en *AUREA · DC CORP*:`,
    ``,
    `📌 *Tema:* ${adv.topic}`,
    `📊 *Estado:* ${adv.status} (${adv.progress_pct}%)`,
    `🔗 *Ver avance y entregables:* ${url}`
  ].join('\n');
  const waUrl = phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
    : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  window.open(waUrl, '_blank', 'noopener,noreferrer');
}
