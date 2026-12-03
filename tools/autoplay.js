#!/usr/bin/env node
/* ============================================================
   MOON WARS — tools/autoplay.js  (update259)
   A bot that plays whole contracts through the REAL game in node (tests/harness.js): the base, the launch, the
   sector map, events, fights, loot, ports, the boss, the outcome — every frame stepped, every few frames drawn.
   It is not a good player; it is a stubborn one. What it is for is what a person would only find by playing for a
   day: a throw, a frame that draws NaN, a screen nobody can leave, a man walking on the spot, a fight no one wins.

     node tools/autoplay.js [contracts=12] [seed=1] [--mission=patrol] [--verbose]
       --mixed / --strong      a bought hull, better guns, a robot (every other contract / all)
       --wrecks [--brood=1]    dock with hulks and walk them room by room (update289)
       --board [--trace-board] send a party across in a fight, FINISH the beaten (update289)
       --one-engine            every contract in one engine, the heap weighed after each (node --expose-gc …)

   Every contract is played in a fresh engine with Math.random seeded (seed + contract number), so a finding can be
   replayed alone: node tools/autoplay.js 1 <seed of that contract> --mission=<its mission>.
   Writes tools/autoplay-report.json and prints a summary.
   ============================================================ */
'use strict';
const path = require('path');
const fs = require('fs');
const vm = require('vm');
const { loadEngine } = require('../tests/harness.js');

const args = process.argv.slice(2);
const N = parseInt(args.find(a => /^\d+$/.test(a)) ?? '12', 10);
const SEED0 = parseInt(args.filter(a => /^\d+$/.test(a))[1] ?? '1', 10);
const ONLY = (args.find(a => a.startsWith('--mission=')) ?? '').split('=')[1] || null;
const VERBOSE = args.includes('--verbose');
/* --strong: a bought hull, better guns and a robot aboard — to reach the later sectors, the bosses, the fighters */
const STRONG = args.includes('--strong') ? 'all' : args.includes('--mixed') ? 'mixed' : null;
/* --wrecks (update289): the bot docks with hulks and walks them — a wreck at one node in two, a party of three
   across, room by room until every compartment is searched (the real clock, update287), the spiders and the brood
   mother as the game has them (--brood=1 puts her on every hulk). The fights are the same as without it. */
const WRECKS = args.includes('--wrecks');
/* --board (update289): in a fight the bot also sends a party across — two or three men, once her shields are down or
   after a while — and walks them from room to room of hers to where her people are. */
const BOARD = args.includes('--board');
const BROOD_P = parseFloat((args.find(a => a.startsWith('--brood=')) ?? '').split('=')[1] || '0.35');
const STRONG_HULLS = ['enemy_geb', 'frigate', 'isis', 'osiris'];
const DT = 1 / 30;
const MAX_SIM = parseFloat((args.find(a => a.startsWith('--max=')) ?? '').split('=')[1] || '5400');   // sim seconds a contract
const MISSIONS_CYCLE = ['courier', 'patrol', 'mothership'];   // relief/runners are karma-gated for a new commander

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/** One contract, start to outcome. Returns its record. */
/* --one-engine (update289): every contract in the SAME engine, one after another — a page left open all evening.
   The heap is weighed after each one (run node with --expose-gc for a clean number). */
