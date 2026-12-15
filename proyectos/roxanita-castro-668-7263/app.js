(function () {
'use strict';

// ===== Store =====
window.RoxanitaStore = window.RoxanitaStore || {};
const store = window.RoxanitaStore;
const DATA_KEY = 'roxanita_store_v1';
store.data = store.data || {};
let initialized = false;

function saveStore() { try { localStorage.setItem(DATA_KEY, JSON.stringify(store.data)); } catch (e) {} }

function addLog(level, message) {
  if (!store.data.logs) store.data.logs = [];
  store.data.logs.unshift({ time: new Date().toISOString(), level: level, message: message });
  if (store.data.logs.length > 100) store.data.logs.pop();
}

function generateSocios() {
  const arr = [];
  const total = 1250;
  for (let i = 1; i <= total; i++) {
    arr.push({
      id: i,
      dni: '00000000-' + String(i).padStart(4, '0'),
      nombre: 'Socio ' + i,
      sticker: '',
      email: '',
      telefono: ''
    });
  }
  return arr;
}

function initData() {
  store.data = {
    socios: generateSocios(),
    eventos: [
      { id: 1, tipo: 'Asamblea', nombre: 'Asamblea Ordinaria', fecha: '2025-01-15', lugar: 'Salon A' },
      { id: 2, tipo: 'Faena', nombre: 'Faena de Carnaval', fecha: '2025-02-20', lugar: 'Patio B' }
    ],
    asistencias: [],
    marcaciones: [],
    logs: [],
    usuarios: [],
    tablas: ['socios','eventos','asistencias','marcaciones','logs','usuarios','backups'],
    settings: {}
  };
  addLog('INFO', 'Inicialización de datos');
  saveStore();
}

function loadStore() {
  if (initialized) return;
  initialized = true;
  try {
    const raw = localStorage.getItem(DATA_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.socios)) {
        store.data = parsed;
      } else {
        throw new Error('bad');
      }
    }
  } catch (e) {
    initData();
  }
}
loadStore();

