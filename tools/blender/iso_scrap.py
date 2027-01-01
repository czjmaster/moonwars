"""WHAT IS LEFT OF A SHIP (update411, jj 1.01: „i lepsze szczątki zostają"): till now her picture was cut up and flew about as if it were paper. These are pieces of a ship: a wall torn out with its ribs, a
slab of deck with the grating and a pipe hanging from it, a drive's bell, a girder, a door, a bundle of pipes, a gun off its ring, splinters — each in the metals of the house that built her, scorched, and
each of them seen from twelve sides as it turns over.
    HOUSE=terra python3 tools/blender/iso_scrap.py <dir> [kinds] [samples 8]     <dir>/<house>_<kind>_<00..11>.png
    python3 tools/blender/iso_scrap.py pack <dir>                                  art/iso_scrap_<house>.webp + `scrap` in js/isodata.js"""
import sys, os, math, json, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
HOUSES = ('terra', 'aquarius', 'pegasus', 'phoenix'); NT, PX, CW = 12, 103.2, 150; KINDS = ('wall', 'deck', 'bell', 'girder', 'door', 'pipes', 'gun', 'frame', 'plate_a', 'plate_b')
if sys.argv[1] == 'pack':
    import numpy as np
    from PIL import Image, ImageFilter
    J = {}
    for h in HOUSES:
        C = []; at = {}
        for k in KINDS:
            for i in range(NT):
                a = np.array(Image.open(os.path.join(sys.argv[2], f'{h}_{k}_{i:02d}.png')).convert('RGBA')).astype(np.float32) / 255; n = a.shape[0] // 2; a[..., :3] *= a[..., 3:]; ch = [np.array(Image.fromarray(a[..., j]).resize((n, n), Image.LANCZOS)) for j in range(4)]; al = np.clip(ch[3], 0, 1); rgb = np.clip(np.stack(ch[:3], -1) / np.maximum(al, 1e-3)[..., None], 0, 1)
                im = Image.fromarray(np.dstack([np.array(Image.fromarray((rgb * 255 + .5).astype(np.uint8)).filter(ImageFilter.UnsharpMask(radius=.9, percent=55, threshold=0))), (np.where(al < .03, 0, al) * 255 + .5).astype(np.uint8)]), 'RGBA'); b = im.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox(); C.append((k, im.crop(b), b[0] - n / 2, b[1] - n / 2))
        x = y = row = 0; P = []
        for k, im, rx, ry in C:
            if x + im.width > 1500: x, y, row = 0, y + row + 1, 0
            P.append((im, x, y)); at.setdefault(k, []).append([x, y, im.width, im.height, rx, ry]); x += im.width + 1; row = max(row, im.height)
        S = Image.new('RGBA', (1500, y + row)); [S.paste(im, (a, b)) for im, a, b in P]; p = os.path.join(HERE, '..', '..', 'art', f'iso_scrap_{h}.webp'); S.save(p, quality=84, method=6); J[h] = at; print(h, S.size, os.path.getsize(p) // 1024, 'KB')
    f = os.path.join(HERE, '..', '..', 'js', 'isodata.js'); s = open(f, encoding='utf-8').read(); line = '  scrap: ' + json.dumps(J, separators=(',', ':')) + ',\n'; i = s.find('\n  scrap: '); s = s[:i + 1] + line + s[s.index('\n', i + 1) + 1:] if i >= 0 else s.replace('\n  sheet: ', '\n' + line + '  sheet: ', 1); open(f, 'w', encoding='utf-8').write(s); sys.exit()
import bpy, kit, iso_house as Hs
from mathutils import Matrix, Vector
from iso_house import N, prism, box, beam, tube, ring, lathe, coll, pipe
out = os.path.abspath(sys.argv[1]); os.makedirs(out, exist_ok=True); house = os.environ.get('HOUSE', 'terra'); pick = [k for k in (sys.argv[2].split(',') if len(sys.argv) > 2 and sys.argv[2] else KINDS)]; ns = int(sys.argv[3]) if len(sys.argv) > 3 else 8
Hs.begin(house, 5); W = dict(where='ZLOM'); rnd = random.Random(7); X, Y = 400, 200
def torn(L, bite=5, cuts=3, keep=()):
    """An outline with its edges torn: edge `i` in `keep` stays as it was made."""
    Q = []
    for i, (a, b) in enumerate(zip(L, L[1:] + L[:1])):
        Q.append(a)
        if i in keep: continue
        n = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) / 9 * cuts / 3)); nx, ny = -(b[1] - a[1]), b[0] - a[0]; q = math.hypot(nx, ny) or 1
        for j in range(1, n): u = j / n + rnd.uniform(-.25, .25) / n; d = rnd.uniform(-1, 1) * bite; Q.append((a[0] + (b[0] - a[0]) * u + nx / q * d, a[1] + (b[1] - a[1]) * u + ny / q * d))
    return Q
