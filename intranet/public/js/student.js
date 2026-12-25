const token = localStorage.getItem('dc_token');
if (!token) window.location.href = '/intranet';

const authHeaders = () => ({ 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' });
let dashboardData = null;
let activeGroupId = null;

// ==================== MODO OSCURO (AUTO DEL SISTEMA O ELEGIBLE) ====================
const systemDarkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

function getStudentThemeMode() {
  return localStorage.getItem('dc_theme_mode') || 'auto';
}

function applyStudentTheme() {
  const mode = getStudentThemeMode();
  const isDark = mode === 'dark' || (mode === 'auto' && systemDarkQuery && systemDarkQuery.matches);
  document.body.classList.toggle('theme-dark', Boolean(isDark));

  ['auto', 'light', 'dark'].forEach(m => {
    const btn = document.getElementById(`themeBtn-${m}`);
    if (btn) {
      btn.className = (m === mode)
        ? 'py-1.5 rounded-lg text-white bg-sky-500/35 shadow-sm transition'
        : 'py-1.5 rounded-lg text-slate-300 hover:text-white transition';
    }
  });

  const mobIcon = document.getElementById('mobileThemeIcon');
  if (mobIcon) {
    mobIcon.className = mode === 'dark'
      ? 'fa-solid fa-moon text-sky-300'
      : (mode === 'light' ? 'fa-solid fa-sun text-amber-300' : 'fa-solid fa-circle-half-stroke');
  }
}

function setStudentThemeMode(mode) {
  localStorage.setItem('dc_theme_mode', mode);
  applyStudentTheme();
}

function cycleStudentThemeMode() {
  const order = ['auto', 'light', 'dark'];
  const cur = getStudentThemeMode();
  const next = order[(order.indexOf(cur) + 1) % order.length];
  setStudentThemeMode(next);
  const labels = { auto: 'Tema automático (según tu equipo)', light: 'Modo claro activado', dark: 'Modo oscuro activado' };
  showToast(labels[next], 'info');
}

if (systemDarkQuery && systemDarkQuery.addEventListener) {
  systemDarkQuery.addEventListener('change', () => {
    if (getStudentThemeMode() === 'auto') applyStudentTheme();
  });
}
applyStudentTheme();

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

function logout() {
  localStorage.clear();
  window.location.href = '/intranet';
}

let activeStudentTab = 'materiales';
let isApplyingStudentRoute = false;

function buildStudentHash() {
  if (activeStudentTab === 'materiales' && selectedStudentMaterialId) {
    return `#materiales/tema/${selectedStudentMaterialId}`;
  }
  return `#${activeStudentTab}`;
}

function syncStudentUrl(push = true) {
  if (isApplyingStudentRoute) return;
  const targetHash = buildStudentHash();
  if (window.location.hash !== targetHash) {
    const state = { tab: activeStudentTab, materialId: selectedStudentMaterialId };
    if (push) history.pushState(state, '', targetHash);
    else history.replaceState(state, '', targetHash);
  }
}

function applyStudentRouteFromHash(hashStr) {
  const clean = (hashStr || '').replace(/^#/, '');
  const parts = clean.split('/').filter(Boolean);
  const validTabs = ['materiales', 'asistencia', 'companeros', 'mensajes', 'perfil'];
  const tab = validTabs.includes(parts[0]) ? parts[0] : 'materiales';
  const temaId = (parts[1] === 'tema' && parts[2]) ? Number(parts[2]) : null;

  isApplyingStudentRoute = true;
  try {
    switchStudentTab(tab, false);
    if (tab === 'materiales') {
      selectStudentMaterial(temaId, false);
    }
  } finally {
    isApplyingStudentRoute = false;
  }
}

window.addEventListener('popstate', () => {
  applyStudentRouteFromHash(window.location.hash);
});

function updateMobileStudentDockPill(tabName) {
  const container = document.getElementById('mobileStudentNavGrid');
  const activeBtn = document.getElementById(`mstab-${tabName}`);
  if (!container || !activeBtn) return;
  const pill = container.querySelector('.dock-pill');
  if (!pill || !activeBtn.offsetWidth) return;
  pill.style.width = `${activeBtn.offsetWidth}px`;
  pill.style.transform = `translate3d(${activeBtn.offsetLeft}px, 0, 0)`;
}

function switchStudentTab(tabName, pushHistory = true) {
  activeStudentTab = tabName;
  if (tabName === 'mensajes' && typeof loadStudentPeers === 'function') {
    loadStudentPeers();
  }
  ['materiales', 'asistencia', 'companeros', 'mensajes', 'perfil'].forEach(t => {
    const view = document.getElementById(`view-${t}`);
    if (view) {
      if (t === tabName) {
        view.classList.remove('hidden', 'section-enter');
        void view.offsetWidth;
        view.classList.add('section-enter');
        if (t === 'companeros') {
          requestAnimationFrame(() => updateCommunityPill());
        }
      } else {
        view.classList.add('hidden');
        view.classList.remove('section-enter');
      }
    }
    const btn = document.getElementById(`stab-${t}`);
    if (btn) {
      btn.className = (t === tabName)
        ? "stab-btn sidebar-item sidebar-item-active w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-left"
        : "stab-btn sidebar-item w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-left";
    }
    const mbtn = document.getElementById(`mstab-${t}`);
    if (mbtn) {
      mbtn.className = (t === tabName)
        ? "mstab-btn dock-btn flex flex-col items-center justify-center gap-0.5 text-white font-bold text-[10px]"
        : "mstab-btn dock-btn flex flex-col items-center justify-center gap-0.5 text-[#64748b] font-medium text-[10px]";
    }
    const svbtn = document.getElementById(`svtab-${t}`);
    if (svbtn) {
      svbtn.classList.toggle('is-active', t === tabName);
    }
  });
  updateMobileStudentDockPill(tabName);
  syncStudentUrl(pushHistory);
  const mainEl = document.querySelector('main');
  if (mainEl) mainEl.scrollTo({ top: 0, behavior: 'auto' });
  if (window.innerWidth < 768) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

window.addEventListener('DOMContentLoaded', () => {
  requestAnimationFrame(() => updateMobileStudentDockPill(activeStudentTab));
});

window.addEventListener('resize', () => {
  updateMobileStudentDockPill(activeStudentTab);
});

// openPdfModal, closePdfModal, openImageModal, closeImageModal y openMediaStudio provienen de media-viewer.js

function getYouTubeEmbedUrl(url) {
  if (!url) return null;
  const match = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return match ? `https://www.youtube.com/embed/${match[1]}` : null;
}

// ==================== METRÓNOMO Y TONOS ====================
let audioCtx = null;
let metroTimer = null;
let metroRunning = false;
let metroBeatIndex = 0;

function ensureAudioCtx() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
}

function toggleMetronomeDrawer() {
  document.getElementById('metronomeDrawer').classList.toggle('hidden');
}

function playClickSound(isAccent) {
  ensureAudioCtx();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'triangle';
  osc.frequency.value = isAccent ? 1050 : 750;
  gain.gain.setValueAtTime(isAccent ? 0.35 : 0.2, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.06);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + 0.065);

  const led = document.getElementById('metroBeatLed');
  led.className = isAccent
    ? 'w-4 h-4 rounded-full bg-amber-600 scale-125 transition-transform duration-75'
    : 'w-4 h-4 rounded-full bg-emerald-500 scale-110 transition-transform duration-75';
  setTimeout(() => {
    led.className = 'w-4 h-4 rounded-full bg-black/15 transition-transform duration-75';
  }, 90);
}

function toggleMetronome() {
  const btn = document.getElementById('btnToggleMetro');
  if (metroRunning) {
    clearInterval(metroTimer);
    metroRunning = false;
    btn.innerHTML = '<i class="fa-solid fa-play"></i> Iniciar';
    btn.className = 'px-4 py-1.5 rounded-full bg-[#1d1d1f] hover:bg-black text-white text-xs font-semibold inline-flex items-center gap-1.5 transition';
  } else {
    const bpm = Math.max(35, Math.min(240, parseInt(document.getElementById('metroBpmInput').value, 10) || 100));
    const beats = parseInt(document.getElementById('metroBeatsSelect').value, 10) || 4;
    metroBeatIndex = 0;
    metroRunning = true;
    btn.innerHTML = '<i class="fa-solid fa-stop"></i> Detener';
    btn.className = 'px-4 py-1.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition';

    playClickSound(true);
    metroBeatIndex = 1;
    metroTimer = setInterval(() => {
      playClickSound(metroBeatIndex % beats === 0);
      metroBeatIndex++;
    }, (60 / bpm) * 1000);
  }
}

function adjustBpm(delta) {
  const inp = document.getElementById('metroBpmInput');
  const next = Math.max(35, Math.min(240, (parseInt(inp.value, 10) || 100) + delta));
  inp.value = next;
  if (metroRunning) {
    toggleMetronome();
    toggleMetronome();
  }
}

function updateMetronomeBpm() {
  if (metroRunning) {
    toggleMetronome();
    toggleMetronome();
  }
}

function playReferenceTone(freq) {
  ensureAudioCtx();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.001, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.28, audioCtx.currentTime + 0.08);
  gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 2.4);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + 2.5);
}

// ==================== CONTROLES DE ENSAYO POR PISTA MP3 ====================
const abLoops = {};