const ONE_ENGINE = args.includes('--one-engine');
let _sharedSb = null;
function playContract(mission, seed, strong = false) {
  const sb = ONE_ENGINE ? (_sharedSb ??= loadEngine()) : loadEngine();
  /* one clock for everything, so a seed plays the same game twice */
  let simMs = 1.7e12;
  vm.runInContext('Math.random = __rnd; Date.now = () => __clock(); if (typeof performance !== "undefined") performance.now = () => __clock() - 1.7e12;',
                  Object.assign(sb, { __rnd: mulberry32(seed), __clock: () => simMs }));
  const rnd = mulberry32(seed ^ 0x9e3779b9);
  /* the real game, as near as a harness lets it be */
  if (sb.PATROL) sb.PATROL.on = true;
  if (sb.Ship?.FOE_AWAY) sb.Ship.FOE_AWAY.on = true;
  if (WRECKS) { if (sb.Ship?.WRECK_SEARCH) sb.Ship.WRECK_SEARCH.on = true; if (sb.BROOD) sb.BROOD.CHANCE = BROOD_P; }
  const wreckAt = new Set();     // the nodes a hulk was offered at (--wrecks)
  const { Save, Base, BaseScreen, Game, Input, CombatManager, Fighters, Renderer } = sb;
  const T = Game.__test;
  const rec = { mission, seed, result: 'unfinished', sim: 0, sectors: 0, fights: 0, events: 0, ports: 0, jumps: 0,
                errors: [], stalls: [], nans: [], stuck: [], notes: [], states: {}, end: null, fightLog: [], wrecks: [] };
  const err = (where, e) => {
    const key = `${where}: ${e?.message ?? e}`;
    const have = rec.errors.find(x => x.key === key);
    if (have) { have.n++; return; }
    rec.errors.push({ key, n: 1, state: T.STATE, t: +rec.sim.toFixed(1), stack: String(e?.stack ?? '').split('\n').slice(0, 6).join('\n') });
  };
  const log = [];
  const notify = sb.UI.notify;
  const unwrap = [() => { sb.UI.notify = notify; }];          // what the bot put round the game, taken off at the end (--one-engine)
  sb.UI.notify = function (m, t) { log.push(`[${rec.sim.toFixed(0)}s ${T.STATE}] ${m}`); if (log.length > 400) log.shift(); return notify.apply(sb.UI, arguments); };
  const quiet = (fn) => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return fn(); } finally { console.log = l; console.warn = w; } };

  /* ── the base: a fresh game, a little money, the contract ── */
  try {
    if (sb.Base?.TANK_GATE) sb.Base.TANK_GATE.on = true;                    // the real gate: no dry launch
    quiet(() => { Save.load(); T._newGame?.(); Base.earn(2500); });
    /* a crew from the barracks and a commander from the mess, as a player has by his second contract */
    quiet(() => { for (let i = 0; i < 4; i++) Base.hireRecruit?.(); });
    const capRes = quiet(() => { const c = Base.crew()[0]; return c ? Base.promote(c.id) : null; });
    if (!capRes?.ok) rec.notes.push(`no commander: ${capRes?.message ?? 'nobody'}`);
    /* her tanks, as a player fills them: the pump for CC */
    quiet(() => { Base.fillShipTanks?.(0, 'he2'); Base.fillShipTanks?.(0, 'air'); });
    quiet(() => BaseScreen.open());
    let shipIdx = 0;
    if (strong) {
      const key = STRONG_HULLS[seed % STRONG_HULLS.length];
      quiet(() => { Base.earn(4000); Base.buyShipSlot?.(); });
      const b = quiet(() => Base.buyShip(key));
      if (b?.ok) { shipIdx = Base.ships().length - 1; quiet(() => { Base.fillShipTanks?.(shipIdx, 'he2'); Base.fillShipTanks?.(shipIdx, 'air'); }); }
      else rec.notes.push(`strong: could not buy ${key}: ${b?.message}`);
      rec.hull = key;
    }
    BaseScreen._set({ mission, shipIdx });
    if (capRes?.ok) BaseScreen._set({ commanderId: capRes.commander.id });
    let r = quiet(() => BaseScreen._act('launch'));
    if (BaseScreen._state().confirm) r = quiet(() => BaseScreen._act('confirmYes'));
    const lo = quiet(() => BaseScreen.consumeLaunch());
    if (!lo || !lo.ok) { rec.result = 'no-launch'; rec.notes.push(`launch refused: ${JSON.stringify(r)} ${lo?.message ?? ''}`); unwrap.forEach(f => f()); return rec; }
    quiet(() => T._startContract(lo));
  } catch (e) { err('launch', e); rec.result = 'crash-at-launch'; unwrap.forEach(f => f()); return rec; }
  if (strong && T.playerShip) {
    const P = T.playerShip;
    const guns = ['laser_burst', 'missile_basic', 'laser_heavy'];
    for (let i = 0; i < (P.weaponSlots ?? P.weapons.length ?? 1); i++) { try { quiet(() => P.installWeapon(guns[i % guns.length], i)); } catch (e) { err('strong: install', e); } }
    try { P.weapons.forEach((w, i) => { const sys = w && P.weaponSystemFor?.(i); if (sys) { sys.level = Math.max(sys.level, w.powerCost); } }); P.reactor.level = Math.min(P.reactor.maxLevel, P.reactor.level + 4); quiet(() => P._allocateDefaultPower()); } catch (e) { err('strong: power', e); }
    if (sb.Robots) { const kinds = ['repair', 'operator', 'combat'], races = ['aquarius', 'phoenix', 'terra', 'pegasus']; const bot = sb.Robots.make(races[seed % 4], kinds[seed % 3]); P.addCrew(bot); const room = P.rooms.find(r => r.type === 'engines') ?? P.rooms[0]; bot.roomId = room.id; bot.homeRoomId = room.id; [bot.x, bot.y] = P.stationSlot(room, 1); }
  }
  const crew0 = T.playerShip?.crew?.length ?? 0;
  rec.commander = !!T.commander;
  /* which screen opened the loot window, for a stall report */
  let lastLoot = null;
  for (const k of ['openLoot', 'openHold']) {
    const real = sb.LootScreen[k];
    unwrap.push(() => { sb.LootScreen[k] = real; });
    sb.LootScreen[k] = function (...a) {
      const o = a.find(x => x && typeof x === 'object' && !x.items && ('onClose' in x || 'doneLabel' in x || 'title' in x)) ?? {};
      lastLoot = { k, state: T.STATE, title: o.title ?? null, done: o.doneLabel ?? null, timed: o.seconds ?? o.timer ?? null, from: String(new Error().stack).split('\n')[2]?.trim() };
      return real.apply(this, a);
    };
  }
  const shipsBefore = Base.ships?.().length ?? 0;      // the launched hull is checked out of the hangar

  /* ── input, per frame ── */
  let keys = new Set();
  const realPressed = Input.isPressed;
  Input.isPressed = (code) => keys.has(code);
  const press = (...k) => k.forEach(x => keys.add(x));
  const click = (x, y) => { Input.mouse.x = x; Input.mouse.y = y; Input.mouse.leftPressed = true; };

  let stateT = 0, lastState = null, mapWait = 0, refusals = 0, lastHull = null, sameEvent = 0, lastEvent = null;
  let fightT = 0, ctx = null;
  try { Renderer.init(sb.document.createElement('canvas')); ctx = Renderer.getCtx(); } catch (e) { ctx = null; err('renderer init', e); }
  const watchPos = new Map();     // crew id → { x, y, t }

  /* ── WHAT A PLAYER DOES ABOUT A REFUSED JUMP (update289: shared by the map and a hulk) ── */
  function remedy(last) {
    const P = T.playerShip;
    const sendTo = (type) => {
      const room = P?.rooms.find(r => r.type === type);
      const there = P?.crew.some(c => c.alive && c.roomId === room?.id && !c.isPet);
      const hand = P?.crew.find(c => c.alive && !c.isPet && !c.isPassenger && !c.isPrisoner && c.roomId !== room?.id);
      if (room && hand && !there) { hand.homeRoomId = room.id; hand.moveToOnShip(P, ...P.stationSlot(room, 0)); rec.notes.push(`bot: sent ${hand.name} to the ${type}`); }
    };
    const power = (type) => { const sys = P?.getSystem?.(type); if (sys && P.setPower) { P.setPower(type, sys.level); rec.notes.push(`bot: power to ${type}`); } };
    if (/helm|cockpit/i.test(last)) { if (/power/i.test(last)) power('piloting'); else sendTo('piloting'); }
    if (/engine/i.test(last)) { if (/power/i.test(last)) power('engines'); else sendTo('engines'); }
  }

  /* ── THE BOARDING BOT (--board, update289) ── */
  let bb = null;
  function boardBot(P, E, f) {
    const { UI } = sb;
    if (!bb || bb.ship !== E) { bb = { ship: E, t0: rec.sim, sent: false }; rec.boardings = rec.boardings ?? []; }
    const theirs = E.crew.filter(c => !c.isPlayer && c.alive && !c.down);
    const ours = E.crew.filter(c => c.isPlayer && !c.dead && !c.dying);
    if (!bb.sent && !T.boardingParty && theirs.length && (f % 30) === 0 &&
        (rec.sim - bb.t0 > 25 || (E.shieldBars ?? 1) === 0)) {
      const hands = P.crew.filter(c => c.alive && c.isPlayer && !c.isPet && !c.isPassenger && !c.isPrisoner && !c.frozen && !c.down &&
                                      !c.isRobot && c.hp > c.maxHp * 0.6 && P.getRoomById(c.roomId)?.type !== 'piloting')
                          .sort((a, b) => b.hp - a.hp).slice(0, 2 + (rnd() < 0.5 ? 1 : 0));
      if (hands.length >= 2) {
        UI.selectCrewGroup(hands);
        quiet(() => T._launchBoarders());
        if (T.boardingParty) { bb.sent = true; bb.rec = { t: +rec.sim.toFixed(1), n: hands.length, foe: E.layoutKey, theirs: theirs.length }; rec.boardings.push(bb.rec); }
      }
    }
    /* one of hers down in a room with one of ours: FINISH him, as a player would (update289) — or his mates stand him up */
    if (ours.length && (f % 30) === 5) E.crew.filter(c => !c.isPlayer && c.down && !c.dead && !c.dying && !c.isPrisoner && !c._survivor).forEach(b => {
      if (!ours.some(o => o.alive && o.roomId === b.roomId)) return;
      const r = quiet(() => T._finishDowned(b));
      if (r?.ok && bb.rec) bb.rec.finished = (bb.rec.finished ?? 0) + 1;
    });
    /* aboard: idle men go to the nearest room with one of hers standing in it */
    if (ours.length && theirs.length && (f % 45) === 20) {
      ours.forEach(c => {
        if (c.down || (c._waypoints?.length ?? 0) > 0) return;
        if (theirs.some(e => e.roomId === c.roomId)) return;                     // already at it
        const rooms = [...new Set(theirs.map(e => e.roomId))].map(id => E.getRoomById(id)).filter(Boolean);
        if (!rooms.length) return;
        const r = rooms.reduce((a, b) => Math.hypot(b.cx - c.x, b.cy - c.y) < Math.hypot(a.cx - c.x, a.cy - c.y) ? b : a);
        const spots = [0.5, 0.3, 0.7, 0.15, 0.85].map(k => [r.x + r.w * k, r.cy]);
        const [mx, my] = spots.find(([x, y]) => !T._crewUnderCursor(x, y)) ?? spots[0];
        UI.selectCrew(c);
        quiet(() => T._crewClickResolve(mx, my, false));
      });
      UI.deselectCrew?.();
    }
    if (bb.rec) { bb.rec.ours = ours.length; bb.rec.theirsLeft = theirs.length; bb.rec.secs = +(rec.sim - bb.rec.t).toFixed(1); }
    if (args.includes('--trace-board') && bb.rec && (f % 60) === 0 && (ours.length || T.boardingParty)) {
      const d = (c) => `${c.name}:${Math.round(c.hp)}${c.down ? 'D' : ''} ${c._animState ?? ''} ${c.task ?? ''} r=${c.roomId} wp${c._waypoints?.length ?? 0}${c._hacking ? ' HACK' : ''}${c.combatTarget || c._meleeTarget ? ' T' : ''} air${Math.round(c.air ?? -1)}`;
      (bb.rec.trace ??= []).push(`${rec.sim.toFixed(0)}s party=${!!T.boardingParty} OURS ${ours.map(d).join(' | ')} || THEIRS ${E.crew.filter(c => !c.isPlayer && !c.dead).map(d).join(' | ')}`);
    }
  }

  /* ── THE WRECK BOT (--wrecks, update289): three across, then room by room, as a player clicks it ── */
  let wb = null;
  function wreckBot(P, E, f) {
    const { UI } = sb;
    if (!wb || wb.ship !== E) {
      wb = { ship: E, t0: rec.sim, launches: 0, rec: { t: +rec.sim.toFixed(1), rooms: E.rooms.length, brood: !!(E.pests ?? []).some(p => p.big),
             spiders: (E.pests ?? []).length, result: null, secs: null, lost: 0, launches: 0, orders: 0 } };
      rec.wrecks.push(wb.rec);
    }
    const st = wb.rec;
    const aboard = E.crew.filter(c => c.isPlayer && !c.dead && !c.dying && !c._survivor);
    const party = T.boardingParty;
    if (!party && !aboard.length && rec.sim - wb.t0 > 1 && wb.launches < 3 && (f % 30) === 0) {
      const hands = P.crew.filter(c => c.alive && c.isPlayer && !c.isPet && !c.isPassenger && !c.isPrisoner && !c.frozen && !c.down &&
                                      !c.isRobot && c.hp > c.maxHp * 0.45).sort((a, b) => b.hp - a.hp).slice(0, 3);
      if (hands.length) {
        UI.selectCrewGroup(hands);
        quiet(() => T._launchBoarders());
        if (T.boardingParty) { wb.launches++; st.launches = wb.launches; st.party = hands.length; }
        else if ((f % 300) === 0) rec.notes.push(`wreck: BOARD refused — ${log.slice(-1)[0] ?? ''}`);
      }
    }
    /* every second: whoever stands in a searched room and is not walking goes to the nearest room nobody has been
       through and nobody else is heading for — through the real click (select him, click the room) */
    if (aboard.length && (f % 30) === 15) {
      const open = E.rooms.filter(r => !E.isSearched(r.id));
      const heading = new Set(aboard.map(c => c._wbAim).filter(Boolean));
      const click = (c, r) => {
        /* a click on the floor, not on a man standing there (that selects him, twice selects all) */
        const spots = [0.5, 0.3, 0.7, 0.15, 0.85].map(k => [r.x + r.w * k, r.cy]);
        const [mx, my] = spots.find(([x, y]) => !T._crewUnderCursor(x, y)) ?? spots[0];
        UI.selectCrew(c);
        quiet(() => T._crewClickResolve(mx, my, false));
        st.orders++;
      };
      aboard.forEach(c => {
        if (c.down || (c._waypoints?.length ?? 0) > 0) return;
        /* a survivor on his shoulders: to the hatch we came in by */
        if (c.carrying) { const dock = E.getRoomById(E.dockRoomId); if (dock && c.roomId !== dock.id) { click(c, dock); st.carried = true; } return; }
        if (c.roomId != null && !E.isSearched(c.roomId)) return;               // still going through this one
        const left = open.filter(r => !heading.has(r.id) || open.length <= aboard.length);
        if (!left.length) return;
        const r = left.reduce((a, b) => Math.hypot(b.cx - c.x, b.cy - c.y) < Math.hypot(a.cx - c.x, a.cy - c.y) ? b : a);
        c._wbAim = r.id; heading.add(r.id);
        click(c, r);
      });
      UI.deselectCrew?.();
    }
    const dead = P.crew.concat(E.crew).filter(c => c.isPlayer && c.dead && c._wbCounted !== true);
    dead.forEach(c => { c._wbCounted = true; st.lost++; });
    st.secs = +(rec.sim - wb.t0).toFixed(1);
    st.searched = E.rooms.filter(r => E.isSearched(r.id)).length;
    const bm = (E.pests ?? []).find(p => p.big && !p.dead && p.hp > 0);
    if (st.brood && !bm) st.broodDead = true;                                   // gone from the hulk: killed
    if (bm) { st.broodHp = Math.round(Math.min(st.broodHp ?? 1e9, bm.hp)); if (bm.dead || bm.hp <= 0) st.broodDead = true;
              st.broodRooms = st.broodRooms ?? []; if (st.broodRooms[st.broodRooms.length - 1] !== bm.roomId) st.broodRooms.push(bm.roomId); }
    /* nobody left to send: cast off, as a player would (the jump key) */
    if (!party && !aboard.length && (wb.launches >= 3 || rec.sim - wb.t0 > 90) && (f % 60) === 0) {
      remedy(log.slice(-3).join(' '));          // what the jump wants first, as on the map
      press('KeyR'); st.castOff = true;
    }
    if (rec.sim - wb.t0 > 480 && !st.result) {
      st.result = 'past 8 min';
      rec.stalls.push({ t: rec.sim, what: 'a wreck past 8 minutes', searched: st.searched, rooms: st.rooms, aboard: aboard.length,
                        where: aboard.map(c => `${c.name}@${c.roomId}${c.down ? ' DOWN' : ''} wp${c._waypoints?.length ?? 0}`), last: log.slice(-3) });
      return 'stop';
    }
  }

  const frames = Math.ceil(MAX_SIM / DT);
  for (let f = 0; f < frames; f++) {
    rec.sim += DT; simMs += DT * 1000;
    keys = new Set();
    Input.mouse.leftPressed = false;
    const S = T.STATE;
    rec.states[S] = (rec.states[S] ?? 0) + DT;
    if (S !== lastState) {
      if (lastState === 'combat' && rec._fight) { rec._fight.secs = +(rec.sim - rec._fight.t0).toFixed(1); rec._fight.end = CombatManager.state; rec._fight.foeHull = T.enemyShip?.hull ?? null; rec._fight.hull = T.playerShip?.hull; rec.fightLog.push(rec._fight); rec._fight = null; }
      if (lastState === 'combat' && wb && !wb.rec.result) wb.rec.result = S === 'loot' ? 'cleared' : `left to ${S}`;
      if (S === 'combat') rec._fight = { t0: rec.sim, foe: T.enemyShip?.layoutKey ?? null, foeHull0: T.enemyShip?.hull ?? null, hull0: T.playerShip?.hull };
      stateT = 0; lastState = S;
    } else stateT += DT;

    /* ── the bot's hands ── */
    try {
      if (sb.JumpScene?.active?.()) press('Space');
      else if (S === 'map') {
        T.paused = false;
        if (T.eventResult) T.eventResult = null;
        const map = T.sectorMap;
        mapWait += DT;
        const P0 = T.playerShip;
        if (Fighters && P0 && Fighters.away(P0).length) Fighters.away(P0).forEach(sys => quiet(() => Fighters.order(P0, sys, 'recall')));
        if (WRECKS && map && mapWait > 2.5 && !map.awaitingStartPick && !wreckAt.has(map.currentId) && T.playerShip) {
          wreckAt.add(map.currentId);
          if (rnd() < 0.5) {
            mapWait = 0;
            rec.wrecks.push({ t: +rec.sim.toFixed(1), sector: Save.getRun()?.sector ?? 1, node: map.currentId });
            quiet(() => T._beginDocking(Save.getRun()?.sector ?? 1, {}));
          }
        }
        if (map && mapWait > 2.5 && T.STATE === 'map') {
          mapWait = 0;
          const opts = map.awaitingStartPick ? map.startNodes : map.reachable();
          if (!opts.length) { rec.stalls.push({ t: rec.sim, what: 'map: no reachable node', node: map.currentId }); break; }
          /* low on hull: a port if there is one */
          const hullFrac = T.playerShip ? T.playerShip.hull / T.playerShip.hullMax : 1;
          const port = opts.find(n => n.type === 'store');
          const pick = hullFrac < 0.5 && port ? port : opts[Math.floor(rnd() * opts.length)];
          const before = map.currentId;
          quiet(() => T._travelTo(pick.id));
          if (map.currentId === before && !map.awaitingStartPick) {
            refusals++;
            /* what a player does about it: a hand to the helm, a hand to the engines */
            const last = log.slice(-3).join(' ');
            remedy(last);
            if (refusals === 1 || refusals % 20 === 0) rec.notes.push(`jump refused x${refusals}: ${log.slice(-1)[0] ?? ''}`);
            if (refusals > 60) {
              const P1 = T.playerShip;
              const pw = P1 ? { reactor: P1.reactor.level, free: P1.reactor.available?.() ?? P1.availablePower?.() ?? null, heat: P1.reactor.heat ?? null, penalty: P1.reactor.penalty ?? 0,
                                sys: P1.systems.map(x => `${x.type}:${x.level}/${x.power}/${x.desiredPower ?? '-'}${x.isDisabled?.() ? ' DIS' : ''} w${x.workingLevels}`).join(' '),
                                crew: P1.crew.map(c => `${c.name}${c.isRobot ? '(R)' : ''}:${c.dead ? 'dead' : c.state}@${P1.getRoomById(c.roomId)?.type ?? c.roomId}→${P1.getRoomById(c.homeRoomId)?.type ?? c.homeRoomId} ${c.task} hp${Math.round(c.hp)}${c.isRobot ? ' e' + Math.round(c.energy) : ''}`).join(', '),
                                breaches: P1.breaches?.length ?? null, fires: P1.fires?.length ?? null } : null;
              /* the men who are walking: where they are, where they go, for two seconds */
              const movers = (P1?.crew ?? []).filter(c => !c.dead && (c._waypoints?.length ?? 0) > 0);
              const trace = movers.map(c => ({ name: c.name, from: [Math.round(c.x), Math.round(c.y)], room: c.roomId, wp: c._waypoints.slice(0, 4).map(w => (w && typeof w === 'object') ? Object.fromEntries(Object.entries(w).filter(([k, v]) => typeof v !== 'object').map(([k, v]) => [k, typeof v === 'number' ? Math.round(v) : v])) : w) }));
              for (let k = 0; k < 60; k++) { try { T._step(DT); } catch (e) {} }
              movers.forEach((c, k) => { trace[k].to = [Math.round(c.x), Math.round(c.y)]; trace[k].room2 = c.roomId; trace[k].wp2 = c._waypoints.length; });
              rec.stalls.push({ t: rec.sim, what: 'map: cannot jump for 150 s', last: log.slice(-3), power: pw, movers: trace }); break;
            }
          } else { refusals = 0; rec.jumps++; }
        }
      } else if (S === 'event') {
        const ev = T.event;
        if (!ev) { if (stateT > 3) { rec.stalls.push({ t: rec.sim, what: 'event state with no event' }); break; } }
        else if (stateT > 0.4) {
          if (ev === lastEvent) sameEvent++; else { sameEvent = 0; lastEvent = ev; rec.events++; }
          if (sameEvent > 12) { rec.stalls.push({ t: rec.sim, what: `event will not resolve: ${ev.title}`, choices: ev.choices?.map(c => c.label) }); break; }
          else {
            const n = ev.choices?.length ?? 0;
            const ok = (ev.choices ?? []).map((c, i) => i).filter(i => !ev.choices[i].disabled && !ev.choices[i].locked);
            let i = ok.length ? ok[Math.floor(rnd() * ok.length)] : Math.floor(rnd() * Math.max(1, n));
            /* the Lunar Patrol: most of the time a player does what she says */
            const tame = (ev.choices ?? []).findIndex(c => /comply|submit|pay|allow|let them|accept|stand down|open|yes/i.test(c.label ?? ''));
            if (/patrol|customs/i.test(ev.title ?? '') && tame >= 0 && rnd() < 0.75) i = tame;
            quiet(() => T._resolveEvent(i));
            stateT = 0;
          }
        }
      } else if (S === 'combat') {
        fightT += DT;
        const P = T.playerShip, E = T.enemyShip;
        if (stateT < DT * 1.5) rec.fights++;
        /* won: bring her fighter home, give the crew a moment, JUMP */
        if (CombatManager.isVictory?.()) {
          const away = Fighters ? Fighters.away(P) : [];
          away.forEach(sys => quiet(() => Fighters.order(P, sys, 'recall')));
          rec._winT = (rec._winT ?? 0) + DT;
          if (rec._winT > 3 && (!away.length || rec._winT > 40)) press('Enter');     // a lift with no power: go, she waits outside
          /* her lift wants power to bring her in: as a player, give it (update289) */
          if (away.length && (f % 60) === 0) away.forEach(sys => { const why = Fighters.of(sys).why ?? ''; if (/power/.test(why) && P.setPower) P.setPower(sys.type, sys.level); });
          if (rec._winT > 120) { rec.stalls.push({ t: rec.sim, what: 'won, but cannot leave the fight in 2 min', away: away.length, last: log.slice(-3),
                                                fighters: away.map(sys => { const fi = Fighters.of(sys); return Object.fromEntries(Object.entries(fi).filter(([k, v]) => v == null || typeof v !== 'object').map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(1) : v])); }) }); break; }
        } else rec._winT = 0;
        if (T.wreckMode && P && E) { if (wreckBot(P, E, f) === 'stop') break; }
        else if (BOARD && P && E && !E.destroyed && E.hull > 0 && CombatManager.isActive?.()) boardBot(P, E, f);
        else if (P && E && !E.destroyed) {
          const aim = E.rooms.find(r => r.type === 'weapons') ?? E.rooms.find(r => r.type === 'shields') ?? E.rooms[0];
          P.weapons.forEach(w => { if (w) { w.autoFire = true; if (!w.targetRoom || !E.rooms.includes(w.targetRoom)) w.targetRoom = aim; } });
          /* her fighter on orders */
          if (Fighters && (f % 90) === 0) Fighters.hangars(P).forEach(sys => {
            const fi = Fighters.of(sys);
            if (fi.state === 'docked' && !fi.pilot) {
              const hand = P.crew.find(c => c.alive && !c.isPet && c.roomId !== sys.roomId && !c._boardFighter && c.homeRoomId !== sys.roomId);
              if (hand) { hand._boardFighter = sys.roomId; hand.homeRoomId = sys.roomId; const room = P.getRoomById(sys.roomId); hand.moveToOnShip(P, ...P.stationSlot(room, 1)); }
            }
            quiet(() => Fighters.order(P, sys, 'launch', true, E));
          });
          /* run when it goes badly */
          if (P.hull / P.hullMax < 0.2 && (f % 60) === 0 && !sb.BossManager?.isActive) press('KeyR');
        }
        if (fightT > 600 && stateT > 600) { rec.stalls.push({ t: rec.sim, what: 'a fight past 10 minutes', hull: [P?.hull, E?.hull], enemy: E?.layoutKey }); break; }
      } else if (S === 'loot') {
        /* TAKE ALL (left of the row) is not the bot's business: DONE, bottom right (lootscreen.js, y 588) */
        if (stateT > 0.6 && (f % 15) === 0) click(1100, 605);
        if (stateT > 2.5 && (f % 15) === 7) press('Escape');
        if (stateT > 12) { rec.stalls.push({ t: rec.sim, what: 'loot screen will not close', opened: lastLoot, open: sb.LootScreen.isOpen?.(), last: log.slice(-3) }); break; }
      } else if (S === 'station') {
        if (stateT > 0.8) {
          const st = T.station, run = Save.getRun(), P = T.playerShip;
          if (st && P && run && !rec._portDone) {
            rec._portDone = true; rec.ports++;
            quiet(() => { try { const miss = P.hullMax - P.hull; if (miss > 0) st.buyHullRepair(Math.min(miss, Math.floor(run.scrap / 3)), P); } catch (e) { err('port repair', e); } });
          }
          quiet(() => T._leavePort());
        }
        if (stateT > 10) { rec.stalls.push({ t: rec.sim, what: 'port will not let go' }); break; }
      } else if (S === 'prison') {
        if (stateT > 1) quiet(() => T._leavePrison?.());
        if (stateT > 10) { rec.stalls.push({ t: rec.sim, what: 'prison will not let go' }); break; }
      } else if (S === 'docking') {
        if (!WRECKS) { if (stateT > 0.5) press('Escape'); }
        else if (stateT > 0.6 && (f % 7) === 0 && rnd() < 0.2) press('Space');     // clamps: a good dock, a bad one, as it falls
        if (stateT > 20) { rec.stalls.push({ t: rec.sim, what: 'docking minigame will not end' }); break; }
      } else if (S === 'promo') {
        if (stateT > 0.3 && (f % 10) === 0) { const o = T._promoRects?.()?.opts?.[0]; if (o) click(o.x + 2, o.y + 2); }
        if (stateT > 6) { rec.stalls.push({ t: rec.sim, what: 'promotion screen will not close' }); break; }
      } else if (S === 'dismiss') {
        if (stateT > 0.5) press('Enter');
      } else if (S === 'outcome') {
        rec.end = rec.end ?? { hull: T.playerShip?.hull, crew: T.playerShip?.crew?.filter(c => !c.dead).length, sector: Save.getRun()?.sector };
        if (stateT > 1.3) press('Enter');
      } else if (S === 'base' || S === 'menu') {
        break;
      } else if (S === 'landing') {
        if (stateT > 30) { rec.stalls.push({ t: rec.sim, what: 'landing never ends' }); break; }
      }
      if (S !== 'combat') fightT = 0;
    } catch (e) { err(`bot@${S}`, e); }

    /* ── the game ── */
    try { T._step(DT); } catch (e) { err(`step@${S}`, e); }
    if (ctx && (f % 6) === 0) { try { quiet(() => T._draw()); } catch (e) { err(`draw@${T.STATE}`, e); } }

    /* ── what a person would notice ── */
    if ((f % 30) === 0) {
      const P = T.playerShip;
      const run = Save.getRun?.();
      if (run) rec.sectors = Math.max(rec.sectors, run.sector ?? 0);
      const bad = (v) => typeof v === 'number' && !Number.isFinite(v);
      if (P) {
        if (bad(P.hull)) rec.nans.push({ t: rec.sim, what: 'player hull', v: P.hull });
        [...P.crew, ...((T.wreckMode ? T.enemyShip?.crew : null) ?? []).filter(c => c.isPlayer)].forEach(c => {
          if (bad(c.hp) || bad(c.x) || bad(c.y) || bad(c.air) || bad(c.hunger) || (c.isRobot && bad(c.energy)) ||
              (c._zg && (bad(c._zg.ox) || bad(c._zg.oy) || bad(c._zg.rot)))) rec.nans.push({ t: rec.sim, what: `crew ${c.name}`, hp: c.hp, x: c.x, y: c.y, air: c.air });
          /* walking on the spot */
          if (!c.dead && !c.down && (c._waypoints?.length ?? 0) > 0) {
            const w = watchPos.get(c.id);
            if (!w || Math.hypot(w.x - c.x, w.y - c.y) > 2) watchPos.set(c.id, { x: c.x, y: c.y, t: rec.sim });
            else if (rec.sim - w.t > 25 && !w.flagged && ['map', 'combat'].includes(T.STATE)) {
              w.flagged = true;
              /* the lift he waits for, frame by frame */
              if (args.includes('--probe-lift')) {
                const sh = P.elevators?.shafts ?? [];
                rec.liftProbe = [];
                for (let k = 0; k < 45; k++) { try { T._step(DT); } catch (e) {} rec.liftProbe.push(sh.map(x => `${x.powered ? 'P' : 'd'}${x._moving ? 'M' : 's'}${Math.round(x._cabinY)}`).join(',') + ` spare${Math.round((P.reactor?.available?.() ?? -1) * 10) / 10}`); }
              }
              rec.stuck.push({ t: +rec.sim.toFixed(0), state: T.STATE, name: c.name, room: c.roomId, home: c.homeRoomId, wp: c._waypoints.length, task: c.task, robot: !!c.isRobot,
                               at: [Math.round(c.x), Math.round(c.y)], st: c.state, hp: Math.round(c.hp), carrying: !!c.carrying, busy: c._busyAct ?? null, stun: c._stunT ?? null,
                               next: c._waypoints.slice(0, 3).map(w => (w && typeof w === 'object') ? Object.fromEntries(Object.entries(w).filter(([k, v]) => typeof v !== 'object').map(([k, v]) => [k, typeof v === 'number' ? Math.round(v) : v])) : w),
                               lifts: (P.elevators?.shafts ?? []).map(sh => `${Math.round(sh.x)}:${sh.damaged ? 'BROKEN' : sh.powered === false ? 'DARK' : 'ok'}`).join(' '), spare: P.reactor?.available?.() ?? null,
                               shaft: (P.elevators?.shafts ?? []).map(sh => Object.fromEntries(Object.entries(sh).filter(([k, v]) => v == null || typeof v !== 'object' || Array.isArray(v)).map(([k, v]) => [k, Array.isArray(v) ? v.map(q => q?.name ?? q?.id ?? (typeof q === 'object' ? Object.keys(q).join('/') : q)) : (typeof v === 'number' ? Math.round(v) : v)]))),
                               doors: (P.doors ?? []).filter(d => d.roomA === c.roomId || d.roomB === c.roomId || d.a === c.roomId || d.b === c.roomId).map(d => `${d.roomA ?? d.a}-${d.roomB ?? d.b}:${d.state ?? (d.open ? 'open' : 'shut')}${d.locked ? ' LOCK' : ''}`) });
            }
          } else watchPos.delete(c.id);
        });
        if (run && (bad(run.scrap) || bad(run.fuel))) rec.nans.push({ t: rec.sim, what: 'run purse/fuel', scrap: run.scrap, fuel: run.fuel });
      }
      const E = T.enemyShip;
      if (E && bad(E.hull)) rec.nans.push({ t: rec.sim, what: 'enemy hull', v: E.hull });
    }
    if (rec.errors.length > 40) { rec.notes.push('too many errors — stopped'); break; }
  }
  Input.isPressed = realPressed;
  unwrap.forEach(f => f());
  /* how it ended */
  const S = T.STATE;
  if (S === 'base' || S === 'menu') {
    rec.result = (Base.ships?.().length ?? 0) > shipsBefore ? 'won' : 'lost';
  } else rec.result = `stopped in ${S}`;
  rec.crewStart = crew0;
  rec.log = log.slice(-12);
  if (args.includes('--fulllog')) rec.fullLog = log.slice();
  delete rec._portDone; delete rec._winT; delete rec._fight;
  return rec;
}

