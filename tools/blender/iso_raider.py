"""ANUBIS IN 3D (a picture in update400, in the fight since update401): Phoenix's raider in view B, after her side view (art/hull_enemy_raider*.png) —
maroon steel, red faceted blades, slits of red light — round the common bays, doors and modules of iso_parts.py. The pictures the game draws her
from: HULL=raider python3 tools/blender/iso_layers.py <dir>, then HULL=raider python3 tools/blender/iso_to_game.py <dir>.
python3 tools/blender/iso_raider.py <out.png> <open|shut> [k 2] [samples 32]: a picture of her alone, 960 x 600 of the game's Full HD pixels, k times over."""
import sys, os, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
import bpy, bmesh, kit
from kit import *
import iso_parts as Q
W, H = 760, 314; reset(); kit.COL.clear(); sheet(W, H); kit.SH = Q.Plain(W, H); random.seed(7)
STAL   = metal('Stal',        (0.066, 0.031, 0.027), worn=(0.42, 0.26, 0.21), rough=0.50, metallic=0.42, wear=0.90, dirt=0.72, grain=0.32, soot=0.35)
JASNA  = metal('Stal jasna',  (0.112, 0.054, 0.046), worn=(0.52, 0.33, 0.27), rough=0.46, metallic=0.38, wear=0.95, dirt=0.66, grain=0.28, soot=0.30)
CIEMNA = metal('Stal ciemna', (0.022, 0.013, 0.013), worn=(0.17, 0.10, 0.09), rough=0.60, metallic=0.50, wear=0.55, dirt=0.60, grain=0.35)
LUFA   = metal('Metal dysz',  (0.115, 0.072, 0.062), worn=(0.62, 0.45, 0.37), rough=0.34, metallic=0.85, wear=0.95, dirt=0.70, grain=0.35, soot=0.35)
CZERW  = metal('Czerwien',    (0.300, 0.009, 0.006), worn=(0.52, 0.11, 0.07), rough=0.46, metallic=0.15, wear=0.80, dirt=0.62, grain=0.30)
GUMA   = metal('Guma',        (0.020, 0.018, 0.018), worn=(0.10, 0.09, 0.08), rough=0.75, metallic=0.05, wear=0.50, dirt=0.50)
SZYBA  = glow('Szyba', (1.0, 0.055, 0.012), 1.0, 6.0, c2=(0.40, 0.012, 0.004)); LAMPA = glow('Lampa', (1.0, 0.16, 0.03), 1.25, 14.0); CZERN = metal('Wnetrze', (0.008, 0.007, 0.007), worn=(0.02, 0.02, 0.02), rough=0.9, metallic=0.0, wear=0.0, dirt=0.4)
M = Q.setup('phoenix', STAL=STAL, JASNA=JASNA, CIEMNA=CIEMNA, LUFA=LUFA, POMAR=CZERW, GUMA=GUMA, LAMPA=LAMPA, CZERN=CZERN)
UPY, LOY = 60, 165; F, B = -60, 50                                  # her near side, her far side
# ── her insides ──
BAYS = [(128, UPY), (323, UPY), (473, UPY), (128, LOY), (323, LOY), (473, LOY)]
FIT = dict(zip(BAYS, ('piloting', 'shields', 'oxygen', 'weapons', 'reactor', 'engines')))
for x, y in BAYS: Q.room(x, y)
Q.room(278, UPY, 45, 'lift', True); Q.room(278, LOY, 45, 'lift')
for y in (UPY, LOY):
    Q.bulk(128, y, False); Q.bulk(278, y); Q.bulk(323, y); Q.bulk(473, y); Q.bow(623, y)
Q.leaves(323, UPY); Q.hatch(623, UPY); Q.lift(278, UPY, LOY); Q.lamps([(x + 75, y) for x, y in BAYS] + [(300, UPY), (300, LOY)])
def fit(kinds):
    """These modules in her bays, and no others."""
    for o in list(coll('MODUL').objects): bpy.data.objects.remove(o)
    for (x, y), k in kinds.items(): Q.module(k, x, y)
