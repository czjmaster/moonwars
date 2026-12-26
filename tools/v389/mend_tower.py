#!/usr/bin/env python3
"""update389 — the big bunkers' pictures MENDED.

jj 26.12: „boss źle wygląda, dół źle powycinany". When the painter's dark background was taken out (tools/pp_v17, cut_bg.py) the
DARK PARTS OF THE TOWER went with it: the shadow between the buttresses, the doors in the foot, the inside of the bracket under
the overhanging room — the Moon was seen through the walls. What is INSIDE the outline is put back as what it was: deep shade,
a little lighter towards the light (upper left), with a dark rim where it meets the lit plates.

  python3 tools/v389/mend_tower.py [art_dir]
Run once on the pictures of update388; a mended picture has no holes left, so a second run changes nothing.
"""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
ART = sys.argv[1] if len(sys.argv) > 1 else 'art'
RNG = np.random.default_rng(389)
disk = lambda r: np.hypot(*np.mgrid[-r:r + 1, -r:r + 1]) <= r

def window(key, side):
    """The rooms' opening: what the closed picture (_roof) covers and the open one does not. Never filled."""
    a = np.array(Image.open(f'{ART}/hull_{key}{side}.png').convert('RGBA'))[..., 3] > 60
    b = np.array(Image.open(f'{ART}/hull_{key}{side}_roof.png').convert('RGBA'))[..., 3] > 60
    w = nd.binary_opening(b & ~a, disk(6)); lab, n = nd.label(w)
    if n: w = lab == 1 + np.argmax(nd.sum(w, lab, range(1, n + 1)))
    ys, xs = np.where(w); out = np.zeros_like(w)
    # the opening row by row, to its walls (the thin guide lines left in it are not walls)
    for y in range(ys.min() - 3, ys.max() + 4):
        r = xs[ys == min(max(y, ys.min()), ys.max())]
        if len(r): out[y, max(0, r.min() - 2):r.max() + 3] = True
    return out

def mend(key, side, close):
    W = window(key, side)
    for roof in ('', '_roof'):
        p = f'{ART}/hull_{key}{side}{roof}.png'; im = np.array(Image.open(p).convert('RGBA')).astype(np.float32)
        solid = im[..., 3] > 60
        body = solid | W
        # small loose crumbs the cut left in the air (not the rubble at the foot)
        lab, n = nd.label(body, np.ones((3, 3))); size = nd.sum(body, lab, range(1, n + 1)); H = body.shape[0]
        for i, s in enumerate(size, 1):
            c = lab == i
            if s < 140 and np.where(c)[0].mean() < H * 0.86: body &= ~c; im[c] = 0
        pad = close + 4
        shut = nd.binary_closing(np.pad(body, pad), disk(close))[pad:-pad, pad:-pad]
        full = nd.binary_fill_holes(shut | body)
        hole = full & (im[..., 3] < 60)
        if not roof: hole &= ~W                                               # the rooms stay open; the closed picture has none
        if hole.sum() < 200: print(p, 'whole'); continue
        h, w = hole.shape; yy, xx = np.mgrid[:h, :w]
        d = nd.distance_transform_edt(hole)                                   # deeper in, darker
        lum = 27 - 9 * np.clip(d / 9, 0, 1) + RNG.normal(0, 1.3, (h, w)) + 4 * ((yy // 2 + xx // 3) % 7 == 0)
        # faint upright panels, so that a wide opening reads as a wall in shade, not as a hole
        lum = lum + np.where((xx % 23) < 2, -7, 0) + np.where((yy % 31) < 2, -6, 0) + np.where((xx % 23) == 2, 4, 0)
        tone = (1.0, .60, .62) if key == 'boss_station' else (1.0, .93, .84)
        for c in range(3): im[..., c] = np.where(hole, np.clip(lum * tone[c] * (1.25 if key != 'boss_station' else 1.12), 4, 60), im[..., c])
        im[..., 3] = np.where(hole, 255, im[..., 3])
        # the half-seen rim the cut left round every hole: laid over the shade, no longer over the Moon
        inner = nd.binary_dilation(hole, disk(2)) & full & (im[..., 3] < 255)
        if not roof: inner &= ~nd.binary_dilation(W, disk(1))
        k = im[..., 3] / 255
        for c in range(3): im[..., c] = np.where(inner, im[..., c] * k + 16 * tone[c] * (1 - k), im[..., c])
        im[..., 3] = np.where(inner, 255, im[..., 3])
        Image.fromarray(im.round().clip(0, 255).astype(np.uint8), 'RGBA').save(p)
        print(p, 'filled', int(hole.sum()))

for side in ('', '_enemy'):
    mend('boss_station', side, 15)
    mend('bunker_small', side, 9)
