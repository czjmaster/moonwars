"""WHAT EVERY HOUSE BUILDS ITS HULLS OF (update402): its metals and its own shapes — drives, a bridge, gun sockets, guns, bows, the plates of the closed
armour — so a new hull is a list of places. Her insides come from iso_parts.py.
    from iso_house import *; begin('pegasus', seed)      metals and an empty scene; then N.STAL, N.JASNA … are the house's
Coordinates as in iso_parts.py: the pixels of the side picture, depth d; her near side is F, her far side B. What stands on her side goes on both."""
import sys, os, math, random
import bpy, bmesh, kit
from kit import *
import iso_parts as Q
from iso_parts import N
F, B = -60, 50
UPY, MDY, LOY = 60, 165, 270                                        # the ceilings of three decks; a hull of two has UPY and MDY
METALS = {
    'terra': dict(                                                  # as on Bastet (hull_scout.py)
        STAL=('Stal', (0.086, 0.063, 0.047), dict(worn=(0.50, 0.42, 0.33), rough=0.50, metallic=0.45, wear=0.95, dirt=0.72, grain=0.30, soot=0.30)),
        JASNA=('Stal jasna', (0.140, 0.105, 0.079), dict(worn=(0.60, 0.51, 0.41), rough=0.46, metallic=0.40, wear=1.0, dirt=0.66, grain=0.26, soot=0.28)),
        CIEMNA=('Stal ciemna', (0.026, 0.021, 0.019), dict(worn=(0.20, 0.17, 0.14), rough=0.60, metallic=0.50, wear=0.55, dirt=0.60, grain=0.35)),
        LUFA=('Metal dysz', (0.100, 0.088, 0.078), dict(worn=(0.60, 0.53, 0.45), rough=0.34, metallic=0.85, wear=0.95, dirt=0.70, grain=0.35, soot=0.35)),
        POMAR=('Pomaranczowy', (0.520, 0.128, 0.008), dict(worn=(0.40, 0.30, 0.22), rough=0.44, metallic=0.20, wear=0.95, dirt=0.62, grain=0.22)),
        GUMA=('Guma', (0.020, 0.018, 0.018), dict(worn=(0.10, 0.09, 0.08), rough=0.75, metallic=0.05, wear=0.50, dirt=0.50))),
    'phoenix': dict(
        STAL=('Stal', (0.066, 0.031, 0.027), dict(worn=(0.42, 0.26, 0.21), rough=0.50, metallic=0.42, wear=0.90, dirt=0.72, grain=0.32, soot=0.35)),
        JASNA=('Stal jasna', (0.112, 0.054, 0.046), dict(worn=(0.52, 0.33, 0.27), rough=0.46, metallic=0.38, wear=0.95, dirt=0.66, grain=0.28, soot=0.30)),
        CIEMNA=('Stal ciemna', (0.022, 0.013, 0.013), dict(worn=(0.17, 0.10, 0.09), rough=0.60, metallic=0.50, wear=0.55, dirt=0.60, grain=0.35)),
        LUFA=('Metal dysz', (0.115, 0.072, 0.062), dict(worn=(0.62, 0.45, 0.37), rough=0.34, metallic=0.85, wear=0.95, dirt=0.70, grain=0.35, soot=0.35)),
        POMAR=('Czerwien', (0.300, 0.009, 0.006), dict(worn=(0.52, 0.11, 0.07), rough=0.46, metallic=0.15, wear=0.80, dirt=0.62, grain=0.30)),
        GUMA=('Guma', (0.020, 0.018, 0.018), dict(worn=(0.10, 0.09, 0.08), rough=0.75, metallic=0.05, wear=0.50, dirt=0.50))),
    'aquarius': dict(
        STAL=('Stal', (0.026, 0.050, 0.078), dict(worn=(0.24, 0.34, 0.43), rough=0.48, metallic=0.42, wear=0.88, dirt=0.70, grain=0.30, soot=0.30)),
        JASNA=('Stal jasna', (0.034, 0.118, 0.142), dict(worn=(0.33, 0.50, 0.53), rough=0.46, metallic=0.36, wear=0.92, dirt=0.64, grain=0.28, soot=0.25)),
        SZARA=('Stal szara', (0.120, 0.150, 0.165), dict(worn=(0.45, 0.54, 0.58), rough=0.46, metallic=0.40, wear=0.90, dirt=0.66, grain=0.28)),
        CIEMNA=('Stal ciemna', (0.011, 0.017, 0.026), dict(worn=(0.10, 0.15, 0.20), rough=0.60, metallic=0.50, wear=0.55, dirt=0.60, grain=0.35)),
        LUFA=('Metal dysz', (0.072, 0.082, 0.092), dict(worn=(0.52, 0.58, 0.62), rough=0.30, metallic=0.88, wear=0.95, dirt=0.66, grain=0.32, soot=0.30)),
        POMAR=('Mosiadz kadluba', (0.330, 0.165, 0.060), dict(worn=(0.80, 0.56, 0.32), rough=0.38, metallic=0.70, wear=0.85, dirt=0.60, grain=0.25)),
        GUMA=('Guma', (0.016, 0.018, 0.021), dict(worn=(0.08, 0.09, 0.10), rough=0.75, metallic=0.05, wear=0.50, dirt=0.50))),
    'pegasus': dict(
        STAL=('Stal', (0.235, 0.265, 0.310), dict(worn=(0.66, 0.72, 0.80), rough=0.44, metallic=0.30, wear=0.80, dirt=0.62, grain=0.24, soot=0.22)),
        JASNA=('Stal jasna', (0.420, 0.455, 0.505), dict(worn=(0.80, 0.85, 0.92), rough=0.40, metallic=0.22, wear=0.75, dirt=0.58, grain=0.20, soot=0.18)),
        SZARA=('Stal szara', (0.105, 0.128, 0.160), dict(worn=(0.42, 0.49, 0.57), rough=0.48, metallic=0.42, wear=0.85, dirt=0.64, grain=0.28)),
        CIEMNA=('Stal ciemna', (0.024, 0.031, 0.042), dict(worn=(0.16, 0.20, 0.26), rough=0.60, metallic=0.50, wear=0.55, dirt=0.55, grain=0.30)),
        LUFA=('Metal dysz', (0.078, 0.090, 0.108), dict(worn=(0.55, 0.61, 0.68), rough=0.30, metallic=0.88, wear=0.95, dirt=0.62, grain=0.30, soot=0.30)),
        POMAR=('Blekit', (0.050, 0.235, 0.430), dict(worn=(0.45, 0.70, 0.90), rough=0.38, metallic=0.25, wear=0.80, dirt=0.50, grain=0.22)),
        GUMA=('Guma', (0.018, 0.020, 0.024), dict(worn=(0.09, 0.10, 0.11), rough=0.75, metallic=0.05, wear=0.50, dirt=0.50))),
}
LIGHTS = {'terra': (((1.0, 0.36, 0.03), 0.95, 5.0, (0.42, 0.075, 0.004)), ((0.80, 0.86, 0.10), 1.15, 14.0)), 'phoenix': (((1.0, 0.055, 0.012), 1.0, 6.0, (0.40, 0.012, 0.004)), ((1.0, 0.16, 0.03), 1.25, 14.0)), 'aquarius': (((0.05, 0.55, 1.0), 1.0, 6.0, (0.01, 0.10, 0.32)), ((0.06, 0.85, 1.0), 1.2, 13.0)), 'pegasus': (((0.04, 0.42, 0.85), 1.0, 5.0, (0.01, 0.12, 0.34)), ((0.05, 0.72, 1.0), 1.25, 14.0))}
def begin(house, seed=7, w=900):
    reset(); kit.COL.clear(); sheet(w, 314); kit.SH = Q.Plain(w, 314); random.seed(seed); kit._BOLT.clear()
    m = {k: metal(n, c, **o) for k, (n, c, o) in METALS[house].items()}; g, l = LIGHTS[house]
    m['LAMPA'] = glow('Lampa', *l); m['CZERN'] = metal('Wnetrze', (0.007, 0.007, 0.008), worn=(0.02, 0.02, 0.02), rough=0.9, metallic=0.0, wear=0.0, dirt=0.4); Q.setup(house, **m); Q.M['SZYBA'] = glow('Szyba', *g[:3], c2=g[3]); return Q.M

# ── common to all ──
def pr(pts, d0, d1, m, bev=1.4, side=0, **k):
    """A plate on her near side, d0 .. d1 px out from it, and the same on the far one (`side` -1, 1: one of them)."""
    for s in ((-1, 1) if side == 0 else (side,)): a, b = (F - d1, F - d0) if s < 0 else (B + d0, B + d1); prism(pts, a, b, m, bev, **k)
def shifted(fn, dx):
    """What `fn` builds, `dx` px further ahead (update407: a stern that does not stand on the hindmost wall)."""
    old = set(bpy.data.objects); r = fn()
    for o in bpy.data.objects:
        if o not in old: o.location.x += dx * U
    return r
def cham(x0, y0, x1, y1, c): return [(x0 + c, y0), (x1 - c, y0), (x1, y0 + c), (x1, y1 - c), (x1 - c, y1), (x0 + c, y1), (x0, y1 - c), (x0, y0 + c)]
def slit(cx, cy, w, h, d, m=None, frame=None, where='STATEK'):
    """A lamp in a dark frame on her near side: `d` where it stands."""
    prism(cham(cx - w / 2 - 3, cy - h / 2 - 3, cx + w / 2 + 3, cy + h / 2 + 3, 2.4), d - 2.4, d, frame or N.CIEMNA, .8, where=where); prism(cham(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2, min(w, h) * .4), d - 3.4, d, m or N.LAMPA, .4, where=where)
def nit(pts, d, r=1.5, m=None): [bolt(x, y, d, m or N.JASNA, r) for x, y in pts]
def bolt_(x, y, d, m, r=1.5): o = bolt(x, y, d, m, r); coll('NITY').objects.unlink(o); coll('NITY_DACH').objects.link(o)      # …on the closed armour
def narrow(o, x0, x1, k, p=1):
    """Drawn in towards her middle from x0 to x1: `k` of her width at the tip; p=2 as a dome."""
    mid = (F + B) / 2
    for v in o.data.vertices: t = max(0, min(1, (v.co.x / U - x0) / (x1 - x0))); v.co.y = (mid + (v.co.y / U - mid) * (1 - k * t ** p)) * U
    return o
def ribbed(x0, x1, y, d, r, step=9, m=None, m2=None):
    """A thick pipe along her with collars close together."""
    tube((x0, y, d), (x1, y, d), r, m or N.LUFA, n=32, bev=.6); n = max(2, int((x1 - x0) / step)); [tube((x0 + (i + .5) * (x1 - x0) / n - step * .24, y, d), (x0 + (i + .5) * (x1 - x0) / n + step * .24, y, d), r + 1.5, (m2 or N.STAL) if i % 3 else N.LUFA, n=32, bev=.8) for i in range(n)]
