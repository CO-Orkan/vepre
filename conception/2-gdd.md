# The Last Expedition : document de conception

Document 2 sur 3. Ce document décrit le jeu complet visé. Le prototype en réalise l'étage 1 ; ses chiffres, réglés par simulation, sont dans `docs/js/cards.js` et `docs/js/content.js`, **qui font foi** en cas d'écart. Ce qui diffère est listé dans [4-architecture.md](4-architecture.md).

## 1. Déroulement d'une expédition

```
Salon → Étage 1 → remonter ou descendre ? → Étage 2 → remonter ou descendre ? → Étage 3 → La Remontée → Registre
                                                                                          ↘ L'Aube (caché)
```

| Profondeur | Durée visée, Remontée comprise |
|---|---|
| 1 étage | 35 à 40 min |
| 2 étages | 70 à 75 min |
| 3 étages | 100 à 110 min |

Un étage compte 9 ou 10 salles, dont le groupe visite environ 6 : 3 combats de 6 minutes, 2 salles calmes de 2 minutes, puis le gardien en 10 minutes.

Le groupe peut suspendre la partie à tout moment et la reprendre un autre soir.

## 2. Les quatre ressources

| Ressource | À qui | Rôle |
|---|---|---|
| **Vie** | Chaque héros | 18 à 26 points |
| **Points d'action (PA)** | Chaque héros | 3 par manche, servent à jouer des cartes et à interagir |
| **Braises** | Le groupe | 10 au maximum, dans la lanterne |
| **Vestiges** | Le groupe | Le trésor à remonter, qui alimente la progression |

### Les braises

**On dépense 1 braise pour :**
- entrer dans une nouvelle salle ;
- **embraser** une carte, c'est-à-dire déclencher son effet renforcé ;
- relever un allié à terre ;
- éclairer une porte et connaître exactement la salle derrière ;
- acheter au marchand, ou faire une action de plus au bivouac.

