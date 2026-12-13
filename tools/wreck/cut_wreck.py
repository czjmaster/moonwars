#!/usr/bin/env python3
"""MOON WARS — update330: wreckage and salvage crates from jj's GPT-6.3 Astra sheets (magenta ground) -> art/.

    python3 tools/wreck/cut_wreck.py wreck <sheet.png> <house>     -> art/wreck_<house>_<n>.png   (n = 1.., reading order)
    python3 tools/wreck/cut_wreck.py crates <sheet.png>            -> art/crate_<house>_{sealed,cut,open}.png

jj 13.12 22:28: „dodaję wraki i kontenery do lootu”. Every piece on the sheet is its own island in the magenta: cut,
the magenta fringe taken out of the edge pixels (un-mixed from #FF00FF, not just thresholded — the pieces are full of
thin cables), cropped, and scaled so its longer side is MAX px (the game draws them at about half that). The crate sheet
is four rows (TERRA, AQUARIUS, PHOENIX, PEGASUS) of three states; the house labels on its left are skipped.
"""
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage as nd
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MAX = {'wreck': 190, 'crates': 150}          # about twice what the game draws (a piece ≤ 92 px, a crate 56 px)
M = np.array([255.0, 0.0, 255.0])

def islands(src, min_area):
    a = np.array(Image.open(src).convert('RGB')).astype(float)
    d = np.sqrt(((a - M) ** 2).sum(axis=2))                    # how far from pure magenta
    solid = d > 150
    body = nd.binary_closing(solid, iterations=3)
    lab, n = nd.label(body)
    out = []
    for k in range(1, n + 1):
        m = lab == k
        if m.sum() < min_area: continue
        ys, xs = np.where(m)
        out.append((ys.min(), ys.max() + 1, xs.min(), xs.max() + 1, m))
    return a, d, out

def piece(a, d, box, mask, maxside):
    y0, y1, x0, x1 = box
    sub = a[y0:y1, x0:x1]; dd = d[y0:y1, x0:x1]
    region = nd.binary_dilation(mask[y0:y1, x0:x1], iterations=2)
    alpha = np.clip((dd - 60) / 120, 0, 1) * region              # magenta mixed in at the edge -> partial alpha
    al = np.maximum(alpha, 1e-3)[..., None]
    col = np.clip((sub - (1 - al) * M) / al, 0, 255)             # un-mix the magenta out of the colour
    # the dark purple halo GPT paints round every piece (magenta in shadow): nothing on these ships is purple
    purple = np.minimum(sub[..., 0], sub[..., 2]) - sub[..., 1]
    alpha = alpha * np.clip(1 - (purple - 18) / 40, 0, 1)
    alpha = alpha * nd.binary_erosion(alpha > 0.5, iterations=1)  # one pixel off the edge
    rgba = np.dstack([col, alpha * 255]).astype('uint8')
    im = Image.fromarray(rgba)
    k = maxside / max(im.size)
    if k < 1: im = im.resize((max(1, round(im.size[0] * k)), max(1, round(im.size[1] * k))), Image.LANCZOS)
    return im

def save(im, path):
    # 256 colours with its transparency, like the rest of art/ (tools/optimize_art.py) — the art budget is section 410's
    im.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG).save(path, optimize=True)

def reading_order(isl, row_h):
    return sorted(isl, key=lambda t: (round(((t[0] + t[1]) / 2) / row_h), t[2]))

mode = sys.argv[1]
if mode == 'wreck':
    src, house = sys.argv[2], sys.argv[3]
    a, d, isl = islands(src, 2500)
    isl = reading_order(isl, a.shape[0] / 3.2)
    for i, (y0, y1, x0, x1, m) in enumerate(isl, 1):
        im = piece(a, d, (y0, y1, x0, x1), m, MAX['wreck'])
        save(im, os.path.join(ROOT, 'art', f'wreck_{house}_{i}.png'))
        print(f'wreck_{house}_{i}', im.size)
elif mode == 'crates':
    src = sys.argv[2]
    a, d, isl = islands(src, 8000)
    W = a.shape[1]
    isl = [t for t in isl if (t[2] + t[3]) / 2 > W * 0.17]        # not the house labels on the left
    isl = reading_order(isl, a.shape[0] / 4)
    houses = ['terra', 'aquarius', 'phoenix', 'pegasus']; states = ['sealed', 'cut', 'open']
    assert len(isl) == 12, f'expected 12 crates, found {len(isl)}'
    for i, (y0, y1, x0, x1, m) in enumerate(isl):
        im = piece(a, d, (y0, y1, x0, x1), m, MAX['crates'])
        name = f'crate_{houses[i // 3]}_{states[i % 3]}'
        save(im, os.path.join(ROOT, 'art', name + '.png'))
        print(name, im.size)
