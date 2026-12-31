"""THE FIGHTERS IN 3D (update407, jj 30.12 18:17: „mamy jeszcze lotniskowce i myśliwce"): one machine in the metals of the house that flies it.
    HOUSE=terra python3 tools/blender/iso_fighter.py <dir> [samples 40]             raw, <dir>/<house>_NN.png
    python3 tools/blender/iso_fighter.py pack <dir>                                 art/iso_fighter_<house>.webp (COLS x rows of CW x CH px)

After her side view (art/fighter_roof.png): four sections between ribs from her tail — engine, air, gun, cockpit — a wedge of a nose, the droid's socket
behind the canopy, skids; now with stub wings and a gun under each. 196 px long, 54 wide: what fits on the lift of a hangar (iso_mods.py).
SHOTS, as js/iso.js asks for them (`FLY`): 0-8 she turns about from nose right to nose left on the side of the eye, leaning into it; 9-12 nose right,
diving, sinking, rising, climbing; 13-16 the same, nose left."""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
HOUSES = ('terra', 'aquarius', 'pegasus', 'phoenix'); CW, CH, COLS = 240, 170, 6
SHOTS = [(-22.5 * i, 0, 30 * math.sin(math.radians(22.5 * i))) for i in range(9)] + [(0, p, 0) for p in (-20, -10, 10, 20)] + [(-180, p, 0) for p in (-20, -10, 10, 20)]      # yaw, pitch (nose up), bank
def craft(where='STATEK'):
    """Her, tail at x = 0, nose at 196, her roof line at y = 10, her skids on y = 46, about depth 0."""
    from iso_house import N, prism, box, beam, tube, ring, lathe, narrow, cham, bolt, coll, kit, pipe, collar
    W = dict(where=where); n0 = set(kit.bpy.data.objects)
    P_ = lambda x0, x1, k=0, m=None, bev=1.4: beam(x0, x1, [(-13 - k, 36 + k), (-18 - k, 30), (-19 - k, 18), (-13 - k, 10 - k), (13 + k, 10 - k), (19 + k, 18), (18 + k, 30), (13 + k, 36 + k)], m or N.STAL, bev, **W)
    P_(20, 160); [P_(x - 2.4, x + 2.4, 1.5, N.JASNA, .9) for x in (22, 56, 90, 124, 158)]; [P_(x - 4.6, x - 3.2, 1.0, N.POMAR, .4) for x in (56, 90, 124)]
    for s in (-1, 1):
        d = lambda a, b: (min(s * a, s * b), max(s * a, s * b))
        for i, (a, m) in enumerate(((26, N.CIEMNA), (60, N.JASNA), (94, N.POMAR), (128, N.STAL))):      # her sections, each with its plate
            prism(cham(a, 16, a + 26, 31, 3), *d(17.6, 20.2), m, .9, **W)
            if i == 0: [box(a + 3, 18.6 + j * 3, a + 23, 20.2 + j * 3, *d(19.6, 21), N.STAL, .3, **W) for j in range(4)]
            elif i == 1: tube((a + 8, 23.5, s * 19), (a + 8, 23.5, s * 21.4), 5.2, N.STAL, n=28, bev=.6, **W); tube((a + 8, 23.5, s * 20), (a + 8, 23.5, s * 22), 3.4, N.CYAN, n=24, bev=.3, **W); [box(a + 16, 19 + j * 3.4, a + 23, 20.8 + j * 3.4, *d(19.6, 21), N.CIEMNA, .3, **W) for j in range(3)]
            elif i == 2: prism(cham(a + 4, 19, a + 22, 28, 2), *d(19.8, 21), N.STAL, .5, **W); prism(cham(a + 8, 21.6, a + 18, 25.4, 1.4), *d(20.6, 21.6), N.LAMPA, .3, **W)
            else: prism(cham(a + 3, 19, a + 24, 28.6, 2), *d(19.6, 20.8), N.CIEMNA, .5, **W); [box(a + 6 + j * 5, 21, a + 8.6 + j * 5, 26.6, *d(20.4, 21.4), N.JASNA, .3, **W) for j in range(4)]
            for u, v in ((3, 18.4), (23, 18.4), (3, 28.6), (23, 28.6)): q = bolt(a + u, v, s * 20.4, N.JASNA, .9); [c.objects.unlink(q) for c in list(q.users_collection)]; coll(where).objects.link(q)
        pipe([(24, 33.5, s * 18.6), (60, 34.5, s * 19.4), (120, 34.5, s * 19.4), (150, 33, s * 18.4)], 1.5, N.LUFA, **W)
        # a stub wing, swept, and the gun under its end
        w = prism([(62, 22), (112, 22), (118, 24.6), (112, 26.4), (58, 26.4)], *d(18, 27.4), N.STAL, 1.0, **W); prism([(66, 20.6), (98, 20.6), (102, 23), (64, 23)], *d(20, 26.6), N.POMAR, .6, **W)
        tube((64, 28.4, s * 24.4), (112, 28.4, s * 24.4), 3.7, N.CIEMNA, n=28, bev=1, **W); tube((110, 28.4, s * 24.4), (134, 28.4, s * 24.4), 1.7, N.LUFA, n=18, bev=.4, **W); tube((130, 28.4, s * 24.4), (137, 28.4, s * 24.4), 2.5, N.STAL, n=18, bev=.6, **W); [tube((x, 28.4, s * 24.4), (x + 3, 28.4, s * 24.4), 4.5, N.JASNA, n=28, bev=.5, **W) for x in (70, 86, 102)]; tube((60, 28.4, s * 24.4), (65, 28.4, s * 24.4), 2.4, N.LAMPA, n=18, bev=.6, **W)
        # a fin over her tail, leaning out
        o = prism([(8, 11), (34, 11), (20, -9), (7, -11), (3, -4)], *d(9, 11.6), N.JASNA, .8, **W); q = prism([(9, 1), (25, 1), (18, -8), (8.4, -9.6), (5, -4)], *d(8.4, 12.2), N.POMAR, .5, **W)
        for e in (o, q):                                             # its top stands further out than its foot
            for v in e.data.vertices: z = e.matrix_world @ v.co; v.co.y += s * max(0, (z.z / kit.U * kit.math.cos(kit.math.radians(12)) - (kit.SH.h - 11))) * .34 * kit.U
        # skids
        [prism([(x, 35), (x + 5, 35), (x + 8, 44), (x + 4, 44)], *d(12, 14.4), N.STAL, .5, **W) for x in (46, 128)]; prism([(36, 43.4), (160, 43.4), (166, 41.4), (162, 45.6), (36, 45.6)], *d(11, 15.6), N.CIEMNA, .7, **W)
        [box(x, 32.6, x + 5, 34.6, *d(17.6, 20.4), N.LAMPA, .4, **W) for x in (40, 108)]
    # her drive
    lathe(23, 0, [(24, 12), (18, 14.6), (12, 14.6), (9, 13), (0, 15.4), (-3, 14.4), (-3, 12.4), (4, 10.6), (10, 8)], N.LUFA, 56, where=where, cap=False); [lathe(23, 0, [(x, 15.6), (x + 2.6, 15.6), (x + 2.6, 13), (x, 13)], N.STAL, 56, where=where, cap=False) for x in (1, 6.5, 13)]; tube((8, 23, 0), (10, 23, 0), 10, N.PLOMIEN, n=40, bev=0, **W)
    for a in range(8): z = a * math.pi / 4 + .39; tube((-1, 23 + math.sin(z) * 14.9, math.cos(z) * 14.9), (15, 23 + math.sin(z) * 14.9, math.cos(z) * 14.9), 1.3, N.POMAR, n=10, bev=.2, **W)
    # her nose
    narrow(prism([(159, 10), (174, 14.5), (196, 25.4), (195, 28), (180, 34), (159, 36)], -18, 18, N.STAL, 1.8, **W), 159, 196, .62); [narrow(prism([(164, 17), (176, 20), (190, 26), (178, 29.6), (164, 30)], *q, N.POMAR, .9, **W), 159, 196, .62) for q in ((-19.6, -16.6), (16.6, 19.6))]; narrow(prism([(166, 11.2), (174, 13.6), (186, 19.6), (184, 21), (166, 14)], -8, 8, N.JASNA, .7, **W), 159, 196, .5); tube((194, 26.6, 0), (203, 26.6, 0), .9, N.JASNA, n=10, bev=0, **W); tube((190, 26.6, 0), (196, 26.6, 0), 2.2, N.LAMPA, n=16, bev=.4, **W)
    # the canopy, and the droid's socket behind it
    narrow(prism([(120, 10.6), (128, .6), (148, -1.4), (163, 8.4), (164, 10.6)], -9.6, 9.6, N.SZYBA, 2.4, seg=3, **W), 146, 166, .45); [prism([(x, 10.6), (x + 1.8, 10.6), (x + 2.4 + u, y), (x + .4 + u, y)], -10.4, 10.4, N.STAL, .5, **W) for x, y, u in ((126, 1.6, 2.4), (146, -1.6, -1.0))]; box(116, 9, 166, 12.4, -12, 12, N.JASNA, 1.2, **W); box(141.4, -2, 143, 9, -1, 1, N.STAL, .4, **W)
    tube((106, 11, 0), (106, 7.6, 0), 9, N.STAL, n=36, bev=1, **W); ring((106, 7.8, 0), 7.6, 1.1, N.POMAR, n=36, m=8, **W); kit.bpy.ops.mesh.primitive_uv_sphere_add(radius=5.4 * kit.U, segments=28, ring_count=14, location=kit.SH.P(106, 7.4, 0)); o = kit.bpy.context.object; [c.objects.unlink(o) for c in list(o.users_collection)]; coll(where).objects.link(o); o.data.materials.append(N.PALE); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; tube((108.6, 4.8, 0), (111.6, 4.4, 0), 1.7, N.RED, n=14, bev=.3, **W)
    [box(x, 8.4, x + 14, 11, -10, 10, N.CIEMNA, .8, **W) for x in (30, 48, 70)]; [box(x + 2, 7.4, x + 12, 9, -7.6, 7.6, N.JASNA, .5, **W) for x in (30, 48)]; [tube((x, 7, d_), (x, 9.4, d_), 1.2, N.STAL, n=10, bev=.2, **W) for x in (74, 80) for d_ in (-5, 0, 5)]; tube((88, 9, 5), (86, -7, 5), .6, N.STAL, n=8, bev=0, **W)
    return [o for o in kit.bpy.data.objects if o not in n0]
