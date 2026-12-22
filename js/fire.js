/* ============================================================
   MOON WARS — fire.js
   Per-room fire simulation.
   Fires spread to adjacent rooms, damage systems and crew,
   and consume oxygen. Crew can suppress fires.
   ============================================================ */

'use strict';

/* SLOWER FIRE (update87). The player: "ogień za szybko się rozprzestrzenia
   i za szybko robi obrażenia". Every clock here is stretched by about
   two thirds, and the spread roll is a little less sure: a fire is still
   a crisis, but one there is time to answer. The old values are kept in
   the comments so the change is one read away. */
const FIRE_DEFS = {
  /* FASTER (update186, jj 31.10: "ogień powinien rozchodzić się szybciej,
     szczególnie jak są drzwi otwarte"). */
  SPREAD_TIME:    11.0,  // seconds of burning before a spread attempt   (was 20)
  SPREAD_CHANCE:  0.6,   // probability per spread attempt               (was 0.45)
  GROW_TIME:      10.0,  // unfought fires grow +1 intensity this often  (was 15)
  /* THROUGH AN OPEN DOOR it goes without waiting for the duct, sooner and
     surer, from a fire of any size (update186). */
  OPEN_DOOR_TIME:   6.0,
  OPEN_DOOR_CHANCE: 0.7,
  DAMAGE_RATE:    0.3,   // system hp/sec damage per fire                (was 0.5)
  CREW_DAMAGE:    1.8,   // hp/sec crew take inside burning room         (was 3)
  SUPPRESS_RATE:  0.45,  // intensity reduced per second (per crew fighting) — update374 (jj 22.12: „ogień za szybko się gasi”): half of update291's 0.9
  O2_DRAIN:       0.03,  // extra O2 drain per fire per second
  MAX_INTENSITY:  3,     // fire intensity levels (1=small, 2=medium, 3=large)
  STARVED_O2:     0.40,  // below this much air the flame burns blue (update97)
  HULL_BURN_TIME: 10.0,  // burning ship loses 1 hull this often         (was 6)
  /* A SHUT DOOR IS WORTH SOMETHING NOW (update42).
     Fire used to jump to ANY adjacent room regardless of doors, so
     sealing a burning module did nothing at all and every door button
     was decoration in a fire. Heat still crosses a cold bulkhead — the
     player asked for that explicitly — but at a fraction of the rate,
     which is what makes an armoured door a real upgrade later. */
  CLOSED_DOOR_FACTOR: 0.2,
  /* THE DUCT IS THE ROUTE (update85, U11). A burning module sets its
     ceiling duct alight after this long, and the duct is what carries
     the fire on: the spread below only happens once it is lit. The
     duct has no fire of its own — the player's call, "tylko
     pośrednik" — so it burns exactly while the module under it does,
     and not at all once its own air is gone. */
  DUCT_CATCH:     4.0,
  /** A duct with less air than this will not burn. */
  DUCT_MIN_AIR:   0.08,
  /* A MODULE BURNS IN FOUR PARTS (update291, jj 3.12: „ogień w modułach za duży trochę — podzieliłbym na 4 części, poziome;
     jak ogień wybucha, to w jednym z 4 miejsc najbliżej trafienia i najpierw się rozchodzi po bokach — jedno miejsce obok,
     następnie i następnie, aż 4 wypełni; wtedy dopiero zaczyna się rozchodzić na następne moduły; gaszenie po kolei,
     pojedynczo, sporo szybsze niż rozprzestrzenianie się po module"). Each part is one Fire; a small flame each. */
  CELLS:          4,     // parts of a module, side by side
  CELL_SPREAD:    7.0,   // s a burning part takes to set the part beside it alight
  CELL_MAX:       2,     // a part burns up to this (it was 3 for the whole room)
  CELL_DAMAGE:    0.55,  // a part's share of DAMAGE_RATE — four parts at 1 do about what one old fire at 2 did
  FLAME_SCALE:    0.7,   // a part's flame, of the old one
};

let _nextFireId = 1;

