// Héros, ennemis, Desseins, reliques, événements et plans de salles.
// `res` : ressource propre au héros, tenue dans `unit.res`.
export const HEROES = {
  aldric: { name: 'Aldric', title: 'le Rempart', hp: 26, roles: ['Encaisser', 'Contrôler'],
    line: "Dernier soldat de la garde du Soleil. Avant le départ, les potiers du village ont recollé son armure pièce par pièce.",
    power: 'Plaques', powerText: 'Commence chaque combat avec 3 Plaques. Chacune annule 3 dégâts, puis se brise.',
    deck: ['lourde', 'lourde', 'provocation', 'rempart', 'onde', 'inebranlable'] },
  nyra: { name: 'Nyra', title: "l'Ombre", hp: 20, roles: ['Frapper', 'Contrôler'],
    line: 'Descendue une première fois avec cinq autres, remontée seule. Depuis, la lumière lui fait mal aux yeux.',
    power: 'Sournois', powerText: 'Ses lignes Sournois s’activent depuis le noir, ou contre un ennemi qu’un allié touche. Le noir ne la gêne pas et la cache des tireurs. Elle n’embrase jamais.',
    deck: ['sournoise', 'sournoise', 'ombre', 'fumee', 'piege', 'lames'] },
  ezekiel: { name: 'Ezekiel', title: "l'Arcaniste", hp: 20, roles: ['Frapper', 'Contrôler'], res: { name: 'Mana', icon: 'wave', start: 3, max: 5 },
    line: 'Renvoyé de l’Académie pour avoir annoncé la chute du soleil, trois ans avant qu’il tombe.',
    power: 'Mana', powerText: 'Commence avec 3 Mana, en gagne 1 par manche, 5 au plus. Il embrase ses cartes avec 2 Mana au lieu d’une braise, même dans le noir.',
    deck: ['eclair', 'eclair', 'deflagration', 'entrave', 'bouclier', 'echo'] },
  seraphine: { name: 'Seraphine', title: 'la Dévote', hp: 21, roles: ['Soutenir', 'Frapper'],
    line: 'Au couvent, elle veillait le soleil la nuit. Elle était de garde le soir où il est tombé.',
    power: 'Cierges', powerText: 'Ses cierges, 3 au plus, éclairent le plateau. Au début de chaque manche, chaque héros à 1 case d’un cierge gagne 2 Garde.',
    deck: ['lumiere', 'lumiere', 'sanctuaire', 'chatiment', 'grace', 'espoir'] },
  brom: { name: 'Brom', title: 'le Briseur', hp: 25, roles: ['Frapper', 'Encaisser'], res: { name: 'Rage', icon: 'wound', start: 0, max: 3 },
    line: 'Mineur pendant vingt ans. Il a creusé une partie de ces galeries et attend toujours sa paie.',
    power: 'Rage', powerText: 'Chaque fois qu’il perd de la vie, il gagne 1 Rage, 3 au plus. Chaque Rage donne +1 dégât à ses attaques. Il en perd 1 par manche.',
    deck: ['brutale', 'brutale', 'fureur', 'fracas', 'riposte', 'dernier'] },
  morrigan: { name: 'Morrigan', title: "l'Alchimiste", hp: 20, roles: ['Soutenir', 'Contrôler'], res: { name: 'Réactifs', icon: 'flask', start: 1, max: 3 },
    line: 'Guérisseuse du village. Sans soleil, son jardin est mort ; elle cherche en bas de quoi refaire ses remèdes.',
    power: 'Réactifs', powerText: 'Commence avec 1 Réactif. Chaque carte qu’elle sacrifie pour marcher en donne 1, 3 au plus. Ses fioles en dépensent 1 pour activer leur ligne Dosé.',
    deck: ['cocktail', 'cocktail', 'potion', 'nuage', 'acide', 'transmutation'] },
  silas: { name: 'Silas', title: 'le Traqueur', hp: 19, roles: ['Frapper', 'Soutenir'],
    line: 'Il piste la même bête depuis dix ans. Les dernières traces s’arrêtent à l’entrée du donjon.',
    power: 'Pisteur', powerText: 'Vise à distance même ce qui est dans le noir, là où les autres doivent éclairer leur cible.',
    deck: ['precis', 'precis', 'marque', 'perforant', 'immobilisante', 'instinct'] },
  vesper: { name: 'Vesper', title: "l'Occultiste", hp: 20, roles: ['Frapper', 'Contrôler'], res: { name: 'Âmes', icon: 'skull', start: 1, max: 5 },
    line: 'Avant la chute du soleil, elle a passé un marché avec le donjon. Elle vient demander à le rompre.',
    power: 'Âmes', powerText: 'Commence avec 1 Âme. Chaque ennemi qui meurt lui en donne 1, 5 au plus. Ses pouvoirs se paient en sang, ou en ombres pour le donjon.',
    deck: ['drain', 'drain', 'pacte', 'funeste', 'rituel', 'morts'] },
};
export const starter = (cls) => ['frapper', 'frapper', 'parer', 'parer', ...HEROES[cls].deck];

