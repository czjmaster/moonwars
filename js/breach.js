/* ============================================================
   MOON WARS — breach.js
   Hull breach simulation.
   Breaches drain O2, can be sealed by crew.
   Missile hits and high-damage weapons cause breaches.
   ============================================================ */

'use strict';

let _nextBreachId = 1;

class HullBreach {
  /**
   * @param {string} roomId
   * @param {number} x      - world x on hull wall
   * @param {number} y      - world y
   */
  constructor(roomId, x, y) {
    this.id      = _nextBreachId++;
    this.roomId  = roomId;
    this.x       = x;
    this.y       = y;
    this.sealed  = false;
    this.progress = 0;     // seal progress 0–1

    // Spark particles emitted continuously
    this._sparkTimer = new Utils.Interval(0.15);
  }

  /**
   * Crew repairs this breach.
   * @param {number} dt
   * @param {CrewMember} crew
   */
  repair(dt, crew) {
    this._hold = 0.25;     // update104: see update()
    this.progress += dt * 0.2 * (crew ? crew.breachSpeed() : 1);
    /* PATCHING TRAINS REPAIR, AT THE REPAIR RATE (update230, jj: „naprawianie dziur
       robimy jako naprawa"). It used to pay 12 XP a second into a skill of its own —
       twenty-four times the rate of mending a module, which was defensible only while
       the two were different trades. One trade, one rate. */
    if (crew) crew.addXP('repair', dt * XP_RATES.repair);
    /* a torch on the patch (update250): a flash and falling sparks a few times a second, not a green spray every frame */
    this._weldT = (this._weldT ?? 0) - dt;
    if (this._weldT <= 0) {
      this._weldT = 0.12;
      (Particles.weld ?? Particles.repairSparks)(this.x + Utils.randFloat(-3, 3), this.y - 1, 0);
    }

    if (this.progress >= 1) {
      this.sealed = true;
      Audio.sfx.repair();
    }
  }

  update(dt) {
    if (this.sealed) return;
    /* A PATCH LEFT HALF DONE IS NO PATCH (update104, jj): an interrupted
       repair resets — the same rule as a module's repair bar. */
    if (this._hold > 0) this._hold = Math.max(0, this._hold - dt);
    else if (this.progress > 0) this.progress = 0;

    if (this._sparkTimer.tick(dt)) {
      // Vacuum suck particles — outward
      for (let i = 0; i < 2; i++) {
        const angle = Utils.randFloat(0, Math.PI * 2);
        Particles.emit({
          x: this.x, y: this.y,
          vx: Math.cos(angle) * Utils.randFloat(20, 60),
          vy: Math.sin(angle) * Utils.randFloat(20, 60),
          ay: 0, color: '#c8d8f0',
          size: Utils.randFloat(1, 3), sizeEnd: 0,
          life: Utils.randFloat(0.3, 0.6), alpha: 0.6, alphaEnd: 0,
        });
      }
    }
  }

  draw(ctx) {
    if (this.sealed) return;

    // Breach glow
    const r = 10;
    const g = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, r);
    g.addColorStop(0, 'rgba(180,210,255,0.6)');
    g.addColorStop(0.5, 'rgba(100,160,220,0.3)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(this.x - r, this.y - r, r*2, r*2);

    // Dark hole
    ctx.fillStyle = 'rgba(0,0,0,0.8)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y, 5, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Repair progress arc — the weld's colour, not green (update250)
    if (this.progress > 0) {
      ctx.strokeStyle = '#ffb347';
      ctx.lineWidth   = 2;
      ctx.beginPath();
      ctx.arc(this.x, this.y, 8, -Math.PI/2, -Math.PI/2 + this.progress * Math.PI * 2);
      ctx.stroke();
    }
  }
}

// ── Breach manager ────────────────────────────────────────

class BreachManager {
  constructor() {
    this._breaches = [];
  }

  get breaches() { return this._breaches; }

  /** Open a new breach in a room */
  open(roomId, x, y) {
    if (this.held?.()) return null;              // not yet — chapter 3 (update298, js/story.js 'hazards')
    const b = new HullBreach(roomId, x, y);
    this._breaches.push(b);
    Audio.sfx.hullBreach();
    Camera.shake(10, 0.3);
    return b;
  }

  update(dt) {
    this._breaches.forEach(b => b.update(dt));
    // Remove fully sealed breaches
    this._breaches = this._breaches.filter(b => !b.sealed);
  }

  getBreachesInRoom(roomId) {
    return this._breaches.filter(b => !b.sealed && b.roomId === roomId);
  }

  countBreachesInRoom(roomId) {
    return this.getBreachesInRoom(roomId).length;
  }

  hasBreachInRoom(roomId) {
    return this._breaches.some(b => !b.sealed && b.roomId === roomId);
  }

  draw(ctx) {
    this._breaches.forEach(b => b.draw(ctx));
  }

  clear() { this._breaches = []; }
}
