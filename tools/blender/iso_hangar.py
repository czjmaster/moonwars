"""THE HANGAR IN 3D (update406 a picture for jj, since update407 behind the HANGAR and the LOADOUT, `empty`: the game puts in the ship you fly): after his own pictures of a ship on a station's floor (mw_corvetta_ab_01_space_station_*, 30.12) — seen from the
same corner as the 3D fight, so a hull's pictures lie on it to the pixel. Terra's yard: worn plates, yellow lines, pillars, a gate open on the sky.
Since update410 (jj 1.01: „hangar główny musi odpowiadać obiektowi hangaru w mieście … cała podłoga pod statkiem … bardziej realnie i księżycowo, szarości dużo"): one looks from inside OUT through the
hangar's open side, and out there is what stands before it in the town (iso_town.py): the drones' ring on the left, SUPPLY's containers on the right, the plain, the ridge. The floor under her is a lift of its own.
python3 tools/blender/iso_hangar.py <out.png> <what> [k 1] [samples 32] [mask]     1920 x 1080 of the game's Full HD pixels; `what`:
    empty   the hall with the lift's pit open        plate   the lift's platform alone        leg   one leg of a ship's gear (400 x 400)
    PORT=1 … empty   the hall of a port: no pit, room for the six booths, the port's own houses outside (iso_port.py)
then `iso_hangar.py pack <dir>` (hall.png, plate.png, leg.png, port.png)."""
import sys, os, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True; ARGS = sys.argv[:]; os.environ['CREW'] = '0'
PORT = os.environ.get('PORT') == '1'; WHAT = ARGS[2] if len(ARGS) > 2 else 'empty'
if ARGS[1:2] == ['pack']:
    from PIL import Image, ImageFilter
    import numpy as np
    D_, ART = ARGS[2], os.path.join(HERE, '..', '..', 'art'); sharp = lambda im: Image.merge('RGBA', (*im.convert('RGB').filter(ImageFilter.UnsharpMask(radius=1, percent=45, threshold=0)).split(), im.getchannel('A')))
    for n, o, wh in (('hall', 'iso_hangar', (1920, 1080)), ('port', 'iso_port', (1920, 1080)), ('plate', 'iso_hangar_plate', (1920, 1080)), ('leg', 'iso_leg', (200, 200))):
        f = os.path.join(D_, n + '.png')
        if not os.path.exists(f): continue
        im = Image.open(f).convert('RGBA').resize(wh, Image.LANCZOS); im = sharp(im) if n in ('plate', 'leg') else im.convert('RGB').filter(ImageFilter.UnsharpMask(radius=1, percent=45, threshold=0))
        if n == 'plate': b = im.getbbox(); print('plate at', b); im = im.crop(b)
        q = os.path.join(ART, o + '.webp'); im.save(q, quality=87, method=6); print(o, im.size, os.path.getsize(q) // 1024, 'KB')
    sys.exit()
MODEL = os.path.join(HERE, 'iso_scout.py'); src = open(MODEL, encoding='utf-8').read(); __file__ = MODEL; exec(compile(src[:src.rindex("if __name__ == '__main__':")], MODEL, 'exec'))
random.seed(12); HERS = set(coll('NITY').objects); H_ = 'HANGAR'; G = 372                                # the floor, in the pixels of her side picture
def m_(n, c, w, **k): return metal(n, c, worn=w, **{**dict(rough=.62, metallic=.25, wear=.8, dirt=.7, grain=.30), **k})
PL = [m_('Plyta %d' % i, c, (.46, .455, .44), scale=4.0) for i, c in enumerate(((.168, .168, .166), (.138, .139, .140), (.200, .199, .195)))]; SCIA = m_('Sciana hangaru', (.108, .113, .118), (.40, .41, .42)); FIL = m_('Filar', (.225, .224, .220), (.60, .59, .57)); CIEM = m_('Ciemna hangaru', (.026, .028, .031), (.17, .18, .19)); LINIA = m_('Linia', (.46, .33, .07), (.26, .25, .23), metallic=0, wear=1.3); BIALY = m_('Bialy lakier', (.52, .52, .51), (.32, .31, .30), metallic=.1, scale=5)
POMAR = m_('Rdza i farba', (.250, .205, .165), (.44, .42, .39), wear=1.1)      # what was Terra's orange: old paint, mostly worn off
TURK = glow('Jarzeniowka', (.86, .90, .92), 1.15, 15); CIEPLA = glow('Ciepla', (1, .76, .44), 1.25, 20); EKRAN = glow('Ekran hangaru', (.10, .42, .55), .8, 5, (.02, .12, .18)); BURSZ = glow('Panel bramy', (1, .78, .36), 1.2, 20)
def bx_(x0, x1, y0, y1, d0, d1, m, bev=1.6): return box(x0, y0, x1, y1, d0, d1, m, bev, where=H_)
def cy_(a, b, r, m, **k): return tube(a, b, r, m, where=H_, **k)
# ── the floor: plates in three tones, a trench with its grating, the lines ──
PIT = (-75, 975, -120, 160)                                          # the lift under her: along, and across
if PORT: bx_(-1100, 2300, G + 8, G + 60, -1500, 590, CIEM, 0)
else:
    for x0, x1, d0, d1 in ((-1100, 2300, -1500, PIT[2]), (-1100, 2300, PIT[3], 590), (-1100, PIT[0], *PIT[2:]), (PIT[1], 2300, *PIT[2:])): bx_(x0, x1, G + 8, G + 60, d0, d1, CIEM, 0)
    DNO = G + 620; bx_(PIT[0], PIT[1], G + 10, DNO, PIT[3], PIT[3] + 20, CIEM, 0); bx_(PIT[1], PIT[1] + 20, G + 10, DNO, PIT[2], PIT[3], CIEM, 0)      # its walls: plates, rails, lamps going down
    for i in range(7): [bx_(PIT[0] + 6 + i * 150, PIT[0] + 144 + i * 150, G + 16 + q * 96, G + 104 + q * 96, PIT[3] - 8, PIT[3], (SCIA, PL[1])[(i + q) % 2], 3) for q in range(6)]; bx_(PIT[0] + 60 + i * 150, PIT[0] + 92 + i * 150, G + 34, G + 41, PIT[3] - 12, PIT[3] - 6, CIEPLA, .8)
    for q in range(2): [bx_(PIT[1] - 8, PIT[1], G + 16 + z * 96, G + 104 + z * 96, PIT[2] + 4 + q * 140, PIT[2] + 134 + q * 140, (SCIA, PL[1])[(q + z) % 2], 3) for z in range(6)]
    for x in (PIT[0] + 40, 300, 600, PIT[1] - 60): bx_(x, x + 14, G + 12, DNO, PIT[3] - 18, PIT[3] - 6, STAL, 2)
for i in range(-7, 15):
    for j in range(-10, 5):
        x, d = i * 150, j * 140 + 20
        if d > 560: continue                                         # outside it is the Moon
        if not PORT and -120 <= d < 160 and -150 <= x < 1050:          # the lift's own floor: a picture of its own
            if x in (-150, 900): bx_(*((x + 1.5, PIT[0] - 1.5) if x < 0 else (PIT[1] + 1.5, x + 148.5)), G, G + 12, d + 1.5, d + 138.5, random.choice(PL), 2.4)
            continue
        if random.random() < .16:
            for q in range(2): bx_(x + 1.5 + q * 75, x + 73.5 + q * 75, G, G + 12, d + 1.5, d + 138.5, random.choice(PL), 2.4)
        else: bx_(x + 1.5, x + 148.5, G + random.choice((0, 0, .8)), G + 12, d + 1.5, d + 138.5, random.choice(PL), 2.4)
        if random.random() < .30: bx_(x + 30, x + 82, G - 1.4, G + 2, d + 30, d + 74, CIEM, 1); [bx_(x + 33 + q * 8, x + 37 + q * 8, G - 2.6, G, d + 33, d + 71, PL[0], .5) for q in range(6)]
        for a in (10, 140):
            for b_ in (10, 130): bolt(x + a, G - .6, d + b_, PL[2], 2.2)
def line(x0, x1, d0, d1): bx_(x0, x1, G - 1.0, G + 1, d0, d1, LINIA, .2)
for d in (-250, 205): line(-1000, 2200, d - 4, d + 4); [bx_(x, x + 26, G - 4, G, d + 14, d + 20, TURK if (x // 180) % 2 else CIEPLA, .8) for x in range(-880, 2100, 180)]
for d in (PIT[2] - 12, PIT[3] + 12) if not PORT else ():                 # the hazard strip round the lift
    for x in range(PIT[0] - 15, PIT[1] + 15, 30): prism([(x, G - 1.3), (x + 15, G - 1.3), (x + 15, G), (x, G)], d - 8, d + 8, LINIA, .1, where=H_); prism([(x + 15, G - 1.2), (x + 30, G - 1.2), (x + 30, G), (x + 15, G)], d - 8, d + 8, CIEM, .1, where=H_)
if not PORT: [line(x - 8, x + 8, PIT[2] - 2, PIT[3] + 2) for x in (PIT[0] - 12, PIT[1] + 12)]
# ── the far wall: pillars, ribs, pipes, a walk along it, and the gate ──
WD = 560; TOP = -560; GATE = (-280, 1130)
def pillar(x, w=64, d=WD, h=TOP):
    prism([(x - w, G), (x - w * .62, G - 90), (x - w * .5, h), (x + w * .5, h), (x + w * .62, G - 90), (x + w, G)], d - 70, d + 30, FIL, 5, where=H_); bx_(x - w * .36, x + w * .36, h, G - 40, d - 82, d - 60, SCIA, 3); bx_(x - 5, x + 5, h + 60, G - 120, d - 87, d - 80, TURK, 1); bx_(x - w * .9, x + w * .9, G - 26, G, d - 96, d - 20, CIEM, 4)
    for q in range(6): bx_(x - w * .56, x + w * .56, h + 40 + q * 130, h + 58 + q * 130, d - 90, d - 56, CIEM if q % 2 else POMAR, 2)
    for s in (-1, 1): cy_((x + s * w * .72, h, d - 40), (x + s * w * .72, G - 60, d - 40), 7, LUFA); [cy_((x + s * w * .72, h + 70 + q * 120, d - 40), (x + s * w * .72, h + 82 + q * 120, d - 40), 10, STAL) for q in range(7)]
for x in (-900, -590, -280, 1130, 1430): pillar(x, 78 if x in GATE else 60)
for x in GATE: bx_(x - 22, x + 22, -200, G - 130, WD - 92, WD - 84, CIEM, 3); bx_(x - 15, x + 15, -188, G - 142, WD - 95, WD - 88, BURSZ, 1.4)      # the lit panels of the two posts, as in the town
def wall(x0, x1):
    bx_(x0, x1, TOP, G, WD, WD + 30, SCIA, 0); n = max(1, int((x1 - x0) / 92))
    for i in range(n):
        for k in range(8):
            a, b, y = x0 + (i + .05) * (x1 - x0) / n, x0 + (i + .95) * (x1 - x0) / n, TOP + 20 + k * 112
            if y + 100 > G: continue
            r_ = random.random(); prism(cham(a, y, b, y + 104, 8), WD - random.choice((8, 12, 18)), WD, random.choice((SCIA, SCIA, CIEM, PL[1])), 2.5, where=H_)
            if r_ < .18: bx_(a + 14, b - 14, y + 44, y + 54, WD - 22, WD - 6, CIEPLA if r_ < .09 else TURK, 1)
            elif r_ < .42: [bx_(a + 12, b - 12, y + 24 + q * 12, y + 30 + q * 12, WD - 22, WD - 4, CIEM, 1) for q in range(5)]
for a, b in ((-900, -590), (-590, -280), (1130, 1430), (1430, 1570)): wall(a, b)
for y, r_, m in ((-20, 9, LUFA), (4, 6, GUMA), (-60, 13, STAL), (150, 6, POMAR)): [cy_((a, y, WD - 34), (b, y, WD - 34), r_, m) for a, b in ((-1000, -310), (1160, 1500))]
def walk(x0, x1, y, d):                                             # a gallery with its rail
    bx_(x0, x1, y, y + 8, d, d + 60, PL[0], 2); [bx_(x0 + i * 60, x0 + i * 60 + 8, y + 6, y + 40, d + 20, d + 60, STAL, 1.5) for i in range(int((x1 - x0) / 60) + 1)]; [cy_((x0 + i * 60 + 4, y, d + 3), (x0 + i * 60 + 4, y - 46, d + 3), 1.8, LINIA, n=10, bev=0) for i in range(int((x1 - x0) / 60) + 1)]; [cy_((x0, y - q, d + 3), (x1, y - q, d + 3), 1.8, LINIA, n=10, bev=0) for q in (24, 46)]
walk(-900, -330, 90, WD - 130)
# the gate: a deep frame, its two leaves drawn aside, the sky
for y0, y1, d0, d1, m in ((-420, -330, WD - 40, WD + 40, FIL), (-330, -306, WD - 52, WD - 20, LINIA)): bx_(GATE[0], GATE[1], y0, y1, d0, d1, m, 5)
bx_(GATE[0], GATE[1], TOP, -420, WD, WD + 30, SCIA, 0); bx_(GATE[0] + 70, GATE[1] - 70, G - 5, G + 14, WD - 34, WD + 60, CIEM, 3)
for i in range(int((GATE[1] - GATE[0] - 150) / 30)): prism([(GATE[0] + 75 + i * 30, G - 8), (GATE[0] + 90 + i * 30, G - 8), (GATE[0] + 90 + i * 30, G - 4), (GATE[0] + 75 + i * 30, G - 4)], WD - 34, WD - 14, LINIA, .2, where=H_)
# ── out there: what stands before the hangar in the town, seen the other way ──
import numpy as np
REG = m_('Regolit', (.150, .149, .150), (.20, .20, .20), metallic=0, wear=0, rough=1, grain=.5, dirt=.35, scale=1.6); SKALA = m_('Skala', (.105, .108, .116), (.19, .19, .20), metallic=0, wear=.5, rough=.95, grain=.4, dirt=.5, scale=2.4); OUT = G + 10
def land(x0, x1, d0, d1, nx, nd, fn, m):
    V = [kit.SH.P(x0 + (x1 - x0) * i / nx, fn(x0 + (x1 - x0) * i / nx, d0 + (d1 - d0) * j / nd), d0 + (d1 - d0) * j / nd) for j in range(nd + 1) for i in range(nx + 1)]; me = bpy.data.meshes.new('ziemia'); me.from_pydata(V, [], [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(nd) for i in range(nx)]); return kit._obj('ziemia', me, m, H_, 0, 1)
RO = random.Random(5); WV = [(RO.uniform(.002, .012), RO.uniform(.002, .012), RO.uniform(0, 6.28), RO.uniform(1, 4)) for _ in range(16)]; HOLES = [(RO.uniform(-600, 2600), RO.uniform(1250, 2100), RO.uniform(30, 120)) for _ in range(26)]
def soil(x, d):
    y = OUT + sum(math.sin(x * a + d * b + p) * s_ for a, b, p, s_ in WV) * .35 * min(1, max(0, (d - 700) / 300))
    for hx, hd, r_ in HOLES:
        q = math.hypot(x - hx, d - hd) / r_
        if q < 1.6: y += r_ * (.26 * (1 - q * q) if q < 1 else -.10 * math.exp(-(q - 1) * 6))
    far = max(0, (d - 1900) / 900); return y - far * far * 700 * (.55 + .30 * math.sin(x * .0041 + 1.3) + .22 * math.sin(x * .011 + .4) + .08 * math.sin(x * .031))
land(-1400, 3600, WD + 40, 3000, 240, 130, soil, REG)
def basalt(x, d, n, r_=26, top=150):                                # six-sided columns in one another's company, as all about the base
    for i in range(n):
        for k in range(3): a = x + i * r_ * 1.74 + (k % 2) * r_ * .87, d + k * r_ * 1.5; h = top * (.45 + .55 * RO.random()) * (1 - .18 * k if k else .7); tube((a[0], OUT + 20, a[1]), (a[0], OUT - h, a[1]), r_ * .99, SKALA, n=6, bev=1.6, where=H_)
if not PORT:
    px_, pd_ = 360, WD + 430                                          # the drones' ring and the lit way to it
    for r0, h0, h1, m in ((150, -12, 14, FIL), (126, 14, 15.4, PL[1]), (96, 15.4, 16, LINIA), (84, 16, 16.6, PL[1])): tube((px_, OUT - h0, pd_), (px_, OUT - h1, pd_), r0, m, n=72, bev=.3 if r0 < 150 else 3, where=H_)
    [bx_(px_ + math.cos(a) * 138 - 6, px_ + math.cos(a) * 138 + 6, OUT - 20, OUT - 13, pd_ + math.sin(a) * 138 - 6, pd_ + math.sin(a) * 138 + 6, TURK, 1) for a in (i * math.pi / 5 for i in range(10))]
    bx_(px_ - 44, px_ + 44, OUT - 17.4, OUT - 16, pd_ - 6, pd_ + 6, LINIA, .2); [bx_(px_ + s_ * 44 - 7, px_ + s_ * 44 + 7, OUT - 17.4, OUT - 16, pd_ - 40, pd_ + 40, LINIA, .2) for s_ in (-1, 1)]
    for i in range(4): bx_(px_ - 60, px_ + 60, OUT - 6, OUT + 8, WD + 66 + i * 56, WD + 118 + i * 56, PL[i % 3], 3); [bx_(px_ + s_ * 66 - 4, px_ + s_ * 66 + 4, OUT - 14, OUT, WD + 86 + i * 56, WD + 94 + i * 56, CIEPLA, 1) for s_ in (-1, 1)]
    KONT = [m_('Kontener %d' % i, c, (.45, .44, .43), wear=1.0) for i, c in enumerate(((.30, .30, .30), (.24, .075, .060), (.060, .155, .165), (.245, .135, .060)))]
    def cont(x, d, h, m):
        L = 250; y = OUT - 4 - h; bx_(x, x + L, y - 104, y, d, d + 108, m, 4); [bx_(x + 14 + i * 24, x + 25 + i * 24, y - 96, y - 8, d - 4, d + 112, m, 1.4) for i in range(10)]; [bx_(x + q, x + q + 10, y - 105, y, d - 6, d + 113, STAL, 1.2) for q in (0, L - 10)]; bx_(x + L * .40, x + L * .60, y - 70, y - 36, d - 7, d, CIEM, 1.4); [bx_(x - 4, x + 2, y - 96, y - 8, d + 10 + q * 46, d + 52 + q * 46, m, 1.4) for q in (0, 1)]
    for x, d, h, m in ((900, WD + 420, 0, 2), (1170, WD + 420, 0, 1), (1170, WD + 420, 106, 0), (1440, WD + 420, 0, 3), (1010, WD + 600, 0, 0), (1290, WD + 600, 0, 2), (1290, WD + 600, 106, 1), (760, WD + 640, 0, 3)): cont(x, d, h, KONT[m])
    for x in (850, 1740):                                             # the yard's crane
        for d in (WD + 360, WD + 770): bx_(x - 16, x + 16, OUT - 420, OUT, d - 16, d + 16, FIL, 3); bx_(x - 28, x + 28, OUT - 22, OUT + 4, d - 28, d + 28, CIEM, 3)
        bx_(x - 20, x + 20, OUT - 450, OUT - 418, WD + 340, WD + 790, STAL, 4)
    bx_(820, 1770, OUT - 500, OUT - 452, WD + 540, WD + 592, LINIA, 4); [bx_(836 + i * 72, 872 + i * 72, OUT - 496, OUT - 456, WD + 535, WD + 541, CIEM, .6) for i in range(13)]; bx_(1200, 1310, OUT - 530, OUT - 440, WD + 520, WD + 612, STAL, 4); [tube((1230 + q * 50, OUT - 440, WD + 566), (1230 + q * 50, OUT - 330, WD + 566), 2.4, GUMA, n=8, bev=0, where=H_) for q in (0, 1)]
    for x in (-150, 700, 1000): cy_((x, OUT, WD + 190), (x, OUT - 230, WD + 190), 5, FIL, n=14); bx_(x - 22, x + 8, OUT - 240, OUT - 230, WD + 180, WD + 200, CIEM, 2); bx_(x - 20, x + 4, OUT - 230, OUT - 226, WD + 182, WD + 198, CIEPLA, .6)
    basalt(-620, WD + 420, 9, 30, 260); basalt(-420, WD + 900, 12, 34, 220); basalt(1850, WD + 260, 14, 34, 330)
for _ in range(90):
    x, d, r_ = RO.uniform(-900, 2600), RO.uniform(WD + 200, 2000), 4 + 30 * RO.random() ** 4; bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=r_ * U, location=kit.SH.P(x, soil(x, d) - r_ * .3, d)); o = bpy.context.object; o.scale = (1, RO.uniform(.7, 1.1), RO.uniform(.5, .8)); [q.objects.unlink(o) for q in list(o.users_collection)]; coll(H_).objects.link(o); o.data.materials.append(SKALA)
    for v in o.data.vertices: v.co *= RO.uniform(.82, 1.12)
def sky():
    A, E = (math.radians(v) for v in VIEW['B']); F_ = Vector((math.sin(A) * math.cos(E), math.cos(A) * math.cos(E), -math.sin(E))); m = bpy.data.materials.new('Niebo'); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; n.clear(); o = n.new('ShaderNodeOutputMaterial'); e = n.new('ShaderNodeEmission'); l.new(e.outputs[0], o.inputs[0]); t = n.new('ShaderNodeTexCoord'); v = n.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 2.6; l.new(t.outputs['Object'], v.inputs['Vector']); r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .0; r.color_ramp.elements[0].color = (1, 1, 1, 1); r.color_ramp.elements[1].position = .035; r.color_ramp.elements[1].color = (.004, .006, .016, 1); l.new(v.outputs['Distance'], r.inputs[0]); l.new(r.outputs[0], e.inputs[0])
    bpy.ops.mesh.primitive_plane_add(size=60, location=Vector((5.0, 0, 1.5)) + F_ * 75); o_ = bpy.context.object; o_.rotation_euler = (-F_).to_track_quat('Z', 'Y').to_euler(); [q.objects.unlink(o_) for q in list(o_.users_collection)]; coll(H_).objects.link(o_); o_.data.materials.append(m)
sky()
# ── the wall ahead of her bow, seen from its near side ──
XW = 1560
bx_(XW, XW + 30, TOP, G, -900, WD, SCIA, 0)
for j in range(-7, 5):
    d = j * 120
    for k in range(7):
        y = TOP + 20 + k * 118
        if y + 108 < G - 60: beam(XW - random.choice((8, 14, 20)), XW, [(d + 5, y + 8), (d + 13, y), (d + 107, y), (d + 115, y + 8), (d + 115, y + 102), (d + 107, y + 110), (d + 13, y + 110), (d + 5, y + 102)], random.choice((SCIA, CIEM, PL[1])), 2.5, where=H_)
        if random.random() < .15: bx_(XW - 26, XW - 12, y + 44, y + 54, d + 18, d + 100, random.choice((TURK, CIEPLA)), 1)
for d in (-640, -330, 330): bx_(XW - 70, XW + 10, TOP, G, d - 34, d + 34, FIL, 6); bx_(XW - 80, XW - 66, TOP, G - 60, d - 20, d + 20, SCIA, 3); bx_(XW - 85, XW - 78, TOP + 40, G - 130, d - 5, d + 5, TURK, 1); bx_(XW - 98, XW, G - 26, G, d - 52, d + 52, CIEM, 4)
bx_(XW - 34, XW - 6, -60, G, -250, 260, STAL, 4); [bx_(XW - 40, XW - 30, -40 + i * 62, 12 + i * 62, -236, 246, FIL if i % 2 else PL[0], 4) for i in range(6)]; bx_(XW - 46, XW - 20, -84, -58, -262, 272, POMAR, 3); [bx_(XW - 48, XW - 40, G - 30, G - 4, -240 + i * 40, -220 + i * 40, LINIA, .4) for i in range(12)]
# ── things about ──
def crate(x, d, s=46, h=38, y=G, m=None): m = m or random.choice((POMAR, STAL, FIL)); prism(cham(x, y - h, x + s, y, 4), d, d + s * .8, m, 2, where=H_); [bx_(x + s * q - 3, x + s * q + 3, y - h - 1.5, y, d - 2, d + s * .8 + 2, CIEM, 1) for q in (.22, .78)]; bx_(x + s * .36, x + s * .64, y - h * .62, y - h * .42, d - 3, d, TURK, .6)
for a in ((1330, 330), (1385, 330)) + (() if PORT else ((1090, -150), (1142, -150), (1110, -100), (-300, 250), (-240, 250), (-350, 300))): crate(*a)
crate(1352, 338, 42, 34, G - 38)
if not PORT: crate(1114, -142, y=G - 38); crate(-280, 260, 42, 34, G - 38)
def desk(x, d, w=92): prism(cham(x, G - 60, x + w, G, 6), d, d + 40, STAL, 3, where=H_); beam(x + 6, x + w - 6, [(d - 8, G - 60), (d + 34, G - 84), (d + 40, G - 78), (d + 2, G - 54)], CIEM, 1.5, where=H_); beam(x + 14, x + w - 14, [(d - 6.6, G - 62), (d + 30, G - 83.4), (d + 30, G - 85), (d - 7.6, G - 63.4)], EKRAN, .2, where=H_); bx_(x + 10, x + w - 10, G - 132, G - 88, d + 38, d + 46, CIEM, 3); bx_(x + 16, x + w - 16, G - 127, G - 93, d + 36, d + 40, EKRAN, .5); bx_(x + w / 2 - 6, x + w / 2 + 6, G - 100, G - 40, d + 42, d + 50, LUFA, 1)
if PORT: desk(-800, 400, 92); desk(-660, 400, 92)
else: desk(-560, 390, 92); desk(-430, 390, 92)
def tank(x, d, L=250, r=62):                                         # he2, and the hose to her
    y = G - r - 22; cy_((x, y, d), (x + L, y, d), r, BIALY, n=64, bev=16); [cy_((x + q * L, y, d), (x + q * L + 12, y, d), r + 2.5, m, n=64) for q, m in ((.16, POMAR), (.78, STAL))]; [bx_(x + q * L - 14, x + q * L + 14, G - 46, G, d - 52, d + 52, STAL, 3) for q in (.2, .8)]; [cy_((x + q * L, y - r - 12, d), (x + q * L, y - r + 6, d), 13, LUFA) for q in (.38, .6)]; bx_(x + L * .40, x + L * .62, y - 16, y + 18, d - r - 4, d - r + 10, CIEM, 2); bx_(x + L * .43, x + L * .59, y - 11, y + 4, d - r - 6, d - r, EKRAN, .5); cy_((x - 6, y, d), (x + 2, y, d), 22, POMAR, n=40)
    pipe([(x + L * .2, G - 40, d + 40), (x + L * .1, G - 6, d + 90), (x + L * .3, G - 5, d + 170), (x + L * .8, G - 5, d + 150), (x + L * .9, G - 5, d + 250), (x + L * .7, G - 70, d + 330)], 5.5, GUMA, where=H_)
tank(1180, 250, 270, 66)
if not PORT: tank(-700, -40, 230, 58)
from iso_tug import tug                                              # update408: tractors, not blocks
TM = dict(STAL=STAL, CIEM=CIEM, GUMA=GUMA, POMAR=POMAR, LUFA=LUFA, MUR=FIL, ZOL=LINIA, WNET=CIEM, SZYBA=EKRAN, LAMPA=CIEPLA, CZERW=glow('Tyl ciagnika', (1, .08, .04), 1.2, 6))
def cart(x, d, e, load): tug(lambda a, c, h0, h1, d0, d1, m, bev: bx_(a, c, G - h1, G - h0, d0, d1, m, bev), lambda L, d0, d1, m, bev: prism([(a, G - h) for a, h in L], d0, d1, m, bev, where=H_), lambda a, c, r, m, n: cy_((a[0], G - a[1], a[2]), (c[0], G - c[1], c[2]), r, m, n=n, bev=.3), TM, x + 42, d + 23, e, 1.12, load)
if PORT: cart(1240, -60, -1, 1)
else: cart(1060, -290, 1, 1); cart(-330, -330, -1, 2)
def chest(x, d, w=70, h=74):                                         # a tool chest on wheels, its drawers
    prism(cham(x, G - h, x + w, G - 9, 4), d, d + 40, POMAR, 2.4, where=H_); [bx_(x + 5, x + w - 5, G - h + 8 + i * 15, G - h + 20 + i * 15, d - 2.4, d + 1, CIEM, 1) for i in range(4)]; [bx_(x + w * .3, x + w * .7, G - h + 12 + i * 15, G - h + 14.6 + i * 15, d - 5, d - 2, STAL, .6) for i in range(4)]; bx_(x - 2, x + w + 2, G - h - 5, G - h + 1, d - 3, d + 43, STAL, 1.4); [cy_((x + a, G - 6, d + b), (x + a, G - 6, d + b + 5), 6, GUMA) for a in (10, w - 10) for b in (0, 34)]; bx_(x + 8, x + 30, G - h - 16, G - h - 5, d + 8, d + 26, LUFA, 1.4); cy_((x + 40, G - h - 10, d + 6), (x + 60, G - h - 10, d + 30), 4, STAL)
def stairs(x, d, n=6):                                               # steps on wheels, for whoever works on her side
    for i in range(n): bx_(x + i * 20, x + i * 20 + 24, G - 18 - i * 17, G - 13 - i * 17, d, d + 54, STAL, 1); [cy_((x + i * 20 + 12, G - 14 - i * 17, d + e), (x + i * 20 + 12, G - 14 - i * 17 - 44, d + e), 1.6, LINIA, n=8, bev=0) for e in (2, 52) if i % 2 == 0]
    [cy_((x + 12, G - 58, d + e), (x + (n - 1) * 20 + 12, G - 58 - (n - 1) * 17, d + e), 1.8, LINIA, n=8, bev=0) for e in (2, 52)]; bx_(x + n * 20, x + n * 20 + 62, G - 18 - n * 17, G - 12 - n * 17, d, d + 54, PL[2], 1); [cy_((x + n * 20 + a, G - 14 - n * 17, d + e), (x + n * 20 + a, G - 8, d + e), 3, FIL, n=10, bev=0) for a in (4, 58) for e in (4, 50)]; [cy_((x + n * 20 + a, G - 14 - n * 17, d + 52), (x + n * 20 + a, G - 58 - n * 17, d + 52), 1.6, LINIA, n=8, bev=0) for a in (2, 60)]; cy_((x + n * 20, G - 58 - n * 17, d + 52), (x + n * 20 + 62, G - 58 - n * 17, d + 52), 1.8, LINIA, n=8, bev=0); [cy_((x + n * 20 + a, G - 7, d + e), (x + n * 20 + a, G - 7, d + e + 5), 7, GUMA) for a in (6, 56) for e in (2, 46)]
if not PORT: chest(560, 245); chest(-330, -130, 62, 66); stairs(700, 215); stairs(-240, 130, 5); [cy_((330 + i * 26, G - 26, 272), (330 + i * 26, G, 272), 10, (BIALY, FIL, POMAR)[i % 3], n=24, bev=2) for i in range(4)]
else: stairs(700, 190); chest(560, 210)
# the crane over the far side: a rail, a trolley, a hook
bx_(-1000, 1560, -400, -372, 300, 330, POMAR, 3); [bx_(-1000 + i * 60, -970 + i * 60, -394, -378, 296, 300, CIEM, .5) for i in range(43)]; bx_(1190, 1290, -372, -330, 285, 345, STAL, 4); bx_(1205, 1275, -330, -318, 290, 340, LINIA, 1); [cy_((1240 + q, -320, 315), (1240 + q, -120, 315), 1.6, GUMA, n=8, bev=0) for q in (-10, 10)]; bx_(1222, 1258, -124, -96, 300, 330, LINIA, 3); ring((1240, -78, 315), 13, 4, LUFA, axis='Y', where=H_)
# people at work
from iso_crew import Crew; CR = Crew(kit, dict(CIEMNA=CIEMNA, STAL=STAL, PALE=PALE))
for x, d, suit, f, a in (((-500, 340, 'terra', 'B', 'idle'), (-385, 345, 'aquarius', 'B', 'idle')) if not PORT else ((1100, 230, 'terra', 'R', 'idle'),)): CR.man(kit.SH.P(x, G - 1, d), suit, f, a, .15, where=H_)
if PORT:                                                             # the port's own long house and its tower, across the apron (iso_port.py)
    P_ = open(os.path.join(HERE, 'iso_port.py'), encoding='utf-8').read(); JASNY = m_('Pancerz portu', (.185, .195, .215), (.56, .56, .56), wear=.7); JASNY2 = m_('Pancerz portu 2', (.115, .124, .142), (.44, .44, .46), wear=.8); a_ = P_.index('HD, HX0, HX1, HT = '); exec(compile(P_[a_:P_.index('# the sleeve for her hatch')].replace('HD, HX0, HX1, HT = 470, 210, 1720, 118', 'HD, HX0, HX1, HT = 1130, 60, 2400, 118').replace("exec(compile(part('def walk(', '\\nwalk('), __file__, 'exec')); ", '').replace('X, D_ = 1160', 'X, D_ = 900'), __file__, 'exec'))
# ── the lift's platform: the same plates, a skirt of steel, lamps along its edge ──
PW = 'PLYTA'
def pb(x0, x1, y0, y1, d0, d1, m, bev=1.6): return box(x0, y0, x1, y1, d0, d1, m, bev, where=PW)
RP = random.Random(8); p0, p1, e0, e1 = PIT[0] + 4, PIT[1] - 4, PIT[2] + 4, PIT[3] - 4; pb(p0, p1, G + 6, G + 40, e0, e1, CIEM, 2)
for i in range(7): [pb(p0 + 2 + i * 149, min(p1, p0 + 147 + i * 149), G + RP.choice((0, 0, .8)), G + 12, e0 + 2 + j * 136, e0 + 134 + j * 136, RP.choice(PL), 2.4) for j in range(2)]; [bolt(p0 + 12 + i * 149 + a, G - .6, e0 + 12 + j * 126, PL[2], 2.2) for a in (0, 124) for j in range(3)]
[pb(p0 + 40 + i * 149, p0 + 104 + i * 149, G - 1.2, G + 2, 6, 34, CIEM, 1) for i in range(7)]; [pb(p0 + 43 + i * 149 + q * 8, p0 + 47 + i * 149 + q * 8, G - 2.2, G, 8, 32, PL[0], .5) for i in range(7) for q in range(7)]
pb(p0 + 10, p1 - 10, G - 1, G + 1, e0 + 9, e0 + 14, LINIA, .2); pb(p0 + 10, p1 - 10, G - 1, G + 1, e1 - 14, e1 - 9, LINIA, .2); [pb(x, x + 5, G - 1, G + 1, e0 + 9, e1 - 9, LINIA, .2) for x in (p0 + 10, p1 - 15)]
pb(p0, p1, G + 14, G + 36, e0 - 3, e0 + 2, FIL, 1.5); pb(p0 - 3, p0 + 2, G + 14, G + 36, e0, e1, FIL, 1.5); [pb(p0 + 20 + i * 74, p0 + 44 + i * 74, G + 20, G + 30, e0 - 5, e0 - 2, LINIA if i % 2 else CIEM, .6) for i in range(14)]
# ── one leg of a ship's gear: cylinder, piston, a brace, a foot on a joint. Its foot at (0, G, 0) ──
NW = 'NOGA'
def nc(a, b_, r_, m, **k): return tube(a, b_, r_, m, where=NW, **k)
def nb(x0, x1, y0, y1, d0, d1, m, bev=1.6): return box(x0, y0, x1, y1, d0, d1, m, bev, where=NW)
nc((0, G - 150, 0), (0, G - 52, 0), 11, LUFA, n=28); nc((0, G - 56, 0), (0, G - 14, 0), 6.6, BIALY, n=24); [nc((0, G - q, 0), (0, G - q + 7, 0), 13.4, STAL, n=28) for q in (62, 92, 122)]; nc((-20, G - 132, 0), (-3, G - 30, 0), 3.4, STAL, n=12); nc((-1, G - 34, 0), (-1, G - 24, 0), 9, STAL, n=20); pipe([(9, G - 120, -8), (16, G - 86, -12), (13, G - 50, -10), (6, G - 24, -6)], 1.8, GUMA, where=NW)
nc((0, G - 16, -12), (0, G - 16, 12), 7, CIEM, n=20); prism([(-26, G), (-26, G - 5), (-14, G - 12), (14, G - 12), (26, G - 5), (26, G)], -24, 24, FIL, 2.2, where=NW); prism([(-20, G - 6), (-11, G - 13.4), (11, G - 13.4), (20, G - 6)], -17, 17, CIEM, 1, where=NW); nb(-9, 9, G - 15, G - 12, -19, -15, LINIA, .4)
def area(x, y, d, e, c, s, tilt=(0, 0, 0)): L = bpy.data.lights.new('Lampa hangaru', 'AREA'); L.energy = e; L.color = c; L.size = s; o = bpy.data.objects.new('Lampa hangaru', L); o.location = kit.SH.P(x, y, d); o.rotation_euler = tilt; coll(H_).objects.link(o)
for x in (-500, 300, 1100): area(x, -520, 40, 190, (1, .90, .76), 2.4)
for x, y, d, c in ((-600, 200, 470, (.9, .95, 1)), (1450, 150, 330, (.9, .95, 1)), (1450, 150, -330, (.9, .95, 1)), (1250, 60, 470, (1, .72, .42))): area(x, y, d, 26, c, .8, (math.radians(70), 0, 0))
for o in [o for o in coll('NITY').objects if o not in HERS]: coll('NITY').objects.unlink(o); coll(H_).objects.link(o)      # the floor's rivets are the hangar's
if __name__ == '__main__':
    out, k, n = os.path.abspath(ARGS[1]), float(ARGS[3]) if len(ARGS) > 3 else 1, int(ARGS[4]) if len(ARGS) > 4 else 32; os.makedirs(os.path.dirname(out), exist_ok=True); own_pen = os.environ.get('PEN') == '1'
    light(); [setattr(q, 'energy', q.energy * v) for q, v in ((bpy.data.lights['Slonce'], .55), (bpy.data.lights['Wypelnienie'], 1.0), (bpy.data.lights['Kontra'], .7))]
    show = {'plate': (PW,), 'leg': (NW,)}.get(WHAT, (H_,))
    for c in bpy.context.view_layer.layer_collection.children: c.exclude = c.name not in show
    if WHAT == 'leg': eye(*VIEW['B'], 200 / 103.2, tuple(kit.SH.P(0, G - 70, 0))); picture(200, 200, out, k, n, 1.3)
    else: eye(*VIEW['B'], 1920 / 103.2, (5.0, 0, 1.5)); picture(1920, 1080, out, k, n, 1.3)
    bpy.context.view_layer.freestyle_settings.use_culling = True; bpy.context.scene.render.use_freestyle = not own_pen; bpy.ops.render.render(write_still=True); own_pen and kit.pen(out, k, 1.2); print('ok', out, len(bpy.data.objects), flush=True)
