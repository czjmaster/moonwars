"""BASTET IN 3D (update397): the hull of hull_scout.py made wide, both sides alike, with real rooms, a way in and people.
python3 tools/blender/iso_scout.py <out> <A|B|C> <pct> <samples> <open|shut|bow|front|fight|ground|file>; the pictures the game draws
her from are made by iso_layers.py. View B (32 degrees round, 24 down) is the one jj chose on 29.12."""
import sys, os, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
ARG = sys.argv[:]; src = open(HERE + '/hull_scout.py').read()
READY = src[src.index('def ready(path):'):src.index("if __name__ == '__main__':")]; src = src[:src.index("light(); camera(W, H)")]
for x, y in (("R0, 0, CIEMNA, 0.5, where=D); box(126, 160", "R0, R0 + 4, CIEMNA, 0.5, where=D); box(126, 160"), ("box(126, 160, 476, 273, R0, 0,", "box(126, 160, 476, 273, R0, R0 + 4,"),
             ("o = bolt(0, 0, 0, STAL, 1.5); o.location", "o = bolt(0, 0, 0, STAL, 1.5); o.name = 'gn_nit'; o.location"), ("o = kit._obj('zebro', me, CIEMNA, 'STATEK', 0.5, 1)\n        o.matrix_world = Matrix.Translation((top.x", "o = kit._obj('gn_zebro', me, CIEMNA, 'STATEK', 0.5, 1)\n        o.matrix_world = Matrix.Translation((top.x"),
             ("box(112, 60, 770, 164, 34, 44, CIEMNA, 1, where='TYL'); box(112, 164, 474, 272, 34, 44, CIEMNA, 1, where='TYL')", "")):
    assert src.count(x) == 1, x; src = src.replace(x, y)
sys.argv = ['x', '/tmp/iso/x']; exec(compile(src, 'hull', 'exec')); sys.argv = ARG
bpy.context.view_layer.update()
WIDE, ENG = 26, 36                                                  # how far her side moves out, and her drives
NOSE, PROW = {o.name for o in nos}, {o.name for o in dz}
for o in list(coll('STATEK').objects) + list(coll('NITY').objects) + list(coll('DACH').objects) + list(coll('NITY_DACH').objects):
    if o.name.startswith(('gniazdo', 'dno', 'gn_')): o.matrix_world = Matrix.Translation((0, 4 * U, 0)) @ o.matrix_world; continue      # the sockets stay in the middle
    eng = o.name.startswith(('dysza', 'obrecz')) or (o.name.startswith('zebro') and o.matrix_world.translation.x / U < 80 and abs(o.matrix_world.translation.x) > 1e-6)
    if o.type != 'MESH' or o.name.startswith('nit') or eng:
        x = o.matrix_world.translation.x / U; t = max(0, min(1, (x - 776) / 124)) if o.name in NOSE else 0
        if o.type == 'MESH' and not eng and o.name in NOSE and not o.name.startswith('nit'): pass
        else: o.matrix_world = Matrix.Translation((0, (-ENG if eng else -WIDE + 11 * t) * U, 0)) @ o.matrix_world; continue
    M = o.matrix_world.copy(); I = M.inverted(); o.data = o.data.copy() if o.data.users > 1 else o.data
    for v in o.data.vertices:
        p = M @ v.co; d = p.y / U
        if o.name in NOSE: t = max(0, min(1, (p.x / U - 776) / 124)); d = 0 if d > 2 else d - WIDE + 11 * t
        elif o.name in PROW or o.name.startswith('zlacze'): d = -19 if d > 1 else d - WIDE
        else: d = 0 if d >= 8 else d - WIDE
        p.y = d * U; v.co = I @ p
FAR = {'STATEK': 'KADLUB_DRUGA_STRONA', 'NITY': 'NITY_DRUGA_STRONA', 'DACH': 'PANCERZ_DRUGA_STRONA', 'NITY_DACH': 'PANCERZ_DRUGA_STRONA'}
bpy.context.view_layer.update()
for c, f in FAR.items():                                            # the other side is the same side in a mirror
    for o in list(coll(c).objects):
        if o.name.startswith(('gniazdo', 'dno', 'gn_')): continue
        q = o.copy(); q.name = 'L ' + o.name; coll(f).objects.link(q); q.matrix_world = Matrix.Diagonal((1, -1, 1, 1)) @ o.matrix_world
import numpy as np
C12 = math.cos(math.radians(12))
class Plain(kit.Sheet):                                             # straight world: y is height at the windows' plane, depth moves nothing
    def P(s, x, y, d=0.0, ref=None): return Vector((x * U, (d + s.off) * U, (s.h - y) * U / C12))
    off = 0
