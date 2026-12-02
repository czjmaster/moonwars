// Moon Wars: a whole hull going up in space: the core blows, blasts run along her length, she breaks into plates.
import { fit, burst, fly, flyV, seg, ease, flare, rng, clamp, WHITE, TAU, hex } from "../../core/index.js";
import { blast } from "./hull-blast.js";

export const meta = {
  name: "Ship explodes",
  desc: "A hull dies: a blinding white frame, the core's fireball, a chain of blasts racing out along her length, a flat shock ring that sweeps far out, torn hull plates tumbling away trailing sparks, and a long wake of smoke and embers that thins to nothing.",
  tags: ["moonwars", "explosion", "ship", "space", "death", "one-shot"],
  size: [400, 240],
  origin: [200, 120],
  duration: 2.8,
  loop: false,
  fps: 30,
  bg: "dark",
  options: {
    palette: ["#1f0b10", "#4a1118", "#8c1d1c", "#cc3a1a", "#f2701f", "#ffae35", "#ffe27a", "#fff8d6"],
    smoke: ["#120e14", "#1d1a22", "#2e2a35", "#433e4b", "#5c5664"],
    metal: ["#1c2230", "#2e3648", "#4a5468", "#6e7a90", "#9aa6ba"],
    ring: "#d8ecff",
    span: 150,
    seed: 21,
  },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 8), S = fit(o.smoke, 5), M = fit(o.metal, 5), W = o.span, H = W * 0.38;
  // the light of it: a white sun for a moment, then a long orange pool
  p.glow(0, 0, 160, C[5], 0.55 * (1 - seg(t, 0, 1.6)) ** 2);
  p.glow(0, 0, 70, WHITE, 1 - seg(t, 0, 0.22));
  // the flat shock ring: she was a disc of plates, the wave runs out in her plane
  for (const [d0, R, col, th] of [[0.02, 1.25, hex(o.ring), 2], [0.16, 0.95, C[6], 1]]) {
    const u = seg(t, d0, d0 + 0.9);
    if (u <= 0 || u >= 1) continue;
    const rx = 20 + W * R * ease.outCubic(u), ry = rx * 0.42, n = Math.round(rx * 3);
    for (let s = 0; s < n; s++) {
      const g = (s / n) * TAU;
      for (let w = 0; w < (u < 0.35 ? th : 1); w++) p.dot(Math.cos(g) * (rx - w), Math.sin(g) * (ry - w * 0.42), col, (1 - u) * 1.05);
    }
    p.glow(0, 0, rx * 0.9, C[4], 0.08 * (1 - u));
  }
  // the chain: blasts racing out from the core to her ends, each its own size
  burst(12, o.seed, (r, i) => {
    const side = i % 2 ? 1 : -1, reach = (i === 0 ? 0 : 0.12 + 0.8 * ((i - 1) / 10) + r.range(-0.06, 0.06)) * W * side;
    const bx = reach, by = (i === 0 ? 0 : r.range(-H, H) * (1 - Math.abs(reach) / W * 0.5));
    const d0 = i === 0 ? 0 : 0.04 + (Math.abs(reach) / W) * 0.5 + r.range(0, 0.1);
    const k = i === 0 ? 2.2 : r.range(0.8, 1.3);
    blast(p, bx, by, t - d0, k, o.seed * 7 + i * 13, C, S, [M[1], M[2], M[4]], C[6], i === 0 ? 1.9 : 1.25);
  });
  // the plates she breaks into: tumbling, hot at the torn edge, trailing sparks, gone at the end
  burst(16, o.seed + 41, (r, i) => {
    const a = r.range(0, TAU), v = r.range(40, 150), life = r.range(1.6, 2.7), spin = r.range(3, 9);
    const sx0 = r.range(-W * 0.7, W * 0.7), sy0 = r.range(-H * 0.6, H * 0.6), d0 = Math.abs(sx0) / W * 0.4;
    const age = t - d0;
    if (age < 0 || age >= life) return;
    const u = age / life, [x, y] = fly(sx0, sy0, Math.cos(a) * v, Math.sin(a) * v * 0.7, age, 0, 0.5);
    const w = r.int(4, 8), h = r.int(2, 4), ph = (age * spin) % 2, flip = ph > 1, ww = Math.max(1, Math.round(w * Math.abs(1 - ph % 1 * 2)) || 1);
    const al = u < 0.75 ? 1 : 1 - (u - 0.75) / 0.25;
    const X = Math.round(x - ww / 2), Y = Math.round(y - h / 2);
    p.rect(X, Y, flip ? h : ww, flip ? ww : h, M[2 + (i % 3)], al);
    p.rect(X, Y, flip ? h : ww, 1, M[4], al * 0.8);
    if (u < 0.5) p.dot(X - 1, Y + 1, u < 0.2 ? C[6] : C[4], al);   // the torn edge, still hot
    // a trail of sparks and smoke where it has been
    for (let j = 1; j <= 4; j++) {
      const ta = age - j * 0.05;
      if (ta < 0) break;
      const [tx, ty] = fly(sx0, sy0, Math.cos(a) * v, Math.sin(a) * v * 0.7, ta, 0, 0.5);
      if (u < 0.55) p.dot(tx, ty, j < 2 ? C[5] : C[3], (1 - u) * (1 - j / 5));
      else p.disc(tx, ty, 1.5 + j * 0.4, S[3], 0.25 * (1 - u));
    }
  });
  // the long wake: embers drifting off and blinking out
  burst(40, o.seed + 77, (r, i) => {
    const a = r.range(0, TAU), v = r.range(15, 70), d0 = r.range(0.2, 0.9), life = r.range(0.8, 1.8);
    const sx0 = r.range(-W * 0.8, W * 0.8), sy0 = r.range(-H * 0.7, H * 0.7);
    const age = t - d0;
    if (age < 0 || age >= life || d0 + life > meta.duration) return;
    const u = age / life, [x, y] = fly(sx0, sy0, Math.cos(a) * v, Math.sin(a) * v, age, 0, 0.9);
    if (u > 0.45 && (Math.floor(age * 20) + i) % 3 === 0) return;
    p.px(x, y, u < 0.25 ? C[7] : u < 0.55 ? C[5] : C[3]);
    p.light(x, y, C[4], 0.2 * (1 - u));
  });
  // the hero frame: everything white for two frames
  if (t < 0.07) {
    p.ellipse(0, 0, 34, 18, WHITE);
    flare(p, 0, 0, 90, 0.5, ["#cc3a1a", "#ffae35", "#ffe27a", "#ffffff"]);
  }
}
