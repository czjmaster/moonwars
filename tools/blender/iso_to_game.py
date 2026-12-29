"""From iso_layers.py's renders to the game (update397): python3 tools/blender/iso_to_game.py <dir> — art/iso_*.webp at the game's Full
HD pixels, trimmed, and js/isodata.js: where each one sits in the ship's 960 x 600 frame, and her people's two sheets inside it (a page opened
straight from a folder may show a picture but not read its pixels, and they are painted pixel by pixel; js/iso.js)."""
import base64, io, json, os, sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
D = sys.argv[1]; ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art')
def half(p, k=2, sharp=60):
    a = np.array(Image.open(p).convert('RGBA')).astype(np.float32) / 255; h, w = a.shape[0] // k, a.shape[1] // k; a[..., :3] *= a[..., 3:]
    ch = [np.array(Image.fromarray(a[..., i]).resize((w, h), Image.LANCZOS)) for i in range(4)] if k > 1 else [a[..., i] for i in range(4)]; al = np.clip(ch[3], 0, 1); rgb = np.clip(np.stack(ch[:3], -1) / np.maximum(al, 1e-3)[..., None], 0, 1); im = Image.fromarray((rgb * 255 + .5).astype(np.uint8))
    if sharp: im = im.filter(ImageFilter.UnsharpMask(radius=.9, percent=sharp, threshold=0))
    return np.array(im), al
def save(name, rgb, al, q=90):
    al = np.where(al < .02, 0, al); px = np.dstack([rgb, (al * 255 + .5).astype(np.uint8)]); im = Image.fromarray(px, 'RGBA'); b = im.getbbox(alpha_only=True); im.crop(b).save(os.path.join(ART, f'iso_{name}.webp'), quality=q, method=6, exact=False); return b
at = {}
P = lambda n: os.path.join(D, n + '.png'); H, W = 600, 960
o_rgb, o_al = half(P('open'))
for n in ('open', 'dark', 'shut', 'gun', 'gunback', 'car', 'leaf', 'hatch'):
    if not os.path.exists(P(n)): print('brak', n); continue
    rgb, al = half(P(n)); b = save(n, rgb, al, 91); at[n] = dict(x=b[0], y=b[1], w=b[2] - b[0], h=b[3] - b[1], cx=W / 2, cy=H / 2)
# what is drawn again over her people: the ceilings' edges, the walls to the open side (lit and dark), the deck before the lift, the decks with
# their holes (over what runs under them), the whole wall this side of the lift (update399)
d_rgb, d_al = half(P('dark'))
for n, src, rgb0, al0 in (('front', 'front', o_rgb, o_al), ('walls', 'walls', o_rgb, o_al), ('wallsdark', 'walls', d_rgb, d_al), ('slab', 'slab', o_rgb, o_al), ('bars', 'bars', o_rgb, o_al), ('barsdark', 'bars', d_rgb, d_al), ('shaft', 'shaft', o_rgb, o_al), ('shaftdark', 'shaft', d_rgb, d_al)):
    _, m = half(P(src), 2, 0); b = save(n, rgb0, np.where(m > .97, 1, m) * al0, 91); at[n] = dict(x=b[0], y=b[1], w=b[2] - b[0], h=b[3] - b[1], cx=W / 2, cy=H / 2)
s = np.array(Image.open(P('shadow')).convert('RGB')).astype(np.float32)[..., 0] / 255; s = np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4); lit = np.percentile(s, 95); a = np.clip(1 - s / lit, 0, 1) * .80; a = np.where(a < .03, 0, a)
im = Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3)); a = np.array(im) / 255.; b = save('shadow', np.zeros((*a.shape, 3), np.uint8) + np.array([4, 5, 9], np.uint8), a, 80)
# (the camera, as in js/iso.js) — its own frame is 1300 x 760 about a point on the ground: written as if it were the ship's
A, E = np.radians(32), np.radians(24); r = lambda p: p[0] * np.cos(A) - p[1] * np.sin(A); u = lambda p: (p[0] * np.sin(A) + p[1] * np.cos(A)) * np.sin(E) + p[2] * np.cos(E); T, G = (4.4, 0, 1.55), (4.6, .4, -1.5)
at['shadow'] = dict(x=b[0], y=b[1], w=b[2] - b[0], h=b[3] - b[1], cx=round(650 - 103.2 * (r(G) - r(T)), 2), cy=round(380 + 103.2 * (u(G) - u(T)), 2))
uri = {}
for n in ('crate', 'crate_open'): rgb, al = half(P(n)); b = save(n, rgb, al, 91); at[n] = dict(x=b[0], y=b[1], w=b[2] - b[0], h=b[3] - b[1], cx=65, cy=55)      # iso_crate.py
# her people (iso_people.py): each layer with its own ink, drawn here — a thin dark edge along what is seen of it
PEOPLE = sys.argv[2] if len(sys.argv) > 2 else None; uri = {}
def layer(p, ink, sharp):
    rgb, al = half(p, 2, sharp); rgb = rgb.astype(np.float32); a = Image.fromarray((al * 255).astype(np.uint8))
    if ink:
        inner = np.array(a.filter(ImageFilter.GaussianBlur(ink))).astype(np.float32) / 255; edge = np.clip((.86 - inner) / .45, 0, 1) * (al > .3); rgb *= (1 - .80 * edge)[..., None]
    return rgb.clip(0, 255).astype(np.uint8), np.where(al < .04, 0, al)
