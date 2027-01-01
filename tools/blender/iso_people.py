"""HER PEOPLE, SCULPTED (update398, jj 29.12: „wizualnie musi się zgadzać lista i załoga na statku"): one model for the man on her
deck and for his picture in the list. python3 tools/blender/iso_people.py <out dir> [sheet|face|all] [layers…]

A man is made of layers over one body: hair of seven cuts, beards, glasses, the plate and eye of Terra's cyborgs, a helmet, what he
holds. The body is grey with a mask (red: the suit, green: the skin), hair and beard are grey: the game paints them in his colours
(js/iso.js), so whoever the game rolls has one face in both places. Shapes are sums of round solids (signed distances) turned into
a surface, which is what makes them soft; the look (`iso_layers.py`'s camera, light and ink) is the ship's."""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
import bpy, bmesh, numpy as np
from mathutils import Vector, Matrix
from skimage.measure import marching_cubes
import kit
U = kit.U
AZ, EL = (math.radians(v) for v in kit.AZEL)

# ── solids ──
L = lambda *a: np.sqrt(sum(q * q for q in a))
def ell(c, r): return lambda x, y, z: (lambda k0, k1: k0 * (k0 - 1) / np.maximum(k1, 1e-6))(L((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]), L((x - c[0]) / r[0] ** 2, (y - c[1]) / r[1] ** 2, (z - c[2]) / r[2] ** 2))
def cap(a, b, r0, r1=None):
    a, b = np.array(a, float), np.array(b, float); d = b - a; r1 = r0 if r1 is None else r1
    def f(x, y, z): t = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / max(d @ d, 1e-9), 0, 1); return L(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t) - (r0 + (r1 - r0) * t)
    return f
def rbox(c, h, r=.6): return lambda x, y, z: (lambda q: L(*(np.maximum(v, 0) for v in q)) + np.minimum(np.maximum.reduce(q), 0) - r)([abs(x - c[0]) - h[0] + r, abs(y - c[1]) - h[1] + r, abs(z - c[2]) - h[2] + r])
def tor(c, R, r, sq=1.0): return lambda x, y, z: L(L(x - c[0], (y - c[1]) / sq) - R, z - c[2]) - r
def smin(a, b, k):
    def f(x, y, z): p, q = a(x, y, z), b(x, y, z); h = np.clip(.5 + .5 * (q - p) / k, 0, 1); return q + (p - q) * h - k * h * (1 - h)
    return f
def join(k, *s):
    o = s[0]
    for q in s[1:]: o = smin(o, q, k)
    return o
def less(a, b, k=.4): n = smin(lambda x, y, z: -a(x, y, z), b, k); return lambda x, y, z: -n(x, y, z)
def both(a, b): return lambda x, y, z: np.maximum(a(x, y, z), b(x, y, z))
def half(n, d): n = np.array(n, float) / np.linalg.norm(n); return lambda x, y, z: x * n[0] + y * n[1] + z * n[2] - d          # what lies under the plane n·p = d
RES = [1.0]                                                          # how coarse: the men on the sheet are small and many
def surface(f, lo, hi, h=.22):
    h *= RES[0]; g = [np.arange(a - h, b + 2 * h, h, dtype=np.float32) for a, b in zip(lo, hi)]; X, Y, Z = np.meshgrid(*g, indexing='ij'); v, t, _, _ = marching_cubes(f(X, Y, Z).astype(np.float32), 0, spacing=(h, h, h)); v = v + np.array([q[0] for q in g])
    me = bpy.data.meshes.new('czlowiek'); me.from_pydata((v * U).tolist(), [], t[:, ::-1].tolist()); me.update()
    for p in me.polygons: p.use_smooth = True
    return me

# ── the head, about its middle; x is where he looks ──
SKULL = join(2.2, ell((-.5, 0, .9), (6.3, 5.8, 6.2)), ell((.7, 0, -2.9), (4.9, 4.5, 3.9)))
def head():
    f = join(1.4, SKULL, ell((3.1, 2.5, -1.9), (2.2, 2.0, 2.1)), ell((3.1, -2.5, -1.9), (2.2, 2.0, 2.1))); f = join(.8, f, cap((5.5, 0, .5), (6.5, 0, -1.1), .7, 1.15)); f = join(.5, f, ell((-.4, 5.9, -.7), (1.5, 1.0, 2.0)), ell((-.4, -5.9, -.7), (1.5, 1.0, 2.0)), cap((-.8, 0, -4), (-1.2, 0, -8.6), 2.8, 3.0))
    for q in (-1, 1): f = less(f, ell((6.1, q * 2.35, .9), (1.25, 1.75, 1.45)), .7)
    return surface(f, (-8, -8, -9.4), (9, 8, 8))
