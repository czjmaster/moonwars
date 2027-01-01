"""A PORT IN ORBIT (update411, jj 1.01: „port brzydki … to są stacje na orbicie, więc powinno wyglądać, jakbyśmy byli na orbicie"): the open dock of a station over the Moon, seen from the corner every ship is
seen from, so she stands on it from her own pictures (js/isobase.js, place 'port'). A deck on a girder, its rail and its lamps; behind it the station herself — round modules on a truss, a ring that turns her
people their weight, wings of solar cells; and under all of it nothing: the Moon goes by far below, the Earth stands over its edge (painted here by the rules of tools/orrery.py).
    python3 tools/blender/iso_orbit.py <dir> [k 1] [samples 24]      orbit.png (nothing behind it)
    python3 tools/blender/iso_orbit.py pack <dir>                    art/iso_port.webp"""
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True; PARGS = sys.argv[:]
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
        gy, gx = np.gradient(h); return c * np.clip(1 + 11 * (-gx * .8 - gy) + .9 * e, .30, 1.8)[..., None]
    def earth(P):
        a, b = np.cos(.5), np.sin(.5); P = np.stack([P[..., 0] * a + P[..., 2] * b, P[..., 1], -P[..., 0] * b + P[..., 2] * a], -1); e = fbm(P * 1.7 + 1.2, 8, 11); land = np.clip((e - .50) * 14, 0, 1)[..., None]; c = ramp(e, [(.2, (16, 24, 34)), (.5, (44, 56, 66))]) * (1 - land) + ramp(fbm(P * 6, 7, 5), [(.25, (62, 44, 30)), (.55, (130, 98, 66)), (.8, (182, 150, 108))]) * land
        w = P + .35 * (fbm(P * 2.2 + 9, 4, 8)[..., None] - .5); cl = np.clip((fbm(w * np.array([2.2, 4.4, 2.2]), 8, 21) - .49) * 5, 0, 1)[..., None]; return c * (1 - cl * .85) + np.array([188, 174, 158]) * cl * .85
    globe(232, 236, 128, earth, (-.72, -.42, .55), (64, 96, 138), 9); globe(1010, 2330, 2080, moon, (-.70, -.55, .46))
    im = np.clip(im, 0, 255); D = Image.open(os.path.join(PARGS[2], 'orbit.png')).convert('RGBA').resize((W, H), Image.LANCZOS); d = np.array(D).astype(float); a = d[..., 3:] / 255; rgb = np.array(D.convert('RGB').filter(ImageFilter.UnsharpMask(radius=1, percent=45, threshold=0))).astype(float); S = Image.fromarray((im * (1 - a) + rgb * a).astype(np.uint8)); p = os.path.join(HERE, '..', '..', 'art', 'iso_port.webp'); S.save(p, quality=88, method=6); print('port', os.path.getsize(p) // 1024, 'KB'); sys.exit()
SRCH = open(os.path.join(HERE, 'iso_hangar.py'), encoding='utf-8').read()
def part(a, b): i = SRCH.index(a); return SRCH[i:SRCH.index(b, i)]
__file__ = os.path.join(HERE, 'iso_hangar.py'); sys.argv = [sys.argv[0], 'x', 'empty']; ARGS = sys.argv[:]; os.environ['PORT'] = '1'
exec(compile(SRCH[:SRCH.index('# ── the floor: plates')], __file__, 'exec'))      # its metals, its box and its tube
import re
for q_ in ('def line(', 'def crate(', 'def tank(', 'from iso_tug', 'TM = ', 'def cart(', 'def chest(', 'def stairs(', 'def area('): i_ = SRCH.index('\n' + q_) + 1; exec(compile(SRCH[i_:i_ + re.search(r'\n(?=\S)', SRCH[i_:]).start()], __file__, 'exec'))
random.seed(21); P0, P1, F0, F1 = -640, 1400, -400, 350               # the deck: along, and across
BIEL = m_('Pancerz stacji', (.34, .345, .35), (.62, .62, .61), wear=.55, dirt=.5); BIEL2 = m_('Pancerz stacji 2', (.215, .222, .235), (.52, .52, .52), wear=.7); FOLIA = m_('Folia', (.48, .30, .08), (.8, .62, .3), rough=.32, metallic=.85, wear=.5, grain=.5, scale=6); OGNIWO = m_('Ogniwa', (.012, .028, .085), (.10, .16, .30), rough=.22, metallic=.55, wear=.3, dirt=.2); CZER = glow('Czerwona stacji', (1, .10, .05), 1.4, 18)
# ── the deck: plates in three tones, gratings, a kerb with its lamps ──
bx_(P0 - 10, P1 + 10, G + 8, G + 40, F0 - 10, F1 + 10, CIEM, 2)
NX, ND = 16, 6; sx, sd = (P1 - P0) / NX, (F1 - F0) / ND
for i in range(NX):
    for j in range(ND):
        x, d = P0 + i * sx, F0 + j * sd; bx_(x + 1.5, x + sx - 1.5, G + random.choice((0, 0, .8)), G + 12, d + 1.5, d + sd - 1.5, random.choice(PL + [BIEL2, SCIA]), 2.4); [bolt(x + a, G - .6, d + b_, PL[2], 2.2) for a in (9, sx - 9) for b_ in (9, sd - 9)]
        if random.random() < .26: bx_(x + 34, x + 90, G - 1.4, G + 2, d + 38, d + 86, CIEM, 1); [bx_(x + 37 + q * 8, x + 41 + q * 8, G - 2.6, G, d + 41, d + 83, PL[0], .5) for q in range(6)]
for d0, d1 in ((F0 - 24, F0 - 6), (F1 + 6, F1 + 24)): bx_(P0 - 24, P1 + 24, G - 5, G + 46, d0, d1, FIL, 4)
for x0, x1 in ((P0 - 24, P0 - 6), (P1 + 6, P1 + 24)): bx_(x0, x1, G - 5, G + 46, F0 - 24, F1 + 24, FIL, 4)
for i, x in enumerate(range(P0 + 10, P1, 84)): bx_(x, x + 44, G + 6, G + 28, F0 - 29, F0 - 22, POMAR if i % 3 else CIEM, 1.5); bx_(x + 18, x + 28, G - 10, G - 4, F0 - 20, F0 - 10, TURK if i % 2 else CIEPLA, .8); bx_(x + 18, x + 28, G - 10, G - 4, F1 + 10, F1 + 20, TURK if i % 2 else CIEPLA, .8)
for x, c in ((P0 - 15, LINIA),): bx_(x - 6, x + 6, G - 8, G - 4, F0, F1, c, .4)
for d in (-230, 190):
    for x in range(-60, 960, 30): prism([(x, G - 1.3), (x + 15, G - 1.3), (x + 15, G), (x, G)], d - 7, d + 7, LINIA, .1, where=H_); prism([(x + 15, G - 1.2), (x + 30, G - 1.2), (x + 30, G), (x + 15, G)], d - 7, d + 7, CIEM, .1, where=H_)
for x in (-75, 975): line(x - 5, x + 5, -237, 197)
[line(x, x + 46, -23, -17) for x in range(-600, -90, 84)]; [line(x, x + 46, -23, -17) for x in range(1000, 1380, 84)]
def rail(a, b, gap=()):                                             # a rail along the edge: posts and two wires
    n = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) / 70)); P_ = [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n + 1)]; [cy_((x, G, d), (x, G - 42, d), 2.2, STAL, n=10) for x, d in P_]
    for p, q in zip(P_, P_[1:]): [cy_((p[0], G - h, p[1]), (q[0], G - h, q[1]), 1.5, LINIA if h > 30 else STAL, n=8, bev=0) for h in (40, 22)]
