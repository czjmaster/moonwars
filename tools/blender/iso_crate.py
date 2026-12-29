"""THE CRATE THAT FLOATS OUT OF A WRECK, in view B (update398): python3 tools/blender/iso_crate.py <out dir> -> crate.png (sealed),
crate_open.png. The same camera and light as her (iso_layers.py); iso_to_game.py takes them into the game."""
import sys, os, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
import bpy, kit
from mathutils import Vector
from kit import U, metal, glow
kit.reset(); kit.COL.clear()
class Plain(kit.Sheet):
    def P(s, x, y, d=0.0, ref=None): return Vector((x * U, d * U, -y * U))
kit.SH = Plain(10, 10)
BODY = metal('Skrzynia', (.20, .17, .14), worn=(.55, .45, .34), rough=.5, metallic=.35, wear=.9, dirt=.7); DARK = metal('Ciemna', (.05, .045, .04), worn=(.3, .25, .2), rough=.6, metallic=.3); POM = metal('Pomarancz', (.62, .19, .02), worn=(.8, .5, .3), rough=.45, metallic=.05, wear=.8); STAL = metal('Stal', (.26, .25, .24), worn=(.7, .65, .6), rough=.4, metallic=.6); IN = metal('Srodek', (.02, .018, .016), rough=.9)
RED = glow('Czerwona', (1, .12, .08), 1.2, 6); GRN = glow('Zielona', (.1, 1, .45), 1.2, 6); GOLD = glow('Zawartosc', (1, .62, .15), 1.1, 14)
def b(x0, x1, y0, y1, d0, d1, m, bev=1.4, w='K'): return kit.box(x0, y0, x1, y1, d0, d1, m, bev, where=w)
b(-40, 40, -13, 15, -17, 17, BODY, 2.4)
for x in range(-30, 31, 12): b(x - 2, x + 2, -14.4, 16, -18.6, 18.6, DARK, 1.2)
for x0, x1 in ((-42, -34), (34, 42)): b(x0, x1, -15.5, 17, -19.5, 19.5, POM, 2.4); b(x0 + 1.4, x1 - 1.4, -6, 8, -20.6, 20.6, STAL, 1.4)
for x in (-41, 41):
    for y in (-14.5, 16):
        for d in (-18.5, 18.5): b(x - 3, x + 3, y - 2.6, y + 2.6, d - 3, d + 3, STAL, 1.4)
b(-9, 9, -4, 9, -21, -17, STAL, 1.6); b(-6, 6, -1, 5, -22, -19, DARK, .8)
b(-3.4, 3.4, .4, 3.6, -22.6, -21, RED, .6, 'ZAMK'); b(-3.4, 3.4, .4, 3.6, -22.6, -21, GRN, .6, 'OTW')
b(-32, 32, -16.6, -12, -14, 14, STAL, 1.8, 'ZAMK'); b(-26, 26, -18, -16, -3, 3, POM, 1, 'ZAMK')
b(-32, 32, -16, -12.6, -14, 14, IN, .8, 'OTW'); b(-27, 27, -16.6, -14.6, -10, 10, GOLD, .8, 'OTW')
for s in (-1, 1): kit.beam(-32, 32, [(s * 14, -13), (s * 25, -27), (s * 27.5, -25.6), (s * 16.5, -11.6)], STAL, 1.2, where='OTW'); kit.beam(-24, 24, [(s * 17, -17.6), (s * 23, -25.4), (s * 24, -24.8), (s * 18, -17)], POM, .6, where='OTW')
kit.light(); a, e = math.radians(32), math.radians(24); d = Vector((-math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
c = bpy.data.cameras.new('K'); c.type = 'ORTHO'; W, H = 130, 110; c.ortho_scale = W / 103.2; o = bpy.data.objects.new('K', c); bpy.context.scene.collection.objects.link(o); o.location = d * 20; o.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.camera = o
for name, off in (('crate', 'OTW'), ('crate_open', 'ZAMK')):
    for q in bpy.context.view_layer.layer_collection.children: q.exclude = q.name == off
    kit.picture(W, H, os.path.join(sys.argv[1], name + '.png'), 2, 48, 1.4); bpy.ops.render.render(write_still=True); print('ok', name, flush=True)
