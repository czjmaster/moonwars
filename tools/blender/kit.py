"""Moon Wars in Blender: one picture pixel of the game = 0.01 m, the camera from the side and a little from above.
Everything is given in the pixels of the game's own picture (x to the right, y down), depth d in the same pixels: 0 is the plane of
the windows, minus is towards the eye."""
import bpy, bmesh, math, os, random
from mathutils import Vector, Matrix
U = 0.01
PHI = math.radians(12)                      # how much of the tops is seen
AZEL = (32, 24)                                                      # THE EYE of the whole 3D view, in degrees: how far round her side, how high. js/iso.js holds the same two numbers. (20, 26) was tried in update409 and taken back in update410: longer hulls, less room in the bays, doors and plates hard to see
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene
class Sheet:
    """(x, y) is where the point is SEEN on the picture when it stands at depth `ref` (its own depth if not said)."""
    def __init__(s, w, h): s.w, s.h = w, h
    def P(s, x, y, d=0.0, ref=None):
        r = d if ref is None else ref
        return Vector((x * U, d * U, (s.h - y - r * math.sin(PHI)) * U / math.cos(PHI)))
SH = None
def sheet(w, h):
    global SH; SH = Sheet(w, h); return SH
COL = {}
def coll(name):
    if name not in COL:
        c = bpy.data.collections.new(name); bpy.context.scene.collection.children.link(c); COL[name] = c
    return COL[name]
def _obj(name, me, mat, where='STATEK', bev=0, seg=2, smooth=True):
    o = bpy.data.objects.new(name, me); coll(where).objects.link(o)
    if mat: me.materials.append(mat)
    if bev:
        m = o.modifiers.new('Fazka', 'BEVEL'); m.width = bev * U; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(28); m.harden_normals = True
    if smooth:
        for p in me.polygons: p.use_smooth = True
    return o
