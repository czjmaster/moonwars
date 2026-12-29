"""RA IN 3D (update401, a picture first): the first hull of three decks in view B, after her side view (art/hull_enemy_ra*.png) — Aquarius's navy and
teal steel, brass corners, ribbed pipes, cyan slits, a round bow on either arm and nothing between them. Her insides are the common bays, doors and
modules of iso_parts.py.
python3 tools/blender/iso_ra.py <out.png> <open|shut> [k 2] [samples 32]: 960 x 700 of the game's Full HD pixels, k times over."""
import sys, os, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
import bpy, bmesh, kit
from kit import *
import iso_parts as Q
W, H = 760, 314; reset(); kit.COL.clear(); sheet(W, H); kit.SH = Q.Plain(W, H); random.seed(11)
STAL   = metal('Stal',        (0.026, 0.050, 0.078), worn=(0.24, 0.34, 0.43), rough=0.48, metallic=0.42, wear=0.88, dirt=0.70, grain=0.30, soot=0.30)
JASNA  = metal('Stal jasna',  (0.034, 0.118, 0.142), worn=(0.33, 0.50, 0.53), rough=0.46, metallic=0.36, wear=0.92, dirt=0.64, grain=0.28, soot=0.25)
SZARA  = metal('Stal szara',  (0.120, 0.150, 0.165), worn=(0.45, 0.54, 0.58), rough=0.46, metallic=0.40, wear=0.90, dirt=0.66, grain=0.28)
CIEMNA = metal('Stal ciemna', (0.011, 0.017, 0.026), worn=(0.10, 0.15, 0.20), rough=0.60, metallic=0.50, wear=0.55, dirt=0.60, grain=0.35)
LUFA   = metal('Metal dysz',  (0.072, 0.082, 0.092), worn=(0.52, 0.58, 0.62), rough=0.30, metallic=0.88, wear=0.95, dirt=0.66, grain=0.32, soot=0.30)
MOS    = metal('Mosiadz kadluba', (0.330, 0.165, 0.060), worn=(0.80, 0.56, 0.32), rough=0.38, metallic=0.70, wear=0.85, dirt=0.60, grain=0.25)
GUMA   = metal('Guma',        (0.016, 0.018, 0.021), worn=(0.08, 0.09, 0.10), rough=0.75, metallic=0.05, wear=0.50, dirt=0.50)
SZYBA = glow('Szyba', (0.05, 0.55, 1.0), 1.0, 6.0, c2=(0.01, 0.10, 0.32)); LAMPA = glow('Lampa', (0.06, 0.85, 1.0), 1.2, 13.0); CZERN = metal('Wnetrze', (0.006, 0.008, 0.010), worn=(0.02, 0.02, 0.02), rough=0.9, metallic=0.0, wear=0.0, dirt=0.4)
M = Q.setup('aquarius', STAL=STAL, JASNA=JASNA, CIEMNA=CIEMNA, LUFA=LUFA, POMAR=MOS, GUMA=GUMA, LAMPA=LAMPA, CZERN=CZERN)
UPY, MDY, LOY = 60, 165, 270; F, B = -60, 50                        # her near side, her far side
# ── her insides: two arms of three bays, one bay and the lift between them ──
BAYS = [(128, UPY), (323, UPY), (473, UPY), (128, MDY), (128, LOY), (323, LOY), (473, LOY)]
FIT = dict(zip(BAYS, ('piloting', 'weapons', 'shields', 'medbay', 'engines', 'reactor', 'oxygen')))
for x, y in BAYS: Q.room(x, y)
for y in (UPY, MDY): Q.room(278, y, 45, 'lift', True)
Q.room(278, LOY, 45, 'lift')
for y in (UPY, MDY, LOY): Q.bulk(128, y, False); Q.bulk(278, y)
for y in (UPY, LOY): Q.bulk(323, y); Q.bulk(473, y); Q.bow(623, y); Q.hatch(623, y); Q.leaves(323, y); Q.leaves(473, y); Q.leaves(278, y)
Q.bulk(323, MDY, False); Q.leaves(278, MDY)
Q.lift(278, UPY, LOY); Q.lamps([(x + 75, y) for x, y in BAYS] + [(300, y) for y in (UPY, MDY, LOY)])
def fit(kinds):
    for o in list(coll('MODUL').objects): bpy.data.objects.remove(o)
    for (x, y), k in kinds.items(): Q.module(k, x, y)
