/* ============================================================
   MOON WARS — elevator.js
   Multi-floor ship elevator system.
   Crew use elevators to move between floors.
   Elevators can be damaged and repaired.
   ============================================================ */

'use strict';

/* ── THE DRAWN PARTS (update226, GPT v15; jj 10.11: „dodaję plik drzwi i wind”) ─────────────────────────────
   The duct under every deck, the lift trunk and its cabin, per yard — Terra from GPT v15 (tools/cut_v15.py),
   Aquarius from the v16 set (update227, tools/cut_v16.py); x4 the game's size. Measured in GAME pixels:
     shaft.<yard>: the plain trunk repeated down the shaft (trunkH), the deck's landing (landH tall, its top
       landTop from the deck — the top of the landing plate, which is the door's bottom). `deck: true` (v16):
       the trunk picture is one whole DECK (30 x 70: the trunk, its landing at the modules' floor, the duct's
       level) — stacked deck on deck from the decks themselves, no separate landing;
     cabin.<yard>: w wide; the doors' height — or `h` high with `platform: true` (v16, jj: „wstaw tę drugą" —
       the open platform): it rides with its bottom `drop` under the modules' floor line, the crew stand on it.
   (update227: the drawn doors are out — jj: „lipa".)
   `ends: true` (update236, Terra drawn in layers): the trunk's top deck is `shaft_top_<yard>` (the hoist) and its
   bottom deck `shaft_bottom_<yard>` (the buffers), when those files are there.
   No file for that yard (Pegasus, Phoenix, a missing picture): drawn in code as before. */
const PART_ART = {
  shaft: {
    terra:    { trunkH: 70, deck: true, ends: true },     // update236: one deck a picture, with its own top and bottom
    aquarius: { trunkH: 70, deck: true },
    phoenix:  { trunkH: 70, deck: true, ends: true },     // update304: Terra's, repainted (tools/phoenix_v303/from_terra.py)
  },
  cabin: {
    terra:    { w: 30, h: 40, platform: true, drop: 4 },  // update236: the open cage, its floor on the modules' floor
    aquarius: { w: 28, h: 11.87, platform: true, drop: 7 },   // update387: its grating level with the modules' floor (it hung 5 over it)
    phoenix:  { w: 30, h: 40, platform: true, drop: 4 },  // update304: Terra's cage, repainted
  },
};

/** A drawn part, when its file is there (update226): `name_yard`, or null. */
/* WHOSE DECKS ARE BEING DRAWN (update394): a port's inside is Terra's painting in steel, lit in the colour of the house that built it.
   StationScene sets the house for the time it draws the station; every picture of a deck passes through `deckPic`. */
let _deckHouse = null;
function deckHouse(k = null) { _deckHouse = k && k !== 'terra' ? k : null; }
function deckGlow() { return _deckHouse && typeof UIKit !== 'undefined' && UIKit.HOUSE_PAINT?.on !== false ? UIKit.DECK_STEEL?.[_deckHouse]?.glow ?? null : null; }
function deckPic(img, name) { return _deckHouse && img && typeof UIKit !== 'undefined' && UIKit.deckPaint ? UIKit.deckPaint(img, _deckHouse, name) : img; }
function partArt(name, yard) {
  if (!yard || typeof Assets === 'undefined' || !Assets.source) return null;
  const n = name + '_' + yard;
  if (Assets.source(n) !== 'file') return null;
  const img = Assets.get(n);
  return img && img.width ? deckPic(img, n) : null;
}

/** Draw a part smoothly (it is x4 and goes in small). */
function drawPart(ctx, img, x, y, w, h, sx, sy, sw, sh) {
  const sm = ctx.imageSmoothingEnabled, q = ctx.imageSmoothingQuality;
  ctx.imageSmoothingEnabled = true;
  try { ctx.imageSmoothingQuality = 'high'; } catch (e) { /* older engines */ }
  if (sw != null) ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  else ctx.drawImage(img, x, y, w, h);
  ctx.imageSmoothingEnabled = sm;
  if (q) { try { ctx.imageSmoothingQuality = q; } catch (e) { /* ignore */ } }
}

