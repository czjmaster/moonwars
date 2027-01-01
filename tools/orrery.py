"""THE SOLAR SYSTEM, PAINTED BY ITS OWN RULES (update411, jj 1.01: „mapa Układu Słonecznego ładniejsza, jeśli się da”): no photographs and no image generator — every body is a ball with its own weather worked out
point by point (fractal noise on the sphere), lit flat here; the day and the night on it are the game's, for the Sun is in the middle of the map. And the sky behind: the Milky Way across it, dust, stars.
    python3 tools/orrery.py      -> art/orrery.webp (cells of 220 px, the order of BODIES), art/orrery_sky.webp"""
import os, numpy as np
from PIL import Image, ImageFilter
ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'art'); N = 220; K = 2; R_ = .84
BODIES = ('sun', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'luna', 'phobos', 'deimos', 'io', 'europa', 'ganymede', 'enceladus', 'titan', 'triton', 'ring')
def h3(i, j, k, s): n = (i * 374761393 + j * 668265263 + k * 1274126177 + s * 1103515245) & 0xffffffff; n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff; return ((n ^ (n >> 16)) & 0xffff) / 65535.0
def vn(p, s=0):
    i = np.floor(p).astype(np.int64); f = p - i; f = f * f * f * (f * (f * 6 - 15) + 10); r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): r = r + h3(i[..., 0] + a, i[..., 1] + b, i[..., 2] + c, s) * np.where(a, f[..., 0], 1 - f[..., 0]) * np.where(b, f[..., 1], 1 - f[..., 1]) * np.where(c, f[..., 2], 1 - f[..., 2])
    return r
def fbm(p, o=6, s=0, g=.5, ridge=False):
    a, t, n = 1.0, 0, 0
    for k in range(o): v = vn(p * 2 ** k + k * 7.3, s + k); v = 1 - abs(2 * v - 1) if ridge else v; t = t + a * v; n += a; a *= g
    return t / n
def ramp(v, L):
    v = np.clip(v, L[0][0], L[-1][0]); xs = [q[0] for q in L]; return np.stack([np.interp(v, xs, [q[1][c] for q in L]) for c in range(3)], -1)
n = N * K; g = (np.arange(n) + .5) / n * 2 - 1; X, Y = np.meshgrid(g, g); X, Y = X / R_, Y / R_; rr = np.hypot(X, Y); Z = np.sqrt(np.clip(1 - rr * rr, 0, 1))
def ball(tilt=.4, turn=.6):
    a, b = np.cos(tilt), np.sin(tilt); x, y = X * a + Y * b, -X * b + Y * a; c, s = np.cos(turn), np.sin(turn); return np.stack([x * c + Z * s, y, -x * s + Z * c], -1)
def craters(P, num, lo, hi, seed, depth=.35):
    r = np.random.RandomState(seed); out = np.zeros(P.shape[:2])
    for _ in range(num):
        v = r.normal(size=3); v /= np.linalg.norm(v); q = lo * (hi / lo) ** (r.rand() ** 2.2); d = np.arccos(np.clip(P @ v, -1, 1)) / q; out += np.where(d < 1, -depth * (1 - d ** 3) * .7, 0) + depth * np.exp(-((d - 1.05) / .16) ** 2) * .9 + np.where((d > 1) & (d < 2.6), depth * .22 * (2.6 - d) / 1.6 * (.5 + .5 * np.sin(23 * np.arctan2(P[..., 0] - v[0], P[..., 1] - v[1]))), 0)
    return out
