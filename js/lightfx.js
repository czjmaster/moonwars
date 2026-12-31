/* ============================================================
   MOON WARS — lightfx.js  (update372)
   Light in a fight.

   jj, 22.12: "ui grafika głównie nas interesuje". A bolt, a blast, a
   burning room and a drive all glowed — on themselves. Nothing round
   them was lit. Here everything that burns throws its light:

     · on the hulls   — `hulls(ctx, L)`, over both ships, under the shots;
     · on the plain   — `ground(ctx, L)`, under the ships, a flat pool.

   THE LIGHT IS A COLOR-DODGE, not a haze: it brightens what is painted
   there (a plate, a rim, a crater) and leaves black space black, so it
   reads as light falling on metal and not as fog in front of it. A
   small additive halo sits on the source itself.

   `lights(o)` is a PURE list made from what is in the air this frame —
   the shots, WeaponArt's blasts, PixFX's booms, the fires, the drives.
   Nothing is stored between frames, no rule reads it.

   `ring()` — the shock wave of a hull that goes up.
   `shake()` — the world's jolt (Camera.shake was asked for by some
   twenty places and drawn by none), small and capped; OPTIONS turns it off.
   ============================================================ */

'use strict';

const LightFX = (() => {
  const LIGHT = { on: true };
  /** At most this many lights a frame: the strongest win. */
  const MAX = 14;
  /** Where the pools lie on the plain (the hulls' own shadows are there), and how flat they are. */
  const POOL = { drop: 118, wide: 1.55, flat: 0.24, k: 1.35 };
  /** The jolt: how much of what was asked for, and never more than `max` px. */
  const JOLT = { k: 0.5, max: 6 };

  /* colour, reach, strength of each kind; `life` — how long a blast shines, seconds */
  const SHOT = {
    laser:   { col: '#ff4a5c', r: 92,  a: 0.55 }, heavy:   { col: '#ff4a2c', r: 124, a: 0.70 },
    ion:     { col: '#7aa0ff', r: 110, a: 0.60 }, missile: { col: '#ff9a40', r: 104, a: 0.55 },
    torpedo: { col: '#4dd8c0', r: 120, a: 0.60 }, cannon:  { col: '#ff8a30', r: 104, a: 0.60 },
    flak:    { col: '#ffd780', r: 66,  a: 0.40 },
  };
  const HIT = {
    muzzle:  { col: null,      r: 130, a: 0.80, life: 0.14 }, miss:   { col: '#8fb8ff', r: 0, a: 0, life: 0 },
    laser:   { col: '#ff6a60', r: 150, a: 0.80, life: 0.30 }, heavy:  { col: '#ff6a40', r: 200, a: 0.90, life: 0.38 },
    ion:     { col: '#7aa0ff', r: 190, a: 0.85, life: 0.50 }, flak:   { col: '#ffd780', r: 120, a: 0.60, life: 0.25 },
    missile: { col: '#ffa04a', r: 250, a: 0.95, life: 0.70 }, cannon: { col: '#ff9040', r: 270, a: 0.95, life: 0.70 },
    torpedo: { col: '#ffc070', r: 320, a: 1.00, life: 0.90 }, shield: { col: '#59b8ff', r: 200, a: 0.75, life: 0.40 },
    armour:  { col: '#ffe6b0', r: 100, a: 0.60, life: 0.18 },
  };
  const BOOM = { col: '#ffb060', r: 620, a: 1.0, ring: 0.6, ringR: 430 };
  const FIRE = { col: '#ff8a30', r: 104, a: 0.42 };
  const DRIVE = { col: '#7ab4ff', r: 150, a: 0.42 };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /** A flash dies fast at first and slowly after: the eye's own curve. */
  const fade = (t) => { const k = 1 - clamp(t, 0, 1); return k * k; };

  /**
   * Every light of this frame: [{ x, y, r, a, col, kind, pool? }], the strongest first.
   * o: { shots: [Projectile], blasts: [WeaponArt fx], booms: [PixFX fx], ships: [Ship], now, pixNow, t }
   */
  function lights(o = {}) {
    const L = [], t = o.t ?? 0;
    for (const p of o.shots ?? []) {
      if (!p || p.done || p.launchDelay > 0 || p.type === 'asteroid') continue;
      const kind = p.type === 'beam' ? null : (typeof WeaponArt !== 'undefined' ? WeaponArt.shotKind(p.type, p.defKey) : p.type);
      const S = SHOT[kind];
      if (!S) continue;
      const grow = clamp((p.age ?? 1) / 0.12, 0.3, 1), gone = p.flyOn ? clamp(1 - (p.flyT ?? 0) * 0.8, 0, 1) : 1;
      L.push({ x: p.x, y: p.y, r: S.r, a: S.a * grow * gone, col: S.col, kind: 'shot' });
    }
    for (const fx of o.blasts ?? []) {
      const H = HIT[fx.kind];
      if (!H || !H.life) continue;
      const a = H.a * fade(((o.now ?? 0) - fx.born) / H.life);
      if (a > 0) L.push({ x: fx.x, y: fx.y, r: H.r, a, col: H.col ?? fx.col ?? '#ffd780', kind: fx.kind });
    }
    for (const fx of o.booms ?? []) {
      if (fx.tag !== 'boom') continue;
      const age = (o.pixNow ?? 0) - fx.born, big = fx.name === 'ship_boom', s = fx.scale ?? 1;
      if (age < 0) continue;
      const life = big ? 2.4 : 0.9, a = (big ? BOOM.a : 0.8) * fade(age / life) * (0.88 + 0.12 * Math.sin(age * 47));
      if (a > 0) L.push({ x: fx.x, y: fx.y, r: (big ? BOOM.r : 300) * s, a, col: BOOM.col, kind: 'boom' });
    }
    for (const sh of o.ships ?? []) {
      if (!sh || sh.destroyed) continue;
      (sh.rooms ?? []).forEach((r, i) => {
        if (!sh.fires?.hasFireInRoom?.(r.id)) return;
        const fl = 0.8 + 0.13 * Math.sin(t * 11 + i * 2.1) + 0.07 * Math.sin(t * 27 + i);
        L.push({ x: r.x + r.w / 2, y: r.y + r.h * 0.6, r: FIRE.r, a: FIRE.a * fl, col: FIRE.col, kind: 'fire' });
      });
      /* the drives: only on the plain under them — the flame itself is drawn already */
      if (!sh.layout?.grounded && sh.enginesRunning?.() && !sh.isMoored?.() && sh.roomBounds) {
        const b = sh.roomBounds(), burn = 1 + 0.6 * clamp(sh._burnGlow ?? 0, 0, 1);
        const x = sh.facesRight === false ? b.x + b.w + 60 : b.x - 60;
        L.push({ x, y: b.y + b.h * 0.6, r: DRIVE.r * burn, a: DRIVE.a * (0.9 + 0.1 * Math.sin(t * 19 + b.x)), col: DRIVE.col, kind: 'drive', pool: true });
      }
    }
    return L.sort((a, b) => b.a * b.r - a.a * a.r).slice(0, MAX);
  }

  /* A SLOW MACHINE GOES WITHOUT: a second of lit frames slower than SLOW ms each and the light stays off until the page is
     loaded again — the fight comes before its looks. `at` — the clock, ms. Returns whether the light may be drawn. */
  const PACE = { SLOW: 45, FRAMES: 40, off: false, bad: 0, last: null };
  function pace(at, lit) {
    const d = PACE.last == null ? 0 : at - PACE.last;
    PACE.last = at;
    if (d > 0 && d < 500 && lit) PACE.bad = d > PACE.SLOW ? PACE.bad + 1 : Math.max(0, PACE.bad - 2);
    if (PACE.bad >= PACE.FRAMES) PACE.off = true;
    return !PACE.off;
  }

  /** What the fight shows right now, as `lights` wants it. */
  function scene(player, enemy, t = 0) {
    const CM = typeof CombatManager !== 'undefined' ? CombatManager : null;
    if (!LIGHT.on || !pace(t * 1000, _lit)) return [];
    const L = lights({
      shots: CM?._projectiles ?? [], ships: [player, enemy], t,
      blasts: typeof WeaponArt !== 'undefined' ? WeaponArt.active() : [], now: typeof WeaponArt !== 'undefined' ? WeaponArt.now() : 0,
      booms: typeof PixFX !== 'undefined' ? PixFX.active() : [], pixNow: typeof PixFX !== 'undefined' ? PixFX.now() : 0,
    });
    _lit = L.length > 0;
    return L;
  }

  let _lit = false;

  // ── PAINTING ──────────────────────────────────────────────
  /* one soft disc per colour, made once: a gradient a light a frame is what costs, a picture does not */
  const DISC = 128;
  /* A DODGE DIVIDES BY (1 − the light): a full channel would blow anything not quite black to its brightest — the sky went
     blood red round a red bolt. Its disc is held to this part of the colour, so a surface brightens at most 1 / (1 − DODGE)
     times and the dark stays dark. */
  const DODGE = 0.82;
  const _disc = new Map();
  /** A soft disc (or, `ring`, a soft ring) of `col`, its colour times `k`. */
  function disc(col, k = 1, ring = false) {
    const key = `${col}|${k}|${ring}`;
    if (_disc.has(key)) return _disc.get(key);
    let c = null;
    if (typeof document !== 'undefined' && document.createElement) {
      c = document.createElement('canvas'); c.width = c.height = ring ? DISC * 2 : DISC;
      const g = c.getContext?.('2d'), h = c.width / 2;
      if (g?.createRadialGradient) {
        const n = parseInt(col.slice(1), 16), rgb = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v * k)).join(',');
        const gr = g.createRadialGradient(h, h, 0, h, h, h);
        (ring ? [[0, 0], [0.55, 0], [0.86, 0.22], [0.955, 1], [1, 0]] : [[0, 1], [0.25, 0.55], [0.55, 0.17], [1, 0]])
          .forEach(([at, a]) => gr.addColorStop(at, `rgba(${rgb},${a})`));
        g.fillStyle = gr; g.fillRect(0, 0, h * 2, h * 2);
      } else c = null;
    }
    _disc.set(key, c);
    return c;
  }
  /* ONE LIGHT MAP A PASS, a quarter of the screen's size: every light is put into it (screened, so two never blow out), and
     the picture is dodged ONCE by the part of it that is lit. Fourteen full-size blends a frame were too dear for a
     machine without a good card; one is a constant. */
  /* 1520 × 880 since update391: through the fight's lens a wider piece of the world is on the screen, and its corner is up and
     to the left of 0, 0 (`wide`) — a map of the screen's own size cut a blast's light off along a straight line. */
  const MAP = { k: 0.25, w: 1520, h: 880 }, SCREEN_H = 720;
  const wide = (top = -80) => (typeof Lens !== 'undefined' && Lens.live() ? { x: -16, y: -80, top: Math.max(0, top + 80) } : null);
  let _map = null, _mg = null;
  function _lightMap() {
    if (_map || typeof document === 'undefined' || !document.createElement) return _mg;
    _map = document.createElement('canvas'); _map.width = MAP.w * MAP.k; _map.height = MAP.h * MAP.k;
    _mg = _map.getContext?.('2d') ?? null;
    return _mg;
  }
  /** Dodge `ctx` by the discs [{ l, a, x, y, rx, ry }], never above `top`. Returns the box touched, or null. */
  function _dodge(ctx, spots, top = 0, at = null) {
    const g = _lightMap();
    if (!g?.drawImage || !spots.length) return null;
    /* `at`: a scene of its own scale and place (a dock, update375) — the map's corner stands there */
    if (at) { spots = spots.map(s => ({ ...s, x: s.x - at.x, y: s.y - at.y })); top = at.top ?? 0; }
    let x0 = MAP.w, y0 = MAP.h, x1 = 0, y1 = top;
    spots.forEach(s => { x0 = Math.min(x0, s.x - s.rx); x1 = Math.max(x1, s.x + s.rx); y0 = Math.min(y0, s.y - s.ry); y1 = Math.max(y1, s.y + s.ry); });
    const q = 1 / MAP.k, dn = (v) => Math.floor(v / q) * q, up = (v) => Math.ceil(v / q) * q;
    x0 = clamp(dn(x0), 0, MAP.w); x1 = clamp(up(x1), 0, MAP.w); y0 = clamp(dn(y0), top, MAP.h); y1 = clamp(up(y1), top, MAP.h);
    if (!(x1 > x0 && y1 > y0)) return null;
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.fillStyle = '#000'; g.fillRect(x0 * MAP.k, y0 * MAP.k, (x1 - x0) * MAP.k, (y1 - y0) * MAP.k);
    g.globalCompositeOperation = 'screen';
    spots.forEach(s => {
      const d = disc(s.l.col, DODGE);
      if (!d) return;
      g.globalAlpha = Math.min(1, s.a);
      g.drawImage(d, (s.x - s.rx) * MAP.k, (s.y - s.ry) * MAP.k, s.rx * 2 * MAP.k, s.ry * 2 * MAP.k);
    });
    ctx.globalCompositeOperation = 'color-dodge'; ctx.globalAlpha = 1;
    ctx.drawImage(_map, x0 * MAP.k, y0 * MAP.k, (x1 - x0) * MAP.k, (y1 - y0) * MAP.k, x0 + (at?.x ?? 0), y0 + (at?.y ?? 0), x1 - x0, y1 - y0);
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }

  /** On the metal: over the hulls, under the shots. */
  function hulls(ctx, L) {
    if (!LIGHT.on || !ctx) return null;
    const on = (L ?? []).filter(l => !l.pool && l.a > 0.01);
    if (!on.length) return null;
    ctx.save(); ctx.imageSmoothingEnabled = true;
    const box = _dodge(ctx, on.map(l => ({ l, a: l.a, x: l.x, y: l.y, rx: l.r, ry: l.r })), 0, wide());
    ctx.globalCompositeOperation = 'lighter';                 // the small halo on the source itself
    on.forEach(l => {
      const d = disc(l.col), h = Math.min(l.r * 0.45, 130);
      if (d) { ctx.globalAlpha = Math.min(1, l.a * 0.3); ctx.drawImage(d, l.x - h, l.y - h, h * 2, h * 2); }
    });
    ctx.restore();
    return box;
  }

  /** On the plain: a flat pool below each source, weaker and wider the higher it is. `horizon` — nothing above it. `place` (update407) — in the 3D fight
   * the ground is seen from above and says itself where the foot of a light lies: { x, y, far, flat } (js/iso.js, `pools`). */
  function ground(ctx, L, horizon = 400, place = null) {
    if (!LIGHT.on || !ctx) return null;
    const spots = (L ?? []).filter(l => l.kind !== 'fire' && l.a > 0.01)     // a fire is inside her: her deck keeps it off the plain
      .map(l => {
        if (place) { const p = place(l), rx = l.r * POOL.wide * (1 + p.far * 0.5) * (l.kind === 'drive' ? 1.15 : 0.9); return { l, a: Math.min(0.9, l.a * POOL.k * (l.kind === 'drive' ? 1.25 : 1) * (1 - p.far)), x: p.x, y: p.y, rx, ry: rx * p.flat }; }
        const y = clamp(l.y + POOL.drop, horizon + 50, SCREEN_H - 90), far = clamp((y - l.y) / 420, 0, 0.7);
        const rx = l.r * POOL.wide * (1 + far * 0.4);
        return { l, a: l.a * POOL.k * (1 - far), x: l.x, y, rx, ry: rx * POOL.flat };
      });
    if (!spots.length) return null;
    ctx.save(); ctx.imageSmoothingEnabled = true;
    const box = _dodge(ctx, spots, horizon, wide(horizon));
    if (place) { ctx.globalCompositeOperation = 'lighter'; spots.forEach(s => { const d = disc(s.l.col); if (d) { ctx.globalAlpha = s.a * 0.22; ctx.drawImage(d, s.x - s.rx, s.y - s.ry, s.rx * 2, s.ry * 2); } }); }      // grey rock dodged goes white: a breath of the light's own colour
    ctx.restore();
    return box;
  }

  /* ══ IN A DOCK (update375, jj 22.12 „zrób 1–3”): the hangar, the loadout, a port, the home landing and the prison's berth all
     draw her through DockArt — this is called over her there, in her own coordinates. Her drives light the bay behind them and
     lay a pool on its floor, stronger the lower she is; near the floor they blow the dust along it. The lamps overhead lie on
     her roof while she stands. `ph`: the dock's phase (null: standing). Returns what it lit (tests). ══ */
  const DOCK = { DRIVE: { r: 210, a: 0.95 }, FLOOR: { r: 240, a: 1, reach: 300 }, GLOW: 0.34, LAMP: { r: 130, a: 0.5, col: '#ffe2b4', at: [0.22, 0.5, 0.78] }, DUST: 12, DUST_H: 170 };
  function dock(ctx, rect, ship, floorY, ph = null, t = 0) {
    if (!LIGHT.on || PACE.off || !ctx || !ship?.roomBounds) return null;
    const b = ship.roomBounds(), lift = ph?.lift ?? 0, burning = !!ph?.engines, spots = [], halo = [];
    const L = (col) => ({ col });
    if (burning) {
      const T = ship.hullArt?.()?.geom?.thrusters ?? [];
      const src = T.length ? T : [{ x: ship.facesRight === false ? b.x + b.w + 20 : b.x - 20, y: b.y + b.h / 2, dx: ship.facesRight === false ? 1 : -1 }];
      src.forEach((f, i) => {
        const y = f.y - lift, x = f.x + (f.dx ?? -1) * 26, fl = 0.88 + 0.12 * Math.sin(t * 21 + i * 2.3);
        spots.push({ l: L(DRIVE.col), a: DOCK.DRIVE.a * fl, x, y, rx: DOCK.DRIVE.r, ry: DOCK.DRIVE.r * 0.8 }); halo.push({ x, y, a: fl });
      });
      const h = Math.max(0, floorY - (b.y + b.h - lift)), near = clamp(1 - h / DOCK.FLOOR.reach, 0, 1);
      if (near > 0) spots.push({ l: L(DRIVE.col), a: DOCK.FLOOR.a * near, x: b.x + b.w * 0.28, y: floorY, rx: DOCK.FLOOR.r + b.w * 0.3, ry: 46 });
      if (h < DOCK.DUST_H && ctx.ellipse) {                      // the dust she blows off the plates
        const k = 1 - h / DOCK.DUST_H;
        ctx.save();
        for (let i = 0; i < DOCK.DUST; i++) {
          const u = (t * 0.55 + i * 0.618) % 1, dir = i % 2 ? 1 : -1, x = b.x + b.w * 0.45 + dir * (30 + u * (b.w * 0.55 + 120));
          ctx.fillStyle = `rgba(190,196,210,${(0.16 * k * Math.sin(Math.PI * u)).toFixed(3)})`;
          ctx.beginPath(); ctx.ellipse(x, floorY - 3 - u * 12, 14 + u * 34, 5 + u * 11, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    } else if (lift < 1) {
      DOCK.LAMP.at.forEach((f, i) => spots.push({ l: L(DOCK.LAMP.col), a: DOCK.LAMP.a * (0.94 + 0.06 * Math.sin(t * 0.9 + i * 1.7)), x: b.x + b.w * f, y: b.y - 14, rx: DOCK.LAMP.r, ry: DOCK.LAMP.r * 0.62 }));
    }
    if (!spots.length) return { drives: 0, lamps: 0 };
    ctx.save();
    ctx.beginPath(); ctx.rect(rect.x, rect.y, rect.w, rect.h); ctx.clip();
    ctx.imageSmoothingEnabled = true;
    _dodge(ctx, spots, 0, { x: Math.round(b.x + b.w / 2 - MAP.w / 2), y: Math.round(floorY - MAP.h + 60) });
    ctx.globalCompositeOperation = 'lighter';
    /* a dodge leaves the dark dark: the same lights once more, faintly, as air */
    spots.forEach(q => { const d = disc(q.l.col); if (d) { ctx.globalAlpha = Math.min(1, q.a * (burning ? DOCK.GLOW : 0.14)); ctx.drawImage(d, q.x - q.rx, q.y - q.ry, q.rx * 2, q.ry * 2); } });
    ctx.restore();
    return { drives: halo.length, lamps: burning ? 0 : spots.length };
  }

  /** The shock wave of every hull going up now: a soft front racing out and thinning. Returns how many run. */
  function rings(ctx, booms, pixNow) {
    if (!LIGHT.on || !ctx) return 0;
    let n = 0;
    for (const fx of booms ?? []) {
      if (fx.tag !== 'boom' || fx.name !== 'ship_boom') continue;
      const t = (pixNow - fx.born) / BOOM.ring;
      if (t < 0 || t >= 1) continue;
      n++;
      const d = disc('#ffd9a8', 1, true), r = BOOM.ringR * (1 - (1 - t) ** 3) * (fx.scale ?? 1);
      if (!d) continue;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.imageSmoothingEnabled = true;
      ctx.globalAlpha = 0.6 * (1 - t) ** 1.4;
      ctx.drawImage(d, fx.x - r, fx.y - r * 0.7, r * 2, r * 1.4);
      ctx.restore();
    }
    return n;
  }

  /** The jolt of this frame, in whole-screen px, or null: nothing to move (or turned off in OPTIONS). */
  function shake() {
    if (!LIGHT.on || typeof Camera === 'undefined' || !Camera.jolt) return null;
    if (typeof Save !== 'undefined' && Save.getSetting?.('screenShake') === false) return null;
    const j = Camera.jolt(), x = clamp(j.x * JOLT.k, -JOLT.max, JOLT.max), y = clamp(j.y * JOLT.k, -JOLT.max, JOLT.max);
    return Math.abs(x) + Math.abs(y) < 0.1 ? null : { x, y };
  }

  return { LIGHT, MAX, DODGE, MAP, PACE, pace, POOL, JOLT, SHOT, HIT, BOOM, FIRE, DRIVE, DOCK, dock, lights, scene, disc, hulls, ground, rings, shake };
})();

if (typeof window !== 'undefined') window.LightFX = LightFX;
