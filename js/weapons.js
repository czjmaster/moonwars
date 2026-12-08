/* ============================================================
   MOON WARS — weapons.js
   Weapon definitions, instances, projectile management.
   Weapons charge based on power allocated, fire projectiles
   that travel to the target ship.
   ============================================================ */

'use strict';

// ── Weapon definitions ────────────────────────────────────

// Charge readout geometry. Boxes are a fixed size so a 6-second gun and
// an 18-second gun are directly comparable at a glance — the strip grows
// instead of the boxes shrinking to nothing.
/** Mix a hex colour toward white / black. Used for charge boxes. */
function _lighten(hex, amt) {
  const c = Utils.hexToRgb(hex);
  const m = (v) => Math.round(v + (255 - v) * amt);
  return `rgb(${m(c.r)},${m(c.g)},${m(c.b)})`;
}
function _darken(hex, amt) {
  const c = Utils.hexToRgb(hex);
  const m = (v) => Math.round(v * (1 - amt));
  return `rgb(${m(c.r)},${m(c.g)},${m(c.b)})`;
}

const CHARGE_BOX_W   = 5;
const CHARGE_BOX_GAP = 1;

/* ── WEAPON CLASSES ───────────────────────────────────────────
   Every gun now says EXACTLY what it does, instead of one `damage`
   number being reused for hull points, module levels and crew injury at
   once. The fields, and what each is for:

     shieldDamage  bars stripped when a bolt is stopped by shields
     pierceShields the shot ignores shields entirely (missiles, beams)
     hull_damage   hull points taken off
     moduleDamage  module LEVELS knocked out — 0 means it cannot break a
                   module however hard it hits
     crewDamage    [min,max] hp per crew member standing in the room
     fireChance    chance of starting a fire
     breachChance  chance of opening the hull to space
     stunTime      seconds the hit module AND its crew are stunned

   The roles the player was promised:
     LASER    module + crew damage, rarely a fire, hardly ever a breach
     MISSILE  the same, but a real chance of both — and it ignores shields
     ION      SHIELDS ONLY. No hull, no modules, no injuries; one bolt
              buys one second of stun on the module and the crew in it
     FLAK     no module damage at all, light crew damage, there to take
              shields down                                             */

const WEAPON_DEFS = {
  laser_basic: {
    label: 'Laser Mk I', type: 'laser',
    damage: 1, shield_damage: 1, shieldDamage: 1, hull_damage: 1,
    moduleDamage: 1, crewDamage: [10, 25],
    powerCost: 1, chargeTime: 6, shots: 1,
    /* LASER BOLTS FLY FASTER (update87): 240 read as slow on screen —
       "za wolne". A third quicker; the ion, flak and slugs keep their
       own pace, so a laser still reads as the fast one. */
    projectileSpeed: 320, missileUse: 0,
    fireChance: 0.06, breachChance: 0.02,
    role: 'Modules and crew. Almost never starts a fire.',
    description: 'Basic laser. Blocked by one shield bar. Damages the module '
               + 'it hits and the crew in it; rarely ignites, very rarely breaches.',
    cost: 0,  // starting weapon
  },
  laser_burst: {
    label: 'Burst Laser II', type: 'laser',
    damage: 1, shield_damage: 1, shieldDamage: 1, hull_damage: 1,
    moduleDamage: 1, crewDamage: [8, 18],
    // Two bolts on a ten-second charge (update87; was three on fourteen).
    powerCost: 2, chargeTime: 10, shots: 2, burstGap: 0.42,
    projectileSpeed: 320, missileUse: 0,
    fireChance: 0.05, breachChance: 0.015,
    role: 'Two bolts. Strips a shield bar and hits behind it.',
    description: 'Fires 2 bolts one after another: the first takes a shield '
               + 'bar, the second gets through. Quicker to charge than it was.',
    cost: 65,
  },
  missile_basic: {
    label: 'Artemis Missile', type: 'missile',
    damage: 2, shield_damage: 0, shieldDamage: 0, hull_damage: 2,
    pierceShields: true,
    moduleDamage: 2, crewDamage: [15, 35],
    powerCost: 1, chargeTime: 14, shots: 1,
    projectileSpeed: 150, missileUse: 1,
    fireChance: 0.30, breachChance: 0.45,
    role: 'Ignores shields. Starts fires and holes hulls.',
    description: 'Bypasses shields entirely. Same damage as a laser, but it '
               + 'sets fires and opens the hull far more often. Needs a warhead.',
    cost: 55,
  },
  /* TORPEDO (update94). The player: "3 dmg jak trafi, ładowanie długie,
     zużywa torpedy tak jak rakiety, ale to inna amunicja — do wyrzutni
     rakiet rakieta, do wyrzutni torped torpeda; od 2 sektora w
     sklepach". The one gun built for ARMOUR: it ignores shields and its
     3 goes through a bunker's plate with 2 to spare. */
  torpedo_launcher: {
    label: 'Torpedo Tube', type: 'torpedo',
    damage: 3, shield_damage: 0, shieldDamage: 0, hull_damage: 3,
    pierceShields: true,
    moduleDamage: 3, crewDamage: [20, 45],
    powerCost: 2, chargeTime: 24, shots: 1,
    projectileSpeed: 120, missileUse: 0, torpedoUse: 1,
    fireChance: 0.25, breachChance: 0.50,
    minSector: 2,
    role: 'Ignores shields, breaks armour. Slow to load, needs a torpedo.',
    description: 'A heavy torpedo: 3 damage, ignores shields and punches through '
               + 'bunker and mech armour. Long reload. Feeds from torpedo racks, not missiles.',
    cost: 80,
  },
  ion_basic: {
    label: 'Ion Cannon I', type: 'ion',
    // ONE bar per bolt. It used to strip two, which meant a single ion
    // cannon undressed a two-layer bubble in one shot and shields stopped
    // being a decision. Anti-shield guns get their weight of fire from
    // rate and burst count now, not from a double-strip.
    damage: 0, shield_damage: 1, shieldDamage: 1, hull_damage: 0,
    moduleDamage: 0, crewDamage: [0, 0],
    stunTime: 1,
    powerCost: 1, chargeTime: 7, shots: 1,
    projectileSpeed: 210, missileUse: 0,
    ionHits: 1, fireChance: 0, breachChance: 0,
    role: 'Shield-breaker. Harms nothing; stuns everything it lands on.',
    description: 'Strips shields. Does no damage to hull, modules or crew — '
               + 'each bolt stuns the module it hits, and its crew, for 1 second.',
    cost: 45,
  },
  cannon_basic: {
    label: 'Hull Cannon', type: 'cannon',
    damage: 3, shield_damage: 0, shieldDamage: 0, hull_damage: 3,
    pierceShields: true,
    moduleDamage: 3, crewDamage: [25, 50],
    powerCost: 3, chargeTime: 18, shots: 1,
    projectileSpeed: 180, missileUse: 1,
    fireChance: 0.20, breachChance: 0.55,
    role: 'Ignores shields. Wrecks whatever it lands on.',
    description: 'Heavy impact. Ignores shields. Expensive ammo.',
    cost: 80,
  },
  laser_heavy: {
    label: 'Heavy Laser', type: 'laser',
    damage: 2, shield_damage: 1, shieldDamage: 1, hull_damage: 2,
    moduleDamage: 2, crewDamage: [15, 35],
    powerCost: 2, chargeTime: 10, shots: 1,
    projectileSpeed: 310, missileUse: 0,
    fireChance: 0.08, breachChance: 0.04,
    role: 'A laser that hits twice as hard.',
    description: 'Deals 2 damage per hit. One shield bar stops it, same as '
               + 'any other laser.',
    cost: 70,
  },
  flak_basic: {
    label: 'Flak I', type: 'flak',
    damage: 0, shield_damage: 1, shieldDamage: 1, hull_damage: 0,
    moduleDamage: 0, crewDamage: [6, 14],
    powerCost: 2, chargeTime: 10, shots: 3, burstGap: 0.38,
    projectileSpeed: 190, missileUse: 0,
    spread: 30,  // pixel spread on target
    fireChance: 0.03, breachChance: 0,
    role: 'Shield-breaker and anti-personnel. Leaves the hull alone.',
    description: 'Scatter shot across three random rooms. Tears shields down '
               + 'fast and cuts up crew, but harms neither hull nor modules.',
    cost: 60,
  },
  beam_basic: {
    label: 'Dual Beam', type: 'beam',
    damage: 1, shield_damage: 1, shieldDamage: 1, hull_damage: 1,
    pierceShields: true,
    moduleDamage: 1, crewDamage: [10, 20],
    powerCost: 2, chargeTime: 20, shots: 1,
    beamLength: 180,  // pixels swept
    projectileSpeed: 0, missileUse: 0,
    fireChance: 0.15, breachChance: 0,
    role: 'Sweeps rooms. Sets fires, never breaches.',
    description: 'Sweeps a beam across the enemy ship, burning everything it '
               + 'crosses. Ignores shields; cannot hole a hull.',
    cost: 85,
  },
};

