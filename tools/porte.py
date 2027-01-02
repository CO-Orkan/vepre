"""Le portail de l'entrée, sculpté en relief puis gravé : docs/art/porte.webp (les deux battants), portail.webp (l'encadrement), porte-feu.webp (la lumière qui passe).
Un relief en nuances de gris est éclairé comme de la pierre, puis haché comme le reste du jeu. Lancer après tools/art.py."""
import numpy as np
from pathlib import Path
from PIL import Image
OUT = Path('docs/art'); S = 1.5  # finesse du relief ; l'image finale est réduite d'autant
W, H, CX, HALF, R, SPRING, FLOOR = 1040, 1440, 520, 520, 640, 628, 1436
rng = np.random.default_rng(7)

def blur(a, r): # flou gaussien, colonne puis ligne
    r *= S; n = int(r * 3) + 1; k = np.exp(-np.arange(-n, n + 1) ** 2 / (2 * r * r)); k /= k.sum(); out = a.astype(np.float32)
    for ax in (0, 1):
        m = out.shape[ax] + 2 * n; f = np.fft.rfft(np.pad(out, [(n, n) if i == ax else (0, 0) for i in (0, 1)], mode='edge'), m + 2 * n, axis=ax); kk = np.fft.rfft(k, m + 2 * n)
        out = np.take(np.fft.irfft(f * (kk[:, None] if ax == 0 else kk[None]), m + 2 * n, axis=ax), np.arange(2 * n, 2 * n + a.shape[ax]), axis=ax).astype(np.float32)
    return out
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
roll = lambda d, c, r: np.sqrt(np.clip(1 - ((d - c) / r) ** 2, 0, 1)) # un boudin
def inside(x, y): # distance au bord de l'arc brisé, positive dedans
    arc = R - np.hypot(np.abs(x - CX) + (R - HALF), y - SPRING)
    return np.where(y < SPRING, arc, HALF - np.abs(x - CX))
def stone(name, w, h, size, ox=0, oy=0):
    t = Image.open(OUT / f'{name}.webp').convert('L').resize((int(size * S),) * 2, Image.LANCZOS); a = np.asarray(t, dtype=np.float32) / 255
    return a[(np.arange(int(h * S)) + int(oy * S)) % a.shape[0]][:, (np.arange(int(w * S)) + int(ox * S)) % a.shape[1]]
def light(h, k=1.0): # le jour tombe d'en haut, un peu de gauche ; les creux s'assombrissent
    gy, gx = np.gradient(h * S); n = np.sqrt(gx * gx + gy * gy + 1.6); lit = np.clip((gx * .42 + gy * .8 + 1.0) / n / 1.25, 0, 1.3)
    return np.clip(lit * .78 * k + .1, 0, 1.2) * np.clip(1 + (h - blur(h, 16)) * .034, .25, 1.35)
def engrave(l, x, y): # hachures : plus c'est sombre, plus la taille est large
    wob = np.sin(x * .021 + y * .013) * 2.2; p = ((x * .5 + y * .87 + wob) / 6.5) % 1; line = np.abs(p - .5) * 2
    q = ((x * .87 - y * .5 + wob) / 7.5) % 1; cross = np.abs(q - .5) * 2
    ink = step(-.16, .16, l * 1.25 - line) * (1 - .55 * step(.34, .12, l) * step(.3, .6, cross)); return np.clip(l * .8 + (ink - .55) * l * .36, 0, 1)
