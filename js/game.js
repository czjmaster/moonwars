/* ============================================================
   MOON WARS — game.js  (clean rewrite)
   ============================================================ */
'use strict';

const Game = (() => {

  // ── State ─────────────────────────────────────────────────
  let STATE        = 'menu';   // menu | map | combat | event | station | outcome
  let _prevTime    = 0;
  let _paused      = false;

  let _playerShip  = null;
  let _enemyShip   = null;
  let _sectorMap   = null;
  let _station     = null;
  let _prison      = null;      // the prison we are tied up at (update163)
  let _event       = null;
  let _outcomeType = null;
  let _outcomeScrap= 0;
  let _outcomeTimer= 0;
  let _dockRep     = null;   // what the last docking reported (update180: the summary)

  // GRAVEYARD used to be here. The memorial is a tab in the base now —
// THE HILL — where it sits beside the barracks it is the other half of,
// so the menu no longer needs its own door to a list of the dead.
/* CONTINUE LIVES IN THE BASE NOW (update57). The title screen asked
   the player to decide between "enter the base" and "carry on the
   contract" before he could see the state of either — and a contract
   in the air is a fact ABOUT the base: the hangar is short a hull and
   the barracks is short a crew until it comes home. Two doors, and the
   base is the room they both open into. */
/* CONTINUE GOES ON, NEW GAME BEGINS (update329, jj 13.12 19:41: „ENTER BASE powinno tylko działać do kontynuacji, a NEW
   GAME — restart albo zaczynamy nową”): the first door only opens a game you have; NEW GAME (asked first when there is
   one to lose) wipes and goes straight on to your house and the base. */
const MENU_ITEMS = ['ENTER BASE','OPTIONS','NEW GAME'];   // the first door keeps its name: CONTINUE is the contract's, in the base (update57)
/* THE BUILD ON THE TITLE SCREEN (update254, jj 23.11): 0.<update> until the release (then 1.0.0). Raised with
   every package. */
const GAME_VERSION = '0.411';
const MENU_VERSION_COL = '#9fc4ea';   // the build's line in the menu's corner: light, readable on the dark (update291)
/* THE TITLE SCREEN (update123, jj: "co do menu zrób to, co napisałeś"):
   your own hull drifting past the Moon with its roof on, a line under
   ENTER BASE saying what is waiting in there, and NEW GAME — behind a
   question, because it wipes the save. */
/* THE TITLE SCREEN, RE-LAID (update320, jj 12.12: „butony w innym miejscu, aby bardziej centralne były statki, które się
   strzelają — teraz za bardzo na dole są; i zamiast księżyca ma być słońce"): the three buttons in one ROW along the foot
   (`bottom` px from the bottom edge, `gap` between them), the chase through the MIDDLE of the screen (flyY 0.56), the
   Sun up on the right (Renderer.drawMenuSky). */
const MENU_LAYOUT = { row: true, bottom: 112, gap: 28, w: 200, h: 40, flyT: 48, flyY: 0.56, flyScale: 0.72 };
/* THE CHASE (update125, jj: "powinien ścigać jakiś jeden duży mniejszego
   i powinni strzelać do siebie" — and then: "ten statek powinien być tej
   samej wielkości … wziąć najlepszy statek jaki mamy w hangarze, aby
   ścigał tego zwykłego"). The best hull the shipyard sells chases the
   one you fly, both at the same size, trading fire as they cross the
   screen under the buttons. */
/* where each state of the painted button sits on its 1024×512 sheet (update324, guide_przyciski.png) */
const MENU_BTN_SLOTS = [[56, 60], [568, 60], [56, 300], [568, 300]];
const MENU_CHASE = { foeScale: 0.72, gap: 195 };   // 0.6 → 0.72 with the chase in the middle (update320)
/* A REAL FIGHT IN THE CHASE (update131, jj: "menu: prawdziwa walka w
   pościgu — nowe bronie i osłony; po najechaniu widać wnętrze"). Every
   gun on both hulls charges and fires its own shot — the same bodies,
   muzzle flashes, blasts and honeycomb shields as a fight — but nothing
   is damaged: a picture, not a contract. Guns charge `chargeScale` of
   their real time (never under `minCharge` s) so the screen stays busy;
   `evade` of the shots miss and fly on; a shield layer that is knocked
   down comes back after `shieldBack` s; a roof lifts at `roofSpeed`/s
   while the pointer is over its hull. */
const MENU_FIGHT = { chargeScale: 0.45, minCharge: 1.8, evade: 0.15,
                     shieldBack: 3.5, roofSpeed: 4, maxShots: 40 };
  let _fatal = '';   // set when a required module could not be loaded

  // ── Screen transition ────────────────────────────────────
  //  Hard cuts between menu / base / map / combat felt jarring; a short
  //  fade sells them as one continuous journey. Purely cosmetic: the
  //  state has ALREADY changed when the fade plays, so nothing can get
  //  stuck behind it.
  let _fadeT = 0;
  const FADE_TIME = 0.28;
  function _beginFade() { _fadeT = FADE_TIME; }
  function _drawFade(ctx) {
    if (_fadeT <= 0) return;
    const a = Math.min(1, _fadeT / FADE_TIME);
    ctx.fillStyle = `rgba(7,8,15,${a * 0.85})`;
    ctx.fillRect(0, 0, Renderer.getWidth(), Renderer.getHeight());
  }
  let _menuHover   = null;
  let _mapHover    = null;
  let _mapPeek     = null;                 // a place under the pointer that is no jump: its card only (update393)

  let _combatTimer = 0;
  let _combatFired = false;
  let _selectedWeapon = null;   // weapon awaiting a target room
  /* The open body menu: which body, and where it was opened. Geometry
     lives in Renderer.bodyMenuRects — this is only the anchor. */
  let _bodyMenu = null;

  // FTL-style crew stations: SAVE snapshots current rooms,
  // RETURN sends everyone back. Session-only (not serialised).
  let _savedStations = null;    // Map crewId → roomId

  // Map screen has two switchable views: sector MAP or the SHIP
  let _mapView = 'map';   // 'map' | 'ship'

  /* ── A FIGHT ENDS ON THE SHIP, NOT ON THE MAP (update93a) ────
   * The player: "po walce gracz sam załącza mapę — nieraz po walce
   * trzeba ponaprawiać albo zmienić coś, więc przeskok na mapę jest
   * negatywny". Every way out of a fight lands in the map state (that
   * is where jumping lives) but with the SHIP in view; [M] / SHOW MAP
   * brings the chart up when he is ready. */
  /** The fight in progress, written into the run (update253) — and struck off. */
  function _markFight(difficulty, nebula, opts = {}) {
    try {
      const run = Save.getRun?.();
      if (!run || !_sectorMap) return;
      Save.updateRun({ fightAt: { sector: run.sector ?? 1, node: _sectorMap.currentId, d: difficulty, n: !!nebula,
                                  o: { patrol: !!opts.patrol, asteroids: !!opts.asteroids, ...(opts.first ? { first: true } : {}), ...(opts.stay ? { stay: true } : {}) } } });
    } catch (e) { /* bookkeeping never stops a fight */ }
  }
  function _clearFight() {
    try { if (Save.getRun?.()?.fightAt) Save.updateRun({ fightAt: null }); } catch (e) { /* */ }
  }
  /* SHE COMES HOME WHEN IT IS OVER (update318, jj 8.12: „po walce w ramach pokoju przyjąłem nagrodę i pozwoliłem im
     odlecieć, ale mój myśliwiec z załogantem zniknął"). A fight that ends — they strike and go, they run, they die — sends
     every fighter of ours still in the air home on her own: RECALL, without being asked. She used to loiter under the
     keel until somebody remembered her, and the jump after it left her and her pilot behind. */
  function _fightersHome() {
    if (typeof Fighters === 'undefined' || !_playerShip || !Fighters.away) return 0;
    let n = 0;
    Fighters.away(_playerShip).forEach(sys => {
      const f = Fighters.of(sys);
      if (f.order === 'recall' || f.state === 'lost') return;
      if (Fighters.order(_playerShip, sys, 'recall', false, null)?.ok !== false) n++;
    });
    return n;
  }
  function _leaveFight(view = 'ship') {
    _fightersHome();                                     // update318
    _clearFight();
    STATE = 'map';
    _mapView = view;
    _jumpPrompt = view === 'map';
  }
  /* A JUMP IS A JUMP (update138, jj: "po walce robię jump, ale dalej
     jestem na mapie w tym samym miejscu — dziwne odczucie; powinno być:
     jak skok, to skok, a nie przedskok i skok"). JUMP after a win, and
     running from a fight, open the CHART with "where to?" over it; the
     node he picks is the jump — the film, the He2, the arrival. Nothing
     is filmed before that, so there is one jump, not two. When THEY
     leave (they flee, they strike), he has not jumped: the ship view. */
  let _jumpPrompt = false;

  /* THE NAMES IN PLAY (update93a) — every hand on our hull, on theirs
     (captives included) and in the barracks. A new name is drawn
     against these, so the same name does not turn up on both sides. */
  /* The men out in the wreckage are on the roster down the left (update93b). */
  if (typeof Renderer !== 'undefined' && Renderer.setEvaCrew) {
    Renderer.setEvaCrew(() => (CombatManager.salvage?.men ?? []).filter(m => m.phase !== 'muster').map(m => m.c));
  }
  if (typeof CrewMember !== 'undefined') {
    CrewMember.namesInPlay = () => {
      const out = [];
      [_playerShip, _enemyShip].forEach(sh => (sh?.crew ?? []).forEach(c => { if (c?.name) out.push(c.name); }));
      try { if (typeof Base !== 'undefined' && Base.takenNames) out.push(...Base.takenNames()); } catch (e) {}
      return out;
    };
  }

  // Boarding parties in transit (player → enemy, enemy → player)
  let _boardingParty = null;   // { crew:[], t, dur }
  let _enemyParty    = null;
  let _counterBoarded = false; // enemy already sent boarders this fight
  let _derelictOffered = false; // already offered the search/destroy choice this fight
  let _noQuarterSaid   = false; // told him once why nobody strikes to him
  /* WANTED_ENCOUNTER_CHANCE IS GONE (update66). It was the odds that a
     rolled commander turned out to be somebody off the board — a
     second answer to a question the MAP now answers, and the two would
     have disagreed the first time either was tuned. The one number
     left is SectorMap.WANTED_ON_MAP. */
  let _fledWait = 0;            // seconds waited for their last shots to land (update209)
  const FLED_SHOTS_MAX = 4;
  let _strandedSaid = false;   // update287: „her boarders are left behind” said once a fight
  let _sosFightPending = false; // this fight was started to take a scavenger's He2
  /* THE COMMANDER FLYING THIS CONTRACT (update43), or null. The very same
     object that sits in Base.commanders() — never a copy of it. */
  let _commander = null;

  // Combat pending behind a negotiation dialog + nebula battle flag
  let _pendingCombat  = null;   // { difficulty, nebula }
  let _nebulaCombat   = false;  // both ships fight at −2 reactor power
  /** How often an asteroid node holds a fight (update100); the rest is a quiet crossing. */
  const ASTEROID_FIGHT_ODDS = 0.7;
  let _surrenderAsked = false;  // enemy already offered surrender this fight
  let _runStory = null;         // the chapter this contract is (update297, js/story.js)
  let _storyFinishPending = false;   // the finale answered: end the contract once its window is closed (update301)
  let _storyScene = null;            // chapter 9's last beacon, played before its window: { t } (update302, StoryView)
  let _storyCard = null;        // its briefing over the map, until clicked away: { ch, t }

  // ── Boot ──────────────────────────────────────────────────
  /** Modules that arrived AFTER the first release of index.html.
   *  If a player copies new js/ files but keeps an old index.html, the
   *  script tags are missing and the game dies the moment it needs
   *  them ("Enter Base" plays a click and nothing happens). Rather
   *  than depend on the player editing HTML, load them ourselves. */
  const LATE_MODULES = [
    { name: 'Base',       src: 'js/base.js' },
    /* update294 — the words of the world: mottos and Mei (a stale index.html has no line for it). */
    { name: 'Lore',       src: 'js/lore.js' },
    /* update297 — the chapters of Act I: a contract with a name, one thing to learn at a time. */
    { name: 'Story',      src: 'js/story.js' },
    /* update302 — how the chapters look: their titles, the last beacon, a chapter closed, the end of Act I. */
    { name: 'StoryView',  src: 'js/storyview.js' },
    /* update304 — Marcus on each module the first time it matters (a new game). */
    { name: 'ModuleTips', src: 'js/moduletips.js' },
    { name: 'Drill',      src: 'js/drill.js' },          // update366: Marcus's drill before chapter 1's first jump
    { name: 'CaptainTree', src: 'js/captaintree.js' },   // update306: the captain's path
    /* update328 — the war for a moon: who holds what, the one mission, He3 off the fields, the yard by act; and the globe. */
    { name: 'Moon',       src: 'js/moon.js' },
    { name: 'MoonView',   src: 'js/moonview.js' },
    { name: 'BaseScreen', src: 'js/basescreen.js' },
    { name: 'Chips',      src: 'js/chips.js' },
    { name: 'CargoGrid',  src: 'js/cargo.js' },
    { name: 'LootScreen', src: 'js/lootscreen.js' },
    { name: 'DockingGame', src: 'js/wreck.js' },
    { name: 'Commander',    src: 'js/commander.js' },
    /* update84 — the rats and spiders moved out of the crew and into
       the ducts, and this is the file they live in now. */
    { name: 'Pest',         src: 'js/pests.js' },
    /* update124 — every man drawn with his own face. */
    { name: 'CrewArt',      src: 'js/crewart.js' },
    /* update126 — the guns, their shots and every hit, painted. */
    { name: 'WeaponArt',    src: 'js/weaponart.js' },
    /* update286 — the pixel effects: hull hits, a ship going up, the jump-out, deck fires. */
    { name: 'PixFX',        src: 'js/pixfx.js' },
    /* update288 — men float in zero-G: drift, bounces, no overlap, a blow throws them. */
    { name: 'ZeroG',        src: 'js/zerog.js' },
    /* update136 — the event window, with a face that talks. */
    { name: 'EventView',    src: 'js/eventview.js' },
    /* update137 — the regolith palette. */
    { name: 'Palette',      src: 'js/palette.js' },
    /* update273 — one renderer for every description: colours, icons, the tip. */
    { name: 'RichText',     src: 'js/richtext.js' },
    /* update139 — the card a map node shows under the pointer. */
    { name: 'NodeView',     src: 'js/nodeview.js' },
    /* update140 — the picture of what an event did. */
    { name: 'RewardView',   src: 'js/rewardview.js' },
    /* update143 — the port as a promenade of stalls. */
    { name: 'PortView',     src: 'js/portview.js' },
    /* update148 — the ship moored in the base's bay. */
    { name: 'DockArt',      src: 'js/dockart.js' },
    { name: 'TownView',     src: 'js/townview.js' },
    /* update163 — the prison, a node of its own. */
    { name: 'PrisonView',   src: 'js/prisonview.js' },
    /* update167 — the sector map as a chart of the moon. */
    { name: 'MapTerrain',   src: 'js/mapterrain.js' },
    /* update393 — the sector map as a photograph of the Moon, and what is on it. */
    { name: 'MapArt',       src: 'js/mapart.js' },
    /* update168 — the port as a hull. */
    { name: 'StationScene', src: 'js/stationhull.js' },
    /* update170 — the moon under every fight. */
    { name: 'CombatGround', src: 'js/combatground.js' },
    /* update173 — the crew talk, and a good volley is celebrated. */
    { name: 'CrewTalk',     src: 'js/crewtalk.js' },
    /* update182 — FINISH HER!: fatality and mercy, records in the book. */
    { name: 'Finish',       src: 'js/finish.js' },
    /* update187 — out in the wreckage: the jetpack, the plates. */
    { name: 'Eva',          src: 'js/eva.js' },
    /* update188 — the fight is a chase. */
    { name: 'Chase',        src: 'js/chase.js' },
    { name: 'Tanks',        src: 'js/tanks.js' },       // update191 — air and He2 tanks
    { name: 'Iso',          src: 'js/iso.js' },         // update397 — the fight in 3D, a trial
    { name: 'IsoBase',      src: 'js/isobase.js' },     // update407 — the home base and its hangar in 3D
    { name: 'Blueprint',    src: 'js/blueprint.js' },   // update409 — the yard's drawing board
    { name: 'ShipConsole',  src: 'js/console.js' },     // update196 — the console by yard
    { name: 'FlightKit',    src: 'js/flightkit.js' },   // update395 — the flight panels in the windows' finish
    /* update174 — a weapon in every hand. */
    { name: 'CrewArms',     src: 'js/crewarms.js' },
  ];

  function _moduleLoaded(name) {
    return typeof window !== 'undefined' && typeof window[name] !== 'undefined';
  }

  function _loadScript(src) {
    return new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.src = src;
      el.dataset.autoloaded = 'true';   // so it's distinguishable from index.html's own tags
      el.onload  = () => resolve(src);
      el.onerror = () => reject(new Error('could not load ' + src));
      document.head.appendChild(el);
    });
  }

  async function _ensureModules() {
    const missing = LATE_MODULES.filter(m => !_moduleLoaded(m.name));
    if (!missing.length) return true;
    console.warn('[Game] index.html is out of date — loading',
                 missing.map(m => m.src).join(', '), 'at runtime.');
    for (const m of missing) {
      try { await _loadScript(m.src); } catch (e) { console.error('[Game]', e.message); }
    }
    const stillMissing = LATE_MODULES.filter(m => !_moduleLoaded(m.name));
    if (stillMissing.length) {
      _fatal = 'Missing game files: ' + stillMissing.map(m => m.src).join(', ') +
               ' — re-extract the update over C:\\MoonWars\\ (index.html included).';
      return false;
    }
    return true;
  }

  /* THE LETTERS BEFORE THE FIRST WINDOW (update392): a canvas fetches a letter's file only when it first writes with it, so the
     first headings of a sitting stood for a moment in the machine's own typewriter. Asked for while the pictures load. */
  const LETTERS = ['400 20px Orbitron', '700 20px Orbitron', '900 20px Orbitron', "400 14px 'Share Tech Mono'", "400 15px 'Title Plate'"];
  function _fetchLetters() {
    try {
      if (typeof document === 'undefined' || !document.fonts?.load) return Promise.resolve(0);
      return Promise.all(LETTERS.map(f => document.fonts.load(f).then(r => r.length, () => 0))).then(n => n.reduce((a, b) => a + b, 0));
    } catch (e) { return Promise.resolve(0); }
  }

  async function init() {
    const canvas = document.getElementById('game-canvas');
    Renderer.init(canvas);
    const letters = _fetchLetters();
    Input.init(canvas);
    Audio.init();
    Save.load();
    // AFTER Save.load — the settings blob does not exist before it.
    // Until update40 the whole settings block in save.js was written,
    // persisted, and never read by a single line of game code.
    Audio.applySettings?.();

    await _ensureModules();
    /* ONE HELIUM WEAPON A MAN (update181) — once per save, on the shelf */
    try { Base.giveHeliumGift?.(); } catch (e) { console.warn('[Game] helium gift:', e); }
    /* A PAPYRUS AND A SEAL (update182) — once per save, on the shelf */
    try { Base.giveRecordGift?.(); } catch (e) { console.warn('[Game] record gift:', e); }
    /* A CAPTAIN IN THE MESS (update278) — once per save, a new one only */
    try { Base.giveStarterCaptain?.(); } catch (e) { console.warn('[Game] starter captain:', e); }

    Utils.setLoadingProgress(5, 'Generating sprites…');
    await Assets.init((p, m) => Utils.setLoadingProgress(10 + p * 75, m));
    Utils.setLoadingProgress(87, 'Animating crew…');
    Animation.init();
    // The jump and the arrival are filmed in the game, not in the suites
    // (update118) — unless the player switched them off (update122).
    if (typeof JumpScene !== 'undefined') JumpScene.enabled = _filmsOn();
    // the colours (update137): the filter goes on the screen, the save says which
    _applyPalette();
    await Promise.race([letters, new Promise(r => setTimeout(r, 1500))]);      // they are here by now; a slow line waits no longer than that
    Utils.setLoadingProgress(100, 'Ready.');
    await new Promise(r => setTimeout(r, 500));
    Utils.hideLoadingScreen();

    STATE = 'menu';
    if (typeof Iso !== 'undefined' && Iso.trial && await Iso.load()) _isoTrial();      // the 3D fight's own door (update397)
    else if (typeof Iso !== 'undefined' && Iso.door && !Iso.trial && _fight3DOn()) { Iso.load(); if (typeof IsoBase !== 'undefined') IsoBase.load(); }      // …and the ordinary game's: its pictures come while he is in the menu (update403)
    requestAnimationFrame(_loop);
  }

  // ── Loop ──────────────────────────────────────────────────
  function _loop(ts) {
    requestAnimationFrame(_loop);
    const dt = Math.min((ts - _prevTime) / 1000, 0.05);
    _prevTime = ts;
    Input.beginFrame();
    /* ── PAUSE, THE WAY FTL DOES IT (update76) ────────────────
     *
     * Two things changed and they are one change.
     *
     * SPACE, not P. The player's call, and P had the second problem
     * anyway: a key nobody finds. Space is the pause key EVERYWHERE it
     * can pause and means nothing else anywhere — the lesson of TAB in
     * update74, where one key did two jobs depending on which screen
     * was on top and came back as a bug report. The two places Space
     * used to mean "carry on" now read Enter, and both of them already
     * had a button and a click for the same job.
     *
     * And `_update(0)` instead of skipping the update. THE WORLD
     * STOPS, THE PLAYER DOES NOT: every clock in this game is driven
     * by `dt`, so a zero tick simulates exactly nothing while clicks,
     * selection, orders and power still go through the same code they
     * always do. Skipping the update froze the input too, which made
     * the pause a screenshot rather than a moment to think in — and
     * thinking is what a pause is FOR in a real-time game.
     *
     * Only where there is something to stop. The salvage clock on a
     * wreck is a pressure the player is meant to feel; a pause there
     * would just be a longer wreck. */
    _step(dt);
    _draw();
  }

  /** One frame of WORLD, with the pause decision in it. Split out of
   *  `_loop` so a test can take a frame without a browser: the loop
   *  above is now timing and drawing, and everything that decides what
   *  moves is in here, where it can be asked. */
  function _step(dt) {
    /* A FILM HOLDS THE CLOCK (update118). The world is already where the
       jump took it; nothing in it moves until the film is over, and the
       first click or key — SPACE included, which therefore does not
       also pause — skips the rest. */
    if (typeof JumpScene !== 'undefined' && JumpScene.active()) {
      const key = ['Space', 'Escape', 'Enter', 'NumpadEnter'].some(k => Input.isPressed(k)), press = Input.mouse.leftPressed;
      if (JumpScene.FLOW?.on) { if (key || press) JumpScene.hurry(key); JumpScene.update(dt); }      // a press hurries the jump, it never cuts it out (update395)
      else if (key || press) JumpScene.skip();
      else JumpScene.update(dt);
      // the screen fade is part of the picture, not of the world: it runs on
      if (_fadeT > 0) _fadeT = Math.max(0, _fadeT - dt);
      return;
    }
    if (_canPause() && Input.isPressed('Space')) _paused = !_paused;
    if (!_canPause()) _paused = false;
    /* THE BOOK STOPS THE CLOCK (update99, jj: "walka wstrzymana"). The
       world gets no time while it is open; the screens still run, so
       the Book can take its clicks. */
    if (!_canPause()) _B().open = false;
    _update(_paused || _B().open ? 0 : dt);
  }

  /** Where pausing means anything: the two screens that run a clock
   *  the player is expected to think against. Read in the loop and by
   *  the banner, so what can be paused and what SAYS it is paused can
   *  never be two different answers. */
  /* not over a chapter's title and briefing (update302): SPACE skips them — it must not also stop their clock */
  function _canPause() { return (STATE === 'combat' || STATE === 'map') && !_storyCard; }

  // ── Update ────────────────────────────────────────────────
  /** Screens with no deck of ours under them — no fire roar, no hiss (update250). */
  const AMBIENCE_SILENT_STATES = new Set(['menu', 'options', 'outcome', 'base', 'promo']);
  function _update(dt) {
    if (_stepIsoTrial(dt)) return;                                       // the 3D trial is over (update397)
    _isoWatch();                                                         // the 3D fight over: back to the side view (update403)
    if (typeof Lens !== 'undefined') Lens.set(STATE === 'combat' || !!_scene3?.solo);        // the pointer over the hulls reads through it (update391)
    if (_fadeT > 0) _fadeT = Math.max(0, _fadeT - dt);
    UI.update(dt);
    Camera.update(dt);
    // the sparks and the smoke run on the film's clock too (update193)
    Particles.update(dt * (STATE === 'combat' && typeof Finish !== 'undefined' && Finish.timeScale ? Finish.timeScale() : 1));
    if (typeof WeaponArt !== 'undefined') WeaponArt.update(dt);   // the blasts play out (update126)
    if (typeof PixFX !== 'undefined') PixFX.update(dt);           // …and the pixel ones: a ship going up, a jump (update286)

    /* ONE CLICK, ONE SCREEN (update150). jj: "wchodzę w jakiś handel
       i nie mogę wyjść". BACK on a counter closed the loot screen and
       set STATE to 'station' — and the station ran later in this same
       frame, with the same press still down, right where the BROKER's
       stall sits under BACK. So the broker opened again, every time.
       A screen that STARTS in this frame gets its first input next
       frame; the press belongs to the screen it was made on. */
    const S0 = STATE;
    const now = (s) => STATE === s && S0 === s;
    /* NO HISS OFF THE SHIP (update250, jj 21.11: „zginąłem i syczenie powietrza po dziurze zostało w menu"): the
       roar and the hiss are a deck's; on a screen with no deck of ours they are silent, whatever ended the fight. */
    if (AMBIENCE_SILENT_STATES.has(STATE)) Audio.setAmbience?.({ fire: 0, breach: 0 });
    if (now('menu'))    _updateMenu(dt);
    if (now('corp'))    _updateCorpPick(dt);
    if (now('options')) _updateOptions(dt);
    if (now('base'))    _updateBase(dt);
    if (now('map'))     _updateMap(dt);
    _checkPromo();
    if (now('combat'))  _updateCombat(dt);
    if (now('outcome')) _updateOutcome(dt);
    if (now('promo'))   _updatePromo(dt);
    if (now('dismiss')) _updateDismiss(dt);
    if (now('loot'))    _updateLoot(dt);
    if (now('docking'))  _updateDocking(dt);
    if (now('landing')) _updateLanding(dt);
    _feedTick(dt);                                       // the TANK levers (update242)
    // the event window types its text (update136); off the screen it forgets
    if (now('event') && _storyScene) _updateStoryScene(dt);          // update302: the scene before the window
    if (typeof EventView !== 'undefined') EventView.update(dt, STATE === 'event' && !_storyScene ? _event : null);
    // The racks in the hold are the ammo. Whatever moved them — looting,
    // merging, jettisoning, a spoiled rack — the readout follows.
    if (STATE === 'map' || STATE === 'combat' || STATE === 'loot' ||
        STATE === 'station' || STATE === 'event') { _syncAmmo(); _syncFuel(); }
    if (now('station')) _updateStation(dt);
    if (now('prison'))  _updatePrison(dt);
    /* OUR FIGHTER IS NEVER FORGOTTEN (update291): a frame in which nobody stepped her — the loot after a win, an event,
       the decks still being cleared — she idles here, so RECALL and EJECT still answer */
    if (typeof Fighters !== 'undefined' && Fighters.catchUp) Fighters.catchUp(dt, _playerShip, !!_playerShip && FIGHTER_CATCHUP_STATES.has(STATE));
  }
  const FIGHTER_CATCHUP_STATES = new Set(['combat', 'loot', 'event', 'outcome', 'promo', 'dismiss', 'docking', 'landing']);

  // ── Draw ──────────────────────────────────────────────────
  function _draw() {
    const ctx = Renderer.getCtx();
    _isoWatch();
    if (typeof Lens !== 'undefined') Lens.set(STATE === 'combat' || !!_scene3?.solo);
    Renderer.clear();
    /* WHAT IS NOT DRAWN CANNOT BE POINTED AT (update394, jj 27.12: „w stacji listy załogi nie widać, jednak jak się najedzie tam myszką,
       wyskakuje info załogi z listy, nie powinno”): the rows and the keys of the last HUD stood on under a port, an event, a report. */
    Renderer.clearHudZones?.();
    if (_isoEnd) return _drawIsoEnd(ctx);
    // The jump fills the screen until its flash (update118).
    if (typeof JumpScene !== 'undefined' && JumpScene.covers()) {
      const film = () => JumpScene.draw(ctx, Renderer.getWidth(), Renderer.getHeight());
      if (typeof Iso !== 'undefined') Iso.aside(film); else film();          // the jump is filmed from the side; the fight behind it may be in 3D already (update403)
      return;
    }

    if (STATE === 'menu')    _drawMenu(ctx);
    if (STATE === 'corp')    _drawCorpPick(ctx);
    if (STATE === 'options') _drawOptions(ctx);
    if (STATE === 'base')    { BaseScreen.draw(ctx); BaseScreen.drawTips?.(ctx); }
    if (STATE === 'map')     { _drawMap(ctx); if (_dossier && _commander) Renderer.drawCommanderDossier(ctx, _commander); if (_tree) _drawTree(ctx); }
    if (STATE === 'combat')  _drawCombat(ctx);
    if (STATE === 'event')   _drawEvent(ctx);
    if (STATE === 'station') _drawStation(ctx);
    if (STATE === 'prison' && typeof PrisonView !== 'undefined') PrisonView.draw(ctx);
    if (STATE === 'outcome') _drawOutcome(ctx);
    if (STATE === 'promo')   _drawPromo(ctx);
    if (STATE === 'dismiss') _drawDismiss(ctx);
    if (STATE === 'loot')    LootScreen.draw(ctx);
    if (STATE === 'docking')  DockingGame.draw(ctx);
    if (STATE === 'landing') _drawLanding(ctx);

    // The loot screen is a full-screen modal — the HUD underneath it
    // would only fight the two holds for attention.
    if (STATE !== 'loot' && STATE !== 'docking' && STATE !== 'landing') {
      UI.draw(ctx, { playerShip: _playerShip,
                     // …and of theirs (update242, jj: „jak najedziesz na ikonkę modułu na statku wroga, też info")
                     enemyShip: STATE === 'combat' && _enemyShip && !_enemyShip.destroyed ? _enemyShip : null,
                     // the log window, in a fight and on the map (update90a)
                     logPanel: (STATE === 'combat' && !(typeof Finish !== 'undefined' && Finish.filmK?.() > 0.5)) || (STATE === 'map' && !_tree && !_dossier),      // not over the finishing film (update388), nor over the captain's road and his file (update391)
                     logCompact: STATE === 'map' && _mapView !== 'ship',
                     // hover a module of ours for what it does (update88)
                     moduleTips: STATE === 'combat' || (STATE === 'map' && _mapView === 'ship'),
                     // his karma's scale when it moves: under the bars of a fight, under the chart's title, under the report (update391)
                     maatY: STATE === 'combat' ? _underPlate().end : STATE === 'map' ? 140 : STATE === 'outcome' ? 666 : null,
                     // in a base building, over the contract card — not the building buttons (update216)
                     notifBox: STATE === 'outcome' ? { x: 380, y: 5, w: 520, h: 42 }      // over the middle of the report's title, clear of it (update394)
                       : STATE === 'base' && typeof BaseScreen !== 'undefined' && BaseScreen.notifBox ? BaseScreen.notifBox() : null });
    }
    /* A HUNT'S POSTER over the chip under the pointer (update160) — over the
       log and the panels, under the Book. */
    if ((STATE === 'combat' || STATE === 'map') && !_B().open) Renderer.drawHuntTip?.(ctx, _sectorMap);
    if ((STATE === 'combat' || STATE === 'map') && !_B().open) Renderer.drawJobTip?.(ctx);       // a job's chip (update161)
    // The Book sits over everything, the log window included (update99).
    if (_B().open && (STATE === 'combat' || STATE === 'map') && _commander) _drawBook(ctx);
    if (STATE === 'map') _drawEventResult(ctx);       // update106: what an event did
    /* THE CHAPTER'S TITLE AND BRIEFING (update297) over the log and the HUD too (update302: its letterbox is the screen) */
    if (STATE === 'map' && _storyCard) _drawStoryCard(ctx, _storyCard);
    else if (STATE === 'map' && typeof Drill !== 'undefined' && Drill.active()) Drill.draw(ctx, typeof StoryView !== 'undefined' ? (who) => StoryView.giverFace(who) : null, _playerShip);   // update366
    else if (STATE === 'map' && typeof Drill !== 'undefined' && Drill.probeWanted() && !_event) Drill.drawProbe(ctx, _probeBtnRect(), typeof StoryView !== 'undefined' ? (who) => StoryView.giverFace(who) : null, (_prevTime ?? 0) / 1000);
    /* CHAPTER 9'S LAST BEACON (update302), before its window: the whole screen, HUD and all */
    if (STATE === 'event' && _storyScene && typeof StoryView !== 'undefined') StoryView.drawFinaleScene(ctx, _storyScene.t, Renderer.getWidth(), Renderer.getHeight());
    /* MARCUS ON A MODULE (update304), over the fight's HUD */
    /* …and the crew's firsts (update313), on the map too — each told by its own person */
    if ((STATE === 'combat' || STATE === 'map') && typeof ModuleTips !== 'undefined') {
      /* the gunnery lesson's marks — her gun, our bay, their room (update333) — under its card */
      if ((STATE === 'combat' && _playerShip && _enemyShip) || (STATE === 'map' && ModuleTips.fight?.())) ModuleTips.drawLessonMarks?.(ctx, _playerShip, _enemyShip);
      ModuleTips.draw(ctx, typeof StoryView !== 'undefined' ? (who) => StoryView.giverFace(who) : null, STATE === 'map' ? { y: ModuleTips.CARD.Y_MAP, key: _mapView !== 'ship' ? _mapToggleRect() : null } : null,
                      STATE === 'combat' || ModuleTips.fight?.() ? _playerShip : null);
    }
    _drawFade(ctx);
    if (typeof JumpScene !== 'undefined') JumpScene.drawOverlay(ctx, Renderer.getWidth(), Renderer.getHeight(), STATE === 'combat');
    if (_paused) _drawPause(ctx);
    if (_fatal) _drawFatal(ctx);
  }

  // ── MENU ──────────────────────────────────────────────────
  function _updateMenu(dt = 0) {
    Audio.playTitle?.();                       // the title's own music (update387)
    try { _menuFightTick(dt); } catch (e) { /* a picture never stops the menu */ }
    const mx = Input.mouse.x, my = Input.mouse.y;
    const W  = Renderer.getWidth(), H = Renderer.getHeight();
    const cx = W / 2;
    _menuHover = null;
    // The question over NEW GAME takes every click while it is up.
    if (_menuConfirm) { _updateMenuConfirm(); return; }
    MENU_ITEMS.forEach((lbl, i) => {
      const r = _menuRect(i);
      if (Utils.pointInRect(mx, my, r.x, r.y, r.w, r.h)) _menuHover = i;
    });
    Audio.hoverCue?.(_menuHover === null ? null : `menu:${_menuHover}`);

    if (Input.mouse.leftPressed && _menuHover !== null) {
      Audio.resume();
      Audio.sfx.uiClick();
      // A thrown error here used to look like "the click did nothing"
      // (the sound had already played). Surface it instead.
      try {
        if (_menuHover === 0 && _menuHasGame()) { if (_corpPickDue()) _openCorpPick(); else _openBase(); }   // your house first (update327)
        if (_menuHover === 1) { STATE = 'options'; _beginFade(); }
        if (_menuHover === 2) { if (_menuHasGame()) { _menuConfirm = true; _menuConfirmHover = null; } else _startNewGame(); }
      } catch (e) {
        console.error('[Game] menu action failed:', e);
        _fatal = String(e && e.message || e);
        UI.notify?.('Something broke: ' + _fatal, 'alert');
      }
    }
  }

  /** Where menu button i is (the click box and the drawing). */
  function _menuRect(i) {
    const W = Renderer.getWidth(), H = Renderer.getHeight(), L = MENU_LAYOUT;
    const n = MENU_ITEMS.length, total = n * L.w + (n - 1) * L.gap;
    return { x: W / 2 - total / 2 + i * (L.w + L.gap), y: H - L.bottom, w: L.w, h: L.h };
  }

  /* ── THE HULL THAT FLIES PAST ────────────────────────────
     The one you fly: the hull out on a contract if there is one, the
     first in the hangar if not, the free scout on a new save. Built once
     and kept (`_menuShipKey` says which), closed, no crew. */
  let _menuShip = null, _menuShipKey = null, _menuShipSrc = null;
  /** The run on record, or null — the title screen draws before a save
   *  is read too (and must not throw over it). */
  function _menuRun() { try { return Save.getRun?.() ?? null; } catch (e) { return null; } }
  function _menuHullKey() {
    const run = _menuRun();
    if (run?.shipKey && SHIP_LAYOUTS[run.shipKey]) return run.shipKey;
    try {
      const first = Base.ships?.()?.[0]?.key;
      if (first && SHIP_LAYOUTS[first]) return first;
    } catch (e) { /* no base yet */ }
    return 'scout';
  }
  /** The record the hull that flies past is built from (update131):
   *  the hull out on a contract as she flies, or the first in the
   *  hangar as she was fitted — her modules, her guns, her shields —
   *  and the men who go with her. Null data = a bare hull of `key`. */
  function _menuShipSource() {
    const key = _menuHullKey();
    const run = _menuRun();
    if (run?.shipKey === key && run.ship) return { key, data: run.ship, crew: run.crew ?? [] };
    try {
      const e = Base.ships?.()?.[0];
      if (e && e.key === key) return { key, data: e.data ?? null, crew: (Base.crew?.() ?? []).slice(0, 4) };
    } catch (e) { /* no base yet */ }
    return { key, data: null, crew: [] };
  }
  function _menuShipFor() {
    const src = _menuShipSource();
    /* Rebuilt when the RECORD changes, not just the hull kind — the
       lesson of update68: a cache keyed on less than what it draws
       hands back the ship as she was. */
    if (!_menuShip || _menuShipKey !== src.key || _menuShipSrc !== src.data) {
      try {
        _menuShip = src.data ? Ship.deserialise(src.data, true, 0, 0) : new Ship(src.key, true, 0, 0);
        _menuShipKey = src.key; _menuShipSrc = src.data;
        _menuMan(_menuShip, src.crew);
        _menuShip.gunsFace = -1;             // you shoot back over the stern
        _menuFightReset();
      } catch (e) { _menuShip = null; _menuShipKey = null; _menuShipSrc = null; }
      if (_menuShip) _menuShip.roofAlpha = 1;
    }
    return _menuShip;
  }

  /** Put the men aboard a menu hull and walk them to their posts, once,
   *  with every clock stopped and nothing said (update131). The hull is
   *  a picture (`isPreview`): no stomachs, no eggs, no reactor heat. */
  function _menuMan(ship, records) {
    ship.isPreview = true;
    ship._allocateDefaultPower?.();
    (records || []).forEach(cd => { try { ship.addCrew(CrewMember.deserialise(cd)); } catch (e) {} });
    ship.assignStations?.();
    const guns = ship.weapons;
    const realNotify = UI.notify;
    UI.notify = () => {};
    ship.weapons = [];                        // no charging hum on the title screen
    /* …and no sound at all while they walk (update220: the helm in the bow makes the walk long enough for the
       shields to charge a layer, and the layer chimed over the title music) */
    const sfx = (typeof Audio !== 'undefined' && Audio.sfx) || {}, kept = {};
    Object.keys(sfx).forEach(k => { if (typeof sfx[k] === 'function') { kept[k] = sfx[k]; sfx[k] = () => {}; } });
    try {
      for (let i = 0; i < 400; i++) {
        ship.update(0.1);
        if (i >= 10 && ship.crew.every(c => !c || c.isPet || c.dead ||
            (!c._waypoints?.length && !c._ridingShaft && c.task !== TASK.MOVE))) break;
      }
    } catch (e) { /* a picture never stops the menu */ }
    finally { ship.weapons = guns; UI.notify = realNotify; Object.assign(sfx, kept); }
    /* …and the shields come up full: a fight starts from a charged bubble. */
    const ss = ship.getSystem('shields');
    if (ss && (ss._shieldMax ?? 0) > 0) { ss._shieldBars = ss._shieldMax; ss._shieldTimer = 0; }
  }

  /* THE CHASER IS FITTED FOR A FIGHT (update131): the dearest hull in
     the yard, with a shield module and a mixed rack — a heavy laser, an
     ion gun and a missile launcher where it has bays — so the title
     screen shows the new guns and the honeycomb. Crewed like yours. */
  const MENU_FOE_GUNS = ['laser_heavy', 'ion_basic', 'missile_basic', 'laser_burst'];
  function _menuFit(ship) {
    try {
      if (!ship.getSystem('shields')) {
        const room = ship.rooms.find(r => r.type === 'empty');
        if (room) ship.addModuleAt?.('shields', room.id);
      }
      const ss = ship.getSystem('shields');
      if (ss) ss.level = Math.max(ss.level, 4);
      ship.weapons.forEach((w, i) => {
        const want = MENU_FOE_GUNS[i % MENU_FOE_GUNS.length];
        if (w && w.defKey !== want && typeof WEAPON_DEFS !== 'undefined' && WEAPON_DEFS[want]) {
          ship.weapons[i] = Object.assign(new Weapon(want, w.slot), { roomId: w.roomId });
        }
      });
    } catch (e) { /* the bare hull is still a picture */ }
  }
  /** The chase's numbers, for the tests (MENU_CHASE is a script const). */
  function _menuChaseCfg() { return MENU_CHASE; }
  /** The fight's numbers (update131), for the tests. */
  function _menuFightCfg() { return MENU_FIGHT; }
  /** The chaser: the best hull the shipyard sells (the dearest in
   *  SHIP_CATALOG) — or, when that is the one you fly, the next best. */
  function _menuChaserKey() {
    const mine = _menuHullKey();
    if (typeof Iso !== 'undefined' && Iso.ready && Iso.HULLS) { const red = ['osiris', 'isis'].find(k => k !== mine && SHIP_LAYOUTS[k] && SHIP_CATALOG[k]); if (red) return red; }      // in 3D a house of another colour gives chase: one is told from the other (update411)
    const hulls = (typeof SHIP_CATALOG !== 'undefined' ? Object.values(SHIP_CATALOG) : [])
      .filter(d => d && SHIP_LAYOUTS[d.key] && d.key !== mine && !SHIP_LAYOUTS[d.key].carrier)   // a carrier has one gun: not the raider of the title screen (update250)
      .sort((a, b) => (b.cost ?? 0) - (a.cost ?? 0));
    return hulls[0]?.key ?? null;
  }
  let _menuFoe = null, _menuFoeKey = null;
  function _menuFoeShip() {
    const key = _menuChaserKey();
    if (!key) return null;
    if (!_menuFoe || _menuFoeKey !== key) {
      try {
        _menuFoe = new Ship(key, true, 0, 0); _menuFoe.roofAlpha = 1; _menuFoeKey = key;
        _menuFit(_menuFoe);
        _menuMan(_menuFoe, makeStartingCrew().map(c => c.serialise()));
        _menuFightReset();
      } catch (e) { _menuFoe = null; _menuFoeKey = null; }
    }
    return _menuFoe;
  }

  const _menu3D = (ship, foe) => typeof IsoBase !== 'undefined' && IsoBase.hallHas(ship) && (!foe || IsoBase.hallHas(foe)) && !!Iso.ground && Iso.ready;
  /** Where the flyby is at time t (seconds): x of the hull's left edge,
   *  y of its middle — yours ahead, the chaser `gap` behind. In from the
   *  left, out at the right, again. `foeShip` is optional. */
  function _menuFlyby(t, ship, foeShip = null) {
    const W = Renderer.getWidth(), H = Renderer.getHeight(), L = MENU_LAYOUT, C = MENU_CHASE;
    const b = ship.roomBounds(), w = b.w * L.flyScale;
    const fb = foeShip ? foeShip.roomBounds() : null, fw = fb ? fb.w * C.foeScale : 0;
    /* OVER THE FIGHT'S OWN MOON (update411, jj 1.01: „główne okno teraz słabo wygląda, trzeba dopasować background, aby pasował do statków”): seen from the same corner the two hulls are, the ground running by under
       them; so they do not cross the screen any more, they fly on over it, both of them whole, drifting a little. */
    if (fb && _menu3D(ship, foeShip)) {
      const s = 0.60, gap = 128, w3 = b.w * s, f3 = fb.w * s, x = W / 2 + (gap + f3 - w3) / 2 + 24 + Math.sin(t * 0.13) * 22, y = H * 0.545 + Math.sin(t * 0.6) * 4;
      return { x, y, b, s, over: true, foe: { x: x - gap - f3 + Math.sin(t * 0.21 + 2) * 12, y: y + 2 + Math.sin(t * 0.5 + 1) * 4, b: fb, s } };
    }
    const behind = fb ? C.gap + fw : 0;
    const span = W + w + behind + 240;
    const k = ((t % L.flyT) + L.flyT) % L.flyT / L.flyT;
    const x = -w - behind - 120 + span * k;
    const y = H * L.flyY + Math.sin(t * 0.6) * 4;
    const out = { x, y, b, s: L.flyScale };
    if (fb) out.foe = { x: x - C.gap - fw, y: H * L.flyY - 6 + Math.sin(t * 0.5 + 1) * 5, b: fb, s: C.foeScale };
    return out;
  }

  /* ── THE FIGHT ITSELF (update131) ───────────────────────────
     Shots live in the CONVOY's frame: x and y in hull units measured
     from your hull's left edge and middle. Both hulls fly at the same
     speed, so in this frame they hardly move and a bolt flies straight
     from one to the other, as in a fight. `_menuToConvoy` maps a point
     on a hull into it; the drawing undoes it with one translate+scale. */
  const _menuFightState = { shots: [], guns: new Map(), queue: [], hovered: null, fired: 0 };
  function _menuFightReset() {
    _menuFightState.shots.length = 0; _menuFightState.queue.length = 0;
    _menuFightState.guns.clear();
  }
  function _menuFight() { return _menuFightState; }
  function _menuToConvoy(f, which, px, py) {
    if (which === 'you') return { x: px - f.b.x, y: py - f.b.y - f.b.h / 2 };
    const g = f.foe;
    return { x: (g.x - f.x) / f.s + px - g.b.x, y: (g.y - f.y) / f.s + py - g.b.y - g.b.h / 2 };
  }
  /** A hull's screen rectangle in the flyby (for the hover). */
  function _menuHullRect(g) {
    return { x: g.x, y: g.y - g.b.h * g.s / 2, w: g.b.w * g.s, h: g.b.h * g.s };
  }
  function _menuOnScreen(f) {
    const W = Renderer.getWidth();
    const foeR = _menuHullRect(f.foe), youR = _menuHullRect(f);
    return foeR.x + foeR.w > 20 && youR.x < W - 20;
  }

  /** One step of the chase fight. `now` is the flyby's clock (seconds). */
  function _menuFightTick(dt, now = Date.now() / 1000) {
    const you = _menuShipFor(), foe = _menuFoeShip();
    const S = _menuFightState, C = MENU_FIGHT;
    if (!you || !foe) return;
    const f = _menuFlyby(now, you, foe);
    if (!f.foe) return;
    const sides = [
      { me: you, them: foe, mine: 'you', theirs: 'foe' },
      { me: foe, them: you, mine: 'foe', theirs: 'you' },
    ];
    const live = _menuOnScreen(f);

    // ── the guns charge, and fire when full ──
    sides.forEach(sd => {
      sd.me.weaponMounts().forEach(m => {
        const w = m.weapon;
        if (!w || w.def?.type === 'beam') return;
        const T = Math.max(C.minCharge, (w.def?.chargeTime ?? 6) * C.chargeScale);
        let st = S.guns.get(w);
        if (!st) { st = { charge: Math.random() * 0.8 }; S.guns.set(w, st); }
        st.charge = Math.min(1, st.charge + dt / T);
        w.charge = st.charge; w.armed = false;          // its boxes on the hull fill (picture only)
        if (st.charge < 1 || !live || S.shots.length >= C.maxShots) return;
        st.charge = 0; w.charge = 0;
        const rooms = sd.them.rooms.filter(r => r.type !== 'corridor');
        const shots = Math.max(1, w.def?.shots ?? 1);
        for (let i = 0; i < shots; i++) {
          S.queue.push({ delay: i * (w.def?.burstGap ?? 0.35), w, m, side: sd,
                         room: rooms[Math.floor(Math.random() * rooms.length)] ?? sd.them.rooms[0] });
        }
      });
    });

    // ── bursts leave the barrel one by one ──
    for (let i = S.queue.length - 1; i >= 0; i--) {
      const q = S.queue[i];
      q.delay -= dt;
      if (q.delay > 0) continue;
      S.queue.splice(i, 1);
      const src = _menuToConvoy(f, q.side.mine, q.m.muzzleX, q.m.muzzleY);
      const dst = _menuToConvoy(f, q.side.theirs, q.room.cx ?? (q.room.x + q.room.w / 2), q.room.cy ?? (q.room.y + q.room.h / 2));
      const p = new Projectile({ x: src.x, y: src.y, targetX: dst.x, targetY: dst.y,
        speed: q.w.def?.projectileSpeed ?? 320, type: q.w.def?.type ?? 'laser', def: q.w.def,
        defKey: q.w.defKey, gun: q.w, fromPlayer: q.side.mine === 'you' });
      p._menu = { target: q.side.theirs, room: q.room };
      q.w.kick?.();
      if (typeof WeaponArt !== 'undefined') {
        WeaponArt.add({ kind: 'muzzle', x: src.x, y: src.y, dir: q.m.dir,
                        col: WeaponArt.styleOf(q.w.defKey, q.w.def?.type).col });
      }
      S.shots.push(p); S.fired++;
    }

    // ── the shots fly; the bubble or the plate takes them ──
    S.shots.forEach(p => {
      p.update(dt);
      if (p.done && !p.hit) return;
      const tgt = p._menu.target === 'you' ? you : foe;
      /* The convoy is the hull moved, not stretched: take the shot back
         into the hull's own coordinates and ask the hull (update142 —
         the bubble follows the hull now, it is not an ellipse). */
      const e = tgt.shieldEllipse();
      const c = _menuToConvoy(f, p._menu.target, e.cx, e.cy);
      const hx = p.x - c.x + e.cx, hy = p.y - c.y + e.cy;
      const inside = tgt.insideShield(hx, hy);
      if (!p.flyOn && !p._menuRolled && inside) {
        p._menuRolled = true;
        if (Math.random() < C.evade) {
          p.flyOn = true; p.hit = false; p.done = false;
          if (typeof WeaponArt !== 'undefined') WeaponArt.add({ kind: 'miss', x: p.x, y: p.y });
          return;
        }
        if (tgt.shieldBars > 0 && !Ship.piercesShields(p.def ?? {})) {
          const ss = tgt.getSystem('shields');
          ss._shieldBars = Math.max(0, ss._shieldBars - 1); ss._shieldTimer = 0;
          tgt.shieldStruck(hx, hy);
          if (typeof WeaponArt !== 'undefined') WeaponArt.add({ kind: 'shield', x: p.x, y: p.y });
          p.done = true; p.hit = true; p._menuDone = true;
          return;
        }
      }
      if (p.hit && !p._menuDone) {
        p._menuDone = true;
        if (typeof WeaponArt !== 'undefined') {
          WeaponArt.add({ kind: WeaponArt.hitKind(p.type, p.defKey), x: p.x, y: p.y, dir: (p.vx ?? 1) < 0 ? -1 : 1 });
          WeaponArt.add({ kind: 'scorch', x: p.x, y: p.y });
        }
        if (p._menu.room) p._menu.room._hitFlash = 1;
      }
    });
    S.shots = S.shots.filter(p => !p.done);

    // ── what a fight's Ship.update would do, and nothing more ──
    [you, foe].forEach(sh => {
      sh._shieldAlpha = Math.max(0, (sh._shieldAlpha ?? 0) - dt * 2);
      sh._ageShieldWaves?.(dt);
      sh.rooms.forEach(r => { if (r._hitFlash > 0) r._hitFlash = Math.max(0, r._hitFlash - dt * 3.5); });
      const ss = sh.getSystem('shields');
      if (ss && ss._shieldBars < (ss._shieldMax ?? 0)) {
        ss._shieldTimer = (ss._shieldTimer ?? 0) + dt;
        if (ss._shieldTimer >= C.shieldBack) { ss._shieldBars++; ss._shieldTimer = 0; }
      }
    });

    // ── the pointer over a hull lifts its roof ──
    const mx = Input.mouse.x, my = Input.mouse.y;
    const inR = (r) => mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h;
    S.hovered = _menuConfirm ? null : inR(_menuHullRect(f)) ? 'you' : inR(_menuHullRect(f.foe)) ? 'foe' : null;
    [['you', you], ['foe', foe]].forEach(([k, sh]) => {
      const want = S.hovered === k ? 0 : 1;
      const step = dt * C.roofSpeed;
      sh.roofAlpha = sh.roofAlpha < want ? Math.min(want, sh.roofAlpha + step) : Math.max(want, sh.roofAlpha - step);
    });
  }

  function _drawHullAt(ctx, ship, g) {
    ctx.save();
    // smaller than in a fight: far off, and clear of the buttons
    ctx.translate(g.x, g.y);
    ctx.scale(g.s, g.s);
    ctx.translate(-g.b.x, -(g.b.y + g.b.h / 2));
    try { ship.draw(ctx); } catch (e) { /* a picture never stops the menu */ }
    ctx.restore();
  }

  function _drawMenuShip(ctx, t) {
    const ship = _menuShipFor();
    if (!ship) return;
    const foe = _menuFoeShip();
    const f = _menuFlyby(t, ship, foe);
    /* THE CHASE FROM THE FIGHT'S CORNER (update409, jj 31.12: „wszędzie z 2D zamienić na 3D"): both models, and the convoy's frame leaning as their course does — it climbs to the right, half of it
       on the screen, for the eye goes along. The rules of the picture (who fires, what hits) stay in the flat frame. */
    const three = typeof IsoBase !== 'undefined' && IsoBase.hallHas(ship) && (!foe || IsoBase.hallHas(foe)), M = three ? Iso.MATRIX : null, lean = three ? M.b / M.a : 0, tall = three ? M.d / M.a : 1, y0 = f.y + lean * 0.5 * (f.x + f.b.w * f.s / 2 - Renderer.getWidth() / 2);
    if (three) {
      if (!f.over) Iso.tick(); const at = (g, x, y) => { const cx = (x - f.x) / f.s, cy = (y - f.y) / f.s; return { X: f.x + f.s * cx, Y: y0 + f.s * (cx * lean + cy * tall), k: g.s / M.a }; };
      for (const [sh, g] of [[foe, f.foe], [ship, f]]) if (sh && g) { const q = at(g, g.x, g.y - g.b.h * g.s / 2); try { Iso.moored(ctx, sh, q.X, q.Y, q.k, [128, 60], true); } catch (e) { /* a picture never stops the menu */ } }
    } else {
    if (foe && f.foe) _drawHullAt(ctx, foe, f.foe);
    _drawHullAt(ctx, ship, f);
    }
    // the fight, over both hulls, in the convoy's frame (update131)
    ctx.save();
    ctx.translate(f.x, y0);
    if (three) ctx.transform(f.s, f.s * lean, 0, f.s * tall, 0, 0); else ctx.scale(f.s, f.s);
    if (typeof WeaponArt !== 'undefined') WeaponArt.draw(ctx, 'under');
    _menuFightState.shots.forEach(p => { try { p.draw(ctx); } catch (e) {} });
    if (typeof WeaponArt !== 'undefined') WeaponArt.draw(ctx, 'over');
    ctx.restore();
  }

  /** The line under ENTER BASE: a contract in the air, or what the base
   *  holds. Two facts, plainly. */
  function _menuStatus() {
    if (!_menuHasGame()) return { text: 'No game yet — NEW GAME to begin', col: '#ffd27a' };   // update329
    const run = _menuRun();
    if (run?.shipKey) {
      const m = (typeof MISSIONS !== 'undefined' && MISSIONS[run.mission]) ? MISSIONS[run.mission].label : 'Contract';
      const last = run.finalSector ? `/${run.finalSector}` : '';
      return { text: `CONTRACT IN THE AIR — ${m}, sector ${run.sector ?? 1}${last}`, col: '#ffb020' };
    }
    try {
      const hulls = Base.ships().length, men = Base.crew().length, cc = Base.cc();
      return { text: `${cc} CC  ·  ${hulls} hull${hulls === 1 ? '' : 's'} in the hangar  ·  ${men} in the barracks`, col: '#5f7893' };
    } catch (e) { return { text: '', col: '#5f7893' }; }
  }

  /** The Moon under the title's chase: the fight's ground, running; darker to the top, where the name stands, and to the edges; the Sun low from the right. */
  function _menuGround(ctx, t) {
    const you = _menuShipFor(), foe = _menuFoeShip(); if (!you || !foe || !_menu3D(you, foe)) return false; const W = Renderer.getWidth(), H = Renderer.getHeight();
    Iso.tick(); ctx.fillStyle = '#05070d'; ctx.fillRect(0, 0, W, H); try { Iso.ashore(() => Iso.ground(ctx, (t % 1e5) * 0.8, 'one')); } catch (e) { return false; }
    let g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(5,7,16,0.93)'); g.addColorStop(0.2, 'rgba(6,9,20,0.70)'); g.addColorStop(0.46, 'rgba(8,10,20,0.12)'); g.addColorStop(0.74, 'rgba(8,10,20,0.10)'); g.addColorStop(1, 'rgba(4,6,14,0.82)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    g = ctx.createRadialGradient(W * 1.02, H * 0.02, 20, W * 1.02, H * 0.02, W * 0.75); g.addColorStop(0, 'rgba(255,196,120,0.42)'); g.addColorStop(0.35, 'rgba(255,160,80,0.14)'); g.addColorStop(1, 'rgba(255,140,60,0)'); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
    return true;
  }

  function _drawMenu(ctx) {
    /* the sky of the title (update320): the stars, a slow nebula, and the Sun where the Moon was */
    if (_menuGround(ctx, Date.now() / 1000)) { /* the Moon under the chase */ } else
    if (Renderer.drawMenuSky) Renderer.drawMenuSky(Date.now() / 1000);
    else Renderer.drawBackground(Date.now() * 0.008);
    const W = Renderer.getWidth(), H = Renderer.getHeight();
    const cx = W / 2;

    // your hull and its chaser through the middle — under everything else
    _drawMenuShip(ctx, Date.now() / 1000);

    // Logo, up top (update320: the middle is the chase's) — the painted one when it comes (update324, prompts v37)
    const _logo = (!Assets.has || Assets.has('menu_logo')) ? Assets.get?.('menu_logo') : null;
    if (_logo && _logo.width > 0) {
      const k = Math.min(700 / _logo.width, 190 / _logo.height);
      ctx.drawImage(_logo, cx - _logo.width * k / 2, 30, _logo.width * k, _logo.height * k);
    } else {
    ctx.save();
    ctx.shadowBlur = 30; ctx.shadowColor = '#1a8cff';
    ctx.fillStyle = '#4db8ff';
    ctx.font = '64px Orbitron, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('MOON WARS', cx, 138);
    /* THE FULL TITLE (update216; jj and Tomek 4.11): "MMHe3: Moon Wars" — the prefix above the name */
    ctx.shadowColor = '#ff9a20'; ctx.shadowBlur = 16;
    ctx.fillStyle = '#ffb020'; ctx.font = '24px Orbitron, monospace';
    ctx.fillText('MMHe3:', cx, 72);
    ctx.restore();

    ctx.fillStyle = '#5a7898';
    ctx.font = '12px Share Tech Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('TACTICAL SPACE SURVIVAL', cx, 166);
    }

    MENU_ITEMS.forEach((lbl, i) => {
      const { x: bx, y: by, w: bw, h: bh } = _menuRect(i);
      const shut = i === 0 && !_menuHasGame();               // nothing to continue (update329)
      const hover = _menuHover === i && !_menuConfirm && !shut;
      const wipe = lbl === 'NEW GAME';
      const edge = wipe ? (hover ? '#ff7c20' : '#4a2a20') : (hover ? '#4db8ff' : '#1e2d4a');
      /* THE PAINTED BUTTON, WHEN IT COMES (update324, prompts v37): `menu_buttons`, four 400×80 slots — normal, hover,
         pressed, danger (NEW GAME) — drawn into the button's box; the word is still ours */
      /* the finish of every other window (update411): the title was the last place with the old plates */
      if (typeof UITrim !== 'undefined' && UITrim.on?.() && typeof UIKit !== 'undefined') {
        UIKit.button(ctx, bx, by, bw, bh, lbl, { accent: wipe ? '#ff8a4a' : '#4db8ff', main: i === 0 && !shut, size: 15, icon: false, state: shut ? 'disabled' : hover ? (Input.mouse.leftDown ? 'pressed' : 'hover') : 'normal' });
        if (i === 0) { const st = _menuStatus(); ctx.font = '12px Share Tech Mono, monospace'; ctx.textAlign = 'center'; const tw = ctx.measureText(st.text).width + 28; ctx.fillStyle = 'rgba(6,9,16,0.78)'; ctx.beginPath(); ctx.roundRect(cx - tw / 2, by + bh + 12, tw, 20, 4); ctx.fill(); ctx.fillStyle = st.col === '#5f7893' ? '#a8bcd4' : st.col; ctx.fillText(st.text, cx, by + bh + 26); }
        return;
      }
      const _bt = (!Assets.has || Assets.has('menu_buttons')) ? Assets.get?.('menu_buttons') : null;
      if (_bt && _bt.width > 0) {
        const slot = MENU_BTN_SLOTS[wipe ? 3 : (hover && Input.mouse.leftDown ? 2 : hover ? 1 : 0)];
        const kx = _bt.width / 1024, ky = _bt.height / 512;
        ctx.drawImage(_bt, slot[0] * kx, slot[1] * ky, 400 * kx, 80 * ky, bx, by, bw, bh);
        /* NEW GAME under the pointer: its own plate, a little brighter — no second outline over its thin edge (update326) */
        if (wipe && hover) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.3; ctx.drawImage(_bt, slot[0] * kx, slot[1] * ky, 400 * kx, 80 * ky, bx, by, bw, bh); ctx.restore(); }
      } else {
      ctx.fillStyle = hover ? (wipe ? 'rgba(255,124,32,0.18)' : 'rgba(26,140,255,0.3)') : 'rgba(13,17,32,0.9)';
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 4); ctx.fill();
      ctx.strokeStyle = edge;
      ctx.lineWidth = hover ? 2 : 1; ctx.stroke();
      }
      ctx.fillStyle = shut ? '#56657a' : wipe ? (hover ? '#ffb070' : (_bt ? '#e8946a' : '#a07060')) : (hover ? (_bt ? '#9fe0ff' : '#4db8ff') : (_bt ? '#e8f0ff' : '#c8d8f0'));   // brighter on the painted plate (update325); grey with nothing to continue (update329)
      ctx.font = '15px "Title Plate", Orbitron, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(lbl, bx + bw / 2, by + 26);
      if (i === 0) {
        /* the line under the row (update320): what the base holds, or the contract in the air */
        const st = _menuStatus();
        ctx.font = '11px Share Tech Mono, monospace';
        /* on the painted regolith it needs a plate under it to be read (update325) */
        if (_bt) {
          const tw = ctx.measureText(st.text).width + 24;
          ctx.fillStyle = 'rgba(6,9,16,0.78)'; ctx.beginPath(); ctx.roundRect(cx - tw / 2, by + bh + 9, tw, 18, 4); ctx.fill();
        }
        ctx.fillStyle = _bt && st.col === '#5f7893' ? '#a8bcd4' : st.col;
        ctx.fillText(st.text, cx, by + bh + 22);
      }
    });

    ctx.fillStyle = MENU_VERSION_COL;   // update291 (jj 3.12: „zmień kolor na jasny, bardziej widoczny") — it was #1a2a3a
    ctx.font = '12px Share Tech Mono, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`MOON WARS v${GAME_VERSION}`, W-10, H-10);   // the build (update254)

    if (_menuConfirm) _drawMenuConfirm(ctx);
  }

  /* ══ YOUR HOUSE (update327, jj 12.12 23:26: „zróbmy wybór korporacji — wtedy możesz wziąć tylko kapitana z danej
     korporacji … statki z kapitanem tej samej korporacji: nie będzie walk, jak będzie takie spotkanie, będzie można
     pohandlować") ══ Before the base first opens — a new game, or a save from before the houses — four cards; a click
     is the answer (Base.setCorp), ESC goes back to the title. */
  const CORP_PICK = { W: 268, H: 416, GAP: 16, Y: 180, tall: { W: 284, H: 490, GAP: 14, Y: 152 } };
  let _corpPick = null;                      // { t, hover }
  function _corpPickDue() { return typeof Base !== 'undefined' && Base.corp && !Base.corp() && typeof CORP_KEYS !== 'undefined'; }
  function _openCorpPick() { _corpPick = { t: 0, hover: null }; STATE = 'corp'; _beginFade(); }
  function _corpCardRect(i) {
    const W = Renderer.getWidth(), n = CORP_KEYS.length, C = _houses3() && UIKit?.V57?.houses ? { ...CORP_PICK, ...CORP_PICK.tall } : CORP_PICK;
    const total = n * C.W + (n - 1) * C.GAP;
    return { x: W / 2 - total / 2 + i * (C.W + C.GAP), y: C.Y, w: C.W, h: C.H };
  }
  function _updateCorpPick(dt) {
    if (!_corpPick) _corpPick = { t: 0, hover: null };
    _corpPick.t += dt;
    const mx = Input.mouse.x, my = Input.mouse.y;
    _corpPick.hover = null;
    CORP_KEYS.forEach((k, i) => { const r = _corpCardRect(i); if (Utils.pointInRect(mx, my, r.x, r.y, r.w, r.h)) _corpPick.hover = i; });
    if (Input.isPressed('Escape')) { _corpPick = null; STATE = 'menu'; _beginFade(); return; }
    if (Input.mouse.leftPressed && _corpPick.hover !== null) {
      const k = CORP_KEYS[_corpPick.hover];
      Audio.sfx?.uiClick?.();
      Base.setCorp(k);
      _corpPick = null;
      UI.notify?.(`Your house: ${CORP_DEFS[k].fullName ?? CORP_DEFS[k].label}. Your captains are ${CORP_DEFS[k].label}; ${CORP_DEFS[k].label} ships trade with you instead of shooting.`, 'good');
      _openBase();
    }
  }
  /* ══ THE FOUR HOUSES, SIDE BY SIDE (update381, jj 23.12: „słabo wyglądają te opisy … potrzebujemy ikonki i lepiej
     przedstawione techniczne różnice między korporacjami … zamiast tych postaci loga”) ══ Each card: the house's mark, its
     trade, its people's gift, then the same rows on all four — HP, the suit's bottle, what they learn twice as fast, what
     their yard's ships are known for — every number read from the rules (CORP_DEFS, SUIT_AIR), the best one marked. */
  const HOUSE_CARD = {
    aquarius: { gift: ['FIREPROOF', 'fire', 'Puts fires out and takes no burns.'], yard: ['medbay', 'HOSPITAL SHIPS', 'better medbay, more medkits'], play: 'Steady: keeps the ship and the crew alive.' },
    pegasus:  { gift: ['VACUUM-BORN', 'oxygen', 'Holes in the hull and boarding do not choke them.'], yard: ['shield', 'SHIELDED SHIPS', 'shields early, then a second layer'], play: 'Safe: longest outside, best at the helm.' },
    terra:    { gift: ['CYBORG', 'power', 'Powers the module he stands in: +1, even with a dead reactor.'], yard: ['reactor', 'STRONG REACTORS', 'more power, better engines'], play: 'Power: more modules running at once.' },
    phoenix:  { gift: ['BORN TO FIGHT', 'weapon', 'Guns, melee and fires: learnt twice as fast.'], yard: ['weapon', 'BETTER GUNS', 'burst and heavy lasers'], play: 'Attack: kills fast, boards hard.' },
  };
  const HOUSE_SKILL = { shields: ['shield', 'SHIELDS'], repair: ['repair', 'REPAIR'], piloting: ['cockpit', 'PILOTING'], engines: ['engines', 'ENGINES'], weapons: ['weapon', 'GUNS'], combat: ['fist', 'MELEE'], firefight: ['fire', 'FIRES'] };
  function _houseFacts(k) {
    const D = CORP_DEFS[k], T = typeof SUIT_AIR !== 'undefined' ? SUIT_AIR.TANK : {};
    return { hp: D.maxHp ?? 100, air: T[k] ?? T._default ?? 0, fast: Object.keys(D.xpBonus ?? {}) };
  }
  /* WHAT YOU WILL FLY, NOT ONLY WHAT IT SAYS (update411, jj 1.01: „wybór korporacji wizualnie jeszcze lepszy”): over each card the house's first ship in flight over the Moon, her sign behind her; under the pointer
     she comes nearer and her side opens. The rows below are as they were. */
  const HOUSE3 = { on: true, top: 118, ships: {} };
  const _houses3 = () => HOUSE3.on && typeof Iso !== 'undefined' && Iso.ready && !!Iso.moored && typeof HOUSE_YARDS !== 'undefined';
  function _houseShip(k) {
    const key = HOUSE_YARDS[k]?.start ?? 'scout'; if (HOUSE3.ships[k] !== undefined) return HOUSE3.ships[k];
    try { const s = new Ship(key, true, 0, 0); s.roofAlpha = 1; s._allocateDefaultPower?.(); _menuMan(s, makeStartingCrew().map(c => ({ ...c.serialise(), race: k }))); s._h3 = { v: 0 }; return HOUSE3.ships[k] = s; } catch (e) { return HOUSE3.ships[k] = null; }
  }
  function _drawHouseShip(ctx, k, i, r, hot) {
    const T = HOUSE3.top, col = CORP_DEFS[k].color, sh = _houseShip(k), x = r.x + 12, y = r.y + 12, w = r.w - 24, h = T + 22, t = (_corpPick?.t ?? 0) + i * 1.7; ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    Iso.ashore(() => { ctx.save(); ctx.translate(x - 60 - i * 150, y - 210); ctx.scale(0.72, 0.72); Iso.ground(ctx, t * 0.55, 'siege'); ctx.restore(); });
    let g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, `${col}30`); g.addColorStop(0.55, 'rgba(6,9,18,0.30)'); g.addColorStop(1, 'rgba(6,9,18,0.96)'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = 0.30; UIKit.logo(ctx, k, x + w - 42, y + 38, 64); ctx.globalAlpha = 1;
    if (sh) { const q = sh._h3; q.v += ((hot ? 1 : 0) - q.v) * 0.12; sh.roofAlpha = 1 - q.v; const b = Iso.HULLS[sh.layoutKey]?.body ?? [60, 700], N = Math.max(2, Math.round(sh.roomBounds().h / 70)), K = (w - 18) / (b[1] * 0.96) * (N > 2 ? 0.74 : 0.86) * (1 + 0.08 * q.v); try { Iso.moored(ctx, sh, x + w / 2 + 5 + 4 * Math.sin(t * 0.7), y + h * 0.50 + 3 * Math.sin(t * 0.9), K, [b[0] + b[1] / 2 - 22, 62 + N * 52], true); } catch (e) { /* a picture */ } }
    ctx.restore(); ctx.fillStyle = `${col}88`; ctx.fillRect(x + 8, y + h, w - 16, 1);
  }
  function _drawHouses(ctx, cx) {
    const three = _houses3(), dy = three ? 74 : 0;
    const K = UIKit, caps = (Base.commanders?.() ?? []), F = CORP_KEYS.map(_houseFacts), top = { hp: Math.max(...F.map(f => f.hp)), air: Math.max(...F.map(f => f.air)) };
    const txt = (s, x, y, col, px, al = 'left', title = false) => { ctx.font = `${px}px ${title ? 'Orbitron' : 'Share Tech Mono'}, monospace`; ctx.fillStyle = col; ctx.textAlign = al; ctx.fillText(s, x, y); };
    CORP_KEYS.forEach((k, i) => {
      const r = _corpCardRect(i), D = CORP_DEFS[k], C = HOUSE_CARD[k], f = F[i], hot = _corpPick?.hover === i, col = D.color, m = r.x + r.w / 2, L = r.x + 20, R = r.x + r.w - 20, w = r.w - 40;
      K.panel(ctx, r.x + 4, r.y + 4, r.w - 8, r.h - 8, { accent: col, house: col, glass: 0.95 });
      ctx.fillStyle = `${col}${hot ? '30' : '12'}`; ctx.fillRect(r.x + 8, r.y + 8, r.w - 16, r.h - 16);
      if (hot) { ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 20; ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1); ctx.restore(); }
      if (three) { _drawHouseShip(ctx, k, i, r, hot); K.logo(ctx, k, r.x + 42, r.y + 172, 40); txt(D.label.toUpperCase(), r.x + 72, r.y + 180, col, 21, 'left', true); } else {
      K.logo(ctx, k, m, r.y + 52, 84);
      txt(D.label.toUpperCase(), m, r.y + 112, col, 20, 'center', true); }
      ctx.save(); ctx.translate(0, dy);
      ctx.font = '10px Share Tech Mono, monospace';
      _wrapLines(ctx, D.trade ?? '', w).slice(0, 2).forEach((l, j) => txt(l, m, r.y + 127 + j * 12, '#a8b8cc', 10, 'center'));
      const rule = (y) => { ctx.fillStyle = `${col}66`; ctx.fillRect(L, y, w, 1); };
      rule(r.y + 150);
      K.icon(ctx, C.gift[1], L + 11, r.y + 172, 22, col);
      txt(C.gift[0], L + 30, r.y + 168, '#ffffff', 13);
      ctx.font = '11px Share Tech Mono, monospace';
      _wrapLines(ctx, C.gift[2], w - 30).slice(0, 3).forEach((l, j) => txt(l, L + 30, r.y + 183 + j * 13, '#d8e2f0', 11));
      rule(r.y + 218);
      const row = (y, ic, name, val, share, best) => {
        K.icon(ctx, ic, L + 8, y - 4, 15, '#c8d8f0'); txt(name, L + 24, y, '#a8b8cc', 11);
        txt(val, R, y, best ? '#1aff8c' : '#ffffff', 13, 'right');
        const bx = L + 88, bw = w - 88 - 44; ctx.fillStyle = '#232a3c'; ctx.fillRect(bx, y - 8, bw, 6); ctx.fillStyle = best ? '#1aff8c' : col; ctx.fillRect(bx, y - 8, bw * share, 6);
      };
      row(r.y + 238, 'heart', 'HEALTH', `${f.hp}`, f.hp / top.hp, f.hp === top.hp);
      row(r.y + 260, 'air', 'SUIT AIR', `${f.air} s`, f.air / top.air, f.air === top.air);
      txt('LEARNS TWICE AS FAST', L, r.y + 285, '#a8b8cc', 10);
      const cw = w / Math.max(2, f.fast.length);
      f.fast.forEach((s, j) => { const [ic, nm] = HOUSE_SKILL[s] ?? ['skills', s.toUpperCase()]; const x = L + j * cw; K.icon(ctx, ic, x + 8, r.y + 300, 16, '#1aff8c'); txt(nm, x + 20, r.y + 304, '#ffffff', 11); });
      rule(r.y + 316);
      txt('SHIPS OF THIS HOUSE', L, r.y + 332, '#a8b8cc', 10);
      K.icon(ctx, C.yard[0], L + 9, r.y + 348, 18, col); txt(C.yard[1], L + 26, r.y + 346, '#ffffff', 12); txt(C.yard[2], L + 26, r.y + 359, '#a8b8cc', 10);
      ctx.fillStyle = `${col}22`; ctx.fillRect(r.x + 10, r.y + 370, r.w - 20, 24);
      txt(C.play, m, r.y + 386, col, 11, 'center');
      ctx.restore();
      if (caps.length) {
        const mine = caps.filter(c => c.race === k).length;
        txt(mine ? `${mine} of your captains ${mine > 1 ? 'are' : 'is'} ${D.label}` : 'none of your captains', m, r.y + r.h - 12, mine ? '#8fe0a0' : '#9a8f8f', 10, 'center');
      }
    });
    const hint = 'click a house · ESC — back', y = _corpCardRect(0).y + _corpCardRect(0).h;
    txt(hint, cx, y + 26, '#c8d8f0', 11, 'center');
    ctx.restore();
  }
  function _drawCorpPick(ctx) {
    const three = _houses3() && UIKit?.V57?.houses; if (three && _menuGround(ctx, Date.now() / 1000)) { /* the title's Moon (update411) */ } else
    if (typeof Renderer.drawMenuSky === 'function') Renderer.drawMenuSky(Date.now() / 1000); else Renderer.drawBackground(0);   // the title's sky
    const W = Renderer.getWidth(), H = Renderer.getHeight(), cx = W / 2;
    ctx.save();
    ctx.fillStyle = 'rgba(4,6,12,0.55)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd27a'; ctx.font = '26px Orbitron, monospace';
    if (three) ctx.translate(0, -36); ctx.fillText('CHOOSE YOUR HOUSE', cx, 110);
    ctx.fillStyle = '#c8d8f0'; ctx.font = '12px Share Tech Mono, monospace';
    ctx.fillText('Four corporations run the Moon. Your captains come only from your house,', cx, 140);
    ctx.fillText('and a ship of your house will not fire on you — you trade with it instead.', cx, 158);
    if (three) ctx.translate(0, 36);
    if (typeof UIKit !== 'undefined' && UIKit.V57?.houses) return _drawHouses(ctx, cx);
    const caps = (Base.commanders?.() ?? []);
    CORP_KEYS.forEach((k, i) => {
      const r = _corpCardRect(i), D = CORP_DEFS[k], hot = _corpPick?.hover === i, col = D.color;
      const kit = typeof UIKit !== 'undefined' && !!UIKit.V57?.corp;                       // update375: the house's card in the kit
      if (kit) {
        UIKit.panel(ctx, r.x + 4, r.y + 4, r.w - 8, r.h - 8, { accent: col, house: col, glass: 0.93 });
        ctx.fillStyle = `${col}${hot ? '2c' : '14'}`; ctx.fillRect(r.x + 14, r.y + 14, r.w - 28, r.h - 28);
        ctx.fillStyle = col; ctx.fillRect(r.x + 24, r.y + 120, r.w - 48, 1); ctx.fillRect(r.x + 24, r.y + 168, r.w - 48, 1);
      } else { ctx.fillStyle = hot ? 'rgba(20,28,46,0.97)' : 'rgba(10,14,24,0.94)'; ctx.fillRect(r.x, r.y, r.w, r.h); }
      ctx.strokeStyle = col; ctx.lineWidth = hot ? 3 : 1.5; if (!kit) ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      if (hot) { ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 18; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1); ctx.restore(); }
      /* a face of the house */
      if (typeof CrewArt !== 'undefined' && CrewArt.faceOf && CrewArt.portrait) {
        const seed = CrewArt.strHash ? CrewArt.strHash(`house|${k}`) : i + 1;
        const face = { ...CrewArt.faceOf(seed, k) };
        ctx.save(); ctx.imageSmoothingEnabled = false;
        const paint = () => CrewArt.portrait(ctx, r.x + r.w / 2 - 48, r.y + 18, col, face, 96);
        if (typeof Palette !== 'undefined' && Palette.raw) Palette.raw(paint); else paint();
        ctx.restore();
      }
      ctx.textAlign = 'center';
      ctx.fillStyle = col; ctx.font = '18px Orbitron, monospace';
      ctx.fillText(D.label.toUpperCase(), r.x + r.w / 2, r.y + 142);
      ctx.fillStyle = '#9fb4d0'; ctx.font = '10px Share Tech Mono, monospace';
      ctx.fillText(D.fullName ?? D.label, r.x + r.w / 2, r.y + 158);
      ctx.fillStyle = '#d8e2f0'; ctx.font = '11px Share Tech Mono, monospace';
      const lines = _wrapLines(ctx, D.trade ?? '', r.w - (kit ? 40 : 28));
      lines.forEach((l, j) => ctx.fillText(l, r.x + r.w / 2, r.y + (kit ? 188 : 182) + j * 15));
      const perk = (typeof CORP_PERK_TEXT !== 'undefined' && CORP_PERK_TEXT[k]) || '';
      ctx.font = `${kit ? 11 : 10}px Share Tech Mono, monospace`;
      const pl = _wrapLines(ctx, perk, r.w - (kit ? 40 : 28));
      ctx.fillStyle = col;
      pl.forEach((l, j) => ctx.fillText(l, r.x + r.w / 2, r.y + 236 + j * 14));
      const mine = caps.filter(c => c.race === k).length;
      if (caps.length) {
        ctx.fillStyle = mine ? '#8fe0a0' : '#7a6a6a'; ctx.font = '10px Share Tech Mono, monospace';
        ctx.fillText(mine ? `${mine} of your captains ${mine > 1 ? 'are' : 'is'} ${D.label}` : 'none of your captains', r.x + r.w / 2, r.y + r.h - 16);
      }
    });
    ctx.font = '11px Share Tech Mono, monospace'; ctx.textAlign = 'center';
    const hint = 'click a house · ESC — back', hw = ctx.measureText(hint).width + 24;
    ctx.fillStyle = 'rgba(6,9,16,0.8)'; ctx.fillRect(cx - hw / 2, CORP_PICK.Y + CORP_PICK.H + 14, hw, 20);
    ctx.fillStyle = '#a8bcd4'; ctx.fillText(hint, cx, CORP_PICK.Y + CORP_PICK.H + 28);
    ctx.restore();
  }

  /* ══ A SHIP OF YOUR HOUSE (update327): her captain is of your corporation — no fight. She comes alongside and you trade:
     cells, air, a patch, her charts. Not a poster, not the patrol, not a boss; not in a chapter whose lesson is a fight. ══ */
  const HOUSE_TRADE = { FUEL: 3, FUEL_CC: 36, AIR: 200, AIR_CC: 15, HULL: 5, HULL_CC: 25, HAND_CC: 60 };
  const STORY_FIGHT_NEEDS = ['needsShieldBlock', 'needsLauncher', 'needsCloak', 'boarders', 'mercy', 'needsKarma', 'needsMet', 'needsTakenAlive',
                             'needsBroughtIn', 'needsParley', 'needsOrder', 'needsSpecialOrder', 'needsTabletUse', 'needsDeath', 'wounds', 'promise', 'needsCarrier'];
  function _houseMeets(cap, opts = {}) {
    const k = Base.corp?.();
    if (!k || !cap || cap.race !== k || cap.wantedId || opts.patrol || opts.syndicate || BossManager.isActive) return false;
    const ch = typeof Story !== 'undefined' ? Story.current() : null;
    if (ch && STORY_FIGHT_NEEDS.some(f => ch[f])) return false;
    return true;
  }
  /* SHE IS ON THE CHART AS YOUR OWN (update384, jj 23.12: „jak spotykamy naszą jednostkę … na mapie dalej jest zaznaczona jako
     enemy — to mylące”): which fight nodes hold a ship of your house is settled by the map's seed, not rolled at the door —
     so the chart, its card and a probe show her sign and her colour, and a red node is always a fight. As often as before. */
  const ALLY = { on: true, SHARE: 0.25 };
  function _allyNode(n, map = _sectorMap) {
    if (!ALLY.on || !n || (n.type !== 'combat' && n.type !== 'elite') || n.wantedId || n.storyGoal || !map || map.drillLane) return null;
    const k = Base.corp?.(); if (!k) return null;
    const ch = typeof Story !== 'undefined' ? Story.current() : null;
    if (ch && STORY_FIGHT_NEEDS.some(f => ch[f])) return null;
    const sec = map.sector ?? 1, odds = Math.min(0.55, 0.12 + sec * 0.12) * ALLY.SHARE;
    let h = 2166136261; for (const c of `ally|${map.seed}|${sec}|${n.id}`) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
    h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
    return ((h >>> 0) % 10000) / 10000 < odds ? k : null;
  }
  if (typeof MapNode !== 'undefined') MapNode.allyOf = (n) => _allyNode(n);
  function _meetAlly(k) {
    const sec = Save.getRun?.()?.sector ?? 1;
    Commander.setEnemy?.(null); _enemyShip = null; _clearFight();
    _event = _houseEvent(Commander.rollEnemy(sec, { race: k }));
    STATE = 'event'; _beginFade();
  }
  function _houseEvent(cap) {
    const run = Save.getRun?.(), cc = run?.scrap ?? 0, T = HOUSE_TRADE, D = CORP_DEFS[cap.race] ?? {};
    const choices = [];
    if (cc >= T.FUEL_CC) choices.push({ label: `Buy ${T.FUEL} cells of He2 (${T.FUEL_CC} CC)`, result: { scrap: -T.FUEL_CC, bundle: true, housePay: { tankFuel: T.FUEL } } });
    if (cc >= T.AIR_CC)  choices.push({ label: `Buy ${T.AIR} L of air (${T.AIR_CC} CC)`, result: { scrap: -T.AIR_CC, bundle: true, housePay: { tankAir: T.AIR } } });
    if (cc >= T.HULL_CC && _playerShip && _playerShip.hull < _playerShip.hullMax) choices.push({ label: `Let her crew patch your hull (${T.HULL_CC} CC)`, result: { scrap: -T.HULL_CC, bundle: true, housePay: { hull: T.HULL } } });
    if (_sectorMap && !_sectorMap.revealed) choices.push({ label: 'Swap charts — she has flown this sector', result: { houseCharts: true } });
    /* A HAND OF YOUR HOUSE (update348): she has one to spare — signed on at a bar's price, of your corporation */
    const aboard = (_playerShip?.crew ?? []).filter(c => !c.isPet && !c.dead).length;
    if (cc >= T.HAND_CC && _playerShip && aboard < 8 && typeof CrewMember !== 'undefined') {
      const hand = new CrewMember({ isPlayer: true, race: cap.race });
      choices.push({ label: `Sign on ${hand.name}, a spare ${D.label ?? ''} hand (${T.HAND_CC} CC)`, result: { scrap: -T.HAND_CC, bundle: true, crew: true, crewRec: hand } });
    }
    choices.push({ label: 'Wish her a quiet lane and fly on', result: {} });
    return { id: 'house_meeting', title: `${D.label ?? 'Friendly'} Ship`, house: true,
             speaker: { rec: cap, name: cap.name, role: `${D.label ?? ''} captain · your house` },
             text: `A ${D.label ?? ''} hull drops out of her jump and her guns stay cold. "Easy — we are ${D.label ?? 'yours'} too. `
                 + 'Nobody shoots family out here. Need anything? We trade at house prices."', choices };
  }

  /* ── NEW GAME, ASKED FIRST ───────────────────────────────
     It wipes everything: the base, the hangar, the barracks, the mess,
     the money and any contract in the air. So it asks, says exactly
     that, and the safe answer is the one under the cursor's way out
     (ESC too). */
  let _menuConfirm = false, _menuConfirmHover = null;
  function _menuConfirmRects() {
    const W = Renderer.getWidth(), H = Renderer.getHeight();
    const box = { x: W / 2 - 230, y: H / 2 - 90, w: 460, h: 180 };
    return {
      box,
      wipe: { x: box.x + 30,  y: box.y + box.h - 58, w: 190, h: 38 },
      keep: { x: box.x + 240, y: box.y + box.h - 58, w: 190, h: 38 },
    };
  }
  function _updateMenuConfirm() {
    const mx = Input.mouse.x, my = Input.mouse.y, R = _menuConfirmRects();
    _menuConfirmHover = Utils.pointInRect(mx, my, R.wipe.x, R.wipe.y, R.wipe.w, R.wipe.h) ? 'wipe'
                      : Utils.pointInRect(mx, my, R.keep.x, R.keep.y, R.keep.w, R.keep.h) ? 'keep' : null;
    if (Input.isPressed('Escape')) { _menuConfirm = false; return; }
    if (!Input.mouse.leftPressed) return;
    if (_menuConfirmHover === 'keep' || !_menuConfirmHover) { if (_menuConfirmHover) Audio.sfx.uiClick(); _menuConfirm = false; return; }
    Audio.sfx.uiClick();
    _startNewGame();
  }
  /** A game to go on with: a house chosen, a chapter flown, a hull out or changed (update329). A save never begun has none. */
  function _menuHasGame() {
    try {
      if (Base.corp?.()) return true;
      if ((Base.get().story?.done?.length ?? 0) > 0) return true;
      if (typeof Save !== 'undefined' && Save.hasShipInFlight?.()) return true;
      return Base.ships().some(e => e && e.data);
    } catch (e) { return true; }
  }
  /** NEW GAME, all the way in (update329): wipe, then your house, then the base. */
  function _startNewGame() {
    _newGame();
    if (_corpPickDue()) _openCorpPick(); else _openBase();
  }
  /** Wipe the save and start over, on the title screen. */
  function _newGame() {
    Save.reset();
    _menuConfirm = false;
    /* No menu-hull reset here any more (update131): the hull that flies
       past is cached on the RECORD it was built from, and a wipe leaves
       a different record (or none) — so it is rebuilt by itself. A second
       way of saying "build it again" would be a second register. */
    _playerShip = null; _enemyShip = null;
    /* THE START-OF-GAME GIFTS FOR THE NEW SAVE TOO (update253, jj 22.11: „jak daję restart, to nie pojawiają się
       bronie na początku, dopiero jak dam F5") — they were given at boot only, so a NEW GAME had none until a reload */
    /* THE CHAPTERS FIRST (update297; first of all since update310): the gifts below ask the story what they may give */
    try { if (typeof Story !== 'undefined') Story.beginFresh(); } catch (e) { /* */ }
    try { Base.giveHeliumGift?.(); } catch (e) { console.warn('[Game] helium gift:', e); }
    /* the papyrus and the seal, and the captain himself, wait for the act's pay now (update310, jj 7.12: „kapitan powinien być
       dopiero w akcie, kiedy jest o nim mowa, i gracz powinien go dostać jako nagrodę w poprzednim akcie") — both calls hold
       back by themselves in a new game; a game without the chapters still gets them here */
    try { Base.giveRecordGift?.(); } catch (e) { console.warn('[Game] record gift:', e); }
    /* a new game has shown no takings yet (update330): every ground taken from here on plays on the globe */
    try { Base.get().moonShown = []; Save.save(); } catch (e) { /* */ }
    let _cap0 = null;
    try { _cap0 = Base.giveStarterCaptain?.() ?? null; } catch (e) { console.warn('[Game] starter captain:', e); }
    UI.notify?.('A new game. The base is yours to build.', 'info');
    /* MEI'S FIRST WORD (update294): over the mess the first time the base opens — the Moon Dust Café is there. */
    try { if (typeof Lore !== 'undefined') Base.setMei?.(Lore.meiLine({ first: true })); } catch (e) { /* */ }
    if (_cap0) UI.notify?.(`${_cap0.name} waits in the MESS — your first commander, a ${(_cap0.specialties ?? []).map(k => SKILL_DEFS[k]?.label ?? k).join(', ')} specialist`
                         + ` (${(Commander.ATTRS ?? []).filter(k => Commander.attr(_cap0, k) > 0).map(k => `${k} ${Commander.attr(_cap0, k)}`).join(', ')}).`, 'good');
    else if (typeof Story !== 'undefined' && Story.captainHeld?.())
      UI.notify?.(`Nobody sits in the chair yet — no orders till the first captain comes, with the end of ACT ${Story.captainAct?.()?.roman ?? 'II'}. The crew mans its posts on its own.`, 'info');
  }
  function _drawMenuConfirm(ctx) {
    const W = Renderer.getWidth(), H = Renderer.getHeight(), R = _menuConfirmRects();
    if (typeof UIKit !== 'undefined' && UIKit.V57?.confirm) {
      /* IN THE v57 KIT (update357, jj's GPT `v57_pytania`): the question on a plate, the warning in three lines,
         WIPE AND START in red, KEEP MY GAME [ESC] in blue — the same rectangles */
      ctx.save();
      ctx.fillStyle = 'rgba(3,5,10,0.72)';
      ctx.fillRect(0, 0, W, H);
      UIKit.modal(ctx, R.box.x, R.box.y, R.box.w, R.box.h, { title: 'START A NEW GAME?', titleCol: '#e2ecf8', accent: '#ff5566' });
      ['This wipes the base, the hangar, the barracks,', 'the money and any contract in the air.', 'It cannot be undone.']
        .forEach((l, i) => UIKit.text(ctx, l, W / 2, R.box.y + 42 + i * 19, { size: 13, col: '#d8e2f0', align: 'center' }));
      UIKit.button(ctx, R.wipe.x, R.wipe.y, R.wipe.w, R.wipe.h, 'WIPE AND START', { accent: '#ff5566', main: true, size: 14, state: _menuConfirmHover === 'wipe' ? 'hover' : 'normal' });
      UIKit.button(ctx, R.keep.x, R.keep.y, R.keep.w, R.keep.h, 'KEEP MY GAME [ESC]', { accent: '#4db8ff', main: true, size: 14, state: _menuConfirmHover === 'keep' ? 'hover' : 'normal' });
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.fillStyle = 'rgba(3,5,10,0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(13,17,32,0.97)';
    ctx.beginPath(); ctx.roundRect(R.box.x, R.box.y, R.box.w, R.box.h, 6); ctx.fill();
    ctx.strokeStyle = '#ff7c20'; ctx.lineWidth = 1; ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff9a50';
    ctx.font = '18px Orbitron, monospace';
    ctx.fillText('START A NEW GAME?', W / 2, R.box.y + 36);
    ctx.fillStyle = '#9fb0c4';
    ctx.font = '12px Share Tech Mono, monospace';
    ctx.fillText('This wipes the base, the hangar, the barracks, the money', W / 2, R.box.y + 66);
    ctx.fillText('and any contract in the air. It cannot be undone.', W / 2, R.box.y + 84);
    [[R.wipe, 'WIPE AND START', '#ff7c20', 'wipe'], [R.keep, 'KEEP MY GAME', '#4db8ff', 'keep']].forEach(([r, label, col, id]) => {
      const hot = _menuConfirmHover === id;
      ctx.fillStyle = hot ? 'rgba(255,255,255,0.08)' : 'rgba(8,10,18,0.9)';
      ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 4); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = hot ? 2 : 1; ctx.stroke();
      ctx.fillStyle = col;
      ctx.font = '13px Orbitron, monospace';
      ctx.fillText(label, r.x + r.w / 2, r.y + 24);
    });
    ctx.fillStyle = '#2a4060';
    ctx.font = '10px Share Tech Mono, monospace';
    ctx.fillText('ESC — keep my game', W / 2, R.box.y + R.box.h + 18);
    ctx.restore();
  }

  /* ── OPTIONS ──────────────────────────────────────────────
   *
   * The whole settings subsystem already existed and was wired to
   * NOTHING: `Save.getSetting/setSetting`, `_defaultSettings()` with
   * three volume levels, and `Audio.setMasterVolume/SfxVolume/
   * MusicVolume` — every one of them written, persisted, and never
   * called by a single line of game code. A game with procedural music
   * and no way to turn it down is a game people play on mute.
   *
   * Three sliders and a mute toggle. Dragging is live (you hear what
   * you are setting) and the value is written to the save on release,
   * because Save.setSetting hits localStorage.
   */
  const OPT_ROWS = [
    { key: 'masterVolume', label: 'MASTER',  apply: v => Audio.setMasterVolume(v) },
    { key: 'sfxVolume',    label: 'EFFECTS', apply: v => Audio.setSfxVolume(v)    },
    { key: 'musicVolume',  label: 'MUSIC',   apply: v => Audio.setMusicVolume(v)  },
  ];
  const OPT_BAR = { x: 470, w: 340, h: 16, top: 222, gap: 48 };
  const OPT_SW = { top: 422, gap: 50 };                       // the switches under the levers, a panel of their own (update373)
  let _optDrag = null;      // key being dragged, or null
  let _optHover = null;

  function _optRowRect(i) {
    return { x: OPT_BAR.x, y: OPT_BAR.top + i * OPT_BAR.gap, w: OPT_BAR.w, h: OPT_BAR.h };
  }
  /* JUMP FILMS (update122, jj: "wprowadź w opcjach możliwość
     wyłączenia"). A row of its own under the three levels; BACK and
     MUTE moved down one row to make room. */
  function _optFilmsRect() { return { x: 470, y: OPT_SW.top, w: 340, h: 34 }; }
  /* THE TUTORIAL (update333, jj 15.12: „w menu przełącznik do tego tutoriala, aby pokazywał lub nie”): Marcus's cards and
     the gunnery lesson of a new game — a row under the films; BACK and MUTE down one more */
  function _optTutorialRect() { return { x: 470, y: OPT_SW.top + OPT_SW.gap, w: 340, h: 34 }; }
  /* SCREEN SHAKE (update372): the world's jolt when a hull is hit — for whoever it bothers */
  function _optShakeRect() { return { x: 470, y: OPT_SW.top + 2 * OPT_SW.gap, w: 340, h: 34 }; }
  function _shakeOn() { return Save.getSetting?.('screenShake') !== false; }
  /* THE FIGHT IN 3D (update403): where both hulls are modelled; off: the side view everywhere. The testers' package has no such row */
  function _opt3DRect() { return { x: 470, y: OPT_SW.top + 3 * OPT_SW.gap, w: 340, h: 34 }; }
  const _optSwitches = () => (_optDoor3D() ? 4 : 3);
  function _optBackRect() { return { x: 470, y: OPT_SW.top + _optSwitches() * OPT_SW.gap + 18, w: 150, h: 40 }; }
  function _optMuteRect() { return { x: 660, y: OPT_SW.top + _optSwitches() * OPT_SW.gap + 18, w: 150, h: 40 }; }
  function _fight3DOn() { return Save.getSetting?.('fight3D') !== false; }
  function _tutorialOn() { return Save.getSetting?.('tutorial') !== false; }

  /* REGOLITH IS SHELVED (update138, jj: "ta paleta regolit słabo na razie,
     później może do niej wrócimy, ale to chyba nie to, czego szukamy").
     The switch is off the options screen and the game is always CLASSIC;
     palette.js stays, its filter installed and passing everything through,
     so going back to it is one line here. */
  const PALETTE_SWITCH = false;
  function _paletteMode() {
    if (!PALETTE_SWITCH) return 'classic';
    return Save.getSetting?.('palette') === 'regolith' ? 'regolith' : 'classic';
  }
  /** Put the filter on the screen and set it to the saved choice. */
  function _applyPalette() {
    if (typeof Palette === 'undefined') return;
    Palette.install(Renderer.getCtx());
    Palette.set(_paletteMode());
  }

  /** The films are on unless the player turned them off — an old save
   *  without the setting plays them. */
  function _filmsOn() { return Save.getSetting?.('jumpFilms') !== false; }

  /** Read a level, falling back to the shipped default. */
  function _optValue(key) {
    const v = Save.getSetting?.(key);
    if (typeof v === 'number') return Utils.clamp(v, 0, 1);
    return { masterVolume: 0.8, sfxVolume: 1.0, musicVolume: 0.35 }[key] ?? 0.8;
  }

  /** Mute is its own persisted flag, independent of the three levels. */
  function _optMuted() { return Save.getSetting?.('muted') === true; }

  const _optDoor3D = () => typeof Iso !== 'undefined' && Iso.door;
  const OPT_3D = { x: 1052, y: 24, w: 204, h: 36 };                       // THE 3D FIGHT, a trial with a door of its own (update397)
  function _updateOptions() {
    const mx = Input.mouse.x, my = Input.mouse.y;

    // ESC and a click on BACK both leave.
    if (Input.isPressed('Escape')) { STATE = 'menu'; _beginFade(); _optDrag = null; return; }

    _optHover = null;
    OPT_ROWS.forEach((row, i) => {
      const r = _optRowRect(i);
      // A generous grab band — a 16px bar is hard to hit exactly.
      if (Utils.pointInRect(mx, my, r.x - 8, r.y - 10, r.w + 16, r.h + 20)) _optHover = row.key;
    });
    const back = _optBackRect(), mute = _optMuteRect();
    if (Utils.pointInRect(mx, my, back.x, back.y, back.w, back.h)) _optHover = 'back';
    if (Utils.pointInRect(mx, my, mute.x, mute.y, mute.w, mute.h)) _optHover = 'mute';
    const films = _optFilmsRect();
    if (Utils.pointInRect(mx, my, films.x, films.y, films.w, films.h)) _optHover = 'films';
    const tut = _optTutorialRect();
    if (Utils.pointInRect(mx, my, tut.x, tut.y, tut.w, tut.h)) _optHover = 'tutorial';
    const shk = _optShakeRect();
    if (Utils.pointInRect(mx, my, shk.x, shk.y, shk.w, shk.h)) _optHover = 'shake';
    const v3 = _opt3DRect();
    if (_optDoor3D() && Utils.pointInRect(mx, my, v3.x, v3.y, v3.w, v3.h)) _optHover = 'fight3d';
    const d3 = OPT_3D; if (_optDoor3D() && Utils.pointInRect(mx, my, d3.x, d3.y, d3.w, d3.h)) _optHover = '3d';

    Audio.hoverCue?.(_optHover ? `opt:${_optHover}` : null);

    if (Input.mouse.leftPressed) {
      if (_optHover === 'back') {
        Audio.sfx.uiClick(); STATE = 'menu'; _beginFade(); return;
      }
      if (_optHover === 'mute') {
        Audio.sfx.uiClick();
        /* MUTE no longer overwrites masterVolume with 0 (update42).
           It used to, which meant the zero was saved, survived F5 —
           the game booted silent — and UNMUTE restored a guessed 0.8
           instead of the level the player had actually set. */
        const next = !_optMuted();
        Save.setSetting?.('muted', next);
        Audio.setMuted?.(next);
        return;
      }
      if (_optHover === 'films') {
        Audio.sfx.uiClick();
        const next = !_filmsOn();
        Save.setSetting?.('jumpFilms', next);
        if (typeof JumpScene !== 'undefined') JumpScene.enabled = next;
        return;
      }
      if (_optHover === '3d') { Audio.sfx.uiClick(); location.search = '?walka3d'; return; }      // update397
      if (_optHover === 'fight3d') {                                         // from the next fight on (update403)
        Audio.sfx.uiClick();
        Save.setSetting?.('fight3D', !_fight3DOn());
        if (_fight3DOn()) { Iso.load(); if (typeof IsoBase !== 'undefined') IsoBase.load(); }
        return;
      }
      if (_optHover === 'shake') {
        Audio.sfx.uiClick();
        Save.setSetting?.('screenShake', !_shakeOn());
        return;
      }
      if (_optHover === 'tutorial') {
        Audio.sfx.uiClick();
        Save.setSetting?.('tutorial', !_tutorialOn());
        return;
      }
      if (_optHover && OPT_ROWS.some(r => r.key === _optHover)) _optDrag = _optHover;
    }

    if (_optDrag) {
      if (!Input.mouse.leftDown) {
        // Persist ONCE, on release. The comment used to say this while
        // the drag branch below called setSetting — which writes
        // localStorage — on every frame (update42).
        Save.saveSettings?.();
        _optDrag = null;
      } else {
        const i = OPT_ROWS.findIndex(r => r.key === _optDrag);
        const r = _optRowRect(i);
        const v = Utils.clamp((mx - r.x) / r.w, 0, 1);
        // Live: you hear the level you are setting while you set it.
        (Save.setSettingLive ?? Save.setSetting)?.call(Save, _optDrag, v);
        OPT_ROWS[i].apply(v);
      }
    }
  }

  /* THE OPTIONS IN THE KIT (update373): over the title's own sky, one framed panel — SOUND and THE GAME under their plates,
     levers in steel channels, switches with a lamp. The same rows, the same places and clicks as the old screen
     (`OPT_KIT.on` false: that one). */
  const OPT_KIT = { on: true, x: 316, w: 648 };
  function _drawOptionsKit(ctx) {
    const K = UIKit, W = Renderer.getWidth(), H = Renderer.getHeight(), P = OPT_KIT, F = 'Share Tech Mono, monospace';
    if (typeof Renderer.drawMenuSky === 'function') Renderer.drawMenuSky(Date.now() / 1000); else Renderer.drawBackground(0);
    ctx.save();
    ctx.fillStyle = 'rgba(4,6,12,0.45)'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.fillStyle = '#e8f0fa'; ctx.font = '30px Orbitron, monospace';
    ctx.shadowColor = '#000'; ctx.shadowBlur = 8; ctx.fillText('OPTIONS', W / 2, 92); ctx.shadowBlur = 0;
    K.panel(ctx, P.x, OPT_BAR.top - 46, P.w, 2 * OPT_BAR.gap + 92, { title: 'SOUND', accent: '#4db8ff', glass: 0.86 });
    K.panel(ctx, P.x, OPT_SW.top - 34, P.w, _optSwitches() * OPT_SW.gap + 32, { title: 'THE GAME', accent: '#ffb020', glass: 0.86 });
    const gild = typeof UITrim !== 'undefined' && UITrim.on();                                     // update392: the levers in the windows' own metal
    const label = (t, y, hot) => { ctx.textAlign = 'right'; ctx.font = `14px ${F}`; ctx.fillStyle = hot ? '#ffffff' : '#a8b8cc'; ctx.fillText(t, OPT_BAR.x - 20, y); };
    OPT_ROWS.forEach((row, i) => {
      const r = _optRowRect(i), v = _optValue(row.key), hot = _optHover === row.key || _optDrag === row.key, mute = _optMuted();
      label(row.label, r.y + 13, hot);
      if (gild) UITrim.holder(ctx, r.x - 4, r.y - 3, r.w + 8, r.h + 6);
      else {
      ctx.fillStyle = '#05080e'; ctx.fillRect(r.x - 4, r.y - 3, r.w + 8, r.h + 6);                  // the channel
      ctx.strokeStyle = hot ? '#8fa4c0' : K.STEEL.hi; ctx.lineWidth = 1.5; ctx.strokeRect(r.x - 4, r.y - 3, r.w + 8, r.h + 6);
      }
      const n = 20, sw = (r.w - (n - 1) * 2) / n;                                                  // twenty even pips: 5% each
      for (let q = 0; q < n; q++) {
        const f = Utils.clamp(v * n - q, 0, 1), x = r.x + q * (sw + 2);
        ctx.fillStyle = '#121a28'; ctx.fillRect(x, r.y + 2, sw, r.h - 4);
        if (f > 0) { ctx.fillStyle = mute ? '#4a5568' : hot ? '#7fd0ff' : '#3a9be0'; ctx.fillRect(x, r.y + 2, sw * f, r.h - 4); ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(x, r.y + 2, sw * f, 2); }
      }
      const gx = Math.round(r.x + r.w * v);                                                        // the lever's knob
      ctx.fillStyle = '#0b0f18'; ctx.fillRect(gx - 6, r.y - 7, 12, r.h + 14);
      ctx.fillStyle = gild ? (hot ? '#fff0bf' : '#dcb158') : hot ? '#e8f0fa' : '#a9b6c8'; ctx.fillRect(gx - 5, r.y - 6, 10, r.h + 12);
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(gx - 5, r.y - 6, 10, 1);
      ctx.fillStyle = gild ? '#6e4d17' : '#3a4658'; ctx.fillRect(gx - 1, r.y - 2, 2, r.h + 4);
      ctx.textAlign = 'left'; ctx.font = `14px ${F}`; ctx.fillStyle = mute ? '#ff9a5a' : hot ? '#ffffff' : '#a8b8cc';
      ctx.fillText(mute ? 'MUTED' : `${Math.round(v * 100)}%`, r.x + r.w + 18, r.y + 13);
    });
    [[_optFilmsRect(), _filmsOn(), 'films', 'JUMP FILMS', 'the jump and the arrival are shown \u2014 ENTER skips one', 'jumps and arrivals happen at once'],
     [_optTutorialRect(), _tutorialOn(), 'tutorial', 'TUTORIAL', 'a new game: Marcus shows each module and how to shoot', 'no lessons \u2014 for a player who knows the ropes'],
     [_optShakeRect(), _shakeOn(), 'shake', 'SCREEN SHAKE', 'a hit jolts the ships \u2014 the panels stay put', 'the picture stays still in a fight'],
     ...(_optDoor3D() ? [[_opt3DRect(), _fight3DOn(), 'fight3d', 'FIGHTS IN 3D', 'and the base; against ships that have their 3D model', 'the fights and the base from the side, as before']] : [])].forEach(([r, on, id, name, yes, no]) => {
      const hot = _optHover === id, col = on ? '#1aff8c' : '#ff9a5a', h = r.h - 6;
      label(name, r.y + 19, hot);
      K.button(ctx, r.x, r.y, 92, h, on ? 'ON' : 'OFF', { accent: col, on: on || !gild, state: hot ? 'hover' : 'normal', size: 13 });      // lit only when it is on (update392)
      ctx.textAlign = 'left'; ctx.font = `11px ${F}`; ctx.fillStyle = hot ? '#c8d4e4' : '#8a9fb8';
      ctx.fillText(on ? yes : no, r.x + 106, r.y + 18);
    });
    if (_optDoor3D()) K.button(ctx, OPT_3D.x, OPT_3D.y, OPT_3D.w, OPT_3D.h, '3D FIGHT · TRIAL', { accent: '#ffb52e', state: _optHover === '3d' ? 'hover' : 'normal', size: 13 });
    const b = _optBackRect(), m = _optMuteRect(), muted = _optMuted();
    K.button(ctx, b.x, b.y, b.w, b.h, 'BACK', { accent: '#4db8ff', main: true, state: _optHover === 'back' ? 'hover' : 'normal' });
    K.button(ctx, m.x, m.y, m.w, m.h, muted ? 'UNMUTE' : 'MUTE', { accent: muted ? '#ffd700' : '#ff9a5a', on: muted, state: _optHover === 'mute' ? 'hover' : 'normal' });
    ctx.textAlign = 'center'; ctx.font = `11px ${F}`; ctx.fillStyle = '#c8d4e4'; ctx.shadowColor = '#000'; ctx.shadowBlur = 4;
    ctx.fillText('ESC to go back', W / 2, b.y + b.h + 18);
    ctx.restore();
  }

  function _drawOptions(ctx) {
    if (OPT_KIT.on && typeof UIKit !== 'undefined') return _drawOptionsKit(ctx);
    Renderer.drawBackground(Date.now() * 0.006);
    const W = Renderer.getWidth(), H = Renderer.getHeight();

    ctx.save();
    ctx.fillStyle = 'rgba(5,7,14,0.78)';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#4db8ff';
    ctx.font = '30px Orbitron, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('OPTIONS', W / 2, 170);
    ctx.fillStyle = '#5f7893';
    ctx.font = '11px Share Tech Mono, monospace';
    ctx.fillText('Drag a bar to set the level — you hear it as you drag.', W / 2, 196);

    OPT_ROWS.forEach((row, i) => {
      const r = _optRowRect(i);
      const v = _optValue(row.key);
      const hot = _optHover === row.key || _optDrag === row.key;

      ctx.textAlign = 'right';
      ctx.font = '13px Share Tech Mono, monospace';
      ctx.fillStyle = hot ? '#c8e8ff' : '#7a90a8';
      ctx.fillText(row.label, r.x - 20, r.y + 13);

      ctx.fillStyle = '#0a1018';
      ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 3); ctx.fill();
      ctx.fillStyle = v > 0 ? (hot ? '#4db8ff' : '#2f7fc4') : '#3d2430';
      ctx.beginPath(); ctx.roundRect(r.x, r.y, Math.max(3, r.w * v), r.h, 3); ctx.fill();
      ctx.strokeStyle = hot ? '#4db8ff' : '#1e2d4a'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(r.x + 0.5, r.y + 0.5, r.w, r.h, 3); ctx.stroke();

      // Grip, so it reads as draggable rather than as a progress bar.
      const gx = r.x + r.w * v;
      ctx.fillStyle = hot ? '#c8e8ff' : '#9fdcff';
      ctx.fillRect(gx - 2, r.y - 5, 4, r.h + 10);

      ctx.textAlign = 'left';
      ctx.fillStyle = hot ? '#c8e8ff' : '#7a90a8';
      ctx.font = '12px Share Tech Mono, monospace';
      ctx.fillText(`${Math.round(v * 100)}%`, r.x + r.w + 16, r.y + 13);
    });

    // JUMP FILMS — a switch: the label at the left like the levels, the
    // state in a box you click.
    {
      const r = _optFilmsRect(), on = _filmsOn(), hot = _optHover === 'films';
      ctx.textAlign = 'right';
      ctx.font = '13px Share Tech Mono, monospace';
      ctx.fillStyle = hot ? '#c8e8ff' : '#7a90a8';
      ctx.fillText('JUMP FILMS', r.x - 20, r.y + 22);
      ctx.fillStyle = hot ? 'rgba(26,140,255,0.18)' : 'rgba(13,17,32,0.92)';
      ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 4); ctx.fill();
      ctx.strokeStyle = on ? '#1aff8c' : '#ff7c20'; ctx.lineWidth = hot ? 2 : 1;
      ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 4); ctx.stroke();
      ctx.fillStyle = on ? '#1aff8c' : '#ff7c20';
      ctx.font = '14px Orbitron, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(on ? 'ON' : 'OFF', r.x + r.w / 2, r.y + 22);
      ctx.fillStyle = '#5f7893';
      ctx.font = '10px Share Tech Mono, monospace';
      ctx.fillText(on ? 'the jump and the arrival are shown — ENTER skips one'
                      : 'jumps and arrivals happen at once', r.x + r.w / 2, r.y + r.h + 14);
    }

    // THE TUTORIAL — the same kind of switch (update333)
    {
      const r = _optTutorialRect(), on = _tutorialOn(), hot = _optHover === 'tutorial';
      ctx.textAlign = 'right';
      ctx.font = '13px Share Tech Mono, monospace';
      ctx.fillStyle = hot ? '#c8e8ff' : '#7a90a8';
      ctx.fillText('TUTORIAL', r.x - 20, r.y + 22);
      ctx.fillStyle = hot ? 'rgba(26,140,255,0.18)' : 'rgba(13,17,32,0.92)';
      ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 4); ctx.fill();
      ctx.strokeStyle = on ? '#1aff8c' : '#ff7c20'; ctx.lineWidth = hot ? 2 : 1;
      ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 4); ctx.stroke();
      ctx.fillStyle = on ? '#1aff8c' : '#ff7c20';
      ctx.font = '14px Orbitron, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(on ? 'ON' : 'OFF', r.x + r.w / 2, r.y + 22);
      ctx.fillStyle = '#5f7893';
      ctx.font = '10px Share Tech Mono, monospace';
      ctx.fillText(on ? 'a new game: Marcus shows each module and how to shoot'
                      : 'no lessons — for a player who knows the ropes', r.x + r.w / 2, r.y + r.h + 14);
    }

    // SCREEN SHAKE — another (update372)
    {
      const r = _optShakeRect(), on = _shakeOn(), hot = _optHover === 'shake';
      ctx.textAlign = 'right';
      ctx.font = '13px Share Tech Mono, monospace';
      ctx.fillStyle = hot ? '#c8e8ff' : '#7a90a8';
      ctx.fillText('SCREEN SHAKE', r.x - 20, r.y + 22);
      ctx.fillStyle = hot ? 'rgba(26,140,255,0.18)' : 'rgba(13,17,32,0.92)';
      ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 4); ctx.fill();
      ctx.strokeStyle = on ? '#1aff8c' : '#ff7c20'; ctx.lineWidth = hot ? 2 : 1;
      ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 4); ctx.stroke();
      ctx.fillStyle = on ? '#1aff8c' : '#ff7c20';
      ctx.font = '14px Orbitron, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(on ? 'ON' : 'OFF', r.x + r.w / 2, r.y + 22);
      ctx.fillStyle = '#5f7893';
      ctx.font = '10px Share Tech Mono, monospace';
      ctx.fillText(on ? 'a hit jolts the ships — the panels stay put'
                      : 'the picture stays still in a fight', r.x + r.w / 2, r.y + r.h + 14);
    }

    const back = _optBackRect(), mute = _optMuteRect();
    const muted = _optMuted();
    [[back, 'BACK', '#4db8ff', 'back'],
     [mute, muted ? 'UNMUTE' : 'MUTE', muted ? '#ffd700' : '#ff7c20', 'mute']]
      .forEach(([r, label, col, id]) => {
        const hot = _optHover === id;
        ctx.fillStyle = hot ? 'rgba(26,140,255,0.18)' : 'rgba(13,17,32,0.92)';
        ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 4); ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = hot ? 2 : 1;
        ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 4); ctx.stroke();
        ctx.fillStyle = col;
        ctx.font = '14px Orbitron, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(label, r.x + r.w / 2, r.y + 26);
      });

    ctx.fillStyle = '#2a4060';
    ctx.font = '10px Share Tech Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('ESC to go back', W / 2, _optBackRect().y + _optBackRect().h + 22);
    ctx.restore();
  }

  // ── MAP ───────────────────────────────────────────────────
  /**
   * TAB, wherever the player presses it (update74).
   *
   * It used to mean two different things in two places: in a fight it
   * walked the crew list, and on the MAP it was a second key for M and
   * flipped between the map and the ship — so the same finger did
   * something else depending on which screen was up, which is how it
   * came back as a bug report. TAB is the crew key now, everywhere.
   * M and the on-screen button are the view.
   *
   * Lifted into a function rather than copied into the second place,
   * because two copies of a selection rule drift the first time one of
   * them learns about a new kind of crewman.
   */
  /* TAB IS THE MODULES' NOW (update411, jj 1.01: „TAB włącza i wyłącza info modułów, nasze i przeciwnika”): every module's plate on, or only the one under the pointer. Q walks down the crew list, as TAB did. */
  function _crewKeys() {
    if (Input.isPressed('KeyQ')) _cycleCrew();
    if (Input.isPressed('Tab')) { if (typeof Iso !== 'undefined' && Iso.showPlates && Iso.on()) { Iso.showPlates(); Audio.sfx.uiClick?.(); } else _cycleCrew(); }
  }
  function _cycleCrew() {
    const roster = Renderer.crewRoster({ playerShip: _playerShip, enemyShip: _enemyShip })
      .filter(c => c && c.isPlayer && c.alive && !c.isPet);
    if (!roster.length) return false;
    const cur = UI.getSelectedCrew?.();
    const at  = roster.indexOf(cur);
    // Not on the list (nobody selected, or a beast/dead man was) →
    // start at the top. Otherwise one down, wrapping.
    UI.selectCrew(roster[at === -1 ? 0 : (at + 1) % roster.length]);
    Audio.sfx.uiClick?.();
    return true;
  }

  /** A passenger who died fails his job at once, and the log says so (update162). */
  function _watchPassengers() {
    if (!_playerShip || !(Save.getRun()?.jobs ?? []).some(j => j.kind === 'vip' && j.state === 'aboard')) return;
    (Base.passengerDeaths?.(_playerShip) ?? []).forEach(j =>
      UI.notify(`${j.client} is dead — the job has failed${j.depositPaid != null ? `, your ${j.depositPaid} CC deposit with it` : `. Fine ${j.fine} CC at the end of the contract`}.`, 'alert'));
  }

  function _updateMap(dt) {
    if (!_scene3) _playerShip?.seatAgainst?.(null);        // the fight over: back at her own height (update389)
    /* the crew's firsts off a fight (update313): a click on the card puts it away and is not a click on the map */
    if (typeof ModuleTips !== 'undefined' && ModuleTips.tick) {
      const m = Input.mouse;
      if (ModuleTips.tick(dt, m.leftPressed ? { x: m.x, y: m.y } : null, _mapView === 'ship' && !(typeof Drill !== 'undefined' && Drill.active()) && !_event && !_storyCard ? _playerShip : null, _mapView !== 'ship' && !(typeof Drill !== 'undefined' && (Drill.active() || Drill.probeWanted?.())) && !_event && !_storyCard && !_eventResult ? _playerShip : null)) { m.leftPressed = false; _pressConsumed = true; }
    }
    if (_sosQuiet > 0) _sosQuiet = Math.max(0, _sosQuiet - dt);      // the channel comes back (update259)
    _watchPassengers();
    _stowTick(dt);
    _searchErrandTick(dt);
    /* THE TANKS RUN ON THE MAP TOO (update222, jj: "paliwo i powietrze nie zużywa się na mapie, powinno się
       zużywać bez względu na walkę lub nie, w każdym miejscu na mapie oprócz portów"): the O2 module makes its
       air out of the tank (`_tankLive`, oxygen.js) and the drive burns its He2 and the leaks run (`Tanks.update`)
       — as in a fight. A port is `_updateStation`: off the clock, nothing drawn. */
    if (_playerShip && typeof Tanks !== 'undefined') { Tanks.ensure(_playerShip); _playerShip._tankLive = true; }
    if (_playerShip) _playerShip.update(dt);
    if (_playerShip && typeof Fighters !== 'undefined') Fighters.idle(dt, _playerShip);   // her lift and orders on the map (update256)
    if (_playerShip && typeof Tanks !== 'undefined' && dt > 0) Tanks.update(_playerShip, dt);

    /* THE FILE SWALLOWS THE MAP. While it is open nothing behind it
       moves or takes a click — a modal that leaves the jump nodes live
       is how a player ends up jumping while reading. */
    /* THE CAPTAIN'S PATH (update306) takes the map while it is open; T opens it, from the map or from his file */
    if (_tree) { _updateTree(dt); return; }
    if (_commander && Input.isPressed('KeyT') && !_storyCard) { _dossier = false; _openTree(_commander); return; }
    if (_dossier) { _updateDossier(); return; }
    /* THE CHAPTER'S BRIEFING (update297) takes the map until it is clicked away. */
    if (_storyCard) {
      _storyCard.t += dt;
      _storyCard.amb = (_storyCard.amb ?? 0) + dt;
      /* its title first (update302, StoryView.drawOpening): a click cuts the title to the card, the next puts it away.
         THE TITLE WAITS (update308, jj 7.12: „akt animacja za szybko znika, powinna zniknąć na kliknięcie"): its clock stops
         just before the fade until a click; only the ship and the stars go on moving (`amb`). */
      const hold = typeof StoryView !== 'undefined' ? StoryView.OPEN.HOLD : 0;
      if (!_storyCard.go && _storyCard.t > STORY_TITLE_WAIT()) _storyCard.t = STORY_TITLE_WAIT();
      const press = Input.mouse.leftPressed || Input.isPressed('Space') || Input.isPressed('Enter') || Input.isPressed('Escape');
      if (press && _storyCard.t < hold) { _storyCard.go = true; _storyCard.t = hold; Audio.sfx.uiClick?.(); }
      else if (press && _storyCard.t > hold + 0.4) { _storyCard = null; Audio.sfx.uiClick?.(); }
      return;
    }
    /* THE DRILL (update366, js/drill.js): chapter 1 of a new game opens on her decks, Marcus walking the three hands to
       their posts; the map waits till it is done or skipped. A click on its card is not a click on her deck. */
    if (typeof Drill !== 'undefined' && _playerShip && !_event) {
      if (!Drill.active() && Drill.wanted()) Drill.begin(_playerShip);
      /* chapter 2: the scanner first (update366) — a probe aboard, the note till the sector is lit */
      if (Drill.probeWanted()) {
        const run = Save.getRun();
        if (!run.probeGiven && !_probesAboard().length && _playerShip.cargo) { _storyPay({ cargo: [['survey_probe', 1]] }); }
        if (!run.probeGiven) Save.updateRun({ probeGiven: true });
        if (_sectorMap?.revealed) Save.updateRun({ probeDone: true });
      }
      if (Drill.active()) {
        _mapView = 'ship';
        const m = Input.mouse;
        if (Drill.update(dt, _playerShip, m.leftPressed ? { x: m.x, y: m.y } : null, _paused)) { m.leftPressed = false; _pressConsumed = true; }
      }
    }
    // What an event did (update106): the window takes the map's input until closed.
    if (_updateEventResult()) return;
    /* THE END OF ACT I (update301): the finale's window closed — the contract ends as at any exit beacon */
    if (_storyFinishPending && !_event) { _storyFinishPending = false; _nextSector(); return; }
    // The Book of tablets (update99) — B, on the map as in a fight.
    if (_bookKey()) return;
    if (_B().open) { _updateBook('map'); return; }
    // Tablets used in flight run their clocks here too (update101: the Djed).
    Chips?.tick?.(dt);
    /* The log window is on the map too now (update90a): its key and its
       tab work here as they do in a fight. */
    if (Input.isPressed('KeyL')) UI.toggleLog();
    if (Input.mouse.leftPressed && UI.logClick?.(Input.mouse.x, Input.mouse.y)) return;
    /* The strip is drawn by drawHUD, which runs in BOTH map views —
       so the button works in both. Restricting it to the ship view
       would have made a visible button dead half the time. */
    // update104: his face and name in the commander bar (the strip is gone).
    if (_commander && Input.mouse.leftPressed) {
      const r = Renderer.commanderStripRect();
      if (Utils.pointInRect(Input.mouse.x, Input.mouse.y, r.x, r.y, r.w, r.h)) {
        _dossier = true;
        Audio.sfx.uiClick?.();
        return;
      }
    }

    // A gun won in the last fight is waiting to be stowed.
    if (_pendingLocker) {
      const key = _pendingLocker;
      _pendingLocker = null;
      _openWeaponLocker(key);
      return;
    }

    /* A BOSS CHIP THAT DID NOT FIT (update49). The spec is explicit
       that a guaranteed reward must not quietly disappear when the
       hold is full — so it waits here and opens the hold the moment
       the fight is over, exactly the way a won gun does. */
    if (_queuedChip) {
      const key = _queuedChip;
      _queuedChip = null;
      _openChipLocker(key);
      return;
    }
    if (_queuedRecords.length) {           // the boss's record, same door (update184)
      _openChipLocker(_queuedRecords.shift());
      return;
    }

    // Fires (and other hazards) can finish a ship OUTSIDE combat —
    // don't wait for the next fight to notice we're dead.
    if (_playerShip) {
      const crewAlive = _playerCrewAliveCount() > 0;
      if (_playerShip.hull <= 0 || !crewAlive) {
        UI.notify(!crewAlive ? 'All crew lost…' : 'Hull breach — ship lost…', 'alert');
        /* Re-Atum answers a hull at 0 out of a fight too (update103) —
           a fire in flight sinks her as surely as a gun. */
        if (crewAlive && _reAtumRescue('hull')) return;
        _onLose();
        return;
      }
    }
    // TAB / M or the on-screen button flips between MAP and SHIP view
    const mx = Input.mouse.x, my = Input.mouse.y;
    const btn = _mapToggleRect();
    const btnClick = Input.mouse.leftPressed &&
      Utils.pointInRect(mx, my, btn.x, btn.y, btn.w, btn.h);
    const holdBtn = _holdBtnRect();
    const holdClick = Input.mouse.leftPressed &&
      Utils.pointInRect(mx, my, holdBtn.x, holdBtn.y, holdBtn.w, holdBtn.h);
    if (holdClick || Input.isPressed('KeyC')) { _openHold(); return; }
    { const pr = _probeBtnRect();                                   // the probe, from the chart (update220)
      const pc = pr && Input.mouse.leftPressed && Utils.pointInRect(mx, my, pr.x, pr.y, pr.w, pr.h);
      if (pc || (Input.isPressed('KeyV') && _sectorMap && !_sectorMap.revealed && _probesAboard().length)) { _launchProbe(); if (pc) return; } }

    // TAB is the CREW key on every screen (update74) — M and the button
    // are the view. They used to share TAB, so the same press did two
    // different things depending on what was up.
    _crewKeys();

    if (btnClick || Input.isPressed('KeyM')) {
      _mapView = _mapView === 'map' ? 'ship' : 'map';
      _mapNudge = false;
      _jumpPrompt = false;
      Audio.sfx.uiClick();
      if (btnClick) return;   // don't let the same click hit the new view
    }

    /* BACK INTO THE PORT (update150) — the button under the chart, the
       node we stand on, or P from either view. */
    if (_atPort()) {
      const dk = _dockRect();
      const dockClick = _mapView === 'map' && Input.mouse.leftPressed
        && Utils.pointInRect(mx, my, dk.x, dk.y, dk.w, dk.h);
      if ((dockClick || Input.isPressed('KeyP')) && _redock()) return;
    }

    if (_mapView === 'ship') {
      // SHIP view: full crew management — rubber-band selection,
      // doors, power bar, medbay healing between jumps.
      _crewMouseUpdate();
      _mapHover = null; _mapPeek = null;
      return;
    }

    // MAP view: the bottom power bar still works (buttons, pips)
    if (Input.mouse.leftPressed) _handlePowerBarClick();

    // Hover detection (panel is centered — the ship isn't drawn here)
    // the same origin the screen draws at (update132: one place, SectorMap)
    const { x: ox, y: oy } = SectorMap.origin(Renderer.getWidth(), Renderer.getHeight());
    _mapHover = null; _mapPeek = null;
    if (_sectorMap && typeof MapArt !== 'undefined' && MapArt.ready()) {
      /* the picture is the place (update393): the pointer anywhere on it, or on its name; a place out of reach only shows its card */
      const id = MapArt.hit(_sectorMap, mx - ox, my - oy);
      if (id && (_sectorMap.canJump(id) || id === _sectorMap.currentId)) _mapHover = id; else _mapPeek = id;
    } else if (_sectorMap) {
      _sectorMap.nodes.forEach(node => {
        if (node.locked) return;
        if (_sectorMap.visibilityOf?.(node) === 'dark') return;   // the warden's secret, untold (update166)
        const nx = node.x + ox, ny = node.y + oy;
        if (Utils.dist(mx, my, nx, ny) < 22) _mapHover = node.id;
      });
    }

    // Click detection
    if (Input.mouse.leftPressed && _mapHover) {
      // the node we are standing on is no jump — if it is a port, it is its gangway
      if (_mapHover === _sectorMap.currentId && _atPort()) { _redock(); return; }
      _travelTo(_mapHover);
    }
  }

  /* ── WHERE THE THREE FIGHT ORDERS ARE (update53) ──────────
   * They used to be written out here as literal coordinates AND again
   * at the draw site, which is how the BOARD button ended up with two
   * copies of one rectangle. The order panel owns the layout now and
   * both sides read it, so a button cannot move on screen without its
   * click moving with it. */
  function _retreatRect() { return Renderer.orderRects().retreat; }
  function _recallRect()  { return Renderer.orderRects().recall;  }
  function _boardRect()   { return Renderer.orderRects().board;   }

  /** Fire the cloak. Called from the module icon in the power bar and
   *  from the C hotkey — one place, so both report the same reason. */
  function _activateCloak(cloak) {
    if (!cloak) return;
    if (cloak.activateCloak()) {
      _runCount('cloaks');                                    // Act I's THE CLOAK (update315)
      UI.notify('CLOAK ENGAGED — evasion spike!', 'good');
      Audio.sfx.powerUp?.();
    } else if (cloak.cloakActive) {
      UI.notify('Cloak already active', 'warn');
    } else if (cloak.cloakCd > 0) {
      UI.notify(`Cloak recharging (${Math.ceil(cloak.cloakCd)}s)`, 'warn');
    } else {
      UI.notify('Cloak needs power', 'warn');
    }
  }

  /* ── THE TWO BUTTONS CLEAR THE OBJECTIVE LINE (update74) ──
   *
   * They sat at y 42 and 70, and the run-goal line sits at y 40 with a
   * height of 17 — so SHOW MAP was drawn straight through it and the
   * player read "OBJ Cut them dow…" with a button on top of the rest.
   *
   * Both moved down by the height of that line. The gap is measured
   * from `Renderer.runGoalsRect()` rather than typed in here, so there
   * is one description of where the line is and these buttons are
   * placed against it instead of beside it. FIXED, not conditional:
   * a button that moves depending on whether this contract carries
   * objectives is a button the hand has to look for.
   */
  const _TOP_BTN_W = 150, _TOP_BTN_H = 20, _TOP_BTN_GAP = 6;   // 20 high since update391: in the chart's title row
  function _topBtnY() {
    // `runGoalsBox`, not `runGoalsRect`: where the line LIVES, not
    // whether it has anything on it today. Asking the second question
    // here is what would make the buttons move between contracts.
    const box = Renderer.runGoalsBox ? Renderer.runGoalsBox() : { y: 40, h: 17 };
    return box.y + box.h + _TOP_BTN_GAP;
  }

  /* SIDE BY SIDE, not stacked (update74).
   *
   * Moving them below the objective line was half the fix and the
   * screenshot showed the other half: stacked, CARGO landed at y 89
   * and drove straight through the green "CHOOSE YOUR STARTING LANE"
   * banner — the very first thing a player sees in a run. The strip
   * between the resources row and the map panel is 40..115, which is
   * not tall enough for two rows of buttons and a banner.
   *
   * One row of two is. It gives back 28 vertical pixels, the banner
   * keeps its place, and the pair still reads as a pair. */
  /* RIGHT OF THE COMMANDER BAR (update104). The bar is up on the map now
     too, and the strip under the resources row (40..115) cannot hold
     the bar, the objective line AND these two. They go to the right of
     the bar, level with it — FIXED, whether a commander is aboard or
     not, for the reason above: a button that moves is a button the
     hand has to look for. */
  function _topBtnX0() {
    // fixed (update138): the commander's panel moved to the top left
    return 300 + 615 + 10;
  }
  /* UNDER THE MINERALS, IN THE MIDDLE (update220, jj: "przyciski na mapie SHOW SHIP i CARGO przesuń na środek
     ekranu pod minerały info"): the pair centred under the resource bar at the top. */
  /* IN THE CHART'S TITLE ROW (update391, jj: „na mapie sektorów przyciski show ship i cargo, jak również job trade nachodzą
     na siebie z mapą"): between the plate and the chart there were 34 px for the jobs' line AND the pair, so one lay on the
     other and the pair cut the chart's gold frame. The row held three numbers the plate over it shows already; they went,
     and the pair (and the probe beside it) took the place. The same spot over the ship: a button does not walk. */
  function _mapToggleRect() {
    const pair = 2 * _TOP_BTN_W + _TOP_BTN_GAP;
    const top = typeof SectorMap !== 'undefined' ? SectorMap.panelOf(SectorMap.origin(Renderer.getWidth(), Renderer.getHeight())).y : 76;
    const mid = 430 + 233;                                         // the plate's middle: `resX` and half its width (renderer.js)
    return { x: Math.round(mid - pair / 2), y: top + 9, w: _TOP_BTN_W, h: _TOP_BTN_H };
  }
  /* THE PROBE FROM THE CHART (update220, jj: "jak mamy probę odkrywającą mapę, to przycisk powinien być, aby go
     użyć bez wchodzenia do ładowni"): in the chart's title row while the sector is dark and a probe is aboard. */
  function _probesAboard() {
    return (_playerShip?.cargo?.items ?? []).filter(it => it.def?.kind === 'scan' && !it.damaged);
  }
  function _probeBtnRect() {
    if (!_sectorMap || _sectorMap.revealed || _mapView !== 'map' || !_probesAboard().length || typeof SectorMap === 'undefined') return null;
    const c = _holdBtnRect();
    return { x: c.x + c.w + _TOP_BTN_GAP, y: c.y, w: 176, h: c.h };    // in the chart's title row, the third of the row (update391)
  }
  function _launchProbe() {
    const it = _probesAboard()[0];
    if (!it) return false;
    const r = _unpackCargo(it);
    if (r?.ok && r.consumed !== false) _playerShip.cargo.remove(it);
    UI.notify(r?.message ?? 'Nothing happened', r?.ok ? 'good' : 'warn');
    if (r?.ok) Audio.sfx.uiClick?.();
    return !!r?.ok;
  }
  function _drawProbeBtn(ctx) {
    const r = _probeBtnRect();
    if (!r) return;
    const hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, r.x, r.y, r.w, r.h);
    if (_hudPlateBtn(ctx, r, `◎ LAUNCH PROBE (${_probesAboard().length})  [V]`, '#4dffd0', hot)) return;      // a plate like the two beside it (update391)
    ctx.save();
    ctx.fillStyle = hot ? 'rgba(77,255,208,0.18)' : 'rgba(8,20,22,0.92)';
    ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 4); ctx.fill();
    ctx.strokeStyle = '#4dffd0'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#4dffd0'; ctx.font = '11px Share Tech Mono, monospace'; ctx.textAlign = 'center';
    ctx.fillText(`◎ LAUNCH PROBE (${_probesAboard().length})  [V]`, r.x + r.w / 2, r.y + 15);
    ctx.restore();
  }

  function _holdBtnRect() {
    const t = _mapToggleRect();
    return { x: t.x + t.w + _TOP_BTN_GAP, y: t.y, w: _TOP_BTN_W, h: _TOP_BTN_H };
  }

  /** A small button as a plate of her yard's metal (update356): the frame, a glow under the pointer, the words in the
   *  button's own colour. Null when the old look is on or there is no ship — the caller draws it as before. */
  function _hudPlateBtn(ctx, r, text, col, hot) {
    /* THE SAME KEYS AS EVERYWHERE (update392, jj: „buttony do ulepszenia”): glass in a gold setting, the sign at the front a
       real icon. The console and the log stay in her yard's metal. */
    if (typeof UITrim !== 'undefined' && UITrim.on() && _playerShip) {
      const m = /^(\S)\s+(.*)$/.exec(text), icon = { '⇄': /MAP/.test(text) ? 'pin' : 'launch', '▣': 'cargo', '⚠': 'warning', '◎': 'wanted' }[m?.[1]] ?? null;
      UIKit.button(ctx, r.x, r.y, r.w, r.h, icon ? m[2] : text, { accent: col, state: hot ? 'hover' : 'normal', size: 11, icon });
      return true;
    }
    if (!Renderer.HUD_LOOK?.on || typeof ShipConsole === 'undefined' || !_playerShip) return null;
    const Y = ShipConsole.yard(_playerShip);
    ShipConsole.drawFrame(ctx, r.x, r.y, r.w, r.h, { ...Y, screws: false, rivets: null, stripe: null, hazard: false }, { label: false, alpha: 0.95 });
    if (hot) { ctx.fillStyle = Utils.rgba(col, 0.16); ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4); }
    ctx.fillStyle = col; ctx.font = '11px Share Tech Mono, monospace'; ctx.textAlign = 'center';
    ctx.fillText(text, r.x + r.w / 2, r.y + Math.round(r.h / 2) + 4);
    return true;
  }
  function _drawMapToggle(ctx) {
    // Cargo hold is reachable from either map view — you pack between
    // jumps, and a full hold is a decision you want to see coming.
    const hb = _holdBtnRect();
    const hold = _playerShip?.cargo;
    const hot  = Utils.pointInRect(Input.mouse.x, Input.mouse.y, hb.x, hb.y, hb.w, hb.h);
    const warn = hold?.hasLiveHazard?.();
    const used0 = hold ? `${hold.usedCells()}/${hold.capacity}` : '—';
    if (_hudPlateBtn(ctx, hb, `${warn ? '⚠' : '▣'} CARGO ${used0}  [C]`, warn ? '#ff5566' : '#4db8ff', hot)) {
      const b = _mapToggleRect(), hotM = Utils.pointInRect(Input.mouse.x, Input.mouse.y, b.x, b.y, b.w, b.h);
      _hudPlateBtn(ctx, b, _mapView === 'map' ? '⇄ SHOW SHIP  [M]' : '⇄ SHOW MAP  [M]', '#4db8ff', hotM);
      if (_mapNudge && _mapView === 'ship') {
        const k = 0.5 + 0.5 * Math.sin((performance.now() % 100000) * 0.006);
        ctx.save(); ctx.globalAlpha = 0.35 + 0.65 * k; ctx.strokeStyle = '#1aff8c'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4, 5); ctx.stroke(); ctx.restore();
      }
      return;
    }
    ctx.fillStyle = hot ? 'rgba(26,140,255,0.18)' : 'rgba(13,17,32,0.92)';
    ctx.beginPath(); ctx.roundRect(hb.x, hb.y, hb.w, hb.h, 4); ctx.fill();
    ctx.strokeStyle = warn ? '#ff5566' : '#4db8ff'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = warn ? '#ff5566' : '#4db8ff';
    ctx.font = '11px Share Tech Mono, monospace';
    ctx.textAlign = 'center';
    const used = hold ? `${hold.usedCells()}/${hold.capacity}` : '—';
    ctx.fillText(`${warn ? '⚠' : '▣'} CARGO ${used}  [C]`, hb.x + hb.w / 2, hb.y + 14);

    const b = _mapToggleRect();
    ctx.fillStyle = 'rgba(13,17,32,0.92)';
    ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 4); ctx.fill();
    ctx.strokeStyle = '#4db8ff'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#4db8ff';
    ctx.font = '11px Share Tech Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(_mapView === 'map' ? '⇄ SHOW SHIP  [M]' : '⇄ SHOW MAP  [M]',
                 b.x + b.w / 2, b.y + 14);
    if (_mapNudge && _mapView === 'ship') {          // the chart is one press away (update214)
      const k = 0.5 + 0.5 * Math.sin((performance.now() % 100000) * 0.006);
      ctx.save(); ctx.globalAlpha = 0.35 + 0.65 * k; ctx.strokeStyle = '#1aff8c'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4, 5); ctx.stroke(); ctx.restore();
    }
  }

  /** "Where to?" over the chart, after a fight (update138). */
  function _jumpPromptRect() {
    // under the chart's panel, clear of its title row and of the HUD below
    const W = Renderer.getWidth(), H = Renderer.getHeight();
    const P = SectorMap.panelOf(SectorMap.origin(W, H));
    const con = _flightKit()?.consoleRect(), past = con ? con.x + con.w + 14 : 0;
    if (past > P.x + P.w / 2 - 170) return { x: past, y: P.y + P.h + 6, w: 340, h: 28 };      // clear of a wide console, which is taller now (update395)
    return { x: Math.round(P.x + P.w / 2) - 170, y: P.y + P.h + 6, w: 340, h: 28 };   // under the chart (update167), its middle (update391)
  }
  function _drawJumpPrompt(ctx) {
    const r = _jumpPromptRect();
    const pulse = 0.6 + 0.4 * Math.sin((performance.now() % 100000) * 0.006);
    ctx.save();
    if (typeof UITrim !== 'undefined' && UITrim.on()) {              // a plate, for it is no button (update392)
      UITrim.plate(ctx, r.x, r.y, r.w, r.h, { accent: '#1aff8c' });
      ctx.globalAlpha = 0.55 + 0.45 * pulse;
      UIKit.text(ctx, 'JUMP — PICK YOUR DESTINATION', r.x + r.w / 2, r.y + 19, { size: 13, col: '#1aff8c', align: 'center', title: true });
      ctx.restore(); return;
    }
    ctx.fillStyle = 'rgba(8,12,22,0.92)';
    ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 4); ctx.fill();
    ctx.globalAlpha = pulse;
    ctx.strokeStyle = '#1aff8c'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 4); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#1aff8c'; ctx.font = '13px Orbitron, monospace'; ctx.textAlign = 'center';
    ctx.fillText('JUMP — PICK YOUR DESTINATION', r.x + r.w / 2, r.y + 19);
    ctx.restore();
  }

  /** "Back into the port", under the chart (update150) — under the jump
   *  prompt when that is up too. */
  function _dockRect() {
    const r = _jumpPromptRect();
    return { x: r.x, y: r.y + (_jumpPrompt ? r.h + 6 : 0), w: r.w, h: r.h };
  }
  function _drawDockBtn(ctx) {
    const r = _dockRect();
    const hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, r.x, r.y, r.w, r.h);
    const here = _station && !_station.blackMarket && _station.nodeId === _sectorMap?.currentId;
    ctx.save();
    if (typeof UITrim !== 'undefined' && UITrim.on()) {               // update392
      const jail = _sectorMap?.current?.()?.type === 'prison';
      UIKit.button(ctx, r.x, r.y, r.w, r.h, jail ? `BACK TO THE GATE — ${(_prison?.name ?? 'THE PRISON').toUpperCase()}  [P]` : `DOCK AGAIN — ${(here ? _station.name : 'THE PORT').toUpperCase()}  [P]`,
                   { accent: '#ffb020', state: hot ? 'hover' : 'normal', size: 13, icon: jail ? 'padlock' : 'pin' });
      ctx.restore(); return;
    }
    ctx.fillStyle = hot ? 'rgba(255,176,32,0.18)' : 'rgba(8,12,22,0.92)';
    ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 4); ctx.fill();
    ctx.strokeStyle = '#ffb020'; ctx.lineWidth = hot ? 1.5 : 1;
    ctx.beginPath(); ctx.roundRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 4); ctx.stroke();
    ctx.fillStyle = '#ffb020'; ctx.font = '12px Orbitron, monospace'; ctx.textAlign = 'center';
    const jail = _sectorMap?.current?.()?.type === 'prison';
    ctx.fillText(jail ? `BACK TO THE GATE — ${(_prison?.name ?? 'THE PRISON').toUpperCase()}  [P]`
                      : `DOCK AGAIN — ${(here ? _station.name : 'THE PORT').toUpperCase()}  [P]`, r.x + r.w / 2, r.y + 18);
    ctx.restore();
  }

  function _drawMap(ctx) {
    /* between fights: her drives burn, so the stars drift by, and Luna stands large on the right (update373) */
    const _solo = !!_scene3?.solo;
    if (_solo) { const dt = Iso.tick(_paused || _B().open); _soloRun += dt * 0.8; Iso.aiming = false; Iso.ground(ctx, _soloRun, 'one'); if (typeof LightFX !== 'undefined' && _playerShip) LightFX.ground(ctx, LightFX.scene(_playerShip, null, (_prevTime ?? 0) * 0.001), 0, Iso.pools(_playerShip)); }      // update406: low over the Moon, as in a fight
    else if (_mapView === 'ship' && Renderer.SKY_MOON) Renderer.drawBackground(Date.now() / 1000 * Renderer.SKY_MOON.DRIFT, { moon: Renderer.SKY_MOON.FLIGHT });
    else Renderer.drawBackground(0);
    if (_mapView === 'ship') {
      // SHIP view — full-size ship, crew management between jumps
      const lens = _solo && Lens.begin(ctx); if (_solo) Lens.flat(ctx, () => Iso.shadow(ctx, _playerShip));
      if (_playerShip) _playerShip.draw(ctx);
      _drawCrewSelection(ctx);
      if (_solo) { Lens.flat(ctx, () => _drawBodyMenu(ctx)); Lens.end(ctx, lens); } else _drawBodyMenu(ctx);
    } else {
      // MAP view — centered sector map
      Renderer.drawMapScreen(_sectorMap, _mapHover ?? _mapPeek, _playerShip?.cargo ?? null);
    }
    Renderer.drawHUD({ playerShip: _playerShip, chart: _mapView === 'map' });
    if (_flightKit()) _drawEvac(ctx, true);                        // its key has a place in his plate, fight or no fight (update395)
    _drawObjectives(ctx);
    _drawMapToggle(ctx);
    _drawProbeBtn(ctx);
    if (_jumpPrompt && _mapView === 'map') _drawJumpPrompt(ctx);
    if (_mapView === 'map' && _atPort()) _drawDockBtn(ctx);
  }

  /* THE CHAPTER'S OBJECTIVES ON THE MAP (update322): a card up on the right over the ship, one line in the chart's top
     band over the map. Returns the box (tests). */
  function _drawObjectives(ctx) {
    const ch = typeof Story !== 'undefined' ? Story.current() : null;
    if (!ch || typeof StoryView === 'undefined' || !StoryView.drawObjectives || _storyCard) return null;
    const list = Story.tasks(ch, Save.getRun?.());
    if (!list.length) return null;
    const W = Renderer.getWidth(), H = Renderer.getHeight();
    if (_mapView === 'map') {
      const P = SectorMap.panelOf(SectorMap.origin(W, H));
      return StoryView.drawObjectives(ctx, ch, list, P.x + P.w / 2, P.y + 36, { compact: true, w: 560 });      // under the title row and its buttons (update391)
    }
    const yard = (Renderer.HUD_LOOK?.on && typeof ShipConsole !== 'undefined' && _playerShip) ? ShipConsole.yard(_playerShip) : null;   // update356
    return StoryView.drawObjectives(ctx, ch, list, W - StoryView.OBJ.W - 16, 96, yard ? { yard } : {});
  }

  /* THE BRIEFING (update297): who hands the chapter over (the keeper's face from the base), what it is about,
     and the few things new in it — each a control that exists. Returns the panel for tests. */
  const STORY_CARD = { W: 700, PAD: 22 };
  function _drawStoryCard(ctx, sc) {
    const ch = sc?.ch;
    if (!ch) return null;
    const W = Renderer.getWidth(), H = Renderer.getHeight();
    const giver = (typeof Story !== 'undefined' && Story.GIVERS[ch.giver]) || { name: '', tab: null, role: '' };
    const kp = (giver.tab && typeof TownView !== 'undefined') ? TownView.keeper(giver.tab) : null;
    const pw = STORY_CARD.W, P = STORY_CARD.PAD, tx = 150;
    /* THE TITLE BEFORE THE CARD (update302): drawn alone until StoryView.OPEN.HOLD, then the card comes up over it */
    const SV = typeof StoryView !== 'undefined' ? StoryView : null;
    const gname0 = Story.giverName?.(ch.giver) || giver.name || '';
    if (SV && (sc.t ?? 0) < SV.OPEN.HOLD + SV.OPEN.OUT) {
      SV.setShipArt?.(_playerShip?.layoutKey ? `hull_${_playerShip.layoutKey}_roof` : null);   // her, across the dawn (update308)
      SV.drawOpening(ctx, ch, sc.t ?? 0, W, H, gname0, giver.role, sc.amb ?? sc.t ?? 0);
      /* it waits for a click (update308) — and says so, softly */
      if ((sc.t ?? 0) >= STORY_TITLE_WAIT() && !sc.go) {
        ctx.save(); ctx.globalAlpha = 0.45 + 0.35 * Math.sin((sc.amb ?? 0) * 3);
        ctx.fillStyle = '#ffd27a'; ctx.font = '12px Share Tech Mono, monospace'; ctx.textAlign = 'center';
        ctx.fillText('click to continue', W / 2, H - 30); ctx.restore();
      }
    }
    if (SV && (sc.t ?? 0) < SV.OPEN.HOLD) return { opening: true, x: 0, y: 0, w: W, h: H, brief: [], hints: [] };
    if (typeof UIKit !== 'undefined' && UIKit.V57?.chapter) return _drawStoryCardKit(ctx, sc, ch, giver, kp, W, H);   // update359
    const rise = SV ? SV.cardIn(sc.t ?? 0) : { k: Math.min(1, (sc.t ?? 1) / 0.3), dy: 0 };
    ctx.save();
    ctx.font = '12px Share Tech Mono, monospace';
    const brief = _wrapLines(ctx, ch.brief, pw - tx - P);
    ctx.font = '11px Share Tech Mono, monospace';
    const hints = (ch.hints ?? []).map(h => _wrapLines(ctx, h, pw - 2 * P - 20));
    /* WHAT THE ACT PAYS (update309): a line under the hints, until it has been paid */
    /* Act I's pay, on Act I's briefings only (update311) */
    const _an = (typeof Story !== 'undefined' && Story.actOf) ? (Story.actOf(ch)?.n ?? 1) : 1;   // its own act's pay (update313)
    const payLine = (typeof Story !== 'undefined' && Story.actRewardsLine && !Story.actPaid?.(_an) && Story.actRewardsLine(_an)) ? `THE WHOLE ACT PAYS: ${Story.actRewardsLine(_an)}` : null;
    /* WHERE IT GOES (update322): the chapter's place, the star on the chart */
    const goalLine = ch.goal ? `★ WHERE: ${ch.goal.place} — the star at the end of the lane${ch.goal.sector ? ` of sector ${ch.goal.sector}` : ''}` : null;
    const ph = 86 + Math.max(110, brief.length * 17) + 26 + hints.reduce((s, h) => s + h.length * 15 + 6, 0) + 44 + (payLine ? 24 : 0) + (goalLine ? 24 : 0);
    const px = Math.round(W / 2 - pw / 2), py = Math.round(Math.max(20, H / 2 - ph / 2)) + rise.dy;
    ctx.globalAlpha = rise.k;
    ctx.fillStyle = 'rgba(4,7,14,0.6)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(12,16,28,0.97)'; ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 2; ctx.strokeRect(px + 1, py + 1, pw - 2, ph - 2);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd27a'; ctx.font = '10px Share Tech Mono, monospace';
    ctx.fillText(Story.kick ? Story.kick(ch) : `ACT I \u00B7 CHAPTER ${ch.n}`, px + P, py + 26);      // its own act (update311)
    ctx.fillStyle = '#fff2d0'; ctx.font = '20px Orbitron, monospace';
    ctx.fillText(ch.title, px + P, py + 54);
    const pc = (kp && typeof CrewArt !== 'undefined' && CrewArt.portraitCanvas) ? CrewArt.portraitCanvas(kp) : null;
    if (pc) { ctx.fillStyle = '#1a2436'; ctx.fillRect(px + P, py + 72, 108, 108); ctx.imageSmoothingEnabled = pc.width > 48; ctx.drawImage(pc, px + P, py + 72, 108, 108); }
    if (SV) { SV.radioIn(ctx, px + P, py + 72, 108, 108, (sc.t ?? 0) - SV.OPEN.HOLD - 0.15); ctx.globalAlpha = rise.k; }   // he comes in over the radio
    ctx.fillStyle = '#e8f0ff'; ctx.font = '12px Share Tech Mono, monospace';
    const gname = Story.giverName?.(ch.giver) || giver.name || '';      // the marshal's is his keeper's (update301)
    ctx.fillText(`${gname}`, px + tx, py + 82);
    ctx.fillStyle = '#7a90a8'; ctx.font = '10px Share Tech Mono, monospace';
    ctx.fillText(giver.role, px + tx + ctx.measureText(`${gname}  `).width + 30, py + 82);
    ctx.fillStyle = '#d8e2f0'; ctx.font = '12px Share Tech Mono, monospace';
    brief.forEach((l, i) => ctx.fillText(l, px + tx, py + 104 + i * 17));
    let y = py + 86 + Math.max(110, brief.length * 17) + 14;
    if (goalLine) {
      ctx.fillStyle = 'rgba(255,210,122,0.10)'; ctx.fillRect(px + P - 4, y - 13, pw - 2 * P + 8, 19);
      ctx.fillStyle = '#ffd27a'; ctx.font = '11px Share Tech Mono, monospace'; ctx.fillText(goalLine, px + P + 4, y); y += 24;
    }
    ctx.fillStyle = '#ffd27a'; ctx.font = '10px Share Tech Mono, monospace';
    ctx.fillText('NEW IN THIS CHAPTER', px + P, y); y += 20;
    hints.forEach((lines, hi) => {
      /* the module's icon in front of a hint about it (update305); a gold point before the others */
      const ic = Story.hintIcon?.(ch.hints?.[hi]);
      if (ic && StoryView.drawHintIcon?.(ctx, ic, px + P + 6, y - 4, 14, '#ffd27a')) { /* drawn: a module, a creature or the food (update308) */ }
      else { ctx.fillStyle = '#ffd27a'; ctx.fillRect(px + P, y - 8, 4, 4); }
      ctx.fillStyle = '#c8d8f0'; ctx.font = '11px Share Tech Mono, monospace';
      lines.forEach((l, i) => ctx.fillText(l, px + P + 20, y + i * 15));
      y += lines.length * 15 + 6;
    });
    if (payLine) {
      ctx.fillStyle = 'rgba(255,210,122,0.10)'; ctx.fillRect(px + P - 4, y + 2, pw - 2 * P + 8, 20);
      ctx.fillStyle = '#ffd27a'; ctx.font = '10px Share Tech Mono, monospace'; ctx.textAlign = 'left';
      ctx.fillText(payLine, px + P + 4, y + 16);
    }
    ctx.fillStyle = '#7a90a8'; ctx.font = '10px Share Tech Mono, monospace'; ctx.textAlign = 'center';
    ctx.globalAlpha = rise.k * (Math.floor((sc.t ?? 0) * 2) % 2 === 0 ? 1 : 0.55);
    ctx.fillText('click to begin', px + pw / 2, py + ph - 16);
    ctx.restore();
    return { x: px, y: py - rise.dy, w: pw, h: ph, brief, hints };
  }
  /* THE BRIEFING IN THE v57 KIT (update359, jj's GPT `v57_odprawa`): the chapter's painting stays on the whole screen and
     the card is a steel strip over its lower third — the giver's face in a frame; „from Marcus · his trade” and the act
     and chapter in gold; the title big; the brief; on the right what is new in it, each with its icon; under it all the
     goal on a row of its own, the place in green; what the act pays; „click to begin”. Returns the strip for tests. */
  function _drawStoryCardKit(ctx, sc, ch, giver, kp, W, H) {
    const SV = typeof StoryView !== 'undefined' ? StoryView : null, K = UIKit;
    const rise = SV ? SV.cardIn(sc.t ?? 0) : { k: Math.min(1, (sc.t ?? 1) / 0.3), dy: 0 };
    ctx.save();
    const art = SV?.chapterArt?.(ch);
    if (art) { SV.cover(ctx, art, W, H, 1.09, 1); ctx.fillStyle = 'rgba(2,4,10,0.18)'; ctx.fillRect(0, 0, W, H); }
    else { ctx.fillStyle = 'rgba(4,7,14,0.72)'; ctx.fillRect(0, 0, W, H); }
    ctx.globalAlpha = rise.k;
    const x = 40, w = W - 80, FACE = 108, P = 18;
    const midX = x + P + FACE + 22, rightX = x + Math.round(w * 0.62), midW = rightX - midX - 24, rightW = x + w - P - rightX;
    ctx.font = '14px Share Tech Mono, monospace';
    const brief = _wrapLines(ctx, ch.brief, midW).slice(0, 4);
    ctx.font = '12px Share Tech Mono, monospace';
    const hints = (ch.hints ?? []).map(h => _wrapLines(ctx, h, rightW - 26));
    const hintsH = hints.reduce((a, l) => a + l.length * 15 + 8, 0) + 22;
    const bodyH = Math.max(FACE + 8, 74 + brief.length * 18, hintsH);
    const _an = (typeof Story === 'undefined' || !Story.actOf) ? 1 : (Story.actOf(ch)?.n ?? 1);
    const payLine = (typeof Story !== 'undefined' && Story.actRewardsLine && !Story.actPaid?.(_an) && Story.actRewardsLine(_an)) ? `THE WHOLE ACT PAYS: ${Story.actRewardsLine(_an)}` : null;
    const h = P + bodyH + 14 + (ch.goal ? 40 : 0) + (payLine ? 22 : 0) + 10;
    const y = H - h - 34 + rise.dy;
    K.panel(ctx, x, y, w, h, { accent: '#ffd27a', glass: 0.9 });
    // the giver
    const fx = x + P, fy = y + P;
    K.portraitFrame(ctx, fx, fy, FACE, FACE, { accent: '#ffd27a', lit: true });
    ctx.fillStyle = '#1a2436'; ctx.fillRect(fx, fy, FACE, FACE);
    const pc = (kp && typeof CrewArt !== 'undefined' && CrewArt.portraitCanvas) ? CrewArt.portraitCanvas(kp) : null;
    if (pc) { ctx.imageSmoothingEnabled = pc.width > 48; ctx.drawImage(pc, fx, fy, FACE, FACE); }
    if (SV) { SV.radioIn(ctx, fx, fy, FACE, FACE, (sc.t ?? 0) - SV.OPEN.HOLD - 0.15); ctx.globalAlpha = rise.k; }
    // who, the act, the title, the brief
    const gname = Story.giverName?.(ch.giver) || giver.name || '';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#c8d4e4'; ctx.font = '13px Share Tech Mono, monospace';
    const from = `from ${gname}${giver.role ? '  ·  ' + giver.role : ''}`;
    ctx.fillText(from, midX, y + P + 12);
    const kick = Story.kick ? Story.kick(ch) : `ACT I \u00B7 CHAPTER ${ch.n}`;
    const fw = ctx.measureText(from).width;
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(midX + fw + 16, y + P, 1, 16);
    ctx.fillStyle = '#ffd27a'; ctx.font = '14px Share Tech Mono, monospace';
    ctx.fillText(kick, midX + fw + 30, y + P + 12);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(midX, y + P + 22, midW, 1);
    ctx.fillStyle = '#fff2d0'; ctx.font = '30px Orbitron, monospace';
    ctx.fillText(ch.title, midX, y + P + 58);
    ctx.fillStyle = '#e2ecf8'; ctx.font = '14px Share Tech Mono, monospace';
    brief.forEach((l, i) => ctx.fillText(l, midX, y + P + 84 + i * 18));
    // what is new in it
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(rightX - 14, y + P, 1, bodyH - 6);
    ctx.fillStyle = '#ffd27a'; ctx.font = '11px Share Tech Mono, monospace';
    ctx.fillText('NEW IN THIS CHAPTER', rightX, y + P + 10);
    let hy = y + P + 32;
    hints.forEach((lines, hi) => {
      const ic = Story.hintIcon?.(ch.hints?.[hi]);
      if (!(ic && StoryView.drawHintIcon?.(ctx, ic, rightX + 7, hy - 5, 15, '#ffd27a'))) { ctx.fillStyle = '#ffd27a'; ctx.fillRect(rightX + 3, hy - 8, 5, 5); }
      ctx.fillStyle = '#d8e2f0'; ctx.font = '12px Share Tech Mono, monospace';
      lines.forEach((l, i) => ctx.fillText(l, rightX + 22, hy + i * 15));
      hy += lines.length * 15 + 8;
    });
    // the goal, the act's pay
    let gy = y + P + bodyH + 8;
    let goal = null;
    if (ch.goal) {
      goal = { x: x + P, y: gy, w: w - 2 * P, h: 32 };
      K.choiceRow(ctx, goal.x, goal.y, goal.w, goal.h, '★', { tone: '#ffd27a' });
      ctx.fillStyle = '#ffd27a'; ctx.font = 'bold 14px Share Tech Mono, monospace';
      ctx.fillText('GOAL:', goal.x + 46, gy + 21);
      const gw = ctx.measureText('GOAL:  ').width;
      ctx.fillStyle = '#e8f0ff'; ctx.font = '14px Share Tech Mono, monospace';
      const lead = 'Reach ';
      ctx.fillText(lead, goal.x + 46 + gw, gy + 21);
      ctx.fillStyle = '#1aff8c'; ctx.fillText(ch.goal.place, goal.x + 46 + gw + ctx.measureText(lead).width, gy + 21);
      const after = ` — the star at the end of the lane${ch.goal.sector ? ` of sector ${ch.goal.sector}` : ''}`;
      ctx.fillStyle = '#9fb4cc'; ctx.fillText(after, goal.x + 46 + gw + ctx.measureText(lead + ch.goal.place).width, gy + 21);
      gy += 40;
    }
    if (payLine) { ctx.fillStyle = '#ffd27a'; ctx.font = '12px Share Tech Mono, monospace'; ctx.fillText(payLine, x + P + 4, gy + 12); }
    // click to begin, under the strip
    ctx.textAlign = 'center';
    ctx.globalAlpha = rise.k * (Math.floor((sc.t ?? 0) * 2) % 2 === 0 ? 1 : 0.6);
    ctx.fillStyle = '#ffd27a'; ctx.font = '14px Share Tech Mono, monospace';
    ctx.fillText('click to begin', W / 2, H - 12);
    ctx.fillStyle = 'rgba(255,210,122,0.5)'; ctx.fillRect(W / 2 - 200, H - 17, 110, 1); ctx.fillRect(W / 2 + 90, H - 17, 110, 1);
    ctx.restore();
    return { x, y: y - rise.dy, w, h, brief, hints, goal, kit: true };
  }
  /** Words to lines that fit `maxW` in the current font. */
  function _wrapLines(ctx, text, maxW) {
    const out = []; let cur = '';
    String(text ?? '').split(' ').forEach(w => { const t = cur ? cur + ' ' + w : w; if (cur && ctx.measureText(t).width > maxW) { out.push(cur); cur = w; } else cur = t; });
    if (cur) out.push(cur);
    return out;
  }

  /** FTL escape rules: working engines + manned working cockpit, never vs boss */
  /* ── THE ESCAPE POD (update50) ────────────────────────────
   *
   * The one chip that is SPENT, and the only way a commander survives a
   * contract that has already been lost.
   *
   * It is deliberately not a get-out-of-jail card. The countdown runs
   * while the fight goes on — 12 seconds at level I, 6 at IV — and if
   * the hull dies or the last living crewman dies before it ends, the
   * commander dies with them. What he buys with it is his own levels,
   * his karma and his remaining chips; what he pays is the ship, the
   * hold, the cat and every hand aboard, who surrender and do not come
   * home. There is no ransom system and there is not going to be one.
   *
   * And then karma takes 10 off him for it, AFTER the pod is away —
   * the penalty must never be able to switch off the very pod that is
   * carrying him.
   */
  /* (update104: the strip is the WHO corner of the commander bar now —
     the badge kept its place beside his name.)
     THE POD IS A BADGE BESIDE THE COMMANDER (update90a). It was a
     130px button at the top centre — exactly where JUMP [ENTER] is drawn
     after a win, so the two sat on top of each other. It is a small icon
     at the right end of the commander strip now, always there while a
     commander is aboard: live when a working pod chip is mounted, grey
     when there is none or it has gone dark, and the hover says which. */
  const _flightKit = () => (Renderer.flightKit?.() ?? null);      // the panels in the windows' finish (update395), or null
  function _podRect() {
    if (_flightKit()) { const { x, y, w, h } = FlightKit.capRects().pod; return { x, y, w, h }; }
    const c = Renderer.commanderStripRect();
    return { x: c.x + c.w + 4, y: c.y, w: c.h, h: c.h };
  }

  /** What the badge has to say: 'live', 'dark' (Re-Atum mounted, dark), 'none'. */
  function _podState() {
    if (_podSeconds()) return 'live';
    const cap = _commander;
    if (cap && typeof Chips !== 'undefined' && Chips.board) {
      // Re-Atum carries the pod since update99 (the escape-pod chip is gone).
      const any = Chips.board(cap).items.some(it => it.def?.chipKey === 're_atum');
      if (any) return 'dark';
    }
    return 'none';
  }

  /** Seconds on the mounted, working pod — 0 when there is none. */
  function _podSeconds() {
    if (!_commander || typeof Commander === 'undefined') return 0;
    return Commander.podSeconds?.() ?? 0;
  }

  function _evacRunning() { return _evacT > 0; }

  function _startEvac() {
    if (_evacRunning()) return false;
    const secs = _podSeconds();
    if (!secs) {
      UI.notify('No working pod — Re-Atum must be among his Destiny Tablets and working.', 'warn');
      return false;
    }
    /* The pod pays at launch time's end — but a pod that could not pay
       must not be started at all (update103). */
    const no = Chips.rescueRefusal?.(_commander);
    if (no) { UI.notify(no, 'warn'); return false; }
    _evacT = secs; _evacSecs = secs;
    UI.notify(`POD: ${secs}s to launch. The fight goes on.`, 'alert');
    return true;
  }

  /** One tick of the countdown. Called from the combat update. */
  function _tickEvac(dt) {
    if (!_evacRunning()) return;
    _evacT -= dt;
    if (_evacT > 0) return;
    _evacT = 0;
    _completeEvac();
  }

  /** The pod is away (by hand): the rescue, then the loss. */
  function _completeEvac() {
    _evacT = 0; _evacSecs = 0;
    if (!_reAtumRescue('pod')) _onLose();
  }

  /**
   * RE-ATUM'S RESCUE (update103, jj's card, package F). At hull 0 by
   * itself, or when the pod launched by hand lands. The RUN ENDS (jj
   * 07.10) — but not for everybody: by its level it brings home the
   * commander, 1 or 2 of the crew (the most experienced) or all of the
   * living crew, 0 / 10 / 25 / 50% of the run's scrap as CC, and at IV
   * a copy of one of his other tablets into the warehouse. Paid in
   * Knowledge now; spent — the tablet leaves the board. Returns false
   * when it cannot save him (the caller loses the run the old way).
   */
  function _reAtumRescue(cause = 'hull') {
    const cap = _commander;
    if (!cap || typeof Chips === 'undefined' || !Chips.rescueRefusal) return false;
    if (Chips.rescueRefusal(cap)) return false;
    const eff = Chips.rescueLevel(cap);
    const def = Chips.DEFS.re_atum;
    if (!Commander.spendKnowledge(cap, Chips.costOf('re_atum', eff))) return false;

    /* The best working one flies — the level podSeconds() and the
       rescue promised — and leaves the board (jj: one use). */
    const board = Chips.board(cap);
    const flown = board.items
      .filter(it => it.def.chipKey === 're_atum' && Chips.itemLevel(cap, it) > 0)
      .sort((a, b) => Chips.itemLevel(cap, b) - Chips.itemLevel(cap, a))[0];
    if (flown) board.remove(flown);
    Chips.commit(cap, board);

    // Who gets a seat: the most experienced first.
    const alive = (_playerShip?.crew ?? []).filter(c =>
      c && c.isPlayer && !c.isPet && !c.isPassenger && !c.dead && !c.dying);
    const seats = def.crew[eff - 1];
    const saved = alive.slice().sort((a, b) => (b.level ?? 0) - (a.level ?? 0)
      || (b.totalXP?.() ?? 0) - (a.totalXP?.() ?? 0)).slice(0, seats);
    const left = alive.length - saved.length;
    const run = Save.getRun();
    const cc = Math.floor((run?.scrap ?? 0) * def.scrap[eff - 1]);
    _settleJobs();                       // out by the pod: the jobs stay with the ship (update161)
    Base.returnFromRun({ shipEntry: null, crew: saved.map(c => c.serialise()), cc });

    // IV: a copy of one of his other tablets, onto the warehouse shelf.
    let copied = null;
    if (def.copy[eff - 1] > 0) {
      const others = Chips.board(cap).items.filter(it => it.def.chipKey && it.def.chipKey !== 're_atum');
      const pick = others.length ? others[Math.floor(Math.random() * others.length) % others.length] : null;
      const shelf = pick ? Base.warehouseGrid?.() : null;
      if (pick && shelf) {
        const item = new CargoItem(pick.defKey);
        if (shelf.autoPlace(item)) { Base.commitWarehouse(shelf); copied = item.def.label ?? pick.defKey; }
      }
    }

    cap.away = false;
    cap.escapes = (cap.escapes ?? 0) + 1;
    Base.saveCommander?.(cap);
    /* THE PENALTY IS LAST, and only for a living crew left behind —
       at IV nobody is. */
    if (left > 0 && typeof Commander !== 'undefined') {
      const r = Commander.shift(cap, Commander.KARMA.EVACUATE);
      Base.saveCommander?.(cap);
      if (r) {
        UI.notify(`${cap.name} left a living crew behind: karma ${r.from} → ${r.to}`
                + (r.killed ? ` — ${r.killed} tablet(s) went dark` : ''), 'warn');
      }
    }
    UI.notify(`Re-Atum ${Chips.roman(eff)}${cause === 'hull' ? ' at hull 0' : ''} — ${cap.name} is home`
            + (saved.length ? ` with ${saved.map(c => c.name).join(', ')}` : '')
            + (cc ? `, ${cc} CC of the scrap` : '')
            + (copied ? `, and a copy of ${copied} on the shelf` : '') + '.', 'good');
    _rescued = { level: eff, crew: saved.length, cc, copied };
    _commander = null;          // so _onLose does not bury him as well
    Commander?.setActive?.(null);
    _onLose();
    return true;
  }

  /* ── ORDERS NEED A COMMANDER (update51) ──────────────────────
   *
   * A ship without a commander still FLIES: the crew walk where you
   * point them, man consoles, put out fires, patch breaches, fire the
   * guns, and you still move power around. What it cannot do is
   * anything that is an ORDER TO THE SHIP AS A WHOLE — doors, the
   * boarding party, saved stations, and running away. Those are the
   * chair's job, and now they need someone sitting in it.
   *
   * This is one predicate with one message, deliberately: four copies
   * of "if there is no commander" would drift apart the first time the
   * wording changed, and a button that draws as enabled but refuses to
   * act is the worst outcome here. The renderer asks the same
   * question through Game.hasCommander().
   */
  function _hasCommander() { return !!_commander; }
  /* NOBODY IN THE CHAIR YET (update310): in a new game the captain comes with the act's pay. Till then the crew runs her on
     its own word — the routine orders (SAVE POS, RETURN, OPEN ALL, CLOSE ALL, BOARD, RECALL) and RETREAT go, and cost
     nothing: there is no knowledge to pay them from. The special orders and the tablets are his, and wait for him. Once
     he has come, the old rule again: no commander, no orders. The renderer asks it through Game.ordersOpen(). */
  function _chairEmpty() { return !_commander && typeof Story !== 'undefined' && !!Story.captainHeld?.(); }
  /* …BUT NOT THE CAPTAIN'S ORDERS (update333, jj 15.12: „rozkazy działają, mimo że nie mam kapitana”): with the chair empty
     the crew still goes across, comes back and runs (BOARD, RECALL, RETREAT — Act I's BOARDING chapter teaches the first
     two without a captain); SAVE POS, RETURN, OPEN ALL and CLOSE ALL are orders, and wait for him. A door clicked by hand
     is not an order (it never was). `CREW_WORD` — what the crew does on its own word. */
  /* …AND THEN NONE AT ALL (update345, jj 16.12: „nie, rozkazy nie powinny działać bez kapitana, zrób abordaż tutorial
     dopiero jak mamy kapitana"): with the chair empty no order goes — BOARD, RECALL and RETREAT wait for the captain too,
     and BOARDING is Act III's chapter now. Walking a dead hulk is no order in a fight: on a wreck the crew still goes
     across and comes back (`WRECK_WORD`). */
  /* …BUT A RUN FOR IT STILL (update348, jj 16.12: „zrób” — pkt 3: ucieczka bez kapitana): in Acts I–II a fight that goes
     wrong could not be left at all. The crew jumps away on its own word; every other order waits for the chair. */
  const CREW_WORD = ['retreat'];
  const WRECK_WORD = ['board', 'recall'];
  const _crewWord = (key) => CREW_WORD.includes(key) || (_wreckMode && WRECK_WORD.includes(key));
  /** Is this order open now (`key`), or — with no key — is any? */
  function _ordersOpen(key = null) {
    if (_hasCommander()) return true;
    if (!_chairEmpty()) return false;
    return key == null ? true : _crewWord(key);
  }

  /** Refuse an order and say why. Returns TRUE when it refused. */
  function _needCommander(what, routine = false) {
    if (_hasCommander()) return false;
    if (routine && _chairEmpty()) return false;              // the crew's own word (update310)
    UI.notify(`No commander in the chair — no orders: ${what}`, 'warn');
    return true;
  }

  /* ── EVERY ORDER IS PAID FOR (update98) ─────────────────────
   *
   * jj: "Knowledge schodzi przy każdym rozkazie". The routine orders
   * (SAVE POS, RETURN, OPEN ALL, CLOSE ALL, BOARD, RECALL) are given
   * as often as the pool lasts; Commander.orderRefusal is the ONE rule
   * for whether he may, routine or special, and Commander.giveOrder
   * the one place that takes the knowledge.
   *
   * Two halves on purpose: ASK before the order is worked out, PAY
   * only once it actually did something — an order that moved nothing
   * costs nothing, the rule the special orders have had since 53.
   */
  function _orderRefused(key) {
    const label = Commander?.ROUTINE?.[key]?.label ?? key;
    if (_chairEmpty() && !_crewWord(key)) {                             // the captain's, not the crew's (update333, update345)
      UI.notify(`No captain in the chair yet — ${label} is a captain's order. The first captain comes with the end of ACT ${Story.captainAct?.()?.roman ?? 'II'}.`, 'warn');
      return true;
    }
    if (_needCommander(label, true)) return true;
    if (!_commander) return false;                            // nobody to ask, nobody to pay (update310)
    const no = (typeof Commander !== 'undefined') ? Commander.orderRefusal(key, _commander) : null;
    if (no) { UI.notify(no, 'warn'); return true; }
    return false;
  }
  /* WHAT THE CHAIR DID THIS RUN (update314): Act III's chapters close on it (Story.unmet) */
  function _runCount(key) { try { const r = Save.getRun?.(); if (r) Save.updateRun({ [key]: (r[key] ?? 0) + 1 }); } catch (e) { /* no run */ } }
  /** A man off the board taken this run — into a slab or a bag (update316): the map seats him no more (map.js `_seatWanted`). */
  function _runTaken(id) { try { const r = Save.getRun?.(); if (r && id) Save.updateRun({ wantedTaken: [...new Set([...(r.wantedTaken ?? []), id])] }); } catch (e) { /* no run */ } }
  function _payOrder(key) {
    if (!_commander) return true;                             // the crew's own word is free (update310)
    const paid = (typeof Commander !== 'undefined') ? Commander.giveOrder(key, _commander) : true;
    if (paid) _runCount('orders');                            // THE CHAIR (update314)
    return paid;
  }

  /**
   * WHAT STOPS THE DRIVE — ONE ANSWER, TWO DOORS (update68).
   *
   * Running from a fight and jumping on the map are the SAME physical
   * act, and until now they asked different questions: the map checked
   * only fuel, the retreat checked fuel, engines and cockpit power, and
   * NEITHER asked whether anybody was at the helm. So you could jump a
   * sector with a dead cockpit and an empty chair.
   *
   * The player's rule, and it is the right one: "jak silniki nie
   * działają lub kokpit, skok jest niemożliwy... tak samo załogant musi
   * być w kokpicie działającym... tak samo co do ucieczki z walki."
   *
   * Returns the sentence to show, or null when the drive will spin up.
   */
  /**
   * WHY IT IS DOWN, AND WHAT TO DO (update169). Autoplay sat 50 s on the
   * map in front of "Engines offline — cannot jump!" with the engines
   * shot to pieces and nobody in the engine room: the game was right, the
   * sentence did not say that the fix was a pair of hands. Broken → send
   * somebody in; ion-locked → it bleeds off; merely unpowered → the reactor.
   */
  function _driveDown(sys, what, where) {
    if (!sys) return `${what} missing — cannot jump!`;
    if (sys.workingLevels <= 0) return `${what} wrecked — send a hand into the ${where} to repair them.`;
    if (sys.ionDamage > 0 && Math.min(sys.power, sys.workingLevels) > 0) return `${what} ion-locked — wait for the charge to bleed off.`;
    /* NO POWER TO ROUTE (update259, autoplay: „route reactor power to them" for minutes, with the reactor itself shot
       to pieces): the reactor is what to send a hand to */
    const re = _playerShip?.getSystem?.('reactor');
    if (re && (re.workingLevels ?? 1) <= 0) return `${what} dark — the REACTOR is wrecked: send a hand into the reactor room to repair it.`;
    return `${what} offline — route reactor power to them.`;
  }

  function _jumpRefusal() {
    /* HELD (update171): a working tractor beam on their side — nothing
       spins up until it breaks. */
    if (typeof CombatManager !== 'undefined' && CombatManager.tractorLocked?.()) {
      const h = CombatManager.tractorHold?.() ?? 0;          // update231: what it holds, and what tears free
      return `TRACTOR LOCK — it holds ENGINES up to ${h}: break their TRACTOR or power ENGINES to ${h + 1} to jump.`;
    }
    /* …and LEAKING (update259): whatever goes into it bleeds out before the jump — the engines first */
    const leak = (_playerShip?.getSystem?.('engines')?.damagedLevels ?? 0) > 0;     // a damaged drive bleeds its tank (tanks.js leakRate)
    if (_fuelAboard() <= 0) return leak
      ? 'DRIVE WILL NOT SPIN UP — the He2 tank is dry and LEAKING: repair the ENGINES first, or it bleeds out again.'
      : _playerShip?.cargo?.countOf?.('fuel') > 0
      ? 'DRIVE WILL NOT SPIN UP — the He2 tank is dry (the cells in the hold go in at a port).'
      : 'DRIVE WILL NOT SPIN UP — the He2 tank is dry.';
    const eng = _playerShip?.getSystem('engines');
    if (!eng || eng.effectivePower() <= 0) return _driveDown(eng, 'Engines', 'engine room');
    const pil = _playerShip?.getSystem('piloting');
    if (!pil || pil.effectivePower() <= 0) return _driveDown(pil, 'Cockpit', 'cockpit');
    /* AND SOMEBODY HAS TO BE SITTING IN IT. `crewOperating` is the same
       list the cockpit's own evasion bonus reads, so "manned" means one
       thing on this ship, not two. */
    const at = _playerShip.crewOperating
      ? _playerShip.crewOperating(pil.roomId).filter(c => c && c.isPlayer && !c.isPet)
      : [];
    if (!at.length) {
      /* …AND WHY NOBODY GETS THERE (update259, autoplay: a pilot stood two minutes in the gun room under „Nobody at
         the helm" — the lift to the cockpit was dark, its power given to the guns) */
      const lifts = _playerShip.elevators?.shafts ?? [];
      if (lifts.some(s => s.powered === false && !s.damaged)) return 'Nobody at the helm — and a LIFT is dark: free a bar of reactor power for the lifts, or walk a hand up.';
      if (lifts.some(s => s.damaged)) return 'Nobody at the helm — and a LIFT is wrecked: repair it, or get a hand to the cockpit another way.';
      return 'Nobody at the helm — put a hand in the cockpit.';
    }
    return null;
  }

  function _canRetreat() {
    if (_needCommander('RETREAT', true)) return false;
    /* her hull is gone (update287): nothing to run from — and a jump now would leave her crates behind */
    if (CombatManager.enemyDown) { UI.notify('Their ship is gone — clear the decks, then JUMP.', 'info'); return false; }
    if (BossManager.isActive) {
      UI.notify(`Cannot escape ${BossManager.currentPhaseDef?.label ?? 'the boss'}!`, 'alert');
      return false;
    }
    const why = _jumpRefusal();
    if (why) { UI.notify(why, 'alert'); return false; }
    return _fighterJumpOk();
  }

  /** THE POINTER AMONG THE HULLS (update391): a fight is drawn through the lens (js/lens.js), and every hit on a room, a
   *  hatch, a man, a crate asks here; the panels and the lists go on reading `Input.mouse`. */
  const _onScreen = (r) => (typeof Lens !== 'undefined' && r ? Lens.rect({ x: r.x, y: r.y, w: r.w, h: r.h }) : r);
  const _worldMouse = () => (typeof Lens !== 'undefined' ? Lens.mouse() : { x: Input.mouse.x, y: Input.mouse.y });

  /** THE HANGAR'S BUTTONS (update256): LAUNCH · RECALL · PILOT OUT · HOLD on the bay's wall. */
  function _handleFighterClick() {
    if (!_playerShip || _bodyMenu || typeof Fighters === 'undefined') return false;
    const at = _worldMouse(), b = Fighters.buttonAt(_playerShip, at.x, at.y);
    if (!b) return false;
    if (_needCommander?.(b.label)) return true;
    const fighting = STATE === 'combat' && (CombatManager.isActive?.() || CombatManager.state === 'active');
    const r = Fighters.order(_playerShip, b.sys, b.act, fighting, STATE === 'combat' ? _enemyShip : null);
    UI.notify(r.message, r.ok ? 'info' : 'warn');
    return true;
  }

  /** HER ORDER ON THE HANGAR'S ICON (update263, jj 26.11: „na przycisk pod modułem energii hangaru, tak jak cloak"):
   *  LAUNCH · RECALL · HOLD, whichever the label says. A bay with no power is given its two bars from what the reactor has
   *  free — jj's carrier came out of the yard with the bay dark and nothing said why she would not go. */
  function _fighterIconOrder(sys) {
    if (!_playerShip || typeof Fighters === 'undefined') return;
    const fighting = STATE === 'combat' && (CombatManager.isActive?.() || CombatManager.state === 'active');
    const foe = STATE === 'combat' ? _enemyShip : null;
    const a = Fighters.iconAct(_playerShip, sys, fighting, foe);
    if (!a) return;
    if (!a.act) { if (a.why) UI.notify(`${a.text} — ${a.why}.`, 'warn'); return; }
    if (_needCommander?.(a.text)) return;
    if (a.act === 'launch' && Fighters.poweredTier(sys) < 1 && sys.workingLevels > 0) {
      const idx = _playerShip.systems.indexOf(sys);
      _playerShip.setPowerAt(idx, Math.max(2, sys.power));
      if (Fighters.poweredTier(sys) < 1) { UI.notify('LAUNCH — the bay needs 2 power: take some off another module.', 'warn'); return; }
      UI.notify('Two bars into the hangar.', 'info');
    }
    const r = Fighters.order(_playerShip, sys, a.act, fighting, foe);
    UI.notify(r.message, r.ok ? 'info' : 'warn');
  }

  /* THE FIGHTER'S MENU (update263, jj 26.11: „zaznaczony załogant — prawym na myśliwiec w hangarze i »wejdź do samolotu«,
     małe menu tak jak szukanie trupów; tak samo roboty"): BOARD (the selected hand walks to her and climbs in — a man at
     the stick, a robot in her droid socket) and OUT (whoever is in her climbs out). */
  let _fighterMenu = null;
  function _fighterMenuActs() { return _fighterMenu?.air ? ['frecall', 'feject'] : ['board', 'fout']; }   // in the air: RECALL, EJECT (update291)
  function _fighterMenuRefusal(act) {
    const sys = _fighterMenu && _playerShip?.systems.find(s => s.roomId === _fighterMenu.roomId && s.type === 'hangar');
    if (!sys) return 'no hangar';
    if (act === 'frecall' || act === 'feject') {
      const f = Fighters.of(sys);
      if (!['out', 'returning', 'outside'].includes(f.state)) return 'she is not in the air';
      if (act === 'feject') return Fighters.aboard(f).length ? null : 'nobody is in her';
      return f.order === 'recall' ? 'she is coming home already' : null;
    }
    if (act === 'fout') {
      const f = Fighters.of(sys);
      if (!Fighters.aboard(f).length) return 'nobody is in her';
      return f.state !== 'docked' || f.lift > 0 ? 'she is not on her platform' : null;
    }
    const m = UI.getSelectedCrewAll().find(c => _playerShip.crew.includes(c) && c.alive) ?? null;
    return Fighters.boardWhy(_playerShip, sys, m);
  }
  function _fighterMenuDo(act) {
    const sys = _playerShip.systems.find(s => s.roomId === _fighterMenu.roomId && s.type === 'hangar');
    const why = _fighterMenuRefusal(act);
    if (why) { UI.notify(`${({ fout: 'OUT', frecall: 'RECALL', feject: 'EJECT' })[act] ?? 'BOARD'} — ${why}.`, 'warn'); return; }
    if (act === 'frecall' || act === 'feject') {
      const r = act === 'feject' ? Fighters.eject(_playerShip, sys) : Fighters.order(_playerShip, sys, 'recall', !!_enemyShip, _enemyShip);
      UI.notify(r.message, r.ok ? (act === 'feject' ? 'alert' : 'info') : 'warn'); return;
    }
    if (act === 'fout') { const r = Fighters.order(_playerShip, sys, 'out'); UI.notify(r.message, r.ok ? 'info' : 'warn'); return; }
    const m = UI.getSelectedCrewAll().find(c => _playerShip.crew.includes(c) && c.alive);
    const bayRoom = _playerShip.getRoomById(sys.roomId);
    _playerShip.crew.forEach(k => { if (k._boardFighter === bayRoom.id && !!k.isRobot === !!m.isRobot) k._boardFighter = null; });
    m.homeRoomId = bayRoom.id;
    m._boardFighter = bayRoom.id;
    const [tx, ty] = _playerShip.stationSlot(bayRoom, 1);
    m.moveToOnShip(_playerShip, tx, ty);
    if (m.roomId !== bayRoom.id) m._disengage = { from: m.roomId };
    UI.notify(m.isRobot ? `${m.name} goes to her droid socket.` : `${m.name} goes to the fighter.`, 'info');
  }

  /** Docking: one of ours out there comes in with us (update291, Fighters.homeAll) — and says so. */
  function _fighterHome() {
    if (typeof Fighters === 'undefined' || !Fighters.homeAll || !_playerShip) return;
    if (Fighters.homeAll(_playerShip).length) UI.notify('Our fighter comes in with us — on her platform, the lift up.', 'info');
  }
  /** A JUMP WITH HER OUTSIDE (update256): the first try warns, a second within 6 s leaves her — and her pilot. */
  let _fighterWarnAt = -1e9;
  function _fighterJumpOk() {
    if (typeof Fighters === 'undefined' || !_playerShip) return true;
    const away = Fighters.away(_playerShip);
    if (!away.length) return true;
    /* SHE CAN LAND: THE JUMP WAITS FOR HER (update318). A lift that works and a hand at its console bring her in — so the
       order goes out by itself and the jump is refused, every press, until she is on her platform. Only a fighter that
       cannot land (no power, nobody at the console) is left behind, on the old two presses. */
    if (away.some(sys => !Fighters.liftWhy(_playerShip, sys))) {
      _fightersHome();
      UI.notify('Our fighter is coming home — the jump waits until she is on her platform.', 'warn');
      return false;
    }
    const now = performance.now();
    if (now - _fighterWarnAt > 6000) {
      _fighterWarnAt = now;
      UI.notify(`Our fighter cannot land — ${Fighters.liftWhy(_playerShip, away[0]) ?? 'the lift is dead'}. Jump again to leave her and her pilot behind.`, 'alert');
      return false;
    }
    _fighterWarnAt = -1e9;
    const lost = Fighters.abandon(_playerShip);
    UI.notify(lost.length ? `We left the fighter behind — and ${lost.map(c => c.name).join(', ')} with her.` : 'We left the fighter behind.', 'alert');
    return true;
  }

  /** Click near a door toggles it (interior: auto→open→closed; airlock: closed↔open) */
  function _handleDoorClick() {
    if (!_playerShip) return false;
    const { x: mx, y: my } = _worldMouse();
    /* THE MENU OWNS ITS OWN PRESS (update69). A hatch under an open
       body menu used to swallow the click that was aimed at a row —
       the player gave VENT and the door opened instead. An open menu
       is modal for one press, exactly as `_crewClickResolve` already
       treats it; this is the same rule, one step earlier in the frame. */
    if (_bodyMenu) return false;
    for (const d of _playerShip.doors) {
      if (d.hits(mx, my)) {
        /* A HAND ON THE HATCH NEEDS NO COMMANDER (update54).
           update51 put every order under the commander and swept the
           doors up with them, which took away the one thing the player
           can always do himself: walk over and pull a lever. OPEN ALL /
           CLOSE ALL are still orders — they are the ship acting as one,
           and `_setAllDoors` guards them — but a single hatch is not.
           Returning TRUE keeps the click spent either way: doors sit on
           room WALLS, so nothing else claims that pixel. */
        d.toggle();
        if (d.isAirlock && d.open) UI.notify('Airlock OPEN — venting!', 'warn');
        return true;
      }
    }
    return false;
  }

  // ── Rubber-band crew selection (Windows/FTL style) ────────
  let _dragStart   = null;    // {x,y} where LMB went down
  let _dragActive  = false;   // moved far enough to count as a drag
  let _pressConsumed = false; // press hit a UI button/door — no select/move
  let _pressHadWeapon = false; // press was a weapon-targeting click
  let _lastCrewClick = { c: null, t: 0 };   // double-click detection

  /** The body under the cursor, if any. Deliberately the same tight
   *  ellipse as a living crewman: what you can click is what you can
   *  see, and a corpse is drawn the same size as the man was. */
  function _bodyUnderCursor(mx, my) {
    if (!_playerShip) return null;
    /* ANY of our own, on his feet or on the floor (update66). The menu
       is "what do I do with this person"; which rows it offers is the
       next function's business. */
    /* A BODY IS DRAWN LOW IN THE ROOM (update68), so its hot spot has
       to be low too — the offset comes from the same constant the
       drawing uses, never a second copy of it. */
    return _nearestCrew(mx, my, _playerShip.crew.filter(c => {
      /* OURS — AND THE MAN OUT OF OUR OWN CELL (update72). He is the
         one person aboard who is not `isPlayer` and still has an order
         the player can give him: back in the cell. Leaving him out of
         this test would have drawn a menu row nobody could ever
         reach. */
      if (!c || c.ejected) return false;
      /* AND THEIR DEAD (update93). A boarder killed on our deck used to
         be a body nobody could touch: not ours, so no menu — he lay there
         and rotted into our air for the rest of the contract. He is a
         body like any other now: VENT him, or BAG him for a grave
         without a name. The living ones are still not ours to order. */
      const theirDead = !c.isPlayer && !c.isPrisoner && !c.isPet && c.dead;
      /* …AND THEIR BEATEN (update287, jj 2.12: „dwa ciała przeciwników… drugiego nie mogę przeszukać, menu nie
         wyskakuje"): a boarder who went DOWN on our deck is not dead yet — he was nobody's to click, and at the end of
         the fight he went out of the airlock with the living. He has one row: FINISH. */
      const theirDowned = !c.isPlayer && !c.isPrisoner && !c.isPet && !c.isPassenger && !c.dead && !c.dying && c.down;
      if (!c.isPlayer && !c.isPrisoner && !theirDead && !theirDowned) return false;
      const dy = (c.dead || c.down) ? CrewMember.BODY_DROP : 0;
      return _hitsCrew(mx, my - dy, c);
    }), c => (c.dead || c.down) ? CrewMember.BODY_DROP : 0) || _foeBodyUnderCursor(mx, my);
  }

  /* THE DEAD ON THEIR DECK (update204, jj: "każdego można przeszukać — to działa
     również na wrogim statku, jak by nasz zginął lub przeciwnika załogant"): a
     body over there — theirs, or one of ours who fell boarding — is searched
     by one of ours standing in that room. */
  const _downedFoe = (c) => !!c && !c.isPlayer && !c.isPrisoner && !c.isPet && !c.isPassenger && !c._survivor && !c.dead && !c.dying && c.down;
  function _foeHands(room) {
    return (_enemyShip?.crew ?? []).filter(c => c && c.isPlayer && c.alive && !c.isPet && c.roomId === room);
  }
  function _foeBodyUnderCursor(mx, my) {
    if (!_enemyShip) return null;
    /* …AND ONE OF THEIRS DOWN OVER THERE (update289, autoplay: a man of ours beat theirs to the floor on her deck, could
       not touch him, and his mates got him back on his feet — boarding parties lost fights they had won). FINISH, as
       on our deck, by one of ours in his compartment. */
    const b = _nearestCrew(mx, my, _enemyShip.crew.filter(c => c && !c.ejected && !c.isPet
      && (c.dead || (_downedFoe(c)))
      && _hitsCrew(mx, my - CrewMember.BODY_DROP, c)), () => CrewMember.BODY_DROP);
    return b && _foeHands(b.roomId).length ? b : null;
  }

  /**
   * WHICH ROWS THIS PERSON GETS.
   *
   * A man on his feet is fed; a man on the floor is treated, vented or
   * bagged. One gesture, one menu, and the rows follow his state — an
   * always-four-row menu with three permanently dead rows would be
   * three quarters noise.
   */
  /** The thing adrift this body is, or null (update395). */
  const _adriftOf = (body) => (body && CombatManager.salvage?.crates.find(k => k.kind === 'body' && k.who === body)) || null;
  function _menuActsFor(person) {
    if (!person) return [];
    { const k = _adriftOf(person); if (k) return k.state === 'taken' ? ['bag'] : ['search', 'bag']; }      // out in the wreckage (update395)
    /* ── A MAN YOU HAVE CORNERED (update72) ───────────────────
     *
     * One row, and only for somebody who is out of your cell and
     * still aboard: put him back. It is the other half of making the
     * escape a WALK — trapping him behind a door has to be worth
     * doing, and this is what it is worth. He is not fed, not
     * treated, not bagged and not vented while he is alive, so the
     * menu is his one row and nothing else. */
    if (person.isPrisoner) return person.dead ? ['eject', 'bag'] : ['cell'];
    /* ONE OF THEIRS, DOWN ON OUR DECK (update287): finish him — then he is a body like any other: search, bag, vent. */
    if (!person.isPlayer && !person.isPet && !person.isPassenger && !person.dead && !person.dying && person.down) return ['finish'];
    /* A DEAD PASSENGER is not ours to bury on the hill (update162). */
    if (person.isPassenger && person.dead) return ['eject'];
    /* ── A MAN IN A SLAB (update77) ───────────────────────────
     * One row, and it is the only one that means anything: he cannot
     * be fed, treated, bagged or ejected while he is frozen, because
     * nothing is happening to him at all. */
    if (person.frozen) return ['thaw'];
    /* ── THE ROWS FOLLOW HIS STATE (sharpened in update78) ────
     *
     * They used to be one list for the dead and the merely downed —
     * TREAT, EJECT, BAG — with the refusals doing the talking, so a
     * living casualty was shown two rows that exist for a corpse and a
     * corpse was shown one that exists for a casualty. Three of the
     * six were always dead on arrival.
     *
     * A BODY is something you get rid of; a CASUALTY is something you
     * get back. */
    /* SEARCH one of theirs before he goes out the lock (update187). */
    /* …and ours too, and on their deck only that (update204) */
    if (person.dead && _onTheirDeck(person)) return ['search'];
    if (person.dead) return !person.searched ? ['search', 'eject', 'bag'] : ['eject', 'bag'];
    if (person.down) return ['treat', 'medkit'];
    /* FREEZE is offered next to FEED and refused with a reason when he
       is not standing in the bay — the same contract every other row
       keeps: the row is drawn, the click explains. Offering it only
       when it would work would hide the bay from a player who has one
       and has never walked anybody into it. */
    /* HEAL beside FEED (update97): a dose, from his own menu. */
    return _playerShip?.getSystem('carbonite') ? ['feed', 'heal', 'freeze'] : ['feed', 'heal'];
  }



  /** The body the open menu belongs to, or null if he has since gone
   *  out an airlock — the menu is an anchor and an ID, never a
   *  reference that can outlive what it points at. */
  function _bodyMenuBody() {
    if (!_bodyMenu || !_playerShip) return null;
    if (_bodyMenu.crate) { const k = _crateById(_bodyMenu.crate); return k && k.state !== 'towed' ? k.who : null; }      // out in the wreckage (update395)
    return _playerShip.crew.find(c => c && c.id === _bodyMenu.id && !c.ejected)
        || (_enemyShip?.crew ?? []).find(c => c && c.id === _bodyMenu.id && (c.dead || _downedFoe(c)) && !c.ejected) || null;   // over there (update204; the beaten, update289)
  }
  const _onTheirDeck = (body) => !!(body && _enemyShip?.crew?.includes(body));

  /** Which row of the open menu is under the cursor. Reads the SAME
   *  rectangles the drawing does, and asks the same refusal question:
   *  a greyed row is not clickable. */
  function _bodyMenuHit(mx, my) {
    const body = _bodyMenuBody();
    if (!body) return null;
    const R = Renderer.bodyMenuRects(_bodyMenu.x, _bodyMenu.y, _menuActsFor(body));
    /* THE ROW UNDER THE CURSOR, refused or not (update68). The menu no
       longer prints the reason on the row — it got too big to sit over
       a ship — so the reason has to arrive when the row is CLICKED.
       Filtering refused rows out here would have made them silent
       again, which is the bug this project keeps coming back to. */
    return R.items.find(it =>
      mx >= it.x && mx <= it.x + it.w && my >= it.y && my <= it.y + it.h) || null;
  }

  function _crewUnderCursor(mx, my) {
    if (!_playerShip) return null;
    // `alive` (not just "not dead") — a DOWNED body lying on the floor
    // takes no orders, so it must not swallow the click. It used to:
    // clicking a wrecked room that had wounded in it just re-selected
    // a body instead of sending the repair crew in.
    // Radius is sprite-tight (13px). It used to be 20, which made a
    // crew member standing anywhere near the middle of a module eat
    // every click aimed at that module — you'd just keep re-selecting
    // him instead of ordering the repair you wanted.
    // The anchor is c.y - 1, the sprite's real centre. It used to be
    // c.y - 14, thirteen pixels above his head, so the hot spot sat on
    // the crewman's name plate rather than on the crewman.
    //
    // And it is an ELLIPSE the size of the drawn ring, not a circle:
    // a man is 9px wide and 26 tall, so a 13px circle claimed four
    // pixels of module either side of him for nothing. Matching the
    // ring means what you can click is exactly what you can see.
    /* `c.isPlayer` (update42): this used to match ANY living body in
       _playerShip.crew, so an enemy boarder standing on your deck could
       be clicked, selected, added to a group and ORDERED AROUND YOUR
       SHIP like one of your own. */
    /* THE NEAREST, NOT THE FIRST (update120). The operator stands only
       OPERATOR_LIFT above the walk line now, so a man passing in front
       of the console overlaps him — and "first in the crew list" then
       picked whoever was hired earlier, not the one under the pointer. */
    const own = _nearestCrew(mx, my, _playerShip.crew.filter(c => c.isPlayer && c.alive && _hitsCrew(mx, my, c)));
    if (own) return own;
    // A man out in the wreckage can be picked up where he floats (update93b).
    const eva = (CombatManager.salvage?.men ?? []).find(m => m.phase !== 'muster' && m.c.alive && _hitsCrew(mx, my, m.c, 1.4));
    if (eva) return eva.c;
    // Your boarders on the ENEMY ship are selectable the same way
    if (_enemyShip) {
      return _enemyShip.crew.find(c =>
        c.isPlayer && !c.dead && !c.dying && _hitsCrew(mx, my, c, 1.4)) ?? null;
    }
    return null;
  }

  /** Inside the selection ring? rx/ry match _drawCrewSelection exactly. */
  /** Of the bodies under the pointer, the one whose middle is closest
   *  (update120) — or null. `drop` is how far below his line a body lies. */
  /** The middle of the man as drawn (update124: a man is taller than a cat). */
  function _crewMid(c) {
    if (c.isPet || !CrewMember.HIT) return c.y - 1;
    return c.y + ((c.dead || c.down) ? CrewMember.HIT_LYING.cy : CrewMember.HIT.cy);
  }
  function _nearestCrew(mx, my, list, drop = () => 0) {
    let best = null, bd = Infinity;
    list.forEach(c => {
      const d = typeof Iso !== 'undefined' && Iso.on() && c._isoAt ? Iso.far(c, mx, my) : Math.hypot(mx - c.x, my - drop(c) - _crewMid(c));
      if (d < bd) { bd = d; best = c; }
    });
    return best;
  }

  function _hitsCrew(mx, my, c, scale = 1) {
    if (typeof Iso !== 'undefined' && Iso.on() && c._isoAt) return Iso.hits(c, mx, my, scale);      // where he is drawn is where you click him (update397)
    /* A man is taller since update124 (CrewMember.HIT); a cat is not. */
    const H = (!c.isPet && CrewMember.HIT)
      ? ((c.dead || c.down) ? CrewMember.HIT_LYING : CrewMember.HIT)   // a body lies flat (update124)
      : { cy: -1, rx: 8, ry: 14 };
    const rx = H.rx * scale, ry = H.ry * scale;
    const fl = (typeof ZeroG !== 'undefined') ? ZeroG.offset(c) : { x: 0, y: 0 };   // where he floats is where you click him (update288)
    const dx = (mx - c.x - fl.x) / rx, dy = (my - (c.y + fl.y + H.cy)) / ry;
    return dx * dx + dy * dy <= 1;
  }

  /** Runs every frame in map AND combat: press bookkeeping, drag
   *  rectangle, and click-vs-drag resolution on release. */
  function _crewMouseUpdate() {
    if (!_playerShip) return;
    const mx = Input.mouse.x, my = Input.mouse.y;               // on the screen: the list, the menus
    const { x: wx, y: wy } = _worldMouse();                     // among the hulls: the band round the crew, a man, a fighter (update391)
    /* The wheel over the crew list scrolls it (update97). */
    {
      const wheel = Input.mouse.scrollDelta || 0, box = Renderer.rosterBox?.();
      if (wheel && box && Utils.pointInRect(mx, my, box.x, box.y, box.w, box.h + 14)) {
        Renderer.scrollRoster(wheel);
      }
    }

    if (Input.mouse.leftPressed) {
      // OR, not assign: _updateCombat handles the BOARD/RECALL/RETREAT
      // buttons BEFORE this runs and flags the press as spent. Assigning
      // here wiped that flag, so the same press fell through to
      // _crewClickResolve, hit no room, and cleared the selection.
      _pressConsumed = _handlePowerBarClick() || _handleFighterClick() || _handleDoorClick() || _pressConsumed;
      _pressHadWeapon = !!_selectedWeapon;   // weapon targeting wins the click
      _dragStart  = _pressConsumed ? null : { x: wx, y: wy };
      _dragActive = false;
    }

    if (_dragStart && Input.mouse.leftDown &&
        Utils.dist(wx, wy, _dragStart.x, _dragStart.y) > 8) {
      _dragActive = true;
    }

    /* ── RIGHT-CLICK A BODY: WHAT DO WE DO WITH HIM (update65) ──
     *
     * The FIRST version of this opened on a plain left click and broke
     * the oldest rule on this screen inside a minute: three downed men
     * lying in a wrecked module swallowed every click aimed at the
     * module, so the repair order could not be given. That is the
     * update34 bug, rediscovered by its own test.
     *
     * A context menu is a context gesture. Right-click leaves every
     * existing left-click order exactly as it was — move, repair,
     * board, target — and needs no rule about which one wins.
     */
    if (Input.mouse.rightPressed) {
      /* ── HIS ROW ON THE CREW LIST TOO (update185, jj 31.10: "akcje jak na
         załogancie na prawy przycisk również na liście załogantów") ──
         The same menu, for the man on that row, hung beside the list.
         With nobody selected, he is selected — a menu needs a man to
         carry its order out, and he can (HEAL, FEED his own). */
      const row = (Renderer.getPowerClickZones?.() ?? [])
        .find(z => z.crewRef && Utils.pointInRect(mx, my, z.x, z.y, z.w, z.h));
      if (row) {
        const man = row.crewRef;
        if (!_playerShip.crew.includes(man)) {
          UI.notify(`${man.name} is not aboard — his menu is on our deck only.`, 'warn');
          _bodyMenu = null;
          return;
        }
        if (!UI.getSelectedCrewAll().length && man.alive) UI.selectCrew(man);
        // beside his row: the panel's left edge just right of the list
        _bodyMenu = Renderer.RADIAL?.on
          ? { id: man.id, x: row.x + row.w + 86, y: row.y + row.h / 2 + Renderer.RADIAL.UP, fromRoster: true, t0: _prevTime }      // the wheel beside his row (update381)
          : { id: man.id, x: row.x + row.w + 8 + Renderer.BODY_MENU_W / 2, y: row.y - Renderer.BODY_MENU_DROP, fromRoster: true };
        _pressConsumed = true;
        return;
      }
      /* ONLY WITH SOMEBODY SELECTED (update68). Every row of this menu
         is an order, and an order needs a man to carry it out — so a
         menu raised with nobody picked was three buttons that could
         only ever say no. The player asked for exactly this: "menu nie
         ma jak nie jest zaznaczony załogant". */
      const sel = UI.getSelectedCrewAll();
      /* HER MENU, the click on her on her platform (update263) — WITH NOBODY SELECTED TOO, and NOT EATING THE NEXT
         LEFT CLICK (update268, jj 27.11: „BOARD i OUT nie działa, nie odpowiada płynnie i nie za każdym razem, zamula"):
         the right press marked itself spent, and the left release on BOARD/OUT that followed was read as part of it and
         dropped — every first click on the menu went nowhere. OUT needs nobody selected; BOARD says „select a hand". */
      const fbay = typeof Fighters !== 'undefined' ? Fighters.boardAt(_playerShip, wx, wy) : null;
      if (fbay) { _bodyMenu = null; _fighterMenu = { roomId: fbay.roomId, x: mx, y: my }; return; }
      /* …AND IN THE AIR (update291): a right click on ours out there — RECALL her, or EJECT her pilot and her robot */
      const fair = typeof Fighters !== 'undefined' && Fighters.airAt ? Fighters.airAt(_playerShip, wx, wy) : null;
      if (fair) { _bodyMenu = null; _fighterMenu = { roomId: fair.roomId, x: mx, y: my, air: true }; return; }
      const drift = sel.length && CombatManager.salvage ? _salvageCrateAt(wx, wy) : null;
      if (drift?.kind === 'body') {                          // a body in the wreckage: SEARCH or BAG (update395)
        _fighterMenu = null;
        const at = typeof Lens !== 'undefined' ? Lens.screen(drift.x, drift.y + 12) : { x: drift.x, y: drift.y + 12 };
        _bodyMenu = { id: drift.who?.id, crate: drift.id, x: at.x, y: at.y, t0: _prevTime };
        return;
      }
      _fighterMenu = null;
      const body = sel.length ? _bodyUnderCursor(wx, wy) : null;
      /* ANCHORED ON THE MAN, NOT ON THE CURSOR (update69). The menu
         opened wherever the mouse happened to be, which on a hull this
         tight is usually a wall — and walls are where the doors are.
         Hanging it under his feet puts it over floor, and it lands in
         the same place every time you right-click the same man. */
      const feet = body ? { x: body.x, y: body.y + ((body.dead || body.down) ? CrewMember.BODY_DROP : 0) } : null;
      const { x: ax, y: ay } = !feet ? { x: mx, y: my } : typeof Lens !== 'undefined' ? Lens.screen(feet.x, feet.y) : feet;      // the wheel is a thing of the screen (update391)
      _bodyMenu = body ? { id: body.id, x: ax, y: ay, t0: _prevTime } : null;
      return;
    }

    if (Input.mouse.leftReleased) {
      const additive = Input.isHeld('ShiftLeft') || Input.isHeld('ShiftRight');
      if (_dragActive && _dragStart) {
        // Rubber-band: select every living crew member inside the box
        const x0 = Math.min(_dragStart.x, wx), x1 = Math.max(_dragStart.x, wx);
        const y0 = Math.min(_dragStart.y, wy), y1 = Math.max(_dragStart.y, wy);
        const pool = [..._playerShip.crew.filter(c => c.isPlayer),
          ...(_enemyShip ? _enemyShip.crew.filter(c => c.isPlayer && !c._survivor) : [])];
        const hit = pool.filter(c => !c.dead && !c.dying &&
          c.x >= x0 && c.x <= x1 && _crewMid(c) >= y0 && _crewMid(c) <= y1);
        if (hit.length || !additive) UI.selectCrewGroup(hit, additive);
        if (hit.length) UI.notify(`${hit.length} crew selected`, 'info');
      } else if (!_pressConsumed && !_dragActive) {
        _crewClickResolve(mx, my, additive);
      }
      _dragStart = null; _dragActive = false; _pressConsumed = false;
    }
  }

  /**
   * RELIEVING A CASUALTY (update79).
   *
   * The player's report: "brak podmienienia zalogantow na kogos kto ma
   * wiecej hp a tego z mala iloscia aby muc wyslac do medbay". Pulling
   * a bleeding gunner out and putting a fresh man in was two orders
   * that could not both be given — the module refused the fresh man
   * while the wounded one was still standing in it, and moving the
   * wounded one first meant the bay sat empty under fire.
   *
   * One click does both now, and only when it is an IMPROVEMENT: the
   * worst-hurt man in the room steps out for someone in better shape.
   * A relief that swapped a healthy man for a healthier one would be
   * the game quietly re-sorting the player's crew behind his back.
   *
   * He walks to the medbay if the hull has one — that is the point of
   * the order — and otherwise to any other compartment with room,
   * because "there is no ward" must not mean "he stays in the fight".
   * Both starting hulls have no medbay, so the fallback is the common
   * case, not the exotic one.
   *
   * @returns {number} how many places were actually freed
   */
  function _relieveInRoom(room, incoming, needed) {
    if (needed <= 0 || !incoming.length) return 0;
    const frac = c => (c.maxHp > 0 ? c.hp / c.maxHp : 1);
    const med  = _playerShip.getSystem('medbay');
    const ward = med ? _playerShip.getRoomById(med.roomId) : null;
    const dest = (ward && ward.id !== room.id) ? ward
               : _playerShip.rooms.find(r => r.id !== room.id &&
                   _playerShip.roomSpaceFor(r.id, true) > 0);
    if (!dest) return 0;

    // The best man being sent in is the bar: nobody steps out for
    // somebody in worse shape than himself.
    const bar = incoming.reduce((a, b) => (frac(b) > frac(a) ? b : a));
    const here = _playerShip.crew
      .filter(c => c.alive && c.isPlayer && !incoming.includes(c) &&
                   (c.roomId === room.id || c.homeRoomId === room.id))
      .sort((a, b) => frac(a) - frac(b));

    let freed = 0;
    for (const man of here) {
      if (freed >= needed) break;
      if (frac(man) >= frac(bar)) break;           // no improvement, no relief
      const slot = _playerShip.freeStationSlot(dest, [man], true);
      const [tx, ty] = _playerShip.stationSlot(dest, slot);
      man.homeRoomId = dest.id;
      man.assignTask(TASK.IDLE);
      man.moveToOnShip(_playerShip, tx, ty);
      freed++;
      UI.notify(`${man.name} is relieved — ${dest.id === ward?.id
        ? 'heading to the medbay' : 'pulled out of the line'}.`, 'info');
    }
    return freed;
  }

  /** Plain click: crew sprite → select (dbl-click = select ALL);
   *  otherwise a room click sends the WHOLE selection there. */
  function _crewClickResolve(mx, my, additive) {
    const sel0 = UI.getSelectedCrewAll();

    /* ── THE BODY MENU EATS ITS OWN CLICK FIRST (update65) ──
       An open menu is modal for one press: a click on a row is the
       order, a click anywhere else shuts it. Without this the same
       press would also be read as "move the selection here", and the
       player would order a burial and a march in one go. */
    if (_fighterMenu) {                                    // modal for one press, like the body menu (update263)
      const R = Renderer.bodyMenuRects(_fighterMenu.x, _fighterMenu.y, _fighterMenuActs());
      const hit = R.items.find(it => mx >= it.x && mx <= it.x + it.w && my >= it.y && my <= it.y + it.h);
      if (hit) _fighterMenuDo(hit.act);
      _fighterMenu = null;
      return;
    }
    if (_bodyMenu) {
      const hit = _bodyMenuHit(mx, my);
      /* A row is the order; anywhere else just shuts it. The click is
         SPENT either way — see the note above. */
      const body = _bodyMenuBody();
      _bodyMenu = null;
      if (hit && body && _playerShip) {
        /* A GREYED ROW SAYS WHY. It cannot be carried out, but the
           player clicked it and is owed a sentence. */
        const adrift = _adriftOf(body);
        const why = _menuRefusal(body, hit.act);
        if (why) {
          UI.notify(`${hit.act.toUpperCase()} — ${why}.`, 'warn');
        } else if (adrift) { _orderSalvage(adrift, hit.act);
        } else {
          /* THE SELECTED MAN IS THE ONE WHO GOES. */
          const doer = UI.getSelectedCrewAll().find(c => c && c.alive && c !== body)
                    || UI.getSelectedCrew();
          const r = hit.act === 'finish' ? _finishDowned(body)
                  : hit.act === 'search' ? _orderSearch(body, doer)
                  : hit.act === 'feed'   ? _playerShip.feedCrew(body)
                  : hit.act === 'heal'   ? _playerShip.healCrew(body)
                  : hit.act === 'cell'   ? _playerShip.returnToCell(body)
                  : hit.act === 'freeze' ? _playerShip.freezeCrew(body)
                  : hit.act === 'thaw'   ? _playerShip.thawCrew(body)
                  : _playerShip.orderBody(body, hit.act, doer);
          UI.notify(r.message, r.ok ? 'good' : 'warn');
        }
      }
      return;
    }

    if (typeof Lens !== 'undefined') ({ x: mx, y: my } = Lens.world(mx, my));      // the menus are done with: from here it is the deck (update391)
    const c = _crewUnderCursor(mx, my);

    /* CLICKING A CREWMAN ALWAYS PICKS HIM UP.
     *
     * update34 made a live selection turn every click into an ORDER, so
     * that the console operator standing in the middle of a module could
     * not eat the click aimed at that module. It worked — and it broke
     * the most ordinary gesture in the game: clicking one crewman while
     * another was selected no longer switched to him.
     *
     * Switching wins. The room click is protected by geometry instead:
     * the hot spot is the SILHOUETTE (an ellipse the size of the drawn
     * selection ring, not a 13px circle around a point above his head),
     * and the operator stands high in the room rather than dead on its
     * centre — so there is always most of a module left to click. */
    if (c) {
      const now = performance.now();
      if (_lastCrewClick.c === c && now - _lastCrewClick.t < 350) {
        UI.selectCrewGroup(Renderer.crewRoster({
          playerShip: _playerShip, enemyShip: _enemyShip,
        }).filter(k => !k.dead && !k.dying));
        UI.notify('All crew selected', 'info');
      } else {
        UI.selectCrew(c, additive);
      }
      _lastCrewClick = { c, t: now };
      return;
    }
    const sel = sel0;
    if (!sel.length) return;

    // ── Boarder orders: clicking an ENEMY room moves YOUR crew who
    //    are aboard the enemy ship — exactly like moving at home. ──
    if (_enemyShip && !_pressHadWeapon && STATE === 'combat') {
      const eRoom = _enemyShip.rooms.find(r => r.contains(mx, my));
      if (eRoom) {
        const aboard = sel.filter(c => _enemyShip.crew.includes(c));
        if (aboard.length) {
          // ONE capacity rule, asked of the ship (update79) — see
          // Ship.roomSpaceFor. This used to be counted out by hand here
          // and again at the home-ship click below, with two different
          // filters; the defenders' places are theirs, ours are ours.
          const movers = aboard.slice(0, _enemyShip.roomSpaceFor(eRoom.id, true, aboard));
          if (!movers.length) {
            UI.notify(`Module full (max ${Ship.ROOM_SLOTS} of yours)`, 'warn');
            return;
          }
          // Free SPOTS, not head counts — same rule as at home, so a
          // boarding party of three does not pile onto one console.
          const picks = _enemyShip.allocStationSlots(eRoom, movers);
          movers.forEach((m, i) => {
            const [tx, ty] = _enemyShip.stationSlot(eRoom, picks[i]);
            m.homeRoomId = eRoom.id;
            m._ordered   = true;   // boarder AI stops auto-roaming
            m.moveToOnShip(_enemyShip, tx, ty);
            if (m.roomId !== eRoom.id) m._disengage = { from: m.roomId };   // out of a fight, if he is in one (update194)
          });
          return;
        }
      }
    }

    /* BOARD HER (update256, jj: „zaznaczyć załoganta i dać na samolot komendę »wejdź«"): a selected hand and a
       click on the fighter on her platform — he walks to the bay and climbs in. */
    /* (update263: BOARD is on her right-click menu now — a left click on her is a click on the bay) */
    const bay = null;
    if (bay) {
      const m = sel.find(c => _playerShip.crew.includes(c) && c.alive && !c.isPet && !c.isPrisoner && c.state !== 'injured');
      const bayRoom = _playerShip.getRoomById(bay.roomId);
      if (!m || !bayRoom) { UI.notify('Select a fit hand to fly her.', 'warn'); return; }
      _playerShip.crew.forEach(k => { if (k._boardFighter === bay.roomId) k._boardFighter = null; });
      m.homeRoomId = bayRoom.id;
      m._boardFighter = bayRoom.id;
      const [tx, ty] = _playerShip.stationSlot(bayRoom, 1);
      m.moveToOnShip(_playerShip, tx, ty);
      if (m.roomId !== bayRoom.id) m._disengage = { from: m.roomId };
      UI.notify(`${m.name} goes to the fighter.`, 'info');
      return;
    }
    const room = _playerShip.rooms.find(r => r.contains(mx, my));
    // Clicking off the hull drops the selection — the counterpart to
    // "a live selection turns clicks into orders", and the way you get
    // back to picking an individual crew member.
    if (!room) {
      if (!(_enemyShip && _enemyShip.rooms.some(r => r.contains(mx, my)))) {
        UI.selectCrewGroup([]);
      }
      return;
    }
    // Boarders still aboard the ENEMY hull can't just walk into a room
    // on OUR ship — they're not physically here. Use RECALL to bring
    // them home first (this used to silently teleport their move
    // target while they stayed registered as enemy crew — the "fly
    // home then re-breach the same door" glitch).
    const homeSel = sel.filter(c => _playerShip.crew.includes(c));
    if (!homeSel.length) {
      if (_enemyShip && sel.some(c => _enemyShip.crew.includes(c))) {
        UI.notify('They’re still aboard the enemy ship — use RECALL.', 'warn');
      }
      return;
    }
    /* ROOM CAPACITY — Ship.roomSpaceFor, and it is per SIDE (update79).
     * The count used to live here, filtered on `alive` alone, so
     * boarders standing in the room ate your places: two intruders in
     * the medbay and you could send one medic to fight them. Three a
     * side now, and the enemy-hull click above asks the same function.
     *
     * AND A CASUALTY CAN BE RELIEVED. If the room is full of your own
     * men, the ones you are sending take the place of the worst-hurt
     * men already there, who are pushed out to make room. Before this,
     * "pull the bleeding gunner out and put a fresh one in" was two
     * orders that could not both be given: the room refused the fresh
     * man while the wounded one was still standing in it. */
    let space = _playerShip.roomSpaceFor(room.id, true, homeSel);
    if (space < homeSel.length) {
      space += _relieveInRoom(room, homeSel, homeSel.length - space);
    }
    if (space === 0) {
      UI.notify(`Module full (max ${Ship.ROOM_SLOTS} crew)`, 'warn');
      return;
    }
    const movers = homeSel.slice(0, space);
    if (movers.length < homeSel.length) {
      UI.notify(`Module full — only ${movers.length} sent (max ${Ship.ROOM_SLOTS})`, 'warn');
    }
    // FTL: sent crew STAY — home follows the order; spread them out
    const breach = _playerShip.breaches.getBreachesInRoom(room.id)[0];
    const needsRepair = room.system && room.system.damagedLevels > 0;
    /* Slot 0 is the CONSOLE, slot 1 the left of it, slot 2 the right.
     *
     * The spots are handed out by Ship.allocStationSlots, which looks at
     * which spots are actually HELD — by men standing on them and by men
     * walking to them — instead of counting heads. Counting heads was
     * wrong twice over: the man already in the room might himself be
     * standing on the left flank (so "one head, you take slot 1" put the
     * newcomer inside him), and three movers sent together all measured
     * the room before any of them had moved, so they stacked. */
    const picks = _playerShip.allocStationSlots(room, movers);
    movers.forEach((m, i) => {
      /* ── A CAT TAKES THE ORDER, NOT THE JOB (update83) ─────
       *
       * The same click sends everybody, and until now it sent the cat
       * the same way it sends a mechanic: a station, a posting, and —
       * if the room was shot up — `TASK.REPAIR`. And she DID it.
       * Measured: a cat alone in a damaged engine room pushed the
       * repair meter from 0 to 0.43 in three seconds. An animal was
       * doing a trade.
       *
       * She still goes where you point. What she does not get is a
       * post to stand at and a job to do when she arrives, because
       * neither is a thing a cat has. `_ordered` is what makes the
       * order STICK — see `Ship.petTick`, where the flag has been read
       * since update45 and, until this package, never written. */
      if (m.isPet) {
        m._ordered = true;
        m.moveToOnShip(_playerShip, room.cx,
                       _playerShip.floorWalkY(room.floor, room.cy));
        /* …AND OUT OF A FIGHT, THE SAME AS A MAN (update262, jj 26.11: „kota można zaznaczyć i dać do innego modułu podczas walki —
           jak zaczął walczyć, to zginął, nie mogłem go wycofać"). The disengage flag was set below, after her early return. */
        if (m.roomId !== room.id) m._disengage = { from: m.roomId };
        return;
      }
      const [tx, ty] = _playerShip.stationSlot(room, picks[i]);
      _salvageOff(m);                                        // …and off the wreckage, while he is still aboard (update395)
      m.homeRoomId = room.id;
      m.moveToOnShip(_playerShip, tx, ty);
      /* an order to another room breaks him out of a fight (update194, jj: "może uciekać od walki") */
      if (m.roomId !== room.id) m._disengage = { from: m.roomId };
      // Sending crew INTO a damaged or holed room is an explicit repair
      // order — don't rely on the idle auto-task noticing after arrival
      // (a fire, a passing order or a re-route could eat it first).
      if (breach)           m.assignTask(TASK.BREACH, breach);
      else if (needsRepair) m.assignTask(TASK.REPAIR, room.id);
    });
    if (breach)           UI.notify('Sealing hull breach…', 'info');
    else if (needsRepair) UI.notify(`Repairing ${room.system.label}…`, 'info');
  }

  /** Selection visuals: rings under selected crew + drag rectangle */
  function _drawCrewSelection(ctx) {
    if (!_playerShip) return;
    /* HIS OWN OUTLINE (update374): a flat shadow, an oval, an egg at the boots — jj wanted none of them: the line runs
       along the edge of his body (CrewMember.drawOutline). The CLICK target stays _hitsCrew's, body-sized. */
    UI.getSelectedCrewAll().forEach(c => { c.drawOutline?.(ctx); });
    if (_dragActive && _dragStart) {
      const { x: mx, y: my } = _worldMouse();
      ctx.fillStyle   = 'rgba(26,140,255,0.12)';
      ctx.strokeStyle = '#4db8ff';
      ctx.lineWidth   = 1;
      const x = Math.min(_dragStart.x, mx), y = Math.min(_dragStart.y, my);
      const w = Math.abs(mx - _dragStart.x), h = Math.abs(my - _dragStart.y);
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x + 0.5, y + 0.5, w, h);
    }
  }

  /** Open or close EVERY door at once — interior AND airlocks.
   *  Opening all with airlocks vents the ship, so warn loudly. */
  function _setAllDoors(open) {
    if (!_playerShip) return;
    const key = open ? 'doorsOpen' : 'doorsClose';
    if (_orderRefused(key)) return;
    let moved = 0;
    _playerShip.doors.forEach(d => {
      // Set the LATCH, not the panel — `open` is now derived from the
      // slide animation, so writing it directly would just be undone.
      const want = open ? 'open' : 'closed';
      if (d.mode !== want) { d.mode = want; d._tempT = 0; moved++; }
    });
    Audio.sfx.uiClick();
    /* OPEN ALL / CLOSE ALL were silent (update42): they wrote d.mode
       by hand instead of going through Door.toggle(), so the one place
       doorMove() is played was bypassed and the whole ship's doors
       cycled without a sound. */
    if (moved) Audio.sfx.doorMove?.(open);
    // Nothing moved, nothing paid (update98).
    if (!moved) {
      UI.notify(open ? 'Every door is already open.' : 'Every door is already closed.', 'info');
      return;
    }
    _payOrder(key);
    UI.notify(open ? 'ALL doors open — the air is going out!' : 'All doors CLOSED',
              open ? 'warn' : 'info');
  }

  /** PHYSICAL boarding: the selected crew WALK to your airlock,
   *  step outside, drift slowly across the void to the enemy's
   *  airlock, SMASH its door open (takes a while), then storm in.
   *  Non-Pegasus crew suffocate the whole way. */
  /* THE LAST BEACON OF ACT I (update301, chapter 9 `finale`): in the chapter's last sector the exit beacon is a field
     of dead hulls that read perfect — the event (Story.finaleEvent) instead of the jump out. Once. */
  function _storyFinale() {
    const ch = typeof Story !== 'undefined' ? Story.current() : null;
    if (!ch?.finale) return false;
    const run = Save.getRun?.();
    const final = run?.finalSector ?? MISSIONS[run?.mission]?.sectors ?? 1;
    if (!run || run.storyFinaleDone || (run.sector ?? 1) < final) return false;
    _event = Story.finaleEvent();
    STATE = 'event'; _beginFade();
    _storyScene = typeof StoryView !== 'undefined' ? { t: 0 } : null;     // the field of them first (update302)
    return true;
  }
  /* A CHAPTER IS A MISSION (update322, js/story.js STAGES): SOMETHING ON THE WAY — after the third jump of its sector, the
     first quiet node (nothing booked on it: no port, prison, secret, poster, beacon) is somebody calling instead of what
     was there. Once a run. */
  const STORY_BEAT = { COL: 3, KINDS: ['empty', 'event', 'nebula', 'asteroids', 'combat'] };
  function _storyBeat(node) {
    const ch = typeof Story !== 'undefined' ? Story.current() : null;
    if (!ch?.beat || !node) return false;
    const run = Save.getRun?.();
    if (!run || run.storyBeatDone || (run.sector ?? 1) !== (ch.beat.sector ?? 1)) return false;
    if ((node.col ?? 0) < STORY_BEAT.COL || !STORY_BEAT.KINDS.includes(node.type) || node.wantedId || node.secret) return false;
    Save.updateRun({ storyBeatDone: true });
    _event = Story.beatEvent(ch);
    STATE = 'event'; _beginFade();
    return true;
  }
  /* …AND A PLACE TO GET TO: the beacon at the end of the goal's sector is somebody's (map.js `_storyGoalHere` named it);
     jumping to it is the arrival — the keeper, the answer, and then the way on (`_storyFinishPending`). Once. */
  function _storyGoal() {
    const ch = typeof Story !== 'undefined' ? Story.current() : null;
    if (!ch?.goal) return false;
    const run = Save.getRun?.();
    if (!run || run.storyGoal || (run.sector ?? 1) !== Story.goalSector(ch, run)) return false;
    _event = Story.arrivalEvent(ch);
    STATE = 'event'; _beginFade();
    return true;
  }
  /* WHAT A STORY ANSWER PAYS (update322): never as cards — what the person gives is what it is. */
  function _storyPay(pay) {
    if (!pay) return;
    const run = Save.getRun?.();
    if (pay.scrap && run) {
      Save.updateRun({ scrap: Math.max(0, (run.scrap ?? 0) + pay.scrap) });
      UI.notify(`${pay.scrap > 0 ? '+' : '−'}${Math.abs(pay.scrap)} CC`, pay.scrap > 0 ? 'good' : 'warn');
    }
    if (pay.tankFuel) {
      const r = _tankFuel(pay.tankFuel);
      UI.notify(`+${_he2L(r.loaded)} L of He2 into the tank` + (r.spilled ? ` — ${_he2L(r.spilled)} L would not fit` : ''), 'good');
    }
    if (pay.tankAir && _playerShip && typeof Tanks !== 'undefined') {
      const got = Math.round(Tanks.add(_playerShip, 'air', pay.tankAir));
      UI.notify(got > 0 ? `+${got} L of air into the tank` : 'The air tank is full already.', got > 0 ? 'good' : 'info');
    }
    if (pay.hull && _playerShip) {
      const before = _playerShip.hull;
      _playerShip.hull = Math.min(_playerShip.hullMax, _playerShip.hull + pay.hull);
      const got = Math.round(_playerShip.hull - before);
      UI.notify(got > 0 ? `Hull +${got}` : 'The hull is whole already.', got > 0 ? 'good' : 'info');
    }
    (pay.cargo ?? []).forEach(([key, n = 1]) => {
      const def = CARGO_ITEMS[key];
      if (!def || !_playerShip?.cargo) return;
      let got = 0;
      if (def.stackMax > 1 && _playerShip.cargo.addStack) got = n - _playerShip.cargo.addStack(key, n);
      else for (let i = 0; i < n; i++) if (_playerShip.cargo.add(key)) got++;
      UI.notify(got > 0 ? `${def.label}${got > 1 ? ` ×${got}` : ''} — into the hold` : `${def.label} — no room in the hold`, got > 0 ? 'good' : 'warn');
    });
    _saveShip();
  }

  /* THE LAST BEACON, PLAYED (update302): the scene runs its length, or a click cuts it short; then the window. */
  function _updateStoryScene(dt) {
    if (!_storyScene) return;
    _storyScene.t += dt;
    const S = StoryView.SCENE;
    const press = Input.mouse.leftPressed || Input.isPressed('Space') || Input.isPressed('Enter') || Input.isPressed('Escape');
    if (_storyScene.t >= S.LEN || (press && _storyScene.t > S.SKIP)) { _storyScene = null; Input.mouse.leftPressed = false; }
  }
  /* MEI'S SEAL (update301, chapter 7 `record`): on the flying commander's board where a cell takes it and it works,
     else in the hold; its recipe heard either way. Once a run. Returns 'board' | 'hold' | null. */
  function _storyRecord() {
    const ch = typeof Story !== 'undefined' ? Story.current() : null;
    const run = Save.getRun?.();
    if (!ch?.record || !run || run.storyRecord || typeof Chips === 'undefined' || !_playerShip) return null;
    Save.updateRun({ storyRecord: true });
    const key = Chips.recordItemKey ? Chips.recordItemKey(ch.record) : ch.record;
    const def = CARGO_ITEMS[key];
    if (!def) return null;
    let where = null;
    if (_commander) {
      _commander.heard = [...new Set([...(Array.isArray(_commander.heard) ? _commander.heard : []), ch.record])];
      const g = Chips.board(_commander), it = new CargoItem(key);
      for (let y = 0; g && y < g.rows && !where; y++) for (let x = 0; x < g.cols && !where; x++) {
        if (!g.fits(it, x, y)) continue;
        g.place(it, x, y);
        if (Chips.itemLevel(_commander, it) > 0) { Chips.commit(_commander, g); where = 'board'; }
        else g.remove(it);
      }
      Base.saveCommander?.(_commander);
    }
    if (!where && _playerShip.cargo?.add(key)) where = 'hold';
    UI.notify(`Mei: \u201CA seal \u2014 ${Chips.RECORDS?.[ch.record]?.label ?? def.label}. ${where === 'board' ? `It is on ${_commander?.name ?? 'your commander'}'s board` : where === 'hold' ? 'It is in your hold — put it on his board at home' : 'No room for it, I am sorry'}; the recipe is in your Book.\u201D`, where ? 'good' : 'warn');
    return where;
  }

  /* CHAPTER 5 PROMISES THEM (update300, js/story.js `boarders`): once in the chapter, when the first enemy's hull
     is down to STORY_BOARD.HULL, up to STORY_BOARD.MEN of them come across for our airlock — the same party the
     refused-surrender storm sends. They always leave somebody aboard. Returns the party, or null. */
  const STORY_BOARD = { HULL: 0.7, MEN: 2 };
  function _storyBoarders() {
    const ch = typeof Story !== 'undefined' ? Story.current() : null;
    if (!ch?.boarders || _enemyParty || _wreckMode || !_enemyShip || _enemyShip.destroyed || !_playerShip) return null;
    if (!CombatManager.isActive?.()) return null;
    const run = Save.getRun?.();
    if (!run || run.storyBoarded || _enemyShip.hull > _enemyShip.hullMax * STORY_BOARD.HULL) return null;
    const alive = _enemyShip.crew.filter(c => c.alive && !c.isPet && !c.isPrisoner);
    const send = Math.min(STORY_BOARD.MEN, Ship.ROOM_SLOTS, alive.length - 1);
    if (send <= 0) return null;
    Save.updateRun({ storyBoarded: true });
    const troops = alive.slice(-send);
    troops.forEach(c => { c._waypoints = []; c.task = TASK.IDLE; });
    _enemyParty = _makeParty(_enemyShip, _playerShip, troops);
    if (_enemyParty) UI.notify('⚠ Their assault team is heading for their airlock — meet them at ours. Harold said they would.', 'alert');
    return _enemyParty;
  }

  function _launchBoarders() {
    if (_boardingParty) return;
    /* NOT YET (update300, js/story.js 'boarding'): a new game goes across in chapter 5. A wreck is the event's own
       business — it can always be walked. */
    if (!_wreckMode && typeof Story !== 'undefined' && !Story.on('boarding')) {
      UI.notify(`Nobody aboard has gone across a hull yet — Harold teaches it: ${Story.kick?.(Story.teacher('boarding')) ?? 'ACT I · CHAPTER 6'}, BOARDING.`, 'warn');   // by its number (update315)
      _pressConsumed = true;
      return;
    }
    /* ── THERE HAS TO BE SOMETHING TO BOARD (update69) ─────────
     *
     * The player pressed BOARD after the fight was over — the enemy
     * hull was a wreck and her crew were dead — and the game played
     * the whole animation into nothing: "udał że otwiera drzwi hak i
     * zniknął przepadł". The man walked out of the airlock towards a
     * ship that no longer takes boarders and never came home, because
     * the only thing that brings boarders back is the end of a fight
     * that had already ended.
     *
     * A silent `return` was the old guard and it is what let this
     * through: `_enemyShip` still points at the hulk. The question is
     * not "is there a record" but "is there a hull over there worth
     * walking to" — and when there is not, the order is refused OUT
     * LOUD, like every other order on this ship.
     */
    const gone = !_enemyShip || _enemyShip.destroyed || _enemyShip.hull <= 0;
    if (gone) {
      UI.notify('Nothing to board — there is no hull left over there.', 'warn');
      _pressConsumed = true;
      return;
    }
    if (!CombatManager.isActive() &&
        CombatManager.state !== COMBAT_STATE.RETREATING && !_wreckMode) {
      UI.notify('The fight is over — nobody is going across now.', 'warn');
      _pressConsumed = true;
      return;
    }
    if (_orderRefused('board')) {
      _pressConsumed = true;
      /* …AND HOW TO LEAVE HER (update289, autoplay: a hulk nobody could be sent into, the bot pressing BOARD for
         minutes): once per wreck, the way out. */
      if (_wreckMode && !_wreckBoardHint) { _wreckBoardHint = true; UI.notify('Nobody can be sent across her — CAST OFF (R) leaves the hulk.', 'info'); }
      return;
    }
    // Only crew still aboard OUR ship can be sent — boarders already on
    // the enemy hull are handled by RECALL instead (see _recallBoarders).
    const sel = UI.getSelectedCrewAll()
      .filter(c => c.alive && _playerShip.crew.includes(c)).slice(0, Ship.ROOM_SLOTS);
    if (!sel.length) { UI.notify('Select crew to board with.', 'warn'); return; }
    const party = _makeParty(_playerShip, _enemyShip, sel);
    if (!party) { UI.notify('No airlock route to the enemy!', 'warn'); return; }
    _payOrder('board');
    _boardingParty = party;
    // The selection SURVIVES the launch. Boarders stay yours: they are
    // still drawn with their rings, still listed on the roster, and are
    // still the crew you are giving orders to the moment they land.
    // Dropping it here meant you had to re-select everybody on the
    // enemy hull before you could tell them anything.
    _pressConsumed = true;
    Audio.sfx.uiClick();
    UI.notify(`⚔ Boarding action — crew heading for the airlock`, 'warn');

    /* AND SOMEBODY OVER THERE GIVES AN ORDER (update55).
       A commander on the other bridge does what the player would do
       with the same button: he shuts the ship. It costs our party the
       four seconds at the lock that an open hatch would have saved, so
       an enemy WITH a commander is measurably harder to board than one
       without — which is the whole point of them having one.
       Once per boarding action, and only while he is alive to give it:
       `Commander.enemy()` is the same record the badge reads. */
    if (typeof Commander !== 'undefined' && Commander.enemy?.() && !_enemySealed) {
      _enemySealed = true;
      let moved = 0;
      _enemyShip.doors.forEach(d => {
        if (d.mode !== 'closed') { d.mode = 'closed'; d._tempT = 0; moved++; }
      });
      if (moved) {
        UI.notify('Their commander is sealing the ship — CLOSE ALL DOORS.', 'warn');
      }
    }
  }

  /** Bring boarders HOME: selected crew currently aboard the enemy hull
   *  fly back through their own (already-breached) airlock, cycle open
   *  our OWN airlock (quick, not smashed), and rejoin the roster. */
  function _recallBoarders() {
    _pressConsumed = true;
    if (!_enemyShip || !_playerShip || _boardingParty) return;
    /* RECALL is an order like BOARD (update98): a commander, and one
       knowledge. It used to be the only order with no chair check. */
    if (_orderRefused('recall')) return;
    const sel = UI.getSelectedCrewAll()
      .filter(c => c.alive && c.isPlayer && _enemyShip.crew.includes(c)).slice(0, Ship.ROOM_SLOTS);
    if (!sel.length) { UI.notify('Select boarders on the enemy ship to recall.', 'warn'); return; }
    const party = _makeParty(_enemyShip, _playerShip, sel, { recall: true });
    if (!party) { UI.notify('No airlock route home!', 'warn'); return; }
    _payOrder('recall');
    _boardingParty = party;
    Audio.sfx.uiClick();
    UI.notify('⚓ Boarding party pulling back to the ship', 'warn');
  }

  /** Build a party: members first WALK to fromShip's facing airlock,
   *  then fly to toShip's facing airlock, break it, and enter.
   *  opts.recall marks a RETURN trip home: the destination airlock is
   *  the party's OWN, so it's just cycled open (quick, no permanent
   *  breach) instead of smashed in. */
  /* THE SHORTEST WAY ACROSS (update215, jj 6.11: "abordaż i przeszukiwanie wraków: najkrótsza droga,
     nie zawsze jednym wyjściem"). The airlocks a hull has on the side that faces the other one — one on
     each deck — are all ways out; each man takes the one that makes HIS trip shortest (the walk to it,
     a deck counted heavy for the lift, and the flight from it), and the party makes for the hatch of
     theirs that makes the whole party's trips shortest. A man on the lower deck goes out the lower
     deck's airlock; nobody climbs a deck to share a door any more. */
  const AIRLOCK_SIDE = 40;          // how far from the outermost a hatch still counts as on that side
  const DECK_WALK = 3;              // a pixel up or down a deck costs this many along it (the lift)
  function _sideLocks(ship, towardRight) {
    const L = (ship?.doors ?? []).filter(d => d && d.isAirlock);
    if (!L.length) return [];
    /* IN 3D THERE ARE ENGINES AT HER STERN (update399, jj 29.12 06:32): out and in by the bow, whoever goes which way. The
       two decks end at different places there, so every hatch counts, not only the outermost. */
    if (typeof Iso !== 'undefined' && Iso.on() && Iso.has(ship)) return L.filter(d => (d.outward ?? 1) > 0);
    const edge = towardRight ? Math.max(...L.map(d => d.x)) : Math.min(...L.map(d => d.x));
    return L.filter(d => Math.abs(d.x - edge) <= AIRLOCK_SIDE);
  }
  const _walkTo = (c, d) => Math.abs((c?.x ?? d.x) - d.x) + Math.abs((c?.y ?? d.y) - d.y) * DECK_WALK;
  const _flyTo = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const _foesBy = (ship, d, c) => ship.crew.filter(k => k.alive && !k.down && !k.isPrisoner && k.isPlayer !== c.isPlayer && k.roomId === d.roomA && k.roomId !== c.roomId).length;
  /** { exits: one per man, entry, cost } — or null when either hull has no hatch on that side. */
  function _airlockRoute(fromShip, toShip, crewList) {
    const right = fromShip.worldX < toShip.worldX;
    const exits = _sideLocks(fromShip, right), entries = _sideLocks(toShip, !right);
    if (!exits.length || !entries.length) return null;
    let best = null;
    for (const E of entries) {
      const pick = crewList.map(c => exits.reduce((m, X) => {
        const k = _walkTo(c, X) + _flyTo(X, E);
        /* in 3D he flies fast outside: the walk decides, and no hatch behind a man who would stop him (update399) */
        if (typeof Iso !== 'undefined' && Iso.on()) { const q = _walkTo(c, X) + 0.2 * _flyTo(X, E) + 700 * _foesBy(fromShip, X, c); return !m || q < m.k ? { X, k: q } : m; }
        return !m || k < m.k ? { X, k } : m;
      }, null));
      const cost = pick.reduce((sum, q) => sum + q.k, 0);
      if (!best || cost < best.cost - 0.01) best = { entry: E, exits: pick.map(q => q.X), cost };
    }
    return best;
  }

  function _makeParty(fromShip, toShip, crewList, opts = {}) {
    const recall = !!opts.recall;
    const facingRight = fromShip.worldX < toShip.worldX;
    /* a docked hulk: the sleeve's two locks, whoever goes which way (update324) */
    const sl = fromShip._sleeve || toShip._sleeve;
    const route = sl ? { exits: crewList.map(() => fromShip._sleeve ? sl.hers : sl.ours), entry: fromShip._sleeve ? sl.ours : sl.hers }
                     : _airlockRoute(fromShip, toShip, crewList);
    if (!route) return null;
    const exitDoor = route.exits[0], entryDoor = route.entry;
    const entryRoom = toShip.getRoomById(entryDoor.roomA) ?? toShip.rooms[0];
    crewList.forEach((c, i) => {
      const exit = route.exits[i] ?? exitDoor;
      // Step out of any elevator cabin BEFORE mustering: a boarder who
      // left the ship still flagged as a passenger came home unable to
      // ride, and blocked the shaft for everyone else.
      fromShip.elevators?.release?.(c);
      toShip.elevators?.release?.(c);
      c._waypoints = []; c.task = TASK.IDLE; c.carrying = null;
      c.moveToOnShip(fromShip, exit.x + (facingRight ? -10 : 10), exit.y);
      if (typeof Iso !== 'undefined' && Iso.on()) c.moveToOnShip(fromShip, exit.x - 10, exit.y);      // every hatch is on her right end
    });
    return {
      fromShip, toShip, exitDoor, entryDoor, entryRoom, facingRight, recall, sleeve: !!sl,
      sleeveY: sl ? _sleeveFeet() : null,             // the sleeve's floor: they walk on it, inside it (update333)
      members: crewList.map((c, i) => ({ c, phase: 'muster', x: c.x, y: c.y, exit: route.exits[i] ?? exitDoor })),
      breachT: 0, breachNeed: recall ? 1.5 : 4.0, doorBroken: false, t: 0, _sparkT: 0,
    };
  }

  /** One tick of a boarding party (works for BOTH directions). */
  function _updateParty(party, dt) {
    party.t += dt;
    const speed = party.sleeve ? 70 : 85;   // px/s — far slower than any projectile; a walk through a sleeve (update324)
    const doorSlot = { x: party.entryDoor.x + (party.facingRight ? -16 : 16),
                      y: (party.sleeve && party.sleeveY != null) ? party.sleeveY : party.entryDoor.y };   // a sleeve is walked, feet on its floor (update333)

    const _i3 = typeof Iso !== 'undefined' && Iso.on() && !party.sleeve;
    party.members.forEach(m => {
      const c = m.c;
      if (m.phase === 'muster') {
        // Walking to our own airlock (still a normal crew member)
        m.x = c.x; m.y = c.y;
        const X = m.exit ?? party.exitDoor;                         // his own way out (update215)
        const near = Utils.dist(c.x, c.y, X.x, X.y) < 24;
        if (_i3) {                                                     // the whole length of her, and a lift (update399)
          const last = c._waypoints?.[c._waypoints.length - 1]; m.retry = (m.retry ?? 0) - dt;
          if (!near && !c._ridingShaft && !(c._stunT > 0) && !(last && Math.abs(last.x - (X.x - 10)) < 2) && m.retry <= 0) { m.retry = 0.35; c.task = TASK.IDLE; c.moveToOnShip(party.fromShip, X.x - 10, X.y); }      // nobody calls him back to his post on the way
          if (Utils.dist(c.x, c.y, X.x, X.y) < 78) X._isoPass = Iso.now() + 1.5;      // the hatch is as thick as her side: it opens before him
          if (!near && party.t < 34) return;
        }
        if (near || party.t > 9) {
          if (!near && party.t > 9) { m.phase = 'cancelled'; return; }
          party.fromShip.crew = party.fromShip.crew.filter(k => k !== c);
          c._waypoints = []; c.task = TASK.IDLE; c.roomId = null;
          m.phase = 'fly';
          m.x = c.x = X.x; m.y = c.y = (party.sleeve && party.sleeveY != null) ? party.sleeveY : X.y;   // on the sleeve's floor (update333)
          if (_i3) { m.phase = 'glide'; Iso.depart(m, party.fromShip, X, party.toShip, party.entryDoor, party.members.indexOf(m)); }
          Audio.sfx.uiClick();
        }
        return;
      }
      if (m.phase === 'cancelled' || m.phase === 'inside') return;

      // The void: no air out here for anyone but Pegasus — a sleeve holds its air (update324)
      if (_i3 && (m.airT = (m.airT ?? 0) + dt) < (SUIT_AIR.TANK[c.race] ?? SUIT_AIR.TANK._default ?? 8)) { /* on his own tank, as a man out in the wreckage (update399) */ }
      else
      if (!party.sleeve && c.race !== 'pegasus' && !c.isRobot && !c.down) c.takeDamage(2.2 * dt, 'suffocation');   // no lungs (update291)
      if (c.dead || c.down) {
        /* LOST IN THE VOID MEANS DEAD (update40).
           He was already spliced out of his ship's crew when he cast
           off, so a man who merely went DOWN out here (the 35% roll)
           ended up on nobody's roster: not drawn, not counted, never
           banked at the base and — because he was not `dead` — never
           given a headstone either. He just stopped existing. There is
           no stretcher in vacuum: finish it, and bury him. */
        if (!c.dead) c.killOutright('the void');
        m.phase = 'cancelled';
        UI.notify(`${c.name} was lost in the void…`, 'alert');
        return;
      }

      /* ACROSS IN 3D (update399): out of her bow, in an arc along the near side of the two hulls, to the other's bow; the lock is cut
         there; then through it and into the room. */
      if (m.phase === 'glide' && Iso.glide(m, dt)) m.phase = 'wait';
      if (_i3 && m.phase === 'wait' && party.doorBroken && !m.through) {
        party.entryDoor._isoPass = Iso.now() + 1.6; m.inT = (m.inT ?? 0.7 + 0.35 * party.members.indexOf(m)) - dt; m.hidden = m.inT < 0.45; if (m.inT > 0) return; m.through = true;
      }
      if (m.phase === 'fly') {
        const dx = doorSlot.x - m.x, dy = doorSlot.y - m.y;
        const d  = Math.hypot(dx, dy);
        if (Math.abs(dx) > 1) c._facing = dx > 0 ? 1 : -1;   // update127: a recall flies home facing home
        if (d < 6) { m.phase = 'wait'; }
        else {
          m.x += (dx / d) * speed * dt;
          m.y += (dy / d) * speed * dt;
          if (!party.sleeve && Math.random() < 0.3) Particles.emit?.({
            x: m.x - Math.sign(dx) * 10, y: m.y + Utils.randFloat(-3, 3),
            vx: -Math.sign(dx) * 40, vy: 0, ay: 0, color: '#8fd4ff',
            size: 2, sizeEnd: 0, life: 0.35, alpha: 0.7, alphaEnd: 0 });
        }
        c.x = m.x; c.y = m.y;
      }

      if (m.phase === 'wait') {
        c.x = m.x; c.y = m.y + Math.sin(party.t * 5) * 2;
        if (party.doorBroken) {
          // Door's open — climb in
          m.phase = 'inside';
          c.x = party.entryRoom.cx + Utils.randFloat(-16, 16);
          c.y = party.entryRoom.cy + party.entryRoom.h * 0.2;
          c.roomId = party.entryRoom.id;
          c.homeRoomId = party.entryRoom.id;
          c._ordered = false;
          /* …AND STANDS THERE (update287, jj 2.12: „jak wszedłem na wrak… załoganci ruszają nogami w miejscu"): the walk of
             the crossing ended at the hatch. Against a crew he is fighting the next frame; on a hulk there is nobody, and he
             stood in the first room walking on the spot until he was sent somewhere. */
          if (!(c._waypoints?.length)) c._setAnim?.('idle');
          party.toShip.addCrew(c, true);   // keep them in the breached room
          if (_i3) Iso.arrive(party.toShip, c, party.entryDoor);
        }
      }
    });

    /* AN OPEN HATCH IS NOT HACKED (update55).
       Boarders spent the full four seconds cutting a lock that was
       standing open — the hack was unconditional. A hatch that is open
       when they arrive is simply walked through, which is what makes
       the enemy commander's CLOSE ALL below worth issuing: shutting the
       ship IS the defence, and leaving it open is the price of not
       having anyone on the bridge to order it shut. */
    const waiting = party.members.filter(m => m.phase === 'wait').length;
    /* THE SLEEVE'S COLLAR HOLDS HER LOCK OPEN (update324): nothing to crack, and her hatch is not opened to space */
    if (waiting > 0 && !party.doorBroken && party.sleeve) {
      party.doorBroken = true;
      UI.notify(party.toShip.isPlayer ? 'Back through the sleeve — aboard.' : 'Through the sleeve — we are aboard.', 'info');
    }
    if (waiting > 0 && !party.doorBroken &&
        (party.entryDoor.mode === 'open' || party.entryDoor.openness >= 1)) {
      party.doorBroken = true;
      party.entryDoor.openness = 1;
      party.entryDoor.open = true;
      UI.notify(party.toShip.isPlayer
        ? '⚠ THEY WALKED IN THROUGH AN OPEN AIRLOCK!'
        : '⚔ Their airlock stood open — we are aboard.', 'alert');
    }

    // Breaching: everyone waiting at the door hacks at it together
    if (waiting > 0 && !party.doorBroken) {
      party.breachT += dt * Math.min(waiting, 2);   // 2nd pair of hands helps
      party._sparkT += dt;
      if (party._sparkT > 0.25) {
        party._sparkT = 0;
        Particles.emit?.({ x: party.entryDoor.x, y: party.entryDoor.y + Utils.randFloat(-8, 8),
          vx: Utils.randFloat(-50, 50), vy: Utils.randFloat(-40, 10), ay: 60,
          color: '#ffd700', size: 2, sizeEnd: 0, life: 0.5, alpha: 0.9, alphaEnd: 0 });
        Audio.sfx.repair?.();
      }
      if (party.breachT >= party.breachNeed) {
        party.doorBroken = true;
        /* HACKED, NOT SMASHED.
           A boarding party used to set `breached = true` on the hatch,
           which pinned it open for the rest of the RUN — that room then
           vented forever, with no repair task in the game that could
           ever seal it. They crack the lock now: the hatch cycles like
           any other door, stays theirs for the fight, and the hull can
           be closed up again afterwards. */
        const side = party.toShip.isPlayer ? 'enemy' : 'player';
        if (party.recall) party.entryDoor.mode = 'open';
        else party.entryDoor.hackOpen(side, 2.4);
        party.entryDoor.openness = 1;
        party.entryDoor.open = true;
        if (party.recall) {
          // Your own airlock — just cycled open for re-entry, not smashed.
          UI.notify('Boarding party cycling back aboard…', 'good');
        } else {
          Camera.shake?.(4);
          UI.notify(party.toShip.isPlayer
            ? '⚠ ENEMY BOARDERS HACKED OUR AIRLOCK!'
            : '⚔ AIRLOCK HACKED — BOARDERS ARE IN!', 'alert');
          Audio.sfx.bossWarning?.();
        }
      }
    }

    party.members = party.members.filter(m =>
      m.phase !== 'cancelled' && m.phase !== 'inside');
    return party.members.length === 0;   // true → party done
  }

  /* ══ SALVAGE — CUTTING THE WRECKAGE OPEN (update93b) ══════════
   *
   * The player's idea, 02.10: "po zniszczeniu statku wroga nie otwiera
   * się cargo, a pojawiają się szczątki, które trzeba przeszukać albo
   * skrzynie załogantem — załogant wylatuje na zewnątrz, lutuje,
   * otwiera się cargo i przerzucasz, co jest, i wracasz do statku; jak
   * więcej rzeczy do zlutowania, więcej wypraw".
   *
   * ONLY after a hull is DESTROYED. A crew beaten to the last man still
   * leaves a whole hulk to walk through, and that has its own loot.
   *
   * The pieces, all of them already in the game:
   *   · the man walks to our facing airlock and steps out — the boarding
   *     pod's muster and its speed;
   *   · out there he breathes off his OWN suit (SUIT_AIR — eight seconds
   *     for most, twenty-six for a Pegasus) and only when it is dry does
   *     the void bite, gently (the boarding flight's 2.2 HP/s) — so a man
   *     out to the near crate and back loses a little, and a Pegasus can
   *     take two in one trip and come home whole;
   *   · a crate is a CargoGrid, and opening one is the two-hold loot
   *     screen every wreck already uses.
   *
   * He is OFF the ship while he is out — in no crew list but this one —
   * and a ship that jumps leaves him there. So does a crew with an
   * empty roster: he is counted, he is on the roster down the left,
   * and he can be clicked out in the black to be sent on to the next.
   */
  const SALVAGE = {
    SPEED:        85,     // px/s — the boarding pod's
    CUT_SECONDS:  2.5,    // the player: "2–3 s"
    VOID_DPS:     2.2,    // once the suit is dry — the boarding flight's void
    EMPTY_CHANCE: 0.2,    // "niektóre skrzynie mogą być puste"
    MAX_CRATES:   4,
    HATCH_HOLD:   0.8,    // s the hatch is held open for him (update138)
    /* HER MEDICINE CHEST MOSTLY BURNS WITH HER (update97). jj: medicine
       turned up too often and in too great a quantity — every hull blown
       up spilled its whole chest, two to four full boxes. Now half the
       time one box survives, with a few doses in it. */
    MED_SURVIVE:  0.5,
    MED_DOSES:    [1, 3],
  };
  /* The wreckage lives on CombatManager (`.salvage`) — it is the fight's
     aftermath, and it is what a test or a debugging eye can reach. */
  // { crates: [], men: [] } — only in a won fight over a destroyed hull.
  // ONE place: CombatManager.salvage, which `begin()` clears with the rest of a fight.
  function _setSalvage(v) {
    CombatManager.salvage = v;
    return v;
  }
  let _leaveWarnT = 0;      // seconds a "they will be left behind" warning stays armed

  /** How much of a ship she was: the bigger, the more crates and the better
   *  what is in them. Hull, a second gun, a commander aboard. */
  function _salvageClass(e) {
    if (!e) return 0;
    const guns = (e.weapons ?? []).filter(Boolean).length;
    return Math.min(3, Math.floor((e.hullMax ?? 12) / 10)) + (guns >= 2 ? 1 : 0) + (e.commander ? 1 : 0);
  }

  /** Will this win leave crates in the void? The same test `_spawnSalvage`
   *  opens with — a destroyed hull, not a boss, not a derelict. */
  function _salvageWillSpawn() {
    const e = _enemyShip;
    // A hold already searched leaves no crates (update105): one door or the other.
    return !!e && !BossManager.isActive && !e.isDerelict && !e._searched && (e.destroyed || e.hull <= 0);
  }

  /* SCATTERED, NOT IN A ROW (update107, jj). The crates sat in a neat
     line through the middle of the hull. A blast throws them: anywhere in
     a field a good way wider and taller than the wreck, never two on top
     of each other, and never under the HUD at the top or the bar below. */
  const SALVAGE_SPREAD = { padX: 0.25, padY: 0.6, minGap: 110, top: 120, bottom: 455, side: 24 };   // bottom: above the log window; minGap a container's length apart (update353, was 70)
  function _salvageSpot(b, taken) {
    const S = SALVAGE_SPREAD, W = Renderer.getWidth?.() ?? 1280;
    const at = typeof Lens !== 'undefined' && STATE === 'combat' ? Lens.at : (x, y) => ({ x, y });      // the edges are the screen's, the crates the world's (update391)
    const lo = at(S.side, S.top), hi = at(W - S.side, S.bottom);
    const x0 = Math.max(lo.x, b.x - b.w * S.padX), x1 = Math.min(hi.x, b.x + b.w * (1 + S.padX));
    const y0 = Math.max(lo.y, b.y - b.h * S.padY), y1 = Math.min(hi.y, b.y + b.h * (1 + S.padY));
    let best = null, bestD = -1;
    for (let k = 0; k < 24; k++) {
      const p = { x: Utils.randFloat(x0, x1), y: Utils.randFloat(y0, y1) };
      const d = taken.length ? Math.min(...taken.map(t => Math.hypot(t.x - p.x, t.y - p.y))) : Infinity;
      if (d >= S.minGap) return p;
      if (d > bestD) { bestD = d; best = p; }
    }
    return best;
  }

  function _spawnSalvage() {
    const e = _enemyShip;
    if (!e || BossManager.isActive || e.isDerelict || e._searched) return null;
    const sector = Save.getRun()?.sector ?? 1;
    const big = _salvageClass(e);
    const n = Utils.clamp(Utils.randIn(1, 1 + big), 1, SALVAGE.MAX_CRATES);
    const b = e.roomBounds ? e.roomBounds() : { x: e.worldX, y: e.worldY, w: 300, h: 160 };
    const crates = [], school = !!CombatManager.school;
    for (let i = 0; i < n; i++) {
      const empty = Math.random() < SALVAGE.EMPTY_CHANCE && !(school && i === 0);
      const grid = empty ? null : makeWreckGrid(sector + Math.floor(big / 2), {
        cols: 3, rows: 3, tries: Utils.randIn(1, 2 + big), noTablet: true,
      });
      crates.push({
        id: `sc${i}`, ..._salvageSpot(b, crates),
        grid, state: 'sealed', cutT: 0, by: null, phase: Utils.randFloat(0, 6),
      });
    }
    /* A TABLET, SOMETIMES (update99, jj 06.10) — once per hull, not once
       per crate, at the REAL sector's level (1 → I, 2 → I-II, 3 → III). */
    if (typeof Chips !== 'undefined' && (typeof Story === 'undefined' || Story.on('tablets')) && Math.random() < Chips.DROP.salvage) {   // their chapter (update314)
      const full = crates.filter(c => c.grid);
      const key = Chips.rollDrop(sector);
      const home = full.find(c => c.grid.add(key));
      if (!home) {
        const k = crates.find(c => !c.grid) ?? crates[0];
        k.grid = k.grid ?? new CargoGrid(3, 3);
        k.grid.add(key);
      }
    }
    /* A RECORD IN THE WRECKAGE, RARELY (update184) — once per hull, like
       the tablet; into a crate that holds something, or a new one. */
    if (typeof Chips !== 'undefined' && Chips.rollRecord && (typeof Story === 'undefined' || Story.on('records')) && Math.random() < Chips.RECORD_DROP.salvage) {   // their chapter (update314)
      const key = Chips.rollRecord(Chips.recordsOwned(_commander));
      const home = crates.filter(c => c.grid).find(c => c.grid.add(key));
      if (!home) {
        const k = crates.find(c => !c.grid) ?? crates[0];
        k.grid = k.grid ?? new CargoGrid(3, 3);
        k.grid.add(key);
      }
    }
    /* WHAT SHE WAS CARRYING DRIFTS OUT TOO, into crates that hold
       something already (an empty one stays empty) — all of it but the
       medicine chest, which mostly goes up with her (update97). */
    const items = e.cargo?.items ?? [];
    items.filter(it => it.def?.kind !== 'heal').forEach(it => {
      const full = crates.filter(c => c.grid);
      if (!full.length) return;
      Utils.pick(full).grid.add(it.defKey, it.meta ?? null, it.qty ?? null);
    });
    const doses = items.filter(it => it.def?.kind === 'heal').reduce((a, it) => a + (it.qty ?? 1), 0);
    if (doses > 0 && Math.random() < SALVAGE.MED_SURVIVE) {
      const full = crates.filter(c => c.grid);
      if (full.length) {
        Utils.pick(full).grid.add('medkit', null,
          Math.min(doses, Utils.randIn(SALVAGE.MED_DOSES[0], SALVAGE.MED_DOSES[1])));
      }
    }
    /* HER GUN IS IN THE WRECKAGE, NOT ON OUR MOUNT (update97). jj: the
       gun used to bolt itself onto our ship the moment she blew. Now
       everything a destroyed hull gives is in the crates, the gun too —
       somebody has to go out and cut it free. `_onWin` leaves it alone
       when there is wreckage to put it in. */
    const gun = CombatManager.weaponDrop;
    if (gun) {
      CombatManager.weaponDrop = null;
      const box = (typeof cargoCrateForWeapon === 'function') ? cargoCrateForWeapon(gun) : null;
      let placed = false;
      if (box) {
        for (const k of Utils.shuffle ? Utils.shuffle(crates.slice()) : crates) {
          if (k.grid && k.grid.add(box, gun)) { placed = true; break; }
        }
        if (!placed) {
          const k = crates.find(c => !c.grid) ?? crates[0];
          k.grid = k.grid ?? new CargoGrid(3, 3);
          if (!k.grid.add(box, gun)) {
            const grid = new CargoGrid(3, 3);
            grid.add(box, gun);
            crates.push({ ...k, id: `sc${crates.length}`, ..._salvageSpot(e.roomBounds ? e.roomBounds() : { x: e.worldX, y: e.worldY, w: 300, h: 160 }, crates), grid, phase: 0 });
          }
        }
      }
    }
    /* THEIR DEAD, DRIFTING (update187, jj 31.10: "pojawiają się nieraz ciała
       załogantów, je można też przeszukać i znaleźć broń"). Each of theirs
       who went down with her, half the time, at most two — searched like a
       crate, quicker; his weapon is in his pockets if he carried one. */
    const dead = (e.crew ?? []).filter(c => c && !c.isPet && !c.isPlayer && !c.isPrisoner);
    let nb = 0;
    /* …AND OURS WHO FELL OVER THERE, ALWAYS (update279, jj 30.11: „zginął mi załogant z bronią, przeszukałem go, a
       broni nie było"): a man of ours killed on their deck went down with her hull — and his weapon with him; he was
       never among the bodies. Every one of ours drifts out with the wreckage, his weapon in his pockets. */
    const ours = (e.crew ?? []).filter(c => c && c.isPlayer && !c.isPet && c.dead && !c.bagged && !c.ejected);
    for (const c of ours) {
      crates.push({ id: `so${crates.length}`, kind: 'body', who: c, ..._salvageSpot(b, crates), grid: _bodyGrid(c),
                    state: 'sealed', cutT: 0, by: null, phase: Utils.randFloat(0, 6) });
    }
    for (const c of dead) {
      if (nb >= 2 || (Math.random() >= 0.5 && !(school && nb === 0))) continue;       // a school fight always leaves one (update374)
      crates.push({ id: `sb${nb}`, kind: 'body', who: c, ..._salvageSpot(b, crates), grid: _bodyGrid(c),
                    state: 'sealed', cutT: 0, by: null, phase: Utils.randFloat(0, 6) });
      nb++;
    }
    /* TORN PLATES (update187): to fly round on the way to the crates. */
    const W = Renderer.getWidth?.() ?? 1280, S = SALVAGE_SPREAD;
    const box = { x: Math.max(S.side, b.x - b.w * S.padX), y: Math.max(S.top, b.y - b.h * S.padY) };
    box.w = Math.min(W - S.side, b.x + b.w * (1 + S.padX)) - box.x; box.h = Math.min(S.bottom, b.y + b.h * (1 + S.padY)) - box.y;
    const hatch = _salvageHatch();
    /* HER OWN YARD'S WRECK AND CRATES (update330): the pieces and the containers are the house that built her */
    const house = (typeof hullBuilder === 'function' ? hullBuilder(e.layoutKey) : null) ?? 'terra';
    crates.forEach(k => { if (k.kind !== 'body') k.house = house; });
    const debris = Eva.makeDebris(Utils.clamp(EVA.DEBRIS[0] + big, EVA.DEBRIS[0], EVA.DEBRIS[1]), box,
                                  [...crates, ...(hatch ? [{ x: hatch.x + 14, y: hatch.y }] : [])], undefined, house);
    _setSalvage({ crates, men: [], debris, house });
    const nc = crates.filter(k => k.kind !== 'body').length;
    UI.notify(`Wreckage: ${nc} crate${nc > 1 ? 's' : ''} drifting${nb ? ` and ${nb === 1 ? 'a body' : nb + ' bodies'}` : ''} — select a crewman and click one; `
            + 'W/A/S/D or the arrows fly him by hand.', 'good');
    return CombatManager.salvage;
  }

  /** What a dead man carried (update187; ours too, update204): his weapon, in
   *  its crate, if he had one — one of theirs now and then a ration bar too. */
  function _bodyGrid(c) {
    const g = new CargoGrid(3, 2);
    _armBack(c);
    const key = c?.sidearm;
    if (key && typeof CrewArms !== 'undefined' && CrewArms.crateKey) g.add(CrewArms.crateKey(key, c.sidearmRarity ?? 'metal'));
    else if (!c?.isPlayer && !c?._rationSeen && Math.random() < 0.4) g.add('ration_pack', null, 1);
    if (c) c._rationSeen = true;                  // his pockets are gone through once for a bar
    return g;
  }

  /** A dead man's weapon, from the note taken when he fell (update279b), if it has gone off him since. */
  function _armBack(c) {
    if (c && c.dead && !c.sidearm && c._armAtDeath?.key && typeof CrewArms !== 'undefined' && CrewArms.def?.(c._armAtDeath.key)) {
      c.sidearm = c._armAtDeath.key; c.sidearmRarity = c._armAtDeath.rar ?? 'metal';
    }
  }
  let _searchOpen = null;              // the last search, for the tests (update204)
  /** SEARCH A BODY (update187: theirs on our deck; update204: ours too, and on
   *  their deck) — the loot window on his pockets. */
  /* ── HE WALKS TO THE BODY FIRST (update220, jj: "przeszukiwać można tylko jak się jest w danym module, gdzie
   * polegli — teraz mogę to robić z dowolnego miejsca; a załogant musi podejść do ciała, aby mieć z nim
   * interakcję") ── The order picks the man (the selected one, else the nearest hand on that deck), sends him
   * to the body, and the search opens when he stands over it in its room — `_searchErrandTick`, every frame. */
  const SEARCH_REACH = 26;                         // px from the body: standing over him
  let _searchErrand = null;                        // { body, doer, ship, t }
  const _shipOfBody = (body) => (_onTheirDeck(body) ? _enemyShip : _playerShip);
  function _overBody(doer, body) {
    return !!(doer && body && doer.alive && doer.roomId === body.roomId && Math.abs(doer.x - body.x) <= SEARCH_REACH);
  }
  /** FINISH a beaten boarder (update287): one of ours in his compartment does it; it is a helpless man killed, so it
   *  costs the commander FINISH_DOWNED karma. He falls and is a body — searchable, baggable, ventable. */
  /* FINISH is asked of the deck he lies on — ours or hers (update289): „nobody of ours in his compartment" counts the
     men standing over him there. Every other row is the ship's own rule, asked of ours as before. */
  function _menuRefusal(body, act) {
    const adrift = _adriftOf(body);
    if (adrift) {
      const sel = UI.getSelectedCrewAll().filter(c => c && c.isPlayer && !c.isPet);
      return act === 'bag' && !_bagRoom(body) ? BAG_NO_ROOM : _salvageRefusal(_salvagePick(sel, adrift), adrift);
    }
    const ship = act === 'finish' ? (_shipOfBody(body) ?? _playerShip) : _playerShip;
    return ship ? ship.menuRefusal(body, act) : 'no ship';
  }
  function _finishDowned(body) {
    const why = _menuRefusal(body, 'finish');
    if (why) return { ok: false, message: `FINISH — ${why}.` };
    body.killOutright?.();
    const d = (typeof Commander !== 'undefined') ? (Commander.KARMA?.FINISH_DOWNED ?? -2) : 0;
    if (_commander && d && Commander.shift) Commander.shift(_commander, d);
    return { ok: true, message: `${body.name} is finished.${d ? ` Karma ${d}.` : ''} His body can be searched.` };
  }

  function _orderSearch(body, doer) {
    const why = _playerShip?.menuRefusal(body, 'search');
    if (why) return { ok: false, message: `SEARCH — ${why}.` };
    const ship = _shipOfBody(body);
    const hands = (ship?.crew ?? []).filter(c => c && c.isPlayer && c.alive && !c.isPet && !c.isPassenger && !c.carrying && c !== body);
    const pick = (doer && hands.includes(doer)) ? doer
      : hands.sort((a, b) => (a.roomId === body.roomId ? -1e6 : 0) - (b.roomId === body.roomId ? -1e6 : 0)
                            + Utils.dist(a.x, a.y, body.x, body.y) - Utils.dist(b.x, b.y, body.x, body.y))[0];
    if (!pick) return { ok: false, message: _onTheirDeck(body) ? 'SEARCH — nobody of ours is aboard her.' : 'SEARCH — nobody free to do it.' };
    if (_overBody(pick, body)) return _searchBody(body, pick);
    pick.moveToOnShip?.(ship, body.x, body.y);
    _searchErrand = { body, doer: pick, ship, t: 0 };
    return { ok: true, message: `${pick.name} goes over to search ${body.name}.` };
  }
  function _searchErrandTick(dt) {
    const E = _searchErrand;
    if (!E) return;
    E.t += dt;
    const gone = !E.doer?.alive || !E.body?.dead || E.body.searched || E.body.ejected || E.t > 60
              || !(E.ship?.crew ?? []).includes(E.doer) || !(E.ship?.crew ?? []).includes(E.body);
    if (gone) { _searchErrand = null; return; }
    if (!_overBody(E.doer, E.body)) return;
    _searchErrand = null;
    const r = _searchBody(E.body, E.doer);
    if (r?.message) UI.notify(r.message, r.ok ? 'good' : 'warn');
  }

  function _searchBody(body, doer) {
    const why = _playerShip?.menuRefusal(body, 'search');
    if (why) return { ok: false, message: `SEARCH — ${why}.` };
    /* ON THEIR DECK one of ours has to be standing over him (update204) */
    if (_onTheirDeck(body)) {
      const hands = _foeHands(body.roomId);
      if (!hands.length) return { ok: false, message: 'SEARCH — nobody of ours is in that room.' };
      if (!doer || !hands.includes(doer)) doer = hands[0];
    }
    /* standing over him, in his room (update220) — anything else is an errand, not a search */
    if (!_overBody(doer, body)) return _orderSearch(body, doer);
    /* a page folded in a pocket, now and then (update296) — theirs, not ours */
    if (!body.searched && !body.isPlayer && typeof Lore !== 'undefined' && Math.random() < (Lore.CHRONICLE_DROP?.body ?? 0))
      _chroniclePage('body', `folded in ${body.name}'s pocket`);
    body.searched = true;
    const g = _bodyGrid(body);
    _armBack(body);
    const crate = body.sidearm && typeof CrewArms !== 'undefined' ? CrewArms.crateKey(body.sidearm, body.sidearmRarity ?? 'metal') : null;
    /* WHAT YOU TAKE IS GONE FROM HIM; what you leave stays on him (update204) */
    const settle = () => {
      if (crate && !g.items.some(i => i.defKey === crate)) { body.sidearm = null; body.sidearmRarity = null; body._armAtDeath = null; }
      if (crate && g.items.some(i => i.defKey === crate)) body.searched = false;
    };
    if (!g.items.length) return { ok: true, message: `${doer?.name ?? 'Somebody'} goes through ${body.name}'s pockets — nothing worth taking.` };
    if (typeof LootScreen === 'undefined' || !_playerShip?.cargo) return { ok: false, message: 'Nowhere to put it.' };
    _lootReturn = STATE === 'combat' ? 'combat' : 'map';
    const back = STATE;
    LootScreen.openLoot(g, _playerShip.cargo, { ..._armOpts(),
      title: 'SEARCH', subtitle: `${body.name}'s pockets · take what fits`, leftLabel: 'BODY', doneLabel: 'DONE',
      intro: `${doer?.name ?? 'Somebody'} searched ${body.name}.`, onUnpack: _unpackCargo,
      onClose: () => { settle(); STATE = back; },
    });
    _searchOpen = { body, grid: g, settle };
    STATE = 'loot';
    return { ok: true, message: `${doer?.name ?? 'Somebody'} searched ${body.name}.` };
  }

  function _salvageCrateAt(mx, my) {
    if (!CombatManager.salvage) return null;
    // bigger crates (update187): the hit box is the drawn box
    const L = CombatManager.salvage.crates;
    /* a body first: it is smaller than a crate, and may lie over one; gone through, it can still be bagged (update395) */
    return L.find(k => k.kind === 'body' && k.state !== 'towed' && Math.abs(mx - k.x) <= 20 && Math.abs(my - k.y) <= 22)
        ?? L.find(k => k.kind !== 'body' && k.state !== 'taken' && Math.abs(mx - k.x) <= EVA.CRATE_W / 2 + 2 && Math.abs(my - k.y) <= EVA.CRATE_H / 2 + 2) ?? null;
  }

  /* ══ HE GOES (update395, jj 27.12: „pojawił się kłopot z lutowaniem — daję, a nie idzie otwierać skrzynki, muszę dać innego
     załoganta”) ══ After a fight the reactor is often short and the lifts are dark: a man under a dead lift had no way to the
     hatch on the other deck, stood fifteen seconds and was struck off without a word that meant anything. Now: any hatch he
     can WALK to is good (the one facing the wreck first), his road is asked for again until he has one, he says he is
     waiting for the lift, and only an order to somewhere else takes him off the job. */
  const MUSTER = { RETRY: 0.4, STUCK: 14 };
  /** +1: the ship lies to the right of this hatch (it opens on her left side), −1: to the left. */
  function _lockInside(d) {
    const r = _playerShip?.getRoomById?.(d.roomA) ?? _playerShip?.getRoomById?.(d.roomB);
    return r && r.cx > d.x ? 1 : -1;
  }
  /** Is there a road for him to that hatch now: the same deck, or a lift that runs? */
  function _canWalkTo(c, d) {
    const s = _playerShip;
    if (!s?.floorAtY || c._ridingShaft) return true;
    const from = s.floorAtY(c.y), to = s.floorAtY(d.y);
    return from === to || from === -1 || to === -1 || !!s.elevators?.findPath?.(c.x, c.y, d.y);
  }
  /** Our hatch facing the wreck — for a man and a crate, the one that makes his trip shortest (update215); if no road leads
   *  there, any hatch he can walk to (update395). */
  function _salvageHatch(c = null, crate = null) {
    if (!_playerShip) return null;
    const locks = _sideLocks(_playerShip, true);
    if (!c && !crate) return _playerShip.doors.filter(d => d.isAirlock).sort((a, b) => b.x - a.x)[0] ?? null;
    const cost = (d) => (c ? _walkTo(c, d) : 0) + (crate ? _flyTo(d, crate) : 0);
    const best = (L) => L.sort((a, b) => cost(a) - cost(b))[0] ?? null;
    if (!c) return best(locks);
    return best(locks.filter(d => _canWalkTo(c, d)))
        ?? best(_playerShip.doors.filter(d => d?.isAirlock && _canWalkTo(c, d)))
        ?? best(locks);
  }

  /** Why this man cannot be sent to this crate — or null. */
  function _salvageRefusal(c, crate) {
    if (!crate || (crate.state === 'taken' && crate.kind !== 'body') || crate.state === 'towed') return 'nothing left there';
    if (!c || c.isPet || !c.isPlayer) return 'select a crewman to send';
    if (c.down) return `${c.name} is down — he goes nowhere`;
    if (!c.alive) return 'select a crewman to send';
    if (c.isPassenger) return `${c.name} is a passenger — he paid to sit`;
    if (c.frozen) return `${c.name} is in carbonite`;
    const out = CombatManager.salvage?.men.find(m => m.c === c);
    if (!out && !_playerShip.crew.includes(c)) return `${c.name} is not aboard`;
    if (out?.tow) return `${c.name} is bringing ${out.tow.who?.name ?? 'a body'} home first`;
    /* a man who has not left the ship yet gives his place up to the one you send after him (update395) */
    if (crate.by && crate.by !== c && CombatManager.salvage.men.find(m => m.c === crate.by)?.phase !== 'muster') return `${crate.by.name} is already on it`;
    if (!out && !_salvageHatch()) return 'no airlock on this hull';
    return null;
  }

  /** Of the men selected, the one for this crate: able to go, nothing on his hands yet, a road to the hatch, then the nearest
   *  (update395 — it was always the first of them, so two crates and three men gave one man both). */
  function _salvagePick(sel, crate) {
    if (sel.length < 2) return sel[0] ?? null;
    const men = CombatManager.salvage?.men ?? [], of = (c) => men.find(m => m.c === c);
    const rank = (c) => {
      const m = of(c), hatch = m ? null : _salvageHatch(c, crate);
      return [_salvageRefusal(c, crate) ? 1 : 0, m && m.phase !== 'home' ? 1 : 0, !m && hatch && !_canWalkTo(c, hatch) ? 1 : 0,
              m ? _flyTo(m, crate) : hatch ? _walkTo(c, hatch) + _flyTo(hatch, crate) : 1e6];
    };
    return sel.map(c => ({ c, r: rank(c) })).sort((a, b) => { for (let i = 0; i < 4; i++) if (a.r[i] !== b.r[i]) return a.r[i] - b.r[i]; return 0; })[0].c;
  }
  /** An order to somewhere else takes a man who is still aboard off the job (update395). */
  function _salvageOff(c) {
    const m = CombatManager.salvage?.men.find(q => q.c === c && q.phase === 'muster');
    if (!m) return false;
    _salvageRelease(m); m.phase = 'gone';
    CombatManager.salvage.men = CombatManager.salvage.men.filter(q => q !== m);
    return true;
  }

  /** Send the first selected man to a crate — or, if he is already out
   *  there, add it to his round (a Pegasus can do two on one tank). */
  function _orderSalvage(crate, act = null) {
    const all = UI.getSelectedCrewAll().filter(c => c && c.isPlayer && !c.isPet && !c.dead && !c.dying);
    const able = all.filter(c => c.alive), c = _salvagePick(able.length ? able : all, crate);
    const why = _salvageRefusal(c, crate);
    if (why) { UI.notify(`Salvage — ${why}.`, 'warn'); return false; }
    /* A BODY ALREADY GONE THROUGH, or the wheel's BAG: he is brought home (update395) */
    const bag = crate.kind === 'body' && (act === 'bag' || crate.state === 'taken');
    if (bag && !_bagRoom(crate.who)) { UI.notify(`BAG — ${BAG_NO_ROOM}.`, 'warn'); return false; }
    crate.job = bag ? 'bag' : null;
    if (crate.by && crate.by !== c) _salvageYield(crate);
    crate.by = c;
    const m = CombatManager.salvage.men.find(x => x.c === c);
    if (m) {
      if (!m.queue.includes(crate.id)) m.queue.push(crate.id);
      if (m.phase === 'home' || m.phase === 'jet') { m.phase = 'fly'; m.vx = m.vy = 0; }   // back on the autopilot (update187)
      UI.notify(bag ? `${c.name} will bring ${crate.who?.name ?? 'him'} home.` : `${c.name} will take that one too.`, 'info');
      return true;
    }
    const hatch = _salvageHatch(c, crate);
    if (!c._ridingShaft) { _playerShip.elevators?.release?.(c); c._waypoints = []; }      // a man in a lift rides it out first (update395)
    c.task = TASK.IDLE; c.carrying = null; c._disengage = null;
    c._errandRoomId = null; c._bagTargetId = null;
    const walks = c.moveToOnShip(_playerShip, hatch.x + 10 * _lockInside(hatch), hatch.y) !== false;
    CombatManager.salvage.men.push({ c, phase: 'muster', queue: [crate.id], x: c.x, y: c.y, t: 0, hatch, retry: 0, still: 0, lx: c.x, ly: c.y, said: !walks });
    UI.notify(!walks ? `${c.name} has no way to the airlock — the lift is dark. He goes the moment it runs.`
            : bag ? `${c.name} goes out to bring ${crate.who?.name ?? 'him'} home.` : `${c.name} is suiting up for the wreckage.`, walks ? 'good' : 'warn');
    return true;
  }
  /** The man who had this crate and never left the ship gives it up. */
  function _salvageYield(crate) {
    const m = CombatManager.salvage?.men.find(q => q.c === crate.by);
    if (m) { m.queue = m.queue.filter(id => id !== crate.id); if (!m.queue.length && m.phase === 'muster') _salvageOff(m.c); }
    crate.by = null;
  }
  /** Still aboard, on his way to the hatch: his road is his until he stands in it. */
  function _musterStep(m, dt) {
    const c = m.c, want = m.hatch.x + 10 * _lockInside(m.hatch), last = c._waypoints?.[c._waypoints.length - 1];
    const moved = Math.hypot(c.x - m.lx, c.y - m.ly) > 0.15; m.lx = c.x; m.ly = c.y;
    if (moved || c._ridingShaft || c.busy || c._stunT > 0) m.still = 0; else m.still += dt;
    if (c._ridingShaft || (last && Math.abs(last.x - want) < 2)) return;                 // on the way (or in the cabin)
    m.retry -= dt;
    if (m.retry > 0) return;
    m.retry = MUSTER.RETRY;
    if (!_canWalkTo(c, m.hatch)) {
      const other = _salvageHatch(c, _crateById(m.queue[0]));
      if (other && other !== m.hatch && _canWalkTo(c, other)) m.hatch = other;
      else {
        m.still = 0;                                                                  // it is the lift he waits for: no clock on that
        if (!m.said) { m.said = true; UI.notify(`${c.name} waits for the lift — it has no power.`, 'warn'); }
        return;
      }
    }
    m.said = false;
    c.moveToOnShip(_playerShip, m.hatch.x + 10 * _lockInside(m.hatch), m.hatch.y);
  }

  /** A man standing in the hatch goes back onto the deck. */
  function _salvageToDeck(m) {
    const c = m.c;
    const room = _playerShip.getRoomById(m.hatch.roomA) ?? _playerShip.rooms[0];
    c.x = room.cx; c.y = _playerShip.floorWalkY(room.floor, room.cy);
    c.roomId = room.id; c.inRoom = true; c._waypoints = []; c.task = TASK.IDLE;
    if (!_playerShip.crew.includes(c)) _playerShip.addCrew(c, true);
  }

  function _crateById(id) { return CombatManager.salvage?.crates.find(k => k.id === id) ?? null; }

  function _salvageRelease(m) {
    (m.queue ?? []).forEach(id => { const k = _crateById(id); if (k && k.by === m.c) k.by = null; });
    m.queue = [];
  }

  /** The cut is through: open it, or say it was empty. */
  function _openCrate(crate, m) {
    crate.by = null;
    if (!crate.grid || !crate.grid.items.length) {
      crate.state = 'taken';
      UI.notify(crate.kind === 'body' ? `${m.c.name}: his pockets are empty.` : `${m.c.name}: empty — nothing in it but scorched plating.`, 'warn');
      return false;
    }
    crate.state = 'open';
    if (typeof LootScreen === 'undefined' || !_playerShip?.cargo) return false;
    _lootReturn = 'combat';
    if (CombatManager.salvage) CombatManager.salvage.openBy = m;
    const body = crate.kind === 'body';
    LootScreen.openLoot(crate.grid, _playerShip.cargo, { ..._armOpts(),
      title: body ? 'SEARCH' : 'SALVAGE',
      subtitle: body ? `${m.c.name} goes through ${crate.who?.name ?? 'the body'}'s pockets · take what fits`
                     : `${m.c.name} has it open · take what fits · what you leave keeps drifting`,
      leftLabel: body ? 'BODY' : 'CRATE',
      doneLabel: 'DONE',
      intro: body ? `${m.c.name} searched ${crate.who?.name ?? 'the body'}.` : `${m.c.name} cut the crate open.`,
      /* HIS BOTTLE IS THE CLOCK (update107): what is left in his suit, read
         off the same air the void takes. At zero he has to let go. */
      seconds: Math.max(3, m.c.air ?? 0),
      timerLabel: `${m.c.name.toUpperCase()}'S SUIT AIR`,
      timeoutText: `${m.c.name} is out of air — he lets go of the crate!`,
      onUnpack: _unpackCargo,
      onClose: () => {
        if (CombatManager.salvage) CombatManager.salvage.openBy = null;
        if (!crate.grid.items.length) crate.state = 'taken';
        STATE = 'combat';
      },
    });
    STATE = 'loot';
    return true;
  }

  /** A man outside: his suit first, then the void, gently. True when he
   *  is lost (update107: one body of code, the loot window runs it too). */
  function _salvageBreathe(m, dt) {
    const c = m.c;
    const max = c.airMax ? c.airMax() : 0;
    if (!c.isRobot) c.air = Math.max(0, (c.air ?? max) - dt);        // a robot needs no bottle (update257)
    if (c.air <= 0) c.takeDamage(SALVAGE.VOID_DPS * dt, 'the void');
    if (c.dead || c.dying || c.down) {
      if (!c.dead) c.killOutright('the void');
      _dropTow(m); _salvageRelease(m); m.phase = 'lost';
      const k = _bodyAdrift(m);
      UI.notify(k ? `${c.name} is dead out there. His body drifts with the wreckage — send a hand: search him, bag him, bring him home.`
                  : `${c.name} was lost in the wreckage…`, 'alert');
      return true;
    }
    return false;
  }

  /* ══ HE DOES NOT VANISH (update395, jj 27.12: „jak nasz załogant umrze, jak lutuje, to ciało zostaje, można przeszukać i
     schować w worek”) ══ Killed out there, he is one of the things that drift: searched like the others, his weapon in his
     pockets — and bagged: tied on, towed to the hatch, into the hold, home to the hill. Any body out there can be bagged,
     theirs too. A click searches him, a click on one gone through bags him; the right button opens the wheel. */
  const BAG_NO_ROOM = 'no room in the hold for the bag';
  function _bodyAdrift(m) {
    const S = CombatManager.salvage, c = m.c;
    if (!S || !c || c.isRobot || S.crates.some(k => k.who === c)) return null;
    const k = { id: `sl${S.crates.length}_${Math.floor(Math.random() * 1e6)}`, kind: 'body', who: c, ours: true, x: m.x, y: m.y + 4,
                grid: _bodyGrid(c), state: 'sealed', cutT: 0, by: null, phase: Utils.randFloat(0, 6) };
    S.crates.push(k);
    return k;
  }
  function _bagRoom(who) {
    const g = _playerShip?.cargo;
    return !!g && !!CargoGrid.deserialise(g.serialise()).add(Ship.bagKeyFor(who));
  }
  /** Whoever was in tow drifts on where he is let go. */
  function _dropTow(m) {
    const k = m.tow; if (!k) return;
    m.tow = null; k.state = k.was ?? 'sealed'; k.by = null; k.job = null; k.cutT = 0; k.dvx = k.dvy = null;
  }
  /** Tied on: the two of them go home. */
  function _towBody(k, m) {
    k.was = k.state; k.state = 'towed'; k.by = m.c; k.cutT = 0;
    m.tow = k; _salvageRelease(m); k.by = m.c; m.phase = 'home';
    UI.notify(`${m.c.name} has ${k.who?.name ?? 'him'} in a bag — back to the ship.`, 'info');
  }
  /** Through the hatch with him: the hold, or back out if it has filled up since. */
  function _stowTow(m) {
    const k = m.tow; if (!k) return;
    const r = _playerShip._bagBody(k.who);
    if (!r.ok) { _dropTow(m); k.x = m.hatch.x + 60 * (m.side ?? 1); UI.notify(`BAG — ${BAG_NO_ROOM}. ${k.who?.name ?? 'He'} drifts on.`, 'warn'); return; }
    m.tow = null; k.state = 'gone';
    if (CombatManager.salvage) CombatManager.salvage.crates = CombatManager.salvage.crates.filter(q => q !== k);
    _saveShip();
  }

  /* THE SUIT DOES NOT STOP FOR THE CRATE (update107, jj). Sorting a crate
     open in the void used to freeze the clock — the window is a modal, and
     the fight's update stood still behind it. Everybody outside keeps
     breathing his bottle while the player picks, so the picking is fast.
     If the man at the open crate is lost, the window shuts. */
  function _salvageLootTick(dt) {
    const S = CombatManager.salvage;
    if (!S) return;
    for (const m of S.men) {
      if (['muster', 'hatch', 'gone', 'lost', 'aboard'].includes(m.phase)) continue;
      if (_salvageBreathe(m, dt) && S.openBy === m && LootScreen.isOpen()) {
        S.openBy = null;
        LootScreen.forceClose?.();
      }
    }
  }

  /* ══ THE WRECKAGE MOVES (update381, jj 23.12: „jak dryfują i się uderzą, to odpychają od siebie … rzadko, ale nieraz jak
     szybko nie zlutujesz, jakiś kontener gdzieś odleci, zniknie”) ══ Crates, bodies and torn plates drift slowly, knock
     into each other and part by their weight. A shut crate struck by another piece may, once in a while, be thrown clear:
     it goes off the screen and is lost — unless a hand is already on his way to it. Never in chapter 1's school fights,
     never the last crate, and the crate a man is working on holds still. */
  const DRIFTING = { on: true, V: [4, 11], KICK: 0.05, GRACE: 6, AWAY: 34, MIN: 3 };
  function _salvageDrift(dt) {
    const S = CombatManager.salvage;
    if (!DRIFTING.on || !S || !(dt > 0)) return;
    S.driftT = (S.driftT ?? 0) + dt;
    const W = Renderer.getWidth?.() ?? 1280, B = SALVAGE_SPREAD, held = new Set();
    S.men.forEach(m => { if (['cut', 'open'].includes(m.phase) && m.queue?.[0]) held.add(m.queue[0]); });
    const all = [...S.crates.filter(o => o.state !== 'towed').map(o => ({ o, r: o.kind === 'body' ? 13 : EVA.CRATE_W * 0.46, crate: true })), ...(S.debris ?? []).map(o => ({ o, r: o.r, crate: false }))];
    all.forEach(q => {
      const o = q.o;
      if (o.dvx == null) { const a = Math.random() * Math.PI * 2, v = Utils.randFloat(DRIFTING.V[0], DRIFTING.V[1]); o.dvx = Math.cos(a) * v; o.dvy = Math.sin(a) * v; }
      q.held = q.crate && held.has(o.id); q.m = q.held ? 1e6 : q.r * q.r;
      if (o.away && o.by) { o.away = false; const v = Math.hypot(o.dvx, o.dvy) || 1; o.dvx *= DRIFTING.V[1] / v; o.dvy *= DRIFTING.V[1] / v; }      // a hand is coming for it: it slows
      if (q.held) return;
      o.x += o.dvx * dt; o.y += o.dvy * dt;
      if (o.away) return;
      if ((o.x < B.side + q.r && o.dvx < 0) || (o.x > W - B.side - q.r && o.dvx > 0)) o.dvx = -o.dvx;
      if ((o.y < B.top + q.r * 0.6 && o.dvy < 0) || (o.y > B.bottom - q.r * 0.6 && o.dvy > 0)) o.dvy = -o.dvy;
    });
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j]; if (a.o.away || b.o.away) continue;
      const dx = b.o.x - a.o.x, dy = b.o.y - a.o.y, d = Math.hypot(dx, dy) || 0.01, over = a.r + b.r - d;
      if (over <= 0) continue;
      const nx = dx / d, ny = dy / d, M = a.m + b.m, push = Math.min(over, 40 * dt);           // apart, gently
      if (!a.held) { a.o.x -= nx * push * b.m / M; a.o.y -= ny * push * b.m / M; }
      if (!b.held) { b.o.x += nx * push * a.m / M; b.o.y += ny * push * a.m / M; }
      const va = a.held ? 0 : a.o.dvx * nx + a.o.dvy * ny, vb = b.held ? 0 : b.o.dvx * nx + b.o.dvy * ny;
      if (va - vb <= 0) continue;                                                            // parting already
      const jimp = 1.9 * (va - vb) / (1 / a.m + 1 / b.m);
      if (!a.held) { a.o.dvx -= jimp / a.m * nx; a.o.dvy -= jimp / a.m * ny; }
      if (!b.held) { b.o.dvx += jimp / b.m * nx; b.o.dvy += jimp / b.m * ny; }
      Particles.repairSparks?.(a.o.x + nx * a.r, a.o.y + ny * a.r);
      [[a, -1], [b, 1]].forEach(([q, s]) => {
        const o = q.o;
        if (!q.crate || q.held || o.kind === 'body' || o.state !== 'sealed' || o.by || CombatManager.school || S.driftT < DRIFTING.GRACE) return;
        if (S.crates.filter(k => k.kind !== 'body' && k.state === 'sealed' && !k.away).length < 2 || Math.random() >= DRIFTING.KICK) return;
        o.away = true; o.dvx = nx * s * DRIFTING.AWAY; o.dvy = ny * s * DRIFTING.AWAY;
        if (Math.abs(o.dvx) < DRIFTING.AWAY * 0.5) o.dvx = (o.x > W / 2 ? 1 : -1) * DRIFTING.AWAY;            // off to a side, where there is an edge
        UI.notify('A crate was knocked loose — it is drifting away! Send a hand now or lose it.', 'warn');
      });
    }
    all.forEach(q => { const v = Math.hypot(q.o.dvx, q.o.dvy); if (!q.o.away && v > DRIFTING.V[1] * 1.6) { q.o.dvx *= 0.985; q.o.dvy *= 0.985; } else if (v < DRIFTING.MIN && v > 0) { q.o.dvx *= 1.02; q.o.dvy *= 1.02; } });
    const gone = S.crates.filter(k => k.away && !k.by && (k.x < -40 || k.x > W + 40 || k.y < -40 || k.y > (Renderer.getHeight?.() ?? 720) + 40));
    if (gone.length) { S.crates = S.crates.filter(k => !gone.includes(k)); UI.notify('A crate drifted off into the dark — lost.', 'warn'); }
  }

  function _updateSalvage(dt) {
    if (!CombatManager.salvage) return;
    _salvageDrift(dt);
    const speed = SALVAGE.SPEED;
    const debris = CombatManager.salvage.debris ?? [];
    const step = (m, tx0, ty0) => {
      /* ROUND THE PLATES (update187): steer for the target, or for a point
         beside the plate that stands across the straight line. */
      const way = Eva.steerTo(m, tx0, ty0, debris);
      const tx = way.x, ty = way.y, detour = way.x !== tx0 || way.y !== ty0;
      const dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy);
      /* HE FACES THE WAY HE FLIES (update127, jj: "animacja załoganta w
         powrotnym locie od skrzyni jest w złym kierunku"). The suit kept
         the facing it had on the way out, so the trip home was flown
         backwards. */
      if (Math.abs(dx) > 1 && m.c) m.c._facing = dx > 0 ? 1 : -1;
      if (d <= Math.max(4, speed * dt)) { m.x = tx; m.y = ty; return !detour; }
      m.x += dx / d * speed * dt; m.y += dy / d * speed * dt;
      return false;
    };
    /* THE JETPACK (update187, jj: W/S/A/D and the arrows). The selected men
       outside answer the keys: any key takes a man off his autopilot and he
       flies on his own jets — Eva.fly, momentum and all. */
    const push = Eva.keyThrust(Input.isHeld);
    const sel = UI.getSelectedCrewAll?.() ?? [];
    const W = Renderer.getWidth?.() ?? 1280;
    const bounds = { x: 12, y: 64, w: W - 24, h: SALVAGE_SPREAD.bottom + 30 - 64 };
    for (const m of CombatManager.salvage.men) {
      const c = m.c;
      m.t += dt;
      if (m.phase === 'muster') {
        if (!c.alive) { _salvageRelease(m); m.phase = 'gone'; continue; }
        /* THE HATCH OPENS FIRST (update138, jj: "przeskakuje przez drzwi
           wyjściowe, a powinien je otworzyć najpierw — nie można przejść
           przez zamknięte drzwi"). At the hatch he cycles it and waits
           for it to be FULLY open; it shuts again behind him (the same
           short hold a passer-by gets), so the bay vents only briefly. */
        if (Utils.dist(c.x, c.y, m.hatch.x, m.hatch.y) < 24) {
          /* IN THE HATCH (update138, jj: "przeskakuje przez drzwi wyjściowe,
             a powinien je otworzyć najpierw — nie można przejść przez
             zamknięte drzwi"). Off the deck's crew list — the AI walks an
             idle man back to his post — and held in the hatch by this loop
             while it cycles; out only when it is FULLY open. */
          _playerShip.crew = _playerShip.crew.filter(k => k !== c);
          c._waypoints = []; c.task = TASK.IDLE; c.roomId = null; c.inRoom = false;
          m.side = -_lockInside(m.hatch);                             // which way is out (update395: a hatch on her left side too)
          m.x = c.x = m.hatch.x - 6 * m.side; m.y = c.y = m.hatch.y;
          m.phase = 'hatch'; m.waitT = 0;
        } else {
          _musterStep(m, dt);
          if (m.still > MUSTER.STUCK) {
            _salvageRelease(m); m.phase = 'gone';
            UI.notify(`${c.name} could not reach the airlock.`, 'warn');
          }
        }
        continue;
      }
      if (m.phase === 'hatch') {
        m.hatch._tempT = Math.max(m.hatch._tempT ?? 0, SALVAGE.HATCH_HOLD);
        c.x = m.x; c.y = m.y;
        if (!m.hatch.open) {
          m.waitT += dt;
          if (m.waitT > 4) { _salvageToDeck(m); _salvageRelease(m); m.phase = 'gone';
                             UI.notify(`${c.name} could not get the hatch open.`, 'warn'); }
          continue;
        }
        // it shuts again behind him: the same short hold a passer-by gets
        m.x = c.x = m.hatch.x; m.phase = 'fly';
        Audio.sfx.uiClick?.();
        continue;
      }
      if (m.phase === 'gone' || m.phase === 'lost' || m.phase === 'aboard') continue;

      if (_salvageBreathe(m, dt)) continue;

      const mine = sel.includes(c);
      m._push = mine && (push.x || push.y) ? push : null;
      if (m._push && ['fly', 'home', 'cut', 'jet'].includes(m.phase) && !(m.phase === 'home' && Utils.dist(m.x, m.y, m.hatch.x + 14 * (m.side ?? 1), m.hatch.y) < 4)) {
        if (m.phase !== 'jet') { _salvageRelease(m); m.phase = 'jet'; m.vx = m.vx ?? 0; m.vy = m.vy ?? 0; m._jetT = 0; }
      }
      if (m.phase === 'jet') {
        const r = Eva.fly(m, m._push ?? { x: 0, y: 0 }, dt, debris, bounds);
        m._jetT = (m._jetT ?? 0) + dt;
        if (r.thrusting) c.air = Math.max(0, (c.air ?? 0) - EVA.AIR_PER_SEC * dt);   // the jets run off his bottle
        if (r.hit && !m._bumpT) {
          m._bumpT = 0.4; Audio.sfx.hullHit?.(); Particles.repairSparks?.(m.x, m.y);
          /* a torn edge cuts him (update189) — the harder he hit it, the worse */
          const dmg = Eva.hurt(r.impact);
          if (dmg > 0) c.takeDamage(dmg, 'the wreckage');   // down or dead out here: _salvageBreathe loses him next step
        }
        m._bumpT = Math.max(0, (m._bumpT ?? 0) - dt);
        if (Math.abs(m.vx) > 1) c._facing = m.vx > 0 ? 1 : -1;
        if (r.thrusting) _packPuff(m, c, dt, m._push);
        const slow = Eva.speed(m) <= EVA.GRAB_SPEED;
        // a crate or a body in reach, and slow enough: he takes hold and starts on it
        const k = slow && !m.tow && CombatManager.salvage.crates.find(q => q.state !== 'taken' && q.state !== 'towed' && (!q.by || q.by === c)
                                                               && Utils.dist(m.x, m.y, q.x, q.y - 4) <= EVA.GRAB_DIST);
        if (k) { k.by = c; m.queue = [k.id]; m.phase = k.state === 'sealed' ? 'cut' : 'open'; m.vx = m.vy = 0; m.x = k.x; m.y = k.y - 4; }
        // back to our hatch, slowly — not in the first second he is out of it
        else if (slow && m._jetT > 1 && Utils.dist(m.x, m.y, m.hatch.x + 14 * (m.side ?? 1), m.hatch.y) <= EVA.DOCK_DIST) { m.phase = 'home'; m.vx = m.vy = 0; }
        c.x = m.x; c.y = m.y;
        continue;
      }

      if (m.phase === 'fly') {
        const k = _crateById(m.queue[0]);
        const gone = !k || k.state === 'towed' || (k.state === 'taken' && k.job !== 'bag');
        if (gone) { m.queue.shift(); if (!m.queue.length) m.phase = 'home'; }
        else if (step(m, k.x, k.y - 4)) { if (k.job === 'bag') k.cutT = 0; m.phase = k.state === 'sealed' || k.job === 'bag' ? 'cut' : 'open'; }
      } else if (m.phase === 'cut') {
        const k = _crateById(m.queue[0]);
        if (!k) { m.phase = 'fly'; }
        else {
          k.cutT += dt;
          m._sparkT = (m._sparkT ?? 0) + dt;
          if (m._sparkT > 0.2) { m._sparkT = 0; Particles.repairSparks?.(k.x, k.y); }
          if (k.cutT >= (k.kind === 'body' ? EVA.BODY_CUT : SALVAGE.CUT_SECONDS)) m.phase = 'open';
        }
      }
      if (m.phase === 'open') {
        const k = _crateById(m.queue.shift());
        m.phase = m.queue.length ? 'fly' : 'home';
        if (k?.job === 'bag') _towBody(k, m);
        else if (k) _openCrate(k, m);
      } else if (m.phase === 'home') {
        // …and on the way back he waits outside until it is open (update138)
        const there = step(m, m.hatch.x + 14 * (m.side ?? 1), m.hatch.y);
        if (there) m.hatch._tempT = Math.max(m.hatch._tempT ?? 0, SALVAGE.HATCH_HOLD);
        if (there && m.hatch.open) {
          const room = _playerShip.getRoomById(m.hatch.roomA) ?? _playerShip.rooms[0];
          c.x = room.cx; c.y = _playerShip.floorWalkY(room.floor, room.cy);
          c.roomId = room.id; c.inRoom = true; c.homeRoomId = c.homeRoomId ?? room.id;
          c._waypoints = []; c.task = TASK.IDLE;
          _playerShip.addCrew(c, true);
          m.phase = 'aboard';
          UI.notify(`${c.name} is back aboard.`, 'good');
          _stowTow(m);
          continue;
        }
      }
      _packPuff(m, c, dt);
      c.x = m.x; c.y = m.y + Math.sin(m.t * 3) * 2;
    }
    CombatManager.salvage.men.forEach(m => { if (m.tow) { m.tow.x = m.x - 20 * (m.c._facing ?? 1); m.tow.y = m.y + 6; } });      // on the line behind him (update395)
    CombatManager.salvage.men = CombatManager.salvage.men.filter(m => !['gone', 'lost', 'aboard'].includes(m.phase));
  }

  /** Everybody of ours outside the hull right now: in the wreckage, in a
   *  boarding pod, or on the enemy's deck. */
  function _outsideCrew() {
    const out = [];
    (CombatManager.salvage?.men ?? []).forEach(m => { if (!['muster', 'hatch', 'aboard', 'gone'].includes(m.phase) && !m.c.dead) out.push(m.c); });
    (_boardingParty?.members ?? []).forEach(m => {
      if (m.phase !== 'muster' && m.phase !== 'cancelled' && !m.c.dead && !out.includes(m.c)) out.push(m.c);
    });
    (_enemyShip?.crew ?? []).forEach(c => {
      if (c.isPlayer && !c._survivor && !c.dead && !out.includes(c)) out.push(c);
    });
    return out;
  }

  /**
   * LEAVING WITH PEOPLE OUTSIDE (update93b). The player: "w każdej chwili
   * możesz odlecieć — jeżeli załogant nie jest w statku, a statek
   * odleci, tracimy załoganta". The first press says who will be left;
   * a second within a few seconds means it. Returns true when the jump
   * may go ahead.
   */
  function _leaveOutsideConfirmed() {
    const out = _outsideCrew();
    if (!out.length) return true;
    if (_leaveWarnT > 0) { _leaveWarnT = 0; return true; }
    _leaveWarnT = 4;
    UI.notify(`⚠ ${out.length === 1 ? out[0].name + ' is' : out.length + ' crew are'} still outside — `
            + 'JUMP again to leave them behind.', 'alert');
    return false;
  }

  /** Everybody still outside is gone with the jump: dead to the roster,
   *  on the memorial, never recovered. */
  function _abandonOutside(why = 'left behind') {
    // a man still in the hatch is inside the hull: he stays (update138)
    if (CombatManager.salvage) {
      CombatManager.salvage.men.filter(m => m.phase === 'hatch').forEach(m => { _salvageToDeck(m); _salvageRelease(m); });
      CombatManager.salvage.men = CombatManager.salvage.men.filter(m => m.phase !== 'hatch');
    }
    const out = _outsideCrew();
    out.forEach(c => {
      if (_enemyShip) _enemyShip.crew = _enemyShip.crew.filter(k => k !== c);
      if (!c.dead) c.killOutright(why);
    });
    if (_boardingParty) _boardingParty.members = _boardingParty.members.filter(m => m.phase === 'muster');
    if (CombatManager.salvage) CombatManager.salvage.men = CombatManager.salvage.men.filter(m => m.phase === 'muster');
    if (out.length) {
      UI.notify(out.length === 1 ? `${out[0].name} was ${why}.` : `${out.length} crew were ${why}.`, 'alert');
    }
    return out.length;
  }

  /** The spool takes nine seconds — time to RECALL them, said once. */
  function _warnOutsideOnRetreat() {
    const out = _outsideCrew();
    if (!out.length) return;
    UI.notify(`⚠ ${out.length === 1 ? out[0].name + ' is' : out.length + ' crew are'} outside — `
            + 'RECALL them before the jump, or they are left behind.', 'alert');
  }

  /* LITTLE PUFFS FROM HIS PACK (update253, jj 22.11: „dodać małe odrzutki z plecaka, jak załogant lutuje ciała i
     skrzynki po walce"): on the autopilot a puff now and then out of the back of his pack, away from where he goes;
     at a crate or a body, the small puffs that hold him in place while he cuts. Particles only. */
  function _packPuff(m, c, dt, push = null) {
    if (typeof Particles === 'undefined' || !Particles.emit) return;
    const moving = m.phase === 'fly' || m.phase === 'home' || (m.phase === 'jet' && push);
    const holding = m.phase === 'cut';
    if (!moving && !holding) return;
    m._puffT = (m._puffT ?? 0) - dt;
    if (m._puffT > 0) return;
    m._puffT = moving ? 0.12 + Math.random() * 0.1 : 0.35 + Math.random() * 0.4;
    const face = c._facing ?? 1;
    let dx = -face, dy = 0.15;
    if (push && (push.x || push.y)) { const l = Math.hypot(push.x, push.y); dx = -push.x / l; dy = -push.y / l; }
    if (holding) { const a = Math.random() * Math.PI * 2; dx = Math.cos(a); dy = Math.sin(a); }
    const px = m.x - face * 5, py = m.y - 14;
    Particles.emit({ x: px + dx * 4, y: py + dy * 4, vx: dx * (holding ? 22 : 36) + Utils.randFloat(-6, 6), vy: dy * (holding ? 22 : 36) + Utils.randFloat(-6, 6),
                     ay: 0, color: holding ? '#d8e6f4' : '#bfe6ff', size: holding ? 1.6 : 2.2, sizeEnd: 0.4,
                     life: holding ? 0.4 : 0.5, alpha: 0.75, alphaEnd: 0 });
  }

  /* FROST ON THE DEAD OUT THERE (update253, jj 22.11: „dodaj troszkę mrozu — zamrożone ciała w kosmosie"): a pale
     rime over the body and a few glints of ice that catch the light as he turns. In the body's own frame (rotated). */
  /* …SNOW AND GLINTS, NOT A BUBBLE (update264, jj 26.11: „powłoka zamarzniętego zmarłego w kosmosie — taka bańka; zrób
     śnieżek mały i połyski dodatkowe, co lód odbija"). The pale oval read as a soap bubble round him. Now: rime packed
     on him where frost settles (head, shoulders, along the body, the boots), a few small flakes drifting off him, and
     glints — star-shaped when the ice catches the light. Seeded by the body, timed by the clock: no dice. */
  function _drawFrost(ctx, k, t) {
    ctx.save();
    let h = (Math.floor((k.phase ?? 0) * 1000) >>> 0) || 7;
    const r = () => { h = (Math.imul(h, 1103515245) + 12345) >>> 0; return (h >>> 8) / 16777216; };
    /* rime on him: little clumps along his outline */
    const spots = [[0, -22, 4], [-5, -15, 3], [5, -15, 3], [-6, -6, 3], [6, -4, 3], [-4, 4, 3], [4, 6, 3], [-3, 9, 2], [3, 9, 2]];
    spots.forEach(([sx, sy, n]) => {
      for (let i = 0; i < n; i++) {
        const x = sx + (r() - 0.5) * 4, y = sy + (r() - 0.5) * 3, sz = 0.8 + r() * 1.1;
        ctx.fillStyle = `rgba(232,246,255,${0.55 + r() * 0.35})`;
        ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
      }
    });
    /* flakes drifting off him, slow, each on its own little loop */
    for (let i = 0; i < 6; i++) {
      const a0 = r() * Math.PI * 2, rad = 10 + r() * 9, sp = 0.15 + r() * 0.2;
      const u = (t * sp + r()) % 1;
      const x = Math.cos(a0 + u * 0.8) * (rad + u * 8), y = Math.sin(a0 + u * 0.8) * (rad + u * 8) - 4;
      ctx.fillStyle = `rgba(240,250,255,${0.7 * (1 - u)})`;
      ctx.fillRect(x - 0.6, y - 0.6, 1.3, 1.3);
    }
    /* glints: the ice catching the light as he turns */
    for (let i = 0; i < 5; i++) {
      const x = (r() - 0.5) * 14, y = (r() - 0.5) * 26 - 6;
      const tw = Math.max(0, Math.sin(t * 1.9 + i * 2.3 + (k.phase ?? 0) * 3));
      if (tw < 0.55) continue;
      const L = 1.5 + 3.5 * (tw - 0.55) / 0.45;
      ctx.fillStyle = `rgba(255,255,255,${0.55 + 0.45 * tw})`;
      ctx.fillRect(x - L, y - 0.3, L * 2, 0.6);
      ctx.fillRect(x - 0.3, y - L, 0.6, L * 2);
      ctx.fillStyle = `rgba(190,230,255,${0.35 * tw})`;
      ctx.beginPath(); ctx.arc(x, y, 1.4 + tw, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  const CUT_BAR = { W: 36, H: 3, GAP: 8, TOP: true };   // the cutting's progress over a crate or a body (update369)
  /** What the man outside is at, for the 3D picture of him. */
  const _isoOut = (m) => { const k = CombatManager.salvage?.crates?.find(q => q.by === m.c || q.id === m.queue?.[0]); return m.phase !== 'home' && k && k.state === 'sealed' && Utils.dist(m.x, m.y, k.x, k.y) < 70 && k.cutT > 0 ? 'weld' : 'fly'; };
  function _drawSalvage(ctx) {
    if (!CombatManager.salvage) return;
    if (typeof Iso !== 'undefined' && Iso.on() && _enemyShip?.destroyed && !Iso.burst(_enemyShip)) return;      // it flies out of her when she goes, not before (update408)
    const t = (_prevTime ?? 0) / 1000, at = _worldMouse();
    const sel = UI.getSelectedCrewAll?.() ?? [];
    // the torn plates first: they are what you fly round (update187)
    (CombatManager.salvage.debris ?? []).forEach(d => { if (!(typeof Iso !== 'undefined' && Iso.on() && _enemyShip && Iso.scrap(ctx, _enemyShip, d, t))) Eva.drawDebris(ctx, d, t); });      // in 3D: torn pieces of her own armour (update408)
    const CW = EVA.CRATE_W, CH = EVA.CRATE_H, under = _salvageCrateAt(at.x, at.y);      // one thing lights up: what a click would take
    CombatManager.salvage.crates.forEach(k => {
      /* IT DOES NOT VANISH (update374, jj 22.12: „skrzynia i trup nie powinny znikać, jak je przeszukamy”): emptied, it drifts
         on — the crate open, the body as he was — dimmer, marked, and no longer a thing to click */
      const done = k.state === 'taken';
      const body = k.kind === 'body';
      const y = k.y + Math.sin(t * 1.3 + k.phase) * 2;
      if (k.state === 'towed') { _drawTow(ctx, k, t); return; }
      const hot = under === k, _i3 = typeof Iso !== 'undefined' && Iso.on();
      if (hot && _i3 && !(done && !(body && sel.length))) { const go = sel.filter(c => c && !c.isPet && !c.dead).length > 0, H_ = go ? _salvageHatch() : null; Iso.sight(ctx, k.x, y, body ? 30 : 84, body ? 40 : 46, t, !go ? null : body ? (done ? 'BAG HIM' : 'SEARCH') : k.state === 'open' ? 'OPEN' : 'CUT IT OPEN', H_ ? { x: H_.x, y: H_.y } : null); }      // (update411)
      ctx.save();
      if (done) ctx.globalAlpha = body && hot && sel.length ? 1 : 0.7;
      if (_i3 && !body) Iso.crate(ctx, k, k.x, y, t, hot);
      const _i3body = _i3 && body && !!k.who && Iso.outside(ctx, k.who, k.x, y, 'drift', t, t * 0.25 + k.phase);
      ctx.translate(k.x, y);
      ctx.rotate(body ? t * 0.25 + k.phase : Math.sin(t * 0.7 + k.phase) * 0.12);
      if (_i3body) { /* the sight is on him already (update411) */ }
      else if (body && k.who?.draw) {
        // a dead man of theirs, turning slowly in the dark (update187)
        const w = k.who, ox = w.x, oy = w.y, od = w.dead, nb = w._noHpBar;
        w.x = 0; w.y = 10; w._noHpBar = true; w._noTag = true;          // a body: no health boxes over him (update208)
        try { w.draw(ctx); } catch (e) { /* a picture only */ }
        w.x = ox; w.y = oy; w._noHpBar = nb; w._noTag = false; void od;
        _drawFrost(ctx, k, t);
        if (hot) { ctx.strokeStyle = '#ffd700'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.stroke(); }
      } else if (_drawPaintedCrate(ctx, k, t, hot)) {
        /* the house's own container (update330): shut, being cut, open — its lights blinking while it is shut */
      } else {
        // a big cargo crate (update187: was 22×16): ribs, a stencil, hazard stripes
        ctx.fillStyle = k.state === 'open' || done ? '#2a3a2e' : '#3a3f4c';
        ctx.fillRect(-CW / 2, -CH / 2, CW, CH);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        for (let i = -CW / 2 + 6; i < CW / 2; i += 10) ctx.fillRect(i, -CH / 2, 2, CH);
        ctx.strokeStyle = hot ? '#ffd700' : (k.state === 'open' ? '#1aff8c' : '#8a94a8');
        ctx.lineWidth = hot ? 2 : 1;
        ctx.strokeRect(-CW / 2, -CH / 2, CW, CH);
        ctx.fillStyle = 'rgba(255,176,32,0.8)';
        for (let i = -CW / 2 + 2; i < CW / 2 - 1; i += 7) ctx.fillRect(i, -CH / 2, 3, 5);
        ctx.fillStyle = 'rgba(200,216,240,0.35)'; ctx.font = 'bold 7px Share Tech Mono, monospace'; ctx.textAlign = 'center';
        ctx.fillText('CARGO', 0, 6);
      }
      ctx.restore();
      // cut progress / label
      /* update369 (jj 18.12: „za duży pasek pokazujący czas lutowania — zrób mały bar postępu”): a small bar over the crate
         or the body, not a ring round all of it */
      if (!CUT_BAR.TOP) if (k.cutT > 0 && k.state === 'sealed') {
        const p = Utils.clamp(k.cutT / (body ? EVA.BODY_CUT : SALVAGE.CUT_SECONDS), 0, 1);
        const bw = CUT_BAR.W, bx = Math.round(k.x - bw / 2), by = Math.round(y - CH / 2 - CUT_BAR.GAP);
        ctx.fillStyle = 'rgba(7,8,15,0.85)'; ctx.fillRect(bx - 1, by - 1, bw + 2, CUT_BAR.H + 2);
        ctx.fillStyle = '#ffd700'; ctx.fillRect(bx, by, Math.round(bw * p), CUT_BAR.H);
      }
      ctx.font = '8px Share Tech Mono, monospace';
      ctx.textAlign = 'center';
      const ours = body && k.who?.isPlayer, act = hot && sel.length > 0 && !k.by && !_bodyMenu;
      const ty = y + (body ? 32 : CH / 2 + 12);
      if (act) {                                             // what the buttons do, on a tag of its own (update395)
        const L = body ? (done ? ['CLICK · BAG HIM'] : ['CLICK · SEARCH', 'RIGHT CLICK · SEARCH / BAG']) : [k.state === 'open' ? 'CLICK · OPEN' : 'CLICK · CUT IT OPEN']; if (_i3) L.shift();      // (its plate over it says the first: Iso.sight, update411)
        ctx.font = 'bold 9px Share Tech Mono, monospace';
        const w = Math.max(0, ...L.map(q => ctx.measureText?.(q)?.width ?? q.length * 5)) + 14, h = 7 + L.length * 11;
        if (_i3) { ctx.shadowColor = 'rgba(0,0,0,0.95)'; ctx.shadowBlur = 4; }      // words alone, no black plate (update406, jj 30.12: „czarne tło … wyrzuć to")
        else { ctx.fillStyle = 'rgba(8,10,20,0.90)'; ctx.beginPath(); ctx.roundRect(k.x - w / 2, ty - 9, w, h, 3); ctx.fill(); ctx.strokeStyle = 'rgba(255,215,128,0.75)'; ctx.lineWidth = 1; ctx.stroke(); }
        L.forEach((q, i) => { ctx.fillStyle = i ? '#b9c6da' : '#ffd780'; ctx.fillText(q, k.x, ty + 2 + i * 11); }); ctx.shadowBlur = 0;
      } else if (_bodyMenu?.crate !== k.id) {                    // the wheel over him has his name already
        ctx.fillStyle = ours ? '#ffd27a' : done ? '#6a7890' : k.state === 'open' ? '#1aff8c' : body ? '#ffb0a0' : '#c8d8f0';
        ctx.fillText(k.by ? k.by.name.toUpperCase() : done ? (body ? (ours ? `${k.who.name.toUpperCase()} · SEARCHED` : 'SEARCHED') : 'EMPTY')
                     : k.state === 'open' ? 'OPEN' : body ? (ours ? k.who.name.toUpperCase() : 'BODY') : 'SEALED', k.x, ty);
      }
    });
    CombatManager.salvage.men.forEach(m => {
      if (m.phase === 'muster') return;
      if (m._push) Eva.drawJet(ctx, m, m._push);       // his jets, when he flies by hand (update187)
      if (!(typeof Iso !== 'undefined' && Iso.on() && Iso.outside(ctx, m.c, m.x, m.y, _isoOut(m), t))) m.c.draw(ctx);
      // His bottle, over his head, always — it is the clock of the trip.
      const max = m.c.airMax ? m.c.airMax() : 0;
      if (max > 0 && typeof Iso !== 'undefined' && Iso.on()) Iso.bar(ctx, m.c.x, m.c.y, (m.c.air ?? max) / max, 34, (m.c.air ?? max) / max < 0.34 ? '#ff2d44' : '#4db8ff', 26);
      else if (max > 0) {
        const f = Utils.clamp((m.c.air ?? max) / max, 0, 1);
        ctx.fillStyle = 'rgba(13,17,32,0.85)';
        ctx.fillRect(m.c.x - 12, m.c.y - 30, 24, 4);
        ctx.fillStyle = f < 0.34 ? '#ff2d44' : '#4db8ff';
        ctx.fillRect(m.c.x - 12, m.c.y - 30, 24 * f, 4);
      }
    });
    /* THE CUT'S BAR LAST, OVER HIS HEAD (update381, jj 23.12: „ten bar lutowania jest zasłonięty przez załoganta”): it was
       drawn with the crate, and the man at the crate stood on it. Above his air, a little bigger, a torch before it. */
    if (CUT_BAR.TOP) CombatManager.salvage.crates.forEach(k => {
      if (!(k.cutT > 0) || k.away || k.state === 'towed' || (k.state !== 'sealed' && k.job !== 'bag')) return;
      const p = Utils.clamp(k.cutT / (k.kind === 'body' ? EVA.BODY_CUT : SALVAGE.CUT_SECONDS), 0, 1);
      if (typeof Iso !== 'undefined' && Iso.on()) { Iso.bar(ctx, k.x, k.y, p, 46, '#ffd24a', 46); return; }      // no black under it, and upright (update399, jj 29.12 06:32)
      const w = 52, h = 6, x = Math.round(k.x - w / 2) + 7, y = Math.round(k.y - 48);
      ctx.fillStyle = 'rgba(7,8,15,0.92)'; ctx.fillRect(x - 18, y - 5, w + 21, h + 10);
      ctx.strokeStyle = '#ffd700'; ctx.lineWidth = 1; ctx.strokeRect(x - 1.5, y - 1.5, w + 3, h + 3);
      ctx.fillStyle = '#ffd700'; ctx.fillRect(x, y, Math.round(w * p), h);
      if (typeof UIKit !== 'undefined') UIKit.icon(ctx, k.job === 'bag' ? 'bodybag' : k.kind === 'body' ? 'info' : 'fire', x - 10, y + h / 2, 12, '#ffd27a');
    });
  }
  /** A man in his bag on the line behind the one who brings him home (update395). */
  function _drawTow(ctx, k, t) {
    const m = CombatManager.salvage?.men.find(q => q.tow === k), im = typeof Assets !== 'undefined' ? Assets.get?.('item_body_bag') : null;
    const f = m?.c?._facing ?? 1, y = k.y + Math.sin(t * 1.7 + k.phase) * 1.5;
    ctx.save();
    if (m) { ctx.strokeStyle = 'rgba(210,222,240,0.75)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(m.c.x - 4 * f, m.c.y - 8); ctx.quadraticCurveTo((m.c.x + k.x) / 2, Math.max(m.c.y, y) + 3, k.x + 14 * f, y - 1); ctx.stroke(); }
    ctx.translate(k.x, y); ctx.rotate(Math.sin(t * 1.1 + k.phase) * 0.08);
    if (im && im.width > 0) {                                // a pale rim: a black bag on a black sky
      const w = 44, h = w * im.height / im.width; ctx.shadowColor = 'rgba(214,230,255,0.95)'; ctx.shadowBlur = 5; ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.shadowBlur = 0; ctx.drawImage(im, -w / 2, -h / 2, w, h);
    }
    else { ctx.fillStyle = '#39414f'; ctx.beginPath(); ctx.roundRect(-15, -5, 30, 10, 5); ctx.fill(); ctx.strokeStyle = '#8a94a8'; ctx.lineWidth = 1; ctx.stroke(); }
    ctx.restore();
  }

  /* THE HOUSE'S CONTAINER (update330, jj 13.12 22:28: „kontener do lootu mamy otwarty i zamknięty, aby było widać, jak
     otworzymy i zlutujemy; w kontenerach zrób migające światełka”): `crate_<house>_{sealed,cut,open}` cut from jj's sheet.
     Being cut (a man on it, the bar filling): the cut picture, and the torch's sparks thrown off the latch. Shut: two
     marker lights on its corners blinking in turn, and the beacon over the lid. Open: dark. */
  const CRATE_LIGHTS = { period: 1.1, beacon: 0.55 };
  function _crateArtState(k) {
    if (k.state === 'open' || k.state === 'taken') return 'open';
    return (k.cutT > 0 || k.by) ? 'cut' : 'sealed';
  }
  function _crateLights(k, t) {
    if (_crateArtState(k) === 'open') return [];
    const W = EVA.CRATE_W, H = EVA.CRATE_H, on = Math.floor((t + k.phase) / (CRATE_LIGHTS.period / 2)) % 2;
    const col = { terra: '#ffb030', aquarius: '#3ef0e0', phoenix: '#ff3a2a', pegasus: '#8fd0ff' }[k.house] ?? '#ffb030';
    return [
      { x: -W / 2 + 5, y: -H / 2 + 6, col, lit: on === 0 },
      { x:  W / 2 - 5, y: -H / 2 + 6, col, lit: on === 1 },
      { x: 0, y: -H / 2 - 1, col: '#ff3030', lit: ((t + k.phase) % CRATE_LIGHTS.period) < CRATE_LIGHTS.beacon * 0.3, beacon: true },
    ];
  }
  function _drawPaintedCrate(ctx, k, t, hot) {
    if (typeof Iso !== 'undefined' && Iso.on()) return true;                  // drawn already, in its own view (update398)
    if (!k.house || !Assets.get || Assets.source?.(`crate_${k.house}_sealed`) !== 'file') return false;
    const st = _crateArtState(k), img = Assets.get(`crate_${k.house}_${st}`);
    if (!img || !(img.width > 0)) return false;
    const W = EVA.CRATE_W, h = W * img.height / img.width;
    ctx.drawImage(img, -W / 2, -h / 2, W, h);
    if (hot) { ctx.strokeStyle = '#ffd700'; ctx.lineWidth = 1.5; ctx.strokeRect(-W / 2 - 2, -h / 2 - 2, W + 4, h + 4); }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const L of _crateLights(k, t)) {
      if (!L.lit) continue;
      const r = L.beacon ? 5 : 3.5;
      const g = ctx.createRadialGradient ? ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, r * 2) : null;
      if (g) { g.addColorStop(0, L.col); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(L.x, L.y, r * 2, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = '#ffffff'; ctx.fillRect(L.x - 0.8, L.y - 0.8, 1.6, 1.6);
    }
    /* the torch at the latch: sparks thrown off it while somebody cuts */
    if (st === 'cut' && k.by) {
      for (let i = 0; i < 7; i++) {
        const a = ((t * 9 + i * 1.7) % 1), ang = -0.6 + i * 0.35 + Math.sin(t * 13 + i) * 0.3;
        const sx = W * 0.22 + Math.cos(ang) * a * 16, sy = -2 + Math.sin(ang) * a * 12 + 10 * a * a;
        ctx.fillStyle = `rgba(255,${190 + Math.round(60 * (1 - a))},90,${1 - a})`;
        ctx.fillRect(sx - 1, sy - 1, 2, 2);
      }
      ctx.fillStyle = `rgba(255,240,200,${0.6 + 0.4 * Math.sin(t * 40)})`;
      ctx.beginPath(); ctx.arc(W * 0.22, -2, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    return true;
  }

  /** Draw crew in transit + the breach progress arc */
  function _drawParty(ctx, party) {
    if (typeof Iso !== 'undefined' && Iso.on() && !party.sleeve) {          // upright, in their helmets, the lock's bar over the first of them (update399)
      const out = party.members.filter(m => ['glide', 'wait'].includes(m.phase) && !m.hidden && !((m.hideT ?? 0) > 0)); out.forEach(m => { Iso.outside(ctx, m.c, m.x, m.y, m.phase === 'wait' && !party.doorBroken ? 'weld' : 'fly', 0); Iso.vitals(ctx, m.c, m.x, m.y); });
      const w = out.find(m => m.phase === 'wait'); if (w && !party.doorBroken) Iso.bar(ctx, w.x, w.y, party.breachT / party.breachNeed, 42); return;
    }
    party.members.forEach(m => {
      if (m.phase === 'muster' || m.phase === 'cancelled' || m.phase === 'inside') return;
      if (party.sleeve && _wreckMode && _enemyShip?._sleeve) return;   // drawn inside the sleeve, under the hulls (update333)
      m.c.draw(ctx);
    });
    if (!party.doorBroken &&
        party.members.some(m => m.phase === 'wait')) {
      const p = Utils.clamp(party.breachT / party.breachNeed, 0, 1);
      ctx.beginPath();
      ctx.arc(party.entryDoor.x, party.entryDoor.y, 16,
              -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
      ctx.strokeStyle = '#ffd700';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  function _partyArrive(party, targetShip, label) {
    const rooms = targetShip.rooms.filter(r => r.system);
    party.crew.forEach((c, i) => {
      const room = rooms.length ? rooms[(i + (targetShip.weaponRooms[0] ? 0 : 1)) % rooms.length]
                                : targetShip.rooms[0];
      const spot = targetShip.weaponRooms[0] && i === 0 ? targetShip.weaponRooms[0] : room;
      c.x = spot.cx + Utils.randFloat(-14, 14);
      c.y = spot.cy + spot.h * 0.15;
      c.roomId = spot.id;
      c.homeRoomId = spot.id;
      targetShip.addCrew(c);
    });
    UI.notify(label, 'alert');
    Audio.sfx.bossWarning?.();
  }

  /** Survivors head home the moment a fight ends any way at all */
  /** A thawed runaway who never got off their hull (update268): he goes down with it, or stays theirs — not ours. */
  function _leaveRunaway(c, opts) {
    if (_enemyShip) _enemyShip.crew = _enemyShip.crew.filter(k => k !== c);
    c._escapee = false;
    if (opts.aboardLost && !c.dead) c.killOutright(opts.aboardLost);
    UI.notify(`${c.name} never made it off their hull.`, 'warn');
  }
  function _recoverBoarders(opts = {}) {
    /* opts.aboardLost / opts.flightLost (update93b): a reason, and the men
       on the enemy deck / in the pod are LOST for it instead of coming
       home — a hull blown up under them, or a jump that left them. */
    const lost = [];
    const lose = (c, why) => {
      if (!c || c.dead) return;
      c.killOutright(why);
      lost.push(c);
    };
    // Clear the parties FIRST so the update loop can't re-process them
    // this frame (that caused boarders to "fly out again" on victory).
    const party = _boardingParty;
    _boardingParty = null;
    /* THEIR BOARDERS FIGHT ON (update105, jj). When their hull goes, the
       men they already sent are not tidied away with it — update54 meant
       the battle to wait for them, and this sweep threw them out of the
       airlock the same moment. `keepIntruders`: the ones on our deck stay
       and fight, the ones between the hulls keep coming; only those
       still walking to THEIR airlock go down with their ship. */
    if (opts.keepIntruders && _enemyParty) {
      _enemyParty.members.forEach(m => {
        if (m.phase === 'muster') {
          m.phase = 'cancelled';
          if (!m.c.dead) m.c.killOutright('went down with their ship');
        }
      });
    } else {
      _enemyParty = null;
    }
    // A recall in progress had its own airlock cycled open (not
    // smashed) — reseal it since the flight is being cut short here.
    if (party && party.recall && party.doorBroken) party.entryDoor.mode = 'closed';

    const seen = new Set();
    // Anyone still in transit turns around and climbs back in.
    if (party) {
      party.members.forEach(m => {
        if (m.phase === 'cancelled' || m.c.dead) return;
        if (seen.has(m.c)) return;
        seen.add(m.c);
        // If they'd already boarded the enemy, pull them off it first.
        if (_enemyShip) _enemyShip.crew = _enemyShip.crew.filter(k => k !== m.c);
        const inPod = m.phase !== 'inside' && m.phase !== 'muster';
        /* A RUNAWAY STILL ON THEIR DECK IS NOT OURS (update268, jj 27.11: „jak rozmrozimy u przeciwnika zamrożonego
           załoganta, to mimo że nie uciekł do nas, a my zniszczyliśmy statek przeciwnika, dostajemy go — tylko wtedy,
           kiedy uciekinier ucieknie do nas na statek, zostaje"): only a man who got off their hull comes with us. */
        if (m.c._escapee && m.phase === 'muster') { _leaveRunaway(m.c, opts); return; }
        if (inPod && opts.flightLost) { lose(m.c, opts.flightLost); return; }
        if (m.phase === 'inside' && opts.aboardLost) { lose(m.c, opts.aboardLost); return; }
        _returnBoarder(m.c);
      });
    }
    // Anyone who made it onto the enemy hull comes home too (the
    // fallen stay behind on the wreck).
    if (_enemyShip) {
      /* A SURVIVOR comes home only on somebody's shoulders (update90b);
         one nobody picked up is left on the hulk. Done before the party,
         while his bearer still has him. */
      _enemyShip.crew.filter(c => c._survivor).forEach(c => {
        const b = c.carriedBy;
        if (!c.dead && b && b.alive && b.isPlayer && b.carrying === c) _rescueSurvivor(c);
        else {
          _enemyShip.crew = _enemyShip.crew.filter(k => k !== c);
          if (!c.dead) UI.notify('The survivor was left on the wreck.', 'warn');
        }
      });
      _enemyShip.crew.filter(c => c.isPlayer).forEach(c => {
        _enemyShip.crew = _enemyShip.crew.filter(k => k !== c);
        if (seen.has(c)) return;      // already handled above
        seen.add(c);
        if (c.dead) return;
        if (c._escapee) { _leaveRunaway(c, opts); return; }   // update268: he never got off their hull
        if (opts.aboardLost) lose(c, opts.aboardLost);
        else _returnBoarder(c);
      });
    }
    if (lost.length) {
      const why = opts.aboardLost || opts.flightLost;
      UI.notify(lost.length === 1 ? `${lost[0].name} ${why}.` : `${lost.length} of our boarders ${why}.`, 'alert');
    }
    if (!opts.keepIntruders) _purgeIntruders();
  }

  /* THE ENEMY DOES NOT GET TO STAY (update42).
     `_recoverBoarders` pulled OUR people off the enemy hull but there
     was no mirror image: an enemy boarder still standing aboard your
     ship when the fight ended simply remained in `_playerShip.crew`
     forever. He got a roster row, he was selectable and orderable, he
     was counted at the docking bay and BANKED INTO YOUR BARRACKS, and
     he was written into the save. Whoever is left of the boarding party
     when their ship is gone goes out with it.
     An infestation is not touched by this, and does not need to be
     spared by name any more (update84): the rats and spiders are in
     `ship.pests`, not in the crew list this sweeps. */
  function _purgeIntruders() {
    if (!_playerShip) return;
    /* THEIR DEAD STAY WHERE THEY FELL (update185, jj 31.10: "naprawa
       znikających ciał przeciwników"). Only the living are thrown out; a
       body is ours to vent, bag or search — and it rots if left. The save
       and the dock already take only our own (`isPlayer`). */
    /* …AND A MAN STILL FALLING IS A BODY IN A MOMENT (update253, jj 22.11: „ciał znów przeciwnik po abordażu nie
       zostawił"): the last boarder killed ends the fight while his fall is still playing — he was thrown out with the
       living and left no body. Only the standing go out of the airlock. */
    /* …AND A MAN ALREADY DOWN DIES OF IT WHERE HE LIES (update287, jj 2.12: the second body „zniknęło" when the fight
       ended — a beaten boarder is not thrown out with the standing; he is a body to search). */
    _playerShip.crew.filter(c => !c.isPlayer && !c.isPrisoner && !c.isPet && !c.dead && !c.dying && c.down)
      .forEach(c => c.killOutright?.());
    const intruders = _playerShip.crew.filter(c => !c.isPlayer && !c.dead && !c.dying);
    if (!intruders.length) return;
    const alive = intruders.length;
    _playerShip.crew = _playerShip.crew.filter(c => !intruders.includes(c));
    intruders.forEach(c => {
      if (c.carriedBy) c.carriedBy.carrying = null;
      if (c.carrying)  c.carrying.carriedBy = null;
      _playerShip.elevators?.release?.(c);
    });
    _playerShip.crew.forEach(c => {
      if (intruders.includes(c.carrying)) c.carrying = null;
      if (intruders.some(i => i.id === c._rescueId)) c._rescueId = null;
    });
    if (alive) {
      UI.notify(alive === 1 ? 'The last boarder is thrown out of the airlock.'
                            : `${alive} enemy boarders are thrown out of the airlock.`, 'good');
    }
  }

  /* ══ THE SURVIVOR ON A WRECK (update90b) ═══════════════════
   * See wreck.js WRECK_SURVIVOR_SHARE. One of our boarders walking into
   * his compartment with free hands lifts him; carried into the
   * compartment we docked at, he is handed across to our ship — down,
   * bandaged, and on the roster, for our own people to take to the
   * medbay. While he is on somebody's shoulders the hulk is not done:
   * the player is not robbed of him by searching the last room first. */
  function _wreckDockRoomId() {
    if (!_enemyShip || !_playerShip) return null;
    const facingRight = _playerShip.worldX < _enemyShip.worldX;
    const door = _enemyShip.doors.filter(d => d.isAirlock)
      .sort((a, b) => facingRight ? a.x - b.x : b.x - a.x)[0];
    return door ? door.roomA : null;
  }
  /** Every compartment with a hatch on our side (update215): the party may come in by any of them, and a
   *  survivor carried into any of them is handed across. */
  function _wreckDockRoomIds() {
    if (!_enemyShip || !_playerShip) return [];
    return [...new Set(_sideLocks(_enemyShip, _enemyShip.worldX < _playerShip.worldX).map(d => d.roomA).filter(Boolean))];
  }

  function _survivorCarried() {
    return !!_enemyShip?.crew.some(c => c._survivor && !c.dead && c.carriedBy);
  }

  function _survivorTick() {
    const s = _enemyShip.crew.find(c => c._survivor && !c.dead);
    if (!s) return;
    const b = s.carriedBy;
    if (!b) {
      const bearer = _enemyShip.crew.find(c => c.isPlayer && c.alive && !c._survivor &&
        !c.isPet && !c.carrying && !c._ridingShaft && c.roomId === s.roomId && c.inRoom !== false);
      if (!bearer) return;
      s.carriedBy = bearer; bearer.carrying = s;
      UI.notify(`${bearer.name} has a SURVIVOR on his shoulders — carry him to a hatch on our side.`, 'good');
      return;
    }
    if (!b.alive || b.carrying !== s || !_enemyShip.crew.includes(b)) {
      if (b.carrying === s) b.carrying = null;
      s.carriedBy = null;
      return;
    }
    s.x = b.x; s.y = b.y - 10; s.roomId = b.roomId;
    if (b.roomId && (b.roomId === _enemyShip.dockRoomId || (_enemyShip.dockRoomIds ?? []).includes(b.roomId))) _rescueSurvivor(s);
  }

  function _rescueSurvivor(s) {
    const b = s.carriedBy;
    if (b && b.carrying === s) b.carrying = null;
    s.carriedBy = null;
    _enemyShip.crew = _enemyShip.crew.filter(k => k !== s);
    // Our hatch facing the hulk.
    const facingRight = _playerShip.worldX < _enemyShip.worldX;
    // our hatch nearest the one he came out of (update215)
    const door = _sideLocks(_playerShip, facingRight).sort((a, c) => _flyTo(a, s) - _flyTo(c, s))[0];
    const room = (door && _playerShip.getRoomById(door.roomA)) || _playerShip.rooms[0];
    s._survivor = false;
    s.roomId = room.id; s.homeRoomId = room.id; s.inRoom = true;
    s.x = room.cx + Utils.randFloat(-12, 12);
    s.y = _playerShip.floorWalkY(room.floor, room.cy);
    s._waypoints = [];
    _playerShip.addCrew(s, true);
    const spec = Object.entries(s.skills ?? {}).find(([, v]) => v.level >= MAX_SKILL_LEVEL);
    const label = spec ? (SKILL_DEFS[spec[0]]?.label ?? spec[0]) : 'a';
    UI.notify(`${s.name} is aboard — a ${label} specialist. Get them to the medbay.`, 'good');
  }

  function _returnBoarder(c) {
    const room = _playerShip.getRoomById(_playerShip.getSystem('medbay')?.roomId)
              ?? _playerShip.rooms[0];
    c.x = room.cx + Utils.randFloat(-16, 16);
    c.y = room.cy + 8;
    c.roomId = room.id; c.homeRoomId = room.id;
    c._waypoints = []; c.task = TASK.IDLE;
    c._ordered = false; c.carrying = null; c.carriedBy = null;
    // Whatever cabin they were flagged into before they left, they are
    // out of it now — including a shaft on the ENEMY hull.
    _playerShip.elevators?.release?.(c);
    _enemyShip?.elevators?.release?.(c);
    c._ridingShaft = null; c._elevatorArrived = false;
    c._pathRetryCd = 0;
    _playerShip.addCrew(c);
    UI.notify(`${c.name} is back aboard.`, 'good');
  }

  /** Every living crew member LOYAL to the player, wherever they are:
   *  aboard our ship, mid-flight in a boarding pod, or fighting on the
   *  enemy hull. Used so a full-crew boarding action doesn't read as
   *  "everyone died" and end the game. */
  /**
   * EVERY LIVING SOUL LOYAL TO THEM, WHEREVER THEY ARE (update55).
   *
   * The mirror image of `_playerCrewAliveCount`, and it exists for the
   * same reason. "Their crew is wiped out" was asked as
   * `_enemyShip.crew.filter(...).length === 0` in two places, and that
   * is only true of the men standing on THEIR deck — so the moment
   * their boarding party stepped out of the airlock (which removes them
   * from `fromShip.crew` and does not add them to ours until they
   * arrive) their hull read as empty, the DERELICT HULK offer came up,
   * and the battle was over while an axe party was drifting across the
   * gap towards us.
   *
   * Three places to look, exactly like ours: their deck, the void, and
   * our deck.
   */
  /**
   * WHAT AN ENEMY COMMANDER IS WORTH (update63).
   *
   * ONE figure. Alive he pays this; dead his body pays half, and the
   * half is computed from this rather than written down beside it —
   * two hand-written prices for one man would drift apart the first
   * time either was balanced, and the player would learn that the
   * numbers on the two buttons cannot be trusted against each other.
   *
   * Rank is what it keys off, because rank is what he already has:
   * a Master Lord is a name worth carrying home, a Recruit is not.
   */
  function _commanderBounty(cap) {
    if (!cap) return 0;
    /* A MAN ON THE LIST IS WORTH WHAT THE LIST SAYS (update64), not
       what this formula would make of his rank. The poster is the
       price — computing a second figure here would put one number on
       the wanted board in the base and a different one on the button
       in the fight. */
    if (cap.bounty > 0) return Math.round(cap.bounty);
    const sector = Save.getRun()?.sector ?? 1;
    const rank   = Math.max(1, cap.level ?? 1);
    return Math.round(40 + rank * 12 + sector * 10);
  }

  /** Take the enemy commander into the brig, or say why not. */
  function _lockUpCommander() {
    const cap = (typeof Commander !== 'undefined') ? Commander.enemy() : null;
    if (!cap || !_playerShip) return false;
    const ok = _playerShip.takePrisoner({
      id: cap.id, name: cap.name, bounty: _commanderBounty(cap),
      wantedId: cap.wantedId ?? null,
    });
    /* a man off the board in a slab: counted (update316, Act IV's COLD SLABS — Story.unmet `needsTakenAlive`) */
    if (ok && cap.wantedId) { _runCount('wantedCaught'); _runTaken(cap.wantedId); }
    UI.notify(ok
      ? `${cap.name} is in a cell. Keep the carbonite bay powered.`
      : `No free cell — ${cap.name} walks.`, ok ? 'good' : 'warn');
    return ok;
  }

  /**
   * The wreck of a wanted man leaves something to collect (update68).
   *
   * Shares `_bagCommander` with the "finish him in his cockpit" door,
   * so one man is worth one figure however he died — a second price
   * for a body blown up rather than shot down is exactly the drift
   * this project keeps deleting.
   */
  function _bagWantedCommander() {
    const cap = (typeof Commander !== 'undefined') ? Commander.enemy() : null;
    if (!cap || !cap.wantedId) return false;
    return _bagCommander();
  }

  /** Bag his body for the bounty office, if the hold has two cells. */
  function _bagCommander() {
    const cap = (typeof Commander !== 'undefined') ? Commander.enemy() : null;
    const hold = _playerShip?.cargo;
    if (!cap || !hold) return false;
    const ok = !!hold.add('body_bag',
      { name: cap.name, bounty: Math.round(_commanderBounty(cap) / 2),
        wantedId: cap.wantedId ?? null });
    /* …or his body in the hold (update316, Act IV's HE GOT OUT — `needsBroughtIn`) */
    if (ok && cap.wantedId) { _runCount('wantedBagged'); _runTaken(cap.wantedId); }
    UI.notify(ok
      ? `${cap.name}'s body is in the hold — two cells, and the yard pays for it.`
      : `No room in the hold for ${cap.name}'s body. It stays out there.`,
      ok ? 'good' : 'warn');
    return ok;
  }

  /**
   * Turn a rolled commander into a wanted man, sometimes.
   *
   * Returns the commander to seat — the same object, restamped, so
   * there is never a second record of him anywhere. His LEVEL and his
   * BOUNTY come off the list; the chips and picks the roll already
   * gave him stay, because those are the fight, not the identity.
   */
  /** The poster pinned to the node we are standing on, or null. */
  function _wantedOnThisNode() {
    const id = _sectorMap?.current?.()?.wantedId;
    return (id && typeof Save !== 'undefined' && Save.wantedById)
      ? Save.wantedById(id) : null;
  }

  function _seatWantedPirate(cap, sector) {
    if (!cap || typeof Save === 'undefined' || !Save.wantedById) return cap;
    /* ── THE NODE DECIDES, NOT A ROLL (update66) ──────────
     *
     * This used to roll 35% at the start of every fight, which made
     * the wanted list a lottery: the player found out who he had run
     * into once the shooting had started, and could not go looking for
     * anybody. The poster is pinned to a MAP NODE now, so the answer
     * to "is this his fight" is already on the map the player scanned
     * — and it is asked in exactly one place.
     *
     * A poster that has been handed in since the map was drawn simply
     * is not on the board any more, and `wantedById` says so.
     */
    const w = _wantedOnThisNode();
    if (!w) return cap;
    /* HIS RANK IS THE POSTER'S RANK. A commander rolled for the sector
       would throw away the levels an escape bought him — and the board
       would promise a harder man than the fight delivers. */
    if (w.level > (cap.level ?? 1) && Commander.rollEnemy) {
      cap = Commander.rollEnemy(sector, { level: w.level, race: w.race,
                                          chips: 1 + (w.escapes ?? 0) });
    }
    cap.name     = w.name;
    cap.race     = w.race || cap.race;
    cap.wantedId = w.id;
    cap.bounty   = w.bounty;
    Save.markSighted(w.id);
    _runCount('wantedMet');                                // Act IV's THE BOARD (update316)
    UI.notify((w.escapes > 0
      ? `WANTED: ${w.name} — and he has slipped a brig before. `
        + `Better ship, better crew, ${w.bounty} CC.`
      : `WANTED: ${w.name} — the yard pays ${w.bounty} CC for him alive.`), 'alert');
    return cap;
  }

  /* THE WARLORD IN THE CHAIR (update316, Act IV's THE WARLORD): a `boss` poster on this contract is the boss's commander —
     his name, his house, his price — and never a node (map.js `_seatWanted`). Seated as the boss node opens (the boss has
     no commander of its own); no poster, nobody (null). A boss never strikes: he comes home in a bag, on the boss's
     defeat (`_bagWantedCommander`). */
  function _seatWarlord(cap, sector) {
    if (typeof Save === 'undefined' || !Save.wanted || typeof Commander === 'undefined') return cap;
    const mission = Save.getRun?.()?.mission ?? null;
    const w = Save.wanted().find(x => x && x.boss && x.mission === mission);
    if (!w) return cap;
    if ((!cap || w.level > (cap.level ?? 1)) && Commander.rollEnemy) cap = Commander.rollEnemy(sector, { level: w.level, race: w.race });
    if (!cap) return cap;
    cap.name     = w.name;
    cap.race     = w.race || cap.race;
    cap.wantedId = w.id;
    cap.bounty   = w.bounty;
    Save.markSighted(w.id);
    _runCount('wantedMet');
    UI.notify(`WANTED: ${w.name} himself is in the chair — the yard pays ${Math.round(w.bounty / 2)} CC for his body.`, 'alert');
    return cap;
  }

  function _enemyCrewAliveCount() {
    /* ON HIS FEET, not merely breathing — `alive` is false for a man who
       has gone down, and that is deliberate: update42 fixed a soft-lock
       where the last defender going DOWN instead of dying meant the
       boarding action could never resolve. This function widens WHERE we
       look, never WHO counts. */
    /* A MAN IN THEIR OWN CELL IS NOT A DEFENDER (update72). Counting
       him would mean their decks are never "cleared", so the derelict
       branch — and the commander's surrender with it — could never
       fire on a hull that happened to be carrying prisoners. */
    let n = _enemyShip
      ? _enemyShip.crew.filter(c => !c.isPlayer && !c.isPrisoner && c.alive).length
      : 0;
    if (_enemyParty) {
      // 'muster' members are still standing on their own deck, counted above.
      n += _enemyParty.members.filter(m =>
        m.phase !== 'cancelled' && m.phase !== 'muster' &&
        m.c && m.c.alive).length;
    }
    if (_playerShip) {
      n += _playerShip.crew.filter(c =>
        !c.isPlayer && c.alive).length;
    }
    return n;
  }

  /* WHO ANSWERS FOR THE VOID. CombatManager decides when a battle is
     over, but the men crossing between the hulls are game.js's — so
     game.js hands it the counter, once, at load. Installed here rather
     than in init() so the rule holds in tests too, which never boot the
     whole game. */
  if (typeof CombatManager !== 'undefined') {
    CombatManager.inFlightIntruders = () => (_enemyParty
      ? _enemyParty.members.filter(m => m.phase !== 'cancelled' &&
                                        m.phase !== 'muster' &&
                                        m.c && m.c.alive).length
      : 0);
  }

  function _playerCrewAliveCount() {
    // Boarders and loose SPIDERS both live in _playerShip.crew — only
    // your own people count, or a ship full of spiders would read as
    // "still crewed" after they had killed everybody.
    /* …NOR A ROBOT (update259, autoplay: three men dead, one robot standing in a dark engine room with its charger
       wrecked — the run never ended and never could): a ship is crewed by people. */
    let n = _playerShip
      ? _playerShip.crew.filter(c => c.isPlayer && !c.dead && !c.dying && !c.isPassenger && !c.isRobot).length : 0;   // a passenger does not keep her crewed (update162)
    if (_boardingParty) {
      // 'muster' members are still counted in _playerShip.crew above;
      // only count boarders who have already LEFT the ship (fly/wait).
      n += _boardingParty.members.filter(m =>
        m.phase !== 'cancelled' && m.phase !== 'muster' &&
        !m.c.dead && !m.c.dying && !m.c.isRobot).length;
    }
    if (_enemyShip) {
      // A survivor on a wreck is not one of ours until he is aboard (update90b).
      n += _enemyShip.crew.filter(c =>
        c.isPlayer && !c._survivor && !c.dead && !c.dying && !c.isRobot).length;
    }
    // …and the men out in the wreckage (update93b).
    if (CombatManager.salvage) n += CombatManager.salvage.men.filter(m => m.phase !== 'muster' && !m.c.dead && !m.c.dying && !m.c.isRobot).length;
    return n;
  }

  /** Snapshot every living crew member's current room (FTL "save stations") */
  function _saveStations() {
    if (!_playerShip) return;
    if (_orderRefused('save')) return;
    _payOrder('save');
    _savedStations = new Map();
    _playerShip.crew.forEach(c => {
      if (!c.dead && c.roomId) _savedStations.set(c.id, c.roomId);
    });
    Audio.sfx.uiClick();
    UI.notify('Crew positions saved', 'good');
  }

  /** Send everyone back to their saved rooms (FTL "return to stations") */
  function _returnToStations() {
    if (!_playerShip) return;
    if (_orderRefused('return')) return;
    if (!_savedStations || !_savedStations.size) {
      UI.notify('No saved positions — use SAVE first', 'warn');
      return;
    }
    let sent = 0;
    /* Everyone returning to one room gets a DIFFERENT slot — console,
       then left, then right. This used to send every one of them to
       room.cx/room.cy, so three crew stacked on the exact same pixel;
       then it counted returnees per room, which still ignored anyone
       already standing in there who was NOT recalled. Group them by
       room and let the ship allocate. */
    const byRoom = new Map();
    _playerShip.crew.forEach(c => {
      if (c.dead || c.dying) return;
      const roomId = _savedStations.get(c.id);
      const room   = roomId ? _playerShip.getRoomById(roomId) : null;
      if (!room) return;
      if (!byRoom.has(room.id)) byRoom.set(room.id, { room, movers: [] });
      byRoom.get(room.id).movers.push(c);
    });
    byRoom.forEach(({ room, movers }) => {
      const picks = _playerShip.allocStationSlots(room, movers);
      movers.forEach((c, i) => {
        _salvageOff(c);
        c.homeRoomId = room.id;          // idle logic keeps them there
        c.moveToOnShip(_playerShip, ..._playerShip.stationSlot(room, picks[i]));
        sent++;
      });
    });
    Audio.sfx.uiClick();
    if (sent) { _payOrder('return'); UI.notify('Crew returning to stations', 'info'); }
  }

  /* FILLING THE TANKS FROM THE HOLD (update242): not while a fight is on — after it, on the map, in a port, at the base */
  function _feedAllowed() {
    if (STATE === 'combat') return !CombatManager.inProgress();
    return ['map', 'station', 'base', 'loot', 'event'].includes(STATE);
  }
  function _toggleTankFeed(kind) {
    if (!_playerShip || typeof Tanks === 'undefined' || !Tanks.setFeed) return;
    const name = kind === 'air' ? 'air' : 'He2';
    Audio.sfx.uiClick?.();
    if (_playerShip.tankFeed?.[kind]) { Tanks.setFeed(_playerShip, kind, false); UI.notify(`${name} tank: filling stopped.`, 'info'); return; }
    const r = Tanks.setFeed(_playerShip, kind, true, _feedAllowed());
    if (r === true) UI.notify(`${name} tank: filling from the hold…`, 'good');
    else UI.notify(`${name} tank — ${r}.`, 'warn');
  }
  function _feedTick(dt) {
    if (!_playerShip?.tankFeed || typeof Tanks === 'undefined' || !Tanks.feedTick) return;
    const r = Tanks.feedTick(_playerShip, dt, _feedAllowed());
    if (r.he2) _syncFuel();
    r.stopped.forEach(({ kind, why }) => UI.notify(`${kind === 'air' ? 'Air' : 'He2'} tank: ${why} — the lever drops.`, why === 'the tank is full' ? 'good' : 'info'));
  }

  /** Handle clicks on the FTL-style bottom power bar (pips + weapons) */
  function _handlePowerBarClick() {
    if (!_playerShip) return false;
    const zones = Renderer.getPowerClickZones();
    const mx = Input.mouse.x, my = Input.mouse.y;
    // The log window's toggle (update88) — in a fight, where the window is.
    if (STATE === 'combat' && UI.logClick?.(mx, my)) return true;
    for (const z of zones) {
      if (!Utils.pointInRect(mx, my, z.x, z.y, z.w, z.h)) continue;
      if (z.specialOrder) { _giveOrder(z.specialOrder); return true; }
      if (z.tablet)       { _useTablet(z.tablet, STATE === 'combat' ? 'combat' : 'map'); return true; }
      if (z.bookOpen)     { if (_commander) { _B().open = true; Audio.sfx.uiClick?.(); } return true; }
      if (z.mfdStep)    { if (typeof ShipConsole !== 'undefined') ShipConsole.mfdStep(_playerShip, z.mfdStep); Audio.sfx.uiClick?.(); return true; }   // update223
      if (z.tankFeed)   { _toggleTankFeed(z.tankFeed); return true; }   // update242: the TANK lever
      if (z.crewSave)   { _saveStations();     return true; }
      if (z.crewReturn) { _returnToStations(); return true; }
      if (z.doorsOpen)  { _setAllDoors(true);  return true; }
      if (z.doorsClose) { _setAllDoors(false); return true; }
      if (z.sysIndex !== undefined) {
        const sys = _playerShip.systems[z.sysIndex];
        if (!sys) return;
        // Clicking a lit pip removes power down to that pip;
        // clicking an unlit pip adds power up to that pip.
        const target = z.pip < sys.power ? z.pip : z.pip + 1;
        _playerShip.setPowerAt(z.sysIndex, target);
        return true;
      }
      if (z.weapon !== undefined) {
        const w = _playerShip.weapons[z.weapon];
        /* A CHARGING GUN CAN BE AIMED (update87). "Jak nie jest
           załadowana broń jeszcze, to i tak można zaznaczyć namierzenie;
           jak naładuje, to wystrzeli tam." Selecting needed `armed`; it
           needs only a gun that COULD fire once charged — the ammo and
           the fight are still checked (`aimRefusal`). */
        if (w && CombatManager.isActive()) {
          // An ARMED gun is selected as it always was — its refusals (an
          // empty rack) are said when it is told to shoot.
          const why = w.armed ? null : CombatManager.aimRefusal(w);
          if (why) { UI.notify(why, 'warn'); return true; }
          _selectedWeapon = (_selectedWeapon === w) ? null : w;
          Audio.sfx.uiClick();
          if (_selectedWeapon) UI.notify(w.armed
            ? `${w.label} — click enemy room to target`
            : `${w.label} is still charging — click enemy room; it fires there when ready`, 'info');
        }
        return true;
      }
      if (z.weaponAuto !== undefined) {
        const w = _playerShip.weapons[z.weaponAuto];
        if (w) {
          w.autoFire = !w.autoFire;
          Audio.sfx.uiClick();
          UI.notify(`${w.label}: AUTO ${w.autoFire ? 'ON' : 'OFF'}`, 'info');
        }
        return true;
      }
      if (z.sysActivateIndex !== undefined) {
        const sys = _playerShip.systems[z.sysActivateIndex];
        if (sys && sys.type === 'cloaking') _activateCloak(sys);
        if (sys && sys.type === 'hangar') _fighterIconOrder(sys);       // her order on the bay's icon (update263)
        return true;
      }
      // The reactor is a module too — its icon scrams the whole plant.
      if (z.reactorToggle !== undefined) {
        const r = _playerShip.reactor;
        r.offline = !r.offline;
        Audio.sfx.uiClick();
        UI.notify(r.offline ? 'REACTOR SCRAMMED — everything is dark'
                            : 'Reactor back online', r.offline ? 'alert' : 'good');
        return;
      }
      if (z.sysToggleIndex !== undefined) {
        const sys = _playerShip.systems[z.sysToggleIndex];
        if (sys) {
          if (sys.power > 0) {
            sys._prefPower = sys.power;   // remember for re-enable
            _playerShip.setPowerAt(z.sysToggleIndex, 0);
            UI.notify(`${sys.label} OFFLINE`, 'warn');
          } else {
            const want = sys._prefPower ?? sys.maxPower;
            _playerShip.setPowerAt(z.sysToggleIndex, want);
            UI.notify(`${sys.label} ONLINE`, 'good');
          }
        }
        return true;
      }
      if (z.crewIndex !== undefined) {
        // crewRef, not an index into _playerShip.crew — the roster now
        // spans both hulls while a boarding party is away (update42).
        const c = z.crewRef ?? _playerShip.crew[z.crewIndex];
        if (c) {
          const additive = Input.isHeld('ShiftLeft') || Input.isHeld('ShiftRight');
          const all = UI.getSelectedCrewAll();
          // Clicking the only selected member deselects; shift toggles
          if (!additive && all.length === 1 && all[0] === c) UI.deselectCrew();
          else UI.selectCrew(c, additive);
        }
        return true;
      }
    }
    return false;
  }

  /* A MOTTO ON THE JUMP (update294, the plan's point 5): not on every one — a saying read every 1.8 s is wallpaper.
     The first jump of a contract has one, then one every few jumps (JUMP_MOTTO: never two in a row, always by the
     fourth), never the same twice running. */
  const JUMP_MOTTO = { CHANCE: 0.3, MIN_GAP: 2, MAX_GAP: 4 };
  let _mottoGap = JUMP_MOTTO.MAX_GAP, _mottoLast = null;
  function _jumpMotto() {
    if (typeof Lore === 'undefined') return null;
    _mottoGap++;
    if (_mottoGap < JUMP_MOTTO.MIN_GAP || (_mottoGap < JUMP_MOTTO.MAX_GAP && Math.random() >= JUMP_MOTTO.CHANCE)) return null;
    const m = Lore.motto('jump', Math.random() * 1e9, _mottoLast);
    if (!m) return null;
    _mottoGap = 0; _mottoLast = m.id;
    return m;
  }
  /* HOME AGAIN (update294): the trip back takes a lunar day, and Mei says what she sees. Called with the run's
     tally closed and before the run record is thrown away — the hull, the hoppers and the commander still aboard. */
  function _homeAgain(o = {}) {
    try {
      if (typeof Base === 'undefined') return;
      Base.advanceClock?.(Base.LUNAR?.HOME ?? 1);
      if (typeof Lore === 'undefined' || !Base.setMei) return;
      const ck = Base.clock?.() ?? {}, T = (typeof RunTally !== 'undefined') ? RunTally.last?.() : null;
      const sh = _playerShip;
      const said = Lore.meiLine({
        defeat: !!o.defeat,
        lost: (T?.fallen?.length ?? 0),
        hull: sh && sh.hullMax ? sh.hull / sh.hullMax : 1,
        hoppers: o.defeat ? 0 : (sh?.pests ?? []).filter(p => p && p.isRat && p.alive).length,
        karma: o.defeat ? 50 : (_commander?.karma ?? 50),
        banked: o.banked ?? 0,
        night: !!ck.night, toNight: ck.toNight,
      }, Math.random() * 1e9, Base.meiSaid?.()?.text ?? null);
      Base.setMei(said);
      /* THE CHAPTER CLOSED (update297): a won contract of it — the one who handed it over says so */
      const storyId = _runStory ?? Save.getRun?.()?.story ?? null;      // a run resumed after a reload still knows it
      /* a chapter with a job of its own closes only when the job was signed for (update299, chapter 4) */
      const owe = (!o.defeat && storyId && typeof Story !== 'undefined') ? Story.chapterById(storyId) : null;
      /* …and since update311 Act II's: a hand signed on (NEW FACES), a square learned (LEARNING THE TRADE) — Story.unmet */
      const want = owe ? (Story.unmet ? Story.unmet(owe, Save.getRun?.(), { crew: _playerShip?.crew ?? [] }) : null) : null;   // the crew aboard too (update313)
      const unpaid = !!want;
      if (unpaid) {
        UI.notify(`${Story.kick ? Story.kick(owe) : `CHAPTER ${owe.n}`} \u00B7 ${owe.title} \u2014 not yet. ${Story.giverName(owe.giver)}: \u201C${want}\u201D`, 'warn');
      }
      if (!o.defeat && storyId && typeof Story !== 'undefined' && !unpaid) {
        const ch = Story.complete(storyId);
        if (ch) {
          Story.announce?.(ch.id);                       // the base shows it when it opens (update302, StoryView)
          /* A CRATE FOR IT (update352): in the yard under the crane — and a big one for the act's last */
          try {
            const got = Base.awardCrate?.('chapter', ch.id), actN = Story.actOf?.(ch)?.n;
            const big = actN && Story.actDone?.(actN) ? Base.awardCrate?.('act', actN) : null;
            if (got || big) UI.notify(`${big ? 'Two crates' : 'A crate'} for it in the yard, under the crane — click ${big ? 'them' : 'it'} in the town to open.`, 'good');
          } catch (e) { /* */ }
          /* the last chapter: the act pays (update309) — shown on THE END OF ACT n; every act its own pay (update313) */
          const act = Story.actOf?.(ch) ?? { n: 1, roman: 'I' };
          const paid = Story.payAct?.(act.n);
          if (paid?.length) UI.notify(`ACT ${act.roman} \u00B7 COMPLETE \u2014 the act pays: ${paid.join(', ')}.`, 'good');
          /* the captain among it (update310; Act II's since update313): who he is, and where he waits */
          const capLabel = Story.CAPTAIN_LABEL ?? 'A CAPTAIN';
          const cap0 = (capLabel && paid?.includes(capLabel)) ? (Base.commanders?.() ?? []).find(c => c.starter) : null;
          /* a page of the Chronicle with the act's last chapter (update313, `page`) */
          if (ch.page) { try { _chroniclePage('win'); } catch (e) { /* */ } }
          /* the papyrus and the seal of a new game, once records are theirs (update314: Act III's PAPYRI AND SEALS) */
          try { Base.giveRecordGift?.(); } catch (e) { /* */ }
          if (cap0) UI.notify(`${cap0.name} waits in the MESS \u2014 your first captain. LOADOUT puts him in the chair; his path opens with T.`, 'good');
          const who = Story.giverName(ch.giver);
          const nx = Story.next();
          UI.notify(`${Story.kick ? Story.kick(ch) : `CHAPTER ${ch.n}`} \u00B7 ${ch.title} \u2014 done. ${who}: \u201C${ch.done}\u201D${nx ? ` Next on the DISPATCH board: ${nx.title}.` : ''}`, 'good');
        }
      }
      _runStory = null;
      /* a page for the Chronicle with a contract won (update296): always the first time, then now and then */
      if (!o.defeat && Base.chronicleIds && (!Base.chronicleIds().length || Math.random() < (Lore.CHRONICLE_DROP?.win ?? 0)))
        _chroniclePage('win');
    } catch (e) { console.warn('[Game] home again:', e); }
  }

  /* THE CHRONICLE (update296): the next page found — kept in the base, said in a line. `from` is where it came
     from (win · body · mei); `where` adds how, in the line. Returns the page, or null when every page is found. */
  function _chroniclePage(from, where = null) {
    try {
      if (typeof Lore === 'undefined' || typeof Base === 'undefined' || !Base.notePage) return null;
      const p = Lore.nextPage(Base.chronicleIds());
      if (!p || !Base.notePage(p.id, from)) return null;
      UI.notify(`A page for the Chronicle${where ? ' \u2014 ' + where : ''}: \u201C${p.title}\u201D. The Book (B) \u2192 CHRONICLE.`, 'good');
      return p;
    } catch (e) { console.warn('[Game] chronicle:', e); return null; }
  }

  function _travelTo(nodeId) {
    if (!_sectorMap) return;
    if (typeof Drill !== 'undefined' && Drill.blocksJump()) { UI.notify('Marcus: finish the drill first — or SKIP THE DRILL on his card.', 'warn'); return; }   // update366
    const wasPicking = _sectorMap.awaitingStartPick;
    // Every FTL jump burns 1 He2. Choosing the starting lane in sector 1
    // is not a jump, so it stays free.
    if (!wasPicking) {
      /* SAME QUESTION THE RETREAT ASKS (update68) — see `_jumpRefusal`.
         This used to test fuel and nothing else, so a hull with a shot
         out cockpit and nobody at the helm still jumped happily across
         the sector while the same hull could not run from a fight. */
      const why = _jumpRefusal();
      if (why) {
        /* SAY SO OUT LOUD (update42). This bounced straight into the
           beacon with no message at all, so the refusal was invisible
           and — because the beacon always handed over fuel — the jump
           read as if it had simply gone through. */
        UI.notify(why, 'alert');
        // Out of fuel is the one the beacon can answer; a dead cockpit
        // is the player's own repair job and no distress call fixes it.
        if (_fuelAboard() <= 0) _maybeSOS();
        return;
      }
      if (!_fighterJumpOk()) return;
    }
    if (!_sectorMap.travelTo(nodeId)) return;
    _jumpPrompt = false;
    Audio.sfx.uiClick();
    const node = _sectorMap.getNode(nodeId);
    _sectorMap.unlockNext();

    if (!wasPicking) {
      // One cell out of the racks per jump — a real item leaving a real
      // shelf, not a counter going down.
      _burnFuel(1);
      /* A JUMP TEACHES (update182): +1 knowledge, the floor of the new
         economy — the rest is earned by combos and given back in port. */
      if (_commander && typeof Commander !== 'undefined' && Commander.gainKnowledge) {
        Commander.gainKnowledge(_commander, Commander.KNOWLEDGE_PER_JUMP);
      }
      const left = _fuelAboard();
      if (left <= 2) UI.notify(`He2 low: ${left} jump${left === 1 ? '' : 's'} left in the tank`, left === 0 ? 'alert' : 'warn');
      /* …and the jump costs AIR (update191): every mouth aboard, out of the air tank. */
      if (_playerShip && typeof Tanks !== 'undefined') {
        Tanks.take(_playerShip, 'air', Tanks.jumpAir(_playerShip));
        const af = Tanks.frac(_playerShip, 'air');
        if (af <= 0) UI.notify('The air tank is EMPTY — the O₂ module has nothing to make air from. Find a port!', 'alert');
        else if (af < TANKS.LOW) UI.notify(`Air tank low: ${Math.round(Tanks.litres(_playerShip, 'air'))} L left`, 'warn');
      }
      /* A JUMP TAKES A QUARTER OF A LUNAR DAY (update294) — the clock the base and the HUD read. */
      if (typeof Base !== 'undefined') Base.advanceClock?.(Base.LUNAR?.JUMP ?? 0.25);
      // The jump, filmed (update118) — the outcome below happens at once. Now and then with a motto (update294).
      if (typeof JumpScene !== 'undefined') { const m = _jumpMotto(); JumpScene.jump(_playerShip, m ? { motto: m } : undefined); }
      // A jump is also when badly packed cargo bites: an uncooled core
      // spoils whatever is touching it.
      const spoiled = _playerShip?.cargo?.hazardTick?.() ?? [];
      spoiled.forEach(m => UI.notify(m, 'warn'));
      // …and when a full hold picks up passengers nobody invited.
      _rollForRats();
    }

    // Sector 1: this click CHOSE the starting lane — lock the other
    // two entry nodes and remember the lane for save/continue.
    if (wasPicking) {
      _sectorMap.startNodes.forEach(s => { if (s.id !== nodeId) s.locked = true; });
      Save.updateRun({ lane: node.row });
      UI.notify(`Starting lane locked in — ${SectorMap.laneName(node.row)}`, 'good');
      _saveShip();
      return;   // picking a lane is not a jump — no event fires
    }
    _saveShip();

    _playerShip.reactor.penalty = 0;   // any lingering nebula effect ends
    _nebulaCombat = false;

    const t = node.type;
    if (_storyBeat(node)) return;                // a chapter's call on the way (update322)
    /* CHAPTER 1'S SCHOOL FIGHTS (update366, map.js `_drillLane`): no toll, no patrol, no parley — a plain fight, and a
       beaten crew always strikes (combat.js reads `school`), so both doors of a surrender are learnt */
    { const sf = typeof Drill !== 'undefined' ? Drill.schoolFight(_sectorMap) : 0;
      if (sf) { _startCombat('normal', false, {}); CombatManager.school = sf; return; } }
    /* THE LUNAR PATROL (update231): sometimes, near the end of a sector, she
       is waiting instead of whatever was here. */
    if (typeof Patrol !== 'undefined' && !BossManager.isActive
        && Patrol.rollAt(node, { hot: !!_playerShip?.cargo?.items?.some(it => it.def?.contraband) })) {
      _startCombat('normal', false, { patrol: true });
      return;
    }
    if (t === 'combat' || t === 'elite') {
      const diff = t === 'elite' ? 'hard' : 'normal';
      { const k = _allyNode(node); if (k) { _meetAlly(k); return; } }      // on the chart as your own (update384)
      /* A NAME OFF THE BOARD MAY TALK FIRST (update70) — but only to a
         commander the honest ports already distrust. Asked before the
         extortion roll below: this is HIS node, and a random toll
         collector must not speak over him. */
      if (_maybeParley(diff)) return;
      // Sometimes the hostiles would rather extort than fight
      /* …and never a toll on HIS node (update316): a wanted man does not ask, he is the fight */
      if (t === 'combat' && Math.random() < 0.45 && !_wantedOnThisNode()) _maybeNegotiate(diff, false);
      else _startCombat(diff, false, { canSurprise: true });
    } else if (t === 'nebula') {
      // Nebula: sometimes an ambush (fought at −2 power for BOTH sides),
      // sometimes a random event hidden in the clouds.
      if (Math.random() < 0.55) {
        if (Math.random() < 0.3) _maybeNegotiate('normal', true);
        else _startCombat('normal', true, { canSurprise: true });
      } else {
        _event = pickEventFor(_playerShip);
        STATE = 'event';
      }
    } else if (t === 'asteroids') {
      /* AN ASTEROID FIELD (update100): most of the time somebody is
         waiting in it and the fight is fought among the rocks; the rest
         of the time the field is crossed and nothing happens. */
      if (Math.random() < ASTEROID_FIGHT_ODDS) {
        _startCombat('normal', false, { canSurprise: true, asteroids: true });
      } else {
        UI.notify('The asteroid field is empty — the helm threads it without a scratch.', 'info');
      }
    } else if (t === 'store') {
      _station = new Station(Save.getRun()?.sector ?? 1, Date.now(), { type: node.portType });   // the kind the map rolled (update161)
      _station.nodeId = node.id;          // the port stays here while we do (update150)
      if (typeof Drill !== 'undefined' && Drill.portArrive(_playerShip, _sectorMap)) Drill.stockSchoolPort(_station);   // update366/367
      _customs(_station);
      _deliverJobs(_station);
      /* A PORT RESTS THE COMMANDER (update98): since update182 a research
         port fills him, any other port gives back half the pool. */
      if (_commander && typeof Commander !== 'undefined') {
        const share = Commander.portKnowledgeShare ? Commander.portKnowledgeShare(node.portType) : 1;
        const got = Commander.refillKnowledge(_commander, share);
        if (got > 0) UI.notify(`${_commander.name} rests in port — knowledge +${got}`
                             + `${share >= 1 ? ' (a research port: full)' : ''}.`, 'good');
      }
      STATE = 'station'; _beginFade();
      /* THE PORT OPENS WHEN THE FILM IS OVER (update127, jj: "jak wchodzę
         do stacji i już w niej jestem, to dalej w tle pod spodem jest
         animacja lotu statku"). The shop is a DOM overlay; opened in the
         same frame as the jump it sat over the whole flight. */
      if (typeof JumpScene !== 'undefined' && JumpScene.active()) _stationOpenPending = true;
      else _openPort(true);
      _saveShip();                        // a reload in port finds this port, not a new one
    } else if (t === 'prison') {
      _openPrison(node, true);
    } else if (t === 'secret') {
      _openSecret(node);
    } else if (t === 'event' && node.event) {
      /* The node's event was chosen when the SECTOR was generated, and
         the ship changes during the run — a med-bay refit baked into
         column 4 is nonsense by the time you get there with the med bay
         shot off. Re-roll anything that no longer fits the hull. */
      _event = eventFits(node.event, _playerShip)
             ? node.event
             : (node.event = pickEventFor(_playerShip));
      STATE = 'event';
    } else if (t === 'exit') {
      // Exit lane carries over: top exit → top start of the next
      // sector, middle → middle, bottom → bottom.
      Save.updateRun({ lane: node.row });
      if (_storyFinale()) return;                  // the end of Act I waits at this beacon (update301)
      if (_storyGoal()) return;                    // a chapter's place, somebody waiting there (update322)
      _nextSector();
    } else if (t === 'boss') {
      // Resume at the phase already reached — fleeing and coming back
      // does NOT reset Apophis to phase I.
      const at = Ship.bossStation(BossManager.variantDef.layout);      // on the plain, or in the air (update389)
      _enemyShip = BossManager.start(BossManager.phase, at.x, at.y);
      /* THE WARLORD IN THE CHAIR (update316, Act IV): a boss off the board sits in this one's — the boss has nobody else */
      const lord = _seatWarlord(null, Save.getRun()?.sector ?? 1);
      if (lord && typeof Commander !== 'undefined') {
        Commander.setEnemy(lord);
        if (_enemyShip) { _enemyShip.commander = lord; Commander.reseatMaxHp?.(_enemyShip.crew); }
      }
      _playerShip.resetShieldDebt();   // update97: our bubble as we brought it
      _playerShip.weapons.forEach(w => { if (w) { w.charge = 0; w.armed = false; w.targetRoom = null; w.queuedShot = false; } });
      _playerShip.markCombatStart();
      _surrenderAsked = false;
      _derelictOffered = false;
      _noQuarterSaid   = false;
      STATE = 'combat'; _beginFade();
      _combatTimer = 0;
      _combatFired = false;
      _isoShut(); _playerShip.seatAgainst?.(_enemyShip); _isoOpen();      // higher over a target on the ground (update389); the bosses in 3D, too (update408)
        CombatManager.begin(_playerShip, _enemyShip, 'boss');
      if (typeof JumpScene !== 'undefined') JumpScene.arrive(_playerShip, _enemyShip);   // update118
      Audio.resume(); Audio.playMusic('boss');
      UI.notify(`WARNING: ${String(BossManager.currentPhaseDef?.label ?? 'Apophis').toUpperCase()}`, 'alert');   // update258
    } else {
      UI.notify('Path clear.', 'info');
    }
  }

  /* THE BOSS'S END IS SEEN (update408, jj 31.12: „po pokonaniu zrób coś fajnego, ale w miarę realnego"): the contract was settled in the same frame her hull gave out, and one was in the
     home bay. In 3D she comes down first — nobody fires, nothing is lost or won meanwhile — and only then we fly home. True while it lasts. */
  function _bossEnds() {
    if (!BossManager.isActive || typeof Iso === 'undefined' || !Iso.on() || !_enemyShip || _enemyShip.hull > 0 || BossManager.phase < BossManager.totalPhases - 1) return false;
    if (!_enemyShip.destroyed) {
      _enemyShip.destroyed = true; if (CombatManager.projectiles) CombatManager.projectiles.length = 0; _selectedWeapon = null;
      UI.notify(`${String(BossManager.currentPhaseDef?.label ?? 'APOPHIS').toUpperCase()} IS COMING DOWN`, 'good');
      if (typeof Radio !== 'undefined' && Radio.bossLines) Radio.queue(Radio.bossLines(SHIP_CATALOG[_playerShip?.layoutKey]?.label ?? 'Ship', !!_enemyShip.layout?.grounded));
    }
    return _enemyShip._isoDown == null || !Iso.ended(_enemyShip) || (typeof Radio !== 'undefined' && Radio.busy());
  }

  // ── COMBAT ────────────────────────────────────────────────
  function _updateCombat(dt) {
    /* THE FILM'S CLOCK (update193): while an ECLIPSE or a QUARTER plays, the
       fight runs slow; the scene itself keeps real time (Finish.update below). */
    const realDt = dt;
    if (typeof Finish !== 'undefined' && Finish.timeScale) dt *= Finish.timeScale();
    _watchPassengers();
    _searchErrandTick(dt);
    if (_bookKey()) return;
    if (_B().open) { _updateBook('combat'); return; }
    // The order clocks run on combat time, like everything else here.
    Commander?.tickOrders?.(dt);
    Chips?.tick?.(dt);              // …and the tablets in use (update99)
    if (CombatManager.enemyDown || ['victory', 'defeat', 'fled', 'enemy_fled'].includes(CombatManager.state)) _clearFight();   // update253
    if (!_playerShip || !_enemyShip) return;
    /* MARCUS ON A MODULE (update304, js/moduletips.js): the first time one of hers matters, in a new game; a click on
       the card puts it away and goes no further */
    if (typeof ModuleTips !== 'undefined') {
      const m = Input.mouse, took = ModuleTips.update(realDt, _playerShip, m.leftPressed ? { x: m.x, y: m.y } : null, { aiming: !!_selectedWeapon, paused: _paused });   // update333: the gunnery lesson watches the aim
      if (took) m.leftPressed = false;
    }
    _stowTick(dt);
    _playerShip.update(dt);
    _enemyShip.update(dt);

    // ── Boss phase machine — runs BEFORE CombatManager so a downed
    //    phase chains straight into the next one: no victory screen,
    //    no scrap payout, no jump prompt between phases. ──
    if (_bossEnds()) { if (typeof Radio !== 'undefined') Radio.update(realDt); return; }
    if (BossManager.isActive) {
      const bres = BossManager.update(dt);
      if (bres === 'next_phase') {
        CombatManager.end();
        { const at = Ship.bossStation(BossManager.variantDef.layout); _enemyShip = BossManager.nextPhase(at.x, at.y); }
        _combatTimer = 0; _combatFired = false;
        _isoShut(); _playerShip.seatAgainst?.(_enemyShip); _isoOpen();      // higher over a target on the ground (update389); the bosses in 3D, too (update408)
        CombatManager.begin(_playerShip, _enemyShip, 'boss');
        UI.notify(`MOTHERSHIP — PHASE ${BossManager.phase + 1}/${BossManager.totalPhases}: "${BossManager.currentPhaseDef.taunt}"`, 'alert');
        Audio.sfx.bossWarning();
        return;
      }
      if (bres === 'defeated') {
        // Contract complete — fly home and dock. Fetch the boarding
        // party FIRST: docking banks _playerShip.crew, so anyone still
        // standing on the boss's hull was quietly deleted from the
        // barracks by winning the fight they had just won for you.
        // update93b: whoever is still ON her goes down with her, as on
        // any other hull; those between the hulls come home.
        _recoverBoarders({ aboardLost: 'went down with the enemy ship' });
        _bagWantedCommander();                  // a warlord off the board, into the hold first (update316)
        _finishContract();
        CombatManager.end();
        _enemyShip = null;
        return;
      }
    }

    CombatManager.update(dt);
    _scuttleTick(dt);                                     // update351: her charges, set from our console
    _advanceChaseScroll(dt);
    if (typeof CrewTalk !== 'undefined') CrewTalk.update(dt, CombatManager);   // the crew talk (update173)
    /* FINISH HER! (update182). A MERCY waits a beat, so the banner is
       seen before their surrender comes up — see `_finishMercy`. */
    if (typeof Finish !== 'undefined') {
      Finish.update(realDt);
      const fin = Finish.peekPending();
      if (fin && Finish.sceneDone()) {          // the MERCY's scene is played first (update183)
        Finish.pending();
        if (fin.kind === 'mercy' && _enemyShip) { _finishMercy(fin); return; }
      }
    }

    /* THEIR HULL JUST WENT (update54). The battle carries on while
       their boarders are still on our deck — see CombatManager — but
       OUR people have no business standing on a wreck while it happens,
       and they used to be pulled off at the victory screen, which no
       longer comes at the same moment. Emergency teleport now, once. */
    if (CombatManager.enemyDown && !CombatManager._downHandled) {
      CombatManager._downHandled = true;
      /* …and anybody of ours still ON her goes with her (update93b, the
         player: "tracimy załogantów, jeżeli statek przeciwnika zostanie
         zniszczony wraz z naszą załogą abordażową"). Those still in the
         pod, between the hulls, turn back. Theirs on OUR deck and in
         their pod stay in the fight (update105). */
      _recoverBoarders({ aboardLost: 'went down with the enemy ship', keepIntruders: true });
    }

    // Boarding parties: walk out → drift across → breach → storm in
    if (_boardingParty && _updateParty(_boardingParty, dt)) {
      // A recall trip re-seals your own airlock behind the returning
      // crew — it was only cycled open, never smashed (see _makeParty).
      if (_boardingParty.recall) _boardingParty.entryDoor.mode = 'closed';
      _boardingParty = null;
    }
    if (_enemyParty    && _updateParty(_enemyParty, dt))    _enemyParty = null;
    _storyBoarders();                                       // chapter 5's assault team (update300)

    /* AN ESCAPED PRISONER RUNS FOR OUR SHIP (update107). He goes the way a
       recalled boarder goes — their airlock, the void, ours — and a party
       that times out at the hatch (a shut door, a fight on the way) is
       simply sent again. Once he is aboard he is crew like anybody else. */
    if (!_boardingParty && _enemyShip && !_enemyShip.destroyed && _enemyShip.hull > 0) {
      const run = _enemyShip.crew.filter(c => c._escapee && c.isPlayer && c.alive);
      if (run.length) _boardingParty = _makeParty(_enemyShip, _playerShip, run, { recall: true });
    }
    (_playerShip?.crew ?? []).forEach(c => { if (c._escapee) c._escapee = false; });

    /* `c.alive`, NOT `!c.dead` (update42).
       A crew member who has gone DOWN is hp 1, state 'injured' — he is
       not dead. So the last enemy going down instead of dying meant the
       boarding action could NEVER end: no derelict offer, no wreck
       clear, nothing to do but grind the hull to zero with the guns.
       `alive` is already the "still on his feet" test — it excludes the
       injured and the dying — and a fight is over when nobody is left
       standing, not when the last body stops twitching.

       A DERELICT we boarded: no dialog, no reward roll — the moment the
       hulk has been searched the hold is ours. */
    /* A HULK IS SEARCHED, NOT CLEARED (update84). This used to wait for
       every hostile on the hulk to be dead — spiders included. The
       spiders are in the ducts now and nobody in a boarding party can
       reach one, so that could never happen; the player's call is that
       the hold is yours once somebody has been into every compartment.
       The spiders' part is what they do to your people on the way
       round. `_enemyCrewAliveCount` below is a different question:
       "are their SOLDIERS finished", wherever they are standing. */
    if (_wreckMode && _enemyShip) _survivorTick();
    if (_wreckMode && !_wreckLooted && _enemyShip && _enemyShip.searchedAll() &&
        !_survivorCarried()) {
      _wreckCleared();
      return;
    }

    // derelict choice instead of grinding it down turret-by-turret.
    if (!_derelictOffered && !BossManager.isActive && _enemyShip &&
        !_enemyShip.destroyed && _enemyShip.hull > 0 &&
        (CombatManager.isActive() || CombatManager.state === COMBAT_STATE.RETREATING) &&
        _enemyCrewAliveCount() === 0) {
      _derelictOffered = true;
      /* ── THEIR DECKS ARE CLEARED. IS ANYONE LEFT TO STRIKE? (update62)
       *
       * This branch already owned the moment "the enemy crew is wiped
       * out" — it just assumed there was nobody left to talk to. There
       * often is: the enemy COMMANDER is a record, not a body, so he
       * survives his crew, and clearing their decks leaves him alone
       * with your boarding party. That is the moment the karma design
       * asks for, and it belongs HERE rather than in a second trigger
       * of its own — one situation, one place that decides it.
       *
       * The hulk offer is untouched for a ship that never had one.
       */
      const foeCap = (typeof Commander !== 'undefined') ? Commander.enemy() : null;
      const noQuarter = CombatManager.noQuarter?.() ?? false;
      if (foeCap && noQuarter && !_noQuarterSaid) {
        _noQuarterSaid = true;
        UI.notify(`${foeCap.name} would rather burn with his ship than be your prisoner.`, 'alert');
      }
      /* WHAT HE IS WORTH (update63). One figure, computed here, and
         both prices come off it: alive is the bounty, his body is
         half. Two numbers written separately would drift the first
         time either was balanced. */
      const bounty = _commanderBounty(foeCap);
      const cells  = _playerShip?.freeCells?.() ?? 0;
      const choices = [];
      /* ── ONLY A NAME OFF THE BOARD IS WORTH A CELL (update69) ──
       *
       * The offer was made after ordinary fights too, and the player
       * took it and felt he got nothing: "pokonałem przeciwnika
       * zwykłego… dałem tak ale nie dostałem, to powinno być chyba
       * tylko jak walka z piratem ściganym". He is right, and it is
       * the same rule the rest of update68 already follows — the yard
       * has an office for the men on the poster and nobody at all for
       * a nameless patrol captain. His body is worth nothing there,
       * his person is worth nothing there, and a cell spent on him is
       * a cell not spent on the man you are hunting.
       *
       * So: the brig door is offered for a WANTED commander. Everyone
       * else gets the two doors that were always there — let him go
       * for the karma, or finish him for the wreck.
       */
      if (foeCap && foeCap.wantedId && !noQuarter && cells > 0) {
        /* THE CELL DOOR. Only offered when there is somewhere to put
           him — an option that greys out with no reason on it is worse
           than an option that is not there, and the text below says
           what is missing when it is missing. */
        choices.push({
          label: `Take him prisoner — worth ${bounty} CC at the yard`,
          result: { searchDerelict: true, capture: true,
                    karma: Commander?.KARMA?.HELP_AT_COST ?? 5 },
        });
      }
      choices.push(
        /* SPARING HIM COSTS THE GUARANTEED CC — that is the price of
           the +5, and the reason this is a decision rather than a
           free good deed. */
        { label: 'Let him go — board it and cast off',
          result: { searchDerelict: true,
                    karma: Commander?.KARMA?.HELP_AT_COST ?? 5 } },
        { label: `Finish him off — his body is worth ${Math.round(bounty / 2)} CC`,
          result: { destroyDerelict: true, takeBody: true,
                    karma: Commander?.KARMA?.KILL_HELPLESS ?? -10 } });

      _event = (foeCap && !noQuarter) ? {
        title: 'Their Commander Strikes',
        speaker: { rec: foeCap, name: foeCap.name, role: 'ENEMY COMMANDER', hostile: true },
        text: `Nobody aboard is left standing. ${foeCap.name} puts down his sidearm `
            + 'and offers you his ship rather than his crew\'s bodies. '
            /* THE LINE MATCHES THE DOORS (update69). It used to promise
               a free cell to a player who was not being offered one,
               which is how "I said yes and got nothing" starts. */
            + (!foeCap.wantedId
                ? 'Nobody is paying for this one — he is not on any board.'
                : cells > 0
                  ? 'He is on the board, and you have a cell free.'
                  : 'He is on the board — and you have nowhere to put him. '
                  + 'A carbonite bay with a free cell would be worth having.'),
        choices,
      } : {
        title: 'Derelict Hulk',
        text: 'The enemy crew is wiped out, but their ship still drifts intact. Board it and take what your hold will carry — or just finish it off for CC?',
        choices: [
          { label: 'Board it — strip the hold yourself',
            result: { searchDerelict: true } },
          { label: 'Finish it off — guaranteed CC',
            result: { destroyDerelict: true } },
        ],
      };
      STATE = 'event';
      return;
    }

    /* THE PATROL CALLS (update231): each of her calls is a dialog. */
    {
      const hail = (typeof Patrol !== 'undefined') ? Patrol.takeHail() : null;
      if (hail) { _event = _patrolEvent(hail); STATE = 'event'; return; }
    }

    // Badly damaged enemies sometimes beg for mercy, offering tribute
    if (CombatManager.surrenderOffer && !_surrenderAsked) {
      _surrenderAsked = true;
      CombatManager.surrenderOffer = false;
      const run    = Save.getRun();
      // (The Extortion chip's squeeze went with the chips — update99.)
      const scrap  = Math.round(Utils.randInt(20, 35 + (run?.sector ?? 1) * 5));
      const offers = [{ scrap }];
      // Sometimes they throw in their gun or a crew member
      const gun = _enemyShip.weapons.find(w => w);
      if (gun && Math.random() < 0.5)            offers[0].weaponReward = gun.defKey;
      else if (_playerShip.crew.length < 8 && Math.random() < 0.5) offers[0].crew = 1;
      /* …AND NOW AND THEN SOME OF WHAT THEY BREATHE AND BURN (update253, jj 22.11: „jak przeciwnik się poddaje, to
         oferuje nieraz H2 i O2 również") */
      if (Math.random() < 0.5) offers[0].fuel = Utils.randInt(2, 3 + Math.min(2, run?.sector ?? 1));
      if (Math.random() < 0.5) offers[0].air = 10 * Utils.randInt(6, 15);
      /* WHAT THEY SAY IS WHAT IS ON THE CARDS (update320, jj 12.12: „w poddaniu się mówi, że daje załoganta, a w nagrodzie
         jest He2 albo złoto — sprzeczne"): the two cards are chosen here, a defector or their gun always among them, and
         the words name those two and no more */
      const keys = _offerCards(offers[0]);
      /* THE SCHOOL RUN (update366, jj: „w jednej walce gracz niech wybierze przyjęcie poddania, w 2 nieprzyjęcie”) */
      /* update369 (jj 18.12: „w 2 walce ma być tylko jedna możliwość wyboru — jak 1. wybór gracz wybrał, to w 2. walce jest tylko
         ta druga odpowiedź”): the first school fight lets him choose; the second offers only the door he did not take */
      const firstPick = CombatManager.school === 2 ? (Save.getRun()?.schoolPick ?? null) : null;
      const onlyKill = firstPick === 'spare', onlySpare = firstPick === 'kill';
      const coach = CombatManager.school === 1
        ? ['THEY STRIKE THEIR COLOURS', 'Your call. LET THEM GO: they pay to live (the cards on the button) and your name gets better (karma). '
                                      + 'NO MERCY: the fight goes on, the whole wreck is yours, your name gets worse. Next fight, the other one.']
        : onlyKill
        ? ['NO MERCY — THIS TIME', 'Last time you let them go. Now the other door: NO MERCY. The fight goes on, you take the whole wreck — and crews that hear of it surrender less.']
        : onlySpare
        ? ['LET THEM GO — THIS TIME', 'Last time you finished them. Now the other door: LET THEM GO. They pay you to live — the cards on the button — and your name gets better.']
        : null;
      _event = {
        coach,
        title: 'They Surrender!',
        speaker: _foeSpeaker('ENEMY VESSEL'),
        text: `"Cease fire! Take it — just let us live." They offer ${_offerWords(offers[0], keys, gun?.label)}.`,
        choices: [
          /* THE FORK THE PLAYER MEETS MOST OFTEN (update50). Taking
             the money and letting them live is mercy with a price on
             it; opening up on a ship that has already struck its
             colours is "świadome zabicie bezbronnych". */
          /* WHAT THEY GIVE, ON THE BUTTON (update333, jj 15.12: „jak mamy nagrodę za pozwolenie na ucieczkę, to nie wiemy, co
             dają — nie ma info; dopiero jak się zgodzimy, dostajemy nagrodę i wybór”): the line was typed out slowly and the
             tags beside the choice were dim; the choice itself names the two cards now */
          ...(onlyKill ? [] : [{ label: `Let them go — ${keys.length > 1 ? 'pick one' : 'take'}: ${_offerWords(offers[0], keys, gun?.label)}`,
            result: { ...offers[0], acceptSurrender: true, schoolPick: CombatManager.school === 1 ? 'spare' : undefined,
                      karma: Commander?.KARMA?.HELP_AT_COST ?? 5 } }]),
          ...(onlySpare ? [] : [{ label: 'No mercy — finish them',
            result: { resumeCombat: true, schoolPick: CombatManager.school === 1 ? 'kill' : undefined,
                      karma: Commander?.KARMA?.KILL_HELPLESS ?? -10 } }]),
        ],
      };
      STATE = 'event';
      return;
    }

    /* ── TAB WALKS THE CREW LIST (update55) ──────────────────
       First press takes the man at the TOP of the roster; every press
       after that steps one down and wraps at the bottom. The list it
       walks is `Renderer.crewRoster` — the very list drawn down the left
       edge — so the highlight moves the way the player's eye does, and
       an away team at the bottom of the panel is reachable too.

       Only OUR people, and only those on their feet: a dead name on the
       roster is a name you cannot give an order to, and stepping onto it
       would make TAB feel broken.

       Selection is REPLACED, never added to, so TAB is always "who am I
       commanding now" and never a way to build a group by accident —
       shift-click is what builds groups. */
    _crewKeys();
    if (Input.isPressed('KeyL')) UI.toggleLog();      // the log window (update88)

    // Weapon hotkeys — select weapon (then click enemy room), double-tap = fire random
    ['Digit1','Digit2','Digit3','Digit4'].forEach((code, i) => {
      if (Input.isPressed(code)) {
        const w = _playerShip.weapons[i];
        /* A GUN THAT CANNOT BE SELECTED SAYS WHY (update59). Pressing
           the number of a gun that is not ready used to do NOTHING —
           no selection, no sound, no message — which is the same dead
           click as the empty rack, one step earlier. A Hull Cannon
           whose level-3 bay has been shot down to two power is exactly
           this case, and it looks identical to a bug from the outside. */
        // A charging gun is selectable too (update87) — see the click above.
        const aimWhy = (w && !w.armed) ? CombatManager.aimRefusal(w) : null;
        if (w && aimWhy) UI.notify(aimWhy, 'warn');
        if (w && !aimWhy && !w.armed) {
          _selectedWeapon = w;
          UI.notify(`${w.label} is still charging — click enemy room; it fires there when ready`, 'info');
        } else if (w && !aimWhy) {
          if (_selectedWeapon === w) {
            // Second press = fire at remembered room (or random if none)
            const t = _aimable(w.targetRoom) ? w.targetRoom : null;
            const why = CombatManager.playerFire(w, t);
            if (why) UI.notify(why, 'warn');
            _selectedWeapon = null;
          } else {
            _selectedWeapon = w;
            UI.notify(`${w.label} — click enemy room`, 'info');
          }
        }
      }
    });

    // Targeted fire: selected weapon + click on enemy room.
    // The room is REMEMBERED — subsequent shots hit the same module.
    if (_selectedWeapon && Input.mouse.leftPressed && _enemyShip) {
      const { x: wx, y: wy } = _worldMouse();
      /* a mini module of their fighter in the air first — she flies over and under their hull (update252) */
      const room = (typeof Fighters !== 'undefined' ? Fighters.targetAt(_enemyShip, wx, wy) : null)
                ?? _enemyShip.rooms.find(r => r.contains(wx, wy));
      if (room && typeof ModuleTips !== 'undefined') ModuleTips.noteAimed?.();   // the gunnery lesson's last step (update333)
      if (room && !_selectedWeapon.armed) {
        // Charging: remember the room and fire the moment it is ready.
        _selectedWeapon.targetRoom = room;
        _selectedWeapon.queuedShot = true;
        UI.notify(`${_selectedWeapon.label} will fire at the ${room.system?.label ?? 'compartment'} when charged.`, 'info');
        _selectedWeapon = null;
      } else if (room) {
        _selectedWeapon.targetRoom = room;
        /* AND IT SAYS SO WHEN IT WILL NOT SHOOT (update59). This click
           used to be able to do NOTHING AT ALL, in silence: an out-of-
           ammo Hull Cannon sat armed and powered and simply ignored the
           order, fight after fight. The refusal comes back from
           playerFire and goes straight on screen. */
        const why = CombatManager.playerFire(_selectedWeapon, room);
        if (why) UI.notify(why, 'warn');
        _selectedWeapon = null;
      }
    }
    /* (The selection used to be dropped the moment a gun was not armed,
       which is what made a charging gun impossible to aim. It is dropped
       now only when the gun is gone — update87.) */
    if (_selectedWeapon && !_playerShip.weapons.includes(_selectedWeapon)) _selectedWeapon = null;

    /* THE QUEUED SHOT (update87): a gun aimed while charging fires at
       its room the moment it is armed — once. */
    _playerShip.weapons.forEach(w => {
      if (!w || !w.queuedShot || !w.armed) return;
      if (!CombatManager.isActive() || !_enemyShip) { w.queuedShot = false; return; }
      w.queuedShot = false;
      const target = _aimable(w.targetRoom) ? w.targetRoom : null;
      const why = CombatManager.playerFire(w, target);
      if (why) UI.notify(why, 'warn');
    });

    // AUTO-fire: weapons with autoFire on shoot their remembered room when charged
    _playerShip.weapons.forEach(w => {
      if (!w || !w.autoFire || !w.armed) return;
      if (!CombatManager.isActive() || !_enemyShip) return;
      const target = _aimable(w.targetRoom) ? w.targetRoom : null;
      const why = CombatManager.playerFire(w, target);
      /* AUTO fires sixty times a second, so the reason is said ONCE per
         gun until it changes — otherwise an empty rack would bury the
         log. Cleared the moment the gun can shoot again. */
      if (why) {
        if (w._lastRefusal !== why) { w._lastRefusal = why; UI.notify(why, 'warn'); }
      } else {
        w._lastRefusal = null;
      }
    });

    // BOARD button
    if (Input.mouse.leftPressed) {
      const bb = _boardRect();
      if (Utils.pointInRect(Input.mouse.x, Input.mouse.y, bb.x, bb.y, bb.w, bb.h)) {
        _launchBoarders();
      }
    }

    // RECALL button — bring selected boarders home
    if (Input.mouse.leftPressed) {
      const rc = _recallRect();
      if (Utils.pointInRect(Input.mouse.x, Input.mouse.y, rc.x, rc.y, rc.w, rc.h)) {
        _recallBoarders();
      }
    }

    // CLOAK hotkey. The button itself now lives ON the cloak module in
    // the bottom power bar (FTL style) — see _activateCloak / the
    // sysActivateIndex zone in renderer._drawPowerBar.
    if (Input.isPressed('KeyC')) {
      const cl = _playerShip?.getSystem('cloaking');
      if (cl) _activateCloak(cl);
    }

    // EJECT button — only drawn when there is a pod to fire.
    if (Input.mouse.leftPressed && _podSeconds() && !_evacRunning()) {
      const pb = _podRect();
      if (Utils.pointInRect(Input.mouse.x, Input.mouse.y, pb.x, pb.y, pb.w, pb.h)) {
        _pressConsumed = true;
        _startEvac();
      }
    }

    // Retreat button (power pips & buttons are handled in _crewMouseUpdate)
    if (Input.mouse.leftPressed) {
      const rb = _retreatRect();
      if (Utils.pointInRect(Input.mouse.x, Input.mouse.y, rb.x, rb.y, rb.w, rb.h)) {
        // BOARD / RECALL / RETREAT are UI buttons, not points in space.
        // Without this the SAME press also reached _crewClickResolve,
        // landed on no room, and cleared the selection — so pressing
        // BOARD dropped the very crew it had just sent.
        _pressConsumed = true;
        if (_wreckMode) _castOffWreck();
        else if (_scuttleReady()) _scuttleHulk();          // update351: a searched hulk is blown, not left
        else if (_canRetreat()) {
          CombatManager.initiateRetreat(1);
          UI.notify('FTL jump initiated…', 'warn');
          _warnOutsideOnRetreat();
        }
      }
    }
    if (Input.isPressed('KeyR')) {
      if (_wreckMode) _castOffWreck();
      else if (_scuttleReady()) _scuttleHulk();
      else if (_canRetreat()) {
        CombatManager.initiateRetreat(1);
        UI.notify('FTL jump initiated…', 'warn');
        _warnOutsideOnRetreat();
      }
    }

    /* A CRATE IN THE WRECKAGE IS AN ORDER (update93b): the click goes to
       the salvage, not to "move the selection here". */
    if (CombatManager.salvage && Input.mouse.leftPressed && !_pressConsumed) {
      const { x: wx, y: wy } = _worldMouse(), crate = _salvageCrateAt(wx, wy);
      if (crate) { _pressConsumed = true; _orderSalvage(crate); }
    }

    // Press/drag/release: UI buttons, doors, rubber-band crew
    // selection and group movement (Windows/FTL style)
    _crewMouseUpdate();


    // Outcomes
    // ── Boss phase machine ──
    if (BossManager.isActive && !_bossEnds()) {
      const bres = BossManager.update(0);
      if (bres === 'next_phase') {
        CombatManager.end();
        UI.notify(`MOTHERSHIP — PHASE ${BossManager.phase + 2}`, 'alert');
        { const at = Ship.bossStation(BossManager.variantDef.layout); _enemyShip = BossManager.nextPhase(at.x, at.y); }
        _combatTimer = 0; _combatFired = false;
        _isoShut(); _playerShip.seatAgainst?.(_enemyShip); _isoOpen();      // higher over a target on the ground (update389); the bosses in 3D, too (update408)
        CombatManager.begin(_playerShip, _enemyShip, 'boss');
        Audio.sfx.bossWarning();
        return;
      }
      if (bres === 'defeated') {
        /* THE WARLORD'S BODY (update316, Act IV): a boss off the board goes into the hold — before the hold is unpacked */
        _bagWantedCommander();
        /* THE CHIP IS HANDED OVER BEFORE THE CONTRACT IS SETTLED —
           `_finishContract` flies her home and unpacks the hold, and a
           reward dropped after that has no hold to land in. */
        _payBossChip();
        // Contract complete — fly home and dock.
        _finishContract();
        CombatManager.end();
        _enemyShip = null;
        return;
      }
    }

    /* …and the victory waits for the film (update193, jj: "zaraz pojawia się
       następne okno"): no notice, no crates, no JUMP until the ECLIPSE and its
       shockwave are over. */
    const _filmHolds = typeof Finish !== 'undefined' && Finish.holdVictory?.();
    /* THE WRECKAGE WHEN SHE GOES (update251, jj 21.11: „przeciwnik zrobił abordaż, zniszczyłem statek, jednak części
       i skrzynki pojawiły się dopiero, jak zabiłem załogę abordażową — a powinno się pojawić w momencie, jak statek
       zniszczony został"): her hull is gone while her boarders still fight on our decks — the crates and the plates
       are in the void already, and a man may go out to them; the win waits for the decks to be clear. */
    if (!CombatManager.isVictory() && !_filmHolds && CombatManager.enemyDown && !BossManager.isActive) {
      if (!CombatManager._salvageRolled) {
        CombatManager._salvageRolled = true;
        if (_salvageWillSpawn()) _spawnSalvage();
      }
      if (CombatManager.salvage) _updateSalvage(dt);
    }
    if (CombatManager.isVictory() && !_filmHolds) {
      _combatTimer += dt;
      if (!_combatFired) {
        _combatFired = true;
        _recoverBoarders();   // emergency teleport off the dying hull
        _creditCrew('wins');
        if (typeof RunTally !== 'undefined') RunTally.noteWin();     // update180
        _onWin();
        UI.notify('Enemy destroyed — repair, then JUMP when ready', 'good');
      }
      /* ONLY A HULL THAT WENT UP leaves crates in the void (update93b) —
         once per fight, and "the fight" is CombatManager's: begin() clears it. */
      if (!CombatManager._salvageRolled) {
        CombatManager._salvageRolled = true;
        if (_enemyShip && (_enemyShip.destroyed || _enemyShip.hull <= 0)) _spawnSalvage();
      }
      _updateSalvage(dt);
      if (_leaveWarnT > 0) _leaveWarnT -= dt;
      // Player decides when to leave: ENTER or the JUMP button.
      // Crew keep repairing, shields recharge in the meantime.
      const W = Renderer.getWidth();
      const jumpHit = Input.mouse.leftPressed &&
        Utils.pointInRect(Input.mouse.x, Input.mouse.y, W/2 - 80, 90, 160, 40);
      // ENTER, not Space: Space is the pause key now and means only
      // that. The JUMP button beside this line does the same job for a
      // player who never touches the keyboard.
      if (_combatTimer > 1.0 && (Input.isPressed('Enter') ||
          Input.isPressed('NumpadEnter') || jumpHit) && _leaveOutsideConfirmed()) {
        /* ANYBODY STILL OUT THERE IS LEFT THERE (update93b). */
        _abandonOutside('left behind in the wreckage');
        _setSalvage(null);
        CombatManager.end(); _enemyShip = null; _selectedWeapon = null;
        Commander?.setEnemy?.(null);
        /* WINNING IS AN EXIT TOO (update40). Every other way out of a
           fight cleared the nebula's −2 reactor penalty; this one did
           not, so a won ambush left you sitting on the map with the
           medbay and life support starved until the next jump. */
        _playerShip.reactor.penalty = 0; _nebulaCombat = false;
        _clearWreckMode();
        _saveShip(); _leaveFight('map'); Audio.playMusic('explore');
      }
    }
    /* The pod counts down WHILE the fight goes on — that is the whole
       tension of it, and it is why this sits above the defeat check:
       a countdown that finishes on the same frame the hull dies gets
       him out, and one that does not, does not. */
    _tickEvac(dt);
    // The pod finishing ENDS the run — do not carry on updating a
    // fight that no longer has a ship in it.
    if (STATE !== 'combat') return;

    if (CombatManager.isDefeat()) { if (!_reAtumRescue('hull')) _onLose(); return; }

    // Total crew wipe — count boarders too, so a full-crew boarding
    // action doesn't false-trigger game over while they're in transit
    // or fighting aboard the enemy.
    if (_playerCrewAliveCount() === 0) {
      UI.notify('All crew lost…', 'alert');
      _onLose();
      return;
    }
    if (CombatManager.isFled()) {
      /* the scavengers' tanks not taken: the beacon may go up again here (update208, jj: "jak nie
         mamy paliwa i damy WALCZ i nie zdobędziemy, wtedy powinniśmy mieć możliwość ponownego wezwania") */
      if (_sosFightPending) _sosNode = null;
      _sosFightPending = false;   // ran away from the scavengers, no prize
      _creditCrew('escapes');
      /* WE JUMPED: whoever was outside stays outside (update93b). */
      _recoverBoarders({ aboardLost: 'left behind when we jumped', flightLost: 'left behind when we jumped' });
      CombatManager.end(); _enemyShip = null; _saveShip();
      _playerShip.reactor.penalty = 0; _nebulaCombat = false;
      _clearWreckMode();          // see the comment on _clearWreckMode
      // the drive is spun: the jump is the node he picks next (update138)
      UI.notify('Escaped! Pick where to jump.', 'good'); _leaveFight('map'); Audio.playMusic('explore');
      return;
    }
    // The ENEMY completed their escape — they jump out, no loot.
    if (CombatManager.isEnemyFled() && CombatManager.patrolRelease) {
      /* THE PATROL LETS GO OF YOU (update231): the scan was clean, or the
         inspectors took what they came for (`_patrolEvent('verdict')`). No
         salvage: nobody fought. */
      _sosFightPending = false;
      UI.notify('The patrol releases the TRACTOR and peels away.', 'info');
      _recoverBoarders();               // anyone of ours in transit comes home
      CombatManager.end(); _enemyShip = null; _saveShip();
      _playerShip.reactor.penalty = 0; _nebulaCombat = false;
      _clearWreckMode();
      _leaveFight(); Audio.playMusic('explore');
      return;
    }
    if (CombatManager.isEnemyFled()) {
      /* HER BOARDERS ARE LEFT BEHIND (update287, jj 2.12: the fight went on with their men on our deck, and when they
         were beaten we were thrown onto the map): she jumped without them — the screen stays until our decks are
         clear, then we fly on. */
      if (CombatManager.intrudersAboard?.()) {
        if (!_strandedSaid) { _strandedSaid = true; UI.notify('Their ship has jumped — her boarders are left behind on our deck. Clear them out!', 'alert'); }
        return;
      }
      /* their last shots land first (update209): the fight ends when nothing of theirs is in the air,
         or after FLED_SHOTS_MAX seconds whatever happens */
      _fledWait = (_fledWait ?? 0) + (dt ?? 0);
      if (CombatManager.theirShotsInFlight?.() > 0 && _fledWait < FLED_SHOTS_MAX) return;
      _fledWait = 0;
      if (_sosFightPending) _sosNode = null;    // they got away with their He2: call again (update208)
      _sosFightPending = false;   // they jumped out with their tanks
      /* THEY JUMPED WITH OUR PEOPLE ABOARD (update93b): gone with them. */
      /* …or a bunker or a mech nobody could hurt went quiet (update259): our people come home from it */
      const quietGround = CombatManager.escapeWhy === 'ground', who = _enemyShip?.label ?? 'Their position';
      _recoverBoarders(quietGround ? {} : { aboardLost: 'carried off on the enemy ship' });
      CombatManager.end(); _enemyShip = null; _saveShip();
      _playerShip.reactor.penalty = 0; _nebulaCombat = false;
      _clearWreckMode();
      UI.notify(quietGround ? `${who} goes quiet — neither side can hurt the other. We fly on; nothing to salvage.`
                            : 'Enemy ship ESCAPED — no salvage…', 'warn');
      _leaveFight(); Audio.playMusic('explore');
      return;
    }
    // One-shot alert the moment they start spooling their drive
    /* The beam's moments (update171), said once each. */
    const _tn = CombatManager.consumeTractorNotice?.();
    if (_tn === 'broken') UI.notify((CombatManager.tractorHold?.() ?? 0) > 0
      ? '⚓ Your ENGINES tear free of their TRACTOR — the drive is free. JUMP!'      // out-powered (update231)
      : '⚓ Their TRACTOR is down — the drive is free. JUMP!', 'info');
    else if (_tn === 'held') UI.notify('⚓ They have the TRACTOR running again — you are held.', 'alert');
    else if (_tn === 'provoked') UI.notify('⚠ You fired on the patrol — they shoot back. Break their TRACTOR, out-power it, or beat them.', 'alert');
    if (CombatManager.consumeBurnNotice?.()) {
      UI.notify('⚠ FULL BURN — they are breaking away! Hit their ENGINES now, or they are gone in seconds!', 'alert');
      Audio.sfx.bossWarning?.();
    }
    if (CombatManager.consumeEscapeNotice()) {
      UI.notify(CombatManager.escapeWhy === 'stalemate'
        ? '⚠ ENEMY GIVES UP — a minute without hurting you, they are spooling to RUN. Kill their cockpit or engines!'
        : CombatManager.escapeWhy === 'alone'
        ? '⚠ THEIR LAST MAN IS RUNNING — kill their cockpit or engines!'
        : '⚠ ENEMY IS TRYING TO ESCAPE — kill their cockpit or engines!', 'alert');
      Audio.sfx.bossWarning?.();
    }
  }

  /** THE TEAR SHE LEAVES (update278): a white streak along her line and a flash at her stern as she jumps out. */
  function _drawJumpFlash(ctx, sh, j, dx) {
    const rs = sh.rooms ?? []; if (!rs.length) return;
    const x0 = Math.min(...rs.map(r => r.x)), x1 = Math.max(...rs.map(r => r.x + r.w));
    const y0 = Math.min(...rs.map(r => r.y)), y1 = Math.max(...rs.map(r => r.y + r.h)), cy = (y0 + y1) / 2;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const a = Math.sin(Math.PI * Math.min(1, j * 1.1));
    const g = ctx.createLinearGradient(x0, 0, x1 + dx + 400, 0);
    g.addColorStop(0, 'rgba(140,200,255,0)'); g.addColorStop(0.6, `rgba(170,220,255,${0.45 * a})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    const h = Math.max(4, (y1 - y0) * 0.5 * (1 - j));
    ctx.fillStyle = g; ctx.fillRect(x0, cy - h / 2, x1 - x0 + dx + 400, h);
    const r = 30 + 140 * j, fl = ctx.createRadialGradient(x0, cy, 0, x0, cy, r);
    fl.addColorStop(0, `rgba(255,255,255,${0.8 * a})`); fl.addColorStop(1, 'rgba(120,190,255,0)');
    ctx.fillStyle = fl; ctx.beginPath(); ctx.arc(x0, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  /** The pod badge beside the commander, its countdown, and its hover. */
  function _drawEvac(ctx, map = false) {
    if (!_commander && !_evacRunning()) return;
    const r = _podRect();
    const state = map ? 'dark' : _evacRunning() ? 'run' : _podState();
    const col = state === 'run' ? '#ff2d44' : state === 'live' ? '#ff8adf' : '#3a4560';
    const hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, r.x, r.y, r.w, r.h);

    ctx.save();
    if (_flightKit()) FlightKit.podKey(ctx, state, _evacT, _evacT / (_evacSecs || 1));      // a key in the captain's plate (update395)
    else {
    ctx.fillStyle = state === 'run' ? 'rgba(40,10,14,0.9)'
                  : hot && state === 'live' ? 'rgba(255,138,223,0.18)' : 'rgba(13,17,32,0.85)';
    ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 3); ctx.fill();
    if (state === 'run') {
      // The countdown drains the badge from the top.
      const frac = Utils.clamp(_evacT / (_evacSecs || 1), 0, 1);
      ctx.fillStyle = 'rgba(255,45,68,0.45)';
      ctx.fillRect(r.x + 1, r.y + 1 + (r.h - 2) * (1 - frac), r.w - 2, (r.h - 2) * frac);
    }
    ctx.strokeStyle = col; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 3); ctx.stroke();

    // The pod: a capsule with a porthole and a flame under it.
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2 - 1;
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 4, 6.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy - 1.5, 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 2.5, cy + 6.5); ctx.lineTo(cx, cy + 9.5); ctx.lineTo(cx + 2.5, cy + 6.5);
    ctx.stroke();

    if (state === 'run') {
      ctx.fillStyle = '#ffd7d7';
      ctx.font = 'bold 10px Share Tech Mono, monospace';
      ctx.textAlign = 'left';
      // In the bar now (update104): over the KNOWLEDGE word beside it.
      ctx.fillStyle = 'rgba(40,10,14,0.95)';
      ctx.fillRect(r.x + r.w + 2, r.y, 56, 14);
      ctx.fillStyle = '#ffd7d7';
      ctx.fillText(`POD ${Math.ceil(_evacT)}s`, r.x + r.w + 4, r.y + 11);
    }
    }

    if (hot) {
      const k = (typeof Commander !== 'undefined' && Commander.KARMA) ? Commander.KARMA.EVACUATE : -10;
      const lines = map
        ? [_podState() === 'live' ? 'ESCAPE POD — ready' : 'ESCAPE POD — none that works', 'It launches in a fight only: the Re-Atum', 'tablet on the commander\'s board carries it.']
        : state === 'run'
        ? ['ESCAPE POD — LAUNCHING', `${Math.ceil(_evacT)}s left. The fight goes on:`,
           'if the hull or the last hand dies first,', 'the commander dies with them.']
        : state === 'live'
        ? ['ESCAPE POD — click to launch', `${_podSeconds()}s countdown, the fight goes on.`,
           'The commander comes home with his levels', 'and tablets. Ship, hold and crew are lost.',
           `Karma ${k}.`]
        : state === 'dark'
        ? ['ESCAPE POD — Re-Atum is DARK', 'Re-Atum is mounted, but it works at', 'nothing (the wall, or INT 0).']
        : ['ESCAPE POD — none', 'No Re-Atum tablet on the commander\'s', 'board. Mount one at the base.'];
      ctx.font = '9px Share Tech Mono, monospace';
      const w = Math.max(...lines.map(t => ctx.measureText(t).width)) + 12;
      const bx = r.x, by = r.y + r.h + 4, bh = lines.length * 12 + 6;
      ctx.fillStyle = 'rgba(7,8,15,0.95)';
      ctx.fillRect(bx, by, w, bh);
      ctx.strokeStyle = col; ctx.strokeRect(bx + 0.5, by + 0.5, w - 1, bh - 1);
      ctx.textAlign = 'left';
      lines.forEach((t, i) => {
        ctx.fillStyle = i === 0 ? (state === 'none' || state === 'dark' ? '#7a90a8' : col) : '#c8d4e4';
        ctx.fillText(t, bx + 6, by + 13 + i * 12);
      });
    }
    ctx.restore();
  }

  /** The body menu, drawn wherever the game is. Closes itself if the
   *  body it points at has left the ship — a panel hanging over an
   *  empty patch of deck is the sort of thing that outlives its
   *  subject and then takes a click meant for something else. */
  function _drawBodyMenu(ctx) {
    if (Renderer.RADIAL) Renderer.RADIAL.open = !!_bodyMenu;      // his CREW FILE keeps away while the wheel is up (update381)
    if (_fighterMenu && _playerShip) Renderer.drawBodyMenu(ctx, _fighterMenu.x, _fighterMenu.y, 'FIGHTER', _fighterMenuRefusal, _fighterMenuActs());
    if (!_bodyMenu) return;
    const body = _bodyMenuBody();
    if (!body) { _bodyMenu = null; return; }
    Renderer.drawBodyMenu(ctx, _bodyMenu.x, _bodyMenu.y, body.name,
                          (act) => _menuRefusal(body, act),
                          _menuActsFor(body), {
      age: _bodyMenu.t0 != null ? ((_prevTime ?? 0) - _bodyMenu.t0) / 1000 : 1,
      level: (act) => body.dead || body.isRobot ? null : act === 'feed' ? (body.hunger ?? 100) / 100 : act === 'heal' && body.maxHp > 0 ? body.hp / body.maxHp : null,
      face: _bodyMenu.fromRoster && Renderer.drawCrewPortrait ? (c, x, y) => Renderer.drawCrewPortrait(c, body, x - 17, y - 17, 34, typeof CORP_DEFS !== 'undefined' ? CORP_DEFS[body.race]?.color : undefined) : null,
    });
  }

  /**
   * THE BEAM (update171, mk_tractor): a cone from the emitter on their bow
   * over our hull, ripples running back toward them, lock brackets at our
   * corners, and the banner — who holds us, the inspection's clock, the way
   * out. Their tractor room is marked by its own module art and icon.
   */
  /* UNDER THE PLATE, ONE AFTER ANOTHER (update391, „posprawdzaj ogólnie UI"): the jump's bar, the pod's, the patrol's
     banner and the rocks' line each had a height typed in — 42, 70, 54, 116 — and the jobs' line at 46 lay under three of
     them. Whoever is up now takes the next place under that line. */
  function _underPlate() {
    const box = Renderer.runGoalsBox?.() ?? { y: 46, h: 17 }, out = {};
    let y = box.y + box.h + 5;
    const take = (key, h) => { out[key] = y; y += h + 5; };
    if (CombatManager.retreatProgress > 0) take('jump', 22);
    if (_boardingParty) take('pod', 22);
    const talk = typeof Patrol !== 'undefined' && _playerShip ? Patrol.bannerLines(_playerShip) : null;
    if (talk && _patrolLook()) take('patrol', Patrol.plateH(_playerShip));
    else if (talk || CombatManager.tractorLocked?.()) take('patrol', talk?.bar != null ? 52 : 44);
    if (CombatManager.asteroids) take('rocks', 12);
    out.end = y;
    return out;
  }
  /** The patrol in her new dress (update395). */
  const _patrolLook = () => typeof Patrol !== 'undefined' && !!Patrol.LOOK?.on && typeof UITrim !== 'undefined' && UITrim.on() && Patrol.active();
  function _drawTractor(ctx) {
    if (!_playerShip || !_enemyShip) return;
    if (_patrolLook()) {
      const t = (_prevTime ?? 0) / 1000, talks = Patrol.talking(), locked = !!CombatManager.tractorLocked?.();
      if (talks || locked) Patrol.drawBeam(ctx, _playerShip, _enemyShip, t, locked);
      Patrol.drawMarks(ctx, _enemyShip, t);
      if (talks) {
        const plate = () => Patrol.drawPlate(ctx, _playerShip, Renderer.getWidth() / 2, _underPlate().patrol ?? 68, t);
        if (typeof Lens !== 'undefined') Lens.flat(ctx, plate); else plate();
        return;
      }
      if (!locked) return;
      const hold = CombatManager.tractorHold?.() ?? 0, drive = CombatManager.playerDrive?.() ?? 0;
      const banner = () => _drawPatrolBanner(ctx, null, 'TRACTOR LOCK — LUNAR PATROL', `holds ENGINES ≤ ${hold} · yours ${drive} · break the TRACTOR or power ENGINES to ${hold + 1}`);
      if (typeof Lens !== 'undefined') Lens.flat(ctx, banner); else banner();
      return;
    }
    const E = _enemyShip, P = _playerShip;
    const talk = (typeof Patrol !== 'undefined') ? Patrol.bannerLines(P) : null;     // update231
    const held = !!CombatManager.tractorLocked?.();
    if (!held && !talk) return;
    const room = E.rooms.find(r => r.system?.type === 'tractor');
    if (held && room) {
    const t = (_prevTime ?? 0) / 1000, pb = P.roomBounds(), eb = E.roomBounds();
    const nose = { x: eb.x - 8, y: room.y + room.h / 2 };
    const ax = pb.x + pb.w + 10, top = pb.y - 24, bot = pb.y + pb.h + 24;
    ctx.save();
    // the emitter on their bow
    ctx.fillStyle = '#20343c'; ctx.strokeStyle = '#5fe8ff'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(nose.x, nose.y, 11, Math.PI * 0.5, Math.PI * 1.5); ctx.fill(); ctx.stroke();
    // the cone
    const g = ctx.createLinearGradient(nose.x, 0, ax - 60, 0);
    g.addColorStop(0, 'rgba(95,232,255,0.40)'); g.addColorStop(1, 'rgba(95,232,255,0.08)');
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(nose.x - 8, nose.y - 6); ctx.lineTo(ax, top); ctx.lineTo(pb.x - 20, top);
    ctx.lineTo(pb.x - 20, bot); ctx.lineTo(ax, bot); ctx.lineTo(nose.x - 8, nose.y + 6); ctx.closePath(); ctx.fill();
    // ripples drawn back toward the cruiser
    ctx.strokeStyle = 'rgba(160,245,255,0.5)'; ctx.lineWidth = 1;
    for (let k = 0; k < 7; k++) {
      const f = ((k / 7) + t * 0.35) % 1, x = ax - f * (ax - nose.x);
      const half = (bot - top) / 2 * (1 - f) + 6 * f, my = nose.y + ((top + bot) / 2 - nose.y) * (1 - f);
      ctx.globalAlpha = 0.25 + 0.5 * f;
      ctx.beginPath(); ctx.moveTo(x, my - half); ctx.quadraticCurveTo(x - 12, my, x, my + half); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // lock brackets on our hull
    ctx.strokeStyle = '#5fe8ff'; ctx.lineWidth = 3; const B = 22;
    [[pb.x - 14, top + 8, 1, 1], [pb.x + pb.w + 14, top + 8, -1, 1], [pb.x - 14, bot - 8, 1, -1], [pb.x + pb.w + 14, bot - 8, -1, -1]]
      .forEach(([x, y, sx, sy]) => { ctx.beginPath(); ctx.moveTo(x, y + sy * B); ctx.lineTo(x, y); ctx.lineTo(x + sx * B, y); ctx.stroke(); });
    // a ring round the module that holds us: the target
    ctx.strokeStyle = 'rgba(95,232,255,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(room.x - 3, room.y - 3, room.w + 6, room.h + 6, 4); ctx.stroke();
    ctx.restore();
    }
    /* THE BANNER (update231): while the patrol talks, what she asked for and
       how the scan is going; held in a fight, what the beam holds and what
       tears free of it. */
    const hold = CombatManager.tractorHold?.() ?? 0, drive = CombatManager.playerDrive?.() ?? 0;
    const title = talk ? talk.title : (E.layout?.customs ? 'TRACTOR LOCK — LUNAR PATROL' : 'TRACTOR LOCK');
    const sub = talk ? talk.sub
      : `holds ENGINES ≤ ${hold} · yours ${drive} · break the TRACTOR or power ENGINES to ${hold + 1}`;
    const banner = () => _drawPatrolBanner(ctx, talk, title, sub);
    if (typeof Lens !== 'undefined') Lens.flat(ctx, banner); else banner();        // a plate of the screen (update391)
  }
  function _drawPatrolBanner(ctx, talk, title, sub) {
    ctx.save();
    const bw = 500, bh = talk?.bar != null ? 52 : 44, bx = Math.round(Renderer.getWidth() / 2 - bw / 2), by = _underPlate().patrol ?? 68;
    ctx.fillStyle = 'rgba(6,22,30,0.94)'; ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#5fe8ff'; ctx.lineWidth = 1.5; ctx.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px Share Tech Mono, monospace'; ctx.fillStyle = '#9ff4ff';
    ctx.fillText(title, bx + bw / 2, by + 18);
    ctx.font = '11px Share Tech Mono, monospace'; ctx.fillStyle = '#ffd36b';
    ctx.fillText(sub, bx + bw / 2, by + 34);
    if (talk?.bar != null) {
      ctx.fillStyle = '#10303a'; ctx.fillRect(bx + 20, by + 41, bw - 40, 5);
      ctx.fillStyle = '#5fe8ff'; ctx.fillRect(bx + 20, by + 41, (bw - 40) * talk.bar, 5);
    }
    ctx.textAlign = 'left';
    ctx.restore();
  }

  function _drawCombat(ctx) {
    /* THE CAMERA CLOSES IN (update193): while an ECLIPSE or a QUARTER plays,
       the world is drawn zoomed on her, drifting toward the middle, and
       shaking with every burst; the HUD and the banner stay put. */
    const _cine = (typeof Finish !== 'undefined' && Finish.cinema) ? Finish.cinema() : null;
    if (_cine) {
      const CW = Renderer.getWidth(), CH = Renderer.getHeight();
      const { x: fx, y: fy } = typeof Lens !== 'undefined' ? Lens.screen(_cine.x, _cine.y) : _cine, drift = 0.25 * _cine.k;
      ctx.save();
      /* never past the painted edge (update388: a dark strip showed on the right) */
      const tx = Utils.clamp(fx + (CW / 2 - fx) * drift, CW - (CW - fx) * _cine.zoom, fx * _cine.zoom);
      ctx.translate(tx + _cine.sx, fy + (CH / 2 - fy) * drift + (_cine.down ?? 0) + _cine.sy);
      ctx.scale(_cine.zoom, _cine.zoom);
      ctx.translate(-fx, -fy);
    }
    /* THE SKY AND THE GROUND RUN AT OUR SPEED (update188): both clocks are
       advanced by `_chaseScroll` in proportion to how fast we fly. */
    /* …and a painted sky, when the yards' painters sent one (update199) */
    /* A DOCKED HULK IS SEEN AS IT WAS DOCKED (update324): the docking's own sky, no plain under it, the sleeve out */
    const _iso = typeof Iso !== 'undefined' && Iso.on();                  // the 3D fight (update397)
    if (_iso) { Iso.tick(_paused || _B().open); Iso.aiming = !!_selectedWeapon; }                             // its own clock: one step a frame, none in pause (update399)
    const _docked = _wreckMode && !!_enemyShip?._sleeve;
    if (_docked) Renderer.drawBackground(0);
    else if (_iso) Iso.ground(ctx, _chaseScroll.ground, _enemyShip?.layout?.grounded ? 'siege' : 'two');
    else if (!(typeof CombatGround !== 'undefined' && CombatGround.drawSky?.(ctx, _chaseScroll.ground))) Renderer.drawBackground(_chaseScroll.stars);
    /* THE MOON UNDER THE FIGHT (update170): the plain, in the sector's
       tint; it slides by while both hulls fly, it stands still under a
       bunker. Only the eye — no rule reads it. */
    const _ground = typeof CombatGround !== 'undefined' && !_docked && !_iso;      // in 3D the Moon is js/iso.js's own (update403)
    if (_ground) CombatGround.draw(ctx, Save.getRun()?.sector ?? 1, _chaseScroll.ground, CombatGround.moving(_playerShip, _enemyShip));
    /* THE LIGHT OF THE FIGHT (update372): what burns lights the plain here, the hulls below; and the world jolts */
    const _light = typeof LightFX !== 'undefined' ? LightFX.scene(_playerShip, _enemyShip, (_prevTime ?? 0) * 0.001) : null;
    const _jolt = typeof LightFX !== 'undefined' ? LightFX.shake() : null;
    if (_light && _iso && !_docked) LightFX.ground(ctx, _light, 0, Iso.pools(_playerShip, _enemyShip));      // the drives, the shots and the blasts light the Moon (update407)
    if (_jolt) { ctx.save(); ctx.translate(_jolt.x, _jolt.y); }
    // (crew selection visuals drawn after ships, see below)

    // Nebula backdrop — drifting violet clouds behind the ships
    if (_nebulaCombat) Renderer.drawNebula(ctx, _prevTime * 0.001);
    // …or the rocks of an asteroid field (update100)
    if (CombatManager.asteroids) Renderer.drawAsteroidField(ctx, _prevTime * 0.001);
    /* THE LENS (update391, js/lens.js): the sky, the plain and the clouds fill the screen; the hulls and everything that
       happens round them are drawn a little smaller, so the two stand further apart. It ends with the sparks. */
    const _lens = typeof Lens !== 'undefined' && Lens.begin(ctx);
    if (_light && _ground) LightFX.ground(ctx, _light, _lens ? Lens.world(0, CombatGround.HORIZON).y : CombatGround.HORIZON);

    /* Both hulls go through the film (update118): while a fight opens,
       you slide in from the jump and he drops out of his. */
    const _drawHull = (sh, own = false) => {
      /* Her shadow and her ground only once she is where she stays — not
         while the film still hides her or slides her in (update170). */
      const p = (typeof JumpScene !== 'undefined' && JumpScene.placement) ? JumpScene.placement(sh) : null;
      const settled = _ground && (!p || (p.visible && p.dx === 0 && p.sx === 1));
      if (settled && !own) CombatGround.under(ctx, sh, _prevTime ?? 0);
      /* a hull that breaks, boils away or turns to ash is painted by the scene (update388, js/finishfx.js) */
      if (typeof Finish !== 'undefined' && Finish.drawHull?.(ctx, sh)) return;
      (typeof JumpScene !== 'undefined') ? JumpScene.drawShip(ctx, sh) : sh.draw(ctx);
      if (settled) CombatGround.over(ctx, sh);
    };
    /* Who each side's guns point at — the weapons' displays show the
       chance to hit him (update120). Set where both ships are known. */
    if (_playerShip) _playerShip.foe = (_enemyShip && !_enemyShip.destroyed) ? _enemyShip : null;
    if (_enemyShip)  _enemyShip.foe  = _playerShip ?? null;
    if (_iso) {                                                            // each shadow goes with its hull: in from the jump, along the chase, away with her (update403)
      const under = (sh, dx, fn) => { const p = typeof JumpScene !== 'undefined' && JumpScene.placement ? JumpScene.placement(sh) : null; if (p && !p.visible) return; ctx.save(); ctx.translate((p?.dx ?? 0) + dx, 0); Lens.flat(ctx, fn); ctx.restore(); };
      if (_playerShip) under(_playerShip, 0, () => Iso.shadow(ctx, _playerShip));
      if (_enemyShip && CombatManager.jumpOut?.() == null && !CombatManager._jumpedOut) under(_enemyShip, _enemyShip.destroyed ? 0 : ((typeof Chase !== 'undefined' && Chase.drawOffset) ? Chase.drawOffset(CombatManager.chase) : 0) + (CombatManager.escapeOffset?.() ?? 0), () => Iso.foeShadow(ctx, _enemyShip, _chaseScroll.ground));
    }
    if (_iso && _enemyShip?.destroyed) Iso.drawFall(ctx, _enemyShip, _chaseScroll.ground);
    _drawSleeve(ctx);                        // under both hulls: their skins close over its ends (update324)
    if (_playerShip) _drawHull(_playerShip);
    if (_enemyShip && !_enemyShip.destroyed) {
      /* CLIPPED WINGS lists the hull (update183) — the eye only. */
      const tf = (typeof Finish !== 'undefined') ? Finish.hullTransform(_enemyShip) : null;
      const _ownGround = typeof Finish !== 'undefined' && !!Finish.drawUnder?.(ctx, _enemyShip);      // update388
      if (tf) { ctx.save(); ctx.translate(tf.cx + (tf.dx ?? 0), tf.cy + tf.dy); ctx.rotate(tf.angle); ctx.translate(-tf.cx, -tf.cy); }
      /* THE FRACTION OF HER SLIDE (update250): drawn, so she glides instead of stepping a pixel at a time */
      /* …and her ESCAPE (update278): a lit burn pulls her ahead, the jump-out flings her off, stretched and fading */
      const _cdx = ((typeof Chase !== 'undefined' && Chase.drawOffset) ? Chase.drawOffset(CombatManager.chase) : 0)
                 + (CombatManager.escapeOffset?.() ?? 0);
      const _jo = CombatManager.jumpOut?.() ?? null;
      const _through = _jo === 1 && CombatManager._jumpedOut;          // she is gone: nothing of her is drawn (update285)
      if (!_through) {
        if (_cdx || _jo != null) {
          ctx.save(); ctx.translate(_cdx, 0);
          if (_jo != null) {
            /* stretched from her stern and squeezed about her own middle (update285: about the screen's top she slid
               upwards as she went — part of „dziwnie wygląda") */
            const rs = _enemyShip.rooms ?? [];
            const ax = rs.length ? Math.min(...rs.map(r => r.x)) : 0;
            const ay = rs.length ? (Math.min(...rs.map(r => r.y)) + Math.max(...rs.map(r => r.y + r.h))) / 2 : 0;
            if (!_iso) { ctx.translate(ax, ay); ctx.scale(1 + 1.2 * _jo * _jo, 1 - 0.3 * _jo * _jo); ctx.translate(-ax, -ay); }
            ctx.globalAlpha = Math.max(0, 1 - Math.max(0, _jo - 0.45) / 0.55);
          }
        }
        _drawHull(_enemyShip, _ownGround);
        if (_cdx || _jo != null) ctx.restore();
        /* the pixel warp plays it when its sheet is there (update286, CombatManager._startJumpOut) */
        if (_jo != null && !(typeof PixFX !== 'undefined' && PixFX.ready('warp_out'))) _drawJumpFlash(ctx, _enemyShip, _jo, _cdx);
      }
      if (tf) ctx.restore();
    }
    /* THE FIGHTERS IN THE AIR (update250): both sides', and the tracers of a dogfight — over both hulls */
    if (typeof Fighters !== 'undefined') Fighters.drawAir(ctx, [_playerShip, _enemyShip && !_enemyShip.destroyed ? _enemyShip : null],
                                                          { aiming: !!_selectedWeapon, mouse: (typeof Input !== 'undefined') ? _worldMouse() : null });
    // FATALITY / MERCY scenes (update183) — and the ECLIPSE's shockwave after her hull has gone (update193)
    if (_enemyShip && typeof Finish !== 'undefined') Finish.drawScene(ctx);
    // A survivor lying on a wreck says so (update90b).
    if (_wreckMode && _enemyShip) {
      _enemyShip.crew.forEach(c => {
        if (!c._survivor || c.dead) return;
        const pulse = 0.6 + 0.4 * Math.sin((_prevTime ?? 0) * 0.006);
        ctx.save();
        ctx.globalAlpha = c.carriedBy ? 1 : pulse;
        ctx.fillStyle = '#1aff8c';
        ctx.font = 'bold 10px Share Tech Mono, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(c.carriedBy ? 'SURVIVOR → HATCH' : 'SOS', c.x, c.y - 46);   // above his name plate
        ctx.restore();
      });
    }
    if (_boardingParty) _drawParty(ctx, _boardingParty);
    if (_enemyParty)    _drawParty(ctx, _enemyParty);
    _drawSalvage(ctx);
    _drawRockWarning(ctx);
    if (typeof Patrol !== 'undefined') Patrol.drawWorld(ctx, _playerShip, _enemyShip);   // the scan, the torches (update231)
    _drawTractor(ctx);
    _drawHorusEye(ctx);
    _drawCrewSelection(ctx);
    const _flat = (fn) => (_lens ? Lens.flat(ctx, fn) : fn());        // the screen's own things in the middle of the world's
    _flat(() => _drawBodyMenu(ctx));

    // Nebula haze in front — the battle feels buried in the cloud
    if (_nebulaCombat) _flat(() => {
      ctx.fillStyle = 'rgba(140,60,200,0.07)';
      ctx.fillRect(0, 0, Renderer.getWidth(), Renderer.getHeight());
    });

    // Victory: JUMP button (player leaves when ready)
    // (Boss phase machine moved to _updateCombat — it used to race
    //  the victory screen here in draw, which looked like a restart.)

    if (CombatManager.isVictory() && !(typeof Finish !== 'undefined' && Finish.holdVictory?.())) _flat(() => {
      const W = Renderer.getWidth();
      const hover = Utils.pointInRect(Input.mouse.x, Input.mouse.y, W/2 - 80, 90, 160, 40);
      if (typeof UITrim !== 'undefined' && UITrim.on()) { UIKit.button(ctx, W/2 - 80, 90, 160, 40, 'JUMP  [ENTER]', { accent: '#1aff8c', main: true, state: hover ? 'hover' : 'normal', size: 15, icon: 'launch' }); return; }      // update392
      ctx.fillStyle = hover ? 'rgba(26,255,140,0.3)' : 'rgba(13,17,32,0.9)';
      ctx.beginPath(); ctx.roundRect(W/2 - 80, 90, 160, 40, 5); ctx.fill();
      ctx.strokeStyle = '#1aff8c'; ctx.lineWidth = hover ? 2 : 1.5; ctx.stroke();
      ctx.fillStyle = '#1aff8c';
      ctx.font = '14px Orbitron, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('JUMP [ENTER]', W/2, 115);
    });
    if (_light) { LightFX.hulls(ctx, _light); if (typeof PixFX !== 'undefined') LightFX.rings(ctx, PixFX.active(), PixFX.now()); }
    CombatManager.draw(ctx);
    CombatManager.drawBeams(ctx);
    Particles.draw(ctx, 1);
    if (_lens) Lens.end(ctx, _lens);
    if (_jolt) ctx.restore();
    if (_cine) ctx.restore();                      // the film's camera ends with the world (update193)
    /* THE PANELS MAKE ROOM FOR THE FILM (update388): they draw back to the top and the bottom edge as the black bars
       come in, and come back with the end of it — half of every scene used to play behind them. */
    const _room = _cine ? _cine.k : 0;
    if (_room < 0.98) {
      if (_room > 0) { const CW = Renderer.getWidth(), CH = Renderer.getHeight(), h = CH / 2 * (1 - _room); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, CW, h); ctx.rect(0, CH - h, CW, h); ctx.clip(); }
      Renderer.drawHUD({ playerShip: _playerShip, enemyShip: _enemyShip , nebula: _nebulaCombat });
      if (_iso && !_event) FlightKit.capCard?.(ctx);                       // what he is, while the pointer is on his plate (update399)
      if (_room > 0) ctx.restore();
    }
    if (typeof CrewTalk !== 'undefined') CrewTalk.draw(ctx, [_playerShip, _enemyShip]);   // bubbles and the streak (update173)
    if (typeof Radio !== 'undefined' && BossManager.isActive && _enemyShip?.destroyed && Radio.busy()) Radio.draw(ctx, Renderer.getWidth(), Renderer.getHeight(), { card: { y: 92, w: 860 } });      // what is said over his wreck, read as well as heard (update408)
    if (typeof Finish !== 'undefined') Finish.draw(ctx);    // FINISH HER! / FATALITY / MERCY (update182)

    /* ── THE FIGHT ORDERS MOVED (update53) ────────────────────
     * BOARD, RECALL and RETREAT are drawn by the order panel now,
     * under the crew, with every other order. What is left here is the
     * PROGRESS they show while they are running — a boarding party
     * crossing the void and a jump spooling up are states of the
     * fight, not buttons, and they belong over the ships where the
     * player is already looking.
     */
    if (_room < 0.5) _drawEvac(ctx);
    {
      const W = Renderer.getWidth();
      const prog = CombatManager.retreatProgress;
      if (prog > 0) {
        const rb = { x: W / 2 - 90, y: _underPlate().jump ?? 68, w: 180, h: 22 };
        ctx.fillStyle = 'rgba(13,17,32,0.85)';
        ctx.beginPath(); ctx.roundRect(rb.x, rb.y, rb.w, rb.h, 4); ctx.fill();
        ctx.fillStyle = 'rgba(255,124,32,0.35)';
        ctx.beginPath(); ctx.roundRect(rb.x, rb.y, rb.w * prog, rb.h, 4); ctx.fill();
        ctx.strokeStyle = '#ff7c20'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(rb.x, rb.y, rb.w, rb.h, 4); ctx.stroke();
        ctx.fillStyle = '#ff7c20';
        ctx.font = '12px Share Tech Mono, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`JUMPING ${Math.round(prog * 100)}%`, rb.x + rb.w / 2, rb.y + 15);
        ctx.textAlign = 'left';
      }
      if (_boardingParty) {
        const bb = { x: W / 2 - 90, y: _underPlate().pod ?? 68, w: 180, h: 22 };
        ctx.fillStyle = 'rgba(13,17,32,0.85)';
        ctx.beginPath(); ctx.roundRect(bb.x, bb.y, bb.w, bb.h, 4); ctx.fill();
        ctx.strokeStyle = '#ff2d44'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(bb.x, bb.y, bb.w, bb.h, 4); ctx.stroke();
        ctx.fillStyle = '#ff2d44';
        ctx.font = '12px Share Tech Mono, monospace';
        ctx.textAlign = 'center';
        const pct = Math.round(Utils.clamp(
          _boardingParty.breachT / _boardingParty.breachNeed, 0, 1) * 100);
        ctx.fillText(_boardingParty.doorBroken ? 'BOARDING…'
          : `${_boardingParty.recall ? 'RETURN' : 'POD'} ${pct}%`,
          bb.x + bb.w / 2, bb.y + 15);
        ctx.textAlign = 'left';
      }
    }

    // Enemy escape progress — big red warning bar under their readout.
    // Never for a dead hull: the marker used to hang around after we
    // shot the runner down.
    if (_enemyShip && CombatManager.enemyEscapeActive &&
        !_enemyShip.destroyed && _enemyShip.hull > 0 &&
        CombatManager.inProgress()) {
      // `W` is declared inside the button block ABOVE, not at this
      // scope. Reading it here threw a ReferenceError straight out of
      // _drawCombat on every frame the enemy was spooling its drive —
      // the whole frame died, which is what the freezes looked like.
      const W  = Renderer.getWidth();
      const ep = CombatManager.enemyEscapeProgress;
      /* ── THE SPOOL, REDRAWN (update127, jj: "enemy escape bar też słaby,
       * ikona ostrzegawcza wchodzi na działko") ───────────────────────
       * The bar is a drive spooling: one cell per second of the spool,
       * the seconds left at its end, the warning mark INSIDE it. The
       * blinking triangle that hung over their hull sat on their gun;
       * what the player needs on the hull is WHERE TO SHOOT, so the two
       * rooms that stop the jump — the helm and the engines — pulse
       * red instead. */
      const anchored = typeof Chips !== 'undefined' && Chips.running('cone');
      const T  = CombatManager.ENEMY_ESCAPE_TIME ?? 11;
      const left = Math.max(0, Math.ceil((1 - ep) * T));
      const pulse = 0.55 + 0.45 * Math.sin((performance.now() % 100000) * 0.012);
      /* UNDER THEIR PANEL, NOT ON IT (update138, jj: "info enemy FTL panel
         nachodzi na główny panel przeciwnika"). y 84 was clear of the old
         readout; the systems panel of 135 runs down to ~155. Pinned to
         the panel's own rectangle, so it follows whatever height it has. */
      const EP = Renderer.enemyPanelRect?.();
      const ew = EP ? Math.max(220, Math.round(EP.w)) : 300, eh = 24;
      const ex = EP ? Math.max(8, EP.x + EP.w - ew) : W - 320;
      const ey = EP ? EP.y + EP.h + 6 : 84;
      const col = anchored ? '#8fd4ff' : '#ff2d44';
      ctx.save();
      ctx.fillStyle = 'rgba(13,17,32,0.94)';
      ctx.beginPath(); ctx.roundRect(ex, ey, ew, eh, 4); ctx.fill();
      // the mark, inside the bar on the left
      ctx.globalAlpha = anchored ? 1 : pulse;
      ctx.beginPath();
      ctx.moveTo(ex + 14, ey + 4); ctx.lineTo(ex + 23, ey + 20); ctx.lineTo(ex + 5, ey + 20); ctx.closePath();
      ctx.fillStyle = col; ctx.fill();
      ctx.fillStyle = '#0d1120'; ctx.font = 'bold 11px Share Tech Mono, monospace'; ctx.textAlign = 'center';
      ctx.fillText(anchored ? '⚓' : '!', ex + 14, ey + 18);
      ctx.globalAlpha = 1;
      // label
      ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.font = 'bold 10px Share Tech Mono, monospace';
      ctx.fillText(anchored ? 'FTL ANCHORED' : CombatManager.chase?.on ? 'FULL BURN IN' : 'ENEMY FTL', ex + 30, ey + 10);
      ctx.fillStyle = '#c8d0e0'; ctx.font = '9px Share Tech Mono, monospace';
      ctx.fillText(anchored ? `held ${Math.ceil(Chips.runningLeft('cone'))}s` : 'hit COCKPIT / ENGINES', ex + 30, ey + 20);
      // the cells — one per second of the spool
      const cx0 = ex + 132, cw = ew - 132 - 40, n = Math.max(1, Math.round(T));
      const gap = 2, cell = (cw - gap * (n - 1)) / n, lit = ep * n;
      for (let i = 0; i < n; i++) {
        const x = cx0 + i * (cell + gap);
        ctx.fillStyle = 'rgba(255,45,68,0.14)';
        ctx.fillRect(x, ey + 6, cell, eh - 12);
        const f = Utils.clamp(lit - i, 0, 1);
        if (f > 0) { ctx.fillStyle = anchored ? 'rgba(143,212,255,0.8)' : col; ctx.fillRect(x, ey + 6, cell * f, eh - 12); }
      }
      // seconds left, at the end
      ctx.fillStyle = col; ctx.textAlign = 'right'; ctx.font = 'bold 13px Share Tech Mono, monospace';
      ctx.fillText(`${left}s`, ex + ew - 7, ey + 17);
      ctx.strokeStyle = col; ctx.lineWidth = 1;
      ctx.globalAlpha = anchored ? 1 : 0.6 + 0.4 * pulse;
      ctx.beginPath(); ctx.roundRect(ex, ey, ew, eh, 4); ctx.stroke();
      ctx.globalAlpha = 1;

      // ON THE HULL: the two rooms that stop the jump.
      if (!anchored) {
        ['piloting', 'engines'].forEach(type => {
          const sys = _enemyShip.getSystem(type);
          const r = _onScreen(sys ? _enemyShip.getRoomById(sys.roomId) : null);
          if (!r) return;
          ctx.globalAlpha = pulse;
          ctx.strokeStyle = '#ff2d44'; ctx.lineWidth = 2;
          ctx.setLineDash([6, 3]);
          if (!(typeof Iso !== 'undefined' && Iso.frameRoom(ctx, _enemyShip, _enemyShip.getRoomById(sys.roomId)))) ctx.strokeRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;
        });
      }
      ctx.restore();
    }

    // Targeting mode — highlight enemy rooms
    if (_selectedWeapon && _enemyShip) {
      ctx.save();
      const _i3 = typeof Iso !== 'undefined' && Iso.on(), _wm = _worldMouse();
      _enemyShip.rooms.forEach(room => {
        const r = _onScreen(room), hover = _i3 ? room.contains(_wm.x, _wm.y) : Utils.pointInRect(Input.mouse.x, Input.mouse.y, r.x, r.y, r.w, r.h);
        ctx.strokeStyle = hover ? '#ff2d44' : 'rgba(255,45,68,0.4)';
        ctx.lineWidth = hover ? 3 : 1.5;
        ctx.setLineDash(hover ? [] : [5, 4]);
        if (_i3) {      // her own opening, as it leans (update397); a dark line under a bright one, whole, or it is lost on red steel (update406)
          ctx.setLineDash([]); ctx.strokeStyle = 'rgba(10,4,8,0.75)'; ctx.lineWidth = hover ? 6 : 4; Iso.frameRoom(ctx, _enemyShip, room, null); ctx.strokeStyle = hover ? '#ffffff' : '#ff5a70'; ctx.lineWidth = hover ? 2.6 : 1.6; Iso.frameRoom(ctx, _enemyShip, room, hover ? 'rgba(255,45,68,0.32)' : 'rgba(255,45,68,0.07)'); return;
        }
        ctx.strokeRect(r.x, r.y, r.w, r.h);
        if (hover) {
          ctx.fillStyle = 'rgba(255,45,68,0.15)';
          ctx.fillRect(r.x, r.y, r.w, r.h);
        }
      });
      ctx.setLineDash([]); if (_i3) Iso.plates(ctx, _enemyShip);      // their signs over the frames: this is when they are read (update406)
      // Crosshair at cursor
      ctx.strokeStyle = '#ff2d44';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(Input.mouse.x, Input.mouse.y, 10, 0, Math.PI*2);
      ctx.moveTo(Input.mouse.x - 15, Input.mouse.y);
      ctx.lineTo(Input.mouse.x + 15, Input.mouse.y);
      ctx.moveTo(Input.mouse.x, Input.mouse.y - 15);
      ctx.lineTo(Input.mouse.x, Input.mouse.y + 15);
      ctx.stroke();
      ctx.restore();
    }

    if (CombatManager.state === 'retreating') {
      Renderer.drawRetreatBar(CombatManager._retreatTimer / 3.0);
    }
  }

  // ── EVENT ─────────────────────────────────────────────────
  /* SOMEBODY TELLS YOU (update136). The window itself — the faces, the
     typing, the choices — is EventView's (eventview.js); what is here
     is who of OURS says it, and what a click or a key does.

     WHO REPORTS: the man at the helm, because he is the one looking out
     of the window; anybody aboard if the helm is empty; the commander
     if the crew is all cats or all dead. */
  const _ROLE_BY_ROOM = { piloting: 'PILOT', weapons: 'GUNNER', engines: 'ENGINEER',
                          shields: 'SHIELDS', medbay: 'MEDIC', oxygen: 'LIFE SUPPORT' };
  function _eventReporter() {
    const people = (_playerShip?.crew ?? []).filter(c => c && !c.dead
      && (typeof CrewArt === 'undefined' || CrewArt.isPerson(c)));
    const roomOf = (c) => _playerShip?.getRoomById?.(c.roomId)?.type ?? null;
    const man = people.find(c => roomOf(c) === 'piloting') ?? people[0] ?? null;
    if (man) return { rec: man, name: man.name, role: _ROLE_BY_ROOM[roomOf(man)] ?? 'CREW' };
    const cap = _commander ?? (typeof Commander !== 'undefined' ? Commander.active?.() : null);
    if (cap) return { rec: cap, name: cap.name, role: 'COMMANDER' };
    return null;
  }

  /** The other side of a hostile channel: their commander if they have
   *  one, else a man off their crew, else a stranger's face for `role`. */
  /* ── MERCY (update182) ────────────────────────────────────
   * A seal from the captain's book fired (finish.js): they strike their
   * colours. The same door an accepted surrender uses (`acceptSurrender`
   * → `_endCombatPeacefully`), and what comes across is what a FATALITY
   * would have left in the wreck — the fight's CC, their gun and, if a
   * bunk is free, one of their hands. The karma was already paid when
   * the seal fired, so this choice carries none. */
  function _finishMercy(fin) {
    _surrenderAsked = true;
    CombatManager.surrenderOffer = false;
    const def = (typeof RECORD_DEFS !== 'undefined') ? RECORD_DEFS[fin.key] : null;
    const run = Save.getRun();
    const scrap = CombatManager.scrapReward || Utils.randInt(20, 35 + (run?.sector ?? 1) * 5);
    const gun = _enemyShip?.weapons?.find(w => w) ?? null;
    const result = { scrap, acceptSurrender: true, mercy: fin.key };
    /* ONE THING MORE, AND NOT ALWAYS THE SAME (update254, jj 23.11: „teraz za łatwo jest zdobywać załoganta lub broń —
       za każdy open hand jest; nagrody są różne, nieraz O2 i H2 lub He3"): their gun or a hand only sometimes; else
       He2, air or He-3 ore. */
    {
      const pool = [['fuel', 25], ['air', 25], ['he3', 20]];
      if (gun) pool.push(['weaponReward', 18]);
      if (_playerShip && _playerShip.crew.length < 8) pool.push(['crew', 12]);
      let roll = Math.random() * pool.reduce((a, [, w]) => a + w, 0), pick = pool[0][0];
      for (const [k, w] of pool) { if ((roll -= w) < 0) { pick = k; break; } }
      if (pick === 'weaponReward') result.weaponReward = gun.defKey;
      else if (pick === 'crew') result.crew = 1;
      else if (pick === 'fuel') result.fuel = Utils.randInt(2, 4);
      else if (pick === 'air') result.air = 10 * Utils.randInt(8, 15);
      else result.he3 = Utils.randInt(2, 4);
    }
    /* THE REST GO TO THE CELLS (update183, the proposal: "załoga idzie do
       niewoli albo jeden się zaciąga") — as many as our carbonite bay has
       free slabs; one who signs on is one fewer in irons. */
    const hands = _mercyHands().length - (result.crew ? 1 : 0);
    const cells = _playerShip?.freeCells?.() ?? 0;
    const taken = Math.max(0, Math.min(hands, cells));
    if (taken > 0) result.mercyPrisoners = taken;
    /* the cards and the words agree (update320): what you may take — one of two — then where the rest of them go */
    const keys = _offerCards(result);
    const after = taken > 0 ? ` ${taken} of them go to your cells (${MERCY_PRISONER_BOUNTY(run?.sector)} CC each at the yard).`
                : hands > 0 ? ' The rest you let go — no free cell.' : '';
    _event = {
      title: `${(typeof RECORD_KINDS !== 'undefined' ? RECORD_KINDS.mercy?.word : null) ?? 'QUARTER'} — ${def?.label ?? 'THE SEAL'}`,
      speaker: _foeSpeaker('ENEMY VESSEL'),
      text: `They strike their colours. "We are done. Take what you want." ${keys.length > 1 ? 'You may take one' : 'You take'}: ${_offerWords(result, keys, gun?.label)}.${after}`,
      choices: [{ label: `Let them go — ${keys.length > 1 ? 'pick one' : 'take'}: ${_offerWords(result, keys, gun?.label)}`, result }],   // update333: what, on the button
    };
    STATE = 'event';
  }

  /** Theirs still standing to strike: alive, not a pet, not already in irons. */
  function _mercyHands() {
    return (_enemyShip?.crew ?? []).filter(c => c.alive && !c.isPet && !c.isPrisoner && !c.isPlayer && !c.isPest);
  }
  const MERCY_PRISONER_BOUNTY = (sector) => 15 + 10 * Utils.clamp(sector ?? 1, 1, 3);
  /** Take `n` of them to our cells — their commander first, if he is aboard. */
  function _takeMercyPrisoners(n) {
    if (!_playerShip || !(n > 0)) return 0;
    let got = 0;
    const cap = (typeof Commander !== 'undefined') ? Commander.enemy() : null;
    if (cap && _playerShip.freeCells() > 0 && _lockUpCommander()) { got++; Commander.setEnemy?.(null); }
    const sector = Save.getRun()?.sector ?? 1;
    for (const c of _mercyHands()) {
      if (got >= n || _playerShip.freeCells() <= 0) break;
      if (!_playerShip.takePrisoner({ id: c.id, name: c.name, race: c.race, level: c.level ?? undefined,
                                      bounty: MERCY_PRISONER_BOUNTY(sector) })) break;
      _enemyShip.crew = _enemyShip.crew.filter(x => x !== c);
      got++;
    }
    if (got) UI.notify(`${got} of theirs in irons — keep the carbonite bay powered.`, 'good');
    return got;
  }

  /* The sky's and the ground's own clocks (update188): they run at our
     speed — the old pace at CHASE.REF_SPEED, stopped at 0. Out of a chase
     (no CombatManager.chase yet) they run at the old pace. */
  const _chaseScroll = { ground: 0, stars: 0, k: null };
  function _advanceChaseScroll(dt) {
    const ch = CombatManager.chase;
    const want = ch && typeof CHASE !== 'undefined' ? (ch.on ? ch.vPlayer / CHASE.REF_SPEED : 0) : 1;
    /* SHE GATHERS SPEED (update199): the world does not jump to a new pace
       with the throttle — it follows it within about half a second. */
    const k = _chaseScroll.k == null ? want : _chaseScroll.k + (want - _chaseScroll.k) * Math.min(1, dt * 2);
    _chaseScroll.k = k;
    _chaseScroll.ground += dt * k;
    _chaseScroll.stars += dt * 40 * k * (typeof CHASE !== 'undefined' ? CHASE.STAR_FACTOR / 0.35 : 1);   // was 8: seen now (update199)
  }

  /* ── WHAT THE PATROL SAYS (update231) ────────────────────────
   * One dialog per call of js/patrol.js. The fine is taken when the verdict
   * is READ, so the dialog can say what it was. */
  function _patrolEvent(hail) {
    const sp = { ..._foeSpeaker('LUNAR PATROL'), ...(Patrol.LOOK?.on ? { patrol: true, hostile: false } : {}) };      // the law, not a raider: her own channel (update395)
    const name = sp?.name ? `${sp.name} of the Lunar Patrol` : 'The Lunar Patrol';
    const hold = CombatManager.tractorHold?.() ?? 0, drive = CombatManager.playerDrive?.() ?? 0;
    const st = Patrol.state?.() ?? {};
    const purse = Save.getRun()?.scrap ?? 0, price = Patrol.bribePrice?.(Save.getRun()?.sector) ?? 0;
    switch (hail) {
      case 'call': return {
        title: 'Lunar Patrol', speaker: sp,
        text: `"${name}, cruiser Maat. Routine check. Drop your shields and throttle your drive down to one, `
            + `then stand by for a scan." Their TRACTOR holds a drive of up to ${hold} level${hold === 1 ? '' : 's'}; `
            + `yours runs at ${drive}${drive > hold ? ' — enough to tear free and jump.' : '.'}`,
        choices: [
          { label: 'Comply — shields off, engines to 1', result: { patrol: 'comply' } },
          /* THE BRIBE (update232): only with the money in the purse */
          ...(purse >= price ? [{ label: `Offer a "fee" — ${price} CC (not every officer takes it)`, result: { patrol: 'bribe' } }] : []),
          /* …or the bigger envelope (update366): dearer, and most captains take it — worth it with contraband aboard */
          ...(purse >= (Patrol.bigBribePrice?.(Save.getRun()?.sector) ?? Infinity) ? [{ label: `Offer a fat "fee" — ${Patrol.bigBribePrice(Save.getRun()?.sector)} CC (most officers take it — worth it with contraband aboard)`, result: { patrol: 'bribeBig' } }] : []),
          { label: 'Refuse — keep your power (they will open fire)', result: { patrol: 'refuse' } },
        ] };
      case 'bribeTaken': return {
        title: 'Lunar Patrol', speaker: sp,
        text: `"…${st.paid ?? price} CC. Hm. Our scanner seems to be down today, captain. We never met. Move along."`,
        choices: [{ label: 'Fly on', result: { patrol: 'clean' } }] };
      case 'bribeRefused': return {
        title: 'Lunar Patrol', speaker: sp,
        text: '"You are offering money to an officer of the Lunar Patrol? Shields off, drive to one — '
            + 'an inspection team is coming aboard. Now."',
        choices: [
          { label: 'Let them aboard — shields off, engines to 1', result: { patrol: 'board' } },
          { label: 'Resist — fight the patrol', result: { patrol: 'resist' } },
        ] };
      case 'scanCall': return {
        title: 'Lunar Patrol', speaker: sp,
        text: '"Thank you, captain. Hold still — we are scanning your ship. Keep the shields down and the drive where it is."',
        choices: [{ label: 'Stand by for the scan', result: { patrol: 'scan' } }] };
      case 'clean': return {
        title: 'Lunar Patrol', speaker: sp,
        text: '"Scan is clean. Thank you for your cooperation, captain — you are free to go. Fly safe."',
        choices: [{ label: 'Carry on', result: { patrol: 'clean' } }] };
      case 'found': return {
        title: 'Lunar Patrol', speaker: sp,
        text: '"Our scan shows undeclared cargo in your hold. An inspection team is coming aboard. Do not resist."',
        choices: [
          { label: 'Let them aboard', result: { patrol: 'board' } },
          { label: 'Resist — fight the patrol', result: { patrol: 'resist' } },
        ] };
      case 'verdict': {
        const r = _customs({ customs: (ship, purse) => Station.prototype.customs.call({ type: 'military' }, ship, purse) });
        const what = r ? (r.seized.length > 1 ? `${r.seized.length} crates of contraband` : `the ${r.seized[0]}`) : null;
        return {
          title: 'Lunar Patrol', speaker: sp,
          text: r
            ? `"We found ${what}. It is confiscated, and you are fined ${CUSTOMS_FINE} CC`
              + `${r.taken.length ? ' — your purse fell short, so goods were taken to cover it' : ''}. Do not let us find you again."`
            : st.bribeTried
              ? '"Clean — this time. Offer an officer money again and you will pay for it. Go."'
              : '"Nothing in the cabins after all. Our mistake, captain — you are free to go."',
          choices: [{ label: r ? 'Pay and fly on' : 'Carry on', result: { patrol: 'verdict' } }] };
      }
    }
    return null;
  }

  function _foeSpeaker(role) {
    const cap = (typeof Commander !== 'undefined') ? Commander.enemy?.() : null;
    if (cap) return { rec: cap, name: cap.name, role, hostile: true };
    const man = (_enemyShip?.crew ?? []).find(c => c && !c.dead
      && (typeof CrewArt === 'undefined' || CrewArt.isPerson(c)));
    if (man) return { rec: man, name: man.name, role, hostile: true };
    const seed = (typeof CrewArt !== 'undefined')
      ? CrewArt.strHash(`${role}|${Save.getRun?.()?.sector ?? 0}|${_sectorMap?.current?.()?.id ?? ''}`) : 1;
    return { seed, role, hostile: true, colour: '#a83a44' };
  }

  /* ══ THE REWARD, AS CARDS (update251, jj 21.11: „jak mamy propozycję nagrody, to od razu powinno być coś do wyboru —
     to albo to, tak jak w Heroes of Might and Magic 2, takie pionowe propozycje") ══ A choice that hands over two or
     more rewards (`_pickOneEvent`) is not a second talk with buttons: it is a row of tall cards, one a reward — its
     picture (RewardView.offer), what it is — and a click (or its number) takes it. Nothing else follows it. */
  const REWARD_CARD = { w: 190, h: 290, gap: 26, art: 180 };
  /* THE SAME CARDS IN THE WINDOW'S OWN FINISH (update394, jj 27.12: among the windows „do poprawki UI”): one framed window, the
     rewards side by side in it — the thing itself under a lamp (rewardview.js), its name with its icon, a line of what it is
     for, and a key to take it. Under the pointer the whole card is lit. */
  const PICK_KIT = { on: true, w: 236, h: 356, gap: 22, art: 196, pad: 26, top: 62, foot: 26 };
  const _pickKit = () => PICK_KIT.on && typeof UIKit !== 'undefined' && !!UIKit.V57?.event;
  const PICK_WHY = { scrap: 'Money: ports take it, and so does the base.', missiles: 'For the missile racks.', fuel: 'The drive burns 10 L a jump.', tankFuel: 'The drive burns 10 L a jump.',
                     air: 'What the O₂ module breathes out.', tankAir: 'What the O₂ module breathes out.', he3: 'Ore. Ports and the base buy it.', weaponReward: 'Into the hold, or into a free bay.',
                     system_upgrade: 'One level more for that module.', crew: 'Comes aboard now.', pet: 'Hunts what lives in the ducts.' };
  function _rewardPickRects() {
    const W = Renderer.getWidth(), H = Renderer.getHeight(), n = _event?.choices?.length ?? 0, C = _pickKit() ? PICK_KIT : REWARD_CARD;
    if (C === PICK_KIT) {
      const tw = n * C.w + (n - 1) * C.gap, pw = Math.max(tw + C.pad * 2, 420), ph = C.top + C.h + C.foot, px = Math.round(W / 2 - pw / 2), py = Math.round(H / 2 - ph / 2 + 8);
      return { panel: { x: px, y: py, w: pw, h: ph }, title: { x: W / 2, y: py },
               cards: Array.from({ length: n }, (_, i) => ({ x: Math.round(W / 2 - tw / 2 + i * (C.w + C.gap)), y: py + C.top, w: C.w, h: C.h })) };
    }
    const total = n * C.w + (n - 1) * C.gap, x0 = W / 2 - total / 2, y0 = H / 2 - C.h / 2 + 24;
    return { title: { x: W / 2, y: y0 - 46 },
             cards: Array.from({ length: n }, (_, i) => ({ x: x0 + i * (C.w + C.gap), y: y0, w: C.w, h: C.h })) };
  }
  /** The man on a reward card (update253): his face, name, corporation and best skills. */
  function _drawOfferMan(ctx, rec, A) {
    ctx.save();
    ctx.fillStyle = 'rgba(8,12,22,0.9)'; ctx.beginPath(); ctx.roundRect(A.x, A.y, A.w, A.h, 6); ctx.fill();
    const s = 96, px = A.x + (A.w - s) / 2, py = A.y + 8;
    try { Renderer.drawCrewPortrait(ctx, rec, px, py, s); } catch (e) { /* a picture only */ }
    ctx.textAlign = 'center';
    ctx.fillStyle = (typeof crewColor === 'function') ? crewColor(rec) : '#4db8ff';
    ctx.font = '13px Orbitron, monospace';
    ctx.fillText(String(rec.name ?? '').toUpperCase().slice(0, 16), A.x + A.w / 2, py + s + 18);
    ctx.fillStyle = '#7a90a8'; ctx.font = '10px Share Tech Mono, monospace';
    const corp = (typeof CORP_DEFS !== 'undefined' && CORP_DEFS[rec.race]?.label) || rec.race || '';
    ctx.fillText(`${String(corp).toUpperCase()}  ·  ${Math.round(rec.maxHp ?? 100)} HP`, A.x + A.w / 2, py + s + 32);
    const sk = Object.keys(rec.skills ?? {}).map(k => [k, rec.getSkillLevel?.(k) ?? 0]).filter(([, l]) => l > 0)
      .sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, l]) => `${k} ${l}`).join('  ·  ');
    ctx.fillStyle = '#c8d8f0';
    ctx.fillText(sk || 'green — no skills yet', A.x + A.w / 2, py + s + 46);
    ctx.restore();
  }

  /** The man on offer in the window's finish (update394): his face in its frame, his house's sign, his bars, his best trades. */
  function _drawOfferManKit(ctx, rec, A) {
    const K = UIKit, s = 96, cx = A.x + A.w / 2, px = Math.round(cx - s / 2), py = A.y + 14, col = (typeof crewColor === 'function') ? crewColor(rec) : '#4db8ff';
    if (typeof RewardView !== 'undefined') RewardView.draw(ctx, { kind: 'stage' }, A, (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000);
    K.portraitFrame(ctx, px, py, s, s, { accent: col });
    ctx.fillStyle = '#0a1220'; ctx.fillRect(px, py, s, s);
    try { Renderer.drawCrewPortrait(ctx, rec, px, py, s); } catch (e) { /* a picture only */ }
    ctx.font = '15px Orbitron, monospace';
    const name = String(rec.name ?? '').toUpperCase().slice(0, 14), nw = ctx.measureText(name)?.width ?? name.length * 10, y = py + s + 28;
    K.logo(ctx, rec.race, cx - nw / 2 - 13, y - 5, 18);
    K.text(ctx, name, cx + 5, y, { size: 15, col, align: 'center', title: true });
    const N = Renderer.crewPips ? Renderer.crewPips(rec) : 5; K.pips(ctx, Math.round(cx - (N * 13 - 3) / 2), y + 8, N, N, '#1aff8c', 10, 3);
    const sk = Object.keys(rec.skills ?? {}).filter(k => SKILL_DEFS[k]).map(k => [k, rec.getSkillLevel?.(k) ?? 0]).filter(([, l]) => l > 0).sort((a, b) => b[1] - a[1]).slice(0, 2);
    K.text(ctx, sk.length ? sk.map(([k, l]) => `${SKILL_DEFS[k].label ?? k} ${l}`).join('   ') : 'no trade yet — learns by doing', cx, y + 36, { size: 12, col: sk.length ? '#ffd27a' : '#a9b8cc', align: 'center' });
  }
  function _drawRewardPickKit(ctx) {
    const R = _rewardPickRects(), K = UIKit, C = PICK_KIT, t = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000, P = R.panel;
    ctx.save(); ctx.fillStyle = 'rgba(4,6,12,0.6)'; ctx.fillRect(0, 0, Renderer.getWidth(), Renderer.getHeight());
    K.modal(ctx, P.x, P.y, P.w, P.h, { title: String(_event.title || 'Reward').toUpperCase().slice(0, 34), titleCol: '#ffd27a', accent: '#ffb020' });
    K.text(ctx, `TAKE ONE — THE ${R.cards.length === 2 ? 'OTHER STAYS' : 'REST STAY'} BEHIND`, P.x + P.w / 2, P.y + 42, { size: 13, col: '#c8d8f0', align: 'center' });
    let hover = -1;
    R.cards.forEach((c, i) => {
      const ch = _event.choices[i], k = _event.pickKeys?.[i], hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, c.x, c.y, c.w, c.h);
      if (hot) hover = i;
      K.card(ctx, c.x, c.y, c.w, c.h, { accent: '#ffb020', sel: hot });
      const A = { x: c.x + 10, y: c.y + 10, w: c.w - 20, h: C.art }, man = k === 'crew' ? ch?.result?.crewRec : null;
      if (man) _drawOfferManKit(ctx, man, A);
      else if (typeof RewardView !== 'undefined' && RewardView.offer) RewardView.draw(ctx, { ...RewardView.offer(k, ch?.result?.[k]), badge: null }, A, t + i * 0.37);
      const say = man ? 'A new crew member' : String(ch?.label ?? '').replace(/^Take (the )?/, ''), cx = c.x + c.w / 2;
      const RL = RichText.layout(ctx, RichText.auto(say.charAt(0).toUpperCase() + say.slice(1)), c.w - 24, { size: 15, col: hot ? '#fff0bf' : '#eef4ff' });
      RL.lines.slice(0, 2).forEach((ln, li) => RichText.drawLayout(ctx, { ...RL, lines: [ln] }, cx - ln.w / 2, A.y + A.h + 14 + li * RL.lh));
      const why = PICK_WHY[k]; if (why) { const WL = RichText.layout(ctx, why, c.w - 28, { size: 12, col: '#9fb0c6' }); WL.lines.slice(0, 2).forEach((ln, li) => RichText.drawLayout(ctx, { ...WL, lines: [ln] }, cx - ln.w / 2, A.y + A.h + 20 + Math.min(2, RL.lines.length) * RL.lh + li * WL.lh)); }
      K.button(ctx, c.x + 14, c.y + c.h - 50, c.w - 28, 36, `TAKE [${i + 1}]`, { accent: '#ffb020', state: hot ? 'hover' : 'normal', main: hot, size: 14 });
    });
    ctx.restore();
    return hover;
  }

  function _drawRewardPick(ctx) {
    if (_pickKit()) return _drawRewardPickKit(ctx);      // update394
    const R = _rewardPickRects(), t = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
    ctx.save();
    ctx.fillStyle = 'rgba(4,6,12,0.72)'; ctx.fillRect(0, 0, Renderer.getWidth(), Renderer.getHeight());
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd060'; ctx.font = '18px Orbitron, monospace';
    ctx.fillText(String(_event.title || 'Reward').toUpperCase().slice(0, 40), R.title.x, R.title.y);
    ctx.fillStyle = '#c8d8f0'; ctx.font = '12px Share Tech Mono, monospace';
    ctx.fillText('Choose ONE reward', R.title.x, R.title.y + 22);
    let hover = -1;
    R.cards.forEach((c, i) => {
      const ch = _event.choices[i], k = _event.pickKeys?.[i];
      const hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, c.x, c.y, c.w, c.h);
      if (hot) hover = i;
      ctx.fillStyle = hot ? 'rgba(40,34,14,0.97)' : 'rgba(13,17,32,0.97)';
      ctx.beginPath(); ctx.roundRect(c.x, c.y - (hot ? 6 : 0), c.w, c.h, 8); ctx.fill();
      ctx.strokeStyle = hot ? '#ffd060' : '#4a6080'; ctx.lineWidth = hot ? 2.5 : 1.5;
      ctx.beginPath(); ctx.roundRect(c.x, c.y - (hot ? 6 : 0), c.w, c.h, 8); ctx.stroke();
      const A = { x: c.x + 5, y: c.y + 5 - (hot ? 6 : 0), w: c.w - 10, h: REWARD_CARD.art };
      if (k === 'crew' && ch?.result?.crewRec) _drawOfferMan(ctx, ch.result.crewRec, A);
      else if (typeof RewardView !== 'undefined' && RewardView.offer) RewardView.draw(ctx, RewardView.offer(k, ch?.result?.[k]), A, t + i * 0.37);
      ctx.textAlign = 'center';
      ctx.fillStyle = hot ? '#ffe9a0' : '#c8d8f0'; ctx.font = '12px Share Tech Mono, monospace';
      const words = String(ch?.label ?? '').replace(/^Take /, '').split(' ');
      let line = '', y = A.y + A.h + 24;
      if (typeof RichText !== 'undefined' && RichText.layout) {
        /* WHAT IT IS, WITH ITS ICON (update291, jj 3.12): „130 L of air" carries the bottle, „4 L of He2" the can —
           the caption in RichText, each line centred under the card */
        const RL = RichText.layout(ctx, RichText.auto(words.join(' ')), c.w - 20, { size: 12, col: hot ? '#ffe9a0' : '#c8d8f0' });
        RL.lines.forEach((ln, li) => RichText.drawLayout(ctx, { ...RL, lines: [ln] }, c.x + (c.w - ln.w) / 2, y - 12 + li * RL.lh));
        line = '';
      } else {
      for (const w of words) {
        const test = line ? line + ' ' + w : w;
        if (line && ctx.measureText(test).width > c.w - 20) { ctx.fillText(line, c.x + c.w / 2, y); y += 15; line = w; }
        else line = test;
      }
      if (line) ctx.fillText(line, c.x + c.w / 2, y);
      }
      ctx.fillStyle = '#7a90a8'; ctx.font = '10px Share Tech Mono, monospace';
      ctx.fillText(`[${i + 1}]`, c.x + c.w / 2, c.y + c.h - 12 - (hot ? 6 : 0));
    });
    ctx.restore();
    return hover;
  }

  function _drawEvent(ctx) {
    Renderer.drawBackground(0);
    if (!_event) return;
    if (_storyScene && typeof StoryView !== 'undefined') return;     // the last beacon plays first — over the HUD, in _draw (update302)
    if (_event.pickOne && _event.pickKeys) {
      const hover = _drawRewardPick(ctx);
      let pick = Input.mouse.leftPressed ? hover : -1;
      for (let i = 0; i < Math.min(9, _event.choices.length) && pick < 0; i++) {
        if (Input.isPressed(`Digit${i + 1}`) || Input.isPressed(`Numpad${i + 1}`)) pick = i;
      }
      if (pick >= 0) { Audio.sfx.uiClick(); _resolveEvent(pick); }
      return;
    }
    if (typeof EventView === 'undefined') return;
    const L = EventView.draw(ctx, _event, {
      reporter: _eventReporter(), hasCommander: _hasCommander(),
      mouse: Input.mouse, W: Renderer.getWidth(), H: Renderer.getHeight(),
    });
    /* MARCUS OVER IT (update366): a surrender in chapter 1's school fights, the school run's event */
    if (typeof Drill !== 'undefined') {
      const note = _event.coach ?? Drill.eventNote(_sectorMap);
      if (note) Drill.drawNote(ctx, note, typeof StoryView !== 'undefined' ? (who) => StoryView.giverFace(who) : null);
    }
    if (!L) return;

    /* WHILE HE TALKS, A CLICK FINISHES THE SENTENCE — it does not take
       a choice the player has not read yet. Once he is done, a click on
       a choice or its number takes it. */
    const key = (i) => Input.isPressed(`Digit${i + 1}`) || Input.isPressed(`Numpad${i + 1}`);
    if (!L.ready) {
      /* not the click that brought him on screen: that one landed on the
         map node, a frame ago */
      if ((EventView.view()?.t ?? 0) < 0.15) return;
      if (Input.mouse.leftPressed || Input.isPressed('Space') || Input.isPressed('Enter')
          || Input.isPressed('NumpadEnter')) EventView.skip();
      return;
    }
    let pick = -1;
    if (Input.mouse.leftPressed && L.hover >= 0) pick = L.hover;
    for (let i = 0; i < Math.min(9, _event.choices.length) && pick < 0; i++) if (key(i)) pick = i;
    if (pick >= 0) {
      Audio.sfx.uiClick();
      _resolveEvent(pick);
    }
  }


  /* ══ THE PROMOTION SCREEN (update52) ═══════════════════════
   *
   * A commander's level is not a number that quietly ticks up in a
   * corner: it is a DECISION the player makes, and he has to see it
   * happen. Every level owes one POINT in one of four attributes
   * (update98 — it was +0.5% in one of two corporation trades), and
   * this screen is where that point is spent.
   *
   * It is driven entirely by `Commander.pointsOwed()`, which is
   * `level - pointsSpent` — a computed number, not a counter somebody
   * has to remember to increment after a fight. That means the screen
   * cannot get out of step with the levels: promote a rank-12 crewman
   * and it opens twelve times; win a fight that granted three levels
   * and it opens three times; close the game halfway through and the
   * picks are still owed when you come back.
   */
  let _promo = null;          // { cap, ret } — who is promoting, where to go back

  /* ── HIS FILE, BETWEEN FIGHTS (update52a) ────────────────
   *
   * The commander is not a body on the deck: he has no portrait among
   * the crew and nothing to click in a fight. That left the player
   * with no way to look at his karma or his board once the contract
   * had launched — the mess is at base, and the base is a run away.
   *
   * So the HUD strip is a button on the MAP. Not in combat: the
   * commander's numbers are not a thing to read while being shot at,
   * and a modal over a live fight is a modal the player did not ask
   * for. The panel itself is Renderer.drawCommanderDossier, the very
   * one the mess opens — one layout, two doors. */
  let _dossier = false;

  /* THE OLD PROMOTION SCREEN IS GONE (update310, jj 7.12: „trzeba zlikwidować okno umiejętności starego kapitana — teraz
     tylko mamy skile, i tam dodajemy te rzeczy, co mieliśmy wcześniej"): a level up opens THE CAPTAIN'S PATH itself, with
     the promotion over it (who, rank to rank, which level, how many more to spend, who LEADERSHIP and ENDURANCE reach).
     Its small nodes are the four attributes' points; the screen goes back when he has none left and no specialty is open,
     or when it is closed (T / ESC / ✕) — points left over wait for the next time. `force`: open with nothing owed (his file). */
  function _openPromo(cap, ret, force = false) {
    if (!cap || typeof Commander === 'undefined') return false;
    if (Commander.pointsOwed(cap) <= 0 && !force) return false;
    _promo = { cap, ret: ret || 'map', from: Commander.pointsSpent(cap) };
    STATE = 'promo';
    _openTree(cap);
    if (Commander.pointsOwed(cap) > 0) Audio.sfx.levelUp?.();
    return true;
  }

  /** The promotion, over the tree: what he was and what he is (the rank names carry it), the level, what is queued. */
  function _drawPromo(ctx) {
    Renderer.drawBackground(0);
    if (!_promo) return;
    const cap = _promo.cap;
    if (_tree) _drawTree(ctx);
    const owed = Commander.pointsOwed(cap);
    if (owed <= 0) return;
    const at = cap.level - owed + 1;                 // the level being spent right now
    const W = Renderer.getWidth?.() ?? 1280, cx = W / 2;
    ctx.save();
    /* wide enough for its own line, and clear of the paths' names under it (update375) */
    const pk = typeof UIKit !== 'undefined' && !!UIKit.V57?.dossier, up = pk ? 9 : 0;
    if (pk && UIKit.SKIN?.on && UIKit.V57.tidy && typeof CaptainTree !== 'undefined' && CaptainTree.G.PROMO) {
      /* THE PROMOTION BESIDE THE HEAD (update392): the wide bar lay on LEADERSHIP's and INTELLIGENCE's plates */
      const P = CaptainTree.G.PROMO, px = P.x + P.w / 2, house = (CORP_DEFS[cap.race] || {}).label || cap.race;
      UIKit.panel(ctx, P.x, P.y, P.w, P.h, { accent: '#ffd700', glass: 0.96 });
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd27a'; ctx.font = '14px Orbitron, monospace'; ctx.fillText('PROMOTION', px, P.y + 25);
      const step = `${rankName(at - 1)} → ${rankName(at)}`;
      let fs = 14; ctx.fillStyle = '#fff'; ctx.font = `${fs}px Share Tech Mono, monospace`;
      while (fs > 10 && ctx.measureText(step).width > P.w - 28) { fs--; ctx.font = `${fs}px Share Tech Mono, monospace`; }
      ctx.fillText(step, px, P.y + 46);
      ctx.fillStyle = '#c8d8f0'; ctx.font = '11px Share Tech Mono, monospace';
      ctx.fillText(`LEVEL ${at} of ${Commander.MAX_LEVEL}` + (owed > 1 ? ` · ${owed - 1} more after this one` : ' · click a lit node'), px, P.y + 66);
      ctx.textAlign = 'left'; ctx.fillStyle = '#a8b8cc'; ctx.font = '10px Share Tech Mono, monospace';
      ctx.fillText('one point = one small node', 30, 682);
      ctx.fillText(`LEADERSHIP and ENDURANCE reach ${house} crew only`, 30, 696);
      ctx.restore();
      return;
    }
    if (pk) UIKit.panel(ctx, cx - 400, 71, 800, 47, { accent: '#ffd700', glass: 0.96 });
    else { ctx.fillStyle = 'rgba(30,24,8,0.92)'; ctx.fillRect(cx - 330, 82, 660, 44);
    ctx.strokeStyle = '#ffd700'; ctx.lineWidth = 1; ctx.strokeRect(cx - 329.5, 82.5, 659, 43); }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd700'; ctx.font = '13px Orbitron, monospace';
    ctx.fillText(`PROMOTION — ${cap.name}: ${rankName(at - 1)} → ${rankName(at)}`, cx, 100 - up);
    const corp = (CORP_DEFS[cap.race] || {}).label || cap.race;
    ctx.fillStyle = '#c8d8f0'; ctx.font = '10px Share Tech Mono, monospace';
    ctx.fillText(`LEVEL ${at} of ${Commander.MAX_LEVEL}` + (owed > 1 ? `   ·   ${owed - 1} more to spend after this` : '')
               + `   ·   one point = one small node   ·   LEADERSHIP and ENDURANCE reach ${corp} crew only`, cx, 117 - up);
    ctx.restore();
  }

  function _updatePromo(dt) {
    if (!_promo) { STATE = 'map'; return; }
    const cap = _promo.cap, before = Commander.pointsSpent(cap);
    if (!_tree) _openTree(cap);
    _updateTree(dt);
    const spent = Commander.pointsSpent(cap) > before;
    /* closed — or the last point spent with no specialty to take: the game back */
    if (!_tree || (spent && Commander.pointsOwed(cap) <= 0 && !(Commander.specsOpen?.(cap, _tree?.purse) ?? []).length)) {
      const ret = _promo.ret;
      _promo = null; _tree = null;
      STATE = ret;
    }
  }

  /* ══ THE CAPTAIN'S PATH (update306) ═══════════════════════
   * jj 6.12: the tree in a window of its own — four paths in four colours, two specialties on each, two paths at most.
   * The window is js/captaintree.js; the rules are Commander's. Here: when it is open, and what a click did. */
  let _tree = null;            // { cap, t } while open
  let _treeArmed = false;
  /** Where the chapter title waits for its click (update308): just before it starts to fade. */
  function STORY_TITLE_WAIT() { return typeof StoryView !== 'undefined' ? StoryView.OPEN.HOLD - 0.4 : 0; }
  /* WHAT PAYS FOR A SEAL (update317, Commander.TREE_SPEC_COST): what is at hand where he is — the base's shelf when the
     path is open in the base (the promotion's way back is the base), the hold of the ship he flies out there. One grid,
     read when the window opens and again after every price paid; `pay` takes the item out of it and keeps it so. */
  function _treePurse() {
    const inBase = (_promo?.ret === 'base') || STATE === 'base';
    if (inBase) {
      const g = (typeof Base !== 'undefined' && Base.warehouseGrid) ? Base.warehouseGrid() : null;
      if (!g) return null;
      return { where: 'on the shelf', items: g.items ?? [], pay: (it) => { if (!g.remove(it)) return false; Base.commitWarehouse(g); return true; } };
    }
    const g = _playerShip?.cargo;
    if (!g) return null;
    return { where: 'in the hold', items: g.items ?? [], pay: (it) => !!g.remove(it) };
  }
  function _openTree(cap) {
    if (!cap || typeof CaptainTree === 'undefined' || typeof Commander === 'undefined') return false;
    Commander.migrate(cap);
    _tree = { cap, t: 0 };
    _tree.purse = _treePurse();
    _treeArmed = false;
    Audio.sfx.uiClick?.();
    return true;
  }
  function _updateTree(dt) {
    if (!_tree) return;
    _tree.t += dt;
    if (Input.isPressed('KeyT') && _tree.t > 0.1 || Input.isPressed('Escape')) { _tree = null; Audio.sfx.uiClick?.(); return; }
    if (!Input.mouse.leftPressed) { _treeArmed = true; return; }
    if (!_treeArmed) return;
    _treeArmed = false;
    const r = CaptainTree.click(_tree.cap, Input.mouse.x, Input.mouse.y, _tree.purse);
    if (!r) return;
    if (r.close) { _tree = null; Audio.sfx.uiClick?.(); return; }
    if (r.refused) { UI.notify?.(r.refused, '#ff9a4d'); return; }
    Base.saveCommander?.(_tree.cap);
    if (r.spent === 'endurance' && _playerShip && _tree.cap === _commander) Commander.reseatMaxHp(_playerShip.crew);
    if (r.spec) {
      Audio.sfx.levelUp?.();
      UI.notify?.(`${_tree.cap.name}: ${Commander.ORDERS[r.spec].label} — a new order, once a fight.${r.paid ? ` Paid: ${r.paid}.` : ''}`, Commander.pathOf(r.spec)?.col);
      _tree.purse = _treePurse();                                            // the price came out of it (update317)
      if (_playerShip && _tree.cap === _commander) _saveShip?.();
    }
    else Audio.sfx.uiClick?.();
  }
  function _drawTree(ctx) {
    if (!_tree) return null;
    return CaptainTree.draw(ctx, _tree.cap, _tree.t, Input.mouse, Renderer.getWidth?.() ?? 1280, Renderer.getHeight?.() ?? 720, _tree.purse);
  }

  /**
   * Is a promotion owed RIGHT NOW? Called every frame from the update
   * loop rather than at the end of a fight, because "the end of a
   * fight" is four different code paths (win, boss, retreat, the
   * enemy surrendering) and one of them would have been forgotten.
   * The owed count is computed, so asking often is free and asking
   * late is impossible.
   */
  function _checkPromo() {
    if (STATE !== 'map' && STATE !== 'combat') return;
    if (!_commander || typeof Commander === 'undefined') return;
    if (Commander.pointsOwed(_commander) <= 0) return;
    if (STATE === 'combat' && CombatManager.inProgress?.()) return;  // not mid-fight
    _openPromo(_commander, 'map');
  }

  /** One click closes the file: CLOSE, or anywhere off the panel. */
  function _updateDossier() {
    if (!_commander) { _dossier = false; return; }
    if (!Input.mouse.leftPressed) { _dossierArmed = true; return; }
    if (!_dossierArmed) return;
    _dossierArmed = false;
    const r = Renderer.drawCommanderDossier(_nullCtx(), _commander);
    const onPanel = Utils.pointInRect(Input.mouse.x, Input.mouse.y,
                                      r.panel.x, r.panel.y, r.panel.w, r.panel.h);
    const onClose = Utils.pointInRect(Input.mouse.x, Input.mouse.y,
                                      r.close.x, r.close.y, r.close.w, r.close.h);
    /* HIS PATH FROM HIS FILE (update310): the file spends no points itself any more — its button opens the tree */
    if (r.path && Utils.pointInRect(Input.mouse.x, Input.mouse.y, r.path.x, r.path.y, r.path.w, r.path.h)) {
      _dossier = false; _openTree(_commander); return;
    }
    if (onClose || !onPanel) { _dossier = false; Audio.sfx.uiClick?.(); }
  }
  let _dossierArmed = true;

  /* The dossier's rectangles are a function of the canvas size, and
     the only honest way to ask for them is to ask the thing that draws
     them. This is a context that measures and paints nothing, so the
     hit test can never disagree with the picture. */
  function _nullCtx() {
    const noop = () => {};
    return new Proxy({}, {
      get(_, k) {
        if (k === 'measureText') return (t) => ({ width: String(t ?? '').length * 6 });
        if (k === 'canvas') return null;
        return noop;
      },
      set() { return true; },
    });
  }

  /* ══ SPECIAL ORDERS (update53) ═════════════════════════════
   *
   * The bookkeeping — may he, and what is it worth while it runs — is
   * Commander's, next door to every other question about the boss.
   * What is HERE is the half that touches the ship, because this is
   * where the ship is: a gun that charges, a bubble that comes back, a
   * fire that goes out.
   *
   * Every order goes through this one function, so "once per fight"
   * and "he has to be in the chair" are asked once each and cannot be
   * skipped by a new caller.
   */
  function _giveOrder(key) {
    if (!_playerShip) return false;
    const def = (typeof Commander !== 'undefined') ? Commander.ORDERS[key] : null;
    if (!def) return false;
    if (_needCommander(def.label)) return false;
    if (!CombatManager.isActive?.() && !_enemyShip) {
      UI.notify('Special orders are for a fight.', 'warn');
      return false;
    }
    /* WHETHER HE MAY is Commander's answer, asked once and reported —
       not asked again here in different words. `giveOrder` below goes
       through the very same function, so the check that refuses the
       player and the check that guards the record are one check. */
    const no = Commander.orderRefusal(key);
    if (no) { UI.notify(no, 'warn'); return false; }

    /* ── AN ORDER THAT WOULD DO NOTHING IS REFUSED, NOT SPENT ──
     *
     * Once per fight makes every one of these a decision, and a
     * decision the player cannot take back. FIRE SUPPRESSION with
     * nothing burning, or EVASIVE PATTERN with nobody at the helm,
     * would burn the only chance he gets and leave him with a
     * cheerful message about it. So the work is computed FIRST, and
     * the order is only marked given if there was work to do.
     *
     * Each case returns the sentence the player sees, or null to
     * refuse — and the refusal says what is missing, because "nothing
     * happened" is the least useful thing a game can say.
     */
    const doIt = () => {
      switch (key) {
        case 'piloting': {
          /* Evasion is ZERO without a pilot in the cockpit — that is
             the oldest rule in this ship model, and it runs before any
             bonus. An order that buys +25% of nothing is a wasted
             order, so it needs a man at the helm. */
          if (_playerShip.evasion <= 0) {
            UI.notify('EVASIVE PATTERN — nobody is flying. Man the cockpit first.', 'warn');
            return null;
          }
          return `EVASIVE PATTERN — ${def.hold}s of hard flying.`;
        }
        case 'engines':
          return `FLANK SPEED — ${def.hold}s, and the jump spools double time.`;
        case 'weapons': {
          const hot = (_playerShip.weapons || []).filter(w => w && w.charge < 1);
          if (!hot.length) {
            UI.notify('FULL SALVO — every gun is already hot.', 'warn');
            return null;
          }
          hot.forEach(w => { w.charge = 1; });
          return `FULL SALVO — ${hot.length} gun(s) charged.`;
        }
        case 'shields': {
          const before = _playerShip.shieldBars;
          if (!_playerShip.getSystem('shields') || before >= _playerShip.shieldMax) {
            UI.notify('EMERGENCY BUBBLE — the bubble is already full.', 'warn');
            return null;
          }
          _playerShip.prechargeShields();
          return `EMERGENCY BUBBLE — ${before} → ${_playerShip.shieldBars} layers.`;
        }
        case 'repair': {
          const hurt = _playerShip.systems.filter(sys => sys && sys.damagedLevels > 0);
          if (!hurt.length) {
            UI.notify('DAMAGE CONTROL — nothing is broken.', 'warn');
            return null;
          }
          hurt.forEach(sys => { sys.damagedLevels--; sys.repairProgress = 0; });
          return `DAMAGE CONTROL — ${hurt.length} system(s) back a level.`;
        }
        case 'firefight': {
          const n = _playerShip.fires?.fires?.length ?? 0;
          if (!n) {
            UI.notify('FIRE SUPPRESSION — nothing is burning.', 'warn');
            return null;
          }
          _playerShip.fires.clear();
          return `FIRE SUPPRESSION — ${n} fire(s) out.`;
        }
        case 'crafting': {                      // HULL SEAL — the crafter's order (update230)
          const n = _playerShip.breaches?.breaches?.length ?? 0;
          if (!n) {
            UI.notify('HULL SEAL — the hull is tight.', 'warn');
            return null;
          }
          _playerShip.breaches.clear();
          return `HULL SEAL — ${n} breach(es) closed.`;
        }
        case 'combat':
          return `BATTLE FURY — ${def.hold}s of it.`;
        default:
          return def.label;
      }
    };

    const said = doIt();
    if (said === null) return false;          // refused, and NOT spent

    /* Only now is it spent — the once AND the knowledge (update98).
       Commander owns "may he", "what does it cost" and "what is it
       worth while it runs"; the ship half is above. */
    if (!Commander.giveOrder(key)) return false;
    _runCount('specialOrders');                               // SPECIAL ORDERS (update314)
    UI.notify(said, 'good');
    Audio.sfx.uiClick?.();
    return true;
  }

  /* ── THE ROCK THAT IS COMING (update100) ──────────────────────
   * ASTEROID.WARN seconds before a rock lands, the room is known: it is
   * outlined and labelled on whichever hull it will hit, and the field
   * says so above the fight. A warning the player cannot see is a rule
   * he learns by losing a module. */
  function _drawRockWarning(ctx) {
    const A = CombatManager.asteroids;
    if (!A) return;
    const W = Renderer.getWidth();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '10px Share Tech Mono, monospace';
    ctx.fillStyle = '#c08a52';
    const word = () => ctx.fillText(A.warn ? '◆ ASTEROID FIELD — ROCK INCOMING' : `◆ ASTEROID FIELD — next rock in ${Math.max(0, Math.ceil(A.t))} s`,
                                    W / 2, (_underPlate().rocks ?? 106) + 10);
    if (typeof Lens !== 'undefined') Lens.flat(ctx, word); else word();      // a line of the screen, not of the world (update391)
    if (A.warn) {
      const ship = A.warn.side === 'player' ? _playerShip : _enemyShip;
      const room = ship?.getRoomById?.(A.warn.roomId);
      if (room) {
        const pulse = 0.5 + 0.5 * Math.sin((_prevTime ?? 0) * 0.02);
        ctx.strokeStyle = `rgba(255,140,60,${0.5 + 0.5 * pulse})`;
        ctx.lineWidth = 3;
        ctx.strokeRect(room.x + 2, room.y + 2, room.w - 4, room.h - 4);
        ctx.fillStyle = '#ffb060';
        ctx.font = 'bold 10px Share Tech Mono, monospace';
        ctx.fillText('ROCK!', room.cx, room.y + room.h - 8);   // under the name plates
      }
    }
    ctx.restore();
  }

  /* ── WHAT THE EYE OF HORUS SEES (update101) ───────────────────
   * From level II: the room their guns are aimed at, marked on our
   * hull. From III: how long each of their guns has before it fires.
   * The aim is the enemy AI's own target (CombatManager._aiTargetRoom),
   * so the mark cannot point anywhere the shots will not go. */
  function _drawHorusEye(ctx) {
    if (typeof Chips === 'undefined') return;
    const lvl = Chips.runningLevel('horus');
    if (lvl < 2 || !_playerShip || !_enemyShip) return;
    const room = CombatManager._aiTargetRoom;
    if (!room) return;
    const pulse = 0.5 + 0.5 * Math.sin((_prevTime ?? 0) * 0.012);
    ctx.save();
    ctx.strokeStyle = `rgba(232,176,74,${0.55 + 0.45 * pulse})`;
    ctx.lineWidth = 2;
    const r = Math.min(room.w, room.h) * 0.32;
    ctx.beginPath(); ctx.arc(room.cx, room.cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(room.cx - r - 6, room.cy); ctx.lineTo(room.cx + r + 6, room.cy);
    ctx.moveTo(room.cx, room.cy - r - 6); ctx.lineTo(room.cx, room.cy + r + 6);
    ctx.stroke();
    ctx.fillStyle = '#e8b04a';
    ctx.font = 'bold 9px Share Tech Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('◉ THEIR AIM', room.cx, room.y + 12);
    if (lvl >= 3) {
      const lines = (_enemyShip.weapons ?? []).filter(Boolean).map((w, i) => {
        if (!w.powered) return `GUN ${i + 1}: unpowered`;
        if (w.armed || w.charge >= 1) return `GUN ${i + 1}: READY`;
        const left = (1 - (w.charge ?? 0)) * w.chargeTime();
        return `GUN ${i + 1}: ${left.toFixed(1)} s`;
      });
      ctx.font = '8px Share Tech Mono, monospace';
      lines.forEach((t, i) => ctx.fillText(t, room.cx, room.y + room.h - 6 - (lines.length - 1 - i) * 9));
    }
    ctx.restore();
  }

  /* ══ THE TABLETS (update99, package B) ════════════════════════
   *
   * The bookkeeping — may he, at what level, what it costs, how long it
   * runs — is Chips's (chips.js), next to the board. What is HERE is the
   * half that touches the ship, because this is where the ship is: the
   * same split the special orders have.
   *
   * Every use goes through this one function: the Book's click, the
   * quick bar's click. A use that would do nothing is refused and NOT
   * paid for, like an order.
   */
  function _useTablet(key, where = 'combat') {
    const def = (typeof Chips !== 'undefined') ? Chips.DEFS[key] : null;
    if (!def) return false;
    if (_needCommander(def.label)) return false;
    const no = Chips.useRefusal(_commander, key, where);
    if (no) { UI.notify(no, 'warn'); return false; }
    const eff = Chips.tablets(_commander).find(t => t.key === key)?.eff ?? 0;
    const roman = Chips.roman(eff);

    const doIt = () => {
      switch (key) {
        case 'golden_ratio': {
          // Evasion is ZERO with nobody flying — +5% of nothing is a waste.
          if (!_playerShip || _playerShip.evasion <= 0) {
            UI.notify('Golden Ratio — nobody is flying. Man the cockpit first.', 'warn');
            return null;
          }
          return `Golden Ratio ${roman} — ${def.levels[eff - 1]}.`;
        }
        case 'was': {
          const foe = _enemyShip;
          if (!foe || foe.destroyed || foe.hull <= 0 || foe.isDerelict || !foe.reactor) {
            UI.notify('Was Sceptre — there is no live reactor over there.', 'warn');
            return null;
          }
          foe.reactor.drain = def.drain[eff - 1];
          foe.reflowPower?.();
          return `Was Sceptre ${roman} — their reactor −${def.drain[eff - 1]} for ${def.secs[eff - 1]} s.`;
        }
        case 'me': {
          const crew = (_playerShip?.crew ?? []).filter(c =>
            c && c.isPlayer && !c.isPet && !c.dead && !c.dying && c.hp < c.maxHp);
          const heal = def.heal[eff - 1];
          const o2 = _playerShip?.getSystem?.('oxygen');
          const fixO2 = eff === 3 && o2 && o2.damagedLevels > 0;
          const worst = eff === 4 ? (_playerShip?.systems ?? [])
            .filter(x => x && x.damagedLevels > 0)
            .sort((a, b) => b.damagedLevels - a.damagedLevels)[0] : null;
          if (!crew.length && !fixO2 && !worst) {
            UI.notify('ME — nobody is hurt and nothing it could mend is broken.', 'warn');
            return null;
          }
          crew.forEach(c => { c.hp = Math.min(c.maxHp, c.hp + heal); });
          if (fixO2) { o2.damagedLevels--; o2.repairProgress = 0; }
          if (worst) { worst.damagedLevels--; worst.repairProgress = 0; }
          return `ME ${roman} — ${crew.length} healed`
               + (fixO2 ? ', life support a level better' : '')
               + (worst ? `, ${worst.type} a level better` : '') + '.';
        }
        case 'absolute_zero': {
          const sh = _playerShip;
          const heat = sh?.reactorHeat ?? 0;
          const live = (sh?.fires?.fires ?? []).filter(f => !f.out);
          if (heat <= 0 && !live.length) {
            UI.notify('Absolute Zero — the core is cold and nothing is burning.', 'warn');
            return null;
          }
          sh.reactorHeat = Math.max(0, heat - def.cool[eff - 1]);
          const how = def.douse[eff - 1];
          let out = 0;
          const douse = (f) => { if (!f.out) { f.intensity = 0; f.out = true; out++; } };
          if (how === 'all') live.forEach(douse);
          else if (how === 'room') {
            // The module burning worst: most fires, then the hottest.
            const by = new Map();
            live.forEach(f => by.set(f.roomId, (by.get(f.roomId) ?? 0) + f.intensity + 10));
            const worst = [...by.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
            live.filter(f => f.roomId === worst).forEach(douse);
          } else {
            live.slice().sort((a, b) => b.intensity - a.intensity).slice(0, how).forEach(douse);
          }
          if (def.noIgnite[eff - 1] > 0) sh.fires.noIgniteT = def.noIgnite[eff - 1];
          return `Absolute Zero ${roman} — core ${heatCelsius(heat)} °C → ${heatCelsius(sh.reactorHeat)} °C`
               + (out ? `, ${out} fire(s) out` : '')
               + (def.noIgnite[eff - 1] ? `, no new fire for ${def.noIgnite[eff - 1]} s` : '') + '.';
        }
        case 'westcar':
          return `Westcar Papyrus ${roman} — the way is folded: ${def.secs[eff - 1]} s safe from the rocks.`;
        case 'horus': {
          const foe = _enemyShip;
          if (!foe || foe.destroyed || foe.hull <= 0 || foe.isDerelict) {
            UI.notify('Eye of Horus — there is nobody over there to watch.', 'warn');
            return null;
          }
          const cl = foe.getSystem?.('cloaking');
          /* At I the Eye only strips the cloak, so against a ship with
             none it would buy nothing — refused, not paid for. */
          if (eff === 1 && !cl) {
            UI.notify('Eye of Horus I — they carry no cloak to strip.', 'warn');
            return null;
          }
          let stripped = false;
          if (cl && cl.cloakActive) {
            cl.cloakActive = false; cl.cloakTimer = 0;
            cl.cloakCd = cl.cloakRecharge ? cl.cloakRecharge() : (cl.def?.cloakCooldown ?? 22);
            stripped = true;
          }
          return `Eye of Horus ${roman} — ${def.secs[eff - 1]} s`
               + (stripped ? ', their cloak torn off' : ', they cannot cloak')
               + (eff >= 2 ? ', their aim shown' : '') + (eff >= 3 ? ' with their charge' : '') + '.';
        }
        case 'djed': {
          const sh = _playerShip;
          if (!sh?.reactor) return null;
          sh.reactor.boost = def.power[eff - 1];
          sh.reactorHeat = Math.min(100, (sh.reactorHeat ?? 0) + def.heat[eff - 1]);
          return `Djed Pillar ${roman} — +${def.power[eff - 1]} power for ${def.secs[eff - 1]} s, `
               + `core heat +${def.heat[eff - 1]} (now ${Math.round(sh.reactorHeat)}).`;
        }
        case 'destinies': {
          const foe = _enemyShip;
          if (!foe || foe.destroyed || foe.hull <= 0 || foe.isDerelict) {
            UI.notify('Tablet of Destinies — there is nobody over there to shoot at us.', 'warn');
            return null;
          }
          /* Only missiles and torpedoes are turned aside — against a ship
             that carries neither it would buy nothing: refused, not paid. */
          const heavy = (foe.weapons ?? []).some(w => w?.def && (w.def.type === 'missile' || w.def.type === 'torpedo'));
          if (!heavy) {
            UI.notify('Tablet of Destinies — they carry no missiles or torpedoes.', 'warn');
            return null;
          }
          return `Tablet of Destinies ${roman} — ${def.secs[eff - 1]} s: their missiles and torpedoes pass through us.`;
        }
        case 'cone': {
          const foe = _enemyShip;
          if (!foe || foe.destroyed || foe.hull <= 0) {
            UI.notify('Foundation Cone — there is nobody over there to anchor.', 'warn');
            return null;
          }
          /* Wrecks, things on the ground and the boss never jump away —
             an anchor on them would be Knowledge thrown out. */
          const boss = typeof AI_DEFS !== 'undefined' && CombatManager._ai === AI_DEFS.boss;
          if (foe.isDerelict || foe.layout?.grounded || boss) {
            UI.notify('Foundation Cone — they cannot jump away anyway.', 'warn');
            return null;
          }
          return `Foundation Cone ${roman} — anchored: they cannot jump away for ${def.secs[eff - 1]} s.`;
        }
        case 'va243': {
          if (!_sectorMap?.revealSome) return null;
          const got = _sectorMap.revealSome(def.chance[eff - 1]);
          if (!got.length) {
            UI.notify('VA 243 Seal — nothing on this map is hidden any more.', 'warn');
            return null;
          }
          _saveShip();
          const left = _sectorMap.hiddenNodes().length;
          return `VA 243 Seal ${roman} — ${got.length} hidden node(s) revealed`
               + (left ? `, ${left} still hidden.` : ', the whole map is known.');
        }
        default:
          return null;
      }
    };

    const said = doIt();
    if (said === null) return false;          // refused, and NOT paid for
    const holder = key === 'was' ? _enemyShip : key === 'djed' ? _playerShip : null;
    if (!Chips.markUsed(_commander, key, { ship: holder })) {
      if (key === 'djed' && _playerShip?.reactor) _playerShip.reactor.boost = 0;
      return false;
    }
    Base.saveCommander?.(_commander);
    _runCount('tabletsUsed');                                 // DESTINY TABLETS (update314)
    UI.notify(said, 'good');
    Audio.sfx.uiClick?.();
    return true;
  }

  /* ── THE BOOK (update99) ─────────────────────────────────────
   * jj's "Księga jak w Heroes": B or the BOOK button on the commander
   * bar; the fight STOPS while it is open (`_step`). Tabs by family and
   * one for the orders. Click a tablet = use it; RIGHT click = on/off
   * the quick bar. The renderer owns the layout (`drawTabletBook`), and
   * the click reads the very rectangles it drew.
   */
  /* Its state lives on Chips.book ({ open, tab }) — a global a test (and
     a debugging eye) can reach; the game's export is fixed. */
  const _B = () => (typeof Chips !== 'undefined' && Chips.book) ? Chips.book : { open: false, tab: 'all' };

  /** B opens and closes it. True when the key was taken this frame. */
  function _bookKey() {
    if (!Input.isPressed('KeyB')) return false;
    if (!_commander) { UI.notify('No commander in the chair — no Book.', 'warn'); return true; }
    _B().open = !_B().open;
    Audio.sfx.uiClick?.();
    return true;
  }

  function _bookState(where) {
    return { tab: _B().tab, where, inCombat: where === 'combat', page: _B().page ?? null, stage: _B().chronStage ?? null };   // the Chronicle's open page (296) and stage (301)
  }

  function _drawBook(ctx) {
    Renderer.drawTabletBook(ctx, _commander, _bookState(STATE === 'combat' ? 'combat' : 'map'));
  }

  function _updateBook(where) {
    if (!_commander) { _B().open = false; return; }
    if (Input.isPressed('Escape')) { _B().open = false; return; }
    const left = Input.mouse.leftPressed, right = Input.mouse.rightPressed;
    if (!left && !right) return;
    const r = Renderer.drawTabletBook(_nullCtx(), _commander, _bookState(where));
    const at = (z) => z && Utils.pointInRect(Input.mouse.x, Input.mouse.y, z.x, z.y, z.w, z.h);
    _pressConsumed = true;
    if (left && at(r.close)) { _B().open = false; Audio.sfx.uiClick?.(); return; }
    const tab = r.tabs.find(at);
    if (left && tab) { _B().tab = tab.key; _B().page = null; Audio.sfx.uiClick?.(); return; }
    if (left && at(r.back)) { _B().page = null; Audio.sfx.uiClick?.(); return; }   // the Chronicle: back to its pages (update296)
    const card = r.cards.find(at);
    if (card) {
      if (card.kind === 'page') { if (left) { _B().page = card.key; Base.readPage?.(card.key); Audio.sfx.uiClick?.(); } return; }
      if (card.kind === 'stage') { if (left) { _B().chronStage = card.key; _B().page = null; Audio.sfx.uiClick?.(); } return; }   // update301
      if (card.kind === 'tablet') {
        if (right) {
          const on = Chips.toggleQuick(_commander, card.key);
          Base.saveCommander?.(_commander);
          UI.notify(on ? `${Chips.DEFS[card.key].label} is on the quick bar.`
                       : `${Chips.DEFS[card.key].label} — off the quick bar (it holds ${Chips.QUICK_MAX}).`, 'info');
          return;
        }
        _useTablet(card.key, where);
        return;
      }
      if (card.kind === 'order' && left && where === 'combat') { _giveOrder(card.key); return; }
      return;
    }
    // A click off the panel closes it, like the dossier.
    if (left && !at(r.panel)) { _B().open = false; }
  }

  /* ══ WHAT HAPPENED (update106, jj) ═══════════════════════════
   * An event's outcome used to be a toast or two in the corner, gone in
   * a few seconds. Now, when the choice leaves you on the map, a window
   * says what happened — the event, what was chosen, and every line the
   * outcome produced, in its colour — with a frame for the picture the
   * event will carry later. The player closes it. The lines still go to
   * the log as before; the window is the same words, held still. */
  let _eventResult = null;      // { title, choice, lines: [{ m, t }], art }

  /* WHAT THE CHOICE ACTUALLY DID (update140) — the run and the ship before
     and after, so the picture in the window is the outcome, not the offer. */
  function _outcomeSnapshot() {
    const sh = _playerShip;
    return {
      cc: Save.getRun()?.scrap ?? 0,
      /* the tank AND the hold — an event's He2 and air go into the hold, and the picture missed them (update251) */
      fuel: _fuelAboard() + (sh?.cargo?.countOf?.('fuel') ?? 0),
      air: Math.round((typeof Tanks !== 'undefined' && sh ? Tanks.amount(sh, 'air') : 0) + (sh?.cargo?.countOf?.('air') ?? 0)),
      missiles: sh?.missileCount?.() ?? 0,
      crew: new Set((sh?.crew ?? []).filter(c => !c.dead)),
      levels: new Map((sh?.systems ?? []).map(s => [s, s.level])),
      damaged: new Map((sh?.systems ?? []).map(s => [s, s.damagedLevels ?? 0])),
      hp: new Map((sh?.crew ?? []).map(c => [c, c.hp ?? 0])),
      karma: _commander?.karma ?? 0,
      /* the stone of the finale (update301) — so the window shows it, not an empty frame */
      stone: (sh?.cargo?.items ?? []).filter(it => it.defKey === 'lunar_crystal').length,
      goods: _holdGoods(sh), hull: Math.round(sh?.hull ?? 0),                       // update394
    };
  }
  /* EVERYTHING ELSE IN HER HOLD (update394, jj 27.12: „result z eventu mam pusty, bez obrazka — dostałem 2× green ration, ale brak
     ikonki racji i obrazka”): only money, gas and warheads were counted, so a ration, a medkit or a crate came aboard and the
     window stood empty. By the thing's own name (a gun crate by its gun): how many pieces. */
  function _holdGoods(sh) {
    const m = new Map();
    (sh?.cargo?.items ?? []).forEach(it => {
      if (!it?.def || ['fuel', 'air', 'missiles', 'torpedoes'].includes(it.def.kind) || it.defKey === 'lunar_crystal' || it.def.kind === 'job') return;
      const k = it.def.kind === 'weapon' && it.meta ? `${it.defKey}|${it.meta}` : it.defKey;
      m.set(k, (m.get(k) ?? 0) + (it.isStack ? it.qty ?? 1 : 1));
    });
    return m;
  }
  /** What one of those is called, and its key and meta apart. */
  function _goodsName(k) {
    const [key, meta] = String(k).split('|'), gun = meta && typeof WEAPON_DEFS !== 'undefined' ? WEAPON_DEFS[meta] : null;
    return { key, meta: meta ?? null, label: gun?.label ?? CARGO_ITEMS[key]?.label ?? key };
  }
  function _outcomeDiff(a, b) {
    const sh = _playerShip;
    const added = (sh?.crew ?? []).filter(c => !c.dead && !a.crew.has(c));
    let hpLost = 0;
    a.hp.forEach((hp, c) => { if ((sh?.crew ?? []).includes(c)) hpLost += Math.max(0, hp - (c.hp ?? 0)); });
    return {
      cc: b.cc - a.cc, fuel: b.fuel - a.fuel, air: (b.air ?? 0) - (a.air ?? 0), missiles: b.missiles - a.missiles,
      newCrew: added.filter(c => !c.isPet), newPets: added.filter(c => c.isPet),
      levelsUp: (sh?.systems ?? []).filter(s => a.levels.has(s) && s.level > a.levels.get(s)),
      burned: (sh?.systems ?? []).filter(s => a.damaged.has(s) && (s.damagedLevels ?? 0) > a.damaged.get(s)),
      hpLost, karma: b.karma - a.karma,
      item: (b.stone ?? 0) > (a.stone ?? 0) ? 'lunar_crystal' : null,
      ...(() => {                                                                   // update394: what came into the hold, what left it, her plates
        const items = [], gone = []; let he3 = 0;
        new Set([...(a.goods ?? new Map()).keys(), ...(b.goods ?? new Map()).keys()]).forEach(k => {
          const n = (b.goods?.get(k) ?? 0) - (a.goods?.get(k) ?? 0); if (!n) return;
          if (k === 'he3_ore' && n > 0) { he3 = n; return; }                         // it has a picture of its own
          (n > 0 ? items : gone).push({ ..._goodsName(k), n: Math.abs(n) });
        });
        return { items, gone, he3, hull: (b.hull ?? 0) - (a.hull ?? 0) };
      })(),
    };
  }

  /* ONE REWARD, YOUR PICK (update242, jj 17.11: „jak dostajemy nagrody za poddanie się albo eventy i są 2 nagrody, to
     trzeba wybrać jedną z nich — np. jest załogant i kasa, wybieramy jedną; tak jest ze wszystkim"): a choice that
     would hand over two or more rewards opens a second dialog — one button per reward; the rest of the choice (its
     karma, the surrender it accepts…) goes with whichever is picked. Costs (a negative amount) are not rewards. */
  const EVENT_REWARDS = ['scrap', 'missiles', 'fuel', 'air', 'he3', 'tankFuel', 'tankAir', 'weaponReward', 'system_upgrade', 'crew', 'pet'];
  /* TWO CARDS AT MOST (update254, jj 23.11: „z tym wyborem nagród jest różnie, ale max 2 do wyboru, nigdy 3") */
  const PICK_MAX = 2;
  function _eventRewards(result) {
    if (!result || result.oneOf) return [];
    /* A PURCHASE IS NOT A REWARD TO CHOOSE FROM (update259, autoplay: the distress beacon sold „He2 and air" for 95 CC,
       the cards made the buyer pick ONE — the air was taken, the drive stayed dry, the channel was dead: stranded for
       good). What is paid for comes whole. */
    if (result.bundle || (typeof result.scrap === 'number' && result.scrap < 0)) return [];
    const plus = v => Array.isArray(v) ? (v[0] >= 0 && v[1] > 0) : typeof v === 'number' ? v > 0 : !!v;
    return EVENT_REWARDS.filter(k => result[k] != null && plus(result[k]));
  }
  /** He2 units to litres, for what the player reads (update253) */
  function _he2L(n) { return Math.round((n ?? 0) * (typeof TANKS !== 'undefined' ? TANKS.HE2_L : 10)); }
  function _rewardLabel(k, v) {
    const n = Array.isArray(v) ? `${v[0]}–${v[1]}` : v;
    switch (k) {
      case 'scrap': return `Take ${n} CC`;
      case 'missiles': return `Take ${n} missile${n === 1 ? '' : 's'}`;
      case 'fuel': return `Take ${Array.isArray(v) ? `${_he2L(v[0])}–${_he2L(v[1])}` : _he2L(v)} L of He2`;
      case 'air': return `Take ${n} L of air`;
      case 'tankFuel': return 'Take the He2 tank';
      case 'tankAir': return 'Take the air tank';
      case 'weaponReward': return `Take their ${(typeof WEAPON_DEFS !== 'undefined' && WEAPON_DEFS[v]?.label) || 'gun'}`;
      case 'system_upgrade': return `Take the ${String(v).toUpperCase()} upgrade`;
      case 'crew': return 'Take the defector — a new crew member';
      case 'he3': return `Take ${n} He-3 ore`;
      case 'pet': return 'Take the cat';
      default: return `Take the ${k}`;
    }
  }
  /** THE CARDS OF AN OFFER, CHOSEN WHEN IT IS MADE (update320): at most PICK_MAX of its rewards — a defector or their gun
   *  first, the rest at random — and the others taken off the offer, so what they say and what is on the cards agree. */
  function _offerCards(result) {
    const keys = _eventRewards(result);
    if (keys.length <= PICK_MAX) return keys;
    const head = keys.filter(k => k === 'crew' || k === 'weaponReward');
    const rest = keys.filter(k => !head.includes(k));
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    const keep = [...head, ...rest].slice(0, PICK_MAX);
    keys.filter(k => !keep.includes(k)).forEach(k => delete result[k]);
    return keep;
  }
  /** Those cards in words — „120 CC or their Burst Laser II" (update320). */
  function _offerWords(result, keys, gunLabel = null) {
    const w = (k) => {
      const v = result[k];
      switch (k) {
        case 'scrap': return `${v} CC`;
        case 'crew': return 'one of their crew, who would sign on with you';
        case 'weaponReward': return `their ${gunLabel ?? ((typeof WEAPON_DEFS !== 'undefined' && WEAPON_DEFS[v]?.label) || 'gun')}`;
        case 'fuel': return `${_he2L(v)} L of He2`;
        case 'air': return `${v} L of air`;
        case 'he3': return `${v} He-3 ore`;
        default: return _rewardLabel(k, v).replace(/^Take /, '');
      }
    };
    return keys.map(w).join(' or ');
  }
  function _pickOneEvent(ev, choice, keys) {
    if (keys.length > PICK_MAX) {                       // two of them, which two varies (update254)
      keys = keys.slice();
      for (let i = keys.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [keys[i], keys[j]] = [keys[j], keys[i]]; }
      keys = keys.slice(0, PICK_MAX);
    }
    const base = { ...choice.result };
    _eventRewards(choice.result).forEach(k => delete base[k]);   // every reward off the base, also those not on a card (update254)
    /* THE MAN ON OFFER, MET BEFORE HE IS TAKEN (update253, jj 22.11: „jak wybieramy CC lub załoganta, to powinniśmy
       widzieć, jaki to załogant i jego info"): rolled now, shown on his card, and the one who comes aboard. */
    const man = keys.includes('crew') && typeof CrewMember !== 'undefined' ? new CrewMember({}) : null;
    return { ...ev, text: 'You can only take ONE of them — pick:', pickOne: true, pickKeys: keys.slice(),
             choices: keys.map(k => ({ label: k === 'crew' && man ? `Take ${man.name} — a new crew member` : _rewardLabel(k, choice.result[k]),
                                       result: { ...base, [k]: choice.result[k], ...(k === 'crew' && man ? { crewRec: man } : {}), oneOf: true, fromCards: true } })) };
  }

  function _resolveEvent(idx) {
    if (!_event) return;
    {
      const ch = _event.choices[idx], keys = _eventRewards(ch?.result);
      if (keys.length >= 2) { _event = _pickOneEvent(_event, ch, keys); return; }
    }
    const ev = _event, choice = ev.choices[idx];
    const said = [];
    const notify = UI.notify, teller = _eventReporter();
    const before = _outcomeSnapshot();
    UI.notify = function (m, t) { said.push({ m: String(m), t: t || 'info' }); return notify.apply(UI, arguments); };
    try { _resolveEventCore(idx); } finally { UI.notify = notify; }
    /* A PICKED REWARD NEEDS NO THIRD WINDOW (update251, jj 21.11: „teraz mamy w sumie 3 okna — zrób jedno albo 2
       max"): the card showed what it is; the toasts say what came of it. */
    if (STATE === 'map' && !_event && choice?.result?.fromCards) { _eventResult = null; return; }
    /* nothing came of it: no window to say so (update242, jj: „jak nic nie ma, nie wyskakuje okno — szkoda czasu") */
    if (STATE === 'map' && !_event) {
      const diff = _outcomeDiff(before, _outcomeSnapshot());
      const changed = Object.values(diff ?? {}).some(v => Array.isArray(v) ? v.length : typeof v === 'number' ? v !== 0 : !!v);
      if (!said.length && !changed) { _eventResult = null; UI.notify(`${ev.title || 'Event'}: nothing came of it.`, 'info'); return; }
      _eventResult = { title: ev.title || 'Event', choice: choice?.label || '',
                       lines: said.length ? said : [{ m: 'Nothing came of it.', t: 'info' }],
                       art: ev.art ?? null, diff,
                       pic: typeof RewardView !== 'undefined' ? RewardView.pick(diff) : null,
                       pics: typeof RewardView !== 'undefined' && RewardView.pickAll ? RewardView.pickAll(diff) : null,
                       tiles: _resultTiles(diff) };
      /* nothing in the hold to show: whoever said it, in the frame (update394) — never an empty one */
      if (_eventResult.pic?.kind === 'nothing' && RewardView.LOOK?.stage) {
        const sp = ev.speaker ?? teller, face = sp ? { kind: 'face', sp, them: !!ev.speaker } : null;
        if (face) { _eventResult.pic = face; _eventResult.pics = [face]; }
      }
    }
  }

  /* WHAT CAME AND WENT, AS TILES (update360, jj's GPT `v57_zdarzenie`: „gains/losses as icon rows"): one tile for each
     thing the event changed — its icon from the kit, the amount with its sign, green for a gain, red for a loss. */
  const RESULT_TILE = { cols: 4, h: 34, gap: 8, rowH: 42, max: 8 };
  function _resultTiles(d) {
    if (!d) return [];
    const out = [], G = '#1aff8c', B = '#ff5566';
    const sg = (n) => (n > 0 ? '+' : '\u2212') + Math.abs(n);
    if (d.cc) out.push({ icon: 'money', text: `${sg(d.cc)} CC`, col: d.cc > 0 ? G : B });
    if (d.fuel) out.push({ icon: 'he2', text: `${sg(_he2L(d.fuel))} L He2`, col: d.fuel > 0 ? G : B });
    if (d.air) out.push({ icon: 'air', text: `${sg(d.air)} L AIR`, col: d.air > 0 ? G : B });
    if (d.missiles) out.push({ icon: 'missile', text: `${sg(d.missiles)} MISSILE${Math.abs(d.missiles) === 1 ? '' : 'S'}`, col: d.missiles > 0 ? G : B });
    (d.newCrew ?? []).forEach(c => out.push({ icon: 'crew', text: `+ ${String(c.name ?? 'CREW').toUpperCase()}`, col: G }));
    (d.newPets ?? []).forEach(c => out.push({ icon: 'paw', text: `+ ${String(c.name ?? 'PET').toUpperCase()}`, col: G }));
    (d.levelsUp ?? []).forEach(s => out.push({ icon: 'plus', text: `${String(s.label ?? s.type ?? 'MODULE').toUpperCase()} +1`, col: G }));
    (d.burned ?? []).forEach(s => out.push({ icon: 'damage', text: `${String(s.label ?? s.type ?? 'MODULE').toUpperCase()} HIT`, col: B }));
    if (d.hpLost) out.push({ icon: 'medkit', text: `\u2212${d.hpLost} HP`, col: B });
    (d.items ?? []).forEach(q => out.push({ icon: 'cargo', item: q.key, meta: q.meta, text: `+${q.n} ${String(q.label).toUpperCase()}`, col: G }));      // update394
    if (d.he3) out.push({ icon: 'cargo', item: 'he3_ore', text: `+${d.he3} He-3 ORE`, col: G });
    (d.gone ?? []).forEach(q => out.push({ icon: 'cargo', item: q.key, meta: q.meta, text: `\u2212${q.n} ${String(q.label).toUpperCase()}`, col: B }));
    if (d.hull) out.push({ icon: d.hull > 0 ? 'repair' : 'damage', text: `HULL ${sg(d.hull)}`, col: d.hull > 0 ? G : B });
    if (d.item) out.push({ icon: 'cargo', text: String((typeof CARGO_ITEMS !== 'undefined' && CARGO_ITEMS[d.item]?.label) || d.item).toUpperCase(), col: '#ffd27a' });
    return out.slice(0, RESULT_TILE.max);
  }
  /* ONE COLUMN (update384, jj 23.12: „żeby był bardziej prostokątny, wszystko jedno pod drugim … teraz dużo pustej przestrzeni
     w środku i po prawej”): the title in the middle under RESULT, the picture, what came and went as tiles, the words —
     all on one axis, and only the words the tiles do not already say. */
  const RESULT_COL = { on: true, W: 440, ART: 190, COLS: 2, LINE: 18 };
  const _resultCol = () => RESULT_COL.on && typeof UIKit !== 'undefined' && !!UIKit.V57?.result;
  function _resultWords(w) {
    const ctx = Renderer.getCtx(), out = [], tiles = _eventResult?.tiles ?? [];
    const said = new Set(tiles.flatMap(t => String(t.text).match(/\d+/g) ?? []));
    ctx.font = '14px Share Tech Mono, monospace';
    (_eventResult?.lines ?? []).forEach(({ m, t }) => {
      const nums = String(m).match(/\d+/g) ?? [];
      if (nums.length && nums.every(n => said.has(n)) && String(m).split(/\s+/).length <= 6) return;      // the tile says it
      if (/ — into the hold$/.test(m) && (_eventResult?.diff?.items ?? []).some(q => String(m).startsWith(q.label))) return;      // …and a thing's tile, that it is aboard (update394)
      let line = '';
      const rows = [];
      String(m).split(' ').forEach(q => { const z = line ? line + ' ' + q : q; if (line && (ctx.measureText(z)?.width ?? z.length * 7) > w) { rows.push(line); line = q; } else line = z; });
      if (line) rows.push(line);
      out.push({ t, rows });
    });
    return out.slice(0, 5);
  }
  function _resultColRects() {
    const W = Renderer.getWidth(), H = Renderer.getHeight(), C = RESULT_COL, n = _eventResult?.tiles?.length ?? 0;
    const rows = Math.ceil(n / C.COLS), words = _resultWords(C.W - 72), wh = words.reduce((a, q) => a + q.rows.length * C.LINE + 8, 0);
    const PH = 60 + (_eventResult?.choice ? 22 : 0) + C.ART + 24 + rows * RESULT_TILE.rowH + (rows ? 10 : 0) + (wh ? wh + 10 : 0) + 62;
    const px = Math.round(W / 2 - C.W / 2), py = Math.round(Math.max(24, H / 2 - PH / 2));
    let y = py + 60 + (_eventResult?.choice ? 22 : 0);
    const art = { x: Math.round(W / 2 - C.ART / 2), y, w: C.ART, h: C.ART }; y += C.ART + 24;
    const tiles = rows ? { x: px + 32, y, w: C.W - 64, rows, cols: C.COLS } : null; y += rows * RESULT_TILE.rowH + (rows ? 10 : 0);
    return { panel: { x: px, y: py, w: C.W, h: PH }, art, tiles, words: { y: y + 12, list: words }, close: { x: W / 2 - 80, y: py + PH - 50, w: 160, h: 32 } };
  }
  function _drawEventResultCol(ctx) {
    const R = _resultColRects(), P = R.panel, A = R.art, K = UIKit, cx = P.x + P.w / 2;
    const fit = (s, w) => { let q = String(s); while (q.length > 4 && (ctx.measureText(q)?.width ?? q.length * 7) > w) q = q.slice(0, -2).trimEnd() + '\u2026'; return q; };
    ctx.save();
    ctx.fillStyle = 'rgba(4,6,12,0.62)'; ctx.fillRect(0, 0, Renderer.getWidth(), Renderer.getHeight());
    K.modal(ctx, P.x, P.y, P.w, P.h, { title: 'RESULT', titleCol: '#ffd27a', accent: '#ffb020' });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#eef4ff'; ctx.font = '18px Orbitron, monospace';
    ctx.fillText(fit(_eventResult.title, P.w - 48), cx, P.y + 42);
    if (_eventResult.choice) { ctx.fillStyle = '#8a9ab0'; ctx.font = '12px Share Tech Mono, monospace'; ctx.fillText(fit(_eventResult.choice, P.w - 64), cx, P.y + 64); }
    K.card(ctx, A.x - 4, A.y - 4, A.w + 8, A.h + 8, { accent: '#ffb020' });
    ctx.fillStyle = 'rgba(8,12,22,0.95)'; ctx.fillRect(A.x, A.y, A.w, A.h);
    const img = _eventResult.art && typeof Assets !== 'undefined' ? Assets.get?.(_eventResult.art) : null;
    if (img) ctx.drawImage(img, A.x, A.y, A.w, A.h);
    else if (_eventResult.pic && typeof RewardView !== 'undefined') {
      const t = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
      if (RewardView.drawAll && _eventResult.pics) RewardView.drawAll(ctx, _eventResult.pics, A, t); else RewardView.draw(ctx, _eventResult.pic, A, t);
    }
    if (R.tiles) _drawResultTiles(ctx, R.tiles, _eventResult.tiles);
    const COL = { good: '#1aff8c', warn: '#ffb020', alert: '#ff7a86', info: '#c8d8f0' };
    let y = R.words.y;
    ctx.textAlign = 'center';
    R.words.list.forEach(({ t, rows }) => {
      ctx.fillStyle = COL[t] || '#c8d8f0'; ctx.font = '14px Share Tech Mono, monospace';
      rows.forEach((l, k) => ctx.fillText(l, cx, y + k * RESULT_COL.LINE));
      y += rows.length * RESULT_COL.LINE + 8;
    });
    const c = R.close, hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, c.x, c.y, c.w, c.h);
    K.button(ctx, c.x - 20, c.y - 4, c.w + 40, c.h + 8, 'CONTINUE [ENTER]', { accent: '#ffb020', state: hot ? 'hover' : 'normal', main: true, size: 13 });
    ctx.restore();
  }
  function _eventResultRects() {
    if (_resultCol()) return _resultColRects();
    const W = Renderer.getWidth(), H = Renderer.getHeight();
    const n = (typeof UIKit !== 'undefined' && UIKit.V57?.result) ? (_eventResult?.tiles?.length ?? 0) : 0;
    const rows = Math.ceil(n / RESULT_TILE.cols);
    const PW = 600, PH = 300 + rows * RESULT_TILE.rowH, px = W / 2 - PW / 2, py = H / 2 - PH / 2;
    return { panel: { x: px, y: py, w: PW, h: PH },
             art:   { x: px + 20, y: py + 56, w: 160, h: 160 },
             tiles: rows ? { x: px + 22, y: py + 56 + 160 + 16, w: PW - 44, rows } : null,
             close: { x: px + PW / 2 - 80, y: py + PH - 50, w: 160, h: 32 } };
  }
  /** The tiles under the picture and the words: four to a row, each a sunk steel box. */
  function _drawResultTiles(ctx, T, tiles) {
    const K = UIKit, C = RESULT_TILE, cols = T.cols ?? C.cols, tw = (T.w - (cols - 1) * C.gap) / cols, n = tiles.length;
    tiles.forEach((t, i) => {
      const r = Math.floor(i / cols), odd = T.cols && r === Math.ceil(n / cols) - 1 ? (cols * (r + 1) - n) * (tw + C.gap) / 2 : 0;      // a short last row stands in the middle
      const x = Math.round(T.x + odd + (i % cols) * (tw + C.gap)), y = T.y + r * C.rowH;
      ctx.fillStyle = 'rgba(8,12,22,0.96)'; ctx.fillRect(x, y, tw, C.h);
      ctx.strokeStyle = K.STEEL.mid; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.75, y + 0.75, tw - 1.5, C.h - 1.5);
      ctx.fillStyle = t.col; ctx.fillRect(x + 2, y + 2, 3, C.h - 4);
      /* the thing itself, as it lies in the hold (update394) — a word's icon only for what has no picture */
      const pict = t.item && typeof itemArtName === 'function' ? itemArtName(t.item) : null;
      if (!(pict && Renderer.drawItemArt?.(ctx, pict, x + 9, y + 4, 26, C.h - 8))) K.icon(ctx, t.icon, x + 22, y + C.h / 2, 20, t.col);
      ctx.font = 'bold 13px Share Tech Mono, monospace';
      let s = t.text;
      while (s.length > 2 && ctx.measureText(s).width > tw - 44) s = s.slice(0, -1);
      K.text(ctx, s, x + 38, y + C.h / 2 + 5, { size: 13, col: t.col, bold: true });
    });
  }

  /** True while the window is up — it takes the map's input. */
  function _updateEventResult() {
    if (!_eventResult) return false;
    const c = _eventResultRects().close;
    const hit = Input.mouse.leftPressed && Utils.pointInRect(Input.mouse.x, Input.mouse.y, c.x, c.y, c.w, c.h);
    if (hit || Input.isPressed('Enter') || Input.isPressed('Escape')) {
      _eventResult = null;
      Audio.sfx.uiClick?.();
    }
    return true;
  }

  /** THE RESULT IN THE v57 KIT (update357, jj's GPT `v57_zdarzenie`): a modal with RESULT on a gold plate, the event's
   *  title, the picture in a card frame, every line on a rail in its colour, CONTINUE [ENTER] in the kit's button —
   *  the same rectangles as before, so the click and the keys are unchanged. */
  function _drawEventResultKit(ctx) {
    if (_resultCol()) return _drawEventResultCol(ctx);      // update384
    const R = _eventResultRects(), P = R.panel, A = R.art, K = UIKit;
    ctx.save();
    ctx.fillStyle = 'rgba(4,6,12,0.62)';
    ctx.fillRect(0, 0, Renderer.getWidth(), Renderer.getHeight());
    K.modal(ctx, P.x, P.y, P.w, P.h, { title: 'RESULT', titleCol: '#ffd27a', accent: '#ffb020' });
    ctx.textAlign = 'left';
    ctx.fillStyle = '#eef4ff'; ctx.font = '16px Orbitron, monospace';
    ctx.fillText(String(_eventResult.title).slice(0, 40), P.x + 22, P.y + 38);
    K.card(ctx, A.x - 4, A.y - 4, A.w + 8, A.h + 8, { accent: '#ffb020' });
    const img = _eventResult.art && typeof Assets !== 'undefined' ? Assets.get?.(_eventResult.art) : null;
    ctx.fillStyle = 'rgba(8,12,22,0.95)'; ctx.fillRect(A.x, A.y, A.w, A.h);
    if (img) ctx.drawImage(img, A.x, A.y, A.w, A.h);
    else if (_eventResult.pic && typeof RewardView !== 'undefined') {
      const t = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
      if (RewardView.drawAll && _eventResult.pics) RewardView.drawAll(ctx, _eventResult.pics, A, t);
      else RewardView.draw(ctx, _eventResult.pic, A, t);
    }
    const tx = A.x + A.w + 22, tw = P.x + P.w - 22 - tx;
    let y = A.y + 12;
    if (_eventResult.choice) {
      ctx.fillStyle = '#8a9ab0'; ctx.font = '11px Share Tech Mono, monospace';
      ctx.fillText(('You chose: ' + _eventResult.choice).slice(0, 60), tx, y);
      y += 22;
    }
    const COL = { good: '#1aff8c', warn: '#ffb020', alert: '#ff5566', info: '#c8d8f0' };
    ctx.font = '13px Share Tech Mono, monospace';
    for (const { m, t } of _eventResult.lines) {
      const col = COL[t] || '#c8d8f0';
      const lines = [];
      let line = '';
      for (const w of m.split(' ')) {
        const test = line ? line + ' ' + w : w;
        if (line && ctx.measureText(test).width > tw - 12) { lines.push(line); line = w; } else line = test;
      }
      if (line) lines.push(line);
      const shown = lines.filter((_, k) => y + k * 16 < A.y + A.h + 10);
      if (!shown.length) break;
      ctx.fillStyle = col; ctx.fillRect(tx, y - 11, 3, shown.length * 16 - 2);
      shown.forEach((l, k) => { ctx.fillStyle = col; ctx.fillText(l, tx + 10, y + k * 16); });
      y += shown.length * 16 + 8;
    }
    if (R.tiles && _eventResult.tiles?.length) _drawResultTiles(ctx, R.tiles, _eventResult.tiles);   // update360
    const c = R.close;
    const hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, c.x, c.y, c.w, c.h);
    K.button(ctx, c.x - 20, c.y - 4, c.w + 40, c.h + 8, 'CONTINUE [ENTER]', { accent: '#ffb020', state: hot ? 'hover' : 'normal', main: true, size: 13 });
    ctx.restore();
  }
  function _drawEventResult(ctx) {
    if (!_eventResult) return;
    if (typeof UIKit !== 'undefined' && UIKit.V57?.result) return _drawEventResultKit(ctx);   // update357
    const R = _eventResultRects(), P = R.panel, A = R.art;
    ctx.save();
    ctx.fillStyle = 'rgba(4,6,12,0.6)';
    ctx.fillRect(0, 0, Renderer.getWidth(), Renderer.getHeight());
    ctx.fillStyle = 'rgba(13,17,32,0.97)';
    ctx.beginPath(); ctx.roundRect(P.x, P.y, P.w, P.h, 8); ctx.fill();
    ctx.strokeStyle = '#4db8ff'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(P.x, P.y, P.w, P.h, 8); ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#4db8ff'; ctx.font = '15px Orbitron, monospace';
    ctx.fillText(String(_eventResult.title).slice(0, 40), P.x + 20, P.y + 30);
    // The picture's place: an image when the event has one, a frame for now.
    const img = _eventResult.art && typeof Assets !== 'undefined' ? Assets.get?.(_eventResult.art) : null;
    ctx.fillStyle = 'rgba(20,28,46,0.9)';
    ctx.fillRect(A.x, A.y, A.w, A.h);
    if (img) ctx.drawImage(img, A.x, A.y, A.w, A.h);
    else if (typeof RewardView !== 'undefined' && _eventResult.pic) {
      // the picture of what happened (update140, jj: "img animacje nagród")
      const t = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
      // every reward, stacked (update185) — one picture when there is one
      if (_eventResult.pics && RewardView.drawAll) RewardView.drawAll(ctx, _eventResult.pics, A, t);
      else RewardView.draw(ctx, _eventResult.pic, A, t);
    } else {
      ctx.strokeStyle = '#2a3a58'; ctx.lineWidth = 1;
      ctx.strokeRect(A.x + 0.5, A.y + 0.5, A.w - 1, A.h - 1);
      ctx.fillStyle = '#2a3a58'; ctx.font = '10px Share Tech Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('— image —', A.x + A.w / 2, A.y + A.h / 2 + 4);
      ctx.textAlign = 'left';
    }
    const tx = A.x + A.w + 18, tw = P.x + P.w - 20 - tx;
    let y = A.y + 10;
    if (_eventResult.choice) {
      ctx.fillStyle = '#7a90a8'; ctx.font = '10px Share Tech Mono, monospace';
      ctx.fillText(`You chose: ${_eventResult.choice}`.slice(0, 60), tx, y);
      y += 20;
    }
    const COL = { good: '#1aff8c', warn: '#ffb020', alert: '#ff5566', info: '#c8d8f0' };
    ctx.font = '12px Share Tech Mono, monospace';
    for (const { m, t } of _eventResult.lines) {
      ctx.fillStyle = COL[t] || '#c8d8f0';
      let line = '';
      for (const w of m.split(' ')) {
        const test = line ? line + ' ' + w : w;
        if (line && ctx.measureText(test).width > tw) {
          if (y < A.y + A.h + 10) ctx.fillText(line, tx, y);
          y += 15; line = w;
        } else line = test;
      }
      if (line && y < A.y + A.h + 10) ctx.fillText(line, tx, y);
      y += 19;
    }
    const c = R.close;
    const hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, c.x, c.y, c.w, c.h);
    ctx.fillStyle = hot ? 'rgba(26,140,255,0.25)' : 'rgba(20,30,50,0.9)';
    ctx.beginPath(); ctx.roundRect(c.x, c.y, c.w, c.h, 4); ctx.fill();
    ctx.strokeStyle = '#4db8ff'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(c.x, c.y, c.w, c.h, 4); ctx.stroke();
    ctx.fillStyle = '#c8e8ff'; ctx.font = '12px Share Tech Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CLOSE [ENTER]', c.x + c.w / 2, c.y + 21);
    ctx.restore();
  }

  function _resolveEventCore(idx) {
    if (!_event) return;
    const result = _event.choices[idx]?.result ?? {};
    const run = Save.getRun();
    if (!run) { _event = null; STATE = 'map'; return; }
    /* THE FINALE OF ACT I (update301): the stone, if they cut it; a page either way; then the contract ends */
    if (result.storyFinale) {
      _storyScene = null;
      Save.updateRun({ storyFinaleDone: true });
      if (result.storyItem && _playerShip?.cargo) {
        const lab = CARGO_ITEMS[result.storyItem]?.label ?? result.storyItem;
        if (_playerShip.cargo.add(result.storyItem)) UI.notify(`${lab} — cut loose and stowed. It is cold through the gloves.`, 'good');
        else UI.notify(`${lab} — no room in the hold; it stays on its rock.`, 'warn');
      }
      _chroniclePage('finale', 'logged at the last beacon');
      _storyFinishPending = true;
    }
    /* A CHAPTER'S ANSWER (update322): kept, said, paid; at the goal the way on follows once the window is closed */
    if (result.storyBeat || result.storyGoal) {
      const sch = typeof Story !== 'undefined' ? Story.current() : null;
      if (result.storyBeat) Story.notePick?.(sch?.id, 'beat', result.storyBeat);
      if (result.storyGoal) {
        Story.notePick?.(sch?.id, 'goal', result.storyGoal);
        Save.updateRun({ storyGoal: result.storyGoal });
        _storyFinishPending = true;
      }
      if (result.storySaid) UI.notify(result.storySaid, 'info');
      _storyPay(result.storyPay);
    }
    /* A SHIP OF YOUR HOUSE (update327): what you bought, and her charts */
    if (result.housePay) _storyPay(result.housePay);
    if (result.houseCharts && _sectorMap) {
      _sectorMap.revealAll?.();
      UI.notify('Her charts: the whole sector resolves on your map.', 'good');
    }
    /* AN ANSWER TO THE PATROL (update231): back to the fight, she hears it. */
    if (result.patrol) {
      _event = null;
      STATE = 'combat';
      if (typeof Patrol !== 'undefined') Patrol.choose(result.patrol);
      return;
    }

    /* ── THE DECISION IS SCORED ONCE, HERE (update50) ────────
     *
     * Every karma-bearing choice in the game routes through this one
     * function, so this is the only place that has to be right about
     * "jedna decyzja nalicza wynik raz". A karma value on a choice
     * that ALSO resumes combat or opens another screen is still paid
     * exactly here, before any of that happens.
     *
     * A run without a commander moves nothing: karma is personal to a
     * man, and the ones sitting in the mess did not make this call. */
    if (result.karma && _commander && typeof Commander !== 'undefined') {
      const r = Commander.shift(_commander, result.karma);
      if (r) {
        const dir = result.karma > 0 ? 'good' : 'warn';
        let msg = `${_commander.name}: karma ${r.from} → ${r.to}`;
        if (r.killed) msg += ` — ${r.killed} tablet(s) stopped working`;
        else if (r.wallMoved) msg += ' — the Destiny Tablets wall moved';
        UI.notify(msg, dir);
        Base.saveCommander?.(_commander);
      }
    }

    if (result.scrap) {
      // The table declares INCLUSIVE ranges — see Utils.randIn.
      const amt = Array.isArray(result.scrap) ? Utils.randIn(result.scrap[0], result.scrap[1]) : result.scrap;
      Save.updateRun({ scrap: Math.max(0, run.scrap + amt) });
      UI.notify((amt>=0?'+':'')+`${amt} CC`, amt>=0?'good':'warn');
    }
    if (result.fuel) {
      const amt = Array.isArray(result.fuel)
        ? Utils.randIn(result.fuel[0], result.fuel[1]) : result.fuel;
      if (amt < 0) {
        const burned = _burnFuel(-amt);
        UI.notify(`−${_he2L(burned)} L of He2`, 'warn');
      } else {
        const r = _addFuel(amt);
        UI.notify(_fuelGainMessage(r), r.spilled ? 'warn' : 'good');
      }
    }
    /* THE TRADER PUMPS IT IN (update191): a beacon's He2 goes into the tank. */
    if (result.tankFuel) {
      const r = _tankFuel(result.tankFuel);
      UI.notify(`+${_he2L(r.loaded)} L of He2 pumped into the tank` + (r.spilled ? ` — ${_he2L(r.spilled)} L would not fit` : ''), 'good');
    }
    /* …and the air, into the AIR tank (update208: the beacon tops up what is short) */
    if (result.tankAir && _playerShip && typeof Tanks !== 'undefined') {
      const got = Math.round(Tanks.add(_playerShip, 'air', result.tankAir));
      if (got > 0) UI.notify(`+${got} L of air into the tank`, 'good');
    }
    /* AIR BOTTLES (update191): into the hold, like the He2 cells — a port pours them in. */
    if (result.air) {
      const amt = Array.isArray(result.air) ? Utils.randIn(result.air[0], result.air[1]) : result.air;
      const r = _addAir(amt);
      UI.notify(`+${r.loaded} L of air in bottles — they go into the tank at a port` + (r.spilled ? ` (${r.spilled} L would not fit)` : ''), r.spilled ? 'warn' : 'good');
    }
    /* HE-3 ORE INTO THE HOLD (update254): what a beaten crew sometimes hands over */
    if (result.he3 && _playerShip?.cargo) {
      const n = Array.isArray(result.he3) ? Utils.randIn(result.he3[0], result.he3[1]) : result.he3;
      const left = _playerShip.cargo.addStack('he3_ore', n);
      const got = n - left;
      UI.notify(got > 0 ? `+${got} He-3 ore into the hold` + (left ? ` — ${left} would not fit` : '') : 'No room in the hold for the He-3.', left ? 'warn' : 'good');
    }
    if (result.missiles) {
      const amt = Array.isArray(result.missiles) ? Utils.randIn(result.missiles[0], result.missiles[1]) : result.missiles;
      const r = _addMissiles(amt);
      UI.notify(r.spilled
        ? `+${r.loaded} missiles — ${r.spilled} left behind, no room in the hold`
        : `+${r.loaded} missiles`, r.spilled ? 'warn' : 'good');
    }
    if (result.crew && _playerShip && _playerShip.crew.length < 8) {
      const c = result.crewRec instanceof CrewMember ? result.crewRec : new CrewMember({});   // the man on his card (update253)
      _playerShip.addCrew(c);
      UI.notify(`${c.name} joined!`, 'good');
    }
    /* AN ANIMAL COMES ABOARD (update45). One per hull — a second cat
       would only halve the first one's work — and it goes straight into
       the crew list, because that is where everything physically aboard
       lives. If the offer had a price and it cannot be paid, nothing
       happens at all rather than half-happening. */
    if (result.pet && _playerShip && typeof makeCat === 'function') {
      const already = _playerShip.crew.some(c => c.isPet && !c.dead);
      const price   = result.cost ?? 0;
      const run     = Save.getRun();
      if (already) {
        UI.notify('You already have an animal aboard — one is the limit.', 'warn');
      } else if (price > 0 && (run?.scrap ?? 0) < price) {
        UI.notify(`Not enough CC — ${price} asked.`, 'warn');
      } else {
        if (price > 0) Save.updateRun({ scrap: (run.scrap ?? 0) - price });
        const cat = makeCat();
        _playerShip.addCrew(cat);
        UI.notify(`${cat.name} is aboard — keep the rations coming.`, 'good');
      }
    }
    /* ── MODULE OFFERS (update38) ──────────────────────────────
     * `system_upgrade`, `cost` and `system_damage` were written into
     * the event table and then never read by anything: accepting the
     * field medic's offer charged nothing, upgraded nothing, and was
     * offered to ships with no medbay at all. Both are handled here
     * now, and the offer itself is filtered before it is ever shown —
     * see eventFits() in map.js.
     */
    if (result.system_upgrade && _playerShip) {
      const sys  = _playerShip.getSystem(result.system_upgrade);
      const cost = result.cost ?? 0;
      const have = Save.getRun()?.scrap ?? 0;
      const max  = sys?.def?.maxLevel ?? 8;
      if (!sys) {
        // Belt and braces: the filter should have kept this off screen.
        UI.notify('Nothing aboard for them to work on — the offer lapses.', 'warn');
      } else if (cost > have) {
        UI.notify(`Not enough CC — they wanted ${cost}.`, 'warn');
      } else if (sys.level >= max) {
        UI.notify(`${sys.label} is already at maximum.`, 'warn');
      } else {
        sys.level += 1;
        sys.desiredPower = Math.max(sys.desiredPower ?? 0, 1);
        if (cost) Save.updateRun({ scrap: have - cost });
        _saveShip();
        UI.notify(`${sys.label} upgraded to level ${sys.level}`
                + (cost ? ` (−${cost} CC)` : ''), 'good');
      }
    }
    if (result.system_damage && _playerShip) {
      // A chance — not a certainty — that the anomaly burns something out.
      const hurtable = _playerShip.systems.filter(s =>
        s.type !== 'reactor' && s.damagedLevels < s.level);
      if (hurtable.length && Math.random() < result.system_damage) {
        const sys = Utils.pick(hurtable);
        sys.damageLevel(1);
        _saveShip();
        UI.notify(`${sys.label} burned out a level!`, 'alert');
      }
    }
    if (result.risk === 'crew_damage' && _playerShip?.crew.length > 0) {
      const target = Utils.pick(_playerShip.crew.filter(c=>!c.dead));
      if (target) { const dmg=Utils.randInt(10,40); target.takeDamage(dmg,'boarding'); UI.notify(`${target.name} took ${dmg} dmg!`,'alert'); }
    }
    if (result.loseCrew && _playerShip && _playerShip.crew.length > 1) {
      const victim = Utils.pick(_playerShip.crew.filter(c => !c.dead));
      if (victim) {
        _playerShip.crew = _playerShip.crew.filter(c => c !== victim);
        // addToGraveyard takes the CREW MEMBER, not a name: it deep-clones
        // `crewMember.skills`, and deepClone(undefined) throws, so handing
        // somebody over as tribute crashed the event mid-resolution.
        victim.killedBy = 'handed over as tribute';
        Save.addToGraveyard?.(victim);
        UI.notify(`${victim.name} was handed over…`, 'alert');
      }
    }
    /* A GUN YOU WERE GIVEN LANDS WHERE YOU CAN SEE IT (update75).
       It used to go onto the weightless rack, which is why the player
       reported that a surrendering crew handing over their gun gave him
       nothing: the gun existed, in a list drawn nowhere. It is a crate
       in the hold now — and if the hold is full, he is told so and can
       come back for it, rather than being quietly given nothing. */
    if (result.weaponReward && _playerShip) {
      const label = WEAPON_DEFS[result.weaponReward]?.label ?? 'A gun';
      if (_playerShip.boxWeapon(result.weaponReward)) {
        UI.notify(`${label} boxed into the hold — fit it at a station`, 'good');
      } else {
        /* A FULL HOLD OPENS THE HOLD (update106, jj). "They kept it" threw
           the gun away for the player; he gets the cargo screen instead,
           with the gun in the prize locker, to make room or leave it. */
        _queueWeaponLocker(result.weaponReward);
        UI.notify(`${label} — the hold is full: make room for it`, 'warn');
      }
    }
    /* THE ARCHIVE (update184): knowledge full, and now and then a record
       left in a drawer (Chips.RECORD_DROP.archive). */
    if (result.archive) {
      if (_commander && typeof Commander !== 'undefined') {
        const got = Commander.refillKnowledge(_commander, 1);
        UI.notify(`${_commander.name} reads through the night — knowledge +${got} (full).`, 'good');
      }
      if (typeof Chips !== 'undefined' && Chips.rollRecord && Math.random() < Chips.RECORD_DROP.archive) {
        _awardRecord('the archive', 'still in a drawer of the archive');
      } else UI.notify('Notes, star charts, a dead man\'s diary. No record in the drawers this time.', 'info');
    }
    if (result.startPending && _pendingCombat) {
      const pc = _pendingCombat; _pendingCombat = null;
      _event = null;
      _startCombat(pc.difficulty, pc.nebula, pc.syndicate ? { syndicate: true } : {});
      return;
    }
    if (result.schoolPick) Save.updateRun({ schoolPick: result.schoolPick });   // chapter 1's first surrender: which door (update369)
    if (result.resumeCombat) {
      _event = null;
      STATE = 'combat';
      /* No mercy given — a cornered crew storms YOUR ship instead.
       *
       * UP TO THREE, NOT EXACTLY TWO (update79). The number was written
       * out here as `-2` while the player's own boarding party was
       * `0, 3` at the other end of the file: the enemy could never
       * fill one of your compartments, so a counter-boarding was
       * always a fight you outnumbered. Both ends read
       * `Ship.ROOM_SLOTS` now — they send as many as can stand in one
       * of your modules, which is the same number for the same reason.
       *
       * They always keep somebody aboard: an empty hull is a derelict,
       * and a "boarding party" that abandons its own ship is a
       * different event with a different ending. */
      if (_enemyShip && !_counterBoarded && _enemyShip.crew.length > 1 &&
          (typeof Story === 'undefined' || Story.on('boarding')) &&          // not before chapter 5 (update300)
          Math.random() < 0.6) {
        _counterBoarded = true;
        const alive  = _enemyShip.crew.filter(c => c.alive);
        const send   = Math.min(Ship.ROOM_SLOTS, alive.length - 1);
        const troops = send > 0 ? alive.slice(-send) : [];
        troops.forEach(c => {
          _enemyShip.crew = _enemyShip.crew.filter(k => k !== c);
          c._waypoints = []; c.task = TASK.IDLE;
        });
        if (troops.length) {
          // give them back for the muster walk — _makeParty removes
          // them from the roster only when they step outside
          troops.forEach(c => { if (!_enemyShip.crew.includes(c)) _enemyShip.crew.push(c); });
          _enemyParty = _makeParty(_enemyShip, _playerShip, troops);
          if (_enemyParty) UI.notify('⚠ Enemy assault team is heading for their airlock!', 'alert');
        }
      }
      return;
    }
    if (result.acceptSurrender) {
      if (result.mercyPrisoners) _takeMercyPrisoners(result.mercyPrisoners);   // update183
      _schoolSalvage();                                                        // update366
      _event = null;
      _endCombatPeacefully();
      return;
    }
    // ── Distress beacon outcomes ─────────────────────────────
    if (result.sosRetry) {          // couldn't afford it — beacon stays up
      _event = null;
      _maybeSOS(true);
      return;
    }
    if (result.sosTradeWeapon) {
      _event = null;
      /* The trader takes a BOXED gun out of the hold, and the cells it
         was sitting on come back — the trade is now worth something
         twice over (update75). */
      const crate = _playerShip?.boxedGuns()[0] ?? null;
      const gun   = crate ? crate.meta : null;
      if (crate) _playerShip.cargo.remove(crate);
      const gain = gun ? 5 : 2;
      const r = _tankFuel(gain);          // they pump it straight into the tank (update191)
      UI.notify((gun ? `Traded a spare weapon for ` : `They took pity: +`)
              + `${_he2L(r.loaded)} L of He2 into the tank` + (r.spilled ? ` — ${_he2L(r.spilled)} L would not fit` : ''),
              r.spilled ? 'warn' : 'good');
      STATE = 'map';
      return;
    }
    if (result.sosFight) {
      _event = null;
      // Win the fight and you take their tanks (handled in _onWin plus
      // this guaranteed top-up, so the fight is always worth it).
      _sosFightPending = true;
      _startCombat(_difficulty(), false);
      return;
    }
    if (result.sosBeg) {
      _event = null;
      // Always yields SOMETHING — this branch is what stops an empty
      // tank from ending the run outright.
      /* OUT OF PITY (update208): with nothing to pay they take nothing, and give two and a little air */
      const alms = result.pity ? 2 : Utils.randIn(1, 2);        // really 1 OR 2 now
      const toll = result.pity ? 0 : Math.min(run.scrap, Utils.randIn(0, 10));
      const r = _tankFuel(alms);          // a hose across: into the tank (update191)
      if (result.begAir && typeof Tanks !== 'undefined' && _playerShip) Tanks.add(_playerShip, 'air', result.begAir);
      Save.updateRun({ scrap: Math.max(0, run.scrap - toll) });
      UI.notify(toll > 0
        ? `They spare ${_he2L(r.loaded)} L of He2 — and help themselves to ${toll} CC`
        : `They spare ${_he2L(r.loaded)} L of He2. Barely enough.`, toll > 0 ? 'warn' : 'good');
      STATE = 'map';
      return;
    }
    if (result.destroyDerelict) {
      _event = null;
      STATE = 'combat';
      /* HIS BODY, IF THE HOLD WILL TAKE IT (update63). Two cells, and
         a full hold means it stays out there — said out loud, because
         a bounty that silently never arrives reads as a bug. */
      if (result.takeBody) _bagCommander();
      if (_enemyShip) {
        const sector = Save.getRun()?.sector ?? 1;
        const bonus = Utils.randInt(25, 40 + sector * 8);
        CombatManager.scrapReward = (CombatManager.scrapReward ?? 0) + bonus;
        _enemyShip.hull = 0;
        _enemyShip.destroyed = true;
      }
      UI.notify('Finishing off the wreck for CC…', 'warn');
      return;
    }
    if (result.dockWreck) {
      // A derelict found on the MAP: dock with it, then WALK THROUGH it.
      _event = null;
      const sector = Save.getRun()?.sector ?? 1;
      _beginDocking(sector, {
        seconds: result.seconds ?? Ship.LOOT_SECONDS,
        rich: !!result.rich,
        // The mining barge sets this and nothing ever read it.
        hazard: !!result.hazard,
        title: 'DOCKING WITH THE DERELICT',
      });
      return;
    }
    if (result.searchDerelict) {
      _event = null;
      _noteBeaten();                                 // nobody left aboard her (update393)
      /* LOCK HIM UP BEFORE THE HOLD SCREEN OPENS. Doing it after would
         hand the player a loot screen and only then tell him the cell
         was taken by somebody else in the meantime. */
      if (result.capture) _lockUpCommander();
      // Used to be a single dice roll and a line of text. Now you
      // actually go aboard: two holds, a clock, and only so many cells.
      const sector = Save.getRun()?.sector ?? 1;
      _openWreckLoot(sector);
      return;
    }
    /* ── HIS HOLD, INSTEAD OF HIS HEAD (update70) ────────────
       Handled before `combat` below, because the trade is the door
       that does NOT end in a fight. */
    if (result.blackMarket) {
      _event = null;
      _openBlackMarket(result.blackMarket);
      return;
    }
    if (result.combat) {
      _event = null;
      /* ACCEPTING AND THEN SHOOTING IS A REAL ADVANTAGE, and it is
         paid for in karma above (`result.karma`), not here. `ambush`
         is passed into the fight rather than applied afterwards: the
         shields are raised inside `_startCombat`, so lowering them
         from out here would be a second opinion about the same
         bubble, applied a frame later. */
      _startCombat(result.combat === 'easy' ? 'normal' : result.combat, _nebulaCombat,
                   { ambush: !!result.ambush });
      return;
    }
    _pendingCombat = null;
    _event = null;
    STATE = 'map';
  }

  /** Enemy surrendered — take the tribute, let them limp away. */
  /* ── MOON RATS ────────────────────────────────────────────
     A heavily loaded hold is a place to hide, and a hold that smells
     of rations is a place worth hiding in. Both halves of the player's
     report are here: the fuller the hold the likelier they are, and
     food makes it likelier still.

     Deliberately a per-JUMP roll rather than a per-frame one: a jump
     is when the ship is open, and it is the one moment the player is
     already reading notifications. */
  const RAT_FILL_FLOOR   = 0.5;   // below half empty, nothing comes aboard
  const RAT_MAX_CHANCE   = 0.22;  // at a completely full hold
  const RAT_FOOD_BONUS   = 0.09;  // per ration pack aboard
  const RAT_FOOD_CAP     = 0.27;
  const RAT_MAX_ABOARD   = 4;

  /** The odds of picking up a stowaway on this jump. Exposed for tests. */
  function _ratChance(hold) {
    if (!hold || !hold.capacity) return 0;
    const fill = hold.usedCells() / hold.capacity;
    if (fill < RAT_FILL_FLOOR) return 0;
    let p = ((fill - RAT_FILL_FLOOR) / (1 - RAT_FILL_FLOOR)) * RAT_MAX_CHANCE;
    const food = hold.items.filter(it => it.def?.tag === 'food' && !it.damaged).length;
    if (food) p += Math.min(RAT_FOOD_CAP, food * RAT_FOOD_BONUS);
    /* A CAT ABOARD IS A DETERRENT, NOT A CURE (update45). It takes
       twelve points off the roll and cannot take it to zero: a hold
       packed to the roof is still a hold packed to the roof, and the
       cat's real job is what it does to the rats that DO get aboard. */
    if (typeof CAT_TUNING !== 'undefined' &&
        _playerShip?.crew?.some(c => c.isPet && !c.dead)) {
      p = Math.max(0, p - CAT_TUNING.RAT_SPAWN_CUT);
    }
    return Utils.clamp(p, 0, 0.6);
  }

  /* THEY COME ABOARD WHILE YOU LOOK AT HER (update383, jj 23.12: „ten szczur pierwszy powinien się pojawić w momencie, kiedy
     widzimy statek … zanim przyszedłem na statek, już było po akcji”): the jump only decides that there are stowaways
     (`run.stow`); they are put in the ducts when her decks are on the screen — in a fight, or on the map's ship view. The
     first pair of a new game waits for a quiet moment on the map, turns the view to her decks by itself, and Mei tells
     what is going on (ModuleTips, `hopper`) while the cat waits for the word. */
  const STOW = { on: true, VIEW: 1.2, TURN: 0.7, CAT_FED: 60 };
  let _stowT = 0;
  function _stowTick(dt) {
    if (!STOW.on) return false;
    const s = Save.getRun?.()?.stow, ship = _playerShip;
    if (!s || !ship) { _stowT = 0; return false; }
    const map = STATE === 'map' && !_event && !_storyCard && !_dossier && !_tree && !_eventResult;
    const fight = STATE === 'combat' && !s.first && !!_enemyShip && !_enemyShip.destroyed;
    if (!map && !fight) { _stowT = 0; return false; }
    _stowT += dt;
    if (map && _mapView !== 'ship') {
      if (s.first && _stowT >= STOW.TURN) { _mapView = 'ship'; _stowT = 0; }
      return false;
    }
    if (_stowT < STOW.VIEW) return false;
    _stowT = 0;
    Save.updateRun({ stow: null });
    const cat = ship.crew.find(c => c && c.isPet && c.alive);
    let rooms = ship.rooms.filter(r => r.system); if (!rooms.length) rooms = ship.rooms;
    if (!rooms.length) return false;
    if (cat && s.first) rooms = rooms.filter(r => r.id !== cat.roomId).sort((a, b) => Math.abs(a.cx - cat.x) - Math.abs(b.cx - cat.x));
    for (let i = 0; i < s.n; i++) {
      const room = s.first ? rooms[Math.min(rooms.length - 1, 1 + i * 2)] : rooms[(i + Utils.randInt(0, rooms.length)) % rooms.length];
      ship.addPest(new Pest({ kind: 'rat', roomId: room.id, level: s.first ? 1 : Utils.randInt(1, 3), x: room.cx + Utils.randFloat(-16, 16) }));
    }
    Audio.sfx.squeak?.();
    if (s.first) {
      if (cat) cat.hunger = Math.min(cat.hunger ?? 0, STOW.CAT_FED);          // hungry enough to go up: this is what she is for
      UI.notify(`Dust hoppers in the ducts \u2014 ${s.n} of them, out of the Aquarius seed crates. Mei warned you.`, 'alert');
      if (typeof ModuleTips !== 'undefined') ModuleTips.beginHunt?.(ship);
    } else UI.notify(s.n > 1 ? `Dust hoppers in the ducts — ${s.n} of them, came aboard with the cargo.`
                             : 'Something is hopping in the ducts. A dust hopper came aboard with the cargo.', 'alert');
    if (STATE === 'map') _saveShip();
    return true;
  }

  /** Roll for stowaways. Called once per real jump. */
  function _rollForRats() {
    const ship = _playerShip;
    const hold = ship?.cargo;
    if (!ship || !hold) return 0;

    /* NOT YET (update297, js/story.js): a new game meets the hoppers in their chapter, not before. */
    if (typeof Story !== 'undefined' && !Story.on('pests')) return 0;
    const aboard = ship.pests.filter(p => p.isRat && !p.dead).length;
    /* THEIR CHAPTER (update297): the crates came aboard with passengers — on the first jump, always. */
    {
      const ch = typeof Story !== 'undefined' ? Story.current() : null, run = Save.getRun?.();
      if (ch?.stowaways && run && !run.storyStowed) {
        Save.updateRun({ storyStowed: true });
        if (STOW.on) { Save.updateRun({ stow: { n: ch.stowaways, first: true } }); return ch.stowaways; }
        const rooms = ship.rooms.filter(r => r.system).length ? ship.rooms.filter(r => r.system) : ship.rooms;
        if (rooms.length) {
          for (let i = 0; i < ch.stowaways; i++) {
            const room = rooms[(i * 2 + 1) % rooms.length];
            ship.addPest(new Pest({ kind: 'rat', roomId: room.id, level: 1, x: room.cx + Utils.randFloat(-16, 16) }));
          }
          UI.notify(`Dust hoppers in the ducts \u2014 ${ch.stowaways} of them, out of the Aquarius seed crates. Mei warned you.`, 'alert');
          Audio.sfx.squeak?.();
          return ch.stowaways;
        }
      }
    }
    /* (A rat aboard used to spoil a ration here, once a jump, on a coin
       toss. Since update86 it EATS — all the time, one portion at a
       meal, and grows on it: Ship._ratLife. Two ways for a rat to take
       food would have been two answers to how much it costs you.) */

    if (aboard >= RAT_MAX_ABOARD || Save.getRun?.()?.stow) return 0;
    if (Math.random() >= _ratChance(hold)) return 0;

    const n = Math.min(Utils.randInt(1, 3), RAT_MAX_ABOARD - aboard);   // 1..2
    if (STOW.on) { Save.updateRun({ stow: { n } }); return n; }
    const rooms = ship.rooms.filter(r => r.system).length
                ? ship.rooms.filter(r => r.system) : ship.rooms;
    if (!rooms.length) return 0;
    /* STRAIGHT INTO THE DUCTS (update84). They used to be put on the
       deck as hostile crew; they are pests now, and a pest lives in
       the duct over a module. */
    for (let i = 0; i < n; i++) {
      const room = rooms[(i + Utils.randInt(0, rooms.length)) % rooms.length];
      ship.addPest(new Pest({
        kind: 'rat', roomId: room.id,
        level: Utils.randInt(1, 3),          // 1..2: stowaways, not the breeding stock of years
        x: room.cx + Utils.randFloat(-16, 16),
      }));
    }
    UI.notify(n > 1
      ? `Dust hoppers in the ducts — ${n} of them, came aboard with the cargo.`
      : 'Something is hopping in the ducts. A dust hopper came aboard with the cargo.',
      'alert');
    Audio.sfx.squeak?.();
    return n;
  }

  /* THE VIRUS CLOCK LEFT THIS FILE (update69).
   *
   * `_tickInfections()` stood here and ran once per won fight: it aged
   * every bite by one battle and every egg case by one battle. That is
   * why a man could only ever turn in the quiet after a victory, and
   * why the roster printed a number of FIGHTS that nothing on screen
   * explained. It is `Ship.infectionTick(dt)` now — seconds, ticking
   * whenever the hull is flying and stopped dead while she is docked,
   * because the hull's own update IS the contract.
   *
   * Deleted rather than left as a wrapper: three call sites that each
   * aged a disease by "one fight" are three ways of disagreeing with a
   * clock that already exists.
   */
  /**
   * Leaving a derelict, by ANY door — put the mode back.
   *
   * This used to be called from exactly one place (_endCombatPeacefully),
   * so retreating from a hulk left `_wreckMode` armed with the old
   * `_wreckLoot` grid still loaded. The next time you wiped an enemy
   * crew, the "the nest is dead, take the hold" check fired instead of
   * the derelict offer: it handed you the PREVIOUS wreck's hold for
   * free, skipped _onWin entirely (no CC, no weapon drop) and deleted a
   * live enemy ship mid-fight. It survived _onLose too, so it could
   * carry into a different contract.
   */
  function _clearWreckMode() {
    _wreckMode = false; _wreckLoot = null; _wreckLooted = false;
  }

  /* CAST OFF A HULK, NOT A JUMP (update289, autoplay: docked at a wreck with the He2 tank dry and too little knowledge
     to BOARD — the drive would not spin up, nobody could go across, and there was no way off her, ever). Letting go of
     the clamps is not a jump: R / CAST OFF puts us back on the chart at the same node, no spool, no He2, no commander
     needed — as leaving her searched hold always did. Nobody standing is left on her: RECALL them first. A man down
     over there is lost with her. */
  function _castOffWreck() {
    if (!_wreckMode || !_enemyShip) return false;
    const over = _enemyShip.crew.filter(c => c && c.isPlayer && c.alive && !c.isPet && !c._survivor);
    if (over.length || _boardingParty) {
      UI.notify(_boardingParty ? 'Our people are crossing — wait for them, then CAST OFF.'
                               : `${over.length === 1 ? over[0].name + ' is' : over.length + ' of ours are'} still over there — RECALL first, then CAST OFF.`, 'warn');
      return false;
    }
    _recoverBoarders({ aboardLost: 'left on the hulk when we cast off' });
    CombatManager.end(); _enemyShip = null;
    _playerShip.reactor.penalty = 0; _nebulaCombat = false;
    _clearWreckMode();
    UI.notify('Clamps off — we drift clear of the hulk. Her hold stays with her.', 'info');
    _leaveFight(); _beginFade(); Audio.playMusic('explore');
    _saveShip();
    return true;
  }

  /* HER CHARGES, FROM OUR CONSOLE (update351, jj 16.12: „jak statek wroga straci całą załogę i robimy przeszukanie,
     to załączamy sekwencję samodestrukcji u wroga i statek wybucha — trzeba dodać przycisk u nas w konsoli
     samodestrukcji"). Her hold searched, she is not wiped off the screen any more: she drifts there, crewless, and
     the console's last button is SELF-DESTRUCT [R]. Pressed, her own charges count down SCUTTLE_SECS and she goes —
     the fight is won as it always was when she broke up. Nobody of ours may be on her: RECALL them first. */
  const SCUTTLE_SECS = 6;
  function _armScuttle() {
    if (!_enemyShip || _enemyShip.destroyed) return;
    _enemyShip._scuttleReady = true; _enemyShip._scuttleT = null;
    UI.notify('Her hold is ours. SELF-DESTRUCT [R] in the console sets off her own charges.', 'info');
  }
  const _scuttleReady = () => !!(_enemyShip && !_enemyShip.destroyed && _enemyShip._scuttleReady);
  function _scuttleHulk() {
    if (!_scuttleReady() || _enemyShip._scuttleT != null) return false;
    const over = _enemyShip.crew.filter(c => c && c.isPlayer && c.alive && !c.isPet && !c._survivor);
    if (over.length || _boardingParty) {
      UI.notify(_boardingParty ? 'Our people are crossing — wait for them, then SELF-DESTRUCT.'
                               : `${over.length === 1 ? over[0].name + ' is' : over.length + ' of ours are'} still over there — RECALL first, then SELF-DESTRUCT.`, 'warn');
      return false;
    }
    _enemyShip._scuttleT = SCUTTLE_SECS;
    UI.notify(`Her self-destruct is running — ${SCUTTLE_SECS} seconds.`, 'alert');
    Audio.sfx.reactorCritical?.();
    return true;
  }
  /** The countdown, in the fight's update: a number over her each second, then she goes. */
  function _scuttleTick(dt) {
    const E = _enemyShip;
    if (!E || E.destroyed || E._scuttleT == null) return;
    const was = Math.ceil(E._scuttleT);
    E._scuttleT -= dt;
    const now = Math.ceil(Math.max(0, E._scuttleT));
    if (now < was && now > 0) {
      Particles.floatText(E.worldX + (E.width ?? 300) / 2, E.worldY + 40, `SELF-DESTRUCT ${now}`, '#ff2d44', 16);
      Audio.sfx.reactorWarn?.();
    }
    if (E._scuttleT <= 0) {
      E._scuttleT = null; E._scuttleReady = false;
      E.hull = 0; E.destroyed = true;
      UI.notify('She goes up in her own fire.', 'good');
    }
  }

  function _endCombatPeacefully() {
    _recoverBoarders();
    CombatManager.end();
    if (_enemyShip) Particles.floatText(
      _enemyShip.worldX + 150, _enemyShip.worldY + 80, 'SURRENDERED', '#1aff8c', 14);
    _enemyShip = null;
    _playerShip.reactor.penalty = 0;
    _nebulaCombat = false;
    // Nobody threw a punch — nobody learns to punch. (See combat.js.)
    _clearWreckMode();
    _leaveFight();
    Audio.playMusic('explore');
  }

  // ── CARGO / LOOT ──────────────────────────────────────────

  let _lootReturn = 'map';   // where to go when the loot screen closes

  /**
   * Open a container and use it. Returns { ok, message, consumed } —
   * `consumed:false` means the item survives with fewer units in it,
   * which is how a 10-dose medkit works.
   */
  function _unpackCargo(item) {
    const run = Save.getRun();
    const k   = item.def.kind;

    if (k === 'fuel') {
      /* THERE IS NO TANK ANY MORE (update39). He2 works exactly like
         warheads: the drive feeds straight out of the cells sitting in
         the hold. Pouring a canister into a counter was the last place
         a cargo item turned into an invisible number, and it meant you
         could jump with an empty hold. */
      return { ok: false, message: 'The drive feeds straight from these cells' };
    }

    if (k === 'missiles') {
      // Nothing to open — the launchers feed from the rack where it lies.
      return { ok: false, message: 'The launchers already feed from this rack' };
    }

    if (k === 'scan') {
      /* A SURVEY PROBE (update39). You arrive in a sector able to see
         the jump in front of you and a smudge one step past it; this
         is what buys you the rest of the map. One shot, and the sector
         you are IN is the one it resolves. */
      if (!_sectorMap) return { ok: false, message: 'Nothing to survey out here' };
      if (!_sectorMap.revealAll()) {
        return { ok: false, message: 'This sector is already surveyed' };
      }
      _saveShip();
      return { ok: true, consumed: true,
               message: `Probe away — Sector ${Save.getRun()?.sector ?? '?'} resolves` };
    }

    if (k === 'cure') {
      /* THE SERUM (update133): the man with the least time left gets it. */
      const sick = (_playerShip?.crew ?? [])
        .filter(c => c.isPlayer && !c.dead && c.virus)
        .sort((a, b) => (a.virusT ?? 0) - (b.virusT ?? 0))[0];
      if (!sick) return { ok: false, message: 'Nobody aboard carries the virus' };
      sick.cureVirus();
      return { ok: true, consumed: true, message: `${sick.name} is clean — the virus is out of him` };
    }

    if (k === 'heal') {
      /* ── MEDICINE CURES THE PLAGUE FIRST (update68) ──────────
       *
       * A dose only ever added hit points, and the player was right
       * that this is weak: "teraz dodają hp, co jest słabe — mamy do
       * tego jedzenie". Food and the medbay already put HP back. What
       * nothing aboard could do was clear the corpse plague, so a
       * carrier stayed a carrier for the rest of the run.
       *
       * So a dose does the thing only medicine can do, and falls back
       * to patching a wound when nobody is ill. The VIRUS is not on
       * this list on purpose — a void-spider bite is meant to be a
       * clock you cannot buy your way out of, and a station clinic is
       * still the only cure for it.
       */
      const sick = _playerShip?.crew
        .filter(c => c.isPlayer && !c.dead && c.infected && !c.virus)[0];
      if (sick) {
        sick.infected = false;
        sick._infT = 0;
        if (item.isStack) item.qty -= 1;
        const left0 = item.isStack ? item.qty : 0;
        return { ok: true, consumed: !item.isStack || left0 <= 0,
                 message: `${sick.name} is over the plague`
                        + (item.isStack ? ` — ${left0} dose(s) left` : '') };
      }

      // YOUR medkit, YOUR people (update42). Unfiltered, this picked
      // the most wounded body aboard — which after a boarding fight is
      // usually the enemy who is bleeding on your floor, or a rat.
      const hurt = _playerShip?.crew
        .filter(c => c.isPlayer && !c.dead && c.hp < c.maxHp)
        .sort((a, b) => a.hp - b.hp)[0];
      if (!hurt) return { ok: false, message: 'Nobody needs patching up or curing' };
      const dose = item.def.healPerDose ?? item.def.amount ?? 25;
      hurt.heal(dose);
      if (item.isStack) item.qty -= 1;
      const left = item.isStack ? item.qty : 0;
      return { ok: true, consumed: !item.isStack || left <= 0,
               message: `${hurt.name} patched up`
                      + (item.isStack ? ` — ${left} dose(s) left` : '') };
    }

    if (k === 'weapon') {
      const wk = item.meta;
      if (!wk || !_playerShip) return { ok: false, message: 'The crate is empty' };
      // A gun is either BOLTED ON or BOXED — never floating in an
      // abstract rack. Unboxing therefore means FITTING it, and that
      // needs a free weapon mount.
      const slot = _playerShip.freeBayFor(wk);          // a bay that takes it (update228)
      if (slot === -1) {
        return { ok: false,
                 message: `${_playerShip.noBayReason(wk)} It stays in its crate` };
      }
      if (!_playerShip.installWeapon(wk, slot)) {
        return { ok: false, message: 'That mount will not take it' };
      }
      // Take the crate out HERE, not only in the loot screen — any other
      // caller would otherwise fit the gun and leave the crate behind.
      _playerShip.cargo?.remove(item);
      const label = (typeof WEAPON_DEFS !== 'undefined' && WEAPON_DEFS[wk]?.label) || 'Gun';
      return { ok: true, consumed: true,
               message: `${label} unboxed and fitted to mount ${slot + 1}` };
    }
    return { ok: false, message: 'Nothing to open — sell it instead' };
  }

  /**
   * Keep the HUD's missile figure equal to what is actually in the racks.
   * Writes ONLY when the two disagree — Save.updateRun hits localStorage,
   * so this is safe to call every frame as a backstop.
   */
  function _syncAmmo() {
    if (!_playerShip?.cargo) return;
    const run = Save.getRun();
    if (!run) return;
    const real = _playerShip.missileCount();
    if (run.missiles !== real) Save.updateRun({ missiles: real });
  }

  /**
   * The same, for He2 (update39). `run.fuel` is a MIRROR of the cells
   * in the hold now, kept only so the HUD, the shop and old saves keep
   * working — never the source of truth.
   */
  function _syncFuel() {
    if (!_playerShip) return;
    const run = Save.getRun();
    if (!run) return;
    /* update191: the mirror follows the He2 TANK — what the drive burns */
    const real = (typeof Tanks !== 'undefined') ? Math.floor(Tanks.amount(_playerShip, 'he2') + 1e-9) : _playerShip.fuelCount();
    if (run.fuel !== real) Save.updateRun({ fuel: real });
  }

  /** He2 aboard right now. Falls back to the counter on a hull with no
   *  grid, so nothing can strand a ship that has no hold at all. */
  function _fuelAboard() {
    /* THE TANK, NOT THE HOLD (update191, jj: "gracz nie może tankować podczas
       podróży"): the drive burns what is in the He2 tank; the cells in the
       hold are cargo until a port or the base pours them in. */
    if (_playerShip && typeof Tanks !== 'undefined') return Math.floor(Tanks.amount(_playerShip, 'he2') + 1e-9);
    if (_playerShip?.cargo) return _playerShip.fuelCount();
    return Save.getRun()?.fuel ?? 0;
  }

  /**
   * Burn He2 out of the cells. Returns how much was actually drawn —
   * ask for one, get zero, and you did not jump.
   */
  function _burnFuel(n = 1) {
    if (_playerShip && typeof Tanks !== 'undefined') {     // update191: out of the tank
      const took = Math.round(Tanks.take(_playerShip, 'he2', n * Tanks.capMult(_playerShip, 'he2')));   // his INTELLIGENCE saves some (update320)
      _syncFuel();
      return took;
    }
    const hold = _playerShip?.cargo;
    if (!hold) {
      const run = Save.getRun();
      if (!run) return 0;
      const took = Math.min(n, run.fuel);
      Save.updateRun({ fuel: run.fuel - took });
      return took;
    }
    const took = hold.takeStack('fuel', n);
    _syncFuel();
    return took;
  }

  /**
   * Put He2 aboard, in cells. Reports what did NOT fit rather than
   * quietly inflating a counter — same contract as _addMissiles.
   */
  /** Straight into the He2 tank — only a ship alongside does this
   *  (update191: the beacon, a scavenger's tanks). */
  function _tankFuel(n) {
    if (!_playerShip || typeof Tanks === 'undefined') return _addFuel(n);
    const loaded = Math.round(Tanks.add(_playerShip, 'he2', n));
    _syncFuel();
    return { loaded, spilled: Math.max(0, n - loaded) };
  }

  /** Air in bottles, into the hold (update191) — litres; a port pours them in. */
  function _addAir(n) {
    const hold = _playerShip?.cargo;
    if (!hold) return { loaded: 0, spilled: n };
    const loaded = Math.floor(n) - (hold.addGas ? hold.addGas('air', n) : hold.addStack('air_med', n));
    return { loaded, spilled: n - loaded };
  }

  function _addFuel(n) {
    const hold = _playerShip?.cargo;
    if (!hold) {
      const run = Save.getRun();
      if (run) Save.updateRun({ fuel: run.fuel + n });
      return { loaded: n, spilled: 0 };
    }
    /* WHOLE CONTAINERS (update195, jj: "jeden mały to jeden mały"): the
       smallest that holds what is found, never topped up from another. */
    const loaded = Math.floor(n) - (hold.addGas ? hold.addGas('fuel', n) : hold.addStack('he2_med', n));
    _syncFuel();
    return { loaded, spilled: n - loaded };
  }

  /** One line for "+n He2, m left behind". Used by every fuel payout. */
  function _fuelGainMessage(r) {
    return r.spilled
      ? `+${_he2L(r.loaded)} L of He2 — ${_he2L(r.spilled)} L left behind, no room in the hold`
      : `+${_he2L(r.loaded)} L of He2 into the hold — the TANK lever fills her from it, free`;
  }

  /**
   * Put missiles aboard. The hold is a real constraint, so this reports
   * what did NOT fit instead of quietly inflating a counter.
   */
  function _addMissiles(n) {
    const hold = _playerShip?.cargo;
    if (!hold) {
      const run = Save.getRun();
      if (run) Save.updateRun({ missiles: run.missiles + n });
      return { loaded: n, spilled: 0 };
    }
    const left = hold.addStack('missile_rack', n);
    _syncAmmo();
    return { loaded: n - left, spilled: left };
  }

  /**
   * A gun you were GIVEN (a battlefield recovery) arrives in a locker,
   * exactly like a wreck's hold: you have to physically find room for it.
   * Queued rather than opened on the spot, because the fight is still
   * unwinding when the drop is rolled.
   */
  let _pendingLocker = null;
  let _queuedChip    = null;   // a boss chip with nowhere to go yet
  /* Have our boarders been pulled off the wreck this fight? Cleared
     where a fight begins, beside every other per-battle flag. */
  /* Has the enemy commander already sealed his ship this fight? One
     order per boarding action, cleared where every other per-battle
     flag is. */
  let _enemySealed = false;
  let _rescued       = null;   // what Re-Atum brought home last (update103)
  let _evacT         = 0;      // escape-pod countdown, seconds left
  let _evacSecs      = 0;      // what it started at, for the bar

  function _queueWeaponLocker(defKey) { _pendingLocker = defKey; }

  /**
   * A chip the hold could not take, shown as a one-cell locker beside
   * it. Same screen, same rules: he moves it across or he decides what
   * to drop for it. He cannot leave with it unresolved — the reward
   * has to end up somewhere the player chose.
   */
  function _openChipLocker(chipKey) {
    if (typeof LootScreen === 'undefined' || !_playerShip?.cargo) return;
    const probe  = new CargoItem(chipKey);
    const locker = new CargoGrid(Math.max(4, probe.w), Math.max(2, probe.h));
    locker.add(chipKey);
    const back = STATE === 'loot' ? 'map' : STATE;
    _lootReturn = back;
    LootScreen.openLoot(locker, _playerShip.cargo, { ..._armOpts(),
      title: 'REWARD — ANCIENT TABLET',
      subtitle: 'make room in the hold · a tablet is only mounted at base',
      leftLabel: 'NAGRODA',
      holdLabel: 'SHIP HOLD',
      takeAllLabel: 'TAKE IT',
      portType: 'general',
      onClose: ({ wreck }) => {
        // Still in the locker? He chose not to take it; say so plainly
        // rather than pretending it went somewhere.
        if (wreck?.items?.length) UI.notify('Tablet left behind.', 'warn');
        STATE = back; _beginFade(); _saveShip();
      },
    });
    STATE = 'loot'; _beginFade();
  }

  function _openWeaponLocker(defKey) {
    /* The fallback DELETED (update75). It read "no cargo system — fall
       back to the abstract rack", and the rack is gone. What is left of
       it is the one honest half: with no loot screen there is nothing
       to open, so box the gun straight into the hold and say where it
       went. */
    if (typeof LootScreen === 'undefined' || !_playerShip?.cargo) {
      if (_playerShip?.boxWeapon(defKey)) {
        UI.notify('Weapon recovered — boxed into the hold', 'good');
      } else {
        UI.notify('Weapon recovered, but the hold is full — left behind', 'warn');
      }
      return;
    }
    const crateKey = (typeof cargoCrateForWeapon === 'function')
      ? cargoCrateForWeapon(defKey) : 'gun_crate';
    const probe  = new CargoItem(crateKey);
    const locker = new CargoGrid(Math.max(3, probe.w), Math.max(3, probe.h));
    locker.add(crateKey, defKey);

    const wdef = (typeof WEAPON_DEFS !== 'undefined' && WEAPON_DEFS[defKey]) || {};
    const back = STATE === 'loot' ? 'map' : STATE;
    _lootReturn = back;
    LootScreen.openLoot(locker, _playerShip.cargo, { ..._armOpts(),
      title: 'SALVAGED WEAPON',
      subtitle: 'click to pick up, click to put down · R rotates · anything left in the '
              + 'locker stays on the wreck',
      leftLabel: 'PRIZE LOCKER',
      takeAllLabel: 'TAKE IT',
      doneLabel: 'DONE',
      intro: `${wdef.label ?? 'A gun'} recovered — find room for it.`,
      onUnpack: _unpackCargo,
      onClose: ({ wreck }) => {
        const left = wreck?.items?.length ?? 0;
        if (left) UI.notify('No room — the gun stays behind.', 'warn');
        STATE = back; _beginFade();
        _saveShip();
      },
    });
    STATE = 'loot'; _beginFade();
  }

  // ── DERELICTS: dock, board, search every compartment, strip the hold ──

  let _dockPending = null;   // { sector, seconds, rich, title }
  let _wreckMode   = false;  // the "enemy" is a derelict, not a fight
  let _wreckLoot   = null;   // its hold, generated up front
  /* Set by `_startWreckBoarding` before anything reads it — the value
     here is never the one used. Seeded from the constant anyway so a
     future reader that arrives early gets a sane clock rather than a
     zero, which would read as "out of time" the moment it was shown. */
  let _wreckSecs   = Ship.LOOT_SECONDS;
  let _wreckLooted = false;
  let _wreckBoardHint = false;   // the way out said once a hulk (update289)

  /** Step 1: line up on the hulk. */
  function _beginDocking(sector, opts = {}) {
    if (typeof DockingGame === 'undefined') {   // module missing — skip it
      _startWreckBoarding(sector, opts);
      return;
    }
    /* THE HULK IS THERE TO SEE (update234, przegląd dema 2: „dokowanie z wrakiem — ekran pusty, bez
       statków, starszy styl niż reszta"): she is built now, not after the clamps bite, and the manoeuvre
       is drawn over both hulls — the same wreck you then walk through. */
    let wreck = (typeof makeDerelict === 'function') ? makeDerelict(sector) : null;
    wreck = _dockSleeve(wreck, sector);       // level with our lock already: the one docked is the one boarded (update324)
    _dockPending = { sector, ...opts, wreck };
    DockingGame.open({ sector, title: opts.title || 'DOCKING MANOEUVRE', you: _playerShip, wreck });
    STATE = 'docking'; _beginFade();
  }

  function _updateDocking(dt) {
    const res = DockingGame.update(dt);
    if (!res) return;
    const pend = _dockPending || { sector: 1 };
    _dockPending = null;

    if (res === 'abort') {
      UI.notify('Broke off the approach.', 'warn');
      STATE = 'map'; _beginFade();
      return;
    }

    const out = DOCK_OUTCOMES[res] || DOCK_OUTCOMES.ok;
    if (out.hullDamage && _playerShip) {
      _playerShip.hull = Math.max(1, _playerShip.hull - out.hullDamage);
    }
    // Auto-dock burns He2 out of the cells like any other burn.
    if (out.fuel) _burnFuel(out.fuel);
    UI.notify(out.message, res === 'bad' || res === 'scraped' ? 'warn' : 'good');

    _startWreckBoarding(pend.sector, {
      ...pend,
      seconds: Math.max(Ship.LOOT_SECONDS_MIN, (pend.seconds ?? Ship.LOOT_SECONDS) + out.bonusSeconds),
    });
  }

  /**
   * Step 2: the derelict is a REAL ship you walk through. It has no guns
   * and no power, but it has a nest in it — so this reuses the whole
   * boarding stack (BOARD, melee, oxygen, RECALL) rather than inventing
   * a second one.
   */
  function _startWreckBoarding(sector, opts = {}) {
    /* NOBODY COMMANDS A WRECK (update90b). The last fight's commander was
       cleared only on a win; one that ran — or that we ran from — was
       still "the enemy" when the next wreck came up, and his badge hung
       over the hulk ("na wrakach jest nieraz ikona kapitana"). */
    _isoShut();                                            // a hulk is walked through from the side (update403)
    Commander?.setEnemy?.(null);
    _enemyShip = opts.wreck ?? makeDerelict(sector);     // the one you lined up on (update234)
    _enemyShip = _dockSleeve(_enemyShip, sector);         // still on the sleeve you docked with (update324)
    const nest = opts.nest ?? derelictNestKind();
    if (typeof Story === 'undefined' || Story.on('pests')) populateDerelict(_enemyShip, sector, nest);   // empty, before their chapter (update297)
    // Where our party comes aboard — and where a survivor is carried to (update90b).
    _enemyShip.dockRoomId = _wreckDockRoomId();
    _enemyShip.dockRoomIds = _wreckDockRoomIds();
    if (Math.random() < WRECK_SURVIVOR_SHARE) placeSurvivor(_enemyShip, _enemyShip.dockRoomId);
    _wreckMode   = true;
    _wreckLooted = false;
    _wreckBoardHint = false;
    _wreckSecs   = opts.seconds ?? Ship.LOOT_SECONDS;
    const lean = nest === 'rat';
    _wreckLoot   = makeWreckGrid(sector, opts.rich
      ? { cols: 5, rows: 4, tries: Utils.randInt(4, 7 + sector), lean } : { lean });

    _playerShip.resetShieldDebt();   // update97: our bubble as we brought it
    _playerShip.markCombatStart();
    _surrenderAsked  = true;    // nothing aboard to surrender
    _derelictOffered = true;    // we go straight to the hold, no dialog
    _boardingParty = null; _enemyParty = null;

    CombatManager.begin(_playerShip, _enemyShip, 'normal');
    CombatManager.scrapReward = 0;
    CombatManager.weaponDrop  = null;
    CombatManager.enemyEscapeActive = false;

    STATE = 'combat'; _beginFade();
    _combatTimer = 0; _combatFired = false;
    Audio.playMusic('explore');
    /* NO HEAD COUNT. The sacs are hidden until somebody walks into the
       room with them, so handing the player an exact number on the way
       in gave away the one thing the boarding action is FOR. And the
       air warning is gone with the coin flip that used to decide it —
       a derelict always has one unit of power, and it runs life
       support (see wreck.js makeDerelict).
       NOTHING IS BURNING EITHER (update39) — see wreck.js. */
    if (nest === 'rat') Audio.sfx.squeak?.();
    UI.notify(nest === 'rat'
      ? 'Docked. Her hull is cold and the ducts are squeaking — dust hoppers have had this one. '
        + 'Send a boarding party through every compartment.'
      : 'Docked. Her hull is cold and something is living in the ducts — '
        + 'send a boarding party through every compartment.', 'alert');
  }

  /* THE SLEEVE STAYS OUT (update324, jj 12.12 23:26: „grafika i okno wraku i dokowania powinno być te same — teraz
     dokowanie jedno, a następnie jest nowe okno, a powinno być to samo z rękawem już umieszczonym i przejście do wraku
     poprzez rękaw"): the pair of airlocks most nearly in line, ours and hers; she is brought level with ours (rebuilt
     DY lower or higher — nothing has happened aboard her yet), and `_sleeve` names the two. The party walks through it
     (`_makeParty`: no void, no lock to crack); the fight's frame draws it between the hulls over the docking's own sky. */
  function _dockSleeve(wreck, sector) {
    if (!_playerShip || !wreck) return wreck;
    const right = _playerShip.worldX < wreck.worldX;
    const ours = _sideLocks(_playerShip, right), hers = _sideLocks(wreck, !right);
    if (!ours.length || !hers.length) return wreck;
    let best = null;
    ours.forEach(X => hers.forEach(E => { const d = Math.abs(X.y - E.y) + Math.abs(X.x - E.x) * 0.01; if (!best || d < best.d) best = { X, E, d }; }));
    const dy = Math.round(best.X.y - best.E.y);
    if (Math.abs(dy) > 1 && typeof makeDerelict === 'function') {
      const i = wreck.doors.indexOf(best.E);
      const level = makeDerelict(sector, wreck.worldX, (wreck.worldY ?? 120) + dy, wreck.layoutKey);
      if (level.doors[i]) { wreck = level; best.E = level.doors[i]; }
    }
    wreck._sleeve = { ours: best.X, hers: best.E };
    return wreck;
  }
  /** The sleeve, between the two hulls (the docking's own drawing, at the fight's scale). */
  /* AS AT THE BASE, AND WALKED INSIDE (update333, jj 15.12: „jak robimy abordaż na wrak przez rękaw, to przechodzimy załogą
     w środku rękawu, nie na zewnątrz; rękaw ma być na statkach jak w bazie, nie w stylu warstwowo graficznym”): the base's
     tube at the base's size (JB.H 60 + 4 → 72 here, a man's height inside its windows), its floor on the decks' walk line;
     the party crossing is drawn IN it — the tube, the men, then the tube's frame over them (`drawSleeveFront`) — all under
     both hulls, whose skins close over its ends as before. */
  const SLEEVE_TH = 72;
  const SLEEVE_FLOOR = 0.70;                    // the tube picture's floor, from its top (jb_tube: row 112 of 160)
  function _sleeveFeet() {
    const s = _enemyShip?._sleeve;
    if (!s || !_playerShip) return null;
    const room = _playerShip.rooms.find(r => r.id === s.ours.roomA);
    const w = room && _playerShip.floorWalkY ? _playerShip.floorWalkY(room.floor) : null;
    return Number.isFinite(w) ? w : s.ours.y + 12;
  }
  function _drawSleeve(ctx) {
    const s = _wreckMode ? _enemyShip?._sleeve : null;
    if (!s || !_playerShip || typeof DockingGame === 'undefined' || !DockingGame.drawSleeve) return false;
    const a = s.ours, b = s.hers, dir = b.x > a.x ? 1 : -1;
    const feet = _sleeveFeet(), yc = feet - SLEEVE_FLOOR * SLEEVE_TH + SLEEVE_TH / 2;
    const x0 = a.x - dir * 4, x1 = b.x + dir * 4;
    DockingGame.drawSleeve(ctx, x0, yc, x1, yc, 1, false, SLEEVE_TH);
    /* whoever is crossing, inside it — and the tube's frame over them */
    const inTube = [_boardingParty, _enemyParty].filter(p => p && p.sleeve)
      .flatMap(p => p.members.filter(m => m.phase === 'fly' || m.phase === 'wait'));
    inTube.forEach(m => m.c.draw(ctx));
    if (DockingGame.drawSleeveFront) DockingGame.drawSleeveFront(ctx, x0, yc, x1, SLEEVE_TH);
    return true;
  }

  /** Step 3: every compartment searched — take the hold. */
  function _wreckCleared() {
    _wreckLooted = true;
    _recoverBoarders();
    CombatManager.end();
    const grid = _wreckLoot || makeWreckGrid(Save.getRun()?.sector ?? 1);
    _wreckLoot = null;
    if (_skipEmptyLoot(grid, 'Her hold is empty — nothing worth taking.', () => {
      _enemyShip = null; _wreckMode = false; _playerShip.reactor.penalty = 0; _leaveFight(); _beginFade(); _saveShip();
    })) return;
    LootScreen.openLoot(grid, _playerShip.cargo, { ..._armOpts(),
      title: 'THE HOLD',
      subtitle: 'every compartment searched · take what fits before she breaks up',
      leftLabel: 'DERELICT HOLD',
      timerLabel: 'HULL BREAKING UP',
      doneLabel: 'CAST OFF',
      seconds: _wreckSecs,
      intro: 'Hulk searched. The hold is yours.',
      onUnpack: _unpackCargo,
      onClose: () => {
        _enemyShip = null;
        _wreckMode = false;
        _playerShip.reactor.penalty = 0;
        _leaveFight(); _beginFade();
        _saveShip();
      },
    });
    STATE = 'loot'; _beginFade();
  }

  /** Look at (and tidy) your own hold between jumps. */
  /* ARM ▸ IN ANY HOLD OF OURS (update174): the screen gets the crew who
     can carry a sidearm; LootScreen hands the crate to the man picked
     (`CrewArms.armFromGrid`) and his old one goes back into the hold. */
  function _armOpts() {
    if (typeof CrewArms === 'undefined' || !_playerShip) return {};
    return { armCrew: () => (_playerShip?.crew ?? []).filter(c => c.isPlayer && !c.isPet && !c.dead &&
                                                               !c.isPrisoner && !c.isPassenger && !c.frozen) };
  }

  function _openHold() {
    if (!_playerShip?.cargo) { UI.notify('No cargo hold on this hull', 'warn'); return; }
    _lootReturn = STATE;
    LootScreen.openHold(_playerShip.cargo, { ..._armOpts(),
      escCloses: true,                           // jj: "cargo hold powinno wyjść na Esc" (update220)
      title: 'CARGO HOLD',
      subtitle: 'click to pick up, click again to put down · R rotates · SPLIT halves a stack',
      doneLabel: 'CLOSE',
      onUnpack: _unpackCargo,
      onClose:  () => { STATE = _lootReturn; _beginFade(); _saveShip(); },
    });
    STATE = 'loot'; _beginFade();
  }

  /**
   * Board a dead-but-intact hull and strip its hold.
   * opts.returnTo  — 'combat' (after a fight) or 'map' (a map event)
   * opts.seconds   — clock; opts.hazard shortens it; opts.rich fattens the hold
   */
  function _openWreckLoot(sector, opts = {}) {
    /* ── BOARD IT, OR BLOW IT (update105, jj 08.10) ──────────────
     * A crew wiped out leaves two doors: search her hold, or finish her
     * and send men out to the crates. ONE or the other — the search used
     * to be followed by the same crates once she was cast off. And the
     * search is USUALLY THE BETTER HAUL: she is intact, so her whole hold
     * is there (the medicine too, which mostly burns in a blast), her gun
     * is on its rack, and the derelict hold is a size larger than the
     * random lot. The price is the clock and the room in your own hold. */
    const her = _enemyShip && !_enemyShip.destroyed ? _enemyShip : null;
    const sizeUp = her ? 1 : 0;
    const base = { cols: Utils.clamp(3 + Math.floor(sector / 2), 3, 5) + sizeUp,
                   rows: Utils.clamp(3 + Math.floor(sector / 3), 3, 4) + sizeUp };
    let wreck;
    if (her) {
      /* HERS FIRST, then what else is lying about: her gun and her own
         hold are put in before the random lot, so they always fit. */
      her._searched = true;          // no crates after this: see _salvageWillSpawn
      wreck = new CargoGrid(base.cols, base.rows);
      const gun = CombatManager.weaponDrop;
      if (gun) {
        CombatManager.weaponDrop = null;
        const box = (typeof cargoCrateForWeapon === 'function') ? cargoCrateForWeapon(gun) : null;
        if (!box || !wreck.add(box, gun)) _queueWeaponLocker(gun);   // never lost
      }
      (her.cargo?.items ?? []).forEach(it => wreck.add(it.defKey, it.meta ?? null, it.qty ?? null));
      makeWreckGrid(sector, { ...base, tries: Utils.randIn(5, 8 + Math.floor(sector / 2)) })
        .items.forEach(it => wreck.add(it.defKey, it.meta ?? null, it.qty ?? null));
    } else {
      wreck = makeWreckGrid(sector, opts.rich
        ? { cols: 6, rows: 5, tries: Utils.randInt(8, 12 + sector) } : {});
    }
    // A wreck sometimes still has a gun in a crate — the old
    // "jackpot" roll, but now it has to physically fit in your hold.
    if (Math.random() < 0.22) {
      const wk = (typeof randomWeaponDrop === 'function') ? randomWeaponDrop(sector) : null;
      if (wk) wreck.add(cargoCrateForWeapon(wk), wk);
    }

    let intro = 'Salvage team aboard. Take what fits.';
    // The booby trap survives from the old event — it just costs you
    // time on the clock now instead of ending the scene.
    let seconds = opts.seconds ?? Ship.LOOT_SECONDS;
    if (Math.random() < 0.18) {
      const target = _playerShip?.crew.find(c => !c.dead);
      const dmg    = Utils.randInt(8, 18);
      if (target) {
        target.takeDamage(dmg, 'boarding');
        intro = `Booby trap! ${target.name} took ${dmg} — and you are on the clock.`;
        seconds = Math.min(seconds, 32);
      }
    }

    // Survivors still turn up, but they walk aboard before the hold
    // is opened, so this never competes with the salvage itself.
    if (Math.random() < 0.20 && _playerShip && _playerShip.crew.length < 8) {
      const c = new CrewMember({});
      _playerShip.addCrew(c);
      UI.notify(`Found a survivor in the wreck — ${c.name} joins your crew!`, 'good');
    }

    const back = opts.returnTo ?? 'combat';
    _lootReturn = back;
    if (_skipEmptyLoot(wreck, 'The derelict\'s hold is empty — nothing worth taking.', () => {
      if (back === 'combat' && _enemyShip) _armScuttle();
      STATE = back; _saveShip();
    })) return;
    LootScreen.openLoot(wreck, _playerShip.cargo, { ..._armOpts(),
      title: opts.title || 'BOARDING THE DERELICT',
      subtitle: 'click a crate, click a cell · R rotates · the clock is running',
      leftLabel: 'DERELICT HOLD',
      timerLabel: 'HULL BREAKING UP',
      doneLabel: back === 'combat' ? 'BACK TO THE CONSOLE' : 'CAST OFF',
      seconds, intro,
      onUnpack: _unpackCargo,
      onClose: () => {
        if (back === 'combat' && _enemyShip) _armScuttle();
        STATE = back; _beginFade();
        _saveShip();
      },
    });
    STATE = 'loot'; _beginFade();
  }

  /* NO WINDOW FOR NOTHING (update242, jj 17.11: „jak nic nie ma, to nie wyskakuje okno, że nic nie ma — szkoda czasu"):
     an empty hold is a line in the log and the scene carries on as if it had been closed. */
  function _skipEmptyLoot(grid, msg, after) {
    if (grid?.items?.length) return false;
    UI.notify(msg, 'info');
    after?.();
    return true;
  }

  function _updateLoot(dt) {
    if (typeof LootScreen === 'undefined') { STATE = _lootReturn || 'map'; return; }
    if (_lootReturn === 'combat' && CombatManager.salvage) _salvageLootTick(dt);
    if (STATE !== 'loot') return;
    LootScreen.update(dt);
  }

  // ── STATION ───────────────────────────────────────────────

  /**
   * Leaving a port is a STATE CHANGE, so it belongs in update, not in
   * draw — where it used to live, one frame's worth of luck away from
   * whether the save happened at all.
   */
  let _stationOpenPending = false;
  function _updateStation(dt) {
    if (_playerShip) _playerShip._tankLive = false;              // docked: the tanks are off the clock (update222)
    if (_stationOpenPending) {
      // the world only gets time once the film has finished — open now
      _stationOpenPending = false;
      if (_station) _openPort(true);
      return;
    }
    /* DOCKED, THE SHIP'S TROUBLES WAIT (update291, jj 3.12: „ogień, reaktor i szczury — jak dokujemy w stacjach, te akcje
       powinny być zawieszone; teraz grzeje mi się reaktor"): the hull runs under `_docked` — her core holds its heat, her
       fires neither spread nor die down, her rats sit still; they all go on where they stood when she casts off. */
    if (_playerShip) { _playerShip._docked = true; try { _playerShip.update(dt); } finally { _playerShip._docked = false; } }
    /* CASTING OFF (update205): nothing answers while she lifts off the pad;
       at the end of it the map */
    if (_portLeaving) {
      if (typeof Radio !== 'undefined') Radio.update(dt);
      if (typeof DockArt === 'undefined' || DockArt.departDone()) { _portLeaving = false; DockArt?.endSequence?.(); if (typeof Radio !== 'undefined') Radio.clear(); _leavePort(); }
      return;
    }
    const stEl = document.getElementById('station-screen');
    /* THE PROMENADE (update143). A port is walked, stall by stall; a
       stall's panel, while it is up, has the mouse — and closing it
       comes back here, not out to the map. Only DEPART leaves. */
    if (_portMode) {
      if (_customsCard && !(typeof JumpScene !== 'undefined' && JumpScene.active?.()) && (Input.mouse.leftPressed || Input.isPressed('Enter') || Input.isPressed('Escape'))) {
        _customsCard = null; Input.mouse.leftPressed = false; Audio.sfx.uiClick?.(); return;   // update366: read, then the port
      }
      if (_customsCard) return;
      if (stEl && stEl.classList.contains('visible')) return;
      if (_portDom) { _portDom = false; _saveShip(); Audio.playMusic('station'); }
      const a = PortView.update(dt);
      if (a?.act === 'stall') _openStall(a.key);
      else if (a?.act === 'depart') _castOff();
      else if (a?.act === 'hire') _hireAtBar(a.idx);
      else if (a?.act === 'back') PortView.closeBar();
      else if (a?.act === 'svc') _portService(a.key, a.n);
      else if (a?.act === 'modules') PortView.openPlans();          // the plans, a room of the yard (update151)
      else if (a?.act === 'plan') _portPlan(a);
      return;
    }
    if (stEl && !stEl.classList.contains('visible')) {
      /* SAVE ON THE WAY OUT.
       *
       * Everything bought at a port — a welded hull, a cured crewman, a
       * new module, a fitted gun — was applied to the LIVE objects and
       * nothing wrote them to the save. The CC, meanwhile, was spent
       * through Save.updateRun() immediately. So the money always stuck
       * and the goods never did: reload after visiting a science post
       * and the virus you paid 45 CC a head to cure was back, countdown
       * and all. That is the "cured it at the station, still infected in
       * the barracks" report. */
      _saveShip();
      STATE = 'map';
      Audio.playMusic('explore');
    }
  }

  /* ── THE PORT, STALL BY STALL (update143) ─────────────────── */
  let _portMode = false;      // this station is walked on the promenade
  let _portDom  = false;      // a stall's panel (the old station screen) is up

  /* SHE LANDS AT THE PORT AND TAKES OFF FROM IT (update205, jj 5.11: "jak
     wracamy do bazy lub zatrzymujemy się na stacji, statek powoli się obniża
     i wysuwają się pistony, następnie silniki się wyłączają; to samo, ale
     odwrotnie, przy starcie z bazy lub od stacji; rękaw podjeżdża lub
     odjeżdża"). The bay's own sequence (DockArt), on the berth at the
     station: ARRIVE once when she comes in from the lane — not when she only
     walks back up the gangway (_redock) — and DEPART before the map. */
  let _portLeaving = false;
  function _castOff() {
    if (_portLeaving) return;
    if (typeof DockArt !== 'undefined' && DockArt.depart && DockArt.PORT_SEQ?.on !== false) {
      DockArt.depart(); _portLeaving = true;
      if (typeof Radio !== 'undefined') Radio.queue(Radio.portLines(SHIP_CATALOG[_playerShip?.layoutKey]?.label ?? 'Ship'));      // the port lets her go (update390)
      Audio.sfx?.uiClick?.();
      return;
    }
    _leavePort();
  }

  function _openPort(arriving = false) {
    _portLeaving = false;
    _fighterHome();
    if (arriving && typeof DockArt !== 'undefined' && DockArt.PORT_SEQ?.on !== false) DockArt.arrive?.();
    else DockArt?.endSequence?.();
    if (typeof PortView === 'undefined') { UI.openStation(_station, _playerShip); return; }
    _portMode = true; _portDom = false;
    PortView.open(_station, _playerShip);
    Audio.playMusic('station');
    Audio.stinger('dock');            // the berth answers (update172)
  }

  /** What each stall opens. The quartermaster is a counter you drag
   *  crates off; the others are the station panel, cut down to their
   *  own trade, with a way back to the promenade. */
  /* Every stall is its own place since update147; the old panel is
     still the way to the gunsmith's mounts and the yard's module plans. */
  const STALL_PANELS = {
    guns:    { tabs: ['weapons'], title: 'GUNSMITH — MOUNTS' },
    modules: { tabs: ['modules'], title: 'DRYDOCK — MODULES' },
  };
  function _openStall(key) {
    if (!_station || !PortView.openStalls().includes(key)) return;
    if (key === 'qm') { _openCounter(); return; }
    if (key === 'broker') { _openBroker(); return; }
    if (key === 'guns') { _openGunsmith(); return; }
    if (key === 'bar')  { PortView.openBar(); return; }
    if (key === 'clinic' || key === 'drydock') { PortView.openRoom(key); return; }
    const p = STALL_PANELS[key];
    if (!p) return;
    _portDom = true;
    UI.openStation(_station, _playerShip, { ...p, back: true });
  }

  /** The quartermaster's counter: his crates on the left, your hold on
   *  the right; a crate that crosses is bought or sold on the spot. */
  function _openCounter() {
    if (!_playerShip?.cargo || typeof LootScreen === 'undefined') {
      UI.notify('Nothing to load his goods into.', 'warn'); return;
    }
    const hold = _playerShip.cargo, st = _station;
    _lootReturn = 'station';
    LootScreen.openLoot(st.counterGrid(), hold, { ..._armOpts(),
      title: 'QUARTERMASTER',
      subtitle: 'take a crate off his counter and put it in your hold to buy it · '
              + 'put one of yours on his counter to sell it back, at half',
      leftLabel: 'HIS COUNTER',
      holdLabel: 'YOUR HOLD',
      doneLabel: 'BACK',
      portType: st.type,
      priceOf: (it) => st.counterPrice(it),
      sellOf:  (it) => st.counterSellPrice(it),
      transfer: (it, qty, from, to) => st.transferAtCounter(it, qty, to === hold ? 'buy' : 'sell'),
      noSaleText: () => 'he does not deal in it — the BROKER buys everything else',
      bg: 'room_bg_port_qm',                                               // update368: its painted room, when GPT has drawn it
      leftPanel:  (ctx, R) => PortView.drawKeeper(ctx, 'qm', R),
      rightPanel: (ctx, R) => PortView.drawLedger(ctx, R),
      onUnpack: _unpackCargo,
      onClose: () => { STATE = 'station'; _beginFade(); _saveShip(); },
    });
    STATE = 'loot'; _beginFade();
  }

  /** The broker's counter (update144): empty when you walk up; put a
   *  crate of yours on it and it is sold at what this port pays. What
   *  is sold stays sold — he does not hand it back. */
  function _openBroker() {
    if (!_playerShip?.cargo || typeof LootScreen === 'undefined') {
      UI.notify('Nothing aboard to sell him.', 'warn'); return;
    }
    const hold = _playerShip.cargo, st = _station;
    _lootReturn = 'station';
    LootScreen.openLoot(st.brokerGrid(), hold, { ..._armOpts(),
      title: 'BROKER',
      subtitle: 'put a crate of yours on his counter and it is sold, at what this port pays · '
              + 'what is sold stays sold',
      leftLabel: 'HIS COUNTER',
      holdLabel: 'YOUR HOLD',
      doneLabel: 'BACK',
      portType: st.type,
      priceOf: () => null,
      sellOf:  (it) => st.brokerPrice(it),
      noSaleText: (it) => `not for sale — ${it.sellRefusal?.(st.type) ?? 'he will not touch it'}`,
      zeroSaleText: 'CONTRABAND — customs will take it, and fine you',
      transfer: (it, qty, from, to) => (to === hold
        ? { ok: false, message: 'Sold is sold — he will not part with it.' }
        : st.sellToBroker(it, qty)),
      bg: 'room_bg_port_broker',                                               // update368: its painted room, when GPT has drawn it
      leftPanel:  (ctx, R) => PortView.drawKeeper(ctx, 'broker', R),
      coach: () => (typeof Drill !== 'undefined' ? Drill.lootCoach('broker', _playerShip) : null),   // update367
      rightPanel: (ctx, R) => PortView.drawLedger(ctx, R),
      onUnpack: _unpackCargo,
      onClose: () => { STATE = 'station'; _beginFade(); _saveShip(); },
    });
    STATE = 'loot'; _beginFade();
  }

  /** The gunsmith's counter (update145): his guns in their crates; take
   *  one and it is yours, in your hold — UNBOX & FIT bolts it on. MOUNTS
   *  opens the bays panel, where a gun comes OFF a mount into the hold. */
  function _openGunsmith() {
    if (!_playerShip?.cargo || typeof LootScreen === 'undefined') {
      UI.notify('No hold to take a gun crate.', 'warn'); return;
    }
    const hold = _playerShip.cargo, st = _station;
    _lootReturn = 'station';
    LootScreen.openLoot(st.gunsmithGrid(), hold, { ..._armOpts(),
      title: 'GUNSMITH',
      subtitle: 'take a gun off his rack into your hold to buy it — UNBOX & FIT bolts it on, ARM ▸ hands a sidearm over · '
              + 'put a boxed gun of yours on his rack to sell it, at half',
      leftLabel: 'HIS RACK',
      holdLabel: 'YOUR HOLD',
      doneLabel: 'BACK',
      portType: st.type,
      priceOf: (it) => st.gunPrice(it),
      sellOf:  (it) => st.gunSellPrice(it),
      noSaleText: () => 'he deals in guns — the BROKER takes the rest',
      transfer: (it, qty, from, to) => st.transferAtGunsmith(it, to === hold ? 'buy' : 'sell'),
      bg: 'room_bg_port_guns',                                               // update368: its painted room, when GPT has drawn it
      leftPanel:  (ctx, R) => PortView.drawKeeper(ctx, 'guns', R),
      coach: () => (typeof Drill !== 'undefined' ? Drill.lootCoach('guns', _playerShip) : null),     // update367
      rightPanel: (ctx, R) => PortView.drawLedger(ctx, R),
      extraButtons: [{ label: 'MOUNTS ▶', fn: () => {
        if (typeof Blueprint !== 'undefined' && Blueprint.LOOK.on) { PortView.openGuns('guns'); return; }      // on the yard's drawing (update409)
        _portDom = true;
        UI.openStation(_station, _playerShip, { ...STALL_PANELS.guns, back: true });
      } }],
      onUnpack: _unpackCargo,
      onClose: () => { STATE = 'station'; _beginFade(); _saveShip(); },
    });
    STATE = 'loot'; _beginFade();
  }

  /** A service in the clinic or the drydock (update147): the station's
   *  own method — the one the old panel calls — and the save at once. */
  function _portService(key, n = 1) {
    const st = _station, sh = _playerShip, run = Save.getRun();
    const r = key === 'treat'      ? st.healCrew(sh, run)
            : key === 'quarantine' ? st.cureVirus(sh, run)
            : key === 'fumigate'   ? st.fumigate(sh, run)
            : key === 'weld'       ? st.buyHullRepair(n, sh)
            : key === 'tankAir'    ? st.refillTank(sh, 'air', run)     // the pump (update191)
            : key === 'tankHe2'    ? st.refillTank(sh, 'he2', run)
            : key === 'pour'       ? st.pourTanks(sh)
            : null;
    if (!r) return;
    UI.notify(r.message, r.ok ? 'good' : 'warn');
    if (r.ok) _saveShip();
  }

  /** THE PLANS (update151): an upgrade, the reactor, or a new module into
   *  the bay he clicked — the station's own methods, the receipt, the save. */
  function _portPlan(a) {
    const st = _station, sh = _playerShip, run = Save.getRun();
    if (!st || !sh || !run) return;
    let r = null, label = '';
    if (a.op === 'reactor') {
      r = st.buyReactorUpgrade(sh, run); label = 'Reactor +1';
    } else if (a.op === 'upgrade') {
      const room = sh.getRoomById(a.roomId), sys = room?.system;
      if (!sys) return;
      r = st.upgradeSystemAt(sh, run, sh.systems.indexOf(sys)); label = `${sys.label} +1`;
    } else if (a.op === 'fighterBuy' || a.op === 'fighterUp') {        // the hangar's fighter (update256)
      const room = sh.getRoomById(a.roomId), sys = room?.system;
      if (!sys) return;
      r = a.op === 'fighterBuy' ? st.buyFighter(sh, run, sh.systems.indexOf(sys)) : st.upgradeFighter(sh, run, sh.systems.indexOf(sys));
      label = a.op === 'fighterBuy' ? 'Fighter' : 'Fighter Mk +1';
    } else if (a.op === 'install') {
      const o = PortView.planOffers().find(q => q.key === a.offer);
      if (!o) return;
      r = o.kind === 'wpn' ? st.buyWeaponModuleAt(sh, run, a.roomId) : st.buyNewModuleAt(o.idx, sh, run, a.roomId);
      label = `${o.label} fitted`;
      if (r?.ok) PortView.planDone(a.roomId);
    }
    /* the guns' sheet (update409): off a mount into the hold, out of the hold onto one, sold, bought — what the old panel did, by the station's same methods */
    else if (a.op === 'gunOff') r = st.uninstallWeapon(sh, a.slot);
    else if (a.op === 'gunFit') r = st.installFromCargo(sh, a.it, a.slot);
    else if (a.op === 'gunSell') r = st.sellCargoWeapon(sh, run, a.it);
    else if (a.op === 'gunBuy') r = st.buyWeapon(a.idx, sh, run);
    if (!r) return;
    UI.notify(r.message, r.ok ? 'good' : 'warn');
    if (r.ok) { if (label) st._note?.(label, 1, -(r.cost ?? 0)); _saveShip(); }
  }

  /** SIGN ON at the bar (update146): the station's own hire, the save
   *  written at once — a hand signed on is aboard from this moment. */
  /* ── MEI (update184 → update296) ──────────────────────────────
   * She sold a rumour at every port's bar; in the book she keeps one café, the Moon Dust in Central Dome
   * (jj 3.12 18:23: „Mei tylko w bazę Central Dome"). The word with her is the base's now — Base.askMei, the
   * MESS — and a port's barman sends you home to her (PortView). */

  function _hireAtBar(idx) {
    const r = _station.buyCrew(idx, _playerShip, Save.getRun());
    UI.notify(r.message, r.ok ? 'good' : 'warn');
    if (r.ok) _saveShip();
  }

  function _leavePort() {
    _portMode = false; _portDom = false;
    PortView.close();
    _saveShip();
    STATE = 'map';
    _showShipAfterTakeOff();
    Audio.playMusic('explore');
  }

  /* AFTER THE TAKE-OFF, HER — NOT THE CHART (update214, jj 6.11: "po starcie widok statku,
     konsola itd.; mapę gracz otwiera przyciskiem"). Out of the base, a port or the prison she is
     in view; SHOW MAP [M] glows until he opens the chart. (The suites written before it stay on
     the chart — tests/harness.js turns DockArt.HOME_SEQ off.) */
  let _mapNudge = false;
  function _showShipAfterTakeOff() {
    if (typeof DockArt !== 'undefined' && DockArt.HOME_SEQ && DockArt.HOME_SEQ.on === false) return;
    _mapView = 'ship'; _jumpPrompt = false; _mapNudge = true;
  }

  function _drawStation(ctx) {
    if (_portMode && typeof PortView !== 'undefined' && PortView.isOpen()) {
      PortView.draw(ctx);
      if (_portLeaving) { if (typeof Radio !== 'undefined') Radio.draw(ctx, Renderer.getWidth(), Renderer.getHeight()); return; }      // update390
      if (typeof Drill !== 'undefined') {                                       // chapter 1's school port: what to do here (update366)
        if (PortView.view() === 'port') Drill.drawPortList(ctx, _playerShip);  // the list on the promenade only (update367)
        else if (PortView.view() === 'plans') Drill.drawPlansCoach(ctx, _playerShip, (_prevTime ?? 0) / 1000);   // and the drydock step by step
      }
      if (_customsCard) {                                                      // what customs took (update366)
        ctx.fillStyle = 'rgba(3,5,10,0.6)'; ctx.fillRect(0, 0, Renderer.getWidth(), Renderer.getHeight());
        const r = (typeof Drill !== 'undefined') ? Drill.drawNote(ctx, _customsCard, null, { x: 340, y: 280, w: 600, who: 'PORT CUSTOMS' }) : null;
        if (r) { ctx.fillStyle = '#8aa0b8'; ctx.font = '10px Share Tech Mono, monospace'; ctx.textAlign = 'center'; ctx.fillText('click to go on', r.x + r.w / 2, r.y + r.h + 16); ctx.textAlign = 'left'; }
      }
      return;
    }
    Renderer.drawBackground(0);
    Renderer.drawHUD({ playerShip: _playerShip });
    // Station DOM overlay is handled by UI.openStation; leaving it is
    // handled in _updateStation, where a state change belongs.
  }

  // ── OUTCOME ───────────────────────────────────────────────
  function _updateOutcome(dt) {
    _outcomeTimer += dt;
    // Enter or a click — see the note on the JUMP line above.
    if (_outcomeTimer > 1.0 && (Input.isPressed('Enter') ||
        Input.isPressed('NumpadEnter') || Input.mouse.leftPressed)) {
      // Straight back to the base — that's where the next contract is
      // fitted out, and where the player sees what survived.
      _playerShip = null; _enemyShip = null; _sectorMap = null;
      if (_sortDockLeft()) return;          // the hold after the report (update214)
      _openBase();
    }
  }

  function _drawOutcome(ctx) {
    Renderer.drawBackground(0);
    Renderer.drawOutcome(_outcomeType, _outcomeScrap, typeof RunTally !== 'undefined' ? RunTally.last() : null, _outcomeTimer);
  }

  /** Loud, readable failure. Beats a dead-looking menu every time. */
  function _drawFatal(ctx) {
    const W = Renderer.getWidth(), H = Renderer.getHeight();
    ctx.fillStyle = 'rgba(40,6,10,0.92)';
    ctx.fillRect(0, H / 2 - 70, W, 140);
    ctx.strokeStyle = '#ff2d44'; ctx.lineWidth = 2;
    ctx.strokeRect(0, H / 2 - 70, W, 140);
    ctx.fillStyle = '#ff2d44';
    ctx.font = '20px Orbitron, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SOMETHING IS MISSING', W / 2, H / 2 - 30);
    ctx.fillStyle = '#ffb0b8';
    ctx.font = '13px Share Tech Mono, monospace';
    const words = _fatal.split(' ');
    let line = '', y = H / 2;
    words.forEach(w => {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > W - 120 && line) { ctx.fillText(line, W / 2, y); y += 18; line = w; }
      else line = t;
    });
    if (line) ctx.fillText(line, W / 2, y);
    ctx.fillStyle = '#7a90a8';
    ctx.font = '11px Share Tech Mono, monospace';
    ctx.fillText('Press F12 → Console for details.', W / 2, H / 2 + 52);
  }

  // ── PAUSE ─────────────────────────────────────────────────
  /* THE CURTAIN CAME DOWN (update76).
   *
   * This used to paint the whole screen over at 70% and write PAUSED
   * across the middle in 48px — which is the right drawing for a pause
   * you cannot act in, and exactly the wrong one for a pause you are
   * MEANT to act in. You cannot give an order to a ship you cannot see.
   *
   * What is left says the same thing without standing in front of it:
   * a hairline frame round the play area and one line at the bottom,
   * clear of the crew roster, the orders panel and the power bar. */
  const PAUSE_BAR_H = 18;
  const PAUSE_TEXT  = 'PAUSED  \u00b7  orders still work  \u00b7  SPACE to resume';
  function _drawPause(ctx) {
    const W = Renderer.getWidth(), H = Renderer.getHeight();

    ctx.save();
    // A hairline round the play area: says "stopped" from the corner of
    // the eye without hiding a single pixel of the ship.
    ctx.strokeStyle = 'rgba(77,184,255,0.55)'; ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, W - 2, H - 2);

    /* BOTTOM RIGHT, and one string. It was two centred strings across
       the whole bottom edge, which ran into each other on screen
       ("PAUSEDorders still work") and sat on top of the weapon panel's
       AUTO button. Both of those are things the screenshot showed and
       nothing measured. The right-hand corner is the only part of this
       screen with nothing in it. */
    ctx.font = '11px Share Tech Mono, monospace';
    const w = ctx.measureText(PAUSE_TEXT).width + 20;
    const x = W - w - 12, y = H - PAUSE_BAR_H - 8;
    ctx.fillStyle = 'rgba(8,12,22,0.94)';
    ctx.beginPath(); ctx.roundRect(x, y, w, PAUSE_BAR_H, 4); ctx.fill();
    ctx.strokeStyle = '#4db8ff'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x, y, w, PAUSE_BAR_H, 4); ctx.stroke();
    ctx.fillStyle = '#4db8ff';
    ctx.textAlign = 'left';
    ctx.fillText(PAUSE_TEXT, x + 10, y + 12);
    ctx.restore();
  }

  // ── HOME BASE ─────────────────────────────────────────────

  function _openBase() {
    if (Save.hasActiveRun()) {
      // A contract is already in the air. Going back to the base means
      // writing that ship and crew off — say so plainly.
      UI.notify('A contract is still running — CONTINUE it, or launch a new one and write it off.', 'warn');
    }
    BaseScreen.open();
    STATE = 'base'; _beginFade();
    Audio.playMusic('base');                // the base's own playlist (update261)
  }

  function _updateBase(dt) {
    const action = BaseScreen.update(dt);
    if (action === 'launch') {
      const loadout = BaseScreen.consumeLaunch();
      if (loadout) _startContract(loadout);
    }
    /* THE CONTRACT STILL IN THE AIR (update57) — resumed from the base,
       which is the only screen that can tell you what is riding on it. */
    if (action === 'continue') _continueRun();
    if (action === 'mainMenu') { Audio.sfx.uiClick?.(); STATE = 'menu'; _beginFade(); Audio.stopMusic?.(); return; }
    if (action === 'pack') _openPackScreen();
    if (action === 'cpu')  _openCpuBoard(BaseScreen.consumeCpu());
    if (action === 'levelUp') {
      const c = Base.commanderById?.(BaseScreen.consumeLevelUp());
      if (c) _openPromo(c, 'base', true);          // update310: his path, owed or not
    }
  }

  /**
   * THE CPU BOARD — the same screen as the shelf, with a third grid.
   *
   * Nothing new was built for this. The board is a CargoGrid, the
   * chips are CargoItems, and moving one is the click-pick-up that
   * already moves a He2 drum, which is precisely why a chip cannot
   * end up both mounted and in storage: there is one item and it is
   * in one grid.
   *
   * Mounting is a BASE-ONLY act, by the spec — that is enforced by
   * where this door is, and by nothing else: no other screen ever
   * opens a board.
   */
  function _openCpuBoard(capId) {
    if (typeof LootScreen === 'undefined' || typeof Chips === 'undefined') {
      UI.notify('Cargo system not loaded', 'warn');
      return;
    }
    const cap = Base.commanderById?.(capId);
    if (!cap) { UI.notify('No such commander', 'warn'); return; }
    if (cap.away) { UI.notify(`${cap.name} is out on a contract.`, 'warn'); return; }

    /* THE BASE'S SHELF, NOT A COPY OF IT (update79). This used to call
       `Base.warehouseGrid()`, which hands back a freshly deserialised
       grid of freshly built items — a private twin of the shelf the
       base screen was already holding. Both twins got written back to
       the save, the base screen's last, and the chip the player had
       just mounted reappeared on the shelf while it also sat on the
       board. See BaseScreen.liveShelf. */
    const shelf = BaseScreen?.liveShelf?.() ?? Base.warehouseGrid?.();
    const board = Chips.board(cap);
    if (!shelf || !board) { UI.notify('Cargo system not loaded', 'warn'); return; }
    board.noRotate = true;          // spec §6.2 — never turn a chip on the board

    const wall = Chips.wallColumn(cap.karma ?? 50);
    _lootReturn = 'base';
    LootScreen.openLoot(shelf, board, {
      title: `DESTINY TABLETS — ${cap.name}`,
      subtitle: `Karma ${Math.round(cap.karma ?? 50)} · wall in column ${wall}`
              + ` · ${wall - 1} good / ${Chips.COLS - wall} evil`
              + ` · ${Chips.cellsFor(cap.level)}/25 cells open${Chips.cellsFor(cap.level) < 25 ? ` — one more at commander level ${Chips.cellsFor(cap.level) + 1}` : ''}`,
      leftLabel: 'BASE WAREHOUSE',
      holdLabel: 'TABLETS',
      portType: 'general',
      board: cap,                   // the screen draws the wall and the dead chips
      onSell: (it) => { const paid = it.value('general'); Base.earn(paid); return paid; },
      onClose: ({ hold }) => {
        Chips.commit(cap, hold);
        Base.saveCommander?.(cap);
        // Committed through the screen that OWNS the shelf, so the
        // save and the object the base is still holding are the same
        // story. Committing `shelf` directly here was half the bug:
        // it wrote the truth, and then the base overwrote it.
        if (BaseScreen?.commitPack) BaseScreen.commitPack();
        else Base.commitWarehouse?.(shelf);
        STATE = 'base'; _beginFade();
      },
    });
    STATE = 'loot'; _beginFade();
  }

  /**
   * The warehouse AND the packing screen — they are the same screen now.
   *
   * There used to be two: PACK HOLD (a throwaway grid built from the
   * fuel/missile counters) and OPEN WAREHOUSE (the salvage shelf). Two
   * views of what the player quite reasonably thought was one shelf, and
   * each needed its own reconciliation with the other. One store, one
   * screen: drag between the shelf and the hold, sell off the shelf, done.
   */
  function _openPackScreen() {
    if (typeof LootScreen === 'undefined' || typeof CargoGrid === 'undefined') {
      UI.notify('Cargo system not loaded', 'warn');
      return;
    }
    const { store, hold } = BaseScreen.packGrids();
    if (!store || !hold) { UI.notify('No hull selected', 'warn'); return; }
    _lootReturn = 'base';
    LootScreen.openLoot(store, hold, {
      title: 'WAREHOUSE',
      subtitle: 'click to pick up, click to put down · R rotates · SPLIT halves a stack · '
              + 'SELL banks CC on the spot',
      leftLabel: 'BASE WAREHOUSE',
      holdLabel: 'SHIP HOLD',
      takeAllLabel: 'LOAD ALL',
      doneLabel: 'DONE',
      portType: 'general',
      onSell: (it) => { const paid = it.value('general'); Base.earn(paid); return paid; },
      onUnpack: (it) => (it.def.kind === 'heal' || it.def.kind === 'cure'
        ? { ok: false, message: 'No patient to treat here — pack it for the next contract instead.' }
        : null),
      // No clock: packing before a launch is not a raid.
      onClose: () => { BaseScreen.commitPack?.(); STATE = 'base'; _beginFade(); },
    });
    STATE = 'loot'; _beginFade();
  }

  /** Launch a contract with the loadout the base handed us. */
  function _startContract(loadout) {
    _mottoGap = JUMP_MOTTO.MAX_GAP;          // a contract's first jump carries a motto (update294)
    Save.startRun();
    const mission = loadout.mission || MISSIONS.patrol;
    Save.updateRun({
      mission: mission.id,
      finalSector: mission.sectors,
      fuel: loadout.fuel,
      missiles: loadout.missiles,
      shipKey: loadout.ship.key,
    });
    /* ── THE JOBS TAKEN AT DISPATCH (update161) ── they replaced the side
       objectives: frozen copies, their crates already in the hold. */
    Save.updateRun({ jobs: (loadout.jobs ?? []).map(j => ({ ...j })) });
    /* THE CHAPTER FLOWN (update297, js/story.js): the run carries it; the map opens on its briefing. */
    _runStory = loadout.story ?? null;
    Save.updateRun({ story: _runStory });
    _storyCard = (_runStory && typeof Story !== 'undefined' && Story.chapterById(_runStory)) ? { ch: Story.chapterById(_runStory), t: 0 } : null;
    _storyFinishPending = false;
    _storyScene = null;
    const run = Save.getRun();
    _savedStations = null;
    BossManager.reset(mission.boss);

    /* THE COMMANDER TAKES THE CHAIR (update43). He is optional — a
       contract flies perfectly well without one. The record that goes
       into the run IS the record in the mess: one object, so his XP
       cannot end up half-written in two places. */
    _commander = null;
    if (typeof Commander !== 'undefined' && loadout.commanderId) {
      _commander = Base.commanderById?.(loadout.commanderId) ?? null;
      if (_commander) {
        _commander.away = true;
        /* HE LEAVES BASE WITH A FULL HEAD (update98). Knowledge is
           restored in port and at base; launch is the one door every
           contract goes out through. */
        Commander.refillKnowledge?.(_commander, 1);
        Base.saveCommander?.(_commander);
        Save.updateRun({ commanderId: _commander.id });
      }
    }
    Commander?.setActive?.(_commander);

    // Veteran hull keeps its upgrades; a fresh one is built from the layout
    _isoShut();
    _playerShip = loadout.ship.data
      ? Ship.deserialise(loadout.ship.data, true, Ship.stationFor(loadout.ship.data.layoutKey, true).x, Ship.stationFor(loadout.ship.data.layoutKey, true).y)
      : new Ship(loadout.ship.key, true, Ship.stationFor(loadout.ship.key, true).x, Ship.stationFor(loadout.ship.key, true).y);   // a shaped hull has her own place (update175)
    /* her FIRST flight: the core at ~70% (update208); a hull that has flown keeps what the player set */
    if (!loadout.ship.flown && !loadout.ship.data?.flown) _playerShip.easeFirstFlight?.(0.7);

    // The hold the player packed in the base travels with the ship.
    if (loadout.hold && _playerShip.cargo && typeof CargoGrid !== 'undefined') {
      _playerShip.cargo = _launchHold(_playerShip.cargo, CargoGrid.deserialise(loadout.hold));
      // The racks in the hold ARE the ammo, and the cells ARE the He2 —
      // the HUD figures just mirror them, so nothing needs unpacking.
      _syncAmmo();
      _syncFuel();
    }
    /* THE TANKS AT THE BASE (update191): the air topped up at home; the He2
       cells packed in the hold poured into the He2 tank — as much as it
       takes, the rest rides as cargo for a port. */
    if (typeof Tanks !== 'undefined') {
      // a new hull's tanks are dry until filled; a veteran keeps what was left in hers
      if (!loadout.ship.data?.tanks) _playerShip.tanks = { air: 0, he2: 0 };
      Tanks.ensure(_playerShip);
      /* NOTHING IS POURED IN AT THE GATE ANY MORE (update201, jj): she leaves
         with what the HANGAR put in her tanks; the bottles in the hold ride as
         cargo for a port. (With the gate open — the suites written before it —
         the old filling at the gate stands.) */
      if (typeof Base !== 'undefined' && Base.TANK_GATE && !Base.TANK_GATE.on) {
        Tanks.add(_playerShip, 'air', Tanks.capacity(_playerShip, 'air'));
        Tanks.pourHold(_playerShip);
      }
      _syncFuel();
    }

    /* Spare guns from the armoury: fit what the mounts allow, BOX the
       rest (update75). They used to go onto the weightless rack, which
       is why a player could carry six spare guns off the shelf and
       notice no difference in the hold. A gun he chose to bring now
       takes the cells it takes — and one that will not fit stays in
       the armoury rather than riding along invisibly. */
    (loadout.spareGuns ?? []).forEach(key => {
      const slot = _playerShip.freeBayFor(key);
      if (slot !== -1 && _playerShip.installWeapon(key, slot)) return;
      if (_playerShip.boxWeapon(key)) return;
      /* PUT BACK, not dropped. The crate already left the armoury shelf
         when she was loaded, so doing nothing here would destroy a gun
         the player owns — quietly, on the launch pad. */
      const back = Base.storeWeapon?.(key);
      UI.notify(`${WEAPON_DEFS[key]?.label ?? 'A spare gun'} would not fit in the hold — `
              + (back ? 'it is back on the armoury shelf.' : 'and the shelf is full too; it is lost.'),
              'warn');
    });

    if (loadout.crew && loadout.crew.length) {
      loadout.crew.forEach(cd => _playerShip.addCrew(CrewMember.deserialise(cd)));
    }
    /* A ROBOT IS NOT A CREW (update285, jj 1.12: „jak kupuję lotniskowiec i startuję, to od razu mam zakończenie gry"):
       the carrier comes with her robot (update257), the robot went out in the loadout, so the guild's green hands —
       sent only when nobody at all went — never came; and a ship crewed only by robots is a lost ship (update259) —
       the run ended on the first frame. The green hands come whenever no PERSON goes out. */
    if (!(loadout.crew ?? []).some(cd => cd && !cd.isRobot && !cd.isPet && !cd.isPassenger)) {
      // Nobody in the barracks — the guild sends green hands instead
      makeStartingCrew().forEach(c => _playerShip.addCrew(c));
      UI.notify('No veterans available — a fresh crew signed on.', 'info');
    }
    _playerShip.assignStations();
    /* THE POSTS THE PLAYER CHOSE IN THE LOADOUT (update113) — and they are
       the saved stations from the first jump, so RETURN sends everyone
       back to exactly where he was put. */
    if (loadout.posts && Object.keys(loadout.posts).length) {
      _playerShip.applyPosts(loadout.posts);
      // Keyed by each man's own id (a number or a string — whatever he carries),
      // which is what RETURN looks him up by.
      _savedStations = new Map(_playerShip.crew
        .filter(c => !c.isPet && loadout.posts[c.id] != null)
        .map(c => [c.id, loadout.posts[c.id]]));
    }
    /* AT THEIR POSTS FROM THE FIRST FRAME (update225, demo review 2: the hands spawned in the engine room, the gun
       room and the hold and walked to their posts — for those seconds nobody had the helm, and a first jump was
       refused "Nobody at the helm"). She leaves the base crewed, not boarding. */
    _playerShip.snapToStations();

    /* THE SHIP'S CAT COMES ABOARD (update45). After assignStations, so
       nothing tries to give it a post — it is a beast and beasts do not
       stand watches. */
    if (loadout.pet) {
      const cat = CrewMember.deserialise(loadout.pet);
      // Every contract, she comes aboard hungry (update91) — see CAT_TUNING.
      cat.hunger = Math.min(cat.hunger ?? 100, CAT_TUNING.START_HUNGER);
      _playerShip.addCrew(cat);
      UI.notify(`${cat.name} is aboard.`, 'good');
    }

    /* THE PASSENGERS GO TO THE BRIDGE (update162). After the posts and the cat,
       so nothing hands them a station; on the bridge, out of the pilot's way. */
    (loadout.jobs ?? []).filter(j => j.kind === 'vip').forEach(j => _boardPassenger(j));
    /* …AND THE CONVICTS INTO THE SLABS (update163). */
    (loadout.jobs ?? []).filter(j => j.kind === 'convict').forEach(j => _boardConvicts(j));

    // The commander's max-HP bonus is a stored number, so it is seated
    // once here rather than recomputed in every frame that reads hp.
    Commander?.reseatMaxHp?.(_playerShip.crew);

    _sosNode = null;   // node ids repeat per sector — clear the beacon lock
    _sectorMap = new SectorMap(run.sector, run.seed,
      run.sector > 1 ? (run.lane ?? SectorMap.MID_LANE) : (run.lane ?? null), mission.sectors,
      !!mission.boss);
    _revealJobRoutes();
    _saveShip();
    STATE = 'map'; _beginFade();
    _showShipAfterTakeOff();
    Audio.playMusic('explore');
    {
      const ch = (_runStory && typeof Story !== 'undefined') ? Story.chapterById(_runStory) : null;   // a chapter by its name (update297)
      UI.notify(`${ch ? `${Story.kick ? Story.kick(ch) : `CH.${ch.n}`} \u00B7 ${ch.title}` : mission.label} — ${mission.sectors} sector${mission.sectors === 1 ? '' : 's'}. Good hunting.`, 'good');
    }
    _storyRecord();                                  // chapter 7: Mei's seal (update301)
    _storyPurse();                                   // Act II chapter 1: Harold's fee (update311)
  }
  /* HAROLD PAYS THE FIRST FEE (update311, Act II chapter 1 `purse`): into the contract's purse, once a run */
  function _storyPurse() {
    const ch = typeof Story !== 'undefined' ? Story.current() : null;
    const run = Save.getRun?.();
    if (!(ch?.purse > 0) || !run || run.storyPurse) return 0;
    Save.updateRun({ scrap: (run.scrap ?? 0) + ch.purse, storyPurse: true });
    UI.notify(`${Story.giverName(ch.giver)}: \u201C${ch.purse} CC in your purse \u2014 the first fee is mine. Spend it at a bar.\u201D`, 'good');
    return ch.purse;
  }

  /** Contract complete and docked: bank the ship, the survivors and
   *  whatever is left in the hold. This is the ONLY way anything gets
   *  back into the base. */
  /**
   * THE EGG CASE FLIES AGAIN (update89 fix). The yard will not take a
   * case off the hull (see `yardRefuses` in _dockAtBase), so it rides
   * home in the ship's own hold — and the launch then REPLACED that
   * hold with the one packed at the base, and the case was gone: "puzniej
   * znika". What the hull kept aboard goes into the packed hold first;
   * a crate it pushes out goes back onto the warehouse shelf, and the
   * player is told. Nothing is lost either way.
   */
  function _launchHold(oldHold, packed) {
    const kept = (oldHold?.items ?? []).filter(it => it?.def?.tag === 'egg');
    if (!kept.length) return packed;
    // Room for it as packed: the player's arrangement stays as it is.
    const placed = kept.filter(it => packed.autoPlace(it));
    if (placed.length === kept.length) {
      UI.notify('The egg case is still in the hold.', 'warn');
      return packed;
    }
    placed.forEach(it => packed.remove(it));
    const fresh = new CargoGrid(packed.cols, packed.rows);
    const shelf = Base.storeGrid?.() ?? null;
    let shelved = 0;
    kept.forEach(it => fresh.autoPlace(it));
    packed.items.forEach(it => {
      if (fresh.autoPlace(it)) return;
      if (shelf?.autoPlace(it)) shelved++;
    });
    if (shelf && shelved) Base.commitWarehouse?.(shelf);
    UI.notify(`The egg case is still in the hold${shelved
      ? ` — ${shelved} crate(s) went back on the shelf to make room` : ''}.`, 'warn');
    return fresh;
  }

  let _dockLeft = null;         // what the shelf could not take, waiting for the report to close (update214)
  /** The sorting screen for what came home and found no shelf (update214) — after the report;
   *  false when there is nothing to sort. */
  function _sortDockLeft() {
    const L = _dockLeft; _dockLeft = null;
    if (!L || !L.grid.items.length || typeof LootScreen === 'undefined') return false;
    const shelf = Base.warehouseGrid?.() ?? L.shelf;
    _lootReturn = 'base';
    LootScreen.openLoot(shelf, L.grid, {
      title: 'HOME — WHAT COMES OFF THE SHIP?',
      subtitle: 'the shelf is full · move what you want to keep, sell or dump the rest',
      leftLabel: 'BASE WAREHOUSE',
      holdLabel: 'STILL IN THE HOLD',
      takeAllLabel: 'UNLOAD ALL',
      portType: 'general',
      sellRestOnDone: true,
      onSell: (it) => { const paid = it.value('general'); Base.earn(paid); return paid; },
      onClose: () => { Base.commitWarehouse?.(shelf); _openBase(); },
    });
    STATE = 'loot'; _beginFade();
    return true;
  }

  function _dockAtBase(ccEarned, andThen = null) {
    // ONE SHELF. Everything in the hold — canisters, racks, gun crates,
    // medkits, relics — goes back onto the same warehouse grid it was
    // packed out of, exactly as it is. Nothing is unpacked into a counter.
    let stashedCount = 0;
    const hold = _playerShip?.cargo;
    const shelf = Base.warehouseGrid?.();
    /* ── A BAG WITH SOMEBODY IN IT IS NOT CARGO (update68) ────
     *
     * This loop moved EVERYTHING off the ship and onto the warehouse
     * shelf — bodies included — and it runs BEFORE `returnFromRun`,
     * which is where the bounty office and the burial live. So by the
     * time anybody looked for a bag on the hull there was none: the
     * dead man was on a shelf between the missiles and the ore, no
     * burial, no karma, no bounty, and the player's own crewman sat in
     * his warehouse for the rest of the game.
     *
     * Bodies stay ON the hull through docking. `returnFromRun` takes
     * them off, pays for them, buries them and clears them — one
     * place, exactly as designed.
     */
    const isBody = (it) => it?.def?.tag === 'body';
    /* ── AND THE YARD WILL NOT TOUCH AN EGG CASE (update69) ────
     *
     * The player's rule, and it is the right one: "jajka nie mozna
     * wyjac z ladowni i ze statku w bazie, nie mozna rowniez go tam
     * sprzedac, jedynie jajko mozna sprzedac w porcie". Nobody at a
     * home dock signs for a sealed case with something alive in it —
     * the science posts out in the sectors do, and ask no questions.
     *
     * So it never leaves the hull here: not onto the shelf, not
     * through the till, not by accident in the SELL THE REST sweep. It
     * rides home in the hold and it is still ticking on the next
     * contract, which is exactly the decision the player is meant to
     * be making about it.
     */
    const isEgg = (it) => it?.def?.tag === 'egg';
    const yardRefuses = (it) => isBody(it) || isEgg(it);
    if (hold?.items?.length && shelf) {
      for (const it of [...hold.items]) {
        if (yardRefuses(it)) continue;
        if (!shelf.autoPlace(it)) continue;
        hold.remove(it);
        stashedCount++;
      }
    }
    if (shelf) Base.commitWarehouse(shelf);

    /* ── WHAT WOULD NOT FIT IS THE PLAYER'S DECISION (update48) ──
     *
     * This used to read:
     *     else { cargoCC += it.value('general'); spilled++; }
     *     hold.clear();
     * — the base bought the overflow at scrap value whether you liked
     * it or not, and the crate you had crossed two sectors for was
     * gone before the outcome screen came up. The player's report is
     * exactly that: "items must not just disappear; the player always
     * gets to choose what to keep and what to throw out."
     *
     * So the shelf and the hold go up side by side and the run does
     * not close until he has said what happens to the rest. He can
     * still sell it — the DONE button says so in CC, out loud — but
     * nothing is sold behind his back.
     */
    /* …and the sorting screen must not offer to SELL them either. What
       is left in the hold that is not a body is what the player has to
       decide about. */
    const holdHasGoods = !!hold?.items?.some(it => !yardRefuses(it));
    /* THE REPORT FIRST, THE HOLD AFTER (update214, jj: "lądowanie → okno końca misji → ładownia,
       gdy brakuje miejsca"). With the home landing on, what the shelf could not take comes off the
       hull into a crate grid of its own (`_dockLeft`) — the hull is banked clean, the contract's
       window comes up, and the sorting screen after it, on that grid. Nothing is sold behind his
       back: DONE still says so in CC. */
    if (holdHasGoods && shelf && typeof LootScreen !== 'undefined' && typeof DockArt !== 'undefined' && DockArt.HOME_SEQ?.on === true) {
      const left = new CargoGrid(hold.cols, hold.rows);
      for (const it of [...hold.items]) {
        if (yardRefuses(it)) continue;
        if (left.place(it, it.x, it.y) || left.autoPlace(it)) hold.remove(it);
      }
      _dockLeft = left.items.length ? { grid: left, shelf } : null;
      return _finishDocking(ccEarned, stashedCount, andThen);
    }
    if (holdHasGoods && typeof LootScreen !== 'undefined' && shelf) {
      _lootReturn = 'outcome';
      LootScreen.openLoot(shelf, hold, {
        title: 'DOCKED — WHAT COMES OFF THE SHIP?',
        subtitle: 'the shelf is full · move what you want to keep, sell or dump the rest',
        leftLabel: 'BASE WAREHOUSE',
        holdLabel: 'STILL IN THE HOLD',
        takeAllLabel: 'UNLOAD ALL',
        portType: 'general',
        sellRestOnDone: true,
        /* The one thing this screen may not do with an egg case is take
           it off the ship — see `yardRefuses` above. The screen asks
           before it sells and before it shelves. */
        locked: yardRefuses,
        lockedWhy: 'the yard will not sign for that — a port might',
        onSell: (it) => { const paid = it.value('general'); Base.earn(paid); return paid; },
        onClose: () => {
          Base.commitWarehouse?.(Base.warehouseGrid ? shelf : null);
          _finishDocking(ccEarned, stashedCount, andThen);
        },
      });
      STATE = 'loot'; _beginFade();
      return null;
    }

    return _finishDocking(ccEarned, stashedCount, andThen);
  }

  /* ══ WHO IS LET GO (update106) ════════════════════════════════
   * A full barracks at the dock. One row per hand — those at the base and
   * those coming home — and the player marks exactly as many as there are
   * bunks short. Nothing is decided for him; DOCK stays dark until the
   * count is right. Dismissed men at the base leave the barracks, men
   * coming home are let off at the dock; nobody else is touched. */
  let _dismiss = null;          // { need, rows: [{ who, home, pick }], resume }
  let _dismissPicked = false;

  function _openDismiss(need, back, resume) {
    const rows = [
      ...Base.crew().map(rec => ({ who: rec, home: true, pick: false })),
      ...back.map(c => ({ who: c, home: false, pick: false })),
    ];
    // Where docking was when it stopped to ask; the hold screen is closed by now.
    _dismiss = { need, rows, resume, back: STATE === 'loot' ? 'map' : STATE };
    STATE = 'dismiss'; _beginFade?.();
  }

  function _dismissRects() {
    const W = Renderer.getWidth(), H = Renderer.getHeight();
    const n = _dismiss?.rows.length ?? 0;
    const perCol = Math.max(1, Math.ceil(n / 2));
    const rowH = Math.min(30, Math.floor(420 / perCol));
    const PW = 760, PH = Math.min(H - 40, 104 + perCol * rowH + 84);
    const px = W / 2 - PW / 2, py = H / 2 - PH / 2;
    const colW = (PW - 60) / 2;
    return {
      panel: { x: px, y: py, w: PW, h: PH },
      rows: (_dismiss?.rows ?? []).map((r, i) => ({
        i, x: px + 24 + Math.floor(i / perCol) * (colW + 12), y: py + 104 + (i % perCol) * rowH,
        w: colW, h: rowH - 4,
      })),
      ok: { x: px + PW / 2 - 130, y: py + PH - 56, w: 260, h: 36 },
    };
  }

  function _dismissCount() { return (_dismiss?.rows ?? []).filter(r => r.pick).length; }

  function _updateDismiss() {
    if (!_dismiss) { STATE = 'map'; return; }
    const R = _dismissRects();
    const ready = _dismissCount() === _dismiss.need;
    if (Input.mouse.leftPressed) {
      const hit = R.rows.find(z => Utils.pointInRect(Input.mouse.x, Input.mouse.y, z.x, z.y, z.w, z.h));
      if (hit) {
        const row = _dismiss.rows[hit.i];
        if (row.pick || _dismissCount() < _dismiss.need) { row.pick = !row.pick; Audio.sfx.uiClick?.(); }
        else UI.notify(`Only ${_dismiss.need} have to go — unmark somebody first.`, 'warn');
        return;
      }
      if (ready && Utils.pointInRect(Input.mouse.x, Input.mouse.y, R.ok.x, R.ok.y, R.ok.w, R.ok.h)) {
        _applyDismiss(); return;
      }
    }
    if (ready && Input.isPressed('Enter')) _applyDismiss();
  }

  function _applyDismiss() {
    const d = _dismiss;
    if (!d || _dismissCount() !== d.need) return;
    const gone = d.rows.filter(r => r.pick);
    gone.forEach(r => {
      if (r.home) Base.removeCrew(r.who.id);
      else if (_playerShip) _playerShip.crew = _playerShip.crew.filter(c => c !== r.who);
    });
    _dismiss = null;
    STATE = d.back;                 // docking carries on from there (and sets its own end)
    UI.notify(`Dismissed: ${gone.map(r => r.who.name).join(', ')}.`, 'warn');
    d.resume?.();
  }

  function _drawDismiss(ctx) {
    Renderer.drawBackground(0);
    if (!_dismiss) return;
    const R = _dismissRects(), P = R.panel;
    const picked = _dismissCount(), need = _dismiss.need;
    ctx.fillStyle = 'rgba(13,17,32,0.96)';
    ctx.beginPath(); ctx.roundRect(P.x, P.y, P.w, P.h, 8); ctx.fill();
    ctx.strokeStyle = '#ff7c20'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(P.x, P.y, P.w, P.h, 8); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff7c20'; ctx.font = '16px Orbitron, monospace';
    ctx.fillText('BARRACKS FULL', P.x + P.w / 2, P.y + 34);
    ctx.fillStyle = '#c8d8f0'; ctx.font = '12px Share Tech Mono, monospace';
    const home = _dismiss.rows.filter(r => r.home).length;
    ctx.fillText(`${Base.barracksCap()} bunks · ${home} at the base · ${_dismiss.rows.length - home} coming home`,
                 P.x + P.w / 2, P.y + 58);
    ctx.fillStyle = picked === need ? '#1aff8c' : '#ffd700';
    ctx.fillText(`Choose ${need} to dismiss — ${picked}/${need} marked`, P.x + P.w / 2, P.y + 80);
    ctx.textAlign = 'left';
    R.rows.forEach(z => {
      const row = _dismiss.rows[z.i], c = row.who;
      const hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, z.x, z.y, z.w, z.h);
      ctx.fillStyle = row.pick ? 'rgba(255,45,68,0.18)' : hot ? 'rgba(26,140,255,0.12)' : 'rgba(20,30,50,0.9)';
      ctx.beginPath(); ctx.roundRect(z.x, z.y, z.w, z.h, 3); ctx.fill();
      ctx.strokeStyle = row.pick ? '#ff5566' : '#1e2d4a'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(z.x, z.y, z.w, z.h, 3); ctx.stroke();
      const cy = z.y + z.h / 2 + 4;
      ctx.strokeStyle = row.pick ? '#ff5566' : '#4a6080';
      ctx.strokeRect(z.x + 8, z.y + z.h / 2 - 6, 12, 12);
      if (row.pick) { ctx.fillStyle = '#ff5566'; ctx.fillRect(z.x + 11, z.y + z.h / 2 - 3, 6, 6); }
      /* THE ONE CREW CARD (update112) — the man you are about to let go
         looks exactly as he does in the barracks and on the roster. */
      Renderer.drawCrewCard(ctx, c, z.x + 26, z.y, 'S', {
        w: z.w - 26 - 92, h: z.h,
        frameCol: row.pick ? '#ff5566' : null, fill: row.pick ? 'rgba(255,45,68,0.14)' : null, skillStrip: true,
      });
      ctx.textAlign = 'right';
      ctx.fillStyle = row.home ? '#4db8ff' : '#1aff8c';
      ctx.fillText(row.home ? 'AT BASE' : 'COMING HOME', z.x + z.w - 8, cy);
      ctx.textAlign = 'left';
    });
    const ok = R.ok, ready = picked === need;
    ctx.fillStyle = ready ? 'rgba(255,45,68,0.2)' : 'rgba(13,17,32,0.9)';
    ctx.beginPath(); ctx.roundRect(ok.x, ok.y, ok.w, ok.h, 5); ctx.fill();
    ctx.strokeStyle = ready ? '#ff5566' : '#3a4560'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(ok.x, ok.y, ok.w, ok.h, 5); ctx.stroke();
    ctx.fillStyle = ready ? '#ffd7d7' : '#3a4560';
    ctx.font = '13px Share Tech Mono, monospace'; ctx.textAlign = 'center';
    ctx.fillText(`DISMISS ${need} & DOCK [ENTER]`, ok.x + ok.w / 2, ok.y + 23);
    ctx.textAlign = 'left';
  }

  /** The rest of docking, once the hold is empty one way or another. */
  function _finishDocking(ccEarned, stashedCount, andThen) {
    /* MORE HANDS THAN BUNKS: THE PLAYER CHOOSES WHO GOES (update106, jj).
       The barracks used to take whoever came first and turn the rest away
       — people vanished at the dock without the player knowing who. Now,
       before anything is banked, a screen asks which of them (home or
       coming back) are let go; the rest come in. */
    if (!_dismissPicked) {
      const back = (_playerShip?.crew ?? []).filter(c => c && c.isPlayer && !c.dead && !c.isPet && !c.isPassenger);
      const over = Base.crew().length + back.length - Base.barracksCap();
      if (over > 0) {
        _openDismiss(over, back, () => {
          _dismissPicked = true;
          try { _finishDocking(ccEarned, stashedCount, andThen); } finally { _dismissPicked = false; }
        });
        return null;
      }
    }
    const run = Save.getRun();
    const shipKey = run?.shipKey || _playerShip?.layoutKey || 'scout';


    /* THE ANIMAL GOES BACK IN ITS PEN, hungry or not. It is NOT part of
       the crew roster below — `c.isPlayer && !c.dead` would put a cat in
       the barracks as a hireable hand. */
    /* EVERYBODY OUT OF THE SLABS (update77). A slab runs on the
       ship's power and the ship is being unloaded — nobody is banked
       into the barracks still frozen, because the barracks has no
       carbonite and a man saved mid-freeze would come back to a hull
       with no slab to be in. His clock starts again here, which is the
       deal: carbonite buys you the trip, not the cure. */
    (_playerShip?.crew ?? [])
      .filter(c => c && c.frozen)
      .forEach(c => _playerShip.thawCrew(c, 'the ship is powering down'));

    (_playerShip?.crew ?? [])
      .filter(c => c.isPet && !c.dead)
      .forEach(cat => Base.savePet?.(cat.serialise()));

    /* THE HOLD IS EMPTY BY NOW — either it fitted on the shelf or the
       player said, on the sorting screen above, what happened to the
       rest. Anything still in it would ride home inside the hull's own
       save data, where the base cannot see it and the next launch
       would overwrite it: that is a slower way of losing a crate, not
       a safer one. */
    /* THE YARD DOES NOT FUMIGATE (update86b). update84 cleared the
       ducts here; the player's call after playing it: "szczury się nie
       restartują, nie znikają, zostają na danym statku do następnej
       wyprawy". They ride in the ship record, which the hangar keeps,
       and come out with her on the next launch. Getting rid of them is
       the cat's job, or the air's — not the dock's. */
    /* SHE COMES HOME AND LANDS (update201): the hangar shows her coming down,
       the gear out, the engines off, the bridge on — once. */
    /* (update214: with the home landing on she has already landed — in the home bay, before the report) */
    if (_playerShip && typeof DockArt !== 'undefined' && DockArt.HOME_SEQ?.on !== true) DockArt.arrive?.();
    const rep = Base.returnFromRun({
      shipEntry: _playerShip ? { key: shipKey, data: _playerShip.serialise() } : null,
      // `c.isPlayer` (update42): a surviving enemy boarder aboard at
      // docking was BANKED INTO THE BARRACKS and showed up as hireable
      // crew on the next run. `!isPet`: the cat goes to her pen above.
      crew: (_playerShip?.crew ?? [])
        .filter(c => c.isPlayer && !c.dead && !c.isPet && !c.isPassenger).map(c => c.serialise()),
      // NOTHING loose comes back as units any more (update39). He2
       // rides home in its cells and warheads in their racks, exactly
       // like every other container — passing the mirror numbers here
       // would bank a second copy of both.
      fuel: 0,
      missiles: 0,
      cc: ccEarned,
    });
    /* THE HARVEST (update328, jj 13.12: „He3 zbiera się z powierzchni harvesterami”): every contract home, your fields'
       He3 onto the shelf — what does not fit is said, like the He2 that does not. */
    if (typeof Moon !== 'undefined' && Moon.harvest) {
      const har = Moon.harvest('luna');
      rep.he3 = har.stored; rep.he3Lost = har.lost;
    }
    /* ── THE COMMANDER LEAVES THE CHAIR LAST (update68) ──────
     *
     * This used to run BEFORE `returnFromRun`, and it cost the burial
     * its karma: the dock buries your dead and pays the commander for
     * bringing them home, but there was no commander in the chair by
     * then — he had been cleared two lines earlier. The +3 went
     * nowhere and the player got a gravestone and nothing else.
     *
     * So: dock first, THEN bank him. Saving him before the docking
     * that changes his karma would have written the old figure over
     * the new one, which is the same bug wearing a different hat.
     */
    /* ── AND WHAT THE PEOPLE YOU GOT OUT ARE WORTH (update72) ──
     *
     * `RESCUE_AT_COST` is the table's own figure for "saving people at
     * the expense of the run", and that is exactly what this was: a
     * boarding party sent to a cell block instead of a reactor, and a
     * bunk given up to somebody who did not come with a bounty.
     *
     * Paid HERE — after the dock counted them, before the commander
     * leaves the chair two lines down. Get that order wrong and the
     * karma goes nowhere, which is precisely the bug update68 fixed
     * for the burial and the same chair it was fixed in. */
    if (rep.rescued > 0 && _commander && typeof Commander !== 'undefined') {
      const each = Commander.KARMA?.RESCUE_AT_COST ?? 10;
      const r = Commander.shift(_commander, each * rep.rescued);
      if (r) {
        UI.notify(`${rep.rescued} rescued off their hull — `
                + `${_commander.name}: karma ${r.from} → ${r.to}`, 'good');
      }
    }
    if (_commander) {
      _commander.away = false;
      Commander?.refillKnowledge?.(_commander, 1);     // home: full (update98)
      Base.saveCommander?.(_commander);
    }
    Commander?.setActive?.(null);

    const bits = [];
    if (rep.rescued)      bits.push(`${rep.rescued} rescued`);
    if (rep.shipStored)   bits.push('hull docked');
    if (rep.crewStored)   bits.push(`${rep.crewStored} crew home`);
    if (rep.fuelStored)   bits.push(`${_he2L(rep.fuelStored)} L of He2 stored`);
    if (rep.mslStored)    bits.push(`${rep.mslStored} missiles stored`);
    if (rep.cc)           bits.push(`${rep.cc} CC banked`);
    if (rep.he3)          bits.push(`${rep.he3} He-3 off your fields`);
    if (rep.prisoners)    bits.push(`${rep.prisoners} prisoner${rep.prisoners > 1 ? 's' : ''} handed over`);
    if (rep.bodies)       bits.push(`${rep.bodies} bod${rep.bodies > 1 ? 'ies' : 'y'} claimed`);
    if (rep.bounty)       bits.push(`${rep.bounty} CC in bounties`);
    if (rep.wanted)       bits.push(`${rep.wanted} off the wanted list`);
    if (rep.buried)       bits.push(`${rep.buried} laid to rest`);
    if (rep.buriedUnknown) bits.push(`${rep.buriedUnknown} buried without a name`);
    if (rep.burialKarma)  bits.push(`+${rep.burialKarma} karma`);
    if (stashedCount)     bits.push(`${stashedCount} crate${stashedCount > 1 ? 's' : ''} back on the shelf`);
    UI.notify(bits.length ? bits.join(' · ') : 'Docked.', 'good');

    const lost = [];
    if (rep.fuelLost)       lost.push(`${_he2L(rep.fuelLost)} L of He2`);
    if (rep.mslLost)        lost.push(`${rep.mslLost} missiles`);
    if (rep.he3Lost)        lost.push(`${rep.he3Lost} He-3 off your fields`);
    if (rep.crewTurnedAway) lost.push(`${rep.crewTurnedAway} crew turned away`);
    if (!rep.shipStored && _playerShip) lost.push('no berth for the hull!');
    if (lost.length) UI.notify(`No room for: ${lost.join(', ')} — upgrade the base.`, 'warn');
    _dockRep = rep;                      // the outcome screen's summary reads it (update180)
    andThen?.(rep);
    return rep;
  }

  // ── Helpers ───────────────────────────────────────────────
  function _startNewRun() {
    // Legacy entry point — send the player through the base instead so
    // the hangar, barracks and warehouse actually mean something.
    _openBase();
  }

  function _continueRun() {
    if (!Save.hasActiveRun()) { UI.notify('No saved run.','warn'); return; }
    const run = Save.getRun();
    if (!run?.ship) { _openBase(); return; }
    _savedStations = null;
    /* THE CONTRACT'S OWN BOSS, INCLUDING "NONE" (update38).
     *
     * `MISSIONS[run.mission]?.boss ?? 'station'` reads as a sensible
     * default and is a bug: Courier Run declares `boss: null` on
     * purpose, and `null ?? 'station'` is 'station'. So reloading a
     * boss-less contract armed Apophis and rebuilt the last column as
     * a BOSS node where launching had built an exit — the player saw
     * the main boss on the map of a one-sector courier job. Only a
     * genuinely UNKNOWN mission falls back now. */
    const mission = MISSIONS[run.mission] ?? null;
    const boss    = mission ? mission.boss : 'station';
    BossManager.reset(boss);
    _isoShut(); const at = Ship.stationFor(run.ship?.layoutKey, true);          // a shaped hull has her own place (update175)
    _playerShip = Ship.deserialise(run.ship, true, at.x, at.y);
    /* A SAVE FROM BEFORE update84 HAS ITS RATS IN THE CREW LIST.
       `Pest.fromCrewRecord` recognises one and hands back the pest it
       really was; everybody else is a crewman, as before. */
    (run.crew||[]).forEach(cd => {
      const pest = Pest.fromCrewRecord(cd);
      if (pest) { if (!pest.dead) _playerShip.addPest(pest); return; }
      _playerShip.addCrew(CrewMember.deserialise(cd));
    });

    /* THE COMMANDER COMES BACK WITH THE RUN (update43). The mess holds
       the authoritative record; the run only remembers WHICH commander
       is out. An id that no longer matches anybody (an old save, a
       deleted mess) simply means this contract flies without one. */
    /* An update51 run stored the man as `captainId` (update52 renamed
       the chair). Read the old key once so a save mid-contract does
       not lose its commander — and do not write it back. */
    const rid = run.commanderId ?? run.captainId;
    _commander = (typeof Commander !== 'undefined' && rid)
      ? (Base.commanderById?.(rid) ?? null) : null;
    Commander?.setActive?.(_commander);
    // Crew HP came out of the save with the bonus already in it, so
    // this only re-seats the baseline; it never heals.
    Commander?.reseatMaxHp?.(_playerShip.crew);

    _sosNode = null;   // node ids repeat per sector — clear the beacon lock
    _sectorMap = new SectorMap(run.sector, run.seed,
      run.sector > 1 ? (run.lane ?? SectorMap.MID_LANE) : (run.lane ?? null),
      run.finalSector ?? mission?.sectors ?? 3,
      !!boss);
    // …and put him back on the node he was standing on, with the rest
    // of the sector still behind him.
    _sectorMap.restoreProgress(run.mapProgress);
    _revealJobRoutes();
    /* …and the port he was standing at, as he left it (update150). */
    _station = null;
    const rec = run.port;
    if (rec && rec.node === _sectorMap.currentId && rec.sector === run.sector
        && typeof Station !== 'undefined' && Station.deserialise) {
      const st = Station.deserialise(rec.data);
      if (st) { st.nodeId = rec.node; _station = st; if (_sectorMap.getNode(rec.node)?.type === 'secret') _havenize(st); }
    }
    STATE = 'map';
    Audio.playMusic('explore');
    /* THE FIGHT HE RELOADED OUT OF, FROM THE START (update253) */
    const fa = run.fightAt;
    if (fa && fa.sector === (run.sector ?? 1) && fa.node === _sectorMap.currentId) {
      UI.notify('The fight you left is waiting — it starts again.', 'warn');
      _startCombat(fa.d ?? 'normal', !!fa.n, { ...(fa.o ?? {}) });
    } else if (fa) _clearFight();
  }

  /** How often a fight from sector 2 on is a bunker or a mech (update94). */
  const GROUND_ODDS = { bunker: 0.12, mech: 0.10 };
  /* LUNAR CUSTOMS (update171): a customs cruiser in the place of the fight
     — likelier with contraband in the hold, and only from sector 2 without. */
  /** The ordinary enemy draw (update95: four of jj's hulls joined it). */
  /* THE FIRST FIGHT OF A RUN (update233): less hull, one gun, nothing in the spare bay, no commander,
     no sidearms, and never your own yard's hull. */
  const FIRST_FIGHT = { hull: 9 };
  /** How many of the first contract's ships never run (update394). */
  const FIRST_STAY = 2;
  /** The carriers (update249) and how often one comes instead of the ordinary draw, from sector 2. */
  const CARRIER_POOL = ['enemy_geb', 'enemy_tefnut', 'enemy_sopdet'];
  const CARRIER_ODDS = 0.12;
  const ENEMY_POOL = ['enemy_frigate', 'enemy_gunship', 'enemy_raider',
                      'enemy_ra', 'enemy_khnum', 'enemy_hathor', 'enemy_montu'];
  /* SOMETIMES A TORPEDO TUBE IN THE SECOND BAY (update95) — jj: the
     enemy gets one too, but only ever as the second gun, and from
     sector 2 like the player's. It needs no racks: no enemy gun counts
     its ammunition. */
  const ENEMY_TORPEDO_ODDS = 0.25;
  /* One fight in five the enemy is caught off guard (update97): crew
     off their posts, shields not yet charged. Otherwise they are ready. */
  const ENEMY_SURPRISE_ODDS = 0.20;

  /** Two weapons bays on this hull? */
  const _twoBay = (k) => (SHIP_LAYOUTS?.[k]?.rooms ?? []).filter(r => r.type === 'weapons').length >= 2;
  /** Which hull meets you, on the dice `rnd`: at the door of a cloud or a field of rocks, or once for a place on the map (`_foeOf`). */
  function _rollHull({ difficulty = 'normal', wanted = false, patrol = false, first = false } = {}, rnd = Math.random) {
    const sectorNow = Save.getRun()?.sector ?? 1;
    const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
    /* BUNKERS AND MECHS (update94): from sector 2, rarer than ships —
       never for a wanted man (he flies) and never for an elite. */
    const groundKey = (() => {
      if (difficulty === 'hard' || wanted || patrol) return null;
      if (sectorNow < 2) return null;
      const r = rnd();
      return r < GROUND_ODDS.bunker ? 'bunker_small'
           : r < GROUND_ODDS.bunker + GROUND_ODDS.mech ? 'enemy_mech' : null;
    })();
    /* THE NEW HULLS (update95). The one-gun ones from the start; the
       two-gun Nephthys joins the elites everywhere and the ordinary
       draw from sector 2, the same rule the bunkers keep. */
    let layoutKey = groundKey ?? ((difficulty === 'hard' || wanted)
      ? pick(['enemy_gunship', 'enemy_gunship', 'enemy_raider', 'enemy_nephthys'])
      : pick(sectorNow >= 2 ? ENEMY_POOL.concat(['enemy_nephthys']) : ENEMY_POOL));
    /* A TWO-GUN HULL ONLY VERY RARELY ON THE FIRST CONTRACT (update108,
       jj). The contract says how rarely (`twoGunChance`); any two-bay
       hull the draw made is swapped for a one-bay one otherwise. */
    {
      const m = (typeof MISSIONS !== 'undefined') ? MISSIONS[Save.getRun()?.mission] : null;
      const twoBay = _twoBay;
      if (m && m.twoGunChance != null && !wanted && !patrol && twoBay(layoutKey) && rnd() >= m.twoGunChance) {
        layoutKey = pick(ENEMY_POOL.filter(k => !twoBay(k)));
      }
      /* NOT YOUR OWN SHIP COMING AT YOU (update233, przegląd dema 2: „wróg w sektorze 1 to ten sam Terra
         co gracz (Montu) — oba statki wyglądają prawie identycznie"). In sector 1 the draw keeps away
         from your hull's yard; the first fight also from a two-gun hull. */
      if (sectorNow === 1 && !groundKey && !wanted && !patrol && difficulty !== 'hard') {
        const mine = typeof hullBuilder === 'function' ? hullBuilder(_playerShip?.layoutKey) : null;
        const ok = k => (!mine || hullBuilder(k) !== mine) && (!first || !twoBay(k));
        if (!ok(layoutKey)) {
          const pool = ENEMY_POOL.filter(ok);
          if (pool.length) layoutKey = pick(pool);
        }
      }
    }
    /* A CARRIER NOW AND THEN (update249, jj 21.11): Geb, Tefnut or Sopdet from the second sector on — one gun, her
       fighters in their hangar (no fighter mechanics yet: they stay on the lift). Never an elite, a wanted man, the
       patrol or the ground. */
    if (sectorNow >= 2 && !groundKey && !wanted && !patrol && difficulty !== 'hard' && rnd() < CARRIER_ODDS) {
      layoutKey = pick(CARRIER_POOL);
    }
    return layoutKey;
  }

  /* ══ WHO HOLDS A PLACE IS SETTLED BY THE MAP (update393, jj 26.12: the card of an enemy shows „prawdziwy statek zamiast czerwonej
     zabawki”) ══ The hull of a fight on the map used to be drawn as you arrived, so nothing could show her before. Now the map's
     seed draws her once — the same dice, the same odds (`_rollHull`) — and the chart, her card and the fight show one ship; a
     reload in the fight meets her again. A cloud, a field of rocks, an event keep their secret: drawn at the door, as before. */
  const FOE_ON_MAP = { on: true };
  let _foes = new Map(), _foesOf = null;
  function _foeOf(n, first = null) {
    if (!FOE_ON_MAP.on || !n || (n.type !== 'combat' && n.type !== 'elite') || !_sectorMap) return null;
    if (_foesOf !== _sectorMap) { _foesOf = _sectorMap; _foes = new Map(); }
    const run = Save.getRun(), sector = run?.sector ?? 1, w = n.wanted;
    const hard = n.type === 'elite' || (w?.escapes ?? 0) > 0;
    /* the first fight of a run is a lesson (update233): whichever place you pick for it now, she has one gun */
    const lesson = first ?? ((run?.fights ?? 0) === 0 && sector === 1 && !hard && !n.wantedId);
    const key = `foe|${_sectorMap.seed}|${sector}|${n.id}|${w ? w.id : ''}`, memo = `${key}|${hard}|${lesson}|${_playerShip?.layoutKey}|${run?.mission}`;
    if (!_foes.has(memo)) {
      let h = 2166136261; for (const c of key) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
      const rnd = () => { h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      rnd();
      _foes.set(memo, _rollHull({ difficulty: hard ? 'hard' : 'normal', wanted: !!w, first: lesson }, rnd));
    }
    return _foes.get(memo);
  }
  if (typeof MapNode !== 'undefined') MapNode.foeOf = (n) => _foeOf(n);
  if (typeof MapArt !== 'undefined') { MapArt.ship = () => _playerShip?.layoutKey ?? null; MapArt.bossShip = () => BossManager?.variantDef?.layout ?? null; }
  /** The ship that held this place is beaten — blown up, or a hull with nobody left aboard: the chart keeps her wreck there. */
  function _noteBeaten() {
    const n = _sectorMap?.current?.();
    if (n && (n.type === 'combat' || n.type === 'elite') && !_sosFightPending) n.beaten = true;
  }

  /* ══ THE FIGHT IN 3D IN THE ORDINARY GAME (update403, jj 29.12 08:33: „idziemy w 3D"; plan, point 4) ══ A fight opens in 3D when both hulls and
     every module aboard them are modelled, their pictures are here and OPTIONS → FIGHTS IN 3D is on. Any other fight, and every other screen, is seen
     from the side as before. Nothing of the view is saved: `_scene` holds what was moved for it, and when the fight is left — whatever way — both
     hulls go back, with everybody aboard. */
  let _scene3 = null;
  /** Can this hull be shown in 3D as she is now? Every module of hers has its block; no two bays made into one. */
  function _isoFits(ship) { return Iso.fits(ship) && !(ship._bayModules?.length); }
  /** Engines stand at her stern in 3D: her doors out are the ones in her bow (update399). */
  function _bowOnly(ship) { if (ship) ship.doors = ship.doors.filter(d => !(d.isAirlock && (d.outward ?? 1) < 0)); }
  /** Between fights, on her decks (update406, jj 30.12: „tutorial powinien być na statku 3D … 3D wstaw też pomiędzy walkami"): she alone, in the middle of the
      screen, low over the Moon. `SOLO`: how much further right and up she stands than in a fight. */
  const SOLO = { x: 225, y: 16 }; let _soloRun = 0;
  function _isoSolo() {
    if (typeof Iso === 'undefined' || Iso.trial || _scene3 || !Iso.door || !Iso.ready || !_fight3DOn() || !_playerShip || !_isoFits(_playerShip)) return false;
    _playerShip.seatAgainst?.(null); Iso.on3d = true; _isoRules(true); const a = Ship.stationFor(_playerShip.layoutKey, true), p = Iso.toS(a.x, a.y), at = Iso.toW(p.x + SOLO.x, p.y + SOLO.y);
    _scene3 = { solo: true, foe: null, seats: [_isoSeat(_playerShip, at)] }; return true;
  }
  /** One hull into her place in the 3D view; what it takes to put her back. */
  function _isoSeat(ship, at) {
    const dx = Math.round(at.x - ship.worldX), dy = Math.round(at.y - ship.worldY), doors = ship.doors;
    ship.shiftX(dx); ship.shiftY(dy); _bowOnly(ship); ship.crew.forEach(c => { c._isoP = c._isoAt = c._isoTile = c._isoGo = null; }); ship.fires.fires.forEach(f => { f.cell = null; }); return { ship, dx, dy, doors };
  }
  const _soloNow = () => STATE === 'map' && _mapView === 'ship' && !_tree;
  function _isoOpen() {
    if (_scene3?.solo) _isoShut();
    if (typeof Iso === 'undefined' || Iso.trial || _scene3 || !Iso.door || !Iso.ready || !_fight3DOn() || !_playerShip || !_enemyShip || !_isoFits(_playerShip) || !_isoFits(_enemyShip)) return false;
    Iso.zoom(Iso.HULLS[_enemyShip.layoutKey]?.zoom ?? 1); Iso.on3d = true; _isoRules(true);      // a tower is seen from further away (update408)
    _scene3 = { foe: _enemyShip, seats: [[_playerShip, true], [_enemyShip, false]].map(([ship, mine]) => _isoSeat(ship, Ship.stationFor(ship.layoutKey, mine))) };
    return true;
  }
  /** Back to the side view: the hulls to their places, the doors to their walls, the rules to what they were. */
  function _isoShut() {
    const S = _scene3; if (!S) return false; _scene3 = null; Iso.on3d = false; Iso.zoom(1); _isoRules(false);
    S.seats.forEach(({ ship, dx, dy, doors }) => { ship.doors = doors; ship.shiftX(-dx); ship.shiftY(-dy); ship.fires.fires.forEach(f => { f.cell = null; }); });
    return true;
  }
  /** The fight this view was opened for is over, or another screen is up that does not come back to it. */
  function _isoWatch() {
    if (_scene3?.solo && (!_soloNow() || _playerShip !== _scene3.seats[0].ship || !_fight3DOn() || !_isoFits(_playerShip))) _isoShut(); else if (!_scene3 && _soloNow()) _isoSolo(); if (_scene3?.solo) return;
    if (_scene3 && (_enemyShip !== _scene3.foe || _playerShip !== _scene3.seats[0].ship || ['map', 'menu', 'base', 'outcome', 'station', 'prison', 'landing', 'docking'].includes(STATE))) _isoShut(); }
  /** A man written down in the middle of a 3D fight stands where the side view has him; over a bunker she flies higher (`seatAgainst`), and he is written down
   *  at her own height, where the next load finds her (update407: a deck too high before, in either view). */
  function _isoHome(rec) { const s = _scene3?.seats[0], up = _playerShip?._groundLift ?? 0; if (s && rec) { if (Number.isFinite(rec.x)) rec.x -= s.dx; if (Number.isFinite(rec.y)) rec.y -= s.dy; } if (rec && up && Number.isFinite(rec.y)) rec.y += up; return rec; }

  /* THE 3D FIGHT'S OWN RULES (update398, jj 29.12 04:30; since update403 in the ordinary game too, for as long as a fight is in 3D). Fire square
     by square: fifteen to a module, each a quarter of what a part did, sooner beside the last, put out one by one. A fight hand to hand as in The
     Settlers: one to a square, a blow at a time, slower, and a blow may be caught. A rifleman goes down on one knee (update400). */
  let _isoWas = null, _isoDuels = false;
  function _isoRules(on) {
    if (on && !_isoWas) {
      const R = { CELLS: 15, CELL_SPREAD: 3.4, CELL_DAMAGE: 0.55 * 4 / 15, CREW_DAMAGE: 1.4, SUPPRESS_RATE: 0.6 };
      _isoWas = { fire: Object.fromEntries(Object.keys(R).map(k => [k, FIRE_DEFS[k]])), of: FireManager.cellOf, spot: FireManager.cellSpot, aim: CrewArms.TUNE.AIM_ACROSS };
      const snake = (c, row) => c * 3 + (c % 2 ? 2 - row : row), colOf = (room, x) => Math.max(0, Math.min(4, Math.floor((x - room.x) / room.w * 5)));
      Object.assign(FIRE_DEFS, R);
      FireManager.cellOf = (room, x) => (room && room.w > 0 ? snake(colOf(room, x), 1) : 0);
      FireManager.cellSpot = (room, cell) => ({ x: room.x + room.w * (Math.floor(cell / 3) + 0.5) / 5, y: room.cy });
      CrewArms.TUNE.AIM_ACROSS = CREW_ARMS.laser_rifle.every;                  // jj 29.12 08:33: a bar, a shot — and no console meanwhile
    } else if (!on && _isoWas) { Object.assign(FIRE_DEFS, _isoWas.fire); FireManager.cellOf = _isoWas.of; FireManager.cellSpot = _isoWas.spot; CrewArms.TUNE.AIM_ACROSS = _isoWas.aim; _isoWas = null; }
    if (!on || _isoDuels) return; _isoDuels = true;
    const P = CrewMember.prototype, strike = P.strike, rate = P.swingRate, clock = () => Iso.now();
    P.swingRate = function () { return rate.call(this) * (Iso.on() ? 0.62 : 1); };
    P.strike = function (foe, dmg) {
      if (!Iso.on()) return strike.call(this, foe, dmg);
      if (this.shooter) this._isoShot = clock(); if (this.shooter || this.isPet || !foe) return strike.call(this, foe, dmg); this._isoBlow = clock();
      if (foe.alive && !foe.down && !foe.isPet && Math.random() < 0.34) { foe._isoBlock = clock(); Particles.laserHit?.((this.x + foe.x) / 2, foe.y - 8, '#ffe9a8'); Audio.sfx?.uiHover?.(); return; }
      foe._isoHurt = clock(); return strike.call(this, foe, dmg);
    };
  }

  /* ══ THE 3D FIGHT, ON TRIAL (update397, jj 29.12: „dokładnie tak") ══ index.html?walka3d: Bastet against Anubis or Ra by turns (update402; at first against another Bastet), four hands, a
     captain, one laser; js/iso.js draws it and has already put the saves out of reach. When it is over: once more, or home. */
  let _isoFoe = 'enemy_raider', _isoEnd = null, _isoWon = 0, _isoStorm = false, _isoQuiet = 0, _isoRats = 0;
  function _isoTrial() {
    if (typeof JumpScene !== 'undefined') JumpScene.enabled = false;
    if (typeof Finish !== 'undefined') Finish.begin = () => {};                 // the endings are painted for the side view
    if (typeof FIRST_RUN !== 'undefined') FIRST_RUN.on = false;
    if (typeof Drill !== 'undefined' && Drill.DRILL) Drill.DRILL.on = false;
    Save.setSetting?.('tutorial', false);
    Base.setCorp?.('terra'); Save.startRun();
    const at = Ship.stationFor('scout', true); _playerShip = new Ship('scout', true, at.x, at.y);
    [['Nyx', 'phoenix'], ['Eli', 'pegasus'], ['Una', 'aquarius'], ['Vex', 'terra']].forEach(([name, race]) => _playerShip.addCrew(new CrewMember({ name, isPlayer: true, race })));
    /* EVERY MODULE IN ITS TURN (update400: the modules are blocks now, and any of them goes into any bay): a fight more, the next one in our spare bay
       and another in theirs, and theirs stand in another order than ours. Which one it is lives as long as the tab. */
    const turn = (() => { try { const n = Number(sessionStorage.getItem('isoTurn') ?? 0) || 0; sessionStorage.setItem('isoTurn', String(n + 1)); return n; } catch (e) { return 0; } })() % ISO_FITS.length, fits = ISO_FITS[turn]; _isoFoe = fits.foe;
    _playerShip.addModule(fits.ours); _playerShip.reactor.level = 9; Tanks.ensure?.(_playerShip); _playerShip._allocateDefaultPower?.(); _playerShip.assignStations?.();
    for (let i = 0; i < 3; i++) _playerShip.cargo?.add?.('medkit');
    const cap = Commander.rollEnemy(5); cap.name = 'Rhea'; cap.race = 'terra'; Commander.setActive?.(cap); _commander = cap; Commander.takeBreath?.(cap);
    _sectorMap = new SectorMap(1, 7919 * 5, 2, 3, true); Save.updateRun({ sector: 1, fights: 3, scrap: 120, missiles: 4 }); STATE = 'map'; _isoEnd = null; _isoWon = 0; _isoStorm = false; _isoQuiet = _isoRats = 0;
    _isoRules(true);
    /* a fight and nothing but: a ship of our own house would trade instead of shooting, a beaten one would surrender or run */
    const roll = Commander.rollEnemy; Commander.rollEnemy = (...a) => { const c = roll.apply(Commander, a); if (c?.race === 'terra') c.race = 'phoenix'; return c; };
    _startCombat('normal'); CombatManager.noEscape = CombatManager._surrenderMade = CombatManager._hullRolled = true; if (UI.isLogOpen?.()) UI.toggleLog?.();
    if (_enemyShip) {
      ['carbonite', 'shields'].forEach(k => { if (k !== fits.theirs && _enemyShip.getSystem(k)) _enemyShip.stripModule(k); });      // neither of them has a bay to spare: her shields make room for the module of this fight (update401)
      if (_enemyShip.addModule(fits.theirs)) { const x = _enemyShip.getSystem(fits.theirs); _enemyShip.reactor.level += 2; x.power = x.desiredPower = Math.min(x.level, 2); }
      fits.swap.forEach(([a, b]) => _swapBays(_enemyShip, a, b)); _enemyShip.assignStations?.();
    }
    /* WHAT HE ASKED TO SEE IN IT (update399, jj 29.12 06:32): a knife and a laser rifle among his hands, a cat, a rat and a mouse, spiders
       on theirs; both hulls with doors at the bow only; nothing held back by a chapter not played yet — the boarding was. */
    if (typeof Story !== 'undefined') Story.on = () => true;
    [_playerShip, _enemyShip].forEach(_bowOnly);
    const eli = _playerShip.crew.find(c => c.name === 'Eli'), una = _playerShip.crew.find(c => c.name === 'Una'); if (eli) eli.sidearm = 'laser_knife'; if (una) una.sidearm = 'laser_rifle';
    if (typeof makeCat === 'function') { const cat = makeCat('ginger', 'Rusty'), at = _playerShip.rooms[0]; cat.x = at.cx; cat.y = at.cy; cat.hunger = 60; _playerShip.addCrew(cat); }
    if (typeof Pest !== 'undefined') {
      const far = (s, i) => s.rooms[(i * 3 + 2) % s.rooms.length];
      [[_playerShip, 'rat', 2, 0], [_playerShip, 'rat', 1, 1], [_enemyShip, 'spider', 1, 0], [_enemyShip, 'rat', 2, 2]].forEach(([s, kind, level, i]) => { if (s) s.addPest(new Pest({ kind, level, roomId: far(s, i).id, x: far(s, i).cx })); });
    }
  }
  const ISO_FITS = [
    { foe: 'enemy_ra', ours: 'medbay', theirs: 'cloaking', swap: [['r_oxygen', 'r_weapons']] }, { foe: 'enemy_raider', ours: 'shields', theirs: 'medbay', swap: [['r_reactor', 'r_oxygen']] },
    { foe: 'enemy_ra', ours: 'autorepair', theirs: 'tractor', swap: [['r_medbay', 'r_weapons']] }, { foe: 'enemy_raider', ours: 'cloaking', theirs: 'carbonite', swap: [['r_shields', 'r_weapons']] },
    { foe: 'enemy_ra', ours: 'carbonite', theirs: 'autorepair', swap: [['r_shields', 'r_oxygen'], ['r_weapons', 'r_reactor']] }, { foe: 'enemy_raider', ours: 'tractor', theirs: 'shields', swap: [['r_shields', 'r_reactor']] },
  ];
  /** What stands in one bay goes to the other, and the other way round (the trial's enemy, update400). */
  function _swapBays(ship, a, b) {
    const A = ship?.getRoomById(a), B = ship?.getRoomById(b); if (!A || !B) return false; [A.system, B.system] = [B.system, A.system]; [A.type, B.type] = [B.type, A.type]; [A, B].forEach(r => { if (r.system) ship._fitSystemToRoom(r.system, r); }); ship.weapons.forEach(w => { if (w?.roomId === a) w.roomId = b; else if (w?.roomId === b) w.roomId = a; }); ship._reslotGuns?.(); return true;
  }
  /** The cat is quick, and he wants to see her at it: twenty seconds after the last one another comes up the ducts, a mouse and a rat by turns. */
  function _isoVermin(dt) {
    const s = _playerShip; if (!s || typeof Pest === 'undefined' || !CombatManager.isActive?.()) return; if (s.pests.some(p => p && !p.dead)) { _isoQuiet = 0; return; }
    _isoQuiet += dt; if (_isoQuiet < 20 || _isoRats >= 6) return; _isoQuiet = 0; const cat = s.crew.find(c => c.isPet), L = s.rooms.filter(r => r.system).sort((a, b) => Math.abs(b.cx - (cat?.x ?? a.cx)) - Math.abs(a.cx - (cat?.x ?? a.cx))), r = L[0]; if (r) s.addPest(new Pest({ kind: 'rat', level: 1 + (_isoRats++ % 2), roomId: r.id, x: r.cx }));
  }
  /** Once in the trial they come across too: her hull at 60 %, three of them on their feet — two go for our bow (update399: „abordaż trzeba sprawdzić"). */
  function _isoBoarders() {
    if (_isoStorm || _enemyParty || !_enemyShip || _enemyShip.destroyed || !CombatManager.isActive?.() || _enemyShip.hull > _enemyShip.hullMax * 0.6) return null;
    const up = _enemyShip.crew.filter(c => c.alive && !c.down && !c.isPlayer && !c.isPet && !c.isPrisoner); if (up.length < 3) return null; _isoStorm = true;
    const troops = up.slice(-2); troops.forEach(c => { c._waypoints = []; c.task = TASK.IDLE; }); _enemyParty = _makeParty(_enemyShip, _playerShip, troops);
    if (_enemyParty) UI.notify('⚠ Their assault team is coming across — meet them at our bow!', 'alert'); return _enemyParty;
  }
  const ISO_KEYS = () => [{ id: 'again', x: 430, y: 392, w: 200, h: 44, label: 'FIGHT AGAIN' }, { id: 'home', x: 650, y: 392, w: 200, h: 44, label: 'MAIN MENU' }];
  /** Is the trial over? Its own end instead of the crates, the map and the report. Returns true while the end is on the screen. */
  function _stepIsoTrial(dt) {
    if (typeof Iso === 'undefined' || !Iso.trial || !Iso.on()) return false;
    if (!_isoEnd) {
      if (STATE === 'combat') { _isoBoarders(); _isoVermin(dt); }
      if (STATE === 'combat' && CombatManager.isVictory()) { _isoWon += dt; }                          // the crates she spills are his to cut open; JUMP ends it (jj: zrób lutowanie po walce też)
      else if (_isoWon > 0 && !['map', 'outcome', 'base', 'menu'].includes(STATE)) return false;      // a crate's goods, a body searched: windows of the salvage
      else if (STATE !== 'combat') _isoEnd = _isoWon > 0 ? 'SHE IS DOWN' : STATE === 'event' && _enemyShip && !_enemyShip.crew.some(c => c.alive && !c.isPlayer) ? 'SHE IS YOURS' : STATE === 'outcome' || !_playerShip || _playerShip.hull <= 0 || !_playerShip.crew.some(c => c.isPlayer && !c.dead) ? 'BASTET IS LOST' : 'THE FIGHT IS OVER';
      return !!_isoEnd;
    }
    const m = Input.mouse, hit = Input.mouse.leftPressed ? ISO_KEYS().find(k => Utils.pointInRect(m.x, m.y, k.x, k.y, k.w, k.h)) : null;
    if (hit?.id === 'again' || Input.isPressed('Enter')) { Audio.sfx.uiClick?.(); location.reload(); }
    else if (hit?.id === 'home' || Input.isPressed('Escape')) { Audio.sfx.uiClick?.(); location.search = ''; }
    return true;
  }
  function _drawIsoEnd(ctx) {
    Iso.ground(ctx, _chaseScroll.ground); ctx.fillStyle = 'rgba(4,6,12,0.55)'; ctx.fillRect(0, 0, 1280, 720);
    if (UIKit.panel) UIKit.panel(ctx, 400, 268, 480, 196, { accent: '#ffb52e' });
    ctx.save(); ctx.textAlign = 'center'; ctx.fillStyle = '#f6d88f'; ctx.font = '700 30px Cinzel, serif'; ctx.fillText(_isoEnd, 640, 326); ctx.fillStyle = '#b9c6d8'; ctx.font = '14px Share Tech Mono, monospace'; ctx.fillText('The 3D fight is a trial. Your save was not touched.', 640, 358); ctx.restore();
    ISO_KEYS().forEach(k => UIKit.button(ctx, k.x, k.y, k.w, k.h, k.label, { accent: k.id === 'again' ? '#1aff8c' : '#4db8ff', main: k.id === 'again', state: Utils.pointInRect(Input.mouse.x, Input.mouse.y, k.x, k.y, k.w, k.h) ? 'hover' : 'normal', size: 14 }));
  }

  function _spawnEnemy(difficulty='normal', opts = {}) {
    _isoShut();                                            // the last fight's view is over: this one decides for itself (update403)
    /* THE LUNAR PATROL (update231): her own hull, her own fit (`_fitPatrol`). */
    const _patrol = !!opts.patrol;
    const _first = !!opts.first;               // the first fight of the run (update233, `FIRST_FIGHT`)
    // Random hull layout — different module arrangements per encounter.
    // Elites favour the Gunship (it has TWO weapon module rooms).
    /* A WANTED MAN NEEDS A HULL THAT CAN CARRY TWO GUNS (update68).
       The arming block further down could not fit a second barrel on a
       one-bay frigate, so a pirate rolled onto that layout came out as
       an ordinary patrol boat with a famous name — which is exactly
       what the player met and reported. */
    const _wantedHere = (!_patrol && typeof _wantedOnThisNode === 'function' && !BossManager.isActive)
      ? _wantedOnThisNode() : null;
    /* THE SHIP THE CHART SHOWED (update393): the fight of this place takes the hull the map's seed drew for it (`_foeOf`). Only
       a second one here — a robber who answered the beacon — is anybody. */
    const sectorNow = Save.getRun()?.sector ?? 1;
    let layoutKey = (!_patrol && !_sosFightPending && !BossManager.isActive ? _foeOf(_sectorMap?.current?.(), _first) : null)
      ?? _rollHull({ difficulty, wanted: !!_wantedHere, patrol: _patrol, first: _first });
    /* ON THE GROUND, LOW (update170, jj: "niżej … żeby statek atakował z
       góry"): a bunker or a mech stands on the plain under the fight, so
       it is placed lower than a hull that flies. */
    const _onGround = !!SHIP_LAYOUTS?.[layoutKey]?.grounded && typeof CombatGround !== 'undefined';
    /* CUSTOMS NO LONGER STAND IN FOR A FIGHT (update231, jj: „gdzie jest ten
       statek, jeszcze go nie spotkałem… ten event powinien być czasem pod
       koniec sektora"). The cruiser came at random instead of an ordinary
       enemy (6% from sector 2, 30% with contraband) — jj never met her. She
       is the Lunar Patrol now, met near the end of a sector (`Patrol.rollAt`). */
    if (_patrol) layoutKey = 'customs_cruiser';
    if (typeof Iso !== 'undefined' && Iso.trial && Iso.on()) layoutKey = _isoFoe;      // the 3D trial: Anubis (update401) and Ra (update402) by turns, against our Bastet
    const at = Ship.stationFor(layoutKey, false);                    // a shaped hull has her own place (update175)
    _enemyShip = new Ship(layoutKey, false, at.x, at.y + (_onGround ? CombatGround.DROP : 0));
    /* WHO BUILT HER (update117): the yard's habits, `BUILDER_TRAITS`. */
    const builder = (typeof hullBuilder === 'function') ? hullBuilder(layoutKey) : null;
    const traits  = builder ? BUILDER_TRAITS[builder] : {};
    /* AND SHE CARRIES A FEW DOSES (update78). Bandaging costs medical
       supplies now, for everybody — and a hull with none would mean
       every enemy casualty bleeds out, which is not a rule, it is one
       side quietly exempted from one. Two to four boxes: enough for
       her own wounded, and a reason to board a ship you are beating
       rather than only the wrecks. */
    if (_enemyShip.cargo) {
      for (let i = Utils.randInt(2, 4) + (traits.medkits ?? 0); i > 0; i--) _enemyShip.cargo.add('medkit');
    }
    const sector = Save.getRun()?.sector ?? 1;
    const elite  = difficulty === 'hard';

    // ── Hull scaling ──
    if (sector === 1) {
      _enemyShip.hull    = elite ? 16 : _first ? FIRST_FIGHT.hull : 12;
    } else {
      _enemyShip.hull    = (elite ? 24 : 18) + (sector - 2) * 5;
    }
    // Plate and a few more points of hull on what stands on the ground.
    if (_enemyShip.layout?.grounded) _enemyShip.hull += 4;
    /* A customs cruiser is built to hold, not to win (update171): far more
       hull than a raider — beating her is the long way out. */
    if (_enemyShip.layout?.customs) _enemyShip.hull += 12;
    _enemyShip.hullMax = _enemyShip.hull;

    // ── What the raider fitted in her spare bay ──
    //  A raider hull has exactly ONE bay going spare, so shields and a
    //  cloak COMPETE for it — this is a single roll, not two, otherwise
    //  whichever was rolled first would always win and the other would
    //  effectively never appear.
    //    shields → you have to shoot through something
    //    cloak   → the AI blinks out when hurt and your volley whiffs
    //  (The player's own starter hull has no shields either, so an
    //   unshielded raider is a fair fight, not a free win.)
    const loadout = (() => {
      const roll = Math.random();
      /* A Pegasus hull carries her bubble from sector 2 on (update117) —
         the same roll is still spent, so the dice stay in step. Sector 1
         keeps its rule: nobody's shields there. */
      if (traits.shieldsFromSector && sector >= traits.shieldsFromSector) return 'shields';
      if (_patrol) return 'shields';                 // the patrol always flies a bubble (update231)
      if (elite) return roll < 0.60 ? 'shields' : 'cloak';
      // SECTOR 1 HAS NO SHIELDS AT ALL. One layer takes a starting laser
    // six seconds a bolt to chip through, which is most of the opening
    // sector spent watching a bubble absorb everything you have. The
    // first sector is where the player learns the controls; it should
    // not also be the hardest wall they meet.
    if (_first) return 'empty';                     // the first fight: nothing in the spare bay (update233)
    if (sector === 1) return 'empty';               // nor a cloak on an ordinary ship (update262, jj 26.11) — the roll is still spent
      if (sector === 2) return roll < 0.50 ? 'shields' : roll < 0.75 ? 'cloak' : 'empty';
      return roll < 0.60 ? 'shields' : roll < 0.90 ? 'cloak' : 'empty';
    })();

    const sh = _enemyShip.getSystem('shields');
    if (sh) {
      if (loadout === 'shields') {
        sh.level = elite ? (sector >= 2 ? 4 : 2) : 2;   // 2 pips = 1 layer
        // …and a Pegasus hull one layer more, later in the run (update117)
        if (traits.extraLayerFromSector && sector >= traits.extraLayerFromSector) {
          sh.level = Math.min(sh.level + 2, SYSTEM_DEFS.shields?.maxLevel ?? 8);
        }
        sh.desiredPower = sh.level;
      } else {
        // Bay stripped back to bare frame — free for something else
        const room = _enemyShip.getRoomById(sh.roomId);
        if (room) { room.system = null; room.type = 'empty'; }
        _enemyShip.systems = _enemyShip.systems.filter(s => s !== sh);
      }
    }

    if (loadout === 'cloak' && !_enemyShip.layout?.grounded && _enemyShip.addModule('cloaking')) {
      const cl = _enemyShip.getSystem('cloaking');
      if (cl) { cl.level = 1; cl.desiredPower = cl.level; }
    }

    /* ── A WANTED MAN FLIES A WANTED MAN'S SHIP (update68) ────
     *
     * The player fought one and reported it: "przeciwnik był bardzo
     * słaby, każdy pirat powinien oprócz kapitana mieć 2 różne działka
     * lub osłony, mocniejsi to i to". He is right — a name you crossed
     * half a sector for cannot be an ordinary patrol boat.
     *
     * ONLY the men on the board (his call). Ordinary enemies stay
     * exactly as they are, so the difficulty ladder of a normal run is
     * untouched and only the hunt gets harder.
     *
     *   on the board          → two DIFFERENT guns, or shields
     *   already escaped once  → both, and heavier guns
     */
    {
      const w = _wantedHere;
      if (w) {
        const hard = (w.escapes ?? 0) > 0;
        // Two different guns: never the same barrel twice, so the
        // player has two charge clocks to read instead of one.
        const PAIR = hard ? ['laser_heavy', 'missile_basic']
                          : ['laser_basic', 'missile_basic'];
        /* Fitted BEFORE the generic "every bay gets a gun" loop below,
           on purpose: that loop only fills EMPTY bays, so arming him
           afterwards silently did nothing and he flew with two of the
           same starter laser. */
        PAIR.forEach((key, slot) => {
          if (slot >= _enemyShip.weaponSlots) return;
          if (_enemyShip.weapons[slot]?.defKey === key) return;
          /* UNBOLT WHAT THE LAYOUT CAME WITH FIRST. `installWeapon`
             refuses an occupied bay, so without this the hull kept its
             default starter laser in slot 0 and the "two DIFFERENT
             guns" rule quietly became "one different gun". */
          if (_enemyShip.weapons[slot]) _enemyShip.scrapWeapon(slot);
          _enemyShip.installWeapon(key, slot);
        });
        // …and a bubble, if he has already slipped a brig once.
        const sh2 = _enemyShip.getSystem('shields');
        if (hard) {
          if (sh2) { sh2.level = Math.max(sh2.level, 2); sh2.desiredPower = sh2.level; }
          else if (_enemyShip.addModule('shields')) {
            const ns = _enemyShip.getSystem('shields');
            if (ns) { ns.level = 2; ns.desiredPower = 2; }
          }
        } else if (!sh2 && !_enemyShip.getSystem('cloaking')) {
          /* Two guns OR a bubble — he has the guns, so a plain pirate
             who ended up with neither gets the bubble instead. */
          if (_enemyShip.addModule('shields')) {
            const ns = _enemyShip.getSystem('shields');
            if (ns) { ns.level = 2; ns.desiredPower = 2; }
          }
        }
      }
    }

    /* ── EVERY WEAPON BAY GETS A GUN (update42) ──────────────
       The second gun used to be gated on `elite || sector >= 2`, so a
       sector-1 Gunship flew with two weapon modules, four crew and ONE
       laser — and `assignStations` posted a gunner to the empty bay,
       where he sat at a dead console for the whole fight. If the hull
       has the bay, the bay is armed; sector and elite decide how GOOD
       the gun is, not whether it exists. */
    for (let slot = 1; slot < _enemyShip.weaponRooms.length; slot++) {
      if (_enemyShip.weapons[slot]) continue;
      if (slot === 1 && sector >= 2 && Math.random() < ENEMY_TORPEDO_ODDS) {
        _enemyShip.installWeapon('torpedo_launcher', slot);
        continue;
      }
      const heavy = elite && sector >= 2;
      _enemyShip.installWeapon(heavy ? 'laser_heavy' : 'laser_basic', slot);
    }
    /* ── THE YARD'S HABITS (update117) ─────────────────────────
       Before the balance rules below, so the module levels, the crew
       count and the reactor all follow what was fitted here. */
    // Phoenix: the first barrel is often better than the layout's.
    if (traits.gunUpgradeOdds && !_wantedHere && _enemyShip.weapons[0]?.defKey === 'laser_basic'
        && Math.random() < traits.gunUpgradeOdds) {
      _enemyShip.scrapWeapon(0);
      _enemyShip.installWeapon(sector >= 2 ? traits.gunLate : traits.gunEarly, 0);
    }
    /* Aquarius: a hospital ship — and a better medbay. Every Aquarius
       hull is DRAWN with one (section 304 holds the layouts to that), so
       there is nothing to fit, only to upgrade. */
    if (traits.medbayLevel) {
      const mb = _enemyShip.getSystem('medbay');
      if (mb) { mb.level = Math.max(mb.level, traits.medbayLevel); mb.desiredPower = mb.level; }
    }
    // Terra: a hotter drive (the spare reactor comes with the reactor rule below).
    if (traits.enginesBonus) {
      const en = _enemyShip.getSystem('engines');
      if (en) {
        en.level = Math.min(en.level + traits.enginesBonus, SYSTEM_DEFS.engines?.maxLevel ?? 8);
        en.desiredPower = en.level;
      }
    }
    /* SECTOR 1: ONE LEVEL OFF THE DRIVE (update218, jj: "zmniejszył bym o jeden lev moc silników, jeżeli jakiś
       statek ma 3 lub 2 lev silników") — less dodge, so the player's first shots land; the reactor rule below
       sizes to what is left. */
    if (sector === 1) {
      const en = _enemyShip.getSystem('engines');
      if (en && en.level >= 2) { en.level -= 1; en.desiredPower = en.level; }
    }

    if (_patrol) _fitPatrol(sector);
    _seatOrdnance(sector);

    // ── Balance rule: weapon module level EQUALS its gun's power
    //    cost (1-power gun → lvl-1 module, 2-power → lvl-2). ──
    _enemyShip.weapons.forEach((w, i) => {
      if (!w) return;
      const sys = _enemyShip.weaponSystemFor(i);
      if (!sys) return;
      sys.level        = w.powerCost;
      sys.desiredPower = sys.level;
    });
    // Gunless weapon modules idle at level 1
    _enemyShip.weaponRooms.forEach((r, i) => {
      if (!_enemyShip.weapons[i] && r.system) {
        r.system.level = 1; r.system.desiredPower = 0;
      }
    });

    // ── Balance rule: reactor level EQUALS the total power the ship
    //    needs to run every module at full (capped by the hull). ──
    const need = _enemyShip.systems
      .filter(s => s.type !== 'reactor')
      .reduce((a, s) => a + s.maxPower, 0);
    _enemyShip.reactor.level = Math.min(need, _enemyShip.reactor.maxLevel);
    /* Terra builds the reactor bigger than the ship needs (update117):
       spare power on the bar, which is what the player reads. */
    if (traits.reactorSpare) {
      const want = need + traits.reactorSpare;
      _enemyShip.reactor.maxLevel = Math.max(_enemyShip.reactor.maxLevel, want);
      _enemyShip.reactor.level = want;
    }
    _enemyShip._allocateDefaultPower();

    // Crew sized so every GUN has an operator (operator rule):
    // pilot + one gunner per installed weapon + 1 spare repairer.
    //
    // FLOORS (update38). A two-man crew meant a boarding party of three
    // walked onto an empty ship and the fight was over before it started.
    // Every hull now carries at least THREE, and a hull with two weapon
    // BAYS carries at least FOUR — the bays are what the ship has room
    // for, so the floor holds even when only one gun is fitted.
    const guns     = _enemyShip.weapons.filter(w => w).length;
    const gunRooms = _enemyShip.weaponRooms.length;
    const floor    = gunRooms >= 2 ? 4 : 3;
    /* A HAND FOR THE SHIELDS AND ONE SPARE (update97). The helm, the guns
       and the shield console now stay manned through the fight (combat.js,
       the posts that fight), so the crew counts them all and adds one
       hand who is free to repair and fight fires. */
    const shieldHand = _enemyShip.getSystem('shields') ? 1 : 0;
    /* …and a pilot at each hangar's launch console (update250): a carrier's fighters need a man each */
    const hangarHands = _enemyShip.systems.filter(sy => sy.type === 'hangar').length;
    const crewN    = Math.max(floor, 1 + guns + shieldHand + hangarHands + 1 + (elite ? 1 : 0), _patrol ? PATROL.CREW : 0);
    const _crew = makeEnemyCrew(crewN, _enemyShip.layoutKey, Save.getRun()?.sector ?? 1);
    if (_patrol) _veteranPatrol(_crew, sector);
    if (_first) _crew.forEach(c => { c.sidearm = null; c.sidearmRarity = null; });   // bare hands (update233)
    _crew.forEach(c=>_enemyShip.addCrew(c));
    _enemyShip.assignStations();
    if (!_patrol) _seatCaptives();
    /* Air for the people aboard, and the power to run it (update87) —
       LAST, after the captives: their carbonite bay is fitted in
       `_seatCaptives`, and sizing before it left a raider carrying
       prisoners one pip short (it was, before this package, too). */
    _enemyShip.sizeAirForCrew(crewN);
  }

  /* ── SOMEBODY ELSE'S PRISONERS (update72) ──────────────────
   *
   * "nieraz wrogi statek będzie przewoził więźniów, których będzie
   * można uratować" — the player's own idea, and the design document's
   * order of work: the cell first, the people in it afterwards.
   *
   * They are seated ONLY on a hull that has a brig, which is what
   * makes them findable rather than random: the module is drawn on the
   * enemy blueprint, so a player who has learned to read it knows
   * before he sends anybody across that there is something to send
   * them for. No brig, no captives, however the dice fall.
   *
   * Not on a boss and not on a derelict: a boss fight is its own
   * contract, and a hulk with nobody alive aboard is looted, not
   * boarded.
   */
  /* ── THE PATROL'S TEETH (update231, jj: „ten przeciwnik jest mocny, więc
   *  trzeba mieć dobry statek, rozbudowaną załogę i kapitana; dobrze by było
   *  dodać mu jeden moduł hangaru z myśliwcem i kapitana oczywiście dobrego,
   *  załoga dobra, broń srebrna, gold"). Two shield layers, the beam, two
   *  good guns; the crew below, the captain in `_startCombat`. Her HANGAR
   *  with a fighter waits for the fighters (design of 25.10: a 2-bay hangar,
   *  a fighter of 4 modules) and a hull with two free bays side by side. Before the balance rules: they size the reactor to it. */
  function _fitPatrol(sector) {
    const E = _enemyShip, lv = (t, n) => { const s = E.getSystem(t); if (s) { s.level = n; s.desiredPower = n; } };
    const pick = (arr) => arr[Math.max(0, Math.min(arr.length - 1, sector - 1))];
    lv('shields', PATROL.SHIELD_LEVEL);
    lv('tractor', pick(PATROL.TRACTOR_LEVEL));
    const guns = sector >= 2 ? PATROL.GUNS_LATE : PATROL.GUNS_EARLY;
    guns.forEach((key, slot) => {
      if (slot >= E.weaponSlots || E.weapons[slot]?.defKey === key) return;
      if (E.weapons[slot]) E.scrapWeapon(slot);
      E.installWeapon(key, slot);
    });
  }
  /** Veterans: three trades at 2, one of them mastered; everybody armed, silver or gold. */
  function _veteranPatrol(crew, sector) {
    const cap = (typeof MAX_SKILL_LEVEL !== 'undefined') ? MAX_SKILL_LEVEL : 3;
    crew.forEach(c => {
      const sk = Utils.shuffle(Object.keys(SKILL_DEFS)).slice(0, 3);
      sk.forEach((k, n) => { if (c.skills[k]) c.skills[k].level = Math.max(c.skills[k].level, Math.min(cap, n === 0 ? 3 : 2)); });
      if (typeof CrewArms !== 'undefined') {
        c.sidearm = c.sidearm || CrewArms.rollEnemy(Math.max(2, sector), true);
        c.sidearmRarity = Utils.pick(PATROL.RARITY);
      }
    });
    return crew;
  }

  /* ── LAUNCHERS ONLY FROM AN ARTILLERY BAY — THE ENEMY TOO (update233, jj 13.11: „czy wróg potrzebuje
   *  modułu artylerii do rakiet i torped — tak"). Since update228 your missiles and torpedoes fire only
   *  from an Artillery module; the enemy kept his in a weapons bay. Now the bay that carries his launcher
   *  BECOMES his artillery bay (same room, same count of guns — the hull is not redrawn), so you can see
   *  it and shoot it. One launcher to a hull, as yours: a second one is swapped for a laser. A boss is
   *  left as drawn. */
  function _seatOrdnance(sector) {
    const E = _enemyShip;
    if (!E || E.isPlayer || BossManager.isActive) return;
    const ord = [];
    E.weapons.forEach((w, i) => { if (w && Ship.isOrdnance(w.defKey) && E.weaponRoomFor(w)?.type !== 'artillery') ord.push({ key: w.defKey, slot: i }); });
    if (!ord.length) return;
    const filler = sector >= 2 ? 'laser_heavy' : 'laser_basic';
    let art = E.rooms.find(r => r.type === 'artillery');
    const artBusy = () => E.weapons.some(w => w && E.weaponRoomFor(w)?.type === 'artillery');
    // every launcher but the one that gets the bay → a laser, where it stood (before any slot moves)
    const keep = (art && artBusy()) ? null : ord[0];
    ord.forEach(o => { if (o === keep) return; E.scrapWeapon(o.slot); E.installWeapon(filler, o.slot); });
    if (!keep) return;
    E.scrapWeapon(keep.slot);
    if (!art) {
      const room = E.weaponRooms[keep.slot];
      if (!room || room.type !== 'weapons') { E.installWeapon(filler, keep.slot); return; }
      const old = room.system, at = E.systems.indexOf(old);
      if (at >= 0) E.systems.splice(at, 1);
      room.type = 'artillery';
      const sys = new ShipSystem('artillery', 1);
      sys.power = 0; sys.desiredPower = 0;
      room.system = sys;
      E._fitSystemToRoom(sys, room);
      E.systems.push(sys);
      E._reslotGuns();                         // the artillery bay is always the last slot
      art = room;
    } else {
      E.installWeapon(filler, keep.slot);      // his own bay was empty: the launcher moves in, a laser fills the gap
    }
    E.installWeapon(keep.key, E.weaponRooms.indexOf(art), { force: true });
  }

  const CAPTIVE_CHANCE = 0.45;
  function _seatCaptives() {
    if (!_enemyShip || BossManager.isActive) return 0;
    if (Math.random() >= CAPTIVE_CHANCE) return 0;
    /* ── AND THE CELL BLOCK IS FITTED WITH THEM ───────────────
     *
     * No enemy layout ships with a brig — the first version of this
     * asked for one and got nothing, on every hull in the game, so
     * captives could never appear at all. The deliberate-breakage run
     * is what said so: two reverts about the seating rate could not be
     * told apart, because the answer was always zero.
     *
     * A hull that is carrying prisoners has a cell block, so it gets
     * one HERE — into the bay `_spawnEnemy` strips when the loadout
     * rolls no shields, which is exactly the "free for something else"
     * that note above it promises. The player can read it off the
     * enemy blueprint before he sends anybody across, which is what
     * makes the rescue a decision rather than a surprise.
     */
    let brig = _enemyShip.getSystem('carbonite');
    if (!brig) {
      /* A HULL RUNNING PRISONERS GAVE SOMETHING UP FOR THE CELLS.
         No enemy layout has a spare compartment, so one is taken — the
         shield bay first, then the softer modules. That is a trade the
         player can SEE: a ship carrying people is a ship with a hole
         in its defences, and boarding it is the easier fight as well
         as the one worth having. The reactor, the drive, the cockpit
         and the guns are never touched; a hull that cannot fly is not
         an encounter. */
      /* ── AN EMPTY BAY, AND NOTHING ELSE ──────────────────────
       *
       * Two versions of this were wrong before the tests stopped them,
       * and both were wrong the same way: they took a module the enemy
       * was USING. Stripping the shield bay quietly disarmed half the
       * enemies in the game (three tests said so within a minute);
       * falling back to "any soft module" then started eating cloaks,
       * and the loadout statistics said so on the next run.
       *
       * So: the cells go in a bay that is already bare — the one
       * `_spawnEnemy` leaves when the loadout rolls neither shields nor
       * a cloak. Nothing is taken from the fight, the frequency rides
       * on a roll that already exists, and it reads on the blueprint:
       * a hull with no bubble and no shimmer might be carrying people
       * instead. If there is no free bay there are no prisoners, which
       * is the right answer rather than a compromise. */
      const room = _enemyShip.rooms.find(r => r.type === 'empty');
      if (!room) return 0;
      if (!_enemyShip.addModuleAt('carbonite', room.id)) return 0;
      brig = _enemyShip.getSystem('carbonite');
      if (brig) { brig.level = 1; brig.desiredPower = 1; }
    }
    if (!brig) return 0;
    const room = _enemyShip.getRoomById(brig.roomId);
    if (!room) return 0;
    /* ONE PER LEVEL, exactly like your own cells (update63's rule) —
       the module says how many it can hold and nothing else does. */
    const n = Utils.randInt(1, Math.max(1, brig.level) + 1);
    let seated = 0;
    for (let i = 0; i < n; i++) {
      const c = new CrewMember({ isPlayer: false, isPrisoner: true });
      c.roomId = room.id; c.homeRoomId = room.id;
      c.x = room.cx + Utils.randFloat(-12, 12);
      c.y = _enemyShip.floorWalkY(room.floor, room.cy);
      _enemyShip.addCrew(c, true);
      /* AND INTO A SLAB (update93): their prisoners are kept the way
         ours are. A bay with no slab left for him (no power for it)
         leaves him sitting thawed in the bay, as before. */
      _enemyShip.freezeCaptive(c);
      seated++;
    }
    return seated;
  }

  /** Start combat vs a fresh enemy. In a nebula BOTH ships run at −2 power. */
  function _startCombat(difficulty, nebula = false, opts = {}) {
    /* F5 IN A FIGHT IS NOT A WAY PAST IT (update253, jj 22.11: „jak daję F5 podczas walki, to jest zrobione tak, jakby
       ten punkt [był zaliczony] — przy F5 powinno dać walkę od początku"). The node is marked on arrival and the ship
       saved before the fight; the fight itself is written down here and struck off when it ends. A reload with it
       still written down starts it again, from the beginning (`_continueRun`). */
    _markFight(difficulty, nebula, opts);
    if (typeof ModuleTips !== 'undefined') ModuleTips.beginFight();      // update304: the cards' clock
    /* A NEW FIGHT GIVES THE ORDERS BACK (update53). Once per fight is
       the rule, so "the fight" has to be a real boundary — and it is
       this line, the one place every gun duel begins. */
    Commander?.resetOrders?.();
    Chips?.resetRunning?.();        // a new fight: no tablet still running (update99)
    /* ── A MAN WHO GOT AWAY ONCE COMES BACK HEAVIER (update67) ──
     *
     * The poster on this node carries `escapes`, and that one number
     * buys him everything: a better hull and heavier crew HERE, more
     * levels and chips on his commander below, and a bigger price on
     * the board. The player's decision, and the right one — a re-listed
     * pirate who was only DEARER would be free money for a crew that
     * has already beaten him.
     *
     * Read BEFORE the hull is spawned, because the hull is the half
     * that has to change first. */
    const escapee = _wantedOnThisNode();
    if (escapee && escapee.escapes > 0) difficulty = 'hard';
    /* THE FIRST FIGHT OF A RUN IS A LESSON (update233, przegląd dema 2: „pierwsza walka dalej brutalna —
       bez komendanta, broń ręcznie: kadłub 22 → 9, jeden załogant zginął"). The run counts its fights;
       the first one in sector 1 (not an elite, a wanted man, the patrol or a boss) gets `FIRST_FIGHT`. */
    const _runNow = Save.getRun();
    const _first = opts.first ? true : !!_runNow && (_runNow.fights ?? 0) === 0 && (_runNow.sector ?? 1) === 1 && difficulty === 'normal'
      && !opts.patrol && !BossManager.isActive && !_sectorMap?.current?.()?.wantedId;
    /* THE FIRST TWO SHIPS OF THE FIRST CONTRACT DO NOT RUN (update394, jj 27.12: „w 1. wyprawie zrób tak, że te 2 statki, 2 pierwsze
       walki, nie uciekają — bo jak uciekną, ktoś nie będzie miał itemów”): their salvage is what the school port is bought with.
       However it goes for them — beaten, bored, one man left — they stay (combat.js reads `noEscape`). */
    const _stay = !!opts.stay || (!!_runNow && (_runNow.fights ?? 0) < FIRST_STAY && !opts.patrol && !BossManager.isActive
      && typeof Story !== 'undefined' && Story.current?.()?.id === 'ch1');
    if ((_first && !opts.first) || (_stay && !opts.stay)) _markFight(difficulty, nebula, { ...opts, first: _first, stay: _stay });      // F5 in it: the lesson again, and the same ship (update393)
    if (_runNow) Save.updateRun({ fights: (_runNow.fights ?? 0) + 1 });
    _spawnEnemy(difficulty, { patrol: !!opts.patrol, first: _first });
    _nebulaCombat   = nebula;
    _surrenderAsked = false;
    _enemySealed    = false;
    _derelictOffered = false;
    _boardingParty = null; _enemyParty = null; _counterBoarded = false; _strandedSaid = false;
    _setSalvage(null); _leaveWarnT = 0;
    _playerShip.reactor.penalty = nebula ? 2 : 0;
    _enemyShip.reactor.penalty  = nebula ? 2 : 0;
    /* …and the budget is settled NOW, not on the next frame: a frame
       drawn in between showed the reactor at "-1/6" (update98). */
    _playerShip.reflowPower();
    // The player's power layout CARRIES OVER between fights — it used
    // to be wiped back to defaults every battle, undoing whatever they
    // had set up. Only a ship that has never been configured (fresh
    // run) gets the automatic spread. The enemy always re-rolls.
    if (!_playerShip.hasPowerPreference()) _playerShip._allocateDefaultPower();
    _enemyShip._allocateDefaultPower();
    /* ── OUR BUBBLE IS WHATEVER WE BROUGHT (update97) ─────────
     * It used to fill to the top the moment we jumped in — jj: "jak nie
     * jest załadowana to nie jest, a jak jest 1, 2, 3 to jest; ten sam
     * stan". The layers carry over from the last place; only the lesson
     * debt starts again at zero, as it always has.
     *
     * HIS CREW IS AT ACTION STATIONS, AND HIS SHIELDS ARE UP — most of
     * the time. jj saw every enemy caught napping. Now they are at their
     * posts with the bubble full, and one fight in ENEMY_SURPRISE_ODDS
     * they are not: crew wherever they were, emitters cold. */
    _playerShip.resetShieldDebt();
    /* Only a ship you jump in on can be caught napping: one that hailed
       you, set a trap or refused a parley has been watching you come. */
    const surprised = !!opts.canSurprise && !opts.ambush && Math.random() < ENEMY_SURPRISE_ODDS;
    CombatManager.enemySurprised = surprised;
    if (!surprised) {
      _enemyShip.prechargeShields();
      _enemyShip.snapToStations();
    } else {
      _enemyShip.resetShieldDebt();
      UI.notify('They were not ready for you — crews off station, emitters cold.', 'good');
    }
    /* ── UNLESS YOU SHOOK HIS HAND FIRST (update70) ───────────
     *
     * The third door of the parley: you accepted the trade and opened
     * fire while his emitters were still down. He starts with NO
     * bubble at all — it charges from zero like any other knocked-out
     * shield — and that is the whole prize. His guns start uncharged
     * because every gun does, on both sides, in the four lines above.
     *
     * Done HERE, inside the one function that arms a fight, so there
     * is no window in which the shields are up and something else has
     * to take them down again. */
    if (opts.ambush && _enemyShip) {
      const ss = _enemyShip.getSystem('shields');
      if (ss) { ss._shieldBars = 0; ss._shieldTimer = 0; }
      UI.notify('His emitters are still down — hit him NOW.', 'warn');
    }
    // …but GUNS are NOT: charging starts when the battle does
    [_playerShip, _enemyShip].forEach(sh => sh.weapons.forEach(w => {
      if (w) { w.charge = 0; w.armed = false; w.loaded = false; }   // a new fight: every gun from empty (update308: a held missile too)
    }));
    // Unburied corpses begin to rot once a new fight starts
    _playerShip.markCombatStart();
    _playerShip.weapons.forEach(w => { if (w) { w.targetRoom = null; w.queuedShot = false; } });

    /* ── THE OTHER SIDE HAS A COMMANDER TOO (update50) ────────
       Not every ship: a lone scout in sector 1 is a lone scout. The
       further in, the likelier — and the boss always has one. He is
       seated here and cleared the moment the fight ends, so he can
       never pay bonuses to the next enemy. */
    if (typeof Commander !== 'undefined' && Commander.rollEnemy) {
      const sec = Save.getRun()?.sector ?? 1;
      /* HIS NODE MEANS HE IS HERE (update66). Not every ship has a
         commander — a lone scout in sector 1 is a lone scout — but a
         node with a poster on it is not an ordinary fight, and rolling
         "no commander" there would put the player on the square he
         flew across the sector for and give him nobody to catch. */
      const posted = !BossManager.isActive && !!_sectorMap?.current?.()?.wantedId;
      const chance = (BossManager.isActive || posted)
        ? 1 : Math.min(0.55, 0.12 + sec * 0.12);
      let boss = Math.random() < chance
        ? Commander.rollEnemy(sec, BossManager.isActive ? { level: 6 + sec } : {})
        : null;
      if (ALLY.on && boss && !BossManager.isActive && !opts.patrol && boss.race === Base.corp?.() && ['combat', 'elite'].includes(_sectorMap?.current?.()?.type))
        boss = Commander.rollEnemy(sec, { race: Utils.pick(CORP_KEYS.filter(c => c !== boss.race)) });      // a red node is a fight, never a cousin
      if (_first) boss = null;                           // the first fight: a lone scout (update233)
      /* THE PATROL ALWAYS HAS ONE, AND A GOOD ONE (update231). */
      if (opts.patrol) boss = Commander.rollEnemy(sec, { level: PATROL.CAPTAIN_LEVEL + 2 * sec,
                                                         name: Utils.pick(['Cdr. Varga', 'Cdr. Okafor', 'Cdr. Lindqvist', 'Cdr. Moreau', 'Cdr. Sato']) });
      /* ── A NAME OFF THE LIST (update64) ───────────────────
       *
       * A rolled commander is sometimes somebody the yard is already
       * looking for. He is not a COPY of that record — he carries its
       * `wantedId`, and every price and every state change downstream
       * goes back through `Save.wantedById`. The design names two
       * copies of one pirate as this package's biggest risk, and this
       * is the line where that would have happened.
       *
       * Never the boss: the contract boss is his own fight.
       */
      if (boss && !BossManager.isActive && !opts.patrol) boss = _seatWantedPirate(boss, sec);
      /* A SHIP OF YOUR HOUSE DOES NOT FIGHT YOU (update327): she trades instead */
      if (_houseMeets(boss, opts)) {
        Commander.setEnemy(null);
        _enemyShip = null; _clearFight();
        _event = _houseEvent(boss);
        STATE = 'event'; _beginFade();
        return;
      }
      Commander.setEnemy(boss);
      if (boss && _enemyShip) {
        _enemyShip.commander = boss;
        Commander.reseatMaxHp?.(_enemyShip.crew);
      }
      if (_enemyShip) _enemyShip.syndicate = !!(Commander.SYNDICATE?.on && (opts.syndicate || boss?.wantedId));   // whose skull she flies (update383)
    }

    STATE = 'combat'; _beginFade(); _combatTimer = 0; _combatFired = false;
    _playerShip.seatAgainst?.(_enemyShip); _isoOpen();     // update389; both of them modelled: this fight is in 3D (update403)
    CombatManager.begin(_playerShip, _enemyShip, difficulty === 'hard' ? 'hard' : _difficulty());
    CombatManager.noEscape = _stay;                                   // update394
    if (typeof Drill !== 'undefined' && !opts.patrol) CombatManager.school = Drill.schoolFight(_sectorMap);      // …and a school fight begun again after F5 is one still
    /* SHE TALKS FIRST (update231): js/patrol.js runs the calls. */
    if (opts.patrol && typeof Patrol !== 'undefined') {
      Patrol.begin(CombatManager);
      Save.updateRun({ patrolSector: Save.getRun()?.sector ?? 1 });
      UI.notify('LUNAR PATROL — a cruiser comes alongside and locks a TRACTOR on you.', 'warn');
    }
    /* BOTH CLOSED, THEN OPEN (update118): he drops out of his jump, and
       the roofs come off for the fight. With the films off: open now. */
    if (typeof JumpScene !== 'undefined') JumpScene.arrive(_playerShip, _enemyShip);
    /* The field is the fight's (update100): begin() cleared any old one,
       end() will clear this one, whichever way the fight ends. */
    if (opts.asteroids) {
      CombatManager.startAsteroidField();
      UI.notify('ASTEROID FIELD — rocks will fall on both ships. Watch for the marked room.', 'warn');
    }
    Audio.resume(); Audio.playMusic('combat');
    if (nebula) UI.notify('NEBULA — both ships at −2 power', 'warn');
  }

  /* ══ THE BLACK MARKET (update70) ═══════════════════════════
   *
   * The other side of a bad name. Until now karma below the middle was
   * all penalty — dearer fuel, dearer hands, closed docks — and the
   * player asked for something on the other side of it: "ze zla karma
   * dowodca bedzie mogl handlowac z piratami… jezeli bedzie handlowal
   * to nie ma walki".
   *
   * ONLY with a man off the wanted board. That is what makes it a
   * decision instead of a discount: the crate in his hold and the
   * bounty on his head are the same trip, and you cannot have both.
   *
   * WHO may deal is `Commander.pirateWillDeal` — which is the port
   * surcharge band, not a new threshold. The same reputation that
   * costs you at the pump is the one that gets you through his airlock.
   */
  function _parleyRefusal() {
    if (BossManager.isActive) return 'boss';
    const w = _wantedOnThisNode();
    if (!w) return 'not a poster';
    if (typeof Commander === 'undefined' || !Commander.pirateWillDeal) return 'no commander code';
    if (!Commander.active?.()) return 'nobody in the chair';
    /* ACT IV'S A CROOK'S BARGAIN (update316, `parley`): in its contract he talks to any captain */
    const sch = (typeof Story !== 'undefined') ? Story.current?.() : null;
    const forced = !!(sch?.parley && !Story.isDone(sch.id));
    if (!forced && !Commander.pirateWillDeal()) return 'your name is too clean for him';
    return null;
  }

  /**
   * Three doors, and the player picked the third one himself.
   *
   * TRADE            — his hold opens, and the bounty goes with him.
   * REFUSE           — the fight that was always going to happen.
   * ACCEPT AND STRIKE— you say yes and shoot: he comes in with his
   *                    shields down, and (since update135) it EARNS you
   *                    five karma — a crook conned a crook; the karma
   *                    is what closes the next pirate's door.
   *
   * Returns true when the parley has taken over the turn.
   */
  function _maybeParley(difficulty = 'normal') {
    if (_parleyRefusal()) return false;
    const w = _wantedOnThisNode();
    const cap = Commander.active();
    const conned = Commander.KARMA?.CON_A_CROOK ?? 5;
    _runCount('parleys');                                  // Act IV's A CROOK'S BARGAIN (update316)
    _event = {
      title: `${w.name} opens a channel`,
      speaker: { rec: w, name: w.name, role: 'WANTED', hostile: true },
      text: `He knows the yard wants him and he knows what your name is worth `
          + `these days. "Nobody has to shoot," he says. "I am carrying more than `
          + `I can move." His hold is open — and so are his shield emitters, `
          + `while you are talking.`,
      choices: [
        { label: `Trade with him — his ${w.bounty} CC bounty goes`,
          result: { blackMarket: w.id } },
        { label: 'Refuse — you came for him',
          result: { combat: difficulty } },
        { label: `Accept, then open fire (+${conned} karma)`,
          result: { combat: difficulty, ambush: true, karma: conned } },
      ],
    };
    STATE = 'event';
    return true;
  }

  /** A passenger comes aboard: one of ours to every hazard, nobody's to order (update162). */
  function _boardPassenger(j) {
    if (!_playerShip) return null;
    const man = new CrewMember({ name: j.client, race: j.race ?? 'terra', isPlayer: true, isPassenger: true, jobId: j.id });
    const room = _playerShip.getSystem('piloting')?.roomId ? _playerShip.getRoomById(_playerShip.getSystem('piloting').roomId) : _playerShip.rooms[0];
    if (room) {
      const [sx, sy] = _playerShip.stationSpot(room);
      man.x = sx + 14; man.y = sy; man.roomId = room.id; man.homeRoomId = room.id;
    }
    _playerShip.addCrew(man, true);
    UI.notify(`${man.name} is aboard — a seat on the bridge, ${Base.jobWhere?.(j) ?? ''}.`, 'info');
    return man;
  }

  /** THE CONVICTS GO INTO THE SLABS (update163): one each, as the brig takes a
   *  captive. A bay with no power is a door they start working — the rule
   *  every cell keeps (`Ship.prisonerTick`). */
  function _boardConvicts(j) {
    if (!_playerShip) return 0;
    let n = 0;
    (j.convicts ?? []).forEach((c, k) => {
      const rec = { id: `cv_${j.id}_${k}`, name: c.name, race: c.race ?? 'terra', bounty: 0, jobId: j.id, level: 3 };
      if (!_playerShip.takePrisoner(rec)) {
        _playerShip.prisoners.push({ id: rec.id, name: rec.name, bounty: 0, wantedId: null, jobId: j.id, race: rec.race, level: 3, escapeT: 0, warned: false });
      }
      n++;
    });
    /* The bay is lit for them as far as the reactor has spare units — the
       crew would not lock a man in a cold slab. What it cannot light, the
       player is told (and the cell door starts its clock). */
    const bay = _playerShip.getSystem('carbonite');
    if (bay) {
      const want = Math.min(bay.level, _playerShip.prisoners.length + _playerShip.frozenCrew().length);
      for (let g = 0; g < 8 && bay.power < want; g++) {
        const before = bay.power;
        _playerShip.setPower('carbonite', bay.power + 1);
        if (bay.power === before) break;
      }
    }
    const short = _playerShip.prisoners.length - _playerShip.carboniteCapacity();
    if (n) UI.notify(short > 0
      ? `${n} convict${n > 1 ? 's' : ''} for ${j.client} aboard — the carbonite bay needs ${short} more unit${short > 1 ? 's' : ''} of power, or they start on the doors.`
      : `${n} convict${n > 1 ? 's' : ''} for ${j.client} in your slabs — keep the carbonite bay powered.`, short > 0 ? 'warn' : 'info');
    return n;
  }

  /** THE WAY TO EVERY JOB IN THIS SECTOR IS ON THE MAP (update163, jj): the
   *  lane to its port — or to the prison, for a transport — is known. */
  function _revealJobRoutes() {
    if (!_sectorMap?.revealRoute) return [];
    const sector = _sectorMap.sector, ids = new Set();
    Base.runJobs?.().filter(j => j.state === 'aboard' && j.sector === sector).forEach(j => {
      if (j.kind === 'convict') { const p = _sectorMap.prisonNode?.(); if (p) ids.add(p.id); return; }
      _sectorMap.nodes.filter(n => n.type === 'store' && (j.port === 'any' || n.portType === j.port)).forEach(n => ids.add(n.id));
    });
    return ids.size ? _sectorMap.revealRoute([...ids]) : [];
  }

  /* ── THE WARDEN'S SECRET (update166) ───────────────────────────
     A cache: a dock with no danger and a rich hold. A silent wreck: a
     derelict with its clock. A quiet berth: a port with no customs that
     never shuts its dock on anybody. */
  function _havenize(st) {
    if (!st) return st;
    st.haven = true; st.name = 'Quiet Berth';
    st.refusal = () => null;                    // nobody here asks who you are
    return st;
  }
  function _openSecret(node) {
    const sector = Save.getRun()?.sector ?? 1;
    if (node.secretKind === 'haven') {
      _station = _havenize(new Station(sector, Date.now(), { type: 'outpost' }));
      _station.nodeId = node.id;
      UI.notify('A quiet berth — no customs, no questions.', 'good');
      _deliverJobs(_station);
      STATE = 'station'; _beginFade();
      if (typeof JumpScene !== 'undefined' && JumpScene.active()) { _stationOpenPending = true; } else _openPort(true);
      _saveShip();
      return;
    }
    const cache = node.secretKind === 'cache';
    UI.notify(cache ? "The smugglers' cache — nobody home, and a hold nobody has touched." : 'A silent wreck, where the warden said it would be.', 'good');
    _beginDocking(sector, { seconds: cache ? 90 : 50, rich: cache, hazard: false,
                            title: cache ? "DOCKING WITH THE SMUGGLERS' CACHE" : 'DOCKING WITH THE SILENT WRECK' });
  }

  /* ── THE PRISON (update163) — see prisonview.js ─────────────── */
  function _openPrison(node, arriving = false) {
    if (typeof Prison === 'undefined' || typeof PrisonView === 'undefined') { UI.notify('The prison will not answer the hail.', 'warn'); return; }
    _fighterHome();
    const run = Save.getRun();
    /* The same block on every visit to this node — what you asked and what
       you bought there stays asked and bought while you are in the sector. */
    if (!_prison || _prison.nodeId !== node.id || _prison.sector !== (run?.sector ?? 1)) {
      const seed = ((run?.seed ?? 0) ^ (Number(String(node.id).replace(/\D/g, '')) * 2654435761)) >>> 0;
      _prison = Prison.make(run?.sector ?? 1, seed);
      _prison.nodeId = node.id;
    }
    PrisonView.open(_prison, _playerShip, { hidden: () => _sectorMap?.hiddenNodes?.().length ?? 0,
                                            secret: () => _secretToTell() != null });
    /* SHE LANDS AT THE BLOCK AND LIFTS OFF FROM IT (update214, jj: "start i lądowanie wszędzie —
       baza, porty, więzienie"): the port's sequence, at the block's berth — arriving from the lane,
       not walking back up the gangway */
    _prisonLeaving = false;
    if (arriving && typeof DockArt !== 'undefined' && DockArt.PORT_SEQ?.on !== false) DockArt.arrive?.();
    else DockArt?.endSequence?.();
    STATE = 'prison'; _beginFade();
    Audio.playMusic('station');
    _saveShip();
  }
  /** The sector whose secret the warden can still tell of, or null (update213). */
  function _secretToTell() {
    const ss = SectorMap.secretSector?.(_sectorMap?.finalSector ?? 3), run = Save.getRun?.();
    return (ss != null && ss > (run?.sector ?? 1) && run?.secretTold !== ss) ? ss : null;
  }
  let _prisonLeaving = false;
  function _updatePrison(dt) {
    if (_playerShip) { _playerShip._docked = true; try { _playerShip.update(dt); } finally { _playerShip._docked = false; } }   // at the block's gate: docked (update291)
    if (typeof JumpScene !== 'undefined' && JumpScene.active()) return;
    if (_prisonLeaving) {                 // nothing answers while she lifts off (update214)
      if (typeof DockArt === 'undefined' || DockArt.departDone()) { _prisonLeaving = false; DockArt?.endSequence?.(); _leavePrison(); }
      return;
    }
    const a = PrisonView.update(dt);
    if (!a) return;
    const sector = Save.getRun()?.sector ?? 1;
    if (a.act === 'hand') {
      const r = Base.handOver(_playerShip, a.id, sector);
      UI.notify(r.message, r.ok ? 'good' : 'warn');
      if (r.ok && r.pay > 0) Audio.sfx.scrapCollect?.();
      if (r.ok) _saveShip();
    } else if (a.act === 'ask') {
      const who = PrisonView.suspects().find(x => x.id === a.id);
      if (!who || PrisonView.askRefusal(a.id)) return;
      _sectorMap.revealAll();
      _prison.asked = true;
      const r = Base.handOver(_playerShip, a.id, sector);
      UI.notify(`${who.name} talks — every lane of sector ${sector} is on your map.${r.ok && r.pay ? ` Signed in after: +${r.pay} CC.` : ''}`, 'good');
      _saveShip();
    } else if (a.act === 'warden') {
      if (PrisonView.wardenRefusal()) return;
      const price = Prison.wardenPrice(sector), run = Save.getRun();
      Save.updateRun({ scrap: Math.max(0, (run.scrap ?? 0) - price) });
      const n = _sectorMap.hiddenNodes().length;
      _sectorMap.revealAll();
      /* THE SECRET IS IN THE NEXT SECTOR (update213): he tells where; it is on the chart when you get there */
      const ss = _secretToTell();
      if (ss != null) Save.updateRun({ secretTold: ss });
      _prison.sold = true;
      UI.notify(`The warden marks your chart — ${n} place${n === 1 ? '' : 's'} you had not seen${ss != null ? `, and something hidden off the lanes in sector ${ss}` : ''}. −${price} CC.`, 'info');
      _saveShip();
    } else if (a.act === 'depart') {
      if (typeof DockArt !== 'undefined' && DockArt.depart && DockArt.PORT_SEQ?.on !== false) {
        DockArt.depart(); _prisonLeaving = true; Audio.sfx?.uiClick?.();
        return;
      }
      _leavePrison();
    }
  }
  function _leavePrison() {
    PrisonView.close();
    STATE = 'map'; _beginFade();
    _showShipAfterTakeOff();
    Audio.playMusic('explore');
    _saveShip();
  }

  /** THE JOBS THIS PORT SIGNS FOR (update161) — see Base.deliverJobs. */
  function _deliverJobs(station) {
    const sector = Save.getRun()?.sector ?? 1;
    const out = Base.deliverJobs?.(station, _playerShip, sector) ?? [];
    out.forEach(r => {
      if (r.ok) { UI.notify(r.job.kind === 'vip' ? `${r.job.client} steps off — +${r.job.pay} CC${r.job.depositPaid ? ` and your ${r.job.depositPaid} CC deposit` : ''}.` : `Delivered: ${r.job.client}'s ${r.job.crates} sealed crate${r.job.crates > 1 ? 's' : ''} — +${r.job.pay} CC${r.job.depositPaid ? ` and your ${r.job.depositPaid} CC deposit` : ''}.`, 'good'); Audio.sfx.scrapCollect?.(); Audio.stinger('job'); }
      else UI.notify(`${r.job.client} will not sign: ${r.job.why}. The job has failed — ${r.job.depositPaid != null ? `the ${r.job.depositPaid} CC deposit is lost` : `fine ${r.job.fine} CC at home`}.`, 'alert');
    });
    return out;
  }
  /** The contract is over: what was not delivered is settled (update161). */
  function _settleJobs() {
    const rep = Base.settleJobs?.(_playerShip, _commander) ?? [];
    rep.forEach(r => UI.notify(r.job.story ? `Job failed — ${r.job.client}: ${r.job.why}. No fine; the chapter waits.`      // a chapter's job (update299)
      : `Job failed — ${r.job.client}: ${r.job.why}. ${r.job.depositPaid != null ? `Deposit ${r.lost} CC lost` : `Fine ${r.fine} CC`}${_commander ? `, karma ${Base.jobKarma ? Base.jobKarma(r.job) : r.job.kind === 'vip' ? Base.VIP_KARMA : Base.JOB_KARMA}` : ''}.`, 'alert'));
    if (rep.length && _commander) Base.saveCommander?.(_commander);
    return rep;
  }

  let _customsCard = null;      // update366: what customs took, over the promenade till clicked
  /** Customs at the port's door (update90a) — see Station.customs. */
  function _customs(station) {
    const run = Save.getRun();
    if (!run || !station?.customs) return null;
    const purse = { scrap: run.scrap ?? 0 };
    const r = station.customs(_playerShip, purse);
    if (!r) return null;
    Save.updateRun({ scrap: purse.scrap });
    _syncAmmo(); _syncFuel();          // the HUD mirrors of the hold
    UI.notify(`Customs seized ${r.seized.length > 1 ? r.seized.length + ' crates of contraband' : 'the ' + r.seized[0]}.`, 'alert');
    if (r.paid) UI.notify(`Fine: ${r.paid} CC taken.`, 'alert');
    if (r.taken.length) {
      UI.notify(`Short of the fine — they took ${r.taken.map(t => t.label).join(', ')} instead.`, 'alert');
    }
    /* …AND A CARD OVER THE PROMENADE TILL IT IS CLICKED (update366, jj: „w porcie, jak kontrabandę zabierają, musi być info
       dla gracza, aby widział, że to się stało”): the notices went by under the docking film */
    _customsCard = ['CUSTOMS OPENED YOUR HOLD',
      `They found contraband and took it: ${r.seized.join(', ')}.`
      + (r.paid ? ` Fine: ${r.paid} CC.` : '') + (r.taken.length ? ` Short of the fine, they took ${r.taken.map(t => t.label).join(', ')} too.` : '')
      + ' Honest ports search every hold — sell contraband at a black market, or bribe your way past a scanner.'];
    return r;
  }

  /**
   * Open his hold. A `Station` with a flag — the same counter, the
   * same hold probe, the same buy methods; what changes is the stock
   * and the price. Building a second shop screen for this would have
   * been two shops to keep in step for the rest of the project.
   */
  function _openBlackMarket(wantedId) {
    const w = (typeof Save !== 'undefined' && Save.wantedById)
      ? Save.wantedById(wantedId) : null;
    _station = new Station(Save.getRun()?.sector ?? 1, Date.now(),
                           { blackMarket: true, owner: w?.name });
    /* HE SAILS AWAY WITH HIS PRICE ON HIM. The poster stays up — you
       can hunt him on another contract — but this meeting is spent,
       and the node is not a fight any more. That IS the cost of the
       trade, and the player set it: "handel z nim jest, ale wtedy
       schodzi Ci nagroda". */
    const node = _sectorMap?.current?.();
    if (node) node.wantedId = null;
    _portMode = false;            // his hold is not a port: no promenade (update143)
    STATE = 'station'; _beginFade();
    UI.openStation(_station, _playerShip);
    if (w) UI.notify(`${w.name} will be gone before the yard hears of this.`, 'warn');
  }

  /** 35%: hostiles hail you and demand tribute instead of fighting */
  function _maybeNegotiate(difficulty, nebula) {
    const run = Save.getRun();
    const toll = 15 + (run?.sector ?? 1) * 10;
    const choices = [
      { label: `Pay ${toll} CC tribute`, result: { scrap: -toll } },
    ];
    if (_playerShip.crew.length > 1) {
      /* Handing one of your own to a raider to save the rest is the
         worst thing on the karma table that is not an evacuation. */
      choices.push({ label: 'Hand over a crew member',
                     result: { loseCrew: true,
                               karma: Commander?.KARMA?.KILL_HELPLESS ?? -10 } });
    }
    choices.push({ label: 'Refuse — battle stations!', result: { startPending: true } });
    _pendingCombat = { difficulty, nebula };
    _event = {
      title: 'Hailing Frequencies',
      speaker: _foeSpeaker('ON CHANNEL'),
      text: nebula
        ? 'A ship emerges from the nebula. "Tribute, or we take it from your wreck." Sensors show the nebula drains −2 power from BOTH ships.'
        : '"This is our territory. Pay the toll — minerals or a pair of hands — or we open fire."',
      choices,
    };
    if (typeof Commander !== 'undefined' && Commander.SYNDICATE?.on) {      // who collects tolls out here (update383)
      _pendingCombat.syndicate = true;
      _event.speaker = { ..._event.speaker, role: 'CRIME SYNDICATE', crime: true };
      if (!nebula) _event.text = '"This is Syndicate territory. Pay the toll — minerals or a pair of hands — or we open fire."';
    }
    STATE = 'event';
  }

  /** DISTRESS BEACON — the tank is dry and the drive can't spin up.
   *  Somebody always answers; the question is what they want for the
   *  He2. This is the anti-softlock: the 'beg' branch always yields
   *  fuel, so a run can never dead-end on an empty tank. */
  /* THE BEACON IS A RESCUE, NOT A FUEL TAP (update42).
     `_travelTo` refused a dry jump and then opened this event EVERY
     time, with no limit — so an empty hold cost nothing: click a node,
     beg, take 1-2 He2, click again. He2 was the one resource in the
     game with no teeth. The beacon now answers ONCE per node; stay put
     with a dry hold and the channel goes quiet. */
  let _sosNode = null;
  /* THE CHANNEL COMES BACK (update259, autoplay: a crew that begged 10 L of He2 with the engines leaking watched it
     bleed out before the jump — and the channel at that node stayed dead for good, He2 cells in the hold and no way to
     pour them out here). After SOS_QUIET seconds on the map somebody else is in range; call again. */
  let _sosQuiet = 0;
  const SOS_QUIET = 90;

  function _maybeSOS(force = false) {
    const run = Save.getRun();
    if (!run) return;
    const here = _sectorMap?.currentId ?? null;
    // `force` is the re-offer after an unaffordable trade: that is the
    // SAME broadcast still on the air, not a second one.
    if (!force && _sosNode !== null && _sosNode === here && _sosQuiet > 0) {
      UI.notify(`The channel is dead — nobody else is out here. Try again in ${Math.ceil(_sosQuiet)} s.`, 'alert');
      return;
    }
    _sosNode = here;
    _sosQuiet = SOS_QUIET;
    const sector  = run.sector ?? 1;
    /* WHAT IS SHORT SETS THE PRICE (update208, jj: "zatankuje to, co mamy, za małą opłatą; jak nie
       mamy, a potrzebujemy jednej lub dwóch rzeczy, trzeba zapłacić więcej; jak nie mamy pieniędzy,
       trochę z litości dadzą za free"): the He2 (dry — that is why we called), and the air too when
       it is low (a little more) or gone (a lot more). */
    const T = (typeof Tanks !== 'undefined' && _playerShip) ? Tanks : null;
    const air = T ? { has: T.amount(_playerShip, 'air'), cap: T.capacity(_playerShip, 'air') } : { has: 1, cap: 1 };
    const airDry = air.cap > 0 && air.has <= 0, airLow = !airDry && air.cap > 0 && air.has < air.cap * 0.25;
    const airFill = airDry || airLow ? Math.max(0, Math.round(air.cap * 0.5 - air.has)) : 0;
    const price   = 25 + sector * 15 + (airDry ? 20 + sector * 10 : airLow ? 5 : 0);
    const canPay  = run.scrap >= price;
    const cargo   = (_playerShip?.boxedGuns().length ?? 0) > 0;
    const what    = airFill ? `${_he2L(4)} L of He2 and ${airFill} L of air` : `${_he2L(4)} L of He2`;

    const choices = [];
    choices.push({
      label: canPay ? `Buy ${what} from the trader (${price} CC)`
                    : `Buy ${what} — need ${price} CC (you have ${run.scrap})`,
      result: canPay ? { scrap: -price, tankFuel: 4, ...(airFill ? { tankAir: airFill } : {}), bundle: true } : { sosRetry: true },
    });
    if (cargo) {
      choices.push({
        label: 'Trade a spare weapon from cargo for 50 L of He2',
        result: { sosTradeWeapon: true },
      });
    }
    choices.push({
      // Robbing people who came to sell to you: "ograbienie kosztem innych".
      label: 'Answer the scavengers — take their He2 by force',
      result: { sosFight: true, karma: Commander?.KARMA?.ROBBERY ?? -5 },
    });
    choices.push({
      label: canPay ? 'Beg for a fuel donation (they will not be generous)' : 'Beg — you have nothing to pay with',
      result: { sosBeg: true, pity: !canPay, ...(airFill ? { begAir: Math.min(100, airFill) } : {}) },
    });

    _event = {
      title: 'Distress Beacon',
      text: `The He2 tanks are dry and the drive will not spin up. You broadcast on the open channel. ` +
            `A scavenger crew answers. "We have He2," their skipper says. "What have you got for it?"`,
      speaker: { seed: (typeof CrewArt !== 'undefined') ? CrewArt.strHash('scavenger skipper') : 1,
                 role: 'SCAVENGER SKIPPER', colour: '#8a7a52' },
      choices,
    };
    STATE = 'event';
  }

  function _difficulty() {
    const s = Save.getRun()?.sector ?? 1;
    return s>=6?'hard':s>=3?'normal':'easy';
  }

  function _nextSector() {
    const run = Save.getRun(); if (!run) return;
    const final = run.finalSector ?? MISSIONS[run.mission]?.sectors ?? 3;
    const next = run.sector + 1;
    // Past the last sector with no boss left to fight = contract done
    if (next > final) { _finishContract(); return; }
    // A fresh sector starts at its entry lane: clear last sector's
    // node progress, or CONTINUE would try to restore a node id that
    // belongs to a map that no longer exists.
    Save.updateRun({ sector:next, nodeIndex:0, seed:Math.floor(Math.random()*1e9),
                     mapProgress: null });
    // Same `?? 'station'` trap as _continueRun — a contract with
    // boss: null must NOT grow a boss column on the way through.
    const mission = MISSIONS[run.mission] ?? null;
    _sosNode = null;   // node ids repeat per sector — clear the beacon lock
    _sectorMap = new SectorMap(next, Save.getRun().seed, Save.getRun().lane ?? SectorMap.MID_LANE, final,
      !!(mission ? mission.boss : 'station'));
    _revealJobRoutes();
    /* THE BRIG EATS TOO (update67). Once per jump, out of the same
       hold everybody else eats from — the cost of carrying a man home
       is his rations, not the cell. */
    _playerShip?.feedPrisoners?.();
    UI.notify(`Entering Sector ${next}`,'good');
    STATE='map'; _beginFade();
  }

  /** Contract complete: pay the bonus, dock everything at the base and
   *  show the outcome screen. */
  /* ══ SHE COMES HOME AND LANDS FIRST (update214, jj 6.11: "powrót z kontraktu: lądowanie
     w hangarze bazy → okno końca misji → ewentualnie ładownia, gdy brakuje miejsca"). The
     contract's end waits for her: the home bay, the roof's leaves parting, her coming down through
     them, slowing, the gear out, the engines off, the bridge on — then all of it as before. A click
     after the first second hurries her. (DockArt.HOME_SEQ off — the suites before it — skips it.) */
  let _landing = null;          // { t } while she lands; 'done' for the one call that follows it
  function _homeLanding() {
    if (_landing === 'done') { _landing = null; return false; }
    if (!_playerShip || typeof DockArt === 'undefined' || !DockArt.HOME_SEQ || DockArt.HOME_SEQ.on === false
        || typeof StationScene === 'undefined' || !StationScene.drawHome) return false;
    _landing = { t: 0, harold: _haroldCount() };    // the checkpoint counts them down the ramp (update295)
    DockArt.arrive(); DockArt.phase();            // her clock starts now
    STATE = 'landing'; _beginFade();
    Audio.stinger?.('dock');
    return true;
  }
  function _updateLanding(dt) {
    if (!_landing || _landing === 'done') return;
    _landing.t += dt;
    /* his voice with his words (update390): over the pad's channel, as long as they are */
    if (!_landing.voice && _landing.t > 0.7 && _landing.harold?.text && Audio.radioVoice) _landing.voice = Audio.radioVoice(_haroldSays(_landing.harold.text), true) ?? {};
    const ph = DockArt.phase();
    const hurry = _landing.t > 1 && (Input.mouse.leftPressed || Input.isPressed('Enter') || Input.isPressed('NumpadEnter') || Input.isPressed('Escape'));
    if ((_landing.t > 0.3 && ph.kind === null) || hurry) {
      DockArt.endSequence();
      _landing.voice?.stop?.();
      _landing = 'done';
      _finishContract();
    }
  }
  /* HAROLD AT THE CHECKPOINT (update295 — the book's Harold: a miner once, security in Central Dome now, „znał
     chyba wszystkich"). The ship sets down and he counts: who signed out, who walks down the ramp, who does not,
     what came down with them. One line, over the radio while she lands; kept for THE GATE, where he stands. */
  function _haroldCount() {
    try {
      if (typeof Lore === 'undefined' || typeof Base === 'undefined' || !_playerShip) return null;
      const crew = _playerShip.crew ?? [];
      const back = crew.filter(c => c && c.isPlayer && !c.isPet && !c.isPassenger && !c.isPrisoner && !c.dead).length;
      const T = (typeof RunTally !== 'undefined') ? RunTally.get?.() : null;
      const missing = [...new Set([...(T?.fallen ?? []), ...(T?.lostWith ?? [])])];
      const st = Save.getStats?.() ?? {};
      const said = Lore.haroldLine({
        first: (st.victories ?? 0) === 0 && !Base.haroldSaid?.(),
        back, out: back + missing.length, missing,
        hull: _playerShip.hullMax ? _playerShip.hull / _playerShip.hullMax : 1,
        hoppers: (_playerShip.pests ?? []).filter(p => p && p.isRat && p.alive).length,
        cat: crew.some(c => c && c.isPet && !c.dead),
        night: !!Base.clock?.()?.night,
      }, Math.random() * 1e9, Base.haroldSaid?.()?.text ?? null);
      Base.setHarold?.(said);
      return said;
    } catch (e) { console.warn('[Game] Harold:', e); return null; }
  }
  /** HIS LINE IN THE v57 KIT (update358, jj's GPT `v57_radio_kronika`): a steel strip across the top — his face in a
   *  card frame, HAROLD on a gold plate, the channel, a bar, his words — in after a beat, as before. */
  /** Seconds he takes to say it (update390): the radio's pace, a long one a little faster. */
  const _haroldSays = (text) => String(text).length / Math.max(typeof Radio !== 'undefined' ? Radio.LOOK.cps : 34, String(text).length / 2.6);
  function _drawHaroldRadioKit(ctx, W, said, a, t = 99) {
    const K = UIKit;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = '13px Share Tech Mono, monospace';
    const lines = [];
    let cur = '';
    /* the checkpoint's man of this house by his own name BEFORE it is typed: letter by letter it read „Harol…” and then
       jumped to the other name when the word was whole (update390) */
    const words = typeof Story !== 'undefined' && Story.say ? Story.say(said.text) : said.text;
    `\u201C${words}\u201D`.split(' ').forEach(w => { const t2 = cur ? cur + ' ' + w : w; if (cur && ctx.measureText(t2).width > 470) { lines.push(cur); cur = w; } else cur = t2; });
    if (cur) lines.push(cur);
    const L = lines.slice(0, 3), FACE = 54;
    const w = Math.min(W - 40, 1010), h = Math.max(FACE + 16, 22 + L.length * 18), x = Math.round(W / 2 - w / 2), y = 12;
    K.panel(ctx, x, y, w, h, { accent: '#ffb84a', glass: 0.9 });
    const kp = typeof TownView !== 'undefined' ? TownView.keeper('GATE') : null;
    const pc = (kp && typeof CrewArt !== 'undefined' && CrewArt.portraitCanvas) ? CrewArt.portraitCanvas(kp) : null;
    const fx = x + 10, fy = y + Math.round((h - FACE) / 2);
    K.portraitFrame(ctx, fx + 3, fy + 3, FACE - 6, FACE - 6, { accent: '#ffb84a' });
    if (pc) { ctx.imageSmoothingEnabled = (pc.width || 48) > 48; ctx.drawImage(pc, fx + 3, fy + 3, FACE - 6, FACE - 6); ctx.imageSmoothingEnabled = true; }
    const nx = fx + FACE + 12, ny = y + h / 2 - 12;
    K.namePlate(ctx, nx + 44, ny, 88, 'HAROLD', { col: '#ffb84a', h: 24, size: 14 });
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9fb0c4'; ctx.font = '12px Share Tech Mono, monospace';
    const chan = '\u00B7 checkpoint, Central Dome \u00B7 on the pad channel';
    ctx.fillText(chan, nx + 98, ny + 17);
    const bx = nx + 98 + ctx.measureText(chan).width + 14;
    ctx.fillStyle = '#ffb84a'; ctx.fillRect(bx, y + 10, 2, h - 20);
    ctx.fillStyle = '#eef4ff'; ctx.font = '13px Share Tech Mono, monospace';
    const ty = y + h / 2 - (L.length - 1) * 9 + 4;
    /* typed out as he speaks, his voice a row of bars under the channel's name (update390) */
    const all = L.join('').length, out = typeof Radio === 'undefined' || !Radio.LOOK.on ? all : Math.floor(Math.max(0, t - 0.7) / Math.max(0.1, _haroldSays(said.text)) * all);
    let left = out;
    L.forEach((l, i) => { const s = l.slice(0, Math.max(0, left)); left -= l.length; if (s) ctx.fillText(s, bx + 14, ty + i * 18); });
    if (typeof Radio !== 'undefined' && Radio.LOOK.on) Radio.bars(ctx, nx + 100, ny + 29, t, out < all, '#ffb84a', 22, 9);
    ctx.restore();
    return { x, y, w, h, lines: L, kit: true, out: Math.min(out, all) };
  }
  /** His line over the landing, as a radio caption at the top of the sky: in after a beat, held. */
  function _drawHaroldRadio(ctx, W, said, t) {
    if (!said?.text) return null;
    const a = Math.max(0, Math.min(1, (t - 0.7) / 0.5));
    if (a <= 0) return null;
    if (typeof UIKit !== 'undefined' && UIKit.V57?.radio) return _drawHaroldRadioKit(ctx, W, said, a, t);   // update358
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = '13px Share Tech Mono, monospace';
    const words = `\u201C${said.text}\u201D`.split(' '), lines = [];
    let cur = '';
    words.forEach(w => { const t2 = cur ? cur + ' ' + w : w; if (cur && ctx.measureText(t2).width > 560) { lines.push(cur); cur = w; } else cur = t2; });
    if (cur) lines.push(cur);
    const L = lines.slice(0, 2), wide = Math.max(...L.map(l => ctx.measureText(l).width));
    const w = Math.round(Math.max(380, Math.min(600, wide + 32))), h = 30 + L.length * 18, x = Math.round(W / 2 - w / 2), y = 22;
    ctx.fillStyle = 'rgba(6,10,18,0.86)'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#ffb84a'; ctx.fillRect(x, y, 3, h);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffb84a'; ctx.font = 'bold 10px Share Tech Mono, monospace';
    ctx.fillText('HAROLD', x + 14, y + 16);
    const hw = ctx.measureText('HAROLD  ').width;
    ctx.fillStyle = '#7a8aa0'; ctx.font = '10px Share Tech Mono, monospace';
    ctx.fillText('\u00B7 checkpoint, Central Dome \u00B7 on the pad channel', x + 14 + hw, y + 16);
    ctx.fillStyle = '#e8f0ff'; ctx.font = '13px Share Tech Mono, monospace';
    L.forEach((l, i) => ctx.fillText(l, x + 14, y + 36 + i * 18));
    ctx.restore();
    return { x, y, w, h, lines: L };
  }
  function _drawLanding(ctx) {
    const W = Renderer.getWidth(), H = Renderer.getHeight();
    const ph = typeof DockArt !== 'undefined' && DockArt.phase ? DockArt.phase() : null;
    if (!StationScene.drawHome(ctx, _playerShip, ph, { win: { x: 0, y: 0, w: W, h: H },
        caption: 'HOME — THE BASE ON LUNA', hint: 'click — the contract report' })) Renderer.drawBackground(0);
    if (_landing && _landing !== 'done') _drawHaroldRadio(ctx, W, _landing.harold, _landing.t);   // update295
  }

  function _finishContract() {
    if (_homeLanding()) return;
    _settleJobs();                       // before docking: the chair is still his (update161)
    const run     = Save.getRun();
    const mission = MISSIONS[run?.mission] || MISSIONS.mothership;
    const bossCC  = BossManager.isActive || BossManager.ship ? BossManager.scrapReward : 0;
    const held    = (run?.scrap ?? 0) + bossCC;
    if (run) Save.updateRun({ scrap: held });

    /* ── WHAT THE TWO EDGE CONTRACTS PAY IN (update71) ─────────
     *
     * DELIVERING is the deed, not signing: both of these settle here,
     * at the end of the job, exactly like the CC bonus. A man who took
     * the dirty contract and never came back did not do it.
     *
     * And BEFORE `_dockAtBase` below, deliberately — docking is where
     * the commander leaves the chair, and karma paid after that has
     * nobody to go to. That was the update68 bug with the burial, and
     * it is the same chair. */
    if (mission.karmaPay && _commander && typeof Commander !== 'undefined') {
      const delta = Commander.KARMA?.[mission.karmaPay] ?? 0;
      const r = delta ? Commander.shift(_commander, delta) : null;
      if (r) {
        UI.notify(`${_commander.name}: karma ${r.from} → ${r.to} — ${mission.label}`,
                  delta > 0 ? 'good' : 'warn');
        Base.saveCommander?.(_commander);
      }
    }
    /* The relief run's other payment: whatever was still working in
       their lab. Awarded into the HOLD, before docking unloads it, so
       it lands on the shelf like anything else brought home. */
    if (mission.chipReward) _awardChip({ minLevel: 1, maxLevel: 2 }, 'the people you got out');

    // Banked CC: half of what you finish holding, plus the contract bonus
    const banked = Math.floor(held * 0.5) + mission.ccBonus;


    /* DOCKING CAN NOW STOP AND ASK (update48). If the shelf could not
       take everything, _dockAtBase puts the sorting screen up and calls
       this back when the player is done — so the outcome screen must
       wait for it rather than being set two lines below. */
    _dockAtBase(banked, () => {
      /* THE BOARD FILLS UP BETWEEN JOBS (update64). One new face per
         contract, and `addWanted` refuses past the ceiling — so the
         list is a hunt that keeps up with the player rather than a
         queue that outgrows him.
         Rolled INSIDE the dock callback, on purpose: the hand-over
         happens in `returnFromRun`, so a man delivered on this very
         docking has already left the list and his slot is free for
         the new name. Rolling a line earlier would have silently
         capped the board one short for the rest of the game. */
      const fresh = Save.addWanted ? Save.addWanted(run?.sector ?? 1) : null;
      if (fresh) UI.notify(`New name on the wanted board: ${fresh.name} — ${fresh.bounty} CC.`, 'info');

      _outcomeType  = 'victory';
      _outcomeScrap = held;
      /* THE RUN IN ONE WINDOW (update180) — taken before endRun throws the record away */
      if (typeof RunTally !== 'undefined') RunTally.close({
        victory: true, banked, rescued: _dockRep?.rescued ?? 0, prisoners: _dockRep?.prisoners ?? 0,
        bounty: _dockRep?.bounty ?? 0, crewHome: _dockRep?.crewStored ?? 0, missionLabel: mission?.label ?? null,
        motto: (typeof Lore !== 'undefined') ? Lore.motto('end') : null,          // under the summary (update294)
      });
      _homeAgain({ banked });                                                     // update294
      Save.endRun(true);
      STATE = 'outcome'; _beginFade(); _outcomeTimer = 0;
      Audio.stopMusic(1.0);
      Audio.stinger('contract');        // the contract is won (update172)
    });
  }

  /** Put one on everybody's record — the memorial reads these off the
   *  headstone, so they have to be counted while people are still alive
   *  to earn them. Boarders on the enemy hull count too: they were very
   *  much present. */
  function _creditCrew(field) {
    const all = [
      ...(_playerShip?.crew ?? []),
      ...((_enemyShip?.crew ?? []).filter(c => c.isPlayer)),
    ];
    all.forEach(c => { if (c.alive) c[field] = (c[field] ?? 0) + 1; });
  }

  /** Was the thing we just killed the contract's boss? */
  function _bossJustBeaten() {
    if (typeof BossManager === 'undefined') return false;
    // The manager clears `isActive` as the last phase dies, so the
    // flag to read is that it WAS running and has no phases left.
    return !!BossManager.ship && !BossManager.isActive;
  }

  /**
   * Hand the player a TABLET (a chip before update99 — the name stays,
   * the test harness knows it). Never silently: it lands in the hold, and
   * if there is no room the hold screen opens so he chooses what to
   * drop for it — the same rule update48 gave the docking bay.
   */
  /* THE BOSS CHIP HAS ONE PAYMASTER (update54).
   *
   * It used to be paid inside `_onWin`, which is reached only through
   * `CombatManager.isVictory()` — and a managed boss NEVER goes that
   * way. The last phase dying raises `defeated` in the boss machine,
   * and that branch flies the contract straight home:
   * `_finishContract(); CombatManager.end();` and out. So the guaranteed
   * reward for the one fight in the contract that is supposed to give
   * one silently did not exist, exactly as the player reported for the
   * second contract's boss.
   *
   * Now both exits call this, it pays at most once per boss, and the
   * flag is cleared where a boss fight BEGINS — so a second contract
   * pays again and a single kill never pays twice.
   */
  /* WHICH boss has been paid for, not WHETHER one has (update54).
     A boolean needed clearing at the start of every boss fight, and a
     flag somebody must remember to clear is the same shape as every
     drift bug in this project — miss it once and the second contract's
     boss silently pays nothing. Remembering the HULL instead needs no
     clearing at all: the next boss is a different object, so it has
     not been paid, and there is nothing to reset anywhere. */
  let _bossChipPaidFor = null;

  function _payBossChip() {
    if (!_bossJustBeaten()) return null;
    const hull = BossManager.ship;
    if (!hull || _bossChipPaidFor === hull) return null;
    _bossChipPaidFor = hull;
    const run3 = Save.getRun();
    const apophis = (MISSIONS[run3?.mission]?.sectors ?? 2) >= 3;
    /* jj 06.10: the first boss Lv1-2, Apophis Lv3-4 (was II-III / III-IV). */
    const chip = _awardChip(apophis ? { minLevel: 3, maxLevel: 4 } : { minLevel: 1, maxLevel: 2 },
                            apophis ? 'Apophis' : 'the patrol boss');
    /* …AND A RECORD, ALWAYS (update184): the boss's captain kept one. A
       full hold keeps it waiting like the tablet (`_queuedRecords`). */
    _awardRecord(apophis ? 'Apophis' : 'the patrol boss');
    return chip;
  }

  /** One record into the hold — one he does not carry, when any is left. */
  let _queuedRecords = [];
  function _awardRecord(from, how = `${from}'s captain kept it`) {
    if (typeof Chips === 'undefined' || !Chips.rollRecord || !_playerShip?.cargo) return null;
    if (typeof Story !== 'undefined' && !Story.on('records')) return null;      // not before their chapter (update301) — in a new game not before the captain (update310)
    const key = Chips.rollRecord(Chips.recordsOwned(_commander));
    const it = _playerShip.cargo.add(key);
    const def = CARGO_ITEMS[key];
    if (it) { UI.notify(`${def.label} — ${how}. A record for the book.`, 'good'); return it; }
    UI.notify(`${def.label} from ${from} — no room in the hold, make some.`, 'warn');
    _queuedRecords.push(key);
    return null;
  }

  function _awardChip(opts, from) {
    if (typeof Chips === 'undefined' || !_playerShip?.cargo) return null;
    if (typeof Story !== 'undefined' && !Story.on('tablets')) return null;      // his board's, with the captain (update310); their chapter (update314)
    const sector = Save.getRun()?.sector ?? 1;
    const key = Chips.rollDrop(sector, { ...opts, maxLevel: opts.maxLevel ?? 4 });
    const it = _playerShip.cargo.add(key);
    const def = CARGO_ITEMS[key];
    if (it) {
      UI.notify(`${def.label} recovered from ${from}.`, 'good');
      return it;
    }
    UI.notify(`${def.label} from ${from} — no room in the hold, make some.`, 'warn');
    _queuedChip = key;
    return null;
  }

  /* THE WALL (update313, Act II chapter 8 `mortal`; jj 7.12 02:32: „śmierć zawsze w rozdziale THE WALL, ale naturalnie w
     misji"): a won fight that left nobody of ours dead — the worst-hurt hand dies of the wounds. After a fight that hurt
     somebody (under STORY_MORTAL.HURT of their health), or else the second won fight. Never the last hand aboard; never a
     robot, a cat, a passenger. Once a run. Returns the one who died, or null. */
  const STORY_MORTAL = { HURT: 0.7 };
  function _storyMortal() {
    const ch = typeof Story !== 'undefined' ? Story.current() : null;
    const run = Save.getRun?.();
    if (!ch?.mortal || !run || run.storyMortal || (run.deaths ?? 0) > 0 || !_playerShip) return null;
    const hands = (_playerShip.crew ?? []).filter(c => c && c.isPlayer && !c.isPet && !c.isRobot && !c.isPassenger && !c.isPrisoner
                                                     && !c.dead && !c.dying && c.alive !== false && c.maxHp > 0);
    if (hands.length < 2) return null;
    const wins = (run.storyMortalWins ?? 0) + 1;
    const worst = hands.slice().sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (worst.hp / worst.maxHp >= STORY_MORTAL.HURT && wins < 2) { Save.updateRun({ storyMortalWins: wins }); return null; }
    Save.updateRun({ storyMortal: true, storyMortalWins: wins });
    worst.killOutright?.('wounds');
    UI.notify(`${worst.name} took a hit in the last exchange — they did not make it. Bag them, and bring them home.`, 'alert');
    return worst;
  }

  /* WHAT A SCHOOL FIGHT LEAVES TO SELL (update366, jj: „koniecznie musi mieć wystarczająco nagród z 2 bitew, aby sprzedał
     rzeczy i mógł kupić nowy moduł osłony lub broń … do tego upgrade reaktora”): trade goods into the hold, for the
     BROKER at the port after them. Once a fight, won or struck. */
  const SCHOOL_SALVAGE = [['drone_core', 1], ['data_core', 2]];
  /* …and from the first of them a bottle of each gas, for the lesson on filling her tanks from the hold (update374) */
  const SCHOOL_BOTTLES = [['he2_small', 1], ['air_small', 1]];
  function _schoolSalvage() {
    if (!CombatManager.school || CombatManager._schoolPaid) return;
    CombatManager._schoolPaid = true;
    _storyPay({ cargo: CombatManager.school === 1 ? [...SCHOOL_BOTTLES, ...SCHOOL_SALVAGE] : SCHOOL_SALVAGE });
    UI.notify('Marcus: that is for the BROKER at the port — sell it there.', 'info');
  }
  function _onWin() {
    _schoolSalvage();                                // update366
    _storyMortal();                                  // Act II chapter 8, THE WALL (update313)
    _fightersHome();                                 // she comes home while the loot is counted (update318)
    _noteBeaten();                                   // her wreck on the chart (update393)
    /* ── A NAME OFF THE BOARD LEAVES A BODY (update68) ─────────
     *
     * The player blew up a wanted pirate and got nothing: "zniszczyłem
     * go ale ciała nie dostałem, powinienem je dostać?" He should —
     * a poster is worth something dead, and the whole point of the two
     * prices is that the gun is the cheap way of collecting.
     *
     * ONLY the men on the board (his call). An ordinary enemy commander
     * still goes up with his ship; there is no office paying for him.
     * The brig is still the ONLY way to bring one in ALIVE, which is
     * what keeps that module worth its room.
     *
     * Read BEFORE `setEnemy(null)` below — that line is what clears
     * him, and running after it would find nobody. */
    _bagWantedCommander();

    // The enemy commander leaves with his ship (update50).
    Commander?.setEnemy?.(null);
    /* THE NEBULA ENDS WITH THE FIGHT (update90b). Its −2 was cleared
       only on the way OUT of the combat screen — JUMP, a flight, a run
       — so after a win the ship sat repairing and boarding the wreck on
       two units short, and the player saw the nebula switch off only
       with his next move on the map. The fight is over here. */
    if (_playerShip?.reactor) _playerShip.reactor.penalty = 0;
    _nebulaCombat = false;
    const reward = CombatManager.scrapReward;
    const run = Save.getRun();
    if (run) Save.updateRun({ scrap: run.scrap+reward });
    UI.notify(`+${reward} CC`,'good');
    Audio.sfx.scrapCollect();
    // Jumps burn He2, so wrecks have to give some back — otherwise a
    // long sector between stations can strand the run for good.
    {
      const r2 = Save.getRun();
      // A fight picked BECAUSE we were dry always pays out in fuel —
      // that is the whole reason we took it.
      if (r2 && _sosFightPending) {
        const gain = Utils.randIn(4, 7);
        _sosFightPending = false;
        const r = _tankFuel(gain);        // we were dry: it goes into the tank (update191)
        UI.notify(`Their tanks are ours: ${_fuelGainMessage(r)}`, r.spilled ? 'warn' : 'good');
      } else if (r2 && Math.random() < 0.5) {
        const gain = Utils.randIn(1, 2);
        const r = _addFuel(gain);
        UI.notify(`${_fuelGainMessage(r)} siphoned from the wreck`, r.spilled ? 'warn' : 'good');
      }

      /* ── A WON FIGHT NEVER LEAVES YOU STRANDED (update68) ───
       *
       * The siphon above is a coin toss, so a player who was already
       * dry could win a battle and still have nothing to jump with —
       * no fuel, no way to reach a station, nothing to do but reload
       * the page and fight it again. The player reported exactly that:
       * "normalnie jest utknięcie, więc zrób tak aby zawsze w tej
       * sytuacji dali 1 he2".
       *
       * So: after every won fight, if the tanks are EMPTY, one cell
       * comes out of the wreck. Only at zero — this is a floor under
       * the run, not a fuel supply, and a player with one cell left
       * still has a real decision about where to spend it.
       */
      if (_fuelAboard() <= 0) {
        const r = _tankFuel(1);           // into the tank, or nobody gets home (update191)
        if (r.loaded > 0) {
          UI.notify('Their last cell, piped into our tank — enough for one more jump. Do not waste it.', 'warn');
        }
      }
    }
    /* ── A BOSS ALWAYS PAYS A CHIP (update49, spec §9) ────────
     *
     * Not a roll: exactly one, guaranteed, from the pair of levels
     * that fight is worth. The Border Patrol boss hands out a II or a
     * III; Apophis is the ONLY source of a level IV in the game.
     *
     * It goes through _awardChip, which puts it in the hold or, when
     * the hold is full, opens the hold screen rather than dropping it
     * — a guaranteed reward that silently evaporates is worse than no
     * reward at all, and update48 built that door already. */
    _payBossChip();

    // Winning a gun duel is not melee practice — no combat XP here.
    /* A HULL THAT GOES UP leaves its gun in the wreckage (update97) —
       `_spawnSalvage` puts it in a crate. Only a win with no wreckage
       (a boss, a hulk) still hands it over here. */
    if (CombatManager.weaponDrop && _playerShip && !_salvageWillSpawn()) {
      // Install into a free weapon MODULE, otherwise stash it in cargo
      const slot = _playerShip.freeBayFor(CombatManager.weaponDrop);
      if (slot !== -1 && _playerShip.installWeapon(CombatManager.weaponDrop, slot)) {
        UI.notify('Weapon recovered and installed!', 'good');
      } else {
        // No free mount — the crate has to go in the hold, and that is
        // a decision, so it gets its own screen once the fight settles.
        _queueWeaponLocker(CombatManager.weaponDrop);
      }
    }
  }

  function _onLose() {
    _setSalvage(null);
    Audio.setAmbience?.({ fire: 0, breach: 0 });   // her holes and fires are gone with her (update250)
    // The enemy commander leaves with his ship (update50).
    Commander?.setEnemy?.(null);
    _sosFightPending = false;
    // The hull and everyone aboard were CHECKED OUT of the base at
    // launch — losing here simply means they never come back. There is
    // nothing to delete; the hangar and barracks have been short all along.
    Base.loseRun();
    /* HE GOES DOWN WITH HER (update43). The base, the other commanders
       and everything left on the shelf are untouched — only his levels
       and his karma are gone. No end of game. */
    if (_commander) {
      const lostName = _commander.name;
      /* HE GOES ON THE MEMORIAL TOO (update68). Until now a commander
         simply vanished from the game — no headstone, no line, nothing
         to say he had ever flown. The player asked for the men who did
         not come home to be visible somewhere, and he is the one who
         never can. */
      Save.addCommanderToGraveyard?.(_commander);
      Base.loseCommander?.(_commander.id);
      UI.notify(`Commander ${lostName} was lost with the ship.`, 'alert');
      _commander = null;
    }
    Commander?.setActive?.(null);
    const lostShip = SHIP_CATALOG[Save.getRun()?.shipKey]?.label ?? 'The ship';
    UI.notify(`${lostShip} and her crew are lost — the base keeps only what came home.`, 'alert');
    _settleJobs();                       // a lost ship fails her jobs too (update161)
    if (typeof RunTally !== 'undefined') RunTally.close({
      victory: false, banked: 0, rescued: 0, prisoners: 0, bounty: 0, crewHome: 0,
      missionLabel: MISSIONS[Save.getRun()?.mission]?.label ?? null, lostShip,
      lostWith: (_playerShip?.crew ?? []).filter(c => c.isPlayer && !c.isPet && !c.isPassenger && !c.dead).map(c => c.name),
      motto: (typeof Lore !== 'undefined') ? Lore.motto('end') : null,            // under the summary (update294)
    });
    _homeAgain({ defeat: true });                                                 // update294
    _outcomeType='defeat'; _outcomeScrap=0;
    Save.endRun(false); Audio.stopMusic(1.0); Audio.stinger('defeat');
    STATE='outcome'; _beginFade(); _outcomeTimer=0;
  }

  /** A gun's remembered target still there to shoot at: a room of theirs, or a module of their fighter in the air
   *  (update252). */
  function _aimable(t) {
    if (!t || !_enemyShip) return false;
    if (t.isFighter) return typeof Fighters !== 'undefined' && t.ship === _enemyShip && Fighters.targetLive(t);
    return _enemyShip.rooms.includes(t);
  }

  function _saveShip() {
    if (!_playerShip) return;
    _isoWatch();                                           // the fight just left: she is back at her place before she is written down (update403)
    const patch = {
      ship: _playerShip.serialise(),
      // Intruders are not part of the ship (update42). The cat is
      // `isPlayer`; the rats and spiders ride in `ship.pests`, inside
      // the ship record above (update84).
      crew: _playerShip.crew.filter(c => c.isPlayer)
                            /* …and whoever is out in a fighter, or waiting to be picked up (update252) */
                            .concat(typeof Fighters !== 'undefined' ? Fighters.crewAway(_playerShip).filter(c => c.isPlayer && !c.dead) : [])
                            .map(c => _isoHome(c.serialise())),
    };
    /* WHERE WE GOT TO (update38).
     * _saveShip runs after every jump, so this is the one place that is
     * guaranteed to see the map right after it moved. Without it,
     * reloading mid-contract flew the whole sector again — the save
     * knew the sector number and the seed but not the node. */
    if (_sectorMap?.serialiseProgress) patch.mapProgress = _sectorMap.serialiseProgress();
    /* THE PORT WE ARE STANDING AT (update150) — or none: the jump that
       leaves its node saves with nothing here, and the port is gone. */
    patch.port = _portRecord();
    Save.updateRun(patch);
  }

  /** The port at the node the ship stands on, as the run keeps it. */
  function _portRecord() {
    const here = _sectorMap?.currentId;
    if (!_station || _station.blackMarket || !here || _station.nodeId !== here
        || typeof _station.serialise !== 'function') return null;
    return { node: here, sector: Save.getRun()?.sector ?? _station.sector, data: _station.serialise() };
  }

  /** Is there a port where we stand? (a store node, the lane picked) */
  function _atPort() {
    const node = _sectorMap?.current?.();
    /* …or a prison (update163): its gate is a gangway too. */
    return !!(node && (node.type === 'store' || node.type === 'prison' || (node.type === 'secret' && node.secretKind === 'haven'))
              && !_sectorMap.awaitingStartPick);
  }

  /**
   * BACK INTO THE PORT (update150). The same port, as we left it — the
   * one in memory, or the one the run kept across a reload; a save from
   * before this update has neither, and gets the port this node always
   * was: a port. No customs and no rest a second time: that was the
   * arrival, and this is only walking back up the gangway.
   */
  function _redock() {
    if (!_atPort()) return false;
    const node = _sectorMap.current();
    /* SHE FLIES IN AGAIN (update264, jj 26.11: „jak dokujemy jeszcze raz do tej samej stacji, znów powinna być animacja
       wlotu"): she left the berth with the departure film, so she comes back to it with the arrival one. Still no
       customs and no rest the second time. */
    if (node.type === 'prison') { _jumpPrompt = false; Audio.sfx.uiClick?.(); _openPrison(node, true); return true; }
    if (!_station || _station.blackMarket || _station.nodeId !== node.id) {
      _station = new Station(Save.getRun()?.sector ?? 1, Date.now());
      _station.nodeId = node.id;
    }
    if (node.type === 'secret') _havenize(_station);   // the quiet berth stays quiet (update166)
    _jumpPrompt = false;
    Audio.sfx.uiClick?.();
    STATE = 'station'; _beginFade();
    _openPort(true);
    _saveShip();
    return true;
  }

  /* The renderer draws the order buttons grey without a commander, and
     it must be asking the SAME question the click handler answers —
     a button that looks live and then refuses is worse than one that
     is plainly dead. This is that one question, published. */
  return {
    init,
    hasCommander: _hasCommander,
    ordersOpen: _ordersOpen,                                  // update310
    boardingOut: () => !!_boardingParty,                      // a party of ours crossing (update375, the lesson on boarding)
    /* WHICH SCREEN IS UP. One word, read-only. The promotion screen
       is the first full-screen panel with no module of its own to
       ask (`LootScreen.isOpen()` and friends answer for the rest),
       and a browser test that cannot see it would have to guess. */
    state: () => STATE,
  };
})();

window.addEventListener('DOMContentLoaded', () => {
  Game.init().catch(err => console.error('[Game] Fatal:', err));
});
window.addEventListener('pointerdown', () => Audio.resume(), { once: true });
