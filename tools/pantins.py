"""Découpe les figurines en pantins : le corps d'un côté, le bras armé (et parfois l'autre) de l'autre.

Lit docs/art/f-<nom>.webp, écrit docs/art/g-<nom>.webp (planche : corps à gauche, morceaux à droite)
et docs/js/rigs.js (où est chaque morceau, autour de quel point il tourne, où est la pointe de l'arme).
Ce que le bras cachait est reconstitué par diffusion : on ne le voit que le temps du geste.

Usage : python tools/pantins.py [nom ...] [--essai]   (--essai : planche de contrôle dans .shots/pantins.png)
Les coordonnées ci-dessous sont en pixels d'une figurine ramenée à 480 de haut (ou à 450 de large).
"""
import json, sys
from multiprocessing import Pool
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import label

ART = 'docs/art/'
# nom : [ {poly: [[...], ...], at: pivot, tip: pointe de l'arme, r: rayon de l'articulation gardée sur le corps}, ... ]
CUTS = {
    'aldric': [dict(poly=[[(222, 122), (250, 116), (266, 130), (266, 0), (312, 0), (312, 224), (258, 224), (240, 200), (224, 186)]], at=(236, 122), tip=(282, 4), r=20),
               dict(poly=[[(0, 100), (62, 106), (128, 138), (120, 235), (45, 334), (0, 235)]], at=(78, 150), tip=(60, 200), r=0)],
    'nyra': [dict(poly=[[(214, 140), (236, 138), (252, 165), (326, 268), (326, 292), (268, 262), (243, 228), (226, 198), (212, 165)]], at=(224, 148), tip=(322, 282), r=14),
             dict(poly=[[(116, 140), (96, 136), (78, 160), (52, 200), (0, 265), (0, 292), (60, 265), (90, 228), (106, 192), (118, 165)]], at=(106, 148), tip=(4, 282), r=14)],
    'ezekiel': [dict(poly=[[(222, 0), (313, 0), (313, 92), (276, 125), (272, 155), (270, 190), (258, 200), (244, 370), (232, 446), (210, 446), (222, 360), (238, 200), (238, 185), (244, 160), (250, 112), (228, 84)]], at=(222, 140), tip=(272, 40), r=0),
                dict(poly=[[(8, 35), (74, 35), (74, 100), (78, 128), (40, 140), (10, 126)]], at=(64, 128), tip=(40, 60), r=12)],
    'seraphine': [dict(poly=[[(106, 100), (172, 100), (174, 196), (140, 210), (104, 196)]], at=(140, 190), tip=(140, 106), r=0)],
    'brom': [dict(poly=[[(270, 20), (320, 2), (414, 90), (414, 112), (360, 172), (325, 132), (304, 142), (292, 168), (240, 172), (152, 232), (148, 272), (70, 314), (46, 290), (92, 240), (100, 214), (150, 206), (252, 132), (286, 100)]], at=(140, 232), tip=(350, 80), r=0)],
    'morrigan': [dict(poly=[[(214, 0), (271, 0), (271, 60), (264, 140), (240, 190), (220, 182), (212, 138), (186, 138), (190, 100), (216, 92)]], at=(194, 118), tip=(240, 55), r=16)],
    'silas': [dict(poly=[[(240, 0), (264, 0), (285, 80), (282, 170), (274, 250), (272, 290), (238, 380), (215, 442), (180, 442), (188, 400), (225, 330), (245, 270), (250, 200), (222, 184), (220, 150), (250, 145), (255, 100), (248, 30)], [(234, 20), (246, 20), (196, 402), (184, 402)]], at=(222, 160), tip=(262, 165), r=0),
              dict(poly=[[(112, 132), (140, 132), (200, 160), (202, 192), (186, 194), (114, 172)]], at=(122, 150), tip=(195, 176), r=10)],
    'vesper': [dict(poly=[[(220, 0), (284, 0), (284, 112), (264, 132), (240, 170), (216, 160), (206, 138), (232, 100)]], at=(216, 142), tip=(252, 50), r=14),
               dict(poly=[[(0, 72), (92, 72), (100, 118), (82, 168), (60, 168), (0, 120)]], at=(84, 150), tip=(45, 90), r=14)],
    'rampant': [dict(poly=[[(262, 108), (292, 108), (306, 170), (312, 212), (292, 290), (268, 288), (282, 230), (280, 180), (260, 146)]], at=(268, 132), tip=(278, 284), r=12),
                dict(poly=[[(74, 145), (106, 146), (104, 186), (78, 235), (64, 282), (46, 280), (54, 230), (68, 175)]], at=(98, 160), tip=(56, 276), r=10)],
    'veilleur': [dict(poly=[[(168, 0), (257, 0), (257, 112), (216, 118), (218, 185), (207, 446), (180, 446), (190, 190), (166, 184), (164, 150), (190, 124), (194, 76), (168, 72)]], at=(168, 164), tip=(246, 50), r=8)],
    'mouchette': [dict(poly=[[(180, 288), (215, 303), (275, 292), (275, 368), (235, 362), (212, 340), (180, 334)]], at=(188, 312), tip=(262, 330), r=10),
                  dict(poly=[[(12, 288), (60, 300), (96, 288), (98, 326), (64, 342), (45, 368), (12, 352)]], at=(90, 308), tip=(28, 330), r=10)],
    'arbaletrier': [dict(poly=[[(58, 178), (92, 176), (164, 194), (104, 140), (130, 116), (262, 168), (350, 141), (390, 143), (390, 180), (292, 212), (280, 266), (240, 234), (170, 230), (60, 218)]], at=(200, 200), tip=(276, 200), r=0)],
    'concierge': [dict(poly=[[(318, 88), (360, 70), (405, 98), (427, 140), (432, 200), (449, 310), (449, 340), (427, 392), (402, 388), (382, 418), (338, 418), (322, 372), (283, 367), (288, 330), (313, 240), (308, 170), (326, 150), (342, 138)]], at=(322, 96), tip=(372, 400), r=16),
                  dict(poly=[[(48, 128), (102, 122), (132, 180), (138, 252), (70, 266), (48, 232)]], at=(78, 136), tip=(100, 256), r=14)],
    'choriste': [dict(poly=[[(70, 96), (140, 114), (210, 94), (208, 178), (140, 186), (70, 178)]], at=(140, 172), tip=(140, 120), r=0)],
    'penitent': [dict(poly=[[(124, 118), (152, 113), (152, 160), (122, 200), (120, 236), (88, 300), (92, 402), (45, 422), (0, 394), (0, 358), (48, 260), (78, 235), (88, 185), (116, 150)]], at=(138, 122), tip=(44, 410), r=14)],
    'reliquaire': [dict(poly=[[(312, 170), (345, 163), (412, 240), (418, 338), (332, 322), (328, 270), (338, 225), (312, 202)]], at=(324, 184), tip=(385, 330), r=14),
                   dict(poly=[[(76, 163), (106, 172), (106, 194), (86, 235), (84, 312), (0, 334), (0, 240), (50, 213)]], at=(94, 184), tip=(40, 325), r=14)],
    'bedeau': [dict(poly=[[(188, 20), (214, 0), (280, 0), (280, 137), (232, 137), (216, 62), (214, 180), (208, 442), (186, 442), (190, 190), (164, 178), (164, 140), (192, 114)]], at=(166, 158), tip=(262, 20), r=8)],
    'ossuaire': [dict(poly=[[(92, 0), (168, 0), (168, 52), (132, 92), (90, 135), (92, 168), (130, 168), (142, 205), (104, 222), (62, 236), (0, 246), (0, 180), (40, 130), (78, 60)]], at=(134, 188), tip=(130, 14), r=14),
                 dict(poly=[[(352, 190), (400, 188), (433, 260), (427, 368), (336, 304), (332, 240)]], at=(356, 204), tip=(395, 350), r=14)],
    'basse': [dict(poly=[[(300, 132), (350, 110), (372, 84), (417, 86), (417, 142), (385, 172), (350, 182), (300, 176)]], at=(306, 152), tip=(400, 100), r=16),
              dict(poly=[[(0, 52), (55, 52), (120, 106), (122, 166), (80, 172), (0, 122)]], at=(112, 138), tip=(25, 70), r=16)],
    'tenor': [dict(poly=[[(53, 72), (185, 128), (328, 72), (328, 110), (312, 172), (185, 212), (62, 177)]], at=(185, 170), tip=(185, 120), r=0)],
    'soprano': [dict(poly=[[(240, 126), (262, 100), (274, 42), (317, 42), (317, 80), (288, 128), (258, 150)]], at=(250, 134), tip=(300, 50), r=14),
                dict(poly=[[(0, 42), (45, 42), (65, 100), (86, 126), (62, 148), (30, 122), (0, 75)]], at=(74, 132), tip=(18, 50), r=14)],
    'coulee': [dict(poly=[[(244, 140), (270, 106), (292, 190), (327, 270), (332, 382), (300, 407), (273, 372), (273, 290), (254, 222), (238, 200)]], at=(260, 138), tip=(305, 400), r=16),
               dict(poly=[[(78, 128), (110, 138), (102, 200), (77, 260), (77, 372), (45, 407), (8, 378), (8, 280), (43, 200)]], at=(94, 138), tip=(45, 400), r=16)],
    'forgeur': [dict(poly=[[(52, 0), (180, 18), (174, 60), (146, 90), (112, 76), (90, 115), (96, 142), (126, 148), (128, 188), (60, 200), (30, 207), (0, 197), (0, 163), (24, 100), (74, 76), (48, 55)]], at=(120, 168), tip=(115, 20), r=14),
                dict(poly=[[(284, 256), (372, 250), (374, 300), (310, 397), (262, 392), (260, 340)]], at=(342, 262), tip=(285, 385), r=12)],
    'aveugle': [dict(poly=[[(318, 140), (392, 208), (372, 258), (407, 288), (407, 320), (258, 320), (258, 285), (318, 265), (338, 225), (300, 165)]], at=(318, 158), tip=(300, 312), r=16),
                dict(poly=[[(62, 148), (130, 146), (162, 255), (222, 283), (222, 320), (72, 324), (72, 270), (108, 250), (60, 180)]], at=(124, 156), tip=(150, 312), r=16)],
    'chainier': [dict(poly=[[(372, 92), (440, 88), (440, 387), (373, 387), (373, 330), (393, 270), (393, 142), (372, 126)]], at=(384, 112), tip=(410, 370), r=12),
                 dict(poly=[[(8, 83), (62, 83), (76, 115), (72, 270), (72, 378), (0, 388), (0, 320), (18, 270), (13, 130)]], at=(62, 110), tip=(30, 370), r=12)],
    'mineur': [dict(poly=[[(278, 178), (300, 176), (363, 240), (363, 347), (338, 347), (323, 262), (290, 272), (255, 307), (207, 327), (150, 357), (133, 336), (148, 310), (213, 290), (238, 265), (318, 213)]], at=(190, 312), tip=(345, 335), r=0)],
    'allumeur': [dict(poly=[[(192, 0), (276, 0), (276, 97), (216, 97), (223, 120), (223, 152), (214, 436), (194, 436), (194, 157), (184, 152), (184, 120), (194, 115)]], at=(176, 160), tip=(260, 30), r=8)],
}


