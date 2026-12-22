/* Rechercher / remplacer (Ctrl+F, Ctrl+H) dans tout le texte du document */
L.FindBar = (function () {
  let bar, qIn, rIn, info, caseChk, pos = { f: -1, o: -1 };
  let cur = null;                                  // occurrence affichée : { node, offset, len }
  const HL = typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight === 'function';
  const SKIP = '.imath, .xref, .cite, .fn, .timg, .hfill, .rtag, .code-hl, .katex, .pg-float, .num, .li-mark, .env-head-inline, .cap-lab';

  function textNodes(field) {
    const out = [];
    const tw = document.createTreeWalker(field, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
    while (tw.nextNode()) out.push(tw.currentNode);
    return out;
  }
  // Apostrophes et espaces insécables : « l'ami » trouve aussi « l’ami » (même longueur de texte)
  const norm = s => { s = String(s).replace(/[’‘]/g, '\'').replace(/[\u00a0\u202f]/g, ' '); return caseChk.checked ? s : Array.from(s, c => { const l = c.toLowerCase(); return l.length === c.length ? l : c; }).join(''); };
  const fields = () => L.$$('#paper [data-f]');

  /* Occurrences dans un champ : [{ node, offset }] (dans un même nœud texte) */
  function hits(field, q) {
    const res = [];
    textNodes(field).forEach(n => {
      const t = norm(n.nodeValue);
      let i = t.indexOf(q);
      while (i >= 0) { res.push({ node: n, offset: i }); i = t.indexOf(q, i + q.length); }
    });
    return res;
  }

  /* Toutes les occurrences surlignées, celle qui est affichée plus vivement (le curseur, lui,
     reste dans la barre de recherche : sans cela on ne voyait pas ce qui était trouvé) */
  function paint() {
    if (!HL) return;
    const q = bar && !bar.hidden ? norm(qIn.value) : '';
    if (!q) { CSS.highlights.delete('lhe-find'); CSS.highlights.delete('lhe-find-cur'); return; }
    const all = [];
    fields().forEach(f => hits(f, q).forEach(h => { const r = new Range(); r.setStart(h.node, h.offset); r.setEnd(h.node, h.offset + q.length); all.push(r); }));
    CSS.highlights.set('lhe-find', new Highlight(...all.slice(0, 3000)));
    const r = curRange();
    if (r) { const h = new Highlight(r); h.priority = 1; CSS.highlights.set('lhe-find-cur', h); } else CSS.highlights.delete('lhe-find-cur');
  }
  // L'occurrence affichée est-elle toujours là ?
  function curRange() {
    const q = norm(qIn.value);
    if (!cur || !q || !cur.node.isConnected || norm(cur.node.nodeValue.substr(cur.offset, q.length)) !== q) return null;
    const r = new Range(); r.setStart(cur.node, cur.offset); r.setEnd(cur.node, cur.offset + q.length);
    return r;
  }

  function count() {
    const q = norm(qIn.value);
    cur = null; paint();
    if (!q) { info.textContent = ''; return 0; }
    const n = fields().reduce((a, f) => a + hits(f, q).length, 0);
    info.textContent = n ? n + ' résultat' + (n > 1 ? 's' : '') : 'Aucun résultat';
    return n;
  }

  function next(back) {
    const q = norm(qIn.value);
    if (!q) return;
    const F = fields();
    const all = [];
    F.forEach((f, fi) => hits(f, q).forEach((h, k) => all.push({ fi, k, f, ...h })));
    if (!all.length) { info.textContent = 'Aucun résultat'; return; }
    let idx = all.findIndex(h => h.fi > pos.f || (h.fi === pos.f && h.k > pos.o));
    if (back) { idx = -1; for (let j = all.length - 1; j >= 0; j--) { const h = all[j]; if (h.fi < pos.f || (h.fi === pos.f && h.k < pos.o)) { idx = j; break; } } if (idx < 0) idx = all.length - 1; }
    else if (idx < 0) idx = 0;
    const h = all[idx];
    pos = { f: h.fi, o: h.k };
    cur = { node: h.node, offset: h.offset };
    const r = curRange();
    const rc = r.getBoundingClientRect(), d = L.$('#desk').getBoundingClientRect();
    if (rc.top < d.top + 60 || rc.bottom > d.bottom - 60) L.$('#desk').scrollBy({ top: rc.top - d.top - d.height / 3 });
    info.textContent = (idx + 1) + ' / ' + all.length;
    paint();
  }

  function replaceOne() {
    if (!norm(qIn.value)) return;
    // Le remplacement se fait sur l'occurrence affichée (la sélection du texte est perdue dès
    // que l'on clique dans la barre : « Remplacer » ne remplaçait jamais rien)
    const r = curRange(), field = r && cur.node.parentElement && cur.node.parentElement.closest('[data-f]');
    if (field && field.isContentEditable) {
      App.commit();                                              // une étape d'annulation à part
      cur.node.replaceData(cur.offset, r.toString().length, rIn.value);
      // On reprend juste après le texte inséré (« a » remplacé par « aa » ne tourne pas en rond)
      const F = fields(), q = norm(qIn.value), end = cur.offset + rIn.value.length, node = cur.node;
      const hs = hits(field, q);
      let k = hs.findIndex(h => h.node === node ? h.offset >= end : !!(node.compareDocumentPosition(h.node) & Node.DOCUMENT_POSITION_FOLLOWING));
      if (k < 0) k = hs.length;
      pos = { f: F.indexOf(field), o: k - 1 };
      App.syncField(field); App.commit(); App.pagesSoon();
      if (App.updateWordCount) App.updateWordCount();
    }
    next();
  }

  function replaceAll() {
    const q = norm(qIn.value);
    if (!q) return;
    let n = 0;
    App.commit();
    fields().filter(f => f.isContentEditable).forEach(f => {
      let changed = false;
      textNodes(f).forEach(node => {
        const t = node.nodeValue, lt = norm(t);
        let out = '', i = 0, j;
        while ((j = lt.indexOf(q, i)) >= 0) { out += t.slice(i, j) + rIn.value; i = j + q.length; n++; changed = true; }
        if (i) node.nodeValue = out + t.slice(i);
      });
      if (changed) App.syncField(f);
    });
    if (n) { App.commit(); App.render(); }
    cur = null; paint();
    info.textContent = n ? n + ' remplacement' + (n > 1 ? 's' : '') : 'Aucun résultat';
  }

  function build() {
    qIn = L.h('input', { type: 'text', placeholder: 'Rechercher…' });
    rIn = L.h('input', { type: 'text', placeholder: 'Remplacer par…' });
    info = L.h('span', { class: 'fb-info' });
    caseChk = L.h('input', { type: 'checkbox', title: 'Respecter les majuscules' });
    const b = (t, fn, title) => L.h('button', { text: t, title: title || '', onclick: fn });
    bar = L.h('div', { id: 'findBar', hidden: true },
      L.h('div', { class: 'fb-row' }, qIn, b('↑', () => next(true), 'Précédent (Maj+Entrée)'), b('↓', () => next(), 'Suivant (Entrée)'), info,
        L.h('label', { class: 'fb-case', title: 'Respecter les majuscules' }, caseChk, 'Aa'), b('×', close, 'Fermer (Échap)')),
      L.h('div', { class: 'fb-row fb-rep' }, rIn, b('Remplacer', replaceOne), b('Tout remplacer', replaceAll)));
    L.$('#desk').appendChild(bar);
    qIn.addEventListener('input', () => { pos = { f: -1, o: -1 }; count(); });
    qIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); next(e.shiftKey); } if (e.key === 'Escape') close(); });
    rIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); replaceOne(); } if (e.key === 'Escape') close(); });
    caseChk.onchange = count;
  }

  function open(withReplace) {
    if (!bar) build();
    bar.hidden = false;
    bar.classList.toggle('with-rep', !!withReplace || bar.classList.contains('with-rep'));
    const s = window.getSelection().toString();
    if (s && s.length < 80 && !s.includes('\n')) qIn.value = s;
    qIn.focus(); qIn.select();
    count();
  }
  function close() {
    if (!bar || bar.hidden) return;
    const r = curRange();
    bar.hidden = true;
    paint();
    // Le curseur revient dans le texte, sur ce qui a été trouvé (sinon la frappe était perdue)
    const field = r && cur.node.parentElement.closest('[data-f]');
    if (field && field.isContentEditable) { field.focus({ preventScroll: true }); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); }
    else {
      // rien de trouvé ou affiché : le curseur reprend la place qu'il avait avant la recherche
      const b = App.lastRange, n = b && b.startContainer, f = n && n.isConnected && (n.nodeType === 1 ? n : n.parentElement).closest('#paper [data-f]');
      if (f && f.isContentEditable) { f.focus({ preventScroll: true }); const s = window.getSelection(); s.removeAllRanges(); s.addRange(b); }
      else if (bar.contains(document.activeElement)) document.activeElement.blur();
    }
    cur = null;
  }
  return { open, close };
})();
