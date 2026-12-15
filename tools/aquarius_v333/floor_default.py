"""update333 (jj 15.12: „podłoga w aquarius pustym module jest inna niż w modułach z czymś"):
the empty Aquarius module gets the floor every other Aquarius module has — the teal grating of the shield bay, rows
FLOOR_Y..200 — and keeps its own crates standing on it (their pixels over the new floor's upper rows).
   python3 tools/aquarius_v333/floor_default.py art/room_default_aquarius.png art/room_shields_aquarius.png out.png"""
import sys
from PIL import Image
import numpy as np
FLOOR_Y = 160          # where the other modules' grating starts (the empty one's started at 169)
OLD_FLOOR_Y = 169
CRATES = [(14, 72), (76, 120)]   # x spans of the two crates that stand on the floor (measured on the picture)
d = np.array(Image.open(sys.argv[1]).convert('RGBA'))
s = np.array(Image.open(sys.argv[2]).convert('RGBA'))
out = d.copy()
out[FLOOR_Y:] = s[FLOOR_Y:]
for x0, x1 in CRATES:            # the crates' feet stay where they stood, over the new grating
    out[FLOOR_Y:OLD_FLOOR_Y, x0:x1] = d[FLOOR_Y:OLD_FLOOR_Y, x0:x1]
# the shield bay's middle post stands on the floor there — its round foot, alone, would float: grating from beside it
FOOT = (178, 224, 176)           # x0, x1, last row of the foot
out[FLOOR_Y:FOOT[2], FOOT[0]:FOOT[1]] = s[FLOOR_Y:FOOT[2], FOOT[0] - 52:FOOT[1] - 52]
Image.fromarray(out, 'RGBA').save(sys.argv[3])