class ElevatorShaft {
  /** Cabin speed, px/s. 55 since update87 (was 80) — the player: "zmniejsz
   *  prędkość wind". A deck is 70 px, so a ride is about 1.3 s a deck. */
  static get CABIN_SPEED() { return 55; }

  /**
   * @param {string}   id       - unique shaft id
   * @param {number}   x        - world x position
   * @param {number[]} floorYs  - world Y for each floor [bottom, top, ...]
   */
  constructor(id, x, floorYs) {
    this.id       = id;
    this.x        = x;
    this.floorYs  = floorYs;             // one per floor
    this.topY     = Math.min(...floorYs);
    this.bottomY  = Math.max(...floorYs);
    this.height   = this.bottomY - this.topY;

    // State
    this.damaged     = false;
    /* POWER (update90, pkt 10). A lift runs on a unit of the reactor's
       SPARE power — what the modules have not taken. Ship._powerLifts
       sets this every frame, counting from the LEFT: the leftmost shaft
       is lit first. Dark, nobody gets on, the cabin cannot be called,
       and a cabin under way stops where it is (update90a). */
    this.powered     = true;
    this.hp          = 50;
    this.maxHp       = 50;
    this._cabinY     = floorYs[0];       // visual cabin position
    this._cabinFloor = 0;
    this._moving     = false;
    this._targetY    = this._cabinY;

    // Passenger transport — the cabin owns the ride
    this.passenger   = null;

    // ── Two different lines, and they are NOT the same ──
    // `floorYs` is the crew WALK line of each deck (room.y + h*0.65) —
    // it is what pathing, boarding and exiting are all measured from,
    // and it must not move. The DOORS beside the shaft hang on the
    // deck's mid-line (room.y + h*0.5), a dozen pixels higher. Drawing
    // the landing plates and the cabin on the walk line is what made
    // the whole shaft sit visibly lower than the doors it serves.
    //
    // So: logic keeps the walk line, DRAWING uses the door line. Ship
    // fills this in via setDoorYs() right after building the shaft.
    this.doorYs = null;
    this._pairs = null;

    // The hull the trunk is bolted into, so the shaft can run the full
    // height of the ship instead of a hand-tuned guess. The old
    // `topY - 50 / height + 77` was measured off the 80px decks of the
    // frigate; on the 60px decks of the boss station it hung out of the
    // top of the hull entirely.
    this.extentTop = null;
    this.extentBottom = null;
  }

  /** Tell the shaft how far the hull runs, top and bottom. */
  setExtent(top, bottom) {
    if (!isFinite(top) || !isFinite(bottom) || bottom <= top) return false;
    this.extentTop = top; this.extentBottom = bottom;
    return true;
  }

  /**
   * Tell the shaft where its doors actually are, one Y per entry in
   * `floorYs`. Purely presentational — nothing about crew movement
   * changes. Given nothing, the shaft falls back to drawing on the walk
   * line exactly as it always did.
   */
  setDoorYs(doorYs) {
    if (!Array.isArray(doorYs) || doorYs.length !== this.floorYs.length) return false;
    this.doorYs = doorYs.slice();
    this._pairs = this.floorYs
      .map((w, i) => ({ w, d: this.doorYs[i] }))
      .sort((a, b) => a.w - b.w);
    return true;
  }

  /** Height of a landing plate and of the cabin. This is Door's `h` in
   *  ship.js — the cabin has to be the same size as the doors it stops
   *  at, or it reads as a crate riding past them. */
  static get DOOR_H() { return 34; }
  /** How far under a deck's top (its modules' inside top) the doors' top stands — the deck's picture hangs from it. */
  static get DECK_DOOR() { return 11; }

  /**
   * Walk-line Y → drawn Y. Between decks it interpolates, so the cabin
   * slides smoothly from one door to the next rather than snapping.
   */
  drawY(y) {
    const p = this._pairs;
    if (!p || !p.length) return y;
    if (y <= p[0].w) return y + (p[0].d - p[0].w);
    const last = p[p.length - 1];
    if (y >= last.w) return y + (last.d - last.w);
    for (let i = 1; i < p.length; i++) {
      if (y > p[i].w) continue;
      const a = p[i - 1], b = p[i];
      const t = (y - a.w) / Math.max(1e-6, b.w - a.w);
      return y + (a.d - a.w) * (1 - t) + (b.d - b.w) * t;
    }
    return y;
  }

