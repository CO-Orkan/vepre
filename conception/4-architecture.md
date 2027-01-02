# Vêpre : architecture

Document 4 sur 4. Décrit le prototype tel qu'il est construit.

## Vue d'ensemble

```
navigateur de l'hôte                                navigateur d'un invité
┌──────────────────────────────┐                    ┌──────────────────┐
│ main.js   écran              │                    │ main.js          │
│   │ actions      ▲ vue       │                    │   │        ▲     │
│ net.js ──────────┼───────────┼── WebRTC (PeerJS) ─┼─ net.js ───┘     │
│   ▼              │           │  actions → ← vues  └──────────────────┘
│ room.js   table, duels       │
│   ▼              │           │
│ expedition.js ── view.js     │  view.js retire tout ce que le siège
│ combat.js, floor.js          │  n'a pas le droit de voir
└──────────────────────────────┘
```

| Fichier (`docs/js/`) | Rôle |
|---|---|
| `cards.js`, `content.js` | Le contenu : cartes, héros, ennemis, Desseins, reliques, événements, plans de salles |
| `combat.js` | Règles du combat, comportement des ennemis |
| `floor.js` | Génération et parcours d'un étage |
| `expedition.js` | Exploration, butin, événements, bivouac, Remontée. Entrée unique : `perform(état, siège, action)` |
| `view.js` | La vue propre à chaque siège |
| `bot.js` | L'automate : remplace un absent, et joue les simulations |
| `room.js` | Sièges, choix des héros, pierre-feuille-ciseaux, reconnexion |
| `net.js` | Hôte et invités, sauvegarde |
| `ink.js`, `sculpt.js`, `scene.js` | Rendu carte à gratter, figurines dessinées (les sculptures servent de secours si une image manque), animation |
| `docs/art/`, `docs/audio/*.m4a` | Images et musiques prêtes à servir, tirées de `assets/` (hors dépôt, à sauvegarder à part) |
| `main.js`, `icons.js`, `rules.js`, `audio.js` | Interface et son. La musique passe par un filtre qui se ferme quand les braises baissent |

## Les règles à respecter

1. **Le moteur ne connaît ni l'écran ni le réseau.** Il tourne aussi dans Node, pour les tests.
2. **`perform` ne modifie jamais l'état reçu.** Il renvoie `{ state, events }`, ou refuse avec un message lisible par le joueur. Une action refusée ne laisse aucune trace.
3. **Tout le hasard passe par `S.rng`.** Même graine et mêmes actions donnent la même partie.
4. **L'état est du JSON simple.** Il se sauvegarde et s'envoie tel quel.
5. **Rien de caché ne quitte l'hôte** : mains, ordre de pioche, salles inconnues, identité et intentions des ennemis non éclairés, votes secrets. Un test le vérifie.
6. **Les événements servent à animer, l'état fait foi.** Un client qui manque une animation reste juste.

## Ajouter du contenu

- **Une carte :** une entrée dans `CARDS`. Son effet s'écrit avec les outils du moteur (`k.attack`, `k.guard`, `k.push`…).
- **Un ennemi :** une entrée dans `FOES`, avec sa règle de ciblage, une image `art/f-<id>.webp`, sa hauteur dans `TALL` (`scene.js`) et une figurine de secours dans `sculpt.js`.
- **Une salle :** un plan en texte dans `PLANS` (étage 1) `NAVES` (étage 2) ou `FORGES` (étage 3).
- **Un étage :** une entrée dans `FLOORS` (`content.js`) : plans, ennemis, élites, gardien, événements, noms et textes. Monter `DEEPEST` l'ouvre. Ajouter son encre dans `INKS` (`scene.js`) et `:root[data-depth]` (`style.css`), et sa musique dans `TUNES` (`audio.js`).

Ensuite : `npm test`, puis `npm run sim` pour vérifier l'équilibre.

## Mesures du prototype

Deux profils d'automate encadrent un groupe humain : l'un calcule parfaitement la réponse des ennemis, l'autre ne l'anticipe pas. Mesures refaites après le durcissement du Chœur et l'ajout de la herse. Un premier groupe réel (Aldric et Seraphine) trouvait les deux trop faciles : on sortait de la Remontée en une manche, en sacrifiant toute sa main.

**Ce premier tableau date d'avant le relèvement de la difficulté du 2 janvier 2027** ; le suivant fait foi.

Part des groupes qui rentrent vivants :

