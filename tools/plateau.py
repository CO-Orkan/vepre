"""Le plateau, sculpté puis gravé comme le portail : docs/art/paves.webp (neuf dalles), paves-relief.webp (leur pente, pour la lanterne), facade-1..4.webp (ce qui pend sous chaque étage)."""
import sys
import numpy as np
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
OUT = Path('docs/art'); rng = np.random.default_rng(11); F = np.float32
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
roll = lambda d, c, r: np.sqrt(np.clip(1 - ((d - c) / r) ** 2, 0, 1))
def blur(a, r, wrap=False):
    pad = int(r * 3) + 1; f = np.pad(a.astype(F), pad, mode='wrap' if wrap else 'edge'); h, w = f.shape
    k = np.exp(-2 * (np.pi * r) ** 2 * (np.fft.fftfreq(h)[:, None] ** 2 + np.fft.rfftfreq(w)[None] ** 2)); return np.fft.irfft2(np.fft.rfft2(f) * k, s=(h, w))[pad:-pad, pad:-pad].astype(F)
def rough(h, w, scales): # bosses de plusieurs tailles, entre -1 et 1 environ
    out = np.zeros((h, w), F)
    for r, k in scales: n = blur(rng.standard_normal((h, w)), r); out += k * n / n.std()
    return out
def engrave(l, x, y, size=8.5, force=.34):
    wob = np.sin(x * .016 + y * .01) * 2.6 + np.sin(y * .03) * 1.2; line = np.abs(((x * .42 + y * .9 + wob) / size) % 1 - .5) * 2; cross = np.abs(((x * .9 - y * .42 + wob) / size / 1.15) % 1 - .5) * 2
    ink = step(-.2, .2, l * 1.2 - line) * (1 - .5 * step(.32, .1, l) * step(.3, .6, cross)); return np.clip(l * .84 + (ink - .55) * l * force, 0, 1)

# ── Neuf dalles ──
DO = sys.argv[1:] or ['dalles', '1', '2', '3', '4'] # on peut n'en refaire qu'une partie
N = 448; yy, xx = np.mgrid[0:N, 0:N].astype(F); atlas = np.zeros((N * 3, N * 3), F); slope = np.zeros((N * 3, N * 3, 2), F)
CUTS = [[], [], [], [], [], [(1, 0, .46)], [(.16, 1, .6)], [(1, .1, .6), (-.05, 1, .5, 1)], []]
for i, cuts in enumerate(CUTS if 'dalles' in DO else []):
    wob = rough(N, N, [(26, 2.6), (7, 1.3), (2.5, .5)]); d = np.minimum(np.minimum(xx, N - 1 - xx), np.minimum(yy, N - 1 - yy))
    corner = np.hypot(np.maximum(0, 34 - np.minimum(xx, N - 1 - xx)), np.maximum(0, 34 - np.minimum(yy, N - 1 - yy))); d = np.minimum(d, 34 - corner) + wob - 8
    for cut in cuts: # une dalle en deux ou trois morceaux
        a, b, c, *side = cut; q = (a * (xx - N / 2) + b * (yy - N / 2)) / np.hypot(a, b) - (c - .5) * N + wob * 1.4
        joint = np.abs(q) - 5
        if side: joint = np.where(xx > .6 * N + wob * 1.4, np.maximum(joint, 0), np.maximum(joint, 0) * 0 + 99); joint = np.where(xx < .6 * N, 99, joint)
        d = np.minimum(d, joint)
    h = 26 * step(-1, 7, d) + 15 * step(3, 34, d)
    # Éclats taillés à grands coups : des facettes, puis le grain
    facet = np.full((N, N), -9e9, F)
    for _ in range(34): cx, cy = rng.uniform(0, N, 2); g = rng.normal(0, .17, 2); facet = np.maximum(facet, g[0] * (xx - cx) + g[1] * (yy - cy) - 0.0004 * ((xx - cx) ** 2 + (yy - cy) ** 2) + rng.normal(0, 4))
    h += np.clip(facet - facet.mean(), -14, 14) * .9 * step(0, 20, d) + rough(N, N, [(15, .8), (4, .5), (1.4, .28)]) * step(0, 8, d)
    if i in (2, 4, 6, 8): # une fissure qui part d'un bord
        x, y = (rng.uniform(.25, .75) * N, 0.) if i != 4 else (0., rng.uniform(.3, .7) * N); a = np.pi / 2 if i != 4 else 0; im = Image.new('L', (N, N)); dr = ImageDraw.Draw(im); n = 26 if i != 8 else 44
        for s in range(n):
            a += rng.normal(0, .42); a += ((np.pi / 2 if i != 4 else 0) - a) * .25; X, Y = x + np.cos(a) * 11, y + np.sin(a) * 11; dr.line((x, y, X, Y), 255, max(1, int(6 - 5 * s / n))); x, y = X, Y
            if rng.random() < .13: dr.line((x, y, x + rng.normal(0, 34), y + rng.uniform(5, 34)), 210, 2)
        h -= 12 * blur(np.asarray(im, F) / 255, 1.1)
    for _ in range(rng.integers(3, 9)): cx, cy, r = rng.uniform(40, N - 40), rng.uniform(40, N - 40), rng.uniform(3, 9); h -= 5 * np.clip(1 - np.hypot(xx - cx, (yy - cy) * 1.2) / r, 0, 1) ** .6
    gy, gx = np.gradient(blur(h, 1)); n = np.sqrt(gx * gx + gy * gy + 1); cav = np.clip(1 + (h - blur(h, 12)) * .05, .15, 1.5); top = step(14, 30, h)
    l = np.clip((.46 + .2 * (1 / n)) * cav * (.06 + .94 * top) + np.clip((gx * .5 + gy * .5) / n, -.3, .5) * .95 * top, 0, 1); l *= 1 + rough(N, N, [(60, .05)])
    Y, X = i // 3 * N, i % 3 * N; atlas[Y:Y + N, X:X + N] = engrave(l, xx, yy, 8 + i % 3, .3); slope[Y:Y + N, X:X + N] = np.stack([-gx / n, -gy / n], -1)
