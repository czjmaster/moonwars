"""update336 — the v44c town and hill from GPT (jj 15.12), and jj's own Moon Gate.

usage: python3 tools/v44/cut_v44.py <unpacked Moon_Wars_v44c dir> <jj's gate png>

  bg_town.webp / bg_hill.webp   the two 1920x1080 backdrops, as they came
  town_<key>.png                each building fitted (aspect kept, bottom-centred) into its layout.json rect at 1920 —
                                one pixel of the picture per screen pixel at 1080p; alpha > 200 made solid (GPT left
                                the bodies at 250-253, which let the ground show through the walls)
  town_gate.png                 jj's broken ring in place of 08_gate.png ("chyba lepszy niż w paczce")
The rects themselves live in js/townview.js (`V44`), copied from layout.json.
"""
import json, os, shutil, sys
from PIL import Image

SRC, GATE = sys.argv[1], sys.argv[2]
ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
ART = os.path.join(ROOT, 'art')
KEYS = {'01_hangar': 'hangar', '02_armoury': 'armoury', '03_barracks': 'barracks', '04_mess': 'mess', '05_supply': 'supply',
        '06_dispatch': 'works', '07_wanted': 'wanted', '08_gate': 'gate', '09_lighthouse': 'hill'}

lay = json.load(open(os.path.join(SRC, 'layout.json')))
made = []
for b in lay['town']['buildings']:
    stem = os.path.splitext(os.path.basename(b['file']))[0]
    key = KEYS[stem]
    src = GATE if key == 'gate' else os.path.join(SRC, b['file'])
    im = Image.open(src).convert('RGBA')
    im = im.crop(im.getchannel('A').getbbox())
    x, y, w, h = b['rect']
    k = min(w / im.width, h / im.height)
    im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
    a = im.getchannel('A').point(lambda v: 255 if v > 200 else v)
    im.putalpha(a)
    name = 'town_' + key
    im.save(os.path.join(ART, name + '.png'))
    made.append(name)
    print(name, im.size, 'in', b['rect'])
for n, f in (('bg_town', 'town_bg.webp'), ('bg_hill', 'hill_bg.webp')):
    shutil.copyfile(os.path.join(SRC, f), os.path.join(ART, n + '.webp'))
    made.append(n)

mp = os.path.join(ART, 'manifest.json')
man = json.load(open(mp))
for n in made:
    if n not in man['sprites']: man['sprites'].append(n)
for n in ('bg_town', 'bg_hill'):
    if n not in man['webp']: man['webp'].append(n)
man['version'] = 'update336'
json.dump(man, open(mp, 'w', encoding='utf-8'), indent=2, ensure_ascii=False)
open(mp, 'a').write('\n')