fit(FIT)
# ── shapes of her own ──
def both(fn, *a, **k): fn(*a, side=-1, **k); fn(*a, side=1, **k)
def pr(pts, d0, d1, m, bev=1.4, side=-1, **k):
    """A plate on her near side, d0 .. d1 px out from it; side=1: the same on the far one."""
    a, b = (F - d1, F - d0) if side < 0 else (B + d0, B + d1); return prism(pts, a, b, m, bev, **k)
def horn(path, half, thick, m=None, where='STATEK', d=0.0, bev=.7):
    """A blade with a ridge down each side: `path` its middle line (x, y), `half` its half width there, `thick` its half thickness; 0 is a point."""
    bm = bmesh.new(); rows = []; n = len(path)
    for i, ((x, y), h, t) in enumerate(zip(path, half, thick)):
        a, b = path[max(0, i - 1)], path[min(n - 1, i + 1)]; L = math.hypot(b[0] - a[0], b[1] - a[1]) or 1; nx, ny = -(b[1] - a[1]) / L, (b[0] - a[0]) / L; D = d[i] if isinstance(d, (list, tuple)) else d
        rows.append([bm.verts.new(kit.SH.P(x, y, D))] if h == 0 else [bm.verts.new(kit.SH.P(*p)) for p in ((x + nx * h, y + ny * h, D), (x, y, D - t), (x - nx * h, y - ny * h, D), (x, y, D + t))])
    for a, b in zip(rows, rows[1:]):
        for i in range(4):
            j = (i + 1) % 4; f = [a[i], a[j], b[j], b[i]] if len(a) == 4 and len(b) == 4 else [a[i], a[j], b[0]] if len(a) == 4 else [a[0], b[j], b[i]]; bm.faces.new(f)
    for r in (rows[0], rows[-1]):
        if len(r) == 4: bm.faces.new(r)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('ostrze'); bm.to_mesh(me); bm.free(); return kit._obj('ostrze', me, m or CZERW, where, bev, 2, smooth=False)
def slit(cx, cy, w, h, d, m=None, frame=None, where='STATEK', side=-1):
    c = 2.2; o = lambda e: [(cx - w / 2 - e + c, cy - h / 2 - e), (cx + w / 2 + e - c, cy - h / 2 - e), (cx + w / 2 + e, cy - h / 2 - e + c), (cx + w / 2 + e, cy + h / 2 + e - c), (cx + w / 2 + e - c, cy + h / 2 + e), (cx - w / 2 - e + c, cy + h / 2 + e), (cx - w / 2 - e, cy + h / 2 + e - c), (cx - w / 2 - e, cy - h / 2 - e + c)]
    s = -1 if side < 0 else 1; a, b = sorted((d, d + s * 2.4)); prism(o(3), a, b, frame or CIEMNA, .8, where=where); a, b = sorted((d, d + s * 3.4)); prism(o(0), a, b, m or LAMPA, .4, where=where)
def nit(pts, d, r=1.5, m=None): [bolt(x, y, d, m or JASNA, r) for x, y in pts]
# ── the roof and the keel ──
beam(104, 640, [(F, 60), (F - 3, 50), (F + 4, 42), (F + 20, 33), (B - 18, 33), (B - 4, 42), (B + 2, 50), (B, 60)], STAL, 1.6)
beam(104, 640, [(F, 270), (F - 3, 279), (F - 1, 295), (F + 14, 307), (B - 14, 307), (B + 1, 295), (B + 2, 279), (B, 270)], STAL, 1.6)
box(108, 60, 632, 270, B - 8, B, STAL, 1)                            # her far side
for a, b in ((136, 272), (286, 316), (332, 464), (482, 614)):       # the plates of her edges
    for s in (-1, 1): pr([(a, 58), (a + 5, 45.5), (b - 5, 45.5), (b, 58)], 0, 4, JASNA, 1.2, side=s); pr([(a, 272), (b, 272), (b - 5, 285), (a + 5, 285)], 0, 4, JASNA, 1.2, side=s)
    nit([(a + 9, 52), (b - 9, 52), (a + 9, 278), (b - 9, 278)], F - 4.4, 1.4, STAL)