function formatSecs(sec) {
  if (!isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function getPracticeMediaEl(fileId) {
  return document.getElementById(`audio-${fileId}`) || document.getElementById(`video-${fileId}`);
}

function setTrackSpeed(fileId, rate, btnEl) {
  const media = getPracticeMediaEl(fileId);
  if (!media) return;
  media.playbackRate = rate;
  const group = btnEl.parentElement;
  group.querySelectorAll('.speed-btn').forEach(b => {
    b.className = 'speed-btn px-2 py-1.5 sm:py-0.5 rounded-lg sm:rounded-md bg-white text-[#6e6e73] hover:text-[#1d1d1f] text-[10px] font-bold border border-black/10 transition';
  });
  btnEl.className = 'speed-btn px-2 py-1.5 sm:py-0.5 rounded-lg sm:rounded-md bg-[#0071e3] text-white text-[10px] font-bold border border-[#0071e3] transition';
}

function setLoopPoint(fileId, point) {
  const media = getPracticeMediaEl(fileId);
  if (!media) return;
  if (!abLoops[fileId]) abLoops[fileId] = { a: null, b: null, active: false };
  const st = abLoops[fileId];

  if (point === 'A') {
    st.a = media.currentTime;
    if (st.b !== null && st.b <= st.a) st.b = null;
  } else if (point === 'B') {
    if (st.a === null) st.a = 0;
    st.b = media.currentTime;
    if (st.b > st.a + 0.2) {
      st.active = true;
      media.currentTime = st.a;
      media.play();
    }
  }
  updateLoopBadge(fileId);
}

function clearLoopPoints(fileId) {
  abLoops[fileId] = { a: null, b: null, active: false };
  updateLoopBadge(fileId);
}

function updateLoopBadge(fileId) {
  const label = document.getElementById(`loopLabel-${fileId}`);
  if (!label) return;
  const st = abLoops[fileId];
  if (!st || (st.a === null && st.b === null)) {
    label.innerText = 'Bucle: desactivado';
    label.className = 'text-[10px] text-[#6e6e73]';
  } else if (st.a !== null && st.b === null) {
    label.innerText = `Punto A: ${formatSecs(st.a)} (marca B)`;
    label.className = 'text-[10px] font-semibold text-amber-700';
  } else {
    label.innerText = `Bucle activo: ${formatSecs(st.a)} → ${formatSecs(st.b)}`;
    label.className = 'text-[10px] font-bold text-purple-700';
  }
}

function handleAudioTimeUpdate(fileId) {
  const st = abLoops[fileId];
  if (!st || !st.active || st.a === null || st.b === null) return;
  const media = getPracticeMediaEl(fileId);
  if (media && media.currentTime >= st.b) {
    media.currentTime = st.a;
  }
}

function skipTrackSeconds(fileId, delta) {
  const media = getPracticeMediaEl(fileId);
  if (!media) return;
  media.currentTime = Math.max(0, Math.min(media.duration || 9999, media.currentTime + delta));
}

function updateAvatarDisplays(avatarFile) {
  const hasAvatar = Boolean(avatarFile);
  const url = hasAvatar ? `/intranet/api/avatars/${avatarFile}?t=${Date.now()}` : '';

  ['navAvatarImg', 'heroAvatarImg', 'profileAvatarPreview'].forEach(id => {
    const img = document.getElementById(id);
    if (hasAvatar) {
      img.src = url;
      img.classList.remove('hidden');
    } else {
      img.classList.add('hidden');
    }
  });

  ['navAvatarFallback', 'heroAvatarFallback', 'profileAvatarPlaceholder'].forEach(id => {
    document.getElementById(id).classList.toggle('hidden', hasAvatar);
  });
}

function cleanStudentFileName(str) {
  if (!str) return '';
  try {
    return decodeURIComponent(escape(str));
  } catch {
    return str;
  }
}

function renderStudentFile(f, opts = {}) {
  const fileUrl = `/intranet/api/files/${f.file_name}?token=${token}`;
  const cleanOrig = cleanStudentFileName(f.original_name || 'Archivo');
  const dlUrl = `${fileUrl}&download=1&name=${encodeURIComponent(cleanOrig)}`;
  const safeTitle = `${f.label} — ${cleanOrig}`.replace(/'/g, "\\'");
  const isImg = f.file_type === 'image' || /\.(jpg|jpeg|png|webp|gif)$/i.test(cleanOrig);
  const hideLabel = Boolean(opts && opts.hideLabel);

  if (f.file_type === 'pdf') {
    return `
      <div class="dc-file-row flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0 flex-1">
          <div class="w-9 h-9 rounded-lg bg-red-500/10 text-red-700 flex items-center justify-center text-sm shrink-0">
            <i class="fa-solid fa-file-pdf"></i>
          </div>
          <div class="min-w-0">
            ${!hideLabel ? `<span class="font-mono-tech text-[11px] font-semibold text-[#6e6e73] block truncate">${f.label}</span>` : ''}
            <p class="text-xs sm:text-sm font-semibold text-[#1d1d1f] break-words leading-snug">${cleanOrig}</p>
          </div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" onclick="openPdfModal('${fileUrl}', '${safeTitle}')"
            class="btn-interactive px-3.5 py-2 rounded-full bg-[#0b1120] hover:bg-[#0062d6] text-white text-xs font-semibold transition inline-flex items-center gap-1.5">
            <i class="fa-solid fa-book-open-reader"></i>
            <span>Abrir PDF</span>
          </button>
          <a href="${dlUrl}" download="${cleanOrig}"
            class="w-9 h-9 rounded-full border border-black/10 bg-white hover:bg-[#f5f5f7] text-[#1d1d1f] text-xs font-semibold inline-flex items-center justify-center transition" title="Descargar">
            <i class="fa-solid fa-download"></i>
          </a>
        </div>
      </div>
    `;
  } else if (isImg) {
    return `
      <div class="dc-file-row flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0 flex-1">
          <img src="${fileUrl}" alt="" class="w-10 h-10 rounded-lg object-cover border border-black/10 shrink-0">
          <div class="min-w-0">
            ${!hideLabel ? `<span class="font-mono-tech text-[11px] font-semibold text-[#0071e3] block truncate">${f.label}</span>` : ''}
            <p class="text-xs sm:text-sm font-semibold text-[#1d1d1f] break-words leading-snug">${cleanOrig}</p>
          </div>
        </div>
        <div class="flex items-center gap-1.5 shrink-0">
          <button type="button" onclick="openImageModal('${fileUrl}', '${safeTitle}')"
            class="btn-interactive px-3.5 py-2 rounded-full bg-[#0b1120] hover:bg-[#0062d6] text-white text-xs font-semibold transition">
            <i class="fa-solid fa-magnifying-glass-plus mr-1"></i> Ver Imagen
          </button>
          <a href="${dlUrl}" download="${cleanOrig}"
            class="w-9 h-9 rounded-full border border-black/10 bg-white hover:bg-[#f5f5f7] text-[#1d1d1f] text-xs font-semibold inline-flex items-center justify-center transition" title="Descargar">
            <i class="fa-solid fa-download"></i>
          </a>
        </div>
      </div>
    `;
  } else if (f.file_type === 'audio') {
    return `
      <div class="dc-file-row space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <i class="fa-solid fa-headphones text-[#0f766e] text-xs shrink-0"></i>
            <span class="text-xs sm:text-sm font-semibold text-[#1d1d1f] truncate">${cleanOrig}</span>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            ${!hideLabel ? `<span class="font-mono-tech text-[11px] text-[#6e6e73]">${f.label}</span>` : ''}
            <a href="${dlUrl}" download="${cleanOrig}" class="text-xs text-[#0071e3] font-semibold hover:underline shrink-0">
              <i class="fa-solid fa-download mr-0.5"></i> MP3
            </a>
          </div>
        </div>

        <audio id="audio-${f.id}" controls preload="metadata" src="${fileUrl}"
          ontimeupdate="handleAudioTimeUpdate(${f.id})" class="w-full h-9"></audio>

        <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div class="flex flex-wrap items-center gap-1">
            <span class="font-mono-tech text-[11px] font-semibold text-[#6e6e73] mr-1">Velocidad:</span>
            <button type="button" onclick="setTrackSpeed(${f.id}, 0.65, this)" class="speed-btn px-2.5 py-1 sm:py-0.5 rounded-lg bg-white text-[#6e6e73] hover:text-[#1d1d1f] text-[11px] font-bold border border-black/10">0.65x</button>
            <button type="button" onclick="setTrackSpeed(${f.id}, 0.8, this)" class="speed-btn px-2.5 py-1 sm:py-0.5 rounded-lg bg-white text-[#6e6e73] hover:text-[#1d1d1f] text-[11px] font-bold border border-black/10">0.8x</button>
            <button type="button" onclick="setTrackSpeed(${f.id}, 1.0, this)" class="speed-btn px-2.5 py-1 sm:py-0.5 rounded-lg bg-[#0071e3] text-white text-[11px] font-bold border border-[#0071e3]">1.0x</button>
            <button type="button" onclick="skipTrackSeconds(${f.id}, -5)" class="ml-1 px-2.5 py-1 sm:py-0.5 rounded-lg bg-white hover:bg-black/5 text-[#1d1d1f] text-[11px] font-semibold border border-black/10" title="Retroceder 5 segundos">-5s</button>
            <button type="button" onclick="skipTrackSeconds(${f.id}, 5)" class="px-2.5 py-1 sm:py-0.5 rounded-lg bg-white hover:bg-black/5 text-[#1d1d1f] text-[11px] font-semibold border border-black/10" title="Adelantar 5 segundos">+5s</button>
          </div>

          <div class="flex flex-wrap items-center gap-1.5">
            <span id="loopLabel-${f.id}" class="font-mono-tech text-[11px] text-[#6e6e73]">Bucle: desactivado</span>
            <button type="button" onclick="setLoopPoint(${f.id}, 'A')" class="px-2.5 py-1 sm:py-0.5 rounded-lg bg-white border border-black/10 hover:bg-black/5 text-[#1d1d1f] text-[11px] font-bold">Marcar A</button>
            <button type="button" onclick="setLoopPoint(${f.id}, 'B')" class="px-2.5 py-1 sm:py-0.5 rounded-lg bg-[#0f766e] hover:bg-[#115e59] text-white text-[11px] font-bold">Marcar B</button>
            <button type="button" onclick="clearLoopPoints(${f.id})" class="px-2.5 py-1 sm:py-0.5 rounded-lg bg-black/5 hover:bg-black/10 text-[#6e6e73] text-[11px] font-semibold">Quitar</button>
          </div>
        </div>
      </div>
    `;
  } else if (f.file_type === 'video' || /\.(mp4|mov|webm|m4v)$/i.test(cleanOrig)) {
    return `
      <div class="dc-file-row space-y-2.5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <i class="fa-solid fa-film text-[#0f766e] text-xs shrink-0"></i>
            <span class="text-xs sm:text-sm font-semibold text-[#1d1d1f] truncate">${cleanOrig}</span>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            ${!hideLabel ? `<span class="font-mono-tech text-[11px] text-[#6e6e73]">${f.label}</span>` : ''}
            <a href="${dlUrl}" download="${cleanOrig}" class="text-xs text-[#0071e3] font-semibold hover:underline shrink-0">
              <i class="fa-solid fa-download mr-0.5"></i> Descargar
            </a>
          </div>
        </div>

        <video id="video-${f.id}" controls playsinline preload="metadata" src="${fileUrl}"
          ontimeupdate="handleAudioTimeUpdate(${f.id})"
          class="w-full max-h-[420px] rounded-xl bg-black"></video>

        <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div class="flex flex-wrap items-center gap-1">
            <span class="font-mono-tech text-[11px] font-semibold text-[#6e6e73] mr-1">Velocidad:</span>
            <button type="button" onclick="setTrackSpeed(${f.id}, 0.5, this)" class="speed-btn px-2.5 py-1 sm:py-0.5 rounded-lg bg-white text-[#6e6e73] hover:text-[#1d1d1f] text-[11px] font-bold border border-black/10">0.5x</button>
            <button type="button" onclick="setTrackSpeed(${f.id}, 0.75, this)" class="speed-btn px-2.5 py-1 sm:py-0.5 rounded-lg bg-white text-[#6e6e73] hover:text-[#1d1d1f] text-[11px] font-bold border border-black/10">0.75x</button>
            <button type="button" onclick="setTrackSpeed(${f.id}, 1.0, this)" class="speed-btn px-2.5 py-1 sm:py-0.5 rounded-lg bg-[#0071e3] text-white text-[11px] font-bold border border-[#0071e3]">1.0x</button>
            <button type="button" onclick="skipTrackSeconds(${f.id}, -5)" class="ml-1 px-2.5 py-1 sm:py-0.5 rounded-lg bg-white hover:bg-black/5 text-[#1d1d1f] text-[11px] font-semibold border border-black/10" title="Retroceder 5 segundos">-5s</button>
            <button type="button" onclick="skipTrackSeconds(${f.id}, 5)" class="px-2.5 py-1 sm:py-0.5 rounded-lg bg-white hover:bg-black/5 text-[#1d1d1f] text-[11px] font-semibold border border-black/10" title="Adelantar 5 segundos">+5s</button>
          </div>

          <div class="flex flex-wrap items-center gap-1.5">
            <span id="loopLabel-${f.id}" class="font-mono-tech text-[11px] text-[#6e6e73]">Bucle: desactivado</span>
            <button type="button" onclick="setLoopPoint(${f.id}, 'A')" class="px-2.5 py-1 sm:py-0.5 rounded-lg bg-white border border-black/10 hover:bg-black/5 text-[#1d1d1f] text-[11px] font-bold">Marcar A</button>
            <button type="button" onclick="setLoopPoint(${f.id}, 'B')" class="px-2.5 py-1 sm:py-0.5 rounded-lg bg-[#0f766e] hover:bg-[#115e59] text-white text-[11px] font-bold">Marcar B</button>
            <button type="button" onclick="clearLoopPoints(${f.id})" class="px-2.5 py-1 sm:py-0.5 rounded-lg bg-black/5 hover:bg-black/10 text-[#6e6e73] text-[11px] font-semibold">Quitar</button>
          </div>
        </div>
      </div>
    `;
  } else {
    return `
      <div class="dc-file-row flex items-center justify-between gap-2">
        <span class="text-xs font-medium text-[#1d1d1f] truncate">${!hideLabel ? `<strong class="text-[#0071e3]">[${f.label}]</strong> ` : ''}${cleanOrig}</span>
        <a href="${dlUrl}" download="${cleanOrig}" class="px-3.5 py-1.5 rounded-full bg-[#0b1120] hover:bg-[#0062d6] text-white text-xs font-semibold shrink-0">
          Descargar
        </a>
      </div>
    `;
  }
}

function renderSingleNoteBubble(n) {
  const isTeacherReply = n.sender_role === 'admin' || n.sender_role === 'teacher';
  const isPersonal = n.note_type === 'personal';

  if (isTeacherReply) {
    return `
      <div class="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs space-y-1">
        <div class="flex items-center justify-between">
          <span class="font-bold text-emerald-800"><i class="fa-solid fa-chalkboard-user mr-1"></i>Respuesta de ${n.sender_name}</span>
          <span class="text-[10px] text-emerald-700">${new Date(n.created_at).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}</span>
        </div>
        <p class="text-[#1d1d1f] leading-relaxed">${n.content}</p>
      </div>
    `;
  }

  return `
    <div class="p-3 rounded-xl ${isPersonal ? 'bg-amber-500/10 border border-amber-500/20' : 'bg-[#0071e3]/[0.07] border border-[#0071e3]/20'} text-xs flex items-start justify-between gap-2">
      <div class="space-y-1">
        <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${isPersonal ? 'bg-amber-500/20 text-amber-900' : 'bg-[#0071e3]/15 text-[#0071e3]'}">
          ${isPersonal ? 'Apunte personal' : 'Consulta enviada al profesor'}
        </span>
        <p class="text-[#1d1d1f] leading-relaxed">${n.content}</p>
      </div>
      <button type="button" onclick="deleteStudentNote(${n.id})" class="text-[#6e6e73] hover:text-red-600 text-xs p-1" title="Eliminar">
        <i class="fa-solid fa-trash"></i>
      </button>
    </div>
  `;
}

const selectedStudentSongLabel = {};

function normalizeInstrumentMatch(stuInst, availableLabels) {
  if (!stuInst || !availableLabels.length) return availableLabels[0] || 'General (Canción completa)';
  const low = stuInst.toLowerCase();
  const exact = availableLabels.find(l => l.toLowerCase() === low);
  if (exact) return exact;
  const partial = availableLabels.find(l => {
    const ll = l.toLowerCase();
    if (low.includes('guitarra') && ll.includes('guitarra')) return true;
    if (low.includes('bajo') && ll.includes('bajo')) return true;
    if (low.includes('piano') && ll.includes('piano')) return true;
    if (low.includes('bater') && ll.includes('bater')) return true;
    if (low.includes('sax') && ll.includes('sax')) return true;
    if (low.includes('flauta') && ll.includes('flauta')) return true;
    if ((low.includes('viol') || low.includes('cello')) && (ll.includes('cuerdas') || ll.includes(low))) return true;
    return ll.includes(low) || low.includes(ll);
  });
  return partial || availableLabels[0];
}

function selectStudentSongLabel(matId, label) {
  selectedStudentSongLabel[matId] = label;
  const mat = (dashboardData.materials || []).find(item => Number(item.id) === Number(matId));
  if (!mat) return;
  const stage = document.getElementById(`stuSolStage-${matId}`);
  const side = document.getElementById(`stuSolSidebar-${matId}`);
  if (stage) stage.innerHTML = renderStudentSolStage(mat, label);
  if (side) side.innerHTML = renderStudentSolSidebar(mat, label);
}

function renderStudentSolSidebar(m, activeLabel) {
  const files = m.files || [];
  const labels = Array.from(new Set(files.map(f => f.label || 'General (Canción completa)')));
  if (!labels.length) labels.push('General (Canción completa)');

  return `
    <div class="space-y-2">
      <span class="block font-mono-tech text-[11px] font-semibold text-[#6e6e73]">PISTA / PARTE</span>
      <div class="flex flex-row lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0">
        ${labels.map(lbl => {
          const isAct = lbl === activeLabel;
          return `
            <button type="button" onclick="selectStudentSongLabel(${m.id}, '${lbl.replace(/'/g, "\\'")}')"
              class="shrink-0 text-left px-3.5 py-2.5 rounded-xl text-xs font-semibold transition flex items-center justify-between gap-2 ${
                isAct
                  ? 'bg-[#0f766e] text-white'
                  : 'bg-[#f5f5f7] hover:bg-black/[0.05] text-[#1d1d1f] border border-black/[0.08]'
              }">
              <span class="truncate">${lbl}</span>
              <i class="fa-solid fa-music text-[10px] ${isAct ? 'text-white/90' : 'text-[#0071e3]'} hidden lg:inline"></i>
            </button>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderStudentSolStage(m, activeLabel) {
  const ytEmbed = getYouTubeEmbedUrl(m.external_url);
  const matchingFiles = (m.files || []).filter(f => (f.label || 'General (Canción completa)') === activeLabel);

  return `
    <div class="space-y-4">
      ${ytEmbed ? `
        <div class="aspect-video w-full rounded-xl overflow-hidden bg-black">
          <iframe src="${ytEmbed}" class="w-full h-full border-0" allowfullscreen></iframe>
        </div>
      ` : (m.external_url ? `
        <div>
          <a href="${m.external_url}" target="_blank"
            class="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/5 hover:bg-black/10 text-[#1d1d1f] text-xs font-medium transition">
            <i class="fa-solid fa-arrow-up-right-from-square"></i> Abrir enlace de referencia
          </a>
        </div>
      ` : '')}

      <div class="space-y-2">
        <div class="flex items-center justify-between gap-2">
          <span class="font-mono-tech text-[11px] font-semibold text-[#1d1d1f] truncate">${activeLabel}</span>
          <span class="font-mono-tech text-[11px] text-[#6e6e73] shrink-0">${matchingFiles.length} archivo(s)</span>
        </div>
        ${matchingFiles.length
          ? `<div class="dc-file-index">${matchingFiles.map(f => renderStudentFile(f, { hideLabel: true })).join('')}</div>`
          : '<p class="text-xs text-[#6e6e73] py-2 border-t border-black/10">No hay archivos cargados para esta sección todavía.</p>'
        }
      </div>
    </div>
  `;
}


function countStudentVisualMarks(annJson, targetFileKey = '') {
  if (!annJson) return 0;
  try {
    const obj = typeof annJson === 'string' ? JSON.parse(annJson) : annJson;
    let total = 0;
    Object.entries(obj || {}).forEach(([k, e]) => {
      if (targetFileKey && k !== targetFileKey && !k.startsWith(`${targetFileKey}::p`)) return;
      if (Array.isArray(e)) total += e.length;
      else if (e && Array.isArray(e.shapes)) total += e.shapes.length;
    });
    return total;
  } catch {
    return 0;
  }
}

function openStudentSubmissionStudio(matId, startIdx = 0, preferSplit = false) {
  const m = (dashboardData && dashboardData.materials || []).find(x => Number(x.id) === Number(matId));
  if (!m || !m.submission) return;
  const sub = m.submission;
  const sFiles = (sub.files && sub.files.length)
    ? sub.files
    : (sub.file_name ? [{ id: sub.id, file_name: sub.file_name, original_name: sub.original_name, file_type: (sub.original_name || '').toLowerCase().endsWith('.pdf') ? 'pdf' : 'image' }] : []);
  if (!sFiles.length) return;

  const stuItems = sFiles.map((sf, idx) => {
    const cleanOrig = cleanStudentFileName(sf.original_name || `Evidencia_${idx + 1}`);
    const isPdf = sf.file_type === 'pdf' || /\.pdf$/i.test(cleanOrig);
    return {
      fileKey: sf.file_name,
      url: `/intranet/api/files/${sf.file_name}?token=${token}`,
      title: cleanOrig,
      downloadName: cleanOrig,
      type: isPdf ? 'pdf' : 'image',
      badge: `Tu entrega (${idx + 1}/${sFiles.length})`
    };
  });

  const refItems = (m.files || [])
    .filter(f => f.file_type === 'pdf' || f.file_type === 'image' || /\.(pdf|jpg|jpeg|png|webp|gif)$/i.test(f.original_name || ''))
    .map(f => {
      const cleanOrig = cleanStudentFileName(f.original_name || 'Material');
      const isPdf = f.file_type === 'pdf' || /\.pdf$/i.test(cleanOrig);
      return {
        fileKey: f.file_name,
        url: `/intranet/api/files/${f.file_name}?token=${token}`,
        title: `${f.label ? `${f.label} — ` : ''}${cleanOrig}`,
        downloadName: cleanOrig,
        type: isPdf ? 'pdf' : 'image',
        badge: 'Material del Profesor'
      };
    });

  openMediaStudio({
    headerTitle: `${m.title} — Mi tarea entregada`,
    items: stuItems,
    startIndex: startIdx,
    referenceItems: refItems,
    splitDefault: Boolean(preferSplit && refItems.length > 0),
    annotationsMap: sub.annotations_json || '{}'
  });
}

function getStudentGradeInfo(rawScore) {
  const n = parseFloat(rawScore);
  if (isNaN(n) || n < 0 || n > 20) return null;
  if (n >= 18) return { letter: 'AD', label: 'Excelente / Logro destacado', cls: 'bg-emerald-600 text-white', trophy: true };
  if (n >= 14) return { letter: 'A', label: 'Bueno / Logro esperado', cls: 'bg-emerald-500 text-white', trophy: false };
  if (n >= 11) return { letter: 'B', label: 'Regular / En proceso', cls: 'bg-amber-400 text-amber-950', trophy: false };
  return { letter: 'C', label: 'Deficiente / En inicio', cls: 'bg-red-600 text-white', trophy: false };
}

const pendingResolutionFiles = {};
const pendingResolutionUrls = {};
const activeResolutionUploads = {};
let recTargetMaterialId = null;
let recMediaStream = null;
let recMediaRecorder = null;
let recChunks = [];
let recTimerInterval = null;
let recStartTime = 0;
let recRecordedBlob = null;

function formatBytesHuman(bytes) {
  if (!bytes) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function isVideoFileObj(file) {
  const n = (file?.name || '').toLowerCase();
  const t = (file?.type || '').toLowerCase();
  return t.startsWith('video/') || /\.(mp4|mov|webm|m4v)$/.test(n);
}

function isImageFileObj(file) {
  const n = (file?.name || '').toLowerCase();
  const t = (file?.type || '').toLowerCase();
  return t.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif)$/.test(n);
}

function revokePendingUrls(materialId) {
  (pendingResolutionUrls[materialId] || []).forEach(u => { try { URL.revokeObjectURL(u); } catch {} });
  pendingResolutionUrls[materialId] = [];
}

function addFilesToResolutionQueue(materialId, newFiles) {
  if (!pendingResolutionFiles[materialId]) pendingResolutionFiles[materialId] = [];
  const queue = pendingResolutionFiles[materialId];
  let added = 0;
  for (const f of newFiles) {
    if (queue.length >= 8) {
      showToast('Máximo 8 archivos por entrega', 'error');
      break;
    }
    queue.push(f);
    added++;
  }
  if (added) renderResolutionQueuePreview(materialId);
}

function removePendingResolutionFile(materialId, idx) {
  const queue = pendingResolutionFiles[materialId];
  if (!queue) return;
  queue.splice(idx, 1);
  renderResolutionQueuePreview(materialId);
}

function clearPendingResolutionFiles(materialId) {
  pendingResolutionFiles[materialId] = [];
  renderResolutionQueuePreview(materialId);
}

function renderResolutionQueuePreview(materialId) {
  const previewEl = document.getElementById(`resSelectedPreview-${materialId}`);
  const btn = document.getElementById(`resSubmitBtn-${materialId}`);
  if (!previewEl) return;

  revokePendingUrls(materialId);
  const files = pendingResolutionFiles[materialId] || [];
  if (!files.length) {
    previewEl.classList.add('hidden');
    previewEl.innerHTML = '';
    if (btn) btn.classList.remove('ring-2', 'ring-[#0071e3]/30');
    return;
  }

  const urls = [];
  const cards = files.map((f, idx) => {
    const isVid = isVideoFileObj(f);
    const isImg = isImageFileObj(f);
    const sizeStr = formatBytesHuman(f.size);
    const safeName = (f.name || 'archivo').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    let thumbHtml = '';
    if (isImg) {
      const objUrl = URL.createObjectURL(f);
      urls.push(objUrl);
      thumbHtml = `<img src="${objUrl}" alt="${safeName}" onclick="openImageModal('${objUrl}', '${safeName}')"
        class="w-12 h-12 rounded-lg object-cover border border-black/10 cursor-pointer shrink-0">`;
    } else if (isVid) {
      const objUrl = URL.createObjectURL(f);
      urls.push(objUrl);
      thumbHtml = `<video src="${objUrl}" muted playsinline preload="metadata"
        class="w-12 h-12 rounded-lg object-cover bg-black border border-black/10 shrink-0"></video>`;
    } else {
      thumbHtml = `<div class="w-12 h-12 rounded-lg bg-red-500/10 text-red-600 flex items-center justify-center shrink-0"><i class="fa-solid fa-file-pdf text-base"></i></div>`;
    }

    return `
      <div class="flex items-center justify-between gap-2.5 p-2 rounded-xl bg-white border border-[#0071e3]/20 text-xs">
        <div class="flex items-center gap-2.5 min-w-0">
          ${thumbHtml}
          <div class="min-w-0">
            <span class="block truncate font-semibold text-[#1d1d1f]">${safeName}</span>
            <span class="block text-[11px] text-[#6e6e73]">${isVid ? 'Video' : (isImg ? 'Imagen' : 'PDF')} · ${sizeStr}</span>
          </div>
        </div>
        <button type="button" onclick="removePendingResolutionFile(${materialId}, ${idx})"
          title="Quitar archivo" aria-label="Quitar archivo"
          class="w-7 h-7 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-700 flex items-center justify-center shrink-0 transition">
          <i class="fa-solid fa-xmark text-xs"></i>
        </button>
      </div>
    `;
  }).join('');

  pendingResolutionUrls[materialId] = urls;
  const clearBtn = files.length > 1
    ? `<div class="flex items-center justify-between text-[11px] px-1 pt-0.5"><span class="font-semibold text-[#475569]">${files.length} archivo(s) listos</span><button type="button" onclick="clearPendingResolutionFiles(${materialId})" class="font-bold text-rose-600 hover:underline">Limpiar todo</button></div>`
    : '';
  previewEl.innerHTML = clearBtn + cards;
  previewEl.classList.remove('hidden');
  if (btn) btn.classList.add('ring-2', 'ring-[#0071e3]/30');
}

function onResolutionFilesSelected(materialId, inputId) {
  const inp = document.getElementById(inputId || `resFile-${materialId}`);
  if (!inp || !inp.files || !inp.files.length) return;
  addFilesToResolutionQueue(materialId, Array.from(inp.files));
  inp.value = '';
}

function cancelResolutionUpload(materialId) {
  const xhr = activeResolutionUploads[materialId];
  if (xhr) {
    xhr.abort();
    delete activeResolutionUploads[materialId];
  }
}

function uploadResolution(materialId) {
  const files = pendingResolutionFiles[materialId] || [];
  const statusEl = document.getElementById(`resStatus-${materialId}`);
  const submitBtn = document.getElementById(`resSubmitBtn-${materialId}`);
  const progWrap = document.getElementById(`resUploadProgressWrap-${materialId}`);
  const progBar = document.getElementById(`resUploadProgressBar-${materialId}`);
  const progText = document.getElementById(`resUploadProgressText-${materialId}`);

  if (!files.length) {
    showToast('Adjunta al menos un archivo, foto o video (máximo 8)', 'error');
    return;
  }

  const fd = new FormData();
  files.forEach(file => fd.append('resolutions', file));

  if (submitBtn) submitBtn.disabled = true;
  if (progWrap) progWrap.classList.remove('hidden');
  if (progBar) progBar.style.width = '0%';
  if (progText) progText.innerText = 'Iniciando subida... 0%';
  if (statusEl) statusEl.innerText = '';

  const xhr = new XMLHttpRequest();
  activeResolutionUploads[materialId] = xhr;

  xhr.upload.onprogress = (e) => {
    if (!e.lengthComputable) return;
    const pct = Math.min(99, Math.round((e.loaded / e.total) * 100));
    if (progBar) progBar.style.width = `${pct}%`;
    if (progText) progText.innerText = `Subiendo ${pct}% · ${formatBytesHuman(e.loaded)} / ${formatBytesHuman(e.total)}`;
  };

  xhr.onload = () => {
    delete activeResolutionUploads[materialId];
    if (submitBtn) submitBtn.disabled = false;
    if (xhr.status >= 200 && xhr.status < 300) {
      if (progBar) progBar.style.width = '100%';
      if (progText) progText.innerText = '100% · ¡Enviado!';
      pendingResolutionFiles[materialId] = [];
      revokePendingUrls(materialId);
      showToast('Resolución enviada correctamente', 'success');
      loadStudentPortal(activeGroupId);
    } else {
      if (progWrap) progWrap.classList.add('hidden');
      let errMsg = 'Error subiendo resolución';
      try { errMsg = JSON.parse(xhr.responseText || '{}').error || errMsg; } catch {}
      showToast(errMsg, 'error');
    }
  };

  xhr.onerror = () => {
    delete activeResolutionUploads[materialId];
    if (submitBtn) submitBtn.disabled = false;
    if (progWrap) progWrap.classList.add('hidden');
    showToast('Error de red al subir los archivos', 'error');
  };

  xhr.onabort = () => {
    delete activeResolutionUploads[materialId];
    if (submitBtn) submitBtn.disabled = false;
    if (progWrap) progWrap.classList.add('hidden');
    showToast('Subida cancelada', 'info');
  };

  xhr.open('POST', `/intranet/api/student/materials/${materialId}/submission`);
  xhr.setRequestHeader('Authorization', `Bearer ${token}`);
  xhr.send(fd);
}

async function openVideoRecorderModal(materialId) {
  recTargetMaterialId = materialId;
  recRecordedBlob = null;
  const modal = document.getElementById('studentVideoRecorderModal');
  if (!modal || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
    document.getElementById(`resCamVideo-${materialId}`)?.click();
    return;
  }

  try {
    recMediaStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: true });
    const prev = document.getElementById('recVideoPreview');
    if (prev) {
      prev.srcObject = recMediaStream;
      prev.controls = false;
      prev.muted = true;
      prev.play().catch(() => {});
    }
    document.getElementById('btnRecStart')?.classList.remove('hidden');
    document.getElementById('btnRecStop')?.classList.add('hidden');
    document.getElementById('btnRecAttach')?.classList.add('hidden');
    document.getElementById('recVideoTimer')?.classList.add('hidden');
    document.getElementById('recVideoHint').innerText = 'Presiona Iniciar para grabar tu video de entrega.';
    modal.classList.remove('hidden');
  } catch {
    showToast('Abriendo cámara del dispositivo...', 'info');
    document.getElementById(`resCamVideo-${materialId}`)?.click();
  }
}