kit.SH = Plain(W, H); kit.SH.w = W
for o in [o for o in bpy.data.objects if o.name.startswith(('wspornik', 'L wspornik'))]: bpy.data.objects.remove(o)      # the brackets under the decks: her ducts are open to the eye here
WALL = metal('Sciana', (0.120, 0.098, 0.078), worn=(0.45, 0.38, 0.30), rough=0.55, metallic=0.25, wear=0.6, dirt=0.6, grain=0.22)
FLOOR = metal('Podloga', (0.205, 0.180, 0.150), worn=(0.42, 0.37, 0.31), rough=0.55, metallic=0.20, wear=0.5, dirt=0.55, grain=0.22)
PALE = metal('Winda', (0.34, 0.32, 0.29), worn=(0.6, 0.56, 0.5), rough=0.45, metallic=0.25, wear=0.6, dirt=0.55, grain=0.15)
ZOLTY = metal('Pas', (0.62, 0.30, 0.02), worn=(0.3, 0.22, 0.15), rough=0.6, metallic=0.0, wear=0.8, dirt=0.4)
CYAN = glow('Ekran', (0.10, 0.75, 1.0), 1.0, 5.0); AMBER = glow('Swiatlo', (1.0, 0.62, 0.22), 1.25, 26.0); CORE = glow('Rdzen', (1.0, 0.42, 0.05), 1.3, 22.0); GREEN = glow('Zielona', (0.1, 1.0, 0.45), 1.1, 5.0); RED = glow('Czerwona', (1.0, 0.12, 0.08), 1.1, 6.0)
DUCT = metal('Kanal', (0.06, 0.055, 0.05), worn=(0.2, 0.17, 0.14), rough=0.7, metallic=0.2, wear=0.3, dirt=0.5, grain=0.2); NIEB = metal('Niebieska', (0.05, 0.30, 0.55), worn=(0.4, 0.6, 0.8), rough=0.45, metallic=0.1, wear=0.5, dirt=0.4)
MOSIADZ = metal('Mosiadz', (0.55, 0.33, 0.08), worn=(0.9, 0.7, 0.35), rough=0.32, metallic=0.75, wear=0.5, dirt=0.35, grain=0.12); CZERW = metal('Czerwony lakier', (0.45, 0.03, 0.02), worn=(0.6, 0.3, 0.2), rough=0.4, metallic=0.1, wear=0.4, dirt=0.3)
NIEBO = glow('Widok', (0.03, 0.10, 0.30), 1.0, 3.0, (0.10, 0.35, 0.75)); ZIEL = glow('Turbina', (0.10, 1.0, 0.55), 1.15, 12.0)
R = 'WNETRZE'; B0, B1 = -46, 37                                     # her rooms: from the open side to the back wall
# A ROOM IS FIVE SQUARES BY THREE (jj 29.12 04:30). The row by the wall (ROW1) belongs to the module and nobody walks there; the
# middle row is the way through her, with the doors in it; the row at the open side is for standing, fighting, lying.
ROW = (B1 - B0) / 3; ROW1 = B1 - ROW                                # 27.7 px deep each; the module's row starts at depth 9.3
KEYS = dict(where=R)
def bx(x0, x1, y0, y1, d0, d1, m, bev=1.0, where=None, **k): return box(x0, y0, x1, y1, d0, d1, m, bev, where=where or R, **k)
def cyl(a, b, r, m, where=None, **k): return tube(a, b, r, m, where=where or R, **k)
GLASS = glow('Szyba', (.35, .62, .80), .10, .05)
UPY, LOY = 60, 165
def room(x0, yt, w=150, kind=None):
    global R
    x1 = x0 + w; yf = yt + 84; yb = yt + 105                        # the deck she stands on, the duct under it
    n = 5 if w > 60 else 2; tw = w / n; hole = kind == 'lift' and yt == UPY      # the lift's shaft goes through the upper deck, by the wall only
    R = 'KLAPA' if kind == 'lift' and yt == UPY else 'POKLAD'
    back = ROW1 if hole else B1
    bx(x0, x1, yf, yf + 3.4, B0 + 3, B0 + 2 + ROW, CIEMNA, 0.5); bx(x0, x1, yf, yf + 3.4, B0 + 2 + 2 * ROW - 1, back, CIEMNA, .5) if not hole else None; bx(x0, x1, yb - 3, yb, B0 + 3, back, CIEMNA, 0.5)            # the duct: a deck above, a floor below,
    bx(x0, x1, yf + 3, yb - 3, back - 3, back, DUCT, 0.3); bx(x0, x1, yb - 4.2, yb - 3, B0 + 3, back, DUCT, 0.2)          # its far side, right under the wall: what crawls in it is seen through the grating too (jj 29.12 06:32),
    for x in (x0, x1 - 2): bx(x, x + 2, yf, yb, B0 + 1.4, back, STAL, 0.4)
    bx(x0, x1, yf - .4, yf + 3.6, B0 + 1, B0 + 4, STAL, .8); bx(x0, x1, yb - 3.2, yb + .4, B0 + 1, B0 + 4, STAL, .8)
    m = max(2, int(w / 7.5))                                        # …and bars at the open side: what runs in it is seen (the rats')
    for i in range(1, m): bx(x0 + i * w / m - .75, x0 + i * w / m + .75, yf + 3, yb - 3, B0 + 1.6, B0 + 3.4, STAL, .3, where='KRATY')
    for i in range(n):                                              # her deck: squares, three deep
        for r_ in range(2 if hole else 3):
            d0, d1 = B0 + 2 + r_ * ROW, B0 + 2 + (r_ + 1) * ROW - 1.4
            if r_ == 1:                                             # the middle row is all grating, on two bearers: the way through her
                for a in ((x0 + i * tw + .5, x0 + i * tw + 2.2), (x0 + (i + 1) * tw - 2.2, x0 + (i + 1) * tw - .5)): bx(*a, yf - 1.8, yf + 1.4, d0 + .4, d1 + .6, STAL, .4)
                for d in (d0 + .4, d1 - 1.2): bx(x0 + i * tw + 1.6, x0 + (i + 1) * tw - 1.6, yf - 1.8, yf + 1.4, d, d + 1.8, STAL, .4)
                m_ = max(3, round((tw - 4) / 4.4))
                for q in range(1, m_): bx(x0 + i * tw + 2 + q * (tw - 4) / m_ - .62, x0 + i * tw + 2 + q * (tw - 4) / m_ + .62, yf - 1.5, yf + .7, d0 + 1.4, d1 - .6, JASNA, .25)
                for q in (1, 2): bx(x0 + i * tw + 2, x0 + (i + 1) * tw - 2, yf - .4, yf + .8, d0 + q * (d1 - d0) / 3 - .5, d0 + q * (d1 - d0) / 3 + .5, STAL, .2)
            else: bx(x0 + i * tw + .7, x0 + (i + 1) * tw - .7, yf - 1.8, yf + 1, d0 + .7, d1, (PALE if kind == 'lift' else FLOOR), 0.7)
    if kind != 'lift': bx(x0 + 2, x1 - 2, yf - 2.2, yf, ROW1 - .6, ROW1 + 1.4, ZOLTY, 0.2)      # the line nobody crosses: the module's row
    R = 'WNETRZE'
    bx(x0, x1, yt, yb, B1, B1 + 5, WALL, 0.6)                       # the back wall
    for i in range(n):
        a = x0 + i * tw; bx(a + 2, a + tw - 2, yt + 26, yf - 10, B1 - 3, B1 + 1, WALL if i % 2 else STAL, 1.4)
        for y in (yt + 30, yf - 14): bolt_r(a + 5, y, B1 - 3.4); bolt_r(a + tw - 5, y, B1 - 3.4)
    bx(x0 + 8, x1 - 8, yf - 9, yf - 5, B1 - 5, B1, CIEMNA, 0.8)
    if kind != 'lift':
        for a, b in ((x0 + 14, x0 + w / 2 - 8), (x0 + w / 2 + 8, x1 - 14)): bx(a - 2, b + 2, yt + 16, yt + 23, B1 - 6, B1, CIEMNA, 1.0); bx(a, b, yt + 17.8, yt + 21.2, B1 - 7, B1 - 2, AMBER, 0.6)
