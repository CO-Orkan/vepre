"""Images provisoires, composées à partir des figurines déjà dessinées, en attendant la figurine 29 et les planches 19 et 20.
Usage : python tools/compose.py  (ne remplace jamais une image venue d'une vraie planche : voir FAIT)"""
import math, random
from pathlib import Path
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter
ART, BONE, INK, FIRE, BLACK, ROSE = Path('docs/art'), (241, 231, 208), (88, 176, 156), (255, 139, 61), (11, 10, 13), (201, 143, 147)
FAIT = set()  # noms déjà remplacés par une vraie image
if Path('assets/planche-19.png').exists(): FAIT |= {'x-lit', 'x-trou', 'x-couvrefeu', 's-rappel'}
if Path('assets/planche-20.png').exists(): FAIT |= {'garde', 'chute', 'paie', 'jardin', 'bete', 'rupture'}
if any(Path('assets').glob('figur*-29.png')): FAIT |= {'f-couvrefeu'}
S = 2  # on dessine en double, puis on réduit : les traits restent fins
def plate(n): return Image.new('RGB', (n * S, n * S), BLACK)
def fig(name, h, tint=None, k=1.0, flip=False):
    im = Image.open(ART / f'f-{name}.webp').convert('RGBA'); im = im.resize((round(im.width * h * S / im.height), h * S), Image.LANCZOS)
    if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    if tint:
        l = np.asarray(im.convert('L')).astype(float)[..., None] / 255 * k; a = np.asarray(im)[..., 3:]
        im = Image.fromarray(np.concatenate([np.clip(l * np.array(tint), 0, 255), a], 2).astype('uint8'), 'RGBA')
    elif k != 1: im = Image.merge('RGBA', (*ImageEnhance.Brightness(im.convert('RGB')).enhance(k).split(), im.getchannel('A')))
    return im
def put(im, f, x, y):  # x : milieu, y : pieds
    im.paste(f, (round(x * S - f.width / 2), round(y * S - f.height)), f)
def rays(im, x, y, r0, r1, n, color, seed=1, a0=0, a1=math.tau, width=.5):
    rnd, d = random.Random(seed), ImageDraw.Draw(im)
    for i in range(n):
        a = a0 + (a1 - a0) * (i + .5) / n + rnd.uniform(-.02, .02); w = (a1 - a0) / n * width * rnd.uniform(.3, .8); q = r1 * rnd.uniform(.5, 1); k = rnd.uniform(.5, 1)
        d.polygon([(S * (x + math.cos(a - w) * r0), S * (y + math.sin(a - w) * r0)), (S * (x + math.cos(a) * q), S * (y + math.sin(a) * q)), (S * (x + math.cos(a + w) * r0), S * (y + math.sin(a + w) * r0))], fill=tuple(int(c * k) for c in color))
def sun(im, x, y, r, holes=0, seed=3):
    d, rnd = ImageDraw.Draw(im), random.Random(seed); X, Y, R = x * S, y * S, r * S
    d.ellipse([X - R, Y - R, X + R, Y + R], fill=(255, 196, 128)); yy = -R
    while yy < R:
        k = (yy + R) / (2 * R); half = math.sqrt(max(0, R * R - yy * yy)); d.line([(X - half, Y + yy), (X + half, Y + yy)], fill=(int(235 - 90 * k), int(125 - 70 * k), int(55 - 35 * k)), width=max(1, round((.6 + 2.2 * k) * S / 2))); yy += 4.4 * S / 2
    for _ in range(holes):
        a, q = rnd.uniform(0, math.tau), math.sqrt(rnd.random()) * .88 * R; z = rnd.uniform(.03, .06) * R; d.ellipse([X + math.cos(a) * q - z, Y + math.sin(a) * q - z * 1.2, X + math.cos(a) * q + z, Y + math.sin(a) * q + z * 1.2], fill=(20, 10, 8), outline=(255, 226, 176))
    d.ellipse([X - R, Y - R, X + R, Y + R], outline=(255, 243, 216), width=S + 1)