function startInAppVideoRecording() {
  if (!recMediaStream) return;
  recChunks = [];
  recRecordedBlob = null;
  const mime = ['video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m)) || '';
  recMediaRecorder = mime ? new MediaRecorder(recMediaStream, { mimeType: mime }) : new MediaRecorder(recMediaStream);
  recMediaRecorder.ondataavailable = (e) => { if (e.data && e.data.size > 0) recChunks.push(e.data); };
  recMediaRecorder.onstop = () => {
    const type = recMediaRecorder.mimeType || 'video/webm';
    recRecordedBlob = new Blob(recChunks, { type });
    const prev = document.getElementById('recVideoPreview');
    if (prev) {
      prev.srcObject = null;
      prev.src = URL.createObjectURL(recRecordedBlob);
      prev.muted = false;
      prev.controls = true;
    }
    document.getElementById('btnRecAttach')?.classList.remove('hidden');
    document.getElementById('recVideoHint').innerText = `Video listo (${formatBytesHuman(recRecordedBlob.size)}).`;
  };
  recMediaRecorder.start(250);
  recStartTime = Date.now();
  const timerEl = document.getElementById('recVideoTimer');
  if (timerEl) {
    timerEl.innerText = '00:00';
    timerEl.classList.remove('hidden');
    clearInterval(recTimerInterval);
    recTimerInterval = setInterval(() => {
      const sec = Math.floor((Date.now() - recStartTime) / 1000);
      timerEl.innerText = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
    }, 500);
  }
  document.getElementById('btnRecStart')?.classList.add('hidden');
  document.getElementById('btnRecStop')?.classList.remove('hidden');
  document.getElementById('btnRecAttach')?.classList.add('hidden');
}

function stopInAppVideoRecording() {
  clearInterval(recTimerInterval);
  if (recMediaRecorder && recMediaRecorder.state !== 'inactive') recMediaRecorder.stop();
  document.getElementById('btnRecStop')?.classList.add('hidden');
  document.getElementById('btnRecStart')?.classList.remove('hidden');
}

function attachRecordedVideo() {
  if (!recRecordedBlob || !recTargetMaterialId) return;
  const isMp4 = (recRecordedBlob.type || '').includes('mp4');
  const file = new File([recRecordedBlob], `video_entrega_${Date.now()}.${isMp4 ? 'mp4' : 'webm'}`, { type: recRecordedBlob.type || 'video/webm' });
  addFilesToResolutionQueue(recTargetMaterialId, [file]);
  closeVideoRecorderModal();
  showToast('Video agregado a tu entrega', 'success');
}

function closeVideoRecorderModal() {
  clearInterval(recTimerInterval);
  if (recMediaRecorder && recMediaRecorder.state !== 'inactive') {
    try { recMediaRecorder.stop(); } catch {}
  }
  if (recMediaStream) {
    recMediaStream.getTracks().forEach(t => t.stop());
    recMediaStream = null;
  }
  document.getElementById('studentVideoRecorderModal')?.classList.add('hidden');
}

function renderStudentSubmissionBox(m) {
  const isClassroomEval = (m.publish_format === 'classroom' || (dashboardData && dashboardData.student && dashboardData.student.category !== 'Sol Music'));
  const evalActive = (m.evaluation_enabled === undefined || m.evaluation_enabled === null) ? true : Boolean(Number(m.evaluation_enabled));
  if (!isClassroomEval || !evalActive) return '';

  const sub = m.submission;
  const gInfo = (sub && sub.grade_score !== null && sub.grade_score !== undefined) ? getStudentGradeInfo(sub.grade_score) : null;

  const statusBadge = gInfo
    ? `<span class="px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-700 text-[10px] font-bold">Calificada • ${sub.grade_score}/20</span>`
    : (sub
        ? `<span class="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 text-[10px] font-bold">Entregada</span>`
        : `<span class="px-2.5 py-0.5 rounded-full bg-black/[0.06] text-[#6e6e73] text-[10px] font-bold">Asignada</span>`);

  const totalVisualMarks = sub ? countStudentVisualMarks(sub.annotations_json) : 0;

  const visualFeedbackBanner = totalVisualMarks > 0
    ? `<div class="p-3 rounded-2xl bg-rose-500/[0.08] border border-rose-500/25 flex flex-wrap items-center justify-between gap-2 text-xs">
         <div class="flex items-center gap-2">
           <span class="w-7 h-7 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
             <i class="fa-solid fa-highlighter"></i>
           </span>
           <div>
             <p class="font-bold text-rose-800">Tu profesor marcó ${totalVisualMarks} corrección(es) sobre tu hoja</p>
             <p class="text-[11px] text-[#6e6e73]">Abre tu imagen para ver los errores encerrados y anotaciones.</p>
           </div>
         </div>
         <button type="button" onclick="openStudentSubmissionStudio(${m.id}, 0, false)"
           class="px-3.5 py-1.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition shrink-0">
           <i class="fa-solid fa-magnifying-glass-plus mr-1"></i>Ver correcciones en mi hoja
         </button>
       </div>`
    : '';

  const gradeHtml = gInfo
    ? `<div class="p-3.5 rounded-2xl bg-white border border-indigo-500/20 text-xs space-y-2 shadow-sm">
         <div class="flex flex-wrap items-center justify-between gap-2">
           <span class="font-bold text-[#1d1d1f]"><i class="fa-solid fa-award mr-1.5 text-indigo-600"></i>Calificación del docente</span>
           <div class="flex items-center gap-1.5">
             <span class="px-2.5 py-0.5 rounded-full bg-[#1d1d1f] text-white font-bold text-xs">${sub.grade_score} / 20</span>
             <span class="px-2.5 py-0.5 rounded-full font-bold text-xs inline-flex items-center gap-1 ${gInfo.cls}">
               ${gInfo.trophy ? '<i class="fa-solid fa-trophy"></i>' : ''}<span>${gInfo.letter} • ${gInfo.label}</span>
             </span>
           </div>
         </div>
         ${sub.feedback ? `<p class="text-[#424245] leading-relaxed bg-[#f5f5f7] p-2.5 rounded-xl mt-1">${sub.feedback}</p>` : ''}
         ${visualFeedbackBanner}
       </div>`
    : visualFeedbackBanner;

  const sFiles = sub
    ? ((sub.files && sub.files.length)
        ? sub.files
        : (sub.file_name ? [{ id: sub.id, file_name: sub.file_name, original_name: sub.original_name, file_type: (sub.original_name || '').toLowerCase().endsWith('.pdf') ? 'pdf' : 'image' }] : []))
    : [];

  const teacherViewableFiles = (m.files || []).filter(f => f.file_type === 'pdf' || f.file_type === 'image' || /\.(pdf|jpg|jpeg|png|webp|gif)$/i.test(f.original_name || ''));
  const teacherMaterialHtml = teacherViewableFiles.length
    ? `<div class="p-3 rounded-2xl bg-sky-500/[0.06] border border-sky-500/20 space-y-2">
         <p class="text-[11px] font-bold text-[#0071e3]"><i class="fa-solid fa-file-pdf mr-1"></i>Material entregado por el docente (${teacherViewableFiles.length})</p>
         <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
           ${teacherViewableFiles.map(tf => {
             const fUrl = `/intranet/api/files/${tf.file_name}?token=${token}`;
             const cName = cleanStudentFileName(tf.original_name || 'Material.pdf');
             const safeTitle = `${tf.label || 'Material'} — ${cName}`.replace(/'/g, "\\'");
             const isPdf = tf.file_type === 'pdf' || /\.pdf$/i.test(cName);
             const fn = isPdf ? `openPdfModal('${fUrl}', '${safeTitle}')` : `openImageModal('${fUrl}', '${safeTitle}')`;
             return `
               <button type="button" onclick="${fn}"
                 class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white hover:bg-[#f5f5f7] border border-sky-500/20 text-left text-xs transition">
                 <span class="flex items-center gap-2 min-w-0">
                   <i class="fa-solid ${isPdf ? 'fa-file-pdf text-red-600' : 'fa-image text-sky-600'} shrink-0"></i>
                   <span class="truncate font-semibold text-[#1d1d1f]">${cName}</span>
                 </span>
                 <span class="text-[10px] font-bold text-[#0071e3] shrink-0">Ver</span>
               </button>
             `;
           }).join('')}
         </div>
       </div>`
    : '';

  const currentFileHtml = sFiles.length
    ? `<div class="space-y-2">
         <div class="flex flex-wrap items-center justify-between gap-2">
           <p class="text-[11px] text-emerald-700 font-bold">
             <i class="fa-solid fa-circle-check mr-1"></i>Tarea entregada — Tu evidencia enviada (${sFiles.length})
           </p>
           ${teacherViewableFiles.length ? `
             <button type="button" onclick="openStudentSubmissionStudio(${m.id}, 0, true)"
               class="px-2.5 py-1 rounded-full bg-[#0071e3]/10 hover:bg-[#0071e3]/20 text-[#0071e3] text-[10px] font-bold">
               <i class="fa-solid fa-table-columns mr-1"></i>Comparar guía y mi tarea
             </button>
           ` : ''}
         </div>
         <div class="flex flex-wrap items-center gap-2">
           ${sFiles.map((sf, idx) => {
             const fUrl = `/intranet/api/files/${sf.file_name}?token=${token}`;
             const cName = cleanStudentFileName(sf.original_name || `Archivo ${idx + 1}`);
             const isPdf = sf.file_type === 'pdf' || /\.pdf$/i.test(cName);
             const isVideo = sf.file_type === 'video' || /\.(mp4|mov|webm|m4v)$/i.test(cName);
             const fMarks = sub ? countStudentVisualMarks(sub.annotations_json, sf.file_name) : 0;
             if (isVideo) {
               return `
                 <div class="w-full sm:w-[270px] rounded-xl bg-white border border-black/10 p-2 space-y-1.5">
                   <video src="${fUrl}" controls playsinline preload="metadata" class="w-full aspect-video rounded-lg bg-black"></video>
                   <span class="block truncate text-xs font-semibold text-[#1d1d1f]">${cName}</span>
                 </div>
               `;
             }
             if (isPdf) {
               return `
                 <button type="button" onclick="openStudentSubmissionStudio(${m.id}, ${idx}, false)"
                   class="flex items-center gap-2 p-2 pr-3 rounded-xl bg-white hover:bg-[#f5f5f7] border ${fMarks ? 'border-rose-400' : 'border-black/10'} text-left text-xs transition max-w-[235px]">
                   <div class="w-10 h-10 rounded-lg bg-red-500/10 text-red-600 flex items-center justify-center shrink-0">
                     <i class="fa-solid fa-file-pdf text-sm"></i>
                   </div>
                   <div class="min-w-0">
                     <span class="block truncate font-semibold text-[#1d1d1f]">${cName}</span>
                     ${fMarks ? `<span class="text-[10px] font-bold text-rose-600"><i class="fa-solid fa-highlighter mr-0.5"></i>Con correcciones</span>` : ''}
                   </div>
                 </button>
               `;
             }
             return `
               <button type="button" onclick="openStudentSubmissionStudio(${m.id}, ${idx}, false)"
                 class="flex items-center gap-2 p-1.5 pr-3 rounded-xl bg-white hover:bg-[#f5f5f7] border ${fMarks ? 'border-rose-400' : 'border-black/10'} text-left text-xs transition max-w-[235px]">
                 <img src="${fUrl}" alt="" loading="lazy" class="sub-evidence-thumb !w-11 !h-11">
                 <div class="min-w-0">
                   <span class="block truncate font-semibold text-[#1d1d1f]">${cName}</span>
                   ${fMarks ? `<span class="text-[10px] font-bold text-rose-600"><i class="fa-solid fa-highlighter mr-0.5"></i>Con correcciones</span>` : ''}
                 </div>
               </button>
             `;
           }).join('')}
         </div>
       </div>`
    : `<p class="text-[11px] text-[#6e6e73]">Adjunta fotos nítidas de tu cuaderno o un PDF con tu resolución (máximo 8 archivos).</p>`;

  return `
    <div class="p-4 sm:p-5 rounded-2xl bg-white border border-black/[0.08] shadow-sm space-y-3.5">
      <div class="flex items-center justify-between gap-2 pb-2.5 border-b border-black/[0.06]">
        <div class="flex items-center gap-2">
          <div class="w-7 h-7 rounded-xl bg-[#0071e3]/10 text-[#0071e3] flex items-center justify-center text-xs">
            <i class="fa-solid fa-folder-open"></i>
          </div>
          <span class="text-sm font-bold text-[#1d1d1f]">Tu trabajo</span>
        </div>
        ${statusBadge}
      </div>

      ${teacherMaterialHtml}
      ${currentFileHtml}

      <div class="space-y-2.5 pt-1">
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <label for="resFile-${m.id}"
            class="sm:col-span-2 flex flex-col items-center justify-center gap-1 p-3.5 rounded-2xl border-2 border-dashed border-[#0071e3]/30 bg-[#f5f5f7]/70 hover:bg-[#0071e3]/[0.04] hover:border-[#0071e3]/60 cursor-pointer transition text-center">
            <span class="w-8 h-8 rounded-full bg-white shadow-sm flex items-center justify-center text-[#0071e3] text-sm">
              <i class="fa-solid fa-plus"></i>
            </span>
            <span class="text-xs font-semibold text-[#1d1d1f]">Adjuntar fotos, PDF o video MP4</span>
            <span class="text-[11px] text-[#6e6e73]">Hasta 8 archivos (máx. 200 MB)</span>
            <input type="file" id="resFile-${m.id}" multiple accept=".pdf,.jpg,.jpeg,.png,.webp,.mp4,.mov,.webm,.m4v" onchange="onResolutionFilesSelected(${m.id}, 'resFile-${m.id}')" class="hidden">
          </label>
          <button type="button" onclick="openVideoRecorderModal(${m.id})"
            class="flex flex-col items-center justify-center gap-1.5 p-3.5 rounded-2xl border border-[#0b242b]/20 bg-[#0b242b] hover:bg-[#113944] text-white transition text-center">
            <i class="fa-solid fa-video text-base text-[#2dd4bf]"></i>
            <span class="text-xs font-semibold">Grabar video</span>
            <span class="text-[11px] text-slate-300">Cámara en vivo</span>
          </button>
          <input type="file" id="resCamVideo-${m.id}" accept="video/*" capture="environment" onchange="onResolutionFilesSelected(${m.id}, 'resCamVideo-${m.id}')" class="hidden">
        </div>

        <div id="resSelectedPreview-${m.id}" class="hidden space-y-1.5"></div>

        <div id="resUploadProgressWrap-${m.id}" class="hidden p-3 rounded-xl bg-blue-50 border border-blue-200 space-y-2">
          <div class="flex items-center justify-between gap-2 text-xs">
            <span id="resUploadProgressText-${m.id}" class="font-semibold text-[#0058c4]">Subiendo 0%</span>
            <button type="button" onclick="cancelResolutionUpload(${m.id})" class="font-bold text-rose-700 hover:underline">Cancelar</button>
          </div>
          <div class="w-full h-2.5 rounded-full bg-white overflow-hidden border border-blue-200">
            <div id="resUploadProgressBar-${m.id}" class="h-full bg-[#0062d6] transition-all duration-150" style="width:0%"></div>
          </div>
        </div>

        <button type="button" id="resSubmitBtn-${m.id}" onclick="uploadResolution(${m.id})"
          class="w-full py-2.5 px-4 rounded-full bg-[#0071e3] hover:bg-[#0077ed] active:scale-[0.99] text-white text-xs font-semibold shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-50">
          <i class="fa-solid fa-paper-plane"></i>
          <span>${sub ? 'Volver a entregar tarea' : 'Entregar tarea'}</span>
        </button>
      </div>

      <span id="resStatus-${m.id}" class="block text-center text-[11px] font-semibold text-[#0071e3]"></span>
      ${gradeHtml}
    </div>
  `;
}

const expandedClassroomTopics = {};
let selectedStudentMaterialId = null;
const studentMaterialInnerTab = {};

function selectStudentMaterial(matId, pushHistory = true) {
  selectedStudentMaterialId = matId ? Number(matId) : null;
  if (selectedStudentMaterialId && window.DcUX && dashboardData) {
    const recentMat = (dashboardData.materials || []).find(m => Number(m.id) === selectedStudentMaterialId);
    if (recentMat) DcUX.pushRecent('tema', recentMat.id, recentMat.title);
  }
  if (dashboardData) {
    renderMaterialsSection(dashboardData.materials || []);
  }
  const revealEl = document.getElementById('studentMaterials');
  if (revealEl) {
    revealEl.classList.remove('card-reveal-enter');
    void revealEl.offsetWidth;
    revealEl.classList.add('card-reveal-enter');
  }
  syncStudentUrl(pushHistory);
}

function setStudentMaterialInnerTab(matId, tabKey) {
  studentMaterialInnerTab[matId] = tabKey;
  ['material', 'trabajo', 'consultas'].forEach(k => {
    const panel = document.getElementById(`matTabPanel-${matId}-${k}`);
    if (panel) {
      if (k === tabKey) {
        panel.classList.remove('hidden', 'section-enter');
        void panel.offsetWidth;
        panel.classList.add('section-enter');
      } else {
        panel.classList.add('hidden');
        panel.classList.remove('section-enter');
      }
    }
    const btn = document.getElementById(`matTabBtn-${matId}-${k}`);
    if (btn) {
      btn.className = (k === tabKey) ? 'dc-editorial-tab is-active' : 'dc-editorial-tab';
    }
  });
}

function toggleClassroomTopic(matId) {
  selectStudentMaterial(matId);
}

function renderMaterialsSection(materials) {
  document.getElementById('materialsCountBadge').innerText = `${materials.length} tema(s)`;
  const container = document.getElementById('studentMaterials');
  const stuInstrument = dashboardData && dashboardData.student ? dashboardData.student.instrument : '';
  const stuCategory = dashboardData && dashboardData.student ? (dashboardData.student.category || 'Particulares') : 'Particulares';

  const subEl = document.getElementById('materialsSectionSubtitle');
  const metroBtn = document.getElementById('btnMetronomeDrawer');
  const isMusicArea = stuCategory === 'Sol Music' || materials.some(x => x.publish_format === 'music');

  if (subEl) {
    subEl.innerText = isMusicArea
      ? 'Selecciona una canción o tema para abrir sus pistas, partituras, entregas y consultas.'
      : 'Selecciona un tema para revisar sus guías PDF, subir tu trabajo y consultar al docente.';
  }
  if (metroBtn) {
    metroBtn.classList.toggle('hidden', stuCategory !== 'Sol Music');
  }

  if (!materials.length) {
    selectedStudentMaterialId = null;
    container.innerHTML = '<p class="text-xs text-[#6e6e73] text-center py-10">Tu docente aún no ha subido materiales para este grupo.</p>';
    return;
  }

  const activeMaterial = selectedStudentMaterialId
    ? materials.find(x => Number(x.id) === Number(selectedStudentMaterialId))
    : null;

  if (!activeMaterial) {
    selectedStudentMaterialId = null;
    container.innerHTML = `
      <div class="section-enter grid grid-cols-1 md:grid-cols-2 gap-3.5">
        ${materials.map((m, idx) => {
          const isSolMusic = (m.publish_format === 'music') || (!m.publish_format && stuCategory === 'Sol Music');
          const filesCount = (m.files || []).length;
          const notesCount = (m.notes || []).length;
          const sub = m.submission;
          const hasGrade = sub && sub.grade_score !== null && sub.grade_score !== undefined;
          const gInfo = hasGrade ? getStudentGradeInfo(sub.grade_score) : null;

          let statusPill = `<span class="font-mono-tech text-[11px] font-semibold text-[#6e6e73]">Pendiente</span>`;
          if (gInfo) {
            statusPill = `<span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ${gInfo.cls}">${sub.grade_score}/20 (${gInfo.letter})</span>`;
          } else if (sub) {
            statusPill = `<span class="font-mono-tech text-[11px] font-bold text-emerald-700">Entregado</span>`;
          } else if (isSolMusic && m.evaluation_enabled === 0) {
            statusPill = `<span class="font-mono-tech text-[11px] font-semibold text-amber-700">Repertorio</span>`;
          }

          return `
            <button type="button" onclick="selectStudentMaterial(${m.id})"
              class="card-interactive text-left p-4 sm:p-5 rounded-xl bg-white border border-black/[0.08] flex flex-col justify-between gap-3.5">
              <div class="flex items-start justify-between gap-3 w-full">
                <div class="min-w-0 flex-1 space-y-1">
                  <div class="font-mono-tech text-[11px] flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[#6e6e73]">
                    <span class="font-semibold ${isSolMusic ? 'text-amber-700' : 'text-[#0071e3]'}">TEMA ${materials.length - idx}</span>
                    ${m.target_grade ? `<span>· ${m.target_grade}</span>` : ''}
                  </div>
                  <h3 class="font-display text-sm sm:text-base font-bold text-[#1d1d1f] break-words leading-snug">${m.title}</h3>
                </div>
                <div class="shrink-0">${statusPill}</div>
              </div>

              <div class="pt-2.5 border-t border-black/[0.06] flex items-center justify-between text-xs text-[#6e6e73] w-full">
                <div class="flex items-center gap-3 font-mono-tech text-[11px]">
                  <span>${filesCount} archivo(s)</span>
                  ${notesCount ? `<span>${notesCount} nota(s)</span>` : ''}
                  <span>${new Date(m.created_at).toLocaleDateString('es-PE')}</span>
                </div>
                <span class="font-bold text-[#1d1d1f] inline-flex items-center gap-1">Abrir <i class="fa-solid fa-arrow-right text-[10px] text-[#0071e3]"></i></span>
              </div>
            </button>
          `;
        }).join('')}
      </div>
    `;
    return;
  }

  const m = activeMaterial;
  const isSolMusic = (m.publish_format === 'music') || (!m.publish_format && stuCategory === 'Sol Music');
  const ytEmbed = getYouTubeEmbedUrl(m.external_url);
  const notes = m.notes || [];
  const notesHtml = notes.map(renderSingleNoteBubble).join('');
  const activeInnerTab = studentMaterialInnerTab[m.id] || 'material';
  const sub = m.submission;
  const hasGrade = sub && sub.grade_score !== null && sub.grade_score !== undefined;
  const gInfo = hasGrade ? getStudentGradeInfo(sub.grade_score) : null;

  let materialBodyHtml = '';
  if (!isSolMusic) {
    materialBodyHtml = `
      ${m.description ? `
        <div class="pb-3 border-b border-black/[0.06] space-y-1">
          <span class="block font-mono-tech text-[11px] font-semibold text-[#6e6e73]">INDICACIONES DEL TEMA</span>
          <p class="text-xs sm:text-sm text-[#1d1d1f] leading-relaxed">${m.description}</p>
        </div>` : ''}

      ${ytEmbed ? `
        <div class="aspect-video w-full rounded-xl overflow-hidden bg-black">
          <iframe src="${ytEmbed}" class="w-full h-full border-0" allowfullscreen></iframe>
        </div>` : (m.external_url ? `
        <div>
          <a href="${m.external_url}" target="_blank"
            class="btn-interactive inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-black/5 hover:bg-black/10 text-[#1d1d1f] text-xs font-semibold">
            <i class="fa-solid fa-arrow-up-right-from-square"></i> Abrir enlace de referencia
          </a>
        </div>` : '')}

      ${m.files && m.files.length ? `
        <div class="dc-file-index">
          ${m.files.map(f => renderStudentFile(f)).join('')}
        </div>` : '<p class="text-xs text-[#6e6e73] py-4 text-center">No hay archivos adjuntos en este tema.</p>'}
    `;
  } else {
    const files = m.files || [];
    const labels = Array.from(new Set(files.map(f => f.label || 'General (Canción completa)')));
    if (!labels.length) labels.push('General (Canción completa)');
    const activeLbl = selectedStudentSongLabel[m.id] || normalizeInstrumentMatch(stuInstrument, labels);
    selectedStudentSongLabel[m.id] = activeLbl;

    materialBodyHtml = labels.length > 1
      ? `
        ${m.description ? `<p class="text-xs sm:text-sm text-[#6e6e73] leading-relaxed">${m.description}</p>` : ''}
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-1">
          <div class="lg:col-span-8" id="stuSolStage-${m.id}">
            ${renderStudentSolStage(m, activeLbl)}
          </div>
          <div class="lg:col-span-4" id="stuSolSidebar-${m.id}">
            ${renderStudentSolSidebar(m, activeLbl)}
          </div>
        </div>
      `
      : `
        ${m.description ? `<p class="text-xs sm:text-sm text-[#6e6e73] leading-relaxed">${m.description}</p>` : ''}
        <div class="pt-1">
          <div id="stuSolStage-${m.id}">
            ${renderStudentSolStage(m, activeLbl)}
          </div>
          <div id="stuSolSidebar-${m.id}" class="hidden"></div>
        </div>
      `;
  }

  const workBadge = gInfo
    ? `<span class="font-mono-tech text-[11px] font-bold text-emerald-700">(${sub.grade_score}/20)</span>`
    : (sub ? `<span class="w-2 h-2 rounded-full bg-emerald-500"></span>` : '');

  container.innerHTML = `
    <div class="section-enter space-y-5">
      <!-- Barra superior de regreso + fecha -->
      <div class="flex items-center justify-between gap-2 pb-3.5 border-b border-black/[0.06]">
        <button type="button" onclick="selectStudentMaterial(null)"
          class="btn-interactive px-3.5 py-2 rounded-full bg-[#f5f5f7] hover:bg-black/[0.06] border border-black/10 text-[#1d1d1f] text-xs font-semibold shrink-0 inline-flex items-center gap-1.5">
          <i class="fa-solid fa-arrow-left text-[11px]"></i>
          <span>Todos los temas</span>
        </button>
        <span class="font-mono-tech text-[11px] text-[#6e6e73]">${new Date(m.created_at).toLocaleDateString('es-PE')}</span>
      </div>

      <!-- Cabecera Editorial a Todo el Ancho -->
      <div class="space-y-1">
        ${m.target_grade ? `<span class="font-mono-tech text-[11px] font-semibold text-[#0071e3] block">${m.target_grade}</span>` : ''}
        <h3 class="font-display text-xl sm:text-2xl font-extrabold text-[#1d1d1f] leading-tight break-words">${m.title}</h3>
      </div>

      <!-- Tabs planos editoriales con subrayado -->
      <div class="dc-editorial-tab-bar">
        <button type="button" id="matTabBtn-${m.id}-material" onclick="setStudentMaterialInnerTab(${m.id}, 'material')"
          class="${activeInnerTab === 'material' ? 'dc-editorial-tab is-active' : 'dc-editorial-tab'}">
          <i class="fa-solid ${isSolMusic ? 'fa-music' : 'fa-folder-open'} text-[#0071e3]"></i>
          <span>Material</span>
        </button>
        <button type="button" id="matTabBtn-${m.id}-trabajo" onclick="setStudentMaterialInnerTab(${m.id}, 'trabajo')"
          class="${activeInnerTab === 'trabajo' ? 'dc-editorial-tab is-active' : 'dc-editorial-tab'}">
          <i class="fa-solid fa-clipboard-check text-emerald-600"></i>
          <span>Tu trabajo</span>
          ${workBadge}
        </button>
        <button type="button" id="matTabBtn-${m.id}-consultas" onclick="setStudentMaterialInnerTab(${m.id}, 'consultas')"
          class="${activeInnerTab === 'consultas' ? 'dc-editorial-tab is-active' : 'dc-editorial-tab'}">
          <i class="fa-regular fa-comments text-[#0071e3]"></i>
          <span>Consultas</span>
          ${notes.length ? `<span class="font-mono-tech text-[11px] font-bold text-[#0071e3]">(${notes.length})</span>` : ''}
        </button>
      </div>

      <div id="matTabPanel-${m.id}-material" class="${activeInnerTab === 'material' ? 'section-enter' : 'hidden'} space-y-4">
        ${materialBodyHtml}
      </div>

      <div id="matTabPanel-${m.id}-trabajo" class="${activeInnerTab === 'trabajo' ? 'section-enter' : 'hidden'}">
        ${renderStudentSubmissionBox(m)}
      </div>

      <div id="matTabPanel-${m.id}-consultas" class="${activeInnerTab === 'consultas' ? 'section-enter' : 'hidden'} space-y-3">
        <span class="block text-xs font-bold text-[#1d1d1f]"><i class="fa-regular fa-comments mr-1.5 text-[#0071e3]"></i>Mis notas y consultas en vivo con el docente</span>
        <div id="notesList-${m.id}" class="space-y-2 max-h-72 overflow-y-auto aurora-scroll pr-1">${notesHtml || '<p class="text-xs text-[#6e6e73]">Aún no has escrito notas o consultas en este tema.</p>'}</div>
        <div class="flex flex-col sm:flex-row gap-2 pt-1">
          <select id="noteType-${m.id}" class="bg-[#f5f5f7] border border-black/10 rounded-xl px-3 py-2 text-xs font-semibold sm:w-44">
            <option value="consulta">Consulta al profesor</option>
            <option value="personal">Nota personal (privada)</option>
          </select>
          <input type="text" id="noteInput-${m.id}" onkeydown="if(event.key==='Enter'){event.preventDefault();sendMaterialNote(${m.id});}"
            placeholder="Escribe tu duda sobre este tema o un apunte..."
            class="flex-1 bg-[#f5f5f7] border border-black/10 rounded-xl px-3.5 py-2 text-xs focus:outline-none focus:border-[#0071e3]">
          <button type="button" onclick="sendMaterialNote(${m.id})"
            class="btn-interactive px-4 py-2 rounded-xl bg-[#0071e3] hover:bg-[#0077ed] text-white text-xs font-semibold shrink-0">
            Enviar
          </button>
        </div>
      </div>
    </div>
  `;
}

function renderAttendancesList() {
  if (!dashboardData) return;
  const filter = document.getElementById('attFilterSelect').value;
  let list = dashboardData.attendances || [];

  if (filter === 'Regular') {
    list = list.filter(a => (a.session_type === 'Regular' || !a.session_type));
  } else if (filter === 'Recuperacion') {
    list = list.filter(a => a.session_type === 'Recuperacion');
  } else if (filter === 'Reforzamiento') {
    list = list.filter(a => a.session_type === 'Reforzamiento');
  }

  const badgeStyles = {
    'Presente': 'bg-emerald-500/10 text-emerald-700',
    'Recuperacion': 'bg-sky-500/10 text-sky-700',
    'Tardanza': 'bg-amber-500/10 text-amber-700',
    'Falta': 'bg-red-500/10 text-red-700',
    'Justificado': 'bg-sky-500/10 text-sky-700',
    'Reforzamiento': 'bg-purple-500/10 text-purple-700'
  };

  const container = document.getElementById('studentAttendances');
  if (!list.length) {
    container.innerHTML = '<p class="col-span-full text-xs text-[#6e6e73] text-center py-10">No hay registros de asistencia en este subgrupo.</p>';
    return;
  }

  container.innerHTML = list.map(a => {
    const isRef = a.session_type === 'Reforzamiento';
    const isRec = a.session_type === 'Recuperacion';
    const label = isRec ? 'Recuperación' : a.status;
    const styleKey = isRec ? 'Recuperacion' : a.status;

    return `
      <div class="p-4 rounded-2xl bg-white/95 border border-black/[0.06] flex items-start justify-between gap-3">
        <div class="space-y-1">
          <div class="flex flex-wrap items-center gap-2">
            <p class="text-xs font-bold text-[#1d1d1f]">${a.date}</p>
            ${isRef ? `<span class="px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-700 text-[10px] font-semibold">Reforzamiento${a.arrival_time ? ` • ${a.arrival_time}` : ''}</span>` : ''}
          </div>
          ${a.recorded_by_name ? `<p class="text-[11px] text-[#0071e3] font-medium"><i class="fa-solid fa-chalkboard-user mr-1"></i>Marcado por: ${a.recorded_by_name}</p>` : ''}
          ${a.note ? `<p class="text-[11px] text-[#6e6e73]">${a.note}</p>` : ''}
        </div>
        <span class="px-3 py-1 rounded-full text-[11px] font-semibold shrink-0 ${badgeStyles[styleKey] || 'bg-black/5'}">${label}</span>
      </div>
    `;
  }).join('');
}

let communityScope = 'grupo';

function updateCommunityPill() {
  const container = document.getElementById('communityScopeFilter');
  const activeBtn = document.getElementById(`comm-scope-${communityScope}`);
  if (!container || !activeBtn || activeBtn.classList.contains('hidden')) return;
  const pill = container.querySelector('.segmented-pill');
  if (!pill || !activeBtn.offsetWidth) return;
  pill.style.width = `${activeBtn.offsetWidth}px`;
  pill.style.transform = `translate3d(${activeBtn.offsetLeft}px, 0, 0)`;
}

function setCommunityScope(scope) {
  communityScope = scope;
  ['grupo', 'solmusic', 'profesores'].forEach(s => {
    const btn = document.getElementById(`comm-scope-${s}`);
    if (btn) {
      btn.className = (btn.classList.contains('hidden') ? 'hidden ' : '') +
        (s === scope
          ? 'comm-scope-btn segmented-btn px-3 py-1.5 rounded-lg text-[#1d1d1f]'
          : 'comm-scope-btn segmented-btn px-3 py-1.5 rounded-lg text-[#6e6e73] hover:text-[#1d1d1f]');
    }
  });
  updateCommunityPill();
  renderClassmatesSection();
}

function renderClassmatesSection() {
  if (!dashboardData) return;
  const myId = Number(dashboardData.student.id);
  const isSolStudent = (dashboardData.enrolledGroups || []).some(g => g.category === 'Sol Music') || dashboardData.student.category === 'Sol Music';
  const solBtn = document.getElementById('comm-scope-solmusic');
  if (solBtn) solBtn.classList.toggle('hidden', !isSolStudent);
  if (!isSolStudent && communityScope === 'solmusic') communityScope = 'grupo';

  let list = [];
  let mode = 'student';
  if (communityScope === 'profesores') {
    list = dashboardData.teachers || [];
    mode = 'teacher';
    document.getElementById('classmatesCountBadge').innerText = `${list.length} docente(s)`;
  } else if (communityScope === 'solmusic') {
    list = dashboardData.solMusicCommunity || [];
    document.getElementById('classmatesCountBadge').innerText = `${list.length} en Sol Music`;
  } else {
    list = dashboardData.classmates || [];
    document.getElementById('classmatesGroupTitle').innerText = dashboardData.student.group_name || 'tu grupo';
    document.getElementById('classmatesCountBadge').innerText = `${list.length} integrante(s)`;
  }

  requestAnimationFrame(() => updateCommunityPill());

  const grid = document.getElementById('classmatesGrid');
  if (!list.length) {
    grid.innerHTML = `<p class="col-span-full text-xs text-[#6e6e73] text-center py-10">${mode === 'teacher' ? 'No hay docentes registrados todavía.' : 'Aún no hay otros compañeros registrados aquí.'}</p>`;
    return;
  }

  const isSolGroup = communityScope === 'solmusic' || dashboardData.student.category === 'Sol Music';
  grid.innerHTML = list.map(cm => {
    const isMe = mode === 'student' && Number(cm.id) === myId;
    const avatarHtml = cm.avatar_file
      ? `<img src="/intranet/api/avatars/${cm.avatar_file}" alt="${cm.full_name}" class="w-14 h-14 rounded-2xl object-cover border border-black/10 shrink-0">`
      : `<div class="w-14 h-14 rounded-2xl bg-gradient-to-br ${mode === 'teacher' ? 'from-amber-500 to-orange-600' : 'from-[#0071e3]/85 to-indigo-600/85'} text-white flex items-center justify-center text-lg font-bold shrink-0">${cm.full_name.charAt(0)}</div>`;

    let specialtyBadge = '';
    if (mode === 'teacher') {
      specialtyBadge = `<span class="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 font-semibold text-[10px]"><i class="fa-solid fa-chalkboard-user mr-1"></i>${cm.specialty || 'Docente'}</span>`;
    } else if (isSolGroup) {
      specialtyBadge = cm.instrument ? `<span class="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 font-semibold text-[10px]"><i class="fa-solid fa-guitar mr-1"></i>${cm.instrument}</span>` : '';
    } else {
      specialtyBadge = cm.grade ? `<span class="px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 font-semibold text-[10px]"><i class="fa-solid fa-graduation-cap mr-1"></i>${cm.grade}</span>` : '';
    }

    return `
      <button type="button" onclick="openClassmateModal(${cm.id}, '${mode}')"
        class="card-interactive text-left p-4 rounded-2xl bg-white/95 hover:bg-white border ${isMe ? 'border-[#0071e3]/35 ring-1 ring-[#0071e3]/15' : 'border-black/[0.06]'} shadow-sm flex items-start gap-3.5">
        ${avatarHtml}
        <div class="min-w-0 flex-1 space-y-1">
          <div class="flex items-center gap-1.5">
            <p class="text-sm font-bold text-[#1d1d1f] truncate">${cm.full_name}</p>
            ${isMe ? '<span class="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 text-[9px] font-bold shrink-0">Tú</span>' : ''}
          </div>
          ${specialtyBadge ? `<div class="flex flex-wrap items-center gap-1.5 pt-0.5">${specialtyBadge}</div>` : ''}
          ${cm.schedule ? `<p class="text-[11px] text-[#0071e3] font-medium truncate"><i class="fa-regular fa-clock mr-1"></i>${cm.schedule}</p>` : ''}
          <p class="text-xs text-[#6e6e73] line-clamp-2 leading-relaxed">
            ${cm.bio ? cm.bio : '<span class="italic opacity-75">Sin descripción personal</span>'}
          </p>
          <span class="inline-block pt-1 text-[11px] font-semibold text-[#0071e3]">Ver perfil &rarr;</span>
        </div>
      </button>
    `;
  }).join('');
}

function openClassmateModal(personId, mode = 'student') {
  if (!dashboardData) return;
  let cm = null;
  if (mode === 'teacher') {
    cm = (dashboardData.teachers || []).find(t => Number(t.id) === Number(personId));
  } else {
    cm = (dashboardData.classmates || []).find(c => Number(c.id) === Number(personId))
      || (dashboardData.solMusicCommunity || []).find(c => Number(c.id) === Number(personId));
  }
  if (!cm) return;

  const isMe = mode === 'student' && Number(cm.id) === Number(dashboardData.student.id);
  const isSolGroup = communityScope === 'solmusic' || dashboardData.student.category === 'Sol Music';
  document.getElementById('cmModalName').innerText = cm.full_name;
  document.getElementById('cmModalBadge').innerText = mode === 'teacher' ? 'Plana Docente' : (communityScope === 'solmusic' ? 'Sol Music' : (dashboardData.student.group_name || 'Grupo'));

  const instBadge = document.getElementById('cmModalInstBadge');
  if (mode === 'teacher') {
    instBadge.className = 'px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-800 text-[11px] font-bold';
    instBadge.innerHTML = `<i class="fa-solid fa-chalkboard-user mr-1"></i><span>${cm.specialty || 'Docente'}</span>`;
    instBadge.classList.remove('hidden');
  } else if (isSolGroup) {
    if (cm.instrument) {
      instBadge.className = 'px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-800 text-[11px] font-bold';
      instBadge.innerHTML = `<i class="fa-solid fa-guitar mr-1"></i><span>${cm.instrument}</span>`;
      instBadge.classList.remove('hidden');
    } else {
      instBadge.classList.add('hidden');
    }
  } else {
    if (cm.grade) {
      instBadge.className = 'px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 text-[11px] font-bold';
      instBadge.innerHTML = `<i class="fa-solid fa-graduation-cap mr-1"></i><span>${cm.grade}</span>`;
      instBadge.classList.remove('hidden');
    } else {
      instBadge.classList.add('hidden');
    }
  }
  document.getElementById('cmModalYouTag').classList.toggle('hidden', !isMe);

  const msgBtn = document.getElementById('cmModalMsgBtn');
  if (msgBtn) {
    if (!isMe) {
      msgBtn.classList.remove('hidden');
      msgBtn.onclick = () => {
        closeClassmateModal();
        switchStudentTab('mensajes');
        openStudentDmChat(cm.id, cm.full_name);
      };
    } else {
      msgBtn.classList.add('hidden');
    }
  }

  const schEl = document.getElementById('cmModalSchedule');
  if (cm.schedule) {
    schEl.innerHTML = `<i class="fa-regular fa-clock mr-1"></i>Horario: ${cm.schedule}`;
    schEl.classList.remove('hidden');
  } else {
    schEl.classList.add('hidden');
  }

  const bioEl = document.getElementById('cmModalBio');
  if (cm.bio && cm.bio.trim()) {
    bioEl.innerText = cm.bio;
    bioEl.className = 'text-xs text-[#1d1d1f] leading-relaxed';
  } else {
    bioEl.innerText = 'Este estudiante aún no ha agregado una descripción personal.';
    bioEl.className = 'text-xs text-[#6e6e73] italic leading-relaxed';
  }

  const imgEl = document.getElementById('cmModalAvatarImg');
  const fbEl = document.getElementById('cmModalAvatarFallback');
  if (cm.avatar_file) {
    imgEl.src = `/intranet/api/avatars/${cm.avatar_file}`;
    imgEl.classList.remove('hidden');
    fbEl.classList.add('hidden');
  } else {
    imgEl.classList.add('hidden');
    fbEl.innerText = cm.full_name.charAt(0);
    fbEl.classList.remove('hidden');
  }

  document.getElementById('classmateProfileModal').classList.remove('hidden');
}

function closeClassmateModal() {
  document.getElementById('classmateProfileModal').classList.add('hidden');
}

function onStudentGroupSwitch(newGroupId) {
  activeGroupId = Number(newGroupId);
  loadStudentPortal(activeGroupId);
}

async function loadStudentPortal(targetGroupId = null) {
  const url = targetGroupId
    ? `/intranet/api/student/dashboard?group_id=${encodeURIComponent(targetGroupId)}`
    : '/intranet/api/student/dashboard';
  const res = await fetch(url, {
    headers: { 'Authorization': `Bearer ${token}` }
  });
  if (res.status === 401) return logout();
  dashboardData = await res.json();

  const stu = dashboardData.student;
  activeGroupId = stu.active_group_id || stu.group_id;

  document.getElementById('studentName').innerText = stu.full_name;
  document.getElementById('navStudentShortName').innerText = stu.full_name.split(' ')[0];
  document.getElementById('studentCode').innerText = `Usuario: ${stu.code}`;

  const switcher = document.getElementById('studentGroupSwitcher');
  const eGroups = dashboardData.enrolledGroups || [];
  if (eGroups.length) {
    switcher.innerHTML = eGroups.map(g =>
      `<option value="${g.id}" ${Number(g.id) === Number(activeGroupId) ? 'selected' : ''}>${g.name}</option>`
    ).join('');
  } else {
    switcher.innerHTML = `<option value="${activeGroupId || ''}">${stu.group_name || 'Sin grupo'}</option>`;
  }

  updateAvatarDisplays(stu.avatar_file);

  const bioInput = document.getElementById('bioInput');
  bioInput.value = stu.bio || '';
  document.getElementById('bioCharCount').innerText = `${(stu.bio || '').length}/400`;
  const bioPreview = document.getElementById('studentBioPreview');
  if (stu.bio) {
    bioPreview.innerText = stu.bio;
    bioPreview.classList.remove('hidden');
  } else {
    bioPreview.classList.add('hidden');
  }

  const schText = stu.group_schedule || stu.schedule;
  if (schText) {
    const schEl = document.getElementById('studentSchedule');
    schEl.innerHTML = `<i class="fa-regular fa-clock mr-1"></i>Horario: ${schText}`;
    schEl.classList.remove('hidden');
  }

  const catBadge = document.getElementById('categoryBadge');
  const cat = stu.category || 'Particulares';
  if (cat === 'Sol Music') {
    catBadge.innerText = `Sol Music • ${stu.instrument || 'Música'}`;
    catBadge.className = 'inline-block px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-800 text-[11px] font-semibold';
  } else {
    catBadge.innerText = `Estudiante de Matemáticas${stu.grade ? ` • ${stu.grade}` : ''}`;
    catBadge.className = 'inline-block px-2.5 py-0.5 rounded-full bg-indigo-500/15 text-indigo-800 text-[11px] font-semibold';
  }

  const currentMonth = new Date().toISOString().slice(0, 7);
  const quota = stu.monthly_quota || 8;
  const regularAtts = dashboardData.attendances.filter(a => (a.session_type === 'Regular' || a.session_type === 'Recuperacion' || !a.session_type));
  const usedMonth = regularAtts.filter(a =>
    a.date.startsWith(currentMonth) && ['Presente', 'Tardanza', 'Justificado'].includes(a.status)
  ).length;
  const refCount = dashboardData.attendances.filter(a => a.session_type === 'Reforzamiento').length;

  const totalReg = regularAtts.length;
  const validReg = regularAtts.filter(a => ['Presente', 'Tardanza', 'Justificado'].includes(a.status)).length;
  const pct = totalReg > 0 ? Math.round((validReg / totalReg) * 100) : 100;

  document.getElementById('statBlock').innerText = cat === 'Sol Music' ? `${usedMonth}/${quota}` : `${usedMonth}`;
  const statLblEl = document.getElementById('statBlockLabel');
  if (statLblEl) statLblEl.innerText = cat === 'Sol Music' ? 'Bloque mes' : 'Clases mes';
  document.getElementById('statRef').innerText = refCount;
  document.getElementById('statPct').innerText = `${pct}%`;

  window.dispatchEvent(new CustomEvent('dc:student-dashboard-loaded', {
    detail: { student: stu, attendances: dashboardData.attendances || [] }
  }));

  const anns = dashboardData.announcements || [];
  const bannerEl = document.getElementById('studentAnnouncementsBanner');
  if (anns.length) {
    bannerEl.innerHTML = anns.map(a => `
      <div class="p-4 rounded-2xl bg-gradient-to-r from-rose-500/10 via-amber-500/10 to-orange-500/10 border border-rose-500/20 flex items-start gap-3">
        <div class="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 mt-0.5">
          <i class="fa-solid fa-bullhorn text-xs"></i>
        </div>
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-2">
            <h3 class="text-xs sm:text-sm font-bold text-[#1d1d1f]">${a.title}</h3>
            ${a.event_date ? `<span class="px-2 py-0.5 rounded-full bg-white/80 text-rose-700 text-[10px] font-bold"><i class="fa-regular fa-calendar mr-1"></i>${a.event_date}</span>` : ''}
          </div>
          <p class="text-xs text-[#424245] mt-0.5 leading-relaxed">${a.message}</p>
        </div>
      </div>
    `).join('');
    bannerEl.classList.remove('hidden');
  } else {
    bannerEl.classList.add('hidden');
  }

  renderMaterialsSection(dashboardData.materials || []);
  renderAttendancesList();
  renderClassmatesSection();
}

let studentSseSource = null;
let studentSseRetryMs = 3000;
let studentSseTimer = null;

function setStudentChatBadge(state) {
  const el = document.getElementById('liveChatStatus');
  if (!el) return;
  if (state === 'live') {
    el.className = 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-400/15 text-emerald-300 border border-emerald-400/25 text-[10px] font-semibold';
    el.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span> Chat en vivo';
  } else {
    el.className = 'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/25 text-[10px] font-semibold';
    el.innerHTML = '<span class="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span> Reconectando...';
  }
}

function initRealtimeChat() {
  if (studentSseSource) {
    studentSseSource.close();
    studentSseSource = null;
  }
  if (studentSseTimer) {
    clearTimeout(studentSseTimer);
    studentSseTimer = null;
  }

  const evtSource = new EventSource(`/intranet/api/chat/stream?token=${encodeURIComponent(token)}`);
  studentSseSource = evtSource;

  evtSource.onopen = () => {
    studentSseRetryMs = 3000;
    setStudentChatBadge('live');
  };

  evtSource.onerror = () => {
    setStudentChatBadge('reconnecting');
    evtSource.close();
    if (studentSseSource === evtSource) studentSseSource = null;
    const wait = studentSseRetryMs;
    studentSseRetryMs = Math.min(studentSseRetryMs * 2, 30000);
    studentSseTimer = setTimeout(initRealtimeChat, wait);
  };

  evtSource.onmessage = (event) => {
    try {
      const payload = JSON.parse(event.data);
      if (payload.type === 'notification' && payload.notification) {
        studentNotificationsCache.unshift(payload.notification);
        updateStudentNotifBadges(studentNotificationsCache.filter(n => !n.is_read).length);
        renderStudentNotificationsList();
        return;
      }
      if (payload.type === 'student_dm' && payload.message) {
        onIncomingStudentDm(payload.message);
        return;
      }
      if (payload.type === 'chat_message' && payload.message && dashboardData) {
        const msg = payload.message;
        if (Number(msg.student_id) !== Number(dashboardData.student.id)) return;
        const mat = (dashboardData.materials || []).find(m => Number(m.id) === Number(msg.material_id));
        if (!mat) return;
        if (!mat.notes) mat.notes = [];
        if (mat.notes.some(existing => Number(existing.id) === Number(msg.id))) return;

        mat.notes.push(msg);
        const listEl = document.getElementById(`notesList-${msg.material_id}`);
        if (listEl) {
          listEl.insertAdjacentHTML('beforeend', renderSingleNoteBubble(msg));
        }
      }
    } catch {}
  };
}

window.addEventListener('online', () => {
  if (!studentSseSource) {
    studentSseRetryMs = 3000;
    initRealtimeChat();
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const studioModal = document.getElementById('dcMediaStudioModal');
  if (studioModal && !studioModal.classList.contains('hidden') && typeof closeMediaStudio === 'function') return closeMediaStudio();
  const notifModal = document.getElementById('notificationsModal');
  if (notifModal && !notifModal.classList.contains('hidden')) return closeNotificationsModal();
  const pdfModal = document.getElementById('pdfViewerModal');
  if (pdfModal && !pdfModal.classList.contains('hidden')) return closePdfModal();
  const imgModal = document.getElementById('imageViewerModal');
  if (imgModal && !imgModal.classList.contains('hidden')) return closeImageModal();
  const cmModal = document.getElementById('classmateProfileModal');
  if (cmModal && !cmModal.classList.contains('hidden')) return closeClassmateModal();
});

let studentNotificationsCache = [];

function updateStudentNotifBadges(unreadCount) {
  document.querySelectorAll('.notif-unread-badge').forEach(el => {
    if (unreadCount > 0) {
      el.innerText = unreadCount > 9 ? '9+' : String(unreadCount);
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
    }
  });
}

function renderStudentNotificationsList() {
  const listEl = document.getElementById('notificationsList');
  if (!listEl) return;
  if (!studentNotificationsCache.length) {
    listEl.innerHTML = '<div class="p-6 rounded-2xl bg-white/90 text-center text-xs text-[#6e6e73]">No tienes notificaciones por ahora.</div>';
    return;
  }
  const iconMap = {
    announcement: { icon: 'fa-bullhorn', cls: 'bg-rose-500/15 text-rose-600' },
    new_task: { icon: 'fa-book-open', cls: 'bg-[#0071e3]/15 text-[#0071e3]' },
    task_reminder: { icon: 'fa-clock', cls: 'bg-amber-500/15 text-amber-700' },
    grade: { icon: 'fa-star', cls: 'bg-emerald-500/15 text-emerald-700' }
  };
  listEl.innerHTML = studentNotificationsCache.map(n => {
    const meta = iconMap[n.type] || { icon: 'fa-bell', cls: 'bg-sky-500/15 text-sky-700' };
    const unreadCls = n.is_read ? 'bg-white/75 border-black/[0.06] opacity-80' : 'bg-white border-[#0071e3]/30 shadow-sm';
    return `
      <button type="button" onclick="onStudentNotificationClick(${n.id}, '${(n.link_hash || '').replace(/'/g, "\\'")}')"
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

