/* ============================================================
   MOON WARS — wreck.js
   Derelicts you actually walk through, and the clamps you dock with.

   Two things live here:

     1. DOCKING — a short, skippable minigame. A marker slides across a
        bar; stop it in the green and the clamps bite cleanly. It lasts
        seconds, never blocks you (there is always AUTO-DOCK), and the
        result MATTERS: a clean dock buys you time on the wreck, a bad
        one costs hull.

     2. THE DERELICT — a real Ship, built from an enemy layout, shot to
        pieces and unpowered, with void spiders nesting in it. It is an
        ordinary hostile ship as far as every other system is concerned,
        which is exactly why you can send a boarding party into it and
        fight room by room using machinery that already works.

   No game-state changes here: game.js drives both.
   ============================================================ */

'use strict';

const DockingGame = (() => {

  const BAR_W = 560, BAR_H = 26;
  const BAR_X = (1280 - BAR_W) / 2, BAR_Y = 330;

  let _open   = false;
  let _pos    = 0;        // 0..1 along the bar
  let _dir    = 1;
  let _speed  = 0.85;     // laps per second
  let _green  = { start: 0.42, size: 0.16 };
  let _result = null;     // 'perfect' | 'ok' | 'bad' | 'auto'
  let _holdT  = 0;        // little pause so the player sees the outcome
  let _opts   = {};
  let _zones  = [];
  let _t      = 0;        // seconds since it opened — the hulk drifts in (update234)

  function open(opts = {}) {
    _open = true;
    _opts = opts;
    _result = null;
    _holdT = 0; _t = 0;
    _pos = 0; _dir = 1;
    _snaps = new Map();                     // a new approach, new pictures (update287)
    // Harder further out: the band narrows and the marker moves faster.
    const sector = opts.sector ?? 1;
    _speed = 0.75 + sector * 0.12;
    _green.size  = Utils.clamp(0.22 - sector * 0.02, 0.09, 0.22);
    _green.start = Utils.randFloat(0.12, 0.88 - _green.size);
  }

  function isOpen() { return _open; }

  /** How close to the middle of the green band we stopped. 0..1 */
  function _accuracy() {
    const mid = _green.start + _green.size / 2;
    const half = _green.size / 2;
    const off = Math.abs(_pos - mid);
    if (off > half) return 0;
    return 1 - off / half;
  }

  function _finish(kind) {
    _result = kind;
    _holdT = 0.9;
    // 'hullHit' did not exist until update40 — a bad dock was silent.
    Audio.sfx[kind === 'bad' ? 'hullHit' : 'powerUp']?.();
  }

  function update(dt) {
    if (!_open) return null;

    if (_result) {
      _t += dt;
      _holdT -= dt;
      if (_holdT <= 0) {
        _open = false;
        const r = _result;
        _result = null;
        return r;
      }
      return null;
    }

    /* ESC BREAKS OFF (update234, przegląd dema 2: „Esc nie przerywa — jest tylko BREAK OFF") */
    if (Input.isPressed?.('Escape')) { _open = false; return 'abort'; }
    _t += dt;
    _pos += _dir * _speed * dt;
    if (_pos >= 1) { _pos = 1; _dir = -1; }
    if (_pos <= 0) { _pos = 0; _dir = 1; }

    const mx = Input.mouse.x, my = Input.mouse.y;
    if (Input.mouse.leftPressed) {
      for (const z of _zones) {
        if (Utils.pointInRect(mx, my, z.x, z.y, z.w, z.h)) {
          Audio.sfx.uiClick?.();
          if (z.act === 'auto')  { _finish('auto'); return null; }
          if (z.act === 'abort') { _open = false; return 'abort'; }
          if (z.act === 'lock')  { return _lock(); }
        }
      }
      return _lock();          // clicking anywhere else is also a lock
    }
    if (Input.isPressed?.('Space')) return _lock();
    return null;
  }

  function _lock() {
    const a = _accuracy();
    _finish(a >= 0.75 ? 'perfect' : a > 0 ? 'ok' : 'bad');
    return null;
  }

  /* ONE PICTURE OF EACH HULL (update287, jj 2.12: „event dokowania do wraków znów się zacina"): a whole ship drawn
     every frame, scaled, turned and through a CSS filter, is the slow road — one smoothed duct picture drawn through
     that transform stalled the browser for SECONDS (measured: 10–15 s on one frame). Each hull is drawn once, at its
     own size, into a canvas of its own (the wreck through her filter, once) and that picture is what moves. */
  let _snaps = new Map();
  const SNAP_M = 160;                       // room round the modules for nacelles, thrusters and the plate
  function _snap(s, dark) {
    if (_snaps.has(s)) return _snaps.get(s);
    const b = s.roomBounds();
    const snap = { pic: null, x: b.x - SNAP_M, y: b.y - SNAP_M, w: Math.ceil(b.w + 2 * SNAP_M), h: Math.ceil(b.h + 2 * SNAP_M) };
    const make = () => {
      if (typeof document === 'undefined' || !document.createElement) return null;
      const c = document.createElement('canvas');
      c.width = snap.w; c.height = snap.h;
      return c.getContext ? c : null;
    };
    const c = make();
    const g = c?.getContext('2d');
    if (g) {
      const keep = s.roofAlpha;
      s.roofAlpha = 1;                      // closed: nobody sees inside a hull on the approach (update234)
      g.translate(-snap.x, -snap.y);
      try { s.draw(g); } catch (e) { /* a picture still loading: the plate the code draws */ }
      s.roofAlpha = keep;
      snap.pic = c;
      /* A WRECK, NOT A SHIP (update254): darker, colder — through the filter once, not every frame */
      if (dark && 'filter' in g) {
        const c2 = make(), g2 = c2?.getContext('2d');
        if (g2) { g2.filter = 'brightness(0.42) saturate(0.35) sepia(0.25)'; g2.drawImage(c, 0, 0); g2.filter = 'none'; snap.pic = c2; }
      }
    }
    _snaps.set(s, snap);
    return snap;
  }

  /** The two hulls, closed, side by side — the hulk drifting in from the right while you line up, and once the clamps
   *  bite a docking collar runs out between them (update287, jj: „widać statki tak jakby walczyły" — they stood where
   *  a fight would put them, half the screen apart; now she comes alongside). */
  function _drawShips(ctx) {
    const you = _opts.you, wreck = _opts.wreck;
    if (!you && !wreck) return false;
    const DRIFT = 160;
    const k = _result ? 0 : Math.max(0, 1 - _t / 2.2);
    const dx = DRIFT * (k * k);
    const ends = {};
    /* each hull scaled into its own part of the band under the panel, closed, facing the other */
    [[you, DOCK_X.you, 0], [wreck, DOCK_X.wreck, dx]].forEach(([s, cx, ox]) => {
      if (!s?.draw || !s.roomBounds) return;
      const b = s.roomBounds();
      const sc = Math.min(0.9, 360 / (b.w + 140), 210 / (b.h + 90));
      const sp = _snap(s, s === wreck);
      const y = 585 + Math.sin(_t * 0.9 + (s === wreck ? 1.7 : 0)) * 2;
      ends[s === wreck ? 'wreck' : 'you'] = { x: cx + ox + (s === wreck ? -1 : 1) * (b.w / 2) * sc, y, h: b.h * sc };
      ctx.save();
      ctx.translate(cx + ox, y);
      /* A WRECK, NOT A SHIP (update254, jj 23.11, the screenshot: the derelict looked like the fighting ship of the
         title screen): she lists a little and turns slowly, darker, burnt, holed, sparking, her drives cold. */
      if (s === wreck) ctx.rotate(-0.04 + Math.sin(_t * 0.25) * 0.01);
      ctx.scale(sc, sc);
      ctx.translate(-(b.x + b.w / 2), -(b.y + b.h / 2));
      if (sp.pic) ctx.drawImage(sp.pic, sp.x, sp.y, sp.w, sp.h);
      if (s === wreck) _drawWreckDamage(ctx, b, _t);
      ctx.restore();
    });
    if (ends.you && ends.wreck) _drawCollar(ctx, ends.you, ends.wreck);
    return true;
  }
  /** Where each hull's middle stands under the panel (update287): close enough to dock, not a fight apart. */
  const DOCK_X = { you: 455, wreck: 840 };

  /** The docking collar: a guide light between the two hulls while you line up; once the clamps bite, the tube runs
   *  out from our side to hers and the clamps close on her plate (update287). */
  function _drawCollar(ctx, a, b) {
    const y = (a.y + b.y) / 2, x0 = a.x + 4, x1 = b.x - 4;
    if (x1 <= x0) return;
    ctx.save();
    if (!_result) {
      const blink = 0.35 + 0.35 * Math.sin(_t * 6);
      ctx.fillStyle = `rgba(255,215,128,${blink})`;
      for (let x = x0; x < x1; x += 8) ctx.fillRect(x, y - 1, 4, 2);
    } else {
      const u = Math.min(1, (0.9 - Math.max(0, _holdT)) / 0.35), xe = x0 + (x1 - x0) * u;
      ctx.fillStyle = '#2a3242'; ctx.fillRect(x0, y - 9, xe - x0, 18);
      ctx.fillStyle = '#4a5468'; ctx.fillRect(x0, y - 9, xe - x0, 3); ctx.fillRect(x0, y + 6, xe - x0, 3);
      ctx.fillStyle = _result === 'bad' ? '#ff5566' : '#1aff8c';
      for (let x = x0 + 6; x < xe - 4; x += 12) ctx.fillRect(x, y - 1, 6, 2);
      ctx.fillStyle = '#9aa6ba';
      ctx.fillRect(x0 - 3, y - 12, 4, 24);
      if (u >= 1) ctx.fillRect(x1 - 1, y - 12, 4, 24);
    }
    ctx.restore();
  }

  /** Burns, holes torn open to the dark, and sparks off a severed cable — over a derelict, in her own frame. */
  function _drawWreckDamage(ctx, b, t) {
    let h = 0x5eed;
    const r = () => { h = (Math.imul(h, 1103515245) + 12345) >>> 0; return (h >>> 8) / 16777216; };
    ctx.save();
    for (let i = 0; i < 7; i++) {                                     // scorch
      const x = b.x + b.w * (0.08 + r() * 0.84), y = b.y + b.h * (0.1 + r() * 0.8), rr = 18 + r() * 34;
      const g = ctx.createRadialGradient ? ctx.createRadialGradient(x, y, 0, x, y, rr) : null;
      if (g) { g.addColorStop(0, 'rgba(8,6,4,0.85)'); g.addColorStop(1, 'rgba(8,6,4,0)'); ctx.fillStyle = g; }
      else ctx.fillStyle = 'rgba(8,6,4,0.5)';
      ctx.beginPath(); ctx.arc(x, y, rr, 0, Math.PI * 2); ctx.fill();
    }
    const holes = [];
    for (let i = 0; i < 3; i++) {                                     // holes, jagged, to the dark
      const x = b.x + b.w * (0.15 + r() * 0.7), y = b.y + b.h * (0.15 + r() * 0.7), rr = 10 + r() * 14;
      holes.push([x, y, rr]);
      ctx.beginPath();
      for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2, q = rr * (0.6 + r() * 0.6); k ? ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) : ctx.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
      ctx.closePath(); ctx.fillStyle = '#020305'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,120,40,0.35)'; ctx.lineWidth = 2; ctx.stroke();
    }
    const [sx, sy] = holes[0] ?? [b.x + b.w / 2, b.y + b.h / 2];      // sparks out of the first hole
    if (Math.sin(t * 11) > 0.6) {
      ctx.fillStyle = '#ffe08a';
      for (let k = 0; k < 4; k++) ctx.fillRect(sx + Math.sin(t * 37 + k) * 10, sy + Math.cos(t * 29 + k * 2) * 8, 3, 3);
    }
    ctx.restore();
  }

  function draw(ctx) {
    if (!_open) return;
    _zones = [];
    Renderer.drawBackground?.(0);
    ctx.save();
    const ships = _drawShips(ctx);
    /* the panel: over the gap, not over the whole screen — the ships show (update234) */
    ctx.fillStyle = ships ? 'rgba(5,7,14,0.78)' : 'rgba(5,7,14,0.86)';
    if (ships) {
      ctx.beginPath(); ctx.roundRect(BAR_X - 90, 196, BAR_W + 180, 252, 10); ctx.fill();
      ctx.strokeStyle = '#1e2d4a'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(BAR_X - 90 + 0.5, 196.5, BAR_W + 179, 251, 10); ctx.stroke();
    } else ctx.fillRect(0, 0, 1280, 720);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#4db8ff';
    ctx.font = '24px Orbitron, monospace';
    ctx.fillText(_opts.title || 'DOCKING MANOEUVRE', 640, 232);
    ctx.fillStyle = '#5f7893';
    ctx.font = '12px Share Tech Mono, monospace';
    ctx.fillText('Stop the marker in the green to mate the clamps — '
               + 'CLICK or SPACE  ·  ESC breaks off', 640, 256);

    // Bar
    ctx.fillStyle = '#0a1018';
    ctx.beginPath(); ctx.roundRect(BAR_X, BAR_Y, BAR_W, BAR_H, 4); ctx.fill();
    ctx.strokeStyle = '#1e2d4a'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(BAR_X, BAR_Y, BAR_W, BAR_H, 4); ctx.stroke();

    // Green band, with a brighter core for a perfect lock
    const gx = BAR_X + _green.start * BAR_W, gw = _green.size * BAR_W;
    ctx.fillStyle = 'rgba(26,255,140,0.22)';
    ctx.fillRect(gx, BAR_Y, gw, BAR_H);
    ctx.fillStyle = 'rgba(26,255,140,0.45)';
    ctx.fillRect(gx + gw * 0.375, BAR_Y, gw * 0.25, BAR_H);
    ctx.strokeStyle = '#1aff8c';
    ctx.strokeRect(gx, BAR_Y, gw, BAR_H);

    // Marker
    const px = BAR_X + _pos * BAR_W;
    ctx.fillStyle = _result ? '#c8e8ff' : '#ffd780';
    ctx.fillRect(px - 2, BAR_Y - 8, 4, BAR_H + 16);

    // Outcome
    if (_result) {
      const txt = { perfect: 'CLEAN LOCK', ok: 'CLAMPS HELD',
                    bad: 'HARD DOCK — HULL SCRAPED', auto: 'AUTO-DOCK' }[_result];
      const col = { perfect: '#1aff8c', ok: '#4db8ff',
                    bad: '#ff5566', auto: '#ffb020' }[_result];
      ctx.fillStyle = col;
      ctx.font = '18px Orbitron, monospace';
      ctx.fillText(txt, 640, BAR_Y + 70);
    } else {
      _btn(ctx, 640 - 250, BAR_Y + 60, 150, 34, 'AUTO-DOCK',
           { act: 'auto', col: '#ffb020', sub: 'costs 10 L of He2' });
      _btn(ctx, 640 - 75, BAR_Y + 60, 150, 34, 'LOCK CLAMPS',
           { act: 'lock', col: '#1aff8c' });
      _btn(ctx, 640 + 100, BAR_Y + 60, 150, 34, 'BREAK OFF',
           { act: 'abort', col: '#ff5566' });
    }
    ctx.restore();
  }

  function _btn(ctx, x, y, w, h, label, opts = {}) {
    const { col = '#4db8ff', act = null, sub = null } = opts;
    ctx.save();
    const hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, x, y, w, h);
    ctx.fillStyle = hot ? 'rgba(26,140,255,0.16)' : 'rgba(13,17,32,0.92)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.stroke();
    ctx.fillStyle = col;
    ctx.font = '12px Share Tech Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + (sub ? -1 : 4));
    if (sub) {
      ctx.fillStyle = '#5f7893';
      ctx.font = '9px Share Tech Mono, monospace';
      ctx.fillText(sub, x + w / 2, y + h / 2 + 12);
    }
    ctx.restore();
    if (hot) Audio.hoverCue?.(`d:${act}:${x},${y}`);
    if (act) _zones.push({ x, y, w, h, act });
  }

  return { open, isOpen, update, draw,
           _state: () => ({ pos: _pos, green: { ..._green }, result: _result }),
           _set: (o) => { if (o.pos !== undefined) _pos = o.pos;
                          if (o.green) Object.assign(_green, o.green); },
           _zoneFor: (act) => _zones.find(z => z.act === act) || null,
           _opts: () => _opts };
})();

