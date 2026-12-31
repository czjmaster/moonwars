"""THE ROBOTS OF THE CREW AND THE REPAIR BAY'S DRONES (update407, jj 30.12 18:17: „mamy jeszcze … roboty"):
    python3 tools/blender/iso_robots.py <out dir> [aquarius,phoenix,terra,pegasus,drone] [samples 28]     raw
    python3 tools/blender/iso_robots.py pack <dir>                                  art/iso_bot_*.webp, and the two sheets the game paints into js/isodata.js

One model a maker, as js/robots.js has them: HYDRA a barrel on two short legs under a dome, EMBER a wedge on bent legs, BASTION a block on tracks, ZEPHYR
a slim bell that floats on a ring of light. Lower than a man (jj 3.12), on the same sheet of poses (iso_people.py, SHEET), so js/iso.js asks for the same
picture of either. The body is grey with a mask (red: the maker's plates, green: the visor and the lamp on its chest); its trade is a layer over it: a
torch and a pack of tools, a dish and a tablet, a gun for a forearm."""
import sys, os, math, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
MAKERS = ('aquarius', 'phoenix', 'terra', 'pegasus'); TRADES = ('repair', 'operator', 'combat')
if __name__ == '__main__' and sys.argv[1] != 'pack' or __name__ != '__main__':
    import bpy, kit, iso_people as H
    from iso_people import surface, ell, cap, rbox, tor, join, less, both, half, off, U, AZ, EL, SHEET, CELL, COLS, FOOT, L
    from mathutils import Vector, Matrix
    sin, cos, pi = math.sin, math.cos, math.pi
    RIGHT = Vector((cos(AZ), -sin(AZ), 0)); UP = Vector((sin(AZ) * sin(EL), cos(AZ) * sin(EL), cos(EL))); PX = 103.2
    TALL = 1.40; HIP = {'aquarius': 7.6, 'phoenix': 9.0, 'terra': 6.6, 'pegasus': 8.6}; SH = 9.0      # how high its hips are; its shoulders over them

