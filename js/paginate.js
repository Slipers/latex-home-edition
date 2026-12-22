/* Mise en pages A4 : découpe le document comme LaTeX (paragraphes coupés
   entre deux lignes, titres gardés avec la suite, notes en bas de page). */

L.pageClasses = function (m) {
  return 'fs-' + (m.fontSize || 11) + ' margins-' + (m.margins || 'normales') + (m.spacing === 1.5 ? ' spacing-15' : '') + (m.fontFamily === 'sans' ? ' ff-sans' : '') +
    (m.secStyle === 'cours' ? ' secs-cours' : '') + (m.boxTheme === 'cours' ? ' boxes-cours' : '');
};

L.loadFonts = function () {
  if (!document.fonts || !document.fonts.load) return Promise.resolve();
  const f = ['400 12pt "CMU Serif"', 'italic 400 12pt "CMU Serif"', '700 12pt "CMU Serif"', 'italic 700 12pt "CMU Serif"',
    '400 12pt "CMU Sans"', 'italic 400 12pt "CMU Sans"', '700 12pt "CMU Sans"', 'italic 700 12pt "CMU Sans"',
    '400 12pt "CMU Typewriter"', '400 12pt KaTeX_Main', 'italic 400 12pt KaTeX_Math', '400 12pt KaTeX_Size1', '400 12pt KaTeX_Size2', '400 12pt KaTeX_AMS'];
  return Promise.all(f.map(x => document.fonts.load(x).catch(() => null))).then(() => document.fonts.ready);
};

/* Rend la main au navigateur (frappe, défilement, affichage) puis reprend */
L.breathe = () => new Promise(r => {
  if (window.scheduler && scheduler.postTask) { scheduler.postTask(r); return; }
  const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0);
});

/* opts (pendant l'écriture) : { slice: ms, cancel: () => bool } — le travail est fait par petites
   tranches de quelques millisecondes, sans bloquer la frappe, et abandonné (renvoie 0) dès que
   cancel() répond oui. Sans opts (aperçu, impression) : d'une traite. */
