"""Détourage commun aux figurines (art.py) et à leurs poses (poses.py)."""
import numpy as np
from PIL import Image, ImageFilter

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

def matte(im):
    """Retire le fond gris d'une figurine et rapproche l'argile de la teinte de l'os."""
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
    return Image.fromarray(np.dstack([rgb, alpha]).clip(0, 255).astype('uint8'), 'RGBA').filter(ImageFilter.SMOOTH)
