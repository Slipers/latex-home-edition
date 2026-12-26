/* Utilitaires partagés — espace de noms global L */
window.L = window.L || {};

/* Où tourne l'éditeur : application de bureau (lheDesktop), serveur local de
   développement (node server.js), fichier index.html ouvert tel quel, ou version web
   hébergée sur GitHub Pages (L.WEB : https://slipers.github.io/latex-home-edition/) */
L.SITE = 'https://slipers.github.io/latex-home-edition/';
L.APP_URL = 'https://github.com/Slipers/latex-home-edition/releases/latest';
L.WEB = !window.lheDesktop && /^https?:$/.test(location.protocol) && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

L.uid = (p = 'b') => p + Math.random().toString(36).slice(2, 9);

L.$ = (sel, root = document) => root.querySelector(sel);
L.$$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

L.h = function (tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return el;
};

L.escHtml = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* Macros produites par MathLive : définies aussi dans le préambule LaTeX exporté */
L.KATEX_MACROS = {
  '\\exponentialE': '\\mathrm{e}',
  '\\imaginaryI': '\\mathrm{i}',
  '\\imaginaryJ': '\\mathrm{j}',
  '\\differentialD': '\\mathrm{d}',
  '\\capitalDifferentialD': '\\mathrm{D}',
  '\\placeholder': '\\square',
  '\\doubleprime': '\\prime\\prime',
  '\\tripleprime': '\\prime\\prime\\prime',
};

/* Un même document redessine souvent les mêmes formules (repagination
   complète à chaque pause de frappe) : on met en cache le rendu KaTeX,
   pur et déterministe, pour que ça reste fluide même avec beaucoup de
   formules. Taille bornée pour ne pas grossir indéfiniment. */
const KATEX_CACHE = new Map();
const KATEX_CACHE_MAX = 1000;
L.katex = function (latex, display = false) {
  if (!window.katex) return L.escHtml(latex);
  const key = (display ? '1|' : '0|') + latex;
  const hit = KATEX_CACHE.get(key);
  if (hit !== undefined) return hit;
  let out;
  try {
    out = katex.renderToString(latex || '', {
      displayMode: display, throwOnError: false, strict: 'ignore', trust: false,
      macros: Object.assign({}, L.KATEX_MACROS),
    });
  } catch (e) {
    out = '<span class="math-err">' + L.escHtml(latex) + '</span>';
  }
  if (KATEX_CACHE.size >= KATEX_CACHE_MAX) KATEX_CACHE.delete(KATEX_CACHE.keys().next().value);
  KATEX_CACHE.set(key, out);
  return out;
};

/* Nettoie le LaTeX renvoyé par l'éditeur visuel */
L.cleanLatex = s => String(s || '')
  .replace(/\\placeholder(\[[^\]]*\])?\{\}/g, '')
  // Primes et opérateurs tels que MathLive les écrit : f^{\doubleprime} → f'', \operatorname{\mathrm{Vect}} → \operatorname{Vect}
  .replace(/\^\{\\(prime|doubleprime|tripleprime)\}/g, (m, p) => "'".repeat(p === 'prime' ? 1 : p === 'doubleprime' ? 2 : 3))
  .replace(/\\operatorname\{\\mathrm\{([^{}]*)\}\}/g, '\\operatorname{$1}')
  .replace(/^\s+|\s+$/g, '');

