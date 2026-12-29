"""THE PICTURES THE GAME DRAWS THE 3D FIGHT FROM (update397): python3 tools/blender/iso_layers.py <dir> [open,dark,shut,front,gun,gunback,car,leaf,hatch,shadow] [samples 32]
Raw renders at twice the game's Full HD size; iso_to_game.py trims them into art/iso_*. One camera for all of them: VIEW B, 103.2 px
to a metre, the ship's picture 960 x 600 about TARGET (js/iso.js holds the same numbers)."""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); os.environ['CREW'] = '0'
ME = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else 'open,dark,shut,front,gun,gunback,car,leaf,hatch,shadow').split(','), int(sys.argv[3]) if len(sys.argv) > 3 else 32
src = open(os.path.join(HERE, 'iso_scout.py'), encoding='utf-8').read(); __file__ = os.path.join(HERE, 'iso_scout.py'); exec(compile(src[:src.rindex("if __name__ == '__main__':")], 'iso_scout', 'exec'))
OUT, WHAT, N = ME                                                   # (the ship's own script has names of its own)
from iso_crew import Crew, SUITS
AZ, EL = (math.radians(v) for v in VIEW['B']); PX = 103.2; TARGET = Vector((4.4, 0, 1.55)); PW, PH = 960, 600
RIGHT = Vector((math.cos(AZ), -math.sin(AZ), 0)); UP = Vector((math.sin(AZ) * math.sin(EL), math.cos(AZ) * math.sin(EL), math.cos(EL)))
light(); LC = bpy.context.view_layer.layer_collection.children; ALL = [c.name for c in LC]
def only(*names):
    for c in ALL: LC[c].exclude = c not in names
def shoot(name, w=PW, h=PH, target=TARGET, n=None, ink=1.4, k=2):
    for o in [o for o in bpy.data.objects if o.type == 'CAMERA']: bpy.data.objects.remove(o)
    eye(*VIEW['B'], w / PX, target); picture(w, h, os.path.join(OUT, name + '.png'), k, n or N, ink)
    bpy.context.scene.render.use_freestyle = bool(ink); bpy.ops.render.render(write_still=True); print('ok', name, flush=True)
SOLID = ('STATEK', 'NITY', 'KADLUB_DRUGA_STRONA', 'NITY_DRUGA_STRONA', 'PANCERZ_DRUGA_STRONA', 'WNETRZE', 'POKLAD', 'KLAPA', 'KRATY', 'SCIANA', 'SZYBA', 'LAMPY'); HULL = SOLID
os.makedirs(OUT, exist_ok=True)
if 'open' in WHAT: only(*HULL); shoot('open')
if 'shut' in WHAT: only(*HULL, 'DACH', 'NITY_DACH'); shoot('shut')
if 'gun' in WHAT: only('DZIALO'); shoot('gun')
if 'gunback' in WHAT:
    c = kit.SH.P(698, 0, 0); only('DZIALO'); T = Matrix.Translation((c.x, 0, 0)) @ Matrix.Rotation(math.pi, 4, 'Z') @ Matrix.Translation((-c.x, 0, 0)); ob = list(bpy.data.collections['DZIALO'].objects)
    for o in ob: o.matrix_world = T @ o.matrix_world
    shoot('gunback')
    for o in ob: o.matrix_world = T @ o.matrix_world
if 'car' in WHAT: only('WINDA', 'LAMPY'); shoot('car')
if 'leaf' in WHAT: only('DRZWI', 'LAMPY'); shoot('leaf')
if 'hatch' in WHAT: only('WLAZ', 'LAMPY'); shoot('hatch')
if 'dark' in WHAT:
    keep = [(l, l.energy) for l in bpy.data.lights if l.name.startswith('Lampa pokoju')]
    for l, _ in keep: l.energy = .8; l.color = (.45, .6, 1)
    dim = []
    for m in (AMBER, CYAN, CORE, GREEN, RED, ZIEL, NIEBO):
        r = next(q for q in m.node_tree.nodes if q.type == 'MAP_RANGE'); dim.append((r, r.inputs['To Min'].default_value, r.inputs['To Max'].default_value)); r.inputs['To Min'].default_value = 0; r.inputs['To Max'].default_value = .035
    only(*HULL); shoot('dark')
    for l, e in keep: l.energy = e; l.color = (1.0, .82, .62)
    for r, a, b in dim: r.inputs['To Min'].default_value = a; r.inputs['To Max'].default_value = b
