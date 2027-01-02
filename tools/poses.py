"""Poses de combat des héros (attaque, touché) et Chœur muet, calées sur la figurine au repos.

Lit assets/figurine-NN.png et assets/figurine-NN-<pose>.png, écrit docs/art/p-<nom>-<pose>.webp et docs/js/poses.js
(pour chaque pose, en fractions du dessin au repos : rectangle, centre du socle, resserrement du socle, pointe de l'arme).
`K` corrige l'échelle trouvée sur le socle, pour que la tête garde sa taille d'une pose à l'autre.
Usage : python tools/poses.py [--essai]   (--essai : planche de contrôle dans .shots/poses.png)
"""
import json, sys
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import label
from detoure import matte, tidy

HERO = 'aldric nyra ezekiel seraphine brom morrigan silas vesper'.split()
K = {('aldric', 'attaque'): 1.3, ('aldric', 'touche'): 1.2, ('nyra', 'attaque'): 1.22, ('nyra', 'touche'): 1.14, ('ezekiel', 'attaque'): 1.2, ('ezekiel', 'touche'): 1.14, ('seraphine', 'attaque'): 1.15, ('seraphine', 'touche'): 1.15,
     ('brom', 'attaque'): 1.14, ('brom', 'touche'): 1.06, ('morrigan', 'attaque'): 1.2, ('morrigan', 'touche'): 1.18, ('silas', 'attaque'): 1.2, ('silas', 'lache'): 1.2, ('silas', 'touche'): 1.14, ('vesper', 'attaque'): 1.16, ('vesper', 'touche'): 1.1, ('soprano', 'muet'): 1.06}
JOBS = [(i, n, p) for i, n in enumerate(HERO, 1) for p in ('attaque', 'touche')] + [(7, 'silas', 'lache')] + [(i, n, 'muet') for i, n in ((20, 'basse'), (21, 'tenor'), (22, 'soprano'))]

def loose(r):
    """Silas vient de lâcher : la flèche est partie, la corde est droite."""
    al = r.getchannel('A'); d = ImageDraw.Draw(al)
    for box in ((728, 332, 968, 354), (1012, 326, 1145, 362)): d.rectangle(box, fill=0)
    d.line((865, 80, 727, 246), fill=0, width=17); d.line((757, 565, 860, 735), fill=0, width=17); r.putalpha(al)
    back = Image.new('RGBA', r.size); ImageDraw.Draw(back).line((872, 72, 864, 742), fill=(214, 204, 184, 255), width=6); back.alpha_composite(r); return back
def trim(path, pose=None):
    r = matte(Image.open(path).convert('RGB')); r = loose(r) if pose == 'lache' else r; a = np.array(r); ids, _ = label(a[..., 3] > 60); size = np.bincount(ids.ravel())
    a[(size < 400)[ids] | (ids == 0), 3] = 0; r = Image.fromarray(a)  # les poussières du fond
    return tidy(r.crop(r.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox()))
def base(im):
    """Bord gauche et droit du socle : la plus large rangée d'un seul tenant, tout en bas."""
    a = np.asarray(im.getchannel('A')) > 128; h = len(a); best = (0, 0, 0); deep = h * .045
    for _ in range(2):  # le socle a partout la même forme : sa largeur dit jusqu'où remonter
        for y in range(h - int(deep), h):
            x = np.flatnonzero(np.diff(np.pad(a[y].astype(int), 1))).reshape(-1, 2)
            if len(x): l, r = max(x, key=lambda v: v[1] - v[0]); best = max(best, (r - l, l, r))
        deep = best[0] * .1
    return int(best[1]), int(best[2])
def make(job):
    i, n, p = job; rest = trim(f'assets/figurine-{i:02}.png'); im = trim(f'assets/figurine-{i:02}-{dict(lache="attaque").get(p, p)}.png', p)
    l, r = base(rest); L, R = base(im); k = (r - l) / (R - L) * K.get((n, p), 1)
    c, C = (l + r) / 2, (L + R) / 2; W, H = rest.size
    box = [round(v, 4) for v in ((c - C * k) / W, (H - im.height * k) / H, (c + (im.width - C) * k) / W, 1)]
    a = np.asarray(im.getchannel('A')) > 128; tx = np.flatnonzero(a.any(0))[-1]; ty = np.flatnonzero(a[:, tx]).mean()  # la pointe : ce qui va le plus loin devant
    box += [round(c / W, 4), round(min(1, 1.05 / K.get((n, p), 1)), 3), round((c + (tx - C) * k) / W, 4), round((H - (im.height - ty) * k) / H, 4)]
    small = im.copy(); q = 620 / H * k; small = small.resize((round(im.width * min(1, q)), round(im.height * min(1, q))), Image.LANCZOS)
    small.save(f'docs/art/p-{n}-{p}.webp', quality=84, method=6, alpha_quality=92)
    return n, p, box, (r - l) / (R - L), rest, im, (c, C, k, W, H)

if __name__ == '__main__':
    with Pool(6) as pool: done = pool.map(make, JOBS)
    out = {}
    for n, p, box, *_ in done: out.setdefault(n, {})[p] = box
    with open('docs/js/poses.js', 'w', encoding='utf-8', newline='\n') as f:
        f.write('// Écrit par tools/poses.py : ne pas modifier à la main. Par pose, en fractions de la figurine au repos : x0, y0, x1, y1, centre du socle, resserrement du socle, pointe x, y.\nexport const POSES = {\n')
        for n, v in out.items(): f.write(f'  {n}: {json.dumps(v, separators=(",", ":"))},\n')
        f.write('};\n')
    if '--essai' in sys.argv:
        S = Image.new('RGB', (4 * 620, 5 * 420), (40, 40, 48)); d = ImageDraw.Draw(S)
        groups = [HERO[i] for i in range(8)] + ['basse', 'tenor', 'soprano']
        for g, n in enumerate(groups):
            ox, oy = g % 4 * 620, g // 4 * 420 + 400 + (0 if g < 8 else 20); x = ox + 100
            mine = [t for t in done if t[0] == n]; rest = mine[0][4]; q = 330 / rest.height
            def put(im, k, c, x): t = im.resize((round(im.width * k * q), round(im.height * k * q))); S.paste(t, (round(x - c * k * q), oy - t.height), t)
            put(rest, 1, mine[0][6][0], x)
            for m, t in enumerate(mine): put(t[5], t[6][2], t[6][1], x + 205 * (m + 1)); d.text((x + 205 * (m + 1) - 20, oy - 395), f'{n} {t[1]} socle x{t[3]:.2f}', fill=(255, 220, 0))
            d.line((ox, oy, ox + 620, oy), fill=(90, 160, 140))
        S.save('.shots/poses.png')
