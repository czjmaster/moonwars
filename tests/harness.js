'use strict';
/* Shared Node harness for MoonWars smoke/logic tests.
 * Loads every js/*.js file (dependency order) into one vm context with
 * stubbed DOM/Audio/localStorage, so classes like Ship/CrewMember/
 * Reactor/CombatManager can be exercised directly from Node. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');

// ---- Proxy canvas context: accepts ANY method/property, does nothing ----
/* THE STYLE PROPERTIES ARE VALUES, NOT METHODS.
   The proxy below turns anything non-function into a no-op function,
   which meant `ctx.fillStyle = '#f00'` wrote a string and reading it
   back handed out a function — so every draw test that tried to assert
   a COLOUR was quietly comparing two functions and passing whatever it
   was given. These read back as what was written. */
const CTX_STYLE_PROPS = new Set([
  'fillStyle', 'strokeStyle', 'font', 'textAlign', 'textBaseline',
  'lineWidth', 'lineCap', 'lineJoin', 'globalAlpha', 'globalCompositeOperation',
  'shadowColor', 'shadowBlur', 'shadowOffsetX', 'shadowOffsetY', 'filter',
  'lineDashOffset', 'miterLimit', 'imageSmoothingEnabled', 'direction',
]);

function makeCtx() {
  const handler = {
    get(target, prop) {
      if (prop === 'canvas') return target._canvas;
      if (CTX_STYLE_PROPS.has(prop)) return target[prop];
      if (!(prop in target)) {
        target[prop] = (typeof target[prop] === 'function') ? target[prop] : undefined;
      }
      if (typeof target[prop] === 'function') return target[prop];
      // Any unknown method call → no-op function returning undefined
      return function () { return undefined; };
    },
    set(target, prop, value) { target[prop] = value; return true; },
  };
  const base = {
    _canvas: null,
    /* A REAL-ISH measurement (update40).
       This returned a flat 10 for every string, so anything that lays
       out text by measuring it — `_clip`, the name plates, the
       notification wrapper — was invisible to the whole suite: every
       string "fitted" no matter how long. The game's text is monospace
       at 9-13px, so character count × 6 is close enough to catch a
       label running out of its panel. */
    measureText: (t) => ({ width: String(t ?? '').length * 6 }),
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
    getImageData: () => ({ data: new Uint8ClampedArray(4) }),
    putImageData: () => {},
    save: () => {}, restore: () => {}, beginPath: () => {}, closePath: () => {},
    fill: () => {}, stroke: () => {}, clip: () => {},
    moveTo: () => {}, lineTo: () => {}, arc: () => {}, arcTo: () => {},
    rect: () => {}, roundRect: () => {}, ellipse: () => {}, bezierCurveTo: () => {},
    quadraticCurveTo: () => {}, translate: () => {}, rotate: () => {}, scale: () => {},
    setTransform: () => {}, resetTransform: () => {}, transform: () => {},
    fillRect: () => {}, strokeRect: () => {}, clearRect: () => {},
    fillText: () => {}, strokeText: () => {}, drawImage: () => {},
    setLineDash: () => {}, createPattern: () => ({}),
  };
  return new Proxy(base, handler);
}

// Canvas elements must be REAL instances of the HTMLCanvasElement
// global so animation.js's `f instanceof HTMLCanvasElement` blit guard
// passes for generated sprite frames.
class CanvasElementStub {
  constructor() {
    this.tagName = 'CANVAS';
    this.width = 1280;
    this.height = 720;
    this.style = makeStyle();
    this._ctx = makeCtx();
  }
  getContext() { return this._ctx; }
  addEventListener() {}
  removeEventListener() {}
  getBoundingClientRect() { return { left: 0, top: 0, width: this.width, height: this.height }; }
  toDataURL() { return 'data:,'; }
}

/** Style objects must answer the CSSOM calls real code makes —
 *  setProperty() for CSS custom properties, in particular. */
function makeStyle() {
  const st = {};
  Object.defineProperties(st, {
    setProperty:      { value: (k, v) => { st[k] = v; }, enumerable: false },
    getPropertyValue: { value: (k) => st[k] ?? '', enumerable: false },
    removeProperty:   { value: (k) => { delete st[k]; }, enumerable: false },
  });
  return st;
}

