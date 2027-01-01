"""THE MODULES, AND WHAT MOVES IN THEM (update407, jj 30.12 18:17: „do każdego modułu małą animację … broń, moduł laserowy, bardziej jako lasery;
rakiety pasują bardziej do artylerii … więcej detali i lepsza grafika").
    HOUSE=terra python3 tools/blender/iso_mods.py <dir> [kinds,…] [samples 40]     her sheet of modules, raw
    python3 tools/blender/iso_mods.py pack <dir of terra> <…aquarius> <…>          art/iso_mods*.webp and their places in js/isodata.js

A module is a function of (x, y): the left wall of its bay and its deck. It has the row by the wall to itself, x+84 .. x+146 (what is left of that
the wall before it hides; higher than 57 px over the deck the roof does), builds what stands still and returns its PARTS: things that move, how
many pictures they have, how fast they go round and where each of them is at `t`. Every picture of a part is the bay seen again with the part moved,
cut to where it moves, so its light and its shadow go with it (js/iso.js, `machines`).
    loop    round and round: the last picture is followed by the first
    swing   there and back
    state   not time but the game says which: how far a gun is charged, how many lie in the ice"""
import sys, os, math, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
PACK = len(sys.argv) > 1 and sys.argv[1] in ('pack', 'cards') and __name__ == '__main__'
if not PACK:
    import bpy, bmesh
    from mathutils import Vector, Matrix
    import kit
    from kit import metal, glow, coll, box, prism, beam, tube, ring, pipe
    import iso_parts as Q
    from iso_parts import N, R, M, bx, cyl, bolt_r, _ell, B0, B1, ROW1
    U = kit.U
TAU = 2 * math.pi

# ── what they are made of besides the ship's own metals ──
def more():
    """Lamps and glass only the machines have."""
    if 'LASER' in M: return
    M['LASER'] = glow('Laser', (1.0, 0.035, 0.09), 1.35, 26.0); M['LASER0'] = glow('Laser zgaszony', (0.55, 0.02, 0.05), .30, .4); M['ALGI'] = glow('Woda', (0.07, 0.50, 1.0), .95, 7.0, (0.02, 0.20, 0.46)); M['BANKA'] = glow('Banka', (0.78, 0.94, 1.0), 1.1, 3.0)
    M['WODOR'] = glow('Wodor', (1.0, 0.20, 0.10), 1.15, 11.0); M['WODOR2'] = glow('Wodor ekran', (1.0, 0.30, 0.16), 1.1, 5.0)      # (update411, jj 1.01: the air's tank is the sky's blue, her engines burn hydrogen: no green)
    M['PLAZMA'] = glow('Plazma', (1.0, 0.80, 0.42), 1.5, 26.0); M['TURKUS'] = glow('Obrecz', (0.35, 0.90, 1.0), 1.2, 12.0); M['KULA'] = glow('Kula', (0.10, 0.62, 0.95), 1.05, 6.0); M['NIC'] = metal('Zgaszona', (0.03, 0.035, 0.045), worn=(.1, .1, .12), rough=.35, metallic=.2, wear=.2, dirt=.3)
    M['BLADY'] = glow('Blady', (0.40, 0.58, 1.0), 1.15, 14.0); M['TABLICA'] = glow('Tablica', (0.02, 0.09, 0.24), .9, 1.2, (0.03, 0.14, 0.34)); M['GORACY'] = glow('Goracy', (1.0, 0.95, 0.85), 1.4, 20.0)
    m = bpy.data.materials.new('Szklo'); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; n.clear(); o = n.new('ShaderNodeOutputMaterial'); mx = n.new('ShaderNodeMixShader'); t = n.new('ShaderNodeBsdfTransparent'); g = n.new('ShaderNodeBsdfGlossy'); f = n.new('ShaderNodeFresnel'); t.inputs[0].default_value = (.86, .95, .97, 1); g.inputs['Roughness'].default_value = .08; f.inputs[0].default_value = 1.6
    l.new(f.outputs[0], mx.inputs[0]); l.new(t.outputs[0], mx.inputs[1]); l.new(g.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], o.inputs[0]); M['SZKLO'] = m
WIDE = {'hangar': 300}
GLOW = ('WODOR', 'WODOR2', 'BLADY', 'TABLICA', 'LASER', 'LASER0', 'ALGI', 'BANKA', 'PLAZMA', 'TURKUS', 'KULA', 'GORACY')

# ── moving ──
class Part:
    """`objs` move: `pose(t)` puts them; `n` pictures, `fps` of them a second at full power."""
    def __init__(s, objs, pose, n, fps, mode='loop'): s.objs, s.pose, s.n, s.fps, s.mode = list(objs), pose, n, fps, mode
    def at(s, i): s.pose(i / s.n if s.mode == 'loop' else i / max(1, s.n - 1)); bpy.context.view_layer.update()
def flat_(*L):
    out = []
    for q in L: out += flat_(*q) if isinstance(q, (list, tuple)) else [] if q is None else [q]
    return out
def held(objs):
    """Each of them with where it stands now."""
    bpy.context.view_layer.update(); return [(o, o.matrix_world.copy()) for o in objs]
def turner(objs, c, axis):
    """f(angle): round the axis ('X' along her, 'Y' into her, 'Z' up) through the point c (x, y, d)."""
    H = held(objs); p = kit.SH.P(*c)
    def f(a):
        T = Matrix.Translation(p) @ Matrix.Rotation(a, 4, axis) @ Matrix.Translation(-p)
        for o, m in H: o.matrix_world = T @ m
    return f
def mover(objs):
    """f(dx, dy, dd): so many px along her, down, into her."""
    H = held(objs)
    def f(dx=0, dy=0, dd=0):
        v = kit.SH.P(dx, dy, dd) - kit.SH.P(0, 0, 0)
        for o, m in H: o.matrix_world = Matrix.Translation(v) @ m
    return f
def paint(o, m):
    o.material_slots[0].link = 'OBJECT'; o.material_slots[0].material = m
smooth = lambda t: t * t * (3 - 2 * t)

# ── what every bay has: a desk, a screen the game draws on, a strip of light where the module's row begins ──
def ball(x, y, d, r, m, seg=36, sq=1.0):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r * U, segments=seg, ring_count=seg // 2, location=kit.SH.P(x, y, d)); o = bpy.context.object; [q.objects.unlink(o) for q in list(o.users_collection)]; coll(R[0]).objects.link(o); o.data.materials.append(m); o.scale = (1, 1, sq); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; return o
def rim(c, r, t, mt, axis='Z', **k): return ring(c, r, t, mt, axis=axis, where=R[0], **k)
def cone(a, b, r, r2, m, **k): return tube(a, b, r, m, r2=r2, where=R[0], **k)
def hose(pts, r, m): return pipe(pts, r, m, where=R[0])
def strip(x, y, m, w=150):
    """The line nobody crosses, lit in the module's own colour, and a kerb over it."""
    bx(x + 3, x + w - 3, y - 3.6, y - .2, ROW1 + .2, ROW1 + 2.6, N.CIEMNA, .5); bx(x + 5, x + w - 5, y - 3.0, y - 1.3, ROW1 - .9, ROW1 + 1, m, .25)
def desk(x, y, m, keys=None):
    """Its control: a slanted top of lit fields over a lit seam, a rail, and on the wall over it the screen (js/iso.js `monitor` draws there)."""
    a, b = x + 55, x + 82; r = R[0]; keys = keys or N.AMBER
    bx(a + 2, b - 2, y - 15, y - 2, ROW1 + 9, B1 - 7, N.STAL, 1.4); bx(a + 4, b - 4, y - 12.6, y - 4.6, ROW1 + 7.8, ROW1 + 10, N.CIEMNA, .5); bx(a + 6, b - 6, y - 9.4, y - 7.8, ROW1 + 7.0, ROW1 + 9, m, .3)
    beam(a - 1, b + 1, [(ROW1 + 2.4, y - 15), (ROW1 + 14.6, y - 25), (B1 - 6, y - 26), (B1 - 6, y - 13.5), (ROW1 + 5, y - 13.5)], N.JASNA, 1.0, where=r)
    s = lambda u, up: (ROW1 + 2.4 + 12.2 * u - up * .5, y - 15 - 10 * u - up); fld = lambda x0, x1, u0, u1, q: beam(x0, x1, [s(u0, .5), s(u1, .5), s(u1, 1.5), s(u0, 1.5)], q, .2, where=r)
    fld(a + 1.4, a + 16.8, .34, .94, m); fld(a + 18.4, b - 1.4, .62, .94, keys); [fld(a + 18.4 + i * 2.7, a + 20.2 + i * 2.7, .36, .54, N.BIALA if i % 2 else m) for i in range(3)]; [fld(a + 1.8 + i * 3.1, a + 3.9 + i * 3.1, .10, .24, N.PALE) for i in range(8)]
    bx(a - 3, a + 28, y - 45, y - 27, B1 - 7, B1 - 2, N.STAL, 1.6); bx(a - .6, a + 25.6, y - 43, y - 29, B1 - 8, B1 - 5, N.CZERN, .6); bx(a - 2.2, a - 1.0, y - 42, y - 30, B1 - 8.2, B1 - 6, N.POMAR, .3)      # SCREEN in js/iso.js: a .. a + 25, 14 px high, B1 - 8.2
def cables(x, y, m, q=(148, 151)):
    """Thin pipes along the foot of the wall."""
    for i, d in enumerate((B1 - 4.5, B1 - 7.5)): hose([(x + 52, y - 4 - i * 3, d), (x + 88, y - 4 - i * 3, d), (x + 92, y - 6 - i * 3, d), (x + 146, y - 6 - i * 3, d)], 1.1, m if i else N.GUMA)