def bolt_r(x, y, d, r=1.1):
    o = bolt(x, y, d, STAL, r); coll('NITY').objects.unlink(o); coll('NITY').objects.link(o)
DA, DB = -19.4, 11.4                                                # the doorway: the middle row
def bulk(x, yt, door=True, near='wall'):
    """A wall across her with a doorway in the middle row; solid from the door to the open side (or glass, before the lift)."""
    yf = yt + 84; a, b = DA, DB; S = dict(where='SCIANA')
    if door:
        bx(x - 3, x + 3, yt, yf, b, B1, WALL, 1.0, **S); bx(x - 3, x + 3, yt, yt + 24, a, b, WALL, 1.0, **S)
        for d in (a, b): bx(x - 4.4, x + 4.4, yt + 22, yf, d - 1.6, d + 1.6, POMAR, 0.8, **S)
        bx(x - 4.4, x + 4.4, yt + 21, yt + 25.5, a - 2, b + 2, POMAR, 0.8, **S); bx(x - 4.8, x + 4.8, yt + 13, yt + 16, -8, 2, GREEN, 0.4, **S)
        if near == 'wall':
            bx(x - 3, x + 3, yt, yf + 1, B0 + 1, a, WALL, 1.0, **S); bx(x - 4, x + 4, yt + 26, yf - 8, B0 + 5, a - 5, STAL, 1.2, **S); bx(x - 4.6, x + 4.6, yf - 5, yf, B0 + 2, a - 1.6, CIEMNA, .8, **S)
            for d in (B0 + 6.6, a - 6.6):
                for y in (yt + 29, yf - 11): bx(x - 4.7, x - 3.4, y - 1, y + 1, d - 1, d + 1, JASNA, .4, **S)
            plate(x, yt, B0 + 9, a - 9)
        else:
            bx(x - 1, x + 1, yt + 24, yf - 14, B0 + 3, a - 1, GLASS, .3, where='SZYBA'); bx(x - 2.4, x + 2.4, yf - 14, yf, B0 + 1, a, STAL, 1.0, where='SZYBA'); bx(x - 2, x + 2, yt, yt + 25, B0 + 1, a, STAL, 1.0, where='SZYBA')
    else: bx(x - 3, x + 3, yt, yf, B0 + 2, B1, STAL, 1.0, **S)
    if near == 'wall' or not door: bx(x - 3.4, x + 3.4, yt, yf + 21, B0 - 2, B0 + 2, STAL, 1.0, **S)        # the post at the open side
def plate(x, yt, d0, d1):
    """Where the air of the room is told: a dark strip on the wall, the game lights its five lamps."""
    bx(x - 5.0, x - 3.6, yt + 33, yt + 71, d0, d1, CZERN, .8, where='SCIANA')
for x in (128, 323, 473, 623): room(x, UPY)
for x in (128, 323): room(x, LOY)
room(278, UPY, 45, 'lift'); room(278, LOY, 45, 'lift')
for x, y, d in ((128, UPY, False), (323, UPY, True), (473, UPY, True), (623, UPY, True), (128, LOY, False), (323, LOY, True)): bulk(x, y, d)
bulk(278, UPY); bulk(278, LOY)
# the lift: two squares by the wall, so the middle row is always free. Rails, a car with a floor, a back and a roof
for x in (284, 317): bx(x - 1.4, x + 1.4, UPY, LOY + 84, B1 - 6, B1 - 3, PALE, 0.6)
bx(279, 322, UPY + 83, UPY + 87, ROW1 - 2.4, ROW1, ZOLTY, .6)       # the edge of the shaft in the upper deck
def part(where, x0, x1, y0, y1, d0, d1, m, bev=1.0): return box(x0, y0, x1, y1, d0, d1, m, bev, where=where)
part('WINDA', 282, 319, LOY + 78, LOY + 83, ROW1 + 1.4, B1 - 6, PALE, 1.2); part('WINDA', 283, 318, LOY + 77.4, LOY + 80, ROW1 + 1, ROW1 + 3.4, ZOLTY, 0.6); part('WINDA', 282, 319, LOY + 20, LOY + 24, ROW1 + 1.4, B1 - 6, STAL, 1.2)
part('WINDA', 283, 318, LOY + 24, LOY + 78, B1 - 8.4, B1 - 6.4, STAL, .8); part('WINDA', 288, 313, LOY + 30, LOY + 60, B1 - 9.4, B1 - 8, CIEMNA, 1.0); part('WINDA', 292, 309, LOY + 24.4, LOY + 26, ROW1 + 6, B1 - 12, AMBER, .5)
for x in (283.4, 317.6): part('WINDA', x - 1.2, x + 1.2, LOY + 22, LOY + 79, B1 - 10, B1 - 7, POMAR, .6)
def leaf(x, yt, where='DRZWI'):
    yf = yt + 84; a, b = DA + 1, DB - 1; part(where, x - 1.8, x + 1.8, yt + 25, yf - 1, a, b, STAL, 1.0); part(where, x - 2.8, x + 2, yt + 31, yt + 47, a + 5, b - 5, CIEMNA, .8); part(where, x - 3.2, x + 2, yt + 34, yt + 44, a + 8, b - 8, CYAN, .4); part(where, x - 2.8, x + 2, yf - 26, yf - 20, a + 2, b - 2, POMAR, .5); part(where, x - 2.8, x + 2, yf - 14, yf - 5, a + 4, b - 4, CIEMNA, .8)
