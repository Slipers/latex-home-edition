/* Module complémentaire « Circuits électriques » (physique, SI) : schémas de circuits construits
   à la souris. Une fois installé, le menu Insérer propose « Circuit électrique ». Les circuits
   déjà présents dans un document restent affichés et exportés sans le module ; il faut le
   module pour les modifier. Modèle : js/circuit.js — éditeur : js/circuit-ui.js */
(function () {
  const ID = 'circuit';
  const ic = d => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>';

  function preview() {
    const fig = L.h('div', { class: 'mk-prev-fig' });
    try {
      const r = L.TikZ.render(L.newCircuit('rc').code, { fontSize: 11 });
      if (r.svg) fig.appendChild(r.svg);
    } catch (e) { /* aperçu facultatif */ }
    return L.h('div', { class: 'mk-prev', 'aria-hidden': 'true' },
      L.h('div', { class: 'mk-prev-page' },
        L.h('div', { class: 'mk-prev-h', text: 'I. Charge d\'un condensateur' }),
        L.h('div', { class: 'mk-prev-p' }), L.h('div', { class: 'mk-prev-p s' }),
        L.h('div', { class: 'mk-prev-code mk-prev-draw' }, L.h('span', { class: 'mk-prev-run alt', html: ic('<path d="M4 20l4-1 11-11-3-3L5 16z"/>') + 'Modifier à la souris' }), fig)));
  }

  L.Modules.register({
    id: ID,
    name: 'Circuits électriques',
    version: '1.0.0',
    author: 'LaTeX Home Edition',
    official: true,
    category: 'Physique',
    tags: ['Physique', 'Électricité', 'Électrocinétique', 'TP'],
    colors: ['#1f7a8c', '#3f51b5'],
    icon: '<path d="M2 12h4M18 12h4"/><rect x="6" y="8.5" width="12" height="7" rx="1"/><path d="M8 4.5h7M12.8 2.2L15.2 4.5l-2.4 2.3"/>',
    tagline: 'Schémas de circuits à la souris : dipôles, générateurs, appareils de mesure, ALI, flèches de tension et de courant.',
    description: '<p>Choisissez un composant et tracez-le d\'une borne à l\'autre : les fils se tirent depuis les bornes, les <b>nœuds</b> se marquent tout seuls et, quand on déplace un composant, les fils suivent à angle droit.</p>'
      + '<p>Les <b>flèches de tension et de courant</b> se cochent composant par composant, déjà placées en convention récepteur ou générateur. Bornes A, V et COM des multimètres, voies d\'oscilloscope ou de carte d\'acquisition, sens de maille : tout ce qu\'il faut pour un compte rendu de TP ou un exercice. Le circuit s\'exporte en LaTeX (TikZ, sans paquet supplémentaire) et en PDF comme le reste du document.</p>',
    features: [
      [ic('<path d="M2 12h4l1.5-4 3 8 3-8 3 8 1.5-4h4"/>'), 'Une trentaine de symboles', 'Résistances, condensateurs, bobines, générateurs, diodes, photodiode, interrupteurs, ALI…'],
      [ic('<path d="M3 17h7V7h11"/><circle cx="10" cy="17" r="2" fill="currentColor"/>'), 'Fils automatiques', 'À angle droit, réunis et ouverts tout seuls quand on y insère un composant.'],
      [ic('<path d="M4 18h14M14 14l4 4-4 4"/><path d="M4 8h16"/><rect x="8" y="5" width="8" height="6" rx="1"/>'), 'Tensions et courants', 'Flèches en convention récepteur ou générateur, inversables d\'un clic.'],
      [ic('<circle cx="12" cy="12" r="7"/><path d="M9.2 15.5L12 8l2.8 7.5M10.2 13h3.6"/>'), 'Montages de TP', 'Ampèremètre, voltmètre, bornes nommées, voies EA0 et EA1, masse.'],
      [ic('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'), 'Circuits prêts', 'RC, RL, RLC, pont diviseur, deux mailles, Wheatstone, courte et longue dérivation, ALI, Thévenin.'],
      ['insert', 'Export TikZ', 'Code LaTeX commenté, identique dans le PDF, sans circuitikz.'],
    ],
    steps: [
      'Menu <b>Insérer</b> → <b>Circuit électrique</b> (ou tapez « / circuit » sur une ligne vide).',
      'Partez d\'un modèle, ou choisissez un composant à gauche et glissez d\'une borne à l\'autre.',
      'Survolez un composant et tirez un fil depuis ses ronds bleus ; double-clic pour écrire son nom ou sa valeur.',
      'Cliquez sur <b>Insérer le circuit</b>. Un clic sur le circuit, dans le document, le rouvre.',
    ],
    compat: 'Application de bureau et version web',
    size: 'Inclus dans l\'application',
    updated: '12 décembre 2026',
    privacy: 'Les circuits restent dans vos documents, sur votre ordinateur. Rien n\'est envoyé sur Internet.',
    installedText: 'Le menu <b>Insérer</b> propose maintenant <b>Circuit électrique</b> (ou tapez « / circuit » sur une ligne vide).',
    sample: () => L.newCircuit('rc'),
    afterSample: b => { const f = L.find(App.doc, b.id); if (f) App.editDrawing(f.block); },
    usesLabel: n => n > 1 ? n + ' circuits à créer ou modifier' : n + ' circuit à créer ou modifier',
    preview,
  });
})();
