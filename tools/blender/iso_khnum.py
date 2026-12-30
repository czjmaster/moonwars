"""KHNUM IN 3D (a picture in update405, in the fight since update406): Terra's patrol hull in view B, after her side view (art/hull_enemy_khnum*.png) — a staircase: three decks, each a bay
further ahead than the one under it, a pair of drives at every stern, a jaw under every bow.
python3 tools/blender/iso_khnum.py <out.png> <open|shut> [k 2] [samples 32]"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from iso_house import *
begin('terra', 21)
BAYS = [(473, UPY), (623, UPY), (278, MDY), (473, MDY), (128, LOY), (278, LOY)]
FIT = dict(zip(BAYS, ('piloting', 'weapons', 'shields', 'reactor', 'engines', 'oxygen')))
insides({UPY: [473, 623], MDY: [278, 473], LOY: [128, 278]}, [(773, UPY), (623, MDY)], 428, (UPY, MDY, LOY), FIT, low_ends=[(473, LOY)])
# ── each deck: a roof where nothing stands on it, a floor where nothing is under it, her far side ──
roof(404, 790); arm_roof(254, 432, MDY); arm_roof(104, 282, LOY); keel(626.5, 790, 165, 15); keel(476.5, 640, 270, 15); keel(104, 490, 375); far(408, 60, 782, 172); far(258, 165, 632, 277); far(108, 270, 482, 375)
tr_edges(((440, 464), (482, 614), (632, 762)), 60, lamp=(2,)); tr_edges(((634, 700), (706, 764)), 167, False, lamp=(0,), h=11); tr_edges(((484, 550), (556, 612)), 272, False, lamp=(0,), h=11); tr_edges(((288, 420),), MDY, h=11); tr_edges(((138, 270),), LOY, h=11)
for x in (428, 473, 623, 773): tr_clamp(x, 60)
# ── the sterns, one over the other, each with its two drives ──
tr_stern(428, 42, 166); tr_stern(278, 150, 271); tr_stern(128, 255, 400); tr_step(428, MDY); tr_step(278, LOY)
for cy, dx in ((103, 300), (208, 150), (316, 0)): tr_drive(cy, dx)
tr_cowl(428, 42); tr_cowl(278, 146); tr_cowl(128, 252); tr_heel(128, 375)
# ── her back ──
tr_bridge(548); tr_socket(698); tr_gun(698); GUN = (698, -4); tr_back(626, 652); tr_back(744, 786); tr_back(408, 470)
for d in (F + 22, B - 20): ribbed(612, 662, 34, d, 3.4, 14); ribbed(736, 786, 34, d, 3.4, 14)
# ── her bows: the head, and a jaw where either lower deck ends ──
tr_beak(773, UPY); tr_end(623, 180, 270, way=MDY); tr_end(473, 285, 375, 110); tr_jaw(623, 270, root=130); tr_jaw(473, 375, 82)
# ── the keel ──
for a in (138, 320): tr_legs(a, 375)
tr_vent(252, 375, 56); tr_vent(434, 375, 50)
for i, (x, y) in enumerate(BAYS): tr_panel(x, y, kind=i)
[tr_panel(428, y, 45) for y in (UPY, MDY, LOY)]
AT = [(473, UPY), (623, UPY), (473, MDY), (278, LOY)]; BOW = 773; LIFT = 428; DECKY = (UPY, MDY, LOY); FRAME = (960, 700); GROUND = -2.3      # for iso_layers.py
if __name__ == '__main__': alone(sys.argv)
