/* ============================================================
   MOON WARS — pixfx.js
   The pixel effects (update286, jj 2.12: „zajebiste animacje w
   pikselach" — hull hits, a ship going up, the jump-out, deck
   fires, a broken module shorting out).

   They are drawn with pixelfx (github.com/patch-gg/pixelfx, MIT)
   from our own effect sources in tools/pixelfx/moonwars/, baked
   by tools/pixelfx/bake.mjs into sprite sheets art/fx_<name>.png,
   and played here. A sheet is a grid of equal frames; the table
   below says how each is cut and where its anchor is.

   THE CODE'S DRAWINGS STAY THE FLOOR. A sheet is an Assets sprite
   like any other drawn file: when it is not there (no file, the
   tests, a slow load) `ready()` says so and every caller keeps the
   blast, flame or sparks it drew before. Nothing here may make a
   game without its art files look emptier than it did.

   Two ways to play one:
   - `drawAt(ctx, name, age, x, y, o)` — a PURE function of the
     age, for things that keep their own clock (WeaponArt's hits,
     a fire's age);
   - `spawn(name, x, y, o)` — a one-shot that lives on our own list
     and clock (`update`, `draw`), for a ship going up or jumping.
   ============================================================ */

'use strict';

const PixFX = (() => {

  /** How each sheet is cut: frame w×h, n frames in `cols` columns, fps, the anchor (px, py) in a frame. */
  const SHEETS = {
    /* BAKED: begin (tools/pixelfx/bake.mjs rewrites these lines) */
    hit_laser: { w: 104, h: 80, n: 18, cols: 4, fps: 30, px: 64, py: 40, loop: false },
    hit_heavy: { w: 104, h: 80, n: 18, cols: 4, fps: 30, px: 64, py: 40, loop: false },
    hit_ion: { w: 96, h: 88, n: 22, cols: 5, fps: 30, px: 48, py: 44, loop: false },
    hit_blast: { w: 136, h: 120, n: 39, cols: 6, fps: 30, px: 68, py: 60, loop: false },
    hit_torpedo: { w: 136, h: 120, n: 39, cols: 6, fps: 30, px: 68, py: 60, loop: false },
    ship_boom: { w: 400, h: 240, n: 85, cols: 8, fps: 30, px: 200, py: 120, loop: false },
    warp_out: { w: 480, h: 150, n: 46, cols: 4, fps: 30, px: 240, py: 75, loop: false },
    fire: { w: 48, h: 64, n: 36, cols: 7, fps: 30, px: 24, py: 60, loop: true },
    fire_blue: { w: 48, h: 64, n: 36, cols: 7, fps: 30, px: 24, py: 60, loop: true },
    sparks: { w: 72, h: 72, n: 24, cols: 5, fps: 30, px: 36, py: 16, loop: false },
    /* BAKED: end */
  };

  /** The sprite a sheet is in. */
  function spriteOf(name) { return 'fx_' + name; }

  /** The sheet's picture when it is really there (a drawn file, loaded), or null. */
  function image(name) {
    if (!SHEETS[name] || typeof Assets === 'undefined' || !Assets.has?.(spriteOf(name))) return null;
    if (Assets.source && Assets.source(spriteOf(name)) !== 'file') return null;
    const img = Assets.get(spriteOf(name));
    return img && img.width ? img : null;
  }
  /** Is this sheet loaded and playable? */
  function ready(name) { return !!image(name); }
  /** Seconds a sheet plays for (a loop: one round). */
  function duration(name) {
    const s = SHEETS[name];
    return s ? s.n / s.fps : 0;
  }
  /** The frame shown at `age`, or -1 once a one-shot is over (or before it starts). */
  function frameAt(name, age) {
    const s = SHEETS[name];
    if (!s || !(age >= 0)) return -1;
    const f = Math.floor(age * s.fps + 1e-6);
    if (s.loop) return ((f % s.n) + s.n) % s.n;
    return f < s.n ? f : -1;
  }

  /**
   * Draw `name` as it is `age` seconds in, its anchor at (x, y).
   * o: { scale (1: a pixel is a pixel), flip (mirror left-right), alpha, add (draw as light) }.
   * Returns false once a one-shot is over or when the sheet is not loaded (so the caller draws its own).
   */
  function drawAt(ctx, name, age, x, y, o = {}) {
    const img = image(name), s = SHEETS[name];
    if (!img) return false;
    const f = frameAt(name, age);
    if (f < 0) return false;
    const k = o.scale ?? 1, sx = (f % s.cols) * s.w, sy = Math.floor(f / s.cols) * s.h;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (o.alpha != null) ctx.globalAlpha *= Math.max(0, Math.min(1, o.alpha));
    if (o.add) ctx.globalCompositeOperation = 'lighter';
    ctx.translate(Math.round(x), Math.round(y));
    if (o.flip) ctx.scale(-1, 1);
    ctx.drawImage(img, sx, sy, s.w, s.h, -s.px * k, -s.py * k, s.w * k, s.h * k);
    ctx.restore();
    return true;
  }

  // ── ONE-SHOTS ON OUR OWN CLOCK ────────────────────────────
  /* A paused game freezes them and the tests can step them, as WeaponArt's are. */
  const MAX_LIVE = 48;
  const _live = [];
  let _clock = 0;

  /** Start a one-shot at (x, y). Null when the sheet is not loaded — the caller has drawn its own already. */
  function spawn(name, x, y, o = {}) {
    if (!ready(name)) return null;
    const fx = { name, x, y, born: _clock + (o.delay ?? 0), scale: o.scale ?? 1, flip: !!o.flip,
                 alpha: o.alpha ?? 1, add: !!o.add, tag: o.tag ?? null };
    _live.push(fx);
    if (_live.length > MAX_LIVE) _live.splice(0, _live.length - MAX_LIVE);
    return fx;
  }
  function update(dt) {
    _clock += Math.max(0, dt || 0);
    for (let i = _live.length - 1; i >= 0; i--) {
      const fx = _live[i], s = SHEETS[fx.name];
      if (!s || (!s.loop && _clock - fx.born >= duration(fx.name))) _live.splice(i, 1);
    }
  }
  function draw(ctx) {
    for (const fx of _live) {
      const age = _clock - fx.born;
      if (age < 0) continue;
      drawAt(ctx, fx.name, age, fx.x, fx.y, fx);
    }
  }
  function clear() { _live.length = 0; }
  function active() { return _live.slice(); }
  function now() { return _clock; }

  return { SHEETS, MAX_LIVE, spriteOf, ready, duration, frameAt, drawAt, spawn, update, draw, clear, active, now };
})();

window.PixFX = PixFX;
