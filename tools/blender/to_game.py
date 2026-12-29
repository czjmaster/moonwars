"""From the renders to the game (update396): python3 tools/blender/to_game.py <render prefix> <hull key>
art/hull_<key>.png, _roof and the mirrored _enemy pair, at the game's own pixels and in 256 colours; and the hull's outline
(`top`, `bottom`) and its sockets (`rings`) in js/ship.js. The first render of a hull keeps her picture's size (HULL_SHAPED)."""
import os, re, sys, numpy as np
from PIL import Image, ImageFilter
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'); SHIP = os.path.join(ROOT, 'js', 'ship.js')
pre, key = sys.argv[1:3]
# her bays: always open in the cut-away, always closed under the roof (picture px)
WINDOWS = {'scout': [(127, 60, 773, 165), (127, 165, 472, 271)]}[key]
src = open(SHIP, encoding='utf-8').read(); m = re.search(r'\n  ' + key + r': \{ w: (\d+), h: (\d+)', src); w, h = int(m[1]), int(m[2])
win = np.zeros((h, w), bool)
for x0, y0, x1, y1 in WINDOWS: win[y0:y1, x0:x1] = True
def small(p):
    a = np.array(Image.open(p).convert('RGBA')).astype(np.float32) / 255; a[..., :3] *= a[..., 3:]
    ch = [np.array(Image.fromarray(a[..., i]).resize((w, h), Image.LANCZOS)) for i in range(4)]; al = np.clip(ch[3], 0, 1)
    rgb = np.clip(np.stack(ch[:3], -1) / np.maximum(al, 1e-3)[..., None], 0, 1)
    im = Image.fromarray((rgb * 255 + .5).astype(np.uint8)).filter(ImageFilter.UnsharpMask(radius=0.9, percent=70, threshold=0))
    return np.clip((np.array(im).astype(np.float32) / 255 - 0.5) * 1.07 + 0.495, 0, 1), al      # a touch more bite
def save(c, al, name):
    al = np.where(al < 0.06, 0, al); al = np.where(al > 0.97, 1, al); px = np.dstack([c * 255 + .5, al * 255 + .5]).astype(np.uint8); px[px[..., 3] == 0] = 0
    im = Image.fromarray(px, 'RGBA')
    try: import imagequant; im = imagequant.quantize_pil_image(im, dithering_level=0.9, max_colors=256)
    except ImportError: im = im.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG)
    for n, q in ((name, im), (name.replace('hull_' + key, 'hull_' + key + '_enemy'), im.transpose(Image.FLIP_LEFT_RIGHT))): q.save(os.path.join(ROOT, 'art', n + '.png'), optimize=True)
    return px
c, al = small(pre + '_cut.png'); a = save(c, np.where(win, 0, al), f'hull_{key}')
c, al = small(pre + '_roof.png'); save(c, np.where(win, 1, al), f'hull_{key}_roof')
op = a[..., 3] > 40; st = 7.5; top, bot = [], []
for i in range(int(np.ceil(w / st))):
    r = np.where(op[:, int(i * st):max(int(i * st) + 1, int((i + 1) * st))].any(1))[0]; top.append(int(r.min()) if len(r) else h); bot.append(int(r.max()) if len(r) else 0)
up = np.array([np.argmax(op[:, x]) if op[:, x].any() else h for x in range(w)]); med = np.array([np.median(up[max(0, x - 100):x + 101]) for x in range(w)]); hi = (up < med - 6) & (up < 60); R = []; x = 0
while x < w:
    x0 = x
    while x < w and hi[x]: x += 1
    if 40 <= x - x0 <= 90: R.append([x0, x, int(up[x0:x].min())])
    x += x == x0
i = src.index('\n    rings:', m.start()); j = src.index('\n', i + 1); src = src[:i] + f'\n    rings: {R},' + src[j:]
i = src.index('\n    top:', m.start()); j = src.index('] },', i); src = src[:i] + f'\n    top: {top},\n    bottom: {bot}' + src[j + 1:]
open(SHIP, 'w', encoding='utf-8').write(src); print(key, w, h, 'rings', R)
