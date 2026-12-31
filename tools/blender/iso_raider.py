"""ANUBIS IN 3D (a picture in update400, in the fight since update401; out of the house's parts, iso_house.py, since update402): Phoenix's raider in
view B, after her side view (art/hull_enemy_raider*.png) — maroon steel, slits of red light; since update407 without her blades: red shields, embers, a bow shut like a visor. The pictures the game draws her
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
for a, b in ((146, 262), (344, 452), (494, 602)): px_shield(a, b, 60)
for a, b in ((262, 340), (590, 634)): px_shield(a, b, 271, False, a < 300)
for x in (128, 278, 323, 473, 623): px_claw(x, 60)
for x in (128, 473): px_claw(x, 271, False)
for x in range(284, 340, 9): box(x, 29.5, x + 4.6, 35, -30, 20, N.CIEMNA, .8)
px_ridge(444, 502); px_ridge(592, 634)
for d in (-40, 30): ribbed(262, 640, 34, d, 2.8, 26)
for a in (150, 482): px_legs(a, 270)
for a in (344, 408): px_vent(a, 270)
px_stern((108, 220), 42, 298); px_bridge(); [px_socket(x) for x in (398, 548)]; px_gun(548); GUN = (548, -4)                 # where it turns about
# ── her bow: a chamber behind either hatch, a visor shut over both, a ring at either deck ──
hollow(623, 42, 300, [UPY, LOY]); px_visor(623, 42, 301); [port(722, cy) for cy in (107, 217)]
for x, y in BAYS: px_panel(x, y)
[px_panel(278, y, 45) for y in (UPY, LOY)]
AT = [(323, UPY), (473, UPY), (323, LOY), (473, LOY)]; BOW = 623                                                             # for iso_layers.py: bays with a door on their left; the wall her hatch is in
if __name__ == '__main__': alone(sys.argv)
