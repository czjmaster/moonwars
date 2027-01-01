"""THE GUNS ON THE ROOFS, EACH KIND ITS OWN (update407, jj 30.12 18:17: „broń bardziej jako lasery … ogólnie więcej detali"): until now every weapon in the 3D
fight wore the same two barrels. Nine kinds after their side views (art/gun_<kind>_<house>.png), in the metals of the house whose hull they stand on.
    HOUSE=terra python3 tools/blender/iso_guns.py <dir> [kinds,… or ""] [samples 26]      raw: <dir>/<house>_<kind>_f.png (pointing ahead), _b.png (back)
    python3 tools/blender/iso_guns.py pack <dir>                                           art/iso_guns_<house>.webp + `guns` in js/isodata.js
A gun is built about its socket: x = 0 its middle, its muzzle ahead; y = 0 the height the old barrels lay at; the sockets of every hull but Bastet's stand at
depth -4, and so does the turret: the picture's middle is that point, and about it she turns to point back."""
import sys, os, math, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
HOUSES = ('terra', 'aquarius', 'pegasus', 'phoenix'); CW, CH, PX, CX = 252, 176, 103.2, 450
KINDS = ('laser_basic', 'laser_burst', 'laser_heavy', 'ion_basic', 'cannon_basic', 'flak_basic', 'missile_basic', 'torpedo_launcher', 'beam_basic')
MUZZLE = dict(laser_basic=(86, 0, 0), laser_burst=(90, 0, 9.5), laser_heavy=(93, 0, 0), ion_basic=(90, 0, 0), cannon_basic=(90, 0, 0), flak_basic=(87, 0, 6.2), missile_basic=(92, 0, 11.4), torpedo_launcher=(88, -5, 0), beam_basic=(80, 0, 0))      # how far ahead and how high the shot leaves it, and how far to each side the barrels lie
BODY = {'terra': ([(-27, 12), (-24, -4), (-8, -12), (12, -12), (26, -4), (28, 8), (22, 12)], [(-16, 8), (-12, -6), (8, -6), (16, 2), (16, 8)], ('JASNA', 'STAL'), 'POMAR'),
        'phoenix': ([(-27, 12), (-32, 0), (-26, -8), (-8, -13), (12, -12), (30, -2), (28, 8), (22, 12)], [(-16, 8), (-12, -6), (8, -6), (16, 2), (16, 8)], ('JASNA', 'POMAR'), 'POMAR'),
        'aquarius': ([(-28, 10), (-27, -3), (-16, -13), (10, -13), (26, -4), (28, 8), (22, 12), (-22, 12)], [(-17, 8), (-13, -7), (8, -7), (17, 2), (17, 8)], ('JASNA', 'STAL'), 'POMAR'),
        'pegasus': ([(-28, 11), (-29, -2), (-18, -13), (10, -14), (27, -5), (29, 7), (22, 12), (-20, 12)], [(-17, 8), (-13, -8), (8, -8), (17, 1), (17, 8)], ('JASNA', 'SZARA'), 'POMAR')}
