"""SOPDET IN 3D (update407): Phoenix's carrier in view B, after her side view (art/hull_enemy_sopdet*.png) but without its blades — the longest hull there is: five bays over an engine room
and two hangars, three red shields along her roof, a bow shut like a visor.
python3 tools/blender/iso_sopdet.py <out.png> <open|shut> [k 2] [samples 32]"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from iso_house import *
begin('phoenix', 11, 1200)
LO = MDY; BAYS = [(x, UPY) for x in (128, 323, 473, 623, 773)] + [(128, LO), (323, LO), (623, LO)]
FIT = dict(zip(BAYS, ('piloting', 'weapons', 'shields', 'reactor', 'oxygen', 'engines', 'hangar', 'hangar')))
insides({UPY: [128, 323, 473, 623, 773], LO: [128, 323, 623]}, [(923, UPY), (923, LO)], 278, (UPY, LO), FIT, hangars=[(323, LO), (623, LO)])
roof(104, 940); keel(104, 940, 270); far(108, 60, 932, 270)
for a, b in ((136, 272), (286, 316), (332, 464), (482, 614), (632, 764), (782, 914)): px_edge(a, b, 60); px_edge(a, b, 270, False)
for a, b in ((146, 262), (344, 452), (494, 602), (644, 752), (794, 902)): px_shield(a, b, 60)
for a, b in ((262, 340), (590, 660), (890, 934)): px_shield(a, b, 271, False, b - a > 60)
for x in (128, 278, 323, 473, 623, 773, 923): px_claw(x, 60)
for x in (128, 473, 773): px_claw(x, 271, False)
for x in range(284, 340, 9): box(x, 29.5, x + 4.6, 35, -30, 20, N.CIEMNA, .8)
for a in (444, 594, 744): px_ridge(a, a + 58)
px_ridge(892, 934)
for d in (-40, 30): ribbed(262, 940, 34, d, 2.8, 26)
for a in (150, 482, 786): px_legs(a, 270)
for a in (344, 408, 664, 722): px_vent(a, 270)
px_stern((108, 220), 42, 298); px_bridge(); [px_socket(x) for x in (398, 548, 698, 848)]; px_gun(848); GUN = (848, -4)
hollow(923, 42, 300, [UPY, LO]); px_visor(923, 42, 301, 63); [port(983, cy) for cy in (107, 217)]      # short: she stands with her nose just inside the picture
for x, y in BAYS: px_panel(x, y, 300 if (x, y) in ((323, LO), (623, LO)) else 150)
[px_panel(278, y, 45) for y in (UPY, LO)]
BOW = 923; DECKY = (UPY, LO); FRAME = (1140, 640)                     # for iso_layers.py
if __name__ == '__main__': alone(sys.argv)