def off(f, r): return lambda x, y, z: f(x, y, z) - r
def strands(f, n=9, a=.28, tilt=0.0): return lambda x, y, z: f(x, y, z) + a * np.sin(n * np.arctan2(y, x + .3) + tilt * z)
HAIRLINE = half((-1, 0, .62), 1.15)                                  # hair is behind and over this plane
def crown(r, line=1.0, side=0.0): return both(both(off(SKULL, r), lambda x, y, z: -(half((-1, 0, .62), 0)(x, y, z) + line)), lambda x, y, z: -(z + 3.2 + side + .45 * x))
def hair(kind):
    if kind == 'buzz': f = crown(.45, .6, -1.7)
    elif kind == 'short': f = strands(join(.9, crown(1.0, .8, -1.5), ell((3.6, 1.6, 5.9), (2.6, 2.6, 1.5)), ell((3.2, -1.9, 6.0), (2.5, 2.4, 1.5)), ell((-.5, 0, 6.6), (4.2, 3.6, 1.5))), 11, .22)
    elif kind == 'fringe': f = strands(join(.9, crown(1.15, .9, 1.4), ell((4.5, 1.8, 4.7), (1.9, 3.0, 2.1)), ell((4.5, -1.8, 4.6), (1.9, 3.0, 2.0)), ell((.2, 5.4, -1.6), (2.0, 1.1, 3.6)), ell((.2, -5.4, -1.6), (2.0, 1.1, 3.6))), 12, .24)
    elif kind == 'long': f = strands(join(1.2, crown(1.2, .7, 2), ell((3.3, 2.4, 5.6), (2.6, 2.6, 1.7)), ell((-3.4, 0, -3.8), (3.3, 5.4, 6.0)), cap((.3, 5.7, 1.5), (-.6, 5.6, -7.0), 1.7, 1.3), cap((.3, -5.7, 1.5), (-.6, -5.6, -7.0), 1.7, 1.3)), 13, .28)
    elif kind == 'bun': f = join(.35, strands(crown(1.0, .7), 12, .2), ell((-4.4, 0, 6.6), (3.0, 3.0, 2.9)))
    elif kind == 'tail': f = join(.6, strands(crown(1.0, .7), 12, .2), ell((-6.6, 0, 3.6), (1.6, 1.5, 1.6)), cap((-7.4, 0, 3.0), (-9.4, 0, -5.6), 2.1, .9))
    elif kind == 'mohawk':
        f = crown(.32, .5, -1.7); f = join(.5, f, *[ell((6.4 * math.cos(a) * .92, 0, 1.2 + 7.3 * math.sin(a)), (1.7, 1.1, 1.9)) for a in np.linspace(.72, 2.95, 10)])
    return surface(f, (-12, -8.6, -9.6), (8.6, 8.6, 11.4))
FACE = lambda x, y, z: -(x - 1.2 - .06 * z)                          # the front of the head only
def beard(kind):
    jaw = join(1.6, off(ell((.8, 0, -3.1), (4.9, 4.6, 4.0)), .5), ell((2.6, 0, -5.4), (3.0, 2.9, 2.6)))
    lip = join(.4, cap((5.35, 0, -2.0), (4.7, 1.9, -2.7), .72, .5), cap((5.35, 0, -2.0), (4.7, -1.9, -2.7), .72, .5))
    if kind == 'tache': f = join(.4, cap((5.6, 0, -1.9), (4.9, 2.5, -3.0), .95, .45), cap((5.6, 0, -1.9), (4.9, -2.5, -3.0), .95, .45))
    elif kind == 'goatee': f = join(.5, ell((4.7, 0, -5.4), (1.8, 1.9, 2.3)), lip)
    else:
        r = .0 if kind == 'full' else -.35; f = both(off(jaw, r), lambda x, y, z: z + 1.9 - .30 * np.abs(y) * (y * y > 4)); f = less(f, ell((6.2, 0, -3.35), (1.6, 1.75, .8)), .3); f = join(.4, f, lip) if kind == 'full' else f
        f = strands(f, 14, .16) if kind == 'full' else f
    return surface(f, (-6, -7, -10), (8.5, 7, 1.6))