  /**
   * Let a crew member go, wherever they are in the ride.
   *
   * THE BUG THIS FIXES: launch a boarding party while someone is inside
   * the cabin and they leave the ship still flagged as a passenger. When
   * they came home, `_ridingShaft` was still set, so they stood at the
   * shaft waiting for a cabin they were not in — and because the shaft
   * still listed them as its passenger, NOBODY else could call it either.
   */
  release(crew) {
    if (!crew) return false;
    let freed = false;
    if (this.passenger === crew) { this.passenger = null; freed = true; }
    if (crew._ridingShaft === this) { crew._ridingShaft = null; freed = true; }
    return freed;
  }

  /* FIRST COME, FIRST SERVED (update259, autoplay: a man at the top landing waited 25 s and more while two hands
   * below kept the cabin running between their two decks — whoever asked in the frame the cabin stopped got it, and
   * the crew list always asked in the same order). Who is waiting, in the order they came; the cabin, when free, is
   * called for the longest-waiting one still standing at a landing for it. */
  waitFor(crew, floor) {
    const now = this._clock ?? 0;
    const had = (this._queue ?? []).find(w => w.crew === crew);
    if (had) { had.floor = floor; had.at = now; return; }
    (this._queue = this._queue ?? []).push({ crew, floor, at: now });
  }
  /** The caller whose turn it is: the oldest still waiting — dead, gone, riding, re-routed or not standing at the
   *  landing for a second (eating, bandaging…) drop out of the turn, so nobody can hold the lift for the rest. */
  firstCaller() {
    const now = this._clock ?? 0;
    this._queue = (this._queue ?? []).filter(w => {
      const c = w.crew, wp = c?._waypoints?.[0];
      return c && !c.dead && !c.down && !c._ridingShaft && wp?.elevator === this;
    });
    return this._queue.find(w => now - w.at <= 1.0)?.crew ?? null;
  }
  unwait(crew) { if (this._queue) this._queue = this._queue.filter(w => w.crew !== crew); }

  /** Crew boards the cabin; shaft drives them to dstFloor and releases. */
  board(crew, dstFloor) {
    if (!this.isUsable() || this.passenger) return false;
    this.unwait(crew);
    this.passenger = crew;
    crew._ridingShaft = this;
    this.moveCabinTo(dstFloor);
    this._dwell = ElevatorShaft.DWELL;                    // he steps in, and then it goes (update410, jj 1.01: „wsiadanie i wysiadanie z niej jakoś dziwnie działa”)
    return true;
  }
  /** How long the cabin stands while he who rides it steps in, in seconds. */
  static get DWELL() { return 0.4; }

  // Shaft width matches the 28px gap between room columns exactly —
  // shaft walls are flush with room walls, no overlap.
  get width() { return 28; }

  /** True if elevator stops at this world Y */
  hasFloorAt(y, tolerance = 24) {
    return this.floorYs.some(fy => Math.abs(fy - y) < tolerance);
  }

  /** Closest floor index to given Y */
  closestFloor(y) {
    let best = 0, bestDist = Infinity;
    this.floorYs.forEach((fy, i) => {
      const d = Math.abs(fy - y);
      if (d < bestDist) { bestDist = d; best = i; }
    });
    return best;
  }

  floorY(index) { return this.floorYs[index] ?? this.floorYs[0]; }

  repair(amount) {
    this.hp = Math.min(this.maxHp, this.hp + amount);
    if (this.hp >= this.maxHp) this.damaged = false;
  }

  takeDamage(amount) {
    this.hp = Math.max(0, this.hp - amount);
    if (this.hp <= 0) this.damaged = true;
  }

  /** Damaged or dark (update90): either way nobody new gets on. */
  isUsable() { return !this.damaged && this.powered !== false; }