def prism(pts, d0, d1, mat, bev=2.0, seg=2, name='plyta', where='STATEK'):
    """A plate cut to `pts` (px), from depth d0 (nearer) to d1."""
    bm = bmesh.new(); f = [bm.verts.new(SH.P(x, y, d0)) for x, y in pts]; b = [bm.verts.new(SH.P(x, y, d1, d0)) for x, y in pts]; n = len(pts)
    bm.faces.new(f); bm.faces.new(list(reversed(b)))
    for i in range(n): j = (i + 1) % n; bm.faces.new([f[j], f[i], b[i], b[j]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return _obj(name, me, mat, where, bev, seg)
def box(x0, y0, x1, y1, d0, d1, mat, bev=2.0, **k): return prism([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], d0, d1, mat, bev, **k)
def beam(x0, x1, prof, mat, bev=1.6, seg=2, name='belka', where='STATEK', s0=0.0, s1=0.0):
    """A bar along the ship: its cut is given as (depth, y seen at that depth), the ends may lean (s0, s1: px more at the bottom)."""
    ys = [p[1] for p in prof]; lo, hi = min(ys), max(ys); t = lambda y: (y - lo) / ((hi - lo) or 1)
    bm = bmesh.new(); a = [bm.verts.new(SH.P(x0 + s0 * t(y), y, d)) for d, y in prof]; b = [bm.verts.new(SH.P(x1 + s1 * t(y), y, d)) for d, y in prof]; n = len(prof)
    bm.faces.new(a); bm.faces.new(list(reversed(b)))
    for i in range(n): j = (i + 1) % n; bm.faces.new([a[j], a[i], b[i], b[j]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return _obj(name, me, mat, where, bev, seg)
def lathe(cy, d, prof, mat, n=72, name='dysza', where='STATEK', bev=0.8, cap=True):
    """Turned on a lathe along the ship: prof is (x, radius)."""
    c = SH.P(0, cy, d); bm = bmesh.new(); rows = []
    for x, r in prof: rows.append([bm.verts.new((x * U, c.y + math.cos(2 * math.pi * i / n) * r * U, c.z + math.sin(2 * math.pi * i / n) * r * U)) for i in range(n)])
    for a, b in zip(rows, rows[1:]):
        for i in range(n): j = (i + 1) % n; bm.faces.new([a[i], a[j], b[j], b[i]])
    if cap: bm.faces.new(rows[0]); bm.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    return _obj(name, me, mat, where, bev, 2)
def taper(objs, x0, x1, k):
    """Draws the depth in towards the tip (x1) and leaves the outline on the picture where it was."""
    for o in objs:
        if o.type != 'MESH': continue
        M = o.matrix_world.copy(); I = M.inverted()
        for v in o.data.vertices:
            p = M @ v.co; t = max(0.0, min(1.0, (p.x / U - x0) / (x1 - x0))); y = p.y * (1 - k * t); p.z += (p.y - y) * math.tan(PHI); p.y = y; v.co = I @ p
def tube(a, b, r, mat, r2=None, n=40, bev=1.0, name='walec', where='STATEK', cap=True):
    """A cylinder (or a cone) between two points (x, y, d)."""
    A, B = SH.P(*a), SH.P(*b); v = B - A; L = v.length; bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=cap, segments=n, radius1=r * U, radius2=(r if r2 is None else r2) * U, depth=L)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = _obj(name, me, mat, where, bev, 2)
    o.matrix_world = Matrix.Translation((A + B) / 2) @ v.to_track_quat('Z', 'Y').to_matrix().to_4x4(); return o
def ring(c, r, t, mat, axis='Z', where='STATEK', n=56, m=14):
    bpy.ops.mesh.primitive_torus_add(major_radius=r * U, minor_radius=t * U, major_segments=n, minor_segments=m); o = bpy.context.object; o.location = SH.P(*c)
    if axis == 'X': o.rotation_euler = (0, math.pi / 2, 0)
    if axis == 'Y': o.rotation_euler = (math.pi / 2, 0, 0)
    for q in list(o.users_collection): q.objects.unlink(o)
    coll(where).objects.link(o); o.data.materials.append(mat)
    for p in o.data.polygons: p.use_smooth = True
    return o
def collar(cx, cy, d, r, rin, h, mat, bev=1.2, where='STATEK', n=56):
    """A standing ring with a hole: a gun's socket. cy: its top (px), h: its height."""
    bm = bmesh.new(); top = SH.P(cx, cy, d); z0 = top.z - h * U; rows = []
    for rr, z in ((r, z0), (r, top.z), (rin, top.z), (rin, z0 + 0.2 * h * U)):
        rows.append([bm.verts.new((top.x + math.cos(2 * math.pi * i / n) * rr * U, top.y + math.sin(2 * math.pi * i / n) * rr * U, z)) for i in range(n)])
    for a, b in zip(rows, rows[1:]):
        for i in range(n): j = (i + 1) % n; bm.faces.new([a[i], a[j], b[j], b[i]])
    bm.faces.new(rows[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('gniazdo'); bm.to_mesh(me); bm.free()
    return _obj('gniazdo', me, mat, where, bev, 2)
_BOLT = {}
def bolt(x, y, d, mat, r=1.7):
    k = (mat.name, r)
    if k not in _BOLT:
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=r * U); me = bpy.data.meshes.new('nit'); bm.to_mesh(me); bm.free(); me.materials.append(mat)
        for p in me.polygons: p.use_smooth = True
        _BOLT[k] = me
    o = bpy.data.objects.new('nit', _BOLT[k]); o.location = SH.P(x, y, d); o.scale = (1, 0.6, 1); coll('NITY').objects.link(o); return o
def pipe(pts, r, mat, where='STATEK'):
    cu = bpy.data.curves.new('rura', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r * U; cu.bevel_resolution = 5; sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts): v = SH.P(*q); p.co = (v.x, v.y, v.z, 1)
    o = bpy.data.objects.new('rura', cu); coll(where).objects.link(o); cu.materials.append(mat); return o
def arc(cx, cy, r, a0, a1, d, n=9): return [(cx + math.cos(math.radians(a0 + (a1 - a0) * i / (n - 1))) * r, cy + math.sin(math.radians(a0 + (a1 - a0) * i / (n - 1))) * r, d) for i in range(n)]
# ── materials ──
def metal(name, base, worn=(0.55, 0.52, 0.48), rough=0.48, metallic=0.55, wear=0.75, dirt=0.75, grain=0.35, scale=9.0, edge=3.0, vary=0.16, soot=0.0):
    """Painted or bare metal: each plate its own tone, stains and fine grain, scratches, dirt in the corners, the edges rubbed bright."""
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; n.clear()
    def N(t, **k):
        q = n.new(t)
        for a, v in k.items(): setattr(q, a, v)
        return q
    def rng(src, a, b, c=0.0, d=1.0):
        q = N('ShaderNodeMapRange'); q.inputs['From Min'].default_value = a; q.inputs['From Max'].default_value = b; q.inputs['To Min'].default_value = c; q.inputs['To Max'].default_value = d; l.new(src, q.inputs['Value']); return q.outputs[0]
    def mul(a, b):
        q = N('ShaderNodeMath', operation='MULTIPLY'); l.new(a, q.inputs[0])
        if isinstance(b, (int, float)): q.inputs[1].default_value = b
        else: l.new(b, q.inputs[1])
        return q.outputs[0]
    def noise(sc, det=5, ro=0.6, stretch=None):
        q = N('ShaderNodeTexNoise'); q.inputs['Scale'].default_value = sc; q.inputs['Detail'].default_value = det; q.inputs['Roughness'].default_value = ro
        if stretch: mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; l.new(geo.outputs['Position'], mp.inputs['Vector']); l.new(mp.outputs[0], q.inputs['Vector'])
        else: l.new(geo.outputs['Position'], q.inputs['Vector'])
        return q.outputs['Fac']
    geo = N('ShaderNodeNewGeometry'); out = N('ShaderNodeOutputMaterial'); b = N('ShaderNodeBsdfPrincipled'); l.new(b.outputs[0], out.inputs[0]); b.inputs['Metallic'].default_value = metallic
    big, fine, streak = noise(scale * 0.55, 6, 0.62), noise(62, 3, 0.7), noise(20, 4, 0.6, (1.0, 1.0, 0.10))
    # tone: stains × grain × rain streaks × the plate's own
    info = N('ShaderNodeObjectInfo'); tone = mul(mul(rng(big, 0.34, 0.66, 1 - grain, 1 + grain), rng(fine, 0.30, 0.70, 1 - grain * 0.55, 1 + grain * 0.55)), mul(rng(streak, 0.35, 0.65, 1 - grain * 0.45, 1 + grain * 0.35), rng(info.outputs['Random'], 0, 1, 1 - vary, 1 + vary)))
    # dirt in the corners
    ao = N('ShaderNodeAmbientOcclusion', samples=6); ao.inputs['Distance'].default_value = 8 * U; tone = mul(tone, rng(ao.outputs['AO'], 0.30, 0.95, 1 - dirt, 1.0))
    if soot:
        sep = N('ShaderNodeSeparateXYZ'); l.new(geo.outputs['Position'], sep.inputs[0]); tone = mul(tone, rng(sep.outputs['X'], 0.2, 1.7, 1 - soot, 1.0))
    col = N('ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY'); col.inputs[0].default_value = 1; col.inputs[6].default_value = (*base, 1); l.new(tone, col.inputs[7])
    # rubbed edges and scratches
    bev = N('ShaderNodeBevel', samples=8); bev.inputs['Radius'].default_value = edge * U
    dot = N('ShaderNodeVectorMath', operation='DOT_PRODUCT'); l.new(geo.outputs['True Normal'], dot.inputs[0]); l.new(bev.outputs[0], dot.inputs[1]); ed = rng(dot.outputs['Value'], 0.992, 0.90)
    chip = rng(noise(34, 6, 0.75), 0.33, 0.50); ew = mul(mul(ed, chip), wear)
    scr = mul(rng(noise(26, 3, 0.55, (0.35, 1, 2.6)), 0.665, 0.70), rng(noise(5, 2, 0.5), 0.50, 0.60)); mx = N('ShaderNodeMath', operation='MAXIMUM'); l.new(ew, mx.inputs[0]); l.new(mul(scr, 0.55 * wear), mx.inputs[1])
    wm = N('ShaderNodeMix', data_type='RGBA'); wm.inputs[7].default_value = (*worn, 1); l.new(mx.outputs[0], wm.inputs[0]); l.new(col.outputs[2], wm.inputs[6]); l.new(wm.outputs[2], b.inputs['Base Color'])
    l.new(rng(big, 0.3, 0.7, max(0.05, rough - 0.14), min(1, rough + 0.16)), b.inputs['Roughness'])
    bu = N('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.22; bu.inputs['Distance'].default_value = 0.01; l.new(fine, bu.inputs['Height']); l.new(bu.outputs[0], b.inputs['Normal'])
    m.diffuse_color = (*base, 1); return m
def glow(name, c, see=1.2, lit=9.0, c2=None):
    """A lamp or a lit pane: `see` for the eye, `lit` for what stands by it; c2: its lower colour."""
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; n.clear()
    out = n.new('ShaderNodeOutputMaterial'); e = n.new('ShaderNodeEmission'); g = n.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = 0.12; add = n.new('ShaderNodeAddShader'); fr = n.new('ShaderNodeFresnel'); mx = n.new('ShaderNodeMixShader'); tr = n.new('ShaderNodeBsdfDiffuse'); tr.inputs['Color'].default_value = (0, 0, 0, 1)
    lp = n.new('ShaderNodeLightPath'); mr = n.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = lit; mr.inputs['To Max'].default_value = see; l.new(lp.outputs['Is Camera Ray'], mr.inputs['Value']); l.new(mr.outputs[0], e.inputs['Strength'])
    if c2:
        geo = n.new('ShaderNodeTexCoord'); sep = n.new('ShaderNodeSeparateXYZ'); l.new(geo.outputs['Generated'], sep.inputs[0]); mc = n.new('ShaderNodeMix'); mc.data_type = 'RGBA'; mc.inputs[6].default_value = (*c2, 1); mc.inputs[7].default_value = (*c, 1); l.new(sep.outputs['Z'], mc.inputs[0]); l.new(mc.outputs[2], e.inputs['Color'])
    else: e.inputs['Color'].default_value = (*c, 1)
    l.new(fr.outputs[0], mx.inputs[0]); l.new(tr.outputs[0], mx.inputs[1]); l.new(g.outputs[0], mx.inputs[2]); l.new(e.outputs[0], add.inputs[0]); l.new(mx.outputs[0], add.inputs[1]); l.new(add.outputs[0], out.inputs[0]); m.diffuse_color = (*c, 1); return m
# ── the eye, the light, the picture ──
def camera(w, h, at_d=0.0):
    c = bpy.data.cameras.new('Kamera gry'); c.type = 'ORTHO'; c.ortho_scale = max(w, h) * U; c.clip_end = 100; o = bpy.data.objects.new('Kamera gry', c); bpy.context.scene.collection.objects.link(o)
    mid = SH.P(w / 2, h / 2, 0); back = Vector((0, -math.cos(PHI), math.sin(PHI))); o.location = mid + back * 20; o.rotation_euler = (math.pi / 2 - PHI, 0, 0); bpy.context.scene.camera = o; return o
def sun(name, rot, k, col=(1, 1, 1), ang=6):
    s = bpy.data.lights.new(name, 'SUN'); s.energy = k; s.color = col; s.angle = math.radians(ang); o = bpy.data.objects.new(name, s); o.rotation_euler = [math.radians(a) for a in rot]; bpy.context.scene.collection.objects.link(o); return o
def light():
    sun('Slonce', (50, -40, 0), 4.9, (1.0, 0.93, 0.83), 5); sun('Wypelnienie', (78, 30, 0), 0.45, (0.55, 0.70, 1.0), 40); sun('Kontra', (-55, 24, 0), 1.5, (0.56, 0.72, 1.0), 10)
    w = bpy.data.worlds.new('Swiat'); bpy.context.scene.world = w; w.use_nodes = True; b = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground'); b.inputs[0].default_value = (0.20, 0.23, 0.30, 1); b.inputs[1].default_value = 0.42
def picture(w, h, path, k=2, samples=48, ink=1.5):
    s = bpy.context.scene; r = s.render; r.engine = 'CYCLES'; s.cycles.samples = samples; s.cycles.use_denoising = True; s.cycles.device = 'CPU'; r.resolution_x, r.resolution_y, r.resolution_percentage = w, h, int(100 * k)
    r.film_transparent = True; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'; r.filepath = path
    vl = s.view_layers[0]
    if ink:
        r.use_freestyle = True; r.line_thickness_mode = 'ABSOLUTE'; fs = vl.freestyle_settings; fs.crease_angle = math.radians(140)
        old = [q for q in fs.linesets if q.name not in ('Srodek', 'Kontur')]
        for q in old: fs.linesets.remove(q)
        for nm, th, al, ext in (('Srodek', ink * 0.62, 0.80, False), ('Kontur', ink, 0.96, True)):
            if nm in [q.name for q in fs.linesets]: continue        # once: taking a set away takes its collection out of the saved file
            ls = fs.linesets.new(nm); ls.select_silhouette = not ext; ls.select_border = not ext; ls.select_crease = False; ls.select_external_contour = ext
            if 'NITY' in bpy.data.collections: ls.select_by_collection = True; ls.collection = bpy.data.collections['NITY']; ls.collection_negation = 'EXCLUSIVE'
            st = bpy.data.linestyles.new(nm); ls.linestyle = st; st.color = (0.010, 0.009, 0.012); st.thickness = max(1.0, th * k); st.alpha = al
def window(x0, y0, x1, y1, w, h):
    r = bpy.context.scene.render; r.use_border = True; r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0 / w, x1 / w, 1 - y1 / h, 1 - y0 / h
# ── the pen without Freestyle (update408): on a tower of 4000 parts, or a whole room, Freestyle takes half an hour and all the memory there is ──
def pen(path, k=2, ink=1.4):
    """Draws the ink on the picture just rendered at `path`: the scene once more, one ray to a pixel, as depth and as numbers of its parts; a line goes where something ends in front of something else."""
    import numpy as np
    s = bpy.context.scene; r = s.render; vl = s.view_layers[0]; m = bpy.data.materials.get('PIORO')
    if not m:
        m = bpy.data.materials.new('PIORO'); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; n.clear(); c = n.new('ShaderNodeCameraData'); o = n.new('ShaderNodeObjectInfo'); q = n.new('ShaderNodeCombineColor'); e = n.new('ShaderNodeEmission'); u = n.new('ShaderNodeOutputMaterial')
        l.new(c.outputs['View Z Depth'], q.inputs[0]); l.new(o.outputs['Random'], q.inputs[1]); l.new(q.outputs[0], e.inputs[0]); l.new(e.outputs[0], u.inputs[0])
    lc = vl.layer_collection.children; hid = [c for c in lc if c.name.startswith('NITY') and not c.exclude]; keep = (r.use_freestyle, s.cycles.samples, s.cycles.use_denoising, s.cycles.pixel_filter_type, r.image_settings.file_format, r.image_settings.color_depth, s.view_settings.view_transform, r.filepath)
    for c in hid: c.exclude = True
    vl.material_override = m; r.use_freestyle = False; s.cycles.samples = 1; s.cycles.use_denoising = False; s.cycles.pixel_filter_type = 'BOX'; r.image_settings.file_format = 'OPEN_EXR'; r.image_settings.color_depth = '32'; s.view_settings.view_transform = 'Raw'; r.filepath = path + '.exr'; bpy.ops.render.render(write_still=True)
    vl.material_override = None; r.use_freestyle, s.cycles.samples, s.cycles.use_denoising, s.cycles.pixel_filter_type, r.image_settings.file_format, _, s.view_settings.view_transform, r.filepath = keep; r.image_settings.color_depth = '8'
    for c in hid: c.exclude = False
    i = bpy.data.images.load(path + '.exr'); w, h = i.size; a = np.empty(w * h * 4, np.float32); i.pixels.foreach_get(a); a = a.reshape(h, w, 4)[::-1]; bpy.data.images.remove(i); os.remove(path + '.exr')
    some = a[..., 3] > .5; d = np.where(some, a[..., 0], 1e3); part = a[..., 1]
    def near(f, x, y):
        p = np.pad(f, 1, mode='edge'); return p[1 + y:1 + y + h, 1 + x:1 + x + w]
    line = np.zeros((h, w), bool)
    for x, y in ((1, 0), (0, 1), (1, 1), (1, -1)):
        for t in (1, -1):                                              # this one is in front, the next one further off than her own slope explains
            n_, b_ = near(d, x * t, y * t), near(d, -x * t, -y * t); step = (n_ - d) - np.clip(d - b_, -.03, .03); line |= some & (((near(part, x * t, y * t) != part) & (step > .011)) | (step > .05))
    rim = some & ~np.minimum.reduce([near(some, x, y) for x, y in ((1, 0), (-1, 0), (0, 1), (0, -1))])
    def fat(f, rad):
        o = np.zeros((h, w), np.float32); R_ = int(math.ceil(rad)); g = np.pad(f.astype(np.float32), R_)
        for x in range(-R_, R_ + 1):
            for y in range(-R_, R_ + 1): c = max(0, min(1, rad + .5 - math.hypot(x, y))); o = np.maximum(o, c * g[R_ + y:R_ + y + h, R_ + x:R_ + x + w]) if c else o
        return o
    al = np.maximum(fat(line, ink * .31 * k) * .80, fat(rim, ink * .85 * k) * .96)
    i = bpy.data.images.load(path); i.colorspace_settings.name = 'Non-Color'; i.alpha_mode = 'STRAIGHT'; p = np.empty(w * h * 4, np.float32); i.pixels.foreach_get(p); p = p.reshape(h, w, 4)[::-1].copy(); bpy.data.images.remove(i)
    out = al + p[..., 3] * (1 - al); rgb = (np.array((.103, .098, .113)) * al[..., None] + p[..., :3] * (p[..., 3] * (1 - al))[..., None]) / np.maximum(out, 1e-4)[..., None]
    from PIL import Image
    Image.fromarray((np.dstack([rgb, out]).clip(0, 1) * 255 + .5).astype(np.uint8), 'RGBA').save(path)
