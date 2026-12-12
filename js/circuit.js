/* Circuits électriques (physique, SI) : dipôles, fils, masses, appareils de mesure, ALI.
   Même principe que les schémas-blocs : le circuit est un petit modèle traduit en TikZ ;
   dans le document, c'est un bloc « tikz » ordinaire (aperçu, PDF et export LaTeX inchangés,
   sans paquet circuitikz) qui garde son modèle dans b.cq pour rester modifiable à la souris
   (éditeur : js/circuit-ui.js).

   Modèle (coordonnées en cm, axe y vers le haut, comme TikZ) : { v, els, opts }
     els : { id, t, … } ; t = clé de TYPES, de trois sortes
       bi    deux bornes a: [x, y], b: [x, y]   fils, dipôles, flèche de tension libre
             lab { latex, mode }                nom ou valeur ; ls = côté ('b' : dessous / à gauche)
             u { latex, inv, s }                flèche de tension
             i { latex, inv, s, p }             flèche de courant (p = 'b' : du côté de la borne b)
             txt { latex, mode }                texte dans le symbole (GBF, A, V, D…)
             pm, bornes, sin, ferme, fl         signes + −, bornes A/COM, ~, interrupteur fermé, miroir
       pt    un point x, y (dir = orientation)  nœud, borne, masse, terre, voie de mesure
       lib   un élément posé librement x, y     texte, sens de maille, boîte (w, h), ALI
     Convention : le courant va de a vers b. La tension est fléchée en convention récepteur
     (pointe du côté de a), sauf pour les générateurs, dont la borne + est b.
     mode : 'm' formule, 't' texte */