// `aim` : règle de ciblage, affichée telle quelle au joueur.
export const FOES = {
  rampant: { name: 'Rampant', hp: 8, mv: 4, dmg: 5, range: 1, cost: 2, aim: 'near', climbs: true, act: 'strike', rule: 'Attaque le héros le plus proche. Passe par le plafond : les obstacles ne l’arrêtent pas.' },
  veilleur: { name: 'Veilleur sourd', hp: 13, mv: 4, dmg: 7, range: 1, cost: 3, aim: 'last', act: 'strike', rule: 'Attaque le dernier héros à avoir joué une carte.' },
  mouchette: { name: 'Mouchette', hp: 6, mv: 4, dmg: 2, range: 1, cost: 2, aim: 'lantern', act: 'snuff', rule: 'Court vers la lanterne et lui vole 1 braise, puis disparaît dans le noir. Tue-la avant pour reprendre la braise.' },
  arbaletrier: { name: 'Arbalétrier emmuré', hp: 7, mv: 2, dmg: 5, range: 5, cost: 2, aim: 'farlit', act: 'shoot', rule: 'Tire sur le héros éclairé le plus éloigné, à 5 cases et sans obstacle.' },
  portebraise: { name: 'Porte-braise', hp: 7, mv: 2, dmg: 0, range: 0, cost: 1, aim: 'none', act: 'run', rule: 'N’attaque pas. Court vers la sortie. L’abattre rapporte 1 braise.' },
  concierge: { name: 'La Concierge', hp: 30, mv: 2, dmg: 8, range: 1, cost: 0, aim: 'near', act: 'strike', boss: true, rule: 'Une manche sur deux, abat son trousseau sur les cases marquées. Ses portes laissent entrer des Rampants : un héros devant la porte la bloque.' },
};
export const TRAITS = {
  cuirasse: { name: 'Cuirassé', text: 'Subit 1 dégât de moins par coup.' },
  enrage: { name: 'Enragé', text: '+2 dégâts sous la moitié de sa vie.' },
  avide: { name: "Voleur d'ombre", text: 'Chaque coup au but donne 1 ombre au donjon.' },
};

export const SCHEMES = {
  courant: { name: "Courant d'air", cost: 2, text: 'Au prochain combat, la lanterne éclaire 1 case de moins.' },
  faim: { name: 'Faim des murs', cost: 3, text: 'Un combat difficile garde le prochain coffre.' },
  renfort: { name: 'Renfort', cost: 4, text: 'Deux Rampants entrent à la 2e manche du prochain combat.' },
  embuscade: { name: 'Embuscade', cost: 4, text: 'La prochaine salle calme cache un combat.' },
  mue: { name: 'Mue', cost: 5, text: 'Un ennemi du prochain combat devient une élite.' },
};

