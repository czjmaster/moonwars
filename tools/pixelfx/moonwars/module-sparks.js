// Moon Wars: a broken module shorting out: a snap of current and a shower of sparks onto the deck.
import { fit, burst, fly, flyV, seg, bolt, forks, rng, WHITE, TAU } from "../../core/index.js";

export const meta = {
  name: "Module shorts out",
  desc: "A damaged module shorts: a blue-white snap of current that re-forks twice, a pop of light, and a spray of sparks that arc out, fall under the ship's gravity, cool from white to red and blink out.",
  tags: ["moonwars", "sparks", "electric", "damage", "ship", "one-shot"],
  size: [72, 72],
  origin: [36, 16],
  duration: 0.75,
  loop: false,
  fps: 30,
  bg: "dark",
  options: {
    palette: ["#2a0a08", "#8c1d1c", "#e04a12", "#ff9a2a", "#ffd23c", "#fff08a", "#ffffff"],
    zap: ["#172a78", "#3f8cff", "#c8f0ff"],
    seed: 8,
  },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 7), Z = fit(o.zap, 3);
  // the snap: a short arc that jumps twice
  if (t < 0.14) {
    const f = Math.floor(t * 22), j = rng(o.seed, f), a = j.range(-0.6, 0.6) + Math.PI / 2;
    const path = bolt(j, 0, 0, Math.cos(a) * 11, Math.sin(a) * 11 - 2, { jag: 0.35, depth: 3 });
    p.polyline(path, f % 2 ? Z[2] : WHITE, 1);
    for (const fk of forks(j, path, { count: 2, len: 6 })) p.polyline(fk, Z[1], 0.9);
    p.glow(0, 0, 18, Z[1], 0.7);
    p.circle(0, 0, 2, WHITE);
  }
  p.glow(0, 2, 22, C[3], 0.4 * (1 - seg(t, 0, 0.4)) ** 2);
  // the sparks: thrown out and down, falling, stretched by their speed
  burst(20, o.seed + 1, (r, i) => {
    const a = r.range(-0.3, Math.PI + 0.3), v = r.range(60, 150), life = r.range(0.35, 0.7), d0 = r.range(0, 0.08);
    const age = t - d0;
    if (age < 0 || age >= life) return;
    const u = age / life, g = 420;
    const [x, y] = fly(0, 0, Math.cos(a) * v, Math.sin(a) * v * 0.6 - 30, age, g, 1.5);
    const [vx, vy] = flyV(Math.cos(a) * v, Math.sin(a) * v * 0.6 - 30, age, g, 1.5);
    if (u > 0.65 && (Math.floor(age * 30) + i) % 3 === 0) return;
    const col = u < 0.2 ? WHITE : u < 0.45 ? C[5] : u < 0.7 ? C[4] : C[3];
    p.line(x, y, x - vx * 0.025, y - vy * 0.025, (s) => (s < 0.4 ? col : C[2]), (s) => 1 - s * 0.6);
    p.light(x, y, C[4], 0.35 * (1 - u));
  });
}
