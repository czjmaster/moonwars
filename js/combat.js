/* ============================================================
   MOON WARS — combat.js
   Battle state machine.
   Manages the combat loop between player and enemy ship:
   enemy AI targeting, auto-fire, boarding, retreat logic.
   ============================================================ */

'use strict';

// ── Combat state ──────────────────────────────────────────

const COMBAT_STATE = {
  IDLE:      'idle',       // no combat
  ENTERING:  'entering',   // ships flying in
  ACTIVE:    'active',     // combat ongoing
  VICTORY:   'victory',    // player won
  DEFEAT:    'defeat',     // player lost
  RETREATING:'retreating', // player is retreating
  ENEMY_FLED:'enemy_fled', // the ENEMY escaped
  FLED:      'fled',       // escaped
};

/* ── AN ASTEROID FIELD (update100, package C) ─────────────────
 *
 * jj: a condition of the fight on a node, like the nebula — every so
 * often a rock comes in and can hit a module. It falls on BOTH ships,
 * as the nebula starves both reactors. A rock is an ordinary projectile
 * with its own def, so everything a hit already does — evasion, the
 * bubble, the plate, a breach, a man in the room — happens to it the
 * same way, through `Ship.receiveHit`, and no second damage path exists.
 *
 * It is warned: `WARN` seconds before a rock, the room it will hit is
 * known (`asteroids.warn`) and drawn, so a crew can step out of it.
 * The state lives HERE, cleared by begin() and end() — a flag in game.js
 * would have to be remembered at every exit from a fight (the nebula's
 * `_nebulaCombat` is cleared in six places).
 */
const ASTEROID = {
  FIRST:    [5, 8],          // seconds to the first rock
  INTERVAL: [7, 12],         // between rocks
  WARN:     1.6,             // the target is shown this long before
  SPEED:    240,
  PLAYER_SHARE: 0.5,         // the rock falls on us half the time
  DEF: {
    label: 'Asteroid', type: 'asteroid',
    damage: 1, hull_damage: 1, moduleDamage: 1, shieldDamage: 1,
    pierceShields: false, breachChance: 0.3, crewDamage: [5, 15],
  },
};

// ── Enemy AI difficulty levels ────────────────────────────

const AI_DEFS = {
  easy:   { fireDelay: 1.5, targetRandom: 0.6, retreatHull: 0 },
  normal: { fireDelay: 1.0, targetRandom: 0.3, retreatHull: 0 },
  hard:   { fireDelay: 0.7, targetRandom: 0.1, retreatHull: 0 },
  boss:   { fireDelay: 0.5, targetRandom: 0.0, retreatHull: 0 },
};

class Combat {
  constructor() {
    this.state        = COMBAT_STATE.IDLE;
    this.playerShip   = null;
    this.enemyShip    = null;

    // All in-flight projectiles across both ships
    this._projectiles = [];

    // Enemy AI
    this._ai           = AI_DEFS.normal;
    this._aiFireTimers = [];    // one per enemy weapon
    this._aiTargetRoom = null;  // which player room AI is aiming at

    // Retreat
    this._retreatTimer = 0;
    this._retreatCost  = 0;   // fuel cost

    // Enter animation
    this._enterTimer   = 0;
    this._enterDone    = false;

    // Outcome
    this.scrapReward   = 0;
    this.weaponDrop    = null;

    // Timers
    this._stateTimer   = 0;
  }

  // ── Start / stop ─────────────────────────────────────────

  begin(playerShip, enemyShip, difficulty = 'normal') {
    this.state       = COMBAT_STATE.ENTERING;
    this.playerShip  = playerShip;
    this.enemyShip   = enemyShip;
    this._ai         = AI_DEFS[difficulty] || AI_DEFS.normal;
    this.school = 0; this._schoolPaid = false;   // chapter 1's school fight, set by game.js after (update366)
    this.noEscape = false;                       // the first contract's first ships do not run, set by game.js after (update394)
    this._projectiles = [];
    if (typeof WeaponArt !== 'undefined') WeaponArt.clear();   // no scorch from the last fight
    if (typeof PixFX !== 'undefined') PixFX.clear();           // …and no blast of the last one still playing (update286)
    this._enterTimer  = 0;
    this._stateTimer  = 0;

    // A NEW BATTLE, for both hulls: re-lock every door against boarders
    // and put one more action on every living crew member's record.
    // This is the single place every fight passes through exactly once.
    [playerShip, enemyShip].forEach(sh => sh?.onBattleStart?.());
    /* NOTHING COMES BACK FOR A FIGHT ANY MORE (update182, jj 30.10:
       "tak jak napisałeś"). Knowledge is +1 a jump and paid for combos
       during the fight (CrewTalk); the 30% after a fight is gone.
       FINISH HER! watches every fight from here (finish.js). */
    if (typeof Finish !== 'undefined') Finish.begin(enemyShip, { boss: (AI_DEFS[difficulty] || AI_DEFS.normal) === AI_DEFS.boss });
    /* THE TANKS RUN ON THE FIGHT'S CLOCK (update191): the O₂ module draws
       from its air tank, a damaged module leaks — both hulls. Hers come full. */
    if (typeof Tanks !== 'undefined') {
      [playerShip, enemyShip].forEach(sh => { if (sh) { Tanks.ensure(sh); sh._tankLive = true; } });
    }
    /* THE CHASE (update188): the gap opens and closes with the two speeds. */
    this.chase = { gap: 0, vPlayer: 0, vEnemy: 0, on: false, why: null };
    /* No field until the fight says so (`startAsteroidField`). */
    this.asteroids = null;

    // Initialise AI fire timers
    this._aiFireTimers = enemyShip.weapons.map(() => 0);

    /* THE TRACTOR (update171). A hull with a working beam holds you: no
       jump, no retreat (see `tractorLocked`). Customs hold their fire
       until somebody hurts them (`customsProvoked`).
       NO CLOCK ANY MORE (update231): the beam holds a drive up to
       `holdPerLevel` × its powered levels, and the patrol TALKS
       (js/patrol.js) — `patrolRelease` is set when she lets you go. */
    const tr = enemyShip.getSystem?.('tractor');
    this.tractor = tr ? { wasLocked: false, everHeld: false, notice: null } : null;
    this.patrolRelease = false;
    /* THE CREW TALK, AND THE STREAK, START OVER (update173). */
    if (typeof CrewTalk !== 'undefined') CrewTalk.reset();
    /* THE MUSIC FOLLOWS THE FIGHT (update172) — see `mood`. */
    this._moodBoarders = false;
    this._moodTractor  = false;
    this._moodCalmT    = 0;
    this._moodLevel    = null;
    this.customsProvoked = false;
    this._customsHull0 = enemyShip.hull;
    this._shotAtEnemy = false;
    this._fieldHitEnemy = false;

    /* Surrender machinery (rebuilt update62).
       `_hullRolled` is the ONE hull roll; `_surrenderMade` is whether a
       decision was actually put to the player. They are separate on
       purpose: a hull roll that comes up short must not stop a crew
       that is later beaten off its feet from striking. */
    this._hullRolled       = false;
    this._surrenderMade    = false;
    this.surrenderOffer    = false;
    // Their hull is intact and nobody has been told otherwise yet.
    this.enemyDown        = false;
    this._boardersNotice  = false;

    // Escape machinery
    this.RETREAT_TIME       = 9.0;   // player jump spool-up
    this._escapeRolled      = false;
    this._aloneRolled       = false;   // update127: the last man runs, once
    this.enemyEscapeActive  = false;
    this._enemyEscapeT      = 0;
    this.ENEMY_ESCAPE_TIME  = 11.0;
    this.BURN_GONE          = 1.6;    // update268: s of a lit FULL BURN before they are gone (update278: 3 → 1,6 — jj: „z opóźnieniem")
    this.VOLLEY_WAIT        = 2.5;    // update279: s a ready gun waits for the others to fire together
    this.JUMP_OUT           = 0.9;    // update278: s of her jumping out — the hull streaks away and is gone
    this._jumpOutT          = null;
    this._jumpedOut         = false;  // update285: she is through — drawn no more
    this._boomOffset        = null;   // update287: shot down as she jumped — where she was drawn
    this._escapeNotice      = false; // one-shot flag for the game layer
    /* The wreckage of the LAST fight is not this one's (update93b). */
    this.salvage            = null;
    this._salvageRolled     = false;   // the wreckage is rolled once per fight
    this._downHandled       = false;   // and their hull going is handled once
    /* WHY THEY RUN (update93): 'hull' — beaten below 45%; 'stalemate'
       — STALEMATE_SECONDS without hurting us. The player's rule:
       "wróg ucieka po 60 s bez zadanych obrażeń". */
    this.escapeWhy          = null;
    this.STALEMATE_SECONDS  = 60;
    this.GROUND_STALEMATE   = 150;     // update259: a bunker or a mech nobody can hurt — the fight goes quiet
    this._groundT           = 0;
    this._groundHarm        = null;
    this._groundHull        = null;
    this._noHarmT           = 0;
    this._harmSeen          = (typeof Ship !== 'undefined' && Ship.harmToPlayer) ? Ship.harmToPlayer() : 0;

    // Random scrap reward
    const sector = Save.getRun()?.sector ?? 1;
    this.scrapReward = Utils.randInt(10 + sector * 5, 30 + sector * 10);
    this.weaponDrop  = Math.random() < 0.25 ? randomWeaponDrop(sector) : null;

    Audio.playMusic('combat');
  }

  end() {
    this._jumpOutT = null; this._burnGoneT = 0; this._jumpedOut = false; this._boomOffset = null;   // update278, 285, 287
    if (typeof Finish !== 'undefined') Finish.end();     // update182
    if (typeof Patrol !== 'undefined') Patrol.end();     // update231
    if (this.playerShip) this.playerShip.inspectors = null;
    [this.playerShip, this.enemyShip].forEach(sh => { if (sh) sh._tankLive = false; });   // update191
    /* THE HATCHES SHUT BEHIND US (update242, jj 17.11: „światełko po powrocie z lootingu skrzyń dalej świeci na
       czerwono, a jest zamknięte — powinno być pomarańczowe"): a hatch cycling for a man back from the wreckage
       when we jumped stood open on the map for good — no fight, no door updates — its lamp red. Every door not
       left open by hand ends the fight shut, and every lock is ours again. */
    this.playerShip?.settleDoors?.();
    /* every fighter home on her platform, the lifts up (update250) */
    if (typeof Fighters !== 'undefined') { Fighters.settle(this.playerShip); Fighters.settle(this.enemyShip); }
    this._projectiles = [];
    this.state        = COMBAT_STATE.IDLE;
    this.playerShip   = null;
    this.enemyShip    = null;
    this.asteroids    = null;           // the field ends with the fight
    Audio.setAmbience({ fire: 0, breach: 0 });   // the roar and the hiss go with it (update172)
    Audio.stopMusic(1.5);
  }

  /* ── The asteroid field ─────────────────────────────────── */

  /** Make this fight one fought in an asteroid field. */
  startAsteroidField() {
    this.asteroids = { t: Utils.randFloat(ASTEROID.FIRST[0], ASTEROID.FIRST[1]),
                       warn: null, rocks: 0 };
    return this.asteroids;
  }

