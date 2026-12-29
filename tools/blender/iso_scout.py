"""BASTET IN 3D (update397): the hull of hull_scout.py made wide, both sides alike, with real rooms, a way in and people.
python3 tools/blender/iso_scout.py <out> <A|B|C> <pct> <samples> <open|shut|bow|front|fight|ground|file>; the pictures the game draws
her from are made by iso_layers.py. View B (32 degrees round, 24 down) is the one jj chose on 29.12."""
import sys, os, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
ARG = sys.argv[:]; src = open(HERE + '/hull_scout.py').read()
READY = src[src.index('def ready(path):'):src.index("if __name__ == '__main__':")]; src = src[:src.index("light(); camera(W, H)")]
for x, y in (("R0, 0, CIEMNA, 0.5, where=D); box(126, 160", "R0, R0 + 4, CIEMNA, 0.5, where=D); box(126, 160"), ("box(126, 160, 476, 273, R0, 0,", "box(126, 160, 476, 273, R0, R0 + 4,"),
             ("o = bolt(0, 0, 0, STAL, 1.5); o.location", "o = bolt(0, 0, 0, STAL, 1.5); o.name = 'gn_nit'; o.location"), ("o = kit._obj('zebro', me, CIEMNA, 'STATEK', 0.5, 1)\n        o.matrix_world = Matrix.Translation((top.x", "o = kit._obj('gn_zebro', me, CIEMNA, 'STATEK', 0.5, 1)\n        o.matrix_world = Matrix.Translation((top.x"),
             ("box(112, 60, 770, 164, 34, 44, CIEMNA, 1, where='TYL'); box(112, 164, 474, 272, 34, 44, CIEMNA, 1, where='TYL')", "")):
    assert src.count(x) == 1, x; src = src.replace(x, y)
sys.argv = ['x', '/tmp/iso/x']; exec(compile(src, 'hull', 'exec')); sys.argv = ARG
bpy.context.view_layer.update()
WIDE, ENG = 26, 36                                                  # how far her side moves out, and her drives
NOSE, PROW = {o.name for o in nos}, {o.name for o in dz}
for o in list(coll('STATEK').objects) + list(coll('NITY').objects) + list(coll('DACH').objects) + list(coll('NITY_DACH').objects):
    if o.name.startswith(('gniazdo', 'dno', 'gn_')): o.matrix_world = Matrix.Translation((0, 4 * U, 0)) @ o.matrix_world; continue      # the sockets stay in the middle
    eng = o.name.startswith(('dysza', 'obrecz')) or (o.name.startswith('zebro') and o.matrix_world.translation.x / U < 80 and abs(o.matrix_world.translation.x) > 1e-6)
    if o.type != 'MESH' or o.name.startswith('nit') or eng:
        x = o.matrix_world.translation.x / U; t = max(0, min(1, (x - 776) / 124)) if o.name in NOSE else 0
        if o.type == 'MESH' and not eng and o.name in NOSE and not o.name.startswith('nit'): pass
        else: o.matrix_world = Matrix.Translation((0, (-ENG if eng else -WIDE + 11 * t) * U, 0)) @ o.matrix_world; continue
    M = o.matrix_world.copy(); I = M.inverted(); o.data = o.data.copy() if o.data.users > 1 else o.data
    for v in o.data.vertices:
        p = M @ v.co; d = p.y / U
        if o.name in NOSE: t = max(0, min(1, (p.x / U - 776) / 124)); d = 0 if d > 2 else d - WIDE + 11 * t
        elif o.name in PROW or o.name.startswith('zlacze'): d = -19 if d > 1 else d - WIDE
        else: d = 0 if d >= 8 else d - WIDE
        p.y = d * U; v.co = I @ p
FAR = {'STATEK': 'KADLUB_DRUGA_STRONA', 'NITY': 'NITY_DRUGA_STRONA', 'DACH': 'PANCERZ_DRUGA_STRONA', 'NITY_DACH': 'PANCERZ_DRUGA_STRONA'}
bpy.context.view_layer.update()
for c, f in FAR.items():                                            # the other side is the same side in a mirror
    for o in list(coll(c).objects):
        if o.name.startswith(('gniazdo', 'dno', 'gn_')): continue
        q = o.copy(); q.name = 'L ' + o.name; coll(f).objects.link(q); q.matrix_world = Matrix.Diagonal((1, -1, 1, 1)) @ o.matrix_world