// ===== escapeHtml & safeIcons =====
function escapeHtml(s) {
  if (s === null || s === undefined) return '';
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function safeIcons() {
  try {
    document.querySelectorAll('i[data-fa], .fa, [data-icon], [data-icon]').forEach(function (el) {
      if (el.getAttribute('data-safe') !== '1') {
        el.setAttribute('data-safe', '1');
        if (!el.getAttribute('aria-label')) {
          el.setAttribute('aria-label', el.getAttribute('data-icon') || el.textContent || 'icon');
        }
      }
    });
    document.querySelectorAll('img').forEach(function (img) {
      if (!img.getAttribute('alt')) img.setAttribute('alt', '');
    });
  } catch (e) {}
}

// ===== Utilities =====
function downloadBlob(content, filename, type) {
  const blob = new Blob([content], { type: type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
}

function toCsv(arr) {
  if (!arr || !arr.length) return '';
  const headers = Object.keys(arr[0]);
  let csv = headers.join(',') + '\n';
  arr.forEach(function (row) {
    csv += headers.map(function (h) { return escapeHtml(row[h] === null || row[h] === undefined ? '' : row[h]); }).join(',') + '\n';
  });
  return csv;
}

function beep(freq, duration) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    osc.type = 'sine';
    gain.gain.value = 0.1;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.stop(ctx.currentTime + duration);
  } catch (e) {}
}

// camera streams
const cameraStreams = [];
function stopAllCameraStreams() {
  cameraStreams.forEach(function (s) {
    if (s && s.getTracks) {
      s.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
    }
  });
  cameraStreams.length = 0;
}

// load script helper
window.loadScript = function (src) {
  return new Promise(function (resolve, reject) {
    if (window.__loadedScripts && window.__loadedScripts[src]) { resolve(); return; }
    const s = document.createElement('script');
    s.src = src;
    s.onload = function () {
      window.__loadedScripts = window.__loadedScripts || {};
      window.__loadedScripts[src] = true;
      resolve();
    };
    s.onerror = reject;
    document.head.appendChild(s);
  });
};

const SCRIPT_SRC = {
  chart: 'https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js',
  jsbarcode: 'https://cdn.jsdelivr.net/npm/jsbarcode@3.0.0/dist/JsBarcode.min.js',
  qrcode: 'https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js'
};

// ===== Roles =====
function showRole(role) {
  window.RoxanitaStore.role = role;
  document.querySelectorAll('.role-panel').forEach(function (p) {
    if (p.id === 'role-' + role) p.style.display = 'block';
    else p.style.display = 'none';
  });
  document.querySelectorAll('[data-role]').forEach(function (btn) {
    if (btn.getAttribute('data-role') === role) btn.classList.add('active');
    else btn.classList.remove('active');
  });
  if (role === 'admin_soporte') initAdmin();
  if (role === 'apafa') initApafa();
  if (role === 'padres_familia') initPadres();
}

// ===== Admin =====
function initAdmin() {
  renderAdminKPIs();
  renderAdminTables();
  renderLogs();
  renderUsers();
  setupAdminEvents();
}

function renderAdminKPIs() {
  function setText(id, txt) {
    const el = document.getElementById(id);
    if (el) el.textContent = txt;
  }
  setText('kpi-socios', '1,250+');
  setText('kpi-server', 'Online');
  setText('kpi-latency', '42 ms');
  setText('kpi-uptime', '99.98%');
  setText('kpi-storage', '1.2 GB');
}

function renderAdminTables() {
  const c = document.getElementById('admin-tables');
  if (!c) return;
  let html = '<h3>Tablas</h3><ul>';
  (store.data.tablas || []).forEach(function (t) { html += '<li>' + escapeHtml(t) + '</li>'; });
  html += '</ul>';
  c.innerHTML = html;
}

function renderLogs() {
  const c = document.getElementById('admin-logs');
  if (!c) return;
  let html = '<ul>';
  (store.data.logs || []).forEach(function (l) {
    html += '<li><strong>' + escapeHtml(l.level) + '</strong> ' + escapeHtml(l.message) + ' <span>' + escapeHtml(l.time || '') + '</span></li>';
  });
  html += '</ul>';
  c.innerHTML = html;
}

function renderUsers() {
  const c = document.getElementById('admin-users');
  if (!c) return;
  let html = '<ul>';
  (store.data.usuarios || []).forEach(function (u) {
    html += '<li>' + escapeHtml(u.nombre || '') + ' - ' + escapeHtml(u.rol || '') + '</li>';
  });
  html += '</ul>';
  c.innerHTML = html;
}

function setupAdminEvents() {
  const btnGen = document.getElementById('btn-generar-lote');
  if (btnGen) {
    btnGen.addEventListener('click', function () {
      const n = 250;
      for (let i = 1; i <= n; i++) {
        const id = store.data.socios.length + 1;
        store.data.socios.push({
          id: id,
          dni: '00000000-' + String(id).padStart(4, '0'),
          nombre: 'Nuevo Socio ' + id,
          sticker: ''
        });
      }
      addLog('ADMIN', 'Generado lote de ' + n + ' socios');
      saveStore();
      renderAdminKPIs();
      alert('Lote generado: +250 socios');
    });
  }
  const btnBackupJson = document.getElementById('btn-backup-json');
  if (btnBackupJson) {
    btnBackupJson.addEventListener('click', function () { downloadBlob(JSON.stringify(store.data, null, 2), 'backup.json', 'application/json'); });
  }
  const btnBackupCsv = document.getElementById('btn-backup-csv');
  if (btnBackupCsv) {
    btnBackupCsv.addEventListener('click', function () { downloadBlob(toCsv(store.data.socios), 'socios.csv', 'text/csv'); });
  }
  const btnClean = document.getElementById('btn-clean');
  if (btnClean) {
    btnClean.addEventListener('click', function () {
      if (confirm('¿Limpiar todos los datos?')) {
        localStorage.removeItem(DATA_KEY);
        location.reload();
      }
    });
  }
  const inputLog = document.getElementById('admin-log-input');
  if (inputLog) {
    inputLog.addEventListener('keyup', function (e) {
      if (e.key === 'Enter') {
        addLog('ADMIN', inputLog.value);
        inputLog.value = '';
        saveStore();
        renderLogs();
      }
    });
  }
  const btnAddUser = document.getElementById('btn-add-user');
  if (btnAddUser) {
    btnAddUser.addEventListener('click', function () {
      const nombre = document.getElementById('user-nombre');
      const rol = document.getElementById('user-rol');
      if (nombre && rol) {
        store.data.usuarios.push({ nombre: nombre.value, rol: rol.value });
        addLog('ADMIN', 'Usuario creado: ' + nombre.value);
        saveStore();
        renderUsers();
      }
    });
  }
}

// ===== Apafa =====
function initApafa() {
  renderApafaKpis();
  initApafaEvents();
  loadScript(SCRIPT_SRC.chart).then(function () {
    initChart();
  }).catch(function () {});
  initSearch();
  initStickerManager();
  initMeatGenerator();
  initExportCsv();
  initUsbReader();
  initCameraScanner();
}

function computeKpisApafa() {
  const totalSocios = store.data.socios ? store.data.socios.length : 0;
  let asamblea = null;
  let faena = null;
  (store.data.eventos || []).forEach(function (e) {
    if (e.tipo === 'Asamblea') { if (!asamblea || new Date(e.fecha) > new Date(asamblea.fecha)) asamblea = e; }
    if (e.tipo === 'Faena') { if (!faena || new Date(e.fecha) > new Date(faena.fecha)) faena = e; }
  });
  function attendancePct(event) {
    if (!event) return 0;
    const ids = (store.data.asistencias || []).filter(function (a) { return a.eventoId === event.id; }).map(function (a) { return a.socioId; });
    if (!ids.length) return 0;
    return Math.round((ids.length / (totalSocios || 1)) * 100);
  }
  const today = new Date(); today.setHours(0,0,0,0);
  const marcacionesHoy = (store.data.marcaciones || []).filter(function (m) { return new Date(m.fecha) >= today; }).length;
  return {
    totalSocios: totalSocios,
    asistenciaAsamblea: attendancePct(asamblea),
    asistenciaFaena: attendancePct(faena),
    marcacionesHoy: marcacionesHoy
  };
}

function renderApafaKpis() {
  function setText(id, txt) { const el = document.getElementById(id); if (el) el.textContent = txt; }
  const kpis = computeKpisApafa();
  setText('apafa-total-socios', kpis.totalSocios + '+');
  setText('apafa-asistencia-asm', kpis.asistenciaAsamblea + '%');
  setText('apafa-asistencia-faena', kpis.asistenciaFaena + '%');
  setText('apafa-marcaciones', kpis.marcacionesHoy);
}

var chartInstance = null;
function initChart() {
  const canvas = document.getElementById('apafa-chart');
  if (!canvas || typeof Chart === 'undefined') return;
  const kpis = computeKpisApafa();
  chartInstance = new Chart(canvas, {
    type: 'bar',
    data: {
      labels: ['Socios', 'Asistencia Asamblea %', 'Asistencia Faena %', 'Marcaciones Hoy'],
      datasets: [{
        label: 'KPIs',
        data: [kpis.totalSocios, kpis.asistenciaAsamblea, kpis.asistenciaFaena, kpis.marcacionesHoy],
        backgroundColor: ['#888', '#3b82f6', '#22c55e', '#f59e0']
      }]
    },
    options: { responsive: true, scales: { y: { beginAtZero: true } } }
  });
}

function initApafaEvents() {
  const list = document.getElementById('apafa-eventos');
  const form = document.getElementById('apafa-event-form');
  if (!list) return;
  function render() {
    let html = '';
    (store.data.eventos || []).forEach(function (e) {
      html += '<div class="evento"><span>' + escapeHtml(e.tipo) + ' ' + escapeHtml(e.nombre) + '</span><button onclick="window.RoxanitaStore.deleteEvento(' + e.id + ')">Eliminar</button></div>';
    });
    list.innerHTML = html;
  }
  render();
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      const tipo = document.getElementById('evento-tipo');
      const nombre = document.getElementById('evento-nombre');
      const fecha = document.getElementById('evento-fecha');
      if (tipo && nombre && fecha) {
        store.data.eventos.push({ id: store.data.eventos.length + 1, tipo: tipo.value, nombre: nombre.value, fecha: fecha.value, lugar: '' });
        addLog('APAFA', 'Evento creado: ' + nombre.value);
        saveStore();
        render();
      }
    });
  }
}