if 'shadow' in WHAT:
    only(*HULL, 'DACH', 'NITY_DACH'); bpy.ops.mesh.primitive_plane_add(size=60, location=(4, 0, -1.5)); g = bpy.context.object
    for c in list(g.users_collection): c.objects.unlink(g)
    bpy.context.scene.collection.objects.link(g); gm = bpy.data.materials.new('bialy'); gm.use_nodes = True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.2, .2, .2, 1); gm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1; gm.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = 0; g.data.materials.append(gm)
    for o in bpy.data.objects:
        if o.type == 'LIGHT': o.hide_render = o.name != 'Slonce'
    q = bpy.data.objects['Slonce']; rot = tuple(q.rotation_euler); q.rotation_euler = (math.radians(4), math.radians(-13), 0); q.data.angle = math.radians(22)
    seen = [o for c in ALL for o in bpy.data.collections[c].objects]
    for o in seen: o.visible_camera = False
    shoot('shadow', 1300, 760, Vector((4.6, .4, -1.5)), 24, 0, 1); bpy.data.objects.remove(g); q.rotation_euler = rot; q.data.angle = math.radians(5)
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
    MASKS = os.environ.get('MASKS', 'front,walls,slab,bars,shaft').split(',')      # a few at a time where memory is short
    for name, cols, cut in [q for q in (('front', ('STATEK', 'NITY', 'LUK'), -18.2), ('walls', ('SCIANA',), -4.5), ('slab', ('KLAPA', 'KRATY'), 40), ('bars', ('POKLAD', 'KRATY', 'KLAPA'), 60), ('shaft', ('SCIANA',), 60)) if q[0] in MASKS]:
        for c in cols:
            for o in list(bpy.data.collections[c].objects) if c in bpy.data.collections else []:
                if o.type not in ('MESH', 'CURVE'): continue
                if name == 'slab' and c == 'KRATY' and not 278 <= (o.matrix_world @ Vector(o.bound_box[0])).x / U <= 323: continue
                if name == 'shaft' and not 270 <= (o.matrix_world @ Vector(o.bound_box[0])).x / U <= 286: continue
                if name == 'bars':                                  # the deck with its holes: nothing of what is behind them, or they are no holes
                    B = [o.matrix_world @ Vector(v) for v in o.bound_box]; py = [314 - v.z / U * math.cos(math.radians(12)) for v in B]; d = [v.y / U for v in B]
                    if any(q.material is DUCT for q in o.material_slots) or (max(d) - min(d) > 20 and any(min(py) > yt + 98 for yt in (UPY, LOY) if max(py) < yt + 110)): continue
                ev = o.evaluated_get(dg); me = bpy.data.meshes.new_from_object(ev); bm = bmesh.new(); bm.from_mesh(me); bm.transform(o.matrix_world); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=Vector((0, cut * U, 0)), plane_no=Vector((0, 1, 0)), clear_outer=True)
                if not bm.faces: bm.free(); continue
                q = bpy.data.meshes.new('przod'); bm.to_mesh(q); bm.free(); q.materials.clear(); q.materials.append(m); coll('MASKA ' + name).objects.link(bpy.data.objects.new('przod', q))
    for name in MASKS:
        for c in bpy.context.view_layer.layer_collection.children: c.exclude = c.name != 'MASKA ' + name
        shoot(name, n=8, ink=0)