class Bots:
    """A robot is put together where it stands, as a man is; `s.C` keeps every shape once."""
    def __init__(s): s.C = H.People(); s.C.mats['visor'] = kit.metal('L skin', (.62, .62, .62), rough=.25, metallic=0, wear=0, dirt=0, grain=0); s.C.mats['glowring'] = kit.glow('L pierscien', (.35, .80, 1), 1.0, 9.0)
    def bot(s, maker, at, face, act, t):
        C = s.C; A = dict(R=0, L=pi, F=-pi / 2 - .42, B=pi / 2 + .12)[face]; ph = 2 * pi * t; low = act in ('kneel', 'weld', 'snipe', 'snap'); gun = act in ('aim', 'fire', 'snipe', 'snap'); act_ = {'slung': 'lie', 'snipe': 'aim', 'snap': 'fire'}.get(act, act)
        top = Matrix.Translation(at) @ Matrix.Rotation(A, 4, 'Z') @ Matrix.Scale(TALL, 4); hip = HIP[maker]; lean = {'walk': .10, 'work': .10, 'weld': .30, 'kneel': .26, 'fly': .70, 'haul': .16, 'wind': -.10, 'hit': .24, 'block': -.08, 'hurt': -.30, 'fire': -.05}.get(act_, 0); bob = {'walk': abs(sin(ph)) * .7 - .35, 'idle': sin(ph) * .25, 'work': sin(ph) * .15, 'fly': sin(ph) * .5, 'haul': abs(sin(ph)) * .6 - .3}.get(act_, 0)
        if maker == 'pegasus': bob = bob * .4 + (.5 * sin(ph) if act_ in ('walk', 'idle', 'work', 'haul') else 0); lean *= 1.4 if act_ in ('walk', 'haul') else 1
        if maker == 'terra': bob *= .45
        if low: hip -= 2.2
        if act_ == 'lie': top = Matrix.Translation(Vector(at) + Vector((0, 0, 5.0 * U * TALL))) @ Matrix.Rotation(A, 4, 'Z') @ Matrix.Scale(TALL, 4) @ Matrix.Translation(Vector((12, 0, 0)) * U) @ Matrix.Rotation(-pi / 2 + .10, 4, 'Y') @ Matrix.Rotation(.35, 4, 'Z')
        hip += bob; O = Vector((0, 0, hip)); rot = lambda p, a: Vector((p[0] * cos(a) + p[2] * sin(a), p[1], -p[0] * sin(a) + p[2] * cos(a))); Q = lambda *p: rot(p, lean) + O; B = Matrix.Translation(O * U) @ Matrix.Rotation(lean, 4, 'Y'); T = lambda *p: Matrix.Translation(Vector(p) * U)
        P = lambda key, make, mat, M=None, layer='body': C.put(layer, maker[:2] + key if layer == 'body' else key, make, mat, B if M is None else M, top); limb = lambda a, b, r0, r1, mat: C.limb('body', top, a, b, r0, r1, mat)
        # ── what it stands on ──
        if maker == 'terra':
            for q in (-1, 1):
                P('pod', lambda: surface(join(.5, cap((-3.8, 0, 0), (3.8, 0, 0), 2.9), rbox((0, 0, 0), (4.4, 1.7, 2.9), 1.2)), (-7.6, -3.4, -3.4), (7.6, 3.4, 3.4), .24), 'dark', T(0, q * 5.0, 3.1)); P('guard', lambda: surface(rbox((0, 0, 0), (6.4, 2.2, .7), .5), (-7, -3, -1.2), (7, 3, 1.2), .2), 'suit', T(0, q * 5.0, 6.7) if act_ != 'lie' else T(0, q * 5.0, 6.7))
                for i in range(3): P('wheel', lambda: surface(cap((0, -.7, 0), (0, .7, 0), 1.35), (-2, -2.4, -2), (2, 2.4, 2), .16), 'steel', T(-3.9 + i * 3.9, q * 7.0, 2.9))
                n = 10; run = (ph / (2 * pi) if act_ in ('walk', 'haul', 'fly') else 0)
                for i in range(n):                                   # the shoes of the track go round with it
                    u = ((i + run * 2) % n) / n * 22.4; r = 3.1
                    if u < 7.6: x, z, a = 3.8 - u, -r, 0
                    elif u < 11.2: g = (u - 7.6) / 3.6 * pi; x, z, a = -3.8 - r * sin(g), -r * cos(g), g
                    elif u < 18.8: x, z, a = -3.8 + (u - 11.2), r, 0
                    else: g = (u - 18.8) / 3.6 * pi; x, z, a = 3.8 + r * sin(g), r * cos(g), g
                    P('shoe', lambda: surface(rbox((0, 0, 0), (.75, 2.1, .45), .3), (-1.4, -2.6, -1), (1.4, 2.6, 1), .16), 'grey', T(x, q * 5.0, 3.1 + z) @ Matrix.Rotation(a, 4, 'Y'))
            P('waist', lambda: surface(cap((0, 0, -1.4), (0, 0, 2.4), 3.6), (-4, -4, -5.4), (4, 4, 6.4), .24), 'steel')
        elif maker == 'pegasus':
            P('bell', lambda: surface(join(.8, both(ell((0, 0, 1.6), (4.6, 4.8, 6.4)), lambda x, y, z: z - 2.4), cap((0, 0, -4.2), (0, 0, 1), 1.7, 3.0)), (-6, -6, -7.4), (6, 6, 5), .22), 'suit'); P('skirt', lambda: surface(tor((0, 0, -3.0), 4.0, .85), (-5.4, -5.4, -4.4), (5.4, 5.4, -1.6), .16), 'steel'); P('halo', lambda: surface(tor((0, 0, -4.7), 3.0, .62), (-4, -4, -5.8), (4, 4, -3.6), .13), 'glowring')
            for q in (-1, 1): P('vane', lambda: surface(rbox((-3.2, 0, -2.2), (2.0, .45, 1.7), .3), (-6, -1.2, -4.6), (0, 1.2, .4), .14), 'pale', B @ Matrix.Rotation(q * .75, 4, 'Z'))
        else:
            for q in (-1, 1):
                z = ph + (0 if q > 0 else pi); w = 3.1 if maker == 'aquarius' else 3.0; l = HIP[maker] / 2 + .35
                a, k = (sin(z) * .62, max(0, sin(z - 1.1)) * 1.0) if act_ in ('walk', 'haul') else (1.2, 1.5) if low and q > 0 else (-.1, 1.4) if low else (-.6 + .1 * sin(z), .5) if act_ == 'fly' else (.36, .2) if q > 0 and act_ in ('wind', 'hit', 'block', 'hurt', 'aim', 'fire') else (-.34, .16) if act_ in ('wind', 'hit', 'block', 'hurt', 'aim', 'fire') else (.03, .06)
                if maker == 'phoenix': a, k = a + .42, k + .88                                                     # it walks on its toes, the knee ahead
                h = Vector((0, q * w, hip)); kn = h + Vector((sin(a) * l, q * .2, -cos(a) * l)); f = kn + Vector((sin(a - k) * l, 0, -cos(a - k) * l)); fz = max(1.2, f.z); limb(h, kn, 1.9, 1.6, 'dark'); limb(kn, (f.x, f.y, fz), 1.5, 1.2, 'steel'); P('knee', lambda: surface(ell((0, 0, 0), (1.9, 1.7, 1.9)), (-2.4, -2.4, -2.4), (2.4, 2.4, 2.4), .16), 'pale', T(*kn))
                P('foot', (lambda: surface(join(.4, rbox((.5, 0, .2), (3.0, 2.2, 1.0), .8), cap((0, 0, .6), (0, 0, 1.6), 1.6)), (-3.4, -3, -1.4), (4.6, 3, 3.4), .2)) if maker == 'aquarius' else (lambda: surface(join(.4, rbox((1.4, 0, 0), (3.2, 1.5, .7), .5), cap((-1.4, 0, .4), (.4, 0, 1.2), 1.1), cap((1, -1.2, 0), (4.4, -1.9, -.3), .7, .4), cap((1, 1.2, 0), (4.4, 1.9, -.3), .7, .4)), (-3.4, -3, -1.4), (5.6, 3, 2.8), .18)), 'grey', T(f.x, f.y, fz))
            P('pelvis', lambda: surface(rbox((0, 0, 0), (2.6, 3.9, 1.7), 1.2), (-3.4, -5, -2.4), (3.4, 5, 2.4), .22), 'dark')
        # ── its body ──
        if maker == 'aquarius':
            P('barrel', lambda: surface(ell((0, 0, 6.2), (5.3, 5.6, 6.0)), (-6, -6, -.6), (6, 6, 13), .22), 'suit'); P('hoop', lambda: surface(both(off(ell((0, 0, 6.2), (5.3, 5.6, 6.0)), .35), lambda x, y, z: abs(z - 4.0) - .8), (-6.4, -6.6, 2.6), (6.4, 6.6, 5.4), .16), 'steel'); P('hoop2', lambda: surface(both(off(ell((0, 0, 6.2), (5.3, 5.6, 6.0)), .3), lambda x, y, z: abs(z - 9.6) - .45), (-6.4, -6.6, 8.6), (6.4, 6.6, 10.6), .14), 'steel')
            for q in (-1, 1): P('tank', lambda: surface(cap((-5.4, 0, 3.4), (-5.4, 0, 8.6), 1.7), (-7.6, -2.2, 1), (-3.2, 2.2, 11), .18), 'pale', B @ T(0, q * 2.2, 0))
            P('window', lambda: surface(rbox((5.1, 0, 6.8), (.7, 2.0, 1.4), .6), (4, -2.8, 4.8), (6.4, 2.8, 8.8), .14), 'dark'); P('cell', lambda: surface(rbox((5.55, 0, 6.8), (.5, 1.4, .8), .4), (4.6, -2, 5.6), (6.6, 2, 8), .1), 'visor')
        elif maker == 'phoenix':
            P('wedge', lambda: surface(both(rbox((0, 0, 6.0), (4.4, 6.0, 5.6), .8), lambda x, y, z: np.maximum(abs(y) - (3.0 + .34 * z), abs(x) - (2.6 + .20 * z))), (-5, -7, -.4), (5, 7, 12.4), .22), 'suit'); P('ribs', lambda: surface(both(rbox((0, 0, 2.6), (3.9, 4.2, 2.2), .4), lambda x, y, z: .5 - abs(((z * 1.0) % 1.6) - .8)), (-4.6, -5, 0), (4.6, 5, 5.4), .18), 'steel'); P('keel', lambda: surface(rbox((3.8, 0, 7.6), (1.0, 1.0, 3.6), .5), (2.4, -1.6, 3.4), (5.4, 1.6, 11.8), .16), 'steel')
            for q in (-1, 1): P(f'plate{q}', lambda q=q: surface(both(rbox((4.1, q * 2.9, 8.6), (.8, 1.7, 2.2), .4), lambda x, y, z: q * y - 4.6), (2.8, min(q * 1, q * 5.2), 6), (5.4, max(q * 1, q * 5.2), 11.4), .15), 'grey')
            P('cell', lambda: surface(rbox((4.75, 0, 8.0), (.4, .55, 2.2), .3), (4, -1.2, 5.2), (5.6, 1.2, 10.8), .1), 'visor'); P('spine', lambda: surface(join(.3, *[rbox((-4.6, 0, 3.2 + i * 2.2), (1.3, 1.9, .75), .4) for i in range(4)]), (-6.4, -2.6, 1.8), (-2.8, 2.6, 11.2), .18), 'dark')
        elif maker == 'terra':
            P('block', lambda: surface(rbox((0, 0, 7.0), (4.9, 6.0, 4.8), 1.0), (-5.6, -6.8, 1.6), (5.6, 6.8, 12.6), .22), 'suit'); P('front', lambda: surface(rbox((4.7, 0, 7.4), (.8, 4.4, 3.2), .5), (3.4, -5, 3.6), (6, 5, 11.2), .16), 'steel'); P('window', lambda: surface(rbox((5.3, 0, 8.4), (.6, 2.8, 1.1), .3), (4.4, -3.4, 6.8), (6.4, 3.4, 10), .12), 'dark'); P('cell', lambda: surface(rbox((5.7, 0, 8.4), (.45, 2.2, .6), .3), (5, -2.8, 7.4), (6.6, 2.8, 9.4), .1), 'visor')
            for q in (-1, 1): P('pipe', lambda: surface(join(.2, cap((-4.6, 0, 6), (-4.6, 0, 13.6), 1.15), cap((-4.6, 0, 13.2), (-5.4, 0, 14.6), 1.25)), (-7.4, -1.8, 4.4), (-2.8, 1.8, 16.4), .16), 'dark', B @ T(0, q * 3.2, 0)); P('bolts', lambda: surface(join(.05, *[ell((5.3, y, z), (.5, .55, .55)) for y in (-3.6, 3.6) for z in (5.0, 5.0001)]), (4.6, -4.4, 4.2), (6, 4.4, 5.8), .1), 'pale', B)
        else:
            P('chest', lambda: surface(join(.9, ell((0, 0, 7.0), (3.7, 4.2, 5.6)), rbox((0, 0, 9.4), (2.6, 4.6, 1.4), 1.2)), (-4.6, -5.4, .8), (4.6, 5.4, 13.4), .2), 'suit'); P('sash', lambda: surface(both(off(ell((0, 0, 7.0), (3.7, 4.2, 5.6)), .3), lambda x, y, z: abs(z - 5.2 - .5 * y) - .55), (-4.4, -5, 1.6), (4.4, 5, 9), .14), 'pale'); P('cell', lambda: surface(ell((3.6, 0, 8.2), (.7, 1.3, 1.3)), (2.6, -1.8, 6.4), (4.8, 1.8, 10), .1), 'visor'); P('fin', lambda: surface(rbox((-4.0, 0, 8.0), (1.6, .5, 3.6), .4), (-6.2, -1.2, 3.8), (-1.8, 1.2, 12.2), .16), 'pale')
        # ── its head ──
        nod = {'work': .16, 'weld': .26, 'kneel': .22, 'hurt': -.3, 'fly': -.62, 'hit': .06, 'block': .1, 'haul': .1}.get(act_, 0); hz = dict(aquarius=12.0, phoenix=12.4, terra=12.2, pegasus=13.0)[maker]; Hm = B @ T(0, 0, hz) @ Matrix.Rotation(nod, 4, 'Y')
        if maker == 'aquarius':
            P('dome', lambda: surface(both(ell((0, 0, .4), (5.0, 5.0, 5.0)), lambda x, y, z: -z), (-5.6, -5.6, -.4), (5.6, 5.6, 6), .2), 'suit', Hm); P('brim', lambda: surface(tor((0, 0, .1), 4.8, .7), (-6, -6, -1), (6, 6, 1.2), .16), 'steel', Hm); P('visor', lambda: surface(both(both(off(ell((0, 0, .4), (5.0, 5.0, 5.0)), .35), lambda x, y, z: abs(z - 2.2) - .95), lambda x, y, z: 1.6 + .02 * y - x), (.8, -5.6, .8), (6, 5.6, 3.8), .13), 'visor', Hm); P('knob', lambda: surface(join(.2, cap((0, 0, 5.0), (0, 0, 6.6), .5), ell((0, 0, 7.0), (.95, .95, .95))), (-1.4, -1.4, 4.4), (1.4, 1.4, 8.4), .12), 'pale', Hm)
        elif maker == 'phoenix':
            P('skull', lambda: surface(both(rbox((.8, 0, 2.6), (5.0, 3.6, 2.8), .6), lambda x, y, z: np.maximum(z - (5.2 - .34 * (x + 2)), np.maximum(-z + .1 * x * 0 + .2, abs(y) - (3.8 - .22 * (x + 2))))), (-4.8, -4.4, -.4), (6.6, 4.4, 6), .2), 'suit', Hm); P('visor', lambda: surface(both(both(rbox((.8, 0, 2.6), (5.3, 3.9, 3.0), .5), lambda x, y, z: np.maximum(abs(z - 2.5) - .55, abs(y) - (4.1 - .22 * (x + 2)))), lambda x, y, z: 1.2 - x), (1, -4.4, 1.4), (6.8, 4.4, 3.6), .12), 'visor', Hm); P('jaw', lambda: surface(rbox((1.6, 0, .4), (3.2, 2.2, .8), .4), (-2, -3, -.8), (5.4, 3, 1.6), .16), 'dark', Hm); P('crest', lambda: surface(rbox((-1.4, 0, 5.2), (2.6, .6, .7), .4), (-4.6, -1.4, 4), (2, 1.4, 6.4), .14), 'steel', Hm)
        elif maker == 'terra':
            P('cap', lambda: surface(rbox((.2, 0, 2.7), (4.0, 4.4, 2.3), .8), (-4.4, -5, 0), (4.8, 5, 5.6), .2), 'suit', Hm); P('neck', lambda: surface(cap((0, 0, -.8), (0, 0, .8), 3.0), (-3.6, -3.6, -4.4), (3.6, 3.6, 4.4), .2), 'dark', Hm); P('slot', lambda: surface(rbox((3.9, 0, 2.8), (.8, 3.6, 1.0), .3), (2.6, -4.2, 1.4), (5.2, 4.2, 4.2), .14), 'dark', Hm)
            for q in (-1, 1): P('visor', lambda: surface(ell((4.6, 0, 2.8), (.6, 1.25, .8)), (3.6, -1.8, 1.6), (5.6, 1.8, 4), .1), 'visor', Hm @ T(0, q * 1.75, 0))
            P('lamp', lambda: surface(join(.1, cap((-1, 0, 4.6), (-1, 0, 5.8), 1.3)), (-2.8, -1.8, 3), (.8, 1.8, 7.4), .14), 'gold', Hm)
        else:
            P('neck', lambda: surface(cap((0, 0, -1.4), (0, 0, 1.4), 1.0), (-1.4, -1.4, -2.8), (1.4, 1.4, 2.8), .14), 'dark', Hm); P('head', lambda: surface(ell((.4, 0, 4.0), (4.1, 3.7, 3.0)), (-4.4, -4.4, .4), (5.2, 4.4, 7.6), .18), 'suit', Hm); P('visor', lambda: surface(both(off(ell((.4, 0, 4.0), (4.1, 3.7, 3.0)), .3), lambda x, y, z: np.maximum(1.0 - x, np.hypot(y / 2.7, (z - 4.0) / 1.5) - 1)), (.6, -3.6, 1.8), (5.4, 3.6, 6.2), .12), 'visor', Hm); P('mast', lambda: surface(join(.15, cap((-1, 0, 6.6), (-1.4, 0, 11.6), .5, .32), ell((-1.4, 0, 12.0), (.8, .8, .8))), (-2.8, -1.4, 5.6), (.4, 1.4, 13.2), .12), 'pale', Hm)
        # ── its arms, the same on all four: what they hold is a layer of its own ──
        hands = {}; w = dict(aquarius=6.2, phoenix=6.6, terra=7.2, pegasus=5.4)[maker]
        for q in (-1, 1):
            z = ph + (0 if q > 0 else pi); sh = Q(0, q * w, SH); inn = 0
            if act_ == 'walk': a, e = -sin(z) * .5, .55
            elif act_ == 'work': a, e, inn = .85 + .18 * sin(ph + q), .8 + .3 * sin(ph * 2 + q * 1.6), 1.0
            elif gun: a, e, inn = (1.45, .08, .3) if q < 0 else (.9, .9, 2.2)
            elif act_ == 'haul': a, e, inn = 1.1, 1.3, 1.6
            elif act_ == 'wind': a, e, inn = (-.9, 1.7, 0) if q < 0 else (.9, 1.4, 1.4)
            elif act_ == 'hit': a, e, inn = (1.62, -.05, 1.6) if q < 0 else (.4, 1.7, .8)
            elif act_ == 'block': a, e, inn = (1.2, 1.6, 2.2) if q < 0 else (1.0, 1.65, 2.0)
            elif act_ == 'hurt': a, e = (.5, .7) if q < 0 else (-.4, .9)
            elif act_ == 'fly': a, e = 1.4 + .1 * sin(z), .3
            elif low: a, e, inn = (.95 + .08 * sin(ph), .75, 1.2) if q < 0 else (1.0, .55, 1.8)
            elif act_ == 'lie': a, e = .2 * q + .15, .3
            else: a, e = .06, .34
            a -= lean * .6 if act_ != 'fly' else 0; el = sh + Vector((sin(a) * 4.5, q * .4, -cos(a) * 4.5)); hd = el + Vector((sin(a + e) * 4.7, -q * inn, -cos(a + e) * 4.7)); hands[q] = (hd, a + e); aim_ = (hd - el).to_track_quat('Z', 'Y').to_matrix().to_4x4()
            P('pad' + ('' if maker != 'terra' else 'b'), (lambda: surface(rbox((0, 0, .4), (2.4, 2.0, 2.2), .8), (-3, -3, -2.4), (3, 3, 3.2), .2)) if maker == 'terra' else (lambda: surface(ell((0, 0, .3), (2.3, 2.0, 2.1)), (-3, -3, -2.4), (3, 3, 3), .2)), 'suit', T(*sh)); limb(sh, el, 1.3, 1.15, 'dark'); P('elbow', lambda: surface(ell((0, 0, 0), (1.55, 1.55, 1.55)), (-2, -2, -2), (2, 2, 2), .16), 'steel', T(*el)); limb(el, hd, 1.35, 1.5, 'grey')
            P('claw', lambda: surface(join(.2, ell((0, 0, .2), (1.4, 1.5, 1.1)), *[cap((0, y, .4), (0, y * 1.7, 2.6), .55, .3) for y in (-1.1, 1.1)]), (-2, -3, -1.4), (2, 3, 3.4), .14), 'steel', T(*hd) @ aim_)
        # ── its trade ──
        hd, a = hands[-1]; K = T(*hd) @ Matrix.Rotation(-(a - pi / 2) if not gun else 0, 4, 'Y')
        P('torch', lambda: surface(join(.25, cap((-.6, 0, 0), (3.4, 0, 0), .85), cap((3.4, 0, 0), (6.0, 0, -.7), .55, .36), rbox((1.2, 0, -1.2), (.7, .6, 1.0), .3)), (-2, -1.4, -2.8), (7.2, 1.4, 1.6), .14), 'gold', K, 'repair'); P('kit', lambda: surface(join(.2, rbox((-6.8, 0, 6.6), (1.7, 3.2, 2.6), .5), cap((-7.4, -1.6, 9), (-7.4, -1.6, 11.6), .5), cap((-7.4, 1.4, 9), (-7.8, 1.4, 12.4), .6)), (-9.6, -4, 3.2), (-4.6, 4, 13.6), .2), 'gold', B, 'repair')
        P('dish', lambda: surface(both(both(ell((0, 0, 0), (2.6, 2.6, 2.6)), lambda x, y, z: -ell((0, 0, 0), (2.0, 2.0, 2.0))(x, y, z)), lambda x, y, z: .5 - x), (0, -3, -3), (3, 3, 3), .13), 'pale', Hm @ T(-1.2, -3.2, 5.6) @ Matrix.Rotation(-.5, 4, 'Y'), 'operator'); P('dishrod', lambda: surface(cap((-1.2, -3.0, 2.4), (.2, -3.2, 5.4), .45), (-2.2, -4.2, 1.4), (1.4, -2, 6.6), .12), 'steel', Hm, 'operator')
        h2, a2 = hands[1]; P('tablet', lambda: surface(rbox((1.4, 0, 1.2), (.4, 2.6, 1.9), .3), (.4, -3.4, -1.2), (2.6, 3.4, 3.8), .13), 'dark', T(*h2) @ Matrix.Rotation(-.35, 4, 'Y'), 'operator'); P('tabletlit', lambda: surface(rbox((1.85, 0, 1.2), (.25, 2.1, 1.4), .2), (1.2, -2.8, -.6), (2.6, 2.8, 3.2), .1), 'lamp', T(*h2) @ Matrix.Rotation(-.35, 4, 'Y'), 'operator')
        G = T(*hd) @ Matrix.Rotation(0 if act_ == 'aim' else -.12 if act_ == 'fire' else -(a - pi / 2) * .8, 4, 'Y')
        P('gunbody', lambda: surface(join(.3, rbox((.6, 0, .6), (3.0, 1.35, 1.5), .5), cap((3.4, 0, .9), (9.4, 0, .9), .95), cap((8.4, 0, .9), (10.2, 0, .9), 1.35), cap((2.2, 0, -.9), (6.8, 0, -.6), .7)), (-3.4, -2.2, -2.4), (12, 2.2, 3.4), .17), 'dark', G, 'combat'); P('guncell', lambda: surface(rbox((.8, 0, 1.5), (1.7, 1.5, .5), .3), (-1.6, -2, .6), (3, 2, 2.6), .12), 'eye', G, 'combat'); P('shield', lambda: surface(rbox((.6, 0, .8), (2.7, .8, 2.7), .7), (-3, -2, -3), (4, 2, 4.4), .18), 'steel', T(*Q(0, -w - 1.6, SH)), 'combat')

