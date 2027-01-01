"""THE PICTURES THE GAME DRAWS THE 3D FIGHT FROM (update397): python3 tools/blender/iso_layers.py <dir> [open,dark,shut,front,gun,gunback,car,leaf,hatch,shadow] [samples 32]
Raw renders at twice the game's Full HD size; iso_to_game.py trims them into art/iso_*. One camera for all of them: VIEW B, 103.2 px
to a metre, the ship's picture 960 x 600 about TARGET (js/iso.js holds the same numbers).
Since update400 her bays are EMPTY on `open` and `dark`: the modules, each cut out of its bay with the light it throws, are a sheet of their own for
every house (iso_mods.py since update407), and the game lays them into whatever bay they stand in."""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); os.environ['CREW'] = '0'
ME = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else 'open,dark,shut,front,gun,gunback,car,leaf,hatch,wheel,shadow').split(','), int(sys.argv[3]) if len(sys.argv) > 3 else 32
MODEL = os.path.join(HERE, f"iso_{os.environ.get('HULL', 'scout')}.py"); src = open(MODEL, encoding='utf-8').read(); __file__ = MODEL; LAYERS = True; exec(compile(src[:src.rindex("if __name__ == '__main__':")], MODEL, 'exec'))      # whose pictures: HULL=raider is Anubis (update401)
LIFT, DECKY, GROUND, (PW, PH) = (globals().get(k, v) for k, v in (('LIFT', 278), ('DECKY', (UPY, LOY)), ('GROUND', -1.5), ('FRAME', (960, 600))))      # a hull's own, where she differs from Bastet (update402)
LIFTS = tuple(LIFT) if isinstance(LIFT, (tuple, list)) else (LIFT,); LIFT = LIFTS[0]      # …of two lifts the first is the one whose door is shot (update407)
OUT, WHAT, N = ME                                                   # (the ship's own script has names of its own)
from iso_crew import Crew, SUITS
AZ, EL = (math.radians(v) for v in VIEW['B']); PX = 103.2; TARGET = Vector((4.4, 0, 1.55))
RIGHT = Vector((math.cos(AZ), -math.sin(AZ), 0)); UP = Vector((math.sin(AZ) * math.sin(EL), math.cos(AZ) * math.sin(EL), math.cos(EL)))
SOLID = ('STATEK', 'NITY', 'KADLUB_DRUGA_STRONA', 'NITY_DRUGA_STRONA', 'PANCERZ_DRUGA_STRONA', 'WNETRZE', 'POKLAD', 'KLAPA', 'KRATY', 'SCIANA', 'SZYBA', 'LAMPY'); HULL = SOLID
[coll(c) for c in SOLID + ('DACH', 'NITY_DACH')]; light(); LC = bpy.context.view_layer.layer_collection.children; ALL = [c.name for c in LC]
def about(x, yt):
    """The part of the frame a door in the wall at x fills."""
    v = kit.SH.P(x, yt + 55, 0) - TARGET; a, b = PW / 2 + v.dot(RIGHT) * PX, PH / 2 - v.dot(UP) * PX; return a - 40, b - 60, a + 40, b + 60
def only(*names, hold=()):
    for c in ALL: LC[c].exclude = c not in names; LC[c].holdout = c in hold
PEN = os.environ.get('PEN') == '1'                                 # the kit's own pen instead of Freestyle: for the big ones (update408)
INK = [None]                                                        # what sets up the ink otherwise than kit.picture() does
def shoot(name, w=PW, h=PH, target=TARGET, n=None, ink=1.4, k=2, crop=None):
    """`crop`: only this part of the frame (x0, y0, x1, y1 in its pixels), the rest stays empty."""
    for o in [o for o in bpy.data.objects if o.type == 'CAMERA']: bpy.data.objects.remove(o)
    eye(*VIEW['B'], w / PX, target); picture(w, h, os.path.join(OUT, name + '.png'), k, n or N, ink); r = bpy.context.scene.render
    if not ink and n == 8: bpy.context.scene.cycles.use_denoising = False      # a mask is black and white: nothing to clean
    r.use_border = bool(crop); r.use_crop_to_border = False
    if crop: r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = crop[0] / w, crop[2] / w, 1 - crop[3] / h, 1 - crop[1] / h
    r.use_freestyle = bool(ink) and not PEN; (INK[0] or (lambda: None))(); bpy.ops.render.render(write_still=True); kit.pen(r.filepath, k, ink) if ink and PEN else None; r.use_border = False; print('ok', name, flush=True)
