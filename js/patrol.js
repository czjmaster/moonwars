'use strict';

/* ══ THE LUNAR PATROL (update231) ═════════════════════════════════════════
 *
 * jj 12.11: „spotykamy patrol, jest dialog i prośba o wyłączenie osłon i
 * zmniejszenie ciągu silnika do 1 lev; robimy to, następnie znów połączenie i
 * mówią, że będą skanować, scan chwilę trwa, po skanie jak wszystko jest ok
 * puszczają; jeżeli mamy kontrabandę, to poproszą o wejście na pokład,
 * przeszukają kabiny, jak znajdą kontrabandę, wystawiają mandat i kontrabandę
 * zabierają. Oczywiście można próbować walczyć, ale ten przeciwnik jest mocny…
 * ten event powinien być czasem pod koniec sektora".
 *
 * The customs cruiser Maat (update171) used to turn up in place of an ordinary
 * fight, at random, and drag you in on a clock. She is the PATROL now, and she
 * TALKS. A fight against her runs through these phases:
 *
 *   approach  — she comes alongside; a moment later she calls
 *   (call)    — „shields off, drive to one" — comply, or refuse (a fight)
 *   powered   — you complied; she waits a beat, then calls again
 *   (scanCall)— „hold still, scanning"
 *   scan      — SCAN_TIME seconds of a sweep across your hull
 *   (clean)   — nothing aboard: she lets go of you
 *   (found)   — contraband: „we are coming aboard" — let them, or resist
 *   search    — INSPECTORS walk your deck and search the rooms
 *   (verdict) — what they took and the fine; she lets go of you
 *   hostile   — refused, resisted, defied, or you hurt her: the fight
 *
 * THE BRIBE (update232, jj 13.11: „tak, ale nie każdy przyjmie, co będzie
 * powodem kontroli automatycznie"): the third answer to her first call. Each
 * patrol's captain either takes money or does not (`takesBribes`, rolled once
 * at `begin` — asking twice does not change him). Taken: the CC go, she lets
 * you go, no scan. Refused: the CC stay, and the attempt itself is the reason
 * — (bribeRefused) she comes aboard at once, scan or no scan, contraband or
 * not; let her (the power goes down) or resist (a fight).
 *
 * The bracketed ones are her calls: `takeHail()` hands the game the next one
 * (game.js turns it into a dialog), and the answer comes back through
 * `choose()`. While she is talking to you, you keep your shields DOWN and the
 * drive at ONE: power either back up and she warns you once, and after GRACE
 * seconds she opens fire.
 *
 * Her TRACTOR holds you through all of it — unless your engines run above what
 * it holds (SYSTEM_DEFS.tractor.holdPerLevel × its powered levels): then the
 * drive is free and you may simply jump. That is the other way out.
 *
 * Not saved (a fight is not). The meeting itself is: once a sector
 * (`run.patrolSector`).
 * ═════════════════════════════════════════════════════════════════════════ */

const PATROL = {
  on: true,            // the tests of everything else switch her off (harness), as FOE_AWAY
  /* WHERE (jj: „czasem pod koniec sektora"): a roll on every jump into one of
     the last COLS_BEFORE_EXIT columns before the exit (or the boss), once a
     sector. A hold with contraband in it draws them more often. */
  /* …ON AN EVENT, 50/50 (update254, jj 23.11: „scan statek ma być oznaczony jako event, zmień z enemy na event —
     50/50, że będzie, nie zawsze jest, na końcu sektorów"): she meets you only on a „?" node near the end, half the
     time — never in place of a fight marked ENEMY. */
  ODDS: 0.50,
  ODDS_HOT: 0.70,
  COLS_BEFORE_EXIT: 2,
  KINDS: ['event'],                    // what she can turn up instead of
  /* the talk */
  HAIL_DELAY: 1.2,     // s alongside before the first call
  COMPLY_DELAY: 2.5,   // s after you power down before she calls to scan
  SCAN_TIME: 10,       // s of the sweep
  GRACE: 8,            // s to power down again before she opens fire
  /* the bribe (update232): its price by sector (the last for any deeper), and
     the share of captains who take one */
  BRIBE: [60, 80, 100],
  BRIBE_ODDS: 0.5,
  /* THE BIGGER ENVELOPE (update366, jj 17.12: „przy przekupieniu skanera … zrób 2 wybory — jeden kosztuje więcej, ale
     większa szansa, że kapitan się przekupi; jak gracz będzie miał kontrabandę, to warto będzie zapłacić więcej”) */
  BRIBE_BIG: { mult: 2, odds: 0.85 },
  /* the search */
  INSPECTORS: 2,
  SEARCH_ROOMS: 3,     // rooms of the deck they come aboard on, between them
  SEARCH_TIME: 3,      // s a room
  WALK: 55,            // px/s
  /* her teeth (jj: „dobry statek… kapitan… załoga dobra, broń srebrna, gold") */
  TRACTOR_LEVEL: [2, 2, 3],          // by sector (the last for any deeper)
  SHIELD_LEVEL: 4,                   // two layers
  GUNS_EARLY: ['laser_burst', 'laser_basic'],
  GUNS_LATE: ['laser_burst', 'laser_heavy'],
  CREW: 6,
  CAPTAIN_LEVEL: 6,                  // + 2 a sector
  RARITY: ['silver', 'silver', 'gold'],
};