/** What a docking result is worth. */
const DOCK_OUTCOMES = {
  perfect: { bonusSeconds: 15, hullDamage: 0, fuel: 0,
             message: 'Clean lock — the clamps bit first time. Extra time aboard.' },
  ok:      { bonusSeconds: 0,  hullDamage: 0, fuel: 0,
             message: 'Clamps held.' },
  bad:     { bonusSeconds: -8, hullDamage: 2, fuel: 0,
             message: 'Hard dock — you scraped the hull coming in.' },
  auto:    { bonusSeconds: 0,  hullDamage: 0, fuel: 1,
             message: 'Auto-dock burned 1 He2 on the approach.' },
};

/* ── The derelict itself ─────────────────────────────────── */

/* update95: jj's four one-gun enemy hulls drift dead too. */
const DERELICT_LAYOUTS = ['enemy_frigate', 'enemy_gunship', 'enemy_raider',
                          'enemy_ra', 'enemy_khnum', 'enemy_hathor', 'enemy_montu'];

/**
 * Build a ship that has clearly been dead for a while: hull holed,
 * systems wrecked, no guns, no power. It is still a normal Ship, so
 * boarding, oxygen, fires and melee all work on it unchanged.
 */
function makeDerelict(sector = 1, worldX = 850, worldY = 120, seedKey = null) {
  const key = seedKey || Utils.pick(DERELICT_LAYOUTS);
  const ship = new Ship(key, false, worldX, worldY);
  ship.isDerelict = true;

  // Dead in the water. EVERY system is off, and nearly all of them are
  // wrecked outright — a derelict is not a ship with the lights down,
  // it is a ship that stopped.
  ship.weapons = [];
  ship.hull = Math.max(1, Math.round(ship.hullMax * Utils.randFloat(0.20, 0.50)));
  ship.systems.forEach(sys => {
    sys.power = 0;
    sys.desiredPower = 0;
    if (sys.type === 'oxygen' || sys.type === 'reactor' || sys.type === 'engines') return;   // below
    sys.damagedLevels = sys.level;             // shot out, all of it
  });

  /* HALF A REACTOR, THE AIR, ONE LEVEL OF ENGINES (update90a).
   *
   * update39 gave a wreck a single emergency unit and let life support
   * have it — and update90 then had to let its lifts run on nothing,
   * since there was nothing left over, which made a wreck the one place
   * where the lift rule did not hold. The player, 01.10: a wreck need
   * not be wrecked in every module — "reaktor w połowie działający,
   * zawsze moduł O2 i 1 lev działający silników, aby grawitacja działała;
   * winda te same zasady".
   *
   * So: half the reactor's levels are shot out (repairable, like any
   * module); life support keeps one working level, powered; the engines
   * keep one, powered (they will carry the gravity, update92); whatever
   * is left over runs the lifts, left first, by the ordinary rule
   * (Ship._powerLifts). Everything else is still shot out.
   */
  const reactorSys = ship.systems.find(sy => sy.type === 'reactor');
  if (ship.reactor) {
    ship.reactor.offline = false;
    ship.reactor.penalty = 0;
    const half = Math.floor(ship.reactor.capacity / 2);
    if (reactorSys) reactorSys.damagedLevels = half;
    else ship.reactor.penalty = half;
  }

  const o2 = ship.getSystem('oxygen');
  ship.o2Alive = true;
  if (o2) {
    o2.damagedLevels = Math.max(0, o2.level - 1);
    o2.power = 1;
    o2.desiredPower = 1;
  }

  const eng = ship.getSystem('engines');
  if (eng) {
    eng.damagedLevels = Math.max(0, eng.level - 1);
    eng.power = 1;
    eng.desiredPower = 1;
  }

  return ship;
}

