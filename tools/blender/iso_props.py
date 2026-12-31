"""WHAT LIES ON THE MOON (update407, jj 30.12 18:17: „ogólnie więcej detali"): the things the ships fly over in the 3D fight and between the fights — basalt, wrecks,
a lander nobody came back for, somebody's dome with the light on — each a picture with its own shadow, seen from the fight's corner. The game strews them
over the ground that runs by (js/iso.js, `ground`).
    python3 tools/blender/iso_props.py <dir> [names,…] [samples 24]        <name>.png, props.json
    python3 tools/blender/iso_props.py pack <dir>                          art/iso_props.webp + `props` in js/isodata.js"""
import sys, os, math, random, json, textwrap
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True; ARGS = sys.argv[:]
PX = 103.2; BOX = 640                                                # pixels to a metre; every prop is shot in a square of so many pixels about its foot, then trimmed
def main():
    src = open(os.path.join(HERE, 'iso_town.py'), encoding='utf-8').read(); a = src.index("    import numpy as np\n    from iso_house import *"); b = src.index("    # ══ 1 HANGAR"); G_ = dict(math=math, random=random, json=json, os=os, sys=sys, W=1920, H=1080, WIDE=28.4, TALL=15.975, CA=math.cos(math.radians(32)), SA=math.sin(math.radians(32)), CE=math.cos(math.radians(24)), SE=math.sin(math.radians(24)), C12=math.cos(math.radians(12)), KEYS=())
    exec(compile(textwrap.dedent(src[a:b]), 'iso_town.py', 'exec'), G_); g = G_; bpy, kit, At, WH, N, m_, coll = (g[k] for k in ('bpy', 'kit', 'At', 'WH', 'N', 'm_', 'coll')); Vector = g['Vector']; MUR, MUR2, CIEM, BLACHA, ZOL, OKNO, BURSZ, CZ, BLEK, STAL, KONT = (g[k] for k in ('MUR', 'MUR2', 'CIEM', 'BLACHA', 'ZOL', 'OKNO', 'BURSZ', 'CZ', 'BLEK', 'STALOWA', 'KONT')); box, tube, prism, ring = (g[k] for k in ('box', 'tube', 'prism', 'ring'))
    SKALA = m_('Skala', (.115, .115, .117), (.21, .21, .21), metallic=0, wear=.5, rough=.95, grain=.40, dirt=.5); PYL = m_('Pyl', (.17, .17, .172), (.22, .22, .22), metallic=0, wear=0, rough=1, grain=.5); PALE = m_('Bialy ladownik', (.52, .52, .50), (.3, .3, .3), metallic=.1); FOLIA = m_('Folia', (.62, .34, .05), (.8, .6, .2), metallic=.9, rough=.35); PANEL = m_('Ogniwa', (.012, .03, .10), (.05, .10, .24), metallic=.6, rough=.25); g['SKALA'] = SKALA
    def spot(name): s = At.__new__(At); s.x, s.d, s.h, s.key = 0, 0, 0, name; WH[0] = 'P_' + name; return s
    def stones(name, n, r0, r1, seed, far_=150):                     # stones about: half in the ground
        rnd = random.Random(seed); import bmesh
        for _ in range(n):
            bm = bmesh.new(); r = rnd.uniform(r0, r1); bmesh.ops.create_icosphere(bm, subdivisions=3 if r > .3 else 2, radius=r); f = [rnd.uniform(0, 6.28) for _ in range(4)]
            for v in bm.verts: c = v.co.normalized(); k = 1 + .20 * math.sin(c.x * 4 + f[0]) + .16 * math.sin(c.y * 5 + f[1]) + .12 * math.sin(c.z * 6 + f[2] + c.x * 3); v.co = Vector((c.x * r * k, c.y * r * k, c.z * r * k * .72))
            me = bpy.data.meshes.new('kamien'); bm.to_mesh(me); bm.free(); o = kit._obj('kamien', me, SKALA, 'P_' + name, 0, 1, smooth=False); an, q = rnd.uniform(0, 6.28), rnd.uniform(0, 1) ** .6 * far_ / 100; o.location = (math.cos(an) * q, math.sin(an) * q, r * rnd.uniform(-.1, .25))
    def bank(name, r, seed, at=(0, 0), h=.30):                       # the dust it has gathered, or thrown up
        import bmesh; bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=4, radius=1); rnd = random.Random(seed); f = [rnd.uniform(0, 6.28) for _ in range(4)]
        for v in bm.verts: c = v.co; k = 1 + .10 * math.sin(c.x * 5 + f[0]) + .08 * math.sin(c.y * 6 + f[1]) + .03 * math.sin(c.x * 19 + f[2]) * math.sin(c.y * 17 + f[3]); v.co = Vector((c.x * r * k, c.y * r * k * .7, c.z * r * h * k))
        me = bpy.data.meshes.new('wydma'); bm.to_mesh(me); bm.free(); o = kit._obj('wydma', me, PYL, 'P_' + name, 0, 1, smooth=True); o.location = (at[0] / 100, at[1] / 100, -r * h * .55)
    P = {}; blink = {}
    def prop(f): P[f.__name__] = f; return f
    @prop
    def bazalt(s):
        L = []; rnd = random.Random(3)
        for i in range(9):
            for j in range(7):
                x, d = (i - 4) * 32 + (j % 2) * 16, (j - 3) * 28; q = math.hypot(x / 150, d / 100)
                if q > 1.05 + rnd.uniform(-.15, .1): continue
                L.append((x + rnd.uniform(-2, 2), d + rnd.uniform(-2, 2), max(6, 150 * (1 - q * .8) * rnd.uniform(.45, 1.15)), -30, rnd.uniform(.9, 1.12)))
        g['columns']('bazalt', L, 19); stones(s.key, 14, .06, .20, 5, 190)
    @prop
    def glazy(s): stones(s.key, 5, .34, .72, 8, 95); stones(s.key, 22, .05, .18, 9, 190)
    @prop
    def wrak(s):                                                     # a fighter that came down here once: nose in the dust, a wing torn off (iso_fighter.py)
        import iso_fighter; from mathutils import Matrix; g['Q'].M['PLOMIEN'] = CIEM; L = iso_fighter.craft('P_' + s.key); bpy.context.view_layer.update(); mid = kit.SH.P(98, 23, 0); T = Matrix.Translation((-.10, .05, .20)) @ Matrix.Rotation(math.radians(-24), 4, 'Z') @ Matrix.Rotation(math.radians(17), 4, 'Y') @ Matrix.Rotation(math.radians(27), 4, 'X') @ Matrix.Translation(-mid)
        for o in L: o.matrix_world = T @ o.matrix_world
        bank(s.key, 1.15, 2, (62, -34), .30); bank(s.key, .8, 6, (-86, 20), .16); s.box(-150, -96, 0, 4, -70, -44, N.JASNA, 1.2); s.box(-140, -112, 3, 6, -66, -50, N.POMAR, .8); s.tube((124, 5, 62), (150, 7, 78), 6, N.LUFA, n=20, bev=1); s.tube((-58, 4, -86), (-30, 6, -98), 3, N.LUFA, n=16, bev=.6); [s.box(-196 + i * 30, -178 + i * 30, -1, 1.4, 44 - i * 6, 56 - i * 6, SKALA, 0) for i in range(4)]; stones(s.key, 12, .04, .13, 4, 190)
    @prop
    def kontenery(s):
        for x, h, d, m, t in ((-90, -14, -30, 0, 0), (40, -8, 20, 1, 0), (-60, 34, -26, 3, 0)):
            y0 = h; s.box(x, x + 120, y0, y0 + 50, d, d + 52, KONT[m], 3); [s.box(x + 8 + i * 12, x + 13 + i * 12, y0 + 4, y0 + 46, d - 2, d + 54, KONT[m], 1) for i in range(9)]; [s.box(x + q, x + q + 5, y0, y0 + 50, d - 2.6, d + 54.6, STAL, .8) for q in (0, 115)]; s.box(x + 46, x + 74, y0 + 16, y0 + 32, d - 4, d, CIEM, 1)
        bank(s.key, 1.1, 5, (-30, -52), .22); stones(s.key, 9, .04, .12, 6, 170)
    @prop
    def maszt(s):
        s.box(-24, 24, -6, 12, -24, 24, MUR2, 3); [s.tube((a * 16, 8, b * 16), (0, 236, 0), 2.6, STAL, n=10, bev=0) for a in (-1, 1) for b in (-1, 1)]; [s.box(-16 + i * 2.4, 16 - i * 2.4, 40 + i * 36, 44 + i * 36, -16 + i * 2.4, 16 - i * 2.4, STAL, .6) for i in range(5)]; s.tube((0, 230, 0), (0, 300, 0), 1.8, STAL, n=10, bev=0); s.ball(0, 303, 0, 5, CZ, 16); [s.tube((0, 224, 0), (q * 120, 0, w * 86), .9, CIEM, n=6, bev=0) for q, w in ((-1, -1), (1, -1), (0, 1))]; s.tube((-8, 176, -14), (-30, 186, -40), 17, BLACHA, n=28, bev=1); s.box(28, 62, 0, 34, -18, 16, CIEM, 3); s.box(32, 58, 12, 24, -20, -16, BLEK, .6); s.lamp(40, 20, -40, 8, (.4, .8, 1)); blink[s.key] = [(0, 303, 0)]
    @prop
    def ogniwa(s):                                                   # two wings of cells on their posts
        for k in (0, 1):
            x = -150 + k * 160; [s.tube((x + q, 0, 0), (x + q, 52, 0), 3, STAL, n=12, bev=0) for q in (30, 104)]; s.beam_(x, x + 136, [(-52, 30), (46, 92), (48, 88), (-50, 26)], STAL, 1); s.beam_(x + 4, x + 132, [(-50, 33.6), (44, 93), (45, 91.6), (-49, 32)], PANEL, .4); [s.beam_(x + 4 + i * 21.4, x + 5.6 + i * 21.4, [(-50.6, 34.6), (43.6, 94), (45, 92), (-49, 32.4)], STAL, 0) for i in range(7)]
        s.box(-6, 26, 0, 40, -70, -44, MUR2, 3); s.box(0, 20, 20, 32, -73, -69, OKNO, .6); s.pipe([(10, 4, -44), (10, 4, -6), (-60, 4, 0)], 2.6, N.GUMA); stones(s.key, 8, .04, .10, 12, 190)
    @prop
    def kopula(s):                                                   # somebody lives here
        import bmesh; bank(s.key, 1.5, 7, (0, 0), .16); s.tube((0, -4, 0), (0, 26, 0), 96, MUR2, n=48, bev=3); bpy.ops.mesh.primitive_uv_sphere_add(radius=.90, segments=48, ring_count=24, location=(0, 0, .22)); o = bpy.context.object; [q.objects.unlink(o) for q in list(o.users_collection)]; coll(WH[0]).objects.link(o); o.scale = (1, 1, .78); o.data.materials.append(MUR); [setattr(p, 'use_smooth', True) for p in o.data.polygons]
        for i in range(8): a = i * math.pi / 4 + .2; s.tube((math.cos(a) * 80, 34, math.sin(a) * 80), (math.cos(a) * 92, 36, math.sin(a) * 92), 13, CIEM, n=24, bev=1); s.tube((math.cos(a) * 88, 35, math.sin(a) * 88), (math.cos(a) * 95, 36, math.sin(a) * 95), 10, OKNO, n=24, bev=.6)
        s.box(-22, 22, 0, 56, -132, -78, MUR2, 4); s.box(-14, 14, 4, 46, -137, -130, OKNO, 1); s.box(-28, 28, 54, 62, -140, -84, N.POMAR, 3); s.tube((0, 86, 0), (0, 104, 0), 14, BLACHA, n=24, bev=2); s.tube((0, 100, 0), (0, 168, 0), 1.6, STAL, n=8, bev=0); s.ball(0, 170, 0, 4, CZ, 14); s.tube((96, 14, 20), (170, 14, 60), 13, N.PALE, n=28, bev=5); s.lamp(0, 30, -170, 24, (1, .6, .25)); s.lamp(-60, 50, -130, 8, (1, .6, .25)); blink[s.key] = [(0, 170, 0)]; stones(s.key, 8, .04, .11, 15, 210)
    @prop
    def lazik(s):                                                    # a rover left where it stood
        s.box(-70, 70, 26, 44, -30, 30, N.POMAR, 4); s.box(10, 66, 44, 84, -27, 27, MUR2, 6); s.box(63, 69, 52, 76, -22, 22, BLEK, 1); s.box(20, 58, 54, 76, -30, -26, BLEK, 1); s.box(-66, 0, 44, 58, -26, 26, CIEM, 3); [s.box(-60 + i * 22, -42 + i * 22, 58, 74, -18, 14, (BLACHA, KONT[2], BLACHA)[i], 2) for i in range(3)]
        for x in (-50, 0, 50):
            for e in (-1, 1): s.tube((x, 17, e * 32), (x, 17, e * 46), 18, N.GUMA, n=30, bev=3); s.tube((x, 17, e * 45), (x, 17, e * 48), 8, STAL, n=18, bev=1)
        s.tube((38, 84, 10), (38, 128, 10), 1.4, STAL, n=8, bev=0); s.tube((-30, 78, 0), (-46, 92, -14), 14, PALE, n=28, bev=1); [s.box(-190 + i * 26, -170 + i * 26, -2, 1.5, e - 6, e + 6, SKALA, 0) for i in range(5) for e in (-39, 39)]; stones(s.key, 6, .04, .10, 17, 170)
    @prop
    def ladownik(s):                                                 # the oldest thing on the Moon that anybody made
        for a in (45, 135, 225, 315):
            q = math.radians(a); s.tube((math.cos(q) * 40, 60, math.sin(q) * 40), (math.cos(q) * 118, 2, math.sin(q) * 118), 4, STAL, n=12, bev=0); s.tube((math.cos(q) * 118, -4, math.sin(q) * 118), (math.cos(q) * 118, 4, math.sin(q) * 118), 17, FOLIA, n=24, bev=1); s.tube((math.cos(q) * 56, 34, math.sin(q) * 56), (math.cos(q) * 104, 12, math.sin(q) * 104), 2, STAL, n=8, bev=0)
        s.tube((0, 34, 0), (0, 82, 0), 66, FOLIA, n=8, bev=3); s.tube((0, 10, 0), (0, 36, 0), 34, CIEM, r2=20, n=30, bev=1); s.tube((0, 82, 0), (0, 92, 0), 52, STAL, n=8, bev=2); s.box(-40, 40, 92, 150, -32, 34, PALE, 9); s.box(-24, 24, 104, 140, -44, -30, PALE, 7); s.box(-14, 14, 108, 134, -47, -43, CIEM, 2); [s.box(q - 9, q + 9, 126, 142, -46, -40, N.SZYBA if hasattr(N, 'SZYBA') else CIEM, 2) for q in (-30, 30)]; s.tube((26, 150, 10), (40, 176, -4), 16, PALE, n=26, bev=1); s.tube((-26, 150, 10), (-26, 190, 10), 1.4, STAL, n=8, bev=0); [s.box(-5 + 0 * i, 5, 14 + i * 14, 18 + i * 14, -92 + i * 6, -86 + i * 6, STAL, .6) for i in range(6)]
        s.tube((170, 0, -60), (170, 96, -60), 1.8, STAL, n=8, bev=0); s.box(171, 224, 62, 94, -61, -59.6, PALE, .4); bank(s.key, .5, 9, (150, 40), .2); stones(s.key, 8, .04, .10, 21, 190)
    @prop
    def wiertnia(s):                                                 # a drill, its spoil about it
        [s.tube((a * 62, 0, b * 46), (a * 14, 210, b * 12), 4, N.POMAR, n=12, bev=0) for a in (-1, 1) for b in (-1, 1)]; [s.box(-54 + i * 10, 54 - i * 10, 44 + i * 44, 50 + i * 44, -40 + i * 7, 40 - i * 7, STAL, 1) for i in range(4)]; s.box(-20, 20, 206, 224, -18, 18, N.POMAR, 3); s.tube((0, -10, 0), (0, 204, 0), 9, N.LUFA, n=24, bev=1); [s.tube((0, 10 + i * 26, 0), (0, 20 + i * 26, 0), 15, STAL, n=24, bev=1) for i in range(4)]; bank(s.key, .75, 3, (0, 0), .45); bank(s.key, .6, 4, (110, 30), .5); s.box(-130, -76, 0, 46, -26, 22, MUR2, 4); s.box(-126, -96, 18, 36, -29, -25, OKNO, .8); s.pipe([(-76, 20, 0), (-40, 20, 0), (-16, 12, 0)], 5, N.GUMA); s.lamp(-110, 30, -60, 10); s.ball(0, 230, 0, 4.4, CZ, 14); blink[s.key] = [(0, 230, 0)]; stones(s.key, 10, .05, .13, 23, 180)
    @prop
    def groby(s):
        for i, (x, d) in enumerate(((-70, 20), (-20, -10), (34, 26), (86, -6))):
            s.box(x - 12, x + 12, -4, 5, d - 34, d - 4, CIEM, 1.6)
            if i % 2: s.box(x - 3, x + 3, 0, 44, d - 1, d + 4, MUR2, 1); s.box(x - 12, x + 12, 25, 31, d - 1, d + 4, MUR2, 1)
            else: s.side_([(x - 11, 0), (x - 11, 28), (x - 6, 37), (x + 6, 37), (x + 11, 28), (x + 11, 0)], d - 2, d + 5, (MUR2, BLACHA)[i // 2], 1.6)
        s.box(4, 13, 0, 14, -34, -25, CIEM, .8); s.box(5.4, 11.6, 3, 12, -35, -24, BURSZ, .5); s.lamp(8, 18, -44, 10); stones(s.key, 10, .04, .12, 27, 170)
    out = os.path.abspath(ARGS[1]); names = [n for n in (ARGS[2].split(',') if len(ARGS) > 2 and ARGS[2] else P)]; ns = int(ARGS[3]) if len(ARGS) > 3 else 24; os.makedirs(out, exist_ok=True)
    for n in names: P[n](spot(n))
    kit.light(); L = bpy.data.lights; L['Slonce'].energy *= 1.0; bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0)); gr = bpy.context.object; gr.is_shadow_catcher = True; [q.objects.unlink(gr) for q in list(gr.users_collection)]; coll('CIEN').objects.link(gr); LC = bpy.context.view_layer.layer_collection.children
    eye = g['eye']; eye(*g['VIEW']['B'], BOX / PX, (0, 0, .75)); J = json.load(open(os.path.join(out, 'props.json'))) if os.path.exists(os.path.join(out, 'props.json')) else {}; up = lambda z: BOX / 2 - (z - .75) * math.cos(math.radians(24)) * PX
    for n in names:
        for c in LC: c.exclude = c.name not in ('P_' + n, 'CIEN')
        for o in bpy.data.objects:
            if o.type == 'LIGHT' and o.name.startswith('Lampa miasta'): o.hide_render = True
        for c in LC:                                                 # her own lamps only
            if c.name == 'LAMPY': c.exclude = False
        for o in lamps_of(bpy, n, names, P, g): o.hide_render = False
        kit.picture(BOX, BOX, os.path.join(out, n + '.png'), 2, ns, 1.3); bpy.ops.render.render(write_still=True); J[n] = dict(foot=[BOX / 2, up(0)], blink=[[BOX / 2 + (x * g['CA'] - d * g['SA']) / 100 * PX, up(h / 100 / g['C12']) - ((x * g['SA'] + d * g['CA']) / 100) * g['SE'] * PX] for x, h, d in blink.get(n, [])]); print('ok', n, flush=True); json.dump(J, open(os.path.join(out, 'props.json'), 'w'))
