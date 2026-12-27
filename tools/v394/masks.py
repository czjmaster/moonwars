#!/usr/bin/env python3
"""WHAT WEARS THE HOUSE'S COLOUR IN A PORT (update394) — the masks of tools/v391/paint_masks.py for the ports.

jj, 27.12: „kolory w stacjach są zbyt mocne, to, co mieliśmy w głównym porcie wcześniej; koloryzacja powinna być tylko część … tylko
te elementy, co są pomarańczowe, zmienić trzeba na kolor korporacyjny, nie wszystkie elementy". For every picture a port is made of
this writes `mask_<name>.webp`: opaque where the painting is lit in its yard's colour (the orange of Terra's decks; the teal and the
cyan of the halls GPT painted for Aquarius and Pegasus), clear over steel. UIKit.deckPaint turns the hue through it alone.
python3 tools/v394/masks.py   (from the repo's root; Pillow, numpy)"""
import glob, json, os
import numpy as np
from PIL import Image
ramp = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def warm(r, g, b):                                   # orange lamps and rails; a brown plate is steel
    w, own = r - b, (r - b) / np.maximum(r, 1); return ramp(w, 46, 92) * ramp(own, .44, .62) * ramp(g - b, -14, 4)
def teal(r, g, b):                                   # Aquarius's plates and lamps
    V = np.maximum(np.maximum(r, g), b); c = np.minimum(g, b) - r; return np.maximum(ramp(c, 14, 40) * ramp(c / np.maximum(V, 1), .2, .42) * (.4 + .6 * ramp(V, 120, 190)), ramp(V, 170, 225) * ramp(c, 12, 34)) * (1 - ramp(b - g, 26, 60))      # a big dark plate only half
def cyan(r, g, b):                                   # Pegasus's lamps: the plates round them are pale blue steel
    V = np.maximum(np.maximum(r, g), b); c = (g + b) / 2 - r; return ramp(V, 120, 175) * ramp(c / np.maximum(V, 1), .42, .6)
def amber(r, g, b):                                  # Phoenix's halls: red already where they are painted, their lamps and stripes amber
    V = np.maximum(np.maximum(r, g), b); return ramp(g / np.maximum(r, 1), .40, .52) * ramp((r + g) / 2 - b, 42, 86) * ramp(V, 96, 150)
RULES = [(warm, ['room_st_*', 'room_eq_*_terra', 'room_wall_terra', 'room_default_terra', 'duct_*_terra', 'shaft_*_terra', 'lift_cabin_terra', 'door_*_terra']),
         (teal, ['port_hangar_aquarius_*', 'port_apron_aquarius', 'hull_station_science']),
         (cyan, ['port_hangar_pegasus_*', 'port_apron_pegasus', 'hull_station_general']),
         (amber, ['port_hangar_phoenix_*', 'port_apron_phoenix', 'hull_station_military'])]
names, total = [], 0
for rule, globs in RULES:
    for f in sorted({f for g in globs for e in ('png', 'webp') for f in glob.glob(f'art/{g}.{e}')}):
        n = os.path.splitext(os.path.basename(f))[0]; px = np.asarray(Image.open(f).convert('RGBA')).astype(np.float32); r, g, b, a = (px[..., i] for i in range(4)); m = rule(r, g, b)
        if n.startswith('port_'):                    # the sky and the Moon outside are no part of the port: its beams, its deck
            h = m.shape[0]; y = np.arange(h, dtype=np.float32)[:, None] / h
            if 'apron' in n: m = m * ramp(y, .80, .83)
        out = np.zeros(px.shape, np.uint8); out[..., :3] = 255; out[..., 3] = (m * a).astype(np.uint8)
        im = Image.fromarray(out, 'RGBA')
        if im.width > 1000: im = im.resize((im.width // 2, im.height // 2), Image.LANCZOS)
        p = f'art/mask_{n}.webp'; im.save(p, quality=10, alpha_quality=80, method=6); names.append('mask_' + n); total += os.path.getsize(p)
        print(f'{n:32s} {px.shape[1]}x{px.shape[0]}  {100 * (out[..., 3] > 128).sum() / max(1, (a > 128).sum()):4.1f}%  {os.path.getsize(p)}')
M = json.load(open('art/manifest.json', encoding='utf-8'))
for n in names:
    for k in ('sprites', 'webp'):
        if n not in M[k]: M[k].append(n)
json.dump(M, open('art/manifest.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2); open('art/manifest.json', 'a').write('\n'); print(len(names), 'masks,', total, 'bytes')