import numpy as np, iso_parts as Q
C12 = Q.C12; kit.SH = Q.Plain(W, H)                                 # straight world: y is height at the windows' plane, depth moves nothing
for o in [o for o in bpy.data.objects if o.name.startswith(('wspornik', 'L wspornik'))]: bpy.data.objects.remove(o)      # the brackets under the decks: her ducts are open to the eye here
globals().update(Q.setup('terra', STAL=STAL, JASNA=JASNA, CIEMNA=CIEMNA, LUFA=LUFA, POMAR=POMAR, GUMA=GUMA, LAMPA=LAMPA, CZERN=CZERN))
B0, B1, ROW, ROW1, DA, DB = Q.B0, Q.B1, Q.ROW, Q.ROW1, Q.DA, Q.DB; R = 'WNETRZE'
UPY, LOY = 60, 165; yU, yL = UPY + 84, LOY + 84
# ── her insides out of the common parts (iso_parts.py, update400) ──
BAYS = [(128, UPY), (323, UPY), (473, UPY), (623, UPY), (128, LOY), (323, LOY)]
FIT = dict(zip(BAYS, ('piloting', 'oxygen', 'reactor', 'hold', 'engines', 'weapons')))      # what the yard puts in them
for x, y in BAYS: Q.room(x, y)
Q.room(278, UPY, 45, 'lift', True); Q.room(278, LOY, 45, 'lift')
for x, y, d in ((128, UPY, False), (323, UPY, True), (473, UPY, True), (623, UPY, True), (128, LOY, False), (323, LOY, True), (278, UPY, True), (278, LOY, True)): Q.bulk(x, y, d)
Q.lift(278, UPY, LOY); Q.leaves(323, UPY); Q.bow(473, LOY); Q.bow(773, UPY); Q.hatch(773, UPY)
Q.lamps([(x + 75, y) for x, y in BAYS] + [(300, UPY), (300, LOY)])
def fit(kinds):
    """These modules in her bays, and no others (the pictures of the blocks: iso_layers.py)."""
    for o in list(coll('MODUL').objects): bpy.data.objects.remove(o)
    for (x, y), k in kinds.items(): Q.module(k, x, y)
fit(FIT)
# ── her people ── (crew.py)
if os.environ.get('CREW', '1') == '1':
    from iso_crew import Crew; CR = Crew(kit, METALS := dict(CIEMNA=CIEMNA, STAL=STAL, PALE=PALE))
    for q in ((190, yU, -2, 'terra', 'F'), (262, yU, -2, 'pegasus', 'B'), (345, yU, -2, 'aquarius', 'R'), (512, yU, -2, 'terra', 'F'), (706, yU, -2, 'phoenix', 'L'), (216, yL, -2, 'aquarius', 'B'), (392, yL, -2, 'phoenix', 'R'), (300, yL - 6, -2, 'terra', 'F')): CR.man(kit.SH.P(q[0], q[1] - 2, q[2]), q[3], q[4], 'walk' if q[4] in 'RL' else 'idle', .15)
kit.SH.off = 0
# ── her back: plates between the sockets, a dome and a mast on the bridge ──
def top(x0, x1, y0, y1, d0, d1, m, bev=1.2): return box(x0, y0, x1, y1, d0, d1, m, bev, name='grzbiet')
for x0, x1 in ((441, 506), (591, 656), (741, 764)):
    top(x0, x1, 30.5, 36, -19, 19, STAL, 2.0); top(x0 + 6, x1 - 6, 28.8, 33, -13, 13, JASNA, 1.4); top(x0 + 10, x1 - 10, 27.9, 31, -2.5, 2.5, POMAR, .6)
    for d in (-9, 9): top(x0 + 11, x1 - 11, 28.2, 31, d - 1.2, d + 1.2, CZERN, .3)
for x in (345, 451, 601): 
    for s_ in (-1, 1): top(x, x + (12 if x < 400 else 44), 32.5, 36, min(s_ * 25, s_ * 31), max(s_ * 25, s_ * 31), CIEMNA, .8)