| Héros | S'arrête à l'étage 1, distrait | Descend à l'étage 2, distrait | Étage 1, parfait | Étage 2, parfait |
|---|---|---|---|---|
| 2 | 40 % (300 parties) | 15 % (300) | 88 % (100) | 79 % (100) |
| 3 | 41 % (150) | 15 % (150) | 90 % (40) | 89 % (45) |
| 4 | 53 % (80) | 20 % (80) | 100 % (16) | 83 % (18) |

Pour refaire ces mesures : `node tools/sim.js 300 2 distrait`, avec `surface` en plus pour remonter dès l'étage 1, ou `etage=2` pour s'arrêter au deuxième. Sans rien, l'automate descend jusqu'au troisième.

### Réglage actuel : 40 à 50 % pour l'automate au palier 0

Expédition complète, trois étages et leur Remontée, automate parfait :

| Héros | Réglage précédent | Actuel | Desseins par partie |
|---|---|---|---|
| 2 | 75 % | 52 % (48 parties) | 7 |
| 3 | 72 % | 41 % (42 parties) | 8 |
| 4 | 71 % | 41 % (63 parties) | 10 |

Ténèbres, automate parfait : palier 5, 29 % à deux (24 parties) et 1 victoire sur 12 à quatre ; palier 10, 13 % à deux et 1 sur 12 à quatre.

Marge : 12 à 15 points. L'automate ne joue pas comme une table : avec le réglage précédent, des groupes d'amis n'ont jamais perdu. Il sert à comparer deux réglages, pas à prédire le taux de victoire des joueurs.

- `CROWD` et `BULK` (`combat.js`) multiplient le budget d'ennemis et la vie des gardiens selon le nombre de héros. Ce sont les deux premiers réglages à toucher.
- Le combat du soleil seul, palier 0, pour un groupe qui y arrive : 71 à 77 % à deux, 70 à 79 % à trois, 64 à 73 % à quatre, selon les morts qui attendent.
- `node tools/sim.js 120 2 graine=5000` refait la mesure sur d'autres parties. Une série de 60 parties seule ne suffit pas à trancher.

Lecture : l'étage 2 s'adresse à un groupe qui lit les intentions ennemies. Un groupe distrait y laisse le plus souvent sa peau. Les petits échantillons à trois et quatre héros ont une marge de 10 points ou plus.

À surveiller : à deux héros distraits, Aldric ressortait rarement de l'étage 2 (14 % avant le durcissement, contre 61 % pour Morrigan). L'automate n'accorde aucune valeur à la Garde, ce qui le défavorise ; avec le parfait il est à 71 %. Seules de vraies parties trancheront.

## Comment tient l'étage 2

- `S.depth` : étage courant. `S.floors` : étages quittés, gardés en l'état pour la Remontée. `S.rising` : on remonte, on ne redescend plus. Une partie enregistrée avant l'étage 2 reçoit ces champs à sa première action.
- **Le Chœur** : trois unités qui ne bougent pas (`mv: 0`), chacune avec sa `voice`. `C.score` est la partition, `C.sung` le nombre de chants de la manche, `C.cresc` le crescendo en cours.
- **La herse** : `C.gate = { done, need }` à la Remontée ; action `gate`. Une partie enregistrée avant elle n'en a pas, sa sortie reste ouverte.
- `threats(S)` calcule les dégâts annoncés qui ne visent pas un seul héros ; l'écran ne recalcule rien.
- **Images :** chaque figurine est dans `art/f-<id>.webp`, avec sa hauteur dans `TALL` (sans cette ligne, la figurine sculptée reste sur le plateau). `LIT` liste celles dont les flammes se voient dans le noir.

## Comment tient l'étage 3