leaf(323, UPY)
# THE WAY OUT AT THE BOW: a collar as thick as her side, a chamber behind it, and a hatch that slides (jj: „masywniejsze")
for x, yt in ((473, LOY), (773, UPY)):
    yf = yt + 84; a, b = DA, DB; S = dict(where='SCIANA')
    bx(x - 3, x + 3, yt, yf, b, B1, WALL, 1, **S); bx(x - 3, x + 3, yt, yf + 1, B0 + 1, a, WALL, 1, **S); bx(x - 3, x + 3, yt, yt + 24, a, b, WALL, 1, **S); bx(x - 3.4, x + 3.4, yt, yf + 21, B0 - 2, B0 + 2, STAL, 1.0, **S)
    for d0, d1 in ((a - 6, a + 1), (b - 1, b + 6)): bx(x - 11, x + 2, yt + 19, yf, d0, d1, STAL, 2.2, **S); bx(x - 12, x - 9, yt + 27, yf - 8, d0 + 1.6, d1 - 1.6, POMAR, .8, **S)
    bx(x - 11, x + 2, yt + 16, yt + 25, a - 6, b + 6, STAL, 2.2, **S); bx(x - 12.4, x - 9, yt + 18, yt + 22, a + 3, b - 3, LAMPA, .8, **S); bx(x - 10, x + 2, yf - 4, yf, a, b, ZOLTY, .8, **S)
    bx(x + 14, x + 17, yt + 20, yf + 2, a - 2, b + 2, STAL, 1); bx(x + 3, x + 16, yt + 22, yt + 26, a, b, CIEMNA, .6); bx(x + 3, x + 16, yf - 2, yf + 1, a, b, FLOOR, .6); bx(x + 3, x + 16, yt + 24, yf, b, b + 3, CIEMNA, .6)
    bx(x + 12.4, x + 14.4, yt + 32, yf - 6, a + 6, b - 6, JASNA, 1.4); bx(x + 11.6, x + 13, yt + 36, yt + 44, a + 10, b - 10, CYAN, .5); bx(x + 4, x + 13, yt + 26, yt + 28, a + 9, b - 9, AMBER, .4)
    bx(x - 4, x + 4, yt + 26, yf - 8, B0 + 5, a - 9, STAL, 1.2, **S); bx(x - 4.6, x + 4.6, yf - 5, yf, B0 + 2, a - 6, CIEMNA, .8, **S)
    for d in (B0 + 6.6, a - 10.4):
        for y in (yt + 29, yf - 11): bx(x - 4.7, x - 3.4, y - 1, y + 1, d - 1, d + 1, JASNA, .4, **S)
    plate(x, yt, B0 + 8, a - 11)
def hatch(x, yt, where='WLAZ'):
    yf = yt + 84; a, b = DA + .6, DB - .6; mid = yt + 54
    part(where, x - 7, x - 1, yt + 24.6, yf - 3, a, b, JASNA, 1.6); part(where, x - 9, x - 5, yt + 28, yt + 36, a + 3, b - 3, STAL, 1.2); part(where, x - 9, x - 5, yf - 18, yf - 7, a + 3, b - 3, STAL, 1.2)
    for d in (a + 4, b - 4): part(where, x - 9.4, x - 5, yt + 30, yf - 9, d - 2, d + 2, STAL, 1)
    part(where, x - 8, x - 6, mid - 1.6, mid + 1.6, a + 1, b - 1, ZOLTY, .4)
    tube((x - 11.6, mid, (a + b) / 2), (x - 7, mid, (a + b) / 2), 8.4, POMAR, n=32, bev=1, where=where); tube((x - 12.4, mid, (a + b) / 2), (x - 7, mid, (a + b) / 2), 5.4, STAL, n=32, bev=1, where=where)
hatch(773, UPY)
for x, y in [(203, UPY), (398, UPY), (548, UPY), (698, UPY), (203, LOY), (398, LOY), (300, UPY), (300, LOY)]:
    L = bpy.data.lights.new('Lampa pokoju', 'AREA'); L.energy = 17; L.color = (1.0, .82, .62); L.size = 1.0; L.size_y = .5; L.shape = 'RECTANGLE'; q = bpy.data.objects.new('Lampa pokoju', L); q.location = kit.SH.P(x, y + 6, -14); coll('LAMPY').objects.link(q)
# ── THE MODULES: each like itself (jj), all of it in the row by the wall, right of what the wall before it hides ──
yU, yL = UPY + 84, LOY + 84
def station(x0, yf, m, wide=26):
    """Its control: a desk with a lit top, and over it on the wall the screen the game writes the module's sign on."""
    a, b = x0 + 56, x0 + 56 + wide; yt = yf - 84
    bx(a, b, yf - 17, yf - 2, ROW1 + 7, B1 - 6, STAL, 1.6); kit.beam(a - 1, b + 1, [(ROW1 + 3, yf - 16), (ROW1 + 15, yf - 27), (B1 - 6, yf - 27), (B1 - 6, yf - 14)], JASNA, 1.0, where=R); kit.beam(a + 1.4, b - 1.4, [(ROW1 + 3.4, yf - 17.6), (ROW1 + 14, yf - 27.4), (ROW1 + 14.6, yf - 26.6), (ROW1 + 4, yf - 16.6)], m, 0.2, where=R)
    bx(a - 2, a + 28, yt + 33, yt + 56, B1 - 7, B1 - 2, STAL, 1.8); bx(a + 1, a + 25, yt + 35.4, yt + 53.6, B1 - 8, B1 - 5, CZERN, .8)
# the cockpit: a wide view ahead over a curved desk, a yoke, a seat's back
station(128, yU, CYAN); bx(212, 273, yU - 55, yU - 31, B1 - 7, B1 - 2, STAL, 2); bx(215, 270, yU - 52, yU - 34, B1 - 8.4, B1 - 5, NIEBO, .8)
bx(214, 272, yU - 18, yU - 2, ROW1 + 9, B1 - 5, STAL, 1.8); kit.beam(212, 274, [(ROW1 + 6, yU - 16), (ROW1 + 16, yU - 26), (B1 - 5, yU - 26), (B1 - 5, yU - 14)], JASNA, 1.2, where=R)
for x in (216, 236, 256): kit.beam(x, x + 15, [(ROW1 + 6.6, yU - 17.4), (ROW1 + 15, yU - 26.2), (ROW1 + 15.6, yU - 25.4), (ROW1 + 7.2, yU - 16.6)], CYAN if x != 236 else AMBER, .2, where=R)
cyl((243, yU - 20, ROW1 + 8), (243, yU - 31, ROW1 + 2), 1.6, GUMA, n=14); bx(234, 252, yU - 34, yU - 30, ROW1 - .5, ROW1 + 3, GUMA, 1.4); [bx(x - 1.8, x + 1.8, yU - 39, yU - 30, ROW1 - .5, ROW1 + 3, POMAR, 1.2) for x in (234.5, 251.5)]
# the air: a fan as tall as a man behind a grille, and bottles with a blue band
station(323, yU, CYAN); FX, FY = 432, yU - 29; cyl((FX, FY, B1 - 10), (FX, FY, B1 - 1), 24, STAL, n=56, bev=2); cyl((FX, FY, B1 - 11), (FX, FY, B1 - 6), 20.5, CZERN, n=56, bev=.5); kit.ring((FX, FY, B1 - 11), 21.4, 2.0, NIEB, axis='Y', where=R)
for k in range(6):
    t = k * math.pi / 3 + .2; q = [(FX + math.cos(t + u) * r, FY + math.sin(t + u) * r) for r, u in ((4, -.4), (18.6, -.30), (18.6, .26), (4, .4))]; kit.prism(q, B1 - 13, B1 - 11.6, JASNA, .5, where=R)