/* WRECKS DO NOT BURN (update39).
 *
 * `igniteDerelict` used to light 1-3 fires in 45% of hulks. It is gone,
 * not disabled: a wreck has been cold for years, there is one unit of
 * power aboard and it runs the scrubbers, and a fire in a boarding
 * action fought against a clock only ever meant "turn round and go
 * home". The nests are what a wreck is FOR. If fires ever come back,
 * they need a reason to have stayed lit. */

/** Hard ceiling on nests per wreck — one per room, never more than 4. */
const MAX_DERELICT_NESTS = 4;

/** How many spiders are nesting in a sector-N wreck: 1 to 4. */
function derelictSpiderCount(sector = 1) {
  // Was 1..6. Six sacs in a small hulk meant rooms had to double up,
  // and a boarding party of three could not clear them before the air
  // ran out.
  // randIn, not randInt: randInt(0, 1) is always 0, so the ±1 variance
  // never happened and every sector-1 wreck held exactly one nest.
  return Utils.clamp(1 + Math.floor(sector / 2) + Utils.randIn(0, 1),
                     1, MAX_DERELICT_NESTS);
}

/**
 * Put the nest into a derelict — as EGG SACS, not as roaming spiders.
 *
 * A wreck should look dead when you dock. The sacs sit in the ducts
 * doing nothing; they split open once your boarding party is aboard
 * (see Ship._hatchTick), which is the moment the place stops being a
 * salvage job and becomes a gauntlet.
 */
