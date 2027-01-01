// Ce qui agit en ce moment sur un héros, en clair. Lit la vue d'un joueur ; suit les règles de combat.js.
import { darkBlow, dist, freeBoosts } from './combat.js';
import { HEROES, RELICS } from './content.js';

/** Renvoie { good, bad, base } : listes de { icon, name, n, text, when }. `S` : { heroes, combat, bearer }. */
export function effectsOn(S, i) {
  const h = S.heroes[i], H = HEROES[h.cls], C = S.combat, u = C?.units.find((x) => x.id === `h${i}`), good = [], bad = [], base = [];
  const has = (r) => h.relics.includes(r), full = (r) => has(r) && RELICS[r].aff.includes(h.cls), add = (l, on, icon, name, n, text, when = '') => { if (on) l.push({ icon, name, n, text, when }); };
  if (u && !u.out) {
    const foes = C.units.filter((f) => f.side === 'foe' && !f.hidden), blow = foes.filter((f) => f.intent?.hit === u.id).reduce((n, f) => n + f.intent.dmg, 0) + (C.threat?.[u.id] ?? 0);
    const round = 'jusqu’à la fin de la manche', fight = 'jusqu’à la fin du combat', lured = foes.filter((f) => f.lure === u.id).length;
    add(good, u.guard, 'shield', 'Garde', u.guard, `Absorbe les ${u.guard} prochains dégâts.`, 'disparaît à la manche suivante');
    add(good, u.plates, 'shard', 'Plaques', u.plates, 'Quand un coup passe la Garde, une Plaque annule 3 dégâts, puis se brise.', fight);
    add(good, u.bonus, 'blade', 'Coup préparé', `+${u.bonus}`, `La prochaine attaque fait +${u.bonus} dégâts.`, 'une seule attaque');
    add(good, h.cls === 'brom' && u.res, 'wound', 'Rage', `+${u.res}`, `Chacune de ses attaques fait +${u.res} dégât${u.res > 1 ? 's' : ''}.`, 'baisse de 1 par manche');
    add(good, u.thorn, 'burst', 'Riposte', u.thorn, `Frapper ce héros au contact coûte ${u.thorn} dégâts.`, round);
    add(good, u.firm, 'shield', 'Inébranlable', '½', 'Chaque attaque reçue fait moitié moins de dégâts.', round);
    add(good, u.undying, 'skull', 'Tient bon', '', 'Ne descend pas sous 1 point de vie.', round);
    add(good, u.veil, 'wind', 'Caché', '', 'Aucun ennemi ne peut viser ce héros.', round);
    add(good, C.wall === u.id, 'shield', 'Rempart', '', 'Les attaques contre ses voisins se reportent sur ce héros.', round);
    add(good, u.relay && !u.down, 'relay', 'Relais prêt', '', C.last !== null && C.last !== u.id ? 'Un autre héros vient de jouer : ses lignes Relais s’activent.' : 'Le Diapason d’os active son prochain Relais.', 'jusqu’à la prochaine carte');
    const free = freeBoosts(S, u);
    add(good, free, 'flame', 'Embrasement gratuit', free > 1 ? free : '', 'Ne coûte ni braise ni Mana.', fight);
    add(good, full('gant') && !u.guarded, 'hand', 'Première Garde doublée', '×2', 'La prochaine Garde reçue compte double.', 'une seule fois');
    add(good, C.candles.some((k) => dist(C, k.c, u.c) <= 1), 'candle', 'Près d’un cierge', '+2', 'Donne 2 Garde au début de la prochaine manche, en restant ici.', 'à 1 case au plus');
    const dark = !C.lit[u.c];
    add(good, dark && h.cls === 'nyra', 'eye', 'Dans le noir', '', 'Ses lignes Sournois s’activent, et les tireurs ne la voient pas.', 'tant que Nyra y reste');
    add(bad, dark && h.cls !== 'nyra', 'eye', 'Dans le noir', has('verre') ? '' : `+${darkBlow(S)}`, has('verre') ? 'Le Verre fumé annule le dégât en plus. Embraser demande d’être dans la lumière.' : `Chaque coup d’un ennemi fait +${darkBlow(S)} dégât${darkBlow(S) > 1 ? 's' : ''}. Embraser demande d’être dans la lumière.`, 'jusqu’au retour dans la lumière');
    add(bad, blow, 'target', 'Visé', blow, `Les ennemis visibles préparent ${blow} dégât${blow > 1 ? 's' : ''} contre ce héros, avant sa Garde.`, 'si rien ne change');
    add(bad, lured, 'bell', 'Attire les coups', lured, `${lured} ennemi${lured > 1 ? 's visent' : ' vise'} ce héros en priorité.`, round);
    add(bad, u.fire, 'flame', 'Feu', u.fire, `Subit ${u.fire} dégât${u.fire > 1 ? 's' : ''} à la fin de la manche, puis le Feu baisse de 1.`);
    add(bad, C.burn?.some((k) => k.c === u.c), 'flame', 'Case brûlante', 3, 'Finir la manche ici coûte 3 dégâts. La case éclaire.', 'en sortant de la case');
    const mate = C.ties?.find((l) => l.includes(u.id))?.find((id) => id !== u.id);
    add(bad, mate, 'hook', 'Enchaîné', '½', mate ? `Enchaîné à ${S.heroes[+mate.slice(1)].name.split(' ')[0]}. Quand un ennemi blesse l’un, l’autre subit la moitié des dégâts.` : '', 'jusqu’à la mort du Chaînier');
    add(bad, u.rift, 'burst', 'Faille', '+2', 'La prochaine attaque reçue fait +2 dégâts.', 'une seule attaque');
    add(bad, u.root, 'trap', 'Entravé', '', 'Ne peut pas se déplacer.', round);
    add(bad, u.down, 'wound', 'À terre', '', 'Ne joue qu’une carte par manche, sans se déplacer. Un allié voisin peut aider à se relever.', 'jusqu’à cette aide');
  }
  add(good, S.ward, 'candle', 'Veillée', '', S.ward ? `Quelqu’un marche avec vous : ${S.ward.name}. La prochaine chute du groupe n’aura pas lieu : il restera 1 point de vie, et 5 Garde.` : '', 'une seule fois');
  add(good, (C ? C.lantern.on === `h${i}` : S.bearer === i), 'lantern', 'Porte la lanterne', '', C ? 'La lumière du groupe suit ce héros.' : 'Ce héros choisit les portes.');
  add(bad, h.wounds, 'wound', h.wounds > 1 ? 'Blessures' : 'Blessure', h.wounds, h.wounds >= 3 ? 'Sa prochaine chute sera mortelle.' : 'Autant de cartes injouables dans son deck. À 3 Blessures, la chute suivante est mortelle.', 'le bivouac peut en retirer');
  add(good, h.grudge, 'pierre', 'Rancune', h.grudge, `+${h.grudge * 2} à son prochain jet de butin.`, 'jusqu’au prochain objet gagné');
  add(base, true, H.res?.icon ?? 'eye', H.power, '', H.powerText);
  for (const r of h.relics) add(base, true, 'chest', RELICS[r].name, '', `${RELICS[r].text}${full(r) ? ` ${RELICS[r].full}` : ''}${r === 'suaire' && h.shroud ? ' Déjà servi.' : ''}`);
  return { good, bad, base };
}
