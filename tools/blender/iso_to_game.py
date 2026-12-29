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
for n in ('open', 'dark', 'shut', 'gun', 'gunback', 'car', 'leaf'):
    if not os.path.exists(P(n)): print('brak', n); continue
    rgb, al = half(P(n)); b = save(n, rgb, al, 91); at[n] = dict(x=b[0], y=b[1], w=b[2] - b[0], h=b[3] - b[1], cx=W / 2, cy=H / 2)
for n in ('front', 'fronthatch'):                                    # fronthatch: the near half of the hatch in the lift's shaft, there while it is shut
    _, m = half(P(n), 2, 0); b = save(n, o_rgb, np.where(m > .97, 1, m) * o_al, 91); at[n] = dict(x=b[0], y=b[1], w=b[2] - b[0], h=b[3] - b[1], cx=W / 2, cy=H / 2)
s = np.array(Image.open(P('shadow')).convert('RGB')).astype(np.float32)[..., 0] / 255; s = np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4); lit = np.percentile(s, 95); a = np.clip(1 - s / lit, 0, 1) * .80; a = np.where(a < .03, 0, a)
im = Image.fromarray((a * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3)); a = np.array(im) / 255.; b = save('shadow', np.zeros((*a.shape, 3), np.uint8) + np.array([4, 5, 9], np.uint8), a, 80)
# (the camera, as in js/iso.js) — its own frame is 1300 x 760 about a point on the ground: written as if it were the ship's
A, E = np.radians(32), np.radians(24); r = lambda p: p[0] * np.cos(A) - p[1] * np.sin(A); u = lambda p: (p[0] * np.sin(A) + p[1] * np.cos(A)) * np.sin(E) + p[2] * np.cos(E); T, G = (4.4, 0, 1.55), (4.6, .4, -1.5)
at['shadow'] = dict(x=b[0], y=b[1], w=b[2] - b[0], h=b[3] - b[1], cx=round(650 - 103.2 * (r(G) - r(T)), 2), cy=round(380 + 103.2 * (u(G) - u(T)), 2))
uri = {}
# the hatch open: her shaft without the upper deck, no further than the deck itself was
C12 = np.cos(np.radians(12)); S = lambda x, y, d: (lambda p: (W / 2 + 103.2 * (r(p) - r(T)), H / 2 - 103.2 * (u(p) - u(T))))((x * .01, d * .01, (314 - y) * .01 / C12))
q = [S(x, y, d) for x in (277, 324) for y in (142, 167) for d in (-47, 38)]; q.sort(); cross = lambda o, a, b: (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
def chain(ps):
    h = []
    for p in ps:
        while len(h) > 1 and cross(h[-2], h[-1], p) <= 0: h.pop()
        h.append(p)
    return h[:-1]
k = Image.new('L', (W * 4, H * 4)); ImageDraw.Draw(k).polygon([(x * 4, y * 4) for x, y in chain(q) + chain(q[::-1])], fill=255); k = np.array(k.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(3)).resize((W, H), Image.LANCZOS)) / 255.
rgb, al = half(P('hole')); b = save('hole', rgb, al * k, 91); at['hole'] = dict(x=b[0], y=b[1], w=b[2] - b[0], h=b[3] - b[1], cx=W / 2, cy=H / 2)
for n, sh in (('crew', 50), ('crew_mask', 0)):
    rgb, al = half(P(n), 2, sh); Image.fromarray(np.dstack([rgb, (np.where(al < .03, 0, al) * 255).astype(np.uint8)]), 'RGBA').save(B := io.BytesIO(), 'WEBP', method=6, **(dict(quality=93, exact=True) if n == 'crew' else dict(lossless=True))); uri[n] = 'data:image/webp;base64,' + base64.b64encode(B.getvalue()).decode()
J = lambda q: json.dumps(q, separators=(',', ':'))
open(os.path.join(ART, '..', 'js', 'isodata.js'), 'w').write("/* THE 3D FIGHT'S PICTURES: where each lies, and her people's sheets (update397). Written by tools/blender/iso_to_game.py — not by hand;\n * js/iso.js fetches it, and only for the trial. */\nwindow.IsoData = {\n  at: " + J(at) + ',\n  crew: ' + J(dict(w=64, h=64, cols=8, foot=54)) + ', ground: ' + J(dict(dx=2014, dy=512)) + ',\n  sheet: ' + J(uri) + ',\n};\n'); print(J(at)[:300])