  /** Where the next rock will fall: a side and a room, or null. */
  _pickRockTarget() {
    const sides = [];
    if (this.playerShip && !this.playerShip.destroyed && this.playerShip.hull > 0) sides.push('player');
    if (this.enemyShip && !this.enemyShip.destroyed && this.enemyShip.hull > 0) sides.push('enemy');
    if (!sides.length) return null;
    const side = sides.length === 1 ? sides[0]
               : (Math.random() < ASTEROID.PLAYER_SHARE ? 'player' : 'enemy');
    const ship = side === 'player' ? this.playerShip : this.enemyShip;
    const rooms = (ship.rooms ?? []).filter(r => r && r.w > 0 && r.h > 0);
    if (!rooms.length) return null;
    return { side, roomId: Utils.pick(rooms).id };
  }

  _updateAsteroids(dt) {
    const A = this.asteroids;
    if (!A) return;
    A.t -= dt;
    if (!A.warn && A.t <= ASTEROID.WARN) A.warn = this._pickRockTarget();
    if (A.t > 0) return;
    const w = A.warn || this._pickRockTarget();
    A.warn = null;
    A.t = Utils.randFloat(ASTEROID.INTERVAL[0], ASTEROID.INTERVAL[1]);
    if (!w) return;
    const ship = w.side === 'player' ? this.playerShip : this.enemyShip;
    const room = ship?.getRoomById?.(w.roomId);
    if (!room || ship.destroyed || ship.hull <= 0) return;
    const tx = room.cx, ty = room.cy;
    const p = new Projectile({
      x: tx + Utils.randFloat(-260, 260), y: -40, targetX: tx, targetY: ty,
      speed: ASTEROID.SPEED, type: 'asteroid', def: ASTEROID.DEF,
      /* `fromPlayer` decides WHICH hull receives it (_updateProjectiles):
         a rock for the enemy travels as if we had fired it. */
      fromPlayer: w.side === 'enemy',
    });
    p.fromField = true;            // a rock is nobody's shot (Ship.receiveHit)
    this._projectiles.push(p);
    A.rocks++;
  }

  initiateRetreat(fuelCost = 1) {
    if (this.state !== COMBAT_STATE.ACTIVE) return false;
    if (this.enemyDown) return false;      // her hull is gone: nothing to run from (update287)
    this.state         = COMBAT_STATE.RETREATING;
    this._retreatTimer = 0;
    this._retreatTimer = 0;
    this._retreatCost  = fuelCost;
    return true;
  }

  // ── Update ───────────────────────────────────────────────

  update(dt) {
    if (this.state === COMBAT_STATE.IDLE) return;
    /* SHE IS JUMPING OUT (update278): the last JUMP_OUT seconds of her escape — nothing
       of the fight runs on her any more; the shots in the air still fly. */
    /* …UNLESS SHE IS SHOT DOWN AS SHE GOES (update287, jj 2.12: „zniszczyłem statek przeciwnika… przeniosło mnie na
       mapę… wrak i skrzynki zniknęły"): a shot already in the air that takes her hull in those seconds kills her —
       she does not get away with it. The jump is called off and the fight below sees her die: the wreckage, the
       crates, and the decks to clear of her boarders. Where she was drawn is kept for the blast. */
    if (this._jumpOutT != null && this.state === COMBAT_STATE.ACTIVE && this.enemyShip &&
        (this.enemyShip.hull <= 0 || this.enemyShip.destroyed) && !this.enemyShip.doomed) {
      this._boomOffset = this.escapeOffset();
      this._jumpOutT = null;
      this.enemyShip.fullBurn = false;
    }
    if (this._jumpOutT != null && this.state === COMBAT_STATE.ACTIVE) {
      this._jumpOutT += dt;
      this._updateProjectiles(dt);
      if (this._jumpOutT >= this.JUMP_OUT) { this._jumpOutT = null; this._jumpedOut = true; this.state = COMBAT_STATE.ENEMY_FLED; }
      return;
    }

    this._stateTimer += dt;

    switch (this.state) {
      case COMBAT_STATE.ENTERING:   this._updateEntering(dt);   break;
      case COMBAT_STATE.ACTIVE:     this._updateActive(dt); this._updateAsteroids(dt); break;
      case COMBAT_STATE.RETREATING: this._updateRetreating(dt); break;
      /* OUR FIGHTER FLIES ON AFTER THE WIN (update289, autoplay: the win came with her out — she hung in the air, and
         RECALL did nothing, until the jump): the fight is over, so she flies as she does on the map — RECALL brings her
         home, anything else keeps her loitering under the keel. */
      case COMBAT_STATE.VICTORY:    if (typeof Fighters !== 'undefined') Fighters.idle(dt, this.playerShip); break;
      case COMBAT_STATE.DEFEAT:     /* handled by Game */        break;
    }

    // Always update projectiles
    this._updateProjectiles(dt);

    if (this.state === COMBAT_STATE.ENTERING || this.state === COMBAT_STATE.ACTIVE ||
        this.state === COMBAT_STATE.RETREATING) this._updateMood(dt);
    /* THE HISS FOLLOWS THE HOLE AFTER THE FIGHT TOO (update186, jj 31.10:
       "naprawiłem dziurę, a dźwięk uciekającego powietrza dalej działa").
       Won, their hull gone, our men patching up and cutting crates: the
       fire and the breach sound still read OUR deck, every frame. */
    else if (typeof Audio !== 'undefined' && Audio.setAmbience) {
      const m = this.mood();
      if (m) Audio.setAmbience({ fire: m.fires, breach: m.breaches });
    }
  }

  /**
   * HOW THE FIGHT FEELS (update172), as the music hears it.
   * `danger` is jj's "źle": our hull under MOOD.DANGER_HULL, a fire, an
   * open breach, or boarders on our deck (or on their way). Tension:
   * 0 once their hull is gone and our decks are clear, 2 in danger,
   * 1 otherwise.
   */
  mood() {
    const P = this.playerShip;
    if (!P) return null;
    const hullFrac = P.hullMax > 0 ? P.hull / P.hullMax : 1;
    const fires    = (P.fires?.fires ?? []).filter(f => f && !f.out).length;
    const breaches = (P.breaches?.breaches ?? []).filter(b => b && !b.sealed).length;
    const boarders = this.intrudersAboard();
    const danger   = hullFrac < Combat.MOOD.DANGER_HULL || fires > 0 || breaches > 0 || boarders;
    const tension  = (this.enemyDown && !boarders) ? 0 : danger ? 2 : 1;
    return { tension, danger, hullFrac, fires, breaches, boarders };
  }

  /** Tell the band. Danger is let go of only after MOOD.CALM_HOLD
   *  quiet seconds, so one fire put out does not flick the drums off
   *  and on. Boarders arriving and a tractor taking hold are each
   *  said once, as they happen. */
  _updateMood(dt) {
    if (typeof Audio === 'undefined' || !Audio.setTension) return;
    const m = this.mood();
    if (!m) return;
    let level = m.tension;
    if (level === 2) this._moodCalmT = 0;
    else {
      this._moodCalmT += dt;
      if (this._moodLevel === 2 && this._moodCalmT < Combat.MOOD.CALM_HOLD) level = 2;
    }
    this._moodLevel = level;
    Audio.setTension(level);
    Audio.setAmbience({ fire: m.fires, breach: m.breaches });
    if (m.boarders && !this._moodBoarders) Audio.stinger('boarding');
    this._moodBoarders = m.boarders;
    if (!this._moodTractor && this.tractorLocked()) { this._moodTractor = true; Audio.stinger('tractor'); }
  }

  _updateEntering(dt) {
    this._enterTimer += dt;
    if (this._enterTimer >= 1.5) {
      this.state = COMBAT_STATE.ACTIVE;
    }
  }

