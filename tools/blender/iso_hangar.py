"""THE HANGAR IN 3D (update406 a picture for jj, since update407 behind the HANGAR and the LOADOUT, `empty`: the game puts in the ship you fly): after his own pictures of a ship on a station's floor (mw_corvetta_ab_01_space_station_*, 30.12) — seen from the
same corner as the 3D fight, so a hull's pictures lie on it to the pixel. Terra's yard: worn plates, yellow lines, pillars, a gate open on the sky.
python3 tools/blender/iso_hangar.py <out.png> [open|shut|empty] [k 1] [samples 32] [mask]: 1920 x 1080 of the game's Full HD pixels. For the game: `<dir>/hall.png empty 1 32 mask`,
then `iso_town.py pack <dir>`."""
import sys, os, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True; ARGS = sys.argv[:]; os.environ['CREW'] = '0'
MODEL = os.path.join(HERE, 'iso_scout.py'); src = open(MODEL, encoding='utf-8').read(); __file__ = MODEL; exec(compile(src[:src.rindex("if __name__ == '__main__':")], MODEL, 'exec'))
random.seed(12); HERS = set(coll('NITY').objects); H_ = 'HANGAR'; G = 372                                # the floor, in the pixels of her side picture
def m_(n, c, w, **k): return metal(n, c, worn=w, **{**dict(rough=.62, metallic=.25, wear=.8, dirt=.7, grain=.30), **k})
PL = [m_('Plyta %d' % i, c, (.42, .41, .39), scale=4.0) for i, c in enumerate(((.150, .146, .140), (.118, .116, .113), (.182, .176, .166)))]; SCIA = m_('Sciana hangaru', (.074, .082, .090), (.34, .37, .40)); FIL = m_('Filar', (.215, .205, .188), (.62, .60, .55)); CIEM = m_('Ciemna hangaru', (.022, .026, .031), (.16, .19, .22)); LINIA = m_('Linia', (.62, .36, .03), (.20, .18, .15), metallic=0, wear=1.0); BIALY = m_('Bialy lakier', (.56, .55, .52), (.32, .31, .30), metallic=.1, scale=5)
TURK = glow('Turkus', (.05, .80, .95), 1.25, 16); CIEPLA = glow('Ciepla', (1, .72, .38), 1.3, 22); EKRAN = glow('Ekran hangaru', (.06, .55, .75), 1.0, 7, (.02, .16, .26))
def bx_(x0, x1, y0, y1, d0, d1, m, bev=1.6): return box(x0, y0, x1, y1, d0, d1, m, bev, where=H_)
def cy_(a, b, r, m, **k): return tube(a, b, r, m, where=H_, **k)
# ── the floor: plates in three tones, a trench with its grating, the lines ──
bx_(-1100, 2300, G + 8, G + 60, -1500, 700, CIEM, 0)
for i in range(-7, 15):
    for j in range(-10, 5):
        x, d = i * 150, j * 140 + 20
        if d >= 480 and 250 < x < 1000 and False: continue
        if random.random() < .16:
            for q in range(2): bx_(x + 1.5 + q * 75, x + 73.5 + q * 75, G, G + 12, d + 1.5, d + 138.5, random.choice(PL), 2.4)
        else: bx_(x + 1.5, x + 148.5, G + random.choice((0, 0, .8)), G + 12, d + 1.5, d + 138.5, random.choice(PL), 2.4)
        if random.random() < .30: bx_(x + 30, x + 82, G - 1.4, G + 2, d + 30, d + 74, CIEM, 1); [bx_(x + 33 + q * 8, x + 37 + q * 8, G - 2.6, G, d + 33, d + 71, PL[0], .5) for q in range(6)]
        for a in (10, 140):
            for b_ in (10, 130): bolt(x + a, G - .6, d + b_, PL[2], 2.2)
