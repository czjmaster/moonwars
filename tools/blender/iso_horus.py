"""HORUS IN 3D (update407): Aquarius's frigate in view B, after her side view (art/hull_frigate*.png) — three whole decks of three bays, two lifts, three round drives one over
the other, and one great visor for a bow over all of them.
python3 tools/blender/iso_horus.py <out.png> <open|shut> [k 2] [samples 32]"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from iso_house import *
begin('aquarius', 27)
XS = [128, 323, 518]; BAYS = [(x, y) for y in (UPY, MDY, LOY) for x in XS]; ALLD = (UPY, MDY, LOY)
FIT = dict(zip(BAYS, ('piloting', 'reactor', 'hold', 'medbay', 'oxygen', 'hold', 'engines', 'weapons', 'shields'))); FIT = {k: v for k, v in FIT.items() if v != 'hold'}
insides({y: XS for y in ALLD}, [(668, y) for y in ALLD], (278, 473), ALLD, FIT)
roof(104, 685); keel(104, 685, 375, 36); far(108, 60, 677, 375)
E = ((140, 206), (212, 268), (334, 392), (404, 462), (528, 586), (598, 656)); aq_edges(E, 60); aq_edges(E, 375, False)
for x in (128, 278, 323, 473, 518, 668): aq_brass(x, 53); aq_brass(x, 383); [aq_brass(x, y, 15, 13) for y in (163, 268)]
for x in (300, 495): slit(x, 51.4, 18, 2.6, F - 4)
for d in (F + 25, B - 22): ribbed(262, 680, 32, d, 5.2, 10)
for a, b in ((276, 350), (446, 545), (641, 676)): prism([(a, 36), (a + 3, 29.5), (b - 3, 29.5), (b, 36)], -30, 21, N.JASNA, 1.6); prism([(a + 5, 31), (a + 7, 27.8), (b - 7, 27.8), (b - 5, 31)], -23, 14, N.SZARA, 1.2)
for x in range(284, 344, 12): box(x, 27.4, x + 6, 34, -20, 11, N.CIEMNA if x % 24 else N.STAL, 1.0)
# ── the keel, the stern with its three drives, her back, the visor ──
for a in (142, 548): aq_legs(a, 375)
pr([(338, 390), (354, 384), (442, 384), (458, 390), (448, 412), (348, 412)], -4, 7, N.JASNA, 2.0); pr(cham(364, 391, 432, 406, 4), 6, 10, N.STAL, 1.4); slit(398, 398, 26, 3, F - 9.6)
for a, b in ((254, 332), (464, 540)): ribbed(a, b, 399, F + 4, 8.4, 9)
prism([(96, 42), (128, 42), (128, 400), (100, 400), (88, 380), (88, 62)], F, B, N.CIEMNA, 1.8); [aq_drive(cy) for cy in (107, 219, 331)]
aq_bridge(); [aq_socket(x) for x in (398, 593)]; aq_gun(593); GUN = (593, -4)
aq_dome(668, ALLD, 38, 408)
for i, (x, y) in enumerate(BAYS): aq_panel(x, y, teal=i % 2 == 1)
[aq_panel(x, y, 45) for x in (278, 473) for y in ALLD]
BOW = 668; LIFT = (278, 473); DECKY = ALLD; FRAME = (960, 700); GROUND = -2.3      # for iso_layers.py
if __name__ == '__main__': alone(sys.argv)
