"""NEPHTHYS IN 3D (a picture in update402, in the fight since update404): Aquarius's two-gun hull in view B, after her side view (art/hull_enemy_nephthys*.png) — two whole ships one
over the other, and nothing between them but the lift.
python3 tools/blender/iso_nephthys.py <out.png> <open|shut> [k 2] [samples 32]"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from iso_house import *
begin('aquarius', 12)
BAYS = [(x, y) for y in (UPY, LOY) for x in (128, 278, 473, 623)]
FIT = dict(zip(BAYS, ('piloting', 'weapons', 'shields', 'weapons', 'engines', 'oxygen', 'reactor', 'medbay')))
insides({UPY: [128, 278, 473, 623], LOY: [128, 278, 473, 623]}, [(773, UPY), (773, LOY)], 428, (UPY, MDY, LOY), FIT, low_ends=[(473, MDY)])
roof(104, 790); keel(104, 790, 165, 16); arm_roof(127, 790, 270); keel(104, 790, 375, 36); far(108, 60, 782, 172); far(108, 262, 782, 375)
E = ((136, 272), (288, 346), (358, 420), (482, 542), (554, 614), (632, 692), (704, 764)); L4 = ((136, 272), (288, 418), (482, 614), (632, 764))
aq_edges(E, 60); aq_edges(E, 375, False); aq_edges(L4, 166, False, True); aq_edges(L4, 268, True, True)
for x in (128, 278, 428, 473, 623, 773): aq_brass(x, 53); aq_brass(x, 383); aq_brass(x, 170, 18, 14); aq_brass(x, 264, 18, 14)
for x in (203, 698): slit(x, 51.4, 18, 2.6, F - 4)
slit(353, 263, 18, 2.6, F - 3); slit(698, 263, 18, 2.6, F - 3)
for d in (F + 25, B - 22): ribbed(262, 788, 32, d, 5.2, 10)
for d in (F + 24, B - 20): ribbed(122, 422, 253, d, 4.6, 10); ribbed(480, 788, 253, d, 4.6, 10)
for a, b in ((276, 306), (402, 498), (596, 650), (746, 782)): prism([(a, 36), (a + 3, 29.5), (b - 3, 29.5), (b, 36)], -30, 21, N.JASNA, 1.6); prism([(a + 5, 31), (a + 7, 27.8), (b - 7, 27.8), (b - 5, 31)], -23, 14, N.SZARA, 1.2)
for i, (a, b) in enumerate(((132, 196), (214, 270), (290, 346), (364, 414), (494, 550), (568, 624), (644, 700), (718, 776))): prism([(a, 256), (a + 3, 250.5), (b - 3, 250.5), (b, 256)], -29, 22, (N.JASNA, N.SZARA)[i % 2], 1.4); box(a + 12, 249, b - 12, 252, -10, 3, N.CIEMNA, .8)
# ── the trunk between them: plated on both sides, pipes down its corners ──
for a, b in ((417, 427), (474, 484)): box(a, 176, b, 262, F + 2, B - 2, N.STAL, 1.6)
for x, s in ((417, -1), (484, 1)): pr([(x + s * 7, 178), (x - s * 7, 178), (x - s * 7, 262), (x + s * 7, 262), (x - s * 1, 246), (x - s * 1, 194)], -3, 3, N.JASNA, 1.4); [ribbed_v(x + s * 5, 182, 258, d, 3.6) for d in (F + 12, B - 14)]; [box(min(x, x + s * 3), 192 + i * 22, max(x, x + s * 3), 206 + i * 22, -34, 24, N.JASNA if i % 2 else N.SZARA, 1.2) for i in range(3)]
# ── her keel, her sterns, her back ──
for a in (142, 400, 660): aq_legs(a, 375)
for a, b in ((252, 330), (346, 394), (510, 588), (604, 654)): ribbed(a, b, 399, F + 4, 8.4, 9)
pr([(326, 390), (336, 385), (350, 385), (356, 390), (352, 411), (330, 411)], -4, 6, N.SZARA, 1.8); pr([(584, 390), (594, 385), (608, 385), (614, 390), (610, 411), (588, 411)], -4, 6, N.JASNA, 1.8)
for y0, y1 in ((42, 181), (250, 408)): prism([(96, y0), (128, y0), (128, y1), (100, y1), (88, y1 - 20), (88, y0 + 20)], F, B, N.CIEMNA, 1.8)
for cy in (109, 325): aq_drive(cy)
aq_bridge(); [aq_socket(x) for x in (353, 548, 698)]; GUN = (698, -4); [aq_gun(x) for x in ((698,) if 'LAYERS' in globals() else (548, 698))]      # the game puts one gun into either socket
aq_dome(773, UPY, 38, 181); aq_dome(773, LOY, 252, 408)
for i, (x, y) in enumerate(BAYS): aq_panel(x, y, teal=(i + i // 4) % 2 == 1)
[aq_panel(428, y, 45) for y in (UPY, MDY, LOY)]
BOW = 773; LIFT = 428; DECKY = (UPY, MDY, LOY); FRAME = (960, 700); GROUND = -2.3      # for iso_layers.py
if __name__ == '__main__': alone(sys.argv)
