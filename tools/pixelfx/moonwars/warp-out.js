// Moon Wars: a ship jumping out — space tears along her line, folds shut on her bow and lets go with a pop.
import { fit, burst, fly, seg, ease, bump, sparkle, flare, rng, clamp, WHITE, TAU } from "../../core/index.js";

export const meta = {
  name: "Warp out",
  desc: "A ship jumps away to the right: streaks of light rush past along her line, a bright tear opens through her and pinches shut on a point ahead of her bow, then a white pop throws a ring and a few glints that twinkle out.",
  tags: ["moonwars", "warp", "jump", "ftl", "space", "one-shot"],
  size: [480, 150],
  origin: [240, 75],
  duration: 1.5,
  loop: false,
  fps: 30,
  bg: "dark",
  // origin: the middle of her hull at the moment she goes; the pinch lands `ahead` px in front of it
  options: { palette: ["#0a0f2e", "#172a78", "#2550d0", "#3f8cff", "#7cc8ff", "#c8f0ff", "#ffffff"], ahead: 40, span: 150, seed: 4 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 7), A = o.ahead, Sp = o.span;
  const PINCH = 0.55;
  // 0. the first instant: her stern flares and space splits along her line
  if (t < 0.12) {
    const u = seg(t, 0, 0.12);
    p.glow(-Sp * 0.6, 0, 40, C[4], 0.8 * (1 - u));
    p.line(-Sp, 0, A, 0, (s) => (s < 0.15 ? C[4] : s < 0.6 ? C[5] : WHITE), (s) => (1 - u) * (0.4 + 0.6 * s));
    p.ellipse(-Sp * 0.6, 0, 6 * (1 - u) + 1, 14 * (1 - u) + 1, WHITE, 1 - u);
  }
  // 1. the streaks: light dragged past her along the jump line, faster and longer as it goes
  burst(48, o.seed, (r, i) => {
    const y = r.range(-1, 1) ** 3 * 56, x0 = r.range(-Sp, Sp * 0.6), d0 = r.range(0, 0.3), life = r.range(0.22, 0.4);
    const age = t - d0;
    if (age < 0 || age >= life) return;
    const u = age / life, x = x0 + 1100 * age * age + 80 * age, L = 10 + 150 * u * u;
    const yy = y * (1 - 0.6 * seg(t, 0.15, PINCH));        // drawn in towards the line as the fold closes
    p.line(x - L, yy, x, yy, (s) => (s > 0.85 ? WHITE : s > 0.5 ? C[5] : C[3]), (s) => s * (1 - u * 0.6));
    p.light(x, yy, C[4], 0.45 * (1 - u));
    p.dot(x, yy, WHITE, 1 - u * 0.5);
  });
  // 2. the tear: a bright seam along her line that swells, then is pulled shut onto the pinch point
  const open = bump(t, 0, PINCH + 0.06);
  if (open > 0) {
    const close = ease.inCubic(seg(t, 0.12, PINCH));
    const x0 = lerp(-Sp, A, close), x1 = lerp(A + 160, A, close), h = 1.5 + 6 * open * (1 - close * 0.8);
    for (let x = Math.floor(x0); x <= x1; x++) {
      const u = (x - x0) / Math.max(1, x1 - x0), w = h * Math.sin(Math.PI * u);
      if (w < 0.3) continue;
      p.dot(x, 0, WHITE, open);
      for (let k = 1; k <= w; k++) {
        const col = k < w * 0.5 ? C[5] : C[4];
        p.dot(x, -k, col, open * (1 - k / (w + 1)));
        p.dot(x, k, col, open * (1 - k / (w + 1)));
      }
    }
    p.glowLine(x0, 0, x1, 0, 14 + 14 * open, C[3], 0.55 * open);
  }
  // 3. the lens: a thin outline of folded space drawn in onto the pinch
  const lu = seg(t, 0.1, PINCH);
  if (lu > 0 && lu < 1) {
    const rx = 120 * (1 - ease.inQuad(lu)) + 2, ry = 46 * (1 - ease.inQuad(lu)) + 1, cx = lerp(A * 0.4, A, lu), n = Math.round(rx * 2.4);
    for (let s = 0; s < n; s++) {
      if ((s + Math.floor(lu * 12)) % 3 === 0) continue;
      const g = (s / n) * TAU;
      p.dot(cx + Math.cos(g) * rx, Math.sin(g) * ry, lu < 0.6 ? C[5] : WHITE, Math.sin(Math.PI * lu));
    }
  }
  // 4. the pop: a white frame at the point, a ring, light, and glints that twinkle out
  const pu = seg(t, PINCH, PINCH + 0.9);
  if (pu > 0 && pu < 1) {
    p.glow(A, 0, 80, C[4], (1 - pu) ** 2);
    p.glow(A, 0, 24, WHITE, 1 - seg(pu, 0, 0.2));
    if (t < PINCH + 0.07) {
      p.circle(A, 0, 9, WHITE);
      flare(p, A, 0, 52, 0.7, o.palette);
    }
    for (const [d, R, w] of [[0, 78, 2], [0.12, 50, 1]]) {
      const q = seg(pu, d, 1);
      if (q <= 0 || q >= 1) continue;
      const r = 4 + R * ease.outCubic(q);
      p.ring(A, 0, r, q < 0.25 ? w + 1 : w, q < 0.3 ? WHITE : C[4], (1 - q) * 0.95);
      p.glowRing(A, 0, r, 5, C[3], 0.4 * (1 - q));
    }
    burst(9, o.seed + 9, (g, i) => {
      const a = g.range(0, TAU), d = g.range(10, 60), tw = g.range(0.15, 0.65);
      const w = bump(pu, tw - 0.15, tw + 0.25);
      if (w <= 0) return;
      sparkle(p, A + Math.cos(a) * d, Math.sin(a) * d * 0.6, 1 + 3 * w, C[5], C[3], 0.4 * w);
    });
  }
}

function lerp(a, b, u) { return a + (b - a) * u; }