window.RoxanitaStore.deleteEvento = function (id) {
  store.data.eventos = (store.data.eventos || []).filter(function (e) { return e.id !== id; });
  addLog('APAFA', 'Evento eliminado: ' + id);
  saveStore();
  if (document.getElementById('apafa-eventos')) initApafaEvents();
};

// USB reader
function initUsbReader() {
  const input = document.getElementById('usb-reader');
  if (!input) return;
  if (input.getAttribute('autofocus') === null) input.setAttribute('autofocus', 'autofocus');
  if (input.focus) input.focus();
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      const code = input.value.trim();
      if (code) {
        beep(880, 0.1);
        processCode(code);
        input.value = '';
      }
    }
  });
}

// processCode and anti-duplicates
function processCode(code) {
  code = code.trim();
  if (!code) return;
  const socios = store.data.socios || [];
  if (socios.some(function (s) { return s.id == code || s.dni == code; })) {
    addLog('APAFA', 'Código duplicado ignorado: ' + code);
    return;
  }
  const id = socios.length + 1;
  socios.push({ id: id, dni: code, nombre: 'Código ' + code, sticker: '', email: '', telefono: '' });
  addLog('APAFA', 'Socio agregado por código: ' + code);
  saveStore();
  if (document.getElementById('apafa-total-socios')) renderApafaKpis();
  alert('Código escaneado/registrado: ' + code);
}