// ── Projectile ────────────────────────────────────────────

class Projectile {
  constructor(cfg) {
    this.id      = Utils.uid();
    this.x       = cfg.x;
    this.y       = cfg.y;
    this.targetX = cfg.targetX;
    this.targetY = cfg.targetY;
    this.speed   = cfg.speed;
    this.type    = cfg.type;      // laser | missile | ion | cannon | flak
    this.def     = cfg.def;       // WEAPON_DEF reference
    this.defKey  = cfg.defKey ?? null;   // which gun (update126: a heavy laser has its own bolt)
    this.gun     = cfg.gun ?? null;      // the Weapon that fired it — it kicks when this one leaves
    this.fromPlayer = cfg.fromPlayer ?? true;
    /* IN FLIGHT FOR (update126): the trail grows in as it leaves the
       barrel; and a shot that was DODGED keeps flying (`flyOn`) past
       the hull and off the screen instead of vanishing inside it. */
    this.age     = 0;
    this.flyOn   = false;
    this.done    = false;
    this.hit     = false;

    const dx  = this.targetX - this.x;
    const dy  = this.targetY - this.y;
    const len = Math.sqrt(dx*dx + dy*dy) || 1;
    this.vx   = (dx / len) * this.speed;
    this.vy   = (dy / len) * this.speed;
    this.angle= Math.atan2(dy, dx);

    // Beam sweep state
    this.beamProgress = 0;

    // Flak spread offset
    this.gunners = cfg.gunners ?? [];
    this.spreadX = cfg.spreadX ?? 0;
    this.spreadY = cfg.spreadY ?? 0;
    this.targetX += this.spreadX;
    this.targetY += this.spreadY;

    // Missile wobble
    this._wobble = 0;

    // Burst stagger: a 3-shot gun used to spawn all three projectiles at
    // the same point in the same frame, so they overlapped perfectly and
    // read as ONE bolt. Each shot now waits its turn.
    this.launchDelay = cfg.launchDelay ?? 0;
  }

  /** It leaves another barrel of the same gun (update308): moved there and aimed again at the same target. */
  fromBarrel(x, y) {
    this.x = x; this.y = y;
    const dx = this.targetX - x, dy = this.targetY - y, len = Math.sqrt(dx * dx + dy * dy) || 1;
    this.vx = (dx / len) * this.speed; this.vy = (dy / len) * this.speed; this.angle = Math.atan2(dy, dx);
  }

