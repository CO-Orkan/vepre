# Vêpre : prompts pour les musiques (Suno)

Onze morceaux : six pour le jeu actuel, cinq pour les étages 2 et 3 et la Remontée. Tous sont faits et joués dans le jeu, le combat en deux versions.

## Mode d'emploi

1. Passe en mode **Custom** et active **Instrumental**.
2. Colle le bloc « Style » du morceau dans le champ de style, et son nom dans le titre.
3. Si ton abonnement propose **Exclude styles** (options avancées), colle-y ceci :

```text
lead vocals, lyrics, spoken word, pop, EDM, trap, dubstep, synthwave, rock drums, electric guitar, epic trailer, heroic brass fanfare, risers, happy, jazz
```

4. **Commence par le morceau 3, le combat.** C'est lui qu'on entendra le plus. S'il te plaît, sers-t'en de référence pour garder la même famille de sons.
5. Écoute plusieurs versions en ligne et ne télécharge que la bonne : les téléchargements sont comptés.
6. Range les fichiers dans `assets/musique/`, avec le nom indiqué, en WAV si possible, sinon en MP3.

**Ce qui fait une bonne version :** un volume régulier, pas de grande introduction ni de grand final, rien qui accroche trop l'oreille au bout de dix minutes. La boucle se fera au montage : un début ou une fin ratés ne sont pas graves.

**Une même famille.** Tous les morceaux sont en ré mineur, la tonalité des sons du jeu, avec les mêmes instruments : violoncelle, vielle à roue, cloches fêlées, chœur sans paroles. Suno ne respecte pas toujours la tonalité demandée ; elle se corrige au montage si l'écart est petit.

**Le thème commun.** Le morceau 1 est le thème principal. Pour les suivants, pars de lui avec la fonction **Cover** de Suno : elle garde la mélodie et change le style.
- *Le même thème, transformé :* Victoire (apaisé), Défaite (brisé, descendant), L'Allumeur (en boîte à musique), La Remontée (accéléré).
- *Un thème à eux, avec les mêmes instruments :* les combats ordinaires, La Nef, Le Chœur, La Forge. Un thème entendu partout n'émeut plus.

**La lanterne.** Dans le jeu, la musique doit s'amincir quand les braises baissent. Inutile de générer plusieurs versions : un filtre l'étouffera peu à peu, jusqu'à ne laisser que le bourdon déjà présent.

## A. Pour le jeu actuel

### 1. La dernière expédition (accueil et salon)

Fichier : `musique-01-accueil.wav`

```text
Dark fantasy instrumental, main theme, D minor, 60 BPM, slow and solemn. Solo cello plays a simple, memorable five-note melody over a low hurdy-gurdy drone. Distant cracked church bells, soft wordless choir far away, sparse plucked lute. Feels like vespers sung in a cathedral buried upside down underground, lit by a single lantern. Intimate, sorrowful, a small ember of hope. Huge stone reverb, warm analog recording, gentle dynamics, no percussion, no big climax.
```

### 2. Les Faubourgs renversés (carte, butin, bivouac, événements)

Fichier : `musique-02-exploration.wav`

```text
Dark ambient medieval instrumental, seamless background loop, D minor, 55 BPM, very sparse. Low bowed drone, occasional plucked lute notes, breathy wooden flute, faint creaking wood and distant bells. Exploring an abandoned upside-down city by lantern light. Quiet tension, curiosity, loneliness. Lots of silence between phrases, steady low volume, large stone reverb, no drums, no melody that demands attention, no build-up.
```

### 3. Tant qu'il reste des braises (combat)

Fichier : `musique-03-combat.wav`

```text
Dark fantasy tactical battle music, instrumental, seamless loop, D minor, 92 BPM, steady. Muted frame drum and low wooden hits, short cello ostinato, hurdy-gurdy drone, scraped metal, plucked lute accents. Tense and thoughtful like a deadly chess game, not heroic. Restrained intensity, constant energy from start to finish, dry percussion in a large stone hall, organic acoustic instruments, no cymbals, no big climax, no orchestral bombast.
```

### 4. La Concierge (gardien de l'étage 1)

Fichier : `musique-04-concierge.wav`

```text
Dark fantasy boss battle, instrumental, seamless loop, D minor, 104 BPM, heavy limping 3/4 waltz. Pounding low drums like a giant's footsteps, rattling iron keys and chains as percussion, slamming heavy doors on the downbeat, growling cellos and double basses, detuned church bell, grim hurdy-gurdy melody. A monstrous, hunched gatekeeper. Menacing, grotesque, relentless. Raw acoustic sound, stone hall reverb, constant intensity, no heroic brass.
```

### 5. Remonter vivants (victoire)

Fichier : `musique-05-victoire.wav`

```text
Short dark fantasy victory theme, instrumental, D minor ending in D major, 66 BPM. Solo cello states a simple five-note melody, warm wordless choir joins, plucked lute, one clear church bell. Exhausted survivors climbing back into the first light of dawn. Relief and tenderness, not triumph. Slow gentle swell, soft resolved ending, stone cathedral reverb, no drums, no fanfare.
```

