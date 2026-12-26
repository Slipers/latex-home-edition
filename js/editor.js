/* Éditeur visuel : saisie directe sur la feuille, blocs, clavier, glisser-déposer */

const PUA = '\ue000';   // marqueur temporaire de position du curseur

window.App = {
  doc: null, sel: null, history: [], future: [], last: '', dirty: false,
  fileName: null, fileHandle: null, focusAfter: null, lastRange: null, lastCell: null,
};

/* ---------- Catalogue des éléments insérables ---------- */
L.ITEMS = [
  { g: 'Texte', fam: 'txt', key: 'paragraph', label: 'Paragraphe', icon: '¶', kw: 'texte paragraphe', make: () => L.newBlock('paragraph') },
  { g: 'Texte', fam: 'txt', key: 'h1', label: 'Section', icon: '1', kw: 'titre section chapitre partie', make: () => L.newBlock('heading', { level: 1 }) },
  { g: 'Texte', fam: 'txt', key: 'h2', label: 'Sous-section', icon: '1.1', kw: 'titre sous-section', make: () => L.newBlock('heading', { level: 2 }) },
  { g: 'Texte', fam: 'txt', key: 'h3', label: 'Sous-sous-section', icon: '1.1.1', kw: 'titre sous-sous-section', make: () => L.newBlock('heading', { level: 3 }) },
  { g: 'Texte', fam: 'txt', key: 'ul', label: 'Liste à puces', icon: '–', kw: 'liste puces tirets', make: () => L.newBlock('list', { style: 'bullet' }) },
  { g: 'Texte', fam: 'txt', key: 'ol', label: 'Liste numérotée', icon: '1.', kw: 'liste numerotee questions', make: () => L.newBlock('list', { style: 'number' }) },
  { g: 'Formules', fam: 'math', key: 'equation', label: 'Équation', icon: '(1)', kw: 'equation formule math centree', make: () => L.newBlock('equation') },
  { g: 'Formules', fam: 'math', key: 'imath', label: 'Formule dans le texte', icon: '∑', kw: 'formule inline math', action: () => App.insertInlineMath() },
  { g: 'Formules', fam: 'math', key: 'tabvar', label: 'Tableau de variations', icon: '↗↘', kw: 'tableau variations fonction derivee tkz', make: () => L.newTabvar('variations') },
  { g: 'Formules', fam: 'math', key: 'tabsign', label: 'Tableau de signes', icon: '+ −', kw: 'tableau signes produit quotient', make: () => L.newTabvar('signes') },
  { g: 'Formules', fam: 'math', key: 'avancement', label: 'Tableau d\'avancement', icon: 'x', kw: 'tableau avancement chimie reaction xmax reactif limitant', action: o => L.dlgAvancement(b => App.insertBlock(b, o)) },
  { g: 'Encadrés', fam: 'box', key: 'theoreme', label: 'Théorème', icon: 'Th', kw: 'theoreme', make: () => L.newBlock('box', { kind: 'theoreme' }) },
  { g: 'Encadrés', fam: 'box', key: 'definition', label: 'Définition', icon: 'Déf', kw: 'definition', make: () => L.newBlock('box', { kind: 'definition' }) },
  { g: 'Encadrés', fam: 'box', key: 'proposition', label: 'Proposition', icon: 'Pr', kw: 'proposition', make: () => L.newBlock('box', { kind: 'proposition' }) },
  { g: 'Encadrés', fam: 'box', key: 'propriete', label: 'Propriété', icon: 'Pté', kw: 'propriete', make: () => L.newBlock('box', { kind: 'propriete' }) },
  { g: 'Encadrés', fam: 'box', key: 'lemme', label: 'Lemme', icon: 'Lm', kw: 'lemme', make: () => L.newBlock('box', { kind: 'lemme' }) },
  { g: 'Encadrés', fam: 'box', key: 'corollaire', label: 'Corollaire', icon: 'Cor', kw: 'corollaire', make: () => L.newBlock('box', { kind: 'corollaire' }) },
  { g: 'Encadrés', fam: 'box', key: 'preuve', label: 'Démonstration', icon: '□', kw: 'demonstration preuve', make: () => L.newBlock('box', { kind: 'preuve' }) },
  { g: 'Encadrés', fam: 'box', key: 'exemple', label: 'Exemple', icon: 'Ex', kw: 'exemple', make: () => L.newBlock('box', { kind: 'exemple' }) },
  { g: 'Encadrés', fam: 'box', key: 'remarque', label: 'Remarque', icon: 'Rq', kw: 'remarque note', make: () => L.newBlock('box', { kind: 'remarque' }) },
  { g: 'Encadrés', fam: 'box', key: 'methode', label: 'Méthode', icon: 'M', kw: 'methode', make: () => L.newBlock('box', { kind: 'methode' }) },
  { g: 'Encadrés', fam: 'box', key: 'rappel', label: 'Rappel', icon: 'Rap', kw: 'rappel', make: () => L.newBlock('box', { kind: 'rappel' }) },
  { g: 'Encadrés', fam: 'box', key: 'aretenir', label: 'À retenir', icon: '!', kw: 'a retenir important essentiel', make: () => L.newBlock('box', { kind: 'aretenir' }) },
  { g: 'Encadrés', fam: 'box', key: 'cadre', label: 'Encadré gris', icon: '▣', kw: 'encadre gris cadre fond formule importante', make: () => L.newBlock('box', { kind: 'cadre' }) },
  { g: 'Encadrés', fam: 'box', key: 'resume', label: 'Résumé', icon: 'Rés', kw: 'resume abstract', make: () => L.newBlock('box', { kind: 'resume' }) },
  { g: 'Exercices', fam: 'exo', key: 'exercice', label: 'Exercice', icon: '✎', kw: 'exercice', make: () => L.newBlock('box', { kind: 'exercice' }) },
  { g: 'Exercices', fam: 'exo', key: 'question', label: 'Question', icon: 'Q', kw: 'question', make: () => L.newBlock('box', { kind: 'question' }) },
  { g: 'Exercices', fam: 'exo', key: 'correction', label: 'Correction (bleue)', icon: '✔', kw: 'correction corrige solution reponse bleu', make: () => L.newBlock('box', { kind: 'correction', indent: 1 }) },
  { g: 'Exercices', fam: 'exo', key: 'solution', label: 'Solution / corrigé', icon: '✓', kw: 'solution corrige correction', make: () => L.newBlock('box', { kind: 'solution' }) },
  { g: 'Figures et tableaux', fam: 'obj', key: 'table', label: 'Tableau', icon: '▦', kw: 'tableau table mesures donnees', make: () => L.newBlock('table') },
  { g: 'Figures et tableaux', fam: 'obj', key: 'figure', label: 'Image / figure', icon: '🖼', kw: 'image figure graphique photo schema', make: () => L.newBlock('figure') },
  { g: 'Figures et tableaux', fam: 'obj', key: 'tikzdraw', mod: 'tikzdraw', label: 'Dessin à la souris', icon: '✎△', kw: 'dessin souris tikz visuel geometrie figure repere courbe fonction graphe triangle cercle angle vecteur force physique optique tracer', action: o => L.dlgTikzDraw(null, b => App.insertBlock(b, o)) },
  { g: 'Figures et tableaux', fam: 'obj', key: 'schemabloc', mod: 'schemabloc', label: 'Schéma-bloc', icon: '▭→', kw: 'schema bloc blocs asservissement si sii sciences ingenieur boucle fermee comparateur sommateur fonction transfert chaine energie information diagramme fonctionnel', action: o => L.dlgSchemaBloc(null, b => App.insertBlock(b, o)) },
  { g: 'Figures et tableaux', fam: 'obj', key: 'lewis', mod: 'lewis', label: 'Schéma de Lewis', icon: 'Ö', kw: 'lewis schema chimie molecule ion atome liaison doublet non liant electron celibataire radical lacune charge formelle octet mesomerie fleche courbe', action: o => L.dlgLewis(null, b => App.insertBlock(b, o)) },
  { g: 'Figures et tableaux', fam: 'obj', key: 'circuit', mod: 'circuit', label: 'Circuit électrique', icon: '⊣⊢', kw: 'circuit electrique electricite electrocinetique physique schema montage resistance condensateur bobine generateur gbf pile diode photodiode amperemetre voltmetre multimetre ali aop rc rl rlc thevenin norton maille tension courant', action: o => L.dlgCircuit(null, b => App.insertBlock(b, o)) },
  { g: 'Figures et tableaux', fam: 'obj', key: 'tikz', label: 'Dessin TikZ', icon: 'TikZ', kw: 'tikz dessin schema figure geometrie tracer courbe repere cercle triangle graphe', make: () => L.newBlock('tikz') },
  { g: 'Figures et tableaux', fam: 'obj', key: 'tables2', label: 'Tableaux côte à côte', icon: '▦▦', kw: 'tableaux cote a cote deux colonnes grille autoevaluation', make: () => L.newCols('table') },
  { g: 'Figures et tableaux', fam: 'obj', key: 'figures2', label: '2 images côte à côte', icon: '🖼🖼', kw: 'images figures cote a cote deux photos', make: () => L.newCols('figure') },
  { g: 'Figures et tableaux', fam: 'obj', key: 'figures3', label: '3 images côte à côte', icon: '🖼🖼', kw: 'images figures cote a cote trois photos 3 colonnes', make: () => L.newCols('figure', 3) },
  { g: 'Figures et tableaux', fam: 'obj', key: 'figures4', label: '4 images côte à côte', icon: '🖼🖼', kw: 'images figures cote a cote quatre photos 4 colonnes', make: () => L.newCols('figure', 4) },
  { g: 'Figures et tableaux', fam: 'obj', key: 'cols2', label: 'Deux colonnes', icon: '▯▯', kw: 'deux colonnes cote a cote texte', make: () => L.newCols('paragraph') },
  { g: 'Figures et tableaux', fam: 'obj', key: 'code', label: 'Code informatique', icon: '{ }', kw: 'code programme python algorithme', make: () => L.newBlock('code') },
  { g: 'Mise en page', fam: 'page', key: 'pagebreak', label: 'Saut de page', icon: '⤓', kw: 'saut page nouvelle', make: () => L.newBlock('pagebreak') },
  { g: 'Mise en page', fam: 'page', key: 'vspace', label: 'Espace vertical', icon: '↕', kw: 'espace vertical blanc saut ligne', make: () => L.newBlock('vspace') },
  { g: 'Mise en page', fam: 'page', key: 'rule', label: 'Ligne de séparation', icon: '―', kw: 'ligne trait separation horizontale', make: () => L.newBlock('rule') },
  { g: 'Mise en page', fam: 'page', key: 'rtag', label: 'Texte à droite (barème…)', icon: '⇥', kw: 'texte droite bareme points note marge aligner', action: () => App.rightTextDialog() },
  { g: 'Mise en page', fam: 'page', key: 'hfill', label: 'Espace extensible', icon: '⟷', kw: 'espace extensible droite aligner hfill tabulation', action: () => App.insertHfill() },
  { g: 'Mise en page', fam: 'page', key: 'pnote', label: 'Texte en bas de page', icon: '↧', kw: 'bas de page pied note remarque texte page', make: () => L.newBlock('pnote') },
  { g: 'Mise en page', fam: 'page', key: 'toc', label: 'Table des matières', icon: '≡', kw: 'table matieres sommaire', action: () => { App.doc.meta.toc = true; App.commit(); App.render(); L.toast('Table des matières ajoutée sous le titre'); } },
  { g: 'Mise en page', fam: 'page', key: 'bibliography', label: 'Bibliographie', icon: '[1]', kw: 'bibliographie references sources', make: () => L.newBlock('bibliography') },
  { g: 'Importer', fam: 'imp', key: 'importtex', label: 'Importer du code LaTeX', icon: 'TeX', kw: 'importer coller code latex convertir', action: () => L.dlgImportLatex() },
  { g: 'Importer', fam: 'imp', key: 'importpdf', label: 'Importer un PDF ou un .tex', icon: 'PDF', kw: 'importer pdf convertir fichier tex', action: () => L.dlgImportPdf() },
];
// Un élément fourni par un module complémentaire (champ mod) n'apparaît que si le module est installé
L.itemOn = it => !it.mod || !!(L.Modules && L.Modules.installed(it.mod));

const TYPE_INFO = {
  paragraph: ['¶', 'Paragraphe'], heading: ['§', 'Titre'], equation: ['(1)', 'Équation'], list: ['1.', 'Liste'],
  box: ['Th', 'Encadré'], table: ['▦', 'Tableau'], figure: ['🖼', 'Figure'], code: ['{ }', 'Code'], tikz: ['✎', 'Dessin TikZ'],
  tabvar: ['↗↘', 'Tableau de variations / signes'], cols: ['▯▯', 'Côte à côte'], rule: ['―', 'Ligne de séparation'], pnote: ['↧', 'Texte en bas de page'], vspace: ['↕', 'Espace vertical'], pagebreak: ['⤓', 'Saut de page'], bibliography: ['[1]', 'Bibliographie'],
};
const TYPE_FAM = { paragraph: 'txt', heading: 'txt', list: 'txt', equation: 'math', tabvar: 'math', table: 'obj', figure: 'obj', code: 'obj', tikz: 'obj', cols: 'obj', rule: 'page', pnote: 'page', vspace: 'page', pagebreak: 'page', bibliography: 'page' };

/* Classe d'une icône d'élément : teinte de sa famille, police réduite si le texte est long */
L.icClass = (icon, fam) => { const n = Array.from(String(icon || '')).length; return 'ic fam-' + (fam || 'txt') + (n > 4 ? ' xs' : n > 2 ? ' sm' : ''); };
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/* Haut \u00e0 l'\u00e9cran d'une position de texte (null si introuvable). Une position repli\u00e9e n'a
   parfois pas de rectangle : on mesure alors le caract\u00e8re qui suit (ou celui d'avant). */
function rangeTop(rg) {
  let rc = rg.getClientRects()[0];
  if (!rc || (!rc.top && !rc.bottom)) {
    const r = rg.cloneRange(), n = r.startContainer, o = r.startOffset;
    if (n.nodeType === 3 && o < n.nodeValue.length) { r.setEnd(n, o + 1); rc = r.getClientRects()[0]; }
    else if (n.nodeType === 3 && o > 0) { r.setStart(n, o - 1); r.setEnd(n, o); rc = r.getClientRects()[0]; }
    else { const el = n.nodeType === 1 ? (n.childNodes[o] || n) : n.parentElement; if (el && el.getBoundingClientRect) rc = el.getBoundingClientRect(); }
  }
  return rc && (rc.top || rc.bottom) ? rc.top : null;
}