L.paginate = async function (doc, host, opts) {
  await L.loadFonts();
  host.innerHTML = '';
  const m = doc.meta;
  let t0 = performance.now();
  const late = () => opts && opts.slice && performance.now() - t0 > opts.slice;
  // true : il faut abandonner
  const pause = async () => { await L.breathe(); t0 = performance.now(); return !!(opts.cancel && opts.cancel()); };
  const { flow, ctx, blocks } = L.renderStart(doc, 'view');
  for (const b of blocks) {
    flow.appendChild(L.renderBlock(b, ctx));
    if (late() && await pause()) return 0;
  }
  const items = Array.from(flow.children);
  const pages = [];
  let page, content, foot, avail, lh;

  const newPage = (cls = '') => {
    page = L.h('div', { class: 'page ' + L.pageClasses(m) + (cls ? ' ' + cls : '') });
    const body = L.h('div', { class: 'page-body' });
    content = L.h('div', { class: 'page-content' });
    foot = L.h('div', { class: 'page-foot' });
    body.append(content, foot);
    page.append(body);
    host.appendChild(page);
    pages.push(page);
    avail = body.clientHeight;
    lh = parseFloat(getComputedStyle(content).lineHeight) || 18;
  };

  const fnStyle = m.fnStyle || 'sup';
  const addNotes = el => {
    const added = [];
    const list = el.matches && el.matches('.pnote-src') ? [el] : Array.from(el.querySelectorAll('.fn:not(.fn-box), .pnote-src'));   // notes d'encadré : restent dans l'encadré
    list.forEach(f => {
      if (!foot.firstChild) { const r = L.h('div', { class: 'fn-rule' }); foot.appendChild(r); added.push(r); }
      const pn = f.classList.contains('pnote-src');
      const mark = pn ? null : fnStyle === 'crochets' ? L.h('span', { class: 'fn-lab', text: f.dataset.mark || '[' + f.dataset.n + ']' }) : L.h('sup', { text: f.dataset.mark || f.dataset.n });
      const p = L.h('p', { class: 'fn' + (pn ? ' pn' : ''), 'data-fn': pn ? null : f.dataset.n, 'data-pnote': pn ? (f.dataset.id || '') : null }, mark, mark ? ' ' : '');
      const body = L.h('span', { html: L.noteHtml(f) });
      body.querySelectorAll('.fn').forEach(x => x.remove());
      L.hydrate(body, { mode: 'view', nums: ctx.nums, bib: ctx.bib, fn: 0, doc, meta: m });
      L.typo(body, m.lang);
      p.appendChild(body);
      foot.appendChild(p); added.push(p);
    });
    return added;
  };
  const used = () => content.offsetHeight + (foot.childNodes.length ? foot.offsetHeight : 0);
  const fits = (el, extra = 0) => {
    content.appendChild(el);
    const notes = addNotes(el);
    const ok = used() + extra <= avail + 0.5;
    el.remove(); notes.forEach(n => n.remove());
    return ok;
  };
  const place = el => { content.appendChild(el); addNotes(el); };
  // Pose l'élément s'il tient (une seule mesure : l'essayer, le retirer puis le reposer
  // faisait recalculer deux fois chaque élément)
  const placeIfFits = (el, extra) => {
    content.appendChild(el);
    const notes = addNotes(el);
    if (used() + extra <= avail + 0.5) return true;
    el.remove(); notes.forEach(n => n.remove());
    return false;
  };
  const empty = () => !content.childNodes.length;

  /* --- Découpe d'un paragraphe à une frontière de ligne --- */
  const splitPara = (p, test) => {
    content.appendChild(p);
    const starts = [];
    const pr = p.getBoundingClientRect();
    let prevTop = null;
    const see = (top, pos) => {
      if (prevTop === null) { prevTop = top; return; }
      if (top > prevTop + 3) starts.push(pos);
      prevTop = Math.max(prevTop, top);
    };
    const atomic = n => n.nodeType === 1 && n.matches('.katex, .imath, .fn, .xref, .cite, .env-head-inline, .qed, .rtag, sub, sup');
    const visit = node => {
      for (const n of Array.from(node.childNodes)) {
        if (n.nodeType === 1 && atomic(n)) {
          // (formule coupée sur deux lignes : on retient sa première ligne)
          const r = n.getClientRects()[0] || n.getBoundingClientRect();
          if (r.height) see(r.top + r.height / 2 - lh / 2, { before: n });
          continue;
        }
        if (n.nodeType === 1) { visit(n); continue; }
        if (n.nodeType !== 3) continue;
        const s = n.nodeValue;
        for (let i = 0; i < s.length; i++) {
          if (i > 0 && !/\s/.test(s[i - 1])) continue;
          if (/\s/.test(s[i])) continue;
          const rg = document.createRange();
          rg.setStart(n, i); rg.setEnd(n, i + 1);
          const rc = rg.getClientRects()[0];
          if (!rc) continue;
          see(rc.top + rc.height / 2 - lh / 2, { node: n, offset: i });
        }
      }
    };
    visit(p);
    p.remove();
    if (!starts.length) return null;
    const part = (from, to) => {
      const r = document.createRange();
      if (from) { from.before ? r.setStartBefore(from.before) : r.setStart(from.node, from.offset); } else r.setStart(p, 0);
      if (to) { to.before ? r.setEndBefore(to.before) : r.setEnd(to.node, to.offset); } else r.setEnd(p, p.childNodes.length);
      const q = p.cloneNode(false);
      q.appendChild(r.cloneContents());
      return q;
    };
    const minFirst = starts.length >= 3 ? 1 : 0;   // au moins 2 lignes en bas de page si possible
    let lo = minFirst, hi = starts.length - 1, best = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (test(part(null, starts[mid]))) { best = mid; lo = mid + 1; } else hi = mid - 1;
    }
    if (best < 0) return null;
    const a = part(null, starts[best]), b = part(starts[best], null);
    a.classList.add('split-before');
    b.classList.add('split-cont');
    b.querySelectorAll('.env-head-inline').forEach(x => x.remove());
    return [a, b];
  };

  /* --- Découpe d'un conteneur (liste, encadré, sommaire…) entre ses enfants --- */
  const splitKids = (el, hostSel, test, dropInB, dropInA) => {
    const hostOf = root => hostSel ? root.querySelector(hostSel) : root;
    const kids = Array.from(hostOf(el).children);
    if (kids.length < 1) return null;
    const build = (n, partial) => {
      const a = el.cloneNode(true), ha = hostOf(a);
      Array.from(ha.children).slice(n).forEach(k => k.remove());
      if (partial) ha.appendChild(partial);
      return a;
    };
    let n = 0;
    while (n < kids.length && test(build(n + 1))) n++;
    if (n >= kids.length) return null;
    let partA = null, partB = null;
    // (sur une copie : la découpe d'un paragraphe le déplace pour le mesurer, ce qui viderait l'encadré)
    const sub = split(kids[n].cloneNode(true), x => test(build(n, x)));
    if (sub) { [partA, partB] = sub; }
    if (n === 0 && !partA) return null;
    const a = build(n, partA);
    if (dropInA) a.querySelectorAll(dropInA).forEach(x => x.remove());
    const b = el.cloneNode(true), hb = hostOf(b);
    Array.from(hb.children).slice(0, n + 1).forEach(k => k.remove());
    if (partB) hb.insertBefore(partB, hb.firstChild);
    else hb.insertBefore(kids[n].cloneNode(true), hb.firstChild);
    if (dropInB) b.querySelectorAll(dropInB).forEach(x => x.remove());
    b.classList.add('split-cont');
    a.classList.add('split-first');
    return [a, b];
  };

  /* --- Découpe d'un code entre deux lignes. Un code collé peut faire des milliers de
     lignes : nombre de lignes qui tiennent cherché par bonds puis par dichotomie, et
     chaque morceau ne copie que ses lignes (essayer ligne après ligne en recopiant tout
     le code figeait l'application : temps proportionnel au carré du nombre de lignes) --- */
  let codeFit = 40;
  const splitCode = (el, test) => {
    const pre = el.querySelector('pre');
    const byLine = pre.classList.contains('code-lines');
    const lines = byLine ? Array.from(pre.children) : pre.textContent.split('\n');
    const N = lines.length;
    if (N < 2) return null;
    const mk = (s, e) => {
      const c = el.cloneNode(false), p = pre.cloneNode(false);
      if (byLine) for (let i = s; i < e; i++) p.appendChild(lines[i].cloneNode(true));
      else p.textContent = lines.slice(s, e).join('\n');
      Array.from(el.children).forEach(k => c.appendChild(k === pre ? p : k.cloneNode(true)));
      return c;
    };
    // Premier essai : autant de lignes qu'à la page précédente (en général, 2 essais suffisent)
    let ok = 0, fail = N;
    const k0 = Math.min(Math.max(1, codeFit), N - 1);
    if (test(mk(0, k0))) {
      ok = k0;
      for (let step = 1; ok < N - 1; step *= 2) { const j = Math.min(ok + step, N - 1); if (test(mk(0, j))) ok = j; else { fail = j; break; } }
    } else fail = k0;
    let lo = ok + 1, hi = fail - 1;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (test(mk(0, mid))) { ok = mid; lo = mid + 1; } else hi = mid - 1; }
    if (!ok) return null;
    codeFit = ok;
    // La suite réutilise l'élément lui-même (jamais affiché tel quel) : seules les lignes
    // de la page sont copiées
    const a = mk(0, ok);
    if (byLine) for (let i = 0; i < ok; i++) lines[i].remove();
    else pre.textContent = lines.slice(ok).join('\n');
    a.classList.add('split-first'); el.classList.add('split-cont');
    return [a, el];
  };

  /* --- Dessin ou image « gardé à cet endroit » : réduit (jusqu'à 40 %) pour tenir dans la place restante --- */
  const fit = {};
  const shrinkToFit = el => {
    const d = el.querySelector('.tikz-svg, .fig > img');
    if (!d) return false;
    content.appendChild(el);
    const over = used() - avail;
    const r = d.getBoundingClientRect();
    const f = (r.height - over - 2) / r.height;
    let ok = false;
    if (r.height > 0 && f >= 0.4) {
      d.style.width = (r.width * f).toFixed(1) + 'px';
      d.style.height = 'auto';
      ok = used() <= avail + 0.5;
      if (ok) fit[el.dataset.id] = +(r.width * f).toFixed(1);
      else { d.style.width = ''; d.style.height = ''; }
    }
    el.remove();
    return ok;
  };

  // (propre à cet appel : une impression peut commencer pendant la mise en page de l'éditeur)
  const split = (el, test) => {
    if (el.matches('p.para')) return splitPara(el, test);
    if (el.matches('.lst')) return splitKids(el, null, test);
    if (el.matches('.env.cours:not(.cg-exo), .env.st-cadre')) return null;   // encadrés « cours » : jamais coupés (comme tcolorbox)
    if (el.matches('.env')) return splitKids(el, '.env-body', test, '.abs-head, .exo-head', ':scope > .box-notes');
    if (el.matches('.doc-toc, .biblio')) return splitKids(el, null, test);
    if (el.matches('.code')) return splitCode(el, test);
    return null;
  };

  newPage();
  const queue = items.slice();
  while (queue.length) {
    if (late() && await pause()) return 0;
    let el = queue.shift();
    const role = el.dataset.role;
    if (role === 'titlepage') {
      if (!empty()) newPage();
      page.classList.add('titlepage');
      content.style.height = '100%';
      place(el);
      newPage();
      page._forced = true;
      continue;
    }
    if (role === 'pagebreak') { if (!empty()) { newPage(); page._forced = true; } continue; }
    const isHead = el.matches('.sec');
    // Un titre garde de la place pour la suite… sauf s'il est suivi d'un saut de page
    const lastOnPage = !queue.length || queue[0].dataset.role === 'pagebreak';
    // Long code : ses lignes (au moins une demi-ligne de texte chacune) dépassent à coup sûr
    // la page, inutile de mesurer le tout (des milliers de lignes, à chaque page)
    const lns = el.matches('.code') && el.querySelector('pre.code-lines');
    const tooLong = !!lns && lns.childElementCount * lh / 2 > avail;
    if (!tooLong && placeIfFits(el, isHead && !lastOnPage ? 2.2 * lh : 0)) continue;
    if (el.dataset.keep === '1' && !empty() && shrinkToFit(el)) { place(el); continue; }
    if (!isHead) {
      const sp = split(el, x => fits(x));
      if (sp) {
        // Position de la coupure dans l'élément d'origine (cumulée quand il s'étend sur plus
        // de deux pages), et pour du code, numéro de la ligne où reprend la page suivante
        const off = el._splitOffset || 0, ln = el._splitLine || 0;
        if (off) sp[0]._splitOffset = off;
        if (ln) sp[0]._splitLine = ln;
        place(sp[0]);
        sp[1]._splitOffset = off + sp[0].offsetHeight;
        if (el.matches('.code')) { const pre = sp[0].querySelector('pre'); sp[1]._splitLine = ln + (pre.querySelectorAll('.ln').length || pre.textContent.split('\n').length); }
        newPage(); queue.unshift(sp[1]); continue;
      }
    }
    if (empty()) { place(el); newPage(); continue; }   // élément plus grand qu'une page
    // Un titre ne reste pas seul en bas de page : il passe à la page suivante avec ce qui le suit
    const keep = [];
    while (content.children.length > keep.length + 1) {
      const last = content.children[content.children.length - 1 - keep.length];
      if (!last.matches('.sec') || last.querySelector('.fn, .pnote-src')) break;
      keep.unshift(last);
    }
    keep.forEach(k => k.remove());
    newPage();
    queue.unshift(...keep, el);
  }
  if (empty() && pages.length > 1) { page.remove(); pages.pop(); }
  // Dernières pages sans rien de visible (lignes vides laissées en fin de document) : retirées,
  // sinon le PDF avait une page blanche en plus et le total des pages était faux (« 7/8 »)
  const blankPage = pg => !pg.classList.contains('titlepage') && Array.from(pg.querySelectorAll('.page-content > *')).every(x =>
    !x.textContent.replace(/[​ ]/g, '').trim() && !x.matches('.hrule, .tikz, .fig, .tbl, .eq') && !x.querySelector('img, svg, .katex, table, .hrule'));
  while (pages.length > 1 && blankPage(pages[pages.length - 1])) pages.pop().remove();

  // Débuts de page (pour afficher les changements de page pendant l'édition)
  const breaks = [];
  pages.forEach((pg, i) => {
    if (!i) return;
    const first = pg.querySelector('.page-content > *');
    // forced : saut imposé (saut de page, page de garde), que l'éditeur respecte toujours
    if (first) breaks.push({ page: i + 1, id: first.dataset.id || null, offset: first._splitOffset || 0, line: first._splitLine || 0, forced: !!pg._forced });
  });
  // Notes de chaque page (affichées en bas des feuilles dans l'éditeur)
  const notes = pages.map(pg => Array.from(pg.querySelectorAll('.page-foot .fn')).map(p => ({ html: p.innerHTML, fn: p.dataset.fn || null, pnote: p.dataset.pnote || null })));
  const info = { count: pages.length, breaks, notes, fit };

  // Numéros de page, en-têtes et pieds (la page de garde n'en a pas, comme titlepage)
  L.fixMeta(m);
  const start = L.pageStart(m);
  const numbered = pages.filter(pg => !pg.classList.contains('titlepage')).length;
  const total = start + numbered - 1;
  let num = start - 1, first = true;
  const pageOf = {};
  pages.forEach(pg => {
    if (pg.classList.contains('titlepage')) return;
    num++;
    const skip = first && m.hfFirst === false && m.titleStyle !== 'pagegarde';
    const noHead = first && m.hfFirst === 'foot';   // première page : pied de page seulement
    first = false;
    if (!skip) L.renderHF(m, num, total).forEach(x => { if (!(noHead && x.classList.contains('page-head'))) pg.appendChild(x); });
    pg.querySelectorAll('[data-id]').forEach(x => { if (pageOf[x.dataset.id] === undefined) pageOf[x.dataset.id] = num; });
  });
  let k = start - 1;
  info.pageNums = pages.map(pg => pg.classList.contains('titlepage') ? null : ++k);
  info.total = total;
  info.pageOf = pageOf;
  L.lastPagination = info;
  if (opts) opts.info = info;
  host.querySelectorAll('.toc-row').forEach(r => {
    const s = r.querySelector('.toc-page');
    if (s) s.textContent = pageOf[r.dataset.target] ?? '';
  });
  return pages.length;
};

