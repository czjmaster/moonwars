"""update351 — ui_bar, the holder of a status bar (jj 16.12 15:33: „tutaj ten bar od GPT"), keyed off its magenta.

usage: python3 tools/v43/cut_v43.py <GPT's big bar picture png>         (run from the repo root)

GPT drew it big (1586x992, the holder 1583x189) on #FF00FF; keyed as v41 (alpha from the distance to the key, 40 clear
→ 120 solid, the colour un-mixed), cut to the holder and set at 1024 wide — twice the guide's 512, the same layout:
an icon socket on the left, a long even channel, rivets at both ends. js/uikit.js `UIKit.ART.bar` cuts it by the
numbers printed at the end (sheet pixels).
"""
import json, os, sys
import numpy as np
from PIL import Image

SRC = sys.argv[1]
ART = 'art'
KEY = np.array([255.0, 0.0, 255.0])
W = 1024

p = np.asarray(Image.open(SRC).convert('RGB')).astype(np.float32)
d = np.sqrt(((p - KEY) ** 2).sum(axis=2))
a = np.clip((d - 40.0) / 80.0, 0.0, 1.0)
safe = np.maximum(a, 1e-3)[..., None]
rgb = np.clip((p - (1.0 - a[..., None]) * KEY) / safe, 0, 255)
out = np.dstack([rgb, a * 255.0]).round().astype(np.uint8)
out[a == 0] = 0
ys, xs = np.where(a > 0.5)
x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
im = Image.fromarray(out, 'RGBA').crop((x0, y0, x1, y1))
k = W / im.width
im = im.resize((W, round(im.height * k)), Image.LANCZOS)
im.save(os.path.join(ART, 'ui_bar.png'))

# the socket and the channel: the two dark boxes on the middle rows
dark = p.max(axis=2) < 28
def run(line, i):
    a_, b_ = i, i
    while line[a_ - 1]: a_ -= 1
    while line[b_ + 1]: b_ += 1
    return a_, b_ + 1
mid = (y0 + y1) // 2
cx = [run(dark[mid], x) for x in range(x0, x1) if dark[mid][x]]
boxes = sorted(set(c for c in cx if c[1] - c[0] > 20))
sock, chan = boxes[0], boxes[-1]
sy = run(dark[:, (sock[0] + sock[1]) // 2], mid); cy = run(dark[:, (chan[0] + chan[1]) // 2], mid)
S = lambda v, o: round((v - o) * k, 1)
print('ui_bar', im.size)
print('socket  x', S(sock[0], x0), S(sock[1], x0), ' y', S(sy[0], y0), S(sy[1], y0))
print('channel x', S(chan[0], x0), S(chan[1], x0), ' y', S(cy[0], y0), S(cy[1], y0))

mp = os.path.join(ART, 'manifest.json')
man = json.load(open(mp, encoding='utf-8'))
if 'ui_bar' not in man['sprites']: man['sprites'].append('ui_bar')
json.dump(man, open(mp, 'w', encoding='utf-8'), indent=2, ensure_ascii=False)
open(mp, 'a').write('\n')