// Camera scanner
function initCameraScanner() {
  const video = document.getElementById('scanner-video');
  if (!video || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    return;
  }
  let stream = null;
  let detector = null;
  if ('BarcodeDetector' in window) {
    detector = new window.BarcodeDetector({ formats: ['code_128', 'qr_code'] });
  }
  navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(function (s) {
    stream = s;
    cameraStreams.push(s);
    if (video) {
      video.srcObject = s;
      if (video.play) video.play();
    }
    if (detector && video) {
      const tick = async function () {
        try {
          const codes = await detector.detect(video);
          if (codes && codes.length) {
            codes.forEach(function (c) { processCode(c.rawValue); });
          }
        } catch (e) {}
        setTimeout(tick, 500);
      };
      tick();
    }
  }).catch(function (e) {
    console.error(e);
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && stream) {
      stopAllCameraStreams();
      stream = null;
    }
  });
}

// Manual search paginated
function initSearch() {
  const input = document.getElementById('apafa-search');
  const list = document.getElementById('apafa-search-results');
  const pages = document.getElementById('apafa-pagination');
  if (!input || !list) return;
  let query = '';
  let page = 0;
  function renderPage() {
    const all = (store.data.socios || []).filter(function (s) {
      if (!query) return true;
      const q = query.toLowerCase();
      return (s.nombre || '').toLowerCase().includes(q) || (s.dni || '').includes(q) || (s.id || '').toString().includes(q);
    });
    const start = page * 25;
    const slice = all.slice(start, start + 25);
    let html = '';
    slice.forEach(function (s) {
      html += '<div class="socio-result">' + escapeHtml(s.nombre) + ' ' + escapeHtml(s.dni) + ' <button onclick="window.RoxanitaStore.assignSticker(' + s.id + ', \'668-7263\')">Asignar sticker</button></div>';
    });
    list.innerHTML = html;
    if (pages) {
      let htmlp = '';
      if (all.length > 25) {
        const totalPages = Math.ceil(all.length / 25);
        if (page > 0) htmlp += '<button onclick="window.RoxanitaStore.goSearchPage(' + (page - 1) + ')">Anterior</button>';
        if (page < totalPages - 1) htmlp += '<button onclick="window.RoxanitaStore.goSearchPage(' + (page + 1) + ')">Siguiente</button>';
      }
      pages.innerHTML = htmlp;
    }
  }
  if (input) input.addEventListener('input', function () { query = input.value; page = 0; renderPage(); });
  window.RoxanitaStore.goSearchPage = function (p) { page = p; renderPage(); };
  window.RoxanitaStore.assignSticker = function (id, sticker) {
    const s = (store.data.socios || []).find(function (x) { return x.id == id; });
    if (s) { s.sticker = sticker; addLog('APAFA', 'Sticker asignado a socio ' + id + ': ' + sticker); saveStore(); }
  };
  renderPage();
}

// Sticker manager
function initStickerManager() {
  const btn = document.getElementById('btn-asignar-sticker');
  if (btn) {
    btn.addEventListener('click', function () {
      const id = document.getElementById('sticker-socio-id');
      if (id && id.value) {
        window.RoxanitaStore.assignSticker(id.value, '668-7263');
        alert('Sticker asignado');
      }
    });
  }
}

