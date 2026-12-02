// Moon Wars: a fire burning on a ship's deck (gravity on, so it rises). Loops clean.
import { fit, cycle, seg, ease, loopNoise, clamp, WHITE, TAU } from "../../core/index.js";

export const meta = {
  name: "Deck fire",
  desc: "A fire on the deck plates: three licking tongues that sway and stretch, white-hot at the root and red at the tips, licks torn off the tops, sparks and embers rising, a curl of smoke, and a warm pool of light.",
  tags: ["moonwars", "fire", "flame", "ship", "loop"],
  size: [48, 64],
  origin: [24, 60],
  duration: 1.2,
  loop: true,
  fps: 30,
  bg: "dark",
  options: {
    palette: ["#2a0a08", "#5a1410", "#a8260f", "#e04a12", "#ff7c20", "#ffb347", "#ffe27a", "#fff8d6"],
    smoke: ["#141018", "#221c26", "#332b38"],
    seed: 6,
  },
};

/** one tongue: a column of rows, each a span whose half-width narrows to the tip; cx sways with height */
function tongue(p, bx, H, W, ph, seed, C, k) {
  for (let y = 0; y <= H; y++) {
    const u = y / H;
    const sway = Math.sin(ph * TAU + u * 2.4 + seed) * 2.5 * u + Math.sin(ph * TAU * 2 + seed * 3) * 1.2 * u * u;
    const hw = W * Math.pow(1 - u, 0.75) * (0.85 + 0.15 * Math.sin(ph * TAU * 3 + u * 6 + seed));
    if (hw < 0.35) continue;
    const cx = bx + sway;
    for (let x = Math.floor(cx - hw); x <= Math.ceil(cx + hw); x++) {
      const e = Math.abs(x + 0.5 - cx) / hw;
      if (e > 1) continue;
      const heat = (1 - u) * (1 - e * 0.85);            // hot at the root and in the middle
      const col = heat > 0.72 ? C[7] : heat > 0.55 ? C[6] : heat > 0.4 ? C[5] : heat > 0.25 ? C[4] : heat > 0.12 ? C[3] : C[2];
      p.dot(x, -y, col, k * (e > 0.85 && u > 0.6 ? 0.6 : 1));
    }
  }
}

export function draw(p, t, o) {
  const C = fit(o.palette, 8), S = fit(o.smoke, 3), ph = t / meta.duration;
  // the light: a warm pool on the deck and a flicker at the heart
  const fl = 0.8 + 0.2 * Math.sin(ph * TAU * 5) * Math.sin(ph * TAU * 3 + 1);
  p.glow(0, -12, 30, C[4], 0.45 * fl);
  p.glow(0, -4, 12, C[6], 0.5 * fl);
  // smoke curling off the top, behind the flames
  cycle(t, meta.duration, 5, o.seed + 1, 1.1, (age, life, r) => {
    const u = age / life, x = r.range(-6, 6) + Math.sin(u * 5 + r.next() * 6) * 3, y = -30 - 34 * u;
    p.disc(x, y, 3 + 5 * u, S[2], 0.35 * Math.sin(Math.PI * u));
  });
  // the tongues: a tall one in the middle, two shorter, out of step
  const n1 = loopNoise(ph, 1, o.seed), n2 = loopNoise(ph, 1, o.seed + 5), n3 = loopNoise(ph, 1, o.seed + 9);
  tongue(p, -7, 18 + 5 * n2, 5, ph * 2, 1.7, C, 0.95);
  tongue(p, 7, 17 + 5 * n3, 5, ph * 2 + 0.4, 4.1, C, 0.95);
  tongue(p, 0, 30 + 7 * n1, 7, ph, 0.3, C, 1);
  // licks torn off the tips, rising and going out
  cycle(t, meta.duration, 7, o.seed + 2, (g) => g.range(0.25, 0.45), (age, life, r) => {
    const u = age / life, x = r.range(-7, 7) + Math.sin(u * 4 + r.next() * 6) * 2, y = -r.range(18, 28) - 26 * u;
    const rad = 2.2 * (1 - u);
    p.circle(x, y, rad, u < 0.3 ? C[5] : u < 0.6 ? C[4] : C[3]);
  });
  // sparks and embers going up and wandering
  cycle(t, meta.duration, 9, o.seed + 3, (g) => g.range(0.5, 0.95), (age, life, r, i) => {
    const u = age / life, x = r.range(-10, 10) + Math.sin(age * 9 + i) * 3 * u, y = -r.range(6, 16) - 46 * u - 20 * u * u;
    if (u > 0.6 && Math.floor(age * 24 + i) % 3 === 0) return;
    p.px(x, y, u < 0.3 ? C[7] : u < 0.6 ? C[5] : C[3]);
    p.light(x, y, C[4], 0.3 * (1 - u));
  });
  // the root on the deck: a hot seam
  for (let x = -12; x <= 12; x++) {
    const h = 1 - Math.abs(x) / 13;
    p.dot(x, 0, h > 0.6 ? C[6] : h > 0.3 ? C[4] : C[2], 0.5 + 0.5 * h);
  }
}