**On en regagne :** brasero (+4, un par étage, à l'écart du chemin direct), gardien vaincu (+3), Porte-braise abattu (+1), certains événements.

**Courbe visée :** environ 10 dépensées et 8 regagnées par étage. Le groupe arrive donc aux portes de la Remontée avec environ 4 braises.

### L'ombre et les Desseins

Chaque braise dépensée devient 1 ombre. Le Dessein en cours est visible de tous, avec son prix. Dès que la réserve suffit, le donjon paie et le Dessein se déclenche ; l'excédent reste, et un nouveau Dessein est révélé. Avec un prix moyen de 4, il s'en déclenche 2 à 4 par étage.

| Dessein | Prix | Effet |
|---|---|---|
| Courant d'air | 2 | Au prochain combat, la lanterne éclaire 2 cases de moins |
| Froid de cave | 3 | Chaque héros perd 4 points de vie, tout de suite (il en garde au moins 1) |
| Faim des murs | 3 | La lanterne perd 2 braises, tout de suite. Un combat difficile garde le prochain coffre |
| Renfort | 4 | Au prochain combat, des ennemis entrent à la 2e manche, puis à la 4e : deux, ou trois à partir de trois héros |
| Embuscade | 4 | La prochaine salle calme cache un combat, même un bivouac. Il commence avec 1 PA de moins |
| Fièvre | 5 | Chaque héros reçoit une Blessure dans son deck, tout de suite |
| Mue | 5 | La moitié des ennemis du prochain combat deviennent des élites. Un gardien gagne un cinquième de vie |
| Rappel | 5 | Réservé à L'Aube : le Couvre-feu reprend un mort |

Chaque Dessein accompli donne aussi 3 % de vie en plus au gardien de l'étage, jusqu'à ce qu'on descende. Un événement qui va en déclencher un le dit avant le choix, avec son effet.

Un Dessein ne se déclenche jamais au milieu d'un combat. Après les premières vraies parties, où personne ne perdait et où l'ombre laissait indifférent, trois d'entre eux frappent sur-le-champ au lieu de viser la suite.

**À 0 braise, c'est la Nuit.** On avance encore, mais chaque salle donne 2 ombres au donjon et rien n'est éclairé. Le jeu ne se bloque jamais.

**Ce qui brille dans le noir.** Ouvrir un coffre avec 2 braises ou moins ajoute un choix de butin. Jouer sombre est un pari, pas seulement une punition.

## 3. Exploration

- Le groupe forme un seul pion. Les salles sont reliées par des portes.
- Le **Porteur** de la lanterne choisit la porte. Les autres peuvent en désigner une, leur marque est visible. La lanterne change de mains librement hors combat.
- Chaque porte montre un **signe** ambigu : « odeur de cire », « raclement », « silence ». Un signe correspond à 2 ou 3 types de salles. Une braise lève le doute.
- Revenir dans une salle déjà visitée est gratuit.
- Si le Porteur est absent 30 secondes, la lanterne passe au joueur suivant.

| Salle | Par étage | Contenu |
|---|---|---|
| Combat | 3 ou 4 | Ennemis, puis une carte au choix pour chacun |
| Élite | 1 | Combat dur, butin unique ; toujours évitable |
| Brasero | 1 | +4 braises ; souvent gardé ou piégé |
| Événement | 1 ou 2 | Décision du groupe ou dilemme secret |
| Coffre | 1 | Butin unique, parfois piégé |
| Marchand ou sanctuaire | 0 ou 1 | Échanges, bénédictions, malédictions |
| Bivouac | 1 | Toujours avant le gardien |
| Gardien | 1 | Boss de l'étage |
| Passage secret | 0 ou 1 | Raccourci ou salle cachée, annoncé par un détail du décor |

**Au bivouac**, chaque héros fait une action gratuite : **soigner** 10 points de vie, à soi ou à un autre ; **affûter** une carte, qui passe en version améliorée ; **oublier** une carte du deck ; **veiller** pour remplacer le Dessein en cours.

### Génération d'un étage

1. Tracer sur une grille de 5 × 5 un chemin direct de 5 salles, de l'entrée au gardien.
2. Greffer 4 ou 5 salles annexes sur ce chemin.
3. Ajouter 1 ou 2 liaisons pour créer des boucles : on choisit un trajet, pas un couloir.
4. Distribuer les types de salles : bivouac avant le gardien, brasero et élite hors du chemin direct, jamais deux salles calmes du même type côte à côte.
5. Pour chaque combat, prendre un plan dessiné à la main (une douzaine par étage), le retourner au hasard et y placer obstacles et ennemis selon un budget.
6. Vérifier : tout est accessible, le chemin direct coûte 5 braises au plus, et un trajet passe par le brasero. Sinon, recommencer.

Les plans faits main garantissent des combats intéressants ; l'assemblage garantit la variété. Chaque donjon naît d'une graine, gardée secrète pendant la partie et affichée à la fin pour pouvoir le partager.

## 4. Combat

Plateau de cases carrées, 7 × 7 à 7 × 9. Déplacements et distances sans diagonale. Un combat vise 4 manches, un gardien 6 ou 7.

### Une manche

1. **Intentions.** Chaque ennemi annonce son action et sa règle de ciblage. Chaque héros pioche jusqu'à 5 cartes.
2. **Héros.** Tous jouent en même temps, dans l'ordre qu'ils veulent. Le serveur traite les actions une par une, dans leur ordre d'arrivée.
3. **Ennemis.** Quand tous ont validé, ils exécutent leurs intentions, dans un ordre affiché.
4. **Fin.** Chacun peut garder 1 carte ; le reste est défaussé. Quand la pioche est vide, on mélange la défausse.

Si un seul joueur n'a pas validé, un sablier de 30 secondes démarre. L'hôte peut le désactiver.

### Ce qu'on fait d'une carte

- **La jouer**, en payant ses PA.
- **L'embraser** : la jouer et dépenser en plus 1 braise. Il faut être dans la lumière.
- **La sacrifier** : la défausser, sans PA, pour se déplacer de 2 cases.

Avec 5 cartes et 3 PA, on joue en général 2 ou 3 cartes et on marche avec les autres. Interagir avec le décor (levier, porte, coffre) coûte 1 PA.

### La lumière sur le plateau

| Braises | Rayon éclairé autour du Porteur |
|---|---|
| 7 à 10 | 3 cases |
| 3 à 6 | 2 cases |
| 1 ou 2 | 1 case |
| 0 | aucun |

- Un ennemi **éclairé** montre son intention. Dans le noir, c'est une silhouette qui ne peut être visée qu'au contact.
- Un héros **dans le noir** subit +1 dégât par coup et ne peut pas embraser.
- Passer la lanterne à un voisin est gratuit, une fois par manche. Si le Porteur tombe, elle reste au sol, allumée ; la ramasser coûte 1 PA.

### Mots-clés

Volontairement peu nombreux.

| Mot | Effet |
|---|---|
| **Garde** | Absorbe les dégâts ; disparaît au début de la manche suivante |
| **Feu X** | X dégâts en fin de manche, puis X baisse de 1 |
| **Faille** | La prochaine attaque reçue fait +2 |
| **Entravé** | Ne peut pas se déplacer à la prochaine phase |
| **Étourdi** | Perd son intention ; un gardien perd seulement 3 dégâts |
| **Relais** | Bonus si la dernière carte jouée par l'équipe vient d'un autre héros |

### À terre, blessé, mort

- À 0 point de vie, un héros est **à terre**. Il ne se déplace plus mais joue encore 1 carte par manche, sans payer de PA.
- Un allié voisin le relève à 8 points de vie pour 1 PA et 1 braise. Sinon il se relève seul à la fin du combat, avec 1 point de vie.
- Chaque chute ajoute une carte **Blessure**, injouable, à son deck. Elle peut quand même être sacrifiée pour marcher.
- Un héros qui tombe avec **3 Blessures** meurt. Chaque allié peut reprendre une carte de son deck.
- Le joueur revient à la salle suivante avec un **rescapé** d'une ancienne expédition : un personnage libre, son deck de départ et une carte rare par étage déjà descendu.
- Si tous les héros sont à terre, l'expédition est perdue.

### Adaptation au nombre de héros

On ajuste le **nombre et le rang** des ennemis plutôt que leurs points de vie, avec 7 ennemis au plus. Budget de départ : environ 18 points de vie ennemis par héros dans un combat normal, 30 par héros pour un gardien. En solo, un joueur dirige deux héros.

## 5. Personnages

Huit héros, d'après le casting du 1er janvier 2027. Il remplace celui du premier prototype. Quatre fonctions existent : encaisser, frapper, contrôler, soutenir. **Chaque héros en couvre deux**, frappe avec son deck de départ et a une façon de survivre : personne n'est indispensable.

**Ce qui les sépare : leur rapport à la lumière.** Nyra attaque depuis le noir, Ezekiel embrase sans braise, Silas vise sans voir, Seraphine pose ses propres lumières, Morrigan rallume la lanterne, Vesper nourrit le donjon, Aldric et Brom tiennent la zone éclairée.

Chaque deck de départ compte 10 cartes : *Frapper* ×2, *Parer* ×2 et 6 cartes propres au héros. Cinq autres cartes propres se trouvent en chemin. Les chiffres sont ceux du jeu au moment où ce document est écrit.

### Aldric, le Rempart (26 vie ; encaisser, contrôler)
Dernier soldat de la garde du Soleil. Avant le départ, les potiers du village ont recollé son armure pièce par pièce.

**Plaques :** Commence chaque combat avec 3 Plaques. Chacune annule 3 dégâts, puis se brise.

| Carte | PA | Rareté | Effet |
|---|---|---|---|
| Provocation | 0 | départ | 3 Garde. Les ennemis à 3 cases te visent cette manche. |
| Rempart absolu | 2 | départ | 6 Garde. Cette manche, les attaques contre tes voisins te visent. |
| Frappe lourde ×2 | 1 | départ | 5 dégâts. Embrasé : 9 dégâts. |
| Onde de choc | 1 | départ | Repousse de 2 les ennemis voisins. 2 dégâts, +3 contre un obstacle. |
| Défense inébranlable | 1 | départ | 3 Garde. Cette manche, tu subis moitié moins de dégâts. |
| Bouclier tendu | 1 | commune | 6 Garde à un allié à 2 cases. Relais : à toi aussi. |
| Éclats | 1 | commune | Brise une Plaque : 6 dégâts à tous les ennemis voisins. |
| Contrecoup | 1 | rare | Dégâts égaux à ta Garde, +1. |
| Reforger | 1 | rare | Regagne 1 Plaque, +1 par allié voisin. |
| Serment | 2 | épique | 6 Garde à tous les héros, où qu’ils soient. |
| Dernier de la garde | 2 | légendaire | Regagne 3 Plaques et 6 Garde. Cette manche, tous les ennemis te visent et te font moitié moins de dégâts. Une fois par combat. |

**Spécialisations :** Ligne de défense, ou éperonnage : Onde de choc et Contrecoup font de sa Garde une arme.

### Nyra, l'Ombre (20 vie ; frapper, contrôler)
Descendue une première fois avec cinq autres, remontée seule. Depuis, la lumière lui fait mal aux yeux.

**Sournois :** Ses lignes Sournois s’activent depuis le noir, ou contre un ennemi qu’un allié touche. Le noir ne la gêne pas et la cache des tireurs. Elle n’embrase jamais.

| Carte | PA | Rareté | Effet |
|---|---|---|---|
| Attaque sournoise ×2 | 1 | départ | 3 dégâts. Sournois : 6 dégâts. |
| Pas de l'ombre | 0 | départ | Déplace-toi de 3 à travers les ennemis. 0 Garde. Sournois : Faille à un ennemi voisin. |
| Voile de fumée | 1 | départ | Aucun ennemi ne peut te viser cette manche. 4 Garde. |
| Piège improvisé | 1 | départ | Piège une case libre à 3 cases : 6 dégâts au premier ennemi qui y passe, et il s’arrête net. |
| Lames dansantes | 1 | départ | Frappe 3 fois : 1 dégât par coup. Sournois : 2 par coup. |
| Exécution | 2 | commune | 8 dégâts. Si la cible meurt, +1 PA et pioche 1. |
| Poudre aux yeux | 1 | commune | 2 dégâts. La cible perd 3 dégâts cette manche. |
| Voleuse de feu | 1 | rare | 4 dégâts. Si la cible meurt, +1 braise. |
| Nid de lames | 2 | épique | Piège toutes les cases libres autour de toi : 5 dégâts chacune. |
| Éclipse | 2 | légendaire | Tout est noir cette manche. Les ennemis n’attaquent que leurs voisins. 0 Garde à tous. |

**Spécialisations :** Assassin dans le noir, ou poseuse de pièges qui laisse les alliés pousser les ennemis dessus.

### Ezekiel, l'Arcaniste (20 vie ; frapper, contrôler)
Renvoyé de l’Académie pour avoir annoncé la chute du soleil, trois ans avant qu’il tombe.

**Mana :** Commence avec 3 Mana, en gagne 1 par manche, 5 au plus. Il embrase ses cartes avec 2 Mana au lieu d’une braise, même dans le noir.

| Carte | PA | Rareté | Effet |
|---|---|---|---|
| Éclair foudroyant ×2 | 1 | départ | 3 dégâts à une cible à 4 cases et à tous les ennemis sur la ligne. Embrasé : 6 dégâts. |
| Déflagration arcanique | 2 | départ | 4 dégâts à une cible à 4 cases et à ses voisins ennemis. Embrasé : 7 dégâts. |
| Entrave mystique | 1 | départ | Entrave un ennemi à 4 cases. Il perd 2 dégâts cette manche. Embrasé : et Faille. |
| Bouclier arcanique | 1 | départ | 4 Garde à un héros à 3 cases. Embrasé : 8 Garde. |
| Écho arcanique | 0 | départ | Rejoue ton dernier sort à moitié de sa force. Pioche 0. |
| Boule de feu | 1 | commune | 2 dégâts et Feu 3, portée 3. Embrasé : Feu aussi à ses voisins. |
| Télékinésie | 1 | commune | Déplace de 3 cases un ennemi à 4 cases. 2 dégâts. Embrasé : et Entravé. |
| Canalisation | 0 | commune | +2 Mana. Pioche 1 carte. |
| Stase | 2 | rare | Étourdit un ennemi à 3 cases. 0 dégât. |
| Tempête arcanique | 3 | épique | 5 dégâts à tous les ennemis éclairés. Embrasé : 8 dégâts. |
| La chute du soleil | 3 | légendaire | 10 dégâts à 5 cases, 5 à tous les ennemis à 2 cases de la cible. Une fois par combat. Embrasé : et Feu 2 à tous. |

**Spécialisations :** Mana économisé pour de gros sorts, ou contrôle avec Télékinésie et Entrave.

### Seraphine, la Dévote (21 vie ; soutenir, frapper)
Au couvent, elle veillait le soleil la nuit. Elle était de garde le soir où il est tombé.

**Cierges :** Ses cierges, 3 au plus, éclairent le plateau. Au début de chaque manche, chaque héros à 1 case d’un cierge gagne 2 Garde.

| Carte | PA | Rareté | Effet |
|---|---|---|---|
| Châtiment sacré | 1 | départ | 3 dégâts, portée 3. Embrasé : 6 dégâts. |
| Lumière protectrice ×2 | 1 | départ | 4 Garde à un héros à 3 cases, et un cierge à ses pieds. Embrasé : le cierge éclaire à 2 cases. |
| Grâce salvatrice | 1 | départ | Rend 5 points de vie à un héros à 3 cases et retire une Blessure de sa main. Une fois par combat. |
| Bénédiction | 1 | commune | Un allié à 3 cases gagne 2 Garde, et +4 à sa prochaine attaque. Relais : il pioche 1 carte. |
| Dernier espoir | 2 | départ | Relève l’allié à terre le plus proche avec 8 points de vie, sans braise. Si tous sont debout : 3 Garde à chacun. Une fois par combat. |
| Sanctuaire | 1 | départ | Pose à 3 cases un cierge qui éclaire à 2 cases. 3 dégâts aux ennemis voisins du cierge. |
| Veillée | 2 | commune | Chaque héros éclairé gagne 5 Garde et 1 point de vie. |
| Procession | 1 | rare | Chaque cierge inflige 4 dégâts aux ennemis à 1 case. |
| Absolution | 2 | épique | Rend 5 points de vie à chaque héros éclairé. Une fois par combat. |
| Cierge pascal | 3 | légendaire | Tout le plateau est éclairé pour le combat. 3 dégâts à tous les ennemis. |

Trois cartes de départ posent un cierge (*Lumière protectrice* ×2, *Sanctuaire*) : elle en pioche au moins une dans sa première main neuf fois sur dix.

**Spécialisations :** Cierges partout et Procession, ou soutien pur avec Veillée et Absolution.

### Brom, le Briseur (25 vie ; frapper, encaisser)
Mineur pendant vingt ans. Il a creusé une partie de ces galeries et attend toujours sa paie.

**Rage :** Chaque fois qu’il perd de la vie, il gagne 1 Rage, 3 au plus. Chaque Rage donne +1 dégât à ses attaques. Il en perd 1 par manche.

| Carte | PA | Rareté | Effet |
|---|---|---|---|
| Charge brutale ×2 | 1 | départ | Fonce sur un ennemi à 4 cases : 3 dégâts. Embrasé : 6 dégâts. |
| Fureur sanguinaire | 1 | départ | 3 dégâts, +1 par tranche de 4 points de vie qui te manquent. |
| Fracas | 2 | départ | 6 dégâts, et Faille. Brise le trait Cuirassé. Embrasé : 11 dégâts. |
| Contre-attaque | 1 | départ | 4 Garde. Cette manche, qui te frappe au contact subit 4 dégâts. |
| Dernier rempart | 1 | départ | Cette manche, tu ne descends pas sous 1 point de vie. +1 Rage. Une fois par combat. |
| Saignée | 0 | commune | Perds 3 points de vie, ce qui attise ta Rage. +1 PA et pioche 1. |
| Hurlement | 1 | commune | Les ennemis à 3 cases perdent 2 dégâts cette manche. +1 Rage. Relais : pioche 1 carte. |
| Moulinet | 1 | commune | 3 dégâts à tous les ennemis voisins. Embrasé : 5 dégâts. |
| Festin | 1 | rare | 5 dégâts. Si la cible meurt, regagne 3 points de vie. |
| Avalanche | 2 | épique | Frappe 3 fois : 3 dégâts par coup. Ta Rage compte à chaque coup. |
| Jour de paie | 2 | légendaire | Dépense toute ta Rage : 8 dégâts, +4 par Rage. Une fois par combat. |

**Spécialisations :** Rester blessé pour frapper fort, ou encaisser et riposter.

### Morrigan, l'Alchimiste (20 vie ; soutenir, contrôler)
Guérisseuse du village. Sans soleil, son jardin est mort ; elle cherche en bas de quoi refaire ses remèdes.

**Réactifs :** Commence avec 1 Réactif. Chaque carte qu’elle sacrifie pour marcher en donne 1, 3 au plus. Ses fioles en dépensent 1 pour activer leur ligne Dosé.

| Carte | PA | Rareté | Effet |
|---|---|---|---|
| Cocktail instable ×2 | 1 | départ | 3 dégâts à 3 cases, et aux ennemis voisins de la cible. Dosé : 4 dégâts et Feu 1. |
| Potion revigorante | 1 | départ | Un allié à 3 cases gagne 1 PA et pioche 1. Dosé : et 4 Garde à vous deux. |
| Nuage toxique | 1 | départ | Un nuage à 3 cases, pour 3 manches : 2 dégâts par manche aux ennemis à 1 case. Dosé : 3 dégâts. |
| Acide corrosif | 1 | départ | 2 dégâts à 3 cases et Faille. La cible perd 2 dégâts cette manche. Dosé : 5 dégâts. |
| Transmutation | 0 | départ | Change 2 Réactifs en 1 braise, et pioche 1. Une fois par combat. |
| Distiller | 0 | commune | +1 Réactif. Pioche 1 carte. Relais : et 3 Garde. |
| Flacon de givre | 1 | commune | 3 dégâts à 3 cases, et Entravé. Dosé : ses voisins aussi sont Entravés et perdent 2 dégâts. |
| Élixir de pierre | 1 | commune | 5 Garde à un héros à 3 cases. Dosé : 9 Garde. |
| Panacée | 1 | rare | Rend 5 points de vie à un héros à 3 cases. Une fois par combat. Dosé : 9 points de vie. |
| Grand Œuvre | 2 | épique | 6 dégâts à 4 cases, et à tous les ennemis à 2 cases de la cible. Dosé : 9 dégâts. |
| Le jardin revient | 3 | légendaire | Relève les héros à terre, rend 5 points de vie à tous, Entrave les ennemis. Une fois par combat. Dosé : et 1 PA aux autres. |

**Spécialisations :** Poison et explosions, ou intendance : PA, cartes et braises pour le groupe.

### Silas, le Traqueur (19 vie ; frapper, soutenir)
Il piste la même bête depuis dix ans. Les dernières traces s’arrêtent à l’entrée du donjon.

**Pisteur :** Vise à distance même ce qui est dans le noir, là où les autres doivent éclairer leur cible.

| Carte | PA | Rareté | Effet |
|---|---|---|---|
| Marque du prédateur | 0 | départ | Marque un ennemi à 5 cases : il subit +1 dégât par attaque, jusqu’à sa mort. Relais : pioche 1 carte. |
| Tir perforant | 1 | départ | 3 dégâts à une cible à 5 cases et à tous les ennemis sur la ligne. Embrasé : 6 dégâts. |
| Flèche immobilisante | 1 | départ | 2 dégâts à 5 cases, et Entravé. Embrasé : et Faille. |
| Tir précis ×2 | 1 | départ | 2 dégâts à 5 cases ; 5 si la cible est Marquée, Entravée, en Feu ou a une Faille. |
| Instinct du chasseur | 0 | départ | Identifie tous les ennemis, même dans le noir. 2 Garde, pioche 1. |
| Repli | 0 | commune | Déplace-toi de 3 et gagne 2 Garde. |
| Flèche enflammée | 1 | commune | 2 dégâts et Feu 3, portée 5. |
| Collet | 1 | commune | Piège une case libre à 4 cases : 5 dégâts au premier ennemi qui y passe, et il s’arrête net. Relais : pioche 1 carte. |
| Pluie de flèches | 2 | rare | 3 dégâts à tous les ennemis à 4 cases, éclairés ou non. |
| Mise à mort | 2 | épique | 6 dégâts à 5 cases ; 12 si la cible est Marquée. |
| La bête de dix ans | 2 | légendaire | 7 dégâts aux trois ennemis les plus blessés, où qu’ils soient. Une fois par combat. |

**Spécialisations :** Chasse à la Marque avec Mise à mort, ou zone de pièges et tir dans le noir.

### Vesper, l'Occultiste (20 vie ; frapper, contrôler)
Avant la chute du soleil, elle a passé un marché avec le donjon. Elle vient demander à le rompre.

**Âmes :** Commence avec 1 Âme. Chaque ennemi qui meurt lui en donne 1, 5 au plus. Ses pouvoirs se paient en sang, ou en ombres pour le donjon.

| Carte | PA | Rareté | Effet |
|---|---|---|---|
| Pacte interdit | 0 | départ | Perds 2 points de vie : ta prochaine attaque fait +5. Pioche 1. |
| Marque funeste | 1 | départ | 2 dégâts à 4 cases. La cible subit ensuite +2 dégâts par attaque, jusqu’à sa mort. |
| Drain vital ×2 | 1 | départ | 3 dégâts à 3 cases. Regagne 1 point de vie. Embrasé : 6 dégâts. |
| Rituel interdit | 2 | départ | 4 dégâts à tous les ennemis à 4 cases. Le donjon gagne 2 ombres. |
| Écho des morts | 1 | départ | Dépense toutes tes Âmes : 2 dégâts à 4 cases, +3 par Âme. |
| Poupée de cire | 1 | commune | Un ennemi à 4 cases perd 4 dégâts cette manche et agit en dernier. Relais : pioche 1 carte. |
| Sang noir | 0 | commune | Perds 3 points de vie. +1 PA et pioche 2. |
| Larcin d'ombre | 1 | rare | Vole 2 ombres au donjon. Chacune devient une Âme. Une fois par combat. |
| Possession | 2 | rare | Un ennemi à 4 cases frappe ses voisins ennemis : ses propres dégâts, +3. Puis il perd 3 dégâts. |
| Rompre le marché | 2 | épique | Dépense toutes tes Âmes : 5 dégâts à 4 cases, +2 par Âme. Regagne 1 point de vie par Âme. |
| Les Vêpres | 3 | légendaire | Marque tous les ennemis (+2 dégâts par attaque), puis 5 dégâts à chacun. Le donjon gagne 3 ombres. |

**Spécialisations :** Ruée d'Âmes et de sang, ou malédictions qui renforcent tout le groupe.

### Quelques synergies
- **Aldric et Nyra** : son Onde de choc pousse les ennemis dans ses pièges, et sa présence au contact rend chaque attaque de Nyra sournoise.
- **Silas et Brom** : la Marque s'ajoute à chaque coup, et Brom frappe trois fois avec Avalanche.
- **Ezekiel et Morrigan** : Télékinésie regroupe les ennemis dans le nuage ou sous le cocktail.
- **Seraphine et Aldric** : un cierge au pied de la ligne de défense la renforce à chaque manche.
- **Vesper et Morrigan** s'opposent et se complètent : l'une nourrit le donjon, l'autre refait des braises.

### Relations
- Brom appelle Aldric « la vaisselle ». Aldric trouve cela affectueux.
- Ezekiel et Seraphine ont la même théorie sur la chute du soleil, et refusent de l'admettre.
- Silas sait que Nyra est déjà venue : il a reconnu son pas dans la poussière.
- Morrigan goûte les fioles de Vesper. Elle a arrêté.

### Choisir son héros
Dans le salon, chacun affiche le héros qu'il **convoite**. Seul sur un héros, on le verrouille aussitôt. À plusieurs, le **pierre-feuille-ciseaux** se lance : 8 secondes pour choisir en secret, puis révélation simultanée. Sans choix, le jeu tire au hasard. À trois ou quatre, si exactement deux signes sortent, les perdants sont éliminés ; sinon on rejoue. Chaque perdant reçoit 1 point de Rancune.

Un héros **déjà verrouillé reste disputable** : le choisir défie son joueur. Chacun n'a qu'un essai par héros, et un perdant qui avait déjà un autre héros le garde.

## 6. Cartes

- Deck de 10 cartes au départ, 18 à 20 en fin d'expédition. Jamais moins de 8.
- Après chaque combat, chacun choisit 1 carte parmi 3, ou aucune. Choix privé et simultané : pas d'attente, pas de conflit.
- Chaque carte a une version **affûtée**.
- Raretés : commune (cadre blanc), rare (bleu), épique (violet), légendaire (orange), maudite (rouge). Les cartes de départ gardent un cadre gris. **Chaque classe a sa carte légendaire et au moins une épique.**
- Une carte maudite est puissante mais coûte cher au groupe. Elle se prend toujours volontairement.

| Exemple | Classe | Rareté | PA | Effet |
|---|---|---|---|---|
| Main tendue | Toutes | Commune | 0 | Attire un allié de 2 cases ; Relais : il pioche 1 carte |
| Second souffle | Toutes | Rare | 1 | Reprends une carte de ta défausse |
| Serment | Aldric | Épique | 2 | 6 Garde à tous les héros, où qu’ils soient. |
| Éclipse | Nyra | Légendaire | 2 | Tout est noir cette manche. Les ennemis n’attaquent que leurs voisins. 0 Garde à tous. |
| Tempête arcanique | Ezekiel | Épique | 3 | 5 dégâts à tous les ennemis éclairés. Embrasé : 8 dégâts. |
| Cierge pascal | Seraphine | Légendaire | 3 | Tout le plateau est éclairé pour le combat. 3 dégâts à tous les ennemis. |
| Avalanche | Brom | Épique | 2 | Frappe 3 fois : 3 dégâts par coup. Ta Rage compte à chaque coup. |
| Grand Œuvre | Morrigan | Épique | 2 | 6 dégâts à 4 cases, et à tous les ennemis à 2 cases de la cible. Dosé : 9 dégâts. |
| Mise à mort | Silas | Épique | 2 | 6 dégâts à 5 cases ; 12 si la cible est Marquée. |
| Les Vêpres | Vesper | Légendaire | 3 | Marque tous les ennemis (+2 dégâts par attaque), puis 5 dégâts à chacun. Le donjon gagne 3 ombres. |
| Dette de sang | Toutes | Maudite | 0 | 9 dégâts ; le donjon gagne 2 ombres |
| Lanterne creuse | Toutes | Maudite | 0 | +2 PA ; la lanterne éclaire une case de moins pour le combat |

**Volume visé pour la première version :** 24 cartes de héros de départ, 84 cartes de classe à trouver, 24 communes, 12 légendaires, 10 maudites.

## 7. Butin et reliques

Les **reliques** regroupent équipement et artefacts. Chaque héros a 3 emplacements. Une relique a souvent une **affinité** : un effet de base pour tous, un effet complet pour certaines classes.

### Attribution d'un objet unique
1. L'objet est révélé à tous, affinité comprise. 15 secondes pour choisir en secret ; sans choix, on passe.
2. **Besoin**, réservé aux héros en affinité, est prioritaire. **Cupidité** est ouverte à tous. **Ne pas prendre** rapporte 1 vestige au groupe si personne ne veut l'objet.
3. À priorité égale, chaque joueur lance un **D20**. Une égalité se relance.
4. **Rancune :** perdre un jet donne +2 au prochain, cumulable. Gagner un objet la remet à 0. Elle est visible à côté du nom.
5. Un objet gagné par **Cupidité** donne 1 ombre au donjon.

Environ 5 objets par expédition passent par là, pour que chaque jet reste un moment. Un objet sans affinité n'offre que Cupidité. En solo, on attribue librement.

| Relique | Affinité | Base | Complet |
|---|---|---|---|
| Gant de faïence | Aldric, Brom | +3 vie | La première Garde de chaque combat est doublée |
| Diapason d'os | Silas, Seraphine | Ton premier Relais du combat est actif d'office | À chaque manche |
| Verre fumé | Nyra, Vesper | Pas de dégât supplémentaire dans le noir | Et +1 dégât dans le noir |
| Mèche tressée | Ezekiel, Seraphine | Ton premier embrasement du combat est gratuit | Et il touche une cible de plus |
| Clé sans dents | Aucune | Un signe de porte est toujours exact | |
| Bouche de pierre | Aucune | Affiche aussi le Dessein suivant | |

## 8. Ennemis

Chaque ennemi a **une règle de ciblage simple**, lisible sur sa fiche. L'intelligence vient de leur combinaison : on apprend à les manipuler plutôt qu'à les subir.

| Étage | Ennemi | Vie | Comportement |
|---|---|---|---|
| **1. Les Faubourgs renversés** | Rampant | 8 | Attaque le plus proche ; ignore les obstacles en passant au plafond |
| | Veilleur sourd | 12 | Attaque fort *le dernier héros à avoir joué une carte* |
| | Mouchette | 5 | Va vers la lanterne et lui vole 1 braise, puis fuit la lumière |
| | Arbalétrier emmuré | 7 | Tire sur le héros éclairé le plus éloigné |
| | Porte-braise | 6 | N'attaque pas, court vers la sortie ; +1 braise si on l'abat |
| **2. La Nef inverse** | Choriste | 8 | Les autres ennemis font +1 dégât tant qu'il vit |
| | Pénitent | 13 | Renvoie 2 dégâts aux attaques de contact |
| | Reliquaire | 10 | Vole la dernière carte de la défausse ; la rend quand il meurt |
| | Bedeau | 12 | Tire un héros de 3 cases hors de la lumière |
| | Ossuaire | 12 | Se sépare en deux Rampants à sa mort |
| **3. La Forge du couchant** | Coulée | 10 | Les cases qu'elle traverse, et celle où elle meurt, brûlent jusqu'à la fin de la manche suivante |
| | Forgeur | 16 | +2 dégâts à chaque manche où il n'est pas blessé, jusqu'à +6 |
| | Aveugle-né | 9 | Cherche d'abord un héros dans le noir, et lui fait deux fois plus mal |
| | Chaînier | 12 | Enchaîne deux héros : chacun subit aussi la moitié des dégâts que l'autre reçoit |
| | Mineur de lumière | 7 | Brûle 1 ombre du donjon par manche pour donner 4 Garde aux autres |

Une **élite** est un ennemi normal avec un trait de plus : Cuirassé, Jumeau, Enragé, Voleur d'ombre.

Un **Revenant** est un Précédent hostile. Il joue une carte par manche, tirée de son ancien deck et annoncée comme une intention : portée, dégâts, Garde, soin, Feu ou Entrave viennent de la carte. Il a 18 points de vie par héros à l'étage 1, plus 4, et d'autres morts l'accompagnent. Le vaincre le libère, et chaque héros choisit une de ses cartes parmi trois.

## 9. Gardiens

Leurs grandes attaques sont annoncées une manche à l'avance, cases marquées au sol.

**La Concierge (étage 1).** Énorme, courbée, un trousseau en guise de main.
- *Phase 1 :* quatre portes autour du plateau. À chaque manche, elle en désigne une qui s'ouvrira sur un ennemi. Un héros posté devant la bloque.
- *Phase 2, à la moitié de sa vie :* elle ouvre deux portes par manche. Un ennemi repoussé dans une porte ouverte disparaît.
- *Ce qu'elle enseigne :* se répartir, et utiliser les déplacements forcés.

**Le Chœur (étage 2).** Trois chanteurs soudés par la même robe, avec chacun sa vie.
- *Phase 1 :* la partition est affichée : le chant de la manche, puis les deux suivants. Chaque voix a le sien. Le blesser assez pendant la manche le brise.
  - *La Basse, Grondement :* frappe trois colonnes marquées et y éteint les cierges.
  - *Le Ténor, Appel :* relève un mort, deux à quatre héros.
  - *La Soprano, Cri :* blesse chaque héros éclairé et souffle une braise. Se mettre dans le noir est donc une réponse.
- *Phase 2, au premier mort :* les survivants reprennent ses mesures. L'ordre des morts change donc le combat.
- *Dès le premier mort :* deux chants par manche.
- *Crescendo :* chaque chant mené au bout ajoute 1 dégât aux suivants, jusqu'à 3. Briser un chant le ramène à zéro.
- *Ce qu'il enseigne :* lire l'avenir et concentrer ses coups.

**L'Allumeur (étage 3).** Celui qui a suivi le soleil jusqu'au bout. Une perche d'allumeur de réverbères, pas de visage.
- *Phase 1 :* quatre réverbères éclairent la salle. À chaque manche, il en marque un (deux à partir de trois héros) et l'éteint à la fin, sauf si un héros debout se tient à côté. Un Aveugle-né sort du noir. Rallumer coûte 1 PA et 1 braise.
- *Chaque réverbère éteint* lui donne 1 dégât de plus.
- *Une manche sur deux,* sa perche balaie la rangée et la colonne d'un héros, cases marquées à l'avance.
- *Phase 2, aux deux tiers de sa vie :* il vise le Porteur. Chaque coup au but lui prend une braise, et il frappe plus fort pour chacune, jusqu'à 3.
- *Phase 3, au dernier tiers :* il souffle tout. Les braises dépensées *pendant toute l'expédition* deviennent sa puissance : 1 dégât pour 6 braises, 4 au plus.
- *Ce qu'il fait :* présenter l'addition de toute la partie.

**Le Couvre-feu (L'Aube, quatrième niveau caché).** Une cloche de fer en marche, avec des dizaines de mains dessous. Il couvre le soleil tombé.
- *L'ouvrir :* éteindre l'Allumeur et remonter. Au Registre, l'exploit annonce une corde dans le trou. À l'expédition suivante, si un seul joueur de la table l'a obtenu, on peut descendre sous l'Allumeur. Descendre rend un tiers de la vie, puis un dernier bivouac. Il n'y a pas de Remontée.
- *Quatre morts attendent autour du soleil.* D'abord ceux de la table : les morts veillés ou vaincus se tiennent prêts à aider (deux au plus, le premier est déjà avec vous), les abandonnés vous attaquent (deux au plus). Les places vides vont à la première expédition, celle qui n'est jamais remontée. **Le niveau n'est donc jamais vide, même sans aucun mort.**
- *Rallier :* à côté d'un mort, 1 PA pour lui parler, une fois par héros et par manche. Un mort veillé se lève au premier mot, les autres au deuxième (au troisième à partir de trois héros). Une braise le rallie d'un coup, deux s'il est hostile.
- *Le jour :* chaque rallié agrandit la lumière du soleil, retire un quart du fer (la Garde que le Couvre-feu regagne à chaque manche) et joue les cartes de son ancien deck. À quatre, le soleil le brûle à chaque fin de manche.
- *Le Rappel :* quand le donjon a assez d'ombres, il désigne un mort. À la fin de la manche, un silencieux se retourne contre vous, et un allié se tait.
- *La cloche :* une manche sur deux, elle frappe tout près de lui ou tout le reste du plateau, en alternance.
- *À la moitié de sa vie :* il couvre la lanterne. Il ne reste que la lumière du soleil, et la cloche sonne à chaque manche.
- *Victoire :* il fait jour. Tous les morts inscrits au Registre des joueurs rentrent avec eux, et les tombes sont vides.
- *Ce qu'il fait :* donner un sens aux morts des expéditions passées.

## 10. Événements

Deux formats : **collectif**, tranché par le Porteur après discussion, et **dilemme**, choisi en secret par chacun puis révélé.

- **Le puits qui récite** (dilemme). Chacun peut y jeter une carte. Si un seul le fait, il reçoit une carte épique. Si plusieurs le font, chacun reçoit une carte commune.
- **La table mise** (dilemme). Manger rend 8 points de vie. Si tous mangent, le donjon gagne 3 ombres.
- **L'enfant à la bougie** (collectif, étage 2). Marcher avec lui révèle toutes les portes et soigne 6 points de vie. Lui prendre sa bougie rend 4 braises et donne 2 ombres au donjon.
- **Le confessionnal** (dilemme, étage 2). Avouer coûte 4 points de vie et affûte une carte au hasard. Si personne n'avoue, le donjon gagne 3 ombres.
- **Le tronc des pauvres** (collectif, étage 2). Donner 2 braises : chacun choisit une carte rare ou mieux. Forcer la boîte : une relique, et 3 ombres pour le donjon.
- **Le camp des Précédents** (collectif). Un feu éteint, des noms que vous connaissez. Fouiller (butin) ou veiller les morts (oublier une Blessure).
- **Le marchand de souvenirs** (collectif, étage 3). Donner 2 braises : une relique. Donner des souvenirs : deux reliques, et chaque héros perd une carte trouvée, au hasard.
- **Le creuset** (dilemme, étage 3). Tremper ses armes coûte 5 points de vie et affûte deux cartes au hasard. Si tous le font, le donjon gagne 3 ombres.
- **La cloche de fin de journée** (collectif, étage 3). La sonner vide la réserve d'ombres du donjon, mais la prochaine salle calme cache un combat. Dormir rend 8 points de vie et donne 2 ombres au donjon.
- *Plus tard :* **L'escalier du plafond** (collectif). Un raccourci vers le gardien, en sautant le bivouac.

## 11. La Remontée

Après chaque gardien, le groupe vote : descendre ou remonter. Chacun montre son avis, le Porteur tranche. Descendre rend un tiers de la vie. Après l'étage 3, on remonte.

- On traverse **une salle par étage descendu**, choisie parmi celles déjà visitées, **dans l'état où on l'a laissée** : ennemis fuis, pièges intacts, cierges, corps.
- Le but est de **sortir**, pas de tuer : la sortie est fermée par une herse, à lever de 2 crans par héros plus 2. Un cran coûte 1 PA, un seul par héros et par manche. Des renforts arrivent par les côtés. À partir de la fin de la 6e manche, l'obscurité inflige des dégâts croissants.
- L'ombre restante du donjon paie les poursuivants.
- On peut porter un allié à terre, ou l'abandonner. Un abandonné devient un Précédent.
- Chaque braise encore allumée à la surface vaut des vestiges.

Ainsi, **fuir un combat** est possible dès qu'un héros atteint une porte, mais ce qu'on fuit reste là.

**Vestiges :** environ 10 à l'étage 1, 20 au 2, 40 au 3. Une expédition perdue n'en garde que la moitié. C'est tout l'enjeu du choix de descendre.

## 12. Progression entre les expéditions

Principe : **de la variété, pas de la puissance**. Un héros débloqué n'est pas meilleur, et un nouveau venu n'est jamais un poids.

- **Vestiges** : chaque joueur reçoit le total du groupe, plus 10 par exploit. Ils ouvrent les **paquetages**, un second deck de départ par héros (40 vestiges chacun). Cartes, reliques et événements restent tous disponibles d'emblée : rien d'essentiel n'est caché derrière une dépense.
- **Le Registre**, qui consigne chaque expédition : équipe, profondeur, cause des morts, dernière carte jouée.
- **Les Précédents** : chaque joueur conserve ses 5 derniers héros morts. Au lancement, le jeu en place 1 ou 2, pris parmi ceux des joueurs présents, de préférence à deux joueurs différents : un à l'étage 1, l'autre à l'étage 2. Il occupe une salle de combat, derrière une porte d'où vient « une voix connue ».
  - **4 braises ou plus :** on trouve le corps. Le Porteur choisit : prendre une carte signée, de n'importe quelle classe (+2 ombres) ; veiller (1 braise, 5 points de vie chacun, la prochaine chute du groupe n'a pas lieu) ; ou le réveiller pour le combattre.
  - **Moins de 4 braises :** le Revenant attaque.
  - Veillé ou vaincu, il quitte le Registre de son joueur. Sinon il y reste, avec le compte des groupes qu'il a fait tomber.
- **Les Ténèbres**, dix paliers de difficulté cumulés, choisis par l'hôte au salon. Chacun ajoute une règle et un dixième de vestiges. Le palier le plus haut ouvert par un joueur présent vaut pour toute la table. Pour ouvrir le suivant, il faut remonter au palier le plus haut, de l'étage 2 au moins, puis de l'étage 3 à partir du palier 5.
  1. Huile coupée : 8 braises au départ
  2. Oreilles fines : le bruit compte dès la 5e manche
  3. Vieille rancune : les Desseins coûtent 1 ombre de moins
  4. Meutes : un quart d'ennemis en plus
  5. Lits froids : 6 points de vie au bivouac au lieu de 10
  6. Lames neuves : +1 dégât par attaque ennemie
  7. Portes muettes : plus d'indice derrière les portes
  8. Gardiens réveillés : un cinquième de vie en plus
  9. Mal remis : chaque héros part avec une Blessure
  10. Sans lune : la lanterne éclaire 1 case de moins, et le noir coûte 2 dégâts de plus par coup au lieu de 1
- **Difficulté visée :** environ 50 % de réussite pour l'automate parfait à deux héros, 40 % à trois et quatre, sur une expédition complète au palier 0. À 70-75 % pour l'automate, des groupes d'amis n'ont jamais perdu : ils jouent mieux que lui. Les paliers descendent ensuite peu à peu (voir l'architecture pour les mesures).
- **15 exploits**, dont trois liés à L'Aube restent cachés tant que le trou n'est pas connu. Parmi les autres : sortir à 0 braise, sans aucune chute, sans Cupidité, veiller un Précédent, vaincre un Revenant, retrouver un de ses propres morts, ramener chacun des huit héros.

Sans compte, cette progression vit dans le navigateur, avec un code d'export pour la sauvegarder ou changer d'appareil. Tricher ne rapporte rien, puisque rien ne rend plus fort.

## 13. Parcours du joueur

1. **Accueil.** Un nom, puis Créer, Rejoindre par code ou lien, Jouer seul. On joue en moins d'une minute.
2. **Salon.** Un héros en grand devant le soleil, avec son histoire, son pouvoir et ses cartes. Les huit en niches dessous : on y lit qui est pris, par qui, et qui hésite. Duels en direct.
3. **Première partie.** Pas de tutoriel séparé : la première salle enseigne jouer et sacrifier, la deuxième la lumière, la troisième embraser.
4. **Exploration.** Le plan de l'étage, la lanterne d'un côté, l'ombre et le Dessein de l'autre.
5. **Combat.** Plateau au centre, main en bas, équipiers sur le côté. Survoler un ennemi montre sa cible et les dégâts prévus. Un tap prévisualise, un second confirme.
6. **Fin.** Le récit de l'expédition page à page, puis « Repartir avec le même groupe ».

**Communication :** désigner une case, une carte ou un ennemi ; phrases toutes faites ; mention « attends-moi ».
**Accessibilité :** aucune information portée par la couleur seule, mouvements réduits, textes agrandis, jeu au clavier.
**Joueur absent :** après 20 secondes, les autres peuvent confier son héros à un automate. Il le reprend en revenant.

## 14. Principes techniques

Le détail fera l'objet de l'étape Architecture. Les décisions structurantes :

- **Un moteur de règles pur**, en JavaScript, sans affichage ni réseau. Il tourne à l'identique dans le navigateur (solo), sur le serveur et dans le simulateur.
- **Les joueurs envoient des intentions, l'arbitre décide.** Il valide, applique, puis renvoie à chacun uniquement ce qu'il a le droit de voir : sa main, pas celle des autres ; une silhouette, pas l'intention cachée.
- **Le contenu est séparé du code** : cartes, ennemis et salles sont des données.
- **Un hasard à graine**, pour rejouer exactement une partie et retrouver un bug.
- **Le site reste statique**, sur GitHub Pages.
- **L'hôte héberge la partie.** Décision du 1er janvier 2027 : pas de serveur, comme King's End.

### Ce que ce choix implique
La partie vit dans l'onglet de l'hôte, qui arbitre pour tout le monde.

- **Sauvegarde :** l'état est enregistré chez l'hôte à chaque action. S'il ferme son onglet, la partie s'interrompt, puis reprend quand il revient, même un autre soir.
- **Pas de liste publique de salons :** on s'invite par code ou par lien.
- **Confiance :** les invités ne peuvent ni tricher ni voir ce qui est caché. L'hôte, techniquement, pourrait fouiller la mémoire de son navigateur. Entre amis, c'est acceptable.
