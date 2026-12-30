"""SOBEK IN 3D (a picture in update402, in the fight since update404): Phoenix's gunship in view B, after her side view (art/hull_enemy_gunship*.png) — Anubis's big sister: a bay
more on the upper deck, a long lower jaw under it, two guns.
python3 tools/blender/iso_sobek.py <out.png> <open|shut> [k 2] [samples 32]"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from iso_house import *
begin('phoenix', 9)
LO = MDY
FIT = dict(zip([(128, UPY), (323, UPY), (473, UPY), (623, UPY), (128, LO), (323, LO), (473, LO)], ('piloting', 'weapons', 'oxygen', 'shields', 'engines', 'reactor', 'weapons')))
insides({UPY: [128, 323, 473, 623], LO: [128, 323, 473]}, [(773, UPY), (623, LO)], 278, (UPY, LO), FIT)
# ── roof, keel, sides ──
roof(104, 790); keel(104, 640, 270); keel(630, 790, 165, 15); far(108, 60, 782, 172); far(108, 165, 632, 270)
for a, b in ((136, 272), (286, 316), (332, 464), (482, 614), (632, 764)): px_edge(a, b, 60)
for a, b in ((136, 272), (286, 316), (332, 464), (482, 614)): px_edge(a, b, 270, False)
px_edge(640, 764, 167, False)
for x in (128, 278, 323, 473, 623, 773): px_claw(x, 60)
for x in (128, 278, 323, 473, 623): px_claw(x, 271, False)
for x in (203, 398, 548, 698): slit(x, 51.6, 20, 2.6, F - 4)
for a, b in ((330, 352), (446, 500), (596, 650), (746, 778)): box(a, 30.5, b, 35, -34, 24, N.JASNA, 1.2); box(a + 4, 28.8, b - 4, 33, -28, 18, N.CIEMNA, 1.0)
for x in range(268, 330, 9): box(x, 29.5, x + 4.6, 35, -30, 20, N.CIEMNA, .8)
for d in (-40, 30): ribbed(262, 786, 34, d, 2.6, 26)
for a in (150, 482): px_legs(a, 270)
for a in (262, 402): px_vent(a, 270)
pr([(341, 272), (404, 272), (392, 285), (346, 285)], 3, 7, N.POMAR, 1.4); slit(363, 296, 16, 3, F - 1)
px_stern((108, 220), 42, 298); px_bridge(); [px_socket(x) for x in (398, 548, 698)]; GUN = (698, -4); [px_gun(x) for x in ((698,) if 'LAYERS' in globals() else (548, 698))]      # the game puts one gun into either socket
# ── the upper bow: a blunt wedge and its fangs ──
nr = lambda o: narrow(o, 790, 870, .42)
hollow(773, 42, 176, [UPY]); nr(prism([(791, 43), (818, 46), (848, 70), (860, 98), (860, 122), (844, 152), (822, 176), (791, 176)], F, B, N.STAL, 3.0)); port(872, 107)
for a, b in ((F - 4, F), (B, B + 4)): s = -1 if a < 0 else 1; nr(prism([(778, 60), (812, 60), (840, 80), (847, 96), (847, 126), (826, 160), (778, 160)], a, b, N.JASNA, 1.8)); nr(prism([(786, 69), (808, 69), (824, 82), (786, 82)], a + 3 * s, b + 3 * s, N.STAL, 1.0)); nr(prism([(840, 102), (846, 106), (846, 126), (822, 154), (806, 154), (836, 122)], a + 3 * s, b + 3 * s, N.POMAR, 1.4)); [nr(prism([(786 + q * 7, 128), (789.6 + q * 7, 128), (789.6 + q * 7, 150), (786 + q * 7, 150)], a + 3 * s, b + 3 * s, N.CIEMNA, .5)) for q in range(3)]
slit(802, 104, 18, 4, F - 3)
horns([(750, 50), (806, 42), (844, 56), (876, 88)], [7, 10, 9, 0], [5, 7, 6, 0], [-1, 0, 8, 16]); horns([(786, 82), (846, 74), (926, 95)], [10, 15, 0], [6, 9, 0], [-2, 5, 22]); horns([(868, 104), (846, 146), (792, 206)], [0, 16, 0], [0, 9, 0], [14, 3, -1])
# ── the lower jaw, a pipe in the gap over it ──
nl = lambda o: narrow(o, 640, 880, .5)
hollow(623, 162, 306, [LO]); nl(prism([(641, 262), (688, 262), (712, 246), (800, 246), (838, 262), (852, 282), (826, 302), (700, 308), (641, 308)], F + 3, B - 3, N.STAL, 2.6)); box(641, 172, 650, 264, F + 4, B - 4, N.STAL, 1.4)
for d in (F + 10, B - 12): elbow([(776, 183, d), (668, 183, d), (658, 190, d), (658, 246, d), (668, 254, d), (712, 254, d)], 5.4); [tube((q, 183, d), (q + 6, 183, d), 7.6, N.STAL, n=24, bev=.8) for q in (690, 730)]
for a, b in ((F - 1, F + 3), (B - 3, B + 1)): s = -1 if a < 0 else 1; nl(prism([(646, 268), (690, 268), (714, 254), (796, 254), (816, 266), (700, 272), (690, 284), (646, 284)], a + 3 * s, b + 3 * s, N.POMAR, 1.6)); nl(prism([(650, 288), (694, 288), (708, 277), (818, 272), (832, 283), (812, 296), (700, 302), (650, 302)], a, b, N.JASNA, 1.6)); [nl(box(720 + q * 9, 281, 725 + q * 9, 295, a + 3 * s, b + 3 * s, N.CIEMNA, .5)) for q in range(3)]
nl(box(716, 240, 790, 247, -36, 26, N.JASNA, 1.4)); nl(box(726, 238, 780, 243, -26, 16, N.CIEMNA, 1.0)); slit(668, 296, 16, 3, F - 1)
horns([(690, 262), (742, 246), (802, 250), (886, 278)], [7, 10, 11, 0], [5, 7, 7, 0], [-1, 0, 4, 20]); horns([(740, 306), (802, 296), (868, 272)], [9, 15, 0], [5, 9, 0], [-1, 3, 18])
for x, k in ((282, 1), (456, .92), (606, .86), (752, .78)): px_crest(x, k)
px_spurs(42, 164, 300)
for x, y in ((128, UPY), (323, UPY), (473, UPY), (623, UPY), (128, LO), (323, LO), (473, LO)): px_panel(x, y)
[px_panel(278, y, 45) for y in (UPY, LO)]
BOW = 773; DECKY = (UPY, LO)                                         # for iso_layers.py; her house has its sheet of modules from Anubis
if __name__ == '__main__': alone(sys.argv)