fit(FIT)
# ── shapes ──
def pr(pts, d0, d1, m, bev=1.4, side=0, **k):
    """A plate on her near side, d0 .. d1 px out from it, and the same on the far one (side=0: both)."""
    for s in ((-1, 1) if side == 0 else (side,)): a, b = (F - d1, F - d0) if s < 0 else (B + d0, B + d1); prism(pts, a, b, m, bev, **k)
def cham(x0, y0, x1, y1, c): return [(x0 + c, y0), (x1 - c, y0), (x1, y0 + c), (x1, y1 - c), (x1 - c, y1), (x0 + c, y1), (x0, y1 - c), (x0, y0 + c)]
def slit(cx, cy, w, h, d, m=None, frame=None, where='STATEK'):
    prism(cham(cx - w / 2 - 3, cy - h / 2 - 3, cx + w / 2 + 3, cy + h / 2 + 3, 2.6), d - 2.4, d, frame or CIEMNA, .8, where=where); prism(cham(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2, min(w, h) * .4), d - 3.4, d, m or LAMPA, .4, where=where)
def nit(pts, d, r=1.5, m=None): [bolt(x, y, d, m or SZARA, r) for x, y in pts]
def brass(x, y, w=20, h=17, d=0, side=0):
    pr(cham(x - w / 2, y - h / 2, x + w / 2, y + h / 2, 3), d, d + 7, MOS, 1.6, side=side); [bolt(x + q * (w / 2 - 5), y + r * (h / 2 - 4.6), F - d - 7.4, LUFA, 1.5) for q in (-1, 1) for r in (-1, 1)]; pr(cham(x - 4, y - 3.4, x + 4, y + 3.4, 1.4), d + 6, d + 8.4, CIEMNA, .5, side=-1)
def ribbed(x0, x1, y, d, r, step=9, m=None):
    """A thick pipe along her with collars close together."""
    tube((x0, y, d), (x1, y, d), r, m or LUFA, n=32, bev=.6); n = max(2, int((x1 - x0) / step)); [tube((x0 + (i + .5) * (x1 - x0) / n - step * .24, y, d), (x0 + (i + .5) * (x1 - x0) / n + step * .24, y, d), r + 1.5, STAL if i % 3 else LUFA, n=32, bev=.8) for i in range(n)]
# ── the arms: each a roof, a keel, a near and a far edge ──
def roof(x0, x1, y, m=STAL): return beam(x0, x1, [(F, y), (F - 3, y - 10), (F + 4, y - 18), (F + 18, y - 25), (B - 16, y - 25), (B - 4, y - 18), (B + 2, y - 10), (B, y)], m, 1.8)
def keel(x0, x1, y, h, m=STAL): return beam(x0, x1, [(F, y), (F - 3, y + 6), (F, y + h - 7), (F + 9, y + h), (B - 9, y + h), (B, y + h - 7), (B + 2, y + 6), (B, y)], m, 1.8)
roof(104, 640, 60); keel(326, 640, 165, 15); beam(327, 640, [(F, 270), (F - 3, 264), (F, 259), (F + 8, 254), (B - 8, 254), (B, 259), (B + 2, 264), (B, 270)], STAL, 1.6)
beam(104, 640, [(F, 375), (F - 3, 383), (F - 1, 399), (F + 14, 411), (B - 14, 411), (B + 1, 399), (B + 2, 383), (B, 375)], STAL, 1.8)
box(108, 60, 330, 375, B - 8, B, STAL, 1); box(326, 60, 632, 172, B - 8, B, STAL, 1); box(326, 262, 632, 375, B - 8, B, STAL, 1)      # her far side: open between the arms
box(325.6, 168, 334, 268, F, B, STAL, 1.4); slit(330, 218, 2.4, 46, F - .4); [box(333, 186 + i * 22, 336.4, 200 + i * 22, -34 + (i % 2) * 6, 24, JASNA if i % 2 else SZARA, 1.2) for i in range(3)]; ribbed(327, 340, 176, F + 16, 5, 6)      # the bare side of the trunk
for a, b, m in ((140, 268, SZARA), (334, 392, JASNA), (404, 462, STAL), (484, 542, JASNA), (554, 612, SZARA)):      # the plates of her edges, over and under
    pr([(a, 58), (a + 5, 45), (b - 5, 45), (b, 58)], 0, 4, m, 1.3); nit([(a + 9, 52), (b - 9, 52)], F - 4.4, 1.4); pr([(a, 377), (b, 377), (b - 5, 389), (a + 5, 389)], 0, 4, m, 1.3); nit([(a + 9, 383), (b - 9, 383)], F - 4.4, 1.4)
    if a > 300: pr([(a, 166), (b, 166), (b - 4, 177), (a + 4, 177)], 0, 4, m, 1.2); pr([(a, 268), (a + 4, 258), (b - 4, 258), (b, 268)], 0, 4, m, 1.2)