P = lambda L, a, b, m, v=.8: prism([(X + x, Y + y) for x, y in L], a, b, m, v, **W)
B = lambda x0, x1, y0, y1, d0, d1, m, v=.8: box(X + x0, Y + y0, X + x1, Y + y1, d0, d1, m, v, **W)
T = lambda a, b, r, m, **k: tube((X + a[0], Y + a[1], a[2]), (X + b[0], Y + b[1], b[2]), r, m, **{**dict(n=20, bev=.5), **k, **W})
G = lambda L, r, m: pipe([(X + x, Y + y, d) for x, y, d in L], r, m, **W)
def wall():
    P(torn([(-44, -28), (40, -32), (46, 20), (10, 30), (-38, 24)], 6), -3, 2, N.STAL, .8); P(torn([(-30, -20), (26, -22), (28, 8), (-26, 10)], 3), -6, -2.4, N.JASNA, 1); P([(-20, -12), (16, -13), (16, -5), (-20, -4)], -7.4, -5, N.POMAR, .8); B(-14, 8, 0, 4, -7, -5, N.CIEMNA, .5)
    [P([(x, -30), (x + 5, -30), (x + 5, 22 - abs(x) * .2), (x, 20)], 1, 9, N.CIEMNA, .7) for x in (-32, -8, 18)]; G([(-40, -10, 6), (-14, -12, 8), (20, -8, 7), (44, -16, 12), (54, -6, 16)], 1.6, N.LUFA); G([(-36, 6, 6), (0, 4, 8), (30, 12, 5), (40, 24, 2)], 1.1, N.POMAR)
def deck():
    beam(X - 46, X + 40, [(-22, Y - 3), (-22, Y + 3), (20, Y + 3), (20, Y - 3)], N.STAL, .8, **W); [B(-44 + i * 8.6, -38.6 + i * 8.6, -5, -2.4, -20 - rnd.uniform(-3, 4), 2, N.JASNA if i % 3 else N.LUFA, .5) for i in range(10)]; [B(-42 + i * 7, -39 + i * 7, -4.4, -2, 4, 18 + rnd.uniform(-5, 7), N.CIEMNA, .3) for i in range(12)]
    [B(-40 + i * 20, -35 + i * 20, 2, 14 + rnd.uniform(-4, 5), -20, 16, N.CIEMNA, .7) for i in range(4)]; B(-46, 40, 0, 4, -24, -21, N.POMAR, .7); G([(-44, 9, -4), (-10, 10, -2), (24, 9, -4), (38, 16, 2), (46, 34, 6)], 2.4, N.LUFA); P(torn([(-46, -3), (-60, -14), (-54, -24), (-42, -6)], 2), -10, -7, N.STAL, .5)
def bell():
    L = kit.coll(W['where']); prof = [(-34, 12), (-26, 17), (-10, 25), (6, 31), (18, 34), (24, 34.6), (25, 32), (16, 30), (4, 27), (-12, 21), (-30, 9)]; lathe(Y, 0, [(X + x, r) for x, r in prof], N.LUFA, n=48, **W); [T((x, 0, 0), (x + 3.6, 0, 0), r, N.STAL if x < 0 else N.POMAR, n=40) for x, r in ((-24, 20), (-8, 28), (10, 35))]; T((-42, 0, 0), (-30, 0, 0), 14, N.CIEMNA, n=24); G([(-36, -12, 4), (-20, -24, 8), (4, -35, 4), (16, -44, -6)], 2, N.JASNA); G([(-40, 8, -6), (-56, 14, -8), (-60, 26, -2)], 1.8, N.LUFA)
def girder():
    for y in (-10, 10): [B(-56, 50 + (y > 0) * 8, y - 2.4, y + 2.4, d - 2.4, d + 2.4, N.STAL, .6) for d in (-9, 9)]
    for i in range(6):
        x = -52 + i * 18; [T((x, -10, d), (x + 18, 10, d), 1.6, N.JASNA, n=10) for d in (-9, 9)]; [T((x, y, -9), (x + 9, y, 9), 1.5, N.CIEMNA, n=10) for y in (-10, 10)]; B(x - 2, x + 2, -11, 11, -11, -7, N.POMAR if i % 3 == 1 else N.STAL, .5)
    P(torn([(30, -12), (62, -18), (58, 4), (36, 6)], 4), -12, -9, N.JASNA, .6)
def door():
    P([(-24, -36), (-18, -42), (18, -42), (24, -36), (24, 30), (-24, 30)], -3, 3, N.STAL, 1.2); P([(-17, -30), (-12, -35), (12, -35), (17, -30), (17, -4), (-17, -4)], -5, -2, N.POMAR, .9); P([(-15, 2), (15, 2), (15, 24), (-15, 24)], -5, -2, N.JASNA, .9); B(-9, 9, -24, -14, -6.4, -4, N.CIEMNA, .5); T((0, 12, -8), (0, 12, -3), 7, N.CIEMNA, n=24); [B(-27, -22, y, y + 9, -5, 5, N.CIEMNA, .7) for y in (-28, 12)]; P(torn([(-24, 30), (24, 30), (18, 42), (-10, 38)], 3), -2, 2, N.STAL, .6)
