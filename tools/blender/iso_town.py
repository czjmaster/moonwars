"""THE HOME BASE IN 3D (update406, a picture for jj 30.12: „przebudować bazę … izometryczne budynki"): the nine places of the town (js/townview.js BUILDINGS) on the Moon,
from the same corner as the 3D fight and the hangar. Dark steel, amber windows, orange edges — Terra's.
python3 tools/blender/iso_town.py <out.png> [k 1] [samples 32]: 1920 x 1080."""
import sys, os, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True; ARGS = sys.argv[:]; os.environ['CREW'] = '0'
MODEL = os.path.join(HERE, 'iso_scout.py'); src = open(MODEL, encoding='utf-8').read(); __file__ = MODEL; exec(compile(src[:src.rindex("if __name__ == '__main__':")], MODEL, 'exec'))
random.seed(4); W_ = 'MIASTO'; G = 314                               # the ground, z = 0
def m_(n, c, w, **k): return metal(n, c, worn=w, **{**dict(rough=.6, metallic=.28, wear=.85, dirt=.75, grain=.30, scale=3.5), **k})
MUR = m_('Mur', (.100, .100, .108), (.38, .37, .37)); MUR2 = m_('Mur jasny', (.165, .162, .165), (.50, .48, .46)); CIEM = m_('Mur ciemny', (.035, .036, .043), (.18, .18, .20)); BRUK = [m_('Bruk %d' % i, c, (.36, .35, .34)) for i, c in enumerate(((.120, .119, .122), (.098, .098, .103), (.142, .140, .140)))]; ZOL = m_('Zolta farba', (.62, .33, .03), (.2, .18, .15), metallic=0); SKALA = m_('Skala', (.070, .070, .080), (.20, .20, .22), metallic=0, wear=.5)
OKNO = glow('Okno miasta', (1, .46, .07), 1.25, 12, (.75, .20, .02)); BURSZ = glow('Bursztyn', (1, .52, .10), 1.4, 26); FIOL = glow('Fiolet bramy', (.55, .22, 1), 1.3, 20); BLEK = glow('Blekit', (.15, .65, 1), 1.2, 12); CZ = glow('Czerwone swiatlo', (1, .10, .05), 1.4, 18)
KONT = [m_('Kontener ' + n, c, (.5, .5, .5)) for n, c in (('terra', (.50, .16, .02)), ('phoenix', (.40, .03, .03)), ('aquarius', (.03, .28, .30)), ('pegasus', (.30, .34, .40)))]
CA, SA, SE = math.cos(math.radians(32)), math.sin(math.radians(32)), math.sin(math.radians(24))
def spot(a, b): u = b / SE; return (a * CA + u * SA) * 100, (-a * SA + u * CA) * 100      # where on the ground (px) a place of the picture lies: right, up, in metres of it
def bx_(x0, x1, y0, y1, d0, d1, m, bev=3): return box(x0, y0, x1, y1, d0, d1, m, bev, where=W_)
def cy_(a, b, r, m, **k): return tube(a, b, r, m, where=W_, **k)
def pr_(L, d0, d1, m, bev=3): return prism(L, d0, d1, m, bev, where=W_)
class At:
    """A building's own corner: everything in it is measured from there, heights up from the ground."""
    def __init__(s, a, b, dx=0, dd=0): s.x, s.d = spot(a, b); s.x += dx; s.d += dd
    def box(s, x0, x1, h0, h1, d0, d1, m, bev=3): return bx_(s.x + x0, s.x + x1, G - h1, G - h0, s.d + d0, s.d + d1, m, bev)
    def hall(s, x0, x1, h0, h1, d0, d1, m, c=22, bev=4): return pr_([(s.x + x0, G - h0), (s.x + x0, G - h1 + c), (s.x + x0 + c, G - h1), (s.x + x1 - c, G - h1), (s.x + x1, G - h1 + c), (s.x + x1, G - h0)], s.d + d0, s.d + d1, m, bev)
    def tube(s, a, b, r, m, **k): return cy_((s.x + a[0], G - a[1], s.d + a[2]), (s.x + b[0], G - b[1], s.d + b[2]), r, m, **k)
    def posts(s, x0, x1, h, d0, d1, w=16, m=None):
        for x in (x0, x1):
            for d in (d0, d1): s.box(x - w, x + w, 0, h, d - w, d + w, m or MUR2, 5); s.box(x - w - 6, x + w + 6, 0, 22, d - w - 6, d + w + 6, CIEM, 4); s.box(x - w - 3, x + w + 3, h - 14, h - 5, d - w - 3, d + w + 3, POMAR, 2)
    def win(s, x0, x1, h, n, d, w=22, t=16, m=None):
        """A row of lit panes on the near face."""
        for i in range(n): c = x0 + (i + .5) * (x1 - x0) / n; s.box(c - w / 2 - 4, c + w / 2 + 4, h - 4, h + t + 4, d - 5, d + 2, CIEM, 1.5); s.box(c - w / 2, c + w / 2, h, h + t, d - 7, d, m or OKNO, .6)
    def side(s, d0, d1, h, n, x, w=22, t=16, m=None):
        for i in range(n): c = d0 + (i + .5) * (d1 - d0) / n; s.box(x - 5, x + 2, h - 4, h + t + 4, c - w / 2 - 4, c + w / 2 + 4, CIEM, 1.5); s.box(x - 7, x, h, h + t, c - w / 2, c + w / 2, m or OKNO, .6)
    def clutter(s, x0, x1, d0, d1, h, n):
        for _ in range(n):
            w, l, t = random.uniform(16, 46), random.uniform(16, 46), random.uniform(6, 22); x, d = random.uniform(x0, max(x0, x1 - w)), random.uniform(d0, max(d0, d1 - l)); s.box(x, x + w, h, h + t, d, d + l, random.choice((MUR2, CIEM, STAL, POMAR)), 2)
    def pad(s, x0, x1, d0, d1):
        for i in range(int(x0 // 60), int(math.ceil(x1 / 60))):
            for j in range(int(d0 // 60), int(math.ceil(d1 / 60))): s.box(i * 60 + 1, i * 60 + 59, -30, random.choice((5, 5, 6)), j * 60 + 1, j * 60 + 59, random.choice(BRUK), 1.5)
def road(a, b, w=70):
    """A paved way between two spots of the ground, along her length or her depth."""
    (x0, d0), (x1, d1) = a, b
    if abs(x1 - x0) > abs(d1 - d0):
        n = max(1, int(abs(x1 - x0) / 60)); s = (x1 - x0) / n; [bx_(min(x0 + i * s, x0 + (i + 1) * s) + 1, max(x0 + i * s, x0 + (i + 1) * s) - 1, G - 4, G + 30, d0 - w / 2, d0 + w / 2, random.choice(BRUK), 1.5) for i in range(n)]; [bx_(x0 + (i + .5) * s - 6, x0 + (i + .5) * s + 6, G - 9, G - 3, d0 + q * (w / 2 - 6) - 3, d0 + q * (w / 2 - 6) + 3, BURSZ, .5) for i in range(0, n, 2) for q in (-1, 1)]
    else:
        n = max(1, int(abs(d1 - d0) / 60)); s = (d1 - d0) / n; [bx_(x0 - w / 2, x0 + w / 2, G - 4, G + 30, min(d0 + i * s, d0 + (i + 1) * s) + 1, max(d0 + i * s, d0 + (i + 1) * s) - 1, random.choice(BRUK), 1.5) for i in range(n)]; [bx_(x0 + q * (w / 2 - 6) - 3, x0 + q * (w / 2 - 6) + 3, G - 9, G - 3, d0 + (i + .5) * s - 6, d0 + (i + .5) * s + 6, BURSZ, .5) for i in range(0, n, 2) for q in (-1, 1)]
# ══ 1 HANGAR: a hall with its roof half drawn aside, the ship on her clamps under the lamps ══
A = At(1.0, -3.35); A.pad(-480, 540, -330, 330)
A.box(-420, 480, 0, 290, 215, 240, MUR, 4); A.box(456, 480, 0, 290, -215, 240, MUR, 4); A.win(-400, 470, 210, 12, 215, 44, 12, BURSZ); [A.box(-410 + i * 74, -350 + i * 74, 40, 185, 205, 216, (CIEM, MUR2, MUR)[i % 3], 4) for i in range(12)]
A.posts(-420, 470, 312, -215, 228, 24); [A.box(x - 11, x + 11, 0, 300, 196, 240, MUR2, 4) for x in (-200, 25, 250)]
A.box(-440, 490, 286, 312, 60, 244, MUR2, 5); A.box(-430, 480, 311, 318, 72, 232, MUR, 2); [pr_([(A.x + x, G - 317), (A.x + x + 26, G - 317), (A.x + x + 52, G - 317), (A.x + x + 26, G - 317.5)], A.d + 100, A.d + 200, ZOL, .1) for x in ()]; A.clutter(-400, 440, 80, 190, 317, 14); A.box(-440, 490, 290, 304, 52, 62, ZOL, 1.5); [A.box(-430 + i * 46, -408 + i * 46, 289, 305, 50, 60, CIEM, .5) for i in range(20)]
for d in (-215, -80): A.box(-430, 480, 296, 312, d - 9, d + 9, MUR2, 3)
[A.box(-380 + i * 160, -300 + i * 160, 280, 287, 90, 104, BURSZ, 1) for i in range(6)]; [A.box(x, x + 24, 6, 8, d - 6, d + 6, ZOL, .2) for x in range(-400, 450, 48) for d in (-170, 170)]
for c in ('STATEK', 'NITY', 'DZIALO', 'DACH', 'NITY_DACH', 'KADLUB_DRUGA_STRONA', 'NITY_DRUGA_STRONA', 'PANCERZ_DRUGA_STRONA'):      # Bastet, seven tenths of her size
    e = bpy.data.objects.new('Bastet ' + c, None); e.instance_type = 'COLLECTION'; e.instance_collection = coll(c); e.scale = (.74,) * 3; e.location = ((A.x - 310) * U, (A.d - 10) * U, .30); bpy.context.scene.collection.objects.link(e)
[A.box(x - 22, x + 22, 0, 34, -50 + 80 * q, -20 + 80 * q, STAL, 3) for x in (-190, 0, 150) for q in (0, 1)]
# ══ 5 SUPPLY: a warehouse, its crane, the four houses' containers ══
B = At(-9.6, -3.7); B.pad(-300, 330, -330, 250); B.hall(-250, 250, 0, 190, 0, 220, MUR, 40, 6); B.posts(-250, 250, 168, 0, 220, 20); B.box(-150, 60, 0, 130, -12, 6, CIEM, 4); [B.box(-144, 54, 8 + i * 20, 24 + i * 20, -16, -6, MUR2, 2) for i in range(6)]; B.box(-160, 70, 132, 144, -22, 4, POMAR, 2); B.win(90, 230, 90, 3, 0, 30, 18); B.side(20, 200, 90, 4, -250); B.clutter(-190, 190, 30, 190, 190, 9)
def cont(x, d, h, m, l=96): B.box(x, x + l, h, h + 42, d, d + 44, m, 3); [B.box(x + 8 + i * 12, x + 13 + i * 12, h + 4, h + 38, d - 2, d + 46, m, 1) for i in range(int(l / 12) - 1)]; B.box(x + l * .4, x + l * .6, h + 14, h + 28, d - 4, d, CIEM, 1)
for x, d, h, m in ((-230, -120, 5, 0), (-120, -120, 5, 1), (-10, -120, 5, 2), (-180, -118, 47, 3), (110, -110, 5, 0), (-230, -200, 5, 2), (-120, -200, 5, 0), (120, -190, 5, 1), (130, -188, 47, 2)): cont(x, d, h, KONT[m])
for x in (-262, 262): [B.box(x - 8, x + 8, 0, 200, d - 8, d + 8, POMAR, 2) for d in (-240, -60)]; B.box(x - 10, x + 10, 194, 212, -260, -40, POMAR, 3)
B.box(-270, 270, 208, 232, -165, -135, ZOL, 3); [B.box(-262 + i * 36, -244 + i * 36, 210, 230, -168, -164, CIEM, .5) for i in range(15)]; B.box(-30, 30, 196, 240, -178, -122, STAL, 3); B.tube((0, 200, -150), (0, 100, -150), 2, GUMA, n=8, bev=0); B.box(-50, 50, 92, 100, -170, -130, ZOL, 2)
# ══ 3 BARRACKS: three tiers of bunks ══
C = At(-10.2, 2.5); C.pad(-300, 300, -90, 260); [C.hall(-260 + 50 * i, 260 - 50 * i, 92 * i, 92 * (i + 1) + 6, 34 * i, 240 - 14 * i, (MUR, MUR2, MUR)[i], 14, 5) for i in range(3)]; [C.win(-240 + 50 * i, 240 - 50 * i, 36 + 92 * i, 8 - 2 * i, 34 * i, 30, 24) for i in range(3)]; [C.side(20 + 34 * i, 220, 36 + 92 * i, 3, -260 + 50 * i, 30, 24) for i in range(3)]; C.posts(-260, 260, 106, 0, 240, 16); C.box(-34, 34, 0, 74, -26, 6, CIEM, 4); C.box(-24, 24, 4, 62, -30, -20, OKNO, 1); C.box(-44, 44, 74, 84, -36, 4, POMAR, 2); C.clutter(-140, 140, 90, 210, 282, 9); [C.tube((x, 282, 160), (x, 282 + h, 160), 2.4, STAL, n=10, bev=0) for x, h in ((-90, 90), (-70, 60), (100, 70))]; C.tube((-90, 372, 160), (-90, 378, 160), 5, CZ, n=14)
# ══ 6 DISPATCH: the tower with the dish ══
D_ = At(-4.1, 3.3); D_.pad(-150, 160, -120, 150); D_.hall(-120, 130, 0, 84, -70, 110, MUR, 16, 5); D_.win(-110, 120, 34, 5, -70, 26, 20); D_.side(-50, 100, 34, 3, -120, 26, 20); prism([(D_.x - 62, G - 80), (D_.x - 40, G - 330), (D_.x + 40, G - 330), (D_.x + 62, G - 80)], D_.d - 40, D_.d + 60, MUR2, 6, where=W_); [D_.win(-30, 30, 110 + 56 * i, 1, -42, 20, 34) for i in range(4)]; D_.box(-66, 66, 326, 344, -66, 84, CIEM, 5); D_.box(-56, 56, 344, 384, -54, 72, MUR, 6); D_.win(-54, 54, 352, 4, -54, 20, 22); D_.side(-50, 68, 352, 4, -56, 20, 22); D_.box(-64, 64, 384, 394, -62, 80, POMAR, 3)
p = kit.SH.P(D_.x + 10, G - 452, D_.d + 10); bpy.ops.mesh.primitive_uv_sphere_add(radius=.78, segments=64, ring_count=32, location=(0, 0, 0)); o = bpy.context.object; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > -.36], context='VERTS'); bm.to_mesh(o.data); bm.free(); o.modifiers.new('G', 'SOLIDIFY').thickness = .04; o.data.materials.append(m_('Talerz', (.50, .49, .46), (.6, .6, .6))); [setattr(q, 'use_smooth', True) for q in o.data.polygons]; o.rotation_euler = (math.radians(38), math.radians(-34), 0); o.location = p; [q.objects.unlink(o) for q in list(o.users_collection)]; coll(W_).objects.link(o); D_.tube((10, 394, 10), (10, 446, 10), 9, STAL); D_.tube((10, 440, 10), (-32, 500, -40), 2, STAL, n=10, bev=0); D_.tube((-32, 500, -40), (-36, 505, -44), 6, CZ, n=14); [D_.tube((x, 394, 60), (x, 394 + h, 60), 2, STAL, n=10, bev=0) for x, h in ((-40, 110), (44, 80))]
# ══ 2 ARMOURY: a bunker with a blast door and a turret on its back ══
E_ = At(0.9, 1.3); E_.pad(-190, 200, -130, 190); pr_([(E_.x - 170, G), (E_.x - 150, G - 90), (E_.x - 96, G - 158), (E_.x + 96, G - 158), (E_.x + 150, G - 90), (E_.x + 170, G)], E_.d - 60, E_.d + 160, MUR, 8); [pr_([(E_.x + s * 178, G), (E_.x + s * 160, G - 98), (E_.x + s * 128, G - 98), (E_.x + s * 136, G)][::s], E_.d - 76, E_.d - 40, MUR2, 5) for s in (-1, 1)]; E_.box(-92, 92, 0, 122, -72, -54, CIEM, 6); [pr_([(E_.x + s * 4, G - 6), (E_.x + s * 4, G - 112), (E_.x + s * 70, G - 112), (E_.x + s * 84, G - 96), (E_.x + s * 84, G - 6)][::s], E_.d - 80, E_.d - 68, MUR2, 3) for s in (-1, 1)]; [E_.box(-80 + i * 20, -70 + i * 20, 4, 14, -84, -78, ZOL, .4) for i in range(9)]; E_.box(-60, 60, 126, 136, -70, -58, CZ, 1); [E_.box(s * 104 - 7, s * 104 + 7, 40, 100, -68, -56, BURSZ, 1) for s in (-1, 1)]
E_.tube((0, 158, 50), (0, 176, 50), 58, MUR2, n=48); E_.tube((0, 176, 50), (0, 190, 50), 44, CIEM, n=48); E_.box(-46, 40, 188, 232, 16, 86, STAL, 10); [E_.tube((-40, 214, q), (-140, 222, q), 8, LUFA) for q in (38, 64)]; [E_.tube((-128, 221, q), (-146, 222.5, q), 11, CIEM) for q in (38, 64)]; E_.box(-20, 20, 206, 218, 12, 18, CZ, 1)
# ══ 4 MESS: the café under its dome ══
M_ = At(8.0, 0.75); M_.pad(-190, 200, -180, 190); M_.tube((0, 0, 0), (0, 34, 0), 176, MUR2, n=72, bev=6); M_.tube((0, 34, 0), (0, 96, 0), 158, OKNO, n=72, bev=0)
for k in range(24): a = 2 * math.pi * k / 24; M_.tube((math.cos(a) * 160, 30, math.sin(a) * 160), (math.cos(a) * 160, 100, math.sin(a) * 160), 5, CIEM, n=10, bev=0)
M_.tube((0, 96, 0), (0, 112, 0), 184, MUR, n=72, bev=5); [M_.tube((0, 112 + i * 15, 0), (0, 128 + i * 15, 0), r, m, n=72, bev=4) for i, (r, m) in enumerate(((160, MUR2), (128, MUR), (88, MUR2), (46, POMAR)))]; M_.tube((0, 172, 0), (0, 190, 0), 20, BURSZ, n=32); M_.box(-40, 40, 0, 80, -206, -140, MUR2, 6); M_.box(-26, 26, 6, 62, -212, -200, OKNO, 1); M_.box(-50, 50, 80, 92, -214, -150, POMAR, 3)
for x, d in ((-250, -90), (-230, -190), (230, -170)): M_.tube((x, 0, d), (x, 26, d), 5, STAL); M_.tube((x, 26, d), (x, 31, d), 26, MUR2, n=32); [M_.tube((x + math.cos(q) * 40, 0, d + math.sin(q) * 40), (x + math.cos(q) * 40, 14, d + math.sin(q) * 40), 9, POMAR, n=20) for q in (0, 1.6, 3.1, 4.7)]
# ══ 7 WANTED: the marshal's post, his lit board ══
N_ = At(10.6, -2.5); N_.pad(-170, 170, -110, 130); N_.hall(-120, 110, 0, 112, -30, 110, MUR, 20, 5); N_.posts(-120, 110, 100, -30, 110, 13); N_.box(-20, 30, 0, 74, -42, -24, CIEM, 3); N_.box(-13, 23, 4, 64, -46, -36, OKNO, 1); N_.win(40, 105, 48, 2, -30, 20, 20); N_.side(-10, 100, 48, 3, -120, 24, 20); [N_.box(x - 6, x + 6, 108, 150, 14, 26, STAL, 2) for x in (-84, 74)]; N_.box(-118, 108, 146, 262, 10, 30, CIEM, 5); N_.box(-108, 98, 154, 254, 4, 12, m_('Tablica', (.30, .13, .03), (.4, .3, .2)), 1)
for i in range(3): N_.box(-98 + i * 66, -44 + i * 66, 162, 246, 0, 6, m_('Papier %d' % i, (.55, .44, .28), (.4, .33, .22), metallic=0), 1); N_.box(-88 + i * 66, -54 + i * 66, 192, 236, -2, 1, CIEM, .5); N_.tube((-71 + i * 66, 218, -1), (-71 + i * 66, 218, -5), 11, m_('Twarz %d' % i, ((.4, .22, .14), (.25, .14, .09), (.5, .32, .22))[i], (.4, .3, .2), metallic=0), n=24)
[N_.box(-110 + i * 72, -96 + i * 72, 262, 276, -16, 14, BURSZ, 1) for i in range(4)]
# ══ 8 THE GATE: the broken ring in its scaffolding ══
R_ = At(4.3, 3.5); RR = 250; HH = 250; R_.pad(-380, 380, -120, 130); R_.hall(-230, 230, 0, 56, -90, 100, MUR, 20, 6); R_.win(-210, 210, 20, 6, -90, 34, 16, FIOL)
n = 40
for k in range(n):
    a = math.radians(-90) + 2 * math.pi * k / n
    if 26 <= k <= 29: continue                                       # what is still to be found
    for r0, r1, d0, d1, m in ((RR - 36, RR + 30, -40, 40, (MUR, MUR2, MUR, CIEM)[k % 4]), (RR - 44, RR - 34, -22, 22, FIOL if k % 2 else CIEM), (RR + 27, RR + 40, -26, 26, POMAR if k % 5 == 0 else MUR2)):
        h = math.pi / n * .93; pr_([(R_.x + math.cos(a + s * h) * r, G - HH - 20 + math.sin(a + s * h) * -r * -1) for r, s in ((r0, -1), (r1, -1), (r1, 1), (r0, 1))], R_.d + d0, R_.d + d1, m, 3)
for sx in (-1, 1):
    for x in (290, 372): [R_.tube((sx * x, 0, d), (sx * x, 430 if sx < 0 else 300, d), 6, STAL, n=10, bev=0) for d in (-60, 60)]
    for h in range(90, 430 if sx < 0 else 300, 110): R_.box(min(sx * 280, sx * 382), max(sx * 280, sx * 382), h, h + 7, -72, 72, POMAR, 1.5); [R_.tube((sx * 290, h - 90, d), (sx * 372, h, d), 3, LUFA, n=8, bev=0) for d in (-60, 60)]; R_.box(sx * 331 - 8, sx * 331 + 8, h + 7, h + 15, -76, -66, BURSZ, 1)
# ══ 9 THE HILL: the light over the graves ══
def rock(x, d, r, h, seed):
    rng = random.Random(seed); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1); f = [rng.uniform(0, 6.28) for _ in range(6)]
    for v in bm.verts: c = v.co; k = 1 + .10 * math.sin(c.x * 5 + f[0]) + .09 * math.sin(c.y * 6 + f[1]) + .07 * math.sin(c.z * 8 + f[2] + c.x * 4) + .04 * math.sin(c.x * 15 + f[3]) * math.sin(c.y * 14 + f[4]); z = max(-.3, min(.62, c.z)); v.co = Vector((c.x * k * r, c.y * k * r, (round(z * 7) / 7 * .7 + z * .3) * h))
    me = bpy.data.meshes.new('skala'); bm.to_mesh(me); bm.free(); o = kit._obj('skala', me, SKALA, W_, 0, 1, smooth=False); o.location = kit.SH.P(x, G, d); return o
X, DD = spot(11.9, 3.1); rock(X, DD, 3.6, 3.0, 1); T = 314 - 184; bx_(X - 130, X + 130, T - 8, T + 40, DD - 120, DD + 120, BRUK[1], 6)
for i, (r0, r1, h0, h1, m) in enumerate(((78, 60, 0, 46, CIEM), (56, 40, 46, 250, MUR2), (58, 58, 250, 264, POMAR), (34, 34, 264, 320, BURSZ), (62, 8, 320, 380, MUR))): cy_((X + 20, T - h0 - 8, DD), (X + 20, T - h1 - 8, DD), r0, m, r2=r1, n=48, bev=2)
[cy_((X + 20 + math.cos(a) * 38, T - 270, DD + math.sin(a) * 38), (X + 20 + math.cos(a) * 38, T - 330, DD + math.sin(a) * 38), 3, CIEM, n=8, bev=0) for a in [q * math.pi / 4 for q in range(8)]]; [bx_(X - 100 + i * 34, X - 82 + i * 34, T - 40, T - 6, DD - 104 + (i % 2) * 24, DD - 98 + (i % 2) * 24, MUR2, 3) for i in range(5)]; bx_(X + 8, X + 32, T - 44, T - 8, DD - 82, DD - 60, OKNO, 1)
# ── ways, tunnels, rocks, people ──
hx, hd = A.x, A.d
road((B.x + 330, B.d - 60), (A.x - 480, B.d - 60)); road((A.x - 250, A.d + 330), (A.x - 250, C.d - 90)); road((C.x + 300, D_.d - 95), (D_.x - 150, D_.d - 95)); road((C.x, C.d - 120), (N_.x, C.d - 120), 84); road((E_.x, E_.d - 130), (E_.x, C.d - 120)); road((D_.x, D_.d - 120), (D_.x, C.d - 120)); road((R_.x, R_.d - 120), (R_.x, C.d - 120)); road((M_.x, M_.d - 215), (M_.x, C.d - 120)); road((N_.x, N_.d + 130), (N_.x, C.d - 120))
for i in range(60):
    a, b = random.uniform(-15, 15), random.uniform(-8, 8); x, d = spot(a, b); rock(x, d, random.choice((.12, .18, .25, .4)), random.uniform(.1, .3), 100 + i) if all(math.hypot(x - q.x, d - q.d) > 480 for q in (A, B, C, D_, E_, M_, N_, R_)) else None
from iso_crew import Crew; CR = Crew(kit, dict(CIEMNA=CIEMNA, STAL=STAL, PALE=PALE))
for q, x, d, suit, f, a in ((A, -300, -250, 'terra', 'R', 'walk'), (A, 200, -270, 'terra', 'L', 'walk'), (A, 330, -120, 'phoenix', 'B', 'idle'), (B, 60, -240, 'terra', 'R', 'walk'), (B, 230, -40, 'aquarius', 'L', 'idle'), (M_, -210, -140, 'pegasus', 'R', 'idle'), (M_, 40, -260, 'terra', 'B', 'walk'), (E_, 40, -170, 'phoenix', 'L', 'walk'), (N_, 60, -90, 'terra', 'R', 'idle'), (C, 90, -70, 'aquarius', 'R', 'walk')): CR.man(kit.SH.P(q.x + x, G - 6, q.d + d), suit, f, a, .15, where=W_)
def lamp_(q, x, h, d, e, c, s=1.0): L = bpy.data.lights.new('Lampa miasta', 'POINT'); L.energy = e; L.color = c; L.shadow_soft_size = s * .3; o = bpy.data.objects.new('Lampa miasta', L); o.location = kit.SH.P(q.x + x, G - h, q.d + d); coll(W_).objects.link(o)
for x in (-280, 0, 280): lamp_(A, x, 240, 20, 95, (1, .74, .42)); lamp_(A, x, 130, -300, 45, (1, .66, .32))
for q, x, h, d in ((B, -50, 150, -110), (C, 0, 120, -110), (E_, 0, 110, -160), (M_, -40, 90, -260), (N_, -20, 200, -90), (D_, 0, 90, -150)): lamp_(q, x, h, d, 48, (1, .58, .22))
lamp_(R_, 0, 270, -60, 90, (.55, .30, 1)); lamp_(R_, 0, 90, -190, 40, (.6, .35, 1))
if __name__ == '__main__':
    out, k, n = os.path.abspath(ARGS[1]), float(ARGS[2]) if len(ARGS) > 2 else 1, int(ARGS[3]) if len(ARGS) > 3 else 32
    light(); [setattr(q, 'energy', q.energy * v) for q, v in ((bpy.data.lights['Slonce'], .72), (bpy.data.lights['Wypelnienie'], .9), (bpy.data.lights['Kontra'], .9))]; bpy.data.lights['Slonce'].color = (.80, .86, 1.0); moon(-.02, 0, 0, 56, 700)
    for c in bpy.context.view_layer.layer_collection.children: c.exclude = c.name != W_
    eye(*VIEW['B'], 28.4, (0, 0, 1.0)); picture(1920, 1080, out, k, n, 1.1); bpy.ops.render.render(write_still=True); print('ok', out, len(bpy.data.objects))