def line(x0, x1, d0, d1): bx_(x0, x1, G - 1.0, G + 1, d0, d1, LINIA, .2)
for d in (-250, 205): line(-1000, 2200, d - 4, d + 4); [bx_(x, x + 26, G - 4, G, d + 14, d + 20, TURK if (x // 180) % 2 else CIEPLA, .8) for x in range(-880, 2100, 180)]
for d in (-215, 170):                                                # the hazard strip on either side of her
    for x in range(-20, 900, 30): prism([(x, G - 1.3), (x + 15, G - 1.3), (x + 15, G), (x, G)], d - 9, d + 9, LINIA, .1, where=H_); prism([(x + 15, G - 1.2), (x + 30, G - 1.2), (x + 30, G), (x + 15, G)], d - 9, d + 9, CIEM, .1, where=H_)
for x in (-35, 895): line(x - 5, x + 5, -224, 180)
# ── what she stands on: four clamps under her keel ──
for x in (165, 425, 640):
    y0 = 306 if x < 600 else 262
    for d in (-38, 38): bx_(x - 30, x + 30, G - 14, G, d - 22, d + 22, CIEM, 3); bx_(x - 22, x + 22, G - 22, G - 12, d - 16, d + 16, FIL, 3); cy_((x, y0, d * .8), (x, G - 16, d), 7, LUFA); cy_((x, (y0 + G) / 2, d * .9), (x, G - 18, d), 10, STAL); bx_(x - 26, x + 26, y0 - 2, y0 + 8, d * .8 - 14, d * .8 + 14, POMAR if x != 425 else STAL, 2)
# ── the far wall: pillars, ribs, pipes, a walk along it, and the gate ──
WD = 560; TOP = -560; GATE = (330, 1130)
def pillar(x, w=64, d=WD, h=TOP):
    prism([(x - w, G), (x - w * .62, G - 90), (x - w * .5, h), (x + w * .5, h), (x + w * .62, G - 90), (x + w, G)], d - 70, d + 30, FIL, 5, where=H_); bx_(x - w * .36, x + w * .36, h, G - 40, d - 82, d - 60, SCIA, 3); bx_(x - 5, x + 5, h + 60, G - 120, d - 87, d - 80, TURK, 1); bx_(x - w * .9, x + w * .9, G - 26, G, d - 96, d - 20, CIEM, 4)
    for q in range(6): bx_(x - w * .56, x + w * .56, h + 40 + q * 130, h + 58 + q * 130, d - 90, d - 56, CIEM if q % 2 else POMAR, 2)
    for s in (-1, 1): cy_((x + s * w * .72, h, d - 40), (x + s * w * .72, G - 60, d - 40), 7, LUFA); [cy_((x + s * w * .72, h + 70 + q * 120, d - 40), (x + s * w * .72, h + 82 + q * 120, d - 40), 10, STAL) for q in range(7)]
for x in (-900, -590, -280, 30, 330, 1130, 1430): pillar(x, 78 if x in GATE else 60)
def wall(x0, x1):
    bx_(x0, x1, TOP, G, WD, WD + 30, SCIA, 0); n = max(1, int((x1 - x0) / 92))
    for i in range(n):
        for k in range(8):
            a, b, y = x0 + (i + .05) * (x1 - x0) / n, x0 + (i + .95) * (x1 - x0) / n, TOP + 20 + k * 112
            if y + 100 > G: continue
            r_ = random.random(); prism(cham(a, y, b, y + 104, 8), WD - random.choice((8, 12, 18)), WD, random.choice((SCIA, SCIA, CIEM, PL[1])), 2.5, where=H_)
            if r_ < .18: bx_(a + 14, b - 14, y + 44, y + 54, WD - 22, WD - 6, CIEPLA if r_ < .09 else TURK, 1)
            elif r_ < .42: [bx_(a + 12, b - 12, y + 24 + q * 12, y + 30 + q * 12, WD - 22, WD - 4, CIEM, 1) for q in range(5)]
for a, b in ((-900, -590), (-590, -280), (-280, 30), (30, 330), (1130, 1430), (1430, 1570)): wall(a, b)
for y, r_, m in ((-20, 9, LUFA), (4, 6, GUMA), (-60, 13, STAL), (150, 6, POMAR)): [cy_((a, y, WD - 34), (b, y, WD - 34), r_, m) for a, b in ((-1000, 330), (1130, 1500))]
def walk(x0, x1, y, d):                                             # a gallery with its rail
    bx_(x0, x1, y, y + 8, d, d + 60, PL[0], 2); [bx_(x0 + i * 60, x0 + i * 60 + 8, y + 6, y + 40, d + 20, d + 60, STAL, 1.5) for i in range(int((x1 - x0) / 60) + 1)]; [cy_((x0 + i * 60 + 4, y, d + 3), (x0 + i * 60 + 4, y - 46, d + 3), 1.8, LINIA, n=10, bev=0) for i in range(int((x1 - x0) / 60) + 1)]; [cy_((x0, y - q, d + 3), (x1, y - q, d + 3), 1.8, LINIA, n=10, bev=0) for q in (24, 46)]
walk(-900, 250, 90, WD - 130)
# the gate: a deep frame, its two leaves drawn aside, the sky
for y0, y1, d0, d1, m in ((-330, -250, WD - 40, WD + 40, FIL), (-250, -232, WD - 52, WD - 20, POMAR)): bx_(330, 1130, y0, y1, d0, d1, m, 5)
bx_(330, 1130, TOP, -330, WD, WD + 30, SCIA, 0); [prism(cham(380 + i * 118, TOP + 30, 488 + i * 118, -345, 10), WD - 14, WD, SCIA if i % 2 else CIEM, 2.5, where=H_) for i in range(6)]; bx_(400, 1060, G - 6, G + 14, WD - 30, WD + 40, CIEM, 3)
for i in range(26): prism([(400 + i * 25, G - 8), (413 + i * 25, G - 8), (413 + i * 25, G - 4), (400 + i * 25, G - 4)], WD - 34, WD - 12, LINIA, .2, where=H_)
for s, x in ((-1, 400), (1, 1060)): prism(cham(min(x, x + s * 62), -240, max(x, x + s * 62), G, 5), WD - 14, WD + 16, STAL, 3, where=H_); [bx_(min(x, x + s * 54), max(x, x + s * 54), -190 + q * 110, -182 + q * 110, WD - 22, WD - 8, POMAR, 1) for q in range(5)]
def sky():
    m = bpy.data.materials.new('Niebo'); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; n.clear(); o = n.new('ShaderNodeOutputMaterial'); e = n.new('ShaderNodeEmission'); l.new(e.outputs[0], o.inputs[0]); t = n.new('ShaderNodeTexCoord'); v = n.new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value = 2.6; l.new(t.outputs['Object'], v.inputs['Vector']); r = n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .0; r.color_ramp.elements[0].color = (1, 1, 1, 1); r.color_ramp.elements[1].position = .035; r.color_ramp.elements[1].color = (.004, .007, .022, 1); l.new(v.outputs['Distance'], r.inputs[0]); l.new(r.outputs[0], e.inputs[0])
    o_ = box(200, -900, 1300, 1500, 1000, 1001, m, 0, where=H_); o_.name = 'niebo'
    bpy.ops.mesh.primitive_uv_sphere_add(radius=5.2, segments=128, ring_count=64, location=(0, 0, 0)); s = bpy.context.object; s.name = 'Ziemia'; [q.objects.unlink(s) for q in list(s.users_collection)]; coll(H_).objects.link(s); [setattr(p, 'use_smooth', True) for p in s.data.polygons]
    A, E = (math.radians(v) for v in VIEW['B']); R_ = Vector((math.cos(A), -math.sin(A), 0)); U_ = Vector((math.sin(A) * math.sin(E), math.cos(A) * math.sin(E), math.cos(E))); F_ = Vector((math.sin(A) * math.cos(E), math.cos(A) * math.cos(E), -math.sin(E))); at_ = lambda a, b, f: Vector((5.0, 0, 1.5)) + R_ * a + U_ * b + F_ * f      # placed on the picture: right, up, away
    s.location = at_(2.9, -.6, 40); bpy.data.objects.remove(o_); bpy.ops.mesh.primitive_plane_add(size=40, location=at_(0, 0, 60)); o_ = bpy.context.object; o_.rotation_euler = (-F_).to_track_quat('Z', 'Y').to_euler(); [q.objects.unlink(o_) for q in list(o_.users_collection)]; coll(H_).objects.link(o_); o_.data.materials.append(m)
    # THE EARTH IS SMALL AND RUINED (jj 20.10; js/townview.js `ruinedEarth` — the only Earth anywhere in the game): ash from pole to pole, fires under it
    m = bpy.data.materials.new('Ziemia'); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; n.clear(); o = n.new('ShaderNodeOutputMaterial'); e = n.new('ShaderNodeEmission'); l.new(e.outputs[0], o.inputs[0]); t = n.new('ShaderNodeTexCoord')
    def N_(k, **q):
        x = n.new(k)
        for a_, v in q.items(): (setattr(x, a_, v) if hasattr(x, a_) else x.inputs[a_].__setattr__('default_value', v))
        return x
    def ramp(src, *L):
        r = n.new('ShaderNodeValToRGB'); [r.color_ramp.elements.new(.5) for _ in range(len(L) - 2)]
        for q, (at, c) in zip(r.color_ramp.elements, L): q.position = at; q.color = (*c, 1)
        l.new(src, r.inputs[0]); return r.outputs[0]
    def mix(a, b, f, how='MIX'):
        x = n.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = how; l.new(a, x.inputs[6]); l.new(b, x.inputs[7]); (l.new(f, x.inputs[0]) if not isinstance(f, (int, float)) else setattr(x.inputs[0], 'default_value', f)); return x.outputs[2]
    warp = N_('ShaderNodeTexNoise', Scale=.55, Detail=5.0); l.new(t.outputs['Object'], warp.inputs['Vector']); add = n.new('ShaderNodeVectorMath'); add.operation = 'MULTIPLY_ADD'; l.new(warp.outputs['Color'], add.inputs[0]); add.inputs[1].default_value = (2.6, 2.6, 1.1); l.new(t.outputs['Object'], add.inputs[2])
    ash = N_('ShaderNodeTexNoise', Scale=.62, Detail=12.0, Roughness=.62); l.new(add.outputs[0], ash.inputs['Vector']); cloud = ramp(ash.outputs['Fac'], (.30, (.014, .011, .012)), (.46, (.050, .038, .034)), (.58, (.125, .098, .083)), (.74, (.270, .215, .180)))
    fire = N_('ShaderNodeTexNoise', Scale=2.3, Detail=9.0, Roughness=.66); l.new(add.outputs[0], fire.inputs['Vector']); gap = ramp(ash.outputs['Fac'], (.36, (1, 1, 1)), (.50, (0, 0, 0))); burn = mix(ramp(fire.outputs['Fac'], (.50, (0, 0, 0)), (.60, (.75, .10, .012)), (.72, (1.9, .72, .14))), gap, 1.0, 'MULTIPLY')
    g_ = n.new('ShaderNodeNewGeometry'); d_ = n.new('ShaderNodeVectorMath'); d_.operation = 'DOT_PRODUCT'; l.new(g_.outputs['Normal'], d_.inputs[0]); d_.inputs[1].default_value = tuple((R_ * -.55 + U_ * .62 - F_ * .35).normalized()); day = ramp(d_.outputs['Value'], (.02, (.10, .10, .13)), (.75, (1.25, 1.20, 1.15)))
    w = N_('ShaderNodeLayerWeight', Blend=.5); haze = mix(ramp(w.outputs['Facing'], (.60, (0, 0, 0)), (.90, (.20, .11, .065)), (1.0, (.55, .34, .22))), day, 1.0, 'MULTIPLY'); l.new(mix(mix(mix(cloud, day, 1.0, 'MULTIPLY'), burn, 1.0, 'ADD'), haze, 1.0, 'ADD'), e.inputs[0]); s.data.materials.append(m)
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
for a in ((1010, -120), (1062, -120), (1030, -70), (1330, 330), (1385, 330), (-430, 330), (-370, 330), (-480, 380)): crate(*a)
crate(1034, -112, y=G - 38); crate(1352, 338, 42, 34, G - 38); crate(-410, 340, 42, 34, G - 38)
def desk(x, d, w=92): prism(cham(x, G - 60, x + w, G, 6), d, d + 40, STAL, 3, where=H_); beam(x + 6, x + w - 6, [(d - 8, G - 60), (d + 34, G - 84), (d + 40, G - 78), (d + 2, G - 54)], CIEM, 1.5, where=H_); beam(x + 14, x + w - 14, [(d - 6.6, G - 62), (d + 30, G - 83.4), (d + 30, G - 85), (d - 7.6, G - 63.4)], EKRAN, .2, where=H_); bx_(x + 10, x + w - 10, G - 132, G - 88, d + 38, d + 46, CIEM, 3); bx_(x + 16, x + w - 16, G - 127, G - 93, d + 36, d + 40, EKRAN, .5); bx_(x + w / 2 - 6, x + w / 2 + 6, G - 100, G - 40, d + 42, d + 50, LUFA, 1)
desk(-220, 390, 92); desk(100, 390, 92)
def tank(x, d, L=250, r=62):                                         # he2, and the hose to her
    y = G - r - 22; cy_((x, y, d), (x + L, y, d), r, BIALY, n=64, bev=16); [cy_((x + q * L, y, d), (x + q * L + 12, y, d), r + 2.5, m, n=64) for q, m in ((.16, POMAR), (.78, STAL))]; [bx_(x + q * L - 14, x + q * L + 14, G - 46, G, d - 52, d + 52, STAL, 3) for q in (.2, .8)]; [cy_((x + q * L, y - r - 12, d), (x + q * L, y - r + 6, d), 13, LUFA) for q in (.38, .6)]; bx_(x + L * .40, x + L * .62, y - 16, y + 18, d - r - 4, d - r + 10, CIEM, 2); bx_(x + L * .43, x + L * .59, y - 11, y + 4, d - r - 6, d - r, EKRAN, .5); cy_((x - 6, y, d), (x + 2, y, d), 22, POMAR, n=40)
    pipe([(x + L * .2, G - 40, d + 40), (x + L * .1, G - 6, d + 90), (x + L * .3, G - 5, d + 170), (x + L * .8, G - 5, d + 150), (x + L * .9, G - 5, d + 250), (x + L * .7, G - 70, d + 330)], 5.5, GUMA, where=H_)
tank(985, 300, 270, 66); tank(-640, -60, 230, 58)
from iso_tug import tug                                              # update408: tractors, not blocks
TM = dict(STAL=STAL, CIEM=CIEM, GUMA=GUMA, POMAR=POMAR, LUFA=LUFA, MUR=FIL, ZOL=LINIA, WNET=CIEM, SZYBA=EKRAN, LAMPA=CIEPLA, CZERW=glow('Tyl ciagnika', (1, .08, .04), 1.2, 6))
def cart(x, d, e, load): tug(lambda a, c, h0, h1, d0, d1, m, bev: bx_(a, c, G - h1, G - h0, d0, d1, m, bev), lambda L, d0, d1, m, bev: prism([(a, G - h) for a, h in L], d0, d1, m, bev, where=H_), lambda a, c, r, m, n: cy_((a[0], G - a[1], a[2]), (c[0], G - c[1], c[2]), r, m, n=n, bev=.3), TM, x + 42, d + 23, e, 1.12, load)
cart(860, -200, 1, 1); cart(-330, -330, -1, 2)
def chest(x, d, w=70, h=74):                                         # a tool chest on wheels, its drawers
    prism(cham(x, G - h, x + w, G - 9, 4), d, d + 40, POMAR, 2.4, where=H_); [bx_(x + 5, x + w - 5, G - h + 8 + i * 15, G - h + 20 + i * 15, d - 2.4, d + 1, CIEM, 1) for i in range(4)]; [bx_(x + w * .3, x + w * .7, G - h + 12 + i * 15, G - h + 14.6 + i * 15, d - 5, d - 2, STAL, .6) for i in range(4)]; bx_(x - 2, x + w + 2, G - h - 5, G - h + 1, d - 3, d + 43, STAL, 1.4); [cy_((x + a, G - 6, d + b), (x + a, G - 6, d + b + 5), 6, GUMA) for a in (10, w - 10) for b in (0, 34)]; bx_(x + 8, x + 30, G - h - 16, G - h - 5, d + 8, d + 26, LUFA, 1.4); cy_((x + 40, G - h - 10, d + 6), (x + 60, G - h - 10, d + 30), 4, STAL)
def stairs(x, d, n=6):                                               # steps on wheels, for whoever works on her side
    for i in range(n): bx_(x + i * 20, x + i * 20 + 24, G - 18 - i * 17, G - 13 - i * 17, d, d + 54, STAL, 1); [cy_((x + i * 20 + 12, G - 14 - i * 17, d + e), (x + i * 20 + 12, G - 14 - i * 17 - 44, d + e), 1.6, LINIA, n=8, bev=0) for e in (2, 52) if i % 2 == 0]
    [cy_((x + 12, G - 58, d + e), (x + (n - 1) * 20 + 12, G - 58 - (n - 1) * 17, d + e), 1.8, LINIA, n=8, bev=0) for e in (2, 52)]; bx_(x + n * 20, x + n * 20 + 62, G - 18 - n * 17, G - 12 - n * 17, d, d + 54, PL[2], 1); [cy_((x + n * 20 + a, G - 14 - n * 17, d + e), (x + n * 20 + a, G - 8, d + e), 3, FIL, n=10, bev=0) for a in (4, 58) for e in (4, 50)]; [cy_((x + n * 20 + a, G - 14 - n * 17, d + 52), (x + n * 20 + a, G - 58 - n * 17, d + 52), 1.6, LINIA, n=8, bev=0) for a in (2, 60)]; cy_((x + n * 20, G - 58 - n * 17, d + 52), (x + n * 20 + 62, G - 58 - n * 17, d + 52), 1.8, LINIA, n=8, bev=0); [cy_((x + n * 20 + a, G - 7, d + e), (x + n * 20 + a, G - 7, d + e + 5), 7, GUMA) for a in (6, 56) for e in (2, 46)]
chest(560, 235); chest(-120, -205, 62, 66); stairs(640, 205); stairs(-160, 250, 5)
[cy_((330 + i * 26, G - 26, 262), (330 + i * 26, G, 262), 10, (TURK, N_BUT := FIL, POMAR)[i % 3] if i else POMAR, n=24, bev=2) for i in range(4)]
# the crane over the far side: a rail, a trolley, a hook
bx_(-1000, 1560, -400, -372, 300, 330, POMAR, 3); [bx_(-1000 + i * 60, -970 + i * 60, -394, -378, 296, 300, CIEM, .5) for i in range(43)]; bx_(1190, 1290, -372, -330, 285, 345, STAL, 4); bx_(1205, 1275, -330, -318, 290, 340, LINIA, 1); [cy_((1240 + q, -320, 315), (1240 + q, -120, 315), 1.6, GUMA, n=8, bev=0) for q in (-10, 10)]; bx_(1222, 1258, -124, -96, 300, 330, LINIA, 3); ring((1240, -78, 315), 13, 4, LUFA, axis='Y', where=H_)
# people at work
from iso_crew import Crew; CR = Crew(kit, dict(CIEMNA=CIEMNA, STAL=STAL, PALE=PALE))
for x, d, suit, f, a in ((-160, 330, 'terra', 'B', 'idle'), (150, 340, 'terra', 'B', 'idle'), (960, -160, 'aquarius', 'R', 'idle'), (1290, 240, 'pegasus', 'B', 'idle'), (-300, -270, 'phoenix', 'R', 'idle')): CR.man(kit.SH.P(x, G - 1, d), suit, f, a, .15, where=H_)
def area(x, y, d, e, c, s, tilt=(0, 0, 0)): L = bpy.data.lights.new('Lampa hangaru', 'AREA'); L.energy = e; L.color = c; L.size = s; o = bpy.data.objects.new('Lampa hangaru', L); o.location = kit.SH.P(x, y, d); o.rotation_euler = tilt; coll(H_).objects.link(o)
for x in (-500, 300, 1100): area(x, -520, 40, 190, (1, .90, .76), 2.4)
for x, y, d, c in ((-600, 200, 470, (.1, .8, 1)), (180, 220, 470, (.1, .8, 1)), (1450, 150, 330, (.1, .8, 1)), (1450, 150, -330, (.1, .8, 1)), (1250, 60, 470, (1, .6, .25))): area(x, y, d, 26, c, .8, (math.radians(70), 0, 0))
for o in [o for o in coll('NITY').objects if o not in HERS]: coll('NITY').objects.unlink(o); coll(H_).objects.link(o)      # the floor's rivets are the hangar's
if __name__ == '__main__':
    out, mode, k, n = os.path.abspath(ARGS[1]), ARGS[2] if len(ARGS) > 2 else 'open', float(ARGS[3]) if len(ARGS) > 3 else 1, int(ARGS[4]) if len(ARGS) > 4 else 32
    light(); [setattr(q, 'energy', q.energy * v) for q, v in ((bpy.data.lights['Slonce'], .50), (bpy.data.lights['Wypelnienie'], 1.0), (bpy.data.lights['Kontra'], .7))]
    for c in bpy.context.view_layer.layer_collection.children: c.exclude = (c.name in ('DACH', 'NITY_DACH') and mode != 'shut') or (mode == 'empty' and c.name != H_) or c.name == 'DZIALO' and mode == 'empty'
    eye(*VIEW['B'], 1920 / 103.2, (5.0, 0, 1.5)); picture(1920, 1080, out, k, n, 1.3); bpy.ops.render.render(write_still=True); print('ok', out, len(bpy.data.objects))
    if len(ARGS) > 5 and ARGS[5] == 'mask':                          # where the sky and the Earth are seen: white, the rest black
        def flat(c): m = bpy.data.materials.new('id'); m.use_nodes = True; q = m.node_tree.nodes; q.clear(); e = q.new('ShaderNodeEmission'); e.inputs[0].default_value = (c, c, c, 1); o = q.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(e.outputs[0], o.inputs[0]); return m
        B0, B1 = flat(0), flat(1); S_ = {o.name for o in bpy.data.objects if any(z.material and z.material.name.startswith(('Niebo', 'Ziemia')) for z in o.material_slots)}
        for o in bpy.data.objects:
            for z in o.material_slots: z.link = 'OBJECT'; z.material = B1 if o.name in S_ else B0
        picture(1920, 1080, out.replace('.png', 'mask.png'), k, 1, 0); bpy.context.scene.cycles.use_denoising = False; bpy.context.scene.render.use_freestyle = False; bpy.ops.render.render(write_still=True); print('ok mask')