# ── her crew's suit and what it is made of ──
class People:
    def __init__(s): s.me, s.mats = {}, {}
    def mesh(s, key, make):
        if key not in s.me: s.me[key] = make()
        return s.me[key]
    def mat(s, name):
        if name in s.mats: return s.mats[name]
        C = dict(suit=(.40, .40, .40), skin=(.42, .42, .42), hair=(.36, .36, .36), dark=(.035, .035, .04), grey=(.20, .20, .215), pale=(.52, .53, .55), black=(.008, .008, .010), white=(.80, .80, .80), steel=(.30, .31, .33), gold=(.60, .34, .05), red=(.45, .03, .02), wood=(.16, .07, .03), mouth=(.10, .02, .02))
        if name in C: m = kit.metal('L ' + name, C[name], worn=tuple(min(1, c * 1.35 + .03) for c in C[name]), rough=dict(steel=.32, black=.15, white=.35, gold=.3).get(name, .62), metallic=.7 if name in ('steel', 'gold') else 0, wear=.10, dirt=.30 if name not in ('white', 'black', 'skin') else .10, grain=.04)
        elif name == 'lamp': m = kit.glow('L lampa', (.55, .95, 1), 1.0, 2.0)
        elif name == 'eye': m = kit.glow('L oko', (1, .12, .08), 1.1, 2.0)
        elif name == 'glass':
            m = bpy.data.materials.new('L szklo'); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; n.clear(); o = n.new('ShaderNodeOutputMaterial'); mx = n.new('ShaderNodeMixShader'); t = n.new('ShaderNodeBsdfTransparent'); g = n.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = .06; g.inputs['Color'].default_value = (.75, .92, 1, 1); f = n.new('ShaderNodeLayerWeight'); f.inputs[0].default_value = .42; l.new(f.outputs['Facing'], mx.inputs[0]); l.new(t.outputs[0], mx.inputs[1]); l.new(g.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], o.inputs[0])
        elif name.startswith('lens'): m = kit.metal('L ' + name, dict(lens=(.03, .05, .09), lens2=(.30, .13, .02))[name], worn=(.2, .25, .3), rough=.08, metallic=.2, wear=0, dirt=0, grain=0)
        s.mats[name] = m; return m
    def put(s, layer, key, make, mat, M, top):
        me = s.mesh(key, make); o = bpy.data.objects.new(key, me); kit.coll(layer).objects.link(o)
        if not me.materials: me.materials.append(s.mat(mat))
        elif me.materials[0] is not s.mat(mat): o.material_slots[0].link = 'OBJECT'; o.material_slots[0].material = s.mat(mat)
        o.matrix_world = top @ M; return o
    def limb(s, layer, top, a, b, r0, r1, mat):
        a, b = Vector(a), Vector(b); v = b - a; n = round(v.length * 5) / 5; key = f'limb {n:.1f} {r0} {r1}'
        s.put(layer, key, lambda: surface(cap((0, 0, 0), (0, 0, n), r0, r1), (-r0 - .3, -r0 - .3, -r0 - .3), (r0 + .3, r0 + .3, n + r1 + .3), .3), mat, Matrix.Translation(a * U) @ v.to_track_quat('Z', 'Y').to_matrix().to_4x4(), top)
    def head(s, top, M, wear=True):
        """The head and all that may be on it: each in its own layer."""
        P = lambda layer, key, make, mat, m=None: s.put(layer, key, make, mat, M @ (m or Matrix()), top); T = lambda *p: Matrix.Translation(Vector(p) * U)
        P('body', 'head', head, 'skin')
        for q in (-1, 1):
            P('body', 'eye', lambda: surface(ell((0, 0, 0), (1.0, 1.5, 1.55)), (-2, -2, -2), (2, 2, 2), .12), 'white', T(4.85, q * 2.3, .85) @ Matrix.Rotation(q * .32, 4, 'Z'))
            P('iris', 'iris', lambda: surface(ell((0, 0, 0), (.42, 1.08, 1.18)), (-1.6, -1.6, -1.6), (1.6, 1.6, 1.6), .08), 'hair', T(5.62, q * 2.22, .78) @ Matrix.Rotation(q * .22, 4, 'Z'))
            P('body', 'pupil', lambda: surface(ell((0, 0, 0), (.3, .52, .60)), (-1, -1, -1), (1, 1, 1), .07), 'black', T(5.93, q * 2.16, .78) @ Matrix.Rotation(q * .2, 4, 'Z'))
            P('body', 'glint', lambda: surface(ell((0, 0, 0), (.2, .26, .26)), (-.5, -.5, -.5), (.5, .5, .5), .06), 'white', T(6.12, q * 2.1 + .32, 1.25))
            lid = lambda z0, z1: surface(both(ell((0, 0, 0), (1.22, 1.72, 1.78)), lambda x, y, z: np.maximum(z0 - z, z - z1)), (-2, -2.2, -2.2), (2, 2.2, 2.2), .12)
            P('body', 'lid', lambda: lid(.62, 3), 'skin', T(4.85, q * 2.3, .85) @ Matrix.Rotation(q * .32, 4, 'Z')); P('blink', 'lid shut', lambda: lid(-3, 3), 'skin', T(4.9, q * 2.3, .85) @ Matrix.Rotation(q * .32, 4, 'Z'))
            P('lash', 'lash', lambda: surface(join(.15, cap((.95, -1.55, .55), (1.32, 0, .82), .16, .22), cap((1.32, 0, .82), (.85, q * 1.7, .72), .22, .2), cap((.85, q * 1.7, .72), (.3, q * 2.5, 1.25), .2, .1)), (-.4, -3, 0), (2, 3, 2), .09), 'black', T(4.85, q * 2.3, .85) @ Matrix.Rotation(q * .32, 4, 'Z')) if q > 0 else P('lash', 'lash r', lambda: surface(join(.15, cap((.95, 1.55, .55), (1.32, 0, .82), .16, .22), cap((1.32, 0, .82), (.85, -1.7, .72), .22, .2), cap((.85, -1.7, .72), (.3, -2.5, 1.25), .2, .1)), (-.4, -3, 0), (2, 3, 2), .09), 'black', T(4.85, q * 2.3, .85) @ Matrix.Rotation(q * .32, 4, 'Z'))
            P('brows', f'brow{q}', lambda q=q: surface(join(.2, cap((5.45, q * 1.1, 3.05), (5.05, q * 2.6, 3.5), .46, .44), cap((5.05, q * 2.6, 3.5), (4.1, q * 3.9, 3.0), .44, .28)), (3, -5, 2), (6.6, 5, 4.6), .12), 'hair')
        P('mouth_flat', 'mouth_flat', lambda: surface(cap((5.35, -1.35, -3.45), (5.35, 1.35, -3.45), .34), (4, -2.4, -4.5), (6.4, 2.4, -2.4), .1), 'mouth')
        P('mouth_smile', 'mouth_smile', lambda: surface(join(.25, cap((5.45, 0, -3.8), (5.0, 1.9, -2.95), .36, .28), cap((5.45, 0, -3.8), (5.0, -1.9, -2.95), .36, .28)), (4, -2.6, -4.8), (6.4, 2.6, -2.2), .1), 'mouth')
        P('mouth_frown', 'mouth_frown', lambda: surface(join(.25, cap((5.5, 0, -3.2), (5.0, 1.7, -3.85), .36, .28), cap((5.5, 0, -3.2), (5.0, -1.7, -3.85), .36, .28)), (4, -2.6, -4.8), (6.4, 2.6, -2.2), .1), 'mouth')
        if not wear: return
        for h in HAIR: P('hair_' + h, 'hair ' + h, lambda h=h: hair(h), 'hair')
        for b in BEARD: P('beard_' + b, 'beard ' + b, lambda b=b: beard(b), 'hair')
        ringR = lambda r, t: surface(lambda x, y, z: L(L(y, z) - r, x) - t, (-t - .2, -r - t - .2, -r - t - .2), (t + .2, r + t + .2, r + t + .2), .12)
        arms = lambda layer: [P(layer, f'arm{q}', lambda q=q: surface(cap((5.6, q * 4.2, 1.3), (.4, q * 6.1, .6), .24), (0, -6.8, -.2), (6.4, 6.8, 2), .12), 'steel') for q in (-1, 1)]
        for q in (-1, 1):
            m = T(6.35, q * 2.35, .75) @ Matrix.Rotation(q * .20, 4, 'Z')
            P('glasses_round', 'rim round', lambda: ringR(1.95, .26), 'gold', m); P('glasses_square', 'rim square', lambda: surface(less(rbox((0, 0, 0), (.32, 2.1, 1.6), .3), rbox((0, 0, 0), (1, 1.6, 1.1), .25), .1), (-.6, -2.4, -2), (.6, 2.4, 2), .12), 'black', m)
            P('glasses_shades', 'shade', lambda: surface(rbox((0, 0, 0), (.45, 2.35, 1.55), .4), (-.8, -2.7, -2), (.8, 2.7, 2), .12), 'black', m)
        for k in ('round', 'square', 'shades'): arms('glasses_' + k); P('glasses_' + k, 'bridge', lambda: surface(cap((6.6, -.6, 1.2), (6.6, .6, 1.2), .24), (6, -1, .7), (7.2, 1, 1.7), .1), 'steel')
        P('glasses_goggles', 'strap', lambda: surface(both(off(SKULL, .9), lambda x, y, z: np.abs(z - 1.5 + .06 * x) - .8), (-8, -8, -.5), (8, 8, 3.6), .2), 'dark'); P('glasses_goggles', 'goggles', lambda: surface(join(.4, ell((6.1, 2.35, .9), (1.5, 2.3, 2.0)), ell((6.1, -2.35, .9), (1.5, 2.3, 2.0))), (4, -5.4, -1.6), (8, 5.4, 3.4), .16), 'steel')
        for q in (-1, 1): P('glasses_goggles', 'goglens', lambda: surface(ell((0, 0, 0), (.6, 1.6, 1.35)), (-1, -2, -2), (1, 2, 2), .1), 'lens2', T(7.3, q * 2.35, .9) @ Matrix.Rotation(q * .2, 4, 'Z'))
        # Terra's: a plate over the right temple and an eye that burns
        P('cyborg', 'plate', lambda: surface(both(both(off(join(2.2, SKULL), .5), lambda x, y, z: y + .7), rbox((2.6, -4.4, 2.0), (4.2, 3.8, 2.9), 1.0)), (-2.4, -9, -1.6), (8, .2, 5.6), .16), 'steel')
        P('cyborg', 'socket', lambda: surface(cap((4.9, -2.35, .85), (6.5, -2.5, .85), 1.75), (2.6, -4.8, -1.6), (8.6, -.2, 3.2), .14), 'dark'); P('cyborg', 'cybeye', lambda: surface(ell((8.1, -2.62, .85), (.45, 1.0, 1.0)), (7.4, -4, -.6), (8.8, -1.4, 2.2), .1), 'eye')
        # the helmet: a shell, a wide clear front, a lamp
        shell = off(ell((0, 0, .1), (8.0, 7.7, 8.1)), 0); hole = join(1.2, ell((6.4, 0, .0), (5.6, 6.0, 5.4)))
        P('helmet', 'helm shell', lambda: surface(both(less(both(shell, lambda x, y, z: -off(ell((0, 0, .1), (8.0, 7.7, 8.1)), -.9)(x, y, z)), hole, .5), lambda x, y, z: -(z + 7.4)), (-9, -9, -8), (9, 9, 9), .24), 'suit')
        P('helmet', 'helm rim', lambda: surface(both(join(.1, both(off(shell, .35), lambda x, y, z: np.abs(hole(x, y, z)) - .55)), lambda x, y, z: -(x - .5)), (0, -8, -8), (9.5, 8, 8.6), .18), 'pale')
        P('helmet', 'helm lamp', lambda: surface(cap((4.2, 0, 8.0), (5.6, 0, 7.4), 1.15), (2, -2, 5.6), (7.4, 2, 9.8), .16), 'steel'); P('helmet', 'helm light', lambda: surface(ell((6.6, 0, 7.0), (.5, .9, .9)), (5.8, -1.4, 5.6), (7.6, 1.4, 8.4), .12), 'lamp')
        P('helmet', 'helm ring', lambda: surface(tor((-.6, 0, -7.6), 5.0, 1.0), (-7.4, -6.8, -9), (6.2, 6.8, -6.2), .2), 'steel'); P('visor', 'visor', lambda: surface(both(off(shell, -.2), lambda x, y, z: hole(x, y, z) - .2), (0, -8, -7), (9, 8, 7), .3), 'glass')

    def man(s, at, face, act, t=0.0, wear=True):
        """`act` with `t` 0..1 through it; `at`: where his feet stand (world); he looks R, L, F (out of her open side) or B."""
        TALL = 1.33; A = dict(R=0, L=math.pi, F=-math.pi / 2 - .42, B=math.pi / 2 + .12)[face]
        top = Matrix.Translation(at) @ Matrix.Rotation(A, 4, 'Z') @ Matrix.Scale(TALL, 4); ph = 2 * math.pi * t; sn = math.sin
        lean, bob, hip, nod, roll = 0, 0, 13.4, 0, 0; low = act in ('kneel', 'weld', 'snipe', 'snap'); gun = act in ('aim', 'fire', 'snipe', 'snap')      # snipe, snap: on one knee behind his gun, and the shot (update400)
        if act == 'slung':                                            # a body over the shoulder of the man who walks `face` (act 'haul'): it hangs the other way round, on his near side
            q = 1 if face == 'R' else -1; top = Matrix.Translation(Vector(at) + Vector((q * 2.6, -5.6, 0)) * U * TALL) @ Matrix.Rotation(A + math.pi, 4, 'Z') @ Matrix.Scale(TALL, 4)
        if act == 'walk': lean, bob = .09, abs(sn(ph)) * .9 - .5
        elif act == 'idle': bob = sn(ph) * .22
        elif act == 'work': lean, bob = .10, sn(ph) * .15
        elif act == 'eat': lean, bob = .10, -.15 * (1 - math.cos(ph)) / 2                    # a ration in one hand, a fork in the other (update408, jj 31.12: „nie ma animacji jedzenia”)
        elif act == 'fly': lean, bob = .85, sn(ph) * .5
        elif act == 'wind': lean = -.10
        elif act == 'hit': lean = .22
        elif act == 'block': lean = -.08; bob = -.6
        elif act == 'hurt': lean = -.30; bob = -.8
        elif act in ('aim', 'fire'): lean = .04 if act == 'aim' else -.05
        elif act == 'haul': lean, bob = .20, abs(sn(ph)) * .8 - .9
        elif act == 'slung': hip, lean, bob = 27.4, 2.32, .35 * sn(ph)
        elif low: hip, lean = 8.6, (.12 if act == 'snipe' else .02 if act == 'snap' else .26)
        if act == 'lie': top = Matrix.Translation(Vector(at) + Vector((0, 0, 4.4 * U * TALL))) @ Matrix.Rotation(A, 4, 'Z') @ Matrix.Scale(TALL, 4) @ Matrix.Translation(Vector((17, 0, 0)) * U) @ Matrix.Rotation(-math.pi / 2, 4, 'Y')
        hip += bob; rot = lambda p, a, o: Vector((o[0] + (p[0] - o[0]) * math.cos(a) + (p[2] - o[2]) * math.sin(a), p[1], o[2] - (p[0] - o[0]) * math.sin(a) + (p[2] - o[2]) * math.cos(a)))
        O = (0, 0, hip); Q = lambda *p: rot((p[0], p[1], p[2] + hip), lean, O); B = Matrix.Translation(Vector(O) * U) @ Matrix.Rotation(lean, 4, 'Y')
        P = lambda layer, key, make, mat, M: s.put(layer, key, make, mat, M, top)
        # legs
        for q in (-1, 1):
            z = ph + (0 if q > 0 else math.pi)
            if act == 'walk': a, k = sn(z) * .60, max(0, sn(z - 1.15)) * 1.05
            elif act == 'haul': a, k = sn(z) * .50 + .08, max(0, sn(z - 1.15)) * .85 + .10
            elif act == 'slung': a, k = -.42 + .10 * sn(ph) + q * .06, .30 + q * .08
            elif act == 'fly': a, k = -.75 + .12 * sn(z), .5 + .2 * sn(z)
            elif low: a, k = (1.45, 1.55) if q > 0 else (-.1, 1.5)
            elif act in ('wind', 'hit', 'block', 'hurt', 'aim', 'fire'): a, k = (.36, .18) if q > 0 else (-.34, .16)
            else: a, k = .03, .05
            h = Vector((0, q * 2.7, hip)); kn = h + Vector((sn(a) * 5.6, q * .25, -math.cos(a) * 5.6)); f = kn + Vector((sn(a - k) * 5.6, 0, -math.cos(a - k) * 5.6)); s.limb('body', top, h, kn, 2.75, 2.35, 'suit'); s.limb('body', top, kn, f, 2.25, 2.0, 'suit')
            P('body', 'knee', lambda: surface(rbox((1.9, 0, 0), (.9, 1.7, 1.7), .8), (.6, -2.2, -2.2), (3.2, 2.2, 2.2), .2), 'grey', Matrix.Translation(kn * U) @ Matrix.Rotation(-(a - k / 2), 4, 'Y'))
            ft = 0 if act != 'fly' else .9; fz = max(1.95, f.z) if act != 'fly' else f.z; tilt = (a - k) * (-.7 if act in ('walk', 'haul') and fz > 2.4 else -1 if act == 'slung' else 0) + (.8 if act == 'slung' else 0) + (ft if act == 'fly' else 0) + (1.2 if low and q < 0 else 0)
            P('body', 'boot', lambda: surface(join(.9, rbox((.4, 0, .5), (2.1, 1.9, 2.3), 1.0), ell((2.4, 0, -.7), (3.0, 2.15, 1.75)), rbox((-.1, 0, 2.1), (2.35, 2.3, .8), .7)), (-3.4, -3, -2.8), (6, 3, 4), .24), 'dark', Matrix.Translation(Vector((f.x, f.y, fz)) * U) @ Matrix.Rotation(tilt, 4, 'Y'))
        # trunk
        P('body', 'trunk', lambda: surface(join(2.2, rbox((.1, 0, 7.4), (3.6, 5.0, 3.3), 2.4), rbox((0, 0, 1.6), (3.1, 4.1, 2.2), 1.9)), (-5, -6.4, -1.6), (5, 6.4, 12), .26), 'suit', B)
        P('body', 'belt', lambda: surface(join(.3, rbox((0, 0, .9), (3.5, 4.55, .8), .7), rbox((3.5, 0, .9), (.6, 1.1, 1.0), .3), rbox((.4, 4.5, .4), (1.4, .8, 1.3), .4), rbox((.4, -4.5, .4), (1.4, .8, 1.3), .4)), (-4.4, -6, -1.4), (4.8, 6, 2.6), .2), 'dark', B)
        P('body', 'chest', lambda: surface(rbox((3.6, 0, 7.5), (.7, 2.5, 1.7), .5), (2.6, -3, 5.4), (4.8, 3, 9.6), .16), 'pale', B); P('body', 'chest lamp', lambda: surface(rbox((4.35, 1.0, 7.9), (.25, .8, .6), .2), (4, -.2, 7), (4.8, 2.2, 8.8), .1), 'lamp', B); P('body', 'chest dial', lambda: surface(rbox((4.3, -1.1, 7.4), (.2, .7, .9), .2), (4, -2.2, 6.2), (4.7, 0, 8.6), .1), 'black', B)
        P('body', 'collar', lambda: surface(tor((-.1, 0, 10.6), 3.4, .95), (-5, -5, 9), (5, 5, 12), .2), 'steel', B)
        P('body', 'pack', lambda: surface(join(.5, rbox((-4.9, 0, 6.6), (1.5, 3.3, 4.0), 1.0), cap((-6.0, 1.8, 3.4), (-6.0, 1.8, 9.6), 1.5), cap((-6.0, -1.8, 3.4), (-6.0, -1.8, 9.6), 1.5)), (-8, -4, 1.4), (-3, 4, 12), .24), 'grey', B); P('body', 'pack band', lambda: surface(rbox((-6.2, 0, 6.6), (1.55, 3.5, .5), .4), (-8.2, -4, 5.6), (-4.2, 4, 7.6), .2), 'gold', B)
        # arms and what is in the hands
        hands = {}
        for q in (-1, 1):
            z = ph + (0 if q > 0 else math.pi); sh = Q(0, q * 5.7, 9.4); out = q * .5; inn = 0
            if act == 'walk': a, e = -sn(z) * .62, .5
            elif act == 'work': a, e, inn = .85 + .16 * sn(ph + q), .85 + .30 * sn(ph * 2 + q * 1.6), 1.2
            elif act == 'eat': up = (1 - math.cos(ph)) / 2; a, e, inn = (.62, 1.30, 2.1) if q < 0 else (.55 + .62 * up, 1.30 + .92 * up, 2.4 + .9 * up)
            elif act == 'dose': a, e, inn = (.25, .5, .4) if q < 0 else (1.05, 2.20 + .06 * sn(ph), 1.4)      # the injector at his neck
            elif gun: a, e, inn = (1.42, .10, .6) if q < 0 else (1.05, .70, 3.0)
            elif act == 'haul': a, e, inn = (1.15, 1.75, .4) if (q < 0) == (face == 'R') else (.55 - .25 * sn(z), 1.05, 2.4)      # the arm on that side holds the legs
            elif act == 'slung': a, e = lean * .6 + .05 + .12 * sn(ph) + q * .10, .12
            elif act == 'wind': a, e, inn = (-.9, 1.9, 0) if q < 0 else (.9, 1.5, 1.6)
            elif act == 'hit': a, e, inn = (1.62, -.05, 2.2) if q < 0 else (.4, 1.9, .8)
            elif act == 'block': a, e, inn = (1.2, 1.7, 2.6) if q < 0 else (1.0, 1.75, 2.4)
            elif act == 'hurt': a, e = (.5, .7) if q < 0 else (-.4, .9)
            elif act == 'fly': a, e = 1.5 + .1 * sn(z), .3
            elif low: a, e, inn = (.95 + .08 * sn(ph), .75, 1.4) if q < 0 else (1.0, .55, 2.0)
            elif act == 'lie': a, e = .15 * q + .2, .3
            else: a, e = .05, .28
            a -= lean * (.6 if act not in ('fly',) else 0); el = sh + Vector((sn(a) * 4.9, out, -math.cos(a) * 4.9)); hd = el + Vector((sn(a + e) * 4.9, -q * inn, -math.cos(a + e) * 4.9)); hands[q] = (hd, a + e)
            P('body', 'pad', lambda: surface(join(.5, ell((0, 0, .5), (2.7, 2.3, 2.3))), (-3, -3, -2.4), (3, 3, 3.2), .2), 'suit', Matrix.Translation(sh * U)); s.limb('body', top, sh, el, 2.05, 1.85, 'suit'); s.limb('body', top, el, hd, 1.8, 1.6, 'suit')
            P('body', 'cuff', lambda: surface(tor((0, 0, 0), 1.55, .55), (-2.4, -2.4, -.8), (2.4, 2.4, .8), .14), 'pale', Matrix.Translation(el.lerp(hd, .72) * U) @ (hd - el).to_track_quat('Z', 'Y').to_matrix().to_4x4())
            P('body', 'glove', lambda: surface(join(.5, ell((0, 0, .2), (1.75, 1.6, 1.9)), cap((.9, 0, .4), (1.9, 0, 1.2), .7)), (-2.2, -2.2, -2.2), (3, 2.2, 2.6), .16), 'dark', Matrix.Translation(hd * U) @ (hd - el).to_track_quat('Z', 'Y').to_matrix().to_4x4())
        s.arms(top, act, hands, P)
        # head
        nod = dict(walk=0, haul=.10, slung=2.55, snipe=.10, snap=0, fly=-.75, kneel=.20, weld=.24, work=.12, eat=.16 - .10 * (1 - math.cos(ph)) / 2, dose=-.10, hurt=-.28, hit=.05, block=.12).get(act, 0); hc = Q(.4, 0, 17.4)
        s.head(top, Matrix.Translation(hc * U) @ Matrix.Rotation(nod if act != 'fly' else lean - .75, 4, 'Y'), wear)
    def arms(s, top, act, hands, P):
        hd, a = hands[-1]; act = dict(snipe='aim', snap='fire').get(act, act); aim = act in ('aim', 'fire'); M = Matrix.Translation(hd * U)
        if act in ('wind', 'hit', 'block', 'hurt', 'idle', 'walk'):
            d = dict(hit=0.05, wind=1.9, block=1.2, hurt=.6).get(act, 1.2); K = M @ Matrix.Rotation(-d, 4, 'Y')                  # the blade along x, turned up by d
            P('knife', 'blade', lambda: surface(both(rbox((5.4, 0, .1), (3.9, .28, .95), .2), half((.5, 0, .86), 3.4)), (1, -.8, -1.4), (10, .8, 1.8), .1), 'steel', K); P('knife', 'grip', lambda: surface(join(.2, cap((-1.4, 0, 0), (1.3, 0, 0), .62), rbox((1.6, 0, 0), (.3, .5, 1.3), .2)), (-2.4, -1, -1.6), (2.4, 1, 1.6), .1), 'dark', K)
        if aim or act in ('idle', 'walk'):
            K = M @ Matrix.Rotation(0 if act == 'aim' else -.14 if act == 'fire' else 1.35, 4, 'Y')
            P('pistol', 'pistol', lambda: surface(join(.25, rbox((2.7, 0, 1.3), (3.0, .75, .85), .3), rbox((.2, 0, -.4), (.9, .65, 1.6), .3), cap((5.4, 0, 1.4), (6.9, 0, 1.4), .55)), (-1.6, -1.4, -2.6), (8, 1.4, 2.8), .14), 'steel', K); P('pistol', 'pistol cell', lambda: surface(rbox((2.6, 0, 1.35), (1.2, .95, .4), .2), (1, -1.3, .6), (4.4, 1.3, 2.2), .12), 'lamp', K)
            K = M @ Matrix.Rotation(0 if act == 'aim' else -.07 if act == 'fire' else .95, 4, 'Y')
            P('rifle', 'rifle', lambda: surface(join(.3, rbox((2.8, 0, 1.2), (4.8, 1.25, 1.65), .45), rbox((-4.6, 0, .6), (3.2, 1.0, 1.7), .5), cap((7.0, 0, 1.5), (15.2, 0, 1.5), 1.0), cap((13.6, 0, 1.5), (15.6, 0, 1.5), 1.45), rbox((3.6, 0, -1.6), (.9, .8, 2.1), .3)), (-8.6, -2, -4.4), (17.6, 2, 3.8), .2), 'dark', K); P('rifle', 'rifle sight', lambda: surface(cap((.8, 0, 3.7), (4.6, 0, 3.7), .9), (-.6, -1.4, 2.4), (6, 1.4, 5), .16), 'steel', K); P('rifle', 'rifle cell', lambda: surface(rbox((3.0, 0, 1.3), (2.6, 1.5, .7), .25), (0, -1.9, .2), (6, 1.9, 2.4), .14), 'eye', K)
        if act in ('fire', 'aim'):
            K = M @ Matrix.Rotation(.12, 4, 'Y'); P('ext', 'ext', lambda: surface(join(.3, cap((-3.2, .2, -2.6), (2.6, .2, -2.6), 1.9), cap((2.4, .2, -2.4), (4.4, .2, -.6), .6), cap((4.4, .2, -.6), (7.6, .2, -.6), .7, 1.1)), (-5.6, -2.2, -5), (9.2, 2.6, 1), .2), 'red', K)
        if act == 'eat':
            P('food', 'tray', lambda: surface(rbox((1.0, .6, 1.0), (2.6, 2.9, .75), .5), (-2.4, -3.2, -.4), (4.6, 4.4, 2.6), .16), 'steel', M); P('food', 'stew', lambda: surface(ell((1.0, .6, 1.7), (2.0, 2.3, .75)), (-1.6, -2.4, .6), (3.6, 3.6, 3), .16), 'gold', M)
            F_ = Matrix.Translation(hands[1][0] * U); P('food', 'fork', lambda: surface(join(.15, cap((.2, 0, -.8), (1.7, -.9, 2.2), .34), ell((1.9, -1.0, 2.7), (.75, .5, .8))), (-1, -2.4, -2), (3.4, 1.2, 4.2), .12), 'steel', F_)
        if act == 'dose':
            F_ = Matrix.Translation(hands[1][0] * U); P('food', 'injector', lambda: surface(join(.2, cap((.4, -1.6, 1.0), (.4, 1.2, 1.0), .85), cap((.4, 1.2, 1.0), (.4, 2.4, 1.0), .35)), (-1.4, -3.2, -.6), (2.2, 3.2, 2.6), .12), 'red', F_)
        if act == 'weld' or act == 'kneel':
            K = M @ Matrix.Rotation(.75, 4, 'Y'); P('torch', 'torch', lambda: surface(join(.25, cap((-1.6, 0, .4), (2.8, 0, .4), .8), cap((2.8, 0, .4), (5.8, 0, -.8), .5, .36)), (-3, -1.4, -2.4), (7, 1.4, 2), .12), 'gold', K)