// Meat generator with JsBarcode and QRCode
function initMeatGenerator() {
  const btn = document.getElementById('btn-generar-carne');
  if (btn) {
    btn.addEventListener('click', function () {
      const id = document.getElementById('carne-id');
      if (id && id.value) {
        generateMeat(id.value);
      }
    });
  }
}
function generateMeat(id) {
  const promises = [];
  if (typeof JSBarcodesGenerator === 'undefined') promises.push(window.loadScript(SCRIPT_SRC.jsbarcode));
  if (typeof QRCode === 'undefined') promises.push(window.loadScript(SCRIPT_SRC.qrcode));
  Promise.all(promises).then(function () {
    const container = document.getElementById('carne-result');
    if (!container) return;
    let html = '';
    if (typeof JSBarcodesGenerator !== 'undefined') {
      const canvas = document.createElement('canvas');
      try {
        JSBarcodesGenerator('code128', id).generate(canvas, function (b) { html += '<div>Code 128: <canvas></canvas>'; });
      } catch (e) {}
    }
    if (typeof QRCode !== 'undefined') {
      try {
        QRCode.toDataURL(id, function (data) { html += '<div>QR: <img src="' + data + '"></div>'; });
      } catch (e) {}
    }
    container.innerHTML = html;
  }).catch(function () {});
}

// Export CSV for apafa
function initExportCsv() {
  const btn = document.getElementById('btn-export-csv');
  if (btn) {
    btn.addEventListener('click', function () { downloadBlob(toCsv(store.data.socios), 'socios.csv', 'text/csv'); });
  }
}

// ===== Padres Familia =====
function initPadres() {
  initPapelCard();
  renderPadresHistory();
}

function renderPadresHistory() {
  const c = document.getElementById('padres-historial');
  if (!c) return;
  let html = '';
  (store.data.eventos || []).forEach(function (e) {
    html += '<div>Faena/Asamblea: ' + escapeHtml(e.tipo) + ' ' + escapeHtml(e.nombre) + ' - ' + escapeHtml(e.fecha || '') + '</div>';
  });
  (store.data.settings.comunicados || []).forEach(function (c) {
    html += '<div>Comunicado: ' + escapeHtml(c) + '</div>';
  });
  c.innerHTML = html;
}

function initPapelCard() {
  const input = document.getElementById('padres-socio-id');
  const btn = document.getElementById('btn-papel-apa');
  if (!input || !btn) return;
  btn.addEventListener('click', function () {
    const id = input.value;
    if (id) {
      const w = window.open('', '_blank');
      if (!w) { alert('Popup blocked'); return; }
      w.document.write('<html><head><title>Tarjeta APAFA</title></head><body>');
      w.document.write('<h1>Tarjeta Virtual APAFA</h1>');
      w.document.write('<div id="apa-content"></div>');
      w.document.write('</body></html>');
      w.document.close();
      let promises = [];
      if (typeof JSBarcodesGenerator === 'undefined') promises.push(window.loadScript(SCRIPT_SRC.jsbarcode));
      if (typeof QRCode === 'undefined') promises.push(window.loadScript(SCRIPT_SRC.qrcode));
      Promise.all(promises).then(function () {
        const content = w.document.getElementById('apa-content');
        if (!content) return;
        let html = '';
        if (typeof JSBarcodesGenerator !== 'undefined') {
          const canvas = w.document.createElement('canvas');
          JSBarcodesGenerator('code128', 'APAFA-' + id).generate(canvas, function (b) {
            html += '<div>Code 128: <canvas></canvas>';
          });
        }
        if (typeof QRCode !== 'undefined') {
          QRCode.toDataURL('APAFA-' + id, function (data) {
            html += '<div>QR: <img src="' + data + '"></div>';
          });
        }
        content.innerHTML = html;
      }).catch(function(){});
    }
  });
}

// ===== Bootstrap =====
function bootstrap() {
  safeIcons();
  document.querySelectorAll('[data-role]').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      showRole(btn.getAttribute('data-role'));
    });
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stopAllCameraStreams();
  });
  window.addEventListener('beforeunload', stopAllCameraStreams);
  if (window.RoxanitaStore.role === 'admin_soporte') initAdmin();
  if (window.RoxanitaStore.role === 'apafa') initApafa();
  if (window.RoxanitaStore.role === 'padres_familia') initPadres();
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}

})();