def relief(h, k): gy, gx = np.gradient(h); return np.clip(1 + k * (-gx * .8 - gy) * n / 60, .55, 1.5)[..., None]
def body(name):
    P = ball(); lat = P[..., 1]
    if name == 'mercury': h = fbm(P * 3, 6, 3) + craters(P, 70, .04, .22, 5); c = ramp(fbm(P * 2.2, 5, 9), [(.2, (92, 84, 78)), (.5, (142, 130, 120)), (.8, (190, 176, 160))]) * relief(h, 1.5)
    elif name == 'venus': w = P + .5 * (fbm(P * 1.6 + 3, 4, 2)[..., None] - .5); v = fbm(w * np.array([1.2, 4.2, 1.2]), 6, 4); c = ramp(v, [(.25, (176, 118, 52)), (.45, (226, 178, 98)), (.62, (246, 218, 150)), (.8, (255, 244, 206))])
    elif name == 'earth':                                           # the Earth after the fall (update153): ash, dead seas, fires on the night side are the game's
        e = fbm(P * 1.7 + 1.2, 7, 11); land = np.clip((e - .50) * 14, 0, 1); sea = ramp(e, [(.2, (18, 24, 30)), (.5, (44, 52, 56))]); gr = ramp(fbm(P * 6, 6, 5), [(.25, (58, 42, 30)), (.55, (122, 92, 64)), (.8, (172, 142, 104))]); c = sea * (1 - land[..., None]) + gr * land[..., None] * relief(e, 3)
        w = P + .35 * (fbm(P * 2.2 + 9, 4, 8)[..., None] - .5); cl = np.clip((fbm(w * np.array([2.2, 4.4, 2.2]), 7, 21) - .50) * 5, 0, 1)[..., None]; c = c * (1 - cl * .82) + np.array([150, 136, 122]) * cl * .82
    elif name == 'mars': h = fbm(P * 2.6, 7, 31) + craters(P, 26, .03, .14, 8, .2); c = ramp(fbm(P * 1.8 + 4, 6, 33), [(.25, (92, 42, 26)), (.45, (158, 74, 40)), (.62, (204, 112, 64)), (.8, (232, 160, 104))]) * relief(h, 2); cap = np.clip((np.abs(lat) - .90 + .07 * (fbm(P * 7, 4, 2) - .5)) * 30, 0, 1)[..., None] * (lat < 0)[..., None]; c = c * (1 - cap) + np.array([240, 236, 230]) * cap
    elif name in ('jupiter', 'saturn'):
        J = name == 'jupiter'; w = lat + (.055 if J else .018) * (fbm(P * np.array([5, 9, 5]), 5, 41) - .5) * 2 + (.018 if J else .004) * np.sin(np.arctan2(P[..., 0], P[..., 2]) * 9 + lat * 22); b = vn(np.stack([w * (7.5 if J else 6), w * 0 + .5, w * 0 + .5], -1), 43) * .65 + vn(np.stack([w * 21, w * 0 + 3.5, w * 0 + .5], -1), 44) * .35
        c = ramp(b, [(.15, (120, 70, 42)), (.35, (186, 124, 78)), (.5, (232, 200, 160)), (.66, (250, 236, 210)), (.85, (206, 156, 110))] if J else [(.15, (170, 132, 78)), (.45, (218, 188, 128)), (.7, (244, 226, 176)), (.9, (226, 198, 140))]); c = c * (.9 + .2 * fbm(P * np.array([4, 26, 4]), 4, 47))[..., None]
        if J: u = np.arctan2(P[..., 0], P[..., 2]) - .25; q = np.hypot(u / .26, (lat - .36) / .13); sp = np.clip(1.25 - q, 0, 1)[..., None]; c = c * (1 - sp) + (np.array([196, 84, 48]) * (.9 + .25 * np.sin(q * 11))[..., None]) * sp
        c = c * (1 - .28 * np.clip(np.abs(lat) - .62, 0, 1) / .38)[..., None]
    elif name in ('uranus', 'neptune'):
        U = name == 'uranus'; b = fbm(np.stack([lat * (3 if U else 5) + .15 * fbm(P * 3, 4, 3), lat * 0, lat * 0], -1), 3, 51); c = ramp(b, [(.2, (118, 190, 200)), (.6, (170, 228, 232)), (.9, (206, 244, 244))] if U else [(.2, (28, 56, 150)), (.5, (54, 98, 206)), (.85, (104, 156, 246))])
        if not U: cl = np.clip((fbm(P * np.array([2, 13, 2]), 6, 55) - .62) * 9, 0, 1)[..., None]; c = c * (1 - .7 * cl) + 245 * .7 * cl; u = np.arctan2(P[..., 0], P[..., 2]) + .35; sp = np.clip(1.2 - np.hypot(u / .2, (lat - .25) / .1), 0, 1)[..., None] * .55; c = c * (1 - sp) + np.array([14, 28, 84]) * sp
    elif name == 'pluto': h = fbm(P * 4, 6, 61); c = ramp(fbm(P * 1.5, 5, 63), [(.3, (92, 62, 48)), (.5, (176, 142, 112)), (.66, (236, 220, 198))]) * relief(h, 2)
    elif name == 'luna': h = fbm(P * 4, 6, 71) * .7 + craters(P, 110, .025, .16, 12, .3); m = np.clip((fbm(P * 1.5 + 7, 5, 73) - .50) * 7, 0, 1)[..., None]; c = (np.array([196, 194, 190]) * (1 - m) + np.array([98, 98, 102]) * m) * relief(h, 1.5)
    elif name in ('phobos', 'deimos'): h = fbm(P * 3, 6, 81) + craters(P, 30, .06, .4, 14 + len(name)); c = ramp(fbm(P * 3, 4, 5), [(.2, (86, 76, 68)), (.8, (156, 138, 120))]) * relief(h, 1.9)
    elif name == 'io': h = fbm(P * 3, 6, 91); c = ramp(fbm(P * 3.2, 6, 93), [(.25, (126, 70, 26)), (.42, (214, 150, 46)), (.6, (246, 220, 108)), (.8, (250, 244, 190))]); v = craters(P, 34, .03, .09, 3, .9); c = c * np.clip(1 + v, .25, 1.1)[..., None]
    elif name == 'europa': l = fbm(P * 3.1, 5, 95, ridge=True); c = ramp(fbm(P * 2, 5, 97), [(.3, (196, 176, 152)), (.7, (238, 232, 222))]); k = np.clip((l - .80) * 11, 0, 1)[..., None] * .75; c = c * (1 - k) + np.array([142, 82, 56]) * k
    elif name == 'ganymede': h = fbm(P * 3, 6, 99) + craters(P, 50, .03, .12, 21, .25); m = np.clip((fbm(P * 2, 6, 101) - .5) * 9, 0, 1)[..., None]; c = (np.array([96, 84, 74]) * (1 - m) + np.array([178, 170, 160]) * m) * relief(h, 1.4)
    elif name == 'enceladus': l = fbm(P * 4, 5, 103, ridge=True); c = ramp(fbm(P * 2, 5, 105), [(.2, (206, 220, 232)), (.8, (250, 252, 255))]); k = np.clip((l - .82) * 10, 0, 1)[..., None] * .6; c = c * (1 - k) + np.array([98, 150, 190]) * k
    elif name == 'titan': c = ramp(lat + .2 * fbm(P * 2, 4, 107), [(-1, (196, 128, 44)), (0, (226, 162, 72)), (1, (202, 138, 58))]) * (.94 + .12 * fbm(P * np.array([2, 6, 2]), 4, 9))[..., None]
    elif name == 'triton': h = fbm(P * 5, 6, 109); c = ramp(fbm(P * 2.4, 5, 111), [(.3, (150, 128, 124)), (.6, (210, 192, 186)), (.8, (236, 226, 224))]) * relief(h, 2)
    limb = (.52 + .48 * Z ** .6)[..., None]; a = np.clip((1 - rr) * n * R_ / 2 / 1.2, 0, 1); return np.dstack([np.clip(c * limb, 0, 255), a * 255])