HAIR = ('short', 'buzz', 'long', 'bun', 'mohawk', 'tail', 'fringe'); BEARD = ('full', 'stubble', 'tache', 'goatee'); GLASS = ('round', 'square', 'shades', 'goggles')
# every picture of a man: which way, what, how far through
SHEET = [('R', 'walk', i / 8) for i in range(8)] + [('L', 'walk', i / 8) for i in range(8)] + [('B', 'work', i / 4) for i in range(4)] + [('F', 'idle', 0), ('F', 'idle', .5), ('R', 'idle', 0), ('L', 'idle', 0)] \
      + [('R', 'wind', 0), ('R', 'hit', 0), ('R', 'block', 0), ('R', 'hurt', 0), ('L', 'wind', 0), ('L', 'hit', 0), ('L', 'block', 0), ('L', 'hurt', 0)] + [('R', 'aim', 0), ('R', 'fire', 0), ('L', 'aim', 0), ('L', 'fire', 0), ('R', 'lie', 0), ('L', 'lie', 0), ('F', 'lie', 0), ('F', 'block', 0)] \
      + [('R', 'weld', 0), ('R', 'weld', .5), ('L', 'weld', 0), ('L', 'weld', .5), ('R', 'fly', 0), ('R', 'fly', .5), ('L', 'fly', 0), ('L', 'fly', .5)] \
      + [('R', 'haul', i / 8) for i in range(8)] + [('L', 'haul', i / 8) for i in range(8)] + [('R', 'snipe', 0), ('R', 'snap', 0), ('L', 'snipe', 0), ('L', 'snap', 0), ('R', 'slung', 0), ('R', 'slung', .5), ('L', 'slung', 0), ('L', 'slung', .5)] + [('F', 'eat', i / 5) for i in range(5)] + [('F', 'dose', 0), ('F', 'dose', .5), ('F', 'idle', .25)]      # update400: a body carried, a gun on one knee