def fill(rgba, hole):
    """Diffusion multi-échelle : couleur et contour se prolongent sous le morceau retiré."""
    a = rgba.astype(np.float32) / 255
    col = np.dstack([a[..., :3] * a[..., 3:], a[..., 3]])
    w = (~hole).astype(np.float32)
    def down(c, w):
        h, l = w.shape; H, L = (h + 1) // 2, (l + 1) // 2
        cw = np.zeros((H * 2, L * 2, 4), np.float32); ww = np.zeros((H * 2, L * 2), np.float32)
        cw[:h, :l] = c * w[..., None]; ww[:h, :l] = w
        s = ww.reshape(H, 2, L, 2).sum((1, 3)); t = cw.reshape(H, 2, L, 2, 4).sum((1, 3))
        return t / np.maximum(s, 1e-6)[..., None], (s > 0).astype(np.float32)
    def go(c, w):
        if w.min() > 0 or min(w.shape) < 2: return c
        s, sw = down(c, w); s = go(s, sw)
        im = np.dstack([np.asarray(Image.fromarray(s[..., i]).resize((s.shape[1] * 2, s.shape[0] * 2), Image.BILINEAR)) for i in range(4)])[:c.shape[0], :c.shape[1]]
        return np.where(w[..., None] > 0, c, im)
    out = go(col, w)
    for _ in range(60):  # lisse les marches laissées par les échelles
        p = np.pad(out, ((1, 1), (1, 1), (0, 0)), 'edge')
        out = np.where(hole[..., None], (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) / 4, out)
    al = out[..., 3]; rgb = out[..., :3] / np.maximum(al, 1e-3)[..., None]
    al = np.where(hole, (al > .55).astype(np.float32), a[..., 3])
    rgb = np.where(hole[..., None], rgb * .6, a[..., :3])  # dans l'ombre du bras
    return (np.clip(np.dstack([rgb, al]), 0, 1) * 255).astype(np.uint8)


