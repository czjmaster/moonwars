"""OSIRIS IN 3D (update407): Phoenix's warship in view B, after her side view (art/hull_osiris*.png) but without its blades — three decks and three drives, the
middle one half as long: between her two visor bows there is nothing but pipes.
python3 tools/blender/iso_osiris.py <out.png> <open|shut> [k 2] [samples 32]"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from iso_house import *
begin('phoenix', 14)
BAYS = [(128, UPY), (278, UPY), (473, UPY), (623, UPY), (128, MDY), (278, MDY), (128, LOY), (278, LOY), (473, LOY), (623, LOY)]
FIT = dict(zip(BAYS, ('piloting', 'weapons', 'hold', 'weapons', 'engines', 'hold', 'reactor', 'oxygen', 'hold', 'hold')))
insides({UPY: [128, 278, 473, 623], MDY: [128, 278], LOY: [128, 278, 473, 623]}, [(773, UPY), (773, LOY)], 428, (UPY, MDY, LOY), FIT, low_ends=[(473, MDY)])
roof(104, 790); keel(476, 790, 165, 16); arm_roof(476, 790, LOY); keel(104, 790, 375); far(108, 60, 782, 172); far(108, 165, 480, 277); far(108, 270, 782, 375)
for a, b in ((136, 272), (286, 420), (436, 466), (482, 614), (632, 764)): px_edge(a, b, 60); px_edge(a, b, 375, False)
for a, b in ((482, 614), (632, 764)): px_edge(a, b, 167, False); px_edge(a, b, LOY)
for a, b in ((146, 262), (298, 408), (494, 602), (644, 752)): px_shield(a, b, 60)
for a, b in ((240, 332), (590, 660), (740, 784)): px_shield(a, b, 376, False, b - a > 60)
for x in (128, 278, 428, 473, 623, 773): px_claw(x, 60)
for x in (128, 473, 773): px_claw(x, 376, False)
for a, b in ((276, 308), (396, 500), (594, 650), (742, 786)): px_ridge(a, b)
for d in (-40, 30): ribbed(262, 788, 34, d, 2.8, 26)
for i, (a, b) in enumerate(((494, 550), (568, 624), (644, 700), (718, 776))): prism([(a, 258), (a + 3, 253), (b - 3, 253), (b, 258)], -29, 22, (N.JASNA, N.POMAR)[i % 2], 1.4)
# ── the bare end of the middle deck: a plated wall, pipes from the upper bow to the lower round the gap ──
box(474, 178, 490, 262, F, B, N.STAL, 1.8); pr([(476, 182), (496, 182), (488, 194), (488, 246), (496, 258), (476, 258)], -1, 4, N.JASNA, 1.6); [box(489, 190 + i * 24, 493, 206 + i * 24, -34, 24, N.POMAR if i % 2 else N.CIEMNA, 1.2) for i in range(3)]
for d in (F + 10, B - 14): elbow([(570, 188, d), (530, 188, d), (516, 196, d), (512, 208, d), (512, 232, d), (518, 244, d), (534, 250, d), (570, 250, d)], 6.0, N.LUFA); [tube((q, 188, d), (q + 8, 188, d), 8, N.STAL, n=26, bev=1) for q in (536, 554)]
for a in (150, 340, 660): px_legs(a, 375)
px_vent(466, 375); px_vent(532, 375)
px_stern((108, 215, 322), 42, 403); px_bridge(); [px_socket(x) for x in (353, 548, 698)]; px_gun(698); GUN = (698, -4)
hollow(773, 42, 181, [UPY]); px_visor(773, 42, 181, 92, .5); hollow(773, 256, 404, [LOY]); px_visor(773, 256, 404, 92, .5); port(862, 107); port(862, 324)
for x, y in BAYS: px_panel(x, y)
[px_panel(428, y, 45) for y in (UPY, MDY, LOY)]
BOW = 773; LIFT = 428; DECKY = (UPY, MDY, LOY); FRAME = (960, 700); GROUND = -2.3      # for iso_layers.py
if __name__ == '__main__': alone(sys.argv)