/* RATS INSTEAD OF SPIDERS (update89, item 3). About one wreck in three
 * has been taken over by moon rats rather than a spider nest: grown
 * rats in the ducts, hungry, living off what was aboard — which is why
 * such a hold is leaner (see makeWreckGrid's `lean`). They follow the
 * same rules as on the player's own ship: an adult drops on a man under
 * it or chews, a breeding rat shorts a loom, nobody sees them until
 * somebody stands in the room. */
const RAT_WRECK_SHARE = 0.35;

/* ── A SURVIVOR ON THE WRECK (update90b) ─────────────────────
 *
 * The player, 01.10: on about one wreck in ten a hand is still alive,
 * down and lying in one of the compartments. Carry him to the docking
 * hatch and he comes aboard and signs on — and he is worth the trouble:
 * he always has one skill MASTERED (3 of 3), which is what a commander's
 * specialisation is made of. Bandaged: he has lasted this long, he does
 * not bleed out now. Left behind when the hulk is done, he is lost. */
const WRECK_SURVIVOR_SHARE = 0.10;

function makeSurvivor() {
  const keys = Object.keys(SKILL_DEFS);
  const spec = Utils.pick(keys);
  const other = Utils.pick(keys.filter(k => k !== spec));
  const skills = {
    [spec]:  { level: MAX_SKILL_LEVEL, xp: 0 },
    [other]: { level: Utils.randIn(1, 2), xp: 0 },
  };
  const c = new CrewMember({ name: pickUniqueName(CREW_NAMES, CrewMember.namesInPlay()), isPlayer: true, skills });
  c.state = 'injured';
  c.hp = Math.max(1, Math.round(c.maxHp * 0.2));
  c._bandaged = true;
  c._survivor = true;
  c._waypoints = [];
  c.task = TASK.IDLE;
  return c;
}

