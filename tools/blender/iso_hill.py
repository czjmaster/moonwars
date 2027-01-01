"""THE HILL IN 3D (update412, jj 1.01.2027: „1. tak” — the graveyard's own window seen from the corner the town is, no more painted from the front): basalt ledges stepping up to the light, a stair in the middle with
lanterns at every landing, a gate at its foot; and the stones, a picture each, for the game to set down where somebody lies.
    python3 tools/blender/iso_hill.py <dir> [k 1] [samples 24] [hill|stones]      hill.png, hill.json, <stone>.png
    python3 tools/blender/iso_hill.py pack <dir>                                  art/iso_hill.webp, art/iso_graves.webp, js/isohill.js"""
import sys, os, math, random, json, textwrap
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True; ARGS = sys.argv[:]
W, H = 1920, 1080; HZ, LIFT = 18.0, 2.39; KINDS = ('cross', 'slab', 'obelisk', 'monument', 'cat_paw', 'cat_fish', 'cat_shape', 'cat_statue', 'enemy', 'robot'); CW, CH, FOOT = 150, 170, (66, 138)
AZEL = tuple(int(v) for v in __import__('re').search(r'AZEL = \((\d+), (\d+)\)', open(os.path.join(HERE, 'kit.py'), encoding='utf-8').read()).groups()); CA, SA, CE, SE = [f(math.radians(v)) for v in AZEL for f in (math.cos, math.sin)]; C12 = math.cos(math.radians(12))
def seen(x, d, h):
    a = (x * CA - d * SA) / 100; v = ((x * SA + d * CA) / 100) * SE + (h / 100 / C12 - 1.0) * CE - LIFT; return W * (.5 + a / HZ), H * (.5 - v / (HZ * H / W))
