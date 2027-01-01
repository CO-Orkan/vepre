// Toutes les cartes. `n` : valeurs de base, `up` : valeurs une fois affûtée, `{x}` : valeur insérée dans le texte.
// `to` : ce qu'il faut viser. `run(k, x)` : l'effet, écrit avec les outils du moteur (voir `tools` dans combat.js).
//   x.me lanceur, x.foe / x.ally / x.cell cibles, x.b embrasée, x.relay relais actif, x.dose dosée (Morrigan), x.v valeurs.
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
    text: '{d} dégâts ; {e} si la cible a Faille, Feu, Entravé ou Marqué.',
    run: (k, x) => k.attack(x.foe, x.foe.rift || x.foe.fire || x.foe.root || x.foe.mark ? x.v.e : x.v.d) },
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

  // --- Aldric, le Rempart -------------------------------------------------------
  provocation: { name: 'Provocation', cls: 'aldric', cost: 0, rar: 'base', art: 'eye', to: none, n: { g: 3 }, up: { g: 5 },
    text: '{g} Garde. Les ennemis à 3 cases te visent cette manche.', run: (k, x) => { k.guard(x.me, x.v.g); for (const f of k.foes(3)) f.lure = x.me.id; } },
  rempart: { name: 'Rempart absolu', cls: 'aldric', cost: 2, rar: 'base', art: 'shield', to: none, n: { g: 6 }, up: { g: 9 },
    text: '{g} Garde. Cette manche, les attaques contre tes voisins te visent.', run: (k, x) => { k.guard(x.me, x.v.g); k.C.wall = x.me.id; } },
  lourde: { name: 'Frappe lourde', cls: 'aldric', cost: 1, rar: 'base', art: 'blade', to: foe(), n: { d: 5, e: 9 }, up: { d: 7, e: 12 },
    text: '{d} dégâts.', boost: '{e} dégâts.', run: (k, x) => k.attack(x.foe, x.b ? x.v.e : x.v.d) },
  onde: { name: 'Onde de choc', cls: 'aldric', cost: 1, rar: 'base', art: 'push', to: none, n: { d: 2, e: 3 }, up: { d: 3, e: 5 },
    text: 'Repousse de 2 les ennemis voisins. {d} dégâts, +{e} contre un obstacle.', run: (k, x) => { for (const f of k.foes(1)) { const wall = k.push(f, x.me.c, 2); k.attack(f, x.v.d + (wall ? x.v.e : 0)); } } },
  inebranlable: { name: 'Défense inébranlable', cls: 'aldric', cost: 1, rar: 'base', art: 'shield', to: none, n: { g: 3 }, up: { g: 6 },
    text: '{g} Garde. Cette manche, tu subis moitié moins de dégâts.', run: (k, x) => { k.guard(x.me, x.v.g); x.me.firm = true; } },
  tendu: { name: 'Bouclier tendu', cls: 'aldric', cost: 1, rar: 'commune', art: 'shield', to: ally(2), n: { g: 6 }, up: { g: 9 },
    text: '{g} Garde à un allié à 2 cases.', relay: 'à toi aussi.', run: (k, x) => { k.guard(x.ally, x.v.g); if (x.relay) k.guard(x.me, x.v.g); } },
  eclats: { name: 'Éclats', cls: 'aldric', cost: 1, rar: 'commune', art: 'shard', to: none, n: { d: 6 }, up: { d: 9 },
    text: 'Brise une Plaque : {d} dégâts à tous les ennemis voisins.', need: (k, me) => (me.plates > 0 ? null : "Aldric n'a plus de Plaque."),
    run: (k, x) => { x.me.plates--; for (const f of k.foes(1)) k.attack(f, x.v.d); } },
  contrecoup: { name: 'Contrecoup', cls: 'aldric', cost: 1, rar: 'rare', art: 'push', to: foe(), n: { d: 1 }, up: { d: 4 },
    text: 'Dégâts égaux à ta Garde, +{d}.', run: (k, x) => k.attack(x.foe, x.v.d + x.me.guard) },
  reforger: { name: 'Reforger', cls: 'aldric', cost: 1, rar: 'rare', art: 'shard', to: none, n: { p: 1 }, up: { p: 2 },
    text: 'Regagne {p} Plaque, +1 par allié voisin.', run: (k, x) => k.plates(x.me, x.v.p + k.allies(1).length) },
  serment: { name: 'Serment', cls: 'aldric', cost: 2, rar: 'epique', art: 'shield', to: none, n: { g: 6 }, up: { g: 9 },
    text: '{g} Garde à tous les héros, où qu’ils soient.', run: (k, x) => { for (const a of [x.me, ...k.allies(99)]) k.guard(a, x.v.g); } },

  // --- Nyra, l'Ombre ---------------------------------------------------------------
  sournoise: { name: 'Attaque sournoise', cls: 'nyra', cost: 1, rar: 'base', art: 'blade', to: foe(), n: { d: 3, e: 6 }, up: { d: 4, e: 9 },
    text: '{d} dégâts.', sly: '{e} dégâts.', run: (k, x) => k.attack(x.foe, k.sly(x.foe) ? x.v.e : x.v.d) },
  ombre: { name: "Pas de l'ombre", cls: 'nyra', cost: 0, rar: 'base', art: 'step', to: cell(3, { walk: true, ghost: true }), n: { g: 0 }, up: { g: 3 },
    text: 'Déplace-toi de 3 à travers les ennemis. {g} Garde.', sly: 'Faille à un ennemi voisin.',
    run: (k, x) => { k.walk(x.me, x.cell, true); if (x.v.g) k.guard(x.me, x.v.g); const f = k.foes(1).filter(k.sly).sort((a, b) => b.hp - a.hp)[0]; if (f) k.rift(f); } },
  fumee: { name: 'Voile de fumée', cls: 'nyra', cost: 1, rar: 'base', art: 'wind', to: none, n: { g: 4 }, up: { g: 7 },
    text: 'Aucun ennemi ne peut te viser cette manche. {g} Garde.', run: (k, x) => { x.me.veil = true; k.guard(x.me, x.v.g); } },
  piege: { name: 'Piège improvisé', cls: 'nyra', cost: 1, rar: 'base', art: 'trap', to: cell(3, { free: true }), n: { d: 6 }, up: { d: 9 },
    text: 'Piège une case libre à 3 cases : {d} dégâts au premier ennemi qui y passe, et il s’arrête net.', run: (k, x) => k.trap(x.cell, x.v.d) },
  lames: { name: 'Lames dansantes', cls: 'nyra', cost: 1, rar: 'base', art: 'blade', to: foe(), n: { d: 1, e: 2 }, up: { d: 2, e: 3 },
    text: 'Frappe 3 fois : {d} dégât par coup.', sly: '{e} par coup.', run: (k, x) => { const n = k.sly(x.foe) ? x.v.e : x.v.d; for (let i = 0; i < 3; i++) k.attack(x.foe, n); } },
  execution: { name: 'Exécution', cls: 'nyra', cost: 2, rar: 'commune', art: 'skull', to: foe(), n: { d: 8 }, up: { d: 12 },
    text: '{d} dégâts. Si la cible meurt, +1 PA et pioche 1.', run: (k, x) => { if (k.attack(x.foe, x.v.d)) { k.pa(x.me, 1); k.draw(x.me, 1); } } },
  poudre: { name: 'Poudre aux yeux', cls: 'nyra', cost: 1, rar: 'commune', art: 'eye', to: foe(), n: { d: 2, w: 3 }, up: { d: 4, w: 4 },
    text: '{d} dégâts. La cible perd {w} dégâts cette manche.', run: (k, x) => { k.attack(x.foe, x.v.d); k.weaken(x.foe, x.v.w); } },
  voleuse: { name: 'Voleuse de feu', cls: 'nyra', cost: 1, rar: 'rare', art: 'flame', to: foe(), n: { d: 4 }, up: { d: 6 },
    text: '{d} dégâts. Si la cible meurt, +1 braise.', run: (k, x) => { if (k.attack(x.foe, x.v.d)) k.ember(1); } },
  nid: { name: 'Nid de lames', cls: 'nyra', cost: 2, rar: 'epique', art: 'trap', to: none, n: { d: 5 }, up: { d: 8 },
    text: 'Piège toutes les cases libres autour de toi : {d} dégâts chacune.', run: (k, x) => { for (const c of k.free(x.me.c)) k.trap(c, x.v.d); } },
  eclipse: { name: 'Éclipse', cls: 'nyra', cost: 2, rar: 'legendaire', art: 'eye', to: none, n: { g: 0 }, up: { g: 4 }, once: true,
    text: 'Tout est noir cette manche. Les ennemis n’attaquent que leurs voisins. {g} Garde à tous.', run: (k, x) => { k.C.black = true; if (x.v.g) for (const a of [x.me, ...k.allies(99)]) k.guard(a, x.v.g); } },

  // --- Ezekiel, l'Arcaniste ----------------------------------------------------------
  eclair: { name: 'Éclair foudroyant', cls: 'ezekiel', cost: 1, rar: 'base', art: 'bolt', to: foe(4), n: { d: 3, e: 6 }, up: { d: 4, e: 8 },
    text: '{d} dégâts à une cible à 4 cases et à tous les ennemis sur la ligne.', boost: '{e} dégâts.', run: (k, x) => { for (const f of k.line(x.foe)) k.attack(f, x.b ? x.v.e : x.v.d); } },
  deflagration: { name: 'Déflagration arcanique', cls: 'ezekiel', cost: 2, rar: 'base', art: 'burst', to: foe(4), n: { d: 4, e: 7 }, up: { d: 6, e: 10 },
    text: '{d} dégâts à une cible à 4 cases et à ses voisins ennemis.', boost: '{e} dégâts.', run: (k, x) => { for (const f of k.around(x.foe.c, 1, 'foe')) k.attack(f, x.b ? x.v.e : x.v.d); } },
  entrave: { name: 'Entrave mystique', cls: 'ezekiel', cost: 1, rar: 'base', art: 'key', to: foe(4), n: { w: 2 }, up: { w: 4 },
    text: 'Entrave un ennemi à 4 cases. Il perd {w} dégâts cette manche.', boost: 'et Faille.', run: (k, x) => { k.root(x.foe); k.weaken(x.foe, x.v.w); if (x.b) k.rift(x.foe); } },
  bouclier: { name: 'Bouclier arcanique', cls: 'ezekiel', cost: 1, rar: 'base', art: 'shield', to: ally(3, { self: true }), n: { g: 4, h: 8 }, up: { g: 6, h: 11 },
    text: '{g} Garde à un héros à 3 cases.', boost: '{h} Garde.', run: (k, x) => k.guard(x.ally, x.b ? x.v.h : x.v.g) },
  echo: { name: 'Écho arcanique', cls: 'ezekiel', cost: 0, rar: 'base', art: 'wave', to: none, n: { c: 0 }, up: { c: 1 },
    text: 'Rejoue ton dernier sort à moitié de sa force. Pioche {c}.', need: (k, me) => (me.spell ? null : 'Aucun sort à répéter pour l’instant.'),
    run(k, x) {
      const s = x.me.spell, K = card(s.ref), list = k.targets(s.ref), y = { ...x, b: false, v: Object.fromEntries(Object.entries(values(s.ref)).map(([i, n]) => [i, Math.ceil(n / 2)])) };
      if (list) {
        const to = list.includes(s.to) ? s.to : list[0];
        if (to === undefined) k.fail('L’écho ne trouve aucune cible.');
        y[K.to.kind] = k.unit(to);
        if (K.to.then) y.cell = k.ends(s.ref, y.foe).includes(s.cell) ? s.cell : y.foe.c;
      }
      K.run(k, y); k.draw(x.me, x.v.c);
    } },
  feu: { name: 'Boule de feu', cls: 'ezekiel', cost: 1, rar: 'commune', art: 'flame', to: foe(3), n: { d: 2, f: 3 }, up: { d: 3, f: 4 },
    text: '{d} dégâts et Feu {f}, portée 3.', boost: 'Feu aussi à ses voisins.', run: (k, x) => { const l = x.b ? k.around(x.foe.c, 1, 'foe') : [x.foe]; k.attack(x.foe, x.v.d); for (const f of l) k.fire(f, x.v.f); } },
  tele: { name: 'Télékinésie', cls: 'ezekiel', cost: 1, rar: 'commune', art: 'hand', to: foe(4, { then: 'cell', steps: 3 }), n: { d: 2 }, up: { d: 4 },
    text: 'Déplace de 3 cases un ennemi à 4 cases. {d} dégâts.', boost: 'et Entravé.', run: (k, x) => { k.move(x.foe, x.cell); k.attack(x.foe, x.v.d); if (x.b) k.root(x.foe); } },
  canal: { name: 'Canalisation', cls: 'ezekiel', cost: 0, rar: 'commune', art: 'wave', to: none, n: { m: 2 }, up: { m: 3 },
    text: '+{m} Mana. Pioche 1 carte.', run: (k, x) => { k.res(x.me, x.v.m); k.draw(x.me, 1); } },
  stase: { name: 'Stase', cls: 'ezekiel', cost: 2, rar: 'rare', art: 'eye', to: foe(3), n: { d: 0 }, up: { d: 4 },
    text: 'Étourdit un ennemi à 3 cases. {d} dégât.', run: (k, x) => { k.stun(x.foe); if (x.v.d) k.attack(x.foe, x.v.d); } },
  tempete: { name: 'Tempête arcanique', cls: 'ezekiel', cost: 3, rar: 'epique', art: 'bolt', to: none, n: { d: 5, e: 8 }, up: { d: 7, e: 11 },
    text: '{d} dégâts à tous les ennemis éclairés.', boost: '{e} dégâts.', run: (k, x) => { for (const f of k.foes(99).filter((u) => k.lit(u.c))) k.attack(f, x.b ? x.v.e : x.v.d); } },

  // --- Seraphine, la Dévote ------------------------------------------------------------
  chatiment: { name: 'Châtiment sacré', cls: 'seraphine', cost: 1, rar: 'base', art: 'bolt', to: foe(3), n: { d: 3, e: 6 }, up: { d: 5, e: 9 },
    text: '{d} dégâts, portée 3.', boost: '{e} dégâts.', run: (k, x) => k.attack(x.foe, x.b ? x.v.e : x.v.d) },
  lumiere: { name: 'Lumière protectrice', cls: 'seraphine', cost: 1, rar: 'base', art: 'candle', to: ally(3, { self: true }), n: { g: 4 }, up: { g: 7 },
    text: '{g} Garde à un héros à 3 cases, et un cierge à ses pieds.', boost: 'le cierge éclaire à 2 cases.', run: (k, x) => { k.guard(x.ally, x.v.g); k.candle(x.ally.c, x.b ? 2 : 1); } },
  grace: { name: 'Grâce salvatrice', cls: 'seraphine', cost: 1, rar: 'base', art: 'hand', to: ally(3, { self: true }), n: { h: 5 }, up: { h: 8 }, once: true,
    text: 'Rend {h} points de vie à un héros à 3 cases et retire une Blessure de sa main. Une fois par combat.', run: (k, x) => { k.heal(x.ally, x.v.h); k.cleanse(x.ally); } },
  benediction: { name: 'Bénédiction', cls: 'seraphine', cost: 1, rar: 'commune', art: 'wave', to: ally(3), n: { d: 4, g: 2 }, up: { d: 6, g: 4 },
    text: 'Un allié à 3 cases gagne {g} Garde, et +{d} à sa prochaine attaque.', relay: 'il pioche 1 carte.', run: (k, x) => { x.ally.bonus += x.v.d; k.guard(x.ally, x.v.g); if (x.relay) k.draw(x.ally, 1); } },
  espoir: { name: 'Dernier espoir', cls: 'seraphine', cost: 2, rar: 'base', art: 'flame', to: none, n: { h: 8, g: 3 }, up: { h: 14, g: 5 }, once: true,
    text: 'Relève l’allié à terre le plus proche avec {h} points de vie, sans braise. Si tous sont debout : {g} Garde à chacun. Une fois par combat.',
    run: (k, x) => { const u = k.fallen()[0]; if (u) k.raise(u, x.v.h); else for (const a of [x.me, ...k.allies(99)]) k.guard(a, x.v.g); } },
  sanctuaire: { name: 'Sanctuaire', cls: 'seraphine', cost: 1, rar: 'base', art: 'candle', to: cell(3), n: { d: 3 }, up: { d: 6 },
    text: 'Pose à 3 cases un cierge qui éclaire à 2 cases. {d} dégâts aux ennemis voisins du cierge.', run: (k, x) => { k.candle(x.cell, 2); for (const f of k.around(x.cell, 1, 'foe')) k.attack(f, x.v.d); } },
  veillee: { name: 'Veillée', cls: 'seraphine', cost: 2, rar: 'commune', art: 'candle', to: none, n: { g: 5, h: 1 }, up: { g: 7, h: 2 },
    text: 'Chaque héros éclairé gagne {g} Garde et {h} point de vie.', run: (k, x) => { for (const a of [x.me, ...k.allies(99)]) if (k.lit(a.c)) { k.guard(a, x.v.g); k.heal(a, x.v.h); } } },
  procession: { name: 'Procession', cls: 'seraphine', cost: 1, rar: 'rare', art: 'candle', to: none, n: { d: 4 }, up: { d: 6 },
    text: 'Chaque cierge inflige {d} dégâts aux ennemis à 1 case.', need: (k) => (k.C.candles.length ? null : 'Aucun cierge sur le plateau.'),
    run: (k, x) => { for (const c of [...k.C.candles]) for (const f of k.around(c.c, 1, 'foe')) k.attack(f, x.v.d); } },
  absolution: { name: 'Absolution', cls: 'seraphine', cost: 2, rar: 'epique', art: 'hand', to: none, n: { h: 5 }, up: { h: 8 }, once: true,
    text: 'Rend {h} points de vie à chaque héros éclairé. Une fois par combat.', run: (k, x) => { for (const a of [x.me, ...k.allies(99)]) if (k.lit(a.c)) k.heal(a, x.v.h); } },
  pascal: { name: 'Cierge pascal', cls: 'seraphine', cost: 3, rar: 'legendaire', art: 'candle', to: none, n: { d: 3 }, up: { d: 6 }, once: true,
    text: 'Tout le plateau est éclairé pour le combat. {d} dégâts à tous les ennemis.', run: (k, x) => { k.C.bright = true; for (const f of k.foes(99)) k.attack(f, x.v.d); } },

  // --- Brom, le Briseur --------------------------------------------------------------------
  brutale: { name: 'Charge brutale', cls: 'brom', cost: 1, rar: 'base', art: 'push', to: foe(4, { dark: true }), n: { d: 3, e: 6 }, up: { d: 5, e: 9 },
    text: 'Fonce sur un ennemi à 4 cases : {d} dégâts.', boost: '{e} dégâts.', run: (k, x) => { k.rush(x.me, x.foe, 4); if (k.near(x.me, x.foe)) k.attack(x.foe, x.b ? x.v.e : x.v.d); } },
  fureur: { name: 'Fureur sanguinaire', cls: 'brom', cost: 1, rar: 'base', art: 'wound', to: foe(), n: { d: 3 }, up: { d: 5 },
    text: '{d} dégâts, +1 par tranche de 4 points de vie qui te manquent.', run: (k, x) => k.attack(x.foe, x.v.d + Math.floor((x.me.max - x.me.hp) / 4)) },
  fracas: { name: 'Fracas', cls: 'brom', cost: 2, rar: 'base', art: 'burst', to: foe(), n: { d: 6, e: 11 }, up: { d: 9, e: 15 },
    text: '{d} dégâts, et Faille. Brise le trait Cuirassé.', boost: '{e} dégâts.', run: (k, x) => { if (x.foe.trait === 'cuirasse') x.foe.trait = null; k.attack(x.foe, x.b ? x.v.e : x.v.d); k.rift(x.foe); } },
  riposte: { name: 'Contre-attaque', cls: 'brom', cost: 1, rar: 'base', art: 'shield', to: none, n: { g: 4, d: 4 }, up: { g: 6, d: 6 },
    text: '{g} Garde. Cette manche, qui te frappe au contact subit {d} dégâts.', run: (k, x) => { k.guard(x.me, x.v.g); x.me.thorn += x.v.d; } },
  dernier: { name: 'Dernier rempart', cls: 'brom', cost: 1, rar: 'base', art: 'skull', to: none, n: { m: 1 }, up: { m: 3 }, once: true,
    text: 'Cette manche, tu ne descends pas sous 1 point de vie. +{m} Rage. Une fois par combat.', run: (k, x) => { x.me.undying = true; k.res(x.me, x.v.m); } },
  saignee: { name: 'Saignée', cls: 'brom', cost: 0, rar: 'commune', art: 'wound', to: none, n: { h: 3 }, up: { h: 2 },
    text: 'Perds {h} points de vie, ce qui attise ta Rage. +1 PA et pioche 1.', need: (k, me) => (me.hp > 3 ? null : 'Trop peu de vie.'), run: (k, x) => { k.bleed(x.me, x.v.h); k.pa(x.me, 1); k.draw(x.me, 1); } },
  hurlement: { name: 'Hurlement', cls: 'brom', cost: 1, rar: 'commune', art: 'wave', to: none, n: { w: 2, m: 1 }, up: { w: 3, m: 2 },
    text: 'Les ennemis à 3 cases perdent {w} dégâts cette manche. +{m} Rage.', relay: 'pioche 1 carte.', run: (k, x) => { for (const f of k.foes(3)) k.weaken(f, x.v.w); k.res(x.me, x.v.m); if (x.relay) k.draw(x.me, 1); } },
  moulinet: { name: 'Moulinet', cls: 'brom', cost: 1, rar: 'commune', art: 'blade', to: none, n: { d: 3, e: 5 }, up: { d: 5, e: 7 },
    text: '{d} dégâts à tous les ennemis voisins.', boost: '{e} dégâts.', run: (k, x) => { for (const f of k.foes(1)) k.attack(f, x.b ? x.v.e : x.v.d); } },
  festin: { name: 'Festin', cls: 'brom', cost: 1, rar: 'rare', art: 'skull', to: foe(), n: { d: 5, h: 3 }, up: { d: 7, h: 5 },
    text: '{d} dégâts. Si la cible meurt, regagne {h} points de vie.', run: (k, x) => { if (k.attack(x.foe, x.v.d)) k.heal(x.me, x.v.h); } },
  avalanche: { name: 'Avalanche', cls: 'brom', cost: 2, rar: 'epique', art: 'burst', to: foe(), n: { d: 3 }, up: { d: 5 },
    text: 'Frappe 3 fois : {d} dégâts par coup. Ta Rage compte à chaque coup.', run: (k, x) => { for (let i = 0; i < 3; i++) k.attack(x.foe, x.v.d); } },

  // --- Morrigan, l'Alchimiste -----------------------------------------------------------------
  cocktail: { name: 'Cocktail instable', cls: 'morrigan', cost: 1, rar: 'base', art: 'flask', to: foe(3), n: { d: 3, e: 4 }, up: { d: 4, e: 6 },
    text: '{d} dégâts à 3 cases, et aux ennemis voisins de la cible.', dose: '{e} dégâts et Feu 1.', run: (k, x) => { for (const f of k.around(x.foe.c, 1, 'foe')) { k.attack(f, x.dose ? x.v.e : x.v.d); if (x.dose) k.fire(f, 1); } } },
  potion: { name: 'Potion revigorante', cls: 'morrigan', cost: 1, rar: 'base', art: 'flask', to: ally(3), n: { c: 1, g: 4 }, up: { c: 2, g: 6 },
    text: 'Un allié à 3 cases gagne 1 PA et pioche {c}.', dose: 'et {g} Garde à vous deux.', run: (k, x) => { k.pa(x.ally, 1); k.draw(x.ally, x.v.c); if (x.dose) for (const a of [x.me, x.ally]) k.guard(a, x.v.g); } },
  nuage: { name: 'Nuage toxique', cls: 'morrigan', cost: 1, rar: 'base', art: 'wind', to: cell(3), n: { d: 2, e: 3 }, up: { d: 3, e: 4 },
    text: 'Un nuage à 3 cases, pour 3 manches : {d} dégâts par manche aux ennemis à 1 case.', dose: '{e} dégâts.', run: (k, x) => k.cloud(x.cell, x.dose ? x.v.e : x.v.d, 3) },
  acide: { name: 'Acide corrosif', cls: 'morrigan', cost: 1, rar: 'base', art: 'drop', to: foe(3), n: { d: 2, w: 2, e: 5 }, up: { d: 3, w: 3, e: 7 },
    text: '{d} dégâts à 3 cases et Faille. La cible perd {w} dégâts cette manche.', dose: '{e} dégâts.', run: (k, x) => { k.attack(x.foe, x.dose ? x.v.e : x.v.d); k.rift(x.foe); k.weaken(x.foe, x.v.w); } },
  transmutation: { name: 'Transmutation', cls: 'morrigan', cost: 0, rar: 'base', art: 'flame', to: none, n: { m: 2 }, up: { m: 1 }, once: true,
    text: 'Change {m} Réactifs en 1 braise, et pioche 1. Une fois par combat.', need: (k, me, v) => (me.res >= v.m ? null : 'Pas assez de Réactifs.'), run: (k, x) => { k.res(x.me, -x.v.m); k.ember(1); k.draw(x.me, 1); } },
  distiller: { name: 'Distiller', cls: 'morrigan', cost: 0, rar: 'commune', art: 'flask', to: none, n: { m: 1 }, up: { m: 2 },
    text: '+{m} Réactif. Pioche 1 carte.', relay: 'et 3 Garde.', run: (k, x) => { k.res(x.me, x.v.m); k.draw(x.me, 1); if (x.relay) k.guard(x.me, 3); } },
  givre: { name: 'Flacon de givre', cls: 'morrigan', cost: 1, rar: 'commune', art: 'shard', to: foe(3), n: { d: 3, w: 2 }, up: { d: 5, w: 3 },
    text: '{d} dégâts à 3 cases, et Entravé.', dose: 'ses voisins aussi sont Entravés et perdent {w} dégâts.', run: (k, x) => { const l = k.around(x.foe.c, 1, 'foe'); k.attack(x.foe, x.v.d); k.root(x.foe); if (x.dose) for (const f of l) { k.root(f); k.weaken(f, x.v.w); } } },
  elixir: { name: 'Élixir de pierre', cls: 'morrigan', cost: 1, rar: 'commune', art: 'flask', to: ally(3, { self: true }), n: { g: 5, h: 9 }, up: { g: 7, h: 12 },
    text: '{g} Garde à un héros à 3 cases.', dose: '{h} Garde.', run: (k, x) => k.guard(x.ally, x.dose ? x.v.h : x.v.g) },
  panacee: { name: 'Panacée', cls: 'morrigan', cost: 1, rar: 'rare', art: 'hand', to: ally(3, { self: true }), n: { h: 5, e: 9 }, up: { h: 8, e: 13 }, once: true,
    text: 'Rend {h} points de vie à un héros à 3 cases. Une fois par combat.', dose: '{e} points de vie.', run: (k, x) => k.heal(x.ally, x.dose ? x.v.e : x.v.h) },
  oeuvre: { name: 'Grand Œuvre', cls: 'morrigan', cost: 2, rar: 'epique', art: 'burst', to: foe(4), n: { d: 6, e: 9 }, up: { d: 8, e: 12 },
    text: '{d} dégâts à 4 cases, et à tous les ennemis à 2 cases de la cible.', dose: '{e} dégâts.', run: (k, x) => { for (const f of k.around(x.foe.c, 2, 'foe')) k.attack(f, x.dose ? x.v.e : x.v.d); } },

  // --- Silas, le Traqueur --------------------------------------------------------------------------
  marque: { name: 'Marque du prédateur', cls: 'silas', cost: 0, rar: 'base', art: 'target', to: foe(5), n: { m: 1 }, up: { m: 2 },
    text: 'Marque un ennemi à 5 cases : il subit +{m} dégât par attaque, jusqu’à sa mort.', relay: 'pioche 1 carte.', run: (k, x) => { k.mark(x.foe, x.v.m); if (x.relay) k.draw(x.me, 1); } },
  perforant: { name: 'Tir perforant', cls: 'silas', cost: 1, rar: 'base', art: 'push', to: foe(5), n: { d: 3, e: 6 }, up: { d: 4, e: 8 },
    text: '{d} dégâts à une cible à 5 cases et à tous les ennemis sur la ligne.', boost: '{e} dégâts.', run: (k, x) => { for (const f of k.line(x.foe)) k.attack(f, x.b ? x.v.e : x.v.d); } },
  immobilisante: { name: 'Flèche immobilisante', cls: 'silas', cost: 1, rar: 'base', art: 'step', to: foe(5), n: { d: 2 }, up: { d: 4 },
    text: '{d} dégâts à 5 cases, et Entravé.', boost: 'et Faille.', run: (k, x) => { k.attack(x.foe, x.v.d); k.root(x.foe); if (x.b) k.rift(x.foe); } },
  precis: { name: 'Tir précis', cls: 'silas', cost: 1, rar: 'base', art: 'target', to: foe(5), n: { d: 2, e: 5 }, up: { d: 3, e: 7 },
    text: '{d} dégâts à 5 cases ; {e} si la cible est Marquée, Entravée, en Feu ou a une Faille.', run: (k, x) => k.attack(x.foe, x.foe.mark || x.foe.root || x.foe.fire || x.foe.rift ? x.v.e : x.v.d) },
  instinct: { name: 'Instinct du chasseur', cls: 'silas', cost: 0, rar: 'base', art: 'eye', to: none, n: { g: 2 }, up: { g: 5 },
    text: 'Identifie tous les ennemis, même dans le noir. {g} Garde, pioche 1.', run: (k, x) => { for (const f of k.foes(99)) f.seen = true; k.guard(x.me, x.v.g); k.draw(x.me, 1); } },
  repli: { name: 'Repli', cls: 'silas', cost: 0, rar: 'commune', art: 'step', to: cell(3, { walk: true }), n: { g: 2 }, up: { g: 5 },
    text: 'Déplace-toi de 3 et gagne {g} Garde.', run: (k, x) => { k.walk(x.me, x.cell); k.guard(x.me, x.v.g); } },
  enflammee: { name: 'Flèche enflammée', cls: 'silas', cost: 1, rar: 'commune', art: 'flame', to: foe(5), n: { d: 2, f: 3 }, up: { d: 3, f: 4 },
    text: '{d} dégâts et Feu {f}, portée 5.', run: (k, x) => { k.attack(x.foe, x.v.d); k.fire(x.foe, x.v.f); } },
  collet: { name: 'Collet', cls: 'silas', cost: 1, rar: 'commune', art: 'trap', to: cell(4, { free: true }), n: { d: 5 }, up: { d: 8 },
    text: 'Piège une case libre à 4 cases : {d} dégâts au premier ennemi qui y passe, et il s’arrête net.', relay: 'pioche 1 carte.', run: (k, x) => { k.trap(x.cell, x.v.d); if (x.relay) k.draw(x.me, 1); } },
  pluie: { name: 'Pluie de flèches', cls: 'silas', cost: 2, rar: 'rare', art: 'push', to: none, n: { d: 3 }, up: { d: 5 },
    text: '{d} dégâts à tous les ennemis à 4 cases, éclairés ou non.', run: (k, x) => { for (const f of k.foes(4)) k.attack(f, x.v.d); } },
  mise: { name: 'Mise à mort', cls: 'silas', cost: 2, rar: 'epique', art: 'skull', to: foe(5), n: { d: 6, e: 12 }, up: { d: 8, e: 16 },
    text: '{d} dégâts à 5 cases ; {e} si la cible est Marquée.', run: (k, x) => k.attack(x.foe, x.foe.mark ? x.v.e : x.v.d) },

  // --- Vesper, l'Occultiste ------------------------------------------------------------------------------
  pacte: { name: 'Pacte interdit', cls: 'vesper', cost: 0, rar: 'base', art: 'wound', to: none, n: { h: 2, d: 5 }, up: { h: 2, d: 8 },
    text: 'Perds {h} points de vie : ta prochaine attaque fait +{d}. Pioche 1.', need: (k, me) => (me.hp > 2 ? null : 'Trop peu de vie.'), run: (k, x) => { k.bleed(x.me, x.v.h); x.me.bonus += x.v.d; k.draw(x.me, 1); } },
  funeste: { name: 'Marque funeste', cls: 'vesper', cost: 1, rar: 'base', art: 'target', to: foe(4), n: { d: 2, m: 2 }, up: { d: 4, m: 2 },
    text: '{d} dégâts à 4 cases. La cible subit ensuite +{m} dégâts par attaque, jusqu’à sa mort.', run: (k, x) => { k.attack(x.foe, x.v.d); k.mark(x.foe, x.v.m); } },
  drain: { name: 'Drain vital', cls: 'vesper', cost: 1, rar: 'base', art: 'drop', to: foe(3), n: { d: 3, h: 1, e: 6 }, up: { d: 5, h: 2, e: 8 },
    text: '{d} dégâts à 3 cases. Regagne {h} point de vie.', boost: '{e} dégâts.', run: (k, x) => { k.attack(x.foe, x.b ? x.v.e : x.v.d); k.heal(x.me, x.v.h); } },
  rituel: { name: 'Rituel interdit', cls: 'vesper', cost: 2, rar: 'base', art: 'burst', to: none, n: { d: 4 }, up: { d: 7 },
    text: '{d} dégâts à tous les ennemis à 4 cases. Le donjon gagne 2 ombres.', run: (k, x) => { for (const f of k.foes(4)) k.attack(f, x.v.d); k.shadow(2); } },
  morts: { name: 'Écho des morts', cls: 'vesper', cost: 1, rar: 'base', art: 'skull', to: foe(4), n: { d: 2, e: 3 }, up: { d: 4, e: 4 },
    text: 'Dépense toutes tes Âmes : {d} dégâts à 4 cases, +{e} par Âme.', run: (k, x) => { const n = x.me.res; k.res(x.me, -n); k.attack(x.foe, x.v.d + n * x.v.e); } },
  poupee: { name: 'Poupée de cire', cls: 'vesper', cost: 1, rar: 'commune', art: 'hand', to: foe(4), n: { w: 4 }, up: { w: 7 },
    text: 'Un ennemi à 4 cases perd {w} dégâts cette manche et agit en dernier.', relay: 'pioche 1 carte.', run: (k, x) => { x.foe.late = true; k.weaken(x.foe, x.v.w); if (x.relay) k.draw(x.me, 1); } },
  sang: { name: 'Sang noir', cls: 'vesper', cost: 0, rar: 'commune', art: 'drop', to: none, n: { h: 3, c: 2 }, up: { h: 3, c: 3 },
    text: 'Perds {h} points de vie. +1 PA et pioche {c}.', need: (k, me) => (me.hp > 3 ? null : 'Trop peu de vie.'), run: (k, x) => { k.bleed(x.me, x.v.h); k.pa(x.me, 1); k.draw(x.me, x.v.c); } },
  larcin: { name: "Larcin d'ombre", cls: 'vesper', cost: 1, rar: 'rare', art: 'wind', to: none, n: { o: 2 }, up: { o: 3 }, once: true,
    text: 'Vole {o} ombres au donjon. Chacune devient une Âme. Une fois par combat.', run: (k, x) => k.res(x.me, k.steal(x.v.o)) },
  possession: { name: 'Possession', cls: 'vesper', cost: 2, rar: 'rare', art: 'eye', to: foe(4), n: { d: 3, w: 3 }, up: { d: 6, w: 4 },
    text: 'Un ennemi à 4 cases frappe ses voisins ennemis : ses propres dégâts, +{d}. Puis il perd {w} dégâts.', run: (k, x) => { const n = x.foe.intent?.dmg ?? 0; for (const f of k.around(x.foe.c, 1, 'foe')) if (f !== x.foe) k.attack(f, n + x.v.d); k.weaken(x.foe, x.v.w); } },
  vepres: { name: 'Les Vêpres', cls: 'vesper', cost: 3, rar: 'legendaire', art: 'bell', to: none, n: { d: 5 }, up: { d: 8 }, once: true,
    text: 'Marque tous les ennemis (+2 dégâts par attaque), puis {d} dégâts à chacun. Le donjon gagne 3 ombres.', run: (k, x) => { for (const f of k.foes(99)) { k.mark(f, 2); k.attack(f, x.v.d); } k.shadow(3); } },
};
for (const id in CARDS) CARDS[id].id = id;

/** 'frapper+' désigne la version affûtée de 'frapper'. */
export const base = (ref) => ref.replace('+', '');
export const card = (ref) => CARDS[base(ref)];
export const values = (ref) => (ref.endsWith('+') ? { ...card(ref).n, ...card(ref).up } : card(ref).n);
/** Texte d'une carte avec ses valeurs : accorde les mots, et tait ce qui vaut 0 avant l'affûtage. */
export const fill = (ref, s) => s?.replace(/\{(\w)\}/g, (_, k) => values(ref)[k])
  .replace(/\b(\d+) (dégât|point|carte|Réactif|ombre)s?(?!\p{L})/gu, (_, n, w) => `${n} ${w}${n > 1 ? 's' : ''}`)
  .replace(/(?<=^|\. )(Pioche 0|0 \p{L}+)[^.]*\.\s*/gu, '').trim();
export const findable = (cls) => Object.values(CARDS).filter((c) => !['base', 'wound'].includes(c.rar) && (!c.cls || c.cls === cls));
export const WEIGHT = { commune: 60, rare: 28, epique: 9, legendaire: 4, maudite: 9 };