os.makedirs(OUT, exist_ok=True)
import time; T0_ = time.time(); bpy.context.scene.render.use_persistent_data = True; print('ok built', flush=True)      # all the layers in one go: she is built once (update409)
class Dim:
    """The lamps of the rooms out, the module's own lights nearly so: a room without power."""
    GLOW = ('AMBER', 'CYAN', 'CORE', 'GREEN', 'RED', 'ZIEL', 'NIEBO', 'ZNAK', 'BIALA', 'TARCZA', 'FIOLET', 'LOD', 'WIAZKA')
    def __enter__(s):
        s.keep = [(l, l.energy, tuple(l.color)) for l in bpy.data.lights if l.name.startswith('Lampa pokoju')]; s.dim = []
        for l, _, _ in s.keep: l.energy = .8; l.color = (.45, .6, 1)
        s.sun = [(o.data, o.data.energy) for o in bpy.data.objects if o.type == 'LIGHT' and o.data.type == 'SUN']
        for l, e in s.sun: l.energy = e * (.16 if e > 1 else .7)      # nor does the sun come in: the wall by the open side stayed bright (jj 29.12 08:39). Her outside is never taken from this picture
        for m in (Q.M[k] for k in s.GLOW): r = next(q for q in m.node_tree.nodes if q.type == 'MAP_RANGE'); s.dim.append((r, r.inputs['To Min'].default_value, r.inputs['To Max'].default_value)); r.inputs['To Min'].default_value = 0; r.inputs['To Max'].default_value = .035
    def __exit__(s, *a):
        for l, e, c in s.keep: l.energy = e; l.color = c
        for l, e in s.sun: l.energy = e
        for r, a_, b in s.dim: r.inputs['To Min'].default_value = a_; r.inputs['To Max'].default_value = b
if 'open' in WHAT: only(*HULL); shoot('open')
if 'shut' in WHAT: only(*HULL, 'DACH', 'NITY_DACH'); shoot('shut')
if 'gun' in WHAT: only('DZIALO'); shoot('gun')
if 'gunback' in WHAT:
    c = kit.SH.P(GUN[0], 0, GUN[1]); only('DZIALO'); T = Matrix.Translation((c.x, c.y, 0)) @ Matrix.Rotation(math.pi, 4, 'Z') @ Matrix.Translation((-c.x, -c.y, 0)); ob = list(bpy.data.collections['DZIALO'].objects)
    for o in ob: o.matrix_world = T @ o.matrix_world
    shoot('gunback')
    for o in ob: o.matrix_world = T @ o.matrix_world
if 'car' in WHAT: only('WINDA', 'LAMPY'); shoot('car')
if 'leaf' in WHAT: only('DRZWI_GORA', 'LAMPY'); shoot('leaf_up', ink=.45, crop=about(LIFT + 45, UPY)); only('DRZWI_DOL', 'LAMPY'); shoot('leaf_down', ink=.45, crop=about(LIFT + 45, UPY))
if 'hatch' in WHAT: only('WLAZ', 'LAMPY'); shoot('hatch', ink=1.0, crop=about(BOW, UPY))
if 'dark' in WHAT:
    with Dim(): only(*HULL); shoot('dark')
if 'wheel' in WHAT and 'KOLO' in ALL:                                # a wheel that turns (update407, iso_ptah.py): five pictures of one tooth's step, only what is seen of it past the arms and the guard
    x_, y_, teeth = WHEEL; c = kit.SH.P(x_, y_, 0); ob = list(bpy.data.collections['KOLO'].objects); R_ = lambda a: Matrix.Translation(c) @ Matrix.Rotation(a, 4, 'Y') @ Matrix.Translation(-c); v = c - TARGET; a_, b_ = PW / 2 + v.dot(RIGHT) * PX, PH / 2 - v.dot(UP) * PX; only('KOLO', *HULL, hold=HULL)
    for i in range(5):
        shoot(f'wheel_{i}', ink=1.0, crop=(a_ - 100, b_ - 90, a_ + 100, b_ + 90))
        for o in ob: o.matrix_world = R_(-2 * math.pi / teeth / 5) @ o.matrix_world
    for o in ob: o.matrix_world = R_(2 * math.pi / teeth) @ o.matrix_world
if 'shadow' in WHAT:
    only(*HULL, 'DACH', 'NITY_DACH', *(['KOLO'] if 'KOLO' in ALL else [])); bpy.ops.mesh.primitive_plane_add(size=60, location=(4, 0, GROUND)); g = bpy.context.object
    for c in list(g.users_collection): c.objects.unlink(g)
    bpy.context.scene.collection.objects.link(g); gm = bpy.data.materials.new('bialy'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.2, .2, .2, 1); gm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1; gm.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0; g.data.materials.append(gm)
    for o in bpy.data.objects:
        if o.type == 'LIGHT': o.hide_render = o.name != 'Slonce'
    q = bpy.data.objects['Slonce']; rot = tuple(q.rotation_euler); q.rotation_euler = (math.radians(4), math.radians(-13), 0); q.data.angle = math.radians(22)
    seen = [o for c in ALL for o in bpy.data.collections[c].objects]
    for o in seen: o.visible_camera = False
    shoot('shadow', 1300, 760, Vector((4.6, .4, GROUND)), 24, 0, 1); bpy.data.objects.remove(g); q.rotation_euler = rot; q.data.angle = math.radians(5)
    for o in seen: o.visible_camera = True
    for o in bpy.data.objects: o.hide_render = False