if ARGS[1] == 'pack':
    import numpy as np
    from PIL import Image, ImageFilter
    sys.path.insert(0, HERE); src = open(os.path.join(HERE, 'iso_grey.py'), encoding='utf-8').read(); exec(src[src.index('def grey('):src.index("if __name__ == '__main__'")]); ART = os.path.join(HERE, '..', '..', 'art')
    def fine(im): a = np.array(im.convert('RGBA')); a[..., :3] = grey(a[..., :3]); im = Image.fromarray(a); rgb = im.convert('RGB').filter(ImageFilter.UnsharpMask(radius=1, percent=45, threshold=0)); return Image.merge('RGBA', (*rgb.split(), im.getchannel('A')))
    D_ = ARGS[2]; im = fine(Image.open(os.path.join(D_, 'hill.png')).convert('RGBA').resize((W, H), Image.LANCZOS)); p = os.path.join(ART, 'iso_hill.webp'); im.save(p, quality=86, method=6); print('hill', os.path.getsize(p) // 1024, 'KB')
    S = Image.new('RGBA', (CW * len(KINDS), CH)); [S.paste(fine(Image.open(os.path.join(D_, 'g_' + n + '.png')).convert('RGBA').resize((CW, CH), Image.LANCZOS)), (i * CW, 0)) for i, n in enumerate(KINDS)]; p = os.path.join(ART, 'iso_graves.webp'); S.save(p, quality=90, method=6); print('stones', os.path.getsize(p) // 1024, 'KB')
    J = json.load(open(os.path.join(D_, 'hill.json'))); J['g'] = dict(w=CW, h=CH, foot=FOOT, lamp=[round(v, 1) for v in J.pop('glamp')], kinds=KINDS)
    open(os.path.join(HERE, '..', '..', 'js', 'isohill.js'), 'w', encoding='utf-8').write('/* THE HILL IN 3D (update412): where the stones stand on art/iso_hill.webp, in its own pixels (1920 x 1080), in the order they are dug: [x, y, ledge]. `lamps`: the lanterns; `light`: the lighthouse.\n * Written by tools/blender/iso_hill.py — not by hand. */\nwindow.IsoHill = ' + json.dumps(J, separators=(',', ':')) + ';\n'); print(len(J['slots']), 'places'); sys.exit()
import numpy as np
from iso_house import *
TS = open(os.path.join(HERE, 'iso_town.py'), encoding='utf-8').read(); cut = lambda a, b: TS[TS.rindex('\n', 0, TS.index(a)) + 1:TS.rindex('\n', 0, TS.index(b, TS.index(a))) + 1]; FREE, PADS = [], []; WIDE, TALL = HZ, HZ * H / W
exec(compile(textwrap.dedent(cut("begin('terra', 4)", '# ══ THE GROUND ══') + cut('def columns(name', 'def cliffs()') + cut('class At:', "STALOWA = N.STAL")), 'iso_town.py', 'exec')); STALOWA = N.STAL
GLEBA = m_('Regolit wzgorza', (.150, .149, .155), (.19, .19, .20), metallic=0, wear=0, rough=1, grain=.45, dirt=.35, scale=1.7); SKALA = m_('Bazalt wzgorza', (.082, .086, .102), (.26, .27, .31), metallic=0, wear=.6, rough=.8, grain=.4, dirt=.5)      # moon grey, a step lighter than the town's: one reads names here
exec(compile(textwrap.dedent(cut('def way(L, h', '# ══ 1 HANGAR')), 'iso_town.py', 'exec'))
class Here(At):
    def __init__(s, x, d, h=0, z=1): s.x, s.d, s.h, s.key, s.Z = x, d, h, 'GRUNT', z
    def box(s, x0, x1, h0, h1, d0, d1, m, bev=3): return At.box(s, *(v * s.Z for v in (x0, x1, h0, h1, d0, d1)), m, bev * s.Z)
    def tube(s, a, b, r, m, **q): return At.tube(s, tuple(v * s.Z for v in a), tuple(v * s.Z for v in b), r * s.Z, m, **{**q, **({'r2': q['r2'] * s.Z} if q.get('r2') is not None else {})})
    def ball(s, x, h, d, r, *q, **k): return At.ball(s, x * s.Z, h * s.Z, d * s.Z, r * s.Z, *q, **k)
    def lamp(s, x, h, d, *q, **k): return At.lamp(s, x * s.Z, h * s.Z, d * s.Z, *q, **k)
    def side_(s, L, d0, d1, m, bev=3): return At.side_(s, [(a * s.Z, b * s.Z) for a, b in L], d0 * s.Z, d1 * s.Z, m, bev * s.Z)
NL, DEEP, RISE_, XS = 7, 170, 54, -60; r0 = random.Random(3)          # ledges, how deep, how high each, where the stair goes up
wob = lambda x, i: 15 * math.sin(x * .0042 + i * 1.9) + 9 * math.sin(x * .0111 + i * 3.1) + 5 * math.sin(x * .027 + i)
def edge(i, x): q = wob(x, i) * min(1, max(0, (abs(x - XS) - 90) / 140)); return -760 + i * DEEP + q      # straight where the stair is
LX, LD, TOP = -215, 520, (NL - 1) * RISE_
def hill():
    global rnd
    WH[0] = 'GRUNT'; rnd = random.Random(8); rng = np.random.default_rng(4)
    for i in range(NL):                                              # the soil of each ledge, with small craters and the trodden way along it
        xs = np.arange(-1750, 2150, 9.0); nd = 30 if i < NL - 1 else 90; V = []; pits = [(rng.uniform(-1700, 2100), rng.uniform(30, 150 if i < NL - 1 else 620), 5 + 26 * rng.random() ** 4) for _ in range(110 if i < NL - 1 else 170)]
        for j in range(nd + 1):
            for x in xs:
                a = edge(i, x) + 20; b = edge(i + 1, x) + 24 if i < NL - 1 else 780; d = a + (b - a) * j / nd; z = i * RISE_ + 1.3 * math.sin(x * .031 + d * .017 + i) + 1.0 * math.sin(x * .013 - d * .041) + .5 * math.sin(x * .11 + d * .07); V.append([x, d, z])
        V = np.array(V)
        for cx, cd, r in pits: cd = cd - 760 + i * DEEP; q = np.hypot(V[:, 0] - cx, V[:, 1] - cd) / r; V[:, 2] += np.where(q < 1, (-.26 + .33 * np.clip(q, 0, 1) ** 3.2), .07 * np.exp(-np.clip(q - 1, 0, 20) * 4.2)) * r * .55
        if i == NL - 1: V[:, 2] -= np.clip((V[:, 1] - 660) / 120, 0, 1) ** 2 * 60
        n = len(xs); I = np.arange(n * (nd + 1)).reshape(nd + 1, n); F = np.dstack([I[:-1, :-1], I[:-1, 1:], I[1:, 1:], I[1:, :-1]]).reshape(-1, 4); me = bpy.data.meshes.new('polka'); me.from_pydata([(a * U, b * U, c * U / C12) for a, b, c in V], [], F.tolist()); o = bpy.data.objects.new('polka', me); coll('GRUNT').objects.link(o); me.materials.append(GLEBA); [setattr(p, 'use_smooth', True) for p in me.polygons]
    L = []
    for i in range(0, NL):                                           # what holds each up: the columns
        x = -1750
        while x < 2150:
            x += 34
            for k in (-1, 0, 1):
                X = x + (k % 2) * 17 + rnd.uniform(-2, 2); D = edge(i, X) + k * 29 + rnd.uniform(-2, 2); h = i * RISE_
                if abs(X - XS) < 74 and k < 1: continue
                if k == -1 and rnd.random() < .50: continue
                t = h - RISE_ + rnd.uniform(6, 30) if k == -1 else h + (rnd.uniform(-24, -4) if rnd.random() < .35 else rnd.uniform(-2, 9)) if k == 0 else h + rnd.uniform(1, 7); L.append((X, D, t, h - RISE_ - 30, rnd.uniform(.94, 1.20)))
    for _ in range(60): X = rnd.uniform(-1700, 2100); D = rnd.uniform(640, 760); L.append((X, D, TOP + rnd.uniform(8, 70) * rnd.random(), TOP - 60, rnd.uniform(1, 1.5)))      # the far edge, broken
    columns('slupy', L, 20)
    for i in range(150):                                             # stones that fell
        k = rnd.randrange(NL); X = rnd.uniform(-1600, 2000)
        if abs(X - XS) < 90: continue
        g = random.Random(i); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=rnd.choice((.03, .05, .07, .11)))
        for v in bm.verts: v.co *= g.uniform(.74, 1.16); v.co.z *= .7
        me = bpy.data.meshes.new('kamien'); bm.to_mesh(me); bm.free(); o = kit._obj('kamien', me, SKALA, 'GRUNT', 0, 1, smooth=False); o.location = (X * U, (edge(k, X) - rnd.uniform(34, 52) if k else edge(0, X) + 60) * U, ((k - 1 if k else 0) * RISE_ + 2) * U / C12)
    LAMPS = []
    def lantern(x, d, h, z=1.0):                                     # a pillar with a light in a cage
        S = Here(x, d, h, z); S.box(-9, 9, -6, 4, -9, 9, MUR, 1.6); S.box(-6.5, 6.5, 4, 40, -6.5, 6.5, MUR2, 1.6); S.box(-9, 9, 40, 44, -9, 9, MUR, 1.2); S.box(-5, 5, 44, 57, -5, 5, BURSZ, 1); [S.box(a - 1, a + 1, 44, 58, b - 1, b + 1, CIEM, .3) for a in (-6, 6) for b in (-6, 6)]; S.tube((0, 57, 0), (0, 65, 0), 10.5, CIEM, r2=2, n=4, bev=.4); S.lamp(0, 52, -16, 7, (1, .62, .26)); LAMPS.append(seen(x, d, h + 50 * z))
    for i in range(1, NL):                                           # the stair: six steps a ledge between two low walls
        S = Here(XS, edge(i, XS), (i - 1) * RISE_)
        for q in range(6): S.box(-52, 52, -10, 9 * (q + 1), -84 + q * 17, 30, (BRUK[q % 3]), 1.4); S.box(-52, 52, 9 * (q + 1) - 2, 9 * (q + 1) + .8, -85 + q * 17, -80 + q * 17, MUR2, .5)
        for e in (-1, 1): S.side_([(e * 62 - 9, 0), (e * 62 - 9, RISE_ + 14), (e * 62 + 9, RISE_ + 14), (e * 62 + 9, 0)], 6, 34, MUR2, 2); At.beam_(S, e * 62 - 7, e * 62 + 7, [(-92, 0), (-92, 16), (10, RISE_ + 12), (10, 0)], MUR, 2); lantern(XS + e * 62, edge(i, XS) + 20, i * RISE_ + 12) if (i + (e > 0)) % 2 == 0 or i in (1, NL - 1) else None
        way([(XS, edge(i, XS) + 30), (XS, edge(i, XS) + DEEP - 86)], i * RISE_ + 1, 84, lamps=False) if i < NL - 1 else way([(XS, edge(i, XS) + 30), (LX + 40, LD - 108)], i * RISE_ + 1, 84)
    way([(XS, -760), (XS, -760 + DEEP - 86)], 1, 84)
    # the light, its yard; a seat on every other ledge; a mast with the four houses' pennants
    Lh = Here(LX, LD, TOP, .84); Lh.pad(-120, 120, -100, 100, 4); CU = (1, .66, .30)
    for a, b, h0, h1, m in ((78, 62, 4, 40, CIEM), (70, 62, 40, 50, MUR2), (56, 40, 50, 236, MUR2), (60, 60, 236, 248, N.POMAR), (33, 33, 248, 302, BURSZ), (62, 58, 302, 310, CIEM), (58, 7, 310, 362, MUR)): Lh.tube((0, h0, 0), (0, h1, 0), a, m, r2=b, n=8 if a != 33 else 32, bev=2)
    for a in [z * math.pi / 4 + .39 for z in range(8)]: c, s_ = math.cos(a), math.sin(a); Lh.tube((c * 37, 246, s_ * 37), (c * 37, 304, s_ * 37), 2.8, CIEM, n=8, bev=0); Lh.tube((c * 60, 46, s_ * 60), (c * 41, 238, s_ * 41), 4, CIEM, n=8, bev=0)
    [Lh.tube((math.cos(a) * 58, 248, math.sin(a) * 58), (math.cos(a) * 58, 264, math.sin(a) * 58), 1.2, STALOWA, n=8, bev=0) for a in [z * math.pi / 8 for z in range(16)]]; Lh.ring((0, 222, 0), 48.7, 1, STALOWA)
    Lh.box(-17, 17, 4, 58, -86, -62, MUR2, 3); Lh.box(-10, 10, 8, 48, -90, -80, OKNO, 1); [Lh.box(-7, 7, 96 + i * 48, 116 + i * 48, -56 + i * 5, -46 + i * 5, OKNO, .6) for i in range(3)]; Lh.tube((0, 360, 0), (0, 404, 0), 1.6, STALOWA, n=10, bev=0); Lh.ball(0, 406, 0, 3.4, CZ, 14); Lh.lamp(0, 276, -10, 70, CU); Lh.lamp(0, 60, -120, 20, CU)
    def seat(x, i, e=74): S = Here(x, edge(i, x) + e, i * RISE_ + 2); S.box(-34, 34, 14, 18, -9, 9, N.POMAR, 1); [S.box(a - 3, a + 3, 0, 14, -7, 7, MUR2, 1) for a in (-26, 26)]; FREE.append((x, i))
    seat(-330, 2); seat(330, 4); seat(-520, 5); seat(700, 1)
    for x, i in ((-760, 3), (300, 2), (560, 3), (240, 5), (760, 5), (-470, 1), (1060, 4), (-330, 4)): lantern(x, edge(i, x) + 30, i * RISE_ + 4, .8)
    S = Here(330, 420, TOP); S.box(-14, 14, 0, 10, -14, 14, MUR2, 2); S.tube((0, 8, 0), (0, 210, 0), 3, STALOWA, n=14, bev=0)
    for q, m in enumerate(KONT): S.side_([(2, 204 - q * 24), (2, 186 - q * 24), (58 - q * 3, 190 - q * 24), (46 - q * 3, 196 - q * 24), (58 - q * 3, 201 - q * 24)], -1, 1, m, .3)
    # the wall of those nobody could carry home: a long stone with a plate for each, a flame that does not go out
    S = Here(800, 400, TOP); S.box(-250, 250, -4, 6, -40, 30, BRUK[0], 2); S.box(-232, 232, 6, 78, 0, 20, MUR, 3); S.box(-240, 240, 76, 84, -4, 24, MUR2, 2); [S.box(x - 9, x + 9, 0, 96, -7, 27, MUR2, 2.4) for x in (-236, 0, 236)]; PLY = metal('Tablica', (.34, .26, .12), worn=(.7, .6, .36), rough=.4, metallic=.7); [S.box(-222 + i * 21.6 + (18 if i > 9 else 0), -205 + i * 21.6 + (18 if i > 9 else 0), 16 + q * 15, 27 + q * 15, -2, 1, PLY if (i * 5 + q * 3) % 7 else CIEM, .6) for i in range(20) for q in range(4)]
    S.tube((0, 6, -24), (0, 22, -24), 12, MUR2, r2=15, n=8, bev=1.5); S.tube((0, 22, -24), (0, 25, -24), 11, BURSZ, n=20, bev=.4); S.lamp(0, 40, -40, 16, CU); FLAME = seen(800, 376, TOP + 26); FREE.append((800, 6)); [lantern(800 + e * 290, 400, TOP, .9) for e in (-1, 1)]
    # the gate at the foot
    S = Here(XS, -640, 0)
    for e in (-1, 1): S.box(e * 70 - 12, e * 70 + 12, 0, 104, -12, 12, MUR2, 3); S.box(e * 70 - 15, e * 70 + 15, 102, 112, -15, 15, CIEM, 2); S.box(e * 70 - 7, e * 70 + 7, 112, 128, -7, 7, BURSZ, 1); S.lamp(e * 70, 120, -20, 8, CU); LAMPS.append(seen(XS + e * 70, -640, 120))
    S.box(-76, 76, 88, 100, -5, 5, CIEM, 2)
    for a, b in ((-1600, XS - 84), (XS + 84, 1900)):                 # its fence
        n = int((b - a) / 24); R_ = Here(0, -640, 0); [R_.box(a + q * 24 - 1.4, a + q * 24 + 1.4, 0, 44 + (q % 2) * 5, -1.4, 1.4, STALOWA, .3) for q in range(n + 1)]; [R_.box(a, b, h, h + 2.4, -1.2, 1.2, STALOWA, .3) for h in (12, 36)]; [R_.box(a + q * 192 - 6, a + q * 192 + 6, 0, 56, -6, 6, MUR2, 1.4) for q in range(n // 8 + 1)]
    # where they lie: two rows a ledge, never under the plates of the window (js/basescreen.js `_drawMemorial`), the first by the stair
    g = random.Random(77); S_ = []
    for i in range(NL):
        for rank, e in ((0, 66), (1, 116)):
            x = -1500 + rank * 37
            while x < 1900:
                x += 70 + g.uniform(0, 12) + (g.uniform(26, 60) if g.random() < .12 else 0); X, D = x, edge(i, x) + e + g.uniform(-7, 9); u, v = seen(X, D, i * RISE_); u /= 1.5; v /= 1.5
                if i == NL - 1 and (X < LX + 190 or 480 < X < 1120 and rank): continue
                if abs(X - XS) < 104 or any(j == i and abs(X - a) < 62 and rank == 0 for a, j in FREE) or not (26 < u < 1254 and 96 < v < 706) or (u > 985 and v > 560) or (u < 300 and v < 320) or (i == 0 and D < -610): continue
                S_.append((abs(X - XS) + abs(i - 2.6) * 170, round(u * 1.5), round(v * 1.5), i))
    return dict(slots=[q[1:] for q in sorted(S_)], lamps=[[round(v) for v in q] for q in LAMPS], flame=[round(v) for v in FLAME], light=[round(v) for v in seen(LX, LD, TOP + 275 * .84)], beam=[LX, LD, TOP + 275 * .84], m=dict(zip('oxdh', [[round(v, 4) for v in q] for q in (seen(0, 0, 0), *[[a - b for a, b in zip(seen(*[100 if i == j else 0 for j in range(3)]), seen(0, 0, 0))] for i in range(3)])])))
LAMPA = (25, 9)                                                      # the little light beside a stone
def stone(n):
    S = Here(0, 0, 0); b, t, s = S.box, S.tube, S.side_; GR = m_('Granit ' + n, {'obelisk': (.10, .10, .115), 'monument': (.18, .18, .19)}.get(n, (.135, .135, .145)), (.46, .46, .47), metallic=0, rough=.6, wear=.6); MO = m_('Mosiadz grobu', (.46, .32, .10), (.8, .66, .36), metallic=.8, rough=.35)
    if n not in ('enemy',): b(-15, 15, -4, 2.4, -58, -8, GLEBA, 2.2); [b(x0, x1, -4, 4, d0, d1, GR, 1) for x0, x1, d0, d1 in ((-18, -15, -60, -4), (15, 18, -60, -4), (-18, 18, -62, -58))]
    if n == 'cross': b(-13, 13, -2, 5, -7, 7, GR, 1.6); b(-3.6, 3.6, 4, 50, -3, 3, GR, 1.2); b(-15, 15, 29, 36.4, -3, 3, GR, 1.2); b(-4.6, 4.6, 8, 15, -4.4, -2, MO, .6)
    if n == 'slab': b(-16, 16, -2, 5, -7, 8, GR, 1.6); s([(-13, 4), (-13, 32), (-10, 39), (-5, 43), (5, 43), (10, 39), (13, 32), (13, 4)], -4, 4, GR, 1.6); b(-8, 8, 20, 31, -5.2, -3, MO, .5); [b(-6, 6, 12 + q * 3, 13.2 + q * 3, -4.8, -3.4, CIEM, .1) for q in range(2)]
    if n == 'obelisk': b(-17, 17, -2, 7, -12, 12, GR, 2); b(-13, 13, 7, 17, -9, 9, GR, 1.6); t((0, 17, 0), (0, 74, 0), 11, GR, r2=6.6, n=4, bev=1); t((0, 74, 0), (0, 84, 0), 6.6, MO, r2=.6, n=4, bev=.2); b(-7, 7, 8.6, 15.4, -10.4, -8, MO, .5)
    if n == 'monument':                                              # a man in a suit, his helmet under his arm, on a block
        b(-24, 24, -2, 8, -17, 17, GR, 2.4); b(-18, 18, 8, 34, -12, 12, GR, 2.4); b(-20, 20, 34, 38, -14, 14, GR, 1.4); b(-12, 12, 14, 28, -13.6, -11, MO, .7); BR = m_('Braz pomnika', (.20, .175, .125), (.56, .48, .32), metallic=.75, rough=.42)
        [(b(e * 5 - 3.6, e * 5 + 3.6, 38, 58, -4, 4, BR, 1.6), b(e * 5 - 4.4, e * 5 + 4.4, 38, 42, -7, 5, BR, 1.4)) for e in (-1, 1)]; s([(-9, 57), (-11, 78), (-7, 82), (7, 82), (11, 78), (9, 57)], -5.5, 5.5, BR, 2); b(-7, 7, 62, 80, 5, 11, BR, 2); S.ball(0, 89, 0, 6.4, BR, 20); b(-15.5, -10.5, 60, 80, -4, 4, BR, 1.8); b(10.5, 15.5, 66, 80, -4, 4, BR, 1.8); S.ball(14, 62, -6, 7, BR, 20)
    if n.startswith('cat'):
        if n == 'cat_paw': s([(-12, 0), (-12, 17), (-7, 24), (7, 24), (12, 17), (12, 0)], -4, 5, GR, 2); t((0, 9, -4), (0, 9, -5.8), 4.4, MO, n=20); [t((x, h, -4), (x, h, -5.6), 1.9, MO, n=14) for x, h in ((-5.6, 14), (-2, 17), (2, 17), (5.6, 14))]
        if n == 'cat_fish': b(-14, 14, -2, 5, -7, 7, GR, 1.6); s([(-11, 4), (-11, 29), (11, 29), (11, 4)], -3.4, 3.4, GR, 1.6); s([(-8, 17), (-3, 22), (3, 20), (6, 17.4), (9, 21), (9, 13), (6, 16.6), (3, 14), (-3, 12)], -5, -3, MO, .3)
        CZA = m_('Kot z kamienia', (.045, .046, .055), (.26, .26, .28), metallic=.1, rough=.45)
        if n == 'cat_shape': b(-14, 14, -2, 6, -7, 7, GR, 1.6); s([(-9, 6), (-10, 18), (-6, 28), (-6, 38), (-4.4, 34), (1.4, 34), (3, 38), (3, 28), (8, 16), (9, 6)], -2.4, 2.4, CZA, 1); s([(8, 6), (13, 10), (14, 22), (12, 22), (11, 12), (8, 9)], -2, 2, CZA, .6)
        if n == 'cat_statue': b(-16, 16, -2, 7, -12, 12, GR, 2); b(-12, 12, 7, 25, -9, 9, GR, 2); b(-8, 8, 12, 21, -10.4, -8, MO, .5); t((0, 25, 3), (0, 42, 0), 9, CZA, r2=5, n=20, bev=2); S.ball(0, 47, -2, 6.4, CZA, 20); [t((x, 50, -2), (x * 1.3, 58, -2), 2.6, CZA, r2=.3, n=8) for x in (-3.6, 3.6)]; [t((x, 25, -6), (x, 38, -4), 2.1, CZA, n=10) for x in (-3.4, 3.4)]; t((7, 27, 5), (12, 30, 0), 1.8, CZA, n=10); [S.ball(x, 48, -8, .9, BURSZ, 10) for x in (-2.4, 2.4)]
    if n == 'enemy': b(-13, 13, -4, 2, -46, -6, GLEBA, 2.4); CE_ = m_('Rdza wroga', (.20, .045, .030), (.34, .22, .16), rough=.8); b(-2, 2, -2, 36, -2, 2, STALOWA, .6); At.beam_(S, -12, 12, [(-4, 20), (-4, 33), (-2, 33), (-2, 20)], CE_, .8); [b(x, x + 1.6, 23, 30, -5, -3.8, N.POMAR, .2) for x in (-8, -3.4, 2, 6.6)]; [b(x, x + 4, 26, 27.6, -5, -3.8, N.POMAR, .2) for x in (-7, 3)]
    if n == 'robot': b(-15, 15, -2, 6, -8, 8, STALOWA, 1.6); t((0, 24, 3), (0, 24, -3), 17, STALOWA, n=28, bev=1); [b(math.cos(a) * 18 - 3, math.cos(a) * 18 + 3, 24 + math.sin(a) * 18 - 3, 24 + math.sin(a) * 18 + 3, -2.6, 2.6, STALOWA, .6) for a in [q * math.pi / 4 for q in range(8)]]; t((0, 24, -3), (0, 24, -4.6), 10, CIEM, n=28); [t((x, 26, -4), (x, 26, -5.6), 2.4, BLEK, n=14) for x in (-4, 4)]; b(-5, 5, 17, 19, -5.4, -4, BLEK, .2)
    x, d = LAMPA[0], -14; S.box(x - 3.6, x + 3.6, -2, 2, d - 3.6, d + 3.6, CIEM, .5); S.box(x - 2.6, x + 2.6, 2, 9, d - 2.6, d + 2.6, BURSZ, .5); S.tube((x, 9, d), (x, 12.4, d), 4.4, CIEM, r2=.8, n=4, bev=.2); S.lamp(x - 8, 9, d - 10, .9, (1, .62, .26))
if __name__ == '__main__':
    out = os.path.abspath(ARGS[1]); k = float(ARGS[2]) if len(ARGS) > 2 else 1; ns = int(ARGS[3]) if len(ARGS) > 3 else 24; what = ARGS[4] if len(ARGS) > 4 else ''; os.makedirs(out, exist_ok=True); sc = bpy.context.scene
    kit.light(); L = bpy.data.lights; L['Slonce'].energy *= .85; L['Slonce'].color = (.74, .82, 1.0); L['Kontra'].energy *= .8
    def shoot(f, w, h, width, at, k, pen=1.1):
        for o in [o for o in bpy.data.objects if o.type == 'CAMERA']: bpy.data.objects.remove(o)
        for c in bpy.context.view_layer.layer_collection.children: c.exclude = c.name not in ('GRUNT', 'LAMPY')
        eye(*VIEW['B'], width, at); kit.picture(w, h, f, k, ns, 1.3); sc.render.use_freestyle = False; bpy.ops.render.render(write_still=True); kit.pen(f, k, pen); print('ok', os.path.basename(f), len(bpy.data.objects), flush=True)
    if what != 'stones':
        J = hill(); p0, p1 = (FOOT[0] - 0, FOOT[1]), None; e = W / HZ / 100; J['glamp'] = [FOOT[0] + (LAMPA[0] * CA + 14 * SA) * e, FOOT[1] - ((LAMPA[0] * SA - 14 * CA) * SE + 6 / C12 * CE) * e]; json.dump(J, open(os.path.join(out, 'hill.json'), 'w'), default=float); print(len(J['slots']), 'places')
        shoot(os.path.join(out, 'hill.png'), W, H, HZ, (SA * SE * LIFT, CA * SE * LIFT, 1.0 + CE * LIFT), k)
    if what != 'hill':
        WH[0] = 'GRUNT'; cx, cy = (CW / 2 - FOOT[0]) / (W / HZ), (FOOT[1] - CH / 2) / (W / HZ)      # how far the middle of the cell lies from the foot, right and up
        for n in KINDS:
            for q in ('GRUNT', 'LAMPY'): [bpy.data.objects.remove(o) for o in list(coll(q).objects)]
            stone(n); shoot(os.path.join(out, 'g_' + n + '.png'), CW, CH, CH * HZ / W if CH > CW else CW * HZ / W, (CA * cx + SA * SE * cy, -SA * cx + CA * SE * cy, CE * cy), 2 if k >= 1 else 1, 1.0)
