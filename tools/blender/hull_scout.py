"""BASTET (hull_scout) as a model (update396): python3 tools/blender/hull_scout.py <out> [k 2] [samples 48] [both|cut|roof|file]
<out>_cut.png (open bays), <out>_roof.png (closed armour), <out>.blend. Then tools/blender/to_game.py makes the game's pictures.
Needs `pip install bpy` (Blender 5.3 as a module). Every number is a pixel of the game's own picture (kit.py)."""
import sys, math, random, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import kit
OUT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else 'bastet'); K = float(sys.argv[2]) if len(sys.argv) > 2 else 2; N = int(sys.argv[3]) if len(sys.argv) > 3 else 40
W, H = 894, 314
reset(); sheet(W, H); random.seed(5)
# ── what she is made of ──
STAL  = metal('Stal',        (0.086, 0.063, 0.047), worn=(0.50, 0.42, 0.33), rough=0.50, metallic=0.45, wear=0.95, dirt=0.72, grain=0.30, soot=0.45)
JASNA = metal('Stal jasna',  (0.140, 0.105, 0.079), worn=(0.60, 0.51, 0.41), rough=0.46, metallic=0.40, wear=1.0, dirt=0.66, grain=0.26, soot=0.40)
CIEMNA= metal('Stal ciemna', (0.026, 0.021, 0.019), worn=(0.20, 0.17, 0.14), rough=0.60, metallic=0.50, wear=0.55, dirt=0.60, grain=0.35)
LUFA  = metal('Metal dysz',  (0.100, 0.088, 0.078), worn=(0.60, 0.53, 0.45), rough=0.34, metallic=0.85, wear=0.95, dirt=0.70, grain=0.35, soot=0.35)
POMAR = metal('Pomaranczowy',(0.520, 0.128, 0.008), worn=(0.40, 0.30, 0.22), rough=0.44, metallic=0.20, wear=0.95, dirt=0.62, grain=0.22)
GUMA  = metal('Guma',        (0.020, 0.018, 0.018), worn=(0.10, 0.09, 0.08), rough=0.75, metallic=0.05, wear=0.50, dirt=0.50)
SZYBA = glow('Szyba',  (1.0, 0.36, 0.03), 0.95, 5.0, c2=(0.42, 0.075, 0.004))
LAMPA = glow('Lampa',  (0.80, 0.86, 0.10), 1.15, 14.0)
CZERN = metal('Wnetrze', (0.008, 0.007, 0.007), worn=(0.02, 0.02, 0.02), rough=0.9, metallic=0.0, wear=0.0, dirt=0.4)
def bolts(pts, d, mat=JASNA, r=1.25):
    for x, y in pts: bolt(x, y, d, mat, r)
def lamp(cx, cy, w, h, d, mat=LAMPA, frame=CIEMNA, **k):
    e = h * 0.5; o = 2.6
    def cap(m): return [(cx - w/2 - m + e, cy - h/2 - m), (cx + w/2 + m - e, cy - h/2 - m), (cx + w/2 + m, cy), (cx + w/2 + m - e, cy + h/2 + m), (cx - w/2 - m + e, cy + h/2 + m), (cx - w/2 - m, cy)]
    prism(cap(o), d - 2.2, d + 2, frame, 0.9, name='oprawa', **k); prism(cap(0), d - 3.0, d + 1, mat, 0.8, name='lampa', **k)
def vent(x0, y0, x1, y1, d, n=4, frame=STAL, **k):
    box(x0, y0, x1, y1, d - 0.4, d + 3, CZERN, 0.2, name='wneka', **k)
    t = 2.0
    for a in ((x0 - t, y0 - t, x1 + t, y0), (x0 - t, y1, x1 + t, y1 + t), (x0 - t, y0, x0, y1), (x1, y0, x1 + t, y1)): box(*a, d - 2.6, d + 2, frame, 0.7, name='ramka', **k)
    s = (y1 - y0) / n
    for i in range(n): y = y0 + s * i; beam(x0 + 0.4, x1 - 0.4, [(d - 2.2, y + s * 0.72), (d - 1.0, y + s * 0.20), (d + 0.6, y + s * 0.34), (d - 0.6, y + s * 0.90)], frame, 0.3, 1, name='zaluzja', **k)
def cut(pts, d0, d1, mat, c=3.4, **k): return prism(pts, d0, d1, mat, c, 1, **k)
def slots(x, y, n, d, w=1.5, h=6, gap=4, mat=None, **k):
    for i in range(n): box(x + i * gap, y, x + i * gap + w, y + h, d - 0.5, d + 2, mat or CZERN, 0.2, name='szczelina', **k)
def seam(pts, d, w=0.9, **k):
    """A groove between two plates: a thin dark line through the points."""
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        L = math.hypot(x1 - x0, y1 - y0) or 1; nx, ny = -(y1 - y0) / L * w / 2, (x1 - x0) / L * w / 2
        prism([(x0 + nx, y0 + ny), (x1 + nx, y1 + ny), (x1 - nx, y1 - ny), (x0 - nx, y0 - ny)], d - 0.35, d + 1, CZERN, 0, name='rowek', **k)