  update(dt) {
    if (this.done) return;
    if (this.launchDelay > 0) {
      this.launchDelay -= dt;
      if (this.launchDelay <= 0) {
        // Each shot of a burst gets its own bang and flash — otherwise
        // three staggered bolts leave the ship in silence after the first.
        Audio?.sfx?.weaponFire?.();
        Particles?.muzzleFlash?.(this.x, this.y,
          this.fromPlayer ? 1 : -1,
          this.type === 'missile' ? '#ffb347' : '#ff2d44');
        Projectile.flash(this);
        this.gun?.kick?.();
      }
      return;
    }
    this.age += dt;

    /* A DODGED SHOT FLIES ON (update126) — straight, past the hull,
       until it is off the screen. It hits nothing on the way. */
    if (this.flyOn) {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.flyT = (this.flyT ?? 0) + dt;
      const W = (typeof Renderer !== 'undefined' && Renderer.getWidth?.()) || 1920;
      const H = (typeof Renderer !== 'undefined' && Renderer.getHeight?.()) || 1080;
      if (this.x < -80 || this.x > W + 80 || this.y < -80 || this.y > H + 80
          || this.flyT > Projectile.FLY_ON_MAX) this.done = true;
      return;
    }

    if (this.type === 'beam') {
      this.beamProgress = Math.min(1, this.beamProgress + dt * 0.8);
      if (this.beamProgress >= 1) this.done = true;
      return;
    }

    // Missile adds slight tracking
    if (this.type === 'missile') {
      this._wobble += dt * 3;
      const wobAmt = Math.sin(this._wobble) * 20;
      const perp   = this.angle + Math.PI * 0.5;
      this.x += (this.vx + Math.cos(perp) * wobAmt) * dt;
      this.y += (this.vy + Math.sin(perp) * wobAmt) * dt;
    } else {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
    }

    const dx = this.targetX - this.x;
    const dy = this.targetY - this.y;
    if (dx*dx + dy*dy < 16*16) {
      this.done = true;
      this.hit  = true;
    }
  }

  /** The flash at the barrel as a shot leaves it, in the gun's colour. */
  static flash(p) {
    if (typeof WeaponArt === 'undefined' || p.type === 'beam') return;
    WeaponArt.add({ kind: 'muzzle', x: p.x, y: p.y, dir: p.fromPlayer ? 1 : -1,
                    col: WeaponArt.styleOf(p.defKey, p.type).col });
  }

  draw(ctx) {
    if (this.done) return;
    if (this.launchDelay > 0) return;   // still in the tube

    /* THE SHOT HAS A BODY (update126) — WeaponArt paints each kind:
       a laser with its tail, an ion orb, a missile in its smoke, a
       torpedo in its bubbles, a hot slug, a flak shell. A missed shot
       fades as it flies on. The rock stays drawn here. */
    if (this.type !== 'asteroid' && this.type !== 'beam' && typeof WeaponArt !== 'undefined') {
      ctx.save();
      if (this.flyOn) ctx.globalAlpha = Math.max(0.15, 0.8 - (this.flyT ?? 0) * 0.5);
      WeaponArt.shot(ctx, WeaponArt.shotKind(this.type, this.defKey),
                     this.x, this.y, this.angle, WeaponArt.now(), this.age);
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    switch (this.type) {
      case 'laser':
      case 'laser_heavy': {
        const sprite = Assets.get('proj_laser');
        // Laser bolts are RED now — the blue read as friendly-UI colour
        // against a blue HUD. The pre-baked sprite is blue, so we draw
        // the bolt ourselves rather than tinting it.
        {
          const g = ctx.createLinearGradient(-12, 0, 12, 0);
          g.addColorStop(0, 'rgba(255,45,68,0)');
          g.addColorStop(0.5, '#ff2d44');
          g.addColorStop(1, '#ffdde2');
          ctx.fillStyle = g;
          ctx.fillRect(-12, -2, 24, 4);
          ctx.fillStyle = 'rgba(255,120,140,0.35)';
          ctx.fillRect(-14, -3.5, 28, 7);
        }
        break;
      }

      case 'asteroid': {
        /* A ROCK out of the field (update100) — tumbling, brown-grey,
           and big enough to see coming. */
        ctx.rotate((this.x + this.y) * 0.02);
        ctx.fillStyle = '#7a6448';
        ctx.beginPath();
        const pts = [[9, 0], [5, 7], [-3, 8], [-9, 2], [-7, -6], [1, -9], [7, -5]];
        pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#c08a52'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = '#5a4a36';
        ctx.beginPath(); ctx.arc(-2, 1, 2.5, 0, Math.PI * 2); ctx.fill();
        break;
      }

      case 'ion': {
        ctx.fillStyle = '#4db8ff';
        ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#1a8cff';
        ctx.lineWidth = 2;
        ctx.stroke();
        break;
      }

      case 'torpedo': {
        // A long dark hull with a hot tail — bigger and slower than a missile.
        ctx.fillStyle = '#2a3a44';
        ctx.fillRect(-14, -4, 26, 8);
        ctx.fillStyle = '#4dd8c0';
        ctx.beginPath(); ctx.arc(12, 0, 4, -Math.PI / 2, Math.PI / 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,170,60,0.85)';
        ctx.beginPath(); ctx.arc(-15, 0, 4, 0, Math.PI * 2); ctx.fill();
        break;
      }

      case 'missile': {
        const ms = Assets.get('proj_missile');
        if (ms) ctx.drawImage(ms, -ms.width/2, -ms.height/2);
        else {
          ctx.fillStyle = '#888888';
          ctx.fillRect(-10, -3, 20, 6);
          ctx.fillStyle = '#ff7700';
          ctx.beginPath(); ctx.arc(-8, 0, 4, 0, Math.PI*2); ctx.fill();
        }
        break;
      }

      case 'cannon':
      case 'flak': {
        const cs = Assets.get('proj_cannon');
        if (cs) ctx.drawImage(cs, -cs.width/2, -cs.height/2);
        else {
          ctx.fillStyle = '#ffd700';
          ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI*2); ctx.fill();
        }
        break;
      }
    }

    ctx.restore();
  }