def pipes():
    for i, (y, r, m) in enumerate(((-13, 5.4, N.LUFA), (0, 4.2, N.STAL), (11, 5.8, N.LUFA), (20, 2.6, N.POMAR))): G([(-46 - 4 * i, y + 3 * (i % 2), (i % 2) * 7), (-14, y, (i % 2) * 7), (18, y + 2, (i % 2) * 7 - 3), (36 + 5 * i, y - 9 * (-1) ** i, (i % 2) * 7 + 8)], r, m); [T((x, y, (i % 2) * 7), (x + 4, y, (i % 2) * 7), r + 1.8, N.JASNA, n=16) for x in (-22, 4)]
    [B(x, x + 5, -19, 25, -9, 12, N.CIEMNA, .8) for x in (-32, 10)]
def gun():
    from iso_guns import BODY
    o, wst, (a, b), st = BODY[house]; M = Hs.Q.M; P(o, -14, 14, M[a], 2); P(wst, -17, 17, M[b], 1.4); T((18, 0, 0), (56, -2, 0), 6.4, N.LUFA, n=28); [T((26 + i * 6, 0, 0), (28.6 + i * 6, 0, 0), 9, N.JASNA, n=28) for i in range(3)]; T((0, 12, 0), (0, 19, 0), 22, N.STAL, n=36); T((0, 19, 0), (0, 24, 0), 14, N.CIEMNA, n=20); G([(-4, 22, 4), (-16, 34, 8), (-30, 36, 2)], 2, N.LUFA); G([(6, 22, -4), (10, 36, -6), (24, 42, -2)], 1.5, N.POMAR)
def frame():
    P([(-40, -40), (-28, -44), (36, -44), (36, -34), (-26, -34), (-30, -30), (-30, 36), (-40, 40)], -8, 8, N.STAL, 1.4); P([(-38, -38), (-27, -41), (20, -41), (20, -37), (-25, -37), (-34, -28), (-34, 18), (-38, 18)], -10, -7, N.POMAR, .8); P(torn([(-30, -34), (24, -34), (4, -10), (-14, 6), (-30, 30)], 6, keep=(0, 4)), -1, 3, N.JASNA, .6); [T((x, y, -11), (x, y, -7), 2, N.JASNA, n=12) for x, y in ((-34, 28), (28, -39), (-34, -2))]; G([(-20, -30, 6), (-8, -12, 9), (8, 2, 6), (12, 20, 10)], 1.3, N.LUFA)
def plate_a(): P(torn([(-26, -14), (16, -20), (28, 2), (4, 18), (-22, 12)], 5), -2.4, 2.4, N.STAL, .8); P(torn([(-16, -8), (10, -11), (14, 2), (-12, 6)], 2), -5, -2, N.POMAR, .8); B(-20, 20, -3, 1, 2, 7, N.CIEMNA, .6)
def plate_b(): P(torn([(-18, -20), (10, -16), (20, 14), (-8, 20)], 5), -2, 2, N.JASNA, .8); P([(-10, -10), (6, -8), (10, 4), (-6, 6)], -4.4, -1.6, N.CIEMNA, .7); G([(-14, 4, 3), (2, 6, 6), (14, 18, 3), (22, 26, 6)], 1.4, N.LUFA)
cen = kit.SH.P(X, Y, 0); sc = bpy.context.scene
for kind in pick:
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    kit._BOLT.clear(); rnd = random.Random(KINDS.index(kind) * 7 + 3); globals()[kind](); kit.light(); bpy.context.view_layer.update(); Hs.eye(*Hs.VIEW['B'], CW / PX, cen); obs = [o for o in coll('ZLOM').objects]; was = [o.matrix_world.copy() for o in obs]; q = random.Random(KINDS.index(kind) + 40); ax = Vector((q.uniform(-.4, .4), q.uniform(-.6, .6), 1 if kind in ('girder', 'bell', 'gun') else .55)).normalized(); tilt = Matrix.Rotation(q.uniform(-.5, .5), 4, 'X') @ Matrix.Rotation(q.uniform(-.4, .4), 4, 'Y')
    for i in (range(NT) if not os.environ.get('ONE') else (0, 4)):
        R = Matrix.Translation(cen) @ Matrix.Rotation(i * 2 * math.pi / NT, 4, ax) @ tilt @ Matrix.Translation(-cen)
        for o, m in zip(obs, was): o.matrix_world = R @ m
        f = os.path.join(out, f'{house}_{kind}_{i:02d}.png'); kit.picture(CW, CW, f, 2, ns, 1.2); sc.render.use_freestyle = False; bpy.ops.render.render(write_still=True); kit.pen(f, 2, 1.2)
    print('ok', house, kind, flush=True)