/* Équation multi-lignes : on enveloppe dans aligned si besoin */
L.displayLatex = function (latex) {
  const s = latex || '';
  if (/\\\\/.test(s) && !/\\begin\{/.test(s)) return '\\begin{aligned}' + s + '\\end{aligned}';
  return s;
};

L.debounce = function (fn, ms) {
  let t;
  return function (...a) { clearTimeout(t); t = setTimeout(() => fn.apply(this, a), ms); };
};

/* Petites icônes vectorielles de l'interface (trait, 16 px, couleur du texte) */
L.ICONS = {
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  down: '<path d="M12 5v14M18 13l-6 6-6-6"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
  foldL: '<path d="M11 17l-5-5 5-5M18 17l-5-5 5-5"/>',
  foldR: '<path d="M13 17l5-5-5-5M6 17l5-5-5-5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  outline: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  sliders: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  grid: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 20a6.5 6.5 0 0 0-2.5-5.1"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1.2 1.2"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M4 7l8 6 8-6"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  bolt: '<path d="M13 2.5L4.5 13.5H12l-1 8 8.5-11H12z"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.3-4.5L4 8.5M4 4v4.5h4.5M4 13a8 8 0 0 0 14.3 4.5l1.7-2M20 20v-4.5h-4.5"/>',
  pin: '<path d="M12 21v-6M7 4h10l-1.5 5 3 3.5h-13l3-3.5z"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18M10.6 5.6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-2.9 3.7M6.6 6.6C3.9 8.3 2.5 12 2.5 12S6 18.5 12 18.5a9.4 9.4 0 0 0 4.4-1.1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  cloud: '<path d="M7 18.5a4.5 4.5 0 0 1-.6-9 6 6 0 0 1 11.5 1.5 4 4 0 0 1-.4 7.5z"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10"/>',
  send: '<path d="M21 3L10 14M21 3l-7 18-4-7-7-4z"/>',
  shield: '<path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.6-7.5 9.5-4.3-.9-7.5-4.9-7.5-9.5V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  dots: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  // Barre d'outils et ses menus
  newdoc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M12 11.5v6M9 14.5h6"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  save: '<path d="M5 3.5h11L20.5 8v11a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5z"/><path d="M7.5 20.5V14h9v6.5M8 3.5V8h6.5V3.5"/>',
  undo: '<path d="M8.5 5L4 9.5 8.5 14"/><path d="M4 9.5h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  redo: '<path d="M15.5 5L20 9.5 15.5 14"/><path d="M20 9.5H9.5a5.5 5.5 0 0 0 0 11H13"/>',
  code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5"/>',
  alignJ: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  alignL: '<path d="M4 6h16M4 12h10M4 18h13"/>',
  alignC: '<path d="M4 6h16M7 12h10M5.5 18h13"/>',
  alignR: '<path d="M4 6h16M10 12h10M7 18h13"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  rtag: '<path d="M20 5v14M4 12h12M12 8l4 4-4 4"/>',
  hfill: '<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/>',
  bookmark: '<path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4.5L6 20V5a1 1 0 0 1 1-1z"/>',
  quote: '<path d="M9.5 7C6.2 7.6 4.5 9.8 4.5 13.2V17h5v-5H6.7M19.5 7c-3.3.6-5 2.8-5 6.2V17h5v-5h-2.8"/>',
  page: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8.8 3v18M5 7.5h14"/>',
  share: '<circle cx="6" cy="12" r="2.6"/><circle cx="17.5" cy="5.5" r="2.6"/><circle cx="17.5" cy="18.5" r="2.6"/><path d="M8.3 10.8l6.9-4M8.3 13.2l6.9 4"/>',
  puzzle: '<path d="M9.5 4.5a2 2 0 1 1 4 0V6H17a1 1 0 0 1 1 1v3.5h1.5a2 2 0 1 1 0 4H18V18a1 1 0 0 1-1 1h-3.5v-1.5a2 2 0 1 0-4 0V19H6a1 1 0 0 1-1-1v-3.5h1.5a2 2 0 1 0 0-4H5V7a1 1 0 0 1 1-1h3.5z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.3 9.3a2.8 2.8 0 1 1 4.2 2.5c-1 .6-1.5 1.1-1.5 2.2M12 17h.01"/>',
  chev: '<path d="M7 10l5 5 5-5"/>',
  archive: '<path d="M4 8h16v11a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19zM3 4h18v4H3zM10 12.5h4"/>',
  cpge: '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2.5h7.5A2.5 2.5 0 0 1 21 10v7.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/><path d="M12 17v-5.5M9.6 13.6L12 11.2l2.4 2.4"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',
  import: '<path d="M12 4v10M8 10.5l4 4 4-4M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  pdfin: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M12 11.5v6M9.5 15l2.5 2.5 2.5-2.5"/>',
  compare: '<rect x="3.5" y="4.5" width="7" height="15" rx="1.5"/><rect x="13.5" y="4.5" width="7" height="15" rx="1.5"/>',
  window: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M3.5 9.5h17"/>',
  userplus: '<circle cx="10" cy="8" r="4"/><path d="M2.5 21a7.5 7.5 0 0 1 12.5-5.5M18 14v6M15 17h6"/>',
};
L.svg = function (name, size = 16) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size);
  s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2');
  s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = L.ICONS[name] || '';
  return s;
};