  _updateActive(dt) {
    if (!this.playerShip || !this.enemyShip) return;

    // Check win/lose. Hull gone = defeat outright. "No crew aboard"
    // is NOT decided here — the player may have sent everyone on a
    // boarding action; game.js owns that check because it can see the
    // boarding party and crew fighting on the enemy hull.
    if (this.playerShip.hull <= 0 || this.playerShip.destroyed) {
      this.state = COMBAT_STATE.DEFEAT;
      Audio.stinger('defeat');
      Audio.playMusic('explore');
      return;
    }
    /* THE HULL IS NOT THE BATTLE (update54).
     *
     * Victory used to be declared the instant the enemy hull reached
     * zero — while their boarding party was still swinging axes in our
     * medbay. The fight ended, the loot screen came up, and the men on
     * our deck were tidied away by the machinery rather than beaten.
     * A player who REFUSES a surrender and then blows the ship apart
     * had, in effect, won by pressing the button they were already
     * pressing.
     *
     * So: the ship dies when its hull dies — it explodes, it stops
     * shooting, there is nothing left to shoot back at — but the
     * BATTLE ends only once nobody of theirs is left standing on our
     * deck. Two separate facts, and the second one is the one the
     * victory screen waits on.
     */
    /* AN ECLIPSE IS PLAYED TO ITS END (update193): a doomed hull does not go
       before its film is over — a rock or a fire that would finish her now
       leaves her one point; Finish takes the hull when the scene ends. */
    if (this.enemyShip.doomed && this.enemyShip.hull <= 0 && !this.enemyShip.destroyed) this.enemyShip.hull = 1;
    if (this.enemyShip.hull <= 0 || this.enemyShip.destroyed) {
      if (!this.enemyDown) {
        this.enemyDown = true;
        this.enemyShip.destroyed = true;
        /* THE ROCKS STOP WITH THEIR HULL (update186, jj 31.10: "po walce pas
           meteorytów nie znika, nawet jak przeszukujemy po zniszczeniu,
           asteroidy dalej działają"). Searching the wreckage is not a fight
           among the rocks; a rock already in the air still lands. */
        this.asteroids = null;
        /* …AND EACH IN ITS OWN WAY (update388): the halves of a MELTDOWN, the wreck on the plain — and no blast at
           all for a hull that boiled away or fell to ash */
        const _fs = this.enemyShip.fatality && typeof Finish !== 'undefined' ? Finish.scene() : null;
        if (!(_fs && typeof FinishFX !== 'undefined' && !(typeof Iso !== 'undefined' && Iso.on()) && FinishFX.blast(_fs))) this._shipBoom(this.enemyShip, this.enemyShip.fatality ? 3.5 : 2.0);   // a FATALITY goes up bigger (update182)
        if (!_fs || Finish.goesUp()) { Audio.sfx.explosion(); Camera.shake(16, 0.6); }
      }
      if (!this.intrudersAboard()) {
        this._onVictory();
        return;
      }
      if (!this._boardersNotice && typeof UI !== 'undefined') {
        this._boardersNotice = true;
        UI.notify('Their ship is gone — but their boarders are still aboard. Clear the decks!', 'alert');
      }
      /* A wreck does not aim. Everything below this line is the enemy
         SHIP acting, and it has stopped being a ship. Ours still flies (update289): the same as after the win. */
      if (typeof Fighters !== 'undefined') Fighters.idle(dt, this.playerShip);
      return;
    }

    /* ── THE TANKS LEAK (update191): a damaged O₂ module or drive loses
       its tank, and where it runs there may be fire. ── */
    if (typeof Tanks !== 'undefined') { Tanks.update(this.playerShip, dt); Tanks.update(this.enemyShip, dt); }
    /* ── THE FIGHTERS (update250): every hangar's lift and fighter, both sides (js/fighters.js) ── */
    if (typeof Fighters !== 'undefined') Fighters.update(dt, this);

    /* ── THE CHASE (update188) ── the faster hull sets the gap; her last
       room off the right edge of the screen and she has got away. */
    if (typeof Chase !== 'undefined' && this.chase) {
      if (this._ai === AI_DEFS.boss) this.enemyShip.isBoss = true;
      let W = (typeof Renderer !== 'undefined' && Renderer.getWidth) ? Renderer.getWidth() : 1280;
      if (typeof Lens !== 'undefined') W = Lens.at(W).x;                     // the screen's edge, in the hulls' own pixels (update391)
      const _i3 = typeof Iso !== 'undefined' && Iso.on() && Iso.has(this.enemyShip); this.chase.min = _i3 ? Iso.CLOSE : null;      // in 3D her drives would burn into our bow (update401)
      this.chase.max = this.noEscape ? (_i3 ? Iso.stay(this.enemyShip) : CHASE.STAY_GAP) : null;                // she keeps ahead, never away (update394)
      if (Chase.step(this.chase, this.playerShip, this.enemyShip, dt, W) === 'escaped') {
        this.state = COMBAT_STATE.ENEMY_FLED;
        this.escapeWhy = 'outrun';
        if (typeof UI !== 'undefined') UI.notify('They outran us — her last module is off the screen.', 'warn');
        return;
      }
    }

    /* ── BEATEN, TWO WAYS, ONE DECISION (update62) ──────────
     *
     * A ship is beaten when its HULL is nearly gone, or when nobody
     * aboard it can still fight. The second one used to lead nowhere:
     * you could kill every hand on their deck and be offered nothing,
     * because the only trigger in the game read the hull. That is the
     * hole a boarding party fell into — clearing their decks was just
     * a slower gun.
     *
     * Both roads end at `_raiseSurrender`, so there is exactly one
     * place that decides a surrender is on the table, one flag the
     * game layer reads, and no way for the two to disagree.
     */
    /* …not while a MERCY is being settled (update182): they have
       already struck to the seal, and a second offer on top of it
       would open the old surrender window instead of the seal's. */
    if (!this._surrenderMade && !this._hullRolled &&
        this._ai !== AI_DEFS.boss && !(typeof Finish !== 'undefined' && Finish.busy()) &&
        this.enemyShip.hull <= this.enemyShip.hullMax * 0.3) {
      this._hullRolled = true;
      /* ACT III'S MA'AT (update314, `mercy`): in its contract they beg — once, whatever the odds or his name */
      const storyMercy = typeof Story !== 'undefined' && !!Story.current?.()?.mercy && !(typeof Save !== 'undefined' && Save.getRun?.()?.storyMercy);
      if (storyMercy) { Save.updateRun({ storyMercy: true }); this._raiseSurrender(); }
      else if (this.school) this._raiseSurrender();        // chapter 1's school fights: they always strike (update366)
      else if (this.noQuarter()) {
        /* NO QUARTER, AND HE IS TOLD WHY (update62). An offer that
           silently never comes is indistinguishable from a broken
           game, so the reason is said out loud, once, at the moment
           they would have struck. */
        if (typeof UI !== 'undefined') {
          UI.notify('They will not surrender to you. They know what you do to prisoners.', 'alert');
        }
      } else if (Math.random() < this.surrenderOdds()) {
        this._raiseSurrender();
      }
    }

    // …or try to RUN: needs their cockpit + engines alive. Rolled once
    // at ≤45% hull; never the boss, never while offering surrender.
    /* NOT A WRECK (update90b). A hulk's hull is always under 45%, so it
       rolled to run like a beaten ship and the player saw "FTL SPOOLING"
       over a derelict — a dead cockpit kept it from ever leaving, but the
       warning was a lie. Since 90a it has a working engine level too. */
    /* Nothing on the ground jumps away (update94): bunkers and mechs. */
    const grounded = !!this.enemyShip.layout?.grounded;
    const stays = grounded || this.noEscape;                  // …nor the first contract's first two (update394)
    if (!this._escapeRolled && !this.enemyShip.isDerelict && !stays &&
        this.enemyShip.hull <= this.enemyShip.hullMax * 0.45) {
      this._escapeRolled = true;
      if (this._ai !== AI_DEFS.boss && !this.surrenderOffer && Math.random() < 0.45) {
        this.enemyEscapeActive = true;
        this._enemyEscapeT     = 0;
        this._escapeNotice     = true;
        this.escapeWhy         = 'hull';
      }
    }
    /* ── A FIGHT THEY CANNOT WIN, THEY LEAVE (update93) ────────
     * Sixty seconds of nothing landing on us — a shot that reaches the
     * hull, a module or a man, or a blow from one of their boarders —
     * and they spool the drive. The same escape as the hull roll: the
     * same 11 s, the same bar, the same counter (kill the cockpit or
     * the engines). Never the boss, never a wreck, never while a
     * surrender is on the table. The clock waits while it is. */
    if (this._ai !== AI_DEFS.boss && !this.enemyShip.isDerelict && !stays && !this.enemyEscapeActive
        && !this.enemyShip.layout?.customs) {           // customs wait on purpose (update171)
      const seen = (typeof Ship !== 'undefined' && Ship.harmToPlayer) ? Ship.harmToPlayer() : 0;
      if (seen !== this._harmSeen) { this._harmSeen = seen; this._noHarmT = 0; }
      else if (!this.surrenderOffer) this._noHarmT += dt;
      if (this._noHarmT >= this.STALEMATE_SECONDS) {
        this.enemyEscapeActive = true;
        this._enemyEscapeT     = 0;
        this._escapeNotice     = true;
        this.escapeWhy         = 'stalemate';
      }
    }
    /* ── A DRAW ON THE GROUND (update259, autoplay: a mech whose armour our guns could not dent and whose guns could
     * not reach us — ten minutes of nothing, the He2 tank bled dry over it, and no way left out) ── A bunker or a mech
     * cannot run, so the stalemate above never ends it. When neither side has hurt the other for GROUND_STALEMATE
     * seconds — nothing of theirs landing on us, their hull not moving — it goes quiet and we fly on: no salvage, as
     * when a ship gets away. Any harm, either way, starts the clock over. */
    if (grounded && this._ai !== AI_DEFS.boss && !this.surrenderOffer) {
      const seen = (typeof Ship !== 'undefined' && Ship.harmToPlayer) ? Ship.harmToPlayer() : 0;
      const hull = this.enemyShip.hull;
      if (seen !== this._groundHarm || hull !== this._groundHull) { this._groundHarm = seen; this._groundHull = hull; this._groundT = 0; }
      else this._groundT = (this._groundT ?? 0) + dt;
      if (this._groundT >= this.GROUND_STALEMATE) {
        this.escapeWhy = 'ground';
        this.state = COMBAT_STATE.ENEMY_FLED;
        return;
      }
    }
    /* ── THE LAST MAN RUNS (update127, jj) ──────────────────────
     * One of theirs left alive, anywhere — the rest dead or taken —
     * and he spools the drive, whatever the hull says. Same bar, same
     * counter: kill the cockpit or the engines. Not the boss, not a
     * wreck, not on the ground, not while a surrender is on the table. */
    if (this._ai !== AI_DEFS.boss && !this.enemyShip.isDerelict && !stays &&
        !this.enemyEscapeActive && !this.surrenderOffer && !this._aloneRolled) {
      const left = this.enemyShip.crew.filter(c => c.alive && !c.isPet && !c.isPrisoner && !c.isPlayer && !c.isPest);
      const away = (typeof Ship !== 'undefined') && this.playerShip?.crew?.some(c => c.alive && !c.isPlayer && !c.isPrisoner);
      if (left.length === 1 && !away) {
        this._aloneRolled      = true;
        this.enemyEscapeActive = true;
        this._enemyEscapeT     = 0;
        this._escapeNotice     = true;
        this.escapeWhy         = 'alone';
      }
    }
    /* A DOOMED SHIP DOES NOT JUMP (update183): the FATALITY's scene has
       them — whatever roll above just spooled the drive is void. */
    if (this.enemyShip.doomed) this.enemyEscapeActive = false;
    if (this.enemyEscapeActive) {
      const ep = this.enemyShip.getSystem('piloting');
      const ee = this.enemyShip.getSystem('engines');
      const eok = ep && ee && !ep.isDisabled() && !ee.isDisabled();
      /* SOMEBODY HAS TO BE AT THE HELM (update127) — the rule our own jump
         keeps ("Nobody at the helm"). An empty cockpit HOLDS the spool
         rather than resetting it: a pilot off fixing the engines comes
         back to the bar where he left it. */
      const op = ep && this.enemyShip.consoleOperator ? this.enemyShip.consoleOperator(ep.roomId) : null;
      const helm = !!op && !op.isPlayer && !op.isPrisoner;
      if (!eok) {
        // Max-damaged drive = their charge resets; repairs restart it
        this._enemyEscapeT = 0;
      } else if (!helm) {
        /* held — nobody to fly her */
      } else if (typeof Chips !== 'undefined' && Chips.running('cone')) {
        /* FOUNDATION CONE (update102): anchored — their drive spools
           no further while it holds, but keeps what it had. */
      } else {
        this._enemyEscapeT += dt;
        if (this._enemyEscapeT >= this.ENEMY_ESCAPE_TIME) {
          /* IN A CHASE THEY DO NOT VANISH — THEY RUN (update194, jj: "statek
             znika nieraz na starej zasadzie, nie powinien — tylko jak się
             oddali od nas mocno"). The spool ends in a FULL BURN: their drive
             flat out, and they are gone only when the chase says so — off
             the edge of the screen. Kill their engines and the burn dies. */
          if (this.chase?.on) {
            this.enemyShip.fullBurn = true;
            this.enemyEscapeActive = false;
            this._enemyEscapeT = 0;
            this._burnNotice = true;
          } else {
            this._startJumpOut();
            return;
          }
        }
      }
    }

    /* A LIT FULL BURN IS THEIR WAY OUT (update268, jj 27.11: „jak full burn naładuje przeciwnik, to statek znika — jest
       ucieczka; teraz nie znika, tylko przyspiesza"): the burn shows for BURN_GONE seconds — her flame grows, she pulls
       away — and then she is gone, as a jump. Kill her engines (or her helm) in those seconds and the burn dies with them. */
    if (this.enemyShip.fullBurn && !this.enemyShip.destroyed && !this.enemyShip.doomed) {
      const ee = this.enemyShip.getSystem('engines');
      if (!ee || ee.isDisabled()) { this.enemyShip.fullBurn = false; this._burnGoneT = 0; }
      else {
        this._burnGoneT = (this._burnGoneT ?? 0) + dt;
        if (this._burnGoneT >= this.BURN_GONE) { this._burnGoneT = 0; this._startJumpOut(); return; }
      }
    } else this._burnGoneT = 0;

    // The tractor's hold (update171)
    if (this.tractor) this._updateTractor(dt);
    /* THE PATROL TALKS (update231): her calls, the scan, the search. */
    if (typeof Patrol !== 'undefined' && Patrol.active()) {
      Patrol.update(dt, this);
      if (this.state === COMBAT_STATE.ENEMY_FLED) return;
    }

    // Enemy AI
    this._updateAI(dt);
  }