def hatch(cx, cy, r, d, mat=None, **k):
    pts = lambda q: [(cx + math.cos(math.radians(22.5 + 45 * i)) * q, cy + math.sin(math.radians(22.5 + 45 * i)) * q) for i in range(8)]
    prism(pts(r), d - 1.6, d + 2, CIEMNA, 0.8, name='wlaz', **k); prism(pts(r - 2.2), d - 3.2, d + 2, mat or STAL, 1.0, name='wlaz', **k); box(cx - r * 0.42, cy - 1, cx + r * 0.42, cy + 1, d - 4.2, d, CIEMNA, 0.4, name='raczka', **k)
def plate(pts, d, mat, t=4, bev=1.8, **k): return prism(pts, d - t, d + 2, mat, bev, **k)
def cham(x0, y0, x1, y1, c, c2=None):
    c2 = c if c2 is None else c2
    return [(x0 + c, y0), (x1 - c, y0), (x1, y0 + c), (x1, y1 - c2), (x1 - c2, y1), (x0 + c2, y1), (x0, y1 - c2), (x0, y0 + c)]
F = -34                                                        # the face of her frame

# ── the back of her, seen past the stern and under the arms ──
box(112, 60, 770, 164, 34, 44, CIEMNA, 1, where='TYL'); box(112, 164, 474, 272, 34, 44, CIEMNA, 1, where='TYL')

# ── the upper beam ──
beam(100, 778, [(-28, 61), (F, 57), (F, 48), (-26, 40), (24, 29.6), (24, 61)], STAL, 1.6)
for a, b in ((146, 313), (333, 463), (483, 613), (633, 754)):  # its plates between the clamps
    prism([(a, 57), (a, 50), (a + 6, 46.5), (b - 6, 46.5), (b, 50), (b, 57)], F - 3, F + 3, JASNA, 1.2)
    n = 2 if b - a < 125 else 3
    bolts([(a + 7 + i * 5, 52.5) for i in range(n)] + [(b - 7 - i * 5, 52.5) for i in range(n)], F - 3.3, STAL, 1.2)
for a in (178, 214, 262): seam([(a, 46.5), (a, 57)], F - 3)
slots(236, 49.5, 5, F - 3, 1.6, 4.5, 4.2)
for a in range(104, 158, 9): box(a, 33, a + 4.5, 39.5, -22, 6, CIEMNA, 0.6, name='zebro')
def sink(x0, x1, y, d, h=7):                                    # a cooler on the roof
    box(x0, y - 1.5, x1, y + 2, d - 7, d + 9, CIEMNA, 0.6, name='chlodnica')
    for x in range(int(x0) + 2, int(x1) - 1, 4): box(x, y - h, x + 1.6, y, d - 6, d + 8, LUFA, 0.3, name='chlodnica')
sink(326, 350, 38, -16); sink(462, 484, 38, -14); sink(612, 634, 38, -14); sink(752, 772, 38, -14)
for x in (137, 323, 473, 623, 763):
    prism(cham(x - 8.5, 44.5, x + 8.5, 59, 2.5), F - 6, F + 2, POMAR, 1.0, name='klamra'); bolt(x, 52, F - 6.4, STAL, 2.0)
# ── the stern bulkhead with its conduits ──
prism([(98, 46), (127, 46), (127, 280), (98, 280), (98, 262), (90, 252), (90, 190), (99, 180), (99, 154), (90, 146), (90, 74), (98, 62)], -26, 30, CIEMNA, 1.2)
prism([(113, 60), (127, 54), (127, 276), (113, 272), (110, 262), (110, 180), (113, 172), (113, 158), (110, 150), (110, 68)], F - 2, -20, STAL, 1.6)
prism([(116, 66), (123.5, 64), (123.5, 158), (116, 154)], F - 5, F, JASNA, 1.0); prism([(116, 180), (123.5, 176), (123.5, 268), (116, 264)], F - 5, F, JASNA, 1.0)
bolts([(119.8, y) for y in (74, 111, 148, 190, 222, 256)], F - 5.2, STAL, 1.4)
for cy in (102.8, 215.8):
    for i, x in enumerate((95.5, 101.5, 107.0)):
        pipe([(x, cy - 40, -26 - i), (x, cy + 40, -26 - i)], 2.6, GUMA if i == 1 else LUFA)
        for y in range(-34, 35, 11): tube((x, cy + y - 1.7, -26 - i), (x, cy + y + 1.7, -26 - i), 3.5, CIEMNA if i != 1 else STAL, n=20, bev=0.5)
