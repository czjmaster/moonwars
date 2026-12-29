"""ANUBIS IN 3D (a picture in update400, in the fight since update401; out of the house's parts, iso_house.py, since update402): Phoenix's raider in
view B, after her side view (art/hull_enemy_raider*.png) — maroon steel, red faceted blades, slits of red light. The pictures the game draws her
from: HULL=raider python3 tools/blender/iso_layers.py <dir>, then HULL=raider python3 tools/blender/iso_to_game.py <dir>.
python3 tools/blender/iso_raider.py <out.png> <open|shut> [k 2] [samples 32]: a picture of her alone."""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from iso_house import *
begin('phoenix', 7)
LOY = MDY; BAYS = [(x, y) for y in (UPY, LOY) for x in (128, 323, 473)]; FIT = dict(zip(BAYS, ('piloting', 'shields', 'oxygen', 'weapons', 'reactor', 'engines')))
insides({UPY: [128, 323, 473], LOY: [128, 323, 473]}, [(623, UPY), (623, LOY)], 278, (UPY, LOY), FIT)
# ── roof, keel, sides ──
roof(104, 640); keel(104, 640, 270); far(108, 60, 632, 270)
for a, b in ((136, 272), (286, 316), (332, 464), (482, 614)): px_edge(a, b, 60); px_edge(a, b, 270, False)
for a, b in ((330, 352), (446, 500), (596, 628)): box(a, 30.5, b, 35, -34, 24, N.JASNA, 1.2); box(a + 4, 28.8, b - 4, 33, -28, 18, N.CIEMNA, 1.0)
for x in range(268, 330, 9): box(x, 29.5, x + 4.6, 35, -30, 20, N.CIEMNA, .8)
for d in (-40, 30): ribbed(262, 640, 34, d, 2.4, 26)
for x in (128, 278, 323, 473, 623): px_claw(x, 60); px_claw(x, 271, False)
for x in (203, 398, 548): slit(x, 51.6, 20, 2.6, F - 4)
for a in (150, 482): px_legs(a, 270)
for a in (262, 402): px_vent(a, 270)
pr([(341, 272), (404, 272), (392, 285), (346, 285)], 3, 7, N.POMAR, 1.4); slit(363, 296, 16, 3, F - 1)
px_stern((108, 220), 42, 298); px_bridge(); [px_socket(x) for x in (398, 548)]; px_gun(548); GUN = (548, -4)                 # where it turns about
# ── her bow: a blunt wedge over a chamber behind either hatch, a ring at either deck, and the fangs ──
nr = lambda o: narrow(o, 640, 720, .42)
nr(prism([(641, 43), (668, 46), (702, 74), (712, 100), (712, 148), (690, 166), (712, 186), (712, 244), (694, 274), (660, 300), (641, 300)], F, B, N.STAL, 3.0)); hollow(623, 42, 300, [UPY, LOY])
for (y0, y1), cy in (((60, 152), 107), ((178, 284), 217)):
    for a, b in ((F - 4, F), (B, B + 4)):
        s = -1 if a < 0 else 1; nr(prism([(628, y0), (662, y0), (690, y0 + 20), (697, y0 + 34), (697, y1 - 24), (676, y1), (628, y1)], a, b, N.JASNA, 1.8)); nr(prism([(636, y0 + 9), (658, y0 + 9), (674, y0 + 21), (636, y0 + 21)], a + 3 * s, b + 3 * s, N.STAL, 1.0))
        nr(prism([(690, y0 + 40), (696, y0 + 44), (696, y1 - 34), (664, y1 - 6), (650, y1 - 6), (686, y1 - 38)], a + 3 * s, b + 3 * s, N.POMAR, 1.4)); [nr(prism([(636 + q * 7, y1 - 32), (639.6 + q * 7, y1 - 32), (639.6 + q * 7, y1 - 12), (636 + q * 7, y1 - 12)], a + 3 * s, b + 3 * s, N.CIEMNA, .5)) for q in range(3)]
    port(722, cy); slit(652, y0 + (46 if y0 < 100 else 52), 18, 4, F - 3); nit([(634, y0 + 6), (634, y1 - 6)], F - 4.6, 1.6)
horns([(600, 50), (656, 42), (694, 56), (724, 88)], [7, 10, 9, 0], [5, 7, 6, 0], [-1, 0, 8, 16]); horns([(636, 80), (694, 72), (766, 92)], [10, 14, 0], [6, 9, 0], [-2, 5, 20]); horns([(716, 104), (694, 142), (640, 196)], [0, 15, 0], [0, 9, 0], [14, 3, -1])      # the brow, the upper fang, the one that sweeps back under it
horns([(596, 288), (650, 264), (704, 255), (790, 262)], [8, 13, 14, 0], [5, 8, 9, 0], [-2, 0, 6, 22]); horns([(622, 306), (676, 294), (742, 276)], [9, 14, 0], [5, 9, 0], [-2, 4, 18])                     # the lower one, the longest
for x, k in ((282, 1), (468, .92), (604, .78)): px_crest(x, k)
px_spurs(42, 164, 300)
for x, y in BAYS: px_panel(x, y)
[px_panel(278, y, 45) for y in (UPY, LOY)]
AT = [(323, UPY), (473, UPY), (323, LOY), (473, LOY)]; BOW = 623                                                             # for iso_layers.py: bays with a door on their left; the wall her hatch is in
if __name__ == '__main__': alone(sys.argv)