for a, b in ((330, 352), (446, 500), (596, 628)): box(a, 30.5, b, 35, -34, 24, JASNA, 1.2); box(a + 4, 28.8, b - 4, 33, -28, 18, CIEMNA, 1.0)
for x in range(268, 330, 9): box(x, 29.5, x + 4.6, 35, -30, 20, CIEMNA, .8)
for d in (-40, 30): pipe([(262, 34, d), (640, 34, d)], 2.4, LUFA); [tube((x - 2, 34, d), (x + 2, 34, d), 3.6, STAL, n=18, bev=.5) for x in range(276, 640, 26)]
for x in (128, 278, 323, 473, 623):                                  # her red claws at every post: over it and under it
    for s in (-1, 1): pr([(x - 15, 47), (x - 8, 42.5), (x + 8, 42.5), (x + 15, 47), (x + 10, 60), (x + 4.5, 71), (x - 4.5, 71), (x - 10, 60)], 1, 7, CZERW, 1.4, side=s); pr([(x - 15, 285), (x - 10, 271), (x - 4.5, 260), (x + 4.5, 260), (x + 10, 271), (x + 15, 285), (x + 8, 290), (x - 8, 290)], 1, 7, CZERW, 1.4, side=s)
    nit([(x, 52), (x, 280)], F - 7.6, 2.0)
for x in (203, 398, 548): slit(x, 51.6, 20, 2.6, F - 4)
# pods of her legs, vents and the red plate between them
for a in (150, 482):
    for s in (-1, 1): pr([(a, 288), (a + 10, 282), (a + 88, 282), (a + 98, 288), (a + 98, 308), (a, 308)], -4, 6, JASNA, 1.8, side=s); pr([(a + 10, 291), (a + 22, 288), (a + 40, 298), (a + 58, 298), (a + 76, 288), (a + 88, 291), (a + 84, 305), (a + 62, 303), (a + 36, 303), (a + 14, 305)], 4, 10, CZERW, 1.6, side=s); tube((a + 49, 297, F - 12 if s < 0 else B + 4), (a + 49, 297, F - 4 if s < 0 else B + 12), 6, STAL, n=28, bev=1.2)
for a in (262, 402):
    pr([(a, 288), (a + 60, 288), (a + 60, 304), (a, 304)], 0, 3, STAL, 1.0); [beam(a + 5, a + 55, [(F - 5, 292 + i * 3.8), (F - 3.4, 290.4 + i * 3.8), (F - 1, 291 + i * 3.8), (F - 3, 293.4 + i * 3.8)], CIEMNA, .3, 1) for i in range(3)]
