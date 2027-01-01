"""PTAH IN 3D (update407): Terra's digger turned war machine in view B, after her side view (art/hull_enemy_mech_enemy*.png) — two decks on two tracks, the upper one a bay
shorter, a bucket wheel on its arm before her, the hopper and its pipe on the ledge, two coolers behind.
python3 tools/blender/iso_ptah.py <out.png> <open|shut> [k 2] [samples 32]"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
from iso_house import *
begin('terra', 37)
LO = MDY; BAYS = [(278, UPY), (473, UPY), (128, LO), (278, LO), (473, LO)]
FIT = dict(zip(BAYS, ('weapons', 'piloting', 'oxygen', 'reactor', 'engines')))
insides({UPY: [278, 473], LO: [128, 278, 473]}, [(623, UPY), (623, LO)], 428, (UPY, LO), FIT)
roof(258, 642); arm_roof(106, 282, LO); keel(106, 642, 270, 30); far(258, 60, 642, 172); far(108, 165, 642, 296); hollow(623, 42, 298, [UPY, LO])
tr_edges(((288, 418), (438, 464), (482, 614)), 60, lamp=(0,)); tr_edges(((138, 268),), LO, h=11); tr_edges(((138, 268), (288, 418), (438, 464), (482, 614)), 270, False, lamp=(1,), h=13)
for x in (278, 428, 473, 623): tr_clamp(x, 60)
box(251, 31, 274, 162, F - 3, B + 3, N.STAL, 2.4); nit([(262, y) for y in (60, 90, 120, 148)], F - 3.6, 2.0); box(247, 46, 253, 104, F + 14, B - 14, N.JASNA, 1.6); [box(244, 52 + i * 8, 249, 56 + i * 8, F + 20, B - 20, N.CIEMNA, .6) for i in range(6)]; [ribbed_v(243, 48, 132, d, 4) for d in (F + 7, B - 7)]; box(104, 158, 122, 300, F - 3, B + 3, N.STAL, 2.4); nit([(113, y) for y in (180, 215, 250, 285)], F - 3.6, 2.0)
pr([(98, 168), (112, 160), (120, 170), (120, 236), (108, 250), (98, 240)], 4, 10, N.POMAR, 2.0); pr([(103, 182), (114, 176), (114, 230), (103, 236)], 9, 12, N.CIEMNA, 1)
# ── the tracks ──
def link(x, y, a, d0, d1):
    c = kit.SH.P(x, y, (d0 + d1) / 2); M_ = Matrix.Translation(c) @ Matrix.Rotation(a, 4, 'Y')
    for w, h, z, m, bev in ((10.6, 4.4, 0, N.CIEMNA, .8), (3.4, 7.6, 2.4, N.STAL, .7)):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); me = bpy.data.meshes.new('ogniwo'); bm.to_mesh(me); bm.free(); o = kit._obj('ogniwo', me, m, 'STATEK', bev, 1); o.matrix_world = M_ @ Matrix.Translation((0, 0, z * U)) @ Matrix.Diagonal((w * U, (d1 - d0 - (0 if z else 3)) * U, h * U, 1))
def track(d0, d1):
    xa, xb, cy, R = 140, 624, 336, 27; run = xb - xa; T_ = 2 * run + 2 * math.pi * R; n = round(T_ / 11.7)
    for i in range(n):
        t = i * T_ / n
        if t < run: link(xa + t, cy - R, 0, d0, d1)
        elif t < run + math.pi * R: q = (t - run) / R; link(xb + math.sin(q) * R, cy - math.cos(q) * R, q, d0, d1)
        elif t < 2 * run + math.pi * R: link(xb - (t - run - math.pi * R), cy + R, math.pi, d0, d1)
        else: q = (t - 2 * run - math.pi * R) / R; link(xa - math.sin(q) * R, cy + math.cos(q) * R, math.pi + q, d0, d1)
    m = (d0 + d1) / 2; box(xa, cy - 14, xb, cy + 14, m - 6, d1 - 4, N.CIEMNA, 2)
    for i in range(8):
        x = xa + i * run / 7; r = 21 if 0 < i < 7 else 23; tube((x, cy + (2 if 0 < i < 7 else 0), m - 4), (x, cy + (2 if 0 < i < 7 else 0), d0 + 5), r - 2, N.LUFA, n=44, bev=1.6); tube((x, cy + 1, d0 + 7), (x, cy + 1, d0 + 3), r - 7, N.STAL, n=36, bev=1.2); tube((x, cy + 1, d0 + 4), (x, cy + 1, d0 - 1), 6.4, N.JASNA, n=24, bev=1.2)
        [bolt(x + math.cos(a) * 10.6, cy + 1 + math.sin(a) * 10.6, d0 + 2.8, N.JASNA, 1.4) for a in [k * math.pi / 3 for k in range(6)]]
    [tube((x, cy - R + 8, d0 + 8), (x, cy - R + 8, m + 4), 6, N.STAL, n=24, bev=1) for x in range(178, 612, 72)]
track(F - 32, F + 8); track(B - 8, B + 30); box(124, 292, 638, 340, F + 10, B - 10, N.CIEMNA, 3)
for x in range(170, 610, 106): prism([(x - 20, 294), (x + 14, 294), (x + 26, 326), (x + 14, 334), (x + 2, 330), (x - 6, 308), (x - 20, 304)], F - 12, F - 4, N.JASNA, 1.8); tube((x + 14, 326, F - 16), (x + 14, 326, F - 2), 5.6, N.STAL, n=24, bev=1); tube((x - 9, 299, F - 15), (x - 9, 299, F - 3), 4.4, N.POMAR, n=20, bev=.8)
for s, (a, b) in enumerate(((F - 36, F + 2), (B - 2, B + 34))):
    prism([(96, 300), (112, 292), (652, 292), (668, 300), (668, 306), (652, 299), (112, 299), (96, 306)], a, b, N.STAL, 1.6)
    if not s: [prism([(q, 291), (q + 84, 291), (q + 90, 297), (q + 84, 302), (q, 302), (q - 6, 297)], a - 4, a + 1, N.POMAR, 1) for q in (130, 262, 394, 526)]
# ── the bucket wheel and what holds it ──
WX, WY = -12, 300; K_ = dict(where='KOLO')                             # the wheel is a layer of its own: it turns (iso_layers.py, `wheel`); every part of it comes round in a tooth's step
tube((WX, WY, -30), (WX, WY, 16), 47, N.STAL, n=72, bev=2, **K_); tube((WX, WY, -33), (WX, WY, 19), 40, N.JASNA, n=72, bev=2, **K_); tube((WX, WY, -35), (WX, WY, 21), 33, N.STAL, n=72, bev=1, **K_); tube((WX, WY, -44), (WX, WY, 30), 11, N.LUFA, n=36, bev=2, **K_); tube((WX, WY, -47), (WX, WY, -40), 7, N.POMAR, n=36, bev=1.4, **K_)
for k in range(18):
    a = k * 2 * math.pi / 18; p = lambda r, q: (WX + math.cos(a + q) * r, WY + math.sin(a + q) * r); prism([p(45, -.13), p(55, -.11), p(66, .13), p(59, .13), p(53, .07), p(45, .13)], -32, 18, N.LUFA, 1.2, **K_); prism([p(54, -.10), p(56, -.10), p(66.4, .13), p(63, .13)], -33, 19, N.JASNA, .6, **K_)
    tube((*p(36.5, 0), -35.4), (*p(36.5, 0), -31), 2.0, N.CIEMNA, n=12, bev=.3, **K_); prism([p(14, -.10), p(29, -.07), p(29, .07), p(14, .10)], -36.4, -33, N.CIEMNA, .5, **K_)
for d0, d1 in ((-46, -38), (24, 32)):
    prism([(128, 206), (128, 244), (96, 256), (10, 312), (-14, 316), (-26, 304), (-20, 290), (0, 284), (84, 222), (108, 204)], d0, d1, N.STAL, 2.2); prism([(118, 214), (118, 238), (92, 248), (12, 300), (4, 296), (88, 230), (106, 214)], d0 - 3, d0 + 1, N.JASNA, 1.4)
tube((112, 224, -50), (112, 224, 36), 9, N.LUFA, n=32, bev=1.6); tube((112, 224, -53), (112, 224, -48), 5, N.POMAR, n=24, bev=1); box(40, 246, 66, 262, -42, 28, N.CIEMNA, 2)
for d in (-50, 36): tube((98, 184, d), (54, 232, d), 6, N.LUFA, n=26, bev=1.2); tube((56, 230, d), (30, 262, d), 3.4, N.JASNA, n=20, bev=.6); tube((98, 184, d - 5), (98, 184, d + 5), 7, N.STAL, n=24, bev=1); tube((30, 262, d - 5), (30, 262, d + 5), 5.4, N.STAL, n=24, bev=1)
G_ = [(WX + math.cos(math.radians(a)) * 74, WY + math.sin(math.radians(a)) * 74, a) for a in range(188, 318, 13)]
for (x0, y0, a0), (x1, y1, a1) in zip(G_, G_[1:]):
    k0, k1 = [((x - WX) * .90 + WX, (y - WY) * .90 + WY) for x, y in ((x0, y0), (x1, y1))]; prism([(x0, y0), (x1, y1), k1, k0], -38, 24, N.STAL, .8); e0, e1 = [((x - WX) * 1.04 + WX, (y - WY) * 1.04 + WY) for x, y in ((x0, y0), (x1, y1))]; prism([e0, e1, (x1, y1), (x0, y0)], -41, -28, N.POMAR, .6); prism([e0, e1, (x1, y1), (x0, y0)], 14, 27, N.POMAR, .6)
# ── the hopper on the ledge and the pipe that feeds it ──
prism([(70, 150), (70, 122), (88, 108), (226, 108), (244, 120), (244, 150)], F + 10, B - 10, N.STAL, 2.6); prism([(62, 146), (62, 136), (252, 136), (252, 146)], F + 6, B - 6, N.JASNA, 1.6); prism([(98, 104), (216, 104), (222, 110), (92, 110)], F + 18, B - 18, N.CIEMNA, 1.2); [box(104 + i * 14, 101.6, 110 + i * 14, 106, F + 20, B - 20, N.STAL, .8) for i in range(8)]; box(150, 98, 168, 106, F + 14, B - 14, N.JASNA, 1.4); [prism(cham(84 + i * 52, 118, 122 + i * 52, 132, 3), F + 5, F + 10, N.JASNA if i % 2 else N.CIEMNA, 1) for i in range(3)]; slit(155, 125, 20, 4, F + 6)
elbow([(76, 130, -4), (56, 134, -4), (42, 148, -4), (38, 172, -4), (36, 214, -4)], 15, N.LUFA); [ring((x, y, -4), 17, 2.4, N.STAL, axis=ax, n=40, m=8) for x, y, ax in ((66, 131.6, 'X'), (38, 168, 'Z'), (37, 188, 'Z'), (36, 208, 'Z'))]
# ── behind: the coolers, and a landing by each hatch ──
for y in (UPY, LO):
    box(640, y + 6, 660, y + 84, 6, B, N.CIEMNA, 2); tube((698, y + 8, 28), (698, y + 82, 28), 30, N.LUFA, n=48, bev=2); [tube((698, y + 14 + i * 9, 28), (698, y + 18 + i * 9, 28), 33, N.STAL, n=48, bev=.8) for i in range(8)]; box(660, y + 20, 672, y + 70, 0, 56, N.POMAR, 2.4); [box(724, y + q, 734, y + q + 12, 8, 48, N.JASNA, 1.4) for q in (10, 66)]; tube((698, y + 4, 28), (698, y + 9, 28), 22, N.JASNA, n=40, bev=1.4)
    box(640, y + 87, 708, y + 93, F + 6, 6, N.STAL, 1.4); [box(646 + i * 10, y + 84.8, 651 + i * 10, y + 88, F + 10, 2, N.JASNA, .4) for i in range(6)]; [tube((704, y + 87, d), (704, y + 60, d), 1.5, N.POMAR, n=12, bev=0) for d in (F + 10, -4)]; [tube((704, y + q, F + 10), (704, y + q, -4), 1.5, N.POMAR, n=12, bev=0) for q in (60, 73)]; prism([(640, y + 92), (704, y + 92), (696, y + 98), (640, y + 110)], F + 8, F + 13, N.STAL, 1); slit(652, y + 6, 12, 4, F + 16)
elbow([(698, 56, 28), (698, 46, 28), (690, 38, 28), (660, 36, 28), (640, 36, 28)], 6, N.LUFA)
# ── her back ──
tr_bridge(548); tr_socket(353); tr_gun(353); GUN = (353, -4); tr_back(268, 300); tr_back(408, 486); tr_back(614, 638)
for d in (F + 22, B - 20): ribbed(262, 304, 34, d, 3.4, 14); ribbed(404, 482, 34, d, 3.4, 14)
for i, (x, y) in enumerate(BAYS): tr_panel(x, y, kind=i)
[tr_panel(428, y, 45) for y in (UPY, LO)]
AT = [(278, UPY), (473, UPY), (278, LO), (473, LO)]; BOW = 623; LIFT = 428; DECKY = (UPY, LO); FRAME = (1110, 720); GROUND = -.58; WHEEL = (WX, WY, 18)      # for iso_layers.py: she stands on it; what turns, and how many teeth it has
if __name__ == '__main__': alone(sys.argv)