- **Cases brûlantes** : `C.burn = [{ c, left }]`. `left: 99` pour une rigole, qui brûle toujours ; 2 pour une trace de Coulée. Elles éclairent, et blessent en fin de manche tout ce qui n'a pas `ash` dans `FOES`.
- **Chaînes** : `bind: [h1, h2]` sur le Chaînier. Le lien meurt avec lui. `hurt` reporte la moitié des dégâts venus d'un ennemi, sans rebond.
- **L'Allumeur** : `C.posts = [{ c, on, marked }]`, `C.stage` (1 à 3), `C.stolen`, `C.toll`. `might(C)` est leur somme, ajoutée à chacun de ses coups. Action `relight`.
- **Réverbères et fourneau** : les seules images gravées à partir des figurines du code, pour que l'allumé et l'éteint se superposent.
- **La porte d'entrée** : aucun navigateur ne laisse un site jouer du son avant un premier geste, sauf si le visiteur l'a autorisé. `threshold` (`main.js`) montre donc `#porch` : le geste qui pousse la porte lance la musique (`enter`, `audio.js`). Si le son est déjà permis, ou coupé dans les réglages, elle s'ouvre seule. Le portail est sculpté par `tools/porte.py` (un relief éclairé puis haché, avec les figurines de `tools/art.py`) ; en CSS, `--u` est l'unité du dessin, et tout le décor en dépend. Un `pointerdown` au doigt ne compte pas comme un geste : on écoute `click`, `touchend` et `keydown`.
- **Le plateau** : `tools/plateau.py` sculpte neuf dalles (`paves`), leur pente (`paves-relief`, que la lanterne éclaire) et ce qui pend sous chaque étage (`facade-1..4`). Le shader `scratch` (`ink.js`) pose une dalle par case, tournée au hasard ; `#shadows` (`scene.js`) lui donne les pieds des figurines pour leurs ombres, trente au plus. Three.js est allégé : vérifier qu'une constante existe dans `docs/vendor/three.js` avant de l'utiliser.
- **Les figurines articulées** : `tools/pantins.py` découpe chaque image `f-<id>` en corps et bras ou arme (polygones `CUTS`), rebouche le corps derrière, et écrit `art/g-<id>.webp` et `rigs.js`. `moves.js` décrit les gestes : une suite de poses pour `hit`, `far`, `alt` et `guard`. `Stage.gesture` les joue et rend la main quand le coup porte ; `#pose` mélange geste, marche et recul. Le shader `painted` (`ink.js`) plie le corps et tourne les bras. Une figurine sans découpe garde `f-<id>` et les gestes `PLAIN`.
- **Les poses dessinées** : `tools/poses.py` détoure `assets/figurine-NN-<pose>.png`, les cale sur le socle de la figurine au repos et écrit `art/p-<nom>-<pose>.webp` et `poses.js`. `K` y garde la taille du corps ; le moteur resserre le socle (`posed`, `scene.js`). La figurine articulée arme le coup, le dessin `attaque` le porte (`strike`, `moves.js`), puis elle revient ; `touche` sert quand le héros encaisse (`wince`) et tant qu'il est à terre. `lache` est l'attaque de Silas sans sa flèche, fabriquée par le script. `#art` change de dessin.
- **Le Chœur muet** : `Stage.voice` ouvre ou ferme une bouche selon `intent.act === 'song'`. `likeness` (`main.js`) fait de même pour les portraits.
- **Les portes des salles** : une par étage, `tools/portes-salles.py` → `salle-<n>` et `salle-feu-<n>`. `portal(depth)` (`main.js`) les ouvre avec la mécanique de la porte d'entrée. Le relief commun est dans `tools/relief.py`.
- **La liste des ennemis** : `foesList` (`main.js`), à droite, en jetons sur téléphone. Passer sur une ligne éclaire la figurine ; quand une carte attend une cible, cliquer sur la ligne la vise. `guardOf` dessine la Garde sur les portraits.
- **La colère du gardien** : `S.wrath` compte les Desseins de l'étage, `WRATH` (`content.js`) vaut 3 % de vie chacun.
- **Le choix des héros** : `lobby` (`main.js`) montre le héros `look` ; `gaze` en change, et à plusieurs l'annonce aux autres (`want`). Le salon est redessiné à chaque message : la classe `new` ne rejoue l'entrée en scène que si le héros a changé. Le soleil suit la figurine (`horizon.show({ mode: 'hall', spot })`).
- **Fins de partie** : `ONCE` (`audio.js`) liste les morceaux joués une seule fois, et ce qui les suit.

Mesures de l'étage 3, parmi les groupes qui arrivent devant l'Allumeur :

| Groupe | Allumeur battu |
|---|---|
| 2 héros, parfait | 41 sur 41 |
| 3 héros, parfait | 16 sur 17 |
| 4 héros, parfait | 12 sur 12 |
| Aldric et Seraphine, parfait | 11 sur 18 |
| 2 héros, distrait | 9 sur 56 |
| 3 héros, distrait | 1 sur 25 |

Lecture : garder les réverbères fait toute la différence. L'automate parfait le fait à chaque manche, le distrait jamais.

