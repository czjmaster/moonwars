#!/usr/bin/env python3
"""update304 — Phoenix's insides borrowed from Terra's, in Phoenix's colours (jj 6.12 02:12: „na razie użyj grafiki modułów
z Terra, tylko zamień kolory na odpowiednie, zobaczymy jak to będzie wyglądać; drzwi Terry — później dołożymy nowe").

    python3 -I tools/phoenix_v303/from_terra.py

Every Terra picture listed: its grey steel mapped by brightness onto the steel of Phoenix's wall (art/room_wall_phoenix.png,
its unsaturated pixels only); its coloured parts (copper trim, green lights, cyan glass) turned to Phoenix's red-orange,
keeping their brightness — except the cool blue/cyan ones the game reads as glass or screens, which stay. -> <name>_phoenix.png.
When jj's own Phoenix pictures come (GPT v33b steps B–D), they simply replace these files.
"""
import os, colorsys, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..')); ART = os.path.join(ROOT, 'art')
TYPES = ['piloting', 'engines', 'weapons', 'shields', 'oxygen', 'medbay', 'reactor', 'artillery', 'autorepair', 'carbonite', 'cloaking', 'tractor']
NAMES = [f'room_eq_{t}' for t in TYPES] + [f'door_{p}' for p in ['head', 'sill', 'leaf_top', 'leaf_bot']] \
      + [f'door_air_{p}' for p in ['head', 'sill', 'leaf_top', 'leaf_bot']] \
      + ['shaft_top', 'shaft_trunk', 'shaft_bottom', 'shaft_landing', 'lift_cabin']
# update304 (jj 6.12 02:37: „zła wentylacja na Phoenix, ta ma być"): the duct's FRONT grille is Terra's too — jj's own picture of
# the duct (duct_back_phoenix) shows through it, not hidden behind the grille cut from step A
NAMES += ['duct_front']

def ramp():
    w = np.array(Image.open(os.path.join(ART, 'room_wall_phoenix.png')).convert('RGB')).reshape(-1, 3).astype(float)
    mx, mn = w.max(1), w.min(1)
    steel = w[(mx - mn) / np.maximum(mx, 1) < 0.35]
    steel = steel[np.argsort(steel @ [0.299, 0.587, 0.114])]
    r = steel[np.linspace(0, len(steel) - 1, 256).astype(int)]
    k = 12; pad = np.pad(r, ((k, k), (0, 0)), mode='edge')
    r = np.array([pad[i:i + 2 * k + 1].mean(0) for i in range(256)])
    # stretch: Terra's highlights must stay highlights
    hi = np.array([226, 210, 204.]); t = np.linspace(0, 1, 256)[:, None] ** 1.7
    return r * (1 - t) + hi * t

def recolor(src, R):
    a = np.array(Image.open(src).convert('RGBA')).astype(float)
    rgb, al = a[..., :3], a[..., 3]
    mx, mn = rgb.max(-1), rgb.min(-1); sat = (mx - mn) / np.maximum(mx, 1)
    L = rgb @ [0.299, 0.587, 0.114]
    out = R[np.clip(L, 0, 255).astype(int)].copy()
    col = (sat > 0.42) & (mx > 70)
    ys, xs = np.where(col & (al > 0))
    for y, x in zip(ys, xs):
        r, g, b = rgb[y, x] / 255
        h, s, v = colorsys.rgb_to_hsv(r, g, b)
        if 0.47 < h < 0.70 and b > r:          # cool glass, screens, cryo windows: they stay
            out[y, x] = rgb[y, x]; continue
        nh = 0.02 if v < 0.75 else 0.06         # red trim, orange-red lights
        out[y, x] = np.array(colorsys.hsv_to_rgb(nh, min(1, s * 1.05), v)) * 255
    return Image.fromarray(np.dstack([out, al]).clip(0, 255).astype('uint8'))

if __name__ == '__main__':
    R = ramp()
    for n in NAMES:
        src = os.path.join(ART, f'{n}_terra.png')
        if not os.path.exists(src): print('missing', src); continue
        recolor(src, R).save(os.path.join(ART, f'{n}_phoenix.png'))
        print(f'{n}_phoenix.png')
