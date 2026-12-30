"""From iso_layers.py's renders to the game (update397): python3 tools/blender/iso_to_game.py <dir> [<people dir>] — art/iso_*.webp at the game's
Full HD pixels, trimmed, and js/isodata.js: where each one sits in the ship's 960 x 600 frame, and her people's two sheets inside it (a page opened
straight from a folder may show a picture but not read its pixels, and they are painted pixel by pixel; js/iso.js).
Since update400 only what lies in <dir> is made anew, everything else stays as it is in js/isodata.js; what lies over her people (walls, bars, the
slab before the lift) is a mask, the game cuts it out of the ship it has put together; and the modules are one sheet, art/iso_mods.webp.
HULL=raider (update401): the layers are Anubis's, art/iso_raider_*.webp, and the sheet of modules that of her house, art/iso_mods_phoenix.webp."""
import base64, io, json, os, sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
PRE, HOUSE, H, GROUND = {'scout': ('', 'terra', 600, -1.5), 'raider': ('raider_', 'phoenix', 600, -1.5), 'ra': ('ra_', 'aquarius', 700, -2.3),
    'set': ('set_', 'pegasus', 600, -1.5), 'sobek': ('sobek_', 'phoenix', 600, -1.5), 'hathor': ('hathor_', 'pegasus', 600, -1.5), 'nephthys': ('nephthys_', 'aquarius', 700, -2.3),
    'khnum': ('khnum_', 'terra', 700, -2.3), 'montu': ('montu_', 'terra', 600, -1.5)}[os.environ.get('HULL', 'scout')]      # her layers' name, her house, how high her frame is, how low the ground (as in her own script)
SHEET = 'mods' + ('' if HOUSE == 'terra' else '_' + HOUSE)
D = sys.argv[1]; ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art')
def half(p, k=2, sharp=60):
    a = np.array(Image.open(p).convert('RGBA')).astype(np.float32) / 255; h, w = a.shape[0] // k, a.shape[1] // k; a[..., :3] *= a[..., 3:]
    ch = [np.array(Image.fromarray(a[..., i]).resize((w, h), Image.LANCZOS)) for i in range(4)] if k > 1 else [a[..., i] for i in range(4)]; al = np.clip(ch[3], 0, 1); rgb = np.clip(np.stack(ch[:3], -1) / np.maximum(al, 1e-3)[..., None], 0, 1); im = Image.fromarray((rgb * 255 + .5).astype(np.uint8))
    if sharp: im = im.filter(ImageFilter.UnsharpMask(radius=.9, percent=sharp, threshold=0))
    return np.array(im), al
def save(name, rgb, al, q=90):
    al = np.where(al < .02, 0, al); px = np.dstack([rgb, (al * 255 + .5).astype(np.uint8)]); im = Image.fromarray(px, 'RGBA'); b = im.getbbox(alpha_only=True); im.crop(b).save(os.path.join(ART, f'iso_{name}.webp'), quality=q, method=6, exact=False); return b
OLD = open(os.path.join(ART, '..', 'js', 'isodata.js'), encoding='utf-8').read()
def old(key):
    """What js/isodata.js says of `key` now."""
    k = next(q for q in (key + ': ', key + ':') if q in OLD); return json.JSONDecoder().raw_decode(OLD[OLD.index(k) + len(k):].lstrip())[0]
at = old('at')
P = lambda n: os.path.join(D, n + '.png'); W = 960; have = lambda n: os.path.exists(P(n))
A, E = np.radians(32), np.radians(24); C12 = np.cos(np.radians(12)); r = lambda p: p[0] * np.cos(A) - p[1] * np.sin(A); u = lambda p: (p[0] * np.sin(A) + p[1] * np.cos(A)) * np.sin(E) + p[2] * np.cos(E); T, G = (4.4, 0, 1.55), (4.6, .4, GROUND)      # (the camera, as in js/iso.js)
def fp(x, y, d): p = (x * .01, d * .01, (314 - y) * .01 / C12); return W / 2 + (r(p) - r(T)) * 103.2, H / 2 - (u(p) - u(T)) * 103.2      # a point of hers in the frame
box = lambda b: dict(x=b[0], y=b[1], w=b[2] - b[0], h=b[3] - b[1], cx=W / 2, cy=H / 2)
for n in ('open', 'dark', 'shut', 'gun', 'gunback', 'car', 'leaf_up', 'leaf_down', 'hatch'):
    if have(n): rgb, al = half(P(n)); at[PRE + n] = box(save(PRE + n, rgb, al, 91))
