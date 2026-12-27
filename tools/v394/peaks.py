#!/usr/bin/env python3
"""update394: the highest summit of the fight's background was cut flat by the picture's own top edge (bg_combat_far x 545-618).
Its shoulders are carved down to a rough summit and the new edge gets the light the old one had.
python3 tools/v394/peaks.py  (reads the picture of update393 from tools/v394/src when it is there)"""
import os
import numpy as np
import cv2
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
ART = os.path.join(HERE, '..', '..', 'art')
SRC = os.path.join(HERE, 'src')


def carve(a, x0, x1, xc, slope_l, slope_r, seed):
    """a: RGBA; the flat run x0..x1 at row 0; the summit goes to xc; slopes in rows a pixel"""
    rng = np.random.default_rng(seed)
    al = a[..., 3].copy()
    W = a.shape[1]
    lo, hi = max(0, x0 - 160), min(W, x1 + 160)
    n = np.cumsum(rng.normal(0, .55, hi - lo))
    n -= np.linspace(n[0], n[-1], n.size)
    n = np.clip(n, -3.5, 3.5)
    for x in range(lo, hi):
        d = xc - x if x <= xc else x - xc
        y = d * (slope_l if x <= xc else slope_r) * (1 - .0011 * d) + (n[x - lo] if d > 3 else 0)
        y = max(0., y)
        col = al[:, x]
        old = int(np.argmax(col > 128)) if (col > 128).any() else a.shape[0]
        if y <= old:
            continue
        k = int(y)
        a[:k, x, 3] = 0
        a[k, x, 3] = int(col[k] * (1 - (y - k)))
        # the light along the edge: what the flank beside it has
        for j in range(3):
            if k + j < a.shape[0]:
                f = (.55, .4, .2)[j] * (1.25 if x <= xc else .55)
                a[k + j, x, :3] = np.clip(a[k + j, x, :3].astype(float) * (1 - f) + np.array([150, 178, 190]) * f, 0, 255).astype(np.uint8)
    return a


def main():
    os.makedirs(SRC, exist_ok=True)
    for name, x0, x1, xc, sl, sr, seed in (('bg_combat_far', 545, 618, 578, .34, .3, 5),):
        src = os.path.join(SRC, name + '.webp')
        p = os.path.join(ART, name + '.webp')
        if not os.path.exists(src):
            open(src, 'wb').write(open(p, 'rb').read())
        a = np.array(Image.open(src).convert('RGBA'))
        a = carve(a, x0, x1, xc, sl, sr, seed)
        Image.fromarray(a).save(p, 'WEBP', quality=88, alpha_quality=100, method=6)
        print(name, a.shape, os.path.getsize(src), os.path.getsize(p))


main()
