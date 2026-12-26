/* Pont sécurisé entre la page et le système (fichiers, PDF, mises à jour) */
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('lheDesktop', {
  open: () => ipcRenderer.invoke('lhe:open'),
  save: opts => ipcRenderer.invoke('lhe:save', opts),
  rename: (path, name) => ipcRenderer.invoke('lhe:rename', { path, name }),
  recents: () => ipcRenderer.invoke('lhe:recents'),
  openRecent: path => ipcRenderer.invoke('lhe:open-recent', path),
  peekRecent: path => ipcRenderer.invoke('lhe:peek-recent', path),
  forgetRecent: path => ipcRenderer.invoke('lhe:forget-recent', path),
  pendingFile: () => ipcRenderer.invoke('lhe:pending'),
  pendingLink: () => ipcRenderer.invoke('lhe:pending-link'),
  getPrefs: () => ipcRenderer.invoke('lhe:prefs-get'),
  setPrefs: patch => ipcRenderer.invoke('lhe:prefs-set', patch),
  newWindow: () => ipcRenderer.invoke('lhe:new-window'),
  exportPdf: name => ipcRenderer.invoke('lhe:pdf', { name }),
  pdfBytes: () => ipcRenderer.invoke('lhe:pdf-bytes'),
  exportFile: (name, bytes) => ipcRenderer.invoke('lhe:export', { name, bytes }),
  version: () => ipcRenderer.invoke('lhe:version'),
  checkUpdates: () => ipcRenderer.invoke('lhe:check-updates'),
  installUpdate: () => ipcRenderer.invoke('lhe:install-update'),
  // Module « Exécution Python »
  py: {
    check: force => ipcRenderer.invoke('lhe:py-check', force),
    run: opts => ipcRenderer.invoke('lhe:py-run', opts),
    poll: (id, from) => ipcRenderer.invoke('lhe:py-poll', id, from),
    send: (id, text) => ipcRenderer.invoke('lhe:py-send', id, text),
    eof: id => ipcRenderer.invoke('lhe:py-eof', id),
    stop: id => ipcRenderer.invoke('lhe:py-stop', id),
    install: () => ipcRenderer.invoke('lhe:py-install'),
  },
  onUpdate: cb => ipcRenderer.on('lhe:update', (e, info) => cb(info)),
  onOpenFile: cb => ipcRenderer.on('lhe:open-file', (e, f) => cb(f)),
  onOpenLink: cb => ipcRenderer.on('lhe:open-link', (e, url) => cb(url)),
});