def sun():
    P = ball(.1, 0); w = P + .25 * (fbm(P * 4, 4, 3)[..., None] - .5); v = fbm(w * 5, 7, 7, .6, True); c = ramp(v, [(.3, (196, 52, 4)), (.5, (250, 132, 14)), (.68, (255, 206, 74)), (.85, (255, 250, 214))]); c = c * (.72 + .28 * Z ** .5)[..., None] + np.array([70, 40, 10]) * (1 - Z)[..., None]; return np.dstack([np.clip(c, 0, 255), np.clip((1 - rr) * n * R_ / 2 / 1.2, 0, 1) * 255])
def ring():
    """Saturn's rings laid flat, to be squeezed by the game: bright bands, Cassini's gap."""
    r = np.hypot(X * R_, Y * R_); b = vn(np.stack([r * 46, r * 0, r * 0], -1), 5) * .5 + vn(np.stack([r * 130, r * 0, r * 0 + 3], -1), 6) * .5; a = np.where((r > .50) & (r < .985), .30 + .70 * b, 0) * np.where((r > .815) & (r < .85), .06, 1) * np.where(r < .62, .45, 1) * np.clip((.985 - r) * 60, 0, 1); c = ramp(b, [(0, (150, 124, 88)), (.5, (214, 188, 140)), (1, (250, 234, 196))]); return np.dstack([c, a * 255])