# ── THE MODULES ── (how high something is seen over the deck: 83 - (d + 48) x .51 px, for the roof hides the rest: 50 at the front of the row, 39 on the wall)
def piloting(x, y):
    """A wide window over a curved desk, a globe of light turning above it, a yoke that is never quite still."""
    desk(x, y, N.CYAN); strip(x, y, N.CYAN); r = R[0]
    bx(x + 84, x + 146, y - 47, y - 25, B1 - 7, B1 - 2, N.STAL, 2.0); bx(x + 87, x + 143, y - 44.6, y - 27, B1 - 8.4, B1 - 5, N.NIEBO, .8)
    for q in (105.6, 124.4): bx(x + q - 1, x + q + 1, y - 45, y - 26, B1 - 9.2, B1 - 5, N.STAL, .5)
    for u, v, k in ((91, 40, .8), (97, 32, .6), (101, 37, .9), (110, 40, .6), (116, 31, .9), (121, 38, .6), (129, 34, .8), (133, 40, .7), (140, 31, .6)): ball(x + u, y - v, B1 - 8.6, k, N.BIALA, 10)
    bx(x + 86, x + 146, y - 15, y - 2, ROW1 + 10, B1 - 5, N.STAL, 1.8); bx(x + 88, x + 144, y - 12, y - 5, ROW1 + 8.8, ROW1 + 11, N.CIEMNA, .6); bx(x + 91, x + 141, y - 9.2, y - 7.6, ROW1 + 8, ROW1 + 10, N.CYAN, .3)
    beam(x + 84, x + 147, [(ROW1 + 4, y - 13.5), (ROW1 + 16, y - 22), (B1 - 5, y - 23), (B1 - 5, y - 12), (ROW1 + 6, y - 12)], N.JASNA, 1.2, where=r)
    s = lambda u, up: (ROW1 + 4 + 12 * u - up * .5, y - 13.5 - 8.5 * u - up); fld = lambda x0, x1, u0, u1, q: beam(x + x0, x + x1, [s(u0, .5), s(u1, .5), s(u1, 1.5), s(u0, 1.5)], q, .2, where=r)
    fld(86, 100, .32, .92, N.CYAN); fld(130, 145, .32, .92, N.CYAN); fld(102, 107, .55, .92, N.AMBER); fld(123, 128, .55, .92, N.GREEN); [fld(87 + i * 4.8, 90 + i * 4.8, .08, .22, N.PALE) for i in range(12)]
    # the globe: hoops of light round a small moon over a plinth
    X, Y, D = x + 137, y - 35, ROW1 + 15; cone((X, y - 22, D), (X, y - 25.6, D), 6.4, 4.2, N.STAL, n=28); cyl((X, y - 25.6, D), (X, y - 26.6, D), 3.4, N.CYAN, n=24, bev=.2)
    ball(X, Y, D, 4.2, N.KULA, 24); hoop = [rim((X, Y, D), 7.6, .55, N.TURKUS, axis='X', n=40, m=8) for _ in range(4)]; [setattr(o, 'rotation_euler', (0, math.pi / 2, i * math.pi / 4)) for i, o in enumerate(hoop)]; rim((X, Y, D), 7.8, .6, N.TURKUS, n=40, m=8); spin = turner(hoop, (X, Y, D), 'Z')
    # the yoke
    J = (x + 115, y - 18, ROW1 + 8); cyl((x + 115, y - 15, ROW1 + 9), (x + 115, y - 19, ROW1 + 8), 3.4, N.CIEMNA, n=20)
    yoke = flat_(cyl((x + 115, y - 18, ROW1 + 7), (x + 115, y - 29, ROW1 + 2), 1.8, N.GUMA, n=14), bx(x + 105, x + 125, y - 31.6, y - 27.6, ROW1 - .6, ROW1 + 3, N.STAL, 1.4), [bx(x + q - 2.1, x + q + 2.1, y - 38, y - 27, ROW1 - .8, ROW1 + 3.2, N.POMAR, 1.3) for q in (105.6, 124.4)], bx(x + 112, x + 118, y - 30.8, y - 28.4, ROW1 - 1.6, ROW1, N.AMBER, .3)); lean = turner(yoke, J, 'Y')
    return [Part(hoop, lambda t: spin(t * math.pi / 4), 10, 9), Part(yoke, lambda t: lean(math.radians(-11 + 22 * smooth(t))), 11, 9, 'swing')]
def oxygen(x, y):
    """A fan as tall as a man behind its grille, and a glass of water, blue as a sky, that makes the air (green till update411; the game shows in it how full her air tank is): bubbles go up in it."""
    desk(x, y, N.CYAN); strip(x, y, N.TURKUS); r = R[0]; X, Y, D = x + 107, y - 24.4, B1 - 10
    bx(x + 86, x + 130, y - 50, y - 3, B1 - 6, B1 - 1, N.CIEMNA, 2)
    cyl((X, Y, B1 - 13), (X, Y, B1 - 2), 21, N.STAL, n=56, bev=2); cyl((X, Y, B1 - 13.4), (X, Y, B1 - 8), 18, N.CZERN, n=56, bev=.4); rim((X, Y, B1 - 13.6), 19.2, 1.7, N.NIEB, axis='Y'); [bx(X - .9 + math.cos(k * TAU / 8) * 21, X + .9 + math.cos(k * TAU / 8) * 21, Y - .9 + math.sin(k * TAU / 8) * 21, Y + .9 + math.sin(k * TAU / 8) * 21, B1 - 14.4, B1 - 10, N.JASNA, .3) for k in range(8)]
    n = 7; rotor = [cyl((X, Y, B1 - 15.6), (X, Y, B1 - 11), 4.2, N.NIEB, n=30, bev=1.2)]
    for k in range(n):                                              # a blade is wide at its end and leans into the wind
        a0 = k * TAU / n; q = [(X + math.cos(a0 + u) * r_, Y + math.sin(a0 + u) * r_) for r_, u in ((3.4, -.42), (9.6, -.20), (16.4, -.24), (17.0, .02), (16.2, .30), (9.6, .26), (3.4, .42))]; rotor.append(prism(q, B1 - 14.0, B1 - 12.4, N.JASNA if k else N.TURKUS, .5, where=r))
    spin = turner(rotor, (X, Y, B1 - 13), 'Y')
    for k in (8.4, 13.6): rim((X, Y, B1 - 16.2), k, .42, N.STAL, axis='Y', m=8)
    for k in range(3): a0 = k * math.pi / 3 + .3; cyl((X + math.cos(a0) * 18.4, Y + math.sin(a0) * 18.4, B1 - 16.0), (X - math.cos(a0) * 18.4, Y - math.sin(a0) * 18.4, B1 - 16.0), .5, N.STAL, n=8, bev=0)
    # the glass
    q, D = x + 138.5, ROW1 + 11; cyl((q, y - 2, D), (q, y - 7, D), 8.6, N.STAL, n=34, bev=1.4); cyl((q, y - 7, D), (q, y - 38, D), 5.8, N.ALGI, n=30, bev=.2); cyl((q, y - 7, D), (q, y - 38, D), 7.2, N.SZKLO, n=34, bev=.2); cyl((q, y - 38, D), (q, y - 43, D), 8.6, N.STAL, n=34, bev=1.4); [rim((q, y - v, D), 7.5, .7, N.JASNA, m=8) for v in (17, 28)]; cyl((q, y - 43, D), (q, y - 46, D), 3, N.POMAR, n=18)
    hose([(q - 5, y - 40, D + 4), (q - 9, y - 42, B1 - 10), (x + 126, y - 42, B1 - 8)], 1.5, N.NIEB)
    B = []; S = 7.75
    for i, (u, k) in enumerate(((-2.4, 1.0), (1.8, 1.35), (-.4, .8), (2.8, .9))):
        for j in range(4): B.append((ball(q + u, y - 8 - ((i * .25) % 1 + j) * S, D - 5.8, k, N.BANKA, 12), (i * .25) % 1 + j, u))
    P0 = lambda u, v: kit.SH.P(q + u, y - 8 - v * S, D - 6)
    def bubble(t):
        for o, v, u in B: w = (v + t) % 4; o.location = P0(u + .8 * math.sin(w * 2.2 + u), w); o.scale = [max(.01, min(1, w * 3, (4 - w) * 4))] * 3
    return [Part(rotor, lambda t: spin(-t * TAU / n), 6, 22), Part([o for o, _, _ in B], bubble, 12, 10)]
def reactor(x, y):
    """A column of fire in a cage: rings of light climb it, the collar turns, two rams keep it fed."""
    desk(x, y, N.AMBER, N.RED); strip(x, y, N.CORE); X, D = x + 111, ROW1 + 13.6; r = R[0]
    cyl((X, y - 2, D), (X, y - 6, D), 17.5, N.STAL, n=52, bev=1.6); cyl((X, y - 6, D), (X, y - 10, D), 14, N.JASNA, n=48, bev=1); cyl((X, y - 10, D), (X, y - 38, D), 7.4, N.CORE, n=40); cyl((X, y - 10, D), (X, y - 38, D), 10.2, N.SZKLO, n=44); cyl((X, y - 38, D), (X, y - 45, D), 15.5, N.STAL, n=48, bev=2); cyl((X, y - 45, D), (X, y - 84, D), 9, N.LUFA, n=36, bev=1)
    for k in range(5): a0 = k * TAU / 5 + .55; q, d = X + math.cos(a0) * 13.4, D + math.sin(a0) * 13.4; cyl((q, y - 8, d), (q, y - 40, d), 1.5, N.POMAR, n=14); [cyl((q, y - v, d), (q, y - v - 2.4, d), 2.4, N.STAL, n=14, bev=.4) for v in (13, 34)]
    rings = [rim((X, y - 10, D), 9.0, 1.1, N.PLAZMA, m=10) for _ in range(4)]; S = 6.9; teeth = []
    for k in range(12): a0 = k * TAU / 12; o = bx(X - 1.5, X + 1.5, y - 9.4, y - 6.6, D - 17.2, D - 13.4, N.MOSIADZ, .5); turner([o], (X, y - 8, D), 'Z')(a0); teeth.append(o)
    crank = turner(teeth, (X, y - 8, D), 'Z'); rams = []
    for i, q in enumerate((X - 25, X + 27)):                         # the rams on either side
        bx(q - 7.2, q + 7.2, y - 17, y - 2, ROW1 + 8, B1 - 4, N.STAL, 1.6); bx(q - 5, q + 5, y - 14.4, y - 9.4, ROW1 + 7, ROW1 + 10, N.AMBER, .5); [bx(q - 5, q + 5, y - 7.4 + j * 2.0, y - 6.2 + j * 2.0, ROW1 + 7.2, ROW1 + 9.4, N.CZERN, .2) for j in range(3)]
        cyl((q, y - 17, ROW1 + 17), (q, y - 20, ROW1 + 17), 6.2, N.CIEMNA, n=28); rams.append(flat_(cyl((q, y - 15, ROW1 + 17), (q, y - 28, ROW1 + 17), 2.7, N.PALE, n=20, bev=.3), cyl((q, y - 28, ROW1 + 17), (q, y - 33, ROW1 + 17), 5.6, N.POMAR, n=26, bev=1))); cyl((q, y - 40.5, ROW1 + 17), (q, y - 84, ROW1 + 17), 6.2, N.STAL, n=28, bev=1); cyl((q, y - 40, ROW1 + 17), (q, y - 41.6, ROW1 + 17), 4.4, N.CORE, n=24, bev=.2)
        hose([(q + (7 if i == 0 else -7), y - 11, ROW1 + 14), (X + (-15 if i == 0 else 15), y - 11, ROW1 + 14)], 2, N.POMAR)
    go = [mover(q) for q in rams]
    def burn(t):
        for i, o in enumerate(rings): w = (i + t) % 4; o.location = kit.SH.P(X, y - 10.4 - w * S, D); k = max(.01, min(1, w * 5 + .2, (4 - w) * 5 + .2)); o.scale = (k, k, k)
        crank(t * TAU / 12)
    return [Part(rings + teeth, burn, 10, 14), Part(flat_(rams), lambda t: (go[0](0, -7 * smooth(t)), go[1](0, -7 * smooth(1 - t))), 9, 12, 'swing')]
