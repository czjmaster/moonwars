"""HATHOR IN 3D (a picture in update402, in the fight since update404): Pegasus's long hull in view B, after her side view (art/hull_enemy_hathor*.png) — four bays over two, and a boom
as long as she is under the gap.
python3 tools/blender/iso_hathor.py <out.png> <open|shut> [k 2] [samples 32]"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from iso_house import *
begin('pegasus', 6)
LO = MDY; BAYS = [(128, UPY), (278, UPY), (473, UPY), (623, UPY), (128, LO), (278, LO)]
FIT = dict(zip(BAYS, ('piloting', 'weapons', 'shields', 'reactor', 'engines', 'oxygen')))
insides({UPY: [128, 278, 473, 623], LO: [128, 278]}, [(773, UPY)], 428, (UPY, LO), FIT, low_ends=[(473, LO)])
roof(104, 790, m=N.JASNA); keel(104, 482, 270); keel(480, 790, 165, 16, N.JASNA); far(108, 60, 782, 172); far(108, 165, 480, 270)
pg_edges(((136, 272), (282, 340), (344, 420), (434, 468), (478, 560), (566, 618), (628, 700), (706, 768)), 60, lamp=(0, 4)); pg_edges(((414, 474),), 270, False); pg_edges(((490, 600), (606, 690), (696, 764)), 167, False, lamp=(1,))
for a, b in ((270, 308), (396, 506), (592, 654), (742, 786)):
    for d in (F + 24, B - 22): ribbed(a, b, 32, d, 4.6, 16)
    prism([(a + 4, 36), (a + 7, 29.5), (b - 7, 29.5), (b - 4, 36)], -26, 18, N.STAL, 1.6); prism([(a + 11, 31), (a + 13, 28), (b - 13, 28), (b - 11, 31)], -18, 10, N.SZARA, 1.0)
for a in (150, 296): pg_legs(a, 270)
pg_vent(420, 270, 60)
pg_stern(44, 300); [pg_drive(cy, up) for cy, up in ((108, True), (222, False))]; pr(cham(88, 160, 128, 172, 3), -3, 4, N.JASNA, 1.4)
pg_bridge(); [pg_socket(x) for x in (353, 548, 698)]; pg_gun(698); GUN = (698, -4)
hollow(773, 42, 181, [UPY]); pg_beak(773, 43, 178, long=8)
# ── the bare side of the trunk, the pipe that goes round the gap, the boom under it ──
box(476, 180, 492, 272, F, B, N.STAL, 1.8); pr([(478, 184), (498, 184), (490, 196), (490, 256), (500, 272), (478, 272)], -1, 4, N.JASNA, 1.6); [box(491, 190 + i * 26, 495, 208 + i * 26, -34, 24, N.JASNA if i % 2 else N.SZARA, 1.2) for i in range(3)]
for d in (F + 10, B - 14): elbow([(560, 187, d), (524, 187, d), (510, 196, d), (506, 212, d), (506, 240, d), (512, 254, d), (528, 261, d), (770, 261, d)], 6.4); [tube((q, 261, d), (q + 9, 261, d), 8.6, N.STAL, n=26, bev=1) for q in (560, 640, 720)]
beam(480, 790, [(F + 2, 274), (F, 282), (F + 1, 302), (F + 12, 309), (B - 12, 309), (B - 1, 302), (B, 282), (B - 2, 274), (B - 12, 270), (F + 12, 270)], N.STAL, 1.8)
for i, (a, b) in enumerate(((486, 520), (526, 618), (624, 716), (722, 784))): pr([(a, 277), (b, 277), (b - 5, 296), (a + 5, 296)], -2, 3, N.JASNA if i % 2 else N.STAL, 1.5); slit((a + b) / 2, 286, 26 if i else 4, 3.4 if i else 12, F - 3); pr(cham(a + 4, 299, b - 4, 306, 2), -3, 1, N.SZARA, 1.0)
for a, b in ((540, 610), (650, 712)): box(a, 266.6, b, 271, -22, 14, N.JASNA, 1.4)
pg_beak(764, 250, 312, low=True, long=-10)
for x, y in BAYS: pg_panel(x, y)
[pg_panel(428, y, 45) for y in (UPY, LO)]
BOW = 773; LIFT = 428; DECKY = (UPY, LO)                             # for iso_layers.py; the modules of her house are on Set's sheet
if __name__ == '__main__': alone(sys.argv)