def main():
    import bpy, kit
    from mathutils import Vector, Matrix
    import iso_house as Hs
    house = os.environ.get('HOUSE', 'terra'); out = os.path.abspath(sys.argv[1]); ns = int(sys.argv[2]) if len(sys.argv) > 2 else 40; os.makedirs(out, exist_ok=True); Hs.begin(house, 5); Hs.Q.M['PLOMIEN'] = kit.glow('Plomien dyszy', (.25, .60, 1.0), 1.4, 9.0)
    L = craft(); bpy.context.view_layer.update(); mid = kit.SH.P(98, 23, 0); E = bpy.data.objects.new('Mysliwiec', None); bpy.context.scene.collection.objects.link(E); E.matrix_world = Matrix.Translation(mid); bpy.context.view_layer.update()
    for o in L: m = o.matrix_world.copy(); o.parent = E; o.matrix_parent_inverse = E.matrix_world.inverted(); o.matrix_world = m
    kit.light(); PX = 103.2; Hs.eye(*Hs.VIEW['B'], CW / PX, mid); pick = os.environ.get('LOOK')
    for i, (yaw, pitch, bank) in enumerate(SHOTS):
        if pick and str(i) not in pick.split(','): continue
        E.matrix_world = Matrix.Translation(mid) @ Matrix.Rotation(math.radians(yaw), 4, 'Z') @ Matrix.Rotation(math.radians(-pitch), 4, 'Y') @ Matrix.Rotation(math.radians(-bank), 4, 'X'); kit.picture(CW, CH, os.path.join(out, f'{house}_{i:02d}.png'), 2, ns, 1.2); bpy.context.scene.render.use_freestyle = True; bpy.ops.render.render(write_still=True); print('ok', house, i, flush=True)