def elbow(pts, r, m=None, rings=True):
    """A pipe round corners, a collar at every bend."""
    pipe(pts, r, m or N.LUFA); [ring(p, r + .4, 1.6, N.CIEMNA, axis='X' if abs(q[0] - p[0]) > abs(q[1] - p[1]) else 'Z') for p, q in zip(pts[1:-1], pts[2:])] if rings else None
def cubes(cx, y, d, r, n, size, ms):
    """Blocks round a socket."""
    c = kit.SH.P(cx, y, d)
    for k in range(n):
        a = 2 * math.pi * (k + .5) / n; bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); me = bpy.data.meshes.new('kostka'); bm.to_mesh(me); bm.free(); o = kit._obj('kostka', me, ms[k % len(ms)], 'STATEK', .8, 2)
        o.matrix_world = Matrix.Translation((c.x + math.cos(a) * r * U, c.y + math.sin(a) * r * U, c.z)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Diagonal((size[0] * U, size[1] * U, size[2] * U, 1))
def staves(cy, d, x, r, n, size, ms):
    """Ribs along a drive, all round it."""
    c = kit.SH.P(0, cy, d)
    for k in range(n):
        a = 2 * math.pi * k / n; bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); me = bpy.data.meshes.new('zebro'); bm.to_mesh(me); bm.free(); o = kit._obj('zebro', me, ms[k % len(ms)], 'STATEK', .5, 1)
        o.matrix_world = Matrix.Translation(c) @ Matrix.Rotation(-a, 4, 'X') @ Matrix.Translation((x * U, r * U, 0)) @ Matrix.Diagonal((size[0] * U, size[1] * U, size[2] * U, 1))
def roof(x0, x1, y=60, m=None): return beam(x0, x1, [(F, y), (F - 3, y - 10), (F + 4, y - 18), (F + 18, y - 26), (B - 16, y - 26), (B - 4, y - 18), (B + 2, y - 10), (B, y)], m or N.STAL, 1.8)
def keel(x0, x1, y, h=37, m=None): return beam(x0, x1, [(F, y), (F - 3, y + min(9, h * .4)), (F - 1, y + h - min(12, h * .45)), (F + 14, y + h), (B - 14, y + h), (B + 1, y + h - min(12, h * .45)), (B + 2, y + min(9, h * .4)), (B, y)], m or N.STAL, 1.8)
def arm_roof(x0, x1, y, m=None): return beam(x0, x1, [(F, y), (F - 3, y - 6), (F, y - 11), (F + 8, y - 16), (B - 8, y - 16), (B, y - 11), (B + 2, y - 6), (B, y)], m or N.STAL, 1.6)      # the top of a deck that has nothing above it
def far(x0, y0, x1, y1): return box(x0, y0, x1, y1, B - 8, B, N.STAL, 1)
def hollow(x, y0, y1, yts):
    """Round the chamber behind a hatch: her bow is solid only beyond it. `yts`: the ceilings of the decks that open here."""
    [box(x + 3.6, y0, x + 20, y1, a, b, N.STAL, .8) for a, b in ((F, -47.5), (Q.DB + 7, B))]; Y = y0
    for yt in yts: box(x + 3.6, Y, x + 20, yt + 17, -48, Q.DB + 8, N.STAL, .8); Y = yt + 87
    if Y < y1: box(x + 3.6, Y, x + 20, y1, -48, Q.DB + 8, N.STAL, .8)
def port(x, cy, m=None):
    """The ring others dock at, in the face of a bow: `x` its front."""
    c = (F + B) / 2; m = m or N.POMAR; tube((x - 28, cy, c), (x - 6, cy, c), 25, N.STAL, n=48, bev=1.8); tube((x - 10, cy, c), (x - 1, cy, c), 28, m, n=48, bev=1.8); tube((x - 5, cy, c), (x + 1, cy, c), 23, N.STAL, n=48, bev=1.2); tube((x - 3, cy, c), (x + 2.4, cy, c), 10, N.CIEMNA, n=40, bev=1); tube((x - 2, cy, c), (x + 3, cy, c), 6, N.LAMPA, n=32, bev=.6)
    for k in range(8): a = k * math.pi / 4 + .39; tube((x - 3, cy + math.sin(a) * 17, c + math.cos(a) * 17), (x + 2.4, cy + math.sin(a) * 17, c + math.cos(a) * 17), 1.9, N.JASNA, n=12, bev=.3)
def insides(bays, bows, lift, decks, fit_, low_ends=(), hangars=()):
    """Her rooms, walls, doors, lift and lamps. `bays`: {ceiling: [left walls]}, `bows`: [(wall, ceiling)] with a hatch, `lift`: its left wall (a tuple: of two or more, update407), `decks`:
    every ceiling the lift passes, `low_ends`: [(wall, ceiling)] shut with a bare wall, `hangars`: the bays that are two in one (update407). In the layers for the game there is one door and one hatch."""
    L = [(x, y) for y, xs in bays.items() for x in xs]; one = 'LAYERS' in vars(sys.modules['__main__'])
    wide = lambda x, y: 300 if (x, y) in hangars else 150; lifts = tuple(lift) if isinstance(lift, (tuple, list)) else (lift,); lift = lifts[0]
    for x, y in L: Q.room(x, y, wide(x, y), 'hangar' if (x, y) in hangars else None)
    for l in lifts: [Q.room(l, y, 45, 'lift', y != decks[-1]) for y in decks]
    ends = {(x, y) for x, y in bows} | set(low_ends); walls = {(x, y) for x, y in L} | {(x + wide(x, y), y) for x, y in L} | {(l + k, y) for l in lifts for y in decks for k in (0, 45)}; first = {(min([x for x in xs] + ([lift] if y in decks else [])), y) for y, xs in bays.items()} | {(lift, y) for y in decks if y not in bays}
    for x, y in sorted(walls - ends): Q.bulk(x, y, (x, y) not in first)
    for x, y in low_ends: Q.bulk(x, y, False)
    for x, y in bows: Q.bow(x, y)
    doors = sorted(walls - ends - first)
    for x, y in ([(lift + 45, decks[0])] if one else doors): Q.leaves(x, y)
    for x, y in (bows[:1] if one else bows): Q.hatch(x, y)
    [Q.lift(l, decks[0], decks[-1]) for l in lifts]; Q.lamps([(x + 75 + i, y) for x, y in L for i in range(0, wide(x, y), 150)] + [(l + 22, y) for l in lifts for y in decks])
    for (x, y), k in fit_.items(): Q.module(k, x, y)
def fit(kinds):
    """These modules in her bays, and no others."""
    for o in list(coll('MODUL').objects): bpy.data.objects.remove(o)
    for (x, y), k in kinds.items(): Q.module(k, x, y)

# ══ PHOENIX: maroon plates, red faceted blades ══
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
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('ostrze'); bm.to_mesh(me); bm.free(); return kit._obj('ostrze', me, m or N.POMAR, where, bev, 2, smooth=False)
def horns(path, half, thick, lean):
    """The same blade on both her sides; `lean`: how far it leans in, over her, at every point."""
    for d, s in ((F - 5, 1), (B + 5, -1)): horn(path, half, thick, d=[d + s * q for q in lean])
def px_claw(x, y, up=True):
    """The red claw at a post: over it (y the roof's edge) or under it (y the keel's). Along the roof there are none since update411 (jj 1.01: „czerwone wypustki na górnym pokładzie, które zasłaniają info modułów, zlikwiduj”)."""
    if up: return
    s = 1 if up else -1; pr([(x - 15, y - 13 * s), (x - 8, y - 17.5 * s), (x + 8, y - 17.5 * s), (x + 15, y - 13 * s), (x + 10, y), (x + 4.5, y + 11 * s), (x - 4.5, y + 11 * s), (x - 10, y)], 1, 7, N.POMAR, 1.4); nit([(x, y - 9 * s)], F - 7.6, 2.0)
def px_edge(a, b, y, up=True):
    """A plate along her edge: `y` the roof's line or the keel's."""
    s = 1 if up else -1; pr([(a, y - 2 * s), (a + 5, y - 14.5 * s), (b - 5, y - 14.5 * s), (b, y - 2 * s)], 0, 4, N.JASNA, 1.2); nit([(a + 9, y - 8 * s), (b - 9, y - 8 * s)], F - 4.4, 1.4, N.STAL)
def px_legs(a, y):
    pr([(a, y + 18), (a + 10, y + 12), (a + 88, y + 12), (a + 98, y + 18), (a + 98, y + 38), (a, y + 38)], -4, 6, N.JASNA, 1.8); pr([(a + 10, y + 21), (a + 22, y + 18), (a + 40, y + 28), (a + 58, y + 28), (a + 76, y + 18), (a + 88, y + 21), (a + 84, y + 35), (a + 62, y + 33), (a + 36, y + 33), (a + 14, y + 35)], 4, 10, N.POMAR, 1.6)
    for q in ((F - 12, F - 4), (B + 4, B + 12)): tube((a + 49, y + 27, q[0]), (a + 49, y + 27, q[1]), 6, N.STAL, n=28, bev=1.2)
def px_vent(a, y): pr([(a, y + 18), (a + 60, y + 18), (a + 60, y + 34), (a, y + 34)], 0, 3, N.STAL, 1.0); [beam(a + 5, a + 55, [(F - 5, y + 22 + i * 3.8), (F - 3.4, y + 20.4 + i * 3.8), (F - 1, y + 21 + i * 3.8), (F - 3, y + 23.4 + i * 3.8)], N.CIEMNA, .3, 1) for i in range(3)]
def px_drive(cy):
    lathe(cy, -5, [(60, 14), (48, 18), (34, 27), (20, 35), (14, 38.5), (13, 41), (15, 43.5), (22, 45), (24, 47), (31, 47.6), (33, 45.4), (42, 46.6), (44, 49), (51, 49), (53, 46.4), (62, 45), (64, 47), (71, 46), (73, 41), (84, 38), (98, 38), (98, 12)], N.LUFA); lathe(cy, -5, [(20.6, 35.6), (20.6, 36.8), (23, 36.8), (23, 35.6)], N.POMAR, name='obrecz', cap=False); staves(cy, -5, 38, 46.4, 22, (9.4, 2.6, 7.6), (N.CIEMNA, N.STAL))
    pr([(60, cy - 56), (86, cy - 56), (116, cy - 30), (116, cy - 14), (98, cy - 14), (74, cy - 38), (62, cy - 46)], -4, 8, N.POMAR, 2.2); pr([(116, cy + 14), (116, cy + 30), (86, cy + 56), (60, cy + 56), (62, cy + 46), (74, cy + 38), (98, cy + 14)], -4, 8, N.POMAR, 2.2)
    pr([(84, cy - 40), (110, cy - 18), (110, cy - 16.4), (99, cy - 16.4), (80, cy - 36)], 7, 10, N.JASNA, .8); pr([(84, cy + 40), (110, cy + 18), (110, cy + 16.4), (99, cy + 16.4), (80, cy + 36)], 7, 10, N.JASNA, .8); slit(84, cy, 4, 22, F - 1); nit([(70, cy - 50), (107, cy - 24), (70, cy + 50), (107, cy + 24)], F - 8.6, 1.8); pr([(76, cy - 17), (92, cy - 17), (92, cy + 17), (76, cy + 17)], -8, 1, N.STAL, 1.4)
