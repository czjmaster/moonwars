/* ═════════════════════════════════════════════════════════════════
 * LENS — THE FIGHT SEEN FROM FURTHER AWAY (update391)
 *
 * jj 26.12, after the trailer: „statki za blisko siebie … mniej zoomu", and of the picture of it: „szerszy widok w walce
 * przyda się, można zrobić". Two hulls of six hundred pixels on a screen of twelve hundred and eighty stood nose to stern;
 * nothing could be moved apart. So the fight is drawn smaller — `z` of its size, about the point (ax, ay) that stays where
 * it was — and theirs stands further to the right in the room that makes.
 *
 * TWO PLACES FOR EVERYTHING. The hulls, the crews, the shots, the crates live in the WORLD (the pixels they always had);
 * the panels, the lists, the windows and the pointer live on the SCREEN. Outside a fight the two are one and the same, and
 * every function here gives back what it was given. In a fight:
 *     Lens.begin(ctx) … Lens.end(ctx, was)   what is drawn between them is drawn in world pixels
 *     Lens.flat(ctx, fn)                     …except this: a word or a button of the screen, in the middle of it
 *     Lens.mouse()                           the pointer in the world — for every hit on a hull, a hatch, a man, a crate
 *     Lens.screen(x, y) / Lens.rect(r)       where a thing of the world is on the screen — for a frame, a tip, a bubble
 *     Lens.world(x, y)                       the other way
 * Nothing in the rules reads it: a room is as wide and a shot as fast as before.
 * ═════════════════════════════════════════════════════════════════ */

'use strict';

const Lens = (() => {
  /** `foeRight`: where the edge of their picture stands on the screen; `foot`: where a tower's foot does. */
  const VIEW = { on: true, z: 0.86, ax: 30, ay: 400, foeRight: 1266, towerRight: 1228, foot: 606 };
  let _fight = false, _in = 0;

  /** Is a fight on the screen? The game says so before it updates and before it draws (game.js). */
  function set(fight) { _fight = !!fight; if (!_fight) _in = 0; }
  const live = () => VIEW.on && _fight;

  /** THE 3D FIGHT (update397, js/iso.js): the same two places, but the world leans — screen = (a·x + e, b·x + d·y + f). */
  const skew = () => (typeof Iso !== 'undefined' && Iso.on() ? Iso.MATRIX : null);

  /** Where a point of the screen is in the fight's world, fight or no fight yet: for placing a hull before it opens. */
  const at = (x, y = VIEW.ay) => skew() ? Iso.toW(x, y) : VIEW.on ? { x: VIEW.ax + (x - VIEW.ax) / VIEW.z, y: VIEW.ay + (y - VIEW.ay) / VIEW.z } : { x, y };
  const world = (x, y) => live() ? at(x, y) : { x, y };
  const screen = (x, y) => live() && skew() ? Iso.toS(x, y) : live() ? { x: VIEW.ax + (x - VIEW.ax) * VIEW.z, y: VIEW.ay + (y - VIEW.ay) * VIEW.z } : { x, y };
  /** A rectangle of the world on the screen, everything else it carries kept; no lens — the thing itself. */
  function rect(r) {
    if (!r || !live()) return r;
    if (skew()) { const q = [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h]].map(([x, y]) => screen(x, y)), x0 = Math.min(...q.map(p => p.x)), y0 = Math.min(...q.map(p => p.y)); return { ...r, x: x0, y: y0, w: Math.max(...q.map(p => p.x)) - x0, h: Math.max(...q.map(p => p.y)) - y0 }; }
    const p = screen(r.x, r.y);
    return { ...r, x: p.x, y: p.y, w: r.w * VIEW.z, h: r.h * VIEW.z };
  }
  /** The pointer in the world. */
  function mouse() {
    const m = typeof Input !== 'undefined' && Input.mouse ? Input.mouse : { x: -1, y: -1 };
    return world(m.x, m.y);
  }
  /** What of the world is on the screen W × H. */
  function bounds(W = 1280, H = 720) {
    if (live() && skew()) { const q = [world(0, 0), world(W, 0), world(0, H), world(W, H)]; return { left: Math.min(...q.map(p => p.x)), top: Math.min(...q.map(p => p.y)), right: Math.max(...q.map(p => p.x)), bottom: Math.max(...q.map(p => p.y)) }; }
    const a = world(0, 0), b = world(W, H);
    return { left: a.x, top: a.y, right: b.x, bottom: b.y };
  }

  /** From here the canvas is in world pixels. Returns whether it changed anything — give it back to `end`. */
  function begin(ctx) {
    if (!live()) return false;
    ctx.save();
    const M = skew(); if (M) { ctx.transform(M.a, M.b, 0, M.d, M.e, M.f); _in++; Iso.worldOpen(ctx); return true; }
    ctx.translate(VIEW.ax, VIEW.ay); ctx.scale(VIEW.z, VIEW.z); ctx.translate(-VIEW.ax, -VIEW.ay);
    _in++;
    return true;
  }
  function end(ctx, was) { if (was) { ctx.restore(); if (skew()) Iso.worldShut(ctx); _in = Math.max(0, _in - 1); } }
  /** Something of the screen drawn between `begin` and `end`: its own pixels again for the length of `fn`. */
  function flat(ctx, fn) {
    if (!_in) return fn();
    ctx.save();
    const M = skew(); if (M) { ctx.transform(1 / M.a, -M.b / (M.a * M.d), 0, 1 / M.d, -M.e / M.a, (M.b * M.e - M.a * M.f) / (M.a * M.d)); try { return fn(); } finally { ctx.restore(); } }
    ctx.translate(VIEW.ax, VIEW.ay); ctx.scale(1 / VIEW.z, 1 / VIEW.z); ctx.translate(-VIEW.ax, -VIEW.ay);
    try { return fn(); } finally { ctx.restore(); }
  }

  return { VIEW, set, live, at, world, screen, rect, mouse, bounds, begin, end, flat, get depth() { return _in; } };
})();

if (typeof window !== 'undefined') window.Lens = Lens;