if 'crew' in WHAT:
    only(); CW, CH, COLS = 64, 64, 8
    SHEET = [('R', 'walk', i / 8) for i in range(8)] + [('L', 'walk', i / 8) for i in range(8)] + [('B', 'work', i / 4) for i in range(4)] + [('F', 'idle', 0), ('F', 'idle', .5), ('R', 'idle', 0), ('L', 'idle', 0)] \
          + [('R', 'shoot', 0), ('L', 'shoot', 0), ('R', 'fight', 0), ('R', 'fight', .6), ('L', 'fight', 0), ('L', 'fight', .6), ('R', 'lie', 0), ('L', 'lie', 0)]
    rows = math.ceil(len(SHEET) / COLS); T0 = Vector((60, 0, 0)); GREY = dict(skin=(.42, .42, .42), hair=(.30, .30, .30))
    def flat(name):
        m = bpy.data.materials.new('maska ' + name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; n.clear(); e = n.new('ShaderNodeEmission'); e.inputs[0].default_value = (*{'kombinezon sheet': (1, 0, 0), 'skora': (0, 1, 0), 'wlosy': (0, 0, 1)}.get(name, (0, 0, 0)), 1); o = n.new('ShaderNodeOutputMaterial'); l.new(e.outputs[0], o.inputs[0]); return m
    for name, C in (('crew', Crew(kit, {})), ('crew_mask', Crew(kit, {}, flat))):
        for i, (f, a, t) in enumerate(SHEET):
            x, y = (i % COLS + .5) * CW - COLS * CW / 2, rows * CH / 2 - (i // COLS) * CH - 54; C.man(T0 + RIGHT * (x / PX) + UP * (y / PX), 'sheet', f, a, t, where=name, **GREY)
        for c in bpy.context.view_layer.layer_collection.children: c.exclude = c.name != name
        shoot(name, COLS * CW, rows * CH, T0, 48 if name == 'crew' else 8, 1.0 if name == 'crew' else 0)
if 'front' in WHAT:                                                 # masks: what stands nearer than her people, each kind by itself, cut at their backs
    only(*HULL); dg = bpy.context.evaluated_depsgraph_get(); m = bpy.data.materials.new('maska'); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; n.clear(); e = n.new('ShaderNodeEmission'); o_ = n.new('ShaderNodeOutputMaterial'); l.new(e.outputs[0], o_.inputs[0])
    MASKS = os.environ.get('MASKS', 'front,walls,slab,bars,wall,near').split(',')      # a few at a time where memory is short
    # front: her own side; walls: as far as her people's backs; wall: all of it; near: as far as the modules (they stand behind it); bars, slab: the decks
    for name, cols, cut in [q for q in (('front', ('STATEK', 'NITY', 'LUK'), -18.2), ('walls', ('SCIANA',), -4.5), ('slab', ('KLAPA', 'KRATY'), 40), ('bars', ('POKLAD', 'KRATY', 'KLAPA'), 60), ('wall', ('SCIANA',), 60), ('near', ('SCIANA',), 9.2)) if q[0] in MASKS]:
        for c in cols:
            for o in list(bpy.data.collections[c].objects) if c in bpy.data.collections else []:
                if o.type not in ('MESH', 'CURVE'): continue
                if name == 'slab' and c == 'KRATY' and not any(l <= (o.matrix_world @ Vector(o.bound_box[0])).x / U <= l + 45 for l in LIFTS): continue
                if name == 'bars':                                  # the deck with its holes: nothing of what is behind them, or they are no holes
                    B = [o.matrix_world @ Vector(v) for v in o.bound_box]; py = [314 - v.z / U * math.cos(math.radians(12)) for v in B]; d = [v.y / U for v in B]
                    if any(q.material is Q.M['DUCT'] for q in o.material_slots) or (max(d) - min(d) > 20 and any(min(py) > yt + 98 for yt in DECKY if max(py) < yt + 110)): continue
                ev = o.evaluated_get(dg); me = bpy.data.meshes.new_from_object(ev); bm = bmesh.new(); bm.from_mesh(me); bm.transform(o.matrix_world); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=Vector((0, cut * U, 0)), plane_no=Vector((0, 1, 0)), clear_outer=True)
                if not bm.faces: bm.free(); continue
                q = bpy.data.meshes.new('przod'); bm.to_mesh(q); bm.free(); q.materials.clear(); q.materials.append(m); coll('MASKA ' + name).objects.link(bpy.data.objects.new('przod', q))
    for name in MASKS:
        for c in bpy.context.view_layer.layer_collection.children: inside = name == 'front' and c.name in ('SCIANA', 'POKLAD', 'KRATY', 'KLAPA', 'WNETRZE'); c.exclude = c.name != 'MASKA ' + name and not inside; c.holdout = inside      # her side as it is SEEN: what of it stands behind a wall is not in front of anybody (update400: it lay lit over a dark room)
        shoot(name, n=8, ink=0)