  update(dt) {
    this._clock = (this._clock ?? 0) + (dt ?? 0);          // the queue's clock (update259)
    /* NO POWER, NO MOTION (update90a). A dark lift stops where it is —
       between decks too — and whoever is inside stays inside until the
       power comes back; then the cabin carries on to where it was going.
       update90 let a ride under way finish; the player: "powinna stanąć,
       a jeżeli jest załogant, to on tam utknie". */
    if (this._moving && (this.powered === false || this.damaged)) return;
    /* …AND NO MOTION WHEN SHOT UP EITHER (update90b): "musi być energia
       i sprawna, inaczej staje". Repaired (or powered again), it goes on. */
    if (this._dwell > 0) this._dwell -= dt ?? 0;
    else if (this._moving) {
      const dy   = this._targetY - this._cabinY;
      const speed = ElevatorShaft.CABIN_SPEED;   // px/sec
      if (Math.abs(dy) < 2) {
        this._cabinY = this._targetY;
        this._moving = false;
      } else {
        this._cabinY += Math.sign(dy) * Math.min(speed * dt, Math.abs(dy));
      }
    }

    // Carry the passenger with the cabin. While the car is MOVING they
    // ride with it, their feet on its floor — the walk line, which
    // is the only Y the rest of the game reasons about.
    if (this.passenger) {
      this.passenger.x = this.x;
      /* ON THE PLATFORM ALL THE WAY (update387, jj 26.12: „kot windą zjeżdża, ale winda źle staje"): he used to ride at
         the closed cabin's middle, a dozen pixels over the walk line, and drop onto it when the cabin stopped */
      this.passenger.y = this._cabinY;
      if (!this._moving) {
        // Arrived — release
        const c = this.passenger;
        this.passenger = null;
        c._ridingShaft = null;
        c._elevatorArrived = true;
      }
    }
  }

  /**
   * @param {object} [trim] the hull's YARD_TRIM (update120): the trunk,
   *   rails, rungs and landings in the ship's own colours, not one blue.
   */
  draw(ctx, trim = null, yard = null) {
    if (this._drawArt(ctx, yard)) return;
    const x = this.x, tw = this.width;
    const DH = ElevatorShaft.DOOR_H;           // 34 — the doors' height
    const T = trim ?? { base: [43, 68, 99], light: [77, 140, 200], dark: [12, 20, 36], seam: [36, 54, 90] };
    const rgba = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
    const deep = T.dark.map(v => Math.round(v * 0.7));

    // The trunk is derived from the LANDINGS now. The old
    // `topY - 50 / height + 77` was hand-tuned for 80px decks: on the
    // 60px decks of the boss station it hung 11px out of the top of the
    // hull and 6px out of the bottom.
    const stops  = this.floorYs.map(fy => this.drawY(fy));
    const first  = Math.min(...stops), last = Math.max(...stops);
    const colTop = this.extentTop    ?? (first - DH / 2 - 16);
    const colBot = this.extentBottom ?? (last  + DH / 2 + 8);
    const colH   = colBot - colTop;

    // ── Shaft: a lit trunk, not a flat box ──
    // Doors moved to a shared line a few updates ago and left the old
    // slab-and-two-rails shaft looking pasted on. This reads as a
    // machined corridor: recessed centre, bright guide rails, ladder
    // rungs up the back.
    const g = ctx.createLinearGradient(x - tw / 2, 0, x + tw / 2, 0);
    g.addColorStop(0,    rgba(deep));
    g.addColorStop(0.5,  rgba(T.dark));
    g.addColorStop(1,    rgba(deep));
    ctx.fillStyle = g;
    ctx.fillRect(x - tw / 2, colTop, tw, colH);

    // Rungs.
    ctx.strokeStyle = rgba(T.seam, 0.6);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let ry = colTop + 8; ry < colTop + colH - 6; ry += 11) {
      ctx.moveTo(x - tw / 2 + 8, ry);
      ctx.lineTo(x + tw / 2 - 8, ry);
    }
    ctx.stroke();

    const dark = !this.damaged && this.powered === false;   // update90

    // Guide rails.
    ctx.fillStyle = this.damaged ? '#5a2430' : dark ? '#2a2f3a' : rgba(T.base);
    ctx.fillRect(x - tw / 2 + 3, colTop + 3, 2.5, colH - 6);
    ctx.fillRect(x + tw / 2 - 5.5, colTop + 3, 2.5, colH - 6);

