"""Découpe les images d'origine (assets/, hors dépôt) vers docs/art/. Demande Python, Pillow et numpy.
Usage : python tools/art.py
Règle du jeu : l'orange signale le feu. Les cartes qui ne s'embrasent pas et ne parlent pas de feu le perdent ici."""
import subprocess
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path('docs/art'); OUT.mkdir(parents=True, exist_ok=True)
CARDS = [
    'provocation rempart lourde onde inebranlable tendu contrecoup reforger serment',
    'sournoise ombre fumee piege lames execution poudre voleuse nid',
    'eclair deflagration entrave bouclier echo feu tele canal tempete',
    'chatiment lumiere grace benediction espoir sanctuaire veillee procession absolution',
    'brutale fureur riposte dernier saignee hurlement moulinet festin avalanche',
    'cocktail potion nuage transmutation distiller givre elixir panacee oeuvre',
    'perforant immobilisante precis instinct repli enflammee collet pluie mise',
    'pacte funeste drain rituel morts poupee larcin possession vepres',
    'frapper parer blessure main_tendue second_souffle torche pierre rangs curee',
    'attiser bandage cote dette creuse eclats eclipse stase pascal',
    'fracas acide marque sang - - x-victoire x-defaite x-duel',
    'r-gant r-diapason r-verre r-meche r-dent r-suaire r-cle r-bouche -',
    's-courant s-faim s-renfort s-embuscade s-mue - - - -',
    'x-entree x-brasero x-coffre x-bivouac x-gardien e-puits e-table e-morts x-remontee',
    '- - - - - - - - -',  # planche 15 : décor, détouré plus bas
    'x-choeur x-nef e-confession e-tronc e-enfant x-escalier r-encensoir r-psautier -',
    'x-allumeur x-forge e-marchand e-creuset e-cloche r-marteau r-soleil - -',
]
JS = """import('./docs/js/cards.js').then(({CARDS})=>console.log(JSON.stringify({all:Object.keys(CARDS),hot:Object.entries(CARDS)
 .filter(([,c])=>c.boost||/Feu \\{|braise|cierge|lanterne/i.test([c.text,c.relay,c.sly,c.dose].join(' '))).map(([k])=>k)})))"""
import json
info = json.loads(subprocess.run(['node', '-e', JS], capture_output=True, text=True, check=True).stdout)
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def tidy(im):
    """Retire le petit trait que le détourage laisse parfois sous un socle : des rangées étroites, toutes de la même largeur."""
    w = (np.asarray(im.getchannel('A')) > 60).sum(1); h = len(w)
    while h > 2 and w[h - 1] < .4 * w.max() and abs(int(w[h - 1]) - int(w[h - 2])) < 2: h -= 1
    return im.crop((0, 0, im.width, h - 1)) if h < len(w) else im
def cool(im):
    """Remplace l'orange par de l'os, à clarté égale."""
    a = np.asarray(im).astype(float) / 255
    hi, lo = a.max(2), a.min(2)
    warm = step(.38, .6, (hi - lo) / np.maximum(hi, 1e-3)) * (a[..., 0] >= a[..., 1]) * (a[..., 1] >= a[..., 2] * .9)
    bone = np.clip(hi * .95, 0, 1)[..., None] * np.array([241, 231, 208]) / 241
    return Image.fromarray((np.clip(a * (1 - warm[..., None]) + bone * warm[..., None], 0, 1) * 255).astype('uint8'))

def bands(line):
    """Les trois bandes claires, entre les gouttières noires proches des tiers."""
    n, cuts = len(line), []
    for k in (1, 2):
        c = n * k // 3; w = line[c - 30:c + 30]; dark = np.where(w < w.min() + 2.5)[0]
        cuts.append((c - 30 + dark.min(), c - 30 + dark.max() + 1))
    edge = np.where(line > line.min() + 4)[0]
    return [(max(edge.min(), 4), cuts[0][0]), (cuts[0][1], cuts[1][0]), (cuts[1][1], min(edge.max() + 1, n - 4))]

