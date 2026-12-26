/* Application de bureau LaTeX Home Edition (Electron) */
const { app, BrowserWindow, ipcMain, dialog, shell, Menu, nativeTheme } = require('electron');
const path = require('path');
const fs = require('fs');
const https = require('https');
const { autoUpdater } = require('electron-updater');

let win = null;
let pendingFile = null;       // fichier .lhe passé au lancement (double-clic dans l'explorateur)
let pendingLink = null;       // lien de partage lhe://… qui a lancé l'application

const isMac = process.platform === 'darwin';
const REPO = 'Slipers/latex-home-edition';
const RELEASES_URL = 'https://github.com/' + REPO + '/releases/latest';

const fileFromArgs = argv => argv.slice(app.isPackaged ? 1 : 2).find(a => /\.lhe$/i.test(a) && fs.existsSync(a));
const linkFromArgs = argv => argv.find(a => /^lhe:\/\//i.test(a));

/* Exécute du code dans la fenêtre (entrées de menu macOS) */
const inPage = js => { const w = focusedWin(); if (w && !w.isDestroyed()) w.webContents.executeJavaScript(js).catch(() => {}); };

/* Menu macOS : sans lui, Cmd+C, Cmd+V et Cmd+Q ne fonctionnent pas. */
function macMenu() {
  return Menu.buildFromTemplate([
    { label: 'LaTeX Home Edition', submenu: [
      { role: 'about', label: 'À propos de LaTeX Home Edition' },
      { label: 'Préférences…', accelerator: 'Cmd+,', click: () => inPage('L.dlgPrefs()') },
      { label: 'Modules complémentaires…', click: () => inPage('L.Market.show()') },
      { label: 'Mon compte…', click: () => inPage('L.dlgAccount()') },
      { type: 'separator' },
      { role: 'hide', label: 'Masquer LaTeX Home Edition' }, { role: 'hideOthers', label: 'Masquer les autres' }, { role: 'unhide', label: 'Tout afficher' },
      { type: 'separator' },
      { role: 'quit', label: 'Quitter LaTeX Home Edition' },
    ] },
    {
      label: 'Fichier',
      submenu: [
        { label: 'Nouveau document…', accelerator: 'Cmd+N', click: () => inPage('L.Home.show()') },
        { label: 'Nouvelle fenêtre (instance)', accelerator: 'Shift+Cmd+N', registerAccelerator: false, click: () => { if (prefs.multiInstance) newWindow(); else inPage('L.dlgPrefs()'); } },
        { label: 'Ouvrir…', accelerator: 'Cmd+O', click: () => inPage('App.open()') },
        { label: 'Enregistrer', accelerator: 'Cmd+S', click: () => inPage('App.save()') },
        { label: 'Enregistrer sous…', accelerator: 'Shift+Cmd+S', click: () => inPage('App.save(true)') },
        { type: 'separator' },
        { label: 'Exporter en PDF…', accelerator: 'Cmd+P', click: () => inPage('App.print()') },
        { label: 'Télécharger le fichier .tex', click: () => inPage('App.exportTex()') },
        { label: 'Importer un PDF…', click: () => inPage('L.dlgImportPdf()') },
        { type: 'separator' },
        { label: 'Partager une copie par lien…', click: () => inPage('L.dlgShare()') },
        { label: 'Ouvrir un lien de partage reçu…', click: () => inPage('L.dlgOpenShare()') },
        { label: 'Live Modification…', click: () => inPage('L.dlgCollab()') },
        { label: 'Mes fichiers…', click: () => inPage('L.Drive.dialog()') },
        { type: 'separator' },
        { role: 'close', label: 'Fermer la fenêtre' },
      ],
    },
    {
      label: 'Édition',
      submenu: [
        { label: 'Annuler', accelerator: 'Cmd+Z', click: () => inPage('App.undo()') },
        { label: 'Rétablir', accelerator: 'Shift+Cmd+Z', click: () => inPage('App.redo()') },
        { type: 'separator' },
        { role: 'cut', label: 'Couper' },
        { role: 'copy', label: 'Copier' },
        { role: 'paste', label: 'Coller' },
        { role: 'pasteAndMatchStyle', label: 'Coller sans mise en forme' },
        { role: 'selectAll', label: 'Tout sélectionner' },
        { type: 'separator' },
        { label: 'Rechercher…', accelerator: 'Cmd+F', click: () => inPage('L.FindBar.open()') },
        { label: 'Remplacer…', accelerator: 'Cmd+H', click: () => inPage('L.FindBar.open(true)') },
      ],
    },
    {
      label: 'Insertion',
      submenu: [
        { label: 'Formule dans le texte', accelerator: 'Cmd+M', click: () => inPage('App.insertInlineMath()') },
        { label: 'Équation centrée', accelerator: 'Shift+Cmd+M', click: () => inPage('App.insertBlock(L.newBlock("equation"))') },
        { label: 'Symboles…', click: () => inPage('App.openSymbols(null)') },
      ],
    },
    {
      // Pas de role 'viewMenu' : ses Cmd+/Cmd- zoomaient toute l'interface
      // (barres d'outils comprises) en plus de la feuille. Les raccourcis sont
      // affichés mais laissés à la page (registerAccelerator: false), qui zoome
      // la feuille seule — ou l'aperçu quand il est ouvert.
      label: 'Affichage',
      submenu: [
        { label: 'Zoom avant', accelerator: 'Cmd+=', registerAccelerator: false, click: () => inPage('App.zoomStep(1)') },
        { label: 'Zoom arrière', accelerator: 'Cmd+-', registerAccelerator: false, click: () => inPage('App.zoomStep(-1)') },
        { label: 'Taille réelle', accelerator: 'Cmd+0', registerAccelerator: false, click: () => inPage('App.zoomStep(0)') },
        { type: 'separator' },
        { label: 'Aperçu paginé', click: () => inPage('App.showPreview()') },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'Plein écran' },
        { role: 'toggleDevTools', label: 'Outils de développement' },
      ],
    },
    { role: 'windowMenu', label: 'Fenêtre' },
    {
      label: 'Aide',
      submenu: [
        { label: 'Aide et raccourcis', click: () => inPage('L.dlgHelp()') },
        { label: 'Rechercher des mises à jour…', click: () => checkUpdates(true) },
        { label: 'Page du projet sur GitHub', click: () => shell.openExternal(RELEASES_URL) },
      ],
    },
  ]);
}