const Patrol = (() => {
  let S = null;                       // this fight's patrol, or null

  /* ── WHERE SHE TURNS UP ──────────────────────────────────── */

  /** Does the patrol meet us on this jump? (`rnd` for the tests.) */
  function rollAt(node, opts = {}) {
    if (!node || !PATROL.on) return false;
    const run = opts.run ?? (typeof Save !== 'undefined' ? Save.getRun() : null);
    if (!run) return false;
    const cols = opts.cols ?? (typeof SectorMap !== 'undefined' ? SectorMap.GRID.cols : 0);
    if (!cols) return false;
    const sector = run.sector ?? 1;
    if (run.patrolSector === sector) return false;                    // once a sector
    if (!PATROL.KINDS.includes(node.type) || node.wantedId) return false;
    const last = cols - 1;                                            // the exit / boss column
    if (node.col >= last || node.col < last - PATROL.COLS_BEFORE_EXIT) return false;
    const p = opts.hot ? PATROL.ODDS_HOT : PATROL.ODDS;
    return (opts.rnd ?? Math.random()) < p;
  }

  /* ── THE FIGHT ───────────────────────────────────────────── */

  function begin(combat, rnd = Math.random(), rnd2 = Math.random()) {
    S = { phase: 'approach', t: PATROL.HAIL_DELAY, hail: null, graceT: null, warned: false,
          scan: 0, found: false, inspectors: [], searched: 0, verdict: null, combat,
          takesBribes: rnd < PATROL.BRIBE_ODDS, takesBig: rnd2 < PATROL.BRIBE_BIG.odds, bribeTried: false, bribed: false };
    return S;
  }

  /** What a bribe costs in this sector. */
  function bribePrice(sector) {
    const L = PATROL.BRIBE;
    return L[Math.max(0, Math.min(L.length - 1, (sector ?? 1) - 1))];
  }

  /** The bigger envelope's price (update366). */
  function bigBribePrice(sector) { return bribePrice(sector) * PATROL.BRIBE_BIG.mult; }
  /** Offer the money: taken (paid, she will let go) or refused (she boards). `big`: the bigger envelope (update366). */
  function _bribe(big = false) {
    S.bribeTried = true;
    const run = typeof Save !== 'undefined' ? Save.getRun() : null;
    const price = big ? bigBribePrice(run?.sector) : bribePrice(run?.sector);
    if ((big ? S.takesBig : S.takesBribes) && run && run.scrap >= price) {
      Save.updateRun({ scrap: run.scrap - price });
      S.bribed = true; S.paid = price;
      S.hail = 'bribeTaken';
    } else {
      S.hail = 'bribeRefused';
    }
  }
  function end() {
    if (S?.combat?.playerShip) S.combat.playerShip.inspectors = null;
    S = null;
  }
  function active() { return !!S; }
  function state() { return S; }
  function phase() { return S?.phase ?? null; }
  /** Is she still talking (not a fight, not over)? */
  function talking() { return !!S && !['hostile', 'released'].includes(S.phase); }

  /** What she asks for, met right now? */
  function complies(ship) {
    if (!ship) return false;
    const sum = t => (ship.systems ?? []).filter(s => s.type === t).reduce((a, s) => a + (s.power ?? 0), 0);
    return sum('shields') <= 0 && sum('engines') <= 1;
  }
  function checks(ship) {
    const sum = t => (ship?.systems ?? []).filter(s => s.type === t).reduce((a, s) => a + (s.power ?? 0), 0);
    return { shields: sum('shields'), engines: sum('engines') };
  }

  /** Do what she asked: every shield bay off, the drive down to one unit. */
  function powerDown(ship) {
    if (!ship) return;
    ship.systems.forEach((s, i) => {
      if (s.type === 'shields' && s.power > 0) ship.setPowerAt(i, 0);
    });
    let left = 1;
    ship.systems.forEach((s, i) => {
      if (s.type !== 'engines') return;
      const want = Math.min(left, s.power);
      if (s.power !== want) ship.setPowerAt(i, want);
      left -= want;
    });
  }

  function hostile(why) {
    if (!S || S.phase === 'hostile' || S.phase === 'released') return;
    S.phase = 'hostile'; S.hail = null; S.why = why;
    if (S.combat) S.combat.customsProvoked = true;
    if (S.combat?.playerShip) S.combat.playerShip.inspectors = null;      // the team runs home
    const msg = why === 'refused' ? '⚠ You refused the patrol. Their guns come up — break their TRACTOR, outrun it, or beat them.'
              : why === 'resisted' ? '⚠ You resisted the boarding. The patrol opens fire!'
              : why === 'defied' ? '⚠ You powered back up — the patrol opens fire!'
              : null;
    if (msg && typeof UI !== 'undefined') UI.notify(msg, 'alert');
  }

  function release() {
    if (!S) return;
    S.phase = 'released'; S.hail = null;
    if (S.combat) { S.combat.patrolRelease = true; S.combat.state = COMBAT_STATE.ENEMY_FLED; }
    if (S.combat?.playerShip) S.combat.playerShip.inspectors = null;
  }

  /** The game asks for her next call; it is handed over once. */
  function takeHail() {
    if (!S || !S.hail) return null;
    const h = S.hail; S.hail = null; S.waiting = h;
    return h;
  }

  /** The answer to her call. */
  function choose(what) {
    if (!S) return;
    S.waiting = null;
    const P = S.combat?.playerShip;
    switch (what) {
      case 'comply':  powerDown(P); S.phase = 'powered'; S.t = PATROL.COMPLY_DELAY; S.graceT = null; break;
      case 'refuse':  hostile('refused'); break;
      case 'scan':    S.phase = 'scan'; S.scan = 0; break;
      case 'clean':   release(); break;
      case 'bribe':   _bribe(); break;
      case 'bribeBig': _bribe(true); break;              // update366
      case 'board':   powerDown(P); S.phase = 'search'; _board(P); break;   // (after a refused bribe the power is still up)
      case 'resist':  hostile('resisted'); break;
      case 'verdict': release(); break;
    }
  }

  /** Watch the power while she is talking: one warning, then GRACE seconds. */
  function _watch(dt, P) {
    if (complies(P)) {
      if (S.graceT != null && typeof UI !== 'undefined') UI.notify('Patrol: „Thank you, captain. Stay as you are."', 'info');
      S.graceT = null;
      return true;
    }
    if (S.graceT == null) {
      S.graceT = PATROL.GRACE;
      if (typeof UI !== 'undefined') UI.notify(`⚠ Patrol: „Shields OFF and drive at ONE — or we open fire. ${PATROL.GRACE} seconds."`, 'alert');
    }
    S.graceT -= dt;
    if (S.graceT <= 0) hostile('defied');
    return false;
  }

  /** One frame (CombatManager, while the fight is on). */
  function update(dt, combat) {
    if (!S) return;
    S.combat = combat;
    if (combat.customsProvoked && S.phase !== 'hostile' && S.phase !== 'released') { hostile('hurt'); return; }
    if (S.waiting || S.hail) return;                    // a call on the screen: nothing moves
    const P = combat.playerShip;
    switch (S.phase) {
      case 'approach':
        S.t -= dt;
        if (S.t <= 0) S.hail = 'call';
        break;
      case 'powered':
        if (!_watch(dt, P)) break;
        S.t -= dt;
        if (S.t <= 0) S.hail = 'scanCall';
        break;
      case 'scan':
        if (!_watch(dt, P)) break;
        S.scan += dt;
        if (S.scan >= PATROL.SCAN_TIME) {
          S.found = !!P?.cargo?.items?.some(it => it.def?.contraband);
          S.hail = S.found ? 'found' : 'clean';
        }
        break;
      case 'search':
        if (!_watch(dt, P)) break;
        _search(dt, P);
        break;
    }
  }

  /* ── THE INSPECTORS ──────────────────────────────────────── */

  /** Our airlock nearest to her: where the team comes in. */
  function entryOf(P, E) {
    const locks = (P?.doors ?? []).filter(d => d.isAirlock);
    const ex = E?.rooms?.length ? E.rooms.reduce((a, r) => a + r.cx, 0) / E.rooms.length : (P?.worldX ?? 0) + 2000;
    let best = null, bd = Infinity;
    locks.forEach(d => { const dd = Math.abs(d.x - ex) + Math.abs(d.y - (P.rooms[0]?.cy ?? 0)) * 0.2; if (dd < bd) { bd = dd; best = d; } });
    const room = best ? (P.getRoomById(best.roomA) ?? P.getRoomById(best.roomB)) : null;
    if (best && room) return { x: best.x + (best.x > room.cx ? -14 : 14), room };
    const r0 = P?.rooms?.[0];
    return r0 ? { x: r0.cx, room: r0 } : null;
  }

  function _board(P) {
    if (!P) return;
    const E = S.combat?.enemyShip;
    const entry = entryOf(P, E);
    if (!entry) { S.hail = 'verdict'; return; }
    /* the rooms of that deck, nearest first — the cabins they search */
    const deck = P.rooms.filter(r => r.floor === entry.room.floor && r.w > 0)
      .sort((a, b) => Math.abs(a.cx - entry.x) - Math.abs(b.cx - entry.x))
      .slice(0, PATROL.SEARCH_ROOMS);
    const y = P.floorWalkY(entry.room.floor, entry.room.cy);
    const crewOf = E?.crew?.filter(c => c && c.alive && !c.isPrisoner) ?? [];
    S.inspectors = [];
    for (let i = 0; i < PATROL.INSPECTORS; i++) {
      const c = (typeof CrewMember !== 'undefined')
        ? new CrewMember({ isPlayer: false, race: crewOf[i]?.race ?? 'terra', name: `Inspector ${['Brask', 'Ross', 'Keel'][i] ?? i + 1}` })
        : { isPlayer: false };
      c.x = entry.x + (i ? (entry.x > entry.room.cx ? -10 : 10) : 0); c.y = y;
      c.roomId = entry.room.id; c._waypoints = [];
      c.isInspector = true;
      S.inspectors.push({ c, rooms: deck.filter((r, k) => k % PATROL.INSPECTORS === i), at: null, t: 0, phase: 'walk', home: { x: entry.x, y } });
    }
    S.inspectors.forEach(m => { if (!m.rooms.length && deck.length) m.rooms = [deck[0]]; });
    P.inspectors = S.inspectors.map(m => m.c);
    if (typeof UI !== 'undefined') UI.notify('Patrol inspectors are aboard — they search your decks.', 'warn');
  }

  function _walk(c, P, tx, dt) {
    /* the doors open for them as for our own: they were invited */
    const keep = c.isPlayer; c.isPlayer = P.isPlayer;
    if (!c._waypoints?.length || Math.abs(c._waypoints[c._waypoints.length - 1].x - tx) > 1) c.moveToOnShip?.(P, tx, c.y);
    c._updateMovement?.(dt, P);
    c.isPlayer = keep;
    return Math.abs(c.x - tx) < 2;
  }

  function _search(dt, P) {
    let done = 0;
    S.inspectors.forEach(m => {
      const c = m.c;
      c.anim?.update?.(dt);
      if (m.phase === 'done') { done++; return; }
      if (m.phase === 'walk') {
        const room = m.rooms[0];
        if (!room) { m.phase = 'home'; return; }
        if (_walk(c, P, room.cx + Utils.randFloat(-0.01, 0.01), dt)) {
          m.phase = 'search'; m.t = PATROL.SEARCH_TIME; m.at = room; c.roomId = room.id;
          c._setAnim?.('repair');
        }
        return;
      }
      if (m.phase === 'search') {
        m.t -= dt;
        if (m.t <= 0) {
          S.searched++; m.rooms.shift(); m.at = null;
          c._setAnim?.('walk');
          m.phase = m.rooms.length ? 'walk' : 'home';
        }
        return;
      }
      if (m.phase === 'home' && _walk(c, P, m.home.x, dt)) { m.phase = 'done'; c._setAnim?.('idle'); }
    });
    if (done === S.inspectors.length) {
      P.inspectors = null;
      S.hail = 'verdict';
    }
  }

  /* ── WHAT IS DRAWN ───────────────────────────────────────── */

  /* ══ THE SCAN AS IT LOOKS NOW (update395, jj 27.12: „a lunar scan jeszcze zrobić ładniej, jest stare”) ══ It was a flat
     cyan box with two lines of text, a flat cone and one bright line in a rectangle. Now:
       · her two beacons blink on her roof and her sign is on her side — a police ship, not one more Terra hull;
       · her beam is light, brightest at the dish, thin at our hull, with rings running back to her;
       · the scan is a sheet of light from the dish to a bright line that walks across us — first the cabins, one by one, each
         with its mark, then back over the hold — leaving a fine net of light behind it;
       · the plate over it is a window like the others: her sign, what she is doing, SHIELDS and DRIVE as she sees them, the
         scan in segments — red, with the seconds, when the power is up again. */
  const LOOK = { on: true, col: '#5fe8ff', w: 560 };
  const _tau = Math.PI * 2, _c01 = (v) => Math.max(0, Math.min(1, v));

  /** The Lunar Patrol's sign: a shield, the crescent, one star, two bars of rank. */
  function badge(ctx, cx, cy, s, a = 1) {
    const paint = (g, w) => {
      const k = w / 48;
      const shape = (d) => { g.beginPath(); g.moveTo(24 * k, (2 + d) * k); g.lineTo((44 - d) * k, (8 + d * 0.6) * k); g.lineTo((43 - d) * k, 26 * k); g.quadraticCurveTo((39 - d) * k, 38 * k, 24 * k, (47 - d) * k); g.quadraticCurveTo((9 + d) * k, 38 * k, (5 + d) * k, 26 * k); g.lineTo((4 + d) * k, (8 + d * 0.6) * k); g.closePath(); };
      const rim = g.createLinearGradient(0, 0, 0, w); rim.addColorStop(0, '#e9fdff'); rim.addColorStop(0.45, '#5fc8e6'); rim.addColorStop(1, '#1c6f8c');
      g.fillStyle = rim; shape(0); g.fill();
      const bg = g.createLinearGradient(0, 0, 0, w); bg.addColorStop(0, '#17405a'); bg.addColorStop(1, '#061420');
      g.fillStyle = bg; shape(2.6); g.fill();
      g.save(); shape(2.6); g.clip();
      g.fillStyle = '#eef8ff'; g.beginPath(); g.arc(22 * k, 20 * k, 11 * k, 0, _tau); g.fill();
      g.fillStyle = '#123448'; g.beginPath(); g.arc(27 * k, 17.5 * k, 9.4 * k, 0, _tau); g.fill();
      g.fillStyle = '#ffd36b'; g.beginPath(); for (let i = 0; i < 10; i++) { const r = (i % 2 ? 1.9 : 4.6) * k, q = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(30 * k + Math.cos(q) * r, 17 * k + Math.sin(q) * r); } g.closePath(); g.fill();
      g.strokeStyle = '#5fe8ff'; g.lineWidth = 2.2 * k; g.lineCap = 'round';
      [35, 40].forEach((y, i) => { const h = 9 - i * 3; g.beginPath(); g.moveTo((24 - h) * k, (y - 3) * k); g.lineTo(24 * k, y * k); g.lineTo((24 + h) * k, (y - 3) * k); g.stroke(); });
      g.restore();
    };
    ctx.save(); ctx.globalAlpha *= a;
    if (typeof UITrim !== 'undefined' && UITrim.sprite) UITrim.sprite(ctx, 'lunarpatrol', cx - s / 2, cy - s / 2, s, s, 2, (g, w) => paint(g, w));
    else { ctx.translate(cx - s / 2, cy - s / 2); paint(ctx, s); }
    ctx.restore();
  }

  /** Her beacons and her sign, over her hull. */
  function drawMarks(ctx, E, t) {
    const b = E?.roomBounds?.(); if (!b || E.destroyed) return;
    ctx.save();
    [[0.16, 0], [0.60, 0.5]].forEach(([f, ph], i) => {
      const x = b.x + b.w * f, y = b.y - 27, on = ((t * 1.3 + ph) % 1) < 0.34, hot = on ? 1 - ((t * 1.3 + ph) % 1) / 0.34 * 0.5 : 0;
      ctx.fillStyle = '#1a222c'; ctx.fillRect(x - 5, y + 2, 10, 4);
      ctx.fillStyle = on ? (i ? '#ffffff' : '#7fd8ff') : '#23506a'; ctx.beginPath(); ctx.arc(x, y + 2, 4, Math.PI, _tau); ctx.fill();
      if (hot) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createRadialGradient(x, y, 0, x, y, 46), c = i ? '210,235,255' : '60,170,255';
        g.addColorStop(0, `rgba(${c},${0.85 * hot})`); g.addColorStop(0.25, `rgba(${c},${0.28 * hot})`); g.addColorStop(1, `rgba(${c},0)`);
        ctx.fillStyle = g; ctx.fillRect(x - 46, y - 46, 92, 92); ctx.restore();
      }
    });
    badge(ctx, b.x + b.w * 0.38, b.y - 24, 26);
    ctx.restore();
  }

  /** Where her dish is: on the side of her that faces us, at the height of the module that holds us. */
  function dish(P, E) {
    const eb = E.roomBounds(), pb = P.roomBounds(), room = E.rooms.find(r => r.system?.type === 'tractor'), right = eb.x > pb.x;
    return { x: right ? eb.x - 8 : eb.x + eb.w + 8, y: room ? room.y + room.h / 2 : eb.y + eb.h / 2, room, dir: right ? 1 : -1 };
  }

  /** The beam that holds us: light, not a flat cone. `held` false: only the dish stays lit (while she scans a free ship). */
  function drawBeam(ctx, P, E, t, held = true) {
    const pb = P.roomBounds(), N = dish(P, E), d = N.dir;
    const near = d > 0 ? pb.x + pb.w + 22 : pb.x - 22, far = d > 0 ? pb.x - 26 : pb.x + pb.w + 26, top = pb.y - 30, bot = pb.y + pb.h + 28;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (held) {
      const breathe = 0.85 + 0.15 * Math.sin(t * 2.3);
      [[1, 0.20], [0.62, 0.16], [0.28, 0.16]].forEach(([k, a]) => {              // three sheets, one inside another: the middle is the brightest
        const my = (top + bot) / 2, h = (bot - top) / 2 * k;
        const g = ctx.createLinearGradient(N.x, 0, far, 0);
        g.addColorStop(0, `rgba(95,232,255,${(a * 1.7 * breathe).toFixed(3)})`); g.addColorStop(0.35, `rgba(95,232,255,${(a * 0.55 * breathe).toFixed(3)})`); g.addColorStop(0.72, `rgba(95,232,255,${(a * 0.30).toFixed(3)})`); g.addColorStop(1, 'rgba(95,232,255,0)');
        ctx.fillStyle = g; ctx.beginPath();
        ctx.moveTo(N.x, N.y - 5 * k); ctx.lineTo(near, my - h); ctx.lineTo(far, my - h); ctx.lineTo(far, my + h); ctx.lineTo(near, my + h); ctx.lineTo(N.x, N.y + 5 * k); ctx.closePath(); ctx.fill();
      });
      ctx.lineCap = 'round';
      for (let k = 0; k < 6; k++) {                                              // rings of pull, back to her
        const f = ((k / 6) + t * 0.32) % 1, x = near + (N.x - near) * f, my = (top + bot) / 2 + (N.y - (top + bot) / 2) * f, h = (bot - top) / 2 * (1 - f) * 0.96 + 5 * f;
        ctx.strokeStyle = `rgba(170,246,255,${(0.10 + 0.42 * f).toFixed(3)})`; ctx.lineWidth = 1 + f;
        ctx.beginPath(); ctx.moveTo(x, my - h); ctx.quadraticCurveTo(x - 16 * d * (1 - f * 0.5), my, x, my + h); ctx.stroke();
      }
    }
    const g = ctx.createRadialGradient(N.x, N.y, 0, N.x, N.y, 34);               // the dish
    g.addColorStop(0, 'rgba(235,254,255,0.95)'); g.addColorStop(0.2, 'rgba(95,232,255,0.55)'); g.addColorStop(1, 'rgba(95,232,255,0)');
    ctx.fillStyle = g; ctx.fillRect(N.x - 34, N.y - 34, 68, 68);
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = '#9fe9f6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(N.x + 5 * d, N.y, 11, d > 0 ? Math.PI * 0.62 : -Math.PI * 0.38, d > 0 ? Math.PI * 1.38 : Math.PI * 0.38); ctx.stroke();
    if (held) {                                                                  // the lock on our hull: four corners, drawn in and out with her breath
      const q = 3 * Math.sin(t * 2.3), L = 24, x0 = pb.x - 18 - q, x1 = pb.x + pb.w + 18 + q, y0 = top + 4 - q, y1 = bot - 4 + q;
      ctx.shadowColor = LOOK.col; ctx.shadowBlur = 7; ctx.strokeStyle = '#a8f3ff'; ctx.lineWidth = 2;
      [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]].forEach(([x, y, sx, sy]) => { ctx.beginPath(); ctx.moveTo(x, y + sy * L); ctx.lineTo(x, y + sy * 5); ctx.lineTo(x + sx * 5, y); ctx.lineTo(x + sx * L, y); ctx.stroke(); });
      ctx.shadowBlur = 0;
      if (N.room) { ctx.strokeStyle = 'rgba(168,243,255,0.8)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(N.room.x - 2, N.room.y - 2, N.room.w + 4, N.room.h + 4, 4); ctx.stroke(); }
    }
    ctx.restore();
  }

  const SEEN = { cabins: 0.5, hold: 0.85 };                    // by this much of the scan the cabins, the hold; what is left is what they found
  /** Where the scan stands: `pass` 0 over the cabins, 1 back over the hold; `k` how far across, `x` the line. */
  function sweep(P, E) {
    const b = P.roomBounds(), f = _c01(S.scan / PATROL.SCAN_TIME), pass = f < SEEN.cabins ? 0 : 1, k = pass ? _c01((f - SEEN.cabins) / (SEEN.hold - SEEN.cabins)) : f / SEEN.cabins, from = (E?.worldX ?? 0) > P.worldX ? 1 : -1;
    const u = (pass ? 1 - k : k), x = from > 0 ? b.x + b.w + 8 - u * (b.w + 16) : b.x - 8 + u * (b.w + 16);
    return { f, pass, k, x, from, b, done: f >= SEEN.hold };
  }
  const MARK_NAME = { piloting: 'COCKPIT', oxygen: 'O₂', autorepair: 'REPAIR', carbonite: 'CARBONITE', cloaking: 'CLOAK' };
  function _drawScan(ctx, P, E) {
    const Q = sweep(P, E), b = Q.b, t = S.scan, N = dish(P, E), top = b.y - 26, bot = b.y + b.h + 24, back = (Q.pass ? 1 : -1) * -Q.from;      // which way the line has come from
    const hot = Q.pass && Q.done && !!P.cargo?.items?.some(it => it.def?.contraband);
    ctx.save();
    /* the net of light it leaves behind */
    ctx.beginPath(); ctx.rect(b.x - 12, top, b.w + 24, bot - top); ctx.clip();
    ctx.globalCompositeOperation = 'lighter';
    if (!Q.done) {
      const W = 170, x0 = Q.x, x1 = Q.x - back * W;
      const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, 'rgba(95,232,255,0.34)'); g.addColorStop(0.25, 'rgba(95,232,255,0.12)'); g.addColorStop(1, 'rgba(95,232,255,0)');
      ctx.fillStyle = g; ctx.fillRect(Math.min(x0, x1), top, W, bot - top);
      ctx.strokeStyle = g; ctx.lineWidth = 1; ctx.beginPath();
      for (let y = top + 6; y < bot; y += 10) { ctx.moveTo(x0, y); ctx.lineTo(x1, y); }
      for (let i = 0; i <= W; i += 10) { const x = Math.round((x0 - back * i) / 10) * 10; ctx.moveTo(x, top); ctx.lineTo(x, bot); }
      ctx.stroke();
    }
    ctx.restore();
    /* the sheet from her dish to the line, and the line */
    if (!Q.done) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(N.x, 0, Q.x, 0); g.addColorStop(0, 'rgba(150,244,255,0.34)'); g.addColorStop(1, 'rgba(95,232,255,0.10)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(N.x, N.y); ctx.lineTo(Q.x, top); ctx.lineTo(Q.x, bot); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(190,250,255,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(N.x, N.y); ctx.lineTo(Q.x, top); ctx.moveTo(N.x, N.y); ctx.lineTo(Q.x, bot); ctx.stroke();
      const L = ctx.createLinearGradient(Q.x - 16, 0, Q.x + 16, 0); L.addColorStop(0, 'rgba(95,232,255,0)'); L.addColorStop(0.5, 'rgba(140,244,255,0.75)'); L.addColorStop(1, 'rgba(95,232,255,0)');
      ctx.fillStyle = L; ctx.fillRect(Q.x - 16, top, 32, bot - top);
      ctx.fillStyle = 'rgba(245,255,255,0.95)'; ctx.fillRect(Q.x - 0.9, top - 4, 1.8, bot - top + 8);
      for (let i = 0; i < 9; i++) { const y = top + ((i * 53.7 + t * (90 + i * 13)) % (bot - top)); ctx.fillStyle = `rgba(235,254,255,${0.5 + 0.5 * Math.sin(t * 19 + i)})`; ctx.fillRect(Q.x - 3 + Math.sin(i * 9 + t * 7) * 5, y, 2, 2); }
      ctx.restore();
    }
    /* what it has seen: a cabin a tick as the line goes by; on the way back, the hold */
    ctx.save(); ctx.textAlign = 'center';
    const tag = (x, y, txt, col, a) => {
      if (a <= 0) return;
      ctx.globalAlpha = a; ctx.font = 'bold 9px Share Tech Mono, monospace'; const w = (ctx.measureText?.(txt)?.width ?? txt.length * 5) + 12;
      ctx.fillStyle = 'rgba(4,14,20,0.86)'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - 9, w, 13, 3); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.stroke(); ctx.fillStyle = col; ctx.fillText(txt, x, y + 1); ctx.globalAlpha = 1;
    };
    if (!Q.pass) P.rooms.filter(r => r.w > 0).forEach(r => {
      const gone = (Q.x - r.cx) * -Q.from;                                          // px since the line crossed its middle
      if (gone < 0) return;
      const a = _c01(gone / 10) * _c01((190 - gone) / 60), q = 5;
      if (a <= 0) return;
      ctx.globalAlpha = a; ctx.strokeStyle = '#8ff3ff'; ctx.lineWidth = 1.5;
      [[r.x + 3, r.y + 3, 1, 1], [r.x + r.w - 3, r.y + 3, -1, 1], [r.x + 3, r.y + r.h - 3, 1, -1], [r.x + r.w - 3, r.y + r.h - 3, -1, -1]].forEach(([x, y, sx, sy]) => { ctx.beginPath(); ctx.moveTo(x, y + sy * q); ctx.lineTo(x, y); ctx.lineTo(x + sx * q, y); ctx.stroke(); });
      ctx.globalAlpha = 1;
      const ty = r.system?.type; tag(r.cx, r.y + r.h / 2 + 4, `✓ ${ty ? MARK_NAME[ty] ?? ty.toUpperCase() : 'CABIN'}`, '#9ff4ff', a);
    });
    else {
      const used = P.cargo?.usedCells?.() ?? 0, all = (P.cargo?.cols ?? 0) * (P.cargo?.rows ?? 0), cx = b.x + b.w / 2, y = b.y + b.h / 2 + 4;
      if (!Q.done) tag(cx, y, `CARGO ${Math.round(used * Q.k)}/${used || all}`, '#9ff4ff', _c01(Q.k * 6));
      else tag(cx, y, hot ? 'UNDECLARED CARGO' : '✓ CARGO CLEAR', hot ? '#ff6a6a' : '#5dffa8', hot ? 0.55 + 0.45 * Math.abs(Math.sin(t * 9)) : 1);
    }
    ctx.restore();
  }

  /** The plate's words and lamps this frame, or null: { state, sub, chips, bar, cells, count, alarm }. */
  function plateOf(P) {
    if (!S || !talking()) return null;
    const ch = checks(P), out = { alarm: S.graceT != null && !complies(P), count: S.graceT != null ? Math.max(0, Math.ceil(S.graceT)) : null,
      chips: [{ icon: 'shields', label: 'SHIELDS', v: ch.shields <= 0 ? 'OFF' : `ON ${ch.shields}`, ok: ch.shields <= 0 }, { icon: 'engines', label: 'DRIVE', v: String(ch.engines), ok: ch.engines <= 1 }] };
    switch (S.phase) {
      case 'approach': return { ...out, state: 'COMING ALONGSIDE', sub: 'They are hailing you…', chips: null };
      case 'powered':  return { ...out, state: 'HOLD POSITION', sub: 'Shields down, drive at one. They call again in a moment.' };
      case 'scan': { const f = _c01(S.scan / PATROL.SCAN_TIME); return { ...out, state: f < SEEN.cabins ? 'SCANNING THE CABINS' : f < SEEN.hold ? 'SCANNING THE HOLD' : 'READING THE SCAN', sub: 'Hold still — keep the power where it is.', bar: f }; }
      case 'search': { const left = S.inspectors.reduce((a, m) => a + m.rooms.length, 0); return { ...out, state: 'INSPECTION ABOARD', sub: 'Their men go through your cabins.', bar: S.searched / Math.max(1, S.searched + left), cells: S.searched + left }; }
    }
    return null;
  }
  const PLATE_H = { bar: 76, plain: 58, top: 12 };
  /** Its height under the top plate, its name's tab counted. */
  const plateH = (P) => { const q = plateOf(P); return !q ? 0 : PLATE_H.top + (q.bar != null || q.alarm ? PLATE_H.bar : PLATE_H.plain); };
  /** Her plate, its top (the tab's) at `y`, in the middle of the screen. */
  function drawPlate(ctx, P, cx, y, t) {
    const q = plateOf(P); if (!q || typeof UITrim === 'undefined') return null;
    const col = q.alarm ? '#ff5566' : LOOK.col, w = LOOK.w, h = plateH(P) - PLATE_H.top, x = Math.round(cx - w / 2), y0 = y + PLATE_H.top;
    const T = (s, X, Y, z, c, al = 'left', b = false, ttl = false) => { ctx.font = `${b ? 'bold ' : ''}${z}px ${ttl ? 'Orbitron' : 'Share Tech Mono'}, monospace`; ctx.textAlign = al; ctx.fillStyle = c; ctx.fillText(s, X, Y); return ctx.measureText?.(s)?.width ?? s.length * z * 0.55; };
    ctx.save();
    if (q.alarm) { ctx.save(); ctx.globalAlpha = 0.25 + 0.25 * Math.sin(t * 9); ctx.shadowColor = '#ff2d44'; ctx.shadowBlur = 26; ctx.fillStyle = '#ff2d44'; ctx.fillRect(x + 6, y0 + 6, w - 12, h - 12); ctx.restore(); }
    UITrim.panel(ctx, x, y0, w, h, { accent: col, house: col, glass: 0.90, tight: true, sun: false });
    ctx.font = 'bold 12px Orbitron, monospace'; const tw = Math.round((ctx.measureText?.('LUNAR PATROL')?.width ?? 96) + 36);
    UITrim.plate(ctx, Math.round(cx - tw / 2), y0 - 11, tw, 22, { accent: col }); T('LUNAR PATROL', cx, y0 + 4, 12, UITrim.ink(col), 'center', false, true);
    badge(ctx, x + 38, y0 + h / 2 + 1, Math.min(46, h - 14));
    const tx = x + 70;
    T(q.alarm ? 'POWER DOWN — THEY WILL OPEN FIRE' : q.state, tx, y0 + 29, 15, q.alarm ? '#ff9aa4' : '#ffffff', 'left', true);
    T(q.alarm ? 'Shields OFF and drive at ONE, now.' : q.sub, tx, y0 + 45, 11, q.alarm ? '#ffc9ce' : '#a9c4d8');
    (q.chips ?? []).forEach((c, i) => {
      const cw = 84, X = x + w - 20 - (2 - i) * (cw + 6) + 6, Y = y0 + 17, k = c.ok ? '#3cf09a' : '#ff5566', blink = !c.ok && Math.sin(t * 9) < -0.2;
      ctx.fillStyle = c.ok ? 'rgba(18,70,48,0.55)' : blink ? 'rgba(60,8,16,0.8)' : 'rgba(120,14,28,0.75)'; ctx.fillRect(X, Y, cw, 30); ctx.strokeStyle = k; ctx.lineWidth = 1; ctx.strokeRect(X + 0.5, Y + 0.5, cw - 1, 29);
      if (typeof Renderer !== 'undefined') Renderer.drawSystemIcon?.(ctx, c.icon, X + 15, Y + 15, 21, k, 1, true);
      T(c.label, X + 29, Y + 12, 8.5, '#b8cbdc'); T(c.v, X + 29, Y + 25, 13, k, 'left', true); T(c.ok ? '✓' : '✗', X + cw - 8, Y + 24, 13, k, 'right', true);
    });
    if (q.alarm || q.bar != null) {                                             // the scan in segments; the seconds left, running out
      const f = q.alarm ? _c01((S.graceT ?? 0) / PATROL.GRACE) : _c01(q.bar), n = q.alarm ? PATROL.GRACE : q.cells ?? 28, X = tx, W = w - 70 - 20 - 44, bw = (W - (n - 1) * 2) / n, Y = y0 + h - 19, lit = f * n;
      for (let i = 0; i < n; i++) {
        const on = _c01(lit - i), bx = X + i * (bw + 2);
        ctx.fillStyle = 'rgba(8,22,32,0.95)'; ctx.fillRect(bx, Y, bw, 9); ctx.strokeStyle = q.alarm ? 'rgba(255,85,102,0.35)' : 'rgba(95,232,255,0.30)'; ctx.lineWidth = 1; ctx.strokeRect(bx + 0.5, Y + 0.5, bw - 1, 8);
        if (on > 0) { ctx.fillStyle = col; ctx.fillRect(bx, Y, bw * on, 9); ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(bx, Y, bw * on, 2); }
      }
      T(q.alarm ? `${q.count} s` : q.cells ? `${S.searched}/${q.cells}` : `${Math.floor(f * 100)}%`, x + w - 20, Y + 9, 13, UITrim.ink(col), 'right', true);
    }
    ctx.restore();
    return { x, y: y0 - 11, w, h: h + 11 };
  }

  /** The sweep over our hull while she scans, and the inspectors' torches. */
  function drawWorld(ctx, P, E) {
    if (!S || !P) return;
    const b = P.roomBounds?.();
    if (S.phase === 'scan' && b && LOOK.on && E?.roomBounds) _drawScan(ctx, P, E);
    else if (S.phase === 'scan' && b) {
      const f = Math.min(1, S.scan / PATROL.SCAN_TIME);
      const fromRight = (E?.worldX ?? 0) > P.worldX;
      const k = (S.scan * 0.9) % 1;                        // the line sweeps over and over
      const x = fromRight ? b.x + b.w - k * b.w : b.x + k * b.w;
      ctx.save();
      const g = ctx.createLinearGradient(x - 26, 0, x + 26, 0);
      g.addColorStop(0, 'rgba(95,232,255,0)'); g.addColorStop(0.5, 'rgba(95,232,255,0.28)'); g.addColorStop(1, 'rgba(95,232,255,0)');
      ctx.fillStyle = g; ctx.fillRect(x - 26, b.y - 10, 52, b.h + 20);
      ctx.strokeStyle = 'rgba(180,250,255,0.9)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x, b.y - 12); ctx.lineTo(x, b.y + b.h + 12); ctx.stroke();
      ctx.strokeStyle = 'rgba(95,232,255,0.35)'; ctx.lineWidth = 1;
      ctx.strokeRect(b.x - 6, b.y - 6, b.w + 12, b.h + 12);
      void f;
      ctx.restore();
    }
    if (S.phase === 'search') {
      S.inspectors.forEach(m => {
        if (m.phase !== 'search' || !m.at) return;
        const c = m.c, room = m.at;
        const now = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
        const sw = Math.sin(now * 2.2 + c.x) * room.w * 0.35;
        /* in 3D (update407) he stands on the deck's own squares: his torch is in his hand there, and its light on the floor before him */
        const at = typeof Iso !== 'undefined' && Iso.on?.() && c._isoAt ? Iso.toW(c._isoAt.x, c._isoAt.y) : null;
        if (at) { const g = ctx.createRadialGradient(at.x + sw * 0.7, at.y + 6, 1, at.x + sw * 0.7, at.y + 6, 26); g.addColorStop(0, 'rgba(255,240,170,0.42)'); g.addColorStop(1, 'rgba(255,240,170,0)'); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,240,170,0.13)'; ctx.beginPath(); ctx.moveTo(at.x + 3, at.y - 14); ctx.lineTo(at.x + sw * 0.7 - 13, at.y + 7); ctx.lineTo(at.x + sw * 0.7 + 13, at.y + 7); ctx.closePath(); ctx.fill(); ctx.fillStyle = g; ctx.fillRect(at.x + sw * 0.7 - 26, at.y - 4, 52, 18); ctx.restore(); return; }
        ctx.save();
        ctx.fillStyle = 'rgba(255,240,170,0.18)';
        ctx.beginPath(); ctx.moveTo(c.x + 4, c.y - 14); ctx.lineTo(room.cx + sw - 10, room.floorTop + room.floorH - 2);
        ctx.lineTo(room.cx + sw + 10, room.floorTop + room.floorH - 2); ctx.closePath(); ctx.fill();
        ctx.restore();
      });
    }
  }

  /** The banner's two lines while she talks (game.js draws the box). */
  function bannerLines(P) {
    if (!S || !talking()) return null;
    const ch = checks(P);
    const ok = (b) => b ? '✓' : '✗';
    const powerLine = `shields ${ch.shields} ${ok(ch.shields <= 0)}   ·   engines ${ch.engines} ${ok(ch.engines <= 1)}`
                    + (S.graceT != null ? `   ·   POWER DOWN: ${Math.ceil(S.graceT)} s` : '');
    switch (S.phase) {
      case 'approach': return { title: 'LUNAR PATROL — COMING ALONGSIDE', sub: 'they are hailing you…' };
      case 'powered':  return { title: 'LUNAR PATROL — HOLD POSITION', sub: powerLine };
      case 'scan':     return { title: `LUNAR PATROL — SCANNING ${Math.floor(Math.min(1, S.scan / PATROL.SCAN_TIME) * 100)}%`, sub: powerLine, bar: Math.min(1, S.scan / PATROL.SCAN_TIME) };
      case 'search':   return { title: `LUNAR PATROL — INSPECTION (${S.searched}/${S.inspectors.reduce((a, m) => a + m.rooms.length, 0) + S.searched} rooms)`, sub: powerLine };
    }
    return null;
  }

  return { rollAt, begin, end, bribePrice, bigBribePrice, active, state, phase, talking, complies, checks, powerDown, hostile, release,
           takeHail, choose, update, entryOf, drawWorld, bannerLines, LOOK, badge, drawMarks, drawBeam, dish, sweep, plateOf, plateH, drawPlate };
})();

if (typeof window !== 'undefined') { window.Patrol = Patrol; window.PATROL = PATROL; }