/* ── the run ── */
const out = [];
const t0 = Date.now();
for (let i = 0; i < N; i++) {
  const mission = ONLY ?? MISSIONS_CYCLE[i % MISSIONS_CYCLE.length];
  const EXACT = (args.find(a => a.startsWith('--seed=')) ?? '').split('=')[1];
  const seed = EXACT ? parseInt(EXACT, 10) + i : SEED0 * 1000 + i;
  let r;
  const strong = STRONG === 'all' || (STRONG === 'mixed' && i % 2 === 1);
  try { r = playContract(mission, seed, strong); if (strong) r.strong = true; }
  catch (e) { r = { mission, seed, result: 'harness-crash', errors: [{ key: e.message, stack: e.stack }] }; }
  if (ONE_ENGINE) { global.gc?.(); r.heapMB = +(process.memoryUsage().heapUsed / 1048576).toFixed(1); }
  out.push(r);
  const line = `#${i + 1} ${mission.padEnd(10)}${strong ? '*' : ' '}seed ${seed}: ${String(r.result).padEnd(18)} sim ${Math.round(r.sim ?? 0)}s, sectors ${r.sectors}, fights ${r.fights}, events ${r.events}, ports ${r.ports}` +
               `${r.errors?.length ? `, ERRORS ${r.errors.length}` : ''}${r.stalls?.length ? `, STALLS ${r.stalls.length}` : ''}${r.nans?.length ? `, NaN ${r.nans.length}` : ''}${r.stuck?.length ? `, STUCK ${r.stuck.length}` : ''}`;
  console.log(line + (r.heapMB != null ? `, heap ${r.heapMB} MB` : ''));
  if (VERBOSE) { (r.errors ?? []).forEach(e => console.log('   ERR', e.key, `x${e.n}`, `\n${e.stack}`)); (r.stalls ?? []).forEach(s => console.log('   STALL', JSON.stringify(s))); }
}
const sum = {
  contracts: out.length, minutes: +((Date.now() - t0) / 60000).toFixed(1),
  won: out.filter(r => r.result === 'won').length, lost: out.filter(r => r.result === 'lost').length,
  other: out.filter(r => !['won', 'lost'].includes(r.result)).map(r => `${r.mission}/${r.seed}: ${r.result}`),
  errors: [...new Set(out.flatMap(r => (r.errors ?? []).map(e => e.key)))],
  stalls: out.flatMap(r => (r.stalls ?? []).map(s => `${r.mission}/${r.seed}: ${s.what}`)),
  stuck: out.flatMap(r => (r.stuck ?? []).map(s => `${r.mission}/${r.seed}: ${s.name} ${s.state} room ${s.room} → ${s.home} task ${s.task}${s.robot ? ' (robot)' : ''}`)),
  nans: out.flatMap(r => (r.nans ?? []).map(s => `${r.mission}/${r.seed}: ${s.what}`)),
};
if (BOARD) {
  const bs = out.flatMap(r => (r.boardings ?? []).map(b => ({ ...b, run: `${r.mission}/${r.seed}` })));
  sum.boardings = { sent: bs.length, cleared: bs.filter(b => b.theirsLeft === 0).length, wipedOut: bs.filter(b => b.ours === 0).length };
}
if (WRECKS) {
  const ws = out.flatMap(r => (r.wrecks ?? []).filter(w => w.rooms).map(w => ({ ...w, run: `${r.mission}/${r.seed}` })));
  const done = ws.filter(w => w.result === 'cleared');
  sum.wrecks = { boarded: ws.length, cleared: done.length, other: ws.filter(w => w.result !== 'cleared').map(w => `${w.run}: ${w.result ?? 'unfinished'} (${w.searched}/${w.rooms} rooms, ${w.secs} s, lost ${w.lost})`),
                 secsAvg: done.length ? +(done.reduce((a, w) => a + w.secs, 0) / done.length).toFixed(1) : null,
                 secsMax: done.length ? Math.max(...done.map(w => w.secs)) : null,
                 lost: ws.reduce((a, w) => a + w.lost, 0), brood: ws.filter(w => w.brood).length, broodKilled: ws.filter(w => w.broodDead).length };
}
fs.writeFileSync(path.join(__dirname, 'autoplay-report.json'), JSON.stringify({ sum, runs: out }, null, 1));
console.log('\n' + JSON.stringify(sum, null, 1));
