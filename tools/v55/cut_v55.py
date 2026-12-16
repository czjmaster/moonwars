"""update349 — the v55 town (jj 16.12, Moon_Wars_v55.zip) and the new hill of graves (his attached picture).

usage: python3 tools/v55/cut_v55.py <unpacked Moon_Wars_v55 dir> <the hill picture png> <the v44 bg_town.webp>
(the v44 backdrop: `git show <update348>:art/bg_town.webp` — this script overwrites art/bg_town.webp)

  bg_town.webp      the sky the v44 town had (stars, the burning Earth, the far ridges) with v55's terrain over it,
                    1920x1080 — GPT left the v55 sky clear, so the old one shows through it
  town55_<name>.png every other layer of layout.json at its layout size (one picture pixel per screen pixel at 1080p);
                    the connectors once each, at the largest size the layout asks (the code draws the rest from them)
  bg_hill.webp      the hill of graves: the v44 town's sky and plains (its right half the left half's ground mirrored —
                    the v44 terraces stood there), jj's terraced hill over them (HILL_AT below)
The v44 sprites (town_<key>.png) go: the town is v55's now. Layout rects live in js/townview.js (`V55`).
"""
import json, os, sys
from PIL import Image

SRC, HILL, V44 = sys.argv[1], sys.argv[2], sys.argv[3]
ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
ART = os.path.join(ROOT, 'art')
HILL_AT = (110, 230, 1700, 850)          # where the hill picture stands on the 1920x1080 backdrop

lay = json.load(open(os.path.join(SRC, 'layout.json')))
made = []
# the town's backdrop: the old sky, the new ground
sky = Image.open(V44).convert('RGBA')
ter = lay['layers'][0]
t = Image.open(os.path.join(SRC, ter['file'])).convert('RGBA').resize((ter['w'], ter['h']), Image.LANCZOS)
sky.alpha_composite(t, (ter['x'], ter['y']))
sky.convert('RGB').save(os.path.join(ART, 'bg_town.webp'), quality=90, method=6)
# the layers
biggest = {}
for L in lay['layers'][1:]:
    stem = os.path.splitext(os.path.basename(L['file']))[0]
    if stem.startswith('connector'):
        b = biggest.get(stem)
        if not b or L['w'] * L['h'] > b['w'] * b['h']: biggest[stem] = L
        continue
    biggest[stem] = L
for stem, L in biggest.items():
    im = Image.open(os.path.join(SRC, L['file'])).convert('RGBA').resize((L['w'], L['h']), Image.LANCZOS)
    a = im.getchannel('A').point(lambda v: 255 if v > 200 else v); im.putalpha(a)
    name = 'town55_' + stem
    out = os.path.join(ART, name + '.png')
    im.save(out)
    if os.path.getsize(out) > 380_000:          # the tests' 400 kB a PNG: the big ones to 256 colours (alpha kept)
        im.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG).save(out, optimize=True)
    made.append(name); print(name, im.size)
# the hill of graves
bg = Image.open(V44).convert('RGBA')
GROUND = 330
right = bg.crop((0, GROUND, 960, 1080)).transpose(Image.FLIP_LEFT_RIGHT)
bg.paste(right, (960, GROUND))
h = Image.open(HILL).convert('RGBA').resize(HILL_AT[2:], Image.LANCZOS)
bg.alpha_composite(h, HILL_AT[:2])
bg.convert('RGB').save(os.path.join(ART, 'bg_hill.webp'), quality=90, method=6)

mp = os.path.join(ART, 'manifest.json')
man = json.load(open(mp, encoding='utf-8'))
old = [n for n in man['sprites'] if n.startswith('town_')]
for n in old:
    man['sprites'].remove(n)
    p = os.path.join(ART, n + '.png')
    if os.path.exists(p): os.remove(p)
for n in made:
    if n not in man['sprites']: man['sprites'].append(n)
man['version'] = 'update349'
json.dump(man, open(mp, 'w', encoding='utf-8'), indent=2, ensure_ascii=False)
open(mp, 'a').write('\n')
print('removed', old)
