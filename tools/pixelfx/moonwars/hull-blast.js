// Moon Wars: a missile (or a shell, or a torpedo) going off against a hull in open space.
import { fit, burst, fly, flyV, seg, ease, flare, rng, clamp, WHITE, TAU, hex } from "../../core/index.js";

export const meta = {
  name: "Hull hit (blast)",
  desc: "A warhead goes off against the hull: a white hero frame, a fireball of lit puffs that boils out and cools through yellow and orange into a drifting smoke shell, a pale shock ring, sparks and hot plate chips that tumble away with no gravity, embers that linger.",
  tags: ["moonwars", "impact", "explosion", "missile", "space", "one-shot"],
  size: [136, 120],
  origin: [68, 60],
  duration: 1.25,
  loop: false,
  fps: 30,
  bg: "dark",
  options: {
    palette: ["#1f0b10", "#4a1118", "#8c1d1c", "#cc3a1a", "#f2701f", "#ffae35", "#ffe27a", "#fff8d6"],
    smoke: ["#120e14", "#1d1a22", "#2e2a35", "#433e4b", "#5c5664"],
    metal: ["#1c2230", "#4a5468", "#9aa6ba"],
    ring: "#ffe8b0",
    k: 1,
    seed: 11,
  },
};

/** The blast itself, at (x, y), age t, size k: shared with the ship's death. */
export function blast(p, x, y, t, k, seed, C, S, M, ringCol, dur = 1.25) {
  if (t < 0 || t >= dur) return;
  const T = t / dur;
  // light: a hot white pool for the first frames, a long orange one after
  p.glow(x, y, 48 * k, C[5], 0.7 * (1 - seg(t, 0, 0.5)) ** 2);
  p.glow(x, y, 18 * k, WHITE, 1 - seg(t, 0, 0.1));
  // the shock ring: fast, pale, thin
  const ru = seg(t, 0, 0.42);
  if (ru > 0 && ru < 1) {
    const r = 8 * k + 34 * k * ease.outCubic(ru);
    p.ring(x, y, r, ru < 0.3 ? 2 : 1, ringCol, (1 - ru) * 0.9);
    p.glowRing(x, y, r, 4, C[4], 0.3 * (1 - ru));
  }
  // smoke: the fire's shell going grey, swelling and thinning (soft discs, drawn behind the fire)
  burst(13, seed + 3, (r, i) => {
    const a = (i / 13) * TAU + r.range(-0.25, 0.25), d = (i < 3 ? r.range(0, 5) : r.range(7, 15)) * k, s0 = r.range(0.14, 0.3);
    const age = t - s0;
    if (age < 0) return;
    const u = clamp(age / (dur - s0)), out = d + 13 * k * ease.outCubic(u);
    const rad = (6 + 8 * ease.outQuad(u)) * k * r.range(0.8, 1.15);
    const sx = x + Math.cos(a) * out, sy = y + Math.sin(a) * out;
    p.disc(sx, sy, rad, u < 0.18 ? C[2] : S[3], 0.5 * (1 - u) ** 1.3);
    if (u < 0.5) p.disc(sx - rad * 0.25, sy - rad * 0.3, rad * 0.55, S[4], 0.3 * (1 - u * 2));   // lit on top
  });
  // the fireball: lit puffs that boil out, cool and shrink
  burst(10, seed, (r, i) => {
    const a = (i / 10) * TAU + r.range(-0.3, 0.3), d = (i === 0 ? 0 : r.range(7, 17)) * k, life = r.range(0.32, 0.58), d0 = i === 0 ? 0 : r.range(0, 0.07);
    const age = t - d0;
    if (age < 0 || age >= life) return;
    const u = age / life, out = d * ease.outCubic(Math.min(1, u * 2.2)) + 3 * k * u;
    const px = x + Math.cos(a) * out, py = y + Math.sin(a) * out;
    const rad = (i === 0 ? 12 : r.range(6, 9.5)) * k * (0.6 + 0.6 * ease.outCubic(Math.min(1, u * 3))) * (1 - u * 0.45);
    const body = u < 0.15 ? C[7] : u < 0.35 ? C[6] : u < 0.55 ? C[5] : u < 0.75 ? C[4] : C[3];
    const rim = u < 0.35 ? C[5] : u < 0.6 ? C[3] : C[2];
    p.circle(px, py, rad, rim);
    p.circle(px - rad * 0.18, py - rad * 0.22, rad * 0.72, body);
    if (u < 0.5) p.circle(px - rad * 0.3, py - rad * 0.35, rad * 0.32, u < 0.25 ? WHITE : C[7]);
    p.light(px, py, C[5], 0.35 * (1 - u));
  });
  // the white hero frame
  if (t < 0.05) {
    p.circle(x, y, 11 * k, WHITE);
    flare(p, x, y, 26 * k, 0.6, [hex2(C[3]), hex2(C[5]), hex2(C[6]), "#ffffff"]);
  }
  // sparks: fast, stretched, dragging to a stop
  burst(Math.round(18 * k), seed + 5, (r) => {
    const a = r.range(0, TAU), v = r.range(150, 340) * k, life = r.range(0.2, 0.5);
    if (t >= life) return;
    const u = t / life, [sx, sy] = fly(x, y, Math.cos(a) * v, Math.sin(a) * v, t, 0, 3.8), [vx, vy] = flyV(Math.cos(a) * v, Math.sin(a) * v, t, 0, 3.8);
    p.line(sx, sy, sx - vx * 0.035, sy - vy * 0.035, (s) => (s < 0.3 ? (u < 0.4 ? WHITE : C[6]) : C[4]), (s) => 1 - s * 0.7);
    p.light(sx, sy, C[5], 0.4 * (1 - u));
  });
  // chips of plate, tumbling away with a hot edge that cools
  burst(Math.round(8 * k), seed + 9, (r, i) => {
    const a = r.range(0, TAU), v = r.range(50, 130) * k, life = r.range(0.7, dur - 0.05), spin = r.range(8, 16);
    if (t >= life) return;
    const u = t / life, [cx, cy] = fly(x, y, Math.cos(a) * v, Math.sin(a) * v, t, 0, 1.4);
    const ph = Math.floor(t * spin + i) % 4, w = ph === 0 ? 2 : ph === 2 ? 1 : 2, h = ph === 1 ? 2 : 1;
    const al = u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3;
    p.rect(Math.round(cx), Math.round(cy), w, h, M[ph % 2 ? 1 : 2], al);
    if (u < 0.45) p.dot(Math.round(cx) - 1, Math.round(cy), u < 0.2 ? C[6] : C[4], al);
  });
  // embers that linger and blink out
  burst(Math.round(10 * k), seed + 13, (r, i) => {
    const a = r.range(0, TAU), v = r.range(20, 60) * k, d0 = r.range(0.1, 0.3), life = r.range(0.5, dur - d0);
    const age = t - d0;
    if (age < 0 || age >= life) return;
    const u = age / life, [ex, ey] = fly(x, y, Math.cos(a) * v, Math.sin(a) * v, age, 0, 1.1);
    if (u > 0.5 && (Math.floor(age * 24) + i) % 3 === 0) return;
    p.px(ex, ey, u < 0.3 ? C[6] : u < 0.65 ? C[5] : C[3]);
    p.light(ex, ey, C[4], 0.25 * (1 - u));
  });
}

function hex2(c) {
  const r = c & 255, g = (c >>> 8) & 255, b = (c >>> 16) & 255;
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
}

export function draw(p, t, o) {
  const C = fit(o.palette, 8), S = fit(o.smoke, 5), M = fit(o.metal, 3);
  blast(p, 0, 0, t, o.k, o.seed, C, S, M, hex(o.ring), meta.duration);
}
