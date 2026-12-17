"""update362 — jj's GPT v59 (Moon_Wars_v59.zip): the four room backgrounds with empty places, and the second icon sheet.
Usage: python3 tools/v59/cut_v59.py <folder with the zip's files>
- room_bg_<room>_v59.png (1920x1080) -> art/room_bg_<room>.webp (quality 84), in the old ones' place
- ui_icons_b.png (512x256, magenta) -> art/ui_icons_b.png with the magenta cut to alpha (soft edge on the pink fringe)
The places (cradles, pods, chairs, baskets, posters) are in tools/v59/slots_v59.json; the game keeps them in basescreen.js.
"""
import sys, os
from PIL import Image
import numpy as np
src = sys.argv[1]
art = os.path.join(os.path.dirname(__file__), '..', '..', 'art')
for room in ['armoury', 'barracks', 'mess', 'wanted']:
    im = Image.open(os.path.join(src, f'room_bg_{room}_v59.png')).convert('RGB')
    assert im.size == (1920, 1080), im.size
    im.save(os.path.join(art, f'room_bg_{room}.webp'), 'WEBP', quality=84, method=6)
ic = np.asarray(Image.open(os.path.join(src, 'ui_icons_b.png')).convert('RGB')).astype(np.int32)
r, g, b = ic[..., 0], ic[..., 1], ic[..., 2]
# how magenta a pixel is: strong red and blue, weak green
mag = np.clip(((np.minimum(r, b) - g) - 60) / 90.0, 0, 1)
alpha = (255 * (1 - mag)).astype(np.uint8)
out = np.dstack([ic.astype(np.uint8), alpha])
# un-pink the fringe: pull the pink out of half-transparent pixels
fr = (mag > 0) & (mag < 1)
out[..., 0][fr] = np.minimum(out[..., 0][fr], out[..., 1][fr] + 40)
out[..., 2][fr] = np.minimum(out[..., 2][fr], out[..., 1][fr] + 40)
Image.fromarray(out, 'RGBA').save(os.path.join(art, 'ui_icons_b.png'))
print('ok')