async function loadStudentNotifications() {
  try {
    const res = await fetch('/intranet/api/notifications', { headers: authHeaders() });
    if (!res.ok) return;
    const data = await res.json();
    studentNotificationsCache = data.notifications || [];
    updateStudentNotifBadges(data.unread_count || 0);
    renderStudentNotificationsList();
  } catch {}
}

function openNotificationsModal() {
  loadStudentNotifications();
  document.getElementById('notificationsModal').classList.remove('hidden');
}

function closeNotificationsModal() {
  document.getElementById('notificationsModal').classList.add('hidden');
}

async function markAllNotificationsRead() {
  await fetch('/intranet/api/notifications/read', {
    method: 'POST', headers: authHeaders(), body: JSON.stringify({})
  });
  studentNotificationsCache = studentNotificationsCache.map(n => ({ ...n, is_read: 1 }));
  updateStudentNotifBadges(0);
  renderStudentNotificationsList();
}

async function onStudentNotificationClick(id, linkHash) {
  await fetch('/intranet/api/notifications/read', {
    method: 'POST', headers: authHeaders(), body: JSON.stringify({ id })
  });
  studentNotificationsCache = studentNotificationsCache.map(n => Number(n.id) === Number(id) ? { ...n, is_read: 1 } : n);
  updateStudentNotifBadges(studentNotificationsCache.filter(n => !n.is_read).length);
  renderStudentNotificationsList();
  closeNotificationsModal();
  if (linkHash) {
    applyStudentRouteFromHash(linkHash);
    syncStudentUrl(true);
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

window.addEventListener('DOMContentLoaded', () => {
  loadStudentNotifications();
  runBrandIntroAnimation();
});

// ==================== MENSAJES DIRECTOS ENTRE ESTUDIANTES ====================
let activeDmPeerId = null;
let studentPeersCache = [];

async function loadStudentPeers() {
  const listEl = document.getElementById('studentDmPeersList');
  if (!listEl) return;
  try {
    const res = await fetch('/intranet/api/student/messages/peers', { headers: authHeaders() });
    if (!res.ok) return;
    studentPeersCache = await res.json();
    const totalUnread = studentPeersCache.reduce((acc, p) => acc + (p.unread_count || 0), 0);
    const dmBadge = document.getElementById('studentDmBadge');
    if (dmBadge) {
      dmBadge.innerText = totalUnread > 9 ? '9+' : String(totalUnread);
      dmBadge.classList.toggle('hidden', totalUnread === 0);
    }

    if (!studentPeersCache.length) {
      listEl.innerHTML = '<p class="text-xs text-[#6e6e73] text-center py-8">No hay compañeros disponibles aún.</p>';
      return;
    }

    listEl.innerHTML = studentPeersCache.map(p => {
      const active = Number(activeDmPeerId) === Number(p.id);
      const isTeacher = p.peer_role === 'teacher';
      const avatarHtml = p.avatar_file
        ? `<img src="/intranet/api/avatars/${p.avatar_file}" alt="${p.full_name}" class="w-10 h-10 rounded-xl object-cover shrink-0">`
        : `<div class="w-10 h-10 rounded-xl bg-gradient-to-br ${isTeacher ? 'from-amber-500 to-orange-600' : 'from-[#0ea5e9] to-[#0071e3]'} text-white flex items-center justify-center text-xs font-bold shrink-0">${p.full_name.charAt(0)}</div>`;
      return `
        <button type="button" onclick="openStudentDmChat(${p.id}, '${p.full_name.replace(/'/g, "\\'")}')"
          class="card-interactive w-full text-left p-3 rounded-2xl border flex items-center gap-3 ${active ? 'bg-[#102e44] text-white border-[#0ea5e9]' : 'bg-white/95 hover:bg-white border-black/[0.07] text-[#1d1d1f]'}">
          ${avatarHtml}
          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between gap-1.5">
              <div class="flex items-center gap-1.5 min-w-0">
                <p class="text-xs font-bold truncate">${p.full_name}</p>
                ${isTeacher ? `<span class="px-1.5 py-0.5 rounded-full text-[8px] font-bold shrink-0 ${active ? 'bg-amber-400/20 text-amber-200' : 'bg-amber-500/15 text-amber-800'}">Docente</span>` : ''}
              </div>
              ${p.unread_count ? `<span class="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[9px] font-bold shrink-0">${p.unread_count}</span>` : ''}
            </div>
            <p class="text-[10px] truncate mt-0.5 ${active ? 'text-slate-200' : 'text-[#6e6e73]'}">${p.last_message || (isTeacher ? (p.specialty || 'Docente') : (p.category === 'Sol Music' ? (p.instrument || 'Sol Music') : (p.grade || 'Estudiante')))}</p>
          </div>
        </button>
      `;
    }).join('');
  } catch {}
}

async function openStudentDmChat(peerId, peerName) {
  activeDmPeerId = Number(peerId);
  loadStudentPeers();
  const headerEl = document.getElementById('studentDmHeader');
  const boxEl = document.getElementById('studentDmMessages');
  const formEl = document.getElementById('studentDmForm');
  if (headerEl) headerEl.innerHTML = `<span><i class="fa-regular fa-comments mr-1.5 text-[#0071e3]"></i>Chat con ${peerName}</span>`;
  if (formEl) formEl.classList.remove('hidden');
  if (!boxEl) return;

  const res = await fetch(`/intranet/api/student/messages/${peerId}`, { headers: authHeaders() });
  const msgs = await res.json();
  renderStudentDmThread(msgs);
}

function renderStudentDmThread(msgs) {
  const boxEl = document.getElementById('studentDmMessages');
  if (!boxEl || !dashboardData) return;
  const myId = Number(dashboardData.student.id);
  if (!msgs.length) {
    boxEl.innerHTML = '<p class="text-xs text-[#6e6e73] text-center py-12">Saluda a tu compañero para iniciar la conversación.</p>';
    return;
  }
  boxEl.innerHTML = msgs.map(m => {
    const isMe = Number(m.sender_id) === myId;
    return `
      <div class="flex ${isMe ? 'justify-end' : 'justify-start'}">
        <div class="max-w-[82%] p-3 rounded-2xl text-xs shadow-sm ${isMe ? 'bg-gradient-to-r from-[#0ea5e9] to-[#0071e3] text-white' : 'bg-white border border-black/[0.06] text-[#1d1d1f]'}">
          <p class="leading-relaxed">${m.content}</p>
          <span class="block text-[9px] mt-1 ${isMe ? 'text-sky-100/80' : 'text-[#6e6e73]'}">${new Date(m.created_at).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}</span>
        </div>
      </div>
    `;
  }).join('');
  boxEl.scrollTop = boxEl.scrollHeight;
}

function onIncomingStudentDm(msg) {
  loadStudentPeers();
  if (activeDmPeerId && (Number(msg.sender_id) === Number(activeDmPeerId) || Number(msg.receiver_id) === Number(activeDmPeerId))) {
    const peer = studentPeersCache.find(p => Number(p.id) === Number(activeDmPeerId));
    openStudentDmChat(activeDmPeerId, peer ? peer.full_name : (msg.sender_name || 'Compañero'));
  }
}

const dmFormEl = document.getElementById('studentDmForm');
if (dmFormEl) {
  dmFormEl.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!activeDmPeerId) return;
    const input = document.getElementById('studentDmInput');
    const content = input.value.trim();
    if (!content) return;
    input.value = '';
    const res = await fetch(`/intranet/api/student/messages/${activeDmPeerId}`, {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ content })
    });
    if (res.ok) {
      const peer = studentPeersCache.find(p => Number(p.id) === Number(activeDmPeerId));
      openStudentDmChat(activeDmPeerId, peer ? peer.full_name : 'Compañero');
    }
  });
}

