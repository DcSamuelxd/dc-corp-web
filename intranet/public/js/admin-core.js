const token = localStorage.getItem('dc_token');

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
const role = localStorage.getItem('dc_role');
if (!token || (role !== 'admin' && role !== 'teacher')) {
  window.location.href = '/intranet';
}
const isAdmin = role === 'admin';
const currentUserName = localStorage.getItem('dc_name') || 'Usuario';
document.getElementById('userName').innerText = currentUserName;
const sidebarUserEl = document.getElementById('sidebarUserName');
if (sidebarUserEl) sidebarUserEl.innerText = currentUserName;

const dateEl = document.getElementById('adminCurrentDate');
if (dateEl) {
  const formatted = new Date().toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  dateEl.innerText = formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

const badge = document.getElementById('roleBadge');
const mobileBadge = document.getElementById('mobileRoleBadge');
if (isAdmin) {
  document.body.classList.add('role-is-admin');
  badge.innerText = 'Administrador';
  if (mobileBadge) mobileBadge.innerText = 'Admin';
} else {
  document.body.classList.remove('role-is-admin');
  badge.innerText = 'Profesor • Sol Music';
  badge.className = 'px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/25 text-[11px] font-semibold';
  if (mobileBadge) {
    mobileBadge.innerText = 'Profesor';
    mobileBadge.className = 'px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 text-[10px] font-semibold truncate';
  }
  document.querySelectorAll('.admin-only, .admin-only-tab').forEach(el => {
    el.classList.add('hidden', 'is-hidden-role');
    el.style.display = 'none';
    el.remove();
  });
  const waAdminModal = document.getElementById('whatsappModal');
  if (waAdminModal) waAdminModal.remove();
  const mGrid = document.getElementById('mobileAdminNavGrid'); if (mGrid) mGrid.className = 'relative grid grid-cols-5 h-16 max-w-lg mx-auto p-1.5';
  const annCatWrap = document.getElementById('annCategoryWrapper'); if (annCatWrap) annCatWrap.classList.add('hidden');
  document.getElementById('groupCategoryWrapper').classList.add('hidden');
  document.getElementById('adminCategoryFilter').classList.add('hidden');
  const attCatFilter = document.getElementById('attCategoryFilter'); if (attCatFilter) attCatFilter.classList.add('hidden');
  document.getElementById('groupCardTitle').innerText = '1. Crear Subgrupo en Sol Music';
  document.getElementById('groupCardSubtitle').innerText = 'Define nombre, horario y descripción de tu aula.';
  document.getElementById('btnCreateGroup').innerText = '+ Crear Subgrupo Sol Music';
  document.getElementById('btnCreateGroup').className = 'w-full py-2.5 rounded-full bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition';
  document.getElementById('directoryTitle').innerText = 'Alumnado Sol Music';
}

const authHeaders = () => ({ 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' });

function logout() {
  localStorage.clear();
  window.location.href = '/intranet';
}

function showToast(message, type = 'info') {
  let container = document.getElementById('auroraToastContainer');
  if (!container) {
    container = document.createElement('div');
    container.id = 'auroraToastContainer';
    container.className = 'aurora-toast-container';
    document.body.appendChild(container);
  }
  const iconMap = {
    success: { icon: 'fa-circle-check', cls: 'bg-emerald-500/20 text-emerald-300' },
    error: { icon: 'fa-circle-exclamation', cls: 'bg-rose-500/20 text-rose-300' },
    info: { icon: 'fa-circle-info', cls: 'bg-sky-500/20 text-sky-300' }
  };
  const meta = iconMap[type] || iconMap.info;
  const toast = document.createElement('div');
  toast.className = 'aurora-toast rounded-2xl px-4 py-3 flex items-center gap-3 text-xs font-medium';
  toast.innerHTML = `
    <div class="w-7 h-7 rounded-xl ${meta.cls} flex items-center justify-center shrink-0">
      <i class="fa-solid ${meta.icon}"></i>
    </div>
    <span class="flex-1 leading-snug">${message}</span>
  `;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translate3d(16px, 0, 0)';
    setTimeout(() => toast.remove(), 220);
  }, 3200);
}

function openPassModal() {
  document.getElementById('passModal').classList.remove('hidden');
  loadAdminLinkedAccount();
}

async function changeAdminPassword() {
  const currentPassword = document.getElementById('currentAdminPass')?.value || '';
  const newPassword = document.getElementById('newAdminPass').value;
  const res = await fetch('/intranet/api/change-password', {
    method: 'POST', headers: authHeaders(), body: JSON.stringify({ currentPassword, newPassword })
  });
  if (res.ok) {
    showToast('Contraseña actualizada correctamente', 'success');
    document.getElementById('passModal').classList.add('hidden');
  } else {
    const d = await res.json().catch(() => ({}));
    showToast(d.error || 'Error: verifica tu clave actual y que tenga al menos 6 caracteres', 'error');
  }
}

async function loadAdminLinkedAccount() {
  const box = document.getElementById('adminLinkedStatus');
  if (!box) return;
  try {
    const res = await fetch('/intranet/api/me/linked-account', { headers: authHeaders() });
    if (!res.ok) return;
    const d = await res.json();
    if (d.linked_email) {
      box.innerHTML = `<span class="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 inline-block">✓ Vinculado (${d.oauth_provider || 'correo'}): ${d.linked_email}</span>`;
      const emailEl = document.getElementById('adminLinkEmail');
      const provEl = document.getElementById('adminLinkProvider');
      if (emailEl) emailEl.value = d.linked_email;
      if (provEl && d.oauth_provider) provEl.value = d.oauth_provider;
    } else {
      box.textContent = 'Sin correo vinculado todavía.';
    }
  } catch {}
}

async function saveAdminLinkedAccount() {
  const email = document.getElementById('adminLinkEmail')?.value.trim();
  const provider = document.getElementById('adminLinkProvider')?.value || 'google';
  try {
    const res = await fetch('/intranet/api/me/link-account', {
      method: 'POST', headers: authHeaders(), body: JSON.stringify({ email, provider })
    });
    const d = await res.json();
    if (!res.ok) throw new Error(d.error || 'Error al vincular');
    await loadAdminLinkedAccount();
    showToast('Correo vinculado correctamente', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function unlinkAdminAccount() {
  try {
    const res = await fetch('/intranet/api/me/link-account', { method: 'DELETE', headers: authHeaders() });
    if (res.ok) {
      const emailEl = document.getElementById('adminLinkEmail');
      if (emailEl) emailEl.value = '';
      await loadAdminLinkedAccount();
      showToast('Cuenta desvinculada', 'info');
    }
  } catch {}
}

let activeAdminTab = 'asistencia';
let isApplyingAdminRoute = false;

function buildAdminHash() {
  if (activeAdminTab === 'asistencia' && selectedAttGroupId) {
    return `#asistencia/aula/${selectedAttGroupId}`;
  }
  if (activeAdminTab === 'materiales' && selectedClassroomCardId) {
    return `#materiales/aula/${selectedClassroomCardId}`;
  }
  return `#${activeAdminTab}`;
}

function syncAdminUrl(push = true) {
  if (isApplyingAdminRoute) return;
  const targetHash = buildAdminHash();
  if (window.location.hash !== targetHash) {
    const state = { tab: activeAdminTab, attGroupId: selectedAttGroupId, classGroupId: selectedClassroomCardId };
    if (push) history.pushState(state, '', targetHash);
    else history.replaceState(state, '', targetHash);
  }
}

function applyAdminRouteFromHash(hashStr) {
  const clean = (hashStr || '').replace(/^#/, '');
  const parts = clean.split('/').filter(Boolean);
  const validTabs = ['asistencia', 'biometria', 'materiales', 'entregas', 'alumnos', 'avisos', 'profesores', 'mensajes', 'asesorias'];
  let tab = validTabs.includes(parts[0]) ? parts[0] : 'asistencia';
  if (!isAdmin && (tab === 'profesores' || tab === 'asesorias')) tab = 'asistencia';
  const aulaId = (parts[1] === 'aula' && parts[2]) ? Number(parts[2]) : null;

  isApplyingAdminRoute = true;
  try {
    switchTab(tab, false);
    if (tab === 'asistencia') {
      selectAttendanceGroupCard(aulaId, false);
    } else if (tab === 'materiales') {
      selectClassroomCard(aulaId, false);
    }
  } finally {
    isApplyingAdminRoute = false;
  }
}

window.addEventListener('popstate', () => {
  applyAdminRouteFromHash(window.location.hash);
});

function updateSegmentedPill(containerId, activeBtnId, pillSelector = '.segmented-pill') {
  const container = document.getElementById(containerId);
  if (!container || container.classList.contains('hidden')) return;
  const pill = container.querySelector(pillSelector);
  if (!pill) return;
  const activeBtn = document.getElementById(activeBtnId);
  if (!activeBtn || !activeBtn.offsetWidth) {
    pill.style.opacity = '0';
    return;
  }
  pill.style.opacity = '1';
  pill.style.width = `${activeBtn.offsetWidth}px`;
  pill.style.transform = `translate3d(${activeBtn.offsetLeft}px, 0, 0)`;
}

function switchTab(tab, pushHistory = true) {
  if (!isAdmin && (tab === 'profesores' || tab === 'asesorias')) return;
  activeAdminTab = tab;
  if (tab === 'asesorias' && typeof loadAdvisories === 'function') {
    loadAdvisories();
  }
  if (tab === 'mensajes' && typeof refreshCurrentMessagesMode === 'function') {
    refreshCurrentMessagesMode();
  }
  if (tab === 'entregas' && typeof renderGlobalSubmissionsPanel === 'function') {
    renderGlobalSubmissionsPanel();
  }
  if (tab === 'materiales') {
    const uDot = document.getElementById('unreadChatDot');
    if (uDot) uDot.classList.add('hidden');
    const mDot = document.getElementById('mobileUnreadDot');
    if (mDot) mDot.classList.add('hidden');
    const dDot = document.getElementById('drawerUnreadChatDot');
    if (dDot) dDot.classList.add('hidden');
  }
  if (tab === 'dashboard' && typeof window.refreshAureaKpis === 'function') {
    window.refreshAureaKpis();
  }
  if (tab === 'biometria') {
    if (typeof window.startBiometricPolling === 'function') window.startBiometricPolling();
  } else {
    if (typeof window.stopBiometricPolling === 'function') window.stopBiometricPolling();
  }
  ['dashboard', 'asistencia', 'biometria', 'materiales', 'entregas', 'alumnos', 'avisos', 'profesores', 'mensajes', 'asesorias'].forEach(t => {
    const panel = document.getElementById(`panel-${t}`);
    if (panel) {
      if (t === tab) {
        panel.classList.remove('hidden', 'section-enter');
        void panel.offsetWidth;
        panel.classList.add('section-enter');
        requestAnimationFrame(() => {
          if (t === 'asistencia') updateSegmentedPill('attCategoryFilter', `att-cat-${attCategoryFilter}`);
          if (t === 'alumnos') updateSegmentedPill('adminCategoryFilter', `cat-${currentCategoryFilter}`);
          if (t === 'mensajes') updateSegmentedPill('mensajesModeFilter', `msg-mode-${typeof adminMessagesMode !== 'undefined' ? adminMessagesMode : 'direct'}`);
        });
      } else {
        panel.classList.add('hidden');
        panel.classList.remove('section-enter');
      }
    }
    const btn = document.getElementById(`tab-${t}`);
    if (btn && !btn.classList.contains('hidden')) {
      btn.className = (t === tab)
        ? "tab-btn sidebar-item sidebar-item-active w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-left"
        : "tab-btn sidebar-item w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-left";
    }
    const mbtn = document.getElementById(`mtab-${t}`);
    if (mbtn && !mbtn.classList.contains('hidden')) {
      mbtn.className = (t === tab)
        ? "mtab-btn dock-btn flex flex-col items-center justify-center gap-0.5 text-white font-bold text-[10px] relative"
        : "mtab-btn dock-btn flex flex-col items-center justify-center gap-0.5 text-[#64748b] font-medium text-[10px] relative";
    }
    const dbtn = document.getElementById(`dtab-${t}`);
    if (dbtn && !dbtn.classList.contains('hidden')) {
      dbtn.classList.toggle('drawer-item-active', t === tab);
      dbtn.classList.toggle('is-active', t === tab);
    }
  });
  updateSegmentedPill('mobileAdminNavGrid', `mtab-${tab}`, '.dock-pill');
  syncAdminUrl(pushHistory);
  const mainEl = document.querySelector('main');
  if (mainEl) mainEl.scrollTo({ top: 0, behavior: 'auto' });
  if (window.innerWidth < 768) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

// openPdfModal, closePdfModal, openImageModal, closeImageModal y openMediaStudio provienen de media-viewer.js

const INSTRUMENT_OPTIONS = [
  'General (Canción completa)',
  '1ra Guitarra',
  '2da Guitarra',
  'Bajo',
  'Piano / Teclado',
  'Batería / Percusión',
  'Cantante / Voz',
  'Cuerdas / Violín / Cello',
  'Vientos / Saxofón',
  'Flauta',
  'Video / Transcripción',
  'Guía de Práctica'
];

const CLASSROOM_LABEL_OPTIONS = [
  'Actividad / Tarea (PDF)',
  'Hoja de Reforzamiento',
  'Video Explicativo',
  'Guía Teórica / Separata',
  'Ficha de Práctica'
];

function getActiveLabelOptions() {
  const fmt = document.getElementById('matFormatSelect')?.value || 'music';
  return fmt === 'classroom'
    ? [...CLASSROOM_LABEL_OPTIONS, ...INSTRUMENT_OPTIONS]
    : [...INSTRUMENT_OPTIONS, ...CLASSROOM_LABEL_OPTIONS];
}

function renderMaterialGroupChecklist(preselectIds = null) {
  const container = document.getElementById('matGroupChecklist');
  if (!container) return;
  const allowedGroups = isAdmin ? groupsCache : groupsCache.filter(g => g.category === 'Sol Music');
  if (!allowedGroups.length) {
    container.innerHTML = '<p class="col-span-full text-[11px] text-[#6e6e73] py-2">Crea primero un subgrupo para publicar material.</p>';
    onMatGroupSelectChange();
    return;
  }

  const currentlyChecked = preselectIds !== null
    ? new Set(preselectIds.map(String))
    : new Set(Array.from(document.querySelectorAll('input[name="matGroupCheck"]:checked')).map(cb => String(cb.value)));

  if (!currentlyChecked.size && selectedClassroomCardId) {
    currentlyChecked.add(String(selectedClassroomCardId));
  } else if (!currentlyChecked.size && allowedGroups[0]) {
    currentlyChecked.add(String(allowedGroups[0].id));
  }

  container.innerHTML = allowedGroups.map(g => {
    const isChecked = currentlyChecked.has(String(g.id));
    const isSol = g.category === 'Sol Music';
    return `
      <label class="mat-group-pill card-interactive flex items-center gap-2.5 px-3 py-2 rounded-xl border cursor-pointer transition ${isChecked ? 'border-[#0071e3] bg-[#0071e3]/[0.07]' : 'border-black/10 bg-white/80 hover:bg-white'}">
        <input type="checkbox" name="matGroupCheck" value="${g.id}" ${isChecked ? 'checked' : ''} onchange="onMatGroupSelectChange()" class="rounded text-[#0071e3] shrink-0">
        <div class="min-w-0 flex-1">
          <p class="text-[11px] font-bold text-[#1d1d1f] truncate">${g.name}</p>
          <span class="inline-block text-[9px] font-semibold ${isSol ? 'text-amber-700' : 'text-indigo-700'}">${g.category || 'Particulares'}</span>
        </div>
      </label>
    `;
  }).join('');
  onMatGroupSelectChange();
}

function populateTargetStudentSelect(selectId, groupIds, selectedStudentId = '') {
  const sel = document.getElementById(selectId);
  if (!sel) return;
  const currentVal = selectedStudentId !== '' ? String(selectedStudentId) : String(sel.value || '');
  const gSet = new Set((groupIds || []).map(Number).filter(n => n > 0));
  const pool = (typeof studentsCache !== 'undefined' && Array.isArray(studentsCache))
    ? studentsCache.filter(s => {
        if (!gSet.size) return true;
        return (s.group_ids || []).some(gid => gSet.has(Number(gid))) || gSet.has(Number(s.group_id));
      })
    : [];

  const unique = [];
  const seen = new Set();
  pool.forEach(s => {
    if (!seen.has(Number(s.id))) {
      seen.add(Number(s.id));
      unique.push(s);
    }
  });
  unique.sort((a, b) => String(a.full_name || '').localeCompare(String(b.full_name || ''), 'es'));

  sel.innerHTML = `<option value="">Todo el subgrupo</option>` +
    unique.map(s => `<option value="${s.id}">Solo: ${s.full_name}</option>`).join('');

  if (currentVal && unique.some(s => String(s.id) === currentVal)) {
    sel.value = currentVal;
  } else {
    sel.value = '';
  }
}

function onMatGroupSelectChange() {
  const checkedBoxes = Array.from(document.querySelectorAll('input[name="matGroupCheck"]:checked'));
  const countEl = document.getElementById('matGroupSelectedCount');
  if (countEl) countEl.innerText = `${checkedBoxes.length} seleccionado(s)`;

  document.querySelectorAll('.mat-group-pill').forEach(lbl => {
    const cb = lbl.querySelector('input[type="checkbox"]');
    const active = cb && cb.checked;
    lbl.className = `mat-group-pill card-interactive flex items-center gap-2.5 px-3 py-2 rounded-xl border cursor-pointer transition ${active ? 'border-[#0071e3] bg-[#0071e3]/[0.07]' : 'border-black/10 bg-white/80 hover:bg-white'}`;
  });

  const selectedIds = checkedBoxes.map(cb => Number(cb.value));
  populateTargetStudentSelect('matTargetStudent', selectedIds);

  const selectedGroups = checkedBoxes
    .map(cb => groupsCache.find(g => String(g.id) === String(cb.value)))
    .filter(Boolean);
  const fmtSel = document.getElementById('matFormatSelect');
  if (selectedGroups.length && fmtSel) {
    const hasSol = selectedGroups.some(g => g.category === 'Sol Music');
    fmtSel.value = hasSol ? 'music' : 'classroom';
    onMatFormatChange();
  }
}

function onMatFormatChange() {
  const fmt = document.getElementById('matFormatSelect')?.value || 'music';
  const evalBox = document.getElementById('matEvalToggleBox');
  if (evalBox) {
    evalBox.classList.toggle('hidden', fmt !== 'classroom');
  }
  const notifyWaCb = document.getElementById('matNotifyWa');
  const evalCb = document.getElementById('matEvalEnabled');
  if (notifyWaCb) {
    notifyWaCb.checked = fmt === 'classroom' ? Boolean(!evalCb || evalCb.checked) : false;
  }

  const titleInp = document.getElementById('matTitle');
  const descInp = document.getElementById('matDesc');
  if (fmt === 'classroom') {
    if (titleInp) titleInp.placeholder = 'Ej: Guía de Suma y Resta / Regresión Lineal';
    if (descInp) descInp.placeholder = 'Resuelve la ficha o actividad y sube fotos nítidas de tu trabajo...';
  } else {
    if (titleInp) titleInp.placeholder = 'Ej: De Música Ligera / Carnaval Ayacuchano';
    if (descInp) descInp.placeholder = 'Tonalidad, tempo, estructura o pasajes a ensayar...';
  }

  const opts = getActiveLabelOptions();
  document.querySelectorAll('.file-label-select').forEach((sel, idx) => {
    const cur = sel.value;
    const desired = (idx === 0 && (!cur || INSTRUMENT_OPTIONS.includes(cur) || CLASSROOM_LABEL_OPTIONS.includes(cur)))
      ? (fmt === 'classroom' ? 'Actividad / Tarea (PDF)' : 'General (Canción completa)')
      : cur;
    sel.innerHTML = opts.map(o => `<option value="${o}" ${o === desired ? 'selected' : ''}>${o}</option>`).join('');
  });
}

function loadClassroomPreset() {
  const fmtSel = document.getElementById('matFormatSelect');
  if (fmtSel) {
    fmtSel.value = 'classroom';
    onMatFormatChange();
  }
  const container = document.getElementById('fileRowsContainer');
  container.innerHTML = '';
  ['Actividad / Tarea (PDF)', 'Hoja de Reforzamiento'].forEach(lbl => addFileRow(lbl));
}

function addFileRow(defaultLabel = '1ra Guitarra') {
  const container = document.getElementById('fileRowsContainer');
  const row = document.createElement('div');
  row.className = 'file-upload-row bg-white p-3 rounded-xl border border-black/10 flex flex-col gap-2 min-w-0 w-full';

  const optionsHtml = getActiveLabelOptions().map(opt =>
    `<option value="${opt}" ${opt === defaultLabel ? 'selected' : ''}>${opt}</option>`
  ).join('');

  row.innerHTML = `
    <div class="flex items-center justify-between gap-2 min-w-0">
      <select class="file-label-select flex-1 min-w-0 truncate bg-[#f5f5f7] border border-black/10 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#1d1d1f]">
        ${optionsHtml}
      </select>
      <button type="button" onclick="this.parentElement.parentElement.remove()" class="text-red-500 hover:text-red-700 px-2 py-1 text-xs shrink-0" title="Quitar fila">
        <i class="fa-solid fa-xmark"></i>
      </button>
    </div>
    <input type="file" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,.mp3,.wav,.ogg,.m4a,.mp4,.mov,.webm,.m4v,.doc,.docx,.zip,.gpx"
      class="file-input-item w-full min-w-0 text-xs text-[#6e6e73] file:mr-2 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-[11px] file:font-semibold file:bg-[#0071e3]/10 file:text-[#0071e3]">
  `;
  container.appendChild(row);
}

function loadSongPreset() {
  const container = document.getElementById('fileRowsContainer');
  container.innerHTML = '';
  [
    'General (Canción completa)',
    '1ra Guitarra',
    '2da Guitarra',
    'Bajo',
    'Piano / Teclado',
    'Batería / Percusión',
    'Cantante / Voz'
  ].forEach(lbl => addFileRow(lbl));
}

addFileRow('General (Canción completa)');
addFileRow('1ra Guitarra');


document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  const closeIfOpen = (id, fn) => {
    const el = document.getElementById(id);
    if (el && !el.classList.contains("hidden")) {
      fn();
      return true;
    }
    return false;
  };
  if (typeof closeMediaStudio === "function" && closeIfOpen("dcMediaStudioModal", closeMediaStudio)) return;
  if (closeIfOpen("pdfViewerModal", closePdfModal)) return;
  if (closeIfOpen("imageViewerModal", closeImageModal)) return;
  if (closeIfOpen("cellModal", closeCellModal)) return;
  if (closeIfOpen("dailyExportModal", closeDailyExportModal)) return;
  if (closeIfOpen("publishMaterialModal", closePublishMaterialModal)) return;
  if (closeIfOpen("editMaterialModal", closeEditMaterialModal)) return;
  if (closeIfOpen("createGroupModal", closeCreateGroupModal)) return;
  if (closeIfOpen("editGroupModal", closeEditGroupModal)) return;
  if (closeIfOpen("createStudentModal", closeCreateStudentModal)) return;
  if (closeIfOpen("editStudentModal", closeEditStudentModal)) return;
  if (closeIfOpen("studentDetailModal", closeStudentDetailModal)) return;
  if (closeIfOpen("createTeacherModal", closeCreateTeacherModal)) return;
  if (closeIfOpen("teacherProfileModal", closeTeacherProfileModal)) return;
  const passModal = document.getElementById("passModal");
  if (passModal && !passModal.classList.contains("hidden")) {
    passModal.classList.add("hidden");
    return;
  }
  const notifModal = document.getElementById("notificationsModal");
  if (notifModal && !notifModal.classList.contains("hidden")) {
    closeNotificationsModal();
    return;
  }

  // Navegación / limpieza rápida con Escape en todas las secciones (Académico y Gestión)
  if (activeAdminTab === "asistencia" && typeof selectedAttGroupId !== "undefined" && selectedAttGroupId) {
    selectAttendanceGroupCard(null);
    return;
  }
  if (activeAdminTab === "materiales") {
    if (typeof selectedAdminMaterialId !== "undefined" && selectedAdminMaterialId) {
      selectAdminMaterial(null);
      return;
    }
    if (typeof selectedClassroomCardId !== "undefined" && selectedClassroomCardId) {
      selectClassroomCard(null);
      return;
    }
  }
  if (activeAdminTab === "alumnos") {
    if (typeof selectedStudentGroupCardId !== "undefined" && selectedStudentGroupCardId) {
      selectStudentGroupCard("");
      return;
    }
    const searchEl = document.getElementById("dirStudentSearch");
    if (searchEl && searchEl.value) {
      searchEl.value = "";
      renderStudentsViews();
      return;
    }
  }
  if (document.activeElement && ["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) {
    document.activeElement.blur();
  }
});

// ==================== CENTRO DE NOTIFICACIONES ====================
let adminNotificationsCache = [];

function updateAdminNotifBadges(unreadCount) {
  document.querySelectorAll('.notif-unread-badge').forEach(el => {
    if (unreadCount > 0) {
      el.innerText = unreadCount > 9 ? '9+' : String(unreadCount);
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
    }
  });
}

function renderAdminNotificationsList() {
  const listEl = document.getElementById('notificationsList');
  if (!listEl) return;
  if (!adminNotificationsCache.length) {
    listEl.innerHTML = '<div class="p-6 rounded-2xl bg-white/90 text-center text-xs text-[#6e6e73]">No tienes notificaciones por ahora.</div>';
    return;
  }
  const iconMap = {
    announcement: { icon: 'fa-bullhorn', cls: 'bg-rose-500/15 text-rose-600' },
    submission: { icon: 'fa-clipboard-check', cls: 'bg-emerald-500/15 text-emerald-700' },
    new_task: { icon: 'fa-book-open', cls: 'bg-[#0071e3]/15 text-[#0071e3]' },
    task_reminder: { icon: 'fa-clock', cls: 'bg-amber-500/15 text-amber-700' },
    grade: { icon: 'fa-star', cls: 'bg-indigo-500/15 text-indigo-700' }
  };
  listEl.innerHTML = adminNotificationsCache.map(n => {
    const meta = iconMap[n.type] || { icon: 'fa-bell', cls: 'bg-sky-500/15 text-sky-700' };
    const unreadCls = n.is_read ? 'bg-white/75 border-black/[0.06] opacity-80' : 'bg-white border-[#0071e3]/30 shadow-sm';
    return `
      <button type="button" onclick="onAdminNotificationClick(${n.id}, '${(n.link_hash || '').replace(/'/g, "\\'")}')"
        class="card-interactive w-full text-left p-3.5 rounded-2xl border flex items-start gap-3 ${unreadCls}">
        <div class="w-9 h-9 rounded-xl ${meta.cls} flex items-center justify-center text-xs shrink-0 mt-0.5">
          <i class="fa-solid ${meta.icon}"></i>
        </div>
        <div class="min-w-0 flex-1">
          <div class="flex items-center justify-between gap-2">
            <p class="text-xs font-bold text-[#1d1d1f] truncate">${n.title}</p>
            ${!n.is_read ? '<span class="w-2 h-2 rounded-full bg-[#0071e3] shrink-0"></span>' : ''}
          </div>
          <p class="text-[11px] text-[#424245] mt-0.5 leading-snug">${n.message}</p>
          <span class="block text-[9px] text-[#6e6e73] mt-1">${new Date(n.created_at).toLocaleString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
        </div>
      </button>
    `;
  }).join('');
}

async function loadNotifications() {
  try {
    const res = await fetch('/intranet/api/notifications', { headers: authHeaders() });
    if (!res.ok) return;
    const data = await res.json();
    adminNotificationsCache = data.notifications || [];
    updateAdminNotifBadges(data.unread_count || 0);
    renderAdminNotificationsList();
  } catch {}
}

function openNotificationsModal() {
  loadNotifications();
  document.getElementById('notificationsModal').classList.remove('hidden');
}

function closeNotificationsModal() {
  document.getElementById('notificationsModal').classList.add('hidden');
}

async function markAllNotificationsRead() {
  await fetch('/intranet/api/notifications/read', {
    method: 'POST', headers: authHeaders(), body: JSON.stringify({})
  });
  adminNotificationsCache = adminNotificationsCache.map(n => ({ ...n, is_read: 1 }));
  updateAdminNotifBadges(0);
  renderAdminNotificationsList();
}

async function onAdminNotificationClick(id, linkHash) {
  await fetch('/intranet/api/notifications/read', {
    method: 'POST', headers: authHeaders(), body: JSON.stringify({ id })
  });
  adminNotificationsCache = adminNotificationsCache.map(n => Number(n.id) === Number(id) ? { ...n, is_read: 1 } : n);
  updateAdminNotifBadges(adminNotificationsCache.filter(n => !n.is_read).length);
  renderAdminNotificationsList();
  closeNotificationsModal();
  if (linkHash) {
    applyAdminRouteFromHash(linkHash);
    syncAdminUrl(true);
  }
}

function runBrandIntroAnimation() {
  const overlay = document.getElementById('auroraIntroSplash');
  const pill = document.getElementById('auroraIntroLogo');
  if (!overlay || !pill) return;

  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    overlay.remove();
    return;
  }

  setTimeout(() => {
    const target = document.getElementById(window.innerWidth >= 768 ? 'brandLogoDesktop' : 'brandLogoMobile');
    if (!target) {
      overlay.style.opacity = '0';
      setTimeout(() => overlay.remove(), 300);
      return;
    }
    const introRect = pill.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const dx = (targetRect.left + targetRect.width / 2) - (introRect.left + introRect.width / 2);
    const dy = (targetRect.top + targetRect.height / 2) - (introRect.top + introRect.height / 2);
    const scale = targetRect.width && introRect.width ? (targetRect.width / introRect.width) : 0.65;

    pill.style.animation = 'none';
    pill.style.transition = 'transform 520ms cubic-bezier(0.22, 1.08, 0.36, 1), opacity 220ms ease 360ms';
    requestAnimationFrame(() => {
      pill.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${scale})`;
      pill.style.opacity = '0';
      overlay.style.backgroundColor = 'transparent';
      overlay.style.backdropFilter = 'none';
      overlay.style.opacity = '0';
    });
    setTimeout(() => overlay.remove(), 600);
  }, 280);
}

let mobileDrawerCloseTimer = null;
let lastAdminVignetteTrigger = null;

function applyAdminPortalClip(portal, el) {
  if (!el) {
    portal.style.setProperty('--clip-top', '6%');
    portal.style.setProperty('--clip-right', '6%');
    portal.style.setProperty('--clip-bottom', '6%');
    portal.style.setProperty('--clip-left', '6%');
    portal.style.setProperty('--clip-radius', '14px');
    return;
  }
  const rect = el.getBoundingClientRect();
  const vw = window.innerWidth || document.documentElement.clientWidth;
  const vh = window.innerHeight || document.documentElement.clientHeight;
  portal.style.setProperty('--clip-top', `${Math.max(0, Math.round(rect.top))}px`);
  portal.style.setProperty('--clip-right', `${Math.max(0, Math.round(vw - rect.right))}px`);
  portal.style.setProperty('--clip-bottom', `${Math.max(0, Math.round(vh - rect.bottom))}px`);
  portal.style.setProperty('--clip-left', `${Math.max(0, Math.round(rect.left))}px`);
  portal.style.setProperty('--clip-radius', '14px');
}

function vEscAdmin(str) {
  return String(str || '').replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s]));
}

function refreshAdminVignetteCounts() {
  if (window.DcUX) DcUX.renderRecents();
  const groups = typeof groupsCache !== 'undefined' && Array.isArray(groupsCache) ? groupsCache : [];
  const mats = typeof materialsCache !== 'undefined' && Array.isArray(materialsCache) ? materialsCache : [];
  const students = typeof studentsCache !== 'undefined' && Array.isArray(studentsCache) ? studentsCache : [];
  const teachers = typeof teachersCache !== 'undefined' && Array.isArray(teachersCache) ? teachersCache : [];

  const setTxt = (id, txt) => {
    const el = document.getElementById(id);
    if (el) el.textContent = txt;
  };

  setTxt('vigCountAsistencia', groups.length ? `${groups.length} aula(s) disponibles` : 'Control semanal activo');
  setTxt('vigCountMateriales', `${mats.length} tema(s) • ${groups.length} aula(s)`);

  const entBadge = document.getElementById('drawerEntregasBadge');
  const entPend = entBadge && !entBadge.classList.contains('hidden') ? entBadge.textContent.trim() : '0';
  setTxt('vigCountEntregas', Number(entPend) > 0 ? `${entPend} entrega(s) por revisar` : 'Al día en revisiones');

  setTxt('vigCountAlumnos', `${students.length} alumno(s) • ${groups.length} subgrupo(s)`);
  setTxt('vigCountAvisos', 'Portada estudiantil y eventos');
  setTxt('vigCountProfesores', teachers.length ? `${teachers.length} docente(s) registrados` : 'Directorio docente');

  const dmBadge = document.getElementById('drawerStaffDmBadge');
  const dmPend = dmBadge && !dmBadge.classList.contains('hidden') ? dmBadge.textContent.trim() : '0';
  setTxt('vigCountMensajes', Number(dmPend) > 0 ? `${dmPend} mensaje(s) sin leer` : 'Bandeja al día');
}

function filterAdminVignettes(rawQuery) {
  const q = String(rawQuery || '').trim().toLowerCase();
  const tiles = document.querySelectorAll('#adminVignetteGrid .dtab-btn');
  tiles.forEach(tile => {
    if (!q) {
      tile.style.display = '';
      return;
    }
    const hay = `${tile.getAttribute('data-vignette-label') || ''} ${tile.textContent || ''}`.toLowerCase();
    tile.style.display = hay.includes(q) ? '' : 'none';
  });

  const quickWrap = document.getElementById('adminVignetteQuickResults');
  const quickGrid = document.getElementById('adminVignetteQuickGrid');
  if (!quickWrap || !quickGrid) return;

  if (q.length < 2) {
    quickWrap.classList.add('hidden');
    quickGrid.innerHTML = '';
    return;
  }

  const groups = typeof groupsCache !== 'undefined' && Array.isArray(groupsCache) ? groupsCache : [];
  const students = typeof studentsCache !== 'undefined' && Array.isArray(studentsCache) ? studentsCache : [];
  const matchedGroups = groups.filter(g => `${g.name || ''} ${g.category || ''}`.toLowerCase().includes(q)).slice(0, 4);
  const matchedStudents = students.filter(s => `${s.full_name || ''} ${s.username || ''} ${s.group_name || ''}`.toLowerCase().includes(q)).slice(0, 4);

  const items = [];
  matchedGroups.forEach(g => {
    items.push(`
      <button type="button" onclick="jumpAdminVignetteGroup(${Number(g.id)})"
        class="text-left px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white transition flex items-center justify-between gap-2">
        <div class="min-w-0">
          <span class="block font-mono-tech text-[11px] text-sky-300">AULA</span>
          <span class="block text-sm font-semibold truncate">${vEscAdmin(g.name)}</span>
        </div>
        <i class="fa-solid fa-arrow-right text-xs text-sky-300 shrink-0"></i>
      </button>
    `);
  });
  matchedStudents.forEach(s => {
    items.push(`
      <button type="button" onclick="jumpAdminVignetteStudent('${vEscAdmin(s.full_name || s.username || '')}')"
        class="text-left px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white transition flex items-center justify-between gap-2">
        <div class="min-w-0">
          <span class="block font-mono-tech text-[11px] text-amber-300">ALUMNO</span>
          <span class="block text-sm font-semibold truncate">${vEscAdmin(s.full_name || s.username)}</span>
        </div>
        <i class="fa-solid fa-arrow-right text-xs text-amber-300 shrink-0"></i>
      </button>
    `);
  });

  if (!items.length) {
    quickWrap.classList.add('hidden');
    quickGrid.innerHTML = '';
    return;
  }
  quickGrid.innerHTML = items.join('');
  quickWrap.classList.remove('hidden');
}

function jumpAdminVignetteGroup(groupId) {
  closeMobileAdminDrawer();
  if (typeof switchTab === 'function') switchTab('materiales');
  if (typeof selectClassroomCard === 'function') {
    setTimeout(() => selectClassroomCard(groupId), 80);
  }
}

function jumpAdminVignetteStudent(nameQuery) {
  closeMobileAdminDrawer();
  if (typeof switchTab === 'function') switchTab('alumnos');
  setTimeout(() => {
    const inp = document.getElementById('studentSearchInput') || document.getElementById('alumnosSearchInput');
    if (inp) {
      inp.value = nameQuery;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }, 100);
}

if (window.DcUX) DcUX.register('aula', (id) => jumpAdminVignetteGroup(Number(id)));

function syncAdminSidebarFocusBtn() {
  const btn = document.getElementById('toggleAdminSidebarBtn');
  if (!btn) return;
  const collapsed = document.body.classList.contains('sidebar-collapsed');
  btn.innerHTML = collapsed
    ? '<i class="fa-solid fa-compress text-[#0062d6]"></i><span>Mostrar menú</span>'
    : '<i class="fa-solid fa-expand text-[#0062d6]"></i><span>Ancho completo</span>';
}

function toggleAdminSidebarFocus() {
  document.body.classList.toggle('sidebar-collapsed');
  const collapsed = document.body.classList.contains('sidebar-collapsed');
  try { localStorage.setItem('dc_sidebar_collapsed', collapsed ? '1' : '0'); } catch {}
  syncAdminSidebarFocusBtn();
}

function openMobileAdminDrawer(triggerEl) {
  const drawer = document.getElementById('mobileAdminDrawer');
  if (!drawer) return;
  if (mobileDrawerCloseTimer) {
    clearTimeout(mobileDrawerCloseTimer);
    mobileDrawerCloseTimer = null;
  }
  lastAdminVignetteTrigger = triggerEl || lastAdminVignetteTrigger;
  drawer.setAttribute('data-theme', isAdmin ? 'admin' : 'teacher');
  refreshAdminVignetteCounts();
  const searchEl = document.getElementById('adminVignetteSearch');
  if (searchEl) searchEl.value = '';
  filterAdminVignettes('');
  applyAdminPortalClip(drawer, lastAdminVignetteTrigger);
  drawer.classList.remove('is-hidden', 'is-open');
  document.body.style.overflow = 'hidden';
  void drawer.offsetWidth;
  requestAnimationFrame(() => {
    drawer.classList.add('is-open');
  });
  if (window.innerWidth >= 768 && searchEl) {
    setTimeout(() => searchEl.focus(), 180);
  }
}

function closeMobileAdminDrawer() {
  const drawer = document.getElementById('mobileAdminDrawer');
  if (!drawer || drawer.classList.contains('is-hidden')) return;
  applyAdminPortalClip(drawer, lastAdminVignetteTrigger);
  drawer.classList.remove('is-open');
  document.body.style.overflow = '';
  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  mobileDrawerCloseTimer = setTimeout(() => {
    drawer.classList.add('is-hidden');
    mobileDrawerCloseTimer = null;
  }, prefersReduced ? 0 : 360);
}

function mobileDrawerGo(tabName) {
  closeMobileAdminDrawer();
  if (typeof switchTab === 'function') switchTab(tabName);
}

document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    const drawer = document.getElementById('mobileAdminDrawer');
    if (drawer && !drawer.classList.contains('is-hidden')) {
      closeMobileAdminDrawer();
    } else {
      openMobileAdminDrawer(document.querySelector('header button[onclick*="openMobileAdminDrawer"]'));
    }
    return;
  }
  if (e.key !== 'Escape') return;
  const drawer = document.getElementById('mobileAdminDrawer');
  if (drawer && !drawer.classList.contains('is-hidden')) {
    closeMobileAdminDrawer();
    return;
  }
  const modalClosers = [
    ['whatsappModal', () => closeWhatsAppModal()],
    ['notificationsModal', () => closeNotificationsModal()],
    ['passModal', () => document.getElementById('passModal')?.classList.add('hidden')],
    ['editStudentModal', () => typeof closeEditStudentModal === 'function' && closeEditStudentModal()],
    ['editMaterialModal', () => typeof closeEditMaterialModal === 'function' && closeEditMaterialModal()],
    ['publishMaterialModal', () => typeof closePublishMaterialModal === 'function' && closePublishMaterialModal()],
    ['dailyExportModal', () => typeof closeDailyExportModal === 'function' && closeDailyExportModal()],
    ['cellModal', () => typeof closeCellModal === 'function' && closeCellModal()],
    ['teacherProfileModal', () => typeof closeTeacherProfileModal === 'function' && closeTeacherProfileModal()],
    ['editGroupModal', () => typeof closeEditGroupModal === 'function' && closeEditGroupModal()],
    ['studentDetailModal', () => typeof closeStudentDetailModal === 'function' && closeStudentDetailModal()],
    ['createTeacherModal', () => typeof closeCreateTeacherModal === 'function' && closeCreateTeacherModal()],
    ['createStudentModal', () => typeof closeCreateStudentModal === 'function' && closeCreateStudentModal()],
    ['createGroupModal', () => typeof closeCreateGroupModal === 'function' && closeCreateGroupModal()]
  ];
  for (const [id, closeFn] of modalClosers) {
    const el = document.getElementById(id);
    if (el && !el.classList.contains('hidden')) {
      closeFn();
      break;
    }
  }
});

window.addEventListener('DOMContentLoaded', () => {
  try {
    if (localStorage.getItem('dc_sidebar_collapsed') === '1') {
      document.body.classList.add('sidebar-collapsed');
    }
  } catch {}
  syncAdminSidebarFocusBtn();
  loadNotifications();
  runBrandIntroAnimation();
});

// ==================== BOT WHATSAPP (BAILEYS LIGERO) ====================
let waPollTimer = null;

function openWhatsAppModal() {
  if (!isAdmin) return;
  const modal = document.getElementById('whatsappModal');
  if (!modal) return;
  modal.classList.remove('hidden');
  refreshWhatsAppStatus();
  if (waPollTimer) clearInterval(waPollTimer);
  waPollTimer = setInterval(refreshWhatsAppStatus, 2500);
}

function closeWhatsAppModal() {
  const modal = document.getElementById('whatsappModal');
  if (modal) modal.classList.add('hidden');
  if (waPollTimer) {
    clearInterval(waPollTimer);
    waPollTimer = null;
  }
}

async function refreshWhatsAppStatus() {
  try {
    const res = await fetch('/intranet/api/admin/whatsapp/status', {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) return;
    const data = await res.json();
    renderWhatsAppStatus(data);
  } catch {}
}

function renderWhatsAppStatus(data) {
  const badge = document.getElementById('waStatusBadge');
  const phoneEl = document.getElementById('waPhoneInfo');
  const errEl = document.getElementById('waErrorInfo');
  const qrBox = document.getElementById('waQrBox');
  const qrImg = document.getElementById('waQrImage');
  if (!badge) return;

  const map = {
    connected: { text: 'Conectado', cls: 'bg-emerald-100 text-emerald-800' },
    qr: { text: 'Esperando escaneo QR', cls: 'bg-amber-100 text-amber-800' },
    connecting: { text: 'Conectando...', cls: 'bg-sky-100 text-sky-800' },
    missing_dependency: { text: 'Falta npm install', cls: 'bg-rose-100 text-rose-800' },
    disconnected: { text: 'Desconectado', cls: 'bg-slate-200 text-slate-700' }
  };
  const info = map[data.status] || map.disconnected;
  badge.textContent = info.text;
  badge.className = `px-2.5 py-0.5 rounded-full text-[11px] font-bold ${info.cls}`;

  phoneEl.textContent = data.phoneNumber ? `Número vinculado: +${data.phoneNumber}` : '';
  errEl.textContent = data.lastError || '';

  if (data.status === 'qr' && data.qrDataUrl) {
    qrImg.src = data.qrDataUrl;
    qrBox.classList.remove('hidden');
  } else {
    qrBox.classList.add('hidden');
  }
}

async function connectWhatsAppBot() {
  try {
    const res = await fetch('/intranet/api/admin/whatsapp/connect', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await res.json();
    renderWhatsAppStatus(data);
  } catch {}
}

async function disconnectWhatsAppBot() {
  if (!confirm('¿Desvincular la sesión de WhatsApp?')) return;
  try {
    const res = await fetch('/intranet/api/admin/whatsapp/disconnect', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await res.json();
    renderWhatsAppStatus(data);
  } catch {}
}

async function sendParentRemindersNow() {
  try {
    const res = await fetch('/intranet/api/admin/whatsapp/send-reminders', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await res.json();
    if (!res.ok) return alert(data.error || 'No se pudo enviar');
    alert(`Se pusieron en cola ${data.queued || 0} recordatorios para papitos con tareas pendientes.`);
  } catch (e) {
    alert('Error al enviar recordatorios');
  }
}

async function sendWhatsAppTest() {
  const phone = document.getElementById('waTestPhone')?.value?.trim();
  if (!phone) return alert('Ingresa un número de prueba');
  try {
    const res = await fetch('/intranet/api/admin/whatsapp/test', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ phone })
    });
    const data = await res.json();
    if (!res.ok) return alert(data.error || 'Error al enviar');
    alert(`Mensaje de prueba enviado a +${data.to}`);
  } catch {
    alert('Error al enviar prueba');
  }
}

