"""update351 — the hill is one hill (jj 16.12: „góra cmentarna po prawej inna niż oryginalna, a ma być kawałek tej
samej co główna; główny cmentarz ma inny background niż home base town; brakuje latarni na głównym cmentarzu").

usage: python3 tools/v55/hill351.py <jj's terraced hill picture png>     (run from the repo root)

  art/town55_hill.png  the town's hill: the left of jj's hill picture (its foot, its cliff, the edge of its top),
                       TOWN_S of its size, cut TOWN_AT[2] wide — the rest of it goes on past the right of the screen
  art/bg_hill.webp     THE HILL: the town's own backdrop (bg_town — the same sky, the same rock) with jj's hill over
                       it at HILL_AT and the town's lighthouse on its top (LIGHT_AT)
Both read what the town already has (art/bg_town.webp, art/town55_lighthouse.png), so run it after cut_v55.py.
"""
import sys, os
from PIL import Image

PIC = sys.argv[1]
ART = 'art'
HILL_AT = (110, 230, 1700, 850)          # the hill picture on THE HILL's 1920x1080 backdrop (as in update349)
LIGHT_AT = (652, 300, 0.75)              # the lighthouse on the top terrace: its foot's centre x, its foot's y, its scale
TOWN_S, TOWN_X = 0.68, 1530              # the town's piece of it: the picture's scale, its left edge in the town
TOWN_FOOT = 1078                         # where the picture's foot (its row 878) stands in the town

pic = Image.open(PIC).convert('RGBA')
light = Image.open(os.path.join(ART, 'town55_lighthouse.png')).convert('RGBA')

# THE HILL
bg = Image.open(os.path.join(ART, 'bg_town.webp')).convert('RGBA')
bg.alpha_composite(pic.resize(HILL_AT[2:], Image.LANCZOS), HILL_AT[:2])
cx, foot, s = LIGHT_AT
lw, lh = round(light.width * s), round(light.height * s)
bg.alpha_composite(light.resize((lw, lh), Image.LANCZOS), (cx - lw // 2, foot - lh))
bg.convert('RGB').save(os.path.join(ART, 'bg_hill.webp'), quality=90, method=6)

# the town's piece
w = 1920 - TOWN_X
src_w = round(w / TOWN_S)
h = round(pic.height * TOWN_S)
piece = pic.crop((0, 0, src_w, pic.height)).resize((w, h), Image.LANCZOS)
a = piece.getchannel('A').point(lambda v: 255 if v > 200 else v)
piece.putalpha(a)
y = TOWN_FOOT - round(878 * TOWN_S)
out = os.path.join(ART, 'town55_hill.png')
piece.save(out)
if os.path.getsize(out) > 380_000:
    piece.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG).save(out)
top = round(362 * TOWN_S) + TOWN_X           # where the top terrace begins in the town
print(f"town hill layer: x {TOWN_X} y {y} w {w} h {h}  ({os.path.getsize(out)} bytes)")
print(f"its top terrace from x {top}, at y {y + round(40 * TOWN_S)}")