    // Outer casing.
    ctx.strokeStyle = this.damaged ? '#ff2d44' : rgba(T.seam);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - tw / 2, colTop, tw, colH);

    // ── Floor stops: a landing plate with a lamp ──
    // Plate height == door height, plate centre == door centre, so the
    // landing and the doors either side of it read as one opening.
    stops.forEach((dy, i) => {
      ctx.fillStyle = this.damaged ? 'rgba(90,30,40,0.55)' : rgba(T.seam, 0.45);
      ctx.fillRect(x - tw / 2 + 2, dy - DH / 2, tw - 4, DH);
      // Door lip, top and bottom of the landing — no frame round it (update120).
      ctx.fillStyle = this.damaged ? '#6a2a35' : rgba(T.base);
      ctx.fillRect(x - tw / 2 + 2, dy - DH / 2 - 1, tw - 4, 2);
      ctx.fillRect(x - tw / 2 + 2, dy + DH / 2 - 1, tw - 4, 2);
      // Call lamp — green when the cabin is sitting here.
      const here = !this._moving && Math.abs(this.drawY(this._cabinY) - dy) < 10;
      ctx.fillStyle = this.damaged ? '#5a1a24' : dark ? '#14181f' : here ? rgba(T.light) : rgba(T.seam);
      ctx.beginPath(); ctx.arc(x, dy - DH / 2 - 5, 2.2, 0, Math.PI * 2); ctx.fill();
    });

    // ── Cabin ──
    if (!this.damaged) {
      const cw = tw - 6;                 // 22 — as wide as the shaft allows
      const ch = DH;                     // …and as TALL as the doors it serves
      const cy = this.drawY(this._cabinY);

      // Hoist cable above the cabin.
      ctx.strokeStyle = rgba(T.light, 0.35);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, colTop + 2); ctx.lineTo(x, cy - ch / 2);
      ctx.stroke();

      const accent = dark ? '#4a5262' : this._moving ? '#ffd700' : rgba(T.light);
      ctx.fillStyle = rgba(T.dark);
      ctx.beginPath(); ctx.roundRect(x - cw / 2, cy - ch / 2, cw, ch, 2); ctx.fill();

      // Lit interior — none when the lift has no power (update90).
      if (!dark) {
        ctx.fillStyle = this._moving ? 'rgba(255,215,0,0.20)' : rgba(T.light, 0.18);
        ctx.fillRect(x - cw / 2 + 3, cy - ch / 2 + 3, cw - 6, ch - 6);
      }

      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(x - cw / 2, cy - ch / 2, cw, ch, 2); ctx.stroke();

      // Cabin door seam down the middle, so it reads as a car.
      ctx.strokeStyle = 'rgba(200,232,255,0.30)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, cy - ch / 2 + 3); ctx.lineTo(x, cy + ch / 2 - 3);
      ctx.stroke();

      if (this._moving && !dark) {
        ctx.fillStyle = '#ffd700';
        ctx.font = '11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(this._targetY < this._cabinY ? '▲' : '▼', x, cy + 4);
      }
      /* NO POWER (update90): an amber bolt on the stopped cabin, so a
         dark lift does not read as a lift that is simply idle. */
      if (dark) {                        // stopped, between decks too (update90a)
        ctx.fillStyle = '#ffb020';
        ctx.font = '10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('⚡', x, cy - 2);
        ctx.font = '7px Share Tech Mono, monospace';
        ctx.fillText('OFF', x, cy + 9);
      }
    } else {
      ctx.strokeStyle = '#ff2d44';
      ctx.lineWidth = 2;
      const my = colTop + colH / 2;
      ctx.beginPath();
      ctx.moveTo(x - 8, my - 8); ctx.lineTo(x + 8, my + 8);
      ctx.moveTo(x + 8, my - 8); ctx.lineTo(x - 8, my + 8);
      ctx.stroke();
    }
  }

  /* ── THE DRAWN TRUNK AND CABIN (update226, GPT v15) ──────────────────
     The plain trunk repeated from the top of the hull to the bottom, the yard's landing at every deck (its plate
     level with the doors' sills), the cabin the doors' height riding between them. The states stay the code's:
     a dark lift is dimmed and carries the bolt, a wrecked one is red with its cross, a moving cabin its arrow. */
  _drawArt(ctx, yard) {
    const A = PART_ART.shaft[yard], C = PART_ART.cabin[yard];
    const trunk = A && partArt('shaft_trunk', yard), land = A && !A.deck ? partArt('shaft_landing', yard) : null;
    if (!trunk || (!land && !A.deck)) return false;
    const cab = C ? partArt('lift_cabin', yard) : null;
    /* the whole trunk's width (update238: at 28 a hair of the hull's plate showed down each side — jj's orange lines) */
    const x = this.x, tw = typeof HULL_GRID !== 'undefined' ? HULL_GRID.SHAFT_W : this.width, DH = ElevatorShaft.DOOR_H;
    const stops  = this.floorYs.map(fy => this.drawY(fy));
    const first  = Math.min(...stops), last = Math.max(...stops);
    const colTop = this.extentTop    ?? (first - DH / 2 - 16);
    const colBot = this.extentBottom ?? (last  + DH / 2 + 8);
    const colH   = colBot - colTop;
    const L = x - tw / 2;
    ctx.save();
    ctx.beginPath(); ctx.rect(L, colTop, tw, colH); ctx.clip();
    /* a deck's picture starts at the deck's top — the modules' inside top beside it: the door stands DECK_DOOR under it
       (update318: it was 16, which hung every deck's picture 5 px over the modules' and its floor over theirs — jj: „szyby
       mają złą i nierówną podłogę… na równi z inną podłogą modułów") */
    const deckTop = first - DH / 2 - ElevatorShaft.DECK_DOOR;
    const y0 = A.deck ? deckTop - Math.ceil((deckTop - colTop) / A.trunkH) * A.trunkH : colTop;
    const topArt = A.ends ? partArt('shaft_top', yard) : null, botArt = A.ends ? partArt('shaft_bottom', yard) : null;
    const lastTop = last - DH / 2 - ElevatorShaft.DECK_DOOR;
    for (let y = y0; y < colBot; y += A.trunkH) {
      const img = (topArt && Math.abs(y - deckTop) < 1) ? topArt : (botArt && Math.abs(y - lastTop) < 1 && lastTop > deckTop + 1) ? botArt : trunk;
      drawPart(ctx, img, L, y, tw, A.trunkH);
    }
    if (land) stops.forEach(dy => drawPart(ctx, land, L, dy + DH / 2 + A.landTop, tw, A.landH));
    const dark = !this.damaged && this.powered === false;
    if (dark) { ctx.fillStyle = 'rgba(4,6,10,0.45)'; ctx.fillRect(L, colTop, tw, colH); }
    if (this.damaged) { ctx.fillStyle = 'rgba(120,20,30,0.35)'; ctx.fillRect(L, colTop, tw, colH); }
    ctx.restore();

    // the call lamp at every landing — green-ish when the cabin is sitting there
    stops.forEach(dy => {
      const here = !this._moving && Math.abs(this.drawY(this._cabinY) - dy) < 10;
      ctx.fillStyle = this.damaged ? '#5a1a24' : dark ? '#14181f' : here ? '#1aff8c' : '#ff9a20';
      ctx.beginPath(); ctx.arc(x, dy - DH / 2 - 5, 2, 0, Math.PI * 2); ctx.fill();
    });

    if (this.damaged) {
      ctx.strokeStyle = '#ff2d44'; ctx.lineWidth = 2;
      const my = colTop + colH / 2;
      ctx.beginPath();
      ctx.moveTo(x - 8, my - 8); ctx.lineTo(x + 8, my + 8);
      ctx.moveTo(x + 8, my - 8); ctx.lineTo(x - 8, my + 8);
      ctx.stroke();
      return true;
    }
    const cy = this.drawY(this._cabinY);
    // the hoist cable
    ctx.strokeStyle = 'rgba(150,160,175,0.7)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, colTop + 1); ctx.lineTo(x, (cab && C.platform) ? cy + DH / 2 - 4 + C.drop - C.h + 1 : cy - DH / 2); ctx.stroke();
    if (cab && C.platform) {
      /* the open platform: under the crew's boots, its bottom a little under the floor line (door bottom - 4) */
      const cw = Math.min(tw, C.w), bot = cy + DH / 2 - 4 + C.drop;
      drawPart(ctx, cab, x - cw / 2, bot - C.h, cw, C.h);
      if (dark) { ctx.fillStyle = 'rgba(4,6,10,0.5)'; ctx.fillRect(x - cw / 2, bot - C.h, cw, C.h); }
    } else if (cab) {
      const cw = Math.min(tw, C.w);
      drawPart(ctx, cab, x - cw / 2, cy - DH / 2, cw, DH);
      if (dark) { ctx.fillStyle = 'rgba(4,6,10,0.5)'; ctx.fillRect(x - cw / 2, cy - DH / 2, cw, DH); }
    } else {
      ctx.strokeStyle = dark ? '#4a5262' : this._moving ? '#ffd700' : '#c8d2e0'; ctx.lineWidth = 1.5;
      ctx.strokeRect(x - (tw - 6) / 2, cy - DH / 2, tw - 6, DH);
    }
    if (this._moving && !dark) {
      ctx.fillStyle = '#ffd700';
      ctx.font = '11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(this._targetY < this._cabinY ? '▲' : '▼', x, cy - DH / 2 + 12);
    }
    if (dark) {
      ctx.fillStyle = '#ffb020';
      ctx.font = '10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('⚡', x, cy - 2);
      ctx.font = '7px Share Tech Mono, monospace';
      ctx.fillText('OFF', x, cy + 9);
    }
    return true;
  }

  /** Is the cabin currently stopped at this Y? */
  cabinAt(y, tol = 10) {
    return !this._moving && Math.abs(this._cabinY - y) < tol;
  }

  // ── Crew interface ────────────────────────────────────────

  /**
   * Returns the Y destination crew should path to
   * when travelling to a given target floor index.
   */
  getEntryY() {
    return this._cabinY;
  }

  moveCabinTo(floorIndex) {
    if (this.damaged) return false;
    // Dark: nothing moves the cabin — not a call, not a man inside
    // turning it round (update90a).
    if (this.powered === false) return false;
    const targetY = this.floorYs[floorIndex];
    if (targetY === undefined) return false;
    this._targetY    = targetY;
    this._cabinFloor = floorIndex;
    this._moving     = true;
    return true;
  }
}

