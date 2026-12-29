"""An empty starting file for a hull (update396): python3 tools/blender/template.py <out.blend> — the game's camera and light, the steels,
and Bastet's fixed places drawn as wires (never rendered)."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hull_scout.py'), encoding='utf-8').read()
head = src[:src.index('def bolts(')]                             # the same scene and the same metals as in hull_scout.py
exec(compile(head.replace("sys.argv", "['x', 'x']"), 'head', 'exec'))
G = bpy.data.materials.new('Wymiary'); G.diffuse_color = (0.1, 0.9, 1, 1)
def wire(name, pts, d=0.0, closed=True):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1); sp.use_cyclic_u = closed
    for p, q in zip(sp.points, pts): v = kit.SH.P(q[0], q[1], q[2] if len(q) > 2 else d); p.co = (v.x, v.y, v.z, 1)
    o = bpy.data.objects.new(name, cu); coll('WYMIARY').objects.link(o); o.hide_render = True; o.show_name = False; cu.materials.append(G); return o
R = lambda x0, y0, x1, y1: [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
wire('Obrazek 894x314', R(0, 0, W, H))
for n, r in (('Okno COCKPIT', (128, 60, 278, 165)), ('Okno O2', (323, 60, 473, 165)), ('Okno REAKTOR', (473, 60, 623, 165)), ('Okno LADOWNIA', (623, 60, 773, 165)), ('Okno SILNIKI', (128, 165, 278, 270)), ('Okno BRON', (323, 165, 473, 270)), ('Winda', (278, 60, 323, 270))): wire(n, R(*r))
for i, a in enumerate((135, 391)): wire(f'Lapa {i + 1}', R(a, 289, a + 75, 311), -34)
for i, cy in enumerate((102.8, 215.8)):
    c = kit.SH.P(15, cy, 0); cu = [(0, math.cos(a) * 0.325, math.sin(a) * 0.325) for a in [2 * math.pi * k / 40 for k in range(40)]]
    g = bpy.data.curves.new(f'Dysza {i + 1}', 'CURVE'); g.dimensions = '3D'; s = g.splines.new('POLY'); s.points.add(39); s.use_cyclic_u = True
    for p, q in zip(s.points, cu): p.co = (c.x + q[0], c.y + q[1], c.z + q[2], 1)
    o = bpy.data.objects.new(f'Dysza {i + 1}', g); coll('WYMIARY').objects.link(o); o.hide_render = True; g.materials.append(G)
for i, cx in enumerate((398, 548, 698)):
    c = kit.SH.P(cx, 18.6, -4); g = bpy.data.curves.new(f'Gniazdo dziala {i + 1}', 'CURVE'); g.dimensions = '3D'; s = g.splines.new('POLY'); s.points.add(39); s.use_cyclic_u = True
    for k, p in enumerate(s.points): a = 2 * math.pi * k / 40; p.co = (c.x + math.cos(a) * 0.35, c.y + math.sin(a) * 0.35, c.z, 1)
    o = bpy.data.objects.new(f'Gniazdo dziala {i + 1}', g); coll('WYMIARY').objects.link(o); o.hide_render = True; g.materials.append(G)
coll('STATEK'); coll('DACH')
for m in bpy.data.materials: m.use_fake_user = True              # the metals stay in the file though nothing wears them yet
light(); camera(W, H)
cam = bpy.context.scene.camera.data; cam.show_background_images = True
im = bpy.data.images.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art', 'hull_scout_roof.png')); im.name = 'Bastet'; im.pack(); b = cam.background_images.new(); b.image = im; b.alpha = 0.45; b.display_depth = 'BACK'; b.frame_method = 'STRETCH'
def ready(path):
    """How it opens: the game's view, lit."""
    picture(W, H, '//render.png', 2, 48)
    for s in bpy.data.screens:
        for a in s.areas:
            if a.type != 'VIEW_3D': continue
            for sp in a.spaces:
                if sp.type != 'VIEW_3D': continue
                sp.shading.type = 'MATERIAL'; sp.shading.use_scene_lights = True; sp.shading.use_scene_world = True; sp.overlay.show_floor = False; sp.overlay.show_axis_x = False; sp.overlay.show_axis_y = False; sp.overlay.show_cursor = False
                sp.region_3d.view_perspective = 'CAMERA'; sp.region_3d.view_location = kit.SH.P(W / 2, H / 2, 0); sp.region_3d.view_distance = 9; sp.clip_end = 200
    bpy.ops.wm.save_as_mainfile(filepath=path, compress=True)
if __name__ == '__main__':
    ready(os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else 'szablon-bastet.blend'))