rail((P0 - 14, F1 + 14), (-40, F1 + 14)); rail((1030, F1 + 14), (P1 + 14, F1 + 14)); rail((P1 + 14, F1 + 14), (P1 + 14, F0 - 14)); rail((P0 - 14, F0 + 200), (P0 - 14, F1 + 14))
# ── the girder that carries it ──
for d in (F0 + 20, F1 - 40):
    for y in (G + 60, G + 190): bx_(P0 + 20, P1 - 20, y, y + 16, d - 8, d + 8, BIEL2, 2)
    for i in range(15): x = P0 + 30 + i * 132; cy_((x, G + 70, d), (x + 66, G + 196, d), 5, STAL, n=10); cy_((x + 66, G + 196, d), (x + 132, G + 70, d), 5, STAL, n=10)
for i, x in enumerate(range(P0 + 120, P1 - 100, 330)): prism(cham(x, G + 44, x + 150, G + 118, 12), F0 + 24, F0 + 130, (FOLIA, BIEL2, BIEL)[i % 3], 4, where=H_); cy_((x + 180, G + 90, F0 + 50), (x + 290, G + 90, F0 + 50), 30, FOLIA if i % 2 else BIEL, n=32, bev=4); bx_(x + 60, x + 72, G + 120, G + 130, F0 + 40, F0 + 52, CZER if i % 2 else CIEPLA, 1)
for x in (-200, 420, 1040): cy_((x, G + 200, -20), (x, G + 520, -20), 26, BIEL2, n=32, bev=3); [ring((x, G + 230 + q * 80, -20), 30, 5, STAL, axis='Z', where=H_) for q in range(4)]
# ── the station: round modules end to end on a truss, a gallery from them to the deck ──
def can(x0, x1, y, d, r, m, win=1):
    n = int((x1 - x0) / 70); cy_((x0, y, d), (x1, y, d), r, m, n=72, bev=8); [cy_((x0 + q, y, d), (x0 + q + 9, y, d), r + 4, STAL if k % 2 else BIEL2, n=72, bev=1.5) for k, q in enumerate(range(18, int(x1 - x0) - 10, 70))]
    for s_, x in ((-1, x0), (1, x1)): cy_((x, y, d), (x + s_ * 22, y, d), r * .96, BIEL2, r2=r * .62, n=72, bev=2); cy_((x + s_ * 22, y, d), (x + s_ * 40, y, d), r * .52, CIEM, n=48, bev=2); cy_((x + s_ * 34, y, d), (x + s_ * 44, y, d), r * .60, POMAR, n=48, bev=2)
    for k in range(n):
        x = x0 + 34 + k * 70
        if win and k % 4 != 3: a = -.55; py, pd = y + math.sin(a) * r * .0 - r * .18, d - math.sqrt(max(0, r * r - (r * .18) ** 2)); prism(cham(x, py - 13, x + 36, py + 13, 8), pd - 6, pd + 10, CIEM, 2, where=H_); prism(cham(x + 5, py - 8, x + 31, py + 8, 5), pd - 8, pd - 2, CIEPLA if random.random() < .8 else SCIA, .8, where=H_)
        if k % 4 == 3: py = y - r * .1; pd = d - r * .99; bx_(x, x + 38, py - 20, py + 20, pd - 8, pd + 8, random.choice((FOLIA, SCIA, BIEL2)), 2)
        if random.random() < .4: q = random.uniform(.7, 1.2); bx_(x, x + 30, y - r * math.sin(q) - 10, y - r * math.sin(q) + 6, d - r * math.cos(q) - 8, d - r * math.cos(q) + 20, random.choice((SCIA, CIEM, STAL)), 2)
