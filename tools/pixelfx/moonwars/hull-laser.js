// Moon Wars: a laser bolt biting a hull plate in open space (no floor, no gravity).
import { fit, burst, fly, flyV, seg, ease, flare, clamp, WHITE, TAU } from "../../core/index.js";

export const meta = {
  name: "Hull hit (laser)",
  desc: "A laser bolt bites a hull plate in space: a white pinprick and an eight-ray flare in the bolt's colour, a hot ring, sparks thrown back along the shot that cool white to red and drift with no gravity, and a molten spot that glows out.",
  tags: ["moonwars", "impact", "laser", "space", "directional", "one-shot"],
  size: [104, 80],
  origin: [64, 40],
  duration: 0.55,
  loop: false,
  fps: 30,
  bg: "dark",
  // the bolt travels +x into the plate; k scales it (1 laser, 1.5 heavy)
  options: { palette: ["#2a0510", "#5c0a1c", "#a3142a", "#e0302c", "#ff5a4a", "#ff9a8a", "#ffd8cc", "#ffffff"], k: 1, seed: 5 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 8), k = o.k;
  const fade = 1 - seg(t, 0, 0.3);
  // light: a big soft pool and a tight hot one that fall away fast
  p.glow(0, 0, 30 * k, C[4], 0.45 * fade * fade);
  p.glow(0, 0, 10 * k, C[6], 0.9 * (1 - seg(t, 0, 0.12)));
  // the hero frames: a white pinprick inside an eight-ray flare, the flare shrinking back to the core
  if (t < 0.035) {
    p.line(-16 * k, 0, 0, 0, (s) => (s < 0.5 ? C[4] : s < 0.8 ? C[6] : WHITE), (s) => 0.4 + s * 0.6);   // the bolt's last instant
    p.circle(0, 0, 3.2 * k, WHITE);
    flare(p, 0, 0, 18 * k, 0.7, o.palette);
  } else if (t < 0.13) {
    const u = seg(t, 0.035, 0.13);
    flare(p, 0, 0, 14 * k * (1 - u), 0.5, o.palette);
    p.circle(0, 0, 2.4 * k * (1 - u * 0.6), u < 0.5 ? WHITE : C[6]);
  }
  // a hot ring that runs out over the plate and thins
  if (t < 0.28) {
    const u = seg(t, 0, 0.28), r = 3 * k + 11 * k * ease.outCubic(u);
    p.ring(0, 0, r, 1, u < 0.3 ? C[6] : C[4], 0.85 * (1 - u));
    p.glowRing(0, 0, r, 3, C[3], 0.25 * (1 - u));
  }
  // sparks thrown back off the plate, fast then dragging to a drift; streaks stretch with speed
  burst(Math.round(20 * k), o.seed, (r, i) => {
    const side = i % 5 === 4, a = side ? (r.sign() * Math.PI / 2 + r.range(-0.3, 0.3)) : Math.PI + r.range(-1.0, 1.0);
    const v = r.range(120, 300) * k * (side ? 0.7 : 1), life = r.range(0.18, 0.45), d0 = r.range(0, 0.035);
    const age = t - d0;
    if (age < 0 || age >= life) return;
    const u = age / life, [x, y] = fly(0, 0, Math.cos(a) * v, Math.sin(a) * v, age, 0, 4.5);
    const [vx, vy] = flyV(Math.cos(a) * v, Math.sin(a) * v, age, 0, 4.5);
    const col = u < 0.2 ? WHITE : u < 0.45 ? C[6] : u < 0.7 ? C[5] : C[4];
    p.line(x, y, x - vx * 0.04, y - vy * 0.04, (s) => (s < 0.4 ? col : C[3]), (s) => 1 - s * 0.6);
    p.light(x, y, C[4], 0.5 * (1 - u));
  });
  // a few slow hot chips that wander off and blink out
  burst(Math.round(5 * k), o.seed + 31, (r) => {
    const a = Math.PI + r.range(-2, 2), v = r.range(18, 55) * k, life = r.range(0.3, 0.52);
    if (t >= life) return;
    const u = t / life, [x, y] = fly(0, 0, Math.cos(a) * v, Math.sin(a) * v, t, 0, 1.2);
    if (u > 0.6 && Math.floor(t * 30 + r.next() * 4) % 3 === 0) return;
    p.px(x, y, u < 0.3 ? C[7] : u < 0.6 ? C[6] : C[4]);
    p.light(x, y, C[4], 0.3 * (1 - u));
  });
  // the molten spot left in the plate: white, red, a dull ember, gone
  const m = seg(t, 0.04, 0.55);
  if (m > 0 && m < 1) {
    const col = m < 0.25 ? C[7] : m < 0.5 ? C[6] : m < 0.75 ? C[4] : C[3];
    p.circle(0, 0, clamp(1.6 * k * (1 - m * 0.5), 0.6, 9), col);
    p.glow(0, 0, 7 * k, C[4], 0.35 * (1 - m));
  }
}