# ── the engines ──
def fins(cy, d, x0, x1, r, n, w, h, mat):
    c = SH_().P(0, cy, d)
    for k in range(n):
        a = 2 * math.pi * k / n; 
        if math.cos(a) > 0.35: continue                         # the far side
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); me = bpy.data.meshes.new('zebro'); bm.to_mesh(me); bm.free(); o = kit._obj('zebro', me, mat, 'STATEK', 0.5, 1)
        o.matrix_world = Matrix.Translation(c) @ Matrix.Rotation(-a, 4, 'X') @ Matrix.Translation((( x0 + x1) / 2 * U, r * U, 0)) @ Matrix.Diagonal(((x1 - x0) * U, h * U, w * U, 1))
def SH_(): return kit.SH
for cy in (102.8, 215.8):
    lathe(cy, 2, [(62, 9), (50, 13), (38, 18.5), (26, 24.5), (17, 28), (15, 29.2), (15.6, 31.4), (18.5, 32.6), (22.5, 32.6), (24.5, 30.6), (27, 30.6), (28.5, 33.0), (33, 33.0), (34.5, 30.2), (46, 30.2), (47.5, 33.6), (52, 34.2), (57, 34.2), (58.5, 31.4), (61, 31.4), (63, 35.0), (74, 35.0), (77, 30), (98, 30), (98, 12)], LUFA)
    fins(cy, 2, 34.2, 47, 31.4, 26, 3.2, 3.4, STAL); fins(cy, 2, 62.8, 74.2, 35.4, 18, 5.0, 2.4, CIEMNA)
    lathe(cy, 2, [(24.8, 30.0), (24.8, 31.2), (26.8, 31.2), (26.8, 30.0)], POMAR, name='obrecz', cap=False)
    # the clamp that holds her to the stern
    p = [(63, cy - 37), (82, cy - 40), (91, cy - 30), (91, cy + 30), (82, cy + 40), (63, cy + 37), (75, cy + 22), (75, cy - 22)]
    prism(p, F - 8, -22, POMAR, 1.8, name='obejma')
    prism([(80, cy - 25), (87, cy - 25), (87, cy + 25), (80, cy + 25)], F - 10, F - 6, CIEMNA, 0.8); prism([(82, cy - 9), (85.2, cy - 9), (85.2, cy + 9), (82, cy + 9)], F - 11, F - 8, LAMPA, 0.5)
    bolts([(76, cy - 33), (76, cy + 33), (83.5, cy - 20), (83.5, cy + 20), (83.5, cy - 14.5), (83.5, cy + 14.5)], F - 8.4, JASNA, 1.6)
# plates of the stern: over, between and under the engines
prism([(50, 63), (62, 57), (80, 57), (92, 45), (112, 45), (112, 56), (98, 68), (84, 68), (60, 68), (50, 68)], F - 4, 18, STAL, 2.2)
prism([(84, 55), (95, 47.5), (109, 47.5), (109, 54), (97, 65), (86, 65)], F - 7, F, JASNA, 1.2)
prism([(56, 150), (64, 145), (92, 145), (106, 157), (106, 172), (92, 181), (72, 181), (62, 172), (50, 170)], F - 4, 18, STAL, 2.2)
prism([(74, 149.5), (91, 149.5), (101, 158), (101, 168), (92, 175), (78, 175), (70, 164)], F - 7, F, JASNA, 1.4); bolts([(80, 154), (84, 171), (96, 163)], F - 7.3, STAL, 1.4)
prism([(48, 258), (92, 258), (104, 266), (128, 276), (128, 311), (104, 311), (88, 293), (66, 281), (50, 274)], F - 3, 18, STAL, 2.2)
prism([(53, 261.5), (90, 261.5), (99, 268), (90, 275), (66, 276), (54, 271)], F - 6, F, JASNA, 1.2); lamp(74, 268.6, 22, 5, F - 6)
prism([(98, 278), (124, 281), (124, 308), (107, 308), (95, 292)], F - 6, F, JASNA, 1.4); bolts([(119, 286), (119, 303), (104, 286), (110, 303)], F - 6.3, STAL, 1.4)

