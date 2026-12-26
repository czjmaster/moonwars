'use strict';
/* ============================================================
 * MOON WARS — DRAW SMOKE TEST
 * ============================================================
 * RUN THIS BEFORE EVERY PACKAGE.
 *
 * The logic suite (run_tests.js) never calls a draw path, so a
 * ReferenceError inside _drawCombat — the `const W` trap from update19 —
 * is completely invisible to it, while in the browser it kills the whole
 * frame and reads to the player as "the game froze".
 *
 * This file walks every screen the game can show and fails loudly if a
 * draw throws. Where a bug has previously hidden behind "it did not
 * throw", the step ALSO asserts on the result: click zones carry the
 * right action, the shield row and the hull bar stay on the canvas, the
 * base tab that opened is the one that was asked for.
 *
 * REBUILT in update43: the original file was lost (it was never tracked
 * in git and did not survive the archive). Step count therefore differs
 * from the pre-update43 figure of 32 — see HANDOFF §4.
 * ============================================================ */

const { loadEngine } = require('./harness.js');

/* Sprite atlases are not loaded headless, so assets.js warns once per
   glyph per frame — thousands of lines that bury the actual result.
   The missing-asset path is not what this file tests; the draw is. */
const _realWarn = console.warn, _realLog = console.log;
const _assetNoise = (a) => /^\[Assets\] Sprite not found/.test(String(a));
console.warn = (...a) => { if (!_assetNoise(a[0])) _realWarn(...a); };
console.log  = (...a) => { if (!_assetNoise(a[0])) _realLog(...a); };

let steps = 0, failures = 0;

function step(name, fn) {
  steps++;
  try {
    fn();
    console.log('  ok   ' + name);
  } catch (e) {
    failures++;
    console.error('  FAIL ' + name + '\n       ' + (e && e.stack ? e.stack : e));
  }
}

/** Assertion INSIDE a step — a failed check must read like a thrown draw. */
function assert(cond, msg) {
  if (!cond) throw new Error('assertion failed: ' + msg);
}

/** Record every fillText/fillRect a draw emits so a step can assert on
 *  layout instead of only on "no exception". */
/* Some update51 claims are about COLOUR, not text: a dead button and a
   live one draw the same words. This capture records the style in
   force at each call so those can be asserted at all. */
function captureStyled(ctx, fn) {
  /* The canvas stub tracks fillStyle but NOT strokeStyle, so every
     claim about colour has to be made about a FILL. That is why a
     walled cell is filled in its own stone colour and not merely
     outlined in one. */
  const text = [], fills = [], strokes = [];
  const rT = ctx.fillText, rF = ctx.fill, rS = ctx.stroke;
  ctx.fillText = (t, x, y) => {
    text.push({ t: String(t), x, y, fill: ctx.fillStyle, align: ctx.textAlign,
                font: ctx.font });
  };
  ctx.fill = function () { fills.push(String(ctx.fillStyle)); };
  ctx.stroke = function () { strokes.push(String(ctx.strokeStyle)); };
  try { fn(); } finally { ctx.fillText = rT; ctx.fill = rF; ctx.stroke = rS; }
  return { text, fills, strokes };
}

function capture(ctx, fn) {
  const text = [], rects = [], arcs = [], ellipses = [];
  const rT = ctx.fillText, rR = ctx.fillRect, rA = ctx.arc, rE = ctx.ellipse;
  /* a line RichText draws as runs in their colours (update277) is joined back: the run that starts where the one
     before it on the same line ended */
  ctx.fillText = (t, x, y) => {
    const w = ctx.measureText ? ctx.measureText(String(t)).width : 0, last = text[text.length - 1];
    /* …and across an icon in front of a word (update287: the notices draw one — RichText.iconAdvance of their font) */
    const gap = last && last._end != null ? x - last._end : null;
    const joins = gap != null && [0, 13, 14].some(g => Math.abs(gap - g) < 0.6);
    if (last && last.y === y && joins && ctx.textAlign !== 'right' && ctx.textAlign !== 'center') {
      last.t += String(t); last._end = x + w; return;
    }
    text.push({ t: String(t), x, y, _end: x + w });
  };
  ctx.fillRect = (x, y, w, h) => { rects.push({ x, y, w, h }); };
  ctx.arc = (x, y, r) => { arcs.push({ x, y, r }); };
  ctx.ellipse = (x, y, rx, ry) => { ellipses.push({ x, y, rx, ry }); };     // update250: the stockier drone is ellipses
  try { fn(); } finally { ctx.fillText = rT; ctx.fillRect = rR; ctx.arc = rA; ctx.ellipse = rE; }
  text.forEach(o => { delete o._end; });
  return { text, rects, arcs, ellipses };
}

// ────────────────────────────────────────────────────────────
// Shared world
// ────────────────────────────────────────────────────────────

const sb = loadEngine();
const {
  Renderer, UI, Save, Base, BaseScreen, Ship, CrewMember, CombatManager,
  Animation, SectorMap, Game, Input, Particles,
} = sb;
const T = Game.__test;

const ctx = (() => {
  Renderer.init(sb.document.createElement('canvas'));
  return Renderer.getCtx();
})();
const W = Renderer.getWidth(), H = Renderer.getHeight();

Save.load();
Save.startRun();

/** A crewed player hull, a crewed enemy hull, CombatManager live. */
function buildCombat() {
  const player = new Ship('frigate', true, 80, 120);
  const enemy  = new Ship('enemy_frigate', false, 850, 120);
  [player, enemy].forEach(s => { s._allocateDefaultPower(); s.prechargeShields(); });
  sb.makeStartingCrew().forEach(c => player.addCrew(c));
  sb.makeEnemyCrew(3).forEach(c => enemy.addCrew(c));
  player.assignStations();
  enemy.assignStations();
  T.playerShip = player;
  T.enemyShip  = enemy;
  T.STATE = 'combat';
  T.boardingParty = null;
  T.enemyParty = null;
  CombatManager.begin(player, enemy, 'normal');
  for (let i = 0; i < 60 && !CombatManager.isActive(); i++) CombatManager.update(0.05);
  return { player, enemy };
}

const { player, enemy } = buildCombat();

console.log('\n— BACKDROPS —');

step('drawBackground (still)', () => Renderer.drawBackground(0));
step('drawBackground (scrolling)', () => Renderer.drawBackground(Date.now() * 0.008));
step('drawNebula', () => Renderer.drawNebula(ctx, 1.5));
step('drawMainMenu (no hover)', () => Renderer.drawMainMenu(null));
step('drawMainMenu (hovered item)', () => Renderer.drawMainMenu(0));

console.log('\n— HULLS —');

step('player hull draws', () => player.draw(ctx));
step('enemy hull draws (mirrored)', () => enemy.draw(ctx));
step('boss station hull draws (no engine/prow tiles)', () => {
  const st = new Ship('boss_station', false, 850, 60);
  st._allocateDefaultPower();
  assert(st.engineSlots().length === 0, 'a station must have no engine tiles');
  assert(st.prowSlots().length === 0, 'a station must have no prow tiles');
  st.draw(ctx);
});
step('derelict hull draws (unrevealed nests stay invisible)', () => {
  const wreck = sb.makeDerelict(1, 850, 120);
  // update90a: half the reactor, life support and one engine level.
  const half = wreck.reactor.capacity - Math.floor(wreck.reactor.capacity / 2);
  assert(wreck.reactor.totalPower === half,
    `a derelict keeps half its reactor (${half}), got ${wreck.reactor.totalPower}`);
  const o2 = wreck.getSystem('oxygen');
  assert(o2 && o2.effectivePower() >= 1, 'the derelict keeps its life support running');
  wreck.draw(ctx);
});
step('crew sprites: every animation state has an ENEMY colour', () => {
  ['idle', 'walk', 'repair', 'fight', 'die'].forEach(state => {
    const a = Animation.crewByColor(state, CrewMember.ENEMY_COLOR);
    assert(a, `crewByColor('${state}') must return an animation`);
  });
});
/* ── WHAT LIVES IN THE DUCTS (update84) ─────────────────────
 * A rat or a spider is drawn by the SHIP now, in the duct along the
 * ceiling of its compartment — never on the deck the crew stand on.
 * Checked by where the sprite actually lands: `drawImage` is caught and
 * its box has to sit inside the duct band, feet on the duct floor. */
function drawnBoxes(fn) {
  const boxes = [];
  const real = ctx.drawImage;
  ctx.drawImage = function (img, x, y, w, h) { boxes.push({ x, y, w, h }); };
  try { fn(); } finally { ctx.drawImage = real; }
  return boxes;
}
['rat', 'spider'].forEach(kind => {
  step(`${kind} is drawn in the duct, not on the deck (update84)`, () => {
    const room = player.rooms[0];
    const p = player.addPest(new sb.Pest({ kind, roomId: room.id, x: room.cx }));
    try {
      const boxes = drawnBoxes(() => p.draw(ctx, player));
      assert(boxes.length === 1, `one sprite drawn (${boxes.length})`);
      const b = boxes[0];
      const midY = b.y + b.h / 2;
      // the duct is UNDER the deck since update120
      assert(midY > room.ventY && midY < room.ventY + room.ventH,
             `its body is in the duct under the deck (${midY.toFixed(1)} in ${room.ventY}..${room.ventY + room.ventH})`);
      assert(midY > room.floorTop + room.floorH - 1,
             `and not up in the room the crew stand in (${midY.toFixed(1)} > ${room.floorTop + room.floorH})`);
    } finally { player.pests = player.pests.filter(q => q !== p); }
  });
});
step('an unseen egg sac is not drawn; a revealed one is (update84)', () => {
  const room = player.rooms[0];
  const sac = player.addPest(new sb.Pest({ kind: 'spider', roomId: room.id, x: room.cx,
                                           dormant: true, revealed: false }));
  try {
    const hidden = capture(ctx, () => sac.draw(ctx, player));
    assert(hidden.arcs.length === 0 && hidden.rects.length === 0, 'a hidden sac draws nothing');
    sac.revealed = true;
    let drew = 0;
    const real = sb.Animation.drawEggSac;
    sb.Animation.drawEggSac = (...a) => { drew++; return real(...a); };
    try { sac.draw(ctx, player); } finally { sb.Animation.drawEggSac = real; }
    assert(drew === 1, 'a revealed sac is drawn as a sac');
  } finally { player.pests = player.pests.filter(q => q !== sac); }
});
step('a pest over a room nobody is in is not drawn (update86a)', () => {
  const empty = player.rooms.find(r => !player.pestVisible(r.id));
  assert(empty, 'the test hull has a room nobody is standing in');
  const p = player.addPest(new sb.Pest({ kind: 'rat', roomId: empty.id, x: empty.cx }));
  try {
    const boxes = drawnBoxes(() => p.draw(ctx, player));
    assert(boxes.length === 0, `nothing painted (${boxes.length})`);
  } finally { player.pests = player.pests.filter(q => q !== p); }
});
step('the whole hull draws with pests in its ducts (update84)', () => {
  const room = player.rooms[0];
  const p = player.addPest(new sb.Pest({ kind: 'rat', roomId: room.id, x: room.cx }));
  let drawn = 0;
  const real = p.draw.bind(p);
  p.draw = (c, sh) => { drawn++; return real(c, sh); };
  try { player.draw(ctx); } finally { player.pests = player.pests.filter(q => q !== p); }
  assert(drawn === 1, `Ship.draw draws what is in its ducts (${drawn})`);
});

step('the repair bay\'s drones are drawn over the crew (update229)', () => {
  if (!player.getSystem('autorepair')) assert(player.addModule('autorepair'), 'the test hull takes a repair bay');
  const bay = player.getSystem('autorepair');
  bay.level = 3; player.reactor.level = 16; player.setPower('autorepair', 3);
  const hurt = player.systems.find(x => x !== bay && x.roomId && x.type !== 'reactor');
  hurt.damagedLevels = 1;
  try {
    // (update235: Horus's rooms traded places — the bay may be further from the broken module: let the drone get there)
    for (let i = 0; i < 40 || (i < 300 && !(player.drones[0]?.roomId === hurt.roomId && player.drones[0]?.working)); i++) player.update(0.1);
    assert(player.drones.length === 3 && player.activeDrones() === 3, `three built, three flying (${player.drones.length}/${player.activeDrones()})`);
    const d = player.drones[0];
    const room = player.getRoomById(hurt.roomId);
    assert(d.roomId === hurt.roomId && d.working, 'the first drone is at the broken module, working');
    assert(d.y > room.floorTop && d.y < room.floorTop + room.floorH, `it hovers inside that compartment (${d.y.toFixed(1)})`);
    const shot = capture(ctx, () => d.draw(ctx, player));
    /* update250 (jj: „dron grubszy"): a squat hull, its lit top and two rotor pods with their blur (ellipses), the eye and its lamp (arcs) */
    assert(shot.arcs.length === 2 && shot.ellipses.length >= 6, `its hull, top, pods and blur, its eye and its lamp (${shot.ellipses.length} ellipses, ${shot.arcs.length} arcs)`);
    const whole = capture(ctx, () => player.draw(ctx));
    assert(whole.arcs.length >= 6 && whole.ellipses.length >= 18, `Ship.draw paints all three (${whole.arcs.length} arcs, ${whole.ellipses.length} ellipses in the hull)`);
    /* …and on a fire it draws a cone of cold light instead of the green one (update230) */
    const froom = player.rooms.find(r => r.id !== hurt.roomId && r.system) ?? player.rooms[0];
    player.fires.start(froom.id, froom.cx, froom.floorTop + froom.floorH - 4);
    let onFire = null;
    for (let i = 0; i < 300 && !onFire; i++) {
      player.fires.fires.forEach(f => { f.intensity = Math.max(f.intensity, 2); f.out = false; });
      player.update(0.05);
      onFire = player.drones.find(x => x.onFire && x.working);
    }
    assert(onFire, 'a drone goes to the fire');
    const beam = captureStyled(ctx, () => onFire.draw(ctx, player));
    assert(beam.fills.some(f => /160,220,255/.test(f)), `its beam is the cold one (${beam.fills.join(' ')})`);
    player.fires.clear();
    bay.damagedLevels = bay.level;
    for (let i = 0; i < 5; i++) player.update(0.1);
    assert(player.activeDrones() === 0 && player.drones.every(x => !x.flying), 'a broken bay: every drone dark in its cradle');
    const dark = capture(ctx, () => player.drones[0].draw(ctx, player));
    assert(dark.arcs.length === 2 && dark.ellipses.length >= 4, 'a docked drone is still drawn (update250: its hull, top and pods, eye and lamp)');
  } finally {
    hurt.damagedLevels = 0; bay.damagedLevels = 0;
    player.setPower('autorepair', 0);
  }
});

console.log('\n— MAP SCREEN —');

step('drawMapScreen — sector 1, one start (update220: no lane to pick)', () => {
  const m = new SectorMap(1, 12345, null, 3, true);
  assert(!m.awaitingStartPick && m.startNodes.length === 1, 'sector 1 starts on its one entry node');
  Renderer.drawMapScreen(m, null);
});
step('drawMapScreen — normal sector, no hover', () => {
  const m = new SectorMap(2, 999, 1, 3, true);
  Renderer.drawMapScreen(m, null);
});
step('drawMapScreen — hovered node tooltip', () => {
  const m = new SectorMap(2, 999, 1, 3, true);
  const known = m.nodes.find(n => m.visibilityOf(n) === 'known');
  assert(known, 'at least one node must be known at the start of a sector');
  Renderer.drawMapScreen(m, known.id);
});
step('drawMapScreen — fog: dark nodes are not drawn at all', () => {
  const m = new SectorMap(2, 4242, 1, 3, true);
  const dark = m.nodes.filter(n => m.visibilityOf(n) === 'dark');
  assert(dark.length > 0, 'an unsurveyed sector must still have dark nodes');
  const seen = capture(ctx, () => Renderer.drawMapScreen(m, null));
  const labels = seen.text.map(o => o.t);
  assert(!labels.includes('● SURVEYED'), 'an unsurveyed sector must not claim to be surveyed');
});
step('drawMapScreen — after a SURVEY PROBE the whole sector resolves', () => {
  const m = new SectorMap(2, 4242, 1, 3, true);
  m.revealed = true;
  const seen = capture(ctx, () => Renderer.drawMapScreen(m, null));
  const labels = seen.text.map(o => o.t);
  assert(labels.includes('● SURVEYED'), 'a surveyed sector must say so in the header');
  /* rewritten for update166: the warden's secret stays dark */
  assert(m.nodes.filter(n => !n.secret).every(n => m.visibilityOf(n) === 'known'),
    'a burnt probe must leave every node on the lanes known');
});
step('drawMapScreen — the VA 243 seal (update102) shows a node the fog hid', () => {
  const m = new SectorMap(2, 4242, 1, 3, true);
  const dark = m.nodes.find(n => m.visibilityOf(n) === 'dark');
  assert(!!dark, 'test setup: a dark node');
  const near = (a) => a.filter(o => Math.hypot(o.x - dark.x, o.y - dark.y) < 30).length;
  const before = near(capture(ctx, () => Renderer.drawMapScreen(m, null)).arcs);
  m.seen.add(dark.id);
  const seen = capture(ctx, () => Renderer.drawMapScreen(m, null));
  assert(m.visibilityOf(dark) === 'known', 'the seal makes it known');
  assert(near(seen.arcs) > before, `and it is drawn where it was dark (${before} → ${near(seen.arcs)})`);
  assert(!seen.text.map(o => o.t).includes('● SURVEYED'), 'one node shown is not a surveyed sector');
});
step('FOUNDATION CONE (update102) — their escape says ANCHORED', () => {
  const { Commander, Chips, CargoItem, CombatManager } = sb;
  const cap = Commander.fromCrew({ id: 'fc1', name: 'Gudea', race: 'terra', skills: {} });
  cap.level = 12; cap.karma = 60;
  for (let i = 0; i < 6; i++) Commander.spendPoint(cap, 'intelligence');
  for (let i = 0; i < 6; i++) Commander.spendPoint(cap, 'knowledge');
  const g = Chips.board(cap);
  assert(g.place(new CargoItem(Chips.itemKey('cone', 1)), 0, 0), 'test setup: the Cone I');
  Chips.commit(cap, g);
  const keptCap = T.commander;
  Commander.setActive(cap); T.commander = cap;
  const kept = [CombatManager.enemyEscapeActive, CombatManager._enemyEscapeT];
  try {
    CombatManager.enemyEscapeActive = true; CombatManager._enemyEscapeT = 4;
    assert(Chips.markUsed(cap, 'cone') === 1, 'test setup: anchored');
    const labels = capture(ctx, () => T._drawCombat(ctx)).text.map(o => o.t).join('|');
    assert(/FTL ANCHORED/.test(labels) && /held \ds/.test(labels), `the bar says it is held: ${labels.slice(0, 200)}`);
    assert(/\b7s\b/.test(labels) && !/NaN|undefined/.test(labels), 'and the seconds the spool still needs, cleanly');
  } finally {
    Chips.resetRunning();
    [CombatManager.enemyEscapeActive, CombatManager._enemyEscapeT] = kept;
    T.commander = keptCap; Commander.setActive(keptCap || null);
  }
});
step('drawMapScreen — no-boss contract (Courier Run) has an EXIT column', () => {
  const m = new SectorMap(1, 77, 1, 1, false);
  Renderer.drawMapScreen(m, null);
});

