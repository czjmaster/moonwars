"""MONTU IN 3D (a picture in update405, in the fight since update406): Terra's two-decker in view B, after her side view (art/hull_enemy_montu*.png) — two decks of three bays slid one
bay apart, her upper drives held out behind on an open frame, a long jaw under her head.
python3 tools/blender/iso_montu.py <out.png> <open|shut> [k 2] [samples 32]"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from iso_house import *
begin('terra', 22)
LO = MDY; BAYS = [(278, UPY), (473, UPY), (623, UPY), (128, LO), (278, LO), (473, LO)]
FIT = dict(zip(BAYS, ('piloting', 'weapons', 'shields', 'engines', 'oxygen', 'reactor')))
insides({UPY: [278, 473, 623], LO: [128, 278, 473]}, [(773, UPY), (623, LO)], 428, (UPY, LO), FIT)
roof(254, 790); arm_roof(104, 282, LO); keel(626.5, 790, 165, 15); keel(104, 640, 270); far(258, 60, 782, 172); far(108, 165, 632, 270)
tr_edges(((288, 420), (438, 464), (482, 614), (632, 762)), 60, lamp=(3,)); tr_edges(((634, 700), (706, 764)), 167, False, lamp=(0,), h=11); tr_edges(((138, 270),), LO, h=11)
for x in (278, 428, 473, 623, 773): tr_clamp(x, 60)
# ── the sterns: the lower drives in her bulkhead, the upper ones on a frame that stands off it, pipes through it ──
tr_stern(278, 42, 166); tr_stern(128, 150, 296); tr_drive(103, 88); tr_drive(214, 0)
prism([(188, 62), (200, 58), (216, 58), (216, 150), (200, 150), (188, 144)], F + 2, B - 2, N.CIEMNA, 1.6)
pr([(140, 62), (150, 50), (176, 50), (196, 30), (262, 30), (280, 40), (280, 54), (252, 54), (238, 50), (214, 50), (196, 70), (158, 70)], -6, 5, N.STAL, 2.0); pr([(150, 60), (155, 54), (180, 54), (199, 34), (258, 34), (270, 41), (270, 48), (242, 45), (210, 45), (192, 64), (162, 64)], 5, 8, N.JASNA, 1.4); prism([(196, 32), (262, 32), (262, 40), (196, 46)], F, B, N.STAL, 1.8)
tr_step(278, LO, 156)
for y, d, r in ((78, F + 12, 6.5), (100, F + 7, 8), (124, F + 12, 6.5), (89, B - 14, 7), (114, B - 14, 7)): ribbed(214, 254, y, d, r, 13)
for x in (222, 242): ribbed_v(x, 54, 146, F + 26, 4)
slit(238, 41, 20, 3.4, F - 8); [box(204 + i * 13, 27, 211 + i * 13, 34, -34, 24, N.CIEMNA if i % 2 else N.JASNA, 1.0) for i in range(5)]
tr_cowl(128, 146); tr_heel(128, 270)
# ── her back ──
tr_bridge(353); [tr_socket(x) for x in (548, 698)]; tr_gun(698); GUN = (698, -4); tr_back(436, 490); tr_back(606, 640); tr_back(750, 786)
for d in (F + 22, B - 20): ribbed(420, 506, 34, d, 3.4, 14); ribbed(590, 656, 34, d, 3.4, 14); ribbed(740, 786, 34, d, 3.4, 14)
tr_beak(773, UPY); tr_end(623, 180, 270, 120, way=LO); tr_jaw(623, 270, 84)
# ── the keel ──
for a in (138, 536): tr_legs(a, 270, 84)
tr_vent(240, 270, 54); tr_vent(464, 270, 50); tr_belly(322, 270, 124); pr(cham(300, 284, 316, 308, 2), 0, 5, N.POMAR, 1.2)
for i, (x, y) in enumerate(BAYS): tr_panel(x, y, kind=i)
[tr_panel(428, y, 45) for y in (UPY, LO)]
AT = [(473, UPY), (623, UPY), (278, LO), (473, LO)]; BOW = 773; LIFT = 428; DECKY = (UPY, LO)      # for iso_layers.py
if __name__ == '__main__': alone(sys.argv)