pr([(341, 272), (404, 272), (392, 285), (346, 285)], 3, 7, CZERW, 1.4); slit(363, 296, 16, 3, F - 1)
# ── her stern: the bulkhead, two great drives, the red clamps that hold them ──
prism([(96, 42), (128, 42), (128, 298), (96, 298), (88, 276), (88, 176), (94, 160), (88, 146), (88, 62)], F, B, CIEMNA, 1.6); [pr([(104, 50), (124, 50), (124, 152), (112, 156), (104, 146)], 0, 4, STAL, 1.4, side=s) or pr([(104, 184), (112, 172), (124, 176), (124, 290), (104, 290)], 0, 4, STAL, 1.4, side=s) for s in (-1, 1)]
nit([(114, y) for y in (58, 82, 134, 192, 240, 282)], F - 4.4, 1.6)
for cy in (108, 220):
    lathe(cy, -5, [(60, 14), (48, 18), (34, 27), (20, 35), (14, 38.5), (13, 41), (15, 43.5), (22, 45), (24, 47), (31, 47.6), (33, 45.4), (42, 46.6), (44, 49), (51, 49), (53, 46.4), (62, 45), (64, 47), (71, 46), (73, 41), (84, 38), (98, 38), (98, 12)], LUFA)
    lathe(cy, -5, [(20.6, 35.6), (20.6, 36.8), (23, 36.8), (23, 35.6)], CZERW, name='obrecz', cap=False)
    c = kit.SH.P(0, cy, -5)
    for k in range(22):                                              # staves along the drive
        a = 2 * math.pi * k / 22; bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); me = bpy.data.meshes.new('zebro'); bm.to_mesh(me); bm.free(); o = kit._obj('zebro', me, STAL if k % 2 else CIEMNA, 'STATEK', .5, 1)
        o.matrix_world = Matrix.Translation(c) @ Matrix.Rotation(-a, 4, 'X') @ Matrix.Translation((38 * U, 46.4 * U, 0)) @ Matrix.Diagonal((9.4 * U, 2.6 * U, 7.6 * U, 1))
    for s in (-1, 1):
        pr([(60, cy - 56), (86, cy - 56), (116, cy - 30), (116, cy - 14), (98, cy - 14), (74, cy - 38), (62, cy - 46)], -4, 8, CZERW, 2.2, side=s); pr([(116, cy + 14), (116, cy + 30), (86, cy + 56), (60, cy + 56), (62, cy + 46), (74, cy + 38), (98, cy + 14)], -4, 8, CZERW, 2.2, side=s)
        pr([(84, cy - 40), (110, cy - 18), (110, cy - 16.4), (99, cy - 16.4), (80, cy - 36)], 7, 10, JASNA, .8, side=s); pr([(84, cy + 40), (110, cy + 18), (110, cy + 16.4), (99, cy + 16.4), (80, cy + 36)], 7, 10, JASNA, .8, side=s)
    slit(84, cy, 4, 22, F - 1); nit([(70, cy - 50), (107, cy - 24), (70, cy + 50), (107, cy + 24)], F - 8.6, 1.8)
    pr([(76, cy - 17), (92, cy - 17), (92, cy + 17), (76, cy + 17)], -8, 1, STAL, 1.4)
# ── the bridge on her back ──
prism([(136, 44), (152, 16), (162, 8), (240, 8), (252, 16), (270, 44)], -40, 30, STAL, 2.4); prism([(150, 40), (163, 17), (241, 17), (256, 40)], -44, -39, SZYBA, .5); prism([(150, 40), (163, 17), (241, 17), (256, 40)], 29, 34, SZYBA, .5)
prism([(154, 17), (164, 8.6), (240, 8.6), (250, 17)], -47, 37, JASNA, 1.8); prism([(138, 46), (148, 38), (258, 38), (268, 46)], -48, 38, JASNA, 1.6); prism([(182, 46), (190, 38), (218, 38), (226, 46)], -50, 40, CZERW, 1.2)
for a, b in ((184, 176), (221, 229)): tube((a, 17, -45), (b, 39, -45), 1.4, CIEMNA, n=12, bev=0)
box(172, 5.4, 232, 9.4, -26, 16, CIEMNA, 1.2); [box(178 + i * 10, 3.8, 183 + i * 10, 7, -22, 12, JASNA, .8) for i in range(5)]
nit([(166, 13), (202, 13), (238, 13)], -47.6, 1.5)
# ── her two gun sockets ──
for cx in (398, 548):
    prism([(cx - 52, 42), (cx - 42, 31), (cx + 42, 31), (cx + 52, 42)], -46, 36, STAL, 2.0); collar(cx, 24, -4, 38, 27, 12, STAL, 1.4); collar(cx, 18.6, -4, 35, 26, 11, JASNA, 1.6); tube((cx, 31, -4), (cx, 25, -4), 26, CZERN, n=48, bev=0)
    top = kit.SH.P(cx, 18.6, -4)
    for k in range(12): a = 2 * math.pi * (k + .5) / 12; o = bolt(0, 0, 0, STAL, 1.5); o.location = (top.x + math.cos(a) * 30.5 * U, top.y + math.sin(a) * 30.5 * U, top.z); o.scale = (1, 1, .6)