# ── the bridge on her back ──
prism([(158, 46), (178, 20), (195, 11.5), (256, 11.5), (274, 20), (300, 30), (318, 46)], -20, 18, STAL, 2.0)
prism([(193, 19), (258, 19), (276, 40), (173, 40)], -24.5, -18, SZYBA, 0.4, name='szyba')
prism([(180, 20.5), (194, 12), (256, 12), (270, 20.5)], -31, -18, JASNA, 1.4)
prism([(181, 18.5), (195, 18.5), (177, 41), (159, 46), (164, 39)], -31, -18, STAL, 1.4); prism([(256, 18.5), (270, 18.5), (290, 40), (296, 46), (273, 41)], -31, -18, STAL, 1.4)
prism([(160, 47), (170, 39.5), (282, 39.5), (294, 47)], -33, -18, JASNA, 1.4)
for x0, x1 in ((209, 201), (226, 225), (243, 250)): tube((x0, 19, -26), (x1, 40.5, -26), 1.1, CIEMNA, n=12, bev=0)
bolts([(188, 16.5), (225, 16.2), (262, 16.5)], -31.4, STAL, 1.3); bolts([(176, 43.3), (225, 43.3), (276, 43.3)], -33.4, STAL, 1.3)
prism([(276, 27), (298, 31), (314, 46), (296, 46), (284, 34)], -29, -18, JASNA, 1.4); bolts([(294, 36), (302, 42)], -29.4, STAL, 1.3)
prism([(163, 44), (168, 25), (174, 16), (182, 13), (182, 44)], 4, 16, STAL, 1.2, name='pletwa')
seam([(209, 12), (209, 20.5)], -31); seam([(243, 12), (243, 20.5)], -31)
prism([(134, 46), (142, 36), (166, 36), (160, 46)], -28, 10, STAL, 1.6); lamp(151, 41, 8, 2.4, -28)
# small things on the roof: pipes between the sockets, a sensor
for a, b in ((318, 362), (436, 512), (586, 660)):
    for i, (y, d) in enumerate(((41.5, -24), (36.5, -14))):
        pipe([(a, y, d), (b, y, d)], 2.3, LUFA if i else GUMA)
        for x in range(int(a) + 8, int(b) - 3, 17): tube((x - 1.8, y, d), (x + 1.8, y, d), 3.2, STAL, n=18, bev=0.4)
