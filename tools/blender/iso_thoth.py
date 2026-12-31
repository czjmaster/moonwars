"""THOTH IN 3D (update407): an Aquarius three-decker in view B, after her side view (art/hull_thoth*.png) — two long decks that start further ahead, each with a
drive of its own and a round bow, and between them the middle one, that reaches back past both and ends in a blunt plated block.
python3 tools/blender/iso_thoth.py <out.png> <open|shut> [k 2] [samples 32]"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from iso_house import *
begin('aquarius', 13)
BAYS = [(278, UPY), (473, UPY), (623, UPY), (128, MDY), (278, MDY), (278, LOY), (473, LOY), (623, LOY)]
FIT = dict(zip(BAYS, ('piloting', 'hold', 'weapons', 'engines', 'hold', 'reactor', 'oxygen', 'medbay')))
insides({UPY: [278, 473, 623], MDY: [128, 278], LOY: [278, 473, 623]}, [(773, UPY), (773, LOY)], 428, (UPY, MDY, LOY), FIT, low_ends=[(473, MDY)])
roof(254, 790); arm_roof(104, 282, MDY); keel(476, 790, 165, 16); keel(104, 282, 270, 20); arm_roof(476, 790, 270); keel(254, 790, 375, 36); far(258, 60, 782, 172); far(108, 165, 480, 277); far(258, 262, 782, 375)
E = ((288, 346), (358, 420), (482, 542), (554, 614), (632, 692), (704, 764)); L4 = ((482, 614), (632, 764))
aq_edges(E, 60); aq_edges(E, 375, False); aq_edges(L4, 166, False, True); aq_edges(L4, 268, True, True); aq_edges(((136, 200), (208, 270)), MDY, True, True); aq_edges(((136, 200), (208, 270)), 270, False, True)
for x in (278, 428, 473, 623, 773): aq_brass(x, 53); aq_brass(x, 383)
for x in (473, 623, 773): aq_brass(x, 170, 18, 14); aq_brass(x, 264, 18, 14)
for x in (128, 278): aq_brass(x, 160); aq_brass(x, 277)
for x in (353, 698): slit(x, 51.4, 18, 2.6, F - 4)
for d in (F + 25, B - 22): ribbed(396, 788, 32, d, 5.2, 10)
for d in (F + 24, B - 20): ribbed(482, 788, 253, d, 4.6, 10); ribbed(124, 250, 148, d, 4.6, 10)
for a, b in ((402, 498), (596, 650), (746, 782)): prism([(a, 36), (a + 3, 29.5), (b - 3, 29.5), (b, 36)], -30, 21, N.JASNA, 1.6); prism([(a + 5, 31), (a + 7, 27.8), (b - 7, 27.8), (b - 5, 31)], -23, 14, N.SZARA, 1.2)
for i, (a, b) in enumerate(((494, 550), (568, 624), (644, 700), (718, 776))): prism([(a, 256), (a + 3, 250.5), (b - 3, 250.5), (b, 256)], -29, 22, (N.JASNA, N.SZARA)[i % 2], 1.4); box(a + 12, 249, b - 12, 252, -10, 3, N.CIEMNA, .8)
# ── the bare end of the middle deck, plated, pipes down its corners ──
box(474, 176, 484, 262, F + 2, B - 2, N.STAL, 1.6); pr([(491, 178), (477, 178), (477, 262), (491, 262), (483, 246), (483, 194)], -3, 3, N.JASNA, 1.4); [ribbed_v(489, 182, 258, d, 3.6) for d in (F + 12, B - 14)]; [box(484, 192 + i * 22, 487, 206 + i * 22, -34, 24, N.JASNA if i % 2 else N.SZARA, 1.2) for i in range(3)]
# ── the block she ends in: a blunt face of plates, bolts all round, two vents ──
prism([(128, 152), (104, 152), (92, 168), (90, 214), (92, 262), (104, 286), (128, 286)], F, B, N.STAL, 3.0); pr([(124, 158), (106, 158), (97, 171), (97, 258), (106, 280), (124, 280)], 0, 4, N.JASNA, 1.8); nit([(110, 168), (102, 182), (102, 246), (110, 270), (119, 219)], F - 4.4, 1.8, N.SZARA); [box(87, 176 + i * 17, 91, 187 + i * 17, -34, 24, N.CIEMNA if i % 2 else N.SZARA, 1.2) for i in range(5)]; [slit(112, 200 + i * 38, 3.4, 20, F - 4) for i in range(2)]
# ── the sterns with the drives, a bay further ahead ──
def aft():
    for y0, y1 in ((42, 148), (289, 408)): prism([(96, y0), (128, y0), (128, y1), (100, y1), (88, y1 - 20), (88, y0 + 20)], F, B, N.CIEMNA, 1.8)
    for cy in (103, 331): aq_drive(cy)
shifted(aft, 150)
for a in (292, 660): aq_legs(a, 375)
for a, b in ((402, 480), (510, 588), (604, 654)): ribbed(a, b, 399, F + 4, 8.4, 9)
pr([(484, 390), (494, 385), (508, 385), (514, 390), (510, 411), (488, 411)], -4, 6, N.SZARA, 1.8)
shifted(aq_bridge, 150); [aq_socket(x) for x in (548, 698)]; GUN = (698, -4); aq_gun(698); aq_dome(773, UPY, 38, 181); aq_dome(773, LOY, 252, 408)
for i, (x, y) in enumerate(BAYS): aq_panel(x, y, teal=i % 2 == 0)
[aq_panel(428, y, 45) for y in (UPY, MDY, LOY)]
BOW = 773; LIFT = 428; DECKY = (UPY, MDY, LOY); FRAME = (960, 700); GROUND = -2.3      # for iso_layers.py
if __name__ == '__main__': alone(sys.argv)