def save(l, alpha, name, w, h, tone=(1, .955, .87)):
    rgb = np.stack([np.clip(8 + l * 232 * c, 0, 255) for c in tone] + [alpha * 255], -1).astype('uint8'); Image.fromarray(rgb).resize((w, h), Image.LANCZOS).save(OUT / f'{name}.webp', quality=74, method=6); print(name, (OUT / f'{name}.webp').stat().st_size // 1024, 'Ko')

# ── Les battants ──
yy, xx = np.mgrid[0:int(H * S), 0:int(W * S)].astype(np.float32) / S; d = inside(xx, yy); seam = np.abs(xx - CX); edge = np.minimum(np.minimum(d, seam), FLOOR - yy)
h = np.zeros_like(xx); h += 15 * roll(edge, 20, 13) + 7 * roll(edge, 42, 6) - 6 * roll(edge, 52, 4) - 30 * step(6, 0, edge)
SX, SY, SR = CX, 452, 182; rr = np.hypot(xx - SX, yy - SY); an = np.arctan2(yy - SY, xx - SX); field = (edge > 56) & (yy < 792)
N = 22; w1 = ((an / (2 * np.pi) * N) % 1 - .5) * 2; w2 = (((an + .055 * np.sin((rr - SR) / 21)) / (2 * np.pi) * N + .5) % 1 - .5) * 2
far = np.clip((rr - SR) / 400, 0, 1); straight = np.clip(1 - np.abs(w1) / (.52 * (1 - far * .55)), 0, 1); wave = np.clip(1 - np.abs(w2) / (.74 * (1 - np.clip((rr - SR) / 225, 0, 1)) + 1e-3), 0, 1)
rays = np.maximum(straight * 15, wave * 19) * step(SR + 4, SR + 26, rr); h += np.where(field, rays - 5, 0)
dome = np.sqrt(np.clip(1 - (rr / SR) ** 2, 0, 1)); sun = rr < SR; h = np.where(sun, 16 + 40 * dome + 1.5 * np.sin(yy * .62 + 2 * np.sin(xx * .03)), h) ; h += 15 * roll(rr, SR + 9, 11)
pits = [(-96, -62, 21), (-52, 38, 29), (-118, 46, 14), (-60, -112, 14), (-30, -48, 12), (-84, 104, 17), (-142, -8, 11), (-26, 122, 13), (58, -84, 27), (112, -30, 17), (74, 20, 13), (118, 52, 23), (52, 96, 19), (30, -140, 12), (104, -98, 11), (32, 42, 10), (146, 8, 9)]
fire = np.zeros_like(xx)
for px, py, r in pits:
    q = np.hypot((xx - SX - px) * 1.06, yy - SY - py); h += 7 * roll(q, r + 3, 6) - 60 * step(r + 1, r - 5, q); fire = np.maximum(fire, step(r, r - 4, q))
BAND = (798, 866); bd = np.minimum(yy - BAND[0], BAND[1] - yy); inb = (edge > 54) & (bd > 0); h = np.where(inb, 8 * step(0, 7, bd) + 5 * roll(bd, 7, 5), h)
# L'inscription, coupée en deux par la fente
ink = np.zeros_like(xx); t = np.asarray(Image.open('tools/porte-texte.png').convert('L').resize((xx.shape[1], int(68 * S))), dtype=np.float32) / 255
ink[int(BAND[0] * S):int(BAND[0] * S) + t.shape[0]] = t; h -= 9 * blur(ink, .8)
# Les huit niches
HERO = ['aldric', 'nyra', 'ezekiel', 'seraphine', 'brom', 'morrigan', 'silas', 'vesper']; niches = []
for i, cls in enumerate(HERO):
    col, row = i % 4, i // 4; x0 = (58 if col < 2 else 574) + (col % 2) * 208; niches.append((cls, x0 + 100, 878 + row * 252, 92, 238))
figs = np.zeros_like(xx); body = np.zeros_like(xx)
hollow = np.zeros_like(xx)
for cls, nx, ny, hw, nh in niches:
    top = ny + hw; nd = np.where(yy < top, hw - np.hypot(xx - nx, yy - top), np.minimum(hw - np.abs(xx - nx), ny + nh - yy))
    h += 10 * roll(nd, 2, 8) - 24 * step(8, 16, nd) + 3 * (nd > 16) * np.cos(np.arctan2(yy - top, xx - nx) * 16) * step(0, 60, top - yy) + 9 * roll(nd, -10, 3)
    hollow = np.maximum(hollow, step(8, 18, nd))
    im = Image.open(OUT / f'f-{cls}.webp').convert('RGBA'); k = min((nh - 18) / im.height, 2.18 * hw / im.width) * S; im = im.resize((int(im.width * k), int(im.height * k)), Image.LANCZOS); a = np.asarray(im, dtype=np.float32) / 255
    X, Y = int(nx * S - im.width / 2), int((ny + nh - 4) * S - im.height); win = (slice(Y, Y + im.height), slice(X, X + im.width)); g = a[..., :3].min(-1) * .55 + a[..., :3].mean(-1) * .45
    figs[win] = np.maximum(figs[win], g * a[..., 3]); body[win] = np.maximum(body[win], a[..., 3])
h0 = h.copy(); h += 22 * blur(body, 3)
# Les anneaux de fer, pendus à leur mufle
iron = np.zeros_like(xx)
for sx in (-1, 1):
    bx = CX + sx * 84; q = np.hypot(xx - bx, yy - 832); ring = np.hypot(xx - bx, (yy - 884) * .96); t = roll(ring, 45, 8.5); b = np.sqrt(np.clip(1 - (q / 27) ** 2, 0, 1))
    petals = 1 + .1 * np.cos(np.arctan2(yy - 832, xx - bx) * 8); b = np.sqrt(np.clip(1 - (q / 29 / petals) ** 2, 0, 1)); m = np.maximum(t > 0, b > 0); iron = np.maximum(iron, m); h = np.where(t > 0, 44 + 15 * t, h); h = np.where(b > 0, 46 + 22 * b, h)
for y in list(range(660, 1420, 62)): # clous du pourtour
    for x in (20, W - 20, CX - 20, CX + 20): q = np.hypot(xx - x, yy - y); h += 9 * np.sqrt(np.clip(1 - (q / 8) ** 2, 0, 1))
grain = blur(rng.random(xx.shape).astype(np.float32), 1.4); grain = (grain - grain.mean()) / grain.std() * .12 + .5; h += (grain - .5) * 2
l = light(h); l = 1.16 * l ** 1.45; l *= 1 - .6 * ink; l = np.where(rr < SR + 18, np.clip(l * 1.5, 0, .95), l); shade = blur(np.maximum(body, iron), 7); under = np.roll(shade, (int(9 * S), int(5 * S)), (0, 1)); l *= 1 - .5 * under * (1 - np.maximum(body, iron))
gy = np.clip((figs - .5) * 1.35 + .5, 0, 1); l = np.where(body > .5, np.clip(gy * 1.12, 0, .96) * (.35 + .65 * step(0, 70 * S, blur(body, 5) * 70 * S + 20)), l); l = np.where(iron > 0, light(h) ** 1.5 * .95, l)
l *= 1 - .5 * hollow * (1 - np.maximum(body, iron)); l *= 1 - .16 * step(900, 1440, yy); l *= .62 + .38 * step(0, 46, d); l = np.where(fire > .3, .02, l)
l = np.where(iron > 0, l, engrave(l, xx, yy)); alpha = step(0, 1.5, d) * (yy < FLOOR)
save(l, alpha, 'porte', W, H)
# La lumière : les trous du soleil, la fente, le bas des battants
warm = np.maximum(fire, step(3.2, 1, seam) * (yy > 8)); core = np.clip(warm * 1.1, 0, 1); glow = np.clip(blur(warm, 5) * 1.0 + blur(warm, 20) * 1.9, 0, 1)
a = np.clip(np.maximum(core, glow), 0, 1) * step(-2, 4, d); c = np.stack([np.full_like(a, 255), 139 + 105 * core, 61 + 140 * core, a * 255], -1).clip(0, 255).astype('uint8')
Image.fromarray(c).resize((W // 2, H // 2), Image.LANCZOS).save(OUT / 'porte-feu.webp', quality=70, method=6)

# ── L'encadrement : 1560 × 1720, le battant posé à 260, 200 ──
FW, FH, OX, OY = 1560, 1720, 260, 200; yy, xx = np.mgrid[0:int(FH * S), 0:int(FW * S)].astype(np.float32) / S; X, Y = xx - OX, yy - OY; o = -inside(X, Y); up = Y < SPRING
h = 16 * roll(o, 20, 17) - 10 * roll(o, 42, 7) + 11 * roll(o, 60, 11) - 9 * roll(o, 76, 6)
ang = np.arctan2(SPRING - Y, np.abs(X - CX) + (R - HALF)); cut = np.where(up, ang * (R + 120) / 92, (Y - SPRING) / 98); j = np.abs((cut + .5) % 1 - .5) * 94; rough = stone('maconnerie', FW, FH, 760, 120, 40)
block = (o > 84) & (o < 196); cell = np.floor(cut + .5); jut = np.sin(cell * 12.9 + (X > CX) * 4.1) * 2.5; h = np.where(block, (17 + jut) * step(0, 9, np.minimum(j, np.minimum(o - 84, 196 - o))) + (blur(rough, 1) - .5) * 13, h)
# Clef de voûte
kx, ky = np.abs(X - CX), Y + 66; key = np.minimum(64 + ky * -.16 - kx, np.minimum(ky + 98, 74 - ky)); k = key > 0; h = np.where(k, 32 * step(0, 10, key), h); kr = np.hypot(X - CX, ky + 8); h += np.where(k, 10 * roll(kr, 30, 6) + 16 * np.sqrt(np.clip(1 - (kr / 19) ** 2, 0, 1)) + 7 * np.clip(np.cos(np.arctan2(ky + 8, X - CX) * 12), 0, 1) * step(37, 40, kr) * step(56, 48, kr), 0)
# Chapiteaux et socles
for a0, b0, out in ((SPRING - 34, SPRING + 30, 214), (1372, FLOOR, 216)):
    c = np.minimum(np.minimum(Y - a0, b0 - Y), np.minimum(o + 2, out - o)); m = c > 0; h = np.where(m, 30 * step(0, 8, c) + 7 * np.sin((Y - a0) / 6.5) , h)
alpha = ((o > 0) & (o < 196) & (Y < FLOOR)) | k
for a0, out in ((SPRING - 34, 214), (1372, 216)): alpha |= (o > 0) & (o < out) & (Y > a0) & (Y < a0 + 64)
# Les marches
for i in range(3):
    t, b, hw = FLOOR + i * 30, FLOOR + (i + 1) * 30, 690 + i * 42; m = (Y >= t) & (Y < b) & (np.abs(X - CX) < hw); alpha |= m; v = Y - t; h = np.where(m, 12 * step(0, 5, np.minimum(v, hw - np.abs(X - CX))) + (blur(rough, 1) - .5) * 7 - 9 * (np.abs((X + i * 97) % 260 - 2) < 2.5), h)
steps = (Y >= FLOOR); l = light(h) * (.72 + .42 * (rough - .35)); l = np.where(steps, l * np.where(((Y - FLOOR) % 30) < 11, 1.5, .5), l * 1.05); l *= 1 - .6 * step(9, 0, o) * ~steps
save(engrave(np.clip(1.1 * l ** 1.25, 0, 1), xx, yy), blur(alpha.astype(np.float32), .5), 'portail', FW, FH)