# ── her three gun sockets, one over each bay ──
for cx in (398, 548, 698):
    prism([(cx - 55, 58), (cx - 42, 42.5), (cx + 42, 42.5), (cx + 55, 58)], F - 6, 6, STAL, 2.0, name='podstawa')
    prism([(cx - 41, 55.5), (cx - 34, 46.5), (cx + 34, 46.5), (cx + 41, 55.5)], F - 8, F - 4, JASNA, 1.2); bolts([(cx - 31, 51.5), (cx - 25, 51.5), (cx + 25, 51.5), (cx + 31, 51.5)], F - 8.3, STAL, 1.4)
    lamp(cx, 51.5, 17, 3.4, F - 8)
    collar(cx, 24, -4, 38, 27, 12, STAL, 1.4); collar(cx, 18.6, -4, 35, 26, 11, JASNA, 1.6)
    c = kit.SH.P(cx, 30, -4); tube((cx, 31, -4), (cx, 25, -4), 26, CZERN, n=48, bev=0, name='dno')
    for k in range(12):
        a = 2 * math.pi * (k + 0.5) / 12; top = kit.SH.P(cx, 18.6, -4); o = bolt(0, 0, 0, STAL, 1.5); o.location = (top.x + math.cos(a) * 30.5 * U, top.y + math.sin(a) * 30.5 * U, top.z); o.scale = (1, 1, 0.6)
    for k in (-2, -1, 1, 2):                                   # ribs round the barrel
        a = -math.pi / 2 + k * 0.52; top = kit.SH.P(cx, 27, -4); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); me = bpy.data.meshes.new('zebro'); bm.to_mesh(me); bm.free(); o = kit._obj('zebro', me, CIEMNA, 'STATEK', 0.5, 1)
        o.matrix_world = Matrix.Translation((top.x + math.cos(a) * 36 * U, top.y + math.sin(a) * 36 * U, top.z)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Diagonal((5 * U, 5 * U, 11 * U, 1))

# ── the nose ──
nos = []
def n_(o): nos.append(o); return o
n_(prism([(772, 48), (832, 48), (887, 91), (887, 97), (822, 140), (806, 160), (772, 185), (764, 185), (764, 166), (772, 166)], -30, 26, STAL, 3.0))
n_(prism([(777, 51), (829, 51), (880, 90), (850, 90), (822, 69), (777, 69)], -40, -28, JASNA, 2.2)); n_(prism([(777, 72), (820, 72), (849, 93), (817, 116), (777, 116)], -36, -28, STAL, 1.8))
n_(prism([(790, 120), (815, 120), (822, 130), (803, 157), (777, 176), (777, 132)], -38, -28, JASNA, 2.0))
n_(prism([(889, 94), (853, 95), (806, 131), (812, 137), (826, 138)], -42, -26, POMAR, 2.0))
n_(prism([(800, 84), (836, 84), (846, 92.5), (836, 101), (800, 101), (792, 92.5)], -39.5, -34, CIEMNA, 1.2)); 
q0 = set(coll('STATEK').objects); lamp(819, 92.5, 24, 5.4, -39.5); hatch(792, 59.5, 6.2, -40, JASNA); slots(806, 55, 5, -40, 1.5, 8, 3.8)
seam([(826, 51), (820, 69)], -40); seam([(777, 98), (798, 98)], -36); seam([(777, 86), (798, 86)], -36); seam([(800, 124), (785, 163)], -38); slots(781, 141, 3, -38, 1.5, 9, 3.6)
prism([(764.5, 60), (775, 60), (775, 166), (764.5, 166)], -37, -28, STAL, 1.4, name='kolnierz'); prism([(767.5, 66), (772.5, 66), (772.5, 160), (767.5, 160)], -39, -34, JASNA, 0.8, name='kolnierz')
for i in range(4): prism([(860 - i * 13, 97.5 + i * 9.2), (867 - i * 13, 97.5 + i * 9.2), (861 - i * 13, 102.5 + i * 9.2), (854 - i * 13, 102.5 + i * 9.2)], -43.2, -38, CZERN, 0.3, name='pasek')
nos += [o for o in coll('STATEK').objects if o not in q0]
for p in ((780.5, 54.5), (780.5, 65.5), (783, 76), (783, 112), (781, 136), (781, 168), (803, 150), (838, 72), (862, 86), (770, 72), (770, 113), (770, 154)): nos.append(bolt(*p, -41 if p[1] < 70 or p[1] > 118 else -36.5, STAL if p[1] < 70 or p[1] > 118 else JASNA, 1.5))
taper([o for o in nos if not o.name.startswith('nit')], 776, 900, 0.86)
for o in nos:
    if o.name.startswith('nit'):
        t = max(0, min(1, (o.location.x / U - 776) / 124)); y = o.location.y * (1 - 0.86 * t); o.location.z += (o.location.y - y) * math.tan(PHI); o.location.y = y

# ── the arm under the long deck, and the bulkhead of the short one ──
beam(474, 770, [(14, 161), (-28, 169.8), (F, 173.5), (F, 180), (-26, 186), (14, 177.7)], STAL, 1.4)
for a, b in ((548, 620), (626, 700), (706, 766)):
    prism([(a, 173.5), (b, 173.5), (b - 6, 182.5), (a + 6, 182.5)], F - 3, F + 2, JASNA, 1.0); bolts([(a + 9, 177.6), (b - 9, 177.6)], F - 3.3, STAL, 1.2)
prism([(474, 166), (500, 170), (547, 171), (544, 183), (529, 188), (512, 204), (508, 214), (508, 280), (474, 280)], F - 1.2, 18, STAL, 1.4)
prism([(478, 173), (541, 173.5), (533, 180.5), (520, 184), (503, 201), (498, 212), (478, 212)], F - 4, F + 2, JASNA, 1.2); bolts([(484, 180), (484, 205), (528, 178)], F - 4.3, STAL, 1.5)
prism([(478, 216), (490, 216), (490, 270), (478, 270)], F - 4, F + 2, JASNA, 1.2); bolts([(484, 222), (484, 264)], F - 4.3, STAL, 1.4)
for i, (r, mat) in enumerate(((3.6, LUFA), (3.6, GUMA))):       # two feed lines round the corner
    x, y = 497 + i * 8.5, 252 - i * 9; pipe([(x, 196, F - 3)] + arc(x + 12, y - 12, 12, 180, 90, F - 3) + [(608, y, F - 3)], r, mat)
    tube((x, 194, F - 3), (x, 200, F - 3), r + 2.0, CIEMNA, n=20, bev=0.8)
    for yy in range(206, int(y) - 16, 13): tube((x, yy - 2, F - 3), (x, yy + 2, F - 3), r + 1.2, STAL, n=20, bev=0.5)
    for xx in range(int(x) + 22, 600, 21): tube((xx - 2, y, F - 3), (xx + 2, y, F - 3), r + 1.2, STAL, n=20, bev=0.5)

for x in range(116, 470, 15): box(x, 270.5, x + 7, 278, -26, -4, CIEMNA if (x - 116) // 15 % 3 else STAL, 0.8, name='wspornik')
for x in range(510, 566, 15): box(x, 270.5, x + 7, 278, -26, -4, CIEMNA, 0.8, name='wspornik')
for x in range(552, 766, 15): box(x, 163.5, x + 7, 171, -26, -6, CIEMNA if (x - 552) // 15 % 3 else STAL, 0.8, name='wspornik')
# ── the keel: her legs' bays, vents, plates ──
KEEL = [(14, 268.2), (-26, 276.5), (F - 2, 281), (F - 2, 301), (-24, 311), (14, 303)]
for a, b in ((104, 134.5), (211, 390.5), (467, 560)): beam(a, b, KEEL, STAL, 1.6)
for a in (134.5, 390.5):
    beam(a - 1, a + 77.5, [(14, 268.2), (-26, 276.5), (F - 2, 280), (F - 2, 284), (-20, 284), (14, 277)], STAL, 1.2); box(a, 282, a + 76.5, 311, -8, 10, CZERN, 0.5)
    prism(cham(a + 0.5, 289, a + 75.5, 311, 5, 1), F - 4, -12, JASNA, 1.8, name='stopa'); prism([(a + 26, 294), (a + 50, 294), (a + 46, 299.5), (a + 30, 299.5)], F - 5.5, F - 2, CIEMNA, 0.8)
    prism([(a + 10, 303.5), (a + 66, 303.5), (a + 66, 307), (a + 10, 307)], F - 5.5, F - 2, POMAR, 0.6); bolts([(a + 9, 295), (a + 67, 295), (a + 17, 295), (a + 59, 295)], F - 4.3, STAL, 1.5)
for a, b in ((226, 272), (482, 528)): vent(a, 285, b, 305, F - 2, 4)
prism([(284, 283), (376, 283), (384, 290), (384, 300), (376, 306), (284, 306), (278, 300), (278, 290)], F - 5, F, JASNA, 1.6); lamp(330, 294.5, 28, 5.4, F - 5); bolts([(287, 288), (287, 301), (374, 288), (374, 301)], F - 5.4, STAL, 1.5)
prism([(215, 284), (220, 284), (220, 306), (215, 306)], F - 4, F, POMAR, 0.8); prism([(471, 284), (476, 284), (476, 306), (471, 306)], F - 4, F, POMAR, 0.8)

# ── the lower prow ──
dz = []
def d_(o): dz.append(o); return o
d_(prism([(534, 311), (548, 287), (590, 272), (604, 259), (650, 254), (672, 236), (864, 236), (868, 239), (838, 263), (750, 289), (640, 291), (618, 311)], F, 16, STAL, 2.6))
d_(prism([(600, 268), (612, 262.5), (653, 258), (676, 240), (856, 240), (836, 247), (742, 250), (700, 268), (640, 272)], F - 7, F + 3, JASNA, 2.0))
d_(prism([(556, 291), (596, 276), (640, 276), (636, 287), (616, 306), (544, 306)], F - 5, F + 3, JASNA, 1.8)); d_(prism([(645, 276), (702, 272), (744, 254), (790, 252), (752, 272), (738, 285), (643, 287)], F - 4, F + 3, STAL, 1.8))
d_(prism([(868, 241), (800, 250), (757, 273), (742, 288), (756, 287), (839, 262)], F - 9, F + 2, POMAR, 1.8))
n1 = set(coll('STATEK').objects); seam([(700, 240), (690, 262)], F - 7); seam([(772, 240), (766, 249)], F - 7); slots(716, 243.5, 6, F - 7, 1.5, 4.5, 4)
seam([(596, 276), (590, 306)], F - 5); slots(568, 291, 4, F - 5, 1.5, 9, 3.8); seam([(728, 253), (718, 285)], F - 4)
for i in range(5): prism([(846 - i * 15, 246 + i * 5.0), (854 - i * 15, 245 + i * 5.0), (842 - i * 15, 256 + i * 5.2), (834 - i * 15, 258 + i * 5.2)], F - 10.2, F - 6, CZERN, 0.3, name='pasek')
prism([(672, 270), (700, 270), (708, 274), (704, 282), (676, 283), (664, 277)], F - 6.5, F, CIEMNA, 1.0); lamp(687, 276.6, 20, 4.8, F - 6.5); dz += [o for o in coll('STATEK').objects if o not in n1]
taper(dz, 640, 880, 0.82)
bolts([(554, 300), (584, 284), (610, 284), (604, 300), (624, 266), (664, 256), (690, 246)], F - 6.4, STAL, 1.5)
prism(cham(592, 238, 616, 262, 4), F - 6, 4, STAL, 1.6, name='zlacze'); prism(cham(597, 242, 611, 257, 2.5), F - 8, F - 4, JASNA, 1.0); bolts([(600, 245.5), (608, 245.5), (600, 253.5), (608, 253.5)], F - 8.4, STAL, 1.2)

# ── the closed armour ──
D = 'DACH'; R0 = -24
box(126, 57, 776, 167, R0, 0, CIEMNA, 0.5, where=D); box(126, 160, 476, 273, R0, 0, CIEMNA, 0.5, where=D)
def panel(x0, y0, w=150):
    x1 = x0 + w; m = x0 + w / 2
    prism([(x0 + 1.5, y0 + 1), (x1 - 1.5, y0 + 1), (x1 - 1.5, y0 + 12), (x1 - 18, y0 + 12), (x1 - 26, y0 + 5.5), (x0 + 26, y0 + 5.5), (x0 + 18, y0 + 12), (x0 + 1.5, y0 + 12)], R0 - 4, R0 + 2, STAL, 1.0, where=D)
    prism([(x0 + 27, y0 + 8), (x1 - 27, y0 + 8), (x1 - 19, y0 + 15), (x1 - 1.5, y0 + 15), (x1 - 1.5, y0 + 62), (x1 - 16, y0 + 62), (x1 - 28, y0 + 74), (x0 + 28, y0 + 74), (x0 + 16, y0 + 62), (x0 + 1.5, y0 + 62), (x0 + 1.5, y0 + 15), (x0 + 19, y0 + 15)], R0 - 8, R0 + 2, JASNA, 2.0, where=D)
    for s in (-1, 1):                                            # the corner pieces
        c = lambda dx, y: (m + s * dx, y0 + y)
        prism([c(73.5, 65), c(60.5, 65), c(48.5, 77), c(73.5, 77)], R0 - 5, R0 + 2, STAL, 1.2, where=D); bolt_(*c(68, 71.5), R0 - 5.4); bolt_(*c(58, 72.5), R0 - 5.4)
        for dx, y in ((67, 20), (67, 56), (46, 13), (46, 68)): bolt_(*c(dx, y), R0 - 8.4)
    # her window
    prism(cham(m - 37, y0 + 27, m + 37, y0 + 48, 4), R0 - 12, R0 - 4, CIEMNA, 1.2, where=D); prism(cham(m - 31.5, y0 + 31, m + 31.5, y0 + 44, 1.5), R0 - 12.8, R0 - 6, SZYBA, 0.3, where=D, name='okno')
    for x in (m - 10.5, m + 10.5): box(x - 0.9, y0 + 30, x + 0.9, y0 + 45, R0 - 14, R0 - 8, CIEMNA, 0.3, where=D)
    prism([(m - 36, y0 + 25.5), (m + 36, y0 + 25.5), (m + 39, y0 + 29), (m + 39, y0 + 23), (m - 39, y0 + 23), (m - 39, y0 + 29)], R0 - 15, R0 - 6, STAL, 0.8, where=D)   # its brow
    own = {(128, 60): 0, (323, 60): 1, (473, 60): 2, (623, 60): 3, (128, 165): 4, (323, 165): 5}[(x0, y0)]
    if own in (0, 3): prism([(m - 22, y0 + 57), (m + 22, y0 + 57), (m + 18, y0 + 66), (m - 18, y0 + 66)], R0 - 10, R0 - 4, STAL, 1.0, where=D); slots(m - 11, y0 + 59.5, 6, R0 - 10, 1.5, 4, 4.2, where=D)
    if own in (1, 5): hatch(m - 26, y0 + 61, 6.4, R0 - 8, where=D); hatch(m + 26, y0 + 61, 6.4, R0 - 8, where=D); slots(m - 10, y0 + 57, 6, R0 - 8, 1.6, 7, 4, where=D)
    if own in (2, 4): prism([(m - 27, y0 + 56), (m + 27, y0 + 56), (m + 27, y0 + 66), (m - 27, y0 + 66)], R0 - 9.6, R0 - 4, CIEMNA, 0.8, where=D); [prism([(m - 24 + i * 9, y0 + 58), (m - 19 + i * 9, y0 + 58), (m - 22 + i * 9, y0 + 64), (m - 27 + i * 9, y0 + 64)], R0 - 10.6, R0 - 6, POMAR, 0.3, where=D, name='pasek') for i in range(6)]
    seam([(m - 64, y0 + 38), (m - 41, y0 + 38)], R0 - 8, where=D); seam([(m + 41, y0 + 38), (m + 64, y0 + 38)], R0 - 8, where=D)
    if own % 2 == 0: slots(m - 66, y0 + 44, 4, R0 - 8, 1.5, 8, 3.8, where=D)
    else: slots(m + 53, y0 + 26, 4, R0 - 8, 1.5, 8, 3.8, where=D)
    # the belt with its vents
    beam(x0 + 1.5, x1 - 1.5, [(R0 - 3, 79 + y0), (R0 - 10, 83 + y0), (R0 - 10, 97 + y0), (R0 - 2, 103.5 + y0), (R0 + 4, 103.5 + y0), (R0 + 4, 79 + y0)], STAL, 1.0, where=D)
    beam(x0 + 1.5, x1 - 1.5, [(R0 - 4.2, 78.6 + y0), (R0 - 9.4, 81.2 + y0), (R0 - 9.0, 82.6 + y0), (R0 + 2, 80 + y0)], POMAR, 0.3, 1, where=D, name='linia')
    for a in (x0 + 16, x1 - 44): vent(a, y0 + 85, a + 28, y0 + 96, R0 - 10, 3, CIEMNA, where=D)
    prism([(m - 14, y0 + 86.5), (m + 14, y0 + 86.5), (m + 11, y0 + 94.5), (m - 11, y0 + 94.5)], R0 - 12, R0 - 8, JASNA, 0.8, where=D)
def bolt_(x, y, d, r=1.3):
    o = bolt(x, y, d, STAL, r); coll('NITY').objects.unlink(o); coll('NITY_DACH').objects.link(o)
def lift(y0):
    x0, x1 = 278, 323; m = (x0 + x1) / 2
    prism(cham(x0 + 1.5, y0 + 1, x1 - 1.5, y0 + 77, 5), R0 - 6, R0 + 2, STAL, 1.4, where=D); prism(cham(m - 10, y0 + 9, m + 10, y0 + 69, 3), R0 - 10, R0 - 3, CIEMNA, 1.2, where=D); prism([(m - 5, y0 + 14), (m + 5, y0 + 14), (m + 5, y0 + 64), (m - 5, y0 + 64)], R0 - 10.8, R0 - 4, SZYBA, 0.3, where=D, name='okno')
    for y in (26.5, 39, 51.5): box(m - 6, y0 + y - 0.9, m + 6, y0 + y + 0.9, R0 - 12, R0 - 6, CIEMNA, 0.3, where=D)
    beam(x0 + 1.5, x1 - 1.5, [(R0 - 3, 79 + y0), (R0 - 10, 83 + y0), (R0 - 10, 97 + y0), (R0 - 2, 103.5 + y0), (R0 + 4, 103.5 + y0), (R0 + 4, 79 + y0)], JASNA, 1.0, where=D)
    for p in ((x0 + 6, 9), (x1 - 6, 9), (x0 + 6, 70), (x1 - 6, 70)): bolt_(p[0], y0 + p[1], R0 - 6.4)
    for p in ((m - 12, 90), (m, 90), (m + 12, 90)): bolt_(p[0], y0 + p[1], R0 - 10.4, 1.9)
for x in (128, 323, 473, 623): panel(x, 60)
for x in (128, 323): panel(x, 165)
lift(60); lift(165)

def lean(objs, y0, y1, ridge, k0, k1):
    """Every wall is folded along `ridge`: its upper part leans back by k0 (px of depth per px), its lower one by k1; the picture keeps its places."""
    f = lambda y: (ridge - y) * k0 if y < ridge else (y - ridge) * k1
    S, C = math.sin(PHI), math.cos(PHI)
    for o in objs:
        M = o.matrix_world.copy(); I = M.inverted()
        if o.name.startswith('nit'):
            p = o.location; y = H - p.y / U * S - p.z / U * C
            if y0 <= y <= y1: dd = f(y) * U; p.y += dd; p.z -= dd * math.tan(PHI)
            continue
        if o.type != 'MESH': continue
        bm = bmesh.new(); bm.from_mesh(o.data); pz = kit.SH.P(0, ridge, R0); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=I @ Vector((0, pz.y, pz.z)), plane_no=I.to_3x3() @ Vector((0, 0, 1)))
        for v in bm.verts:
            p = M @ v.co; y = H - p.y / U * S - p.z / U * C
            if y0 - 3 <= y <= y1 + 3: dd = f(max(y0, min(y1, y))) * U; p.y += dd; p.z -= dd * math.tan(PHI); v.co = I @ p
        bm.to_mesh(o.data); bm.free()
bpy.context.view_layer.update()
DO = list(coll(D).objects) + list(coll('NITY_DACH').objects); S_, C_ = math.sin(PHI), math.cos(PHI)
def mid_y(o):
    if o.name.startswith('nit'): p = o.location
    else: vs = [o.matrix_world @ v.co for v in o.data.vertices]; p = sum(vs, Vector()) / len(vs)
    return H - p.y / U * S_ - p.z / U * C_
UP = [o for o in DO if mid_y(o) < 164.5]; LO = [o for o in DO if mid_y(o) >= 164.5]
lean(UP, 58, 164, 60 + 46, 0.20, 0.10); lean(LO, 164, 272, 165 + 46, 0.16, 0.14)

light(); camera(W, H)
def show(roof):
    bpy.context.view_layer.layer_collection.children['DACH'].exclude = not roof
    for q in ('NITY_DACH',): bpy.context.view_layer.layer_collection.children[q].exclude = not roof
    if 'TYL' in bpy.context.view_layer.layer_collection.children: bpy.context.view_layer.layer_collection.children['TYL'].exclude = not roof
def ready(path):
    r = bpy.context.scene.render; r.use_border = False; r.filepath = '//bastet.png'
    for s in bpy.data.screens:
        for a in s.areas:
            for sp in a.spaces:
                if sp.type != 'VIEW_3D': continue
                sp.shading.type = 'MATERIAL'; sp.shading.use_scene_lights = True; sp.shading.use_scene_world = True; sp.overlay.show_floor = False; sp.overlay.show_axis_x = False; sp.overlay.show_axis_y = False; sp.overlay.show_cursor = False; sp.overlay.show_extras = False
                sp.region_3d.view_perspective = 'CAMERA'; sp.region_3d.view_location = kit.SH.P(W / 2, H / 2, 0); sp.region_3d.view_distance = 9; sp.clip_end = 200
    bpy.ops.wm.save_as_mainfile(filepath=path, compress=True)
if __name__ == '__main__':
    import time
    if len(sys.argv) > 5: kit.window(*[float(v) for v in sys.argv[5].split(',')], W, H)
    which = sys.argv[4] if len(sys.argv) > 4 else 'both'
    if which == 'file': show(True); picture(W, H, OUT + '_roof.png', K, N); which = ''
    if which in ('both', 'cut'): show(False); t = time.time(); picture(W, H, OUT + '_cut.png', K, N); bpy.ops.render.render(write_still=True); print('cut', round(time.time() - t, 1))
    if which in ('both', 'roof'): show(True); t = time.time(); picture(W, H, OUT + '_roof.png', K, N); bpy.ops.render.render(write_still=True); print('roof', round(time.time() - t, 1))
    show(True); ready(OUT + '.blend'); print(len(bpy.data.objects), 'objects', sum(len(m.polygons) for m in bpy.data.meshes), 'faces')
