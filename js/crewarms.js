/* ============================================================
   MOON WARS — crewarms.js  (update174)

   A WEAPON IN EVERY HAND.

   jj (25.10): "każdy załogant ma slot broni … laserowy nóż, pistolet
   plazmowy, karabin … stragan w porcie, zbrojownia w bazie; obrażenia
   rosną z combat — dobry żołnierz z dobrą bronią robi sieczkę".
   jj (26.10, the mock-ups mk_174_bron_walka / _rusznikarz / _koszary):
   "wygląda ciekawie, go".

   ONE REGISTER. Everything a crew sidearm is lives in CREW_ARMS below:
   its name, its colour, its crate on the grid, its price and the way
   it hurts people. The crate definitions (`arm_<key>`) are written into
   CARGO_ITEMS from here when this file loads, so a price changed in one
   place is changed on the rack, in the hold and in the fight.

   THREE KINDS OF MAN IN A BRAWL:
     a fist         — 7 + 3/lvl COMBAT, a swing every 2 s (crew.js)
     a knife        — the fist ×1.5, a swing every 1.5 s, same pairs
     a gun          — does NOT pair off: he stands at his side's edge of
                      the room and shoots; only the RIFLE also reaches the
                      next room along the deck through an OPEN door
                      (`Ship.getOpenAdjacentRooms`) — the pistol does not
                      (update194). One of theirs at arm's length and the
                      gun goes down: fists.
   Every hit goes through `CrewMember.strike`, so a crit (COMBAT and
   specialisation), the DOUBLE/OVERKILL/MASSACRE streak, the kill credit
   and "Got him!" are the same for a bullet as for a blow (update173).

   Charges refill by themselves (a cell, not ammunition in the hold).
   When he dies the weapon goes with him (jj's call, to confirm).
   ============================================================ */

'use strict';

const CREW_ARMS = {
  laser_knife: {
    label: 'Laser Knife', short: 'KNF', col: '#5ff3ff', kind: 'melee', cells: 1, cost: 60,
    mult: 1.5, rate: 2.0 / 1.5,
    desc: 'A plasma-edged blade. In a brawl he hits half as hard again, and faster.',
  },
  plasma_pistol: {
    label: 'Plasma Pistol', short: 'PST', col: '#c06bff', kind: 'ranged', cells: 2, cost: 120,
    dmg: 8, perLvl: 2, every: 1.6, reach: 0, ammo: 6, reload: 3, close: 1.0, life: 0.18,
    desc: 'Shoots across the room he is in — not through a door. Six charges, three seconds to reload. In close quarters he puts it away and uses his fists.',
  },
  laser_rifle: {
    label: 'Laser Rifle', short: 'RFL', col: '#ff5566', kind: 'ranged', cells: 3, cost: 220,
    dmg: 18, perLvl: 3, every: 3.0, reach: 1, ammo: 8, reload: 4, close: 0.5, life: 0.12,
    desc: 'The only gun that reaches the next room, through an open door. Hits hard and slowly — and in close quarters he fights with his fists.',
  },
};

/* ── FIVE RARITIES (update178, jj 29.10: "zróbmy 5 rarity tak jak mamy —
   metal, jadeite, silver, gold, helium, oczywiście fioletowe; im lepsze
   rarity tym mocniejsze; rozmiary zostają") — the CC bars of the Lunar
   Corporation Bank. The size on the grid, the shots and the reach stay;
   the hit grows. HELIUM hits as hard as GOLD and adds its own trick
   (jj 30.10): the knife FREEZES for 3 s, the pistol SHOCKS for 3 s (the
   ion bolt's stun), the rifle has a small chance to take 100 HP in one
   shot. `weight` is the chance on a port's shelf and in a hostile hand.
   The same five will grade the ship's guns later. */
const CREW_RARITY = {
  metal:   { label: 'Metal',   mult: 1.00, cost: 1.0, col: '#9aa3ad', weight: 50 },
  jadeite: { label: 'Jadeite', mult: 1.15, cost: 1.6, col: '#3fd08a', weight: 27 },
  silver:  { label: 'Silver',  mult: 1.30, cost: 2.5, col: '#dfe8f2', weight: 14 },
  gold:    { label: 'Gold',    mult: 1.50, cost: 4.0, col: '#ffc83a', weight: 7 },
  helium:  { label: 'Helium',  mult: 1.50, cost: 7.0, col: '#b46bff', weight: 2 },
};
const RARITY_KEYS = Object.keys(CREW_RARITY);

