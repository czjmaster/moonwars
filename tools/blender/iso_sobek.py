"""SOBEK IN 3D (a picture in update402, in the fight since update404): Phoenix's gunship in view B, after her side view (art/hull_enemy_gunship*.png) — Anubis's big sister: a bay
more on the upper deck, a long lower jaw under it, two guns; without her blades since update407.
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
for a, b in ((146, 262), (344, 452), (494, 602), (644, 752)): px_shield(a, b, 60)
px_shield(262, 340, 271, False); px_shield(652, 752, 167, False)
for x in (128, 278, 323, 473, 623, 773): px_claw(x, 60)
for x in (128, 473): px_claw(x, 271, False)
px_ridge(444, 502); px_ridge(594, 652); px_ridge(742, 782)
for x in range(284, 340, 9): box(x, 29.5, x + 4.6, 35, -30, 20, N.CIEMNA, .8)
for d in (-40, 30): ribbed(262, 786, 34, d, 2.8, 26)
for a in (150, 482): px_legs(a, 270)
for a in (344, 408): px_vent(a, 270)
px_stern((108, 220), 42, 298); px_bridge(); [px_socket(x) for x in (398, 548, 698)]; GUN = (698, -4); [px_gun(x) for x in ((698,) if 'LAYERS' in globals() else (548, 698))]      # the game puts one gun into either socket
# ── the upper bow: a visor over the hatch, a ring in it ──
hollow(773, 42, 176, [UPY]); px_visor(773, 42, 177, 108); port(878, 104)
# ── the lower jaw: the long gun deck of hers, armoured in red; a pipe in the gap over it ──
nl = lambda o: narrow(o, 640, 880, .5)
hollow(623, 162, 306, [LO]); nl(prism([(641, 262), (688, 262), (712, 246), (800, 246), (838, 262), (852, 282), (826, 302), (700, 308), (641, 308)], F + 3, B - 3, N.STAL, 2.6)); box(641, 172, 650, 264, F + 4, B - 4, N.STAL, 1.4)
for d in (F + 10, B - 12): elbow([(776, 183, d), (668, 183, d), (658, 190, d), (658, 246, d), (668, 254, d), (712, 254, d)], 5.4); [tube((q, 183, d), (q + 6, 183, d), 7.6, N.STAL, n=24, bev=.8) for q in (690, 730)]
for a, b in ((F - 1, F + 3), (B - 3, B + 1)):
    s = -1 if a < 0 else 1; o_ = lambda e: (a - (e if s < 0 else 0), b + (e if s > 0 else 0))
    nl(prism([(646, 266), (690, 266), (714, 250), (800, 250), (842, 268), (856, 281), (830, 281), (796, 268), (716, 268), (694, 281), (646, 281)], *o_(4), N.POMAR, 2.0)); nl(prism([(646, 306), (704, 306), (826, 301), (857, 285), (830, 285), (802, 292), (700, 296), (646, 296)], *o_(4), N.POMAR, 2.0)); nl(prism([(650, 283), (828, 283), (800, 290), (698, 294), (650, 294)], a, b, N.JASNA, 1.4)); [nl(box(700 + q * 9, 284, 705 + q * 9, 291, *o_(2), N.CIEMNA, .5)) for q in range(6)]; nl(prism([(724, 255), (792, 255), (812, 263), (716, 263)], *o_(6), N.JASNA, .8))
nl(box(716, 240, 790, 247, -36, 26, N.JASNA, 1.4)); nl(box(726, 238, 780, 243, -26, 16, N.CIEMNA, 1.0)); [nl(box(734, 237, 772, 239.4, d - 1, d + 1, N.LAMPA, .3)) for d in (-14, -5, 4)]; slit(672, 289, 20, 3, F - 1)
for x, y in ((128, UPY), (323, UPY), (473, UPY), (623, UPY), (128, LO), (323, LO), (473, LO)): px_panel(x, y)
[px_panel(278, y, 45) for y in (UPY, LO)]
BOW = 773; DECKY = (UPY, LO)                                         # for iso_layers.py; her house has its sheet of modules from Anubis
if __name__ == '__main__': alone(sys.argv)
