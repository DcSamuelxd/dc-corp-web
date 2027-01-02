const { app, BrowserWindow, Menu, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');

const DEFAULT_URL = process.env.APAFA_URL || 'https://dccorp.lat/proyectos/roxanita-castro-668-7263/intranet.html';
let mainWindow = null;

function getConfigPath() {
  return path.join(app.getPath('userData'), 'printers.json');
}

function loadPrinterConfig() {
  try {
    const p = getConfigPath();
    if (fs.existsSync(p)) {
      const data = JSON.parse(fs.readFileSync(p, 'utf8'));
      return {
        thermal: typeof data.thermal === 'string' ? data.thermal : '',
        a4: typeof data.a4 === 'string' ? data.a4 : ''
      };
    }
  } catch {}
  return { thermal: '', a4: '' };
}

function savePrinterConfig(cfg) {
  try {
    fs.writeFileSync(getConfigPath(), JSON.stringify(cfg, null, 2), 'utf8');
  } catch {}
}

async function buildAppMenu() {
  if (!mainWindow) return;
  let printers = [];
  try {
    printers = await mainWindow.webContents.getPrintersAsync();
  } catch {}

  const cfg = loadPrinterConfig();

  const thermalItems = [
    {
      label: 'Predeterminada de Windows',
      type: 'radio',
      checked: !cfg.thermal,
      click: () => {
        cfg.thermal = '';
        savePrinterConfig(cfg);
        buildAppMenu();
      }
    },
    ...printers.map((pr) => ({
      label: pr.displayName || pr.name,
      type: 'radio',
      checked: cfg.thermal === pr.name,
      click: () => {
        cfg.thermal = pr.name;
        savePrinterConfig(cfg);
        buildAppMenu();
      }
    }))
  ];

  const a4Items = [
    {
      label: 'Predeterminada de Windows',
      type: 'radio',
      checked: !cfg.a4,
      click: () => {
        cfg.a4 = '';
        savePrinterConfig(cfg);
        buildAppMenu();
      }
    },
    ...printers.map((pr) => ({
      label: pr.displayName || pr.name,
      type: 'radio',
      checked: cfg.a4 === pr.name,
      click: () => {
        cfg.a4 = pr.name;
        savePrinterConfig(cfg);
        buildAppMenu();
      }
    }))
  ];

  const template = [
    {
      label: 'Impresoras',
      submenu: [
        { label: 'Ticketera Térmica (Comprobantes)', submenu: thermalItems },
        { label: 'Impresora A4 (Carnés / Constancias)', submenu: a4Items },
        { type: 'separator' },
        {
          label: 'Actualizar lista de impresoras',
          click: () => buildAppMenu()
        },
        { type: 'separator' },
        { label: 'Salir', role: 'quit' }
      ]
    },
    {
      label: 'Vista',
      submenu: [
        { label: 'Recargar', role: 'reload' },
        { label: 'Forzar recarga', role: 'forceReload' },
        { type: 'separator' },
        { label: 'Acercar', role: 'zoomIn' },
        { label: 'Alejar', role: 'zoomOut' },
        { label: 'Tamaño normal', role: 'resetZoom' },
        { type: 'separator' },
        { label: 'Pantalla completa', role: 'togglefullscreen' }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 980,
    minHeight: 640,
    title: 'APAFA — I.E. 7263 Roxanita Castro Witting',
    autoHideMenuBar: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://wa.me/') || url.startsWith('http://') || url.startsWith('https://')) {
      if (!url.includes('dccorp.lat')) {
        shell.openExternal(url);
        return { action: 'deny' };
      }
    }
    return { action: 'allow' };
  });

  mainWindow.loadURL(DEFAULT_URL);
  mainWindow.webContents.once('did-finish-load', () => {
    buildAppMenu();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.handle('rcw-get-printers', async () => {
  if (!mainWindow) return { printers: [], config: loadPrinterConfig() };
  try {
    const printers = await mainWindow.webContents.getPrintersAsync();
    return { printers, config: loadPrinterConfig() };
  } catch {
    return { printers: [], config: loadPrinterConfig() };
  }
});

ipcMain.handle('rcw-print-silent', async (_event, kind) => {
  if (!mainWindow) return { ok: false, error: 'Ventana no disponible' };
  const cfg = loadPrinterConfig();
  const targetDevice = kind === 'a4' ? cfg.a4 : cfg.thermal;

  return new Promise((resolve) => {
    const printOpts = {
      silent: true,
      printBackground: true,
      margins: { marginType: 'none' }
    };
    if (targetDevice) {
      printOpts.deviceName = targetDevice;
    }
    mainWindow.webContents.print(printOpts, (success, failureReason) => {
      if (success) resolve({ ok: true, device: targetDevice || 'default' });
      else resolve({ ok: false, error: failureReason || 'Error de impresión' });
    });
  });
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
