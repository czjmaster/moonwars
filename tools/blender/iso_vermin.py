"""WHAT LIVES IN HER DUCTS, in view B (update398; its legs since update400): python3 tools/blender/iso_vermin.py <out dir> -> vermin.png: a rat
(row 1 to the right, row 2 to the left) and a spider (rows 3, 4); eight pictures a row: six of a run (the game turns them by the way it has gone),
one at rest, one looking up (the spider: ready to spring); 48 x 32 px of the game a picture. Shapes and light as iso_people.py."""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
import bpy, kit, iso_people as H
from iso_people import surface, ell, cap, join, U, AZ, EL
from mathutils import Vector, Matrix
kit.reset(); kit.COL.clear(); kit.light(); H.RES[0] = 1.0
C = H.People(); C.mats['fur'] = kit.metal('L fur', (.22, .19, .17), worn=(.4, .35, .3), rough=.8, metallic=0, wear=.2, dirt=.3, grain=.3); C.mats['pale'] = kit.metal('L jasne', (.40, .35, .30), rough=.8, metallic=0, wear=.1, dirt=.3, grain=.2); C.mats['pink'] = kit.metal('L pink', (.55, .28, .25), rough=.6, metallic=0, wear=.1, dirt=.2); C.mats['chitin'] = kit.metal('L chitin', (.09, .05, .10), worn=(.5, .3, .5), rough=.3, metallic=.2, wear=.4, dirt=.2); C.mats['burn'] = kit.glow('L burn', (1, .25, .05), 1.3, 6)
W, HH, PX = 48, 32, 103.2; RIGHT = Vector((math.cos(AZ), -math.sin(AZ), 0)); UP = Vector((math.sin(AZ) * math.sin(EL), math.cos(AZ) * math.sin(EL), math.cos(EL)))
def rat(top, act, t):
    """act: run (t 0..1: a bound — the hind legs push, she is long, the fore legs land, she is short), sit, look."""
    ph = 2 * math.pi * t; sn, cs = math.sin, math.cos; P = lambda k, f, m, M=Matrix(): C.put('v', k, f, m, M, top); run = act == 'run'; up = act == 'look'
    long = .13 * sn(ph) if run else -.10 if act == 'sit' else -.16; hop = max(0, sn(ph + .5)) * 1.5 if run else 0; pitch = (.16 * cs(ph) if run else -.10 if act == 'sit' else -.62); low = -.5 if act == 'sit' else 0
    b = Matrix.Translation(Vector((-3.0 if up else 0, 0, hop + low + (1.6 if up else 0))) * U) @ Matrix.Rotation(pitch, 4, 'Y') @ Matrix.Diagonal((1 + long, 1, 1 - long * .55, 1))
    P('rat body', lambda: surface(join(2.4, ell((-3.0, 0, 4.3), (5.6, 3.4, 3.7)), ell((3.2, 0, 4.0), (3.8, 2.6, 2.7)), ell((7.4, 0, 4.5), (2.9, 2.0, 2.0)), cap((9.2, 0, 4.1), (11.6, 0, 3.4), 1.1, .55)), (-10, -5, -1), (13.4, 5, 9.4), .2), 'fur', b)
    P('rat belly', lambda: surface(ell((0, 0, 2.6), (5.0, 2.5, 1.7)), (-6, -3, .4), (6, 3, 5), .2), 'pale', b)
    for q in (-1, 1): P(f'ear{q}', lambda q=q: surface(ell((5.8, q * 1.8, 6.9), (.6, 1.4, 1.7)), (4, -4, 4), (8, 4, 9.4), .12), 'pink', b); P(f'eye{q}', lambda q=q: surface(ell((9.0, q * 1.35, 4.9), (.55, .5, .6)), (8, -3, 4), (10, 3, 6), .08), 'burn', b)
    P('nose', lambda: surface(ell((12.2, 0, 3.4), (.6, .55, .55)), (11, -1, 2.4), (13.4, 1, 4.4), .08), 'pink', b)
    R_ = lambda x, y, z: tuple((b @ (Vector((x, y, z)) * U)) / U)
    for q in (-1, 1):                                                # pairs, a little out of step: fore and hind half a bound apart
        d = .45 * q; f = ph + d; h = ph + math.pi * .85 + d
        fx, fz = (4.6 + 3.4 * cs(f), max(.4, 2.6 * sn(f))) if run else (4.6, .4) if act == 'sit' else (4.2, 7.2); hx, hz = (-4.4 + 3.8 * cs(h), max(.4, 2.4 * sn(h))) if run else (-2.6, .4)
        k = R_(4.8, q * 2.3, 2.8); C.limb('v', top, k, (fx, q * 2.5, fz), 1.0, .55, 'fur'); C.limb('v', top, (fx, q * 2.5, fz), (fx + 1.3, q * 2.6, max(.35, fz - .2)), .55, .4, 'pink')
        k = R_(-4.4, q * 2.7, 3.2); j = (hx + 1.6, q * 3.1, max(1.6, hz + 1.4)); C.limb('v', top, k, j, 1.5, .9, 'fur'); C.limb('v', top, j, (hx, q * 3.1, hz), .8, .5, 'pink'); C.limb('v', top, (hx, q * 3.1, hz), (hx + 1.9, q * 3.2, max(.35, hz - .1)), .55, .4, 'pink')
    w = 1.0 if run else .5; pts = [R_(-8.0, 0, 4.0)] + [(-9.6 - i * 2.1 - (0 if run else -.5 * i), (1.0 + .2 * i) * w * sn(ph + i * .8) + (0 if run else .9 * i), max(.7, 3.6 - i * .5 + .5 * w * cs(ph + i * .7))) for i in range(6)]
    for i, (a, c) in enumerate(zip(pts, pts[1:])): C.limb('v', top, a, c, round(.80 - i * .10, 2), round(.70 - i * .10, 2), 'pink')
