"""THE BLAST (update411, jj 1.01: „wybuch zniszczonego statku słaby, stara animacja była dużo lepsza … jak najbardziej realistyczna grafika"): fire and smoke as they are — a cloud of hot gas that swells, rolls
over itself, cools from white to red and is left as soot. A volume in a box, twenty-four moments of it, two seconds of a blast.
    python3 tools/blender/iso_blast.py <dir> [frames all|0,5,…] [samples 20]     <dir>/b_<00..23>.png, 300 px
    python3 tools/blender/iso_blast.py pack <dir>                                  art/iso_blast.webp (6 x 4)"""
import sys, os, math
NF, PXL = 24, 300; HERE = os.path.dirname(os.path.abspath(__file__))
if sys.argv[1] == 'pack':
    from PIL import Image
    S = Image.new('RGBA', (PXL * 6, PXL * 4)); [S.paste(Image.open(os.path.join(sys.argv[2], f'b_{i:02d}.png')).convert('RGBA').resize((PXL, PXL), Image.LANCZOS), (i % 6 * PXL, i // 6 * PXL)) for i in range(NF)]
    p = os.path.join(HERE, '..', '..', 'art', 'iso_blast.webp'); S.save(p, quality=86, method=6); print(S.size, os.path.getsize(p) // 1024, 'KB'); sys.exit()
import bpy
out = os.path.abspath(sys.argv[1]); os.makedirs(out, exist_ok=True); pick = range(NF) if len(sys.argv) < 3 or sys.argv[2] == 'all' else [int(v) for v in sys.argv[2].split(',')]; ns = int(sys.argv[3]) if len(sys.argv) > 3 else 20
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles; c.samples = ns; c.use_denoising = True; c.volume_step_rate = 2.2; c.volume_max_steps = 90; c.volume_bounces = 1; c.max_bounces = 3; sc.render.film_transparent = True
sc.render.resolution_x = sc.render.resolution_y = PXL; sc.render.image_settings.color_mode = 'RGBA'; sc.view_settings.view_transform = 'Filmic'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.35, .38, .46, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .35
L = bpy.data.lights.new('Slonce', 'SUN'); L.energy = 3.2; L.angle = .1; o = bpy.data.objects.new('Slonce', L); o.rotation_euler = (math.radians(48), 0, math.radians(-40)); sc.collection.objects.link(o)
cam = bpy.data.cameras.new('K'); cam.type = 'ORTHO'; cam.ortho_scale = 3.35; k = bpy.data.objects.new('K', cam); k.location = (0, -9.1, 4.05); k.rotation_euler = (math.radians(66), 0, 0); sc.collection.objects.link(k); sc.camera = k
bpy.ops.mesh.primitive_cube_add(size=4.2); B = bpy.context.object; m = bpy.data.materials.new('Ogien'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); B.data.materials.append(m)
N = lambda k, **v: (lambda n: [setattr(n, a, b) for a, b in v.items()] and n or n)(t.nodes.new('ShaderNode' + k)); K = lambda a, b: t.links.new(a, b)
def M(op, a, b=None, clamp=False):
    n = N('Math', operation=op, use_clamp=clamp)
    for i, v in enumerate((a, b)):
        if v is None: continue
        if isinstance(v, (int, float)): n.inputs[i].default_value = v
        else: K(v, n.inputs[i])
    return n.outputs[0]
geo = N('NewGeometry'); pos = geo.outputs['Position']; R = N('Value').outputs[0]; W = N('Value').outputs[0]; HEAT = N('Value').outputs[0]; DEN = N('Value').outputs[0]; HOLE = N('Value').outputs[0]
def noise(scale, det, w, v): n = N('TexNoise', noise_dimensions='4D'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = det; n.inputs['Roughness'].default_value = .58; K(v, n.inputs['Vector']); K(w, n.inputs['W']); return n
sh = N('VectorMath', operation='DIVIDE'); K(pos, sh.inputs[0]); cb = N('CombineXYZ'); [K(R, cb.inputs[i]) for i in range(3)]; K(cb.outputs[0], sh.inputs[1]); unit = sh.outputs[0]      # the ball's own measure: the noise swells with it
warp = noise(1.5, 2, W, unit); wv = N('VectorMath', operation='SCALE'); ad = N('VectorMath', operation='SUBTRACT'); K(warp.outputs['Color'], ad.inputs[0]); ad.inputs[1].default_value = (.5, .5, .5); K(ad.outputs[0], wv.inputs[0]); wv.inputs['Scale'].default_value = .75; av = N('VectorMath', operation='ADD'); K(unit, av.inputs[0]); K(wv.outputs[0], av.inputs[1])
ln = N('VectorMath', operation='LENGTH'); K(av.outputs[0], ln.inputs[0]); r = ln.outputs['Value']; bil = noise(2.9, 7, W, av.outputs[0]).outputs['Fac' if 'Fac' in noise(1, 1, W, unit).outputs else 0]
edge = M('SUBTRACT', M('ADD', .62, M('MULTIPLY', M('SUBTRACT', bil, .5), 2.1)), r)                       # >0 inside the rolling skin
inner = M('SUBTRACT', r, M('SUBTRACT', HOLE, M('MULTIPLY', M('SUBTRACT', bil, .5), 1.2)))                 # eaten out from the middle as it ends
dens = M('MULTIPLY', M('MULTIPLY', M('MULTIPLY', edge, 7, True), M('MULTIPLY', inner, 5, True)), DEN)
heat = M('MULTIPLY', M('ADD', M('MULTIPLY', edge, 1.5, True), M('MULTIPLY', M('SUBTRACT', bil, .46), 1.5)), HEAT, False); heat = M('MAXIMUM', heat, 0)
pv = N('VolumePrincipled'); pv.inputs['Color'].default_value = (.10, .085, .08, 1); K(dens, pv.inputs['Density']); pv.inputs['Anisotropy'].default_value = .2
ramp = N('ValToRGB'); e = ramp.color_ramp.elements; e[0].position = 0; e[0].color = (0, 0, 0, 1); e[1].position = 1; e[1].color = (1, .93, .78, 1)
for p_, col in ((.18, (.16, .012, .002, 1)), (.38, (.75, .10, .008, 1)), (.62, (1, .36, .04, 1)), (.84, (1, .74, .28, 1))): q = e.new(p_); q.color = col
K(heat, ramp.inputs[0]); K(ramp.outputs[0], pv.inputs['Emission Color']); K(M('MULTIPLY', M('POWER', heat, 1.6), M('MULTIPLY', dens, 1.5)), pv.inputs['Emission Strength']); ou = N('OutputMaterial'); K(pv.outputs[0], ou.inputs['Volume'])
val = [n for n in t.nodes if n.type == 'VALUE']
for i in pick:
    u = (i + .6) / NF; sw = 1 - (1 - u) ** 3.4
    for n, v in zip(val, (.44 + 1.02 * sw, 1.3 + u * 1.0, max(0, 2.05 * (1 - u) ** 1.25 - .14), 9.5 * (1 - u) ** .85 * (1 - .25 * u) + .25, -.6 + 1.25 * max(0, u - .30) / .7)): n.outputs[0].default_value = v
    sc.render.filepath = os.path.join(out, f'b_{i:02d}.png'); bpy.ops.render.render(write_still=True); print('ok', i, flush=True)