### 6. Vêpres (défaite)

Fichier : `musique-06-defaite.wav`

```text
Short dark fantasy requiem, instrumental, D minor, 48 BPM. A lone cello plays a broken, descending five-note melody, low wordless male choir, a single deep cracked bell tolling slowly. The last lantern goes out underground. Grief, emptiness, acceptance. Instruments disappear one by one until only a low drone and breath remain. Immense dark reverb, no drums, no climax.
```

## B. Pour la suite (étages 2 et 3, Remontée)

Tous ces morceaux sont dans le jeu. Le 11 joue pendant les Remontées, à tous les étages.

### 7. La Nef inverse (combat, étage 2)

Fichier : `musique-07-nef.wav`

```text
Dark sacred battle music, instrumental, seamless loop, D minor Phrygian, 88 BPM. Whispering wordless choir chanting in short rhythmic pulses, wheezing pipe organ, low frame drum, bowed metal, hurdy-gurdy drone. A corrupted mass in an upside-down cathedral. Ritualistic, claustrophobic, hypnotic. Constant restrained intensity, cathedral reverb, acoustic instruments, no cymbals, no big climax, no heroic brass.
```

### 8. Le Chœur (gardien de l'étage 2)

Fichier : `musique-08-choeur.wav`

```text
Dark sacred boss battle, instrumental, seamless loop, D minor, 100 BPM, strict 4/4. Three wordless voices answer each other bar by bar: a deep bass growl, a cold tenor, a piercing soprano, clashing in dissonant harmony. Broken pipe organ, heavy low drums, tolling bells. Three singers sewn into one robe. Beautiful and horrifying, precise and relentless. Cathedral reverb, constant intensity, no lyrics, no heroic brass.
```

### 9. La Forge du couchant (combat, étage 3)

Fichier : `musique-09-forge.wav`

```text
Dark industrial medieval battle music, instrumental, seamless loop, D minor, 96 BPM. Hammer on anvil rhythm, deep bellows breathing like a giant lung, rumbling low drums, distorted cello ostinato, scraped chains, hurdy-gurdy drone. An underground forge melting down the last sunlight. Scorching, oppressive, mechanical. Acoustic and metallic sounds only, constant intensity, no synthesizer lead, no cymbals, no big climax.
```

### 10. L'Allumeur (dernier gardien)

Fichier : `musique-10-allumeur.wav`

```text
Dark fantasy final boss, instrumental, seamless loop, D minor, 84 BPM, slow and inexorable. A lonely music-box melody of five notes, slightly out of tune, over enormous low drums and a deep choir drone. Mournful solo violin, tolling cracked bells, tense low strings. A faceless lamplighter putting out the last lights of the world. Tragic, majestic, terrifying, with long breathing spaces. Cathedral reverb, no heroic brass, no upbeat section.
```

### 11. La Remontée (fuite vers la surface)

Fichier : `musique-11-remontee.wav`

```text
Dark fantasy escape music, instrumental, seamless loop, D minor, 126 BPM, urgent. Racing frame drums like a heartbeat, fast cello ostinato, breathless plucked lute, hurdy-gurdy drone, bells ringing far above. Climbing out of a collapsing underground city with a dying lantern. Fear and fragile hope, always moving upward. Raw acoustic sound, steady drive from start to finish, no electronic drums, no heroic brass, no breakdown.
```

## C. L'Aube (niveau caché)

Tant que ces morceaux manquent, le jeu joue celui de l'Allumeur, puis celui de la victoire.

### 12. Le Couvre-feu (combat du soleil)

Fichier : `musique-12-couvrefeu.wav`. Pars du morceau 1 avec **Cover** : c'est le thème principal, qui essaie de se relever sous la cloche.

```text
Dark fantasy final battle, instrumental, seamless loop, D minor, 92 BPM. An enormous cracked iron bell tolls on every first beat, heavy marching low drums, grinding metal. Under it, a worn cello theme keeps trying to rise, answered by a wordless choir of tired voices, hurdy-gurdy drone, plucked lute. The dead standing up one by one around a fallen sun. Crushing and solemn, with stubborn hope underneath. Raw acoustic sound, constant intensity, no heroic brass, no electronic drums, no breakdown.
```

### 13. Il fait jour (fin)

Fichier : `musique-13-aube.wav`. Jouée une seule fois : elle peut avoir un vrai début et une vraie fin. **Cover** du morceau 1, apaisé.

```text
Quiet dawn ending theme, instrumental, D major, 66 BPM. A single cello plays a worn melody, almost shy, then a plucked lute, a soft hurdy-gurdy and a small wordless choir join one after another. Distant village bells, no longer cracked. The first morning after years of night, people coming out of their houses without speaking. Warm, simple, moving, very spacious, ending gently on one held note. Acoustic only, no drums, no brass, no epic swell.
```