  /**
   * A BEAM IS A LINE FROM THE BARREL TO THE CUT (update80).
   *
   * It used to be a horizontal bar drawn ACROSS the target at `this.y`
   * and starting at the target's own left edge — a beam with no
   * source, which was invisible as a flaw only because every shot in
   * the game left from the same point on the flank anyway. Now that a
   * bolt leaves its own gun, a beam that appears out of empty space
   * beside the enemy is the one weapon that still looks broken.
   *
   * So it is drawn from where it was fired — `this.x, this.y`, which a
   * beam never moves from — to the point its cut has reached across
   * the target hull. The line pivots as the cut travels, which is what
   * a beam slicing along a hull should look like, and it is anchored
   * to the muzzle at the near end.
   */
  drawBeam(ctx, shipX, shipY, shipW) {
    if (this.type !== 'beam' || this.beamProgress <= 0) return;
    const cutX = shipX + shipW * this.beamProgress;
    const cutY = shipY;
    /* update126: a glow, the gun's colour and a white core that
       shivers, a burning point where it bites, and the burnt line it
       leaves along the plate behind the cut. */
    if (typeof WeaponArt !== 'undefined') {
      WeaponArt.beamScar(ctx, shipX, cutY, cutX, 1);
      WeaponArt.beam(ctx, this.x, this.y, cutX, cutY, WeaponArt.now(),
                     WeaponArt.styleOf(this.defKey, 'beam').col);
      return;
    }
    const grad = ctx.createLinearGradient(this.x, this.y, cutX, cutY);
    grad.addColorStop(0, 'rgba(255,200,50,0.85)');
    grad.addColorStop(0.65, 'rgba(255,100,20,0.9)');
    grad.addColorStop(1, 'rgba(255,50,0,0.35)');
    ctx.strokeStyle = grad;
    ctx.lineWidth   = 3;
    ctx.shadowBlur  = 12;
    ctx.shadowColor = '#ff7700';
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(cutX, cutY);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
}

/** How long a dodged shot may fly on before it is dropped, seconds. */
Projectile.FLY_ON_MAX = 4;

// ── Weapon instance ───────────────────────────────────────

class Weapon {
  /**
   * @param {string} defKey  - key into WEAPON_DEFS
   * @param {number} slot    - weapon slot index (0-3)
   */
  constructor(defKey, slot = 0) {
    this.defKey    = defKey;
    this.def       = WEAPON_DEFS[defKey];
    if (!this.def) throw new Error(`Unknown weapon: ${defKey}`);

    this.slot      = slot;
    /* THE BAY THIS GUN IS BOLTED INTO (update60). `slot` is its place in
       the ship's weapon ARRAY; `roomId` is the module it draws power and
       crew from. They used to be the same question answered by position,
       which meant adding a module could re-point every gun aboard.
       Null until a Ship installs it — see Ship.weaponRoomFor. */
    this.roomId    = null;
    this.charge    = 0;   // 0–1
    this.armed     = false;
    this.power     = 0;   // bars allocated from weapons system
    this.autoFire  = false;   // AUTO toggle — fires at targetRoom when charged
    this.targetRoom = null;   // remembered enemy room (persists between shots)
    this.crewBonus = 0;       // last gunner bonus, refreshed every update()

    // Visual state
    this._chargeAnim  = null;
    this._chargeTimer = 0;

    // Projectiles owned by this weapon (in flight)
    // Managed by Combat, stored here for draw access
    this.projectiles = [];
  }

  /** The barrel jumps back as a shot leaves it (update126). */
  kick() { this.recoil = 1; }

  get label()       { return this.def.label; }
  get powerCost()   { return this.def.powerCost; }
  get powered()     { return this.power >= this.powerCost; }
  /** Missiles and torpedoes keep a loaded round through a loss of power (update308); every other gun starts again. */
  get keepsLoad()   { return this.def.type === 'missile' || this.def.type === 'torpedo'; }

  /**
   * Effective charge time, accounting for the crew on this gun.
   *
   * The bonus is CLAMPED. It is a plain sum over everyone in the bay
   * (0.1 per Weapons level), so three mastered gunners in one bay summed
   * to exactly 1.0 → charge time 0 → `dt / 0` → Infinity, and a fourth
   * pushed it NEGATIVE, which drove the charge backwards and left the
   * gun permanently unarmed. Cramming a bay is now merely very good.
   */
  chargeTime(crewBonus = this.crewBonus ?? 0) {
    const b = Math.min(0.75, Math.max(0, crewBonus || 0));
    return Math.max(0.5, this.def.chargeTime * (1 - b));
  }

  update(dt, crewBonus = 0, manned = true) {
    // Remembered so that every READOUT (the HUD card, the strip on the
    // hull, the seconds label) can show what this gun actually does with
    // this gunner on it, instead of the number off the factory plate.
    this.crewBonus = crewBonus;
    this.recoil = Math.max(0, (this.recoil ?? 0) - dt * Weapon.RECOIL_RETURN);
    if (!this.powered) {
      /* A LOADED TUBE STAYS LOADED (update308, jj 7.12: „rakiety lub torpedy, jak już są załadowane i się wyłączą lub zepsują
         i włączysz moduł ponownie, to dalej są załadowane, gotowe do strzału — w przeciwieństwie do innych broni: restart
         jakikolwiek to ładowanie od nowa"). `armed` stays the power test (it goes); `loaded` remembers the round in the tube. */
      if (this.armed && this.keepsLoad) this.loaded = true;
      this.charge = 0;
      this.armed  = false;
      this.unmanned = false;
      return;
    }
    if (this.loaded) {                                     // power back: the missile is still in the tube — ready at once
      this.loaded = false; this.charge = 1; this.armed = true;
      return;
    }
    // OPERATOR RULE: no crew in the weapon module = charge FREEZES
    // (it doesn't reset — the gunner just has to come back).
    this.unmanned = !manned;
    if (!manned) return;

    const ct = this.chargeTime(crewBonus);
    this.charge = Math.min(1, this.charge + dt / ct);

    if (this.charge >= 1 && !this.armed) {
      this.armed = true;
      Audio.sfx.weaponCharge();
    }
  }

