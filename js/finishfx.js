/* ============================================================
   MOON WARS — finishfx.js  (update388)

   HOW EACH RECORD ENDS HER, DRAWN.

   jj 26.12: „ta okrągła czarna dziura na końcu — tragedia, przy każdym jest" and, one by one:
     MELTDOWN      the core burns through, she breaks in half, and only then blows up
     VAPORIZED     (new) she glows through to white, the whole screen with her, and is gone — a cloud is left, no blast
     CLIPPED WINGS engines and systems out, she sways, sinks slowly to the Moon and breaks on it
     HINDENBURG    the fire goes from the reactor to the next module and the next; when it is everywhere she blows up
     ASHES         the hull turns to ash from her guns outwards and comes down as dust
   and „fatality dobre też musi być fajne, inaczej wszyscy tylko złe będą wybierać":
     STAND DOWN    her lights go out deck by deck, she comes down in our searchlight and settles in the dust
     WHITE FLAG    a real flag on a mast, in two searchlights, white flares over her
     OPEN HAND     fireworks (finish.js) and the salute
     SANCTUARY     a dome of gold light over her: a line of light mends the hull, she rises

   Finish keeps the rules, the clock, the banner and the bursts. This file paints: `hull` in place of her hull (from
   a picture of her taken this very frame), `over` on top of the fight, `after` when she is gone, `screen` over it all.
   Nothing here moves a rule; without a canvas to paint on (the test bench) it says false and her hull is drawn as is.
   Everything is worked out from the scene's own time and a fixed hash — no dice, no state beyond the masks.
   ============================================================ */

'use strict';