if 'dalles' in DO: Image.fromarray((atlas * 255).clip(0, 255).astype('uint8')).save(OUT / 'paves.webp', quality=72, method=6)
if 'dalles' in DO: Image.fromarray(np.concatenate([(slope * .5 + .5) * 255, np.full((N * 3, N * 3, 1), 128)], -1).clip(0, 255).astype('uint8')).resize((N * 3 // 2,) * 2, Image.LANCZOS).save(OUT / 'paves-relief.webp', quality=82, method=6)

# ── Ce qui pend sous les étages : quatre cases de large, 3,2 de haut, l'envers en bas ──
U, W, H = 300, 1200, 960; yy, xx = np.mgrid[0:H, 0:W].astype(F); brick = np.asarray(Image.open(OUT / 'maconnerie.webp').convert('L').resize((520, 520)), F) / 255; brick = np.tile(brick, (2, 3))[:H, :W]
def plot(h, a, m, v): return np.where(m, v, h), a | m
def roof(t): return np.cos(t / 15 * np.pi) ** 2
def facade(style):
    h = np.zeros((H, W), F); a = np.zeros((H, W), bool); dark = np.zeros((H, W), F); fire = np.zeros((H, W), F)
    for c in range(4):
        x0 = c * U; cx = x0 + U / 2; X = xx - cx; ax = np.abs(X); gritty = (blur(brick, 1.2) - .5) * 9 + rough(H, W, [(2, .5)])
        if style in (1, 2):
            slim = style == 2; half = [138, 126, 140, 132][c] if not slim else [74, 120, 70, 124][c]; low = [330, 470, 250, 400][c] + (110 if slim else 0); tip = low + ([190, 250, 170, 230][c] if not slim else [310, 260, 330, 270][c])
            wall = (ax < half) & (yy < low); h, a = plot(h, a, wall, 30 + gritty + 12 * step(0, 14, half - ax)); k = (tip - yy) / (tip - low); cone = (yy >= low) & (ax < (half + (16 if not slim else 6)) * k)
            h, a = plot(h, a, cone, 40 + 14 * np.clip(1 - ax / (half * k + 1), 0, 1) + 8 * (1 - ((yy - low) / 26) % 1) + 3 * np.sign(np.sin((X + (np.floor((yy - low) / 26) % 2) * 15) / 30 * 2 * np.pi)) * .5)
            m = (ax < 5) & (yy > tip - 14) & (yy < tip + 34); h, a = plot(h, a, m, 52 + 6 * roll(ax, 0, 6)); q = np.hypot(X, yy - tip - 36); h, a = plot(h, a, q < 10, 52 + 10 * np.sqrt(np.clip(1 - (q / 10) ** 2, 0, 1)))
            for y in (low - 16, low - 150, low - 300): m = (ax < half + 9) & (np.abs(yy - y) < 11) & (y > 60); h, a = plot(h, a, m, 46 + 10 * roll(yy - y, 0, 12))
            cols = (-1, 0, 1) if half > 100 else (0,); gap = 84
            for r in range(5):
                wy = low - 84 - r * 150
                if wy < 110: break
                for j in cols:
                    X2 = xx - cx - j * gap; w2, hh = (23, 40) if not slim else (19, 50); d = np.where(yy > wy + hh - 20, w2 - np.hypot(X2, (yy - wy - hh + 20) * (.8 if not slim else .55)), np.minimum(w2 - np.abs(X2), yy - wy + hh)) # l'arc est en bas
                    h = np.where((d > -9) & (d <= 0), 42 + 6 * roll(d, -4, 6), h); m = d > 0; lit = rng.random() < .0
                    h = np.where(m, 2., h); dark = np.maximum(dark, step(0, 3, d)); bar = m & ((np.abs(X2) < 2.4) | (np.abs((yy - wy) % 26 - 13) < 2)); h = np.where(bar, 24, h); dark = np.where(bar, .25, dark)
                    sill = (np.abs(X2) < w2 + 13) & (np.abs(yy - wy + hh + 8) < 7); h = np.where(sill, 50, h)
            if not slim and c in (0, 2): # une cheminée, le foyer en haut
                m = (np.abs(X - 78) < 20) & (yy > low) & (yy < low + 128); h, a = plot(h, a, m, 44 + gritty); m = (np.abs(X - 78) < 27) & (np.abs(yy - low - 128) < 9); h, a = plot(h, a, m, 56)
        if style == 3:
            big = c % 2 == 0; R = 104 if big else 56; low = [430, 560, 520, 400][c]; k = R * (1 + .1 * (1 - yy / low)); m = (ax < k) & (yy < low); cyl = np.sqrt(np.clip(1 - (X / k) ** 2, 0, 1)); h, a = plot(h, a, m, 95 * cyl * R / 104 + gritty * .7)
            for y in range(70, low - 40, 104): m = (ax < k + 5) & (np.abs(yy - y) < 9); h, a = plot(h, a, m, 95 * cyl * R / 104 + 10 * roll(yy - y, 0, 10) + 6 * (np.abs((X / k * 6) % 1 - .5) < .17))
            m = (np.abs(yy - low) < 24) & (ax < k * 1.18); h, a = plot(h, a, m, 100 * np.sqrt(np.clip(1 - (X / k / 1.18) ** 2, 0, 1)) * R / 104 + 12 * roll(yy - low, 0, 25)); m = (ax < k * .96) & (yy > low + 10) & (yy < low + 24 + 10 * np.sqrt(np.clip(1 - (X / k) ** 2, 0, 1))); fire = np.maximum(fire, m * 1.); a |= m
            for s in (-1, 1): # chaînes
                sx = cx + s * 128; n = [9, 15, 7, 12][(c + (s > 0)) % 4]
                for j in range(n):
                    X2 = np.abs(xx - sx); y = 24 + j * 30; d = np.hypot(X2 / (.55 if j % 2 else .28), np.maximum(0, np.abs(yy - y) - 8)); m = np.abs(d - 13) < 5; h, a = plot(h, a, m, 40 + 9 * roll(d, 13, 6))
                if (c + (s > 0)) % 2: y = 24 + n * 30 + 14; m = (np.abs(xx - sx) < 44 - np.abs(yy - y) * .6) & (np.abs(yy - y) < 24); h, a = plot(h, a, m, 46 + 8 * step(0, 8, 24 - np.abs(yy - y)))
        if style == 4:
            for j in range(5):
                x1 = x0 + 30 + j * 60 + rng.normal(0, 9); L = rng.uniform(330, 860); w0 = rng.uniform(20, 42); ph = rng.uniform(0, 6); t = yy / L; mid = x1 + 26 * np.sin(yy / 90 + ph) * t + rng.normal(0, 30) * t * t; ww = w0 * np.clip(1 - t, 0, 1) ** .7 * (1 + .1 * np.sin(yy / 21 + ph)); m = (np.abs(xx - mid) < ww) & (yy < L)
                h, a = plot(h, a, m, np.maximum(h, 46 * np.sqrt(np.clip(1 - ((xx - mid) / (ww + .1)) ** 2, 0, 1)) + 10 * rng.random() + 3 * np.sin((xx - mid) / 4.5 + np.sin(yy / 40) * 2)))
    # La corniche, commune à tous : le bord du plateau, puis une rangée de modillons
    gritty = (blur(brick, 1) - .5) * 9; m = yy < 62; h, a = plot(h, a, m, 74 + gritty + 12 * roll(yy, 50, 11) - 24 * (np.abs(xx % 150 - 1 + 4 * np.sin(yy / 9)) < 2.5) * (yy < 40)); m = (yy >= 62) & (yy < 100) & (np.abs(xx % 60 - 30) < 17); h, a = plot(h, a, m, 62 - (yy - 62) * .6)
    gy, gx = np.gradient(blur(h, .9)); n = np.sqrt(gx * gx + gy * gy + 1.4); l = np.clip((gx * .45 + gy * .72 + .85) / n / 1.15, 0, 1.2) * np.clip(1 + (h - blur(h, 15)) * .03, .2, 1.4); l = (.1 + .8 * l) * (1 - .94 * dark); l = engrave(np.clip(l, 0, 1) * (1 - .55 * yy / H), xx, yy, 7.5, .42)
    rgb = np.stack([l * 255] * 3, -1); rgb = np.where(fire[..., None] > 0, np.array([255, 139, 61]), rgb); alpha = blur(a.astype(F), .8) * 255
    Image.fromarray(np.concatenate([rgb, alpha[..., None]], -1).clip(0, 255).astype('uint8')).save(OUT / f'facade-{style}.webp', quality=72, method=6)
for s in (1, 2, 3, 4):
    if str(s) in DO: facade(s)

