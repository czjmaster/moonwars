"""SET IN 3D (a picture in update402, in the fight since update404): Pegasus's frigate in view B, after her side view (art/hull_enemy_frigate*.png) — bright plates with cut corners,
dark pipes, two heads one over the other with blue blades.
python3 tools/blender/iso_set.py <out.png> <open|shut> [k 2] [samples 32]"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from iso_house import *
begin('pegasus', 5)
LO = MDY; BAYS = [(x, y) for y in (UPY, LO) for x in (128, 323, 473)]
FIT = dict(zip(BAYS, ('piloting', 'oxygen', 'reactor', 'engines', 'weapons', 'shields')))
insides({UPY: [128, 323, 473], LO: [128, 323, 473]}, [(623, UPY), (623, LO)], 278, (UPY, LO), FIT)
roof(104, 640, m=N.JASNA); keel(104, 640, 270); far(108, 60, 632, 270)
pg_edges(((136, 272), (282, 390), (394, 470), (476, 540), (546, 618)), 60, lamp=(0,)); pg_edges(((264, 326), (330, 430), (434, 486)), 270, False, lamp=(1,))
for d in (F + 24, B - 22): ribbed(270, 356, 32, d, 4.6, 16); ribbed(440, 506, 32, d, 4.6, 16); ribbed(590, 640, 32, d, 4.6, 16)
for a, b in ((276, 340), (444, 502), (594, 634)): prism([(a, 36), (a + 3, 29.5), (b - 3, 29.5), (b, 36)], -26, 18, N.STAL, 1.6); prism([(a + 8, 31), (a + 10, 28), (b - 10, 28), (b - 8, 31)], -18, 10, N.SZARA, 1.0)
for a in (152, 496): pg_legs(a, 270)
pg_vent(268, 270); pg_vent(424, 270); pr(cham(332, 285, 418, 309, 4), -2, 5, N.STAL, 1.6); nit([(340, 291), (410, 291), (340, 303), (410, 303)], F - 5.4, 1.5, N.SZARA)
pg_stern(44, 300); [pg_drive(cy, up) for cy, up in ((108, True), (222, False))]; pr(cham(88, 160, 128, 172, 3), -3, 4, N.JASNA, 1.4)
pg_bridge(); [pg_socket(x) for x in (398, 548)]; pg_gun(548); GUN = (548, -4)
hollow(623, 42, 306, [UPY, LO]); pg_beak(623, 43, 166); pg_beak(623, 222, 310, low=True)
for d in (F + 8, B - 14): elbow([(690, 172, d), (662, 176, d), (655, 184, d), (655, 214, d), (664, 224, d), (690, 226, d)], 5)
box(641, 166, 648, 224, F + 6, B - 6, N.SZARA, 1.2)
for x, y in BAYS: pg_panel(x, y)
[pg_panel(278, y, 45) for y in (UPY, LO)]
AT = [(323, UPY), (473, UPY), (323, LO), (473, LO)]; BOW = 623; DECKY = (UPY, LO)                                                    # for iso_layers.py
if __name__ == '__main__': alone(sys.argv)