def px_bridge():
    prism([(136, 44), (152, 16), (162, 8), (240, 8), (252, 16), (270, 44)], -40, 30, N.STAL, 2.4)
    for a, b in ((-44, -39), (29, 34)): prism([(150, 40), (163, 17), (241, 17), (256, 40)], a, b, N.SZYBA, .5)
    prism([(154, 17), (164, 8.6), (240, 8.6), (250, 17)], -47, 37, N.JASNA, 1.8); prism([(138, 46), (148, 38), (258, 38), (268, 46)], -48, 38, N.JASNA, 1.6); prism([(182, 46), (190, 38), (218, 38), (226, 46)], -50, 40, N.POMAR, 1.2)
    for a, b in ((184, 176), (221, 229)): tube((a, 17, -45), (b, 39, -45), 1.4, N.CIEMNA, n=12, bev=0)
    box(172, 5.4, 232, 9.4, -26, 16, N.CIEMNA, 1.2); [box(178 + i * 10, 3.8, 183 + i * 10, 7, -22, 12, N.JASNA, .8) for i in range(5)]; nit([(166, 13), (202, 13), (238, 13)], -47.6, 1.5)
def px_socket(cx):
    prism([(cx - 52, 42), (cx - 42, 31), (cx + 42, 31), (cx + 52, 42)], -46, 36, N.STAL, 2.0); collar(cx, 24, -4, 38, 27, 12, N.STAL, 1.4); collar(cx, 18.6, -4, 35, 26, 11, N.JASNA, 1.6); tube((cx, 31, -4), (cx, 25, -4), 26, N.CZERN, n=48, bev=0); top = kit.SH.P(cx, 18.6, -4)
    for k in range(12): a = 2 * math.pi * (k + .5) / 12; o = bolt(0, 0, 0, N.STAL, 1.5); o.location = (top.x + math.cos(a) * 30.5 * U, top.y + math.sin(a) * 30.5 * U, top.z); o.scale = (1, 1, .6)
def _gun(cx, body, waist, ms, collars=None):
    """A turret in a socket: `body` its outline, `ms`: its metal, its waist's; two barrels ahead."""
    G = dict(where='DZIALO'); tube((cx, 32, -4), (cx, 17, -4), 24, N.CIEMNA, n=48, bev=2, **G); tube((cx, 17, -4), (cx, 11, -4), 21, N.STAL, n=48, bev=2, **G); q = lambda pts, a, b, m, v: prism([(cx + x, y) for x, y in pts], a - 4, b - 4, m, v, **G)
    q(body, -14, 14, ms[0], 2.6); q(waist, -17, 17, ms[1], 1.6); q([(-9, 5), (-6, -2), (6, -2), (9, 5)], -18.4, 18.4, N.LAMPA, .6)
    for d in (-11, 3): tube((cx + 24, 1, d), (cx + 74, 1, d), 3.2, N.LUFA, n=20, bev=.6, **G); tube((cx + 34, 1, d), (cx + 50, 1, d), 5, N.CIEMNA, n=20, bev=.8, **G); tube((cx + 70, 1, d), (cx + 77, 1, d), 4.6, N.STAL, n=20, bev=.8, **G); tube((cx + 58, 1, d), (cx + 62, 1, d), 4.4, collars, n=20, bev=.6, **G) if collars else None
def px_gun(cx): _gun(cx, [(-27, 12), (-32, 0), (-26, -8), (-8, -13), (12, -12), (30, -2), (28, 8), (22, 12)], [(-16, 8), (-12, -6), (8, -6), (16, 2), (16, 8)], (N.JASNA, N.POMAR))
def px_panel(x, y, w=150):
    a, b = x + 2, x + w - 2; f = F + 6; D = dict(where='DACH'); box(a, y, b, y + 105, f + 1, f + 7, N.CIEMNA, .6, **D); m = x + w / 2
    if w < 60: prism([(a + 4, y + 2), (b - 4, y + 2), (b, y + 8), (b, y + 72), (b - 4, y + 78), (a + 4, y + 78), (a, y + 72), (a, y + 8)], f - 5, f + 3, N.STAL, 1.4, **D); slit(m, y + 40, 6, 46, f - 5, N.SZYBA, **D); [prism([(q, y + 30), (q + s * 7, y + 35), (q + s * 7, y + 45), (q, y + 50)], f - 7, f, N.POMAR, 1, **D) for q, s in ((a, 1), (b, -1))]
    else:
        prism([(a + 22, y + 3), (b - 22, y + 3), (b, y + 22), (b, y + 60), (b - 22, y + 78), (a + 22, y + 78), (a, y + 60), (a, y + 22)], f - 7, f + 3, N.JASNA, 2.0, **D); prism([(a + 40, y + 5), (b - 40, y + 5), (b - 46, y + 10), (a + 46, y + 10)], f - 9, f, N.STAL, .8, **D); prism([(a + 38, y + 76), (a + 44, y + 68), (b - 44, y + 68), (b - 38, y + 76)], f - 9, f, N.STAL, .8, **D)
        for q, s in ((a, 1), (b, -1)):
            for t, z in ((y + 2, 1), (y + 78, -1)): prism([(q, t), (q + s * 33, t), (q + s * 33, t + z * 3), (q + s * 14, t + z * 24), (q, t + z * 24)], f - 9, f, N.POMAR, 1.6, **D); bolt_(q + s * 24, t + z * 6, f - 9.4, N.JASNA); bolt_(q + s * 6, t + z * 18, f - 9.4, N.JASNA)
        slit(m, y + 40, 52, 7, f - 7, N.SZYBA, **D); [box(m + q - .8, y + 35.6, m + q + .8, y + 44.4, f - 11.4, f - 8, N.CIEMNA, .2, **D) for q in (-13, 13)]
    beam(a, b, [(f - 3, y + 80), (f - 8, y + 84), (f - 8, y + 98), (f - 2, y + 104), (f + 4, y + 104), (f + 4, y + 80)], N.STAL, 1.0, **D)
    for q in ((m - 13,) if w < 60 else (a + 14, b - 40)): [box(q, y + 86.5 + i * 4, q + 26, y + 88.6 + i * 4, f - 9.4, f - 6, N.CIEMNA, .5, **D) for i in range(3)]

def px_stern(cys, y0, y1):
    """The bulkhead her drives stand in, waisted between them."""
    L = [(96, y0), (128, y0), (128, y1), (96, y1), (88, y1 - 22)]
    for a, b in list(zip(cys, cys[1:]))[::-1]: m = (a + b) / 2; L += [(88, m + 15), (94, m - 1), (88, m - 15)]
    prism(L + [(88, y0 + 20)], F, B, N.CIEMNA, 1.6); [pr([(104, cy - 56), (124, cy - 56), (124, cy + 48), (112, cy + 52), (104, cy + 42)], 0, 4, N.STAL, 1.4) for cy in cys]; nit([(114, cy + q) for cy in cys for q in (-48, -24, 26)], F - 4.4, 1.6); [px_drive(cy) for cy in cys]
# (update407, jj 30.12 18:17, of Phoenix: „najbardziej kolce" — the crests on her back, the spurs at her stern and the fangs of her bow are gone. What is hers now is
#  armour: red shields bolted over the dark plates, embers that glow between them, a bow shut like a visor)
def px_shield(a, b, y, up=True, lamp=True):
    """A red shield over her edge, wider than it is tall, an ember in it: `y` the roof's line or the keel's."""
    if up:                                                          # …along the roof a red strip flat on the plates, all of it over the edge: nothing hangs before the bays (update411)
        pr([(a, y - 9), (a + 5, y - 17), (b - 5, y - 17), (b, y - 9)], 3, 5.4, N.POMAR, 1.0); return slit((a + b) / 2, y - 13, min(26, b - a - 52), 2.4, F - 5.8) if lamp else None
    s = 1 if up else -1; m = (a + b) / 2; pr([(a, y - 2 * s), (a + 9, y - 18 * s), (b - 9, y - 18 * s), (b, y - 2 * s), (b - 6, y + 1.4 * s), (a + 6, y + 1.4 * s)], 4, 9, N.POMAR, 1.6); pr([(a + 13, y - 3 * s), (a + 19, y - 13.5 * s), (b - 19, y - 13.5 * s), (b - 13, y - 3 * s)], 8, 10.6, N.STAL, .9); nit([(a + 10, y - 4 * s), (b - 10, y - 4 * s)], F - 9.6, 1.5)
    if lamp: slit(m, y - 8.2 * s, min(26, b - a - 52), 3, F - 10)
def px_ridge(a, b):
    """Her back between what stands on it: a low plate of armour, a red one over it, embers in the seams."""
    prism([(a, 36), (a + 5, 30), (b - 5, 30), (b, 36)], -34, 24, N.JASNA, 1.6); prism([(a + 5, 31.4), (a + 9, 26.6), (b - 9, 26.6), (b - 5, 31.4)], -24, 14, N.POMAR, 1.4); prism([(a + 11, 28.6), (a + 13, 25), (b - 13, 25), (b - 11, 28.6)], -15, 5, N.CIEMNA, .9); [box(a + 15, 24.2, b - 15, 26.4, d - 1, d + 1, N.LAMPA, .3) for d in (-10, -5, 0)] if b - a > 34 else None
def px_gills(a, y0, y1, n=4, side=0):
    """Slats of a hot radiator standing on her side, fire behind them."""
    pr([(a, y0), (a + 7 * n + 4, y0), (a + 7 * n + 4, y1), (a, y1)], 0, 2, N.LAMPA, .4, side); [pr([(a + 1 + i * 7, y0 - 1), (a + 6 + i * 7, y0 - 1), (a + 6 + i * 7, y1 + 1), (a + 1 + i * 7, y1 + 1)], 1, 6, N.STAL, .8, side) for i in range(n)]