Object.assign(App, {
  /* ================= État & historique ================= */
  load(doc, fileName) {
    doc.meta = L.fixMeta(Object.assign(L.defaultMeta(), doc.meta || {}));
    doc.bib = doc.bib || [];
    doc.assets = doc.assets || {};
    if (!doc.blocks || !doc.blocks.length) doc.blocks = [L.newBlock('paragraph')];
    L.adoptImages(doc);
    this.doc = doc;
    this.sel = null;
    this.history = []; this.future = [];
    this.last = this.snapshot();
    this.dirty = false;
    if (fileName !== undefined) this.fileName = fileName;
    // Un document chargé n'est relié à aucun fichier du PC : seule l'ouverture d'un
    // fichier (openText) en pose un, APRÈS ce chargement. Sinon « Nouveau » puis
    // « Enregistrer » écrasait sans prévenir le fichier ouvert juste avant.
    this.filePath = null; this.fileHandle = null;
    L.MathDock.cancel();
    this.render();
    this.updateName();
    L.$('#desk').scrollTop = 0;
    if (L.CPGE) L.CPGE.docLoaded();
    if (L.Drive) L.Drive.docLoaded();   // fichier en ligne : lié seulement s'il vient de « Mes fichiers »
    if (L.Home && !this._keepHome) L.Home.hide();   // un document s'ouvre : on quitte l'écran d'accueil
    this.autosave();
    if (L.Live) L.Live.docLoaded();   // partage : envoi des modifications / nouvelles versions
    if (L.Collab) L.Collab.docLoaded(); // Live Modification : (re)connexion au document en ligne
  },
  snapshot() { const d = this.doc; return JSON.stringify({ meta: d.meta, blocks: d.blocks, bib: d.bib }); },
  commit() {
    const s = this.snapshot();
    if (s === this.last) return;
    this.history.push(this.last);
    if (this.history.length > 150) this.history.shift();
    this.last = s; this.future = [];
    this.setDirty(true);
    this.autosave();
    if (L.Collab) L.Collab.localChanged();
  },
  commitSoon: L.debounce(() => App.commit(), 450),
  restore(s) {
    const o = JSON.parse(s);
    // Blocs inchangés : les mêmes objets sont gardés, leur affichage aussi (voir patchFlow)
    const cur = new Map(this.doc.blocks.map(b => [b.id, b]));
    const blocks = o.blocks.map(b => { const c = cur.get(b.id); return c && JSON.stringify(c) === JSON.stringify(b) ? c : b; });
    const before = this.fieldTexts();
    Object.assign(this.doc, { meta: o.meta, blocks, bib: o.bib });
    if (this.sel && !L.find(this.doc, this.sel)) this.sel = null;
    this.render();
    this.caretToChange(before);
    this.setDirty(true);
    this.autosave();
  },
  /* Annuler / rétablir : le curseur va là où le texte vient de changer (il disparaissait,
     il fallait recliquer dans la feuille avant de continuer à écrire) */
  fieldTexts() {
    const ae = document.activeElement;
    if (!L.Collab || !L.Collab.textOf || (ae && ae !== document.body && !L.$('#paper').contains(ae))) return null;
    return new Map(this.allFields().map(f => [f.dataset.b + '|' + f.dataset.f, L.Collab.textOf(f)]));
  },
  caretToChange(before) {
    if (!before || L.$('#paper').offsetParent === null) return;
    const now = this.allFields(), key = f => f.dataset.b + '|' + f.dataset.f;
    const put = (f, off) => {
      f.focus({ preventScroll: true });
      try { const r = L.Collab.rangeAt(f, off), s = window.getSelection(); s.removeAllRanges(); s.addRange(r); } catch (e) { /* position disparue */ }
      this.ensureCaretVisible();
    };
    const f = now.find(x => before.get(key(x)) !== L.Collab.textOf(x));
    if (f) {
      const t = L.Collab.textOf(f), o = before.get(key(f)) || '', n = Math.min(t.length, o.length);
      let p = 0, q = 0;
      while (p < n && t[p] === o[p]) p++;
      while (q < n - p && t[t.length - 1 - q] === o[o.length - 1 - q]) q++;
      put(f, now.length < before.size ? p : t.length - q);       // paragraphes recollés : au point de coupure
      return;
    }
    // Des champs ont seulement disparu : à la fin de celui qui les précédait
    const left = new Map(now.map(x => [key(x), x]));
    let prev = null;
    for (const k of before.keys()) { if (!left.has(k)) break; prev = left.get(k); }
    if (now.length < before.size && prev) put(prev, L.Collab.textOf(prev).length);
  },
  undo() {
    // Live Modification : on n'annule que ses propres modifications, pas celles des autres
    if (L.Collab && L.Collab.active()) return L.Collab.undo();
    this.commit();
    if (!this.history.length) return L.toast('Rien à annuler');
    this.future.push(this.last);
    this.last = this.history.pop();
    this.restore(this.last);
  },
  redo() {
    if (L.Collab && L.Collab.active()) return L.Collab.redo();
    if (!this.future.length) return L.toast('Rien à rétablir');
    this.history.push(this.last);
    this.last = this.future.pop();
    this.restore(this.last);
  },
  setDirty(v) {
    // Document en Live Modification : tout est enregistré en ligne ; « non enregistré »
    // veut seulement dire « modifications pas encore envoyées »
    const live = L.Collab && L.Collab.active();
    this.dirty = live ? L.Collab.hasPending() : v;
    L.$('#docName').classList.toggle('dirty', this.dirty);
    this.saveInfo();
    if (v && L.Live) L.Live.changed();
    if (v && L.Drive) L.Drive.changed();   // fichier en ligne : enregistrement automatique
  },
  /* Fichier d'où vient le document et modifications non enregistrées : relus au démarrage
     avec la sauvegarde automatique */
  saveInfo() {
    L.store.set('lhe-autosave-info', JSON.stringify({ fileName: this.fileName || null, filePath: this.filePath || null, dirty: !!this.dirty }));
  },
  updateName() {
    const t = L.plain(this.doc.meta.title);
    L.$('#docName').textContent = this.fileName || (t ? t : 'Sans titre');
    document.title = (t || 'Sans titre') + ' — LaTeX Home Edition';
    if (L.updateCorrGroup) L.updateCorrGroup();
    this.saveInfo();   // nom ou fichier changé (renommage, Enregistrer sous…)
  },
  autosave: L.debounce(() => App.autosaveNow(), 800),
  /* Sauvegarde automatique immédiate. Seules les images encore utilisées sont gardées :
     une image remplacée restait sinon dans le document et finissait par remplir le
     stockage du navigateur (sauvegarde automatique impossible). */
  autosaveNow() {
    if (!App.doc) return;
    const d = App.doc, used = {}, json = JSON.stringify(d.blocks);
    Object.keys(d.assets || {}).forEach(k => { if (json.includes(k)) used[k] = d.assets[k]; });
    const ok = L.store.set('lhe-autosave', JSON.stringify({ meta: d.meta, blocks: d.blocks, bib: d.bib, assets: used }));
    App.saveInfo();
    if (!ok && !App._warnedQuota) { App._warnedQuota = true; L.toast('Sauvegarde automatique impossible (images trop lourdes) : pensez à « Enregistrer ».', 'err'); }
    return ok;
  },

  /* ================= Rendu ================= */
  render() {
    const paper = L.$('#paper');
    const anchor = this.captureAnchor();
    paper.className = 'paper ' + L.pageClasses(this.doc.meta);
    this.patchFlow(paper, L.renderDoc(this.doc, 'edit'));
    this.applyFits();
    if (this.sel) { const el = this.blockEl(this.sel); if (el) el.classList.add('sel'); else this.sel = null; }
    this.updateOutline();
    this.updateProps();
    this.updateName();
    this.layoutSheets(true);
    this.restoreAnchor(anchor);
    if (this.focusAfter) {
      const fa = this.focusAfter; this.focusAfter = null;
      this.applyFocus(fa);
    }
    this.pagesSoon();
    if (L.Collab) L.Collab.afterRender();
    if (L.Comments) L.Comments.redraw();
    if (L.Spell) L.Spell.refresh(true);
  },

  /* Remplace seulement les blocs qui ont changé. Un bloc est gardé tel quel si ce qu'il affiche
     est exactement ce que le nouveau rendu donne, et s'il vient des mêmes objets du document
     (ses boutons agissent sur eux). Le reste de la feuille n'est ni recréé ni remis en page :
     Entrée, une suppression ou un réglage restent immédiats dans un long document. */
  patchFlow(paper, next) {
    const flow = paper.querySelector(':scope > .flow');
    const objs = b => { const o = []; L.walk([b], x => { o.push(x); }); return o; };
    const own = new Map(this.doc.blocks.map(b => [b.id, b]));
    Array.from(next.children).forEach(el => { const b = own.get(el.dataset.id); if (b) el._objs = objs(b); });
    if (!flow) { paper.replaceChildren(next); return; }
    // Comme si tout était recréé : plus rien n'a le curseur (il est replacé ensuite par focusAfter)
    const ae = document.activeElement;
    if (ae && flow.contains(ae)) ae.blur();
    const s = window.getSelection();
    if (s.rangeCount && flow.contains(s.anchorNode)) s.removeAllRanges();
    L.$$('.blk.sel, .blk.msel', flow).forEach(x => x.classList.remove('sel', 'msel'));
    flow.querySelectorAll('.pg-sp').forEach(x => x.remove());
    const old = new Map();
    Array.from(flow.children).forEach(el => { if (el.dataset.id) old.set(el.dataset.id, el); });
    const same = (a, b) => {
      if (!a || !a._objs || !b._objs || a._objs.length !== b._objs.length || !a._objs.every((o, i) => o === b._objs[i])) return false;
      return a.isEqualNode(b);
    };
    let at = flow.firstChild;
    for (const el of Array.from(next.children)) {
      const o = old.get(el.dataset.id), keep = same(o, el) ? o : el;
      if (keep === at) { at = at.nextSibling; continue; }
      flow.insertBefore(keep, at);
      if (o && o !== keep) { if (o === at) at = at.nextSibling; o.remove(); }
    }
    while (at) { const n = at.nextSibling; at.remove(); at = n; }
    // Les calques (curseurs des autres, passages commentés) sont redessinés par leurs modules
    Array.from(paper.children).forEach(x => { if (x !== flow) x.remove(); });
  },

  /* ================= Pas de défilement parasite =================
     Avant de redessiner, on retient où se trouve à l'écran le bloc en cours d'édition ;
     après, on remet ce bloc exactement au même endroit. */
  captureAnchor() {
    const desk = L.$('#desk');
    const ids = [];
    const ae = document.activeElement;
    const ab = ae && ae.closest && ae.closest('#paper .blk');
    if (ab) ids.push(ab.dataset.id);
    if (this.focusAfter && this.focusAfter.id) ids.push(this.focusAfter.id);
    if (this.sel) ids.push(this.sel);
    const top0 = desk.getBoundingClientRect().top;
    const list = [];
    ids.forEach(id => { const el = this.blockEl(id); if (el) list.push({ id, y: el.getBoundingClientRect().top - top0 }); });
    // Sinon : le premier bloc visible
    if (!list.length) {
      const vis = L.$$('#paper .flow > .blk').find(el => el.getBoundingClientRect().bottom > top0 + 10);
      if (vis) list.push({ id: vis.dataset.id, y: vis.getBoundingClientRect().top - top0 });
    }
    return { list, scroll: desk.scrollTop };
  },
  restoreAnchor(a) {
    if (!a) return;
    const desk = L.$('#desk');
    desk.scrollTop = a.scroll;
    const top0 = desk.getBoundingClientRect().top;
    for (const c of a.list) {
      const el = this.blockEl(c.id);
      if (!el) continue;
      desk.scrollTop += (el.getBoundingClientRect().top - top0) - c.y;
      return;
    }
  },
  /* Ce que l'on regarde, au caractère près : le curseur s'il est à l'écran, sinon le texte
     en haut de l'écran. Sert à garder l'écran immobile quand la mise en page bouge
     (changements de page, modifications d'un autre utilisateur en Live…). */
  viewAnchor() {
    const desk = L.$('#desk'), paper = L.$('#paper');
    if (!paper.querySelector(':scope > .flow')) return null;
    const d = desk.getBoundingClientRect();
    const s = window.getSelection();
    if (s.rangeCount && paper.contains(s.anchorNode)) {
      const rg = s.getRangeAt(0).cloneRange();
      const y = rangeTop(rg);
      if (y !== null && y >= d.top - 60 && y <= d.bottom + 60) return { range: rg, y: y - d.top, caret: true };
    }
    // Le texte en haut de l'écran : on sonde quelques points sous le bord
    const pr = paper.getBoundingClientRect();
    if (document.caretRangeFromPoint) {
      for (let y = Math.max(d.top, pr.top) + 12; y < d.top + d.height / 2; y += 20) {
        for (const fx of [0.3, 0.5]) {
          const rg = document.caretRangeFromPoint(pr.left + pr.width * fx, y);
          const n = rg && rg.startContainer;
          const el = n && (n.nodeType === 1 ? n : n.parentElement);
          if (!n || n.nodeType !== 3 || !el.closest('#paper [data-f]') || el.closest('.pg-float, .sheets, .collab-layer, .cmt-layer')) continue;
          const ty = rangeTop(rg);
          if (ty !== null && ty >= d.top - 2) return { range: rg, y: ty - d.top };
        }
      }
    }
    const vis = L.$$('#paper .flow > .blk').find(el => el.getBoundingClientRect().bottom > d.top + 10);
    return vis ? { el: vis, y: vis.getBoundingClientRect().top - d.top } : null;
  },
  restoreView(a) {
    if (!a) return;
    const desk = L.$('#desk');
    let y = null;
    if (a.range) { try { if (a.range.startContainer.isConnected) y = rangeTop(a.range); } catch (e) { /* position disparue */ } }
    else if (a.el && a.el.isConnected) y = a.el.getBoundingClientRect().top;
    if (y !== null) desk.scrollTop += (y - desk.getBoundingClientRect().top) - a.y;
  },
  /* Fait défiler du strict minimum (sans animation) pour que le curseur soit visible */
  ensureCaretVisible(target) {
    const desk = L.$('#desk');
    let r = null;
    const s = window.getSelection();
    if (!target && s.rangeCount && L.$('#paper').contains(s.anchorNode)) {
      r = s.getRangeAt(0).getBoundingClientRect();
      if (!r.top && !r.bottom) r = null;
    }
    if (!r && target) r = target.getBoundingClientRect();
    if (!r && s.rangeCount) { const n = s.anchorNode; const el = n && (n.nodeType === 1 ? n : n.parentElement); if (el) r = el.getBoundingClientRect(); }
    if (!r) return;
    const d = desk.getBoundingClientRect();
    const dock = L.$('#mathdock');
    const bottomLimit = d.bottom - 40 - (dock && !dock.hidden ? dock.offsetHeight : 0);
    if (r.top < d.top + 30) desk.scrollTop -= (d.top + 30 - r.top);
    else if (r.bottom > bottomLimit) desk.scrollTop += Math.min(r.bottom - bottomLimit, r.top - d.top - 30);
  },

  /* ================= Changements de page visibles pendant l'écriture ================= */
  pagesSoon() { this._pageRev = (this._pageRev || 0) + 1; this._pagesLater(); },
  _pagesLater: L.debounce(() => {
    // La repagination est le calcul le plus lourd de l'éditeur (elle rejoue
    // toute la mise en page) : on la laisse au navigateur pour un moment
    // creux plutôt que de la forcer pile à la fin de la frappe, pour ne pas
    // saccader le dernier caractère tapé.
    if (window.requestIdleCallback) requestIdleCallback(() => App.computePages(), { timeout: 300 });
    else setTimeout(() => App.computePages(), 0);
  }, 300),
  async computePages() {
    if (this._paginating) { this._paginateAgain = true; return; }
    this._paginating = true;
    try {
      const host = this._pageHost || (this._pageHost = document.body.appendChild(L.h('div', { class: 'measure-host', 'aria-hidden': 'true' })));
      // Par tranches de quelques millisecondes : la frappe et le défilement passent toujours
      // d'abord. Le document change en cours de route : ce calcul ne sert plus à rien, on
      // l'abandonne (pagesSoon en a déjà programmé un autre).
      const rev = this._pageRev, doc = this.doc;
      const opts = { slice: document.hidden ? 0 : 7, cancel: () => rev !== this._pageRev || doc !== this.doc };
      const n = await L.paginate(doc, host, opts);
      host.innerHTML = '';
      if (n) {
        this.pageInfo = opts.info;
        this.applyFits();
        this.fillTocPages();
        this.drawPageMarks();
      }
    } catch (e) { console.warn('Pagination', e); }
    this._paginating = false;
    if (this._paginateAgain) { this._paginateAgain = false; this.pagesSoon(); }
  },
  /* Affiche le document en feuilles A4 séparées (comme Word) : des espaces invisibles sont
     insérés aux endroits exacts où la mise en page du PDF change de page, et les feuilles
     (avec en-tête et pied de page) sont dessinées derrière le texte. */
  drawPageMarks() {
    // Mêmes pages qu'au dernier dessin (le cas le plus courant quand on écrit) : rien à refaire
    const sig = this.sheetSig();
    if (this._drawn && this._drawn.sig === sig && this._drawn.flow === L.$('#paper > .flow') && this.alignSheets()) { this.updatePageIndicator(); return; }
    this.layoutSheets();
  },
  /* Tout ce dont dépend le dessin des feuilles, en dehors du texte lui-même */
  sheetSig() {
    const i = this.pageInfo, m = this.doc.meta, root = document.documentElement;
    return JSON.stringify([i && [i.breaks.map(b => [b.id, Math.round(b.offset), b.line, b.forced]), i.notes, i.fit, i.pageNums, i.total], m, this.editZoom || 1, root.dataset.theme, root.dataset.paper]);
  },
  /* Une ligne ajoutée ou retirée décale la suite : au lieu de tout redessiner, on ajuste la
     hauteur de l'espace qui suit, et les pages suivantes ne bougent pas d'un pixel.
     Renvoie false s'il faut redessiner les feuilles (du texte dépasse le bas d'une page). */
  alignSheets() {
    const paper = L.$('#paper'), flow = paper.querySelector(':scope > .flow');
    if (!flow || !this.sheets || !this._pageH || !paper.offsetWidth) return true;
    const z = this.editZoom || 1, cs = getComputedStyle(paper);
    const mt = parseFloat(cs.paddingTop), mb = parseFloat(cs.paddingBottom), S = this.sheets;
    const sps = paper.querySelectorAll('.pg-sp, .pg-float');
    if (sps.length !== S.length - 1) return false;
    const pt = paper.getBoundingClientRect().top;
    for (let i = 0; i < sps.length; i++) {
      const top = (sps[i].getBoundingClientRect().top - pt) / z;
      // Bas du texte qui précède (sans la marge sous le dernier bloc, qui a le droit de dépasser :
      // la compter faisait redessiner toutes les feuilles à chaque lettre tapée)
      const pv = sps[i].classList.contains('pg-sp') && sps[i].previousElementSibling;
      const low = pv ? (pv.getBoundingClientRect().bottom - pt) / z : top;
      if (low > S[i].top + this._pageH - mb + 2) return false;
      if (sps[i].dataset.code) continue;                     // (hauteur liée au cadre du code)
      const h = parseFloat(sps[i].style.height) || 0, want = Math.max(0, S[i + 1].top + mt - top);
      if (Math.abs(want - h) > 0.5) sps[i].style.height = want + 'px';
    }
    const last = S[S.length - 1];
    return (flow.getBoundingClientRect().bottom - pt) / z <= last.top + this._pageH - mb + 2;
  },
  /* Numéros de page de la table des matières, comme dans le PDF (ils restaient vides dans
     l'éditeur : des pointillés qui ne menaient à rien) */
  fillTocPages() {
    const pageOf = this.pageInfo && this.pageInfo.pageOf;
    if (!pageOf) return;
    L.$$('#paper .toc-row').forEach(r => { const s = r.querySelector('.toc-page'); if (s) s.textContent = pageOf[r.dataset.target] ?? ''; });
  },
  /* Dessins et images « gardés à cet endroit » : même taille réduite que dans le PDF */
  applyFits() {
    const fit = (this.pageInfo && this.pageInfo.fit) || {};
    L.$$('#paper [data-keep="1"]').forEach(el => {
      const blk = el.closest('.blk');
      const d = el.querySelector('.tikz-svg, .fig > img');
      if (!blk || !d) return;
      if (d.dataset.w0 === undefined) d.dataset.w0 = d.style.width || '';
      const w = fit[blk.dataset.id];
      d.style.width = w ? w + 'px' : d.dataset.w0;
      d.style.height = w ? 'auto' : '';
    });
  },
  layoutSheets(noAnchor) {
    const paper = L.$('#paper');
    const flow = paper.querySelector(':scope > .flow');
    if (!flow) return;
    // Éditeur caché (aperçu affiché…) : rien ne peut être mesuré ; on garde les feuilles
    // actuelles, elles seront redessinées au retour (sinon : une seule feuille minuscule,
    // et la page apparaissait transparente)
    if (!paper.offsetWidth) return;
    // Point d'ancrage : ce que l'on regarde (le curseur s'il est à l'écran, sinon le texte
    // en haut de l'écran), pour garder l'écran immobile
    const anc = noAnchor ? null : this.viewAnchor();
    // 1. On retire les espaces de la mise en page précédente
    paper.querySelectorAll('.pg-sp').forEach(x => x.remove());
    paper.querySelectorAll('.pg-float').forEach(x => { const p = x.parentNode; x.remove(); if (p) p.normalize(); });
    let layer = paper.querySelector(':scope > .sheets');
    if (!layer) { layer = L.h('div', { class: 'sheets', 'aria-hidden': 'true' }); paper.insertBefore(layer, paper.firstChild); }
    layer.innerHTML = '';
    const cs = getComputedStyle(paper);
    // Zoom de l'éditeur (transform: scale sur #paper) : offsetWidth,
    // getComputedStyle et les tailles qu'on écrit en px sur les éléments DANS
    // #paper sont en unités locales (non zoomées) — le navigateur les agrandit
    // ensuite lui-même. Seul getBoundingClientRect est en unités d'écran : on
    // divise donc ses écarts par z pour tout calculer en unités locales.
    // (Écrire des mesures d'écran dans les styles appliquait le zoom deux
    // fois : feuilles 1,5× trop hautes à 150 %, texte décalé des pages.)
    const z = this.editZoom || 1;
    const mtop = parseFloat(cs.paddingTop), mbot = parseFloat(cs.paddingBottom);
    const P = paper.offsetWidth * 297 / 210, GAP = 26;
    this._pageH = P;
    const info = this.pageInfo;
    const pTop = () => paper.getBoundingClientRect().top;
    const local = el => (el.getBoundingClientRect().top - pTop()) / z;
    // Positions de coupure : avant un élément (block) ou dans un texte (float)
    const boundary = pos => pos.kind === 'block' ? [pos.before.parentNode, Array.prototype.indexOf.call(pos.before.parentNode.childNodes, pos.before)] : [pos.range.startContainer, pos.range.startOffset];
    const posBefore = (a, b) => { const [na, oa] = boundary(a), [nb, ob] = boundary(b); const r = document.createRange(); r.setStart(na, oa); r.collapse(true); return r.comparePoint(nb, ob) === 1; };
    const posTop = pos => {
      if (pos.kind === 'block') return pos.before.getBoundingClientRect().top;
      const r = pos.range.cloneRange(), n = r.startContainer;
      if (n.nodeType === 3 && r.startOffset < n.nodeValue.length) r.setEnd(n, r.startOffset + 1);
      const rc = r.getClientRects()[0] || r.getBoundingClientRect();
      return rc.top;
    };
    const sheets = [{ top: 0 }];
    let prevTop = 0;
    // Hauteur des notes de bas de page de chaque page (elles prennent sur la place du texte)
    const noteCache = {};
    const noteH = i => {
      if (noteCache[i] !== undefined) return noteCache[i];
      const pn = info && info.notes ? info.notes[i] : null;
      if (!pn || !pn.length) return (noteCache[i] = 0);
      const box = L.h('div', { class: 'sheet-notes', style: { visibility: 'hidden', position: 'absolute', top: '0' } }, L.h('div', { class: 'fn-rule' }), ...pn.map(nt => L.h('p', { class: 'fn', html: nt.html })));
      layer.appendChild(box);
      const h = box.offsetHeight;
      box.remove();
      return (noteCache[i] = h);
    };
    // Éléments posés en haut d'une page, et ceux qu'il ne sert à rien de repousser
    const atTop = new Set(), stuck = new Set();
    // Code coupé entre deux pages : le cadre se referme en bas de la première page et se
    // rouvre en haut de la suivante, comme dans le PDF (sinon ses bords traversaient la
    // marge et l'espace entre les feuilles). L'espace couvre le cadre sur toute sa largeur.
    // Mesures du cadre lues une fois par bloc : relire une marge après chaque espace inséré
    // forçait à recalculer tout le bloc (des milliers de lignes), à chaque page
    let colors = null;
    const frames = new Map();
    const frameOf = pre => {
      if (frames.has(pre)) return frames.get(pre);
      const cs = getComputedStyle(pre), f = v => parseFloat(v) || 0;
      const fr = { head: this.codeChrome(pre).head, pb: f(cs.paddingBottom), bb: f(cs.borderBottomWidth), pt: f(cs.paddingTop), bt: f(cs.borderTopWidth),
        pl: f(cs.paddingLeft), pr: f(cs.paddingRight), bl: f(cs.borderLeftWidth), br: f(cs.borderRightWidth), cb: cs.borderBottomColor, ct: cs.borderTopColor };
      frames.set(pre, fr);
      return fr;
    };
    const codeBreak = (sp, pre, toBottom) => {
      if (!colors) {
        const probe = L.h('div', { class: 'sheet' });
        layer.appendChild(probe);
        colors = { page: getComputedStyle(probe).backgroundColor, desk: getComputedStyle(L.$('#desk')).backgroundColor };
        probe.remove();
      }
      const { head, pb, bb, pt, bt, pl, pr, cb, ct } = frameOf(pre);
      // La suite commence sous le haut du cadre (marge, bordure, retrait), comme dans le PDF
      const h = (parseFloat(sp.style.height) || 0) + head;
      sp.style.height = h + 'px'; sp.dataset.code = '1';
      const a = Math.max(toBottom, pb + bb), b = Math.max(a + GAP, Math.min(h - pt - bt, h)), end = Math.max(h, b + bt);
      const grad = stops => 'linear-gradient(to bottom, ' + stops.map(([c, s, e]) => c + ' ' + s.toFixed(2) + 'px ' + e.toFixed(2) + 'px').join(', ') + ')';
      // Seuls les deux bords verticaux sont masqués (le numéro de page et l'en-tête, dessinés
      // derrière, restent visibles) ; puis les traits qui ferment et rouvrent le cadre
      const side = grad([['transparent', 0, pb + bb], [colors.page, pb + bb, a], [colors.desk, a, a + GAP], [colors.page, a + GAP, b], ['transparent', b, end]]);
      const ends = grad([['transparent', 0, pb], [cb, pb, pb + bb], ['transparent', pb + bb, b], [ct, b, b + bt], ['transparent', b + bt, end]]);
      // (bandes un peu plus larges que les bords : ceux-ci sont alignés sur les pixels de l'écran)
      const ex = 2, bl = frameOf(pre).bl + 2 * ex, br = frameOf(pre).br + 2 * ex;
      sp.style.background = side + ' left top / ' + bl + 'px 100% no-repeat, ' + side + ' right top / ' + br + 'px 100% no-repeat, ' +
        ends + ' center top / calc(100% - ' + 2 * ex + 'px) 100% no-repeat';
      const left = pl + bl - ex, right = pr + br - ex;
      sp.style.marginLeft = -left + 'px';
      sp.style.width = 'calc(100% + ' + (left + right) + 'px)';
    };
    const newPage = pos => {
      let sp;
      if (pos.kind === 'block') { sp = L.h('div', { class: 'pg-sp', contenteditable: 'false' }); pos.before.parentNode.insertBefore(sp, pos.before); atTop.add(pos.before); }
      else { sp = L.h('span', { class: 'pg-float', contenteditable: 'false' }); pos.range.insertNode(sp); }
      const y = local(sp);
      const bottom = Math.max(prevTop + P, y + 12);
      const nextTop = bottom + GAP;
      sp.style.height = Math.max(0, nextTop + mtop - y) + 'px';
      const codePre = pos.kind !== 'block' && sp.parentElement && sp.parentElement.closest('pre.code-edit');
      if (codePre) codeBreak(sp, codePre, bottom - y);
      sheets[sheets.length - 1].bottom = bottom;
      sheets.push({ top: nextTop });
      prevTop = nextTop;
    };
    /* Long code : toutes ses pages d'un coup, à partir de la première coupure `ov`. Chaque
       espace inséré ferait recalculer tout le bloc (des milliers de lignes, à chaque page) ;
       les lignes sont donc mesurées une fois, et comme un espace décale exactement les
       lignes suivantes de sa hauteur, les coupures suivantes se calculent sans remesurer.
       Mêmes règles que overflowPoint. S'arrête avant `until` (coupure du PDF). */
    const codeRun = (ov, until) => {
      const pre = ov.code, r0 = ov.range;
      const untilR = until ? (() => { const [n, o] = boundary(until), r = document.createRange(); r.setStart(n, o); r.collapse(true); return r; })() : null;
      const pts = [];
      let on = false;
      const tw = document.createTreeWalker(pre, NodeFilter.SHOW_TEXT);
      for (let n = tw.nextNode(); n; n = tw.nextNode()) {
        if (n === r0.startContainer) on = true;
        if (!on) continue;
        const t = n.nodeValue, p0 = n.previousSibling;
        const add = i => {
          if (n === r0.startContainer && i < r0.startOffset) return;
          const rg = document.createRange(); rg.setStart(n, i); rg.setEnd(n, i + 1);
          const rc = rg.getClientRects()[0];
          if (rc) pts.push({ n, i, top: rc.top, bottom: rc.bottom });
        };
        if (t[0] && t[0] !== '\n' && (!p0 || p0.nodeName === 'BR' || (p0.nodeType === 3 && /\n$/.test(p0.nodeValue)) || p0.classList && p0.classList.contains('pg-float'))) add(0);
        for (let i = t.indexOf('\n'); i >= 0 && i + 1 < t.length; i = t.indexOf('\n', i + 1)) if (t[i + 1] !== '\n') add(i + 1);
      }
      const { head, tail } = this.codeChrome(pre);
      frameOf(pre);   // (lu avant les insertions)
      const P0 = pTop(), cuts = [];
      let shift = 0;
      let limit = P0 + (prevTop + P - mbot - noteH(sheets.length - 1)) * z, topS = P0 + (prevTop + mtop) * z;
      for (const p of pts) {
        if (untilR && untilR.comparePoint(p.n, p.i) >= 0) break;
        const top = p.top + shift;
        if (p.bottom + shift + tail * z <= limit + 0.5 || top <= topS + (head + 1) * z) continue;
        const y = (top - P0) / z;
        const bottom = Math.max(prevTop + P, y + 12), nextTop = bottom + GAP;
        const h = Math.max(0, nextTop + mtop - y);
        cuts.push({ p, h, toBottom: bottom - y });
        shift += (h + head) * z;   // (codeBreak ajoute le haut du cadre à l'espace)
        sheets[sheets.length - 1].bottom = bottom;
        sheets.push({ top: nextTop });
        prevTop = nextTop;
        limit = P0 + (prevTop + P - mbot - noteH(sheets.length - 1)) * z;
        topS = P0 + (prevTop + mtop) * z;
      }
      // Insertion de la fin vers le début : les positions dans un même texte restent justes
      for (let k = cuts.length - 1; k >= 0; k--) {
        const c = cuts[k], rg = document.createRange();
        rg.setStart(c.p.n, c.p.i); rg.collapse(true);
        const sp = L.h('span', { class: 'pg-float', contenteditable: 'false' });
        rg.insertNode(sp);
        sp.style.height = c.h + 'px';
        codeBreak(sp, pre, c.toBottom);
      }
      return cuts.length;
    };
    // Là où le texte affiché dépasse le bas de la page, on passe à la page suivante —
    // tout de suite, sans attendre la mise en page complète (qui suit en arrière-plan).
    let drifted = false;
    const fixOverflow = until => {
      for (let guard = 0; guard < 500; guard++) {
        const limit = pTop() + (prevTop + P - mbot - noteH(sheets.length - 1)) * z;
        const ov = this.overflowPoint(flow, limit, pTop() + (prevTop + mtop) * z, stuck);
        if (!ov || (until && !posBefore(ov, until))) return;
        // Déjà en haut d'une page, et plus haut qu'elle (long code collé…) : sa marge le laisse
        // un peu sous le haut de la page, mais le repousser encore ne ferait qu'ajouter des
        // pages vides, sans fin. Il reste là ; la suite est paginée après lui.
        if (ov.kind === 'block' && atTop.has(ov.before)) { stuck.add(ov.before); continue; }
        drifted = true;
        if (ov.kind === 'float' && ov.code && codeRun(ov, until)) continue;
        newPage(ov);
      }
    };
    // 1 bis. Sauts de la mise en page du PDF, tant que l'éditeur affiche la même chose.
    // S'il affiche autre chose (titre vide en attente, texte tapé depuis…), il pagine ce
    // qu'il affiche ; les sauts imposés (saut de page, page de garde) sont toujours gardés.
    // Une erreur de pagination ne doit jamais empêcher de dessiner les feuilles (sinon la page
    // apparaît transparente) : on dessine alors les pages trouvées jusque-là
    try {
    (info ? info.breaks : []).forEach(b => {
      // Déjà paginé par l'éditeur lui-même : seuls les sauts imposés comptent encore (le texte
      // qui dépasse avant eux, ou à la fin, est paginé par fixOverflow)
      if (drifted && !b.forced) return;
      // Code coupé entre deux pages : paginé d'un coup par l'éditeur (codeRun), avec les mêmes
      // règles que le PDF (cadre de chaque morceau compris)
      if (b.line) return;
      const pos = this.breakPoint(paper, b);
      if (!pos) return;
      fixOverflow(pos);
      if (drifted && !b.forced) return;
      if (pos.kind === 'block' && atTop.has(pos.before)) return;     // déjà en haut d'une page
      if (posTop(pos) <= pTop() + (prevTop + mtop) * z + 2) return;
      newPage(pos);
      drifted = false;
    });
    fixOverflow(null);
    } catch (e) { console.error('Mise en page de l\'éditeur :', e); }
    const end = (flow.getBoundingClientRect().bottom - pTop()) / z + mbot;
    sheets[sheets.length - 1].bottom = Math.max(prevTop + P, end);
    paper.style.minHeight = sheets[sheets.length - 1].bottom + 'px';
    // 2. Dessin des feuilles, avec en-têtes et pieds de page
    const m = L.fixMeta(this.doc.meta);
    const nums = info && info.pageNums ? info.pageNums : [];
    // Numéro de chaque feuille dessinée : celui de la mise en page du PDF ; une feuille en plus
    // dans l'éditeur (lignes vides en fin de document…) continue la numérotation. Le total est
    // celui des feuilles affichées : la dernière page indique toujours « N/N ».
    const shown = sheets.map((sh, i) => info ? (i < nums.length ? nums[i] : undefined) : L.pageStart(m) + i);
    let lastN = null;
    shown.forEach((n, i) => { if (typeof n === 'number') lastN = n; else if (n === undefined && lastN !== null) shown[i] = ++lastN; });
    const maxN = Math.max(0, ...shown.filter(n => typeof n === 'number'));
    const total = maxN || (info && info.total !== undefined ? info.total : L.pageStart(m) + sheets.length - 1);
    const firstNum = shown.findIndex(n => n !== null && n !== undefined);
    sheets.forEach((sh, i) => {
      const el = L.h('div', { class: 'sheet', style: { top: sh.top + 'px', height: (sh.bottom - sh.top) + 'px' } });
      const n = shown[i];
      const skip = n === null || n === undefined || (i === firstNum && m.hfFirst === false && m.titleStyle !== 'pagegarde');
      if (!skip) try {
        const hf = L.renderHF(m, n, total).filter(x => !(i === firstNum && m.hfFirst === 'foot' && x.classList.contains('page-head')));
        hf.forEach(x => el.appendChild(x));
        // Discret rappel, cliquable, que l'en-tête (et le pied de page) se répètent
        // sur chaque page — sinon rien n'indique qu'on peut en ajouter un.
        if (!hf.some(x => x.classList.contains('page-head')) && !(i === firstNum && m.hfFirst === 'foot')) {
          el.appendChild(L.h('div', { class: 'page-head hint', text: '+ En-tête (sur chaque page)' }));
        }
        if (!hf.some(x => x.classList.contains('page-hfoot'))) {
          el.appendChild(L.h('div', { class: 'page-hfoot hint', text: '+ Pied de page (sur chaque page)' }));
        }
      } catch (e) { console.error('En-tête / pied de page :', e); }
      el.addEventListener('click', e => { if (e.target.closest('.page-head.hint, .page-hfoot.hint')) L.dlgSettings('hf'); });
      el.addEventListener('dblclick', e => { if (e.target.closest('.page-head, .page-hfoot')) L.dlgSettings('hf'); });
      const pn = info && info.notes ? info.notes[i] : null;
      if (pn && pn.length) {
        const box = L.h('div', { class: 'sheet-notes' }, L.h('div', { class: 'fn-rule' }));
        pn.forEach(nt => {
          const p = L.h('p', { class: 'fn' + (nt.pnote !== null && nt.fn === null ? ' pn' : ''), html: nt.html, title: 'Cliquer pour modifier' });
          p.addEventListener('click', () => this.editNote(nt));
          box.appendChild(p);
        });
        el.appendChild(box);
      }
      layer.appendChild(el);
    });
    this.sheets = sheets;
    this._drawn = { sig: this.sheetSig(), flow };
    // Remet le point d'ancrage au même endroit de l'écran
    this.restoreView(anc);
    this.updatePageIndicator();
    // Si le texte a été poussé sur la page suivante, on garde le curseur visible (sans animation) —
    // seulement s'il était à l'écran : quand on lit ailleurs (pendant qu'un autre écrit en direct,
    // par exemple), l'écran ne doit pas sauter vers le curseur.
    if (anc && anc.caret && document.activeElement && paper.contains(document.activeElement)) this.ensureCaretVisible();
    // Les sauts de page déplacent le texte : curseurs des autres et passages commentés suivent
    if (L.Collab && L.Collab.active()) { L.Collab.redraw(); if (L.Comments) L.Comments.redraw(); }
  },
  /* Où couper dans l'éditeur ? Début du bloc, ou début de la ligne correspondant à la coupure du PDF */
  breakPoint(paper, b) {
    const el = b.id && paper.querySelector('.blk[data-id="' + b.id + '"]');
    if (!el) return null;
    if (!b.offset) return { kind: 'block', before: el };
    const content = Array.from(el.children).find(c => !c.classList.contains('gutter')) || el;
    // b.offset vient de la pagination (mesurée hors zoom, sur l'hôte caché) :
    // on le ramène dans les mêmes unités d'écran que le reste (voir layoutSheets).
    const z = this.editZoom || 1;
    const yT = content.getBoundingClientRect().top + b.offset * z - 3 * z;
    const blockish = '.blk, .li, .eq, .tvwrap, .tbl, .fig, .code, .qed-line, .bib-item, .toc-row, .bib-h, .toc-h';
    let found = null;
    const visit = node => {
      for (const n of Array.from(node.childNodes)) {
        if (found) return;
        if (n.nodeType === 1) {
          if (n.matches('.gutter, .pg-sp, .pg-float, .katex, .imath, .xref, .cite, .fn, .timg, .env-head-inline, .li-mark, .num')) {
            if (n.matches('.imath, .xref, .cite, .timg') && n.closest('[data-f]')) {
              const r = n.getBoundingClientRect();
              if (r.height && r.top >= yT) { const rg = document.createRange(); rg.setStartBefore(n); rg.collapse(true); found = { kind: 'float', range: rg }; }
            }
            continue;
          }
          if (n !== el && n.matches(blockish)) {
            const r = n.getBoundingClientRect();
            if (r.height && r.top >= yT) { found = { kind: 'block', before: n }; return; }
          }
          if (n.matches('[data-f]') && n.matches('p, div') && !n.closest('td')) {
            const r = n.getBoundingClientRect();
            if (r.height && r.top >= yT) { found = { kind: 'block', before: n.closest('.li') || n }; return; }
          }
          if (n.tagName === 'TABLE' || n.tagName === 'svg') continue;
          visit(n);
        } else if (n.nodeType === 3 && n.parentElement && n.parentElement.closest('[data-f]')) {
          const t = n.nodeValue;
          for (let i = 0; i < t.length; i++) {
            if (i > 0 && !/\s/.test(t[i - 1])) continue;
            if (/\s/.test(t[i])) continue;
            const rg = document.createRange(); rg.setStart(n, i); rg.setEnd(n, i + 1);
            const rc = rg.getClientRects()[0];
            if (rc && rc.top >= yT) { rg.collapse(true); found = { kind: 'float', range: rg }; return; }
          }
        }
      }
    };
    visit(el);
    if (found) return found;
    return el.nextElementSibling && el.nextElementSibling.matches('.blk') ? { kind: 'block', before: el.nextElementSibling } : { kind: 'block', before: el };
  },
  /* Cadre d'un bloc de code (en unités locales) : au-dessus de la première ligne (marge,
     bordure, retrait) et sous la dernière */
  codeChrome(pre) {
    const cs = getComputedStyle(pre), box = pre.closest('.code'), bs = box ? getComputedStyle(box) : null, f = v => parseFloat(v) || 0;
    return {
      head: (bs ? f(bs.marginTop) : 0) + f(cs.borderTopWidth) + f(cs.paddingTop),
      tail: f(cs.paddingBottom) + f(cs.borderBottomWidth) + (bs ? f(bs.marginBottom) : 0),
    };
  },
  /* Premier endroit où le texte affiché dépasse `limitS` (bas de la zone de texte de la
     page, en coordonnées d'écran) : avant un élément insécable (équation, figure,
     tableau, titre…), ou au début de la ligne qui dépasse. `topS` : haut de la zone de
     texte de la page (on ne coupe jamais avant ce qui est déjà en haut de page). `stuck` :
     éléments déjà en haut d'une page et plus hauts qu'elle, qu'on ne repousse plus. */
  overflowPoint(flow, limitS, topS, stuck) {
    const z = this.editZoom || 1;
    const NOSPLIT = '.env.cours:not(.cg-exo), .env.st-cadre, .eq, .tvwrap, .tbl, .fig, .tikz, .qed-line, .bib-item, .toc-row, .bib-h, .toc-h, .meta-blk:not([data-id="__toc"]), .blk[data-type="heading"], .blk[data-type="equation"], .blk[data-type="figure"], .blk[data-type="table"], .blk[data-type="tabvar"], .blk[data-type="vspace"], .blk[data-type="rule"]';
    const SKIP = '.gutter, .pg-sp, .pg-float, .num, .li-mark, .env-head-inline, .collab-layer, .cmt-layer, .vspace-lab, .tv-hint, .code-hl, .py-bar';
    const BLOCKLIKE = '.blk, .li, [data-f], ' + NOSPLIT;
    const above = r => r.bottom <= limitS + 0.5;
    const movable = r => r.top > topS + 1;
    const free = n => !(stuck && stuck.has(n));
    // Couper avant le bloc entier (et ses poignées) quand c'est son premier champ
    const blockOf = n => {
      if (!n.matches('[data-f]')) return n;
      const li = n.closest('.li');
      if (li) return li;
      const blk = n.closest('.blk');
      return blk && blk.querySelector('[data-f]') === n ? blk : n;
    };
    let found = null;
    const visit = node => {
      for (const n of Array.from(node.childNodes)) {
        if (found) return;
        if (n.nodeType === 1) {
          if (n.matches(SKIP)) continue;
          if (n.matches('.imath, .xref, .cite, .timg, .fn, .rtag')) {
            const r = n.getBoundingClientRect();
            if (r.height && !above(r) && movable(r) && n.closest('[data-f]')) { const rg = document.createRange(); rg.setStartBefore(n); rg.collapse(true); found = { kind: 'float', range: rg }; return; }
            continue;
          }
          const r = n.getBoundingClientRect();
          if ((!r.height && !r.width) || above(r)) continue;
          const blockLike = n.matches(BLOCKLIKE);
          if (blockLike && r.top >= limitS - 0.5 && movable(r) && free(blockOf(n))) { found = { kind: 'block', before: blockOf(n) }; return; }
          if (n.matches(NOSPLIT)) { if (movable(r) && free(n)) { found = { kind: 'block', before: n }; return; } continue; }
          if (n.tagName === 'TABLE' || n.tagName === 'svg') continue;
          visit(n);
          // Rien de coupable dedans (paragraphe vide qui dépasse) : on passe le bloc entier.
          // Pas pour du code : seul son cadre dépasse alors (sa dernière ligne tient)
          if (!found && n.matches('.blk, [data-f], .li') && !n.matches('pre.code-edit, .blk[data-type="code"]') && movable(r) && free(blockOf(n))) found = { kind: 'block', before: blockOf(n) };
        } else if (n.nodeType === 3 && n.parentElement && n.parentElement.closest('[data-f]')) {
          const t = n.nodeValue;
          const rectAt = i => { const rg = document.createRange(); rg.setStart(n, i); rg.setEnd(n, i + 1); return rg.getClientRects()[0]; };
          // Code (coupé entre deux pages comme dans le PDF) : seulement au début d'une ligne.
          // Première ligne qui dépasse cherchée par dichotomie (un code collé peut faire
          // des milliers de lignes)
          const codePre = n.parentElement.closest('pre.code-edit');
          if (codePre) {
            // Comme dans le PDF, chaque morceau garde son cadre : une ligne tient si le bas du
            // cadre (retrait, bordure, marge) tient aussi ; et la première ligne d'une page,
            // sous le haut du cadre, n'est jamais repoussée (une ligne plus haute qu'une page
            // ajouterait sinon des pages sans fin)
            const { head, tail } = this.codeChrome(codePre);
            // Morceau déjà sur une page précédente (sa fin tient) : rien à chercher dedans
            let e = t.length - 1;
            while (e >= 0 && t[e] === '\n') e--;
            const last = e >= 0 ? rectAt(e) : null;
            if (last && last.bottom + tail * z <= limitS + 0.5) continue;
            const p0 = n.previousSibling, starts = [];
            if (t[0] !== '\n' && (!p0 || p0.nodeName === 'BR' || (p0.nodeType === 3 && /\n$/.test(p0.nodeValue)))) starts.push(0);
            for (let i = t.indexOf('\n'); i >= 0 && i + 1 < t.length; i = t.indexOf('\n', i + 1)) if (t[i + 1] !== '\n') starts.push(i + 1);
            let lo = 0, hi = starts.length - 1, best = -1;
            while (lo <= hi) {
              const mid = (lo + hi) >> 1, rc = rectAt(starts[mid]);
              if (rc && rc.bottom + tail * z > limitS + 0.5) { best = mid; hi = mid - 1; } else lo = mid + 1;
            }
            for (let j = best; j >= 0 && j < starts.length; j++) {
              const rc = rectAt(starts[j]);
              if (rc && rc.top > topS + (head + 1) * z) { const rg = document.createRange(); rg.setStart(n, starts[j]); rg.collapse(true); found = { kind: 'float', range: rg, code: codePre }; return; }
            }
            continue;
          }
          for (let i = 0; i < t.length; i++) {
            if (i > 0 && !/\s/.test(t[i - 1])) continue;
            if (/\s/.test(t[i])) continue;
            const rg = document.createRange(); rg.setStart(n, i); rg.setEnd(n, i + 1);
            const rc = rg.getClientRects()[0];
            if (rc && rc.bottom > limitS + 0.5 && movable(rc)) { rg.collapse(true); found = { kind: 'float', range: rg }; return; }
          }
        }
      }
    };
    visit(flow);
    return found ? this.keepTogether(found, topS, stuck) : null;
  },
  /* Mêmes règles que la pagination du PDF : pas une seule ligne d'un paragraphe en
     bas de page, et un titre n'y reste pas seul (il passe avec la suite). */
  keepTogether(pos, topS, stuck) {
    const z = this.editZoom || 1;
    let blk = null, first = false;
    if (pos.kind === 'block') {
      blk = pos.before.closest('.blk');
      first = !!blk && (pos.before === blk || blk.querySelector('[data-f]') === pos.before || blk.querySelector('.li') === pos.before);
    } else {
      const sc = pos.range.startContainer, el = sc.nodeType === 1 ? sc : sc.parentElement;
      blk = el.closest('.blk');
      const field = el.closest('[data-f]');
      if (field && blk) {
        const fr = field.getBoundingClientRect();
        const lh = (parseFloat(getComputedStyle(field).lineHeight) || 18) * z;
        const r = pos.range.cloneRange();
        if (sc.nodeType === 3 && r.startOffset < sc.nodeValue.length) r.setEnd(sc, r.startOffset + 1);
        const top = (r.getClientRects()[0] || r.getBoundingClientRect()).top;
        if (top - fr.top < lh * 1.5 && top - fr.top > lh * 0.5 && fr.height > lh * 2.5 && fr.top > topS + 1 && !(stuck && stuck.has(field.closest('.li') || blk))) return this.keepTogether({ kind: 'block', before: field.closest('.li') || blk }, topS, stuck);
        first = top - fr.top < lh * 0.5 && (blk.querySelector('[data-f]') === field);
      }
    }
    if (blk && first) {
      let prev = blk.previousElementSibling;
      while (prev && prev.matches('.pg-sp')) prev = prev.previousElementSibling;
      if (prev && prev.matches('.blk[data-type="heading"]') && prev.getBoundingClientRect().top > topS + 1 && !(stuck && stuck.has(prev))) return { kind: 'block', before: prev };
    }
    return pos;
  },
  // (une fois par image affichée, pas à chaque mouvement du curseur)
  pageIndicatorSoon() {
    if (this._piT) return;
    this._piT = requestAnimationFrame(() => { this._piT = 0; this.updatePageIndicator(); });
  },
  updatePageIndicator() {
    const pill = L.$('#pageIndicator');
    if (!pill || !this.sheets || !L.$('#previewWrap').hidden) { if (pill) pill.hidden = true; return; }
    let y = null;
    const paper = L.$('#paper');
    const s = window.getSelection();
    if (s.rangeCount && paper.contains(s.anchorNode)) {
      const r = s.getRangeAt(0).getBoundingClientRect();
      if (r.top || r.bottom) y = r.top - paper.getBoundingClientRect().top;
    }
    if (y === null) { const d = L.$('#desk'); y = d.getBoundingClientRect().top + d.clientHeight / 3 - paper.getBoundingClientRect().top; }
    y /= this.editZoom || 1; // this.sheets est en unités locales (voir layoutSheets)
    const page = Math.max(1, this.sheets.filter(sh => sh.top <= y + 2).length);
    pill.textContent = 'Page ' + page + ' sur ' + this.sheets.length;
    pill.hidden = false;
    // Plan : la section du bloc sélectionné (s'il est visible), sinon celle affichée, est surlignée
    const dr = L.$('#desk').getBoundingClientRect(), se = this.sel && this.blockEl(this.sel);
    const sr = se && se.getBoundingClientRect();
    const lim = sr && sr.bottom > dr.top && sr.top < dr.bottom ? sr.top + 4 : dr.top + dr.height / 3;
    let cur = null;
    L.$$('#paper .blk[data-type="heading"]').forEach(h => { if (h.getBoundingClientRect().top <= lim) cur = h.dataset.id; });
    L.$$('#outline .ol-item').forEach(o => o.classList.toggle('cur', o.dataset.id === cur));
  },
  refreshAux: L.debounce(() => {
    // Met à jour le sommaire et le plan pendant la frappe, sans toucher au texte en cours
    const old = L.$('#paper .meta-blk[data-id="__toc"]');
    if (old) {
      const info = L.computeNumbers(App.doc);
      const ctx = { doc: App.doc, mode: 'edit', nums: info.nums, toc: info.toc, bib: info.bib, lang: App.doc.meta.lang, meta: App.doc.meta };
      // (avec les numéros de page connus ; un changement de page dans la table est replacé)
      const cut = old.querySelector('.pg-sp, .pg-float');
      old.replaceWith(L.renderToc(ctx));
      if (cut) App.layoutSheets();
    }
    App.updateOutline();
    App.updateName();
  }, 350),
  blockEl(id) { return L.$('#paper .blk[data-id="' + id + '"]'); },

  /* ================= Focus & curseur ================= */
  fieldsOf(el) { return L.$$('[data-f]', el).filter(f => !f.closest('.blk') || f.closest('.blk') === el || !el.classList.contains('blk') || true); },
  allFields() { return L.$$('#paper [data-f]'); },
  applyFocus(fa) {
    const el = this.blockEl(fa.id);
    if (!el) return;
    let field = null;
    if (fa.f) field = el.querySelector('[data-f="' + fa.f + '"]');
    if (!field) {
      const own = L.$$('[data-f]', el);
      field = fa.where === 'end' ? own[own.length - 1] : own[0];
    }
    if (!field) { this.select(fa.id); return; }
    this.focusField(field, fa.where || 'start');
  },
  focusField(field, where) {
    field.focus({ preventScroll: true });
    const sel = window.getSelection();
    const r = document.createRange();
    // Recherche du marqueur de position
    const tw = document.createTreeWalker(field, NodeFilter.SHOW_TEXT);
    let n, found = false;
    while ((n = tw.nextNode())) {
      const i = n.nodeValue.indexOf(PUA);
      if (i >= 0) { n.nodeValue = n.nodeValue.replace(PUA, ''); r.setStart(n, i); found = true; break; }
    }
    if (!found) { r.selectNodeContents(field); r.collapse(where !== 'end'); }
    else r.collapse(true);
    sel.removeAllRanges(); sel.addRange(r);
    if (found) {
      this.syncField(field);
      // Le marqueur venait d'être enregistré dans l'historique avec l'opération (fusion,
      // décalage…) : on le retire aussi de l'état mémorisé, sinon la prochaine
      // modification créait une étape d'annulation invisible (Ctrl+Z à faire deux fois)
      if (this.last && this.last.includes(PUA)) this.last = this.snapshot();
    }
    this.ensureCaretVisible();
  },
  placeCaretAfter(node) {
    const field = node.closest('[data-f]') || node.closest('[contenteditable="true"]');
    if (!field) return;
    let next = node.nextSibling;
    if (!next || next.nodeType !== 3) { next = document.createTextNode('\u200b'); node.after(next); }
    field.focus({ preventScroll: true });
    const r = document.createRange();
    r.setStart(next, next.nodeValue.startsWith('\u200b') ? 1 : 0);
    r.collapse(true);
    const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
  },
  caretAt(field, edge) {
    const s = window.getSelection();
    if (!s.rangeCount || !s.isCollapsed) return false;
    const r = s.getRangeAt(0);
    const probe = document.createRange();
    probe.selectNodeContents(field);
    if (edge === 'start') probe.setEnd(r.startContainer, r.startOffset);
    else probe.setStart(r.endContainer, r.endOffset);
    const frag = probe.cloneContents();
    const txt = frag.textContent.replace(/[\u200b\n]/g, '');
    return !txt.length && !frag.querySelector('.imath, .xref, .cite, .fn, br');
  },
  /* Curseur sur la dernière ligne du champ (ou la première) ? Renvoie son abscisse, sinon null */
  edgeLine(field, down) {
    const s = window.getSelection();
    if (!s.rangeCount) return null;
    const fr = field.getBoundingClientRect(), cs = getComputedStyle(field), z = this.editZoom || 1;
    const r = s.getRangeAt(0).getClientRects()[0];
    if (!r || !r.height) return this.caretAt(field, down ? 'end' : 'start') ? fr.left : null;
    const lh = (parseFloat(cs.lineHeight) || 18) * z;
    const edge = down ? fr.bottom - parseFloat(cs.paddingBottom) * z - r.bottom : r.top - fr.top - parseFloat(cs.paddingTop) * z;
    return edge < lh * 0.6 ? r.left : null;
  },
  fieldBeside(field, down) {
    const all = this.allFields(), i = all.indexOf(field);
    if (field.tagName !== 'TD') return all[i + (down ? 1 : -1)] || null;
    const t = field.closest('table'), r = +field.dataset.r + (down ? 1 : -1), c = +field.dataset.c;
    const row = L.$$('td[data-r="' + r + '"][data-f]', t).filter(d => +d.dataset.c <= c);
    if (row.length) return row[row.length - 1];
    for (let j = i; all[j]; j += down ? 1 : -1) if (!t.contains(all[j])) return all[j];
    return null;
  },
  /* Place le curseur sur la première (ou dernière) ligne du champ, à l'abscisse demandée */
  caretAtX(field, x, first) {
    if (!document.caretRangeFromPoint) return;
    const fr = field.getBoundingClientRect(), cs = getComputedStyle(field), z = this.editZoom || 1;
    const lh = (parseFloat(cs.lineHeight) || 18) * z;
    const y = first ? fr.top + parseFloat(cs.paddingTop) * z + lh / 2 : fr.bottom - parseFloat(cs.paddingBottom) * z - lh / 2;
    const r = document.caretRangeFromPoint(Math.max(fr.left + 1, Math.min(fr.right - 1, x)), y);
    const n = r && r.startContainer, el = n && (n.nodeType === 1 ? n : n.parentElement);
    if (!el || !field.contains(el) || el.closest('.imath, .xref, .cite, .fn, .timg, .rtag, .pg-float, [contenteditable="false"]')) return;
    const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
  },
  splitAtCaret(field) {
    const s = window.getSelection();
    const r = s.getRangeAt(0);
    if (!r.collapsed) r.deleteContents();
    const tail = document.createRange();
    tail.selectNodeContents(field);
    tail.setStart(r.endContainer, r.endOffset);
    const frag = tail.extractContents();
    const d = document.createElement('div');
    d.appendChild(frag);
    return [L.serializeRich(field), L.serializeRich(d)];
  },

  /* ================= Synchronisation texte → modèle ================= */
  target(field) {
    const b = field.dataset.b;
    if (b === 'meta') return this.doc.meta;
    const f = L.find(this.doc, b);
    return f ? f.block : null;
  },
  setPath(obj, path, v) {
    const p = path.split('.');
    let o = obj;
    for (let i = 0; i < p.length - 1; i++) o = o[p[i]];
    o[p[p.length - 1]] = v;
  },
  syncField(field) {
    const t = this.target(field);
    if (!t) return;
    const f = field.dataset.f;
    let v;
    if (f === 'code') { v = L.codeText(field).replace(/\n$/, ''); field.classList.toggle('is-empty', !v); }
    else { v = L.serializeRich(field); field.classList.toggle('is-empty', L.isEmptyHtml(v)); }
    this.setPath(t, f, v);
    if (L.Collab) L.Collab.localChanged();
  },

  /* ================= Sélection & panneaux ================= */
  select(id) {
    if (this.sel === id) return;
    L.$$('#paper .blk.sel').forEach(x => x.classList.remove('sel'));
    this.sel = id;
    if (id) { const el = this.blockEl(id); if (el) el.classList.add('sel'); }
    this.updateProps();
    this.pageIndicatorSoon();
  },

  /* ================= Opérations sur les blocs ================= */
  insertBlock(block, opts = {}) {
    const doc = this.doc;
    let list = doc.blocks, index = list.length;
    const refId = opts.after || this.sel;
    let ref = refId && refId !== '__title' && refId !== '__toc' ? L.find(doc, refId) : null;
    // pas d'encadré dans un encadré, pas de colonnes dans des colonnes
    if (ref && (block.type === 'box' || block.type === 'cols')) while (ref.parent) ref = L.find(doc, ref.parent.type === 'col' ? L.find(doc, ref.parent.id).parent.id : ref.parent.id);
    // Colonnes dans une colonne, encadré dans un encadré (menu « + Ajouter dans cette
    // colonne ») : l'élément est placé après le conteneur, au premier niveau
    if (opts.into && (block.type === 'box' || block.type === 'cols')) {
      let c = L.find(doc, opts.into);
      const nested = c && (block.type === 'cols' ? true : c.block.type === 'box');
      if (nested) { while (c && c.parent) c = L.find(doc, c.parent.id); if (c) { opts = Object.assign({}, opts, { into: null }); ref = c; } }
    }
    const into = opts.into && L.find(doc, opts.into);          // (null : supprimé entre-temps)
    if (into && into.block.children) { list = into.block.children; index = list.length; }
    else if (ref) {
      list = ref.list; index = ref.index + 1;
      const rb = ref.block;
      if (opts.replaceEmpty !== false && rb.type === 'paragraph' && L.isEmptyHtml(rb.html) && block.type !== 'paragraph') { list.splice(ref.index, 1); index = ref.index; }
    } else if (refId === '__title' || refId === '__toc') { index = 0; }
    list.splice(index, 0, block);
    this.sel = block.id;
    this.commit();
    const focusMap = { paragraph: 'start', heading: 'start', list: 'start', box: 'start', table: 'start', code: 'start' };
    if (focusMap[block.type]) this.focusAfter = { id: block.id, where: 'start' };
    this.render();
    if (block.type === 'equation') L.MathDock.open({ kind: 'block', blockId: block.id, isNew: true });
    if (block.type === 'figure' && !opts.noPick) this.pickImage(block.id);
    if (block.type === 'tikz' && !block.sb && !block.td && !block.lw && !block.cq && L.TikzDock) L.TikzDock.open(block.id);   // curseur dans le code, en bas
    if (block.type === 'pnote' && L.isEmptyHtml(L.pnoteHtml(block))) L.dlgFootnote('', v => { block.html = v; delete block.text; this.commit(); this.render(); }, () => this.removeBlock(block.id, false), true);
    const el = this.blockEl(block.id);
    if (el && !focusMap[block.type]) this.ensureCaretVisible(el);
    return block;
  },
  removeBlock(id, focusPrev = true) {
    const f = L.find(this.doc, id);
    if (!f) return;
    const prevId = f.index > 0 ? f.list[f.index - 1].id : (f.parent ? f.parent.id : (f.list[1] ? f.list[1].id : null));
    f.list.splice(f.index, 1);
    if (f.parent && !f.parent.children.length) f.parent.children.push(L.newBlock('paragraph'));
    if (!this.doc.blocks.length) this.doc.blocks.push(L.newBlock('paragraph'));
    this.sel = null;
    if (focusPrev && prevId) this.focusAfter = { id: prevId, where: 'end' };
    this.commit();
    this.render();
  },
  moveBlock(id, dir) {
    const f = L.find(this.doc, id);
    if (!f) return;
    const j = f.index + dir;
    if (j < 0 || j >= f.list.length) return;
    [f.list[f.index], f.list[j]] = [f.list[j], f.list[f.index]];
    this.commit(); this.render();
    const el = this.blockEl(id); if (el) this.ensureCaretVisible(el);
  },
  duplicate(id) {
    const f = L.find(this.doc, id);
    if (!f) return;
    const c = L.cloneBlock(f.block);
    f.list.splice(f.index + 1, 0, c);
    this.sel = c.id;
    this.commit(); this.render();
  },
  replaceBlock(id, nb, where = 'start') {
    const f = L.find(this.doc, id);
    if (!f) return;
    f.list.splice(f.index, 1, nb);
    this.sel = nb.id;
    this.focusAfter = { id: nb.id, where };
    this.commit(); this.render();
  },
  convertParagraph(id, type) {
    const f = L.find(this.doc, id);
    if (!f) return;
    const html = f.block.html || '';
    let nb;
    if (type === 'h1' || type === 'h2' || type === 'h3') nb = L.newBlock('heading', { level: +type[1], html });
    else if (type === 'ul' || type === 'ol') nb = L.newBlock('list', { style: type === 'ul' ? 'bullet' : 'number', items: [{ html, level: 0 }] });
    else if (type === 'paragraph') nb = L.newBlock('paragraph', { html: f.block.html || (f.block.items ? f.block.items.map(i => i.html).join('<br>') : '') });
    else if (L.KINDS[type]) nb = L.newBlock('box', { kind: type, children: [L.newBlock('paragraph', { html })] });
    if (nb) this.replaceBlock(id, nb, 'end');
  },
  ensureBibliography() {
    let has = false;
    L.walk(this.doc.blocks, b => { if (b.type === 'bibliography') has = true; });
    if (!has) { this.doc.blocks.push(L.newBlock('bibliography')); L.toast('Une section « Références » a été ajoutée à la fin du document.'); }
  },

  /* ================= Images ================= */
  pickImage(id) {
    const inp = L.$('#fileImg');
    inp.value = '';
    inp.onchange = () => { if (inp.files[0]) this.setImage(id, inp.files[0]); };
    inp.click();
  },
  async setImage(id, file) {
    if (!file || !/^image\//.test(file.type)) return L.toast('Ce fichier n\'est pas une image.', 'err');
    try {
      const data = await L.readImage(file);
      const f = L.find(this.doc, id);
      if (!f) return;
      const aid = 'img' + L.uid('');
      this.doc.assets[aid] = data;
      f.block.src = aid;

      this.sel = id;
      this.commit(); this.render();
    } catch (e) { L.toast('Impossible de lire cette image.', 'err'); }
  },

  /* ================= Éléments en ligne ================= */
  currentRichRange() {
    const r = this.lastRange;
    if (!r) return null;
    const field = (r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement)?.closest?.('[data-f]');
    if (!field || !document.contains(field) || field.dataset.f === 'code') return null;
    return { r, field };
  },
  insertChip(chip) {
    let cr = this.currentRichRange();
    if (!cr) {
      // Pas de curseur : on ajoute à la fin du paragraphe sélectionné, sinon un nouveau paragraphe
      const f = this.sel && L.find(this.doc, this.sel);
      let id;
      if (f && f.block.type === 'paragraph') id = f.block.id;
      else id = this.insertBlock(L.newBlock('paragraph'), {}).id;
      const field = this.blockEl(id).querySelector('[data-f]');
      field.appendChild(chip);
      this.syncField(field);
      return chip;
    }
    const { r, field } = cr;
    r.deleteContents();
    r.insertNode(chip);
    if (!chip.previousSibling) chip.before(document.createTextNode('\u200b'));
    this.syncField(field);
    field.classList.remove('is-empty');
    return chip;
  },
  insertInlineMath() {
    const chip = L.h('span', { class: 'imath', 'data-latex': '', contenteditable: 'false' });
    chip.innerHTML = '<span class="chip-empty">formule</span>';
    this.insertChip(chip);
    L.MathDock.open({ kind: 'inline', chip, isNew: true });
  },
  insertXref() {
    const cr = this.currentRichRange();
    L.dlgXref(id => {
      if (cr) this.lastRange = cr.r;
      const chip = L.h('span', { class: 'xref', 'data-ref': id });
      this.insertChip(chip);
      this.hydrateChips();
      this.placeCaretAfter(chip);
      this.commit();
    });
  },
  insertCite() {
    const cr = this.currentRichRange();
    L.dlgCite(id => {
      if (cr) this.lastRange = cr.r;
      const chip = L.h('span', { class: 'cite', 'data-ref': id });
      this.insertChip(chip);
      this.commit();
      this.render();
    });
  },
  insertFootnote() {
    const cr = this.currentRichRange();
    L.dlgFootnote('', text => {
      if (cr) this.lastRange = cr.r;
      const chip = L.h('span', { class: 'fn', 'data-text': L.plain(text), 'data-html': text });
      this.insertChip(chip);
      this.commit();
      this.render();
    });
  },
  /* Menu de symboles (touche Tab) dans le texte */
  openSymbols(field) {
    const s = window.getSelection();
    let r = s.rangeCount && field && field.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : (this.currentRichRange() || {}).r;
    let rect = r ? r.getBoundingClientRect() : null;
    if (!rect || (!rect.top && !rect.left)) rect = (field || L.$('#paper')).getBoundingClientRect();
    L.SymbolPicker.open({
      context: 'text', x: rect.left - 20, y: rect.bottom + 8, above: rect.top,
      onPick: sym => {
        if (r) this.lastRange = r;
        this.insertSymbol(sym);
      },
      onClose: picked => {
        if (picked || !field || !document.contains(field)) return;
        field.focus({ preventScroll: true });
        if (r) { const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); }
      },
    });
  },
  insertSymbol(sym) {
    const tpl = sym.latex;
    if (/#[?0@]/.test(tpl)) {
      // Modèle à compléter : on ouvre l'éditeur de formules avec le modèle
      const chip = L.h('span', { class: 'imath', 'data-latex': '', contenteditable: 'false' });
      chip.innerHTML = '<span class="chip-empty">formule</span>';
      this.insertChip(chip);
      L.MathDock.open({ kind: 'inline', chip, isNew: true, template: tpl });
      return;
    }
    const chip = L.h('span', { class: 'imath', 'data-latex': tpl.replace(/^\\,/, ''), contenteditable: 'false' });
    chip.innerHTML = L.katex(chip.dataset.latex);
    this.insertChip(chip);
    this.placeCaretAfter(chip);
    this.commit();
  },
  /* Image dans une case de tableau (ou dans le texte) */
  pickInlineImage() {
    const cr = this.currentRichRange();
    const inp = L.$('#fileImg');
    inp.value = '';
    inp.onchange = () => { if (inp.files[0]) { if (cr) this.lastRange = cr.r; this.insertInlineImage(inp.files[0]); } };
    inp.click();
  },
  async insertInlineImage(file) {
    try {
      const data = await L.readImage(file, 1400);
      const aid = 'img' + L.uid('');
      this.doc.assets[aid] = data;
      const chip = L.h('span', { class: 'timg', 'data-src': aid, 'data-w': '3', contenteditable: 'false' });
      this.insertChip(chip);
      L.hydrate(chip.parentNode, { mode: 'edit', nums: {}, bib: {}, doc: this.doc });
      this.syncField(chip.closest('[data-f]'));
      this.commit();
      this.pagesSoon();
    } catch (e) { L.toast('Impossible de lire cette image.', 'err'); }
  },
  editInlineImage(chip) {
    const field = chip.closest('[data-f]');
    const inp = L.h('input', { type: 'range', min: 1, max: 16, step: 0.5, value: chip.dataset.w || 3 });
    const lab = L.h('span', { text: (chip.dataset.w || 3) + ' cm' });
    inp.oninput = () => { chip.dataset.w = inp.value; lab.textContent = inp.value + ' cm'; const im = chip.querySelector('img'); if (im) im.style.width = inp.value + 'cm'; };
    L.modal({
      title: 'Image', body: L.h('div', { class: 'field' }, L.h('label', { text: 'Largeur de l\'image' }), inp, lab),
      foot: [
        { text: 'Supprimer l\'image', cls: 'danger', onClick: c => { c(); chip.remove(); this.syncField(field); this.commit(); this.pagesSoon(); } },
        { text: 'Terminé', cls: 'primary', onClick: c => { c(); this.syncField(field); this.commit(); this.pagesSoon(); } },
      ],
    });
  },
  /* Une sélection qui déborde sur un autre paragraphe est ramenée au champ du curseur :
     sinon la mise en forme déplaçait le texte de l'autre paragraphe dans celui-ci (doublons) */
  clampRange(r, field) {
    if (!field.contains(r.startContainer)) r.setStart(field, 0);
    if (!field.contains(r.endContainer)) r.setEnd(field, field.childNodes.length);
    return r;
  },
  /* Couleur du texte sélectionné */
  /* Encadre le texte sélectionné (\fbox), ou retire le cadre s'il y en a déjà un */
  toggleFbox() {
    const cr = this.currentRichRange();
    if (!cr) return L.toast('Sélectionnez d\'abord du texte.');
    const s = window.getSelection();
    if (!s.rangeCount || !cr.field.contains(s.anchorNode)) { s.removeAllRanges(); s.addRange(cr.r); }
    const r = App.clampRange(s.getRangeAt(0), cr.field);
    const a = r.startContainer, el = a.nodeType === 1 ? a : a.parentElement;
    const box = el && el.closest('.fbox');
    if (box && cr.field.contains(box)) { box.replaceWith(...box.childNodes); }
    else {
      if (r.collapsed) return L.toast('Sélectionnez d\'abord du texte.');
      const frag = r.extractContents();
      frag.querySelectorAll('span.fbox').forEach(x => x.replaceWith(...x.childNodes));
      const sp = document.createElement('span'); sp.className = 'fbox'; sp.appendChild(frag);
      r.insertNode(sp);
    }
    this.syncField(cr.field);
    this.commit();
  },
  setColor(col) {
    const cr = this.currentRichRange();
    if (!cr) return L.toast('Sélectionnez d\'abord du texte.');
    const s = window.getSelection();
    if (!s.rangeCount || !cr.field.contains(s.anchorNode)) { s.removeAllRanges(); s.addRange(cr.r); }
    const r = App.clampRange(s.getRangeAt(0), cr.field);
    if (r.collapsed) return L.toast('Sélectionnez d\'abord du texte.');
    const frag = r.extractContents();
    frag.querySelectorAll('span[class^="c-"]').forEach(x => x.replaceWith(...x.childNodes));
    let node = frag;
    if (col) { const sp = document.createElement('span'); sp.className = 'c-' + col; sp.appendChild(frag); node = sp; }
    r.insertNode(node);
    this.syncField(cr.field);
    this.commit();
  },
  /* Insère du code LaTeX converti en blocs (remplace un bloc, ou après la sélection) */
  /* Insère une liste de blocs au point d'insertion (ou à la fin du document) */
  insertBlocks(blocks, opts = {}) {
    if (!blocks || !blocks.length) return 0;
    const doc = this.doc;
    L.adoptImages(doc, blocks);
    const ref = opts.replace ? L.find(doc, opts.replace) : (opts.after || this.sel) && !String(opts.after || this.sel).startsWith('__') ? L.find(doc, opts.after || this.sel) : null;
    if (ref && (opts.replace || (ref.block.type === 'paragraph' && L.isEmptyHtml(ref.block.html)))) ref.list.splice(ref.index, 1, ...blocks);
    else if (ref) ref.list.splice(ref.index + 1, 0, ...blocks);
    else doc.blocks.push(...blocks);
    this.sel = blocks[blocks.length - 1].id;
    this.commit(); this.render();
    const el = this.blockEl(blocks[0].id); if (el) this.ensureCaretVisible(el);
    return blocks.length;
  },
  insertLatex(src, opts = {}) {
    const blocks = L.latexToBlocks(src);
    if (!blocks.length) { L.toast('Rien à convertir.'); return 0; }
    const doc = this.doc;
    const ref = opts.replace ? L.find(doc, opts.replace) : (opts.after || this.sel) && !String(opts.after || this.sel).startsWith('__') ? L.find(doc, opts.after || this.sel) : null;
    if (ref && (opts.replace || (ref.block.type === 'paragraph' && L.isEmptyHtml(ref.block.html)))) ref.list.splice(ref.index, 1, ...blocks);
    else if (ref) ref.list.splice(ref.index + 1, 0, ...blocks);
    else doc.blocks.push(...blocks);
    this.sel = blocks[blocks.length - 1].id;
    this.commit(); this.render();
    const el = this.blockEl(blocks[0].id); if (el) this.ensureCaretVisible(el);
    const n = t => blocks.filter(b => b.type === t).length;
    L.toast('Code LaTeX converti : ' + n('paragraph') + ' paragraphe(s), ' + n('equation') + ' équation(s)' + (n('heading') ? ', ' + n('heading') + ' titre(s)' : '') + '. Ctrl+Z pour annuler.');
    return blocks.length;
  },
  hydrateChips() {
    const info = L.computeNumbers(this.doc);
    L.hydrate(L.$('#paper'), { mode: 'edit', nums: info.nums, bib: info.bib, fn: 0, doc: this.doc });
  },
  format(cmd) {
    const cr = this.currentRichRange();
    if (!cr) return L.toast('Sélectionnez d\'abord du texte.');
    const s = window.getSelection();
    if (!s.rangeCount || !cr.field.contains(s.anchorNode)) { s.removeAllRanges(); s.addRange(cr.r); }
    this.clampRange(s.getRangeAt(0), cr.field);
    if (cmd === 'code') {
      const r = App.clampRange(s.getRangeAt(0), cr.field);
      if (r.collapsed) return;
      const c = document.createElement('code');
      c.appendChild(r.extractContents());
      r.insertNode(c);
    } else {
      const r0 = s.getRangeAt(0).cloneRange();
      // Seulement des formules sélectionnées (aucun texte autour) : le gras du navigateur ne les
      // atteint pas ; on les bascule directement
      const frag = r0.cloneContents();
      frag.querySelectorAll('.imath').forEach(x => x.remove());
      const onlyChips = cmd === 'bold' && !frag.textContent.trim() && r0.cloneContents().querySelector('.imath');
      if (onlyChips) this.boldChips(cr.field, r0);
      else {
        document.execCommand(cmd, false, null);
        if (cmd === 'bold') this.boldChips(cr.field, s.rangeCount && !s.getRangeAt(0).collapsed ? s.getRangeAt(0) : r0);
      }
    }
    this.syncField(cr.field);
    this.commitSoon();
  },
  /* Gras sur une sélection qui contient des formules : le navigateur saute les formules
     (éléments non modifiables) ; elles suivent ici le texte autour, ou passent seules en gras */
  boldChips(field, range) {
    if (!range || !field) return;
    const chips = Array.from(field.querySelectorAll('.imath')).filter(c => range.intersectsNode(c));
    if (!chips.length) return;
    const boldOf = n => { const e = n.nodeType === 1 ? n : n.parentElement; const b = e && e.closest('b, strong'); return !!(b && field.contains(b)); };
    // Du texte est sélectionné : les formules prennent l'état du texte ; sinon (formules seules) on inverse
    const tw = document.createTreeWalker(field, NodeFilter.SHOW_TEXT, { acceptNode: t => t.nodeValue.trim() && range.intersectsNode(t) && !t.parentElement.closest('.imath') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
    const texts = []; while (tw.nextNode()) texts.push(tw.currentNode);
    const want = texts.length ? texts.every(boldOf) : !chips.every(boldOf);
    chips.forEach(c => {
      const b = c.parentElement.closest('b, strong');
      const inB = !!(b && field.contains(b));
      if (want && !inB) { const w = document.createElement('b'); c.replaceWith(w); w.appendChild(c); }
      else if (!want && inB) {
        // On sort la formule du gras : le gras est coupé en deux autour d'elle
        const r1 = document.createRange(); r1.setStartBefore(b); r1.setEndBefore(c);
        const left = r1.extractContents();
        const r2 = document.createRange(); r2.setStartAfter(c); r2.setEndAfter(b);
        const right = r2.extractContents();
        b.before(left); b.after(right);
        b.replaceWith(...Array.from(b.childNodes));
      }
    });
    // <b>texte</b><b>formule</b><b>texte</b> → un seul <b>
    field.querySelectorAll('b').forEach(x => {
      while (x.nextSibling && x.nextSibling.nodeType === 1 && x.nextSibling.tagName === 'B') { const n = x.nextSibling; while (n.firstChild) x.appendChild(n.firstChild); n.remove(); }
      if (!x.textContent && !x.querySelector('.imath, .timg')) x.remove();
    });
  },

  /* ================= Plan & propriétés ================= */
  updateOutline() {
    const box = L.$('#outline');
    const info = L.computeNumbers(this.doc);
    box.innerHTML = '';
    if (!info.toc.length) box.appendChild(L.h('div', { class: 'ol-empty', html: '<b>Pas encore de plan</b>Ajoutez des sections (onglet <i>Insérer</i>, ou <kbd>#</kbd> + espace au début d\'une ligne) : elles apparaîtront ici pour naviguer dans le document.' }));
    info.toc.forEach(t => box.appendChild(L.h('button', {
      class: 'ol-item l' + t.level, 'data-id': t.id,
      onclick: () => { const el = this.blockEl(t.id); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); this.select(t.id); } },
    }, L.h('span', { class: 'n', text: t.num }), L.h('span', { class: 't', text: L.plain(t.html) || '(sans titre)' }))));
    let eqs = 0, figs = 0, tabs = 0, ex = 0;
    L.walk(this.doc.blocks, b => {
      if (b.type === 'equation') eqs++; else if (b.type === 'figure' || b.type === 'tikz') figs++; else if (b.type === 'table') tabs++;
      else if (b.type === 'box' && b.kind === 'exercice') ex++;
    });
    const st = (n, one, many) => n ? L.h('span', null, L.h('b', { text: String(n) }), ' ' + (n > 1 ? many : one)) : null;
    const stats = [st(eqs, 'équation', 'équations'), st(figs, 'figure', 'figures'), st(tabs, 'tableau', 'tableaux'), st(ex, 'exercice', 'exercices')].filter(Boolean);
    if (stats.length) box.appendChild(L.h('div', { class: 'ol-stats' }, ...stats));
    if (App.updateWordCount) App.updateWordCount();
  },

  /* ================= Panneau de droite : réglages du bloc sélectionné =================
     En-tête (type du bloc + actions), puis des sections courtes ; les options rares
     sont rangées dans des « Plus d'options » repliables (leur état est mémorisé). */
  /* Le panneau est reconstruit à chaque rendu : la case en cours de saisie (nom devant le numéro,
     titre d'encadré…) retrouve son curseur, sinon la frappe était interrompue toutes les 2 secondes */
  updateProps() {
    const P = L.$('#props');
    const ae = document.activeElement;
    let keep = null;
    if (ae && P.contains(ae) && (ae.tagName === 'TEXTAREA' || (ae.tagName === 'INPUT' && !/^(checkbox|radio|file|button|submit|range|color)$/.test(ae.type)))) {
      keep = { sel: this.sel, i: Array.from(P.querySelectorAll('input, textarea')).indexOf(ae), tag: ae.tagName, ph: ae.placeholder, s: ae.selectionStart, e: ae.selectionEnd, dir: ae.selectionDirection };
    }
    const top = P.scrollTop;
    this.buildProps();
    if (keep && keep.sel === this.sel) {
      const el = P.querySelectorAll('input, textarea')[keep.i];
      if (el && el.tagName === keep.tag && el.placeholder === keep.ph) {
        el.focus({ preventScroll: true });
        try { if (keep.s !== null) el.setSelectionRange(keep.s, keep.e, keep.dir); } catch (e) {}
      }
      P.scrollTop = top;
    }
    if (L.TikzDock) L.TikzDock.follow();   // panneau du code TikZ : suit le dessin sélectionné
  },
  buildProps() {
    const P = L.$('#props');
    P.innerHTML = '';
    const doc = this.doc;
    const f = this.sel && !this.sel.startsWith('__') ? L.find(doc, this.sel) : null;
    const open = this.ppOpen || (this.ppOpen = {});
    const row = (label, ...c) => L.h('div', { class: 'pp-row' }, label ? L.h('span', { class: 'pp-lab', text: label }) : null, ...c.filter(Boolean));
    const sec = (title, ...c) => L.h('section', { class: 'pp-sec' }, title ? L.h('h5', { class: 'pp-sec-h', text: title }) : null, ...c.filter(Boolean));
    const more = (key, title, ...c) => {
      const d = L.h('details', { class: 'pp-more' }, L.h('summary', { text: title }), L.h('div', { class: 'pp-more-b' }, ...c.filter(Boolean)));
      d.open = !!open[key];
      d.ontoggle = () => { open[key] = d.open; };
      return d;
    };
    const seg = (opts, val, on, cls) => {
      const s = L.h('div', { class: 'seg' + (cls ? ' ' + cls : '') });
      opts.forEach(([v, t, title]) => s.appendChild(L.h('button', { class: v === val ? 'on' : '', text: t, title: title || null, onclick: () => on(v) })));
      return s;
    };
    const chk = (label, val, on, hint) => {
      const i = L.h('input', { type: 'checkbox' }); i.checked = !!val; i.onchange = () => on(i.checked);
      return L.h('label', { class: 'chk sw' }, i, L.h('span', { class: 'sw-t' }), L.h('span', { class: 'sw-l' }, label, hint ? L.h('small', { text: hint }) : null));
    };
    const btn = (text, on, cls = '', title) => L.h('button', { class: 'btn ' + cls, text, title: title || null, onclick: on });
    const help = html => L.h('div', { class: 'pp-help', html });
    const upd = fn => { fn(); this.commit(); this.render(); };
    const head = (ic, fam, title, sub, acts) => L.h('div', { class: 'pp-head' },
      L.h('div', { class: 'pp-head-top' },
        L.h('span', { class: L.icClass(ic, fam), text: ic }),
        L.h('div', { class: 'pp-head-t' }, L.h('b', { text: title }), sub ? L.h('small', { text: sub, title: sub }) : null),
        L.h('button', { class: 'side-fold', 'data-act': 'fold-right', title: 'Masquer ce panneau' }, L.svg('foldR', 15))),
      acts || null);

    if (!f) {
      const m = doc.meta;
      const sizeSel = L.h('select', null, ...L.DOC_SIZES.map(v => L.h('option', { value: v, text: v + ' pt' })));
      sizeSel.value = String(+m.fontSize || 11);
      sizeSel.onchange = () => upd(() => { m.fontSize = +sizeSel.value; });
      const numSel = L.h('select', null, ...L.NUM_FORMATS.map(([v, t]) => { const o = L.h('option', { value: v, text: t }); if ((m.numFormat || 'arabic') === v) o.selected = true; return o; }));
      numSel.onchange = () => upd(() => { m.numFormat = numSel.value; });
      const title = L.plain(m.title || '');
      P.append(
        head('▤', 'doc', 'Document', title ? '« ' + title + ' »' : 'Réglages de tout le document'),
        sec(null, btn('Titre, police, marges…', () => L.dlgSettings(), 'primary wide')),
        sec('Options',
          chk('Table des matières', m.toc, v => upd(() => { m.toc = v; })),
          chk('Encadrer les théorèmes', m.boxedThm, v => upd(() => { m.boxedThm = v; })),
          chk('Encadrés colorés', m.boxTheme === 'cours', v => upd(() => { m.boxTheme = v ? 'cours' : 'classique'; }), 'Style « cours » : un cadre de couleur par type')),
        sec('Pages',
          L.h('div', { class: 'pp-grid2' }, row('Taille du texte', sizeSel), row('Numéros de page', numSel)),
          btn('En-tête et pied de page…', () => L.dlgSettings('hf'), 'wide')),
        sec('Sources', btn('Bibliographie' + ((doc.bib || []).length ? ' (' + doc.bib.length + ')' : '') + '…', () => L.dlgBib(), 'wide')),
        L.h('div', { class: 'pp-tips' },
          L.h('b', { text: 'Pour bien démarrer' }),
          L.h('ul', { html: '<li>Cliquez dans la feuille et écrivez.</li>'
            + '<li><kbd>/</kbd> sur une ligne vide : insérer un élément.</li>'
            + '<li><kbd>$</kbd> ou <kbd>Ctrl</kbd>+<kbd>M</kbd> : une formule dans le texte.</li>'
            + '<li>Cliquez sur un bloc pour voir ses réglages ici.</li>' })));
      return;
    }
    const b = f.block;
    const [ic, name] = (b.type === 'tikz' && b.sb) ? ['▭→', 'Schéma-bloc'] : (b.type === 'tikz' && b.td) ? ['✎△', 'Dessin à la souris'] : (b.type === 'tikz' && b.lw) ? ['Ö', 'Schéma de Lewis'] : (b.type === 'tikz' && b.cq) ? ['⊣⊢', 'Circuit électrique'] : (TYPE_INFO[b.type] || ['?', b.type]);
    const fam = b.type === 'box' ? (['exercice', 'question', 'correction', 'solution'].includes(b.kind) ? 'exo' : 'box') : (TYPE_FAM[b.type] || 'txt');
    const boxIc = b.type === 'box' ? ((L.ITEMS.find(it => it.key === b.kind) || {}).icon || '▢') : ic;
    const sub = f.parent ? (f.parent.type === 'col' ? 'Dans une colonne' : 'Dans l\'encadré « ' + L.kindName(f.parent.kind, doc.meta.lang) + ' »') : null;
    const act = (icon, label, on, cls = '', text) => L.h('button', { class: cls + (text ? ' lab' : ''), title: label, onclick: on }, L.svg(icon, 15), text ? L.h('span', { text }) : null);
    const acts = L.h('div', { class: 'pp-acts' },
      act('up', 'Monter', () => this.moveBlock(b.id, -1)),
      act('down', 'Descendre', () => this.moveBlock(b.id, 1)),
      L.h('span', { class: 'pp-acts-sp' }),
      act('copy', 'Dupliquer le bloc', () => this.duplicate(b.id), '', 'Dupliquer'),
      act('trash', 'Supprimer le bloc', () => this.removeBlock(b.id), 'danger', 'Supprimer'));
    P.appendChild(head(boxIc, fam, b.type === 'box' ? L.kindName(b.kind, doc.meta.lang) : name, sub, acts));
    // Numéro forcé (ex. commencer à 0)
    const forceRow = () => {
      const i = L.h('input', { type: 'number', value: b.forceNum ?? '', placeholder: 'auto', class: 'num-in' });
      i.onchange = () => upd(() => { if (i.value === '') delete b.forceNum; else b.forceNum = Math.trunc(+i.value); });
      return row('Forcer le numéro', L.h('div', { class: 'inline' }, i, L.h('span', { class: 'pp-help', text: 'Vide = automatique ; la suite continue.' })));
    };
    const capSec = kind => sec('Légende',
      seg([['num', 'Numérotée'], ['nonum', 'Sans numéro'], ['none', 'Aucune']], b.capMode || 'num', v => upd(() => { b.capMode = v; })),
      (b.capMode || 'num') === 'num' ? more('cap', 'Plus d\'options', this.capLabelRow(b, row, kind), forceRow()) : null);

    if (b.type === 'heading') {
      P.append(
        sec('Niveau', seg([[1, 'Section'], [2, 'Sous-sect.'], [3, 'Sous-sous'], [4, 'Paragr.']], b.level, v => upd(() => { b.level = v; }))),
        sec(null, chk('Numéroté automatiquement', b.numbered, v => upd(() => { b.numbered = v; })),
          b.numbered && b.level <= 3 ? more('num', 'Plus d\'options', forceRow()) : null));
    } else if (b.type === 'paragraph') {
      P.append(
        sec('Alignement', seg([['justify', 'Justifié'], ['left', 'Gauche'], ['center', 'Centré'], ['right', 'Droite']], b.align || 'justify', v => upd(() => { b.align = v; }))),
        sec('Mise en forme',
          chk('Sans alinéa', b.noindent, v => upd(() => { b.noindent = v; }), 'Pas de retrait en début de paragraphe'),
          this.rightTextRow(b, 'html', row, upd)),
        sec('Transformer en', L.h('div', { class: 'chips' },
          btn('Section', () => this.convertParagraph(b.id, 'h1')), btn('Sous-section', () => this.convertParagraph(b.id, 'h2')),
          btn('Liste', () => this.convertParagraph(b.id, 'ul')), btn('Théorème', () => this.convertParagraph(b.id, 'theoreme')),
          btn('Définition', () => this.convertParagraph(b.id, 'definition')), btn('Remarque', () => this.convertParagraph(b.id, 'remarque')))));
    } else if (b.type === 'equation') {
      const s = L.h('select', null,
        L.h('option', { value: '', text: 'Normale' }),
        ...Object.keys(L.TEXT_SIZES).map(k => L.h('option', { value: k, text: L.TEXT_SIZES[k][0] })));
      s.value = b.size || '';
      s.onchange = () => upd(() => { if (s.value) b.size = s.value; else delete b.size; });
      P.append(
        sec(null, btn('✎  Modifier l\'équation', () => L.MathDock.open({ kind: 'block', blockId: b.id }), 'primary wide')),
        sec('Affichage',
          chk('Numérotée — (1), (2)…', b.numbered, v => upd(() => { b.numbered = v; })),
          row('Taille', s),
          b.numbered ? more('num', 'Plus d\'options', forceRow()) : null),
        help('Plusieurs lignes alignées : « Calcul sur plusieurs lignes », dans l\'onglet <i>Matrices &amp; systèmes</i> de l\'éditeur de formules.'));
    } else if (b.type === 'list') {
      const styles = L.h('div', { class: 'glyphs' });
      [['bullet', '–', 'Tirets'], ['puce', '•', 'Puces rondes'], ['etoile', '⋆', 'Étoiles'], ['fleche', '▶', 'Flèches'], ['triangle', '▷', 'Triangles'], ['carre', '■', 'Carrés'],
        ['number', '1.', 'Numéros 1. 2. 3.'], ['alpha', 'a)', 'Lettres a) b) c)'], ['roman', 'i)', 'Chiffres romains i) ii)'], ['sujet', 'I. 1. a.', 'Sujet : I. 1. a.']]
        .forEach(([v, t, title]) => styles.appendChild(L.h('button', { class: (b.style === v ? 'on' : '') + (t.length > 3 ? ' wide' : ''), text: t, title, onclick: () => upd(() => { b.style = v; }) })));
      let startRow = null;
      if (!L.BULLET_STYLES.includes(b.style)) {
        const i = L.h('input', { type: 'number', value: b.start ?? 1, class: 'num-in' });
        i.onchange = () => upd(() => { if (i.value === '' || +i.value === 1) delete b.start; else b.start = Math.trunc(+i.value); });
        startRow = row('Commencer à', i);
      }
      P.append(
        sec('Style', styles, startRow),
        this.listItemRow(b, row, btn, upd, sec),
        sec(null, btn('+ Ajouter un élément', () => { b.items.push({ html: '', level: 0 }); this.focusAfter = { id: b.id, f: 'items.' + (b.items.length - 1) + '.html' }; upd(() => {}); }, 'wide')),
        help('<kbd>Tab</kbd> décale un élément (sous-question), <kbd>Maj</kbd>+<kbd>Tab</kbd> le ramène. <kbd>Entrée</kbd> sur un élément vide termine la liste.'));
    } else if (b.type === 'box') {
      const KIND_GROUPS = [['Théorèmes', ['theoreme', 'proposition', 'propriete', 'lemme', 'corollaire']], ['Définitions', ['definition', 'notation', 'methode']],
        ['Exemples et remarques', ['exemple', 'remarque', 'rappel', 'aretenir']], ['Démonstrations et corrigés', ['preuve', 'solution', 'correction']],
        ['Exercices', ['exercice', 'question']], ['Autres', ['cadre', 'resume']]];
      const kindSel = L.h('select', null, ...KIND_GROUPS.map(([g, ks]) => L.h('optgroup', { label: g },
        ...ks.filter(k => L.KINDS[k]).map(k => L.h('option', { value: k, text: L.kindName(k, doc.meta.lang) })))));
      kindSel.value = b.kind;
      kindSel.onchange = () => upd(() => { b.kind = kindSel.value; b.numbered = L.KINDS[b.kind].numbered; });
      const title = L.h('input', { type: 'text', value: b.title || '', placeholder: 'Ex. : de Pythagore' });
      title.oninput = () => { b.title = title.value; this.commitSoon(); this.renderSoon(); };
      const cname = L.h('input', { type: 'text', value: b.customName || '', placeholder: L.kindName(b.kind, doc.meta.lang) + ' (par défaut)' });
      cname.oninput = () => { b.customName = cname.value; this.commitSoon(); this.renderSoon(); };
      const fixed = (L.KINDS[b.kind] || {}).fixed;
      P.append(sec('Type', kindSel,
        b.kind !== 'resume' ? row('Titre (facultatif)', title) : null,
        !fixed ? chk('Numéroté', b.numbered, v => upd(() => { b.numbered = v; })) : null,
        b.kind === 'correction' ? row('Décalage', seg([[0, 'Aucun'], [1, 'Sous I.'], [2, 'Sous 1.'], [3, 'Sous a.']], b.indent || 0, v => upd(() => { b.indent = v; })),
          L.h('div', { class: 'pp-help', text: 'Aligne la correction sous le texte de la question.' })) : null,
        b.kind !== 'resume' || (b.numbered && !fixed) ? more('box', 'Plus d\'options',
          b.kind !== 'resume' ? row('Nom affiché', cname, L.h('div', { class: 'pp-help', text: 'Remplace « ' + L.kindName(b.kind, doc.meta.lang) + ' » (ex. « Attention », « Loi »).' })) : null,
          b.numbered && !fixed ? forceRow() : null) : null));
      P.append(sec('Ajouter dans l\'encadré', L.h('div', { class: 'chips' },
        btn('Paragraphe', () => this.insertBlock(L.newBlock('paragraph'), { into: b.id })),
        btn('Équation', () => this.insertBlock(L.newBlock('equation'), { into: b.id })),
        btn('Liste', () => this.insertBlock(L.newBlock('list', { style: 'number' }), { into: b.id })),
        btn('Tableau', () => this.insertBlock(L.newBlock('table'), { into: b.id })),
        btn('Image', () => this.insertBlock(L.newBlock('figure'), { into: b.id })))));
    } else if (b.type === 'table') {
      const cols = Math.max(...b.rows.map(r => r.length));
      const cell = this.lastCell && this.lastCell.id === b.id ? this.lastCell : { r: b.rows.length - 1, c: cols - 1 };
      const sw = L.h('div', { class: 'swatches' });
      [['', 'Aucune', 'transparent'], ...Object.entries(L.HEAD_COLORS).map(([k, v]) => [k, k, '#' + v])].forEach(([k, t, c]) =>
        sw.appendChild(L.h('button', { class: (b.headColor || '') === k ? 'on' : '', title: t, style: { background: c }, text: k ? '' : '∅', onclick: () => upd(() => { b.headColor = k; }) })));
      // Une ligne par colonne : alignement + largeur
      const colRows = L.h('div', { class: 'col-rows' });
      for (let c = 0; c < cols; c++) {
        const al = seg([['l', '⫷', 'À gauche'], ['c', '☰', 'Centré'], ['r', '⫸', 'À droite']], b.align[c] || 'c', v => upd(() => { b.align[c] = v; }), 'mini');
        const wide = ((b.colw || [])[c] || 'auto') === 'fill';
        const wb = L.h('button', { class: 'btn small' + (wide ? ' on' : ''), text: wide ? 'Large' : 'Ajustée', title: 'Largeur de la colonne : « Large » prend toute la place restante (le texte passe à la ligne)',
          onclick: () => upd(() => { b.colw = b.colw || []; b.colw[c] = wide ? 'auto' : 'fill'; }) });
        colRows.appendChild(L.h('div', { class: 'col-row' + (c === cell.c ? ' cur' : '') }, L.h('span', { class: 'col-n', text: 'Col. ' + (c + 1) }), al, wb));
      }
      if (b.avc) P.append(sec(null, btn('⚗  Modifier le tableau d’avancement', () => L.dlgAvancement(nb => {
        ['rows', 'spans', 'align', 'style', 'headColor', 'caption', 'capMode', 'avc', 'head'].forEach(k => { b[k] = nb[k]; });
        this.commit(); this.render();
      }, b.avc), 'primary wide')));
      P.append(
        sec('Lignes et colonnes',
          L.h('div', { class: 'pp-grid2' },
            btn('+ Ligne', () => upd(() => { b.rows.splice(cell.r + 1, 0, Array(cols).fill('')); L.shiftSpans(b, cell.r + 1, 1); }), '', 'Ajouter une ligne sous la case du curseur'),
            // Les largeurs (ajustée / large) et les cases fusionnées suivent les colonnes
            btn('+ Colonne', () => upd(() => { b.rows.forEach(r => r.splice(cell.c + 1, 0, '')); b.align.splice(cell.c + 1, 0, 'c'); if (b.colw) b.colw.splice(cell.c + 1, 0, 'auto'); L.shiftColSpans(b, cell.c + 1, 1); }), '', 'Ajouter une colonne à droite de la case du curseur'),
            btn('− Ligne', () => { if (b.rows.length > 1) upd(() => { b.rows.splice(cell.r, 1); L.shiftSpans(b, cell.r, -1); this.lastCell = null; }); }, 'danger', 'Supprimer la ligne du curseur'),
            btn('− Colonne', () => { if (cols > 1) upd(() => { b.rows.forEach(r => r.splice(cell.c, 1)); b.align.splice(cell.c, 1); if (b.colw) b.colw.splice(cell.c, 1); L.shiftColSpans(b, cell.c, -1); this.lastCell = null; }); }, 'danger', 'Supprimer la colonne du curseur'),
            btn('Fusionner →', () => {
              const sp = b.spans || (b.spans = {});
              const k = cell.r + ':' + cell.c, cur = sp[k] || 1;
              if (cell.c + cur >= cols) return L.toast('Pas de case à droite à fusionner.');
              const nk = cell.r + ':' + (cell.c + cur);
              upd(() => { sp[k] = cur + (sp[nk] || 1); delete sp[nk]; });
            }, '', 'Fusionner la case du curseur avec celle de droite'),
            btn('Séparer', () => { if (b.spans && b.spans[cell.r + ':' + cell.c]) upd(() => { delete b.spans[cell.r + ':' + cell.c]; }); }, '', 'Séparer une case fusionnée')),
          help('Autour de la case du curseur : ligne ' + (cell.r + 1) + ', colonne ' + (cell.c + 1) + '.')),
        sec('Apparence',
          seg([['pro', 'Professionnel'], ['grille', 'Grille'], ['simple', 'Simple']], b.style, v => upd(() => { b.style = v; })),
          chk('Première ligne en en-tête', b.head, v => upd(() => { b.head = v; }), 'En gras'),
          row('Couleur de la première ligne', sw)),
        sec('Colonnes', colRows),
        capSec('table'),
        more('timg', 'Image dans une case', btn('🖼  Insérer une image dans la case', () => this.pickInlineImage(), 'wide'),
          help('Ou copiez une capture d\'écran puis collez-la (<kbd>Ctrl</kbd>+<kbd>V</kbd>) dans la case.')));
    } else if (b.type === 'figure') {
      const rng = L.h('input', { type: 'range', min: 10, max: 100, step: 5, value: b.width || 60 });
      const lab = L.h('span', { class: 'rng-v', text: (b.width || 60) + ' %' });
      rng.oninput = () => {
        b.width = +rng.value; lab.textContent = b.width + ' %';
        const img = this.blockEl(b.id)?.querySelector('img');
        if (img) { img.style.width = b.width + '%'; img.style.height = ''; delete img.dataset.w0; }
        this.commitSoon(); this.pagesSoon();
      };
      P.append(
        sec(null, btn(b.src ? '🖼  Changer l\'image' : '🖼  Choisir une image', () => this.pickImage(b.id), 'primary wide')),
        sec('Largeur', L.h('div', { class: 'rng' }, rng, lab), help('En % de la largeur du texte.'), this.keepHereChk(b, chk, upd, 'image')),
        capSec('figure'),
        help('Le texte de la légende se modifie directement sous l\'image, sur la feuille.'));
    } else if (b.type === 'tikz') {
      const rng = L.h('input', { type: 'range', min: 0.3, max: 2.5, step: b.cq ? 0.05 : 0.1, value: b.scale || 1 });
      const lab = L.h('span', { class: 'rng-v', text: '× ' + String(b.scale || 1).replace('.', ',') });
      rng.oninput = () => { lab.textContent = '× ' + rng.value.replace('.', ','); };
      // circuit : les symboles qui contiennent du texte (GBF, A, V) s'adaptent à l'échelle
      rng.onchange = () => upd(() => { b.scale = +rng.value; if (b.cq) L.CQ.sync(b, doc.meta); });
      const ex = L.h('select', null, L.h('option', { value: '', text: 'Partir d\'un exemple…' }), ...L.TikZ.EXAMPLES.map(([t], k) => L.h('option', { value: String(k), text: t })));
      ex.onchange = () => {
        const e = L.TikZ.EXAMPLES[+ex.value];
        if (!e) return;
        if ((b.code || '').trim() && !confirm('Remplacer le code du dessin par l\'exemple « ' + e[0] + ' » ? (Ctrl+Z pour revenir en arrière)')) { ex.value = ''; return; }
        upd(() => { b.code = e[1]; });
      };
      // Schéma-bloc / dessin à la souris : construits avec un module complémentaire, modifiables
      // à la souris tant que le module est installé (sinon : le dessin reste, une carte propose le module)
      const mod = b.sb ? 'schemabloc' : b.td ? 'tikzdraw' : b.lw ? 'lewis' : b.cq ? 'circuit' : null;
      if (mod) {
        const on = !!(L.Modules && L.Modules.installed(mod)), what = b.td ? 'dessin' : b.cq ? 'circuit' : 'schéma';
        P.append(...[
          on ? sec(null, btn(b.sb ? '✎  Modifier le schéma-bloc' : b.lw ? '✎  Modifier le schéma de Lewis' : b.cq ? '✎  Modifier le circuit' : '✎  Modifier le dessin', () => this.editDrawing(b), 'primary wide'))
            : L.Modules ? L.Modules.card(mod, { sec }, null, 'Ce ' + what + ' a été construit avec ce module. Installez-le (gratuit) pour le modifier à la souris ; sans lui, il reste affiché et exporté tel quel.') : null,
          b.sb ? sec('Écartement des éléments', L.h('div', { class: 'rng' }, rng, lab), help('Resserre ou écarte les éléments du schéma (les blocs et les textes gardent leur taille).'), this.keepHereChk(b, chk, upd, 'schéma'))
            : sec(b.lw ? 'Taille du schéma' : b.cq ? 'Taille du circuit' : 'Taille du dessin', L.h('div', { class: 'rng' }, rng, lab), b.cq ? help('Les textes gardent leur taille (elle se règle dans l\'éditeur du circuit).') : null, this.keepHereChk(b, chk, upd, what)),
          capSec('figure'),
          more('sbcode', 'Code TikZ', help('Le ' + what + ' est exporté en LaTeX sous forme de code TikZ. Pour le retoucher à la main, convertissez-le en dessin TikZ : il ne sera alors plus modifiable à la souris.'),
            btn('Convertir en dessin TikZ', () => { if (confirm('Convertir ce ' + what + ' en dessin TikZ ? Il se modifiera ensuite par son code, plus à la souris. (Ctrl+Z pour revenir en arrière)')) upd(() => { delete b.sb; delete b.td; delete b.lw; delete b.cq; }); }, 'wide'))].filter(Boolean));
      } else P.append(...[
        document.body.classList.contains('ro') ? null : sec(null, btn('✎  Modifier le code', () => L.TikzDock && L.TikzDock.open(b.id), 'primary wide'), help('Le code s\'écrit dans le panneau en bas de la fenêtre ; le dessin suit la frappe.')),
        sec('Taille du dessin', L.h('div', { class: 'rng' }, rng, lab), this.keepHereChk(b, chk, upd, 'dessin')),
        sec('Exemples', ex),
        capSec('figure'),
        more('tikzhelp', 'Aide TikZ', help('<p>Écrivez le dessin en <b>TikZ</b> dans le panneau « Code du dessin », en bas de la fenêtre :<code>\\draw</code>, <code>\\fill</code>, <code>\\filldraw</code>, <code>\\node</code>, <code>\\foreach</code>… Coordonnées en cm, repère vers le haut.</p><p>Formes : <code>--</code>, <code>rectangle</code>, <code>circle (1)</code>, <code>ellipse (2 and 1)</code>, <code>arc (0:90:1)</code>, <code>grid</code>, <code>plot</code>. Options : couleurs (<code>red!30</code>), <code>thick</code>, <code>dashed</code>, <code>-&gt;</code>…</p><p>L\'export LaTeX contient votre code TikZ tel quel.</p>')),
        // sans code : le module « TikZ visuel », s'il n'est pas encore installé
        L.Modules && !L.Modules.installed('tikzdraw') ? L.Modules.card('tikzdraw', { sec }, 'Dessiner sans écrire de code', 'Avec le module « TikZ visuel », points, cercles, angles et courbes de fonctions se dessinent à la souris.') : null].filter(Boolean));
    } else if (b.type === 'code') {
      const s = L.h('select', null, ...L.CODE_LANGS
        .map(([v, t]) => { const o = L.h('option', { value: v, text: t }); if (b.lang === v) o.selected = true; return o; }));
      s.onchange = () => upd(() => { b.lang = s.value; });
      P.append(sec('Langage', s, chk('Numéroter les lignes', b.numbers, v => upd(() => { b.numbers = v; }))));
      if (L.Modules) L.Modules.codeProps(b, P, { sec, btn, help });   // modules complémentaires
    } else if (b.type === 'pnote') {
      const prev = L.h('div', { class: 'pnote-prev paper ' + L.pageClasses(doc.meta), html: L.pnoteHtml(b) || '<i style="color:#999">(vide)</i>' });
      L.hydrate(prev, { mode: 'view', nums: {}, bib: {}, fn: 0, doc, meta: doc.meta });
      P.append(sec('Texte en bas de page', prev, btn('✎  Modifier (texte, formules, symboles)', () => this.editNote({ pnote: b.id }), 'primary wide')),
        help('Ce texte, sans numéro, apparaît en bas de la page où se trouve ce repère ↧. Pour une note numérotée liée à un mot, utilisez plutôt le bouton <b>¹ Note</b>.'));
    } else if (b.type === 'vspace') {
      P.append(sec('Hauteur', seg(Object.entries(L.VSPACES).map(([k, v]) => [k, v[0]]), b.size || 'moyen', v => upd(() => { b.size = v; }))));
    } else if (b.type === 'cols') {
      const addTo = (i, lab) => sec('Ajouter dans la colonne ' + lab, L.h('div', { class: 'chips' },
        ...[['Tableau', 'table'], ['Image', 'figure'], ['Paragraphe', 'paragraph'], ['Équation', 'equation'], ['Liste', 'list']].map(([t, ty]) =>
          btn(t, () => this.insertBlock(L.newBlock(ty), { into: b.children[i].id })))));
      const n = b.children.length;
      // Nombre de colonnes : une colonne ajoutée reçoit une image si les autres en contiennent (images côte à côte)
      const setCount = k => {
        if (k === n) return;
        if (k < n) {
          const lost = b.children.slice(k).filter(col => col.children.some(c => c.type !== 'paragraph' || !L.isEmptyHtml(c.html)));
          if (lost.length && !confirm('Le contenu ' + (lost.length > 1 ? 'des dernières colonnes' : 'de la dernière colonne') + ' sera supprimé. Continuer ?')) return;
        }
        upd(() => {
          const isFig = b.children.every(col => col.children.some(c => c.type === 'figure'));
          while (b.children.length > k) b.children.pop();
          while (b.children.length < k) {
            const col = L.newBlock('col');
            if (isFig) col.children = [L.newBlock('figure', { width: 90 })];
            b.children.push(col);
          }
        });
      };
      const names = n === 2 ? ['de gauche', 'de droite'] : n === 3 ? ['de gauche', 'du milieu', 'de droite'] : b.children.map((c, i) => 'n° ' + (i + 1));
      P.append(
        sec('Nombre de colonnes', seg([[2, '2'], [3, '3'], [4, '4']], n, setCount)),
        n === 2 ? sec('Largeurs', seg([[50, '50/50'], [60, '60/40'], [40, '40/60'], [65, '65/35'], [35, '35/65']], b.ratio || 50, v => upd(() => { b.ratio = v; })),
          btn('⇄ Échanger les deux colonnes', () => upd(() => { b.children.reverse(); }), 'wide')) : help('Les ' + n + ' colonnes ont la même largeur.'),
        ...b.children.map((c, i) => addTo(i, names[i])),
        help('En LaTeX, chaque colonne devient une <i>minipage</i>. Les tableaux et figures gardent leur légende numérotée.'));
    } else if (b.type === 'tabvar') {
      P.append(sec(null, btn('✎  Modifier le tableau', () => L.dlgTabvar(b), 'primary wide')),
        help('Exporté en LaTeX avec le paquet <i>tkz-tab</i>, la référence pour les tableaux de variations.'));
    } else if (b.type === 'bibliography') {
      P.append(sec(null, btn('Gérer les sources (' + (doc.bib || []).length + ')', () => L.dlgBib(), 'primary wide')),
        help('Citez une source dans le texte avec le bouton « Citation » de la barre d\'outils.'));
    } else if (b.type === 'rule' || b.type === 'pagebreak') {
      P.append(help(b.type === 'rule' ? 'Une ligne horizontale sur toute la largeur du texte.' : 'La suite du document commence sur une nouvelle page.'));
    }
  },
  renderSoon: L.debounce(() => App.render(), 250),
  /* Schéma-bloc, dessin à la souris, schéma de Lewis, circuit : l'éditeur de son module, ou la fiche du module s'il n'est pas installé */
  editDrawing(b) {
    const id = b.sb ? 'schemabloc' : b.lw ? 'lewis' : b.cq ? 'circuit' : 'tikzdraw';
    if (!L.Modules || !L.Modules.installed(id)) { if (L.Market) L.Market.show(id); return; }
    if (b.sb) L.dlgSchemaBloc(b); else if (b.lw) L.dlgLewis(b); else if (b.cq) L.dlgCircuit(b); else L.dlgTikzDraw(b);
  },
});

