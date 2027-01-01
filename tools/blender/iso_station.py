"""THE HALL OF A PORT, INSIDE THE STATION (update412, jj 1.01.2027 13:26: „stacja ma być w kosmosie na orbicie Księżyca, jednak powinno to wyglądać podobnie jak hangar w bazie, z oknem i widokiem na Ziemię zniszczoną, ale
w środku hangar; sklepiki zrób tak, żeby było ładnie, logicznie i dobrze, jak najbardziej realna grafika”): a hall like the one at home, closed all round, and along its far side a window as tall as the hall: black sky,
the burnt Earth, the Moon going by below, the station's own wings. Our ship stands in its berth behind a barrier; before the berth runs the promenade, and on it one long building with six shops in a row, door by door (the
shops themselves are pictures of their own, tools/blender/iso_stalls.py). By her stern the pumps and the cargo, by her bow the customs' gate, benches and green things under glass for whoever waits.
    python3 tools/blender/iso_station.py <dir> [k 1] [samples 24]      station.png (nothing behind the glass)
    python3 tools/blender/iso_station.py pack <dir>                    art/iso_port.webp"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True; PARGS = sys.argv[:]; HOWFAR = .86      # how near one stands: a port is a bigger hall than the one at home (js/isobase.js PLACES.port.k)
if PARGS[1] == 'pack':
    import numpy as np
    from PIL import Image, ImageFilter
    src_ = open(os.path.join(HERE, '..', 'orrery.py'), encoding='utf-8').read(); exec(src_[src_.index('def h3('):src_.index('n = N * K;')])
    W, H = 1920, 1080; r = np.random.RandomState(9); im = np.zeros((H, W, 3)); xs, ys = r.randint(1, W - 1, 2600), r.randint(1, H - 1, 2600); im[ys, xs] = (r.rand(2600) ** 3 * 230 + 20)[:, None] * np.stack([.9 + .1 * r.rand(2600)] * 3, -1); xs, ys = r.randint(2, W - 2, 60), r.randint(2, H - 2, 60)
    for a, b in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)): im[ys + b, xs + a] += (235 if a == b == 0 else 90)
    X, Y = np.meshgrid(np.arange(W) + .5, np.arange(H) + .5)
    def globe(cx, cy, R, fn, sun, rim=None, rimw=26):
        global im
        x, y = (X - cx) / R, (Y - cy) / R; q = x * x + y * y; z = np.sqrt(np.clip(1 - q, 0, 1)); a = np.clip((1 - np.sqrt(q)) * R / 1.4, 0, 1)[..., None]
        if rim is not None: d = (np.sqrt(q) - 1) * R; im = im + np.array(rim) * (np.exp(-np.clip(d, 0, None) / rimw) * (d > -2) * np.clip((-x * sun[0] * -1 - y * -sun[1]) + .55, 0, 1))[..., None]
        P = np.stack([x, y, z], -1); s = np.array(sun) / np.linalg.norm(sun); L = np.clip(P @ s, 0, 1)[..., None]; im = im * (1 - a) + np.clip(fn(P) * (.05 + 1.15 * L ** .8), 0, 255) * a
    def moon(P):
        h = fbm(P * 26, 7, 71, .55); m = np.clip((fbm(P * 7 + 3, 5, 73) - .50) * 7, 0, 1)[..., None]; c = np.array([146, 143, 140]) * (1 - m) + np.array([74, 74, 79]) * m; q = np.random.RandomState(31); e = np.zeros(P.shape[:2])
        for _ in range(420):
            u = np.array([q.uniform(-.56, .56), q.uniform(-.99, -.42), 0]); u[2] = np.sqrt(max(.01, 1 - min(.99, u[0] ** 2 + u[1] ** 2))); u /= np.linalg.norm(u); k = .004 * (11 ** (q.rand() ** 2.6)); d = np.arccos(np.clip(P @ u, -1, 1)) / k; w = P - u; lit = (w[..., 0] * .8 + w[..., 1] * .6) / k; e += np.where(d < 1, .55 * lit * np.clip(1 - d ** 6, 0, 1), 0) - np.where((d >= 1) & (d < 1.35), .55 * lit / np.maximum(d, .1) * (1.35 - d) / .35, 0)
        gy, gx = np.gradient(h); z_ = np.clip(P[..., 2] * 1.5, .06, 1); return c * (.92 * np.clip(1 + z_ * (11 * (-gx * .8 - gy) + .9 * e), .35, 1.6))[..., None]
    def earth(P):
        a, b = np.cos(.5), np.sin(.5); P = np.stack([P[..., 0] * a + P[..., 2] * b, P[..., 1], -P[..., 0] * b + P[..., 2] * a], -1); e = fbm(P * 1.7 + 1.2, 8, 11); land = np.clip((e - .50) * 14, 0, 1)[..., None]; c = ramp(e, [(.2, (16, 24, 34)), (.5, (44, 56, 66))]) * (1 - land) + ramp(fbm(P * 6, 7, 5), [(.25, (62, 44, 30)), (.55, (130, 98, 66)), (.8, (182, 150, 108))]) * land
        w = P + .35 * (fbm(P * 2.2 + 9, 4, 8)[..., None] - .5); cl = np.clip((fbm(w * np.array([2.2, 4.4, 2.2]), 8, 21) - .49) * 5, 0, 1)[..., None]; c = c * (1 - cl * .55) + np.array([120, 106, 96]) * cl * .55      # after the fall: ash over dead seas, and the fires along the cracks
        r1, r2 = np.abs(fbm(P * 2.6 + 4, 7, 41) - .5), np.abs(fbm(P * 5.2 + 8, 6, 43) - .5); w1, w2 = np.clip((fbm(P * 1.6 + 2, 4, 47) - .46) * 6, 0, 1), .6 * np.clip((fbm(P * 2.1 + 6, 4, 49) - .54) * 8, 0, 1); core = np.exp(-(r1 / .0050) ** 2) * w1 + np.exp(-(r2 / .0045) ** 2) * w2; halo = np.exp(-(r1 / .022) ** 2) * w1 + np.exp(-(r2 / .018) ** 2) * w2; return c * .85 + np.array([150, 42, 10]) * np.clip(halo, 0, 1)[..., None] + np.array([300, 150, 40]) * np.clip(core, 0, 1)[..., None]
    globe(556, 318, 132, earth, (-.72, -.42, .55), (92, 84, 92), 10); globe(770, 1392, 1010, moon, (-.70, -.55, .46))
    im = np.clip(im, 0, 255); t = (X + Y * .62) % 330; sh = np.exp(-((t - 90) / 26) ** 2) + .6 * np.exp(-((t - 150) / 9) ** 2); im = im * .96 + np.array([9, 12, 15]) * sh[..., None] + np.array([3, 4, 6]); D = Image.open(os.path.join(PARGS[2], 'station.png')).convert('RGBA').resize((W, H), Image.LANCZOS); d = np.array(D).astype(float); a = d[..., 3:] / 255; rgb = np.array(D.convert('RGB').filter(ImageFilter.UnsharpMask(radius=1, percent=45, threshold=0))).astype(float); S = Image.fromarray((im * (1 - a) + rgb * a).astype(np.uint8)); p = os.path.join(HERE, '..', '..', 'art', 'iso_port.webp'); S.save(p, quality=88, method=6); print('port', os.path.getsize(p) // 1024, 'KB'); sys.exit()
SRCH = open(os.path.join(HERE, 'iso_hangar.py'), encoding='utf-8').read()
def part(a, b): i = SRCH.index(a); return SRCH[i:SRCH.index(b, i)]
__file__ = os.path.join(HERE, 'iso_hangar.py'); sys.argv = [sys.argv[0], 'x', 'empty']; ARGS = sys.argv[:]; os.environ['PORT'] = '1'
exec(compile(SRCH[:SRCH.index('# ── the floor: plates')], __file__, 'exec'))      # its metals, its box and its tube
import re
for q_ in ('def line(', 'def crate(', 'def tank(', 'from iso_tug', 'TM = ', 'def cart(', 'def chest(', 'def stairs(', 'def area('): i_ = SRCH.index('\n' + q_) + 1; exec(compile(SRCH[i_:i_ + re.search(r'\n(?=\S)', SRCH[i_:]).start()], __file__, 'exec'))
random.seed(21); X0, X1, D0, WD = -1700, 1660, -1700, 620           # the hall: along, and from the near edge of the picture to the window
BIEL = m_('Pancerz stacji', (.34, .345, .35), (.62, .62, .61), wear=.55, dirt=.5); BIEL2 = m_('Pancerz stacji 2', (.215, .222, .235), (.52, .52, .52), wear=.7); FOLIA = m_('Folia', (.48, .30, .08), (.8, .62, .3), rough=.32, metallic=.85, wear=.5, grain=.5, scale=6); OGNIWO = m_('Ogniwa', (.012, .028, .085), (.10, .16, .30), rough=.22, metallic=.55, wear=.3, dirt=.2); CZER = glow('Czerwona stacji', (1, .10, .05), 1.4, 18)
ZIELEN = [m_('Lisc %d' % i, c, (.30, .36, .18), metallic=0, rough=.6, wear=.3, dirt=.2) for i, c in enumerate(((.035, .110, .030), (.055, .150, .040), (.080, .130, .030)))]; ZIEMIA = m_('Ziemia', (.050, .034, .022), (.10, .08, .06), metallic=0, rough=1); DREWNO = m_('Lawka', (.170, .100, .055), (.34, .24, .15), metallic=0, rough=.5); JASNA = [m_('Plyta promenady %d' % i, c, (.55, .55, .54), wear=.5, dirt=.45, rough=.45, scale=3.0) for i, c in enumerate(((.255, .256, .258), (.225, .228, .232), (.285, .284, .280)))]; GRANAT = m_('Granat', (.045, .060, .095), (.30, .32, .36), wear=.6)
# ── the floor: the berth's worn plates, the promenade's light ones, a gutter of lamps between the two ──
PR = (-820, -356)                                                    # the promenade: from, to (away)
bx_(X0, X1, G + 8, G + 40, D0, WD + 10, CIEM, 0)
for i in range(int((X1 - X0) / 150)):
    for j in range(8):
        x, d = X0 + i * 150, PR[1] + 14 + j * 120
        if d > WD - 10: continue
        bx_(x + 1.5, x + 148.5, G + random.choice((0, 0, .8)), G + 12, d + 1.5, min(WD, d + 118.5), random.choice(PL), 2.2); [bolt(x + a, G - .6, d + b_, PL[2], 2.0) for a in (10, 140) for b_ in (10, 110) if d + b_ < WD - 6]
        if random.random() < .22: bx_(x + 30, x + 82, G - 1.4, G + 2, d + 30, d + 74, CIEM, 1); [bx_(x + 33 + q * 8, x + 37 + q * 8, G - 2.6, G, d + 33, d + 71, PL[0], .5) for q in range(6)]
for i in range(int((X1 - X0) / 100)):
    for j in range(5): x, d = X0 + i * 100, PR[0] + j * 92.8; bx_(x + 1, x + 99, G - 3, G + 12, d + 1, d + 91.8, JASNA[(i * 2 + j) % 3 if random.random() < .8 else 0], 1.6)
for i in range(int((X1 - X0) / 150)):
    for j in range(8): x, d = X0 + i * 150, D0 + j * 109; bx_(x + 1.5, x + 148.5, G, G + 12, d + 1.5, d + 107.5, random.choice(PL), 2.2)
for d in (PR[0] - 8, PR[1] + 5): bx_(X0, X1, G - 5, G + 6, d - 8, d + 8, FIL, 1.5); [bx_(x, x + 40, G - 6.4, G - 4, d - 2.4, d + 2.4, TURK, .6) for x in range(X0 + 20, X1 - 40, 120)]
bx_(X0, X1, G - 4, G - 2.6, -700, -692, GRANAT, .2); bx_(X0, X1, G - 4, G - 2.6, -684, -680, GRANAT, .2)
# the berth: a frame of hazard stripes, its number, the line she is brought in along
for d in (-150, 190):
    for x in range(-90, 990, 30): prism([(x, G - 1.3), (x + 15, G - 1.3), (x + 15, G), (x, G)], d - 7, d + 7, LINIA, .1, where=H_); prism([(x + 15, G - 1.2), (x + 30, G - 1.2), (x + 30, G), (x + 15, G)], d - 7, d + 7, CIEM, .1, where=H_)
for x in (-96, 996): bx_(x - 6, x + 6, G - 1.4, G, -157, 197, LINIA, .2)
[line(x, x + 50, 14, 21) for x in range(-760, -130, 92)]; [line(x, x + 50, 14, 21) for x in range(1040, 1500, 92)]
for x in range(-60, 980, 170): [bx_(x, x + 26, G - 4, G, d - 3, d + 3, CIEPLA, .8) for d in (-172, 212)]
def rail(a, b, gap=()):                                             # a rail along the edge: posts and two wires
    n = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) / 70)); P_ = [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n + 1)]; [cy_((x, G, d), (x, G - 42, d), 2.2, STAL, n=10) for x, d in P_]
    for p, q in zip(P_, P_[1:]): [cy_((p[0], G - h, p[1]), (q[0], G - h, q[1]), 1.5, LINIA if h > 30 else STAL, n=8, bev=0) for h in (40, 22)]
def barrier(x0, x1, d):                                          # between the berth and the promenade: glass in steel, a lit foot
    n = max(1, round((x1 - x0) / 120))
    for i in range(n + 1): x = x0 + (x1 - x0) * i / n; bx_(x - 5, x + 5, G - 50, G, d - 6, d + 6, STAL, 1.5)
    for i in range(n): a, b_ = x0 + (x1 - x0) * i / n + 8, x0 + (x1 - x0) * (i + 1) / n - 8; bx_(a, b_, G - 40, G - 8, d - 1.6, d + 1.6, SZKLO, .6)
    bx_(x0 - 6, x1 + 6, G - 55, G - 49, d - 7, d + 7, FIL, 2); bx_(x0, x1, G - 6, G - 1, d - 4, d + 4, GRANAT, 1)
SZKLO = bpy.data.materials.new('Szklo barierki'); SZKLO.use_nodes = True; _n = SZKLO.node_tree.nodes; _l = SZKLO.node_tree.links; _n.clear(); _o = _n.new('ShaderNodeOutputMaterial'); _m = _n.new('ShaderNodeMixShader'); _t = _n.new('ShaderNodeBsdfTransparent'); _g = _n.new('ShaderNodeBsdfGlossy'); _g.inputs['Roughness'].default_value = .12; _g.inputs['Color'].default_value = (.55, .68, .78, 1); _t.inputs['Color'].default_value = (.74, .84, .90, 1); _m.inputs[0].default_value = .22; _l.new(_t.outputs[0], _m.inputs[1]); _l.new(_g.outputs[0], _m.inputs[2]); _l.new(_m.outputs[0], _o.inputs[0])
barrier(-1400, -560, PR[1] + 40); barrier(1010, 1600, PR[1] + 40)
# ── the window: a sill with its heaters and its rail, posts like ribs of a ship, two bars, the header ──
SILL, HEAD, STEP = 74, 590, 440; WX = [132 + (i - 4) * STEP for i in range(8)]
bx_(X0, X1, G - SILL, G, WD, WD + 46, SCIA, 2); bx_(X0, X1, G - SILL - 12, G - SILL, WD - 20, WD + 50, FIL, 3); bx_(X0, X1, G - 16, G, WD - 12, WD + 4, CIEM, 2)
for i in range(int((X1 - X0) / 88)): x = X0 + i * 88; prism(cham(x + 4, G - SILL + 8, x + 84, G - 20, 6), WD - 7, WD, random.choice((SCIA, BIEL2, PL[1])), 2, where=H_); (i % 3 == 1) and [bx_(x + 14, x + 74, G - SILL + 16 + q * 8, G - SILL + 20 + q * 8, WD - 9.5, WD - 5, CIEM, .6) for q in range(4)]; (i % 6 == 4) and bx_(x + 24, x + 64, G - SILL + 20, G - SILL + 26, WD - 10, WD - 6, CIEPLA, .8)
for i, x in enumerate(WX):
    prism([(x - 46, G), (x - 30, G - 110), (x - 22, G - HEAD), (x + 22, G - HEAD), (x + 30, G - 110), (x + 46, G)], WD - 44, WD + 40, FIL, 4, where=H_); bx_(x - 13, x + 13, G - HEAD, G - 50, WD - 56, WD - 42, SCIA, 2.4); bx_(x - 3.4, x + 3.4, G - HEAD + 30, G - 130, WD - 60, WD - 55, TURK, 1); bx_(x - 56, x + 56, G - 22, G, WD - 64, WD + 10, CIEM, 3)
    [bx_(x - 34 + q * .02, x + 34 - q * .02, G - 150 - q, G - 136 - q, WD - 60, WD - 30, STAL if q % 260 else POMAR, 2) for q in range(0, 420, 130)]
bx_(X0, X1, G - 478, G - 466, WD - 4, WD + 12, STAL, 2); [bx_(x + 36, x + 44, G - HEAD, G - SILL, WD - 4, WD + 12, CIEM, 1.5) for x in WX]; [bx_(x - 44, x - 36, G - HEAD, G - SILL, WD - 4, WD + 12, CIEM, 1.5) for x in WX]      # one pane from post to post: a view, not a grating
bx_(X0, X1, G - HEAD - 130, G - HEAD, WD - 30, WD + 46, SCIA, 3); bx_(X0, X1, G - HEAD - 12, G - HEAD + 10, WD - 42, WD - 20, POMAR, 3); [bx_(x, x + 60, G - HEAD - 6, G - HEAD + 4, WD - 46, WD - 40, CIEM, .6) for x in range(X0, X1, 120)]
[cy_((X0, G - HEAD - 30 - q * 26, WD - 48), (X1, G - HEAD - 30 - q * 26, WD - 48), r_, m) for q, (r_, m) in enumerate(((8, LUFA), (12, STAL), (6, POMAR)))]
# ── the wall by her bow: ribs, plates, the customs' gate ──
XW = X1; bx_(XW, XW + 30, G - 900, G, D0, WD + 40, SCIA, 0)
for j in range(20):
    d = D0 + j * 120
    for k in range(7):
        y = G - 112 - k * 118
        beam(XW - random.choice((8, 14, 20)), XW, [(d + 5, y + 8), (d + 13, y), (d + 107, y), (d + 115, y + 8), (d + 115, y + 102), (d + 107, y + 110), (d + 13, y + 110), (d + 5, y + 102)], random.choice((SCIA, BIEL2, CIEM, PL[1])), 2.5, where=H_)
        if random.random() < .14: bx_(XW - 26, XW - 12, y + 44, y + 54, d + 18, d + 100, random.choice((TURK, CIEPLA)), 1)
        elif random.random() < .2: [bx_(XW - 24, XW - 10, y + 24 + q * 14, y + 31 + q * 14, d + 22, d + 96, CIEM, 1) for q in range(5)]
for d in (-760, -420, 340): bx_(XW - 70, XW + 10, G - 900, G, d - 34, d + 34, FIL, 6); bx_(XW - 80, XW - 66, G - 900, G - 60, d - 20, d + 20, SCIA, 3); bx_(XW - 85, XW - 78, G - 760, G - 130, d - 5, d + 5, TURK, 1); bx_(XW - 98, XW, G - 26, G, d - 52, d + 52, CIEM, 4)
def gate(d0, d1, h):                                                # a door a tractor goes through: two leaves, its frame, its lamps
    bx_(XW - 44, XW, G - h - 34, G, d0 - 34, d1 + 34, FIL, 6); bx_(XW - 50, XW - 40, G - h, G, d0, d1, CIEM, 2); m = (d0 + d1) / 2
    for a, b_ in ((d0 + 4, m - 2), (m + 2, d1 - 4)): [beam(XW - 58, XW - 46, [(a, G - 8 - q * h / 4), (b_, G - 8 - q * h / 4), (b_, G - 2 - (q + 1) * h / 4), (a, G - 2 - (q + 1) * h / 4)], (BIEL2, SCIA)[q % 2], 3, where=H_) for q in range(4)]
    [bx_(XW - 61, XW - 55, G - 30, G - 8, d0 + 10 + q * 32, d0 + 26 + q * 32, LINIA, .4) for q in range(int((d1 - d0) / 32))]; bx_(XW - 62, XW - 42, G - h - 26, G - h - 8, d0 + 20, d1 - 20, GRANAT, 2); bx_(XW - 64, XW - 60, G - h - 20, G - h - 14, d0 + 40, d1 - 40, CIEPLA, .6)
    for d in (d0 - 18, d1 + 18): bx_(XW - 56, XW - 42, G - 130, G - 96, d - 8, d + 8, EKRAN, 1.4)
gate(-60, 230, 230); gate(-670, -520, 170)
# ── the berth's own: pumps and tanks by her stern, a walk of steps, tools; the cargo ──
tank(-560, 380, 260, 62); tank(-900, 400, 260, 62); tank(1240, 450, 250, 60)
cart(1180, -40, -1, 1); cart(-420, -300, 1, 1) if False else None; stairs(640, 236); chest(520, 250); chest(-240, -70, 62, 66); chest(1080, 210, 66, 70)
def pump(x, d): prism(cham(x, G - 96, x + 54, G, 6), d, d + 44, BIEL2, 3, where=H_); bx_(x + 8, x + 46, G - 86, G - 58, d - 3, d + 2, EKRAN, 1); bx_(x + 8, x + 46, G - 50, G - 46, d - 3, d + 2, CIEPLA, .6); cy_((x + 27, G - 30, d - 8), (x + 27, G - 30, d + 2), 14, CIEM, n=30); pipe([(x + 27, G - 30, d - 10), (x + 30, G - 6, d - 40), (x + 90, G - 5, d - 70), (x + 190, G - 5, d - 60)], 5, GUMA, where=H_)
pump(-330, 200); pump(-420, 200)
for a in ((-700, 120), (-650, 120), (-600, 120), (-690, 170), (-640, 172), (1300, 200), (1350, 200), (1400, 204), (1330, 250)): crate(*a)
crate(-680, 126, y=G - 38); crate(-628, 126, 42, 34, G - 38); crate(1322, 206, y=G - 38); [cy_((400 + i * 26, G - 26, 262), (400 + i * 26, G, 262), 10, (BIALY, FIL, POMAR)[i % 3], n=24, bev=2) for i in range(4)]
for x in (-1060, -250, 560, 1370):                                   # under the window: a seat to look from, a rail
    x < 1300 and bx_(x, x + 190, G - 26, G - 20, WD - 110, WD - 72, DREWNO, 2); x < 1300 and [bx_(x + q, x + q + 8, G - 20, G, WD - 106, WD - 76, STAL, 1.5) for q in (20, 162)]
# ── the promenade: benches back to back, green under glass, the board with the departures, a bin, a lamp on a post ──
def bench(x, d, L=170):
    for e in (-1, 1): bx_(x, x + L, G - 27, G - 21, d + e * 20 - 16, d + e * 20 + 16, DREWNO, 2); beam(x + 4, x + L - 4, [(d + e * 5, G - 27), (d + e * 9, G - 27), (d + e * 5, G - 58), (d + e * 2, G - 58)][::e], DREWNO, 1, where=H_)
    [bx_(x + q, x + q + 7, G - 24, G - 3, d - 34, d + 34, STAL, 1.5) for q in (14, L - 21)]
def green(x, d, L=150, w=64):
    r = random.Random(int(x + d)); prism(cham(x, G - 34, x + L, G - 3, 7), d, d + w, BIEL, 4, where=H_); bx_(x + 7, x + L - 7, G - 36, G - 30, d + 7, d + w - 7, ZIEMIA, 1); bx_(x + 10, x + L - 10, G - 16, G - 12, d - 2, d + 2, TURK, .6)
    for _ in range(int(L / 9)):
        a, c, h = r.uniform(x + 16, x + L - 16), r.uniform(d + 14, d + w - 14), r.uniform(26, 74); m = r.choice(ZIELEN); cy_((a, G - 34, c), (a, G - 34 - h * .6, c), 1.3, ZIELEN[2], n=8, bev=0)
        for q in range(7): t_ = q * .9 + r.random(); u, v = math.cos(t_), math.sin(t_); y = G - 34 - h * (.35 + .09 * q); l_ = r.uniform(12, 22); tube((a, y, c), (a + u * l_, y - 8, c + v * l_), 3.6, m, r2=.5, n=6, bev=0, where=H_)
def board(x, d):
    [bx_(x + q, x + q + 10, G - 190, G, d, d + 10, STAL, 2) for q in (8, 182)]; prism(cham(x, G - 196, x + 200, G - 112, 7), d - 5, d + 14, CIEM, 3, where=H_); bx_(x + 8, x + 192, G - 188, G - 120, d - 8, d - 4, GRANAT, 1)
    for i in range(5): bx_(x + 16, x + 16 + (70, 54, 84, 62, 48)[i], G - 182 + i * 12, G - 177 + i * 12, d - 9.4, d - 7, CIEPLA, .2); bx_(x + 120, x + 120 + (40, 52, 30, 44, 56)[i], G - 182 + i * 12, G - 177 + i * 12, d - 9.4, d - 7, TURK, .2)
def post(x, d, h=230): bx_(x - 13, x + 13, G - 12, G, d - 13, d + 13, CIEM, 3); cy_((x, G - 10, d), (x, G - h, d), 4.6, FIL, n=16); bx_(x - 40, x + 40, G - h - 8, G - h, d - 9, d + 9, STAL, 2); bx_(x - 35, x + 35, G - h, G - h + 3, d - 6, d + 6, CIEPLA, .6); L_ = bpy.data.lights.new('Latarnia', 'POINT'); L_.energy = 26; L_.color = (1, .80, .58); L_.shadow_soft_size = .3; o = bpy.data.objects.new('Latarnia', L_); o.location = kit.SH.P(x, G - h + 14, d); coll(H_).objects.link(o)
green(1030, -620); bench(1220, -590); green(1430, -620, 130); green(-560, -500, 110, 60); board(1060, -430); post(980, -690); post(1390, -700); post(-640, -420); bench(600, -930, 190); green(820, -960, 170); bench(1030, -930, 190); green(1250, -960, 170); post(520, -900)
for x in (1000, 1030): cy_((x, G - 44, -450), (x, G - 3, -450), 11, (GRANAT, FIL)[x % 3 == 0], n=24, bev=2)
# ── outside: her own wings and a neighbour module, far under the glass ──
def can(x0, x1, y, d, r, m, win=1):
    n = int((x1 - x0) / 70); cy_((x0, y, d), (x1, y, d), r, m, n=72, bev=8); [cy_((x0 + q, y, d), (x0 + q + 9, y, d), r + 4, STAL if k % 2 else BIEL2, n=72, bev=1.5) for k, q in enumerate(range(18, int(x1 - x0) - 10, 70))]
    for s_, x in ((-1, x0), (1, x1)): cy_((x, y, d), (x + s_ * 22, y, d), r * .96, BIEL2, r2=r * .62, n=72, bev=2); cy_((x + s_ * 22, y, d), (x + s_ * 40, y, d), r * .52, CIEM, n=48, bev=2); cy_((x + s_ * 34, y, d), (x + s_ * 44, y, d), r * .60, POMAR, n=48, bev=2)
    for k in range(n):
        x = x0 + 34 + k * 70
        if win and k % 4 != 3: a = -.55; py, pd = y + math.sin(a) * r * .0 - r * .18, d - math.sqrt(max(0, r * r - (r * .18) ** 2)); prism(cham(x, py - 13, x + 36, py + 13, 8), pd - 6, pd + 10, CIEM, 2, where=H_); prism(cham(x + 5, py - 8, x + 31, py + 8, 5), pd - 8, pd - 2, CIEPLA if random.random() < .8 else SCIA, .8, where=H_)
        if k % 4 == 3: py = y - r * .1; pd = d - r * .99; bx_(x, x + 38, py - 20, py + 20, pd - 8, pd + 8, random.choice((FOLIA, SCIA, BIEL2)), 2)
        if random.random() < .4: q = random.uniform(.7, 1.2); bx_(x, x + 30, y - r * math.sin(q) - 10, y - r * math.sin(q) + 6, d - r * math.cos(q) - 8, d - r * math.cos(q) + 20, random.choice((SCIA, CIEM, STAL)), 2)
def wing(x, y, d, w, h, n=6):
    bx_(x - 5, x + 5, y - 20, y + h + 20, d - 5, d + 5, STAL, 2)
    for s_ in (-1, 1):
        for i in range(n):
            y0 = y + i * h / n; bx_(*sorted((x + s_ * 14, x + s_ * (14 + w))), y0 + 3, y0 + h / n - 3, d - 2, d + 2, OGNIWO, .6)
            [bx_(x + s_ * (14 + w * q / 6) - .8, x + s_ * (14 + w * q / 6) + .8, y0 + 3, y0 + h / n - 3, d - 3.4, d, BIEL, .2) for q in range(7)]
        bx_(*sorted((x + s_ * 12, x + s_ * (18 + w))), y, y + 2.4, d - 4, d + 4, FOLIA, .4)
can(-560, 120, 760, 1500, 92, BIEL); can(210, 560, 760, 1500, 72, BIEL2); [bx_(-1400, 900, y, y + 12, 1540, 1556, STAL, 2) for y in (850, 910)]; [(cy_((x, 856, 1548), (x + 60, 916, 1548), 4, STAL, n=8), cy_((x + 60, 916, 1548), (x + 120, 856, 1548), 4, STAL, n=8)) for x in range(-1400, 860, 120)]
wing(1560, 120, 1500, 120, 330); cy_((560, 800, 1500), (1560, 470, 1500), 9, STAL)
# ── light: the lamps of the hall, the shops' glow on the floor before them, the cold sky at the window ──
for x in (-900, -200, 500, 1200): area(x, G - 900, -60, 240, (1, .93, .84), 2.6)
for x in (-700, 0, 700, 1300): area(x, G - 760, -900, 150, (1, .92, .82), 2.4)
for x in (-1000, -300, 400, 1100): area(x, G - 330, WD - 20, 46, (.70, .82, 1), 2.2, (math.radians(-62), 0, 0))
for o in [o for o in coll('NITY').objects if o not in HERS]: coll('NITY').objects.unlink(o); coll(H_).objects.link(o)
if __name__ == '__main__':
    out, k, n = os.path.abspath(PARGS[1]), float(PARGS[2]) if len(PARGS) > 2 else 1, int(PARGS[3]) if len(PARGS) > 3 else 24; os.makedirs(out, exist_ok=True); light(); [setattr(q, 'energy', q.energy * v) for q, v in ((bpy.data.lights['Slonce'], .50), (bpy.data.lights['Wypelnienie'], .95), (bpy.data.lights['Kontra'], .7))]
    for c in bpy.context.view_layer.layer_collection.children: c.exclude = c.name != H_
    f = os.path.join(out, 'station.png'); eye(*VIEW['B'], 1920 / 103.2 / HOWFAR, (5.0, 0, 1.5)); picture(1920, 1080, f, k, n, 1.3); bpy.context.scene.render.use_freestyle = False; bpy.ops.render.render(write_still=True); kit.pen(f, k, 1.0); print('ok station', len(bpy.data.objects), flush=True)