def px_visor(x, y0, y1, reach=104, k=.44):
    """Her bow on the wall at x: a blunt wedge from y0 to y1 under a visor — a brow that comes down over it, a chin that comes up, a lit slot where they
    all but meet — red, close to her, nothing that sticks out."""
    h = y1 - y0; T = x + reach; m = y0 + h * .47; nr = lambda o: narrow(o, x + 17, T, k); q = lambda L: [(x + a * reach / 104, y0 + b * h) for a, b in L]
    nr(prism(q([(18, 0), (46, .005), (80, .11), (94, .24), (94, .72), (76, .90), (40, 1), (18, 1)]), F, B, N.STAL, 3.0))
    for a, b in ((F - 5, F), (B, B + 5)):
        s = -1 if a < 0 else 1; o_ = lambda e, w=0: (a - (e if s < 0 else -w), b + (e if s > 0 else -w))
        nr(prism(q([(6, .03), (50, .03), (84, .15), (100, .30), (104, .43), (86, .43), (74, .30), (46, .19), (6, .19)]), *o_(3), N.POMAR, 2.2)); nr(prism(q([(12, .065), (46, .065), (74, .165), (84, .25), (78, .25), (48, .145), (12, .145)]), *o_(5.4), N.JASNA, 1.0))      # the brow
        nr(prism(q([(6, .97), (42, .97), (78, .85), (100, .66), (104, .52), (86, .52), (72, .64), (42, .80), (6, .80)]), *o_(3), N.POMAR, 2.2)); nr(prism(q([(12, .935), (40, .935), (72, .82), (86, .69), (78, .69), (44, .845), (12, .845)]), *o_(5.4), N.JASNA, 1.0))      # the chin
        nr(prism(q([(6, .23), (44, .23), (66, .34), (60, .42), (6, .42)]), *o_(0), N.JASNA, 1.6)); nr(prism(q([(6, .76), (40, .76), (64, .62), (58, .54), (6, .54)]), *o_(0), N.JASNA, 1.6)); nr(prism(q([(8, .45), (94, .45), (94, .505), (8, .505)]), *o_(-1), N.CIEMNA, .6)); nr(prism(q([(30, .462), (92, .462), (92, .493), (30, .493)]), *o_(.6), N.LAMPA, .4))
        [nr(prism(q([(14 + i * 9, .27), (18.6 + i * 9, .27), (18.6 + i * 9, .385), (14 + i * 9, .385)]), *o_(2), N.CIEMNA, .5)) for i in range(4)]; [nr(prism(q([(14 + i * 9, .58), (18.6 + i * 9, .58), (18.6 + i * 9, .70), (14 + i * 9, .70)]), *o_(2), N.CIEMNA, .5)) for i in range(4)]
    nit(q([(10, .11), (56, .115), (10, .89), (54, .88)]), F - 10.8, 1.7)

# ══ AQUARIUS: navy and teal, brass corners, ribbed pipes, round bows ══
def aq_brass(x, y, w=20, h=17, d=0, side=0):
    pr(cham(x - w / 2, y - h / 2, x + w / 2, y + h / 2, 3), d, d + 7, N.POMAR, 1.6, side=side); [bolt(x + q * (w / 2 - 5), y + r * (h / 2 - 4.6), F - d - 7.4, N.LUFA, 1.5) for q in (-1, 1) for r in (-1, 1)]; pr(cham(x - 4, y - 3.4, x + 4, y + 3.4, 1.4), d + 6, d + 8.4, N.CIEMNA, .5, side=-1)
def aq_edges(L, y, up=True, thin=False):
    """Plates along an edge, in three tones by turns: L = [(from, to)], `y` the line it lies on."""
    s = 1 if up else -1; h = 9 if thin else 13
    for i, (a, b) in enumerate(L): pr([(a, y - s * 1), (a + 5, y - s * h), (b - 5, y - s * h), (b, y - s * 1)], 0, 4, (N.SZARA, N.JASNA, N.STAL, N.JASNA)[i % 4], 1.3); nit([(a + 9, y - s * h * .55), (b - 9, y - s * h * .55)], F - 4.4, 1.4, N.SZARA) if not thin else None
def aq_drive(cy):
    lathe(cy, -5, [(58, 12), (46, 17), (33, 24), (22, 29.5), (16, 33), (13, 36), (13.6, 39.6), (18, 41.6), (22, 41.6), (24, 44.6), (31, 46), (33, 48.6), (41, 49.4), (43, 51.6), (53, 51.6), (55, 49.6), (63, 48.8), (65, 46.6), (73, 45), (75, 42), (84, 39), (98, 38), (98, 12)], N.LUFA)
    for x, r in ((20.4, 41.6), (32.4, 46.4), (42.6, 49.8), (54.6, 49.6), (65, 47)): lathe(cy, -5, [(x - 1.5, r), (x - 1.5, r + 1.5), (x + 1.5, r + 1.5), (x + 1.5, r)], N.STAL, name='obrecz', cap=False)
    slit(84, cy, 4, 26, F - 1); pr(cham(74, cy - 21, 95, cy + 21, 5), -9, 1, N.SZARA, 1.6)
    pr([(80, cy - 56), (100, cy - 56), (122, cy - 34), (122, cy - 20), (106, cy - 20), (92, cy - 34), (80, cy - 40)], -3, 6, N.SZARA, 2.0); pr([(122, cy + 20), (122, cy + 34), (100, cy + 56), (80, cy + 56), (80, cy + 40), (92, cy + 34), (106, cy + 20)], -3, 6, N.JASNA, 2.0); nit([(88, cy - 48), (114, cy - 27), (88, cy + 48), (114, cy + 27)], F - 6.6, 1.8, N.SZARA)
def aq_bridge():
    prism([(138, 44), (152, 22), (166, 12), (236, 12), (250, 22), (268, 44)], -40, 30, N.STAL, 3.0)
    for a, b in ((-45, -39), (29, 35)): prism([(152, 39), (166, 19), (238, 19), (254, 39)], a, b, N.SZYBA, .6)
    prism([(156, 21), (167, 12.6), (237, 12.6), (248, 21)], -48, 38, N.SZARA, 2.2); prism([(138, 46), (148, 38.6), (258, 38.6), (268, 46)], -49, 39, N.JASNA, 1.8)
    for a, b in ((180, 171), (202, 202), (224, 235)): tube((a, 20, -45), (b, 39, -45), 1.5, N.LUFA, n=12, bev=0)
    box(174, 9, 230, 13, -26, 16, N.CIEMNA, 1.4); [box(180 + i * 10, 7.4, 185 + i * 10, 11, -22, 12, N.STAL, .8) for i in range(5)]; tube((156, 14, 4), (156, -20, 4), 1.2, N.LUFA, n=12, bev=0); tube((156, -20, 4), (156, -23, 4), 2, N.LAMPA, n=14, bev=.4); nit([(170, 16.6), (202, 16.6), (234, 16.6)], -48.6, 1.5, N.SZARA)
def aq_socket(cx):
    prism([(cx - 50, 42), (cx - 41, 31), (cx + 41, 31), (cx + 50, 42)], -46, 36, N.STAL, 2.0); collar(cx, 24, -4, 38, 27, 12, N.SZARA, 1.6); collar(cx, 18.6, -4, 35, 26, 11, N.STAL, 1.6); tube((cx, 31, -4), (cx, 25, -4), 26, N.CZERN, n=48, bev=0); cubes(cx, 21, -4, 34, 8, (9, 12, 9), (N.LUFA, N.POMAR))
def aq_gun(cx): _gun(cx, [(-28, 10), (-27, -3), (-16, -13), (10, -13), (26, -4), (28, 8), (22, 12), (-22, 12)], [(-17, 8), (-13, -7), (8, -7), (17, 2), (17, 8)], (N.JASNA, N.STAL), N.POMAR)
def aq_legs(a, y):
    pr(cham(a, y + 13, a + 104, y + 38, 6), -5, 5, N.STAL, 2.0); pr([(a + 8, y + 21), (a + 22, y + 16), (a + 82, y + 16), (a + 96, y + 21), (a + 90, y + 34), (a + 66, y + 29), (a + 38, y + 29), (a + 14, y + 34)], 4, 9, N.SZARA, 1.6); tube((a + 52, y + 24, F - 13), (a + 52, y + 24, F - 6), 7, N.JASNA, n=28, bev=1.4); slit(a + 52, y + 16.6, 20, 2.4, F - 9)
def aq_dome(x, yt, y0, y1):
    """A round bow on the wall at x, for the deck under `yt` (a tuple: for all of those, update407); y0, y1: her outline there."""
    yts = tuple(yt) if isinstance(yt, (tuple, list)) else (yt,)
    cy = (y0 + y1) / 2; h = (y1 - y0) / 2; X = x + 18; P_ = lambda r_: [(X, cy - h * r_)] + [(X + 71 * r_ * math.sin(a * math.pi / 16), cy - h * r_ * math.cos(a * math.pi / 16)) for a in range(3, 14)] + [(X, cy + h * r_)]; nr = lambda o: narrow(o, x + 17, x + 93, .52, 2)
    nr(prism(P_(1), F, B, N.STAL, 3.2)); hollow(x, y0, y1, list(yts))
    for a, b in ((F - 5, F - 1), (B + 1, B + 5)):
        out, inn = P_(.985), P_(.80); n = len(out); s = -1 if a < 0 else 1; o_ = lambda q: (a - (q if s < 0 else 0), b + (q if s > 0 else 0))
        for i in range(1, n - 1): nr(prism([out[i - 1], out[i], inn[i], inn[i - 1]] if i % 5 else [out[i - 1], (out[i - 1][0] * .3 + out[i][0] * .7, out[i - 1][1] * .3 + out[i][1] * .7), (inn[i - 1][0] * .3 + inn[i][0] * .7, inn[i - 1][1] * .3 + inn[i][1] * .7), inn[i - 1]], a, b, N.SZARA if i % 3 else N.STAL, 1.2))
        nr(prism([(x + 5, cy - h * .74), (x + 27, cy - h * .74), (x + 53, cy - h * .44), (x + 67, cy - h * .06), (x + 67, cy + h * .06), (x + 39, cy + h * .74), (x + 5, cy + h * .74)], a, b, N.JASNA, 1.8)); nr(prism([(x + 10, cy + h * .08), (x + 37, cy + h * .08), (x + 45, cy + h * .22), (x + 27, cy + h * .62), (x + 10, cy + h * .62)], *o_(2), N.STAL, 1.4)); [nr(box(x + 14, cy + h * .20 + i * 7, x + 31, cy + h * .20 + i * 7 + 3.2, *o_(3), N.CIEMNA, .5)) for i in range(3)]
    slit(x + 29, cy - h * .26, 18, 3.6, F - 5); nit([(x + 10, cy - h * .66), (x + 27, cy - h * .66), (x + 10, cy + h * .68), (x + 33, cy + h * .68)], F - 5.6, 1.6, N.SZARA); [port(x + (99 if len(yts) == 1 else 28 + 71 * math.sqrt(max(0, 1 - ((v + 48 - cy) / h) ** 2))), v + 48) for v in yts]