/* ================= Menus d'insertion ================= */
L.InsertMenu = (function () {
  let items = [], idx = 0, onPick = null, open = false, groups = true;
  const box = () => L.$('#slashMenu');
  function show(x, y, query, pick) {
    onPick = pick;
    const q = norm(query || '');
    // Un élément correspond si un mot de son nom ou de ses mots-clés commence par la saisie
    const score = it => {
      if (!q) return 1;
      if (norm(it.label).startsWith(q)) return 3;
      if ((norm(it.label) + ' ' + it.kw).split(/[\s/-]+/).some(w => w.startsWith(q))) return 2;
      return 0;
    };
    items = L.ITEMS.filter(it => L.itemOn(it) && score(it) > 0);
    if (q) items.sort((a, b) => score(b) - score(a));
    groups = !q;
    idx = 0;
    draw();
    const b = box();
    b.hidden = false; open = true;
    const h = Math.min(360, b.scrollHeight);
    b.style.left = Math.min(x, window.innerWidth - 300) + 'px';
    b.style.top = (y + h > window.innerHeight - 10 ? Math.max(10, y - h - 30) : y) + 'px';
  }
  function draw() {
    const b = box();
    b.innerHTML = '';
    if (!items.length) { b.appendChild(L.h('div', { class: 'pm-none', text: 'Aucun élément ne correspond.' })); return; }
    let g = null;
    items.forEach((it, i) => {
      if (groups && it.g !== g) { g = it.g; b.appendChild(L.h('div', { class: 'pm-h', text: g })); }
      const el = L.h('button', { class: 'pm-item' + (i === idx ? ' act' : '') }, L.h('span', { class: L.icClass(it.icon, it.fam), text: it.icon }), L.h('span', null, it.label));
      el.onmousedown = e => { e.preventDefault(); pick(i); };
      b.appendChild(el);
    });
    const act = b.querySelector('.act'); if (act) act.scrollIntoView({ block: 'nearest' });
  }
  // Les flèches déplacent seulement la surbrillance : la liste n'est pas reconstruite
  function move(i) {
    idx = i;
    const els = box().querySelectorAll('.pm-item');
    els.forEach((el, k) => el.classList.toggle('act', k === i));
    if (els[i]) els[i].scrollIntoView({ block: 'nearest' });
  }
  function pick(i) { const it = items[i]; hide(); if (it && onPick) onPick(it); }
  function hide() { box().hidden = true; open = false; }
  function key(e) {
    if (!open) return false;
    if (e.key === 'ArrowDown') move((idx + 1) % Math.max(items.length, 1));
    else if (e.key === 'ArrowUp') move((idx - 1 + items.length) % Math.max(items.length, 1));
    else if (e.key === 'Enter' || e.key === 'Tab') { pick(idx); }
    else if (e.key === 'Escape') hide();
    else return false;
    e.preventDefault();
    return true;
  }
  return { show, hide, key, isOpen: () => open };
})();

