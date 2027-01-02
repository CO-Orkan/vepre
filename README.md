# Vêpre, la dernière expédition

Jeu de cartes coopératif dans un donjon sans lumière, pour 1 à 4 joueurs, dans le navigateur. Le groupe partage une lanterne et dix braises. Chaque braise dépensée donne une ombre au donjon, qui s'en sert pour déclencher ses mauvais coups.

Une personne ouvre une table, envoie le code ou le lien, et c'est parti : ni compte, ni installation, ni serveur de jeu. Seul, on dirige deux héros.

**État : prototype.** Trois étages complets et un niveau caché, 8 héros, 100 cartes, 22 ennemis et gardiens, la Remontée, un Registre qui garde vos morts d'une partie à l'autre, et dix paliers de difficulté. La suite est dans [conception/](conception/).

## Mettre en ligne

Sur GitHub : **Settings → Pages → Deploy from a branch**, branche `main`, dossier `/docs`. Le jeu sera sur `https://co-orkan.github.io/vepre/`.

## Développer

`npm install`, `npm start`, puis http://localhost:3000.

| Commande | Effet |
|---|---|
| `npm test` | Règles, secrets, salon, reconnexion, 40 expéditions entières |
| `node tools/sim.js 120 3` | Équilibrage : 120 expéditions à 3 héros (ajouter `distrait` pour un groupe qui n'anticipe pas) |
| `node tools/e2e.mjs solo` | Une vraie partie par clics dans Edge (aussi : `solomobile`, `duo`, `quatre`, `registre`, `tenebres`, `nef`, `forge`, `fond`, `aube`, `aubemobile`, `porte`) ; `npm start` lancé |
| `npm run stamp` | Versionne les fichiers, à lancer avant chaque publication |
| `python tools/art.py` | Découpe les planches de `assets/` vers `docs/art/` (plusieurs minutes) |
| `python tools/porte.py` | Le portail de l'entrée, après `tools/art.py` |
| `python tools/plateau.py` | Dalles du plateau et façades sous les étages ; `dalles`, `1`, `2`, `3` ou `4` pour n'en refaire qu'une partie |
| `python tools/compose.py` | Images provisoires, en attendant les vraies planches |
| `npm run vendor` | Régénère `docs/vendor/` |

## Limites connues

- Le Registre vit dans le navigateur de chaque joueur. Vider ses données l'efface, sauf si on en a copié le code.
- L'hôte porte la partie : s'il ferme son onglet, elle s'interrompt. Elle est sauvegardée à chaque action et reprend depuis son accueil.
- Certains réseaux d'entreprise bloquent les connexions directes entre navigateurs.

Bruitages : Kenney (CC0), voir `docs/audio/CREDITS.txt`.
