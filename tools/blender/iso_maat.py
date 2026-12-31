"""MAAT IN 3D (update407): Terra's customs cruiser in view B, after her side view (art/hull_customs_cruiser*.png) — three decks, the middle one shorter at both
ends: a gap over her lower drives, a gap behind her long jaw, and a mast of lamps on her back for whoever she stops.
python3 tools/blender/iso_maat.py <out.png> <open|shut> [k 2] [samples 32]"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from iso_house import *
begin('terra', 25)
BAYS = [(128, UPY), (278, UPY), (473, UPY), (623, UPY), (278, MDY), (473, MDY), (128, LOY), (278, LOY), (473, LOY)]
FIT = dict(zip(BAYS, ('piloting', 'tractor', 'weapons', 'weapons', 'shields', 'medbay', 'engines', 'reactor', 'oxygen')))
insides({UPY: [128, 278, 473, 623], MDY: [278, 473], LOY: [128, 278, 473]}, [(773, UPY), (623, MDY), (623, LOY)], 428, (UPY, MDY, LOY), FIT)
roof(104, 790); keel(104, 281, 165, 15); keel(626.5, 790, 165, 15); arm_roof(104, 282, LOY); keel(104, 640, 375); far(108, 60, 782, 172); far(258, 165, 632, 277); far(108, 270, 632, 375)
tr_edges(((138, 270), (288, 420), (438, 464), (482, 614), (632, 762)), 60, lamp=(1, 4)); tr_edges(((138, 262),), 167, False, h=11); tr_edges(((634, 700), (706, 764)), 167, False, lamp=(0,), h=11); tr_edges(((138, 262),), LOY, h=11)
for x in (128, 278, 428, 473, 623, 773): tr_clamp(x, 60)
# ── the sterns, one over the other, and between them the bare wall of the middle deck with the pipes that join them ──
tr_stern(128, 42, 181); tr_stern(128, 255, 400); tr_drive(103, 0); tr_drive(316, 0); tr_cowl(128, 42); tr_cowl(128, 252); tr_heel(128, 375)
prism([(256, 176), (278, 176), (278, 262), (256, 262)], F, B, N.CIEMNA, 1.6); pr([(262, 180), (276, 180), (276, 258), (262, 258)], 0, 4, N.STAL, 1.4); [ribbed_v(x, 180, 260, d, r) for x, d, r in ((250, F + 5, 4.6), (240, F + 16, 5.6), (250, B - 14, 5), (224, F + 26, 4))]; [box(216 + i * 12, 249, 224 + i * 12, 256, -30, 20, N.CIEMNA if i % 2 else N.JASNA, 1.0) for i in range(4)]
# ── her back ──
tr_bridge(203); [tr_socket(x) for x in (353, 548, 698)]; tr_gun(698); GUN = (698, -4); tr_back(270, 304); tr_back(406, 500); tr_back(606, 640); tr_back(750, 786)
for d in (F + 22, B - 20): ribbed(262, 312, 34, d, 3.4, 14); ribbed(396, 508, 34, d, 3.4, 14); ribbed(596, 650, 34, d, 3.4, 14); ribbed(740, 786, 34, d, 3.4, 14)
# ── her bows: the head, the walls of the two shorter decks, the long jaw ──
tr_beak(773, UPY); tr_end(623, 180, 270, way=MDY); tr_end(623, 285, 375, 110, way=LOY); tr_jaw(623, 375, 128)
for i in range(3): box(448 + i * 15, 24, 457 + i * 15, 30, -20, 10, (N.CZERW if i % 2 else N.LAMPA), 1.0)      # the lamps she stops you with
for a in (138, 480): tr_legs(a, 375)
tr_vent(252, 375, 56); tr_vent(420, 375, 50); tr_belly(316, 375, 92)
for i, (x, y) in enumerate(BAYS): tr_panel(x, y, kind=i)
[tr_panel(428, y, 45) for y in (UPY, MDY, LOY)]
BOW = 773; LIFT = 428; DECKY = (UPY, MDY, LOY); FRAME = (960, 700); GROUND = -2.3      # for iso_layers.py
if __name__ == '__main__': alone(sys.argv)
