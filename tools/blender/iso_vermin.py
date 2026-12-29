"""WHAT LIVES IN HER DUCTS, in view B (update398): python3 tools/blender/iso_vermin.py <out dir> -> vermin.png: a rat (row 1 to the
right, row 2 to the left) and a spider (rows 3, 4), four steps of a run each; 48 x 32 px of the game a picture. Shapes and light as
iso_people.py."""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
import bpy, kit, iso_people as H
from iso_people import surface, ell, cap, join, U, AZ, EL
from mathutils import Vector, Matrix
kit.reset(); kit.COL.clear(); kit.light(); H.RES[0] = 1.0
C = H.People(); C.mats['fur'] = kit.metal('L fur', (.22, .19, .17), worn=(.4, .35, .3), rough=.8, metallic=0, wear=.2, dirt=.3, grain=.3); C.mats['pink'] = kit.metal('L pink', (.55, .28, .25), rough=.6, metallic=0, wear=.1, dirt=.2); C.mats['chitin'] = kit.metal('L chitin', (.09, .05, .10), worn=(.5, .3, .5), rough=.3, metallic=.2, wear=.4, dirt=.2); C.mats['burn'] = kit.glow('L burn', (1, .25, .05), 1.3, 6)
W, HH, PX = 48, 32, 103.2; RIGHT = Vector((math.cos(AZ), -math.sin(AZ), 0)); UP = Vector((math.sin(AZ) * math.sin(EL), math.cos(AZ) * math.sin(EL), math.cos(EL)))
def rat(top, t):
    ph = 2 * math.pi * t; sn = math.sin; P = lambda k, f, m, M=Matrix(): C.put('v', k, f, m, M, top); b = Matrix.Translation(Vector((0, 0, .5 * abs(sn(ph)))) * U) @ Matrix.Rotation(.10 * sn(ph), 4, 'Y')
    P('rat body', lambda: surface(join(2.4, ell((-2.4, 0, 4.2), (5.4, 3.3, 3.5)), ell((3.2, 0, 3.9), (3.6, 2.6, 2.7)), ell((7.2, 0, 4.4), (2.9, 2.0, 2.0)), cap((9.0, 0, 4.0), (11.2, 0, 3.4), 1.1, .6)), (-9, -5, -1), (13, 5, 9), .2), 'fur', b)
    for q in (-1, 1): P(f'ear{q}', lambda q=q: surface(ell((5.8, q * 1.7, 6.6), (.6, 1.3, 1.5)), (4, -4, 4), (8, 4, 9), .12), 'pink', b); P(f'eye{q}', lambda q=q: surface(ell((9.0, q * 1.35, 4.9), (.55, .5, .6)), (8, -3, 4), (10, 3, 6), .08), 'burn', b)
    P('nose', lambda: surface(ell((11.9, 0, 3.4), (.55, .5, .5)), (11, -1, 2.6), (13, 1, 4.2), .08), 'pink', b)
    for i, (x, q) in enumerate(((4.4, -1), (4.4, 1), (-4.6, 1), (-4.6, -1))): a = ph + i * math.pi / 2; C.limb('v', top, (x, q * 2.2, 2.6), (x + 2.6 * sn(a), q * 2.4, max(.4, .7 * math.cos(a))), 1.0, .6, 'pink')
    pts = [(-7.2 - i * 2.0, 1.3 * sn(ph + i * .9), 3.6 + .5 * i * .5 + .5 * sn(ph + i)) for i in range(6)]
    for i, (a, c) in enumerate(zip(pts, pts[1:])): C.limb('v', top, a, c, round(.72 - i * .10, 2), round(.62 - i * .10, 2), 'pink')
def spider(top, t):
    ph = 2 * math.pi * t; sn = math.sin; P = lambda k, f, m, M=Matrix(): C.put('v', k, f, m, M, top); b = Matrix.Translation(Vector((0, 0, .3 * sn(ph * 2))) * U)
    P('sp body', lambda: surface(join(.7, ell((-4.2, 0, 6.6), (4.6, 3.9, 3.8)), ell((2.4, 0, 5.2), (3.0, 2.6, 2.1))), (-10, -5, 1), (7, 5, 12), .2), 'chitin', b); P('sp mark', lambda: surface(ell((-5.0, 0, 10.0), (2.1, 1.0, .7)), (-8, -2, 9), (-2, 2, 11), .12), 'burn', b)
    for q in (-1, 1): P(f'sp eye{q}', lambda q=q: surface(ell((5.0, q * 1.0, 5.8), (.6, .55, .6)), (4, -2, 5), (6, 2, 7), .08), 'burn', b)
    for i in range(4):
        for q in (-1, 1): a = ph + i * 1.57 + (math.pi if q > 0 else 0); x = 3.4 - i * 1.9; f = 5.4 - i * 3.7; k = (x + f * .45, q * 5.2, 9.0 + .5 * sn(a)); C.limb('v', top, (x, q * 2.0, 5.2), k, .75, .6, 'chitin'); C.limb('v', top, k, (x + f + 1.6 * sn(a), q * 8.0, max(.3, .9 * math.cos(a))), .6, .3, 'chitin')
for r, (f, ang) in enumerate(((rat, 0), (rat, math.pi), (spider, 0), (spider, math.pi))):
    for i in range(4): f(Matrix.Translation(RIGHT * ((i * W + W / 2 - 2 * W) / PX) + UP * ((2 * HH - r * HH - 26) / PX)) @ Matrix.Rotation(ang, 4, 'Z') @ Matrix.Scale(1.12, 4), i / 4)
H.eye(AZ, EL, 4 * W / PX, (0, 0, 0)); kit.picture(4 * W, 4 * HH, os.path.join(sys.argv[1], 'vermin.png'), 2, 32, 1.1); bpy.ops.render.render(write_still=True); print('ok vermin')