for x in (128, 278, 323, 473, 623):
    brass(x, 53); brass(x, 383)
    if x > 300: brass(x, 170, 18, 14); brass(x, 264, 18, 14)
for y in (163, 268): brass(128, y, 16, 14)
for x in (203, 548): slit(x, 51.4, 18, 2.6, F - 4)
# her back: two ribbed pipes, plates between the sockets
for d in (F + 25, B - 22): ribbed(262, 636, 32, d, 5.2, 10)
for a, b in ((336, 352), (446, 500), (596, 632)): prism([(a, 36), (a + 3, 29.5), (b - 3, 29.5), (b, 36)], -30, 21, JASNA, 1.6); prism([(a + 5, 31), (a + 7, 27.8), (b - 7, 27.8), (b - 5, 31)], -23, 14, SZARA, 1.2)
for x in range(276, 332, 11): box(x, 28.5, x + 6, 36, -26, 17, CIEMNA if x % 2 else STAL, 1.0)
# …and on the lower arm's, seen between the two
for d in (F + 24, B - 20): ribbed(340, 636, 253, d, 4.6, 10)
for a, b in ((346, 402), (424, 480), (502, 558), (580, 626)): prism([(a, 256), (a + 3, 250.5), (b - 3, 250.5), (b, 256)], -29, 22, JASNA if a % 4 else SZARA, 1.4); box(a + 12, 249, b - 12, 252, -10, 3, CIEMNA, .8)
slit(452, 263, 18, 2.6, F - 3)
# ── the keel: two pods of legs, a plate with a lamp, thick pipes between ──
for a in (142, 496):
    pr(cham(a, 388, a + 104, 413, 6), -5, 5, STAL, 2.0); pr([(a + 8, 396), (a + 22, 391), (a + 82, 391), (a + 96, 396), (a + 90, 409), (a + 66, 404), (a + 38, 404), (a + 14, 409)], 4, 9, SZARA, 1.6); tube((a + 52, 399, F - 13), (a + 52, 399, F - 6), 7, JASNA, n=28, bev=1.4); slit(a + 52, 391.6, 20, 2.4, F - 9)
pr([(330, 390), (346, 384), (424, 384), (440, 390), (430, 412), (340, 412)], -4, 7, JASNA, 2.0); pr(cham(356, 391, 414, 406, 4), 6, 10, STAL, 1.4); slit(385, 398, 26, 3, F - 9.6)
for a, b in ((252, 326), (444, 492)): ribbed(a, b, 399, F + 4, 8.4, 9)
# ── her stern: a bulkhead with ribs, three drives like barrels ──
prism([(96, 42), (128, 42), (128, 400), (100, 400), (88, 380), (88, 62)], F, B, CIEMNA, 1.8)
for cy in (107, 219, 331):
    lathe(cy, -5, [(58, 12), (46, 17), (33, 24), (22, 29.5), (16, 33), (13, 36), (13.6, 39.6), (18, 41.6), (22, 41.6), (24, 44.6), (31, 46), (33, 48.6), (41, 49.4), (43, 51.6), (53, 51.6), (55, 49.6), (63, 48.8), (65, 46.6), (73, 45), (75, 42), (84, 39), (98, 38), (98, 12)], LUFA)
    for x, r in ((20.4, 41.6), (32.4, 46.4), (42.6, 49.8), (54.6, 49.6), (65, 47)): lathe(cy, -5, [(x - 1.5, r), (x - 1.5, r + 1.5), (x + 1.5, r + 1.5), (x + 1.5, r)], STAL, name='obrecz', cap=False)
    slit(84, cy, 4, 26, F - 1); pr(cham(74, cy - 21, 95, cy + 21, 5), -9, 1, SZARA, 1.6)
    pr([(80, cy - 56), (100, cy - 56), (122, cy - 34), (122, cy - 20), (106, cy - 20), (92, cy - 34), (80, cy - 40)], -3, 6, SZARA, 2.0); pr([(122, cy + 20), (122, cy + 34), (100, cy + 56), (80, cy + 56), (80, cy + 40), (92, cy + 34), (106, cy + 20)], -3, 6, JASNA, 2.0); nit([(88, cy - 48), (114, cy - 27), (88, cy + 48), (114, cy + 27)], F - 6.6, 1.8)
