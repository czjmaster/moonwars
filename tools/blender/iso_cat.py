"""THE SHIP'S CAT, in view B (update399): python3 tools/blender/iso_cat.py <out dir> -> cat.png, cat_mask.png (red: her fur, painted by the
game: black or ginger). Eight pictures a row, 56 x 44 px of the game each: a walk to the right and to the left (four steps), a run low in
the duct each way (four), then: sitting (two), washing (two), arched and striking to the right (two) and to the left (two), asleep, dead."""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
import bpy, kit, iso_people as H
from iso_people import surface, ell, cap, join, both, U, AZ, EL
from mathutils import Vector, Matrix
kit.reset(); kit.COL.clear(); kit.light(); H.RES[0] = 1.0
C = H.People(); C.mats['fur'] = kit.metal('L suit', (.34, .34, .34), worn=(.5, .5, .5), rough=.75, metallic=0, wear=.12, dirt=.2, grain=.2); C.mats['nose'] = kit.metal('L nose', (.55, .25, .24), rough=.5, metallic=0, wear=.1, dirt=.1); C.mats['green'] = kit.glow('L green', (.55, 1, .15), 1.15, 3); C.mats['belly'] = kit.metal('L belly', (.62, .60, .56), rough=.75, metallic=0, wear=.1, dirt=.15)
W, HH, FOOT, PX = 56, 44, 36, 103.2; RIGHT = Vector((math.cos(AZ), -math.sin(AZ), 0)); UP = Vector((math.sin(AZ) * math.sin(EL), math.cos(AZ) * math.sin(EL), math.cos(EL))); sn, cs = math.sin, math.cos
def cat(top, act, t):
    ph = 2 * math.pi * t; P = lambda k, f, m, M=Matrix(): C.put('body', k, f, m, M, top); T = lambda *p: Matrix.Translation(Vector(p) * U); R = lambda a, ax='Y': Matrix.Rotation(a, 4, ax)
    low = act == 'duct'; sit = act in ('sit', 'wash'); z = 6.2 if low else 8.6; bob = .35 * sn(ph * 2)
    if act in ('sleep', 'dead'):
        P('cat curl', lambda: surface(join(1.4, ell((0, 0, 3.0), (7.0, 5.4, 3.0)), ell((-3, 0, 3.4), (4.4, 4.6, 3.2))), (-8, -7, -.6), (8, 7, 8), .24), 'fur'); hd = T(6.0, -1.6, 3.6) @ R(.5) @ R(-.5, 'Z')
        tail = [(-6.4, 1.5, 2.0), (-6.5, -3.0, 1.5), (-3.0, -5.8, 1.3), (1.6, -6.4, 1.2), (4.6, -5.2, 1.2)]
    elif sit:
        P('cat sat', lambda: surface(join(2.2, ell((-2.6, 0, 4.4), (4.6, 4.0, 4.4)), cap((-1.2, 0, 5), (2.2, 0, 11.6), 3.6, 2.6)), (-8.4, -5, -.6), (6, 5, 15.4), .24), 'fur'); P('cat bib', lambda: surface(ell((3.2, 0, 9.6), (1.7, 1.9, 3.2)), (1, -2.4, 6), (5.4, 2.4, 13.4), .16), 'belly')
        for q in (-1, 1):
            C.limb('body', top, (2.4, q * 1.5, 6.6), (3.6, q * 1.6, 1.0), 1.25, 1.0, 'fur') if not (act == 'wash' and q < 0) else C.limb('body', top, (2.4, q * 1.8, 8.6), (6.6, q * 1.0, 11.4 + 1.2 * sn(ph)), 1.25, 1.0, 'fur'); P('haunch%d' % q, lambda q=q: surface(ell((-1.4, q * 3.3, 2.7), (3.3, 1.7, 2.7)), (-5.4, -5.6, -.4), (2.4, 5.6, 6), .2), 'fur')
        hd = T(3.4, 0, 15.2) @ (R(.45 + .18 * sn(ph)) if act == 'wash' else R(0)) @ R(-.45, 'Z'); tail = [(-6.6, 0, 1.6), (-8.0, 2.4, 1.2), (-6.2, 5.0, 1.1), (-2.4, 5.8, 1.1 + .6 * sn(ph)), (.6, 5.2, 1.6 + 1.4 * sn(ph))]
    else:
        arch = act == 'fight'; b = T(0, 0, z + bob) @ R(-.12 if arch else 0)
        P('cat body' + ('a' if arch else ''), lambda: surface(join(2.0, ell((-4.8, 0, .4), (4.2, 3.0, 3.2)), ell((4.4, 0, .2), (3.7, 2.8, 3.1)), cap((-4, 0, 2.2 if arch else .5), (4, 0, 2.2 if arch else .5), 2.9)), (-10, -4.4, -4.4), (9.4, 4.4, 6.6), .24), 'fur', b); P('cat belly', lambda: surface(ell((.4, 0, -1.9), (5.4, 1.8, 1.2)), (-6, -2.4, -3.8), (6.6, 2.4, 0), .2), 'belly', b)
        for i, (x, q) in enumerate(((5.0, -1), (5.0, 1), (-5.2, 1), (-5.2, -1))):
            a = ph + (0 if i in (0, 2) else math.pi) + (.5 if i > 1 else 0); s = .85 if low else .72; hip = Vector((x, q * 1.7, z - .6 + bob))
            if arch and i == 0: kn, ft = hip + Vector((3.4, -.3, 1.2 if t < .5 else -.6)), hip + Vector((7.6, -.4, 3.6 if t < .5 else .2))
            elif arch: kn, ft = hip + Vector((.2 * (1 if x > 0 else -1), 0, -3)), Vector((x + (1 if x > 0 else -1.4), q * 1.9, .8))
            else: f = Vector((x + sn(a) * z * s * .62, q * 1.8, max(.8, 1.7 * cs(a) + .5))); kn = (hip + f) / 2 + Vector((-.9 if x < 0 else .7, 0, .2)); ft = f
            C.limb('body', top, hip, kn, 1.7 if x < 0 else 1.45, 1.1, 'fur'); C.limb('body', top, kn, ft, 1.05, .85, 'fur')
        hd = T(9.6 if not arch else 8.6, 0, z + (2.6 if low else 4.6) + bob) @ R(.10 if not arch else -.05); u = 2.2 if low else 5.0
        tail = [(-8.6, 0, z + 1.6 + bob), (-11.4, .6 * sn(ph), z + 2.6 + u * .3), (-13.6, 1.0 * sn(ph + .6), z + 3.2 + u * .8), (-14.6, 1.3 * sn(ph + 1.2), z + 3.8 + u * 1.5), (-14.0, 1.5 * sn(ph + 1.8), z + 4.4 + u * 2.1)]
    for i, (a, c) in enumerate(zip(tail, tail[1:])): C.limb('body', top, a, c, round(1.15 - i * .10, 2), round(1.05 - i * .10, 2), 'fur')
    P('cat head', lambda: surface(join(1.0, ell((0, 0, 0), (3.5, 3.7, 3.3)), ell((2.5, 0, -.9), (1.7, 1.9, 1.4)), *[cap((-.2, q * 2.3, 2.2), (-.1, q * 2.9, 5.0), 1.25, .35) for q in (-1, 1)]), (-4.6, -5, -4.4), (5.4, 5, 6.4), .18), 'fur', hd)
    P('cat muzzle', lambda: surface(ell((3.2, 0, -1.3), (1.2, 1.5, .95)), (1.6, -2, -2.8), (5, 2, .2), .12), 'belly', hd); P('cat nose', lambda: surface(ell((4.4, 0, -.7), (.4, .5, .35)), (3.8, -.8, -1.3), (5, .8, 0), .08), 'nose', hd)
    if act not in ('sleep', 'dead'):
        for q in (-1, 1): P('cat eye%d' % q, lambda q=q: surface(ell((2.75, q * 1.55, .55), (.65, .75, .85)), (1.6, -2.8, -.6), (3.8, 2.8, 1.8), .09), 'green', hd); P('cat pupil%d' % q, lambda q=q: surface(ell((3.35, q * 1.5, .55), (.2, .2, .6)), (2.9, -2.1, -.3), (3.7, 2.1, 1.4), .07), 'black', hd)
    P('collar', lambda: surface(H.tor((0, 0, 0), 2.55, .55), (-3.4, -3.4, -.8), (3.4, 3.4, .8), .14), 'gold', hd @ T(-1.6, 0, -2.5) @ R(.5))