def build(kind, house, cx):
    import kit
    from iso_house import N, Q, prism, box, beam, tube, ring, lathe, bolt, coll, pipe, cham
    G = dict(where='DZIALO'); D0 = -4; M = Q.M
    if 'LASER' not in M: M['LASER'] = kit.glow('Laser', (1.0, .035, .05), 1.35, 10.0); M['JON'] = kit.glow('Jon', (.16, .30, 1.0), 1.45, 12.0); M['ZAR'] = kit.glow('Zar', (1.0, .33, .03), 1.3, 12.0); M['ZOLTA'] = kit.glow('Zolta', (1.0, .68, .10), 1.3, 10.0); M['MORSKA'] = kit.glow('Morska', (.05, .85, .75), 1.2, 9.0); M['POCISK'] = kit.metal('Pocisk', (.52, .50, .46), worn=(.7, .68, .62), rough=.42, metallic=.15, wear=.5, dirt=.45, grain=.12); M['CZUB'] = kit.metal('Czubek', (.62, .13, .012), worn=(.8, .4, .2), rough=.38, metallic=.1, wear=.35, dirt=.35, grain=.1); M['MOSIADZ'] = kit.metal('Luska', (.50, .27, .06), worn=(.85, .6, .3), rough=.3, metallic=.85, wear=.6, dirt=.4, grain=.1)
    T = lambda x0, x1, r, m, y=0, d=0, n=36, bev=.8, r2=None: tube((cx + x0, y, D0 + d), (cx + x1, y, D0 + d), r, m, r2=r2, n=n, bev=bev, **G)      # a barrel's piece along her
    X = lambda x0, x1, y0, y1, d0, d1, m, bev=.8: box(cx + x0, y0, cx + x1, y1, D0 + d0, D0 + d1, m, bev, **G)
    S = lambda pts, d0, d1, m, bev=1: prism([(cx + x, y) for x, y in pts], D0 + d0, D0 + d1, m, bev, **G)
    L = lambda prof, m, y=0, d=0, n=48, cap=True: lathe(y, D0 + d, [(cx + x, r) for x, r in prof], m, n, where='DZIALO', cap=cap)
    # ── the turret: a foot in the socket, a body in her house's outline ──
    outline, waist, (a, b), stripe = BODY[house]; big = {'cannon_basic': 1.10, 'missile_basic': 1.06, 'torpedo_launcher': 1.08, 'laser_heavy': 1.08}.get(kind, 1.0); k = lambda pts: [(x * big, 12 + (y - 12) * big) for x, y in pts]
    T_ = lambda y0, y1, r, m, n=48, bev=2: tube((cx, y0, D0), (cx, y1, D0), r, m, n=n, bev=bev, **G)
    T_(18.8, 14.5, 27, N.STAL, 24, 1.4);      # (update411, jj 1.01: „działa nie leżą dobrze w gniazdach” — no foot any more: it hung out over the near lip of the ring it should stand in)
    [X(math.cos(q) * 27 - 1.6, math.cos(q) * 27 + 1.6, 14, 20, math.sin(q) * 27 - 1.6, math.sin(q) * 27 + 1.6, N.JASNA, .5) for q in [i * math.pi / 6 + .26 for i in range(12)]]; T_(15, 11, 22, N.STAL, bev=1.4)
    S(k(outline), -14 * big, 14 * big, M[a], 2.6); S(k(waist), -17 * big, 17 * big, M[b], 1.6); S(k([(-24, 3.6), (24, 3.6), (25, 6.4), (-25, 6.4)]), -15 * big, 15 * big, M[stripe], .7)      # a band of the house's colour
    X(-15, 6, -12 * big - 3, -11 * big, -8, 8, N.STAL, 1.2); [X(-12 + i * 5, -10 + i * 5, -12 * big - 4, -12 * big - 2.4, -6, 6, N.CIEMNA, .3) for i in range(4)]; X(-27 * big, -22 * big, -2, 8, -9, 9, N.CIEMNA, 1); [X(-28.6 * big, -26 * big, -.4 + i * 3, 1 + i * 3, -7, 7, N.JASNA, .3) for i in range(3)]      # a plate on its back, the cooler behind
    for s in (-1, 1):
        q = lambda u, v: (min(s * u, s * v) * big, max(s * u, s * v) * big); S(cham(-11, -3.6, 9, 2.6, 1.6), *q(16.6, 18.2), N.CIEMNA, .5); [S([(x, 1.6), (x + 3, -2.6), (x + 4.8, -2.6), (x + 1.8, 1.6)], *q(17.8, 18.9), N.LAMPA, .25) for x in (-9.4, -4.4, .6)]      # her lit slits
        for x, y in ((-13, 6), (13, 6)): o = bolt(cx + x, y, D0 + s * 17.4 * big, N.JASNA, 1.4); [c.objects.unlink(o) for c in list(o.users_collection)]; coll('DZIALO').objects.link(o)
    # ── what makes it the gun it is ──
    HEAD = {o.name for o in kit.bpy.data.objects}                       # …from here on what slides back when it fires (update411: the turret stands still)
    if kind == 'laser_basic':
        T(20, 46, 6.4, N.CIEMNA); [T(27 + i * 4.4, 29.6 + i * 4.4, 9.2 - i * .4, N.JASNA, n=40, bev=.6) for i in range(4)]; T(44, 76, 6.6, N.STAL, n=8, r2=5.2); T(56, 59, 7.4, N.JASNA, n=8, bev=.5); X(46, 74, -7.4, -4.6, -1.8, 1.8, M[stripe], .5); T(74, 84, 7.8, N.JASNA, n=8, bev=1.4); T(78, 80, 8.4, N.CIEMNA, n=8, bev=.4); T(82, 86, 4.8, N.LASER, n=8, bev=.6); [X(48, 72, -1.2, 1.2, s * 6.2 - .8, s * 6.2 + .8, N.LASER, .3) for s in (-1, 1)]
    elif kind == 'laser_burst':
        T(18, 30, 11, N.STAL, n=16, bev=1.4); [X(20 + i * 3, 21.6 + i * 3, -12, 12, -5, 5, N.CIEMNA, .3) for i in range(3)]
        for d in (-9.5, 9.5):
            T(22, 86, 3.7, N.LUFA, d=d, n=24, bev=.5); T(24, 36, 6.2, N.JASNA, d=d, n=10, bev=.8); X(42, 70, -5.6, 5.2, d - 5.2, d + 5.2, N.STAL, 1.2); X(43.6, 68.4, -1.6, 1.4, d - 6, d + 6, N.LASER, .3); [X(45 + i * 4.8, 47.4 + i * 4.8, -8.6, -4.6, d - 3.6, d + 3.6, N.JASNA, .4) for i in range(5)]; T(76, 88, 5.6, N.JASNA, d=d, n=8, bev=1.1); T(86, 90, 3.4, N.LASER, d=d, n=8, bev=.5)
        [X(x, x + 4.4, -4.4, 4.2, -12, 12, N.CIEMNA, .8) for x in (37, 71)]
    elif kind == 'laser_heavy':
        T(18, 28, 13.4, N.STAL, n=20, bev=1.4); T(24, 78, 7.6, N.LUFA, n=40); [(T(x, x + 5, 12.4, N.JASNA, n=16, bev=.9), T(x + 1.7, x + 3.3, 13, N.CIEMNA, n=16, bev=.2)) for x in (33, 45, 57)]; T(38.4, 44.6, 8.6, N.LASER, n=32, bev=.3); T(50.4, 56.6, 8.6, N.LASER, n=32, bev=.3)
        T(68, 90, 13, N.STAL, n=8, bev=2); T(71, 74, 14.2, N.JASNA, n=8, bev=.6); T(84, 87, 14.2, M[stripe], n=8, bev=.6); T(88, 93.4, 7.4, N.LASER, n=8, bev=1.2); [X(75.5, 82.5, -14, -12, d - 1, d + 1, N.CIEMNA, .2) for d in (-4, 0, 4)]; X(-18, 8, -21, -14, -7, 7, N.CIEMNA, 1.4); X(-15, 5, -22, -19, -4.6, 4.6, N.LASER, .5); [X(x, x + 2.4, -23, -14, -7.6, 7.6, N.JASNA, .5) for x in (-16, -5, 6)]
    elif kind == 'ion_basic':
        T(18, 28, 9, N.STAL, n=20); T(24, 82, 4.4, N.LUFA, n=28)
        for x in (34, 49, 64):
            T(x - .4, x + 1.4, 12, N.JASNA, n=40, bev=.4); T(x + 6.6, x + 8.4, 12, N.JASNA, n=40, bev=.4); T(x + .8, x + 7.2, 7.4, N.CIEMNA, n=32, bev=.2)
            for i in range(12): q = i * math.pi / 6; kit.bpy.ops.mesh.primitive_uv_sphere_add(radius=2.5 * kit.U, segments=14, ring_count=8, location=kit.SH.P(cx + x + 4, math.sin(q) * 10.2, D0 + math.cos(q) * 10.2)); o = kit.bpy.context.object; [c.objects.unlink(o) for c in list(o.users_collection)]; coll('DZIALO').objects.link(o); o.data.materials.append(N.JON); [setattr(p, 'use_smooth', True) for p in o.data.polygons]
        pipe([(cx + 14, -8, D0 - 9), (cx + 26, -10, D0 - 9), (cx + 34, -8.6, D0 - 8)], 1.2, N.CYAN, **G); T(76, 84, 7, N.JASNA, n=12, r2=4.6); [X(80, 92, s * 5.4 - 1, s * 5.4 + 1, -1.2, 1.2, N.STAL, .4) for s in (-1, 1)]; [X(80, 92, -1.2, 1.2, s * 5.4 - 1, s * 5.4 + 1, N.STAL, .4) for s in (-1, 1)]; T(84, 90, 3.6, N.JON, n=20, bev=1.6)
    elif kind == 'cannon_basic':
        T(18, 36, 12.6, N.STAL, n=20, bev=1.6); T(24, 27, 13.8, N.JASNA, n=20, bev=.5); T(34, 66, 8.2, N.LUFA, n=48); T(40, 44, 9.4, N.CIEMNA, n=40, bev=.4); [T(26, 56, 2.4, N.JASNA, y=-11.4, d=d, n=18, bev=.6) for d in (-5, 5)]
        X(62, 88, -11.6, 11.6, -11.6, 11.6, N.STAL, 2.4); X(63, 66, -12.6, 12.6, -12.6, 12.6, N.JASNA, .8); X(85, 89.4, -12.6, 12.6, -12.6, 12.6, N.JASNA, 1.4)
        for i in range(3): x = 68.6 + i * 5.4; X(x, x + 2.6, -7.4, 7.4, -12.1, 12.1, N.ZAR, .5); X(x, x + 2.6, -12.1, 12.1, -7.4, 7.4, N.ZAR, .5)
        T(88, 90.4, 8, N.CZERN, n=36, bev=.2); T(87, 90.9, 9.4, N.CIEMNA, n=36, bev=.4); T(88, 91.2, 7, N.ZAR, n=36, bev=.2); X(-13, 7, -4, 9.6, -21.4, -17, N.CIEMNA, .8); [T(-11, 5, 1.75, N.MOSIADZ, y=-1.6 + i * 3.4, d=-21.6, n=16, bev=.4) for i in range(3)]; [T(3, 7, 1.7, N.CZUB, y=-1.6 + i * 3.4, d=-21.6, n=16, r2=.5, bev=.1) for i in range(3)]
    elif kind == 'flak_basic':
        T(17, 40, 14.6, N.STAL, n=14, bev=1.4); [T(x, x + 2.6, 15.8, N.JASNA, n=14, bev=.5) for x in (18.6, 35.4)]
        for i in range(14): q = (i + .5) * 2 * math.pi / 14; X(23.6, 33, math.sin(q) * 14.6 - .9, math.sin(q) * 14.6 + .9, math.cos(q) * 14.6 - .9, math.cos(q) * 14.6 + .9, N.CIEMNA, .3)
        T(26.6, 30, 15.2, N.ZOLTA, n=14, bev=.2)
        for y in (-6.2, 6.2):
            for d in (-6.2, 6.2): T(38, 84, 2.9, N.LUFA, y=y, d=d, n=20, bev=.4); T(74, 84, 4.3, N.CIEMNA, y=y, d=d, n=16, bev=.7); T(83, 87, 2.5, N.ZOLTA, y=y, d=d, n=16, bev=.6)
        X(54, 58.4, -10.4, 10.4, -10.4, 10.4, N.JASNA, 1); X(42, 46, -9, 9, -9, 9, M[stripe], .8); pipe([(cx - 14, 4, D0 - 18), (cx - 2, 9, D0 - 20), (cx + 14, 6, D0 - 18), (cx + 24, 0, D0 - 14)], 2.4, N.MOSIADZ, **G)      # the belt that feeds it
    elif kind == 'missile_basic':
        X(14, 30, -11, 10, -12, 12, N.STAL, 2); X(26, 74, -12.5, 11.5, -4.4, 4.4, N.CIEMNA, 1.2); X(28, 72, -14.6, -11.6, -3, 3, M[stripe], .6)
        for d in (-11.4, 11.4):
            for y in (-6.6, 6.2):
                T(27, 72, 5.1, N.POCISK, y=y, d=d, n=32, bev=.6); T(33, 35.4, 5.4, N.CZUB, y=y, d=d, n=32, bev=.2); L([(71.4, 5.1), (76, 4.7), (82, 3.4), (88, 1.6), (91, .2)], N.CZUB, y=y, d=d, n=32); T(23, 28, 4, N.LUFA, y=y, d=d, n=24, r2=3, bev=.4)
                [X(27, 34, y - 1 if a_ else y - 7.6, y + 1 if a_ else y + 7.6, d - 7.6 if a_ else d - 1, d + 7.6 if a_ else d + 1, N.JASNA, .3) for a_ in (0, 1)]
        [X(x, x + 5, -13.4, 12.4, -17.4, 17.4, N.STAL, 1.4) for x in (41, 60)]; [X(x + 1.4, x + 3.6, -9, 9, -18, 18, M[stripe], .4) for x in (41, 60)]; [X(-10 + i * 6, -6.6 + i * 6, -1.8, 1.6, -19.8, -18, N.ZAR, .4) for i in range(4)]
    elif kind == 'torpedo_launcher':
        y = -5; T(10, 22, 15.6, N.STAL, y=y, n=24, bev=1.6); T(-16, 12, 10.4, N.CIEMNA, y=y - 2, n=24, bev=2); T(-20, -14, 11.8, N.JASNA, y=y - 2, n=12, bev=1.2); T(20, 78, 12.6, N.LUFA, y=y, n=56); T(42, 53, 13.1, N.MORSKA, y=y, n=56, bev=.3)
        for i in range(16): q = i * math.pi / 8; X(41, 54, y + math.sin(q) * 13.2 - .8, y + math.sin(q) * 13.2 + .8, math.cos(q) * 13.2 - .8, math.cos(q) * 13.2 + .8, N.STAL, .3)
        [T(x, x + 4.4, 14.8, N.JASNA, y=y, n=24, bev=.8) for x in (28, 37, 54)]; L([(72, 12.6), (74, 15.8), (86, 15.8), (88, 14.6), (88, 12.2), (70, 11.6)], N.STAL, y=y, n=56, cap=False); T(78, 81, 16.4, M[stripe], y=y, n=56, bev=.4); L([(66, 9.6), (78, 9.2), (84, 6), (87.6, 1)], N.MORSKA, y=y, n=40); T(69, 70, 11.8, N.CZERN, y=y, n=40, bev=0)
        [X(24, 74, y + 11, y + 14.6, d - 1.6, d + 1.6, N.JASNA, .7) for d in (-6, 6)]; [X(30, 62, y - 1.4, y + 1.4, s * 14.4 - 1.2, s * 14.4 + 1.2, N.CIEMNA, .4) for s in (-1, 1)]
    else:                                                            # beam_basic: a crystal in a dish
        T(18, 42, 6.6, N.CIEMNA, n=28); [T(x, x + 2.6, 9, N.JASNA, n=28, bev=.5) for x in (22, 28, 34)]; L([(38, 7), (42, 12), (60, 18.6), (70, 20.6), (72, 20), (71, 18), (60, 15), (46, 8), (45, 1)], N.STAL, n=56, cap=False); T(41, 44, 12.6, N.JASNA, n=40, bev=.6)
        for i in range(8):
            q = i * math.pi / 4 + .39; o = X(46, 79, -2, 2, -22.4, -19.4, N.JASNA, .9); m = o; me = m.data
            for v in me.vertices: x = (v.co.x + m.location.x) / kit.U; f = max(0, min(1, (x - cx - 46) / 28)); r = 13.4 + 8.6 * f; dd = ((v.co.y + m.location.y) / kit.U - D0); t = -1 if dd < -20.9 else 1; h = (v.co.z + m.location.z); z0 = kit.SH.P(cx, 0, 0).z; w = (h - z0); rr = (r + (1.5 if t < 0 else -1.5)) * kit.U; v.co.y = (D0 * kit.U + math.cos(q) * rr - math.sin(q) * w) - m.location.y; v.co.z = (z0 + math.sin(q) * rr / 1 + math.cos(q) * w) - m.location.z
        L([(50, .4), (58, 6.8), (66, 7.4), (79, .4)], N.LASER, n=6); L([(46, 3), (52, 8.4), (55, 8.4), (55, 5)], N.JASNA, n=24, cap=False); T(12, 20, 10, M[stripe], n=20, bev=1)
    return {o.name for o in kit.bpy.data.objects if o.name not in HEAD and o.type in ('MESH', 'CURVE') and max((o.matrix_world @ kit.Vector(c)).x for c in o.bound_box) / kit.U > cx + 34}
