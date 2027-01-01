// Toutes les cartes. `n` : valeurs de base, `up` : valeurs une fois affûtée, `{x}` : valeur insérée dans le texte.
// `to` : ce qu'il faut viser. `run(k, x)` : l'effet, écrit avec les outils du moteur (voir `tools` dans combat.js).
//   x.me lanceur, x.foe / x.ally / x.cell cibles, x.b embrasée, x.night dans le noir, x.relay relais actif, x.v valeurs.
const foe = (range = 1, o = {}) => ({ kind: 'foe', range, ...o });
const ally = (range, o = {}) => ({ kind: 'ally', range, ...o });
const cell = (range, o = {}) => ({ kind: 'cell', range, ...o });
const none = { kind: 'none' };

export const CARDS = {
  // --- Communes de départ -----------------------------------------------------
  frapper: { name: 'Frapper', cost: 1, rar: 'base', art: 'blade', to: foe(), n: { d: 3, e: 6 }, up: { d: 5, e: 8 },
    text: '{d} dégâts au contact.', boost: '{e} dégâts.', run: (k, x) => k.attack(x.foe, x.b ? x.v.e : x.v.d) },
  parer: { name: 'Parer', cost: 1, rar: 'base', art: 'shield', to: none, n: { g: 4 }, up: { g: 6 },
    text: '{g} Garde.', boost: 'aussi à tes alliés voisins.',
    run: (k, x) => { k.guard(x.me, x.v.g); if (x.b) for (const a of k.allies(1)) k.guard(a, x.v.g); } },
  blessure: { name: 'Blessure', cost: 9, rar: 'wound', art: 'wound', to: none, n: {}, text: 'Injouable. Sacrifie-la pour marcher.', dead: true, run() {} },

  // --- Communes à trouver -----------------------------------------------------
  main_tendue: { name: 'Main tendue', cost: 0, rar: 'commune', art: 'hand', to: ally(4), n: { s: 2 }, up: { s: 4 },
    text: 'Attire un allié de {s} cases vers toi.', relay: 'il pioche 1 carte.',
    run: (k, x) => { k.pull(x.ally, x.me.c, x.v.s); if (x.relay) k.draw(x.ally, 1); } },
  second_souffle: { name: 'Second souffle', cost: 1, rar: 'commune', art: 'wind', to: none, n: { c: 2 }, up: { c: 3 },
    text: 'Pioche {c} cartes.', boost: 'et gagne 1 PA.', run: (k, x) => { k.draw(x.me, x.v.c); if (x.b) k.pa(x.me, 1); } },
  torche: { name: 'Coup de torche', cost: 1, rar: 'commune', art: 'flame', to: foe(), n: { d: 2, f: 3 }, up: { d: 3, f: 4 },
    text: '{d} dégâts et Feu {f}.', run: (k, x) => { k.attack(x.foe, x.v.d); k.fire(x.foe, x.v.f); } },
  pierre: { name: 'Pierre au vol', cost: 0, rar: 'commune', art: 'shard', to: foe(3), n: { d: 2 }, up: { d: 4 },
    text: '{d} dégâts, portée 3.', run: (k, x) => k.attack(x.foe, x.v.d) },
  rangs: { name: 'Serrer les rangs', cost: 1, rar: 'commune', art: 'shield', to: none, n: { g: 3, h: 5 }, up: { g: 4, h: 7 },
    text: '{g} Garde à chaque héros à 2 cases, toi compris.', relay: '{h} Garde.',
    run: (k, x) => { for (const a of [x.me, ...k.allies(2)]) k.guard(a, x.relay ? x.v.h : x.v.g); } },
  curee: { name: 'Curée', cost: 1, rar: 'commune', art: 'blade', to: foe(), n: { d: 3, e: 7 }, up: { d: 4, e: 10 },
    text: '{d} dégâts ; {e} si la cible a Faille, Feu ou Entravé.',
    run: (k, x) => k.attack(x.foe, x.foe.rift || x.foe.fire || x.foe.root ? x.v.e : x.v.d) },
  attiser: { name: 'Attiser', cost: 0, rar: 'commune', art: 'flame', to: none, n: { c: 1 }, up: { c: 2 },
    text: 'La lanterne éclaire 1 case de plus cette manche. Pioche {c}.', run: (k, x) => { k.C.glow++; k.draw(x.me, x.v.c); } },
  bandage: { name: 'Bandage', cost: 1, rar: 'commune', art: 'hand', to: ally(1, { self: true }), n: { h: 4 }, up: { h: 7 }, once: true,
    text: 'Rend {h} points de vie. Une fois par combat.', run: (k, x) => k.heal(x.ally, x.v.h) },
  cote: { name: 'Pas de côté', cost: 0, rar: 'commune', art: 'step', to: cell(2, { walk: true }), n: { g: 2 }, up: { g: 4 },
    text: 'Déplace-toi de 2 et gagne {g} Garde.', run: (k, x) => { k.walk(x.me, x.cell); k.guard(x.me, x.v.g); } },
  dette: { name: 'Dette de sang', cost: 0, rar: 'maudite', art: 'wound', to: foe(), n: { d: 9 }, up: { d: 13 },
    text: '{d} dégâts. Le donjon gagne 2 ombres.', run: (k, x) => { k.attack(x.foe, x.v.d); k.shadow(2); } },
  creuse: { name: 'Lanterne creuse', cost: 0, rar: 'maudite', art: 'candle', to: none, n: { p: 2 }, up: { p: 3 }, once: true,
    text: '+{p} PA. La lanterne éclaire 1 case de moins pour tout le combat.', run: (k, x) => { k.pa(x.me, x.v.p); k.C.dim++; } },

  // --- Tancrède Houx, le Chevalier fêlé ----------------------------------------
  offert: { name: 'Bouclier offert', cls: 'tancrede', cost: 1, rar: 'base', art: 'shield', to: ally(2), n: { g: 5 }, up: { g: 7 },
    text: '{g} Garde à un allié à 2 cases.', boost: 'à toi aussi.', run: (k, x) => { k.guard(x.ally, x.v.g); if (x.b) k.guard(x.me, x.v.g); } },
  epaule: { name: "Coup d'épaule", cls: 'tancrede', cost: 1, rar: 'base', art: 'push', to: foe(), n: { d: 2, e: 3 }, up: { d: 3, e: 5 },
    text: '{d} dégâts, repousse de 2. +{e} dégâts contre un obstacle.', run: (k, x) => { const wall = k.push(x.foe, x.me.c, 2); k.attack(x.foe, x.v.d + (wall ? x.v.e : 0)); } },
  eclats: { name: 'Éclats', cls: 'tancrede', cost: 1, rar: 'base', art: 'shard', to: none, n: { d: 6 }, up: { d: 9 },
    text: 'Brise une Plaque : {d} dégâts à tous les ennemis voisins.', need: (k, me) => (me.plates > 0 ? null : "Tancrède n'a plus de Plaque."),
    run: (k, x) => { x.me.plates--; for (const f of k.foes(1)) k.attack(f, x.v.d); } },
  rempart: { name: 'Rempart', cls: 'tancrede', cost: 2, rar: 'base', art: 'shield', to: none, n: { g: 6 }, up: { g: 9 },
    text: '{g} Garde. Cette manche, les attaques contre tes voisins te visent.', run: (k, x) => { k.guard(x.me, x.v.g); k.C.wall = x.me.id; } },
  kintsugi: { name: 'Kintsugi', cls: 'tancrede', cost: 1, rar: 'rare', art: 'shard', to: none, n: { p: 1 }, up: { p: 2 },
    text: 'Regagne {p} Plaque, +1 par allié voisin.', run: (k, x) => k.plates(x.me, x.v.p + k.allies(1).length) },
  charge: { name: 'Charge', cls: 'tancrede', cost: 2, rar: 'commune', art: 'push', to: foe(4, { dark: true }), n: { d: 5 }, up: { d: 8 },
    text: "Cours jusqu'à un ennemi à 4 cases : {d} dégâts.", boost: 'et il est Entravé.',
    run: (k, x) => { k.rush(x.me, x.foe, 4); if (k.near(x.me, x.foe)) { k.attack(x.foe, x.v.d); if (x.b) k.root(x.foe); } } },
  provocation: { name: 'Provocation', cls: 'tancrede', cost: 0, rar: 'commune', art: 'eye', to: none, n: { g: 3 }, up: { g: 5 },
    text: '{g} Garde. Les ennemis à 3 cases te visent cette manche.', run: (k, x) => { k.guard(x.me, x.v.g); for (const f of k.foes(3)) f.lure = x.me.id; } },
  contrecoup: { name: 'Contrecoup', cls: 'tancrede', cost: 1, rar: 'rare', art: 'push', to: foe(), n: { d: 1 }, up: { d: 4 },
    text: 'Dégâts égaux à ta Garde, +{d}.', run: (k, x) => k.attack(x.foe, x.v.d + x.me.guard) },
  serment: { name: 'Serment', cls: 'tancrede', cost: 2, rar: 'epique', art: 'shield', to: none, n: { g: 6 }, up: { g: 9 },
    text: '{g} Garde à tous les héros, où qu’ils soient.', run: (k, x) => { for (const a of [x.me, ...k.allies(99)]) k.guard(a, x.v.g); } },
  faience: { name: 'Faïence', cls: 'tancrede', cost: 1, rar: 'commune', art: 'shield', to: none, n: { g: 5 }, up: { g: 7 },
    text: '{g} Garde. Ta Garde reste à la manche suivante.', run: (k, x) => { k.guard(x.me, x.v.g); x.me.hold = true; } },

  // --- Maëlle Corvin, la Sonneuse ------------------------------------------------
  tintement: { name: 'Tintement', cls: 'maelle', cost: 1, rar: 'base', art: 'bell', to: foe(4, { then: 'cell', steps: 2 }), n: { d: 1 }, up: { d: 3 },
    text: 'Déplace un ennemi de 2 cases, portée 4. {d} dégât.', run: (k, x) => { k.move(x.foe, x.cell); k.attack(x.foe, x.v.d); } },
  battant: { name: 'Coup de battant', cls: 'maelle', cost: 1, rar: 'base', art: 'bell', to: foe(), n: { d: 3, e: 6 }, up: { d: 4, e: 9 },
    text: '{d} dégâts.', relay: '{e} dégâts.', run: (k, x) => k.attack(x.foe, x.relay ? x.v.e : x.v.d) },
  contretemps: { name: 'Contretemps', cls: 'maelle', cost: 1, rar: 'base', art: 'bell', to: foe(4), n: { w: 2 }, up: { w: 4 },
    text: 'Portée 4 : un ennemi agit en dernier et perd {w} dégâts.', boost: 'et Faille.', run: (k, x) => { x.foe.late = true; k.weaken(x.foe, x.v.w); if (x.b) k.rift(x.foe); } },
  volee: { name: 'Volée', cls: 'maelle', cost: 2, rar: 'base', art: 'wave', to: none, n: { d: 2, g: 2 }, up: { d: 4, g: 2 },
    text: '{d} dégâts aux ennemis à 3 cases. Le Glas avance de {g}.', run: (k, x) => { for (const f of k.foes(3)) k.attack(f, x.v.d); k.toll(x.v.g); } },
  tocsin: { name: 'Tocsin', cls: 'maelle', cost: 2, rar: 'epique', art: 'wave', to: none, n: { c: 1 }, up: { c: 2 },
    text: 'Tous les Relais sont actifs cette manche. Chaque héros pioche {c}.', run: (k, x) => { k.C.tocsin = true; for (const a of [x.me, ...k.allies(99)]) k.draw(a, x.v.c); } },
  rappel: { name: 'Rappel', cls: 'maelle', cost: 1, rar: 'commune', art: 'bell', to: ally(4, { then: 'cell', steps: 3 }), n: { g: 3 }, up: { g: 6 },
    text: 'Déplace un allié de 3 cases. Il gagne {g} Garde.', run: (k, x) => { k.move(x.ally, x.cell); k.guard(x.ally, x.v.g); } },
  silence: { name: 'Silence', cls: 'maelle', cost: 2, rar: 'rare', art: 'eye', to: foe(3), n: { d: 0 }, up: { d: 4 },
    text: 'Étourdit un ennemi à 3 cases. {d} dégât.', run: (k, x) => { k.stun(x.foe); if (x.v.d) k.attack(x.foe, x.v.d); } },
  accord: { name: 'Accord', cls: 'maelle', cost: 1, rar: 'commune', art: 'wave', to: ally(3), n: { d: 4 }, up: { d: 6 },
    text: 'La prochaine attaque d’un allié à 3 cases fait +{d}.', relay: 'il pioche 1 carte.', run: (k, x) => { x.ally.bonus += x.v.d; if (x.relay) k.draw(x.ally, 1); } },
  resonance: { name: 'Résonance', cls: 'maelle', cost: 1, rar: 'rare', art: 'wave', to: foe(2), n: { d: 2 }, up: { d: 5 },
    text: '{d} dégâts, +1 par point de Glas, portée 2.', run: (k, x) => k.attack(x.foe, x.v.d + k.C.glas) },
  cadence: { name: 'Cadence', cls: 'maelle', cost: 0, rar: 'commune', art: 'bell', to: none, n: { g: 2 }, up: { g: 3 },
    text: 'Le Glas avance de {g}.', relay: 'pioche 1 carte.', run: (k, x) => { k.toll(x.v.g); if (x.relay) k.draw(x.me, 1); } },

  // --- Isaure Vane, l'Éteinte ------------------------------------------------------
  sourde: { name: 'Lame sourde', cls: 'isaure', cost: 1, rar: 'base', art: 'blade', to: foe(), n: { d: 3, e: 6 }, up: { d: 4, e: 9 },
    text: '{d} dégâts.', night: '{e} dégâts.', run: (k, x) => k.attack(x.foe, x.night ? x.v.e : x.v.d) },
  ombre: { name: "Pas d'ombre", cls: 'isaure', cost: 0, rar: 'base', art: 'step', to: cell(3, { walk: true, ghost: true }), n: { g: 0 }, up: { g: 3 },
    text: 'Déplace-toi de 3 à travers les ennemis. {g} Garde.', night: 'Faille à un ennemi voisin.',
    run: (k, x) => { k.walk(x.me, x.cell, true); if (x.v.g) k.guard(x.me, x.v.g); const f = k.foes(1).sort((a, b) => b.hp - a.hp)[0]; if (x.night && f) k.rift(f); } },
  moucher: { name: 'Moucher', cls: 'isaure', cost: 1, rar: 'base', art: 'candle', to: none, n: { g: 5 }, up: { g: 8 },
    text: '{g} Garde. Éteint le cierge le plus proche à 3 cases, sinon la lanterne perd 1 case cette manche.',
    run: (k, x) => { k.guard(x.me, x.v.g); if (!k.snuff(x.me.c, 3)) k.C.dimRound++; } },
  execution: { name: 'Exécution', cls: 'isaure', cost: 2, rar: 'base', art: 'skull', to: foe(), n: { d: 7 }, up: { d: 10 },
    text: '{d} dégâts.', night: 'si la cible meurt, +1 PA et pioche 1.', run: (k, x) => { if (k.attack(x.foe, x.v.d) && x.night) { k.pa(x.me, 1); k.draw(x.me, 1); } } },
  eclipse: { name: 'Éclipse', cls: 'isaure', cost: 2, rar: 'legendaire', art: 'eye', to: none, n: { g: 0 }, up: { g: 4 }, once: true,
    text: 'Tout est noir cette manche. Les ennemis n’attaquent que leurs voisins. {g} Garde à tous.', run: (k, x) => { k.C.black = true; if (x.v.g) for (const a of [x.me, ...k.allies(99)]) k.guard(a, x.v.g); } },
  aveugler: { name: 'Aveugler', cls: 'isaure', cost: 1, rar: 'commune', art: 'eye', to: foe(), n: { d: 2, w: 3 }, up: { d: 4, w: 4 },
    text: '{d} dégâts. La cible perd {w} dégâts cette manche.', run: (k, x) => { k.attack(x.foe, x.v.d); k.weaken(x.foe, x.v.w); } },
  suie: { name: 'Nuage de suie', cls: 'isaure', cost: 1, rar: 'commune', art: 'wind', to: none, n: { g: 3 }, up: { g: 6 },
    text: '{g} Garde. Faille à tous les ennemis voisins.', run: (k, x) => { k.guard(x.me, x.v.g); for (const f of k.foes(1)) k.rift(f); } },
  voleuse: { name: 'Voleuse de feu', cls: 'isaure', cost: 1, rar: 'rare', art: 'flame', to: foe(), n: { d: 4 }, up: { d: 6 },
    text: '{d} dégâts. Si la cible meurt, +1 braise.', run: (k, x) => { if (k.attack(x.foe, x.v.d)) k.ember(1); } },
  manteau: { name: 'Manteau de nuit', cls: 'isaure', cost: 1, rar: 'rare', art: 'wind', to: ally(3, { self: true }), n: { g: 2 }, up: { g: 5 },
    text: 'Un héros à 3 cases ne peut pas être visé cette manche. {g} Garde.', run: (k, x) => { x.ally.veil = true; k.guard(x.ally, x.v.g); } },
  danse: { name: 'Danse des lames', cls: 'isaure', cost: 2, rar: 'epique', art: 'blade', to: none, n: { d: 4, e: 7 }, up: { d: 6, e: 10 },
    text: '{d} dégâts à tous les ennemis voisins.', night: '{e} dégâts.', run: (k, x) => { for (const f of k.foes(1)) k.attack(f, x.night ? x.v.e : x.v.d); } },

  // --- Anselme Poix, le Cirier --------------------------------------------------------
  cierge: { name: 'Planter un cierge', cls: 'anselme', cost: 1, rar: 'base', art: 'candle', to: cell(3), n: { g: 2 }, up: { g: 5 },
    text: 'Pose un cierge à 3 cases, qui éclaire à 1 case. {g} Garde.', boost: 'il éclaire à 2 cases.', run: (k, x) => { k.candle(x.cell, x.b ? 2 : 1); k.guard(x.me, x.v.g); } },
  cire: { name: 'Cire brûlante', cls: 'anselme', cost: 1, rar: 'base', art: 'flame', to: foe(3), n: { d: 2, f: 2 }, up: { d: 3, f: 3 },
    text: '{d} dégâts et Feu {f}, portée 3.', boost: 'et Entravé.', run: (k, x) => { k.attack(x.foe, x.v.d); k.fire(x.foe, x.v.f); if (x.b) k.root(x.foe); } },
  bruler: { name: 'Tout brûler', cls: 'anselme', cost: 1, rar: 'base', art: 'shard', to: { kind: 'candle', range: 99 }, n: { d: 5 }, up: { d: 8 },
    text: 'Un cierge explose : {d} dégâts à 1 case autour, alliés compris.', need: (k) => (k.C.candles.length ? null : 'Aucun cierge sur le plateau.'), run: (k, x) => k.blast(x.cell, x.v.d) },
  veillee: { name: 'Veillée', cls: 'anselme', cost: 2, rar: 'base', art: 'candle', to: none, n: { g: 4, h: 1 }, up: { g: 6, h: 2 },
    text: 'Chaque héros éclairé gagne {g} Garde et {h} point de vie.', run: (k, x) => { for (const a of [x.me, ...k.allies(99)]) if (k.lit(a.c)) { k.guard(a, x.v.g); k.heal(a, x.v.h); } } },
  pascal: { name: 'Cierge pascal', cls: 'anselme', cost: 3, rar: 'legendaire', art: 'candle', to: none, n: { d: 2 }, up: { d: 5 }, once: true,
    text: 'Tout le plateau est éclairé pour le combat. {d} dégâts à tous les ennemis.', run: (k, x) => { k.C.bright = true; for (const f of k.foes(99)) k.attack(f, x.v.d); } },
  flambee: { name: 'Flambée', cls: 'anselme', cost: 2, rar: 'commune', art: 'flame', to: none, n: { d: 3 }, up: { d: 5 },
    text: '{d} dégâts à tous les ennemis éclairés.', boost: 'et Feu 2.', run: (k, x) => { for (const f of k.foes(99).filter((u) => k.lit(u.c))) { k.attack(f, x.v.d); if (x.b) k.fire(f, 2); } } },
  coulee: { name: 'Coulée de cire', cls: 'anselme', cost: 1, rar: 'commune', art: 'wave', to: foe(3), n: { f: 2 }, up: { f: 4 },
    text: 'Entravé et Feu {f}, portée 3.', relay: 'et Faille.', run: (k, x) => { k.root(x.foe); k.fire(x.foe, x.v.f); if (x.relay) k.rift(x.foe); } },
  offrande: { name: 'Offrande', cls: 'anselme', cost: 0, rar: 'rare', art: 'hand', to: none, n: { h: 4 }, up: { h: 2 }, once: true,
    text: 'Perds {h} points de vie : +1 braise. Une fois par combat.', need: (k, me) => (me.hp > 4 ? null : 'Trop peu de vie.'), run: (k, x) => { k.bleed(x.me, x.v.h); k.ember(1); } },
  procession: { name: 'Procession', cls: 'anselme', cost: 1, rar: 'rare', art: 'candle', to: none, n: { d: 4 }, up: { d: 6 },
    text: 'Chaque cierge inflige {d} dégâts aux ennemis à 1 case.', need: (k) => (k.C.candles.length ? null : 'Aucun cierge sur le plateau.'),
    run: (k, x) => { for (const c of [...k.C.candles]) for (const f of k.around(c.c, 1, 'foe')) k.attack(f, x.v.d); } },
  absolution: { name: 'Absolution', cls: 'anselme', cost: 2, rar: 'epique', art: 'hand', to: none, n: { h: 5 }, up: { h: 8 }, once: true,
    text: 'Rend {h} points de vie à chaque héros éclairé. Une fois par combat.', run: (k, x) => { for (const a of [x.me, ...k.allies(99)]) if (k.lit(a.c)) k.heal(a, x.v.h); } },
};
for (const id in CARDS) CARDS[id].id = id;

/** 'frapper+' désigne la version affûtée de 'frapper'. */
export const base = (ref) => ref.replace('+', '');
export const card = (ref) => CARDS[base(ref)];
export const values = (ref) => (ref.endsWith('+') ? { ...card(ref).n, ...card(ref).up } : card(ref).n);
export const fill = (ref, s) => s?.replace(/\{(\w)\}/g, (_, k) => values(ref)[k]);
export const findable = (cls) => Object.values(CARDS).filter((c) => !['base', 'wound'].includes(c.rar) && (!c.cls || c.cls === cls));
export const WEIGHT = { commune: 60, rare: 28, epique: 9, legendaire: 4, maudite: 9 };