/* ---------- Fenêtres ----------
   Par défaut, une seule fenêtre (relancer l'application la ramène au premier
   plan). Avec la préférence « plusieurs instances », chaque nouvelle fenêtre
   est une instance indépendante : son propre stockage (document, sauvegarde
   automatique, connexion au compte), dans une partition « instance-N ». */
const PREFS_FILE = () => path.join(app.getPath('userData'), 'preferences.json');
let prefs = { multiInstance: false, theme: 'light', paperDark: false };
function loadPrefs() { try { prefs = Object.assign(prefs, JSON.parse(fs.readFileSync(PREFS_FILE(), 'utf8'))); } catch (_) { /* première utilisation */ } }
/* Barre de titre et fond de fenêtre assortis au thème de l'application */
function applyTheme() { nativeTheme.themeSource = prefs.theme === 'auto' ? 'system' : prefs.theme === 'dark' ? 'dark' : 'light'; }
const winBg = () => (nativeTheme.shouldUseDarkColors ? '#0f1115' : '#e6e8ec');
function savePrefs() { try { fs.writeFileSync(PREFS_FILE(), JSON.stringify(prefs, null, 2)); } catch (_) { /* ignoré */ } }

const windows = new Set();
let quitting = false;
const focusedWin = () => { const f = BrowserWindow.getFocusedWindow(); return f && windows.has(f) ? f : win; };
const winOf = e => BrowserWindow.fromWebContents(e.sender) || focusedWin();