L.download = function (name, data, type = 'application/octet-stream') {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
};

L.slug = s => (String(s || 'document').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'document').slice(0, 60);

L.toast = function (msg, kind = '') {
  let box = L.$('#toasts');
  if (!box) box = document.body.appendChild(L.h('div', { id: 'toasts', role: 'status', 'aria-live': 'polite' }));
  const live = Array.from(box.children).filter(x => !x._out);
  const drop = t => { if (t._out) return; t._out = true; clearTimeout(t._t); t.classList.remove('show'); setTimeout(() => t.remove(), 260); };
  // Le même message ne s'empile pas : il reste simplement affiché plus longtemps
  let t = live.find(x => x._msg === msg);
  if (!t) {
    live.slice(0, Math.max(0, live.length - 2)).forEach(drop);   // trois messages au plus
    t = L.h('div', { class: 'toast ' + kind, text: msg });
    t._msg = msg;
    t.onclick = () => drop(t);
    box.appendChild(t);
    requestAnimationFrame(() => t.classList.add('show'));
  }
  clearTimeout(t._t);
  // (un long message laisse le temps d'être lu)
  t._t = setTimeout(() => drop(t), Math.min(7000, 2200 + String(msg).length * 28));
};
/* Copie dans le presse-papiers, avec un message dans tous les cas */
L.copyText = async function (text, ok) {
  try { await navigator.clipboard.writeText(text); L.toast(ok || 'Copié'); return true; }
  catch (e) {
    // Presse-papiers refusé (fenêtre sans le focus, navigateur ancien) : copie classique
    const ta = L.h('textarea', { style: { position: 'fixed', left: '-9999px', top: '0' } }); ta.value = text;
    document.body.appendChild(ta); ta.select();
    let done = false;
    try { done = document.execCommand('copy'); } catch (x) { done = false; }
    ta.remove();
    L.toast(done ? (ok || 'Copié') : 'Copie impossible : sélectionnez le texte et faites Ctrl+C.', done ? '' : 'err');
    return done;
  }
};

L.store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
};

L.todayFr = function (lang = 'fr') {
  const d = new Date();
  return d.toLocaleDateString(lang === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
};

L.roman = function (n) {
  if (!(n > 0)) return String(n);   // 0 ou négatif : pas d'écriture romaine
  // (jusqu'à M : 40 = xl, 90 = xc… comme \roman en LaTeX)
  const m = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']];
  let r = '';
  for (const [v, s] of m) while (n >= v) { r += s; n -= v; }
  return r;
};
L.alpha = n => n > 0 ? String.fromCharCode(96 + ((n - 1) % 26) + 1) : String(n);

/* Lecture d'une image locale, redimensionnée pour garder le projet léger */
L.readImage = function (file, max = 1800) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onerror = reject;
    fr.onload = () => {
      if (file.type === 'image/svg+xml' || file.type === 'image/gif') return resolve(fr.result);
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        if (k === 1 && fr.result.length < 1.5e6) return resolve(fr.result);
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        const ctx = c.getContext('2d');
        const png = file.type === 'image/png';
        if (!png) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
        ctx.drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL(png ? 'image/png' : 'image/jpeg', 0.9));
      };
      img.onerror = reject;
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
};