function makeElement(tag) {
  if (tag === 'canvas') return new CanvasElementStub();
  const el = {
    tagName: (tag || 'div').toUpperCase(),
    style: makeStyle(),
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    children: [],
    attrs: {},
    _listeners: {},
    appendChild(child) { this.children.push(child); return child; },
    /* The station screen puts its tab bar BEFORE the content pane, so
       the stub has to answer this too — without it the shop cannot be
       opened from a test at all (update70). */
    insertBefore(child, before) {
      const i = this.children.indexOf(before);
      if (i < 0) this.children.push(child); else this.children.splice(i, 0, child);
      return child;
    },
    removeChild(child) { this.children = this.children.filter(c => c !== child); return child; },
    setAttribute(k, v) { this.attrs[k] = v; },
    getAttribute(k) { return this.attrs[k]; },
    addEventListener(evt, fn) { (this._listeners[evt] = this._listeners[evt] || []).push(fn); },
    removeEventListener() {},
    focus() {}, blur() {}, click() {},
    // ui.js drives the station panel with real DOM queries — the stub
    // has to answer them or a station visit throws mid-test.
    querySelector() { return makeElement('div'); },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 1280, height: 720 }; },
    get innerHTML() { return this._html || ''; },
    set innerHTML(v) { this._html = v; this.children = []; },
    insertAdjacentHTML() {},
    remove() {},
  };
  return el;
}

function makeLocalStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
}

function buildSandbox({ realStart = false, lockedYard = false } = {}) {
  const sandbox = {};
  /* The economy tests start from an empty purse; a new game has 500 CC (update154).
     loadEngine({ realStart: true }) gets the game's own number. */
  if (!realStart) sandbox.MOONWARS_START_CC = 0;
  /* The yard sells every hull to the economy tests (update328: a new game's hulls open act by act, js/moon.js).
     loadEngine({ lockedYard: true }) gets the game's own yard. */
  if (!lockedYard) sandbox.MOONWARS_SHIPS_OPEN = true;
  sandbox.console = console;
  sandbox.Math = Math;
  sandbox.JSON = JSON;
  sandbox.performance = performance;
  sandbox.setTimeout = setTimeout;
  sandbox.clearTimeout = clearTimeout;
  sandbox.setInterval = setInterval;
  sandbox.clearInterval = clearInterval;

  const fakeCanvas = makeElement('canvas');
  const elements = { 'game-canvas': fakeCanvas };

  const document = {
    getElementById: (id) => elements[id] || null,
    createElement: (tag) => makeElement(tag),
    addEventListener: () => {},
    removeEventListener: () => {},
    body: makeElement('body'),
    documentElement: makeElement('html'),
  };
  // ui-overlay / station-screen / station-content etc. resolved lazily
  ['ui-overlay', 'station-screen', 'station-content', 'station-close-btn',
   'loading-screen', 'notif-container'].forEach(id => { elements[id] = makeElement('div'); });

  // Every AudioParam accepts the full scheduling API — the real audio
  // scheduler calls ramps on gain AND frequency.
  const audioParam = (v = 0) => ({
    value: v,
    setValueAtTime() { return this; },
    setTargetAtTime() { return this; },
    setValueCurveAtTime() { return this; },
    linearRampToValueAtTime() { return this; },
    exponentialRampToValueAtTime() { return this; },
    cancelScheduledValues() { return this; },
  });
  const audioNode = (extra = {}) => Object.assign({
    connect() { return this; }, disconnect() { return this; },
    start() {}, stop() {},
  }, extra);

  const AudioContextStub = function () {
    return {
      createGain: () => audioNode({ gain: audioParam(1) }),
      createOscillator: () => audioNode({ frequency: audioParam(440), detune: audioParam(0), type: 'sine' }),
      createBufferSource: () => audioNode({ buffer: null, playbackRate: audioParam(1), loop: false }),
      createBuffer: (ch = 1, len = 1) => ({ getChannelData: () => new Float32Array(len), length: len }),
      createBiquadFilter: () => audioNode({ frequency: audioParam(350), Q: audioParam(1), gain: audioParam(0), type: 'lowpass' }),
      createDynamicsCompressor: () => audioNode({
        threshold: audioParam(-24), knee: audioParam(30), ratio: audioParam(12),
        attack: audioParam(0.003), release: audioParam(0.25),
      }),
      createStereoPanner: () => audioNode({ pan: audioParam(0) }),
      createWaveShaper: () => audioNode({ curve: null, oversample: 'none' }),
      destination: audioNode(),
      sampleRate: 44100,
      currentTime: 0,
      state: 'running',
      resume: () => Promise.resolve(),
      suspend: () => Promise.resolve(),
      close: () => Promise.resolve(),
    };
  };

  const windowStub = {
    addEventListener: () => {},
    removeEventListener: () => {},
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 1,
    AudioContext: AudioContextStub,
    webkitAudioContext: AudioContextStub,
    requestAnimationFrame: (fn) => setTimeout(() => fn(performance.now()), 16),
    cancelAnimationFrame: (id) => clearTimeout(id),
    localStorage: makeLocalStorage(),
    location: { href: 'http://localhost/' },
  };

  sandbox.window = windowStub;
  sandbox.document = document;
  sandbox.localStorage = windowStub.localStorage;
  sandbox.navigator = { userAgent: 'node-test' };
  sandbox.requestAnimationFrame = windowStub.requestAnimationFrame;
  sandbox.cancelAnimationFrame = windowStub.cancelAnimationFrame;
  sandbox.AudioContext = AudioContextStub;
  // animation.js guards its blits with `f instanceof HTMLCanvasElement
  // || f instanceof ImageBitmap` — both globals must EXIST or the draw
  // throws ReferenceError. Sprite frames made by document.createElement
  // ('canvas') are instances of the stub class, so blits still run.
  sandbox.HTMLCanvasElement = CanvasElementStub;
  sandbox.ImageBitmap = class ImageBitmap {};
  sandbox.Image = class Image { constructor() { this.width = 0; this.height = 0; } };
  sandbox.OffscreenCanvas = class OffscreenCanvas {
    constructor(w, h) { this.width = w; this.height = h; }
    getContext() { return makeCtx(); }
  };

  vm.createContext(sandbox);
  return sandbox;
}