App.runItem = function (it, afterId, into) {
  if (into && !it.action) { this.insertBlock(it.make(), { into }); return; }
  // une action qui insère plus tard (fenêtre de réglages) reçoit l'endroit demandé : après tel bloc, ou dans telle colonne
  if (it.action) { it.action(into ? { into } : afterId ? { after: afterId } : {}); return; }
  this.insertBlock(it.make(), { after: afterId });
};

/* ================= Événements de la feuille ================= */
App.bindEditor = function () {
  const paper = L.$('#paper');

  document.addEventListener('selectionchange', () => {
    this.pageIndicatorSoon();
    const s = window.getSelection();
    if (!s.rangeCount) return;
    const n = s.anchorNode;
    const el = n && (n.nodeType === 1 ? n : n.parentElement);
    const field = el && el.closest && el.closest('#paper [data-f]');
    if (field) {
      this.lastRange = s.getRangeAt(0).cloneRange();
      const blk = field.closest('.blk');
      if (blk) this.select(blk.dataset.id);
      const li = /^items\.(\d+)\./.exec(field.dataset.f || '');
      if (li && (this._lastItem !== field.dataset.b + ':' + li[1])) { this._lastItem = field.dataset.b + ':' + li[1]; this.updateProps(); }
      if (field.tagName === 'TD') {
        const nl = { id: field.dataset.b, r: +field.dataset.r, c: +field.dataset.c };
        const changed = !this.lastCell || this.lastCell.id !== nl.id || this.lastCell.r !== nl.r || this.lastCell.c !== nl.c;
        this.lastCell = nl;
        if (changed) this.updateProps();
      }
    }
  });

  paper.addEventListener('input', e => {
    const field = e.target.closest('[data-f]');
    if (!field) return;
    this.syncField(field);
    this.commitSoon();
    this.pagesSoon();
    if (App.updateWordCount) App.updateWordCount();
    // Le texte vient de déborder en bas d'une page : il passe tout de suite à la suivante
    if (!this.alignSheets()) this.layoutSheets();
    const blk = field.closest('.blk');
    const type = blk && blk.dataset.type;
    if (type === 'heading' || field.dataset.b === 'meta') this.refreshAux();
    if (field.dataset.f === 'code') return;
    // « $ » ouvre l'éditeur de formule
    if (e.inputType === 'insertText' && e.data === '$') {
      document.execCommand('delete');
      this.lastRange = window.getSelection().getRangeAt(0).cloneRange();
      this.insertInlineMath();
      return;
    }
    if (type !== 'paragraph') return;
    const id = blk.dataset.id;
    const text = field.textContent.replace(/\u00a0/g, ' ').replace(/\u200b/g, '');
    const md = { '# ': 'h1', '## ': 'h2', '### ': 'h3', '- ': 'ul', '* ': 'ul', '1. ': 'ol', '1) ': 'ol', 'a) ': 'alpha' };
    if (md[text]) {
      const k = md[text];
      const nb = k[0] === 'h' ? L.newBlock('heading', { level: +k[1] })
        : L.newBlock('list', { style: k === 'ul' ? 'bullet' : k === 'ol' ? 'number' : 'alpha' });
      this.replaceBlock(id, nb);
      return;
    }
    if (text === '$$') { this.replaceBlock(id, L.newBlock('equation')); L.MathDock.open({ kind: 'block', blockId: this.sel, isNew: true }); return; }
    if (/^\/[\p{L}\- ]{0,20}$/u.test(text) && !field.querySelector('.imath,.xref,.cite,.fn')) {
      const r = window.getSelection().getRangeAt(0).getBoundingClientRect();
      const fr = field.getBoundingClientRect();
      L.InsertMenu.show((r.left || fr.left), (r.bottom || fr.bottom) + 6, text.slice(1), it => {
        const f = L.find(this.doc, id);
        if (f) f.block.html = '';
        if (it.action) { field.innerHTML = ''; this.syncField(field); this.lastRange = null; it.action(); }
        else this.insertBlock(it.make(), { after: id });
      });
    } else L.InsertMenu.hide();
  });

  paper.addEventListener('keydown', e => {
    if (L.InsertMenu.key(e)) return;
    const field = e.target.closest && e.target.closest('[data-f]');
    if (!field) return;
    const blk = field.closest('.blk');
    const id = blk && blk.dataset.id;
    const fd = field.dataset.f;
    const f = id && !id.startsWith('__') ? L.find(this.doc, id) : null;
    const b = f && f.block;
    const mod = e.ctrlKey || e.metaKey;

    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && b) { e.preventDefault(); this.moveBlock(b.id, e.key === 'ArrowUp' ? -1 : 1); return; }
    if (mod && e.shiftKey && (e.key === 'Delete' || e.key === 'Backspace') && b) { e.preventDefault(); this.removeBlock(b.id); return; }

    if (fd === 'code') {
      if (b && b.type === 'code' && L.Modules && L.Modules.each('codeKey', e, b, field)) return;   // Ctrl+Entrée : exécuter (module)
      if (e.key === 'Tab') { e.preventDefault(); document.execCommand('insertText', false, '    '); }
      // Flèches en haut ou en bas du code : on en sort
      const out = !e.shiftKey && !mod && !e.altKey && (e.key === 'ArrowDown' && this.caretAt(field, 'end') ? 1 : e.key === 'ArrowUp' && this.caretAt(field, 'start') ? -1 : 0);
      if (out) { const all = this.allFields(), nx = all[all.indexOf(field) + out]; if (nx) { e.preventDefault(); this.focusField(nx, out > 0 ? 'start' : 'end'); } }
      return;
    }

    // Accent ou idéogramme en cours de composition : la touche valide la lettre, rien d'autre
    if (e.isComposing || e.keyCode === 229) return;
    if (!/^Arrow(Up|Down)$/.test(e.key)) this._goalX = null;

    if (e.key === 'Enter') {
      if (e.shiftKey && b && (b.type === 'paragraph' || b.type === 'list')) { e.preventDefault(); document.execCommand('insertLineBreak'); return; }
      e.preventDefault();
      if (!b) { // champs du titre : passer au premier bloc
        if (field.dataset.b === 'meta') { const nx = this.allFields().find(x => x.dataset.b !== 'meta'); if (nx) this.focusField(nx, 'start'); }
        return;
      }
      if (b.type === 'paragraph') {
        this.syncField(field); this.commit();   // la frappe en cours : étape d'annulation à part
        if (L.isEmptyHtml(b.html) && f.parent && f.parent.type !== 'col' && f.index === f.list.length - 1 && f.list.length > 1) {
          // Sortir de l'encadré
          f.list.splice(f.index, 1);
          const pf = L.find(this.doc, f.parent.id);
          pf.list.splice(pf.index + 1, 0, b);
          this.focusAfter = { id: b.id }; this.commit(); this.render();
          return;
        }
        const [a, t] = this.splitAtCaret(field);
        b.html = a;
        const nb = L.newBlock('paragraph', { html: t });
        f.list.splice(f.index + 1, 0, nb);
        this.sel = nb.id; this.focusAfter = { id: nb.id, where: 'start' };
        this.commit(); this.render();
      } else if (b.type === 'heading') {
        this.syncField(field); this.commit();
        const atStart = this.caretAt(field, 'start') && !L.isEmptyHtml(b.html);
        const nb = L.newBlock('paragraph');
        if (atStart) { f.list.splice(f.index, 0, nb); this.focusAfter = { id: b.id, where: 'start' }; }
        else { const [a, t] = this.splitAtCaret(field); b.html = a; nb.html = t; f.list.splice(f.index + 1, 0, nb); this.sel = nb.id; this.focusAfter = { id: nb.id, where: 'start' }; }
        this.commit(); this.render();
      } else if (b.type === 'list') {
        const i = +fd.split('.')[1];
        const it = b.items[i];
        this.syncField(field); this.commit();   // la frappe en cours : étape d'annulation à part
        if (L.isEmptyHtml(it.html)) {
          if (it.level > 0) { it.level--; this.focusAfter = { id: b.id, f: fd }; }
          else {
            const rest = b.items.splice(i);
            rest.shift();
            const p = L.newBlock('paragraph');
            const ins = [p];
            if (rest.length) ins.push(L.newBlock('list', { style: b.style, items: rest }));
            f.list.splice(f.index + 1, 0, ...ins);
            if (!b.items.length) f.list.splice(f.index, 1);
            this.sel = p.id; this.focusAfter = { id: p.id };
          }
        } else {
          const [a, t] = this.splitAtCaret(field);
          it.html = a;
          b.items.splice(i + 1, 0, { html: t, level: it.level });
          this.focusAfter = { id: b.id, f: 'items.' + (i + 1) + '.html', where: 'start' };
        }
        this.commit(); this.render();
      } else if (field.tagName === 'TD') {
        const r = +field.dataset.r, c = +field.dataset.c;
        const nx = blk.querySelector('td[data-r="' + (r + 1) + '"][data-c="' + c + '"]');
        if (nx) this.focusField(nx, 'end');
      }
      return;
    }

    // Suppr à la fin d'une question : rattache la question suivante
    if (e.key === 'Delete' && b && b.type === 'list' && this.caretAt(field, 'end')) {
      const i = +fd.split('.')[1];
      if (i < b.items.length - 1) {
        e.preventDefault();
        this.syncField(field); this.commit();   // la frappe en cours : étape d'annulation à part
        b.items[i].html = (b.items[i].html || '') + PUA + (b.items[i + 1].html || '');
        b.items.splice(i + 1, 1);
        this.focusAfter = { id: b.id, f: 'items.' + i + '.html' };
        this.commit(); this.render();
      }
      return;
    }
    // Suppr à la fin d'un paragraphe ou d'un titre : rattache la suite (comme Retour arrière au début)
    if (e.key === 'Delete' && !e.shiftKey && !mod && b && (b.type === 'paragraph' || b.type === 'heading') && this.caretAt(field, 'end')) {
      const nx = f.list[f.index + 1];
      if (!nx) return;
      e.preventDefault();
      this.syncField(field); this.commit();   // la frappe en cours : étape d'annulation à part
      if (L.isEmptyHtml(b.html)) {
        f.list.splice(f.index, 1);
        this.sel = nx.id; this.focusAfter = { id: nx.id, where: 'start' };
      } else if (nx.type === 'paragraph' || nx.type === 'heading') {
        b.html = (b.html || '') + PUA + (nx.html || '');
        f.list.splice(f.index + 1, 1);
        this.focusAfter = { id: b.id, where: 'end' };
      } else if (nx.type === 'list' && nx.items.length) {
        b.html = (b.html || '') + PUA + (nx.items.shift().html || '');
        if (!nx.items.length) f.list.splice(f.index + 1, 1);
        this.focusAfter = { id: b.id, where: 'end' };
      } else { this.select(nx.id); return; }
      this.commit(); this.render();
      return;
    }
    if (e.key === 'Backspace' && b && this.caretAt(field, 'start')) {
      if (b.type === 'paragraph') {
        e.preventDefault();
        this.syncField(field); this.commit();   // la frappe en cours : étape d'annulation à part
        const prev = f.index > 0 ? f.list[f.index - 1] : null;
        if (L.isEmptyHtml(b.html)) {
          if (f.parent && f.list.length === 1) { if (f.parent.type !== 'col') this.removeBlock(f.parent.id); return; }
          this.removeBlock(b.id); return;
        }
        if (prev && (prev.type === 'paragraph' || prev.type === 'heading')) {
          prev.html = (prev.html || '') + PUA + b.html;
          f.list.splice(f.index, 1);
          this.sel = prev.id; this.focusAfter = { id: prev.id, where: 'end' };
          this.commit(); this.render();
        } else if (prev && prev.type === 'list') {
          const last = prev.items[prev.items.length - 1];
          last.html = (last.html || '') + PUA + b.html;
          f.list.splice(f.index, 1);
          this.sel = prev.id; this.focusAfter = { id: prev.id, f: 'items.' + (prev.items.length - 1) + '.html' };
          this.commit(); this.render();
        } else if (prev) { this.select(prev.id); }
      } else if (b.type === 'heading') {
        e.preventDefault();
        this.syncField(field); this.commit();   // la frappe en cours : étape d'annulation à part
        this.replaceBlock(b.id, L.newBlock('paragraph', { html: PUA + b.html }));
      } else if (b.type === 'list') {
        e.preventDefault();
        this.syncField(field); this.commit();   // la frappe en cours : étape d'annulation à part
        const i = +fd.split('.')[1];
        const it = b.items[i];
        if (it.level > 0) { it.level--; this.focusAfter = { id: b.id, f: fd, where: 'start' }; }
        else if (i > 0) {
          const pv = b.items[i - 1];
          pv.html = (pv.html || '') + PUA + it.html;
          b.items.splice(i, 1);
          this.focusAfter = { id: b.id, f: 'items.' + (i - 1) + '.html' };
        } else {
          b.items.shift();
          const p = L.newBlock('paragraph', { html: PUA + it.html });
          f.list.splice(f.index, 0, p);
          if (!b.items.length) f.list.splice(f.index + 1, 1);
          this.sel = p.id; this.focusAfter = { id: p.id };
        }
        this.commit(); this.render();
      }
      return;
    }

    // Tab : menu de symboles (sauf en début d'élément de liste, où Tab décale l'élément)
    if (e.key === 'Tab' && !(b && b.type === 'list' && (e.shiftKey || this.caretAt(field, 'start')))) {
      e.preventDefault();
      if (!e.shiftKey) this.openSymbols(field);
      return;
    }
    if (e.key === 'Tab' && b && b.type === 'list') {
      e.preventDefault();
      this.syncField(field); this.commit();   // la frappe en cours : étape d'annulation à part
      const i = +fd.split('.')[1];
      const it = b.items[i];
      const max = i > 0 ? Math.min(2, (b.items[i - 1].level || 0) + 1) : 0;
      it.level = e.shiftKey ? Math.max(0, (it.level || 0) - 1) : Math.min(max, (it.level || 0) + 1);
      this.lastRange = null;
      const s = window.getSelection();
      if (s.rangeCount) { const r = s.getRangeAt(0); r.insertNode(document.createTextNode(PUA)); this.syncField(field); }
      this.focusAfter = { id: b.id, f: fd };
      this.commit(); this.render();
      return;
    }

    if (e.shiftKey || e.altKey) return;                          // (sélection au clavier : dans le champ)
    // Haut / bas : ligne suivante, même au milieu de la ligne, en gardant la même colonne ;
    // dans un tableau, la case du dessus ou du dessous
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !mod && window.getSelection().isCollapsed) {
      const down = e.key === 'ArrowDown', x = this.edgeLine(field, down);
      if (x !== null) {
        const nx = this.fieldBeside(field, down);
        if (nx) {
          e.preventDefault();
          if (this._goalX === null || this._goalX === undefined) this._goalX = x;
          this.focusField(nx, down ? 'start' : 'end');
          this.caretAtX(nx, this._goalX, down);
        }
        return;
      }
    }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowRight') && this.caretAt(field, 'end') || (e.key === 'ArrowUp' || e.key === 'ArrowLeft') && this.caretAt(field, 'start')) {
      if (field.tagName === 'TD' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) return;
      const all = this.allFields();
      const i = all.indexOf(field);
      const fwd = e.key === 'ArrowDown' || e.key === 'ArrowRight';
      const nx = all[i + (fwd ? 1 : -1)];
      if (nx) { e.preventDefault(); this.focusField(nx, fwd ? 'start' : 'end'); }
    }
  });

  // Ctrl+B : même traitement que le bouton Gras (les formules sélectionnées passent aussi en gras)
  paper.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'b') return;
    const field = e.target.closest && e.target.closest('[data-f]');
    const s = window.getSelection();
    if (!field || field.dataset.f === 'code' || !s.rangeCount || s.getRangeAt(0).collapsed) return;
    e.preventDefault();
    this.lastRange = s.getRangeAt(0).cloneRange();
    this.format('bold');
  }, true);

  paper.addEventListener('paste', e => {
    const field = e.target.closest && e.target.closest('[data-f]');
    const cd = e.clipboardData;
    // Contenu copié depuis LaTeX Home Edition : mise en forme, formules et blocs conservés
    if (field && L.Clip && L.Clip.pasteInField(e, field)) return;
    const img = cd && Array.from(cd.files || []).find(x => /^image\//.test(x.type));
    if (img && field && field.tagName === 'TD') {
      e.preventDefault();
      this.lastRange = window.getSelection().rangeCount ? window.getSelection().getRangeAt(0).cloneRange() : null;
      this.insertInlineImage(img);
      return;
    }
    if (img) {
      e.preventDefault();
      const blk = e.target.closest && e.target.closest('.blk');
      const fig = this.insertBlock(L.newBlock('figure'), { after: blk ? blk.dataset.id : null, noPick: true });
      this.setImage(fig.id, img);
      return;
    }
    // Code sur plusieurs lignes : inséré d'un bloc. Le collage du navigateur crée un élément
    // par ligne, en un temps qui croît comme le carré du nombre de lignes (plus d'une minute,
    // application figée, pour un long programme). L'annulation (Ctrl+Z) est celle de l'application.
    if (field && field.dataset.f === 'code' && cd) {
      const code = (cd.getData('text/plain') || '').replace(/\r\n?/g, '\n');
      const s = window.getSelection();
      if (code.includes('\n') && s.rangeCount && field.contains(s.getRangeAt(0).startContainer)) {
        e.preventDefault();
        const r = s.getRangeAt(0);
        r.deleteContents();
        const tn = document.createTextNode(code);
        r.insertNode(tn);
        r.setStartAfter(tn); r.collapse(true);
        s.removeAllRanges(); s.addRange(r);
        field.normalize();
        field.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' }));
        return;
      }
    }
    if (!field || field.dataset.f === 'code') return;
    e.preventDefault();
    let text = (cd.getData('text/plain') || '').replace(/\r/g, '');
    // Code LaTeX (texte + formules) collé : conversion en paragraphes et équations
    if (L.looksLikeLatexDoc(text) && field.dataset.b !== 'meta' && field.tagName !== 'TD') {
      const blk0 = field.closest('.blk');
      this.syncField(field);
      this.insertLatex(text, { after: blk0 ? blk0.dataset.id : null });
      return;
    }
    const blk = field.closest('.blk');
    const f = blk && L.find(this.doc, blk.dataset.id);
    const paras = text.split(/\n\s*\n/).map(s => s.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
    if (f && f.block.type === 'paragraph' && paras.length > 1) {
      document.execCommand('insertText', false, paras[0]);
      this.syncField(field);
      const nbs = paras.slice(1).map(t => L.newBlock('paragraph', { html: L.escHtml(t) }));
      f.list.splice(f.index + 1, 0, ...nbs);
      this.focusAfter = { id: nbs[nbs.length - 1].id, where: 'end' };
      this.commit(); this.render();
    } else {
      document.execCommand('insertText', false, text.replace(/\s*\n\s*/g, ' '));
    }
  });

  paper.addEventListener('mousedown', e => {
    const blk = e.target.closest('.blk');
    if (blk && !e.target.closest('[data-f]')) {
      if (!blk.dataset.id.startsWith('__')) this.select(blk.dataset.id);
      else this.select(null);
    }
    if (e.target.closest('.imath, .xref, .cite, .fn, .timg, .g-add, .col-add')) e.preventDefault();
  });

  paper.addEventListener('click', e => {
    const t = e.target;
    const chip = t.closest('.imath, .xref, .cite, .fn');
    if (chip && paper.contains(chip)) {
      const field = chip.closest('[data-f]');
      if (chip.classList.contains('imath')) L.MathDock.open({ kind: 'inline', chip });
      else if (chip.classList.contains('xref')) L.dlgXref(id => { chip.dataset.ref = id; this.syncField(field); this.commit(); this.hydrateChips(); });
      else if (chip.classList.contains('cite')) L.dlgCite(id => { chip.dataset.ref = id; this.syncField(field); this.commit(); this.render(); });
      else if (chip.classList.contains('fn')) L.dlgFootnote(L.noteHtml(chip),
        v => { chip.dataset.html = v; chip.dataset.text = L.plain(v); this.syncField(field); this.commit(); this.pagesSoon(); },
        () => { chip.remove(); this.syncField(field); this.commit(); this.render(); });
      return;
    }
    const pna = t.closest('.pnote-anchor');
    if (pna) { const f = L.find(this.doc, pna.closest('.blk').dataset.id); if (f) this.editNote({ pnote: f.block.id }); return; }
    const rtag = t.closest('.rtag');
    if (rtag && paper.contains(rtag)) { this.rightTextDialog(rtag.closest('[data-f]')); return; }
    const timg = t.closest('.timg');
    if (timg && paper.contains(timg)) { this.editInlineImage(timg); return; }
    const cadd = t.closest('.col-add');
    if (cadd) {
      const r = cadd.getBoundingClientRect();
      L.InsertMenu.show(r.left, r.bottom + 4, '', it => this.runItem(it, null, cadd.dataset.col));
      return;
    }
    const add = t.closest('.g-add');
    if (add) {
      const blk = add.closest('.blk');
      const r = add.getBoundingClientRect();
      L.InsertMenu.show(r.right + 6, r.top, '', it => this.runItem(it, blk.dataset.id));
      return;
    }
    // Schéma-bloc, dessin à la souris, schéma de Lewis, circuit : un clic ouvre l'éditeur de son module (s'il est installé)
    const sbf = t.closest('.tikz.is-sb:not(.mod-off) .tikz-fig, .tikz.is-td:not(.mod-off) .tikz-fig, .tikz.is-lw:not(.mod-off) .tikz-fig, .tikz.is-cq:not(.mod-off) .tikz-fig');
    if (sbf && paper.contains(sbf) && !document.body.classList.contains('ro')) { const f = L.find(this.doc, sbf.closest('.blk').dataset.id); if (f) this.editDrawing(f.block); return; }
    const tv = t.closest('.tvwrap');
    if (tv) { const f = L.find(this.doc, tv.closest('.blk').dataset.id); if (f) L.dlgTabvar(f.block); return; }
    const eq = t.closest('.eq');
    if (eq) { const blk = eq.closest('.blk'); L.MathDock.open({ kind: 'block', blockId: blk.dataset.id }); return; }
    const drop = t.closest('.fig-drop');
    if (drop) { this.pickImage(drop.closest('.blk').dataset.id); return; }
    const row = t.closest('.toc-row');
    if (row) { const el = this.blockEl(row.dataset.target); if (el) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    if (t.closest('.meta-blk') && !t.closest('[data-f]') && t.closest('.meta-blk').dataset.id === '__title') L.dlgSettings();
  });

  L.$('#desk').addEventListener('scroll', L.debounce(() => this.updatePageIndicator(), 60));
  L.$('#desk').addEventListener('mousedown', e => {
    if (e.target.id === 'desk' || e.target.id === 'deskInner' || e.target.id === 'paperZoom') { this.select(null); L.InsertMenu.hide(); }
  });
  document.addEventListener('mousedown', e => { if (!e.target.closest('#slashMenu')) L.InsertMenu.hide(); });

  /* ---------- Glisser-déposer ---------- */
  let dragId = null;
  const clearDrop = () => L.$$('.drop-before, .drop-after').forEach(x => x.classList.remove('drop-before', 'drop-after'));
  const dropTarget = e => {
    let blk = e.target.closest && e.target.closest('.blk');
    if (!blk || blk.dataset.id.startsWith('__')) return null;
    const r = blk.getBoundingClientRect();
    return { blk, after: e.clientY > r.top + r.height / 2 };
  };
  paper.addEventListener('dragstart', e => {
    const h = e.target.closest && e.target.closest('.g-drag');
    if (!h) return;
    const blk = h.closest('.blk');
    dragId = blk.dataset.id;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', dragId);
    e.dataTransfer.setDragImage(blk, 20, 12);
    setTimeout(() => blk.classList.add('dragging'), 0);
  });
  paper.addEventListener('dragend', () => { dragId = null; clearDrop(); L.$$('.dragging').forEach(x => x.classList.remove('dragging')); });
  paper.addEventListener('dragover', e => {
    const files = e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
    if (!dragId && !files) return;
    e.preventDefault();
    clearDrop();
    const fd = e.target.closest && e.target.closest('.fig-drop');
    L.$$('.fig-drop.over').forEach(x => x.classList.remove('over'));
    if (files && fd) { fd.classList.add('over'); return; }
    const t = dropTarget(e);
    if (t) t.blk.classList.add(t.after ? 'drop-after' : 'drop-before');
  });
  paper.addEventListener('drop', e => {
    const t = dropTarget(e);
    clearDrop();
    const file = e.dataTransfer.files && e.dataTransfer.files[0];
    if (file && !dragId) {
      e.preventDefault();
      if (/\.(pdf|tex)$/i.test(file.name)) { L.dlgImportPdf(file); return; }
      // Document LaTeX Home Edition déposé : on l'ouvre
      if (/\.(lhe|json)$/i.test(file.name)) {
        if (this.dirty && !confirm('Le document actuel contient des modifications non enregistrées. Ouvrir « ' + file.name + ' » quand même ?')) return;
        file.text().then(t => this.openText(t, file.name, null));
        return;
      }
      // Autre fichier : rien n'est inséré (avant, un cadre d'image vide restait sur la feuille)
      if (!/^image\//.test(file.type)) { L.toast('Ce fichier n\'est pas une image : déposez une image, un PDF ou un document .lhe.', 'err'); return; }
      const fd = e.target.closest('.fig-drop');
      if (fd) { this.setImage(fd.closest('.blk').dataset.id, file); return; }
      const fig = this.insertBlock(L.newBlock('figure'), { after: t ? t.blk.dataset.id : null, noPick: true });
      this.setImage(fig.id, file);
      return;
    }
    if (!dragId || !t) return;
    e.preventDefault();
    const src = L.find(this.doc, dragId), dst = L.find(this.doc, t.blk.dataset.id);
    if (!src || !dst || src.block === dst.block) return;
    let inside = false;
    L.walk([src.block], x => { if (x.id === dst.block.id) inside = true; });
    if (inside || ((src.block.type === 'box' || src.block.type === 'cols') && dst.parent)) return L.toast('Impossible de placer cet élément à l\'intérieur d\'un autre.');
    src.list.splice(src.index, 1);
    const d2 = L.find(this.doc, dst.block.id);
    d2.list.splice(d2.index + (t.after ? 1 : 0), 0, src.block);
    if (src.parent && !src.parent.children.length) src.parent.children.push(L.newBlock('paragraph'));
    this.sel = src.block.id;
    dragId = null;
    this.commit(); this.render();
  });
};

/* Deux colonnes préremplies : deux tableaux, deux images ou deux paragraphes */
L.newCols = function (type, n = 2) {
  const c = L.newBlock('cols');
  while (c.children.length < n) c.children.push(L.newBlock('col'));
  c.children.forEach((col, i) => {
    if (type === 'table') col.children = [L.newBlock('table', {
      head: false, style: 'grille', align: ['l', 'c'], colw: ['fill', 'auto'], headColor: 'bleu', capMode: 'none',
      rows: [['Consigne', 'Check'], ['', ''], ['', ''], ['', '']],
    })];
    else if (type === 'figure') col.children = [L.newBlock('figure', { width: 90 })];
    else col.children = [L.newBlock('paragraph')];
  });
  return c;
};

/* ================= Mise en forme (barre d'outils) ================= */
Object.assign(App, {
  toggleMenu(sel) {
    const m = L.$(sel);
    const was = m.classList.contains('open');
    this.closeMenus();
    if (was) return;
    L.$$('.kb', m).forEach(x => x.classList.remove('kb'));
    this.placeMenu(m, true);
    m.classList.add('open');
    this.placeMenu(m);
  },
  /* La barre d'outils défile horizontalement quand la fenêtre est étroite :
     les menus sont donc positionnés par rapport à l'écran, et ramenés dans la
     fenêtre s'ils débordent — sinon il faudrait faire défiler la barre. */
  placeMenu(m, before) {
    const btn = m.parentElement && m.parentElement.querySelector('button');
    if (!btn) return;
    btn.classList.add('on-menu'); btn.setAttribute('aria-expanded', 'true');
    const r = btn.getBoundingClientRect();
    m.style.position = 'fixed';
    m.style.top = Math.round(r.bottom + 4) + 'px';
    m.style.right = 'auto';
    m.style.maxHeight = Math.max(160, Math.round(window.innerHeight - r.bottom - 16)) + 'px';
    m.style.overflowY = 'auto';
    if (before) return;                                        // (largeur connue une fois ouvert)
    const w = m.offsetWidth;
    // Sous son bouton, aligné à gauche ; s'il déborde de la fenêtre, aligné à droite
    const left = r.left + w <= window.innerWidth - 8 ? r.left : r.right - w;
    m.style.left = Math.max(8, Math.min(Math.round(left), window.innerWidth - w - 8)) + 'px';
  },
  closeMenus() {
    L.$$('.tb .menu.open').forEach(m => {
      m.classList.remove('open');
      const b = m.parentElement.querySelector('button'); if (b) { b.classList.remove('on-menu'); b.setAttribute('aria-expanded', 'false'); }
    });
  },
  /* Clavier dans un menu ouvert : flèches, Entrée, Échap (le curseur reste dans le texte) */
  menuKey(e) {
    const m = L.$('.tb .menu.open');
    if (!m || !['Escape', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'Enter'].includes(e.key) || e.ctrlKey || e.metaKey) return false;
    const its = L.$$('button', m).filter(b => b.offsetParent !== null && !b.disabled);
    let i = its.findIndex(b => b.classList.contains('kb'));
    if (e.key === 'Enter' && i < 0) { this.closeMenus(); return false; }   // rien de choisi : Entrée va au texte
    e.preventDefault(); e.stopPropagation();
    if (e.key === 'Escape') { this.closeMenus(); return true; }
    if (e.key === 'Enter') { its[i].click(); return true; }
    const back = e.key === 'ArrowUp' || e.key === 'ArrowLeft';
    i = e.key === 'Home' ? 0 : e.key === 'End' ? its.length - 1 : i < 0 ? (back ? its.length - 1 : 0) : (i + (back ? -1 : 1) + its.length) % its.length;
    its.forEach((b, k) => b.classList.toggle('kb', k === i));
    if (its[i]) its[i].scrollIntoView({ block: 'nearest' });
    return true;
  },
  /* Bloc(s) où se trouve le curseur */
  caretBlock() {
    const cr = this.currentRichRange();
    const blk = cr && cr.field.closest('.blk');
    return blk && !blk.dataset.id.startsWith('__') ? L.find(this.doc, blk.dataset.id) : (this.sel && !this.sel.startsWith('__') ? L.find(this.doc, this.sel) : null);
  },
  setAlign(a) {
    const f = this.caretBlock();
    if (!f || f.block.type !== 'paragraph') return L.toast('Placez le curseur dans un paragraphe.');
    const cr = this.currentRichRange();
    if (cr) { const s = window.getSelection(); if (s.rangeCount) { const r = s.getRangeAt(0); r.insertNode(document.createTextNode('\uE000')); this.syncField(cr.field); } }
    f.block.align = a;
    this.focusAfter = { id: f.block.id };
    this.commit(); this.render();
  },
  setSize(cls) {
    const cr = this.currentRichRange();
    const sel0 = window.getSelection();
    const vide = !cr || !sel0.rangeCount || (cr.r && cr.r.collapsed && (!sel0.rangeCount || sel0.getRangeAt(0).collapsed));
    // Sans sélection de texte : la taille s'applique à l'objet choisi (équation…)
    if (vide) {
      const f = this.caretBlock();
      if (f && f.block.type === 'equation') return this.setBlockSize(f.block, cls);
    }
    if (!cr) return L.toast('Sélectionnez du texte, ou cliquez sur une équation pour changer sa taille.');
    const s = window.getSelection();
    if (!s.rangeCount || !cr.field.contains(s.anchorNode)) { s.removeAllRanges(); s.addRange(cr.r); }
    const r = App.clampRange(s.getRangeAt(0), cr.field);
    if (r.collapsed) {
      const f = this.caretBlock();
      if (f && f.block.type === 'equation') return this.setBlockSize(f.block, cls);
      return L.toast('Sélectionnez du texte, ou cliquez sur une équation pour changer sa taille.');
    }
    const frag = r.extractContents();
    frag.querySelectorAll(Object.keys(L.TEXT_SIZES).map(k => 'span.' + k).join(',')).forEach(x => x.replaceWith(...x.childNodes));
    let node = frag;
    if (cls) { const sp = document.createElement('span'); sp.className = cls; sp.appendChild(frag); node = sp; }
    r.insertNode(node);
    this.syncField(cr.field);
    this.commit(); this.pagesSoon();
  },
  /* Taille propre à un bloc (équation centrée) */
  setBlockSize(b, cls) {
    if (cls) b.size = cls; else delete b.size;
    this.commit(); this.render();
    L.toast(cls ? 'Taille de l\'équation : ' + L.TEXT_SIZES[cls][0].toLowerCase() + '.' : 'Équation à la taille normale.');
  },
  toList(style) {
    const f = this.caretBlock();
    if (f && f.block.type === 'list') { f.block.style = style; this.commit(); this.render(); return; }
    if (f && f.block.type === 'paragraph') {
      const nb = L.newBlock('list', { style, items: [{ html: f.block.html || '', level: 0 }] });
      this.replaceBlock(f.block.id, nb, 'end');
      return;
    }
    this.insertBlock(L.newBlock('list', { style }));
  },
  /* « Texte à droite » du champ où se trouve le curseur (barème d'une question…) */
  rightTextDialog(field) {
    if (!field) { const cr = this.currentRichRange(); field = cr && cr.field; }
    if (!field || field.dataset.b === 'meta' || field.dataset.f === 'code') return L.toast('Placez le curseur dans le paragraphe ou la question où ajouter le texte à droite.');
    this.syncField(field);
    const b = field.dataset.b, f = field.dataset.f;
    const t = this.target(field);
    const cur = L.getRightText(L.find(this.doc, b) ? this.getPath(t, f) : '');
    const inp = L.h('input', { type: 'text', value: cur, placeholder: 'ex. (/0.5), 2 pts, 5 min…', maxlength: '120' });
    const set = (v, close) => {
      const tt = this.target(fieldOf());
      if (!tt) return close();
      this.setPath(tt, f, L.setRightText(this.getPath(tt, f), v));
      this.commit();
      this.focusAfter = { id: b, f, where: 'end' };
      this.render();
      close();
    };
    const fieldOf = () => L.$('#paper [data-b="' + b + '"][data-f="' + f + '"]') || field;
    const quick = L.h('div', { class: 'btn-row rtag-quick' }, ...['(/0,5)', '(/1)', '(/2)', '(/3)', '(1 pt)', '(2 pts)'].map(q => L.h('button', { class: 'btn small', text: q, onclick: () => { inp.value = q; inp.focus(); } })));
    const dlg = L.modal({
      title: 'Texte à droite',
      body: L.h('div', null,
        L.h('p', { class: 'pp-help', text: 'Un petit texte calé à droite de la ligne, sur la dernière ligne du paragraphe ou de la question : barème, points, durée… (comme \\hfill en LaTeX).' }),
        L.h('div', { class: 'field' }, L.h('label', { text: 'Texte' }), inp), quick),
      foot: [
        cur ? { text: 'Retirer', cls: 'danger', onClick: c => set('', c) } : null,
        { text: 'Annuler', onClick: c => c() },
        { text: 'OK', cls: 'primary', onClick: c => set(inp.value, c) },
      ].filter(Boolean),
    });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); set(inp.value, dlg.close); } });
    setTimeout(() => { inp.focus(); inp.select(); }, 40);
  },
  getPath(obj, path) { let o = obj; for (const k of path.split('.')) { if (o == null) return undefined; o = o[k]; } return o; },
  insertHfill() {
    const cr = this.currentRichRange();
    if (!cr || !cr.field.matches('p')) return L.toast('Placez le curseur dans un paragraphe, là où la suite doit être poussée à droite.');
    const chip = L.h('span', { class: 'hfill', contenteditable: 'false' });
    this.insertChip(chip);
    this.syncField(cr.field);
    const blk = cr.field.closest('.blk');
    this.commit();
    if (blk) this.focusAfter = { id: blk.dataset.id, where: 'end' };
    this.render();
  },
  /* Question (élément de liste) où se trouve le curseur : numéro, déplacement, suppression */
  /* Champ « Texte à droite » du panneau de droite */
  rightTextRow(b, f, row, upd, label) {
    const inp = L.h('input', { type: 'text', value: L.getRightText(this.getPath(b, f)), placeholder: 'ex. (/0,5) — vide = aucun', maxlength: '120' });
    const apply = () => {
      const v = inp.value;
      if (v.trim() === L.getRightText(this.getPath(b, f))) return;
      upd(() => { this.setPath(b, f, L.setRightText(this.getPath(b, f), v)); this.focusAfter = { id: b.id, f, where: 'end' }; });
    };
    inp.addEventListener('change', apply);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); apply(); } });
    return row(label || 'Texte à droite (barème, points…)', inp);
  },
  listItemRow(b, row, btn, upd, sec) {
    const wrap = (title, ...c) => sec ? sec(title, ...c) : row(title, ...c);
    const cr = this.currentRichRange();
    const fd = cr && cr.field.dataset.b === b.id ? cr.field.dataset.f : null;
    const i = fd && /^items\.(\d+)\./.test(fd) ? +fd.split('.')[1] : null;
    const bullets = L.BULLET_STYLES.includes(b.style);
    if (i === null || !b.items[i]) return wrap(bullets ? 'Élément' : 'Question', L.h('div', { class: 'pp-help', text: 'Cliquez dans ' + (bullets ? 'un élément' : 'une question') + ' pour ' + (bullets ? 'le' : 'choisir son numéro, la') + ' déplacer ou ' + (bullets ? 'le' : 'la') + ' supprimer.' }));
    const it = b.items[i];
    const numIn = L.h('input', { type: 'number', value: it.num ?? '', placeholder: 'auto', class: 'num-in' });
    numIn.onchange = () => upd(() => { if (numIn.value === '') delete it.num; else it.num = Math.trunc(+numIn.value); });
    const keep = n => { this.focusAfter = { id: b.id, f: 'items.' + n + '.html', where: 'end' }; };
    const ib = (text, title, on, cls = '') => L.h('button', { class: 'btn ' + cls, text, title, onclick: on });
    return wrap((bullets ? 'Élément ' : 'Question ') + (i + 1) + ' (curseur)',
      L.h('div', { class: 'icon-row' },
        ib('↑', 'Monter', () => { if (i > 0) upd(() => { b.items.splice(i - 1, 0, b.items.splice(i, 1)[0]); keep(i - 1); }); }),
        ib('↓', 'Descendre', () => { if (i < b.items.length - 1) upd(() => { b.items.splice(i + 1, 0, b.items.splice(i, 1)[0]); keep(i + 1); }); }),
        ib('⇤', 'Ramener vers la gauche (Maj+Tab)', () => upd(() => { it.level = Math.max(0, (it.level || 0) - 1); keep(i); })),
        ib('⇥', 'Décaler vers la droite (Tab)', () => upd(() => { it.level = Math.min(2, (it.level || 0) + 1); keep(i); })),
        ib('🗑', 'Supprimer ' + (bullets ? 'cet élément' : 'cette question'), () => {
          if (b.items.length === 1) { this.removeBlock(b.id); return; }
          upd(() => { b.items.splice(i, 1); this.lastRange = null; keep(Math.max(0, i - 1)); });
        }, 'danger')),
      this.rightTextRow(b, 'items.' + i + '.html', row, upd, 'Texte à droite (barème)'),
      !bullets ? row('Numéro', L.h('div', { class: 'inline' }, numIn, L.h('span', { class: 'pp-help', text: 'Vide = automatique ; les suivantes continuent.' }))) : null);
  },
  /* Modifier une note depuis le bas de la feuille */
  editNote(nt) {
    if (nt.fn) {
      const chip = L.$('#paper .fn[data-n="' + nt.fn + '"]');
      if (!chip) return;
      const field = chip.closest('[data-f]');
      L.dlgFootnote(L.noteHtml(chip), v => { chip.dataset.html = v; chip.dataset.text = L.plain(v); this.syncField(field); this.commit(); this.render(); },
        () => { chip.remove(); this.syncField(field); this.commit(); this.render(); });
      return;
    }
    const f = nt.pnote && L.find(this.doc, nt.pnote);
    if (!f) return;
    L.dlgFootnote(L.pnoteHtml(f.block), v => { f.block.html = v; delete f.block.text; this.commit(); this.render(); }, () => this.removeBlock(f.block.id, false), true);
  },
  /* « Garder à cet endroit » : plutôt que de passer à la page suivante, le dessin ou l'image
     est réduit juste assez pour tenir en bas de la page (jusqu'à 40 % de sa taille) */
  keepHereChk(b, chk, upd, what) {
    const f = this.pageInfo && this.pageInfo.fit && this.pageInfo.fit[b.id];
    return L.h('div', null,
      chk('Garder à cet endroit', b.keepHere, v => upd(() => { if (v) b.keepHere = true; else delete b.keepHere; }),
        (what === 'image' ? 'Si l\'image ne tient pas en bas de la page, elle est réduite' : 'Si le dessin ne tient pas en bas de la page, il est réduit') + ' pour y rester au lieu de passer à la page suivante.'),
      b.keepHere && f ? L.h('div', { class: 'pp-help', text: 'Réduit en ce moment pour tenir sur la page.' }) : null);
  },
  capLabelRow(b, row, kind) {
    const i = L.h('input', { type: 'text', value: b.capLabel || '', placeholder: L.capName(this.doc.meta, kind).text + ' (par défaut)' });
    i.oninput = () => { b.capLabel = i.value; this.commitSoon(); this.renderSoon(); };
    return row('Nom devant le numéro', i, L.h('div', { class: 'pp-help', text: 'Pour cet objet seulement (ex. « Graphique », « Schéma », « Photo »).' }));
  },
});