SD = 620; can(150, 700, 250, SD, 96, BIEL); can(790, 1180, 250, SD, 116, BIEL2); can(1270, 1900, 250, SD, 96, BIEL); can(-420, 60, 262, SD + 10, 74, BIEL2)
can(300, 640, 60, SD + 90, 62, BIEL2, 1); cy_((470, 120, SD + 60), (470, 170, SD + 40), 34, STAL, n=36, bev=2)
for y in (380, 440): bx_(-900, 2400, y, y + 12, SD + 20, SD + 34, STAL, 2)
for i in range(26): x = -900 + i * 126; cy_((x, 386, SD + 27), (x + 63, 446, SD + 27), 4, STAL, n=8); cy_((x + 63, 446, SD + 27), (x + 126, 386, SD + 27), 4, STAL, n=8)
# the sleeve to the deck, lit from within
for i in range(8): cy_((985, 300, 380 + i * 18), (985, 300, 392 + i * 18), 50 if i % 2 else 56, BIEL if i % 2 else FIL, n=44, bev=3)
cy_((985, 300, 372), (985, 300, 362), 60, POMAR, n=44, bev=3); cy_((985, 300, 364), (985, 300, 358), 46, CIEM, n=44, bev=1); cy_((985, 300, 359), (985, 300, 355), 38, CIEPLA, n=40, bev=1); stairs(985, 300, 1) if False else None
# the traffic tower on the thick module: a stem, a glass cab, aerials
X, D_ = 985, SD; prism(cham(X - 34, 20, X + 34, 150, 8), D_ - 34, D_ + 34, BIEL2, 4, where=H_); prism([(X - 46, 20), (X - 78, -8), (X + 78, -8), (X + 46, 20)], D_ - 70, D_ + 70, CIEM, 4, where=H_); prism(cham(X - 74, -58, X + 74, -8, 8), D_ - 66, D_ + 66, EKRAN, 2, where=H_); [bx_(X - 78 + q * 38, X - 72 + q * 38, -60, -6, D_ - 71, D_ - 64, STAL, 1) for q in range(5)]; [bx_(X - 79, X - 72, -60, -6, D_ - 70 + q * 34, D_ - 64 + q * 34, STAL, 1) for q in range(5)]
prism(cham(X - 84, -78, X + 84, -58, 7), D_ - 76, D_ + 76, BIEL, 4, where=H_); [cy_((X + a, -78, D_ + b), (X + a, -78 - h, D_ + b), 2.4, STAL, n=10) for a, b, h in ((-40, 20, 120), (30, -20, 76), (54, 40, 150))]; bx_(X + 50, X + 58, -236, -226, D_ + 36, D_ + 44, CZER, 1); bx_(X - 44, X - 36, -206, -196, D_ + 16, D_ + 24, CZER, 1)
# ── the ring that gives them their weight: behind, on its spokes ──
RX, RY, RD = 1560, -40, SD + 420; ring((RX, RY, RD), 330, 34, BIEL, axis='Y', where=H_); ring((RX, RY, RD), 330, 37, BIEL2, axis='Y', n=18, m=10, where=H_) if False else None; cy_((RX, RY, RD - 70), (RX, RY, RD + 90), 66, BIEL2, n=56, bev=6); cy_((RX, RY, RD - 84), (RX, RY, RD - 66), 40, CIEPLA, n=40, bev=2)
for i in range(6): a = i * math.pi / 3 + .2; cy_((RX + math.cos(a) * 60, RY + math.sin(a) * 60, RD), (RX + math.cos(a) * 310, RY + math.sin(a) * 310, RD), 12, STAL, n=16)
for i in range(40): a = i * math.pi / 20; x, y = RX + math.cos(a) * 330, RY + math.sin(a) * 330; bx_(x - 9, x + 9, y - 9, y + 9, RD - 40, RD - 30, CIEPLA if i % 5 else CIEM, 1.5)
# ── wings of solar cells, on booms ──
def wing(x, y, d, w, h, n=6):
    bx_(x - 5, x + 5, y - 20, y + h + 20, d - 5, d + 5, STAL, 2)
    for s_ in (-1, 1):
        for i in range(n):
            y0 = y + i * h / n; bx_(*sorted((x + s_ * 14, x + s_ * (14 + w))), y0 + 3, y0 + h / n - 3, d - 2, d + 2, OGNIWO, .6)
            [bx_(x + s_ * (14 + w * q / 6) - .8, x + s_ * (14 + w * q / 6) + .8, y0 + 3, y0 + h / n - 3, d - 3.4, d, BIEL, .2) for q in range(7)]
        bx_(*sorted((x + s_ * 12, x + s_ * (18 + w))), y, y + 2.4, d - 4, d + 4, FOLIA, .4)