/* En-tête et pied de page d'une page (texte gauche / centre / droite + numéro) */
L.renderHF = function (m, n, total) {
  const fmt = m.numFormat || 'arabic';
  const pos = m.numPos || 'foot-c';
  const tok = s => String(s || '').replace(/{titre}/g, L.plain(m.title)).replace(/{auteur}/g, L.plain(m.author)).replace(/{date}/g, L.plain(m.date));
  const out = [];
  for (const where of ['head', 'foot']) {
    const obj = where === 'head' ? m.header : m.footer;
    // En-tête « recto-verso » : gauche et droite échangées sur les pages paires
    const mir = where === 'head' && m.headMirror && n % 2 === 0;
    const cells = ['l', 'c', 'r'].map(k0 => {
      const k = mir ? { l: 'r', c: 'c', r: 'l' }[k0] : k0;
      let t = tok(obj && obj[k]);
      if (fmt !== 'none' && pos === where + '-' + k) return { t, num: L.pageNumText(fmt, n, total, m.lang) };
      return { t };
    });
    if (!cells.some(c => c.t || c.num) && !(where === 'head' ? m.headRule : m.footRule)) continue;
    const box = L.h('div', { class: (where === 'head' ? 'page-head' : 'page-hfoot') + ((where === 'head' ? m.headRule : m.footRule) ? ' ruled' : '') },
      ...cells.map((c, i) => L.h('span', { class: 'hf-' + 'lcr'[i] }, c.t || '', c.t && c.num ? ' – ' : '',
        c.num ? L.h('span', { class: 'pn pn-' + (m.numStyle || 'normal'), text: c.num }) : null)));
    L.typo(box, m.lang);
    out.push(box);
  }
  return out;
};
