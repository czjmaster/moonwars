"""update318 (jj 8.12): „w większości modułów mamy grafikę światełek przy suficie — dobrze by było, jak statek działa i moduł,
to te światła się palą, jak nie, to nie palą się … aby działały jak prawdziwe światła, trochę rozjaśniały, ale nie dużo".

Finds the ceiling lamps GPT drew in a module picture: blobs of bright, warm or white-cyan light in its upper part,
big enough to be a lamp (not a LED), and prints them in the room's 100 x 50 units as JS (systems.js MODULE_LIGHTS).

  python3 -I tools/lights_v318/find_lamps.py art room_wall_terra room_wall_phoenix room_hangar_terra ...
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

TOP = 0.42          # the upper share of the picture where its ceiling lamps hang
MIN_AREA = 0.9      # u² — smaller is a LED
V_MIN = 0.80


def blobs(mask):
    h, w = mask.shape
    seen = np.zeros_like(mask, dtype=bool)
    out = []
    for y in range(h):
        for x in range(w):
            if not mask[y, x] or seen[y, x]:
                continue
            st = [(y, x)]; seen[y, x] = True; pts = []
            while st:
                cy, cx = st.pop(); pts.append((cy, cx))
                for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                        seen[ny, nx] = True; st.append((ny, nx))
            ys = [p[0] for p in pts]; xs = [p[1] for p in pts]
            out.append((min(xs), min(ys), max(xs) + 1, max(ys) + 1, len(pts)))
    return out


def lamps(path):
    im = Image.open(path).convert('RGBA')
    a = np.asarray(im).astype(float) / 255.0
    h, w = a.shape[:2]
    k = w / 100.0 if w % 100 == 0 and w // 100 >= 1 else 4.0
    unit = w / (100.0 * max(1, round(w / (h * 2))))          # px a unit (a hangar is two modules wide)
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    v = np.maximum(np.maximum(r, g), b)
    mn = np.minimum(np.minimum(r, g), b)
    s = np.where(v > 0, (v - mn) / np.maximum(v, 1e-6), 0)
    warm = (r >= g) & (g >= b * 0.9) & (s > 0.35)             # amber / orange
    white = (s < 0.35)                                         # white-ish
    cyan = (b > r * 1.2) & (g > r * 1.1)                       # Aquarius
    m = (v >= V_MIN) & (al > 0.5) & (warm | white | cyan)
    m[int(h * TOP):, :] = False
    found = []
    for x0, y0, x1, y1, n in blobs(m):
        area = n / unit / unit
        if area < MIN_AREA:
            continue
        found.append((round(x0 / unit, 1), round(y0 / unit, 1), round((x1 - x0) / unit, 1), round((y1 - y0) / unit, 1)))
    return found


def main():
    art = Path(sys.argv[1])
    for name in sys.argv[2:]:
        p = art / (name + '.png')
        if not p.exists():
            print(f'// {name}: no file'); continue
        L = lamps(p)
        print(f"  {name}: [" + ', '.join(f'[{x}, {y}, {w}, {h}]' for x, y, w, h in L) + '],')


if __name__ == '__main__':
    main()
