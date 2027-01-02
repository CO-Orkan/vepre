"""Les portes des salles, une par étage : docs/art/salle-1..4.webp (les battants) et salle-feu-1..4.webp (la lumière qui passe).
Même taille que docs/art/porte.webp : elles se posent dans le même encadrement (portail.webp).
Usage : python tools/portes-salles.py [1|2|3|4]   (les quatre en parallèle sans argument)"""
import sys
from multiprocessing import Pool
from relief import *

def door(n):
    rng = np.random.default_rng(40 + n)
    yy, xx = np.mgrid[0:int(H * S), 0:int(W * S)].astype(np.float32) / S; d = inside(xx, yy); seam = np.abs(xx - CX); edge = np.minimum(np.minimum(d, seam), FLOOR - yy)
    side = np.where(xx < CX, CX - xx, xx - CX); h = np.zeros_like(xx); fire = np.zeros_like(xx); dark = np.zeros_like(xx); iron = np.zeros_like(xx); emb = np.zeros(xx.shape, bool); field = step(50, 58, edge)
    fine = blur(rng.random(xx.shape).astype(np.float32), 1.3); fine = (fine - fine.mean()) / fine.std()
    dome = lambda q, r: np.sqrt(np.clip(1 - (q / np.maximum(r, 1e-3)) ** 2, 0, 1))
    def stud(x, y, r=9, up=10):
        nonlocal h; q = np.hypot(xx - x, yy - y); h = np.maximum(h, np.where(q < r, h + up * dome(q, r), h))
    def cut(m): # un trou par où passe la lumière
        nonlocal h, fire; h = h - 46 * m; fire = np.maximum(fire, m)
    if n == 1: # la porte de la geôle : planches, ferrures, judas grillagés, et la serrure de la Concierge
        p = side / 78; gap = np.abs((p % 1) - .5) * 2; row = np.floor(p) + (xx < CX) * 9
        vein = np.sin(yy * .02 + np.sin(yy * .006 + row * 3) * 4 + side * .32 + row * 5) + .6 * np.sin(side * .9 + np.sin(yy * .011 + row) * 3)
        h += field * (8 - 15 * step(.86, 1, gap) + 1.7 * vein + np.sin(row * 7.3) * 2)
        for x0 in (CX - 262, CX + 262): # judas
            q = np.maximum(np.abs(xx - x0) - 84, np.abs(yy - 430) - 96); h += np.where(q < 30, 16 * step(30, 22, q), 0) + 8 * roll(q, 6, 7); hole = step(0, -5, q); bars = np.maximum(roll(np.abs((xx - x0 + 28) % 56 - 28), 0, 9), roll(np.abs((yy - 430 + 48) % 96 - 48), 0, 8))
            cut(hole * (bars < .05)); h += hole * 18 * bars
            for a in (-1, 1):
                for b in (-1, 1): stud(x0 + a * 97, 430 + b * 109, 9)
        for y0 in (620, 1010, 1300): # pentures
            w = np.abs(yy - y0) - (30 - 13 * step(60, 440, CX - side)); tip = np.hypot(side - 70, (yy - y0)) - 40; m = np.minimum(np.maximum(w, 66 - side), tip); band = step(3, -4, m) * (edge > 30); h = np.where(band > 0, np.maximum(h, 20 * band + 7 * roll(m, -5, 5)), h); iron = np.maximum(iron, band)
            for k in range(5): stud(CX - 150 - k * 76, y0, 10, 12); stud(CX + 150 + k * 76, y0, 10, 12)
        q = np.hypot(xx - CX, yy - 800); a = np.arctan2(yy - 800, xx - CX); plate = step(150, 143, q); h = np.where(plate > 0, 26 + 12 * roll(q, 134, 12) + 7 * roll(q, 104, 5) + 5 * np.clip(np.cos(a * 16), 0, 1) * step(108, 112, q) * step(128, 122, q) + 6 * dome(q, 100), h); iron = np.maximum(iron, plate); emb |= q < 148
        for k in range(8): stud(CX + np.cos(k * np.pi / 4 + .39) * 121, 800 + np.sin(k * np.pi / 4 + .39) * 121, 8, 9)
        slot = np.maximum(step(31, 27, np.hypot(xx - CX, yy - 776)), step(0, 3, np.minimum(13 + (yy - 776) * .16 - np.abs(xx - CX), np.minimum(yy - 776, 866 - yy)))); h += 9 * roll(np.hypot(xx - CX, yy - 776), 36, 7) * (yy < 790); cut(slot)
    if n == 2: # la porte de la nef : une rosace, et des tuyaux d'orgue
        q = np.hypot(xx - CX, yy - 470); a = np.arctan2(yy - 470, xx - CX); disc = q < 262
        h += field * (-4 + 3 * np.cos(side * .11) * np.cos(yy * .11) * (q > 280)); h = np.where(disc, 14, h) + 15 * roll(q, 264, 14) + 8 * roll(q, 238, 7)
        holes = step(48, 43, q)
        for k in range(12):
            t = k * np.pi / 6 + np.pi / 12; c, s = np.cos(t), np.sin(t); u = (xx - CX) * c + (yy - 470) * s; v = -(xx - CX) * s + (yy - 470) * c
            r1 = np.hypot(u - 150, v); petal = np.minimum(u - 66, 27 * step(60, 150, u) - np.abs(v)) * (u < 150); m = np.maximum(step(29, 25, r1), step(0, 4, petal)); holes = np.maximum(holes, m); h += 7 * roll(r1, 34, 6) * (u > 150)
            r2 = np.hypot(xx - CX - np.cos(t + np.pi / 12) * 206, yy - 470 - np.sin(t + np.pi / 12) * 206); holes = np.maximum(holes, step(19, 15, r2)); h += 6 * roll(r2, 23, 5)
        h += 8 * roll(q, 55, 7); cut(holes); h += 30 * roll(seam, 0, 11) * disc; emb |= q < 276
        base = 1392
        for k in range(7): # tuyaux
            for s_ in (-1, 1):
                x0 = CX + s_ * (88 + k * 60); top = 905 - 62 * np.cos((k - 3) * .9) + k * 10; c = np.abs(xx - x0); body = (c < 27) & (yy > top - 20 * (1 - (c / 27) ** 2)) & (yy < base) & (edge > 44); h = np.where(body, 12 + 26 * dome(c, 27.5), h)
                my = 1215 + (k % 3) * 30; mouth = (c < 15) & (np.abs(yy - my) < 11 + 8 * dome(c, 15)); dark = np.maximum(dark, mouth & body); h -= 26 * (mouth & body); h += np.where(body, 7 * roll(yy, top + 22, 7) + 6 * roll(yy, my + 40, 8), 0)
        h += 12 * roll(yy, 786, 14) * (edge > 44) * (q > 262)
    if n == 3: # la porte de la forge : tôles rivetées, volant de fonte, et le métal qui luit dans les fentes
        rows = [0, 250, 640, 1010, 1440]; h += field * 9
        for y0 in rows[1:-1]: h -= 15 * roll(yy, y0, 5) * field; h += 9 * step(34, 28, np.abs(yy - y0)) * field
        for y0 in rows[1:-1]:
            for k in range(9): stud(CX - 76 - k * 50, y0 - 17, 8, 9); stud(CX + 76 + k * 50, y0 - 17, 8, 9); stud(CX - 76 - k * 50, y0 + 17, 8, 9); stud(CX + 76 + k * 50, y0 + 17, 8, 9)
        h += field * fine * .7; crack = np.zeros_like(xx)
        for k in range(15):
            x, y = CX + rng.choice([-1, 1]) * rng.uniform(90, 430), rng.uniform(330, 1330); t = rng.uniform(0, 6.28); w = rng.uniform(3, 6)
            for _ in range(rng.integers(20, 42)):
                i0, i1, j0, j1 = [int(max(0, v) * S) for v in (y - 9, y + 9, x - 9, x + 9)]; win = (slice(i0, i1), slice(j0, j1)); crack[win] = np.maximum(crack[win], step(w, w - 2.5, np.hypot(xx[win] - x, yy[win] - y))); t += rng.normal(0, .42); x += np.cos(t) * 7; y += np.sin(t) * 7; w *= .965
        crack *= step(58, 64, edge)
        q = np.hypot(xx - CX, yy - 560); a = np.arctan2(yy - 560, xx - CX); tor = roll(q, 196, 27); sp = np.abs((a / (2 * np.pi) * 6 + .25) % 1 - .5) * 2 * np.pi / 6 * q; spoke = np.where((q > 40) & (q < 190), dome(sp, 19 - q * .03), 0); hub = dome(q, 62)
        wheel = np.maximum(np.maximum(tor > 0, spoke > 0), hub > 0); crack *= 1 - blur(wheel.astype(np.float32), 2); under = (q < 172) & ~wheel; h = np.where(under, h * .4 - 12, h); cut(crack); h = np.where(wheel, 30 + np.maximum(np.maximum(26 * tor, 16 * spoke), 30 * hub), h); iron = np.maximum(iron, wheel); emb |= wheel
        for k in range(12): stud(CX + np.cos(k * np.pi / 6) * 196, 560 + np.sin(k * np.pi / 6) * 196, 9, 7)
        for s_ in (-1, 1): # bouches du four
            x0 = CX + s_ * 232; m = np.where(yy < 1190, 112 - np.hypot(xx - x0, yy - 1190), np.minimum(112 - np.abs(xx - x0), 1330 - yy)); h += 15 * roll(m, -12, 15) + 7 * roll(m, -36, 7); mouth = step(0, 5, m); bar = roll(np.abs((xx - x0 + 23) % 46 - 23), 0, 10); cut(mouth * (bar < .05)); h += mouth * 26 * bar
    if n == 4: # la porte de l'aube : la cloche du Couvre-feu, et le compte de ceux qui sont restés
        r0 = np.hypot(xx - CX, yy - 560); a = np.arctan2(yy - 560, xx - CX); ray = np.abs((a / (2 * np.pi) * 30) % 1 - .5) * 2; h += field * (yy < 900) * 9 * (step(.35, .8, ray) - .5) * step(200, 300, r0)
        t = np.clip((yy - 250) / 530, 0, 1); prof = 74 + 62 * np.sqrt(np.clip(t * 5, 0, 1)) + 50 * t + 92 * t ** 5; prof = np.where(yy < 250, np.sqrt(np.clip(74 ** 2 - ((yy - 250) * 1.5) ** 2, 0, None)), prof); bell = (seam < prof) & (yy > 200) & (yy < 780); u = np.clip(seam / np.maximum(prof, 1), 0, 1)
        h = np.where(bell, 22 + 62 * np.sqrt(1 - u * u) + 8 * roll(yy, 330, 9) + 7 * roll(yy, 356, 5) + 9 * roll(yy, 690, 11) + 10 * roll(yy, 764, 15), h); h += 18 * roll(np.hypot(xx - CX, yy - 168), 34, 12)
        ey = np.hypot(xx - CX, yy - 400); lid = bell & (ey < 999); arc = np.abs(yy - (540 + 46 * (1 - (seam / 128) ** 2))); h = np.where(bell & (seam < 128), h - 24 * step(9, 4, arc) + 7 * roll(arc, 15, 6), h); fire = np.maximum(fire, bell * (seam < 122) * step(6, 3, arc)) # une paupière close, où filtre le jour
        for k in range(-5, 6): x = CX + k * 22; h = np.where(bell, h - 12 * step(3.5, 1, np.abs(xx - x - k * (yy - 560) * .06)) * ((yy > 594 - 1.6 * k * k) & (yy < 634 - 2.6 * k * k)), h)
        m = np.hypot(xx - CX, (yy - 806) * 1.0); h = np.where((m < 30) & ~bell, 20 + 26 * dome(m, 30), h); glow = (np.abs(yy - 792) < 5) & (seam < 268); cut(glow * (m > 32).astype(np.float32) * (seam > 34))
        emb |= bell; row = 0
        for y0 in range(880, 1380, 62): # cinq par cinq
            h += 5 * roll(yy, y0 - 12, 4) * field
            for g in range(5):
                for s_ in (-1, 1):
                    if rng.random() < .07 + row * .05 and row > 2: continue
                    x0 = CX + s_ * (88 + g * 82) - (40 if s_ < 0 else 0); tl = np.zeros_like(xx)
                    for k in range(4): tl = np.maximum(tl, step(3.6, 1.6, np.abs(xx - x0 - k * 13 + (yy - y0) * .08)) * ((yy > y0) & (yy < y0 + 38)))
                    u2 = xx - x0 + 8; tl = np.maximum(tl, step(3.6, 1.6, np.abs(yy - (y0 + 32 - u2 * .46))) * ((u2 > 0) & (u2 < 56))); h -= 11 * tl * field; dark = np.maximum(dark, tl * field * .6)
            row += 1
    # Le cadre des battants et les anneaux, communs à toutes
    h = np.where((edge < 50) & ~emb, 0, h); h += np.where(emb, 0, 15 * roll(edge, 20, 13) + 7 * roll(edge, 42, 6) - 6 * roll(edge, 52, 4)) - 30 * step(6, 0, edge)
    for y in range(660, 1420, 62):
        for x in (20, W - 20, CX - 20, CX + 20): q = np.hypot(xx - x, yy - y); h += 9 * dome(q, 8) * ~emb
    rings = np.zeros_like(xx)
    ry = {1: 1010, 2: 832, 3: 860, 4: 845}[n]
    for sx in (-1, 1):
        bx = CX + sx * 84; q = np.hypot(xx - bx, yy - ry); t = roll(np.hypot(xx - bx, (yy - ry - 52) * .96), 45, 8.5); b = dome(q / (1 + .1 * np.cos(np.arctan2(yy - ry, xx - bx) * 8)), 29); rings = np.maximum(rings, np.maximum(t > 0, b > 0)); h = np.where(t > 0, 58 + 15 * t, h); h = np.where(b > 0, 60 + 22 * b, h)
    h += fine * .3; fire *= (rings < .5); iron = np.maximum(iron, rings)
    l = 1.16 * light(h) ** 1.45; l *= 1 - .7 * dark; l = np.where(iron > 0, np.clip(light(h) ** 1.35 * 1.05, 0, .97), l); shade = np.roll(blur(rings, 7), (int(9 * S), int(5 * S)), (0, 1)); l *= 1 - .5 * shade * (1 - rings)
    l *= 1 - .16 * step(900, 1440, yy); l *= .62 + .38 * step(0, 46, d); l = np.where(fire > .3, .02, l); l = np.where(rings > 0, l, engrave(l, xx, yy))
    save(l, step(0, 1.5, d) * (yy < FLOOR), f'salle-{n}', W, H)
    warm = np.maximum(fire, step(3.2, 1, seam) * (yy > 8) * (rings < .5) * (1 if n in (2, 4) else np.where((yy > 640) & (yy < 950) if n == 1 else (yy > 330) & (yy < 790), 0, 1))); core = np.clip(warm * 1.1, 0, 1); glow = np.clip(blur(warm, 5) + blur(warm, 20) * 1.5, 0, 1)
    a = np.clip(np.maximum(core, glow), 0, 1) * step(-2, 4, d); c = np.stack([np.full_like(a, 255), 139 + 105 * core, 61 + 140 * core, a * 255], -1).clip(0, 255).astype('uint8')
    Image.fromarray(c).resize((W // 2, H // 2), Image.LANCZOS).save(OUT / f'salle-feu-{n}.webp', quality=70, method=6)

if __name__ == '__main__':
    which = [int(a) for a in sys.argv[1:]] or [1, 2, 3, 4]
    with Pool(len(which)) as p: p.map(door, which)
