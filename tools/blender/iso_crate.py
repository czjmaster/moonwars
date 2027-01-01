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
GUMA = metal('Guma', (.03, .03, .032), rough=.8, metallic=0); MIEDZ = metal('Miedz', (.42, .17, .07), worn=(.8, .5, .3), rough=.35, metallic=.8); PAS = metal('Pas', (.68, .42, .04), worn=(.8, .6, .3), rough=.5, metallic=.05, wear=.8); EKR = glow('Ekran', (.1, .75, 1), 1.0, 4); ORAN = glow('Guziki', (1, .45, .06), 1.1, 4)
def b(x0, x1, y0, y1, d0, d1, m, bev=1.4, w='K'): return kit.box(x0, y0, x1, y1, d0, d1, m, bev, where=w)
# ── the pod (update408, jj 31.12: „kontenery lutu do poprawki, słabe są teraz … więcej detali, tak jak moduły") ──
P = lambda x, y, d: (x, y, d)
def oct_(x0, x1, y0, y1, d0, d1, c, m, bev=1.2, w='K'): return kit.beam(x0, x1, [(d0 + c, y0), (d1 - c, y0), (d1, y0 + c), (d1, y1 - c), (d1 - c, y1), (d0 + c, y1), (d0, y1 - c), (d0, y0 + c)], m, bev, where=w)
def rod(a, c, r, m, w='K', n=20, bev=.5): return kit.tube(a, c, r, m, n=n, bev=bev, where=w)
oct_(-43, 43, -15, 17, -19, 19, 5, DARK, 1.6)                                   # the inner shell
for x0, x1 in ((-40, -22), (-19, -2), (2, 19), (22, 40)):                        # four armour plates a side, seams between them
    oct_(x0, x1, -17, 18.5, -21, 21, 6, BODY, 1.4)
    b(x0 + 2.4, x1 - 2.4, -6.5, 10, -22.4, -20, STAL, 1.0); b(x0 + 4, x1 - 4, -4.6, 8, -23, -21, DARK, .7)
for x in (-32, 32): [b(x - 5, x + 5, -3 + i * 3.6, -1.2 + i * 3.6, -23.8, -21.6, STAL, .4) for i in range(3)]      # louvres
for s in (-1, 1):                                                               # end frames in her house's colour, a bumper and a lifting eye at each corner
    x = s * 44; oct_(min(x, x + s * 5), max(x, x + s * 5), -19, 20.5, -23, 23, 7, POM, 1.8); oct_(min(x + s * 4, x + s * 7), max(x + s * 4, x + s * 7), -12, 13.5, -16, 16, 5, STAL, 1.0); oct_(min(x + s * 6, x + s * 8.4), max(x + s * 6, x + s * 8.4), -8, 9.5, -12, 12, 4, DARK, .8)
    rod((x + s * 9, 1, -5), (x + s * 9, 1, 5), 1.5, POM)
    for y in (-17, 18.5):
        for d in (-20.5, 20.5): b(min(x - s * 1.5, x + s * 7), max(x - s * 1.5, x + s * 7), y - 3, y + 3, d - 3.2, d + 3.2, STAL, 1.4)
    for d in (-1, 1): kit.ring(P(x + s * 2.4, -21.5, d * 12), 3.2, .9, STAL, axis='X', where='K', n=24, m=8)
for x in (-20.5, 0, 20.5):                                                      # straps round her, a buckle on each
    for q in ((-23.2, -21.4),): b(x - 1.7, x + 1.7, -17, 18, *q, GUMA, .5)
    b(x - 2.6, x + 2.6, 8.6, 13, -24.6, -22.6, STAL, .8)
for k in range(6): kit.prism([(-41 + k * 14, 15.4), (-34 + k * 14, 15.4), (-36.6 + k * 14, 18.4), (-43.6 + k * 14, 18.4)], -21.6, -20.2, PAS, .2, where='K')
rod((-38, -13, -21.5), (38, -13, -21.5), 1.3, MIEDZ); rod((-38, -10.4, -21.9), (10, -10.4, -21.9), .9, GUMA)      # a pipe and a cable along her
[b(x - 1.6, x + 1.6, -14.6, -9.4, -22.8, -20, STAL, .5) for x in (-30, -12, 8, 30)]
b(4.6, 16.4, -5, 8.4, -25, -21, STAL, 1.2); b(6, 15, -3.6, 3, -25.8, -24, EKR, .4); [b(6 + i * 3.2, 8.2 + i * 3.2, 4.6, 6.6, -25.7, -24, ORAN, .3) for i in range(3)]      # her lock's panel
b(-15.6, -5.4, -4, 7.4, -24.4, -21, DARK, 1.0); rod((-10.5, 1.7, -26.6), (-10.5, 1.7, -23), 3.6, STAL, n=28); rod((-10.5, 1.7, -27.2), (-10.5, 1.7, -25), 1.5, DARK, n=18)
for q, w in ((RED, 'ZAMK'), (GRN, 'OTW')): b(24, 37, -15.6, -14, -22.6, -20.6, q, .4, w); b(-37, -24, -15.6, -14, -22.6, -20.6, q, .4, w); rod((38, -20, 10), (38, -25, 10), 1.9, q, w)
rod((38, -17, 10), (38, -21, 10), 2.4, STAL)
# her lid: shut, ribs over it; open, in two leaves on rams, the light of what is in her
oct_(-37, 37, -21, -15, -15, 15, 3, STAL, 1.4, 'ZAMK'); [b(-31 + i * 15.5, -27 + i * 15.5, -23, -20, -12.5, 12.5, BODY, .9, 'ZAMK') for i in range(5)]; b(-20, 20, -22.6, -20.4, -2.4, 2.4, POM, .7, 'ZAMK')
b(-35, 35, -18.6, -14, -14, 14, IN, .8, 'OTW')
for i, (x, d, r, m) in enumerate(((-25, -5, 5, STAL), (-13, 4, 6, MIEDZ), (0, -4, 5.4, BODY), (12, 5, 6, POM), (25, -3, 5, STAL))): b(x - r, x + r, -21 - i % 2 * 2, -15, d - r, d + r, m, 1.0, 'OTW'); b(x - r + 1.4, x + r - 1.4, -21.8 - i % 2 * 2, -20.6 - i % 2 * 2, d - r + 1.4, d + r - 1.4, GOLD, .4, 'OTW')
for s in (-1, 1):
    kit.beam(-36, 36, [(s * 15, -16), (s * 28, -32), (s * 31, -30), (s * 18.4, -14)], STAL, 1.3, where='OTW'); kit.beam(-30, 30, [(s * 17.4, -20.4), (s * 26, -31), (s * 27, -30.4), (s * 18.6, -19.6)], POM, .6, where='OTW')
    for x in (-30, 30): rod((x, -8, s * 19), (x, -23, s * 25), 1.4, MIEDZ, 'OTW')
kit.light(); a, e = (math.radians(v) for v in kit.AZEL); d = Vector((-math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
c = bpy.data.cameras.new('K'); c.type = 'ORTHO'; W, H = 150, 130; c.ortho_scale = W / 103.2; o = bpy.data.objects.new('K', c); bpy.context.scene.collection.objects.link(o); o.location = d * 20; o.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.camera = o
for name, off in (('crate', 'OTW'), ('crate_open', 'ZAMK')):
    for q in bpy.context.view_layer.layer_collection.children: q.exclude = q.name == off
    kit.picture(W, H, os.path.join(sys.argv[1], name + '.png'), 2, 48, 1.4); bpy.ops.render.render(write_still=True); print('ok', name, flush=True)