top(204, 250, 4.6, 9, -15, 15, STAL, 1.8); tube((227, 6, 0), (227, 1, 0), 9, JASNA, n=36, bev=2.5, name='grzbiet'); tube((227, 1, 0), (227, -1.5, 0), 4, LAMPA, n=24, bev=.8, name='grzbiet')
for d in (-27, 27): top(196, 256, 6.4, 9, d - 1.2, d + 1.2, POMAR, .5)
tube((184, 14, 0), (184, -34, 0), 1.3, STAL, n=12, bev=0, name='maszt'); tube((184, -20, -8), (184, -20, 8), .9, STAL, n=10, bev=0, name='maszt'); tube((184, -27, -5), (184, -27, 5), .9, STAL, n=10, bev=0, name='maszt'); tube((184, -34, 0), (184, -37, 0), 2.1, LAMPA, n=14, bev=.5, name='maszt')
for s_ in (-1, 1): box(472.5, 164, 480, 188, min(s_ * 61.6, s_ * 44), max(s_ * 61.6, s_ * 44), STAL, 1.0, name='naroznik')
# ── a gun in the bow socket: base, body, two barrels ──
def gun(cx):
    G = 'DZIALO'
    tube((cx, 32, 0), (cx, 17, 0), 24, CIEMNA, n=48, bev=2, name='dzialo', where=G); tube((cx, 17, 0), (cx, 11, 0), 21, STAL, n=48, bev=2, name='dzialo', where=G)
    prism([(cx - 27, 12), (cx - 24, -4), (cx - 8, -12), (cx + 12, -12), (cx + 26, -4), (cx + 28, 8), (cx + 22, 12)], -14, 14, JASNA, 3, name='dzialo', where=G); prism([(cx - 16, 8), (cx - 12, -6), (cx + 8, -6), (cx + 16, 2), (cx + 16, 8)], -17, 17, STAL, 2, name='dzialo', where=G)
    prism([(cx - 9, 5), (cx - 6, -2), (cx + 6, -2), (cx + 9, 5)], -18.4, 18.4, RED, .6, name='dzialo', where=G); box(cx - 26, 5, cx + 26, 8, -14.8, 14.8, POMAR, .8, name='dzialo', where=G)
    for d in (-7, 7): tube((cx + 24, 1, d), (cx + 74, 1, d), 3.2, LUFA, n=20, bev=.6, name='dzialo', where=G); tube((cx + 34, 1, d), (cx + 50, 1, d), 5, CIEMNA, n=20, bev=.8, name='dzialo', where=G); tube((cx + 70, 1, d), (cx + 77, 1, d), 4.6, STAL, n=20, bev=.8, name='dzialo', where=G)