def aq_panel(x, y, w=150, teal=False):
    m, m2 = (N.JASNA, N.STAL) if teal else (N.STAL, N.JASNA); a, b = x + 2, x + w - 2; f = F + 6; D = dict(where='DACH'); box(a, y, b, y + 105, f + 1, f + 7, N.CIEMNA, .6, **D); c = x + w / 2
    if w < 60: prism(cham(a + 1, y + 3, b - 1, y + 78, 4), f - 4, f + 3, N.SZARA, 1.6, **D); slit(c, y + 40, 5, 50, f - 4, N.LAMPA, **D)
    else:
        prism(cham(a, y + 2, b, y + 79, 5), f - 3, f + 3, m, 1.8, **D); prism([(a + 6, y + 8), (a + 40, y + 8), (a + 26, y + 26), (a + 6, y + 26)], f - 5.4, f, m2, 1.0, **D); prism([(b - 6, y + 73), (b - 44, y + 73), (b - 30, y + 48), (b - 6, y + 48)], f - 5.4, f, m2, 1.0, **D); prism([(a + 36, y + 76), (a + 44, y + 62), (b - 52, y + 62), (b - 44, y + 76)], f - 5.4, f, m2, 1.0, **D)
        prism(cham(c - 30, y + 27, c + 30, y + 49, 4), f - 7, f, N.SZARA, 1.4, **D); prism(cham(c - 25, y + 31, c + 25, y + 45, 3), f - 8.4, f - 2, N.SZYBA, .6, **D); [bolt_(c + q * 27.5, y + r, f - 7.4, N.LUFA, 1.2) for q in (-1, 1) for r in (30, 46)]
        for q in (a + 12, b - 28): [box(q, y + 58 + i * 4.4 if q < c else y + 12 + i * 4.4, q + 14, y + 60.4 + i * 4.4 if q < c else y + 14.4 + i * 4.4, f - 6, f - 3, N.CIEMNA, .4, **D) for i in range(3)]
    beam(a, b, [(f - 2, y + 81), (f - 6, y + 85), (f - 6, y + 99), (f - 1, y + 104), (f + 4, y + 104), (f + 4, y + 81)], N.STAL, 1.0, **D)
    for q in ((c - 13,) if w < 60 else (a + 12, c - 20, b - 38)): prism(cham(q, y + 86, q + (26 if q != c - 20 else 40), y + 98, 2), f - 8, f - 4, m2 if w > 60 else N.STAL, .8, **D); [box(q + 4, y + 88 + i * 3.2, q + (22 if q != c - 20 else 36), y + 89.6 + i * 3.2, f - 9, f - 6, N.CIEMNA, .3, **D) for i in range(3)]

# ══ PEGASUS: bright plates with cut corners, dark pipes behind them, blue blades under her beaks ══
def pg_edges(L, y, up=True, lamp=()):
    """Bright plates along an edge; `lamp`: which of them carry a light."""
    s = 1 if up else -1
    for i, (a, b) in enumerate(L):
        pr([(a, y - s * 1), (a + 1, y - s * 9), (a + 7, y - s * 15), (b - 7, y - s * 15), (b - 1, y - s * 9), (b, y - s * 1)], 0, 5, N.JASNA if i % 2 == 0 else N.STAL, 1.5); nit([(a + 7, y - s * 5), (b - 7, y - s * 5)], F - 5.4, 1.4, N.SZARA)
        if i in lamp: slit((a + b) / 2, y - s * 8, 20, 2.8, F - 5)
def pg_drive(cy, up):
    """`up`: the upper one; its bright bracket comes down to it from the roof, the lower one's up from the keel."""
    lathe(cy, -5, [(58, 12), (44, 18), (30, 26), (18, 32), (12, 36), (12, 39), (16, 42), (23, 43.5), (25, 45.6), (33, 46.4), (35, 48), (58, 48), (60, 46), (72, 44), (74, 40), (86, 38), (98, 38), (98, 12)], N.LUFA); staves(cy, -5, 46.5, 47.6, 20, (20, 3.4, 9.4), (N.SZARA, N.CIEMNA)); lathe(cy, -5, [(26, 46), (26, 47.4), (29, 47.4), (29, 46)], N.LAMPA, name='obrecz', cap=False)
    for k in range(10): a = 2 * math.pi * k / 10; tube((13.4, cy + math.sin(a) * 38.4, -5 + math.cos(a) * 38.4), (17, cy + math.sin(a) * 38.4, -5 + math.cos(a) * 38.4), 3.2, N.LAMPA, n=16, bev=.6)
    s = 1 if up else -1; y = lambda q: cy + s * q; slit(80, cy, 4, 26, F + 3); pr(cham(71, cy - 21, 90, cy + 21, 5), -13, -3, N.STAL, 1.6)
    pr([(100, y(-66)), (136, y(-70)), (136, y(-50)), (120, y(-38)), (110, y(-14)), (100, y(16)), (92, y(40)), (64, y(45)), (58, y(38)), (76, y(31)), (84, y(4)), (94, y(-32))], -5, 6, N.JASNA, 2.4); pr([(102, y(-60)), (128, y(-63)), (128, y(-55)), (114, y(-43)), (104, y(-18)), (98, y(-18)), (100, y(-34))], 5, 8, N.STAL, 1.4); slit(76, y(39), 14, 2.6, F - 6); nit([(88, y(-2)), (92, y(28)), (126, y(-46))], F - 6.6, 1.6, N.SZARA)
    for q in (F - 9, B + 5): tube((90, y(-58), q), (90, y(-58), q + 6), 14, N.JASNA, n=40, bev=1.6)
    tube((90, y(-58), F - 11), (90, y(-58), F - 7), 9, N.CIEMNA, n=32, bev=.8); tube((90, y(-58), F - 12.4), (90, y(-58), F - 9), 6, N.LAMPA, n=32, bev=.8)
def pg_stern(y0, y1):
    prism([(98, y0), (128, y0), (128, y1), (98, y1), (92, y1 - 20), (92, y0 + 20)], F + 3, B - 3, N.SZARA, 1.8)
    for x, d in ((116, F - 1), (123, F - 2), (109, F)): ribbed_v(x, y0 + 26, y1 - 26, d, 2.8)
def ribbed_v(x, y0, y1, d, r):
    """A pipe standing up, collars on it."""
    tube((x, y0, d), (x, y1, d), r, N.LUFA, n=20, bev=.4); n = max(2, int((y1 - y0) / 24)); [tube((x, y0 + (i + .5) * (y1 - y0) / n - 2.4, d), (x, y0 + (i + .5) * (y1 - y0) / n + 2.4, d), r + 1.3, N.STAL, n=20, bev=.5) for i in range(n)]
def pg_bridge():
    prism([(134, 46), (150, 22), (164, 10), (238, 10), (252, 22), (272, 46)], -40, 30, N.STAL, 3.0)
    for a, b in ((-45, -39), (29, 35)): prism([(152, 40), (166, 19), (237, 19), (254, 40)], a, b, N.SZYBA, .8)
    prism([(152, 22), (165, 10.6), (237, 10.6), (250, 22)], -49, 39, N.JASNA, 2.4); prism([(132, 48), (144, 39), (262, 39), (274, 48)], -50, 40, N.JASNA, 2.0)
    for a, b in ((146, 134), (256, 270)): [prism([(a + (4 if a < 200 else -4), 24), (a + (12 if a < 200 else -12), 24), (b + (12 if b < 200 else -12), 42), (b, 42)] if a < 200 else [(b - 12, 42), (b, 42), (a - 4, 24), (a - 12, 24)][::-1], q, q + 6, N.JASNA, 1.2) for q in (-50, 34)]
    for a, b in ((184, 176), (220, 229)): tube((a, 20, -45), (b, 40, -45), 1.6, N.STAL, n=12, bev=0)
    prism(cham(178, 5, 226, 11, 2), -20, 10, N.SZARA, 1.4)
    for x in (192, 212): tube((x, 7, -5), (x, 1.6, -5), 6.6, N.LAMPA, n=28, bev=2)
    nit([(170, 15), (202, 15), (234, 15)], -49.6, 1.5, N.SZARA)
def pg_socket(cx):
    prism([(cx - 52, 42), (cx - 42, 31), (cx + 42, 31), (cx + 52, 42)], -46, 36, N.JASNA, 2.4); collar(cx, 24, -4, 39, 28, 12, N.SZARA, 1.6); collar(cx, 17.6, -4, 38, 28, 10, N.JASNA, 2.0); tube((cx, 31, -4), (cx, 25, -4), 27, N.CZERN, n=48, bev=0); cubes(cx, 24.4, -4, 37.4, 8, (3.6, 14, 4.2), (N.LAMPA,))
def pg_gun(cx): _gun(cx, [(-28, 11), (-29, -2), (-18, -13), (10, -14), (27, -5), (29, 7), (22, 12), (-20, 12)], [(-17, 8), (-13, -8), (8, -8), (17, 1), (17, 8)], (N.JASNA, N.SZARA), N.POMAR)
def pg_legs(a, y):
    pr([(a - 6, y + 40), (a - 6, y + 20), (a + 6, y + 8), (a + 98, y + 8), (a + 110, y + 20), (a + 110, y + 40)], -4, 6, N.JASNA, 2.0); pr(cham(a + 8, y + 15, a + 96, y + 38, 5), 4, 7, N.CIEMNA, 1.0); pr([(a + 14, y + 34), (a + 24, y + 24), (a + 80, y + 24), (a + 90, y + 34), (a + 70, y + 37), (a + 34, y + 37)], 6, 11, N.STAL, 1.6)
    tube((a + 52, y + 24, F - 14), (a + 52, y + 24, F - 6), 6.5, N.SZARA, n=28, bev=1.2); [slit(q, y + 27, 3, 13, F - 6) for q in (a, a + 104)]
def pg_vent(a, y, w=58): pr(cham(a, y + 14, a + w, y + 38, 3), -2, 4, N.STAL, 1.2); [box(a + 5, y + 19 + i * 4.6, a + w - 5, y + 21.4 + i * 4.6, F - 5.4, F - 3, N.CIEMNA, .4) for i in range(4)]; slit(a + w / 2, y + 8, 26, 3, F - 1)
def pg_step(x, y, back=150):
    """Where a deck stands on a longer one: the pipes that come down its stern wall and run back along the lower roof (update407, Tefnut). `y`: the lower ceiling."""
    prism([(x - 26, y - 116), (x - 14, y - 122), (x, y - 122), (x, y), (x - 26, y)], F + 3, B - 3, N.SZARA, 1.8); pr([(x - 20, y - 112), (x - 2, y - 116), (x - 2, y - 8), (x - 20, y - 8)], -1, 4, N.STAL, 1.6); nit([(x - 11, y - 100 + i * 28) for i in range(4)], F - 4.4, 1.5, N.SZARA)
    for d in (F + 9, F + 24, B - 16): elbow([(x - 8, y - 104, d), (x - 32, y - 104, d), (x - 40, y - 96, d), (x - 40, y - 34, d), (x - 50, y - 24, d), (x - back + 8, y - 24, d)], 5.0); [tube((q, y - 24, d), (q + 5, y - 24, d), 6.8, N.STAL, n=24, bev=.8) for q in range(int(x - back) + 20, int(x) - 60, 26)]
    [box(x - back + 16 + i * 30, y - 21, x - back + 38 + i * 30, y - 15, -30, 20, N.JASNA if i % 2 else N.SZARA, 1.2) for i in range(max(1, int((back - 56) / 30)))]