  /** Fire — returns array of new Projectile objects */
  fire(fromX, fromY, toX, toY, fromPlayer = true, gunners = []) {
    if (!this.armed && this.def.type !== 'beam') return [];

    this.armed  = false;
    this.charge = 0;
    Audio.sfx.weaponFire(this.def.type, this.defKey);   // every gun its own voice (update172)

    const projs = [];
    const shots = this.def.shots ?? 1;

    // Wide enough that three bolts read as three EVENTS, not one salvo.
    const gap = this.def.burstGap ?? 0.35;   // seconds between shots in a burst

    for (let i = 0; i < shots; i++) {
      const spreadX = this.def.spread ? Utils.randFloat(-this.def.spread, this.def.spread) : 0;
      const spreadY = this.def.spread ? Utils.randFloat(-this.def.spread * 0.5, this.def.spread * 0.5) : 0;

      projs.push(new Projectile({
        x: fromX, y: fromY,
        targetX: toX, targetY: toY,
        speed: this.def.projectileSpeed,
        type: this.def.type,
        def: this.def,
        fromPlayer,
        spreadX, spreadY,
        launchDelay: i * gap,
        // Who was manning the gun when it went off. The memorial credits
        // them if this bolt kills somebody.
        gunners,
        defKey: this.defKey, gun: this,
      }));
    }
    // the first one leaves now: the barrel kicks and the muzzle flashes
    this.kick();
    if (projs[0] && !(projs[0].launchDelay > 0)) Projectile.flash(projs[0]);

    return projs;
  }

  /**
   * A real gun, not a grey box. `dir` is which way it points, so the
   * same routine works on either hull.
   */
  /** Charge boxes: ONE PER SECOND, so you can count the wait.
   *  Counted off the CREW-ADJUSTED time — a 10s gun with a good gunner
   *  charges in 8, so it must show eight boxes and say 8s. Showing ten
   *  boxes that visibly filled in eight seconds was the confusing part. */
  chargeSeconds() { return Math.max(1, Math.round(this.chargeTime())); }

  /** True when the crew are actually shortening the wait — readouts
   *  tint the number so the player can see the gunner paying off. */
  get chargeBoosted() { return this.chargeSeconds() < Math.max(1, Math.round(this.def.chargeTime ?? 1)); }

  /** How wide that strip is — the mounts space themselves by this. */
  chargeStripWidth() {
    const n = this.chargeSeconds();
    return n * CHARGE_BOX_W + (n - 1) * CHARGE_BOX_GAP;
  }

  /**
   * @param {object} [opts] `onHull` (update121): drawn as a turret on the
   *   ship — a steel housing, and the charge boxes ABOVE the gun so the
   *   gun itself sits down on the plate.
   */
  draw(ctx, x, y, selected = false, dir = 1, opts = {}) {
    const w = 44, h = 18;
    const onHull = !!opts.onHull;

    if (selected) {
      ctx.fillStyle = 'rgba(26,140,255,0.28)';
      ctx.beginPath(); ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 3); ctx.fill();
      ctx.strokeStyle = '#4db8ff'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 3); ctx.stroke();
    }

    Renderer.drawWeaponIcon?.(ctx, this.defKey, x, y, w, h,
                              { dir, powered: this.powered, type: this.def.type, onHull,
                                charge: this.charge, armed: this.armed, recoil: this.recoil ?? 0,
                                t: typeof WeaponArt !== 'undefined' ? WeaponArt.now() : 0 });

    // ── Charge as SECONDS, not as a smooth bar ──
    // One box per second of charge time: a 9-second gun shows nine
    // boxes and you can count how long you have left at a glance.
    const col  = (Renderer.weaponStyleColor?.(this.defKey, this.def.type))
              || Renderer.weaponColor?.(this.def.type) || '#ff2d44';
    const secs = this.chargeSeconds();
    if (onHull) { this._drawHullCharge(ctx, x, y, w, h, dir, col, secs); return; }
    const bw   = CHARGE_BOX_W;
    const tw   = this.chargeStripWidth();
    const bx0  = x + Math.round((w - tw) / 2);   // strip may overhang the gun
    const by   = onHull ? y - 8 : y + h + 3;
    const done = (this.powered ? Utils.clamp(this.charge, 0, 1) : 0) * secs;

    for (let i = 0; i < secs; i++) {
      const bx = bx0 + i * (bw + CHARGE_BOX_GAP);
      const full = i < Math.floor(done);
      const part = !full && i === Math.floor(done) ? done - Math.floor(done) : 0;
      ctx.fillStyle = 'rgba(6,9,16,0.9)';
      ctx.fillRect(bx, by, bw, 5);
      if (full || part > 0) {
        // The boxes wear the GUN's colour, so a cyan ion cannon charges
        // cyan and a red laser charges red — you can tell which gun is
        // filling without reading the label.
        ctx.fillStyle = this.armed ? _lighten(col, 0.45) : col;
        ctx.fillRect(bx, by, full ? bw : Math.max(1, bw * part), 5);
      }
      ctx.strokeStyle = this.armed ? _lighten(col, 0.45) : _darken(col, 0.55);
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, 4);
    }
  }
}

/**
 * THE CHARGE IN THE GUN (update138, jj: "pipy od dział, co pokazują
 * ładowanie, trzeba umieścić w grafice broni, można zmniejszyć — teraz
 * pipy unoszą się nad bronią"). On the hull the strip is a slot set into
 * the turret's housing: one segment per second while they fit at 2 px or
 * more, a solid gauge with a notch per second past that. Lit in the gun's
 * colour, brighter when it is ready to fire.
 */