def cut(name):
    im = Image.open(f'{ART}f-{name}.webp').convert('RGBA'); W, H = im.size
    k = min(480 / H, 450 / W); body = np.asarray(im); alpha = body[..., 3]
    parts, gone = [], np.zeros((H, W), bool)
    for p in CUTS[name]:
        m = Image.new('L', (W, H)); d = ImageDraw.Draw(m)
        for q in p['poly']: d.polygon([(x / k, y / k) for x, y in q], fill=255)
        m = np.asarray(m) > 0
        art = body.copy(); art[..., 3] = np.where(m & ~gone, alpha, 0)
        ys, xs = np.nonzero(art[..., 3] > 20); x0, x1, y0, y1 = max(0, xs.min() - 3), min(W, xs.max() + 4), max(0, ys.min() - 3), min(H, ys.max() + 4)
        gone |= m
        if p['r']:
            yy, xx = np.mgrid[:H, :W]; keep = (xx - p['at'][0] / k) ** 2 + (yy - p['at'][1] / k) ** 2 < (p['r'] / k) ** 2
        else: keep = np.zeros((H, W), bool)
        parts.append(dict(im=art[y0:y1, x0:x1], box=(x0, y0, x1, y1), keep=keep, at=p['at'], tip=p['tip']))
    hole = np.asarray(Image.fromarray((gone & (alpha > 0)).astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(5))) > 0
    for p in parts: hole &= ~p['keep']
    base = fill(body, hole)
    for a, near in [(base, hole)] + [(p['im'], None) for p in parts]:  # les miettes détachées par la découpe
        ids, n = label(a[..., 3] > 127); size = np.bincount(ids.ravel()); size[0] = 0
        for i in range(1, n + 1):
            if size[i] < size.max() * (1 if near is not None else .06) and (near is None or near[ids == i].any()): a[ids == i, 3] = 0
        a[(ids == 0) & (a[..., 3] > 127), 3] = 0
    # planche : corps, puis morceaux empilés à droite
    gap = 6; pw = max(p['im'].shape[1] for p in parts); ph = sum(p['im'].shape[0] + gap for p in parts)
    A = Image.new('RGBA', (W + gap + pw, max(H, ph))); A.paste(Image.fromarray(base), (0, 0)); y = 0; out = []
    for p in parts:
        h, w = p['im'].shape[:2]; A.paste(Image.fromarray(p['im']), (W + gap, y)); x0, y0, x1, y1 = p['box']
        r = lambda v: round(float(v), 4)
        out.append(dict(box=[r(x0 / W), r(y0 / H), r(x1 / W), r(y1 / H)], uv=[r((W + gap) / A.width), r(y / A.height), r((W + gap + w) / A.width), r((y + h) / A.height)],
                        at=[r(p['at'][0] / k / W), r(p['at'][1] / k / H)], tip=[r(p['tip'][0] / k / W), r(p['tip'][1] / k / H)])); y += h + gap
    A.save(f'{ART}g-{name}.webp', quality=86, method=6, alpha_quality=92)
    return dict(w=W, h=H, body=[r(W / A.width), r(H / A.height)], parts=out), base, parts