## Comment tient L'Aube

- **L'ouvrir :** chaque client envoie `deep` (exploit `couchant`) et `peace` (ses morts en paix) avec ses tombes. `Room.#below()` en fait `{ deep, kin }` au départ. `sink` (`expedition.js`) passe à `depth` 4.
- **Les morts :** `mourners` choisit les quatre, puis les `ELDERS` de `content.js` comblent les places vides. Une unité `side: 'soul'` est silencieuse ou alliée (`ally`) ; hostile, c'est un Revenant ordinaire sous le même `id`. `turn` fait passer de l'un à l'autre.
- **Le jour :** `day(C)` compte les ralliés, `ironOf` en déduit la Garde, `lit` éclaire à `day` cases du soleil (`C.sun`).
- **La manche :** `curfew` ouvre (fer, cloche `C.knell`, rappel `C.recall`), `soulsTurn` joue les alliés, `nightfall` ferme.
- **La fin :** `S.ended.dawn = { day, kin, names }`. `record` vide les tombes et renvoie `home`, mes morts rentrés. `horizon.js` dessine le lever du soleil et l'affiche de l'accueil.

## Le Registre

- **Où il vit :** `localStorage['vp-registre']`, dans le navigateur de chaque joueur. `registry.js` contient toute la logique, sans affichage ; `ledger.js` dessine les pages ; `main.js` les relie.
- **Inscription :** à l'écran de fin, chaque navigateur appelle `record(registre, partie, siège)`. L'identifiant est la graine : recharger la page n'inscrit rien deux fois.
- **Précédents :** le moteur écrit `S.graves` à chaque mort (`bury`, `expedition.js`), avec le joueur, le deck, la cause (`H.by`, posée par `hurt`) et la dernière carte. À l'arrivée sur une table, le client envoie ses morts (`{ t: 'legacy', graves }`). L'hôte n'accepte que ce qui passe `cleanGrave`, puis `choose` en retient deux au plus au départ.
- **Dans la partie :** `S.tombs[i]` est le mort de l'étage i + 1, sa salle a le type `precedent`. Phase `grave` si la lumière suffit (`CLEAR`), combat `precedent` sinon. `S.ended.tombs` dit à chaque joueur ce que les siens sont devenus.
- **Revenant :** `haunting(carte)` (`combat.js`) traduit une carte de héros en intention. Une nouvelle carte marche sans rien ajouter ; un test le vérifie, et vérifie aussi que chaque héros peut jouer chaque carte du jeu. Son deck ne quitte jamais l'hôte.
- **Code d'export :** `VEPRE1.` suivi du JSON en base 64. Tout ce qui est lu, même depuis le navigateur, passe par `clean`.
- **Nouvel exploit :** une entrée dans `FEATS`, et au besoin un compteur dans `S.stats`.

Équilibrage mesuré avant le relèvement de la difficulté (2 héros, étages 1 et 2, automate parfait, 84 expéditions par ligne ; environ 5 points d'incertitude) :

| Situation | Victoires |
|---|---|
| Sans Précédent, decks habituels | 80 % |
| Sans Précédent, tous en paquetage | 79 % |
| Toujours veiller | 83 % |
| Toujours réveiller | 77 % |

Un groupe distrait qui réveille tout tombe d'environ 23 à 6 % : c'est un vrai risque. `node tools/sim.js 84 2 etage=2 morts=veiller` refait la mesure, `paquetages` change les decks.

## Les Ténèbres

- `GLOOM` (`content.js`) porte les noms et les textes, `S.gloom` le palier de la partie. Partout dans le moteur, `grim(S, n)` demande si la règle du palier n s'applique. Une partie enregistrée avant les Ténèbres est au palier 0.
- Le Registre garde le palier ouvert (`reg.gloom`), envoyé à la table avec les morts. L'hôte règle le palier par `{ t: 'gloom', v }`, borné par `Room.reach`.

Les mesures à jour, sur trois étages, sont dans « Réglage actuel ». Celles-ci datent d'avant : 2 héros, automate parfait, étages 1 et 2, 70 à 84 expéditions par ligne (environ 5 points d'incertitude). Le palier 7 ne change rien pour l'automate, qui ne lit pas les indices : à lui seul, un joueur y perd plus.

| Palier | 0 | 1 | 3 | 4 | 6 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|
| Victoires | 80 % | 79 % | 74 % | 65 % | 54 % | 38 % | 33 % | 17 % |