document.getElementById('bioInput').addEventListener('input', (e) => {
  document.getElementById('bioCharCount').innerText = `${e.target.value.length}/400`;
});

document.getElementById('bioForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const bio = document.getElementById('bioInput').value;
  const res = await fetch('/intranet/api/student/profile', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ bio })
  });
  if (res.ok) {
    const fb = document.getElementById('bioFeedback');
    fb.innerText = 'Descripción actualizada';
    loadStudentPortal(activeGroupId);
    setTimeout(() => fb.innerText = '', 3000);
  }
});

async function uploadStudentAvatar() {
  const input = document.getElementById('avatarFileInput');
  if (!input.files || !input.files[0]) {
    showToast('Selecciona primero una imagen', "error");
    return;
  }
  const btn = document.getElementById('btnSaveAvatar');
  btn.disabled = true;
  btn.innerText = 'Subiendo...';

  const formData = new FormData();
  formData.append('avatar', input.files[0]);

  const res = await fetch('/intranet/api/student/avatar', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}` },
    body: formData
  });
  btn.disabled = false;
  btn.innerText = 'Subir foto';

  if (res.ok) {
    const data = await res.json();
    updateAvatarDisplays(data.avatar_file);
    input.value = '';
    const fb = document.getElementById('avatarFeedback');
    fb.innerText = 'Foto de perfil actualizada';
    setTimeout(() => fb.innerText = '', 3000);
  } else {
    const err = await res.json();
    showToast(err.error || 'Error subiendo la fotografía', "error");
  }
}

document.getElementById('studentPassForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const currentPassword = document.getElementById('curPassInput').value;
  const newPassword = document.getElementById('newPassInput').value;
  const confirmPassword = document.getElementById('confirmPassInput').value;
  const box = document.getElementById('passFeedbackBox');

  if (newPassword !== confirmPassword) {
    box.className = 'p-3 rounded-xl bg-red-500/10 text-red-700 text-xs font-medium';
    box.innerText = 'Las contraseñas nuevas no coinciden';
    box.classList.remove('hidden');
    return;
  }

  const res = await fetch('/intranet/api/change-password', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ currentPassword, newPassword })
  });
  const data = await res.json();
  if (res.ok) {
    box.className = 'p-3 rounded-xl bg-emerald-500/10 text-emerald-700 text-xs font-medium';
    box.innerText = 'Contraseña actualizada correctamente';
    box.classList.remove('hidden');
    document.getElementById('studentPassForm').reset();
  } else {
    box.className = 'p-3 rounded-xl bg-red-500/10 text-red-700 text-xs font-medium';
    box.innerText = data.error || 'Error actualizando contraseña';
    box.classList.remove('hidden');
  }
});

async function loadStudentLinkedAccount() {
  const box = document.getElementById('studentLinkedStatus');
  if (!box) return;
  try {
    const res = await fetch('/intranet/api/me/linked-account', { headers: authHeaders() });
    if (!res.ok) return;
    const d = await res.json();
    if (d.linked_email) {
      box.innerHTML = `<span class="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 inline-block">✓ Vinculado (${d.oauth_provider || 'correo'}): ${d.linked_email}</span>`;
      const emailEl = document.getElementById('studentLinkEmail');
      const provEl = document.getElementById('studentLinkProvider');
      if (emailEl) emailEl.value = d.linked_email;
      if (provEl && d.oauth_provider) provEl.value = d.oauth_provider;
    } else {
      box.textContent = 'Aún no tienes ningún correo vinculado.';
    }
  } catch {}
}

async function saveLinkedAccount() {
  const email = document.getElementById('studentLinkEmail')?.value.trim();
  const provider = document.getElementById('studentLinkProvider')?.value || 'google';
  try {
    const res = await fetch('/intranet/api/me/link-account', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ email, provider })
    });
    const d = await res.json();
    if (!res.ok) throw new Error(d.error || 'Error al vincular');
    await loadStudentLinkedAccount();
    showToast('Correo vinculado correctamente', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function unlinkMyAccount() {
  try {
    const res = await fetch('/intranet/api/me/link-account', { method: 'DELETE', headers: authHeaders() });
    if (res.ok) {
      const emailEl = document.getElementById('studentLinkEmail');
      if (emailEl) emailEl.value = '';
      await loadStudentLinkedAccount();
      showToast('Cuenta desvinculada', 'info');
    }
  } catch {}
}

loadStudentLinkedAccount();

async function sendMaterialNote(materialId) {
  const noteType = document.getElementById(`noteType-${materialId}`).value;
  const input = document.getElementById(`noteInput-${materialId}`);
  const content = input.value.trim();
  if (!content) return;

  input.value = '';
  const res = await fetch(`/intranet/api/student/materials/${materialId}/notes`, {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ note_type: noteType, content })
  });
  if (res.ok) {
    const created = await res.json();
    const mat = (dashboardData.materials || []).find(m => Number(m.id) === Number(materialId));
    if (mat) {
      if (!mat.notes) mat.notes = [];
      if (!mat.notes.some(n => Number(n.id) === Number(created.id))) {
        mat.notes.push(created);
        const listEl = document.getElementById(`notesList-${materialId}`);
        if (listEl) listEl.insertAdjacentHTML('beforeend', renderSingleNoteBubble(created));
      }
    }
  }
}

let studentVignetteTimer = null;
let lastStudentVignetteTrigger = null;

function applyStudentPortalClip(portal, el) {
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

function vEscStudent(str) {
  return String(str || '').replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s]));
}

function refreshStudentVignetteCounts() {
  if (window.DcUX) DcUX.renderRecents();
  const setTxt = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
  const d = (typeof dashboardData !== 'undefined' && dashboardData) ? dashboardData : {};
  const mats = Array.isArray(d.materials) ? d.materials : [];
  const mates = Array.isArray(d.classmates) ? d.classmates : [];
  const pct = document.getElementById('statPct')?.textContent?.trim() || '';
  const block = document.getElementById('statBlock')?.textContent?.trim() || '0';
  setTxt('svigCountMateriales', `${mats.length} tema(s) disponibles`);
  setTxt('svigCountAsistencia', pct ? `${pct} asistencia \u2022 ${block} clases` : `${block} clases`);
  setTxt('svigCountCompaneros', `${mates.length} integrante(s)`);
  setTxt('svigCountMensajes', 'Chat en vivo');
  const code = document.getElementById('studentCode')?.textContent?.trim();
  setTxt('svigCountPerfil', code || 'Mi cuenta');
}

function filterStudentVignettes(rawQuery) {
  const q = String(rawQuery || '').trim().toLowerCase();
  document.querySelectorAll('#studentVignetteGrid .dc-flip-tile').forEach(tile => {
    if (!q) { tile.style.display = ''; return; }
    const hay = `${tile.getAttribute('data-vignette-label') || ''} ${tile.textContent || ''}`.toLowerCase();
    tile.style.display = hay.includes(q) ? '' : 'none';
  });
  const wrap = document.getElementById('studentVignetteQuickResults');
  const grid = document.getElementById('studentVignetteQuickGrid');
  if (!wrap || !grid) return;
  const mats = (typeof dashboardData !== 'undefined' && dashboardData && Array.isArray(dashboardData.materials)) ? dashboardData.materials : [];
  const found = q.length >= 2
    ? mats.filter(m => `${m.title || ''} ${m.description || ''}`.toLowerCase().includes(q)).slice(0, 6)
    : [];
  if (!found.length) {
    wrap.classList.add('hidden');
    grid.innerHTML = '';
    return;
  }
  grid.innerHTML = found.map(m => `
    <button type="button" onclick="jumpStudentVignetteMaterial(${Number(m.id)})"
      class="text-left px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white transition flex items-center justify-between gap-2">
      <div class="min-w-0">
        <span class="block font-mono-tech text-[11px] text-amber-300">TEMA</span>
        <span class="block text-sm font-semibold truncate">${vEscStudent(m.title)}</span>
      </div>
      <i class="fa-solid fa-arrow-right text-xs text-amber-300 shrink-0"></i>
    </button>
  `).join('');
  wrap.classList.remove('hidden');
}

function jumpStudentVignetteMaterial(matId) {
  closeStudentVignetteMenu();
  if (typeof switchStudentTab === 'function') switchStudentTab('materiales');
  setTimeout(() => selectStudentMaterial(matId), 80);
}

if (window.DcUX) DcUX.register('tema', (id) => jumpStudentVignetteMaterial(Number(id)));

function syncStudentSidebarFocusBtn() {
  const btn = document.getElementById('toggleStudentSidebarBtn');
  if (!btn) return;
  const collapsed = document.body.classList.contains('sidebar-collapsed');
  btn.innerHTML = collapsed
    ? '<i class="fa-solid fa-compress text-[#0b242b]"></i><span>Mostrar menú</span>'
    : '<i class="fa-solid fa-expand text-[#0b242b]"></i><span>Ancho completo</span>';
}

function toggleStudentSidebarFocus() {
  document.body.classList.toggle('sidebar-collapsed');
  const collapsed = document.body.classList.contains('sidebar-collapsed');
  try { localStorage.setItem('dc_sidebar_collapsed', collapsed ? '1' : '0'); } catch {}
  syncStudentSidebarFocusBtn();
}

try {
  if (localStorage.getItem('dc_sidebar_collapsed') === '1') document.body.classList.add('sidebar-collapsed');
} catch {}
syncStudentSidebarFocusBtn();

function openStudentVignetteMenu(triggerEl) {
  const portal = document.getElementById('studentVignettePortal');
  if (!portal) return;
  if (studentVignetteTimer) {
    clearTimeout(studentVignetteTimer);
    studentVignetteTimer = null;
  }
  lastStudentVignetteTrigger = triggerEl || lastStudentVignetteTrigger;
  refreshStudentVignetteCounts();
  const searchEl = document.getElementById('studentVignetteSearch');
  if (searchEl) searchEl.value = '';
  filterStudentVignettes('');
  applyStudentPortalClip(portal, lastStudentVignetteTrigger);
  portal.classList.remove('is-hidden', 'is-open');
  document.body.style.overflow = 'hidden';
  void portal.offsetWidth;
  requestAnimationFrame(() => {
    portal.classList.add('is-open');
  });
  if (window.innerWidth >= 768 && searchEl) {
    setTimeout(() => searchEl.focus(), 180);
  }
}

function closeStudentVignetteMenu() {
  const portal = document.getElementById('studentVignettePortal');
  if (!portal || portal.classList.contains('is-hidden')) return;
  applyStudentPortalClip(portal, lastStudentVignetteTrigger);
  portal.classList.remove('is-open');
  document.body.style.overflow = '';
  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  studentVignetteTimer = setTimeout(() => {
    portal.classList.add('is-hidden');
    studentVignetteTimer = null;
  }, prefersReduced ? 0 : 360);
}

function studentVignetteGo(tabName) {
  closeStudentVignetteMenu();
  if (typeof switchStudentTab === 'function') switchStudentTab(tabName);
}

document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    const p = document.getElementById('studentVignettePortal');
    if (p && !p.classList.contains('is-hidden')) {
      closeStudentVignetteMenu();
    } else {
      openStudentVignetteMenu(document.querySelector('main button[onclick*="openStudentVignetteMenu"]'));
    }
    return;
  }
  if (e.key !== 'Escape') return;
  const portal = document.getElementById('studentVignettePortal');
  if (portal && !portal.classList.contains('is-hidden')) {
    closeStudentVignetteMenu();
  }
});

async function deleteStudentNote(noteId) {
  if (!confirm('¿Eliminar esta nota o consulta?')) return;
  await fetch(`/intranet/api/student/notes/${noteId}`, {
    method: 'DELETE',
    headers: authHeaders()
  });
  loadStudentPortal(activeGroupId);
}

loadStudentPortal().then(() => {
  initRealtimeChat();
  if (window.location.hash) {
    applyStudentRouteFromHash(window.location.hash);
  } else {
    syncStudentUrl(false);
  }
});
