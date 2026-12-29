"""HER PEOPLE IN 3D (update397): a man of simple parts posed by his joints, for iso_scout.py and the sheet iso_layers.py makes.
Suit, skin and hair are plain greys on the sheet; the game paints them (js/iso.js), so every man keeps his corporation and his face."""
import bpy, bmesh, math
from mathutils import Vector, Matrix
SUITS = dict(terra=(0.60, 0.17, 0.015), aquarius=(0.035, 0.19, 0.60), phoenix=(0.50, 0.025, 0.018), pegasus=(0.36, 0.55, 0.78), sheet=(0.40, 0.40, 0.40))
TURN = dict(R=0.0, L=math.pi, F=-math.pi / 2 - .35, B=math.pi / 2)          # he looks along +x turned by this; F: out of her open side
class Crew:
    TALL = 1.24                                                       # px of the picture to a unit of his body
    def __init__(s, kit, M, flat=False): s.kit, s.M, s.flat, s.mats = kit, M, flat, {}
    def mat(s, name, col, rough=.62):
        if name not in s.mats: s.mats[name] = s.kit.metal('Z ' + name, col, worn=tuple(min(1, c * 1.7 + .05) for c in col), rough=rough, metallic=0, wear=.12, dirt=.42, grain=.05) if not s.flat else s.flat(name)
        return s.mats[name]
    def man(s, at, corp, face='R', act='idle', t=0.0, skin=(.52, .30, .19), hair=(.05, .035, .025), where='ZALOGA'):
        """`t`: 0..1 through the action. at: where his feet stand (world)."""
        U = s.kit.U * s.TALL; S = s.mat('kombinezon ' + corp, SUITS[corp]); K = s.mat('skora', skin); H = s.mat('wlosy', hair, .8); D = s.mat('ciemne', (.03, .03, .034)); G = s.mat('szare', (.22, .22, .235)); W = s.mat('jasne', (.55, .56, .58))
        top = Matrix.Translation(at) @ Matrix.Rotation(TURN[face], 4, 'Z')
        if act == 'lie': top = Matrix.Translation(Vector(at) + Vector((0, 0, 3.2 * U))) @ Matrix.Rotation(TURN[face], 4, 'Z') @ Matrix.Translation((14 * U, 0, 0)) @ Matrix.Rotation(-math.pi / 2, 4, 'Y')
        def add(bm, mt, M, smooth=True, bev=0):
            me = bpy.data.meshes.new('zaloga'); bm.to_mesh(me); bm.free(); o = s.kit._obj('zaloga', me, mt, where, bev, 3, smooth); o.matrix_world = top @ M; return o
        def limb(a, b, r0, r1, mt):
            a, b = Vector(a) * U, Vector(b) * U; v = b - a; bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=16, radius1=r0 * U, radius2=r1 * U, depth=v.length); add(bm, mt, Matrix.Translation((a + b) / 2) @ v.to_track_quat('Z', 'Y').to_matrix().to_4x4())
            for p, r in ((a, r0), (b, r1)): bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=r * U); add(bm, mt, Matrix.Translation(p))
        def ball(c, r, mt, sc=(1, 1, 1), cut=None):
            bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=26, v_segments=18, radius=1)
            if cut: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=cut[0], plane_no=cut[1], clear_inner=True)
            add(bm, mt, Matrix.Translation(Vector(c) * U) @ Matrix.Diagonal((r * sc[0] * U, r * sc[1] * U, r * sc[2] * U, 1)))
        def brick(c, sz, mt, bev=1.0, tilt=0):
            bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); add(bm, mt, Matrix.Translation(Vector(c) * U) @ Matrix.Rotation(tilt, 4, 'Y') @ Matrix.Diagonal((sz[0] * U, sz[1] * U, sz[2] * U, 1)), True, bev)
        ph = 2 * math.pi * t; walk = act == 'walk'; bob = abs(math.sin(ph)) * 1.0 if walk else (math.sin(ph) * .25 if act in ('idle', 'work') else 0); hip = 13.2 + bob - (.8 if walk else 0); lean = .10 if walk else (.12 if act == 'work' else 0)
        rotY = lambda p, a, o: (o[0] + (p[0] - o[0]) * math.cos(a) + (p[2] - o[2]) * math.sin(a), p[1], o[2] - (p[0] - o[0]) * math.sin(a) + (p[2] - o[2]) * math.cos(a))
        Q = lambda p: rotY(p, lean, (0, 0, hip))
        for q in (-1, 1):                                            # legs: hip, knee, foot
            a = math.sin(ph + (0 if q > 0 else math.pi)) * .62 if walk else (.30 * q if act in ('shoot', 'fight') else .03 * q); k = max(0, math.sin(ph + (0 if q > 0 else math.pi) - 1.1)) * .95 if walk else (.16 if act in ('shoot', 'fight') else 0)
            h = (0, q * 2.7, hip); kn = (math.sin(a) * 6.4, q * 2.8, hip - math.cos(a) * 6.4); f = (kn[0] + math.sin(a - k) * 6.2, q * 2.8, kn[2] - math.cos(a - k) * 6.2)
            limb(h, kn, 2.75, 2.35, S); limb(kn, f, 2.3, 1.9, S); brick((f[0] + 1.1, f[1], max(1.5, f[2] - .2)), (6.2, 4.1, 3.2), D, 1.1)
        limb(Q((0, 0, hip + 1)), Q((0, 0, hip + 9.5)), 3.7, 4.4, S); brick(Q((0, 0, hip + 5.8)), (6.6, 9.6, 8.2), S, 2.4, lean); brick(Q((0, 0, hip + .3)), (7.2, 8.6, 2.0), D, .8, lean); brick(Q((3.5, 0, hip + 6.6)), (1.0, 5.2, 3.4), W, .5, lean); brick(Q((-4.3, 0, hip + 6)), (3.4, 6.6, 8.6), G, 1.4, lean)
        for q in (-1, 1):                                            # arms: shoulder, elbow, hand
            sh = Q((0, q * 5.6, hip + 9.2))
            if walk: a = -math.sin(ph + (0 if q > 0 else math.pi)) * .62; e = .45
            elif act == 'work': a = .95 + .12 * math.sin(ph * (1 if q > 0 else 1) + q); e = .75 + .28 * math.sin(ph + q * 1.6)
            elif act == 'shoot': a, e = (1.42, .12) if q < 0 else (1.15, .55)
            elif act == 'fight': a, e = (1.5 if (t < .5) == (q > 0) else .7), (.1 if (t < .5) == (q > 0) else 1.5)
            else: a, e = .06, .22
            el = (sh[0] + math.sin(a) * 5.2, sh[1] + q * .5, sh[2] - math.cos(a) * 5.2); hd = (el[0] + math.sin(a + e) * 5.0, el[1] - (q * 1.6 if act in ('work', 'shoot', 'fight') else 0), el[2] - math.cos(a + e) * 5.0)
            ball(sh, 2.5, S); limb(sh, el, 2.15, 1.85, S); limb(el, hd, 1.8, 1.55, S); ball(hd, 1.75, D)
        n = Q((.2, 0, hip + 11.6)); hc = Q((.5, 0, hip + 15.6)); limb(n, hc, 1.7, 1.8, K); ball(hc, 4.55, K, (1, .93, 1.06))
        ball(hc, 4.95, H, (1, .95, 1.06), ((0, 0, 0), (-.55, 0, .62))); ball((hc[0] - 1.0, 0, hc[2] - .4), 4.35, H, (.9, .98, 1.0), ((0, 0, -.2), (-1, 0, .1)))
        for q in (-1, 1): ball((hc[0] + 4.05, q * 1.55, hc[2] + .3), .62, D)