function createWindow(opts = {}) {
  // Numéro d'instance : 1 = stockage habituel, 2, 3… = stockages séparés
  const used = new Set(Array.from(windows).map(w => w._slot));
  let slot = 1;
  while (used.has(slot)) slot++;
  const w = new BrowserWindow({
    width: 1500, height: 950, minWidth: 1000, minHeight: 650,
    title: 'LaTeX Home Edition',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    backgroundColor: winBg(),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, spellcheck: true,
      partition: slot > 1 ? 'persist:instance-' + slot : undefined,
    },
  });
  w._slot = slot;
  w._pendingFile = opts.file || null;
  w._pendingLink = opts.link || null;
  windows.add(w);
  win = w;
  w.webContents.session.setSpellCheckerLanguages(['fr', 'en-US']);
  Menu.setApplicationMenu(isMac ? macMenu() : null);
  w.loadFile(path.join(__dirname, '..', 'index.html'));
  let shown = false;
  const show = () => { if (shown || w.isDestroyed()) return; shown = true; if (windows.size === 1) w.maximize(); w.show(); };
  w.once('ready-to-show', show);
  // Filet de sécurité : si le premier dessin tarde (pilote graphique…), on affiche quand même
  setTimeout(show, 4000);
  w.on('focus', () => { win = w; });
  // Les instances supplémentaires portent leur numéro dans le titre
  w.on('page-title-updated', (e, t) => { if (w._slot > 1) { e.preventDefault(); w.setTitle(t + ' — instance ' + w._slot); } });
  // Seule la feuille se zoome (géré dans la page) : on bloque le zoom de toute
  // la fenêtre (pincement, niveau de zoom mémorisé par Chromium).
  w.webContents.on('did-finish-load', () => {
    w.webContents.setZoomFactor(1);
    w.webContents.setVisualZoomLevelLimits(1, 1).catch(() => {});
  });
  // Un processus de rendu qui plante : on le recharge au lieu de laisser une fenêtre vide
  w.webContents.on('render-process-gone', (e, d) => { if (d.reason !== 'clean-exit' && !w.isDestroyed()) setTimeout(() => w.reload(), 500); });
  // Clic droit dans un texte : suggestions du correcteur du système sur un mot souligné (champs
  // hors de la feuille, ou si le dictionnaire de l'application n'a pas pu être chargé), puis
  // Couper / Copier / Coller. Sur la feuille, la page affiche sa propre bulle de corrections.
  w.webContents.on('context-menu', (e, p) => {
    if (!p.isEditable && !p.selectionText) return;
    const items = [];
    if (p.misspelledWord) {
      (p.dictionarySuggestions || []).slice(0, 6).forEach(s => items.push({ label: s, click: () => w.webContents.replaceMisspelling(s) }));
      if (!items.length) items.push({ label: 'Aucune suggestion', enabled: false });
      items.push({ type: 'separator' }, { label: 'Ajouter au dictionnaire', click: () => w.webContents.session.addWordToSpellCheckerDictionary(p.misspelledWord) }, { type: 'separator' });
    }
    if (p.isEditable) items.push({ label: 'Couper', role: 'cut', enabled: p.editFlags.canCut }, { label: 'Copier', role: 'copy', enabled: p.editFlags.canCopy },
      { label: 'Coller', role: 'paste', enabled: p.editFlags.canPaste }, { type: 'separator' }, { label: 'Tout sélectionner', role: 'selectAll' });
    else items.push({ label: 'Copier', role: 'copy', enabled: p.editFlags.canCopy });
    Menu.buildFromTemplate(items).popup({ window: w });
  });

  // Liens externes : navigateur par défaut ; Overleaf : fenêtre dédiée (formulaire POST)
  w.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://www.overleaf.com/')) return { action: 'allow', overrideBrowserWindowOptions: { width: 1400, height: 900, autoHideMenuBar: true } };
    if (/^(https?|mailto):/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  // Seule la page de l'application peut s'afficher dans la fenêtre : un fichier déposé hors
  // de la feuille (file://…) ne doit pas la remplacer (le document en cours disparaissait)
  w.webContents.on('will-navigate', (e, url) => {
    if (url.startsWith('file:') && /\/index\.html(\?[^#]*)?(#.*)?$/.test(url)) return;
    e.preventDefault();
    if (/^(https?|mailto):/.test(url)) shell.openExternal(url);
  });

  // Raccourcis utiles (menu masqué) : F12 outils, F11 plein écran
  w.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F12') w.webContents.toggleDevTools();
    if (input.type === 'keyDown' && input.key === 'F11') w.setFullScreen(!w.isFullScreen());
  });

  // Confirmation avant de fermer s'il reste des modifications non enregistrées
  let allowClose = false;
  w.on('close', async e => {
    if (allowClose || quitting) return;
    e.preventDefault();
    let dirty = false;
    try { dirty = await w.webContents.executeJavaScript('!!(window.App && (App.flushPending ? App.flushPending() : App.dirty))'); } catch (_) {}
    if (dirty) {
      const r = await dialog.showMessageBox(w, {
        type: 'question', buttons: ['Enregistrer', 'Quitter sans enregistrer', 'Annuler'], defaultId: 0, cancelId: 2,
        title: 'Modifications non enregistrées',
        message: 'Le document contient des modifications non enregistrées.',
        detail: 'Une copie est conservée automatiquement et sera rouverte au prochain lancement, mais vous pouvez aussi l\'enregistrer dans un fichier.',
      });
      if (r.response === 2) return;
      if (r.response === 0) {
        const ok = await w.webContents.executeJavaScript('App.save().then(() => !App.dirty)').catch(() => false);
        if (!ok) return;
      }
    }
    allowClose = true;
    w.close();
  });
  w.on('closed', () => { windows.delete(w); if (win === w) win = Array.from(windows).pop() || null; });
  return w;
}
function newWindow(opts) { const w = createWindow(opts); w.focus(); return w; }

/* ---------- Fichiers récents du PC (écran d'accueil) ----------
   Seuls les fichiers ouverts ou enregistrés par l'application y figurent, et la page
   ne peut relire QUE ceux-là : elle n'a pas accès au reste du disque. */
const RECENTS_FILE = () => path.join(app.getPath('userData'), 'recents.json');
let recents = null;
const samePath = (a, b) => process.platform === 'linux' ? a === b : a.toLowerCase() === b.toLowerCase();
function loadRecents() {
  if (recents) return recents;
  try { recents = JSON.parse(fs.readFileSync(RECENTS_FILE(), 'utf8')); } catch (_) { recents = []; }
  if (!Array.isArray(recents)) recents = [];
  recents = recents.filter(r => r && typeof r.path === 'string');
  return recents;
}
function saveRecents() { try { fs.writeFileSync(RECENTS_FILE(), JSON.stringify(recents.slice(0, 40))); } catch (_) { /* ignoré */ } }
function addRecent(p, oldPath) {
  if (!p) return;
  loadRecents();
  recents = recents.filter(r => !samePath(r.path, p) && !(oldPath && samePath(r.path, oldPath)));
  recents.unshift({ path: p, at: Date.now() });
  recents = recents.slice(0, 40);
  saveRecents();
}
/* Message clair pour une erreur de fichier (EBUSY : ouvert dans un autre programme…) */
function fileErr(err) {
  const c = err && err.code;
  if (c === 'EBUSY' || c === 'EPERM' || c === 'EACCES') return 'le fichier est ouvert dans un autre programme ou protégé en écriture (fermez-le, ou choisissez un autre nom).';
  if (c === 'ENOENT') return 'le fichier ou le dossier est introuvable.';
  if (c === 'ENOSPC') return 'le disque est plein.';
  return String((err && err.message) || err).split(NL)[0].slice(0, 160);
}
const isRecent = p => typeof p === 'string' && loadRecents().some(r => r.path === p);
function readDoc(p) { const text = fs.readFileSync(p, 'utf8'); addRecent(p); return { path: p, name: path.basename(p), text }; }
ipcMain.handle('lhe:recents', () => loadRecents().filter(r => fs.existsSync(r.path)).map(r => {
  let mtime = r.at; try { mtime = fs.statSync(r.path).mtimeMs; } catch (_) { /* ignoré */ }
  return { path: r.path, name: path.basename(r.path), at: r.at, mtime };
}));
ipcMain.handle('lhe:open-recent', (e, p) => { try { return isRecent(p) && fs.existsSync(p) ? readDoc(p) : null; } catch (_) { return null; } });
ipcMain.handle('lhe:peek-recent', (e, p) => { try { return isRecent(p) && fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null; } catch (_) { return null; } });
ipcMain.handle('lhe:forget-recent', (e, p) => { loadRecents(); recents = recents.filter(r => r.path !== p); saveRecents(); return true; });

/* ---------- Fichiers .lhe (dialogues natifs) ---------- */
ipcMain.handle('lhe:open', async e => {
  const r = await dialog.showOpenDialog(winOf(e), { title: 'Ouvrir un document', filters: [{ name: 'Document LaTeX Home Edition', extensions: ['lhe', 'json'] }], properties: ['openFile'] });
  if (r.canceled || !r.filePaths[0]) return null;
  try { return readDoc(r.filePaths[0]); } catch (err) { return { error: fileErr(err) }; }
});
// Renommer le fichier .lhe ouvert, dans son dossier — jamais par-dessus un autre fichier
ipcMain.handle('lhe:rename', async (e, { path: p, name }) => {
  if (typeof p !== 'string' || !/\.(lhe|json)$/i.test(p) || !fs.existsSync(p)) return { error: 'Le fichier d\'origine est introuvable.' };
  const base = String(name || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').replace(/\.(lhe|json)$/i, '').trim().replace(/[. ]+$/, '');
  if (!base) return { error: 'Nom de fichier invalide.' };
  const dest = path.join(path.dirname(p), base + '.lhe');
  try {
    if (dest.toLowerCase() === p.toLowerCase() && dest !== p) { fs.renameSync(p, dest); addRecent(dest, p); return { path: dest, name: path.basename(dest) }; }   // casse seulement
    if (dest === p) return { path: p, name: path.basename(p) };
    if (fs.existsSync(dest)) return { error: 'Un fichier « ' + path.basename(dest) + ' » existe déjà dans ce dossier : choisissez un autre nom.' };
    fs.renameSync(p, dest);
  } catch (err) { return { error: 'Renommage impossible : ' + fileErr(err) }; }
  app.addRecentDocument(dest);
  addRecent(dest, p);
  return { path: dest, name: path.basename(dest) };
});
ipcMain.handle('lhe:save', async (e, { path: p, name, data, saveAs }) => {
  if (p && !/.(lhe|json)$/i.test(p)) p = null;   // la page ne peut écrire qu'un document
  if (!p || saveAs) {
    const r = await dialog.showSaveDialog(winOf(e), { title: 'Enregistrer le document', defaultPath: name || 'document.lhe', filters: [{ name: 'Document LaTeX Home Edition', extensions: ['lhe'] }] });
    if (r.canceled || !r.filePath) return null;
    p = r.filePath;
  }
  try { fs.writeFileSync(p, data, 'utf8'); } catch (err) { return { error: fileErr(err) }; }
  app.addRecentDocument(p);
  addRecent(p);
  return { path: p, name: path.basename(p) };
});
ipcMain.handle('lhe:pending-link', e => { const w = winOf(e); const l = w && w._pendingLink; if (w) w._pendingLink = null; return l || null; });
ipcMain.handle('lhe:pending', e => {
  const w = winOf(e);
  const p = w && w._pendingFile; if (w) w._pendingFile = null;
  if (!p) return null;
  try { return readDoc(p); } catch (err) { return { error: fileErr(err) }; }
});
ipcMain.handle('lhe:prefs-get', () => prefs);
ipcMain.handle('lhe:prefs-set', (e, patch) => {
  if (patch && typeof patch.multiInstance === 'boolean') prefs.multiInstance = patch.multiInstance;
  if (patch && ['light', 'dark', 'auto'].includes(patch.theme)) { prefs.theme = patch.theme; applyTheme(); for (const w of windows) if (!w.isDestroyed()) w.setBackgroundColor(winBg()); }
  if (patch && typeof patch.paperDark === 'boolean') prefs.paperDark = patch.paperDark;
  savePrefs();
  return prefs;
});
ipcMain.handle('lhe:new-window', () => { if (prefs.multiInstance) newWindow(); return prefs.multiInstance; });

/* ---------- Export PDF natif (sans fenêtre d'impression) ---------- */
const PDF_OPTS = { printBackground: true, preferCSSPageSize: true, margins: { marginType: 'none' } };
ipcMain.handle('lhe:pdf', async (e, { name }) => {
  const r = await dialog.showSaveDialog(winOf(e), { title: 'Exporter en PDF', defaultPath: (name || 'document') + '.pdf', filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (r.canceled || !r.filePath) return null;
  try {
    const pdf = await e.sender.printToPDF(PDF_OPTS);
    fs.writeFileSync(r.filePath, pdf);
  } catch (err) { return { error: fileErr(err) }; }
  shell.openPath(r.filePath);
  return r.filePath;
});

// Le même PDF, rendu à la page sans l'écrire sur le disque (envoi dans CPGefiles)
ipcMain.handle('lhe:pdf-bytes', async e => {
  try { return { data: await e.sender.printToPDF(PDF_OPTS) }; } catch (err) { return { error: fileErr(err) }; }
});

/* ---------- Fichiers exportés (.tex, .zip) ---------- */
ipcMain.handle('lhe:export', async (e, { name, bytes }) => {
  const ext = path.extname(name).slice(1);
  const r = await dialog.showSaveDialog(winOf(e), { title: 'Exporter', defaultPath: name, filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
  if (r.canceled || !r.filePath) return null;
  try { fs.writeFileSync(r.filePath, Buffer.from(bytes)); } catch (err) { return { error: fileErr(err) }; }
  shell.showItemInFolder(r.filePath);
  return r.filePath;
});

/* ---------- Module « Exécution Python » (electron/python.js) ----------
   Le code s'exécute dans un dossier temporaire, ou dans le dossier du document
   s'il a été ouvert ou enregistré sur ce PC (pour lire un fichier de mesures
   rangé à côté). Seuls les dossiers de documents récents sont acceptés. */
const py = require('./python');
ipcMain.handle('lhe:py-check', (e, force) => py.check(!!force));
ipcMain.handle('lhe:py-run', (e, o) => {
  o = o || {};
  const dir = typeof o.docPath === 'string' && isRecent(o.docPath) ? path.dirname(o.docPath) : null;
  return py.run({ id: o.id, code: o.code, stdin: o.stdin, timeout: o.timeout, cwd: dir, interactive: !!o.interactive });
});
ipcMain.handle('lhe:py-poll', (e, id, from) => py.poll(id, from));
ipcMain.handle('lhe:py-send', (e, id, text) => py.send(id, text));
ipcMain.handle('lhe:py-eof', (e, id) => py.eof(id));
ipcMain.handle('lhe:py-stop', (e, id) => py.stop(id));
ipcMain.handle('lhe:py-install', () => py.install());

ipcMain.handle('lhe:version', () => app.getVersion());
ipcMain.handle('lhe:check-updates', () => checkUpdates(true));

/* ---------- Mises à jour obligatoires (GitHub Releases) ----------
   Au lancement puis toutes les heures : vérification sur GitHub. Une version plus récente
   est obligatoire : elle se télécharge aussitôt (on peut continuer à travailler pendant ce
   temps), puis l'application l'installe et redémarre après un court compte à rebours.
   Le document en cours est conservé (sauvegarde automatique, rouvert au redémarrage).
   Sans connexion, rien n'est bloqué : nouvel essai plus tard. */
const INSTALL_DELAY = 15;   // secondes entre la fin du téléchargement et l'installation
let manualCheck = false, busy = false, ready = false, installing = false, installTimer = null, retryTimer = null, macWarned = null;
function send(ch, payload) { for (const w of windows) if (!w.isDestroyed()) w.webContents.send(ch, payload); }
function sendTo(w, ch, payload) { if (w && !w.isDestroyed()) w.webContents.send(ch, payload); }
const NL = String.fromCharCode(10);
const errText = err => String((err && err.message) || err).split(NL)[0].slice(0, 200);
const plainNotes = n => {
  const t = Array.isArray(n) ? n.map(x => x.note || '').join(NL) : String(n || '');
  return t.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/(\r?\n){3,}/g, NL + NL).trim().slice(0, 700);
};
/* Comparaison de numéros de version (1.9.0 > 1.10 ? non : 1.10 > 1.9.0) */
function plusRecente(a, b) {
  const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    const x = pa[i] || 0, y = pb[i] || 0;
    if (x !== y) return x > y;
  }
  return false;
}

/* macOS : l'application n'est pas signée par Apple, l'installation automatique
   est donc impossible. On se contente de signaler la nouvelle version et
   d'ouvrir la page de téléchargement. */
function checkUpdatesMac(manual) {
  const req = https.get({
    host: 'api.github.com',
    path: '/repos/' + REPO + '/releases/latest',
    headers: { 'User-Agent': 'LaTeX-Home-Edition', Accept: 'application/vnd.github+json' },
  }, res => {
    let data = '';
    res.on('data', c => { data += c; });
    res.on('end', async () => {
      let info = null;
      try { info = JSON.parse(data); } catch (e) { /* ignoré */ }
      const tag = info && info.tag_name ? String(info.tag_name).replace(/^v/, '') : '';
      if (!tag) { if (manual) send('lhe:update', { state: 'error', message: 'réponse inattendue de GitHub' }); return; }
      if (!plusRecente(tag, app.getVersion())) { if (manual) send('lhe:update', { state: 'none', version: app.getVersion() }); return; }
      send('lhe:update', { state: 'manual', version: tag, url: info.html_url || RELEASES_URL });
      // l'avertissement s'affiche une fois par lancement ; la carte de rappel reste dans la fenêtre
      if (macWarned === tag && !manual) return;
      macWarned = tag;
      await dialog.showMessageBox(focusedWin(), {
        type: 'warning', buttons: ['Télécharger la mise à jour'], defaultId: 0, cancelId: 0, noLink: true,
        title: 'Mise à jour obligatoire',
        message: 'La version ' + tag + ' de LaTeX Home Edition est obligatoire.',
        detail: 'Vous utilisez la version ' + app.getVersion() + '.' + NL + NL
          + 'Sur macOS, l’application n’étant pas signée par Apple, la mise à jour se fait à la main :'
          + ' téléchargez le fichier .dmg, ouvrez-le et glissez l’application dans le dossier Applications'
          + ' pour remplacer l’ancienne. Vos documents ne sont pas touchés.',
      });
      shell.openExternal(info.html_url || RELEASES_URL);
    });
  });
  req.on('error', err => { if (manual) send('lhe:update', { state: 'error', message: errText(err) }); });
  req.setTimeout(15000, () => req.destroy(new Error('délai dépassé')));
}

function checkUpdates(manual = false) {
  if (!app.isPackaged) { if (manual) send('lhe:update', { state: 'dev' }); return; }
  if (busy) return;
  manualCheck = manual;
  if (isMac) { if (manual) send('lhe:update', { state: 'checking' }); checkUpdatesMac(manual); return; }
  if (process.env.LHE_UPDATE_URL) autoUpdater.setFeedURL({ provider: 'generic', url: process.env.LHE_UPDATE_URL });
  if (manual) send('lhe:update', { state: 'checking' });
  autoUpdater.checkForUpdates().catch(err => { if (manualCheck) send('lhe:update', { state: 'error', message: errText(err) }); });
}
autoUpdater.autoDownload = false;
autoUpdater.disableWebInstaller = true;
autoUpdater.autoInstallOnAppQuit = false;
autoUpdater.on('update-not-available', () => { if (manualCheck) send('lhe:update', { state: 'none', version: app.getVersion() }); });
// Échec du téléchargement (connexion…) : on ne bloque rien, nouvel essai dans 10 minutes
function updateFailed(err) {
  busy = false;
  send('lhe:update', { state: 'error', mandatory: true, message: errText(err) });
  clearTimeout(retryTimer);
  retryTimer = setTimeout(() => checkUpdates(false), 10 * 60 * 1000);
}
autoUpdater.on('update-available', info => {
  if (busy || ready) return;
  busy = true;
  send('lhe:update', { state: 'downloading', mandatory: true, version: info.version, percent: 0, notes: plainNotes(info.releaseNotes) });
  autoUpdater.downloadUpdate().catch(updateFailed);
});
autoUpdater.on('download-progress', p => send('lhe:update', { state: 'downloading', mandatory: true, percent: Math.round(p.percent) }));
autoUpdater.on('error', err => { if (busy) updateFailed(err); else if (manualCheck) send('lhe:update', { state: 'error', message: errText(err) }); });
autoUpdater.on('update-downloaded', info => {
  busy = false; ready = true;
  send('lhe:update', { state: 'ready', version: info.version, seconds: INSTALL_DELAY });
  clearTimeout(installTimer);
  installTimer = setTimeout(installUpdate, INSTALL_DELAY * 1000);
});
async function installUpdate() {
  if (!ready || installing) return;
  installing = true;
  clearTimeout(installTimer);
  send('lhe:update', { state: 'installing' });
  // La frappe des dernières secondes est enregistrée avant de fermer
  for (const w of windows) { try { await w.webContents.executeJavaScript('App.flushPending ? App.flushPending() : (App.autosaveNow && App.autosaveNow())'); } catch (_) {} }
  setTimeout(() => {
    quitting = true;
    // Installation silencieuse (/S) puis relance automatique de la nouvelle version
    autoUpdater.quitAndInstall(true, true);
  }, 1200);
}
// « Redémarrer maintenant » (sans attendre la fin du compte à rebours)
ipcMain.handle('lhe:install-update', () => { installUpdate(); });

/* ---------- Démarrage ---------- */
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  // Relance de l'application (raccourci, double-clic sur un .lhe, lien lhe://)
  app.on('second-instance', (e, argv) => {
    const f = fileFromArgs(argv), l = linkFromArgs(argv);
    if (prefs.multiInstance && !l) { newWindow({ file: f || null }); return; }
    const w = focusedWin();
    if (!w) { createWindow({ file: f, link: l }); return; }
    if (w.isMinimized()) w.restore();
    w.focus();
    if (f) { try { sendTo(w, 'lhe:open-file', readDoc(f)); } catch (err) { sendTo(w, 'lhe:open-file', { error: fileErr(err) }); } }
    if (l) sendTo(w, 'lhe:open-link', l);
  });
  // Liens lhe://… (partage, documents en direct) : l'application s'ouvre dessus
  // (Windows : clé de registre de l'utilisateur ; macOS : aussi déclaré dans Info.plist)
  if (app.isPackaged) app.setAsDefaultProtocolClient('lhe');
  app.on('open-url', (e, url) => {
    e.preventDefault();
    if (!/^lhe:\/\//i.test(url)) return;
    const w = focusedWin();
    if (!w || w.isDestroyed()) { pendingLink = url; return; }
    if (w.isMinimized()) w.restore();
    w.focus();
    sendTo(w, 'lhe:open-link', url);
  });
  // macOS : double-clic sur un .lhe dans le Finder
  app.on('open-file', (e, p) => {
    e.preventDefault();
    if (!/\.lhe$/i.test(p) || !fs.existsSync(p)) return;
    const w = focusedWin();
    if (!w || w.isDestroyed()) { pendingFile = p; return; }
    if (prefs.multiInstance) { newWindow({ file: p }); return; }
    try {
      if (w.isMinimized()) w.restore();
      w.focus();
      sendTo(w, 'lhe:open-file', readDoc(p));
    } catch (err) { sendTo(w, 'lhe:open-file', { error: fileErr(err) }); }
  });
  pendingFile = fileFromArgs(process.argv);
  pendingLink = pendingLink || linkFromArgs(process.argv);
  app.setAppUserModelId('com.slipers.latexhome');
  app.whenReady().then(() => {
    loadPrefs();
    applyTheme();
    createWindow({ file: pendingFile, link: pendingLink });
    pendingFile = pendingLink = null;
    setTimeout(() => checkUpdates(false), 2500);
    setInterval(() => checkUpdates(false), 60 * 60 * 1000);
  });
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', () => py.stopAll());   // un programme qui attend une saisie ne reste pas ouvert
  app.on('activate', () => { if (!windows.size) createWindow(); });
}