class Fire {
  /**
   * @param {string} roomId  - room the fire is in
   * @param {number} x       - world x
   * @param {number} y       - world y
   */
  constructor(roomId, x, y) {
    this.id        = _nextFireId++;
    this.roomId    = roomId;
    this.x         = x;
    this.y         = y;
    this.intensity = 1;       // 1–CELL_MAX (update291: one part of the module)
    this.cell      = null;    // which of the module's CELLS it burns in, set on its first frame (update291)
    this._cellT    = 0;       // toward lighting the part beside it
    this.out       = false;
    this._spreadTimer  = 0;
    this._particleTimer = new Utils.Interval(0.08);
  }

  /**
   * @param {number} dt
   * @param {object} room        - room object with system ref
   * @param {Array}  crewInRoom  - crew members in this room
   */
  update(dt, room, crewInRoom = []) {
    if (this.out) return;
    this.age = (this.age ?? 0) + dt;

    // Damage system in room — a part's share (update291)
    if (room.system) {
      room.system.takeDamage(FIRE_DEFS.DAMAGE_RATE * FIRE_DEFS.CELL_DAMAGE * this.intensity * dt);
    }

    // Damage crew inside — the man standing in THIS part (update291); a fire with no part yet burns the room
    crewInRoom.forEach(c => {
      if (c.dying) return;
      if (this.cell != null && FireManager.cellOf(room, c.x) !== this.cell) return;
      c.takeDamage(FIRE_DEFS.CREW_DAMAGE * dt, 'fire');
    });

    // Spread timer
    this._spreadTimer += dt;

    // Unfought fires GROW: +1 intensity every GROW_TIME seconds.
    // Crew suppression outpaces growth, so fighting it still wins.
    this._growTimer = (this._growTimer ?? 0) + dt;
    if (this._growTimer >= FIRE_DEFS.GROW_TIME) {
      this._growTimer = 0;
      if (this.intensity < FIRE_DEFS.CELL_MAX) this.grow();
    }

    // Particle emission — a ball of flame in zero-G (update91), nothing rises.
    // (With gravity and the pixel flame loaded the flame draws its own licks, sparks and smoke — update286.)
    if (this._particleTimer.tick(dt) && !(!this.zeroG && this.pixName())) {
      if (this.zeroG && Particles.fireParticlesZeroG) {
        Particles.fireParticlesZeroG(this.x, this.y - 6, this.intensity, !!this.starved);
      } else {
        Particles.fireParticles(
          this.x + Utils.randFloat(-12, 12),
          this.y + Utils.randFloat(-8, 8),
          !!this.starved
        );
        if (this.intensity >= 2) Particles.smokeTrail(this.x, this.y - 16);
      }
    }
  }

  /** Crew firefighting — reduce intensity */
  /**
   * Crew firefighting — reduce intensity.
   *
   * `by` is who is holding the extinguisher (update71). `Breach.repair`
   * has always taken the man doing the work; this one did not, so the
   * moment a fire went out there was nothing to say WHOSE fire it was
   * — and a side objective about beating fires would have counted the
   * enemy putting out his own.
   */
  suppress(amount, by = null) {
    this.intensity = Math.max(0, this.intensity - amount * FIRE_DEFS.SUPPRESS_RATE);
    if (this.intensity <= 0) {
      this.out = true;
      Audio.sfx.fireStart();
    }
  }

  get spreadReady() {
    return this._spreadTimer >= FIRE_DEFS.SPREAD_TIME && this.intensity >= 2;
  }
  /** Ready to go through an open doorway (update186): sooner, any size. */
  get doorReady() {
    return this._spreadTimer >= FIRE_DEFS.OPEN_DOOR_TIME && this.intensity >= 1;
  }

  resetSpreadTimer() { this._spreadTimer = 0; }

  /** Grow intensity (up to max) */
  grow() {
    this.intensity = Math.min(FIRE_DEFS.CELL_MAX, this.intensity + 1);
  }

  /** The pixel flame this fire is drawn with (update286): orange, or blue once starved of air — null when its sheet
   *  is not loaded (the code's glow and particles stand, as before). */
  pixName() {
    if (typeof PixFX === 'undefined') return null;
    const name = this.starved ? 'fire_blue' : 'fire';
    return PixFX.ready(name) ? name : null;
  }
  /** Where the flames stand: one per point of intensity, side by side on the deck, each out of step (update286). */
  flameSpots(room) {
    /* ONE PART, ONE OR TWO SMALL FLAMES (update291): the part's middle, two side by side when it has grown */
    const n = Math.max(1, Math.min(2, Math.ceil(this.intensity)));
    const deck = room ? (room.floorTop ?? room.y) + (room.floorH ?? room.h) - 2 : this.y + 18;
    const span = room ? room.w / FIRE_DEFS.CELLS : 40;
    const lo = room ? room.x + 8 : -Infinity, hi = room ? room.x + room.w - 8 : Infinity;
    const cx = Math.max(lo, Math.min(hi, this.x));
    const OFF = [[0], [-span * 0.18, span * 0.18]][n - 1];
    return OFF.map((dx, i) => ({ x: cx + dx, y: deck, phase: (this.id * 0.37 + i * 0.41) % 1, small: n === 2 && i === 1 }));
  }