(function () {
  const GRID = 0.5, EPS = 1e-6;
  const DEF = { lw: 'normal', font: 'small', tip: 'stealth', res: 'eu', dots: 'auto', cu: '', ci: '' };
  const LW = { fin: 0.5, normal: 0.7, epais: 1 };
  const TIPS = { stealth: 'stealth', latex: 'latex', simple: 'to' };
  const FONT = { normal: [1, 'normalsize'], small: [0.9, 'small'], footnotesize: [0.8, 'footnotesize'], scriptsize: [0.7, 'scriptsize'] };
  const FSMALL = { normal: 'footnotesize', small: 'scriptsize', footnotesize: 'scriptsize', scriptsize: 'tiny' };
  const COLS = { rouge: 'red!85!black', bleu: 'blue!80!black', vert: 'green!50!black', orange: 'orange!90!black', violet: 'violet', gris: 'gray' };
  const DIRS = { e: [1, 0], ne: [1, 1], n: [0, 1], nw: [-1, 1], w: [-1, 0], sw: [-1, -1], s: [0, -1], se: [1, -1] };

  const snap = (v, g) => { const r = Math.round(v / (g || GRID)) * (g || GRID); return Math.abs(r) < EPS ? 0 : r; };
  const r2 = v => { const r = Math.round(v * 100) / 100; return String(Object.is(r, -0) ? 0 : r); };
  const same = (p, q) => Math.abs(p[0] - q[0]) < EPS && Math.abs(p[1] - q[1]) < EPS;
  const key = p => r2(p[0]) + ',' + r2(p[1]);
  const up = (v, g) => Math.ceil(v / g - 1e-9) * g;

  /* ---------- Symboles ----------
     Dessinés autour de (0,0), la borne a à gauche et la borne b à droite.
     h : demi-longueur du symbole ; v : débords [vers y < 0, vers y > 0] ; p : tracés [options, chemin] */
  const RECT = ['', '(-0.6,-0.2) rectangle (0.6,0.2)'];
  const ZIG = ['line join=round', '(-0.6,0) -- (-0.5,0.2) -- (-0.3,-0.2) -- (-0.1,0.2) -- (0.1,-0.2) -- (0.3,0.2) -- (0.5,-0.2) -- (0.6,0)'];
  const res = o => o.res === 'us' ? ZIG : RECT;
  const DIODE = [['', '(-0.25,0.25) -- (-0.25,-0.25) -- (0.25,0) -- cycle'], ['line width=1.2pt', '(0.25,0.25) -- (0.25,-0.25)']];
  const ring = r => ['', '(0,0) circle (' + r2(r) + ')'];
  const TYPES = {
    fil: { k: 'bi', n: 'Fil', cat: 'fils', h: 0, v: [0, 0], p: () => [] },
    noeud: { k: 'pt', n: 'Nœud', cat: 'fils', tip: 'Point de jonction, avec son nom (A, B…)', dir: 'ne', lab: 'A' },
    borne: { k: 'pt', n: 'Borne', cat: 'fils', tip: 'Petit rond : borne libre du circuit', dir: 'w', lab: '' },
    masse: { k: 'pt', n: 'Masse', cat: 'fils', dir: 's' },
    terre: { k: 'pt', n: 'Terre', cat: 'fils', dir: 's' },
    voie: { k: 'pt', n: 'Voie', cat: 'fils', tip: 'Voie d\'oscilloscope ou de carte d\'acquisition (EA0, Y1…)', dir: 'ne', lab: 'EA0', mode: 't' },

    res: { k: 'bi', n: 'Résistance', cat: 'dip', lab: 'R', h: 0.6, v: [0.2, 0.2], p: o => [res(o)] },
    rhe: { k: 'bi', n: 'R variable', cat: 'dip', lab: 'R', tip: 'Résistance variable, rhéostat, boîte à décades', h: 0.6, v: [0.42, 0.42], p: o => [res(o), ['->', '(-0.5,-0.42) -- (0.5,0.42)']] },
    cond: { k: 'bi', n: 'Condensateur', cat: 'dip', lab: 'C', h: 0.09, v: [0.38, 0.38], p: () => [['line width=1.2pt', '(-0.09,-0.38) -- (-0.09,0.38) (0.09,-0.38) -- (0.09,0.38)']] },
    bob: { k: 'bi', n: 'Bobine', cat: 'dip', lab: 'L', h: 0.6, v: [0.05, 0.16], p: () => [['', '(-0.6,0) arc (180:0:0.15) arc (180:0:0.15) arc (180:0:0.15) arc (180:0:0.15)']] },
    dip: { k: 'bi', n: 'Dipôle', cat: 'dip', tip: 'Dipôle quelconque : rectangle avec un texte (D, Z, Alim. stab.…)', txt: 'D', mode: 'm', box: true, h: 0.6, v: [0.25, 0.25], p: (o, b) => [['', '(' + r2(-b.h) + ',' + r2(-b.v[0]) + ') rectangle (' + r2(b.h) + ',' + r2(b.v[1]) + ')']] },
    lampe: { k: 'bi', n: 'Lampe', cat: 'dip', h: 0.35, v: [0.35, 0.35], p: () => [ring(0.35), ['', '(45:0.35) -- (225:0.35) (135:0.35) -- (315:0.35)']] },
    mot: { k: 'bi', n: 'Moteur', cat: 'dip', txt: 'M', mode: 't', bold: true, r: 0.35, p: (o, b) => [ring(b.h)] },
    fus: { k: 'bi', n: 'Fusible', cat: 'dip', h: 0.45, v: [0.15, 0.15], p: () => [['', '(-0.45,-0.15) rectangle (0.45,0.15) (-0.45,0) -- (0.45,0)']] },

    gen: { k: 'bi', n: 'GBF', cat: 'gen', gen: true, tip: 'Générateur : cercle avec un texte (GBF, G…)', txt: 'GBF', mode: 't', r: 0.45, p: (o, b) => [ring(b.h)] },
    pile: { k: 'bi', n: 'Pile', cat: 'gen', gen: true, lab: 'E', h: 0.09, v: [0.4, 0.4], p: () => [['line width=1.8pt', '(-0.09,-0.18) -- (-0.09,0.18)'], ['', '(0.09,-0.4) -- (0.09,0.4)']] },
    gent: { k: 'bi', n: 'Source de tension', cat: 'gen', gen: true, lab: 'E', tip: 'Source idéale de tension', h: 0.4, v: [0.4, 0.4], p: () => [ring(0.4), ['', '(-0.4,0) -- (0.4,0)']] },
    geni: { k: 'bi', n: 'Source de courant', cat: 'gen', gen: true, lab: 'I_0', tip: 'Source idéale de courant', h: 0.4, v: [0.4, 0.4], p: () => [ring(0.4), ['', '(0,-0.4) -- (0,0.4)']] },

    amp: { k: 'bi', n: 'Ampèremètre', cat: 'mes', txt: 'A', mode: 't', bold: true, r: 0.35, bn: ['A', 'COM'], p: (o, b) => [ring(b.h)] },
    volt: { k: 'bi', n: 'Voltmètre', cat: 'mes', txt: 'V', mode: 't', bold: true, r: 0.35, bn: ['V', 'COM'], p: (o, b) => [ring(b.h)] },
    ohm: { k: 'bi', n: 'Ohmmètre', cat: 'mes', txt: '\\Omega', mode: 'm', bold: true, r: 0.35, bn: ['Ω', 'COM'], p: (o, b) => [ring(b.h)] },

    int: { k: 'bi', n: 'Interrupteur', cat: 'semi', lab: 'K', h: 0.35, v: [0.06, 0.36], p: (o, b, e) => [['', e.ferme ? '(-0.35,0) -- (0.35,0)' : '(-0.35,0) -- (0.28,0.36)'], ['fill', '(-0.35,0) circle (0.045) (0.35,0) circle (0.045)']] },
    dio: { k: 'bi', n: 'Diode', cat: 'semi', h: 0.25, v: [0.25, 0.25], p: () => DIODE },
    led: { k: 'bi', n: 'DEL', cat: 'semi', tip: 'Diode électroluminescente', h: 0.25, v: [0.25, 0.75], p: () => DIODE.concat([['->', '(-0.12,0.35) -- (0.12,0.75)'], ['->', '(0.16,0.35) -- (0.4,0.75)']]) },
    phd: { k: 'bi', n: 'Photodiode', cat: 'semi', h: 0.25, v: [0.25, 0.75], p: () => DIODE.concat([['->', '(0.12,0.75) -- (-0.12,0.35)'], ['->', '(0.4,0.75) -- (0.16,0.35)']]) },
    zen: { k: 'bi', n: 'Diode Zener', cat: 'semi', h: 0.25, v: [0.3, 0.3], p: () => [DIODE[0], ['line width=1.2pt', '(0.13,0.3) -- (0.25,0.25) -- (0.25,-0.25) -- (0.37,-0.3)']] },
    ldr: { k: 'bi', n: 'Photorésistance', cat: 'semi', lab: 'R', h: 0.6, v: [0.2, 0.75], p: o => [res(o), ['->', '(0,0.75) -- (-0.24,0.3)'], ['->', '(0.32,0.75) -- (0.08,0.3)']] },
    ctn: { k: 'bi', n: 'Thermistance', cat: 'semi', lab: 'R', tip: 'Thermistance (CTN ou CTP)', h: 0.6, v: [0.4, 0.4], p: o => [res(o), ['', '(-0.65,-0.4) -- (-0.42,-0.4) -- (0.42,0.4)']] },
    ali: { k: 'lib', n: 'ALI', cat: 'semi', tip: 'Amplificateur linéaire intégré (amplificateur opérationnel)' },

    ten: { k: 'bi', n: 'Tension', cat: 'ann', deco: true, tip: 'Flèche de tension entre deux points quelconques', lab: 'u', h: 0, v: [0, 0], p: () => [] },
    maille: { k: 'lib', n: 'Sens de maille', cat: 'ann', deco: true, tip: 'Flèche tournante au milieu d\'une maille', lab: '' },
    txt: { k: 'lib', n: 'Texte', cat: 'ann', deco: true, lab: '', mode: 't' },
    boite: { k: 'lib', n: 'Boîte', cat: 'ann', deco: true, tip: 'Rectangle avec un texte, ou cadre autour d\'une partie du circuit', lab: '', mode: 't' },
  };
  const CATS = [['fils', 'Fils et points'], ['dip', 'Dipôles'], ['gen', 'Générateurs'], ['mes', 'Mesure'], ['semi', 'Composants'], ['ann', 'Annotations']];
  const isBi = e => TYPES[e.t].k === 'bi';
  const opt = cq => Object.assign({}, DEF, cq && cq.opts);

  /* ---------- Textes ---------- */
  const SIZES = new Map();
  const content = o => o ? L.SB.content(o) : '';
  function textSize(text, fontPt, fs) {
    if (!text || !L.TikZ) return { w: 0, h: 0 };
    const k = fontPt + '|' + fs + '|' + text;
    let v = SIZES.get(k);
    if (!v) {
      v = L.TikZ.textSize(text, fontPt, fs);
      if (SIZES.size > 800) SIZES.clear();
      if (v.w > 0) SIZES.set(k, v);
    }
    return v;
  }
  /* Contexte de dessin : réglages, taille du texte, échelle du bloc. À petite échelle le texte
     ne rétrécit pas : les symboles qui en contiennent s'agrandissent d'autant. */
  function ctxOf(cq, fontPt, scale) {
    const o = opt(cq), fs = (FONT[o.font] || FONT.small)[0], sc = Math.max(0.2, +scale || 1);
    return { o, sc, size: (t, k) => { const s = textSize(t, fontPt || 10.95, fs * (k || 1)); return { w: s.w / sc, h: s.h / sc }; } };
  }

  /* ---------- Géométrie d'un élément à deux bornes ---------- */
  function geo(e, cx) {
    const T = TYPES[e.t], dx = e.b[0] - e.a[0], dy = e.b[1] - e.a[1], len = Math.hypot(dx, dy);
    const u = len > EPS ? [dx / len, dy / len] : [1, 0], y = [-u[1], u[0]];
    // côté « + » : au-dessus, ou à droite pour un élément vertical
    const n = y[1] < -EPS || (Math.abs(y[1]) < EPS && y[0] < 0) ? [-y[0], -y[1]] : y;
    let h = T.h || 0, v = (T.v || [0, 0]).slice();
    if (T.r) {
      const t = cx.size(content(e.txt));
      h = Math.max(T.r, up(Math.hypot(t.w / 2, t.h * 0.2) + 0.06, 0.05));
      if (e.sin) h = Math.max(h, 0.5, t.w ? up(Math.hypot(t.w / 2, 0.3 / cx.sc) + 0.04, 0.05) : 0);
      v = [h, h];
    } else if (T.box) {
      const t = cx.size(content(e.txt)), W = t.w + 0.25, H = t.h + 0.2, ax = Math.abs(u[0]), ay = Math.abs(u[1]);
      h = Math.max(T.h, up((ax * W + ay * H) / 2, 0.05));
      const q = Math.max(T.v[0], up((ay * W + ax * H) / 2, 0.05));
      v = [q, q];
    }
    if (e.fl) v.reverse();
    const k = h > 0 && len < 2 * h + 0.1 ? Math.max(0.25, (len - 0.1) / (2 * h)) : 1;   // dipôle trop court : symbole réduit
    const c = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2];
    const at = (s, d) => [c[0] + u[0] * s + n[0] * (d || 0), c[1] + u[1] * s + n[1] * (d || 0)];
    const ext = s => k * ((y[0] * n[0] + y[1] * n[1]) * s > 0 ? v[1] : v[0]);   // débord du côté s (+1 ou −1)
    return { len, u, n, c, h: h * k, v, k, at, ext, ang: Math.atan2(dy, dx) * 180 / Math.PI, body: { h, v } };
  }
  // Bornes électriques d'un élément (les annotations n'en ont pas)
  const ALI_PINS = e => { const m = e.fl ? -1 : 1; return [[e.x - 1.5 * m, e.y + 0.5], [e.x - 1.5 * m, e.y - 0.5], [e.x + 1.5 * m, e.y]]; };
  function pins(e) {
    const T = TYPES[e.t];
    if (T.deco) return [];
    if (T.k === 'bi') return [e.a, e.b];
    return e.t === 'ali' ? ALI_PINS(e) : [[e.x, e.y]];
  }
  // p est-il à l'intérieur du segment [a, b] (bouts exclus) ?
  function inside(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
    if (l < EPS) return false;
    const s = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l, d = Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / l;
    return d < 1e-4 && s > 1e-4 && s < l - 1e-4;
  }
  // Points où se rejoignent au moins trois conducteurs : un point noir y est dessiné
  function junctions(cq) {
    const m = new Map(), skip = new Set();
    cq.els.forEach(e => {
      if (e.t === 'noeud' || e.t === 'borne') { skip.add(key([e.x, e.y])); }
      if (e.t !== 'noeud') pins(e).forEach(p => { const k = key(p), x = m.get(k) || { p, n: 0 }; x.n++; m.set(k, x); });
    });
    const bis = cq.els.filter(e => isBi(e) && !TYPES[e.t].deco);
    m.forEach(x => bis.forEach(e => {
      if (!inside(x.p, e.a, e.b)) return;
      const c = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2];
      if (e.t === 'fil' || Math.hypot(x.p[0] - c[0], x.p[1] - c[1]) > (TYPES[e.t].h || TYPES[e.t].r || 0) + 0.05) x.n += 2;
    }));
    return [...m.entries()].filter(([k, x]) => x.n >= 3 && !skip.has(k)).map(([, x]) => x.p);
  }

  /* ---------- Code TikZ ---------- */
  const PLACE = ['right', 'above right', 'above', 'above left', 'left', 'below left', 'below', 'below right'];
  // Place d'un texte posé contre un point, dans la direction (dx, dy)
  const place = (dx, dy) => PLACE[((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8];
  // Fils simples mis bout à bout : un seul tracé, coins nets, code plus court
  function chains(ws) {
    const left = new Set(ws), ends = new Map(), out = [];
    ws.forEach(w => [w.a, w.b].forEach(p => { const k = key(p); if (!ends.has(k)) ends.set(k, []); ends.get(k).push(w); }));
    const next = p => { const l = ends.get(key(p)); if (l.length !== 2) return null; const w = l.find(x => left.has(x)); if (!w) return null; left.delete(w); return same(w.a, p) ? w.b : w.a; };
    ws.forEach(w => {
      if (!left.has(w)) return;
      left.delete(w);
      const path = [w.a, w.b];
      for (let q; (q = next(path[path.length - 1]));) path.push(q);
      for (let q; (q = next(path[0]));) path.unshift(q);
      out.push(path);
    });
    return out;
  }
  function toTikz(cq, fontPt, scale) {
    const cx = ctxOf(cq, fontPt, scale), o = cx.o, wires = [], parts = [], notes = [];
    const P = p => '(' + r2(p[0]) + ',' + r2(p[1]) + ')';
    const opts = l => { l = l.filter(Boolean); return l.length ? '[' + l.join(', ') + ']' : ''; };
    const col = e => COLS[e.col] || '';
    const multi = t => / \\\\ /.test(t) ? 'align=center' : '';
    const label = (list, p, pl, t, c, more) => { if (t) list.push('  \\node' + opts([pl, c, more, multi(t)]) + ' at ' + P(p) + ' {' + t + '};'); };
    const fsm = 'font=\\' + (FSMALL[o.font] || 'scriptsize');

    // Fils ordinaires : regroupés en tracés continus ; fils colorés, pointillés ou fléchés : à part
    chains(cq.els.filter(e => e.t === 'fil' && !e.col && !e.dash)).forEach(p => {
      const closed = p.length > 3 && same(p[0], p[p.length - 1]);
      wires.push('  \\draw ' + (closed ? p.slice(0, -1) : p).map(P).join(' -- ') + (closed ? ' -- cycle' : '') + ';');
    });

    cq.els.forEach(e => {
      const T = TYPES[e.t], c = col(e);
      if (T.k === 'bi') {
        const g = geo(e, cx), ls = e.ls === 'b' ? -1 : 1;
        if (e.t === 'ten') {
          const tc = c || COLS[o.cu] || '', mid = g.at(0), t = content(e.lab);
          notes.push('  \\draw' + opts(['->', tc]) + ' ' + P(e.a) + ' -- ' + P(e.b) + ';');
          label(notes, mid, place(g.n[0] * ls, g.n[1] * ls), t, tc);
          return;
        }
        if (e.t === 'fil') {
          if (e.col || e.dash) wires.push('  \\draw' + opts([c, e.dash ? 'dashed' : '']) + ' ' + P(e.a) + ' -- ' + P(e.b) + ';');
        } else {
          if (g.len > 2 * g.h + 0.02) parts.push('  \\draw' + opts([c]) + ' ' + P(e.a) + ' -- ' + P(g.at(-g.h)) + ' ' + P(g.at(g.h)) + ' -- ' + P(e.b) + ';');
          const tr = ['shift={' + P(g.c) + '}', Math.abs(g.ang) > 1e-3 ? 'rotate=' + r2(g.ang) : '', e.fl ? 'yscale=-1' : '', g.k < 1 ? 'scale=' + r2(g.k) : ''];
          T.p(o, g.body, e).forEach(([op, path]) => parts.push('  \\draw' + opts([...tr, c, op]) + ' ' + path + ';'));
          const tx = content(e.txt);
          if (tx || e.sin) {
            const sh = e.sin ? 0.13 / cx.sc : 0;
            label(parts, [g.c[0], g.c[1] + (tx ? sh : 0)], '', tx, c, 'inner sep=0pt' + (T.bold ? ', font=\\' + (FONT[o.font] || FONT.small)[1] + '\\bfseries' : ''));
            if (e.sin) parts.push('  \\draw' + opts(['shift={' + P([g.c[0], g.c[1] - (tx ? 0.22 / cx.sc : 0)]) + '}', c]) + ' (-0.2,0) .. controls (-0.1,0.22) and (-0.06,0.16) .. (0,0) .. controls (0.06,-0.16) and (0.1,-0.22) .. (0.2,0);');
          }
        }
        const lab = content(e.lab), us = e.u ? (e.u.s ? (e.u.s === 'b' ? -1 : 1) : -ls) : 0;
        const vt = Math.abs(g.n[0]);   // 1 : élément vertical (textes sur le côté)
        if (lab) label(notes, g.at(0, ls * (g.ext(ls) + 0.04)), place(g.n[0] * ls, g.n[1] * ls), lab, c);
        // Signes + et − ou noms des bornes, contre le symbole, à l'opposé du nom
        const mark = (t, s, small) => {
          const d = -ls, q = g.at(s * (g.h + 0.05), d * 0.05), dir = [g.u[0] * s + g.n[0] * d, g.u[1] * s + g.n[1] * d];
          label(notes, q, place(dir[0], dir[1]), t, c, 'inner sep=1.5pt' + (small ? ', ' + fsm : ''));
        };
        if (e.pm) { mark('$+$', T.gen ? 1 : -1); mark('$-$', T.gen ? -1 : 1); }
        else if (e.bornes && T.bn) { mark(T.bn[0] === 'Ω' ? '$\\Omega$' : T.bn[0], -1, true); mark(T.bn[1], 1, true); }
        if (e.u) {
          const uc = COLS[o.cu] || c, sameSide = us === ls && lab, t = sameSide ? cx.size(lab) : null;
          const clear = (e.pm || e.bornes) && us === -ls ? 0.5 / cx.sc : 0;
          const d = us * Math.max(g.ext(us) + (t ? 0.2 + vt * t.w + (1 - vt) * t.h : 0.25), clear);
          const l = Math.max(0.35, Math.min(g.len / 2 - 0.05, Math.max(g.h + 0.2, 0.6))), s = (T.gen ? 1 : -1) * (e.u.inv ? -1 : 1);
          notes.push('  \\draw' + opts(['->', uc]) + ' ' + P(g.at(-s * l, d)) + ' -- ' + P(g.at(s * l, d)) + ';');
          label(notes, g.at(0, d + us * 0.05), place(g.n[0] * us, g.n[1] * us), content(e.u), uc);
        }
        if (e.i) {
          const ic = COLS[o.ci] || c, is = e.i.s === 'b' ? -1 : 1, s = e.i.inv ? -1 : 1;
          // au milieu du fil ; plus loin du symbole s'il porte des signes ou des noms de bornes
          const m = e.t === 'fil' ? 0 : (e.i.p === 'b' ? 1 : -1) * (e.pm || e.bornes ? Math.max(g.len / 2 - 0.3, (g.h + g.len / 2) / 2) : (g.h + g.len / 2) / 2);
          notes.push('  \\draw' + opts(['->', ic]) + ' ' + P(g.at(m - s * 0.15)) + ' -- ' + P(g.at(m + s * 0.13)) + ';');
          label(notes, g.at(m, is * 0.07), place(g.n[0] * is, g.n[1] * is), content(e.i), ic);
        }
        return;
      }
      const p = [e.x, e.y], d = DIRS[e.dir || T.dir] || DIRS.s, dl = Math.hypot(d[0], d[1]), dn = [d[0] / dl, d[1] / dl];
      const rot = { s: 0, e: 90, n: 180, w: 270 }[e.dir || 's'] || 0, sh = ['shift={' + P(p) + '}', rot ? 'rotate=' + rot : ''];
      if (e.t === 'noeud') {
        if (e.dot !== false) parts.push('  \\fill' + opts([c]) + ' ' + P(p) + ' circle (1.8pt);');
        label(notes, [p[0] + dn[0] * 0.03, p[1] + dn[1] * 0.03], place(d[0], d[1]), content(e.lab), c);
      } else if (e.t === 'borne') {
        parts.push('  \\draw' + opts([c, 'fill=white']) + ' ' + P(p) + ' circle (0.06);');
        label(notes, [p[0] + dn[0] * 0.07, p[1] + dn[1] * 0.07], place(d[0], d[1]), content(e.lab), c);
      } else if (e.t === 'masse') {
        parts.push('  \\draw' + opts([...sh, c]) + ' (0,0) -- (0,-0.35) (-0.28,-0.35) -- (0.28,-0.35) (-0.18,-0.35) -- (-0.3,-0.55) (0.04,-0.35) -- (-0.08,-0.55) (0.26,-0.35) -- (0.14,-0.55);');
      } else if (e.t === 'terre') {
        parts.push('  \\draw' + opts([...sh, c]) + ' (0,0) -- (0,-0.35) (-0.3,-0.35) -- (0.3,-0.35) (-0.19,-0.45) -- (0.19,-0.45) (-0.08,-0.55) -- (0.08,-0.55);');
      } else if (e.t === 'voie') {
        const q = [p[0] + dn[0] * 0.7, p[1] + dn[1] * 0.7];
        parts.push('  \\draw' + opts(['->', c]) + ' ' + P(p) + ' -- ' + P(q) + ';');
        label(notes, q, place(d[0], d[1]), content(e.lab), c);
      } else if (e.t === 'txt') label(notes, p, '', content(e.lab), c);
      else if (e.t === 'maille') {
        notes.push('  \\draw' + opts(['->', 'shift={' + P(p) + '}', c]) + (e.inv ? ' (-30:0.42) arc (-30:240:0.42);' : ' (210:0.42) arc (210:-60:0.42);'));
        label(notes, p, '', content(e.lab), c, 'inner sep=0pt');
      } else if (e.t === 'boite') {
        const b = boxOf(e), t = content(e.lab), q = P([b[0], b[1]]) + ' rectangle ' + P([b[2], b[3]]) + ';';
        if (e.cadre) { notes.push('  \\draw' + opts(['dashed', c]) + ' ' + q); label(notes, [b[0], b[3]], 'above right', t, c); }
        else { parts.push('  \\draw' + opts([c, 'fill=white']) + ' ' + q); label(parts, p, '', t, c); }
      } else if (e.t === 'ali') {
        const m = e.fl ? -1 : 1, X = (x, y) => P([p[0] + x * m, p[1] + y]);
        parts.push('  \\draw' + opts([c]) + ' ' + X(-1.5, 0.5) + ' -- ' + X(-0.9, 0.5) + ' ' + X(-1.5, -0.5) + ' -- ' + X(-0.9, -0.5) + ' ' + X(0.9, 0) + ' -- ' + X(1.5, 0) + ';');
        parts.push('  \\draw' + opts([c]) + ' ' + (e.tri ? X(-0.9, 1) + ' -- ' + X(-0.9, -1) + ' -- ' + X(0.9, 0) + ' -- cycle;' : X(-0.9, -0.9) + ' rectangle ' + X(0.9, 0.9) + ';'));
        const s = e.inv ? ['+', '-'] : ['-', '+'];
        s.forEach((t, i) => label(parts, [p[0] - 0.68 * m, p[1] + (i ? -0.5 : 0.5)], '', '$' + t + '$', c, 'inner sep=0pt'));
        if (!e.tri) label(parts, [p[0] + 0.28 * m, p[1] + 0.62], '', e.fl ? '$\\infty\\,\\triangleleft$' : '$\\triangleright\\,\\infty$', c, 'inner sep=0pt, ' + fsm);
        label(notes, [p[0], p[1] - (e.tri ? 0.75 : 0.92)], 'below', content(e.lab), c);
      }
    });
    if (o.dots !== 'non') { const j = junctions(cq); if (j.length) parts.push('  \\fill ' + j.map(p => P(p) + ' circle (1.8pt)').join(' ') + ';'); }

    const head = ['>=' + (TIPS[o.tip] || 'stealth'), 'line width=' + (LW[o.lw] || 0.7) + 'pt', 'line cap=round', 'every node/.style={inner sep=2pt, font=\\' + (FONT[o.font] || FONT.small)[1] + '}'];
    const out = ['\\begin{tikzpicture}[' + head.join(', ') + ']'];
    [['Fils', wires], ['Composants', parts], ['Noms, tensions et courants', notes]].forEach(([t, l]) => { if (l.length) out.push('  % ' + t, ...l); });
    out.push('\\end{tikzpicture}');
    return out.join('\n');
  }

  /* ---------- Opérations sur le circuit ---------- */
  const boxOf = e => [e.x - e.w / 2, e.y - e.h / 2, e.x + e.w / 2, e.y + e.h / 2];
  // Points qui situent un élément (accrochage, sélection au rectangle, cadrage)
  function pointsOf(e) {
    if (isBi(e)) return [e.a, e.b];
    if (e.t === 'boite') { const b = boxOf(e); return [[b[0], b[1]], [b[2], b[3]]]; }
    if (e.t === 'ali') return ALI_PINS(e).concat([[e.x, e.y + 1], [e.x, e.y - 1]]);
    return [[e.x, e.y]];
  }
  function bounds(cq) {
    let bb = null;
    cq.els.forEach(e => pointsOf(e).forEach(([x, y]) => { bb = bb ? [Math.min(bb[0], x), Math.min(bb[1], y), Math.max(bb[2], x), Math.max(bb[3], y)] : [x, y, x, y]; }));
    return bb;
  }
  function shiftEl(e, dx, dy) {
    if (isBi(e)) { e.a = [e.a[0] + dx, e.a[1] + dy]; e.b = [e.b[0] + dx, e.b[1] + dy]; } else { e.x += dx; e.y += dy; }
  }
  // Ramène le circuit près de l'origine (coordonnées positives et lisibles dans le code exporté)
  function normalize(cq) {
    const bb = bounds(cq);
    if (bb) { const dx = -snap(bb[0]), dy = -snap(bb[1]); cq.els.forEach(e => shiftEl(e, dx, dy)); }
    return cq;
  }
  function newId(cq) {
    const used = new Set(cq.els.map(e => e.id));
    let k = cq.els.length + 1;
    while (used.has('e' + k)) k++;
    return 'e' + k;
  }
  const aligned = (p, q) => Math.abs(p[0] - q[0]) < EPS || Math.abs(p[1] - q[1]) < EPS;
  // Fil de p à q : droit, ou en équerre (horizontal d'abord si h) ; renvoie les fils ajoutés
  function addWire(cq, p, q, h, props) {
    if (same(p, q)) return [];
    const m = h ? [q[0], p[1]] : [p[0], q[1]];
    return (aligned(p, q) || h === null ? [[p, q]] : [[p, m], [m, q]]).map(([a, b]) => {
      const w = Object.assign({ id: newId(cq), t: 'fil', a: a.slice(), b: b.slice() }, props);
      cq.els.push(w);
      return w;
    });
  }
  // Deux segments portés par la même droite : abscisses du second le long du premier, sinon null
  function along(a, b, p, q) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < EPS) return null;
    const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const f = r => [(r[0] - a[0]) * u[0] + (r[1] - a[1]) * u[1], Math.abs((r[0] - a[0]) * u[1] - (r[1] - a[1]) * u[0])];
    const s = f(p), t = f(q);
    return s[1] < 1e-4 && t[1] < 1e-4 ? { l, u, s: Math.min(s[0], t[0]), t: Math.max(s[0], t[0]) } : null;
  }
  // Un dipôle posé sur un fil : le fil s'ouvre pour le laisser passer
  function carve(cq, e) {
    if (!isBi(e) || e.t === 'fil' || TYPES[e.t].deco) return;
    cq.els.filter(w => w.t === 'fil').forEach(w => {
      const r = along(w.a, w.b, e.a, e.b);
      if (!r || r.t < EPS || r.s > r.l - EPS) return;
      const a = w.a, at = s => [a[0] + r.u[0] * s, a[1] + r.u[1] * s], end = w.b;
      const l = r.s > EPS, rr = r.t < r.l - EPS;
      if (l) w.b = at(r.s);
      if (rr) { if (l) cq.els.push(Object.assign({}, w, { id: newId(cq), a: at(r.t), b: end }, w.i ? { i: undefined } : {})); else w.a = at(r.t); }
      if (!l && !rr) cq.els.splice(cq.els.indexOf(w), 1);
    });
  }
  // Fils de longueur nulle retirés, fils superposés ou bout à bout réunis
  function tidy(cq) {
    cq.els = cq.els.filter(e => !isBi(e) || !same(e.a, e.b));
    const look = w => (w.col || '') + '|' + !!w.dash;
    for (let again = true; again;) {
      again = false;
      const ws = cq.els.filter(e => e.t === 'fil');
      for (let i = 0; i < ws.length && !again; i++) for (let j = i + 1; j < ws.length && !again; j++) {
        const v = ws[i], w = ws[j];
        if (look(v) !== look(w) || (v.i && w.i)) continue;
        const r = along(v.a, v.b, w.a, w.b);
        if (!r || r.s > r.l + EPS || r.t < -EPS) continue;
        const touch = Math.abs(r.s - r.l) < EPS ? v.b : Math.abs(r.t) < EPS ? v.a : null;
        // bout à bout : réunis seulement si rien d'autre n'arrive en ce point
        if (touch && cq.els.some(e => e !== v && e !== w && pins(e).some(p => same(p, touch)))) continue;
        const a = v.a, s = Math.min(0, r.s), t = Math.max(r.l, r.t), A = [a[0] + r.u[0] * s, a[1] + r.u[1] * s], B = [a[0] + r.u[0] * t, a[1] + r.u[1] * t];
        // un bout qui touchait un autre fil en son milieu doit rester un bout : sans lui, simple croisement
        if ([v.a, v.b, w.a, w.b].some(p => inside(p, A, B) && cq.els.some(e => e !== v && e !== w && isBi(e) && !TYPES[e.t].deco && inside(p, e.a, e.b))
          && !cq.els.some(e => e !== v && e !== w && pins(e).some(q => same(p, q))))) continue;
        v.a = A; v.b = B;
        if (w.i) v.i = w.i;
        cq.els.splice(cq.els.indexOf(w), 1);
        again = true;
      }
    }
    return cq;
  }
  // Longueur minimale d'un dipôle : son symbole et un bout de fil de chaque côté
  const minLen = t => Math.max(1, up(2 * (TYPES[t].h || TYPES[t].r || 0.3) + 0.2, GRID));
  /* Un dipôle poussé le long de son axe contre un élément fixe : le fil qui les relie reviendrait
     sur lui ; il se raccourcit donc contre son voisin. Renvoie false s'il n'y a plus la place. */
  function settle(cq, c) {
    for (let k = 0; k < 8; k++) {
      let r = null;
      const w = cq.els.find(x => {
        if (x.t !== 'fil') return false;
        r = along(c.a, c.b, x.a, x.b);
        return r && Math.min(r.t, r.l) - Math.max(r.s, 0) > EPS && [x.a, x.b].some(p => same(p, c.a) || same(p, c.b));
      });
      if (!w) return true;
      const e = same(w.a, c.a) || same(w.b, c.a) ? 'a' : 'b', far = same(w.a, c[e]) ? w.b : w.a, left = e === 'a' ? r.l - r.t : r.s;
      if (left < Math.min(minLen(c.t), r.l) - EPS || cq.els.some(x => x !== w && x !== c && (pins(x).some(p => same(p, c[e])) || (x.t === 'fil' && inside(c[e], x.a, x.b))))) return false;
      c[e] = far.slice();
      cq.els.splice(cq.els.indexOf(w), 1);
    }
    return true;
  }
  /* Déplace des éléments ; les fils attachés suivent, en restant à angle droit.
     base : circuit de départ (copié), ids : éléments déplacés, free : sans rien entraîner.
     Renvoie le nouveau circuit, ou null si le déplacement couperait une connexion. */
  function move(base, ids, dx, dy, free) {
    const cq = JSON.parse(JSON.stringify(base)), mv = new Set(ids);
    const P = [];   // bornes des éléments déplacés, avant le déplacement
    const addPins = e => pins(e).forEach(p => { if (!P.some(q => same(p, q))) P.push(p.slice()); });
    cq.els.forEach(e => { if (mv.has(e.id)) addPins(e); });
    // un fil tendu entre deux éléments déplacés se déplace avec eux
    if (!free) cq.els.forEach(e => { if (e.t === 'fil' && !mv.has(e.id) && P.some(p => same(p, e.a)) && P.some(p => same(p, e.b))) mv.add(e.id); });
    // un élément fixe branché au milieu d'un fil déplacé reste relié à ce fil
    const T = [];
    cq.els.forEach(w => { if (mv.has(w.id) && w.t === 'fil') cq.els.forEach(e => { if (!mv.has(e.id)) pins(e).forEach(p => { if (inside(p, w.a, w.b) && !P.concat(T.map(x => x.p)).some(q => same(p, q))) T.push({ p: p.slice(), w }); }); }); });
    cq.els.forEach(e => { if (mv.has(e.id)) shiftEl(e, dx, dy); });
    if (free || (!dx && !dy)) return cq;
    T.forEach(x => { if (!inside(x.p, x.w.a, x.w.b) && !same(x.p, x.w.a) && !same(x.p, x.w.b)) P.push(x.p); });
    P.forEach(p => {
      const q = [p[0] + dx, p[1] + dy], rest = cq.els.filter(e => !mv.has(e.id));
      const at = rest.filter(e => pins(e).some(r => same(r, p))), on = rest.filter(e => e.t === 'fil' && inside(p, e.a, e.b));
      if (!at.length && !on.length) return;
      if (at.length === 1 && !on.length && at[0].t === 'fil') {
        const w = at[0], e = same(w.a, p) ? 'a' : 'b', o = w[e === 'a' ? 'b' : 'a'];
        const hz = Math.abs(p[1] - o[1]) < EPS, vt = Math.abs(p[0] - o[0]) < EPS;
        if (aligned(o, q) || (!hz && !vt)) { w[e] = q; return; }
        const m = hz ? [q[0], o[1]] : [o[0], q[1]];
        w[e] = m;
        addWire(cq, m, q, null).forEach(x => mv.add(x.id));
      } else addWire(cq, p, q, Math.abs(dx) >= Math.abs(dy)).forEach(x => mv.add(x.id));
    });
    cq.els = cq.els.filter(e => !isBi(e) || !same(e.a, e.b));
    const own = new Set(ids), moved = cq.els.filter(e => own.has(e.id) && isBi(e) && e.t !== 'fil' && !TYPES[e.t].deco);
    return moved.every(e => settle(cq, e)) ? cq : null;
  }
  const ROT = ['n', 'nw', 'w', 'sw', 's', 'se', 'e', 'ne'];
  // Quart de tour (sens direct) autour de c
  function rotate(e, c) {
    const R = p => [c[0] - (p[1] - c[1]), c[1] + (p[0] - c[0])];
    if (isBi(e)) { e.a = R(e.a); e.b = R(e.b); return; }
    [e.x, e.y] = R([e.x, e.y]);
    if (e.t === 'boite') [e.w, e.h] = [e.h, e.w];
    if (TYPES[e.t].k === 'pt') e.dir = ROT[(ROT.indexOf(e.dir || TYPES[e.t].dir) + 2) % 8];
  }

  // Retire ce qui ne peut pas être dessiné (document abîmé ou fabriqué à la main)
  function repair(cq) {
    cq = cq && typeof cq === 'object' ? cq : {};
    const num = v => (typeof v === 'number' && isFinite(v)) ? Math.max(-300, Math.min(300, v)) : 0;
    const pt = p => Array.isArray(p) && p.length === 2 ? [num(p[0]), num(p[1])] : null;
    const ids = new Set();
    cq.els = (Array.isArray(cq.els) ? cq.els : []).slice(0, 800).filter(e => e && typeof e === 'object' && /^[a-z]\w{0,11}$/i.test(e.id || '') && Object.prototype.hasOwnProperty.call(TYPES, e.t) && !ids.has(e.id) && ids.add(e.id));
    cq.els = cq.els.filter(e => {
      if (isBi(e)) { e.a = pt(e.a); e.b = pt(e.b); if (!e.a || !e.b || same(e.a, e.b)) return false; } else { e.x = num(e.x); e.y = num(e.y); }
      if (e.t === 'boite') { e.w = Math.max(0.5, Math.abs(num(e.w)) || 2); e.h = Math.max(0.5, Math.abs(num(e.h)) || 1); }
      if (e.dir !== undefined && !DIRS[e.dir]) delete e.dir;
      ['lab', 'u', 'i', 'txt'].forEach(k => {
        if (e[k] === undefined) return;
        if (!e[k] || typeof e[k] !== 'object') { delete e[k]; return; }
        e[k].latex = String(e[k].latex === undefined || e[k].latex === null ? '' : e[k].latex).slice(0, 400);
      });
      return true;
    });
    cq.opts = cq.opts && typeof cq.opts === 'object' ? cq.opts : {};
    cq.v = 1;
    return cq;
  }

  /* ---------- Circuits prêts à l'emploi ---------- */
  const M = latex => ({ latex, mode: 'm' }), TX = latex => ({ latex, mode: 't' });
  const bi = (t, ax, ay, bx, by, x) => {
    const T = TYPES[t];
    return Object.assign({ t, a: [ax, ay], b: [bx, by] }, T.txt ? { txt: { latex: T.txt, mode: T.mode } } : {}, x);
  };
  const pt = (t, x, y, p) => Object.assign({ t, x, y }, p);
  const W = (...p) => p.slice(1).map((q, i) => ({ t: 'fil', a: p[i].slice(), b: q.slice() }));
  const build = (list, opts) => ({ v: 1, els: list.flat(4).map((e, i) => Object.assign({ id: 'e' + (i + 1) }, e)), opts: Object.assign({}, opts) });
  // Montage « ampèremètre et voltmètre » autour d'une photodiode ; courte ou longue dérivation
  const derivation = (x, longue) => [
    bi('gen', x, 0, x, 3.5), W([x, 3.5], longue ? [x + 3.5, 3.5] : [x + 0.5, 3.5]),
    longue ? [bi('amp', x + 3.5, 3.5, x + 3.5, 2), bi('dio', x + 3.5, 2, x + 3.5, 0, { u: { latex: 'U_p', mode: 'm', s: 'b' } })]
      : [bi('amp', x + 0.5, 3.5, x + 3.5, 3.5), bi('dio', x + 3.5, 3.5, x + 3.5, 0, { u: { latex: 'U_p', mode: 'm', s: 'b' }, i: { latex: 'I_d', mode: 'm' } })],
    W([x + 3.5, 3.5], [x + 5, 3.5]), bi('volt', x + 5, 3.5, x + 5, 0), W([x + 5, 0], [x + 3.5, 0]),
    bi('res', x + 3.5, 0, x, 0, { lab: M('R') }), pt('txt', x + 2.5, 4.5, { lab: TX(longue ? 'Longue dérivation' : 'Courte dérivation') })];
  const TEMPLATES = [
    { key: 'vide', name: 'Circuit vide', desc: 'Partir de zéro', make: () => build([]) },
    { key: 'rc', name: 'Circuit RC série', desc: 'Charge d\'un condensateur', make: () => build([
      bi('gent', 0, 0, 0, 3, { lab: M('E'), ls: 'b' }), bi('int', 0, 3, 2, 3, { lab: M('K') }),
      bi('res', 2, 3, 5, 3, { lab: M('R'), u: M('u_R'), i: M('i') }), bi('cond', 5, 3, 5, 0, { lab: M('C'), ls: 'b', u: M('u_C') }), W([5, 0], [0, 0])]) },
    { key: 'rl', name: 'Circuit RL série', desc: 'Établissement du courant dans une bobine', make: () => build([
      bi('gent', 0, 0, 0, 3, { lab: M('E'), ls: 'b' }), bi('int', 0, 3, 2, 3, { lab: M('K') }),
      bi('res', 2, 3, 5, 3, { lab: M('R'), u: M('u_R'), i: M('i') }), bi('bob', 5, 3, 5, 0, { lab: M('L'), ls: 'b', u: M('u_L') }), W([5, 0], [0, 0])]) },
    { key: 'rlc', name: 'Circuit RLC série', desc: 'Régime sinusoïdal forcé, deux voies de mesure', make: () => build([
      bi('gen', 0, 0, 0, 3, { sin: true, lab: M('e(t)'), ls: 'b' }), bi('res', 0, 3, 2.5, 3, { lab: M('R'), i: M('i') }), bi('bob', 2.5, 3, 5, 3, { lab: M('L') }),
      bi('cond', 5, 3, 5, 0, { lab: M('C'), ls: 'b', u: M('u_C') }), W([5, 0], [0, 0]), pt('masse', 0, 0), pt('voie', 5, 3, { lab: TX('Voie 2') }), pt('voie', 0, 3, { dir: 'nw', lab: TX('Voie 1') })]) },
    { key: 'diviseur', name: 'Pont diviseur de tension', desc: 'Deux résistances, sortie à vide', make: () => build([
      bi('gent', 0, 0, 0, 4, { lab: M('E'), ls: 'b' }), W([0, 4], [3, 4]), bi('res', 3, 4, 3, 2, { lab: M('R_1'), ls: 'b' }), bi('res', 3, 2, 3, 0, { lab: M('R_2'), ls: 'b' }),
      W([3, 2], [5, 2]), W([0, 0], [5, 0]), pt('borne', 5, 2), pt('borne', 5, 0), bi('ten', 5, 0.25, 5, 1.75, { lab: M('U_s') })]) },
    { key: 'mailles', name: 'Deux mailles', desc: 'Lois de Kirchhoff : nœuds, courants, sens de parcours', make: () => build([
      bi('gent', 0, 0, 0, 3, { lab: M('E_1'), ls: 'b' }), bi('res', 0, 3, 3, 3, { lab: M('R_1'), i: M('I_1') }), bi('res', 3, 3, 3, 0, { lab: M('R_3'), i: { latex: 'I_3', mode: 'm', s: 'b' } }),
      bi('res', 6, 3, 3, 3, { lab: M('R_2'), i: M('I_2') }), bi('gent', 6, 0, 6, 3, { lab: M('E_2') }), W([0, 0], [6, 0]),
      pt('noeud', 3, 3, { lab: M('A'), dir: 'n' }), pt('noeud', 3, 0, { lab: M('B'), dir: 's' }), pt('maille', 1.5, 1.5, { lab: M('1') }), pt('maille', 4.75, 1.5, { lab: M('2') })]) },
    { key: 'wheatstone', name: 'Pont de Wheatstone', desc: 'Mesure d\'une résistance inconnue', make: () => build([
      bi('res', 0, 2.5, 2.5, 5, { lab: M('P') }), bi('res', 2.5, 5, 5, 2.5, { lab: M('Q') }), bi('rhe', 0, 2.5, 2.5, 0, { lab: M('R'), ls: 'b' }), bi('res', 2.5, 0, 5, 2.5, { lab: M('X'), ls: 'b' }),
      bi('volt', 2.5, 5, 2.5, 0), W([0, 2.5], [-1, 2.5], [-1, -1.5], [1.5, -1.5]), bi('gent', 3.5, -1.5, 1.5, -1.5, { lab: M('E'), ls: 'b' }), W([3.5, -1.5], [6, -1.5], [6, 2.5], [5, 2.5])]) },
    { key: 'caracteristique', name: 'Caractéristique d\'une alimentation', desc: 'Ampèremètre, voltmètre et résistance variable', make: () => build([
      bi('dip', 2, 4, 2, 0, { txt: TX('Al.\nStab.'), pm: true, ls: 'b' }), W([2, 4], [0, 4]), bi('volt', 0, 4, 0, 0, { bornes: true }), W([0, 0], [2, 0]),
      Object.assign(W([2, 4], [3, 4])[0], { i: M('I') }), bi('amp', 3, 4, 6, 4, { bornes: true, ls: 'b' }), bi('rhe', 6, 4, 6, 0, { lab: M('R') }), W([6, 0], [2, 0])]) },
    { key: 'derivations', name: 'Courte et longue dérivation', desc: 'Les deux montages côte à côte', make: () => build([derivation(0, false), derivation(7, true)]) },
    { key: 'acquisition', name: 'Carte d\'acquisition', desc: 'Photodiode et résistance, voies EA0 et EA1', make: () => build([
      bi('gen', 0, 0, 0, 3.5, { sin: true }), W([0, 3.5], [5, 3.5]), bi('dio', 5, 3.5, 5, 0, { u: { latex: 'u_p', mode: 'm', s: 'h' } }), bi('res', 5, 0, 0, 0, { lab: M('R_p'), u: M('u_R') }),
      pt('masse', 0, 0), pt('voie', 0, 3.5, { dir: 'nw', lab: TX('EA0') }), pt('voie', 5, 0, { dir: 'e', lab: TX('EA1') })]) },
    { key: 'noninverseur', name: 'ALI : amplificateur non inverseur', desc: 'Gain 1 + R₂/R₁', make: () => build([
      pt('ali', 3.5, 3, { inv: true }), W([2, 2.5], [1.5, 2.5], [1.5, 1]), bi('res', 1.5, 1, 5.5, 1, { lab: M('R_2') }), W([5.5, 1], [5.5, 3], [5, 3]), W([5.5, 3], [6.5, 3]),
      bi('res', 1.5, 1, 1.5, -1, { lab: M('R_1'), ls: 'b' }), pt('masse', 1.5, -1), W([0, 3.5], [2, 3.5]), pt('borne', 0, 3.5, { lab: M('v_e') }), pt('borne', 6.5, 3, { dir: 'e', lab: M('v_s') })]) },
    { key: 'inverseur', name: 'ALI : amplificateur inverseur', desc: 'Gain −R₂/R₁', make: () => build([
      pt('ali', 4.5, 1), bi('res', 0, 1.5, 2.5, 1.5, { lab: M('R_1') }), W([2.5, 1.5], [3, 1.5]), W([2.5, 1.5], [2.5, 3]), bi('res', 2.5, 3, 6.5, 3, { lab: M('R_2') }), W([6.5, 3], [6.5, 1], [6, 1]),
      W([6.5, 1], [7.5, 1]), W([3, 0.5], [2.5, 0.5], [2.5, 0]), pt('masse', 2.5, 0), pt('borne', 0, 1.5, { lab: M('v_e') }), pt('borne', 7.5, 1, { dir: 'e', lab: M('v_s') })]) },
    { key: 'thevenin', name: 'Thévenin et Norton', desc: 'Les deux modèles équivalents d\'un générateur', make: () => build([
      bi('gent', 0, 0, 0, 3, { lab: M('E'), ls: 'b' }), bi('res', 0, 3, 3, 3, { lab: M('r'), i: { latex: 'I', mode: 'm', p: 'b' } }), W([0, 0], [3, 0]), pt('borne', 3, 3), pt('borne', 3, 0), bi('ten', 3, 0.25, 3, 2.75, { lab: M('U') }),
      pt('txt', 4.75, 1.5, { lab: M('\\Longleftrightarrow') }),
      bi('geni', 7, 0, 7, 3, { lab: M('I_N'), ls: 'b' }), W([7, 3], [8.5, 3]), W([7, 0], [10.5, 0]), bi('res', 8.5, 3, 8.5, 0, { lab: M('r') }),
      Object.assign(W([8.5, 3], [10.5, 3])[0], { i: M('I') }), pt('borne', 10.5, 3), pt('borne', 10.5, 0), bi('ten', 10.5, 0.25, 10.5, 2.75, { lab: M('U') })]) },
  ];

  /* ---------- Lien avec le document ---------- */
  const fontPtOf = meta => (L.TikZ && L.TikZ.fontPt) ? L.TikZ.fontPt(+(meta || {}).fontSize || 11) : 10.95;
  // Récrit le code TikZ du bloc à partir de son modèle (à refaire si la taille du bloc change)
  function sync(block, meta) {
    if (!block || !block.cq) return block;
    block.code = toTikz(block.cq, fontPtOf(meta), block.scale);
    return block;
  }
  L.newCircuit = function (key) {
    const t = TEMPLATES.find(x => x.key === key) || TEMPLATES[1];
    const meta = (window.App && App.doc && App.doc.meta) || {};
    return sync(L.newBlock('tikz', { cq: normalize(t.make()), code: '', scale: 1, caption: '', capMode: 'none' }), meta);
  };

  L.CQ = {
    GRID, DEF, DIRS, COLS, TYPES, CATS, TEMPLATES, snap, same, key, isBi, opt, content, ctxOf, geo, pins, inside, junctions, toTikz, boxOf, pointsOf, bounds, shiftEl, normalize,
    newId, aligned, addWire, along, carve, tidy, minLen, move, rotate, repair, sync, fontPtOf, bi, pt, clearSizes: () => SIZES.clear(),
  };
})();