def pack(d):
    import numpy as np
    from PIL import Image, ImageFilter
    ART = os.path.join(HERE, '..', '..', 'art')
    for h in HOUSES:
        if not os.path.exists(os.path.join(d, f'{h}_00.png')): continue
        S = Image.new('RGBA', (COLS * CW, math.ceil(len(SHOTS) / COLS) * CH))
        for i in range(len(SHOTS)):
            a = np.array(Image.open(os.path.join(d, f'{h}_{i:02d}.png')).convert('RGBA')).astype(np.float32) / 255; a[..., :3] *= a[..., 3:]; ch = [np.array(Image.fromarray(a[..., j]).resize((CW, CH), Image.LANCZOS)) for j in range(4)]; al = np.clip(ch[3], 0, 1); rgb = np.clip(np.stack(ch[:3], -1) / np.maximum(al, 1e-3)[..., None], 0, 1)
            S.paste(Image.fromarray(np.dstack([np.array(Image.fromarray((rgb * 255 + .5).astype(np.uint8)).filter(ImageFilter.UnsharpMask(radius=.9, percent=55, threshold=0))), (np.where(al < .03, 0, al) * 255).astype(np.uint8)]), 'RGBA'), ((i % COLS) * CW, (i // COLS) * CH))
        p = os.path.join(ART, f'iso_fighter_{h}.webp'); S.save(p, quality=90, method=6); print(h, S.size, os.path.getsize(p) // 1024, 'KB')
if __name__ == '__main__': pack(sys.argv[2]) if sys.argv[1] == 'pack' else main()
