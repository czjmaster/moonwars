"""update391 — THE ORANGE OF A BUILDING, AS A MASK.

jj, 26.12: „oryginał mamy pomarańczowy Terry, ale reszta jest za bardzo przekolorowana — powinny być tylko
pomarańczowe elementy, nie całe kolory budynków, i zastąpić je odpowiednimi kolorami korporacji".

For every painted building of the base (art/town55_*.png, the hill is rock), the pieces of the boarding bridge
(art/jb_*.png) and the town's ground this writes `mask_<name>.webp`: where the
picture is orange — its lamps, windows, stripes, rails — the mask is opaque, over grey steel it is clear, and in the glow
a lamp throws on the wall it is half-way. UIKit.housePaint turns the hue of the picture through that mask only.
Run from the repo's root: python3 tools/v391/paint_masks.py
"""
import glob, json, os
import numpy as np
from PIL import Image, ImageFilter

SKIP = {'hill'}

def ramp(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)

names = []
for f in sorted(glob.glob('art/town55_*.png')) + sorted(glob.glob('art/jb_*.png')) + ['art/bg_town.webp']:      # …the boarding bridge's brackets; and the ground: the light of those lamps lies on the deck
    n = os.path.splitext(os.path.basename(f))[0]
    if n[7:] in SKIP:
        continue
    px = np.asarray(Image.open(f).convert('RGBA')).astype(np.float32)
    r, g, b, a = px[..., 0], px[..., 1], px[..., 2], px[..., 3]
    warm = r - b                                    # orange: red high, blue low
    own = warm / np.maximum(r, 1)                   # …of its own brightness: a dark orange is orange too
    warmth = np.maximum(ramp(warm, 26, 78), ramp(own, 0.34, 0.6) * ramp(warm, 10, 32))
    if n == 'bg_town':                              # only the light pools on the deck — the burning Earth stays as it burns
        rows = np.arange(px.shape[0], dtype=np.float32)[:, None]      # the deck is blue: warmer than itself is a pool of light
        warmth = ramp(warm, -24, 6) * ramp(rows, 890, 905) * (1 - ramp(rows, 1015, 1022))
        soft = Image.fromarray((warmth * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(9))
        warmth = np.clip(np.asarray(soft).astype(np.float32) / 255 * 1.35, 0, 1) * ramp(rows, 890, 900) * (1 - ramp(rows, 1012, 1022))      # pools, not specks
    if n != 'bg_town':
        warmth *= ramp(g - b, -14, 4)               # red (blue as strong as green) is not it
    m = (warmth * a).astype(np.uint8)
    out = np.zeros(px.shape, np.uint8)
    out[..., :3] = 255
    out[..., 3] = m
    Image.fromarray(out, 'RGBA').save(f'art/mask_{n}.webp', quality=10, alpha_quality=90, method=6)
    names.append('mask_' + n)
    print(f'{n:26s} {px.shape[1]}x{px.shape[0]}  orange {100 * (m > 128).sum() / max(1, (a > 128).sum()):4.1f}% of it, {os.path.getsize(f"art/mask_{n}.webp")} bytes')

M = json.load(open('art/manifest.json', encoding='utf-8'))
for n in names:
    for k in ('sprites', 'webp'):
        if n not in M[k]:
            M[k].append(n)
M['version'] = 'update391'                              # on every picture's address: the browser fetches them afresh
with open('art/manifest.json', 'w', encoding='utf-8') as f:
    f.write(json.dumps(M, ensure_ascii=False, indent=2) + '\n')