const CrewArms = (() => {
  const KEYS = Object.keys(CREW_ARMS);
  const TUNE = {
    REFILL_IDLE: 6,      // seconds without a shot and the cell is full again
    AIM_HOLD: 0.8,       // seconds he keeps the gun up after a shot
    EDGE: 10,            // a gunman's spot: this far in from his side's wall
    HELIUM_STUN: 3,      // s — the helium knife's freeze, the helium pistol's shock
    HELIUM_REST: 2,      // s after it wears off before helium can hold him again
    HELIUM_SNIPE: 0.05,  // the helium rifle's chance of a 100 HP shot
    HELIUM_SNIPE_HP: 100,
    ENEMY_FROM: 2,       // sector the boarders start carrying them
    AIM_ACROSS: 0,       // s — with a rifle through an open door (update400, jj 29.12): down on one knee, that long to bring it to bear, and no console meanwhile. 0: the old way, a shot between two readings of his dial (the side view's; the 3D fight sets it)
  };

  function def(key) { return key && CREW_ARMS[key] ? CREW_ARMS[key] : null; }
  function isRanged(key) { return def(key)?.kind === 'ranged'; }
  /** A rarity key, or 'metal' for anything else (old saves, no rarity). */
  function rarityKey(r) { return CREW_RARITY[r] ? r : 'metal'; }
  function rarityDef(r) { return CREW_RARITY[rarityKey(r)]; }
  /** The crate: arm_<key> for Metal (the update174 crates), arm_<key>_<rarity> above it. */
  function crateKey(key, rar = 'metal') {
    if (!def(key)) return null;
    const r = rarityKey(rar);
    return r === 'metal' ? `arm_${key}` : `arm_${key}_${r}`;
  }
  function _splitCrate(defKey) {
    const k = String(defKey || '').startsWith('arm_') ? String(defKey).slice(4) : null;
    if (!k) return null;
    if (def(k)) return { key: k, rar: 'metal' };
    const i = k.lastIndexOf('_'), base = k.slice(0, i), r = k.slice(i + 1);
    return (i > 0 && def(base) && CREW_RARITY[r] && r !== 'metal') ? { key: base, rar: r } : null;
  }
  function keyOfCrate(defKey) { return _splitCrate(defKey)?.key ?? null; }
  function rarityOfCrate(defKey) { return _splitCrate(defKey)?.rar ?? null; }
  /** The weapon this man actually carries — a stale key is no weapon. */
  function of(man) { return (!man || man.isPet || man.isRobot) ? null : def(man.sidearm) ? man.sidearm : null; }
  /** Its rarity: metal for no weapon, an old save, a stale key. */
  function rarityOf(man) { return of(man) ? rarityKey(man.sidearmRarity) : 'metal'; }
  /** "Gold Laser Rifle"; Metal is the plain name, as it always was. */
  function labelOf(key, rar = 'metal') {
    const d = def(key); if (!d) return '';
    const r = rarityKey(rar);
    return r === 'metal' ? d.label : `${CREW_RARITY[r].label} ${d.label}`;
  }
  /** The list price of a sidearm of that rarity. */
  function costOf(key, rar = 'metal') { const d = def(key); return d ? Math.round(d.cost * rarityDef(rar).cost) : 0; }
  /** What its helium trick is, in a few words, or ''. */
  function perkOf(key, rar) {
    if (rarityKey(rar) !== 'helium') return '';
    return key === 'laser_knife' ? 'FREEZES him for 3 s'
         : key === 'plasma_pistol' ? 'SHOCKS him for 3 s'
         : key === 'laser_rifle' ? `${Math.round(TUNE.HELIUM_SNIPE * 100)}% a shot takes ${TUNE.HELIUM_SNIPE_HP} HP` : '';
  }

  // ── the crates (one register: written into CARGO_ITEMS here) ──
  function _registerCrates() {
    if (typeof CARGO_ITEMS === 'undefined') return;
    for (const [k, d] of Object.entries(CREW_ARMS)) {
      for (const r of RARITY_KEYS) {
        const R = CREW_RARITY[r], perk = perkOf(k, r);
        CARGO_ITEMS[crateKey(k, r)] = {
          label: labelOf(k, r), short: d.short, w: d.cells, h: 1,     // the size stays (jj)
          /* the crate's frame and tint are its RARITY's (update210, jj: "jadeit — w magazynie ramka i podkolor
             jadeitowy, tak samo reszta"): a Metal pistol is steel, not violet like Helium */
          col: R.col,
          kind: 'sidearm', value: Math.round(costOf(k, r) / 2), arm: k, rarity: r,
          desc: `Crew sidearm${r === 'metal' ? '' : `, ${R.label.toUpperCase()} — hits ×${R.mult.toFixed(2)}`}`
              + `${perk ? `, and it ${perk}` : ''}. ${d.desc} ARM ▸ hands it to one of your people.`,
        };
      }
    }
  }
  _registerCrates();

  // ── the numbers ──────────────────────────────────────────
  function meleeMult(man) { const d = def(of(man)); return d?.kind === 'melee' ? d.mult * rarityDef(rarityOf(man)).mult : 1; }
  function swingRate(man) { const d = def(of(man)); return d?.kind === 'melee' ? d.rate : 1; }
  function ammoMax(man) { return def(of(man))?.ammo ?? 0; }
  function ammo(man) {
    const max = ammoMax(man);
    if (!max) return 0;
    if (!Number.isFinite(man._ammo)) man._ammo = max;
    return man._ammo;
  }
  function shotDamage(man, target = null) {
    const d = def(of(man));
    if (!d || d.kind !== 'ranged') return 0;
    const lvl = man.getSkillLevel ? man.getSkillLevel('combat') : 0;
    const close = target && target.roomId === man.roomId ? d.close : 1;
    return (d.dmg + d.perLvl * lvl) * close * rarityDef(rarityOf(man)).mult;
  }

  /** HELIUM'S TRICK on a man just hit (update178): the knife freezes, the
   *  pistol shocks — the ion bolt's stun, 3 s, and not again until he has
   *  had 2 s of his own (else two helium guns hold a man for ever). */
  function afterStrike(man, target, now = (typeof performance !== 'undefined' ? performance.now() / 1000 : 0)) {
    const key = of(man);
    if (!key || !target || target.dead || !target.alive || rarityOf(man) !== 'helium') return false;
    if (key === 'laser_rifle') return false;                  // the rifle's trick is in fireAt
    if (target._heliumFree != null && now < target._heliumFree) return false;
    const kind = key === 'laser_knife' ? 'freeze' : 'shock';
    // held for 3 s — not stacked on a stun he already has
    target._stunT = Math.max(target._stunT ?? 0, TUNE.HELIUM_STUN);
    target._waypoints = [];
    target._stunKind = kind;
    target._heliumFree = now + TUNE.HELIUM_STUN + TUNE.HELIUM_REST;
    if (typeof Particles !== 'undefined') Particles.floatText?.(target.x, target.y - 34, kind === 'freeze' ? 'FROZEN!' : 'SHOCK!', CREW_RARITY.helium.col, 10);
    return true;
  }

  /** Rooms his gun reaches from `roomId`: his own, then `reach` steps
   *  along the deck through open doors. A Set of room ids. */
  function reachRooms(ship, roomId, reach) {
    const out = new Set([roomId]);
    let edge = [roomId];
    for (let s = 0; s < reach && edge.length; s++) {
      const next = [];
      for (const id of edge) {
        for (const r of (ship?.getOpenAdjacentRooms?.(id) ?? [])) {
          if (!out.has(r.id)) { out.add(r.id); next.push(r.id); }
        }
      }
      edge = next;
    }
    return out;
  }

  /** Who he could shoot at right now, nearest first. */
  function targets(man, ship) {
    const d = def(of(man));
    if (!d || d.kind !== 'ranged' || !ship) return [];
    const rooms = reachRooms(ship, man.roomId, d.reach);
    return ship.crew.filter(k => k !== man && k.alive && k.inRoom !== false && !k.isPrisoner && !k.frozen &&
                                 k.isPlayer !== man.isPlayer && rooms.has(k.roomId))
      .sort((a, b) => (a.roomId === man.roomId ? 0 : 1) - (b.roomId === man.roomId ? 0 : 1)
                   || Math.abs(a.x - man.x) - Math.abs(b.x - man.x)
                   || String(a.id).localeCompare(String(b.id)));
  }
  function canHit(man, ship, target) { return targets(man, ship).includes(target); }

  // ── the clock: cooldown, reload, the cell that refills ───
  function tick(man, dt) {
    const d = def(of(man));
    if (man._shot) { man._shot.t += dt; if (man._shot.t >= man._shot.life) man._shot = null; }
    if (man._aimT > 0) {
      man._aimT = Math.max(0, man._aimT - dt);
      if (man._aimDir) man._facing = man._aimDir;        // gun up, he faces what he fired at (update387, jj: „strzelający są ustawieni nie w stronę przeciwników")
    } else man._aimDir = 0;
    if (!d || d.kind !== 'ranged') return;
    ammo(man);
    dt *= man.zeroGCombat ? man.zeroGCombat() : 1;     // the gun's clock runs slow in zero-G (update250)
    if (man._armCd > 0) man._armCd = Math.max(0, man._armCd - dt);
    if (man._reloadT > 0) {
      man._reloadT = Math.max(0, man._reloadT - dt);
      if (man._reloadT === 0) man._ammo = d.ammo;
    }
    man._idleShotT = (man._idleShotT ?? 0) + dt;
    if (man._idleShotT >= TUNE.REFILL_IDLE && man._ammo < d.ammo && !(man._reloadT > 0)) man._ammo = d.ammo;
  }

  /** The sparks of his blow: a knife's in its rarity's colour, a fist's the old blue (update210). */
  function hitCol(man) { return def(of(man))?.kind === 'melee' ? shotCol(rarityOf(man)) : '#4db8ff'; }
  /** One shot, if the gun is ready. Returns true when it fired. */
  function fireAt(man, ship, target) {
    const d = def(of(man));
    if (!d || d.kind !== 'ranged' || !target || target.dead) return false;
    if (man._armCd > 0 || man._reloadT > 0 || ammo(man) <= 0) return false;
    man._facing = man._aimDir = target.x >= man.x ? 1 : -1;
    man._aimT = TUNE.AIM_HOLD;
    man._idleShotT = 0;
    man._ammo -= 1;
    man._armCd = d.every;
    if (man._ammo <= 0) man._reloadT = d.reload;
    const m = muzzle(man), hy = target.y - 12;
    man._shot = { key: man.sidearm, who: target.id, rar: rarityOf(man), x0: m.x, y0: m.y, x1: target.x, y1: hy, t: 0, life: d.life };
    if (typeof Audio !== 'undefined') Audio.sfx?.sidearm?.(man.sidearm);
    /* THE HELIUM RIFLE (update178): now and then one shot takes 100 HP */
    let dmg = shotDamage(man, target);
    if (man.sidearm === 'laser_rifle' && rarityOf(man) === 'helium' && Math.random() < TUNE.HELIUM_SNIPE) {
      dmg = Math.max(dmg, TUNE.HELIUM_SNIPE_HP);
      if (typeof Particles !== 'undefined') Particles.floatText?.(target.x, target.y - 34, 'HELIUM SHOT!', CREW_RARITY.helium.col, 11);
    }
    man.strike(target, dmg);
    afterStrike(man, target);
    if (typeof Particles !== 'undefined') Particles.laserHit?.(target.x, hy, shotCol(rarityOf(man)));
    man.creditMeleeSwing?.();          // COMBAT XP: a shot teaches what a swing does
    return true;
  }

  /* ── IN CLOSE QUARTERS NO GUN (update194, jj: "załogant z bronią nie może
   * jej używać, jeżeli walczy z przeciwnikiem w zwarciu — wtedy używa
   * pięści, jeżeli nie ma noża"). An enemy hand within arm's length of a
   * gunman: the gun goes down and he fights with his fists. */
  const CLOSE = 24;      // px: arm's length
  /** The foe in his face, if any — a man of theirs fighting hand to hand, at arm's length. */
  function inClinch(man, foes) {
    return (foes ?? []).filter(k => !k.shooter && k.alive && !(k._stunT > 0) && Math.abs(k.x - man.x) <= CLOSE)
      .sort((a, b) => Math.abs(a.x - man.x) - Math.abs(b.x - man.x))[0] ?? null;
  }

  /** A gunman in a room with the enemy: to his side's edge, gun up, fire —
   *  or, with one of theirs in his face, his fists (update194). */
  function shootInRoom(man, ship, foes, dt) {
    const clinch = inClinch(man, foes);
    if (clinch) {
      man._setAnim?.('fight');
      man._facing = clinch.x >= man.x ? 1 : -1;
      man._clinch = clinch;
      if (man.attackTimer?.tick?.(dt)) {
        man.strike(clinch, man.meleeDamage());
        if (typeof Particles !== 'undefined') Particles.laserHit?.(clinch.x, clinch.y - 10, hitCol(man));
        man.creditMeleeSwing?.();
      }
      return;
    }
    man._clinch = null;
    const room = ship?.getRoomById?.(man.roomId);
    if (room) {
      const mine = ship.crew.filter(k => k.alive && k.inRoom !== false && !k.isPrisoner &&
                                         k.roomId === man.roomId && k.isPlayer === man.isPlayer && k.shooter)
        .sort((a, b) => String(a.id).localeCompare(String(b.id)));
      const i = Math.max(0, mine.indexOf(man));
      const pad = Math.min(TUNE.EDGE + i * 8, Math.max(0, room.w / 2 - 2));
      const want = man.isPlayer ? room.x + pad : room.x + room.w - pad;
      const step = 40 * dt;
      man.x += Utils.clamp(want - man.x, -step, step);
    }
    man._setAnim?.('shoot');
    const t = targets(man, ship).find(k => foes.includes(k)) ?? foes[0];
    if (t) man._facing = t.x >= man.x ? 1 : -1;
    fireAt(man, ship, t);
  }

  /** From a standing start, nobody in his own room: across the doors. */
  function shootAcross(man, ship, dt = 0) {
    man._aimAcross = false;
    const fresh = !(man._aimK > 0);
    if (!isRanged(of(man)) || man.isPassenger || man.isPrisoner) return false;
    const t = targets(man, ship)[0];
    if (!t) { man._aimK = 0; return false; }
    if (!(TUNE.AIM_ACROSS > 0)) return fireAt(man, ship, t);
    if (man.carrying || man.busy || man._ridingShaft) { man._aimK = 0; return false; }
    /* HE FIGHTS, HE DOES NOT WORK (update400, jj 29.12 08:33: „załogant z bronią długą to kuca i namierza, ładuje się mały pasek, nie ma tak, że
       zajmuje się modułem wtedy, a walczy"): kneeling behind the open door, the bar fills, the shot goes. `Ship.crewOperating` leaves him out. */
    man._aimAcross = true;
    man._facing = t.x >= man.x ? 1 : -1;
    man._setAnim?.('shoot');
    const ready = !(man._reloadT > 0) && ammo(man) > 0;
    man._aimK = ready ? Math.min(1, (fresh && !(man._armCd > 0) ? 0.3 : man._aimK ?? 0) + dt * (man.zeroGCombat ? man.zeroGCombat() : 1) / TUNE.AIM_ACROSS) : 0;
    if (man._aimK >= 1 && fireAt(man, ship, t)) man._aimK = 0;
    return true;
  }

  // ── the pictures ─────────────────────────────────────────
  const P = (g, x, y, w, h, c, a = 1) => {
    g.globalAlpha = a; g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); g.globalAlpha = 1;
  };

  /** The weapon at (hx, hy), the hand; `down` = the arm hangs. Facing right. */
  function paintHeld(g, key, hx, hy, down = false, glow = 0.3) {
    if (key === 'laser_knife') {
      if (down) {
        P(g, hx, hy - 1, 2, 2, '#3a3f4c'); P(g, hx - 1, hy + 1, 4, 1, '#8a93a6');
        P(g, hx - 1, hy + 2, 4, 6, '#5ff3ff', 0.25); P(g, hx, hy + 2, 2, 5, '#9ff8ff'); P(g, hx, hy + 2, 1, 5, '#ffffff');
        return;
      }
      P(g, hx, hy, 2, 2, '#3a3f4c'); P(g, hx + 2, hy - 1, 1, 4, '#8a93a6');
      P(g, hx + 2, hy - 1, 9, 4, '#5ff3ff', glow);
      P(g, hx + 3, hy, 7, 2, '#9ff8ff'); P(g, hx + 3, hy, 7, 1, '#ffffff');
      return;
    }
    if (key === 'plasma_pistol') {
      P(g, hx - 1, hy - 1, 7, 3, '#4a4f60'); P(g, hx - 1, hy - 1, 7, 1, '#6e7590');
      P(g, hx, hy + 2, 2, 3, '#2a2e38'); P(g, hx + 2, hy, 2, 1, '#c06bff');
      P(g, hx + 6, hy - 1, 1, 2, '#e3b6ff');
      return;
    }
    if (key === 'laser_rifle') {
      P(g, hx - 9, hy, 3, 3, '#2a2e38');
      P(g, hx - 6, hy - 1, 12, 3, '#3c4252'); P(g, hx - 6, hy - 1, 12, 1, '#5a6278');
      P(g, hx - 3, hy - 3, 5, 1, '#8a93a6'); P(g, hx - 2, hy - 2, 1, 1, '#8a93a6');
      P(g, hx - 1, hy + 2, 2, 2, '#2a2e38');
      P(g, hx - 5, hy + 2, 3, 2, '#ff5566', 0.8);
      P(g, hx + 6, hy, 6, 1, '#8a93a6'); P(g, hx + 12, hy - 1, 1, 3, '#ff5566');
    }
  }

  /** On the move: holstered at the hip, the rifle slung across his back. */
  function paintSlung(g, key, x, y) {
    if (key === 'laser_knife')   { P(g, x + 1, y - 4, 1, 4, '#5ff3ff', 0.8); P(g, x + 1, y - 5, 1, 1, '#3a3f4c'); }
    if (key === 'plasma_pistol') { P(g, x - 1, y - 5, 4, 2, '#4a4f60'); P(g, x - 1, y - 3, 2, 2, '#2a2e38'); }
    if (key === 'laser_rifle')   { for (let i = 0; i < 9; i++) P(g, x - 8 + i, y - 4 - i, 2, 1, i < 2 ? '#2a2e38' : '#3c4252'); P(g, x + 1, y - 13, 1, 1, '#ff5566'); }
  }

  /* IN HIS FIST, NOT BESIDE HIM (update387, jj 26.12: „broń bardziej dopasować do ciała, noże powinny być trzymane w
     dłoniach"): where the fist is on each frame of the drawn man's swing, measured off the sheet (from his feet, facing
     right), and how the blade stands in it; the two hands of the aiming pose. */
  const FIST = [{ x: 3.7, y: -11.5, a: -0.75 }, { x: 1.8, y: -10.2, a: -1.05 }, { x: 7.7, y: -10.5, a: 0.05 }, { x: 3.7, y: -11, a: -0.55 }];
  const AIM = { laser_rifle: { x: 4.6, y: -8.8 }, plasma_pistol: { x: 5.4, y: -8.8 }, laser_knife: { x: 5.4, y: -8.8 } };
  /** Where the hand is, for the frame on screen. */
  function hand(man) {
    const st = man._animKey ?? man._animState, f = man.anim?.frame ?? 0, native = !!man.anim?.native;
    if (st === 'shoot' || man._aimT > 0) {
      const A = AIM[of(man)] ?? AIM.laser_knife;
      return { x: man.x + A.x, y: man.y + A.y, down: false, pose: 'aim', fist: native };
    }
    if (st === 'fight') {
      /* hand to hand a gunman uses his fists (update194): the gun is slung, both hands are free */
      if (isRanged(of(man))) return { x: man.x, y: man.y, down: true, pose: 'slung' };
      const F = FIST[f % FIST.length];
      return { x: man.x + F.x, y: man.y + F.y, down: false, pose: 'punch', turn: F.a, fist: native };
    }
    if (st === 'walk') return { x: man.x, y: man.y, down: true, pose: 'slung' };
    return null;                        // at a console, eating, facing us: not shown
  }

  /** His weapon where his hand is — mirrored the way CrewMember.draw
   *  mirrors him. Ship.draw calls it for everyone after the crew pass. */
  function drawHeld(ctx, man) {
    const key = of(man);
    if (!key || man.down || man.frozen) return;
    const h = hand(man);
    /* THE GLOW STAYS ON (update186, jj 31.10: "animacja fioletowa jak
       chodzą powinna działać zawsze, jak stoją też"). At a console, eating,
       healing, facing us: no weapon is drawn, but its rarity glows at his
       hip in its own colour — Helium violet, Gold gold… */
    if (!h) {
      paintRarity(ctx, rarityOf(man), { x: man.x, y: man.y, down: true, pose: 'slung' }, key);
      return;
    }
    ctx.save();
    if (man._facing === -1) { ctx.scale(-1, 1); ctx.translate(-man.x * 2, 0); }
    /* slung and holstered with the same drawn picture, small (update387): the rifle up his back, the pistol and the
       knife at his belt; the code's pixels and the gem where there is no picture */
    if (h.pose === 'slung') {
      const S = SLUNG[key];
      if (!S || !drawHeldArt(ctx, key, rarityOf(man), { x: h.x + S.x, y: h.y + S.y, down: false, turn: S.a, px: S.px })) { paintSlung(ctx, key, h.x, h.y); paintRarity(ctx, rarityOf(man), h, key); }
    }
    else {
      if (!drawHeldArt(ctx, key, rarityOf(man), h)) { paintHeld(ctx, key, h.x, h.y, h.down, 0.3); paintRarity(ctx, rarityOf(man), h, key); }
      /* …and his glove closed over the grip (update387): the same man drawn once more, only the hand of him */
      const body = man._aimT > 0 && man._animState !== 'shoot' ? man._aimAnim : man.anim;
      if (h.fist && body?.draw && ctx.clip) {
        ctx.beginPath(); ctx.arc(h.x, h.y, FIST_R, 0, Math.PI * 2); ctx.clip();
        body.draw(ctx, man.x, man.y, 32, 32);
      }
    }
    ctx.restore();
  }

  /* ── THE DRAWN WEAPON IN HIS HAND (update250, jj 21.11: „broń — dodaj naszą grafikę do załogi, jak strzela,
     zobaczymy, jak ją zmniejszysz, czy będzie dobrze wyglądała; noże też") ── the same picture as on its crate
     (art/item_<key>[_<rarity>].png), shrunk to the man: `px` its width on screen, `grip` where his hand closes on it
     (fractions of the picture), `flip` when GPT drew it facing left, `ang` turning it to point ahead (the knife is
     drawn on the diagonal), `downAng` how far it tips when his arm hangs. Facing right; drawHeld mirrors it. */
  const SLUNG = { laser_rifle: { x: -4.6, y: -7.2, a: -1.32, px: 14 }, plasma_pistol: { x: 0.2, y: -7.6, a: 1.45, px: 5.5 }, laser_knife: { x: 0.2, y: -7.8, a: 1.5, px: 6.5 } };
  const FIST_R = 1.7;                   // the glove over the grip, in deck units
  const RIM = { dark: 0.85, col: 0.45 };   // the rarity's rim (update387, jj: „otoczka za gruba"; it was 2 and 1)
  const HELD_ART = {
    plasma_pistol: { px: 9, grip: [0.81, 0.49], flip: true,  ang: 0,    downAng: 1.1 },
    laser_rifle:   { px: 19, grip: [0.30, 0.73], flip: false, ang: 0,    downAng: 0.9 },
    laser_knife:   { px: 10, grip: [0.22, 0.70], flip: false, ang: 0.71, downAng: 1.25 },
  };
  /** The picture at his hand `h`; false when there is none (the code's pixels draw it then). */
  function drawHeldArt(g, key, rar, h) {
    const A = HELD_ART[key], img = art(key, rar);
    if (!A || !img || !img.width) return false;
    const k = (h.px ?? A.px) / img.width;
    g.save();
    g.imageSmoothingEnabled = true;
    g.translate(h.x, h.y);
    g.rotate(A.ang + (h.down ? A.downAng : 0) + (h.turn ?? 0));
    g.scale(A.flip ? -k : k, k);
    const ox = -img.width * A.grip[0], oy = -img.height * A.grip[1];
    /* ITS RARITY ON ITS OWN EDGE (update279, jj 30.11: „animacja broni, jak ma załogant, miesza się z kolorem
       załoganta — trzeba coś innego wymyślić"): the soft cloud of the rarity's colour lay over his suit and the two
       colours ran together. Now the weapon alone is drawn round with a thin, dark-backed rim of its colour (a dark
       line first, then the colour, pulsing a little) — the suit under it is untouched. */
    const rim = rimArt(key, rar, img);
    if (rim) {
      const d = 1 / k, t = (typeof performance !== 'undefined' ? performance.now() / 1000 : 0);
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];
      g.globalAlpha = 0.85;
      dirs.forEach(([x, y]) => g.drawImage(rim.dark, ox + x * d * RIM.dark, oy + y * d * RIM.dark, img.width, img.height));
      g.globalAlpha = 0.75 + 0.25 * Math.sin(t * 3);
      dirs.forEach(([x, y]) => g.drawImage(rim.col, ox + x * d * RIM.col, oy + y * d * RIM.col, img.width, img.height));
      g.globalAlpha = 1;
    }
    g.drawImage(img, ox, oy, img.width, img.height);   // his hand on the grip, mirrored or not
    if (rim && rarityKey(rar) === 'helium' && !h.px) {                                     // and Helium still crackles, on the weapon
      const t = (typeof performance !== 'undefined' ? performance.now() / 1000 : 0);
      for (let i = 0; i < 2; i++) {
        const ph = t * 7 + i * 2.6; if (Math.sin(ph * 1.7) < 0.3) continue;
        const sx = ox + img.width * (0.25 + 0.5 * ((Math.cos(ph) + 1) / 2)), sy = oy + img.height * (0.3 + 0.4 * ((Math.sin(ph * 1.3) + 1) / 2));
        g.fillStyle = '#f0d8ff'; g.fillRect(sx - 1 / k, sy - 1 / k, 2 / k, 2 / k);
      }
    }
    g.restore();
    return true;
  }
  /** The weapon's silhouette in its rarity's colour, and in near-black — the rim (update279). null for Metal. */
  const _rims = new Map();
  function rimArt(key, rar, img) {
    const r = rarityKey(rar);
    if (r === 'metal' || typeof document === 'undefined') return null;
    const id = `${key}|${r}`;
    if (_rims.has(id)) return _rims.get(id);
    let out = null;
    try {
      const mk = (col) => {
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
        const x = c.getContext('2d'); x.drawImage(img, 0, 0);
        x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
        return c;
      };
      out = { col: mk(CREW_RARITY[r].col), dark: mk('#05070c') };
    } catch (e) { out = null; }
    _rims.set(id, out);
    return out;
  }

  /* ── WHAT IT IS MADE OF, SEEN (update180, jj 30.10: "rarity widoczne już
     teraz") ── Until GPT draws the fifteen pictures: a glow of its
     rarity's colour round the weapon in his hand — none for Metal, a
     little more each step — and Helium crackles: violet sparks. */
  const RARITY_GLOW = { metal: 0, jadeite: 0.28, silver: 0.34, gold: 0.42, helium: 0.5 };
  function paintRarity(g, rar, h, key, now = (typeof performance !== 'undefined' ? performance.now() / 1000 : 0)) {
    const r = rarityKey(rar), a = RARITY_GLOW[r];
    if (!a) return false;
    const col = CREW_RARITY[r].col;
    const len = key === 'laser_rifle' ? 14 : key === 'plasma_pistol' ? 7 : 10;
    const cx = h.pose === 'slung' ? h.x : h.x + (h.down ? 1 : len / 2), cy = h.pose === 'slung' ? h.y - 5 : h.y + (h.down ? 4 : 0);
    const R = len * 0.9 + 3;
    g.save();
    if (h.pose === 'slung' || h.gem) {
      /* at his hip (update279): a small gem of its colour on a dark edge, not a cloud over his suit */
      const gy = cy + 2, sz = 1.6;           // smaller (update387)
      g.fillStyle = '#05070c'; g.beginPath(); g.moveTo(cx, gy - sz - 1.2); g.lineTo(cx + sz + 1.2, gy); g.lineTo(cx, gy + sz + 1.2); g.lineTo(cx - sz - 1.2, gy); g.closePath(); g.fill();
      g.fillStyle = col; g.beginPath(); g.moveTo(cx, gy - sz); g.lineTo(cx + sz, gy); g.lineTo(cx, gy + sz); g.lineTo(cx - sz, gy); g.closePath(); g.fill();
      g.restore();
      return true;
    }
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, R * 0.7);
    gr.addColorStop(0, Utils.rgba ? Utils.rgba(col, a) : col); gr.addColorStop(1, Utils.rgba ? Utils.rgba(col, 0) : 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(cx - R, cy - R, R * 2, R * 2);
    if (r === 'helium') {
      for (let i = 0; i < 3; i++) {
        const ph = now * 7 + i * 2.1, on = Math.sin(ph * 1.7) > 0.2;
        if (!on) continue;
        const sx = cx + Math.cos(ph) * (R - 3), sy = cy + Math.sin(ph * 1.3) * (R * 0.5);
        P(g, sx, sy, 1, 1, '#f0d8ff'); P(g, sx - 1, sy, 1, 1, col, 0.8); P(g, sx + 1, sy, 1, 1, col, 0.8);
      }
    }
    g.restore();
    return true;
  }

  function muzzle(man) {
    const reach = man.sidearm === 'laser_rifle' ? 18 : 13;                      // the barrel's end in the new grip (update387)
    return { x: man.x + (man._facing < 0 ? -reach : reach), y: man.y - 10.5 };
  }

  /** A shot in flight. Plasma: a bolt with a tail; laser: a beam. */
  /* THE SHOT IN ITS RARITY'S COLOUR (update210, jj: "srebrna broń — efekt cząsteczek srebrny, złota — złoty"):
     Metal a cold steel-white, the rest their bar's colour */
  const SHOT_COL = { metal: '#cfd8e4', jadeite: '#3fd08a', silver: '#e8f0fa', gold: '#ffc83a', helium: '#b46bff' };
  function shotCol(rar) { return SHOT_COL[rarityKey(rar)]; }
  function paintShot(g, key, x0, y0, x1, y1, f, rar = 'metal') {
    const col = shotCol(rar);
    if (key === 'laser_rifle') {
      g.save(); g.lineCap = 'round'; g.globalAlpha = 1 - f * 0.6;
      g.strokeStyle = Utils.rgba ? Utils.rgba(col, 0.35) : col; g.lineWidth = 5; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      g.strokeStyle = col; g.lineWidth = 2; g.stroke();
      g.strokeStyle = '#ffffff'; g.lineWidth = 0.8; g.stroke();
      g.restore(); return;
    }
    const bx = x0 + (x1 - x0) * f, by = y0 + (y1 - y0) * f, dir = Math.sign(x1 - x0) || 1;
    g.save();
    for (let i = 0; i < 5; i++) { g.globalAlpha = 0.5 - i * 0.09; g.fillStyle = col; g.fillRect(bx - dir * (i * 3 + 2), by - 1, 3, 2); }
    g.globalAlpha = 1; g.fillStyle = Utils.rgba ? Utils.rgba(col, 0.4) : col; g.beginPath(); g.arc(bx, by, 4, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f0d8ff'; g.fillRect(bx - 2, by - 1, 4, 2);
    g.restore();
  }

  /** Called by CrewMember.draw after his transform: the shot, his charges. */
  function drawOver(ctx, man) {
    const s = man._shot;
    if (s) paintShot(ctx, s.key, s.x0, s.y0, s.x1, s.y1, Utils.clamp(s.t / s.life, 0, 1), s.rar);
    const d = def(of(man));
    if (!d || d.kind !== 'ranged' || man.down) return;
    const n = ammo(man);
    if (n >= d.ammo && !(man._reloadT > 0)) return;      // a full cell says nothing
    const w = 3, x0 = Math.round(man.x - (d.ammo * (w + 1)) / 2), y = Math.round(man.y - 28);
    ctx.save();
    for (let i = 0; i < d.ammo; i++) {
      ctx.fillStyle = man._reloadT > 0 ? (i < d.ammo * (1 - man._reloadT / d.reload) ? '#5a6278' : '#1a2030')
                                       : i < n ? d.col : '#1a2030';
      ctx.fillRect(x0 + i * (w + 1), y, w, 2);
    }
    ctx.restore();
  }

  /** jj's drawn picture of it (update177): art/item_<key>.png, when it is
   *  on disk — the code's pixels are the floor. */
  function art(key, rar = 'metal') {
    if (typeof Assets === 'undefined' || !Assets.source) return null;
    /* its rarity's picture first (update178: item_<key>_<rarity>, from GPT),
       then the one picture jj drew of it */
    const r = rarityKey(rar);
    for (const n of r === 'metal' ? ['item_' + key + '_metal', 'item_' + key] : ['item_' + key + '_' + r, 'item_' + key]) {
      if (Assets.source(n) === 'file') return Assets.get(n) ?? null;
    }
    return null;
  }
  /** The crate's picture on any grid, centred on (cx, cy), `s` px a pixel;
   *  `box` {w, h}: the room the picture may fill (a drawn one fills it). */
  function icon(g, key, cx, cy, s = 3, box = null, rar = 'metal') {
    if (!def(key)) return;
    const img = art(key, rar);
    const rr = rarityKey(rar), glow = RARITY_GLOW[rr];
    if (img && img.width) {
      const span = key === 'laser_rifle' ? 22 : key === 'plasma_pistol' ? 8 : 11;
      const W = box?.w ?? span * s * 1.2, H = box?.h ?? Math.max(6 * s, W * 0.6);
      const k = Math.min(W / img.width, H / img.height);
      const w = img.width * k, h = img.height * k;
      g.save(); g.imageSmoothingEnabled = true;
      /* its rarity: a halo in its colour behind it, until GPT's picture
         of that rarity arrives (that one carries its own glow) */
      const own = rr !== 'metal' && typeof Assets !== 'undefined' && Assets.source?.('item_' + key + '_' + rr) === 'file';
      if (glow && !own) { g.shadowColor = CREW_RARITY[rr].col; g.shadowBlur = 6 + glow * 16; }
      g.drawImage(img, Math.round(cx - w / 2), Math.round(cy - h / 2), Math.round(w), Math.round(h));
      g.restore();
      return;
    }
    g.save(); g.translate(Math.round(cx), Math.round(cy)); g.scale(s, s);
    g.imageSmoothingEnabled = false;
    const off = key === 'laser_rifle' ? [-2, 0] : key === 'plasma_pistol' ? [-3, -1] : [-6, -1];
    paintHeld(g, key, off[0], off[1], false, 0.3);
    g.restore();
  }
  /** The biggest whole pixel size that fits the weapon into w × h. */
  function iconScale(key, w, h) {
    const span = key === 'laser_rifle' ? 22 : key === 'plasma_pistol' ? 8 : 11;
    return Math.max(1, Math.min(Math.floor(w / span), Math.floor(h / 6)));
  }

  // ── arming: a crate out of a grid into a man's hand ─────
  /** Put `item` (an arm_ crate in `grid`) in this man's hand. What he
   *  held goes back into the same grid; no room for it, nothing moves.
   *  Works on a live CrewMember and on a barracks record alike. */
  function armFromGrid(grid, item, man) {
    const key = keyOfCrate(item?.defKey);
    if (!key) return { ok: false, message: 'That is not a crew sidearm.' };
    if (!man || man.isPet || (typeof CORP_DEFS !== 'undefined' && CORP_DEFS[man.race]?.pet)) return { ok: false, message: 'A cat does not carry a gun.' };
    if (man.isRobot) return { ok: false, message: `${man.name} is a robot — a crew sidearm is made for a man's hand.` };   // update291 (jj 3.12)
    if (man.dead || man.state === 'dead') return { ok: false, message: `${man.name} is past arming.` };
    if (!grid?.items?.includes(item)) return { ok: false, message: 'It is not in the hold.' };
    if (item.damaged) return { ok: false, message: 'Too damaged to use — the broker buys scrap.' };
    const rar = rarityOfCrate(item.defKey) ?? 'metal';
    const old = def(man.sidearm) ? man.sidearm : null, oldRar = rarityKey(man.sidearmRarity);
    const home = { x: item.x, y: item.y, rot: item.rot };
    grid.remove(item);
    if (old) {
      const back = new CargoItem(crateKey(old, oldRar));
      if (!grid.autoPlace(back)) {
        grid.place(item, home.x, home.y) || grid.autoPlace(item);
        return { ok: false, message: `No room in the hold for his ${labelOf(old, oldRar)} — make room first.` };
      }
    }
    man.sidearm = key;
    man.sidearmRarity = rar;                       // update178
    // A live man starts with a full cell; a barracks record keeps no clock.
    if (typeof man.getSkillLevel === 'function') { man._ammo = CREW_ARMS[key].ammo ?? undefined; man._reloadT = 0; man._armCd = 0; }
    return { ok: true, old, message: `${man.name} carries the ${labelOf(key, rar)}${old ? ` — his ${labelOf(old, oldRar)} is in the hold` : ''}.` };
  }

  /** Take his weapon off him into `grid`. */
  function disarmToGrid(grid, man) {
    const old = def(man?.sidearm) ? man.sidearm : null;
    if (!old) return { ok: false, message: 'He carries nothing.' };
    const rar = rarityKey(man.sidearmRarity);
    const it = new CargoItem(crateKey(old, rar));
    if (!grid?.autoPlace?.(it)) return { ok: false, message: `No room for the ${labelOf(old, rar)}.` };
    man.sidearm = null;
    man.sidearmRarity = null;
    if (typeof man.getSkillLevel === 'function') man._ammo = undefined;
    return { ok: true, message: `${man.name} handed in the ${labelOf(old, rar)}.` };
  }

  // ── who sells them, who carries them ─────────────────────
  function _hash(seed, k) {
    let h = (seed >>> 0) ^ Math.imul(k + 1, 0x9e3779b1);
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  /** A port's shelf of sidearms, from its own seed (it does not move the
   *  station's dice, so nothing else about the port changes): 2–4, a
   *  fleet yard more, the rifle from sector 2. */
  /** A rarity off the weights (update178), from a number in [0, 1). */
  function rollRarity(u) {
    const total = RARITY_KEYS.reduce((a, r) => a + CREW_RARITY[r].weight, 0);
    let x = u * total;
    for (const r of RARITY_KEYS) { x -= CREW_RARITY[r].weight; if (x < 0) return r; }
    return 'metal';
  }
  function portStock(seed = 0, sector = 1, type = 'general') {
    const n = 2 + Math.floor(_hash(seed, 1) * 3) + (type === 'military' ? 1 : 0);
    const out = [];
    for (let i = 0; i < n; i++) {
      const r = _hash(seed, 10 + i);
      const key = r < 0.45 ? 'laser_knife' : (r < 0.8 || sector < 2) ? 'plasma_pistol' : 'laser_rifle';
      out.push({ key, rar: rollRarity(_hash(seed, 40 + i)), sold: false });
    }
    return out;
  }
  /** What a hostile hand carries: nothing in sector 1, then more and
   *  better; a boss's people are always armed. */
  function rollEnemy(sector = 1, boss = false, rnd = Math.random) {
    const s = Math.max(1, sector | 0);
    if (!boss && s < TUNE.ENEMY_FROM) return null;
    const p = boss ? 1 : Math.min(0.7, 0.2 * (s - 1));
    if (rnd() >= p) return null;
    const r = rnd();
    const rifle = boss ? 0.3 : Math.min(0.25, 0.06 * (s - 1));
    return r < rifle ? 'laser_rifle' : r < rifle + 0.4 ? 'plasma_pistol' : 'laser_knife';
  }
  /** The rarity a hostile hand carries (update178): the weights; a boss's
   *  people one step better than they rolled. */
  function rollEnemyRarity(boss = false, rnd = Math.random) {
    const r = rollRarity(rnd());
    return boss ? RARITY_KEYS[Math.min(RARITY_KEYS.length - 1, RARITY_KEYS.indexOf(r) + 1)] : r;
  }

  return {
    TUNE, KEYS, DEFS: CREW_ARMS,
    def, of, isRanged, crateKey, keyOfCrate,
    RARITY: CREW_RARITY, RARITY_KEYS, rarityKey, rarityOf, rarityOfCrate, labelOf, costOf, perkOf, rollRarity, rollEnemyRarity, afterStrike,
    meleeMult, swingRate, ammoMax, ammo, shotDamage,
    reachRooms, targets, canHit, tick, fireAt, shootInRoom, shootAcross, inClinch, CLOSE,
    hand, FIST, RIM, drawHeld, drawHeldArt, HELD_ART, drawOver, icon, iconScale, paintHeld, paintRarity, RARITY_GLOW, muzzle, SHOT_COL, shotCol, hitCol, paintShot,
    armFromGrid, disarmToGrid, portStock, rollEnemy,
  };
})();

window.CrewArms = CrewArms;
window.CREW_ARMS = CREW_ARMS;
window.CREW_RARITY = CREW_RARITY;