// ── Elevator manager ──────────────────────────────────────

class ElevatorManager {
  constructor() {
    this._shafts = [];
  }

  addShaft(id, x, floorYs) {
    const shaft = new ElevatorShaft(id, x, floorYs);
    this._shafts.push(shaft);
    return shaft;
  }

  getShaft(id) { return this._shafts.find(s => s.id === id) || null; }

  /** Take a crew member out of every cabin — used when they leave the ship. */
  release(crew) {
    let freed = false;
    this._shafts.forEach(s => { if (s.release(crew)) freed = true; });
    if (crew) crew._elevatorArrived = false;
    return freed;
  }

  get shafts() { return this._shafts; }

  /**
   * Find the best shaft for a crew member to use to reach a target Y.
   * Returns { shaft, entryX, entryY, exitY, floor } or null.
   */
  findPath(crewX, crewY, targetY) {
    let best = null, bestCost = Infinity;

    this._shafts.forEach(shaft => {
      if (!shaft.isUsable()) return;
      // Check if shaft serves both source floor and target floor
      const srcFloor = shaft.closestFloor(crewY);
      const dstFloor = shaft.closestFloor(targetY);
      if (srcFloor === dstFloor) return;

      // Cost = walk distance + how far the cabin must travel to reach us (wait time)
      const walkCost = Math.abs(crewX - shaft.x) + Math.abs(crewY - shaft.floorY(srcFloor));
      const waitCost = Math.abs(shaft._cabinY - shaft.floorY(srcFloor)) * 1.3;
      const cost = walkCost + waitCost;
      if (cost < bestCost) {
        bestCost = cost;
        best = {
          shaft,
          entryX: shaft.x,
          entryY: shaft.floorY(srcFloor),
          exitY:  shaft.floorY(dstFloor),
          srcFloor, dstFloor,
        };
      }
    });

    return best;
  }

  update(dt) {
    this._shafts.forEach(s => s.update(dt));
  }

  draw(ctx) {
    this._shafts.forEach(s => s.draw(ctx, this.trim ?? null, this.yard ?? null));
  }
}