def steps(p, near, far):
    """The ink inside a man: where the depth falls away behind an edge."""
    d, al = half(p, 1, 0); d = d[..., 0].astype(np.float32) / 255; d = np.where(d <= .04045, d / 12.92, ((d + .055) / 1.055) ** 2.4); d = np.where(al > .5, d, 9); m = np.minimum.reduce([np.roll(d, (a, b), (0, 1)) for a, b in ((2, 0), (-2, 0), (0, 2), (0, -2), (1, 1), (-1, -1), (1, -1), (-1, 1))]); e = np.clip((d - m - near) / (far - near), 0, 1) * (al > .5)
    return np.array(Image.fromarray((e * 255).astype(np.uint8)).resize((e.shape[1] // 2, e.shape[0] // 2), Image.LANCZOS)).astype(np.float32) / 255
def pack(rgb, al, **k): B = io.BytesIO(); Image.fromarray(np.dstack([rgb, (al * 255 + .5).astype(np.uint8)]), 'RGBA').save(B, 'WEBP', method=6, **(k or dict(quality=90, exact=False))); return 'data:image/webp;base64,' + base64.b64encode(B.getvalue()).decode()
rgb, al = half(P('vermin')); Image.fromarray(np.dstack([rgb, (np.where(al < .03, 0, al) * 255).astype(np.uint8)]), 'RGBA').save(os.path.join(ART, 'iso_vermin.webp'), quality=92, method=6)      # iso_vermin.py: 4 x 4 pictures of 48 x 32
greys = {}
if os.path.exists(P('cat')):                                         # iso_cat.py: 8 x 4 pictures of 56 x 44, and where her fur is
    rgb, al = half(P('cat'), 2, 40); m, _ = half(P('cat_mask'), 2, 0); greys['cat'] = int(np.percentile(rgb[..., 1][(m[..., 0] > 240) & (al > .98)], 62)); Image.fromarray(np.dstack([rgb, (np.where(al < .03, 0, al) * 255).astype(np.uint8)]), 'RGBA').save(os.path.join(ART, 'iso_cat.webp'), quality=92, method=6)
    Image.fromarray(np.dstack([m, np.full(m.shape[:2], 255, np.uint8)]), 'RGBA').save(os.path.join(ART, 'iso_cat_mask.webp'), lossless=True, method=6)
if PEOPLE:
    for kind, ink, sharp, st in (('sheet', .7, 45, (.016, .030)), ('face', 1.2, 30, (.022, .05))):
        for f in sorted(os.listdir(os.path.join(PEOPLE, kind))):
            n = f[:-4]
            if n == 'depth': continue
            rgb, al = layer(os.path.join(PEOPLE, kind, f), 0 if n in ('mask', 'helmet_mask', 'visor') else ink, 0 if 'mask' in n else sharp)
            if n == 'body': rgb = (rgb * (1 - .78 * steps(os.path.join(PEOPLE, kind, 'depth.png'), *st))[..., None]).clip(0, 255).astype(np.uint8)
            uri[kind[0] + '_' + n] = pack(rgb, al, lossless=True) if 'mask' in n else pack(rgb, al)
        b, ba = half(os.path.join(PEOPLE, kind, 'body.png'), 2, 0); m, ma = half(os.path.join(PEOPLE, kind, 'mask.png'), 2, 0)      # how light the greys came out: the game divides by it
        for c, k in ((0, 'suit'), (1, 'skin')): greys[kind[0] + '_' + k] = int(np.percentile(b[..., 1][(m[..., c] > 240) & (ba > .98)], 62))
        b, ba = half(os.path.join(PEOPLE, kind, 'hair_short.png'), 2, 0); greys[kind[0] + '_hair'] = int(np.percentile(b[..., 1][ba > .98], 62))
J = lambda q: json.dumps(q, separators=(',', ':'))
open(os.path.join(ART, '..', 'js', 'isodata.js'), 'w').write("/* THE 3D FIGHT'S PICTURES: where each lies, and her people's sheets (update397). Written by tools/blender/iso_to_game.py — not by hand;\n * js/iso.js fetches it, and only for the trial. */\nwindow.IsoData = {\n  at: " + J(at) + ',\n  crew: ' + J(dict(w=80, h=80, cols=8, foot=70, face=200, greys=greys)) + ', ground: ' + J(dict(dx=2014, dy=512)) + ',\n  sheet: ' + J(uri) + ',\n};\n'); print(J(at)[:300])
