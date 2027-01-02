const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('rcwDesktop', {
  isDesktop: true,
  printSilent: (kind) => ipcRenderer.invoke('rcw-print-silent', kind === 'a4' ? 'a4' : 'thermal'),
  getPrinters: () => ipcRenderer.invoke('rcw-get-printers')
});
