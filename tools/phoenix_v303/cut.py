#!/usr/bin/env python3
"""update303 — Phoenix's insides, from jj's GPT pictures (5.12, prompts claude/prompty-v33b-phoenix-krokami-2026-12-05.md).

    python3 -I tools/phoenix_v303/cut.py

src/room_empty_phoenix_gpt.png: two identical empty modules on magenta (wall, floor, duct) — the left one is cut:
  its wall (to the floor's top, 38 u) and its floor (12 u) -> art/room_wall_phoenix.png (400 x 200, the floor at 152);
  its duct strip -> art/duct_front_phoenix.png (400 x 80), the dark between its bars and pipes cut out (that is where you
  look into the duct).
src/duct_back_phoenix_gpt.png: the inside of the duct, one module's length, on black -> art/duct_back_phoenix.png (400 x 80).
"""
import os, numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
src = Image.open(os.path.join(HERE, 'src/room_empty_phoenix_gpt.png')).convert('RGB')
L = src.crop((44, 270, 768, 770))                       # the left module (the white seam at 768)
WALL_H, FLOOR_H = 325, 70                               # rows of the sheet: the wall to the floor's top, the floor
wall = L.crop((0, 0, L.width, WALL_H)).resize((400, 152), Image.LANCZOS)
floor = L.crop((0, WALL_H, L.width, WALL_H + FLOOR_H)).resize((400, 48), Image.LANCZOS)
w = Image.new('RGBA', (400, 200)); w.paste(wall, (0, 0)); w.paste(floor, (0, 152))
w.save(os.path.join(ROOT, 'art/room_wall_phoenix.png'))
duct = L.crop((0, WALL_H + FLOOR_H, L.width, L.height)).resize((400, 80), Image.LANCZOS).convert('RGBA')
d = np.array(duct).astype(int); lum = d[..., :3] @ [0.299, 0.587, 0.114]
d[..., 3] = np.where(lum < 30, 0, 255)                  # the dark: open, the back shows through
# update304: no longer written — the front grille is Terra's, repainted (from_terra.py); jj's duct shows through it
# Image.fromarray(d.astype('uint8')).save(os.path.join(ROOT, 'art/duct_front_phoenix.png'))
b = Image.open(os.path.join(HERE, 'src/duct_back_phoenix_gpt.png')).convert('RGB').crop((8, 162, 2165, 607))
b.resize((400, 80), Image.LANCZOS).convert('RGBA').save(os.path.join(ROOT, 'art/duct_back_phoenix.png'))
print('ok')
