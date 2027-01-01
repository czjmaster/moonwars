"""THE MOON UNDER THE 3D FIGHT (update397): python3 tools/blender/iso_ground.py <art dir> — art/iso_ground.webp, seen from the ships' own
camera (iso_layers.py) and lit by their sun. It repeats along her course: DX px to the right it is the same ground DY px higher."""
import sys, os, numpy as np
from PIL import Image
AZEL = tuple(int(v) for v in __import__('re').search(r'AZEL = \((\d+), (\d+)\)', open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kit.py'), encoding='utf-8').read()).groups())      # the kit's, read without Blender
A, E, PX = *np.radians(AZEL), 103.2; DX, DY = 2014, 512; H = 1080 + 2 * DY
L = DX / PX / np.cos(A); h = .02; nx = round(L / h); hx = L / nx                          # one period along her course, in metres
r0, u1 = 0, H / PX; cs = [(-r * np.sin(A) + u / np.sin(E) * np.cos(A)) for r in (0, DX / PX) for u in (0, H / PX)]; D0, D1 = min(cs) - 2, max(cs) + 2; nd = int((D1 - D0) / h)
rng = np.random.default_rng(11)
def noise(beta, lo, hi):
    """Grey noise, periodic in x."""
    f = np.fft.fft2(rng.standard_normal((nd, nx))); ky, kx = np.meshgrid(np.fft.fftfreq(nd, h), np.fft.fftfreq(nx, hx), indexing='ij'); k = np.hypot(kx, ky); w = np.where((k > lo) & (k < hi), np.maximum(k, 1e-6) ** -beta, 0); q = np.real(np.fft.ifft2(f * w)); return q / q.std()
Z = noise(1.9, .03, .6) * .10 + noise(1.7, .3, 6) * .020 + noise(1.0, 4, 25) * .0024
X = np.arange(nx) * hx; D = D0 + np.arange(nd) * h
def crater(cx, cd, r, fresh=1.0):
    k = int(r * 2.3 / h) + 2; j0 = int((cd - D0) / h); a, b = max(0, j0 - k), min(nd, j0 + k)
    if a >= b: return
    i = (int(cx / hx) + np.arange(-k, k)) ; dx = i * hx - cx; Y, X_ = np.meshgrid(D[a:b] - cd, dx, indexing='ij'); an = np.arctan2(Y, X_); q = np.hypot(X_, Y) / (r * (1 + .06 * np.sin(3 * an + cx) + .04 * np.sin(5 * an + cd) + .02 * np.sin(11 * an)))
    bowl = np.where(q < 1, -.30 + .415 * np.clip(q, 0, 1) ** 3.4, .115 * np.exp(-(q - 1) * 5.5)); s = Z[a:b][:, i % nx]; Z[a:b][:, i % nx] = s
    new = s * np.where(q < 1, .72 + .28 * q ** 3, 1) + bowl * r * .55 * fresh
    for c, col in enumerate(i % nx): Z[a:b, col] = new[:, c]
for r in list(np.linspace(2.6, .8, 13)) + list(.04 + .62 * rng.random(1500) ** 6): crater(rng.uniform(0, L), rng.uniform(D0, D1), r, rng.uniform(.45, 1))
for _ in range(900):                                                 # stones: hard little domes
    r = .012 + .13 * rng.random() ** 5; cx, cd = rng.uniform(0, L), rng.uniform(D0 + 1, D1 - 1); k = int(r * 1.5 / h) + 2; j = int((cd - D0) / h); i = int(cx / hx) + np.arange(-k, k); Y, X_ = np.meshgrid(D[max(0, j - k):j + k] - cd, i * hx - cx, indexing='ij'); an = np.arctan2(Y, X_); q = np.hypot(X_, Y) / (r * (1 + .15 * np.sin(3 * an + cx * 9) + .1 * np.sin(5 * an + cd * 5)))
    if len(D[max(0, j - k):j + k]) != 2 * k: continue
    s0 = Z[j - k:j + k][:, i % nx].mean()
    for c, col_ in enumerate(i % nx): Z[j - k:j + k, col_] = np.where(q[:, c] < 1, np.maximum(Z[j - k:j + k, col_], s0 + r * .8 * np.sqrt(np.clip(1 - q[:, c] ** 3, 0, 1))), Z[j - k:j + k, col_])
S = np.array([-.86, .22, .46]); S /= np.linalg.norm(S)
gx = (np.roll(Z, -1, 1) - np.roll(Z, 1, 1)) / (2 * hx); gd = np.gradient(Z, h, axis=0); n = np.dstack([-gx, -gd, np.ones_like(Z)]); n /= np.linalg.norm(n, axis=2, keepdims=True); lam = np.clip(n @ S, 0, 1)
sh = np.zeros_like(Z); st = S[2] / np.hypot(S[0], S[1])              # what stands between the sun and the ground
for m in [1, 2, 3, 4, 6, 8, 11, 15, 20, 27, 36, 48, 64, 85]:
    dx, dd = int(round(S[0] / np.hypot(S[0], S[1]) * m * h / hx)), int(round(S[1] / np.hypot(S[0], S[1]) * m)); q = np.roll(Z, -dx, 1)[np.clip(np.arange(nd) + dd, 0, nd - 1)]
    sh = np.maximum(sh, q - Z - st * m * h)
shade = 1 / (1 + np.clip(sh, 0, None) * 160)
al = np.clip(.105 + noise(1.6, .04, 1.5) * .014 + noise(.8, 1.5, 20) * .006, .03, .3); lum = al * (2.55 * lam * shade + .14 + .16 * np.clip(n[..., 2], 0, 1))
col = np.stack([lum * 1.0, lum * 1.005, lum * 1.045], -1); srgb = np.where(col < .0031308, col * 12.92, 1.055 * np.clip(col, 1e-6, None) ** (1 / 2.4) - .055)
R, V = np.meshgrid((np.arange(DX) + .5) / PX, (H - .5 - np.arange(H)) / PX); xs = (R * np.cos(A) + V / np.sin(E) * np.sin(A)) / hx; ds = (-R * np.sin(A) + V / np.sin(E) * np.cos(A) - D0) / h
i0, j0 = np.floor(xs).astype(int), np.clip(np.floor(ds).astype(int), 0, nd - 2); fx, fd = (xs - i0)[..., None], np.clip(ds - j0, 0, 1)[..., None]; i1 = (i0 + 1) % nx; i0 %= nx
im = (srgb[j0, i0] * (1 - fx) + srgb[j0, i1] * fx) * (1 - fd) + (srgb[j0 + 1, i0] * (1 - fx) + srgb[j0 + 1, i1] * fx) * fd
Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)).save(os.path.join(sys.argv[1], 'iso_ground.webp'), quality=80, method=6); print(DX, H, im.mean())