  /* ── A HULL GOES UP (update286, jj 2.12: „wybuch zniszczenia statku przeciwnika") ── the pixel blast (js/pixfx.js
     'ship_boom'): her core blows, blasts race along her length, plates tumble off — at the middle of her rooms, where
     she is DRAWN (a chase or an escape draws her ahead of where she stands). A FATALITY (scale > 2.5) throws three
     more blasts after it. Without the sheet, the particle burst it always was. */
  _shipBoom(ship, scale = 2.0) {
    if (!ship || (typeof Iso !== 'undefined' && Iso.ownBlast?.(ship))) return;          // the 3D hull brings its own fire (update411)
    const b = ship.roomBounds?.() ?? { x: ship.worldX, y: ship.worldY, w: ship.spriteW, h: ship.spriteH };
    const ox = ((typeof Chase !== 'undefined' && Chase.drawOffset) ? Chase.drawOffset(this.chase) : 0)
             + (this._boomOffset ?? this.escapeOffset?.() ?? 0);         // shot down as she jumped: where she was (update287)
    const cx = b.x + b.w / 2 + ox, cy = b.y + b.h / 2;
    if (typeof PixFX !== 'undefined' && PixFX.spawn('ship_boom', cx, cy, { tag: 'boom' })) {
      if (scale > 2.5) [[-0.3, -0.25, 0.35], [0.32, 0.2, 0.6], [0, 0.3, 0.85]].forEach(([fx, fy, d]) =>
        PixFX.spawn('hit_torpedo', cx + fx * b.w, cy + fy * b.h, { delay: d, tag: 'boom' }));
      return;
    }
    Particles.explosion(ship.worldX + ship.spriteW / 2, ship.worldY + ship.spriteH / 2, scale);
  }

  /* ── SHE JUMPS OUT (update278, jj 30.11: „powinna być animacja przyśpieszenia i zniknięcia statku przeciwnika,
     jak ucieknie"). Her escape does not end with the hull simply gone from one frame to the next: for JUMP_OUT
     seconds she streaks off — faster every frame, stretched, a flash where she was — and only then is the fight
     over (ENEMY_FLED). `jumpOut()` is the 0..1 of it for the drawing, null when she is not jumping. */
  _startJumpOut() {
    if (this._jumpOutT != null || this._jumpedOut) return;
    this._jumpOutT = 0;
    /* the tear she leaves (update286): the pixel warp, from the middle of her hull where she is drawn as she goes */
    const e = this.enemyShip, b = e?.roomBounds?.();
    if (b && typeof PixFX !== 'undefined') {
      const ox = ((typeof Chase !== 'undefined' && Chase.drawOffset) ? Chase.drawOffset(this.chase) : 0) + this.escapeOffset();
      PixFX.spawn('warp_out', b.x + b.w / 2 + ox, b.y + b.h / 2, { tag: 'warp' });
    }
    if (this.enemyShip) { this.enemyShip.fullBurn = true; this.enemyShip._burnGlow = 1; }
    if (typeof Audio !== 'undefined') Audio.sfx?.foeJumpOut?.();
  }
  /* …and once she is through, she STAYS gone (update285, jj 1.12: „ucieczka statku przy burn dziwnie wygląda, nie
     działa płynnie"): the fight waits a moment for her last shots to land (game.js FLED_SHOTS_MAX), and in that moment
     she was drawn back where she had stood — whole, as if nothing had happened. `jumpOut()` is 1 from then on. */
  jumpOut() { return this._jumpedOut ? 1 : this._jumpOutT == null ? null : Math.min(1, this._jumpOutT / this.JUMP_OUT); }
  /** How far her hull is drawn ahead of where it stands, px (update278): a lit burn pulls her away a little faster
   *  each moment (BURN_GONE), and the jump-out flings her off the screen. */
  escapeOffset() {
    const j = this.jumpOut();
    /* ONE CURVE (update285): the burn pulls her 60 px ahead, faster and faster (60·b²: 75 px/s at its end); the jump
       goes on from there at that speed and adds its fling — no stop between the two (it used to start again from 0). */
    if (j != null) return Math.round(60 + 75 * j * (this.JUMP_OUT ?? 0.9) + 1500 * j * j * j);
    const b = this.enemyShip?.fullBurn ? Math.min(1, (this._burnGoneT ?? 0) / (this.BURN_GONE ?? 1.6)) : 0;
    return Math.round(60 * b * b);
  }

  /* ══ A SMARTER ENEMY (update279, jj 30.11: „zrób przeciwnika mądrzejszym" — and before: „przeciwnik słabo reaguje")
     Three things a captain does and theirs did not. On `normal` and up, never in sector 1's spread fire:
       · EACH GUN AT WHAT IT IS FOR (`_smartRoom`): a missile or a torpedo goes through the shields — it goes at our guns
         (the module running the most power), our helm when the guns are out; an ion at our shields; a laser at our
         shields while they hold a bar, at our guns when they are down; a beam (which a shield stops) at our guns or our
         air only once the shields are down. A module already wrecked is not shot at again.
       · A VOLLEY (`_holdForVolley`): with our shields up, a gun that is ready waits — up to VOLLEY_WAIT s — for the
         other shield-breakers that are nearly charged, so they land together and get through.
       · `_aiTargetRoom` itself moves off a module that is already wrecked. */
  /* from sector 2 (update281): the fights there are 'easy' (game.js _difficulty: easy to sector 2, normal from 3), so
     update279's captain first showed up in sector 3 — jj plays sectors 1–2. Sector 1 keeps its spread fire. */
  _smartOn() { return !this.scatterFire?.() && ((this._ai?.targetRandom ?? 1) < 0.5 || this._sector() >= 2); }
  _sector() { return (typeof Save !== 'undefined' ? (Save.getRun?.()?.sector ?? 1) : 1); }
  _wrecked(room) { const sy = room?.system; return !!sy && (sy.workingLevels ?? 1) <= 0; }
  _smartRoom(w, player) {
    if (!this._smartOn() || !player) return null;
    const type = w?.def?.type ?? 'laser', R = (t) => player.rooms.filter(r => r.type === t && !this._wrecked(r));
    const bars = player.shieldBars ?? 0;
    const guns = R('weapons').sort((a, b) => (b.system?.effectivePower?.() ?? 0) - (a.system?.effectivePower?.() ?? 0));
    const pick = (...lists) => { for (const l of lists) if (l.length) return l[0]; return null; };
    if (type === 'missile' || type === 'torpedo') return pick(guns, R('piloting'), R('shields'), R('oxygen'));
    if (type === 'ion') return bars > 0 ? pick(R('shields')) : pick(guns, R('piloting'));
    if (type === 'beam') return bars > 0 ? null : pick(guns, R('oxygen'), R('piloting'));
    return bars > 0 ? pick(R('shields'), guns) : pick(guns, R('piloting'), R('oxygen'), R('reactor'));
  }
  _holdForVolley(w, i, enemy, player) {
    if (!this._smartOn() || !(player?.shieldBars > 0)) { this._volleyT = 0; return false; }
    const breaks = (x) => x && ['laser', 'cannon', 'flak', 'ion'].includes(x.def?.type);
    if (!breaks(w)) return false;
    const soon = enemy.weapons.some((o, j) => j !== i && breaks(o) && !o.armed && (o.charge ?? 0) >= 0.55 && (o.power ?? 1) > 0);
    if (!soon) { this._volleyT = 0; return false; }
    this._volleyT = (this._volleyT ?? 0) + (this._lastDt ?? 0.016);
    if (this._volleyT >= (this.VOLLEY_WAIT ?? 2.5)) { this._volleyT = 0; return false; }
    return true;
  }

  /** How many levels of OUR drive their beam holds right now (update231):
   *  `holdPerLevel` (2) for each of its working, powered levels; 0 when it
   *  is broken, dark, or not there. */
  tractorHold() {
    const E = this.enemyShip;
    if (!this.tractor || !E || E.destroyed) return 0;
    const sys = E.getSystem('tractor');
    if (!sys) return 0;
    const run = Math.max(0, Math.min(sys.workingLevels, sys.effectivePower()));
    return run * ((typeof SYSTEM_DEFS !== 'undefined' && SYSTEM_DEFS.tractor?.holdPerLevel) || 2);
  }

  /** Our drive as it runs: every engine bay's powered, working levels. */
  playerDrive() {
    return (this.playerShip?.systems ?? []).filter(s => s.type === 'engines')
      .reduce((a, s) => a + s.effectivePower(), 0);
  }

  /** Whether their beam holds us now (update231, jj): it holds a drive up to
   *  `tractorHold()`; ours running ABOVE that tears free. Break the beam,
   *  starve it, or out-power it, and the drive is free. */
  tractorLocked() {
    if (!this.tractor || !(this.isActive?.() || this.state === COMBAT_STATE.RETREATING)) return false;
    const hold = this.tractorHold();
    return hold > 0 && this.playerDrive() <= hold;
  }

  /** Customs are provoked by us: a shot of ours landing on them, one of ours
   *  aboard, or harm we did some other way (a beam, a fire we started). A rock
   *  of an asteroid field is nobody's shot — while one has hit them, harm alone
   *  no longer counts, only our shots and our men. */
  _customsHurt() {
    const E = this.enemyShip;
    if (!E) return false;
    if (this._shotAtEnemy) return true;
    if ((E.crew ?? []).some(c => c.isPlayer && c.alive && !c.isPrisoner)) return true;
    if (this._fieldHitEnemy) return false;
    if (E.hull < (this._customsHull0 ?? E.hullMax)) return true;
    return (E.systems ?? []).some(s => (s.damagedLevels ?? 0) > 0);
  }

  _updateTractor(dt) {
    const T = this.tractor, held = this.tractorLocked();
    if (this.enemyShip.layout?.customs && !this.customsProvoked && this._customsHurt()) {
      this.customsProvoked = true;
      T.notice = 'provoked';
    }
    if (held !== T.wasLocked) {
      if (T.everHeld) T.notice = held ? 'held' : 'broken';      // the first grip needs no word: the banner says it
      T.wasLocked = held;
      if (held) T.everHeld = true;
    }
  }

  /** One-shot word for the game layer: 'broken', 'held' or 'provoked'. */
  consumeTractorNotice() {
    const n = this.tractor?.notice ?? null;
    if (this.tractor) this.tractor.notice = null;
    return n;
  }