/** Lay a survivor in a compartment of `ship` other than `avoidId`. */
function placeSurvivor(ship, avoidId = null) {
  const rooms = ship.rooms.filter(r => r.id !== avoidId);
  const room = Utils.pick(rooms.length ? rooms : ship.rooms);
  if (!room) return null;
  const c = makeSurvivor();
  c.roomId = room.id; c.homeRoomId = room.id; c.inRoom = true;
  c.x = room.cx + Utils.randFloat(-14, 14);
  c.y = ship.floorWalkY(room.floor, room.cy);
  ship.addCrew(c, true);
  return c;
}

/** Which infestation a sector-N wreck gets: 'spider' or 'rat'. */
function derelictNestKind() {
  return Math.random() < RAT_WRECK_SHARE ? 'rat' : 'spider';
}

/** How many rats hold a sector-N wreck: one more than the spider count. */
function derelictRatCount(sector = 1) {
  return Utils.clamp(derelictSpiderCount(sector) + 1, 2, MAX_DERELICT_NESTS + 1);
}

function populateDerelict(ship, sector = 1, kind = 'spider') {
  /* ONE SAC PER ROOM (update38).
   *
   * The old placement was `rooms[i % rooms.length]` over the rooms in
   * hull order: the same room every time for a single sac, and the
   * same room TWICE the moment the count passed the room count. The
   * player found two wrecks running with their one egg in the same
   * module and read it, correctly, as the nest never moving.
   *
   * Shuffle the rooms, take one each, and let the room count cap the
   * nest count — a wreck can never hold more sacs than it has rooms. */
  const withSystems = ship.rooms.filter(r => r.system);
  const rooms = Utils.shuffle((withSystems.length ? withSystems : ship.rooms).slice());
  if (!rooms.length) return [];
  ship.nestKind = kind;
  if (kind === 'rat') {
    const n = Math.min(derelictRatCount(sector), rooms.length);
    return rooms.slice(0, n).map(room => ship.addPest(new Pest({
      kind: 'rat', roomId: room.id,
      x: room.cx + Utils.randFloat(-16, 16),
      level: Utils.randIn(2, 3),                  // breeding stock and grown
      fullness: Utils.randFloat(10, 30),          // the wreck has been picked clean
    })));
  }
  const want    = Math.min(derelictSpiderCount(sector), MAX_DERELICT_NESTS, rooms.length);
  const tough   = Math.min(3, Math.floor(sector / 2));
  /* AND NOW AND THEN THE BROOD MOTHER (update287, pests.js BROOD): awake, on the deck of a module, hunting. */
  if (typeof BROOD !== 'undefined' && sector >= BROOD.FROM && Math.random() < BROOD.CHANCE) {
    const lair = rooms[rooms.length - 1];
    ship.addPest(new Pest({ kind: 'spider', big: true, tough, roomId: lair.id, x: lair.cx }));
  }
  /* IN THE DUCTS, LIKE EVERY OTHER SPIDER (update84). The sac hangs in
     the duct over its compartment rather than on the deck — the same
     rule as aboard your own ship, and one code path for both. */
  return rooms.slice(0, want).map((room, i) => ship.addPest(new Pest({
    kind: 'spider', tough, roomId: room.id,
    x: room.cx + Utils.randFloat(-16, 16),
    // Dormant, with a stagger so they do not all burst in one frame.
    dormant: true,
    // Nobody knows it is there until somebody walks into the room under
    // it — Ship._hatchTick flips `revealed` the moment they do.
    revealed: false,
    hatchT: 2.5 + i * 1.8 + Utils.randFloat(0, 1.5),
  })));
}

if (typeof window !== 'undefined') {
  window.DockingGame   = DockingGame;
  window.DOCK_OUTCOMES = DOCK_OUTCOMES;
  window.makeDerelict  = makeDerelict;
  window.DERELICT_LAYOUTS = DERELICT_LAYOUTS;   // update95: the tests read the list
  window.populateDerelict = populateDerelict;
  window.derelictSpiderCount = derelictSpiderCount;
  window.derelictRatCount    = derelictRatCount;
  window.derelictNestKind    = derelictNestKind;
  window.RAT_WRECK_SHARE     = RAT_WRECK_SHARE;
  window.MAX_DERELICT_NESTS  = MAX_DERELICT_NESTS;
}
