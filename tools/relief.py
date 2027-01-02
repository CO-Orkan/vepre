"""Un relief en nuances de gris, éclairé comme de la pierre puis haché à la taille-douce. Partagé par porte.py et portes-salles.py."""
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