À 3 héros : 67 % au palier 5, 30 % au palier 10 (mesuré avant « Mal remis »). Jusqu'à l'étage 3, à 2 héros, palier 5 : 55 %. `node tools/sim.js 84 2 etage=2 tenebres=8` refait la mesure. Le palier 6 a été mesuré avec des Meutes un peu plus faibles que la version publiée.

## Ajouter un héros

Une entrée dans `HEROES` (avec `res` s'il a une ressource propre), une dans `PACKS`, dix cartes dans `CARDS`, une figurine dans `sculpt.js`. Son pouvoir se branche dans `combat.js`.

## Écarts avec le document de conception

| Sujet | Dans le prototype | Raison |
|---|---|---|
| Combats interminables | +1 ombre par manche dès la 7e, puis l'obscurité blesse | Les simulations trouvaient des positions où attendre était sans risque |
| Mouchette | Disparaît avec la braise volée ; la tuer avant la rend | Donne une vraie urgence |
| Phase 2 de la Concierge | Un ennemi poussé dans n'importe quelle porte disparaît | Plus lisible |
| Portes de la Concierge à deux héros | Une manche sur deux | Trop dur sinon |
| Dégâts et vie des ennemis | Plus de dégâts, moins de vie | Combats plus courts et plus tendus |
| Rescapé | Un héros libre au hasard, pas un Précédent | Les Précédents ont leur propre salle : deux retrouvailles se gêneraient |
| Joueur lent | Pas de sablier | À décider après de vraies parties |
| Remontée | Une herse à lever, 6 manches au lieu de 4 | Courir suffisait |
| Héros à terre à la Remontée | On le relève, on ne le porte pas | Une règle de moins |
| Le Chœur | La partition montre trois chants, pas quatre ; les voix se tiennent en triangle | Lisible au téléphone ; alignées, elles se cachaient |
| Passages secrets, Dessein « Le Précédent se lève » | Absents | À décider après de vraies parties |

## Caméra de combat

`Stage.#aim()` cadre le plateau dans la zone libre, puis ajoute les écarts du joueur (`view` affiché, `goal` visé : angle, inclinaison, zoom, décalage). Écran large : vue de côté, héros à gauche ; téléphone debout : vue dans la longueur. Les figurines dessinées pivotent avec la caméra. L'angle choisi est gardé d'un combat à l'autre, pas le zoom.

## Fiche détaillée d'une carte

Curseur immobile sur une carte : après 0,2 s, un rond se remplit en 0,85 s, puis la fiche s'ouvre. Un mouvement de 3 pixels ou plus annule et recommence. Au doigt, c'est un appui long ; le relâcher ne joue pas la carte, et la touche suivante ferme la fiche. Le rond et la fiche sont des `popover`, pour passer au-dessus des boîtes de dialogue.

Les explications sont dans `docs/js/glossary.js` (`LINES` pour Relais, Sournois, Dosé, Embrasé ; `WORDS` pour les autres mots, retrouvés dans le texte de la carte). Elles décrivent ce que fait `combat.js` : **changer une règle oblige à relire le glossaire**.

## Effets actifs et animations de cartes

- `docs/js/effects.js` : liste ce qui agit sur un héros, à partir de la vue d'un joueur. Un nouvel état dans `combat.js` demande une ligne ici.
- `docs/js/fx.js` : toile 2D au-dessus du plateau. `styleOf` donne le style d'une carte (le feu d'abord, sinon celui du héros), `cast` ce qui part du lanceur, `impact` ce qui arrive sur la cible.
- `throwCard` (`main.js`) fait voler la carte : environ 0,5 s pour la sienne, 1 s pour celle d'un autre, le temps de la lire. Tout est sauté si le système demande moins d'animations.

## Animations des ennemis

- `foeStrike` (`main.js`) joue l'attaque selon le type d'ennemi (`FOE_STYLE`) : bond et griffes du Rampant, coup lourd du Veilleur, carreau de l'Arbalétrier, zigzag de la Mouchette, trousseau de clés de la Concierge. Le geste de la figurine est dans `moves.js` et `scene.js` (`gesture`), l'effet dans `fx.js`, le son dans `audio.js`.
- Une braise volée par une Mouchette passe par elle avant de rejoindre la réserve du donjon.
- L'événement `foes` affiche la bannière « Le donjon frappe ».
- Pour rejouer une attaque depuis la console, en combat : `vepre.demo({ t: 'strike', id, to: 'h0', act: 'strike' })`.