def pg_beak(x, y0, y1, low=False, long=0):
    """A pointed head on the wall at x between y0 and y1; `low`: the lower jaw, its brow slopes; `long`: how much further it reaches."""
    h = y1 - y0; T = x + 118 + long; nr = lambda o: narrow(o, x + 6, T + 6, .74); m = y0 + h * (.46 if low else .52)
    nr(prism([(x + 18, y0 + (10 if low else 0)), (x + 44, y0), (x + 74 + long * .7, y0 + 4), (x + 98 + long, y0 + h * .24), (T, m - 6), (T, m + 5), (x + 96 + long, m + 12), (x + 62 + long * .6, y1 - 6), (x + 44, y1), (x + 18, y1)], F, B, N.STAL, 3.0))
    nr(prism([(T + 3, m + 4), (x + 98 + long, m + 11), (x + 64 + long * .6, y1 - 8), (x + 54 + long * .6, y1 + 8), (x + 70 + long * .6, y1 + 8), (x + 112 + long, m + 26)], F - 4, B + 4, N.POMAR, 1.4))      # her blue blade
    for a, b in ((F - 5, F), (B, B + 5)):
        s = -1 if a < 0 else 1; o_ = lambda q: (a - (q if s < 0 else 0), b + (q if s > 0 else 0))
        nr(prism([(x + 6, y0 + 4), (x + 46, y0 + 4), (x + 72 + long * .7, y0 + 9), (x + 60 + long * .6, y0 + h * .30), (x + 30, y0 + h * .30), (x + 18, y0 + h * .44), (x + 6, y0 + h * .44)], *o_(2), N.JASNA, 1.8)); nr(prism([(x + 78 + long * .75, y0 + 11), (x + 96 + long, y0 + h * .27), (T - 3, m - 5), (T - 3, m + 2), (x + 92 + long, m + 7), (x + 82 + long, m - 6), (x + 66 + long * .65, y0 + h * .32)], *o_(2), N.JASNA, 1.8))
        nr(prism([(x + 6, y0 + h * .50), (x + 22, y0 + h * .50), (x + 34, y0 + h * .37), (x + 62 + long * .5, y0 + h * .37), (x + 76 + long * .8, m + 2), (x + 66 + long * .7, m + 14), (x + 40, y1 - 12), (x + 6, y1 - 12)], a, b, N.JASNA if low else N.STAL, 1.6)); nr(prism([(x + 6, y1 - 9), (x + 42, y1 - 9), (x + 70 + long * .6, m + 17), (x + 78 + long * .7, m + 17), (x + 48, y1 - 1), (x + 6, y1 - 1)], *o_(2), N.JASNA, 1.4))
    slit(x + 46, y0 + h * .50, 22, 4.4, F - 5); nit([(x + 12, y0 + 10), (x + 42, y0 + 10), (x + 12, y1 - 5), (x + 12, y0 + h * .56), (x + 32, y1 - 18)], F - 7.4, 1.6, N.SZARA)
def pg_panel(x, y, w=150):
    a, b = x + 2, x + w - 2; f = F + 6; D = dict(where='DACH'); box(a, y, b, y + 105, f + 1, f + 7, N.CIEMNA, .6, **D); m = x + w / 2
    if w < 60: prism(cham(a + 1, y + 2, b - 1, y + 79, 3), f - 3, f + 3, N.STAL, 1.4, **D); prism([(a + 9, y + 6), (b - 9, y + 6), (b - 6, y + 28), (b - 9, y + 34), (b - 9, y + 48), (b - 6, y + 54), (b - 9, y + 75), (a + 9, y + 75), (a + 6, y + 54), (a + 9, y + 48), (a + 9, y + 34), (a + 6, y + 28)], f - 6, f, N.JASNA, 1.2, **D); slit(m, y + 40, 6, 48, f - 6, N.LAMPA, **D)
    else:
        prism(cham(a, y + 2, b, y + 79, 3), f - 3, f + 3, N.STAL, 1.6, **D); prism([(a + 40, y + 8), (b - 40, y + 8), (b - 20, y + 27), (b - 3, y + 27), (b - 3, y + 52), (b - 20, y + 52), (b - 40, y + 72), (a + 40, y + 72), (a + 20, y + 52), (a + 3, y + 52), (a + 3, y + 27), (a + 20, y + 27)], f - 7, f, N.JASNA, 2.0, **D)
        for q, s in ((a, 1), (b, -1)):
            for t, z in ((y + 4, 1), (y + 77, -1)): prism([(q + s * 2, t), (q + s * 34, t), (q + s * 18, t + z * 19), (q + s * 2, t + z * 19)], f - 6, f, N.STAL, 1.2, **D); bolt_(q + s * 9, t + z * 11, f - 6.4, N.SZARA, 1.9); bolt_(q + s * 21, t + z * 5.6, f - 6.4, N.SZARA, 1.9)
        slit(m, y + 40, 48, 9, f - 7, N.LAMPA, N.SZARA, **D)
    beam(a, b, [(f - 1, y + 81), (f - 4, y + 84), (f - 4, y + 100), (f, y + 104), (f + 4, y + 104), (f + 4, y + 81)], N.SZARA, 1.0, **D)
    for q in ((m - 11,) if w < 60 else (a + 14, b - 36)): [box(q, y + 87 + i * 4.6, q + 22, y + 89.4 + i * 4.6, f - 5.4, f - 2, N.CIEMNA, .5, **D) for i in range(3)]

# ══ TERRA (update405): brown plates, orange clamps and blades, drives in pairs, long jaws under her bow — Bastet's own shapes, hull_scout.py ══
def tr_clamp(x, y, up=True):
    """The orange clamp at a post: on the roof's edge or the keel's."""
    s = 1 if up else -1; pr(cham(x - 8.5, min(y - 1 * s, y - 16 * s), x + 8.5, max(y - 1 * s, y - 16 * s), 2.5), 1, 7, N.POMAR, 1.2); nit([(x, y - 8.5 * s)], F - 7.4, 2.0, N.STAL)
def tr_edges(L, y, up=True, lamp=(), h=14):
    s = 1 if up else -1
    for i, (a, b) in enumerate(L):
        pr([(a, y - s * 2), (a, y - s * (h - 4)), (a + 6, y - s * h), (b - 6, y - s * h), (b, y - s * (h - 4)), (b, y - s * 2)], 0, 4, N.JASNA, 1.2); nit([(a + 7, y - s * h * .5), (a + 12, y - s * h * .5), (b - 12, y - s * h * .5), (b - 7, y - s * h * .5)], F - 4.4, 1.3, N.STAL)
        if i in lamp: slit((a + b) / 2, y - s * h * .5, 20, 3, F - 4)
def tr_drive(cy, dx=0, ds=(-39, 29)):
    """A pair of drives side by side and the clamp that holds them; `dx`: how far ahead of the lowest stern they stand."""
    X = lambda q: [(x + dx, r) for x, r in q]
    for d in ds:
        lathe(cy, d, X([(62, 9), (50, 13), (38, 18.5), (26, 24.5), (17, 28), (15, 29.2), (15.6, 31.4), (18.5, 32.6), (22.5, 32.6), (24.5, 30.6), (27, 30.6), (28.5, 33.0), (33, 33.0), (34.5, 30.2), (46, 30.2), (47.5, 33.4), (57, 33.4), (58.5, 31.4), (61, 31.4), (63, 34), (74, 34), (77, 30), (98, 30), (98, 12)]), N.LUFA)
        staves(cy, d, 40.6 + dx, 31.4, 26, (12.8, 3.4, 3.4), (N.STAL,)); staves(cy, d, 68.5 + dx, 34.2, 18, (11, 5, 2.4), (N.CIEMNA,)); lathe(cy, d, X([(24.8, 30.0), (24.8, 31.4), (26.8, 31.4), (26.8, 30.0)]), N.POMAR, name='obrecz', cap=False)
    pr([(x + dx, cy + y) for x, y in ((63, -37), (82, -40), (93, -30), (93, 30), (82, 40), (63, 37), (75, 22), (75, -22))], -6, 9, N.POMAR, 2.0); pr([(80 + dx, cy - 25), (88 + dx, cy - 25), (88 + dx, cy + 25), (80 + dx, cy + 25)], 8, 11, N.CIEMNA, .8); slit(84 + dx, cy, 3, 18, F - 11)
    nit([(76 + dx, cy - 33), (76 + dx, cy + 33), (84 + dx, cy - 20), (84 + dx, cy + 20)], F - 11.4, 1.6)
def tr_stern(x, y0, y1):
    """The bulkhead behind the wall at x, pipes standing on its face."""
    prism([(x - 30, y0 + 6), (x - 22, y0), (x, y0), (x, y1), (x - 22, y1), (x - 30, y1 - 8)], F, B, N.CIEMNA, 1.6); pr([(x - 14, y0 + 10), (x - 1, y0 + 4), (x - 1, y1 - 4), (x - 14, y1 - 8)], 0, 4, N.STAL, 1.4); nit([(x - 7.5, y0 + 20 + i * (y1 - y0 - 40) / 3) for i in range(4)], F - 4.4, 1.5)
    [ribbed_v(x - 22, y0 + 12, y1 - 12, d, 2.8) for d in (F - 1, F + 6)]
def tr_step(x, y, back=150):
    """Where a deck stands on the one below it, further ahead: the brace that comes down from its stern along the lower roof. `y`: the lower ceiling."""
    pr([(x - back, y - 3), (x - back + 9, y - 15), (x - 44, y - 15), (x - 22, y - 38), (x + 2, y - 38), (x + 2, y - 3)], 0, 5, N.STAL, 2.0); pr([(x - back + 8, y - 5), (x - back + 13, y - 12), (x - 40, y - 12), (x - 19, y - 34), (x - 4, y - 34), (x - 4, y - 27), (x - 15, y - 27), (x - 34, y - 5)], 4, 7, N.JASNA, 1.2); nit([(x - back + 18, y - 8.5), (x - 48, y - 8.5), (x - 10, y - 30.5)], F - 7.4, 1.4, N.STAL)
    for d in (F + 22, B - 20): ribbed(x - back + 14, x - 36, y - 17, d, 4.0, 13)
    [box(x - back + 22 + i * 30, y - 19, x - back + 42 + i * 30, y - 14, -26, 16, N.JASNA if i % 2 else N.CIEMNA, 1.2) for i in range(max(1, int((back - 66) / 30)))]
def tr_cowl(x, y0):
    """The roof's end that reaches out over the drives."""
    for m, a, b, k in ((N.STAL, 0, 5, 0), (N.JASNA, 5, 7, 1)): pr([(x - 78 + 5 * k, y0 + 21 - 3 * k), (x - 78 + 5 * k, y0 + 15 + k), (x - 66, y0 + 9 + 2 * k), (x - 48, y0 + 9 + 2 * k), (x - 34, y0 - 3 + 3 * k), (x - 2 - 3 * k, y0 - 3 + 3 * k), (x - 2 - 3 * k, y0 + 8 - 2 * k), (x - 28, y0 + 9 - k), (x - 42, y0 + 21 - 3 * k)], a, b, m, 1.6)
    prism([(x - 78, y0 + 15), (x - 66, y0 + 9), (x - 48, y0 + 9), (x - 34, y0 - 3), (x - 4, y0 - 3), (x - 4, y0 + 6), (x - 30, y0 + 7), (x - 46, y0 + 16)], F, B, N.STAL, 1.8)
    for d in (-34, -5, 24): [box(x - 63 + i * 5, y0 + 4, x - 60.4 + i * 5, y0 + 12, d - 9, d + 9, N.LUFA, .4) for i in range(3)]