console.log('\n— HUD —');

step('drawHUD — map state (player hull only)', () => {
  Renderer.drawHUD({ playerShip: player });
});
step('drawHUD — combat state (both hulls)', () => {
  Renderer.drawHUD({ playerShip: player, enemyShip: enemy });
});
step('drawHUD — nebula combat', () => {
  Renderer.drawHUD({ playerShip: player, enemyShip: enemy, nebula: true });
});
step('drawHUD — enemy shield row stays ON the canvas at 6 layers', () => {
  // shieldMax/shieldBars are GETTERS onto the module — the layers live
  // there, so that is where a six-layer bubble has to be set up.
  const ss = enemy.getSystem('shields');
  assert(ss, 'test setup: the enemy needs a shield module');
  ss._shieldMax = 6; ss._shieldBars = 6; ss._shieldTimer = 0;
  assert(enemy.shieldMax === 6, 'test setup: the enemy must read six layers');
  const seen = capture(ctx, () => Renderer.drawHUD({ playerShip: player, enemyShip: enemy }));
  const off = seen.arcs.filter(a => a.x + a.r + 4 > W);
  assert(off.length === 0,
    `a shield bubble ran off the right edge (${off.length} of ${seen.arcs.length}) — the update42 T-10 bug`);
});
step('drawHUD — hull bar stays on the canvas for 12/22/28/40/60 hull', () => {
  [12, 22, 28, 40, 60].forEach(max => {
    enemy.hullMax = max; enemy.hull = max;
    const seen = capture(ctx, () => Renderer.drawHUD({ playerShip: player, enemyShip: enemy }));
    const off = seen.rects.filter(r => r.x + r.w > W + 0.5);
    assert(off.length === 0, `hull bar with hullMax=${max} drew ${off.length} pips past the right edge`);
  });
  enemy.hullMax = 20; enemy.hull = 20;
});
step('drawHUD — an away team keeps its rows (boarders are OUR crew)', () => {
  const boarder = player.crew.find(c => c.isPlayer && c.alive);
  assert(boarder, 'test setup: the player needs a live crew member');
  player.crew = player.crew.filter(c => c !== boarder);
  enemy.addCrew(boarder);
  const roster = Renderer.crewRoster({ playerShip: player, enemyShip: enemy });
  assert(roster.includes(boarder), 'a boarder must still have a roster row while aboard the enemy');
  assert(boarder._awayTeam === true, 'a boarder must be flagged as away');
  assert(roster.every(c => c.isPlayer), 'an enemy intruder must NOT get a row on our roster');
  Renderer.drawHUD({ playerShip: player, enemyShip: enemy });
  enemy.crew = enemy.crew.filter(c => c !== boarder);
  player.addCrew(boarder);
});
step('drawHUD — an enemy intruder on OUR deck gets no roster row', () => {
  const intruder = new CrewMember({ race: 'terra', isPlayer: false });
  player.addCrew(intruder);
  const roster = Renderer.crewRoster({ playerShip: player, enemyShip: enemy });
  assert(!roster.includes(intruder), 'an enemy standing on our deck must not appear in our crew list');
  Renderer.drawHUD({ playerShip: player, enemyShip: enemy });
  player.crew = player.crew.filter(c => c !== intruder);
});

step('drawHUD — the commander bar on the map (and none when nobody is flying)', () => {
  const Commander = sb.Commander;
  Commander.setActive(null);
  const without = capture(ctx, () => Renderer.drawHUD({ playerShip: player }));
  assert(!without.text.some(o => o.t === 'KNOWLEDGE'),
    'no commander flying, no commander bar');

  const cap = Commander.fromCrew({ id: 'hud', name: 'Voss', race: 'aquarius', skills: {} });
  cap.level = 6;
  Commander.setActive(cap);
  try {
    const seen = capture(ctx, () => Renderer.drawHUD({ playerShip: player }));
    /* update104: the old strip ("Voss L6" above the crew list) is gone —
       the bar names him and his level, on the map as in a fight. */
    assert(!seen.text.some(o => o.t === 'Voss L6'), 'the old strip is not drawn');
    const strip = Renderer.commanderStripRect();
    const name = seen.text.find(o => o.t === 'Voss');
    assert(name && name.x >= strip.x && name.x <= strip.x + strip.w && name.y >= strip.y && name.y <= strip.y + strip.h,
      'the bar names him, inside the corner the dossier click uses');
    assert(seen.text.some(o => o.t === 'L6'), 'and shows his level');
    // He is NOT a body on the deck: no roster row, no click target.
    const roster = Renderer.crewRoster({ playerShip: player });
    assert(!roster.some(c => c.id === 'hud'),
      'and he never appears among the crew — he is not aboard as a person');
  } finally { Commander.setActive(null); }
});
step('drawHUD — a maxed commander reads full, not empty', () => {
  const Commander = sb.Commander;
  const cap = Commander.fromCrew({ id: 'hud2', name: 'Max', race: 'terra', skills: {} });
  cap.level = Commander.MAX_LEVEL;
  Commander.setActive(cap);
  try {
    assert(Commander.xpProgress(cap) === 1, 'a commander at the ceiling shows a full bar');
    Renderer.drawHUD({ playerShip: player });
  } finally { Commander.setActive(null); }
});

console.log('\n— POWER BAR: CLOAK —');

/** A hull with a powered cloaking module, freed from the engines. */
function cloakShip() {
  const s = new Ship('frigate', true, 80, 120);
  if (!s.addModule('cloaking')) throw new Error('test setup: could not fit a cloaking module');
  s._allocateDefaultPower();
  const cl = s.getSystem('cloaking');
  const eng = s.getSystem('engines');
  s.setPowerAt(s.systems.indexOf(eng), 0);
  s.setPowerAt(s.systems.indexOf(cl), cl.maxPower);
  s.update(0.05);
  sb.makeStartingCrew().forEach(c => s.addCrew(c));
  s.assignStations();
  return { s, cl };
}

step('power bar — CLOAK READY', () => {
  const { s, cl } = cloakShip();
  assert(!cl.isDisabled(), 'test setup: the cloak must be powered');
  const seen = capture(ctx, () => Renderer.drawHUD({ playerShip: s }));
  assert(seen.text.some(o => o.t === 'READY [C]'), 'a powered, off-cooldown cloak must read READY [C]');
});
step('power bar — CLOAKED (countdown ring)', () => {
  const { s, cl } = cloakShip();
  assert(cl.activateCloak(), 'test setup: the cloak must engage');
  const seen = capture(ctx, () => Renderer.drawHUD({ playerShip: s }));
  assert(seen.text.some(o => /^\d+s$/.test(o.t)), 'an active cloak must show its seconds');
  assert(!seen.text.some(o => o.t === 'READY [C]'), 'an active cloak must not also read READY');
});
step('power bar — RECHARGE (cooldown ring)', () => {
  const { s, cl } = cloakShip();
  cl.activateCloak();
  for (let i = 0; i < 200 && cl.cloakActive; i++) s.update(0.05);
  assert(!cl.cloakActive && cl.cloakCd > 0, 'test setup: the cloak must be recharging');
  const seen = capture(ctx, () => Renderer.drawHUD({ playerShip: s }));
  assert(seen.text.some(o => /^\d+s$/.test(o.t)), 'a recharging cloak must show its seconds');
  assert(!seen.text.some(o => o.t === 'READY [C]'), 'a recharging cloak must not read READY');
});
step('power bar — NO PWR', () => {
  const { s, cl } = cloakShip();
  s.setPowerAt(s.systems.indexOf(cl), 0);
  s.update(0.05);
  assert(cl.isDisabled(), 'test setup: the cloak must be unpowered');
  const seen = capture(ctx, () => Renderer.drawHUD({ playerShip: s }));
  assert(seen.text.some(o => o.t === 'NO PWR'), 'an unpowered cloak must read NO PWR');
});
step('power bar — the CLOAK icon FIRES, every other icon TOGGLES', () => {
  const { s, cl } = cloakShip();
  Renderer.drawHUD({ playerShip: s });
  const zones = Renderer.getPowerClickZones();
  const cloakIdx = s.systems.indexOf(cl);
  const fire = zones.filter(z => z.sysActivateIndex !== undefined && !z.label);   // the icon's (update268: the word under it is one too)
  assert(fire.length === 1, `exactly one activate zone expected, got ${fire.length}`);
  assert(zones.filter(z => z.sysActivateIndex === cloakIdx && z.label).length === 1, 'and the word under it fires it too (update268)');
  assert(fire[0].sysActivateIndex === cloakIdx,
    'the activate zone must point at the cloaking module');
  assert(!zones.some(z => z.sysToggleIndex === cloakIdx),
    'the cloak icon must not ALSO be a power toggle — clicking it fires the ability');
  // Every other module icon is a power toggle — except the reactor,
  // which is the bank the pips are drawn from and cannot be switched off.
  const others = s.systems.filter(x => x !== cl && x.type !== 'reactor' && !x.isEmpty?.());
  const missing = others.filter(o => !zones.some(z => z.sysToggleIndex === s.systems.indexOf(o)));
  assert(missing.length === 0,
    `these module icons lost their power toggle: ${missing.map(o => o.type).join(', ')}`);
  assert(!zones.some(z => z.sysToggleIndex === s.systems.findIndex(x => x.type === 'reactor')),
    'the reactor must not be switchable off');
});

console.log('\n— BASE SCREEN —');

/** Open the base screen and switch to a tab through the real button. */
function openTab(tab) {
  BaseScreen.open();
  /* update149: the base opens on the town — every screen is behind a
     building's door, and the door's click zone is what opens it. */
  BaseScreen.draw(ctx);
  const door = BaseScreen._zonesFor('building').find(x => x.arg === tab);
  assert(door, `no building in the town opens ${tab}`);
  BaseScreen._act('building', door.arg);
  // update152: no tab bar — the building IS the screen
  assert(BaseScreen._state().tab === tab,
    `clicking ${tab} opened ${BaseScreen._state().tab} instead`);
  BaseScreen.draw(ctx);
}

['HANGAR', 'ARMOURY', 'CREW', 'MESS', 'SUPPLY', 'MEMORIAL'].forEach(tab => {      // the workshop is closed (update154)
  step(`base tab ${tab} draws (and is the tab that opened)`, () => openTab(tab));
});