/* ── THE DRAWN GUNS (update242, jj 17.11: „prompt na zwykły laser — grafika pasująca do slotu, z miejscem na pipy
 * ładowania"; 14:55: „mamy działko MK1 od Terry") ───────────────────────────────────────────────────────────
 * `art/gun_<key>.png` (tools/guns/cut_gun.py), facing right. Measured in game units on the picture: its size, the
 * round BASE that drops into a socket ring (its centre and bottom), the charge WINDOW (left black by GPT — the pips
 * are lit in it), the MUZZLE (the shot leaves from there). Ship.weaponMounts seats it; Ship._drawWeaponMounts and
 * Weapon#drawArt draw it. A gun with no picture keeps WeaponArt's. */
const GUN_ART = {
  laser_basic: { w: 66.61, h: 23.15, base: { cx: 26.07, w: 27.0, bottom: 23.15 }, window: { x: 11.3, y: 7.81, w: 23.91, h: 4.0 }, muzzle: { x: 66.61, y: 9.4 } },
  /* THE EIGHT FROM GPT (update308, prompts v34, jj 7.12 02:49): one neutral grey steel each, cut by tools/guns/cut_gun.py and
     repainted per yard by tint_gun.py; `muzzles` — one per barrel (barrelShots). The missile launcher's charge lights over its
     ready-lamps, the cannon's along its vent (cut with --window). */
  laser_burst: { w: 71.02, h: 26.93, base: { cx: 23.01, w: 27.0, bottom: 26.93 }, window: { x: 12.3, y: 9.91, w: 18.55, h: 3.99 }, muzzle: { x: 71.02, y: 11.14 }, muzzles: [{ x: 71.02, y: 6.85 }, { x: 71.02, y: 15.43 }] },
  laser_heavy: { w: 75.51, h: 26.4, base: { cx: 23.03, w: 27.0, bottom: 26.4 }, window: { x: 12.38, y: 10.52, w: 17.34, h: 3.64 }, muzzle: { x: 75.51, y: 10.82 } },
  missile_basic: { w: 67.36, h: 26.8, base: { cx: 21.48, w: 27.0, bottom: 26.8 }, window: { x: 14.32, y: 7.84, w: 17.05, h: 4.09 }, muzzle: { x: 67.36, y: 9.92 }, muzzles: [{ x: 67.36, y: 5.05 }, { x: 67.36, y: 14.83 }], load: 'missile', mouths: [{ x: 56.4, y: 2.3, w: 8.8, h: 6.4 }, { x: 56.4, y: 11.5, w: 8.8, h: 6.4 }] },
  torpedo_launcher: { w: 79.37, h: 26.66, base: { cx: 22.18, w: 27.0, bottom: 26.66 }, window: { x: 12.96, y: 10.45, w: 17.91, h: 4.0 }, muzzle: { x: 79.37, y: 11.06 }, load: 'torpedo', mouths: [{ x: 72.0, y: 4.4, w: 5.8, h: 13.0 }] },
  ion_basic: { w: 79.23, h: 26.8, base: { cx: 22.23, w: 27.0, bottom: 26.8 }, window: { x: 13.3, y: 9.68, w: 16.77, h: 4.16 }, muzzle: { x: 79.23, y: 9.99 } },
  cannon_basic: { w: 84.32, h: 24.56, base: { cx: 22.45, w: 27.0, bottom: 24.56 }, window: { x: 17.64, y: 3.19, w: 10.52, h: 2.85 }, muzzle: { x: 84.32, y: 9.12 } },
  flak_basic: { w: 66.3, h: 26.14, base: { cx: 22.01, w: 27.0, bottom: 26.14 }, window: { x: 12.97, y: 9.84, w: 16.49, h: 3.86 }, muzzle: { x: 66.3, y: 10.64 }, muzzles: [{ x: 66.3, y: 5.35 }, { x: 66.3, y: 8.88 }, { x: 66.3, y: 12.4 }, { x: 66.3, y: 15.93 }] },
  beam_basic: { w: 59.53, h: 28.6, base: { cx: 20.57, w: 27.0, bottom: 28.6 }, window: { x: 12.53, y: 12.73, w: 16.47, h: 3.8 }, muzzle: { x: 59.53, y: 13.97 } },
};
/** How deep the base sits in its ring, below the ring's top (units). */
GUN_ART.SEAT = 12;    // update318 (jj 8.12: „działka trochę niżej w soketach"): 2.5 u deeper — its foot goes down into the hole,
                      // behind the ring's front lip (GUN_ART.LIP), so the gun stands IN the socket, not on it.
                      // update250 (jj 21.11: „nowe działka niżej trochę, aby lepiej pasowały w slotach”): 9.5, was 5 — the base stood in the upper half of the ring’s hole, the dark of the hole in front of it; now it goes down to the hole’s front lip
/** The ring's front lip, below the ring's top (units): what of a seated gun is under it is down in the hole, not drawn. */
GUN_ART.LIP = 9.5;
/* IN THE COLOURS OF HER HULL (update303, jj 5.12: one colour did not suit every corporation's hull — bronze only
   Terra's, silver neither Phoenix's red nor Terra's): `tools/guns/tint_gun.py` repaints a gun in each shipyard's roof
   palette, `art/gun_<key>_<yard>.png`. The ship asks for her yard's; a gun without one keeps its own picture. */
GUN_ART.YARDS = ['terra', 'aquarius', 'pegasus', 'phoenix'];
/** The gun's picture and its measures, or null — in `yard`'s colours when there is that picture. */
Weapon.hullArt = function (key, yard = null) {
  const A = GUN_ART[key];
  if (!A || typeof Assets === 'undefined' || !Assets.source) return null;
  const own = (n) => Assets.source(n) === 'file' ? Assets.get(n) : null;
  const img = (yard && GUN_ART.YARDS.includes(yard) ? own(`gun_${key}_${yard}`) : null) || own('gun_' + key);
  return img && img.width ? { img, A } : null;
};
/** The drawn gun at its mount `m` ({ x, y, w, h, dir, art }): the picture (mirrored for theirs), kicked back by its
 *  recoil, the charge lit in its window, the lens glowing when it is ready. */
