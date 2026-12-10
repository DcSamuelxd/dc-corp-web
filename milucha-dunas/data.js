(function (global) {
  const TOKEN_KEY = 'milucha_dunas_token';
  const OFFLINE_QUEUE_KEY = 'milucha_dunas_offline_queue';
  const API_BASE = '/api/milucha';

  const CAREERS_CATALOG = [
    { name: 'Medicina Humana UNMSM', score: 1650 },
    { name: 'Ingeniería Civil UNI', score: 1520 },
    { name: 'Derecho UNMSM', score: 1380 },
    { name: 'Enfermería UNMSM', score: 1320 },
    { name: 'Contabilidad UNMSM / UNFV', score: 1240 }
  ];

  function getToken() {
    try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; }
  }

  function setToken(token) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch { /* ignore */ }
  }

  function getOfflineQueue() {
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  }

  function saveOfflineQueue(queue) {
    try { localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue || [])); } catch { /* ignore */ }
    if (typeof global.updateOfflineBadge === 'function') global.updateOfflineBadge();
  }

  function enqueueOfflineAttendance(record) {
    const queue = getOfflineQueue();
    const uid = record.clientUid || `off-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    queue.push({ ...record, clientUid: uid });
    saveOfflineQueue(queue);
    return queue.length;
  }

  async function apiFetch(path, options = {}) {
    const token = getToken();
    const headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(`${API_BASE}${path}`, { ...options, headers, credentials: 'same-origin' });
    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await res.json() : await res.text();

    if (!res.ok) {
      if (res.status === 403 && data && data.code === 'PILOT_EXPIRED') {
        if (typeof global.showExpiredLockout === 'function') global.showExpiredLockout(data.pilot);
      }
      if (res.status === 401 && path !== '/auth/login') setToken('');
      const err = new Error((data && data.error) || `Error HTTP ${res.status}`);
      err.status = res.status;
      err.code = data && data.code;
      err.data = data;
      throw err;
    }
    return data;
  }

  async function syncOfflineQueue() {
    const queue = getOfflineQueue();
    if (!queue.length) return { synced: 0, skipped: 0, remaining: 0 };
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return { synced: 0, skipped: 0, remaining: queue.length };
    }
    try {
      const res = await apiFetch('/attendance/sync', { method: 'POST', body: JSON.stringify({ records: queue }) });
      saveOfflineQueue([]);
      return { synced: res.synced || 0, skipped: res.skipped || 0, remaining: 0 };
    } catch {
      return { synced: 0, skipped: 0, remaining: queue.length };
    }
  }

  const CODE39_TABLE = {
    '0': 'nnnwwnwnn', '1': 'wnnwnnnnw', '2': 'nnwwnnnnw', '3': 'wnwwnnnnn',
    '4': 'nnnwwnnnw', '5': 'wnnwwnnnn', '6': 'nnwwwnnnn', '7': 'nnnwnnwnw',
    '8': 'wnnwnnwnn', '9': 'nnwwnnwnn', 'A': 'wnnnnwnnw', 'B': 'nnwnnwnnw',
    'C': 'wnwnnwnnn', 'D': 'nnnnwwnnw', 'E': 'wnnnwwnnn', 'F': 'nnwnwwnnn',
    'G': 'nnnnnwwnw', 'H': 'wnnnnwwnn', 'I': 'nnwnnwwnn', 'J': 'nnnnwwwnn',
    'K': 'wnnnnnnww', 'L': 'nnwnnnnww', 'M': 'wnwnnnnwn', 'N': 'nnnnwnnww',
    'O': 'wnnnwnnwn', 'P': 'nnwnwnnwn', 'Q': 'nnnnnnwww', 'R': 'wnnnnnwwn',
    'S': 'nnwnnnwwn', 'T': 'nnnnwnwwn', 'U': 'wwnnnnnnw', 'V': 'nwwnnnnnw',
    'W': 'wwwnnnnnn', 'X': 'nwnnwnnnw', 'Y': 'wwnnwnnnn', 'Z': 'nwwnwnnnn',
    '-': 'nwnnnnwnw', '.': 'wwnnnnwnn', ' ': 'nwwnnnwnn', '$': 'nwnwnwnnn',
    '/': 'nwnwnnnwn', '+': 'nwnnnwnwn', '%': 'nnnwnwnwn', '*': 'nwnnwnwnn'
  };

  function renderBarcodeSvg(code) {
    const clean = String(code || 'ML-DUNAS-001').toUpperCase().replace(/[^0-9A-Z\-. $/+%]/g, '');
    const full = `*${clean}*`;
    const narrow = 1.6;
    const wide = 4.0;
    const gap = 1.6;
    let x = 10;
    const rects = [];

    for (let i = 0; i < full.length; i++) {
      const pattern = CODE39_TABLE[full[i]] || CODE39_TABLE['-'];
      for (let j = 0; j < 9; j++) {
        const w = pattern[j] === 'w' ? wide : narrow;
        if (j % 2 === 0) {
          rects.push(`<rect x="${x.toFixed(1)}" y="4" width="${w.toFixed(1)}" height="38" fill="#000000"/>`);
        }
        x += w;
      }
      x += gap;
    }
    const totalW = Math.ceil(x + 10);
    return `<svg viewBox="0 0 ${totalW} 56" width="220" height="52" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Código de barras ${clean}"><rect x="0" y="0" width="${totalW}" height="56" fill="#ffffff" rx="4"/>${rects.join('')}<text x="${totalW / 2}" y="52" text-anchor="middle" font-family="ui-monospace, monospace" font-size="9.5" font-weight="700" fill="#000000">${clean}</text></svg>`;
  }

  function normalizeScannerInput(raw) {
    let s = String(raw || '').replace(/[\r\n\t\u200B-\u200D\uFEFF]/g, '').trim();
    if (!s) return '';
    if (s.startsWith('{') && s.endsWith('}')) {
      try {
        const parsed = JSON.parse(s);
        if (parsed && (parsed.code || parsed.codigo)) s = String(parsed.code || parsed.codigo);
      } catch { /* ignore */ }
    } else if (s.includes('?code=') || s.includes('&code=')) {
      try {
        const u = new URL(s.startsWith('http') ? s : `https://dccorp.lat/${s.replace(/^\/+/, '')}`);
        const c = u.searchParams.get('code');
        if (c) s = c;
      } catch { /* ignore */ }
    }
    const parts = s.split('|').map((p) => p.trim());
    if (parts.length >= 2 && parts[0].toUpperCase() === 'MILUCHA') s = parts[1];
    return s.replace(/'/g, '-').replace(/\s+/g, '').toUpperCase();
  }

  let audioCtx = null;
  function playScanTone(type) {
    try {
      const Ctx = global.AudioContext || global.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      const beep = (freq, startOffset, duration) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type === 'alert' ? 'sawtooth' : 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.14, audioCtx.currentTime + startOffset);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + startOffset + duration);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(audioCtx.currentTime + startOffset);
        osc.stop(audioCtx.currentTime + startOffset + duration);
      };

      if (type === 'puntual') {
        beep(1046, 0, 0.08);
        beep(1318, 0.1, 0.09);
      } else if (type === 'tardanza') {
        beep(660, 0, 0.16);
      } else {
        beep(240, 0, 0.25);
      }
    } catch { /* ignore audio errors */ }
  }

  function safeIcons() {
    try {
      if (global.lucide && typeof global.lucide.createIcons === 'function') global.lucide.createIcons();
    } catch { /* ignore */ }
  }

  if (typeof global.addEventListener === 'function') {
    global.addEventListener('online', () => {
      syncOfflineQueue().then((r) => {
        if (r.synced > 0 && typeof global.onOfflineSynced === 'function') global.onOfflineSynced(r);
      });
    });
    global.addEventListener('offline', () => {
      if (typeof global.updateOfflineBadge === 'function') global.updateOfflineBadge();
    });
  }

  global.MiluchaAPI = {
    API_BASE,
    CAREERS_CATALOG,
    getToken,
    setToken,
    apiFetch,
    getOfflineQueue,
    saveOfflineQueue,
    enqueueOfflineAttendance,
    syncOfflineQueue,
    renderBarcodeSvg,
    normalizeScannerInput,
    playScanTone,
    safeIcons
  };
})(window);