  draw(ctx, room = null) {
    if (this.out) return;
    /* A FIRE ON THE DECK, IN PIXELS (update286, jj 2.12: „ogień w pomieszczeniach"): licking tongues standing on the
       plates, white at the root, red at the tips, sparks and a curl of smoke — one flame per point of intensity. In
       zero-G it stays the ball below. */
    const pix = !this.zeroG && this.pixName();
    if (pix) {
      const D = PixFX.duration(pix), age = this.age ?? 0;
      for (const s of this.flameSpots(room)) {
        PixFX.drawAt(ctx, pix, age + s.phase * D, s.x, s.y, { alpha: s.small ? 0.85 : 1, scale: FIRE_DEFS.FLAME_SCALE * (s.small ? 0.85 : 1) });
      }
      return;
    }
    /* ZERO-G FLAME (update91): the same fire, drawn as a pulsing sphere —
       with no "up" there is no plume. Gravity back, it is drawn as before.
       A visual state of this object only; nothing is created or destroyed. */
    if (this.zeroG) {
      const t = (this.age ?? 0);
      const r = (7 + this.intensity * 4) * (1 + 0.12 * Math.sin(t * 7));
      const cy = this.y - 6;
      const g = ctx.createRadialGradient(this.x, cy, 0, this.x, cy, r);
      const sv = !!this.starved;
      g.addColorStop(0,    sv ? `rgba(200,225,255,${0.45 * this.intensity})` : `rgba(255,240,180,${0.45 * this.intensity})`);
      g.addColorStop(0.45, sv ? `rgba(80,150,255,${0.35 * this.intensity})`  : `rgba(255,140,40,${0.35 * this.intensity})`);
      g.addColorStop(1,    sv ? 'rgba(40,90,255,0)' : 'rgba(255,60,10,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(this.x, cy, r, 0, Math.PI * 2); ctx.fill();
      return;
    }
    // Fires are drawn via particle system; this draws a static indicator — a part's, smaller (update291)
    const r = 5 + this.intensity * 3;
    const g = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, r);
    g.addColorStop(0,   this.starved ? `rgba(150,200,255,${0.3 * this.intensity})` : `rgba(255,200,50,${0.3 * this.intensity})`);
    g.addColorStop(0.5, this.starved ? `rgba(60,130,255,${0.2 * this.intensity})`  : `rgba(255,80,10,${0.2 * this.intensity})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(this.x - r, this.y - r, r*2, r*2);
  }
}

// ── Fire manager ──────────────────────────────────────────

class FireManager {
  constructor() {
    this._fires = [];
  }

  /** Which of the module's parts an x is in (update291): 0 at its left wall … CELLS−1 at its right. */
  static cellOf(room, x) {
    const n = FIRE_DEFS.CELLS;
    if (!room || !(room.w > 0)) return 0;
    return Math.max(0, Math.min(n - 1, Math.floor((x - room.x) / room.w * n)));
  }
  /** The middle of a part, and the deck under it. */
  static cellSpot(room, cell) {
    const n = FIRE_DEFS.CELLS;
    return { x: room.x + room.w * (cell + 0.5) / n, y: room.cy };
  }
  /** The parts of this module on fire (update291). */
  cellsBurning(roomId) { return new Set(this._fires.filter(f => !f.out && f.roomId === roomId && f.cell != null).map(f => f.cell)); }
  /** All four parts alight: only now does it go on to the next module. */
  roomFull(roomId) { return this.cellsBurning(roomId).size >= FIRE_DEFS.CELLS; }

  get fires() { return this._fires; }

  /** Start a fire in a room. Refused (null) while `noIgniteT` runs —
   *  Absolute Zero IV's five seconds with no new fire (update101). */
  start(roomId, x, y) {
    if ((this.noIgniteT ?? 0) > 0) return null;
    if (this.held?.()) return null;              // not yet — chapter 3 (update297/298, js/story.js 'hazards')
    // Don't stack fires too close together — one fire a part (update291: the same part grows)
    const existing = this._fires.find(f =>
      !f.out && f.roomId === roomId && (this._room && f.cell != null
        ? f.cell === FireManager.cellOf(this._room(roomId), x) : Utils.dist(f.x, f.y, x, y) < 32)
    );
    if (existing) {
      existing.grow();
      Audio.sfx.fireStart();
      return existing;
    }

    const fire = new Fire(roomId, x, y);
    this._fires.push(fire);
    Audio.sfx.fireStart();
    return fire;
  }

  update(dt, ship) {
    if (this.noIgniteT > 0) this.noIgniteT = Math.max(0, this.noIgniteT - dt);
    this._room = (id) => ship.getRoomById(id);
    /* EVERY FIRE IN ITS PART (update291): a new one takes the part nearest where it started; two in one part are one */
    this._fires.forEach(f => {
      if (f.out || f.cell != null) return;
      const room = ship.getRoomById(f.roomId);
      if (!room) return;
      f.cell = FireManager.cellOf(room, f.x);
      const twin = this._fires.find(g => g !== f && !g.out && g.roomId === f.roomId && g.cell === f.cell);
      if (twin) { twin.grow(); f.out = true; return; }
      const s = FireManager.cellSpot(room, f.cell); f.x = s.x; f.y = s.y;
    });
    const activeFires = this._fires.filter(f => !f.out);

    activeFires.forEach(fire => {
      const room     = ship.getRoomById(fire.roomId);
      if (!room) { fire.out = true; return; }

      // FTL rule: fire needs oxygen — venting a room extinguishes it
      const ro = ship.oxygen.getRoom(fire.roomId);
      /* …and before it goes out, it goes BLUE (update97): below
         FIRE_DEFS.STARVED_O2 of air the flame is drawn starved. */
      fire.starved = !!ro && ro.level < FIRE_DEFS.STARVED_O2;
      if (ro && ro.level < 0.08) {
        fire.suppress(dt * 3);   // suffocates rapidly in vacuum
        if (fire.out) return;
      }

      // `inRoom` (update42): somebody standing in the elevator trunk
      // kept the stale roomId of the module he had left, and burned
      // for it from the far side of a wall.
      const crewInRoom = ship.crew.filter(c =>
        c.roomId === fire.roomId && !c.dead && c.inRoom !== false
      );

      fire.zeroG = !!ship.zeroG;             // visual state only (update91)
      fire.update(dt, room, crewInRoom);

      /* ALONG THE MODULE FIRST (update291): a burning part sets the part beside it alight — one, then the next — on
         its own clock (CELL_SPREAD; a fifth of it in zero-G, as across the ducts) */
      if (fire.cell != null) {
        const zgc = (ship.zeroG && typeof GRAVITY_CONFIG !== 'undefined') ? GRAVITY_CONFIG.fireSpreadMultiplier : 1;
        fire._cellT += dt * zgc;
        if (fire._cellT >= FIRE_DEFS.CELL_SPREAD) {
          const lit = this.cellsBurning(fire.roomId);
          const free = [fire.cell - 1, fire.cell + 1].filter(c => c >= 0 && c < FIRE_DEFS.CELLS && !lit.has(c));
          if (free.length && (this.noIgniteT ?? 0) <= 0) {
            fire._cellT = 0;
            const c = Utils.pick(free), s = FireManager.cellSpot(room, c);
            const nf = new Fire(fire.roomId, s.x, s.y); nf.cell = c;
            this._fires.push(nf);
          } else fire._cellT = FIRE_DEFS.CELL_SPREAD;                  // nothing beside it to take: it waits
        }
      }
      /* …AND ONLY A WHOLE MODULE ALIGHT GOES ON (update291): one roll a module, by its first part */
      const full = fire.cell == null || this.roomFull(fire.roomId);
      const leader = this._fires.find(g => !g.out && g.roomId === fire.roomId) === fire;
      if (!full || !leader) return;

      /* Fire spread — burning long enough tries the neighbours on this
         floor. Each way through is rolled on its OWN merits: an open
         door at the full SPREAD_CHANCE, a shut one at a fifth of it.
         Venting the room to vacuum still kills the fire outright. */
      const viaDuct = fire.spreadReady && this.ductBurning(ship, fire.roomId);
      const allWays = (viaDuct || fire.doorReady) ? (ship.adjacentThermal
          ? ship.adjacentThermal(fire.roomId)
          : (ship.getRoomById(fire.roomId)?.adjacent ?? [])
              .map(id => ({ room: ship.getRoomById(id), open: true }))
              .filter(w => w.room)) : [];
      /* THE OPEN DOOR WAY (update186): before the duct has caught, a fire
         goes through any open doorway on its own clock. */
      const viaDoor = !viaDuct && fire.doorReady && allWays.some(w => w.open);
      if (viaDuct || viaDoor) {
        fire.resetSpreadTimer();
        const ways = viaDuct ? allWays : allWays.filter(w => w.open);
        // Zero-G: a fifth of the spread (update91, GRAVITY_CONFIG).
        const zg = (ship.zeroG && typeof GRAVITY_CONFIG !== 'undefined')
          ? GRAVITY_CONFIG.fireSpreadMultiplier : 1;
        const lit = ways.filter(w => Math.random() <
          (viaDoor ? FIRE_DEFS.OPEN_DOOR_CHANCE
                   : FIRE_DEFS.SPREAD_CHANCE * (w.open ? 1 : FIRE_DEFS.CLOSED_DOOR_FACTOR)) * zg);
        if (lit.length > 0) {
          const way = Utils.pick(lit);
          /* into the next module at the part nearest this one (update291) */
          const near = way.room.cx < room.cx ? way.room.x + way.room.w - 4 : way.room.cx > room.cx ? way.room.x + 4 : way.room.cx;
          this.start(way.room.id, near, way.room.cy);
          if (ship.isPlayer && typeof UI !== 'undefined') {
            UI.notify(way.open ? 'FIRE SPREADING!'
                               : 'Fire burned THROUGH a sealed door!', 'alert');
          }
        }
      }
    });

    // A burning ship slowly cooks its own hull: −1 HP every few
    // seconds for as long as ANY fire is alive aboard.
    if (activeFires.length > 0) {
      this._hullBurnTimer = (this._hullBurnTimer ?? 0) + dt;
      if (this._hullBurnTimer >= FIRE_DEFS.HULL_BURN_TIME) {
        this._hullBurnTimer = 0;
        ship.hull = Math.max(0, ship.hull - 1);
        const f = activeFires[0];
        Particles.floatText(f.x, f.y - 16, '-1 HULL', '#ff7c20', 12);
        if (ship.isPlayer && typeof UI !== 'undefined') {
          UI.notify('Fire is burning through the hull!', 'warn');
        }
      }
    } else {
      this._hullBurnTimer = 0;
    }

    // Clean up dead fires
    this._fires = this._fires.filter(f => !f.out);
  }

  getFiresInRoom(roomId) {
    return this._fires.filter(f => !f.out && f.roomId === roomId);
  }

  hasFireInRoom(roomId) {
    return this._fires.some(f => !f.out && f.roomId === roomId);
  }

  /** Is the duct over this room alight? See FIRE_DEFS.DUCT_CATCH. */
  ductBurning(ship, roomId) {
    const ro = ship?.oxygen?.getRoom?.(roomId);
    if (ro && (ro.duct ?? 1) < FIRE_DEFS.DUCT_MIN_AIR) return false;
    return this._fires.some(f => !f.out && f.roomId === roomId &&
                                 (f.age ?? 0) >= FIRE_DEFS.DUCT_CATCH);
  }

  /** Is the fire in this duct short of air — burning blue (update189)?
   *  The duct's own air, or the room under it starved. */
  ductStarved(ship, roomId) {
    const ro = ship?.oxygen?.getRoom?.(roomId);
    if (!ro) return false;
    return (ro.duct ?? ro.level ?? 1) < FIRE_DEFS.STARVED_O2 || (ro.level ?? 1) < FIRE_DEFS.STARVED_O2;
  }

  draw(ctx, ship = null) {
    this._fires.forEach(f => f.draw(ctx, ship?.getRoomById?.(f.roomId) ?? null));   // its room: the flames stand on its deck (update286)
  }

  clear() { this._fires = []; }
}