  _updateRetreating(dt) {
    /* THE BEAM CAUGHT US AGAIN (update171): their crew mended it while we
       spooled — the charge is gone, the fight goes on. */
    if (this.tractorLocked()) {
      this._retreatTimer = 0;
      this.state = COMBAT_STATE.ACTIVE;
      if (this.tractor) { this.tractor.notice = 'held'; this.tractor.wasLocked = true; this.tractor.everHeld = true; }
      if (typeof UI !== 'undefined') UI.notify('Jump charge LOST — the TRACTOR has us again!', 'alert');
      return;
    }
    // Escape needs a WORKING cockpit and engines the whole time.
    // Knock-out of either resets the charge — repair and start over.
    const pil = this.playerShip.getSystem('piloting');
    const eng = this.playerShip.getSystem('engines');
    const ok  = pil && eng && !pil.isDisabled() && !eng.isDisabled() &&
                pil.effectivePower() > 0 && eng.effectivePower() > 0;
    if (!ok) {
      if (this._retreatTimer > 0 && typeof UI !== 'undefined') {
        UI.notify('Jump charge LOST — drive systems down!', 'alert');
      }
      this._retreatTimer = 0;
    } else {
      /* FLANK SPEED spools the jump at double time (update53). It
         goes through Commander.orderBonus like every other running
         order, so there is no second place a jump can be hurried
         from — and the bonus is 0 whenever nothing is running. */
      const flank = (typeof Commander !== 'undefined' && Commander.orderBonus)
        ? (Commander.orderBonus('jump') > 0 ? 2 : 1) : 1;
      this._retreatTimer += dt * flank;
      if (this._retreatTimer >= this.RETREAT_TIME) {
        /* Running burns He2 out of the CELLS in the hold (update39),
           the same as any jump — there is no tank behind them to
           quietly cover the cost. */
        /* …out of the He2 TANK now (update191) — the cells in the hold
           are cargo until a port pours them in. */
        if (typeof Tanks !== 'undefined' && this.playerShip) {
          Tanks.take(this.playerShip, 'he2', this._retreatCost);
          Save.updateRun({ fuel: Tanks.amount(this.playerShip, 'he2') });
        } else {
          const run = Save.getRun();
          if (run) Save.updateRun({ fuel: Math.max(0, run.fuel - this._retreatCost) });
        }
        this.state = COMBAT_STATE.FLED;
        return;
      }
    }
    // The battle rages on while the drive spools — enemy AI, win/lose
    // checks, surrender and escape rolls all keep running.
    this._updateActive(dt);
  }

  _onVictory() {
    this.state = COMBAT_STATE.VICTORY;
    this.asteroids = null;         // the field is behind us with the fight (update186)
    // They died mid-escape: clear the spool-up so the "ENEMY ESCAPING"
    // bar and the warning marker over their hull don't linger on a
    // wreck for the rest of the victory screen.
    this.enemyEscapeActive = false;
    this._enemyEscapeT     = 0;
    this._escapeNotice     = false;

    // Award scrap to run
    const run = Save.getRun();
    if (run) {
      Save.updateRun({ scrap: run.scrap + this.scrapReward });
    }

    /* No blanket combat XP any more (update38).
     *
     * `combat` is the hand-to-hand skill. Handing 15 of it to EVERY
     * crew member for winning a gunnery duel taught the whole ship to
     * punch without anybody throwing a punch — and because a mastered
     * skill burns one of the three mastery slots, it quietly stole the
     * slot a gunner needed for `weapons`. Melee grants it, per swing,
     * to the man who swung (CrewMember.creditMeleeSwing) and nothing
     * else does. Gunners are already paid in `weapons` XP per shot. */

    /* The blast belongs to the HULL dying, and _updateActive already
       set it off at that moment. Firing it again here would explode a
       ship that has been a wreck for the length of a boarding fight. */
    if (!this.enemyDown) {
      this._shipBoom(this.enemyShip, 2.0);
      Audio.sfx.explosion();
      Camera.shake(16, 0.6);
    }
    Audio.stinger('victory');
    Audio.playMusic('explore');
  }

  // ── Enemy AI ──────────────────────────────────────────────

  /**
   * IS ANYBODY OF THEIRS STILL ON OUR DECK? (update54)
   *
   * One predicate, and it is the only thing that keeps a battle open
   * once the enemy hull is gone. Vermin do not count — a rat in the
   * duct is a chore, not a boarding party — and since update84 they
   * are not in the crew list at all, so nothing here has to say so.
   */
  intrudersAboard() {
    const p = this.playerShip;
    if (!p) return false;
    if (p.crew.some(c => c && c.alive && !c.isPlayer)) return true;
    /* AND THE ONES STILL IN THE VOID (update55). A boarder who has left
       his airlock and not yet reached ours belongs to NEITHER crew list
       — game.js owns the parties — so asking only the deck declared the
       battle won while an axe party was drifting towards us. game.js
       installs this counter at boot; the default keeps the class usable
       on its own. */
    return this.inFlightIntruders() > 0;
  }

  /** Overridden by game.js, which owns the boarding parties. */
  inFlightIntruders() { return 0; }

  /**
   * THE ODDS A BEATEN CREW STRIKES TO *THIS* COMMANDER (update62).
   *
   * One number, read from karma, used by both roads to a surrender —
   * the hull roll below and the cleared-decks branch in game.js. The
   * 0.5 fallback is exactly the flat roll this replaced, so a build
   * without commander.js behaves as it always did.
   */
  surrenderOdds() {
    return (typeof Commander !== 'undefined' && Commander.surrenderChance)
      ? Commander.surrenderChance() : 0.5;
  }

  /** True when nobody will ever surrender to him. The one predicate
   *  both roads ask, so they cannot disagree about who gets mercy. */
  noQuarter() { return this.surrenderOdds() <= 0; }

  /** The single door to a surrender offer. */
  _raiseSurrender() {
    this._surrenderMade = true;
    this.surrenderOffer = true;
  }

  /** The first sector's enemies spread their fire (update218): a new room every shot. */
  scatterFire() {
    return (typeof Save !== 'undefined' ? (Save.getRun?.()?.sector ?? 1) : 1) === 1;
  }

  /** Any of the player's rooms but the one just shot at (update218). */
  nextScatterRoom(player, prev) {
    const others = (player?.rooms ?? []).filter(r => r !== prev);
    return others.length ? Utils.pick(others) : prev;
  }

