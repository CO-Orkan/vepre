// Héros, ennemis, Desseins, reliques, événements et plans de salles.
// `res` : ressource propre au héros, tenue dans `unit.res`.
export const HEROES = {
  aldric: { name: 'Aldric', title: 'le Rempart', hp: 26, roles: ['Encaisser', 'Contrôler'],
    line: "Dernier soldat de la garde du Soleil. Avant le départ, les potiers du village ont recollé son armure pièce par pièce.",
    power: 'Plaques', powerText: 'Commence chaque combat avec 3 Plaques. Chacune annule 3 dégâts, puis se brise.',
    deck: ['lourde', 'lourde', 'provocation', 'rempart', 'onde', 'inebranlable'] },
  nyra: { name: 'Nyra', title: 'l’Ombre', hp: 20, roles: ['Frapper', 'Contrôler'],
    line: 'Descendue une première fois avec cinq autres, remontée seule. Depuis, la lumière lui fait mal aux yeux.',
    power: 'Sournois', powerText: 'Ses lignes Sournois s’activent depuis le noir, ou contre un ennemi qu’un allié touche. Le noir ne la gêne pas et la cache des tireurs. Elle n’embrase jamais.',
    deck: ['sournoise', 'sournoise', 'ombre', 'fumee', 'piege', 'lames'] },
  ezekiel: { name: 'Ezekiel', title: 'l’Arcaniste', hp: 20, roles: ['Frapper', 'Contrôler'], res: { name: 'Mana', icon: 'wave', start: 3, max: 5 },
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
  morrigan: { name: 'Morrigan', title: 'l’Alchimiste', hp: 20, roles: ['Soutenir', 'Contrôler'], res: { name: 'Réactifs', icon: 'flask', start: 1, max: 3 },
    line: 'Guérisseuse du village. Sans soleil, son jardin est mort ; elle cherche en bas de quoi refaire ses remèdes.',
    power: 'Réactifs', powerText: 'Commence avec 1 Réactif. Chaque carte qu’elle sacrifie pour marcher en donne 1, 3 au plus. Ses fioles en dépensent 1 pour activer leur ligne Dosé.',
    deck: ['cocktail', 'cocktail', 'potion', 'nuage', 'acide', 'transmutation'] },
  silas: { name: 'Silas', title: 'le Traqueur', hp: 19, roles: ['Frapper', 'Soutenir'],
    line: 'Il piste la même bête depuis dix ans. Les dernières traces s’arrêtent à l’entrée du donjon.',
    power: 'Pisteur', powerText: 'Vise à distance même ce qui est dans le noir, là où les autres doivent éclairer leur cible.',
    deck: ['precis', 'precis', 'marque', 'perforant', 'immobilisante', 'instinct'] },
  vesper: { name: 'Vesper', title: 'l’Occultiste', hp: 20, roles: ['Frapper', 'Contrôler'], res: { name: 'Âmes', icon: 'skull', start: 1, max: 5 },
    line: 'Avant la chute du soleil, elle a passé un marché avec le donjon. Elle vient demander à le rompre.',
    power: 'Âmes', powerText: 'Commence avec 1 Âme. Chaque ennemi qui meurt lui en donne 1, 5 au plus. Ses pouvoirs se paient en sang, ou en ombres pour le donjon.',
    deck: ['drain', 'drain', 'pacte', 'funeste', 'rituel', 'morts'] },
};
/** Paquetages : un second deck de départ par héros, ouvert avec les vestiges. Il change la façon de jouer, pas la puissance. */
export const PACKS = {
  aldric: { name: 'Le bouclier brisé', text: 'Casse ses Plaques pour blesser tout ce qui l’entoure.', deck: ['lourde', 'eclats', 'tendu', 'provocation', 'onde', 'inebranlable'] },
  nyra: { name: 'Les poches pleines', text: 'Deux pièges, de la poudre dans les yeux, puis le coup de grâce.', deck: ['sournoise', 'execution', 'poudre', 'piege', 'piege', 'ombre'] },
  ezekiel: { name: 'Le livre roussi', text: 'Met le feu, puis déplace les ennemis à sa guise.', deck: ['feu', 'feu', 'eclair', 'tele', 'entrave', 'echo'] },
  seraphine: { name: 'Les deux mains prises', text: 'Renforce les coups des autres, et frappe davantage.', deck: ['lumiere', 'sanctuaire', 'chatiment', 'chatiment', 'benediction', 'grace'] },
  brom: { name: 'Le sang d’abord', text: 'Se blesse pour monter en Rage, puis frappe tout autour.', deck: ['brutale', 'moulinet', 'moulinet', 'saignee', 'fureur', 'dernier'] },
  morrigan: { name: 'La trousse froide', text: 'Gèle, protège, et garde ses Réactifs pour les autres.', deck: ['cocktail', 'givre', 'elixir', 'potion', 'acide', 'distiller'] },
  silas: { name: 'Collets et braises', text: 'Pose des collets, allume, et recule.', deck: ['precis', 'enflammee', 'enflammee', 'collet', 'marque', 'repli'] },
  vesper: { name: 'La poupée de cire', text: 'Paie en sang pour tenir un ennemi à sa place.', deck: ['drain', 'funeste', 'poupee', 'sang', 'pacte', 'morts'] },
};
export const starter = (cls, pack = false) => ['frapper', 'frapper', 'parer', 'parer', ...(pack ? PACKS : HEROES)[cls].deck];

// `aim` : règle de ciblage, affichée telle quelle au joueur.
export const FOES = {
  rampant: { name: 'Rampant', hp: 8, mv: 4, dmg: 5, range: 1, cost: 2, aim: 'near', climbs: true, act: 'strike', rule: 'Attaque le héros le plus proche. Passe par le plafond : les obstacles ne l’arrêtent pas.' },
  veilleur: { name: 'Veilleur sourd', hp: 13, mv: 4, dmg: 7, range: 1, cost: 3, aim: 'last', act: 'strike', rule: 'Attaque le dernier héros à avoir joué une carte.' },
  mouchette: { name: 'Mouchette', hp: 6, mv: 4, dmg: 2, range: 1, cost: 2, aim: 'lantern', act: 'snuff', rule: 'Court vers la lanterne et lui vole 1 braise, puis disparaît dans le noir. Tue-la avant pour reprendre la braise.' },
  arbaletrier: { name: 'Arbalétrier emmuré', hp: 7, mv: 2, dmg: 5, range: 5, cost: 2, aim: 'farlit', act: 'shoot', rule: 'Tire sur le héros éclairé le plus éloigné, à 5 cases et sans obstacle.' },
  portebraise: { name: 'Porte-braise', hp: 7, mv: 2, dmg: 0, range: 0, cost: 1, aim: 'none', act: 'run', rule: 'N’attaque pas. Court vers la sortie. L’abattre rapporte 1 braise.' },
  concierge: { name: 'La Concierge', hp: 30, mv: 2, dmg: 8, range: 1, cost: 0, aim: 'near', act: 'strike', boss: true, rule: 'Une manche sur deux, abat son trousseau sur les cases marquées. Ses portes laissent entrer des Rampants : un héros devant la porte la bloque.' },
  // Le mort d'une autre expédition. Portée et dégâts viennent de la carte qu'il annonce.
  revenant: { name: 'Revenant', hp: 20, mv: 3, dmg: 5, range: 1, cost: 0, aim: 'near', act: 'card', tough: true, rule: 'Joue une carte de son ancien deck à chaque manche, et l’annonce. Attaque le héros le plus proche. Le vaincre le libère, et vous rend ses cartes.' },
  // Étage 2, la Nef inverse
  choriste: { name: 'Choriste', hp: 8, mv: 2, dmg: 3, range: 3, cost: 3, aim: 'near', act: 'chant', rule: 'Tant qu’il vit, chaque autre ennemi fait +1 dégât. Crie sur le héros le plus proche, à 3 cases et sans obstacle.' },
  penitent: { name: 'Pénitent', hp: 13, mv: 3, dmg: 5, range: 1, cost: 3, aim: 'near', act: 'strike', rule: 'Attaque le héros le plus proche. Le frapper au contact coûte 2 points de vie à chaque coup.' },
  reliquaire: { name: 'Reliquaire', hp: 10, mv: 4, dmg: 3, range: 1, cost: 2, aim: 'last', act: 'strike', rule: 'Attaque le dernier héros à avoir joué, et lui vole la dernière carte de sa défausse. Le tuer la rend.' },
  bedeau: { name: 'Bedeau', hp: 12, mv: 2, dmg: 4, range: 4, cost: 3, aim: 'farlit', act: 'hook', rule: 'Accroche le héros éclairé le plus éloigné, à 4 cases et sans obstacle, puis le tire de 3 cases vers lui.' },
  ossuaire: { name: 'Ossuaire', hp: 12, mv: 2, dmg: 5, range: 1, cost: 4, aim: 'near', act: 'strike', rule: 'Attaque le héros le plus proche. À sa mort, il en sort deux Rampants à moitié de leur vie.' },
  basse: { name: 'La Basse', hp: 30, mv: 0, dmg: 4, range: 1, cost: 0, aim: 'near', act: 'strike', boss: true, voice: 'grondement', rule: 'Ne bouge pas, et frappe ce qui la touche quand elle ne chante pas. Chante le Grondement.' },
  tenor: { name: 'Le Ténor', hp: 30, mv: 0, dmg: 4, range: 1, cost: 0, aim: 'near', act: 'strike', boss: true, voice: 'appel', rule: 'Ne bouge pas, et frappe ce qui le touche quand il ne chante pas. Chante l’Appel.' },
  soprano: { name: 'La Soprano', hp: 30, mv: 0, dmg: 4, range: 1, cost: 0, aim: 'near', act: 'strike', boss: true, voice: 'cri', rule: 'Ne bouge pas, et frappe ce qui la touche quand elle ne chante pas. Chante le Cri.' },
  // Étage 3, la Forge du couchant. `ash` : ne craint pas les cases brûlantes.
  coulee: { name: 'Coulée', hp: 10, mv: 3, dmg: 5, range: 1, cost: 3, aim: 'near', act: 'strike', ash: true, rule: 'Attaque le héros le plus proche. Les cases qu’elle traverse, et celle où elle meurt, brûlent jusqu’à la fin de la manche suivante.' },
  forgeur: { name: 'Forgeur', hp: 16, mv: 2, dmg: 5, range: 1, cost: 4, aim: 'near', act: 'strike', rule: 'Attaque le héros le plus proche. Chaque manche passée sans recevoir de dégâts lui donne +2 dégâts, jusqu’à +6. Le blesser remet tout à zéro.' },
  aveugle: { name: 'Aveugle-né', hp: 9, mv: 4, dmg: 4, range: 1, cost: 3, aim: 'dark', act: 'strike', rule: 'Cherche d’abord un héros dans le noir, et lui fait deux fois plus mal. Sinon, attaque le plus proche.' },
  chainier: { name: 'Chaînier', hp: 12, mv: 2, dmg: 4, range: 3, cost: 3, aim: 'near', act: 'bind', rule: 'Frappe à 3 cases, sans obstacle, et enchaîne sa cible à l’allié le plus proche. Tant qu’il vit, chacun subit aussi la moitié des dégâts que l’autre reçoit.' },
  mineur: { name: 'Mineur de lumière', hp: 7, mv: 2, dmg: 3, range: 1, cost: 2, aim: 'near', act: 'stoke', rule: 'Reste à l’écart. À chaque manche, brûle 1 ombre du donjon pour donner 4 Garde aux autres ennemis. Sans ombre, ou seul, il attaque.' },
  // Sous l'étage 3. Son Garde baisse d'un quart pour chaque mort rallié.
  couvrefeu: { name: 'Le Couvre-feu', hp: 100, mv: 3, dmg: 10, range: 1, cost: 0, aim: 'near', act: 'strike', boss: true, ash: true, rule: 'À chaque manche, son fer lui donne de la Garde. Chaque mort rallié lui en retire un quart. Une manche sur deux, il sonne en plus de frapper : d’abord tout près de lui, la fois suivante partout ailleurs. À la moitié de sa vie, il couvre la lanterne, et sonne à chaque manche.' },
  allumeur: { name: 'L’Allumeur', hp: 96, mv: 3, dmg: 7, range: 2, cost: 0, aim: 'near', act: 'strike', boss: true, ash: true, rule: 'Éteint les réverbères marqués, sauf si un héros se tient à côté. De chaque réverbère éteint sort un Aveugle-né. Chaque réverbère éteint lui donne +1 dégât. Sous les deux tiers de sa vie, il vise le Porteur et lui prend des braises. Sous le tiers, il souffle tout.' },
};
/** La première expédition : ils attendent au fond, autour du soleil. Ils prennent les places que vos morts laissent libres. */
export const ELDERS = [
  { id: 'odile', cls: 'silas', name: 'Odile', line: 'Elle tient encore un bout de corde. L’autre est resté en haut.', deck: ['precis', 'perforant', 'immobilisante', 'precis'] },
  { id: 'anselme', cls: 'aldric', name: 'Anselme', line: 'Il demande l’heure. Il la demandait déjà avant que vous arriviez.', deck: ['lourde', 'rempart', 'onde', 'parer'] },
  { id: 'maur', cls: 'morrigan', name: 'Maur', line: 'Il a gardé du pain pour le retour, dans un linge. Le linge est plié en quatre.', deck: ['cocktail', 'potion', 'acide', 'potion'] },
  { id: 'ysabeau', cls: 'ezekiel', name: 'Ysabeau', line: 'Elle comptait les jours sur la pierre. Elle s’est arrêtée à neuf mille.', deck: ['eclair', 'bouclier', 'entrave', 'eclair'] },
];
/** Les chants du Chœur. Assez de dégâts à celui qui chante, et le chant se brise. */
export const SONGS = {
  grondement: { name: 'Grondement', icon: 'wave', text: 'Frappe les colonnes marquées et y éteint les cierges.' },
  appel: { name: 'Appel', icon: 'bell', text: 'Un mort se relève et rejoint le combat. Deux à quatre héros.' },
  cri: { name: 'Cri', icon: 'burst', text: 'Blesse chaque héros éclairé, où qu’il soit, et souffle 1 braise.' },
};
export const TRAITS = {
  cuirasse: { name: 'Cuirassé', text: 'Subit 1 dégât de moins par coup.' },
  enrage: { name: 'Enragé', text: '+2 dégâts sous la moitié de sa vie.' },
  avide: { name: "Voleur d'ombre", text: 'Chaque coup au but donne 1 ombre au donjon.' },
};

export const SCHEMES = {
  courant: { name: "Courant d'air", cost: 2, text: 'Au prochain combat, la lanterne éclaire 2 cases de moins.' },
  froid: { name: 'Froid de cave', cost: 3, now: true, art: 'givre', text: 'Chaque héros perd 4 points de vie, tout de suite.' },
  faim: { name: 'Faim des murs', cost: 3, text: 'La lanterne perd 2 braises, tout de suite. Un combat difficile garde le prochain coffre.' },
  renfort: { name: 'Renfort', cost: 4, text: 'Au prochain combat, des ennemis entrent à la 2e manche, puis à la 4e : deux ou trois à chaque fois.' },
  embuscade: { name: 'Embuscade', cost: 4, text: 'La prochaine salle calme cache un combat, même un bivouac. Vous le commencez avec 1 PA de moins.' },
  fievre: { name: 'Fièvre', cost: 5, now: true, art: 'blessure', text: 'Chaque héros reçoit une Blessure dans son deck, tout de suite.' },
  rappel: { name: 'Rappel', cost: 5, deep: true, text: 'Le Couvre-feu reprend un mort : un allié redevient silencieux, un silencieux vous attaque.' },
  mue: { name: 'Mue', cost: 5, text: 'La moitié des ennemis du prochain combat deviennent des élites. Si c’est un gardien, il gagne un cinquième de vie.' },
};

/** Chaque Dessein accompli renforce le gardien de l'étage, pour de bon. */
export const WRATH = 0.03;
/** Les Ténèbres : dix paliers. Chacun ajoute sa règle à celles d'avant. Les nombres sont lus par le moteur. */
export const GLOOM = [
  { name: 'Huile coupée', text: 'L’expédition part avec 8 braises au lieu de 10.' },
  { name: 'Oreilles fines', text: 'Le bruit d’un combat donne 1 ombre par manche au donjon dès la 5e manche, au lieu de la 7e.' },
  { name: 'Vieille rancune', text: 'Chaque Dessein coûte 1 ombre de moins au donjon.' },
  { name: 'Meutes', text: 'Les ennemis sont plus nombreux dans chaque salle et pendant la Remontée.' },
  { name: 'Lits froids', text: 'Au bivouac, soigner rend 6 points de vie au lieu de 10.' },
  { name: 'Lames neuves', text: 'Chaque attaque d’un ennemi fait 1 dégât de plus.' },
  { name: 'Portes muettes', text: 'Plus aucun indice derrière les portes inconnues. Il faut les éclairer, ou entrer.' },
  { name: 'Gardiens réveillés', text: 'Les gardiens ont un cinquième de vie en plus.' },
  { name: 'Mal remis', text: 'Chaque héros part avec une Blessure dans son deck.' },
  { name: 'Sans lune', text: 'La lanterne éclaire 1 case de moins, avec un minimum de 1. Dans le noir, chaque coup fait 2 dégâts de plus au lieu de 1.' },
];
export const RELICS = {
  gant: { name: 'Gant de faïence', aff: ['aldric', 'brom'], text: '+4 points de vie.', full: 'Ta première Garde de chaque combat est doublée.' },
  diapason: { name: "Diapason d'os", aff: ['silas', 'seraphine'], text: 'Ton premier Relais de chaque combat est actif d’office.', full: 'À chaque manche.' },
  verre: { name: 'Verre fumé', aff: ['nyra', 'vesper'], text: 'Aucun dégât supplémentaire dans le noir.', full: '+1 dégât quand tu attaques depuis le noir.' },
  meche: { name: 'Mèche tressée', aff: ['ezekiel', 'seraphine'], text: 'Ton premier embrasement de chaque combat est gratuit.', full: 'Les deux premiers.' },
  dent: { name: 'Dent de loup', aff: ['nyra', 'brom', 'silas'], text: '+1 dégât contre un ennemi indemne.', full: '+3 dégâts.' },
  suaire: { name: 'Suaire cousu', aff: ['morrigan', 'vesper', 'aldric'], text: 'Une fois par expédition, reste à 1 point de vie au lieu de tomber.', full: 'Et gagne alors 6 Garde.' },
  encensoir: { name: 'Encensoir fêlé', aff: ['seraphine', 'morrigan', 'aldric'], text: 'Commence chaque combat avec 4 Garde.', full: 'Et 4 Garde pour chaque allié voisin.' },
  psautier: { name: 'Psautier relié', aff: ['ezekiel', 'vesper', 'silas'], text: 'Pioche 1 carte de plus au début de chaque combat.', full: 'Et gagne 1 PA à cette manche.' },
  marteau: { name: 'Marteau de trempe', aff: ['aldric', 'brom', 'silas'], text: 'Ta première attaque de chaque combat fait +3 dégâts.', full: 'Et +1 au début de chaque manche suivante.' },
  soleil: { name: 'Éclat de soleil', aff: ['seraphine', 'ezekiel', 'morrigan'], text: 'Ta case et les cases voisines sont toujours éclairées.', full: 'Et tu gagnes 2 Garde à chaque manche.' },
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
  precedent: { name: 'Une lanterne éteinte', sign: 'une voix connue' },
  bivouac: { name: 'Bivouac', sign: 'silence' },
  gardien: { name: 'Loge de la Concierge', sign: 'cliquetis de clés' },
};

export const EVENTS = {
  puits: { name: 'Le puits qui récite', secret: true, text: 'Au fond, une voix lit une liste de noms, et les vôtres y sont. Sur la margelle, d’autres ont laissé des bagues et des couteaux.',
    options: [['jeter', 'Jeter une carte de départ', 'Seul à jeter : une carte épique ou légendaire. À plusieurs : une carte ordinaire chacun.'], ['garder', 'Ne rien jeter', 'Rien ne se passe.']] },
  table: { name: 'La table mise', secret: true, text: 'La nappe est propre et la soupe fume encore. Toute la table est accrochée au plafond, avec ses chaises et ses couverts.',
    options: [['manger', 'Manger', 'Rend 8 points de vie. Si tous mangent, le donjon gagne 4 ombres.'], ['jeuner', 'Se méfier', '+1 braise si personne d’autre ne se méfie.']] },
  morts: { name: 'Le camp des morts', secret: false, text: 'Un feu éteint, quatre couvertures, quatre corps. Le carnet s’arrête sur « demain on remonte ».',
    options: [['fouiller', 'Fouiller les sacs', 'Une relique. Le donjon gagne 3 ombres.'], ['veiller', 'Veiller les morts', 'Chaque héros oublie une Blessure, ou regagne 5 points de vie.']] },
  // Étage 2
  confession: { name: 'Le confessionnal', secret: true, text: 'Derrière la grille, quelqu’un respire. Un volet coulisse : « Qu’avez-vous fait, là-haut ? »',
    options: [['avouer', 'Avouer', 'Perds 4 points de vie. Une carte de ton deck, au hasard, est affûtée.'], ['taire', 'Se taire', 'Rien. Mais si personne n’avoue, le donjon gagne 4 ombres.']] },
  tronc: { name: 'Le tronc des pauvres', secret: false, text: 'Une boîte de fer, scellée dans un pilier. Une main de bronze tendue, la fente au creux de la paume. Elle est tiède.',
    options: [['donner', 'Donner 2 braises', 'Chaque héros choisit une carte rare, épique ou légendaire.'], ['forcer', 'Forcer la boîte', 'Une relique. Le donjon gagne 4 ombres.']] },
  enfant: { name: 'L’enfant à la bougie', secret: false, text: 'Assis entre deux bancs, un enfant protège une bougie de ses mains. Il dit que sa mère chante, au fond.',
    options: [['raccompagner', 'Faire un bout de chemin', 'Il connaît la Nef : toutes les portes de l’étage sont révélées, et chaque héros regagne 6 points de vie.'], ['prendre', 'Lui prendre la bougie', 'La lanterne gagne 4 braises. Le donjon gagne 3 ombres.']] },
  // Étage 3
  marchand: { name: 'Le marchand de souvenirs', secret: false, text: 'Une couverture posée par terre, couverte d’objets dépareillés. Derrière, quelqu’un emmitouflé jusqu’aux yeux compte des cartes. « Je prends les braises. Je prends aussi ce que vous avez appris en route. »',
    options: [['payer', 'Donner 2 braises', 'Une relique.'], ['souvenir', 'Donner des souvenirs', 'Deux reliques. Chaque héros perd une carte trouvée, au hasard.']] },
  creuset: { name: 'Le creuset', secret: true, text: 'Il est plein jusqu’au bord, et la surface tremble à chaque pas. Des lames ont été trempées là, on voit encore leurs marques sur la pierre.',
    options: [['tremper', 'Tremper tes armes', 'Perds 5 points de vie. Deux cartes de ton deck, au hasard, sont affûtées. Si tous le font, le donjon gagne 4 ombres.'], ['retenir', 'Tenir le creuset', 'Rien ne se passe.']] },
  cloche: { name: 'La cloche de fin de journée', secret: false, text: 'Une corde pend du plafond, usée à hauteur de main. Autour, des lits de camp encore faits, et des sabots rangés par paires.',
    options: [['sonner', 'Sonner la cloche', 'Le donjon perd toutes ses ombres. Mais la prochaine salle calme cache un combat.'], ['dormir', 'Dormir un peu', 'Chaque héros regagne 8 points de vie. Le donjon gagne 3 ombres.']] },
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
// Étage 2 : la nef. L lustre, tombé debout : un obstacle qui éclaire les cases voisines. B, T, S : les trois chanteurs.
export const NAVES = [
  ['..fXf..', '.f...f.', '##.L.##', '..f.f..', '##...##', '.......', '##...##', '..h.h..', '..hEh..'],
  ['f..X..f', '.L...L.', '..f.f..', '#..#..#', '.f...f.', '#..#..#', '.......', '..h.h..', '..hEh..'],
  ['.f.X.f.', '..#.#..', 'f.....f', '..#L#..', '.f...f.', '..#.#..', '.......', '..h.h..', '..hEh..'],
  ['..fXf..', 'L.....L', '.##.##.', 'f..f..f', '.##.##.', '.......', 'L.....L', '..h.h..', '..hEh..'],
  ['f#.X.#f', '...f...', '.#...#.', '.f.L.f.', '.#...#.', '.......', '..#.#..', '..h.h..', '..hEh..'],
  ['...X...', 'f.#.#.f', '..L.L..', '.f...f.', '#..f..#', '..#.#..', '.......', '..h.h..', '..hEh..'],
];
export const CHOIR_PLAN = ['..B.S..', '...T...', '.......', '.#...#.', 'L.....L', '.......', '.#h.h#.', '..h.h..', '.......'];

// Étage 3 : la forge. ~ rigole de métal fondu : on y marche, elle brûle et elle éclaire. L creuset : un obstacle qui éclaire. R : les réverbères de l'Allumeur, A : lui.
export const FORGES = [
  ['..fXf..', '.f...f.', '#.~~~.#', '.......', '.#...#.', '..~.~..', '.......', '..h.h..', '..hEh..'],
  ['f..X..f', '..f.f..', '#..~..#', '.#.~.#.', '...~...', 'f.....f', '.#...#.', '..h.h..', '..hEh..'],
  ['.f.X.f.', '.......', '.L.f.L.', '.......', '~~#.#~~', '...f...', '.......', '..h.h..', '..hEh..'],
  ['..fXf..', 'f.....f', '.#.L.#.', '.~...~.', '.~...~.', '.#...#.', '.......', '..h.h..', '..hEh..'],
  ['f#.X.#f', '..f.f..', '~.....~', '~.#.#.~', '.f...f.', '...L...', '.......', '..h.h..', '..hEh..'],
  ['.f.X.f.', '.#~.~#.', '..f.f..', '#.....#', '..~#~..', '.f...f.', '.......', '..h.h..', '..hEh..'],
];
export const LAMP_PLAN = ['...A...', '.......', '.R...R.', '.......', '...#...', '.......', '.R...R.', '..h.h..', '..h.h..'];

// Sous l'étage 3 : O le soleil, s les quatre morts, C le Couvre-feu.
export const SUN_PLAN = ['...C...', '.......', '.s...s.', '.......', '#..O..#', '.......', '.s...s.', '..h.h..', '..h.h..'];

/** Ce qui change d'un étage à l'autre. `pool` : ennemis ordinaires, un nom répété sort plus souvent. */
export const FLOORS = {
  1: { name: 'Les Faubourgs renversés', plans: PLANS, bossPlan: BOSS_PLAN, boss: ['concierge'], bossName: 'La Concierge', pool: ['rampant', 'rampant', 'veilleur', 'mouchette', 'arbaletrier', 'portebraise'], elite: ['veilleur', 'rampant', 'arbaletrier'], chase: ['rampant', 'rampant', 'veilleur'], filler: 'rampant',
    events: ['puits', 'table', 'morts'], lair: 'Loge de la Concierge', lairSign: 'cliquetis de clés', lairHint: 'La Concierge garde la sortie de l’étage.',
    stairs: { title: 'Plus bas, ou dehors ?', text: 'La Concierge est morte. Derrière sa loge, l’escalier continue dans les deux sens. D’en bas monte une odeur de cire, et des voix.', go: 'Descendre dans la Nef', gain: 'Les combats rapportent deux fois plus de vestiges. Il y aura deux étages à remonter.' },
    back: { title: 'Encore un étage', text: 'Vous débouchez dans la loge de la Concierge. Ses clés sont toujours par terre. Il reste les Faubourgs à traverser, et la sortie.' },
    tale: 'Elle avance pliée en deux, un trousseau de clés gros comme une tête à la ceinture. Elle ferme la porte derrière vous et donne deux tours. « Personne ne sort après l’heure. »' },
  2: { name: 'La Nef inverse', plans: NAVES, bossPlan: CHOIR_PLAN, boss: ['basse', 'tenor', 'soprano'], bossName: 'Le Chœur', pool: ['penitent', 'penitent', 'choriste', 'reliquaire', 'reliquaire', 'bedeau', 'ossuaire', 'mouchette', 'portebraise'], elite: ['penitent', 'bedeau', 'ossuaire'], chase: ['penitent', 'reliquaire'], filler: 'penitent',
    events: ['confession', 'tronc', 'enfant'], lair: 'La tribune du Chœur', lairSign: 'trois voix', lairHint: 'Le Chœur chante au fond de la Nef. La sortie est derrière lui.',
    arrive: 'L’escalier débouche sous une voûte couchée au sol. Les bancs pendent au plafond, en rangs, et les lustres tombés brûlent encore. Au loin, on chante.',
    stairs: { title: 'Le Chœur s’est tu', text: 'La robe est par terre, vide, et la partition tourne encore ses pages. L’escalier passe sous la tribune et s’enfonce. Les marches sont tièdes. En bas, on frappe du métal.', go: 'Descendre dans la Forge', gain: 'Les combats rapportent trois fois plus de vestiges. Il y aura trois étages à remonter.' },
    back: { title: 'La Nef, de nouveau', text: 'Vous ressortez sous la tribune. La robe vide n’a pas bougé, mais quelqu’un a ramassé la partition. Il faut retraverser la Nef, puis les Faubourgs.' },
    tale: 'Ils sont trois, cousus dans la même robe. La couture passe dans la peau. Ils prennent leur souffle ensemble, et la partition se tourne toute seule.' },
  3: { name: 'La Forge du couchant', plans: FORGES, bossPlan: LAMP_PLAN, boss: ['allumeur'], bossName: 'L’Allumeur', pool: ['coulee', 'coulee', 'forgeur', 'aveugle', 'aveugle', 'chainier', 'mineur', 'mouchette', 'portebraise'], elite: ['forgeur', 'aveugle', 'chainier'], chase: ['coulee', 'aveugle'], filler: 'coulee',
    events: ['marchand', 'creuset', 'cloche'], lair: 'Le dernier palier', lairSign: 'des pas lents', lairHint: 'L’Allumeur éteint les dernières lampes. La sortie est derrière lui.',
    arrive: 'La rampe est trop chaude pour qu’on la tienne. En bas, des enclumes pendent à des chaînes, et du métal clair coule dans des rigoles entre les dalles. Quelqu’un frappe encore, loin, à coups réguliers.',
    stairs: { title: 'La dernière braise', text: 'Il ne reste de l’Allumeur qu’un manteau de cire, qui coule. Là où il se tenait, le sol est percé. Au fond du trou, très loin, quelque chose de rouge respire. Vous en prenez ce que la lanterne peut porter.' },
    deep: { title: 'Une corde dans le trou', text: 'Il ne reste de l’Allumeur qu’un manteau de cire, qui coule. Là où il se tenait, le sol est percé. Une corde descend dans le trou. Elle est nouée à un anneau, et le nœud est très vieux.', go: 'Descendre à la corde', gain: 'Un dernier combat vous attend, et il n’y a pas de Remontée après lui. Si vous tombez en bas, personne ne rentre.' },
    tale: 'Il porte une longue perche et un manteau de cire. Sous le chapeau, il n’y a pas de visage. Quatre réverbères brûlent autour de vous. Il lève sa perche vers le plus proche.' },
  4: { name: 'Le lit du soleil', plans: [SUN_PLAN], bossPlan: SUN_PLAN, boss: ['couvrefeu'], bossName: 'Le Couvre-feu', pool: ['coulee'], elite: ['coulee'], chase: ['coulee'], filler: 'coulee', events: [], lair: 'Le lit du soleil', lairSign: 'une cloche', lairHint: 'Le soleil est là.',
    arrive: 'La corde s’arrête au-dessus d’une corniche. En dessous, le soleil est couché dans la pierre. Il est si faible qu’on peut le regarder en face. Sa surface est pleine de trous de la taille d’une lanterne. Vous comptez les expéditions, et vous comptez les trous.',
    stairs: { title: '', text: '' }, tale: 'Un couvercle de fer glisse sur le soleil, porté par des dizaines de bras. Autour, quatre personnes se tiennent debout, une lanterne éteinte à la main. Une cloche sonne, et le peu de jour qui restait s’en va.' },
};
export const DEEPEST = 3, SUNBED = 4;
export const lair = (type, depth = 1) => (type === 'gardien' ? { name: FLOORS[depth].lair, sign: FLOORS[depth].lairSign } : ROOMS[type]);