const LOAD_ORDER = [
  'utils', 'palette', 'richtext', 'uikit', 'uitrim', 'flightkit', 'input', 'audio', 'assets', 'particles', 'animation', 'crewart', 'crew2data', 'crew2pdata', 'crewlayers', 'weaponart', 'pixfx', 'lightfx', 'camera', 'iso', 'isobase', 'blueprint', 'lens',
  'save', 'lore', 'story', 'storyview', 'moduletips', 'drill', 'crew', 'zerog', 'robots', 'pests', 'commander', 'captaintree', 'systems', 'weapons', 'oxygen', 'fire', 'breach',
  'elevator', 'drones', 'fighters', 'chips', 'cargo', 'ship', 'combat', 'patrol', 'boss', 'crewtalk', 'finish', 'finishfx', 'eva', 'chase', 'tanks', 'console', 'crewarms', 'map', 'mapterrain', 'mapart', 'combatground', 'station', 'base', 'radio', 'preflight', 'moon', 'moonview',
  'basescreen', 'lootscreen', 'wreck', 'renderer', 'ui', 'eventview', 'nodeview', 'rewardview', 'portview', 'dockart', 'prisonview', 'stationhull', 'townview', 'game',
];

// vm.runInContext top-level `const`/`let`/`class` bindings live in the
// context's lexical environment — visible to LATER runInContext calls,
// but NOT as own-properties of the sandbox object itself, so the Node
// host side (this test file) can't reach them directly. Hoist every
// top-level declaration onto globalThis so both sides can see it.
function hoistNames(src) {
  const names = new Set();
  const re = /^(?:const|let|class|function)\s+([A-Za-z_$][\w$]*)/gm;
  let m;
  while ((m = re.exec(src))) names.add(m[1]);
  if (!names.size) return src;
  const footer = '\n;(function(){ ' +
    [...names].map(n => `try { globalThis.${n} = ${n}; } catch(e) {}`).join(' ') +
    ' })();\n';
  return src + footer;
}

// Game is one big IIFE that only exports { init } — everything the
// boarding/derelict logic lives in is private. For TESTS ONLY we widen
// that export in-memory (the shipped file is never touched) so the
// suite can drive combat directly instead of faking a browser.
/* The WHOLE public return, verbatim — the harness swaps it for a
   wider one, so it must match what game.js actually writes, closing
   brace and all. A partial match would leave the tail of the real
   object dangling after the replacement. */
const GAME_EXPORT = `return {
    init,
    hasCommander: _hasCommander,
    ordersOpen: _ordersOpen,                                  // update310
    boardingOut: () => !!_boardingParty,                      // a party of ours crossing (update375, the lesson on boarding)
    /* WHICH SCREEN IS UP. One word, read-only. The promotion screen
       is the first full-screen panel with no module of its own to
       ask (\`LootScreen.isOpen()\` and friends answer for the rest),
       and a browser test that cannot see it would have to guess. */
    state: () => STATE,
  };`;