_LAMPS = {}
def lamps_of(bpy, n, names, P, g):
    """Every prop puts its lamps into one collection, in the order they were built: which are whose."""
    if not _LAMPS:
        import re, inspect; all_ = [o for o in bpy.data.objects if o.type == 'LIGHT' and o.name.startswith('Lampa miasta')]; i = 0
        for k in names: c = len(re.findall(r's\.lamp\(', inspect.getsource(P[k]))); _LAMPS[k] = all_[i:i + c]; i += c
    return _LAMPS[n]
def pack(d):
    import numpy as np
    from PIL import Image, ImageFilter
    ROOT = os.path.join(HERE, '..', '..'); J = json.load(open(os.path.join(d, 'props.json'))); C = []
    for n, v in J.items():
        a = np.array(Image.open(os.path.join(d, n + '.png')).convert('RGBA')).astype(np.float32) / 255; a[..., :3] *= a[..., 3:]; ch = [np.array(Image.fromarray(a[..., j]).resize((BOX, BOX), Image.LANCZOS)) for j in range(4)]; al = np.clip(ch[3], 0, 1); rgb = np.clip(np.stack(ch[:3], -1) / np.maximum(al, 1e-3)[..., None], 0, 1); al = np.where(al < .02, 0, al)
        im = Image.fromarray(np.dstack([np.array(Image.fromarray((rgb * 255 + .5).astype(np.uint8)).filter(ImageFilter.UnsharpMask(radius=.9, percent=50, threshold=0))), (al * 255 + .5).astype(np.uint8)]), 'RGBA'); b = im.getchannel('A').point(lambda v_: 255 if v_ > 6 else 0).getbbox(); C.append((n, v, im.crop(b), b))
    x = y = row = 0; P = {}; W_ = 1500
    for n, v, im, b in sorted(C, key=lambda q: -q[2].height):
        if x + im.width > W_: x, y, row = 0, y + row + 2, 0
        P[n] = (im, x, y); v.update(sx=x, sy=y, w=im.width, h=im.height, rx=round(b[0] - v['foot'][0], 1), ry=round(b[1] - v['foot'][1], 1), blink=[[round(p[0] - v['foot'][0], 1), round(p[1] - v['foot'][1], 1)] for p in v['blink']]); v.pop('foot'); x += im.width + 2; row = max(row, im.height)
    S = Image.new('RGBA', (max(q[1] + q[0].width for q in P.values()), max(q[2] + q[0].height for q in P.values()))); [S.paste(im, (x, y)) for im, x, y in P.values()]; p = os.path.join(ROOT, 'art', 'iso_props.webp'); S.save(p, quality=86, method=6); print(S.size, os.path.getsize(p) // 1024, 'KB')
    f = os.path.join(ROOT, 'js', 'isodata.js'); s = open(f, encoding='utf-8').read(); K = '\n  props: '; T_ = json.dumps(J, separators=(',', ':'))
    if K in s: i = s.index(K) + len(K); _, e = json.JSONDecoder().raw_decode(s[i:]); s = s[:i] + T_ + s[i + e:]
    else: i = s.index('\n  sheet: '); s = s[:i] + K + T_ + ',' + s[i:]
    open(f, 'w', encoding='utf-8').write(s); print(list(J))
if __name__ == '__main__': pack(ARGS[2]) if ARGS[1] == 'pack' else main()
