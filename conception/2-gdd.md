# The Last Expedition : document de conception

Document 2 sur 3. Ce document décrit le jeu complet visé. Le prototype en réalise l'étage 1 ; ses chiffres, réglés par simulation, sont dans `docs/js/cards.js` et `docs/js/content.js`, **qui font foi** en cas d'écart. Ce qui diffère est listé dans [4-architecture.md](4-architecture.md).

## 1. Déroulement d'une expédition

```
Salon → Étage 1 → remonter ou descendre ? → Étage 2 → remonter ou descendre ? → Étage 3 → La Remontée → Registre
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

Chaque braise dépensée devient 1 ombre. Le Dessein en cours est visible de tous, avec son prix. Dès que la réserve suffit, le donjon paie et le Dessein se déclenche ; l'excédent reste, et un nouveau Dessein est révélé. Avec un prix moyen de 4, il s'en déclenche 2 ou 3 par étage.

| Dessein | Prix | Effet |
|---|---|---|
| Courant d'air | 2 | Le rayon de la lanterne baisse de 1 pour la prochaine salle |
| Porte murée | 3 | Une porte non ouverte se ferme ; il reste toujours un chemin |
| Faim des murs | 3 | Le prochain coffre est un monstre |
| Embuscade | 4 | La prochaine salle calme contient un combat |
| Renfort | 4 | Deux ennemis arrivent à la 2e manche du prochain combat |
| Mue | 5 | Un ennemi du prochain combat devient une élite |
| Le Précédent se lève | 5 | Un Revenant entre dans le prochain combat |
| Vœu du gardien | 6 | Le gardien de l'étage commence avec un pouvoir de plus |

Un Dessein ne se déclenche jamais au milieu d'un combat : il vise la suite. Le groupe a donc toujours le temps de s'y préparer.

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

Six pour la première version. Quatre fonctions existent : encaisser, frapper, contrôler, soutenir. **Chaque héros en couvre deux**, et chaque fonction est couverte par trois héros : personne n'est indispensable.

| Héros | Vie | Encaisser | Frapper | Contrôler | Soutenir |
|---|---|---|---|---|---|
| Tancrède Houx, le Chevalier fêlé | 26 | ● | | ● | |
| Maëlle Corvin, la Sonneuse | 20 | | | ● | ● |
| Isaure Vane, l'Éteinte | 18 | ● | ● | | |
| Anselme Poix, le Cirier | 20 | | ● | | ● |
| Odile Marrow, la Fossoyeuse | 22 | ● | | | ● |
| Basile Trotte-Cendre, le Contrebandier | 20 | | ● | ● | |

Chaque deck de départ compte 10 cartes : 4 communes et 6 propres au héros.

**Communes :** *Frapper* ×2 (1 PA, 3 dégâts au contact ; embrasé : 6). *Parer* ×2 (1 PA, 4 Garde ; embrasé : aussi à un allié voisin).

### Tancrède Houx, le Chevalier fêlé
Unique survivant d'une garde d'honneur, il s'excuse avant de frapper. Armure de faïence, recollée à l'or.
**Plaques :** commence chaque combat avec 3 Plaques. Chacune annule 3 dégâts, puis se brise.

| Carte | PA | Effet |
|---|---|---|
| Bouclier offert ×2 | 1 | 5 Garde à un allié à 2 cases ; embrasé : à Tancrède aussi |
| Coup d'épaule ×2 | 1 | 2 dégâts, repousse de 2 ; +3 dégâts contre un obstacle |
| Éclats | 1 | Brise une Plaque : 6 dégâts à tous les ennemis voisins |
| Rempart | 2 | 4 Garde ; les attaques contre ses voisins le visent, pour cette manche |

### Maëlle Corvin, la Sonneuse
Sourde d'une oreille, autoritaire, ponctuelle. Porte sur le dos la dernière cloche de la surface.
**Glas :** chaque carte jouée par un *allié* avance le Glas de 1. Au seuil (2 + 2 par héros), la cloche étourdit un ennemi au choix, puis le Glas repart de 0.

| Carte | PA | Effet |
|---|---|---|
| Tintement ×2 | 1 | Attire ou repousse un ennemi de 2 cases, portée 4 |
| Coup de battant ×2 | 1 | 3 dégâts ; Relais : 6 |
| Contretemps | 1 | Un ennemi éclairé agit en dernier et perd 2 dégâts |
| Volée | 2 | 2 dégâts aux ennemis à 3 cases ; avance le Glas de 2 |

### Isaure Vane, l'Éteinte
Brûlée par une braise lors d'une expédition dont elle ne parle pas. Voix basse, humour noir. La lumière lui fait mal aux yeux.
**Nuit :** ne peut pas embraser. Dans le noir, elle ne subit pas le malus, ne peut pas être visée à distance, et ses cartes déclenchent leur ligne Nuit.

| Carte | PA | Effet |
|---|---|---|
| Lame sourde ×2 | 1 | 3 dégâts ; Nuit : 6 |
| Pas d'ombre ×2 | 0 | Se déplace de 3 à travers les ennemis ; Nuit : Faille à un voisin |
| Moucher | 1 | 5 Garde ; éteint un cierge ou réduit la lanterne d'une case pour la manche |
| Exécution | 2 | 6 dégâts ; Nuit : si la cible meurt, +1 PA et pioche 1 carte |

### Anselme Poix, le Cirier
Moine jovial qui a perdu la foi mais gardé les bougies. Sa barbe est pleine de cire.
**Cierges :** jusqu'à 3 sur le plateau. Chacun éclaire à 1 case.

| Carte | PA | Effet |
|---|---|---|
| Planter un cierge ×2 | 1 | Pose un cierge à 3 cases ; embrasé : il éclaire à 2 cases |
| Cire brûlante ×2 | 1 | 2 dégâts et Feu 2, portée 3 |
| Tout brûler | 1 | Un cierge explose : 5 dégâts à 1 case autour, alliés compris |
| Veillée | 2 | Chaque héros éclairé gagne 3 Garde et 1 point de vie |

### Odile Marrow, la Fossoyeuse
Elle a enterré onze expéditions et connaît tous les noms. Patiente, maternelle, inquiétante.
**Dépouilles :** chaque ennemi tué en laisse une sur sa case.

| Carte | PA | Effet |
|---|---|---|
| Coup de pelle ×2 | 1 | 3 dégâts ; Relais : Entravé |
| Retourner la terre ×2 | 1 | 3 Garde ; ou, avec une Dépouille à 2 cases, 5 Garde ou 3 points de vie à un allié |
| Mise en bière | 2 | 5 dégâts ; si la cible meurt, 2 Dépouilles |
| Réveil | 1 | Une Dépouille devient un squelette allié (4 points de vie, 2 dégâts) |

### Basile Trotte-Cendre, le Contrebandier
Il vend des braises volées et jure que non. Manteau à mille poches, toujours quelque chose pour vous.
**Sous le manteau :** une fois par manche, donne une carte de sa main à un allié à 2 cases. Elle coûte 1 PA de moins.

| Carte | PA | Effet |
|---|---|---|
| Couteau lancé ×2 | 1 | 3 dégâts, portée 3 |
| Fiole ×2 | 0 | À 2 cases : 4 Garde à un allié, ou Feu 2 à un ennemi |
| Piège à loup | 1 | Piège une case à 2 cases : 4 dégâts et Entravé |
| Marché noir | 1 | Échange jusqu'à 2 cartes avec un allié, puis chacun en pioche 1 |

### Quelques synergies
- **Anselme et Isaure** s'opposent en apparence. Mais un cierge qu'elle mouche au bon moment la plonge dans le noir au milieu des ennemis.
- **Maëlle et Basile** : il donne ses cartes, les alliés en jouent plus, le Glas avance plus vite.
- **Tancrède et Anselme** : l'un repousse l'ennemi vers le cierge que l'autre fait sauter.
- **Odile** profite de quiconque tue, et **Isaure** tue souvent.

Plus tard : la Cartographe, qui manipule les portes et les Desseins, et le Bourreau, qui utilise ses propres Blessures.

### Choisir son héros
Dans le salon, chacun affiche le héros qu'il **convoite**. Seul sur un héros, on le verrouille aussitôt. À plusieurs, le **pierre-feuille-ciseaux** se lance : 8 secondes pour choisir en secret, puis révélation simultanée. Sans choix, le jeu tire au hasard. À trois ou quatre, si exactement deux signes sortent, les perdants sont éliminés ; sinon on rejoue. Chaque perdant reçoit 1 point de Rancune.

## 6. Cartes

- Deck de 10 cartes au départ, 18 à 20 en fin d'expédition. Jamais moins de 8.
- Après chaque combat, chacun choisit 1 carte parmi 3, ou aucune. Choix privé et simultané : pas d'attente, pas de conflit.
- Chaque carte a une version **affûtée**.
- Raretés : commune, rare, épique, légendaire, maudite.
- Une carte maudite est puissante mais coûte cher au groupe. Elle se prend toujours volontairement.

| Exemple | Classe | Rareté | PA | Effet |
|---|---|---|---|---|
| Main tendue | Toutes | Commune | 0 | Attire un allié de 2 cases ; Relais : il pioche 1 carte |
| Second souffle | Toutes | Rare | 1 | Reprends une carte de ta défausse |
| Kintsugi | Tancrède | Rare | 1 | Regagne 1 Plaque par allié voisin |
| Tocsin | Maëlle | Épique | 2 | Jusqu'à la fin de la manche, tous les Relais sont actifs |
| Éclipse | Isaure | Légendaire | 2 | Plateau entier dans le noir pour la manche ; les ennemis ne visent plus que leur voisin |
| Cierge pascal | Anselme | Légendaire | 3 | Pose un cierge qui éclaire tout le plateau ; une fois par combat |
| Onze noms | Odile | Épique | 1 | Regarde la défausse d'un allié et joue une de ses cartes |
| Double fond | Basile | Rare | 0 | Mets une carte de côté pour un combat suivant |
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
| Gant de faïence | Tancrède, Odile | +3 vie | La première Garde de chaque combat est doublée |
| Diapason d'os | Maëlle | Ton premier Relais du combat est actif d'office | À chaque manche |
| Verre fumé | Isaure, Basile | Pas de dégât supplémentaire dans le noir | Et +1 dégât dans le noir |
| Mèche tressée | Anselme | Ton premier embrasement du combat est gratuit | Et il touche une cible de plus |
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
| | Pénitent | 14 | Renvoie 2 dégâts aux attaques de contact |
| | Reliquaire | 10 | Vole la dernière carte jouée ; la rend quand il meurt |
| | Bedeau | 12 | Tire un héros de 3 cases hors de la lumière |
| | Ossuaire | 16 | Se sépare en deux Rampants à sa mort |
| **3. La Forge du couchant** | Coulée | 10 | Laisse des cases brûlantes derrière elle |
| | Forgeur | 16 | +2 dégâts à chaque manche où il n'est pas blessé |
| | Aveugle-né | 9 | Fuit la lumière ; double ses dégâts dans le noir |
| | Chaînier | 12 | Enchaîne deux héros, qui partagent leurs dégâts |
| | Mineur de lumière | 7 | Consomme l'ombre du donjon pour renforcer les autres |

Une **élite** est un ennemi normal avec un trait de plus : Cuirassé, Jumeau, Enragé, Voleur d'ombre.

Un **Revenant** est un Précédent hostile. Il joue une carte par manche, tirée de son ancien deck et annoncée comme une intention. Le vaincre donne une de ses cartes au choix.

## 9. Gardiens

Leurs grandes attaques sont annoncées une manche à l'avance, cases marquées au sol.

**La Concierge (étage 1).** Énorme, courbée, un trousseau en guise de main.
- *Phase 1 :* quatre portes autour du plateau. À chaque manche, elle en désigne une qui s'ouvrira sur un ennemi. Un héros posté devant la bloque.
- *Phase 2, à la moitié de sa vie :* elle ouvre deux portes par manche. Un ennemi repoussé dans une porte ouverte disparaît.
- *Ce qu'elle enseigne :* se répartir, et utiliser les déplacements forcés.

**Le Chœur (étage 2).** Trois chanteurs soudés par la même robe, avec chacun sa vie.
- *Phase 1 :* une partition de 4 mesures est affichée. À chaque manche, un chanteur joue la sienne : souffle, appel, cri. Le blesser assez pendant sa mesure l'annule.
- *Phase 2, au premier mort :* les survivants reprennent ses mesures. L'ordre des morts change donc le combat.
- *Phase 3 :* le dernier chante seul, deux mesures par manche.
- *Ce qu'il enseigne :* lire l'avenir et concentrer ses coups.

**L'Allumeur (étage 3).** Celui qui a suivi le soleil jusqu'au bout. Une perche d'allumeur de réverbères, pas de visage.
- *Phase 1 :* quatre réverbères éclairent la salle. Il les éteint un à un ; les rallumer coûte une braise.
- *Phase 2 :* il vise le Porteur. Chaque coup au but lui prend une braise, et il frappe plus fort pour chacune.
- *Phase 3 :* il souffle tout. Il reste ce que vous avez préservé, et sa réserve d'ombre, *accumulée pendant toute l'expédition*, devient sa puissance, avec un plafond.
- *Ce qu'il fait :* présenter l'addition de toute la partie.

**L'Aube** est un quatrième niveau caché, à débloquer. Son contenu se décidera une fois les trois premiers étages solides.

## 10. Événements

Deux formats : **collectif**, tranché par le Porteur après discussion, et **dilemme**, choisi en secret par chacun puis révélé.

- **Le puits qui récite** (dilemme). Chacun peut y jeter une carte. Si un seul le fait, il reçoit une carte épique. Si plusieurs le font, chacun reçoit une carte commune.
- **La table mise** (dilemme). Manger rend 8 points de vie. Si tous mangent, le donjon gagne 3 ombres.
- **L'enfant à la bougie** (collectif). L'escorter coûte 1 PA à un héros par combat. L'amener au bivouac rapporte une relique.
- **Le camp des Précédents** (collectif). Un feu éteint, des noms que vous connaissez. Fouiller (butin) ou veiller les morts (oublier une Blessure).
- **Le marchand de souvenirs** (collectif). Il n'accepte que des braises, ou des cartes que vous aimez.
- **L'escalier du plafond** (collectif). Un raccourci vers le gardien, en sautant le bivouac.

## 11. La Remontée

Après chaque gardien, le groupe vote : descendre ou remonter. L'égalité est tranchée par le Porteur. Après l'étage 3, on remonte.

- On traverse **une salle par étage descendu**, choisie parmi celles déjà visitées, **dans l'état où on l'a laissée** : ennemis fuis, pièges intacts, cierges, corps.
- Le but est de **sortir**, pas de tuer : tous les héros debout doivent atteindre la sortie en 4 manches. Ensuite, l'obscurité inflige des dégâts croissants.
- L'ombre restante du donjon paie les poursuivants.
- On peut porter un allié à terre, ou l'abandonner. Un abandonné devient un Précédent.
- Chaque braise encore allumée à la surface vaut des vestiges.

Ainsi, **fuir un combat** est possible dès qu'un héros atteint une porte, mais ce qu'on fuit reste là.

**Vestiges :** environ 10 à l'étage 1, 20 au 2, 40 au 3. Une expédition perdue n'en garde que la moitié. C'est tout l'enjeu du choix de descendre.

## 12. Progression entre les expéditions

Principe : **de la variété, pas de la puissance**. Un héros débloqué n'est pas meilleur, et un nouveau venu n'est jamais un poids.

- **Vestiges**, dépensés pour ouvrir de nouvelles cartes à trouver, reliques, événements, et un **deck de départ alternatif** par héros.
- **Le Registre**, qui consigne chaque expédition : équipe, profondeur, cause des morts, dernière carte jouée.
- **Les Précédents** : chaque joueur conserve ses 5 derniers héros morts. Au lancement, le jeu en place 1 ou 2, pris parmi ceux des joueurs présents.
- **Les Ténèbres**, dix paliers de difficulté, chacun ajoutant une règle plutôt que des points de vie.
- **Exploits** de groupe : sortir à 0 braise, sauver tout le monde, ne rien prendre par Cupidité.

Sans compte, cette progression vit dans le navigateur, avec un code d'export pour la sauvegarder ou changer d'appareil. Tricher ne rapporte rien, puisque rien ne rend plus fort.

## 13. Parcours du joueur

1. **Accueil.** Un nom, puis Créer, Rejoindre par code ou lien, Jouer seul. On joue en moins d'une minute.
2. **Salon.** Une table, les figurines éclairées par la lanterne, les convoitises visibles, les duels en direct.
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