const FinishFX = (() => {

  const GROUND = 556;                                   // where a hull's keel meets the plain, screen px
  const KEEL = 34;                                      // the armour under her lowest deck
  const M = { l: 170, r: 170, t: 120, b: 80 };          // round her rooms, for all of the hull and its guns
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const TAU = Math.PI * 2;

  /* ── her picture, this frame ── */
  let _c = {};
  function _canvas(name, w, h) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    let c = _c[name];
    if (!c) { c = _c[name] = document.createElement('canvas'); }
    const g = c.getContext?.('2d');
    if (!g || !g.setTransform || typeof g.drawImage !== 'function') return null;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    return { c, g };
  }
  function box(sh) {
    const b = sh.roomBounds?.() ?? { x: 900, y: 200, w: 300, h: 200 };
    return { b, x: b.x - M.l, y: b.y - M.t, w: b.w + M.l + M.r, h: b.h + M.t + M.b, cx: b.x + b.w / 2, cy: b.y + b.h / 2 };
  }
  function _res() { try { return Math.min(2, Renderer.screenInfo?.().pixelRatio ?? 1); } catch (e) { return 1; } }
  function _layer(name, B, K) {
    const L = _canvas(name, Math.ceil(B.w * K), Math.ceil(B.h * K));
    if (!L) return null;
    L.g.setTransform(1, 0, 0, 1, 0, 0); L.g.globalAlpha = 1; L.g.globalCompositeOperation = 'source-over';
    L.g.clearRect(0, 0, L.c.width, L.c.height);
    L.g.setTransform(K, 0, 0, K, -B.x * K, -B.y * K);
    return L;
  }
  function snap(sh, B, K) {
    const L = _layer('snap', B, K);
    if (!L) return null;
    try { sh.draw(L.g); } catch (e) { return null; }
    return L;
  }
  /** A copy of the picture `L`, coloured by `paint(g)` only where she is. */
  function tinted(name, L, B, K, paint) {
    const T = _layer(name, B, K);
    T.g.drawImage(L.c, B.x, B.y, B.w, B.h);
    T.g.globalCompositeOperation = 'source-atop';
    paint(T.g);
    T.g.globalCompositeOperation = 'source-over'; T.g.globalAlpha = 1;
    return T;
  }
  const put = (ctx, L, B) => ctx.drawImage(L.c, B.x, B.y, B.w, B.h);
  const rooms = (sh, type) => (sh.rooms ?? []).filter(r => r.type === type);
  const centre = (list, B) => list.length ? { x: list.reduce((a, r) => a + r.cx, 0) / list.length, y: list.reduce((a, r) => a + r.cy, 0) / list.length } : { x: B.cx, y: B.cy };
  function glow(ctx, x, y, r, col, a) {
    if (a <= 0 || r <= 0) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.45, `rgba(${col},${a * 0.45})`); g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  function puff(ctx, x, y, r, col, a) {
    if (a <= 0 || r <= 0) return;
    const g = ctx.createRadialGradient(x, y - r * 0.2, r * 0.1, x, y, r);
    g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.6, `rgba(${col},${a * 0.6})`); g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }

  /* ── MELTDOWN: through the core, in half ─────────────────────── */
  const BREAK = 3.4;                                    // s: she parts
  function crack(B, x0) {
    const pts = []; let x = x0;
    for (let y = B.y, i = 0; y <= B.y + B.h + 1; y += 13, i++) { pts.push([x, y]); x = x0 + (hash(i * 3.3 + 7) - 0.5) * 34; }
    return pts;
  }
  /** The two halves at `t`: how far each has turned and gone. */
  function halves(t, L) {
    const u = clamp((t - BREAK) / Math.max(0.1, L - BREAK));
    return [-1, 1].map(d => ({ d, a: d * (0.03 * Math.min(1, u * 6) + 0.27 * u * u), dx: d * (10 * Math.min(1, u * 6) + 78 * u * u), dy: 54 * u * u }));
  }
  function meltdown(ctx, s, sh, B, K, S) {
    const t = s.t, c = centre(rooms(sh, 'reactor'), B), heat = clamp(t / BREAK);
    const T = tinted('hot', S, B, K, g => {
      const r = 40 + (B.w * 0.5) * heat * heat, q = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, r);
      const w = t < BREAK ? 1 : 1 - 0.45 * clamp((t - BREAK) / 1.2);
      q.addColorStop(0, `rgba(255,246,210,${0.88 * heat * w})`); q.addColorStop(0.22, `rgba(255,140,36,${0.62 * heat * w})`); q.addColorStop(0.55, `rgba(190,50,8,${0.34 * heat * w})`); q.addColorStop(1, 'rgba(120,20,0,0)');
      g.fillStyle = q; g.fillRect(B.x, B.y, B.w, B.h);
    });
    const P = crack(B, c.x);
    const line = (from, to, col, w) => {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.beginPath();
      let on = false; P.forEach(([x, y]) => { if (y < from || y > to) return; if (on) ctx.lineTo(x, y); else { ctx.moveTo(x, y); on = true; } }); ctx.stroke();
    };
    if (t < BREAK) {
      const j = heat > 0.6 ? (heat - 0.6) * 5 : 0;      // she shakes as it goes
      ctx.save(); ctx.translate(Math.sin(t * 61) * j, Math.cos(t * 53) * j);
      put(ctx, T, B);
      const p = clamp((t - 1.3) / (BREAK - 1.3)), up = c.y - p * (c.y - B.b.y + 44), dn = c.y + p * (B.b.y + B.b.h + KEEL - c.y);
      if (p > 0) { ctx.globalCompositeOperation = 'lighter'; line(up, dn, `rgba(255,120,20,${0.45 * p})`, 11); line(up, dn, `rgba(255,190,80,${0.8 * p})`, 5); line(up, dn, 'rgba(255,255,235,0.95)', 2); }
      ctx.restore();
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const fl = 0.85 + 0.15 * Math.sin(t * 37);
      glow(ctx, c.x, c.y, (30 + 100 * heat) * fl, '255,170,70', 0.75); glow(ctx, c.x, c.y, (14 + 36 * heat) * fl, '255,255,240', 1);
      ctx.restore();
      return true;
    }
    const L = Finish.length(s), u = clamp((t - BREAK) / (L - BREAK)), f = clamp(1 - (t - BREAK) / 0.7);
    halves(t, L).forEach(q => {
      const ox = q.d < 0 ? B.b.x + B.b.w * 0.2 : B.b.x + B.b.w * 0.8;
      ctx.save(); ctx.translate(ox + q.dx, B.cy + q.dy); ctx.rotate(q.a); ctx.translate(-ox, -B.cy);
      ctx.save(); ctx.beginPath();
      P.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      const far = q.d < 0 ? B.x : B.x + B.w;
      ctx.lineTo(far, B.y + B.h); ctx.lineTo(far, B.y); ctx.closePath(); ctx.clip();
      put(ctx, T, B); ctx.restore();
      ctx.globalCompositeOperation = 'lighter';         // the torn edge, white-hot and cooling
      line(B.b.y - 40, B.b.y + B.b.h + KEEL, `rgba(255,110,20,${0.8 - 0.5 * u})`, 9); line(B.b.y - 40, B.b.y + B.b.h + KEEL, `rgba(255,230,160,${0.95 - 0.5 * u})`, 3);
      ctx.restore();
    });
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, c.x, c.y + 20 * u, 70 + 260 * f, '255,200,110', 0.35 + 0.65 * f); glow(ctx, c.x, c.y + 20 * u, 30 + 130 * f, '255,255,240', 0.3 + 0.7 * f);
    for (let i = 0; i < 70; i++) {                      // what pours out of the break
      const born = BREAK + hash(i) * 1.6, a = t - born; if (a < 0 || a > 1.3) continue;
      const v = 60 + 190 * hash(i + 90), an = -Math.PI / 2 + (hash(i + 40) - 0.5) * 3.4;
      const x = c.x + Math.cos(an) * v * a, y = c.y + (hash(i + 7) - 0.5) * B.b.h * 0.8 + Math.sin(an) * v * a * 0.6 + 120 * a * a, z = 1.5 + 2 * hash(i + 3);
      ctx.fillStyle = `rgba(255,${160 + 80 * hash(i + 5) | 0},${70 + 90 * hash(i + 6) | 0},${1 - a / 1.3})`; ctx.fillRect(x, y, z, z);
    }
    ctx.restore();
    return true;
  }

  /* ── cells: her hull eaten away a bit at a time (VAPORIZED, ASHES) ── */
  const CELL = 9;
  function cells(s, B, when) {
    if (s.cells) return s.cells;
    const out = [];
    for (let y = B.y + CELL / 2, i = 0; y < B.y + B.h; y += CELL) for (let x = B.x + CELL / 2; x < B.x + B.w; x += CELL, i++) out.push({ x, y, i, t: when(x, y, i), gone: false });
    s.cells = out;
    return out;
  }
  /** Rub the cells whose time has come out of the mask `name`; the mask is kept from frame to frame. */
  function rub(s, name, B, K, list, key, t) {
    const M0 = _c[name], fresh = !M0 || s['m_' + name] !== K;
    const L = fresh ? _layer(name, B, K) : { c: M0, g: M0.getContext('2d') };
    if (fresh) { s['m_' + name] = K; L.g.fillStyle = '#fff'; L.g.fillRect(B.x, B.y, B.w, B.h); }
    L.g.setTransform(K, 0, 0, K, -B.x * K, -B.y * K);
    L.g.globalCompositeOperation = 'destination-out'; L.g.fillStyle = '#000';
    list.forEach(c => {
      if (c['x' + name] || t < c[key]) return;
      c['x' + name] = true;
      L.g.beginPath(); L.g.arc(c.x + (hash(c.i) - 0.5) * 5, c.y + (hash(c.i + 0.5) - 0.5) * 5, CELL * (0.72 + 0.35 * hash(c.i + 2)), 0, TAU); L.g.fill();
    });
    L.g.globalCompositeOperation = 'source-over';
    return L;
  }
  function masked(L, mask, B) { L.g.globalCompositeOperation = 'destination-in'; L.g.drawImage(mask.c, B.x, B.y, B.w, B.h); L.g.globalCompositeOperation = 'source-over'; return L; }

  /* ── VAPORIZED: white-hot, and gone ──────────────────────────── */
  const WHITE = 3.3, BOIL = 3.9;
  function corona(ctx, s, B, k) {
    const R = Math.max(80, s.r * 0.9);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    glow(ctx, B.cx, B.cy, R * (1.3 + 1.1 * k), '255,190,100', 0.75 * k); glow(ctx, B.cx, B.cy, R * (0.7 + 0.7 * k), '255,250,225', 0.7 * k);
    ctx.lineCap = 'round';
    for (let i = 0; i < 22; i++) {
      const a = i / 22 * TAU + s.t * 0.16, l = R * (1.1 + 0.75 * k * (0.55 + 0.45 * Math.sin(s.t * 5 + i * 1.7)));
      ctx.strokeStyle = `rgba(255,236,190,${0.34 * k * (0.5 + 0.5 * hash(i))})`; ctx.lineWidth = 1 + 2.5 * hash(i + 3);
      ctx.beginPath(); ctx.moveTo(B.cx + Math.cos(a) * R * 0.5, B.cy + Math.sin(a) * R * 0.4); ctx.lineTo(B.cx + Math.cos(a) * l, B.cy + Math.sin(a) * l * 0.8); ctx.stroke();
    }
    ctx.restore();
  }
  function vaporized(ctx, s, sh, B, K, S) {
    const t = s.t, h = clamp(t / WHITE), white = ease((h - 0.45) / 0.55), L = Finish.length(s);
    corona(ctx, s, B, ease(t / 2.6) * (1 - ease((t - BOIL) / 1.8)));
    const T = tinted('hot', S, B, K, g => {
      g.fillStyle = `rgba(${255},${(60 + 150 * h) | 0},${(20 + 110 * h * h) | 0},${0.9 * ease(h * 1.4)})`; g.fillRect(B.x, B.y, B.w, B.h);
      if (white > 0) { g.fillStyle = `rgba(255,253,245,${white})`; g.fillRect(B.x, B.y, B.w, B.h); }
    });
    const list = cells(s, B, (x, y, i) => {              // from the outside in and from the top down
      const e = Math.hypot((x - B.cx) / (B.b.w * 0.62), (y - B.cy) / (B.b.h * 0.75));
      return BOIL + (L - BOIL - 0.35) * clamp(0.75 * (1 - Math.min(1, e)) + 0.35 * hash(i + 11));
    });
    if (t > BOIL - 0.05) masked(T, rub(s, 'vap', B, K, list, 't', t), B);
    const sway = t > BOIL ? Math.sin(t * 9) * 1.2 : 0;
    ctx.save(); ctx.translate(sway, 0); put(ctx, T, B);
    if (h > 0.4) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35 * clamp((h - 0.4) / 0.6); [[-3, 0], [3, 0], [0, -3], [0, 3]].forEach(([x, y]) => ctx.drawImage(T.c, B.x + x, B.y + y, B.w, B.h)); }
    ctx.restore();
    cloud(ctx, s, B, t);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    list.forEach(c => {                                 // each bit goes up as a wisp
      const a = t - c.t; if (a < 0 || a > 1.1 || c.i % 3 || !inside(sh, c.x, c.y, B)) return;
      ctx.fillStyle = `rgba(255,248,228,${0.8 * (1 - a / 1.1)})`; const z = 2.4 * (1 - a / 1.4);
      ctx.fillRect(c.x + Math.sin(a * 5 + c.i) * 7 * a, c.y - 60 * a - 30 * a * a, z, z);
    });
    ctx.restore();
    return true;
  }
  const inside = (sh, x, y, B) => x > B.b.x - 40 && x < B.b.x + B.b.w + 40 && y > B.b.y - 24 && y < B.b.y + B.b.h + 26;
  /** What is left of her: a cloud that keeps her shape for a moment, and drifts. */
  function cloud(ctx, s, B, t) {
    const a = clamp((t - BOIL) / 1.8); if (a <= 0) return;
    const age = t - BOIL, out = clamp(1 - (age - 3.6) / 2.4);
    for (let i = 0; i < 46; i++) {
      const u = hash(i + 0.1), v = hash(i + 5.3), r = (26 + 40 * hash(i + 9)) * (0.6 + 0.22 * age);
      const x = B.b.x + B.b.w * (0.02 + 0.96 * u) + (u - 0.5) * 26 * age + 9 * Math.sin(age * 0.8 + i), y = B.b.y + B.b.h * (0.05 + 0.9 * v) - 9 * age - 7 * hash(i + 2) * age;
      const warm = clamp(1 - age / 2.6);
      puff(ctx, x, y, r * 1.15, `${214 + 41 * warm | 0},${218 + 22 * warm | 0},${226 - 34 * warm | 0}`, 0.27 * a * out);
    }
  }

  /* ── CLIPPED WINGS: down to the Moon ─────────────────────────── */
  const HIT = 5.35;                                     // s: she touches the plain
  function wings(t, b) {
    const deep = Math.max(20, GROUND - (b.y + b.h + KEEL));
    if (t < HIT) {
      const k = clamp(t / HIT), sway = Math.sin(Math.max(0, t - 0.4) * 1.75) * 0.075 * ease(t / 2) * (1 - 0.5 * k);
      return { angle: sway + 0.13 * k * k, dy: deep * (0.12 * k + 0.88 * k * k * k), dx: Math.sin(t * 1.3) * 7 * k, k };
    }
    const a = t - HIT, sk = 1 - Math.exp(-a * 2.6);     // she skids, and settles on her belly
    return { angle: 0.13 - 0.085 * sk + 0.02 * Math.exp(-a * 5) * Math.sin(a * 26), dy: deep - 7 * Math.exp(-a * 6) * Math.abs(Math.sin(a * 11)), dx: 7 * Math.sin(HIT * 1.3) + 26 * sk, k: 1 };
  }
  function shadow(ctx, B, k, dx = 0) {
    ctx.save(); ctx.translate(B.cx + dx + 24 * (1 - k), GROUND + 4); ctx.scale(1, 0.11);
    puff(ctx, 0, 0, B.b.w * (0.78 - 0.14 * k), '0,0,0', 0.35 + 0.45 * k); ctx.restore();
  }
  /** Her drive goes out: the flames behind her hull rubbed from the picture. */
  function driveOut(L, B, k) {
    if (k <= 0) return;
    const g = L.g, x = B.b.x - 76, q = g.createLinearGradient(x - 14, 0, x, 0);
    q.addColorStop(0, `rgba(0,0,0,${clamp(k)})`); q.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = q; g.fillRect(B.x, B.y, x - B.x, B.h); g.globalCompositeOperation = 'source-over';
  }
  /** Rooms of a falling hull that burn, and from when. */
  const burning = (sh) => (sh.rooms ?? []).map((r, i) => ({ r, at: r.type === 'engines' ? 0.3 : r.type === 'piloting' ? 0.9 : 1.7 + 0.55 * i })).filter((q, i) => q.r.type === 'engines' || q.r.type === 'piloting' || i % 2 === 0);
  function clipped(ctx, s, sh, B, K, S) {
    const t = s.t;
    const T = tinted('hot', S, B, K, g => {              // the systems go, flickering, and stay out
      const out = clamp((t - 0.7) / 1.6), fl = t < 2.6 && hash(Math.floor(t * 14)) < 0.45 ? 0.35 : 1;
      g.fillStyle = `rgba(3,5,12,${0.5 * out * fl})`; g.fillRect(B.x, B.y, B.w, B.h);
      if (t > HIT) { g.fillStyle = `rgba(90,84,80,${0.25 * clamp((t - HIT) * 2)})`; g.fillRect(B.x, B.y, B.w, B.h); }
    });
    driveOut(T, B, (t - 0.5) / 0.8);
    put(ctx, T, B);
    const e = centre(rooms(sh, 'engines'), B);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    burning(sh).forEach(({ r, at }, i) => {
      const on = ease((t - at) / 0.9); if (on <= 0) return;
      glow(ctx, r.cx, r.cy + 8, r.w * 0.7, '255,120,30', 0.36 * on);
      for (let j = 0; j < 6; j++) flame(ctx, r.x + r.w * (j + 0.5) / 6, r.y + r.h - 4, (26 + 30 * hash(i * 9 + j)) * on, 16, t * (7 + 3 * hash(j)) + j * 2 + i, on);
    });
    for (let j = 0; j < 7; j++) flame(ctx, e.x - 78 + j * 12, B.b.y + B.b.h * (j % 2 ? 0.95 : 0.45), (24 + 34 * hash(j)) * ease((t - 0.5) / 1), 17, t * 9 + j * 1.7, 0.9 * ease((t - 0.5) / 1));
    (sh.rooms ?? []).forEach((r, i) => {                 // shorts, here and there
      const q = Math.floor(t * 7) + i * 13; if (hash(q) > 0.2 || t < 0.5 || t > HIT + 0.2) return;
      const x = r.x + r.w * hash(q + 1), y = r.y + r.h * (0.2 + 0.6 * hash(q + 2)); glow(ctx, x, y, 26, '140,210,255', 0.8);
      ctx.strokeStyle = 'rgba(220,245,255,0.9)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y);
      for (let j = 1; j < 4; j++) ctx.lineTo(x + (hash(q + j) - 0.5) * 26, y + (hash(q + j + 9) - 0.5) * 22); ctx.stroke();
    });
    glow(ctx, e.x - 40, e.y, 60 + 10 * Math.sin(t * 21), '255,120,30', 0.5 * clamp(t * 2));
    ctx.restore();
    return true;
  }
  function clippedOver(ctx, s, sh, B) {
    const t = s.t, w = wings(t, B.b), e = centre(rooms(sh, 'engines'), B);
    for (let i = 0; i < 26; i++) {                      // the smoke she leaves behind her, going up
      const born = 0.3 + i * 0.24, a = t - born; if (a < 0 || a > 3.2) continue;
      const p = wings(born, B.b);
      puff(ctx, e.x + p.dx - 26 - a * 34 + 8 * Math.sin(i), e.y + p.dy - a * 26, 12 + a * 17, '40,38,44', 0.62 * (1 - a / 3.2));
    }
    if (t > HIT) dust(ctx, B.cx + w.dx, B.b.w * 0.62, t - HIT, 1);
  }
  /** What is left on the plain once she has gone up: her two burnt ends, smoking, going out of sight with the film. */
  function wreck(ctx, s, B) {
    const L = _c.hot, a = s.t - (s.killT ?? s.t), w = wings(s.killT ?? s.t, B.b), out = clamp((Finish.after(s) - 0.15 - a) / 0.8);
    if (!L || a < 0.12 || out <= 0) return;
    [-1, 1].forEach(d => {
      ctx.save(); ctx.globalAlpha = out;
      ctx.beginPath(); ctx.rect(d < 0 ? B.x : B.cx + 26, B.y, B.w / 2 + 20, GROUND + 14 - B.y); ctx.clip();      // sunk in the dust
      ctx.translate(B.cx + w.dx + d * 30, B.cy + w.dy + 46); ctx.rotate(d * 0.12); ctx.translate(-B.cx, -B.cy);
      ctx.beginPath(); const x0 = B.cx + d * 34; ctx.moveTo(x0, B.y); for (let y = B.y, i = 0; y <= B.y + B.h; y += 14, i++) ctx.lineTo(x0 + (hash(i + d) - 0.5) * 40, y);
      ctx.lineTo(d < 0 ? B.x : B.x + B.w, B.y + B.h); ctx.lineTo(d < 0 ? B.x : B.x + B.w, B.y); ctx.closePath(); ctx.clip();
      try { ctx.filter = 'brightness(0.32) saturate(0.4)'; } catch (e) { /* then in its own colours */ }
      ctx.drawImage(L, B.x, B.y, B.w, B.h); ctx.restore();
    });
    for (let j = 0; j < 22; j++) puff(ctx, B.cx + w.dx + (j / 21 - 0.5) * (B.b.w + 190), GROUND + 12 + 6 * hash(j), 24 + 14 * hash(j + 2), '92,88,88', 0.85 * out);      // the dust it lies in
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let j = 0; j < 12; j++) flame(ctx, B.cx + w.dx + (hash(j) - 0.5) * B.b.w * 0.9, GROUND - 4 - 26 * hash(j + 3), 34 + 44 * hash(j + 5), 20, s.t * 8 + j, 0.9 * out);
    ctx.restore();
  }
  /** Moon dust thrown up along a keel: low, wide, falling slowly. */
  function dust(ctx, cx, half, a, k) {
    for (let i = 0; i < 44; i++) {
      const u = hash(i + 0.7) * 2 - 1, v = 0.5 + 0.8 * hash(i + 3), q = 1 - Math.exp(-a * 2.2 * v);
      const x = cx + u * half * (0.8 + 0.75 * q), y = GROUND + 2 - (22 + 62 * hash(i + 6)) * k * Math.sin(Math.min(Math.PI, a * 1.35 * v)) * (1.1 - Math.abs(u) * 0.4);
      puff(ctx, x, y, (12 + 26 * hash(i + 8)) * (0.5 + 0.9 * q), '176,172,168', 0.34 * k * clamp(a * 6) * clamp(1.15 - a / 2.6));
    }
  }

  /* ── HINDENBURG: module after module ─────────────────────────── */
  const fireOrder = (sh) => Finish.fireOrder(sh);
  const FIRST = 0.5, LAST = 4.6;                        // s: the reactor's, and the farthest module's
  const catches = (i, n) => FIRST + (LAST - FIRST) * Math.pow(i / Math.max(1, n - 1), 0.85);
  function flame(ctx, x, y, h, w, ph, a) {
    [['255,70,10', 1, 0.42], ['255,150,30', 0.72, 0.6], ['255,236,150', 0.4, 0.85]].forEach(([c, k, al]) => {
      const hh = h * k * (0.86 + 0.14 * Math.sin(ph * 1.7)), ww = w * k, tip = Math.sin(ph) * w * 0.45;
      const g = ctx.createLinearGradient(0, y, 0, y - hh); g.addColorStop(0, `rgba(${c},${al * a})`); g.addColorStop(0.6, `rgba(${c},${al * a * 0.7})`); g.addColorStop(1, `rgba(${c},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - ww / 2, y);
      ctx.bezierCurveTo(x - ww * 0.75, y - hh * 0.4, x + tip - ww * 0.15, y - hh * 0.6, x + tip, y - hh);
      ctx.bezierCurveTo(x + tip + ww * 0.1, y - hh * 0.6, x + ww * 0.75, y - hh * 0.4, x + ww / 2, y); ctx.fill();
    });
  }
  function hindenburg(ctx, s, sh, B, K, S) {
    const t = s.t, R = fireOrder(sh), n = R.length;
    const T = tinted('hot', S, B, K, g => R.forEach((r, i) => {
      const a = t - catches(i, n); if (a <= 0) return;
      const q = g.createRadialGradient(r.cx, r.cy, 0, r.cx, r.cy, r.w * 0.95), c = clamp(a / 2.4);
      q.addColorStop(0, `rgba(${40 - 20 * c | 0},14,6,${0.72 * c})`); q.addColorStop(1, 'rgba(20,8,4,0)'); g.fillStyle = q; g.fillRect(r.x - 60, r.y - 60, r.w + 120, r.h + 120);
    }));
    put(ctx, T, B);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const all = ease((t - LAST) / 1.6);
    glow(ctx, B.cx, B.cy, B.b.w * 0.75, '255,110,30', 0.5 * all);
    for (let j = 0; j < 16; j++) flame(ctx, B.b.x - 40 + (B.b.w + 90) * j / 15, B.b.y + B.b.h + KEEL - 4, (40 + 50 * hash(j + 31)) * all, 24, t * 8 + j * 1.3, 0.8 * all);
    R.forEach((r, i) => {
      const a = t - catches(i, n); if (a <= 0) return;
      const on = ease(a / 0.9), big = 1 + 0.35 * clamp((t - LAST) / 1.2);
      glow(ctx, r.cx, r.cy + 6, r.w * (0.75 + 0.06 * Math.sin(t * 17 + i)), '255,120,30', 0.42 * on);
      for (let j = 0; j < 7; j++) {
        const x = r.x + r.w * ((j + 0.5) / 7 + 0.05 * Math.sin(t * 3 + j + i)), h = (34 + 34 * hash(i * 7 + j)) * on * big;
        flame(ctx, x, r.y + r.h - 4, h, 17, t * (7 + 3 * hash(j + i)) + j * 2.1 + i, on);
      }
    });
    ctx.restore();
    return true;
  }
  function hindenburgOver(ctx, s, sh, B) {
    const t = s.t, R = fireOrder(sh), n = R.length, top = Math.min(...R.map(r => r.y));
    for (let i = 0; i < 46; i++) {                      // black smoke over the burning decks
      const r = R[i % n], c0 = catches(i % n, n) + 0.4, per = 2.2, a = ((t - c0) + hash(i) * per); if (t < c0) continue;
      const q = (a % per) / per, x = r.x + r.w * hash(i + 4) - 40 * q, y = Math.min(r.y, top + 30) - 6 - 110 * q;
      puff(ctx, x, y, 12 + 30 * q, '26,20,20', 0.36 * Math.sin(q * Math.PI) * clamp((t - c0) * 1.4));
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    R.forEach((r, i) => {                               // flames through the roof of the top deck
      const a = t - catches(i, n) - 0.5; if (a <= 0 || r.y > top + 4) return;
      for (let j = 0; j < 5; j++) flame(ctx, r.x + r.w * (j + 0.5) / 5, r.y - 6, (30 + 44 * hash(j + i * 5)) * ease(a / 1.2), 20, t * 8 + j * 1.9 + i, 0.9 * ease(a / 1.2));
    });
    for (let i = 0; i < 80; i++) {                      // embers
      const r = R[i % n], c0 = catches(i % n, n); if (t < c0) continue;
      const per = 1.4 + hash(i), q = ((t - c0) / per + hash(i + 2)) % 1;
      ctx.fillStyle = `rgba(255,${150 + 90 * hash(i + 3) | 0},60,${(1 - q) * 0.9})`; ctx.fillRect(r.x + r.w * hash(i + 5) + Math.sin(q * 9 + i) * 10 - 30 * q, r.y + r.h - 130 * q, 2, 2);
    }
    ctx.restore();
  }

  /* ── ASHES: to dust ──────────────────────────────────────────── */
  function ashes(ctx, s, sh, B, K, S) {
    const t = s.t, W = rooms(sh, 'weapons'), src = W.length ? W : [{ cx: B.cx, cy: B.cy }], far = Math.hypot(B.b.w, B.b.h), L = Finish.length(s);
    const list = cells(s, B, (x, y, i) => 0.55 + 3.3 * clamp(Math.min(...src.map(r => Math.hypot(x - r.cx, y - r.cy))) / (far * 0.82)) + 0.45 * hash(i));
    list.forEach(c => { c.f ??= Math.min(L - 0.25, c.t + 0.75 + 1.7 * hash(c.i + 21) + 0.5 * (1 - (c.y - B.y) / B.h)); });
    const G = tinted('ash', S, B, K, g => {              // under it, what she is turning into
      g.fillStyle = 'rgba(34,32,36,0.74)'; g.fillRect(B.x, B.y, B.w, B.h);
      for (let i = 0; i < 520; i++) { g.fillStyle = hash(i) < 0.42 ? 'rgba(176,170,168,0.30)' : 'rgba(8,7,9,0.42)'; g.fillRect(B.x + B.w * hash(i + 1.5), B.y + B.h * hash(i + 2.5), 3 + 16 * hash(i + 4), 1.5); }
      list.forEach(c => {                               // the glowing line it eats along, and embers that go on under it
        const a = t - c.t + 0.1; if (a < 0 || a > 1.5) return;
        const k = a < 0.25 ? a / 0.25 : Math.pow(1 - (a - 0.25) / 1.25, 2) * (0.55 + 0.45 * Math.sin(t * 13 + c.i * 2.3)); if (k <= 0.02) return;
        const x = c.x + (hash(c.i) - 0.5) * 7, y = c.y + (hash(c.i + 0.5) - 0.5) * 7, z = 3 + 6 * hash(c.i + 8);
        g.fillStyle = `rgba(255,${50 + 120 * k * hash(c.i + 6) + 50 * k | 0},${12 + 60 * k * k * hash(c.i + 1) | 0},${0.9 * clamp(k)})`; g.beginPath(); g.arc(x, y, z * (0.6 + 0.4 * k), 0, TAU); g.fill();
      });
    });
    put(ctx, masked(G, rub(s, 'ashg', B, K, list, 'f', t), B), B);
    put(ctx, masked(tinted('hot', S, B, K, () => {}), rub(s, 'ashn', B, K, list, 't', t), B), B);
    fall(ctx, s, sh, B, t);
    return true;
  }
  function fall(ctx, s, sh, B, t) {
    const L = s.cells; if (!L) return;
    const pile = clamp((t - 3.2) / 3.4);
    if (pile > 0) for (let i = 0; i < 30; i++) {         // it gathers on the plain
      const u = i / 29 * 2 - 1; ctx.save(); ctx.translate(B.cx - 34 + u * B.b.w * 0.56, GROUND + 6); ctx.scale(1, 0.3); puff(ctx, 0, 0, 36 + 26 * hash(i), i % 2 ? '150,146,146' : '58,56,60', 0.8 * pile * (1 - Math.abs(u) * 0.5)); ctx.restore();
    }
    L.forEach(c => {
      if (!inside(sh, c.x, c.y, B)) return;
      for (let j = 0; j < 3; j++) {
        const a = t - c.f - j * 0.1; if (a <= 0) continue;
        const id = c.i * 3 + j, y = c.y + 10 * a + (24 + 26 * hash(id)) * a * a, x = c.x + (hash(id + 3) - 0.5) * 12 - (14 + 24 * hash(id + 5)) * a + Math.sin(a * 3 + id) * 5;
        if (y > GROUND + 4 * hash(id + 1)) continue;
        const v = 80 + 130 * hash(id + 7) | 0, z = 1.4 + 2.6 * hash(id + 9);
        ctx.fillStyle = a < 0.8 && hash(id + 4) < 0.35 ? `rgba(255,${170 - 110 * a | 0},50,${1 - a})` : `rgba(${v},${v - 3},${v - 2},0.85)`; ctx.fillRect(x, y, z, z);
      }
    });
    for (let i = 0; i < 12; i++) puff(ctx, B.b.x + B.b.w * hash(i + 60) - 20 * ((t * 0.4 + hash(i)) % 1), B.b.y + B.b.h * (0.4 + 0.8 * ((t * 0.25 + hash(i + 3)) % 1)), 52, '120,116,118', 0.2 * clamp((t - 1.5) / 2) * clamp((9.4 - t) / 1.6));
  }

  /* ── the good ends ───────────────────────────────────────────── */
  function beam(ctx, x0, y0, x1, y1, w, a, col = '215,235,255') {
    const an = Math.atan2(y1 - y0, x1 - x0), l = Math.hypot(x1 - x0, y1 - y0);
    ctx.save(); ctx.translate(x0, y0); ctx.rotate(an); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, 0, l, 0); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.7, `rgba(${col},${a * 0.4})`); g.addColorStop(1, `rgba(${col},0)`);
    [1, 0.62, 0.3].forEach(k => { ctx.fillStyle = g; ctx.globalAlpha = 0.45; ctx.beginPath(); ctx.moveTo(0, -2 * k); ctx.lineTo(l, -w / 2 * k); ctx.lineTo(l, w / 2 * k); ctx.lineTo(0, 2 * k); ctx.closePath(); ctx.fill(); });
    ctx.restore();
  }
  const LAND = 4.7;
  function standDown(t, b) { const k = ease((t - 1.4) / (LAND - 1.4)); return { k, dy: Math.max(20, GROUND - (b.y + b.h + KEEL)) * k + (t > LAND ? 0 : 1.5 * Math.sin(t * 3) * (1 - k)) }; }
  function darkOrder(sh) { return (sh.rooms ?? []).slice().sort((a, b) => b.cx - a.cx || a.cy - b.cy); }
  const offAt = (i, n) => 0.45 + 2.6 * i / Math.max(1, n - 1);
  function standHull(ctx, s, sh, B, K, S) {
    const t = s.t, R = darkOrder(sh), n = R.length, p = standDown(t, B.b);
    shadow(ctx, B, p.k);
    const T = tinted('hot', S, B, K, g => {
      const all = clamp((t - 3.1) / 0.8); g.fillStyle = `rgba(4,7,15,${0.42 * all})`; g.fillRect(B.x, B.y, B.w, B.h);
      R.forEach((r, i) => { const a = t - offAt(i, n); if (a <= 0) return; const fl = a < 0.35 && hash(Math.floor(a * 30) + i) < 0.5 ? 0.2 : 1; g.fillStyle = `rgba(3,6,14,${0.74 * fl})`; g.fillRect(r.x, r.y, r.w, r.h); });
    });
    driveOut(T, B, (t - 2.8) / 0.8);
    ctx.save(); ctx.translate(0, p.dy); put(ctx, T, B);
    ctx.globalCompositeOperation = 'lighter';
    [[0.06, 1], [0.5, 1], [0.94, 1], [0.02, 0], [0.98, 0]].forEach(([u, v], i) => {      // running lights, and nothing else of hers lit
      const on = 0.5 + 0.5 * Math.sin(t * 5 - i * 1.1); glow(ctx, B.b.x + B.b.w * u, v ? B.b.y + B.b.h + KEEL - 6 : B.b.y - 8, 15, '120,255,190', 0.85 * on * clamp((t - 0.8) * 2)); });
    ctx.restore();
    return true;
  }
  function standOver(ctx, s, sh, B, us) {
    const t = s.t, p = standDown(t, B.b), a = ease((t - 0.9) / 0.8);
    const src = us ? { x: us.x + us.w + 16, y: us.y - 14 } : { x: B.b.x - 260, y: B.b.y - 20 };
    beam(ctx, src.x, src.y, B.b.x + B.b.w * (0.95 + 0.3 * Math.sin(t * 0.9)), B.cy + p.dy + B.b.h * 0.45, 300, 0.62 * a);
    if (t < LAND + 0.4) for (let i = 0; i < 4; i++) {     // the braking jets under her
      const x = B.b.x + B.b.w * (0.14 + 0.24 * i), y = B.b.y + B.b.h + KEEL + p.dy - 3, j = clamp((t - 1.4) * 2) * clamp((LAND + 0.4 - t) * 3);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(x, y); ctx.scale(1, -1); flame(ctx, 0, 0, (22 + 8 * Math.sin(t * 31 + i)) * j, 13, t * 19 + i, 0.8 * j); glow(ctx, 0, 0, 22 * j, '150,200,255', 0.6); ctx.restore();
    }
    if (p.k > 0.55) dust(ctx, B.cx, B.b.w * 0.5, Math.max(0.12, t - LAND + 0.9), 0.55 * clamp((p.k - 0.55) * 4));
    const n = (sh.rooms ?? []).length, off = darkOrder(sh).filter((r, i) => t > offAt(i, n)).length, all = off === n;
    ctx.textAlign = 'center'; ctx.font = 'bold 12px Share Tech Mono, monospace';
    ctx.fillStyle = `rgba(${all ? '150,255,200' : '200,215,235'},${clamp(t * 2)})`;
    ctx.fillText(all ? 'POWERED DOWN' : `SYSTEMS OFF ${off}/${n}`, B.cx, B.b.y - 34 + p.dy);
    if (typeof ctx.fillRect === 'function') for (let i = 0; i < n; i++) { ctx.fillStyle = i < off ? 'rgba(130,255,190,0.95)' : 'rgba(120,135,160,0.35)'; ctx.fillRect(B.cx - n * 5 + i * 10, B.b.y - 27 + p.dy, 8, 3); }
  }

  /* the flag: cloth painted once, hung in strips so that it folds */
  const CLOTH = { w: 168, h: 104 };
  function _cloth(sh) {
    const race = typeof hullBuilder === 'function' ? hullBuilder(sh.layoutKey) : null, id = 'cloth_' + (race ?? 'none');
    if (_c[id]) return _c[id];
    const L = _canvas(id, CLOTH.w * 3, CLOTH.h * 3); if (!L) return null;
    const g = L.g; g.setTransform(3, 0, 0, 3, 0, 0);
    const q = g.createLinearGradient(0, 0, 0, CLOTH.h); q.addColorStop(0, '#fbfcff'); q.addColorStop(1, '#dfe5ee'); g.fillStyle = q; g.fillRect(0, 0, CLOTH.w, CLOTH.h);
    g.globalAlpha = 0.07; g.fillStyle = '#5a6a82'; for (let x = 0; x < CLOTH.w; x += 2) g.fillRect(x, 0, 0.7, CLOTH.h); for (let y = 0; y < CLOTH.h; y += 2) g.fillRect(0, y, CLOTH.w, 0.7);
    g.globalAlpha = 1; g.strokeStyle = 'rgba(200,165,90,0.95)'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, CLOTH.w - 3, CLOTH.h - 3);
    g.strokeStyle = 'rgba(120,130,150,0.4)'; g.lineWidth = 0.7; g.setLineDash?.([3, 2]); g.strokeRect(6, 6, CLOTH.w - 12, CLOTH.h - 12); g.setLineDash?.([]);
    g.globalAlpha = 0.34; try { Renderer.drawCorpGlyph?.(g, { race }, CLOTH.w / 2 - 30, CLOTH.h / 2 - 30, 60); } catch (e) { /* a plain one then */ }
    g.globalAlpha = 1;
    return (_c[id] = L.c);
  }
  function flagOver(ctx, s, sh, B, us) {
    const t = s.t, mx = B.b.x + B.b.w * 0.36, foot = B.b.y - 20, up = ease(t / 1.1), H = 132 * up, open = ease((t - 0.9) / 1.1), top = foot - H;
    const y0 = us ? us.y - 12 : B.b.y - 10, a = 0.55 * ease((t - 0.7) / 0.8);
    [[0.96, 0], [0.55, 1.6]].forEach(([u, ph]) => beam(ctx, us ? us.x + us.w * u : B.b.x - 300, y0, mx + 210 + 16 * Math.sin(t + ph), top + 26, 230, a));
    const m = ctx.createLinearGradient(mx - 3, 0, mx + 3, 0); m.addColorStop(0, '#6f7a8c'); m.addColorStop(0.45, '#f2f6ff'); m.addColorStop(1, '#5a6474');
    ctx.fillStyle = m; ctx.fillRect(mx - 3, top, 6, H + 4); ctx.fillStyle = '#39424f'; ctx.fillRect(mx - 9, foot - 5, 18, 9);
    glow(ctx, mx, top - 4, 12, '255,220,140', 0.9); ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(mx, top - 4, 4.5, 0, TAU); ctx.fill();
    const C = _cloth(sh);
    if (open > 0) {
      const W = CLOTH.w * open, hh = CLOTH.h, st = 2;
      for (let x = 0; x < W; x += st) {
        const u = x / CLOTH.w, amp = 9 * Math.pow(u, 0.8), ph = t * 5.2 - x * 0.062, y = top + 8 + Math.sin(ph) * amp + 6 * u * u, sl = Math.cos(ph);
        if (C) ctx.drawImage(C, x * 3, 0, st * 3, hh * 3, mx + 3 + x, y, st + 0.6, hh); else { ctx.fillStyle = '#eef2f8'; ctx.fillRect(mx + 3 + x, y, st + 0.6, hh); }
        ctx.fillStyle = sl > 0 ? `rgba(28,40,66,${0.42 * sl * Math.min(1, u * 5)})` : `rgba(255,255,255,${-0.3 * sl})`; ctx.fillRect(mx + 3 + x, y, st + 0.6, hh);
      }
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    [[-0.05, 0.6, -1], [0.85, 1.0, 1], [1.05, 1.7, 1], [0.1, 2.2, -1]].forEach(([u, at, d], i) => {      // signal flares, white, falling slowly
      const q = t - at; if (q < 0) return;
      const x = B.b.x + B.b.w * u + d * 34 * q, y = B.b.y - 20 - 150 * (1 - Math.pow(1 - clamp(q / 1.2), 2)) + Math.max(0, q - 1.2) * 15, k = 0.8 + 0.2 * Math.sin(t * 40 + i);
      glow(ctx, x, y, 62 * k, '225,240,255', 0.75); glow(ctx, x, y, 13, '255,255,255', 1);
      for (let j = 1; j < 14; j++) { ctx.fillStyle = `rgba(210,225,245,${0.3 * (1 - j / 14)})`; const qq = Math.max(0, q - j * 0.07); ctx.beginPath(); ctx.arc(B.b.x + B.b.w * u + d * 34 * qq, B.b.y - 20 - 150 * (1 - Math.pow(1 - clamp(qq / 1.2), 2)) + Math.max(0, qq - 1.2) * 15, 2 + j * 0.5, 0, TAU); ctx.fill(); }
    });
    ctx.restore();
  }

  function sanctuaryHull(ctx, s, sh, B, K, S) {
    const t = s.t, lift = 26 * ease((t - 2) / 3.6), w = 90, x = B.b.x - 80 + (B.b.w + 160) * clamp((t - 1.5) / 2.6);
    const T = tinted('hot', S, B, K, g => {
      g.fillStyle = `rgba(255,214,130,${0.2 * ease((t - 1) / 2)})`; g.fillRect(B.x, B.y, B.w, B.h);
      if (t > 1.5 && t < 4.2) { const q = g.createLinearGradient(x - w, 0, x + 14, 0); q.addColorStop(0, 'rgba(255,235,170,0)'); q.addColorStop(0.85, 'rgba(255,240,190,0.75)'); q.addColorStop(0.95, 'rgba(255,255,255,1)'); q.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = q; g.fillRect(x - w, B.y, w + 14, B.h); }
    });
    ctx.save(); ctx.translate(0, -lift); put(ctx, T, B); ctx.restore();
    return true;
  }
  function sanctuaryOver(ctx, s, sh, B) {
    const t = s.t, lift = 26 * ease((t - 2) / 3.6), g0 = ease(t / 1.3), cy = B.cy - lift, rx = (B.b.w * 0.5 + 116) * g0, ry = (B.b.h * 0.5 + 84) * g0;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    [1, 0.66, 0.36].forEach(k => {                      // the light it comes down in
      const q = ctx.createLinearGradient(0, 0, 0, cy + ry); q.addColorStop(0, `rgba(255,236,180,${0.17 * g0})`); q.addColorStop(1, 'rgba(255,226,150,0)'); ctx.fillStyle = q;
      ctx.beginPath(); ctx.moveTo(B.cx - 70 * k, -10); ctx.lineTo(B.cx + 70 * k, -10); ctx.lineTo(B.cx + rx * k, cy + ry * 0.6); ctx.lineTo(B.cx - rx * k, cy + ry * 0.6); ctx.closePath(); ctx.fill(); });
    ctx.save(); ctx.translate(B.cx, cy); ctx.scale(rx, ry);
    const q = ctx.createRadialGradient(-0.25, -0.35, 0.1, 0, 0, 1); q.addColorStop(0, 'rgba(255,240,190,0.05)'); q.addColorStop(0.78, 'rgba(255,214,120,0.10)'); q.addColorStop(0.95, 'rgba(255,220,140,0.42)'); q.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = q; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill(); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.ellipse(B.cx, cy, Math.max(1, rx - 2), Math.max(1, ry - 2), 0, 0, TAU); ctx.clip(); ctx.lineWidth = 1;
    const R = 23; for (let j = -8; j <= 8; j++) for (let i = -14; i <= 14; i++) {      // its cells, lit by a slow wave
      const hx = B.cx + i * R * 1.5, hy = cy + (j + (i & 1) * 0.5) * R * 1.732, e = Math.hypot((hx - B.cx) / rx, (hy - cy) / ry); if (e > 1.05) continue;
      const al = 0.26 * Math.pow(e, 2.6) + 0.42 * Math.exp(-Math.pow((e - ((t * 0.55) % 1.5)) * 7, 2)); if (al < 0.03) continue;
      ctx.strokeStyle = `rgba(255,232,170,${al * g0})`; ctx.beginPath(); for (let k = 0; k <= 6; k++) { const a = k * Math.PI / 3; ctx.lineTo(hx + Math.cos(a) * R * 0.94, hy + Math.sin(a) * R * 0.94); } ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = `rgba(255,240,200,${0.85 * g0})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(B.cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, TAU); ctx.stroke();
    [[0, 0.8, 0.2], [1, 0.62, 0.15]].forEach(([i, k, f]) => {      // two rings of light over her, turning
      const y = cy - ry - 8 - i * 15, rr = rx * k * 0.62; ctx.strokeStyle = `rgba(255,236,170,${0.8 * ease((t - 1) / 1)})`; ctx.lineWidth = 3 - i; ctx.beginPath(); ctx.ellipse(B.cx, y, Math.max(1, rr), Math.max(1, rr * f), 0, 0, TAU); ctx.stroke();
      for (let j = 0; j < 12; j++) { const a = j / 12 * TAU + t * (i ? -1 : 0.8); glow(ctx, B.cx + Math.cos(a) * rr, y + Math.sin(a) * rr * f, 7, '255,250,215', 0.8 * ease((t - 1) / 1)); }
    });
    for (let i = 0; i < 90; i++) {                      // motes, rising
      const per = 3 + 2 * hash(i), u = (t / per + hash(i + 1)) % 1, a = hash(i + 2) * TAU, r = Math.sqrt(hash(i + 3));
      ctx.fillStyle = `rgba(255,242,200,${0.85 * Math.sin(u * Math.PI) * g0})`; const z = 1.4 + 1.8 * hash(i + 4); ctx.fillRect(B.cx + Math.cos(a) * r * rx * 0.96, cy + ry * (0.9 - 1.8 * u) * Math.sqrt(1 - r * r * 0.9) + Math.sin(a) * 8, z, z);
    }
    ctx.restore();
  }

  /* ── the doors Finish and game.js use ── */
  const HULL = { meltdown, vaporized, clipped_wings: clipped, hindenburg, ashes, stand_down: standHull, sanctuary: sanctuaryHull };
  const OVER = { clipped_wings: clippedOver, hindenburg: hindenburgOver, stand_down: standOver, white_flag: flagOver, sanctuary: sanctuaryOver };
  /** Her hull as the scene has it, in place of her own drawing. False: draw her as she is. */
  function hull(ctx, s, sh) {
    const f = s && s.ship === sh && !sh.destroyed ? HULL[s.key] : null;
    if (!f || typeof ctx?.drawImage !== 'function') return false;
    const B = box(sh), K = _res(), S = snap(sh, B, K);
    if (!S) return false;
    try { return !!f(ctx, s, sh, B, K, S); } catch (e) { return false; }
  }
  /** What stands under her: the shadow that comes up to meet a falling hull. */
  function under(ctx, s, sh) { if (s?.key === 'clipped_wings' && s.ship === sh && !sh.destroyed) { const B = box(sh), w = wings(s.t, B.b); ctx.save(); shadow(ctx, B, w.k, w.dx); ctx.restore(); } }
  function over(ctx, s, us = null) { const f = OVER[s.key]; if (!f) return false; ctx.save(); f(ctx, s, s.ship, box(s.ship), us); ctx.restore(); return true; }
  /** She is gone. True when the scene has its own way of showing it (no shockwave then). */
  function after(ctx, s) {
    const B = box(s.ship);
    ctx.save();
    try {
      if (s.key === 'vaporized') { cloud(ctx, s, B, s.t); return true; }
      if (s.key === 'ashes') { fall(ctx, s, s.ship, B, s.t); return true; }
      if (s.key === 'clipped_wings') { wreck(ctx, s, B); const w = wings(s.t, B.b); dust(ctx, B.cx + w.dx, B.b.w * 0.75, Math.max(0, s.t - (s.killT ?? s.t)) + 0.1, 0.9);
        for (let i = 0; i < 16; i++) { const a = s.t - (s.killT ?? s.t); puff(ctx, B.cx + w.dx + (hash(i) - 0.5) * B.b.w * 0.8 - a * 20, GROUND - 20 - a * (30 + 40 * hash(i + 2)), 24 + 26 * a, '34,30,32', 0.5 * clamp(1.6 - a)); } return true; }
    } finally { ctx.restore(); }
    return false;
  }
  /** Over the whole screen: VAPORIZED's white. */
  function screen(ctx, s, W, H) {
    if (s?.key !== 'vaporized') return;
    const t = s.t, a = t < BOIL ? ease((t - WHITE + 0.35) / 0.45) : 1 - ease((t - BOIL) / 0.9);
    if (a > 0) { ctx.save(); ctx.globalAlpha = 0.97 * a; ctx.fillStyle = '#fffdf6'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
  }
  /** The blast of a hull that does go up, where she is by then. Returns true when it has seen to it (no ordinary one). */
  function blast(s) {
    const B = box(s.ship);
    if (s.key === 'vaporized' || s.key === 'ashes') return true;
    if (typeof PixFX === 'undefined' || !PixFX.ready('ship_boom')) return false;      // no sheet: the ordinary one
    const boom = (x, y, scale, delay = 0) => PixFX.spawn('ship_boom', x, y, { tag: 'boom', scale, delay });
    const all = (cx, cy, w, h) => {                     // along the whole of her, not one ball in the middle
      boom(cx, cy, 1.9);
      [[-0.36, 0.12, 1.3, 0.10], [0.34, -0.14, 1.4, 0.18], [-0.16, -0.24, 1.1, 0.28], [0.18, 0.26, 1.2, 0.36], [0.46, 0.2, 0.9, 0.5], [-0.48, -0.1, 0.9, 0.56]].forEach(([u, v, k, d]) => boom(cx + u * w, cy + v * h, k, d));
    };
    if (s.key === 'clipped_wings') { const w = wings(s.t, B.b); all(B.cx + w.dx, B.cy + w.dy, B.b.w, B.b.h); return true; }
    if (s.key === 'meltdown') {
      halves(s.t, Finish.length(s)).forEach((q, i) => { const x = B.cx + q.dx + q.d * B.b.w * 0.27, y = B.cy + q.dy;
        boom(x, y, 1.6, i * 0.14); boom(x + q.d * B.b.w * 0.17, y + 20, 1.1, 0.22 + i * 0.1); boom(x - q.d * B.b.w * 0.12, y - 26, 1.0, 0.34 + i * 0.1); });
      return true;
    }
    if (s.key === 'hindenburg') { all(B.cx, B.cy, B.b.w, B.b.h); return true; }
    return false;
  }
  /** What is heard, and when: [{ at, sfx }]. */
  const CUES = {
    meltdown: [{ at: 0.1, sfx: 'finHeat' }, { at: BREAK - 0.05, sfx: 'finBreak', shake: 14 }], vaporized: [{ at: 0.1, sfx: 'finHeat' }, { at: WHITE - 0.2, sfx: 'finVapor' }],
    clipped_wings: [{ at: 0.6, sfx: 'finPowerDown' }, { at: 1.8, sfx: 'finFall' }, { at: HIT, sfx: 'finCrash', shake: 20 }], hindenburg: [{ at: 0.4, sfx: 'finFire' }, { at: 3.2, sfx: 'finFire' }],
    ashes: [{ at: 0.4, sfx: 'finFire' }, { at: 2.4, sfx: 'finAsh' }], stand_down: [{ at: 0.4, sfx: 'finPowerDown' }, { at: LAND - 0.1, sfx: 'finSettle' }],
    white_flag: [{ at: 0.1, sfx: 'finFlag' }], open_hand: [{ at: 0.1, sfx: 'finFlag' }], sanctuary: [{ at: 0.1, sfx: 'finGrace' }],
  };
  const reset = () => { ['vap', 'ashg', 'ashn'].forEach(n => { delete _c[n]; }); };

  return { hull, under, over, after, screen, blast, wings, halves, standDown, fireOrder, catches, CUES, reset, GROUND, BREAK, HIT, LAND, WHITE, BOIL, HULL, OVER };
})();

if (typeof window !== 'undefined') window.FinishFX = FinishFX;