cyl((FX, FY, B1 - 16), (FX, FY, B1 - 10), 5, NIEB, n=30, bev=1.2)
for x in (462, 446 + 2): 
    if x == 462: cyl((x, yU - 2, ROW1 + 9), (x, yU - 40, ROW1 + 9), 7, PALE, n=30, bev=3); cyl((x, yU - 27, ROW1 + 9), (x, yU - 20, ROW1 + 9), 7.5, NIEB, n=30, bev=.4); cyl((x, yU - 40, ROW1 + 9), (x, yU - 45, ROW1 + 9), 2.6, POMAR, n=16)
kit.pipe([(462, yU - 45, ROW1 + 9), (462, yU - 50, ROW1 + 12), (455, yU - 54, B1 - 8)], 1.5, NIEB, where=R)
# the reactor: a burning core in a cage
station(473, yU, AMBER); X, D = 582, ROW1 + 13.6
cyl((X, yU - 2, D), (X, yU - 11, D), 15, STAL, n=48, bev=2); cyl((X, yU - 11, D), (X, yU - 47, D), 8.6, CORE, n=40); cyl((X, yU - 47, D), (X, yU - 58, D), 15, STAL, n=48, bev=2)
for y in (20, 29, 38): kit.ring((X, yU - y, D), 10.6, 1.3, STAL, where=R)
for k in range(5): a = k * math.pi * 2 / 5 + .55; x, d = X + math.cos(a) * 12.6, D + math.sin(a) * 12.6; cyl((x, yU - 9, d), (x, yU - 50, d), 1.6, POMAR, n=14)
for x in (554, 608): bx(x - 8, x + 8, yU - 34, yU - 2, ROW1 + 8, B1 - 4, STAL, 2); bx(x - 5.5, x + 5.5, yU - 30, yU - 22, ROW1 + 7, ROW1 + 10, AMBER, .6); [bx(x - 5.5, x + 5.5, yU - 18 + i * 5, yU - 15.4 + i * 5, ROW1 + 7.2, ROW1 + 10, CZERN, .3) for i in range(3)]
kit.pipe([(562, yU - 28, ROW1 + 12), (568, yU - 28, ROW1 + 12), (570, yU - 28, ROW1 + 13)], 2, POMAR, where=R); kit.pipe([(602, yU - 28, ROW1 + 12), (596, yU - 28, ROW1 + 12), (594, yU - 28, ROW1 + 13)], 2, POMAR, where=R)
# the hold: cases in a stack, strapped
for x, d, w, h, up, m in ((672, 1, 34, 22, 0, JASNA), (709, 3, 26, 20, 0, POMAR), (738, 1, 29, 24, 0, STAL), (676, 4, 26, 19, 22, POMAR), (742, 4, 22, 18, 24, JASNA), (707, 6, 24, 17, 20, STAL)):
    y1 = yU - 2 - up; y0 = y1 - h; d0 = ROW1 + d; bx(x, x + w, y0, y1, d0, B1 - 4, m, 2.2); [bx(x + w * q - 1.6, x + w * q + 1.6, y0 - .8, y1, d0 - .8, B1 - 3.4, CIEMNA, 0.6) for q in (.25, .75)]; bx(x + w * .42, x + w * .58, y0 + 5, y0 + 9, d0 - 1.6, d0 + 1, ZOLTY, .4)
# the engines: two turbines through her stern wall, one over the other, burning behind their rings
station(128, yL, GREEN)
for y in (yL - 17, yL - 43):
    r = 12.4; cyl((214, y, ROW1 + 14), (276, y, ROW1 + 14), r - 2.4, LUFA, n=40, bev=2)
    for x in (217, 230, 260, 273): cyl((x - 2.6, y, ROW1 + 14), (x + 2.6, y, ROW1 + 14), r, STAL, n=40, bev=1)
    cyl((237, y, ROW1 + 14), (253, y, ROW1 + 14), r - 1.4, ZIEL, n=40, bev=.6); [cyl((x - .8, y, ROW1 + 14), (x + .8, y, ROW1 + 14), r - .6, STAL, n=40) for x in (241, 245, 249)]
[bx(x - 4, x + 4, yL - 8, yL - 2, ROW1 + 5, B1 - 6, CIEMNA, 1) for x in (223, 266)]; kit.pipe([(210, yL - 17, ROW1 + 14), (205, yL - 20, ROW1 + 14), (205, yL - 40, ROW1 + 14), (210, yL - 43, ROW1 + 14)], 2.6, POMAR, where=R)
# the guns: a rack of shells as long as an arm, a hoist up to the turret, a sight
station(323, yL, RED); bx(412, 446, yL - 6, yL - 2, ROW1 + 3, B1 - 4, STAL, 1); bx(412, 446, yL - 50, yL - 46, ROW1 + 8, B1 - 4, STAL, 1); [bx(x - 1.6, x + 1.6, yL - 50, yL - 2, B1 - 9, B1 - 4, STAL, .8) for x in (413, 445)]
for i in range(3):
    x = 419 + i * 10; cyl((x, yL - 6, ROW1 + 9), (x, yL - 29, ROW1 + 9), 4.3, MOSIADZ, n=22, bev=.8); tube((x, yL - 29, ROW1 + 9), (x, yL - 42, ROW1 + 9), 4.3, CZERW, r2=.9, n=22, bev=.3, where=R); cyl((x, yL - 27, ROW1 + 9), (x, yL - 29.6, ROW1 + 9), 4.6, STAL, n=22, bev=.3)
