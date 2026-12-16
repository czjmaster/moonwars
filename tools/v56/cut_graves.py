"""update353 — the gravestones from GPT (jj 16.12 17:21: „dodaję nagrobki"), keyed off their magenta.

usage: python3 tools/v56/cut_graves.py <GPT's graves picture png (1774x887, 5x2 on #FF00FF)>   (run from the repo root)

The ten of prompts v56, row by row: our dead by their record — a lashed cross (a hand), a slab (a rating), an obelisk
(a veteran), a monument with its star and lamps (a hero), and the stake with its board (an enemy); the cats by what
they caught — a paw stone, a paw and a fish, a cat's shape, a cat on a plinth; and the robot's post. Each is keyed as
the v41 parts were (alpha from the distance to the key, the colour un-mixed), cut to itself and set at SCALE of the
picture — one scale for all ten, so a hero's stands over a hand's. `art/grave_<name>.png`; js/basescreen.js GRAVE_ART.
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

SRC = sys.argv[1]
ART = 'art'
SCALE = 0.24
NAMES = [['cross', 'slab', 'obelisk', 'monument', 'enemy'], ['cat_paw', 'cat_fish', 'cat_shape', 'cat_statue', 'robot']]
KEY = np.array([255.0, 0.0, 255.0])

p = np.asarray(Image.open(SRC).convert('RGB')).astype(np.float32)
d = np.sqrt(((p - KEY) ** 2).sum(axis=2))
a = np.clip((d - 40.0) / 80.0, 0.0, 1.0)
safe = np.maximum(a, 1e-3)[..., None]
rgb = np.clip((p - (1.0 - a[..., None]) * KEY) / safe, 0, 255)
out = np.dstack([rgb, a * 255.0]).round().astype(np.uint8)
out[a == 0] = 0
lab, n = ndimage.label(a > 0.5)
objs = [o for i, o in enumerate(ndimage.find_objects(lab)) if (lab[o] == i + 1).sum() > 2000]
H = p.shape[0]
rows = [sorted([o for o in objs if (o[0].start + o[0].stop) / 2 < H / 2], key=lambda o: o[1].start),
        sorted([o for o in objs if (o[0].start + o[0].stop) / 2 >= H / 2], key=lambda o: o[1].start)]
assert [len(r) for r in rows] == [5, 5], [len(r) for r in rows]
man = json.load(open(os.path.join(ART, 'manifest.json'), encoding='utf-8'))
for r, names in zip(rows, NAMES):
    for o, name in zip(r, names):
        y0, y1, x0, x1 = o[0].start, o[0].stop, o[1].start, o[1].stop
        im = Image.fromarray(out[y0:y1, x0:x1], 'RGBA')
        im = im.resize((max(1, round(im.width * SCALE)), max(1, round(im.height * SCALE))), Image.LANCZOS)
        key = 'grave_' + name
        im.save(os.path.join(ART, key + '.png'))
        if key not in man['sprites']: man['sprites'].append(key)
        print(key, im.size)
man['version'] = 'update353'
json.dump(man, open(os.path.join(ART, 'manifest.json'), 'w', encoding='utf-8'), indent=2, ensure_ascii=False)
open(os.path.join(ART, 'manifest.json'), 'a').write('\n')