CELL, COLS, FOOT = 80, 8, 70
LAYERS = ['body', 'depth', 'mask', 'brows', 'lash', *['hair_' + h for h in HAIR], *['beard_' + b for b in BEARD], *['glasses_' + g for g in GLASS], 'cyborg', 'helmet', 'helmet_mask', 'visor', 'knife', 'pistol', 'rifle', 'ext', 'torch', 'food']
FACES = ['body', 'depth', 'mask', 'iris', 'brows', 'lash', 'blink', 'mouth_flat', 'mouth_smile', 'mouth_frown', *['hair_' + h for h in HAIR], *['beard_' + b for b in BEARD], *['glasses_' + g for g in GLASS], 'cyborg', 'helmet', 'helmet_mask', 'visor']

def eye(az, el, scale, target):
    d = Vector((-math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    for o in [o for o in bpy.data.objects if o.type == 'CAMERA']: bpy.data.objects.remove(o)
    c = bpy.data.cameras.new('Kamera'); c.type = 'ORTHO'; c.ortho_scale = scale; c.clip_end = 200; o = bpy.data.objects.new('Kamera', c); bpy.context.scene.collection.objects.link(o); o.location = Vector(target) + d * 40; o.rotation_euler = (Vector(target) - o.location).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.camera = o
def flatmat(name, col):
    m = bpy.data.materials.new('maska ' + name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; n.clear(); e = n.new('ShaderNodeEmission'); e.inputs[0].default_value = (*col, 1); o = n.new('ShaderNodeOutputMaterial'); l.new(e.outputs[0], o.inputs[0]); return m
def depthmat():
    """How far from the eye, 0..1 over a metre about the middle: iso_to_game.py inks the steps in it."""
    c = bpy.context.scene.camera; d = (Vector(TARGET[0]) - c.location).normalized(); m = bpy.data.materials.new('glebia'); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; n.clear(); g = n.new('ShaderNodeNewGeometry'); k = n.new('ShaderNodeVectorMath'); k.operation = 'DOT_PRODUCT'; k.inputs[1].default_value = d; l.new(g.outputs['Position'], k.inputs[0])
    a = n.new('ShaderNodeMath'); a.operation = 'ADD'; a.inputs[1].default_value = .5 - Vector(TARGET[0]).dot(d); l.new(k.outputs['Value'], a.inputs[0]); e = n.new('ShaderNodeEmission'); l.new(a.outputs[0], e.inputs[0]); o = n.new('ShaderNodeOutputMaterial'); l.new(e.outputs[0], o.inputs[0]); return m
TARGET = [(0, 0, 0)]
# what hides a layer besides the body: a helmet hides nothing under its glass, glasses lie over a beard
OVER = {'glasses': (), 'helmet': (), 'visor': ('helmet',)}
def shoot(out, name, w, h, samples, ink, k=2):
    base = {'mask': 'body', 'depth': 'body', 'helmet_mask': 'helmet'}.get(name, name); lc = bpy.context.view_layer.layer_collection.children; hold = [] if name in ('body', 'mask', 'depth') else ['body', *OVER.get(base.split('_')[0], ())]
    for c in lc: c.exclude = c.name not in (base, *hold)
    for c in lc: c.holdout = c.name in hold
    sc = bpy.context.scene; ink = 0; kit.picture(w, h, os.path.join(out, name + '.png'), k, samples if name == 'body' else max(12, samples // 2), ink)      # the ink is drawn by iso_to_game.py, from the depth: Freestyle counts for an hour on so many round things
    sc.render.use_freestyle = bool(ink)
    if sc.render.use_freestyle:
        for ls in sc.view_layers[0].freestyle_settings.linesets: ls.select_by_collection = True; ls.collection = bpy.data.collections[base]; ls.collection_negation = 'INCLUSIVE'
    sw = []
    if 'mask' in name or name == 'depth':
        far_ = depthmat() if name == 'depth' else None; col = {'L suit': (1, 0, 0), 'L skin': (0, 1, 0)}
        for m in list(bpy.data.materials):
            if not m.name.startswith('L '): continue
            f = far_ or flatmat(m.name, col.get(m.name, (0, 0, 0)))
            for me in bpy.data.meshes:
                for i, q in enumerate(me.materials):
                    if q is m: sw.append((me, i, m)); me.materials[i] = f
            for o in bpy.data.objects:
                for q in o.material_slots:
                    if q.link == 'OBJECT' and q.material is m: sw.append((q, None, m)); q.material = f
    bpy.ops.render.render(write_still=True); print('ok', name, flush=True)
    for a, i, m in sw:
        if i is None: a.material = m
        else: a.materials[i] = m
def main(out, what, only):
    os.makedirs(out, exist_ok=True); kit.reset(); kit.COL.clear(); kit.light(); RIGHT = Vector((math.cos(AZ), -math.sin(AZ), 0)); UP = Vector((math.sin(AZ) * math.sin(EL), math.cos(AZ) * math.sin(EL), math.cos(EL))); PX = 103.2
    for c in {*(q.replace('_mask', '') for q in LAYERS if q != 'mask'), *(q.replace('_mask', '') for q in FACES if q != 'mask')}: kit.coll(c)
    C = People()
    if what == 'sheet':
        # FROM=6 python3 iso_people.py <out> sheet: only the rows from the seventh on; iso_to_game.py puts them under the ones the game has (a new pose costs a third of the time)
        RES[0] = 2.0; first = int(os.environ.get('FROM', 0)); todo_ = SHEET[first * COLS:]; rows = math.ceil(len(todo_) / COLS); open(os.path.join(out, 'from.txt'), 'w').write(str(first))
        for i, (f, a, t) in enumerate(todo_): C.man(RIGHT * (((i % COLS + .5) * CELL - COLS * CELL / 2) / PX) + UP * ((rows * CELL / 2 - (i // COLS) * CELL - FOOT) / PX), f, a, t)
        eye(AZ, EL, max(COLS, rows) * CELL / PX, (0, 0, 0)); size = (COLS * CELL, rows * CELL, 1.15); todo = LAYERS; smp = 28
    else:                                                            # the picture in the list: his head and shoulders, half turned
        C.man(Vector((0, 0, 0)), 'F', 'idle', 0); tz = (13.4 + 17.0) * U * 1.33; a = math.radians(24); TARGET[0] = (-.02, 0, tz); eye(a, math.radians(7), 25.5 * U * 1.33, TARGET[0]); size = (200, 200, 1.5); todo = FACES; smp = 48
    for name in (only or todo): shoot(out, name, size[0], size[1], smp, size[2])
if __name__ == '__main__':
    out, what = sys.argv[1], sys.argv[2]; main(os.path.join(out, what), what, sys.argv[3].split(',') if len(sys.argv) > 3 else None)
