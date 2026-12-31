"""TEFNUT IN 3D (update407): Pegasus's carrier in view B, after her side view (art/hull_enemy_tefnut*.png) — bright plates, three decks, two hangars side by side on the lowest, two heads
with blue blades and a bare wall with its pipes between them, a high bridge set forward.
python3 tools/blender/iso_tefnut.py <out.png> <open|shut> [k 2] [samples 32]"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from iso_house import *
begin('pegasus', 8)
YOURS = globals().get('YOURS', False)                               # as the yard sells her (iso_tefnutb.py): one hangar, two free bays where the second one was
BAYS = [(278, UPY), (473, UPY), (623, UPY), (128, MDY), (278, MDY), (473, MDY), (623, MDY), (128, LOY), (473, LOY)] + ([(623, LOY)] if YOURS else []); WIDE = [(128, LOY)] + ([] if YOURS else [(473, LOY)])
FIT = dict(zip(BAYS, ('piloting', 'weapons', 'shields', 'engines', 'reactor', 'oxygen', 'medbay', 'hangar', *(() if YOURS else ('hangar',)))))
insides({UPY: [278, 473, 623], MDY: [128, 278, 473, 623], LOY: [x for x, y in BAYS if y == LOY]}, [(773, UPY), (773, MDY), (773, LOY)], 428, (UPY, MDY, LOY), FIT, hangars=WIDE)
roof(254, 790, m=N.JASNA); arm_roof(104, 282, MDY, N.JASNA); keel(104, 790, 375); far(258, 60, 782, 172); far(108, 165, 782, 375)
pg_edges(((286, 340), (344, 420), (434, 468), (478, 560), (566, 618), (628, 700), (706, 768)), 60, lamp=(0, 5)); pg_edges(((136, 268),), MDY, lamp=(0,)); pg_edges(((264, 326), (330, 420), (434, 486), (560, 640)), 375, False, lamp=(1, 3))
for a, b in ((420, 506), (592, 654), (742, 786)):
    for d in (F + 24, B - 22): ribbed(a, b, 32, d, 4.6, 16)
    prism([(a + 4, 36), (a + 7, 29.5), (b - 7, 29.5), (b - 4, 36)], -26, 18, N.STAL, 1.6); prism([(a + 11, 31), (a + 13, 28), (b - 13, 28), (b - 11, 31)], -18, 10, N.SZARA, 1.0)
for a in (152, 340, 646): pg_legs(a, 375)
pg_vent(270, 375); pg_vent(470, 375, 70); pg_vent(560, 375)
pg_step(278, MDY); pg_stern(150, 405); [pg_drive(cy, up) for cy, up in ((213, True), (327, False))]; pr(cham(88, 264, 128, 276, 3), -3, 4, N.JASNA, 1.4)
_n = set(bpy.data.objects); pg_bridge(); bpy.context.view_layer.update()
for o in set(bpy.data.objects) - _n: o.matrix_world = Matrix.Translation((150 * U, 0, 0)) @ o.matrix_world      # (her bridge stands over the second bay)
[pg_socket(x) for x in (548, 698)]; pg_gun(698); GUN = (698, -4)
# ── two heads, and the wall between them with the hatch of the middle deck ──
hollow(773, 42, 411, [UPY, MDY, LOY]); pg_beak(773, 43, 166); pg_beak(773, 327, 415, low=True)
box(791, 166, 798, 329, F + 6, B - 6, N.SZARA, 1.2); port(806, 209)
for d in (F + 8, B - 14): elbow([(840, 172, d), (814, 176, d), (806, 184, d), (806, 318, d), (815, 328, d), (840, 330, d)], 5)
for x, y in BAYS: pg_panel(x, y, 300 if (x, y) in WIDE else 150)
[pg_panel(428, y, 45) for y in (UPY, MDY, LOY)]
BOW = 773; LIFT = 428; DECKY = (UPY, MDY, LOY); FRAME = (960, 720); GROUND = -2.3      # for iso_layers.py
if __name__ == '__main__': alone(sys.argv)
