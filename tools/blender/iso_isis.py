"""ISIS IN 3D (update407): Pegasus's big three-decker in view B, after her side view (art/hull_isis*.png) — two long bright decks with a drive and a pointed head
each, joined by a short one: a gap at her stern, a gap at her bow, blue pipes round both.
python3 tools/blender/iso_isis.py <out.png> <open|shut> [k 2] [samples 32]"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from iso_house import *
begin('pegasus', 9)
BAYS = [(128, UPY), (278, UPY), (473, UPY), (623, UPY), (278, MDY), (473, MDY), (128, LOY), (278, LOY), (473, LOY), (623, LOY)]
FIT = dict(zip(BAYS, ('piloting', 'shields', 'hold', 'weapons', 'hold', 'hold', 'engines', 'reactor', 'oxygen', 'hold')))
insides({UPY: [128, 278, 473, 623], MDY: [278, 473], LOY: [128, 278, 473, 623]}, [(773, UPY), (623, MDY), (773, LOY)], 428, (UPY, MDY, LOY), FIT)
roof(104, 790, m=N.JASNA); keel(104, 281, 165, 16, N.JASNA); keel(626, 790, 165, 16, N.JASNA); arm_roof(104, 282, LOY, N.JASNA); arm_roof(626, 790, LOY, N.JASNA); keel(104, 790, 375); far(108, 60, 782, 172); far(258, 165, 632, 277); far(108, 270, 782, 375)
pg_edges(((136, 272), (282, 340), (344, 420), (434, 468), (478, 560), (566, 618), (628, 700), (706, 768)), 60, lamp=(0, 4)); pg_edges(((136, 262),), 167, False, lamp=(0,)); pg_edges(((636, 700), (706, 764)), 167, False, lamp=(1,)); pg_edges(((136, 262),), LOY); pg_edges(((636, 700), (706, 764)), LOY, lamp=(0,))
for a, b in ((270, 308), (396, 506), (592, 654), (742, 786)):
    for d in (F + 24, B - 22): ribbed(a, b, 32, d, 4.6, 16)
    prism([(a + 4, 36), (a + 7, 29.5), (b - 7, 29.5), (b - 4, 36)], -26, 18, N.STAL, 1.6); prism([(a + 11, 31), (a + 13, 28), (b - 13, 28), (b - 11, 31)], -18, 10, N.SZARA, 1.0)
for a in (134, 296, 640): pg_legs(a, 375)
pg_vent(414, 375, 60); pg_vent(540, 375, 60)
# ── a stern over a stern ──
pg_stern(44, 181); pg_stern(256, 404); [pg_drive(cy, up) for cy, up in ((108, True), (322, False))]
# ── the middle deck's two ends: a bare plated wall astern, a hatch ahead, pipes from the upper hull to the lower round either gap ──
box(258, 180, 275, 262, F, B, N.STAL, 1.8); pr([(274, 184), (256, 184), (263, 196), (263, 246), (256, 258), (274, 258)], -1, 4, N.JASNA, 1.6); [box(255, 190 + i * 24, 259, 206 + i * 24, -34, 24, N.JASNA if i % 2 else N.SZARA, 1.2) for i in range(3)]
for d in (F + 10, B - 14): elbow([(190, 188, d), (226, 188, d), (240, 196, d), (244, 208, d), (244, 232, d), (238, 244, d), (222, 250, d), (190, 250, d)], 6.0); [tube((q, 188, d), (q + 8, 188, d), 8, N.STAL, n=26, bev=1) for q in (196, 212)]
hollow(623, 180, 270, [MDY]); pr([(627, 184), (652, 184), (644, 196), (644, 252), (652, 262), (627, 262)], -1, 4, N.JASNA, 1.6)
for d in (F + 6, B - 10): elbow([(716, 188, d), (680, 188, d), (666, 196, d), (662, 208, d), (662, 232, d), (668, 244, d), (684, 250, d), (716, 250, d)], 6.0); [tube((q, 250, d), (q + 8, 250, d), 8, N.STAL, n=26, bev=1) for q in (688, 702)]
pg_bridge(); [pg_socket(x) for x in (353, 548, 698)]; pg_gun(698); GUN = (698, -4)
hollow(773, 42, 181, [UPY]); pg_beak(773, 43, 178, long=8); hollow(773, 256, 404, [LOY]); pg_beak(773, 258, 402, low=True, long=2)
for x, y in BAYS: pg_panel(x, y)
[pg_panel(428, y, 45) for y in (UPY, MDY, LOY)]
BOW = 773; LIFT = 428; DECKY = (UPY, MDY, LOY); FRAME = (960, 700); GROUND = -2.3      # for iso_layers.py
if __name__ == '__main__': alone(sys.argv)