gun(698); GUN = (698, 0)                                            # where it turns about
AT = [(323, UPY), (473, UPY), (623, UPY), (323, LOY)]; HATCH = (730, 120, 810, 240)      # for iso_layers.py: bays with a door on their left; where her hatch is in the frame
# ── the way in: a docking ring in her nose, an airlock between the prongs ──
def zcyl(x0, x1, y, d, r, m, n=48, bev=1.0, where='STATEK'): return tube((x0, y, d), (x1, y, d), r, m, n=n, bev=bev, where=where, name='wlaz')
zcyl(846, 884, 94, 0, 22, STAL, bev=1.6); zcyl(880, 890, 94, 0, 25, JASNA, bev=1.6); zcyl(886, 891.5, 94, 0, 21.5, POMAR); zcyl(887, 892.4, 94, 0, 18.5, STAL, bev=1.2); zcyl(888, 893.6, 94, 0, 8.5, CIEMNA); zcyl(889, 894.2, 94, 0, 6, CYAN)
for k in range(8): a = k * math.pi / 4 + .39; zcyl(888, 893.4, 94 + math.sin(a) * 13.5, math.cos(a) * 13.5, 1.7, JASNA, n=12, bev=.3)
def fr(x0, x1, y0, y1, d0, d1, m, bev=1.0): return box(x0, y0, x1, y1, d0, d1, m, bev, name='wlaz')
fr(504, 513, 178, 270, -31, 31, STAL, 2.0); fr(511, 516, 183, 188.5, -26, 26, POMAR); fr(511, 516, 188, 268, -26, -21, POMAR); fr(511, 516, 188, 268, 21, 26, POMAR)
fr(510, 514.4, 188, 268, -21, -.6, JASNA, 1.4); fr(510, 514.4, 188, 268, .6, 21, JASNA, 1.4)
for s_ in (-1, 1): fr(513, 516, 200, 216, min(s_ * 5, s_ * 16), max(s_ * 5, s_ * 16), CIEMNA, 1); fr(514, 516.6, 202.5, 213.5, min(s_ * 6.5, s_ * 14.5), max(s_ * 6.5, s_ * 14.5), CYAN, .4); fr(513, 515.6, 228, 262, min(s_ * 5, s_ * 16), max(s_ * 5, s_ * 16), STAL, 1); fr(511, 516, 222, 230, min(s_ * 28, s_ * 30.6), max(s_ * 28, s_ * 30.6), GREEN, .4)
fr(512, 517, 173.5, 178, -12, 12, LAMPA, .8)
L = bpy.data.lights.new('Lampa wlazu', 'AREA'); L.energy = 14; L.color = (.95, 1, .8); L.size = .5; q = bpy.data.objects.new('Lampa wlazu', L); q.location = kit.SH.P(548, 186, 0); q.rotation_euler = (0, .7, 0); coll('STATEK').objects.link(q)
fr(508, 566, 268, 273, -24, 24, FLOOR, 1.0); fr(560, 566, 267, 274, -24, 24, ZOLTY, .8)
for i in range(4): fr(566 + i * 9, 575 + i * 9, 272 + i * 7, 276 + i * 7, -22, 22, STAL, .8)
for s_ in (-1, 1):
    for x in (520, 540, 560): tube((x, 268, s_ * 22), (x, 247, s_ * 22), 1.1, POMAR, n=10, bev=0, name='porecz')
    tube((520, 247, s_ * 22), (562, 247, s_ * 22), 1.3, POMAR, n=10, bev=0, name='porecz')
# ── her closed double ──
def flat(name): return bpy.data.collections.get(name)
SHIP = [coll(c) for c in ('STATEK', 'NITY', 'KADLUB_DRUGA_STRONA', 'NITY_DRUGA_STRONA', 'WNETRZE', 'MODUL', 'DRZWI_GORA', 'DRZWI_DOL', 'WLAZ', 'POKLAD', 'KLAPA', 'KRATY', 'SCIANA', 'SZYBA', 'LAMPY', 'ZALOGA')]; NEAR = ('DACH', 'NITY_DACH')
def armour(on):
    for c in NEAR: bpy.context.view_layer.layer_collection.children[c].exclude = not on
def foe(at):
    for c in [coll(q) for q in ('STATEK', 'NITY', 'DZIALO', 'DACH', 'NITY_DACH', 'KADLUB_DRUGA_STRONA', 'NITY_DRUGA_STRONA', 'PANCERZ_DRUGA_STRONA')]:
        e = bpy.data.objects.new('Wrog ' + c.name, None); e.instance_type = 'COLLECTION'; e.instance_collection = c; e.location = Vector(at) * U; bpy.context.scene.collection.objects.link(e)
def flame(at, L=78, r=27):
    for off in at:
        for cy in (102.8, 215.8):
            for dd in (-34, 34):
                c = kit.SH.P(18, cy, dd) + Vector(off) * U; bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=40, radius1=r * U, radius2=2 * U, depth=L * U); me = bpy.data.meshes.new('plomien'); bm.to_mesh(me); bm.free()
                o = bpy.data.objects.new('plomien', me); bpy.context.scene.collection.objects.link(o); me.materials.append(FIRE); o.matrix_world = Matrix.Translation(c + Vector((-L / 2 * U, 0, 0))) @ Matrix.Rotation(-math.pi / 2, 4, 'Y')
                for p in me.polygons: p.use_smooth = True
