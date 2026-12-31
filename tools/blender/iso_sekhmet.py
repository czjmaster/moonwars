"""SEKHMET IN 3D (update407): Terra's bunker in view B, after her side view (art/hull_bunker_small_enemy*.png) — two decks of three bays dug into the plain, concrete that
slopes away at both ends, three gun rings on her roof, a landing by each hatch, rubble round her foot, in the colour of the dust from the second sector on, where she stands.
python3 tools/blender/iso_sekhmet.py <out.png> <open|shut> [k 2] [samples 32]"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from iso_house import *
begin('terra', 31)
BET = metal('Beton', (.165, .152, .136), worn=(.36, .34, .30), rough=.95, metallic=0, wear=.60, dirt=.62, grain=.50, soot=.25); BET2 = metal('Beton ciemny', (.082, .075, .066), worn=(.22, .20, .17), rough=.95, metallic=0, wear=.5, dirt=.6, grain=.5, soot=.3); SKALA = metal('Skala', (.080, .073, .064), worn=(.150, .138, .122), rough=.95, metallic=0, wear=.5, dirt=.5, grain=.4); PYL = metal('Pyl', (.080, .072, .061), worn=(.11, .10, .086), rough=1, metallic=0, wear=0, grain=.5)
LO = MDY; BAYS = [(128, UPY), (278, UPY), (473, UPY), (128, LO), (278, LO), (473, LO)]
FIT = dict(zip(BAYS, ('engines', 'oxygen', 'piloting', 'weapons', 'reactor', 'weapons')))
insides({UPY: [128, 278, 473], LO: [128, 278, 473]}, [(623, UPY), (623, LO)], 428, (UPY, LO), FIT)
roof(108, 642); keel(108, 642, 270, 28); far(108, 60, 642, 296); far(108, 165, 642, 296); hollow(623, 42, 298, [UPY, LO])
tr_edges(((138, 268), (288, 418), (438, 464), (482, 614)), 60, lamp=(1,)); tr_edges(((138, 268), (288, 418), (438, 464), (482, 614)), 270, False, lamp=(0, 3), h=13)
for x in (128, 278, 428, 473, 623): tr_clamp(x, 60); tr_clamp(x, 270, False)
box(100, 30.6, 122, 298, F - 4, B + 4, N.STAL, 2.6); nit([(111, y) for y in (60, 110, 160, 210, 260)], F - 4.6, 2.2)
# ── the concrete at both ends ── `u`: how far out from her end wall
def slope(x0, s):
    X = lambda pts: [(x0 + s * u, y) for u, y in pts]
    band = [(-4, 28), (24, 28), (38, 40), (168, 290), (168, 304), (134, 304), (22, 62), (-4, 62)]
    for a, b in ((F - 14, F + 12), (B - 14, B + 12)): prism(X(band), a, b, BET, 3.0)
    prism(X([(6, 36), (22, 34), (36, 46), (162, 290), (148, 296), (24, 54), (6, 52)]), F + 8, B - 10, BET2, 2.0)                        # the slope itself, between its two ribs
    for d in (-26, 14): prism(X([(26, 32), (34, 34), (166, 288), (154, 292), (28, 46)]), d - 6, d + 6, BET, 2.0)                       # a rib down it
    for u in (62, 104): prism(X([(u, 86 + (u - 62) * 1.93), (u + 6, 80 + (u - 62) * 1.93), (u + 16, 100 + (u - 62) * 1.93), (u + 10, 106 + (u - 62) * 1.93)]), F + 14, B - 16, N.STAL, 1.4)      # …and a step across
    for t in (.12, .42, .72):                                        # steel over the joints of the near rib
        u, y = 31 + 130 * t, 34 + 252 * t; prism(X([(u - 4, y - 4), (u + 10, y + 22), (u - 20, y + 36), (u - 34, y + 10)]), F - 18, F - 12, N.STAL, 1.6); nit([(x0 + s * (u - 1), y + 3), (x0 + s * (u + 5), y + 19), (x0 + s * (u - 18), y + 29), (x0 + s * (u - 25), y + 13)], F - 18.6, 1.8)
    q = sorted((x0 + s * 74, x0 + s * 98)); box(q[0], 172, q[1], 180, F - 17, F - 12, N.CIEMNA, 1); slit((q[0] + q[1]) / 2, 176, 19, 4.6, F - 17)
    q = sorted((x0 + s * 126, x0 + s * 222)); prism([(q[0] + (12 if s < 0 else 0), 288), (q[1] - (0 if s < 0 else 12), 288), (q[1], 302), (q[1], 352), (q[0], 352), (q[0], 302)], F - 36, F + 14, BET, 4); prism([(q[0] + (12 if s < 0 else 0), 288), (q[1] - (0 if s < 0 else 12), 288), (q[1], 302), (q[1], 352), (q[0], 352), (q[0], 302)], B - 18, B + 26, BET, 4)
    prism([(q[0] + 14, 300), (q[1] - 14, 300), (q[1] - 9, 306), (q[1] - 9, 334), (q[0] + 9, 334), (q[0] + 9, 306)], F - 41, F - 34, N.STAL, 1.6); nit([(q[0] + 17, 308), (q[1] - 17, 308), (q[0] + 17, 328), (q[1] - 17, 328)], F - 41.6, 2.2); [prism([(q[0] + 26 + i * 14, 312), (q[0] + 33 + i * 14, 312), (q[0] + 27 + i * 14, 324), (q[0] + 20 + i * 14, 324)], F - 43, F - 40, N.POMAR, .4) for i in range(4)]
slope(112, -1); slope(636, 1)
box(20, 60, 108, 300, B - 16, B - 8, BET2, 1.5); box(640, 60, 742, 300, B - 16, B - 8, BET2, 1.5)
# the near end's feed: pipes out of the wall and down into the ground, a box of fuses
for x, y, d, r in ((92, 76, F + 20, 7), (74, 112, F + 26, 6), (84, 100, 10, 8)): elbow([(114, y, d), (x + 9, y, d), (x, y + 9, d), (x, 200, d), (x, 298, d)], r, N.LUFA); [tube((x, q, d), (x, q + 6, d), r + 2.2, N.STAL, n=26, bev=.8) for q in range(int(y) + 26, 292, 34)]
box(34, 236, 68, 296, F + 14, F + 34, N.JASNA, 2); slit(51, 250, 18, 4, F + 13); [box(39, 262 + i * 6, 63, 264.6 + i * 6, F + 11.6, F + 15, N.CIEMNA, .4) for i in range(4)]
# ── the landings: a plate by each hatch, a rail at its end, a ladder down ──
for y, L in ((UPY, 62), (LO, 110)):
    box(640, y + 87, 640 + L, y + 93, F + 6, B - 14, N.STAL, 1.4); box(641, y + 85.4, 638 + L, y + 88, F + 8, B - 16, N.CIEMNA, .6); [box(646 + i * 10, y + 84.8, 651 + i * 10, y + 87, F + 10, B - 18, N.JASNA, .4) for i in range(int(L / 10) - 1)]; prism([(640, y + 92), (640 + L, y + 92), (640 + L - 8, y + 98), (640, y + 110)], F + 8, F + 13, N.STAL, 1)
    [tube((640 + L - 3, y + 87, d), (640 + L - 3, y + 60, d), 1.5, N.POMAR, n=12, bev=0) for d in (F + 10, -5, B - 20)]; [tube((640 + L - 3, y + q, F + 10), (640 + L - 3, y + q, B - 20), 1.5, N.POMAR, n=12, bev=0) for q in (60, 73)]; slit(652, y + 6, 12, 4, F + 16)
for d in (22, 36): tube((744, LO + 90, d), (744, 306, d), 1.8, N.JASNA, n=12, bev=0)
[tube((744, 262 + i * 8, 22), (744, 262 + i * 8, 36), 1.4, N.JASNA, n=10, bev=0) for i in range(5)]
# ── what she stands on ──
prism([(-58, 296), (806, 296), (828, 330), (-80, 330)], F - 24, B + 20, BET, 4); prism([(-100, 326), (850, 326), (866, 358), (-116, 358)], F - 34, B + 32, BET2, 4)
for i in range(6): a = -2 + i * 128; box(a, 303, a + 108, 323, F - 29, F - 22, N.STAL, 1.6); nit([(a + 8, 313), (a + 100, 313)], F - 29.6, 2.0); (slit(a + 54, 313, 26, 5, F - 29) if i % 2 else [box(a + 34 + j * 11, 307, a + 39 + j * 11, 319, F - 30.4, F - 28, N.CIEMNA, .5) for j in range(4)])
[box(a, 334, a + 3, 356, F - 36, F - 33, N.CIEMNA, .4) for a in range(-40, 850, 124)]
rnd = random.Random(12)
def stone(x, y, d, r):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3 if r > 10 else 2, radius=r * U); f = [rnd.uniform(0, 6.28) for _ in range(4)]
    for v in bm.verts: c = v.co.normalized(); k = 1 + .20 * math.sin(c.x * 4 + f[0]) + .16 * math.sin(c.y * 5 + f[1]) + .12 * math.sin(c.z * 6 + f[2] + c.x * 3); v.co = Vector((c.x * k, c.y * k, c.z * k * .74)) * r * U
    me = bpy.data.meshes.new('kamien'); bm.to_mesh(me); bm.free(); o = kit._obj('kamien', me, SKALA, 'STATEK', 0, 1, smooth=False); o.location = kit.SH.P(x, y, d)
def dust(x, d, w, dd, h):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1); f = [rnd.uniform(0, 6.28) for _ in range(4)]
    for v in bm.verts: c = v.co; k = 1 + .10 * math.sin(c.x * 6 + f[0]) + .08 * math.sin(c.y * 6 + f[1]) + .03 * math.sin(c.x * 21 + f[2]) * math.sin(c.y * 17 + f[3]); v.co = Vector((c.x * w * k, c.y * dd * k, c.z * h * k)) * U
    me = bpy.data.meshes.new('wydma'); bm.to_mesh(me); bm.free(); o = kit._obj('wydma', me, PYL, 'STATEK', 0, 1); o.location = kit.SH.P(x, 360, d)
for x, d, w, dd, h in ((-92, F - 34, 74, 30, 20), (60, F - 40, 120, 22, 12), (330, F - 40, 150, 20, 10), (610, F - 42, 140, 24, 13), (846, F - 26, 60, 40, 22), (-120, 10, 36, 70, 18), (868, 30, 36, 70, 18)): dust(x, d, w, dd, h)
for _ in range(64): e = rnd.random(); x = rnd.uniform(-150, 900) if e < .55 else rnd.choice((-1, 1)) * rnd.uniform(0, 70) + (-104 if rnd.random() < .5 else 856); stone(x, 354, F - 40 - rnd.uniform(-6, 26) if e < .8 else rnd.uniform(-60, 60), rnd.uniform(3, 9) if rnd.random() < .8 else rnd.uniform(10, 17))
# ── her back ──
[tr_socket(x) for x in (203, 353, 548)]; tr_gun(548); GUN = (548, -4); tr_back(262, 296); tr_back(410, 490); tr_back(606, 636)
for d in (F + 22, B - 20): ribbed(258, 300, 34, d, 3.4, 14); ribbed(404, 496, 34, d, 3.4, 14); ribbed(602, 638, 34, d, 3.4, 14); ribbed(110, 152, 34, d, 3.4, 14)
tube((622, 30, B - 12), (622, -46, B - 12), 1.8, N.STAL, n=12, bev=0); tube((622, -46, B - 12), (622, -51, B - 12), 3.0, N.LAMPA, n=16, bev=.8); [tube((622 - r, y, B - 12), (622 + r, y, B - 12), 1.0, N.STAL, n=8, bev=0) for y, r in ((-20, 12), (-30, 8))]
tube((122, 34, 30), (122, 8, 30), 3, N.STAL, n=16, bev=.5); tube((128, 4, 32), (104, 8, 20), 11, N.CIEMNA, n=32, bev=1.4); tube((105, 7.8, 20.6), (102.6, 8.3, 19.3), 9, N.AMBER, n=32, bev=.6)      # the light that looks for you
for i, (x, y) in enumerate(BAYS): tr_panel(x, y, kind=i)
[tr_panel(428, y, 45) for y in (UPY, LO)]
AT = [(278, UPY), (473, UPY), (278, LO), (473, LO)]; BOW = 623; LIFT = 428; DECKY = (UPY, LO); FRAME = (1240, 810); GROUND = -.45      # for iso_layers.py: she stands on it
if __name__ == '__main__': alone(sys.argv)