def hold(x, y):
    """Cases in a stack, strapped; a fan in the wall over them."""
    strip(x, y, N.AMBER)
    for q, d, w, h, up, m in ((49, 1, 34, 21, 0, N.JASNA), (86, 3, 26, 19, 0, N.POMAR), (115, 1, 29, 23, 0, N.STAL), (53, 4, 26, 18, 21, N.POMAR), (84, 6, 22, 15, 19, N.STAL)):
        a = x + q; y1 = y - 2 - up; y0 = y1 - h; d0 = ROW1 + d; bx(a, a + w, y0, y1, d0, B1 - 4, m, 2.2); bx(a + 3, a + w - 3, y0 + 3, y1 - 3, d0 - .9, d0 + 2, m, .8); [bx(a + w * f - 1.6, a + w * f + 1.6, y0 - .8, y1, d0 - 1.6, B1 - 3.4, N.CIEMNA, .6) for f in (.22, .78)]; bx(a + w * .40, a + w * .60, y0 + 5, y0 + 9, d0 - 2, d0 + 1, N.GREEN if m is not N.POMAR else N.AMBER, .4)
        for u in (2.4, w - 2.4):
            for v in (2.4, h - 2.4): bx(a + u - 1.8, a + u + 1.8, y0 + v - 1.8, y0 + v + 1.8, d0 - .7, d0 + 1, N.STAL if m is not N.STAL else N.JASNA, .5)
    X, Y = x + 130, y - 35.4; r = R[0]; bx(X - 11, X + 11, Y - 10, Y + 9, B1 - 7, B1 - 2, N.STAL, 1.6); cyl((X, Y, B1 - 8.4), (X, Y, B1 - 4), 7.6, N.CZERN, n=40, bev=.4); rim((X, Y, B1 - 8.4), 8, 1.0, N.POMAR, axis='Y', n=40, m=8); f = [cyl((X, Y, B1 - 10), (X, Y, B1 - 7), 2.0, N.STAL, n=18, bev=.5)]
    for k in range(5): a0 = k * TAU / 5; f.append(prism([(X + math.cos(a0 + u) * r_, Y + math.sin(a0 + u) * r_) for r_, u in ((1.6, -.5), (6.8, -.34), (7.1, .05), (6.8, .36), (1.6, .5))], B1 - 9.2, B1 - 8.2, N.JASNA, .3, where=r))
    spin = turner(f, (X, Y, B1 - 9), 'Y'); return [Part(f, lambda t: spin(-t * TAU / 5), 6, 13)]
def engines(x, y):
    """Two turbines through her stern wall: a window in each, the wheel seen running in it, hydrogen burning red behind it (green till update411)."""
    desk(x, y, N.WODOR2); strip(x, y, N.WODOR); D = ROW1 + 13; W = []; n = 12; Q_ = (y - 13.6, y - 35.4); k = 10.8
    for i, q in enumerate(Q_):
        cyl((x + 86, q, D), (x + 104, q, D), k - 2, N.LUFA, n=44, bev=1.6); cyl((x + 130, q, D), (x + 149, q, D), k - 2, N.LUFA, n=44, bev=1.6); cyl((x + 103, q, D), (x + 131, q, D), k - 4.4, N.WODOR, n=40, bev=.4)
        for a in (88, 104, 130, 146): cyl((x + a - 2.4, q, D), (x + a + 2.4, q, D), k, N.STAL, n=44, bev=1)
        for a in (94, 99, 136, 141): cyl((x + a - 1, q, D), (x + a + 1, q, D), k - 1.2, N.POMAR if a in (99, 136) else N.CIEMNA, n=44, bev=.4)
        for v in range(n):                                          # the wheel: slats along her, all round the fire
            o = bx(x + 106.6, x + 127.4, q - 1.05, q + 1.05, D - k + .4, D - k + 3.0, N.JASNA if v % 3 else N.POMAR, .4); turner([o], (x + 117, q, D), 'X')(v * TAU / n); W.append((o, i))
        for a in (110.5, 117, 123.5): cyl((x + a - .7, q, D), (x + a + .7, q, D), k - 3.0, N.STAL, n=40, bev=.2)
    [bx(x + a - 4, x + a + 4, y - 6, y - 2, ROW1 + 5, B1 - 6, N.CIEMNA, 1) for a in (95, 139)]; hose([(x + 84, y - 14, D - 4), (x + 80, y - 17, D - 4), (x + 80, y - 32, D - 4), (x + 84, y - 35, D - 4)], 2.2, N.POMAR); [rim((x + 80, y - v, D - 4), 2.6, .8, N.STAL, n=24, m=8) for v in (20, 25, 30)]
    A = [turner([o for o, j in W if j == i], (x + 117, q, D), 'X') for i, q in enumerate(Q_)]
    return [Part([o for o, _ in W], lambda t: (A[0](t * TAU / n), A[1](t * TAU / n)), 6, 20)]