def main():
    import bpy, kit
    from mathutils import Matrix
    import iso_house as Hs
    house = os.environ.get('HOUSE', 'terra'); out = os.path.abspath(sys.argv[1]); pick = [k for k in (sys.argv[2].split(',') if len(sys.argv) > 2 and sys.argv[2] else KINDS)]; ns = int(sys.argv[3]) if len(sys.argv) > 3 else 26; os.makedirs(out, exist_ok=True)
    Hs.begin(house, 5)
    for kind in pick:
        for o in list(bpy.data.objects): bpy.data.objects.remove(o)
        kit._BOLT.clear(); slide = build(kind, house, CX); kit.light(); bpy.context.view_layer.update(); foot = kit.SH.P(CX, 0, -4); Hs.eye(*Hs.VIEW['B'], CW / PX, foot); ob = [o for o in bpy.data.collections['DZIALO'].objects]; T = Matrix.Translation((foot.x, foot.y, 0)) @ Matrix.Rotation(math.pi, 4, 'Z') @ Matrix.Translation((-foot.x, -foot.y, 0))
        for side in 'fb':
            if side == 'b':
                for o in ob: o.matrix_world = T @ o.matrix_world
            for e in ('', '_body'):                                 # all of it, and the turret alone: what differs is the barrel (update411)
                for o in ob: o.hide_render = bool(e) and o.name in slide
                kit.picture(CW, CH, os.path.join(out, f'{house}_{kind}_{side}{e}.png'), 2, ns, 1.3); bpy.context.scene.render.use_freestyle = True; bpy.ops.render.render(write_still=True); print('ok', house, kind, side + e, flush=True)
