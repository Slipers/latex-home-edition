/* CPGefiles : ranger un document (PDF ou .lhe) dans le Google Drive de CPGefiles.

   CPGefiles est une application séparée, réservée à son propriétaire. Elle utilise les mêmes
   comptes que LaTeX Home Edition : la fonction « cpge-drive » du serveur ne donne un accès
   temporaire à Drive qu'à ce compte-là, et refuse tous les autres. La réponse est retenue ;
   sans accès, rien n'apparaît dans l'application.

   Seules des COPIES partent dans CPGefiles : un document en ligne ou partagé reste où il est,
   et les personnes invitées y gardent accès. */
(function () {
  const C = () => L.Cloud, D = () => L.Drive;
  const API = 'https://www.googleapis.com/drive/v3/files', UP = 'https://www.googleapis.com/upload/drive/v3/files';
  const DIR = 'application/vnd.google-apps.folder', FIELDS = 'id,name,parents,size,trashed,md5Checksum';
  const ACCESS = 'lhe-cpge', LINKS = 'lhe-cpge-liens', LAST = 'lhe-cpge-dossier', HOME = 'lhe-cpge-ouvert';
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const get = k => { try { return JSON.parse(L.store.get(k) || 'null'); } catch (e) { return null; } };
  const put = (k, v) => L.store.set(k, JSON.stringify(v));
  const fail = (code, text, status) => Object.assign(new Error(text), { code, status });

  const NET = 'Google Drive ne répond pas : vérifiez votre connexion internet, puis réessayez.';
  const TEXT = {
    CPGE_REFUS: 'Ce compte n\'a pas accès à CPGefiles.',
    CPGE_SESSION: 'Votre session a expiré : reconnectez-vous.',
    CPGE_CONFIG: 'CPGefiles n\'est pas encore relié à Google Drive.',
    CPGE_GOOGLE_EXPIRE: 'L\'accès de CPGefiles à Google Drive a expiré : reliez-le de nouveau depuis CPGefiles.',
    CPGE_GOOGLE: 'Google refuse l\'accès de CPGefiles à Google Drive : vérifiez sa configuration.',
    storageQuotaExceeded: 'Votre Google Drive est plein.',
    notFound: 'Ce fichier n\'existe plus dans CPGefiles.',
  };

  /* ---------- Accès (compte connecté → jeton temporaire) ---------- */
  let token = null, until = 0, tokenOf = '', asking = null, checked = '';
  const uid = () => (C() && C().available() && C().user() ? C().uid() : '');
  const granted = () => { const a = get(ACCESS); return !!(a && a.ok && uid() && a.uid === uid()); };
  async function ask() {
    const me = uid();
    if (!me) throw fail('CPGE_SESSION', 'Connectez-vous d\'abord avec votre compte.');
    const r = await C().client().functions.invoke('cpge-drive', { body: {} });
    if (r.error) {
      let code = '';
      try { code = (await r.error.context.json()).code || ''; } catch (e) { /* serveur injoignable */ }
      if (code === 'CPGE_REFUS') put(ACCESS, { uid: me, ok: false, at: Date.now() });
      throw fail(code || 'net', TEXT[code] || 'Le serveur de CPGefiles ne répond pas : vérifiez votre connexion internet.');
    }
    const d = typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
    if (!d || !d.jeton) throw fail('net', 'Le serveur de CPGefiles a donné une réponse inattendue.');
    token = d.jeton; tokenOf = me; until = Date.now() + ((d.duree || 600) - 120) * 1000;
    put(ACCESS, { uid: me, ok: true, at: Date.now() });
    return token;
  }
  const getToken = fresh => (!fresh && token && tokenOf === uid() && Date.now() < until ? Promise.resolve(token)
    : (asking = asking || ask().finally(() => { asking = null; })));
  // Demandé une seule fois par compte ; un refus est retenu un mois
  async function check() {
    const me = uid(), a = get(ACCESS);
    if (me && checked !== me && !(a && a.uid === me && (a.ok || Date.now() - a.at < 30 * 864e5))) {
      checked = me;
      try { await getToken(); } catch (e) { /* pas d'accès, ou hors ligne : nouvel essai au prochain démarrage */ }
    }
    paint();
  }
  function paint() { const b = L.$('#btnCpge'); if (b) b.hidden = !granted(); }

  /* ---------- Google Drive ---------- */
  async function call(url, o = {}) {
    let fresh = false;
    for (let i = 0; ; i++) {
      const t = await getToken(fresh); fresh = false;
      let r;
      try {
        r = await fetch(url, { method: o.method || 'GET', body: o.body ? JSON.stringify(o.body) : undefined,
          headers: Object.assign({ Authorization: 'Bearer ' + t }, o.body ? { 'Content-Type': 'application/json; charset=UTF-8' } : null, o.headers) });
      } catch (e) {
        if (i >= 2) throw fail('net', NET);
        await wait(600 * 2 ** i); continue;
      }
      if (r.ok) return r;
      if (r.status === 401 && i < 2) { fresh = true; continue; }
      const d = await r.json().catch(() => null), why = (((d && d.error && d.error.errors) || [])[0] || {}).reason || '';
      if (i < 3 && (r.status === 429 || r.status >= 500 || /ateLimitExceeded/.test(why))) { await wait(700 * 2 ** i); continue; }
      throw fail(why, TEXT[why] || 'Google Drive a répondu une erreur (' + r.status + ').', r.status);
    }
  }
  const json = async (url, params, o) => (await call(url + '?' + new URLSearchParams(params), o)).json();
  const meta = id => json(API + '/' + id, { fields: FIELDS });
  async function list(q, fields) {
    const out = []; let page = '';
    do {
      const d = await json(API, Object.assign({ q, pageSize: 1000, spaces: 'drive', fields: 'nextPageToken,files(' + fields + ')' }, page ? { pageToken: page } : null));
      out.push(...d.files); page = d.nextPageToken;
    } while (page);
    return out;
  }
  /* Envoi en une fois. « info » : nouveau fichier (nom, dossier) ; sinon nouvelle version de « id » */
  async function upload(id, info, blob) {
    if (info) id = (await json(API + '/generateIds', { count: 1, space: 'drive' })).ids[0];
    const r = await call(UP + (info ? '' : '/' + id) + '?' + new URLSearchParams({ uploadType: 'resumable', fields: FIELDS }), {
      method: info ? 'POST' : 'PATCH', body: info ? Object.assign({ id }, info) : {},
      headers: { 'X-Upload-Content-Type': blob.type, 'X-Upload-Content-Length': String(blob.size) },
    });
    const to = r.headers.get('Location');
    if (!to) throw fail('net', NET);
    let f = null;
    try {
      const p = await fetch(to, { method: 'PUT', body: blob });
      if (!p.ok) throw fail('envoi', 'Google Drive a refusé l\'envoi (' + p.status + ').', p.status);
      f = await p.json();
    } catch (e) {
      // Réponse perdue en route : le nouveau fichier est peut-être bien arrivé (son identifiant est connu)
      if (e.code || !info) throw e.code ? e : fail('net', NET);
      f = await meta(id).catch(() => { throw fail('net', NET); });
    }
    if (Number(f.size) !== blob.size) throw fail('net', 'L\'envoi a été coupé : réessayez.');
    return f;
  }

  /* ---------- Dossiers ---------- */
  let tree = null;
  async function folders(fresh) {
    if (tree && !fresh && tree.uid === uid() && Date.now() - tree.at < 60000) return tree;
    const all = await list('\'me\' in owners and trashed = false and mimeType = \'' + DIR + '\'', 'id,name,parents,appProperties');
    const prop = f => f.appProperties || {};
    const root = all.find(f => prop(f).cpge);
    if (!root) throw fail('racine', 'Ouvrez d\'abord CPGefiles : à son premier lancement, il crée ses dossiers dans votre Google Drive.');
    const byName = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' });
    const rank = f => (prop(f).ordre === undefined ? 99 : Number(prop(f).ordre));
    const kids = id => all.filter(f => (f.parents || [])[0] === id).sort((a, b) => rank(a) - rank(b) || byName.compare(a.name, b.name));
    const flat = [];
    const walk = (f, path, color) => {
      const c = prop(f).couleur || color, p = path.concat(f.name);
      flat.push({ id: f.id, name: f.name, path: p, color: c });
      if (p.length < 12) kids(f.id).forEach(k => walk(k, p, c));
    };
    kids(root.id).forEach(f => walk(f, [], ''));
    tree = { uid: uid(), at: Date.now(), root: root.id, flat };
    return tree;
  }
  const whereOf = (t, id) => (id === t.root ? 'Mes fichiers' : ((t.flat.find(f => f.id === id) || {}).path || []).join(' / '));
  // Un nouveau fichier ne remplace jamais un fichier du même nom : « nom (2).pdf »
  async function freeName(base, ext, dir) {
    const used = new Set((await list('\'' + dir + '\' in parents and trashed = false', 'name')).map(f => f.name.toLowerCase()));
    let n = base + ext;
    for (let i = 2; used.has(n.toLowerCase()); i++) n = base + ' (' + i + ')' + ext;
    return n;
  }

  /* ---------- Copies déjà rangées ----------
     Retenues par document et par format : l'envoi suivant met à jour le même fichier. */
  const EXT = { pdf: '.pdf', lhe: '.lhe' };
  let loose = { doc: null, of: {} };   // document pas encore enregistré : retenu tant qu'il est ouvert
  const looseOf = () => (loose.doc === App.doc ? loose : (loose = { doc: App.doc, of: {} })).of;
  const links = key => (key ? ((get(LINKS) || {})[uid()] || {})[key] || {} : looseOf());
  function keep(key, fmt, v) {
    if (!key) { looseOf()[fmt] = v; return; }
    const all = get(LINKS) || {}, mine = all[uid()] || (all[uid()] = {});
    mine[key] = Object.assign({}, mine[key], { [fmt]: v, at: Date.now() });
    const old = Object.keys(mine).sort((a, b) => mine[b].at - mine[a].at).slice(400);
    old.forEach(k => delete mine[k]);
    put(LINKS, all);
  }
  const clean = s => String(s || '').replace(/\.(lhe|json|pdf)$/i, '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '').slice(0, 150) || 'Sans titre';

  /* ---------- Documents ---------- */
  // Fichier ouvert depuis CPGefiles : sa copie de travail est déjà renvoyée par CPGefiles à chaque enregistrement
  const cpgeId = p => (/[\\/]CPGefiles[\\/]ouverts[\\/]([\w-]+)[\\/]/i.exec(p || '') || [])[1] || '';
  const copy = d => JSON.parse(JSON.stringify(d));
  function current() {
    App.commit();
    const s = L.Collab && L.Collab.active() && L.Collab.session(), f = !s && D() && D().linked() && D().link();
    return { current: true, shared: !!s, path: App.filePath, name: App.fileName || L.plain(App.doc.meta.title) || 'Sans titre',
      key: s ? 'live:' + s.id : f ? 'file:' + f.id : App.filePath ? 'pc:' + App.filePath : home ? 'cpge:' + home.id : '',
      get: async () => { App.commit(); return copy(App.doc); } };
  }
  const sourceOf = it => (it.kind === 'current' ? current() : {
    shared: it.shared, path: it.path, name: it.name, key: it.kind + ':' + (it.id || it.path),
    get: () => (it.kind === 'live' ? L.Collab.peekDoc(it.id) : it.kind === 'file' ? D().fetchDoc(it.id) : it.doc()),
  });
  const canPdf = () => !!(window.lheDesktop && lheDesktop.pdfBytes);
  async function pdfOf(doc, title) {
    const old = document.title, root = L.$('#printRoot');
    App._pdfBusy = true;
    try {
      await App.preparePrint(doc);
      document.title = L.plain(doc.meta.title) || title;   // titre inscrit dans le PDF
      const r = await lheDesktop.pdfBytes();
      if (!r || r.error) throw fail('pdf', 'Le PDF n\'a pas pu être créé' + (r && r.error ? ' : ' + r.error : '.'));
      return new Blob([r.data], { type: 'application/pdf' });
    } finally { document.title = old; root.replaceChildren(); root.removeAttribute('style'); App._pdfBusy = false; }
  }

  /* ---------- Document ouvert rangé seulement dans CPGefiles : Ctrl+S l'y réenregistre ---------- */
  let home = null, nextHome = null;
  const setHome = h => { home = h; put(HOME, h); };
  function docLoaded() { const h = nextHome; nextHome = null; if (h || home) setHome(h); }
  function restoreLink() { nextHome = get(HOME); }
  const elsewhere = () => !!(App.filePath || App.fileHandle || (L.Collab && L.Collab.active()) || (D() && D().linked()));
  const linked = () => !!home && granted() && !elsewhere();

  /* ---------- Envoi ---------- */
  let working = false;
  /* dest : { name, dir, where } (choisi dans la fenêtre) ; sans dest : met à jour les copies déjà rangées */
  async function send(src, fmts, dest) {
    if (working) { L.toast('Un envoi vers CPGefiles est déjà en cours.'); return false; }
    working = true;
    const done = [];
    try {
      L.toast(fmts.includes('pdf') ? 'Préparation du PDF pour CPGefiles…' : 'Envoi dans CPGefiles…');
      const doc = await src.get();
      if (!doc) throw fail('vide', 'Ce document est vide, ou n\'a pas pu être lu.');
      for (const fmt of ['lhe', 'pdf'].filter(f => fmts.includes(f))) {
        const snap = src.current ? JSON.stringify({ meta: doc.meta, blocks: doc.blocks, bib: doc.bib }) : null;
        const old = links(src.key)[fmt];
        let f = null, name = '', where = '';
        if (old && (!dest || (dest.dir === old.dir && dest.name === old.base))) {
          const now = await meta(old.id).catch(e => { if (e.status === 404) return null; throw e; });
          if (now && !now.trashed) {
            if (now.md5Checksum !== old.md5 && !confirm('« ' + now.name + ' » a été modifié dans CPGefiles depuis votre dernier envoi. Le remplacer par cette version ?')) continue;
            const blob = await blobOf(fmt, doc, src.name);
            f = await upload(old.id, null, blob);
            where = old.where;
            if ((f.parents || [])[0] !== old.dir) where = whereOf(await folders(true), (f.parents || [])[0]) || 'CPGefiles';   // déplacé depuis
          }
        }
        if (!f && old) keep(src.key, fmt, undefined);   // copie supprimée, ou rangée ailleurs
        if (!f && !dest) throw fail('parti', '');
        if (!f) {
          const blob = await blobOf(fmt, doc, dest.name);
          name = await freeName(dest.name, EXT[fmt], dest.dir);
          f = await upload(null, { name, parents: [dest.dir] }, blob);
          where = dest.where;
        }
        const link = { id: f.id, md5: f.md5Checksum, dir: (f.parents || [])[0] || (dest && dest.dir), where, name: f.name, base: old && !name ? old.base : dest.name };
        // Document qui n'avait pas encore d'emplacement : il est maintenant enregistré ici
        if (fmt === 'lhe' && src.current && !elsewhere()) {
          const pdf = links(src.key).pdf;
          setHome({ id: f.id, where }); src.key = 'cpge:' + f.id;
          if (pdf) keep(src.key, 'pdf', pdf);
          App.fileName = clean(f.name); App.setDirty(App.snapshot() !== snap); App.updateName();
        }
        keep(src.key, fmt, link);
        done.push({ f, where });
      }
      if (done.length) L.toast(done.length > 1 ? 'PDF et .lhe rangés dans CPGefiles : ' + done[0].where : '« ' + done[0].f.name + ' » ' + (dest ? 'rangé' : 'mis à jour') + ' dans CPGefiles : ' + done[0].where);
      if (L.Home && L.Home.visible()) L.Home.refresh();
      return done.length > 0;
    } catch (e) {
      if (e.code === 'parti') { L.toast('La copie de ce document n\'est plus dans CPGefiles : choisissez où la ranger.'); dialog(src, fmts); }
      else L.toast((done.length ? '« ' + done[0].f.name + ' » est rangé, mais pas le PDF. ' : '') + (e.code ? e.message : D() ? D().frErr(e) : e.message), 'err');
      paint();
      return false;
    } finally { working = false; }
  }
  const blobOf = async (fmt, doc, title) => (fmt === 'pdf' ? pdfOf(doc, title) : new Blob([App.serialize(doc)], { type: 'application/octet-stream' }));
  const saveNow = () => send(Object.assign(current(), { key: 'cpge:' + home.id }), ['lhe']);
  async function rename(name) {
    const now = await meta(home.id), base = clean(name), dir = (now.parents || [])[0];
    if (base + '.lhe' === now.name) return base;
    const n = await freeName(base, '.lhe', dir);
    await json(API + '/' + home.id, { fields: 'id' }, { method: 'PATCH', body: { name: n } });
    keep('cpge:' + home.id, 'lhe', Object.assign({ id: home.id, md5: now.md5Checksum, dir, where: home.where }, links('cpge:' + home.id).lhe, { name: n, base }));
    return clean(n);
  }

  /* ---------- Fenêtre : nom, format, dossier ---------- */
  const COLORS = { violet: '#7c5cff', bleu: '#3b82f6', turquoise: '#14a89a', orange: '#ee8a1d', vert: '#2fa35b', rose: '#e0559a', rouge: '#e0483f', jaune: '#d9a406' };
  function dialog(src, fmts) {
    if (!granted()) return;
    const known = links(src.key), fromCpge = cpgeId(src.path);
    const on = { pdf: canPdf() && (!fmts || fmts.includes('pdf')), lhe: !fromCpge && !!fmts && fmts.includes('lhe') };
    if (!on.pdf && !on.lhe) on.lhe = !fromCpge;
    const first = known[on.pdf ? 'pdf' : 'lhe'] || known.pdf || known.lhe;
    let dir = first ? first.dir : '', dlg = null, t = null;
    const inp = L.h('input', { type: 'text', maxlength: '150', spellcheck: 'false', value: first ? first.base : clean(src.name) });
    const hint = L.h('div', { class: 'cp-hint', role: 'status' }), box = L.h('div', { class: 'cp-dirs', role: 'radiogroup', 'aria-label': 'Dossier de CPGefiles' });
    const fmtBtn = (k, title, sub, off) => {
      const b = L.h('button', { type: 'button', class: 'cp-fmt', 'aria-pressed': String(on[k]), title: off || '', onclick: () => { on[k] = !on[k]; b.setAttribute('aria-pressed', String(on[k])); upd(); } },
        L.h('span', { class: 'cp-ck' }, L.svg('check', 13)), L.h('span', null, L.h('b', { text: title }), L.h('small', { text: off || sub })));
      b.disabled = !!off;
      return b;
    };
    const chosen = () => ({ name: clean(inp.value), dir, where: t ? whereOf(t, dir) : '' });
    const go = async close => {
      const f = Object.keys(on).filter(k => on[k]);
      if (!dir || !f.length || !inp.value.trim()) return;
      const d = chosen();
      L.store.set(LAST, dir);
      close();
      await send(src, f, d);
    };
    function upd() {
      box.querySelectorAll('[data-dir]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.dir === dir)));
      const ok = dlg && dlg.box.querySelector('.mb-foot .primary'), f = Object.keys(on).filter(k => on[k]), d = chosen();
      const again = f.filter(k => known[k] && known[k].dir === dir && known[k].base === d.name);
      hint.textContent = !t ? '' : !f.length ? 'Choisissez au moins un format.' : !dir ? 'Choisissez un dossier.'
        : again.length === f.length ? 'Met à jour ' + (f.length > 1 ? 'les fichiers déjà rangés' : 'le fichier déjà rangé') + ' dans ' + d.where + '.'
          : 'Sera rangé dans ' + d.where + '.';
      if (ok) { ok.disabled = !t || !dir || !f.length || !inp.value.trim(); ok.textContent = again.length && again.length === f.length ? 'Mettre à jour' : 'Ranger ici'; }
    }
    const pick = (id, cls, ...kids) => L.h('button', { type: 'button', class: cls, role: 'radio', 'data-dir': id, 'aria-checked': 'false', onclick: () => { dir = id; upd(); }, ondblclick: () => { dir = id; go(dlg.close); } }, ...kids);
    async function load() {
      box.replaceChildren(L.h('div', { class: 'cp-load', text: 'Chargement des dossiers…' }));
      try {
        t = await folders();
        if (fromCpge && !dir) dir = ((await meta(fromCpge).catch(() => ({}))).parents || [])[0] || '';
        if (!whereOf(t, dir)) dir = '';
        if (!dir && whereOf(t, L.store.get(LAST))) dir = L.store.get(LAST);
        const tops = t.flat.filter(f => f.path.length === 1);
        box.replaceChildren(...tops.map(f => L.h('div', { class: 'cp-sub', style: '--c:' + (COLORS[f.color] || 'var(--acc2)') },
          pick(f.id, 'cp-top', L.svg('folder', 17), L.h('span', { text: f.name })),
          L.h('div', { class: 'cp-chips' }, t.flat.filter(k => k.path.length > 1 && k.path[0] === f.name).map(k => pick(k.id, 'cp-chip', k.path.slice(1).join(' / ')))))),
        L.h('div', { class: 'cp-sub' }, pick(t.root, 'cp-top', L.svg('folder', 17), L.h('span', { text: 'Mes fichiers (hors matière)' }))));
        const cur = box.querySelector('[data-dir="' + dir + '"]');
        if (cur) cur.scrollIntoView({ block: 'center', behavior: 'instant' });
      } catch (e) {
        t = null;
        box.replaceChildren(L.h('div', { class: 'cp-load' }, e.code ? e.message : NET, L.h('button', { type: 'button', class: 'btn small', text: 'Réessayer', onclick: load })));
      }
      upd();
    }
    inp.addEventListener('input', upd);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(dlg.close); } });
    dlg = L.modal({ title: 'Ranger dans CPGefiles', cls: 'cp-modal',
      body: L.h('div', { class: 'cp' },
        src.shared ? L.h('div', { class: 'cp-note' }, L.svg('users', 16), L.h('span', { text: 'Seule une copie est rangée dans CPGefiles. Le document partagé reste en ligne : tout le monde y garde accès.' })) : null,
        L.h('div', { class: 'field' }, L.h('label', { text: 'Nom' }), inp),
        L.h('div', { class: 'cp-fmts' },
          fmtBtn('pdf', 'PDF', 'Pour lire et imprimer', canPdf() ? '' : 'Dans l\'application de bureau'),
          fmtBtn('lhe', '.lhe', 'Pour le rouvrir et le modifier', fromCpge ? 'Déjà dans CPGefiles' : '')),
        L.h('div', { class: 'cp-lab', text: 'Dossier' }), box, hint),
      foot: [{ text: 'Annuler', onClick: c => c() }, { text: 'Ranger ici', cls: 'primary', onClick: go }] });
    upd(); load();
  }

  /* ---------- Menu « ⋮ » de l'accueil ---------- */
  function items(it) {
    if (!granted()) return [];
    const s = it.kind === 'current' ? null : sourceOf(it), src = () => s || current(), k = links((s || current()).key), out = [];
    const add = (fmt, neuf, maj) => out.push({ icon: 'cpge', text: k[fmt] ? maj : neuf, sub: k[fmt] ? k[fmt].where : '', fn: () => (k[fmt] ? send(src(), [fmt]) : dialog(src(), [fmt])) });
    if (canPdf()) add('pdf', 'Exporter en PDF dans CPGefiles…', 'Mettre à jour le PDF dans CPGefiles');
    if (!cpgeId(it.kind === 'current' ? App.filePath : it.path)) add('lhe', 'Enregistrer le .lhe dans CPGefiles…', 'Mettre à jour le .lhe dans CPGefiles');
    if (k.pdf || k.lhe) out.push({ icon: 'folder', text: 'Autre dossier de CPGefiles…', fn: () => dialog(src(), ['pdf', 'lhe'].filter(f => k[f])) });
    return out;
  }

  document.addEventListener('DOMContentLoaded', () => { if (C() && C().available()) { C().onChange(check); check(); } });

  L.CPGE = { items, dialog: () => dialog(current()), granted, linked, saveNow, rename, docLoaded, restoreLink, where: () => (linked() ? home.where : '') };
})();
