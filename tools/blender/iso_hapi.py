"""HAPI IN 3D (update407): Terra's hauler in view B, after her side view (art/hull_hauler*.png) — Bastet's bigger sister: two decks of four bays in one long
box, a wedge for a bow over both, and what will not go into her hold strapped under her keel.
python3 tools/blender/iso_hapi.py <out.png> <open|shut> [k 2] [samples 32]"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from iso_house import *
begin('terra', 24)
LO = MDY; BAYS = [(x, y) for y in (UPY, LO) for x in (128, 323, 473, 623)]
FIT = dict(zip(BAYS, ('piloting', 'oxygen', 'reactor', 'hold', 'engines', 'weapons', 'hold', 'hold')))
insides({UPY: [128, 323, 473, 623], LO: [128, 323, 473, 623]}, [(773, UPY), (773, LO)], 278, (UPY, LO), FIT)
roof(104, 790); keel(104, 790, 270); far(108, 60, 782, 270)
tr_edges(((138, 270), (286, 316), (332, 464), (482, 614), (632, 762)), 60, lamp=(0, 3))
for x in (128, 278, 323, 473, 623, 773): tr_clamp(x, 60)
tr_stern(128, 42, 298); tr_drive(103, 0); tr_drive(214, 0); tr_cowl(128, 42); tr_heel(128, 270)
# ── her back ──
tr_bridge(203); [tr_socket(x) for x in (398, 548, 698)]; tr_gun(698); GUN = (698, -4); tr_back(284, 340); tr_back(456, 490); tr_back(606, 640); tr_back(750, 786)
for d in (F + 22, B - 20): ribbed(274, 350, 34, d, 3.4, 14); ribbed(446, 500, 34, d, 3.4, 14); ribbed(596, 650, 34, d, 3.4, 14); ribbed(740, 786, 34, d, 3.4, 14)
tr_prow(773, [UPY, LO], 298, 106)
# ── the keel: her legs, and three crates in straps between them ──
for a in (138, 640): tr_legs(a, 270, 90)
for i, (a, m) in enumerate(((256, N.POMAR), (380, N.JASNA), (504, N.POMAR))):
    box(a, 286, a + 112, 322, F + 4, B - 4, m, 2.4); [box(a + 7 + q * 12, 289, a + 11 + q * 12, 319, F + 2, F + 5, m, 1.0) for q in range(9)]; [box(a + q, 276, a + q + 9, 325, F + .5, B - .5, N.CIEMNA, 1.4) for q in (18, 85)]; slit(a + 56, 304, 26, 7, F + 1.4); pr(cham(a + 14, 272, a + 98, 284, 3), 0, 4, N.STAL, 1.2)
for i, (x, y) in enumerate(BAYS): tr_panel(x, y, kind=i)
[tr_panel(278, y, 45) for y in (UPY, LO)]
BOW = 773; LIFT = 278; DECKY = (UPY, LO)                             # for iso_layers.py
if __name__ == '__main__': alone(sys.argv)
