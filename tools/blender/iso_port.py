"""THE LANDING PAD OF A PORT (update409, jj 31.12: „3D w stacjach, żeby też był widok podobnie jak w hangarze bazy … tylko to lądowisko"): a deck on the open Moon before the station's long
habitat, seen from the corner every ship is seen from, so she stands on it from her own pictures (js/isobase.js `hall`, place 'port'). The parts are the hangar's own (iso_hangar.py: plates, crates,
tanks, stairs, tugs); what is new is the habitat, its tower, the lamps on masts, the sleeve for her hatch, the ground.
    python3 tools/blender/iso_port.py <dir> [k 1] [samples 28]      port.png
    python3 tools/blender/iso_port.py pack <dir>                    art/iso_port.webp, art/iso_port_mask.webp"""
import sys, os, re
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True; PARGS = sys.argv[:]
if PARGS[1] == 'pack':
    # the same as the hall's: the picture, and what of it is orange and turns to the colour of whoever keeps the port
    import numpy as np
    from PIL import Image, ImageFilter
    src_ = open(os.path.join(HERE, 'iso_town.py'), encoding='utf-8').read(); exec(src_[src_.index('def warm('):src_.index('def pack(d):')])
    d, W, H, ART = PARGS[2], 1920, 1080, os.path.join(HERE, '..', '..', 'art'); T = Image.open(os.path.join(d, 'port.png')).convert('RGB').resize((W, H), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.0, percent=45, threshold=0)); T.save(os.path.join(ART, 'iso_port.webp'), quality=87, method=6)
    w = np.full((H, W, 4), 255, np.uint8); w[..., 3] = np.array(Image.fromarray((warm(np.array(T), .44) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.8))); Image.fromarray(w).save(os.path.join(ART, 'iso_port_mask.webp'), quality=60, method=6); print('packed', [os.path.getsize(os.path.join(ART, n)) // 1024 for n in ('iso_port.webp', 'iso_port_mask.webp')], 'KB'); sys.exit()
SRCH = open(os.path.join(HERE, 'iso_hangar.py'), encoding='utf-8').read()
def part(a, b): i = SRCH.index(a); return SRCH[i:SRCH.index(b, i)]
__file__ = os.path.join(HERE, 'iso_hangar.py'); ARGS = PARGS
exec(compile(SRCH[:SRCH.index('# ── the floor: plates')], __file__, 'exec'))      # its metals, its box and its tube
for a, b in (('def line(', '\nfor d in (-250'), ('def crate(', '\nfor a in (('), ('def desk(', '\ndesk('), ('def tank(', '\ntank('), ('from iso_tug', '\ncart('), ('def chest(', '\ndef stairs('), ('def stairs(', '\nchest('), ('def area(', '\nfor x in (-500')): exec(compile(part(a, b), __file__, 'exec'))
random.seed(21); P0, P1, F0, F1 = -640, 1330, -340, 330               # the deck: along, and across
JASNY = m_('Pancerz portu', (.185, .195, .215), (.56, .56, .56), wear=.7); JASNY2 = m_('Pancerz portu 2', (.115, .124, .142), (.44, .44, .46), wear=.8); REG = m_('Regolit portu', (.105, .103, .102), (.15, .15, .15), metallic=0, wear=0, rough=1, grain=.5, dirt=.35, scale=1.6)
# ── the deck ──
bx_(P0 - 10, P1 + 10, G + 8, G + 40, F0 - 10, F1 + 10, CIEM, 2)
for i in range(int((P1 - P0) / 122) + 1):
    for j in range(int((F1 - F0) / 112)):
        x, d = P0 + i * 122, F0 + j * 112
        if x + 60 > P1: continue
        bx_(x + 1.5, min(P1, x + 120.5), G + random.choice((0, 0, .8)), G + 12, d + 1.5, d + 110.5, random.choice(PL[:2] + [JASNY2, SCIA]), 2.4)
        if random.random() < .24: bx_(x + 30, x + 82, G - 1.4, G + 2, d + 28, d + 72, CIEM, 1); [bx_(x + 33 + q * 8, x + 37 + q * 8, G - 2.6, G, d + 31, d + 69, PL[0], .5) for q in range(6)]
        [bolt(x + a, G - .6, d + b_, PL[2], 2.2) for a in (9, 113) for b_ in (9, 103)]
for y0, y1, d0, d1, x0, x1 in ((G - 4, G + 44, F0 - 26, F0 - 8, P0 - 26, P1 + 26), (G - 4, G + 44, F1 + 8, F1 + 26, P0 - 26, P1 + 26)): bx_(x0, x1, y0, y1, d0, d1, FIL, 4)
for x0, x1 in ((P0 - 26, P0 - 8), (P1 + 8, P1 + 26)): bx_(x0, x1, G - 4, G + 44, F0 - 26, F1 + 26, FIL, 4)
[bx_(x, x + 40, G + 6, G + 26, F0 - 31, F0 - 24, POMAR if i % 3 else CIEM, 1.5) for i, x in enumerate(range(P0, P1, 82))]; [bx_(x + 16, x + 24, G - 9, G - 3, F0 - 21, F0 - 13, TURK if i % 2 else CIEPLA, .8) for i, x in enumerate(range(P0, P1, 123))]; [bx_(x + 16, x + 24, G - 9, G - 3, F1 + 13, F1 + 21, TURK if i % 2 else CIEPLA, .8) for i, x in enumerate(range(P0, P1, 123))]
for d in (-215, 170):
    for x in range(-20, 900, 30): prism([(x, G - 1.3), (x + 15, G - 1.3), (x + 15, G), (x, G)], d - 9, d + 9, LINIA, .1, where=H_); prism([(x + 15, G - 1.2), (x + 30, G - 1.2), (x + 30, G), (x + 15, G)], d - 9, d + 9, CIEM, .1, where=H_)
for x in (-35, 895): line(x - 5, x + 5, -224, 180)
[line(x, x + 46, -26, -20) for x in range(-560, -60, 84)]; [line(x, x + 46, -26, -20) for x in range(920, 1290, 84)]
exec(compile(part('for x in (165, 425, 640):', '\n# ── the far wall'), __file__, 'exec'))      # what she stands on
# ── the Moon round it: a heaving plain, stones, a ridge against the sky ──
import numpy as np
def land(x0, x1, d0, d1, nx, nd, fn, m):
    V = [kit.SH.P(x0 + (x1 - x0) * i / nx, fn(x0 + (x1 - x0) * i / nx, d0 + (d1 - d0) * j / nd), d0 + (d1 - d0) * j / nd) for j in range(nd + 1) for i in range(nx + 1)]; me = bpy.data.meshes.new('ziemia'); me.from_pydata(V, [], [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(nd) for i in range(nx)]); return kit._obj('ziemia', me, m, H_, 0, 1)
WV = [(random.uniform(.002, .012), random.uniform(.002, .012), random.uniform(0, 6.28), random.uniform(1, 5)) for _ in range(16)]; HOLES = [(random.uniform(-1500, 2500), random.choice((random.uniform(-1500, -470), random.uniform(1000, 2200))), random.uniform(40, 170)) for _ in range(46)]
def soil(x, d):
    y = G + 44 + sum(math.sin(x * a + d * b + p) * s for a, b, p, s in WV) * .7
    for hx, hd, r in HOLES:
        q = math.hypot(x - hx, d - hd) / r
        if q < 1.6: y += r * (.26 * (1 - q * q) if q < 1 else -.10 * math.exp(-(q - 1) * 6))
    far = max(0, (d - 1250) / 900); return y - far * far * 560 * (.55 + .30 * math.sin(x * .0041 + 1.3) + .22 * math.sin(x * .011 + .4) + .08 * math.sin(x * .031))
land(-1900, 3000, -1500, 2600, 250, 210, soil, REG)
for _ in range(120):
    x, d, r = random.uniform(-1500, 2400), random.choice((random.uniform(-1300, -400), random.uniform(900, 1700))), 5 + 40 * random.random() ** 4; bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=r * U, location=kit.SH.P(x, soil(x, d) - r * .3, d)); o = bpy.context.object; o.scale = (1, random.uniform(.7, 1.1), random.uniform(.5, .8)); [q.objects.unlink(o) for q in list(o.users_collection)]; coll(H_).objects.link(o); o.data.materials.append(REG)
    for v in o.data.vertices: v.co *= random.uniform(.82, 1.12)
# ── the habitat: one long armoured body, its ribs, windows, a gallery, what stands on its roof ──
HD, HX0, HX1, HT = 470, 210, 1720, 118
prism([(HX0, G + 30), (HX0, HT + 70), (HX0 + 60, HT), (HX1, HT), (HX1, G + 30)], HD, HD + 330, JASNY2, 8, where=H_); prism([(HX0 - 14, G + 34), (HX0 - 14, G - 34), (HX1, G - 34), (HX1, G + 34)], HD - 26, HD + 340, CIEM, 5, where=H_)
for i, x in enumerate(range(HX0 + 40, HX1, 168)):
    beam(x - 15, x + 15, [(HD - 34, G + 20), (HD - 34, G - 90), (HD - 18, HT + 40), (HD + 14, HT - 14), (HD + 330, HT - 14), (HD + 330, HT + 6), (HD + 6, HT + 10), (HD + 6, G + 20)], JASNY, 4, where=H_); bx_(x - 8, x + 8, G - 74, G - 34, HD - 42, HD - 32, POMAR, 2)
    if x + 160 > HX1: continue
    for y, h, lit in ((HT + 34, 40, 1), (HT + 122, 46, i % 3 != 1)):
        prism(cham(x + 24, y, x + 144, y + h, 9), HD - 14, HD + 6, CIEM, 3, where=H_)
        for q in range(4): prism(cham(x + 31 + q * 28, y + 7, x + 54 + q * 28, y + h - 7, 4), HD - 17, HD - 10, CIEPLA if lit and random.random() < .82 else SCIA, 1, where=H_)
    [bx_(x + 26 + q * 40, x + 60 + q * 40, G - 66, G - 40, HD - 12, HD + 4, random.choice((JASNY, SCIA, JASNY2)), 2) for q in range(3)]; bx_(x + 20, x + 148, HT + 88, HT + 96, HD - 20, HD, POMAR if i % 2 else STAL, 2)
exec(compile(part('def walk(', '\nwalk('), __file__, 'exec')); walk(HX0 + 60, HX1 - 60, G - 62, HD - 100)
for i, (x, w, h) in enumerate(((290, 90, 40), (430, 60, 64), (560, 130, 34), (840, 84, 52), (1420, 120, 44))): prism(cham(x, HT - 14 - h, x + w, HT - 12, 6), HD + 40, HD + 130, (JASNY, CIEM, STAL)[i % 3], 3, where=H_); [bx_(x + 8 + q * 13, x + 16 + q * 13, HT - 6 - h, HT - 24, HD + 34, HD + 42, CIEM, .8) for q in range(int((w - 14) / 13))]
for x, d, h in ((500, HD + 200, 190), (1620, HD + 160, 230), (1460, HD + 220, 130)): cy_((x, HT, d), (x, HT - h, d), 3, STAL, n=12); [cy_((x - w, HT - h * q, d), (x + w, HT - h * q, d), 1.8, STAL, n=8) for w, q in ((22, .72), (14, .88))]; bx_(x - 4, x + 4, HT - h - 8, HT - h, d - 4, d + 4, glow('Czerwone portu', (1, .10, .05), 1.4, 18), 2)
c_ = (700, HT - 74, HD + 170); cy_((c_[0], HT, c_[2]), (c_[0], HT - 40, c_[2]), 16, STAL); cy_((c_[0] - 22, c_[1] + 6, c_[2] - 26), (c_[0] - 34, c_[1] - 6, c_[2] - 44), 62, JASNY, r2=74, n=56, bev=2); cy_((c_[0] - 34, c_[1] - 6, c_[2] - 44), (c_[0] - 62, c_[1] - 26, c_[2] - 82), 3, STAL, n=10); ring((c_[0] - 35, c_[1] - 7, c_[2] - 46), 10, 3, CIEM, axis='Y', where=H_)      # a dish
# the control tower over its roof: a stem, the glass cab, its lamps
X, D_ = 1160, HD + 170; prism(cham(X - 44, -150, X + 44, HT, 10), D_ - 44, D_ + 44, JASNY2, 5, where=H_); [bx_(X - 50, X + 50, -120 + q * 70, -108 + q * 70, D_ - 50, D_ + 50, POMAR if q % 2 else CIEM, 2) for q in range(4)]; [bx_(X - 14 + q * 20, X - 4 + q * 20, -70 + z * 62, -40 + z * 62, D_ - 47, D_ - 42, CIEPLA, .8) for q in range(2) for z in range(3)]
prism([(X - 62, -150), (X - 92, -178), (X + 92, -178), (X + 62, -150)], D_ - 84, D_ + 84, CIEM, 4, where=H_); prism(cham(X - 88, -236, X + 88, -178, 8), D_ - 80, D_ + 80, EKRAN, 2, where=H_); [bx_(X - 92 + q * 45, X - 86 + q * 45, -238, -176, D_ - 85, D_ - 78, STAL, 1) for q in range(5)]; [bx_(X - 93, X - 86, -238, -176, D_ - 84 + q * 40, D_ - 78 + q * 40, STAL, 1) for q in range(5)]; prism(cham(X - 98, -256, X + 98, -234, 8), D_ - 90, D_ + 90, JASNY, 4, where=H_); bx_(X - 60, X + 20, -270, -254, D_ - 40, D_ + 30, CIEM, 2); cy_((X + 50, -254, D_), (X + 50, -330, D_), 2.6, STAL, n=10); bx_(X + 45, X + 55, -338, -328, D_ - 5, D_ + 5, glow('Czerwone wiezy', (1, .10, .05), 1.4, 18), 2)
# the sleeve for her hatch, drawn back: rings of an accordion on its rail, a lit mouth
for i in range(9): z = HD - 40 - i * 21; cy_((1010, 238, z), (1010, 238, z - 13), 46 if i % 2 else 52, JASNY if i % 2 else FIL, n=44, bev=3)
cy_((1010, 238, 262), (1010, 238, 244), 58, POMAR, n=44, bev=3); cy_((1010, 238, 245), (1010, 238, 238), 44, CIEM, n=44, bev=1); cy_((1010, 238, 239), (1010, 238, 236), 34, CIEPLA, n=40, bev=1); [bx_(1010 + s * 34 - 7, 1010 + s * 34 + 7, 280, G, 250, 276, STAL, 2) for s in (-1, 1)]; [bx_(1010 + s * 34 - 14, 1010 + s * 34 + 14, G - 12, G, 240, 286, CIEM, 2) for s in (-1, 1)]
# ── masts with floodlights, a gantry with her hoses, things about ──
def mast(x, d, h=430, s=1):
    bx_(x - 22, x + 22, G - 16, G + 6, d - 22, d + 22, CIEM, 3); cy_((x, G - 14, d), (x, G - h, d), 8, FIL, r2=5, n=20); bx_(x - 46, x + 46, G - h - 12, G - h + 4, d - 8, d + 8, STAL, 2)
    for q in (-34, -11, 11, 34): bx_(x + q - 9, x + q + 9, G - h - 30, G - h - 10, d - 16, d + 6, CIEM, 2); bx_(x + q - 7, x + q + 7, G - h - 27, G - h - 13, d - 19, d - 15, CIEPLA, .8)
for x, d in ((-590, 300), (1290, 290), (330, 372)): mast(x, d)
gx, gd = -330, 268; [cy_((gx + a, G, gd + b), (gx + a, -90, gd + b), 5, POMAR, n=12) for a in (0, 74) for b in (0, 62)]; [bx_(gx - 4, gx + 78, y, y + 7, gd - 4, gd + 66, STAL, 1) for y in range(-90, int(G), 92)]; [cy_((gx, y, gd), (gx + 74, y + 92, gd), 2.6, STAL, n=8, bev=0) for y in range(-90, int(G) - 90, 92)]; pipe([(gx + 37, -70, gd + 10), (gx + 37, -70, gd - 40), (gx + 60, 40, gd - 90), (gx + 110, 150, gd - 120), (gx + 190, G - 90, gd - 140), (gx + 210, G - 8, gd - 150)], 7, GUMA, where=H_); bx_(gx + 8, gx + 66, -124, -90, gd + 6, gd + 56, CIEM, 3); cy_((gx + 14, G, gd - 20), (gx + 14, -80, gd - 20), 7, LUFA, n=16)
tank(-590, 120, 190, 48); tank(1080, 120, 200, 46); stairs(640, 205); stairs(-160, 230, 5); chest(560, 235); chest(-110, -205, 62, 66); cart(930, -270, 1, 1); cart(-420, -230, -1, 2)
for a in ((1150, -90), (1202, -90), (1172, -40), (-60, 262), (-6, 262), (-560, -40), (-508, -40)): crate(*a)
crate(1174, -82, y=G - 38); crate(-34, 270, 42, 34, G - 38); [cy_((330 + i * 26, G - 26, 262), (330 + i * 26, G, 262), 10, (TURK, FIL, POMAR)[i % 3], n=24, bev=2) for i in range(4)]
from iso_crew import Crew; CR = Crew(kit, dict(CIEMNA=CIEMNA, STAL=STAL, PALE=PALE))
for x, d, suit, f, a in ((760, 268, 'terra', 'B', 'idle'), (-240, -180, 'phoenix', 'R', 'idle'), (1080, -180, 'aquarius', 'L', 'idle'), (1240, 40, 'pegasus', 'R', 'idle'), (500, HD - 72, 'terra', 'R', 'idle')): CR.man(kit.SH.P(x, (G if d < 400 else G - 62) - 1, d), suit, f, a, .15, where=H_)
for x, d in ((-590, 260), (330, 330), (1290, 250)): area(x, -60, d, 60, (1, .88, .70), 1.0)
for x in range(300, 1700, 280): area(x, 210, HD - 60, 9, (1, .66, .34), .8, (math.radians(70), 0, 0))
for o in [o for o in coll('NITY').objects if o not in HERS]: coll('NITY').objects.unlink(o); coll(H_).objects.link(o)
if __name__ == '__main__':
    out, k, n = os.path.abspath(PARGS[1]), float(PARGS[2]) if len(PARGS) > 2 else 1, int(PARGS[3]) if len(PARGS) > 3 else 28; os.makedirs(out, exist_ok=True); light(); [setattr(q, 'energy', q.energy * v) for q, v in ((bpy.data.lights['Slonce'], .72), (bpy.data.lights['Wypelnienie'], .8), (bpy.data.lights['Kontra'], .9))]
    for c in bpy.context.view_layer.layer_collection.children: c.exclude = c.name != H_
    eye(*VIEW['B'], 1920 / 103.2, (5.0, 0, 1.5)); pen_ = os.environ.get('PEN') == '1'; picture(1920, 1080, os.path.join(out, 'port.png'), k, n, 1.3); bpy.context.scene.render.use_freestyle = not pen_; bpy.ops.render.render(write_still=True); pen_ and kit.pen(os.path.join(out, 'port.png'), k, 1.2); print('ok port', len(bpy.data.objects), flush=True)