def trial(all_, angles):
    cells = []
    for n, (rig, base, parts) in all_.items():
        H, W = base.shape[:2]; pad = 300; S = Image.new('RGBA', (W + 2 * pad, H + 2 * pad), (60, 60, 70, 255)); S.alpha_composite(Image.fromarray(base), (pad, pad))
        for p, a in zip(parts, angles):
            L = Image.new('RGBA', S.size); L.paste(Image.fromarray(p['im']), (pad + p['box'][0], pad + p['box'][1])); k = min(480 / H, 450 / W)
            S.alpha_composite(L.rotate(-a, Image.BICUBIC, center=(pad + p['at'][0] / k, pad + p['at'][1] / k)))
        ImageDraw.Draw(S).text((pad, 200), n, fill=(255, 255, 0), font_size=40); cells.append(S.crop((100, 100, S.width - 100, S.height - 100)).resize((300, 300 * (S.height - 200) // (S.width - 200))))
    cols = 6; rows = -(-len(cells) // cols); h = max(c.height for c in cells); M = Image.new('RGB', (300 * cols, h * rows))
    for i, c in enumerate(cells): M.paste(c.convert('RGB'), (i % cols * 300, i // cols * h))
    M.save('.shots/pantins.png')


if __name__ == '__main__':
    names = [a for a in sys.argv[1:] if not a.startswith('--')] or list(CUTS)
    with Pool(min(6, len(names))) as pool: done = dict(zip(names, pool.map(cut, names)))
    if '--essai' in sys.argv: trial(done, (55, -35))
    if len(names) == len(CUTS):
        with open('docs/js/rigs.js', 'w', encoding='utf-8', newline='\n') as f:
            f.write('// Écrit par tools/pantins.py : ne pas modifier à la main. Morceaux mobiles de chaque figurine, en fractions du dessin.\nexport const RIGS = {\n')
            for n, (rig, *_) in done.items(): f.write(f'  {n}: {json.dumps(rig, separators=(",", ":"))},\n')
            f.write('};\n')