export const RELICS = {
  gant: { name: 'Gant de faïence', aff: ['aldric', 'brom'], text: '+4 points de vie.', full: 'Ta première Garde de chaque combat est doublée.' },
  diapason: { name: "Diapason d'os", aff: ['silas', 'seraphine'], text: 'Ton premier Relais de chaque combat est actif d’office.', full: 'À chaque manche.' },
  verre: { name: 'Verre fumé', aff: ['nyra', 'vesper'], text: 'Aucun dégât supplémentaire dans le noir.', full: '+1 dégât quand tu attaques depuis le noir.' },
  meche: { name: 'Mèche tressée', aff: ['ezekiel', 'seraphine'], text: 'Ton premier embrasement de chaque combat est gratuit.', full: 'Les deux premiers.' },
  dent: { name: 'Dent de loup', aff: ['nyra', 'brom', 'silas'], text: '+1 dégât contre un ennemi indemne.', full: '+3 dégâts.' },
  suaire: { name: 'Suaire cousu', aff: ['morrigan', 'vesper', 'aldric'], text: 'Une fois par expédition, reste à 1 point de vie au lieu de tomber.', full: 'Et gagne alors 6 Garde.' },
  cle: { name: 'Clé sans dents', aff: [], text: 'Le groupe sait ce que cache chaque porte.' },
  bouche: { name: 'Bouche de pierre', aff: [], text: 'Le groupe voit aussi le Dessein suivant.' },
};

export const ROOMS = {
  entree: { name: 'Le Seuil', sign: 'air froid' },
  combat: { name: 'Salle hantée', sign: 'raclement' },
  elite: { name: 'Salle maudite', sign: 'raclement' },
  brasero: { name: 'Brasero', sign: 'odeur de cendre' },
  evenement: { name: 'Lieu étrange', sign: 'murmure' },
  coffre: { name: 'Réserve', sign: 'silence' },
  bivouac: { name: 'Bivouac', sign: 'silence' },
  gardien: { name: 'Loge de la Concierge', sign: 'cliquetis de clés' },
};

export const EVENTS = {
  puits: { name: 'Le puits qui récite', secret: true, text: 'Au fond, une voix lit une liste de noms, et les vôtres y sont. Sur la margelle, d’autres ont laissé des bagues et des couteaux.',
    options: [['jeter', 'Jeter une carte de départ', 'Seul à jeter : une carte épique ou légendaire. À plusieurs : une carte ordinaire chacun.'], ['garder', 'Ne rien jeter', 'Rien ne se passe.']] },
  table: { name: 'La table mise', secret: true, text: 'La nappe est propre et la soupe fume encore. Toute la table est accrochée au plafond, avec ses chaises et ses couverts.',
    options: [['manger', 'Manger', 'Rend 8 points de vie. Si tous mangent, le donjon gagne 3 ombres.'], ['jeuner', 'Se méfier', '+1 braise si personne d’autre ne se méfie.']] },
  morts: { name: 'Le camp des morts', secret: false, text: 'Un feu éteint, quatre couvertures, quatre corps. Le carnet s’arrête sur « demain on remonte ».',
    options: [['fouiller', 'Fouiller les sacs', 'Une relique. Le donjon gagne 2 ombres.'], ['veiller', 'Veiller les morts', 'Chaque héros oublie une Blessure, ou regagne 5 points de vie.']] },
};

// Plans de combat, 7 cases de large. # obstacle, h héros, f ennemis, E porte d'entrée, X fond de la salle, D porte de la Concierge.
export const PLANS = [
  ['..fXf..', '.f...f.', '.#...#.', '.......', '...#...', '.......', '.#...#.', '..h.h..', '..hEh..'],
  ['f..X..f', '..f.f..', '##...##', '.......', '.......', '##...##', '.......', '..h.h..', '..hEh..'],
  ['.f.X.f.', '...f...', '..#.#..', '.f...f.', '...#...', '.......', '#.....#', '..h.h..', '..hEh..'],
  ['f#.X.#f', '.......', '.f...f.', '..###..', '.......', '.......', '.#...#.', '..h.h..', '..hEh..'],
  ['..fX...', '#...f.#', '.......', '..#f...', '....#..', '.f.....', '.......', '..h.h..', '..hEh..'],
  ['.f.Xf..', '.#.#.#.', '..f....', '.#.#.#.', '....f..', '.......', '..h.h..', '..hEh..'],
  ['f..X..f', '.......', '.#f.f#.', '.#...#.', '.......', '..h.h..', '..hEh..'],
  ['...X...', '.f#.#f.', '.......', '#..f..#', '.......', '..#.#..', '.f.....', '..h.h..', '..hEh..'],
];
export const BOSS_PLAN = ['...D...', '.#...#.', '...f...', '.......', 'D.....D', '.......', '.#h.h#.', '..h.h..', '...D...'];
