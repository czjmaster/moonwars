#!/usr/bin/env python3
"""update303: a ship gun -> one picture per shipyard, in that yard's hull colours.

    python3 tools/guns/tint_gun.py art/gun_<key>.png <key>

jj 5.12 22:42: silver looked poor on Phoenix red and on Terra; the mock (dziala_A_kolor_kadluba_B_grafit.png) showed that a gun
gradient-mapped onto the palette of the roof it stands on looks like part of every ship. For each yard: the hull's roof band
(60 px under its first socket ring), its pixels sorted by brightness and smoothed into a 256-step ramp; the gun's pixels ranked by
brightness and given the ramp colour of the same rank. Saturated pixels (the gun's working parts: lens, coils, lights) are kept.
Writes art/gun_<key>_<yard>.png for terra / aquarius / pegasus / phoenix.
"""
import sys, os, re, numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
YARD_HULL = {'terra': 'scout', 'aquarius': 'thoth', 'pegasus': 'isis', 'phoenix': 'osiris'}

def rings(key):
    s = open(os.path.join(ROOT, 'js/ship.js')).read()
    seg = s[s.index('const HULL_ART = {'):]
    m = re.search(r'\n  ' + key + r': \{ w: \d+.*?rings: (\[\[.*?\]\])', seg, re.S)
    return eval(m.group(1))

def ramp(hull_key):
    h = np.array(Image.open(os.path.join(ROOT, f'art/hull_{hull_key}.png')).convert('RGBA')).astype(float)
    top = min(t for _, _, t in rings(hull_key))
    band = h[top:top + 60]
    px = band[..., :3][band[..., 3] > 200]
    px = px[np.argsort(px @ [0.299, 0.587, 0.114])]
    r = px[np.linspace(0, len(px) - 1, 256).astype(int)]
    k = 15
    pad = np.pad(r, ((k, k), (0, 0)), mode='edge')
    return np.array([pad[i:i + 2 * k + 1].mean(0) for i in range(256)])

def tint(src, R):
    g = np.array(Image.open(src).convert('RGBA')).astype(float)
    rgb, a = g[..., :3], g[..., 3]
    mx, mn = rgb.max(-1), rgb.min(-1)
    sat = (mx - mn) / np.maximum(mx, 1)
    keep = (sat > 0.55) & (mx > 110)             # strongly coloured and lit: a working part (lens, coils, lights)
    L = rgb @ [0.299, 0.587, 0.114]
    vals = np.sort(L[a > 0])
    idx = np.clip((np.searchsorted(vals, L) / max(1, len(vals) - 1) * 255).astype(int), 0, 255)
    out = np.where(keep[..., None], rgb, R[idx])
    return Image.fromarray(np.dstack([out, a]).clip(0, 255).astype('uint8'))

if __name__ == '__main__':
    src, key = sys.argv[1], sys.argv[2]
    for yard, hull in YARD_HULL.items():
        out = os.path.join(ROOT, f'art/gun_{key}_{yard}.png')
        tint(src, ramp(hull)).save(out)
        print(out)
