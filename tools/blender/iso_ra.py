"""RA IN 3D (a picture in update401, in the fight since update402): the first hull of three decks in view B, after her side view (art/hull_enemy_ra*.png)
— Aquarius's navy and teal steel, brass corners, ribbed pipes, cyan slits, a round bow on either arm and nothing between them; out of the parts of
her house (iso_house.py). The pictures the game draws her from: HULL=ra python3 tools/blender/iso_layers.py <dir>, then HULL=ra python3
tools/blender/iso_to_game.py <dir>.
python3 tools/blender/iso_ra.py <out.png> <open|shut> [k 2] [samples 32]: a picture of her alone."""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from iso_house import *
begin('aquarius', 11)
BAYS = [(128, UPY), (323, UPY), (473, UPY), (128, MDY), (128, LOY), (323, LOY), (473, LOY)]; FIT = dict(zip(BAYS, ('piloting', 'weapons', 'shields', 'medbay', 'engines', 'reactor', 'oxygen')))
insides({UPY: [128, 323, 473], MDY: [128], LOY: [128, 323, 473]}, [(623, UPY), (623, LOY)], 278, (UPY, MDY, LOY), FIT, low_ends=[(323, MDY)])
# ── the arms: a roof, a keel, her sides ──
roof(104, 640); keel(326, 640, 165, 15); arm_roof(327, 640, 270); keel(104, 640, 375, 36); far(108, 60, 330, 375); far(326, 60, 632, 172); far(326, 262, 632, 375)
box(325.6, 168, 334, 268, F, B, N.STAL, 1.4); slit(330, 218, 2.4, 46, F - .4); [box(333, 186 + i * 22, 336.4, 200 + i * 22, -34 + (i % 2) * 6, 24, N.JASNA if i % 2 else N.SZARA, 1.2) for i in range(3)]; ribbed(327, 340, 176, F + 16, 5, 6)      # the bare side of the trunk
E = ((140, 268), (334, 392), (404, 462), (484, 542), (554, 612)); aq_edges(E, 60); aq_edges(E, 375, False); aq_edges(E[1:], 166, False, True); aq_edges(E[1:], 268, True, True)
for x in (128, 278, 323, 473, 623):
    aq_brass(x, 53); aq_brass(x, 383)
    if x > 300: aq_brass(x, 170, 18, 14); aq_brass(x, 264, 18, 14)
for y in (163, 268): aq_brass(128, y, 16, 14)
for x in (203, 548): slit(x, 51.4, 18, 2.6, F - 4)
for d in (F + 25, B - 22): ribbed(262, 636, 32, d, 5.2, 10)
for a, b in ((336, 352), (446, 500), (596, 632)): prism([(a, 36), (a + 3, 29.5), (b - 3, 29.5), (b, 36)], -30, 21, N.JASNA, 1.6); prism([(a + 5, 31), (a + 7, 27.8), (b - 7, 27.8), (b - 5, 31)], -23, 14, N.SZARA, 1.2)
for x in range(276, 332, 11): box(x, 28.5, x + 6, 36, -26, 17, N.CIEMNA if x % 2 else N.STAL, 1.0)
for d in (F + 24, B - 20): ribbed(340, 636, 253, d, 4.6, 10)                                                                 # …and on the lower arm's back, seen between the two
for i, (a, b) in enumerate(((346, 402), (424, 480), (502, 558), (580, 626))): prism([(a, 256), (a + 3, 250.5), (b - 3, 250.5), (b, 256)], -29, 22, (N.JASNA, N.SZARA)[i % 2], 1.4); box(a + 12, 249, b - 12, 252, -10, 3, N.CIEMNA, .8)
slit(452, 263, 18, 2.6, F - 3)
# ── the keel, the stern, her back, her bows ──
for a in (142, 496): aq_legs(a, 375)
pr([(330, 390), (346, 384), (424, 384), (440, 390), (430, 412), (340, 412)], -4, 7, N.JASNA, 2.0); pr(cham(356, 391, 414, 406, 4), 6, 10, N.STAL, 1.4); slit(385, 398, 26, 3, F - 9.6)
for a, b in ((252, 326), (444, 492)): ribbed(a, b, 399, F + 4, 8.4, 9)
prism([(96, 42), (128, 42), (128, 400), (100, 400), (88, 380), (88, 62)], F, B, N.CIEMNA, 1.8); [aq_drive(cy) for cy in (107, 219, 331)]
aq_bridge(); [aq_socket(x) for x in (398, 548)]; aq_gun(548); GUN = (548, -4)
aq_dome(623, UPY, 38, 181); aq_dome(623, LOY, 252, 408)
for i, (x, y) in enumerate(BAYS): aq_panel(x, y, teal=i in (1, 3, 5))
[aq_panel(278, y, 45) for y in (UPY, MDY, LOY)]
AT = [(323, UPY), (473, UPY), (323, LOY), (473, LOY)]; BOW = 623; DECKY = (UPY, MDY, LOY); FRAME = (960, 700); GROUND = -2.3      # for iso_layers.py
if __name__ == '__main__': alone(sys.argv)