Weapon.prototype.drawArt = function (ctx, m) {
  const { img, A } = m.art, dir = m.dir, kick = -dir * 1.6 * (this.recoil ?? 0);
  const sm = ctx.imageSmoothingEnabled;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  /* DOWN IN ITS SOCKET (update318): the foot under the ring's front lip is in the hole — not drawn */
  if (m.ring && isFinite(m.ring.top)) {
    const lip = m.ring.top + GUN_ART.LIP;
    ctx.beginPath(); ctx.rect(m.x - A.w, m.y - A.h, A.w * 3, lip - (m.y - A.h)); ctx.clip();
  }
  if (dir > 0) ctx.drawImage(img, m.x + kick, m.y, A.w, A.h);
  else { ctx.translate(m.x + A.w + kick, m.y); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0, A.w, A.h); }
  /* WHAT IS IN THE TUBES (update308, jj 7.12: „w rakietach jest grafika rakiet w lufie — powinna być tylko, jak jest załadowane,
     gotowe"): in the art's own units, inside the same flip. Missiles: the noses in the mouths only while loaded — an empty
     launcher shows dark tubes. Torpedo: a warhead in the mouth when one is loaded. */
  if (A.mouths) {
    const full = this.armed || this.loaded;
    const ox = dir > 0 ? m.x + kick : 0, oy = dir > 0 ? m.y : 0;
    A.mouths.forEach(q => {
      if (A.load === 'missile' && !full) {
        ctx.fillStyle = '#0b0c10'; ctx.fillRect(ox + q.x, oy + q.y, q.w, q.h);
        ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(ox + q.x, oy + q.y, q.w, 0.6);
      } else if (A.load === 'torpedo' && full && ctx.ellipse) {
        const cx = ox + q.x + q.w / 2, cy = oy + q.y + q.h / 2;
        ctx.fillStyle = '#6d7480'; ctx.beginPath(); ctx.ellipse(cx, cy, q.w * 0.42, q.h * 0.42, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#aeb6c2'; ctx.beginPath(); ctx.ellipse(cx - q.w * 0.08, cy - q.h * 0.1, q.w * 0.22, q.h * 0.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = this.powered ? '#33f0e0' : '#1b6f69'; ctx.lineWidth = 0.7;
        ctx.beginPath(); ctx.ellipse(cx, cy, q.w * 0.42, q.h * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
      }
    });
  }
  ctx.restore();
  ctx.imageSmoothingEnabled = sm;
  if (!this.powered) {                                     // no power: the steel goes dull
    ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#05070b';
    const lipH = m.ring && isFinite(m.ring.top) ? m.ring.top + GUN_ART.LIP - m.y - 1 : A.h - 2;     // not over the ring (update318)
    ctx.fillRect(m.x + 1, m.y + 1, A.w - 2, Math.min(A.h - 2, lipH)); ctx.restore();
  }
  const col = (Renderer.weaponStyleColor?.(this.defKey, this.def.type)) || Renderer.weaponColor?.(this.def.type) || '#ff2d44';
  const W = A.window, wx = (dir > 0 ? m.x + W.x : m.x + A.w - W.x - W.w) + kick, wy = m.y + W.y;
  const secs = this.chargeSeconds(), done = this.powered ? Utils.clamp(this.charge, 0, 1) : 0;
  const lit = this.armed ? _lighten(col, 0.45) : col;
  const pad = 0.7, gap = 0.6, iw = W.w - pad * 2, ih = W.h - pad * 2;
  const seg = (iw - gap * (secs - 1)) / secs;
  for (let i = 0; i < secs; i++) {
    const k = dir > 0 ? i : secs - 1 - i;                  // they fill from the back of the gun to the barrel
    const sx = wx + pad + k * (seg + gap), f = Utils.clamp(done * secs - i, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(sx, wy + pad, seg, ih);
    if (f > 0) {
      ctx.fillStyle = lit;
      if (dir > 0) ctx.fillRect(sx, wy + pad, Math.max(0.4, seg * f), ih);
      else ctx.fillRect(sx + seg - Math.max(0.4, seg * f), wy + pad, Math.max(0.4, seg * f), ih);
    }
  }
  this._hullGauge = { x: wx, y: wy, w: W.w, h: W.h, segmented: true };
  if (this.armed && this.powered) {                       // ready: the lens glows
    const mx = (dir > 0 ? m.x + A.muzzle.x : m.x + A.w - A.muzzle.x) + kick - dir * 1.5, my = m.y + A.muzzle.y;
    const pulse = 0.6 + 0.4 * Math.sin((typeof performance !== 'undefined' ? performance.now() : Date.now()) / 160);
    const g = ctx.createRadialGradient(mx, my, 0, mx, my, 5);
    g.addColorStop(0, `rgba(255,120,130,${(0.7 * pulse).toFixed(3)})`); g.addColorStop(1, 'rgba(255,60,80,0)');
    ctx.fillStyle = g; ctx.fillRect(mx - 5, my - 5, 10, 10);
  }
};
if (typeof window !== 'undefined') window.GUN_ART = GUN_ART;

Weapon.HULL_GAUGE = { w: 18, h: 3, inset: 3 };
Weapon.prototype._drawHullCharge = function (ctx, x, y, w, h, dir, col, secs) {
  const G = Weapon.HULL_GAUGE;
  const gx = dir > 0 ? x + G.inset : x + w - G.inset - G.w;   // on the housing, away from the muzzle
  const gy = Math.round(y + h / 2 + 1);
  const done = (this.powered ? Utils.clamp(this.charge, 0, 1) : 0);
  const lit = this.armed ? _lighten(col, 0.45) : col;
  // the slot
  ctx.fillStyle = 'rgba(4,6,12,0.95)';
  ctx.fillRect(gx - 1, gy - 1, G.w + 2, G.h + 2);
  const seg = (G.w - (secs - 1)) / secs;
  if (seg >= 2) {
    for (let i = 0; i < secs; i++) {
      const sx = gx + i * (seg + 1);
      const f = Utils.clamp(done * secs - i, 0, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.fillRect(sx, gy, seg, G.h);
      if (f > 0) { ctx.fillStyle = lit; ctx.fillRect(sx, gy, Math.max(1, seg * f), G.h); }
    }
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.fillRect(gx, gy, G.w, G.h);
    if (done > 0) { ctx.fillStyle = lit; ctx.fillRect(gx, gy, Math.max(1, G.w * done), G.h); }
    ctx.fillStyle = 'rgba(4,6,12,0.8)';
    for (let i = 1; i < secs; i++) ctx.fillRect(Math.round(gx + G.w * i / secs), gy, 1, G.h);
  }
  this._hullGauge = { x: gx, y: gy, w: G.w, h: G.h, segmented: seg >= 2 };
};

/** How fast a kicked barrel runs back out, per second (1 → 0 in a quarter). */
Weapon.RECOIL_RETURN = 4;

// ── Weapon shop / loot pool ───────────────────────────────

function randomWeaponDrop(sector = 1) {
  const pool = Object.entries(WEAPON_DEFS)
    .filter(([k, d]) => d.cost > 0 && d.cost <= 40 + sector * 20 && (d.minSector ?? 1) <= sector);
  if (!pool.length) return null;
  const [key] = Utils.pick(pool);
  return key;
}

function getWeaponDef(key) { return WEAPON_DEFS[key] || null; }

/**
 * WHAT ONE SHOT EATS OUT OF THE HOLD (update94). Missiles and torpedoes
 * are two ammunitions in two racks — "do wyrzutni rakiet rakieta, do
 * wyrzutni torped torpeda" — and every place that asks "has this gun got
 * its rounds" asks here, so a third kind is one line.
 * Returns { kind, use, word } or null for a gun that eats nothing.
 */
function weaponAmmo(def) {
  if (!def) return null;
  if ((def.torpedoUse ?? 0) > 0) return { kind: 'torpedoes', use: def.torpedoUse, word: 'torpedo' };
  if ((def.missileUse ?? 0) > 0) return { kind: 'missiles',  use: def.missileUse, word: 'missile' };
  return null;
}
function allWeaponKeys()   { return Object.keys(WEAPON_DEFS); }

/**
 * The stat line for a gun, as data.
 *
 * Every surface that describes a weapon — the station shop, the base
 * armoury, the combat HUD — used to hand-roll its own string, which is
 * how POWER ended up with a bolt beside it and DMG ended up as a bare
 * digit. One list, one order, one icon per stat, everywhere.
 *
 * `chargeTime` may be overridden with the CREW-ADJUSTED figure so a
 * readout can show what the gun will really do with this gunner on it,
 * rather than the number off the factory plate.
 */
function weaponStatChips(def, { chargeTime = null } = {}) {
  if (!def) return [];
  const ct = chargeTime == null ? def.chargeTime : chargeTime;
  const shownCt = Math.round(ct * 10) / 10;
  const chips = [];
  const push = (key, icon, label, value, col, extra = {}) =>
    chips.push(Object.assign({ key, icon, label, value: String(value), col }, extra));

  // Only what this gun actually DOES. A chip that says "0" teaches the
  // player nothing; a chip that is absent says "this is not what it is
  // for", which is the whole point of the classes.
  const hull = def.hull_damage ?? def.damage ?? 0;
  if (hull > 0) push('dmg', 'dmg', 'DMG', hull, '#ff5566');

  const pierces = def.pierceShields ?? (def.type === 'missile' || def.type === 'cannon');
  if (pierces) push('shield', 'shield', 'SHIELDS', 'bypass', '#9fdcff');
  else {
    const sd = def.shieldDamage ?? def.shield_damage ?? 1;
    if (sd > 0) push('shield', 'shield', 'SHIELD', `-${sd}`, '#4db8ff');
  }

  const mod = def.moduleDamage ?? def.damage ?? 0;
  if (mod > 0) push('module', 'hull', 'MODULE', `-${mod}`, '#ffb020');

  const cd = def.crewDamage;
  if (cd && cd[1] > 0) push('crew', 'shots', 'CREW', `${cd[0]}-${cd[1]}`, '#3aff6a');

  if (def.stunTime > 0) push('stun', 'power', 'STUN', `${def.stunTime}s`, '#8fd4ff');

  push('charge', 'charge', 'CHARGE', `${shownCt}s`, '#4db8ff',
       { boosted: chargeTime != null && shownCt < def.chargeTime });
  push('power', 'power', 'POWER', def.powerCost ?? 0, '#ffb020');
  if ((def.shots ?? 1) > 1) push('shots', 'shots', 'SHOTS', def.shots, '#1aff8c');
  if (def.missileUse) push('ammo', 'ammo', 'AMMO', `${def.missileUse} msl`, '#ff7c20');
  if (def.torpedoUse) push('ammo', 'ammo', 'AMMO', `${def.torpedoUse} trp`, '#4dd8c0');
  if (def.type === 'torpedo') push('armor', 'hull', 'ARMOUR', 'breaks', '#c8d8f0');
  if (def.fireChance > 0.12) push('fire', 'dmg', 'FIRE', `${Math.round(def.fireChance * 100)}%`, '#ff7c20');
  if (def.breachChance > 0.12) push('breach', 'hull', 'BREACH', `${Math.round(def.breachChance * 100)}%`, '#ff2d44');
  return chips;
}

if (typeof window !== 'undefined') { window.weaponStatChips = weaponStatChips; window.weaponAmmo = weaponAmmo; }