wing(-640, 130, SD + 60, 150, 330); wing(-210, -60, SD + 330, 170, 330); cy_((-700, 380, SD + 30), (-700, 360, SD + 62), 9, STAL); cy_((-250, 270, SD + 300), (-250, 300, SD + 60), 7, STAL)
# ── things about, and two arms with lamps over the berth ──
def mast(x, d, h=300):
    bx_(x - 22, x + 22, G - 16, G + 6, d - 22, d + 22, CIEM, 3); cy_((x, G - 14, d), (x, G - h, d), 8, FIL, r2=5, n=20); bx_(x - 46, x + 46, G - h - 12, G - h + 4, d - 8, d + 8, STAL, 2)
    for q in (-34, -11, 11, 34): bx_(x + q - 9, x + q + 9, G - h - 30, G - h - 10, d - 16, d + 6, CIEM, 2); bx_(x + q - 7, x + q + 7, G - h - 27, G - h - 13, d - 19, d - 15, CIEPLA, .8)
mast(-590, 318, 260); mast(1350, 318, 300)
tank(1130, 150, 190, 46); cart(1200, -270, 1, 1); chest(1100, -120); chest(-560, -310, 62, 66)
for a in ((1290, -60), (1340, -60), (1312, -10), (-590, 200), (-540, 206), (-590, 250)): crate(*a)
crate(1314, -52, y=G - 38); crate(-566, 212, 42, 34, G - 38); [cy_((1010 + i * 26, G - 26, 300), (1010 + i * 26, G, 300), 10, (TURK, FIL, POMAR)[i % 3], n=24, bev=2) for i in range(4)]
for x, d in ((-590, 250), (1350, 260), (500, 420)): area(x, 40, d, 50, (1, .88, .70), 1.0)
for o in [o for o in coll('NITY').objects if o not in HERS]: coll('NITY').objects.unlink(o); coll(H_).objects.link(o)
if __name__ == '__main__':
    out, k, n = os.path.abspath(PARGS[1]), float(PARGS[2]) if len(PARGS) > 2 else 1, int(PARGS[3]) if len(PARGS) > 3 else 24; os.makedirs(out, exist_ok=True); light()
    for c in bpy.context.view_layer.layer_collection.children: c.exclude = c.name != H_
    eye(*VIEW['B'], 1920 / 103.2, (5.0, 0, 1.5)); picture(1920, 1080, os.path.join(out, 'orbit.png'), k, n, 1.3); bpy.context.scene.render.use_freestyle = False; bpy.ops.render.render(write_still=True); kit.pen(os.path.join(out, 'orbit.png'), k, 1.2); print('ok orbit', len(bpy.data.objects), flush=True)
