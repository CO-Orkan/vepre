// Ce que veut dire chaque mot d'une carte. Les explications suivent le moteur (combat.js) : à corriger ensemble.
import { card, fill } from './cards.js';
import { HEROES } from './content.js';

/** Les lignes conditionnelles d'une carte : nom, icône, et ce qu'il faut pour les activer. */
export const LINES = {
  relay: { name: 'Relais', icon: 'relay', text: () => 'S’active si la dernière carte jouée, tous joueurs confondus, vient d’un autre héros que toi. Alternez, et l’ordre devient une arme.' },
  sly: { name: 'Sournois', icon: 'eye', text: () => 'S’active si Nyra est dans le noir, ou si un allié debout touche déjà la cible.' },
  dose: { name: 'Dosé', icon: 'flask', text: () => 'S’active tout seul si Morrigan a au moins 1 Réactif, et le dépense.' },
  boost: { name: 'Embrasé', icon: 'flame', text: (K, cls) => (cls === 'nyra' ? 'Une carte embrasée brûle 1 braise pour un effet plus fort. Mais Nyra n’embrase jamais : elle ne peut pas utiliser cette ligne.'
    : cls === 'ezekiel' ? 'Bouton Embraser. En plus du coût en PA, Ezekiel dépense 2 Mana, même dans le noir. S’il n’en a pas assez, il lui faut 1 braise et être dans la lumière.'
      : 'Bouton Embraser. En plus du coût en PA, tu brûles 1 braise de la lanterne : il faut être dans la lumière. Cette braise devient une ombre pour le donjon.') },
};
const WORDS = [
  [/Garde/, 'Garde', 'shield', 'Absorbe les dégâts avant les points de vie. Disparaît au début de la manche suivante.'],
  [/Plaque/, 'Plaque', 'shard', 'Quand une attaque passe la Garde, une Plaque annule 3 dégâts, puis se brise. 5 au plus.'],
  [/Feu/, 'Feu', 'flame', 'À la fin de la manche, la cible perd autant de points de vie que son Feu, qui baisse ensuite de 1. Le Feu s’additionne.'],
  [/Faille/, 'Faille', 'burst', 'La prochaine attaque reçue fait +2 dégâts, puis la Faille se referme.'],
  [/Entrav/, 'Entravé', 'trap', 'Ne peut plus se déplacer jusqu’à la fin de la manche, mais peut encore frapper ce qui est à sa portée.'],
  [/Étourdi/, 'Étourdi', 'wave', 'Perd son action cette manche. La Concierge, elle, perd seulement 3 dégâts.'],
  [/Marqu|subit ensuite/, 'Marqué', 'target', 'Chaque attaque reçue fait plus mal, jusqu’à la mort de la cible. Deux marques ne s’additionnent pas : la plus forte compte.'],
  [/Pi[èé]ge/, 'Piège', 'trap', 'Se déclenche sur le premier ennemi qui entre dans la case, qu’il marche ou qu’on l’y pousse, et l’arrête. Sans danger pour les héros.'],
  [/[Cc]ierge/, 'Cierge', 'candle', 'Éclaire les cases autour de lui. Au début de chaque manche, un héros à 1 case gagne 2 Garde. 3 au plus : le plus ancien s’éteint.'],
  [/nuage/i, 'Nuage', 'wind', 'Reste en place. À la fin de chaque manche, il blesse les ennemis au centre et à 1 case.'],
  [/(perd|perdent) \d+ dégâts/, 'Perdre des dégâts', 'wound', 'L’ennemi frappera moins fort, jusqu’à la fin de la manche.'],
  [/Mana/, 'Mana', 'wave', 'La réserve d’Ezekiel : 3 au départ, +1 par manche, 5 au plus. 2 Mana embrasent une carte.'],
  [/Rage/, 'Rage', 'wound', 'Chaque Rage donne +1 dégât aux attaques de Brom. Il en gagne en perdant de la vie, 3 au plus, et en perd 1 par manche.'],
  [/Âme/, 'Âme', 'skull', 'Vesper en gagne 1 chaque fois qu’un ennemi meurt, 5 au plus.'],
  [/Réactif/, 'Réactif', 'flask', 'Morrigan en gagne 1 à chaque carte sacrifiée pour marcher, 3 au plus.'],
  [/Blessure/, 'Blessure', 'wound', 'Une carte morte qui encombre ton deck : chaque chute en ajoute une. Tomber avec 3 Blessures, c’est mourir.'],
  [/ombres?\b/, 'Ombres', 'drop', 'La monnaie du donjon. Quand il en a assez, il déclenche le Dessein affiché en haut à droite.'],
  [/braises?\b/, 'Braises', 'lantern', 'Les 10 braises de la lanterne sont communes à tout le groupe. Moins il y en a, moins elle éclaire loin.'],
  [/éclair(é|e)/, 'Lumière', 'candle', 'Est éclairé ce qui se trouve assez près de la lanterne ou d’un cierge. Sous 7 braises, puis sous 3, la lanterne porte moins loin.'],
  [/voisin|contact/, 'Voisin, au contact', 'hand', 'À 1 case, sans compter les diagonales.'],
  [/\bPA\b/, 'PA', 'step', 'Points d’action. Chaque héros en reçoit 3 par manche ; ceux qui restent sont perdus.'],
];

/** Tout ce que la fiche détaillée affiche. `cls` : le héros qui tient la carte, s'il est connu. */
export function explain(ref, cls = card(ref).cls) {
  const K = card(ref), { to } = K, lines = Object.entries(LINES).filter(([k]) => K[k]).map(([k, l]) => ({ k, ...l, effect: fill(ref, K[k]), text: l.text(K, cls) }));
  const all = [K.text, ...lines.map((l) => K[l.k])].join(' ');
  const words = WORDS.filter(([re, name]) => re.test(all) && !(name === 'Blessure' && K.dead)).map(([, name, icon, text]) => ({ name, icon, text }));
  if (to.kind === 'foe' && to.range > 1) words.unshift({ name: `Portée ${to.range}`, icon: 'target', text: to.dark ? 'La cible doit être éclairée, et il te faut un chemin libre jusqu’à elle.' : cls === 'silas' ? 'Silas vise même dans le noir. Aucun obstacle ne doit couper la ligne de tir.' : 'Au-delà du contact, la cible doit être éclairée, et aucun obstacle ne doit couper la ligne de tir.' });
  if (K.once) words.push({ name: 'Une fois par combat', icon: 'bell', text: 'Jouée, la carte quitte le jeu jusqu’à la fin du combat. Elle revient pour le suivant.' });
  if (K.dead) words.push({ name: 'Sacrifier', icon: 'step', text: 'Toute carte peut être sacrifiée, sans PA, pour marcher de 2 cases. C’est le seul usage d’une Blessure.' });
  const aim = { foe: to.range > 1 ? `Un ennemi, à ${to.range} cases` : 'Un ennemi au contact', ally: `${to.self ? 'Un héros, toi compris' : 'Un allié'}, à ${to.range} case${to.range > 1 ? 's' : ''}`, cell: `Une case, à ${to.range} cases`, none: K.dead ? 'Injouable' : 'Sans cible' }[to.kind];
  const better = !ref.endsWith('+') && K.up ? [fill(`${ref}+`, K.text), ...lines.filter((l) => fill(`${ref}+`, K[l.k]) !== l.effect).map((l) => `${l.name} : ${fill(`${ref}+`, K[l.k])}`)].join(' ') : '';
  return { aim, lines, words, better, owner: K.cls ? HEROES[K.cls].name : 'Tous les héros' };
}
