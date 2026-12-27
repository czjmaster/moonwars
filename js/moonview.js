/* ============================================================
   MOONVIEW — the moon up close (update328)

   jj 13.12 02:11 (three screenshots of a globe with its places marked:
   a dot, the NAME in capitals, a small line under it): „jak damy
   zbliżenie, mamy cały księżyc, możemy go rotować, i tam są misje”;
   02:20: „fajnie jakby było jego info — grawitacja, temperatura,
   słońce, cień … zagrożenia”.

   A real globe: the surface painted once into an equirectangular map
   (seeded — the same moon every time), the disc rendered from it pixel
   by pixel for the angle you dragged it to, the Sun fixed on the moon
   so the terminator turns with it. Marks are what Moon says is visible:
   your ground, the far side, the one mission. Everything the panels say
   is read from Moon — nothing here decides who holds what.

   BaseScreen owns the screen (`_screen === 'moon'`) and its zones; this
   draws into them and turns the globe.
   ============================================================ */

'use strict';

const MoonView = (() => {
  /* the globe between the moon's card (left) and the contracts (right, basescreen `_drawContracts`) — update329 */
  const VIEW = { cx: 572, cy: 340, r: 228, rMin: 170, rMax: 290 };
  /** Where no mark's label may go: the two panels. */
  const PANELS = [{ x: 16, y: 12, w: 312, h: 700 }, { x: 816, y: 12, w: 460, h: 700 }];
  const TEX = { w: 1024, h: 512 };
  /** The Sun, fixed on the moon (unit vector in its frame): morning over Tranquillity, night over the far west. */
  const SUN = (() => { const la = 4 * Math.PI / 180, lo = 62 * Math.PI / 180;
    return { x: Math.cos(la) * Math.sin(lo), y: Math.sin(la), z: Math.cos(la) * Math.cos(lo) }; })();
  const DRAG_CLICK = 4;          // px a press may wander and still be a click
  const CENTRE = { x: 452, y: 664, w: 240, h: 36 };     // turn to the mission (update329: BACK is the contracts panel's)
  const CARD = { x: 340, y: 590, w: 464, h: 66 };       // the place picked, under the globe

  let _key = 'luna', _yaw = 0, _pitch = 0, _r = VIEW.r;
  let _sel = null;                 // territory id shown in the card
  let _goal = null;                // { yaw, pitch } the globe eases to
  let _drag = null;                // { x, y, yaw, pitch, moved }
  let _t = 0;
  let _texAsked = false;
  /* THE TAKING, PLAYED (update330): { queue: [territory], i, t } — the globe turns to each new ground, washes it into
     your colour with a ring, says so, then shows the next place. A click skips to the end of the one playing. */
  const CAPTURE = { turn: 0.9, wash: 1.3, hold: 0.8 };
  let _anim = null;

  // ── the surface, painted once ────────────────────────────
  /* MARIA — the dark seas, where they really are (lat, lon, half-height, half-width in degrees) */
  const MARIA = [
    [33, -16, 17, 20], [28, 17.5, 9, 10], [8.5, 31, 10, 12], [18, -57, 26, 20], [-21, -17, 10, 12], [17, 59, 7, 8],
    [-7.8, 51.3, 10, 9], [-15, 35, 6, 6], [56, 1.4, 5, 40], [13, 4, 4, 5], [7, -31, 6, 8], [-10, -23, 5, 6],
    [-24, -39, 6, 6], [27, 147, 4, 4], [-19, -93, 5, 5], [-3, -10, 4, 5],
  ];
  /* the bright young craters, with rays */
  const RAYED = [[-43.3, -11.2, 4.2], [9.6, -20.1, 4.6], [8.1, -38, 2.5], [23.7, -47.4, 2.0]];

  function _rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function _hash3(x, y, z) {
    let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function _noise3(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const xf = x - xi, yf = y - yi, zf = z - zi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
    const L = (a, b, t) => a + (b - a) * t, H = _hash3;
    return L(L(L(H(xi, yi, zi), H(xi + 1, yi, zi), u), L(H(xi, yi + 1, zi), H(xi + 1, yi + 1, zi), u), v),
             L(L(H(xi, yi, zi + 1), H(xi + 1, yi, zi + 1), u), L(H(xi, yi + 1, zi + 1), H(xi + 1, yi + 1, zi + 1), u), v), w);
  }
  function _fbm(x, y, z, oct = 4) { let s = 0, a = 0.5, f = 1; for (let o = 0; o < oct; o++) { s += a * _noise3(x * f, y * f, z * f); f *= 2.1; a *= 0.5; } return s; }
  const D2R = Math.PI / 180;
  function _vec(lat, lon) { const la = lat * D2R, lo = lon * D2R; return { x: Math.cos(la) * Math.sin(lo), y: Math.sin(la), z: Math.cos(la) * Math.cos(lo) }; }

  /* EVERY MOON ITS OWN SURFACE (update331): `{ r, g, b, ge, gn }` per moon key — the colour of the ground in three
     channels and its slope east / north, TEX.w × TEX.h; painted once each, on the first look */
  const _texCache = {};
  /* PAINTED A SLICE AT A TIME (update361, jj 17.12: „słabo działa animacja księżyców, długo się doczytuje, laguje”): the
     surface took ~0.9 s in one frame. Now each painting is a generator that yields every few rows; `warm(key, ms)` runs
     it for a slice of time — the base starts Luna's in the background as it opens, the globe goes on with it a slice a
     frame (CHARTING … n %) — and `texture(key)` still finishes it at once when it must. */
  const _texJobs = {};
  function _texGen(key) {
    const look = typeof Moon !== 'undefined' ? Moon.get(key)?.look : null;
    return (function* () { const tex = yield* (look ? _otherTex(look, key) : _lunaTex()); yield* _light(tex); return tex; })();      // and the Sun on it (update394)
  }
  let _texPart = {};
  function texture(key = _key) {
    if (_texCache[key]) return _texCache[key];
    const job = _texJobs[key] ?? _texGen(key);
    let r; do { r = job.next(); } while (!r.done);
    _texCache[key] = r.value; delete _texJobs[key]; _texPart[key] = 1;
    return _texCache[key];
  }
  /** Paint `key`'s surface for up to `ms` milliseconds. True once it is done. */
  function warm(key = _key, ms = 8) {
    if (_texCache[key]) return true;
    const job = _texJobs[key] ?? (_texJobs[key] = _texGen(key));
    const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const t0 = now();
    let r;
    do { r = job.next(); if (!r.done && typeof r.value === 'number') _texPart[key] = r.value; } while (!r.done && now() - t0 < ms);
    if (r.done) { _texCache[key] = r.value; delete _texJobs[key]; _texPart[key] = 1; return true; }
    return false;
  }
  /** How far `key`'s painting is, 0…1. */
  const charted = (key = _key) => (_texCache[key] ? 1 : _texPart[key] ?? 0);
  /** Paint `key`'s surface in the background, a slice every tick, until it is done (once per key). */
  const _bg = new Set();
  /** `on` false: no painting in the background (the test harness — its many sandboxes would each start one). */
  const BG = { on: true };
  function warmSoon(key = 'luna') {
    if (!BG.on || _texCache[key] || _bg.has(key) || typeof setTimeout !== 'function') return;
    _bg.add(key);
    const tick = () => { if (warm(key, 8)) _bg.delete(key); else setTimeout(tick, 6); };
    setTimeout(tick, 0);
  }
  function* _lunaTex() {
    const W = TEX.w, H = TEX.h, N = W * H, alb = new Float32Array(N), hgt = new Float32Array(N);
    const vx = new Float32Array(N), vy = new Float32Array(N), vz = new Float32Array(N);
    for (let j = 0; j < H; j++) {
      const lat = 90 - (j + 0.5) * 180 / H, cl = Math.cos(lat * D2R);
      for (let i = 0; i < W; i++) {
        const lon = -180 + (i + 0.5) * 360 / W, k = j * W + i, p = _vec(lat, lon);
        vx[k] = p.x; vy[k] = p.y; vz[k] = p.z;
        const n = _fbm(p.x * 3 + 7, p.y * 3 + 3, p.z * 3 + 11, 3), m = _fbm(p.x * 9 + 1, p.y * 9 + 5, p.z * 9 + 2, 2);
        /* the seas: the nearest mare's ellipse, its shore broken by the noise */
        let sea = 0;
        for (const [mla, mlo, hh, hw] of MARIA) {
          if (Math.abs(lat - mla) > hh * 2.2) continue;
          let dlo = lon - mlo; if (dlo > 180) dlo -= 360; if (dlo < -180) dlo += 360;
          const e = Math.hypot((lat - mla) / hh, dlo * cl / (hw * Math.cos(mla * D2R) || 1));
          sea = Math.max(sea, 1 - Math.min(1, Math.max(0, (e - 0.45 - (n - 0.5) * 0.9 - (m - 0.5) * 0.35) / 0.55)));
        }
        const fine = _noise3(p.x * 40, p.y * 40, p.z * 40) * 0.6 + _noise3(p.x * 90, p.y * 90, p.z * 90) * 0.4;
        alb[k] = (0.72 - sea * 0.44) * (0.84 + n * 0.26) * (0.9 + fine * 0.2);
        hgt[k] = (1 - sea) * (m - 0.5) * 0.8 + (fine - 0.5) * 0.25;           // highlands rough, seas smooth
      }
      if (j % 8 === 7) yield 0.6 * (j + 1) / H;
    }
    /* craters: a bowl with a raised rim in the height, a slightly darker floor and a bright rim in the albedo */
    const rnd = _rng(1969);
    const crater = (c, rDeg, depth, bright = 0) => {
      const cr2 = Math.cos(rDeg * 1.5 * D2R), lat0 = Math.asin(c.y) / D2R, lon0 = Math.atan2(c.x, c.z) / D2R;
      const j0 = Math.max(0, Math.floor((90 - lat0 - rDeg * 1.6) * H / 180)), j1 = Math.min(H - 1, Math.ceil((90 - lat0 + rDeg * 1.6) * H / 180));
      for (let j = j0; j <= j1; j++) {
        const lat = 90 - (j + 0.5) * 180 / H, cl = Math.max(0.02, Math.cos(lat * D2R));
        const span = Math.min(180, rDeg * 1.6 / cl + 1), i0 = Math.floor((lon0 - span + 180) * W / 360), i1 = Math.ceil((lon0 + span + 180) * W / 360);
        for (let ii = i0; ii <= i1; ii++) {
          const i = ((ii % W) + W) % W, k = j * W + i, d = vx[k] * c.x + vy[k] * c.y + vz[k] * c.z;
          if (d < cr2) continue;
          const r = Math.acos(Math.min(1, d)) / (rDeg * D2R);            // 0 centre … 1 rim … 1.5 outside
          if (r < 1) { hgt[k] += depth * (r * r - 1) * 1.2 + depth * 0.5 * Math.exp(-r * r * 40) * (rDeg > 2 ? 1 : 0); alb[k] *= 1 - 0.1 * (1 - r); }
          else { const q = (r - 1) / 0.5; hgt[k] += depth * 0.5 * (1 - q) * (1 - q); alb[k] *= 1 + (0.05 + bright) * (1 - q) * (1 - q); }
        }
      }
    };
    for (let n = 0; n < 2600; n++) {
      const z = rnd() * 2 - 1, t = rnd() * Math.PI * 2, s = Math.sqrt(1 - z * z);
      const rDeg = 0.3 + Math.pow(rnd(), 5) * 9;
      crater({ x: s * Math.cos(t), y: z, z: s * Math.sin(t) }, rDeg, Math.min(1.2, 0.25 + rDeg * 0.06));
      if (n % 200 === 199) yield 0.6 + 0.3 * (n + 1) / 2600;
    }
    /* the young ones, bright, with rays */
    RAYED.forEach(([la, lo, r]) => {
      const c = _vec(la, lo);
      crater(c, r, 1.4, 0.35);
      const cosMax = Math.cos(r * 10 * D2R), jA = Math.max(0, Math.floor((90 - la - r * 10) * H / 180)), jB = Math.min(H - 1, Math.ceil((90 - la + r * 10) * H / 180));
      for (let k = jA * W; k < (jB + 1) * W; k++) {
        const d = vx[k] * c.x + vy[k] * c.y + vz[k] * c.z;
        if (d < cosMax) continue;
        const ang = Math.acos(Math.min(1, d)) / D2R;
        const b = Math.atan2(vy[k] - c.y, vx[k] * c.z - vz[k] * c.x);
        const ray = Math.pow(Math.max(0, Math.sin(b * 7 + la) * Math.sin(b * 13 + lo)), 3);
        alb[k] *= 1 + 0.45 * ray * Math.max(0, 1 - ang / (r * 10));
      }
    });
    /* slopes by differences: east (per radian of ground) and north */
    const ge = new Float32Array(N), gn = new Float32Array(N), step = 2 * Math.PI / W;
    for (let j = 0; j < H; j++) {
      const lat = 90 - (j + 0.5) * 180 / H, cl = Math.max(0.05, Math.cos(lat * D2R));
      for (let i = 0; i < W; i++) {
        const k = j * W + i, e = j * W + (i + 1) % W, w = j * W + (i - 1 + W) % W;
        const nn = Math.max(0, j - 1) * W + i, ss = Math.min(H - 1, j + 1) * W + i;
        ge[k] = (hgt[e] - hgt[w]) / (2 * step * cl) * 0.0011;
        gn[k] = (hgt[nn] - hgt[ss]) / (2 * step) * 0.0011;
      }
      if (j % 32 === 31) yield 0.9 + 0.1 * (j + 1) / H;
    }
    for (let k = 0; k < N; k++) alb[k] = Math.max(0.05, Math.min(1, alb[k]));
    /* Luna's grey, a touch warm (the render used to tint it) */
    const r = new Float32Array(N), g = new Float32Array(N), bl = new Float32Array(N);
    for (let k = 0; k < N; k++) { r[k] = alb[k] * 1.03; g[k] = alb[k]; bl[k] = alb[k] * 0.95; }
    return { r, g, b: bl, ge, gn };
  }

  /* THE OTHER MOONS' SURFACES (update331), from their `look` (moon.js): a base colour mottled by noise, then what each is
     known for — rock: craters and the one huge one; ice: brown cracks round great circles; io: sulphur yellow with red,
     black and white volcano spots; twotone: dark old ground and bright grooved ground, frosted poles; haze: orange with
     dark equatorial dunes and no relief; stripes: white with blue tiger stripes over the south pole; cantaloupe: dimpled
     pink-tan with a pale polar cap. Seeded by the moon's name — the same moon every time. */
  function* _otherTex(look, key) {
    const W = TEX.w, H = TEX.h, N = W * H;
    const R = new Float32Array(N), G = new Float32Array(N), B = new Float32Array(N), hgt = new Float32Array(N);
    const vx = new Float32Array(N), vy = new Float32Array(N), vz = new Float32Array(N);
    let seed = 7; for (const ch of key) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = _rng(seed), off = rnd() * 50;
    const mix = (k, c, a) => { R[k] += (c[0] - R[k]) * a; G[k] += (c[1] - G[k]) * a; B[k] += (c[2] - B[k]) * a; };
    const base = look.base;
    for (let j = 0; j < H; j++) {
      const lat = 90 - (j + 0.5) * 180 / H;
      for (let i = 0; i < W; i++) {
        const lon = -180 + (i + 0.5) * 360 / W, k = j * W + i, p = _vec(lat, lon);
        vx[k] = p.x; vy[k] = p.y; vz[k] = p.z;
        const n = _fbm(p.x * 3 + off, p.y * 3 + 3, p.z * 3 + 11, 3), fine = _noise3(p.x * 40 + off, p.y * 40, p.z * 40);
        const v = (0.84 + n * 0.3) * (0.93 + fine * 0.14);
        R[k] = base[0] * v; G[k] = base[1] * v; B[k] = base[2] * v;
        hgt[k] = (n - 0.5) * (look.kind === 'haze' ? 0.05 : look.smooth ? 0.2 : 0.6) + (fine - 0.5) * 0.15;
        if (look.kind === 'twotone') {
          const m = _fbm(p.x * 4 + 9, p.y * 4 + off, p.z * 4, 3);
          const dk = Math.max(0, Math.min(1, (0.5 - m) / 0.08));
          mix(k, look.dark, dk);
          if (dk < 0.5) { const gr = Math.sin((p.x * 40 + _noise3(p.x * 6, p.y * 6, p.z * 6) * 9) * 1.0); if (gr > 0.7) mix(k, [base[0] * 1.15, base[1] * 1.15, base[2] * 1.15], 0.35); }
          if (look.caps && Math.abs(lat) > 58) mix(k, [0.9, 0.9, 0.92], Math.min(0.6, (Math.abs(lat) - 58) / 20));
        } else if (look.kind === 'haze') {
          const band = Math.max(0, 1 - Math.abs(lat) / 28) * Math.max(0, Math.min(1, (_fbm(p.x * 8, p.y * 8 + off, p.z * 8, 2) - 0.42) / 0.15));
          mix(k, look.dark, band * 0.6);
        } else if (look.kind === 'stripes') {
          if (lat < -55) for (let s2 = 0; s2 < 4; s2++) {
            const c = -73 + s2 * 4 + Math.sin(lon * D2R * 2 + s2) * 1.6;
            const d = Math.abs(lat - c);
            if (d < 0.9) mix(k, look.lines, (1 - d / 0.9) * 0.85);
          }
        } else if (look.kind === 'cantaloupe') {
          const cell = Math.abs(_noise3(p.x * 18 + off, p.y * 18, p.z * 18) - 0.5) * 2;
          const v2 = 0.86 + cell * 0.18; R[k] *= v2; G[k] *= v2; B[k] *= v2; hgt[k] += cell * 0.3;
          const capEdge = -12 + (_fbm(p.x * 5, p.y * 5, p.z * 5 + off, 2) - 0.5) * 20;
          if (lat < capEdge) mix(k, look.cap, Math.min(0.85, (capEdge - lat) / 10));
        }
      }
      if (j % 8 === 7) yield 0.5 * (j + 1) / H;
    }
    /* the great-circle cracks of an ice moon */
    if (look.kind === 'ice') for (let q = 0; q < 70; q++) {
      const z = rnd() * 2 - 1, t = rnd() * Math.PI * 2, s0 = Math.sqrt(1 - z * z), ax = { x: s0 * Math.cos(t), y: z, z: s0 * Math.sin(t) };
      const wdt = 0.003 + rnd() * 0.009, a0 = rnd() * Math.PI * 2, len = 0.6 + rnd() * 2.2;
      const ref = Math.abs(ax.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
      let ux = ax.y * ref.z - ax.z * ref.y, uy = ax.z * ref.x - ax.x * ref.z, uz = ax.x * ref.y - ax.y * ref.x; const ul = Math.hypot(ux, uy, uz); ux /= ul; uy /= ul; uz /= ul;
      const wx = ax.y * uz - ax.z * uy, wy = ax.z * ux - ax.x * uz, wz = ax.x * uy - ax.y * ux;
      for (let k = 0; k < N; k++) {
        const d = vx[k] * ax.x + vy[k] * ax.y + vz[k] * ax.z;
        if (Math.abs(d) > wdt) continue;
        let ang = Math.atan2(vx[k] * wx + vy[k] * wy + vz[k] * wz, vx[k] * ux + vy[k] * uy + vz[k] * uz) - a0;
        ang = ((ang % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
        if (ang > len) continue;
        mix(k, look.lines, (1 - Math.abs(d) / wdt) * 0.8);
      }
      if (q % 4 === 3) yield 0.5 + 0.3 * (q + 1) / 70;
    }
    /* the volcano spots of Io */
    if (look.kind === 'io') {
      const COLS = [[0.70, 0.28, 0.14], [0.14, 0.11, 0.09], [0.93, 0.92, 0.86], [0.88, 0.52, 0.18], [0.55, 0.60, 0.30]];
      /* the sulphur's own mottle first: orange and pale-green drifts */
      for (let k = 0; k < N; k++) {
        const m = _fbm(vx[k] * 5 + 3, vy[k] * 5, vz[k] * 5 + off, 3);
        if (m > 0.56) mix(k, [0.85, 0.55, 0.22], Math.min(0.6, (m - 0.56) * 4));
        else if (m < 0.40) mix(k, [0.78, 0.80, 0.55], Math.min(0.5, (0.40 - m) * 4));
      }
      for (let q = 0; q < 170; q++) {
        const z = rnd() * 2 - 1, t = rnd() * Math.PI * 2, s0 = Math.sqrt(1 - z * z), c = { x: s0 * Math.cos(t), y: z, z: s0 * Math.sin(t) };
        const rad = (1.2 + Math.pow(rnd(), 2) * 8) * D2R, col = COLS[Math.floor(rnd() * COLS.length)], cr = Math.cos(rad * 1.6);
        for (let k = 0; k < N; k++) {
          const d = vx[k] * c.x + vy[k] * c.y + vz[k] * c.z;
          if (d < cr) continue;
          const a = Math.acos(Math.min(1, d)) / rad;
          mix(k, col, Math.max(0, Math.min(1, 1.3 - a)) * 0.9);
        }
        if (q % 6 === 5) yield 0.5 + 0.3 * (q + 1) / 170;
      }
    }
    /* craters: a bowl and a rim in the height, a little darker floor */
    const crater = (c, rDeg, depth) => {
      const cr2 = Math.cos(rDeg * 1.5 * D2R), lat0 = Math.asin(c.y) / D2R, lon0 = Math.atan2(c.x, c.z) / D2R;
      const j0 = Math.max(0, Math.floor((90 - lat0 - rDeg * 1.6) * H / 180)), j1 = Math.min(H - 1, Math.ceil((90 - lat0 + rDeg * 1.6) * H / 180));
      for (let j = j0; j <= j1; j++) {
        const lat = 90 - (j + 0.5) * 180 / H, cl = Math.max(0.02, Math.cos(lat * D2R));
        const span = Math.min(180, rDeg * 1.6 / cl + 1), i0 = Math.floor((lon0 - span + 180) * W / 360), i1 = Math.ceil((lon0 + span + 180) * W / 360);
        for (let ii = i0; ii <= i1; ii++) {
          const i = ((ii % W) + W) % W, k = j * W + i, d = vx[k] * c.x + vy[k] * c.y + vz[k] * c.z;
          if (d < cr2) continue;
          const r = Math.acos(Math.min(1, d)) / (rDeg * D2R);
          if (r < 1) { hgt[k] += depth * (r * r - 1) * 1.2; const f = 1 - (look.kind === 'rock' ? 0.22 : 0.1) * (1 - r); R[k] *= f; G[k] *= f; B[k] *= f; }
          else { const q2 = (r - 1) / 0.5; hgt[k] += depth * 0.5 * (1 - q2) * (1 - q2); const f = 1 + 0.06 * (1 - q2) * (1 - q2); R[k] *= f; G[k] *= f; B[k] *= f; }
        }
      }
    };
    for (let q = 0; q < (look.craters ?? 0); q++) {
      const z = rnd() * 2 - 1, t = rnd() * Math.PI * 2, s0 = Math.sqrt(1 - z * z);
      const rDeg = 0.4 + Math.pow(rnd(), 5) * (look.smooth ? 4 : 9);
      crater({ x: s0 * Math.cos(t), y: z, z: s0 * Math.sin(t) }, rDeg, (look.smooth ? 0.6 : look.kind === 'rock' ? 2 : 1) * Math.min(1.2, 0.25 + rDeg * 0.06));
    }
    (look.big ?? []).forEach(([la, lo, rr]) => crater(_vec(la, lo), rr, 2.2));
    /* slopes, as Luna's */
    const ge = new Float32Array(N), gn = new Float32Array(N), step = 2 * Math.PI / W;
    for (let j = 0; j < H; j++) {
      const lat = 90 - (j + 0.5) * 180 / H, cl = Math.max(0.05, Math.cos(lat * D2R));
      for (let i = 0; i < W; i++) {
        const k = j * W + i, e = j * W + (i + 1) % W, w = j * W + (i - 1 + W) % W;
        const nn = Math.max(0, j - 1) * W + i, ss = Math.min(H - 1, j + 1) * W + i;
        ge[k] = (hgt[e] - hgt[w]) / (2 * step * cl) * 0.0011;
        gn[k] = (hgt[nn] - hgt[ss]) / (2 * step) * 0.0011;
      }
      if (j % 32 === 31) yield 0.9 + 0.1 * (j + 1) / H;
    }
    for (let k = 0; k < N; k++) { R[k] = Math.max(0.03, Math.min(1, R[k])); G[k] = Math.max(0.03, Math.min(1, G[k])); B[k] = Math.max(0.03, Math.min(1, B[k])); }
    return { r: R, g: G, b: B, ge, gn };
  }

  // ── the disc, rendered for an angle ──────────────────────
  let _disc = null;                // { r, size, canvas, ctx, img, vx, vz, alpha, half, key }
  function _discFor(r) {
    if (_disc && _disc.r === r) return _disc;
    let canvas = null, c2 = null, img = null;
    try {
      canvas = document.createElement('canvas');
      canvas.width = canvas.height = r * 2 + 2;
      c2 = canvas.getContext('2d');
      img = c2 && c2.createImageData ? c2.createImageData(r * 2 + 2, r * 2 + 2) : null;
    } catch (e) { canvas = null; }
    if (!img || !img.data || img.data.length !== (r * 2 + 2) * (r * 2 + 2) * 4) { _disc = { r, none: true }; return _disc; }
    /* `half`: the pixels of a row right of the middle; `alpha`: the rim's soft edge, ready to be laid over a pixel (update394) */
    const size = r * 2 + 2, vx = new Float32Array(size * size), vz = new Float32Array(size * size), alpha = new Uint32Array(size * size), half = new Int32Array(size);
    for (let y = 0; y < size; y++) for (let x = r + 1; x < size; x++) {
      const k = y * size + x, px = (x - r - 0.5) / r, py = -(y - r - 0.5) / r, q = px * px + py * py;
      if (q >= 1) break;
      vx[k] = px; vz[k] = Math.sqrt(1 - q); half[y] = x - r;
      alpha[k] = (Math.round(255 * Math.min(1, (1 - Math.sqrt(q)) * r / 1.3)) << 24) >>> 0;      // the rim a pixel soft: it was a staircase
    }
    _disc = { r, size, canvas, ctx: c2, img, vx, vz, alpha, half, key: '' };
    return _disc;
  }
  /** View → moon: undo the pitch (about x), then the yaw (about y). */
  function toMoon(v, yaw = _yaw, pitch = _pitch) {
    const cb = Math.cos(pitch), sb = Math.sin(pitch), ca = Math.cos(yaw), sa = Math.sin(yaw);
    const y1 = v.y * cb + v.z * sb, z1 = -v.y * sb + v.z * cb;
    return { x: v.x * ca - z1 * sa, y: y1, z: v.x * sa + z1 * ca };
  }
  /** Moon → view: the yaw, then the pitch. z > 0 faces you. */
  function toView(p, yaw = _yaw, pitch = _pitch) {
    const ca = Math.cos(yaw), sa = Math.sin(yaw), cb = Math.cos(pitch), sb = Math.sin(pitch);
    const x1 = p.x * ca + p.z * sa, z1 = -p.x * sa + p.z * ca;
    return { x: x1, y: p.y * cb - z1 * sb, z: p.y * sb + z1 * cb };
  }
  /** The light on a point of the moon: 0 night … 1 full sun. */
  function lightAt(p) { const d = p.x * SUN.x + p.y * SUN.y + p.z * SUN.z; const t = Math.max(0, Math.min(1, (d + 0.06) / 0.3)); return t * t * (3 - 2 * t); }
  /* ══ THE GLOBE TURNS LIGHTLY (update394, jj 27.12: „okno księżyca — jak obracam księżyc, to muzyka się przycina, gra zwalnia,
     lagi”) ══ Every turned frame worked out the Sun, the relief and six angles for each of its 163 000 pixels: 40 ms, and the whole
     game waited for it. The Sun stands still over the ground, so the lit ground is worked out ONCE, with the surface (`_light`: a
     packed pixel a texel), and a turned frame only looks its pixels up: the row from a table, the length by a short arc tangent —
     turning it is a plain shift — and both halves of a row together. Two milliseconds. */
  function* _light(tex) {
    const W = TEX.w, H = TEX.h, lit = tex.lit = new Uint32Array(W * H), so = new Float64Array(W), co = new Float64Array(W);
    for (let i = 0; i < W; i++) { const lon = (-180 + (i + 0.5) * 360 / W) * D2R; so[i] = Math.sin(lon); co[i] = Math.cos(lon); }
    for (let j = 0; j < H; j++) {
      const lat = (90 - (j + 0.5) * 180 / H) * D2R, sl = Math.sin(lat), cl = Math.cos(lat);
      for (let i = 0; i < W; i++) {
        const k = j * W + i, cr = tex.r[k], cg = tex.g[k], cb = tex.b[k];
        /* the Sun's east and north parts here: the slope tips the ground towards it or away */
        const sE = SUN.x * co[i] - SUN.z * so[i], sN = -SUN.x * sl * so[i] + SUN.y * cl - SUN.z * sl * co[i];
        const d0 = cl * so[i] * SUN.x + sl * SUN.y + cl * co[i] * SUN.z, d = d0 - (tex.ge[k] * sE + tex.gn[k] * sN);
        const t = Math.max(0, Math.min(1, (d0 + 0.05) / 0.22)), sun = t * t * (3 - 2 * t);
        const day = sun * Math.max(0, Math.min(1.3, 0.35 + d * 0.9)) * 255;
        const earth = (cr + cg + cb) / 3 * (1 - sun) * 24;      // earthshine (a planet's shine out there): a cold glow on the night
        lit[k] = (Math.min(255, Math.round(cb * day + earth * 1.15 + 4)) << 16 | Math.min(255, Math.round(cg * day + earth * 0.75)) << 8 | Math.min(255, Math.round(cr * day + earth * 0.55))) >>> 0;
      }
      if (j % 32 === 31) yield 0.99;
    }
  }
  const _ROWS = 4096;
  let _rowOf = null;               // the texture's row (minus half a texel) for the sine of a latitude, -1 … 1
  function _rows() {
    if (_rowOf) return _rowOf;
    _rowOf = new Float32Array(_ROWS + 2);
    for (let i = 0; i <= _ROWS + 1; i++) _rowOf[i] = Math.max(0, Math.min(TEX.h - 1.0001, (0.5 - Math.asin(Math.max(-1, Math.min(1, i / _ROWS * 2 - 1))) / Math.PI) * TEX.h - 0.5));
    return _rowOf;
  }
  function _render(D) {
    const key = `${_key}:${_yaw.toFixed(4)}:${_pitch.toFixed(4)}`;
    if (D.key === key) return;
    D.key = key;
    const tex = texture().lit, rows = _rows(), TW = TEX.w, M = TW - 1, S = D.size, r = D.r;      // TW is a power of two: `& M` wraps
    const px = D.px ?? (D.px = new Uint32Array(D.img.data.buffer, D.img.data.byteOffset, S * S)), VX = D.vx, VZ = D.vz, A = D.alpha;
    const cb = Math.cos(_pitch), sb = Math.sin(_pitch), HP = Math.PI / 2, PI = Math.PI, per = TW / (2 * PI), RB = 0xff00ff, imul = Math.imul;
    /* the length of the disc's middle: a turn is this and nothing else */
    const U0 = ((0.5 - _yaw / (2 * PI)) * TW - 0.5) % TW + 2 * TW;
    for (let y = 0; y < S; y++) {
      const py = -(y - r - 0.5) / r, row = y * S, end = r + 1 + D.half[y];
      for (let x = r + 1; x < end; x++) {
        const k = row + x, X = VX[k], z = VZ[k], my = py * cb + z * sb, z1 = z * cb - py * sb;
        /* the row: the sine of the latitude, from the table */
        const q = (my + 1) * (_ROWS / 2), qi = q | 0, fv = rows[qi] + (rows[qi + 1] - rows[qi]) * (q - qi), j0 = fv | 0, dv = fv - j0;
        /* the length from the middle: atan2(X, z1), X > 0 */
        const az = z1 < 0 ? -z1 : z1, sw = X > az, t = sw ? az / X : X / az, t2 = t * t;
        let a = t * (0.99997726 + t2 * (-0.33262347 + t2 * (0.19354346 + t2 * (-0.11643287 + t2 * (0.05265332 - t2 * 0.01172120)))));
        if (sw) a = HP - a; if (z1 < 0) a = PI - a;
        const L = (0.7 + 0.3 * z) * 256, dl = a * per, al = A[k], j = j0 * TW;
        /* …and to either side of it. Four texels, their shares whole numbers of 256 that carry the limb's shade too. */
        let u = U0 + dl, i = u | 0, f = u - i, c = L * dv, w3 = (c * f + 0.5) | 0, w2 = (c - w3 + 0.5) | 0, w1 = ((L - c) * f + 0.5) | 0, w0 = (L | 0) - w1 - w2 - w3;
        let i0 = i & M, i1 = (i + 1) & M, p0 = tex[j + i0], p1 = tex[j + i1], p2 = tex[j + TW + i0], p3 = tex[j + TW + i1];
        px[k] = ((((imul(p0 & RB, w0) + imul(p1 & RB, w1) | 0) + (imul(p2 & RB, w2) + imul(p3 & RB, w3) | 0) | 0) >>> 8) & RB)
          | ((((p0 & 0xff00) * w0 + (p1 & 0xff00) * w1 + (p2 & 0xff00) * w2 + (p3 & 0xff00) * w3) >>> 8) & 0xff00) | al;
        u = U0 - dl; i = u | 0; f = u - i; w3 = (c * f + 0.5) | 0; w2 = (c - w3 + 0.5) | 0; w1 = ((L - c) * f + 0.5) | 0; w0 = (L | 0) - w1 - w2 - w3;
        i0 = i & M; i1 = (i + 1) & M; p0 = tex[j + i0]; p1 = tex[j + i1]; p2 = tex[j + TW + i0]; p3 = tex[j + TW + i1];
        px[row + 2 * r + 1 - x] = ((((imul(p0 & RB, w0) + imul(p1 & RB, w1) | 0) + (imul(p2 & RB, w2) + imul(p3 & RB, w3) | 0) | 0) >>> 8) & RB)
          | ((((p0 & 0xff00) * w0 + (p1 & 0xff00) * w1 + (p2 & 0xff00) * w2 + (p3 & 0xff00) * w3) >>> 8) & 0xff00) | al;
      }
    }
    D.ctx.putImageData(D.img, 0, 0);
  }

  /* A PICTURE OF A MOON FOR A SKY (update373): `key`'s disc of radius `r` px seen from over lat/lon, painted once and kept —
     or null while its surface is still being painted in the background (it starts that). The view's own angles are untouched. */
  const _portraits = new Map();
  function portrait(key = 'luna', r = 180, lat = 6, lon = 0) {
    const id = `${key}|${r}|${lat}|${lon}`;
    if (_portraits.has(id)) return _portraits.get(id);
    if (charted(key) < 1) { warmSoon(key); return null; }
    const was = [_key, _yaw, _pitch, _disc];
    let out = null;
    try {
      _key = key; _disc = null; ({ yaw: _yaw, pitch: _pitch } = anglesFor(lat, lon));
      const D = _discFor(r);
      if (!D.none) { _render(D); out = D.canvas; }
    } finally { [_key, _yaw, _pitch, _disc] = was; }
    _portraits.set(id, out);
    return out;
  }

  // ── open, pick, turn ─────────────────────────────────────
  /** Centre a place of the moon: yaw/pitch that put lat/lon in the middle of the disc. */
  function anglesFor(lat, lon) { return { yaw: -lon * D2R, pitch: Math.max(-1.25, Math.min(1.25, lat * D2R)) }; }
  function open(key = 'luna') {
    _key = typeof Moon !== 'undefined' && Moon.get(key) ? key : 'luna';
    _drag = null; _goal = null; _r = VIEW.r; _anim = null;
    const pend = typeof Moon !== 'undefined' && Moon.pendingCaptures ? Moon.pendingCaptures(_key) : [];
    if (pend.length) {
      _anim = { queue: pend, i: 0, t: 0 };
      const t0 = pend[0];
      _sel = t0.id;
      const a0 = anglesFor(t0.lat * 0.6, t0.lon + 25);               // start a little off, so it visibly turns to it
      _yaw = a0.yaw; _pitch = a0.pitch;
      _goal = anglesFor(t0.lat * 0.6, t0.lon);
      return;
    }
    const a = typeof Moon !== 'undefined' ? Moon.active(_key) : null;
    const home = typeof Moon !== 'undefined' ? Moon.territories(_key).find(t => t.sector.role === 'home') : null;
    const at = a ?? home ?? { lat: 0, lon: 0 };
    _sel = at.id ?? null;
    ({ yaw: _yaw, pitch: _pitch } = anglesFor(at.lat * 0.6, at.lon));   // a little towards the equator: the pole is not the view
  }
  /** The taking being played: { t: territory, phase: 'turn'|'wash'|'hold', k: 0..1 in the phase, wash: 0..1 } or null. */
  function capturing() {
    if (!_anim) return null;
    const t = _anim.queue[_anim.i], C = CAPTURE, a = _anim.t;
    const phase = a < C.turn ? 'turn' : a < C.turn + C.wash ? 'wash' : 'hold';
    const wash = Math.max(0, Math.min(1, (a - C.turn) / C.wash));
    return { t, phase, wash, all: _anim.queue.length, n: _anim.i + 1 };
  }
  function _animStep(dt) {
    if (!_anim) return;
    _anim.t += dt;
    const C = CAPTURE;
    if (_anim.t < C.turn + C.wash + C.hold) return;
    Moon.markShown?.(_anim.queue[_anim.i].id, _key);
    _anim.i++; _anim.t = 0;
    if (_anim.i >= _anim.queue.length) { _anim = null; const a = Moon.active(_key); if (a) select(a.id); return; }
    const t = _anim.queue[_anim.i]; _sel = t.id; _goal = anglesFor(t.lat * 0.6, t.lon);
  }
  /** Skip what is playing: every taking marked shown at once. */
  function skipCapture() {
    if (!_anim) return;
    _anim.queue.forEach(t => Moon.markShown?.(t.id, _key));
    _anim = null;
    const a = Moon.active(_key); if (a) select(a.id);
  }

  function select(id) {
    const t = typeof Moon !== 'undefined'
      ? (Moon.territoryById(id, _key) ?? (Moon.contractSites?.(_key) ?? []).find(c => c.id === id) ?? null) : null;
    if (!t) return;
    _sel = id;
    _goal = anglesFor(t.lat * 0.6, t.lon);
  }
  function selected() { return _sel; }
  function angles() { return { yaw: _yaw, pitch: _pitch, r: _r }; }
  function setAngles(yaw, pitch) { _yaw = yaw; _pitch = Math.max(-1.25, Math.min(1.25, pitch)); _goal = null; }

  /** Turn under a drag, zoom under the wheel. Returns { x, y } when a press came back up where it went down (a click). */
  function update(dt) {
    _t += dt;
    _animStep(dt);
    const m = Input.mouse;
    if (m.scrollDelta) _r = Math.max(VIEW.rMin, Math.min(VIEW.rMax, Math.round((_r - Math.sign(m.scrollDelta) * 16) / 2) * 2));
    let click = null;
    if (m.leftPressed) _drag = { x: m.x, y: m.y, yaw: _yaw, pitch: _pitch, moved: 0, onGlobe: Math.hypot(m.x - VIEW.cx, m.y - VIEW.cy) <= _r };
    if (_drag && (m.leftDown || m.leftPressed)) {
      const dx = m.x - _drag.x, dy = m.y - _drag.y;
      _drag.moved = Math.max(_drag.moved, Math.hypot(dx, dy));
      if (_drag.onGlobe && _drag.moved > DRAG_CLICK) {
        _goal = null;
        _yaw = _drag.yaw + dx / _r;
        _pitch = Math.max(-1.25, Math.min(1.25, _drag.pitch + dy / _r));
      }
    }
    if (_drag && (m.leftReleased || (!m.leftDown && !m.leftPressed))) {
      if (_drag.moved <= DRAG_CLICK) click = { x: _drag.x, y: _drag.y };
      _drag = null;
      if (click && _anim && _drag === null && Math.hypot(click.x - VIEW.cx, click.y - VIEW.cy) <= _r) { skipCapture(); click = null; }   // a click on the globe skips the taking
    }
    if (_goal) {
      let dy = _goal.yaw - _yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      const k = Math.min(1, dt * 5);
      _yaw += dy * k; _pitch += (_goal.pitch - _pitch) * k;
      if (Math.abs(dy) < 0.002 && Math.abs(_goal.pitch - _pitch) < 0.002) _goal = null;
    }
    return click;
  }

  // ── drawing ──────────────────────────────────────────────
  const FONT_T = (px) => `${px}px Orbitron, monospace`;
  const FONT_M = (px) => `${px}px Share Tech Mono, monospace`;
  /* THE KIT ON THE MOON'S SCREEN (update377, `UIKit.V57.moon`): her card, the card under the globe, the banner and the
     button in the base's steel, the two dimmest inks a step brighter. Off: the flat boxes. */
  const _kit = () => typeof UIKit !== 'undefined' && !!UIKit.V57?.moon;
  const AU = { '#4db8ff': '#e9bd62', '#e8f0ff': '#f6d88f' };      // the titles in gold (update379)
  const LIT = { '#5f7893': '#9fb4cc', '#7a90a8': '#a8b8cc' };
  /* THE GLOBE'S OWN WORDS (update378): a shut contract, a chapter to come and a sector's name were grey on grey rock */
  const INK = () => _kit() ? { shut: '#c8d2e2', dia: '#9aa8c0', later: '#dbe4f0', sector: 'rgba(238,244,252,0.95)', veil: 'rgba(4,8,16,0.68)', sa: 1 }
                           : { shut: '#8a94a8', dia: '#6a7488', later: '#b4c0d2', sector: 'rgba(220,230,245,0.7)', veil: 'rgba(4,8,16,0.45)', sa: 0.75 };
  const EDGE = { '#1e2d4a': '#4db8ff', '#6a5630': '#ffd27a', '#3a3040': '#ff8a95', '#1e4a5a': '#5fe8ff' };      // the flat boxes' dark lines → the panel's accent
  function _text(ctx, s, x, y, col, font, align = 'left') { ctx.fillStyle = (_kit() && ((UIKit.SKIN?.on && AU[col]) || LIT[col])) || col; ctx.font = font; ctx.textAlign = align; ctx.fillText(s, x, y); }
  function _box(ctx, x, y, w, h, fill = 'rgba(6,10,20,0.82)', line = '#1e2d4a') {
    if (_kit()) { UIKit.panel(ctx, x, y, w, h, { accent: EDGE[line] ?? line, glass: 0.9 }); return; }
    ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, 6) : ctx.rect(x, y, w, h); ctx.fill();
    ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, 6) : ctx.rect(x, y, w, h); ctx.stroke();
  }
  function _button(ctx, zones, r, label, sub, act, arg, col = '#4db8ff') {
    const hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, r.x, r.y, r.w, r.h);
    if (_kit()) { UIKit.button(ctx, r.x, r.y, r.w, r.h, label, { accent: col, main: true, sub, state: hot ? 'hover' : 'normal' }); zones.push({ x: r.x, y: r.y, w: r.w, h: r.h, act, arg }); return; }
    _box(ctx, r.x, r.y, r.w, r.h, hot ? 'rgba(26,140,255,0.14)' : 'rgba(13,17,32,0.9)', col);
    _text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + (sub ? -2 : 4), col, FONT_M(12), 'center');
    if (sub) _text(ctx, sub, r.x + r.w / 2, r.y + r.h / 2 + 12, '#7a90a8', FONT_M(9), 'center');
    zones.push({ x: r.x, y: r.y, w: r.w, h: r.h, act, arg });
  }

  /** Where a territory sits on the screen now (null round the back). */
  function markAt(t) {
    const v = toView(_vec(t.lat, t.lon));
    if (v.z <= 0.04) return null;
    return { x: VIEW.cx + v.x * _r, y: VIEW.cy - v.y * _r, z: v.z };
  }
  /** What the line under a mark says (the screenshots: CITY · COMPLIANCE 82). */
  function subline(t) {
    const terr = Moon.TERRAIN[t.type] ?? { label: t.type, he3: 0 };
    const role = t.sector.role, a = Moon.active(_key);
    if (a && a.id === t.id) {
      const ch = typeof Story !== 'undefined' ? Story.next() : null;
      return `MISSION · ${ch ? Story.kick?.(ch) ?? '' : ''}`.trim();
    }
    if (role === 'neutral') return `${terr.label} · ${Moon.houseLabel(Moon.owner(t)).toUpperCase()} · STANDS ASIDE`;
    if (!Moon.captured(t) && t.chapters?.length) {                            // update351: a chapter still to fly
      const later = (Moon.chapterMarks?.(t) ?? []).filter(c => c.state !== 'done').map(c => c.n);
      return `CHAPTER ${later.join(' · ')} · LATER · ${Moon.houseLabel(Moon.owner(t)).toUpperCase()}`;
    }
    return `${terr.label} · YOURS${terr.he3 ? ` · He3 +${terr.he3}` : ''}`;
  }
  /** The number a chapter's mark carries: its first chapter still to fly (none once taken). */
  function markNumber(t) {
    if (Moon.captured(t) || !t.chapters?.length) return null;
    const c = (Moon.chapterMarks?.(t) ?? []).find(q => q.state !== 'done');
    return c?.n ?? null;
  }

  function _drawOrbits(ctx) {
    ctx.save();
    ctx.strokeStyle = 'rgba(120,160,210,0.13)'; ctx.lineWidth = 1;
    [[1.32, 0.34, -0.18], [1.55, 0.26, 0.12]].forEach(([k, f, rot]) => {
      ctx.beginPath(); ctx.ellipse(VIEW.cx, VIEW.cy, _r * k, _r * k * f, rot, 0, Math.PI * 2); ctx.stroke();
    });
    ctx.restore();
  }

  function _drawGlobe(ctx) {
    const D = _discFor(_r);
    /* a faint halo of dust on the lit limb */
    const sv = toView(SUN);
    ctx.save();
    const g = ctx.createRadialGradient ? ctx.createRadialGradient(VIEW.cx + sv.x * _r * 0.2, VIEW.cy - sv.y * _r * 0.2, _r * 0.9, VIEW.cx, VIEW.cy, _r * 1.08) : null;
    if (g) { g.addColorStop(0, 'rgba(160,180,210,0.10)'); g.addColorStop(1, 'rgba(160,180,210,0)'); ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(VIEW.cx, VIEW.cy, _r * 1.08, 0, Math.PI * 2); ctx.fill(); }
    if (!D.none && !_texCache[_key] && !warm(_key, 10)) {
      /* the surface is still being charted, a slice a frame (update361) — say how far rather than freeze */
      _texAsked = _key;
      ctx.fillStyle = '#1a1e28'; ctx.beginPath(); ctx.arc(VIEW.cx, VIEW.cy, _r, 0, Math.PI * 2); ctx.fill();
      _text(ctx, `CHARTING THE SURFACE… ${Math.round(charted(_key) * 100)}%`, VIEW.cx, VIEW.cy + 4, '#7a90a8', FONT_T(11), 'center');
      ctx.fillStyle = '#2a3242'; ctx.fillRect(VIEW.cx - 80, VIEW.cy + 16, 160, 3);
      ctx.fillStyle = '#7fb8ff'; ctx.fillRect(VIEW.cx - 80, VIEW.cy + 16, 160 * charted(_key), 3);
      ctx.restore(); return false;                       // no ground yet, no marks on it (update394)
    } else if (D.none) {
      /* no pixels to write (a test's canvas): a shaded disc in their place */
      ctx.fillStyle = '#5a6070'; ctx.beginPath(); ctx.arc(VIEW.cx, VIEW.cy, _r, 0, Math.PI * 2); ctx.fill();
    } else {
      _render(D);
      ctx.drawImage(D.canvas, VIEW.cx - _r - 1, VIEW.cy - _r - 1);
    }
    ctx.restore(); return true;
  }

  /** A small round glow of a colour, painted once (update394: six gradients a town were made anew every frame). */
  const _glows = new Map();
  function _glow(col) {
    if (_glows.has(col)) return _glows.get(col);
    let c = null;
    try {
      c = document.createElement('canvas'); c.width = c.height = 32;
      const g = c.getContext('2d'), gg = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      gg.addColorStop(0, col); gg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gg; g.fillRect(0, 0, 32, 32);
    } catch (e) { c = null; }
    _glows.set(col, c);
    return c;
  }
  /* LIGHTS IN THE DARK: the towns on the night side glow in their house's colour */
  function _drawLights(ctx, list) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    list.forEach(t => {
      if (t.type === 'HARVEST') return;
      const p = markAt(t); if (!p) return;
      const night = 1 - lightAt(_vec(t.lat, t.lon));
      if (night < 0.2) return;
      const col = Moon.houseColor(Moon.owner(t)), rnd = _rng(t.id.length * 977 + t.lat * 31 + t.lon * 7);
      for (let i = 0; i < 6; i++) {
        const dx = (rnd() - 0.5) * 22 * p.z, dy = (rnd() - 0.5) * 14 * p.z, s = 2 + rnd() * 4;
        const im = _glow(col), R = s * 2.2;
        if (!im) continue;
        ctx.globalAlpha = 0.55 * night * Math.min(1, p.z * 3);
        ctx.drawImage(im, p.x + dx - R, p.y + dy - R, R * 2, R * 2);
      }
    });
    ctx.restore();
  }

  function _drawSectorNames(ctx) {
    Moon.sectors(_key).forEach(s => {
      const c = s.territories.reduce((a, t) => { const v = _vec(t.lat, t.lon); return { x: a.x + v.x, y: a.y + v.y, z: a.z + v.z }; }, { x: 0, y: 0, z: 0 });
      const n = Math.hypot(c.x, c.y, c.z) || 1;
      const v = toView({ x: c.x / n, y: c.y / n, z: c.z / n });
      if (v.z < 0.25) return;
      const x = VIEW.cx + v.x * _r, y = VIEW.cy - v.y * _r, house = Moon.houseOfRole(s.role);
      ctx.font = FONT_T(9); const w = (ctx.measureText?.(s.name)?.width ?? s.name.length * 7) + 8;
      const r = { x: x - w / 2, y: y - 10, w, h: 26 };
      if (_placed.some(q => r.x < q.x + q.w && r.x + r.w > q.x && r.y < q.y + q.h && r.y + r.h > q.y)) return;   // a place's own label wins
      _placed.push(r);
      ctx.globalAlpha = Math.min(1, (v.z - 0.25) * 3) * INK().sa;
      ctx.fillStyle = INK().veil; ctx.fillRect(r.x, r.y, r.w, r.h - 2);
      _text(ctx, s.name, x, y, INK().sector, FONT_T(9), 'center');
      const who = s.role === 'home' ? 'YOUR HOUSE' : s.role === 'neutral' ? 'STANDS ASIDE' : `ACT ${['', 'I', 'II', 'III', 'IV'][s.act] ?? s.act}`;
      _text(ctx, `${who} · ${Moon.houseLabel(house).toUpperCase()}`, x, y + 12, Moon.houseColor(house), FONT_M(8), 'center');
      ctx.globalAlpha = 1;
    });
  }

  let _placed = [];                // label rectangles down this frame
  /** Room round the labels (update361): each label's box grows by `pad` on every side when it looks for its spot, and
   *  a mark's dot keeps `dot` px round its centre free. */
  const LABEL_GAP = { pad: 4, dot: 11 };
  /** Where a label may stand off its dot, nearest first: rows up and down, then the same further out to the side. */
  const LABEL_SPOTS = [0, 30, 60].flatMap(dx => [0, -18, 18, -34, 34, -50, 50, -66, 66, -82, 82].map(dy => [dx, dy]))
    .sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
  /* …and when the moon is full of names — every place taken, and the contracts — the same spots again with a hair of room
     round them, then further out (update391): a name was put on another one's when nothing with four pixels round it was free. */
  const LABEL_FAR = [90, 120, 150].flatMap(dx => [0, -18, 18, -34, 34, -50, 50, -66, 66, -82, 82, -100, 100].map(dy => [dx, dy]))
    .sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
  /** The first spot for a label w × LH off the mark `p` that meets no other: { lx, left, dy, r } — or null. */
  function _spotFor(p, w, LH, off) {
    const prefLeft = p.x > VIEW.cx + _r * 0.3;
    for (const [spots, pad] of [[LABEL_SPOTS, LABEL_GAP.pad], [LABEL_SPOTS, 0], [LABEL_FAR, 0]]) {
      for (const [dx, dy] of spots) {
        for (const left of prefLeft ? [true, false] : [false, true]) {
          const lx = left ? p.x - off - dx : p.x + off + dx, rx = left ? lx - w : lx;
          const r = { x: rx - 2 - pad, y: p.y + dy - 12 - pad, w: w + 4 + 2 * pad, h: LH + 2 * pad };
          if (!_placed.some(q => r.x < q.x + q.w && r.x + r.w > q.x && r.y < q.y + q.h && r.y + r.h > q.y)) return { lx, left, dy, r };
        }
      }
    }
    return null;
  }
  function _lerpCol(c1, c2, k) {
    const h = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
    const A = h(c1), B = h(c2);
    if (A.some(isNaN) || B.some(isNaN)) return k < 0.5 ? c1 : c2;
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join('');
  }
  function _drawMarks(ctx, zones, list) {
    const cap = capturing();
    const a = cap ? null : Moon.active(_key);                 // the next place shows when the taking is played
    if (cap) list = list.filter(t => { const act = Moon.active(_key); return !(act && act.id === t.id); });
    /* every mark's dot is kept clear — the places' and the contracts' (update361, jj 17.12: „misje za blisko, zlewają się”) */
    const dots = list.map(t => markAt(t)).concat((Moon.contractSites?.(_key) ?? []).map(c => markAt(c))).filter(p => p && p.z > 0.05);
    _placed = PANELS.map(r => ({ ...r })).concat(dots.map(p => ({ x: p.x - LABEL_GAP.dot, y: p.y - LABEL_GAP.dot, w: LABEL_GAP.dot * 2, h: LABEL_GAP.dot * 2 })));
    /* the mission's label first, so it gets the best spot */
    list = list.slice().sort((x, y) => (a && y.id === a.id ? 1 : 0) - (a && x.id === a.id ? 1 : 0));
    list.forEach(t => {
      const p = markAt(t); if (!p) return;
      const isA = a && a.id === t.id, mine = Moon.captured(t), house = Moon.owner(t);
      const later = !isA && !mine && !!t.chapters?.length && t.sector?.role !== 'neutral', num = markNumber(t);
      let col = isA ? '#ffd27a' : later ? _lerpCol(Moon.houseColor(house), '#5a6478', 0.45) : Moon.houseColor(house);
      const playing = cap && cap.t.id === t.id;
      if (playing) col = _lerpCol(Moon.houseColor(Moon.houseOfRole(t.sector.role)), Moon.houseColor(Moon.houses().mine), cap.wash);
      const fade = Math.min(1, (p.z - 0.04) * 5);
      ctx.save(); ctx.globalAlpha = fade;
      if (playing && cap.phase !== 'turn') {
        /* the taking: two rings out of the ground in your colour, and a wash over it */
        for (let j = 0; j < 2; j++) {
          const q = ((cap.wash + j * 0.5) % 1);
          ctx.strokeStyle = col; ctx.globalAlpha = fade * (1 - q); ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(p.x, p.y, 8 + q * 46, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.globalAlpha = fade * 0.25 * (1 - Math.abs(cap.wash - 0.5) * 2);
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(p.x, p.y, 30, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = fade;
      }
      if (isA) {
        const pulse = 0.5 + 0.5 * Math.sin(_t * 4);
        ctx.strokeStyle = `rgba(255,210,122,${0.35 + 0.4 * pulse})`; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(p.x, p.y, 11 + pulse * 5, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(4,8,16,0.75)'; ctx.beginPath(); ctx.arc(p.x, p.y, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p.x, p.y, 6.5, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = col;
      if (isA) { ctx.beginPath(); ctx.moveTo(p.x, p.y - 3.5); ctx.lineTo(p.x + 3.5, p.y); ctx.lineTo(p.x, p.y + 3.5); ctx.lineTo(p.x - 3.5, p.y); ctx.closePath(); ctx.fill(); }
      else if (later && num != null) _text(ctx, String(num), p.x, p.y + 3, col, FONT_M(8), 'center');   // its chapter's number (update351)
      else { ctx.beginPath(); ctx.arc(p.x, p.y, mine ? 2.6 : 1.8, 0, Math.PI * 2); ctx.fill(); }
      if (isA && num != null) _text(ctx, String(num), p.x + 13, p.y - 12, '#ffd27a', FONT_M(9), 'left');      // clear of its ring (update394)
      /* the label on a hair-line — the first spot clear of every label already down (the orrery's rule) */
      const sel = _sel === t.id, name = t.name, sub = subline(t);
      /* ONE LINE UNLESS IT MATTERS (update361): the mission's and the picked place's labels keep their second line;
         the rest are their names alone — half the height, and the cluster round Mare Imbrium stops running together */
      const full = isA || sel, LH = full ? 27 : 16;
      ctx.font = FONT_T(sel ? 11 : 10); const wN = ctx.measureText?.(name)?.width ?? name.length * 7;
      ctx.font = FONT_M(8); const wS = full ? (ctx.measureText?.(sub)?.width ?? sub.length * 5) : 0;
      const w = Math.max(wN, wS) + 4, prefLeft = p.x > VIEW.cx + _r * 0.3;
      let spot = _spotFor(p, w, LH, 16);                     // more rows since every chapter shows (update351); further out too (update361)
      if (!spot) spot = { lx: prefLeft ? p.x - 16 : p.x + 16, left: prefLeft, dy: 0, r: null };
      if (spot.r) _placed.push(spot.r);
      const ly = p.y + spot.dy;
      ctx.strokeStyle = 'rgba(200,215,235,0.35)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(p.x + (spot.left ? -8 : 8), p.y); ctx.lineTo(spot.lx + (spot.left ? 4 : -4), ly - 3); ctx.stroke();
      ctx.fillStyle = 'rgba(4,8,16,0.62)';
      ctx.fillRect(spot.left ? spot.lx - w - 2 : spot.lx - 4, ly - 12, w + 6, LH);
      _text(ctx, name, spot.lx, ly - 1, sel ? '#ffffff' : later ? INK().later : '#dfe8f4', FONT_T(sel ? 11 : 10), spot.left ? 'right' : 'left');
      if (full) _text(ctx, sub, spot.lx, ly + 11, isA ? '#ffd27a' : later ? '#7a8aa0' : '#8fa4bf', FONT_M(8), spot.left ? 'right' : 'left');
      ctx.restore();
      zones.push({ x: p.x - 11, y: p.y - 11, w: 22, h: 22, act: 'moonPick', arg: t.id });
    });
  }

  /** The order the act is flown in: a dashed line from each of its chapters to the next, the flown part solid. */
  function _drawRoute(ctx) {
    if (typeof Story === 'undefined' || !Story.ACTS) return;
    const n = Moon.actNow?.() ?? 1, act = Story.ACTS.find(x => x.n === n);
    if (!act) return;
    const terr = Moon.territories(_key);
    const pts = act.chapters.map(c => ({ c, t: terr.find(t => t.chapters.includes(c.id)) })).filter(q => q.t);
    ctx.save();
    for (let i = 1; i < pts.length; i++) {
      const A = pts[i - 1], B = pts[i];
      if (A.t.id === B.t.id) continue;
      const pa = markAt(A.t), pb = markAt(B.t);
      if (!pa || !pb) continue;
      const flown = Story.isDone(B.c.id);
      ctx.globalAlpha = Math.min(1, Math.min(pa.z, pb.z) * 3) * (flown ? 0.5 : 0.35);
      ctx.strokeStyle = flown ? Moon.houseColor(Moon.houses().mine) : '#c8d4e6';
      ctx.lineWidth = 1.2; ctx.setLineDash(flown ? [] : [4, 4]);
      ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  /** The base's contracts on the map (update351): a diamond each where it flies from — lit when it can be flown, grey
   *  with its padlock when not. A click picks it (or says why it is shut). */
  function _drawContracts(ctx, zones) {
    const list = Moon.contractSites?.(_key) ?? [];
    list.forEach(c => {
      const p = markAt(c); if (!p) return;
      const m = c.mission, shut = typeof missionRefusal === 'function' ? missionRefusal(m) : null;
      const col = shut ? INK().dia : '#5fe8ff', sel = _sel === c.id, fade = Math.min(1, (p.z - 0.04) * 5);
      ctx.save(); ctx.globalAlpha = fade;
      if (sel) { ctx.strokeStyle = 'rgba(95,232,255,0.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, Math.PI * 2); ctx.stroke(); }
      const d = 7;
      ctx.fillStyle = 'rgba(4,8,16,0.8)'; ctx.strokeStyle = col; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(p.x, p.y - d); ctx.lineTo(p.x + d, p.y); ctx.lineTo(p.x, p.y + d); ctx.lineTo(p.x - d, p.y); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (shut) {                                                            // a small padlock
        ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(p.x, p.y - 1.2, 1.8, Math.PI, 0); ctx.stroke(); ctx.fillRect(p.x - 2.4, p.y - 1.2, 4.8, 3.4);
      } else { ctx.fillStyle = col; ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3); }
      const name = m.label.toUpperCase(), sub = shut ? 'CONTRACT · LOCKED' : `CONTRACT · ${m.sectors} SECTOR${m.sectors > 1 ? 'S' : ''} · ${m.boss ? 'BOSS' : 'NO BOSS'}`;
      const full = sel, LH = full ? 27 : 16;                                 // update361: one line unless picked
      ctx.font = FONT_T(9); const wN = ctx.measureText?.(name)?.width ?? name.length * 7;
      ctx.font = FONT_M(8); const wS = full ? (ctx.measureText?.(sub)?.width ?? sub.length * 5) : 0;
      const w = Math.max(wN, wS) + 4, prefLeft = p.x > VIEW.cx + _r * 0.3;
      let spot = _spotFor(p, w, LH, 14);
      if (!spot) spot = { lx: prefLeft ? p.x - 14 : p.x + 14, left: prefLeft, dy: 0, r: null };   // never left without its name
      {
        if (spot.r) _placed.push(spot.r);
        const ly = p.y + spot.dy;
        ctx.strokeStyle = 'rgba(95,232,255,0.3)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(p.x + (spot.left ? -8 : 8), p.y); ctx.lineTo(spot.lx + (spot.left ? 4 : -4), ly - 3); ctx.stroke();
        ctx.fillStyle = 'rgba(4,8,16,0.62)'; ctx.fillRect(spot.left ? spot.lx - w - 2 : spot.lx - 4, ly - 12, w + 6, LH);
        _text(ctx, name, spot.lx, ly - 1, shut ? INK().shut : sel ? '#ffffff' : '#c8f4ff', FONT_T(9), spot.left ? 'right' : 'left');
        if (full) _text(ctx, sub, spot.lx, ly + 11, shut ? '#ff8a95' : '#5fe8ff', FONT_M(8), spot.left ? 'right' : 'left');
      }
      ctx.restore();
      zones.push({ x: p.x - 10, y: p.y - 10, w: 20, h: 20, act: 'moonContract', arg: m.id });
    });
  }

  function _drawInfo(ctx) {
    const M = Moon.get(_key), X = 24, Y = 20, W = 300;
    _box(ctx, X, _kit() ? 16 : Y, W, _kit() ? 690 : 688);                   // level with the contracts' panel (update377)
    const track = _kit() ? '#263248' : '#0a1018';
    _text(ctx, M.name, X + 16, Y + 34, '#e8f0ff', FONT_T(24));
    _text(ctx, M.sub, X + 16, Y + 52, '#7a90a8', FONT_M(9));
    let y = Y + 72;
    _text(ctx, 'THE MOON', X + 16, y, '#4db8ff', FONT_T(9)); y += 6;
    M.info.forEach(([k, v], i) => {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.02)' : 'rgba(255,255,255,0.045)'; ctx.fillRect(X + 10, y, W - 20, 22);
      _text(ctx, k, X + 18, y + 15, '#5f7893', FONT_M(8));
      let vs = 10;                                                          // a long one a size down: it ran over its own name (update377)
      if (_kit()) { ctx.font = FONT_M(8); const room = W - 36 - 8 - (ctx.measureText?.(k)?.width ?? 0); while (vs > 8 && (ctx.font = FONT_M(vs), ctx.measureText?.(v)?.width ?? 0) > room) vs--; }
      _text(ctx, v, X + W - 18, y + 15, '#c8d8f0', FONT_M(vs), 'right');
      y += 22;
    });
    y += 18;
    _text(ctx, 'HAZARDS IN ITS SKY', X + 16, y, '#ff9a50', FONT_T(9)); y += 6;
    Moon.HAZARD_KINDS.forEach(h => {
      const lv = Moon.hazardLevel(h.key, _key);
      _text(ctx, h.label, X + 18, y + 14, '#c8d8f0', FONT_M(10));
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i < lv.pips ? (lv.pips >= 4 ? '#ff7a4a' : '#ffb347') : 'rgba(255,255,255,0.08)';
        ctx.fillRect(X + 150 + i * 14, y + 6, 10, 10);
      }
      _text(ctx, lv.label, X + W - 18, y + 15, lv.pips ? '#ffb347' : '#5f7893', FONT_M(9), 'right');
      y += 20;
    });
    y += 16;
    if (M.locked && Moon.locked?.(_key)) {
      /* BEHIND THE MOON GATE (update331): a moon to look at — no house holds ground there yet, no war, no contract */
      _text(ctx, 'BEHIND THE MOON GATE', X + 16, y, '#ff8a95', FONT_T(9)); y += 10;
      ctx.font = FONT_M(10);
      ['Nobody flies here yet — the Gate is not built.', 'No contracts, no ground to take.', 'A look from afar: its sky, its cold, its day.']
        .forEach(l => { _text(ctx, l, X + 18, y + 14, '#9fb4cc', FONT_M(10)); y += 16; });
      return;
    }
    const h = Moon.houses();
    _text(ctx, 'THE HOUSES', X + 16, y, '#4db8ff', FONT_T(9)); y += 4;
    [['YOURS', h.mine], ['AT WAR', h.enemyA], ['AT WAR', h.enemyB], ['STANDS ASIDE', h.neutral]].forEach(([w, k]) => {
      if (_kit() && UIKit.SKIN?.on && UIKit.logo) UIKit.logo(ctx, k, X + 23, y + 11, 20);
      else { ctx.fillStyle = Moon.houseColor(k); ctx.fillRect(X + 18, y + 6, 10, 10); }
      _text(ctx, Moon.houseLabel(k).toUpperCase(), X + 36, y + 15, '#dfe8f4', FONT_T(9));
      _text(ctx, w, X + W - 18, y + 15, w === 'YOURS' ? '#1aff8c' : w === 'AT WAR' ? '#ff6a5a' : '#9fb4d0', FONT_M(9), 'right');
      y += 18;
    });
    /* THE WAR (update329: here, the right side is the contracts') */
    y += 18;
    const pr = Moon.progress(_key);
    _text(ctx, 'THE WAR FOR THE MOON', X + 16, y, '#e8f0ff', FONT_T(9));
    _text(ctx, `${pr.taken} / ${pr.total} TAKEN`, X + W - 18, y, '#ffd27a', FONT_M(10), 'right'); y += 8;
    ctx.fillStyle = track; ctx.fillRect(X + 16, y, W - 32, 5);
    ctx.fillStyle = '#ffd27a'; ctx.fillRect(X + 16, y, (W - 32) * (pr.total ? pr.taken / pr.total : 0), 5); y += 12;
    _text(ctx, `He3 ${pr.he3 ? `+${pr.he3}` : '—'} every contract home, off your harvest fields`, X + 16, y + 8, '#cfe4ff', FONT_M(9)); y += 18;
    pr.sectors.forEach(sc => {
      const col = Moon.houseColor(sc.taken === sc.of ? Moon.houses().mine : sc.house);
      _text(ctx, sc.name, X + 16, y + 10, '#c8d8f0', FONT_T(8));
      _text(ctx, `ACT ${['', 'I', 'II', 'III', 'IV'][sc.act] ?? sc.act} · ${Moon.houseLabel(sc.house).toUpperCase()}`, X + 16, y + 21, col, FONT_M(8));
      _text(ctx, `${sc.taken}/${sc.of}`, X + W - 18, y + 12, sc.taken === sc.of ? '#1aff8c' : '#9fb4d0', FONT_M(9), 'right');
      ctx.fillStyle = track; ctx.fillRect(X + 170, y + 16, W - 210, 4);
      ctx.fillStyle = '#1aff8c'; ctx.fillRect(X + 170, y + 16, (W - 210) * (sc.taken / sc.of), 4);
      y += 27;
    });
  }

  /* THE CARD UNDER THE GLOBE: the place picked (else the mission) — its ground, who holds it, its chapters */
  function _drawContractCard(ctx, c) {
    const C = CARD, m = c.mission, shut = typeof missionRefusal === 'function' ? missionRefusal(m) : null;
    _box(ctx, C.x, C.y, C.w, C.h, 'rgba(6,10,20,0.86)', shut ? '#3a3040' : '#1e4a5a');
    _text(ctx, shut ? 'A CONTRACT · LOCKED' : 'A CONTRACT · PICK IT, THEN LAUNCH', C.x + 12, C.y + 15, shut ? '#ff8a95' : '#5fe8ff', FONT_T(8));
    _text(ctx, m.label.toUpperCase(), C.x + 12, C.y + 34, '#ffffff', FONT_T(13));
    _text(ctx, `from ${c.name}`, C.x + C.w - 12, C.y + 15, '#7a90a8', FONT_M(9), 'right');
    let line = shut ?? `${m.sectors} sector${m.sectors > 1 ? 's' : ''} · ${m.boss ? 'BOSS' : 'NO BOSS'} · bonus ${m.ccBonus} CC — ${m.blurb ?? ''}`;
    ctx.font = FONT_M(9);
    while (line.length > 8 && (ctx.measureText?.(line)?.width ?? 0) > C.w - 24) line = line.slice(0, -2).trimEnd() + '…';
    _text(ctx, line, C.x + 12, C.y + 50, shut ? '#ff8a95' : '#9fb4d0', FONT_M(9));
  }
  /* THE CARD SAYS IT CHANGED (update381, jj 23.12: „zmienia się info, mało to trochę widoczne”): a flash round it, dying in a second */
  let _cardWas, _cardT = -9;
  function _cardFlash(ctx) {
    if (!_kit() || !UIKit.SKIN?.on) return;
    if (_cardWas !== _sel) { if (_cardWas !== undefined) _cardT = _t; _cardWas = _sel; }
    const a = 1 - (_t - _cardT) / 1.1;
    if (!(a > 0)) return;
    ctx.save(); ctx.globalAlpha = Math.min(1, a); ctx.shadowColor = '#7cf5ff'; ctx.shadowBlur = 18; ctx.strokeStyle = '#7cf5ff'; ctx.lineWidth = 3;
    ctx.strokeRect(CARD.x - 4, CARD.y - 4, CARD.w + 8, CARD.h + 8);
    ctx.globalAlpha *= 0.18; ctx.fillStyle = '#7cf5ff'; ctx.fillRect(CARD.x, CARD.y, CARD.w, CARD.h); ctx.restore();
  }
  function _drawCard(ctx) {
    const c = _sel && String(_sel).startsWith('contract:') ? (Moon.contractSites?.(_key) ?? []).find(q => q.id === _sel) : null;
    if (c) { _drawContractCard(ctx, c); return; }
    const t = (_sel && Moon.territoryById(_sel, _key)) || Moon.active(_key);
    if (!t) return;
    const C = CARD, terr = Moon.TERRAIN[t.type], isA = Moon.active(_key)?.id === t.id, own = Moon.owner(t);
    _box(ctx, C.x, C.y, C.w, C.h, 'rgba(6,10,20,0.86)', isA ? '#6a5630' : '#1e2d4a');
    _text(ctx, isA ? 'THE MISSION NOW' : Moon.captured(t) ? 'YOUR GROUND' : t.sector.role === 'neutral' ? 'STANDS ASIDE' : 'HELD BY THE ENEMY',
          C.x + 12, C.y + 15, isA ? '#ffd27a' : '#4db8ff', FONT_T(8));
    _text(ctx, t.name, C.x + 12, C.y + 34, '#ffffff', FONT_T(13));
    _text(ctx, `${terr.label} · ${t.sector.name} · ${terr.blurb}`, C.x + 12, C.y + 50, '#7a90a8', FONT_M(9));
    _text(ctx, `HELD BY ${Moon.houseLabel(own).toUpperCase()}${terr.he3 ? `  ·  He3 +${terr.he3}` : ''}`, C.x + C.w - 12, C.y + 15, Moon.houseColor(own), FONT_M(9), 'right');
    const chs = (t.chapters ?? []).map(id => {
      const ch = typeof Story !== 'undefined' ? Story.chapterById?.(id) : null;
      return `${typeof Story !== 'undefined' && Story.isDone(id) ? '✓' : '○'} ${ch ? ch.title : id}`;
    });
    if (chs.length) _text(ctx, chs.join('   '), C.x + C.w - 12, C.y + 34, isA ? '#ffd27a' : '#9fb4d0', FONT_M(9), 'right');
  }

  function draw(ctx, W, H, zones = []) {
    if (typeof Moon === 'undefined' || !Moon.get(_key)) return;
    ctx.save();
    ctx.fillStyle = '#02040a'; ctx.fillRect(0, 0, W, H);
    try { Renderer.drawBackground(0); } catch (e) { /* a starfield only */ }
    ctx.fillStyle = 'rgba(2,4,10,0.55)'; ctx.fillRect(0, 0, W, H);
    _drawOrbits(ctx);
    const ground = _drawGlobe(ctx);
    const list = Moon.territories(_key).filter(t => Moon.visible(t, _key));
    if (ground || capturing()) {                         // the marks come with the ground, never over „CHARTING THE SURFACE” (update394)
      _drawLights(ctx, list);
      _drawRoute(ctx);                                   // update351: the act's chapters in their order
      _drawMarks(ctx, zones, list);
      _drawContracts(ctx, zones);                        // update351: the contracts, where each flies from
      _drawSectorNames(ctx);
    }
    _drawInfo(ctx);
    _drawCard(ctx); _cardFlash(ctx);
    const cap = capturing();
    if (cap && cap.phase !== 'turn') {
      /* the banner over the globe: what was taken, for whom */
      const al = Math.min(1, (cap.wash) * 3);
      ctx.save(); ctx.globalAlpha = al;
      const by = 54;                                    // under the toasts at the top (update330)
      _box(ctx, VIEW.cx - 190, by, 380, 54, 'rgba(6,10,20,0.9)', Moon.houseColor(Moon.houses().mine));
      _text(ctx, 'TERRITORY TAKEN', VIEW.cx, by + 20, Moon.houseColor(Moon.houses().mine), FONT_T(10), 'center');
      _text(ctx, `${cap.t.name}  ·  ${Moon.houseLabel(Moon.houses().mine).toUpperCase()}`, VIEW.cx, by + 42, '#ffffff', FONT_T(14), 'center');
      if (cap.all > 1) _text(ctx, `${cap.n} / ${cap.all}`, VIEW.cx + 180, by + 20, '#9fb4d0', FONT_M(9), 'right');
      ctx.restore();
    }
    _text(ctx, 'drag to turn  ·  wheel to zoom  ·  click a mark  ·  ESC back', VIEW.cx, 712, '#5f7893', FONT_M(9), 'center');
    const a = cap ? null : Moon.active(_key);            // the next place waits for the taking to be played
    if (a) _button(ctx, zones, CENTRE, `▸  ${a.name}`, null, 'moonPick', a.id, '#ffd27a');
    ctx.restore();
  }

  return { VIEW, TEX, SUN, PANELS, CARD, CENTRE, CAPTURE, capturing, skipCapture, open, select, selected, angles, setAngles, update, draw,
           texture, warm, warmSoon, charted, portrait, BG, toView, toMoon, anglesFor, markAt, lightAt, subline, markNumber,
           _disc: () => _disc };
})();

if (typeof window !== 'undefined') window.MoonView = MoonView;