def gun(cx):
    G = dict(where='DZIALO'); tube((cx, 32, -4), (cx, 17, -4), 24, CIEMNA, n=48, bev=2, **G); tube((cx, 17, -4), (cx, 11, -4), 21, STAL, n=48, bev=2, **G); q = lambda pts, a, b, m, v: prism(pts, a - 4, b - 4, m, v, **G)
    q([(cx - 27, 12), (cx - 30, -2), (cx - 10, -13), (cx + 12, -12), (cx + 30, -2), (cx + 28, 8), (cx + 22, 12)], -14, 14, JASNA, 2.4); q([(cx - 16, 8), (cx - 12, -6), (cx + 8, -6), (cx + 16, 2), (cx + 16, 8)], -17, 17, CZERW, 1.6); q([(cx - 9, 5), (cx - 6, -2), (cx + 6, -2), (cx + 9, 5)], -18.4, 18.4, LAMPA, .6)
    for d in (-11, 3): tube((cx + 24, 1, d), (cx + 74, 1, d), 3.2, LUFA, n=20, bev=.6, **G); tube((cx + 34, 1, d), (cx + 50, 1, d), 5, CIEMNA, n=20, bev=.8, **G); tube((cx + 70, 1, d), (cx + 77, 1, d), 4.6, STAL, n=20, bev=.8, **G)
    horn([(cx - 20, -4), (cx - 34, -16), (cx - 50, -20)], [5, 5, 0], [4, 3, 0], d=-4, **G)
gun(548); GUN = (548, -4)                                           # where it turns about
# ── her bow: a blunt wedge, a ring at either deck, and the fangs ──
def wedge(pts, d0, d1, m, bev, k=.42, x0=640, x1=700):
    o = prism(pts, d0, d1, m, bev); mid = (F + B) / 2
    for v in o.data.vertices: t = max(0, min(1, (v.co.x / U - x0) / (x1 - x0))); v.co.y = (mid + (v.co.y / U - mid) * (1 - k * t)) * U
    return o
wedge([(641, 43), (668, 46), (702, 74), (712, 100), (712, 148), (690, 166), (712, 186), (712, 244), (694, 274), (660, 300), (641, 300)], F, B, STAL, 3.0, x1=720)
for a, b in ((F, -47.5), (Q.DB + 7, B)): box(626.6, 42, 643, 300, a, b, STAL, .8)      # round the two chambers behind her hatches: her sides, her roof, what lies between the decks
for a, b in ((42, UPY + 17), (UPY + 87, LOY + 17), (LOY + 87, 300)): box(626.6, a, 643, b, -48, Q.DB + 8, STAL, .8)
for y0, y1 in ((60, 152), (178, 284)):
    for a, b in ((F - 4, F), (B, B + 4)): wedge([(628, y0), (662, y0), (690, y0 + 20), (697, y0 + 34), (697, y1 - 24), (676, y1), (628, y1)], a, b, JASNA, 1.8, x1=720)
    for a, b in ((F - 7, F - 3), (B + 3, B + 7)): wedge([(636, y0 + 9), (658, y0 + 9), (674, y0 + 21), (636, y0 + 21)], a, b, STAL, 1.0, x1=720); wedge([(690, y0 + 40), (696, y0 + 44), (696, y1 - 34), (664, y1 - 6), (650, y1 - 6), (686, y1 - 38)], a, b, CZERW, 1.4, x1=720); [wedge([(636 + q * 7, y1 - 32), (639.6 + q * 7, y1 - 32), (639.6 + q * 7, y1 - 12), (636 + q * 7, y1 - 12)], a, b, CIEMNA, .5, x1=720) for q in range(3)]
    cy = (107 if y0 < 100 else 217); m_ = (F + B) / 2; X = 14
    tube((680 + X, cy, m_), (702 + X, cy, m_), 25, STAL, n=48, bev=1.8); tube((698 + X, cy, m_), (707 + X, cy, m_), 28, CZERW, n=48, bev=1.8); tube((703 + X, cy, m_), (709 + X, cy, m_), 23, STAL, n=48, bev=1.2); tube((705 + X, cy, m_), (710.4 + X, cy, m_), 10, CIEMNA, n=40, bev=1); tube((706 + X, cy, m_), (711 + X, cy, m_), 6, LAMPA, n=32, bev=.6)
    for k in range(8): a = k * math.pi / 4 + .39; tube((705 + X, cy + math.sin(a) * 17, m_ + math.cos(a) * 17), (710.4 + X, cy + math.sin(a) * 17, m_ + math.cos(a) * 17), 1.9, JASNA, n=12, bev=.3)