def tr_bridge(cx=203):
    q = lambda L: [(cx + x, y) for x, y in L]
    prism(q([(-67, 46), (-47, 20), (-31, 9), (31, 9), (47, 20), (67, 46)]), -40, 30, N.STAL, 2.4)
    for a, b in ((-45, -39), (29, 35)): prism(q([(-50, 40), (-34, 18), (34, 18), (50, 40)]), a, b, N.SZYBA, .5)
    prism(q([(-46, 20), (-33, 9.6), (33, 9.6), (46, 20)]), -48, 38, N.JASNA, 1.8); prism(q([(-68, 47), (-57, 39), (57, 39), (68, 47)]), -49, 39, N.JASNA, 1.8)
    for s in (-1, 1): [prism(q([(s * 38, 18), (s * 47, 18), (s * 68, 44), (s * 53, 44)][::s]), a, b, N.STAL, 1.4) for a, b in ((-48, -40), (30, 38))]
    for a, b in ((-17, -25), (0, 0), (17, 25)): tube((cx + a, 18, -45), (cx + b, 40, -45), 1.3, N.CIEMNA, n=12, bev=0)
    box(cx - 24, 6, cx + 24, 10, -22, 12, N.STAL, 1.8); tube((cx, 7, -5), (cx, 2, -5), 9, N.JASNA, n=36, bev=2.5); tube((cx, 2, -5), (cx, -1, -5), 4, N.LAMPA, n=24, bev=.8); [box(cx - 30, 7.6, cx + 30, 10, d - 1.2, d + 1.2, N.POMAR, .5) for d in (-34, 24)]
    tube((cx - 42, 14, -5), (cx - 42, -26, -5), 1.3, N.STAL, n=12, bev=0); [tube((cx - 42, y, -5 - r), (cx - 42, y, -5 + r), .9, N.STAL, n=10, bev=0) for y, r in ((-13, 8), (-19, 5))]; tube((cx - 42, -26, -5), (cx - 42, -29, -5), 2.1, N.LAMPA, n=14, bev=.5); nit(q([(-28, 14), (0, 14), (28, 14)]), -48.6, 1.4, N.STAL)
def tr_socket(cx):
    prism([(cx - 55, 44), (cx - 42, 31), (cx + 42, 31), (cx + 55, 44)], -48, 38, N.STAL, 2.0); collar(cx, 24, -4, 38, 27, 12, N.STAL, 1.4); collar(cx, 18.6, -4, 35, 26, 11, N.JASNA, 1.6); tube((cx, 31, -4), (cx, 25, -4), 26, N.CZERN, n=48, bev=0); top = kit.SH.P(cx, 18.6, -4)
    for k in range(12): a = 2 * math.pi * (k + .5) / 12; o = bolt(0, 0, 0, N.STAL, 1.5); o.location = (top.x + math.cos(a) * 30.5 * U, top.y + math.sin(a) * 30.5 * U, top.z); o.scale = (1, 1, .6)
def tr_gun(cx): _gun(cx, [(-27, 12), (-24, -4), (-8, -12), (12, -12), (26, -4), (28, 8), (22, 12)], [(-16, 8), (-12, -6), (8, -6), (16, 2), (16, 8)], (N.JASNA, N.STAL), N.POMAR)
def tr_back(a, b):
    """Plates and coolers on the roof between what stands there."""
    box(a, 30.5, b, 36, -26, 16, N.STAL, 2.0); box(a + 5, 28.8, b - 5, 33, -18, 8, N.JASNA, 1.4); box(a + 9, 27.9, b - 9, 31, -7.5, -2.5, N.POMAR, .6); [box(a + 10, 28.2, b - 10, 31, d - 1.2, d + 1.2, N.CZERN, .3) for d in (-14, 4)]
    for s in (F + 14, B - 24): box(a, 32.5, b, 36, s, s + 10, N.CIEMNA, .8); [box(x, 28, x + 1.8, 35, s + 1, s + 9, N.LUFA, .3) for x in range(int(a) + 3, int(b) - 3, 5)]
def tr_legs(a, y, w=100):
    prism([(a, y + 12), (a + w, y + 12), (a + w, y + 38), (a, y + 38)], F + 6, B - 6, N.CZERN, .5); pr(cham(a, y + 16, a + w, y + 39, 6), -4, 6, N.JASNA, 1.8); pr([(a + w / 2 - 17, y + 19), (a + w / 2 + 17, y + 19), (a + w / 2 + 12, y + 27), (a + w / 2 - 12, y + 27)], 5, 8, N.CIEMNA, .8); pr([(a + 14, y + 30.5), (a + w - 14, y + 30.5), (a + w - 14, y + 34), (a + 14, y + 34)], 5, 8, N.POMAR, .6); nit([(a + 10, y + 23), (a + w - 10, y + 23), (a + 20, y + 23), (a + w - 20, y + 23)], F - 6.4, 1.5, N.STAL)
def tr_vent(a, y, w=46): pr(cham(a, y + 14, a + w, y + 36, 2), -1, 4, N.STAL, 1.0); [beam(a + 4, a + w - 4, [(F - 6, y + 20 + i * 4.4), (F - 4.4, y + 18 + i * 4.4), (F - 2, y + 18.6 + i * 4.4), (F - 4, y + 21.4 + i * 4.4)], N.CIEMNA, .3, 1) for i in range(4)]
def tr_belly(a, y, w=92): pr(cham(a, y + 15, a + w, y + 36, 6), 0, 4, N.JASNA, 1.6); slit(a + w / 2, y + 25.5, 28, 5, F - 4); nit([(a + 9, y + 19), (a + 9, y + 32), (a + w - 9, y + 19), (a + w - 9, y + 32)], F - 4.4, 1.5, N.STAL)
def tr_heel(x, y):
    """The corner under her lowest drives."""
    for s, a, b, m in (((0, 0, 0), -2, 4, N.STAL), ((3, 3, 5), 4, 7, N.JASNA)): pr([(x - 76 + s[0], y - 6 + s[1]), (x - 34, y - 6 + s[1]), (x - 22, y + 3), (x - 2, y + 6), (x - 2, y + 37 - s[2]), (x - 24, y + 37 - s[2]), (x - 40, y + 20 - s[2]), (x - 60, y + 8 - s[1]), (x - 76 + s[0], y + 3)], a, b, m, 1.8)
    slit(x - 52, y + .5, 20, 4, F - 7)
def tr_beak(x, yt):
    """Her head on the wall at x, for the deck under `yt`: a wedge, its orange blade underneath, a lamp for an eye."""
    y = yt - 60; T = x + 120; nr = lambda o: narrow(o, x + 4, T + 4, .80); q = lambda L: [(x + a, y + b) for a, b in L]
    nr(prism(q([(18, 43), (58, 46), (115, 91), (115, 98), (50, 141), (34, 160), (18, 181)]), F, B, N.STAL, 3.0)); hollow(x, y + 43, y + 181, [yt])
    pr(q([(3, 50), (18, 50), (18, 176), (3, 176)]), -2, 4, N.STAL, 1.4); pr(q([(7, 62), (14, 62), (14, 164), (7, 164)]), 3, 6, N.JASNA, .8)
    for a, b in ((F - 5, F), (B, B + 5)):
        s = -1 if a < 0 else 1; o_ = lambda k: (a - (k if s < 0 else 0), b + (k if s > 0 else 0))
        nr(prism(q([(20, 49), (56, 49), (108, 90), (78, 90), (50, 69), (20, 69)]), *o_(3), N.JASNA, 2.0)); nr(prism(q([(20, 72), (48, 72), (77, 93), (45, 116), (20, 116)]), a, b, N.STAL, 1.6)); nr(prism(q([(20, 120), (43, 120), (50, 130), (31, 155), (20, 166)]), *o_(1), N.JASNA, 1.8))
        nr(prism(q([(118, 94), (81, 95), (34, 131), (40, 137), (54, 138)]), *o_(6), N.POMAR, 2.0)); [nr(prism(q([(88 - i * 13, 97.5 + i * 9.2), (95 - i * 13, 97.5 + i * 9.2), (89 - i * 13, 102.5 + i * 9.2), (82 - i * 13, 102.5 + i * 9.2)]), *o_(7.4), N.CZERN, .3)) for i in range(4)]
    port(x + 112, yt + 34); o = set(coll('STATEK').objects); slit(x + 44, y + 92.5, 24, 5.4, F - 3); [nr(z) for z in coll('STATEK').objects if z not in o]
    nit(q([(25, 54), (25, 64), (25, 78), (25, 110)]), F - 8.2, 1.5, N.STAL)
def tr_prow(x, yts, y1, reach=118):
    """The head of a hull with a hatch on more than one deck (update407, Geb): one tall wedge from her roof to `y1`, the orange blade along the lower half of its
    edge, a ring to dock at on every deck. `yts`: the ceilings of those decks."""
    y0 = yts[0] - 17; h = y1 - y0; T = x + reach; nr = lambda o: narrow(o, x + 18, T + 4, .62); q = lambda L: [(x + a * reach / 118, y0 + b * h) for a, b in L]
    nr(prism(q([(18, 0), (54, .012), (104, .24), (114, .36), (114, .60), (60, .97), (36, 1), (18, 1)]), F, B, N.STAL, 3.0)); hollow(x, y0, y1, yts); pr(q([(3, .03), (18, .03), (18, .97), (3, .97)]), -2, 4, N.STAL, 1.4); pr(q([(7, .08), (14, .08), (14, .92), (7, .92)]), 3, 6, N.JASNA, .8)
    for a, b in ((F - 5, F), (B, B + 5)):
        s = -1 if a < 0 else 1; o_ = lambda k: (a - (k if s < 0 else 0), b + (k if s > 0 else 0))
        nr(prism(q([(20, .025), (52, .025), (100, .245), (108, .33), (78, .33), (48, .16), (20, .16)]), *o_(3), N.JASNA, 2.0)); nr(prism(q([(20, .19), (46, .19), (74, .345), (74, .50), (46, .60), (20, .60)]), a, b, N.STAL, 1.8)); nr(prism(q([(20, .63), (44, .63), (60, .68), (44, .86), (32, .94), (20, .94)]), *o_(1), N.JASNA, 1.8))
        nr(prism(q([(118, .40), (118, .56), (62, .985), (44, .985), (54, .86), (96, .55), (98, .40)]), *o_(6), N.POMAR, 2.0)); [nr(prism(q([(98 - i * 12, .575 + i * .088), (106 - i * 12, .575 + i * .088), (99 - i * 12, .625 + i * .088), (91 - i * 12, .625 + i * .088)]), *o_(7.4), N.CZERN, .3)) for i in range(4)]
        [nr(prism(q([(26 + i * 8, .52), (30.6 + i * 8, .52), (30.6 + i * 8, .575), (26 + i * 8, .575)]), *o_(1.6), N.CIEMNA, .4)) for i in range(4)]
    for yt in yts: port(x + reach - (8 if yt == yts[0] else 5), yt + 40)
    o = set(coll('STATEK').objects); slit(x + 48, y0 + h * .30, 26, 5.4, F - 3); slit(x + 46, y0 + h * .44, 26, 5.4, F - 3); [nr(z) for z in coll('STATEK').objects if z not in o]; nit(q([(26, .06), (26, .13), (26, .23), (26, .56), (26, .67), (26, .90)]), F - 8.2, 1.5, N.STAL)