def drones(C):
    """The repair bay's: four rotors on a squat green hull; four pictures of the rotors going round, and one with them still."""
    for i in range(5):
        top = Matrix.Translation(RIGHT * ((i * 48 + 24 - 120) / PX) + UP * (0 / PX)) @ Matrix.Rotation(-.5, 4, 'Z') @ Matrix.Scale(.92, 4); P = lambda k, f, m, M=Matrix(): C.put('drone', 'dr ' + k, f, m, M, top); T = lambda *p: Matrix.Translation(Vector(p) * U)
        P('hull', lambda: surface(ell((0, 0, 0), (4.6, 4.2, 2.9)), (-5.4, -5, -3.6), (5.4, 5, 3.6), .18), 'suit'); P('belt', lambda: surface(tor((0, 0, -.6), 4.4, .55), (-5.6, -5.6, -1.6), (5.6, 5.6, .6), .14), 'steel'); P('eye', lambda: surface(ell((3.9, 0, -.2), (1.2, 1.4, 1.4)), (2.4, -2, -2), (5.4, 2, 1.6), .1), 'visor'); P('lamp', lambda: surface(ell((-.4, 0, 2.8), (1.2, 1.2, .8)), (-2, -2, 1.6), (1.2, 2, 4), .1), 'lamp'); P('arm', lambda: surface(join(.2, cap((.8, 0, -2.2), (2.6, 0, -4.4), .5), cap((2.6, 0, -4.4), (4.0, 0, -5.0), .4, .3)), (-.4, -1, -6), (5, 1, -1), .12), 'pale')
        for k in range(4):
            a = pi / 4 + k * pi / 2; x, y = cos(a) * 7.0, sin(a) * 7.0; C.limb('drone', top, (cos(a) * 3.4, sin(a) * 3.4, .4), (x, y, 1.0), .75, .7, 'grey'); P('pod', lambda: surface(cap((0, 0, 0), (0, 0, 1.6), 1.15), (-1.8, -1.8, -1.6), (1.8, 1.8, 3.4), .14), 'dark', T(x, y, .6)); P('ring', lambda: surface(tor((0, 0, 0), 3.5, .32), (-4.4, -4.4, -.8), (4.4, 4.4, .8), .1), 'steel', T(x, y, 2.4))
            for b in (0, 1): P('blade', lambda: surface(rbox((0, 0, 0), (3.1, .55, .14), .13), (-3.6, -1, -.5), (3.6, 1, .5), .09), 'pale', T(x, y, 2.6) @ Matrix.Rotation((i % 4) * pi / 8 + k * .4 + b * pi / 2, 4, 'Z'))