// `typeof` guards keep the harness loadable against an OLDER game.js
// that predates a helper — the baseline run then fails on the specific
// assertion instead of blowing up at load time.
const T_REF = (n) => `get ${n}() { return typeof ${n} !== 'undefined' ? ${n} : undefined; }`;
const GAME_TEST_EXPORT = `return { init, hasCommander: _hasCommander, ordersOpen: typeof _ordersOpen !== 'undefined' ? _ordersOpen : undefined, boardingOut: () => !!(typeof _boardingParty !== 'undefined' && _boardingParty), state: () => STATE, __test: {
  ${['_makeParty', '_updateParty', '_drawParty', '_drawCombat', '_updateCombat',
     '_launchBoarders', '_recallBoarders', '_recoverBoarders', '_returnBoarder',
     '_resolveEvent', '_crewClickResolve', '_playerCrewAliveCount',
     '_enemyCrewAliveCount',
     '_recallRect', '_retreatRect', '_activateCloak',
     '_travelTo', '_onWin', '_startCombat', '_spawnEnemy',
     '_maybeSOS', '_openBase', '_updateBase', '_startContract',
     '_openHold', '_openWreckLoot', '_updateLoot', '_unpackCargo', '_holdBtnRect',
     '_mapToggleRect', '_drawMapToggle', '_drawObjectives', '_drawMenuConfirm',
     '_openWeaponLocker', '_queueWeaponLocker', '_syncAmmo', '_addMissiles',
     '_openPackScreen', 'DRIFTING', '_salvageDrift', 'CUT_BAR', '_houseFacts', 'CORP_PICK', '_openCpuBoard', '_awardChip', '_bossJustBeaten',
     '_payBossChip',
     '_recoverBoarders', '_finishDowned',
     '_saveStations', '_returnToStations', '_updateStation', '_saveShip', '_continueRun',
     '_creditCrew',
     '_crewUnderCursor', '_crewMouseUpdate',
     '_updateDocking', '_beginDocking', '_startWreckBoarding', '_wreckCleared',
     '_clearWreckMode', '_armScuttle', '_scuttleHulk', '_scuttleTick', '_scuttleReady',
     '_ratChance', '_rollForRats', '_syncFuel', '_addFuel', '_burnFuel', '_fuelAboard',
     '_canRetreat', '_jumpRefusal', '_startEvac', '_tickEvac', '_completeEvac', '_podSeconds',
     '_podRect', '_drawEvac', '_updateOptions', '_drawOptions', '_optValue', '_optMuted', '_paletteMode', '_applyPalette', '_optBackRect', '_optMuteRect',
     '_purgeIntruders', '_setAllDoors', '_hasCommander', '_needCommander', '_orderRefused', '_payOrder', '_chairEmpty',
     '_openPromo', '_drawPromo', '_updatePromo', '_promoRects', '_checkPromo',
     '_drawEvent', '_drawEventResult', '_eventResultRects', '_resultTiles', '_outcomeSnapshot', '_outcomeDiff', '_drawJumpPrompt', '_jumpPromptRect', '_jumpPrompt', '_eventReporter', '_foeSpeaker', '_handleDoorClick', '_updateDossier',
     '_giveOrder', '_boardRect', '_handlePowerBarClick',
     '_bagWantedCommander', '_maybeParley', '_parleyRefusal', '_openBlackMarket', '_spawnEnemy',
     '_seatCaptives',
     '_boardPassenger', '_watchPassengers', '_deliverJobs', '_settleJobs', '_menuActsFor',
     '_boardConvicts', '_revealJobRoutes', '_openPrison', '_updatePrison',
     '_openSecret', '_havenize',
     '_payRunGoals', '_unpackCargo', '_bodyUnderCursor', '_bodyMenuHit', '_bodyMenuBody', '_menuActsFor',
     '_finishContract', '_dockAtBase', '_nextSector', '_onLose',
     '_draw', '_update', '_updateMap', '_loop', '_cycleCrew', '_mapView',
     '_step', '_canPause', '_drawPause', '_relieveInRoom', '_openCpuBoard',
     '_drawMenu', '_updateMenu', '_menuRect', '_menuStatus', '_menuHullKey', '_menuFlyby', '_menuShipFor',
     '_newGame', '_portPlan', '_menuHasGame', '_startNewGame', '_menuConfirmRects', '_filmsOn', '_optFilmsRect', '_optTutorialRect', 'OPT_KIT', '_optRowRect', 'OPT_SW', '_drawOptionsKit', '_optShakeRect', '_shakeOn', '_tutorialOn', '_hitsCrew', '_crewMid', '_menuFoeShip', '_menuFightTick', '_menuFight', '_menuFightCfg', '_menuHullRect', '_menuToConvoy', '_menuShipSource', '_menuChaseCfg', '_menuChaserKey', '_updateSalvage', '_openPort', '_openStall', '_openCounter', '_openBroker', '_openGunsmith', '_hireAtBar', '_portService', '_leavePort', '_redock', '_atPort', '_dockRect', '_portRecord', '_finishMercy', '_awardRecord', '_payBossChip', '_spawnSalvage', '_salvageCrateAt', '_drawSalvage', '_crateArtState', '_crateLights', '_drawPaintedCrate', '_orderSalvage', '_searchBody', '_orderSearch', '_searchErrandTick', '_probeBtnRect', '_launchProbe', '_probesAboard', '_castOff', '_airlockRoute', '_sideLocks', '_swapBays', '_salvageHatch', '_wreckDockRoomIds', '_survivorTick', '_updateLanding', '_drawLanding', '_homeLanding', '_landing', '_sortDockLeft', '_dockLeft', '_updateOutcome', '_leavePrison', '_prisonLeaving', '_showShipAfterTakeOff', '_mapNudge', '_foeBodyUnderCursor', '_foeHands', '_bodyGrid', '_addAir', '_fuelGainMessage', '_patrolEvent', '_fitPatrol', '_veteranPatrol', '_drawTractor', '_jumpMotto', '_homeAgain', '_haroldCount', '_drawHaroldRadio', '_chroniclePage', '_storyCard', '_drawStoryCard', '_runStory', '_storyBoarders', '_storyRecord', '_storyPurse', '_storyMortal', '_storyFinale', '_storyFinishPending', '_storyScene', '_updateStoryScene', '_tree', '_openTree', '_updateTree', '_drawTree',
     '_seatWantedPirate', '_lockUpCommander', '_bagCommander', '_seatWarlord', '_wantedOnThisNode', '_maybeNegotiate', 'STOW', 'ALLY', '_allyNode', '_meetAlly', 'PICK_KIT', '_pickKit', '_rewardPickRects', '_drawRewardPick', '_holdGoods', '_goodsName', 'FIRST_STAY', 'FOE_ON_MAP', '_foeOf', '_rollHull', '_noteBeaten', 'RESULT_COL', '_resultWords', '_stowTick', '_runTaken', '_takeMercyPrisoners', '_treePurse', '_promo', '_fightersHome', '_fighterJumpOk', '_leaveFight', '_offerCards', '_offerWords', '_storyBeat', '_storyGoal', '_storyPay', '_drawObjectives', '_corpPickDue', '_openCorpPick', '_updateCorpPick', '_drawCorpPick', '_corpCardRect', '_houseMeets', '_houseEvent', '_underPlate', '_worldMouse', '_onScreen', '_salvageSpot', '_drawTractor', '_salvagePick', '_salvageOff', '_salvageRefusal', '_canWalkTo', '_lockInside', 'MUSTER', '_adriftOf', '_bagRoom', '_patrolLook', '_flightKit', '_menuRefusal', '_drawMap'].map(T_REF).join(',\n  ')},
  get menuConfirm() { return typeof _menuConfirm !== 'undefined' ? _menuConfirm : undefined; },
  set menuConfirm(v) { try { _menuConfirm = v; } catch (e) {} },
  get paused() { return _paused; },          set paused(v) { _paused = v; },
  get mottoGap() { return typeof _mottoGap !== 'undefined' ? _mottoGap : undefined; },   set mottoGap(v) { try { _mottoGap = v; } catch (e) {} },   // update294
  set _storyCard(v) { try { _storyCard = v; } catch (e) {} },   set _storyScene(v) { try { _storyScene = v; } catch (e) {} },   // update302
  set _tree(v) { try { _tree = v; } catch (e) {} },   // update306
  get sectorMap() { return _sectorMap; },    set sectorMap(v) { _sectorMap = v; },
  get mapHover() { return typeof _mapHover !== 'undefined' ? _mapHover : undefined; },   get mapPeek() { return typeof _mapPeek !== 'undefined' ? _mapPeek : undefined; },   // update393
  set sosFightPending(v) { try { _sosFightPending = v; } catch (e) {} },
  get derelictOfferedSupported() { return typeof _derelictOffered !== 'undefined'; },
  get wreckMode() { return _wreckMode; },      set wreckMode(v) { _wreckMode = v; },
  get wreckLooted() { return _wreckLooted; },
  get isoEnd() { return _isoEnd; },
  get scene3() { return _scene3; }, _isoOpen, _isoShut, _isoWatch, _isoRules, _isoHome, _isoFits, _opt3DRect,
  set mapView(v) { _mapView = v; },
  get STATE() { return STATE; },            set STATE(v) { STATE = v; },
  get commander() { return typeof _commander !== 'undefined' ? _commander : undefined; },
  set commander(v) { try { _commander = v; } catch (e) {} },
  get playerShip() { return _playerShip; },  set playerShip(v) { _playerShip = v; },
  get enemyShip() { return _enemyShip; },    set enemyShip(v) { _enemyShip = v; },
  get boardingParty() { return _boardingParty; }, set boardingParty(v) { _boardingParty = v; },
  get enemyParty() { return _enemyParty; },  set enemyParty(v) { _enemyParty = v; },
  get event() { return _event; },            set event(v) { _event = v; },
  get eventResult() { return typeof _eventResult !== 'undefined' ? _eventResult : undefined; },
  set eventResult(v) { try { _eventResult = v; } catch (e) {} },
  get counterBoarded() { return _counterBoarded; },
  set counterBoarded(v) { _counterBoarded = v; },
  get chaseScroll() { return typeof _chaseScroll !== 'undefined' ? _chaseScroll : undefined; },
  advanceChaseScroll: (dt) => _advanceChaseScroll(dt),
  get bodyMenu() { return typeof _bodyMenu !== 'undefined' ? _bodyMenu : undefined; },
  set bodyMenu(v) { try { _bodyMenu = v; } catch (e) {} },
  get dossier() { return typeof _dossier !== 'undefined' ? _dossier : undefined; },
  set dossier(v) { try { _dossier = v; } catch (e) {} },
  get derelictOffered() { return typeof _derelictOffered !== 'undefined' ? _derelictOffered : undefined; },
  set derelictOffered(v) { try { _derelictOffered = v; } catch (e) {} },
  get station() { return typeof _station !== 'undefined' ? _station : undefined; },
  set station(v) { try { _station = v; } catch (e) {} },
  get portMode() { return typeof _portMode !== 'undefined' ? _portMode : undefined; },
  get prison() { return typeof _prison !== 'undefined' ? _prison : undefined; },
  get queuedRecords() { return typeof _queuedRecords !== 'undefined' ? _queuedRecords : undefined; },
  set prison(v) { try { _prison = v; } catch (e) {} },
} };`;