bx(452, 469, yL - 84, yL - 2, ROW1 + 12, B1 - 3, STAL, 1.8); bx(454.5, 466.5, yL - 60, yL - 8, ROW1 + 10.6, ROW1 + 14, CZERN, 1); cyl((460.5, yL - 14, ROW1 + 11), (460.5, yL - 32, ROW1 + 11), 3.8, MOSIADZ, n=20, bev=.8); tube((460.5, yL - 32, ROW1 + 11), (460.5, yL - 43, ROW1 + 11), 3.8, CZERW, r2=.8, n=20, bev=.3, where=R)
# ── her people ── (crew.py)
if os.environ.get('CREW', '1') == '1':
    from iso_crew import Crew; CR = Crew(kit, METALS := dict(CIEMNA=CIEMNA, STAL=STAL, PALE=PALE))
    for q in ((190, yU, -2, 'terra', 'F'), (262, yU, -2, 'pegasus', 'B'), (345, yU, -2, 'aquarius', 'R'), (512, yU, -2, 'terra', 'F'), (706, yU, -2, 'phoenix', 'L'), (216, yL, -2, 'aquarius', 'B'), (392, yL, -2, 'phoenix', 'R'), (300, yL - 6, -2, 'terra', 'F')): CR.man(kit.SH.P(q[0], q[1] - 2, q[2]), q[3], q[4], 'walk' if q[4] in 'RL' else 'idle', .15)
kit.SH.off = 0
# ── her back: plates between the sockets, a dome and a mast on the bridge ──
def top(x0, x1, y0, y1, d0, d1, m, bev=1.2): return box(x0, y0, x1, y1, d0, d1, m, bev, name='grzbiet')
for x0, x1 in ((441, 506), (591, 656), (741, 764)):
    top(x0, x1, 30.5, 36, -19, 19, STAL, 2.0); top(x0 + 6, x1 - 6, 28.8, 33, -13, 13, JASNA, 1.4); top(x0 + 10, x1 - 10, 27.9, 31, -2.5, 2.5, POMAR, .6)
    for d in (-9, 9): top(x0 + 11, x1 - 11, 28.2, 31, d - 1.2, d + 1.2, CZERN, .3)
for x in (345, 451, 601): 
    for s_ in (-1, 1): top(x, x + (12 if x < 400 else 44), 32.5, 36, min(s_ * 25, s_ * 31), max(s_ * 25, s_ * 31), CIEMNA, .8)
top(204, 250, 4.6, 9, -15, 15, STAL, 1.8); tube((227, 6, 0), (227, 1, 0), 9, JASNA, n=36, bev=2.5, name='grzbiet'); tube((227, 1, 0), (227, -1.5, 0), 4, LAMPA, n=24, bev=.8, name='grzbiet')
for d in (-27, 27): top(196, 256, 6.4, 9, d - 1.2, d + 1.2, POMAR, .5)
tube((184, 14, 0), (184, -34, 0), 1.3, STAL, n=12, bev=0, name='maszt'); tube((184, -20, -8), (184, -20, 8), .9, STAL, n=10, bev=0, name='maszt'); tube((184, -27, -5), (184, -27, 5), .9, STAL, n=10, bev=0, name='maszt'); tube((184, -34, 0), (184, -37, 0), 2.1, LAMPA, n=14, bev=.5, name='maszt')
for s_ in (-1, 1): box(472.5, 164, 480, 188, min(s_ * 61.6, s_ * 44), max(s_ * 61.6, s_ * 44), STAL, 1.0, name='naroznik')
# ── a gun in the bow socket: base, body, two barrels ──
def gun(cx):
    G = 'DZIALO'
    tube((cx, 32, 0), (cx, 17, 0), 24, CIEMNA, n=48, bev=2, name='dzialo', where=G); tube((cx, 17, 0), (cx, 11, 0), 21, STAL, n=48, bev=2, name='dzialo', where=G)
    prism([(cx - 27, 12), (cx - 24, -4), (cx - 8, -12), (cx + 12, -12), (cx + 26, -4), (cx + 28, 8), (cx + 22, 12)], -14, 14, JASNA, 3, name='dzialo', where=G); prism([(cx - 16, 8), (cx - 12, -6), (cx + 8, -6), (cx + 16, 2), (cx + 16, 8)], -17, 17, STAL, 2, name='dzialo', where=G)
    prism([(cx - 9, 5), (cx - 6, -2), (cx + 6, -2), (cx + 9, 5)], -18.4, 18.4, RED, .6, name='dzialo', where=G); box(cx - 26, 5, cx + 26, 8, -14.8, 14.8, POMAR, .8, name='dzialo', where=G)
    for d in (-7, 7): tube((cx + 24, 1, d), (cx + 74, 1, d), 3.2, LUFA, n=20, bev=.6, name='dzialo', where=G); tube((cx + 34, 1, d), (cx + 50, 1, d), 5, CIEMNA, n=20, bev=.8, name='dzialo', where=G); tube((cx + 70, 1, d), (cx + 77, 1, d), 4.6, STAL, n=20, bev=.8, name='dzialo', where=G)
