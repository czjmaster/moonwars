"""update346 — the v41 UI parts from GPT (jj 16.12), keyed off their magenta.

usage: python3 tools/v41/cut_v41.py <unpacked Moon_Wars_v41 dir>

GPT drew on #FF00FF without alpha. Each pixel's alpha comes from how far it is from the key (40 → clear, 120 → solid) and
its colour is un-mixed from the key, so the steel's antialiased edges keep no pink fringe. Sizes as the v41 guides:
ui_panel 512², ui_title 512×96, ui_cards 768×256, ui_buttons 1024×512, ui_icons 512×256 — the geometry js/uikit.js
`UIKit.ART` cuts them by. No ui_bar came: the bars stay drawn by code.
"""
import json, os, sys
import numpy as np
from PIL import Image

SRC = sys.argv[1]
ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
ART = os.path.join(ROOT, 'art')
NAMES = {'ui_panel': (512, 512), 'ui_title': (512, 96), 'ui_cards': (768, 256), 'ui_buttons': (1024, 512), 'ui_icons': (512, 256)}
KEY = np.array([255.0, 0.0, 255.0])

for n, size in NAMES.items():
    im = Image.open(os.path.join(SRC, n + '.png')).convert('RGB')
    assert im.size == size, (n, im.size)
    p = np.asarray(im).astype(np.float32)
    d = np.sqrt(((p - KEY) ** 2).sum(axis=2))
    a = np.clip((d - 40.0) / 80.0, 0.0, 1.0)
    safe = np.maximum(a, 1e-3)[..., None]
    rgb = np.clip((p - (1.0 - a[..., None]) * KEY) / safe, 0, 255)
    out = np.dstack([rgb, a * 255.0]).round().astype(np.uint8)
    out[a == 0] = 0
    Image.fromarray(out, 'RGBA').save(os.path.join(ART, n + '.png'))
    print(n, size, 'clear %.0f%%' % (100 * (a == 0).mean()))

mp = os.path.join(ART, 'manifest.json')
man = json.load(open(mp, encoding='utf-8'))
for n in NAMES:
    if n not in man['sprites']: man['sprites'].append(n)
man['version'] = 'update346'
json.dump(man, open(mp, 'w', encoding='utf-8'), indent=2, ensure_ascii=False)
open(mp, 'a').write('\n')