S = Image.new('RGBA', (N * 5, N * 4))
for i, b in enumerate(BODIES): im = Image.fromarray((sun() if b == 'sun' else ring() if b == 'ring' else body(b)).astype(np.uint8), 'RGBA').resize((N, N), Image.LANCZOS); S.paste(im, (i % 5 * N, i // 5 * N)); print(b, flush=True)
S.save(os.path.join(ART, 'orrery.webp'), quality=90, method=6)
# ── the sky ──
W, H = 1600, 900; r = np.random.RandomState(4); x, y = np.meshgrid(np.arange(W) / H, np.arange(H) / H); a = -.42; u = (x - .89) * np.cos(a) + (y - .5) * np.sin(a); v = -(x - .89) * np.sin(a) + (y - .5) * np.cos(a); q = np.stack([x * 2.2, y * 2.2, x * 0 + .3], -1)
band = np.exp(-((v + .10 * (fbm(q, 4, 1) - .5)) / (.15 + .08 * np.exp(-(u / .5) ** 2))) ** 2) * (.55 + .45 * np.exp(-(u / .8) ** 2)); cloud = fbm(q * 2.2 + .5 * fbm(q * 2, 3, 3)[..., None], 7, 5, .55); dust = np.clip((fbm(q * 2.6 + 4, 7, 9, .55) - .47) * 5, 0, 1) * np.exp(-(v / .10) ** 2)
L = band * (.35 + 1.15 * np.clip((cloud - .32) * 1.9, 0, 1)) * (1 - .78 * dust); c = ramp(L, [(0, (4, 6, 13)), (.25, (17, 20, 36)), (.55, (50, 48, 64)), (.85, (110, 98, 96)), (1.2, (178, 158, 138))]); neb = np.clip((fbm(q * 1.5 + 11, 5, 13) - .54) * 4, 0, 1)[..., None]; c = c + neb * np.array([14, 10, 34]) + np.clip((fbm(q * 1.3 + 21, 5, 17) - .57) * 4, 0, 1)[..., None] * np.array([6, 20, 30])
for num, lo, hi, k in ((9000, 20, 90, 0), (1400, 90, 200, 0), (120, 200, 255, 1)):
    xs, ys = r.randint(1, W - 1, num), r.randint(1, H - 1, num); w_ = lo + (hi - lo) * r.rand(num) ** 2; t = r.rand(num); col = np.stack([1 - .25 * (t > .7), 1 - .1 * (t > .7) - .12 * (t < .2), 1 - .35 * (t < .2)], -1); keep = r.rand(num) < .35 + .65 * np.clip(L[ys, xs] * 1.6, 0, 1)
    for X_, Y_, b, cc, kk in zip(xs, ys, w_, col, keep):
        if not kk: continue
        c[Y_, X_] += b * cc
        if k: c[Y_, X_ - 1] += b * .45 * cc; c[Y_, X_ + 1] += b * .45 * cc; c[Y_ - 1, X_] += b * .45 * cc; c[Y_ + 1, X_] += b * .45 * cc
im = Image.fromarray(np.clip(c, 0, 255).astype(np.uint8)); gl = im.filter(ImageFilter.GaussianBlur(3)); im = Image.fromarray(np.clip(np.array(im).astype(float) + .35 * np.array(gl), 0, 255).astype(np.uint8)); im.save(os.path.join(ART, 'orrery_sky.webp'), quality=86, method=6); print(os.path.getsize(os.path.join(ART, 'orrery.webp')) // 1024, os.path.getsize(os.path.join(ART, 'orrery_sky.webp')) // 1024, 'KB')