gun(698)
# ── the way in: a docking ring in her nose, an airlock between the prongs ──
def zcyl(x0, x1, y, d, r, m, n=48, bev=1.0, where='STATEK'): return tube((x0, y, d), (x1, y, d), r, m, n=n, bev=bev, where=where, name='wlaz')
zcyl(846, 884, 94, 0, 22, STAL, bev=1.6); zcyl(880, 890, 94, 0, 25, JASNA, bev=1.6); zcyl(886, 891.5, 94, 0, 21.5, POMAR); zcyl(887, 892.4, 94, 0, 18.5, STAL, bev=1.2); zcyl(888, 893.6, 94, 0, 8.5, CIEMNA); zcyl(889, 894.2, 94, 0, 6, CYAN)
for k in range(8): a = k * math.pi / 4 + .39; zcyl(888, 893.4, 94 + math.sin(a) * 13.5, math.cos(a) * 13.5, 1.7, JASNA, n=12, bev=.3)
def fr(x0, x1, y0, y1, d0, d1, m, bev=1.0): return box(x0, y0, x1, y1, d0, d1, m, bev, name='wlaz')
fr(504, 513, 178, 270, -31, 31, STAL, 2.0); fr(511, 516, 183, 188.5, -26, 26, POMAR); fr(511, 516, 188, 268, -26, -21, POMAR); fr(511, 516, 188, 268, 21, 26, POMAR)
fr(510, 514.4, 188, 268, -21, -.6, JASNA, 1.4); fr(510, 514.4, 188, 268, .6, 21, JASNA, 1.4)
for s_ in (-1, 1): fr(513, 516, 200, 216, min(s_ * 5, s_ * 16), max(s_ * 5, s_ * 16), CIEMNA, 1); fr(514, 516.6, 202.5, 213.5, min(s_ * 6.5, s_ * 14.5), max(s_ * 6.5, s_ * 14.5), CYAN, .4); fr(513, 515.6, 228, 262, min(s_ * 5, s_ * 16), max(s_ * 5, s_ * 16), STAL, 1); fr(511, 516, 222, 230, min(s_ * 28, s_ * 30.6), max(s_ * 28, s_ * 30.6), GREEN, .4)
fr(512, 517, 173.5, 178, -12, 12, LAMPA, .8)
L = bpy.data.lights.new('Lampa wlazu', 'AREA'); L.energy = 14; L.color = (.95, 1, .8); L.size = .5; q = bpy.data.objects.new('Lampa wlazu', L); q.location = kit.SH.P(548, 186, 0); q.rotation_euler = (0, .7, 0); coll('STATEK').objects.link(q)
fr(508, 566, 268, 273, -24, 24, FLOOR, 1.0); fr(560, 566, 267, 274, -24, 24, ZOLTY, .8)
for i in range(4): fr(566 + i * 9, 575 + i * 9, 272 + i * 7, 276 + i * 7, -22, 22, STAL, .8)
for s_ in (-1, 1):
    for x in (520, 540, 560): tube((x, 268, s_ * 22), (x, 247, s_ * 22), 1.1, POMAR, n=10, bev=0, name='porecz')
    tube((520, 247, s_ * 22), (562, 247, s_ * 22), 1.3, POMAR, n=10, bev=0, name='porecz')
# ── her closed double ──
def flat(name): return bpy.data.collections.get(name)
SHIP = [coll(c) for c in ('STATEK', 'NITY', 'KADLUB_DRUGA_STRONA', 'NITY_DRUGA_STRONA', 'WNETRZE', 'POKLAD', 'KLAPA', 'KRATY', 'SCIANA', 'SZYBA', 'LAMPY', 'ZALOGA')]; NEAR = ('DACH', 'NITY_DACH')
def armour(on):
    for c in NEAR: bpy.context.view_layer.layer_collection.children[c].exclude = not on
def foe(at):
    for c in [coll(q) for q in ('STATEK', 'NITY', 'DZIALO', 'DACH', 'NITY_DACH', 'KADLUB_DRUGA_STRONA', 'NITY_DRUGA_STRONA', 'PANCERZ_DRUGA_STRONA')]:
        e = bpy.data.objects.new('Wrog ' + c.name, None); e.instance_type = 'COLLECTION'; e.instance_collection = c; e.location = Vector(at) * U; bpy.context.scene.collection.objects.link(e)
def flame(at, L=78, r=27):
    for off in at:
        for cy in (102.8, 215.8):
            for dd in (-34, 34):
                c = kit.SH.P(18, cy, dd) + Vector(off) * U; bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=40, radius1=r * U, radius2=2 * U, depth=L * U); me = bpy.data.meshes.new('plomien'); bm.to_mesh(me); bm.free()
                o = bpy.data.objects.new('plomien', me); bpy.context.scene.collection.objects.link(o); me.materials.append(FIRE); o.matrix_world = Matrix.Translation(c + Vector((-L / 2 * U, 0, 0))) @ Matrix.Rotation(-math.pi / 2, 4, 'Y')
                for p in me.polygons: p.use_smooth = True
def firemat():
    m = bpy.data.materials.new('Plomien'); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; n.clear(); out = n.new('ShaderNodeOutputMaterial'); mx = n.new('ShaderNodeMixShader'); tr = n.new('ShaderNodeBsdfTransparent'); e = n.new('ShaderNodeEmission'); lw = n.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .35
    tc = n.new('ShaderNodeTexCoord'); sp = n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Generated'], sp.inputs[0]); rp = n.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].color = (.45, .78, 1, 1); rp.color_ramp.elements[1].color = (.05, .22, 1, 1); l.new(sp.outputs['Z'], rp.inputs[0]); l.new(rp.outputs[0], e.inputs[0]); e.inputs[1].default_value = 1.15
    a = n.new('ShaderNodeMath'); a.operation = 'SUBTRACT'; a.inputs[0].default_value = 1; l.new(lw.outputs['Facing'], a.inputs[1]); b = n.new('ShaderNodeMath'); b.operation = 'SUBTRACT'; b.inputs[0].default_value = 1; l.new(sp.outputs['Z'], b.inputs[1]); c = n.new('ShaderNodeMath'); c.operation = 'MULTIPLY'; l.new(a.outputs[0], c.inputs[0]); l.new(b.outputs[0], c.inputs[1])
    pw = n.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 1.5; l.new(c.outputs[0], pw.inputs[0]); l.new(pw.outputs[0], mx.inputs[0]); l.new(tr.outputs[0], mx.inputs[1]); l.new(e.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], out.inputs[0]); return m