function exposeGameInternals(src) {
  if (!src.includes(GAME_EXPORT)) {
    throw new Error('harness: game.js export signature changed — update GAME_EXPORT');
  }
  return src.replace(GAME_EXPORT, GAME_TEST_EXPORT);
}

function loadEngine({ stopBefore, realStart = false, lockedYard = false } = {}) {
  const sandbox = buildSandbox({ realStart, lockedYard });
  for (const name of LOAD_ORDER) {
    if (stopBefore && name === stopBefore) break;
    const file = path.join(ROOT, 'js', name + '.js');
    let src = fs.readFileSync(file, 'utf8');
    if (name === 'game') src = exposeGameInternals(src);
    vm.runInContext(hoistNames(src), sandbox, { filename: file });
  }
  /* The ducts are painted once and stamped on a real page (update189); the
     tests read every stroke of them, so here they are drawn stroke by stroke.
     A test of the stamping turns it back on for itself. */
  /* THE TANK GATE (update201): a hull leaves the base only with something in
     her tanks. Every suite written before it launches factory-fresh hulls, dry;
     the gate is opened for them, and the tests of the gate close it again. */
  if (sandbox.Base?.TANK_GATE) sandbox.Base.TANK_GATE.on = false;
  /* …and the take-off before the map (update201) would hold their launches 5 s */
  if (sandbox.BaseScreen?.DEPART) sandbox.BaseScreen.DEPART.on = false;
  if (sandbox.Preflight?.CFG) sandbox.Preflight.CFG.on = false;      // update390: her modules waking before the lift-off, the radio; their own tests switch them on
  if (sandbox.Radio?.LOOK) sandbox.Radio.LOOK.on = false;
  if (sandbox.BaseScreen?.HELM_GATE) sandbox.BaseScreen.HELM_GATE.on = false;   // nobody at the helm, no start (update208)
  if (sandbox.Renderer?.CREW_LOOK) sandbox.Renderer.CREW_LOOK.on = false;   // update354 (see below)
  if (sandbox.Renderer?.CONSOLE_LOOK) sandbox.Renderer.CONSOLE_LOOK.on = false;
  if (sandbox.Renderer?.HUD_LOOK) sandbox.Renderer.HUD_LOOK.on = false;
  if (sandbox.MoonView?.BG) sandbox.MoonView.BG.on = false;   // update361: no moon painted in the background of a test
  if (sandbox.UIKit?.SKIN && !process.env.GOLD) sandbox.UIKit.SKIN.on = false;   // update379: obsidian and gold; its own tests switch it on
  if (sandbox.UIKit?.SKIN && !process.env.GOLD) sandbox.UIKit.SKIN.trim = null;   // update392: the goldsmith's finish on it (js/uitrim.js); the suites of 379+ read the plain gold lines, its own tests switch it on
  if (sandbox.Renderer?.RADIAL) sandbox.Renderer.RADIAL.on = false;      // update381: the wheel, one size of card, the drifting wreckage, chapter 1 first, icons in the tips — their own tests switch them on
  if (sandbox.BaseScreen?.LO_CARDS) sandbox.BaseScreen.LO_CARDS.std = false;
  if (sandbox.Game?.__test?.DRIFTING) sandbox.Game.__test.DRIFTING.on = false;
  if (sandbox.Game?.__test?.CUT_BAR) sandbox.Game.__test.CUT_BAR.TOP = false;
  if (sandbox.Commander?.SYNDICATE) sandbox.Commander.SYNDICATE.on = false;      // update383: the pirates' skull; its own tests switch it on
  if (sandbox.ModuleTips?.FL) sandbox.ModuleTips.FL.pause = false;      // update383: SPACE before the first shot; its own tests switch it on
  if (sandbox.Game?.__test?.STOW) sandbox.Game.__test.STOW.on = false;      // update383: stowaways at once, as the old suites have it
  /* update384: the houses' paint and people, the ally on the chart, the two new windows; its own tests switch them on */
  if (sandbox.Game?.__test?.ALLY) sandbox.Game.__test.ALLY.on = false;
  if (sandbox.Game?.__test?.FOE_ON_MAP) sandbox.Game.__test.FOE_ON_MAP.on = false;   // update393: the map's seed draws a fight's hull; the old suites roll her at the door, its own tests switch it on
  if (sandbox.Game?.__test?.PICK_KIT) sandbox.Game.__test.PICK_KIT.on = false;          // update394: the reward pick in the finish, the result's living picture, the modules' signs, the still sky in one picture — their own tests switch them on
  if (sandbox.RewardView?.LOOK) sandbox.RewardView.LOOK.stage = false;
  if (sandbox.MODULE_SIGN) sandbox.MODULE_SIGN.on = false;
  if (sandbox.Renderer?.STILL_SKY) sandbox.Renderer.STILL_SKY.on = false;
  if (sandbox.FlightKit?.LOOK) sandbox.FlightKit.LOOK.on = false;                    // update395: the flight panels in the windows' finish; the suites of 196–394 read the consoles of her yard, its own tests switch it on
  if (sandbox.JumpScene?.FLOW) sandbox.JumpScene.FLOW.on = false;                    // update395: the jump that cannot be clicked away, the motto in the stream; the old suites skip films whole
  if (sandbox.MapArt?.LOOK) sandbox.MapArt.LOOK.on = false;                          // update393: the chart as a photograph; the old suites read the painted sheet of update167
  if (sandbox.Game?.__test?.RESULT_COL) sandbox.Game.__test.RESULT_COL.on = false;
  if (sandbox.Renderer?.REPORT) sandbox.Renderer.REPORT.on = false;
  if (sandbox.Story?.OURS) sandbox.Story.OURS.on = false;
  if (sandbox.Story?.CAST) sandbox.Story.CAST.on = false;      // update385
  if (sandbox.TownView?.OURS) sandbox.TownView.OURS.on = false;
  if (sandbox.UIKit?.HOUSE_PAINT) sandbox.UIKit.HOUSE_PAINT.on = false;
  if (sandbox.Renderer?.SPEC) sandbox.Renderer.SPEC.on = false;   // update392: the specialist's star and ring; the old suites count what stands on the skill rows, its own tests switch it on
  if (sandbox.Lens?.VIEW) sandbox.Lens.VIEW.on = false;      // update391: the fight seen from further away; the old suites read the hulls' pixels off the screen, its own tests switch it on
  if (sandbox.FIRST_RUN) sandbox.FIRST_RUN.on = false;
  if (sandbox.ModuleTips?.WORDS) sandbox.ModuleTips.WORDS.icons = false;
  if (sandbox.UIKit?.V57) Object.keys(sandbox.UIKit.V57).forEach(k => { sandbox.UIKit.V57[k] = false; });   // the v57 windows (update357+): the old suites read them as they were; their own tests switch each on   // the top plate, the objectives and the log in her frame (update356): its own tests switch it on   // the guns on a plate (update355): the old suites read the loose cards; its own tests switch it on   // the crew list and his card in the console's dress (update354): the old suites read them as they were; its own tests switch it on
  if (sandbox.Renderer?.FOE_CONSOLE) sandbox.Renderer.FOE_CONSOLE.mini = false;   // her minimal console (update333): the old suites read the full block; its own tests switch it on
  if (sandbox.BaseScreen?.MOON_PICK) { sandbox.BaseScreen.MOON_PICK.on = false; sandbox.BaseScreen.MOON_PICK.auto = false; }
  if (sandbox.BaseScreen?.V59) Object.keys(sandbox.BaseScreen.V59).forEach(k => { sandbox.BaseScreen.V59[k] = false; });   // the v59 rooms (update362)
  if (sandbox.Drill?.DRILL) sandbox.Drill.DRILL.on = false;
  if (sandbox.PortView?.KIT) sandbox.PortView.KIT.on = false;   // update368: the port's windows in the kit; its own tests switch it on   // update366: chapter 1's drill on her decks; its own tests switch it on
  if (sandbox.Game?.__test?.OPT_KIT) sandbox.Game.__test.OPT_KIT.on = false;   // update373: the options in the kit; its own tests switch it on
  if (sandbox.LootScreen?.KIT) sandbox.LootScreen.KIT.on = false;   // update365: the hold's screen in the kit's panels and buttons; its own tests switch it on
  if (sandbox.BaseScreen?.KIT) sandbox.BaseScreen.KIT.on = false;   // the v40 kit's windows (update335): the old suites read the windows as they were; its own tests switch it on
  if (sandbox.ModuleTips?.LESSON) sandbox.ModuleTips.LESSON.on = false;   // the gunnery lesson (update333): the old suites see the plain WEAPONS card; its own tests switch it on   // the mission picked on the moon's map before LAUNCH (update333): its own tests switch it on
  if (sandbox.DockArt?.PORT_SEQ) sandbox.DockArt.PORT_SEQ.on = false;   // the port's landing (update205)
  if (sandbox.DockArt?.HOME_SEQ) sandbox.DockArt.HOME_SEQ.on = false;   // the home landing, the ship view after take-off, the hold after the report (update214)
  if (sandbox.Ship?.FOE_AWAY) sandbox.Ship.FOE_AWAY.on = false;   // enemy ships fly away from you (update215)
  if (sandbox.Patrol?.LOOK) sandbox.Patrol.LOOK.on = false;      // update395: the scan as it looks now; its own tests switch it on
  if (sandbox.PATROL) sandbox.PATROL.on = false;   // the Lunar Patrol near a sector's end (update231): her own tests switch her on
  if (sandbox.BaseScreen?.HANGAR_EXTRAS) sandbox.BaseScreen.HANGAR_EXTRAS.on = true;   // the hangar's building links and SELL (update253: off in the game; the old suites keep them)
  if (sandbox.SECTOR_GATE) sandbox.SECTOR_GATE.on = false;   // one contract length at a time (update253): its own tests switch it on
  if (sandbox.Ship?.WRECK_SEARCH) sandbox.Ship.WRECK_SEARCH.on = false;   // a wreck's room searched over seconds (update287): its own tests switch it on
  if (sandbox.BROOD) sandbox.BROOD.CHANCE = 0;   // the brood mother (update287): its own tests put her aboard
  if (sandbox.Ship) { sandbox.Ship._cacheVentsReal = sandbox.Ship.cacheVents; sandbox.Ship.cacheVents = () => false; }
  return sandbox;
}

module.exports = { loadEngine, buildSandbox, LOAD_ORDER, makeCtx, exposeGameInternals };