def firemat():
    m = bpy.data.materials.new('Plomien'); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; n.clear(); out = n.new('ShaderNodeOutputMaterial'); mx = n.new('ShaderNodeMixShader'); tr = n.new('ShaderNodeBsdfTransparent'); e = n.new('ShaderNodeEmission'); lw = n.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .35
    tc = n.new('ShaderNodeTexCoord'); sp = n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Generated'], sp.inputs[0]); rp = n.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].color = (.45, .78, 1, 1); rp.color_ramp.elements[1].color = (.05, .22, 1, 1); l.new(sp.outputs['Z'], rp.inputs[0]); l.new(rp.outputs[0], e.inputs[0]); e.inputs[1].default_value = 1.15
    a = n.new('ShaderNodeMath'); a.operation = 'SUBTRACT'; a.inputs[0].default_value = 1; l.new(lw.outputs['Facing'], a.inputs[1]); b = n.new('ShaderNodeMath'); b.operation = 'SUBTRACT'; b.inputs[0].default_value = 1; l.new(sp.outputs['Z'], b.inputs[1]); c = n.new('ShaderNodeMath'); c.operation = 'MULTIPLY'; l.new(a.outputs[0], c.inputs[0]); l.new(b.outputs[0], c.inputs[1])
    pw = n.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 1.5; l.new(c.outputs[0], pw.inputs[0]); l.new(pw.outputs[0], mx.inputs[0]); l.new(tr.outputs[0], mx.inputs[1]); l.new(e.outputs[0], mx.inputs[2]); l.new(mx.outputs[0], out.inputs[0]); return m
FIRE = firemat()
def moon(z, cx, cy, size=44, n=900):
    rng = np.random.default_rng(7); g = np.linspace(-size / 2, size / 2, n); X, Y = np.meshgrid(g, g); Z = np.zeros_like(X); h = size / n
    for i in range(5):
        f = .22 * 2.1 ** i; p = rng.uniform(0, 6.28, 4); Z += .055 / 2.0 ** i * (np.sin(X * f + p[0] + 1.7 * np.sin(Y * f * .7 + p[1])) * np.sin(Y * f * 1.1 + p[2] + 1.3 * np.sin(X * f * .8 + p[3])))
    def crater(x, y, r):
        k = int(r * 2.2 / h) + 2; i0, j0 = int((y / size + .5) * n), int((x / size + .5) * n); a0, a1, b0, b1 = max(0, i0 - k), min(n, i0 + k), max(0, j0 - k), min(n, j0 + k)
        if a0 >= a1 or b0 >= b1: return
        X_, Y_ = X[a0:a1, b0:b1], Y[a0:a1, b0:b1]; an = np.arctan2(Y_ - y, X_ - x); q = np.hypot(X_ - x, Y_ - y) / (r * (1 + .05 * np.sin(3 * an + x) + .035 * np.sin(7 * an + y)))
        bowl = np.where(q < 1, -.26 + .33 * np.clip(q, 0, 1) ** 3.2, .07 * np.exp(-(q - 1) * 4.2)); Z[a0:a1, b0:b1] = Z[a0:a1, b0:b1] * np.where(q < 1, .35 + .65 * q ** 4, 1) + bowl * r * .62
    for r in [2.9, 2.2, 1.7, 1.5, 1.2, 1.05, .95, .85, .8, .7, .65, .6] + list(1.1 * rng.random(26) + .8) + list(.05 + .5 * rng.random(1400) ** 5): crater(*rng.uniform(-size / 2, size / 2, 2), r)
    v = np.dstack([X + cx, Y + cy, Z + z]).reshape(-1, 3); i = np.arange(n * n).reshape(n, n); f = np.dstack([i[:-1, :-1], i[:-1, 1:], i[1:, 1:], i[1:, :-1]]).reshape(-1, 4)
    me = bpy.data.meshes.new('Ksiezyc'); me.from_pydata(v.tolist(), [], f.tolist()); o = bpy.data.objects.new('Ksiezyc', me); bpy.context.scene.collection.objects.link(o)
    for p in me.polygons: p.use_smooth = True
    m = bpy.data.materials.new('Regolit'); m.use_nodes = True; nn = m.node_tree.nodes; l = m.node_tree.links; b = nn['Principled BSDF']; b.inputs['Roughness'].default_value = 1; b.inputs['Specular IOR Level'].default_value = 0
    t = nn.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 1.4; t.inputs['Detail'].default_value = 12; t.inputs['Roughness'].default_value = .7; ge = nn.new('ShaderNodeNewGeometry'); l.new(ge.outputs['Position'], t.inputs['Vector']); rp = nn.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].position = .3; rp.color_ramp.elements[1].position = .72; rp.color_ramp.elements[0].color = (.075, .077, .084, 1); rp.color_ramp.elements[1].color = (.175, .178, .188, 1); l.new(t.outputs['Fac'], rp.inputs[0]); l.new(rp.outputs[0], b.inputs['Base Color'])
    t2 = nn.new('ShaderNodeTexNoise'); t2.inputs['Scale'].default_value = 16; t2.inputs['Detail'].default_value = 8; l.new(ge.outputs['Position'], t2.inputs['Vector']); bu = nn.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .35; bu.inputs['Distance'].default_value = .03; l.new(t2.outputs['Fac'], bu.inputs['Height']); l.new(bu.outputs[0], b.inputs['Normal']); me.materials.append(m)
    # stones
    for i in range(170):
        bm = bmesh.new(); r = .03 + .22 * rng.random() ** 5; bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r)
        for q in bm.verts: q.co *= rng.uniform(.72, 1.15)
        ms = bpy.data.meshes.new('kamien'); bm.to_mesh(ms); bm.free(); ms.materials.append(m); ob = bpy.data.objects.new('kamien', ms); x, y = rng.uniform(-size * .4, size * .4, 2); ob.location = (x + cx, y + cy, z + Z[int((y / size + .5) * n), int((x / size + .5) * n)] + r * .3); bpy.context.scene.collection.objects.link(ob)