## Cartes épiques et légendaires

- `spectacle.js` : présentation commune (noir, carte, nom gravé, éclats ou coupe en deux), puis une scène par carte dans `SCENES`. Une nouvelle carte épique ou légendaire a besoin d'une entrée dans `SCENES` et `TINT` ; sans elle, seule la présentation est jouée.
- Durée : environ 5 s pour une légendaire, 3 s pour une épique. Un clic, Espace ou Échap passe à la suite. Rien n'est joué si le système demande moins d'animations.
- La scène connaît les unités touchées par `e.touched`, calculé dans `show` à partir des événements qui suivent.
- Essai depuis la console, en combat : `vepre.demo({ t: 'play', id: 'h0', card: 'vepres', to: null })`.

## Grands moments

- `MOMENTS` (`main.js`) associe un événement du moteur à son effet : portes qui claquent à l'entrée d'une salle, bandeau de manche, changement de phase d'un gardien, chute et mort d'un héros, mort d'un gardien, victoire, dessein, braises gagnées, lanterne qui passe, bivouac. Un effet peut rendre une promesse : la suite l'attend.
- `reveal` s'occupe des écrans qui s'ouvrent (cartes rares, objet, fin). `panel` ne l'appelle qu'à la première ouverture, pas à chaque vote reçu.
- `fx.calm` coupe tout si le système demande moins d'animations. Les essais par clics tournent ainsi ; `ANIME=1 node tools/e2e.mjs fond` les rejoue avec les animations.

## Nuages et ombres

- `fog.js` dessine les nuages en volume après la plaque, en lisant sa profondeur pour se fondre dans les figurines. `stage.sync` garde un nuage `toxic` par entrée de `C.clouds` et un `veil` par héros caché (`u.veil`). Les fumées de passage (`fx.smoke`) utilisent les bouffées de `puff`.
- Nyra passe par l'ombre (`Stage.#slip`) quand une de ses cartes la déplace. Une carte sacrifiée la fait marcher normalement.
- `tools/vendor.js` ne garde que les classes three.js citées dans `scene`, `sculpt`, `ink` et `fog`.

## Choix à plusieurs

- `quorum` (`main.js`) montre qui a choisi et qui manque (butin, récompense, bivouac, votes secrets). Il ne dit jamais quoi.
- Événement tranché par le Porteur : les autres envoient `{ t: 'wish', h, v }`, rangé dans `step.wishes` et visible de tous. Un avis ne décide de rien.
- Sur la carte, même principe avec `{ t: 'wish', h, room }`, rangé dans `S.wishes` et vidé dès qu'une porte s'ouvre.
- `{ t: 'undo', h }` reprend un vote, un choix de relique ou une carte tant que la table attend quelqu'un (`undo`, `expedition.js`). Au bivouac, c'est `{ t: 'leave', v: false }`.

## Images et musiques

- `python tools/art.py` (Python, Pillow, numpy) découpe `assets/` vers `docs/art/`. L'ordre des cases est dans `CARDS`, en tête du script.
- **Règle de l'orange :** une carte ne garde son orange que si elle s'embrase ou parle de feu. Le script le décide d'après `cards.js` ; les autres passent en os. À relancer si une carte gagne ou perd une ligne Embrasé.
- Musique : `ffmpeg -i x.wav -c:a aac -b:a 112k -movflags +faststart docs/audio/nom.m4a`, puis une entrée dans `TUNES` (`audio.js`). Plusieurs versions d'un morceau s'enchaînent en fondu.

## Ton des textes

Un récit dit ce que le groupe voit, entend ou touche : un objet, un geste, un lieu. Pas de chute en miroir (« Rien n'a bougé. Rien n'a oublié. »), pas d'objet qui a des humeurs, pas de morale. Une règle dit l'effet et son chiffre. Éviter les accords qui supposent le genre d'un héros.

`fill` (cards.js) accorde les mots selon le nombre et retire une phrase dont la valeur est 0. Un test relit toutes les cartes.

## Formats d'écran

Vérifiés : 390×844, 844×390, 1024×700, 1366×768, 1920×1080. Le téléphone couché (`max-height: 520px`) a sa propre disposition : héros en colonne à gauche, main compacte. Au-delà de 1700×900, les textes et les cartes grandissent.