def hatch(im, box, color, gap=6, slope=.35, seed=2, k=.5):
    d, rnd = ImageDraw.Draw(im), random.Random(seed); x0, y0, x1, y1 = [v * S for v in box]
    for y in range(int(y0 - (x1 - x0) * slope), int(y1), gap * S // 2): d.line([(x0, y), (x1, y + (x1 - x0) * slope)], fill=tuple(int(c * k * rnd.uniform(.3, 1)) for c in color), width=1 + (rnd.random() > .6))
def ground(im, n, y, color=BONE, seed=4, k=.55):
    d, rnd = ImageDraw.Draw(im), random.Random(seed); pts = [(i * n * S / 30, (y + rnd.uniform(-5, 5)) * S) for i in range(31)]
    d.polygon(pts + [(n * S, n * S), (0, n * S)], fill=(13, 11, 14)); d.line(pts, fill=color, width=S + 1)
    for _ in range(260):
        x, yy = rnd.uniform(0, n), rnd.uniform(y + 6, n); L = rnd.uniform(6, 26); q = k * rnd.uniform(.15, .8) * (1 - .5 * (yy - y) / max(1, n - y)); d.line([(x * S, yy * S), ((x + L) * S, (yy + L * .16) * S)], fill=tuple(int(c * q) for c in color), width=S)
def spikes(im, n, seed=7, color=INK, k=.5):
    d, rnd = ImageDraw.Draw(im), random.Random(seed); x = -10
    while x < n + 10:
        w, h = rnd.uniform(12, 34), rnd.uniform(26, 92); d.polygon([(x * S, -4), ((x + w) * S, -4), ((x + w * .5) * S, h * S)], fill=(14, 16, 17), outline=tuple(int(c * k) for c in color))
        for i in range(3): d.line([((x + w * (.25 + i * .2)) * S, 0), ((x + w * (.38 + i * .08)) * S, h * .7 * S)], fill=tuple(int(c * k * .7) for c in color), width=1)
        x += w * rnd.uniform(.8, 1.5)
def glow(im, x, y, r, color, k=.6):
    yy, xx = np.mgrid[0:im.height, 0:im.width]; d = np.hypot(xx - x * S, yy - y * S) / (r * S); a = np.clip(1 - d, 0, 1)[..., None] ** 2 * k
    return Image.fromarray(np.clip(np.asarray(im) + a * np.array(color), 0, 255).astype('uint8'))
def save(im, name, n):
    if name in FAIT: return
    im = im.resize((n, n), Image.LANCZOS); g = np.asarray(im).astype(float); rng = np.random.default_rng(1); g += rng.normal(0, 4, g.shape[:2])[..., None]
    Image.fromarray(np.clip(g, 0, 255).astype('uint8')).save(ART / f'{name}.webp', quality=86, method=6); print(name)

N = 340
# Dernier de la garde : Aldric, et ceux qui ne sont plus derrière lui.
im = plate(N); hatch(im, (0, 0, N, N), INK, 7, .2, 1, .3); rays(im, N / 2, 150, 60, 260, 70, INK, 2, width=.3)
for i, (x, h) in enumerate([(52, 190), (288, 190), (104, 216), (236, 216)]): put(im, fig('aldric', h, INK, .62 + .1 * (i > 1), i % 2 == 1), x, 290)
ground(im, N, 282); put(im, fig('aldric', 292), N / 2, 326); save(im, 'garde', N)
# La chute du soleil : il tombe sur le mage.
im = plate(N); rays(im, 196, 96, 84, 430, 110, FIRE, 5, width=.55); rays(im, 196, 96, 84, 300, 60, BONE, 6, width=.25); im = glow(im, 196, 96, 250, FIRE, .45); sun(im, 196, 96, 92, 16)
d = ImageDraw.Draw(im)
for i in range(16): x = 120 + i * 11; d.line([(x * S, 0), ((x + 9) * S, (20 + (i * 7 % 5) * 9) * S)], fill=(255, 226, 176), width=S)
ground(im, N, 290, FIRE); put(im, fig('ezekiel', 176), 92, 312); save(im, 'chute', N)
# Jour de paie : Brom, et l'or qui vole.
im = plate(N); rays(im, N / 2, 176, 30, 330, 80, BONE, 8, width=.5); ground(im, N, 292); put(im, fig('brom', 290), N / 2, 326); d, rnd = ImageDraw.Draw(im), random.Random(12)
for _ in range(46):
    a, q = rnd.uniform(0, math.tau), rnd.uniform(95, 190); x, y, r, t = N / 2 + math.cos(a) * q, 170 + math.sin(a) * q * .9, rnd.uniform(6, 13), rnd.uniform(.3, 1)
    d.ellipse([(x - r) * S, (y - r * t) * S, (x + r) * S, (y + r * t) * S], fill=(70, 64, 54), outline=BONE, width=S + 1); d.ellipse([(x - r * .55) * S, (y - r * t * .55) * S, (x + r * .55) * S, (y + r * t * .55) * S], outline=(190, 180, 158), width=S)
save(im, 'paie', N)
# Le jardin revient : des tiges montent autour de Morrigan.
im = plate(N); rays(im, N / 2, 190, 40, 240, 60, INK, 9, width=.35); ground(im, N, 288, INK); d = ImageDraw.Draw(im)
def stem(x, y, a, L, w, rnd, up):
    for i in range(int(L)):
        nx, ny = x + math.cos(a) * 5, y + math.sin(a) * 5; d.line([(x * S, y * S), (nx * S, ny * S)], fill=BONE if up else (120, 190, 168), width=max(1, round(w * S * (1 - i / L) + 1))); x, y = nx, ny; a += rnd.uniform(-.24, .24) + (-.03 if x > N / 2 else .03) * up
        if i % 3 == 1:
            b, z = a + rnd.choice([-1, 1]) * 1.05, rnd.uniform(7, 14); tip = (x + math.cos(b) * z, y + math.sin(b) * z); m = (x + math.cos(b) * z * .5, y + math.sin(b) * z * .5); px, py = -math.sin(b) * z * .28, math.cos(b) * z * .28
            d.polygon([(x * S, y * S), ((m[0] + px) * S, (m[1] + py) * S), (tip[0] * S, tip[1] * S), ((m[0] - px) * S, (m[1] - py) * S)], fill=(42, 92, 80), outline=(165, 239, 219))
    for k in range(5): q = a + k * math.tau / 5; d.ellipse([(x + math.cos(q) * 6 - 4) * S, (y + math.sin(q) * 6 - 4) * S, (x + math.cos(q) * 6 + 4) * S, (y + math.sin(q) * 6 + 4) * S], fill=BONE, outline=BLACK)
rnd = random.Random(21)
for x in (14, 44, 74, 266, 296, 326): stem(x, 300, -math.pi / 2, rnd.uniform(28, 46), 4, rnd, 1)
put(im, fig('morrigan', 268), N / 2, 322)
for x in (104, 236, 130, 214): stem(x, 334, -math.pi / 2 + rnd.uniform(-.4, .4), rnd.uniform(8, 14), 3, rnd, 0)
save(im, 'jardin', N)
# La bête de dix ans : deux yeux derrière Silas.
im = plate(N); big = Image.open(ART / 's-mue.webp').convert('RGB').crop((40, 0, 352, 128)); a = np.asarray(big).astype(float); hot = ((a[..., 0] - a[..., 2]) > 60)[..., None]; big = Image.fromarray((a * ~hot + a.max(2, keepdims=True) * np.array(BONE) / 255 * hot).astype('uint8')).resize((N * S, 150 * S), Image.LANCZOS); im.paste(ImageEnhance.Brightness(big).enhance(1.35), (0, 18 * S)); d = ImageDraw.Draw(im)
for i in range(15):  # la gueule
    x = 92 + i * 11; y = 118 - 15 * math.sin(i / 14 * math.pi); h = 16 + (i * 7 % 4) * 8; d.polygon([(x * S, y * S), ((x + 10) * S, y * S), ((x + 5 + (i - 7) * .5) * S, (y + h) * S)], fill=(206, 196, 174), outline=BLACK)
ground(im, N, 296); put(im, fig('silas', 186), N / 2, 320); save(im, 'bete', N)
# Rompre le marché : Vesper, et le contrat déchiré.
im = plate(N); hatch(im, (0, 0, N, N), (224, 64, 90), 8, -.3, 5, .28); rays(im, N / 2, 130, 30, 300, 54, BONE, 14, width=.35); ground(im, N, 296); put(im, fig('vesper', 290), N / 2, 328); a = np.asarray(im).copy(); rnd = random.Random(4); H = N * S; cut = []; x = H * .66
for y in range(H): x += rnd.uniform(-2.4, 2.4) - .32 * 1; cut.append(int(x))
out = np.full_like(a, 9); gap = 9 * S
for y in range(H): c = max(20, min(H - 20, cut[y])); out[y, :c - gap // 2] = a[y, gap // 2:c]; out[y, c + gap // 2:] = a[y, c:H - gap // 2]; out[y, c - gap // 2 - 3:c - gap // 2] = BONE; out[y, c + gap // 2:c + gap // 2 + 3] = BONE
save(Image.fromarray(out), 'rupture', N)

N = 392
# Le lit du soleil, le trou, le Couvre-feu, le Rappel.
im = plate(N); spikes(im, N, 3, ROSE); rays(im, N / 2, 316, 120, 380, 100, FIRE, 6, math.pi, math.tau, .5); im = glow(im, N / 2, 316, 300, FIRE, .4); sun(im, N / 2, 316, 118, 46)
ground(im, N, 318, FIRE, 9)
for x, c, h, f in ((48, 'silas', 104, 0), (102, 'aldric', 96, 0), (292, 'morrigan', 96, 1), (346, 'ezekiel', 104, 1)): put(im, fig(c, h, ROSE, .75, bool(f)), x, 334)
save(im, 'x-lit', N)
im = plate(N); hatch(im, (0, 0, N, N), (108, 147, 189), 8, .25, 3, .35); d = ImageDraw.Draw(im)
for i in range(9): r = 176 - i * 16; c = tuple(int(v * (.25 + i * .085)) for v in ((108, 147, 189) if i < 5 else FIRE)); d.ellipse([(196 - r) * S, (236 - r * .62 + i * 7) * S, (196 + r) * S, (236 + r * .62 + i * 7) * S], fill=(12 + i * 3, 10 + i, 12), outline=c, width=S + 1)
im = glow(im, 196, 296, 90, FIRE, .9); d = ImageDraw.Draw(im); d.ellipse([178 * S, 287 * S, 214 * S, 303 * S], fill=(255, 196, 128))
for y in range(0, 292): x = 196 + math.sin(y * .05) * (5 - y * .012); w = 6.5 - y * .014; d.line([((x - w) * S, y * S), ((x + w) * S, (y + 3) * S)], fill=BONE if y % 5 < 3 else (70, 62, 50), width=S)
save(im, 'x-trou', N)
face = Image.open('.shots/couvrefeu.png').convert('RGBA'); box = face.getbbox(); face = face.crop(box)
f = face.resize((round(620 * face.width / face.height), 620), Image.LANCZOS); 'f-couvrefeu' in FAIT or f.save(ART / 'f-couvrefeu.webp', quality=88, method=6)
im = plate(N); spikes(im, N, 11, ROSE); rays(im, N / 2, 250, 70, 380, 110, FIRE, 16, width=.45); im = glow(im, N / 2, 260, 260, FIRE, .4); ground(im, N, 344, FIRE); k = face.resize((round(330 * S * face.width / face.height), 330 * S), Image.LANCZOS); im.paste(k, (N * S // 2 - k.width // 2, 32 * S), k); save(im, 'x-couvrefeu', N)
im = plate(N); hatch(im, (0, 0, N, N), ROSE, 8, .2, 6, .3); bell = Image.open(ART / 'vepres.webp').convert('RGB').crop((40, 0, 300, 176)).resize((N * S, round(N * S * 176 / 260)), Image.LANCZOS); im.paste(bell, (0, 0))
ground(im, N, 318, ROSE, 5)
for x, c, h in ((70, 'silas', 138), (152, 'ezekiel', 146), (238, 'aldric', 142), (322, 'morrigan', 138)): put(im, fig(c, h, ROSE, .85), x, 352)
save(im, 's-rappel', N)