  _updateAI(dt) {
    const enemy  = this.enemyShip;
    const player = this.playerShip;

    // A hot core gets power taken off it (update93) — see Ship.coolingAI.
    enemy.coolingAI?.(dt);
    // …and puts back the units it lost to anything but heat (update127).
    enemy.rePowerAI?.(dt);

    this._lastDt = dt;
    // Pick target room (change occasionally) — and off a module already wrecked (update279)
    if (!this._aiTargetRoom || Math.random() < 0.005 || (this._smartOn() && this._wrecked(this._aiTargetRoom))) {
      if (Math.random() < this._ai.targetRandom) {
        this._aiTargetRoom = Utils.pick(player.rooms);
      } else {
        // Prefer shields, then a RANDOM weapon module, then the reactor
        const wRooms = player.rooms.filter(r => r.type === 'weapons');
        this._aiTargetRoom =
          player.rooms.find(r => r.type === 'shields' && r.system) ||
          (wRooms.length ? Utils.pick(wRooms) : null) ||
          player.rooms.find(r => r.type === 'reactor') ||
          Utils.pick(player.rooms);
      }
    }

    // Fire each armed enemy weapon
    /* CUSTOMS DO NOT SHOOT FIRST (update171): they hold you and wait for
       the inspection — until you hurt them. */
    const holdFire = (!!enemy.layout?.customs && !this.customsProvoked)
                  || (typeof Finish !== 'undefined' && !!Finish.peekPending())    // a MERCY: they have struck (update182)
                  || !!enemy.doomed;                                               // a FATALITY: they are finished (update183)
    enemy.weapons.forEach((w, i) => {
      if (holdFire || !w || !w.armed) return;

      this._aiFireTimers[i] = (this._aiFireTimers[i] ?? 0) + dt;
      if (this._aiFireTimers[i] < this._ai.fireDelay) return;
      if (this._holdForVolley(w, i, enemy, player)) return;          // the others are nearly ready (update279)
      this._aiFireTimers[i] = 0;

      // Their guns leave their barrels too (update80) — the same
      // function, so the rule is not "the player's side looks right".
      const eb = enemy.roomBounds ? enemy.roomBounds() : { x: enemy.worldX, y: enemy.worldY, w: 300, h: 200 };
      const em = enemy.muzzleFor ? enemy.muzzleFor(w) : null;
      const fromX = em ? em.x : eb.x - 10;
      const fromY = em ? em.y : eb.y + eb.h / 2;
      /* …AND AT OUR FIGHTER, while she is out (update252): now and then a shot goes at one of her modules */
      const atF = (typeof Fighters !== 'undefined' && w.def?.type !== 'beam'
                   && Fighters.hangars(player).some(s => s._fighter?.state === 'out') && Math.random() < FIGHTER.AI_AIM) ? Fighters.aimFor(player) : null;
      const aim   = atF ? null : (this._smartRoom(w, player) ?? this._aiTargetRoom);
      const toX   = atF ? atF.cx : aim.cx;
      const toY   = atF ? atF.cy : aim.cy;

      const projs = w.fire(fromX, fromY, toX, toY, false);
      enemy.barrelShots?.(w, projs);                      // theirs from every barrel too (update308)
      if (atF) projs.forEach(p => { p.atFighter = atF; });
      Particles.muzzleFlash?.(fromX, fromY, -1, '#ff8a6a');
      if (projs.length) enemy.noteGunHeat?.(w);                 // the shot warms her core (update262)
      this._projectiles.push(...projs);
      /* SECTOR 1 SPREADS ITS FIRE (update218, jj: "zmniejsz trochę trudność w 1 sektorze … większość strzałów
         przeciwnika nie jest w ten sam moduł, zmienia się co strzał"): after every shot the next goes to another room */
      if (this.scatterFire()) this._aiTargetRoom = this.nextScatterRoom(player, this._aiTargetRoom);
    });

    // ── Enemy cloak ──
    //  Fire it when it actually saves them: a shot of ours in the air
    //  (update93a — it used to fire on a wounded hull with nothing
    //  coming, wasting the cooldown).
    {
      const cl = enemy.getSystem('cloaking');
      /* ONLY AGAINST A SHOT IN THE AIR (update93a). The player: the
         computer should cloak when it is ready AND he has fired — not
         the moment its hull dips under two thirds with nothing coming
         at it, which burnt the cooldown on empty space. */
      /* …but not while the Eye of Horus is on him (update101). */
      const watched = typeof Chips !== 'undefined' && Chips.running('horus');
      if (cl && cl.cloakReady && !watched) {
        const incoming  = this._projectiles.some(p => p.fromPlayer && !p.done && !p.flyOn);
        if (incoming) {
          if (cl.activateCloak() && typeof UI !== 'undefined') {
            UI.notify('⚠ Enemy CLOAKED — your shots will miss!', 'warn');
          }
        }
      }
    }

    // Enemy crew AI — dispatch exactly ONE crew member per problem,
    // picking the closest (repair skill breaks ties).
    /* ── THE POSTS THAT FIGHT STAY MANNED (update97) ──────────────
     *
     * jj watched all three of an enemy's crew go off repairing while the
     * cockpit, the gun and the shield console stood empty — the ship
     * stopped fighting the moment it took damage. The old rule kept the
     * pilot and the LAST gunner only while somebody else was idle, so
     * when the spare hand was busy it pulled them anyway.
     *
     * Now the man at each of the three posts that fight — the helm, each
     * gun that has a barrel on it, the shield console — is NOT a repair
     * hand. Whoever is left over repairs and fights fires. The one thing
     * that may pull a man off a post is the reactor (everything runs on
     * it) or a fire, and then only the shield man, never the helm and
     * never the last gun. A man at a post still fixes HIS OWN module in
     * place, as before. */
    const pilotRoomId = enemy.getSystem('piloting')?.roomId ?? null;
    const shieldRoomId = enemy.getSystem('shields')?.roomId ?? null;
    const wpnRoomIds = enemy.weaponRooms.filter((r, i) => enemy.weapons[i]).map(r => r.id);
    const postOf = (c) => {
      if (c.roomId === pilotRoomId && enemy.consoleOperator?.(pilotRoomId) === c) return 'helm';
      if (wpnRoomIds.includes(c.roomId) && enemy.consoleOperator?.(c.roomId) === c) return 'gun';
      if (c.roomId === shieldRoomId && enemy.consoleOperator?.(shieldRoomId) === c) return 'shields';
      return null;
    };
    const gunnersNow = enemy.crew.filter(c => c.alive && postOf(c) === 'gun').length;
    /* CAN HE GET THERE (update253, jj 22.11: „zniszczyłem przeciwnikowi reaktor i winda nie działała — załogant nie mógł
       zejść, a pewnie był przypisany; na dole był załogant, który mógł to naprawić, a nic nikt nie robił"). The nearest
       man was picked as the crow flies — up on the other deck with the lift dark — and his job kept everybody else off
       it. A man on the same deck, or one with a working lift to it, is the one who can go. */
    const roomAt = (x, y) => enemy.rooms.find(r => r.contains?.(x, y)) ?? null;
    const reach = (c, x, y) => {
      const from = enemy.getRoomById(c.roomId), to = roomAt(x, y);
      if (!from || !to) return true;
      if (Math.abs(from.y - to.y) < 4) return true;                       // one deck
      return !!enemy.elevators?.findPath?.(c.x, c.y, y);                 // a lift that runs
    };
    const pickBest = (x, y, skill, urgent = false, force = false, vital = false) => {
      // Spiders do NOT crew the hulk they nest in. They were being
      // dispatched to repair modules and fight fires like a proper crew,
      // which is exactly what a nest would never do.
      /* Not a prisoner, and not one of OURS standing on their deck (update107,
         jj): a captive thawed out of their bay was handed a repair job here. */
      const idle = enemy.crew.filter(c => c.task === TASK.IDLE && c.alive && !c.isPet && !c._healing
                                       && !c.isPrisoner && !c.isPlayer && reach(c, x, y));
      if (!idle.length) return null;
      let pool = idle.filter(c => !postOf(c));
      /* Nobody spare: only the reactor or a fire may take the shield man
         off his console — never the helm, never the last gun. */
      if (!pool.length && urgent) {
        pool = idle.filter(c => postOf(c) === 'shields' ||
                                (postOf(c) === 'gun' && gunnersNow > 1));
      }
      /* ── NOBODY SPARE AT ALL: A POST GOES (update127, jj) ─────────
       * "przeciwnik zawsze powinien starać się naprawić i uciec — dał
       * abordaż jednego załoganta, zostawił pilota i on nic nie robi,
       * czeka na śmierć". With every hand aboard sitting at a post, the
       * update97 rule meant a broken ship was never fixed by anybody.
       * Now, when there is not a single man off a post anywhere on
       * their deck and nobody is repairing yet, the nearest post-holder
       * goes — one at a time — and walks back when the job is done. */
      if (!pool.length) {
        const aboard = (c) => c.alive && !c.isPet && !c.isPrisoner && !c.isPlayer && enemy.getRoomById(c.roomId);
        /* A SPARE HAND IS A FREE HAND (update269, jj 27.11: „AI załogi wroga zgłupiało… kręcą się"). Any man off a post
           used to count, so one man in a brawl with our boarder, carrying a body or out at a fire kept the helm from ever
           going — their oxygen broke, nobody came, and the whole crew choked at their consoles. A man busy with something
           else is not on his way to this job; only an idle one (or one strolling home) is. */
        const free = (c) => (c.task === TASK.IDLE || (c.task === TASK.MOVE && c._offPost == null && !c._rescueId && !c.carrying && !c._healing))
                            && !c._rescueId && !c.carrying && !c._healing && !enemy.roomContested?.(c.roomId);
        const spare = enemy.crew.some(c => aboard(c) && !postOf(c) && free(c) && reach(c, x, y));   // a spare hand who cannot get there is none (update253)
        const fixing = enemy.crew.some(c => c.alive && c.task === TASK.REPAIR);
        /* A FIRE TAKES THE LAST MAN (update230, jj: „wróg ma priority gasić pożary, teraz
           nieraz zostawia, nie ugasza"). A man already mending a module used to block this
           last resort for every job — so a hull with one hand repairing let the fire burn
           until it ate the room. A fire does not wait behind a repair. */
        /* …and the reactor (or the last of the air) does not wait behind a repair either (update269): with the one spare
           hand on the engines, the core stayed down until he was done. */
        if (!spare && (!fixing || force || vital)) pool = idle.slice();
      }
      if (!pool.length) return null;
      /* WHICH POST GOES (update269): the shield man first, then a second gunner, then the last gun — the helm last of
         all. The nearest post-holder used to go, and that was the pilot as often as not: a ship that broke off its
         evasion to fix the engines next door while the shield man stood idle at his console. */
      const postRank = (c) => ({ shields: 1, gun: gunnersNow > 1 ? 2 : 3, helm: 4 })[postOf(c)] ?? 0;
      pool.sort((a, b) => {
        const pa = postRank(a), pb = postRank(b);
        if (pa !== pb) return pa - pb;
        const da = Utils.dist(a.x, a.y, x, y);
        const db = Utils.dist(b.x, b.y, x, y);
        if (Math.abs(da - db) > 40) return da - db;          // clearly closer wins
        return b.getSkillLevel(skill) - a.getSkillLevel(skill); // tie → better skill
      });
      return pool[0];
    };

    /* ── A WOUNDED MAN GOES TO THE WARD (update97) ───────────────
     * jj: an enemy hand down to 40% walked about with a working medbay
     * on board and never used it. Below ENEMY_HEAL_AT of his hit points
     * he walks there himself — when the bay works, and when the ship is
     * not burning or holed (those come first). Healed to ENEMY_HEALED,
     * or the bay goes dark, he walks back to his post. */
    {
      const med = enemy.getSystem('medbay');
      const medRoom = med ? enemy.getRoomById(med.roomId) : null;
      const bayOk = !!medRoom && !med.isDisabled();
      const calm = !enemy.fires.fires.some(f => !f.out) &&
                   !(enemy.breaches?.breaches ?? []).some(b => !b.sealed);
      const alive = enemy.crew.filter(c => c.alive && !c.isPet && !c.isPrisoner && !c.down && !c.dying);
      alive.forEach(c => {
        const frac = c.hp / Math.max(1, c.maxHp);
        if (c._healing) {
          if (frac >= ENEMY_HEALED || !bayOk) {
            c._healing = false; c._healRoomId = null;
            const home = enemy.getRoomById(c.homeRoomId);
            if (home) c.moveToOnShip(enemy, ...enemy.stationSpot(home, null, c));
          }
          return;
        }
        if (!bayOk || !calm || frac >= ENEMY_HEAL_AT || alive.length < 2) return;
        if (c.task !== TASK.IDLE) return;
        c._healing = true; c._healRoomId = medRoom.id;
        if (c.roomId !== medRoom.id) c.moveToOnShip(enemy, ...enemy.stationSpot(medRoom, null, c));
      });
    }

    /* ── FIRE FIRST, BEFORE ANY REPAIR (update230, jj) ──────────────
     * This ran LAST, after every damaged module had taken its pick of the idle
     * hands, so a burning enemy with two broken modules sent both men to the
     * modules and nobody to the fire — which is what jj saw: a hull that leaves
     * a fire alight while it tidies up. A fire spreads, takes the air and kills
     * the man standing in it; the module it is in is broken again a moment later.
     * It goes first, it may take the last hand aboard, and the man walks back to
     * his post when it is out, the same as one sent to a repair. */
    enemy.fires.fires.forEach(fire => {
      if (fire.out) return;
      const busy = enemy.crew.some(c =>
        c.task === TASK.FIRE && c.taskTarget === fire);
      if (busy) return;
      /* WHO GOES TO A FIRE (update269): a free hand (or the shield man) first; then the man already walking to that
         very room to mend it — the fire is in his module; only then a post, and last of all a man off another job. */
      const fireRoom = roomAt(fire.x, fire.y)?.id ?? null;
      /* THE MAN IN THE ROOM TAKES IT (update287, jj 2.12: „zniszczyłem moduł… ogień, a od razu poszedł tam 2. załogant…
         a ten, co był w module broni, stał i nic nie robił"): one of theirs already standing in the burning room — at his
         console, idle, or mending it — puts it out himself, and mends the room after; nobody is sent across the ship. */
      const here = (fireRoom && !enemy.roomContested?.(fireRoom)) ? enemy.crew.find(c => c.alive && !c.isPet && !c.isPrisoner &&
          !c.isPlayer && !c.isPassenger && !c._healing && !c.carrying && !c._rescueId && c.roomId === fireRoom &&
          !c._waypoints?.length && (c.task === TASK.IDLE || c.task === TASK.REPAIR)) : null;
      if (here?.task === TASK.REPAIR) here._resumeRepair = here.taskTarget;
      let best = here ?? pickBest(fire.x, fire.y, 'firefight', true, false);
      if (!best) best = enemy.crew.find(c => c.alive && !c.isPet && !c.isPrisoner && !c.isPlayer && !c._healing &&
                                             c.task === TASK.REPAIR && c.taskTarget === fireRoom) ?? null;
      if (!best) best = pickBest(fire.x, fire.y, 'firefight', true, true);
      /* …AND A MAN MENDING A MODULE LEAVES IT (update230). `pickBest` only ever looks at
         IDLE hands, and a hand standing in a broken room starts repairing it by himself —
         so the one case jj kept seeing, a small crew with a damaged module and a fire,
         had nobody left to answer the fire and it burned the room out. The fire breaks
         that module again a second later; mending it first is mending nothing. */
      if (!best) {
        const fixers = enemy.crew.filter(c => c.alive && !c.isPet && !c.isPrisoner && !c.isPlayer &&
                                              !c._healing && c.task === TASK.REPAIR && reach(c, fire.x, fire.y));
        /* …THE RIGHT ONE, AND HE COMES BACK TO IT (update269, jj 27.11: „nie kończą naprawy modułu i idą do
           następnego"). The nearest fixer was taken whatever he was doing — a man two seconds from the end of a job
           walked off across the ship and the job went to whoever was nearest later. Now: the man in the burning room
           first (the fire is in his module), a man about to finish last (`_jobAlmostDone`), the nearest between them;
           and he remembers the job (`_resumeRepair`) and goes back to it when the fire is out. */
        const almost = (c) => Combat._jobAlmostDone(enemy, c) ? 1 : 0;
        fixers.sort((a, b) => ((b.taskTarget === fireRoom) - (a.taskTarget === fireRoom)) || (almost(a) - almost(b)) ||
                              (Utils.dist(a.x, a.y, fire.x, fire.y) - Utils.dist(b.x, b.y, fire.x, fire.y)));
        best = fixers.find(c => !almost(c) || c.taskTarget === fireRoom) ?? null;
        if (best && best.taskTarget !== fireRoom) best._resumeRepair = best.taskTarget;
      }
      if (best) {
        best._offPost = best.homeRoomId ?? null;   // back to his console once it is out
        best.moveToOnShip(enemy, fire.x, fire.y);
        best.assignTask(TASK.FIRE, fire);
      }
    });

    /* ZERO-G MOVES THE ENGINES UP THE LIST (update91) — first pick of the
       idle hands, nothing more. The AI is not forced to fix them first:
       a man already in another room still fixes that room, and a fire is
       still a fire. */
    /* THE REACTOR FIRST, ALWAYS (update93a) — every other module runs
       on it, and a crew that fixes a gun while the core is down fixes
       nothing. In Zero-G the engines come right after it. */
    const rank = (s) => s.type === 'reactor' ? 0 : (enemy.zeroG && s.type === 'engines') ? 1 : 2;
    const repairOrder = [...enemy.systems].sort((a, b) => rank(a) - rank(b));
    repairOrder.forEach(sys => {
      if (sys.damagedLevels <= 0) return;
      // Someone already on it? Skip.
      /* a man on it who cannot get there (the lift died under him) is not „on it" — he goes back to his post */
      enemy.crew.forEach(c => {
        /* …but a man already WALKING there is on it (update262, jj 26.11: „komputer wysyła 2 załogantów do jednej naprawy na 1 lev"):
           half way to the lift the route lookup fails while the cabin is moving, he lost his job, walked on anyway and a second man
           was sent after him. Only a man with no route at all is stuck. */
        if (c.alive && c.task === TASK.REPAIR && c.taskTarget === sys.roomId && c.roomId !== sys.roomId && !c._waypoints?.length && !c._ridingShaft && !reach(c, sys.cx, sys.cy)) {
          c.task = TASK.IDLE; c.taskTarget = null;
        }
      });
      const busy = enemy.crew.some(c =>
        !c.dead && !c.dying &&
        c.task === TASK.REPAIR && c.taskTarget === sys.roomId);
      if (busy) return;
      /* ONE MAN TO A ROOM (update287, jj 2.12: „ogień i dmg, i 2 załogantów poszło do jednego przedziału"): the man at the
         fire in this room mends it once the fire is out. A second hand comes only to a crew of three or more, for more
         than one level of damage, with nothing else broken or burning anywhere — otherwise the others go where nobody is
         (update262: one level, one man). */
      const fireHand = enemy.crew.some(c => c.alive && c.task === TASK.FIRE && c.taskTarget &&
                                            roomAt(c.taskTarget.x, c.taskTarget.y)?.id === sys.roomId);
      if (fireHand) {
        const hands = enemy.crew.filter(c => c.alive && !c.isPet && !c.isPrisoner && !c.isPlayer && !c.isPassenger).length;
        const elsewhere = enemy.systems.some(o => o !== sys && o.damagedLevels > 0) ||
                          enemy.fires.fires.some(f => !f.out && roomAt(f.x, f.y)?.id !== sys.roomId);
        if (hands < 3 || elsewhere || sys.damagedLevels < 2) return;
      }
      // Someone already standing in that room? They'll auto-repair it
      // (this keeps the pilot fixing his own cockpit without backup).
      /* …ONE OF THEIRS, WHO WILL MEND IT (update269). Anybody in the room counted — OUR boarder smashing their oxygen
         console, a prisoner, a man there to heal — so the one room a boarder was wrecking was the one room their
         crew never came to. A room with our man in it gets a hand sent (and he fights for it). */
      const inRoom = enemy.roomContested?.(sys.roomId) ? null :
                     enemy.crew.find(c => c.alive && !c.isPet && !c.isPrisoner && !c.isPlayer && !c._healing && !c.isPassenger &&
                                          c.roomId === sys.roomId && c.task === TASK.IDLE && !c._waypoints?.length);
      /* …AND HE IS PUT ON IT NOW (update269). "He'll auto-repair it" was true one frame later — but the very same pass
         went on to the next broken module and sent the nearest idle man to it: HIM. A man who had just put out the fire
         in the engine room, with the engines two levels down, walked the length of the ship to the oxygen plant and back. */
      if (inRoom) { inRoom.assignTask(TASK.REPAIR, sys.roomId); return; }
      /* A MAN PULLED TO A FIRE COMES BACK TO HIS JOB (update269) — if he is free and nobody took it meanwhile. */
      const back = enemy.crew.find(c => c.alive && c._resumeRepair === sys.roomId && c.task === TASK.IDLE && !c._healing);
      if (back) {
        back._resumeRepair = null;
        back.moveToOnShip(enemy, sys.cx, sys.cy);
        back.assignTask(TASK.REPAIR, sys.roomId);
        return;
      }
      /* THE AIR IS URGENT WHEN IT IS GOING (update269): an oxygen plant out of action with the air below
         `ENEMY_O2_URGENT` takes a man off the shields, the same as the reactor. */
      const urgent = sys.type === 'reactor' ||
                     (sys.type === 'oxygen' && sys.workingLevels <= 0 && (enemy.oxygen?.averageO2?.() ?? 1) < Combat.ENEMY_O2_URGENT);
      const best = pickBest(sys.cx, sys.cy, 'repair', urgent, false, urgent);
      if (best) {
        best._offPost = best.homeRoomId ?? null;   // he comes back to it (below)
        best.moveToOnShip(enemy, sys.cx, sys.cy);
        best.assignTask(TASK.REPAIR, sys.roomId);
      }
    });

    /* A MAN SENT TO REPAIR GOES BACK TO HIS POST (update127) — the job
       done, idle, not wounded: straight to his own console. Left to the
       idle wander he sometimes got there and sometimes did not. */
    enemy.crew.forEach(c => {
      if (c._resumeRepair != null && (!(enemy.getRoomById(c._resumeRepair)?.system?.damagedLevels > 0) ||
          enemy.crew.some(o => o !== c && o.alive && o.task === TASK.REPAIR && o.taskTarget === c._resumeRepair))) c._resumeRepair = null;   // done, or somebody took it
      if (c._resumeRepair != null && c.task === TASK.IDLE) return;      // the repair loop sends him back next tick
      if (c._offPost == null || !c.alive || c.task !== TASK.IDLE || c._healing) return;
      if (c._waypoints?.length) return;
      const home = enemy.getRoomById(c._offPost);
      c._offPost = null;
      if (home && c.roomId !== home.id) c.moveToOnShip(enemy, ...enemy.stationSpot(home, null, c));
    });


  }

