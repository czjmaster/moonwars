// Moon Wars: an ion bolt shorting out on a hull plate. No floor, no gravity.
import { fit, burst, fly, seg, ease, bolt, forks, rng, clamp, WHITE, TAU } from "../../core/index.js";

export const meta = {
  name: "Hull hit (ion)",
  desc: "An ion bolt shorts out on the plate: a white pop, arcs that crawl out over the hull and re-fork every other frame, a dashed EMP ring that turns as it runs out, and blue motes that blink and die.",
  tags: ["moonwars", "impact", "ion", "emp", "electric", "space", "one-shot"],
  size: [96, 88],
  origin: [48, 44],
  duration: 0.7,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#0a0828", "#1a1c6e", "#2c3cc0", "#4a6cf0", "#6a8cff", "#9ab4ff", "#c8d8ff", "#ffffff"], seed: 3 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 8);
  const live = 1 - seg(t, 0.3, 0.62);
  p.glow(0, 0, 34, C[3], 0.5 * (1 - seg(t, 0, 0.5)) ** 2);
  p.glow(0, 0, 12, C[6], 1 - seg(t, 0, 0.15));
  if (t < 0.04) p.circle(0, 0, 5, WHITE);
  else if (t < 0.12) p.circle(0, 0, 3 * (1 - seg(t, 0.04, 0.12) * 0.5), C[6]);
  // the arcs: they reach out over the plate, fork, and snap to a new shape every 1/15 s
  const f = Math.floor(t * 15);
  if (live > 0) {
    burst(6, o.seed, (r, i) => {
      const a = r.range(0, TAU), reach = r.range(12, 24) * ease.outCubic(seg(t, 0, 0.12)) * (0.6 + 0.4 * live);
      if (reach < 2) return;
      const j = rng(o.seed, i, f), wob = j.range(-0.35, 0.35);
      const path = bolt(j, 0, 0, Math.cos(a + wob) * reach, Math.sin(a + wob) * reach, { jag: 0.28, depth: 3 });
      const col = live > 0.7 ? (i % 2 ? WHITE : C[6]) : live > 0.35 ? C[5] : C[4];
      p.polyline(path, col, 0.95);
      for (const fk of forks(j, path, { count: 1, len: reach * 0.5, jag: 0.3 })) p.polyline(fk, C[4], 0.8 * live);
      const [ex, ey] = path[path.length - 1];
      p.light(ex, ey, C[5], 0.6 * live);
      p.glowLine(0, 0, ex, ey, 3, C[3], 0.18 * live);
    });
  }
  // the EMP ring: dashes that turn as it runs out, then thin out into dots
  for (const [d0, R, w] of [[0, 30, 1], [0.08, 20, 1]]) {
    const u = seg(t, d0, d0 + 0.5);
    if (u <= 0 || u >= 1) continue;
    const r = 4 + R * ease.outCubic(u), n = Math.max(12, Math.round(r * 1.6)), spin = u * 1.4;
    for (let s = 0; s < n; s++) {
      const on = (s + Math.floor(u * 6)) % 4 < (u < 0.5 ? 3 : 1);
      if (!on) continue;
      const g = spin + (s / n) * TAU;
      p.dot(Math.cos(g) * r, Math.sin(g) * r, u < 0.35 ? C[6] : C[4], (1 - u) * 1.1);
    }
    p.glowRing(0, 0, r, 3, C[3], 0.22 * (1 - u));
  }
  // motes thrown off: slow, blinking, gone
  burst(16, o.seed + 7, (r, i) => {
    const a = r.range(0, TAU), v = r.range(20, 70), life = r.range(0.3, 0.68), d0 = r.range(0, 0.08);
    const age = t - d0;
    if (age < 0 || age >= life) return;
    const u = age / life, [x, y] = fly(0, 0, Math.cos(a) * v, Math.sin(a) * v, age, 0, 1.5);
    if ((Math.floor(age * 30) + i) % 4 === 0) return;
    p.px(x, y, u < 0.3 ? C[7] : u < 0.6 ? C[5] : C[3]);
    p.light(x, y, C[4], 0.25 * (1 - u));
  });
}