def tr_jaw(x, y, long=0, root=0):
    """A jaw: it grows out of the hull where a shorter deck ends (the wall at x, its floor's bottom y), one on either side, the orange blade under its tip.
    `long`: how much further it reaches; `root`: how far back its beam goes."""
    q = lambda L: [(x + a + (long if a > 60 else long * .3 if a > 20 else 0), y + b) for a, b in L]; T = x + 124 + long
    def nr(o):
        for v in o.data.vertices: t = max(0, min(1, (v.co.x / U - x - 40) / (T - x - 40))); v.co.y += (1 if v.co.y / U < -5 else -1) * 13 * t * U
        return o
    for s in (-1, 1):
        D = lambda a, b: (F - b, F - a) if s < 0 else (B + a, B + b); p = lambda L, a, b, m, bev=1.8: nr(prism(q(L), *D(a, b), m, bev))
        p([(-6 - root, -3), (14, -3), (34, -27), (62, -27), (74, -38), (114, -38), (122, -26), (122, -17), (68, 19), (22, 19), (4, 15), (-6 - root, 15)], -26, 1, N.STAL, 2.4)
        p([(66, -28), (77, -35), (112, -35), (118, -27), (102, -22), (84, -14), (50, -14), (56, -24)], 1, 5, N.JASNA); p([(18, -4), (37, -23), (52, -23), (45, -10), (62, -8), (52, 5), (30, 15), (8, 12)], 0, 4, N.JASNA); p([(66, -9), (88, -10), (66, 12), (40, 15), (58, 4)], 0, 3, N.STAL, 1.2)
        p([(125, -23), (103, -18), (84, -7), (58, 17), (70, 20), (124, -14)], 1, 8, N.POMAR); [nr(prism([(x + long + 112 - i * 13, y - 18 + i * 7.6), (x + long + 119 - i * 13, y - 19 + i * 7.6), (x + long + 110 - i * 13, y - 9 + i * 7.6), (x + long + 103 - i * 13, y - 8 + i * 7.6)], *D(6, 9.4), N.CZERN, .3)) for i in range(4)]
    prism([(x - 6, y + 1), (x + 34, y + 1), (x + 44, y - 8), (x + 62 + long * .5, y - 8), (x + 62 + long * .5, y + 4), (x + 30, y + 16), (x - 6, y + 16)], F + 12, B - 12, N.CIEMNA, 1.8); [box(x + 24 + i * 12, y - 9, x + 31 + i * 12, y + 2, F + 20, B - 20, N.STAL, 1.2) for i in range(3)]      # what joins the two
    slit(x + 52 + long * .6, y - 1, 20, 4.6, F - 4); nit([(x + 14, y + 7), (x + 40 + long * .3, y - 17), (x + 84 + long, y - 30)], F - 5.4, 1.5, N.STAL)
def tr_end(x, y0, y1, reach=70, way=None):
    """The wall a shorter deck ends with: a frame, feed lines that come down it and go off along the jaw. `way`: the ceiling of a deck with a hatch
    here: there is a chamber behind it, and nothing before its door."""
    hollow(x, y0, y1, [way]) if way else box(x + 3, y0, x + 19, y1, F, B, N.STAL, 1.8); pr([(x + 4, y0 + 2), (x + 30, y0 + 2), (x + 21, y0 + 14), (x + 21, y1 - 12), (x + 26, y1), (x + 4, y1)], -1, 4, N.JASNA, 1.6); [box(x + 18, y0 + 14 + i * 24, x + 22, y0 + 32 + i * 24, -34, 24, N.JASNA if i % 2 else N.CIEMNA, 1.2) for i in range(0 if way else int((y1 - y0 - 20) / 24))]; nit([(x + 12, y0 + 10), (x + 12, y1 - 10), (x + 12, (y0 + y1) / 2)], F - 4.4, 1.5, N.STAL)
    for i, d in enumerate((F + 5, F + 14, B - 7)[::2 if way else 1]): X = x + 28 + i % 2 * 8; Y = y1 - 14 - i % 2 * 9; elbow([(X + 26, y0 + 4, d), (X + 8, y0 + 6, d), (X, y0 + 15, d), (X, Y - 12, d), (X + 10, Y, d), (X + reach, Y, d)], 4.4, N.GUMA if i == 1 else N.LUFA); [tube((q, Y, d), (q + 5, Y, d), 6.2, N.STAL, n=22, bev=.8) for q in range(int(X) + 22, int(X + reach) - 5, 22)]
def tr_panel(x, y, w=150, kind=0):
    a, b = x + 2, x + w - 2; f = F + 6; D = dict(where='DACH'); box(a, y, b, y + 105, f + 1, f + 7, N.CIEMNA, .6, **D); m = x + w / 2
    if w < 60:
        prism(cham(a, y + 1, b, y + 78, 5), f - 3, f + 3, N.STAL, 1.4, **D); prism(cham(m - 10, y + 9, m + 10, y + 69, 3), f - 6, f, N.CIEMNA, 1.2, **D); prism([(m - 5, y + 14), (m + 5, y + 14), (m + 5, y + 64), (m - 5, y + 64)], f - 7, f - 2, N.SZYBA, .3, **D); [box(m - 6, y + q - .9, m + 6, y + q + .9, f - 8.4, f - 3, N.CIEMNA, .3, **D) for q in (26.5, 39, 51.5)]; [bolt_(q, y + r, f - 3.4, N.STAL) for q in (a + 5, b - 5) for r in (9, 70)]
    else:
        prism(cham(a, y + 1, b, y + 78, 3), f - 2, f + 3, N.STAL, 1.2, **D); prism([(a + 25, y + 7), (b - 25, y + 7), (b - 17, y + 15), (b, y + 15), (b, y + 62), (b - 14, y + 62), (b - 26, y + 74), (a + 26, y + 74), (a + 14, y + 62), (a, y + 62), (a, y + 15), (a + 17, y + 15)], f - 6, f + 1, N.JASNA, 2.0, **D)
        prism(cham(m - 37, y + 27, m + 37, y + 48, 4), f - 9, f - 3, N.CIEMNA, 1.2, **D); prism(cham(m - 31.5, y + 31, m + 31.5, y + 44, 1.5), f - 10, f - 4, N.SZYBA, .3, **D); [box(q - .9, y + 30, q + .9, y + 45, f - 11.4, f - 5, N.CIEMNA, .3, **D) for q in (m - 10.5, m + 10.5)]; prism([(m - 36, y + 25.5), (m + 36, y + 25.5), (m + 39, y + 29), (m + 39, y + 23), (m - 39, y + 23), (m - 39, y + 29)], f - 12, f - 4, N.STAL, .8, **D)
        [bolt_(m + s * q, y + r, f - (6.4 if q < 60 or r in (20, 56) else 3), N.STAL) for s in (-1, 1) for q, r in ((67, 20), (67, 56), (46, 13), (46, 68), (68, 71))]; [box(m - s * 66 + i * 3.8 * s, y + 44 - 18 * (kind % 2), m - s * 66 + i * 3.8 * s + 1.5, y + 52 - 18 * (kind % 2), f - 6.6, f - 3, N.CZERN, .2, **D) for s in ((1, -1)[kind % 2],) for i in range(4)]
        if kind % 3 == 0: prism([(m - 22, y + 57), (m + 22, y + 57), (m + 18, y + 66), (m - 18, y + 66)], f - 8, f - 3, N.STAL, 1.0, **D)
        elif kind % 3 == 1: [tube((m + s * 26, y + 61, f - 9), (m + s * 26, y + 61, f - 3), 6, N.STAL, n=8, bev=1, **D) for s in (-1, 1)]; [box(m - 10 + i * 4, y + 57, m - 8.4 + i * 4, y + 64, f - 6.6, f - 3, N.CZERN, .2, **D) for i in range(6)]
        else: box(m - 27, y + 56, m + 27, y + 66, f - 8, f - 3, N.CIEMNA, .8, **D); [prism([(m - 24 + i * 9, y + 58), (m - 19 + i * 9, y + 58), (m - 22 + i * 9, y + 64), (m - 27 + i * 9, y + 64)], f - 9, f - 6, N.POMAR, .3, **D) for i in range(6)]
    beam(a, b, [(f - 1, y + 79), (f - 6, y + 83), (f - 6, y + 97), (f, y + 103.5), (f + 4, y + 103.5), (f + 4, y + 79)], N.STAL, 1.0, **D); beam(a, b, [(f - 2.4, y + 78.6), (f - 6.6, y + 81.4), (f - 6.2, y + 83), (f + 2, y + 80)], N.POMAR, .3, 1, **D)
    for q in ((m - 12,) if w < 60 else (a + 14, b - 42)): box(q - 2, y + 84, q + 28 if w > 60 else q + 26, y + 97, f - 7.4, f - 4, N.CIEMNA, .8, **D); [box(q, y + 86 + i * 3.6, q + 26 if w > 60 else q + 24, y + 87.8 + i * 3.6, f - 8.6, f - 6, N.STAL, .3, **D) for i in range(3)]

# ── a picture of her alone ──
VIEW = {'B': kit.AZEL}
def eye(az, el, scale, target):
    a, e = math.radians(az), math.radians(el); d = Vector((-math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    c = bpy.data.cameras.new('Kamera'); c.type = 'ORTHO'; c.ortho_scale = scale; c.clip_end = 200; o = bpy.data.objects.new('Kamera', c); bpy.context.scene.collection.objects.link(o); o.location = Vector(target) + d * 40; o.rotation_euler = (Vector(target) - o.location).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.camera = o; return o
def alone(argv):
    """<out.png> <open|shut> [k 2] [samples 32]: 960 x 700 of the game's Full HD pixels about (4.4, 0, 1.05), k times over; INK=0 without the pen."""
    out, mode = os.path.abspath(argv[1]), argv[2]; k = float(argv[3]) if len(argv) > 3 else 2; n = int(argv[4]) if len(argv) > 4 else 32; light(); [coll(c) for c in ('DACH', 'NITY_DACH')]
    for c in bpy.context.view_layer.layer_collection.children: c.exclude = c.name in (('DACH', 'NITY_DACH') if mode == 'open' else ())
    w, h = getattr(sys.modules['__main__'], 'FRAME', (960, 700)); w, h, z = (w, h, 1.55) if h > 810 else (960, 700, 1.05)      # a tower is taller than any ship (update408)
    eye(*VIEW['B'], w / 103.2, (4.4, 0, z)); picture(w, h, out, k, n, float(os.environ.get('INK', 1.4))); bpy.context.scene.render.use_freestyle = os.environ.get('INK') != '0'; bpy.ops.render.render(write_still=True); print('ok', out, len(bpy.data.objects))