if have('front'): rgb, al = half(P('open')); _, m = half(P('front'), 2, 0); at[PRE + 'front'] = box(save(PRE + 'front', rgb, np.where(m > .97, 1, m) * al, 91))      # her own side, nearer than her people
for n in ('walls', 'wall', 'near', 'bars', 'slab'):                 # masks: how far each of them is seen
    if have(n): _, m = half(P(n), 2, 0); at[PRE + n] = box(save(PRE + n, np.zeros((*m.shape, 3), np.uint8), np.where(m > .97, 1, m), 60))
# THE MODULES (update400): each as it is seen in its bay — between the posts, without what is seen through the door on its right, with what is
# seen of it through the door on its left; `rx`, `ry`: from the corner of a bay (its left wall, its ceiling, depth 0) to the corner of the picture
house = old('house') if 'house: ' in OLD else dict(terra=dict(sheet='mods', h=old('modsH'), at=old('mods')))
if os.path.exists(os.path.join(D, 'mods.json')):
    def shape(*polys):
        """Coverage of polygons in the frame, the second and later ones: (sign, points)."""
        k = 4; out = np.zeros((H, W), np.float32)
        for sign, pts in polys: im = Image.new('L', (W * k, H * k), 0); ImageDraw.Draw(im).polygon([(x * k, y * k) for x, y in pts], fill=255); q = np.array(im.resize((W, H), Image.BOX)).astype(np.float32) / 255; out = np.maximum(out, q) if sign > 0 else out * (1 - q)
        return out
    hole = lambda x, y, w=150: [fp(a, b, -48) for a, b in ((x + 2.4, y + 1), (x + w - 2.4, y + 1), (x + w - 2.4, y + 85), (x + 2.4, y + 85))]; door = lambda x, y: [fp(x - 4.4, y + b, d) for d, b in ((-17.8, 25.5), (9.8, 25.5), (9.8, 84), (-17.8, 84))]
    cells = []
    for kind, (pic, x, y) in json.load(open(os.path.join(D, 'mods.json'))).items():
        (lit, _), (dim, _), (_, m) = half(P(pic)), half(P(pic + '_dark')), half(P(pic + '_mask'), 2, 0); al = np.where(m > .97, 1, m) * shape((1, hole(x, y)), (-1, door(x + 150, y)), (1, door(x, y))); al = np.where(al < .02, 0, al); ys, xs = np.nonzero(al); b = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1; o = fp(x, y, 0)
        cells.append((kind, [np.dstack([q, (al * 255 + .5).astype(np.uint8)])[b[1]:b[3], b[0]:b[2]] for q in (lit, dim)], round(b[0] - o[0], 2), round(b[1] - o[1], 2)))
    h_ = max(c[1][0].shape[0] for c in cells) + 2; sheet_ = np.zeros((h_ * 2, sum(c[1][0].shape[1] + 2 for c in cells), 4), np.uint8); sx = 0; mods = {}
    for kind, L, rx, ry in cells:
        h, w = L[0].shape[:2]; mods[kind] = dict(sx=sx, w=w, h=h, rx=rx, ry=ry)
        for i, q in enumerate(L): sheet_[i * h_:i * h_ + h, sx:sx + w] = q
        sx += w + 2
    Image.fromarray(sheet_, 'RGBA').save(os.path.join(ART, f'iso_{SHEET}.webp'), quality=90, method=6, exact=False); house[HOUSE] = dict(sheet=SHEET, h=h_, at=mods); print(SHEET, sheet_.shape, list(mods))
if have('shadow'):
    q = np.array(Image.open(P('shadow')).convert('RGB')).astype(np.float32)[..., 0] / 255; q = np.where(q <= .04045, q / 12.92, ((q + .055) / 1.055) ** 2.4); lit = np.percentile(q, 95); a = np.clip(1 - q / lit, 0, 1) * .80; a = np.where(a < .03, 0, a)
    im = Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3)); a = np.array(im) / 255.; b = save(PRE + 'shadow', np.zeros((*a.shape, 3), np.uint8) + np.array([4, 5, 9], np.uint8), a, 80)
    # its own frame is 1300 x 760 about a point on the ground: written as if it were the ship's
    at[PRE + 'shadow'] = dict(x=b[0], y=b[1], w=b[2] - b[0], h=b[3] - b[1], cx=round(650 - 103.2 * (r(G) - r(T)), 2), cy=round(380 + 103.2 * (u(G) - u(T)), 2))
