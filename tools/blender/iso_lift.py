"""THE CAR OF HER LIFT, BY THE WALL (update411, jj 1.01: „winda jeździ na środku, a powinna pod ścianą”). The one her layers were shot with hangs on the back wall, and the wall at the lift's left hides it there
whole; drawn nearer it stood in the middle of the bay. This one runs on the near half of the wall at the lift's right, between the doorway and the open side: in plain sight, and out of everybody's way.
    python3 tools/blender/iso_lift.py <dir> [samples 24]      <dir>/car_<house>.png, 2x
    python3 tools/blender/iso_lift.py pack <dir>              art/iso_lift.webp + `cars` in js/isodata.js
Its own point: x 0 the wall it hangs on, y 0 the floor one stands on, depth 0 its middle (js/iso.js CAR)."""
import sys, os, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True
HOUSES = ('terra', 'aquarius', 'pegasus', 'phoenix'); CW, CH, PX = 96, 132, 103.2; X, Y = 400, 200
if sys.argv[1] == 'pack':
    import numpy as np
    from PIL import Image, ImageFilter
    ims, at, x = [], {}, 0
    for h in HOUSES:
        a = np.array(Image.open(os.path.join(sys.argv[2], f'car_{h}.png')).convert('RGBA')).astype(np.float32) / 255; a[..., :3] *= a[..., 3:]; ch = [np.array(Image.fromarray(a[..., j]).resize((CW, CH), Image.LANCZOS)) for j in range(4)]; al = np.clip(ch[3], 0, 1); rgb = np.clip(np.stack(ch[:3], -1) / np.maximum(al, 1e-3)[..., None], 0, 1)
        im = Image.fromarray(np.dstack([np.array(Image.fromarray((rgb * 255 + .5).astype(np.uint8)).filter(ImageFilter.UnsharpMask(radius=.9, percent=50, threshold=0))), (al * 255 + .5).astype(np.uint8)]), 'RGBA'); b = im.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox(); im = im.crop(b); ims.append((im, x)); at[h] = dict(sx=x, sy=0, w=im.width, h=im.height, rx=b[0] - CW / 2, ry=b[1] - CH / 2); x += im.width + 2
    S = Image.new('RGBA', (x, max(i.height for i, _ in ims))); [S.paste(i, (q, 0)) for i, q in ims]; p = os.path.join(HERE, '..', '..', 'art', 'iso_lift.webp'); S.save(p, quality=92, method=6)
    f = os.path.join(HERE, '..', '..', 'js', 'isodata.js'); s = open(f, encoding='utf-8').read(); line = '  cars: ' + json.dumps(at, separators=(',', ':')) + ',\n'; i = s.find('\n  cars: '); s = s[:i + 1] + line + s[s.index('\n', i + 1) + 1:] if i >= 0 else s.replace('\n  sheet: ', '\n' + line + '  sheet: ', 1); open(f, 'w', encoding='utf-8').write(s); print(S.size, os.path.getsize(p), 'B'); sys.exit()
import bpy, kit, iso_house as Hs
from iso_house import N, box, coll
out = os.path.abspath(sys.argv[1]); ns = int(sys.argv[2]) if len(sys.argv) > 2 else 24; os.makedirs(out, exist_ok=True)
for h in HOUSES:
    Hs.begin(h, 5)
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    b = lambda x0, x1, y0, y1, d0, d1, m, v=.8: box(X + x0, Y + y0, X + x1, Y + y1, d0, d1, m, v, where='WINDA')
    b(-24, 0, 0, 5, -12, 12, N.STAL, 1.2); b(-24.6, -1, -.6, 1.4, -11, 11, N.CIEMNA, .3); [b(-23.4 + i * 4.4, -21.6 + i * 4.4, -1.4, 0, -10.4, 10.4, N.JASNA, .3) for i in range(5)]; b(-25, -23, -1.2, 3, -12.6, 12.6, N.ZOLTY, .5); b(-24.6, 0, -1.2, 3, -13, -11.2, N.ZOLTY, .5)      # its floor: a grate in a yellow edge
    b(-3.2, -.6, -56, 1, -12, 12, N.STAL, 1); b(-4.4, -2.6, -47, -14, -8.4, 8.4, N.CIEMNA, .9); b(-5, -3.6, -43, -40, -6, 6, N.AMBER, .4); [b(-5, -3.4, -34 + i * 5.4, -31.4 + i * 5.4, -6, 6, N.JASNA, .4) for i in range(3)]      # the panel it hangs by
    for d in (-11.6, 9.8): b(-4.6, -.8, -58, 0, d, d + 1.8, N.POMAR, .5)
    b(-24, 0, -61, -56.4, -12, 12, N.STAL, 1.2); b(-24.6, -1, -58, -56.2, -12.6, 12.6, N.JASNA, .5); b(-16, -8, -56.8, -55.4, -5, 5, N.AMBER, .4)      # its roof and a lamp in it
    kit.light(); bpy.context.view_layer.update(); L = bpy.data.lights.new('Lampa windy', 'POINT'); L.energy = 1.6; L.color = (1, .78, .5); L.shadow_soft_size = .1; o = bpy.data.objects.new('Lampa windy', L); o.location = kit.SH.P(X - 13, Y - 46, 0); coll('WINDA').objects.link(o)
    Hs.eye(*Hs.VIEW['B'], CH / PX, kit.SH.P(X - 12, Y - 28, 0)); kit.picture(CW, CH, os.path.join(out, f'car_{h}.png'), 2, ns, 1.2); bpy.context.scene.render.use_freestyle = True; bpy.ops.render.render(write_still=True); print('ok', h, flush=True)
