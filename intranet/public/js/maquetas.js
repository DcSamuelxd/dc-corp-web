const studioToken = localStorage.getItem('dc_token');
const studioRole = localStorage.getItem('dc_role');

if (!studioToken) {
  window.location.replace('/intranet');
} else if (studioRole !== 'admin') {
  window.location.replace('/intranet/panel');
}

const studioState = {
  whatsappNumber: '51992507489',
  projects: [],
  statusFilter: 'Todos',
  activeTab: 'projects',
  editorCode: '',
  editorSlug: '',
  editorFiles: [],
  currentFile: '',
  dirty: false,
  autoSlugLocked: false
};

function logoutStudio() {
  localStorage.clear();
  window.location.href = '/intranet';
}

function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showStudioToast(msg) {
  const el = document.getElementById('studioToast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showStudioToast._t);
  showStudioToast._t = setTimeout(() => el.classList.add('hidden'), 2800);
}

async function studioApi(url, opts = {}) {
  const headers = { ...(opts.headers || {}), Authorization: `Bearer ${studioToken}` };
  const isForm = typeof FormData !== 'undefined' && opts.body instanceof FormData;
  if (opts.body && !isForm && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(url, { ...opts, headers });
  if (res.status === 401 || res.status === 403) {
    logoutStudio();
    throw new Error('Sesión expirada');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
  return data;
}

function switchStudioTab(tab) {
  studioState.activeTab = tab;
  ['projects', 'builder', 'editor', 'feedback'].forEach(t => {
    document.getElementById(`tab-${t}`)?.classList.toggle('hidden', t !== tab);
    const deskBtn = document.getElementById(`navBtn-${t}`);
    if (deskBtn) {
      deskBtn.className = t === tab
        ? 'studio-nav-btn w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-left transition bg-purple-500/25 text-white border border-purple-400/35'
        : 'studio-nav-btn w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-left transition text-slate-300 hover:bg-white/10';
    }
    const mobBtn = document.getElementById(`mNavBtn-${t}`);
    if (mobBtn) {
      mobBtn.className = t === tab
        ? 'py-1.5 rounded-xl text-purple-300 flex flex-col items-center gap-0.5'
        : 'py-1.5 rounded-xl text-slate-400 flex flex-col items-center gap-0.5';
    }
  });

  if (tab === 'editor') {
    populateEditorProjectSelect();
  } else if (tab === 'feedback') {
    renderFeedbackTimeline();
  }
}

function slugifyText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 45);
}

function generateSmartClientCode() {
  const name = document.getElementById('spClientName')?.value || '';
  const cleanWord = slugifyText(name).split('-').filter(Boolean)[0] || 'WEB';
  const prefix = cleanWord.toUpperCase().slice(0, 6);
  const rand = Math.floor(10 + Math.random() * 90);
  document.getElementById('spCode').value = `DC-${prefix}${rand}`;
}

function onClientNameAutoSlug() {
  if (studioState.autoSlugLocked) return;
  const name = document.getElementById('spClientName')?.value || '';
  const slug = slugifyText(name);
  const folderInp = document.getElementById('spFolderSlug');
  if (folderInp) folderInp.value = slug;
  const codeInp = document.getElementById('spCode');
  if (codeInp && !codeInp.dataset.touched) {
    const first = (slug.split('-')[0] || 'CLIENTE').toUpperCase().slice(0, 7);
    codeInp.value = first ? `${first}-26` : '';
  }
}

function openCreateTabFresh() {
  studioState.autoSlugLocked = false;
  const form = document.getElementById('studioProjectForm');
  if (form) form.reset();
  document.getElementById('spOriginalCode').value = '';
  const codeInp = document.getElementById('spCode');
  if (codeInp) delete codeInp.dataset.touched;
  document.getElementById('spVersion').value = 'Borrador v1.0';
  document.getElementById('spStatus').value = 'En revisión';
  document.getElementById('spTemplateSection')?.classList.remove('hidden');
  document.getElementById('builderModeBadge').textContent = 'Nuevo Proyecto Web';
  document.getElementById('builderHeading').textContent = 'Crear Código y Maqueta de Cliente';
  document.getElementById('navBuilderLabel').textContent = 'Nueva Maqueta';
  document.getElementById('spSubmitBtn').innerHTML = '<i class="fa-solid fa-check"></i><span>Crear Maqueta y Abrir Editor</span>';
  switchStudioTab('builder');
}

function openEditProjectForm(code) {
  const p = studioState.projects.find(x => x.code === code);
  if (!p) return;
  studioState.autoSlugLocked = true;
  document.getElementById('spOriginalCode').value = p.code;
  document.getElementById('spClientName').value = p.clientName || '';
  document.getElementById('spCode').value = p.code || '';
  document.getElementById('spClientPhone').value = p.clientPhone || '';
  document.getElementById('spProjectTitle').value = p.projectTitle || '';
  document.getElementById('spFolderSlug').value = p.slug || slugifyText(p.code);
  document.getElementById('spCategory').value = p.category || 'Corporativo';
  document.getElementById('spStatus').value = p.status || 'En revisión';
  document.getElementById('spVersion').value = p.version || 'Borrador v1.0';
  document.getElementById('spPriceQuote').value = p.priceQuote || '';
  document.getElementById('spAdvancePaid').value = p.advancePaid || '';
  document.getElementById('spProductionUrl').value = p.productionUrl || '';
  document.getElementById('spNotes').value = p.notes || '';
  document.getElementById('spTemplateSection')?.classList.add('hidden');
  document.getElementById('builderModeBadge').textContent = `Editando ${p.code}`;
  document.getElementById('builderHeading').textContent = `Configuración de ${p.clientName}`;
  document.getElementById('spSubmitBtn').innerHTML = '<i class="fa-solid fa-floppy-disk"></i><span>Guardar Cambios</span>';
  switchStudioTab('builder');
}

async function loadStudioCatalog() {
  try {
    const data = await studioApi('/intranet/api/admin/web-projects');
    studioState.whatsappNumber = data.whatsappNumber || '51992507489';
    studioState.projects = Array.isArray(data.projects) ? data.projects : [];
    updateKpisAndBadges();
    renderProjectsGrid();
    if (studioState.activeTab === 'editor') populateEditorProjectSelect();
    if (studioState.activeTab === 'feedback') renderFeedbackTimeline();
  } catch (err) {
    showStudioToast(err.message);
  }
}

function updateKpisAndBadges() {
  const list = studioState.projects;
  const inReview = list.filter(p => {
    const s = String(p.status || '').toLowerCase();
    return s.includes('revis') || s.includes('cambio');
  }).length;
  const approved = list.filter(p => {
    const s = String(p.status || '').toLowerCase();
    return s.includes('aprob') || s.includes('migr');
  }).length;
  const totalQuote = list.reduce((sum, p) => sum + (Number(p.priceQuote) || 0), 0);
  const totalAdv = list.reduce((sum, p) => sum + (Number(p.advancePaid) || 0), 0);

  let totalFeedback = 0;
  list.forEach(p => { totalFeedback += (p.feedbackHistory || []).length; });

  document.getElementById('kpiTotalProjects').textContent = String(list.length);
  document.getElementById('kpiInReview').textContent = String(inReview);
  document.getElementById('kpiApproved').textContent = String(approved);
  document.getElementById('kpiRevenue').textContent = `S/ ${totalQuote.toFixed(0)}`;
  document.getElementById('kpiAdvanceSub').textContent = `Adelantos: S/ ${totalAdv.toFixed(0)}`;
  document.getElementById('sideCountProjects').textContent = String(list.length);

  const fbBadge = document.getElementById('sideCountFeedback');
  if (fbBadge) {
    fbBadge.textContent = String(totalFeedback);
    fbBadge.classList.toggle('hidden', totalFeedback === 0);
  }
}

function setProjectStatusFilter(st) {
  studioState.statusFilter = st;
  document.querySelectorAll('.st-filter-pill').forEach(btn => {
    const active = btn.dataset.st === st;
    btn.className = active
      ? 'st-filter-pill px-3 py-1.5 rounded-full bg-slate-900 text-white text-xs font-bold transition'
      : 'st-filter-pill px-3 py-1.5 rounded-full bg-white/80 hover:bg-white text-slate-700 text-xs font-semibold transition';
  });
  renderProjectsGrid();
}

function statusBadgeStyle(status) {
  const s = String(status || '').toLowerCase();
  if (s.includes('migr')) return 'bg-emerald-100 text-emerald-800 border-emerald-300';
  if (s.includes('aprob')) return 'bg-sky-100 text-sky-800 border-sky-300';
  if (s.includes('cambio')) return 'bg-rose-100 text-rose-800 border-rose-300';
  return 'bg-amber-100 text-amber-800 border-amber-300';
}

function copyStudioText(txt, label = 'Copiado al portapapeles') {
  navigator.clipboard.writeText(txt).then(() => showStudioToast(label));
}

async function sendProjectLinkWhatsApp(code) {
  const p = studioState.projects.find(x => x.code === code);
  if (!p) return;
  const directUrl = `${window.location.origin}/proyectos/?code=${encodeURIComponent(p.code)}`;
  const message =
    `Hola *${p.clientName}*, ya está lista la maqueta borrador de tu página web (*${p.projectTitle || 'Sitio Web'}* — ${p.version || 'v1.0'}).\n\n` +
    `🔗 *Enlace directo:* ${directUrl}\n` +
    `🔑 *Código de cliente:* ${p.code}\n\n` +
    `Puedes revisarla tanto en computadora como en celular y aprobarla o indicarme ajustes desde esa misma pantalla.`;

  const phone = String(p.clientPhone || '').trim();
  if (phone) {
    try {
      await studioApi('/intranet/api/whatsapp/send', {
        method: 'POST',
        body: JSON.stringify({ phone, message, category: 'ti' })
      });
      showStudioToast(`Enlace y código enviados por WhatsApp a ${p.clientName}`);
      return;
    } catch {}
  }

  const digits = phone.replace(/\D/g, '');
  const waTarget = digits.length === 9 && digits.startsWith('9') ? `51${digits}` : digits;
  window.open(`https://wa.me/${waTarget}?text=${encodeURIComponent(message)}`, '_blank');
}

async function deleteStudioProject(code) {
  const p = studioState.projects.find(x => x.code === code);
  if (!p) return;
  if (!confirm(`¿Eliminar el proyecto "${p.clientName}" (${p.code}) de la lista?`)) return;
  const delFiles = confirm('¿Deseas borrar también su carpeta de archivos en /proyectos/? (Cancelar = conservar archivos en disco)');
  try {
    await studioApi(`/intranet/api/admin/web-projects/${encodeURIComponent(code)}?delete_files=${delFiles ? '1' : '0'}`, {
      method: 'DELETE'
    });
    showStudioToast('Maqueta eliminada');
    await loadStudioCatalog();
  } catch (err) {
    showStudioToast(err.message);
  }
}

function renderProjectsGrid() {
  const grid = document.getElementById('projectsCardsGrid');
  if (!grid) return;
  const q = (document.getElementById('projectSearchInput')?.value || '').trim().toLowerCase();

  const filtered = studioState.projects.filter(p => {
    if (studioState.statusFilter !== 'Todos' && p.status !== studioState.statusFilter) return false;
    if (q) {
      const hay = `${p.code} ${p.clientName} ${p.projectTitle} ${p.category || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!filtered.length) {
    grid.innerHTML = `
      <div class="col-span-full ti-liquid-card rounded-3xl p-10 text-center space-y-3">
        <div class="w-12 h-12 mx-auto rounded-2xl bg-purple-100 text-purple-700 flex items-center justify-center text-xl">
          <i class="fa-solid fa-laptop-code"></i>
        </div>
        <p class="text-sm font-bold text-slate-800">No hay maquetas en este filtro</p>
        <button type="button" onclick="openCreateTabFresh()" class="px-5 py-2 rounded-full bg-purple-600 text-white text-xs font-bold">
          + Crear primera maqueta
        </button>
      </div>
    `;
    return;
  }

  const origin = window.location.origin;
  grid.innerHTML = filtered.map(p => {
    const directUrl = `${origin}/proyectos/?code=${encodeURIComponent(p.code)}`;
    const lastFb = (p.feedbackHistory && p.feedbackHistory[0]) || null;
    const safeCode = escHtml(p.code);
    const jsCode = p.code.replace(/'/g, "\\'");

    return `
      <article class="ti-liquid-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4">
        <div class="space-y-3">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div class="flex flex-wrap items-center gap-1.5">
              <button type="button" onclick="copyStudioText('${jsCode}', 'Código ${jsCode} copiado')"
                title="Clic para copiar código"
                class="px-3 py-1 rounded-xl bg-gradient-to-r from-fuchsia-600 to-purple-600 text-white font-mono text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm hover:brightness-110 transition">
                <i class="fa-solid fa-key text-[10px]"></i>
                <span>${safeCode}</span>
                <i class="fa-regular fa-copy text-[10px] opacity-80"></i>
              </button>
              <span class="px-2.5 py-1 rounded-full border text-[10px] font-extrabold ${statusBadgeStyle(p.status)}">${escHtml(p.status || 'En revisión')}</span>
              <span class="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">${escHtml(p.version || 'v1.0')}</span>
            </div>

            <div class="flex items-center gap-1">
              <button type="button" onclick="openEditProjectForm('${jsCode}')" title="Editar datos y estado"
                class="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs flex items-center justify-center transition">
                <i class="fa-solid fa-pen-to-square"></i>
              </button>
              <button type="button" onclick="deleteStudioProject('${jsCode}')" title="Eliminar"
                class="w-8 h-8 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs flex items-center justify-center transition">
                <i class="fa-solid fa-trash"></i>
              </button>
            </div>
          </div>

          <div>
            <h3 class="text-lg font-extrabold text-slate-900 leading-snug">${escHtml(p.clientName)}</h3>
            <p class="text-xs text-slate-600 font-medium">${escHtml(p.projectTitle || 'Sitio Web')} • <span class="text-purple-700 font-semibold">${escHtml(p.category || 'Corporativo')}</span></p>
          </div>

          <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
            <span><i class="fa-regular fa-folder mr-1 text-purple-600"></i><code class="font-mono">/proyectos/${escHtml(p.slug || '')}/</code> (${p.filesCount || 0} arch.)</span>
            ${p.priceQuote ? `<span><i class="fa-solid fa-coins mr-1 text-amber-600"></i>Cotizado: <strong>S/ ${Number(p.priceQuote).toFixed(0)}</strong> (Adelanto: S/ ${Number(p.advancePaid || 0).toFixed(0)})</span>` : ''}
            ${p.clientPhone ? `<span><i class="fa-brands fa-whatsapp mr-1 text-emerald-600"></i>${escHtml(p.clientPhone)}</span>` : ''}
          </div>

          ${p.productionUrl ? `
            <div class="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between gap-2">
              <span class="truncate"><i class="fa-solid fa-globe mr-1.5 text-emerald-600"></i>Dominio oficial: <strong>${escHtml(p.productionUrl)}</strong></span>
              <a href="${escHtml(p.productionUrl)}" target="_blank" class="font-extrabold text-emerald-700 hover:underline shrink-0">Abrir ↗</a>
            </div>
          ` : ''}

          ${lastFb ? `
            <div class="px-3 py-2 rounded-xl ${lastFb.type === 'aprobacion' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-950'} border text-[11px]">
              <span class="font-extrabold">${lastFb.type === 'aprobacion' ? '✅ Última respuesta (Aprobado):' : '💬 Último cambio pedido:'}</span>
              <span class="ml-1">${escHtml(lastFb.comment)}</span>
            </div>
          ` : ''}
        </div>

        <div class="pt-3 border-t border-slate-200/80 flex flex-wrap items-center gap-2">
          <button type="button" onclick="openProjectInCodeEditor('${jsCode}')"
            class="px-3.5 py-2 rounded-full bg-slate-900 hover:bg-black text-white text-[11px] font-bold inline-flex items-center gap-1.5 transition">
            <i class="fa-solid fa-code text-purple-300"></i> Editar Web
          </button>
          <button type="button" onclick="openDevicePreviewModal('${jsCode}')"
            class="px-3.5 py-2 rounded-full bg-purple-100 hover:bg-purple-200 text-purple-900 text-[11px] font-bold inline-flex items-center gap-1.5 transition">
            <i class="fa-solid fa-eye"></i> Vista Previa
          </button>
          <button type="button" onclick="copyStudioText('${directUrl.replace(/'/g, "\\'")}', 'Enlace del cliente copiado')"
            class="px-3 py-2 rounded-full bg-sky-100 hover:bg-sky-200 text-sky-900 text-[11px] font-bold inline-flex items-center gap-1.5 transition">
            <i class="fa-solid fa-link"></i> Copiar Link
          </button>
          <button type="button" onclick="sendProjectLinkWhatsApp('${jsCode}')"
            class="px-3 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1.5 transition">
            <i class="fa-brands fa-whatsapp"></i> Enviar WA
          </button>
          <button type="button" onclick="downloadZipByCode('${jsCode}')" title="Descargar ZIP listo para subir al dominio propio"
            class="ml-auto px-3 py-2 rounded-full bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 transition">
            <i class="fa-solid fa-file-zipper text-amber-600"></i> ZIP
          </button>
        </div>
      </article>
    `;
  }).join('');
}

// ==================== FORMULARIO CREAR / EDITAR ====================
document.getElementById('spCode')?.addEventListener('input', function () {
  this.dataset.touched = '1';
});
document.getElementById('spFolderSlug')?.addEventListener('input', () => {
  studioState.autoSlugLocked = true;
});

document.getElementById('studioProjectForm')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const origCode = document.getElementById('spOriginalCode').value;
  const payload = {
    clientName: document.getElementById('spClientName').value.trim(),
    code: document.getElementById('spCode').value.trim().toUpperCase(),
    clientPhone: document.getElementById('spClientPhone').value.trim(),
    projectTitle: document.getElementById('spProjectTitle').value.trim(),
    folderSlug: document.getElementById('spFolderSlug').value.trim(),
    category: document.getElementById('spCategory').value,
    starterTemplate: document.getElementById('spStarterTemplate').value,
    status: document.getElementById('spStatus').value,
    version: document.getElementById('spVersion').value.trim(),
    priceQuote: document.getElementById('spPriceQuote').value,
    advancePaid: document.getElementById('spAdvancePaid').value,
    productionUrl: document.getElementById('spProductionUrl').value.trim(),
    notes: document.getElementById('spNotes').value.trim()
  };

  try {
    if (origCode) {
      await studioApi(`/intranet/api/admin/web-projects/${encodeURIComponent(origCode)}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      showStudioToast('Proyecto actualizado correctamente');
      await loadStudioCatalog();
      switchStudioTab('projects');
    } else {
      const created = await studioApi('/intranet/api/admin/web-projects', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      showStudioToast(`Maqueta ${created.project.code} creada`);
      await loadStudioCatalog();
      openProjectInCodeEditor(created.project.code);
    }
  } catch (err) {
    showStudioToast(err.message);
  }
});

// ==================== EDITOR DE CÓDIGO Y GESTOR DE ARCHIVOS ====================
function openProjectInCodeEditor(code) {
  studioState.editorCode = code;
  switchStudioTab('editor');
}

function populateEditorProjectSelect() {
  const sel = document.getElementById('editorProjectSelect');
  if (!sel) return;
  if (!studioState.projects.length) {
    sel.innerHTML = '<option value="">Crea primero una maqueta</option>';
    return;
  }
  if (!studioState.editorCode || !studioState.projects.some(p => p.code === studioState.editorCode)) {
    studioState.editorCode = studioState.projects[0].code;
  }
  sel.innerHTML = studioState.projects.map(p =>
    `<option value="${escHtml(p.code)}" ${p.code === studioState.editorCode ? 'selected' : ''}>[${escHtml(p.code)}] ${escHtml(p.clientName)}</option>`
  ).join('');
  loadEditorFilesForActive();
}

function onEditorProjectChange() {
  const sel = document.getElementById('editorProjectSelect');
  if (!sel) return;
  studioState.editorCode = sel.value;
  studioState.currentFile = '';
  loadEditorFilesForActive();
}

async function loadEditorFilesForActive() {
  if (!studioState.editorCode) return;
  const proj = studioState.projects.find(p => p.code === studioState.editorCode);
  try {
    const data = await studioApi(`/intranet/api/admin/web-projects/${encodeURIComponent(studioState.editorCode)}/files`);
    studioState.editorSlug = data.slug;
    studioState.editorFiles = data.files || [];

    document.getElementById('editorFolderLabel').textContent = `/proyectos/${data.slug}/`;
    const previewUrl = `/proyectos/${data.slug}/`;
    document.getElementById('editorPreviewUrlLabel').textContent = previewUrl;
    document.getElementById('editorOpenExternalLink').href = `/proyectos/?code=${encodeURIComponent(studioState.editorCode)}`;

    const badgesEl = document.getElementById('editorActiveBadges');
    if (badgesEl && proj) {
      badgesEl.innerHTML = `
        <span class="px-2.5 py-1 rounded-full border text-[10px] font-bold ${statusBadgeStyle(proj.status)}">${escHtml(proj.status)}</span>
        <button type="button" onclick="copyStudioText('${window.location.origin}/proyectos/?code=${encodeURIComponent(proj.code)}', 'Link copiado')"
          class="px-2.5 py-1 rounded-full bg-sky-100 text-sky-800 text-[10px] font-bold hover:bg-sky-200">
          <i class="fa-solid fa-link mr-1"></i>Copiar Link Cliente
        </button>
      `;
    }

    renderEditorFilesSidebar();
    reloadEditorIframe();

    const preferred = studioState.currentFile && studioState.editorFiles.some(f => f.name === studioState.currentFile)
      ? studioState.currentFile
      : (studioState.editorFiles.find(f => f.name === 'index.html')?.name || studioState.editorFiles.find(f => f.editable)?.name || '');

    if (preferred) {
      await openFileInTextarea(preferred);
    } else {
      document.getElementById('editorCurrentFileName').textContent = 'Sin archivo de texto';
      document.getElementById('codeTextarea').value = '';
    }
  } catch (err) {
    showStudioToast(err.message);
  }
}

function renderEditorFilesSidebar() {
  const listEl = document.getElementById('editorFilesList');
  if (!listEl) return;
  if (!studioState.editorFiles.length) {
    listEl.innerHTML = '<p class="text-xs text-slate-500 py-4 text-center">Carpeta vacía. Crea <code class="font-mono">index.html</code> o sube tus archivos.</p>';
    return;
  }

  listEl.innerHTML = studioState.editorFiles.map(f => {
    const isAct = f.name === studioState.currentFile;
    const kb = Math.max(1, Math.round((f.size || 0) / 1024));
    const jsName = f.name.replace(/'/g, "\\'");
    const icon = f.name.endsWith('.html') ? 'fa-file-code text-orange-500'
      : f.name.endsWith('.css') ? 'fa-css3-alt text-sky-500'
      : f.name.endsWith('.js') ? 'fa-square-js text-amber-500'
      : f.editable ? 'fa-file-lines text-slate-500' : 'fa-image text-emerald-500';

    return `
      <div class="flex items-center justify-between gap-1 px-2.5 py-2 rounded-xl text-xs transition ${isAct ? 'bg-slate-900 text-white font-bold' : 'hover:bg-white/80 text-slate-700'}">
        <button type="button" onclick="${f.editable ? `openFileInTextarea('${jsName}')` : `window.open('/proyectos/${studioState.editorSlug}/${encodeURI(f.name)}','_blank')`}"
          class="flex items-center gap-2 min-w-0 flex-1 text-left truncate">
          <i class="fa-solid ${icon} shrink-0"></i>
          <span class="truncate font-mono text-[11px]">${escHtml(f.name)}</span>
        </button>
        <div class="flex items-center gap-1.5 shrink-0">
          <span class="text-[9px] opacity-65">${kb}KB</span>
          <button type="button" onclick="deleteEditorFile('${jsName}')" class="text-rose-500 hover:text-rose-400 px-1" title="Borrar archivo">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

async function openFileInTextarea(fileName) {
  if (!studioState.editorCode) return;
  try {
    const data = await studioApi(`/intranet/api/admin/web-projects/${encodeURIComponent(studioState.editorCode)}/file-content?file=${encodeURIComponent(fileName)}`);
    studioState.currentFile = data.file;
    studioState.dirty = false;
    document.getElementById('editorDirtyBadge')?.classList.add('hidden');
    document.getElementById('editorCurrentFileName').textContent = data.file;
    document.getElementById('codeTextarea').value = data.content || '';
    renderEditorFilesSidebar();
  } catch (err) {
    showStudioToast(err.message);
  }
}

async function saveCurrentEditorFile() {
  if (!studioState.editorCode || !studioState.currentFile) return;
  const content = document.getElementById('codeTextarea').value;
  try {
    await studioApi(`/intranet/api/admin/web-projects/${encodeURIComponent(studioState.editorCode)}/file-content`, {
      method: 'PUT',
      body: JSON.stringify({ file: studioState.currentFile, content })
    });
    studioState.dirty = false;
    document.getElementById('editorDirtyBadge')?.classList.add('hidden');
    showStudioToast(`Guardado: ${studioState.currentFile}`);
    reloadEditorIframe();
  } catch (err) {
    showStudioToast(err.message);
  }
}

async function promptNewProjectFile() {
  if (!studioState.editorCode) return;
  const name = prompt('Nombre del nuevo archivo (ej: index.html, styles.css, app.js):', 'styles.css');
  if (!name || !name.trim()) return;
  const clean = name.trim();
  try {
    await studioApi(`/intranet/api/admin/web-projects/${encodeURIComponent(studioState.editorCode)}/file-content`, {
      method: 'PUT',
      body: JSON.stringify({ file: clean, content: '' })
    });
    studioState.currentFile = clean;
    await loadEditorFilesForActive();
    await loadStudioCatalog();
  } catch (err) {
    showStudioToast(err.message);
  }
}

async function uploadAssetsToActiveProject(inputEl) {
  if (!studioState.editorCode || !inputEl.files || !inputEl.files.length) return;
  const fd = new FormData();
  Array.from(inputEl.files).forEach(f => fd.append('files', f));
  inputEl.value = '';
  try {
    const res = await studioApi(`/intranet/api/admin/web-projects/${encodeURIComponent(studioState.editorCode)}/upload`, {
      method: 'POST',
      body: fd
    });
    showStudioToast(`${(res.saved || []).length} archivo(s) subido(s) a la maqueta`);
    await loadEditorFilesForActive();
    await loadStudioCatalog();
  } catch (err) {
    showStudioToast(err.message);
  }
}

async function deleteEditorFile(fileName) {
  if (!confirm(`¿Eliminar el archivo "${fileName}"?`)) return;
  try {
    await studioApi(`/intranet/api/admin/web-projects/${encodeURIComponent(studioState.editorCode)}/files?file=${encodeURIComponent(fileName)}`, {
      method: 'DELETE'
    });
    if (studioState.currentFile === fileName) studioState.currentFile = '';
    await loadEditorFilesForActive();
    await loadStudioCatalog();
  } catch (err) {
    showStudioToast(err.message);
  }
}

function reloadEditorIframe() {
  const iframe = document.getElementById('editorLiveIframe');
  if (!iframe || !studioState.editorSlug) return;
  iframe.src = `/proyectos/${studioState.editorSlug}/?t=${Date.now()}`;
}

function setEditorViewMode(mode) {
  const grid = document.getElementById('editorSplitGrid');
  const codeP = document.getElementById('editorCodePane');
  const prevP = document.getElementById('editorPreviewPane');
  ['split', 'code', 'preview'].forEach(m => {
    const b = document.getElementById(`edMode-${m}`);
    if (b) b.className = m === mode ? 'px-2.5 py-1 rounded-full bg-white text-slate-900 shadow-sm' : 'px-2.5 py-1 rounded-full text-slate-600';
  });
  if (mode === 'code') {
    grid.className = 'grid grid-cols-1 gap-3';
    codeP.classList.remove('hidden');
    prevP.classList.add('hidden');
  } else if (mode === 'preview') {
    grid.className = 'grid grid-cols-1 gap-3';
    codeP.classList.add('hidden');
    prevP.classList.remove('hidden');
  } else {
    grid.className = 'grid grid-cols-1 xl:grid-cols-2 gap-3';
    codeP.classList.remove('hidden');
    prevP.classList.remove('hidden');
  }
}

function downloadZipByCode(code) {
  fetch(`/intranet/api/admin/web-projects/${encodeURIComponent(code)}/export-zip`, {
    headers: { Authorization: `Bearer ${studioToken}` }
  })
    .then(r => {
      if (!r.ok) throw new Error('Error generando ZIP');
      return r.blob();
    })
    .then(blob => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${code.toLowerCase()}-migracion-dominio.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showStudioToast('ZIP descargado listo para migrar a dominio propio');
    })
    .catch(err => showStudioToast(err.message));
}

function downloadActiveProjectZip() {
  if (studioState.editorCode) downloadZipByCode(studioState.editorCode);
}

// ==================== MODAL VISTA PREVIA MULTI-DISPOSITIVO ====================
function openDevicePreviewModal(code) {
  const p = studioState.projects.find(x => x.code === code);
  if (!p) return;
  document.getElementById('dpModalCode').textContent = p.code;
  document.getElementById('dpModalTitle').textContent = `${p.clientName} — ${p.version || ''}`;
  const extBtn = document.getElementById('dpOpenExternalBtn');
  if (extBtn) extBtn.href = `/proyectos/?code=${encodeURIComponent(p.code)}`;
  setModalDeviceSize('100%');
  const iframe = document.getElementById('dpModalIframe');
  iframe.src = `/proyectos/${p.slug}/?t=${Date.now()}`;
  document.getElementById('waFloatingRoot')?.classList.add('hidden');
  document.getElementById('devicePreviewModal').classList.remove('hidden');
}

function setModalDeviceSize(widthCss) {
  const iframe = document.getElementById('dpModalIframe');
  if (iframe) iframe.style.width = widthCss;

  const activeCls = 'px-3 py-1 rounded-full bg-purple-600 text-white transition';
  const idleCls = 'px-3 py-1 rounded-full hover:bg-white/15 text-slate-200 transition';
  const btnDesktop = document.getElementById('dpBtnDesktop');
  const btnTablet = document.getElementById('dpBtnTablet');
  const btnMobile = document.getElementById('dpBtnMobile');
  if (btnDesktop) btnDesktop.className = widthCss === '100%' ? activeCls : idleCls;
  if (btnTablet) btnTablet.className = widthCss === '768px' ? activeCls : idleCls;
  if (btnMobile) btnMobile.className = widthCss === '390px' ? activeCls : idleCls;
}

function closeDevicePreviewModal() {
  const iframe = document.getElementById('dpModalIframe');
  if (iframe) iframe.src = 'about:blank';
  document.getElementById('devicePreviewModal')?.classList.add('hidden');
  document.getElementById('waFloatingRoot')?.classList.remove('hidden');
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const modal = document.getElementById('devicePreviewModal');
    if (modal && !modal.classList.contains('hidden')) {
      closeDevicePreviewModal();
    }
  }
});

document.getElementById('dpModalBackdrop')?.addEventListener('click', (e) => {
  if (e.target.id === 'dpModalBackdrop') {
    closeDevicePreviewModal();
  }
});

// ==================== TIMELINE DE FEEDBACK DE CLIENTES ====================
function renderFeedbackTimeline() {
  const container = document.getElementById('feedbackTimelineList');
  if (!container) return;
  const allItems = [];
  studioState.projects.forEach(p => {
    (p.feedbackHistory || []).forEach(fb => {
      allItems.push({ ...fb, code: p.code, clientName: p.clientName });
    });
  });
  allItems.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

  if (!allItems.length) {
    container.innerHTML = `
      <div class="ti-liquid-card rounded-3xl p-10 text-center text-xs text-slate-600">
        Aún no hay comentarios ni aprobaciones registradas desde el portal de clientes.
      </div>
    `;
    return;
  }

  container.innerHTML = allItems.map(item => {
    const isApp = item.type === 'aprobacion';
    const dt = item.createdAt ? new Date(item.createdAt).toLocaleString('es-PE') : '';
    return `
      <div class="ti-liquid-card rounded-2xl p-4 flex flex-wrap items-start justify-between gap-3 border-l-4 ${isApp ? 'border-emerald-500' : 'border-amber-500'}">
        <div class="space-y-1">
          <div class="flex flex-wrap items-center gap-2">
            <span class="px-2.5 py-0.5 rounded-lg bg-purple-600 text-white font-mono text-[10px] font-bold">${escHtml(item.code)}</span>
            <span class="text-sm font-extrabold text-slate-900">${escHtml(item.clientName)}</span>
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${isApp ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
              ${isApp ? 'Aprobó Maqueta' : 'Solicitó Cambios'}
            </span>
          </div>
          <p class="text-xs text-slate-700 leading-relaxed">${escHtml(item.comment)}</p>
        </div>
        <span class="text-[11px] text-slate-500 font-medium">${escHtml(dt)}</span>
      </div>
    `;
  }).join('');
}

// Atajos en el editor de código (Tab = 2 espacios, Ctrl/Cmd+S = Guardar)
const codeArea = document.getElementById('codeTextarea');
if (codeArea) {
  codeArea.addEventListener('input', () => {
    studioState.dirty = true;
    document.getElementById('editorDirtyBadge')?.classList.remove('hidden');
  });
  codeArea.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      saveCurrentEditorFile();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const start = codeArea.selectionStart;
      const end = codeArea.selectionEnd;
      codeArea.value = codeArea.value.substring(0, start) + '  ' + codeArea.value.substring(end);
      codeArea.selectionStart = codeArea.selectionEnd = start + 2;
    }
  });
}

document.addEventListener('DOMContentLoaded', loadStudioCatalog);