def spider(top, act, t):
    """act: run (eight legs, two sets of four, one stands while the other steps), sit, look (reared, fangs out)."""
    ph = 2 * math.pi * t; sn, cs = math.sin, math.cos; P = lambda k, f, m, M=Matrix(): C.put('v', k, f, m, M, top); run = act == 'run'; up = act == 'look'
    b = Matrix.Translation(Vector((0, 0, (.35 * sn(ph * 2) if run else -.9 if act == 'sit' else 1.2))) * U) @ Matrix.Rotation(-.42 if up else .04 * sn(ph * 2) if run else 0, 4, 'Y')
    P('sp body', lambda: surface(join(.7, ell((-4.4, 0, 6.8), (4.9, 4.1, 4.0)), ell((2.4, 0, 5.2), (3.1, 2.7, 2.2))), (-10, -5, 1), (7, 5, 12), .2), 'chitin', b); P('sp mark', lambda: surface(ell((-5.2, 0, 10.4), (2.3, 1.1, .7)), (-8, -2, 9), (-2, 2, 12), .12), 'burn', b)
    for q in (-1, 1): P(f'sp eye{q}', lambda q=q: surface(ell((5.1, q * 1.0, 5.8), (.6, .55, .6)), (4, -2, 5), (6, 2, 7), .08), 'burn', b); P(f'sp fang{q}', lambda q=q: surface(cap((4.8, q * .8, 4.4), (6.2, q * .6, 2.6), .6, .2), (4, -2, 2), (7, 2, 5.4), .1), 'pale', b)
    for i in range(4):
        for q in (-1, 1):
            a = ph + (i % 2) * math.pi + (math.pi if q > 0 else 0); x = 3.2 - i * 1.8; f = 6.4 - i * 4.0; step = 2.3 * cs(a) if run else 0; lift = max(0, sn(a)) * 2.4 if run else 0
            if up and i == 0: foot, knee = (9.4, q * 4.0, 11.5), (6.6, q * 4.4, 11.0)
            else: foot = (x + f + step, q * 8.6, max(.3, lift)); knee = (x + f * .5 + step * .5, q * 5.6, 9.4 + lift * .5 - (1.2 if act == 'sit' else 0))
            r0 = tuple((b @ (Vector((x, q * 2.0, 5.2)) * U)) / U); C.limb('v', top, r0, knee, .85, .65, 'chitin'); C.limb('v', top, knee, foot, .65, .28, 'chitin')
SHOW = [('run', i / 6) for i in range(6)] + [('sit', 0), ('look', 0)]
for r, (f, ang) in enumerate(((rat, 0), (rat, math.pi), (spider, 0), (spider, math.pi))):
    for i, (act, t) in enumerate(SHOW): f(Matrix.Translation(RIGHT * ((i * W + W / 2 - 4 * W) / PX) + UP * ((2 * HH - r * HH - 24) / PX)) @ Matrix.Rotation(ang, 4, 'Z') @ Matrix.Scale(1.12, 4), act, t)
H.eye(AZ, EL, 8 * W / PX, (0, 0, 0)); kit.picture(8 * W, 4 * HH, os.path.join(sys.argv[1], 'vermin.png'), 2, 32, .7); bpy.ops.render.render(write_still=True); print('ok vermin')
