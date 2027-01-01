"""THE HOME BASE IN 3D (update406 a picture, in the game since update407). jj 30.12 18:17: „coś na wzór wcześniejszych skał pięter, aby pasowało do cmentarza …
hangar szerszy … baza kontenerów spoko, latarnia też, ale reszta do poprawki". So: the old town's ground — an apron, a cliff, the terrace the crew lives on, a
cliff, the Gate's shelf, all of it basalt columns like THE HILL — and on it the nine places (js/townview.js), from the corner the 3D fight is seen from.
    python3 tools/blender/iso_town.py <dir> [k 1] [samples 32] [look]      town.png, ids.png, front.png, town.json (look: the picture alone, small)
    python3 tools/blender/iso_town.py pack <dir>                           art/iso_town.webp, art/iso_town_front.webp, js/isotown.js
The hangar stands EMPTY: the game puts in the ship you fly, from her own layers, at the scale and the angle of this picture (SHIP), and what of the hangar
is nearer than she lies over her (front.png)."""
import sys, os, math, random, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True; ARGS = sys.argv[:]
W, H = 1920, 1080; WIDE = 28.4; TALL = WIDE * H / W; SHIP = .74; ZOOM, RISE = 30.4, .57      # the places are laid out on a picture 28.4 m wide; the eye then steps back and looks a little higher, for the sky
AZEL = tuple(int(v) for v in __import__('re').search(r'AZEL = \((\d+), (\d+)\)', open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kit.py'), encoding='utf-8').read()).groups())
CA, SA, CE, SE = [f(math.radians(v)) for v in AZEL for f in (math.cos, math.sin)]; C12 = math.cos(math.radians(12))
KEYS = ('hangar', 'armoury', 'barracks', 'mess', 'supply', 'works', 'wanted', 'gate', 'hill')
def seen(x, d, h):
    """Where a point (px along x, into the picture, up) is on the picture."""
    a = (x * CA - d * SA) / 100; v = ((x * SA + d * CA) / 100) * SE + (h / 100 / C12 - 1.0) * CE - RISE; return W * (.5 + a / ZOOM), H * (.5 - v / (ZOOM * H / W))
if len(ARGS) > 1 and ARGS[1] != 'pack' or __name__ != '__main__':
    import numpy as np
    from iso_house import *
    begin('terra', 4); G = 314; WH = ['GRUNT']; BLINK, STEAM, WALK = [], [], []      # the red lights on the masts, the coolers that breathe, the men's rounds: for the game
    def m_(n, c, w, **k): return metal(n, c, worn=w, **{**dict(rough=.6, metallic=.28, wear=.85, dirt=.75, grain=.30, scale=3.5), **k})
    MUR = m_('Mur', (.082, .084, .096), (.36, .36, .38)); MUR2 = m_('Mur jasny', (.142, .142, .152), (.50, .49, .48)); CIEM = m_('Mur ciemny', (.030, .032, .041), (.17, .17, .20)); BRUK = [m_('Bruk %d' % i, c, (.34, .34, .35)) for i, c in enumerate(((.098, .100, .110), (.080, .082, .092), (.118, .119, .126)))]; ZOL = m_('Zolta farba', (.62, .33, .03), (.2, .18, .15), metallic=0); BLACHA = m_('Blacha', (.110, .098, .086), (.44, .38, .32), metallic=.5)
    SKALA = m_('Bazalt', (.052, .056, .076), (.17, .18, .24), metallic=0, wear=.55, rough=.82, grain=.38, dirt=.5); GLEBA = m_('Regolit bazy', (.070, .074, .096), (.10, .10, .13), metallic=0, wear=0, rough=1, grain=.42, dirt=.35, scale=1.7); PLACHTA = m_('Plachta', (.30, .12, .03), (.4, .3, .2), metallic=0, rough=.9)
    OKNO = glow('Okno miasta', (1, .46, .07), 1.25, 12, (.75, .20, .02)); BURSZ = glow('Bursztyn', (1, .52, .10), 1.4, 26); FIOL = glow('Fiolet bramy', (.55, .22, 1), 1.3, 20); BLEK = glow('Blekit', (.15, .65, 1), 1.2, 12); CZ = glow('Czerwone swiatlo', (1, .10, .05), 1.4, 18); WNET = glow('Wnetrze baru', (1, .46, .14), .80, 9.0, (.85, .26, .05)); ZIM = glow('Zimna lampa', (.70, .88, 1), 1.3, 16); SWIET = metal('Swietlik', (.92, .44, .09), rough=.95, metallic=0); q_ = SWIET.node_tree.nodes; e_ = next(z for z in q_ if z.type == 'BSDF_PRINCIPLED'); e_.inputs['Emission Color'].default_value = (1, .42, .07, 1); e_.inputs['Emission Strength'].default_value = .62      # the café's skylights: dull glass, or the Sun lies white on them
    KONT = [m_('Kontener ' + n, c, (.5, .5, .5)) for n, c in (('terra', (.50, .16, .02)), ('phoenix', (.40, .03, .03)), ('aquarius', (.03, .28, .30)), ('pegasus', (.30, .34, .40)))]; rnd = random.Random(4)
    def bx_(x0, x1, y0, y1, d0, d1, m, bev=3): return box(x0, y0, x1, y1, d0, d1, m, bev, where=WH[0])
    def ground(px, py, h=0):
        """The place on a level `h` px up that is seen at (px, py) of the picture: x, d."""
        a = (px / W - .5) * WIDE; u = ((.5 - py / H) * TALL - (h / 100 / C12 - 1.0) * CE) / SE; return (a * CA + u * SA) * 100, (-a * SA + u * CA) * 100
    def au(x, d): return (x * CA - d * SA) / 100, (x * SA + d * CA) / 100      # …and the same place as right and away, in metres
    # ══ THE GROUND ══ levels, and the edge of each as a line across the picture: how far away it lies at `a`
    L1, L2, L3 = 300, 545, 590
    wob = lambda a, s, k: k * (.50 * math.sin(a * .55 + s) + .30 * math.sin(a * 1.37 + s * 2.1) + .20 * math.sin(a * 2.9 + s * 3.7))
    E1 = lambda a: -8.0 + wob(a, .6, .8) + (.055 * max(0, a - 3)) ** 2 * 10; E2 = lambda a: -1.35 + wob(a, 2.2, .7) - .10 * a; E3 = lambda a: 2.1 + wob(a, 4.1, .5)
    HL = ((8.7, 150), (7.6, 290), (6.2, 420), (5.4, 520), (4.4, L3))      # THE HILL: its ledges, how far each is from its heart and how high
    HC = (14.6, -5.6)
    def hill(a, u):
        """How high THE HILL stands here, 0 off it."""
        r = math.hypot((a - HC[0]) * 1.0, (u - HC[1]) * .62) + .34 * math.sin(a * 2.1 + u * .7) + .25 * math.sin(u * 1.7 - a * .9); h = 0
        for q, z in HL:
            if r < q: h = z
        return h
    def level(a, u): b = 0 if u < E1(a) else L1 if u < E2(a) else L2; return max(b, hill(a, u))
    PADS = []; FREE = []                                  # footprints with nothing of the rock in them: x0, x1, d0, d1, up to
    def free(x, d, pad=0): return any(x0 - pad < x < x1 + pad and d0 - pad < d < d1 + pad for x0, x1, d0, d1 in FREE)
    def terrain():
        na, nu = 480, 560; a = np.linspace(-16.8, 16.8, na); u = np.linspace(-23.0, 4.6, nu); rng = np.random.default_rng(5); Z = np.array([[level(p, q) for p in a] for q in u], float)
        X = np.array([[(p * CA + q * SA) * 100 for p in a] for q in u]); D = np.array([[(-p * SA + q * CA) * 100 for p in a] for q in u]); N_ = np.zeros_like(Z)
        for f, k in ((.5, 7), (1.3, 3.2), (3.4, 1.4), (7.7, .7)): p = rng.uniform(0, 6.28, 4); N_ += k * np.sin(X / 100 * f + p[0] + 1.6 * np.sin(D / 100 * f * .7 + p[1])) * np.sin(D / 100 * f * 1.1 + p[2] + 1.2 * np.sin(X / 100 * f * .8 + p[3]))
        for i in range(270):                                         # craters, small ones, and a few to the fore
            r = 12 + (95 if i % 9 else 150) * rng.random() ** 4; cx, cd = rng.uniform(X.min(), X.max()), rng.uniform(D.min(), D.max()); q = np.hypot(X - cx, D - cd) / r; N_ += np.where(q < 1, (-.26 + .33 * np.clip(q, 0, 1) ** 3.2), .07 * np.exp(-np.clip(q - 1, 0, 20) * 4.2)) * r * .55
        far_ = np.array([[max(0, q - E3(p)) for p in a] for q in u]); Z = Z + N_ - np.where(far_ > 0, 260 + 500 * far_, 0)
        for x0, x1, d0, d1, h in PADS: Z = np.where((X > x0 - 12) & (X < x1 + 12) & (D > d0 - 12) & (D < d1 + 12), np.minimum(Z, h - 3), Z)      # no soil over a paved yard
        for x0, x1, d0, d1 in FREE: Z = np.where((X > x0 - 30) & (X < x1 + 30) & (D > d0 - 30) & (D < d1 + 30), np.minimum(Z, -14), Z)
        v = np.dstack([X * U, D * U, Z * U / C12]).reshape(-1, 3); i = np.arange(na * nu).reshape(nu, na); f = np.dstack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]]).reshape(-1, 4); me = bpy.data.meshes.new('grunt'); me.from_pydata(v.tolist(), [], f.tolist()); o = bpy.data.objects.new('grunt', me); coll('GRUNT').objects.link(o); me.materials.append(GLEBA)
        for p in me.polygons: p.use_smooth = True
    def columns(name, L, r=20):
        """Basalt: six-sided columns standing in one another's company, each (x, d, top, foot, how wide). One mesh."""
        V, FC = [], []
        for x, d, t, b, k in L:
            t0 = rnd.uniform(0, .5); n0 = len(V); tilt = (rnd.uniform(-.03, .03), rnd.uniform(-.03, .03)); q = [(math.cos(t0 + i * math.pi / 3) * r * k * rnd.uniform(.90, 1.10), math.sin(t0 + i * math.pi / 3) * r * k * rnd.uniform(.90, 1.10)) for i in range(6)]; ins = .86
            V += [((x + a) * U, (d + c) * U, b * U / C12) for a, c in q] + [((x + a) * U, (d + c) * U, (t - 3.2 + a * tilt[0] + c * tilt[1]) * U / C12) for a, c in q] + [((x + a * ins) * U, (d + c * ins) * U, (t + a * tilt[0] + c * tilt[1]) * U / C12) for a, c in q]
            for i in range(6): j = (i + 1) % 6; FC += [(n0 + i, n0 + j, n0 + 6 + j, n0 + 6 + i), (n0 + 6 + i, n0 + 6 + j, n0 + 12 + j, n0 + 12 + i)]
            FC.append(tuple(n0 + 12 + i for i in range(6)))
        me = bpy.data.meshes.new(name); me.from_pydata(V, [], FC); me.update(); o = bpy.data.objects.new(name, me); coll(WH[0]).objects.link(o); me.materials.append(SKALA); return o
    def cliffs():
        L = []
        for E, top, foot in ((E1, L1, 0), (E2, L2, L1)):
            a = -16.6
            while a < 16.6:
                a += .355
                for k in range(-1, 5):                               # in front a few broken ones, then the face, then a pavement of their tops
                    p, q = a + rnd.uniform(-.09, .09) + (k % 2) * .18, E(a) + k * .31 + rnd.uniform(-.06, .06); x, d = (p * CA + q * SA) * 100, (-p * SA + q * CA) * 100
                    if free(x, d, 16) or hill(p, q) > foot + 40: continue
                    if k == -1 and rnd.random() < .55: continue
                    t = foot + (top - foot) * (rnd.uniform(.10, .42) if k == -1 else rnd.uniform(.50, .96) if k == 0 else rnd.uniform(.86, 1.0) if k == 1 else 1) + rnd.uniform(-3, 9); L.append((x, d, t, foot - 24, rnd.uniform(.92, 1.22)))
        columns('skarpy', L); L = []; WH[0] = 'B_hill'
        a = 4.6
        while a < 16.8:                                              # THE HILL, column by column, stepping up to the light
            a += .335; u = -22.6; n = 0
            while u < 2.6:
                u += .43; n += 1; p, q = a + (n % 2) * .17 + rnd.uniform(-.05, .05), u + rnd.uniform(-.06, .06); h = hill(p, q)
                if h <= 0: continue
                near_ = min(hill(p - .55, q), hill(p, q - .95), hill(p - .4, q - .6)); x, d = (p * CA + q * SA) * 100, (-p * SA + q * CA) * 100; base = level(p, q) if h < level(p, q) else 0
                if h < (0 if q < E1(p) else L1 if q < E2(p) else L2) + 20: continue
                edge = near_ < h; t = h + (rnd.uniform(-46, 6) if edge and rnd.random() < .6 else rnd.uniform(-3, 8)); L.append((x, d, t, max(-24, min(near_, h) - 40) if edge else h - 60, rnd.uniform(.94, 1.20)))
        columns('wzgorze', L, 21); WH[0] = 'GRUNT'
        def stone(x, d, h, r, seed):
            g = random.Random(seed); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r)
            for v in bm.verts: v.co *= g.uniform(.74, 1.16)
            for v in bm.verts: v.co.z *= .7
            me = bpy.data.meshes.new('kamien'); bm.to_mesh(me); bm.free(); o = kit._obj('kamien', me, SKALA, 'GRUNT', 0, 1, smooth=False); o.location = (x * U, d * U, (h + r * 30) * U / C12)
        for i in range(210):                                         # what has fallen off them, and stones about
            a = rnd.uniform(-15.8, 9.5); u = (E1(a) - rnd.expovariate(1.6) - .3) if i % 3 == 0 else (E2(a) - rnd.expovariate(1.6) - .3) if i % 3 == 1 else rnd.uniform(-18.8, E1(a) - 1); x, d = (a * CA + u * SA) * 100, (-a * SA + u * CA) * 100
            if not free(x, d, 60): stone(x, d, level(a, u), rnd.choice((.05, .07, .10, .15, .21)), 300 + i)
        for i, (a, z, r) in enumerate(((-13.4, -30, 2.4), (-10.2, 0, 2.0), (-7.6, -60, 1.9), (-4.6, -40, 1.6), (-1.0, -70, 1.7), (3.4, -60, 1.8), (6.2, -20, 2.1), (9.0, 10, 2.3), (11.8, -10, 2.2), (14.2, 20, 2.2))):      # the ridge behind it all
            g = random.Random(40 + i); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1); f = [g.uniform(0, 6.28) for _ in range(5)]
            for v in bm.verts: c = v.co; k = 1 + .13 * math.sin(c.x * 5 + f[0]) + .11 * math.sin(c.y * 6 + f[1]) + .08 * math.sin(c.z * 9 + f[2] + c.x * 4) + .05 * math.sin(c.x * 17 + f[3]) * math.sin(c.y * 15 + f[4]); v.co = Vector((c.x * k * r, c.y * k * r, c.z * k * r * .42))
            me = bpy.data.meshes.new('grzbiet'); bm.to_mesh(me); bm.free(); o = kit._obj('grzbiet', me, SKALA, 'GRUNT', 0, 1, smooth=False); u = E3(a) + 1.9; o.location = ((a * CA + u * SA), (-a * SA + u * CA), (L2 - 70 + z) * U / C12)
    # ══ WHAT THE HOUSES ARE BUILT OF ══
    class At:
        """A building's own corner: everything in it is measured from there, heights up from the ground it stands on."""
        def __init__(s, key, px, py, h=0): s.x, s.d = ground(px, py, h); s.h = h; s.key = key; s.use()
        def use(s): WH[0] = 'B_' + s.key; return s
        def y(s, h): return G - s.h - h
        def box(s, x0, x1, h0, h1, d0, d1, m, bev=3): return bx_(s.x + x0, s.x + x1, s.y(h1), s.y(h0), s.d + d0, s.d + d1, m, bev)
        def side_(s, L, d0, d1, m, bev=3): return prism([(s.x + x, s.y(h)) for x, h in L], s.d + d0, s.d + d1, m, bev, where=WH[0])      # cut out seen from the front: (x, h)
        def beam_(s, x0, x1, L, m, bev=3): return beam(s.x + x0, s.x + x1, [(s.d + d, s.y(h)) for d, h in L], m, bev, where=WH[0])      # …seen from the side: (d, h)
        def hall(s, x0, x1, h0, h1, d0, d1, m, c=22, bev=4): return s.side_([(x0, h0), (x0, h1 - c), (x0 + c, h1), (x1 - c, h1), (x1, h1 - c), (x1, h0)], d0, d1, m, bev)
        def tube(s, a, b, r, m, **k): return tube((s.x + a[0], s.y(a[1]), s.d + a[2]), (s.x + b[0], s.y(b[1]), s.d + b[2]), r, m, where=WH[0], **k)
        def ring(s, c, r, t, m, axis='Z', **k): return ring((s.x + c[0], s.y(c[1]), s.d + c[2]), r, t, m, axis=axis, where=WH[0], **k)
        def ball(s, x, h, d, r, m, seg=24): bpy.ops.mesh.primitive_uv_sphere_add(radius=r * U, segments=seg, ring_count=seg // 2, location=kit.SH.P(s.x + x, s.y(h), s.d + d)); o = bpy.context.object; [q.objects.unlink(o) for q in list(o.users_collection)]; coll(WH[0]).objects.link(o); o.data.materials.append(m); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; return o
        def pipe(s, L, r, m): return pipe([(s.x + x, s.y(h), s.d + d) for x, h, d in L], r, m, where=WH[0])
        def buttress(s, x, h, d, w=11, out=16, m=None):
            """A rib that leans on the near wall."""
            s.beam_(x - w, x + w, [(d - out, 0), (d - out, h * .30), (d - out * .45, h * .62), (d - out * .30, h), (d + 4, h), (d + 4, 0)], m or MUR2, 3); s.box(x - w * .45, x + w * .45, h * .36, h * .52, d - out * .9, d - out * .2, BURSZ if m is None else CIEM, 1)
        def butt_l(s, d, h, x, w=11, out=16):
            """…and on the left one."""
            s.side_([(x - out, 0), (x - out, h * .30), (x - out * .45, h * .62), (x - out * .30, h), (x + 4, h), (x + 4, 0)], d - w, d + w, MUR2, 3)
        def win(s, x0, x1, h, n, d, w=22, t=16, m=None, bars=True):
            """A row of lit panes on the near face, each in a frame of its own with a bar across."""
            for i in range(n):
                c = x0 + (i + .5) * (x1 - x0) / n; s.box(c - w / 2 - 4, c + w / 2 + 4, h - 4, h + t + 4, d - 5, d + 2, CIEM, 1.5); s.box(c - w / 2, c + w / 2, h, h + t, d - 6.4, d, m or OKNO, .6); s.box(c - w / 2 - 6, c + w / 2 + 6, h + t + 4, h + t + 7.6, d - 10, d + 1, MUR2, 1)
                if bars: s.box(c - 1, c + 1, h, h + t, d - 7.6, d - 5, CIEM, .3)
        def side(s, d0, d1, h, n, x, w=22, t=16, m=None):
            for i in range(n): c = d0 + (i + .5) * (d1 - d0) / n; s.box(x - 5, x + 2, h - 4, h + t + 4, c - w / 2 - 4, c + w / 2 + 4, CIEM, 1.5); s.box(x - 6.4, x, h, h + t, c - w / 2, c + w / 2, m or OKNO, .6); s.box(x - 10, x + 1, h + t + 4, h + t + 7.6, c - w / 2 - 6, c + w / 2 + 6, MUR2, 1); s.box(x - 7.6, x - 5, h, h + t, c - 1, c + 1, CIEM, .3)
        def plates(s, x0, x1, h0, h1, d, n, rows=1, seed=0):
            """Armour on the near face, no two plates the same."""
            g = random.Random(seed)
            for i in range(n):
                for j in range(rows): a, b = x0 + i * (x1 - x0) / n, x0 + (i + 1) * (x1 - x0) / n; c, e = h0 + j * (h1 - h0) / rows, h0 + (j + 1) * (h1 - h0) / rows; s.box(a + 1.6, b - 1.6, c + 1.6, e - 1.6, d - g.choice((2, 3.4, 4.6)), d + 2, g.choice((MUR, MUR, MUR2, BLACHA)), 1.6)
        def plates_l(s, d0, d1, h0, h1, x, n, rows=1, seed=0):
            g = random.Random(seed)
            for i in range(n):
                for j in range(rows): a, b = d0 + i * (d1 - d0) / n, d0 + (i + 1) * (d1 - d0) / n; c, e = h0 + j * (h1 - h0) / rows, h0 + (j + 1) * (h1 - h0) / rows; s.box(x - g.choice((2, 3.4, 4.6)), x + 2, c + 1.6, e - 1.6, a + 1.6, b - 1.6, g.choice((MUR, MUR, MUR2, BLACHA)), 1.6)
        def rail(s, L, h, t=17):
            """A railing along the points (x, d) at the height h."""
            for (x0, d0), (x1, d1) in zip(L, L[1:]):
                n = max(1, int(math.hypot(x1 - x0, d1 - d0) / 26)); [s.tube((x0 + (x1 - x0) * i / n, h, d0 + (d1 - d0) * i / n), (x0 + (x1 - x0) * i / n, h + t, d0 + (d1 - d0) * i / n), 1.0, STALOWA, n=8, bev=0) for i in range(n + 1)]; [s.tube((x0, h + q, d0), (x1, h + q, d1), .8, STALOWA, n=8, bev=0) for q in (t * .55, t)]
        def lamp(s, x, h, d, e=30, c=(1, .60, .24)): L = bpy.data.lights.new('Lampa miasta', 'POINT'); L.energy = e; L.color = c; L.shadow_soft_size = .3; o = bpy.data.objects.new('Lampa miasta', L); o.location = kit.SH.P(s.x + x, s.y(h), s.d + d); coll('LAMPY').objects.link(o)
        def post(s, x, d, h=92):
            """A street lamp."""
            s.box(x - 5, x + 5, 0, 8, d - 5, d + 5, CIEM, 1); s.tube((x, 6, d), (x, h, d), 2.0, STALOWA, n=10, bev=0); s.tube((x, h, d), (x + 13, h + 5, d), 1.6, STALOWA, n=10, bev=0); s.box(x + 6, x + 20, h + 1, h + 5, d - 4, d + 4, CIEM, 1); s.box(x + 8, x + 18, h - 1.4, h + 1.4, d - 3, d + 3, BURSZ, .4)
        def machines(s, x0, x1, d0, d1, h, n, seed=0):
            """What stands on a roof: coolers with a fan in them, boxes, hatches, ducts."""
            g = random.Random(seed); done = []
            for _ in range(n * 9):
                if len(done) >= n: break
                w, l = g.uniform(24, 52), g.uniform(24, 46); x, d = g.uniform(x0, max(x0, x1 - w)), g.uniform(d0, max(d0, d1 - l))
                if any(x < b + 7 and x + w > a - 7 and d < f + 7 and d + l > e - 7 for a, b, e, f in done): continue
                done.append((x, x + w, d, d + l)); k = g.randrange(4); t = g.uniform(9, 20)
                if k == 0: s.box(x, x + w, h, h + t, d, d + l, MUR2, 2); r = min(w, l) * .36; STEAM.append((s.x + x + w / 2, s.d + d + l / 2, s.h + h + t + 4)); s.tube((x + w / 2, h + t - 1, d + l / 2), (x + w / 2, h + t + 3, d + l / 2), r, CIEM, n=28, bev=.6); s.tube((x + w / 2, h + t + 2, d + l / 2), (x + w / 2, h + t + 4.4, d + l / 2), r * .30, STALOWA, n=14, bev=.3); [s.box(x + w / 2 - r * .9, x + w / 2 + r * .9, h + t + 2.4, h + t + 3.4, d + l / 2 - .8 + q, d + l / 2 + .8 + q, STALOWA, .1) for q in (-r * .4, 0, r * .4)]
                elif k == 1: s.box(x, x + w, h, h + t * .7, d, d + l, CIEM, 2); [s.box(x + 3 + i * 6, x + 6 + i * 6, h + t * .7, h + t * .7 + 3, d + 3, d + l - 3, STALOWA, .4) for i in range(int((w - 4) / 6))]
                elif k == 2: s.box(x, x + w * .7, h, h + t, d, d + l * .7, g.choice((MUR, BLACHA)), 2); s.box(x + 4, x + w * .7 - 4, h + t * .4, h + t * .7, d - 1.4, d + 2, OKNO if g.random() < .4 else CIEM, .5); s.tube((x + w * .5, h + t, d + l * .3), (x + w * .5, h + t + g.uniform(16, 40), d + l * .3), 1.2, STALOWA, n=8, bev=0)
                else: r = g.uniform(6, 9); s.pipe([(x, h, d), (x, h + 12, d), (x + w, h + 12, d), (x + w, h + 12, d + l), (x + w, h, d + l)], r * .6, STALOWA)
        def mast(s, x, d, h0, h1, r=1.8, lit=None):
            s.tube((x, h0, d), (x, h1, d), r, STALOWA, n=10, bev=0); [s.tube((x - w, h, d), (x + w, h, d), r * .6, STALOWA, n=8, bev=0) for w, h in ((8, h0 + (h1 - h0) * .7), (5, h0 + (h1 - h0) * .84))]; s.ball(x, h1 + 2, d, 3.4, lit or CZ, 14); BLINK.append((s.x + x, s.d + d, s.h + h1 + 2)) if not lit else None
        def pad(s, x0, x1, d0, d1, t=5):
            """A paved yard: slabs, a kerb, lamps let into the corners."""
            PADS.append((s.x + x0, s.x + x1, s.d + d0, s.d + d1, s.h))
            for i in range(int(x0 // 52), int(math.ceil(x1 / 52))):
                for j in range(int(d0 // 52), int(math.ceil(d1 / 52))): s.box(max(x0, i * 52) + 1, min(x1, i * 52 + 52) - 1, -34, t + rnd.choice((0, 0, .8)), max(d0, j * 52) + 1, min(d1, j * 52 + 52) - 1, rnd.choice(BRUK), 1.2) if min(x1, i * 52 + 52) - max(x0, i * 52) > 6 and min(d1, j * 52 + 52) - max(d0, j * 52) > 6 else None
            for a, b, c, e in ((x0 - 7, x1 + 7, d0 - 7, d0), (x0 - 7, x1 + 7, d1, d1 + 7), (x0 - 7, x0, d0, d1), (x1, x1 + 7, d0, d1)): s.box(a, b, -34, t + 4, c, e, MUR2, 1.6)
            [s.box(x - 5, x + 5, t + 3, t + 6, d - 5, d + 5, BURSZ, .6) for x in (x0 - 3.5, x1 + 3.5) for d in (d0 - 3.5, d1 + 3.5)]
    STALOWA = N.STAL
    def way(L, h, w=64, key='GRUNT', lamps=True):
        """A paved way through the points (x, d) on the level h: slabs, kerbs, a lamp on either side of every other one."""
        WH[0] = key; y = G - h
        for (x0, d0), (x1, d1) in zip(L, L[1:]):
            q = math.hypot(x1 - x0, d1 - d0); n = max(1, round(q / 54)); ux, ud = (x1 - x0) / q, (d1 - d0) / q; nx, nd = -ud, ux; ang = math.atan2(d1 - d0, x1 - x0)
            for i in range(n):
                c = (i + .5) / n; X, D = x0 + (x1 - x0) * c, d0 + (d1 - d0) * c
                for s_, m, l, a, t in ((0, rnd.choice(BRUK), q / n - 2, w - 10, 4.4), (1, MUR2, q / n - 1, 7, 7), (-1, MUR2, q / n - 1, 7, 7)): bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); me = bpy.data.meshes.new('plyta'); bm.to_mesh(me); bm.free(); o = kit._obj('plyta', me, m, WH[0], 1.2, 1); p = kit.SH.P(X + nx * s_ * (w / 2 - 2), y - t + 14, D + nd * s_ * (w / 2 - 2)); o.matrix_world = Matrix.Translation(p) @ Matrix.Rotation(ang, 4, 'Z') @ Matrix.Diagonal((l * U, a * U, 28 * U, 1))
                if lamps and i % 2 == 0: [box(X + nx * s_ * (w / 2 - 2) - 3.4, y - 11, X + nx * s_ * (w / 2 - 2) + 3.4, y - 6.4, D + nd * s_ * (w / 2 - 2) - 3.4, D + nd * s_ * (w / 2 - 2) + 3.4, BURSZ, .6, where=WH[0]) for s_ in (-1, 1)]

    # ══ 1 HANGAR (jj: „hangar szerszy"): dug into the cliff, twelve metres by six, its roof the terrace's own floor and drawn half aside; a berth in the middle,
    #    a workshop at one end, tanks at the other, a gallery along the back ══
    A = At('hangar', 590, 1000); HX, HD, HH = 1210, 600, 300; FREE.append((A.x, A.x + HX, A.d, A.d + HD)); A.pad(-40, HX + 60, -150, 6); A.pad(0, HX, 0, HD, 4)
    A.box(0, HX, 0, HH, HD - 14, HD + 16, MUR, 4); A.box(HX - 14, HX + 16, 0, HH, 0, HD + 16, MUR, 4)
    for i in range(11):                                              # the back wall: plates, ribs, lamps, pipes
        a = 18 + i * 109; A.box(a, a + 92, 26, 132, HD - 22, HD - 10, (CIEM, MUR2, MUR)[i % 3], 4); A.box(a, a + 92, 150, 268, HD - 20, HD - 10, (MUR2, BLACHA, CIEM)[i % 3], 4); A.box(a + 96, a + 106, 0, HH, HD - 40, HD - 8, MUR2, 3); A.box(a + 98, a + 104, 60, 240, HD - 43, HD - 38, BURSZ if i % 2 else ZIM, .6)
        if i % 3 == 1: [A.box(a + 14, a + 78, 40 + q * 13, 46 + q * 13, HD - 27, HD - 20, STALOWA, .8) for q in range(6)]
        elif i % 3 == 2: A.box(a + 20, a + 72, 176, 232, HD - 26, HD - 18, CIEM, 2); A.box(a + 25, a + 67, 181, 227, HD - 28, HD - 24, BLEK, .6)
    for h, r in ((140, 7), (278, 5), (288, 4)): A.tube((10, h, HD - 34), (HX - 16, h, HD - 34), r, N.LUFA, n=20); [A.tube((60 + q * 118, h, HD - 34), (72 + q * 118, h, HD - 34), r + 2, STALOWA, n=20, bev=.6) for q in range(10)]
    A.box(6, HX - 20, 146, 153, HD - 92, HD - 24, BLACHA, 1.4); A.rail([(8, HD - 90), (HX - 22, HD - 90)], 153, 20); [A.box(40 + q * 160, 48 + q * 160, 0, 148, HD - 90, HD - 82, STALOWA, 1) for q in range(8)]      # the gallery
    for j in range(5): A.box(HX - 22, HX - 12, 24, 260, 24 + j * 114, 122 + j * 114, (MUR2, BLACHA, CIEM)[j % 3], 4); A.box(HX - 26, HX - 18, 120, 128, 34 + j * 114, 112 + j * 114, BURSZ, 1)
    for x in (-4, HX + 2): A.box(x - 26, x + 26, 0, HH + 26, -26, 26, MUR2, 6); A.box(x - 34, x + 34, 0, 34, -34, 34, CIEM, 5); A.box(x - 30, x + 30, HH - 22, HH - 6, -30, 30, N.POMAR, 2); A.box(x - 14, x + 14, 60, 240, -30, -24, BURSZ, 1.4); A.box(x - 19, x + 19, 52, 248, -28, -20, CIEM, 2)
    A.box(-26, 26, 0, HH + 26, HD - 30, HD + 26, MUR2, 6); A.box(-30, 30, HH - 22, HH - 6, HD - 34, HD + 30, N.POMAR, 2); A.butt_l(HD * .5, HH - 20, -2, 16, 20)
    A.box(-10, 12, HH - 34, HH + 12, 0, HD, MUR2, 4)                  # the lintel over the open left side
    WH[0] = 'B_hangar_front'; RF = -34                         # THE ROOF SHUT (update411, jj 1.01: „dach hangaru w mieście ma być zamknięty, a nie pół na pół”): all of it, over the ship — one looks in by the open front
    A.box(-10, HX + 16, HH - 4, HH + 22, RF, HD + 30, MUR2, 5); [A.box(4 + i * 101, 98 + i * 101, HH + 20, HH + 25, RF + 10 + j * 166, RF + 168 + j * 166, (MUR, BRUK[1], MUR, MUR2)[(i + j) % 4], 2) for i in range(12) for j in range(4)]; A.box(-10, HX + 16, HH + 2, HH + 18, RF - 9, RF + 1, ZOL, 1.4); [A.box(-4 + i * 46, 20 + i * 46, HH + 1, HH + 19, RF - 11, RF - 2, CIEM, .5) for i in range(27)]
    A.box(HX * .5 - 4, HX * .5 + 4, HH + 24, HH + 27, RF + 8, HD + 20, CIEM, .6); [A.box(x - 9, x + 9, HH + 24, HH + 31, RF + 20, HD + 16, STALOWA, 1.4) for x in (210, 1000)]      # the seam its two leaves meet in, the rails
    for i in range(3): [A.side_([(330 + i * 40 + s * 330, 0), (358 + i * 40 + s * 330, 0), (358 + i * 40 + s * 330, 1), (330 + i * 40 + s * 330, 1)], 0, .1, ZOL, 0) for s in ()]
    for s, x0 in ((1, 300), (-1, 910)):                              # the arrows on the roof
        for i in range(3):
            for q, e in ((0, 1), (1, -1)): bm = bmesh.new(); z = HH + 25.8; X = x0 + s * i * 46; m0 = HD * .40; L = [(X, m0), (X + s * 30, m0), (X - s * 14, m0 + e * 76), (X - s * 44, m0 + e * 76)]; f = [bm.verts.new(kit.SH.P(A.x + a, A.y(z), A.d + d)) for a, d in L]; bm.faces.new(f); me = bpy.data.meshes.new('strzalka'); bm.to_mesh(me); bm.free(); kit._obj('strzalka', me, ZOL, WH[0], 0)
    A.machines(1010, 1190, HD * .62, HD * .98, HH + 25, 5, 3); A.machines(20, 200, HD * .62, HD * .98, HH + 25, 5, 4); A.box(560, 650, HH + 24, HH + 33, HD * .70, HD * .90, CIEM, 2); A.box(566, 644, HH + 32, HH + 35, HD * .72, HD * .88, OKNO, .6)
    WH[0] = 'B_hangar'
    [A.box(90 + i * 172, 190 + i * 172, HH - 12, HH - 5, HD * .60, HD * .60 + 16, ZIM if i % 2 else BURSZ, 1) for i in range(7)]
    [A.box(24 + i * 62, 54 + i * 62, 5, 6.4, d - 5, d + 5, ZOL, .2) for i in range(19) for d in (70, 428)]; [A.box(x - 5, x + 5, 5, 6.4, 80 + i * 48, 106 + i * 48, ZOL, .2) for i in range(7) for x in (230, 960)]; [A.box(238 + i * 24, 250 + i * 24, 5, 6.6, 70, 82, CIEM if i % 2 else ZOL, .2) for i in range(30)]
    A.box(1010, 1024, 4, 30, 300, 420, STALOWA, 2); A.box(1150, 1164, 4, 30, 300, 420, STALOWA, 2); A.tube((990, 76, 360), (1180, 76, 360), 50, N.PALE, n=52, bev=12); [A.tube((x, 76, 360), (x + 10, 76, 360), 53, N.POMAR, n=52, bev=1.6) for x in (1020, 1140)]; A.box(1066, 1110, 56, 88, 304, 314, CIEM, 3); A.box(1070, 1106, 60, 84, 302, 308, BLEK, .8); A.pipe([(990, 60, 360), (960, 40, 360), (930, 8, 330), (870, 8, 300)], 5, N.GUMA)
    for x, d, w, m in ((40, 470, 60, MUR2), (112, 480, 44, N.POMAR), (60, 380, 70, BLACHA), (150, 400, 40, CIEM)): A.box(x, x + w, 4, 40, d, d + 40, m, 3); A.box(x + 6, x + w - 6, 40, 45, d + 4, d + 36, STALOWA, 1.4)
    A.box(40, 64, 0, 172, 250, 274, N.POMAR, 3); A.box(40, 200, 160, 178, 254, 270, N.POMAR, 3); A.tube((176, 160, 262), (176, 104, 262), 1.6, STALOWA, n=8, bev=0); A.box(160, 192, 84, 104, 246, 278, CIEM, 3); A.tube((176, 84, 262), (176, 52, 262), 17, N.LUFA, n=30, bev=2)      # a crane with an engine on its hook
    from iso_tug import tug                                          # update408: the tugs are tractors now, not blocks
    TM = dict(STAL=N.STAL, CIEM=CIEM, GUMA=N.GUMA, POMAR=N.POMAR, LUFA=N.LUFA, MUR=MUR2, ZOL=ZOL, WNET=CIEM, SZYBA=glow('Blekit szyby', (.06, .42, .60), .7, 2, (.02, .14, .22)), LAMPA=BURSZ, CZERW=CZ)
    def cart(x, d, e=1, load=0): tug(A.box, A.side_, lambda a, c, r, m, n: A.tube(a, c, r, m, n=n, bev=.2), TM, x + 30, d + 15, e, .74, load)
    cart(330, 34, 1, 2); cart(1090, 60, -1, 1)
    for nm, e in (('S_cartr', 1), ('S_cartl', -1)): WH[0] = nm; cart(600, 60, e, 1)
    CARTS = ((A.x + 90, A.d + 75), (A.x + 1130, A.d + 75), (A.x + 630, A.d + 75)); A.use()      # the tug's road, from end to end, and where she was drawn
    for i in range(5): A.box(A_ := 700 + i * 34, A_ + 26, 4, 26, HD - 140, HD - 110, (MUR2, N.POMAR, CIEM)[i % 3], 2)
    WH[0] = 'S_gear'; BERTH = (345, 215); [(A.box(BERTH[0] + x - 20, BERTH[0] + x + 20, 4, 16, BERTH[1] + d - 20, BERTH[1] + d + 20, CIEM, 3), A.box(BERTH[0] + x - 7, BERTH[0] + x + 7, 14, 44, BERTH[1] + d - 7, BERTH[1] + d + 7, STALOWA, 2)) for x in (70, 230, 400) for d in (-26, 26)]; A.use()      # what she stands on, in the game only while she is there (update408, jj 31.12: „jak statku nie ma w town, to została grafika podwozia — zlikwiduj"); BERTH: the point (x 0, d 0) of her side picture
    A.use(); WH[0] = 'B_hangar_front'                                # nearer than the ship: the beams the roof runs on, their near post is outside her
    for d in (26,): A.box(-4, HX + 6, HH - 20, HH - 2, d - 9, d + 9, MUR2, 3); [A.box(60 + i * 180, 72 + i * 180, HH - 26, HH - 2, d - 12, d + 12, STALOWA, 1.6) for i in range(7)]
    A.use(); [A.lamp(x, 236, d, 90, (1, .80, .54)) for x in (150, 450, 760, 1060) for d in (120, 400)]; [A.lamp(x, 130, -110, 40, (1, .66, .32)) for x in (60, 620, 1160)]; [A.post(x, -128, 104) for x in (330, 880)]

    # ══ 5 SUPPLY: the warehouse, its crane, the four houses' containers (jj: „baza kontenerów spoko") ══
    B_ = At('supply', 175, 1022); X0, D0 = 0, 0; FREE.append((B_.x - 6, B_.x + 560, B_.d + 230, B_.d + 470)); B_.pad(-8, 566, -20, 470)
    B_.hall(20, 540, 0, 200, 240, 470, MUR, 44, 6); B_.plates(30, 130, 10, 150, 240, 2, 2, 5); B_.box(136, 350, 0, 140, 226, 246, CIEM, 4); [B_.box(142, 344, 8 + i * 21, 26 + i * 21, 222, 232, MUR2, 2) for i in range(6)]; B_.box(126, 360, 140, 154, 214, 244, N.POMAR, 2); [B_.box(136 + i * 24, 148 + i * 24, 141, 153, 212, 218, CIEM, .4) for i in range(10)]; B_.win(376, 524, 96, 4, 240, 26, 18); B_.plates(366, 530, 10, 84, 240, 3, 1, 6); B_.side(256, 456, 92, 4, 20); B_.plates_l(246, 466, 10, 80, 20, 4, 1, 7)
    for x in (20, 540): B_.buttress(x, 170, 236, 15, 22)
    B_.box(16, 544, 196, 206, 236, 474, MUR2, 2); B_.machines(80, 500, 262, 452, 205, 11, 8); B_.rail([(24, 244), (536, 244)], 206); B_.mast(500, 440, 205, 300)
    def cont(x, d, h, m, l=112):
        B_.box(x, x + l, h, h + 48, d, d + 50, m, 3); [B_.box(x + 8 + i * 12, x + 13 + i * 12, h + 4, h + 44, d - 2, d + 52, m, 1) for i in range(int(l / 12) - 1)]; [B_.box(x + q, x + q + 5, h, h + 48, d - 2.6, d + 52.6, STALOWA, .8) for q in (0, l - 5)]; B_.box(x + l * .38, x + l * .62, h + 16, h + 32, d - 4, d, CIEM, 1); [B_.box(x - 1.6, x + 2, h + 5, h + 43, d + 6 + q * 20, d + 24 + q * 20, m, 1) for q in (0, 1)]
    for x, h, m in ((152, 5, 1), (396, 5, 2), (396, 53, 1)): cont(x, 82, h, KONT[m])      # under the beam: four places, two high; one of them the crane carries about
    CRANE = dict(spots=[86, 208, 330, 452], high=[2, 1, 0, 2], d=107, top=[5, 53, 101], up=150)
    for x in (-2, 556): B_.box(x - 9, x + 9, 0, 250, 199, 217, N.POMAR, 2); B_.box(x - 14, x + 14, 0, 14, 194, 222, CIEM, 2)
    B_.box(-16, 572, 262, 288, 92, 124, ZOL, 3); [B_.box(-10 + i * 42, 11 + i * 42, 264, 286, 89.4, 94, CIEM, .5) for i in range(14)]
    WH[0] = 'B_supply_front'; [cont(x, d, h, KONT[m]) for x, d, h, m in ((30, 82, 5, 0), (30, 82, 53, 3), (36, 12, 5, 2), (164, 12, 5, 1), (292, 12, 5, 3), (420, 12, 5, 0))]
    for x in (-2, 556): B_.box(x - 9, x + 9, 0, 250, -3, 15, N.POMAR, 2); B_.box(x - 14, x + 14, 0, 14, -8, 20, CIEM, 2); B_.tube((x, 40, 6), (x, 200, 107), 2.4, STALOWA, n=8, bev=0); B_.tube((x, 40, 208), (x, 200, 107), 2.4, STALOWA, n=8, bev=0); B_.box(x - 11, x + 11, 244, 264, -8, 222, N.POMAR, 3)
    WH[0] = 'S_trolley'; B_.box(173, 243, 248, 296, 84, 132, N.STAL, 3); B_.box(183, 233, 236, 250, 92, 124, CIEM, 2); B_.box(196, 220, 290, 302, 94, 122, BURSZ, 1)
    WH[0] = 'S_spread'; B_.box(158, 258, 132, 140, 92, 124, ZOL, 2); [B_.box(x, x + 6, 126, 134, 88, 128, CIEM, .6) for x in (158, 252)]; B_.box(198, 218, 140, 150, 98, 118, CIEM, 1.4)
    for i in range(4): WH[0] = 'S_cont%d' % i; cont(152, 82, 84, KONT[i])
    B_.use()
    [B_.lamp(x, 170, 60, 46, (1, .62, .26)) for x in (110, 430)]; B_.post(-34, 60); B_.lamp(250, 120, 190, 26)
    # ══ the lift in the cliff between the apron and the terrace ══
    T_ = At('lift', 96, 792); FREE.append((T_.x - 6, T_.x + 96, T_.d - 6, T_.d + 96)); T_.box(81, 99, 0, L1 + 118, 81, 99, MUR2, 3); T_.box(8, 82, 0, L1 + 100, 78, 92, CIEM, 2); T_.box(78, 92, 0, L1 + 100, 8, 82, CIEM, 2); [(T_.box(-6, 96, 60 + i * 64, 70 + i * 64, 84, 96, MUR2, 2), T_.box(84, 96, 60 + i * 64, 70 + i * 64, -6, 96, MUR2, 2)) for i in range(6)]; [T_.box(18, 72, 12 + i * 64, 54 + i * 64, 74, 79, BURSZ, .8) for i in range(6)]; CAB = (T_.x + 45, T_.d + 45, 120, 12, L1 + 8); T_.box(-14, 104, L1 + 112, L1 + 130, -14, 104, MUR, 4); T_.box(10, 80, L1 + 128, L1 + 142, 10, 80, BLACHA, 3); T_.mast(45, 45, L1 + 140, L1 + 214); T_.lamp(45, 140, -40, 30); T_.lamp(45, L1 + 40, -40, 26); WH[0] = 'S_cab'; T_.box(12, 78, 120, 172, 14, 76, N.POMAR, 4); T_.box(18, 72, 128, 164, 11, 15, OKNO, .8); T_.box(9, 13, 128, 164, 20, 70, OKNO, .8); T_.box(43, 47, 126, 166, 8, 12, CIEM, .5); WH[0] = 'B_lift_front'; [(T_.box(-6, 96, 60 + i * 64, 70 + i * 64, -6, 6, MUR2, 2), T_.box(-6, 6, 60 + i * 64, 70 + i * 64, 6, 84, MUR2, 2)) for i in range(6)]; [T_.box(x - 9, x + 9, 0, L1 + 118, d - 9, d + 9, MUR2, 3) for x, d in ((0, 0), (90, 0), (0, 90))]; T_.use()
    # ══ 3 BARRACKS: three tiers of bunks behind ribs, a tower at the corner ══
    C = At('barracks', 232, 640, L1); C.pad(-24, 520, -96, 262); C.box(-8, 496, 0, 12, -10, 250, CIEM, 3)
    for i, (x0, x1, d0, d1) in enumerate(((0, 488, 0, 240), (44, 452, 34, 226), (96, 392, 66, 210))):
        h = 12 + i * 92; C.hall(x0, x1, h, h + 92, d0, d1, (MUR, MUR2, MUR)[i], 12, 5); C.box(x0 - 7, x1 + 7, h + 86, h + 95, d0 - 7, d1 + 7, CIEM, 2); n = (4, 3, 2)[i]; w = (x1 - x0) / n
        for k in range(n + 1): C.beam_(x0 + k * w - 9, x0 + k * w + 9, [(d0 - 15, h), (d0 - 15, h + 32), (d0 - 6, h + 58), (d0 - 5, h + 92), (d0 + 4, h + 92), (d0 + 4, h)], MUR2, 3)
        for k in range(n): C.win(x0 + k * w + 14, x0 + (k + 1) * w - 14, h + 34, 3, d0, 20, 27); C.box(x0 + k * w + 20, x0 + (k + 1) * w - 20, h + 12, h + 18, d0 - 5, d0 + 1, BLACHA, 1)
        [C.butt_l(d0 + 14 + k * (d1 - d0 - 28) / 3, 88, x0, 7, 14) if i == 0 else None for k in range(4)]; C.side(d0 + 16, d1 - 12, h + 34, 5 - i, x0, 20, 27)
        C.rail([(x0 + 4, d1 - 4), (x0 + 4, d0 + 2), (x1 - 4, d0 + 2)], h + 95, 16)
    C.box(170, 318, 0, 94, -30, 4, CIEM, 4); C.box(206, 282, 12, 78, -36, -26, OKNO, 1); C.box(242, 246, 12, 78, -38, -30, CIEM, .6); C.box(150, 338, 94, 108, -46, 6, N.POMAR, 3); [C.box(180, 308, 0, 5 + i * 3, -66 + i * 12, -30, MUR2, 1) for i in range(3)]; [C.box(q, q + 10, 0, 94, -44, -34, MUR2, 2) for q in (152, 326)]
    C.box(430, 508, 0, 330, 150, 236, MUR2, 5); C.box(424, 514, 318, 334, 144, 242, CIEM, 3); C.box(434, 504, 334, 372, 154, 232, MUR, 5); C.win(436, 502, 342, 2, 154, 24, 20); C.side(158, 228, 342, 2, 434, 24, 20); C.box(426, 512, 370, 380, 146, 240, N.POMAR, 3); C.win(440, 500, 240, 1, 150, 26, 44); C.win(440, 500, 160, 1, 150, 26, 44); C.mast(468, 194, 380, 470); C.mast(490, 214, 380, 436, 1.4)
    C.machines(110, 380, 80, 200, 290, 8, 21); C.machines(54, 440, 40, 60, 199, 3, 22); C.lamp(244, 150, -90, 46); C.lamp(40, 190, -60, 22); C.post(60, -74); C.post(430, -74)
    # ══ 6 DISPATCH: the tower with the dish, a hall for the freight at its foot ══
    K = At('works', 590, 548, L1); K.pad(-70, 330, -80, 210); K.hall(-40, 300, 0, 88, 0, 180, MUR, 16, 5); K.box(-46, 306, 82, 92, -6, 186, CIEM, 2); K.win(150, 290, 40, 4, 0, 24, 22); K.side(16, 170, 40, 4, -40, 24, 22); K.box(-22, 60, 0, 70, -10, 6, CIEM, 3); [K.box(-18, 56, 6 + i * 13, 16 + i * 13, -14, -4, MUR2, 1) for i in range(5)]; K.box(-28, 66, 70, 80, -20, 4, N.POMAR, 2); [K.buttress(q, 82, 0, 8, 13) for q in (-36, 92, 296)]; K.rail([(-38, 180), (-38, 2), (298, 2)], 92); K.machines(150, 290, 14, 170, 92, 6, 31)
    q = [(64, 0), (44, 1), (36, 1)]; TX, TD = 60, 100                 # the tower: eight sides, ribs, a light up each face
    for (h0, h1, r0, r1, m) in ((88, 330, 64, 40, MUR2), (330, 346, 62, 62, CIEM), (346, 396, 54, 58, MUR), (396, 408, 70, 66, N.POMAR), (408, 424, 40, 34, MUR)): K.tube((TX, h0, TD), (TX, h1, TD), r0, m, r2=r1, n=8, bev=3)
    for k in range(8): a = k * TAU_ / 8 + math.pi / 8 if (TAU_ := 2 * math.pi) else 0; K.tube((TX + math.cos(a) * 66, 86, TD + math.sin(a) * 66), (TX + math.cos(a) * 41, 332, TD + math.sin(a) * 41), 5, CIEM, n=8, bev=1); K.tube((TX + math.cos(a) * 56, 344, TD + math.sin(a) * 56), (TX + math.cos(a) * 60, 398, TD + math.sin(a) * 60), 3.4, CIEM, n=8, bev=0)
    for a in (-math.pi / 2, -math.pi * .75, -math.pi, -math.pi / 4):
        for i in range(4): r = 60 - i * 6.0; K.tube((TX + math.cos(a) * (r - 6), 124 + i * 52, TD + math.sin(a) * (r - 6)), (TX + math.cos(a) * (r + .6), 124 + i * 52, TD + math.sin(a) * (r + .6)), 10.5, CIEM, n=20, bev=1); K.tube((TX + math.cos(a) * (r - 4), 124 + i * 52, TD + math.sin(a) * (r - 4)), (TX + math.cos(a) * (r + 1.8), 124 + i * 52, TD + math.sin(a) * (r + 1.8)), 7.6, OKNO, n=20, bev=.4)
    K.tube((TX, 352, TD), (TX, 390, TD), 55.6, OKNO, r2=59, n=8, bev=0)
    K.tube((TX + 6, 422, TD), (TX + 6, 452, TD), 12, STALOWA); K.tube((TX + 6, 448, TD), (TX + 6, 456, TD), 20, CIEM, n=28); DISH = (K.x + TX + 6, K.d + TD); WH[0] = 'S_dish'      # the dish: a bowl of ribs on a fork, its horn before it, turning
    p = kit.SH.P(DISH[0], K.y(492), DISH[1]); bm = bmesh.new(); rg = 14; sg = 40; f = lambda r: .30 * r * r / .80
    V = [[bm.verts.new((math.cos(2 * math.pi * j / sg) * .80 * i / rg, math.sin(2 * math.pi * j / sg) * .80 * i / rg, f(.80 * i / rg))) for j in range(sg)] for i in range(1, rg + 1)]; [bm.faces.new((V[i][j], V[i][(j + 1) % sg], V[i + 1][(j + 1) % sg], V[i + 1][j])) for i in range(rg - 1) for j in range(sg)]; bm.faces.new(V[0]); me = bpy.data.meshes.new('talerz'); bm.to_mesh(me); bm.free(); [setattr(z, 'use_smooth', True) for z in me.polygons]
    o = bpy.data.objects.new('talerz', me); coll(WH[0]).objects.link(o); o.data.materials.append(m_('Talerz', (.50, .49, .47), (.62, .61, .60))); o.modifiers.new('G', 'SOLIDIFY').thickness = .035; TILT = Matrix.Rotation(math.radians(58), 4, 'X'); base = Matrix.Translation(p); o.matrix_world = base @ TILT
    def onto(m, a, b, r, mt, **k):                                    # a rod in the bowl's own metres
        A_, B2 = base @ TILT @ Vector(a), base @ TILT @ Vector(b); q = lambda v: (v.x * 100, 314 - v.z * 100 * C12, v.y * 100); return tube(q(A_), q(B2), r, mt, where=WH[0], **k)
    [onto(None, (math.cos(a) * .74, math.sin(a) * .74, f(.74)), (0, 0, .62), 1.5, STALOWA, n=8, bev=0) for a in (.5, 2.6, 4.7)]; onto(None, (0, 0, .56), (0, 0, .68), 5.5, N.POMAR, n=16, bev=.5); onto(None, (0, 0, .67), (0, 0, .71), 3.4, CZ, n=14, bev=.3); onto(None, (0, 0, -.02), (0, 0, -.16), 14, CIEM, n=22, bev=1); onto(None, (0, 0, -.16), (0, .10, -.30), 7, N.POMAR, n=16, bev=1)
    [onto(None, (math.cos(a) * .78, math.sin(a) * .78, f(.78) - .02), (math.cos(a) * .10, math.sin(a) * .10, -.05), 1.8, CIEM, n=8, bev=0) for a in [z * math.pi / 5 for z in range(10)]]; onto(None, (-.80, 0, f(.80)), (-.79, .01, f(.80) + .015), 2.6, BURSZ, n=10, bev=.3); onto(None, (.80, 0, f(.80)), (.79, .01, f(.80) + .015), 2.6, BURSZ, n=10, bev=.3)
    K.tube((TX + 6, 456, TD), (TX + 6, 476, TD), 9, N.POMAR, n=20); K.use(); K.mast(TX - 40, TD + 30, 408, 500, 1.6); K.mast(TX + 44, TD + 24, 408, 470, 1.6, BURSZ); K.lamp(20, 130, -60, 30); K.lamp(240, 130, -60, 26); K.post(120, -60)
    for x, d, m in ((180, -50, 0), (232, -46, 2)): K.box(x, x + 44, 5, 36, d, d + 32, KONT[m], 3)
    # ══ 2 ARMOURY: a bunker with a blast door and a turret on its back ══
    E = At('armoury', 962, 530, L1); E.pad(-36, 396, -106, 236); E.side_([(0, 0), (18, 96), (74, 164), (286, 164), (342, 96), (360, 0)], 0, 226, MUR, 8); [E.side_([(s_ + q * 6, 0), (s_ + q * 6 + 16 * (1 if q >= 0 else 1), 0), (s_ + 22, 100), (s_ + 60, 170), (s_ + 42, 170), (s_ + 4, 100)], a, b, MUR2, 3) for s_, q in ((-14, 0),) for a, b in ((-12, 12), (66, 90), (144, 168), (214, 238))]; [E.side_([(374, 0), (358, 0), (338, 100), (300, 170), (318, 170), (356, 100)], a, b, MUR2, 3) for a, b in ((-12, 12), (214, 238))]
    E.side_([(76, 0), (76, 96), (108, 132), (252, 132), (284, 96), (284, 0)], -16, 4, CIEM, 6); E.side_([(90, 0), (90, 92), (116, 118), (178, 118), (178, 0)], -24, -8, MUR2, 4); E.side_([(270, 0), (270, 92), (244, 118), (182, 118), (182, 0)], -24, -8, MUR2, 4); [E.box(a, a + 60, 30 + i * 28, 40 + i * 28, -28, -22, CIEM, 1.4) for a in (104, 196) for i in range(3)]; E.tube((180, 62, -32), (180, 62, -20), 20, STALOWA, n=32, bev=2); E.tube((180, 62, -35), (180, 62, -28), 11, CZ, n=26, bev=1); [E.tube((180 + math.cos(a) * 16, 62 + math.sin(a) * 16, -34), (180 + math.cos(a) * 16, 62 + math.sin(a) * 16, -28), 2.4, N.POMAR, n=10, bev=.3) for a in [z * math.pi / 3 for z in range(6)]]
    [E.box(78 + i * 21, 90 + i * 21, 4, 9, -40, -26, ZOL if i % 2 else CIEM, .4) for i in range(10)]; E.box(120, 240, 138, 150, -14, 0, CZ, 1); [E.box(q, q + 12, 40, 104, -10, 0, BURSZ, 1) for q in (54, 294)]; [E.box(-6 + i * .1, 4, 34, 74, 30 + i * 74, 66 + i * 74, CIEM, 2) for i in range(3)]; [E.box(2, 7, 40, 68, 36 + i * 74, 60 + i * 74, OKNO, .6) for i in range(3)]
    E.tube((180, 162, 116), (180, 182, 116), 64, MUR2, n=52, bev=2); [E.box(180 + math.cos(a) * 54 - 5, 180 + math.cos(a) * 54 + 5, 181, 187, 116 + math.sin(a) * 54 - 5, 116 + math.sin(a) * 54 + 5, BURSZ, .6) for a in [z * math.pi / 4 for z in range(8)]]; E.tube((180, 182, 116), (180, 198, 116), 46, CIEM, n=48, bev=2); E.side_([(118, 196), (112, 224), (140, 250), (206, 250), (238, 226), (234, 196)], 78, 154, BLACHA, 8); E.side_([(136, 206), (142, 238), (200, 238), (214, 206)], 72, 160, STALOWA, 4); E.box(156, 196, 214, 228, 68, 74, CZ, 1); [E.tube((124, 222, z), (10, 234, z), 9, N.LUFA) for z in (98, 134)]; [E.tube((104, 224, z), (70, 227.6, z), 13, CIEM) for z in (98, 134)]; [E.tube((24, 232.4, z), (2, 234.8, z), 13, STALOWA) for z in (98, 134)]
    E.machines(90, 270, 180, 222, 164, 3, 41); [(E.tube((x, 5, d), (x, 42, d), 5.6, N.MOSIADZ, n=22, bev=1), E.tube((x, 42, d), (x, 60, d), 5.6, N.CZERW, r2=1, n=22, bev=.4)) for x in range(-20, 40, 15) for d in (-84, -68)]; E.box(-30, 40, 5, 12, -94, -58, STALOWA, 1); [E.box(320 + i * 24, 340 + i * 24, 5, 26, -80, -52, (N.POMAR, MUR2)[i % 2], 2) for i in range(3)]; E.lamp(180, 130, -110, 44, (1, .52, .24)); E.lamp(20, 110, -60, 16)
    # ══ 4 MESS: Moon Dust Café — glass all round, tables behind it, a wing for a roof ══
    M_ = At('mess', 1318, 602, L1); M_.pad(-60, 420, -170, 250); M_.box(-12, 376, 0, 24, -12, 230, MUR2, 4); M_.box(0, 364, 24, 28, 0, 218, BRUK[0], 1); M_.box(2, 362, 26, 108, 190, 214, WNET, 1); M_.box(338, 362, 26, 108, 8, 212, WNET, 1)
    for x, d in ((60, 50), (150, 60), (240, 48), (96, 126), (196, 130), (290, 118)): M_.tube((x, 28, d), (x, 50, d), 3, STALOWA, n=10); M_.tube((x, 50, d), (x, 54, d), 17, BLACHA, n=28); [M_.box(x + a - 7, x + a + 7, 28, 42, d + b - 7, d + b + 7, N.POMAR, 2) for a, b in ((-28, 0), (28, 0), (0, 26))]; M_.ball(x, 92, d, 6, BURSZ, 14); M_.tube((x, 98, d), (x, 116, d), .8, CIEM, n=6, bev=0)
    M_.box(90, 280, 28, 60, 168, 184, BLACHA, 3); M_.box(84, 286, 60, 64, 164, 188, STALOWA, 1); [M_.tube((104 + i * 13, 64, 180), (104 + i * 13, 64 + 10 + (i * 7) % 9, 180), 2.6, (BLEK, OKNO, N.CZERW, FIOL)[i % 4], n=10, bev=.4) for i in range(13)]      # the bar, its bottles
    for i in range(11): M_.box(i * 36.4 - 2.6, i * 36.4 + 2.6, 24, 126, -4, 4, CIEM, 1)
    for i in range(1, 7): M_.box(-4, 4, 24, 126, i * 35 - 2.6, i * 35 + 2.6, CIEM, 1)
    M_.box(-4, 368, 58, 62, -3, 3, CIEM, .6); M_.box(-3, 3, 58, 62, 0, 214, CIEM, .6); M_.box(150, 226, 24, 104, -34, 0, MUR2, 4); M_.box(162, 214, 26, 92, -40, -30, OKNO, 1); M_.box(186.6, 189.4, 26, 92, -42, -36, CIEM, .4); M_.box(140, 236, 104, 116, -50, 2, N.POMAR, 3); [M_.box(150 - i * 3, 226 + i * 3, 0, 22 - i * 7, -44 - i * 12, -34, MUR2, 1) for i in range(3)]
    R_ = [(x, h + 14) for x, h in ((-34, 110), (-24, 106), (80, 112), (200, 128), (310, 158), (414, 206), (420, 214), (404, 212), (296, 176), (190, 146), (72, 130), (-28, 122))]; M_.side_(R_, -26, 240, MUR, 4); M_.side_([(x, h + 9) for x, h in R_[2:5]] + [(396, 220), (398, 225), (300, 192), (190, 163), (74, 146)], -18, 230, MUR2, 3); [M_.side_([(x0, h0), (x0 + 5, h0 + 1), (x1 + 5, h1 + 2), (x1, h1)], -42, 248, CIEM, 1) for x0, h0, x1, h1 in ()]
    [M_.beam_(x, x + 5, [(-30, h + 14), (-30, h + 21), (244, h + 21), (244, h + 14)], CIEM, 1) for x, h in ((20, 124), (96, 130.6), (170, 141), (240, 158), (310, 179), (370, 199))]; M_.box(-36, -27, 122, 136, -26, 240, N.POMAR, 2); M_.box(318, 350, 116, 168, 214, 232, MUR2, 3); [M_.tube((330, 178, 60 + i * 50), (330, 214, 60 + i * 50), 7, STALOWA, n=18) for i in range(2)]
    top_ = lambda x: float(np.interp(x, (74, 190, 300, 398), (146, 163, 192, 225)))      # the wing's upper face: skylights in it, a line of light along its edge
    for d0, d1 in ((26, 96), (118, 188)):
        for x0, x1 in ((92, 180), (204, 290), (312, 386)): M_.side_([(x0 - 5, top_(x0 - 5)), (x1 + 5, top_(x1 + 5)), (x1 + 5, top_(x1 + 5) + 4), (x0 - 5, top_(x0 - 5) + 4)], d0 - 5, d1 + 5, CIEM, 1); M_.side_([(x0, top_(x0) + 2), (x1, top_(x1) + 2), (x1, top_(x1) + 5), (x0, top_(x0) + 5)], d0, d1, SWIET, .6); [M_.side_([(x - 1.4, top_(x)), (x + 1.4, top_(x)), (x + 1.4, top_(x) + 6.4), (x - 1.4, top_(x) + 6.4)], d0, d1, CIEM, .4) for x in (x0 + (x1 - x0) / 3, x0 + (x1 - x0) * 2 / 3)]
    [M_.side_([(x, top_(x) - 5), (x1, top_(x1) - 5), (x1, top_(x1) - 1.6), (x, top_(x) - 1.6)], -29, -25.6, BURSZ, .3) for x, x1 in ((78, 188), (192, 298), (302, 396))]
    M_.box(-30, -22, 120, 196, 86, 94, STALOWA, 1); M_.box(-42, -12, 170, 214, 60, 120, CIEM, 4); M_.box(-46, -40, 176, 208, 66, 114, BURSZ, 2); M_.tube((-49, 186, 86), (-45, 186, 86), 9, CIEM, n=24, bev=1); M_.tube((-49, 186, 100), (-46, 186, 100), 5, CIEM, n=18, bev=1)      # a cup on a lit board
    for x, d in ((-20, -110), (70, -128), (300, -112)): M_.tube((x, 5, d), (x, 28, d), 4, STALOWA); M_.tube((x, 28, d), (x, 33, d), 24, MUR2, n=32); [M_.tube((x + math.cos(z) * 38, 5, d + math.sin(z) * 38), (x + math.cos(z) * 38, 18, d + math.sin(z) * 38), 8, N.POMAR, n=20) for z in (.4, 2.0, 3.5, 5.1)]; M_.tube((x, 33, d), (x, 92, d), 1.6, STALOWA, n=8, bev=0); M_.tube((x, 84, d), (x, 104, d), 40, PLACHTA, r2=3, n=10, bev=.6)
    M_.lamp(180, 90, 90, 60, (1, .56, .20)); M_.lamp(80, 100, -120, 34); M_.lamp(300, 100, -120, 30); M_.post(-44, -150); M_.post(396, -150)
    # ══ 8 THE GATE: the broken ring in its scaffolding, on the shelf behind ══
    Rg = At('gate', 962, 302, L2); RR, HH_ = 196, 214; Rg.pad(-330, 330, -86, 104); Rg.hall(-214, 214, 0, 44, -72, 84, MUR, 18, 6); Rg.hall(-150, 150, 44, 74, -56, 66, MUR2, 14, 5); Rg.win(-196, 196, 14, 8, -72, 28, 14, FIOL); [Rg.buttress(z, 44, -72, 9, 16) for z in (-206, -104, 0, 104, 206)]; [Rg.box(-60, 60, 0, 10 + i * 10, -112 + i * 14, -70, MUR2, 2) for i in range(3)]; n = 44; g = random.Random(12)
    for k in range(n):
        a = -math.pi / 2 + 2 * math.pi * k / n
        if 27 <= k <= 32: continue                                   # what is still to be found
        torn = k in (26, 33); h = math.pi / n * .92; seg = lambda r0, r1, d0, d1, m, bev=3, w=1.0: Rg.side_([(math.cos(a + s_ * h * w) * r, HH_ + math.sin(a + s_ * h * w) * r) for r, s_ in ((r0, -1), (r1, -1), (r1, 1), (r0, 1))], d0, d1, m, bev)
        seg(RR - 34, RR + 22 + g.choice((0, 0, 5)), -34, 36, (MUR, MUR2, MUR, BLACHA)[k % 4]); seg(RR - 40, RR - 31, -20, 22, FIOL if k % 2 and not torn else CIEM); seg(RR + 20, RR + 34, -22, 24, N.POMAR if k % 7 == 0 else MUR2 if k % 2 else CIEM); seg(RR - 14, RR + 6, -40, -32, CIEM if k % 3 else STALOWA, 1.4, .72)
        if k % 6 == 3: seg(RR - 10, RR + 2, -43, -38, FIOL, .5, .4)
        if torn: [Rg.tube((math.cos(a) * (RR - 20 + q * 14), HH_ + math.sin(a) * (RR - 20 + q * 14), -20 + (q % 2) * 34), (math.cos(a + (.24 if k < 30 else -.24)) * (RR - 24 + q * 15), HH_ + math.sin(a + (.24 if k < 30 else -.24)) * (RR - 24 + q * 15), -26 + (q * 17) % 50), 1.5, STALOWA, n=8, bev=0) for q in range(4)]
    for s_, x0, top in ((-1, 236, 392), (1, 236, 300)):               # the scaffolding: posts, floors, braces, lamps, a ladder
        for x in (x0, x0 + 72): [Rg.tube((s_ * x, 0, d), (s_ * x, top + (26 if x > x0 else 0), d), 4.2, STALOWA, n=10, bev=0) for d in (-52, 56)]
        for i, h in enumerate(range(78, top, 78)):
            Rg.box(min(s_ * (x0 - 12), s_ * (x0 + 84)), max(s_ * (x0 - 12), s_ * (x0 + 84)), h, h + 6, -62, 66, N.POMAR if i % 2 else BLACHA, 1.4); [Rg.tube((s_ * (x0 if (i + j) % 2 else x0 + 72), h - 78, d), (s_ * (x0 + 72 if (i + j) % 2 else x0), h, d), 2.2, N.LUFA, n=8, bev=0) for j, d in enumerate((-52, 56))]; Rg.rail([(s_ * (x0 - 10), -60), (s_ * (x0 + 82), -60)], h + 6, 15); Rg.box(s_ * (x0 + 36) - 7, s_ * (x0 + 36) + 7, h + 6, h + 12, -66, -58, BURSZ, 1)
        Rg.mast(s_ * (x0 + 60), 10, top - 10, top + 80, 1.6); [Rg.pipe([(s_ * (x0 + 40 + i * 12), 20, -58), (s_ * (150 + i * 8), 8, -96), (s_ * (90 + i * 8), 40, -76)], 2.6, N.GUMA) for i in range(2)]
    Rg.box(-330, -262, 0, 44, -70, -30, MUR2, 4); Rg.box(-322, -270, 30, 50, -74, -40, FIOL, 1); Rg.box(280, 330, 0, 56, -40, 0, BLACHA, 3); Rg.tube((0, 212, 0), (0, 213, 0), 1, CIEM, n=8, bev=0); Rg.lamp(0, 200, -90, 60, (.55, .30, 1)); Rg.lamp(-120, 70, -130, 26, (.6, .35, 1)); Rg.lamp(150, 70, -130, 26, (.6, .35, 1)); Rg.lamp(-270, 130, -100, 20); Rg.lamp(280, 130, -100, 20)
    # ══ 7 WANTED: the marshal's post and his cells, his lit board ══
    N_ = At('wanted', 1408, 314, L2); N_.pad(-36, 330, -76, 170); N_.hall(0, 292, 0, 104, 0, 140, MUR, 16, 5); N_.box(-6, 298, 98, 108, -6, 146, CIEM, 2); [N_.buttress(z, 98, 0, 8, 13) for z in (4, 96, 288)]; N_.box(26, 76, 0, 76, -12, 4, CIEM, 3); N_.box(33, 69, 4, 66, -16, -6, OKNO, 1); N_.box(18, 84, 76, 86, -24, 4, N.POMAR, 2)
    for i in range(3): N_.box(112 + i * 58, 156 + i * 58, 32, 72, -5, 2, CIEM, 2); N_.box(116 + i * 58, 152 + i * 58, 36, 68, -6.4, -2, OKNO, .5); [N_.box(119 + i * 58 + z * 7, 121.6 + i * 58 + z * 7, 34, 70, -9, -5, STALOWA, .4) for z in range(5)]      # cells
    N_.side(14, 130, 40, 3, 0, 22, 20); N_.rail([(-2, 140), (-2, -2), (294, -2)], 108); [N_.box(x - 5, x + 5, 106, 150, 34, 46, STALOWA, 2) for x in (70, 222)]; N_.box(30, 262, 142, 262, 28, 50, CIEM, 5); N_.box(38, 254, 149, 255, 22, 32, m_('Tablica', (.30, .13, .03), (.4, .3, .2)), 1)
    for i in range(3):
        N_.box(48 + i * 69, 106 + i * 69, 156, 248, 18, 24, m_('Papier %d' % i, (.62, .50, .32), (.4, .33, .22), metallic=0, wear=.2), 1); N_.box(56 + i * 69, 98 + i * 69, 186, 240, 16, 19, CIEM, .5); f = m_('Twarz %d' % i, ((.46, .26, .16), (.27, .16, .10), (.55, .36, .25))[i], (.4, .3, .2), metallic=0, wear=0); N_.tube((77 + i * 69, 218, 17.6), (77 + i * 69, 218, 13.6), 12, f, n=24); N_.box(62 + i * 69, 92 + i * 69, 187, 204, 14, 17, (N.CZERW, STALOWA, N.POMAR)[i], 3); N_.box(55 + i * 69, 99 + i * 69, 162, 167, 16.4, 19, CIEM, .3); N_.box(62 + i * 69, 92 + i * 69, 172, 178, 16.4, 19, N.CZERW, .3)
    [N_.box(44 + i * 56, 60 + i * 56, 262, 274, 4, 34, BURSZ, 1) for i in range(4)]; N_.tube((270, 150, 100), (270, 160, 100), 26, N.MOSIADZ, n=5, bev=1); N_.box(262, 278, 108, 150, 92, 108, STALOWA, 1); N_.machines(20, 240, 70, 130, 108, 4, 51); N_.lamp(150, 210, -80, 44, (1, .70, .38)); N_.lamp(50, 100, -70, 20); N_.post(-20, -56)
    # ══ 9 THE HILL: the light over the graves (jj: „latarnia też” — it stays), the stones on every ledge ══
    # (update411, jj 1.01: „cmentarz za duży, skala zła — tylko mały kawałek z boku, nagrobki tylko w oknie cmentarza”: the light a fifth less than it was, a fenced yard at its foot with a gate and lanterns; the stones lie in the HILL's own window)
    class Small(At):
        Z = .80
        def box(s, x0, x1, h0, h1, d0, d1, m, bev=3): return At.box(s, *(v * s.Z for v in (x0, x1, h0, h1, d0, d1)), m, bev * s.Z)
        def tube(s, a, b, r, m, **q): return At.tube(s, tuple(v * s.Z for v in a), tuple(v * s.Z for v in b), r * s.Z, m, **{**q, **({'r2': q['r2'] * s.Z} if q.get('r2') is not None else {})})
        def ball(s, x, h, d, r, *q, **k): return At.ball(s, x * s.Z, h * s.Z, d * s.Z, r * s.Z, *q, **k)
        def lamp(s, x, h, d, *q, **k): return At.lamp(s, x * s.Z, h * s.Z, d * s.Z, *q, **k)
        def mast(s, x, d, h0, h1, r=1.8, lit=None): At.mast(s, x, d, h0, h1, r, lit); BLINK[-1] = (s.x + x * s.Z, s.d + d * s.Z, s.h + (h1 + 2) * s.Z)
    LX, LY = 1764, 262; Lh = Small('hill', LX, LY, L3); Lh.pad(-130, 130, -110, 110, 4)
    for r0, r1, h0, h1, m in ((78, 62, 4, 40, CIEM), (70, 62, 40, 50, MUR2), (56, 40, 50, 236, MUR2), (60, 60, 236, 248, N.POMAR), (33, 33, 248, 302, BURSZ), (62, 58, 302, 310, CIEM), (58, 7, 310, 362, MUR)): Lh.tube((0, h0, 0), (0, h1, 0), r0, m, r2=r1, n=8 if r0 not in (33,) else 32, bev=2)
    [Lh.tube((math.cos(a) * 37, 246, math.sin(a) * 37), (math.cos(a) * 37, 304, math.sin(a) * 37), 2.8, CIEM, n=8, bev=0) for a in [z * math.pi / 4 + .39 for z in range(8)]]; Lh.rail([(math.cos(a) * 58, math.sin(a) * 58) for a in [z * math.pi / 4 + .39 for z in range(9)]], 248, 15); [Lh.tube((math.cos(a) * 60, 46, math.sin(a) * 60), (math.cos(a) * 41, 238, math.sin(a) * 41), 4, CIEM, n=8, bev=0) for a in [z * math.pi / 4 + .39 for z in range(8)]]; Lh.box(-17, 17, 4, 58, -86, -62, MUR2, 3); Lh.box(-10, 10, 8, 48, -90, -80, OKNO, 1); [Lh.box(-7, 7, 96 + i * 48, 116 + i * 48, -56 + i * 5, -46 + i * 5, OKNO, .6) for i in range(3)]; Lh.mast(0, 0, 360, 410, 1.6); Lh.lamp(0, 276, -10, 90, (1, .66, .30)); Lh.lamp(0, 60, -130, 24)
    Lh.rail([(-150, -40), (-150, -190), (-46, -190)], 4, 30); Lh.rail([(46, -190), (150, -190), (150, -40)], 4, 30); Lh.box(-150, 150, 0, 4, -190, -100, BRUK[0], 1)
    for e in (-1, 1): Lh.box(e * 46 - 10, e * 46 + 10, 0, 92, -200, -180, MUR2, 3); Lh.box(e * 46 - 13, e * 46 + 13, 90, 100, -203, -177, CIEM, 2); Lh.box(e * 46 - 6, e * 46 + 6, 100, 114, -196, -184, BURSZ, 1); Lh.box(e * 128 - 5, e * 128 + 5, 4, 26, -150, -140, CIEM, 1); Lh.box(e * 128 - 6, e * 128 + 6, 26, 40, -151, -139, BURSZ, 1)
    Lh.box(-50, 50, 98, 110, -196, -184, CIEM, 2); Lh.box(-4, 4, 110, 146, -193, -187, STALOWA, 1); Lh.box(-14, 14, 126, 133, -193, -187, STALOWA, 1)
    g = random.Random(9); lit = 0; GRAVES = []                       # a layer of its own: the game shows as many as lie there (update408, jj 31.12: „cmentarz jest pusty, żadnych krzyży, jak nie ma ciał")
    for _ in range(0):                                               # (none in the town since update411; 900 tries till then) graves: a slab, a stone or a cross, a lantern by some
        a, u = g.uniform(5.4, 15.4), g.uniform(-19, -3); h = hill(a, u); x, d = (a * CA + u * SA) * 100, (-a * SA + u * CA) * 100
        if h <= 0 or lit > 74 or any(abs(hill(a + p, u + q) - h) > 1 for p, q in ((-.42, 0), (.42, 0), (0, -.55), (0, .6), (-.35, -.5))) or math.hypot(x - Lh.x, d - Lh.d) < 175 or any(math.hypot(x - p, d - q) < 52 for p, q in FREE_G) if (FREE_G := globals().setdefault('FREE_G', [])) is not None else 0: continue
        FREE_G.append((x, d)); lit += 1; S = At.__new__(At); S.x, S.d, S.h, S.key = x, d, h + 6, 'hill'; WH[0] = 'S_graves'; GRAVES.append(seen(x, d, h + 6)); m = (MUR2, MUR, BLACHA)[lit % 3]; S.box(-9, 9, -6, 3, -26, -4, CIEM, 1.4)
        if lit % 3: S.side_([(-9, 0), (-9, 24), (-5, 31), (5, 31), (9, 24), (9, 0)], -2, 4, m, 1.4)
        else: S.box(-2.6, 2.6, 0, 36, -1, 4, m, .8); S.box(-10, 10, 21, 26, -1, 4, m, .8)
        if lit % 4 == 0: S.box(13, 19, 0, 9, -14, -8, CIEM, .6); S.box(13.8, 18.2, 2, 8, -14.8, -7.2, BURSZ, .4)
    WH[0] = 'GRUNT'
    # ══ the ways between them ══
    c = lambda s, x, d: (s.x + x, s.d + d)
    P0 = lambda px, py, h=L1: ground(px, py, h)
    way([c(T_, 150, 45), c(C, 120, -150), c(C, 520, -130)], L1); way([c(C, 520, -130), c(K, 130, -150), (E.x - 44, -300)], L1, 76); [way([c(q, x, d), c(q, x, d - 26)], L1, 60, lamps=False) for q, x, d in ((C, 244, -103), (K, 130, -87))]; way([(100, E.d - 113), (100, M_.d + 257)], L1, 70)
    for q, x0, x1 in ((Rg, -300, 300), (N_, 0, 300)):               # what holds up a yard that reaches out over the edge
        q.use(); d0 = -86 if q is Rg else -76
        for i in range(5 if q is Rg else 3): x = x0 + (x1 - x0) * i / (4 if q is Rg else 2); [q.tube((x + e, -34, d0 + 6), (x, -190, d0 + 74), 4.4, STALOWA, n=12, bev=0) for e in (-14, 14)]; q.box(x - 22, x + 22, -46, -32, d0 - 2, d0 + 14, MUR2, 2)
    way([c(B_, 566, 90), c(A, -48, -70)], 0, 74); way([c(Rg, 340, -20), c(N_, -44, -20)], L2, 60)
    x, d = P0(1249, 978, 0); way([c(A, 905, -160), (x, d + 92)], 0, 74); S = At.__new__(At); S.x, S.d, S.h, S.key = x - 105, d, 0, 'GR'; WH[0] = 'GRUNT'; S.tube((105, -30, 0), (105, 9, 0), 92, MUR, n=56, bev=2); S.tube((105, 9, 0), (105, 10.4, 0), 78, BRUK[1], n=56, bev=.6); S.tube((105, 10, 0), (105, 11, 0), 60, ZOL, n=56, bev=.1); S.tube((105, 10.4, 0), (105, 11.6, 0), 52, BRUK[0], n=56, bev=.1); [S.box(105 + math.cos(a) * 85 - 5, 105 + math.cos(a) * 85 + 5, 9, 14, math.sin(a) * 85 - 5, math.sin(a) * 85 + 5, ZIM, .8) for a in [z * math.pi / 4 for z in range(8)]]; S.lamp(105, 80, 0, 24, (.7, .86, 1)); DRONE = (x, d)      # a landing place
    [S.box(97 + i * 5, 100 + i * 5, 11, 12.2, -26, 26, ZOL, .1) for i in (0, 3)]; S.box(97, 115, 11, 12.2, -3, 3, ZOL, .1); [S.box(216 + i * 26, 236 + i * 26, 0, 20 + i % 2 * 6, -30 + i * 9, -8 + i * 9, (MUR2, N.POMAR, CIEM)[i % 3], 2) for i in range(3)]
    WH[0] = 'S_drone'; S.box(74, 136, 24, 44, -16, 16, N.POMAR, 7); S.box(118, 140, 30, 50, -12, 12, BLEK, 4); S.box(86, 112, 44, 48, -9, 9, CIEM, 1.4); [S.tube((q, 34, e * 14), (q, 34, e * 34), 3, STALOWA, n=10) for q in (84, 124) for e in (-1, 1)]; [S.tube((q, 26, e * 36), (q, 42, e * 36), 11, N.LUFA, n=24, bev=2) for q in (84, 124) for e in (-1, 1)]; [S.tube((q, 24, e * 36), (q, 26.4, e * 36), 8, BLEK, n=20, bev=.4) for q in (84, 124) for e in (-1, 1)]; [S.box(q - 2, q + 2, 11, 28, e * 12 - 2, e * 12 + 2, STALOWA, .5) for q in (84, 124) for e in (-1, 1)]; WH[0] = 'GRUNT'
    from iso_crew import Crew; CR = Crew(kit, dict(CIEMNA=N.CIEMNA, STAL=N.STAL, PALE=N.PALE))
    for q, x, d, suit, f, a in ((A, 280, 40, 'phoenix', 'B', 'idle'), (A, 120, 330, 'terra', 'R', 'idle'), (B_, 268, -40, 'aquarius', 'L', 'idle'), (M_, 40, -92, 'pegasus', 'R', 'idle'), (M_, 330, -100, 'phoenix', 'L', 'idle'), (N_, 110, -40, 'terra', 'R', 'idle'), (C, 90, -60, 'terra', 'R', 'idle'), (Lh, 60, -80, 'terra', 'B', 'idle')): CR.man(kit.SH.P(q.x + x, q.y(5), q.d + d), suit, f, a, .15, where='LUDZIE')
    # the rounds the game's own men walk: the points (x, d, up), who, `in`: behind the hangar's near posts
    r_ = lambda q, L: [(q.x + x, q.d + d, q.h + 5) for x, d in L]
    WALK += [dict(at=r_(A, ((60, -96), (1230, -96))), who='terra'), dict(at=r_(A, ((880, 36), (330, 120), (180, 330))), who='phoenix', into=1), dict(at=r_(A, ((1080, 250), (760, 40), (980, 30))), who='terra', into=1), dict(at=r_(T_, ((150, 45),)) + r_(C, ((120, -150), (520, -130))) + r_(K, ((130, -150),)), who='aquarius'), dict(at=r_(K, ((150, -150),)) + [(E.x - 44, -300, L1 + 5), (100, E.d - 113, L1 + 5), (100, M_.d + 230, L1 + 5)], who='terra'),
             dict(at=r_(M_, ((-40, -140), (180, -150), (180, -60))), who='pegasus'), dict(at=r_(Rg, ((-250, -78), (330, -30))) + r_(N_, ((-30, -20), (52, -34))), who='terra'), dict(at=[(A.x + 905, A.d - 150, 5), (DRONE[0], DRONE[1] + 100, 5)], who='pegasus'), dict(at=r_(B_, ((20, -44), (540, -44))), who='terra')]
    terrain(); cliffs()

def main():
    out = os.path.abspath(ARGS[1]); k = float(ARGS[2]) if len(ARGS) > 2 else 1; ns = int(ARGS[3]) if len(ARGS) > 3 else 32; os.makedirs(out, exist_ok=True); sc = bpy.context.scene; look = 'look' in ARGS; only = [a for a in ARGS[4:] if a != 'look']
    kit.light(); L = bpy.data.lights; L['Slonce'].energy *= .85; L['Slonce'].color = (.70, .80, 1.0); L['Wypelnienie'].energy *= 1.0; L['Kontra'].energy *= .8; LC = bpy.context.view_layer.layer_collection.children
    cam = eye(*VIEW['B'], ZOOM, (SA * SE * RISE, CA * SE * RISE, 1.0 + CE * RISE)) or sc.camera; moving = [c.name for c in LC if c.name.startswith('S_')]
    def show(*n):
        """These collections and the lamps; nothing: everything that stands still."""
        for c in LC: c.exclude = (c.name not in n and c.name != 'LAMPY') if n else (c.name in moving and not look)
    def shoot(name, k, n, pen): kit.picture(W, H, os.path.join(out, name + '.png'), k, n, pen); sc.render.use_freestyle = bool(pen); bpy.context.view_layer.freestyle_settings.use_culling = True; bpy.ops.render.render(write_still=True); print('ok', name, len(bpy.data.objects), flush=True)
    show(); J = dict(m=dict(zip('oxdh', [[round(v, 4) for v in q] for q in (seen(0, 0, 0), *[[a - b for a, b in zip(seen(*[100 if i == j else 0 for j in range(3)]), seen(0, 0, 0))] for i in range(3)])])),
        ship=dict(at=[A.x + BERTH[0], A.d + BERTH[1], 44], k=round(SHIP * W / ZOOM / 103.2, 5)), open=[[A.x, A.d - 8, 6], [A.x + HX, A.d - 8, 6], [A.x + HX, A.d - 8, HH - 8], [A.x, A.d - 8, HH - 8]], crane=dict(x=B_.x, d=B_.d + CRANE['d'], **{q: CRANE[q] for q in ('spots', 'high', 'top', 'up')}), cab=CAB, dish=DISH, carts=CARTS, drone=DRONE, ring=dict(at=[Rg.x, Rg.d - 40, L2 + HH_], r=RR - 34, gap=[27, 32], n=44), light=[Lh.x, Lh.d, L3 + 275 * Lh.Z], nox=[M_.x - 34, M_.d - 128, L1 + 5], man=round(W / ZOOM / 103.2, 5), blink=BLINK, steam=STEAM, walk=WALK, graves=[[round(v) for v in q] for q in sorted(GRAVES, key=lambda q: math.hypot(q[0] - LX, q[1] - LY))])
    json.dump(J, open(os.path.join(out, 'town.json'), 'w'), default=float)
    if 'patch' in only:                                              # a corner of the picture again: x0 y0 x1 y1, laid into town.png
        from PIL import Image
        x0, y0, x1, y1 = (int(v) for v in only[only.index('patch') + 1:][:4]); kit.window(x0, y0, x1, y1, W, H); shoot('patch', k, ns, 1.1); T = Image.open(os.path.join(out, 'town.png')).convert('RGBA'); q = Image.open(os.path.join(out, 'patch.png')).convert('RGBA'); T.paste(q, (round(x0 * k), round(y0 * k))); T.save(os.path.join(out, 'town.png')); print('patched', q.size); return
    if not only or 'town' in only: shoot('town', k, ns, 0 if look else 1.1)
    if look: return
    from bpy_extras.object_utils import world_to_camera_view as wv
    if not only or 'bits' in only:                                   # what moves, each a picture of its own, with where it was drawn
        at = json.load(open(os.path.join(out, 'bits.json'))) if os.path.exists(os.path.join(out, 'bits.json')) else {}
        def bit(name, n=1, pose=None):
            show(name); obs = [o for o in bpy.data.collections[name].objects if o.type in ('MESH', 'CURVE')]; q = []
            for f in range(n):
                if pose: pose(f)
                bpy.context.view_layer.update(); q += [wv(sc, sc.camera, o.matrix_world @ Vector(c)) for o in obs for c in o.bound_box]
            x0, x1, y0, y1 = max(0, int(min(v.x for v in q) * W) - 3), min(W, int(max(v.x for v in q) * W) + 4), max(0, int((1 - max(v.y for v in q)) * H) - 3), min(H, int((1 - min(v.y for v in q)) * H) + 4); kit.window(x0, y0, x1, y1, W, H)
            for f in range(n):
                if pose: pose(f)
                shoot('bit_%s_%02d' % (name[2:], f), 1, max(24, ns), 1.0)
            sc.render.use_border = False; at[name[2:]] = dict(x=x0, y=y0, w=x1 - x0, h=y1 - y0, n=n)
        for c in moving:
            if c != 'S_dish': bit(c)
        obs = {o: o.matrix_world.copy() for o in bpy.data.collections['S_dish'].objects}; c0 = kit.SH.P(DISH[0], G - L1 - 492, DISH[1])
        def turn(f):
            R = Matrix.Translation(c0) @ Matrix.Rotation(math.radians(25 - 100 * f / 23), 4, 'Z') @ Matrix.Translation(-c0)      # it looks from side to side
            for o, m in obs.items(): o.matrix_world = R @ m
        bit('S_dish', 24, turn); turn(0); json.dump(at, open(os.path.join(out, 'bits.json'), 'w'))
    if only and 'ids' not in only and 'lamps' not in only: return
    # the lamps alone: everything that does not shine is black. And which picture belongs to whom: every building in a colour of its own
    LIT = ('Swietlik', 'Okno', 'Bursztyn', 'Fiolet', 'Blekit', 'Czerwone', 'Wnetrze', 'Zimna', 'Lampa', 'Swiat'); sc.cycles.use_denoising = False
    def flat(n, c): m = bpy.data.materials.new('id ' + n); m.use_nodes = True; q = m.node_tree.nodes; q.clear(); e = q.new('ShaderNodeEmission'); e.inputs[0].default_value = (*c, 1); o = q.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(e.outputs[0], o.inputs[0]); return m
    none = flat('nic', (0, 0, 0)); held = {}
    def paint(fn):
        for c in bpy.data.collections:
            for o in c.objects:
                if o.type not in ('MESH', 'CURVE') or not o.material_slots: continue
                if o.name not in held: held[o.name] = [(z.material.name if z.material else '') for z in o.material_slots]
                for z, n in zip(o.material_slots, held[o.name]): z.link = 'OBJECT'; z.material = fn(c.name, n) or bpy.data.materials.get(n)
    show(); [setattr(o, 'hide_render', True) for o in bpy.data.objects if o.type == 'LIGHT']; paint(lambda c, n: None if n.startswith(LIT) else none); kit.picture(W, H, os.path.join(out, 'lamps.png'), 1, 24, 0); sc.cycles.use_denoising = False; sc.cycles.max_bounces = 0; sc.render.use_freestyle = False; bpy.ops.render.render(write_still=True); print('ok lamps', flush=True)
    ids = {'B_' + key: (i + 1) / 16. for i, key in enumerate(KEYS)}; ids['B_lift'] = 12 / 16.; ids['S_dish'] = 6 / 16.; mats = {}
    def whose(c, n):
        """Red: the place; green: it stands before what moves; blue: a colour of its own (the containers, the posters, the people), never the house's."""
        q = (ids.get(c.replace('_front', ''), 0), 1. if c.endswith('_front') else 0., 1. if n.startswith(('Kontener', 'Papier', 'Twarz')) or c == 'LUDZIE' else 0.)
        if q not in mats: mats[q] = flat(str(q), q)
        return mats[q]
    show(); LC['S_dish'].exclude = False; paint(whose); sc.cycles.pixel_filter_type = 'BOX'; sc.cycles.filter_width = .01; kit.picture(W, H, os.path.join(out, 'ids.png'), 1, 1, 0); sc.view_settings.view_transform = 'Raw'; sc.cycles.use_denoising = False; sc.render.use_freestyle = False; bpy.ops.render.render(write_still=True); print('ok ids', flush=True)

def warm(rgb, lo=.40):
    """What on a picture is Terra's orange and turns to the house's own colour (jj 26.12: „tylko pomarańczowe elementy"): 0..1 a pixel."""
    import numpy as np
    c = rgb.astype(float) / 255; mx, mn = c.max(-1), c.min(-1); s_ = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0); r, g_, b_ = c[..., 0], c[..., 1], c[..., 2]; h = np.where(mx == r, 60 * (g_ - b_) / np.maximum(mx - mn, 1e-6), 999)
    return np.clip((s_ - lo) / .16, 0, 1) * np.clip((mx - .10) / .08, 0, 1) * np.clip((h - 6) / 7, 0, 1) * np.clip((56 - h) / 8, 0, 1)
def pack(d):
    if os.path.exists(os.path.join(d, 'hall.png')): pack_hall(d)
    if os.path.exists(os.path.join(d, 'ids.png')): pack_town(d)
def pack_hall(d):
    """The hangar's hall (iso_hangar.py): the picture, and its orange — never the fires on the Earth in the gate."""
    import numpy as np
    from PIL import Image, ImageFilter
    ART = os.path.join(HERE, '..', '..', 'art'); T = Image.open(os.path.join(d, 'hall.png')).convert('RGB').resize((W, H), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.0, percent=45, threshold=0)); E = np.array(Image.open(os.path.join(d, 'hallmask.png')).convert('L').resize((W, H)).filter(ImageFilter.MaxFilter(5))) > 60; T.save(os.path.join(ART, 'iso_hangar.webp'), quality=87, method=6)
    w = np.full((H, W, 4), 255, np.uint8); w[..., 3] = np.array(Image.fromarray((warm(np.array(T), .44) * ~E * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.8))); Image.fromarray(w).save(os.path.join(ART, 'iso_hangar_mask.webp'), quality=60, method=6); [print(n, os.path.getsize(os.path.join(ART, n)) // 1024, 'KB') for n in ('iso_hangar.webp', 'iso_hangar_mask.webp')]
def pack_town(d):
    import numpy as np
    from PIL import Image, ImageFilter
    ART = os.path.join(HERE, '..', '..', 'art'); rd = lambda n, mode='RGBA', how=Image.LANCZOS: Image.open(os.path.join(d, n)).convert(mode).resize((W, H), how); T = rd('town.png'); I = np.array(rd('ids.png', 'RGB', Image.NEAREST)); J = json.load(open(os.path.join(d, 'town.json'))); B = json.load(open(os.path.join(d, 'bits.json')))
    save = lambda im, n, q=88: (im.save(os.path.join(ART, n + '.webp'), quality=q, method=6), print(n, im.size, os.path.getsize(os.path.join(ART, n + '.webp')) // 1024, 'KB')); sharp = lambda im: Image.merge('RGBA', (*im.convert('RGB').filter(ImageFilter.UnsharpMask(radius=1.0, percent=45, threshold=0)).split(), im.getchannel('A')))
    who = np.round(I[..., 0] / 255. * 16).astype(int); front = I[..., 1] > 120; own = I[..., 2] > 120; T = sharp(T); save(T, 'iso_town', 92)
    m = Image.fromarray((front * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.6)); b = m.getbbox(); q = T.copy(); q.putalpha(Image.fromarray(np.minimum(np.array(m), np.array(T.getchannel('A'))))); save(q.crop(b), 'iso_town_front'); J['front'] = dict(x=b[0], y=b[1])
    # the lamps and the light about them, to be laid on again: brighter at night, trembling
    a = np.array(rd('lamps.png', 'RGB').resize((W // 2, H // 2), Image.LANCZOS)).astype(float); blur = lambda r: np.array([np.array(Image.fromarray(a[..., i].astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), float) for i in range(3)]).transpose(1, 2, 0); g = np.clip(a * .30 + blur(3) * .8 + blur(9) * 1.1 + blur(24) * 1.2, 0, 255); save(Image.fromarray(g.astype(np.uint8)), 'iso_town_lamps', 80)
    # what is Terra's orange: of the picture, and of the lamps
    k = warm(np.array(T.convert('RGB'))) * ~own; k = np.array(Image.fromarray((k * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.8))); w = np.full((H, W, 4), 255, np.uint8); w[..., 3] = k; save(Image.fromarray(w), 'iso_town_mask', 60)
    k = np.array(Image.fromarray((warm(g, .30) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3))); w = np.full((H // 2, W // 2, 4), 255, np.uint8); w[..., 3] = k; save(Image.fromarray(w), 'iso_town_lampmask', 50)
    # what moves, on one sheet
    L = [(n, f) for n, v in B.items() for f in range(v['n'])]; x = y = row = 0; P = []
    for n, f in L:
        v = B[n]
        if x + v['w'] > 1400: x, y, row = 0, y + row, 0
        P.append((n, f, x, y)); x += v['w'] + 1; row = max(row, v['h'] + 1)
    S = Image.new('RGBA', (1400, y + row)); at = {}
    for n, f, x, y in P: v = B[n]; S.paste(Image.open(os.path.join(d, 'bit_%s_%02d.png' % (n, f))).convert('RGBA').resize((v['w'], v['h']), Image.LANCZOS), (x, y)); at.setdefault(n, dict(x=v['x'], y=v['y'], w=v['w'], h=v['h'], at=[]))['at'] += [x, y]
    S = S.crop((0, 0, max(x + B[n]['w'] for n, f, x, y in P), y + row)); save(sharp(S), 'iso_town_bits'); J['bits'] = at
    J['graves'] = [q for q in J['graves'] if q[0] < W - 12 and all(who[max(0, min(H - 1, q[1] + b)), max(0, min(W - 1, q[0] + a))] in (0, 9) for a, b in ((0, 0), (0, -20), (-14, -8), (14, -8)))]      # on the bare hill: none before the café
    J['at'] = {}; y_, x_ = np.nonzero(who == 12); J['shaft'] = [int(x_.min()), int(y_.min()), int(x_.max() - x_.min()), int(y_.max() - y_.min())]      # what is seen of the lift: lower down it runs behind the rock
    for i, key in enumerate(KEYS):
        z = Image.fromarray(((who == i + 1) * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(5)); b = z.getbbox(); c = np.nonzero(np.array(z).any(0))[0]; mid = LABEL.get(key, (b[0] + b[2]) // 2); col = np.nonzero(np.array(z)[:, max(0, mid - 70):mid + 70].any(1))[0]; J['at'][key] = dict(x=b[0], y=b[1], w=b[2] - b[0], h=b[3] - b[1], lx=mid, ly=int(col[0]) if len(col) else b[1]); print(key, J['at'][key])
    z, rows, old = who[::2, ::2], [], None      # in the script, not a picture: the game asks whose a pixel is, and a page opened from a folder may not read a picture's
    for r in z:
        e = np.flatnonzero(np.diff(r)) + 1; q = ' '.join(chr(97 + r[a]) + np.base_repr(b - a, 36).lower() if b - a > 1 else chr(97 + r[a]) for a, b in zip([0, *e], [*e, len(r)])); rows.append('.' if q == old else q); old = q
    J['ids'] = dict(w=z.shape[1], h=z.shape[0], rows='/'.join(rows)); print('ids', len(J['ids']['rows']) // 1024, 'KB')
    open(os.path.join(HERE, '..', '..', 'js', 'isotown.js'), 'w', encoding='utf-8').write("/* THE HOME BASE IN 3D (update407): where everything lies on art/iso_town.webp, for js/isobase.js. `m`: the picture's own axes (100 px along, away, up),\n * all places in the model's measure (x, away, up); `ids`: whose each pixel of the picture at half its size is (a letter a place, in the order of tools/blender/iso_town.py KEYS, and how many of it stand in a row).\n * Written by tools/blender/iso_town.py — not by hand. */\nwindow.IsoTown = " + json.dumps(J, separators=(',', ':')) + ';\n')
LABEL = {}                                                           # where a label stands, if not over the middle of its place
if __name__ == '__main__': pack(ARGS[2]) if ARGS[1] == 'pack' else main()
