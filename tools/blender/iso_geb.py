"""GEB IN 3D (update407, jj 30.12 18:17: „mamy jeszcze lotniskowce"): Terra's carrier in view B, after her side view (art/hull_enemy_geb*.png) — three decks, the hangar the two hindmost bays
of the lowest, one tall wedge for a head over the upper two, a jaw under it.
python3 tools/blender/iso_geb.py <out.png> <open|shut> [k 2] [samples 32]"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from iso_house import *
begin('terra', 23)
BAYS = [(278, UPY), (473, UPY), (623, UPY), (128, MDY), (278, MDY), (473, MDY), (623, MDY), (128, LOY), (473, LOY)]
FIT = dict(zip(BAYS, ('piloting', 'weapons', 'shields', 'engines', 'reactor', 'oxygen', 'medbay', 'hangar', 'autorepair')))
insides({UPY: [278, 473, 623], MDY: [128, 278, 473, 623], LOY: [128, 473]}, [(773, UPY), (773, MDY), (623, LOY)], 428, (UPY, MDY, LOY), FIT, hangars=[(128, LOY)])
# ── a roof, a shoulder where the lower decks reach further back, a keel under each ──
roof(254, 790); arm_roof(104, 282, MDY); keel(626.5, 790, 270, 15); keel(104, 640, 375); far(258, 60, 782, 172); far(108, 165, 782, 277); far(108, 270, 632, 375)
tr_edges(((288, 420), (438, 464), (482, 614), (632, 762)), 60, lamp=(3,)); tr_edges(((634, 700), (706, 764)), 272, False, lamp=(0,), h=11); tr_edges(((138, 270),), MDY, h=11)
for x in (278, 428, 473, 623, 773): tr_clamp(x, 60)
# ── the sterns: one pair of drives over the two that burn side by side below ──
tr_stern(278, 42, 166); tr_stern(128, 150, 400); tr_step(278, MDY)
for cy, dx in ((103, 150), (208, 0), (316, 0)): tr_drive(cy, dx)
tr_cowl(278, 42); tr_cowl(128, 146); tr_heel(128, 375)
# ── her back ──
tr_bridge(353); [tr_socket(x) for x in (548, 698)]; tr_gun(698); GUN = (698, -4); tr_back(436, 490); tr_back(606, 640); tr_back(750, 786)
for d in (F + 22, B - 20): ribbed(420, 506, 34, d, 3.4, 14); ribbed(590, 656, 34, d, 3.4, 14); ribbed(740, 786, 34, d, 3.4, 14)
# ── her head, and the jaw where the lowest deck ends ──
tr_prow(773, [UPY, MDY], 286, 104); tr_end(623, 285, 375, 110, way=LOY); tr_jaw(623, 375, 60)
# ── the keel: her lift comes out between the legs ──
tr_legs(138, 375, 84); tr_legs(500, 375, 92); tr_vent(434, 375, 50); tr_belly(240, 375, 150)
for i, (x, y) in enumerate(BAYS): tr_panel(x, y, 300 if (x, y) == (128, LOY) else 150, kind=i)
[tr_panel(428, y, 45) for y in (UPY, MDY, LOY)]
BOW = 773; LIFT = 428; DECKY = (UPY, MDY, LOY); FRAME = (960, 700); GROUND = -2.3      # for iso_layers.py
if __name__ == '__main__': alone(sys.argv)