  // ── Projectile management ─────────────────────────────────

  /**
   * Player fires a weapon at the enemy.
   * @param {Weapon} weapon
   */
  /**
   * @param {Weapon} weapon
   * @param {Room|null} targetRoom - specific enemy room, or null = random
   */
  /**
   * WHY THIS GUN WILL NOT FIRE — or null if it will (update59).
   *
   * ONE implementation, and it is published, because three different
   * places need the same answer: `playerFire` refuses with it, game.js
   * SAYS it to the player, and the HUD greys the card with it. Before
   * this, `playerFire` simply `return`ed on an empty rack — no message,
   * no mark on the card, nothing. A Hull Cannon (missileUse: 1) that
   * ran the warheads out looked charged, powered and manned, and
   * clicking an enemy room did NOTHING, for the rest of that fight and
   * every fight after it. The player reported exactly that and it cost
   * him the run.
   *
   * Same rule as the special orders in update53: an action that refuses
   * has to say what is missing.
   */
  fireRefusal(weapon) {
    if (!weapon) return 'no gun';
    if (this.state !== COMBAT_STATE.ACTIVE) return 'not in a fight';
    if (typeof Finish !== 'undefined' && Finish.peekPending()) return 'cease fire — they have struck';   // MERCY (update182)
    if (this.enemyShip?.doomed) return 'they are finished';                                               // FATALITY's scene (update183)
    /* ARMED IS THE POWER TEST TOO. `Weapon.update` clears `armed` the
       moment a gun loses power, so a separate `powered` check here would
       be a second copy of the same fact. And UNMANNED is deliberately
       NOT a refusal: an empty bay freezes CHARGING, but a shell already
       in the breech fires — checking it here would invent a rule the
       rest of the engine does not have. */
    if (!weapon.armed)    return `${weapon.label} is still charging`;
    return this._ammoRefusal(weapon);
  }

  /** The racks: does it have what one shot eats? */
  _ammoRefusal(weapon) {
    /* Missiles OR torpedoes (update94): weaponAmmo says which rack. */
    const a = weaponAmmo(weapon.def);
    if (a) {
      const need = a.use;
      const hold = this.playerShip?.cargo;
      const have = hold ? hold.countOf(a.kind)
                 : (a.kind === 'missiles' ? (Save.getRun()?.missiles ?? 0) : 0);
      if (have < need) {
        return `${weapon.label} is out of ammo — it needs ${need} ${a.word}`
             + `${need > 1 ? 's' : ''} a shot and the racks hold ${have}`;
      }
    }
    return null;
  }

  /**
   * CAN THIS GUN BE AIMED (update87)? Everything `fireRefusal` asks
   * EXCEPT whether it is charged — a charging gun can be pointed at a
   * room and will fire there when it is ready. One list of reasons, the
   * charge line left out, so the two cannot drift apart.
   */
  aimRefusal(weapon) {
    if (!weapon) return 'no gun';
    if (this.state !== COMBAT_STATE.ACTIVE) return 'not in a fight';
    /* The ammo is asked on its own: `fireRefusal` stops at "still
       charging" and never gets to the racks, so reading its answer let
       an EMPTY cannon be aimed — the first version did, and the test for
       it found out. */
    return this._ammoRefusal(weapon);
  }