def weapons(x, y):
    """A LASER (jj: „bardziej jako lasery"): a bank of cells that light one after another as the gun charges, and a red crystal in three coils that
    burns brighter with every one of them, under the glass that sends it up to the turret."""
    desk(x, y, N.LASER, N.AMBER); strip(x, y, N.LASER)
    bx(x + 85, x + 108, y - 49, y - 2, ROW1 + 11, B1 - 3, N.STAL, 2); bx(x + 87, x + 106, y - 46.5, y - 4, ROW1 + 9.6, ROW1 + 13, N.CIEMNA, .8); cells = []
    for i in range(8):
        q, v = x + (91.8 if i % 2 == 0 else 101.2), y - 9.6 - (i // 2) * 10.2; cyl((q, v, ROW1 + 5.6), (q, v, ROW1 + 12), 4.5, N.MOSIADZ, n=26, bev=.8); cells.append(cyl((q, v, ROW1 + 4.6), (q, v, ROW1 + 7), 3.2, N.LASER, n=22, bev=.5))
    X, D = x + 128.5, ROW1 + 14; cyl((X, y - 2, D), (X, y - 6, D), 16.5, N.STAL, n=48, bev=1.4); rim((X, y - 6.6, D), 13.6, 1.4, N.MOSIADZ); cone((X, y - 6, D), (X, y - 11, D), 9, 5, N.JASNA, n=32, bev=.8)
    C = [cone((X, y - 10, D), (X, y - 18, D), 2.4, 6.0, N.LASER, n=6, bev=.3), cyl((X, y - 18, D), (X, y - 30, D), 6.0, N.LASER, n=6, bev=.3), cone((X, y - 30, D), (X, y - 38.5, D), 6.0, 1.4, N.LASER, n=6, bev=.3)]; coil = []
    for v in (15, 24.4, 33.8): rim((X, y - v, D), 11.4, 1.7, N.STAL, m=12); coil.append(rim((X, y - v - 1.9, D), 11.4, .75, N.LASER, m=8)); rim((X, y - v + 1.8, D), 11.4, .55, N.MOSIADZ, m=8)
    for k in range(3): a0 = k * TAU / 3 + .52; q, d = X + math.cos(a0) * 13.8, D + math.sin(a0) * 13.8; cyl((q, y - 5, d), (q, y - 42, d), 1.7, N.POMAR, n=14)
    cyl((X, y - 40.6, D), (X, y - 45, D), 14.5, N.STAL, n=44, bev=1.2); cone((X, y - 45, D), (X, y - 55, D), 12, 6, N.JASNA, n=36, bev=1); cyl((X, y - 39.2, D), (X, y - 41, D), 6.4, N.BIALA, n=28, bev=.3); cyl((X, y - 54, D), (X, y - 84, D), 6, N.LUFA, n=28)
    hose([(x + 106, y - 7, ROW1 + 12), (x + 111, y - 4.6, ROW1 + 11), (x + 115, y - 4.6, ROW1 + 11)], 2, N.CZERW); hose([(x + 106, y - 38, B1 - 12), (x + 111, y - 40, B1 - 11), (x + 116, y - 43, B1 - 11)], 1.6, N.CZERW)
    levels = [M.get(f'KRYSZTAL{i}') or glow(f'Krysztal {i}', (1.0, .03 + .016 * i, .07 + .018 * i), .34 + .135 * i, 1 + 3.6 * i) for i in range(9)]
    for i, m in enumerate(levels): M[f'KRYSZTAL{i}'] = m
    def charge(t):
        k = round(t * 8); [paint(o, N.LASER if i < k else N.LASER0) for i, o in enumerate(cells)]; [paint(o, levels[k]) for o in C]; [paint(o, N.LASER if k > i * 3 + 1 else N.LASER0) for i, o in enumerate(coil)]
    return [Part(flat_(cells, C, coil), charge, 9, 0, 'state')]
def rocket(x, y, d, k=1.0, m=None):
    """A missile standing on (x, y): a body, a red nose, a ring, three fins."""
    m = m or N.BIEL; L = [cyl((x, y, d), (x, y - 24 * k, d), 4.2 * k, m, n=22, bev=.6), cone((x, y - 24 * k, d), (x, y - 36 * k, d), 4.2 * k, .8, N.CZERW, n=22, bev=.3), cyl((x, y - 21.4 * k, d), (x, y - 24.4 * k, d), 4.5 * k, N.MOSIADZ, n=22, bev=.3), cyl((x, y - 8 * k, d), (x, y - 9.6 * k, d), 4.5 * k, N.CZERW, n=22, bev=.2)]
    for i in range(3): a = i * TAU / 3 + math.pi * 1.5; o = prism([(x + 3.6 * k, y - 9 * k), (x + 7.6 * k, y - 2 * k), (x + 7.6 * k, y + .4 * k), (x + 3.6 * k, y)], d - .5, d + .5, N.STAL, .2, where=R[0]); turner([o], (x, y, d), 'Z')(a); L.append(o)
    return L
def artillery(x, y):
    """The rocket rack that was the gun bay's (jj: „rakiety pasują bardziej do artylerii"): a drum of missiles that turns a place at a time, a hoist that
    takes them up one behind another."""
    desk(x, y, N.RED); strip(x, y, N.RED); X, D = x + 105, ROW1 + 14.6; n = 6
    cyl((X, y - 2, D), (X, y - 5, D), 20.5, N.STAL, n=56, bev=1.2); rim((X, y - 5.4, D), 18.6, 1.0, N.ZOLTY, m=8); cyl((X, y - 5, D), (X, y - 84, D), 4, N.LUFA, n=24)
    drum = [cyl((X, y - 5.4, D), (X, y - 7.4, D), 17.4, N.JASNA, n=52, bev=.6), rim((X, y - 20, D), 12.6, 1.3, N.STAL, m=8), cyl((X, y - 36, D), (X, y - 39, D), 7.5, N.STAL, n=40, bev=.6)]
    for k in range(n): a0 = k * TAU / n + .1; drum += rocket(X + math.cos(a0) * 12.6, y - 7.6, D + math.sin(a0) * 12.6, .90)
    turn = turner(drum, (X, y - 8, D), 'Z')
    q, d = x + 138, ROW1 + 12; bx(q - 9, q + 9, y - 84, y - 2, d + 5, B1 - 3, N.STAL, 1.6); bx(q - 6.6, q + 6.6, y - 74, y - 3, d + 4, d + 7, N.CZERN, .6); [bx(q + s * 7.6 - 1.3, q + s * 7.6 + 1.3, y - 84, y - 2, d - 1, d + 6, N.PALE, .5) for s in (-1, 1)]; bx(q - 9.6, q + 9.6, y - 6, y - 2, d - 6, d + 6, N.ZOLTY, .8); [bx(q - 5 + i * 5, q - 2.6 + i * 5, y - 5.6, y - 2.4, d - 6.6, d - 5, N.CZERN, .2) for i in range(3)]
    S = 46; car = [rocket(q, y - 7 + i * S, d, .90) + [bx(q - 7, q + 7, y - 7 + i * S, y - 4.6 + i * S, d - 5, d + 5, N.STAL, .5)] for i in range(2)]; lift_ = [mover(c) for c in car]
    def climb(t):
        for i, f in enumerate(lift_): f(0, -t * S)
        for o in car[1]: o.hide_render = t < .16                     # the next one comes up through the plate
    return [Part(drum, lambda t: turn(-smooth(min(1, t * 1.6)) * TAU / n), 16, 10), Part(flat_(car), climb, 16, 10)]
def shields(x, y):
    """A blue sun hung between two poles, hoops turning round it, light running up the poles."""
    desk(x, y, N.TARCZA, N.BIALA); strip(x, y, N.TARCZA); X, Y, D = x + 114, y - 26.6, ROW1 + 14
    cyl((X, y - 2, D), (X, y - 5.4, D), 17.5, N.STAL, n=52, bev=1.2); rim((X, y - 5.8, D), 14.6, 1.0, N.TARCZA, m=8); cone((X, y - 5, D), (X, y - 11, D), 11, 4.2, N.JASNA, n=40, bev=.8); cone((X, y - 50, D), (X, y - 42.4, D), 13, 4.2, N.JASNA, n=40, bev=1); cyl((X, y - 84, D), (X, y - 49, D), 7, N.STAL, n=32, bev=1)
    ball(X, Y, D, 10.4, N.TARCZA, 44); hoops = []
    for rot, k, t in (((.5, .35, 0), 15.8, 1.4), ((1.25, -.5, 0), 14.2, 1.15), ((1.5, .9, .8), 12.4, .8)): o = rim((X, Y, D), k, t, N.STAL if t > 1 else N.TURKUS, m=10); o.rotation_euler = rot; hoops.append(o)
    for k in (0, math.pi): o = bx(X - 1.6, X + 1.6, Y - 1.6, Y + 1.6, D - 17.8, D - 14.2, N.TURKUS, .5); turner([o], (X, Y, D), 'Z')(k); hoops.append(o)
    turn = turner(hoops, (X, Y, D), 'Z'); lit = []
    for q in (x + 91, x + 138):
        cyl((q, y - 2, D + 3), (q, y - 47, D + 3), 4.2, N.STAL, n=24, bev=1); cyl((q, y - 46, D + 3), (q, y - 51, D + 3), 3, N.TARCZA, n=20, bev=.8); bx(q - 7, q + 7, y - 5, y - 2, D - 5, D + 10, N.CIEMNA, .8)
        for i in range(6): lit.append((cyl((q, y - 8 - i * 6.4, D + 3), (q, y - 11 - i * 6.4, D + 3), 6.2, N.MOSIADZ, n=28, bev=.7), i))
    def run(t): [paint(o, N.TARCZA if (i - math.floor(t * 6)) % 6 in (0, 5) else N.MOSIADZ) for o, i in lit]
    return [Part(hoops, lambda t: turn(t * math.pi), 18, 12), Part([o for o, _ in lit], run, 6, 8)]
def medbay(x, y):
    """A white bed, a hoop that goes along it and reads you, a green cross on the wall."""
    desk(x, y, N.CYAN, N.ZNAK); strip(x, y, N.TURKUS); a, b = x + 86, x + 146
    bx(a + 6, b - 6, y - 8, y - 2, ROW1 + 6, B1 - 7, N.STAL, 1.4); bx(a + 9, b - 9, y - 6, y - 4.4, ROW1 + 5, ROW1 + 7, N.TURKUS, .3); bx(a, b, y - 15, y - 8, ROW1 + 2, B1 - 4, N.BIEL, 2.4); bx(a + 2, b - 2, y - 18.4, y - 14, ROW1 + 4, B1 - 6, N.MATER, 2.0); bx(a + 3, a + 15, y - 21.6, y - 17, ROW1 + 6, B1 - 8, N.BIEL, 2.0); bx(b - 3, b + 1, y - 24, y - 9, ROW1 + 2, B1 - 4, N.BIEL, 1.4); [bx(a + 18 + i * 9, a + 19.2 + i * 9, y - 18.9, y - 15, ROW1 + 3.6, B1 - 6, N.BIEL, .3) for i in range(5)]
    for d in (ROW1 + 1.6, B1 - 3.6): bx(a + 3, b - 3, y - 13, y - 11, d - .8, d + .8, N.STAL, .5)      # the rails the hoop runs on
    X0, D = x + 121, ROW1 + 14; hoop = flat_(rim((X0, y - 21, D), 15.0, 2.5, N.BIEL, axis='X'), rim((X0 - 1.6, y - 21, D), 13.0, .95, N.TURKUS, axis='X', m=8), rim((X0 + 1.6, y - 21, D), 13.0, .95, N.TURKUS, axis='X', m=8), [bx(X0 - 4, X0 + 4, y - 14.6, y - 9.6, d - 2, d + 2, N.STAL, .8) for d in (ROW1 + 1.4, B1 - 3.4)], bx(X0 - 3, X0 + 3, y - 39.4, y - 34.6, D - 3, D + 3, N.STAL, 1), bx(X0 - .5, X0 + .5, y - 18.9, y - 18.4, ROW1 + 4, B1 - 6, N.TURKUS, .1)); go = mover(hoop)
    bx(x + 86, x + 106, y - 42.5, y - 23.5, B1 - 6, B1 - 1, N.BIEL, 1.6); bx(x + 93.8, x + 98.2, y - 40, y - 26, B1 - 7.4, B1 - 5, N.ZNAK, .4); bx(x + 88.8, x + 103.2, y - 35.2, y - 30.8, B1 - 7.4, B1 - 5, N.ZNAK, .4)
    cyl((x + 144, y - 10, ROW1 + 22), (x + 144, y - 47, ROW1 + 22), 1.0, N.PALE, n=12, bev=0); bx(x + 140.4, x + 147.6, y - 43, y - 31, ROW1 + 19.6, ROW1 + 24, N.TURKUS, 1.6); hose([(x + 144, y - 31, ROW1 + 21), (x + 143, y - 25, ROW1 + 18), (x + 137, y - 19, ROW1 + 16)], .6, N.BIEL)
    return [Part(hoop, lambda t: go(-20 + 34 * smooth(t)), 16, 11, 'swing')]
def autorepair(x, y):
    """A yellow arm over a bench goes from the tray to the drone and back; a gear turns on the wall, tools hang by it."""
    desk(x, y, N.GREEN); strip(x, y, N.GREEN); r = R[0]; D = ROW1 + 13
    bx(x + 102, x + 147, y - 14, y - 10, ROW1 + 3, B1 - 5, N.JASNA, 1.2); [bx(q, q + 5, y - 10, y - 2, ROW1 + 5, B1 - 7, N.STAL, 1) for q in (x + 105, x + 139)]; bx(x + 111, x + 138, y - 8, y - 6, ROW1 + 6, B1 - 8, N.STAL, .6); [bx(x + 103.4 + i * 7.2, x + 107 + i * 7.2, y - 13.8, y - 10.6, ROW1 + 2.4, ROW1 + 4, N.ZOLTY, .3) for i in range(6)]
    # what it mends: a drone; and the tray of parts
    X = x + 134; cyl((X, y - 14, D), (X, y - 20, D), 7.4, N.PALE, n=32, bev=2.2); cyl((X, y - 20, D), (X, y - 22.6, D), 3.6, N.GREEN, n=20, bev=1); [cyl((X + s * 10.4, y - 17.4, D - 2), (X + s * 10.4, y - 19.2, D - 2), 4.2, N.STAL, n=24, bev=.6) for s in (-1, 1)]; bx(x + 104, x + 117, y - 17.6, y - 13.6, D - 7, D + 7, N.STAL, 1); [ball(x + 106.8 + i * 3.6, y - 17.6, D - 2 + (i % 2) * 5, 1.8, (N.MOSIADZ, N.CZERW, N.MOSIADZ)[i], 14) for i in range(3)]
    cyl((x + 92, y - 2, D), (x + 92, y - 8, D), 9.4, N.STAL, n=36, bev=1.4); cyl((x + 92, y - 8, D), (x + 92, y - 12, D), 7, N.ROBOT, n=32, bev=1); rim((x + 92, y - 8.4, D), 8, .7, N.ZOLTY, m=8)
    # the arm: shoulder, elbow, wrist; its joints are found from where the claw should be
    S = Vector((x + 92, y - 14)); L1, L2 = 25.0, 27.0
    joint = lambda k: cyl((0, 0, -5.4), (0, 0, 5.4), k, N.STAL, n=28, bev=1); at0 = kit.SH.P(0, 0, 0)
    bones = [cyl((0, 0, 0), (0, -L1, 0), 3.9, N.ROBOT, n=24, bev=1), cyl((0, 0, 0), (0, -L2, 0), 3.0, N.ROBOT, n=24, bev=1), cyl((0, 0, 0), (0, 9, 0), 2.1, N.STAL, n=18, bev=.6)]; stripes = [cyl((0, -9, 0), (0, -13, 0), 4.2, N.CIEMNA, n=24, bev=.3), cyl((0, -10, 0), (0, -13, 0), 3.3, N.CIEMNA, n=24, bev=.3)]
    knots = [joint(5.6), joint(5.0), joint(3.9)]; claw = [prism([(s * 1, 8), (s * 5.6, 10.4), (s * 4.6, 15), (s * 3.2, 15), (s * 3.4, 11.4), (0, 9.6)], -2, 2, N.STAL, .5, where=r) for s in (-1, 1)]; spark = ball(0, 0, 0, 1.7, N.GORACY, 14)
    H = held(bones + stripes + knots + claw + [spark]); base = {id(o): m for o, m in H}
    def put(o, px, py, ang, d=0): o.matrix_world = Matrix.Translation(kit.SH.P(px, py, D + d)) @ Matrix.Rotation(ang, 4, 'Y') @ Matrix.Translation(-at0) @ base[id(o)]
    def reach(t):
        """The claw over the tray at t = 0, down on the drone at t = 1."""
        u = smooth(t); cx = x + 110.5 + 23.5 * u; wx, wy = cx, y - 32.4 - 6.5 * math.sin(math.pi * u) - 3.4 * u; v = Vector((wx, wy)) - S; c = min(L1 + L2 - .5, v.length)
        A = math.acos(max(-1, min(1, (L1 * L1 + c * c - L2 * L2) / (2 * L1 * c)))); a1 = math.atan2(v.x, -v.y) - A; e = S + Vector((math.sin(a1), -math.cos(a1))) * L1; w = Vector((wx, wy)) - e; a2 = math.atan2(w.x, -w.y)
        put(bones[0], S.x, S.y, a1); put(stripes[0], S.x, S.y, a1); put(bones[1], e.x, e.y, a2); put(stripes[1], e.x, e.y, a2); put(knots[0], S.x, S.y, 0); put(knots[1], e.x, e.y, 0); put(knots[2], wx, wy, 0); put(bones[2], wx, wy, 0); [put(o, wx, wy, 0) for o in claw]; put(spark, cx, wy + 15, 0, -4); spark.hide_render = t < .97
    # the wall: tools, and past the arm's reach a gear that turns
    G = (x + 141.5, y - 33.5, B1 - 5); gear = [cyl((G[0], G[1], B1 - 6.4), (G[0], G[1], B1 - 3.6), 4.6, N.MOSIADZ, n=36, bev=.5), cyl((G[0], G[1], B1 - 7.4), (G[0], G[1], B1 - 4), 1.7, N.STAL, n=18, bev=.4)]
    for k in range(8): o = bx(G[0] - 1.1, G[0] + 1.1, G[1] - 6.6, G[1] - 4.0, B1 - 6.2, B1 - 3.8, N.MOSIADZ, .4); turner([o], G, 'Y')(k * TAU / 8); gear.append(o)
    turn = turner(gear, G, 'Y'); bx(x + 134, x + 149, y - 42, y - 25, B1 - 4, B1 - 1, N.CIEMNA, 1); bx(x + 104, x + 130, y - 45, y - 24, B1 - 5, B1 - 1, N.CIEMNA, 1); [(bx(x + 107 + i * 5, x + 109 + i * 5, y - 42, y - 32, B1 - 6.8, B1 - 4, m, .5), bx(x + 106 + i * 5, x + 110 + i * 5, y - 32, y - 28, B1 - 7, B1 - 4, N.STAL, .6)) for i, m in enumerate((N.CZERW, N.PALE, N.ROBOT, N.PALE, N.CZERW))]
    return [Part(bones + stripes + knots + claw + [spark], reach, 18, 11, 'swing'), Part(gear, lambda t: turn(t * TAU / 8), 6, 8)]
def cloaking(x, y):
    """Three violet crystals hang in a crown of coils that turns under them."""
    desk(x, y, N.FIOLET); strip(x, y, N.FIOLET); X, D = x + 115, ROW1 + 14
    cyl((X, y - 2, D), (X, y - 6, D), 22, N.STAL, n=56, bev=1.6); rim((X, y - 6.6, D), 19.4, 1.2, N.FIOLET, m=8); cyl((X, y - 6, D), (X, y - 8, D), 13, N.CIEMNA, n=44, bev=.6); C = []
    for q, d, h, k, lean in ((0, 2, 36, 6.6, 0), (-12.4, -3, 23, 4.7, -3), (12.4, -2, 28, 5.1, 3)): C.append(flat_(cone((X + q, y - 9.6, D + d), (X + q + lean * .7, y - 9.6 - (h - 8) * .62, D + d), k * .45, k, N.FIOLET, n=6, bev=.3), cone((X + q + lean * .7, y - 9.6 - (h - 8) * .62, D + d), (X + q + lean, y - 7 - h, D + d), k, .4, N.FIOLET, n=6, bev=.2)))
    crown = [rim((X, y - 12, D), 18.6, 1.6, N.MOSIADZ, m=10), rim((X, y - 16.6, D), 18.6, .9, N.STAL, m=8)]
    for k in range(6):
        a0 = k * TAU / 6; q, d = X + math.cos(a0) * 18.6, D + math.sin(a0) * 18.6; crown += [cyl((q, y - 8, d), (q, y - 20, d), 1.6, N.STAL, n=14, bev=.4), cyl((q, y - 20, d), (q, y - 22.6, d), 2.5, N.MOSIADZ, n=16, bev=.8), ball(q, y - 24, d, 1.5, N.FIOLET, 14)]
    turn = turner(crown, (X, y - 15, D), 'Z'); up = [(mover(L), i) for i, L in enumerate(C)]
    bx(x + 90, x + 147, y - 84, y - 56, ROW1 + 6, B1 - 2, N.STAL, 1.6)
    def hum(t): turn(t * TAU / 6); [f(0, 1.5 * math.sin(TAU * t + i * 2.1)) for f, i in up]
    return [Part(crown + flat_(C), hum, 16, 8)]
def carbonite(x, y):
    """Two slabs of ice standing in their frames; the men in them are there only when somebody is (state 0, 1, 2)."""
    desk(x, y, N.LOD, N.BIALA); strip(x, y, N.LOD); r = R[0]; men = [[], []]; lamps = []
    for i, a in enumerate((x + 87, x + 118)):
        b = a + 27; D = ROW1 + 12; bx(a, b, y - 60, y - 2, D + 3, B1 - 3, N.STAL, 1.8); bx(a - 1, b + 1, y - 7, y - 2, D - 6, B1 - 3, N.JASNA, 1.4); bx(a - 1, b + 1, y - 63, y - 50, D - 3, B1 - 3, N.JASNA, 1.4); bx(a + 3, b - 3, y - 50, y - 7, D, D + 5, N.LOD, 1.0)
        for s in (a + 1.2, b - 1.2): bx(s - 1.6, s + 1.6, y - 50, y - 7, D - 1.6, D + 4, N.STAL, .8); [bx(s - 2.2, s + 2.2, y - v - 2, y - v + 2, D - 2.6, D, N.MOSIADZ, .5) for v in (15, 27, 39)]
        X = (a + b) / 2; e = lambda cx, cy, rx, ry, rd=2.4: men[i].append(_ell(cx, cy, D - .4, rx, ry, rd, N.CIALO, r))
        e(X, y - 39, 3.5, 4.0); e(X, y - 28, 5.8, 7.6); e(X - 6.9, y - 28.6, 1.8, 7.0); e(X + 6.9, y - 28.6, 1.8, 7.0); e(X - 2.9, y - 15.4, 2.5, 8.0); e(X + 2.9, y - 15.4, 2.5, 8.0)
        lamps.append(bx(X - 6, X + 6, y - 5.6, y - 3.4, D - 7, D - 5, N.LOD, .4)); [ball(X + u, y - 7.4, D - 3 + (k % 2) * 2, w, N.BIEL, 14, .5) for k, (u, w) in enumerate(((-9, 2.2), (-4, 1.7), (2, 2.4), (8, 1.9)))]      # frost at its foot
    def held_(t):
        k = round(t * 2)
        for i in (0, 1): [setattr(o, 'hide_render', i >= k) for o in men[i]]; paint(lamps[i], N.RED if i < k else N.LOD)
    return [Part(flat_(men, lamps), held_, 3, 0, 'state')]
def tractor(x, y):
    """A dish that looks out of her; rings of light leave it one behind another, light runs down the coils beside it."""
    desk(x, y, N.WIAZKA); strip(x, y, N.WIAZKA); r = R[0]; X, Y = x + 115, y - 25; K_ = 19.6
    bx(X - 12, X + 12, y - 6, y - 2, ROW1 + 8, B1 - 4, N.STAL, 1.4); prism([(X - 9, y - 6), (X + 9, y - 6), (X + 5, y - 16), (X - 5, y - 16)], ROW1 + 16, B1 - 6, N.STAL, 1.4, where=r); cyl((X, Y, B1 - 10), (X, Y, B1 - 3), 12, N.STAL, n=44, bev=2)
    tube((X, Y, B1 - 12), (X, Y, ROW1 + 8), 8, N.JASNA, r2=K_, n=56, bev=1, where=r, cap=False); cyl((X, Y, B1 - 14), (X, Y, B1 - 11), 7.6, N.WIAZKA, n=36, bev=.5); rim((X, Y, ROW1 + 7.6), K_, 1.6, N.STAL, axis='Y'); rim((X, Y, ROW1 + 6.4), K_, .7, N.POMAR, axis='Y', m=8)
    for k in range(8): a0 = k * TAU / 8 + .2; cyl((X + math.cos(a0) * 9.6, Y + math.sin(a0) * 9.6, B1 - 12.6), (X + math.cos(a0) * (K_ - 1.3), Y + math.sin(a0) * (K_ - 1.3), ROW1 + 8.6), .7, N.STAL, n=8, bev=0)
    for k in range(3): a0 = k * TAU / 3 + .5; cyl((X + math.cos(a0) * (K_ - 1), Y + math.sin(a0) * (K_ - 1), ROW1 + 6), (X, Y, ROW1 + 1), 1.0, N.POMAR, n=12, bev=0)
    ball(X, Y, ROW1 + 1, 2.8, N.STAL, 20); ball(X, Y, ROW1 - .4, 1.8, N.WIAZKA, 16)
    G = [rim((X, Y, ROW1 + 10), 1, .06, N.WIAZKA, axis='Y', m=8) for _ in range(3)]
    def beam_(t):
        for i, o in enumerate(G): w = (i + t) / 3; k = 6 + 13 * w; o.location = kit.SH.P(X, Y, B1 - 14.4 - (B1 - 14.4 - ROW1 - 8) * w ** 1.5); o.scale = (k, k, 15 * (1.15 - .75 * w))
    lit = []
    for q in (x + 90, x + 141):
        cyl((q, y - 2, B1 - 9), (q, y - 45, B1 - 9), 4.2, N.STAL, n=24, bev=1.2)
        for j in range(5): lit.append((cyl((q, y - 7 - j * 7.6, B1 - 9), (q, y - 10.2 - j * 7.6, B1 - 9), 5.6, N.WIAZKA, n=24, bev=.5), j))
    def run(t): beam_((t * 2) % 1); [paint(o, N.WIAZKA if (j + math.floor(t * 5)) % 5 in (0, 1) else N.MOSIADZ) for o, j in lit]
    return [Part(G + [o for o, _ in lit], run, 20, 14)]
def hangar(x, y):
    """Two bays in one (update407, jj: „mamy jeszcze lotniskowce i myśliwce"): the launch console by the left wall, the lift's pit over the rest of the floor but the
    way along her open side; on the wall what a fighter needs: fuel, a fan, missiles in a rack, her drawing on a lit board, a hoist on its rail."""
    desk(x, y, N.BLADY, N.AMBER); r = R[0]; W = 300; P0, P1, D0_, D1_ = x + Q.PIT[0], x + Q.PIT[1], Q.PIT[2], Q.PIT[3]
    bx(x + 5, P0 - 5, y - 3.0, y - 1.3, ROW1 - .9, ROW1 + 1, N.BLADY, .25); bx(P0 - 3, P1 + 2, y - 2.6, y - .8, D0_ - 6.4, D0_ - 4.6, N.BLADY, .25); [bx(P0 + 20 + i * 40, P0 + 32 + i * 40, y - 1.6, y - .2, B0 + 9, B0 + 12, N.ZOLTY, .2) for i in range(5)]
    for q in (x + 95, x + 108): cyl((q, y - 2, B1 - 7), (q, y - 33, B1 - 7), 5.4, N.PALE, n=30, bev=2); cyl((q, y - 23, B1 - 7), (q, y - 18, B1 - 7), 5.8, N.NIEB, n=30, bev=.4); cyl((q, y - 33, B1 - 7), (q, y - 37, B1 - 7), 2.2, N.POMAR, n=16)
    hose([(x + 95, y - 36, B1 - 7), (x + 101, y - 39, B1 - 6), (x + 108, y - 36, B1 - 7)], 1.3, N.NIEB); hose([(x + 114, y - 10, B1 - 6), (x + 119, y - 5, B1 - 8), (x + 124, y - 5, B1 - 8), (x + 126, y - 12, B1 - 5)], 1.4, N.GUMA)
    X, Y = x + 144, y - 21; bx(X - 17, X + 17, Y - 17, Y + 17, B1 - 5, B1 - 1, N.CIEMNA, 1.6); cyl((X, Y, B1 - 7.4), (X, Y, B1 - 3), 14.4, N.CZERN, n=48, bev=.4); rim((X, Y, B1 - 7.6), 15, 1.5, N.POMAR, axis='Y', n=48, m=8); fan = [cyl((X, Y, B1 - 9.4), (X, Y, B1 - 6), 3.2, N.STAL, n=22, bev=.6)]
    for k in range(6): a0 = k * TAU / 6; fan.append(prism([(X + math.cos(a0 + u) * r_, Y + math.sin(a0 + u) * r_) for r_, u in ((2.8, -.45), (8, -.22), (13, -.26), (13.5, .02), (13, .30), (8, .26), (2.8, .45))], B1 - 8.6, B1 - 7.4, N.JASNA if k else N.PALE, .4, where=r))
    spin = turner(fan, (X, Y, B1 - 8), 'Y'); [cyl((X + math.cos(k * math.pi / 2 + .4) * 15, Y + math.sin(k * math.pi / 2 + .4) * 15, B1 - 10), (X, Y, B1 - 10), .6, N.STAL, n=8, bev=0) for k in range(4)]
    bx(x + 170, x + 214, y - 36, y - 5, B1 - 5, B1 - 1, N.STAL, 1.6)      # missiles on hooks, one over another
    for i in range(3):
        v = y - 11.5 - i * 9.6; cyl((x + 175, v, B1 - 8), (x + 199, v, B1 - 8), 3.0, N.BIEL, n=22, bev=.6); cone((x + 199, v, B1 - 8), (x + 209, v, B1 - 8), 3.0, .6, N.CZERW, n=22, bev=.3); cyl((x + 181, v, B1 - 8), (x + 183, v, B1 - 8), 3.4, N.CZERW, n=22, bev=.2); [bx(x + q, x + q + 3, v - 4, v + 4, B1 - 12, B1 - 5, N.CIEMNA, .5) for q in (178, 193)]; prism([(x + 171, v - 5.4), (x + 177, v - 3), (x + 177, v + 3), (x + 171, v + 5.4)], B1 - 8.4, B1 - 7.6, N.STAL, .2, where=r)
    bx(x + 220, x + 264, y - 37, y - 9, B1 - 5, B1 - 1, N.STAL, 1.8); bx(x + 222.6, x + 261.4, y - 34.6, y - 11.4, B1 - 6.4, B1 - 3, N.TABLICA, .6); prism([(x + 228, y - 26), (x + 234, y - 27), (x + 246, y - 27), (x + 249, y - 30), (x + 253, y - 30), (x + 258, y - 23), (x + 252, y - 19.6), (x + 230, y - 19.6), (x + 226, y - 22)], B1 - 7.2, B1 - 6, N.BLADY, .2, where=r); [bx(x + 227 + i * 8, x + 232 + i * 8, y - 16.6, y - 14.2, B1 - 7.2, B1 - 6, (N.GREEN, N.BLADY, N.GREEN, N.AMBER)[i], .2) for i in range(4)]
    [cyl((x + q, y - 2, B1 - 8), (x + q, y - 40, B1 - 8), 1.0, N.ZOLTY, n=12, bev=0) for q in (274, 285)]; [cyl((x + 274, y - 6 - i * 6, B1 - 8), (x + 285, y - 6 - i * 6, B1 - 8), .8, N.ZOLTY, n=10, bev=0) for i in range(6)]
    bx(x + 86, x + 296, y - 45, y - 41, B1 - 12, B1 - 6, N.CIEMNA, 1); [bx(x + 92 + i * 14, x + 99 + i * 14, y - 42.4, y - 40.6, B1 - 12.6, B1 - 9, N.ZOLTY if i % 2 else N.CZERN, .2) for i in range(14)]      # the hoist's rail
    X0 = x + 200; hook = flat_(bx(X0 - 6, X0 + 6, y - 43, y - 37.6, B1 - 15, B1 - 8, N.POMAR, 1), cyl((X0, y - 38, B1 - 12), (X0, y - 31, B1 - 12), .8, N.STAL, n=10, bev=0), cyl((X0 - 2.6, y - 31, B1 - 12), (X0 + 2.6, y - 31, B1 - 12), 1.8, N.ZOLTY, n=16, bev=.4), rim((X0, y - 27.6, B1 - 12), 2.4, .8, N.STAL, axis='Y', n=20, m=8), ball(X0, y - 40.4, B1 - 15.2, 1.1, N.AMBER, 12)); go = mover(hook)
    return [Part(fan, lambda t: spin(-t * TAU / 6), 6, 16), Part(hook, lambda t: go(-62 + 136 * smooth(t)), 34, 10, 'swing')]
def platform(x, y):
    """The lift itself, a picture of its own: it goes down with the fighter on it. Its face is painted, for that is what is seen of it under her keel."""
    P0, P1, D0_, D1_ = x + Q.PIT[0] + 1, x + Q.PIT[1] - 1, Q.PIT[2] + .8, Q.PIT[3] - .8; w = P1 - P0
    bx(P0, P1, y - .6, y + 7, D0_, D1_, N.STAL, 1.0); n = 6
    for i in range(n):
        for k in range(2): a, b = P0 + 5 + i * (w - 10) / n, P0 + 5 + (i + 1) * (w - 10) / n; d = D0_ + 4.6 + k * (D1_ - D0_ - 9) / 2; bx(a + .8, b - .8, y - 1.8, y + 1, d + .8, d + (D1_ - D0_ - 9) / 2 - .8, N.FLOOR if (i + k) % 2 else N.PALE, .6)
    for q in range(20): bx(P0 + q * w / 20, P0 + (q + 1) * w / 20 - .3, y - 1.9, y + 1, D0_ + .2, D0_ + 3.8, N.ZOLTY if q % 2 else N.CZERN, .3); bx(P0 + q * w / 20, P0 + (q + 1) * w / 20 - .3, y + 1.6, y + 6, D0_ - .5, D0_ + 1, N.CZERN if q % 2 else N.ZOLTY, .3)
    for a in (P0 + 1.8, P1 - 5): [bx(a, a + 3.4, y - 1.9, y + 1, D0_ + 4 + i * 8, D0_ + 11.6 + i * 8, N.CZERN if i % 2 else N.ZOLTY, .3) for i in range(5)]
    for a in (P0 + 3.4, P1 - 3.4): [cyl((a, y - 3.4, d), (a, y - .6, d), 1.9, N.AMBER, n=16, bev=.6) for d in (D0_ + 2, D1_ - 3)]
    for a in (P0 + 40, P1 - 46): bx(a, a + 7, y - 4.6, y - .6, D0_ + 13, D0_ + 17, N.CIEMNA, .8); bx(a, a + 7, y - 4.6, y - .6, D1_ - 17, D1_ - 13, N.CIEMNA, .8)      # what holds her skids
MODULES = dict(hangar=hangar, piloting=piloting, oxygen=oxygen, reactor=reactor, hold=hold, engines=engines, weapons=weapons, artillery=artillery, shields=shields, medbay=medbay, autorepair=autorepair, cloaking=cloaking, carbonite=carbonite, tractor=tractor)
def build(kind, x, yt, where='MODUL'):
    """The machine in the bay with this left wall and ceiling; its parts, standing as in their first picture."""
    more(); was = R[0]; R[0] = where; P = MODULES[kind](x, yt + 84) or []; R[0] = was; [p.at(0) for p in P]; return P

# ══ THE SHEET ══
AT, TOP = 323, 60                                                   # the bay on the bench: its left wall, its ceiling
def bench(house, w=150):
    """One bay of this house with its two walls, a roof and a keel; what lies beyond the walls is shut and dark."""
    import iso_house as Hs
    Hs.begin(house, 7); more(); Q.room(AT, TOP, w, None if w == 150 else 'hangar'); [Q.bulk(x, TOP) for x in (AT, AT + w)]; Q.lamps([(AT + 75 + i * 150, TOP) for i in range(w // 150)])
    for a, b in ((AT - 160, AT - 4), (AT + w + 4, AT + w + 160)): bx(a, b, TOP + 84, TOP + 105, B0, B1 + 5, N.CIEMNA, .5, where='STATEK'); bx(a, b, TOP, TOP + 84, B1, B1 + 5, N.CIEMNA, .5, where='STATEK'); bx(a, b, TOP, TOP + 84, B0 - 2, B0 + 2, N.CIEMNA, .5, where='STATEK')
    Hs.roof(AT - 170, AT + w + 170); Hs.keel(AT - 170, AT + w + 170, TOP + 105) if w == 150 else None; [coll(c) for c in ('MODUL', 'NITY', 'SCIANA', 'STATEK', 'LAMPY', 'KRATY', 'SZYBA')]; kit.light(); return Hs
def main():
    import numpy as np
    house = os.environ.get('HOUSE', 'terra'); out = os.path.abspath(sys.argv[1]); os.makedirs(out, exist_ok=True); kinds = [k for k in (sys.argv[2] if len(sys.argv) > 2 else '').split(',') if k] or [k for k in MODULES if k not in WIDE]; ns = int(sys.argv[3]) if len(sys.argv) > 3 else 40
    wide = [k for k in kinds if k in WIDE]                           # a bay of another width stands on a bench of its own: HOUSE=… iso_mods.py <dir> hangar
    if wide: kinds = wide
    BW = WIDE[kinds[0]] if wide else 150; Hs = bench(house, BW); PX = 103.2; W, H = 960, 600; AZ, EL = (math.radians(v) for v in Hs.VIEW['B']); T = Vector((4.4, 0, 1.55)); RIGHT = Vector((math.cos(AZ), -math.sin(AZ), 0)); UP = Vector((math.sin(AZ) * math.sin(EL), math.cos(AZ) * math.sin(EL), math.cos(EL)))
    seen = lambda v: (W / 2 + (v - T).dot(RIGHT) * PX, H / 2 - (v - T).dot(UP) * PX); fp = lambda x, y, d: seen(kit.SH.P(x, y, d))
    sc = bpy.context.scene; r = sc.render; LC = bpy.context.view_layer.layer_collection.children; ALL = [c.name for c in LC]; OUTER = list(bpy.data.collections['STATEK'].objects)
    for o in OUTER: o.visible_camera = False
    ink = bpy.data.collections.new('TUSZ'); sc.cycles.seed = 3
    flat = bpy.data.materials.new('maska modulu'); flat.use_nodes = True; n = flat.node_tree.nodes; n.clear(); e = n.new('ShaderNodeEmission'); o_ = n.new('ShaderNodeOutputMaterial'); flat.node_tree.links.new(e.outputs[0], o_.inputs[0])
    def shoot(name, box, samples, pen=1.4):
        """This part of the frame, through an eye of its own: the pen draws only what that eye sees."""
        for o in [o for o in bpy.data.objects if o.type == 'CAMERA']: bpy.data.objects.remove(o)
        w, h = box[2] - box[0], box[3] - box[1]; Hs.eye(*Hs.VIEW['B'], max(w, h) / PX, T + RIGHT * (((box[0] + box[2]) / 2 - W / 2) / PX) - UP * (((box[1] + box[3]) / 2 - H / 2) / PX)); kit.picture(w, h, os.path.join(out, name + '.png'), float(os.environ.get('K', 2)), samples, pen); r.use_border = False; r.use_freestyle = bool(pen); fs = bpy.context.view_layer.freestyle_settings; fs.use_culling = True
        for ls in fs.linesets: ls.select_by_collection = True; ls.collection = ink; ls.collection_negation = 'INCLUSIVE'
        bpy.ops.render.render(write_still=True)
    def only(hold=()):
        for c in ALL: LC[c].exclude = False; LC[c].holdout = c in hold
    def dim(on, keep=[]):
        """The lamps of the room out, the machine's own lights nearly so."""
        if on:
            for l in bpy.data.lights:
                if l.name.startswith('Lampa pokoju'): keep.append((l, 'energy', l.energy)); keep.append((l, 'color', tuple(l.color))); l.energy = .8; l.color = (.45, .6, 1)
            for o in bpy.data.objects:
                if o.type == 'LIGHT' and o.data.type == 'SUN': keep.append((o.data, 'energy', o.data.energy)); o.data.energy *= .16 if o.data.energy > 1 else .7
            for k, m in M.items():
                if k in ('AMBER', 'CYAN', 'CORE', 'GREEN', 'RED', 'ZIEL', 'NIEBO', 'ZNAK', 'BIALA', 'TARCZA', 'FIOLET', 'LOD', 'WIAZKA', 'LAMPA') + GLOW or k.startswith('KRYSZTAL'):
                    q = next(q for q in m.node_tree.nodes if q.type == 'MAP_RANGE')
                    for i, v in (('To Min', 0), ('To Max', .035)): keep.append((q.inputs[i], 'default_value', q.inputs[i].default_value)); q.inputs[i].default_value = v
        else:
            while keep: o, k, v = keep.pop(); setattr(o, k, v)
    whole = [fp(x, y, -48) for x in (AT + 2, AT + BW - 2) for y in (TOP, TOP + 86)] + [fp(AT - 4.4, TOP + y, d) for y in (25, 85) for d in (-18, 10)]; full = (math.floor(min(p[0] for p in whole)) - 3, math.floor(min(p[1] for p in whole)) - 3, math.ceil(max(p[0] for p in whole)) + 3, math.ceil(max(p[1] for p in whole)) + 3)      # no more than the game cuts out of it
    where = os.path.join(out, 'mods.json'); J = json.load(open(where)) if os.path.exists(where) else {}
    for kind in kinds:
        for o in list(coll('MODUL').objects): bpy.data.objects.remove(o)
        P = build(kind, AT, TOP); [ink.objects.unlink(o) for o in list(ink.objects)]; [ink.objects.link(o) for c in ('WNETRZE', 'POKLAD', 'SCIANA', 'MODUL') for o in coll(c).objects if o.name not in ink.objects]
        if os.environ.get('QUICK'):                                  # a look at it: lit, its parts halfway (QUICK=1 K=5: the big picture for the yard's blueprint, update409)
            only(); [p.at(p.n // 2) for p in P if os.environ['QUICK'] == '2']; shoot(kind, full, ns); print('ok', house, kind, [(p.n, len(p.objs)) for p in P], flush=True); continue
        only(); shoot(kind, full, ns); dim(True); shoot(kind + '_dark', full, ns); dim(False)
        only(hold=[c for c in ALL if c not in ('WNETRZE', 'POKLAD', 'MODUL', 'LAMPY')]); bpy.context.view_layer.material_override = flat; shoot(kind + '_mask', full, 8, 0); bpy.context.view_layer.material_override = None; only(); parts = []
        for j, p in enumerate(P):
            L = []
            for i in range(p.n):                                     # where it goes: the frame of all its pictures
                p.at(i)
                for o in p.objs:
                    if not o.hide_render: L += [seen(o.matrix_world @ Vector(v)) for v in o.bound_box]
            b = (max(full[0], math.floor(min(q[0] for q in L)) - 5), max(full[1], math.floor(min(q[1] for q in L)) - 5), min(full[2], math.ceil(max(q[0] for q in L)) + 5), min(full[3], math.ceil(max(q[1] for q in L)) + 5))
            for i in range(p.n): p.at(i); shoot(f'{kind}_{j}_{i:02d}', b, max(12, ns * 2 // 3))
            p.at(0); parts.append(dict(n=p.n, fps=p.fps, mode=p.mode, box=b))
        J[kind] = dict(full=full, parts=parts, w=BW)
        if kind == 'hangar':                                         # the lift, by itself, as the room lights it
            was = R[0]; R[0] = 'PLATFORMA'; platform(AT, TOP + 84); R[0] = was; [ink.objects.unlink(o) for o in list(ink.objects)]; [ink.objects.link(o) for o in coll('PLATFORMA').objects]; rest = [o for o in bpy.data.objects if o.name not in coll('PLATFORMA').objects and o.type not in ('LIGHT', 'CAMERA')]
            for o in rest: o.visible_camera = False
            q = [fp(x, y, d) for x in (AT + Q.PIT[0], AT + Q.PIT[1]) for y in (TOP + 76, TOP + 94) for d in (Q.PIT[2] - 2, Q.PIT[3])]; box_ = (math.floor(min(p[0] for p in q)) - 4, math.floor(min(p[1] for p in q)) - 4, math.ceil(max(p[0] for p in q)) + 4, math.ceil(max(p[1] for p in q)) + 4); shoot('hangar_lift', box_, ns); J[kind]['lift'] = box_
            for o in rest: o.visible_camera = o not in OUTER
        json.dump(J, open(where, 'w')); print('ok', house, kind, [q['n'] for q in parts], flush=True)

def pack(dirs):
    """The raw pictures of every house cut and laid on its sheet: a row of bays lit, a row without power, then the parts, picture by picture."""
    import re, numpy as np
    from PIL import Image, ImageDraw, ImageFilter
    ART = os.path.join(HERE, '..', '..', 'art'); JS = os.path.join(HERE, '..', '..', 'js', 'isodata.js'); src = open(JS, encoding='utf-8').read(); W, H = 960, 600
    A, E = (math.radians(int(v)) for v in re.search(r'AZEL = \((\d+), (\d+)\)', open(os.path.join(HERE, 'kit.py'), encoding='utf-8').read()).groups()); C12 = math.cos(math.radians(12)); rt = lambda p: p[0] * math.cos(A) - p[1] * math.sin(A); up = lambda p: (p[0] * math.sin(A) + p[1] * math.cos(A)) * math.sin(E) + p[2] * math.cos(E); T = (4.4, 0, 1.55)
    def fp(x, y, d): p = (x * .01, d * .01, (314 - y) * .01 / C12); return W / 2 + (rt(p) - rt(T)) * 103.2, H / 2 - (up(p) - up(T)) * 103.2
    def half(p, sharp=60):
        a = np.array(Image.open(p).convert('RGBA')).astype(np.float32) / 255; h, w = a.shape[0] // 2, a.shape[1] // 2; a = a[:h * 2, :w * 2]; a[..., :3] *= a[..., 3:]; ch = [np.array(Image.fromarray(a[..., i]).resize((w, h), Image.LANCZOS)) for i in range(4)]; al = np.clip(ch[3], 0, 1); rgb = np.clip(np.stack(ch[:3], -1) / np.maximum(al, 1e-3)[..., None], 0, 1); im = Image.fromarray((rgb * 255 + .5).astype(np.uint8))
        return np.array(im.filter(ImageFilter.UnsharpMask(radius=.9, percent=sharp, threshold=0)) if sharp else im), al
    def shape(full, *polys):
        k = 4; w, h = full[2] - full[0], full[3] - full[1]; out = np.zeros((h, w), np.float32)
        for sign, pts in polys: im = Image.new('L', (w * k, h * k), 0); ImageDraw.Draw(im).polygon([((x - full[0]) * k, (y - full[1]) * k) for x, y in pts], fill=255); q = np.array(im.resize((w, h), Image.BOX)).astype(np.float32) / 255; out = np.maximum(out, q) if sign > 0 else out * (1 - q)
        return out
    hole = lambda x, y, w=150: [fp(a, b, -48) for a, b in ((x + 2.4, y + 1), (x + w - 2.4, y + 1), (x + w - 2.4, y + 85), (x + 2.4, y + 85))]; door = lambda x, y: [fp(x - 4.4, y + b, d) for d, b in ((-17.8, 25.5), (9.8, 25.5), (9.8, 84), (-17.8, 84))]
    k = next(q for q in ('house: ', 'house:') if q in src); at = src.index(k) + len(k); house, end = json.JSONDecoder().raw_decode(src[at:].lstrip()); end += at + len(src[at:]) - len(src[at:].lstrip())
    for d in dirs:
        name = os.path.basename(os.path.normpath(d)).split('_')[-1]; J = json.load(open(os.path.join(d, 'mods.json'))); P = lambda n: os.path.join(d, n + '.png'); cells = []
        for kind in [q for q in ORDER if q in J] + [q for q in J if q not in ORDER]:
            full = J[kind]['full']; (lit, _), (dim, _), (_, m) = half(P(kind)), half(P(kind + '_dark')), half(P(kind + '_mask'), 0); w_ = J[kind].get('w', 150); al = np.where(m > .97, 1, m) * shape(full, (1, hole(AT, TOP, w_)), (-1, door(AT + w_, TOP)), (1, door(AT, TOP))); al = np.where(al < .02, 0, al); ys, xs = np.nonzero(al); b = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1; o = fp(AT, TOP, 0)
            cell = lambda rgb, a, b: np.dstack([rgb, (a * 255 + .5).astype(np.uint8)])[b[1]:b[3], b[0]:b[2]]; parts = []
            for j, p in enumerate(J[kind]['parts']):
                x0, y0, x1, y1 = p['box']; x0, y0, x1, y1 = x0 - full[0], y0 - full[1], x1 - full[0], y1 - full[1]; pic = []; edge = np.zeros((y1 - y0, x1 - x0), np.float32); edge[1:-1, 1:-1] = 1; edge = np.array(Image.fromarray((edge * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.1))).astype(np.float32) / 255; edge = np.clip((edge - .5) * 2.2, 0, 1)
                for i in range(p['n']): rgb, _ = half(P(f'{kind}_{j}_{i:02d}')); rgb = rgb[:y1 - y0, :x1 - x0]; pic.append(rgb)
                al_ = al[y0:y1, x0:x1] * edge; S = np.stack(pic).astype(np.float32); move = (np.abs(S - S.mean(0)).max(0).max(-1) > 7).astype(np.uint8); move = np.array(Image.fromarray(move * 255).filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(1))).astype(np.float32) / 255; al_ = al_ * move; al_ = np.where(al_ < .03, 0, al_); ys, xs = np.nonzero(al_)
                if not len(ys): continue
                c = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1; parts.append((p, [cell(q, al_, c) for q in pic], x0 + c[0] - b[0], y0 + c[1] - b[1]))
            extra = None
            if J[kind].get('lift'): rgb, a_ = half(P(kind + '_lift')); a_ = np.where(a_ < .03, 0, a_); ys, xs = np.nonzero(a_); c = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1; lb = J[kind]['lift']; extra = (cell(rgb, a_, c), round(c[0] + lb[0] - o[0], 2), round(c[1] + lb[1] - o[1], 2))
            cells.append((kind, [cell(q, al, b) for q in (lit, dim)], round(b[0] + full[0] - o[0], 2), round(b[1] + full[1] - o[1], 2), parts, extra))
        h_ = max(c[1][0].shape[0] for c in cells) + 2; wide = max(1980, sum(c[1][0].shape[1] + 2 for c in cells)); rows = []; X = Y = tall = 0; put = []; mods = {}
        for kind, L, rx, ry, parts, _ in cells:
            h, w = L[0].shape[:2]; mods[kind] = dict(sx=X, w=w, h=h, rx=rx, ry=ry); put += [(L[0], X, 0), (L[1], X, h_)]; X += w + 2
        X = 0; Y = 2 * h_
        for kind, L, rx, ry, parts, extra in cells:
            if extra:
                h, w = extra[0].shape[:2]
                if X + w > wide: X = 0; Y += tall; tall = 0
                put.append((extra[0], X, Y)); mods[kind]['lift'] = dict(sx=X, sy=Y, w=w, h=h, rx=extra[1], ry=extra[2]); X += w + 1; tall = max(tall, h + 1)
            for p, pics, ax, ay in parts:
                h, w = pics[0].shape[:2]; F = []
                for q in pics:
                    if X + w > wide: X = 0; Y += tall; tall = 0
                    put.append((q, X, Y)); F += [X, Y]; X += w + 1; tall = max(tall, h + 1)
                mods[kind].setdefault('go', []).append(dict(mode=p['mode'], fps=p['fps'], x=int(ax), y=int(ay), w=w, h=h, at=F))
        im = np.zeros((Y + tall, wide, 4), np.uint8)
        for q, a, b in put: im[b:b + q.shape[0], a:a + q.shape[1]] = q
        sheet = 'mods' + ('' if name == 'terra' else '_' + name); Image.fromarray(im, 'RGBA').save(os.path.join(ART, f'iso_{sheet}.webp'), quality=90, method=6, exact=False); house[name] = dict(sheet=sheet, h=h_, at=mods); print(sheet, im.shape, os.path.getsize(os.path.join(ART, f'iso_{sheet}.webp')) // 1024, 'KB')
    open(JS, 'w', encoding='utf-8').write(src[:at] + json.dumps(house, separators=(',', ':')) + src[end:])
ORDER = ('piloting', 'oxygen', 'reactor', 'hold', 'engines', 'weapons', 'artillery', 'shields', 'medbay', 'autorepair', 'cloaking', 'carbonite', 'tractor', 'hangar')
def cards(dirs):
    """The big pictures of the modules for the yard's blueprint (update409): `QUICK=1 K=3 HOUSE=<house> iso_mods.py <dir>_<house>` made them; one sheet for all four houses, `cards` in js/isodata.js. The back of the near
    left wall is cut away: it would stand before the room."""
    from PIL import Image, ImageFilter
    W_ = 420; at, X, Y, row, put = {}, 0, 0, 0, []
    for d in dirs:
        h = d.rstrip('/').split('_')[-1]; at[h] = {}
        for f in sorted(os.listdir(d)):
            if not f.endswith('.png'): continue
            im = Image.open(os.path.join(d, f)).convert('RGBA'); im = im.crop((round(im.width * (.108 if f == 'hangar.png' else .206)), 0, im.width, im.height)); w = W_ if im.width < 1.6 * im.height else round(W_ * 1.6); im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
            if X + im.width > 2560: X, Y, row = 0, Y + row + 2, 0
            put.append((im, X, Y)); at[h][f[:-4]] = [X, Y, im.width, im.height]; X += im.width + 2; row = max(row, im.height)
    S = Image.new('RGBA', (2560, Y + row)); [S.paste(im, (x, y)) for im, x, y in put]; ART = os.path.join(HERE, '..', '..', 'art'); S = Image.merge('RGBA', (*S.convert('RGB').filter(ImageFilter.UnsharpMask(radius=1, percent=40, threshold=0)).split(), S.getchannel('A'))); S.save(os.path.join(ART, 'iso_cards.webp'), quality=82, method=6); print('cards', S.size, os.path.getsize(os.path.join(ART, 'iso_cards.webp')) // 1024, 'KB')
    p = os.path.join(HERE, '..', '..', 'js', 'isodata.js'); src = open(p, encoding='utf-8').read(); line = '  cards: ' + json.dumps(at, separators=(',', ':')) + ',\n'; i = src.find('\n  cards: ')
    src = src[:i + 1] + line + src[src.index('\n', i + 1) + 1:] if i >= 0 else src.replace('\n  sheet: ', '\n' + line + '  sheet: ', 1); open(p, 'w', encoding='utf-8').write(src)
if __name__ == '__main__': cards(sys.argv[2:]) if len(sys.argv) > 1 and sys.argv[1] == 'cards' else pack(sys.argv[2:]) if PACK else main()
