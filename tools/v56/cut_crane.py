"""update351 — the magnetic crane over the town's apron (jj 16.12 15:33: „Dźwig magnetyczny do kontenerów — on tam
będzie miał animacje; kontenery używamy te, co mamy już w grze do lootowania").

usage: python3 tools/v56/cut_crane.py <GPT's crane picture png (RGBA, 1962x802)>        (run from the repo root)

GPT drew two parts: the gantry (two legs, the beam, a trolley in the middle of it) and the magnet beam under it.
  town55_crane.png          the gantry, its trolley lifted out and the beam made whole behind it (the beam's own
                            stretch BEAM_PATCH copied in), its legs LEG_TIMES plain panels taller — the boxes go two high
                            under it with one more in the air; GANTRY_S of the picture
  town55_crane_trolley.png  the trolley, the same scale — it runs along the beam
  town55_crane_magnet.png   the magnet beam, MAGNET_S — it hangs from the trolley on two cables
js/townview.js CRANE says where they stand and how they move (in the 1920x1080 painting's units).
"""
import os, sys
from PIL import Image

SRC = sys.argv[1]
ART = 'art'
GANTRY_S, MAGNET_S = 0.2, 0.1
FRAME = (23, 55, 1940, 566)          # the gantry on the picture
TROLLEY = (825, 52, 1136, 256)       # the trolley block, cut out of the beam
BEAM_PATCH = 455                     # where the beam's stretch that fills the trolley's hole starts (310 px of it)
LEG_ROWS = (410, 490)                # a plain stretch of both legs (nothing else on those rows)
LEG_TIMES = 6                        # update353: the containers bigger (78x44 in the town) — two high and one over them
MAGNET = (433, 543, 1528, 768)

pic = Image.open(SRC).convert('RGBA')
frame = pic.crop(FRAME)
fx, fy = FRAME[0], FRAME[1]
# the tops of the magnet's rods reach up into the gantry's rectangle: not the gantry's
frame.paste(Image.new('RGBA', (220, FRAME[3] - MAGNET[1]), (0, 0, 0, 0)), (870 - fx, MAGNET[1] - fy))
# the trolley, then the hole it leaves filled with the beam's own stretch
trolley = pic.crop(TROLLEY)
tw, th = TROLLEY[2] - TROLLEY[0], TROLLEY[3] - TROLLEY[1]
clear = Image.new('RGBA', (tw, th), (0, 0, 0, 0))
frame.paste(clear, (TROLLEY[0] - fx, TROLLEY[1] - fy))
patch = pic.crop((BEAM_PATCH, TROLLEY[1], BEAM_PATCH + tw, TROLLEY[3]))
frame.alpha_composite(patch, (TROLLEY[0] - fx, TROLLEY[1] - fy))
# the legs taller: the plain rows repeated
a, b = LEG_ROWS[0] - fy, LEG_ROWS[1] - fy
top, mid, foot = frame.crop((0, 0, frame.width, b)), frame.crop((0, a, frame.width, b)), frame.crop((0, b, frame.width, frame.height))
tall = Image.new('RGBA', (frame.width, top.height + LEG_TIMES * mid.height + foot.height), (0, 0, 0, 0))
tall.paste(top, (0, 0))
for i in range(LEG_TIMES): tall.paste(mid, (0, top.height + i * mid.height))
tall.paste(foot, (0, top.height + LEG_TIMES * mid.height))

def save(im, s, name):
    out = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    out.save(os.path.join(ART, name + '.png'))
    print(name, out.size)
    return out
save(tall, GANTRY_S, 'town55_crane')
save(trolley, GANTRY_S, 'town55_crane_trolley')
save(pic.crop(MAGNET), MAGNET_S, 'town55_crane_magnet')
print('the trolley on the gantry: its left at', round((TROLLEY[0] - fx) * GANTRY_S, 1), 'its top at', round((TROLLEY[1] - fy) * GANTRY_S, 1),
      '· the beam\'s underside at', round((TROLLEY[3] - fy) * GANTRY_S, 1), '· the rods on the magnet at',
      [round((x - MAGNET[0]) * MAGNET_S, 1) for x in (923, 1033)])

import json
mp = os.path.join(ART, 'manifest.json')
man = json.load(open(mp, encoding='utf-8'))
for n in ('town55_crane', 'town55_crane_trolley', 'town55_crane_magnet'):
    if n not in man['sprites']: man['sprites'].append(n)
man['version'] = 'update351'
json.dump(man, open(mp, 'w', encoding='utf-8'), indent=2, ensure_ascii=False)
open(mp, 'a').write('\n')
