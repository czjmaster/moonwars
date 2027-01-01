"""THE BASE IN MOON GREY (update410, jj 1.01: „cała grafika budynków bardziej realnie, nie musi być mocnych akcentów kolorów korporacji … dużo księżycowej szarości"): what iso_town.py painted in Terra's orange
turns into old, sun-bleached paint; the containers and the barrels keep a little of their colour; what shines goes on shining, a little whiter. On the packed pictures, once after every `iso_town.py pack`:
    python3 tools/blender/iso_grey.py          art/iso_town.webp, iso_town_front.webp, iso_town_bits.webp, iso_town_lamps.webp"""
import os, sys
import numpy as np
from PIL import Image
ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art')
def grey(rgb, lamps=False):
    a = rgb.astype(np.float32) / 255; mx, mn = a.max(2), a.min(2); sat = (mx - mn) / np.maximum(mx, 1e-3); r, g, b = a[..., 0], a[..., 1], a[..., 2]; lum = a @ np.array((.35, .50, .15), np.float32)
    violet = (b > g * 1.15) & (r > g * 1.02) & (sat > .25)                       # THE GATE's own light: it stays
    lit = np.clip((mx - .80) / .14, 0, 1) * np.clip((g / np.maximum(r, 1e-3) - .52) / .12, 0, 1)      # a window, a lamp: bright, and yellow rather than orange
    keep = np.where(violet, .80, .30 + .42 * lit); keep = np.where((sat < .18) & ~violet, np.minimum(1, keep + .45), keep); keep = .78 if lamps else keep; keep = np.broadcast_to(keep, lum.shape)[..., None]
    out = (lum[..., None] + (a - lum[..., None]) * keep).clip(0, 1) ** (1 if lamps else .90); return (out.clip(0, 1) * 255 + .5).astype(np.uint8)
if __name__ == '__main__':
    for n, q in (('iso_town', 86), ('iso_town_front', 86), ('iso_town_bits', 88), ('iso_town_lamps', 70)):
        p = os.path.join(ART, n + '.webp'); im = Image.open(p); al = im.convert('RGBA').getchannel('A') if 'A' in im.getbands() else None; out = Image.fromarray(grey(np.array(im.convert('RGB')), n.endswith('lamps')))
        if al: out.putalpha(al)
        out.save(sys.argv[1] + '/' + n + '.webp' if len(sys.argv) > 1 else p, quality=q, method=6); print(n, out.size)
