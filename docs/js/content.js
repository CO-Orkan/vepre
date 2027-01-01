// Héros, ennemis, Desseins, reliques, événements et plans de salles.
export const HEROES = {
  tancrede: { name: 'Tancrède Houx', title: 'le Chevalier fêlé', hp: 26, roles: ['Encaisser', 'Contrôler'],
    line: "Il s'excuse avant de frapper. Son armure de faïence est recollée à l'or.",
    power: 'Plaques', powerText: 'Commence chaque combat avec 3 Plaques. Chacune annule 3 dégâts, puis se brise.',
    deck: ['offert', 'offert', 'epaule', 'epaule', 'eclats', 'rempart'] },
  maelle: { name: 'Maëlle Corvin', title: 'la Sonneuse', hp: 20, roles: ['Contrôler', 'Soutenir'],
    line: 'Autoritaire, ponctuelle, sourde d’une oreille. Elle porte la dernière cloche de la surface.',
    power: 'Glas', powerText: 'Chaque carte jouée par un allié avance le Glas. Quand il est plein, la cloche étourdit un ennemi de ton choix.',
    deck: ['tintement', 'tintement', 'battant', 'battant', 'contretemps', 'volee'] },
  isaure: { name: 'Isaure Vane', title: "l'Éteinte", hp: 19, roles: ['Encaisser', 'Frapper'],
    line: 'Brûlée par une braise, elle ne dit pas quand. La lumière lui fait mal aux yeux.',
    power: 'Nuit', powerText: 'Ne peut pas embraser. Dans le noir, elle ne subit aucun malus, échappe aux tirs, et ses lignes Nuit s’activent.',
    deck: ['sourde', 'sourde', 'ombre', 'ombre', 'moucher', 'execution'] },
  anselme: { name: 'Anselme Poix', title: 'le Cirier', hp: 20, roles: ['Frapper', 'Soutenir'],
    line: 'Moine jovial. Il a perdu la foi mais gardé les bougies.',
    power: 'Cierges', powerText: 'Jusqu’à 3 cierges sur le plateau. Ils éclairent, et ils explosent très bien.',
    deck: ['cierge', 'cierge', 'cire', 'cire', 'bruler', 'veillee'] },
};
export const starter = (cls) => ['frapper', 'frapper', 'parer', 'parer', ...HEROES[cls].deck];

// `aim` : règle de ciblage, affichée telle quelle au joueur.
export const FOES = {
  rampant: { name: 'Rampant', hp: 6, mv: 4, dmg: 5, range: 1, cost: 2, aim: 'near', climbs: true, act: 'strike', rule: 'Attaque le héros le plus proche. Passe par le plafond : les obstacles ne l’arrêtent pas.' },
  veilleur: { name: 'Veilleur sourd', hp: 9, mv: 4, dmg: 7, range: 1, cost: 3, aim: 'last', act: 'strike', rule: 'Attaque le dernier héros à avoir joué une carte.' },
  mouchette: { name: 'Mouchette', hp: 5, mv: 4, dmg: 2, range: 1, cost: 2, aim: 'lantern', act: 'snuff', rule: 'Court vers la lanterne et lui vole 1 braise, puis disparaît dans le noir. Tue-la avant pour reprendre la braise.' },
  arbaletrier: { name: 'Arbalétrier emmuré', hp: 5, mv: 2, dmg: 5, range: 5, cost: 2, aim: 'farlit', act: 'shoot', rule: 'Tire sur le héros éclairé le plus éloigné, à 5 cases et sans obstacle.' },
  portebraise: { name: 'Porte-braise', hp: 6, mv: 2, dmg: 0, range: 0, cost: 1, aim: 'none', act: 'run', rule: 'N’attaque pas. Court vers la sortie. L’abattre rapporte 1 braise.' },
  concierge: { name: 'La Concierge', hp: 30, mv: 2, dmg: 8, range: 1, cost: 0, aim: 'near', act: 'strike', boss: true, rule: 'Une manche sur deux, abat son trousseau sur les cases marquées. Ses portes laissent entrer des Rampants : un héros devant la porte la bloque.' },
};
export const TRAITS = {
  cuirasse: { name: 'Cuirassé', text: 'Subit 1 dégât de moins par coup.' },
  enrage: { name: 'Enragé', text: '+2 dégâts sous la moitié de sa vie.' },
  avide: { name: "Voleur d'ombre", text: 'Chaque coup au but donne 1 ombre au donjon.' },
};

export const SCHEMES = {
  courant: { name: "Courant d'air", cost: 2, text: 'Au prochain combat, la lanterne éclaire 1 case de moins.' },
  faim: { name: 'Faim des murs', cost: 3, text: 'Le prochain coffre est gardé par ce qui vit dedans.' },
  renfort: { name: 'Renfort', cost: 4, text: 'Deux Rampants entrent à la 2e manche du prochain combat.' },
  embuscade: { name: 'Embuscade', cost: 4, text: 'La prochaine salle calme cache un combat.' },
  mue: { name: 'Mue', cost: 5, text: 'Un ennemi du prochain combat devient une élite.' },
};

export const RELICS = {
  gant: { name: 'Gant de faïence', aff: ['tancrede'], text: '+4 points de vie.', full: 'Ta première Garde de chaque combat est doublée.' },
  diapason: { name: "Diapason d'os", aff: ['maelle'], text: 'Ton premier Relais de chaque combat est actif d’office.', full: 'À chaque manche.' },
  verre: { name: 'Verre fumé', aff: ['isaure'], text: 'Aucun dégât supplémentaire dans le noir.', full: '+1 dégât quand tu attaques depuis le noir.' },
  meche: { name: 'Mèche tressée', aff: ['anselme'], text: 'Ton premier embrasement de chaque combat est gratuit.', full: 'Les deux premiers.' },
  dent: { name: 'Dent de loup', aff: ['tancrede', 'isaure'], text: '+1 dégât contre un ennemi indemne.', full: '+3 dégâts.' },
  suaire: { name: 'Suaire cousu', aff: ['maelle', 'anselme'], text: 'Une fois par expédition, reste à 1 point de vie au lieu de tomber.', full: 'Et gagne alors 6 Garde.' },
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
  puits: { name: 'Le puits qui récite', secret: true, text: 'Une voix au fond égrène des noms. Elle marque un silence avant le vôtre. On peut jeter quelque chose.',
    options: [['jeter', 'Jeter une carte de départ', 'Seul à jeter : une carte épique ou légendaire. À plusieurs : une carte ordinaire chacun.'], ['garder', 'Ne rien jeter', 'Rien ne se passe.']] },
  table: { name: 'La table mise', secret: true, text: 'Nappe blanche, vapeur sur la soupe. Le couvert est dressé au plafond, et pourtant rien ne tombe.',
    options: [['manger', 'Manger', 'Rend 8 points de vie. Si tous mangent, le donjon gagne 3 ombres.'], ['jeuner', 'Se méfier', 'Une braise brille sous l’assiette si personne d’autre ne jeûne.']] },
  morts: { name: 'Le camp des morts', secret: false, text: 'Un feu éteint, quatre couchages. Sur la dernière page du carnet : « demain on remonte ».',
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