def pack(d):
    import numpy as np
    from PIL import Image, ImageFilter
    ROOT = os.path.join(HERE, '..', '..'); J = {}
    for h in HOUSES:
        if not all(os.path.exists(os.path.join(d, f'{h}_{k}_{s}.png')) for k in KINDS for s in ('f', 'b', 'f_body', 'b_body')): print('not whole:', h); continue
        C = []
        def half(n):
            a = np.array(Image.open(os.path.join(d, n + '.png')).convert('RGBA')).astype(np.float32) / 255; a[..., :3] *= a[..., 3:]; return np.stack([np.array(Image.fromarray(a[..., j]).resize((CW, CH), Image.LANCZOS)) for j in range(4)], -1)
        for k in KINDS:
            for s in 'fb':
                A, B = half(f'{h}_{k}_{s}'), half(f'{h}_{k}_{s}_body'); m = (np.abs(A - B).max(-1) > .07).astype(np.uint8) * 255      # the turret, and what of the whole gun is not in it: the barrel, its ink with it (update411)
                m = np.array(Image.fromarray(m).filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.6))).astype(np.float32) / 255
                for e, a, w in ((s, B, 1), (s + 'x', A, m)) + ((('c', A, 1),) if s == 'f' else ()):      # (`c`: all of it, for the yard's card)
                    al = np.clip(a[..., 3], 0, 1); rgb = np.clip(a[..., :3] / np.maximum(al, 1e-3)[..., None], 0, 1); al = al * w; al = np.where(al < .03, 0, al)
                    im = Image.fromarray(np.dstack([np.array(Image.fromarray((rgb * 255 + .5).astype(np.uint8)).filter(ImageFilter.UnsharpMask(radius=.9, percent=55, threshold=0))), (al * 255 + .5).astype(np.uint8)]), 'RGBA'); b = im.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox(); C.append((k, e, im.crop(b), b))
        x = y = row = 0; at = {}; P = []
        for k, s, im, b in C:
            if x + im.width > 1100: x, y, row = 0, y + row + 2, 0
            P.append((im, x, y)); at.setdefault(k, dict(m=MUZZLE[k]))[s] = dict(sx=x, sy=y, w=im.width, h=im.height, rx=b[0] - CW / 2, ry=b[1] - CH / 2); x += im.width + 2; row = max(row, im.height)
        S = Image.new('RGBA', (max(q[1] + q[0].width for q in P), max(q[2] + q[0].height for q in P))); [S.paste(im, (x, y)) for im, x, y in P]; p = os.path.join(ROOT, 'art', f'iso_guns_{h}.webp'); S.save(p, quality=90, method=6); J[h] = at; print(h, S.size, os.path.getsize(p) // 1024, 'KB')
    f = os.path.join(ROOT, 'js', 'isodata.js'); s = open(f, encoding='utf-8').read(); K = '\n  guns: '
    if K in s: i = s.index(K) + len(K); D, e = json.JSONDecoder().raw_decode(s[i:]); D.update(J); s = s[:i] + json.dumps(D, separators=(',', ':')) + s[i + e:]
    else: i = s.index('\n  sheet: '); s = s[:i] + K + json.dumps(J, separators=(',', ':')) + ',' + s[i:]
    open(f, 'w', encoding='utf-8').write(s)
if __name__ == '__main__': pack(sys.argv[2]) if sys.argv[1] == 'pack' else main()
