#!/usr/bin/env python3
"""MOON WARS — update242: a ship gun from GPT's sheet (magenta ground) -> art/gun_<key>.png and its measures.

    python3 tools/guns/cut_gun.py <sheet.png> <key> [--base-u 27]

jj 17.11 14:55: „mamy działko MK1 od Terry". The gun faces RIGHT on the sheet. Cut out of the magenta, cropped to
itself, scaled so its round BASE is `--base-u` game units wide (it drops into the hull's socket ring), saved x4
(4 px a unit). Printed: the JS line for GUN_ART in js/weapons.js — the picture's size in units, the base's centre
and bottom, the charge window (the black slot GPT left empty: the game lights the pips in it), the muzzle.
"""
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage as nd
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
src, key = sys.argv[1], sys.argv[2]
base_u = float(sys.argv[sys.argv.index('--base-u') + 1]) if '--base-u' in sys.argv else 27.0
a = np.array(Image.open(src).convert('RGB')).astype(float)
mag = (a[..., 0] > 150) & (a[..., 2] > 150) & (a[..., 1] < 110)
mag |= nd.binary_dilation(mag, iterations=2) & (a[..., 0] > a[..., 1] + 50) & (a[..., 2] > a[..., 1] + 50)
lab, n = nd.label(~mag)
big = max(range(1, n + 1), key=lambda k: (lab == k).sum())
body = nd.binary_fill_holes(lab == big) & ~mag     # update308: a hole of magenta inside (between two barrels) stays a hole
ys, xs = np.where(body)
y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
# the round base: the rows at the bottom, where the gun is only its base
bot = y1 - 1
row = lambda y: np.where(body[y])[0]
bx0, bx1 = row(bot - 6).min(), row(bot - 6).max() + 1
# the charge window (update308: the v34 guns — their dark outlines joined up into one big "window"): the largest COMPACT,
# wide, near-black blob in the front 60 % of the housing; `--window x0,y0,x1,y1` (sheet px) when a gun has none of its own
# (the missile launcher's ready-lights, the cannon's vent)
L = a @ [0.299, 0.587, 0.114]
win = None
if '--window' in sys.argv:
    win = tuple(int(v) for v in sys.argv[sys.argv.index('--window') + 1].split(','))
else:
    best = None
    for thr in (14, 18, 22, 28):
        dark = nd.binary_opening(body & (L < thr), iterations=2)
        dl, dn = nd.label(dark)
        for k in range(1, dn + 1):
            yy, xx = np.where(dl == k)
            bw, bh = xx.max() - xx.min() + 1, yy.max() - yy.min() + 1
            if len(xx) / (bw * bh) > 0.75 and bw > bh * 2.5 and xx.max() < x0 + (x1 - x0) * 0.6 and bw > (x1 - x0) * 0.12:
                if best is None or len(xx) > best[0]: best = (len(xx), xx.min(), yy.min(), xx.max() + 1, yy.max() + 1)
        if best: break
    if best is None: sys.exit('no charge window found: pass --window x0,y0,x1,y1')
    win = best[1:]
# the muzzle(s): the barrel tips in the last 12 px of the picture — one per run of body there (update308: two barrels,
# two tubes, four flak barrels each have their own)
cols = body[:, x1 - 12: x1].any(axis=1)
runs, inr = [], False
for y in range(y0, y1):
    if cols[y] and not inr: s0, inr = y, True
    if not cols[y] and inr: runs.append((s0, y)); inr = False
if inr: runs.append((s0, y1))
runs = [r for r in runs if r[1] - r[0] > 8]
if '--one-muzzle' in sys.argv or not runs: runs = [max(runs, key=lambda r: r[1] - r[0])] if runs else [(y0, y1)]
mx = x1 - 1; my = (runs[0][0] + runs[-1][1]) / 2 if len(runs) > 1 else (runs[0][0] + runs[0][1]) / 2
s = base_u / (bx1 - bx0)                      # units a sheet px
U = lambda v: round(float(v) * s, 2)
rgba = np.dstack([a, np.where(body, 255, 0)]).astype('uint8')
im = Image.fromarray(rgba).crop((x0, y0, x1, y1))
W, H = (x1 - x0) * s, (y1 - y0) * s
im = im.resize((round(W * 4), round(H * 4)), Image.LANCZOS)
q = np.array(im); q[..., 3] = np.where(q[..., 3] < 128, 0, 255)
Image.fromarray(q).save(os.path.join(ROOT, 'art', f'gun_{key}.png'))
print(f"  {key}: {{ w: {U(x1 - x0)}, h: {U(y1 - y0)}, base: {{ cx: {U((bx0 + bx1) / 2 - x0)}, w: {U(bx1 - bx0)}, bottom: {U(bot + 1 - y0)} }}, "
      f"window: {{ x: {U(win[0] - x0)}, y: {U(win[1] - y0)}, w: {U(win[2] - win[0])}, h: {U(win[3] - win[1])} }}, "
      f"muzzle: {{ x: {U(mx + 1 - x0)}, y: {U(my - y0)} }}"
      + (f", muzzles: [{', '.join(f'{{ x: {U(mx + 1 - x0)}, y: {U((r0 + r1) / 2 - y0)} }}' for r0, r1 in runs)}]" if len(runs) > 1 else '')
      + " },")