def main():
    global np
    import numpy as np
    out = os.path.abspath(sys.argv[1]); who = [q for q in (sys.argv[2] if len(sys.argv) > 2 else '').split(',') if q] or [*MAKERS, 'drone']; ns = int(sys.argv[3]) if len(sys.argv) > 3 else 28; os.makedirs(out, exist_ok=True)
    for m in who:
        kit.reset(); kit.COL.clear(); kit.light(); H.RES[0] = 1.7; S = Bots(); look = os.environ.get('LOOK')
        if m == 'drone': H.RES[0] = 1.0; kit.coll('drone'); drones(S.C); H.eye(AZ, EL, 240 / PX, (0, 0, 0)); size = (240, 40)
        else:
            [kit.coll(c) for c in ('body', *TRADES)]; poses = SHEET if not look else [SHEET[i] for i in (0, 2, 8, 16, 20, 22, 32, 36, 40, 44, 24, 25, 48, 26, 27, 64)]; rows = math.ceil(len(poses) / COLS)
            for i, (f, a, t) in enumerate(poses): S.bot(m, RIGHT * (((i % COLS + .5) * CELL - COLS * CELL / 2) / PX) + UP * ((rows * CELL / 2 - (i // COLS) * CELL - FOOT) / PX), f, a, t)
            H.eye(AZ, EL, max(COLS, rows) * CELL / PX, (0, 0, 0)); size = (COLS * CELL, rows * CELL)
        for name in ('body', 'mask', 'depth', *TRADES) if m != 'drone' else ('drone', 'mask'):
            lc = bpy.context.view_layer.layer_collection.children; base = 'drone' if m == 'drone' else 'body' if name in ('mask', 'depth') else name; hold = [] if base in ('body', 'drone') else ['body']
            for c in lc: c.exclude = c.name not in (base, *hold); c.holdout = c.name in hold
            kit.picture(*size, os.path.join(out, f'{m}_{name}.png'), 2, ns if name in ('body', 'drone') else 12, 0); bpy.context.scene.render.use_freestyle = False; sw = []
            if name in ('mask', 'depth'):
                far_ = H.depthmat() if name == 'depth' else None; col = {'L suit': (1, 0, 0), 'L skin': (0, 1, 0)}
                for q in list(bpy.data.materials):
                    if not q.name.startswith('L '): continue
                    f = far_ or H.flatmat(q.name, col.get(q.name, (0, 0, 0)))
                    for me in bpy.data.meshes:
                        for i, z in enumerate(me.materials):
                            if z is q: sw.append((me, i, q)); me.materials[i] = f
                    for o in bpy.data.objects:
                        for z in o.material_slots:
                            if z.link == 'OBJECT' and z.material is q: sw.append((z, None, q)); z.material = f
            bpy.ops.render.render(write_still=True)
            for a, i, q in sw:
                if i is None: a.material = q
                else: a.materials[i] = q
            print('ok', m, name, flush=True)

def pack(d):
    """The body and its mask go into js/isodata.js (they are painted pixel by pixel), the trades into art/."""
    import io, base64, numpy as np
    from PIL import Image, ImageFilter
    ART = os.path.join(HERE, '..', '..', 'art'); JS = os.path.join(HERE, '..', '..', 'js', 'isodata.js'); src = open(JS, encoding='utf-8').read(); P = lambda n: os.path.join(d, n + '.png')
    def cut(key):
        k = next(q for q in (key + ': ', key + ':') if q in src); a = src.index(k) + len(k); a += len(src[a:]) - len(src[a:].lstrip()); v, e = json.JSONDecoder().raw_decode(src[a:]); return a, a + e, v
    def half(p, sharp=45):
        a = np.array(Image.open(p).convert('RGBA')).astype(np.float32) / 255; h, w = a.shape[0] // 2, a.shape[1] // 2; a[..., :3] *= a[..., 3:]; ch = [np.array(Image.fromarray(a[..., i]).resize((w, h), Image.LANCZOS)) for i in range(4)]; al = np.clip(ch[3], 0, 1); rgb = np.clip(np.stack(ch[:3], -1) / np.maximum(al, 1e-3)[..., None], 0, 1); im = Image.fromarray((rgb * 255 + .5).astype(np.uint8)); return np.array(im.filter(ImageFilter.UnsharpMask(radius=.9, percent=sharp, threshold=0)) if sharp else im), al
    def inked(p, r=.7, sharp=45): rgb, al = half(p, sharp); rgb = rgb.astype(np.float32); inner = np.array(Image.fromarray((al * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32) / 255; rgb *= (1 - .80 * (np.clip((.86 - inner) / .45, 0, 1) * (al > .3)))[..., None]; return rgb.clip(0, 255), np.where(al < .04, 0, al)
    def steps(p, near=.014, far=.028):
        a = np.array(Image.open(p).convert('RGBA')).astype(np.float32) / 255; d_ = np.where(a[..., 0] <= .04045, a[..., 0] / 12.92, ((a[..., 0] + .055) / 1.055) ** 2.4); al = a[..., 3]; q = np.where(al > .5, d_, 9); m = np.minimum.reduce([np.roll(q, s, (0, 1)) for s in ((2, 0), (-2, 0), (0, 2), (0, -2), (1, 1), (-1, -1), (1, -1), (-1, 1))]); e = np.clip((q - m - near) / (far - near), 0, 1) * (al > .5); return np.array(Image.fromarray((e * 255).astype(np.uint8)).resize((e.shape[1] // 2, e.shape[0] // 2), Image.LANCZOS)).astype(np.float32) / 255
    def uri(rgb, al, **k): b = io.BytesIO(); Image.fromarray(np.dstack([rgb.astype(np.uint8), (al * 255 + .5).astype(np.uint8)]), 'RGBA').save(b, 'WEBP', method=6, **k); return 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
    a, e, crew = cut('crew'); greys = crew['greys']; S = cut('sheet')[2]
    for m in MAKERS:
        if not os.path.exists(P(m + '_body')): continue
        rgb, al = inked(P(m + '_body')); rgb *= (1 - .78 * steps(P(m + '_depth')))[..., None]; mk, ma = half(P(m + '_mask'), 0); S['b_' + m] = uri(rgb, al, quality=90, exact=False); S[f'b_{m}_mask'] = uri(mk, ma, lossless=True)
        raw, ra = half(P(m + '_body'), 0)
        for c, k in ((0, 'suit'), (1, 'visor')): greys[f'b_{m}_{k}'] = int(np.percentile(raw[..., 1][(mk[..., c] > 240) & (ra > .98)], 62))
        for k in TRADES: rgb, al = inked(P(f'{m}_{k}')); Image.fromarray(np.dstack([rgb.astype(np.uint8), (al * 255).astype(np.uint8)]), 'RGBA').save(os.path.join(ART, f'iso_bot_{m}_{k}.webp'), quality=88, method=6)
        print(m, len(S['b_' + m]) // 1024, 'KB', {k: v for k, v in greys.items() if m in k})
    if os.path.exists(P('drone_drone')):
        rgb, al = inked(P('drone_drone')); mk, _ = half(P('drone_mask'), 0); w = np.array([79, 209, 118]) / 190.; r_ = (mk[..., :1] / 255.); lum = rgb[..., 1:2] / np.percentile(rgb[..., 1][(mk[..., 0] > 240)], 62); rgb = rgb * (1 - r_) + np.clip(lum * np.array([79, 209, 118]), 0, 255) * r_; g = mk[..., 1:2] / 255.; rgb = rgb * (1 - g) + np.array([190, 255, 205]) * g
        Image.fromarray(np.dstack([rgb.clip(0, 255).astype(np.uint8), (al * 255).astype(np.uint8)]), 'RGBA').save(os.path.join(ART, 'iso_drone.webp'), quality=92, method=6)
    J = lambda q: json.dumps(q, separators=(',', ':')); a, e, _ = cut('crew'); src2 = src[:a] + J(crew) + src[e:]; k = next(q for q in ('  sheet: ', '  sheet:') if q in src2); a = src2.index(k) + len(k); _, e = json.JSONDecoder().raw_decode(src2[a:]); open(JS, 'w', encoding='utf-8').write(src2[:a] + J(S) + src2[a + e:])
if __name__ == '__main__': pack(sys.argv[2]) if sys.argv[1] == 'pack' else main()
