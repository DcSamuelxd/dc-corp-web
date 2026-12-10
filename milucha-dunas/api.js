(function (global) {
  const TOKEN_KEY = 'milucha_dunas_token';
  const OFFLINE_QUEUE_KEY = 'milucha_dunas_offline_queue';
  const API_BASE = '/api/milucha';

  function getToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || '';
    } catch {
      return '';
    }
  }

  function setToken(token) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {
      // ignore storage errors
    }
  }

  function getOfflineQueue() {
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveOfflineQueue(queue) {
    try {
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue || []));
    } catch {
      // ignore
    }
    if (typeof global.updateOfflineBadge === 'function') {
      global.updateOfflineBadge();
    }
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
    const headers = Object.assign(
      { 'Content-Type': 'application/json' },
      options.headers || {}
    );
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      credentials: 'same-origin'
    });

    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await res.json() : await res.text();

    if (!res.ok) {
      if (res.status === 403 && data && data.code === 'PILOT_EXPIRED') {
        if (typeof global.showExpiredLockout === 'function') {
          global.showExpiredLockout(data.pilot);
        }
      }
      if (res.status === 401 && path !== '/auth/login') {
        setToken('');
      }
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
      const res = await apiFetch('/attendance/sync', {
        method: 'POST',
        body: JSON.stringify({ records: queue })
      });
      saveOfflineQueue([]);
      return { synced: res.synced || 0, skipped: res.skipped || 0, remaining: 0 };
    } catch {
      return { synced: 0, skipped: 0, remaining: queue.length };
    }
  }

  /**
   * Pure-JS SVG deterministic barcode generator (no external CDN required).
   */
  function renderBarcodeSvg(code) {
    const text = String(code || 'ML-DUNAS-001');
    let x = 8;
    const bars = [];
    // Start guard
    bars.push(`<rect x="${x}" y="4" width="2" height="44" fill="#0a0a0a"/>`); x += 4;
    bars.push(`<rect x="${x}" y="4" width="1" height="44" fill="#0a0a0a"/>`); x += 3;

    for (let i = 0; i < text.length; i++) {
      const ch = text.charCodeAt(i);
      for (let b = 0; b < 4; b++) {
        const w = ((ch >> (b * 2)) & 3) + 1;
        const gap = ((ch >> (b + 1)) & 1) + 1;
        bars.push(`<rect x="${x}" y="4" width="${w}" height="40" fill="#0a0a0a"/>`);
        x += w + gap;
      }
    }

    // End guard
    bars.push(`<rect x="${x}" y="4" width="1" height="44" fill="#0a0a0a"/>`); x += 3;
    bars.push(`<rect x="${x}" y="4" width="2" height="44" fill="#0a0a0a"/>`); x += 10;

    return `
      <svg viewBox="0 0 ${x} 62" width="220" height="58" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Código de barras ${text}">
        <rect x="0" y="0" width="${x}" height="62" fill="#ffffff" rx="6"/>
        ${bars.join('')}
        <text x="${x / 2}" y="57" text-anchor="middle" font-family="ui-monospace, monospace" font-size="9" fill="#0a0a0a">${text}</text>
      </svg>
    `;
  }

  function safeIcons() {
    try {
      if (global.lucide && typeof global.lucide.createIcons === 'function') {
        global.lucide.createIcons();
      }
    } catch {
      // ignore icon rendering errors
    }
  }

  if (typeof global.addEventListener === 'function') {
    global.addEventListener('online', () => {
      syncOfflineQueue().then((r) => {
        if (r.synced > 0 && typeof global.onOfflineSynced === 'function') {
          global.onOfflineSynced(r);
        }
      });
    });
    global.addEventListener('offline', () => {
      if (typeof global.updateOfflineBadge === 'function') {
        global.updateOfflineBadge();
      }
    });
  }

  global.MiluchaAPI = {
    API_BASE,
    getToken,
    setToken,
    apiFetch,
    getOfflineQueue,
    saveOfflineQueue,
    enqueueOfflineAttendance,
    syncOfflineQueue,
    renderBarcodeSvg,
    safeIcons
  };
})(window);
