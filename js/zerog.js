/* ============================================================
   MOON WARS — zerog.js  (update288)

   jj 2.12: „kolizje i fizyka idealne do zachowania, gdzie nie ma
   grawitacji — aby załoganci bez grawitacji się odbijali od sufitu,
   podłogi itd., nie będą też kolidować między sobą w walce".

   A small body physics of our own (not a library — the game is one
   canvas with no bundler, and a man's place in the rules must not
   move): in zero-G every man has a FLOAT — an offset from where the
   rules stand him (`c.x`, `c.y`), a velocity and a spin. It drifts,
   bounces off the deck, the ceiling and the walls of his module and
   keeps out of the way of the others there; a blow in a fight throws
   the man who took it back across the room. When the gravity comes
   back he drops to the deck and stands.

   Nothing aboard reads the float but the drawing and the hit test:
   which room a man is in, who he fights, what he repairs — all of it
   is still `c.x` / `c.y`, as before.
   ============================================================ */

'use strict';

const ZeroG = (() => {

  const T = {
    /** How hard a man's float is drawn back to where he is meant to be, 1/s² (a slow spring), and its damping, 1/s. */
    SPRING: 2.2, DAMP: 1.4,
    /** Where a man hangs at rest: this far off the deck, px. */
    REST: -6,
    /** Of the speed he hits a wall, deck or ceiling with, he keeps this much. */
    BOUNCE: 0.62,
    /** Two men closer than this (px, drawn) push each other apart, this hard. */
    PERSONAL: 15, PUSH: 160,
    /** A man is this tall (px): the ceiling stops his head, not his feet. */
    HEIGHT: 34,
    /** How far from a wall his middle stays, px. */
    WALL: 9,
    /** A blow throws the man it lands on: px/s per point of damage, and at most. */
    KICK: 9, KICK_MAX: 170,
    /** A little nudge now and then: nobody hangs perfectly still. */
    DRIFT: 6,
    /** Gravity back: he falls at this, px/s². */
    FALL: 900,
    /** Spin: how much a bounce sets him turning, and how fast that dies down. */
    SPIN: 0.012, SPIN_DAMP: 1.6, TILT_MAX: 0.7,
  };

  function _body(c) {
    if (!c._zg) c._zg = { ox: 0, oy: 0, vx: 0, vy: 0, rot: 0, vr: 0, settled: true };
    return c._zg;
  }

  /** Where a man is drawn off his place: { x, y, rot } (all 0 standing on a deck with gravity). */
  function offset(c) {
    const b = c?._zg;
    if (!b || b.settled) return { x: 0, y: 0, rot: 0 };
    return { x: b.ox, y: b.oy, rot: b.rot };
  }

  /** The box his middle may move in, as offsets from his place: walls, deck and ceiling of his module. */
  function _bounds(c, room) {
    if (!room) return { x0: -12, x1: 12, y0: -14, y1: 0 };
    const top = room.floorTop ?? room.y, h = room.floorH ?? room.h, deck = top + h;
    return {
      x0: room.x + T.WALL - c.x, x1: room.x + room.w - T.WALL - c.x,
      y0: Math.min(0, top + T.HEIGHT - c.y), y1: Math.max(0, deck - c.y),
    };
  }

  /** Who floats: a man in a module, not in a lift, not in a duct, not in a slab, not carried. */
  const _floats = (c) => !!c && c.inRoom !== false && !c._ridingShaft && c._ductY == null && !c.frozen && !c.carriedBy && !c.ejected;

  /**
   * One step of the float for every man aboard. `zeroG` — the gravity is off. With it on, a man still in the air
   * falls to the deck and stands; the float is dropped once he is down.
   */
  function step(ship, dt, zeroG = !!ship?.zeroG) {
    if (!ship || !(dt > 0)) return;
    const h = Math.min(dt, 0.05);
    const crew = (ship.crew ?? []).filter(_floats);
    if (!zeroG) {
      crew.forEach(c => {
        const b = c._zg;
        if (!b || b.settled) return;
        b.vy += T.FALL * h;
        b.oy += b.vy * h;
        b.ox -= b.ox * Math.min(1, 8 * h);
        b.rot -= b.rot * Math.min(1, 10 * h);
        if (b.oy >= 0) { b.oy = 0; b.vy = 0; if (Math.abs(b.ox) < 0.5 && Math.abs(b.rot) < 0.02) b.settled = true; }
      });
      return;
    }
    const rooms = new Map();
    crew.forEach(c => {
      const b = _body(c);
      if (b.settled) { b.settled = false; b.vy = -12 - Math.random() * 10; b.vx = (Math.random() - 0.5) * 10; }
      const room = ship.getRoomById?.(c.roomId);
      if (room) { if (!rooms.has(room)) rooms.set(room, []); rooms.get(room).push(c); }
      const busy = (c._waypoints?.length ?? 0) > 0;
      /* the spring: back to where he is meant to be (a man going somewhere swims level, close to his line) */
      const rest = c.dead || c.down ? T.REST * 0.6 : T.REST;
      const k = busy ? T.SPRING * 3 : T.SPRING;
      b.vx += (-b.ox * k - b.vx * T.DAMP) * h;
      b.vy += ((rest - b.oy) * k - b.vy * T.DAMP) * h;
      if (!busy && Math.random() < h * 0.8) { b.vx += (Math.random() - 0.5) * T.DRIFT * 2; b.vy += (Math.random() - 0.5) * T.DRIFT; }
      b.ox += b.vx * h; b.oy += b.vy * h;
      b.vr -= b.vr * Math.min(1, T.SPIN_DAMP * h);
      b.rot += b.vr * h;
      b.rot -= b.rot * Math.min(1, (busy ? 3 : 0.8) * h);
      b.rot = Math.max(-T.TILT_MAX, Math.min(T.TILT_MAX, b.rot));
      /* the walls, the deck, the ceiling: he bounces, and the knock sets him turning */
      const B = _bounds(c, room);
      if (b.ox < B.x0) { b.ox = B.x0; if (b.vx < 0) { b.vr += b.vx * T.SPIN; b.vx = -b.vx * T.BOUNCE; } }
      if (b.ox > B.x1) { b.ox = B.x1; if (b.vx > 0) { b.vr += b.vx * T.SPIN; b.vx = -b.vx * T.BOUNCE; } }
      if (b.oy < B.y0) { b.oy = B.y0; if (b.vy < 0) { b.vr -= b.vy * T.SPIN * 0.5; b.vy = -b.vy * T.BOUNCE; } }
      if (b.oy > B.y1) { b.oy = B.y1; if (b.vy > 0) { b.vr += b.vy * T.SPIN * 0.5; b.vy = -b.vy * T.BOUNCE; } }
    });
    /* nobody inside anybody: two men too close push apart (drawn places — that is what you would see overlap) */
    rooms.forEach(list => {
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i], c = list[j], A = a._zg, C = c._zg;
          const dx = (c.x + C.ox) - (a.x + A.ox), dy = (c.y + C.oy) - (a.y + A.oy);
          const d = Math.hypot(dx, dy * 0.6);
          if (d >= T.PERSONAL) continue;
          const nx = d > 0.01 ? dx / d : (i % 2 ? 1 : -1), ny = d > 0.01 ? (dy * 0.6) / d : 0;
          const f = T.PUSH * (1 - d / T.PERSONAL) * h;
          A.vx -= nx * f; A.vy -= ny * f * 0.5;
          C.vx += nx * f; C.vy += ny * f * 0.5;
        }
      }
    });
  }

  /** A blow lands (CrewMember.strike): the man hit is thrown away from the man who hit him, and set turning. */
  function kick(c, dir, dmg = 10) {
    if (!c || !_floats(c)) return;
    const b = _body(c);
    b.settled = false;
    const v = Math.min(T.KICK_MAX, T.KICK * (dmg || 1));
    b.vx += (dir || 1) * v;
    b.vy -= v * 0.35;
    b.vr += (dir || 1) * v * T.SPIN * 1.5;
  }

  /** Forget a man's float (a load, a new hull): he stands where the rules put him. */
  function reset(c) { if (c) c._zg = null; }

  return { T, offset, step, kick, reset };
})();

window.ZeroG = ZeroG;