step('base HANGAR — empty hangar and empty barracks', () => {
  const b = Base.get();
  const ships = b.ships, barracks = b.barracks;
  b.ships = []; b.barracks = [];
  try { openTab('HANGAR'); } finally { b.ships = ships; b.barracks = barracks; }
});
step('base HANGAR — both lists at EVERY scroll position', () => {
  const b = Base.get();
  const ships = b.ships;
  // Enough hulls that the berth list genuinely scrolls.
  b.ships = ['scout', 'hauler', 'frigate'].map(k => ({ key: k, data: null }));
  try {
    openTab('HANGAR');
    const st = BaseScreen._state();
    const H = BaseScreen.hangarRects();                // the tiles of update154
    const yardMax  = Math.max(0, H.sale.length - st.yardVis);
    const berthMax = Math.max(0, H.berthsAll - st.berthVis);
    for (let y = 0; y <= yardMax; y++) {
      BaseScreen._set({ yardScroll: y });
      BaseScreen.draw(ctx);
      assert(BaseScreen._state().yardScroll === y, `yard scroll ${y} did not stick`);
    }
    for (let k = 0; k <= berthMax; k++) {
      BaseScreen._set({ berthScroll: k });
      BaseScreen.draw(ctx);
      assert(BaseScreen._state().berthScroll === k, `berth scroll ${k} did not stick`);
    }
  } finally { b.ships = ships; }
});
step('base ARMOURY — the crates on a scrolled shelf name the gun you CLICKED (update157)', () => {
  // Stock the shelf, then stand a long rack in for the drawing so the shelves genuinely scroll.
  const keys = Object.keys(sb.WEAPON_DEFS).slice(0, 6);
  keys.forEach(k => Base.storeWeapon(k));
  openTab('ARMOURY');
  const realRack = Base.armoury;
  const long = Array.from({ length: 23 }, (_, i) => keys[i % keys.length]);
  Base.armoury = () => long;
  try {
    BaseScreen.draw(ctx);
    const R = BaseScreen.armouryRects();
    assert(R.rows === 5 && R.visRows === 3, `23 crates and the empty one: five shelves, three on screen (${R.rows})`);
    const top = BaseScreen._zonesFor('crate').map(z => z.arg);
    assert(top[0] === 0 && top.length === 15, 'unscrolled: crates 0..14');
    BaseScreen._act('scrollCrates', 1); BaseScreen.draw(ctx);
    const down = BaseScreen._zonesFor('crate').map(z => z.arg);
    assert(down[0] === 5, `a shelf down, the first crate is gun 5, got ${down[0]}`);
    BaseScreen._act('scrollCrates', 99); BaseScreen.draw(ctx);
    const end = BaseScreen._zonesFor('crate').map(z => z.arg);
    assert(end[0] === 10 && Math.max(...end) === 22, `and it stops at the last shelf (${end[0]}..${Math.max(...end)})`);
    BaseScreen._act('crate', 17); BaseScreen.draw(ctx);
    assert(BaseScreen._zonesFor('sellGun')[0]?.arg === 17, 'the card sells the gun its crate named');
    BaseScreen._act('scrollCrates', -99);
  } finally { Base.armoury = realRack; }
});
step('base CREW — HP bars, rank insignia and plague markers in the barracks', () => {
  const b = Base.get();
  const barracks = b.barracks;
  // These are RECORDS out of the save, not live CrewMember instances —
  // that is exactly why the card has to read hp/maxHp defensively.
  b.barracks = [
    // Two masteries: rank 6, a Sergeant.
    { id: 'c1', name: 'Vega', race: 'terra',    hp: 22,  maxHp: 100,
      skills: { weapons: { level: 3 }, repair: { level: 3 } } },
    { id: 'c2', name: 'Rho',  race: 'aquarius', hp: 100, maxHp: 100, infected: true },
    { id: 'c3', name: 'Old',  race: 'terra' },   // a pre-update39 record: no hp fields at all
  ];
  try {
    openTab('CREW');
    const seen = capture(ctx, () => BaseScreen.draw(ctx));
    const labels = seen.text.map(o => o.t).join('|');
    assert(labels.includes('WOUNDED'), 'a crew member under 30% hp must read WOUNDED');
    // update96: no star — every rank wears its own insignia instead.
    assert(!/★/.test(labels), 'the old star must be gone from the card');
    assert(/Sergeant · 6/.test(labels), 'and the card names the rank the insignia stands for');
    assert(!/NaN/.test(labels),
      'an old save without hp fields must not print NaN — this was the update39 bug');
    assert(labels.includes('22/100'), 'the card must print the raw hp numbers');
    // update155: every man's file, in turn — Rho's is the one that reads 100/100
    ['c1', 'c2', 'c3'].forEach(id => { BaseScreen._act('bunk', id); BaseScreen.draw(ctx); });
    BaseScreen._act('bunk', 'c2');
    assert(capture(ctx, () => BaseScreen.draw(ctx)).text.some(o => o.t === '100/100'), 'his file prints them too');
  } finally { b.barracks = barracks; }
});
step('base MESS — one berth and two animal pens from day one', () => {
  const b = Base.get();
  const caps = b.commanders;
  b.commanders = [];
  try {
    openTab('MESS');
    const seen = capture(ctx, () => BaseScreen.draw(ctx));
    const labels = seen.text.map(o => o.t).join('|');
    /* update156: the commanders' office and the pen */
    assert(/THE COMMANDERS' OFFICE  0\/1/.test(labels), 'the office stands with one desk without being bought');
    assert(/empty chair/.test(labels), 'its one chair is drawn');
    assert(/THE PEN  0\/2/.test(labels), 'and two empty baskets for animals');
    assert(BaseScreen._zonesFor('buyMess').length === 0,
      'the mess carries NO build button of its own — the cook builds desks and pens (update154)');
  } finally { b.commanders = caps; }
});
step('base MESS — a cat in a pen, pickable, with its hunger showing', () => {
  const b = Base.get();
  const kept = b.pets;
  b.pets = [
    { id: 'p1', name: 'Sputnik', race: 'cat_black',  catKind: 'black',  hp: 26, maxHp: 26, hunger: 90 },
    { id: 'p2', name: 'Pyza',    race: 'cat_ginger', catKind: 'ginger', hp: 9,  maxHp: 22, hunger: 6 },
  ];
  try {
    openTab('MESS');
    const seen = capture(ctx, () => BaseScreen.draw(ctx));
    const labels = seen.text.map(o => o.t).join('|');
    assert(/THE PEN  2\/2/.test(labels), 'both baskets read as full');
    assert(labels.includes('Sputni') && labels.includes('Pyza'), 'both animals are named');
    const zones = BaseScreen._zonesFor('pickPet').map(z => z.arg);
    assert(zones.includes('p1') && zones.includes('p2'), 'both are clickable');
    BaseScreen._act('pickPet', 'p2');
    assert(BaseScreen._state().petId === 'p2', 'clicking one sends it on the contract');
    BaseScreen._act('pickPet', 'p2');
    assert(BaseScreen._state().petId === null, 'and clicking again leaves it at home');
    assert(!/NaN/.test(labels), 'no NaN on the pens');
  } finally { b.pets = kept; }
});
step('cat sprite renders (and is not a recoloured rat)', () => {
  const cat = sb.makeCat('black', 'Mruk');
  assert(cat.isPet && cat.isPet, 'a cat is a beast and a pet');
  player.addCrew(cat);
  cat.x = player.rooms[0].cx; cat.y = player.floorWalkY(0);
  ['idle', 'walk', 'fight'].forEach(state => {
    const a = Animation.catAnim(state, '#3a3a42');
    assert(a, `catAnim('${state}') must return an animation`);
  });
  cat.draw(ctx, player);
  player.crew = player.crew.filter(c => c !== cat);
});
step('base MEMORIAL — a cat gets its own marker, ranked on what it caught', () => {
  const raw = Save.getRaw();
  const g = raw.graveyard;
  raw.graveyard = [
    { name: 'Sputnik', race: 'cat_black', kills: 0,  battles: 0, wins: 0, escapes: 0, skills: {}, buried: true },
    { name: 'Mruk',    race: 'cat_black', kills: 20, battles: 0, wins: 0, escapes: 0, skills: {}, buried: true },
    { name: 'Vega',    race: 'terra',     kills: 0,  battles: 0, wins: 0, escapes: 0, skills: {}, buried: true },
  ];
  try {
    openTab('MEMORIAL');
    const graves = BaseScreen._graves();
    assert(graves.length === 3, 'all three are on the hill');
    const t = Object.fromEntries(graves.map(x => [x.name, x.tier]));
    assert(t.Mruk !== t.Sputnik,
      `a cat that cleared twenty rats outranks one that caught none (${t.Sputnik} vs ${t.Mruk})`);
    assert(t.Sputnik !== t.Vega, 'and a cat never wears a crewman\'s marker');
    Input.mouse.x = graves[0].x + graves[0].w / 2;
    Input.mouse.y = graves[0].y + graves[0].h / 2;
    BaseScreen.draw(ctx);
    Input.mouse.x = -100; Input.mouse.y = -100;
  } finally { raw.graveyard = g; }
});
step('base rooms (update154) — every building offers its own upgrade, greyed out when poor, a question when rich', () => {
  const R = BaseScreen.ROOM_UPGRADES;
  const cc = Base.cc();
  if (cc) Save.spendScrapBank(cc);
  Object.keys(R).forEach(tab => {
    openTab(tab);
    assert(BaseScreen._zonesFor('upgradeAsk').length === 0, `${tab}: a poor base has nothing to press`);
  });
  Save.addScrapBank(5000);
  Object.keys(R).forEach(tab => {
    openTab(tab);
    const got = BaseScreen._zonesFor('upgradeAsk').map(z => z.arg);
    R[tab].forEach(k => assert(got.includes(k), `${tab}: ${k} has its button (got ${got.join(', ')})`));
    BaseScreen._act('upgradeAsk', R[tab][0]);
    assert(BaseScreen._state().confirm?.act === 'upgrade', `${tab}: it asks first`);
    BaseScreen.draw(ctx);
    BaseScreen._act('confirmNo');
  });
});
step('base MESS — berths, a commander at level 1 and one at the cap', () => {
  const b = Base.get();
  const lvl = b.messLvl, caps = b.commanders, bar = b.barracks;
  b.messLvl = 3;
  b.commanders = [
    { id: 'k1', name: 'Voss',  race: 'aquarius', level: 1, xp: 10,  karma: 50, chips: [], away: false },
    { id: 'k2', name: 'Rhen',  race: 'phoenix',  level: 8, xp: 0,   karma: 12, chips: [], away: true  },
  ];
  b.barracks = [
    { id: 'p1', name: 'Ace', race: 'terra', hp: 90, maxHp: 100,
      skills: { repair: { level: 3, xp: 0 }, engines: { level: 1, xp: 0 } } },
  ];
  try {
    openTab('MESS');
    const seen = capture(ctx, () => BaseScreen.draw(ctx));
    const labels = seen.text.map(o => o.t).join('|');
    assert(labels.includes('Voss') && labels.includes('Rhen'), 'both commanders are listed');
    assert(/ON CONTRACT/.test(labels), 'a commander who is away says so instead of offering to fly');
    assert(/empty chair/.test(labels), 'the third, unused chair is drawn');
    assert(labels.includes('Ace'), 'a promotable veteran is offered');
    /* update52a replaced "you lose:" with the sharper claim: which
       skills are FULLY mastered, since only those become
       specialisations. Ace has repair at 3/3 and engines at 1/3. */
    assert(/specialisations \(3\/3\): Repair/.test(labels),
      `the card names his mastered skills: ${labels.slice(0, 500)}`);
    assert(!/Engines/.test(labels.split('specialisations')[1] || ''),
      'and does NOT count the one he has only started');
    assert(!/NaN/.test(labels), 'no NaN anywhere on the mess screen');
    // A commander can be picked for the launch through his own button.
    const z = BaseScreen._zonesFor('pickCommander').find(q => q.arg === 'k1');
    assert(z, 'the commander who is home has a FLY HIM button');
    assert(BaseScreen._state().commanderId === 'k1',
      'with exactly one commander at home he is already the one flying — '
      + 'nobody should have to remember to tick a box that has one option');
    BaseScreen._act('pickCommander', 'k1');
    assert(BaseScreen._state().commanderId === null, 'pressing it stands him down');
    BaseScreen._act('pickCommander', 'k1');
    assert(BaseScreen._state().commanderId === 'k1', 'and pressing it again puts him back');
    BaseScreen.draw(ctx);
    assert(!BaseScreen._zonesFor('pickCommander').some(q => q.arg === 'k2'),
      'the one already on contract cannot be picked');
  } finally { b.messLvl = lvl; b.commanders = caps; b.barracks = bar; }
});
step('base SUPPLY — the shelf renders as one grid', () => {
  openTab('SUPPLY');
  const grid = Base.warehouseGrid();
  assert(grid, 'SUPPLY must have a shelf grid to draw');
  BaseScreen.draw(ctx);
});
step('base SUPPLY — FOUR stock lines, and the last one is on the card', () => {
  openTab('SUPPLY');
  const seen = capture(ctx, () => BaseScreen.draw(ctx));
  const labels = seen.text.map(o => o.t).join('|');
  assert(/RATIONS — \d+ CC/.test(labels), `rations are on sale: ${labels.slice(0, 400)}`);
  /* THE FOURTH LINE USED TO FALL OFF THE BOTTOM. The shop card is
     ph-70 tall and the old pitch of 50 put the rations' buttons 36
     pixels past its edge — drawn, clickable, and invisible. */
  const buys = BaseScreen._zonesFor('buy');
  assert(buys.length >= 5 && BaseScreen._zonesFor('buyQty').length >= 5, `every stock line has its BUY and its + / − (update208) (${buys.length})`);
  const kinds = new Set(buys.map(z => z.arg[0]));
  assert(kinds.has('food'), 'including rations');
  /* Against the CARD, not the panel. The first version of this check
     measured against the panel (py+ph = 524) and the old pitch put
     the last button at exactly 524 — inside the panel, well outside
     the card it is supposed to be drawn in, and the check passed on
     the broken build. The card is py+34 tall by ph-70. */
  /* update159: the card is the counter (`supplyRects().card`); every button
     inside it, and above PACK THE HOLD. */
  const SR = BaseScreen.supplyRects(), cardBottom = SR.card.y + SR.card.h;   // PACK THE HOLD moved under her hold (update211)
  buys.forEach(z => assert(z.x >= SR.card.x && z.x + z.w <= SR.card.x + SR.card.w && z.y + z.h <= cardBottom,
    `a BUY button for ${z.arg[0]} runs ${Math.round(z.y + z.h - cardBottom)}px past the shop card`));
  /* NO LABEL UNDER A BUTTON (update141, the screenshot of 20.10): MISSILES,
     SURVEY PROBE and RATIONS were drawn under the BUY buttons of the line
     above. A label's text box (its baseline and 9 px above) touches no
     button of any line. */
  const items = seen.text.filter(o => /^(He2 100 L|AIR 100 L|MISSILES|SURVEY PROBE|RATIONS) — \d+ CC/.test(o.t));   // 100 L since update333
  assert(items.length === 5, `five stock labels, air too (update208) (${items.length})`);
  items.forEach(o => buys.forEach(z => {
    const w = o.t.length * 6;
    const hit = o.x < z.x + z.w && o.x + w > z.x && o.y - 9 < z.y + z.h && o.y > z.y;
    assert(!hit, `"${o.t}" is drawn under a ${z.arg[0]} button`);
  }));
});
step('update162 — a passenger: his card and his sheet at DISPATCH, waiting at the gangway; his chip in every state and his tip', () => {
  const b = Base.get(), keep = b.jobs;
  const V = (o) => ({ id: `v${Math.random()}`, kind: 'vip', client: 'Dr. Ilse Marrow', race: 'aquarius', crates: 0, port: 'any', sector: 1, pay: 210, fine: 210, taken: false, ...o });
  try {
    b.jobs = [V({ taken: true }), V({ client: 'Envoy Teodor Kask', port: 'science', sector: 2 }), V({ client: 'Prof. Aldo Brin', taken: true })];
    openTab('DISPATCH');
    for (let i = 0; i < 3; i++) { BaseScreen._act('jobPick', i); BaseScreen.draw(ctx); }
    if (Save.getRun()) {
      const ship = new sb.Ship('scout', true, 0, 0);
      ['aboard', 'delivered', 'failed'].forEach((st, i) => {
        const j = V({ id: `vt${i}`, state: st });
        Save.updateRun({ jobs: [j] });
        const man = new sb.CrewMember({ name: j.client, race: j.race, isPlayer: true, isPassenger: true, jobId: j.id });
        ship.crew.push(man);
        [100, 30, 0].forEach(hp => { man.hp = hp; man.dead = hp === 0; Renderer.drawHUD({ playerShip: ship });
          Renderer.jobChipRects().forEach(c => { sb.Input.mouse.x = c.x + 2; sb.Input.mouse.y = c.y + 2; Renderer.drawJobTip(ctx); }); });
        ship.crew = ship.crew.filter(c => c !== man);
      });
      sb.Input.mouse.x = sb.Input.mouse.y = -99;
      Save.updateRun({ jobs: [] });
    }
  } finally { b.jobs = keep; }
});
step('update161 — DISPATCH: no offers, three, some taken, every sheet; the JOBS line in every state, and its tip', () => {
  const b = Base.get(), keep = b.jobs;
  const J = (o) => ({ id: `j${Math.random()}`, kind: 'cargo', client: 'Halden Assay Co.', crates: 2, port: 'science', sector: 2, pay: 140, fine: 70, taken: false, ...o });
  try {
    b.jobs = []; openTab('DISPATCH'); BaseScreen.draw(ctx);
    b.jobs = [J({ taken: true }), J({ port: 'any', sector: 1, crates: 1 }), J({ crates: 3, taken: true })];
    for (let i = 0; i < 3; i++) { BaseScreen._act('jobPick', i); BaseScreen.draw(ctx); }
    const run = Save.getRun();
    if (run) {
      Save.updateRun({ jobs: ['aboard', 'delivered', 'failed'].map((st, i) => ({ ...J({ id: `jt${i}` }), state: st, why: 'a crate was lost' })) });
      const ship = new sb.Ship('scout', true, 0, 0);
      Renderer.drawHUD({ playerShip: ship });
      Renderer.jobChipRects().forEach(c => { sb.Input.mouse.x = c.x + 2; sb.Input.mouse.y = c.y + 2; Renderer.drawJobTip(ctx); });
      sb.Input.mouse.x = sb.Input.mouse.y = -99;
      Save.updateRun({ jobs: [] });
    }
  } finally { b.jobs = keep; }
});
step('update160 — the marshal\'s office: an empty board, a full one, hunts, men in the cells pacing; a poster in every state; a hunt\'s chip and its poster', () => {
  const keepW = Save.wanted().map(w => ({ ...w })), b = Base.get(), keepHold = b.holding;
  try {
    Save.wanted().forEach(w => Save.deliverWanted(w.id, 0));
    openTab('WANTED'); BaseScreen.draw(ctx);                                  // empty board
    while (Save.wanted().length < Save.WANTED_MAX) Save.addWanted(3);
    Save.markSighted(Save.wanted()[0].id);
    Save.huntWanted(Save.wanted()[0].id); Save.huntWanted(Save.wanted()[1].id);
    for (let n = 0; n <= 4; n++) {
      b.holding = Array.from({ length: n }, (_, i) => ({ name: `Held ${i}`, race: 'terra' }));
      for (let k = 0; k < Save.WANTED_MAX; k++) { BaseScreen._act('poster', k); BaseScreen.update(0.4); BaseScreen.draw(ctx); }
    }
    Save.wanted().forEach(w => Renderer.drawWantedPoster(ctx, w, 10, 10));
    const chips = Renderer.huntChipRects();
    assert(chips.length === 2, `two hunts, two chips (${chips.length})`);
    sb.Input.mouse.x = chips[1].x + 3; sb.Input.mouse.y = chips[1].y + 3;
    assert(Renderer.drawHuntTip(ctx, null) === chips[1].w.id, 'the chip under the pointer shows its poster');
    sb.Input.mouse.x = sb.Input.mouse.y = -99;
  } finally {
    Save.hunts().forEach(w => Save.dropHunt(w.id));
    Save.wanted().forEach(w => Save.deliverWanted(w.id, 0));
    keepW.forEach(w => { const n = Save.addWanted(1); if (n) Object.assign(n, w); });
    b.holding = keepHold;
  }
});
step('update159 — the warehouse rack: empty, full, a thing on the counter, every moment of a forklift run, a long rack', () => {
  const b = Base.get(), keptStore = b.store, keptLvl = b.warehouseLvl;
  try {
    Base.earn(5000);
    openTab('SUPPLY');
    const g = Base.warehouseGrid(); g.items = []; Base.commitWarehouse(g);
    BaseScreen.draw(ctx);                                            // empty
    const f = Base.warehouseGrid(); f.addStack('ration_pack', 500); Base.commitWarehouse(f);
    BaseScreen.draw(ctx);                                            // full
    const it = Base.warehouseGrid().items[0];
    BaseScreen._act('shelfPick', `${it.x},${it.y}`); BaseScreen.draw(ctx);
    const e = Base.warehouseGrid(); e.items = e.items.slice(0, 10); Base.commitWarehouse(e);
    BaseScreen._act('buy', ['fuel', 5]); BaseScreen._act('buy', ['missiles', 5]);
    assert(BaseScreen.liftRuns().length >= 1, 'a purchase gives the forklift a run');
    for (let i = 0; i < 80; i++) { BaseScreen.update(BaseScreen.LIFT.RUN / 40); BaseScreen.draw(ctx); }
    Base.get().warehouseLvl = 20; BaseScreen._act('rackScroll', 5); BaseScreen.draw(ctx);
  } finally { b.store = keptStore; b.warehouseLvl = keptLvl; }
});
step('base MESS — anyone can be promoted, and the card says what it buys', () => {
  const { Commander, CrewMember } = sb;
  const b = Base.get();
  const keptCaps = b.commanders, keptMess = b.messLvl, keptBar = b.barracks;
  b.commanders = []; b.messLvl = 1; b.barracks = [];
  try {
    /* update51 deleted the update49a test bench. This is the road the
       PLAYER walks instead — and it has to work, because it is now the
       only way a commander exists at all. */
    const green = new CrewMember({ isPlayer: true, race: 'terra', name: 'Zielony' });
    Base.addCrew(green.serialise());
    Base.earn(1000);
    openTab('MESS');
    const seen = capture(ctx, () => BaseScreen.draw(ctx));
    const labels = seen.text.map(o => o.t).join('|');
    assert(/PROMOTE — 80 CC/.test(labels),
      `a Recruit is offered at the 80 CC floor: ${labels.slice(0, 500)}`);
    assert(/commander level 1 · 1\/25 tablet cells/.test(labels),
      `and the card says exactly what that buys: ${labels.slice(0, 500)}`);

    const z = BaseScreen._zonesFor('promote');
    assert(z.length === 1, 'and the button is clickable');
    BaseScreen._act('promote', z[0].arg);
    assert(Base.commanders().length === 1, 'pressing it seats a commander');
    const cap = Base.commanders()[0];
    assert(cap.level === 1, `who arrives at his own rank (${cap.level})`);

    // With a commander in the mess the card must now offer his board.
    const seen2 = capture(ctx, () => BaseScreen.draw(ctx));
    /* He is owed a pick for his level, so the card offers THAT before
       the board — an unspent level is a bonus the crew are not getting. */
    assert(seen2.text.some(o => /LEVEL UP \(1\)/.test(o.t)),
      'and the card offers the level he has not spent yet');
    /* update52a: the berth card is a summary now — the cells, the
       karma and the board live in his FILE, one click away. What the
       card must still say is that a level is unspent. */
    assert(seen2.text.some(o => /(his|the) file/.test(o.t)),
      'and points at the file for everything else (update156: the office says "click a commander: his file")');
  } finally { b.commanders = keptCaps; b.messLvl = keptMess; b.barracks = keptBar; }
});
step('CPU board — an unopened cell wears the level that opens it', () => {
  const { Chips, Commander, LootScreen } = sb;
  const b = Base.get();
  const keptCaps = b.commanders, keptMess = b.messLvl;
  b.messLvl = 1;
  /* A level 3 commander: three cells open, twenty-two shut. Each shut
     one has to say WHEN it opens, or twenty-five cells opening one at
     a time is unreadable. */
  const cap = Commander.fromCrew({ id: 'k7', name: 'Prob', race: 'terra', skills: {} });
  cap.level = 3; cap.karma = 50;
  b.commanders = [cap];
  try {
    assert(Chips.cellsFor(3) === 3, 'test setup: three cells open');
    T._openCpuBoard('k7');
    const seen = capture(ctx, () => LootScreen.draw(ctx));
    const labels = seen.text.map(o => o.t);
    assert(labels.includes('4') && labels.includes('25'),
      `every shut cell is stamped with its own level: ${labels.join('|').slice(0, 300)}`);
    assert(!labels.includes('3'),
      'and an OPEN cell carries no number — only the shut ones do');
    assert(seen.text.some(o => /3\/25 cells open/.test(o.t)),
      'and the board says how far he has got');
    assert(seen.text.some(o => /level 4/.test(o.t)),
      'and what the very next level buys');
    LootScreen.update(0.016);
  } finally { b.commanders = keptCaps; b.messLvl = keptMess; }
});
step('CPU board — an unlit cell and the karma wall do not share a colour', () => {
  const { Chips, Commander, LootScreen } = sb;
  const b = Base.get();
  const keptCaps = b.commanders, keptMess = b.messLvl;
  b.messLvl = 1;
  const cap = Commander.fromCrew({ id: 'k8', name: 'Prob2', race: 'terra', skills: {} });
  cap.level = 12; cap.karma = 50;      // wall in column 3, cells 13+ unlit
  b.commanders = [cap];
  try {
    T._openCpuBoard('k8');
    const seen = captureStyled(ctx, () => LootScreen.draw(ctx));
    const fills = new Set(seen.fills);
    assert(fills.has('rgba(26,28,34,0.95)'),
      'an unlit cell is stone — it opens by itself if he keeps flying');
    assert(fills.has('rgba(40,26,20,0.9)'),
      'the karma wall is orange — it opens only by changing the man');
    LootScreen.update(0.016);
  } finally { b.commanders = keptCaps; b.messLvl = keptMess; }
});
step('base MESS — a better hand costs more, and the card quotes HIM', () => {
  const { CrewMember } = sb;
  const b = Base.get();
  const keptCaps = b.commanders, keptMess = b.messLvl, keptBar = b.barracks;
  b.commanders = []; b.messLvl = 1; b.barracks = [];
  try {
    const gold = new CrewMember({ isPlayer: true, race: 'terra', name: 'Złoty' });
    ['weapons', 'piloting', 'engines'].forEach(k => { gold.skills[k].level = 3; });
    Base.addCrew(gold.serialise());
    Base.earn(2000);
    openTab('MESS');
    const seen = capture(ctx, () => BaseScreen.draw(ctx));
    const labels = seen.text.map(o => o.t).join('|');
    assert(/PROMOTE — 410 CC/.test(labels),
      `a rank 9 hand is quoted at his own price, not the floor: ${labels.slice(0, 500)}`);
    assert(/commander level 9 · 9\/25 tablet cells · 9 level-up picks/.test(labels),
      `and the card says the nine levels that buys: ${labels.slice(0, 500)}`);
  } finally { b.commanders = keptCaps; b.messLvl = keptMess; b.barracks = keptBar; }
});
step('combat HUD — every order is in one panel, and a spent one looks spent', () => {
  const { Commander, Renderer, Input } = sb;
  const keptCap = T.commander;
  try {
    Commander.resetOrders();
    const cap = Commander.fromCrew({ id: 'ord', name: 'Boss', race: 'terra',
      skills: { piloting: { level: 3 }, weapons: { level: 3 }, combat: { level: 3 } } });
    cap.level = 12;
    // Every order costs knowledge (update98): twelve levels into the pool.
    for (let i = 0; i < 12; i++) Commander.spendPoint(cap, 'knowledge');
    Commander.setActive(cap); T.commander = cap;

    Input.mouse.x = -50; Input.mouse.y = -50;      // nothing hovered
    const live = captureStyled(ctx, () =>
      Renderer.drawHUD({ playerShip: T.playerShip, enemyShip: T.enemyShip }));
    const labels = live.text.map(o => o.t).join('|');
    assert(/ORDERS/.test(labels), 'the panel is titled ORDERS');
    assert(/KNOWLEDGE/.test(labels) && /70\/70/.test(labels),
      'the commander bar shows his knowledge pool (update98)');

    /* THE WHOLE POINT OF update53: one column, not two places — for
       the routine orders. The specials are on the commander bar. */
    const R = Renderer.orderRects();
    const all = [R.crewSave, R.doorsOpen, R.board, R.recall, R.retreat];
    /* update223: the one place is the console's MFD (its ORDERS page) */
    const MB = sb.ShipConsole.mfd().body;
    assert(all.every(r => r.x >= MB.x && r.x + r.w <= MB.x + MB.w && r.y >= MB.y && r.y + r.h <= MB.y + MB.h), 'every routine order is in the one place — the MFD');
    const CB = Renderer.commanderBarRects();
    assert(CB.specials.length === 3, 'and his three specials are on the bar');
    assert(CB.specials.every(r => r.y >= CB.bar.y && r.y + r.h <= CB.bar.y + CB.bar.h),
      'inside it');

    /* A SPENT ORDER IS STRUCK THROUGH AND GREY. Grey alone reads as
       "not yet", and this one is not coming back until the next fight. */
    const glyph = (cap2, key) => {
      const g = Renderer.commanderBarRects().specials.find(s => s.key === key);
      /* update308: a flat button has its glyph on the left */
      const gx = g.flat ? g.x + 9 : g.x + g.w / 2, gy = g.flat ? g.y + g.h / 2 + 4 : g.y + g.h / 2 + 3;
      return cap2.text.find(o => Math.abs(o.x - gx) < 2 && Math.abs(o.y - gy) < 2);
    };
    assert(glyph(live, 'weapons').fill === '#4dd8c0',
      'an order he can give is drawn live');

    Commander.giveOrder('weapons');
    const after = captureStyled(ctx, () =>
      Renderer.drawHUD({ playerShip: T.playerShip, enemyShip: T.enemyShip }));
    assert(Commander.orderUsed('weapons'), 'test setup: it is spent');
    assert(glyph(after, 'weapons').fill === '#3a4560',
      `a spent one goes grey (${glyph(after, 'weapons').fill})`);
    assert(after.strokes.includes('#5a6478'),
      'and is struck through — grey alone reads as "not yet"');
    assert(!live.strokes.includes('#5a6478'),
      'which an unspent one is not');

    /* A RUNNING ORDER IS LIT. */
    Commander.giveOrder('piloting');
    assert(Commander.orderLeft('evasion') > 0, 'test setup: one is running');
    const running = captureStyled(ctx, () =>
      Renderer.drawHUD({ playerShip: T.playerShip, enemyShip: T.enemyShip }));
    assert(running.fills.includes('rgba(77,216,192,0.22)'),
      'a running order is filled, not just outlined');

    /* HOVERING ONE EXPLAINS IT — eight glyphs are eight riddles
       otherwise. */
    /* Ask for the rects AGAIN — the panel hangs under a crew list and
       the layout is only settled by the last draw, so a rectangle
       cached before three redraws is not the one on screen. */
    const sp = Renderer.commanderBarRects().specials.find(s => s.key === 'combat');
    Input.mouse.x = sp.x + 2; Input.mouse.y = sp.y + 2;
    const hov = capture(ctx, () =>
      Renderer.drawHUD({ playerShip: T.playerShip, enemyShip: T.enemyShip }));
    const hl = hov.text.map(o => o.t).join('|');
    assert(/BATTLE FURY/.test(hl), `hovering names the order: ${hl.slice(0, 200)}`);
    assert(/melee/.test(hl), 'and says what it does');
    Input.mouse.x = -50; Input.mouse.y = -50;
  } finally {
    T.commander = keptCap;
    Commander.setActive(keptCap || null);
    Commander.resetOrders();
  }
});
step('base MESS — a cat can be adopted, and the button dies with the purse', () => {
  const b = Base.get();
  const kept = b.pets;
  b.pets = [];
  try {
    Base.earn(1000);
    openTab('MESS');
    let seen = capture(ctx, () => BaseScreen.draw(ctx));
    assert(seen.text.some(o => /ADOPT A CAT/.test(o.t)), 'the pens offer a cat');
    assert(BaseScreen._zonesFor('adoptCat').length === 1, 'and it is clickable');
    BaseScreen._act('adoptCat');
    assert(Base.pets().length === 1, 'clicking it puts a cat in a pen');
    // Fill the pens: the button must go dead rather than overfill them.
    while (Base.pets().length < Base.petCap() && Base.adoptCat().ok) { /* fill */ }
    seen = capture(ctx, () => BaseScreen.draw(ctx));
    assert(BaseScreen._zonesFor('adoptCat').length === 0,
      'with every pen full the button is dead');
  } finally { b.pets = kept; }
});
step('crew hover panel — air, food, and a cat with ONE skill', () => {
  const man = player.crew.find(c => !c.isPet);
  assert(man, 'the smoke ship must have a crewman to hover');
  man.hunger = 30; man.air = man.airMax() / 2;
  let seen = capture(ctx, () => UI._skillPanel(ctx, man));
  let labels = seen.text.map(o => o.t);
  assert(labels.includes('AIR'), `the panel shows an air bar: ${labels.join('|')}`);
  assert(labels.includes('FOOD'), 'and a food bar');
  assert(labels.some(t => /^\d+s \/ \d+s$/.test(t)),
    `air is in SECONDS, which is what a decision is made on: ${labels.join('|')}`);

  const cat = sb.makeCat('black', 'Mruk');
  seen = capture(ctx, () => UI._skillPanel(ctx, cat));
  labels = seen.text.map(o => o.t);
  assert(labels.includes('Combat'), 'a cat is rated for combat');
  ['Piloting', 'Shields', 'Breach Rep', 'Repair'].forEach(s =>
    assert(!labels.includes(s), `and NOT for ${s} — it cannot man a console`));
  assert(labels.includes('AIR') && labels.includes('FOOD'),
    'but it breathes and it eats like everything else aboard');

  /* AND EVERYTHING IN IT IS INSIDE IT.
     The box height was a hard-coded 210 that exactly fitted eight
     skill rows and nothing else, so the two new bars pushed the last
     two skills out through the bottom border. Catch the box the panel
     draws for itself and check every row against it. */
  [man, cat].forEach((who) => {
    const boxes = [];
    const realRR = ctx.roundRect;
    ctx.roundRect = (x, y, w, h) => { boxes.push({ x, y, w, h }); };
    let drawn;
    try { drawn = capture(ctx, () => UI._skillPanel(ctx, who)); }
    finally { ctx.roundRect = realRR; }
    assert(boxes.length >= 1, 'the panel draws its own box');
    const box = boxes[0];
    const rows = drawn.text.concat(drawn.rects.map(r => ({ t: 'bar', x: r.x, y: r.y + r.h })));
    rows.forEach(r => assert(r.y <= box.y + box.h,
      `${who.name}: "${r.t}" is drawn ${Math.round(r.y - box.y - box.h)}px below the panel`));
  });
});
step('base MEMORIAL — an empty hill', () => {
  const raw = Save.getRaw();
  const g = raw.graveyard;
  raw.graveyard = [];
  try {
    openTab('MEMORIAL');
    assert(BaseScreen._graves().length === 0, 'an empty graveyard must place no markers');
  } finally { raw.graveyard = g; }
});
step('base MEMORIAL — a full hill, all four marker tiers, hovered epitaph', () => {
  const raw = Save.getRaw();
  const g = raw.graveyard;
  /* `buried: true` on all four — since update74 the hill plants a
     marker only for a body that was carried home, and this scene is
     about what the four MARKER TIERS look like. */
  raw.graveyard = [
    // One per tier: score 0 / 5 / 12 / 57  →  cross / slab / obelisk / monument
    { name: 'Rook',  race: 'terra',    cause: 'suffocation', sector: 1, battles: 0,  wins: 0,  escapes: 0, kills: 0,  skills: {}, buried: true },
    { name: 'Vela',  race: 'pegasus',  cause: 'fire',        sector: 2, battles: 2,  wins: 1,  escapes: 1, kills: 0,  skills: {}, buried: true },
    { name: 'Ibis',  race: 'aquarius', cause: 'melee',       sector: 2, battles: 3,  wins: 1,  escapes: 1, kills: 2,  skills: {}, buried: true },
    { name: 'Horus', race: 'phoenix',  cause: 'melee',       sector: 3, battles: 22, wins: 18, escapes: 3, kills: 19, skills: { combat: { level: 3 } }, buried: true },
  ];
  try {
    openTab('MEMORIAL');
    const graves = BaseScreen._graves();
    assert(graves.length === 4, `four fallen, four markers — got ${graves.length}`);
    const tiers = new Set(graves.map(x => x.tier));
    assert(tiers.size === 4,
      `a hill where every marker is the same says nothing about who lies under it (tiers: ${[...tiers].join(',')})`);
    const best = graves.reduce((a, b2) => (b2.score > a.score ? b2 : a));
    assert(best.name === 'Horus', 'the highest hero score must belong to the veteran');
    // Hover the first marker — the epitaph card is a separate draw path.
    Input.mouse.x = graves[0].x + graves[0].w / 2;
    Input.mouse.y = graves[0].y + graves[0].h / 2;
    BaseScreen.draw(ctx);
    Input.mouse.x = -100; Input.mouse.y = -100;
  } finally { raw.graveyard = g; }
});

step('base MEMORIAL — an NN stake for one of theirs, unlike any of ours (update93a)', () => {
  const raw = Save.getRaw();
  const g = raw.graveyard;
  raw.graveyard = [
    { name: 'Rook', race: 'terra', sector: 1, battles: 0, wins: 0, escapes: 0, kills: 0, skills: {}, buried: true },
    { name: 'NN', enemy: true, race: 'hostile', sector: 2, battles: 0, wins: 0, escapes: 0, kills: 0, skills: {}, buried: true },
  ];
  try {
    openTab('MEMORIAL');
    const graves = BaseScreen._graves();
    assert(graves.length === 2, `both on the hill (${graves.length})`);
    const seen = captureStyled(ctx, () => BaseScreen.draw(ctx));
    const nn = seen.text.find(o => o.t === 'NN');
    assert(nn && nn.fill === '#ff4444', `NN burnt into a red board (${nn && nn.fill})`);
    assert(seen.text.some(o => /^1 brought home and buried/.test(o.t)) && seen.text.some(o => /^1 of theirs, no name/.test(o.t)),
      'the heading counts ours and theirs apart');
    const stake = graves.find(x => x.name === 'NN');
    Input.mouse.x = stake.x + stake.w / 2; Input.mouse.y = stake.y + stake.h / 2;
    const card = capture(ctx, () => BaseScreen.draw(ctx));
    assert(card.text.some(o => o.t === 'NN — ENEMY') && card.text.some(o => o.t === 'buried without a name'),
      'his card: no name, no record');
    Input.mouse.x = -100; Input.mouse.y = -100;
  } finally { raw.graveyard = g; }
});

console.log('\n— COMBAT SCREEN (6 variants) —');

/* The update19 crash lived in exactly one of these branches: a `const W`
   declared inside a button block and read outside it. Each variant walks
   a different set of blocks, so all six have to be drawn. */

step('_drawCombat — no selection', () => {
  UI.deselectCrew();
  T.boardingParty = null; T.enemyParty = null;
  T._drawCombat(ctx);
});
step('_drawCombat — BOARD armed (live selection)', () => {
  const c = player.crew.find(x => x.isPlayer && x.alive);
  UI.selectCrew(c);
  assert(UI.getSelectedCrewAll().some(x => x.alive), 'test setup: something must be selected');
  T._drawCombat(ctx);
});
step('_drawCombat — enemy is running (escape bar + pulsing marker)', () => {
  CombatManager.enemyEscapeActive = true;
  CombatManager._enemyEscapeT = 3;
  try {
    assert(CombatManager.enemyEscapeProgress > 0, 'test setup: the escape must be under way');
    T._drawCombat(ctx);
  } finally {
    CombatManager.enemyEscapeActive = false;
    CombatManager._enemyEscapeT = 0;
  }
});
step('_drawCombat — boarding party in flight', () => {
  const rider = new CrewMember({ race: 'pegasus' });   // no suffocation mid-flight
  player.addCrew(rider);
  const party = T._makeParty(player, enemy, [rider]);
  assert(party, 'test setup: _makeParty must find an airlock route');
  party.members.forEach(m => {
    m.phase = 'fly';
    m.x = (player.worldX + enemy.worldX) / 2;
    m.y = party.entryDoor.y;
    m.c.x = m.x; m.c.y = m.y;
  });
  player.crew = player.crew.filter(c => c !== rider);
  T.boardingParty = party;
  T._drawCombat(ctx);
  T._drawParty(ctx, party);
});
step('_drawCombat — RECALL armed (party aboard the enemy)', () => {
  assert(T.boardingParty, 'test setup: a party must be in the air from the previous step');
  const r = T._recallRect ? T._recallRect() : null;
  if (r) assert(r.w > 0 && r.h > 0, 'the RECALL button needs a real rectangle');
  T._drawCombat(ctx);
});
step('_drawCombat — party coming home (recall leg)', () => {
  const rider = T.boardingParty.members[0].c;
  const back = T._makeParty(enemy, player, [rider], { recall: true });
  assert(back, 'test setup: the recall leg must find a route home');
  assert(back.recall === true, 'a recall party must be flagged as such');
  back.members.forEach(m => { m.phase = 'fly'; });
  T.boardingParty = back;
  T._drawCombat(ctx);
  T._drawParty(ctx, back);
  T.boardingParty = null;
});
step('_drawCombat — victory (JUMP button)', () => {
  const real = CombatManager.isVictory;
  CombatManager.isVictory = () => true;
  try { T._drawCombat(ctx); } finally { CombatManager.isVictory = real; }
});

console.log('\n— OVERLAYS —');

step('drawRetreatBar', () => {
  [0, 0.5, 1].forEach(p => Renderer.drawRetreatBar(p));
});
step('EventView — the event window, from the first letter to the last (update136)', () => {
  const { EventView, EVENTS } = sb;
  const ev = EVENTS.find(e => e.id === 'ratter_for_sale');
  const rep = { rec: { name: 'Sowa', race: 'terra' }, name: 'Sowa', role: 'PILOT' };
  EventView.reset();
  for (let i = 0; i < 80; i++) {
    const L = EventView.draw(ctx, ev, { reporter: rep, hasCommander: true, mouse: { x: 640, y: 500 }, W: 1280, H: 720 });
    assert(L && L.choices.length === ev.choices.length, 'it lays out every choice');
    EventView.update(0.1, ev);
  }
  assert(EventView.done(), 'and in eight seconds he has said it all');
  EventView.reset();
  EventView.draw(ctx, { title: 'Nobody', text: '', choices: [{ label: 'OK', result: {} }] }, {});
  EventView.reset();
});
step('drawEventPopup (no hover and hovered choice)', () => {
  const ev = {
    title: 'DISTRESS BEACON',
    text: 'A thin carrier wave repeats a single word.',
    choices: [{ text: 'Answer it' }, { text: 'Jump away' }],
  };
  Renderer.drawEventPopup(ev, -1);
  Renderer.drawEventPopup(ev, 0);
});
step('drawEventPopup — a moral choice states its price BEFORE you take it', () => {
  const { Commander, Chips, CargoItem } = sb;
  const cap = Commander.fromCrew({ id: 'e1', name: 'Sowa', race: 'terra', skills: {} });
  cap.level = 8; cap.karma = 62;
  Commander.spendPoint(cap, 'intelligence');        // he reads level I (update99)
  const b = Chips.board(cap);
  assert(b.place(new CargoItem(Chips.itemKey('cone', 2)), 0, 0),
    'test setup: a Sumerian tablet that a swing to evil will put out');
  Chips.commit(cap, b);
  Commander.setActive(cap);
  try {
    const ev = { title: 'Test', text: 'A choice.', choices: [
      { label: 'Finish them', result: { karma: -40 } },
      { label: 'Let them go', result: { karma: 5 } },
      { label: 'Walk away',   result: {} },
    ] };
    const seen = capture(ctx, () => Renderer.drawEventPopup(ev, -1));
    const labels = seen.text.map(o => o.t);
    assert(labels.some(t => /KARMA -40/.test(t)),          // karma is called karma again (update320)
      `the cost is on the button: ${labels.join('|')}`);
    assert(labels.some(t => /KARMA \+5/.test(t)), 'and the reward on the other');
    assert(labels.some(t => /tablet/i.test(t)),
      `and it warns which tablets will go out: ${labels.join('|')}`);
    assert(!labels.some(t => /KARMA 0/.test(t)),
      'a choice with no moral weight says nothing at all');
  } finally { Commander.setActive(null); }
});
step('drawOutcome (win and loss)', () => {
  Renderer.drawOutcome('victory', 120);
  Renderer.drawOutcome('defeat', 0);
});
step('UI.draw — plain frame', () => {
  UI.draw(ctx, { playerShip: player });
});
step('UI.draw — notifications WRAP inside their box', () => {
  const long = 'Something chewed through the Shields loom and the whole '
             + 'starboard bus went dark for a moment — check the runs.';
  UI.notify(long, 'alert');
  /* rewritten for update164: the box is UI.NOTIF_BOX in the header, two lines at most (an ellipsis past that) */
  const B = UI.NOTIF_BOX, MAX_LINE = B.w - 12 - 14;
  const boxX = B.x + 12;
  const seen = capture(ctx, () => UI.draw(ctx, { playerShip: player }));
  const lines = seen.text.filter(o => Math.abs(o.x - boxX) < 0.51).map(o => o.t);
  assert(lines.length > 1 && lines.length <= 2,
    `a long notification must wrap over two lines, got ${lines.length}`);
  assert(long.startsWith(lines[0]), `the first line starts the message: ${JSON.stringify(lines)}`);
  const joined = lines.join(' ').replace(/\s+/g, ' ');
  assert(joined === long || (joined.endsWith('…') && long.startsWith(joined.slice(0, -3))),
    `wrapping dropped or mangled the message: ${JSON.stringify(lines)}`);
  const widest = Math.max(...lines.map(t => t.length * 6));
  assert(widest <= MAX_LINE,
    `a notification line measured ${Math.round(widest)}px of ${MAX_LINE} — it is running out of its box`);
  assert(seen.text.every(o => !(o.t === lines[0]) || (o.y >= B.y && o.y <= B.y + B.h)), 'and it sits in the header');
});
step('cargo screen — every button on the row, none of them under DONE', () => {
  const { LootScreen, CargoGrid } = sb;
  const shelf = new CargoGrid(8, 6);
  const hold  = new CargoGrid(5, 4);
  shelf.add('he2_large', null, 16);
  hold.add('medkit', null, 4);
  hold.add('gun_crate');
  LootScreen.openLoot(shelf, hold, {
    title: 'WAREHOUSE', onSell: () => 1, portType: 'general',
  });
  LootScreen.draw(ctx);
  /* A crate has to be SELECTED or half the row is drawn dead and pushes
     no zone at all — which would make this a test of two buttons. */
  const kit = hold.items.find(i => i.def.kind === 'heal');
  const rr = LootScreen._gridRect('hold');
  let pt = null;
  for (let y = rr.y + 2; y < rr.y + rr.h && !pt; y += 2)
    for (let x = rr.x + 2; x < rr.x + rr.w && !pt; x += 2) {
      const c = LootScreen._cellAt('hold', x, y);
      if (c && c.cx === kit.x && c.cy === kit.y) pt = [x, y];
    }
  sb.Input.mouse.x = pt[0]; sb.Input.mouse.y = pt[1];
  sb.Input.mouse.leftPressed = true;
  LootScreen.update(0.016);
  sb.Input.mouse.leftPressed = false;
  LootScreen.update(0.016);
  const seen = capture(ctx, () => LootScreen.draw(ctx));
  assert(!seen.text.some(o => /NaN/.test(o.t)), 'no NaN on the cargo screen');

  /* SPLIT joined a row that was already 936px wide and ended 104px
     short of DONE. Every button has to stay on the canvas and clear of
     the one that closes the screen. */
  const acts = ['rotate', 'tidy', 'split', 'takeAll', 'unpack', 'sell', 'dump', 'done'];
  const zones = acts.map(a => [a, LootScreen._zoneFor(a)]).filter(([, z]) => z);
  assert(zones.length >= 4, `the row draws its buttons (${zones.length})`);
  const done = LootScreen._zoneFor('done');
  assert(done, 'DONE is always there');
  zones.forEach(([a, z]) => {
    assert(z.x >= 0 && z.x + z.w <= 1280, `${a} runs off the canvas (${z.x}..${z.x + z.w})`);
    if (a !== 'done') {
      assert(z.x + z.w <= done.x,
        `${a} overlaps DONE by ${Math.round(z.x + z.w - done.x)}px`);
    }
  });
});
step('cargo screen — a carried crate follows the cursor and SPLIT lights up', () => {
  const { LootScreen, CargoGrid, Input } = sb;
  const hold = new CargoGrid(5, 4);
  /* ore, not gas: a gas container is never split (update195) */
  const drum = hold.add('he3_ore', null, 10);
  LootScreen.openHold(hold, {});
  LootScreen.draw(ctx);
  const r = LootScreen._gridRect('hold');
  let p = null;
  for (let y = r.y + 2; y < r.y + r.h && !p; y += 2)
    for (let x = r.x + 2; x < r.x + r.w && !p; x += 2) {
      const c = LootScreen._cellAt('hold', x, y);
      if (c && c.cx === drum.x && c.cy === drum.y) p = [x, y];
    }
  assert(p, 'the pile can be pointed at');
  Input.mouse.x = p[0]; Input.mouse.y = p[1];
  Input.mouse.leftPressed = true;
  LootScreen.update(0.016);
  Input.mouse.leftPressed = false;
  assert(!hold.items.includes(drum), 'test setup: it really is in the hand');
  const seen = capture(ctx, () => LootScreen.draw(ctx));
  assert(seen.text.some(o => /SPLIT — 5/.test(o.t)),
    `SPLIT says what it will take off: ${seen.text.map(o => o.t).join('|').slice(0, 200)}`);
  // And it has to be PRESSABLE — a disabled button still draws its
  // label, so the text alone would pass on a dead button.
  assert(LootScreen._zoneFor('split'), 'and the SPLIT button can actually be clicked');
  LootScreen.update(0.016);
});
step('cargo screen — DOCKED says what selling the rest pays', () => {
  const { LootScreen, CargoGrid } = sb;
  const shelf = new CargoGrid(8, 6);
  const hold  = new CargoGrid(5, 4);
  const relic = hold.add('alien_relic');
  LootScreen.openLoot(shelf, hold, {
    title: 'DOCKED', sellRestOnDone: true, portType: 'general',
    onSell: (it) => it.value('general'),
  });
  const seen = capture(ctx, () => LootScreen.draw(ctx));
  const worth = relic.value('general');
  assert(seen.text.some(o => o.t === `SELL THE REST — ${worth} CC`),
    `the button names the price: ${seen.text.map(o => o.t).join('|').slice(0, 200)}`);
  const z = LootScreen._zoneFor('done');
  assert(z && z.x + z.w <= 1280, 'and it still fits on the canvas');
});
step('CPU board — the wall, the two sides and a dead chip all render', () => {
  const { Chips, Commander, CargoItem, LootScreen } = sb;
  const b = Base.get();
  const keptCaps = b.commanders, keptMess = b.messLvl;
  b.messLvl = 1;
  const cap = Commander.fromCrew({ id: 'k9', name: 'Rusz', race: 'terra', skills: {} });
  cap.level = 8; cap.karma = 62;
  for (let i = 0; i < 3; i++) Commander.spendPoint(cap, 'intelligence');
  // One tablet that works and one his karma keeps dark (update99).
  const board = Chips.board(cap);
  assert(board.place(new CargoItem(Chips.itemKey('cone', 2)), 0, 0),
    'test setup: a Sumerian tablet on the good side');
  assert(board.place(new CargoItem(Chips.itemKey('was', 2)), 3, 0),
    'test setup: an Egyptian tablet on the evil side');
  Chips.commit(cap, board);
  b.commanders = [cap];
  try {
    T._openCpuBoard('k9');
    assert(LootScreen.isOpen(), 'the board screen opened');
    let seen = capture(ctx, () => LootScreen.draw(ctx));
    let labels = seen.text.map(o => o.t).join('|');
    /* THE SUBTITLE IS THE ONLY PLACE the board says where the wall
       stands and how far his level has got, and it is read before
       anything else on the screen. */
    assert(/wall in column 3/.test(labels),
      `the subtitle names the wall column: ${labels.slice(0, 200)}`);
    assert(/8\/25 cells open — one more at commander level 9/.test(labels),
      `and how many CELLS his level has opened, not a row count: ${labels.slice(0, 200)}`);
    /* update318: the Ma'at scale laid under the board names its ends — SUMER on the left, EGYPT on the right */
    assert(/SUMER/.test(labels) && /EGYPT/.test(labels) && labels.indexOf('SUMER') < labels.indexOf('EGYPT'),
      `both sides are named on the board: ${labels.slice(0, 300)}`);
    /* DARK BY KARMA, NOT ONLY BY THE WALL (update99): at 62 the Was on
       the evil side is legal ground and still works at nothing. */
    assert(/DARK: 1 — Was Sceptre II: Karma too high/.test(labels),
      `a tablet dark by its family's threshold is named too: ${labels.slice(0, 500)}`);
    assert(!/NaN/.test(labels), 'no NaN on the CPU board');

    // Swing the karma: the Dominacja chip must now read as dead.
    cap.karma = 95;
    const live = Chips.live(cap);
    assert(live.length === 1, `only the Etos chip still works (${live.length})`);
    seen = capture(ctx, () => LootScreen.draw(ctx));
    labels = seen.text.map(o => o.t).join('|');
    assert(seen.text.length > 0, 'and the screen still draws with a dead chip on it');

    // Selecting the dead chip must explain itself.
    const r = LootScreen._gridRect('hold');
    let p = null;
    for (let y = r.y + 2; y < r.y + r.h && !p; y += 2)
      for (let x = r.x + 2; x < r.x + r.w && !p; x += 2) {
        const c = LootScreen._cellAt('hold', x, y);
        if (c && c.cx === 3 && c.cy === 0) p = [x, y];
      }
    assert(p, 'the dead chip can be pointed at');
    /* The reason is printed UNDER THE BOARD, not in the detail panel:
       an inert chip has no square left to stand on, so clicking it to
       read about it would push it onto the shelf. */
    assert(p, 'the dead chip is where the test put it');
    assert(/DARK: /.test(labels),
      `the board says which tablet is dark and why: ${labels.slice(0, 400)}`);
  } finally {
    b.commanders = keptCaps; b.messLvl = keptMess;
  }
});
step('base MESS — the card is a summary and the FILE holds the detail', () => {
  const b = Base.get();
  const keptCaps = b.commanders, keptMess = b.messLvl;
  b.messLvl = 1;
  b.commanders = [{ id: 'k9', name: 'Rusz', race: 'terra', level: 4, xp: 10,
                  karma: 20, chips: [], attrs: { leadership: 4 }, specialties: ['repair'],
                  away: false }];
  try {
    openTab('MESS');
    const seen = capture(ctx, () => BaseScreen.draw(ctx));
    const labels = seen.text.map(o => o.t).join('|');

    /* ── THE CARD. update52a took the karma line off it: at 62 pixels
       it ran straight through the XP figure, which is the overlap JJ
       was looking at. What stays is what you scan a berth for. */
    assert(/Rusz/.test(labels), 'the card names him');
    assert(/Corporal/.test(labels), 'and his rank');
    assert(/◆ KIT/.test(labels) && /✦ (PATH|LEVEL UP)/.test(labels) && !/CPU/.test(labels), 'and offers the board and his path, his levels being spent (update253: KIT & SKILLS, not TABLETS; update310: KIT and PATH)');
    assert(/click a commander: (his|the) file/.test(labels),
      'and says where the rest of it lives (update156: the office\'s title row)');
    assert(!/Ma'at 20/.test(labels),
      'the karma line is NOT on the card any more — that was the collision');

    /* NOTHING MAY OVERLAP. Two runs of text on the same line whose
       boxes intersect is the actual defect; assert it directly rather
       than by eye. */
    const styled = captureStyled(ctx, () => BaseScreen.draw(ctx));
    /* Only the MESS panel itself — the launch bar below it has its own
       layout and is not what this step is about. The box has to respect
       textAlign: a right-aligned run ENDS at its x. */
    const inPanel = styled.text.filter(o => o.y > 150 && o.y < 520);
    const rows = {};
    inPanel.forEach(o => {
      const w = String(o.t).length * 6;
      const x = o.align === 'right'  ? o.x - w
              : o.align === 'center' ? o.x - w / 2 : o.x;
      /* GROUP WITH TOLERANCE. Two runs a couple of pixels apart still
         overlap on screen, and keying rows by an exact y let a real
         collision through — the mess subtitle at y=180 sailed past the
         candidate blurb at y=182. */
      const key = Math.round(o.y / 6) * 6;
      (rows[key] = rows[key] || []).push({ t: o.t, x, w, y: o.y });
    });
    Object.entries(rows).forEach(([y, items]) => {
      const boxed = items.sort((a, c) => a.x - c.x);
      for (let i = 1; i < boxed.length; i++) {
        assert(boxed[i].x >= boxed[i - 1].x + boxed[i - 1].w - 1,
          `"${boxed[i - 1].t}" and "${boxed[i].t}" collide on row ${y}`);
      }
    });

    // ── THE FILE. Everything the card no longer says has to be here.
    BaseScreen._act('dossier', 'k9');
    const file = capture(ctx, () => BaseScreen.draw(ctx));
    const f = file.text.map(o => o.t).join('|');
    assert(/Rusz/.test(f), 'the file names him');
    assert(/SHIP COMMANDER/.test(f), 'and says what he is');
    assert(/Corporal/.test(f) && /LEVEL 4 \/ 25/.test(f), 'his rank and level');
    assert(/KARMA/.test(f) && /20 \/ 100/.test(f), 'his karma, in full (update320)');
    assert(/Sumerian/.test(f) && /columns/.test(f), 'and what that karma actually buys him');   // update291: in RichText, the word with its icon
    assert(/SPECIALISATIONS/.test(f) && /Repair/.test(f), 'his specialisations');
    assert(/DESTINY TABLETS/.test(f) && /4\/25 cells/.test(f), 'and his board, read-only');
    assert(/CLOSE/.test(f), 'with a way out');

    const z = BaseScreen._zonesFor('dossierClose');
    assert(z.length >= 1, 'CLOSE is clickable');
    BaseScreen._act('dossierClose');
    const back = capture(ctx, () => BaseScreen.draw(ctx));
    assert(!back.text.some(o => /SHIP COMMANDER/.test(o.t)), 'and it really closes');
  } finally { b.commanders = keptCaps; b.messLvl = keptMess; }
});
step('THE BOOK (update99) — every tab, over a fight, with the quick bar', () => {
  const { Commander, Chips, CargoItem } = sb;
  const cap = Commander.fromCrew({ id: 'bk1', name: 'Imhotep', race: 'terra', skills: { weapons: { level: 3 } } });
  cap.level = 12; cap.karma = 60;
  for (let i = 0; i < 6; i++) Commander.spendPoint(cap, 'intelligence');
  for (let i = 0; i < 6; i++) Commander.spendPoint(cap, 'knowledge');
  const g = Chips.board(cap);
  [['golden_ratio', 2, 0, 0], ['me', 2, 0, 1], ['was', 1, 4, 0], ['re_atum', 1, 1, 2], ['horus', 1, 4, 1]]
    .forEach(([k, l, x, y]) => assert(g.place(new CargoItem(Chips.itemKey(k, l)), x, y), `test setup: ${k}`));
  Chips.commit(cap, g);
  const keptCap = T.commander;
  Commander.setActive(cap); T.commander = cap;
  try {
    ['all', 'neutral', 'egypt', 'sumer', 'orders'].forEach(tab => {
      const seen = capture(ctx, () => Renderer.drawTabletBook(ctx, cap, { tab, where: 'combat', inCombat: true }));
      const labels = seen.text.map(o => o.t).join('|');
      assert(/THE BOOK/.test(labels) && !/NaN|undefined/.test(labels), `tab ${tab} draws cleanly: ${labels.slice(0, 160)}`);
    });
    const r = Renderer.drawTabletBook(ctx, cap, { tab: 'all', where: 'map' });
    assert(r.cards.every(c => c.x >= r.panel.x && c.x + c.w <= r.panel.x + r.panel.w
                           && c.y + c.h <= r.panel.y + r.panel.h), 'every card inside the panel');
    // Over the real frame, combat and map, through the game's own draw.
    Chips.book.open = true;
    T.STATE = 'combat';
    const fight = capture(ctx, () => T._draw());
    assert(fight.text.some(o => o.t === 'THE BOOK'), 'the game draws the Book over a fight');
    Chips.book.open = false;
    T.STATE = 'combat';
    const bar = capture(ctx, () => Renderer.drawHUD({ playerShip: T.playerShip, enemyShip: T.enemyShip }));
    const bl = bar.text.map(o => o.t).join('|');
    assert(/BOOK/.test(bl) && /\[B\]/.test(bl), `the bar carries the BOOK button: ${bl.slice(0, 200)}`);
  } finally {
    Chips.book.open = false;
    T.commander = keptCap; Commander.setActive(keptCap || null);
  }
});
step('ASTEROID FIELD (update100) — the rocks behind, the warned room, a rock in flight', () => {
  const { CombatManager, ASTEROID } = sb;
  const A = CombatManager.startAsteroidField();
  try {
    let seen = capture(ctx, () => T._drawCombat(ctx));
    let labels = seen.text.map(o => o.t).join('|');
    assert(/ASTEROID FIELD — next rock in \d+ s/.test(labels), `the field says when the next rock comes: ${labels.slice(0, 200)}`);
    const styled = captureStyled(ctx, () => T._drawCombat(ctx));
    assert(styled.fills.includes('rgba(122,100,72,0.55)'), 'and the rocks of the field drift behind the fight');
    A.warn = { side: 'player', roomId: T.playerShip.rooms[0].id };
    seen = capture(ctx, () => T._drawCombat(ctx));
    labels = seen.text.map(o => o.t).join('|');
    assert(/ROCK INCOMING/.test(labels) && /ROCK!/.test(labels), 'and marks the room a rock is coming for');
    A.t = 0.01;
    CombatManager._updateAsteroids(0.05);
    assert(CombatManager._projectiles.some(p => p.type === 'asteroid'), 'test setup: a rock in flight');
    seen = capture(ctx, () => T._drawCombat(ctx));
    assert(!seen.text.some(o => /NaN|undefined/.test(o.t)), 'and a rock in flight draws cleanly');
    void ASTEROID;
  } finally {
    CombatManager.asteroids = null;
    CombatManager._projectiles = CombatManager._projectiles.filter(p => p.type !== 'asteroid');
  }
});
step('EYE OF HORUS (update101) — their aim marked, their guns counted down', () => {
  const { Commander, Chips, CargoItem, CombatManager } = sb;
  const cap = Commander.fromCrew({ id: 'ho1', name: 'Djoser', race: 'terra', skills: {} });
  cap.level = 12; cap.karma = 25;
  for (let i = 0; i < 6; i++) Commander.spendPoint(cap, 'intelligence');
  for (let i = 0; i < 6; i++) Commander.spendPoint(cap, 'knowledge');
  const g = Chips.board(cap);
  assert(g.place(new CargoItem(Chips.itemKey('horus', 3)), 2, 0), 'test setup: the Eye III');
  Chips.commit(cap, g);
  const keptCap = T.commander;
  Commander.setActive(cap); T.commander = cap;
  try {
    CombatManager._aiTargetRoom = T.playerShip.rooms[0];
    assert(Chips.markUsed(cap, 'horus') === 3, 'test setup: the Eye is open at III');
    const seen = capture(ctx, () => T._drawCombat(ctx));
    const labels = seen.text.map(o => o.t).join('|');
    assert(/THEIR AIM/.test(labels), `their aim is marked: ${labels.slice(0, 160)}`);
    assert(/GUN \d: /.test(labels) && !/NaN|undefined/.test(labels), 'and their guns are counted, cleanly');
  } finally {
    Chips.resetRunning();
    T.commander = keptCap; Commander.setActive(keptCap || null);
  }
});
step('combat HUD — the pod button, its countdown and the enemy commander', () => {
  const { Commander, Chips, CargoItem } = sb;
  const cap = Commander.fromCrew({ id: 'p1', name: 'Ewa', race: 'terra', skills: {} });
  cap.level = 8; cap.karma = 50;
  for (let i = 0; i < 3; i++) Commander.spendPoint(cap, 'intelligence');  // reads II
  for (let i = 0; i < 3; i++) Commander.spendPoint(cap, 'knowledge');     // 25 ≥ the pod's 22 (update103)
  const b = Chips.board(cap);
  assert(b.place(new CargoItem(Chips.itemKey('re_atum', 2)), 0, 0),
    'test setup: Re-Atum on his board');
  Chips.commit(cap, b);
  const foe = Commander.rollEnemy(3, { level: 5, race: 'phoenix' });
  Commander.setActive(cap);
  Commander.setEnemy(foe);
  T.commander = cap;
  T.STATE = 'combat';
  /* update90a: the pod is a badge beside the commander strip, and it
     says what it is on HOVER — so the mouse is put on it. */
  const strip = Renderer.commanderStripRect();
  const mouse = sb.Input.mouse, mx0 = mouse.x, my0 = mouse.y;
  mouse.x = strip.x + strip.w + 4 + strip.h / 2; mouse.y = strip.y + strip.h / 2;
  try {
    let seen = capture(ctx, () => T._drawEvac(ctx));
    let labels = seen.text.map(o => o.t).join('|');
    assert(/ESCAPE POD — click to launch/.test(labels), `the pod offers itself: ${labels}`);
    assert(/10s countdown/.test(labels), `and says how long it takes: ${labels}`);

    assert(T._startEvac(), 'it can be fired');
    T._tickEvac(2);
    seen = capture(ctx, () => T._drawEvac(ctx));
    labels = seen.text.map(o => o.t).join('|');
    assert(/POD /.test(labels) && /\d+s/.test(labels),
      `and then shows a live countdown: ${labels}`);

    // The enemy commander badge: corporation and level, nothing else.
    seen = capture(ctx, () => Renderer.drawHUD({ playerShip: player, enemyShip: enemy }));
    labels = seen.text.map(o => o.t).join('|');
    assert(/L5/.test(labels), `their commander's level is shown: ${labels.slice(0, 300)}`);
    assert(!/Rezerwa|Oddział|chip/i.test(labels),
      'but never his board or his chips — the spec allows a badge and no more');
  } finally {
    mouse.x = mx0; mouse.y = my0;
    T._tickEvac(99);           // let it finish rather than leaving it armed
    Commander.setActive(null); Commander.setEnemy(null); T.commander = null;
    T.STATE = 'combat';
  }
});
step('update93 — a brawl in pairs, a captive in their slab, an enemy body menu', () => {
  const p = new Ship('frigate', true, 80, 120);
  p.crew.length = 0;
  const room = p.rooms.find(r => r.type === 'shields') || p.rooms[0];
  const put = (ship, r, isPlayer, extra = {}) => {
    const c = new CrewMember({ isPlayer, race: isPlayer ? 'aquarius' : 'hostile', ...extra });
    c.roomId = r.id; c.homeRoomId = r.id; c.x = r.cx; c.y = ship.floorWalkY(r.floor, r.cy);
    c.maxHp = c.hp = 100000;
    ship.addCrew(c, true);
    return c;
  };
  [true, true, false, false].forEach(side => put(p, room, side));
  for (let i = 0; i < 40; i++) p.update(0.05);
  let ties = 0;
  const rR = ctx.fillRect;
  ctx.fillRect = function (x, y, w, h) { if (w === 2 && h === 2 && ctx.fillStyle === 'rgba(255,214,120,0.8)') ties++; };
  try { p.draw(ctx); } finally { ctx.fillRect = rR; }
  assert(ties === 2, `two pairs drawn, two ties (${ties})`);

  // A captive in a slab on their hull: drawn behind the ice, no throw.
  const e = new Ship('enemy_frigate', false, 850, 120);
  const bare = e.rooms.find(r => r.type === 'empty') || e.rooms.find(r => r.type === 'shields');
  if (bare.system) { e.systems = e.systems.filter(x => x !== bare.system); bare.system = null; bare.type = 'empty'; }
  e.addModuleAt('carbonite', bare.id);
  const cap = put(e, bare, false, { isPrisoner: true });
  assert(e.freezeCaptive(cap) && cap.frozen, 'test setup: he is in a slab');
  e.draw(ctx);

  // The menu over one of THEIR dead on our deck: two rows, no name.
  const foe = put(p, p.rooms[0], false);
  foe.killOutright();
  T.playerShip = p;
  T.bodyMenu = { id: foe.id, x: foe.x, y: foe.y + 10 };
  const seen = capture(ctx, () => T._drawCombat(ctx));
  const labels = seen.text.map(o => o.t).join('|');
  assert(/\|EJECT\|BAG$/.test(labels), `over THEIR dead man: EJECT and BAG, and nothing else: ${labels.slice(-60)}`);
  T.bodyMenu = null;
  T.playerShip = player;
});
step('update93b — wreckage: crates in the void, a man in his suit going for one', () => {
  const p = new Ship('frigate', true, 80, 120);
  const e = new Ship('enemy_frigate', false, 850, 120);
  [p, e].forEach(sh => sh._allocateDefaultPower());
  sb.makeStartingCrew().forEach(c => p.addCrew(c));
  T.playerShip = p; T.enemyShip = e; T.STATE = 'combat';
  CombatManager.begin(p, e, 'normal');
  for (let i = 0; i < 60 && !CombatManager.isActive(); i++) CombatManager.update(0.05);
  e.weapons = []; p.weapons = [];
  e.hull = 0;
  for (let i = 0; i < 60; i++) T._updateCombat(0.05);
  const S = CombatManager.salvage;
  assert(S && S.crates.length >= 1, 'test setup: wreckage');
  const man = p.crew.find(c => c.isPlayer && c.alive);
  man.race = 'pegasus';
  UI.selectCrew(man);
  Input.mouse.x = S.crates[0].x; Input.mouse.y = S.crates[0].y; Input.mouse.leftPressed = true;
  T._updateCombat(0.05);
  Input.mouse.leftPressed = false; Input.mouse.leftReleased = true;
  T._updateCombat(0.05);
  Input.mouse.leftReleased = false;
  for (let i = 0; i < 400 && p.crew.includes(man); i++) T._updateCombat(0.05);
  for (let i = 0; i < 20; i++) T._updateCombat(0.05);
  const seen = capture(ctx, () => T._drawCombat(ctx));
  assert(seen.text.some(o => o.t === man.name.toUpperCase()), 'his crate carries his name');
  // his air bar: a 4px strip over his head
  assert(seen.rects.some(r => r.h === 4 && Math.abs(r.x - (man.x - 12)) < 1), 'and his bottle is drawn over him');
  CombatManager.end();
  UI.deselectCrew();
  T.playerShip = player; T.enemyShip = enemy;
  CombatManager.begin(player, enemy, 'normal');
  for (let i = 0; i < 60 && !CombatManager.isActive(); i++) CombatManager.update(0.05);
});
step('update118 — a closed hull, the jump film frame by frame, the arrival and its roofs', () => {
  const { Ship, JumpScene, Renderer } = sb;
  const p = new Ship('frigate', true, 80, 120), e = new Ship('enemy_frigate', false, 850, 120);
  p.roofAlpha = 1; p.draw(ctx); p.roofAlpha = 0.5; p.draw(ctx); p.roofAlpha = 0;
  Renderer.drawShipThumb(ctx, 'frigate', 10, 10, 120, 60, { roof: 1 });
  const was = JumpScene.enabled;
  JumpScene.enabled = true;
  try {
    JumpScene.reset();
    JumpScene.jump(p); JumpScene.arrive(p, e);
    for (let i = 0; i < 80 && JumpScene.active(); i++) {
      JumpScene.update(0.05);
      JumpScene.draw(ctx, 1920, 1080);
      JumpScene.drawShip(ctx, p); JumpScene.drawShip(ctx, e);
      JumpScene.drawOverlay(ctx, 1920, 1080);
    }
    assert(!JumpScene.active() && p.roofAlpha === 0 && e.roofAlpha === 0, 'the films end with both hulls open');
  } finally { JumpScene.enabled = was; JumpScene.reset(); }
});

step('update119 — every module drawn from its picture, lit and dark, and an empty bay', () => {
  const { Ship, Assets, HULL_GRID } = sb;
  const rs = Assets.source, rg = Assets.get;
  const pic = { width: HULL_GRID.MODULE_W, height: HULL_GRID.MODULE_H - HULL_GRID.VENT_H };
  Assets.source = n => n.startsWith('room_') ? 'file' : rs(n);
  Assets.get = n => n.startsWith('room_') ? pic : rg(n);
  try {
    const p = new Ship('frigate', true, 80, 120);
    p.systems.forEach(sys => { sys.draw(ctx); sys.isDisabled = () => true; sys.draw(ctx); delete sys.isDisabled; });
    const b = new Ship('scout', true, 80, 120);
    b.rooms.filter(r => !r.system).forEach(r => b._drawEmptyRoom(ctx, r));
    b.draw(ctx);
  } finally { Assets.source = rs; Assets.get = rg; }
});

step('update122 — the reactor\'s pips on its core, a lamp over every door, OPTIONS with the film switch', () => {
  const { Ship, Assets, HULL_GRID, Game } = sb;
  const rs = Assets.source, rg = Assets.get;
  const pic = { width: HULL_GRID.MODULE_W, height: HULL_GRID.MODULE_H - HULL_GRID.VENT_H };
  Assets.source = n => n.startsWith('room_') ? 'file' : rs(n);
  Assets.get = n => n.startsWith('room_') ? pic : rg(n);
  const fills = [];
  const keep = ctx.fillRect;
  ctx.fillRect = function (x, y, w, h) { fills.push(String(ctx.fillStyle)); return keep.call(this, x, y, w, h); };
  try {
    const p = new Ship('frigate', true, 80, 120);
    p._allocateDefaultPower();
    p.reactor.sys.damagedLevels = 1;
    p.doors[0].hacked.enemy = true;
    p.draw(ctx);
    if (!fills.includes('#cc2233')) throw new Error('no broken reactor pip on the core');
    if (!fills.includes(sb.Door.LAMP.damaged) || !fills.includes(sb.Door.LAMP.open)) throw new Error('door lamps missing');
    Game.__test._drawOptions(ctx);
  } finally { Assets.source = rs; Assets.get = rg; ctx.fillRect = keep; }
});

step('update123 — the title screen: the flyby, the line under ENTER BASE, the NEW GAME question', () => {
  const { Game, Save } = sb;
  const T = Game.__test;
  const words = [];
  const keep = ctx.fillText;
  ctx.fillText = function (t, x, y) { words.push(String(t)); return keep.apply(this, arguments); };
  try {
    sb.Base.setCorp?.('terra');            // a game to go on with (update329: a save never begun says NEW GAME to begin)
    T._drawMenu(ctx);
    if (!words.some(w => /in the hangar/.test(w))) throw new Error('no line under ENTER BASE');
    if (!Save.getRun()) Save.startRun();
    Save.updateRun({ shipKey: 'frigate', mission: 'patrol', finalSector: 3, sector: 1 });
    words.length = 0; T._drawMenu(ctx);
    if (!words.some(w => /CONTRACT IN THE AIR/.test(w))) throw new Error('the contract is not on the line');
    T.menuConfirm = true;
    words.length = 0; T._drawMenu(ctx);
    if (!words.some(w => /START A NEW GAME/.test(w))) throw new Error('the question is not drawn');
  } finally { ctx.fillText = keep; T.menuConfirm = false; Save.updateRun?.({ shipKey: null }); }
});

step('update124 — the crew: every state of a man with his own face, a body, a slab, an eater, the portraits', () => {
  const { CrewMember, CrewArt, Renderer } = sb;
  const races = ['terra', 'aquarius', 'pegasus', 'phoenix'];
  races.forEach((race, i) => [true, false].forEach(you => {
    const c = new CrewMember({ name: 'S' + i, race, isPlayer: you });
    c.x = 200 + i * 30; c.y = 300;
    ['walk', 'operate', 'idle', 'repair', 'fight', 'die'].forEach(st => {
      c._animState = null; c._setAnim(st);
      if (!c.anim.native) throw new Error('not a crewart frame: ' + race + ' ' + st);
      c.draw(ctx);
    });
    c._meal = { def: { label: 'r' } }; c._animState = null; c._setAnim('idle');
    if (c._animKey !== 'eat') throw new Error('no eating frames');
    c.draw(ctx); c._meal = null;
    c.frozen = true; c.draw(ctx); c.frozen = false;
    c.hp = 0; c.dead = true; c.state = 'dead'; c.draw(ctx);
    Renderer.drawCrewPortrait(ctx, c.serialise(), 10, 10, 48);
    Renderer.drawCrewPortrait(ctx, c, 10, 10, 20);
  }));
  const cat = new CrewMember({ name: 'Tom', race: 'cat_black', isPlayer: true });
  cat.draw(ctx); Renderer.drawCrewPortrait(ctx, cat, 0, 0, 40);
  if (!CrewArt._cacheSizes().frames || !CrewArt._cacheSizes().portraits) throw new Error('nothing cached');
});

step('update125 — the chase across the title screen at every moment of a pass, and all 25 rank marks', () => {
  const { Game, Renderer } = sb;
  /* The engine's own Date (update126) — the host's never reached the
     menu, so this used to draw one real moment 130 times over. */
  const SDate = require('vm').runInContext('Date', sb);
  const realNow = SDate.now;
  try {
    for (let t = 0; t < 48; t += 0.37) { SDate.now = () => t * 1000; Game.__test._drawMenu(ctx); }
  } finally { SDate.now = realNow; }
  for (let l = -1; l <= 25; l++) [9, 12, 20, 40].forEach(h => Renderer.drawRankInsignia(ctx, l, 10, 10, h));
});

step('update126 — every gun in every state, both looks, both ways; every shot; every hit at every age; the beam', () => {
  const { WeaponArt, WEAPON_DEFS } = sb;
  Object.keys(WEAPON_DEFS).forEach(k => [1, -1].forEach(dir => [false, true].forEach(card => {
    [{ powered: false }, { charge: 0.3 }, { charge: 1, armed: true }, { recoil: 0.5, charge: 0.7 }, { dim: true }]
      .forEach(o => [0, 1.3].forEach(t => WeaponArt.turret(ctx, k, 10, 10, 44, 18, { dir, card, t, ...o })));
    WeaponArt.turret(ctx, k, 10, 10, 26, 11, { dir, card });
  })));
  ['laser', 'heavy', 'ion', 'missile', 'torpedo', 'cannon', 'flak'].forEach(k =>
    [0, 0.05, 1].forEach(age => WeaponArt.shot(ctx, k, 100, 100, 0.4, age * 7, age)));
  Object.keys(WeaponArt.LIFE).forEach(kind => {
    for (let f = -1; f <= 11; f++) {
      WeaponArt.impact(ctx, { kind, x: 50, y: 50, seed: f + 3, dir: -1, col: '#ff5566',
                              shield: { cx: 50, cy: 120, rx: 140, ry: 90 } }, WeaponArt.LIFE[kind] * f / 10);
    }
  });
  WeaponArt.impact(ctx, { kind: 'shield', x: 50, y: 50 }, 0.1);      // a shield hit with no bubble given
  WeaponArt.beam(ctx, 0, 0, 300, 40, 0.7); WeaponArt.beamScar(ctx, 200, 40, 300, 0.5); WeaponArt.beamScar(ctx, 300, 40, 200);
  WeaponArt.clear();
  ['laser', 'scorch', 'missile', 'muzzle'].forEach(kind => WeaponArt.add({ kind, x: 20, y: 20 }));
  WeaponArt.update(0.1); WeaponArt.draw(ctx, 'under'); WeaponArt.draw(ctx, 'over'); WeaponArt.clear();
});

step('update143 — the port: every kind of port, a stall under the pointer, a shut port, a hull with no picture; the counter with its prices', () => {
  const { PortView, Station, Ship, LootScreen, Save } = sb;
  Save.startRun?.(); Save.updateRun?.({ scrap: 300 });
  ['general', 'military', 'science', 'outpost'].forEach((type, k) => {
    const st = new Station(1 + k, 900 + k); st.type = type;
    const sh = new Ship(['scout', 'frigate', 'hauler', 'scout'][k], true, 80, 120);
    PortView.open(st, sh);
    for (let i = -1; i < 6; i++) {
      const r = i >= 0 ? PortView.stallRect(i) : { x: 1150, y: 680, w: 1, h: 1 };
      sb.Input.mouse.x = r.x + 10; sb.Input.mouse.y = r.y + 10;
      PortView.update(0.016); PortView.draw(ctx);
    }
    PortView.STALLS.forEach(s => PortView.stallLine(s.key));
    if (k === 1) { st.refusal = () => 'Not here.'; PortView.draw(ctx); }
    if (k === 3) { sh.hullArt = () => null; sh.roofArt = () => null; PortView.draw(ctx); }
    LootScreen.openLoot(st.counterGrid(), sh.cargo, { priceOf: (it) => st.counterPrice(it), sellOf: (it) => st.counterSellPrice(it),
      transfer: (it, q, f, t) => st.transferAtCounter(it, q, t === sh.cargo ? 'buy' : 'sell') });
    LootScreen.draw(ctx);
    // update144: beside the counter — the keeper of every stall, the receipt, at two widths
    st.transferAtCounter?.(st.counterGrid().items[0], st.counterGrid().items[0]?.qty ?? 1, 'buy');
    [{ x: 16, y: 104, w: 300, h: 348 }, { x: 16, y: 104, w: 170, h: 200 }].forEach(R => {
      PortView.STALLS.forEach(s => PortView.drawKeeper(ctx, s.key, R));
      PortView.drawLedger(ctx, R);
    });
    // update146: the bar — full, half hired, empty, no bunks, the pointer on SIGN ON
    PortView.openBar();
    PortView.draw(ctx);
    (st.stock.crew ?? []).forEach((c, i) => { if (i === 0) c.sold = true; });
    const hr = PortView.hireRect(1); sb.Input.mouse.x = hr.x + 5; sb.Input.mouse.y = hr.y + 5;
    PortView.update(0.016); PortView.draw(ctx);
    const keepCrew = st.stock.crew; st.stock.crew = []; PortView.draw(ctx); st.stock.crew = keepCrew;
    PortView.closeBar();
    // update147: the clinic (fit, hurt, down, carrying) and the drydock (sound, holed, no plate, no money)
    ['clinic', 'drydock'].forEach(room => {
      PortView.openRoom(room);
      const p1 = sh.crew.find(c => c.isPlayer);
      if (p1) { p1.hp = 5; p1.state = 'injured'; p1.virus = { t: 3 }; }
      sh.hull = Math.max(1, sh.hullMax - 7);
      PortView.update(0.016); PortView.draw(ctx);
      st.stock.hullRepair = 0; PortView.draw(ctx);
      sh.hull = sh.hullMax; PortView.draw(ctx);
      if (p1) { p1.hp = p1.maxHp; p1.state = 'ok'; p1.virus = null; }
      PortView.closeBar();
    });
    // update145: the gunsmith's rack, its MOUNTS button and his panel with your bays
    LootScreen.openLoot(st.gunsmithGrid(), sh.cargo, { priceOf: (it) => st.gunPrice(it), sellOf: (it) => st.gunSellPrice(it),
      extraButtons: [{ label: 'MOUNTS ▶', fn: () => {} }], leftPanel: (c, R) => PortView.drawKeeper(c, 'guns', R) });
    LootScreen.draw(ctx);
    PortView.mountRows();
    LootScreen.openLoot(st.brokerGrid(), sh.cargo, { sellOf: (it) => st.brokerPrice(it), noSaleText: () => 'no',
      leftPanel: (c, R) => PortView.drawKeeper(c, 'broker', R), rightPanel: (c, R) => PortView.drawLedger(c, R) });
    LootScreen.draw(ctx);
    PortView.close();
  });
});

step('update148 — every hull moored in the bay, at three stage sizes, and a bay with nobody in it', () => {
  const { DockArt, Ship, SHIP_CATALOG } = sb;
  Object.keys(SHIP_CATALOG).forEach(key => {
    const sh = new Ship(key, true, 600, 300);
    [{ x: 392, y: 134, w: 496, h: 330 }, { x: 348, y: 140, w: 584, h: 382 }, { x: 0, y: 0, w: 60, h: 50 }].forEach(R => DockArt.draw(ctx, R, sh));
    const foe = new Ship(key, false, 600, 300);
    DockArt.draw(ctx, { x: 392, y: 134, w: 496, h: 330 }, foe);
  });
  DockArt.draw(ctx, { x: 10, y: 10, w: 300, h: 200 }, null);
  DockArt.draw(ctx, { x: 10, y: 10, w: 20, h: 20 }, null);
});

step('update153 — the jet bridge to every hull, ours and theirs, in a wide bay, a tight one and a tiny one, with its bellows over her; moved clear by shiftFor', () => {
  const { DockArt, Ship, SHIP_CATALOG } = sb;
  Object.keys(SHIP_CATALOG).forEach(key => {
    [{ x: 16, y: 62, w: 868, h: 360 }, { x: 340, y: 64, w: 632, h: 526 }, { x: 0, y: 0, w: 120, h: 90 }].forEach(R => {
      const cx = R.x + R.w / 2 + DockArt.shiftFor(key, R, R.x + R.w / 2);
      [true, false].forEach(mine => {
        const sh = new Ship(key, mine, Math.round(cx - 240), R.y + 60);
        DockArt.draw(ctx, R, sh); sh.draw(ctx); DockArt.drawOver(ctx, R, sh);
      });
    });
  });
  DockArt.drawOver(ctx, { x: 0, y: 0, w: 300, h: 200 }, null);
});

step('update154 — the hangar: every hull of yours and every hull for sale in the cradle, poor and rich, no berth left, pointer on every tile; a crew card with every skill, the contract screen with a full crew', () => {
  const { BaseScreen, Base, Save, Input, SHIP_CATALOG, Renderer } = sb;
  BaseScreen.open(); BaseScreen._act('building', 'HANGAR');
  Object.keys(SHIP_CATALOG).forEach(k => {
    BaseScreen._act('yardView', k); BaseScreen.draw(ctx); BaseScreen._act('yardView', k);
  });
  Save.addScrapBank(9000);
  BaseScreen.hangarRects().yardTiles.forEach(t => { BaseScreen._act('yardView', t.key); BaseScreen.draw(ctx); });
  const R = BaseScreen.hangarRects();
  [...R.berthTiles, ...R.yardTiles, R.interior, R.card].forEach(t => { Input.mouse.x = t.x + 5; Input.mouse.y = t.y + 5; BaseScreen.draw(ctx); });
  Input.mouse.x = -100; Input.mouse.y = -100;
  BaseScreen._act('interior'); BaseScreen.draw(ctx); BaseScreen._act('interior');
  const rec = { name: 'All', skills: Object.fromEntries(Object.keys(sb.SKILL_DEFS).map((k, i) => [k, { level: 1 + i % 3 }])), hp: 50, maxHp: 100 };
  Renderer.drawCrewCard(ctx, rec, 10, 10, 'M', { w: 324, h: 58, skillStrip: true });
  Renderer.drawCrewCard(ctx, rec, 10, 10, 'S', { w: 230, h: 32, skillStrip: true, task: 'posted somewhere far' });
  Renderer.drawCrewCard(ctx, rec, 10, 10, 'S', { w: 120, h: 32, skillStrip: true });
  for (let i = 0; i < 9; i++) Base.hireRecruit();
  BaseScreen._act('loadout'); Base.crew().forEach(c => BaseScreen._act('crew', c.id)); BaseScreen.draw(ctx);
  BaseScreen._act('toDest'); BaseScreen.draw(ctx); BaseScreen._act('toLoadout'); BaseScreen._act('loClose');
});

step('update155 — the sleeping pods: empty barracks, full barracks, every row scrolled, a pod under the pointer, every man\'s file, a bare and sleeping face for every race', () => {
  const { BaseScreen, Base, Save, Input, CrewArt, CORP_DEFS } = sb;
  const b = Base.get(), keep = b.barracks, lvl = b.barracksLvl;
  try {
    b.barracks = []; openTab('CREW'); BaseScreen.draw(ctx);
    b.barracksLvl = 9;
    for (let i = 0; i < 20; i++) b.barracks.push({ id: 'p' + i, name: 'Pod' + i, race: Object.keys(CORP_DEFS)[i % 4], hp: 5 + i * 5, maxHp: 100, virus: i === 3,
                                                   skills: { repair: { level: i % 4 }, weapons: { level: 3 } } });
    for (let r = 0; r <= 3; r++) { BaseScreen._set({ crewScroll: r }); BaseScreen.draw(ctx); }
    BaseScreen._set({ crewScroll: 0 });
    BaseScreen.barracksRects().pods.forEach(p => { Input.mouse.x = p.x + 5; Input.mouse.y = p.y + 5; BaseScreen.draw(ctx); if (p.id) BaseScreen._act('bunk', p.id); });
    Input.mouse.x = -100; Input.mouse.y = -100;
    b.barracks.forEach(r => { CrewArt.portraitCanvas(r, { bare: true }); CrewArt.portraitCanvas(r, { bare: true, asleep: true }); CrewArt.portraitCanvas(r, { asleep: true }); });
  } finally { b.barracks = keep; b.barracksLvl = lvl; }
});

step('update156 — the office and the pen: no commander, one away, four chairs, every clock of the window, every cat hungry and fed', () => {
  const { BaseScreen, Base } = sb;
  const b = Base.get(), keepC = b.commanders, keepL = b.messLvl, keepP = b.pets, keepPl = b.petsLvl;
  try {
    b.commanders = []; openTab('MESS'); BaseScreen.draw(ctx);
    b.messLvl = 4; b.petsLvl = 3;
    b.commanders = [1, 2, 3, 4].map(i => ({ id: 'q' + i, name: 'Desk' + i, race: 'terra', level: i * 5, xp: 3, karma: 10, chips: [], away: i === 2 }));
    b.pets = [0, 1, 2].map(i => ({ id: 'cat' + i, name: 'Cat' + i, race: 'cat_black', catKind: 'black', hp: 20, maxHp: 26, hunger: [100, 30, 4][i] }));
    for (let t = 0; t < 9; t += 0.37) { BaseScreen._set({ blink: t }); BaseScreen.draw(ctx); }
    BaseScreen._set({ petId: 'cat1', commanderId: 'q3' }); BaseScreen.draw(ctx);
  } finally { b.commanders = keepC; b.messLvl = keepL; b.pets = keepP; b.petsLvl = keepPl; }
});

step('update158 — the Gate at every share of the job and every clock of its effects', () => {
  const { BaseScreen, Base } = sb;
  openTab('GATE');
  const g = Base.warehouseGrid(), kept = [...g.items];
  try {
    for (let k = 0; k < 5; k++) {
      for (let i = 0; i < 10; i++) g.add('he3_ore');
      for (let t = 0; t < 4; t += 0.31) { BaseScreen._set({ blink: t }); BaseScreen.draw(ctx); }
    }
  } finally { g.items.length = 0; kept.forEach(it => g.items.push(it)); }
});

step('update149 — the town with every place under the pointer at several moments, and the hill from empty to overfull, every marker hovered', () => {
  const { TownView, BaseScreen, Save, Input } = sb;
  TownView.BUILDINGS.forEach(b => {
    const r = TownView.bodyRect(b);
    [0, 0.3, 1.7, 9.2].forEach(dt => TownView.draw(ctx, { T: 50 + dt, mx: r.x + r.w / 2, my: r.y + r.h / 2, info: { [b.key]: { status: 'x' } } }));
  });
  TownView.draw(ctx, {});
  BaseScreen.open(); BaseScreen.draw(ctx);
  const G = Save.getGraveyard(), keep = G.slice();
  try {
    [0, 1, 13, 14, 44, 45, 133, 160].forEach(n => {
      G.length = 0;
      for (let i = 0; i < n; i++) G.push({ id: 's' + i, name: 'S' + i, race: i % 5 ? 'terra' : 'cat', pet: !(i % 5), enemy: i % 7 === 3,
                                         buried: true, battles: i, wins: i % 4, kills: i % 6, sector: 1 + i % 3 });
      G.push({ id: 'lost', name: 'Lost', buried: false, commander: true });
      BaseScreen._set({ tab: 'MEMORIAL' });
      BaseScreen.draw(ctx);
      BaseScreen._graves().forEach(z => { Input.mouse.x = z.x + z.w / 2; Input.mouse.y = z.y + z.h / 2; BaseScreen.draw(ctx); });
      Input.mouse.x = -100; Input.mouse.y = -100;
    });
  } finally { G.length = 0; keep.forEach(g => G.push(g)); }
});

step('update151 — the plans for every hull: nothing picked, each module picked, an offer picked, no money, at the top, and a hull with no empty bay', () => {
  const { PortView, Station, Ship, SHIP_CATALOG, Save, Input } = sb;
  Save.load(); Save.startRun();
  Object.keys(SHIP_CATALOG).forEach((key, n) => {
    const sh = new Ship(key, true, 80, 120);
    try { sh._allocateDefaultPower(); } catch (e) {}
    const st = new Station(1 + n % 4, 100 + n);
    PortView.open(st, sh); PortView.openPlans();
    [999, 0].forEach(cc => {
      Save.updateRun({ scrap: cc });
      PortView.draw(ctx);
      sh.rooms.forEach(r => { const z = PortView.planRoomRect(r.id); Input.mouse.x = z.x + 4; Input.mouse.y = z.y + 4; Input.mouse.leftPressed = true; PortView.update(0.016); Input.mouse.leftPressed = false; PortView.draw(ctx); });
      PortView._zonesFor('plOffer').slice(0, 1).forEach(z => { Input.mouse.x = z.x + 4; Input.mouse.y = z.y + 4; Input.mouse.leftPressed = true; PortView.update(0.016); Input.mouse.leftPressed = false; PortView.draw(ctx); });
    });
    sh.systems.forEach(s => { s.level = s.def?.maxLevel ?? s.level; });
    PortView.draw(ctx);
    PortView.close();
  });
  Input.mouse.x = -100; Input.mouse.y = -100;
});

step('update163 — the prison: every hull of ours at its gate, an empty intake, a full one (a transport, a wanted man, another court\'s convict), every button under the pointer, the map known and unknown, no money, every moment of the cat\'s hunt; the node card; the DISPATCH card and the chip', () => {
  const { PrisonView, Prison, Ship, Save, Base, NodeView, SHIP_CATALOG } = sb;
  Save.load(); Save.startRun();
  while (Save.wanted().length < 1) Save.addWanted(1);
  const w = Save.wanted()[0];
  Object.keys(SHIP_CATALOG).forEach((key, n) => {
    const sh = new Ship(key, true, 80, 120);
    try { sh._allocateDefaultPower(); } catch (e) {}
    Save.updateRun({ scrap: n % 2 ? 0 : 400, sector: 1, jobs: [{ id: 'jc', kind: 'convict', client: 'Court', convicts: [{ name: 'A B', race: 'terra' }, { name: 'C D', race: 'phoenix' }], crates: 0, port: 'prison', sector: n % 3 ? 1 : 2, pay: 200, fine: 150, state: 'aboard' }] });
    sh.prisoners = n % 2 ? [] : [{ id: 'cv_jc_0', name: 'A B', jobId: 'jc', race: 'terra', bounty: 0, escapeT: 0 },
                                 { id: 'cv_jc_1', name: 'C D', jobId: 'jc', race: 'phoenix', bounty: 0, escapeT: 3 },
                                 { id: w.id, name: w.name, wantedId: w.id, bounty: w.bounty, escapeT: 0 },
                                 { id: 'x1', name: 'E F', bounty: 40, escapeT: 0 }, { id: 'x2', name: 'G H', bounty: 30, escapeT: 0 }];
    [3, 0].forEach(hid => {
      PrisonView.open(Prison.make(1 + n % 4, 1000 + n * 37), sh, { hidden: () => hid });
      for (let k = 0; k < 4; k++) { PrisonView.draw(ctx); }
      [...PrisonView._zonesFor('hand'), ...PrisonView._zonesFor('pick'), ...PrisonView._zonesFor('ask'), ...PrisonView._zonesFor('warden'), ...PrisonView._zonesFor('depart')].forEach(z => {
        Input.mouse.x = z.x + 3; Input.mouse.y = z.y + 3; PrisonView.update(0.016); PrisonView.draw(ctx);
      });
      PrisonView.close();
    });
  });
  // the hunt, every moment of it, and the block with the cells held and empty
  const sh = new Ship('scout', true, 80, 120);
  PrisonView.open(Prison.make(2, 4242), sh, { hidden: () => 1 });
  const realNow = sb.performance?.now;
  for (let t = 0; t < 29; t += 0.7) { PrisonView.update(0.7); PrisonView.draw(ctx); }
  assert(PrisonView._zonesFor('depart').length === 1, 'DEPART is a zone');
  PrisonView.close();
  Input.mouse.x = -100; Input.mouse.y = -100;
  const m = new SectorMap(1, 4242, null, 2, true), p = m.prisonNode() ?? m.nodes.find(x => x.col === 3);
  p.type = 'prison';
  [0, 0.7, 1.9, 3.3].forEach(t => { const card = NodeView.draw(ctx, p, { sectorMap: m, at: { x: 400, y: 300 }, t }); assert(card && card.kind === 'prison', 'the prison card draws'); });
  assert(NodeView.kindOf(p, m) === 'prison', 'the node card knows a prison');
  m.revealAll(); Renderer.drawMapScreen(m, p.id, null);
  const job = { id: 'jd', kind: 'convict', client: 'Court', convicts: [{ name: 'A B', race: 'terra' }, { name: 'C D', race: 'phoenix' }], crates: 0, port: 'prison', sector: 1, pay: 200, fine: 150 };
  [[job], [{ ...job, convicts: [job.convicts[0]] }, { ...job, id: 'je' }]].forEach(js => {
    Base.get().jobs = js.map((j, i) => ({ ...j, taken: i === 0 }));
    BaseScreen.open(); BaseScreen._act('building', 'DISPATCH');
    for (let i = 0; i < js.length; i++) { BaseScreen._act('jobPick', i); BaseScreen.draw(ctx); }
    BaseScreen._set({ screen: 'loadout', mission: 'patrol' }); BaseScreen.draw(ctx); BaseScreen.briefingChecks();
  });
  const pl = new Ship('frigate', true, 80, 120);
  pl.prisoners = [{ id: 'cv_jd_0', name: 'A B', jobId: 'jd', bounty: 0, escapeT: 4 }];
  ['aboard', 'delivered', 'failed'].forEach(state => {
    Save.updateRun({ jobs: [{ ...job, state, why: 'a convict got away' }] });
    Renderer.drawHUD({ playerShip: pl });
    const c = Renderer.jobChipRects()[0]; assert(c, 'a chip for the transport');
    Input.mouse.x = c.x + 2; Input.mouse.y = c.y + 2; Renderer.drawJobTip(ctx);
  });
  Input.mouse.x = -100; Input.mouse.y = -100;
});

step('update164 — a passenger in cream with his mark (named and not), and the header notice: one, several, a long one, every moment of its clock', () => {
  const sh = new Ship('scout', true, 80, 120), r = sh.rooms[0];
  const vip = new CrewMember({ name: 'Dr. Ilse Marrow', race: 'aquarius', isPlayer: true, isPassenger: true, jobId: 'jv' });
  vip.x = r.cx; vip.y = sh.floorWalkY(r.floor, r.cy); vip.roomId = r.id;
  vip.draw(ctx); vip.nameShown = () => true; vip.draw(ctx); delete vip.nameShown;
  ['idle', 'walk', 'eat'].forEach(st => { vip._setAnim?.(st); vip.draw(ctx); });
  UI.notify('one', 'info'); UI.notify('two '.repeat(60), 'alert'); UI.notify('three', 'good');
  for (let k = 0; k < 30; k++) { UI.update(0.5); UI.draw(ctx, {}); }
  UI.draw(ctx, { logPanel: true });
});

step('update166 — the warden\'s secret: dark, told, hovered, every kind on its card; the warden\'s desk with it to sell and sold; the quiet berth\'s promenade', () => {
  const { NodeView, PrisonView, Prison, PortView, Station } = sb;
  Save.load(); Save.startRun();
  [4242, 8003, 8011].forEach(seed => {
    const m = new SectorMap(1, seed, null, 3, true), sn = m.secretNode();
    Renderer.drawMapScreen(m, null, null);
    m.revealAll(); Renderer.drawMapScreen(m, null, null);
    if (!sn) return;
    m.revealSecret(); Renderer.drawMapScreen(m, sn.id, null);
    ['cache', 'wreck', 'haven'].forEach(k => { sn.secretKind = k; [0, 1.3].forEach(t => NodeView.draw(ctx, sn, { sectorMap: m, at: { x: 600, y: 300 }, t })); assert(sn.label.length > 3, 'a name'); });
  });
  const sh = new Ship('scout', true, 80, 120);
  Save.updateRun({ scrap: 200 });
  [true, false].forEach(sec => { PrisonView.open(Prison.make(1, 77), sh, { hidden: () => 0, secret: () => sec }); PrisonView.draw(ctx); PrisonView.close(); });
  const st = new Station(1, 5); st.haven = true; st.name = 'Quiet Berth'; st.refusal = () => null;
  PortView.open(st, sh); PortView.draw(ctx); PortView.close();
});

step('update167 — the chart of the moon: every sector\'s ground, unsurveyed, surveyed, lane picked and not, a wanted man in and out of reach, every node hovered', () => {
  Save.load(); Save.startRun();
  [1, 2, 3].forEach(sec => [4242, 8003].forEach(seed => {
    const m = new SectorMap(sec, seed, sec === 1 ? null : 2, 3, true);
    Renderer.drawMapScreen(m, null, null);
    if (m.awaitingStartPick) { m.currentId = m.startNodes[0].id; m.startNodes[0].visited = true; }
    m.unlockNext(); Renderer.drawMapScreen(m, null, null);
    m.revealAll(); m.revealSecret();
    m.nodes.slice(0, 12).forEach(n => Renderer.drawMapScreen(m, n.id, null));
  }));
});

step('update168 — the port as a hull: every kind of port with every hull of ours at its gate, every stall under the pointer, a shut port, a few moments of its people', () => {
  const { PortView, Station, StationScene, SHIP_CATALOG } = sb;
  Save.load(); Save.startRun();
  ['general', 'military', 'science', 'outpost'].forEach((type, k) => Object.keys(SHIP_CATALOG).forEach((key, n) => {
    const st = new Station(1 + k, 300 + n); st.type = type;
    const sh = new Ship(key, true, 80, 120);
    PortView.open(st, sh);
    for (let i = -1; i < 6; i++) {
      const r = i >= 0 ? PortView.stallRect(i) : { x: 1150, y: 680, w: 1, h: 1 };
      Input.mouse.x = r.x + 10; Input.mouse.y = r.y + 10; PortView.update(0.3); PortView.draw(ctx);
    }
    if (n === 0) { st.refusal = () => 'Not here.'; PortView.draw(ctx); }
    assert(StationScene._state().key.startsWith('station_' + type), 'the window shows the kind of port it is');
    PortView.close();
  }));
  Input.mouse.x = -100; Input.mouse.y = -100;
});

step('update182 — FINISH HER!: the call, a FATALITY and a MERCY banner every moment of their time, the Book\'s RECORDS tab (his records, a dark one, none), records on the board', () => {
  const { Commander, Chips, CargoItem, Finish } = sb;
  const cap = Commander.fromCrew({ id: 'f182', name: 'Imhotep', race: 'terra', skills: {} });
  cap.level = 24; cap.karma = 50;
  const g = Chips.board(cap);
  assert(g.place(new CargoItem('record_meltdown'), 3, 0) && g.place(new CargoItem('record_open_hand'), 0, 0) && g.place(new CargoItem('record_ashes'), 4, 0), 'test setup: two papyri and a seal on the board');
  Chips.commit(cap, g);
  Commander.setActive(cap); T.commander = cap;
  const { player, enemy } = (() => { Save.startRun(); const p = new Ship('frigate', true, 80, 120), e = new Ship('enemy_frigate', false, 850, 120); [p, e].forEach(s => s._allocateDefaultPower()); sb.makeEnemyCrew(3).forEach(c => e.addCrew(c)); CombatManager.begin(p, e, 'normal'); return { player: p, enemy: e }; })();
  enemy.hull = 4;
  Finish.update(0.01);
  [0, 0.1, 0.5, 1.9, 2.1].forEach(t => { Finish.draw(ctx); Finish.update(0.4); });
  const seen = capture(ctx, () => Renderer.drawTabletBook(ctx, cap, { tab: 'records', inCombat: true, where: 'combat' }));
  assert(seen.text.some(o => o.t === 'MELTDOWN') && seen.text.some(o => /REACTOR/.test(o.t)), 'the Book shows a record and its recipe');
  Finish.noteHit({ fromPlayer: true, type: 'laser', gun: { id: 1 } }, enemy.rooms.find(r => r.type === 'reactor'));
  Finish.noteHit({ fromPlayer: true, type: 'laser', gun: { id: 2 } }, enemy.rooms.find(r => r.type === 'reactor'));
  assert(Finish.banner()?.word === 'ECLIPSE', 'a FATALITY fired');
  for (let t = 0; t < 4.5; t += 0.3) { Finish.draw(ctx); Finish.update(0.3); }
  cap.karma = 90;
  Renderer.drawTabletBook(ctx, cap, { tab: 'records', where: 'map' });       // a papyrus dark on a saint's board
  Renderer.drawCommanderDossier?.(cap);
  Renderer.drawTabletBook(ctx, Commander.fromCrew({ id: 'n182', name: 'Nobody', race: 'terra', skills: {} }), { tab: 'records' });
  CombatManager.begin(player, enemy, 'normal');
  enemy.hull = 4; enemy.destroyed = false; enemy.fatality = false; cap.karma = 50; cap.knowledge = 30;
  Finish.update(0.01);
  Finish.noteHit({ fromPlayer: true, type: 'laser', gun: { id: 1 } }, enemy.rooms.find(r => r.type === 'piloting'));
  assert(Finish.banner()?.word === 'QUARTER', 'a MERCY fired');
  for (let t = 0; t < 4.5; t += 0.3) { Finish.draw(ctx); Finish.update(0.3); }
  Finish.pending(); CombatManager.end();
  Commander.setActive(null); T.commander = null;
});

step('update183 — every record\'s scene, every moment of it, the hull listing under CLIPPED WINGS, drawn inside the whole fight', () => {
  const { Commander, Chips, CargoItem, Finish, FINISH } = sb;
  const keys = Object.keys(Chips.RECORDS);
  keys.forEach(key => {
    const cap = Commander.fromCrew({ id: 'sc' + key, name: 'Imhotep', race: 'terra', skills: {} });
    cap.level = 24; cap.karma = 50; cap.knowledge = 10;
    const g = Chips.board(cap), fat = Chips.RECORDS[key].kind === 'fatality';
    assert(g.place(new CargoItem(Chips.recordItemKey(key)), fat ? 4 : 0, 0), 'test setup: ' + key + ' on the board');
    Chips.commit(cap, g);
    Commander.setActive(cap); T.commander = cap;
    Save.startRun();
    const p = new Ship('frigate', true, 80, 120), e = new Ship('enemy_frigate', false, 850, 120);
    [p, e].forEach(s => s._allocateDefaultPower()); sb.makeEnemyCrew(3).forEach(c => e.addCrew(c));
    T.playerShip = p; T.enemyShip = e; T.STATE = 'combat';
    CombatManager.begin(p, e, 'normal');
    e.hull = 4; Finish.update(0.01);
    const R = (t) => e.rooms.find(r => r.type === t) ?? e.rooms[0];
    const hit = (t, type = 'laser', id = 1) => Finish.noteHit({ fromPlayer: true, type, gun: { id } }, R(t));
    if (key === 'meltdown') { hit('reactor', 'laser', 1); hit('reactor', 'laser', 2); }
    if (key === 'vaporized') { hit('shields', 'beam', 1); hit('shields', 'laser', 2); }
    if (key === 'clipped_wings' || key === 'white_flag') { hit('engines'); hit('piloting'); }
    if (key === 'hindenburg') { e.rooms.slice(0, 2).forEach(r => e.fires.start(r.id, r.cx, r.cy)); hit('engines', 'missile'); }
    if (key === 'ashes') { hit('weapons', 'laser', 1); hit('weapons', 'laser', 2); hit('weapons', 'laser', 3); }
    if (key === 'stand_down') { hit('weapons', 'ion'); hit('shields'); }
    if (key === 'open_hand') hit('piloting');
    if (key === 'sanctuary') { hit('weapons'); hit('weapons'); hit('weapons'); }
    if (key === 'white_flag') for (let i = 0; i < 33; i++) Finish.update(0.1);
    assert(Finish.scene()?.key === key, `${key}: its scene runs (${Finish.scene()?.key})`);
    for (let t = 0; t < FINISH.LENGTH[key] + 0.4; t += 0.35) { Finish.drawScene(ctx); T._drawCombat(ctx); Finish.update(0.35); }
    Finish.pending(); Finish.clearBanner(); CombatManager.end();
  });
  Commander.setActive(null); T.commander = null; T.enemyShip = null; T.STATE = 'map';
});

step('update184 → 296 — the bar sends you to Mei in Central Dome; her café at the base; the Book\'s HEARD OF cards and its CHRONICLE, the archive event', () => {
  const { Commander, Station, PortView, EVENTS, Base, Lore } = sb;
  Save.startRun(); Save.updateRun({ scrap: 500 });
  const sh = new Ship('frigate', true, 80, 120);
  const st = new Station(2, 4242, { type: 'science' });
  PortView.open(st, sh); PortView.openBar();
  const seen = capture(ctx, () => PortView.draw(ctx));
  assert(!seen.text.some(o => /ASK MEI/.test(o.t)) && seen.text.some(o => /Moon Dust Caf/.test(o.t)), 'no Mei at a port\'s bar — the barman sends you home to her');
  PortView.close();
  const cap = Commander.fromCrew({ id: 'h184', name: 'Imhotep', race: 'terra', skills: {} });
  cap.level = 24; cap.heard = ['meltdown', 'white_flag', 'sanctuary'];
  const b = capture(ctx, () => Renderer.drawTabletBook(ctx, cap, { tab: 'records', where: 'map' }));
  assert(b.text.filter(o => /HEARD OF/.test(o.t)).length === 3, 'three HEARD OF cards');
  Renderer.drawEventPopup(EVENTS.find(e => e.id === 'research_archive'), -1);
  Base.notePage('a1_frame', 'win'); Base.notePage('a2_water', 'mei');
  const ch = capture(ctx, () => Renderer.drawTabletBook(ctx, cap, { tab: 'chronicle', where: 'map' }));
  assert(ch.text.some(o => /The third ring/.test(o.t)) && ch.text.some(o => /not found yet/.test(o.t)), 'the CHRONICLE tab: pages found, pages not');
  const pg = capture(ctx, () => Renderer.drawTabletBook(ctx, cap, { tab: 'chronicle', where: 'map', page: 'a2_water' }));
  assert(pg.text.some(o => /Forty litres/.test(o.t)) && pg.text.some(o => /ALL PAGES/.test(o.t)), 'a page, read');
  const bp = capture(ctx, () => Renderer.drawChronicle(ctx, {}));
  assert(bp.text.some(o => /THE CHRONICLE/.test(o.t)) && bp.text.some(o => /CLOSE/.test(o.t)), 'the Chronicle over the base');
  assert(Lore.PAGES.length >= 8, 'stage A written');
});

step('update328 — the moon up close: the globe turned to the far side and back, every mark, both panels; the hangar with a locked hull', () => {
  const { Moon, MoonView } = sb;
  MoonView.open('luna');
  const zs = [];
  const a = capture(ctx, () => MoonView.draw(ctx, 1280, 720, zs));
  assert(a.text.some(o => o.t === 'LUNA') && a.text.some(o => o.t === 'HAZARDS IN ITS SKY') && a.text.some(o => o.t === 'THE WAR FOR THE MOON'), 'the moon\'s card and the war');
  assert(zs.some(z => z.act === 'moonPick'), 'the mission to turn to (update329: the way back is the contracts panel\'s)');
  MoonView.setAngles(Math.PI, 0.3);
  const far = capture(ctx, () => MoonView.draw(ctx, 1280, 720, []));
  assert(far.text.some(o => o.t === 'THE FAR SIDE') || far.text.some(o => /STANDS ASIDE/.test(o.t)), 'turned round: the far side, the house that stands aside');
  MoonView.setAngles(0, -1.25);
  capture(ctx, () => MoonView.draw(ctx, 1280, 720, []));
  assert(Moon.territories('luna').every(t => typeof MoonView.subline(t) === 'string'), 'every place has its line');
});

step('Particles.draw', () => Particles.draw(ctx, 1));

// ────────────────────────────────────────────────────────────

console.log('');
if (failures) {
  console.error(`${steps - failures}/${steps} draw steps ok, ${failures} FAILED`);
  process.exit(1);
} else {
  console.log(`${steps} draw steps ok`);
}