FIRE = firemat()
def moon(z, cx, cy, size=44, n=900):
    rng = np.random.default_rng(7); g = np.linspace(-size / 2, size / 2, n); X, Y = np.meshgrid(g, g); Z = np.zeros_like(X); h = size / n
    for i in range(5):
        f = .22 * 2.1 ** i; p = rng.uniform(0, 6.28, 4); Z += .055 / 2.0 ** i * (np.sin(X * f + p[0] + 1.7 * np.sin(Y * f * .7 + p[1])) * np.sin(Y * f * 1.1 + p[2] + 1.3 * np.sin(X * f * .8 + p[3])))
    def crater(x, y, r):
        k = int(r * 2.2 / h) + 2; i0, j0 = int((y / size + .5) * n), int((x / size + .5) * n); a0, a1, b0, b1 = max(0, i0 - k), min(n, i0 + k), max(0, j0 - k), min(n, j0 + k)
        if a0 >= a1 or b0 >= b1: return
        X_, Y_ = X[a0:a1, b0:b1], Y[a0:a1, b0:b1]; an = np.arctan2(Y_ - y, X_ - x); q = np.hypot(X_ - x, Y_ - y) / (r * (1 + .05 * np.sin(3 * an + x) + .035 * np.sin(7 * an + y)))
        bowl = np.where(q < 1, -.26 + .33 * np.clip(q, 0, 1) ** 3.2, .07 * np.exp(-(q - 1) * 4.2)); Z[a0:a1, b0:b1] = Z[a0:a1, b0:b1] * np.where(q < 1, .35 + .65 * q ** 4, 1) + bowl * r * .62
    for r in [2.9, 2.2, 1.7, 1.5, 1.2, 1.05, .95, .85, .8, .7, .65, .6] + list(1.1 * rng.random(26) + .8) + list(.05 + .5 * rng.random(1400) ** 5): crater(*rng.uniform(-size / 2, size / 2, 2), r)
    v = np.dstack([X + cx, Y + cy, Z + z]).reshape(-1, 3); i = np.arange(n * n).reshape(n, n); f = np.dstack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]]).reshape(-1, 4)
    me = bpy.data.meshes.new('Ksiezyc'); me.from_pydata(v.tolist(), [], f.tolist()); o = bpy.data.objects.new('Ksiezyc', me); bpy.context.scene.collection.objects.link(o)
    for p in me.polygons: p.use_smooth = True
    m = bpy.data.materials.new('Regolit'); m.use_nodes = True; nn = m.node_tree.nodes; l = m.node_tree.links; b = nn['Principled BSDF']; b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0
    t = nn.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 1.4; t.inputs['Detail'].default_value = 12; t.inputs['Roughness'].default_value = .7; ge = nn.new('ShaderNodeNewGeometry'); l.new(ge.outputs['Position'], t.inputs['Vector']); rp = nn.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].position = .3; rp.color_ramp.elements[1].position = .72; rp.color_ramp.elements[0].color = (.075, .077, .084, 1); rp.color_ramp.elements[1].color = (.175, .178, .188, 1); l.new(t.outputs['Fac'], rp.inputs[0]); l.new(rp.outputs[0], b.inputs['Base Color'])
    t2 = nn.new('ShaderNodeTexNoise'); t2.inputs['Scale'].default_value = 16; t2.inputs['Detail'].default_value = 8; l.new(ge.outputs['Position'], t2.inputs['Vector']); bu = nn.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .35; bu.inputs['Distance'].default_value = .03; l.new(t2.outputs['Fac'], bu.inputs['Height']); l.new(bu.outputs[0], b.inputs['Normal']); me.materials.append(m)
    # stones
    for i in range(170):
        bm = bmesh.new(); r = .03 + .22 * rng.random() ** 5; bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r)
        for q in bm.verts: q.co *= rng.uniform(.72, 1.15)
        ms = bpy.data.meshes.new('kamien'); bm.to_mesh(ms); bm.free(); ms.materials.append(m); ob = bpy.data.objects.new('kamien', ms); x, y = rng.uniform(-size * .4, size * .4, 2); ob.location = (x + cx, y + cy, z + Z[int((y / size + .5) * n), int((x / size + .5) * n)] + r * .3); bpy.context.scene.collection.objects.link(ob)
def eye(az, el, scale, target):
    a, e = math.radians(az), math.radians(el); d = Vector((-math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    c = bpy.data.cameras.new('Kamera'); c.type = 'ORTHO'; c.ortho_scale = scale; c.clip_end = 200; o = bpy.data.objects.new('Kamera', c); bpy.context.scene.collection.objects.link(o); o.location = Vector(target) + d * 40; o.rotation_euler = (Vector(target) - o.location).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.camera = o; return o
VIEW = {'A': (45, 30), 'B': (32, 24), 'C': (0, 27)}
if __name__ == '__main__':
    out, which, pct, smp = ARG[1], ARG[2], int(ARG[3]), int(ARG[4]); mode = ARG[5]; light()
    if mode == 'file':
        armour(True); exec(READY); kit.SH = kit.Sheet(W, H); camera(W, H); picture(W, H, '//bastet.png', 2, 48)
        for a_, b_ in (('DACH', 'PANCERZ'), ('NITY_DACH', 'PANCERZ_NITY'), ('STATEK', 'KADLUB'), ('ZALOGA', 'ZALOGA'), ('WNETRZE', 'WNETRZE')): coll(a_).name = b_
        eye(32, 24, 9.4, (4.4, 0, 1.55)).name = 'Kamera 3D'; bpy.context.scene.render.resolution_x, bpy.context.scene.render.resolution_y = 1600, 900; ready(out); sys.exit()
    if mode in ('open', 'shut'): az, el = VIEW[which]; armour(mode == 'shut'); eye(az, el, 9.4, (4.4, 0, 1.55)); picture(1600, 900, out, pct / 100, smp, 1.4)
    elif mode == 'bow': armour(True); eye(int(which), 24, 9.4, (4.4, 0, 1.5)); picture(1600, 900, out, pct / 100, smp, 1.4)
    elif mode == 'front': armour(True); eye(-90 + 24, 15, 5.4, (4.4, 0, 1.5)); picture(1200, 900, out, pct / 100, smp, 1.4)
    else:
        az, el = VIEW[which]; armour(False)
        spec = {'A': (17.6, (7.2, 1.9, 1.1), (800, 330, 0)), 'B': (18.6, (8.7, 1.3, 1.25), (1070, 270, 0)), 'C': (19.0, (9.3, 0, 1.0), (1000, 0, 0))}[which]
        flame([(0, 0, 0), spec[2]]); foe(spec[2]); eye(az, el, spec[0], spec[1])
        if mode == 'ground': moon(-1.5, *spec[1][:2])
        picture(1920, 1080, out, pct / 100, smp, 0 if mode == 'ground' else 1.4)
    bpy.ops.render.render(write_still=True)
