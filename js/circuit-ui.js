/* Éditeur de circuits électriques : on choisit un composant à gauche, on le trace d'un point
   à l'autre de la grille, on tire les fils depuis les bornes. Le dessin affiché est celui du
   document (même moteur TikZ) ; une couche transparente par-dessus reçoit la souris.
   Modèle, symboles et code TikZ : js/circuit.js — styles : css/circuit.css (+ schemabloc : .sbe-*) */
(function () {
  const CQ = L.CQ, CM = 37.7952756, NS = 'http://www.w3.org/2000/svg';
  const WORLD = [4400, 2800], ORG = [1600, 1200];   // plan de travail (px) et position de l'origine
  const S = (tag, attrs) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) e.setAttribute(k, attrs[k]);
    return e;
  };
  const fr = v => String(Math.round(v * 10) / 10).replace('.', ',');
  const copy = o => JSON.parse(JSON.stringify(o));
  // Symboles proposés sous un champ « Formule » : [affiché, LaTeX, titre]
  const PH = '\\placeholder{}';
  const QUICK = [['=', '=', 'Égal'], ['x₁', '_{' + PH + '}', 'Indice'], ['Ω', '\\,\\Omega', 'Ohm'], ['kΩ', '\\,\\mathrm{k}\\Omega', 'Kilo-ohm'], ['V', '\\,\\mathrm{V}', 'Volt'], ['A', '\\,\\mathrm{A}', 'Ampère'], ['mA', '\\,\\mathrm{mA}', 'Milliampère'],
    ['µF', '\\,\\mu\\mathrm{F}', 'Microfarad'], ['nF', '\\,\\mathrm{nF}', 'Nanofarad'], ['mH', '\\,\\mathrm{mH}', 'Millihenry'], ['ω', '\\omega', 'Oméga']];
  // Icône d'un composant : son propre symbole, dessiné en petit
  const ICONS = {};
  function iconOf(t) {
    if (!ICONS[t]) {
      const T = CQ.TYPES[t];
      let e;
      if (T.k === 'bi') e = CQ.bi(t, 0, 0, t === 'fil' || t === 'ten' ? 1.5 : Math.max(1.2, 2 * (T.h || T.r || 0.4) + 0.5), 0);
      else e = CQ.pt(t, 0, 0, t === 'noeud' ? { lab: { latex: 'A', mode: 'm' }, dir: 'e' } : t === 'voie' ? { dir: 'e' } : t === 'txt' ? { lab: { latex: 'Texte', mode: 't' } } : t === 'boite' ? { w: 1.5, h: 0.8 } : null);
      e.id = 'x';
      try {
        const r = L.TikZ.render(CQ.toTikz({ els: [e], opts: { font: 'normal', lw: 'epais' } }, 10.95), { fontSize: 11 });
        ICONS[t] = r.svg || S('svg', {});
      } catch (x) { ICONS[t] = S('svg', {}); }
    }
    const s = ICONS[t].cloneNode(true);
    s.setAttribute('aria-hidden', 'true');
    return s;
  }

  /* Ouvre l'éditeur : block = circuit à modifier, ou null pour en créer un (onDone reçoit le bloc) */
  L.dlgCircuit = function (block, onDone) {
    const doc = App.doc, meta = doc.meta, fontPt = CQ.fontPtOf(meta);
    CQ.clearSizes();
    let cq = CQ.repair(copy((block && block.cq) || { els: [], opts: {} }));
    let sel = new Set(), zoom = 1, drag = null, hover = null, editKey = null, clip = null, lastBox = null;
    let tool = null, pend = null, mpos = null;       // composant à poser, début d'un fil en attente, dernière position
    let dirty = false, saved = false, lastClick = null, raf = 0, focusField = null;
    const undo = [], redo = [];

    const wx = x => ORG[0] + x * CM, wy = y => ORG[1] - y * CM;
    const el = id => cq.els.find(e => e.id === id);
    const cx = () => CQ.ctxOf(cq, fontPt, 1);
    const selEls = () => cq.els.filter(e => sel.has(e.id));

    /* ---------- Structure de la fenêtre ---------- */
    const stage = L.h('div', { class: 'sbe-stage', tabindex: '-1' });
    const sizer = L.h('div', { class: 'sbe-sizer' });
    const world = L.h('div', { class: 'sbe-world', style: { width: WORLD[0] + 'px', height: WORLD[1] + 'px' } });
    const half = CM / 2;
    world.style.backgroundSize = half + 'px ' + half + 'px';
    world.style.backgroundPosition = (ORG[0] % half - half / 2) + 'px ' + (ORG[1] % half - half / 2) + 'px';
    const drawL = L.h('div', { class: 'sbe-draw paper ' + L.pageClasses(meta) });
    const over = S('svg', { class: 'sbe-over', width: WORLD[0], height: WORLD[1] });
    world.append(drawL, over);
    sizer.appendChild(world);
    const tplBox = L.h('div', { class: 'sbe-tpl', hidden: true });
    const stageWrap = L.h('div', { class: 'sbe-stagewrap' }, stage, tplBox);
    stage.appendChild(sizer);
    const side = L.h('div', { class: 'sbe-side' });
    const pal = L.h('div', { class: 'sbe-pal cqe-pal' });
    const bar = L.h('div', { class: 'sbe-bar' });
    const hint = L.h('span', { class: 'sbe-hint' }), info = L.h('span', { class: 'sbe-info' });
    const root = L.h('div', { class: 'sbe cqe' }, bar, L.h('div', { class: 'sbe-main' }, pal, stageWrap, side), L.h('div', { class: 'sbe-status' }, hint, info));

    /* ---------- Historique ---------- */
    const push = () => { undo.push(JSON.stringify(cq)); if (undo.length > 120) undo.shift(); redo.length = 0; dirty = true; };
    const restore = json => {
      cq = JSON.parse(json);
      sel = new Set([...sel].filter(el));
      editKey = null; dirty = true;
      refresh(); renderSide();
    };
    const doUndo = () => { if (undo.length) { redo.push(JSON.stringify(cq)); restore(undo.pop()); } };
    const doRedo = () => { if (redo.length) { undo.push(JSON.stringify(cq)); restore(redo.pop()); } };
    // Une modification immédiate (bouton, réglage) : enregistrée dans l'historique puis redessinée
    const act = fn => { push(); editKey = null; fn(); refresh(); renderSide(); };
    // Une saisie au clavier dans un champ : un seul pas d'historique pour toute la saisie
    const typing = key => { if (editKey !== key) { push(); editKey = key; } dirty = true; };
    const soon = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; refresh(); }); };

    /* ---------- Dessin ---------- */
    function refresh() {
      const r = L.TikZ.render(CQ.toTikz(cq, fontPt), { fontSize: meta.fontSize });
      drawL.replaceChildren();
      lastBox = null;
      if (r.svg && !r.empty) {
        const vb = (r.svg.getAttribute('viewBox') || '0 0 0 0').split(/\s+/).map(Number);
        lastBox = vb;
        r.svg.style.cssText = 'position:absolute;max-width:none;overflow:visible;left:' + (ORG[0] + vb[0]) + 'px;top:' + (ORG[1] + vb[1]) + 'px;';
        drawL.appendChild(r.svg);
      }
      drawOver();
      status();
      L.$$('button[data-need]', bar).forEach(b => { b.disabled = b.dataset.need === 'undo' ? !undo.length : b.dataset.need === 'redo' ? !redo.length : !sel.size; });
    }
    let gPins = null, gTmp = null;
    const line = (a, b, attrs) => S('line', Object.assign({ x1: wx(a[0]), y1: wy(a[1]), x2: wx(b[0]), y2: wy(b[1]) }, attrs));
    const rect = (b, attrs) => S('rect', Object.assign({ x: wx(b[0]), y: wy(b[3]), width: (b[2] - b[0]) * CM, height: (b[3] - b[1]) * CM }, attrs));
    // Zone d'un élément qui n'a pas deux bornes : [x0, y0, x1, y1]
    function zone(e) {
      if (e.t === 'boite') return CQ.boxOf(e);
      if (e.t === 'ali') return [e.x - 0.9, e.y - 0.9, e.x + 0.9, e.y + 0.9];
      if (e.t === 'txt') { const s = cx().size(CQ.content(e.lab) || 'Texte'); return [e.x - s.w / 2 - 0.1, e.y - s.h / 2 - 0.08, e.x + s.w / 2 + 0.1, e.y + s.h / 2 + 0.08]; }
      if (e.t === 'maille') return [e.x - 0.5, e.y - 0.5, e.x + 0.5, e.y + 0.5];
      const d = CQ.DIRS[e.dir || CQ.TYPES[e.t].dir], l = Math.hypot(d[0], d[1]), k = e.t === 'voie' ? 0.75 : e.t === 'masse' || e.t === 'terre' ? 0.6 : 0.1;
      const q = [e.x + d[0] / l * k, e.y + d[1] / l * k], m = 0.2;
      return [Math.min(e.x, q[0]) - m, Math.min(e.y, q[1]) - m, Math.max(e.x, q[0]) + m, Math.max(e.y, q[1]) + m];
    }
    function drawOver() {
      over.replaceChildren();
      const g = () => { const e = S('g', {}); over.appendChild(e); return e; };
      const gB = g(), gW = g(), gN = g(), gSel = g(), c = cx();
      cq.els.forEach(e => {
        const on = sel.has(e.id);
        if (CQ.isBi(e)) {
          gW.appendChild(line(e.a, e.b, { class: 'sbe-hit-wire cqe-move', 'data-n': e.id }));
          if (on) gSel.appendChild(line(e.a, e.b, { class: 'sbe-wire-on' }));
          if (e.t === 'fil' || e.t === 'ten') return;
          const q = CQ.geo(e, c), w = Math.max(0.5, 2 * Math.max(q.ext(1), q.ext(-1))), h = Math.max(q.h, 0.15) + 0.04;
          gN.appendChild(line(q.at(-h), q.at(h), { class: 'cqe-hit', 'stroke-width': w * CM, 'data-n': e.id }));
          if (on) gSel.appendChild(line(q.at(-h), q.at(h), { class: 'cqe-selbody', 'stroke-width': (w + 0.12) * CM }));
        } else {
          const b = zone(e), ghost = e.t === 'txt' && !CQ.content(e.lab);
          if (ghost) { const t = S('text', { x: wx(e.x), y: wy(e.y) + 4, class: 'sbe-ghost-t', 'text-anchor': 'middle' }); t.textContent = 'Texte'; gN.append(rect(b, { class: 'sbe-ghost' }), t); }
          // un cadre en pointillés ne gêne pas ce qu'il entoure : seul son bord s'attrape
          if (e.t === 'boite' && e.cadre) gB.appendChild(rect(b, { class: 'sbe-hit-frame', 'data-n': e.id }));
          else (e.t === 'boite' ? gB : gN).appendChild(rect(b, { class: 'sbe-hit', 'data-n': e.id }));
          if (on) gSel.appendChild(rect([b[0] - 0.06, b[1] - 0.06, b[2] + 0.06, b[3] + 0.06], { rx: 4, class: 'sbe-selbox' }));
        }
      });
      gPins = g(); gTmp = g();
      drawDyn();
    }
    const allPins = () => { const m = new Map(); cq.els.forEach(e => CQ.pins(e).forEach(p => m.set(CQ.key(p), p))); return [...m.values()]; };
    // Ce qui change pendant qu'on bouge la souris : bornes, poignées, tracé provisoire
    function drawDyn() {
      if (!gPins) return;
      gPins.replaceChildren(); gTmp.replaceChildren();
      const one = sel.size === 1 ? el([...sel][0]) : null, moving = drag && drag.moved;
      const pin = (p, cls) => gPins.appendChild(S('circle', { cx: wx(p[0]), cy: wy(p[1]), r: cls ? 3 : 5.5, class: cls || 'sbe-port', 'data-pin': cls ? null : p.join() }));
      if (tool || (drag && drag.k === 'new')) allPins().forEach(p => pin(p, 'cqe-dot'));   // bornes où s'accrocher
      else if (!moving) {
        const shown = new Map();
        [one, hover && el(hover)].filter(Boolean).forEach(e => CQ.pins(e).forEach(p => shown.set(CQ.key(p), p)));
        shown.forEach(p => pin(p));
        if (one && !drag) {
          if (CQ.isBi(one)) {
            // carrés un peu en retrait des bouts : étirer ou déplacer une extrémité
            const l = Math.hypot(one.b[0] - one.a[0], one.b[1] - one.a[1]), u = [(one.b[0] - one.a[0]) / l, (one.b[1] - one.a[1]) / l], k = Math.min(0.36, l / 4);
            [['a', one.a, 1], ['b', one.b, -1]].forEach(([h, p, s]) => gPins.appendChild(S('rect', { x: wx(p[0] + s * u[0] * k) - 4.5, y: wy(p[1] + s * u[1] * k) - 4.5, width: 9, height: 9, class: 'sbe-handle cqe-end', 'data-h': h, 'data-n': one.id })));
          } else if (one.t === 'boite') {
            const b = CQ.boxOf(one);
            [['nw', b[0], b[3]], ['ne', b[2], b[3]], ['sw', b[0], b[1]], ['se', b[2], b[1]]].forEach(([h, x, y]) =>
              gPins.appendChild(S('rect', { x: wx(x) - 4.5, y: wy(y) - 4.5, width: 9, height: 9, class: 'sbe-handle ' + (h === 'nw' || h === 'se' ? 'nwse' : 'nesw'), 'data-n': one.id, 'data-h': h })));
          }
        }
      }
      const tmp = pts => gTmp.appendChild(S('polyline', { points: pts.map(q => wx(q[0]) + ',' + wy(q[1])).join(' '), class: 'sbe-tmp' }));
      const dot = p => gTmp.appendChild(S('circle', { cx: wx(p[0]), cy: wy(p[1]), r: 5, class: 'sbe-port on' }));
      if (drag && drag.k === 'new' && drag.moved) { tmp(newPath(drag)); dot(drag.a); dot(drag.q); }
      else if (pend && mpos && !drag) { tmp(wirePts(pend.p, grip(mpos), null)); dot(pend.p); dot(grip(mpos)); }
      else if (tool && mpos && !drag) dot(grip(mpos));
      if (drag && drag.k === 'band' && drag.moved) {
        const a = drag.m0, b = drag.m;
        gTmp.appendChild(S('rect', { x: Math.min(a.px, b.px), y: Math.min(a.py, b.py), width: Math.abs(a.px - b.px), height: Math.abs(a.py - b.py), class: 'sbe-band' }));
      }
    }
    function status() {
      const tw = L.TEXTWIDTH_CM ? L.TEXTWIDTH_CM(meta) : 16;
      if (!lastBox) { info.textContent = ''; info.className = 'sbe-info'; }
      else {
        const w = lastBox[2] / CM, big = w > tw + 0.05;
        info.textContent = (big ? '⚠ ' : '') + 'Largeur ' + fr(w) + ' cm' + (big ? ' : plus large que le texte de la page (' + fr(tw) + ' cm)' : ' · page : ' + fr(tw) + ' cm');
        info.className = 'sbe-info' + (big ? ' warn' : '');
      }
      const one = sel.size === 1 ? el([...sel][0]) : null;
      hint.textContent = tool === 'fil' ? (pend ? 'Cliquez le point suivant du fil · Échap : terminer' : 'Fil : glissez d\'un point à l\'autre, ou cliquez point par point · Maj : en biais · Échap : terminer')
        : tool && CQ.TYPES[tool].k === 'bi' ? CQ.TYPES[tool].n + ' : glissez d\'une borne à l\'autre, ou cliquez sur un fil pour l\'y insérer · Échap : annuler'
        : tool ? CQ.TYPES[tool].n + ' : cliquez l\'endroit voulu · Échap : annuler'
        : !cq.els.length ? 'Choisissez un composant à gauche, ou partez d\'un modèle.'
        : one && CQ.isBi(one) ? 'Glissez pour déplacer · rond bleu : tirer un fil · carré : étirer · Espace : tourner · Suppr : supprimer'
        : sel.size ? 'Glissez pour déplacer (Alt : sans entraîner les fils) · Espace : tourner · Suppr : supprimer'
        : 'Cliquez un élément pour le régler · tirez un fil depuis ses bornes · F : outil Fil · double-clic : écrire le nom';
    }

    /* ---------- Vue ---------- */
    function setZoom(z, x, y) {
      const old = zoom;
      zoom = Math.max(0.4, Math.min(2.5, z));
      // le point (x, y) de la zone visible reste sous la souris
      x = x === undefined ? stage.clientWidth / 2 : x; y = y === undefined ? stage.clientHeight / 2 : y;
      const ux = (stage.scrollLeft + x) / old, uy = (stage.scrollTop + y) / old;
      world.style.transform = 'scale(' + zoom + ')';
      sizer.style.width = WORLD[0] * zoom + 'px'; sizer.style.height = WORLD[1] * zoom + 'px';
      stage.scrollLeft = ux * zoom - x; stage.scrollTop = uy * zoom - y;
      zoomLab.textContent = Math.round(zoom * 100) + ' %';
    }
    function fit() {
      const W = stage.clientWidth || 800, H = stage.clientHeight || 500;
      if (!lastBox) { setZoom(1.25); stage.scrollLeft = ORG[0] * zoom - W * 0.3; stage.scrollTop = ORG[1] * zoom - H * 0.55; return; }
      const [x, y, w, h] = lastBox;
      setZoom(Math.min(1.6, W / (w + 130), H / (h + 130)));
      stage.scrollLeft = (ORG[0] + x + w / 2) * zoom - W / 2;
      stage.scrollTop = (ORG[1] + y + h / 2) * zoom - H / 2;
    }

    /* ---------- Accrochage ---------- */
    // Point visé : une borne toute proche, sinon la grille
    function grip(m, g) {
      let best = null, bd = 0.3;
      if (!g) allPins().forEach(p => { const d = Math.hypot(p[0] - m.x, p[1] - m.y); if (d < bd) { bd = d; best = p; } });
      return best ? best.slice() : [CQ.snap(m.x, g), CQ.snap(m.y, g)];
    }
    // Bout d'un dipôle tiré depuis a : redressé s'il est presque horizontal ou vertical
    function straight(a, q, free) {
      const dx = Math.abs(q[0] - a[0]), dy = Math.abs(q[1] - a[1]);
      if (free || !dx || !dy) return q;
      return dy <= 0.36 * dx ? [q[0], a[1]] : dx <= 0.36 * dy ? [a[0], q[1]] : q;
    }
    // Fil : en équerre, dans le sens où part la souris ; en biais avec Maj (h nul et free)
    const wirePts = (a, q, h, free) => free || CQ.aligned(a, q) ? [a, q] : (h === null || h === undefined ? Math.abs(q[0] - a[0]) >= Math.abs(q[1] - a[1]) : h) ? [a, [q[0], a[1]], q] : [a, [a[0], q[1]], q];
    const newPath = d => d.t === 'fil' ? wirePts(d.a, d.q, d.h, d.free) : [d.a, d.q];

    /* ---------- Actions ---------- */
    const selChanged = () => { editKey = null; drawOver(); status(); renderSide(); L.$$('button[data-need="sel"]', bar).forEach(b => { b.disabled = !sel.size; }); };
    const select = ids => { sel = new Set(ids); selChanged(); };
    function setTool(t) {
      tool = tool === t ? null : t; pend = null;
      tplBox.hidden = true;
      if (tool && sel.size) { sel = new Set(); renderSide(); }
      over.classList.toggle('placing', !!tool);
      L.$$('.cqe-palb', pal).forEach(b => b.classList.toggle('on', b.dataset.t === tool));
      drawOver(); status();
    }
    // Nom libre pour un nouveau composant : R, puis R_2, R_3…
    function freeName(base) {
      if (!base) return '';
      const used = new Set(cq.els.map(e => e.lab && String(e.lab.latex).replace(/[{}\s]/g, '')));
      if (![...used].some(n => n && (n === base || n.startsWith(base + '_') || n.startsWith(base + '=')))) return base;
      const b = base.replace(/_.*$/, '');
      let k = used.has(b + '_1') || /_/.test(base) ? 1 : 2;
      while (used.has(b + '_' + k)) k++;
      return b + '_' + (k > 9 ? '{' + k + '}' : k);
    }
    function mk(t, p) {
      const T = CQ.TYPES[t], e = Object.assign({ id: CQ.newId(cq), t }, p);
      if (T.lab !== undefined) e.lab = { latex: T.mode === 't' && t !== 'voie' ? '' : t === 'voie' ? (cq.els.some(x => x.t === 'voie') ? 'EA1' : 'EA0') : t === 'noeud' ? nextPoint() : freeName(T.lab), mode: T.mode || 'm' };
      if (T.txt) e.txt = { latex: T.txt, mode: T.mode || 'm' };
      if (t === 'boite') Object.assign(e, { w: 2, h: 1 });
      cq.els.push(e);
      return e;
    }
    const nextPoint = () => { const used = new Set(cq.els.filter(e => e.t === 'noeud').map(e => (e.lab || {}).latex)); return 'ABCDEFGHMNPQ'.split('').find(c => !used.has(c)) || 'A'; };
    // Nouveau composant posé : sélectionné, prêt à être nommé
    function placed(e, again) {
      CQ.carve(cq, e);
      CQ.tidy(cq);
      sel = new Set([e.id]); editKey = null;
      if (!again) { tool = null; over.classList.remove('placing'); L.$$('.cqe-palb', pal).forEach(b => b.classList.remove('on')); }
      refresh(); renderSide();
    }
    // Composant posé d'un simple clic : sur un fil s'il y en a un dessous, sinon horizontal
    function dropAt(t, m, again) {
      const T = CQ.TYPES[t], g = t === 'txt' || t === 'maille' ? 0.25 : undefined;
      if (T.k !== 'bi') {
        push();
        const p = t === 'ali' || t === 'boite' || g ? grip(m, g || 0.5) : grip(m);
        placed(mk(t, { x: p[0], y: p[1] }), again);
        return;
      }
      const L0 = Math.max(1.5, Math.ceil((2 * (T.h || T.r || 0.4) + 0.4) / 0.5) * 0.5 + 0.5);
      const w = T.deco ? null : cq.els.filter(e => e.t === 'fil').map(e => ({ e, r: near(e, m) })).filter(x => x.r.d < 0.3).sort((a, b) => a.r.d - b.r.d)[0];
      let a, b;
      if (w) {
        const r = w.r, n = Math.min(L0, r.l), s = Math.max(0, Math.min(r.l - n, CQ.snap(r.s - n / 2)));
        a = [w.e.a[0] + r.u[0] * s, w.e.a[1] + r.u[1] * s]; b = [a[0] + r.u[0] * n, a[1] + r.u[1] * n];
        // sens de lecture : de gauche à droite, de haut en bas (générateurs : borne + en haut)
        const back = Math.abs(b[0] - a[0]) > 1e-6 ? b[0] < a[0] : (b[1] > a[1]) !== !!T.gen;
        if (back) [a, b] = [b, a];
      } else { const p = grip(m); a = [p[0] - CQ.snap(L0 / 2), p[1]]; b = [a[0] + L0, p[1]]; }
      push();
      placed(mk(t, { a, b }), again);
    }
    // Position d'un point le long d'un élément à deux bornes
    function near(e, m) {
      const l = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]), u = [(e.b[0] - e.a[0]) / l, (e.b[1] - e.a[1]) / l];
      const s = (m.x - e.a[0]) * u[0] + (m.y - e.a[1]) * u[1], q = Math.max(0, Math.min(l, s));
      return { l, u, s, d: Math.hypot(e.a[0] + u[0] * q - m.x, e.a[1] + u[1] * q - m.y) };
    }
    // Ajoute un fil (droit ou en équerre) ; les fils superposés sont réunis
    function wireTo(pts) {
      push();
      for (let i = 1; i < pts.length; i++) CQ.addWire(cq, pts[i - 1], pts[i], null);
      const end = pts[pts.length - 1];
      CQ.tidy(cq);
      sel = new Set(); editKey = null;
      refresh(); renderSide();
      return end;
    }
    const removeSel = () => { if (sel.size) act(() => { cq.els = cq.els.filter(e => !sel.has(e.id)); sel = new Set(); CQ.tidy(cq); }); };
    const rotateSel = () => {
      const l = selEls();
      if (!l.length) return;
      const bb = CQ.bounds({ els: l });
      const c = l.length === 1 && !CQ.isBi(l[0]) ? [l[0].x, l[0].y] : [CQ.snap((bb[0] + bb[2]) / 2), CQ.snap((bb[1] + bb[3]) / 2)];
      act(() => { l.forEach(e => CQ.rotate(e, c)); l.forEach(e => CQ.carve(cq, e)); CQ.tidy(cq); sel = new Set([...sel].filter(el)); });
    };
    const swapEnds = l => act(() => { l.filter(CQ.isBi).forEach(e => { [e.a, e.b] = [e.b, e.a]; }); });
    const grab = () => copy(selEls());
    function paste(list, dx, dy) {
      if (!list || !list.length) return;
      act(() => {
        const ids = [];
        list.forEach(x => { const e = copy(x); e.id = CQ.newId(cq); CQ.shiftEl(e, dx, dy); cq.els.push(e); ids.push(e.id); });
        sel = new Set(ids);
      });
    }
    const duplicate = () => { const bb = CQ.bounds({ els: selEls() }); if (bb) paste(grab(), 0, -(bb[3] - bb[1] < 0.5 ? 1 : CQ.snap(bb[3] - bb[1]) + 1)); };
    function loadTemplate(t) {
      push();
      cq = CQ.normalize(t.make());
      sel = new Set(); editKey = null; tplBox.hidden = true;
      refresh(); renderSide(); fit();
      stage.focus({ preventScroll: true });
    }
    function showTemplates() {
      if (tool) setTool(tool);
      tplBox.replaceChildren(
        L.h('div', { class: 'sbe-tpl-h' }, L.h('b', { text: 'Partir d\'un modèle' }), L.h('span', { text: 'Tout reste modifiable ensuite : composants, valeurs, fils.' }),
          L.h('button', { class: 'x', title: 'Fermer', text: '×', onclick: () => { tplBox.hidden = true; } })),
        L.h('div', { class: 'sbe-tpl-grid' }, CQ.TEMPLATES.map(t => {
          const pv = L.h('div', { class: 'sbe-tpl-pv paper' });
          try {
            const m = t.make();
            if (m.els.length) { const r = L.TikZ.render(CQ.toTikz(m, 10.95), { fontSize: 11 }); if (r.svg) pv.appendChild(r.svg); } else pv.appendChild(L.h('span', { class: 'sbe-tpl-empty', text: '+' }));
          } catch (e) { /* aperçu facultatif */ }
          return L.h('button', { class: 'sbe-tpl-card', onclick: () => {
            if (cq.els.length && !confirm('Remplacer le circuit actuel par ce modèle ? (Ctrl+Z pour revenir en arrière)')) return;
            loadTemplate(t);
          } }, pv, L.h('b', { text: t.name }), L.h('small', { text: t.desc }));
        })));
      tplBox.hidden = false;
    }

    /* ---------- Souris ---------- */
    function mouse(e) {
      const r = world.getBoundingClientRect();
      const px = (e.clientX - r.left) / zoom, py = (e.clientY - r.top) / zoom;
      return { px, py, x: (px - ORG[0]) / CM, y: (ORG[1] - py) / CM };
    }
    const leaveField = () => { const a = document.activeElement; if (a && a !== document.body && root.contains(a) && a !== stage) a.blur(); stage.focus({ preventScroll: true }); };
    // Borne sous la souris, même si ses ronds bleus ne sont pas encore affichés
    const pinAt = (d, m, shift) => d.pin ? d.pin.split(',').map(Number) : d.n && !shift && el(d.n) ? CQ.pins(el(d.n)).find(p => Math.hypot(p[0] - m.x, p[1] - m.y) < 0.17) || null : null;
    over.addEventListener('contextmenu', e => { if (tool) { e.preventDefault(); setTool(tool); } });
    over.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.preventDefault();
      leaveField();
      const d = e.target.dataset || {}, m = mouse(e);
      drag = null; mpos = m;
      if (tool) {
        const bi = CQ.TYPES[tool].k === 'bi';
        drag = bi ? { k: 'new', t: tool, a: grip(m), m0: m } : { k: 'drop', t: tool, m0: m };
        if (bi) drag.q = drag.a;
      } else if (d.h) drag = { k: 'end', id: d.n, h: d.h, m0: m, base: JSON.stringify(cq) };
      else if (pinAt(d, m, e.shiftKey)) { const p = pinAt(d, m, e.shiftKey); drag = { k: 'new', t: 'fil', a: p, q: p, m0: m, id: d.n || hover }; } else if (d.n) {
        let off = false;
        if (e.shiftKey) { if (sel.has(d.n)) { sel.delete(d.n); off = true; } else sel.add(d.n); selChanged(); } else if (!sel.has(d.n)) select([d.n]);
        if (!off) drag = { k: 'move', id: d.n, m0: m, shift: e.shiftKey, base: JSON.stringify(cq) };
      } else {
        if (!e.shiftKey && sel.size) select([]);
        drag = { k: 'band', m0: m, m, base: new Set(sel) };
      }
      if (drag) { drag.c0 = [e.clientX, e.clientY]; drag.moved = false; try { over.setPointerCapture(e.pointerId); } catch (x) { /* souris déjà relâchée */ } }
    });
    over.addEventListener('pointermove', e => {
      const m = mouse(e);
      mpos = m;
      if (!drag) {
        if (tool) { drawDyn(); return; }
        const d = e.target.dataset || {};
        // la souris posée sur une borne garde l'élément qu'elle survolait
        const h = d.pin || d.h ? hover : d.n || null;
        if (h !== hover) { hover = h; drawDyn(); }
        return;
      }
      if (!drag.moved && Math.hypot(e.clientX - drag.c0[0], e.clientY - drag.c0[1]) < 4) return;
      const first = !drag.moved;
      drag.moved = true; drag.m = m;
      if (drag.k === 'new') {
        let q = grip(m);
        if (drag.t === 'fil') {
          drag.free = e.shiftKey;
          if (drag.h === undefined || CQ.same(q, drag.a)) drag.h = Math.abs(m.x - drag.m0.x) >= Math.abs(m.y - drag.m0.y);
        } else if (!e.shiftKey) q = straight(drag.a, q);
        drag.q = q;
        drawDyn();
      } else if (drag.k === 'move') {
        if (first) push();
        const base = JSON.parse(drag.base), l = base.els.filter(x => sel.has(x.id));
        // textes et flèches de maille se placent plus finement que les composants
        const g = l.every(x => x.t === 'txt' || x.t === 'maille') ? 0.25 : CQ.GRID;
        const dx = CQ.snap(m.x - drag.m0.x, g), dy = CQ.snap(m.y - drag.m0.y, g);
        cq = CQ.move(base, [...sel], dx, dy, e.altKey) || cq;   // en butée contre un voisin : on reste là
        soon();
      } else if (drag.k === 'end') {
        if (first) push();
        cq = JSON.parse(drag.base);
        const x = el(drag.id);
        if (CQ.isBi(x)) {
          const o = drag.h === 'a' ? x.b : x.a, rest = cq.els.filter(y => y !== x);
          const all = cq.els; cq.els = rest; const q0 = grip(m); cq.els = all;   // ne pas s'accrocher à soi-même
          const q = straight(o, q0, e.shiftKey);
          if (!CQ.same(q, o)) x[drag.h] = q;
        } else {
          const b = CQ.boxOf(x), X = CQ.snap(m.x), Y = CQ.snap(m.y);
          const x0 = drag.h[1] === 'w' ? Math.min(X, b[2] - 0.5) : b[0], x1 = drag.h[1] === 'e' ? Math.max(X, b[0] + 0.5) : b[2];
          const y0 = drag.h[0] === 's' ? Math.min(Y, b[3] - 0.5) : b[1], y1 = drag.h[0] === 'n' ? Math.max(Y, b[1] + 0.5) : b[3];
          Object.assign(x, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 });
        }
        soon();
      } else if (drag.k === 'band') drawDyn();
    });
    function endDrag(e, cancel) {
      const d = drag;
      if (!d) return;
      drag = null;
      try { over.releasePointerCapture(e.pointerId); } catch (x) { /* déjà relâchée */ }
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      const again = e.ctrlKey || e.metaKey;   // Ctrl : garder l'outil pour poser plusieurs fois le même composant
      if (d.k === 'drop') { if (!cancel) dropAt(d.t, d.m0, again); return; }
      if (!d.moved || cancel) {
        if (cancel) { if (d.moved && (d.k === 'move' || d.k === 'end')) { doUndo(); redo.pop(); } drawDyn(); return; }
        if (d.k === 'new') {
          if (d.t !== 'fil') dropAt(d.t, d.m0, again);
          else if (tool === 'fil') {
            // fil tracé point par point : chaque clic ajoute un morceau
            if (!pend) pend = { p: d.a };
            else if (CQ.same(pend.p, d.a)) pend = null;
            else { const hit = allPins().some(p => CQ.same(p, d.a)); wireTo(wirePts(pend.p, d.a, null, e.shiftKey)); pend = hit ? null : { p: d.a }; }
          }
          else if (d.id && el(d.id)) select([d.id]);   // simple clic sur une borne : sélectionne l'élément
          drawDyn(); status();
          return;
        }
        if (d.k === 'move' && !d.shift && sel.size > 1) select([d.id]);
        // double-clic (détecté à la main : la couche de souris est redessinée à chaque clic)
        const now = Date.now(), c = [e.clientX, e.clientY];
        const dbl = lastClick && now - lastClick.t < 380 && Math.hypot(c[0] - lastClick.c[0], c[1] - lastClick.c[1]) < 6;
        lastClick = dbl ? null : { t: now, c };
        if (dbl && d.k === 'move' && focusField) focusField();
        drawDyn();
        return;
      }
      if (d.k === 'new') {
        if (CQ.same(d.a, d.q)) { drawDyn(); return; }
        if (d.t === 'fil') { wireTo(newPath(d)); pend = null; status(); return; }
        push();
        placed(mk(d.t, { a: d.a, b: d.q }), again);
        return;
      }
      if (d.k === 'band') {
        const x0 = Math.min(d.m0.x, d.m.x), x1 = Math.max(d.m0.x, d.m.x), y0 = Math.min(d.m0.y, d.m.y), y1 = Math.max(d.m0.y, d.m.y);
        const ids = new Set(d.base);
        cq.els.forEach(x => { if (CQ.pointsOf(x).every(q => q[0] >= x0 && q[0] <= x1 && q[1] >= y0 && q[1] <= y1)) ids.add(x.id); });
        select(ids);
        return;
      }
      // Composant déplacé ou étiré : les fils sous lui s'ouvrent, les morceaux inutiles disparaissent
      selEls().forEach(x => CQ.carve(cq, x));
      CQ.tidy(cq);
      sel = new Set([...sel].filter(el));
      if (undo.length && undo[undo.length - 1] === JSON.stringify(cq)) undo.pop();
      refresh(); renderSide();
    }
    over.addEventListener('pointerup', e => endDrag(e, false));
    over.addEventListener('pointercancel', e => endDrag(e, true));
    over.addEventListener('pointerleave', () => { mpos = null; if (!drag) { hover = null; drawDyn(); } });
    stage.addEventListener('wheel', e => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const r = stage.getBoundingClientRect();
      setZoom(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1), e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });

    /* ---------- Clavier ---------- */
    const onKey = e => {
      if (!root.isConnected || L.$('#modal').hidden) return;
      if (L.SymbolPicker && L.SymbolPicker.isOpen()) return;
      const t = e.target;
      if (t && t.closest && t.closest('input, textarea, select, math-field')) return;
      const k = e.key, lo = k.toLowerCase(), mod = e.ctrlKey || e.metaKey;
      const done = () => { e.preventDefault(); e.stopPropagation(); };
      if (mod && !e.shiftKey && lo === 'z') { done(); doUndo(); }
      else if (mod && (lo === 'y' || (e.shiftKey && lo === 'z'))) { done(); doRedo(); }
      else if (mod && lo === 'd') { done(); duplicate(); }
      else if (mod && lo === 'a') { done(); select(cq.els.map(x => x.id)); }
      else if (mod && lo === 'c') { if (sel.size) { done(); clip = { l: grab(), k: 0 }; } }
      else if (mod && lo === 'x') { if (sel.size) { done(); clip = { l: grab(), k: 0 }; removeSel(); } }
      else if (mod && lo === 'v') { if (clip) { done(); clip.k++; paste(clip.l, 0.5 * clip.k, -0.5 * clip.k); } }
      else if (k === 'Delete' || k === 'Backspace') { done(); removeSel(); }
      else if (k === 'Enter' || k === 'F2') { if (focusField) { done(); focusField(); } }
      else if (k === ' ' && !(t && t.closest && t.closest('button'))) { done(); rotateSel(); }
      else if (!mod && !e.altKey && lo === 'f') { done(); setTool('fil'); }
      else if (/^Arrow/.test(k) && sel.size && !mod) {
        done();
        const s = selEls().every(x => x.t === 'txt' || x.t === 'maille') ? 0.25 : CQ.GRID;
        const dx = k === 'ArrowLeft' ? -s : k === 'ArrowRight' ? s : 0, dy = k === 'ArrowUp' ? s : k === 'ArrowDown' ? -s : 0;
        typing('nudge:' + [...sel].join());
        cq = CQ.move(cq, [...sel], dx, dy, e.altKey) || cq;
        CQ.tidy(cq);
        sel = new Set([...sel].filter(el));
        refresh();
      }
    };
    document.addEventListener('keydown', onKey, true);

    /* ---------- Panneau de droite ---------- */
    const sec = (title, ...kids) => L.h('div', { class: 'sbe-sec' }, title ? L.h('div', { class: 'sbe-h', text: title }) : null, ...kids);
    const seg = (opts, val, on) => {
      const s = L.h('div', { class: 'seg' });
      opts.forEach(([v, t, title]) => s.appendChild(L.h('button', { class: v === val ? 'on' : '', text: t, title: title || null, onclick: () => { if (v !== val) on(v); } })));
      return s;
    };
    const btn = (text, on, cls, title) => L.h('button', { class: 'btn ' + (cls || ''), text, title: title || null, onclick: on });
    const chk = (label, val, on) => { const c = L.h('input', { type: 'checkbox' }); c.checked = !!val; c.onchange = () => on(c.checked); return L.h('label', { class: 'chk' }, c, label); };
    const tip = html => L.h('div', { class: 'pp-help', html });
    const flag = (o, k) => v => act(() => { if (v) o[k] = true; else delete o[k]; });
    /* Champ « Formule / Texte » ; get() renvoie l'objet { latex, mode } à modifier ; main : champ visé par double-clic */
    function contentField(o, key, cfg) {
      cfg = cfg || {};
      const wrap = L.h('div', { class: 'sbe-field' }), mode = o.mode === 't' ? 't' : 'm';
      if (!cfg.only) wrap.appendChild(seg([['m', '∑ Formule', 'Écriture mathématique : indices, lettres grecques, unités…'], ['t', 'Texte', 'Texte ordinaire (Entrée : nouvelle ligne)']], mode, v => act(() => {
        const s = String(o.latex || '').trim();
        if (v === 't') o.latex = s ? '$' + s + '$' : '';
        else o.latex = /^\$[^$]*\$$/.test(s) ? s.slice(1, -1) : s ? '\\text{' + s.replace(/\s*\n\s*/g, ' ').replace(/[\\{}$]/g, '') + '}' : '';
        o.mode = v;
        if (cfg.main) setTimeout(() => focusField && focusField(), 0);
      })));
      let focus;
      if (mode === 'm' && window.MathfieldElement) {
        const mf = document.createElement('math-field');
        mf.className = 'sbe-mf' + (cfg.small ? ' cqe-mf' : '');
        mf.setAttribute('math-virtual-keyboard-policy', 'manual');
        try { mf.smartFence = true; mf.smartSuperscript = true; mf.menuItems = []; mf.mathModeSpace = '\\:'; } catch (e) { /* options facultatives */ }
        mf.value = o.latex || '';
        const sync = () => { typing(key); o.latex = L.cleanLatex(mf.value); soon(); };
        mf.addEventListener('input', sync);
        mf.addEventListener('blur', () => { editKey = null; });
        const symbols = () => {
          if (!L.SymbolPicker) return;
          const r = mf.getBoundingClientRect();
          L.SymbolPicker.open({
            context: 'math', x: r.left - 480, y: r.top,
            onPick: sym => { mf.focus(); mf.insert(sym.latex, { selectionMode: 'placeholder', focus: true, format: 'latex' }); sync(); },
            onClose: picked => { if (!picked) mf.focus(); },
          });
        };
        mf.addEventListener('keydown', e => {
          if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); leaveField(); }
          else if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); symbols(); }
        }, { capture: true });
        wrap.appendChild(mf);
        if (!cfg.small) {
          const quick = L.h('div', { class: 'sbe-quick' }, QUICK.map(([lab, tex, title]) => {
            const b = L.h('button', { text: lab, title: title || lab, tabindex: '-1' });
            b.onmousedown = e => e.preventDefault();
            b.onclick = () => { mf.focus(); mf.insert(tex, { selectionMode: 'placeholder', focus: true, format: 'latex' }); sync(); };
            return b;
          }));
          const more = L.h('button', { text: 'αβ…', title: 'Tous les symboles (touche Tab)', tabindex: '-1', onclick: symbols });
          more.onmousedown = e => e.preventDefault();
          quick.appendChild(more);
          wrap.append(quick, L.h('div', { class: 'sbe-fieldtip', html: 'Exemple : <b>R = 1 kΩ</b>. Tapez <kbd>_</kbd> pour un indice, <kbd>Entrée</kbd> pour finir.' }));
        }
        focus = () => { try { mf.focus(); mf.executeCommand('selectAll'); } catch (e) { /* champ pas encore prêt */ } };
      } else {
        const ta = L.h('textarea', { class: 'sbe-ta', rows: cfg.small || cfg.rows === 1 ? '1' : '2', spellcheck: 'false', placeholder: cfg.ph || '' });
        ta.value = o.latex || '';
        ta.oninput = () => { typing(key); o.latex = ta.value; soon(); };
        ta.onblur = () => { editKey = null; };
        ta.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); leaveField(); } });
        wrap.append(ta, L.h('div', { class: 'sbe-fieldtip', html: mode === 'm' ? 'Code LaTeX de la formule.' : '<kbd>Entrée</kbd> : nouvelle ligne. Une formule s\'écrit entre deux <b>$</b>.' }));
        focus = () => { ta.focus(); ta.select(); };
      }
      if (cfg.main) focusField = focus;
      return wrap;
    }
    const sideSeg = (val, on) => seg([['h', 'Dessus / à droite'], ['b', 'Dessous / à gauche']], val, on);
    const swatches = (val, on) => L.h('div', { class: 'sbe-sw' }, [['', '#111'], ...Object.keys(CQ.COLS).map(k => { const c = L.TikZ.parseColor(CQ.COLS[k]); return [k, c ? 'rgb(' + c.map(Math.round).join(',') + ')' : '#888']; })].map(([k, c]) =>
      L.h('button', { class: (val || '') === k ? 'on' : '', title: k ? k[0].toUpperCase() + k.slice(1) : 'Noir', style: { background: c }, onclick: () => on(k) })));
    const colorSec = l => sec('Couleur', swatches(l[0].col, k => act(() => l.forEach(e => { if (k) e.col = k; else delete e.col; }))));
    const tail = () => sec(null, L.h('div', { class: 'btn-row' }, btn('⟳ Tourner', rotateSel, '', 'Quart de tour (Espace)'), btn('Dupliquer', duplicate, '', 'Ctrl+D'), btn('Supprimer', removeSel, 'danger', 'Touche Suppr')));
    const dirPad = (e, on) => {
      const cur = e.dir || CQ.TYPES[e.t].dir, only = e.t === 'masse' || e.t === 'terre';
      const A = { nw: '↖', n: '↑', ne: '↗', w: '←', e: '→', sw: '↙', s: '↓', se: '↘' };
      return L.h('div', { class: 'cqe-pad' }, ['nw', 'n', 'ne', 'w', null, 'e', 'sw', 's', 'se'].map(d => !d || (only && d.length > 1) ? L.h('span', { text: d ? '' : '•' })
        : L.h('button', { class: 'sbe-sign' + (cur === d ? ' on' : ''), text: A[d], onclick: () => on(d) })));
    };

    function renderSide() {
      focusField = null;
      side.replaceChildren();
      const l = selEls();
      if (!l.length) {
        const o = CQ.opt(cq), set = (k, v) => act(() => { cq.opts[k] = v; });
        side.append(
          L.h('div', { class: 'sbe-title' }, L.h('b', { text: 'Réglages du circuit' })),
          sec('Résistances', seg([['eu', '▭ Rectangle', 'Norme européenne'], ['us', '⋀⋁ Zigzag', 'Norme américaine']], o.res, v => set('res', v))),
          sec('Points aux nœuds', seg([['auto', 'Automatiques', 'Dès que trois fils se rejoignent'], ['non', 'Aucun']], o.dots, v => set('dots', v))),
          sec('Taille des textes', seg([['normal', 'Normale'], ['small', 'Petite'], ['footnotesize', 'Réduite'], ['scriptsize', 'Mini']], o.font, v => set('font', v))),
          sec('Épaisseur des traits', seg([['fin', 'Fin'], ['normal', 'Normal'], ['epais', 'Épais']], o.lw, v => set('lw', v))),
          sec('Pointe des flèches', seg([['stealth', '➤ Effilée'], ['latex', '▶ Pleine'], ['simple', '→ Simple']], o.tip, v => set('tip', v))),
          sec('Couleur des tensions', swatches(o.cu, k => set('cu', k))),
          sec('Couleur des courants', swatches(o.ci, k => set('ci', k))),
          sec('Comment faire',
            tip('<ul><li><b>Poser</b> : choisissez un composant à gauche, puis <b>glissez</b> d\'une borne à l\'autre. Un simple clic sur un fil l\'y insère.</li>'
              + '<li><b>Relier</b> : survolez un composant et tirez depuis un de ses <b>ronds bleus</b>, ou prenez l\'outil Fil (<kbd>F</kbd>).</li>'
              + '<li><b>Nommer</b> : double-clic sur un composant.</li>'
              + '<li><b>Tension, courant</b> : sélectionnez un composant, puis cochez la flèche voulue ici.</li>'
              + '<li><b>Déplacer</b> : glissez, les fils suivent (<kbd>Alt</kbd> : sans eux).</li>'
              + '<li><kbd>Espace</kbd> tourne, <kbd>Suppr</kbd> supprime, <kbd>Ctrl</kbd>+<kbd>Z</kbd> annule. <kbd>Ctrl</kbd> en posant garde l\'outil.</li></ul>')));
        return;
      }
      if (l.length > 1) {
        side.append(L.h('div', { class: 'sbe-title' }, L.h('b', { text: l.length + ' éléments sélectionnés' })), colorSec(l),
          sec('Regrouper', btn('⬚  Encadrer la sélection', () => {
            const bb = CQ.bounds({ els: l });
            act(() => {
              const x0 = CQ.snap(bb[0] - 0.75), x1 = CQ.snap(bb[2] + 0.75), y0 = CQ.snap(bb[1] - 0.75), y1 = CQ.snap(bb[3] + 0.75);
              const b = mk('boite', { x: (x0 + x1) / 2, y: (y0 + y1) / 2 });
              Object.assign(b, { w: x1 - x0, h: y1 - y0, cadre: true });
              sel = new Set([b.id]);
            });
            if (focusField) focusField();
          }, 'wide', 'Cadre en pointillés avec un titre (dipôle équivalent, générateur réel…)')), tail());
        return;
      }
      const e = l[0], T = CQ.TYPES[e.t], id = e.id;
      const obj = (k, mode) => e[k] || (e[k] = { latex: '', mode: mode || 'm' });
      side.append(L.h('div', { class: 'sbe-title' }, L.h('span', { class: 'sbe-ic cqe-ic' }, iconOf(e.t)), L.h('b', { text: T.n })));
      if (e.t === 'ten') {
        side.append(sec('Nom de la tension', contentField(obj('lab'), id + ':lab', { main: true }), sideSeg(e.ls === 'b' ? 'b' : 'h', v => act(() => { e.ls = v; }))),
          sec('Sens', btn('⇄  Inverser la flèche', () => swapEnds([e]), 'wide')), tip('La pointe indique le point de potentiel V<sub>1</sub>, l\'autre bout V<sub>2</sub> : u = V<sub>1</sub> − V<sub>2</sub>.'));
      } else if (T.k === 'bi') {
        if (T.txt) side.append(sec('Dans le symbole', contentField(obj('txt', 't'), id + ':txt', { main: e.t === 'dip' || e.t === 'gen', rows: 1 }), e.t === 'gen' ? chk('Signal sinusoïdal (~)', e.sin, flag(e, 'sin')) : null));
        if (e.t === 'int') side.append(sec('Position', seg([[false, 'Ouvert'], [true, 'Fermé']], !!e.ferme, flag(e, 'ferme'))));
        if (e.t !== 'fil') side.append(sec('Nom ou valeur', contentField(obj('lab'), id + ':lab', { main: !focusField }), sideSeg(e.ls === 'b' ? 'b' : 'h', v => act(() => { e.ls = v; }))));
        // Tension aux bornes
        if (e.t !== 'fil') {
          const us = e.u && (e.u.s || (e.ls === 'b' ? 'h' : 'b'));
          side.append(sec('Tension', chk('Flèche de tension', e.u, v => act(() => {
            if (!v) { delete e.u; return; }
            const n = e.lab && e.lab.mode !== 't' ? String(e.lab.latex || '').split('=')[0].trim() : '';
            e.u = { latex: n && !T.gen ? 'u_{' + n + '}' : 'u', mode: 'm' };
          })), ...(e.u ? [contentField(e.u, id + ':u', { only: true, small: true }), sideSeg(us, v => act(() => { e.u.s = v; })), btn('⇄  Inverser la flèche', () => act(() => { if (e.u.inv) delete e.u.inv; else e.u.inv = true; }), 'wide',
            T.gen ? 'Par défaut : convention générateur' : 'Par défaut : convention récepteur (flèche opposée au courant)')] : [])));
        }
        side.append(sec('Courant', chk('Flèche de courant', e.i, v => act(() => { if (v) e.i = { latex: 'i', mode: 'm' }; else delete e.i; })), ...(e.i ? [contentField(e.i, id + ':i', { only: true, small: true, main: e.t === 'fil' }),
          e.t === 'fil' ? null : seg([['a', 'Avant le composant'], ['b', 'Après']], e.i.p === 'b' ? 'b' : 'a', v => act(() => { if (v === 'b') e.i.p = 'b'; else delete e.i.p; })),
          sideSeg(e.i.s === 'b' ? 'b' : 'h', v => act(() => { e.i.s = v; })), btn('⇄  Inverser la flèche', () => act(() => { if (e.i.inv) delete e.i.inv; else e.i.inv = true; }), 'wide')] : [])));
        if (e.t === 'fil') side.append(sec('Trait', chk('En pointillés', e.dash, flag(e, 'dash'))));
        else {
          side.append(sec('Symbole',
            T.bn ? chk('Nommer les bornes (' + T.bn.join(', ') + ')', e.bornes, flag(e, 'bornes')) : null,
            T.gen || e.t === 'dip' ? chk('Signes + et −', e.pm, flag(e, 'pm')) : null,
            btn('⇄  Retourner le composant', () => swapEnds([e]), 'wide', 'Échange ses deux bornes (sens d\'une diode, pôles d\'une pile…)'),
            T.v && T.v[0] !== T.v[1] ? btn('⇅  Symétrie', () => flag(e, 'fl')(!e.fl), 'wide', 'Dessine les flèches ou le levier de l\'autre côté') : null,
            (() => {
              const s = L.h('select', { title: 'Garde la place, le nom et les flèches' }, ...Object.keys(CQ.TYPES).filter(k => CQ.TYPES[k].k === 'bi' && k !== 'ten' && k !== 'fil').map(k => { const o = L.h('option', { value: k, text: CQ.TYPES[k].n }); if (k === e.t) o.selected = true; return o; }));
              s.onchange = () => act(() => {
                const was = T, N = CQ.TYPES[s.value];
                e.t = s.value;
                if (N.txt) e.txt = { latex: N.txt, mode: N.mode || 'm' }; else delete e.txt;
                if (N.lab && (!e.lab || !e.lab.latex || e.lab.latex.replace(/_.*/, '') === (was.lab || '').replace(/_.*/, ''))) { delete e.lab; e.lab = { latex: freeName(N.lab), mode: 'm' }; }
                ['sin', 'ferme', 'fl', 'bornes'].forEach(k => delete e[k]);
              });
              return L.h('div', { class: 'sbe-row' }, L.h('span', { class: 'sbe-lab', text: 'Type' }), s);
            })()));
        }
      } else if (e.t === 'noeud' || e.t === 'borne' || e.t === 'voie') {
        side.append(sec(e.t === 'voie' ? 'Nom de la voie' : 'Nom du point', contentField(obj('lab', T.mode), id + ':lab', { main: true, ph: 'ex. EA0' })),
          sec(e.t === 'voie' ? 'Direction de la flèche' : 'Place du nom', dirPad(e, d => act(() => { e.dir = d; }))),
          e.t === 'noeud' ? sec('Point', chk('Dessiner le point', e.dot !== false, v => act(() => { if (v) delete e.dot; else e.dot = false; }))) : null);
      } else if (e.t === 'masse' || e.t === 'terre') side.append(sec('Orientation', dirPad(e, d => act(() => { e.dir = d; }))));
      else if (e.t === 'txt') side.append(sec('Texte', contentField(obj('lab', 't'), id + ':lab', { main: true, ph: 'Votre texte' })));
      else if (e.t === 'maille') side.append(sec('Nom de la maille', contentField(obj('lab'), id + ':lab', { main: true, small: true })), sec('Sens', seg([[false, '↻ Horaire'], [true, '↺ Trigonométrique']], !!e.inv, flag(e, 'inv'))));
      else if (e.t === 'boite') {
        side.append(sec(e.cadre ? 'Titre du cadre' : 'Texte', contentField(obj('lab', 't'), id + ':lab', { main: true, ph: 'ex. Générateur réel' })),
          sec('Aspect', seg([[false, 'Boîte pleine'], [true, 'Cadre en pointillés']], !!e.cadre, flag(e, 'cadre')), tip('Tirez ses coins pour l\'ajuster. Les fils peuvent arriver sur son bord.')));
      } else if (e.t === 'ali') {
        side.append(sec('Entrées', seg([[false, '− en haut'], [true, '+ en haut']], !!e.inv, flag(e, 'inv'))), sec('Symbole', seg([[false, '▭ Rectangle'], [true, '▷ Triangle']], !!e.tri, flag(e, 'tri')), chk('Sortie à gauche', e.fl, flag(e, 'fl'))),
          sec('Nom', contentField(obj('lab'), id + ':lab', { main: true, small: true })));
      }
      side.append(colorSec([e]), tail());
    }

    /* ---------- Barre et palette ---------- */
    CQ.CATS.forEach(([c, name]) => {
      pal.append(L.h('div', { class: 'sbe-pal-h', text: name }), L.h('div', { class: 'cqe-grid' }, Object.keys(CQ.TYPES).filter(t => CQ.TYPES[t].cat === c).map(t => {
        const T = CQ.TYPES[t];
        return L.h('button', { class: 'sbe-palb cqe-palb', 'data-t': t, title: (T.tip || T.n) + (t === 'fil' ? ' (touche F)' : ''), onclick: () => { setTool(t); stage.focus({ preventScroll: true }); } }, L.h('span', { class: 'cqe-sym' }, iconOf(t)), L.h('span', { text: T.n }));
      })));
    });
    const zoomLab = L.h('span', { class: 'sbe-zoom-v', text: '100 %' });
    const tb = (text, title, on, need) => L.h('button', { class: 'sbe-tb', title, 'data-need': need || null, onclick: on, text });
    bar.append(
      L.h('button', { class: 'sbe-tb accent', title: 'RC, RLC, pont diviseur, ALI, carte d\'acquisition…', text: '▦ Modèles', onclick: () => { if (tplBox.hidden) showTemplates(); else tplBox.hidden = true; } }),
      L.h('span', { class: 'sbe-sep' }),
      tb('↶', 'Annuler (Ctrl+Z)', doUndo, 'undo'), tb('↷', 'Rétablir (Ctrl+Y)', doRedo, 'redo'),
      L.h('span', { class: 'sbe-sep' }),
      tb('⟳ Tourner', 'Quart de tour (Espace)', rotateSel, 'sel'), tb('Dupliquer', 'Dupliquer la sélection (Ctrl+D)', duplicate, 'sel'), tb('Supprimer', 'Supprimer la sélection (Suppr)', removeSel, 'sel'),
      L.h('span', { class: 'sbe-flex' }),
      tb('−', 'Réduire (Ctrl + molette)', () => setZoom(zoom / 1.2)), zoomLab, tb('+', 'Agrandir (Ctrl + molette)', () => setZoom(zoom * 1.2)),
      tb('⤢ Ajuster', 'Voir tout le circuit', fit));

    /* ---------- Ouverture ---------- */
    const valider = c => {
      leaveField();
      cq = CQ.normalize(copy(cq));   // copie propre : sans champs indéfinis
      cq.els.forEach(e => ['lab', 'txt'].forEach(k => { if (e[k] && !String(e[k].latex || '').trim()) delete e[k]; }));
      saved = true;
      const f = block && L.find(App.doc, block.id);
      if (f) {
        f.block.cq = cq;
        CQ.sync(f.block, meta);
        c(); App.commit(); App.render();
      } else {
        const nb = CQ.sync(L.newBlock('tikz', { cq, code: '', scale: 1, caption: '', capMode: 'none' }), meta);
        c();
        if (onDone) onDone(nb);
      }
      // module « Circuits électriques » : un circuit créé ou modifié compte comme une utilisation (droit de noter)
      if ((dirty || !block) && L.Modules && L.Modules.used) L.Modules.used('circuit');
    };
    const dlg = L.modal({
      title: block ? 'Modifier le circuit' : 'Nouveau circuit électrique', body: root, wide: true, cls: 'sbe-modal',
      foot: [{ text: 'Annuler', onClick: c => c() }, { text: block ? 'Valider' : 'Insérer le circuit', cls: 'primary', onClick: valider }],
      onClose: () => { document.removeEventListener('keydown', onKey, true); if (raf) cancelAnimationFrame(raf); },
      // Échap : sort d'abord du champ, abandonne le geste ou l'outil en cours, désélectionne ; ensuite seulement ferme
      onEscape: () => {
        const a = document.activeElement;
        if (!tplBox.hidden && cq.els.length) { tplBox.hidden = true; return true; }
        if (a && a !== stage && root.contains(a) && a.closest('input, textarea, select, math-field')) { leaveField(); return true; }
        if (drag) { const d = drag; drag = null; if (d.moved && (d.k === 'move' || d.k === 'end')) { doUndo(); redo.pop(); } else drawDyn(); return true; }
        if (pend) { pend = null; drawDyn(); status(); return true; }
        if (tool) { setTool(tool); return true; }
        if (sel.size) { select([]); return true; }
        return false;
      },
      guard: () => saved || !dirty || confirm('Fermer sans garder les modifications du circuit ?'),
    });
    refresh(); renderSide();
    // la fenêtre doit être affichée pour connaître la taille de la zone de dessin
    requestAnimationFrame(() => { fit(); if (!block) showTemplates(); stage.focus({ preventScroll: true }); });
    return dlg;
  };
})();