def eye(az, el, scale, target):
    a, e = math.radians(az), math.radians(el); d = Vector((-math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    c = bpy.data.cameras.new('Kamera'); c.type = 'ORTHO'; c.ortho_scale = scale; c.clip_end = 200; o = bpy.data.objects.new('Kamera', c); bpy.context.scene.collection.objects.link(o); o.location = Vector(target) + d * 40; o.rotation_euler = (Vector(target) - o.location).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.camera = o; return o
VIEW = {'A': (45, 30), 'B': (32, 24), 'C': (0, 27)}
if __name__ == '__main__':
    out, which, pct, smp = ARG[1], ARG[2], int(ARG[3]), int(ARG[4]); mode = ARG[5]; light()
    if mode == 'file':
        armour(True); exec(READY); kit.SH = kit.Sheet(W, H); camera(W, H); picture(W, H, '//bastet.png', 2, 48)
        for a_, b_ in (('DACH', 'PANCERZ'), ('NITY_DACH', 'PANCERZ_NITY'), ('STATEK', 'KADLUB'), ('ZALOGA', 'ZALOGA'), ('WNETRZE', 'WNETRZE')): coll(a_).name = b_
        eye(32, 24, 9.4, (4.4, 0, 1.55)).name = 'Kamera 3D'; bpy.context.scene.render.resolution_x, bpy.context.scene.render.resolution_y = 1600, 900; ready(out); sys.exit()
    if mode in ('open', 'shut'): az, el = VIEW[which]; armour(mode == 'shut'); eye(az, el, 9.4, (4.4, 0, 1.55)); picture(1600, 900, out, pct / 100, smp, 1.4)
    elif mode == 'bow': armour(True); eye(int(which), 24, 9.4, (4.4, 0, 1.5)); picture(1600, 900, out, pct / 100, smp, 1.4)
    elif mode == 'front': armour(True); eye(-90 + 24, 15, 5.4, (4.4, 0, 1.5)); picture(1200, 900, out, pct / 100, smp, 1.4)
    else:
        az, el = VIEW[which]; armour(False)
        spec = {'A': (17.6, (7.2, 1.9, 1.1), (800, 330, 0)), 'B': (18.6, (8.7, 1.3, 1.25), (1070, 270, 0)), 'C': (19.0, (9.3, 0, 1.0), (1000, 0, 0))}[which]
        flame([(0, 0, 0), spec[2]]); foe(spec[2]); eye(az, el, spec[0], spec[1])
        if mode == 'ground': moon(-1.5, *spec[1][:2])
        picture(1920, 1080, out, pct / 100, smp, 0 if mode == 'ground' else 1.4)
    bpy.ops.render.render(write_still=True)