  playerFire(weapon, targetRoom = null) {
    const refusal = this.fireRefusal(weapon);
    if (refusal) return refusal;
    /* A FIGHTER OF THEIRS AS THE TARGET (update252, jj 22.11): one of her mini modules — while she is in the air.
       A beam sweeps a hull; it cannot follow a fighter. Gone home or down, the gun goes back to a room of theirs. */
    if (targetRoom?.isFighter) {
      if (weapon.def?.type === 'beam') return `${weapon.label} cannot follow a fighter — aim it at their hull`;
      if (typeof Fighters === 'undefined' || !Fighters.targetLive(targetRoom)) targetRoom = null;
    }

    // Missile ammo comes straight out of the racks in the hold — there is
    // no second, invisible ammo counter. run.missiles only MIRRORS the
    // hold so the HUD and old saves keep working. The RACKS were checked
    // by fireRefusal above; this is the withdrawal, not the check.
    const ammo = weaponAmmo(weapon.def);
    if (ammo && ammo.kind === 'torpedoes') {
      this.playerShip?.cargo?.takeStack('torpedoes', ammo.use);
    } else if (weapon.def.missileUse > 0) {
      const hold = this.playerShip?.cargo;
      if (hold) {
        hold.takeStack('missiles', weapon.def.missileUse);
        Save.updateRun({ missiles: hold.countOf('missiles') });
      } else {
        const run = Save.getRun();
        Save.updateRun({ missiles: run.missiles - weapon.def.missileUse });
      }
    }
    /* a warhead fired from our launcher: counted in the run (update315, Act I's TWO KINDS OF GUN — Story.unmet `needsLauncher`) */
    if (ammo || weapon.def.missileUse > 0) { try { const r = Save.getRun?.(); if (r) Save.updateRun({ launcherShots: (r.launcherShots ?? 0) + 1 }); } catch (e) { /* no run */ } }

    const enemy  = this.enemyShip;
    const target = targetRoom || Utils.pick(enemy.rooms);

    /* THE BOLT LEAVES THE BARREL (update80). This was the corner of
       the rectangle round the whole hull — `pb.x + pb.w + 10` — so
       every gun aboard fired from one pixel on the flank while the
       guns themselves were drawn in a row along the top. One position
       answers both now: see Ship.weaponMounts. The bounding box stays
       as the fallback for a gun that is somehow not on a mount, so a
       shot can never come from `undefined`. */
    const pb = this.playerShip.roomBounds ? this.playerShip.roomBounds() : { x: this.playerShip.worldX, y: this.playerShip.worldY, w: 300, h: 200 };
    const muzzle = this.playerShip.muzzleFor ? this.playerShip.muzzleFor(weapon) : null;
    const fromX = muzzle ? muzzle.x : pb.x + pb.w + 10;
    const fromY = muzzle ? muzzle.y : pb.y + pb.h / 2;

    // The crew standing in this gun's own bay get the credit for it.
    const gunRoom = this.playerShip.weaponRoomFor(weapon);
    const gunners = gunRoom ? this.playerShip.crewOperating(gunRoom.id) : [];
    const projs  = weapon.fire(fromX, fromY, target.cx, target.cy, true, gunners);
    this.playerShip.barrelShots?.(weapon, projs);   // two barrels, two muzzles (update308)
    if (target.isFighter) projs.forEach(p => { p.atFighter = target; });   // it follows her (update252)
    if (typeof Finish !== 'undefined') Finish.noteShot();   // WHITE FLAG's held fire (update182)
    Particles.muzzleFlash?.(fromX, fromY, 1, '#ffd780');
    if (projs.length) this.playerShip.noteGunHeat?.(weapon);   // the shot warms her core (update262)
    this._projectiles.push(...projs);

    // FTL XP: crew manning THIS gun's module learn from each shot
    // The gun's OWN bay — see Ship.weaponRoomFor (update60).
    const wRoom = this.playerShip.weaponRoomFor(weapon);
    if (wRoom) {
      const gunner = this.playerShip.consoleOperator(wRoom.id);
      if (gunner) gunner.addXP('weapons', XP_RATES.weapons);
    }
    return null;      // fired
  }

  _updateProjectiles(dt) {
    /* a shot at a fighter follows her as she flies, and flies on if she is gone (update252) */
    if (typeof Fighters !== 'undefined') this._projectiles.forEach(p => { if (p.atFighter) Fighters.track(p); });
    this._projectiles.forEach(p => p.update(dt));

    /* THE BUBBLE STOPS IT WHERE IT IS (update126). A shot the shields
       will take used to fly on to the room it was aimed at and burst
       INSIDE the ship, the bubble round it untouched. Now it is
       resolved the moment it crosses the bubble — the same roll, the
       same strip, at the right place. Anything that ignores shields
       still goes in to its room. */
    this._projectiles.forEach(p => {
      if (p.done || p.hit || p._resolved || p.flyOn || p.launchDelay > 0 || p.type === 'beam' || p.atFighter) return;
      const ship = p.fromPlayer ? this.enemyShip : this.playerShip;
      if (!ship || ship.destroyed || ship.hull <= 0 || !(ship.shieldBars > 0) || !ship.insideShield) return;
      if (Ship.piercesShields(p.def ?? {})) return;
      if (ship.insideShield(p.x, p.y)) { p.hit = true; p.done = true; p.atShield = true; }
    });

    // Handle hits
    this._projectiles.forEach(p => {
      if (!p.hit || p._resolved) return;
      p._resolved = true;

      const targetShip = p.fromPlayer ? this.enemyShip : this.playerShip;
      if (!targetShip) return;
      /* A HULL ALREADY GONE TAKES NO SECOND SHOT (update303, jj 5.12: „strzelam 2 działami, 1 zabija statek, a następne
         uderza w coś, czego już nie ma"): the shot in flight passes through where she was and flies on. */
      if (targetShip.destroyed || targetShip.hull <= 0) { Combat._flyOn(p); return; }
      /* WHO SHOT AT CUSTOMS (update171): our shot landing on them — hull or
         bubble — provokes them; a rock of the field does not. */
      if (p.fromPlayer && !p.fromField) this._shotAtEnemy = true;
      else if (p.fromPlayer && p.fromField) this._fieldHitEnemy = true;
      /* A SHOT AT A FIGHTER lands on her, not on the hull behind her (update252): her dodge, or a hit on her module */
      if (p.atFighter && typeof Fighters !== 'undefined') {
        const r = Fighters.receiveHit(p.atFighter, p);
        if (r.dodged) Combat._flyOn(p);
        return;
      }
      /* WESTCAR (update101): while it runs, the way is folded — a rock
         coming at OUR hull passes through and does nothing. */
      if (p.fromField && !p.fromPlayer && typeof Chips !== 'undefined' && Chips.running('westcar')) {
        Particles.floatText?.(p.x, p.y - 6, 'FOLDED', '#e8b04a', 12);
        Combat._flyOn(p);
        return;
      }
      /* TABLET OF DESTINIES (update102): fate is rewritten — their
         missiles and torpedoes pass through us harmlessly. Lasers,
         ions, beams and rocks still land. */
      if (!p.fromPlayer && !p.fromField && (p.type === 'missile' || p.type === 'torpedo')
          && typeof Chips !== 'undefined' && Chips.running('destinies')) {
        Particles.floatText?.(p.x, p.y - 6, 'FATE', '#7fd4ff', 12);
        Combat._flyOn(p);
        return;
      }

      const result = targetShip.receiveHit(p);
      /* FINISH HER! (update182): every shot of ours that reached a room
         is a step of some recipe — finish.js decides which. */
      if (p.fromPlayer && result?.roomHit && typeof Finish !== 'undefined') Finish.noteHit(p, result.roomHit);
      /* her pilot learns from her hits (update256) */
      if (p.fromFighter && p.pilot && !p.pilot.dead && result && !result.dodged) p.pilot.addXP?.('weapons', (typeof XP_RATES !== 'undefined' ? XP_RATES.weapons ?? 16 : 16) / 2);

      if (result.dodged) Combat._flyOn(p);          // it missed: on it goes (update126)
      else if (typeof WeaponArt === 'undefined') Particles.laserHit(p.x, p.y);
    });

    // Remove spent projectiles
    this._projectiles = this._projectiles.filter(p => !p.done);
  }

  // ── Draw ─────────────────────────────────────────────────

  draw(ctx) {
    if (this.state === COMBAT_STATE.IDLE) return;
    /* update126: the scorches are burnt into the plate, under the
       shots; the blasts, flashes and ripples go over them. */
    if (typeof WeaponArt !== 'undefined') WeaponArt.draw(ctx, 'under');
    this._projectiles.forEach(p => p.draw(ctx));
    if (typeof WeaponArt !== 'undefined') WeaponArt.draw(ctx, 'over');
    if (typeof PixFX !== 'undefined') PixFX.draw(ctx);   // a hull going up, a jump-out, a module shorting (update286)
  }

  /** A shot that did not land keeps flying, past and off the screen. */
  static _flyOn(p) {
    if (p.type === 'beam' || p.type === 'asteroid') return;
    p.flyOn = true; p.done = false; p.hit = false; p.flyT = 0;
  }

  drawBeams(ctx) {
    this._projectiles.forEach(p => {
      if (p.type === 'beam') {
        const ship = p.fromPlayer ? this.enemyShip : this.playerShip;
        if (ship) p.drawBeam(ctx, ship.worldX, ship.worldY + ship.spriteH/2, ship.spriteW);
      }
    });
  }

  // ── Getters ──────────────────────────────────────────────

  isActive()   { return this.state === COMBAT_STATE.ACTIVE; }
  isVictory()  { return this.state === COMBAT_STATE.VICTORY; }
  isDefeat()   { return this.state === COMBAT_STATE.DEFEAT; }
  isFled()     { return this.state === COMBAT_STATE.FLED; }
  isEnemyFled(){ return this.state === COMBAT_STATE.ENEMY_FLED; }
  /** THEY ARE GONE, WHAT THEY FIRED STILL COMES (update209, jj: "wróg znika, a jego pocisk dalej leci
   *  do celu" — update208 had it backwards): their shots still in the air. The game waits for them. */
  theirShotsInFlight() { return (this._projectiles ?? []).filter(p => !p.fromPlayer && !p.fromField && !p.done).length; }
  /** Once: they have lit a FULL BURN (update194). */
  consumeBurnNotice() { const n = !!this._burnNotice; this._burnNotice = false; return n; }
  get retreatProgress() {
    return this.state === COMBAT_STATE.RETREATING
      ? Utils.clamp(this._retreatTimer / this.RETREAT_TIME, 0, 1) : 0;
  }
  get enemyEscapeProgress() {
    return this.enemyEscapeActive
      ? Utils.clamp(this._enemyEscapeT / this.ENEMY_ESCAPE_TIME, 0, 1) : 0;
  }
  consumeEscapeNotice() {
    if (!this._escapeNotice) return false;
    this._escapeNotice = false;
    return true;
  }
  inProgress() {
    return this.state === COMBAT_STATE.ACTIVE ||
           this.state === COMBAT_STATE.ENTERING ||
           this.state === COMBAT_STATE.RETREATING;
  }
}

// Singleton
/* THE ENEMY'S WOUNDED (update97): below this share of his hit points a
   hand walks to a working medbay himself; at this share he goes back. */
const ENEMY_HEAL_AT = 0.40;
const ENEMY_HEALED  = 0.90;

/* update172: the line between "engaged" and "źle", and how long calm must
   last before the music believes it. */
Combat.MOOD = { DANGER_HULL: 0.3, CALM_HOLD: 3 };
/* update269: below this much air aboard, a dead oxygen plant is as urgent as the reactor. */
Combat.ENEMY_O2_URGENT = 0.6;
/** A man two seconds or less from finishing the module he is mending (update269) — a fire does not take him off it. */
Combat.JOB_ALMOST_SECONDS = 2;
Combat._jobAlmostDone = function (ship, c) {
  if (!c || c.task !== TASK.REPAIR) return false;
  const room = ship.getRoomById(c.taskTarget), sys = room?.system;
  if (!sys || sys.damagedLevels > 1) return false;
  if (c.roomId !== room.id) return false;                          // still walking there: not at the end of anything
  const rate = SYSTEM_REPAIR_RATE * (c.repairSpeed ? c.repairSpeed() : 1);
  return rate > 0 && (1 - (sys.repairProgress ?? 0)) / rate <= Combat.JOB_ALMOST_SECONDS;
};

const CombatManager = new Combat();
