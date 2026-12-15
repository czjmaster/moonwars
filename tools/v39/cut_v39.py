"""update334 (jj 15.12: „dodaję nowe img” — MOON_WARS_v39_KOMPLET.zip, the base windows of the v39 prompts):
the frame and the building-button sheet come on flat magenta — cut to transparency, the pink fringe taken off the edge,
256 colours with their alpha. The header, the foot and the eight painted rooms go in as they came (no magenta in them;
the rooms already WebP). Writes into art/ and adds the names to art/manifest.json.
   python3 tools/v39/cut_v39.py <the unpacked zip's art folder>"""
import json, os, shutil, sys
import numpy as np
from PIL import Image
from scipy import ndimage

SRC = sys.argv[1]
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
ART = os.path.join(ROOT, 'art')
CUT = ['base_ui_frame', 'base_ui_tabs']
AS_IS = ['base_ui_header', 'base_ui_footer']
ROOMS = ['room_bg_' + n for n in ['hangar', 'armoury', 'barracks', 'mess', 'supply', 'dispatch', 'wanted', 'gate']]

def cut(name):
    a = np.array(Image.open(os.path.join(SRC, name + '.png')).convert('RGB')).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mag = (r > 150) & (b > 150) & (g < 120) & (np.abs(r - b) < 90)
    mag = ndimage.binary_dilation(mag, iterations=1) & ~ndimage.binary_erosion(~mag, iterations=2) | mag   # the 1-px pink seam too
    out = np.zeros(a.shape[:2] + (4,), np.uint8)
    out[..., :3] = a
    out[..., 3] = np.where(mag, 0, 255)
    edge = (~mag) & ndimage.binary_dilation(mag)                 # what touches the cut: no pink left in it
    pink = edge & (r > g + 30) & (b > g + 30)
    out[pink, 0] = np.minimum(r[pink], g[pink] + 30); out[pink, 2] = np.minimum(b[pink], g[pink] + 30)
    im = Image.fromarray(out, 'RGBA').quantize(256, method=Image.Quantize.FASTOCTREE)
    im.save(os.path.join(ART, name + '.png'), optimize=False)
    return name

done = [cut(n) for n in CUT]
for n in AS_IS: shutil.copyfile(os.path.join(SRC, n + '.png'), os.path.join(ART, n + '.png')); done.append(n)
for n in ROOMS: shutil.copyfile(os.path.join(SRC, n + '.webp'), os.path.join(ART, n + '.webp')); done.append(n)
man_p = os.path.join(ART, 'manifest.json')
man = json.load(open(man_p, encoding='utf-8'))
for n in done:
    if n not in man['sprites']: man['sprites'].append(n)
for n in ROOMS:
    if n not in man['webp']: man['webp'].append(n)
man['version'] = 'update334'
open(man_p, 'w', encoding='utf-8').write(json.dumps(man, indent=2, ensure_ascii=False) + '\n')
print('in art/:', ', '.join(done))