seen = []
for i, names in enumerate(CARDS, 1):
    if not names.strip('- '): continue
    im = Image.open(f'assets/planche-{i:02}.png').convert('RGB')
    g = np.asarray(im.convert('L')).astype(float)
    xs, ys = bands(g.mean(0)), bands(g.mean(1))
    if i == 12 or max(b - a for a, b in xs + ys) - min(b - a for a, b in xs + ys) > 24:  # objets sur fond noir : pas de gouttière visible
        n = im.width; xs = ys = [(8, n // 3 - 6), (n // 3 + 6, 2 * n // 3 - 6), (2 * n // 3 + 6, n - 8)]
    for k, name in enumerate(names.split()):
        if name == '-': continue
        x, y = xs[k % 3], ys[k // 3]
        t = im.crop((x[0] + 5, y[0] + 5, x[1] - 5, y[1] - 5))
        if '-' not in name:
            seen.append(name)
            if name not in info['hot']: t = cool(t)
            t = t.resize((340, 340), Image.LANCZOS)
        t.save(OUT / f'{name}.webp', quality=74, method=6)
# Planche 18 : quatre vignettes, deux par deux.
im = Image.open('assets/planche-18.png').convert('RGB'); n = im.width; half = [(12, n // 2 - 14), (n // 2 + 14, n - 12)]
for k, name in enumerate('x-precedent x-revenant x-veillee x-registre'.split()):
    (x0, x1), (y0, y1) = half[k % 2], half[k // 2]
    im.crop((x0, y0, x1, y1)).resize((400, 400), Image.LANCZOS).save(OUT / f'{name}.webp', quality=74, method=6)
# Planches 19 (deux par deux) et 20 (trois par deux) : prises dès qu'elles arrivent. D'ici là, tools/compose.py fournit des images provisoires.
def sheet(i, names, cols, rows, size):
    path = Path(f'assets/planche-{i}.png')
    if not path.exists(): return print(f'planche {i} absente : images provisoires gardées')
    im = Image.open(path).convert('RGB'); w, h = im.width / cols, im.height / rows
    for k, name in enumerate(names.split()):
        x, y = k % cols * w, k // cols * h; t = im.crop([int(v) for v in (x + 14, y + 14, x + w - 14, y + h - 14)]); n = min(t.size)
        t = t.crop(((t.width - n) // 2, (t.height - n) // 2, (t.width + n) // 2, (t.height + n) // 2))
        if '-' not in name and name not in info['hot']: t = cool(t)
        t.resize((size, size), Image.LANCZOS).save(OUT / f'{name}.webp', quality=74, method=6)
LATE = 'garde chute paie jardin bete rupture'
sheet(19, 'x-lit x-trou x-couvrefeu s-rappel', 2, 2, 400); sheet(20, LATE, 3, 2, 340); seen += LATE.split()
assert sorted(seen) == sorted(info['all']), set(seen) ^ set(info['all'])

# Figurines : fond gris retiré par la couleur (le fond est neutre, l'argile est chaude), puis teinte rapprochée de l'os.
for i, name in enumerate('aldric nyra ezekiel seraphine brom morrigan silas vesper rampant veilleur mouchette arbaletrier portebraise concierge choriste penitent reliquaire bedeau ossuaire basse tenor soprano coulee forgeur aveugle chainier mineur allumeur couvrefeu'.split(), 1):
    found = next(Path('assets').glob(f'figur*-{i:02}.png'), None)
    if not found: print(f'figurine {i} ({name}) absente'); continue
    im = Image.open(found).convert('RGB')
    if name == 'chainier': im = cool(im)  # une flamme peinte sur la robe : il ne porte pas de feu
    a = np.asarray(im).astype(float)
    bg = np.median(np.concatenate([a[:40].reshape(-1, 3), a[:, :40].reshape(-1, 3)]), 0)
    d = np.sqrt((((a - bg) - (a - bg).mean(2, keepdims=True)) ** 2).sum(2)) + np.maximum(0, bg.mean() - a.mean(2) - 45) * .5 + np.maximum(0, a.mean(2) - bg.mean() - 25)
    m = Image.fromarray((step(9, 17, d) * 255).astype('uint8')).filter(ImageFilter.MedianFilter(5))
    # Un petit trou est un reflet de la matière ; un grand est un vrai creux, entre les jambes ou sous un arc.
    solid = m.point(lambda v: 255 if v > 110 else 0).filter(ImageFilter.MaxFilter(11)).filter(ImageFilter.MinFilter(21)).filter(ImageFilter.MaxFilter(11))
    out = np.asarray(solid.filter(ImageFilter.MinFilter(11))) < 128
    alpha = np.where(out, np.asarray(m), 255).astype('uint8')
    l = a.mean(2, keepdims=True) / 255; hot = step(.5, .68, (a.max(2) - a.min(2)) / np.maximum(a.max(2), 1))[..., None]
    clay = np.clip((l - .12) * 1.28, 0, 1) ** 1.25 * np.array([250, 240, 218])
    rgb = clay * (1 - hot) + a * hot
    r = Image.fromarray(np.dstack([rgb, alpha]).clip(0, 255).astype('uint8'), 'RGBA').filter(ImageFilter.SMOOTH)
    if i <= 8:  # visage, pour la liste du groupe
        x, y = [(210, 62), (198, 50), (200, 60), (198, 62), (188, 52), (205, 52), (198, 48), (193, 48)][i - 1]; q = im.width / 400
        b = r.crop([int(v * q) for v in (x - 52, y - 50, x + 52, y + 82)]).resize((208, 264), Image.LANCZOS); c = np.asarray(b).astype(float); al = c[..., 3:] / 255
        yy, xx = np.mgrid[0:264, 0:208]; halo = np.exp(-(((xx - 104) / 85) ** 2 + ((yy - 95) / 100) ** 2))[..., None]
        back = np.array([10, 13, 14]) + halo * np.array([62, 104, 94])
        soft = np.asarray(b.getchannel('A').filter(ImageFilter.GaussianBlur(7))).astype(float)[..., None] / 255
        rim = np.clip(1 - soft, 0, 1) * al * np.linspace(.3, 1.5, 208)[None, :, None]  # contre-jour, à droite
        face = np.asarray(cool(b.convert('RGB'))).astype(float); face = 255 * np.clip((face / 255 - .5) * 1.25 + .53, 0, 1) * (1 - .55 * (yy / 264)[..., None] ** 2.2)
        out = back * (1 - al) + (face + rim * np.array([150, 225, 205])) * al
        Image.fromarray(out.clip(0, 255).astype('uint8')).save(OUT / f'h-{name}.webp', quality=86, method=6)
    r = r.crop(r.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox()); r.thumbnail((620, 620), Image.LANCZOS)
    tidy(r).save(OUT / f'f-{name}.webp', quality=80, method=6)

# Objets sur fond noir, détourés depuis les bords : décor du plateau, et la lanterne du bandeau.
for name, sheet, k in [('f-colonne', 15, 1), ('f-eboulis', 15, 2), ('f-cierge', 15, 6), ('f-pilier', 16, 8), ('f-enclume', 17, 7), ('f-creuset', 17, 8), ('lanterne', 12, 8)]:
    deco = Image.open(f'assets/planche-{sheet}.png').convert('RGB'); n = deco.width // 3
    t = deco.crop((k % 3 * n + 8, k // 3 * n + 8, k % 3 * n + n - 8, k // 3 * n + n - 8))
    a = np.asarray(t).astype(float).max(2)
    m = Image.fromarray(np.where(a > 46, 255, 0).astype('uint8')).filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.MinFilter(7))
    pad = Image.new('L', (t.width + 2, t.height + 2), 0); pad.paste(m, (1, 1)); ImageDraw.floodfill(pad, (0, 0), 128)
    solid = Image.fromarray(np.where(np.asarray(pad.crop((1, 1, t.width + 1, t.height + 1))) == 128, 0, 255).astype('uint8')).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(5))
    t.putalpha(solid); tidy(t.crop(solid.getbbox())).save(OUT / f'{name}.webp', quality=82, method=6)
for i, name in ((1, 'dalles'), (2, 'maconnerie')):
    Image.open(f'assets/texture-{i:02}.png').convert('L').resize((1024, 1024), Image.LANCZOS).save(OUT / f'{name}.webp', quality=62, method=6)
Image.open('assets/texture-03.png').convert('L').resize((1024, 1024), Image.LANCZOS).save(OUT / 'gouffre.webp', quality=62, method=6)
print(len(list(OUT.iterdir())), 'images,', sum(f.stat().st_size for f in OUT.iterdir()) // 1024, 'Ko')