# ── the bridge on her back ──
prism([(138, 44), (152, 22), (166, 12), (236, 12), (250, 22), (268, 44)], -40, 30, STAL, 3.0)
for a, b in ((-45, -39), (29, 35)): prism([(152, 39), (166, 19), (238, 19), (254, 39)], a, b, SZYBA, .6)
prism([(156, 21), (167, 12.6), (237, 12.6), (248, 21)], -48, 38, SZARA, 2.2); prism([(138, 46), (148, 38.6), (258, 38.6), (268, 46)], -49, 39, JASNA, 1.8)
for a, b in ((180, 171), (202, 202), (224, 235)): tube((a, 20, -45), (b, 39, -45), 1.5, LUFA, n=12, bev=0)
box(174, 9, 230, 13, -26, 16, CIEMNA, 1.4); [box(180 + i * 10, 7.4, 185 + i * 10, 11, -22, 12, STAL, .8) for i in range(5)]; tube((156, 14, 4), (156, -20, 4), 1.2, LUFA, n=12, bev=0); tube((156, -20, 4), (156, -23, 4), 2, LAMPA, n=14, bev=.4)
nit([(170, 16.6), (202, 16.6), (234, 16.6)], -48.6, 1.5)
# ── her two gun sockets, a gun in the forward one ──
for cx in (398, 548):
    prism([(cx - 50, 42), (cx - 41, 31), (cx + 41, 31), (cx + 50, 42)], -46, 36, STAL, 2.0); collar(cx, 24, -4, 38, 27, 12, SZARA, 1.6); collar(cx, 18.6, -4, 35, 26, 11, STAL, 1.6); tube((cx, 31, -4), (cx, 25, -4), 26, CZERN, n=48, bev=0); c = kit.SH.P(cx, 21, -4)
    for k in range(8):
        a = 2 * math.pi * (k + .5) / 8; bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); me = bpy.data.meshes.new('kostka'); bm.to_mesh(me); bm.free(); o = kit._obj('kostka', me, MOS if k % 2 else LUFA, 'STATEK', .8, 2); o.matrix_world = Matrix.Translation((c.x + math.cos(a) * 34 * U, c.y + math.sin(a) * 34 * U, c.z)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Diagonal((9 * U, 12 * U, 9 * U, 1))
def gun(cx):
    G = dict(where='DZIALO'); tube((cx, 32, -4), (cx, 17, -4), 24, CIEMNA, n=48, bev=2, **G); tube((cx, 17, -4), (cx, 11, -4), 21, SZARA, n=48, bev=2, **G); q = lambda pts, a, b, m, v: prism(pts, a - 4, b - 4, m, v, **G)
    q([(cx - 28, 10), (cx - 27, -3), (cx - 16, -13), (cx + 10, -13), (cx + 26, -4), (cx + 28, 8), (cx + 22, 12), (cx - 22, 12)], -14, 14, JASNA, 3.4); q([(cx - 17, 8), (cx - 13, -7), (cx + 8, -7), (cx + 17, 2), (cx + 17, 8)], -17, 17, STAL, 1.8); q([(cx - 9, 5), (cx - 6, -2), (cx + 6, -2), (cx + 9, 5)], -18.4, 18.4, LAMPA, .6)
    for d in (-11, 3): tube((cx + 24, 1, d), (cx + 74, 1, d), 3.2, LUFA, n=20, bev=.6, **G); tube((cx + 34, 1, d), (cx + 50, 1, d), 5, STAL, n=20, bev=.8, **G); tube((cx + 58, 1, d), (cx + 62, 1, d), 4.4, MOS, n=20, bev=.6, **G); tube((cx + 70, 1, d), (cx + 77, 1, d), 4.6, SZARA, n=20, bev=.8, **G)
gun(548); GUN = (548, -4)
# ── her bows: a round one on either arm, drawn in to the ring she docks by ──
def round_in(o, x0=640, x1=716, k=.52):
    mid = (F + B) / 2
    for v in o.data.vertices: t = max(0, min(1, (v.co.x / U - x0) / (x1 - x0))); v.co.y = (mid + (v.co.y / U - mid) * (1 - k * t * t)) * U
    return o
def dome(yt, y0, y1, r):
    """`y0`, `y1`: her outline at the arm; an arc of three sixteenths of a turn at either corner."""
    cy = (y0 + y1) / 2; h = (y1 - y0) / 2; P_ = lambda r_: [(641, cy - h * r_)] + [(641 + 71 * r_ * math.sin(a * math.pi / 16), cy - h * r_ * math.cos(a * math.pi / 16)) for a in range(3, 14)] + [(641, cy + h * r_)]
    round_in(prism(P_(1), F, B, STAL, 3.2)); [box(626.6, y0, 643, y1, a, b, STAL, .8) for a, b in ((F, -47.5), (Q.DB + 7, B))]; [box(626.6, a, 643, b, -48, Q.DB + 8, STAL, .8) for a, b in ((y0, yt + 17), (yt + 87, y1))]
    for a, b in ((F - 5, F - 1), (B + 1, B + 5)):
        out, inn = P_(.985), P_(.80); n = len(out)
        for i in range(1, n - 1): round_in(prism([out[i - 1], out[i], inn[i], inn[i - 1]] if i % 5 else [out[i - 1], (out[i - 1][0] * .3 + out[i][0] * .7, out[i - 1][1] * .3 + out[i][1] * .7), (inn[i - 1][0] * .3 + inn[i][0] * .7, inn[i - 1][1] * .3 + inn[i][1] * .7), inn[i - 1]], a, b, SZARA if i % 3 else STAL, 1.2))      # a rim of plates
        round_in(prism([(628, cy - h * .74), (650, cy - h * .74), (676, cy - h * .44), (690, cy - h * .06), (690, cy + h * .06), (662, cy + h * .74), (628, cy + h * .74)], a, b, JASNA, 1.8))
        round_in(prism([(633, cy + h * .08), (660, cy + h * .08), (668, cy + h * .22), (650, cy + h * .62), (633, cy + h * .62)], a - (2 if a < 0 else 0), b + (0 if a < 0 else 2), STAL, 1.4)); [round_in(box(637, cy + h * .20 + i * 7, 654, cy + h * .20 + i * 7 + 3.2, a - (3 if a < 0 else 0), b + (0 if a < 0 else 3), CIEMNA, .5)) for i in range(3)]
    slit(652, cy - h * .26, 18, 3.6, F - 5); nit([(633, cy - h * .66), (650, cy - h * .66), (633, cy + h * .68), (656, cy + h * .68)], F - 5.6, 1.6)
    m_, r0 = (F + B) / 2, yt + 48
    tube((694, r0, m_), (716, r0, m_), 25, STAL, n=48, bev=1.8); tube((712, r0, m_), (721, r0, m_), 28, MOS, n=48, bev=1.8); tube((717, r0, m_), (723, r0, m_), 23, STAL, n=48, bev=1.2); tube((719, r0, m_), (724.4, r0, m_), 10, CIEMNA, n=40, bev=1); tube((720, r0, m_), (725, r0, m_), 6, LAMPA, n=32, bev=.6)
    for k in range(8): a = k * math.pi / 4 + .39; tube((719, r0 + math.sin(a) * 17, m_ + math.cos(a) * 17), (724.4, r0 + math.sin(a) * 17, m_ + math.cos(a) * 17), 1.9, SZARA, n=12, bev=.3)
dome(UPY, 38, 181, 0); dome(LOY, 252, 408, 0)
# ── the closed armour ──
D = 'DACH'
def bolt_(x, y, d, r=1.5): o = bolt(x, y, d, LUFA, r); coll('NITY').objects.unlink(o); coll('NITY_DACH').objects.link(o)
def panel(x, y, w=150, m=STAL, m2=JASNA):
    a, b = x + 2, x + w - 2; f = F + 6; box(a, y, b, y + 105, f + 1, f + 7, CIEMNA, .6, where=D); c = x + w / 2
    if w < 60: prism(cham(a + 1, y + 3, b - 1, y + 78, 4), f - 4, f + 3, SZARA, 1.6, where=D); slit(c, y + 40, 5, 50, f - 4, LAMPA, where=D)
    else:
        prism(cham(a, y + 2, b, y + 79, 5), f - 3, f + 3, m, 1.8, where=D); prism([(a + 6, y + 8), (a + 40, y + 8), (a + 26, y + 26), (a + 6, y + 26)], f - 5.4, f, m2, 1.0, where=D); prism([(b - 6, y + 73), (b - 44, y + 73), (b - 30, y + 48), (b - 6, y + 48)], f - 5.4, f, m2, 1.0, where=D); prism([(a + 36, y + 76), (a + 44, y + 62), (b - 52, y + 62), (b - 44, y + 76)], f - 5.4, f, m2, 1.0, where=D)
        prism(cham(c - 30, y + 27, c + 30, y + 49, 4), f - 7, f, SZARA, 1.4, where=D); prism(cham(c - 25, y + 31, c + 25, y + 45, 3), f - 8.4, f - 2, SZYBA, .6, where=D); [bolt_(c + q * 27.5, y + r, f - 7.4, 1.2) for q in (-1, 1) for r in (30, 46)]
        for q in (a + 12, b - 28): [box(q, y + 58 + i * 4.4 if q < c else y + 12 + i * 4.4, q + 14, y + 60.4 + i * 4.4 if q < c else y + 14.4 + i * 4.4, f - 6, f - 3, CIEMNA, .4, where=D) for i in range(3)]
    beam(a, b, [(f - 2, y + 81), (f - 6, y + 85), (f - 6, y + 99), (f - 1, y + 104), (f + 4, y + 104), (f + 4, y + 81)], STAL, 1.0, where=D)
    for q in ((c - 13,) if w < 60 else (a + 12, c - 20, b - 38)): prism(cham(q, y + 86, q + (26 if q != c - 20 else 40), y + 98, 2), f - 8, f - 4, m2 if w > 60 else STAL, .8, where=D); [box(q + 4, y + 88 + i * 3.2, q + (22 if q != c - 20 else 36), y + 89.6 + i * 3.2, f - 9, f - 6, CIEMNA, .3, where=D) for i in range(3)]
for i, (x, y) in enumerate(BAYS): panel(x, y, m=JASNA if i in (1, 3, 5) else STAL, m2=STAL if i in (1, 3, 5) else JASNA)
for y in (UPY, MDY, LOY): panel(278, y, 45)
# ── the picture ──
VIEW = {'B': (32, 24)}
def eye(az, el, scale, target):
    a, e = math.radians(az), math.radians(el); d = Vector((-math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    c = bpy.data.cameras.new('Kamera'); c.type = 'ORTHO'; c.ortho_scale = scale; c.clip_end = 200; o = bpy.data.objects.new('Kamera', c); bpy.context.scene.collection.objects.link(o); o.location = Vector(target) + d * 40; o.rotation_euler = (Vector(target) - o.location).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.camera = o; return o
if __name__ == '__main__':
    OUT, MODE = os.path.abspath(sys.argv[1]), sys.argv[2]; K_ = float(sys.argv[3]) if len(sys.argv) > 3 else 2; N_ = int(sys.argv[4]) if len(sys.argv) > 4 else 32; light()
    for c in bpy.context.view_layer.layer_collection.children: c.exclude = c.name in (('DACH', 'NITY_DACH') if MODE == 'open' else ())
    eye(*VIEW['B'], 960 / 103.2, (4.4, 0, 1.05)); picture(960, 700, OUT, K_, N_, float(os.environ.get('INK', 1.4))); bpy.context.scene.render.use_freestyle = os.environ.get('INK') != '0'
    bpy.ops.render.render(write_still=True); print('ok', OUT, len(bpy.data.objects))