slit(652, 106, 18, 4, F - 3); slit(652, 230, 18, 4, F - 3); nit([(634, 66), (634, 146), (634, 184), (634, 278)], F - 4.6, 1.6)
for d in (F - 5, B + 5):
    i_ = 1 if d < 0 else -1
    horn([(600, 50), (656, 42), (694, 56), (724, 88)], [7, 10, 9, 0], [5, 7, 6, 0], d=[d - i_, d, d + i_ * 8, d + i_ * 16])  # the brow
    horn([(636, 80), (694, 72), (766, 92)], [10, 14, 0], [6, 9, 0], d=[d - i_ * 2, d + i_ * 5, d + i_ * 20])               # the upper fang
    horn([(716, 104), (694, 142), (640, 196)], [0, 15, 0], [0, 9, 0], d=[d + i_ * 14, d + i_ * 3, d - i_])                  # …and the one that sweeps back under it
    horn([(596, 288), (650, 264), (704, 255), (790, 262)], [8, 13, 14, 0], [5, 8, 9, 0], d=[d - i_ * 2, d, d + i_ * 6, d + i_ * 22])      # the lower one, the longest
    horn([(622, 306), (676, 294), (742, 276)], [9, 14, 0], [5, 9, 0], d=[d - i_ * 2, d + i_ * 4, d + i_ * 18])
    # the crests along her back, the spurs at her stern
    for x, k in ((282, 1), (468, .92), (604, .78)): horn([(x - 26, 50), (x + 6, 33), (x + 50 * k, -2 - 12 * k)], [9, 11, 0], [6, 7, 0], d=[d + i_ * 9, d + i_ * 12, d + i_ * 14])
    horn([(108, 56), (130, 30), (166, -10)], [10, 12, 0], [6, 8, 0], d=[d + i_ * 6, d + i_ * 9, d + i_ * 10]); horn([(118, 52), (72, 34), (14, 46)], [10, 13, 0], [6, 8, 0], d=[d + i_ * 2, d + i_ * 1, d - i_ * 4])
    horn([(116, 164), (66, 162), (12, 174)], [9, 10, 0], [6, 7, 0], d=[d + i_, d - i_ * 1, d - i_ * 6]); horn([(120, 288), (74, 304), (20, 298)], [10, 12, 0], [6, 8, 0], d=[d + i_, d, d - i_ * 5])