SHEET = [('walk', 'R', i / 4) for i in range(4)] + [('walk', 'L', i / 4) for i in range(4)] + [('duct', 'R', i / 4) for i in range(4)] + [('duct', 'L', i / 4) for i in range(4)] + [('sit', 'F', 0), ('sit', 'F', .5), ('wash', 'F', .25), ('wash', 'F', .75), ('fight', 'R', 0), ('fight', 'R', .6), ('fight', 'L', 0), ('fight', 'L', .6), ('sleep', 'F', 0), ('dead', 'R', 0)]
rows = math.ceil(len(SHEET) / 8); TURN = dict(R=0, L=math.pi, F=-math.pi / 2 - .3)
for i, (a, f, t) in enumerate(SHEET): cat(Matrix.Translation(RIGHT * (((i % 8 + .5) * W - 4 * W) / PX) + UP * ((rows * HH / 2 - (i // 8) * HH - FOOT) / PX)) @ Matrix.Rotation(TURN[f], 4, 'Z') @ Matrix.Scale(1.16, 4), a, t)
H.eye(AZ, EL, 8 * W / PX, (0, 0, 0)); p = lambda n: os.path.join(sys.argv[1], n + '.png'); kit.picture(8 * W, rows * HH, p('cat'), 2, 32, 1.0); bpy.ops.render.render(write_still=True); print('ok cat', flush=True)
bpy.context.scene.render.use_freestyle = False
for m in list(bpy.data.materials):
    if not m.name.startswith('L '): continue
    f = H.flatmat(m.name, (1, 0, 0) if m.name == 'L suit' else (0, 0, 0))
    for me in bpy.data.meshes:
        for i, q in enumerate(me.materials):
            if q is m: me.materials[i] = f
    for o in bpy.data.objects:
        for q in o.material_slots:
            if q.link == 'OBJECT' and q.material is m: q.material = f
kit.picture(8 * W, rows * HH, p('cat_mask'), 2, 8, 0); bpy.context.scene.render.use_freestyle = False; bpy.ops.render.render(write_still=True); print('ok mask')
