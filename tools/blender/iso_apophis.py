"""APOPHIS IN 3D (update408): Phoenix's tower at the end of the long contract, view B — five decks and a sixth bay that hangs out over the plain on a leg of its own, three gun
rings on the roof. Not after her side view's spikes (jj 30.12: „najbardziej kolce"): she is named after a snake, so a snake of armour lies round her foot, climbs the slope that
faces us and spreads its hood under the guns.
python3 tools/blender/iso_apophis.py <out.png> <open|shut> [k 2] [samples 32]"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from iso_house import *
begin('phoenix', 66)
SKALA = metal('Skala', (.080, .070, .062), worn=(.150, .132, .115), rough=.95, metallic=0, wear=.5, dirt=.5, grain=.4); PYL = metal('Pyl', (.080, .070, .059), worn=(.10, .09, .076), rough=1, metallic=0, wear=.2, dirt=.3, grain=.5)
D1, D2, D3, D4, D5 = DECKY = (60, 165, 270, 375, 480); FOOT = 640
BAYS = [(128, D1), (323, D1), (473, D1)] + [(x, y) for y in DECKY[1:] for x in (128, 323)]
FIT = dict(zip(BAYS, ('weapons', 'weapons', 'weapons', 'hold', 'piloting', 'hold', 'hold', 'oxygen', 'reactor', 'medbay', 'engines')))
insides({D1: [128, 323, 473], **{y: [128, 323] for y in DECKY[1:]}}, [(623, D1)] + [(473, y) for y in DECKY[1:]], 278, DECKY, FIT)
roof(100, 642); keel(476, 642, 165, 17); far(108, 60, 642, 172); far(108, 165, 490, 592); hollow(623, 42, 181, [D1]); hollow(473, 181, 600, list(DECKY[1:]))
for a, b in ((136, 272), (286, 316), (332, 466), (482, 614)): px_edge(a, b, 60)
px_edge(484, 614, 167, False)
for a, b in ((146, 262), (340, 452), (492, 604)): px_shield(a, b, 60)
px_shield(498, 598, 167, False)
for x in (128, 278, 323, 473, 623): px_claw(x, 60)
px_claw(623, 167, False)
box(620, 44, 646, 180, F - 4, B + 4, N.STAL, 2.6); nit([(633, y) for y in (64, 92, 120, 150)], F - 4.8, 2.0); slit(633, 107, 5, 26, F - 4)
# ── her foot: a plinth in two steps, furnace doors in it ──
prism([(92, 584), (500, 584), (520, 600), (520, 626), (60, 626), (76, 600)], F - 6, B + 6, N.STAL, 3); prism([(-46, 612), (706, 612), (724, 626), (724, FOOT), (-64, FOOT), (-64, 626)], F - 34, B + 26, N.CIEMNA, 4)
pr([(118, 588), (480, 588), (486, 594), (480, 598), (118, 598), (112, 594)], 6, 11, N.POMAR, 1.6)
for x in (150, 206, 322, 378, 434): box(x, 601, x + 40, 612, F - 9, F - 4, N.CIEMNA, 1); [box(x + 3 + i * 9, 602.4, x + 9 + i * 9, 610.6, F - 10.4, F - 7, N.LAMPA, .4) for i in range(4)]
for i in range(6): a = 178 + i * 88; pr([(a, 617), (a + 72, 617), (a + 78, 622), (a + 78, 634), (a, 634)], 34, 38, (N.STAL, N.JASNA)[i % 2], 1.4); nit([(a + 7, 626), (a + 70, 626)], F - 38.6, 1.9)
# ── the slope that faces us ── `S(y)`: how far out it is at that height
S = lambda y: 98 - (y - 44) * .10 - max(0, y - 150) ** 1.55 * .0115
Y_ = [36, 70, 110, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600, 618]
flank = [(124, 36)] + [(S(y), y) for y in Y_] + [(124, 618)]
prism(flank, F + 12, B - 14, N.CIEMNA, 2.0)
for a, b in ((F - 8, F + 16), (B - 18, B + 8)): prism([(124, 30)] + [(S(y) - 9, y) for y in Y_] + [(S(y) + 26, y) for y in reversed(Y_[:-1])] + [(124, 50)], a, b, N.STAL, 2.6)      # its two ribs
for i, (a, b) in enumerate(zip(range(56, 560, 72), range(118, 640, 72))):                                                                                                                  # her side of it: plates, one under another, an ember in every second
    pr([(S(a) + 32, a), (118, a), (118, b), (S(b) + 32, b)], -8, 2, (N.STAL, N.JASNA)[i % 2], 1.8); w = 118 - S(a) - 32
    if w > 24: [pr([(S(a + 10) + 44 + j * 12, a + 14), (S(a + 10) + 50 + j * 12, a + 14), (S(b - 12) + 50 + j * 12, b - 14), (S(b - 12) + 44 + j * 12, b - 14)], 1, 4, N.LAMPA if (i + j) % 3 == 0 else N.CIEMNA, .6) for j in range(int((w - 8) / 12))]
for y in range(140, 600, 76): pr([(S(y) - 13, y), (S(y) + 28, y - 10), (S(y) + 28, y + 16), (S(y + 40) + 6, y + 40), (S(y + 40) - 13, y + 40)], 8, 14, N.POMAR, 2.0); nit([(S(y) + 18, y + 2), (S(y + 32) + 1, y + 30)], F - 14.6, 2)      # …and red shields over the rib's joints
for y in range(60, 610, 22):                                         # rungs of armour across its face
    for d0, d1 in ((F + 18, -24), (14, B - 20)): prism([(S(y) - 5, y), (S(y + 16) - 5, y + 16), (S(y + 16) + 8, y + 16), (S(y) + 8, y)], d0, d1, N.STAL if (y // 22) % 2 else N.JASNA, 1.2)
for a, b in ((F - 12, F + 19), (B - 21, B + 12)): prism([(76, 26), (128, 26), (128, 44), (118, 52), (76, 52)], a, b, N.POMAR, 2.4); nit([(86, 36), (118, 36)], F - 12.6, 2)
# ── the leg under the sixth bay, and the landings between it and her ──
L_ = [(574, 176), (646, 176), (650, 200), (640, 250), (650, 420), (676, 560), (694, 616), (596, 616), (590, 560), (592, 420), (598, 260), (588, 206)]
for a, b in ((F - 4, F + 18), (B - 20, B + 4)): prism(L_, a, b, N.STAL, 3)
prism([(604, 180), (636, 180), (630, 420), (660, 612), (610, 612), (606, 420)], F + 16, B - 18, N.CIEMNA, 2)
for y, k in ((206, 0), (296, 4), (386, 8), (476, 20), (560, 40)): pr([(590 - k * .1, y), (652 + k * .6, y), (652 + k * .7, y + 30), (640 + k * .6, y + 42), (602 - k * .1, y + 42), (590 - k * .1, y + 30)], 4, 9, N.POMAR if y != 296 and y != 476 else N.JASNA, 2); slit(621 + k * .3, y + 20, 5, 20, F - 9)
for y in DECKY[1:]:
    box(489, y + 87, 600, y + 93, F + 8, B - 14, N.STAL, 1.4); [box(494 + i * 10, y + 84.8, 499 + i * 10, y + 88, F + 12, B - 18, N.JASNA, .4) for i in range(10)]; prism([(490, y + 92), (524, y + 92), (490, y + 114)], F + 10, F + 15, N.STAL, 1)
    [tube((q, y + 87, F + 10), (q, y + 62, F + 10), 1.5, N.POMAR, n=12, bev=0) for q in (500, 530, 560, 588)]; [tube((494, y + q, F + 10), (594, y + q, F + 10), 1.4, N.POMAR, n=12, bev=0) for q in (62, 74)]; slit(506, y + 6, 14, 4, F + 16)
# …and one by the hatch of the sixth bay, out over the plain
box(644, D1 + 87, 716, D1 + 93, F + 8, B - 14, N.STAL, 1.4); [box(650 + i * 10, D1 + 84.8, 655 + i * 10, D1 + 88, F + 12, B - 18, N.JASNA, .4) for i in range(6)]; [prism([(646, D1 + 92), (706, D1 + 92), (650, D1 + 128)], d, d + 5, N.STAL, 1) for d in (F + 10, B - 22)]
[tube((q, D1 + 87, F + 10), (q, D1 + 62, F + 10), 1.5, N.POMAR, n=12, bev=0) for q in (654, 684, 713)]; [tube((650, D1 + q, F + 10), (713, D1 + q, F + 10), 1.4, N.POMAR, n=12, bev=0) for q in (62, 74)]; [tube((713, D1 + q, F + 10), (713, D1 + q, B - 16), 1.4, N.POMAR, n=12, bev=0) for q in (62, 74)]
for d in (14, 28): tube((566, D2 + 20, d), (566, 612, d), 1.8, N.JASNA, n=12, bev=0)
[tube((566, y, 14), (566, y, 28), 1.3, N.JASNA, n=8, bev=0) for y in range(D2 + 26, 610, 9)]
# ── the snake ──
def curve(P, n):
    """A smooth line through these points, n steps to each."""
    out = []; Q_ = [P[0]] + list(P) + [P[-1]]
    for a, b, c, d in zip(Q_, Q_[1:], Q_[2:], Q_[3:]):
        for i in range(n): t = i / n; out.append(tuple(.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3) for p, q, r, s in zip(a, b, c, d)))
    return out + [tuple(P[-1])]
def even(L, step):
    out = [L[0]]; k = 0
    for a, b in zip(L, L[1:]):
        q = math.dist(a, b); t = step - k
        while t <= q: out.append(tuple(u + (v - u) * t / q for u, v in zip(a, b))); t += step
        k = (k + q) % step
    return out
def body(P, r0, r1, step=15):
    L = even(curve(P, 14), step); n = len(L) - 1
    for i, (a, b) in enumerate(zip(L, L[1:])):
        r = r0 + (r1 - r0) * min(1, i / n * 1.0); u = [(q - p) for p, q in zip(a, b)]; at = lambda t: tuple(p + v * t for p, v in zip(a, u))
        tube(at(-.1), at(1.1), r * .84, N.CIEMNA, n=28, bev=.4); tube(at(.08), at(.84), r, N.POMAR if i % 5 == 0 else (N.STAL, N.JASNA)[i % 2], n=14, bev=2.0)
        if i % 5 == 0: tube(at(.28), at(.64), r + 2.6, N.POMAR, n=14, bev=1.2)
        if i % 10 == 5: tube(at(.88), at(1.04), r * .91, N.LAMPA, n=28, bev=0)
FR = F - 62                                                          # the coil before her foot
body([(700, 622, 6), (712, 620, FR + 34), (660, 618, FR), (540, 617, FR - 4), (380, 616, FR), (220, 616, FR - 6), (60, 614, FR), (-60, 610, FR + 24), (-104, 600, -20), (-92, 572, 30), (-52, 530, 34), (-26, 478, 8), (-8, 420, -18), (10, 356, -24), (30, 290, -10), (40, 220, -4), (38, 150, -5)], 15, 30, 17)
c_ = -5; before = set(bpy.data.objects)
def leaf(pts, m, bev=1.6, t=7):
    """A plate of the hood: its corners (d, y), how far out it stands goes with how far from the middle it is."""
    for s in (-1, 1):
        for a, b, k in ((0, t, m),):
            bm = bmesh.new(); X = lambda d, y: 66 - (y - 60) * .05 - abs(d) * abs(d) * .0052 + (6 if y > 150 else 0); lo = [bm.verts.new(kit.SH.P(X(d, y) - a, y, c_ + s * d)) for d, y in pts]; hi = [bm.verts.new(kit.SH.P(X(d, y) - b, y, c_ + s * d)) for d, y in pts]; n = len(pts)
            bm.faces.new(lo); bm.faces.new(hi); [bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i])) for i in range(n)]; bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('kaptur'); bm.to_mesh(me); bm.free(); kit._obj('kaptur', me, k, 'STATEK', bev, 2, smooth=False)
rows = [(22, 40), (42, 66), (68, 94), (96, 124), (126, 152), (154, 184), (186, 218)]; W_ = lambda y: 92 * max(0, math.sin(math.pi * min(1, max(0, (y + 16) / 262)) ** .92)) ** .62      # the hood, rib by rib
leaf([(0, 14), (30, 14)] + [(W_(y) - 6, y) for y in range(30, 215, 20)] + [(16, 230), (0, 230)], N.CIEMNA, 1.0, 5)
for i, (a, b) in enumerate(rows):
    leaf([(20, a + 6), (W_(a) * .66, a + 2), (W_(a) * .70, b - 3), (20, b)], (N.STAL, N.JASNA)[i % 2], 1.4, 11); leaf([(W_(a) * .73, a + 2), (W_(a), a - 2), (W_(b), b - 5), (W_(b) * .74, b - 2)], N.POMAR, 1.8, 14)
    leaf([(24, b + .4), (W_(b) * .9, b - 1.6), (W_(b) * .9, b + .6), (24, b + 2.6)], N.LAMPA, .2, 9)
# the head
mid_ = set(bpy.data.objects)
def wedge(rows_, m, bev=2.0, name='leb'):
    """Skin over cross-sections along x: (x, top, bottom, half width at the top, at the bottom)."""
    bm = bmesh.new(); V = [[bm.verts.new(kit.SH.P(x, y, c_ + d)) for y, d in ((t, -a * .62), (t, a * .62), (t + (b - t) * .38, a), (b, q), (b, -q), (t + (b - t) * .38, -a))] for x, t, b, a, q in rows_]
    for p, q in zip(V, V[1:]): [bm.faces.new((p[i], p[(i + 1) % 6], q[(i + 1) % 6], q[i])) for i in range(6)]
    bm.faces.new(V[0]); bm.faces.new(V[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return kit._obj(name, me, m, 'STATEK', bev, 2, smooth=False)
wedge([(70, 70, 142, 27, 24), (40, 62, 138, 33, 28), (12, 66, 128, 34, 27), (-22, 80, 120, 27, 20), (-52, 94, 117, 19, 15)], N.STAL, 3); wedge([(66, 63, 82, 22, 20), (38, 55, 74, 29, 26), (10, 59, 78, 30, 27), (-24, 74, 90, 22, 20), (-55, 90, 101, 15, 14)], N.POMAR, 2.4); wedge([(62, 60, 70, 7, 8), (38, 51.6, 62, 9, 10), (10, 55.6, 66, 8, 9), (-20, 70, 80, 5, 6), (-44, 82, 92, 3, 4)], N.JASNA, 1.2)      # the skull and the red plate over it
wedge([(56, 142, 152, 25, 20), (10, 132, 146, 27, 20), (-20, 126, 138, 21, 16), (-44, 124, 133, 15, 12)], N.JASNA, 2); wedge([(50, 137, 143, 23, 21), (8, 127, 134, 25, 23), (-20, 119, 127, 19, 17), (-42, 116, 125, 13, 12)], N.LAMPA, .4)      # the jaw, and the fire between
for s in (-1, 1):
    for grow, m, out in ((3.4, N.CIEMNA, 1.0), (0, N.LAMPA, 2.6)):      # its eyes: slanted, on the cheeks, so that they are seen from ahead
        pts = [(-40 - grow, 96 + grow * .4, 24.5), (-6 + grow, 79 - grow, 33.5), (6 + grow, 84, 35.5), (-4, 93 + grow, 35), (-30, 101 + grow, 27.5)]; bm = bmesh.new(); A_ = [bm.verts.new(kit.SH.P(x + 4, y + 1, c_ + s * (d - 7))) for x, y, d in pts]; B_ = [bm.verts.new(kit.SH.P(x - out * .5, y, c_ + s * (d + out))) for x, y, d in pts]; n = len(pts); bm.faces.new(A_); bm.faces.new(B_); [bm.faces.new((A_[i], A_[(i + 1) % n], B_[(i + 1) % n], B_[i])) for i in range(n)]
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('oko'); bm.to_mesh(me); bm.free(); kit._obj('oko', me, m, 'STATEK', .6, 1, smooth=False)
    tube((-46, 104, c_ + s * 8), (-56, 105, c_ + s * 7), 2.6, N.CIEMNA, n=16, bev=.4)
AX = kit.SH.P(52, 0, c_); TURN = Matrix.Translation((AX.x - .20, AX.y - .10, 0)) @ Matrix.Rotation(math.radians(36), 4, 'Z') @ Matrix.Translation((-AX.x, -AX.y, 0))      # it looks at whoever comes
bpy.context.view_layer.update()
HB = kit.SH.P(54, 104, c_); BIG = Matrix.Translation(HB) @ Matrix.Rotation(math.radians(12), 4, 'Z') @ Matrix.Scale(1.36, 4) @ Matrix.Translation(-HB)
for o in set(bpy.data.objects) - before: o.matrix_world = TURN @ (BIG if o not in mid_ else Matrix.Identity(4)) @ o.matrix_world
# ── what she stands on ──
rnd = random.Random(5)
def stone(x, y, d, r):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3 if r > 10 else 2, radius=r * U); f = [rnd.uniform(0, 6.28) for _ in range(4)]
    for v in bm.verts: c = v.co.normalized(); k = 1 + .20 * math.sin(c.x * 4 + f[0]) + .16 * math.sin(c.y * 5 + f[1]) + .12 * math.sin(c.z * 6 + f[2] + c.x * 3); v.co = Vector((c.x * k, c.y * k, c.z * k * .74)) * r * U
    me = bpy.data.meshes.new('kamien'); bm.to_mesh(me); bm.free(); o = kit._obj('kamien', me, SKALA, 'STATEK', 0, 1, smooth=False); o.location = kit.SH.P(x, y, d)
for _ in range(58): e = rnd.random(); stone(rnd.uniform(-90, 740), FOOT, F - 84 - rnd.uniform(-4, 22), rnd.uniform(3, 9)) if e < .62 else stone(rnd.choice((rnd.uniform(-134, -108), rnd.uniform(728, 752))), FOOT, rnd.uniform(-90, 60), rnd.uniform(4, 15))
# ── her back ──
[px_socket(x) for x in (203, 398, 548)]; px_gun(548); GUN = (548, -4)
for a, b in ((106, 146), (262, 336), (460, 486), (606, 638)): px_ridge(a, b)
for d in (-40, 30): ribbed(104, 640, 34, d, 2.8, 26)
tube((300, 34, 34), (300, -52, 34), 2.0, N.STAL, n=12, bev=0); tube((300, -52, 34), (300, -58, 34), 3.4, N.LAMPA, n=16, bev=.8); [tube((300 - r, y, 34), (300 + r, y, 34), 1.1, N.STAL, n=8, bev=0) for y, r in ((-18, 16), (-30, 11), (-40, 6))]
for x, y in BAYS: px_panel(x, y)
[px_panel(278, y, 45) for y in DECKY]
AT = [(128, D1), (323, D1), (323, D2), (323, D5)]; BOW = 623; LIFT = 278; FRAME = (1340, 1420); GROUND = -3.33      # for iso_layers.py: she stands on it
if __name__ == '__main__': alone(sys.argv)