# ── the closed armour ──
D = 'DACH'
def bolt_(x, y, d, r=1.5): o = bolt(x, y, d, JASNA, r); coll('NITY').objects.unlink(o); coll('NITY_DACH').objects.link(o)
def panel(x, y, w=150):
    a, b = x + 2, x + w - 2; f = F + 6; box(a, y, b, y + 105, f + 1, f + 7, CIEMNA, .6, where=D); m = x + w / 2
    if w < 60:
        prism([(a + 4, y + 2), (b - 4, y + 2), (b, y + 8), (b, y + 72), (b - 4, y + 78), (a + 4, y + 78), (a, y + 72), (a, y + 8)], f - 5, f + 3, STAL, 1.4, where=D); slit(m, y + 40, 6, 46, f - 5, SZYBA, where=D); [prism([(q, y + 30), (q + s * 7, y + 35), (q + s * 7, y + 45), (q, y + 50)], f - 7, f, CZERW, 1, where=D) for q, s in ((a, 1), (b, -1))]
    else:
        prism([(a + 22, y + 3), (b - 22, y + 3), (b, y + 22), (b, y + 60), (b - 22, y + 78), (a + 22, y + 78), (a, y + 60), (a, y + 22)], f - 7, f + 3, JASNA, 2.0, where=D); prism([(a + 40, y + 5), (b - 40, y + 5), (b - 46, y + 10), (a + 46, y + 10)], f - 9, f, STAL, .8, where=D); prism([(a + 38, y + 76), (a + 44, y + 68), (b - 44, y + 68), (b - 38, y + 76)], f - 9, f, STAL, .8, where=D)
        for q, s in ((a, 1), (b, -1)):
            for t, z in ((y + 2, 1), (y + 78, -1)): prism([(q, t), (q + s * 33, t), (q + s * 33, t + z * 3), (q + s * 14, t + z * 24), (q, t + z * 24)], f - 9, f, CZERW, 1.6, where=D); bolt_(q + s * 24, t + z * 6, f - 9.4); bolt_(q + s * 6, t + z * 18, f - 9.4)
        slit(m, y + 40, 52, 7, f - 7, SZYBA, where=D); [box(m + q - .8, y + 35.6, m + q + .8, y + 44.4, f - 11.4, f - 8, CIEMNA, .2, where=D) for q in (-13, 13)]
    beam(a, b, [(f - 3, y + 80), (f - 8, y + 84), (f - 8, y + 98), (f - 2, y + 104), (f + 4, y + 104), (f + 4, y + 80)], STAL, 1.0, where=D)
    for q in ((m - 13,) if w < 60 else (a + 14, b - 40)): [box(q, y + 86.5 + i * 4, q + 26, y + 88.6 + i * 4, f - 9.4, f - 6, CIEMNA, .5, where=D) for i in range(3)]
for x, y in BAYS: panel(x, y)
panel(278, UPY, 45); panel(278, LOY, 45)
# ── the picture ──
VIEW = {'B': (32, 24)}
AT = [(323, UPY), (473, UPY), (323, LOY), (473, LOY)]; HATCH = (600, 145, 680, 275)      # for iso_layers.py: bays with a door on their left; where her hatch is in the frame
def eye(az, el, scale, target):
    a, e = math.radians(az), math.radians(el); d = Vector((-math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    c = bpy.data.cameras.new('Kamera'); c.type = 'ORTHO'; c.ortho_scale = scale; c.clip_end = 200; o = bpy.data.objects.new('Kamera', c); bpy.context.scene.collection.objects.link(o); o.location = Vector(target) + d * 40; o.rotation_euler = (Vector(target) - o.location).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.camera = o; return o
if __name__ == '__main__':
    OUT, MODE = os.path.abspath(sys.argv[1]), sys.argv[2]; K_ = float(sys.argv[3]) if len(sys.argv) > 3 else 2; N_ = int(sys.argv[4]) if len(sys.argv) > 4 else 32; light()
    for c in bpy.context.view_layer.layer_collection.children: c.exclude = c.name in (('DACH', 'NITY_DACH') if MODE == 'open' else ())
    eye(*VIEW['B'], 960 / 103.2, (4.4, 0, 1.55)); picture(960, 600, OUT, K_, N_, float(os.environ.get('INK', 1.4))); bpy.context.scene.render.use_freestyle = os.environ.get('INK') != '0'
    if os.environ.get('CROP'): a, b, c_, d = (float(v) for v in os.environ['CROP'].split(',')); q = bpy.context.scene.render; q.use_border = True; q.use_crop_to_border = False; q.border_min_x, q.border_max_x, q.border_min_y, q.border_max_y = a / 960, c_ / 960, 1 - d / 600, 1 - b / 600      # only this part of it
    bpy.ops.render.render(write_still=True); print('ok', OUT, len(bpy.data.objects))