for n in [q for q in ('crate', 'crate_open') if have(q)]: rgb, al = half(P(n)); b = save(n, rgb, al, 91); at[n] = dict(x=b[0], y=b[1], w=b[2] - b[0], h=b[3] - b[1], cx=65, cy=55)      # iso_crate.py
# her people (iso_people.py): each layer with its own ink, drawn here — a thin dark edge along what is seen of it
PEOPLE = sys.argv[2] if len(sys.argv) > 2 else None; uri = old('sheet')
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
if have('vermin'): rgb, al = half(P('vermin')); Image.fromarray(np.dstack([rgb, (np.where(al < .03, 0, al) * 255).astype(np.uint8)]), 'RGBA').save(os.path.join(ART, 'iso_vermin.webp'), quality=92, method=6)      # iso_vermin.py: 8 x 4 pictures of 48 x 32
greys = old('crew')['greys']
if os.path.exists(P('cat')):                                         # iso_cat.py: 8 x 4 pictures of 56 x 44, and where her fur is
    rgb, al = half(P('cat'), 2, 40); m, _ = half(P('cat_mask'), 2, 0); greys['cat'] = int(np.percentile(rgb[..., 1][(m[..., 0] > 240) & (al > .98)], 62)); Image.fromarray(np.dstack([rgb, (np.where(al < .03, 0, al) * 255).astype(np.uint8)]), 'RGBA').save(os.path.join(ART, 'iso_cat.webp'), quality=92, method=6)
    Image.fromarray(np.dstack([m, np.full(m.shape[:2], 255, np.uint8)]), 'RGBA').save(os.path.join(ART, 'iso_cat_mask.webp'), lossless=True, method=6)
if PEOPLE:
    for kind, ink, sharp, st in (('sheet', .7, 45, (.016, .030)), ('face', 1.2, 30, (.022, .05))):
        if not os.path.isdir(os.path.join(PEOPLE, kind)): continue
        T_ = os.path.join(PEOPLE, kind, 'from.txt'); first = int(open(T_).read()) if os.path.exists(T_) else 0      # only the lower rows are new: the upper ones as the game has them
        def under(n, rgb, al):
            o = np.array(Image.open(io.BytesIO(base64.b64decode(uri[n].split(',')[1]))).convert('RGBA'))[:first * 80]; return np.vstack([o[..., :3], rgb]), np.vstack([o[..., 3].astype(np.float32) / 255, al])
        for f in sorted(os.listdir(os.path.join(PEOPLE, kind))):
            n = f[:-4]
            if n == 'depth' or not f.endswith('.png'): continue
            rgb, al = layer(os.path.join(PEOPLE, kind, f), 0 if n in ('mask', 'helmet_mask', 'visor') else ink, 0 if 'mask' in n else sharp)
            if n == 'body': rgb = (rgb * (1 - .78 * steps(os.path.join(PEOPLE, kind, 'depth.png'), *st))[..., None]).clip(0, 255).astype(np.uint8)
            if first: rgb, al = under(kind[0] + '_' + n, rgb, al)
            uri[kind[0] + '_' + n] = pack(rgb, al, lossless=True) if 'mask' in n else pack(rgb, al, quality=94, exact=False) if first else pack(rgb, al)
        if first or not os.path.exists(os.path.join(PEOPLE, kind, 'body.png')): continue
        b, ba = half(os.path.join(PEOPLE, kind, 'body.png'), 2, 0); m, ma = half(os.path.join(PEOPLE, kind, 'mask.png'), 2, 0)      # how light the greys came out: the game divides by it
        for c, k in ((0, 'suit'), (1, 'skin')): greys[kind[0] + '_' + k] = int(np.percentile(b[..., 1][(m[..., c] > 240) & (ba > .98)], 62))
        b, ba = half(os.path.join(PEOPLE, kind, 'hair_short.png'), 2, 0); greys[kind[0] + '_hair'] = int(np.percentile(b[..., 1][ba > .98], 62))
for n in ('cat', 'cat_mask'): uri[n] = 'data:image/webp;base64,' + base64.b64encode(open(os.path.join(ART, f'iso_{n}.webp'), 'rb').read()).decode()      # her fur is painted pixel by pixel too: opened from a folder the game may not read a file's pixels (update400)
J = lambda q: json.dumps(q, separators=(',', ':'))
open(os.path.join(ART, '..', 'js', 'isodata.js'), 'w', encoding='utf-8').write("/* THE 3D FIGHT'S PICTURES: where each lies, and her people's sheets (update397). Written by tools/blender/iso_to_game.py — not by hand;\n * js/iso.js fetches it, and only for the trial. */\nwindow.IsoData = {\n  at: " + J(at) + ',\n  crew: ' + J(dict(w=80, h=80, cols=8, foot=70, face=200, greys=greys)) + ', ground: ' + J(dict(dx=2014, dy=512)) + ',\n  house: ' + J(house) + ',\n  sheet: ' + J(uri) + ',\n};\n'); print(J(at)[:300])
