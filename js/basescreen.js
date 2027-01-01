/* ============================================================
   MOON WARS — basescreen.js
   The HOME BASE screen (canvas, same visual language as the HUD).

   Pure presentation + input over the Base model. It owns only the
   transient stuff a screen needs — which tab is open, what the
   player has picked for the next launch. Everything durable lives
   in base.js / Save.

   game.js drives it:
       BaseScreen.open()               → entering the base
       BaseScreen.update(dt)           → returns 'launch' | null
       BaseScreen.draw(ctx)
       BaseScreen.consumeLaunch()      → the loadout to fly with
   ============================================================ */

'use strict';

const BaseScreen = (() => {
  /* the hangar's links to the other buildings and its SELL button (update253: off — jj) */
  const HANGAR_EXTRAS = { on: false };

  // The warehouse SHELF used to be a tab of its own. It is a supply line
  // like He2 and missiles, so it lives on the SUPPLY tab with them — one
  // place for everything the base is holding for you.

  /* ── FIVE TABS, NOT NINE (update115) ─────────────────────────────
   * jj: "za dużo zakładek, wszystko rozrzucone". The nine screens stay —
   * they are what they are — but the bar shows five GROUPS, and a group
   * with more than one screen shows its few sub-tabs at the right of the
   * same row. The flight itself is picked in the LOADOUT, so CREW and
   * MESS are where you manage people, not where you choose who flies.
   * Internal names do not change: every screen, save and test that says
   * 'MESS' still means the mess. Each group remembers its last sub-tab.
   */
  const TAB_GROUPS = [
    { key: 'SHIP',    tabs: [['HANGAR', 'HANGAR'], ['ARMOURY', 'ARMOURY']] },
    { key: 'CREW',    tabs: [['CREW', 'BARRACKS'], ['MESS', 'MESS']] },
    { key: 'STORES',  tabs: [['SUPPLY', 'SUPPLY'], ['DISPATCH', 'DISPATCH']] },
    { key: 'ARCHIVE', tabs: [['MEMORIAL', 'MEMORIAL'], ['WANTED', 'WANTED'], ['GATE', 'GATE']] },
  ];
  const _groupOf = (tab) => TAB_GROUPS.find(g => g.tabs.some(t => t[0] === tab)) || TAB_GROUPS[0];
  let _groupLast = {};

  /* ── THE MOON GATE (update56) ─────────────────────────────
   *
   * A place, not a mechanic. The Gate is what opens the other moons in
   * the full version; in the demo it is visible, explained and LOCKED.
   *
   * Deliberately NO BUILD BUTTON. A button that refuses is worse than
   * no button — same rule that deleted the unreachable branch in
   * update53. What the screen does have is a real parts list, counted
   * off the real warehouse, so the player can see the thing filling up
   * as he plays even though he cannot finish it yet.
   *
   * The parts are ORDINARY CARGO, by tag: one shelf, the same one
   * everything else uses. No second inventory for Gate components.
   */
  const GATE_PARTS = [
    { tag: 'he3',  label: 'He-3 Ore',        need: 40,
      from: 'Mined out of wrecks and sold at ports.' },
    { tag: 'rad',  label: 'Unstable Core',   need: 2,
      from: 'The hot salvage nobody else wants to carry.' },
    { tag: null, key: 'module_crate', label: 'Module Crate', need: 4,
      from: 'Whole ship systems, boxed.' },
    { tag: null, key: 'plating',      label: 'Hull Plating', need: 12,
      from: 'Cut-to-size armour sheet.' },
    { tag: null, key: 'drone_core',   label: 'Drone Core',   need: 3,
      from: 'An intact combat drone brain.' },
  ];

  /** How many of a Gate part are on the shelf right now. Counted off
   *  the warehouse grid — never stored, so it cannot go stale. */
  function _gateHave(part) {
    const g = Base.warehouseGrid?.();
    if (!g) return 0;
    if (part.tag) return g.countOfTag ? g.countOfTag(part.tag) : 0;
    return (g.items ?? []).reduce(
      (n, it) => n + (it.def === CARGO_ITEMS[part.key] && !it.damaged
        ? (it.isStack ? it.qty : 1) : 0), 0);
  }

  let _tab       = 'HANGAR';
  /* THE TOWN (update149) — jj: "Base powinno wyglądać coś na wzór zamku
     w Heroes". The base opens on the town; a building (or its number
     key) opens the screen behind its door; ◀ TOWN or ESCAPE walks back
     out. `_tab` is still the screen that door leads to. */
  let _town      = true;
  let _shipIdx   = 0;
  let _picked    = new Set();     // crew ids coming along
  let _fuel      = 0;             // legacy loose He2 — cells are the fuel now
  let _missiles  = 0;             // legacy loose rounds — crates are the real ammo now
  let _hold      = null;          // CargoGrid packed for the launch
  let _store     = null;          // CargoGrid of what the base can hand over
  let _mission   = 'patrol';
  let _story     = null;        // the chapter picked on the DISPATCH board (update297, js/story.js)
  let _zones     = [];            // {x,y,w,h,act,arg}
  let _launch    = null;          // filled when the player commits
  let _flash     = '';            // last message
  let _flashT    = 0;
  let _blink     = 0;             // drives the plague glyph's pulse
  /* THE YARD SHOWS HER CLOSED (update118, jj: "jak w FTL"). Every card
     and the big hull in the hangar carry their roof; the pointer on a
     card, or on the hull, takes it off in ROOF_FADE seconds, and
     INTERIOR [I] keeps the big one open. One alpha per picture,
     eased toward where it should be. */
  const ROOF_FADE = 0.3;
  const _roofs = new Map();       // picture id → 0 (open) .. 1 (closed)
  let _roofStep = 0;              // the last frame's dt, spent by the draw
  let _interior = false;          // INTERIOR [I]: the hangar hull held open
  let _hangarStage = null;        // where the big hull is, as last drawn
  function _roofEase(id, target) {
    const was = _roofs.has(id) ? _roofs.get(id) : 1;
    const k = ROOF_FADE > 0 ? _roofStep / ROOF_FADE : 1;
    const v = target > was ? Math.min(target, was + k) : Math.max(target, was - k);
    _roofs.set(id, v);
    return v;
  }
  // Hangar lists scroll instead of growing: the shipyard shows three
  // hulls, your berths show one, and everything below them keeps its
  // room no matter how many hulls exist.
  let _yardScroll  = 0;
  let _berthScroll = 0;
  /* The barracks grows: 5 bunks, +2 per upgrade. Three rows of cards
     is all the panel holds, so from the tenth bunk on the cards ran off
     the bottom of the panel and the HIRE RECRUIT button was drawn ON
     TOP of the last one. Same treatment as the hangar lists. */
  let _crewScroll  = 0;
  /* Which commander's file is open over the base, and how far down the
     promotion queue has been scrolled (update52a). */
  let _dossierId   = null;
  let _chron       = null;     // the Chronicle open over the base: { page } (update296)
  let _crateOpen   = null;     // a reward crate open over the town: { id, phase sealed|opening|open, t0, res } (update352)
  let _news        = null;     // a chapter closed, shown once over the base: { id, t } (update302, StoryView)
  let _promoScroll = 0;
  /* The pending SELL, waiting for a yes (update54). Holds the action it
     will run and nothing else — the confirmation does not carry a copy
     of the price or the name, it re-reads them when it fires, so the
     dialog cannot sell one thing while saying another. */
  let _confirm     = null;
  /* THE RENAME FIELD (update54): who is being renamed and what has been
     typed so far. `from` is only used to put the old name back on the
     screen — the record is never touched until the player presses OK,
     so ESCAPE really does leave everything as it was. */
  let _rename      = null;
  /* The rack could hold more guns than the panel showed, and the extras
     were unreachable: no FIT, no SELL, just a line reading "…and 2 more
     on the rack". Guns you cannot reach are guns you cannot sell. */
  let _rackScroll  = 0;
  /* Which commander flies the next contract, or null. Only an id: the
     record itself lives in Base.commanders(), and keeping a second copy
     of him here is exactly the pattern that produced the duplicate-item
     bugs this project spent three updates deleting. */
  let _commanderId   = null;
  /* Which animal flies, or null. Only an id — the record lives in
     Base.pets(), same rule as the commander. */
  let _petId       = null;
  let _cpuId       = null;   // commander whose CPU board was just opened
  /* THE LOADOUT AND THE DESTINATION (update113) are screens over the base.
     They borrow every pick the tabs already keep (_mission, _shipIdx,
     _picked, _commanderId, _petId, _hold), so there is no second copy of a
     launch to drift. */
  let _screen      = null;        // null | 'loadout' | 'dest'
  let _hand        = null;        // what the cursor is carrying in the loadout
  let _press       = null;        // where the button went down (for a held drag)
  let _sel         = null;        // the crate last touched (outlined)
  let _filter      = 'ALL';       // the shelf filter
  let _shelfView   = { x: 0, y: 0 };
  let _barrScroll  = 0, _deckScroll = 0;
  let _posts       = {};          // crewId → roomId: where the player posted him
  let _loClock     = 0, _lastPick = -9;
  let _destMoon    = 'luna';
  /* the globe opened by itself over the town (update330): BACK goes home, and its LAUNCH is the loadout — the ship, the crew and the gates first */
  let _moonFromTown = false;
  let _orreryDate  = null;        // null = now; a test pins a date
  /* THE MISSION IS PICKED ON THE MAP (update333, jj 15.12: „tam, gdzie zdobywamy teren, tam jest akt na mapie … trzeba
     zaznaczyć dany akt na mapie, aby zacząć”): on the moon nothing is lit when you fly in — LAUNCH waits for a click on the
     act's ◈ mark (the chapter) or on a contract's card. `MOON_PICK.on` (the old suites, written before it, switch it off). */
  /* …AND THE NEXT CHAPTER IS PICKED FOR YOU (update382, jj 23.12: „ona mi miga, ale dalej nie mogę dać launch … powinno od razu
     być aktywne”): flying in to the moon takes the act's mission, LAUNCH is lit at once; so does a click on its card. A contract
     is still a click away. `auto` false: update333. */
  const MOON_PICK = { on: true, auto: true };
  function _autoPick() {
    if (!MOON_PICK.on || !MOON_PICK.auto || _moonFromTown) return false;
    try {
      const a = Moon.active(_destMoon), ch = Story.next?.();
      if (!a || !ch || !a.chapters?.includes(ch.id)) return false;
      _act('story', ch.id);
      return _story === ch.id;
    } catch (e) { return false; }
  }
  let _moonPicked = false;
  const _moonUnpicked = () => MOON_PICK.on && _screen === 'moon' && !_moonPicked && !_moonFromTown;
  const RACK_VIS   = 3;              // taller rows, so fewer fit
  /* Promotion candidates visible at once. The panel is 386px tall and
     a candidate card is 84 — three fit under the heading with the
     scrollbar, and the fourth would be drawn off the panel, which is a
     candidate the player cannot reach. */
  const PROMO_ROWS = 3;

  function open() {
    const b = Base.get();
    _tab = 'HANGAR'; _groupLast = {}; _yardPick = null;
    _moonFromTown = false;      // update330
    _chron = null;              // update296
    if (typeof MoonView !== 'undefined') MoonView.warmSoon?.('luna');   // update361: Luna's surface charted in the background
    /* A CHAPTER CLOSED ON THE WAY HOME (update302): the one who gave it meets you at the door — once */
    _news = null;
    try { const nw = (typeof Story !== 'undefined' && Story.news) ? Story.news() : null; if (nw) _news = { id: nw.id, t: 0 }; } catch (e) { _news = null; }
    _town = true;               // every visit starts in the street, not behind a door
    /* THE HULL YOU CAME HOME IN IS STILL SELECTED (update54).
       She docks at the END of the hangar list (checkoutShip splices her
       out, storeShip pushes her back), so the LAST entry carrying the
       remembered key is the one that just landed — not the first, which
       would pick a sister hull that never left the base. */
    _shipIdx = 0;
    {
      const want = b.lastShipKey;
      if (want) {
        for (let i = b.ships.length - 1; i >= 0; i--) {
          if (b.ships[i]?.key === want) { _shipIdx = i; break; }
        }
      }
    }
    _confirm = null;      // no question survives leaving the base
    _screen = null; _hand = null; _press = null; _sel = null; _posts = {};
    _barrScroll = 0; _deckScroll = 0; _shelfView = { x: 0, y: 0 };
    _rename  = null;
    _picked = new Set();
    /* THE FIRST CONTRACT IS THE ONE LIT (update104). jj: the card picked
       when you walk into the base was the second one — `lastMission`
       starts every save on Border Patrol, so a fresh run opened on the
       harder job. The first card in the row (the Courier Run, one sector,
       no boss) is the default now, every time; the player picks another
       with one click. */
    _mission = (Base.missions().find(m =>
      typeof missionRefusal !== 'function' || !missionRefusal(m)) || {}).id || 'courier';
    /* A NEW GAME OPENS ON ITS NEXT CHAPTER (update297): the story is the way in; an older save picks it itself. */
    _story = null;
    {
      const nx = typeof Story !== 'undefined' ? Story.next() : null;
      if (nx && Base.get().story?.fresh) { _story = nx.id; _mission = nx.mission; }
    }
    // Sensible default load: fill up on what we have, within reason
    _fuel     = 0;  // He2 rides in cells in the hold now, not as a number
    _missiles = 0;                 // missiles ride in racks now, not as a number
    _hold = null;                  // _buildHold restores whatever was packed
    _buildHold();
    /* A commander who died last run must not still be selected. Re-read
       the mess and keep the pick only if he is really there and home. */
    const home = (Base.commanders?.() ?? []).filter(c => !c.away);
    if (!home.some(c => c.id === _commanderId)) _commanderId = null;
    if (!_commanderId && home.length === 1) _commanderId = home[0].id;
    // An animal that did not come home must not still be selected.
    const kept = Base.pets?.() ?? [];
    if (!kept.some(a => a.id === _petId)) _petId = null;
    /* THE ROSTER THE PLAYER CHOSE LAST TIME (update54), narrowed to
       whoever actually came home — the dead and the still-away are
       simply not there to tick. Only a base that has never launched
       falls back to "the first four in the barracks", and that is the
       one moment when there is nothing better to offer. Picking for the
       player on every visit is what made the list look like it was
       ticking and unticking by itself. */
    const homeCrew = Base.crew();
    const remembered = (b.lastCrew ?? []).filter(id => homeCrew.some(c => c.id === id));
    if (remembered.length) remembered.forEach(id => _picked.add(id));
    /* nobody went last time — the guild's green hands flew her (a new game's first contract), and they are the
       men in the barracks now: the board picks them, or chapter 2 sends a second green crew and docking has to
       let three go (update302) */
    else if (!b.lastCrew?.length) homeCrew.slice(0, 4).forEach(c => _picked.add(c.id));
    _launch = null;
  }

  function consumeLaunch() { const l = _launch; _launch = null; return l; }

  /** Which commander's board the player just asked for. */
  function consumeCpu() { const id = _cpuId; _cpuId = null; return id; }
  /* The promotion screen lives in game.js beside the other full-screen
     panels, so the base asks for it the same way it asks for the CPU
     board: park the id, raise the action, let game.js pick it up. */
  let _levelUpId = null;
  function consumeLevelUp() { const id = _levelUpId; _levelUpId = null; return id; }

  /**
   * Hold sized for the SELECTED hull, keeping whatever still fits.
   *
   * The packed hold is PERSISTED (Base.packedHold). Items dragged out of
   * the warehouse have physically left it, so if the hold only lived in
   * this module they would evaporate the moment the player closed the
   * game — one store means one place for every item, always.
   */
  function _buildHold() {
    if (typeof CargoGrid === 'undefined') { _hold = null; _store = null; return; }
    const b = Base.get();
    const entry = b.ships[_shipIdx];
    const key   = entry?.key ?? 'scout';
    const layout = (typeof SHIP_LAYOUTS !== 'undefined' && SHIP_LAYOUTS[key]) || null;
    // ONE source for the hold's width: the hull's own layout (update46).
    const cols = layout?.cargoCols ?? 5;
    const rows = layout?.cargoRows ?? 4;

    const carried = _hold ? [..._hold.items] : (Base.packedHold?.()?.items ?? []);

    /* SWITCHING HULLS COULD DELETE CARGO (fixed in update48).
       The old version placed straight into the new grids:
           if (_hold.autoPlace(it)) return;
           if (_store?.autoPlace(it)) spilled++;
       — and when BOTH were full the third line simply did not exist.
       The crate was in no grid at all after that, which is deletion
       with extra steps. Build the new pair as CANDIDATES first; if
       even one crate has nowhere to go, nothing is committed and the
       hull stays as it was. */
    const nextHold  = new CargoGrid(cols, rows);
    const nextStore = Base.storeGrid();
    let spilled = 0, stranded = 0;
    carried.forEach(it => {
      if (nextHold.autoPlace(it)) return;
      if (nextStore?.autoPlace(it)) { spilled++; return; }
      stranded++;
    });
    if (stranded) {
      _say(`${stranded} crate(s) fit neither this hull nor the shelf — `
         + 'unload or sell something first.', false);
      return false;
    }
    _hold  = nextHold;
    _store = nextStore;
    _commitPack();
    if (spilled) _say(`${spilled} crate(s) would not fit this hull — back on the shelf.`, false);
    return true;
  }

  /** Write BOTH halves of the one store back to the save. */
  function _commitPack() {
    if (_store) { Base.commitWarehouse?.(_store); _noteStore(); }
    Base.commitPackedHold?.(_hold);
  }

  /* THE SHELF WRITTEN BEHIND OUR BACK (update390, jj: „przedmioty znikają z nagród ze skrzyń, jak wejdziemy do pack the
     hold"). A reward crate is opened by Base: its takings go into the SAVE's shelf, while this screen keeps the grid it
     read when the base was opened — and the next `_commitPack` (PACK THE HOLD, a launch) wrote that old grid back over
     them. The same waited for anything else Base puts on the shelf by itself. So the grid is asked every frame, and
     before it is lent or written, whether the save's shelf is still the one it came from; if somebody else has written it,
     it is read again. Every change made here is committed the moment it is made, so nothing of ours is lost by that —
     only a crate in the hand waits until it is put down. */
  let _storeOf = null;               // the save's record our grid was read from or written to
  const _noteStore = () => { _storeOf = Base.get?.()?.store ?? null; };
  function _freshStore() {
    if (typeof CargoGrid === 'undefined' || !_store || _hand) return false;
    if (_storeOf && (Base.get?.()?.store ?? null) !== _storeOf) { _syncStore(); return true; }
    return false;
  }

  /** The base changed under us (a purchase, a gun fitted, a hull sold) —
   *  re-read the shelf. Nothing has to be reconciled with the packed hold
   *  any more: an item is on the shelf or in the hold, never both. */
  function _syncStore() {
    if (typeof CargoGrid === 'undefined') return;
    _store = Base.storeGrid(); _noteStore();
  }

  /** What the packed hold is worth to the run, in plain numbers. */
  function _holdSummary() {
    const sum = { fuel: 0, missiles: 0, guns: 0, cells: 0, cap: 0 };
    if (!_hold) return sum;
    sum.cells = _hold.usedCells(); sum.cap = _hold.capacity;
    _hold.items.forEach(it => {
      // A STACK carries its count in `qty`; only the legacy parcels have
      // `def.amount`. Reading `amount` on a modern rack or cell gives
      // undefined, so both of these figures used to read NaN on the card.
      const units = it.isStack ? it.qty : (it.def.amount ?? 0);
      if (it.def.kind === 'fuel') sum.fuel += units;
      else if (it.def.kind === 'missiles') sum.missiles += units;
      else if (it.def.kind === 'weapon') sum.guns++;
    });
    return sum;
  }

  /**
   * THE ONE LIVE SHELF (update79).
   *
   * `Base.storeGrid()` deserialises a BRAND NEW grid of brand new
   * items every time it is called — it is a reader, not an accessor.
   * So every screen that called it while the base was open was editing
   * its own private twin of the same shelf, and whichever twin was
   * written back last won.
   *
   * That is where the duplicated CPU chips came from. The player put a
   * chip on the commander's board; the board screen wrote its twin of
   * the shelf back to the save correctly, minus the chip — and then
   * this screen, still holding the twin it had cached BEFORE the board
   * was opened, wrote its own copy back at the next LAUNCH or
   * WAREHOUSE close and put the chip back on the shelf. Two on the
   * board, one on the shelf, and the player could keep going.
   *
   * One object now. Anything opened from the base borrows this shelf
   * rather than reading its own, so there is no second copy to go
   * stale. It is the same rule as everywhere else in this codebase:
   * two copies of one thing will always drift apart.
   */
  function liveShelf() {
    if (!_store) { _store = Base.storeGrid(); _noteStore(); }
    _freshStore();
    return _store;
  }

  /** game.js hands these to LootScreen and gives them back on close. */
  function packGrids() {
    if (!_hold) _buildHold();
    return { store: liveShelf(), hold: _hold };
  }

  /** game.js calls this when the packing screen closes. */
  function commitPack() { _commitPack(); }

  /* ONE VOICE, NOT TWO (update234, przegląd dema 2: „komunikat »Air tank: +700 L from the stock.« pokazuje
     się dwa razy — u góry nachodzi na podtytuł nagłówka, na dole w panelu ON BOARD"). Every word of the base
     went to the toast AND to a line of its own over the screen. The toast says it; the line only stands in
     where there is no toast to say it (the tests' bare engine). */
  function _say(msg, good = true) {
    if (typeof UI !== 'undefined' && UI.notify) { UI.notify(msg, good ? 'good' : 'warn'); _flash = ''; _flashT = 0; return; }
    _flash = msg; _flashT = 3.2;
  }

  // ── Input ───────────────────────────────────────────────

  /** Clamp both hangar lists to what actually exists. Called after any
   *  change to either list AND before every draw, so a sold hull can
   *  never leave the berth list scrolled past its own end. */
  function _clampScroll() {
    const b = Base.get();
    /* the hangar's two rows of tiles (update154): how many show is the layout's call */
    const H = hangarRects();
    _yardScroll  = Utils.clamp(_yardScroll,  0, Math.max(0, H.sale.length - H.yardVis));
    _berthScroll = Utils.clamp(_berthScroll, 0, Math.max(0, H.berthsAll - H.berthVis));
    /* the barracks scroll by rows of pod modules (update155) */
    _crewScroll = Utils.clamp(_crewScroll, 0, barracksRects().scrollMax);
    /* The promotion queue is NOT clamped here. It is clamped where it
       is drawn, and the drawn value is written back — one clamp, in
       the one place that knows how long the queue is this frame. Two
       clamps for one number is the drift this project keeps paying
       for. */
    _rackScroll = Utils.clamp(_rackScroll, 0,
                              Math.max(0, (Base.armoury?.() ?? []).length - RACK_VIS));
  }

  /** The take-off before the map (update201); the suites written before it skip it. */
  const DEPART = { on: true };
  /* NOBODY AT THE HELM, NO START (update208, jj 6.11, the demo review: both recruits
     posted to LIFE SUPPORT, "Nobody at the helm" on the map, the jump refused).
     The old suites, written before it, turn it off (tests/harness.js). */
  const HELM_GATE = { on: true };
  /** Why START CONTRACT waits: men aboard, none of them in the cockpit. null = go. */
  function _helmRefusal() {
    if (!_picked.size) return null;                        // green hands sign on and take the chairs themselves
    const sh = _preview;
    if (!sh?.crew?.length) return null;
    const helm = sh.systems.find(x => x.type === 'piloting');
    if (!helm) return null;
    const at = (c) => (c.homeRoomId ?? c.roomId) === helm.roomId;
    if (sh.crew.some(c => !c.isPet && at(c))) return null;
    return 'Nobody at the helm — drop a man on the COCKPIT.';
  }
  let _departing = false, _departT = 0;
  let _departEntry = null;     // the hull lifting off, already checked out of her berth (update208)
  /** What a click does, small in the corner, while the radio has the foot of the screen (update390). */
  function _hurryHint(ctx, W, H, t) {
    ctx.save(); ctx.fillStyle = '#9db1c8'; ctx.font = '10px Share Tech Mono, monospace'; ctx.textAlign = 'right'; ctx.fillText(t, W - 18, H - 12); ctx.restore();
  }
  /** The hull the home bay shows lifting off (update214): the one the loadout drew, crew and all, or her record built. */
  function _departShip() { return _preview ?? _entryShip(_departEntry); }
  function update(dt) {
    if (_departing) {                       // nothing answers while she lifts off
      _roofStep = dt;
      const hurry = Input.mouse.leftPressed || Input.isPressed('Enter') || Input.isPressed('Escape');
      if (typeof Preflight !== 'undefined' && Preflight.active()) {      // her modules waking (update390): a click goes to the lift-off
        if (Preflight.update(dt) || (hurry && Preflight.canSkip() && Preflight.finish())) { DockArt.depart(); _departT = 0; Input.mouse.leftPressed = false; }
        return null;
      }
      if (typeof Radio !== 'undefined') Radio.update(dt);
      const gone = () => { _departing = false; DockArt?.endSequence?.(); if (typeof Radio !== 'undefined') Radio.clear(); return 'launch'; };
      if (typeof DockArt === 'undefined' || DockArt.departDone()) return gone();
      /* a click hurries it (update214): after the first second, she is gone */
      _departT += dt;
      if (_departT > 1 && hurry) return gone();
      return null;
    }
    _freshStore();                       // the save's shelf changed by somebody else? (update390)
    if (_flashT > 0) _flashT -= dt;
    _blink += dt;
    _liftUpdate(dt);                     // the warehouse forklift (update159)
    _roofStep = dt;

    // The wheel scrolls whichever hangar list the pointer is over. It is
    // read BEFORE the click zones so a scroll never also counts as a
    // click on the card underneath.
    const wheel = Input.mouse.scrollDelta || 0;
    /* The briefing owns the wheel and the keys while it is open
       (update111): ENTER starts the contract, ESCAPE goes back. Nothing
       under a modal answers them — the dossier, the rename field and the
       question all sit ON TOP of the briefing and keep their own keys. */
    if (_news) {                    // update302: ENTER, SPACE or ESCAPE after a moment lets it go
      _news.t += dt;
      if (_news.t > 0.6 && (Input.isPressed('Enter') || Input.isPressed('NumpadEnter') || Input.isPressed('Space') || Input.isPressed('Escape'))) {
        _act('newsClose'); return null;
      }
    }
    const modal = !!(_rename || _confirm || _dossierId || _chron || _news || _crateOpen);
    if (_crateOpen && Input.isPressed('Escape')) { _act('yardCrateClose'); return null; }      // update352
    if (_chron && Input.isPressed('Escape')) { if (_chron.page) _chron.page = null; else _chron = null; return null; }   // update296
    if (_screen && !modal) {
      return _screen === 'loadout' ? _loUpdate(dt) : _screen === 'moon' ? _moonUpdate(dt) : _destUpdate(dt);
    } else if (!_screen && !modal && (Input.isPressed('Enter') || Input.isPressed('NumpadEnter'))) {
      return _act('loadout');
    }
    if (!_screen && !modal) {
      /* the number on a building's label is the key that opens it — from
         the town, and from inside any building (update152) */
      const door = (typeof TownView !== 'undefined' ? TownView.BUILDINGS : [])
        .find(bd => Input.isPressed(`Digit${bd.n}`) || Input.isPressed(`Numpad${bd.n}`));   // 6 is DISPATCH again (update161)
      if (door) return _act('building', door.tab);
      if (!_town && (Input.isPressed('Digit0') || Input.isPressed('Numpad0'))) return _act('town');      // 0: back out on the square (update408, jj 31.12)
    }
    if (!_screen && !modal && !_town && _tab === 'HANGAR' && _yardPick && Input.isPressed('Escape')) {
      _yardPick = null; return null;      // a hull for sale on view: ESC puts your own back (update154)
    }
    if (!_screen && !modal && !_town && Input.isPressed('Escape')) {
      return _act('town');      // ESCAPE behind a door: back out into the town
    }
    if (!_screen && !modal && _town && Input.isPressed('Escape')) {
      return _act('mainMenu');  // ESCAPE in the town: the main menu (update253)
    }
    if (!_screen && !modal && !_town && _tab === 'HANGAR' && Input.isPressed('KeyI')) return _act('interior');
    const tabWheel = _town ? 0 : wheel;      // no list scrolls behind the town
    if (tabWheel && _tab === 'CREW') {
      _crewScroll += wheel > 0 ? 1 : -1;
      _clampScroll();
      return null;
    }
    if (tabWheel && _tab === 'ARMOURY') {
      _crateRow += wheel > 0 ? 1 : -1;       // a shelf at a time (update157); armouryRects() clamps it
      armouryRects();
      return null;
    }
    if (tabWheel && _tab === 'HANGAR') {
      const step = wheel > 0 ? 1 : -1;
      const mx = Input.mouse.x, my = Input.mouse.y, H = hangarRects(), S = H.strip;
      if (Utils.pointInRect(mx, my, S.x, S.y, S.w, S.h)) {
        if (mx >= H.divX) _yardScroll += step; else _berthScroll += step;
        _clampScroll();
        return null;
      }
    }

    /* THE FIELD HAS THE KEYBOARD WHILE IT IS OPEN (update54). Typed
       characters are drained here and nowhere else, so no other screen
       has to know the rename box exists. */
    if (_rename) {
      (Input.typedChars ? Input.typedChars() : []).forEach(ch => {
        if (ch >= ' ' && _rename.buffer.length < 14) _rename.buffer += ch;
      });
      if (Input.isPressed('Backspace')) _rename.buffer = _rename.buffer.slice(0, -1);
      if (Input.isPressed('Escape'))    { _rename = null; return null; }
      if (Input.isPressed('Enter') || Input.isPressed('NumpadEnter')) return _act('renameOk');
    }

    if (!Input.mouse.leftPressed) return null;
    const mx = Input.mouse.x, my = Input.mouse.y;
    for (const z of _zones) {
      if (!Utils.pointInRect(mx, my, z.x, z.y, z.w, z.h)) continue;
      Audio.sfx.uiClick?.();
      return _act(z.act, z.arg);
    }
    return null;
  }

  function _act(act, arg) {
    const b = Base.get();
    switch (act) {
      case 'tab':      _tab = arg; _town = false; _groupLast[_groupOf(arg).key] = arg; break;
      /* A DOOR IN THE TOWN (update149): the building's screen, for now
         the same screen its tab always was. */
      case 'building': {
        if (!TAB_GROUPS.some(q => q.tabs.some(t => t[0] === arg))) break;
        _tab = arg; _town = false; _groupLast[_groupOf(arg).key] = arg;
        break;
      }
      case 'town':     _town = true; break;
      /* The berth click is REFUSED when the packed hold cannot follow
         the player to the new hull — otherwise the crates that fit
         nowhere would be dropped on the floor. */
      case 'ship': {
        const was = _shipIdx;
        _yardPick = null;              // your own ship back in the cradle (update154)
        _shipIdx = arg;
        if (_buildHold() === false) _shipIdx = was;
        // Posts name rooms of a hull; another hull has other rooms.
        if (_shipIdx !== was) _posts = {};
        break;
      }
      // ONE STORE, ONE SCREEN. "Open the warehouse" and "pack the hold"
      // were two ways of looking at the same shelf; they are one button
      // now, because there is one shelf.
      case 'pack':
      case 'warehouse': packGrids(); return 'pack';
      case 'promote': {
        const r = Base.promote(arg);
        _say(r.message, r.ok);
        // A fresh commander is the one you meant to fly.
        if (r.ok && !_commanderId) _commanderId = r.commander.id;
        /* He arrives owing one pick per level, so the promotion screen
           opens straight away — a level 12 commander is twelve
           decisions, and hiding them behind a button nobody presses
           would leave the bonus unspent for the whole first contract. */
        if (r.ok) { _levelUpId = r.commander.id; return 'levelUp'; }
        break;
      }
      case 'levelUp':     _levelUpId = arg; _dossierId = null; return 'levelUp';   // update310: THE CAPTAIN'S PATH
      case 'dossier':     _dossierId = arg; break;
      case 'dossierClose':_dossierId = null; break;
      case 'attrPoint': {
        const cap = Base.commanderById?.(arg?.id);
        if (cap && Commander.spendPoint(cap, arg.attr)) Base.saveCommander?.(cap);
        break;
      }
      case 'noop':        break;
      case 'scrollPromo': _promoScroll += arg; _clampScroll(); break;
      case 'pickCommander': _commanderId = (_commanderId === arg) ? null : arg; break;
      // ── THE LOADOUT AND THE DESTINATION (update113) ──
      case 'briefing':                                   // (the 111 name for it)
      case 'loadout':     _screen = 'loadout'; _hand = null; if (!_hold) _buildHold(); break;
      case 'loClose':     _loReturn(); _screen = null; break;
      case 'loSupply':    _loReturn(); _screen = null; _tab = 'SUPPLY'; _town = false; break;   // update220
      case 'toDest': {
        if (!_loReturn()) { _say('Put what you are carrying down first.', false); break; }
        { const dry = Base.TANK_GATE?.on ? Base.tankRefusal?.(_shipIdx) : null; if (dry) { _say(dry, false); break; } }   // update201
        { const why = HELM_GATE.on ? _helmRefusal() : null; if (why) { _say(why, false); break; } }   // update208
        _screen = 'dest';
        // A contract this commander cannot take is not left lit.
        const m = Base.missions().find(x => x.id === _mission);
        if (!m || (typeof missionRefusal === 'function' && missionRefusal(m, null, _story))) {
          _mission = (Base.missions().find(x => typeof missionRefusal !== 'function' || !missionRefusal(x)) || {}).id || _mission;
        }
        break;
      }
      case 'toLoadout':   _screen = 'loadout'; break;
      case 'destMoon': {
        const open = (typeof Save !== 'undefined' && Save.regionUnlocked) ? Save.regionUnlocked(arg) : arg === 'luna';
        _destMoon = arg;       // a locked moon can be looked at; its panel says why it is shut
        /* the second click on the same moon, quick: in to it (update329) */
        const now = Date.now(), again = _moonClick.key === arg && now - _moonClick.at <= DOUBLE_CLICK_MS;
        _moonClick = again ? { key: null, at: 0 } : { key: arg, at: now };
        if (again) return _act('destZoom', arg);            // shut or open: in to look at it (update331)
        void open;
        break;
      }
      /* THE MOON UP CLOSE (update328): MoonView draws it, ESC or BACK to the orrery */
      /* every moon can be looked at up close (update331, jj 14.12: „nowe księżyce są zablokowane, tylko można na nie zerknąć”):
         behind the Gate it is a look — no contracts in its panel, no LAUNCH */
      case 'orrZoom':     if (arg === 0) _orrZoomAt(1 / ORRERY_ZOOM.max); else _orrZoomAt(arg > 0 ? ORRERY_ZOOM.step : 1 / ORRERY_ZOOM.step); break;   // update333: − + FIT
      case 'destZoom':    _moonFromTown = false; _moonPicked = false; if (typeof MoonView !== 'undefined' && typeof Moon !== 'undefined' && Moon.get(arg)) { _destMoon = arg; _screen = 'moon'; MoonView.open(arg); _autoPick(); } break;
      case 'moonBack':    _screen = _moonFromTown ? null : 'dest'; _moonFromTown = false; break;
      case 'moonLoadout': _moonFromTown = false; return _act('loadout');
      case 'moonShow': {                                 // update333: the chapter's card turns the globe to its mark — the pick is the map's
        const a = typeof Moon !== 'undefined' ? Moon.active(_destMoon) : null;
        if (a && typeof MoonView !== 'undefined') MoonView.select(a.id);
        if (_autoPick()) break;
        _say(`${a ? a.name : 'The mission'} — click its ◈ mark on the map to take the chapter.`, true);
        break;
      }
      case 'moonPick': {
        if (typeof MoonView !== 'undefined') MoonView.select(arg);
        /* THE MISSION'S MARK PICKS ITS CHAPTER (update330, jj 13.12: „klik w znacznik misji = wybór jej rozdziału”) */
        const a = typeof Moon !== 'undefined' ? Moon.active(_destMoon) : null, ch = typeof Story !== 'undefined' ? Story.next?.() : null;
        if (a && a.id === arg && ch && a.chapters.includes(ch.id)) return _act('story', ch.id);
        break;
      }
      case 'destGate':    _screen = null; _tab = 'GATE'; _town = false; break;
      case 'loFilter':    _filter = arg; break;
      case 'scrollShelf': _shelfView.x += arg.dx; _shelfView.y += arg.dy; _shelfWin(); break;
      case 'pickPet':     _petId     = (_petId === arg) ? null : arg; break;
      /* The board is a screen of its own — hand the id up to
         game.js exactly the way PACK HOLD is handed up. */
      case 'cpu':         _cpuId = arg; return 'cpu';
      /* the café (update296) */
      case 'askMei': {
        const r = Base.askMei();
        if (!r.ok) { _say(r.message, false); break; }
        const p = r.kind === 'page' && typeof Lore !== 'undefined' ? Lore.pageById(r.key) : null;
        _say(p ? `Mei: a page for the Chronicle \u2014 \u201C${p.title}\u201D.`
             : r.kind === 'record' ? `Mei: ${CARGO_ITEMS?.[r.key]?.label ?? 'a record'} \u2014 on the SUPPLY shelf now.`
             : `Mei: the recipe of ${RECORD_DEFS?.[r.key]?.label ?? 'a record'} \u2014 every commander at the table has heard it.`, true);
        break;
      }
      /* THE CRATES (update352): one picked in the yard, opened, its takings shown card by card */
      case 'yardCrate': {
        const c = (Base.crates?.() ?? []).find(q => q.id === arg);
        if (c) { _crateOpen = { id: c.id, crate: c, phase: 'sealed', t0: _blink, res: null }; Audio.sfx.uiClick?.(); }
        break;
      }
      case 'yardCrateOpen': {
        if (!_crateOpen || _crateOpen.phase !== 'sealed') break;
        const res = Base.openCrate?.(_crateOpen.id);
        if (!res) { _crateOpen = null; break; }
        _syncStore();                                    // what was in it is on the shelf we hold (update390)
        _crateOpen.res = res; _crateOpen.phase = 'opening'; _crateOpen.t0 = _blink;
        Audio.sfx.dockClunk?.();
        break;
      }
      case 'yardCrateClose': _crateOpen = null; break;
      case 'yardCrateNext': {
        const c = (Base.crates?.() ?? []).find(q => q.id !== _crateOpen?.id);      // not the one that kept what did not fit (update390)
        _crateOpen = c ? { id: c.id, crate: c, phase: 'sealed', t0: _blink, res: null } : null;
        break;
      }
      case 'chronicle':      _chron = { page: null }; break;
      case 'chronPage':      if (_chron) { _chron.page = arg; Base.readPage?.(arg); } break;
      case 'chronBack':      if (_chron) _chron.page = null; break;
      case 'chronStage':     if (_chron) { _chron.stage = arg; _chron.page = null; } break;     // update301
      case 'chronClose':     _chron = null; break;
      case 'newsClose':      if (typeof Story !== 'undefined') Story.clearNews?.(); _news = null;     // update302
        /* GROUND TAKEN: THE GLOBE OPENS BY ITSELF (update330, jj 13.12: „po ostatnim rozdziale terenu kula sama się otwiera,
           teren zmienia kolor na twój i pojawia się następne miejsce misji”) */
        if (typeof Moon !== 'undefined' && typeof MoonView !== 'undefined' && Moon.pendingCaptures?.(_destMoon).length) { _screen = 'moon'; _moonFromTown = true; MoonView.open(_destMoon); }
        break;
      case 'adoptCat': {
        const r = Base.adoptCat();
        _say(r.message, r.ok);
        // The cat you just paid for is the one you meant to take.
        if (r.ok && !_petId) _petId = r.pet.id;
        break;
      }
      case 'buyShip':  {
        const r = Base.buyShip(arg); _say(r.message, r.ok);
        /* the hull you just bought is the one in the cradle, in her new berth (update154) */
        if (r.ok) { _yardPick = null; const i = b.ships.length - 1; _act('ship', i); _berthScroll = Math.max(0, i - 2); }
        _clampScroll(); _syncStore(); break;
      }
      /* A HULL FOR SALE, LOOKED AT IN THE CRADLE (update154); again = back to yours. */
      case 'yardView': _yardPick = arg; break;      // it stays on view — a second click does not put yours back (update262; ESC does)
      /* A BUILDING'S UPGRADE, BOUGHT IN THAT BUILDING (update154, jj: "upgrade budynków
         powinien być możliwy jak jesteśmy w danym budynku … coś w stylu potwierdzenia") */
      case 'upgradeAsk': {
        const o = upgradeOffer(arg);
        if (!o) break;
        if (Base.cc() < o.cost) { _say(`Need ${o.cost} CC.`, false); break; }
        _confirm = { act: 'upgrade', arg, yes: 'BUILD', yesCol: '#1aff8c',
                     text: `${o.label} for ${o.cost} CC?`, detail: `${o.now}  →  ${o.next}` };
        break;
      }
      case 'mission':  _mission = arg; _story = null; _moonPicked = true;
                       if (typeof MoonView !== 'undefined' && _screen === 'moon') MoonView.select('contract:' + arg);   // update351: and on the map
                       break;
      /* A CONTRACT'S MARK ON THE MOON (update351): picks it when it can fly, says why not when it cannot */
      case 'moonContract': {
        const m = Base.missions().find(q => q.id === arg);
        if (!m) break;
        if (typeof MoonView !== 'undefined') MoonView.select('contract:' + arg);
        const shut = typeof missionRefusal === 'function' ? missionRefusal(m) : null;
        if (shut) { _say(`${m.label}: ${shut}`, false); break; }
        return _act('mission', arg);
      }
      case 'story': {                                                // a chapter (update297)
        const ch = typeof Story !== 'undefined' ? Story.chapterById(arg) : null;
        if (ch && !Story.isDone(ch.id)) { _story = ch.id; _mission = ch.mission; _moonPicked = true; _storyCarrier(); _storyModule(); _storyPoster(); _storyApprentice(); _storySidearm(); _storyItem(); _storyTablet(); _storyLevel(); }
        break;
      }
      case 'scrollYard':  _yardScroll  += arg; _clampScroll(); break;
      case 'scrollBerth': _berthScroll += arg; _clampScroll(); break;
      case 'scrollCrew':  _crewScroll  += arg; _clampScroll(); break;
      case 'scrollRack':  _rackScroll  += arg; _clampScroll(); break;
      // The WELD button in the hangar pushed this action and NOTHING
      // listened for it — the quote was drawn, the button lit up, and
      // clicking it played a click and did nothing at all.
      case 'repairHull': { const r = Base.repairHull(_shipIdx); _say(r.message, r.ok); break; }
      case 'fillTanks': {                      // update201; her hold and the live shelf (update204)
        if (!_hold) _buildHold();
        const r = Base.fillShipTanks(_shipIdx, arg, { hold: _hold, store: liveShelf() });
        if (r.ok && (arg === 'pour' || /^(step|full):/.test(arg))) _commitPack();
        _say(r.message, r.ok); break;
      }
      case 'interior':   _interior = !_interior; break;

      case 'crew': {
        if (_picked.has(arg)) _picked.delete(arg);
        else _picked.add(arg);
        break;
      }
      /* A POD (update155): a click opens his file; a second click on the same
         pod inside the double-click window takes him along / leaves him home. */
      /* A CRATE (update157): a click puts its gun on the card; a second click on the
         same crate inside the double-click window fits it to the first free mount. */
      case 'crate': {
        const dbl = _crateClick.i === arg && _blink - _crateClick.t <= 0.35;
        _crateSel = arg;
        _crateClick = dbl ? { i: -1, t: -9 } : { i: arg, t: _blink };
        if (dbl) return _act('fit', arg);
        break;
      }
      case 'scrollCrates': _crateRow += arg; armouryRects(); break;
      case 'bunk': {
        const dbl = _bunkClick.id === arg && _blink - _bunkClick.t <= 0.35;
        _bunkSel = arg;
        _bunkClick = dbl ? { id: null, t: -9 } : { id: arg, t: _blink };
        if (dbl) return _act('crew', arg);
        break;
      }
      case 'hire': { const r = Base.hireRecruit(); _say(r.message, r.ok);
        // Show the last page, where the new hand just landed.
        if (r.ok) { _crewScroll = 9999; _bunkSel = b.barracks[b.barracks.length - 1]?.id ?? _bunkSel; }   // his pod, his file
        _clampScroll(); _syncStore(); break; }
      /* SELLING ASKS FIRST (update54). The button no longer sells; it
         raises the question and the answer sells. `doSellShip` /
         `doSellGun` are the old bodies, reachable only through
         `confirmYes`, so there is exactly one path to a sale. */
      case 'sellShip': {
        const e = b.ships[arg];
        const def = e ? SHIP_CATALOG[e.key] : null;
        const paid = Math.round((def?.cost ?? 0) * (typeof SHIP_RESALE !== 'undefined' ? SHIP_RESALE : 0.3));
        _confirm = { act: 'doSellShip', arg, danger: true,
                     text: `Sell the ${def?.label ?? 'ship'} for ${paid} CC?`,
                     detail: 'Her guns go back on the rack. The hull does not come back.' };
        break;
      }
      case 'bayHangar': {                                  // update347: asks first, like a sale
        const o = Base.bayHangarOffer(arg);
        if (o?.ok) _confirm = { act: 'doBayHangar', arg, yes: 'FIT IT', yesCol: '#1aff8c', yesIcon: 'repair', text: `Fit a fighter hangar across her two free bays for ${o.cost} CC?`,
                                detail: 'The two bays become one hangar room. It cannot be taken out again.' };
        break;
      }
      case 'doBayHangar': { const r = Base.fitBayHangar(arg); _say(r.message, r.ok); _syncStore(); break; }
      case 'doSellShip': { const r = Base.sellShip(arg); _say(r.message, r.ok); if (r.ok) { _shipIdx = 0; _berthScroll = 0; } _clampScroll(); _buildHold(); _syncStore(); break; }
      case 'confirmNo':  _confirm = null; break;
      /* RENAME (update54). Opening copies the current name into a
         buffer; nothing is written until OK, and Base.renameCrew is the
         one place that decides whether the new name is allowed. */
      case 'rename': {
        const rec = [...(b.barracks ?? []), ...(b.pets ?? []), ...(b.commanders ?? [])]
          .find(r => r && r.id === arg);
        if (rec) _rename = { id: arg, from: rec.name, buffer: rec.name ?? '' };
        break;
      }
      case 'renameCancel': _rename = null; break;
      /* HIS SIDEARM (update174): off the shelf into his hand, or back. */
      case 'armCrew':    { const r = Base.armCrew(arg?.id, arg?.defKey); _say(r.message, r.ok); _syncStore(); break; }
      case 'disarmCrew': { const r = Base.disarmCrew(arg); _say(r.message, r.ok); _syncStore(); break; }
      case 'renameOk': {
        if (!_rename) break;
        const r = Base.renameCrew(_rename.id, _rename.buffer);
        _say(r.message, r.ok);
        if (r.ok) _rename = null;      // a refused name keeps the field open
        break;
      }
      case 'confirmYes': {
        const c = _confirm;
        _confirm = null;
        if (c) return _act(c.act, c.arg);
        break;
      }
      case 'fit':      { const r = Base.installWeapon(_shipIdx, arg);  _say(r.message, r.ok); _clampScroll(); _syncStore(); break; }
      case 'unfit':    { const r = Base.uninstallWeapon(_shipIdx, arg); _say(r.message, r.ok); _syncStore(); break; }
      case 'sellGun': {
        const key = (Base.armoury?.() ?? [])[arg];
        const def = key ? (typeof getWeaponDef === 'function' ? getWeaponDef(key) : null) : null;
        const paid = key ? Base.weaponValue(key) : 0;
        _confirm = { act: 'doSellGun', arg, danger: true,
                     text: `Sell the ${def?.label ?? 'gun'} for ${paid} CC?`,
                     detail: 'It leaves the rack for good.' };
        break;
      }
      case 'doSellGun':  { const r = Base.sellWeapon(arg); _say(r.message, r.ok); _clampScroll(); _syncStore(); break; }

      case 'load': {
        /* THE TANK IS GONE (update39). He2 and warheads are both cargo:
           you pack cells and racks onto the hold, and the drive and the
           launchers feed straight out of them. Nothing here loads a
           number any more — the action is kept so an old zone or save
           cannot throw. */
        break;
      }
      /* BUYING (update159): onto the rack — the forklift is told what came and where it went */
      case 'buyQty': {                       // update208: + and − (held Shift: by ten)
        const step = (Input.isHeld?.('ShiftLeft') || Input.isHeld?.('ShiftRight')) ? 10 : 1;
        _buyQty[arg[0]] = Utils.clamp(buyQty(arg[0]) + arg[1] * step, 1, BUY_MAX);
        break;
      }
      case 'buy': {
        const g0 = Base.warehouseGrid(), before = new Map((g0?.items ?? []).map(it => [`${it.defKey}@${_placeOf(it)}`, it.isStack ? it.qty : 1]));
        const r = Base.buySupply(arg[0], arg[1]); _say(r.message, r.ok); _syncStore();
        if (r.ok) _deliver(before, Base.warehouseGrid());
        break;
      }
      /* THE HUNT (update160): a poster's file; HUNT HIM asks, then takes the
         bounty and opens the loadout on his contract; a hunt can be given up. */
      case 'poster':  _posterSel = arg; break;
      case 'huntAsk': {
        const w = Save.wantedById?.(arg);
        if (!w) break;
        const job = MISSIONS[w.mission]?.label ?? 'his contract';
        _confirm = { act: 'hunt', arg, yes: 'HUNT HIM', yesCol: '#ff9a4d',
                     text: `Take the bounty on ${w.name}?`,
                     detail: `${w.bounty} CC alive · you fly the ${job}  ·  ${(Save.hunts?.() ?? []).length + 1} of ${Save.HUNT_MAX} hunts` };
        break;
      }
      case 'hunt': {
        if (!Save.huntWanted?.(arg)) { _say(`${Save.HUNT_MAX} hunts already — give one up first.`, false); break; }
        const w = Save.wantedById(arg);
        _say(`You hunt ${w.name}. He flies the ${MISSIONS[w.mission]?.label ?? 'contract'}.`, true);
        return _act('flyHunt', arg);
      }
      case 'flyHunt': {
        const w = Save.wantedById?.(arg);
        if (w && MISSIONS[w.mission]) _mission = w.mission;
        return _act('loadout');
      }
      case 'dropAsk': {
        const w = Save.wantedById?.(arg);
        if (!w) break;
        _confirm = { act: 'dropHunt', arg, yes: 'GIVE UP', yesCol: '#ff7c20',
                     text: `Give up the hunt for ${w.name}?`, detail: 'His poster stays on the board — you can take him on again.' };
        break;
      }
      case 'dropHunt': { const w = Save.wantedById?.(arg); if (Save.dropHunt?.(arg)) _say(`You stop hunting ${w?.name ?? 'him'}.`, true); break; }
      /* DISPATCH (update161) */
      case 'jobPick': _jobSel = arg; break;
      case 'jobTake': { const r = Base.takeJob(arg); _say(r.message, r.ok); const i = (Base.jobs?.() ?? []).findIndex(j => j.id === arg); if (i >= 0) _jobSel = i; break; }
      case 'jobDrop': { const r = Base.dropJob(arg); _say(r.message, r.ok); break; }
      case 'supplyCombine': { const r = supplyCombine(); _say(r.message, r.ok); break; }   // update220
      case 'shelfPick': case 'holdPick': {          // update211: a click looks, a double-click moves it across
        const key = act === 'holdPick' ? 'h:' + arg : arg, now = _supplyNow();
        if (_supplyClick && _supplyClick.key === key && now - _supplyClick.t <= 0.4) {
          _supplyClick = null;
          const r = act === 'holdPick' ? supplyToShelf(arg) : supplyToHold(arg);
          _say(r.message, r.ok); break;
        }
        _supplyClick = { key, t: now };
        _shelfSel = _shelfSel === key ? null : key; break;
      }
      case 'rackScroll': _rackBay += arg; supplyRects(); break;
      case 'upgrade': { const r = Base.buyUpgrade(arg); _say(r.message, r.ok); _syncStore(); break; }

      /* LAUNCHING OVER A LIVE CONTRACT IS A WRITE-OFF (update57).
         The hull out there, everyone aboard her and everything in her
         hold are gone the moment a new one leaves — the base has no way
         to recall a ship. It is the second irreversible act in this
         screen, so it asks, exactly like SELL does. */
      case 'launch': {
        if (_moonUnpicked()) { _say('Pick the mission on the map first — click its ◈ mark (or a contract card).', false); break; }   // update333
        if (typeof Save !== 'undefined' && Save.hasShipInFlight && Save.hasShipInFlight()) {
          _confirm = { act: 'doLaunch', yes: 'LAUNCH ANYWAY', danger: true, yesIcon: 'launch',       // it said SELL (update392)
                       text: 'A contract is still out there. Launch anyway?',
                       detail: 'That ship, her crew and her whole hold are written off. '
                             + 'CONTINUE brings you back to her instead.' };
          break;
        }
        return _act('doLaunch');
      }
      /* Back to the contract still in the air. game.js owns the run, so
         the base does what it does for every other screen change: names
         the action and lets game.js pick it up (update57). */
      case 'continue': return 'continue';
      /* BACK TO THE MAIN MENU (update253, jj 22.11: „wyjście do głównego menu — teraz tylko F5 działa") */
      case 'mainMenu': return 'mainMenu';
      case 'doLaunch': {
        _freshStore(); _commitPack();
        _departEntry = Base.get().ships[_shipIdx] ?? null;
        _storyKitten();
        _storyCarrier();
        _storyModule();                                  // update315
        _storyPoster();                                  // update316
        const res = Base.launch({
          shipIndex: _shipIdx,
          crewIds: [..._picked],
          commanderId: _commanderId,
          petId: _petId,
          posts: _posts,
          fuel: _fuel, missiles: _missiles,
          mission: _mission,
          story: _story,          // update297
          hold: _hold,
          store: _store,          // the live shelf, not a re-read of the save
        });
        if (!res.ok) { _say(res.message, false); break; }
        _launch = res;
        /* SHE TAKES OFF (update201): the bridge rolls back, the engines spool
           up, the gear comes in, she lifts — in the hangar, then the map. */
        if (DEPART.on && typeof DockArt !== 'undefined' && DockArt.depart) {
          _departing = true; _departT = 0;
          _screen = null; _town = false; _tab = 'HANGAR'; _yardPick = null;
          /* SHE WAKES UP FIRST (update390): the tower's radio check, her modules coming on one by one — then the roof */
          if (typeof Preflight === 'undefined' || !Preflight.begin(_departShip(), SHIP_CATALOG[_departEntry?.key]?.label ?? 'Ship')) DockArt.depart();
          return null;
        }
        return 'launch';
      }
      default: break;
    }
    return null;
  }

  // ── Draw helpers ────────────────────────────────────────

  function _btn(ctx, x, y, w, h, label, opts = {}) {
    const { col = '#4db8ff', act = null, arg = null, on = false,
            enabled = true, sub = null, font = '12px Share Tech Mono, monospace', plate = false } = opts;
    // save/restore: this helper centres text, and leaking that setting
    // put the NEXT label (the second shipyard card) half a width to the
    // left, straight on top of its neighbour.
    ctx.save();
    const hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, x, y, w, h);
    /* THE PAINTED PLATE (update332, jj: „grafika wszystkich okien w bazie"): the big buttons of a room — LOADOUT,
       ◀ TOWN, CONTINUE — on the title screen's metal button (jj's `menu_buttons`), not a drawn box */
    const gold = typeof UIKit !== 'undefined' && !!UIKit.SKIN?.on;      // update379: one kind of key in the whole base
    const pl = plate && !gold ? _plateSheet() : null;
    /* IN A REBUILT WINDOW (update335, the v40 kit): the kit's button — steel, the room's colour on its edge */
    if (!pl && (_kit || gold) && typeof UIKit !== 'undefined') {
      ctx.restore();
      const m = /(\d+)px/.exec(font), size = m ? Math.min(15, +m[1] + 2) : 13;
      const main = opts.main ?? (!!m && +m[1] >= 16);       // the big ones (LAUNCH, START, BUY a hull) are the lit ones (update344)
      /* the icon its words call for, unless the caller says (update361) — `icon: false` for none */
      const ic = opts.icon === false ? null : opts.icon ?? (h >= 18 && w >= 70 ? UIKit.iconFor?.(label) ?? null : null);
      UIKit.button(ctx, x, y, w, h, label, { accent: on ? (opts.onCol ?? col) : col, on, sub, icon: ic, size,
        state: !enabled ? 'disabled' : hot ? (Input.mouse.leftDown ? 'pressed' : 'hover') : 'normal', main });
      if (hot && enabled) Audio.hoverCue?.(`b:${act}:${arg}:${x},${y}`);
      if (act && enabled) _zones.push({ x, y, w, h, act, arg });
      return;
    }
    if (pl) {
      const slot = BASE_PLATE_SLOTS[hot && enabled ? (Input.mouse.leftDown ? 2 : 1) : 0];
      const kx = pl.width / 1024, ky = pl.height / 512;
      if (!enabled) ctx.globalAlpha = 0.5;
      ctx.drawImage(pl, slot[0] * kx, slot[1] * ky, 400 * kx, 80 * ky, x, y, w, h);
      ctx.globalAlpha = 1;
    } else {
    ctx.fillStyle = on ? 'rgba(26,140,255,0.22)'
                  : hot && enabled ? 'rgba(26,140,255,0.12)' : 'rgba(13,17,32,0.9)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.fill();
    ctx.strokeStyle = enabled ? (on ? '#4db8ff' : col) : '#2a3346';
    ctx.lineWidth = on ? 2 : 1;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.stroke();
    }
    ctx.fillStyle = enabled ? (on ? '#c8e8ff' : col) : '#3d4a63';
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + (sub ? -2 : 4));
    if (sub) {
      ctx.fillStyle = enabled ? (pl ? '#a8bcd4' : '#9db1c8') : '#3d4a63';
      ctx.font = '9px Share Tech Mono, monospace';
      ctx.fillText(sub, x + w / 2, y + h / 2 + 12);
    }
    ctx.restore();
    // One chirp when the pointer arrives, not sixty a second.
    if (hot && enabled) Audio.hoverCue?.(`b:${act}:${arg}:${x},${y}`);
    if (act && enabled) _zones.push({ x, y, w, h, act, arg });
  }

  /* ── THE BASE IN DRAWN ART (update332, prompts v39) ─────────────
     Every piece is optional: no file → the room as it was. `menu_buttons` is jj's (v37, on the title screen):
     slots normal / hover / pressed, 400×80 on a 1024×512 sheet. The v39 pieces, when they come:
       base_ui_header  1920×93  the band under the room's name and the building buttons (y 0–62)
       base_ui_footer  1920×192 the foot: the keeper's plate, the contract's plate, the buttons' bay (y 592–720)
       base_ui_frame   512×512  a frame, 48 px of border, nothing inside — nine pieces round a room or a panel
       base_ui_tabs    1024×256 three building buttons, 300×94 at y 81: normal, hover, here
       room_bg_<room>  1920×1080 the room itself, behind the panels (hangar, armoury, barracks, mess, supply,
                                 dispatch, wanted, gate) — drawn by TownView.drawRoom */
  const BASE_PLATE_SLOTS = [[56, 60], [568, 60], [56, 300], [568, 300]];
  const BASE_TAB_SLOTS = [[32, 81], [362, 81], [692, 81]];
  const BASE_FRAME = { src: 48, dst: 14 };
  function _art(name) {
    if (typeof Assets === 'undefined' || !Assets.has || !Assets.has(name)) return null;
    const im = Assets.get(name);
    return im && im.width > 0 ? im : null;
  }
  /** The frames in one of the new finishes (update392, js/uitrim.js)? */
  const _trimOn = () => typeof UITrim !== 'undefined' && UITrim.on();
  function _plateSheet() { return _art('menu_buttons'); }
  /** A frame in nine pieces round x,y,w,h: the corners as they are, the edges stretched, the middle left alone. */
  function _nine(ctx, im, x, y, w, h, src = BASE_FRAME.src, dst = BASE_FRAME.dst) {
    const s = src * im.width / 512, t = src * im.height / 512, IW = im.width, IH = im.height;
    const d = Math.min(dst, w / 2, h / 2);
    const P = [[0, s, 0, d], [s, IW - 2 * s, d, w - 2 * d], [IW - s, s, w - d, d]];
    const Q = [[0, t, 0, d], [t, IH - 2 * t, d, h - 2 * d], [IH - t, t, h - d, d]];
    ctx.save(); ctx.imageSmoothingEnabled = true;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      if (i === 1 && j === 1) continue;
      const [sx, sw, dx, dw] = P[i], [sy, sh, dy, dh] = Q[j];
      if (dw > 0 && dh > 0) ctx.drawImage(im, sx, sy, sw, sh, x + dx, y + dy, dw, dh);
    }
    ctx.restore();
  }

  function _panel(ctx, x, y, w, h, title, alpha = 0.92) {
    ctx.fillStyle = `rgba(10,14,26,${alpha})`;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.fill();
    ctx.strokeStyle = '#1e2d4a'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.stroke();
    if (title) {
      ctx.fillStyle = '#4db8ff';
      ctx.font = '12px Orbitron, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(title, x + 12, y + 20);
    }
  }

  function _bar(ctx, x, y, w, val, max, col) {
    ctx.fillStyle = '#0a1018';
    ctx.fillRect(x, y, w, 8);
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w * Utils.clamp(max ? val / max : 0, 0, 1), 8);
    ctx.strokeStyle = '#1e2d4a'; ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, 8);
  }

  /**
   * A vertical scrollbar for a list that shows `visible` of `total` rows
   * starting at `first`. Arrows top and bottom, a thumb sized to the
   * fraction on screen. Draws nothing at all when everything fits, so a
   * short list never grows furniture it does not need.
   */
  function _scrollBar(ctx, x, y, h, first, visible, total, act) {
    if (total <= visible) return;
    const AW = 14;                       // arrow button height
    const upOn = first > 0, dnOn = first + visible < total;

    const arrow = (ay, glyph, on, delta) => {
      ctx.fillStyle = on ? 'rgba(26,140,255,0.16)' : 'rgba(13,17,32,0.85)';
      ctx.beginPath(); ctx.roundRect(x, ay, 12, AW, 3); ctx.fill();
      ctx.strokeStyle = on ? '#4db8ff' : '#2a3346'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(x, ay, 12, AW, 3); ctx.stroke();
      ctx.fillStyle = on ? '#9fdcff' : '#3d4a63';
      ctx.font = '9px Share Tech Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(glyph, x + 6, ay + AW / 2 + 3);
      ctx.textAlign = 'left';
      if (on) _zones.push({ x, y: ay, w: 12, h: AW, act, arg: delta });
    };

    arrow(y, '▲', upOn, -1);
    arrow(y + h - AW, '▼', dnOn, 1);

    const trackY = y + AW + 3, trackH = h - AW * 2 - 6;
    ctx.fillStyle = 'rgba(6,9,16,0.9)';
    ctx.fillRect(x + 3, trackY, 6, trackH);
    const thumbH = Math.max(14, Math.round(trackH * visible / total));
    const span   = Math.max(1, total - visible);
    const thumbY = trackY + Math.round((trackH - thumbH) * (first / span));
    ctx.fillStyle = '#4db8ff';
    ctx.globalAlpha = 0.65;
    ctx.fillRect(x + 3, thumbY, 6, thumbH);
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#8aa0ba';
    ctx.font = '9px Share Tech Mono, monospace';
    ctx.textAlign = 'center';
    ctx.save();
    ctx.translate(x + 6, y + h + 12);
    ctx.fillText(visible === 1 && _tidy() ? `${first + 1}/${total}` : `${first + 1}-${Math.min(total, first + visible)}/${total}`, 0, 0);
    ctx.restore();
    ctx.textAlign = 'left';
  }

  // ── Draw ────────────────────────────────────────────────

  let _roomBarShown = false;
  /** Where a notice pops up (update216, jj's review: "powiadomienia u góry zasłaniają przyciski budynków"):
   *  in a building, over the bottom of the NEXT CONTRACT card — not over the buttons in the header. */
  function notifBox() {
    /* in the town (update351): on the sky under the title band, left of the Gate — the band has LOADOUT now */
    if (_town && !_screen && !_roomBarShown) return { x: 280, y: TOWN_HEAD_H + 6, w: 520, h: 42 };
    if (!_roomBarShown || _screen) return null;
    const B = ROOM_BAR.brief;
    return { x: B.x + 4, y: B.y + B.h - 46, w: B.w - 8, h: 42 };
  }
  /* WHAT IT IS, UNDER THE MOUSE (update254, jj 23.11: „wszędzie info itemów — loadout i supply też na hover"):
     the goods drawn on SUPPLY leave their rectangles here; the loadout reads its own grids. Drawn last (game.js). */
  let _tipZones = [];
  function drawTips(ctx) {
    if (typeof LootScreen === 'undefined' || !LootScreen.drawTip || _hand || _departing) return;
    const mx = Input.mouse.x, my = Input.mouse.y;
    let it = null;
    if (_screen === 'loadout') {
      const c = _loCellAt(mx, my);
      it = c ? c.grid.at?.(c.cx, c.cy) ?? null : null;
    } else if (!_screen && !_town) {
      it = _tipZones.find(z => Utils.pointInRect(mx, my, z.x, z.y, z.w, z.h))?.item ?? null;
    }
    LootScreen.drawTip(ctx, it, mx, my);                             // null too: a locked tip stays (update273)
  }

  function draw(ctx) {
    _zones = [];
    _tipZones = [];
    _roomBarShown = false;
    const W = Renderer.getWidth(), H = Renderer.getHeight();
    const b = Base.get();
    /* SHE LIFTS OFF IN THE HOME BAY (update214, jj: "zniknie ekran pustego hangaru przy starcie"):
       the whole screen is Terra's hangar with her in it — the roof's leaves part, she climbs out
       through them, they close behind her — not the hangar's panels with her berth checked out */
    if (_departing && typeof StationScene !== 'undefined' && StationScene.drawHome) {
      const sh = _departShip();
      const ph = typeof DockArt !== 'undefined' && DockArt.phase ? DockArt.phase() : null;
      const said = typeof Radio !== 'undefined' && Radio.busy();
      if (typeof Preflight !== 'undefined' && Preflight.active() && Preflight.draw(ctx, W, H, ph)) {
        Radio.draw(ctx, W, H); _hurryHint(ctx, W, H, 'click — straight to the lift-off');
        return;
      }
      if (said && StationScene.drawHome(ctx, sh, ph, { win: { x: 0, y: 0, w: W, h: H } })) {      // the tower's last words over her going
        Radio.draw(ctx, W, H); _hurryHint(ctx, W, H, 'click — straight to the ship');
        return;
      }
      if (StationScene.drawHome(ctx, sh, ph, { win: { x: 0, y: 0, w: W, h: H },
          caption: `LIFT-OFF — ${(SHIP_CATALOG[_departEntry?.key]?.label ?? 'YOUR SHIP').toUpperCase()}`, hint: 'click — straight to the ship' })) return;
    }

    /* THE TOWN (update149) is the whole screen: the painting, its
       labels, and the bar with the next contract. Behind a door it is
       the screen as it always was, with ◀ TOWN in the title row; THE
       HILL is a place of its own, painted full screen under the tabs. */
    const inTown = _town && !_screen && typeof TownView !== 'undefined';
    const onHill = !_town && !_screen && _tab === 'MEMORIAL';
    if (inTown) {
      _drawTown(ctx, W, H, b);
    } else if (_screen) {
      /* Under the briefing (update138) nothing of the base is drawn: it
         covers the whole screen, and the hangar under it was building a
         second picture of the same ship every frame. The moon's screen lays its own sky (update394: it was drawn twice) */
      if (_screen !== 'moon') Renderer.drawBackground(0);
    } else {
      /* INSIDE A BUILDING (update152, jj: "klikamy w hangar, to idziemy do
         hangaru, i exit — do wszystkich"). No tab bar: the town is the way
         between buildings (and 1-9 from any of them). The room is painted
         behind, its name and its keeper's line on it; ◀ TOWN and LOADOUT
         at the foot. THE HILL is its own picture, as before. */
      if (onHill) _drawHillBack(ctx, W, H);
      else if (typeof TownView !== 'undefined') TownView.drawRoom(ctx, _tab);
      else { Renderer.drawBackground(0); ctx.fillStyle = 'rgba(7,8,15,0.82)'; ctx.fillRect(0, 0, W, H); }
      _drawRoomHeader(ctx, W, H);
      const { x: px, y: py, w: pw, h: ph } = ROOM_RECT;
      const kitTab = KIT.on && KIT_TABS.has(_tab) && typeof UIKit !== 'undefined';   // update335: its own glass panels
      if (!onHill && !kitTab) {
        /* a painted room shows through more (update332): its own picture behind the panel */
        _panel(ctx, px, py, pw, ph, null, (typeof TownView !== 'undefined' && TownView.painted?.(_tab)) ? 0.6 : 0.78);
        const fr = _art('base_ui_frame');
        if (fr) _nine(ctx, fr, px - 6, py - 6, pw + 12, ph + 12);
      }
      if (_tab === 'HANGAR')   { _kit = kitTab; try { _drawHangar(ctx, px, py, pw, ph, b); } finally { _kit = false; } }
      if (_tab === 'ARMOURY')  { _kit = kitTab; try { _drawArmoury(ctx, px, py, pw, ph, b); } finally { _kit = false; } }
      if (_tab === 'CREW')     { _kit = kitTab; try { _drawCrew(ctx, px, py, pw, ph, b); } finally { _kit = false; } }
      if (_tab === 'MESS')     { _kit = kitTab; try { _drawMess(ctx, px, py, pw, ph, b); } finally { _kit = false; } }
      if (_tab === 'SUPPLY')   { _kit = kitTab; try { _drawSupply(ctx, px, py, pw, ph, b); } finally { _kit = false; } }
      if (_tab === 'MEMORIAL') _drawMemorial(ctx, W, H);
      if (_tab === 'WANTED')   { _kit = kitTab; try { _drawWanted(ctx, px, py, pw, ph); } finally { _kit = false; } }
      if (_tab === 'GATE')     { _kit = kitTab; try { _drawGate(ctx, px, py, pw, ph); } finally { _kit = false; } }
      if (_tab === 'DISPATCH') { _kit = kitTab; try { _drawDispatch(ctx); } finally { _kit = false; } }
      _drawRoomBar(ctx, W, H, b, onHill);
      _roomBarShown = true;
    }

    if (_flashT > 0 && _flash) {
      ctx.globalAlpha = Utils.clamp(_flashT, 0, 1);
      ctx.fillStyle = '#ffd700';
      ctx.font = '12px Share Tech Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(_flash, W / 2, 128);
      ctx.globalAlpha = 1;
    }

    /* ── THE PRE-FLIGHT BRIEFING (update111) ──
       Over the tabs, under the dossier / rename / question — those can be
       raised FROM it (the launch-over-a-live-contract question is). It
       clears the zones first, so nothing behind it can be pressed. */
    if (_screen) {
      _zones = [];
      if (_screen === 'loadout') _drawLoadout(ctx, W, H, b);
      else {
        _kit = KIT.on && KIT_TABS.has('DEST') && typeof UIKit !== 'undefined';    // update344
        try {
          if (_screen === 'moon' && typeof MoonView !== 'undefined') {
            MoonView.draw(ctx, W, H, _zones);
            _drawContracts(ctx, b, _destRects(W, H), (typeof Save !== 'undefined' && Save.regions) ? Save.regions() : {}, _orreryNow(), 'moon');
          }
          else _drawDest(ctx, W, H, b);
        } finally { _kit = false; }
      }
      if (_flashT > 0 && _flash) {
        ctx.globalAlpha = Utils.clamp(_flashT, 0, 1);
        ctx.fillStyle = '#ffd700'; ctx.font = '12px Share Tech Mono, monospace'; ctx.textAlign = 'center';
        ctx.fillText(_flash, W / 2, _screen === 'loadout' ? 640 : 700);
        ctx.globalAlpha = 1; ctx.textAlign = 'left';
      }
    }

    /* ── A CRATE BEING OPENED, OVER THE TOWN (update352) — its own buttons only ── */
    if (_crateOpen) {
      _zones = [];
      _kit = KIT.on && typeof UIKit !== 'undefined';
      try { _drawCrateView(ctx, W, H); } finally { _kit = false; }
    }

    /* ── THE COMMANDER'S FILE, OVER EVERYTHING (update52a) ──
       Drawn LAST and it CLEARS the zone list first, so nothing behind
       it can be clicked through the panel. A modal that leaves the
       buttons under it live is worse than no modal: the player presses
       LAUNCH aiming at a line of text. */
    const dossier = _dossierId ? Base.commanderById?.(_dossierId) : null;
    if (dossier) {
      _zones = [];
      const r = Renderer.drawCommanderDossier(ctx, dossier, { base: !dossier.away });
      _zones.push({ ...r.close, act: 'dossierClose' });
      // RENAME from the file itself (update54) — before the swallow-all
      // panel zone below, or the panel would eat the press.
      if (r.rename) _zones.push({ ...r.rename, act: 'rename', arg: _dossierId });
      // Attribute points from the file (update98), same door as the screen.
      if (r.path) _zones.push({ ...r.path, act: 'levelUp', arg: _dossierId });      // update310: his points go on the tree
      if (r.kit) _zones.push({ ...r.kit, act: 'cpu', arg: _dossierId });            // update392: his tablets, from his file
      /* Anywhere else on the panel swallows the click; anywhere OUTSIDE
         it closes, which is what every player tries first. */
      _zones.push({ ...r.panel, act: 'noop' });
      _zones.push({ x: 0, y: 0, w: W, h: H, act: 'dossierClose' });
    } else if (_dossierId) {
      _dossierId = null;      // he was lost or promoted away while open
    }

    /* ── THE CHRONICLE, OVER EVERYTHING (update296): the same modal contract — its own buttons only ── */
    if (_chron && typeof Renderer !== 'undefined' && Renderer.drawChronicle) {
      _zones = [];
      const r = Renderer.drawChronicle(ctx, { page: _chron.page, stage: _chron.stage ?? null });
      _zones.push({ ...r.close, act: 'chronClose' });
      if (r.back) _zones.push({ ...r.back, act: 'chronBack' });
      r.cards.forEach(c => _zones.push({ ...c, act: 'chronPage', arg: c.key }));
      (r.stages ?? []).forEach(s => _zones.push({ ...s, act: 'chronStage', arg: s.key }));       // update301
      _zones.push({ ...r.panel, act: 'noop' });
      _zones.push({ x: 0, y: 0, w: W, h: H, act: 'chronClose' });
    }

    /* ── A CHAPTER CLOSED, OVER EVERYTHING (update302): the giver, the stamp, the next one — or, after the last, the
       end of Act I. Its own button only; a click beside the small card puts it away after a second. ── */
    if (_news && typeof StoryView !== 'undefined' && typeof Story !== 'undefined') {
      const ch = Story.chapterById(_news.id);
      if (!ch) _news = null;
      else {
        _zones = [];
        /* the end of an act written to its end (update311: Act II's last chapter so far is not one) */
        const last = Story.endsAct ? Story.endsAct(ch) : Story.lastChapter?.()?.id === ch.id;
        const who = Story.giverName(ch.giver), face = StoryView.giverFace(ch.giver);
        const nx = Story.next();
        const r = last
          ? StoryView.drawActEnd(ctx, _actEndInfo(ch, who, face), _news.t, W, H)
          : StoryView.drawDone(ctx, { ch, who, role: Story.GIVERS?.[ch.giver]?.role ?? '', face, mouse: Input.mouse,
                                      doneText: Story.doneText?.(ch) ?? null,           // with what came of the answers (update322)
                                      next: nx ? { n: nx.n, title: nx.title, who: Story.giverName(nx.giver), kick: Story.kick?.(nx) } : null,
                                      later: nx ? null : _laterLine() }, _news.t, W, H);
        _zones.push({ ...r.ok, act: 'newsClose' });
        if (r.panel) _zones.push({ ...r.panel, act: 'noop' });
        _zones.push({ x: 0, y: 0, w: W, h: H, act: (!last && _news.t > 1) ? 'newsClose' : 'noop' });
      }
    }

    /* ── THE RENAME FIELD (update54) ───────────────────────────
       Same modal contract as the two below: drawn last, clears the
       zones, only its own buttons are live. The player types over the
       name he clicked; ENTER accepts, ESCAPE walks away. A refused
       name (already taken, or empty) leaves the box open with the
       reason on the flash line, because closing it would throw away
       what he typed. */
    if (_rename && _v57('confirm')) {
      /* IN THE v57 KIT (update357, jj's GPT `v57_pytania`): RENAME on a plate, the old name, the kit's field, OK / CANCEL */
      _zones = [];
      const r = _renameRects(W, H);
      ctx.fillStyle = 'rgba(3,5,10,0.72)';
      ctx.fillRect(0, 0, W, H);
      UIKit.modal(ctx, r.panel.x, r.panel.y, r.panel.w, r.panel.h, { title: 'RENAME', titleCol: '#e2ecf8', accent: '#4db8ff' });
      UIKit.text(ctx, `was ${_rename.from ?? ''}`, r.panel.x + r.panel.w / 2, r.panel.y + 46, { size: 13, col: '#9fb4cc', align: 'center' });
      UIKit.field(ctx, r.field.x, r.field.y, r.field.w, r.field.h, _rename.buffer, { t: _blink, accent: '#4db8ff' });
      _kitBtn(ctx, r.ok, 'OK', 'renameOk', '#4db8ff', true);
      _kitBtn(ctx, r.cancel, 'CANCEL', 'renameCancel', '#9fb4cc', false);
      _zones.push({ ...r.panel, act: 'noop' });
      _zones.push({ x: 0, y: 0, w: W, h: H, act: 'renameCancel' });
      return;
    }
    if (_rename) {
      _zones = [];
      const r = _renameRects(W, H);
      ctx.fillStyle = 'rgba(3,5,10,0.72)';
      ctx.fillRect(0, 0, W, H);
      _panel(ctx, r.panel.x, r.panel.y, r.panel.w, r.panel.h, null);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#4db8ff';
      ctx.font = '14px Orbitron, monospace';
      ctx.fillText('RENAME', r.panel.x + r.panel.w / 2, r.panel.y + 30);
      ctx.fillStyle = '#9db1c8';
      ctx.font = '10px Share Tech Mono, monospace';
      ctx.fillText(`was ${_rename.from ?? ''}`, r.panel.x + r.panel.w / 2, r.panel.y + 48);

      // The field itself
      ctx.fillStyle = 'rgba(6,10,20,0.95)';
      ctx.fillRect(r.field.x, r.field.y, r.field.w, r.field.h);
      ctx.strokeStyle = '#4db8ff'; ctx.lineWidth = 1;
      ctx.strokeRect(r.field.x + 0.5, r.field.y + 0.5, r.field.w - 1, r.field.h - 1);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#c8e8ff';
      ctx.font = '15px Share Tech Mono, monospace';
      const caret = (Math.floor(_blink * 2) % 2) ? '_' : ' ';
      ctx.fillText(`${_rename.buffer}${caret}`, r.field.x + 10, r.field.y + 24);

      _btn(ctx, r.ok.x, r.ok.y, r.ok.w, r.ok.h, 'OK', { act: 'renameOk' });
      _btn(ctx, r.cancel.x, r.cancel.y, r.cancel.w, r.cancel.h, 'CANCEL',
           { act: 'renameCancel', col: '#9db1c8' });
      _zones.push({ ...r.panel, act: 'noop' });
      _zones.push({ x: 0, y: 0, w: W, h: H, act: 'renameCancel' });
      return;      // nothing under a text field is clickable
    }

    /* ── ARE YOU SURE? (update54) ──────────────────────────────
       SELL used to be one click from gone: a gun or a whole hull left
       the base on a misclick and the only trace was a line of green
       text saying how much you got for it. Selling is the one action
       in this screen with no undo, so it is the one that asks.
       Same modal contract as the dossier above: drawn last, clears the
       zones, and the only live buttons are its own. */
    if (_confirm && _v57('confirm')) {
      /* IN THE v57 KIT (update357): ARE YOU SURE? on a plate, the question with its money in green, what changes under
         it, the answer lit in its own colour and CANCEL in steel */
      _zones = [];
      const r = _confirmRects(W, H), cx = r.panel.x + r.panel.w / 2;
      ctx.fillStyle = 'rgba(3,5,10,0.72)';
      ctx.fillRect(0, 0, W, H);
      UIKit.modal(ctx, r.panel.x, r.panel.y, r.panel.w, r.panel.h, { title: 'ARE YOU SURE?', titleCol: '#e2ecf8', accent: '#ffb020', icon: 'warning' });
      _moneyLine(ctx, _confirm.text, cx, r.panel.y + 52, 16);
      ctx.font = '13px Share Tech Mono, monospace';
      if (_confirm.detail && _tidy() && (ctx.measureText?.(_confirm.detail)?.width ?? 0) > r.panel.w - 70) {      // two lines of it, smaller, inside the window (update392)
        ctx.fillStyle = 'rgba(6,10,18,0.9)'; ctx.fillRect(r.panel.x + 24, r.panel.y + 64, r.panel.w - 48, 38);
        ctx.strokeStyle = UIKit.STEEL.mid; ctx.lineWidth = 1; ctx.strokeRect(r.panel.x + 24.5, r.panel.y + 64.5, r.panel.w - 49, 37);
        ctx.font = '12px Share Tech Mono, monospace'; ctx.fillStyle = '#c8d8ec';
        const ws = _confirm.detail.split(' '), all = ctx.measureText(_confirm.detail).width; let a = '', i = 0;
        while (i < ws.length && ctx.measureText(`${a} ${ws[i]}`).width < all / 2 + 18) a = a ? `${a} ${ws[i++]}` : ws[i++];
        ctx.textAlign = 'center'; ctx.fillText(a, cx, r.panel.y + 79); ctx.fillText(ws.slice(i).join(' '), cx, r.panel.y + 95); ctx.textAlign = 'left';
      } else if (_confirm.detail) {                                 // what changes, on its own sunk strip (update361)
        const dw = Math.min(r.panel.w - 60, (ctx.measureText?.(_confirm.detail)?.width ?? 120) + 40);
        ctx.fillStyle = 'rgba(6,10,18,0.9)'; ctx.fillRect(cx - dw / 2, r.panel.y + 66, dw, 26);
        ctx.strokeStyle = UIKit.STEEL.mid; ctx.lineWidth = 1; ctx.strokeRect(cx - dw / 2 + 0.5, r.panel.y + 66.5, dw - 1, 25);
        UIKit.text(ctx, _confirm.detail, cx, r.panel.y + 84, { size: 13, col: '#c8d8ec', align: 'center' });
      }
      /* what cannot be taken back is asked in red (update392) */
      const bad = _tidy() && _confirm.danger;
      _kitBtn(ctx, r.yes, _confirm.yes ?? 'SELL', 'confirmYes', bad ? '#ff5566' : _confirm.yesCol ?? '#ffb020', true, null, _confirm.yesIcon);
      _kitBtn(ctx, r.no, 'CANCEL', 'confirmNo', '#9fb4cc', false, null, 'cross');
      _zones.push({ ...r.panel, act: 'noop' });
      _zones.push({ x: 0, y: 0, w: W, h: H, act: 'confirmNo' });
      return;
    }
    if (_confirm) {
      _zones = [];
      const r = _confirmRects(W, H);
      ctx.fillStyle = 'rgba(3,5,10,0.72)';
      ctx.fillRect(0, 0, W, H);
      _panel(ctx, r.panel.x, r.panel.y, r.panel.w, r.panel.h, null);
      ctx.strokeStyle = '#ffb020'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(r.panel.x, r.panel.y, r.panel.w, r.panel.h, 6);
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffb020';
      ctx.font = '15px Orbitron, monospace';
      ctx.fillText('ARE YOU SURE?', r.panel.x + r.panel.w / 2, r.panel.y + 34);
      ctx.fillStyle = '#c8d8f0';
      ctx.font = '12px Share Tech Mono, monospace';
      ctx.fillText(_confirm.text, r.panel.x + r.panel.w / 2, r.panel.y + 62);
      if (_confirm.detail) {
        ctx.fillStyle = '#9db1c8';
        ctx.font = '10px Share Tech Mono, monospace';
        ctx.fillText(_confirm.detail, r.panel.x + r.panel.w / 2, r.panel.y + 82);
      }

      _btn(ctx, r.yes.x, r.yes.y, r.yes.w, r.yes.h, _confirm.yes ?? 'SELL',
           { act: 'confirmYes', col: _confirm.yesCol ?? '#ffb020' });
      _btn(ctx, r.no.x, r.no.y, r.no.w, r.no.h, 'CANCEL',
           { act: 'confirmNo', col: '#9db1c8' });
      // Anywhere else on the panel swallows the click; outside it cancels.
      _zones.push({ ...r.panel, act: 'noop' });
      _zones.push({ x: 0, y: 0, w: W, h: H, act: 'confirmNo' });
    }
  }

  /* THE v57 KIT'S HELPERS (update357) */
  const _v57 = (k) => typeof UIKit !== 'undefined' && !!UIKit.V57?.[k];
  /** A kit button on `r` that is also its zone. */
  function _kitBtn(ctx, r, label, act, col, main, arg = null, icon = undefined) {
    const hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, r.x, r.y, r.w, r.h);
    UIKit.button(ctx, r.x, r.y, r.w, r.h, label, { accent: col, main, size: 14, icon: icon === undefined ? (UIKit.iconFor?.(label) ?? null) : icon,
      state: hot ? (Input.mouse.leftDown ? 'pressed' : 'hover') : 'normal' });
    if (hot) Audio.hoverCue?.(`k:${act}:${arg}`);
    _zones.push({ ...r, act, arg });
  }
  /** One centred line with every „N CC” in green (the kit's money colour). */
  function _moneyLine(ctx, s, cx, y, size = 14) {
    const parts = String(s ?? '').split(/(\d[\d,]* CC)/);
    ctx.font = `${size}px Share Tech Mono, monospace`;
    const IW = size + 4;                                    // the coin before every sum (update361)
    const w = parts.reduce((a, p) => a + (ctx.measureText?.(p)?.width ?? p.length * size * 0.6) + (/\d CC$/.test(p) ? IW : 0), 0);
    let x = cx - w / 2;
    parts.forEach(p => {
      if (!p) return;
      const cc = /\d CC$/.test(p);
      if (cc) { UIKit.icon(ctx, 'money', x + size / 2, y - size * 0.35, size + 1, '#1aff8c'); x += IW; }
      ctx.font = `${size}px Share Tech Mono, monospace`;
      UIKit.text(ctx, p, x, y, { size, col: cc ? '#1aff8c' : '#e2ecf8' });
      x += ctx.measureText?.(p)?.width ?? p.length * size * 0.6;
    });
  }

  /* ONE SOURCE FOR THE CONFIRM GEOMETRY — the drawing and the hit test
     read the same rectangles, so a button cannot move on screen without
     its click coming along (the rule `Renderer.orderRects()` set in
     update53). Exported for the tests through `confirmRects`. */
  function _renameRects(W = Renderer.getWidth(), H = Renderer.getHeight()) {
    const w = 380, h = 170;
    const x = Math.round((W - w) / 2), y = Math.round((H - h) / 2);
    const bw = 130, bh = 32, gap = 20;
    return {
      panel:  { x, y, w, h },
      field:  { x: x + 30, y: y + 62, w: w - 60, h: 34 },
      ok:     { x: x + w / 2 - bw - gap / 2, y: y + h - bh - 18, w: bw, h: bh },
      cancel: { x: x + w / 2 + gap / 2,      y: y + h - bh - 18, w: bw, h: bh },
    };
  }

  function _confirmRects(W = Renderer.getWidth(), H = Renderer.getHeight()) {
    const w = 460, h = 176;                                   // update361: room for the icons, bigger answers
    const x = Math.round((W - w) / 2), y = Math.round((H - h) / 2);
    const bw = 176, bh = 42, gap = 22;
    const by = y + h - bh - 18;
    return {
      panel: { x, y, w, h },
      yes:   { x: x + w / 2 - bw - gap / 2, y: by, w: bw, h: bh },
      no:    { x: x + w / 2 + gap / 2,      y: by, w: bw, h: bh },
    };
  }

  /**
   * THE MOON GATE SCREEN (update56).
   *
   * Schematic on the left, parts list on the right, one line at the
   * bottom saying plainly that it cannot be built in this version.
   * Everything is drawn in greys: it is not a thing you can act on, and
   * it must not look like one.
   */
  /* ── WANTED: THE MARSHAL'S OFFICE (update160) ───────────────────────
   *
   * A READ of `Save.wanted()` every frame, as since update64 — no copy kept
   * here. jj (22.10) on the mock-up: the board between two holding cells,
   * the posters pinned 2 × 2, a click puts a man's file on the right; HUNT
   * HIM "to jest potwierdzenie, że bierzesz kontrakt na niego" — a question,
   * then the hunt (`Save.huntWanted`, at most `Save.HUNT_MAX`) and the
   * loadout with his contract picked; a hunt can be given up again. The
   * cells are decoration, unless the last run handed somebody over: then he
   * paces in there until the next contract leaves (`Base.holding()`). Faces
   * bare, a mugshot (jj: "jak bardziej logicznie i realnie"). `wantedRects()`
   * is the one geometry; the poster is `Renderer.drawWantedPoster`, the
   * same one a hunt's chip shows in flight.
   */
  let _posterSel = 0;
  function wantedRects() {
    const area = { x: 16, y: 62, w: 870, h: 530 }, card = { x: 894, y: 62, w: 370, h: 530 };
    if (_v59on('wanted')) {
      /* THE BOARD OF THE PAINTING (update362, jj's GPT `v59_wanted_makieta`): six places on the cork in two rows of three
         (the yard pins up to Save.WANTED_MAX of them), the holding cells painted at both sides */
      const posters = SLOTS59.posters.map((s, i) => ({ i, ..._s59(s), v59: true }));
      const x0 = Math.min(...posters.map(q => q.x)), y0 = Math.min(...posters.map(q => q.y));
      const x1 = Math.max(...posters.map(q => q.x + q.w)), y1 = Math.max(...posters.map(q => q.y + q.h));
      return { area, card, board: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, posters, v59: true,
               cells: [{ x: 22, y: 140, w: 96, h: 380 }, { x: 790, y: 140, w: 96, h: 380 }],
               banner: { x: x0 + 40, y: y0 - 40, w: x1 - x0 - 80, h: 36 },   // update366: jj's v61 plaque, its own shape
               face: { x: card.x + 16, y: card.y + 40, w: 116, h: 116 },
               how:  [{ x: card.x + 16, y: card.y + 290, w: 164, h: 136 }, { x: card.x + 190, y: card.y + 290, w: 164, h: 136 }],
               hunt: { x: card.x + 16, y: card.y + 442, w: card.w - 32, h: 72 },
               fly:  { x: card.x + 16, y: card.y + 442, w: card.w - 32, h: 44 },
               drop: { x: card.x + 16, y: card.y + 487, w: card.w - 32, h: 22 } };
    }
    const PW = Renderer.POSTER?.W ?? 250, PH = Renderer.POSTER?.H ?? 172;
    const board = { x: area.x + 146, y: area.y + 40, w: area.w - 292, h: 418 };
    const posters = [0, 1, 2, 3].map(i => ({ i, x: board.x + 24 + (i % 2) * (PW + 24), y: board.y + 40 + Math.floor(i / 2) * (PH + 18),
                                             w: PW, h: PH }));
    posters.forEach((q, i) => { q.x += [-3, 4, 2, -2][i]; q.y += [2, -3, 1, 3][i]; });   // pinned by hand, not on a grid
    return { area, card, board, posters,
             cells: [{ x: area.x + 12, y: area.y + 60, w: 118, h: area.h - 110 }, { x: area.x + area.w - 130, y: area.y + 60, w: 118, h: area.h - 110 }],
             face: { x: card.x + 14, y: card.y + 36, w: 120, h: 120 },
             how:  [{ x: card.x + 14, y: card.y + 262, w: 166, h: 120 }, { x: card.x + 190, y: card.y + 262, w: 166, h: 120 }],
             hunt: { x: card.x + 14, y: card.y + 448, w: card.w - 28, h: 66 },
             fly:  { x: card.x + 14, y: card.y + 448, w: card.w - 28, h: 40 },
             drop: { x: card.x + 14, y: card.y + 494, w: card.w - 28, h: 22 } };
  }

  /** A poster of the v59 board (update362; update365 — jj: „wanted … musi być bardzo podobnie” to the mock-up): yellowed,
   *  torn-edged paper with a red pin over its top, ★ WANTED ★ in big red, HIS FACE large on the paper itself (no frame),
   *  his name, and two rounded badges: the price ALIVE in green, BODY in tan (a warlord: the body only). Hunted — a crosshair
   *  on his face. Picked: a gold glow round the paper. */
  function _poster59(ctx, w, s, T, F, sel, hot) {
    const { x, y, w: W, h: H } = s;
    const seed = (w.id ?? w.name ?? '').length * 7 + x;
    const edge = (i) => Math.abs(Math.sin(seed + i * 12.9898) * 43758.5453) % 1;   // a ragged edge, the same each frame
    const paper = () => {
      ctx.beginPath(); ctx.moveTo(x + 2, y + 2);
      for (let i = 1; i <= 10; i++) ctx.lineTo(x + 2 + (W - 4) * i / 10, y + 1 + edge(i) * 3);
      for (let i = 1; i <= 10; i++) ctx.lineTo(x + W - 1 - edge(i + 20) * 3, y + 2 + (H - 4) * i / 10);
      for (let i = 9; i >= 0; i--) ctx.lineTo(x + 2 + (W - 4) * i / 10, y + H - 1 - edge(i + 40) * 3);
      for (let i = 9; i >= 1; i--) ctx.lineTo(x + 1 + edge(i + 60) * 3, y + 2 + (H - 4) * i / 10);
      ctx.closePath();
    };
    const blank = _art('wanted_poster_blank');              // update366: jj's v61 paper, torn and pinned
    ctx.save();
    if (sel || hot) { ctx.shadowColor = sel ? '#ffc23a' : '#ffb050'; ctx.shadowBlur = sel ? 22 : 10; }
    else { ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3; }
    if (blank) { ctx.imageSmoothingEnabled = true; ctx.drawImage(blank, x, y - 4, W, H + 4); }
    else { ctx.fillStyle = '#e3cc98'; paper(); ctx.fill(); }
    ctx.restore();
    if (!blank) {
    ctx.save(); paper(); ctx.clip?.();
    const g = ctx.createRadialGradient ? ctx.createRadialGradient(x + W / 2, y + H / 2, W * 0.25, x + W / 2, y + H / 2, W * 0.8) : null;
    if (g) { g.addColorStop(0, 'rgba(255,240,200,0.15)'); g.addColorStop(1, 'rgba(110,64,20,0.55)'); ctx.fillStyle = g; ctx.fillRect(x, y, W, H); }
    for (let i = 0; i < 6; i++) {                              // stains
      ctx.fillStyle = 'rgba(120,80,30,0.10)'; ctx.beginPath();
      ctx.arc(x + edge(i + 80) * W, y + edge(i + 90) * H, 6 + edge(i + 100) * 14, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.arc(x + W / 2 + 2, y + 4, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c42a22'; ctx.beginPath(); ctx.arc(x + W / 2, y + 1, 6, 0, Math.PI * 2); ctx.fill();   // the pin
    ctx.fillStyle = '#ff9a8a'; ctx.fillRect(x + W / 2 - 3, y - 2, 2, 2);
    }
    if (sel) {                                                  // picked: a gold rim
      ctx.save(); ctx.strokeStyle = '#ffc23a'; ctx.lineWidth = 3; if (blank) { ctx.strokeRect(x + 2.5, y + 2.5, W - 5, H - 5); } else { paper(); ctx.stroke(); } ctx.restore();
    }
    T('\u2605', x + W / 2 - 64, y + 36, '#8a2a1c', 14, 'center', true);
    T('\u2605', x + W / 2 + 64, y + 36, '#8a2a1c', 14, 'center', true);
    T('WANTED', x + W / 2, y + 38, '#a8241c', 22, 'center', true, 'Orbitron');
    const fs = Math.min(W - 50, H - 110), fx = x + W / 2 - fs / 2, fy = y + 46;
    const face = (typeof CrewArt !== 'undefined') ? CrewArt.portraitCanvas({ name: w.name, race: w.race }, { bare: true }) : null;
    if (face) { ctx.save(); ctx.imageSmoothingEnabled = face.width > 48; ctx.drawImage(face, fx, fy, fs, fs); ctx.restore(); }
    if (typeof Commander !== 'undefined' && Commander.SYNDICATE?.on) {      // whose man he is: the skull, stamped in red ink over the paper (update383)
      ctx.save(); ctx.translate(x + W - 34, fy + fs - 20); ctx.rotate(0.16); ctx.globalAlpha = 0.9;
      Commander.skull(ctx, 0, 0, 44, { col: '#b3201a' }); ctx.restore();
    }
    if (Save.isHunted?.(w.id) && typeof MapNode !== 'undefined') MapNode.drawCrosshair(ctx, fx + fs / 2, fy + fs / 2, fs / 2 - 6, 'rgba(200,40,30,0.9)');
    ctx.font = 'bold 15px Share Tech Mono, monospace';
    T(_clip(ctx, String(w.name).toUpperCase(), W - 20), x + W / 2, fy + fs + 18, '#2a1a10', 15, 'center', true);
    const badge = (bx, bw, text, fill, rim, col) => {
      ctx.fillStyle = rim; _rr(ctx, bx, by, bw, 24, 4); ctx.fill();
      ctx.fillStyle = fill; _rr(ctx, bx + 2, by + 2, bw - 4, 20, 3); ctx.fill();
      ctx.font = 'bold 11px Share Tech Mono, monospace';
      T(_clip(ctx, text, bw - 6), bx + bw / 2, by + 16, col, 11, 'center', true);
    };
    const by = y + H - 36;
    if (w.boss) badge(x + 14, W - 28, `${Math.round(w.bounty / 2)} CC BODY`, '#d9b874', '#7a5a2a', '#3a2810');
    else {
      const bw1 = Math.round((W - 28) * 0.57), bw2 = W - 28 - bw1 - 4;
      badge(x + 14, bw1, `${w.bounty} CC ALIVE`, '#2f8a3c', '#14401c', '#eaffea');
      badge(x + 18 + bw1, bw2, `${Math.round(w.bounty / 2)} BODY`, '#d9b874', '#7a5a2a', '#3a2810');
    }
  }
  /** A rounded rectangle's path. */
  function _rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) { ctx.roundRect(x, y, w, h, r); return; }
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  /** The v59 board (update362): the posters on the painted cork, the prisoners pacing in the painted cells. */
  function _drawBoard59(ctx, R, list, held, T, F) {
    const B = R.board;
    R.cells.forEach((c, ci) => {
      held.filter((_, k) => k % 2 === ci).forEach((p, k) => {
        const t = _blink * 0.5 + ci * 1.7 + k * 2.3, sway = Math.sin(t) * (c.w / 2 - 26);
        const fx = c.x + c.w / 2 - 18 + sway, fy = c.y + c.h - 150 - k * 8;
        const face = (typeof CrewArt !== 'undefined') ? CrewArt.portraitCanvas({ name: p.name, race: p.race }, { bare: true }) : null;
        F(fx - 2, fy + 40, 40, 58, '#c8742a'); F(fx - 2, fy + 40, 40, 4, '#e09040');
        F(fx + 4, fy + 98, 11, 16, '#5a3a1a'); F(fx + 21, fy + 98, 11, 16, '#5a3a1a');
        if (face) { ctx.save(); ctx.imageSmoothingEnabled = face.width > 48; ctx.drawImage(face, fx - 4, fy - 4, 44, 44); ctx.restore(); }
        ctx.fillStyle = 'rgba(4,6,10,0.8)'; ctx.fillRect(c.x, c.y + c.h + 2 + k * 12, c.w, 12);
        T(_clip(ctx, p.name, c.w - 8), c.x + c.w / 2, c.y + c.h + 12 + k * 12, '#e8c090', 9, 'center');
      });
    });
    const hs = Save.hunts?.() ?? [], max = Save.WANTED_MAX ?? 4;
    if (R.banner) {                                           // update365: the yard's order over the board, as on the mock-up
      const b = R.banner, plaque = _art('wanted_banner');
      if (plaque) { ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(plaque, b.x, b.y, b.w, b.h); ctx.restore(); }
      else {
        F(b.x, b.y, b.w, b.h, '#3a2412'); F(b.x + 2, b.y + 2, b.w - 4, b.h - 4, '#5a3a1c');
        ctx.strokeStyle = '#a8763a'; ctx.lineWidth = 1; ctx.strokeRect(b.x + 3.5, b.y + 3.5, b.w - 7, b.h - 7);
      }
      T(plaque ? 'BY ORDER OF THE YARD – BRING THEM IN' : '★  BY ORDER OF THE YARD – BRING THEM IN  ★', b.x + b.w / 2, b.y + b.h / 2 + 5, '#f0d8a0', 14, 'center', true);
    }
    R.posters.forEach(s => {
      const w = list[s.i];
      if (!w) {
        if (s.i < max) {
          ctx.fillStyle = 'rgba(20,12,6,0.55)'; ctx.fillRect(s.x + s.w / 2 - 84, s.y + s.h / 2 - 12, 168, 18);
          T('a name goes up after a contract', s.x + s.w / 2, s.y + s.h / 2, '#e8c898', 10, 'center');
        }
        return;
      }
      const hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, s.x, s.y, s.w, s.h);
      _poster59(ctx, w, s, T, F, s.i === _posterSel, hot);
      _zones.push({ x: s.x, y: s.y, w: s.w, h: s.h, act: 'poster', arg: s.i });
    });
    const line = `${list.length} of ${max} posters \u00B7 hunting ${hs.length} of ${Save.HUNT_MAX} \u00B7 click a poster: the file`;
    ctx.font = '10px Share Tech Mono, monospace';
    const lw = (ctx.measureText?.(line)?.width ?? line.length * 6) + 20;
    ctx.fillStyle = 'rgba(4,6,10,0.8)'; ctx.fillRect(B.x + B.w / 2 - lw / 2, B.y + B.h + 6, lw, 16);
    T(line, B.x + B.w / 2, B.y + B.h + 18, '#e8c898', 10, 'center');
  }
  /** HIS FILE on the v59 wall (update365, the mock-up): his face on tan, the name big, the price ALIVE in green and BODY in
   *  tan, both big; LAST SEEN by a clock; HOW TO BRING HIM IN: by a crosshair, two framed cards (the carbonite bay, the
   *  body in the hold); and the big orange HUNT HIM with a crosshair. */
  function _drawFile59(ctx, R, w, hunted, job, hs, T, F) {
    const C = R.card, Fc = R.face, L = C.x + 148, U = typeof UIKit !== 'undefined' ? UIKit : null;
    F(Fc.x - 2, Fc.y - 2, Fc.w + 4, Fc.h + 4, '#6a5030'); F(Fc.x, Fc.y, Fc.w, Fc.h, '#d2b888');
    const face = (typeof CrewArt !== 'undefined') ? CrewArt.portraitCanvas({ name: w.name, race: w.race }, { bare: true }) : null;
    if (face) { ctx.save(); ctx.imageSmoothingEnabled = face.width > 48; ctx.drawImage(face, Fc.x + 2, Fc.y + 2, Fc.w - 4, Fc.h - 4); ctx.restore(); }
    if (hunted && typeof MapNode !== 'undefined') MapNode.drawCrosshair(ctx, Fc.x + Fc.w / 2, Fc.y + Fc.h / 2, Fc.w / 2 - 8, 'rgba(255,124,32,0.9)');
    ctx.font = 'bold 19px Share Tech Mono, monospace';
    T(_clip(ctx, w.name, C.x + C.w - 14 - L), L, C.y + 58, '#f4ead0', 19, 'left', true);
    const house = (typeof CORP_DEFS !== 'undefined' && CORP_DEFS[w.race]?.label) || w.race;
    if (typeof Commander !== 'undefined' && Commander.skull?.(ctx, L + 8, C.y + 74, 20)) {      // update383: he left his house for the skull
      const was = 'Syndicate · once';                          // …and the house he left by its logo
      T(was, L + 22, C.y + 78, '#ff7a7a', 12);
      ctx.font = '12px Share Tech Mono, monospace';
      UIKit.logo(ctx, w.race, L + 34 + (ctx.measureText?.(was)?.width ?? was.length * 7), C.y + 74, 18);
    } else T(`${house}`, L, C.y + 78, '#a8b4c4', 12);
    T(`Level ${w.level}${w.escapes ? ` · escaped ${w.escapes}×` : ''}`, L, C.y + 94, '#a8b4c4', 12);
    if (w.boss) {
      T(`${Math.round(w.bounty / 2)} CC BODY`, L, C.y + 126, '#f0c060', 18, 'left', true, 'Orbitron');
      T('a warlord never strikes', L, C.y + 148, '#a8b4c4', 11);
    } else {
      T(`${w.bounty} CC ALIVE`, L, C.y + 126, '#3cff8c', 18, 'left', true, 'Orbitron');
      T(`${Math.round(w.bounty / 2)} CC BODY`, L, C.y + 152, '#f0c060', 18, 'left', true, 'Orbitron');
    }
    const rule = (yy) => { ctx.fillStyle = 'rgba(140,170,210,0.25)'; ctx.fillRect(C.x + 16, yy, C.w - 32, 1); };
    rule(C.y + 172);
    U?.icon?.(ctx, 'clock', C.x + 34, C.y + 204, 26, '#a8b4c4');
    T('LAST SEEN', C.x + 58, C.y + 192, '#a8b4c4', 11, 'left', true);
    ctx.font = 'bold 15px Share Tech Mono, monospace';
    T(_clip(ctx, w.boss ? `the carrier, end of the ${job}` : job, C.w - 74), C.x + 58, C.y + 212, '#4dc8ff', 15, 'left', true);
    const reg = Save.REGIONS?.[w.region]?.label;
    T(w.state === 'sighted' ? `${reg ?? '?'}${w.sector ? ', sector ' + w.sector : ''}` : 'No sightings yet.',
      C.x + 58, C.y + 230, w.state === 'sighted' ? '#ffd700' : '#a8b4c4', 11);
    rule(C.y + 246);
    if (typeof MapNode !== 'undefined') MapNode.drawCrosshair(ctx, C.x + 34, C.y + 270, 11, '#c8d4e4');
    T('HOW TO BRING HIM IN:', C.x + 58, C.y + 275, '#d8e2f0', 13, 'left', true);
    R.how.forEach(h => {
      ctx.fillStyle = 'rgba(10,16,28,0.95)'; _rr(ctx, h.x, h.y, h.w, h.h, 5); ctx.fill();
      ctx.strokeStyle = '#4a6484'; ctx.lineWidth = 1.5; _rr(ctx, h.x + 0.5, h.y + 0.5, h.w - 1, h.h - 1, 5); ctx.stroke();
    });
    const H0 = R.how[0], H1 = R.how[1];
    const cryo = _art('wanted_carbonite');                     // update366: jj's v61 pictures for the two cards
    const slab = cryo ?? (typeof moduleArt === 'function' ? moduleArt('carbonite') : null);
    if (slab) { ctx.save(); ctx.imageSmoothingEnabled = cryo ? true : moduleArtBig(slab); if (w.boss) ctx.globalAlpha = 0.35;
      const sw = H0.w - 16, sh = cryo ? sw * slab.height / slab.width : sw / 2; ctx.drawImage(slab, H0.x + 8, H0.y + 8, sw, sh); ctx.restore(); }
    T(w.boss ? 'NEVER' : 'ALIVE', H0.x + H0.w / 2, H0.y + 106, w.boss ? '#9a6a6a' : '#3cff8c', 16, 'center', true, 'Orbitron');
    T(w.boss ? 'a warlord never strikes' : 'Carbonite bay', H0.x + H0.w / 2, H0.y + 125, '#c8d4e4', 11, 'center');
    const case_ = _art('wanted_body_case');
    if (case_) {
      const sw = H1.w - 16, sh = sw * case_.height / case_.width;
      ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(case_, H1.x + 8, H1.y + 8, sw, sh); ctx.restore();
    } else if (typeof LootScreen !== 'undefined' && typeof CargoItem !== 'undefined') {
      const bag = new CargoItem('body_bag'), P = LootScreen.CELL + 4, bw = bag.w * P - 4, bh = bag.h * P - 4;
      const k = Math.min(1.8, (H1.w - 20) / bw, 70 / bh);       // the bag big in its card
      ctx.save(); ctx.translate(H1.x + H1.w / 2 - bw * k / 2, H1.y + 48 - bh * k / 2); ctx.scale(k, k);
      LootScreen.drawCargoItem(ctx, bag, 0, 0, 1, false, false); ctx.restore();
    }
    const slots = CARGO_ITEMS?.body_bag ? CARGO_ITEMS.body_bag.w * CARGO_ITEMS.body_bag.h : 2;
    T('BODY', H1.x + H1.w / 2, H1.y + 106, '#f0c060', 16, 'center', true, 'Orbitron');
    T(`${slots} cargo slots`, H1.x + H1.w / 2, H1.y + 125, '#c8d4e4', 11, 'center');
    if (hunted) {
      _btn(ctx, R.fly.x, R.fly.y, R.fly.w, R.fly.h, `FLY THE ${job.toUpperCase()}  ▶`,
           { act: 'flyHunt', arg: w.id, col: '#ff9a4d', font: '13px Orbitron, monospace' });
      _btn(ctx, R.drop.x, R.drop.y, R.drop.w, R.drop.h, 'GIVE UP THE HUNT', { act: 'dropAsk', arg: w.id, col: '#9db1c8', font: '10px Share Tech Mono, monospace' });
      return;
    }
    const full = hs.length >= (Save.HUNT_MAX ?? 2), b = R.hunt;
    const hot = !full && Utils.pointInRect(Input.mouse.x, Input.mouse.y, b.x, b.y, b.w, b.h);
    const plate = _art(hot ? 'wanted_hunt_btn_hover' : 'wanted_hunt_btn');   // update366: jj's v61 plate, its crosshair painted on
    ctx.save();
    if (!full) { ctx.shadowColor = '#ff7a1a'; ctx.shadowBlur = hot ? 20 : 10; }
    if (plate) { if (full) ctx.filter = 'grayscale(1) brightness(0.6)'; ctx.drawImage(plate, b.x, b.y, b.w, b.h); ctx.filter = 'none'; }
    else { ctx.fillStyle = full ? '#3a3430' : '#5a2408'; _rr(ctx, b.x, b.y, b.w, b.h, 8); ctx.fill(); }
    ctx.restore();
    if (!plate) {
      const gr = ctx.createLinearGradient ? ctx.createLinearGradient(0, b.y, 0, b.y + b.h) : null;
      if (gr) { gr.addColorStop(0, full ? '#6a625a' : hot ? '#ffa040' : '#f08a2a'); gr.addColorStop(1, full ? '#4a443e' : hot ? '#d0581a' : '#b8480e'); }
      ctx.fillStyle = gr ?? (full ? '#5a524a' : '#e0701c'); _rr(ctx, b.x + 4, b.y + 4, b.w - 8, b.h - 8, 6); ctx.fill();
      ctx.strokeStyle = full ? '#8a8078' : '#ffd08a'; ctx.lineWidth = 1.5; _rr(ctx, b.x + 4.5, b.y + 4.5, b.w - 9, b.h - 9, 6); ctx.stroke();
      if (typeof MapNode !== 'undefined' && !full) MapNode.drawCrosshair(ctx, b.x + 50, b.y + b.h / 2, 16, '#ffe8c0');
    }
    const cx = b.x + b.w / 2 + (full ? 0 : 22);
    T(full ? `${Save.HUNT_MAX} HUNTS ALREADY` : 'HUNT HIM  \u25B6', cx, b.y + (full ? 32 : 34), full ? '#c8c0b8' : '#fff4e0', full ? 16 : 22, 'center', true, 'Orbitron');
    ctx.font = '10px Share Tech Mono, monospace';
    T(_clip(ctx, full ? 'give one of them up first' : `his contract: ${job}`, b.w - 110), cx, b.y + b.h - 18, full ? '#a8a098' : '#ffe8c8', 10, 'center');
    if (!full) _zones.push({ x: b.x, y: b.y, w: b.w, h: b.h, act: 'huntAsk', arg: w.id });
  }
  function _drawWanted(ctx, px, py, pw, ph) {
    const R = wantedRects(), A = R.area, C = R.card, B = R.board;
    const list = (typeof Save !== 'undefined' && Save.wanted) ? Save.wanted() : [];
    const F = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const T = (s, x, y, col, size, al = 'left', bold = false, font = 'Share Tech Mono') => {
      ctx.font = `${bold ? 'bold ' : ''}${size}px ${font}, monospace`; ctx.fillStyle = col; ctx.textAlign = al; ctx.fillText(s, x, y); };
    if (_posterSel >= list.length) _posterSel = Math.max(0, list.length - 1);

    // ── the wall, and the two holding cells ──
    const kit = _kitOn();                         // the kit (update342): the painted marshal's office for a wall
    if (!kit) {
      F(A.x, A.y, A.w, A.h, '#0d0b0a');
      for (let x = A.x; x < A.x + A.w; x += 60) F(x, A.y, 1, A.h, 'rgba(255,124,32,0.05)');
    }
    const held = Base.holding?.() ?? [];
    const hs = Save.hunts?.() ?? [];
    if (R.v59) _drawBoard59(ctx, R, list, held, T, F);
    else {
    R.cells.forEach((c, ci) => {
      F(c.x, c.y, c.w, c.h, '#06070a'); F(c.x, c.y, c.w, 6, '#3a2e26');
      // whoever was handed over last time, pacing behind the bars
      held.filter((_, k) => k % 2 === ci).forEach((p, k) => {
        const t = _blink * 0.5 + ci * 1.7 + k * 2.3, sway = Math.sin(t) * (c.w / 2 - 34);
        const fx = c.x + c.w / 2 - 18 + sway, fy = c.y + c.h - 120 - k * 8;
        const face = (typeof CrewArt !== 'undefined') ? CrewArt.portraitCanvas({ name: p.name, race: p.race }, { bare: true }) : null;
        F(fx - 2, fy + 40, 40, 58, '#c8742a'); F(fx - 2, fy + 40, 40, 4, '#e09040');          // the orange jumpsuit
        F(fx + 4, fy + 98, 11, 16, '#5a3a1a'); F(fx + 21, fy + 98, 11, 16, '#5a3a1a');
        if (face) { ctx.save(); ctx.imageSmoothingEnabled = face.width > 48; ctx.drawImage(face, fx - 4, fy - 4, 44, 44); ctx.restore(); }
        T(_clip(ctx, p.name, c.w - 12), c.x + c.w / 2, c.y + c.h + 14 + k * 12, '#c8a070', 9, 'center');
      });
      for (let bx = c.x + 8; bx < c.x + c.w - 4; bx += 14) { F(bx, c.y + 6, 4, c.h - 6, '#4a4038'); F(bx, c.y + 6, 1, c.h - 6, '#7a6a58'); }
      F(c.x, c.y + 140, c.w, 5, '#3a2e26');
      const lit = held.some((_, k) => k % 2 === ci);
      F(c.x + c.w / 2 - 10, c.y + 10, 20, 8, lit ? '#ff2d44' : '#5a1a20');
      if (lit) { ctx.fillStyle = `rgba(255,45,68,${0.12 + 0.06 * Math.sin(_blink * 3)})`; ctx.beginPath(); ctx.arc(c.x + c.w / 2, c.y + 14, 26, 0, Math.PI * 2); ctx.fill(); }
      if (!held.some((_, k) => k % 2 === ci)) T('HOLDING', c.x + c.w / 2, c.y + c.h + 16, '#5a4a38', 10, 'center', true);
    });
    T(held.length ? `handed over last time — the yard takes them when the next contract leaves` : 'empty — prisoners are handed over at the dock',
      A.x + A.w / 2, A.y + A.h - 14, '#5a4a38', 9, 'center');

    // ── the board ──
    F(B.x - 8, B.y - 8, B.w + 16, B.h + 16, '#2a2420');
    F(B.x, B.y, B.w, B.h, '#5a4028');
    for (let i = 0; i < 700; i++) {
      const r = Math.abs((Math.sin(i * 91.7) * 43758.5) % 1), q = Math.abs((Math.sin(i * 12.9 + 4) * 9133.1) % 1);
      F(B.x + r * (B.w - 2), B.y + q * (B.h - 2), 2, 2, i % 2 ? '#6a4c30' : '#4a3420');
    }
    F(B.x - 20, B.y - 30, B.w + 40, 8, '#3a4458');
    ctx.fillStyle = 'rgba(255,200,140,0.07)'; ctx.fillRect(B.x, B.y - 22, B.w, B.h + 22);
    T('BY ORDER OF THE YARD · BRING THEM IN', B.x + B.w / 2, B.y + 22, '#e8d0a0', 12, 'center', true, 'Orbitron');
    R.posters.forEach(s => {
      const w = list[s.i];
      if (!w) {
        ctx.setLineDash([4, 4]); ctx.strokeStyle = '#8a6a48'; ctx.lineWidth = 1; ctx.strokeRect(s.x + 0.5, s.y + 0.5, s.w - 1, s.h - 1); ctx.setLineDash([]);
        T('a name goes up after a contract', s.x + s.w / 2, s.y + s.h / 2, '#9a7a58', 10, 'center');
        return;
      }
      Renderer.drawWantedPoster?.(ctx, w, s.x, s.y, { w: s.w, h: s.h });
      if (s.i === _posterSel) { ctx.strokeStyle = '#ffd700'; ctx.lineWidth = 3; ctx.strokeRect(s.x - 3, s.y - 3, s.w + 6, s.h + 6); }
      _zones.push({ x: s.x, y: s.y, w: s.w, h: s.h, act: 'poster', arg: s.i });
    });
    T(`${list.length} of ${Save.WANTED_MAX} posters · hunting ${hs.length} of ${Save.HUNT_MAX} · click a poster: the file`,
      B.x + B.w / 2, B.y + B.h + 30, '#9a8a70', 10, 'center');
    }
    ctx.textAlign = 'left';

    // ── HIS FILE ──
    const w = list[_posterSel];
    const fileTitle = !w ? 'THE BOARD IS EMPTY' : Save.isHunted?.(w.id) ? 'HIS FILE · YOU HUNT HIM' : 'HIS FILE';
    if (kit) UIKit.panel(ctx, C.x, C.y + 8, C.w, C.h - 8 - _foot(), { title: fileTitle, icon: 'warning', accent: KIT_ACC.WANTED, glass: 0.9, titleSize: 13 });
    else {
      F(C.x, C.y, C.w, C.h, 'rgba(8,12,22,0.95)'); F(C.x, C.y, 3, C.h, '#ff7c20');
      ctx.strokeStyle = '#ff7c2066'; ctx.lineWidth = 1; ctx.strokeRect(C.x + 0.5, C.y + 0.5, C.w - 1, C.h - 1);
    }
    if (!w) {
      if (!kit) T('THE BOARD IS EMPTY', C.x + 16, C.y + 24, '#ff9a4d', 12, 'left', false, 'Orbitron');
      ctx.font = '11px Share Tech Mono, monospace'; ctx.fillStyle = '#9db1c8';
      _wrap(ctx, 'Finish a contract and the yard will find somebody.', C.x + 16, C.y + 52, C.w - 32, 14, 3);
      return;
    }
    const hunted = !!Save.isHunted?.(w.id), job = (typeof MISSIONS !== 'undefined' && MISSIONS[w.mission]?.label) || 'any contract';
    if (R.v59) { _drawFile59(ctx, R, w, hunted, job, hs, T, F); return; }
    if (!kit) T(hunted ? 'HIS FILE · YOU HUNT HIM' : 'HIS FILE', C.x + 16, C.y + 24, '#ff9a4d', 12, 'left', false, 'Orbitron');
    const Fc = R.face;
    F(Fc.x, Fc.y, Fc.w, Fc.h, '#9a8a70');
    const face = (typeof CrewArt !== 'undefined') ? CrewArt.portraitCanvas({ name: w.name, race: w.race }, { bare: true }) : null;
    if (face) { ctx.save(); ctx.imageSmoothingEnabled = face.width > 48; ctx.drawImage(face, Fc.x + 2, Fc.y + 2, Fc.w - 4, Fc.h - 4); ctx.restore(); }
    if (hunted && typeof MapNode !== 'undefined') MapNode.drawCrosshair(ctx, Fc.x + Fc.w / 2, Fc.y + Fc.h / 2, Fc.w / 2 - 8, 'rgba(255,124,32,0.9)');
    T(_clip(ctx, w.name, 200), C.x + 146, C.y + 54, '#f0e2c0', 16, 'left', true);
    T(`${(typeof CORP_DEFS !== 'undefined' && CORP_DEFS[w.race]?.label) || w.race}`, C.x + 146, C.y + 72, '#9a8a70', 11);
    T(`level ${w.level}${w.escapes ? ` · escaped ${w.escapes}×` : ''}`, C.x + 146, C.y + 88, '#9a8a70', 11);
    /* the warlord (update316): never taken alive — his body is the price */
    if (w.boss) {
      T(`${Math.round(w.bounty / 2)} CC for the body`, C.x + 146, C.y + 116, '#c8b090', 16, 'left', true);
      T('a warlord never strikes', C.x + 146, C.y + 134, '#9db1c8', 11);
    } else {
      T(`${w.bounty} CC alive`, C.x + 146, C.y + 116, '#1aff8c', 16, 'left', true);
      T(`${Math.round(w.bounty / 2)} CC for the body`, C.x + 146, C.y + 134, '#9db1c8', 11);
    }
    T('WHERE', C.x + 16, C.y + 184, '#8aa0ba', 11);
    T(_clip(ctx, w.boss ? `the carrier at the end of the ${job}` : `on the ${job} contract`, C.w - 32), C.x + 16, C.y + 202, '#4db8ff', 12, 'left', true);
    const reg = Save.REGIONS?.[w.region]?.label;
    T(w.state === 'sighted' ? `last seen: ${reg ?? '?'}${w.sector ? ', sector ' + w.sector : ''}` : 'nobody has met him yet',
      C.x + 16, C.y + 220, w.state === 'sighted' ? '#ffd700' : '#9db1c8', 11);
    // how: alive in a cold slab, or a body in a bag — the things themselves
    T('HOW TO BRING HIM IN', C.x + 16, C.y + 252, '#8aa0ba', 11);
    R.how.forEach(h => F(h.x, h.y, h.w, h.h, 'rgba(18,22,36,0.95)'));
    const slab = typeof moduleArt === 'function' ? moduleArt('carbonite') : null;
    if (slab) { ctx.save(); ctx.imageSmoothingEnabled = moduleArtBig(slab); ctx.drawImage(slab, R.how[0].x + 8, R.how[0].y + 10, 150, 75); ctx.restore(); }   // a drawn room smoothly (update219)
    /* the warlord (update316): no slab for him — he never strikes */
    T(w.boss ? 'ALIVE · never' : 'ALIVE · ×1', R.how[0].x + 8, R.how[0].y + 100, w.boss ? '#7a5a5a' : '#1aff8c', 11, 'left', true);
    T(w.boss ? 'a warlord never strikes' : 'a carbonite bay on the hull', R.how[0].x + 8, R.how[0].y + 114, '#9db1c8', 9);
    if (typeof LootScreen !== 'undefined' && typeof CargoItem !== 'undefined') {
      const bag = new CargoItem('body_bag'), P = LootScreen.CELL + 4;
      LootScreen.drawCargoItem(ctx, bag, R.how[1].x + Math.round((R.how[1].w - (bag.w * P - 4)) / 2), R.how[1].y + 30, 1, false, false);
    }
    T('BODY · ×½', R.how[1].x + 8, R.how[1].y + 100, '#c8b090', 11, 'left', true);
    T(`${CARGO_ITEMS?.body_bag ? CARGO_ITEMS.body_bag.w * CARGO_ITEMS.body_bag.h : 2} places in the hold, home`, R.how[1].x + 8, R.how[1].y + 114, '#9db1c8', 9);
    // the hunt
    if (hunted) {
      _btn(ctx, R.fly.x, R.fly.y, R.fly.w, R.fly.h, `FLY THE ${job.toUpperCase()}  ▶`,
           { act: 'flyHunt', arg: w.id, col: '#ff9a4d', font: '13px Orbitron, monospace' });
      _btn(ctx, R.drop.x, R.drop.y, R.drop.w, R.drop.h, 'GIVE UP THE HUNT', { act: 'dropAsk', arg: w.id, col: '#9db1c8', font: '10px Share Tech Mono, monospace' });
    } else {
      const full = hs.length >= (Save.HUNT_MAX ?? 2);
      _btn(ctx, R.hunt.x, R.hunt.y, R.hunt.w, R.hunt.h, full ? `${Save.HUNT_MAX} HUNTS ALREADY` : `HUNT HIM — ${job.toUpperCase()}  ▶`,
           { act: full ? null : 'huntAsk', arg: w.id, enabled: !full, col: '#ff9a4d', font: '14px Orbitron, monospace',
             sub: full ? 'give one of them up first' : 'take the bounty: his contract, then the loadout' });
    }
  }

  /* ── THE MOON GATE: A RING THAT WANTS TO WAKE (update158) ────────────
   *
   * jj (21.10): "menu gate okno do ulepszenia — lepsza grafika, fajne efekty"
   * → "dodaj ikony w ringu: znaki zodiaku i oryginalne znaki planet". The ring
   * is 24 segments, each with a sign — the twelve of the zodiac and the old
   * signs of the planets (and the Sun, the Moon, a comet), taking turns. As many
   * segments light as the shelf holds of the parts (the same `done` as the
   * list); inside it a swirl of stars and arcs of energy turn, and sparks jump
   * the gap where the ring is unfinished. On the right a socket for each part
   * that fills as the shelf does; the destinations between; and the one line,
   * no button: construction is not in this version. `gateRects()` is the one
   * geometry. Still no BUILD (update56).
   */
  const GATE_SIGNS = (() => {
    const zod = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];
    const pln = ['☿', '♀', '♁', '♂', '♃', '♄', '♅', '♆', '♇', '☉', '☽', '☄'];
    const VS = '\uFE0E';                 // text presentation, not an emoji
    return Array.from({ length: 24 }, (_, i) => (i % 2 ? pln[(i - 1) / 2] : zod[i / 2]) + VS);
  })();

  function gateRects() {
    const area = { x: 16, y: 62, w: 1248, h: 530 };
    if (_v59on('gate')) {
      /* THE PAINTED GATE (update363, jj's GPT v60): its ring, its five sockets, its glass screen; the parts' list right of it */
      const RG = _s59(SLOTS59.ring), SC = _s59(SLOTS59.screen);
      return {
        area, v60: true, ring: { cx: RG.x + RG.w / 2, cy: RG.y + RG.h / 2, r: RG.w / 2, inner: Math.round(RG.w * 0.34), seg: 24 },
        dest: { x: SC.x + 20, y: SC.y + 34, w: SC.w - 40, h: SC.h - 50 }, screen: SC,
        sockets: SLOTS59.sockets.map((s, i) => ({ i, ..._s59(s), part: GATE_PARTS[i] })),
        parts: GATE_PARTS.map((p, i) => ({ part: p, x: 884, y: area.y + 84 + i * 72, w: 368, h: 64 })),
        note: { x: 884, y: area.y + 452, w: 368, h: 36 },
      };
    }
    return {
      area, ring: { cx: area.x + 300, cy: area.y + 280, r: 186, seg: 24 },
      dest: { x: area.x + 548, y: area.y + 90, w: 230, h: 300 },
      parts: GATE_PARTS.map((p, i) => ({ part: p, x: area.x + 808, y: area.y + 84 + i * 72, w: 424, h: 64 })),
      note: { x: area.x + 808, y: area.y + 452, w: 424, h: 36 },
    };
  }

  const MOON_COL = { luna: '#b9bcc4', phobos: '#8a6a5a', deimos: '#a08468', europa: '#d8c8a8', io: '#e8c84a', ganymede: '#9a8a78', titan: '#e09a3c', enceladus: '#e4f0f6', triton: '#d8b8b0' };
  /** A part of the gate by its own picture (update392): grey and faint until the first one is on the shelf. */
  function _gatePic(ctx, part, cx, cy, s, have) {
    const im = _art('item_' + (part.key ?? { he3: 'he3_ore', rad: 'unstable_core' }[part.tag]));
    if (!im) return;
    const k = s / Math.max(im.width, im.height), w = im.width * k, h = im.height * k;
    ctx.save(); ctx.globalAlpha *= have ? 1 : 0.42; if (!have && 'filter' in ctx) ctx.filter = 'grayscale(1)';
    ctx.imageSmoothingEnabled = true; ctx.drawImage(im, cx - w / 2, cy - h / 2, w, h); ctx.restore();
  }
  const GATE_LINE = 'A ring wide enough to throw a hull at another moon. Every part you bring home wakes a little more of it.';
  function _drawGate(ctx, px, py, pw, ph) {
    const G = gateRects(), A = G.area, t = _blink;
    const { cx, cy, r: RR, seg: SEG } = G.ring;
    const T = (s, x, y, col, size, al = 'left', bold = false) => { ctx.font = `${bold ? 'bold ' : ''}${size}px Share Tech Mono, monospace`; ctx.fillStyle = col; ctx.textAlign = al; ctx.fillText(s, x, y); };
    if (G.v60 && _kitOn()) {
      UIKit.titlePlate(ctx, A.x + 14, A.y + 4, 'MOON GATE', { icon: 'reactor', accent: KIT_ACC.GATE, size: 14 });
      UIKit.panel(ctx, G.parts[0].x - 10, A.y + 52, G.parts[0].w + 20, A.h - 52 - _foot(), { accent: KIT_ACC.GATE, glass: 0.82 });
      ctx.font = '11px Share Tech Mono, monospace';
      ctx.fillStyle = 'rgba(4,4,10,0.78)'; ctx.fillRect(A.x + 18, A.y + 42, Math.ceil(ctx.measureText(GATE_LINE).width) + 12, 18);      // as wide as the words (update391): it ran over the console beside it
    } else
    if (_kitOn()) UIKit.panel(ctx, A.x, A.y + 12, A.w, A.h - 12, { title: 'MOON GATE', icon: 'reactor', accent: KIT_ACC.GATE, glass: 0.7 });   // update342
    else {
      ctx.fillStyle = 'rgba(4,4,12,0.72)'; ctx.fillRect(A.x, A.y, A.w, A.h);
      ctx.strokeStyle = '#2a1a40'; ctx.lineWidth = 1; ctx.strokeRect(A.x + 0.5, A.y + 0.5, A.w - 1, A.h - 1);
      ctx.textAlign = 'left'; ctx.fillStyle = '#c06bff'; ctx.font = '18px Orbitron, monospace';
      ctx.fillText('MOON GATE', A.x + 24, A.y + 34);
    }
    T(GATE_LINE, A.x + 24, A.y + 54, '#9a88b8', 11);

    /* The lit share is the FRACTION of the whole job on the shelf — the same numbers as
       the sockets on the right, drawn round. It moves as you play. */
    const done = GATE_PARTS.reduce((a, p) => a + Math.min(1, _gateHave(p) / p.need), 0) / GATE_PARTS.length;
    const lit = Math.round(done * SEG);

    // inside: the stars through it, swirling; arcs of energy turning
    const IN = G.v60 ? G.ring.inner : RR - 16;                // the painted ring: only its dark heart (update363)
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, IN, 0, Math.PI * 2); ctx.clip();
    const g = ctx.createRadialGradient ? ctx.createRadialGradient(cx, cy, 10, cx, cy, RR) : null;
    if (g) { g.addColorStop(0, `rgba(120,60,200,${(0.18 + 0.3 * done).toFixed(2)})`); g.addColorStop(0.6, 'rgba(40,10,80,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)'); }
    ctx.fillStyle = g || 'rgba(40,10,80,0.3)'; ctx.fillRect(cx - RR, cy - RR, RR * 2, RR * 2);
    for (let i = 0; i < 160; i++) {
      const a = i * 2.399 + t * (0.15 + (i % 7) * 0.02), d = ((i * 37) % 170) + 6;
      ctx.fillStyle = i % 9 === 0 ? '#ffffff' : i % 3 ? '#a080ff' : '#5a40a0';
      ctx.fillRect(Math.round(cx + Math.cos(a) * d), Math.round(cy + Math.sin(a) * d * 0.96), 2, 2);
    }
    for (let k = 0; k < 4; k++) {
      ctx.strokeStyle = `rgba(192,107,255,${(0.18 + 0.1 * Math.sin(t * 2 + k)).toFixed(2)})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(cx, cy, 40 + k * 34, t * (0.6 + k * 0.2) + k, t * (0.6 + k * 0.2) + k + 2.2); ctx.stroke();
    }
    ctx.restore();

    if (G.v60) {
      /* the painted ring wakes as the parts come: a band of light round its heart, as far round as the job is done */
      ctx.save(); ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(90,60,140,0.35)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, cy, IN + 6, 0, Math.PI * 2); ctx.stroke();
      if (done > 0) { ctx.shadowColor = '#c06bff'; ctx.shadowBlur = 12; ctx.strokeStyle = `rgba(220,170,255,${(0.7 + 0.3 * Math.sin(t * 3)).toFixed(2)})`;
        ctx.beginPath(); ctx.arc(cx, cy, IN + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * done); ctx.stroke(); }
      ctx.restore();
    } else
    // the ring: its segments, the lit ones glowing, a sign on each
    for (let s = 0; s < SEG; s++) {
      const a0 = s / SEG * Math.PI * 2 - Math.PI / 2, a1 = a0 + Math.PI * 2 / SEG - 0.03, on = s < lit;
      ctx.strokeStyle = on ? '#7a4ab8' : '#2a2438'; ctx.lineWidth = 26;
      ctx.beginPath(); ctx.arc(cx, cy, RR, a0, a1); ctx.stroke();
      ctx.strokeStyle = on ? `rgba(220,170,255,${(0.5 + 0.4 * Math.sin(t * 3 + s)).toFixed(2)})` : '#3a3450'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx, cy, RR + 12, a0, a1); ctx.stroke();
      const am = (a0 + a1) / 2;
      // upright, where the segment is — a sign you can read
      ctx.font = '15px "Segoe UI Symbol", "DejaVu Sans", "Noto Sans Symbols", serif'; ctx.textAlign = 'center';
      ctx.fillStyle = on ? `rgba(245,225,255,${(0.75 + 0.25 * Math.sin(t * 2 + s)).toFixed(2)})` : '#5a4c78';
      ctx.fillText(GATE_SIGNS[s], Math.round(cx + Math.cos(am) * RR), Math.round(cy + Math.sin(am) * RR + 5));
    }
    // sparks jumping the gap where the ring is unfinished
    if (!G.v60 && lit < SEG) for (let k = 0; k < 3; k++) {
      const a = -Math.PI / 2 + Math.PI * 2 * (lit / SEG) + 0.05, ph = (t * 5 + k * 1.7) % 1;
      if (ph >= 0.4) continue;
      ctx.strokeStyle = 'rgba(230,200,255,0.9)'; ctx.lineWidth = 1.5; ctx.beginPath();
      let x = cx + Math.cos(a) * (RR - 14), y = cy + Math.sin(a) * (RR - 14); ctx.moveTo(x, y);
      for (let j = 0; j < 5; j++) { x += Math.cos(a + 1.6) * 6 + Math.sin(t * 40 + j * 3 + k) * 6; y += Math.sin(a + 1.6) * 6 + Math.cos(t * 37 + j) * 6; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    // the cradle under it, the share in the middle
    if (!G.v60) { ctx.fillStyle = '#2a2438'; ctx.fillRect(cx - 120, cy + RR + 16, 240, 12); ctx.fillStyle = '#1a1628'; ctx.fillRect(cx - 140, cy + RR + 28, 280, 6); }
    ctx.textAlign = 'center'; ctx.fillStyle = '#e0c8ff'; ctx.font = '22px Orbitron, monospace';
    ctx.fillText(`${Math.round(done * 100)}%`, cx, cy + 8);
    T('ASSEMBLED', cx, cy + 26, '#9a88b8', 9, 'center');

    /* ── WHERE IT LEADS (update58) — read off Save's region table ── */
    {
      const D = G.dest, R = (typeof Save !== 'undefined' && Save.regions) ? Save.regions() : {};
      ctx.textAlign = 'left'; ctx.fillStyle = '#c06bff'; ctx.font = '11px Orbitron, monospace';
      ctx.fillText('DESTINATIONS', D.x, D.y);
      if (G.v60 && _tidy()) Object.values(R).forEach((reg, i, all) => {          // each with its own disc, down the whole screen (update392)
        const open = (typeof Save !== 'undefined' && Save.regionUnlocked) ? Save.regionUnlocked(reg.key) : !!reg.home;
        const yy = D.y + 32 + i * Math.min(36, (D.h - 40) / all.length), col = MOON_COL[reg.key] ?? '#a8a0c0';
        ctx.save(); ctx.globalAlpha = open ? 1 : 0.55;
        ctx.fillStyle = col; ctx.beginPath(); ctx.arc(D.x + 11, yy - 4, 10, 0, Math.PI * 2); ctx.fill();
        if (ctx.createRadialGradient) { const s = ctx.createRadialGradient(D.x + 7, yy - 8, 1, D.x + 12, yy - 3, 12); s.addColorStop(0, 'rgba(255,255,255,0.35)'); s.addColorStop(0.4, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,0.75)'); ctx.fillStyle = s; ctx.fill(); }
        ctx.restore();
        T(reg.label, D.x + 32, yy, open ? '#efe6ff' : '#c4b6e0', 13, 'left', true);
        T(open ? 'open' : reg.body, D.x + 142, yy, open ? '#1aff8c' : '#a596c8', 11);
        if (!open) UIKit.lineIcon(ctx, 'padlock', D.x + D.w - 10, yy - 4, 14, '#8a7ab0');
      });
      else Object.values(R).forEach((reg, i) => {
        const open = (typeof Save !== 'undefined' && Save.regionUnlocked) ? Save.regionUnlocked(reg.key) : !!reg.home;
        const yy = D.y + 22 + i * 20;
        T(open ? '●' : '○', D.x, yy, open ? '#1aff8c' : '#8a7ab0', 11);
        T(reg.label, D.x + 16, yy, open ? '#e0d0ff' : '#b8a8d8', 11, 'left', open);              // update375: they could not be read on the dark glass
        T(open ? 'open' : `locked · ${reg.body}`, D.x + 104, yy, open ? '#7ad8a0' : '#9a8cc0', 10);
      });
    }

    /* ── THE PAINTED SOCKETS (update363): each part's socket fills with light as the shelf does, its count under it ── */
    if (G.v60) G.sockets.forEach(S => {
      const part = S.part; if (!part) return;
      const have = _gateHave(part), full = have >= part.need, f = Math.min(1, have / part.need);
      const sx = S.x + S.w / 2, sy = S.y + S.h / 2, rr = S.w * 0.3;
      ctx.save(); ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; ctx.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr); } ctx.closePath(); ctx.clip();
      ctx.fillStyle = full ? `rgba(26,255,140,${(0.45 + 0.2 * Math.sin(t * 3 + S.i)).toFixed(2)})` : `rgba(192,107,255,${(0.5 + 0.3 * Math.sin(t * 3 + S.i)).toFixed(2)})`;
      ctx.fillRect(sx - rr, sy + rr - 2 * rr * f, 2 * rr, 2 * rr * f);
      if (_tidy()) _gatePic(ctx, part, sx, sy - 5, rr * 1.15, have > 0);
      ctx.restore();
      T(`${have}/${part.need}`, sx, _tidy() ? sy + rr * 0.78 : sy + 4, full ? '#1aff8c' : '#f0d8ff', 11, 'center', true);
      ctx.font = '9px Share Tech Mono, monospace';
      const lw = (ctx.measureText?.(part.label)?.width ?? 60) + 10;
      ctx.fillStyle = 'rgba(4,4,10,0.8)'; ctx.fillRect(sx - lw / 2, S.y + S.h - 2, lw, 13);
      T(part.label, sx, S.y + S.h + 8, full ? '#1aff8c' : '#c8b8e0', 9, 'center');
    });
    /* ── THE SOCKETS: one per part, filling as the shelf does ── */
    ctx.textAlign = 'left'; ctx.fillStyle = '#c06bff'; ctx.font = '11px Orbitron, monospace';
    ctx.fillText('COMPONENTS — from the warehouse shelf', G.parts[0].x + (_trimOn() ? 8 : 0), G.parts[0].y - (_trimOn() ? 10 : 12));
    G.parts.forEach((P, i) => {
      const part = P.part, have = _gateHave(part), full = have >= part.need, f = Math.min(1, have / part.need);
      ctx.fillStyle = full ? 'rgba(80,40,120,0.5)' : 'rgba(20,14,32,0.85)'; ctx.fillRect(P.x, P.y, P.w, P.h);
      ctx.strokeStyle = full ? '#c06bff' : '#3a2a58'; ctx.lineWidth = 1; ctx.strokeRect(P.x + 0.5, P.y + 0.5, P.w - 1, P.h - 1);
      ctx.save(); ctx.translate(P.x + 32, P.y + 32);
      ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; ctx.lineTo(Math.cos(a) * 20, Math.sin(a) * 20); } ctx.closePath();
      ctx.fillStyle = '#120c1e'; ctx.fill(); ctx.strokeStyle = full ? '#e0b8ff' : '#5a4680'; ctx.lineWidth = 2; ctx.stroke();
      ctx.clip(); ctx.fillStyle = `rgba(192,107,255,${(0.5 + 0.3 * Math.sin(t * 3 + i)).toFixed(2)})`; ctx.fillRect(-20, 20 - 40 * f, 40, 40 * f);
      if (_tidy()) _gatePic(ctx, part, 0, 0, 29, have > 0);
      ctx.restore();
      T(part.label, P.x + 66, P.y + 22, full ? '#f0d8ff' : '#c8b8e0', 12, 'left', true);
      T(`${have}/${part.need}`, P.x + P.w - 14, P.y + 22, full ? '#1aff8c' : '#9a88b8', 12, 'right', true);
      ctx.fillStyle = '#1a1028'; ctx.fillRect(P.x + 66, P.y + 32, P.w - 82, 6);
      ctx.fillStyle = full ? '#1aff8c' : '#c06bff'; ctx.fillRect(P.x + 66, P.y + 32, Math.round((P.w - 82) * f), 6);
      T(part.from, P.x + 66, P.y + 54, '#a596c8', 10);
    });

    /* THE ONE LINE THAT MATTERS, and no button under it. */
    const N = G.note;
    ctx.fillStyle = 'rgba(40,20,60,0.8)'; ctx.fillRect(N.x, N.y, N.w, N.h);
    ctx.strokeStyle = '#5a3a80'; ctx.strokeRect(N.x + 0.5, N.y + 0.5, N.w - 1, N.h - 1);
    ctx.textAlign = 'center'; ctx.fillStyle = '#c06bff'; ctx.font = '10px Share Tech Mono, monospace';
    ctx.fillText('Construction is not available in this version — keep the parts.',
                 N.x + N.w / 2, N.y + 22);
    ctx.textAlign = 'left';
  }

  /** Module level per ROOM for a hangar entry (veteran hulls keep them). */
  function _entryRooms(entry) {
    const L = SHIP_LAYOUTS[entry.key];
    if (!L) return [];
    const base = (L.playerRooms ?? L.rooms);
    const rooms = (typeof Ship !== 'undefined' && Ship.mergeBays ? Ship.mergeBays(base, entry.data?.bayModules ?? []) : base).map(r => ({ id: r.id, type: r.type }));   // update347
    (entry.data?.extraModules ?? []).forEach(e => {
      const type   = typeof e === 'string' ? e : e.type;
      const roomId = typeof e === 'string' ? null : e.roomId;
      const target = roomId
        ? rooms.find(r => r.id === roomId)
        : rooms.find(r => r.type === 'empty');
      if (target) target.type = type;
    });
    return rooms;
  }

  /**
   * The weapon stat chips, on canvas.
   *
   * The same LABEL · icon · number the station shop draws in the DOM —
   * same list (weaponStatChips), same pictograms (Renderer.drawStatIcon),
   * so a gun reads identically whether you are buying it at a port or
   * looking at it on your own rack. Wraps within `w`; returns the height
   * used so callers can lay out underneath it.
   */
  // ── Tab: ARMOURY ────────────────────────────────────────
  //  Left: the mounts on the selected hull. Right: the rack.

  // ── Tab: HANGAR ─────────────────────────────────────────

  // The selected hull is BUILT, not sketched: a real Ship object with
  // the crew you picked standing in it, drawn at full size. Rebuilt only
  // when the selection actually changes.
  let _preview = null, _previewKey = '';
  const _previews = new Map();       // update138: one picture per place it is shown


  function _layoutBounds(key) {
    const L = SHIP_LAYOUTS[key];
    if (!L) return { x: 0, y: 0, w: 300, h: 200 };
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    L.rooms.forEach(r => {
      x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y);
      x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.h);
    });
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }


  function _previewShip(cx, cy) {
    const b = Base.get();
    if (_departing && _preview && !b.ships[_shipIdx]) return _preview;     // she is lifting off: the one already drawn (update208)
    const entry = b.ships[_shipIdx];
    if (!entry) { _preview = null; _previewKey = ''; return null; }

    /* ── THE CACHE HAS TO KNOW THE HULL, NOT JUST THE BERTH (update68)
     *
     * THIS WAS THE GHOST FROM update58. The player reported that a
     * module bought in flight was not on his ship when he docked — and
     * that it appeared after the NEXT run. It was hunted through five
     * packages and never reproduced, because every hunt started with a
     * COLD cache: build the ship, draw it once, and of course the
     * module is there.
     *
     * The bug needs a WARM one. This key was berth index, hull key,
     * chosen crew and position — everything except WHAT THE HULL IS.
     * So: draw the hangar before launching, fly, buy a medbay, come
     * home to the same berth with the same crew, and the key is
     * character-for-character the one already in `_preview`. The
     * screen hands back the ship as it was BEFORE the run. It fixes
     * itself next time because by then the crew or the berth has
     * changed and the key finally differs.
     *
     * `_entryShipCache` above got this right — it is keyed on the
     * serialised data. Two caches for one thing, one of them
     * content-addressed and one not: the oldest disease in this
     * project, and it cost five packages of hunting.
     */
    const sig = entry.data ? JSON.stringify(entry.data) : 'fresh';
    const key = `${_shipIdx}|${entry.key}|${sig}|${[..._picked].sort().join(',')}|${JSON.stringify(_posts)}|${cx}|${cy}`;
    if (_previewKey === key && _preview) return _preview;
    /* ONE PICTURE PER PLACE (update138). The hangar and the loadout show
       the same ship at two different centres, and the key has the centre
       in it — so with both on screen the one cached picture was thrown
       away and rebuilt TWICE A FRAME, every gun arming each time: the
       charge chirp a hundred times a second. Each place keeps its own. */
    const kept = _previews.get(`${cx}|${cy}`);
    if (kept && kept.key === key) { _preview = kept.ship; _previewKey = key; return _preview; }

    try {
      const bnd = _layoutBounds(entry.key);
      const wx = Math.round(cx - bnd.w / 2 - bnd.x);
      const wy = Math.round(cy - bnd.h / 2 - bnd.y);
      const sh = entry.data
        ? Ship.deserialise(entry.data, true, wx, wy)
        : new Ship(entry.key, true, wx, wy);
      sh._allocateDefaultPower?.();
      sh.isPreview = true;                  // a picture: no clocks, no notices (update89)
      sh.moored = true;                     // on the cradle: engines and shield off (update177)

      const picked = Base.crew().filter(c => _picked.has(c.id));
      picked.forEach(cd => { try { sh.addCrew(CrewMember.deserialise(cd)); } catch (e) {} });
      sh.assignStations?.();
      sh.applyPosts?.(_posts);          // the posts chosen in the loadout (update113)
      // Let them walk to their posts so the picture is the ship you are
      // actually launching, not everybody stacked in the airlock.
      // Nothing a picture does is news: its notices go nowhere.
      const realNotify = UI.notify;
      UI.notify = () => {};
      /* …UNTIL THEY GET THERE (update127b, jj: "przy załadowaniu załogantów
         przed startem, dwuklik — raz są normalnie, raz przeskakują do
         windy"). It was three seconds flat, and a man posted a deck away
         was still in the lift when the picture was taken. Now it runs
         until nobody is walking or riding, capped at 40 s of ship time. */
      const settled = () => sh.crew.every(c => !c || c.isPet || c.dead ||
        (!c._waypoints?.length && !c._ridingShaft && c.task !== TASK.MOVE));
      try {
        // a picture is not heard (update138): see Audio.hush
        const run = () => {
          for (let i = 0; i < 400; i++) {
            sh.update(0.1);
            if (i >= 10 && settled()) break;
          }
        };
        if (Audio.hush) Audio.hush(run); else run();
      }
      finally { UI.notify = realNotify; }

      _preview = sh; _previewKey = key;
      if (_previews.size > 6) _previews.clear();
      _previews.set(`${cx}|${cy}`, { key, ship: sh });
    } catch (e) {
      console.warn('[BaseScreen] preview failed:', e);
      _preview = null; _previewKey = key;
    }
    return _preview;
  }

  /** Shorten a string with an ellipsis so it fits `maxW` pixels. */

  /**
   * Materialise a hangar entry into a REAL Ship, cached.
   *
   * The old version read levels out of the raw save by walking rooms and
   * indexing the systems array in parallel — the two orders do not match
   * on hulls with several rooms of one type, so three weapon bays all
   * showed the LAYOUT's weapons level. Building the ship is the only way
   * to be sure the readout matches what you will actually fly.
   */
  const _entryShipCache = new Map();
  function _entryShip(entry) {
    if (!entry) return null;
    const sig = entry.key + '|' + (entry.data ? JSON.stringify(entry.data) : 'fresh');
    if (_entryShipCache.has(sig)) return _entryShipCache.get(sig);
    let sh = null;
    try {
      sh = entry.data ? Ship.deserialise(entry.data, true, 0, 0)
                      : new Ship(entry.key, true, 0, 0);
    } catch (e) { sh = null; }
    if (_entryShipCache.size > 12) _entryShipCache.clear();
    _entryShipCache.set(sig, sh);
    return sh;
  }

  function _entryLevels(entry) {
    const sh = _entryShip(entry);
    if (!sh) return [];
    return sh.systems.map(sy => ({
      id: sy.roomId, type: sy.type, level: sy.level,
      maxLevel: (SYSTEM_DEFS[sy.type]?.maxLevel ?? 8),
      damaged: sy.damagedLevels,
    }));
  }

  /** Total reactor output of a hangar entry. */
  function _entryReactor(entry) {
    const sh = _entryShip(entry);
    return sh?.reactor?.level ?? 0;
  }

  /** Shorten a string with an ellipsis so it fits `maxW` pixels. */
  function _clip(ctx, text, maxW) {
    let t = String(text ?? '');
    if (!t) return t;
    if ((ctx.measureText?.(t)?.width ?? 0) <= maxW) return t;
    while (t.length > 1 && (ctx.measureText?.(t + '…')?.width ?? 0) > maxW) {
      t = t.slice(0, -1);
    }
    return t + '…';
  }


  const MOD_LABEL = {
    engines: 'Engines', weapons: 'Weapons', shields: 'Shields',
    piloting: 'Cockpit', oxygen: 'Life sup.', medbay: 'Medbay',
    reactor: 'Reactor', cloaking: 'Cloak', autorepair: 'Autorepair',
    artillery: 'Artillery', hangar: 'Hangar',
  };

  /* ── THE HANGAR (update154, jj: "wygląda ciekawie" — the mockup of 21.10) ──
   *
   *   CRADLE  (left, top)  the hull in her bay at 1:1, the jet bridge to her
   *                        door, every module tagged with its name and level
   *   CARD    (right)      your hull: weld, the hull in numbers, her modules
   *                        with the game's own icons, where the rest of her is
   *                        looked after, SELL — or a hull for sale: compared
   *                        with yours, what she comes with, BUY
   *   STRIP   (left, foot) BERTHS: every berth, an empty cradle, and the next
   *                        one behind a lock (bought here, with a question);
   *                        SHIPYARD: the hulls you do not have, at their price
   *
   * A hull for sale is LOOKED AT in the cradle (`_yardPick`) — it is not yours
   * until BUY; ESC or a berth puts your own ship back. One geometry,
   * `hangarRects()`, for the drawing, the clicks and the tests.
   */
  const HANGAR = {
    stage: { x: 16,  y: 62,  w: 868, h: 360 },
    card:  { x: 894, y: 62,  w: 370, h: 530 },
    strip: { x: 16,  y: 432, w: 868, h: 160 },
    BAND: 34,                 // the stage's title band — the INTERIOR switch lives in it
    TILE_W: 104, TILE_H: 124, GAP: 8, ARROW: 16,
  };
  /* THE SAME HANGAR WITH ROOM ROUND ITS FRAMES (update392): the dock a little lower in height, so BERTHS and SHIPYARD stand on
     a line of their own (they lay on its gold edge); the card clear of the dock and of the foot */
  const HANGAR_TIDY = { ...HANGAR, stage: { x: 16, y: 62, w: 864, h: 344 }, card: { x: 896, y: 62, w: 368, h: 522 } };
  const _hangar = () => _tidy() ? HANGAR_TIDY : HANGAR;
  let _yardPick = null;       // the key of a hull for sale being looked at

  /** Every rectangle of the hangar: the drawing, the clicks and the tests read it. */
  function hangarRects() {
    const b = Base.get(), S = HANGAR.strip, T = HANGAR.TILE_W, G = HANGAR.GAP;
    const slots = Base.shipSlots(), berthsAll = slots + 1;           // + the locked one
    /* YOUR HOUSE'S YARD ONLY (update329): another house's hull is not on the strip at all */
    const sale = _yardOrder((Base.catalog?.() ?? []).filter(d => !b.ships.some(s => s.key === d.key)
      && !(typeof Moon !== 'undefined' && Moon.shipLock(d.key)?.house)));
    const inner = S.w - 20 - 24;                                     // margins and the divider
    const perArrow = HANGAR.ARROW + 4;
    let bVis = Math.min(berthsAll, 4), yVis = Math.max(1, Math.floor((inner - bVis * (T + G) - 2 * perArrow) / (T + G)));
    yVis = Math.min(yVis, Math.max(1, sale.length));
    if (_v59on('hangar')) {
      /* THE SEVEN PLATES OF THE PAINTING (update363, jj's GPT v60): the berths on the first, the yard's hulls on the rest */
      const PL = SLOTS59.berths.map(_s59), n = PL.length;
      bVis = Math.min(berthsAll, 3); yVis = Math.min(n - bVis, Math.max(1, sale.length));
      const bt = [], yt = [];
      for (let vi = 0; vi < bVis; vi++) {
        const i = _berthScroll + vi; if (i >= berthsAll) break;
        bt.push({ ...PL[vi], i, kind: i < b.ships.length ? 'ship' : i < slots ? 'empty' : 'lock', v60: true });
      }
      sale.slice(_yardScroll, _yardScroll + yVis).forEach((d, vi) => yt.push({ ...PL[bVis + vi], key: d.key, def: d, v60: true }));
      const ar = [];
      if (berthsAll > bVis) ar.push({ x: 6, y: PL[0].y + 34, w: HANGAR.ARROW, h: 56, act: 'scrollBerth', arg: _berthScroll + bVis >= berthsAll ? -1 : 1 });
      if (sale.length > yVis) ar.push({ x: PL[n - 1].x + PL[n - 1].w + 3, y: PL[0].y + 34, w: HANGAR.ARROW, h: 56, act: 'scrollYard', arg: _yardScroll + yVis >= sale.length ? -1 : 1 });
      const C = _hangar().card, St = _hangar().stage, dX = Math.round((PL[bVis - 1].x + PL[bVis - 1].w + PL[bVis].x) / 2);
      return {
        stage: { ...St }, card: { ...C }, strip: { ...S }, band: { x: St.x, y: St.y, w: St.w, h: HANGAR.BAND }, v60: true,
        interior: { x: St.x + St.w - 130, w: 118, y: St.y + 7, h: 21 },
        dock: { x: St.x + 1, y: St.y + 1, w: St.w - 2, h: St.h - 2 },
        berthTiles: bt, yardTiles: yt, arrows: ar, divX: dX, yardX: PL[bVis].x, sale, berthVis: bVis, yardVis: yVis, berthsAll,
        weld:  { x: C.x + 18, y: C.y + 106, w: C.w - 36, h: 30 },
        links: NAV_LINKS.filter(L => L[1] !== 'HANGAR').map(([what, tab, nn], i, a) => ({
          x: C.x + 18 + i * Math.floor((C.w - 36) / a.length), y: C.y + C.h - 86, w: Math.floor((C.w - 36) / a.length) - 6, h: 32, what, tab, n: nn })),
        sell:  { x: C.x + 18, y: C.y + C.h - 46, w: C.w - 36, h: 30 },
        buy:   { x: C.x + 18, y: C.y + C.h - 80, w: C.w - 36, h: 50 },
      };
    }
    const berthX = S.x + 10, divX = berthX + bVis * (T + G) + (berthsAll > bVis ? perArrow : 0) + 4;
    const yardX = divX + 12;
    const tileY = S.y + 28;
    const berthTiles = [];
    for (let vi = 0; vi < bVis; vi++) {
      const i = _berthScroll + vi;
      if (i >= berthsAll) break;
      berthTiles.push({ x: berthX + vi * (T + G), y: tileY, w: T, h: HANGAR.TILE_H, i,
        kind: i < b.ships.length ? 'ship' : i < slots ? 'empty' : 'lock' });
    }
    const yardTiles = sale.slice(_yardScroll, _yardScroll + yVis).map((d, vi) => ({
      x: yardX + vi * (T + G), y: tileY, w: T, h: HANGAR.TILE_H, key: d.key, def: d }));
    const arrows = [];
    if (berthsAll > bVis) arrows.push({ x: berthX + bVis * (T + G), y: tileY + 34, w: HANGAR.ARROW, h: 56, act: 'scrollBerth', arg: _berthScroll + bVis >= berthsAll ? -1 : 1 });
    if (sale.length > yVis) arrows.push({ x: S.x + S.w - 10 - HANGAR.ARROW, y: tileY + 34, w: HANGAR.ARROW, h: 56, act: 'scrollYard', arg: _yardScroll + yVis >= sale.length ? -1 : 1 });
    const C = HANGAR.card, St = HANGAR.stage;
    return {
      stage: { ...St }, card: { ...C }, strip: { ...S }, band: { x: St.x, y: St.y, w: St.w, h: HANGAR.BAND },
      interior: { x: St.x + St.w - 130, y: St.y + 7, w: 118, h: 21 },
      dock: { x: St.x + 1, y: St.y + 1, w: St.w - 2, h: St.h - 2 },
      berthTiles, yardTiles, arrows, divX, yardX, sale, berthVis: bVis, yardVis: yVis, berthsAll,
      weld:  { x: C.x + 18, y: C.y + 106, w: C.w - 36, h: 30 },
      /* + MESS (update186, jj 31.10: "przyciski hangar → armory-barracks-supply, dodaj mess"). */
      links: NAV_LINKS.filter(L => L[1] !== 'HANGAR').map(([what, tab, n], i, a) => ({
        x: C.x + 18 + i * Math.floor((C.w - 36) / a.length), y: C.y + C.h - 86, w: Math.floor((C.w - 36) / a.length) - 6, h: 32, what, tab, n })),
      sell:  { x: C.x + 18, y: C.y + C.h - 46, w: C.w - 36, h: 30 },
      buy:   { x: C.x + 18, y: C.y + C.h - 80, w: C.w - 36, h: 50 },
    };
  }

  /** A hull for sale, built for looking at — cached by where she stands. */
  const _yardShips = new Map();
  function _yardShip(key, cx, cy) {
    const id = `${key}|${cx}|${cy}`;
    if (_yardShips.has(id)) return _yardShips.get(id);
    let sh = null;
    try {
      const bnd = _layoutBounds(key);
      sh = new Ship(key, true, Math.round(cx - bnd.w / 2 - bnd.x), Math.round(cy - bnd.h / 2 - bnd.y));
      sh._allocateDefaultPower?.();
      sh.isPreview = true;
      sh.moored = true;                     // for sale in the yard: engines and shield off (update177)
    } catch (e) { sh = null; }
    if (_yardShips.size > 8) _yardShips.clear();
    _yardShips.set(id, sh);
    return sh;
  }

  /** The hull in numbers — the same rows for yours and for one for sale. */
  function hullFacts(sh, key) {
    const L = SHIP_LAYOUTS[key];
    return {
      hull: sh.hullMax, reactor: sh.reactor?.level ?? 0, decks: L?.floors ?? 1, bays: sh.rooms.length,
      empty: sh.rooms.filter(r => r.type === 'empty').length, mounts: sh.weaponRooms?.length ?? 0,
      hold: sh.cargo ? sh.cargo.cols * sh.cargo.rows : 0, holdTxt: sh.cargo ? `${sh.cargo.cols}×${sh.cargo.rows}` : '—',
    };
  }
  const HULL_ROWS = [['HULL', 'hull'], ['REACTOR', 'reactor'], ['DECKS', 'decks'], ['BAYS', 'bays'],
                     ['EMPTY BAYS', 'empty'], ['GUN MOUNTS', 'mounts'], ['HOLD', 'hold', 'holdTxt']];
  /* each row its icon from the kit (update361, jj 17.12: „berths, hangar, CC — jak jest info, też ikonki”) */
  const HULL_ICON = { hull: 'hull', reactor: 'reactor', decks: 'shelf', bays: 'cockpit', empty: 'plus', mounts: 'weapon', hold: 'cargo' };
  const _rowIcon = (ctx, k, x, cy, col = '#9fb4d0') => { if (_kitOn() && typeof UIKit !== 'undefined' && HULL_ICON[k]) UIKit.icon(ctx, HULL_ICON[k], x, cy, 12, col); };
  const MOD_COL = { engines: '#1aff8c', weapons: '#ff7c20', shields: '#4db8ff', piloting: '#ffd700', oxygen: '#8fd4ff',
                    medbay: '#f2f6fa', reactor: '#ffb020', cloaking: '#cc44ff', autorepair: '#7dff9a', carbonite: '#9fe4ff',
                    artillery: '#ff5566', hangar: '#9fb8ff' };
  const MOD_NAME = { engines: 'ENGINES', weapons: 'WEAPONS', shields: 'SHIELDS', piloting: 'COCKPIT', oxygen: 'O₂',
                     medbay: 'MEDBAY', reactor: 'REACTOR', cloaking: 'CLOAK', autorepair: 'REPAIR', carbonite: 'CARBONITE',
                     artillery: 'ARTILLERY', hangar: 'HANGAR' };
  /** Her modules as the game shows them: its icon, its name, its level. */
  function hullModules(sh) {
    return sh.rooms.filter(r => r.type !== 'empty').map(r => ({
      id: r.id, type: r.type,
      level: r.type === 'reactor' ? (sh.reactor?.level ?? 0) : (r.system?.level ?? 0),
      max: r.type === 'reactor' ? (sh.reactor?.maxLevel ?? 1) : (r.system?.maxLevel ?? SYSTEM_DEFS[r.type]?.maxLevel ?? 1),
    }));
  }

  function _drawHangar(ctx, px, py, pw, ph, b) {
    _clampScroll();
    const R = hangarRects();
    const T = (s, x, y, col, size, al = 'left', bold = false) => {
      ctx.font = `${bold ? 'bold ' : ''}${size}px Share Tech Mono, monospace`; ctx.fillStyle = col; ctx.textAlign = al; ctx.fillText(s, x, y); };
    const box = (r, fill, line, lw = 1) => { ctx.fillStyle = fill; ctx.fillRect(r.x, r.y, r.w, r.h);
      if (line) { ctx.strokeStyle = line; ctx.lineWidth = lw; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1); } };
    if (_yardPick && !R.sale.some(d => d.key === _yardPick)) _yardPick = null;   // bought, or never for sale

    // ── THE CRADLE ──
    /* SHE IS STILL THERE WHILE SHE LIFTS OFF (update208, the demo review: 2,5 s of "No hull in the
       hangar" at LAUNCH): Base.launch has checked her out, the hangar draws her until she is gone */
    const S = R.stage, entry = b.ships[_shipIdx] ?? (_departing ? _departEntry : null);
    const key = _yardPick ?? entry?.key ?? null;
    const cx0 = S.x + S.w / 2;
    const cy = S.y + HANGAR.BAND + 46 + (S.h - HANGAR.BAND - 46) / 2 - 6;     // the guns stand ~46 px over her
    const shipCx = key && typeof DockArt !== 'undefined' ? cx0 + DockArt.shiftFor(key, R.dock, cx0) : cx0;
    /* a shaped hull stands on her legs, a little higher (update176) */
    const cyS = key && DockArt?.standFor ? DockArt.standFor(key, R.dock, cy, S.y + HANGAR.BAND) : cy;
    const sh = !key ? null : _yardPick ? _yardShip(_yardPick, shipCx, cyS) : _previewShip(shipCx, cyS);
    ctx.save();
    ctx.beginPath(); ctx.rect(S.x, S.y, S.w, S.h); ctx.clip();
    /* SHE LANDS AND SHE TAKES OFF (update201): her own hull follows the dock's
       sequence — coming down, the gear out, the engines off, the bridge on;
       the hulls for sale just stand. */
    const seq = sh && !_yardPick && typeof DockArt !== 'undefined' && DockArt.phase ? DockArt.phase() : null;
    /* NO HULL IN THE CRADLE (update364): with the v60 hangar the painting's own empty cradle shows instead of the dock */
    const bareCradle = !sh && !!R.v60;
    /* IN 3D (update407, js/isobase.js): a hull that has its model stands in the hall seen from the fight's own corner, drawn from the pictures she is
       fought in — open, with her people at their posts, while the pointer is on her; the others in the old dock */
    const hall = typeof IsoBase !== 'undefined' && (sh ? IsoBase.hallHas(sh) : IsoBase.on() && Iso.ready) ? { x: S.x, y: S.y + HANGAR.BAND, w: S.w, h: S.h - HANGAR.BAND } : null;
    const rideId = _departing ? undefined : _yardPick ? 'yard:' + _yardPick : key ? `own:${_shipIdx}:${key}` : null;      // another one chosen: the lift takes this one down and brings that one up (update410)
    if (hall) { if (!sh) IsoBase.hall(ctx, hall, null, { id: rideId }); }
    else if (typeof DockArt !== 'undefined' && !bareCradle) { DockArt.bridgeHouse?.(Base.corp?.() ?? null); DockArt.draw(ctx, R.dock, sh, seq); }      // the bridge's brackets in the house's colour (update391)
    _hangarStage = { x: S.x, y: S.y + HANGAR.BAND, w: S.w, h: S.h - HANGAR.BAND };
    if (sh) {
      const onStage = Utils.pointInRect(Input.mouse.x, Input.mouse.y, _hangarStage.x, _hangarStage.y, _hangarStage.w, _hangarStage.h);
      sh.roofAlpha = _roofEase(_yardPick ? 'hangar:yard' : 'hangar', (onStage || _interior) ? 0 : 1);
      if (seq) sh.moored = !seq.engines;
      if (hall) { try { IsoBase.hall(ctx, hall, sh, { lift: seq?.lift ?? 0, gear: seq?.gear ?? 1, id: rideId }); } catch (e) { /* the same */ } }
      else {
      ctx.save(); if (seq?.lift) ctx.translate(0, -seq.lift);
      try { sh.draw(ctx); } catch (e) { /* a preview must never kill the screen */ }
      ctx.restore();
      }
      /* the jet bridge's bellows over her airlock (update153) */
      if (typeof DockArt !== 'undefined' && !hall) DockArt.drawOver?.(ctx, R.dock, sh, seq);
      // every module tagged, the way THE PLANS does it
      if (sh.roofAlpha < 0.5 && !hall) sh.rooms.forEach(room => {              // (in 3D her modules wear the fight's own signs)
        if (room.type === 'empty') {
          ctx.setLineDash([4, 4]); ctx.strokeStyle = '#9db1c8'; ctx.lineWidth = 1;
          ctx.strokeRect(room.x + 2.5, room.y + 2.5, room.w - 5, room.h - 5); ctx.setLineDash([]);
          T('EMPTY BAY', room.x + room.w / 2, room.y + room.h / 2 + 4, '#9db1c8', 9, 'center', true);
          return;
        }
        /* THE CARD'S ROW, IN HER DUCT (update176, jj: the red arrows — "info
           daj również tam, gdzie wentylacja"): the module's own icon, its
           name and its level in pips, the same row as on the card, on the
           strip of duct under the room, where it covers nobody */
        const col = MOD_COL[room.type] ?? '#4db8ff';
        const lv = (room.type === 'reactor' ? sh.reactor?.level : room.system?.level) ?? 0;
        const mx = (room.type === 'reactor' ? sh.reactor?.maxLevel : room.system?.maxLevel)
                   ?? SYSTEM_DEFS[room.type]?.maxLevel ?? Math.max(1, lv);
        const VH = HULL_GRID.VENT_H, vy = room.y + room.h - VH;
        ctx.fillStyle = 'rgba(4,6,12,0.86)'; ctx.fillRect(room.x + 2, vy + 1, room.w - 4, VH - 2);
        ctx.fillStyle = col; ctx.fillRect(room.x + 2, vy + 1, 2, VH - 2);
        try { Renderer.drawSystemIcon(ctx, room.type, room.x + 13, vy + VH / 2, 13, col); } catch (e) { /* a picture only */ }
        T(MOD_NAME[room.type] ?? room.type.toUpperCase(), room.x + 23, vy + 9, col, 8, 'left', true);
        const pw = Math.max(2, Math.min(5, Math.floor((room.w - 30) / Math.max(1, mx)) - 1));
        for (let p = 0; p < mx; p++) { ctx.fillStyle = p < lv ? col : 'rgba(255,255,255,0.10)'; ctx.fillRect(room.x + 23 + p * (pw + 1), vy + 12, pw, 3); }
      });
    } else {
      if (bareCradle) { ctx.fillStyle = 'rgba(4,6,10,0.82)'; ctx.fillRect(cx0 - 230, S.y + S.h / 2 - 16, 460, 24); }
      T('No hull in the hangar — buy one from the SHIPYARD below.', cx0, S.y + S.h / 2, '#ff5566', 13, 'center');
    }
    // the title band: her name, her yard; the INTERIOR switch at its end, clear of the picture
    box(R.band, 'rgba(5,8,14,0.86)', null);
    ctx.fillStyle = '#1e2d4a'; ctx.fillRect(R.band.x, R.band.y + R.band.h - 1, R.band.w, 1);
    if (key) {
      const def = SHIP_CATALOG[key] || { label: key };
      ctx.font = '15px Orbitron, monospace'; ctx.fillStyle = _yardPick ? '#ffd700' : '#c8e8ff'; ctx.textAlign = 'left';
      ctx.fillText(def.label.toUpperCase(), S.x + 14, S.y + 23);
      const nameW = ctx.measureText(def.label.toUpperCase()).width;
      const yard = typeof hullBuilder === 'function' ? hullBuilder(key) : null;
      const blurb = yard ? (BUILDER_TRAITS[yard]?.blurb ?? '') : '';
      if (yard) T(blurb, S.x + 30 + nameW, S.y + 22, CORP_DEFS[yard]?.color ?? '#9db1c8', 10);
      if (!_yardPick && entry) {
        const crew = sh?.crew?.length ?? 0, said = crew ? `${crew} crew aboard` : 'no crew picked — green hands sign on';
        T(said, R.interior.x - 14, S.y + 22, crew ? '#1aff8c' : '#ffb020', 10, 'right');
        /* SHE FLIES THE NEXT CONTRACT — a line, not a box (update220, jj: "za bardzo wygląda jak przycisk — umieść
           ten napis między napisem o stoczni a info o załodze, na środku wolnej przestrzeni") */
        ctx.font = '10px Share Tech Mono, monospace';
        const l = S.x + 30 + nameW + (blurb ? ctx.measureText(blurb).width : 0) + 12, r = R.interior.x - 14 - ctx.measureText(said).width - 12;
        if (r - l > 120) T('● flies the next contract', (l + r) / 2, S.y + 22, '#1aff8c', 10, 'center');
      }
    }
    _btn(ctx, R.interior.x, R.interior.y, R.interior.w, R.interior.h, _interior ? 'EXTERIOR  [I]' : 'INTERIOR  [I]',
         { act: 'interior', on: _interior, font: '10px Share Tech Mono, monospace' });
    if (_yardPick) {
      // a showroom ticket on the cradle
      const p = 0.5 + 0.5 * Math.sin(_blink * 3), t = { x: S.x + 14, y: S.y + HANGAR.BAND + 10, w: 214, h: 40 };
      if (_tidy()) {                                            // up in the band, off her cockpit (update392)
        const r = R.interior.x - 14, s = 'not yours yet · ESC: back to your ship';
        T(s, r, S.y + 22, `rgba(255,215,0,${0.6 + 0.35 * p})`, 10, 'right');
        T('FOR SALE — ON VIEW', r - (ctx.measureText?.(s)?.width ?? 180) - 12, S.y + 22, '#ffd700', 12, 'right', true);
      } else {
      box(t, 'rgba(40,30,0,0.9)', '#ffd700', 2);
      for (let i = 0; i < t.w; i += 14) { ctx.fillStyle = (i / 14) % 2 ? '#ffd700' : '#141414'; ctx.fillRect(t.x + i, t.y, Math.min(14, t.w - i), 5); }
      T('FOR SALE — ON VIEW', t.x + t.w / 2, t.y + 24, '#ffd700', 13, 'center', true);
      T('not yours yet · ESC: back to your ship', t.x + t.w / 2, t.y + 35, `rgba(255,215,0,${0.55 + 0.4 * p})`, 9, 'center');
      }
    }
    ctx.restore();
    if (_kitOn()) UIKit.panel(ctx, S.x, S.y, S.w, S.h, { glass: 0, accent: _yardPick ? '#ffd700' : KIT_ACC.HANGAR });   // the kit's frame round the dock (update338)
    else {
      ctx.strokeStyle = _yardPick ? '#ffd70066' : '#1e2d4a'; ctx.lineWidth = 1;
      ctx.strokeRect(S.x + 0.5, S.y + 0.5, S.w - 1, S.h - 1);
    }

    // ── THE CARD ──
    if (_yardPick && sh) _drawHangarSale(ctx, R, sh, _yardPick, entry, T, box);
    else if (entry && sh) _drawHangarOwn(ctx, R, sh, entry, T, box);
    else if (_kitOn()) UIKit.panel(ctx, R.card.x, R.card.y, R.card.w, R.card.h, { accent: KIT_ACC.HANGAR, glass: 0.88 });
    else box(R.card, 'rgba(8,12,22,0.92)', '#1e2d4a');

    // ── THE STRIP: BERTHS | SHIPYARD ──
    _drawHangarStrip(ctx, R, b, T, box);
  }

  /** The card for a hull of yours. */
  function _drawHangarOwn(ctx, R, sh, entry, T, box) {
    const C = R.card, f = hullFacts(sh, entry.key);
    const yard = typeof hullBuilder === 'function' ? hullBuilder(entry.key) : null, ycol = CORP_DEFS[yard]?.color ?? '#4db8ff';
    if (_kitOn()) UIKit.panel(ctx, C.x, C.y, C.w, C.h, { accent: ycol, house: ycol, glass: 0.9 });
    const sign = _kitOn() && UIKit.SKIN?.on && yard;
    if (!sign) { box(C, 'rgba(8,12,22,0.93)', ycol + '88'); ctx.fillStyle = ycol; ctx.fillRect(C.x, C.y, 3, C.h); }
    ctx.font = '18px Orbitron, monospace'; ctx.fillStyle = '#e8f4ff'; ctx.textAlign = 'left';
    const nm = (SHIP_CATALOG[entry.key]?.label ?? entry.key).toUpperCase();
    ctx.fillText(nm, C.x + 18, C.y + 32);
    if (sign) UIKit.logo(ctx, yard, C.x + 18 + ctx.measureText(nm).width + 24, C.y + 26, 28);      // by the name (update391: it stood on the hull's own number)
    T(`BERTH ${_shipIdx + 1}`, C.x + C.w - 18, C.y + 30, '#9db1c8', 11, 'right', true);
    const vet = !!(entry.flown || entry.data?.flown);
    T(vet ? 'veteran hull — upgrades kept' : 'factory fresh', C.x + 18, C.y + 50, vet ? '#1aff8c' : '#9db1c8', 10);
    // the hull, in plates, and the weld
    const q = Base.hullRepairQuote?.(_shipIdx), hp = q ? q.hull : f.hull, max = q ? q.hullMax : f.hull;
    T('HULL', C.x + 18, C.y + 80, '#9db1c8', 10, 'left', true);
    T(`${hp} / ${max}`, C.x + C.w - 18, C.y + 80, hp < max ? '#ff5566' : '#1aff8c', 12, 'right', true);
    const pw = (C.w - 36 - (max - 1) * 2) / Math.max(1, max);
    /* in the kit, the v43 holder — a plate a cell, the lost ones red (update351) */
    if (_kitOn()) UIKit.bar(ctx, C.x + 14, C.y + 85, C.w - 28, 20, max ? hp / max : 0, { col: '#1aff8c', icon: 'hull', segments: max, emptyCol: 'rgba(255,85,102,0.4)' });
    else for (let i = 0; i < max; i++) { ctx.fillStyle = i < hp ? '#1aff8c' : 'rgba(255,85,102,0.4)'; ctx.fillRect(C.x + 18 + i * (pw + 2), C.y + 88, Math.max(1, pw), 10); }
    if (q) {
      const can = Base.cc() >= q.cost, W = R.weld;
      _btn(ctx, W.x, W.y, W.w, W.h, can ? `WELD THE HULL  ▶  ${q.cost} CC` : `WELD — NEED ${q.cost} CC`,
           { act: can ? 'repairHull' : null, enabled: can, col: '#1aff8c', font: '13px Share Tech Mono, monospace' });
    } else T('hull sound — nothing to weld', C.x + 18, C.y + 124, '#4a8060', 10);
    // the hull in numbers — two columns now, to make room for her tanks (update201)
    let y = C.y + 160;
    T('THE HULL', C.x + 18, y - 8, '#4db8ff', 10, 'left', true);
    const hw = (C.w - 36 - 6) / 2;
    HULL_ROWS.forEach(([label, k, txt], i) => {
      const cx = C.x + 18 + (i % 2) * (hw + 6), cy = y + Math.floor(i / 2) * 19;
      ctx.fillStyle = Math.floor(i / 2) % 2 ? 'rgba(255,255,255,0.02)' : 'rgba(255,255,255,0.04)'; ctx.fillRect(cx, cy, hw, 18);
      _rowIcon(ctx, k, cx + 12, cy + 9);
      T(label, cx + (_kitOn() ? 22 : 8), cy + 13, '#9fb4d0', 9, 'left', true);
      T(String(txt ? f[txt] : f[k]), cx + hw - 8, cy + 13, '#e8f4ff', 11, 'right', true);
    });
    y += Math.ceil(HULL_ROWS.length / 2) * 19 + 18;
    y = _drawHangarTanks(ctx, R, C, y, T);
    // her modules, with the icons the ship itself uses
    y += 16;
    T('MODULES', C.x + 18, y, '#4db8ff', 10, 'left', true);
    T('levels go up at a port DRYDOCK', C.x + C.w - 18, y, '#8aa0ba', 9, 'right');
    _hangarModules(ctx, hullModules(sh), C.x + 18, y + 8, C.w - 36, 2, true, T);
    /* A HANGAR IN HER TWO FREE BAYS (update347): a carrier's two empty bays side by side take one, bought here */
    R.bayHangar = null;
    const ho = HANGAR_EXTRAS.on ? null : Base.bayHangarOffer?.(_shipIdx);           // the old suites' links sit there
    if (ho) {
      const H = R.bayHangar = { x: C.x + 18, y: C.y + C.h - 52, w: C.w - 36, h: 36 };
      _btn(ctx, H.x, H.y, H.w, H.h, ho.ok ? `FIT A FIGHTER HANGAR  ▶  ${ho.cost} CC` : `FIGHTER HANGAR — NEED ${ho.cost} CC`,
           { act: ho.ok ? 'bayHangar' : null, arg: _shipIdx, enabled: ho.ok, col: '#4db8ff', icon: 'plus', font: '12px Share Tech Mono, monospace',
             sub: 'across her two free bays side by side' });
    } else if (!HANGAR_EXTRAS.on && sh.rooms.some(r => r.type === 'empty')) {
      T('a free bay takes a module at a port DRYDOCK', C.x + 18, C.y + C.h - 24, '#8aa0ba', 9);
    }
    /* THE LINKS AND THE SALE ARE GONE FROM HERE (update253, jj 22.11: „w hangarze te przyciski: sell this hull, armory,
       barracks, mess, supply — wymaż stamtąd"). The buildings have their row at the top; `HANGAR_EXTRAS.on` brings
       them back. */
    if (!HANGAR_EXTRAS.on) return;
    // where the rest of her is looked after (jj: "dobrze, aby gracz mógł łatwo poruszać się po bazie")
    R.links.forEach(L => _btn(ctx, L.x, L.y, L.w, L.h, `${_building(L.tab)?.name ?? L.tab} ▶`,
      { act: 'building', arg: L.tab, col: '#4db8ff', font: '10px Share Tech Mono, monospace', sub: L.what }));
    const canSell = Base.get().ships.length > 1, resale = Math.round((SHIP_CATALOG[entry.key]?.cost ?? 0) * (typeof SHIP_RESALE !== 'undefined' ? SHIP_RESALE : 0.3));
    _btn(ctx, R.sell.x, R.sell.y, R.sell.w, R.sell.h, canSell ? `SELL THIS HULL — ${resale} CC` : 'LAST HULL — CANNOT BE SOLD',
         { act: canSell ? 'sellShip' : null, arg: _shipIdx, enabled: canSell, col: '#ffb020', font: '11px Share Tech Mono, monospace' });
  }

  /* HER TANKS (update201, jj: "statek przed wyjściem powinien mieć info, ile
     ma wodoru i powietrza; możliwość zatankowania przed wyprawą"): each tank
     with its litres, the pump beside it, and the warehouse's bottles poured in
     for nothing. `R.tanks` — where the buttons were drawn, for the clicks and
     the tests. */
  function _drawHangarTanks(ctx, R, C, y, T) {
    const t = Base.shipTanks?.(_shipIdx);
    R.tanks = null;
    if (!t) return y;
    T('TANKS', C.x + 18, y, '#4db8ff', 10, 'left', true);
    const empty = t.he2.amount <= 0 || t.air.amount <= 0;
    if (empty) T('EMPTY — SHE CANNOT LEAVE', C.x + C.w - 18, y, '#ff5566', 9, 'right', true);
    y += 8;
    const rows = {};
    [['he2', 'He2', '#ff6b7a'], ['air', 'AIR', '#8fd4ff']].forEach(([k, label, col]) => {
      const v = t[k], f = v.cap > 0 ? v.amount / v.cap : 0;
      const bx = C.x + 52, bw = 120, fc = f <= 0 ? '#ff5566' : f < 0.25 ? '#ffb020' : col;
      /* in the kit, the v43 holder: the tank's icon in its socket, ten cells of it (update351) */
      if (_kitOn()) UIKit.bar(ctx, C.x + 14, y, bw + bx - C.x - 12, 20, f, { col: fc, icon: k, iconCol: col, segments: 10 });
      else {
        T(label, C.x + 18, y + 13, col, 10, 'left', true);
        ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(bx, y + 5, bw, 10);
        ctx.fillStyle = fc; ctx.fillRect(bx, y + 5, Math.max(f > 0 ? 2 : 0, bw * f), 10);
      }
      T(`${Math.round(v.litres)}/${Math.round(v.capLitres)} L`, bx + bw + 6, y + 14, f <= 0 ? '#ff5566' : '#c8d8f0', 9, 'left');
      /* +10 L and FULL, out of the stock (update208, jj) */
      const st = { x: C.x + C.w - 18 - 106, y: y + 1, w: 50, h: 18 }, fu = { x: C.x + C.w - 18 - 52, y: y + 1, w: 52, h: 18 };
      const room = v.amount < v.cap - 1e-6, has = _stockOf(k) > 0, can = room && has;
      _btn(ctx, st.x, st.y, st.w, st.h, '+10 L', { act: can ? 'fillTanks' : null, arg: `step:${k}`, enabled: can, col, font: '9px Share Tech Mono, monospace' });
      _btn(ctx, fu.x, fu.y, fu.w, fu.h, room ? 'FULL' : 'FULL ✓', { act: can ? 'fillTanks' : null, arg: `full:${k}`, enabled: can, col, font: '9px Share Tech Mono, monospace' });
      rows[k] = { step: st, full: fu };
      y += 22;
    });
    const beg = { x: C.x + 18, y: y + 2, w: C.w - 36, h: 20 }, may = !Base.begRefusal?.(_shipIdx, _grids());
    if (may) _btn(ctx, beg.x, beg.y, beg.w, beg.h, `ASK THE BASE — ${Base.BEG.he2} L He2 + ${Base.BEG.air} L AIR, FREE`,
                  { act: 'fillTanks', arg: 'beg', enabled: true, col: '#1aff8c', font: '10px Share Tech Mono, monospace', icon: 'check' });
    else {
      /* what is in stock is a line to read, not a dead button (update361): its icons, its numbers */
      const he = Math.round(_stockOf('he2') * 10), ai = Math.round(_stockOf('air'));
      ctx.save();
      let x = beg.x + 2;
      const say = (ic, s, col) => {
        if (typeof UIKit !== 'undefined') UIKit.icon(ctx, ic, x + 7, beg.y + 10, 14, col);
        ctx.font = '11px Share Tech Mono, monospace'; ctx.fillStyle = col; ctx.textAlign = 'left';
        ctx.fillText(s, x + 17, beg.y + 14); x += 17 + (ctx.measureText?.(s)?.width ?? s.length * 6) + 14;
      };
      say('he2', `${he} L He2`, '#ff8a6a');
      say('air', `${ai} L AIR`, '#7fd0ff');
      ctx.fillStyle = '#8aa0ba'; ctx.font = '10px Share Tech Mono, monospace'; ctx.fillText('in stock · hold + shelf', x, beg.y + 14);
      ctx.restore();
    }
    R.tanks = { he2: rows.he2, air: rows.air, beg };
    return y + 26;
  }

  /** The live hold and shelf, for Base's tank calls. */
  function _grids() { if (!_hold && typeof CargoGrid !== 'undefined') _buildHold(); return { hold: _hold, store: liveShelf() }; }
  /** He2 (units, 10 L each) or air (litres) in her hold and the live shelf (update208). */
  function _stockOf(kind) {
    const cargo = kind === 'he2' ? 'fuel' : 'air', G = _grids();
    return [G.hold, G.store].reduce((a, g) => a + (g ? g.countOf(cargo) : 0), 0);
  }
  /** He2 and air bottles she could pour in: her hold and the live shelf (update204). */
  function _bottles() {
    if (!_hold && typeof CargoGrid !== 'undefined') _buildHold();
    return [_hold, liveShelf()].reduce((a, g) => a + (g ? g.countOf('fuel') + g.countOf('air') : 0), 0);
  }

  /** Her modules in rows: the ship's own icon, the name, the level in pips. */
  function _hangarModules(ctx, mods, x, y, w, cols, pips, T) {
    const cw = w / cols;
    mods.forEach((m, i) => {
      const col = MOD_COL[m.type] ?? '#4db8ff', mx = x + (i % cols) * cw, my = y + Math.floor(i / cols) * 24;
      try { Renderer.drawSystemIcon(ctx, m.type, mx + 8, my + 11, 14, col); } catch (e) { /* a picture only */ }
      T(MOD_NAME[m.type] ?? m.type.toUpperCase(), mx + 20, my + 10, col, 9, 'left', true);
      /* the pips squeeze to fit their column — a reactor of 18 must not run into the next one (update278) */
      const st = Math.max(3, Math.min(7, (cw - 26) / Math.max(1, m.max))), pw = Math.max(2, st - 2);
      if (pips) for (let p = 0; p < m.max; p++) { ctx.fillStyle = p < m.level ? col : 'rgba(255,255,255,0.08)'; ctx.fillRect(mx + 20 + p * st, my + 14, pw, 4); }
    });
  }

  /** The card for a hull for sale: compared with the one you fly. */
  function _drawHangarSale(ctx, R, sh, key, entry, T, box) {
    const C = R.card, d = SHIP_CATALOG[key];
    const yard = typeof hullBuilder === 'function' ? hullBuilder(key) : null, ycol = CORP_DEFS[yard]?.color ?? '#ffd700';
    const mine = entry ? _entryShip(entry) : null, A = mine ? hullFacts(mine, entry.key) : null, B = hullFacts(sh, key);
    if (_kitOn()) UIKit.panel(ctx, C.x, C.y, C.w, C.h, { accent: '#ffd700', glass: 0.9 });   // update338
    else { box(C, 'rgba(8,12,22,0.93)', '#ffd70088'); ctx.fillStyle = '#ffd700'; ctx.fillRect(C.x, C.y, 3, C.h); }
    T('FOR SALE', C.x + 18, C.y + 22, '#ffd700', 10, 'left', true);
    ctx.font = '18px Orbitron, monospace'; ctx.fillStyle = '#e8f4ff'; ctx.textAlign = 'left';
    ctx.fillText(d.label.toUpperCase(), C.x + 18, C.y + 46);
    if (yard) T(`${(CORP_DEFS[yard]?.fullName ?? CORP_DEFS[yard]?.label ?? yard).toUpperCase()} YARD`, C.x + C.w - 18, C.y + 44, ycol, 10, 'right', true);   // full name, update293
    ctx.font = '10px Share Tech Mono, monospace'; ctx.fillStyle = '#c8d8f0';
    _wrap(ctx, d.blurb ?? '', C.x + 18, C.y + 68, C.w - 36, 14, 2);
    if (yard) T(BUILDER_TRAITS[yard]?.blurb ?? '', C.x + 18, C.y + 102, ycol, 10);
    let y = C.y + 132;
    T(entry ? (SHIP_CATALOG[entry.key]?.label ?? 'YOURS').toUpperCase() : '—', C.x + 220, y, '#8aa0ba', 9, 'center', true);
    T(d.label.toUpperCase(), C.x + 310, y, '#ffd700', 9, 'center', true);
    y += 8;
    HULL_ROWS.forEach(([label, k, txt], i) => {
      const va = A ? A[k] : null, vb = B[k];
      const up = A && vb > va, dn = A && vb < va;
      const col = k === 'empty' ? (vb > 0 ? '#ffd700' : '#9fb4d0') : up ? '#1aff8c' : dn ? '#ff5566' : '#9fb4d0';
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.02)' : 'rgba(255,255,255,0.04)'; ctx.fillRect(C.x + 18, y, C.w - 36, 22);
      _rowIcon(ctx, k, C.x + 30, y + 11);
      T(label, C.x + (_kitOn() ? 42 : 28), y + 15, '#9fb4d0', 10, 'left', true);
      T(A ? String(txt ? A[txt] : va) : '—', C.x + 220, y + 15, '#c8d8f0', 12, 'center', true);
      T('→', C.x + 265, y + 15, col, 12, 'center', true);
      T(String(txt ? B[txt] : vb), C.x + 310, y + 15, col, 12, 'center', true);
      if (k !== 'empty' && (up || dn)) T(up ? '▲' : '▼', C.x + C.w - 24, y + 15, col, 9, 'right');
      y += 22;
    });
    y += 18;
    T('COMES WITH', C.x + 18, y, '#4db8ff', 10, 'left', true);
    T('at the levels she is sold with', C.x + C.w - 18, y, '#8aa0ba', 9, 'right');
    /* THE LEVELS SHE COMES WITH (update278): the same pips as the card of
     * your own ship — "show the modules at the level they are bought". */
    _hangarModules(ctx, hullModules(sh), C.x + 18, y + 6, C.w - 36, 3, true, T);
    const lock = typeof Moon !== 'undefined' ? Moon.shipLock(key) : null;           // update328: the yard opens act by act
    const free = Base.get().ships.length < Base.shipSlots(), cc = Base.cc(), can = !lock && free && cc >= d.cost;
    _btn(ctx, R.buy.x, R.buy.y, R.buy.w, R.buy.h, lock ? `LOCKED  ·  ${lock.short}` : !free ? 'NO FREE BERTH' : can ? `BUY  ▶  ${d.cost} CC` : `NEED ${d.cost - cc} MORE CC`,
         { act: can ? 'buyShip' : null, arg: key, enabled: can, col: lock ? '#d8b04a' : '#1aff8c', font: '16px Share Tech Mono, monospace',
           sub: lock ? lock.message.replace(/^Locked — /, '') : !free ? 'a berth first — the lock in BERTHS below' : can ? `${cc} CC → ${cc - d.cost} CC · into berth ${Base.get().ships.length + 1}` : `${d.cost} CC` });
    T('ESC — back to your own ship', C.x + C.w / 2, C.y + C.h - 12, '#8aa0ba', 9, 'center');
  }

  /* THE YARD IN ITS ORDER (update353, jj 16.12: „jak odkrywamy statki z danych korporacji, to po kolei od lewej do prawej, od
     najgorszych do najlepszych, tak samo odblokowujemy akt 1, 2 i 3 — teraz w Pegasus jest pierwszy od lewej ACT 2"): your
     house's hulls left to right by the act that opens each (the starter first), then by price. */
  function _yardOrder(list) {
    let line = {}, start = null;
    try { const y = HOUSE_YARDS[Base.corp?.()] ?? HOUSE_YARDS.terra; line = y.line ?? {}; start = y.start; } catch (e) { /* the catalog's order */ }
    const actOf = (k) => k === start ? 0 : (line[k] ?? 99);
    return list.slice().sort((a, b) => actOf(a.key) - actOf(b.key) || (a.cost ?? 0) - (b.cost ?? 0));
  }
  /** BERTHS and the SHIPYARD, along the foot. */
  /** A plate of the v60 hangar floor (update363): dark glass over the painted plate, its rim lit when picked or under the
   *  pointer — the plate's steel shows round the picture. */
  function _plate60(ctx, r, sel, hot) {
    ctx.fillStyle = 'rgba(4,6,12,0.55)'; ctx.fillRect(r.x + 4, r.y + 4, r.w - 8, r.h - 8);
    if (sel || hot) { ctx.save(); ctx.shadowColor = sel ? '#ffd700' : '#4db8ff'; ctx.shadowBlur = 10; ctx.strokeStyle = sel ? '#ffd700' : '#4db8ff'; ctx.lineWidth = 2;
      ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2); ctx.restore(); }
  }
  function _drawHangarStrip(ctx, R, b, T, box) {
    const S = R.strip, slots = Base.shipSlots(), cc = Base.cc(), kit = _kitOn(), v60 = !!R.v60 && kit;
    if (v60) {                                                // the painted plates: their names on pills over them (update363)
      const p0 = R.berthTiles[0] ?? R.yardTiles[0];
      const pill = (x, s, col, ic) => { ctx.font = '11px Orbitron, monospace'; const w = (ctx.measureText?.(s)?.width ?? s.length * 8) + 30;
        ctx.fillStyle = 'rgba(4,6,10,0.85)'; ctx.fillRect(x, p0.y - 14, w, 16); UIKit.icon(ctx, ic, x + 10, p0.y - 6, 13, col);
        ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.fillText(s, x + 20, p0.y - 2); };
      if (_tidy()) {                                            // on their own line between the dock and the plates (update392)
        UIKit.titlePlate(ctx, (R.berthTiles[0]?.x ?? S.x) - 2, p0.y - 20, 'BERTHS', { icon: 'berth', accent: '#4db8ff', size: 11, h: 19, count: `${b.ships.length}/${slots}` });
        if (R.yardTiles[0]) UIKit.titlePlate(ctx, R.yardX - 2, p0.y - 20, 'SHIPYARD — FOR SALE', { icon: 'ship', accent: '#1aff8c', size: 11, h: 19 });
      } else {
      pill(R.berthTiles[0]?.x ?? S.x, `BERTHS ${b.ships.length}/${slots}`, '#4db8ff', 'berth');
      if (R.yardTiles[0]) pill(R.yardX, 'SHIPYARD — FOR SALE', '#1aff8c', 'ship');
      }
    } else {
    if (kit) UIKit.panel(ctx, S.x, S.y, S.w, S.h, { accent: KIT_ACC.HANGAR, glass: 0.86 });   // update338
    else box(S, 'rgba(8,12,22,0.9)', '#1e2d4a');
    ctx.font = '11px Orbitron, monospace'; ctx.fillStyle = '#4db8ff'; ctx.textAlign = 'left';
    const bi = kit ? 18 : 0;                                  // its icon before it (update361)
    if (kit) UIKit.icon(ctx, 'berth', S.x + 20, S.y + 15, 16, '#4db8ff');
    ctx.font = '11px Orbitron, monospace'; ctx.fillStyle = '#4db8ff'; ctx.textAlign = 'left';
    ctx.fillText(`BERTHS  ${b.ships.length}/${slots}`, S.x + 12 + bi, S.y + 19);
    }
    const hot = r => Utils.pointInRect(Input.mouse.x, Input.mouse.y, r.x, r.y, r.w, r.h);
    const tileBox = (r, sel, line) => v60 ? _plate60(ctx, r, sel, hot(r)) : kit ? UIKit.card(ctx, r.x, r.y, r.w, r.h, { accent: sel ? '#ffd700' : KIT_ACC.HANGAR, sel, hot: hot(r) })
      : box(r, sel ? 'rgba(255,215,0,0.10)' : hot(r) ? 'rgba(20,32,52,0.98)' : 'rgba(14,20,34,0.96)', sel ? '#ffd700' : line, sel ? 2 : 1);
    R.berthTiles.forEach(t => {
      if (t.kind === 'ship') {
        const e = b.ships[t.i], sel = !_yardPick && t.i === _shipIdx;
        tileBox(t, sel, '#2a3a52');
        T(`BERTH ${t.i + 1}${t.i === _shipIdx ? ' · FLIES' : ''}`, t.x + 7, t.y + 14, t.i === _shipIdx ? '#1aff8c' : '#8aa0ba', 9, 'left', true);
        ctx.fillStyle = '#05070d'; ctx.fillRect(t.x + 5, t.y + 20, t.w - 10, 56);
        // closed in the berth, open under the pointer (update118)
        const roof = _roofEase(`row:${e.key}:${t.x},${t.y}`, hot(t) ? 0 : 1);
        if (!(typeof IsoBase !== 'undefined' && IsoBase.on() && IsoBase.thumb(ctx, _entryShip(e), t.x + 6, t.y + 21, t.w - 12, 54, roof)))      // in 3D, like the one in the hall (update407)
          Renderer.drawShipThumb(ctx, e.key, t.x + 8, t.y + 23, t.w - 16, 50, { rooms: _entryRooms(e), levels: _entryLevels(e), roof });
        T(_clip(ctx, SHIP_CATALOG[e.key]?.label ?? e.key, t.w - 14), t.x + 7, t.y + 92, '#c8e8ff', 12, 'left', true);
        const q = Base.hullRepairQuote?.(t.i), sh = _entryShip(e);
        T(q ? `hull ${q.hull}/${q.hullMax} · weld` : `hull ${sh?.hullMax ?? '?'} · sound`, t.x + 7, t.y + 108, q ? '#ff5566' : '#9db1c8', 9);
        _zones.push({ ...t, act: 'ship', arg: t.i });
      } else if (t.kind === 'empty') {
        tileBox(t, false, '#2a3a52');
        T(`BERTH ${t.i + 1}`, t.x + 7, t.y + 14, '#8aa0ba', 9, 'left', true);
        ctx.setLineDash([5, 4]); ctx.strokeStyle = '#3d4a63'; ctx.strokeRect(t.x + 10.5, t.y + 24.5, t.w - 21, 50); ctx.setLineDash([]);
        T('EMPTY CRADLE', t.x + t.w / 2, t.y + 53, '#8aa0ba', 10, 'center', true);
        T('buy a hull →', t.x + t.w / 2, t.y + 100, '#7d94b0', 10, 'center');
      } else {
        const cost = Base.upgradeCost('slot'), can = cc >= cost;
        tileBox(t, false, can ? '#ffb02088' : '#1a2233');
        T('NO BERTH YET', t.x + 7, t.y + 14, '#7a6a40', 9, 'left', true);
        ctx.fillStyle = 'rgba(255,176,32,0.08)'; ctx.fillRect(t.x + 10, t.y + 24, t.w - 20, 50);
        // a padlock, drawn
        const lx = t.x + t.w / 2, ly = t.y + 52;
        ctx.strokeStyle = '#ffb020'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(lx, ly - 6, 6, Math.PI, 0); ctx.stroke();
        ctx.fillStyle = '#ffb020'; ctx.fillRect(lx - 9, ly - 6, 18, 14); ctx.fillStyle = '#3a2a08'; ctx.fillRect(lx - 1, ly - 2, 2, 6);
        T('+1 BERTH', t.x + t.w / 2, t.y + 94, can ? '#ffb020' : '#6a6a7a', 10, 'center', true);
        T(can ? `${cost} CC — click` : `${cost} CC`, t.x + t.w / 2, t.y + 109, can ? '#9a8a50' : '#4a4a5a', 9, 'center');
        if (can) _zones.push({ ...t, act: 'upgradeAsk', arg: 'slot' });
      }
    });
    if (!v60) {
    ctx.fillStyle = '#1e2d4a'; ctx.fillRect(R.divX, S.y + 10, 1, S.h - 20);
    if (kit) UIKit.icon(ctx, 'ship', R.yardX + 7, S.y + 15, 16, '#1aff8c');      // update361; its own icon (update362)
    ctx.font = '11px Orbitron, monospace'; ctx.fillStyle = '#1aff8c'; ctx.textAlign = 'left';
    ctx.fillText('SHIPYARD — FOR SALE', R.yardX + (kit ? 18 : 0), S.y + 19);
    T(R.sale.length ? `${R.sale.length} hull${R.sale.length === 1 ? '' : 's'} · click one to look her over` : 'you own every hull the yard builds', S.x + S.w - 12, S.y + 19, '#8aa0ba', 9, 'right');
    }
    R.yardTiles.forEach(t => {
      const sel = _yardPick === t.key, can = cc >= t.def.cost, yard = typeof hullBuilder === 'function' ? hullBuilder(t.key) : null;
      tileBox(t, sel, '#2a3a52');
      T((CORP_DEFS[yard]?.label ?? '').toUpperCase(), t.x + 7, t.y + 14, CORP_DEFS[yard]?.color ?? '#9db1c8', 9, 'left', true);
      ctx.fillStyle = '#05070d'; ctx.fillRect(t.x + 5, t.y + 20, t.w - 10, 56);
      const roof = _roofEase(`row:${t.key}:${t.x},${t.y}`, hot(t) ? 0 : 1);
      if (!(typeof IsoBase !== 'undefined' && IsoBase.on() && IsoBase.thumb(ctx, _yardShip(t.key, 0, 0), t.x + 6, t.y + 21, t.w - 12, 54, roof)))
        Renderer.drawShipThumb(ctx, t.key, t.x + 8, t.y + 23, t.w - 16, 50, { roof, engines: false });   // for sale: cold engines (update185)
      T(_clip(ctx, t.def.label, t.w - 14), t.x + 7, t.y + 92, '#c8e8ff', 12, 'left', true);
      const br = { x: t.x + 5, y: t.y + t.h - 26, w: t.w - 10, h: 21 };
      /* LOCKED TILL HER ACT (update328) — she can still be looked over */
      const lock = typeof Moon !== 'undefined' ? Moon.shipLock(t.key) : null;
      box(br, lock ? 'rgba(10,10,16,0.8)' : can ? 'rgba(26,255,140,0.08)' : 'rgba(10,10,16,0.8)', lock ? '#6a5a2a' : can ? '#1aff8c' : '#3a3a4a');
      if (lock) {                                             // the padlock beside the words, the two centred together (update361)
        const s = `LOCKED · ${lock.short}`;
        let fs = 10; ctx.font = `bold ${fs}px Share Tech Mono, monospace`;
        while (fs > 7 && (ctx.measureText?.(s)?.width ?? s.length * 6) > br.w - 26) { fs--; ctx.font = `bold ${fs}px Share Tech Mono, monospace`; }
        const tw = ctx.measureText?.(s)?.width ?? s.length * 6, x0 = br.x + br.w / 2 - (tw + 14) / 2;
        _destLock(ctx, x0 + 4, br.y + 11, '#d8b04a');
        T(s, x0 + 14, br.y + 14, '#d8b04a', fs, 'left', true);
      }
      else T(can ? `BUY · ${t.def.cost} CC` : `${t.def.cost} CC — short`, br.x + br.w / 2, br.y + 14, can ? '#1aff8c' : '#6a6a7a', 10, 'center', true);   // say what it is (update262)
      _zones.push({ ...t, act: 'yardView', arg: t.key });
    });
    R.arrows.forEach(a => {
      box(a, hot(a) ? 'rgba(30,50,80,0.95)' : 'rgba(20,30,50,0.9)', '#2a4a6a');
      T(a.arg > 0 ? '▶' : '◀', a.x + a.w / 2, a.y + a.h / 2 + 4, '#4db8ff', 11, 'center');
      _zones.push({ ...a });
    });
  }

  // ── Tab: ARMOURY ────────────────────────────────────────
  //  Left: the mounts on the selected hull. Right: the rack.
  /* ── THE ARMOURY: EVERY GUN IN ITS OWN CRATE (update157) ─────────────
   *
   * jj (21.10): "armory podobny schemat — skrzynie, a w skrzyniach broń".
   * Three shelves of crates, five to a shelf; each spare gun in an open crate,
   * its stencil on the side (name, damage, power, charge). Click a crate: the
   * gun on the right — the one weapon card, FIT TO MOUNT, SELL. Double-click a
   * crate: onto the first free mount. Under the gun, the selected hull's
   * mounts, each with the gun it carries and UNFIT. `armouryRects()` is the one
   * geometry. The shelf scrolls a shelf at a time (`_crateRow`).
   */
  const CRATE = { W: 156, H: 150, GAP: 12, PER: 5, ROWS: 3, PITCH: 160 };
  let _crateSel = 0, _crateRow = 0, _crateClick = { i: -1, t: -9 };

  function armouryRects() {
    const rack = Base.armoury?.() ?? [];
    const area = { x: 16, y: 62, w: 870, h: 530 }, card = { x: 894, y: 62, w: 370, h: 530 };
    /* THE GUN WALL OF THE PAINTING (update362): four cradles to a row, three rows; it scrolls a row at a time */
    const v59 = _v59on('armoury'), PER = v59 ? 4 : CRATE.PER;
    const rows = Math.max(1, Math.ceil((rack.length + 1) / PER));          // + the empty crate waiting
    _crateRow = Utils.clamp(_crateRow, 0, Math.max(0, rows - CRATE.ROWS));
    const crates = [];
    for (let v = 0; v < PER * CRATE.ROWS; v++) {
      const i = _crateRow * PER + v;
      if (i > rack.length) break;
      if (v59) { crates.push({ i, ..._s59(SLOTS59.cradles[v]), key: rack[i] ?? null, v59: true }); continue; }
      crates.push({ i, x: area.x + 20 + (v % CRATE.PER) * (CRATE.W + CRATE.GAP), y: area.y + 40 + Math.floor(v / CRATE.PER) * CRATE.PITCH,
                    w: CRATE.W, h: CRATE.H - 16, key: rack[i] ?? null });
    }
    const slots = Base.shipSlotCount?.(_shipIdx) ?? 0;
    const mounts = Array.from({ length: slots }, (_, s) => ({ slot: s, x: card.x + 14, y: card.y + 318 + s * 58, w: card.w - 28, h: 52 }));
    return { area, card, crates, rows, visRows: CRATE.ROWS, mounts, v59,
             gun:  { x: card.x + 14, y: card.y + 40, w: card.w - 28, h: 84 },
             fit:  { x: card.x + 14, y: card.y + 134, w: card.w - 28, h: 38 },
             sell: { x: card.x + 14, y: card.y + 180, w: card.w - 28, h: 28 },
             up:   { x: area.x + area.w - 30, y: area.y + 40, w: 18, h: 60 },
             down: { x: area.x + area.w - 30, y: area.y + area.h - 70, w: 18, h: 60 } };
  }

  /** The v59 gun wall (update362): each spare gun in its cradle — its picture held in the clamps, its name and numbers on
   *  a plate along the sill; the picked one lit; the first empty cradle says where guns land. */
  function _drawGunWall59(ctx, R, rack, acc, T, F) {
    const K = UIKit, A = R.area;
    K.titlePlate(ctx, A.x + 14, A.y + 4, 'THE RACK', { icon: 'weapon', accent: acc, count: `${rack.length} gun${rack.length === 1 ? '' : 's'}`, size: 14 });
    _hint59(ctx, 'click a gun: its card on the right · double-click: onto the first free mount', A.x + A.w - 14, A.y + 22);
    R.crates.forEach(c => {
      const { x, y, w, h } = c, hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, x, y, w, h);
      if (!c.key) {
        T('guns you bring home', x + w / 2, y + h / 2 - 2, '#8a9ab0', 10, 'center');
        T('land here', x + w / 2, y + h / 2 + 12, '#8a9ab0', 10, 'center');
        return;
      }
      const def = getWeaponDef(c.key), sel = c.i === _crateSel;
      const gw = w - 24, gh = h - 40;
      Renderer.drawWeaponIcon?.(ctx, c.key, x + 12, y + 10, gw, gh, {});
      F(x + 6, y + h - 28, w - 12, 24, 'rgba(6,8,12,0.82)'); F(x + 6, y + h - 28, w - 12, 1, acc + '99');
      T(_clip(ctx, (def?.label ?? c.key).toUpperCase(), w - 24), x + w / 2, y + h - 17, '#ffcf8a', 10, 'center', true);
      T(`DMG ${def?.damage ?? '?'} · ⚡${def?.powerCost ?? '?'} · ${def?.chargeTime ?? '?'}s`, x + w / 2, y + h - 7, '#c8b090', 8, 'center');
      if (sel || hot) {
        ctx.save(); ctx.shadowColor = sel ? '#ffd700' : acc; ctx.shadowBlur = 10; ctx.strokeStyle = sel ? '#ffd700' : acc; ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, w - 2, h - 2); ctx.restore();
      }
      _zones.push({ x, y, w, h, act: 'crate', arg: c.i });
    });
  }
  function _drawArmoury(ctx, px, py, pw, ph, b) {
    const R = armouryRects(), rack = Base.armoury?.() ?? [];
    const T = (s, x, y, col, size, al = 'left', bold = false) => { ctx.font = `${bold ? 'bold ' : ''}${size}px Share Tech Mono, monospace`; ctx.fillStyle = col; ctx.textAlign = al; ctx.fillText(s, x, y); };
    const F = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    if (_crateSel >= rack.length) _crateSel = Math.max(0, rack.length - 1);
    const A = R.area, kit = _kitOn(), acc = KIT_ACC.ARMOURY;
    if (R.v59) _drawGunWall59(ctx, R, rack, acc, T, F);
    else {
    /* THE KIT'S ARMOURY (update339, v40_armoury): the rack, the gun and her mounts on three panels of their own */
    if (kit) UIKit.panel(ctx, A.x, A.y + 12, A.w, A.h - 12, { title: 'THE RACK', count: `${rack.length} crate${rack.length === 1 ? '' : 's'}`, icon: 'weapon', accent: acc, glass: 0.55 });
    else {
      ctx.fillStyle = 'rgba(8,12,22,0.55)'; ctx.fillRect(A.x, A.y, A.w, A.h);
      ctx.strokeStyle = '#1e2d4a'; ctx.lineWidth = 1; ctx.strokeRect(A.x + 0.5, A.y + 0.5, A.w - 1, A.h - 1);
      ctx.font = '12px Orbitron, monospace'; ctx.fillStyle = '#ff5566'; ctx.textAlign = 'left';
      ctx.fillText(`THE RACK  ${rack.length} crate${rack.length === 1 ? '' : 's'}`, A.x + 14, A.y + 22);
    }
    T('click a crate: its gun on the right · double-click: onto the first free mount', A.x + A.w - 40, A.y + (kit ? 30 : 22), '#8aa0ba', 10, 'right');
    // the shelves
    for (let s = 0; s < CRATE.ROWS; s++) {
      const sy = A.y + 40 + s * CRATE.PITCH + CRATE.H - 8;
      F(A.x + 10, sy, A.w - 50, 8, '#3a4458'); F(A.x + 10, sy, A.w - 50, 2, '#6a7690');
      for (let k = A.x + 30; k < A.x + A.w - 50; k += 170) F(k, sy + 8, 6, 12, '#2a3242');
    }
    R.crates.forEach(c => {
      const { x, y, w } = c, hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, x, y, w, c.h);
      if (!c.key) {
        ctx.setLineDash([5, 4]); ctx.strokeStyle = '#3a4a63'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 30.5, w - 1, c.h - 31); ctx.setLineDash([]);
        T('guns you bring home', x + w / 2, y + 76, '#7d94b0', 10, 'center');
        T('land here', x + w / 2, y + 90, '#7d94b0', 10, 'center');
        return;
      }
      const def = getWeaponDef(c.key), sel = c.i === _crateSel;
      // the lid propped open behind, the dark inside, the gun in it, the body with its slats
      F(x + 6, y + 18, w - 12, 26, '#4a3a28'); F(x + 6, y + 18, w - 12, 3, '#6a5238');
      F(x + 4, y + 40, w - 8, 10, '#14100a');
      ctx.save(); ctx.beginPath(); ctx.rect(x + 4, y + 10, w - 8, 40); ctx.clip();
      Renderer.drawWeaponIcon?.(ctx, c.key, x + 14, y + 16, w - 28, 30, {});
      ctx.restore();
      F(x, y + 44, w, c.h - 44, hot ? '#6a5438' : '#5a4630');
      for (let k = 0; k < 4; k++) F(x, y + 54 + k * 20, w, 2, '#3e2e1e');
      F(x, y + 44, 6, c.h - 44, '#3e2e1e'); F(x + w - 6, y + 44, 6, c.h - 44, '#3e2e1e');
      F(x + 10, y + 64, w - 20, 34, 'rgba(10,8,4,0.55)');
      T(_clip(ctx, (def?.label ?? c.key).toUpperCase(), w - 24), x + w / 2, y + 78, '#ffcf8a', 11, 'center', true);
      T(`DMG ${def?.damage ?? '?'} · ⚡${def?.powerCost ?? '?'} · ${def?.chargeTime ?? '?'}s`, x + w / 2, y + 92, '#c8b090', 9, 'center');
      if (sel) { ctx.strokeStyle = '#ffd700'; ctx.lineWidth = 2; ctx.strokeRect(x - 3, y + 6, w + 6, c.h - 4); }
      _zones.push({ x, y, w, h: c.h, act: 'crate', arg: c.i });
    });
    }
    if (R.rows > R.visRows) {
      _btn(ctx, R.up.x, R.up.y, R.up.w, R.up.h, '▲', { act: _crateRow > 0 ? 'scrollCrates' : null, arg: -1, enabled: _crateRow > 0 });
      _btn(ctx, R.down.x, R.down.y, R.down.w, R.down.h, '▼', { act: _crateRow < R.rows - R.visRows ? 'scrollCrates' : null, arg: 1, enabled: _crateRow < R.rows - R.visRows });
      T(`shelf ${_crateRow + 1}-${Math.min(R.rows, _crateRow + R.visRows)} of ${R.rows}`, R.down.x + R.down.w, R.down.y + R.down.h + 14, '#7d94b0', 9, 'right');
    }

    // ── THE GUN, AND HER MOUNTS ──
    const C = R.card, key = rack[_crateSel];
    const entry = b.ships[_shipIdx], fitted = entry ? Base.shipWeapons(_shipIdx) : [];
    const mountsTitle = `MOUNTS — ${entry ? (SHIP_CATALOG[entry.key]?.label ?? entry.key).toUpperCase() : 'NO HULL'}`;
    if (kit) {
      UIKit.panel(ctx, C.x, C.y + 12, C.w, 256, { title: key ? 'FROM THE RACK' : _tidy() ? 'NO SPARE GUNS' : 'THE RACK IS EMPTY', icon: 'shelf', accent: acc, glass: 0.88 });
      UIKit.panel(ctx, C.x, C.y + 296, C.w, C.h - 296 - _foot(), { title: mountsTitle, icon: 'weapon', accent: acc, glass: 0.88, titleSize: 13 });
    } else {
      ctx.fillStyle = 'rgba(8,12,22,0.93)'; ctx.fillRect(C.x, C.y, C.w, C.h);
      ctx.strokeStyle = '#ff556688'; ctx.lineWidth = 1; ctx.strokeRect(C.x + 0.5, C.y + 0.5, C.w - 1, C.h - 1);
      F(C.x, C.y, 3, C.h, '#ff5566');
      ctx.font = '12px Orbitron, monospace'; ctx.fillStyle = '#ff8a95'; ctx.textAlign = 'left';
      ctx.fillText(key ? 'FROM THE RACK' : 'THE RACK IS EMPTY', C.x + 16, C.y + 26);
    }
    const free = R.mounts.filter(m => !fitted.some(f => f.slot === m.slot));
    if (key) {
      /* THE ONE WEAPON CARD (update112): icon, name, type and the stat chips */
      Renderer.drawWeaponCard(ctx, key, R.gun.x, R.gun.y, 'M', { w: R.gun.w, h: R.gun.h, corner: 'ON THE RACK', chipRows: 3 });
      const can = !!entry && free.length > 0;
      _btn(ctx, R.fit.x, R.fit.y, R.fit.w, R.fit.h, can ? `FIT TO MOUNT ${free[0].slot + 1}  ▶` : !entry ? 'NO HULL IN THE HANGAR' : 'NO FREE MOUNT',
           { act: can ? 'fit' : null, arg: _crateSel, enabled: can, col: '#1aff8c', font: '13px Share Tech Mono, monospace',
             sub: can ? 'or double-click the crate' : 'take a gun off a mount first' });
      _btn(ctx, R.sell.x, R.sell.y, R.sell.w, R.sell.h, `SELL — ${Base.weaponValue(key)} CC`,
           { act: 'sellGun', arg: _crateSel, col: '#ffb020', font: '11px Share Tech Mono, monospace' });
    } else {
      ctx.fillStyle = '#9db1c8'; ctx.font = '11px Share Tech Mono, monospace';
      if (kit && _tidy()) _emptyNote(ctx, C, C.y + 36, 'b_armoury', 'THE RACK IS EMPTY',
        [['cargo', 'Guns you bring home in the hold end up here, each in its own crate.'], ['money', 'A spare one goes on a free mount, or is sold for CC.']], acc);
      else
      _wrap(ctx, 'Guns you bring home in the hold end up here, each in its own crate.', C.x + 16, C.y + 52, C.w - 32, 14, 3);
    }
    if (!kit) {
      ctx.font = '11px Orbitron, monospace'; ctx.fillStyle = '#ff8a95'; ctx.textAlign = 'left';
      ctx.fillText(mountsTitle, C.x + 16, C.y + 306);
    }
    if (entry && !R.mounts.length) T('This hull has no weapon bay. Buy one at a station.', C.x + 16, C.y + 330, '#ff5566', 11);
    R.mounts.forEach(m => {
      const f = fitted.find(g => g.slot === m.slot);
      if (f) {
        if (kit) UIKit.card(ctx, m.x, m.y, m.w, m.h, { accent: acc });
        else {
          ctx.fillStyle = 'rgba(20,14,18,0.92)'; ctx.fillRect(m.x, m.y, m.w, m.h);
          ctx.strokeStyle = '#ff5566aa'; ctx.strokeRect(m.x + 0.5, m.y + 0.5, m.w - 1, m.h - 1);
        }
        Renderer.drawWeaponIcon?.(ctx, f.defKey, m.x + 10, m.y + 12, 88, 28, {});
        T(`${m.slot + 1} · ${_clip(ctx, getWeaponDef(f.defKey)?.label ?? f.defKey, 130)}`, m.x + 108, m.y + 22, '#e2ecf8', 11, 'left', true);
        T('into a crate on the rack', m.x + 108, m.y + 38, '#9db1c8', 9);
        _btn(ctx, m.x + m.w - 76, m.y + 12, 66, 28, 'UNFIT', { act: 'unfit', arg: m.slot, col: '#ff7c20', font: '10px Share Tech Mono, monospace' });
      } else {
        ctx.setLineDash([5, 4]); ctx.strokeStyle = '#3a3346'; ctx.lineWidth = 1; ctx.strokeRect(m.x + 0.5, m.y + 0.5, m.w - 1, m.h - 1); ctx.setLineDash([]);
        T(`MOUNT ${m.slot + 1} — empty`, m.x + 12, m.y + 30, '#5a6478', 11, 'left', true);
      }
    });
  }

  // ── Tab: CREW ───────────────────────────────────────────

  /** "Sergeant · 6" — what a barracks card says about a man's standing. */
  function _rankLine(c) {
    if (c?.isRobot) return 'ROBOT';                                         // no rank for a robot (update285)
    if (typeof rankLevelOf === 'undefined') return '';
    const lvl = rankLevelOf(c);
    return `${rankName(lvl)} · ${lvl}`;
  }

  /** Barracks crew keep the plague between contracts — it has to be
   *  visible BEFORE you pick them, not after they are aboard. */
  function _crewPlague(c) {
    /* THE SAME TWO COLOURS THE SHIP USES (update69). This screen had
       its own pair written out by hand, so a man carrying the spider
       virus was GREEN in the barracks and RED aboard — the one place
       you choose whether to take him showed him as the harmless
       illness. `Renderer.DISEASE_COL` is the register; nothing else
       decides what a sickness looks like. */
    const COL = (typeof Renderer !== 'undefined' && Renderer.DISEASE_COL) || {};
    if (c?.virus)    return { glyph: '☣', col: COL.virus  ?? '#d9463c', tip: 'VIRUS' };
    if (c?.infected) return { glyph: '☣', col: COL.plague ?? '#3fd96b', tip: 'INFECTED' };
    return null;
  }

  /**
   * Barracks crew keep their WOUNDS between contracts too, and until
   * update39 the base was the one place you could not see them: you
   * picked a veteran, launched, and found out in the first boarding
   * action that he was on 20 hp. The record is a plain save object, so
   * read the numbers defensively — older saves have no hp at all.
   */
  function _crewHp(c) {
    const max = Math.max(1, Math.round(c?.maxHp ?? 100));
    const hp  = Math.max(0, Math.round(c?.hp ?? max));
    const pct = Utils.clamp(hp / max, 0, 1);
    /* the boxes and the colour he has everywhere (update391: Renderer.crewPips, pipsLit, hpCol) */
    const n = Renderer.crewPips({ maxHp: max });
    return { hp, max, pct, n, lit: Renderer.pipsLit(pct, n) / n, col: Renderer.hpCol(pct) };
  }

  /* ── THE BARRACKS: SLEEPING PODS (update155) ─────────────────────────
   *
   * jj (21.10): "łóżka … modułowo, załoganci sobie leżą w nich, ilość łóżek
   * odzwierciedla faktyczną ilość miejsc" → "łóżka pionowe takie, jak mają na
   * stacjach orbitalnych … twarze załogantów bez hełmów". In a sixth of a g and
   * the reactors' pull a man sleeps standing in his bag, like the crew quarters
   * of a station. One pod per bunk (`barracksCap`), two pods to a module; the
   * next two (the sergeant's upgrade) dashed, with their price. A man in his
   * pod: his face bare and asleep, his bag in his house's colour; under it his
   * name, his health, his skills. Click: his file on the right. Double-click:
   * he flies / he stays. `barracksRects()` is the one geometry.
   */
  const POD = { W: 92, H: 168, PLATE: 52, GAP: 8, MGAP: 16, PER_ROW: 4, ROWS: 2 };
  /* THE REBUILT WINDOWS (update335, jj 15.12 — the v40 mock-ups: „mamy i mi się podoba”, „to działaj”): these are drawn
     with the kit (js/uikit.js) — no slab over the whole room, their own panels of dark glass with the room showing between
     them. `_kit` is on while one of them draws (`_btn` dresses its buttons then). The others: as before, one by one later. */
  const KIT_TABS = new Set([           // the windows rebuilt with the kit, one a line
    'CREW',                             // update335
    'SUPPLY',                           // update337
    'HANGAR',                           // update338
    'ARMOURY',                          // update339
    'DISPATCH',                         // update340
    'MESS',                             // update341
    'WANTED',                           // update342
    'GATE',                             // update342
    'LOADOUT',                          // update343 — the screen, not a tab
    'DEST',                             // update344 — the orrery and the moon: the kit's panel and buttons
  ]);
  const KIT = { on: true, tabs: KIT_TABS };         // `on` off: every window as before (the old suites, written before it)
  let _kit = false;
  const _kitOn = () => _kit && typeof UIKit !== 'undefined';
  const KIT_ACC = { CREW: '#9fe4ff', SUPPLY: '#ffd780', HANGAR: '#4db8ff', ARMOURY: '#ff5566', DISPATCH: '#7ad0ff', MESS: '#ffb050', WANTED: '#ff7c20', GATE: '#c06bff' };
  /** The skills' little pictures, in the file (update335). */
  const SKILL_ICON = { piloting: 'cockpit', engines: 'engines', firefight: 'fire', shields: 'shield',
                       weapons: 'weapon', repair: 'wrench', crafting: 'gear', combat: 'fist' };
  let _bunkSel = null, _bunkClick = { id: null, t: -9 };

  /* ══ THE ROOMS WITH THEIR PLACES (update362, jj 17.12 — GPT v59 `Moon_Wars_v59`: „armoury bez broni, sloty puste i
     równo rozstawione, żeby wrzucić nasze grafiki; baraki — pody; mess — miejsce na kapitana i kota; wanted wg makiety”).
     The four backgrounds have their places painted in; the game puts its own pictures into them. The places are jj's
     `slots_v59.json` (tools/v59/), 1920 × 1080 px — on screen × 2/3. `V59[room]` false: the room as it was (the old
     suites switch them all off). ══ */
  const V59 = { barracks: true, armoury: true, mess: true, wanted: true,
                supply: true, dispatch: true, hangar: true, gate: true };   // update363: jj's GPT v60 (tools/v60/slots_v60.json)
  const SLOTS59 = {
    pods:     [[70, 177], [325, 177], [580, 177], [835, 177], [1090, 177], [70, 522], [325, 522], [580, 522], [835, 522], [1090, 522]].map(([x, y]) => [x, y, 220, 300]),
    cradles:  [242, 457, 672].flatMap(y => [108, 411, 714, 1017].map(x => [x, y, 260, 150])),
    chairs:   [251, 468, 685, 902, 1119].map(x => [x, 268, 168, 202]),
    baskets:  [234, 462, 690, 918, 1146].map(x => [x, 612, 140, 96]),
    posters:  [176, 494].flatMap(y => [212, 514, 816].map(x => [x, y, 290, 300])),   // update365: lower and a little smaller — the banner over them
    /* v60 (update363) */
    rack:     [642, 205, 600, 600],                       // 10 × 10 cells of 60, the bottom level on the floor at y 805
    door:     [1262, 610, 143, 195],
    jobs:     [54, 470, 886].map(x => [x, 135, 410, 420]),
    pallets:  [59, 475, 891].map(x => [x, 615, 400, 230]),
    cradle:   [70, 140, 1200, 420],
    berths:   [40, 225, 410, 595, 780, 965, 1150].map(x => [x, 650, 150, 190]),
    ring:     [150, 160, 640, 640],
    sockets:  [[80, 621], [226, 707], [405, 737], [584, 707], [730, 621]].map(([x, y]) => [x, y, 130, 130]),
    screen:   [870, 160, 430, 600],
  };
  const _s59 = ([x, y, w, h]) => ({ x: Math.round(x * 2 / 3), y: Math.round(y * 2 / 3), w: Math.round(w * 2 / 3), h: Math.round(h * 2 / 3) });
  const _v59on = (room) => !!V59[room] && KIT.on;
  /** A line of help over the painting, on a dark strip so the lamps do not eat it (update362). */
  function _hint59(ctx, s, xr, y) {
    ctx.font = '10px Share Tech Mono, monospace';
    const w = (ctx.measureText?.(s)?.width ?? s.length * 6) + 16;
    ctx.fillStyle = 'rgba(4,6,10,0.78)'; ctx.fillRect(xr - w + 6, y - 11, w, 15);
    UIKit.text(ctx, s, xr, y, { size: 10, col: '#b8c8dc', align: 'right' });
  }

  function barracksRects() {
    const b = Base.get(), cap = Base.barracksCap(), crew = b.barracks ?? [];
    const area = { x: 16, y: 62, w: 870, h: 530 }, card = { x: 894, y: 62, w: 370, h: 530 };
    const total = cap + 2;                                       // the pods, and the next two (ghosts)
    if (_v59on('barracks')) {
      /* THE PODS OF THE PAINTING (update362): ten to a page, in the capsules of the wall; the next two dark */
      const N = SLOTS59.pods.length, first = _crewScroll * N, pods = [];
      for (let i = first; i < Math.min(total, first + N); i++) {
        const r = _s59(SLOTS59.pods[i - first]);
        pods.push({ i, ...r, module: Math.floor(i / 2), kind: (i < crew.length && 'man') || (i < cap && 'free') || 'ghost', id: crew[i]?.id ?? null, v59: true });
      }
      const pages = Math.ceil(total / N);
      return { area, card, pods, modules: [], rows: pages, visRows: 1, scrollMax: Math.max(0, pages - 1), v59: true,
               take: { x: card.x + 18, w: card.w - 36, y: card.y + 228, h: 40 },      // his file as in the kit's barracks
               rename: { x: card.x + 18, w: card.w - 36, y: card.y + 278, h: 28 },
               arm: { x: card.x + 18, w: 120, y: card.y + 334, h: 52 },
               disarm: { x: card.x + 150, w: 100, y: card.y + 369, h: 20 },
               shelf: _armShelfRects(card),
               hire: { x: card.x + 18, w: card.w - 36, y: card.y + card.h - 61, h: 40 } };      // clear of the frame under it (update392)
    }
    const modW = 2 * POD.W + POD.GAP, rowH = POD.H + POD.PLATE + 22;
    const firstMod = _crewScroll * POD.PER_ROW;
    const pods = [];
    for (let i = firstMod * 2; i < Math.min(total, (firstMod + POD.PER_ROW * POD.ROWS) * 2); i++) {
      const m = Math.floor(i / 2) - firstMod, k = i % 2;
      const x = area.x + 20 + (m % POD.PER_ROW) * (modW + POD.MGAP) + k * (POD.W + POD.GAP);
      const y = area.y + 46 + Math.floor(m / POD.PER_ROW) * rowH;
      pods.push({ i, x, y, w: POD.W, h: POD.H + POD.PLATE, module: Math.floor(i / 2),
                  kind: i < crew.length ? 'man' : i < cap ? 'free' : 'ghost', id: crew[i]?.id ?? null });
    }
    const modules = [...new Set(pods.map(p => p.module))].map(mi => {
      const ps = pods.filter(p => p.module === mi);
      return { module: mi, built: ps.some(p => p.kind !== 'ghost'), x: ps[0].x - 6, y: ps[0].y - 6, w: modW + 12, h: POD.H + POD.PLATE + 12 };
    });
    const rows = Math.ceil(Math.ceil(total / 2) / POD.PER_ROW);
    return { area, card, pods, modules, rows, visRows: POD.ROWS, scrollMax: Math.max(0, rows - POD.ROWS),
             take: { x: card.x + 18, y: card.y + 228, w: card.w - 36, h: 40 },
             rename: { x: card.x + 18, y: card.y + 278, w: card.w - 36, h: 28 },
             /* HIS SIDEARM (update174, mk_174_koszary): the slot, TAKE OFF,
                and one box for each kind of crew weapon on the shelf. */
             arm: { x: card.x + 18, y: card.y + 334, w: 120, h: 52 },
             disarm: { x: card.x + 150, y: card.y + 369, w: 100, h: 20 },
             shelf: _armShelfRects(card),
             hire: { x: card.x + 18, y: card.y + card.h - 56, w: card.w - 36, h: 40 } };
  }

  /** One box per kind of sidearm on the warehouse shelf (update174). */
  function _armShelfRects(card) {
    if (typeof CrewArms === 'undefined' || !Base.sidearmsOnShelf) return [];
    const have = Base.sidearmsOnShelf(), out = [];
    let x = card.x + 18;
    /* one box per weapon AND rarity (update178), the better ones first */
    for (const key of CrewArms.KEYS) for (const rar of [...(CrewArms.RARITY_KEYS ?? ['metal'])].reverse()) {
      const defKey = CrewArms.crateKey(key, rar);
      const n = have.filter(it => it.defKey === defKey).length;
      if (!n) continue;
      const w = CREW_ARMS[key].cells * 40 - 4;
      if (x + w > card.x + card.w - 12) break;                     // the card is full
      out.push({ key, rar, n, defKey, x, y: card.y + 414, w, h: 36 });
      x += w + 8;
    }
    return out;
  }

  /** His weapon, in his file (update174). */
  function _drawArmBlock(ctx, R, rec, T) {
    if (typeof CrewArms === 'undefined') return;
    const C = R.card, A = R.arm, d = CrewArms.def(rec.sidearm);
    T('SIDEARM', C.x + 18, A.y - 8, '#4db8ff', 10, 'left', true);
    const rar = CrewArms.rarityKey ? CrewArms.rarityKey(rec.sidearmRarity) : 'metal';
    const R8 = CrewArms.RARITY?.[rar];
    const col = d ? (rar !== 'metal' && R8 ? R8.col : d.col) : '#3a4a5e';
    ctx.fillStyle = d ? Utils.rgba(col, 0.14) : 'rgba(8,12,20,0.6)';
    ctx.beginPath(); ctx.roundRect(A.x, A.y, A.w, A.h, 4); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.stroke();
    if (d) {
      CrewArms.icon(ctx, rec.sidearm, A.x + A.w / 2, A.y + A.h / 2, CrewArms.iconScale(rec.sidearm, A.w - 12, A.h - 12), { w: A.w - 12, h: A.h - 12 }, rar);
      T((CrewArms.labelOf?.(rec.sidearm, rar) ?? d.label).toUpperCase(), A.x + A.w + 12, A.y + 14, col, 12, 'left', true);
      const lvl = rec.skills?.combat?.level ?? 0, m = R8?.mult ?? 1;
      T(d.kind === 'melee' ? `brawl ×${+(d.mult * m).toFixed(2)} · faster swing`
                           : `${Math.round((d.dmg + d.perLvl * lvl) * m)} a shot · ${d.reach === 1 ? 'room +1' : `room +${d.reach}`} · ${d.ammo} shots`,
        A.x + A.w + 12, A.y + 30, '#c8d8f0', 10);
      const perk = CrewArms.perkOf?.(rec.sidearm, rar);
      if (perk) T(`HELIUM: ${perk}`, A.x + A.w + 12, A.y + 44, col, 10);
      _btn(ctx, R.disarm.x, R.disarm.y, R.disarm.w, R.disarm.h, 'TAKE OFF',
           { act: 'disarmCrew', arg: rec.id, col: '#9fb4d0', font: '10px Share Tech Mono, monospace', ...(_tidy() ? { icon: 'minus' } : {}) });      // the tick was TAKE's (update392)
    } else {
      T('bare hands', A.x + A.w / 2, A.y + A.h / 2 + 4, '#7d94b0', 10, 'center');
      T(`${typeof crewPron === 'function' ? crewPron(rec).his : 'his'} fists: 7 + 3 a COMBAT level`, A.x + A.w + 12, A.y + 22, '#8aa0ba', 10);
    }
    /* inside the card (update216: the long line ran out of it) */
    const shelfLine = R.shelf.length ? `ON THE SHELF — click to arm ${typeof crewPron === 'function' ? crewPron(rec).him : 'him'}` : 'no crew weapons here — a port gunsmith sells them';
    ctx.font = '10px Share Tech Mono, monospace';
    T(_clip(ctx, shelfLine, C.w - 36), C.x + 18, A.y + A.h + 20, '#8aa0ba', 10);
    R.shelf.forEach(r => {
      const c = (r.rar && r.rar !== 'metal' ? CrewArms.RARITY?.[r.rar]?.col : null) ?? CREW_ARMS[r.key].col,
            hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, r.x, r.y, r.w, r.h);
      ctx.fillStyle = Utils.rgba(c, hot ? 0.3 : 0.16);
      ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 4); ctx.fill();
      ctx.strokeStyle = c; ctx.lineWidth = hot ? 2 : 1; ctx.stroke();
      CrewArms.icon(ctx, r.key, r.x + r.w / 2, r.y + r.h / 2, CrewArms.iconScale(r.key, r.w - 8, r.h - 10), { w: r.w - 8, h: r.h - 10 }, r.rar);
      if (r.n > 1) T(`×${r.n}`, r.x + r.w - 3, r.y + r.h - 3, '#c8e8ff', 9, 'right');
      _zones.push({ x: r.x, y: r.y, w: r.w, h: r.h, act: 'armCrew', arg: { id: rec.id, defKey: r.defKey } });
    });
  }

  function _drawCrew(ctx, px, py, pw, ph, b) {
    if (_kit) return _drawCrewKit(ctx, b);                   // the v40 barracks (update335)
    _clampScroll();
    const R = barracksRects(), crew = b.barracks ?? [], cap = Base.barracksCap();
    const T = (s, x, y, col, size, al = 'left', bold = false) => { ctx.font = `${bold ? 'bold ' : ''}${size}px Share Tech Mono, monospace`; ctx.fillStyle = col; ctx.textAlign = al; ctx.fillText(s, x, y); };
    const P = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    if (!crew.some(c => c.id === _bunkSel)) _bunkSel = crew[0]?.id ?? null;
    const A = R.area;
    ctx.fillStyle = 'rgba(8,12,22,0.55)'; ctx.fillRect(A.x, A.y, A.w, A.h);
    ctx.strokeStyle = '#1e2d4a'; ctx.lineWidth = 1; ctx.strokeRect(A.x + 0.5, A.y + 0.5, A.w - 1, A.h - 1);
    ctx.font = '12px Orbitron, monospace'; ctx.fillStyle = '#9fe4ff'; ctx.textAlign = 'left';
    ctx.fillText(`SLEEPING PODS  ${crew.length}/${cap}`, A.x + 14, A.y + 22);
    T('click a pod: the file · double-click: flies / stays home', A.x + A.w - 14, A.y + 22, '#8aa0ba', 10, 'right');
    /* under the pods, not over the modules' labels (update216) */
    if (!crew.length) {
      const bot = Math.max(A.y + 40, ...R.modules.map(M => M.y + M.h)) + 22;
      T('Nobody in the pods — you will launch with fresh recruits.', A.x + 14, bot, '#ffd700', 11);
    }
    const t = _blink;
    // the modules' steel surrounds, the next one dashed with its price
    R.modules.forEach(M => {
      if (M.built) {
        ctx.strokeStyle = '#3a4458'; ctx.lineWidth = 2; ctx.strokeRect(M.x + 1, M.y + 1, M.w - 2, M.h - 2);
        T(`MODULE ${M.module + 1}`, M.x + 4, M.y - 4, '#4a5a74', 8, 'left', true);
      }
    });
    const ghosts = R.pods.filter(p => p.kind === 'ghost');
    if (ghosts.length) {
      const g0 = ghosts[0];
      ghosts.forEach(g => { ctx.setLineDash([5, 4]); ctx.strokeStyle = '#ffb02088'; ctx.lineWidth = 1; ctx.strokeRect(g.x + 0.5, g.y + 0.5, g.w - 1, g.h - 1); ctx.setLineDash([]); });
      // one label for the two the next upgrade builds — even when they straddle two modules
      const o = upgradeOffer('barracks');
      T('+2 PODS', g0.x + g0.w / 2, g0.y + 80, '#ffb020', 11, 'center', true);
      T(o ? `${o.cost} CC` : '', g0.x + g0.w / 2, g0.y + 95, '#7a6a40', 9, 'center');
      T('the sergeant', g0.x + g0.w / 2, g0.y + 108, '#7a6a40', 9, 'center');
    }
    R.pods.forEach(p => {
      if (p.kind === 'ghost') return;
      const rec = p.kind === 'man' ? crew[p.i] : null, x = p.x, y = p.y, w = p.w, h = POD.H;
      const sel = rec && rec.id === _bunkSel, hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, x, y, w, p.h);
      // the niche: back wall, lining, the reading lamp
      P(x, y, w, h, '#141b28'); P(x + 3, y + 3, w - 6, h - 6, hot ? '#222c3e' : '#1d2636');
      P(x + w / 2 - 10, y + 6, 20, 3, rec ? '#ffd890' : '#4a4030');
      if (rec && ctx.createLinearGradient) { const gl = ctx.createLinearGradient(0, y + 8, 0, y + 60); gl.addColorStop(0, 'rgba(255,216,144,0.18)'); gl.addColorStop(1, 'rgba(255,216,144,0)'); ctx.fillStyle = gl; ctx.fillRect(x + 4, y + 8, w - 8, 52); }
      for (let k = y + 20; k < y + h - 10; k += 18) P(x + 4, k, w - 8, 1, '#262f42');
      /* HE SLEEPS ONLY IF HE STAYS (update189, jj: "drzemka powinna być tylko
         dla tych, którzy nie są w statku załadowani — ci, co są, nie śpią"):
         a man picked to fly is aboard already — his pod empty, his bag
         rolled up, ON BOARD across it; no face, no z. */
      const aboard = !!rec && _picked.has(rec.id);
      if (aboard) {
        ctx.fillStyle = '#3a4458'; ctx.beginPath(); ctx.roundRect(x + 16, y + h - 46, w - 32, 30, 10); ctx.fill();
        P(x + 16, y + h - 34, w - 32, 2, '#2a3242');
        T('ON BOARD', x + w / 2, y + h / 2 - 6, '#1aff8c', 10, 'center', true);
        T('his bunk waits', x + w / 2, y + h / 2 + 8, '#5a7a6a', 9, 'center');
        if (rec.virus) T('☣', x + 8, y + 24, '#7dff4a', 14, 'left', true);
      } else if (rec) {
        const col = (typeof crewColor === 'function') ? crewColor(rec) : '#4db8ff';
        // the bag, hung on its straps, zipped to the chin
        ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(x + 12, y + 54, w - 24, h - 66, 14); ctx.fill();
        P(x + 12, y + 58, 6, h - 74, 'rgba(255,255,255,0.18)'); P(x + w / 2, y + 60, 1, h - 82, 'rgba(0,0,0,0.35)');
        P(x + 10, y + 80, w - 20, 3, '#2a3242'); P(x + 10, y + h - 40, w - 20, 3, '#2a3242');
        // his face — bare, asleep
        const face = (typeof CrewArt !== 'undefined') ? CrewArt.portraitCanvas(rec, { bare: true, asleep: true }) : null;
        if (face) { ctx.save(); ctx.imageSmoothingEnabled = face.width > 48; ctx.drawImage(face, x + w / 2 - 30, y + 8, 60, 60); ctx.restore(); }
        if (rec.virus) T('☣', x + 8, y + 24, '#7dff4a', 14, 'left', true);
        const zp = (t * 0.6 + String(rec.name).length * 0.37) % 1;
        T('z', x + w - 18 + zp * 8, y + 22 - zp * 14, `rgba(200,220,255,${(0.9 - zp * 0.9).toFixed(2)})`, Math.round(10 + zp * 5), 'left', true);
      } else {
        ctx.fillStyle = '#3a4458'; ctx.beginPath(); ctx.roundRect(x + 16, y + 40, w - 32, h - 56, 12); ctx.fill();
        P(x + w / 2, y + 46, 1, h - 70, '#2a3242');
      }
      // the plate under the pod
      P(x, y + h, w, POD.PLATE, 'rgba(8,12,20,0.9)');
      if (rec) {
        const on = _picked.has(rec.id), hp = _crewHp(rec);
        T(_clip(ctx, rec.name, w - 22), x + 5, y + h + 15, on ? '#1aff8c' : '#e2ecf8', 11, 'left', true);
        if (on) T('✓', x + w - 5, y + h + 15, '#1aff8c', 11, 'right', true);
        P(x + 5, y + h + 21, w - 10, 3, '#1a2030');
        P(x + 5, y + h + 21, (w - 10) * Utils.clamp(hp.pct, 0, 1), 3, hp.pct > 0.6 ? '#1aff8c' : hp.pct > 0.3 ? '#ffb020' : '#ff5566');
        Renderer.drawSkillStrip?.(ctx, rec, x + 5, y + h + 30, w - 10);
        // what he carries, on his plate (update174)
        if (typeof CrewArms !== 'undefined' && CrewArms.def(rec.sidearm)) CrewArms.icon(ctx, rec.sidearm, x + w - 14, y + h + 36, 1);
        _zones.push({ x, y, w, h: p.h, act: 'bunk', arg: rec.id });
      } else T('free pod', x + 5, y + h + 15, '#8aa0ba', 10);
      if (sel) { ctx.strokeStyle = '#ffd700'; ctx.lineWidth = 2; ctx.strokeRect(x - 3, y - 3, w + 6, p.h + 6); }
    });
    if (R.scrollMax > 0) _scrollBar(ctx, A.x + A.w - 18, A.y + 40, A.h - 60, _crewScroll, R.visRows, R.rows, 'scrollCrew');

    // ── HIS FILE ──
    const C = R.card, rec = crew.find(c => c.id === _bunkSel);
    ctx.fillStyle = 'rgba(8,12,22,0.93)'; ctx.fillRect(C.x, C.y, C.w, C.h);
    ctx.strokeStyle = '#9fe4ff88'; ctx.lineWidth = 1; ctx.strokeRect(C.x + 0.5, C.y + 0.5, C.w - 1, C.h - 1);
    P(C.x, C.y, 3, C.h, '#9fe4ff');
    if (rec) {
      const on = _picked.has(rec.id);
      Renderer.drawCrewCard(ctx, rec, C.x + 14, C.y + 14, 'M', { w: C.w - 28, h: 64, on });
      T('SKILLS', C.x + 18, C.y + 102, '#4db8ff', 10, 'left', true);
      Object.keys(SKILL_DEFS).forEach((k, i) => {
        const lv = rec.skills?.[k]?.level ?? 0, col = SKILL_DEFS[k].color, x = C.x + 18 + (i % 2) * 170, y = C.y + 112 + Math.floor(i / 2) * 22;
        T(SKILL_DEFS[k].label, x, y + 9, lv ? col : '#4a5a74', 10);
        for (let l = 0; l < (typeof MAX_SKILL_LEVEL !== 'undefined' ? MAX_SKILL_LEVEL : 3); l++) P(x + 96 + l * 14, y, 11, 10, l < lv ? col : 'rgba(74,96,128,0.3)');
      });
      const pr = typeof crewPron === 'function' ? crewPron(rec) : { he: 'he', HIM: 'HIM' };   // her, when it is a her (update216)
      _btn(ctx, R.take.x, R.take.y, R.take.w, R.take.h, on ? '✓ FLIES THE NEXT CONTRACT' : `TAKE ${(pr.him ?? 'him').toUpperCase()} ALONG`,
           { act: 'crew', arg: rec.id, col: '#1aff8c', on, font: '12px Share Tech Mono, monospace',
             sub: on ? `click: ${pr.he} stays home` : (_crewHp(rec).pct > 0.3 ? 'onto the deck in the loadout' : `${pr.he} is hurt — but ${pr.he} will go`) });
      _btn(ctx, R.rename.x, R.rename.y, R.rename.w, R.rename.h, 'RENAME', { act: 'rename', arg: rec.id, col: '#4db8ff', font: '11px Share Tech Mono, monospace' });
      _drawArmBlock(ctx, R, rec, T);
    } else T('Nobody to show.', C.x + 18, C.y + 40, '#9db1c8', 11);
    const fee = Base.recruitPrice(), room = crew.length < cap, canHire = room && Base.cc() >= fee;
    _btn(ctx, R.hire.x, R.hire.y, R.hire.w, R.hire.h, `HIRE A RECRUIT — ${fee} CC`,
         { act: canHire ? 'hire' : null, enabled: canHire, col: '#1aff8c', font: '12px Share Tech Mono, monospace',
           sub: !room ? 'no free pod — the sergeant builds more' : 'a green hand for a free pod' });
  }


  // ── Tab: MESS (update43) ────────────────────────────────

  /* ══ THE BARRACKS, REBUILT (update335 — v40_barracks.png) ══════════════════
     The same places and clicks as before (`barracksRects`), dressed in the kit: the pods on a panel of dark glass only as
     tall as its rows (the room below shows), each pod a card — his face, ON BOARD or STAYS HOME, his name on the plate with
     his HP under it; the file a glass panel of its own — his card, the skills each with its picture, the kit's buttons. */
  /** The pods of the v59 wall (update362): a man asleep (or awake, ON BOARD) in his capsule, his plate on its foot;
   *  a free pod as painted, its name faint; a pod not built yet dark, the first of them with the sergeant's price. */
  function _drawPods59(ctx, R, crew, cap, acc, T, P) {
    const K = UIKit, A = R.area, t = _blink;
    K.titlePlate(ctx, A.x + 14, A.y + 4, 'SLEEPING PODS', { icon: 'pod', accent: acc, count: `${crew.length}/${cap}`, size: 14 });
    _hint59(ctx, 'click a pod: the file · double-click: flies / stays home', A.x + A.w - 14, A.y + 22);
    if (!crew.length) T('Nobody in the pods — you will launch with fresh recruits.', A.x + 24, A.y + A.h - 10, '#ffd700', 12);
    const ghosts = R.pods.filter(p => p.kind === 'ghost');
    for (let k = R.pods.length; k < SLOTS59.pods.length; k++) {   // the capsules past the next build: shut and dark
      const r = _s59(SLOTS59.pods[k]);
      ctx.fillStyle = 'rgba(2,4,8,0.8)'; ctx.fillRect(r.x, r.y, r.w, r.h);
      K.icon(ctx, 'padlock', r.x + r.w / 2, r.y + r.h / 2, 18, '#4a5568');
    }
    R.pods.forEach(p => {
      const { x, y, w, h } = p;
      const rec = p.kind === 'man' ? crew[p.i] : null;
      const sel = !!rec && rec.id === _bunkSel, hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, x, y, w, h);
      if (p.kind === 'ghost') {
        ctx.fillStyle = 'rgba(2,4,8,0.72)'; ctx.fillRect(x, y, w, h);
        ctx.setLineDash([6, 4]); ctx.strokeStyle = '#ffb020aa'; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); ctx.setLineDash([]);
        if (p === ghosts[0]) {
          const o = upgradeOffer('barracks'), cx = x + w / 2;
          if (o?.can) _zones.push({ x, y, w, h, act: 'upgradeAsk', arg: 'barracks' });   // + on the pod buys it (update365)
          K.icon(ctx, 'plus', cx, y + 70, 24, '#ffb020');
          T('+2 PODS', cx, y + 104, '#ffb020', 14, 'center', true);
          if (o) { K.icon(ctx, 'money', cx - 26, y + 120, 13, '#ffd27a'); T(`${o.cost} CC`, cx - 16, y + 124, '#ffd27a', 12); }
          T('the sergeant', cx, y + 142, '#a8946a', 10, 'center');
        }
        return;
      }
      if (sel || (hot && rec)) {                              // the picked pod lit along its rim
        ctx.save(); ctx.shadowColor = sel ? '#ffd700' : acc; ctx.shadowBlur = 10; ctx.strokeStyle = sel ? '#ffd700' : acc; ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, w - 2, h - 2); ctx.restore();
      }
      const plateH = 46, py = y + h - plateH - 4;
      if (rec) {
        const aboard = _picked.has(rec.id);
        const face = (typeof CrewArt !== 'undefined') ? CrewArt.portraitCanvas(rec, { bare: true, asleep: !aboard }) : null;
        const fs = 64, fx = x + w / 2 - fs / 2, fy = y + 46;      // in the middle of the bunk (update365, jj: „obniż twarze”)
        P(fx - 2, fy - 2, fs + 4, fs + 4, 'rgba(6,10,18,0.75)');
        if (face) { ctx.save(); ctx.imageSmoothingEnabled = face.width > 48; ctx.drawImage(face, fx, fy, fs, fs); ctx.restore(); }
        ctx.strokeStyle = aboard ? '#1aff8c88' : '#3a4a64'; ctx.lineWidth = 1; ctx.strokeRect(fx - 1.5, fy - 1.5, fs + 3, fs + 3);
        T(aboard ? 'ON BOARD' : 'STAYS HOME', x + w / 2, fy + fs + 16, aboard ? '#1aff8c' : '#7ad0ff', 11, 'center', true);
        if (!aboard) {
          const zp = (t * 0.6 + String(rec.name).length * 0.37) % 1;
          T('z', x + w - 26 + zp * 8, fy + 8 - zp * 14, `rgba(200,220,255,${(0.9 - zp * 0.9).toFixed(2)})`, Math.round(10 + zp * 5), 'left', true);
        }
        if (rec.virus) T('☣', x + 10, y + 24, '#7dff4a', 14, 'left', true);
        P(x + 4, py, w - 8, plateH, 'rgba(6,10,18,0.88)'); P(x + 4, py, w - 8, 1, K.STEEL.mid);
        const hp = _crewHp(rec);
        T(_clip(ctx, rec.name, w - 30), x + 10, py + 15, aboard ? '#1aff8c' : '#e2ecf8', 12, 'left', true);
        if (aboard) K.icon(ctx, 'check', x + w - 17, py + 10, 12, '#1aff8c');
        K.bar(ctx, x + 10, py + 20, w - 20, 7, hp.lit, { col: hp.col, segments: hp.n });
        Renderer.drawSkillStrip?.(ctx, rec, x + 10, py + 33, w - 36);
        if (typeof CrewArms !== 'undefined' && CrewArms.def(rec.sidearm)) CrewArms.icon(ctx, rec.sidearm, x + w - 18, py + 36, 1);
        _zones.push({ x, y, w, h, act: 'bunk', arg: rec.id });
      } else {
        P(x + 4, py + plateH - 20, w - 8, 18, 'rgba(6,10,18,0.6)');
        T('free pod', x + w / 2, py + plateH - 7, '#9db1c8', 11, 'center');
      }
    });
  }
  function _drawCrewKit(ctx, b) {
    _clampScroll();
    const R = barracksRects(), crew = b.barracks ?? [], cap = Base.barracksCap(), acc = KIT_ACC.CREW, K = UIKit;
    const T = (s, x, y, col, size, al = 'left', bold = false) => K.text(ctx, s, x, y, { size, col, align: al, bold });
    const P = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    if (!crew.some(c => c.id === _bunkSel)) _bunkSel = crew[0]?.id ?? null;
    const A = R.area;
    if (R.v59) _drawPods59(ctx, R, crew, cap, acc, T, P);
    else {
    /* the pods' panel: as tall as the rows it shows */
    const low = R.modules.length ? Math.max(...R.modules.map(M => M.y + M.h)) : A.y + 120;
    const pTop = A.y + 12, pBot = Math.min(A.y + A.h, low + (crew.length ? 14 : 44));
    K.panel(ctx, A.x, pTop, A.w, pBot - pTop, { title: 'SLEEPING PODS', count: `${crew.length}/${cap}`, icon: 'bed', accent: acc, titleSize: 14 });
    T('click a pod: the file · double-click: flies / stays home', A.x + A.w - 14, pTop + 16, '#9db1c8', 10, 'right');
    if (!crew.length) T('Nobody in the pods — you will launch with fresh recruits.', A.x + 18, pBot - 16, '#ffd700', 12);
    const t = _blink;
    R.modules.forEach(M => {
      if (!M.built) return;
      ctx.fillStyle = 'rgba(4,8,14,0.5)'; ctx.beginPath(); ctx.roundRect(M.x, M.y, M.w, M.h, 4); ctx.fill();
      ctx.strokeStyle = K.STEEL.mid; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(M.x + 0.5, M.y + 0.5, M.w - 1, M.h - 1, 4); ctx.stroke();
      T(`MODULE ${M.module + 1}`, M.x + M.w - 4, M.y - 3, '#9db1c8', 9, 'right', true);   // on the right: the title plate is on the left
    });
    const ghosts = R.pods.filter(p => p.kind === 'ghost');
    if (ghosts.length) {
      const g0 = ghosts[0], o = upgradeOffer('barracks');
      ghosts.forEach(g => { ctx.setLineDash([6, 4]); ctx.strokeStyle = '#ffb020aa'; ctx.lineWidth = 1.5; ctx.strokeRect(g.x + 0.5, g.y + 0.5, g.w - 1, g.h - 1); ctx.setLineDash([]); });
      const cx = g0.x + g0.w / 2;
      K.icon(ctx, 'plus', cx, g0.y + 62, 22, '#ffb020');
      T('+2 PODS', cx, g0.y + 96, '#ffb020', 14, 'center', true);
      if (o) { K.icon(ctx, 'money', cx - 24, g0.y + 112, 12, '#ffd27a'); T(`${o.cost} CC`, cx - 14, g0.y + 116, '#ffd27a', 11); }
      T('the sergeant', cx, g0.y + 134, '#8a7a50', 10, 'center');
    }
    R.pods.forEach(p => {
      if (p.kind === 'ghost') return;
      const rec = p.kind === 'man' ? crew[p.i] : null, x = p.x, y = p.y, w = p.w, h = POD.H;
      const sel = !!rec && rec.id === _bunkSel, hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, x, y, w, p.h);
      K.card(ctx, x, y, w, p.h, { accent: acc, sel, hot: hot && !!rec });
      // the reading lamp, and its light
      P(x + w / 2 - 12, y + 6, 24, 3, rec ? '#ffd890' : '#4a4030');
      if (rec && ctx.createLinearGradient) { const gl = ctx.createLinearGradient(0, y + 8, 0, y + 70); gl.addColorStop(0, 'rgba(255,216,144,0.16)'); gl.addColorStop(1, 'rgba(255,216,144,0)'); ctx.fillStyle = gl; ctx.fillRect(x + 4, y + 9, w - 8, 60); }
      const aboard = !!rec && _picked.has(rec?.id);   // awake when he flies
      if (rec) {
        /* HE SLEEPS ONLY IF HE STAYS (update189): aboard — awake, ON BOARD; at home — asleep in the pod */
        P(x + w / 2 - 34, y + 16, 68, 68, '#0a0f18');
        ctx.strokeStyle = aboard ? '#1aff8c66' : '#3a4a64'; ctx.lineWidth = 1; ctx.strokeRect(x + w / 2 - 33.5, y + 16.5, 67, 67);
        const face = (typeof CrewArt !== 'undefined') ? CrewArt.portraitCanvas(rec, { bare: true, asleep: !aboard }) : null;
        if (face) { ctx.save(); ctx.imageSmoothingEnabled = face.width > 48; ctx.drawImage(face, x + w / 2 - 32, y + 18, 64, 64); ctx.restore(); }
        if (aboard) {
          T('ON BOARD', x + w / 2, y + 108, '#1aff8c', 12, 'center', true);
          T(`${typeof crewPron === 'function' ? crewPron(rec).his : 'his'} bunk waits`, x + w / 2, y + 124, '#6a8a7a', 10, 'center');   // her bunk, for a her
        } else {
          T('STAYS HOME', x + w / 2, y + 108, '#7ad0ff', 12, 'center', true);
          T('asleep in the pod', x + w / 2, y + 124, '#8aa0ba', 10, 'center');
          const zp = (t * 0.6 + String(rec.name).length * 0.37) % 1;
          T('z', x + w - 18 + zp * 8, y + 30 - zp * 14, `rgba(200,220,255,${(0.9 - zp * 0.9).toFixed(2)})`, Math.round(10 + zp * 5), 'left', true);
        }
        if (rec.virus) T('☣', x + 8, y + 28, '#7dff4a', 14, 'left', true);
      } else {
        // a free pod: its closed door
        ctx.fillStyle = '#243046'; ctx.beginPath(); ctx.roundRect(x + 18, y + 26, w - 36, h - 44, 12); ctx.fill();
        ctx.strokeStyle = '#3a4a64'; ctx.lineWidth = 1; ctx.stroke();
        P(x + w / 2, y + 32, 1, h - 56, '#141c2a');
      }
      // the name plate under the pod
      P(x + 3, y + h, w - 6, POD.PLATE - 3, 'rgba(6,10,18,0.85)');
      P(x + 3, y + h, w - 6, 1, K.STEEL.mid);
      if (rec) {
        const on = _picked.has(rec.id), hp = _crewHp(rec);
        T(_clip(ctx, rec.name, w - 26), x + 8, y + h + 16, on ? '#1aff8c' : '#e2ecf8', 12, 'left', true);
        if (on) K.icon(ctx, 'check', x + w - 13, y + h + 11, 12, '#1aff8c');
        K.bar(ctx, x + 7, y + h + 21, w - 14, 7, hp.lit, { col: hp.col, segments: hp.n });
        Renderer.drawSkillStrip?.(ctx, rec, x + 7, y + h + 36, w - 30);
        if (typeof CrewArms !== 'undefined' && CrewArms.def(rec.sidearm)) CrewArms.icon(ctx, rec.sidearm, x + w - 14, y + h + 38, 1);
        _zones.push({ x, y, w, h: p.h, act: 'bunk', arg: rec.id });   // the pod is the button
      } else T('free pod', x + w / 2, y + h + 20, '#8aa0ba', 11, 'center');
    });
    }
    if (R.scrollMax > 0) _scrollBar(ctx, A.x + A.w - 18, A.y + 40, A.h - 60, _crewScroll, R.visRows, R.rows, 'scrollCrew');

    // ── HIS FILE: a glass panel of its own ──
    const C = R.card, rec = crew.find(c => c.id === _bunkSel);
    let tip = null;
    K.panel(ctx, C.x, C.y + 16, C.w, C.h - 16 - _foot(), { accent: acc, glass: 0.86 });
    if (rec) {
      const on = _picked.has(rec.id);
      Renderer.drawCrewCard(ctx, rec, C.x + 14, C.y + 26, 'M', { w: C.w - 28, h: 64, on });
      K.icon(ctx, 'skills', C.x + 24, C.y + 112, 14, '#4db8ff');
      T('SKILLS', C.x + 36, C.y + 117, '#4db8ff', 12, 'left', true);
      /* what the star means, on the same line (update392) */
      if (Renderer.SPEC?.on) {
        const some = Object.keys(SKILL_DEFS).some(k => Renderer.isMaxed(rec.skills?.[k]?.level));
        T(some ? 'SPECIALIST — a full skill' : 'three squares make a specialist', C.x + C.w - 20, C.y + 117, some ? Renderer.SPEC.gold : '#7a8aa4', 10, 'right');
        const tw = ctx.measureText?.(some ? 'SPECIALIST — a full skill' : 'three squares make a specialist')?.width ?? 130;
        Renderer.drawSpecStar(ctx, C.x + C.w - 20 - tw - 17, C.y + 106, 13, { glow: some });
      }
      const maxL = typeof MAX_SKILL_LEVEL !== 'undefined' ? MAX_SKILL_LEVEL : 3;
      Object.keys(SKILL_DEFS).forEach((k, i) => {
        const lv = rec.skills?.[k]?.level ?? 0, col = SKILL_DEFS[k].color, x = C.x + 18 + (i % 2) * 172, y = C.y + 126 + Math.floor(i / 2) * 22;
        if (Utils.pointInRect(Input.mouse.x, Input.mouse.y, x - 3, y - 4, 162, 21)) tip = { k, lv };   // what it is good for (update392)
        K.icon(ctx, SKILL_ICON[k] ?? 'skills', x + 7, y + 6, 13, lv ? col : '#5a6a84');
        const top = !!Renderer.isMaxed?.(lv);
        if (top) P(x - 3, y - 3, 162, 18, 'rgba(255,210,74,0.10)');       // a specialist's row, a little lit
        T(SKILL_DEFS[k].label, x + 18, y + 10, lv ? col : '#7a8aa4', 11);
        if (top) { Renderer.drawSpecStar(ctx, x + 91, y - 1, 15); Renderer.drawSpecRing(ctx, x + 110, y - 1, 43, 14); }
        for (let l = 0; l < maxL; l++) P(x + 112 + l * 14, y + 1, 11, 10, l < lv ? col : 'rgba(74,96,128,0.35)');
      });
      const pr = typeof crewPron === 'function' ? crewPron(rec) : { he: 'he', HIM: 'HIM' };   // her, when it is a her (update216)
      _btn(ctx, R.take.x, R.take.y, R.take.w, R.take.h, on ? 'FLIES THE NEXT CONTRACT' : `TAKE ${(pr.him ?? 'him').toUpperCase()} ALONG`,
           { act: 'crew', arg: rec.id, col: '#4db8ff', onCol: '#7ad0ff', on, icon: on ? 'check' : 'arrow', font: '12px Share Tech Mono, monospace',
             sub: on ? `click: ${pr.he} stays home` : (_crewHp(rec).pct > 0.3 ? 'onto the deck in the loadout' : `${pr.he} is hurt — but ${pr.he} will go`) });
      _btn(ctx, R.rename.x, R.rename.y, R.rename.w, R.rename.h, 'RENAME', { act: 'rename', arg: rec.id, col: '#9fb4cc', icon: 'pencil', font: '11px Share Tech Mono, monospace' });
      _drawArmBlock(ctx, R, rec, T);   // his sidearm, as before
    } else if (_tidy()) {
      _emptyNote(ctx, C, C.y + 62, 'b_barracks', 'NOBODY IN THE PODS',
        [['crew', `Hire a recruit: ${Base.recruitPrice()} CC, a green hand who learns on the job.`], ['launch', 'Or fly with nobody picked: green hands sign on at LAUNCH.'],
         ['spec', 'Whoever comes home sleeps here and keeps every skill.']], acc);
    } else T('Nobody to show.', C.x + 18, C.y + 50, '#9db1c8', 12);
    const fee = Base.recruitPrice(), room = crew.length < cap, canHire = room && Base.cc() >= fee;
    _btn(ctx, R.hire.x, R.hire.y, R.hire.w, R.hire.h, `HIRE A RECRUIT — ${fee} CC`,
         { act: canHire ? 'hire' : null, enabled: canHire, col: '#1aff8c', main: true, icon: 'crew', font: '12px Share Tech Mono, monospace',
           sub: !room ? 'no free pod — the sergeant builds more' : 'a green hand for a free pod' });
    if (tip) _tipBox(ctx, Input.mouse.x, Input.mouse.y, _skillTipLines(tip.k, tip.lv), SKILL_DEFS[tip.k].color);
  }


  /**
   * THE COMMANDER'S MESS.
   *
   * Left: the berths and who sits in them. Right: everyone in the
   * barracks who has mastered a skill and could take the chair.
   *
   * Promotion is deliberately loud. The man does not come back — he
   * leaves the bunk for good and his mastered skills leave with him —
   * so the card says exactly what the base is losing before the button
   * is pressed. A cost you only discover afterwards is a trap.
   */
  /* ── THE MESS: THE COMMANDERS' OFFICE AND THE PEN (update156) ────────
   *
   * jj (21.10): "kapitan powinien być za biurkiem, nie stać na biurku; biurko
   * bardziej futurystyczne, tak aby wyglądało na office na księżycu — duże okno
   * z tyłu i ruch gwiazd, czasem spadnie kometa, mała przeleci mikro"; the pen:
   * "coś dla kota". One desk for each chair (`messCap`), the commander seated
   * behind it (the desk hides him from the waist down), the window the whole
   * back wall — the stars drift, the ruined Earth hangs there, a comet now and
   * then, a micrometeor in between. Under it the pen: a basket, a bowl and a
   * post for each place (`petCap`), the cat in the basket. The candidates for
   * the chair on the right. `messRects()` is the one geometry.
   */
  function messRects() {
    const cap = Base.messCap?.() ?? 1, pens = Base.petCap?.() ?? 2;
    const office = { x: 16, y: 62, w: 870, h: 320 }, pen = { x: 16, y: 390, w: 870, h: 202 };
    const card = { x: 894, y: 62, w: 370, h: 530 };
    const window_ = { x: office.x + 8, y: office.y + 30, w: office.w - 16, h: 150 };
    const n = cap + 1, DW = Math.min(200, Math.floor((office.w - 30 - (n - 1) * 14) / n));
    const desks = Array.from({ length: n }, (_, i) => ({ i, x: office.x + 16 + i * (DW + 14), y: office.y + 96, w: DW, h: 214, ghost: i >= cap }));
    const m = pens + 1, BW = Math.min(150, Math.floor((pen.w - 250 - (m - 1) * 12) / m));
    const baskets = Array.from({ length: m }, (_, i) => ({ i, x: pen.x + 16 + i * (BW + 12), y: pen.y + 34, w: BW, h: 156, ghost: i >= pens }));
    if (_v59on('mess')) {
      /* THE MESS OF THE PAINTING (update362): five chairs at the window, five baskets on the café floor; Mei's counter
         and ADOPT along the foot under the baskets */
      const chairs = SLOTS59.chairs.slice(0, 5).map((s, i) => ({ i, ..._s59(s), ghost: i >= cap, shut: i > cap, v59: true }));
      const bks = SLOTS59.baskets.slice(0, 5).map((s, i) => ({ i, ..._s59(s), ghost: i >= pens, shut: i > pens, v59: true }));
      return { office, pen, card, window: null, desks: chairs, baskets: bks, v59: true,
               cafe: { x: 150, y: 520, w: 440, h: 68 }, adopt: { x: 606, y: 526, w: 266, h: 40 } };
    }
    return { office, pen, card, window: window_, desks, baskets,
             adopt: { x: pen.x + pen.w - 214, y: pen.y + pen.h - 48, w: 200, h: 36 },
             cafe: { x: pen.x + pen.w - 214, y: pen.y + 34, w: 200, h: 112 } };    // Mei's counter (update296)
  }

  /** A commander standing by his chair (the layered man when loaded, else the pixel man), feet at `feetY`. */
  function _drawCommanderFigure(ctx, c, cx, feetY, sc, t) {
    if (typeof CrewArt === 'undefined') return;
    const col = (typeof crewColor === 'function') ? crewColor(c) : '#ffd060';
    const L = (typeof CrewLayers !== 'undefined' && CrewLayers.ready?.()) ? CrewLayers.frames(CrewArt.seedOf(c), c.race ?? null, col, 'idle') : null;
    if (L && L.list.length) {
      const img = L.list[Math.floor(t * 2) % L.list.length], F0 = CrewLayers.FRAME;
      ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(img, cx - F0.ax * sc, feetY - F0.ay * sc, F0.w * sc, F0.h * sc); ctx.restore();
    } else {
      const fr = CrewArt.frames(CrewArt.seedOf(c), c.race ?? null, col, 'idle'), img = fr[Math.floor(t * 2) % Math.max(1, fr.length)], F1 = CrewArt.FRAME;
      if (img) { ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(img, cx - F1.ax * sc, feetY - F1.ay * sc, img.width * sc, img.height * sc); ctx.restore(); }
    }
  }
  /** The v59 mess (update362): the commanders by their chairs, the cats in their baskets, Mei's counter and ADOPT. */
  function _drawMess59(ctx, R, crews, cap, pets, pens, T, F, t) {
    const K = UIKit, acc = KIT_ACC.MESS;
    K.titlePlate(ctx, R.office.x + 14, R.office.y + 4, "THE COMMANDERS' OFFICE", { icon: 'commander', accent: acc, count: `${crews.length}/${cap}`, size: 13 });
    _hint59(ctx, 'one flies a contract; lost with the ship · click a commander: the file', R.office.x + R.office.w - 14, R.office.y + 22);
    const shut = (r) => { ctx.fillStyle = 'rgba(2,4,8,0.78)'; ctx.fillRect(r.x, r.y, r.w, r.h); K.icon(ctx, 'padlock', r.x + r.w / 2, r.y + r.h / 2, 16, '#4a5568'); };
    const ghostAt = (r, label, off) => {
      if (_tidy() && !upgradeOffer(off)) return shut(r);         // nothing more to build here (update392): it still said +1, with no price
      ctx.fillStyle = 'rgba(2,4,8,0.62)'; ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.setLineDash([5, 4]); ctx.strokeStyle = '#ffb020aa'; ctx.lineWidth = 1.5; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1); ctx.setLineDash([]);
      const cx = r.x + r.w / 2, o = upgradeOffer(off);
      if (o?.can) _zones.push({ x: r.x, y: r.y, w: r.w, h: r.h, act: 'upgradeAsk', arg: off });   // + on the chair / basket buys it (update365)
      K.icon(ctx, 'plus', cx, r.y + r.h / 2 - 14, 18, '#ffb020');
      T(label, cx, r.y + r.h / 2 + 8, '#ffb020', 11, 'center', true);
      if (o) T(`${o.cost} CC`, cx, r.y + r.h / 2 + 22, '#ffd27a', 10, 'center');
    };
    R.desks.forEach(D => {
      const { x, y, w, h } = D, c = crews[D.i];
      if (D.shut) return shut(D);
      if (D.ghost) return ghostAt(D, _tidy() ? '+1 CHAIR' : '+1 DESK', 'mess');
      const py = y + h + 4;                                   // his plate on the desk under the chair
      if (!c) {
        F(x + 4, py, w - 8, 30, 'rgba(6,8,12,0.8)');
        T('empty chair', x + w / 2, py + 12, '#9fb4cc', 10, 'center');
        T((typeof Story !== 'undefined' && Story.captainHeld?.()) ? `end of ACT ${_capRoman()}` : 'promote a veteran →', x + w / 2, py + 25, '#7a8aa0', 9, 'center');
        return;
      }
      if (!c.away) _drawCommanderFigure(ctx, c, x + w / 2, y + h - 8, 3.4, t);
      F(x + 2, py, w - 4, 76, 'rgba(6,8,12,0.86)'); F(x + 2, py, w - 4, 1, acc + '99');
      T(_clip(ctx, `★ ${c.name}`, w - 24), x + w / 2, py + 13, '#ffe9a8', 11, 'center', true);
      const lvl = c.level ?? 1;
      T(c.away ? 'ON CONTRACT' : `CMDR ${lvl} · ${typeof rankName === 'function' ? rankName(lvl) : ''}`, x + w / 2, py + 25, c.away ? '#ff7c20' : '#9fb4d0', 8, 'center');
      if (typeof Commander !== 'undefined' && Commander.xpToNext) {
        const need = Commander.xpToNext(c) || 1, maxL = Commander.MAX_LEVEL ?? 24;
        const frac = lvl >= maxL ? 1 : Utils.clamp((c.xp || 0) / need, 0, 1);
        F(x + 10, py + 29, w - 20, 3, '#1a1405'); F(x + 10, py + 29, (w - 20) * frac, 3, '#ffd060');
      }
      const _other = !c.away && Base.chairRefusal?.(c);
      if (_other) T('NOT OF YOUR HOUSE', x + w / 2, py + 48, '#ff7c60', 9, 'center', true);
      if (!_other && !c.away) {
        const picked = _commanderId === c.id;
        _btn(ctx, x + 6, py + 35, w - 12, 20, picked ? 'FLYING' : 'FLY HIM', { act: 'pickCommander', arg: c.id, on: picked, col: '#1aff8c', icon: picked ? 'check' : 'launch', font: '10px Share Tech Mono, monospace' });
        const owed = (typeof Commander !== 'undefined') ? Commander.pointsOwed(c) : 0, hw = Math.floor((w - 16) / 2);
        _btn(ctx, x + 6, py + 57, hw, 17, 'KIT', { act: 'cpu', arg: c.id, col: '#b8c4d4', icon: false, font: '9px Share Tech Mono, monospace' });
        _btn(ctx, x + 10 + hw, py + 57, hw, 17, owed > 0 ? `UP (${owed})` : 'PATH', { act: 'levelUp', arg: c.id, col: owed > 0 ? '#ffd700' : '#ffd27a', icon: false, font: '9px Share Tech Mono, monospace' });
      }
      _zones.push({ x, y, w, h, act: 'dossier', arg: c.id });
    });
    // ── THE PEN: the cats in their baskets ──
    K.titlePlate(ctx, R.office.x + 4, R.baskets[0].y + 6, 'THE PEN', { icon: 'cat', accent: acc, count: `${pets.length}/${pens}`, size: 11 });   // left, over the café's floor
    R.baskets.forEach(B => {
      const { x, y, w, h } = B, p = pets[B.i];
      if (B.shut) return shut(B);
      if (B.ghost) return ghostAt(B, '+1 PEN', 'pets');
      if (!p) { ctx.fillStyle = 'rgba(6,9,15,0.72)'; ctx.fillRect(x + w / 2 - 38, y + h + 3, 76, 13); T('empty basket', x + w / 2, y + h + 13, '#b8c8dc', 9, 'center'); return; }
      const picked = _petId === p.id;
      try {                                                   // curled in its basket, twice its deck size
        const a = Animation.catAnim('idle', p.color ?? '#3a3a42'); a.update?.(t % 2);
        ctx.save(); ctx.translate(x + w / 2, y + h * 0.5); ctx.scale(3.2, 3.2); a.draw(ctx, 0, 0, 40, 40); ctx.restore();   // update365 (jj: „duży wygląda słabo, wyżej w koszyku”)
      } catch (e) { /* a picture only */ }
      F(x, y + h + 2, w, 26, 'rgba(6,8,12,0.82)');
      T(_clip(ctx, p.name ?? 'cat', w - 8), x + w / 2, y + h + 13, picked ? '#1aff8c' : '#e2ecf8', 10, 'center', true);
      const hun = Utils.clamp((p.hunger ?? 100) / 100, 0, 1);
      F(x + 8, y + h + 19, w - 16, 4, '#0a1018'); F(x + 8, y + h + 19, (w - 16) * hun, 4, hun > 0.4 ? '#1aff8c' : hun > 0.12 ? '#ffb020' : '#ff2d44');
      if (picked) { ctx.strokeStyle = '#1aff8c'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h + 27); }
      _zones.push({ x, y, w, h: h + 28, act: 'pickPet', arg: p.id });
    });
    // ── ADOPT, and MEI'S COUNTER along the foot ──
    const catPrice = Base.PRICE?.cat ?? 60, canCat = pets.length < pens && Base.cc() >= catPrice;
    _btn(ctx, R.adopt.x, R.adopt.y, R.adopt.w, R.adopt.h, `ADOPT A CAT — ${catPrice} CC`,
         { act: canCat ? 'adoptCat' : null, enabled: canCat, col: '#ffc861', icon: 'cat', sub: pets.length >= pens ? 'every basket taken' : 'the station keeps cats' });
    const Cf = R.cafe, L = (typeof Lore !== 'undefined') ? Lore : null;
    ctx.fillStyle = 'rgba(14,8,20,0.92)'; ctx.fillRect(Cf.x, Cf.y, Cf.w, Cf.h);
    ctx.strokeStyle = '#ff9ad866'; ctx.lineWidth = 1; ctx.strokeRect(Cf.x + 0.5, Cf.y + 0.5, Cf.w - 1, Cf.h - 1);
    F(Cf.x, Cf.y, 3, Cf.h, '#ff9ad8');
    K.icon(ctx, 'coffee', Cf.x + 16, Cf.y + 12, 14, '#ff9ad8');
    T('MOON DUST CAF\u00C9', Cf.x + 28, Cf.y + 16, '#ff9ad8', 10, 'left', true);
    T('Mei', Cf.x + Cf.w - 10, Cf.y + 16, '#9a80b0', 10, 'right');
    const asked = !!Base.meiAsked?.(), price = Base.MEI_PRICE ?? 60;
    const said = asked ? (Base.get().meiAsk?.said ?? '') : String(L?.MEI_ASK?.idle ?? '').replace('{price}', price);
    ctx.font = '9px Share Tech Mono, monospace';
    T(_clip(ctx, `\u201C${said}\u201D`, Cf.w - 20), Cf.x + 10, Cf.y + 30, asked ? '#ffd8f0' : '#c8b8d8', 9);
    const why = Base.meiAskBlock?.() ?? null, bw = Math.floor((Cf.w - 26) / 2);
    _btn(ctx, Cf.x + 10, Cf.y + 40, bw, 22, why ? why : `A WORD WITH MEI \u2014 ${price} CC`,
         { act: why ? null : 'askMei', enabled: !why, col: '#ff9ad8', icon: 'coffee', font: '10px Share Tech Mono, monospace' });
    const ids = Base.chronicleIds?.() ?? [], fresh = Base.unreadPages?.().length ?? 0;
    const all = (L?.chronicleStages?.(ids) ?? []).filter(s => s.open).reduce((n, s) => n + s.of, 0) || (L?.PAGES?.length ?? 0);
    _btn(ctx, Cf.x + 16 + bw, Cf.y + 40, bw, 22, `THE CHRONICLE ${ids.length}/${all}${fresh ? ` \u00B7 ${fresh} NEW` : ''}`,
         { act: 'chronicle', col: '#d8c4ff', icon: 'chronicle', font: '10px Share Tech Mono, monospace' });
  }

  /** The window onto the sky over the moon: drifting stars, the ruined Earth, a comet now and then. */
  function _messWindow(ctx, W, t) {
    ctx.save(); ctx.beginPath(); ctx.rect(W.x, W.y, W.w, W.h); ctx.clip();
    const sky = ctx.createLinearGradient ? ctx.createLinearGradient(0, W.y, 0, W.y + W.h) : null;
    if (sky) { sky.addColorStop(0, '#02030a'); sky.addColorStop(1, '#0b1028'); }
    ctx.fillStyle = sky || '#05070f'; ctx.fillRect(W.x, W.y, W.w, W.h);
    for (let i = 0; i < 220; i++) {
      const sp = 4 + (i % 3) * 5, x = W.x + ((i * 137.7 - t * sp) % W.w + W.w) % W.w, y = W.y + (i * 59.3) % (W.h - 26);
      ctx.fillStyle = i % 5 === 0 ? '#ffffff' : i % 2 ? '#8a9ac8' : '#46507a';
      ctx.fillRect(Math.round(x), Math.round(y), i % 11 === 0 ? 2 : 1, i % 11 === 0 ? 2 : 1);
    }
    if (typeof TownView !== 'undefined' && TownView.ruinedEarth) {          // the one Earth (update153)
      let sd = 77; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      TownView.ruinedEarth(ctx, W.x + 120, W.y + 50, 30, rnd);
    }
    const cp = (t % 8) / 8;                                                 // a comet every eight seconds
    if (cp < 0.35) {
      const k = cp / 0.35, cx = W.x + W.w * (1.1 - k * 1.3), cy = W.y + 18 + k * 64;
      const tail = ctx.createLinearGradient ? ctx.createLinearGradient(cx, cy, cx + 120, cy - 40) : null;
      if (tail) { tail.addColorStop(0, 'rgba(200,235,255,0.9)'); tail.addColorStop(1, 'rgba(120,180,255,0)'); }
      ctx.strokeStyle = tail || 'rgba(200,235,255,0.6)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + 120, cy - 40); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - 2, cy - 2, 4, 4);
    }
    const mp = ((t + 3.3) % 3) / 3;                                          // a micrometeor in between
    if (mp < 0.12) {
      const k = mp / 0.12, x = W.x + 300 + k * 160, y = W.y + 10 + k * 60;
      ctx.strokeStyle = 'rgba(255,240,200,0.8)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 14, y - 5); ctx.stroke();
    }
    const nl = (typeof Base !== 'undefined' && Base.nightLevel) ? Base.nightLevel() : 0;   // in earthshine at night (update294)
    ctx.fillStyle = nl > 0.5 ? '#262a3a' : nl > 0 ? '#3a3d4a' : '#4b4d57'; ctx.beginPath(); ctx.moveTo(W.x, W.y + W.h);          // the moon at the foot of the glass
    for (let x = 0; x <= W.w; x += 8) ctx.lineTo(W.x + x, W.y + W.h - 20 + Math.sin(x * 0.02) * 5 + Math.sin(x * 0.07) * 2);
    ctx.lineTo(W.x + W.w, W.y + W.h); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#5a6478'; ctx.lineWidth = 3; ctx.strokeRect(W.x + 1.5, W.y + 1.5, W.w - 3, W.h - 3);
    for (let x = W.x + 170; x < W.x + W.w - 20; x += 170) { ctx.fillStyle = '#3a4252'; ctx.fillRect(x - 3, W.y, 6, W.h); ctx.fillStyle = '#6a7690'; ctx.fillRect(x - 1, W.y, 1, W.h); }
    ctx.fillStyle = '#2a3242'; ctx.fillRect(W.x, W.y + W.h, W.w, 6);
  }

  function _drawMess(ctx, px, py, pw, ph, b) {
    const R = messRects(), t = _blink;
    const cap = Base.messCap?.() ?? 1, crews = Base.commanders?.() ?? [], pets = Base.pets?.() ?? [], pens = Base.petCap?.() ?? 2;
    const T = (s, x, y, col, size, al = 'left', bold = false) => { ctx.font = `${bold ? 'bold ' : ''}${size}px Share Tech Mono, monospace`; ctx.fillStyle = col; ctx.textAlign = al; ctx.fillText(s, x, y); };
    const F = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const dashed = (r, col) => { ctx.setLineDash([5, 4]); ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1); ctx.setLineDash([]); };
    /* THE KIT'S MESS (update341): the office, the pen and the chair's sheet on panels of their own, the title on the plate */
    const kit = _kitOn();
    const area = (r, title, count, icon) => {
      if (kit) return UIKit.panel(ctx, r.x, r.y + 8, r.w, r.h - 8, { title, count, icon, accent: KIT_ACC.MESS, glass: 0.62, titleSize: 13 });
      ctx.fillStyle = 'rgba(8,12,22,0.6)'; ctx.fillRect(r.x, r.y, r.w, r.h); ctx.strokeStyle = '#1e2d4a'; ctx.lineWidth = 1; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      ctx.font = '12px Orbitron, monospace'; ctx.fillStyle = '#ffb050'; ctx.textAlign = 'left';
      ctx.fillText(`${title}  ${count}`, r.x + 14, r.y + 20);
    };

    if (R.v59) _drawMess59(ctx, R, crews, cap, pets, pens, T, F, t);   // update362
    else {
    // ── THE OFFICE ──
    area(R.office, "THE COMMANDERS' OFFICE", `${crews.length}/${cap}`, 'crew');
    _messWindow(ctx, R.window, t);
    T('one flies a contract; lost with the ship · click a commander: the file', R.office.x + R.office.w - 14, R.office.y + 20, '#8aa0ba', 10, 'right');
    R.desks.forEach(D => {
      const { x, y, w } = D, c = crews[D.i];
      if (D.ghost) {
        dashed({ x, y: y + 60, w, h: 140 }, '#ffb02088');
        const o = upgradeOffer('mess');
        T('+1 DESK', x + w / 2, y + 122, '#ffb020', 11, 'center', true);
        T(o ? `${o.cost} CC — the cook` : '', x + w / 2, y + 138, '#7a6a40', 9, 'center');
        return;
      }
      // the chair's high back, then him, seated — the desk will hide his legs
      ctx.fillStyle = '#20283a'; ctx.beginPath(); ctx.roundRect(x + w / 2 - 34, y + 24, 68, 90, 12); ctx.fill();
      F(x + w / 2 - 28, y + 30, 56, 2, '#3a4660');
      if (c && !c.away && typeof CrewArt !== 'undefined') {
        const col = (typeof crewColor === 'function') ? crewColor(c) : '#ffd060';
        /* the new man from layers when they are loaded (update250) — feet where the pixel man's were */
        const L = (typeof CrewLayers !== 'undefined' && CrewLayers.ready?.()) ? CrewLayers.frames(CrewArt.seedOf(c), c.race ?? null, col, 'idle') : null;
        if (L && L.list.length) {
          const img = L.list[Math.floor(t * 2) % L.list.length], F0 = CrewLayers.FRAME, sc = 3;   // 3 px a unit, as the pixel man
          const feetY = y + 12 + CrewArt.FRAME.ay * 3;
          ctx.save(); ctx.imageSmoothingEnabled = true;
          ctx.drawImage(img, x + w / 2 - F0.ax * sc, feetY - F0.ay * sc, F0.w * sc, F0.h * sc); ctx.restore();
        } else {
          const fr = CrewArt.frames(CrewArt.seedOf(c), c.race ?? null, col, 'idle'), img = fr[Math.floor(t * 2) % Math.max(1, fr.length)];
          if (img) { ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(img, x + w / 2 - 36, y + 12, img.width * 3, img.height * 3); ctx.restore(); }
        }
      }
      // the holo-screen, floating over the desk
      const hg = ctx.createLinearGradient ? ctx.createLinearGradient(0, y - 4, 0, y + 44) : null;
      if (hg) { hg.addColorStop(0, 'rgba(77,216,255,0.28)'); hg.addColorStop(1, 'rgba(77,216,255,0.06)'); }
      ctx.fillStyle = hg || 'rgba(77,216,255,0.15)';
      ctx.beginPath(); ctx.moveTo(x + 20, y + 2); ctx.lineTo(x + 70, y - 6); ctx.lineTo(x + 70, y + 40); ctx.lineTo(x + 20, y + 46); ctx.fill();
      for (let k = 0; k < 4; k++) F(x + 26, y + 8 + k * 9, 20 + ((k * 13 + D.i * 7) % 20), 2, 'rgba(160,240,255,0.6)');
      // the desk: a white shell, the glow along its lip, a dark slit of a panel, a mug
      ctx.fillStyle = '#d8dee8'; ctx.beginPath(); ctx.moveTo(x, y + 96); ctx.quadraticCurveTo(x + w / 2, y + 80, x + w, y + 96);
      ctx.lineTo(x + w - 14, y + 150); ctx.lineTo(x + 14, y + 150); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = `rgba(77,216,255,${(0.7 + 0.25 * Math.sin(t * 2 + D.i)).toFixed(2)})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, y + 96); ctx.quadraticCurveTo(x + w / 2, y + 80, x + w, y + 96); ctx.stroke();
      F(x + 22, y + 150, w - 44, 4, '#8a94a8');
      F(x + w - 52, y + 86, 9, 8, '#e8e8f0');
      if (!c) {
        T('empty chair', x + w / 2, y + 66, '#8aa0ba', 11, 'center');
        T((typeof Story !== 'undefined' && Story.captainHeld?.()) ? `the first captain: end of ACT ${_capRoman()}` : 'promote a veteran →', x + w / 2, y + 172, '#7d94b0', 9, 'center');   // update310
        return;
      }
      // his plate under the desk: name, rank, the XP to his next level
      T(_clip(ctx, `★ ${c.name}`, w - 8), x + w / 2, y + 170, '#ffe9a8', 12, 'center', true);
      const lvl = c.level ?? 1;
      T(c.away ? 'ON CONTRACT — the chair waits' : `CMDR ${lvl} · ${typeof rankName === 'function' ? rankName(lvl) : ''}`, x + w / 2, y + 184, c.away ? '#ff7c20' : '#9fb4d0', 9, 'center');
      if (typeof Commander !== 'undefined' && Commander.xpToNext) {
        const need = Commander.xpToNext(c) || 1, maxL = Commander.MAX_LEVEL ?? 24;
        const frac = lvl >= maxL ? 1 : Utils.clamp((c.xp || 0) / need, 0, 1);
        F(x + 20, y + 190, w - 40, 3, '#1a1405'); F(x + 20, y + 190, (w - 40) * frac, 3, '#ffd060');
      }
      const _other = !c.away && Base.chairRefusal?.(c);                      // another house: he stays (update327)
      if (_other) T('NOT OF YOUR HOUSE', x + w / 2, y + 122, '#ff7c60', 10, 'center', true);
      if (!c.away && !_other) {
        const picked = _commanderId === c.id;
        _btn(ctx, x + 24, y + 108, w - 48, 22, picked ? '✓ FLYING' : 'FLY HIM', { act: 'pickCommander', arg: c.id, on: picked, col: '#1aff8c' });
        const owed = (typeof Commander !== 'undefined') ? Commander.pointsOwed(c) : 0;
        /* „TABLETS" said nothing to a new player (update253, jj 22.11): his kit and what he knows */
        /* update310 (jj 7.12: the old skills window gone): his KIT (the tablets board) and his PATH (the tree, where a
           level's point goes) — two doors, side by side */
        const hw = Math.floor((w - 52) / 2);
        _btn(ctx, x + 24, y + 196, hw, 18, '◆ KIT', { act: 'cpu', arg: c.id, col: '#b8c4d4', font: '10px Share Tech Mono, monospace' });
        _btn(ctx, x + 28 + hw, y + 196, hw, 18, owed > 0 ? `✦ LEVEL UP (${owed})` : '✦ PATH',
             { act: 'levelUp', arg: c.id, col: owed > 0 ? '#ffd700' : '#ffd27a', font: '10px Share Tech Mono, monospace' });
      }
      _zones.push({ x, y: y - 6, w, h: 200, act: 'dossier', arg: c.id });      // last: the buttons win
    });

    // ── THE PEN ──
    area(R.pen, 'THE PEN', `${pets.length}/${pens}`, 'paw');
    T('one animal per hull · it hunts vermin and sits with the wounded · click: it flies', R.pen.x + R.pen.w - 14, R.pen.y + 20, '#8aa0ba', 10, 'right');
    R.baskets.forEach(B => {
      const { x, y, w } = B, p = pets[B.i];
      if (B.ghost) {
        dashed({ x, y, w, h: 150 }, '#ffb02088');
        const o = upgradeOffer('pets');
        T('+1 PEN', x + w / 2, y + 70, '#ffb020', 11, 'center', true);
        T(o ? `${o.cost} CC — the cook` : '', x + w / 2, y + 86, '#7a6a40', 9, 'center');
        return;
      }
      const cx = x + w * 0.42;
      // the scratching post, the bowl, the basket and its cushion
      F(x + w - 24, y + 14, 8, 84, '#c8a878'); for (let k = 0; k < 84; k += 6) F(x + w - 24, y + 14 + k, 8, 2, '#a88858');
      F(x + w - 30, y + 98, 22, 4, '#6a7690');
      F(x + w - 52, y + 98, 16, 6, '#4db8ff'); F(x + w - 50, y + 96, 12, 3, p ? '#c89060' : '#2a3242');
      ctx.fillStyle = '#7a5a3a'; ctx.beginPath(); ctx.ellipse(cx, y + 92, Math.min(46, w * 0.32), 16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#a03a3a'; ctx.beginPath(); ctx.ellipse(cx, y + 88, Math.min(38, w * 0.26), 11, 0, 0, Math.PI * 2); ctx.fill();
      for (let k = -40; k <= 40; k += 8) if (Math.abs(k) < w * 0.3) F(cx + k, y + 96, 2, 6, '#5a3e26');
      if (p) {
        const picked = _petId === p.id;
        try { const a = Animation.catAnim('idle', p.color ?? '#3a3a42'); a.update?.(t % 2); a.draw(ctx, cx, y + 72, 84, 84); } catch (e) { /* a picture only */ }
        T(_clip(ctx, p.name ?? 'cat', w - 8), x + w / 2, y + 122, picked ? '#1aff8c' : '#e2ecf8', 11, 'center', true);
        // A HUNGRY ANIMAL HAS TO BE VISIBLE BEFORE YOU FLY IT (update47)
        const hun = Utils.clamp((p.hunger ?? 100) / 100, 0, 1);
        F(x + 12, y + 128, w - 24, 4, '#0a1018');
        F(x + 12, y + 128, (w - 24) * hun, 4, hun > 0.4 ? '#1aff8c' : hun > 0.12 ? '#ffb020' : '#ff2d44');
        T(picked ? '✓ FLYING' : 'stays home', x + w / 2, y + 146, picked ? '#1aff8c' : '#9db1c8', 9, 'center');
        if (picked) { ctx.strokeStyle = '#1aff8c'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, 152); }
        _zones.push({ x, y, w, h: 154, act: 'pickPet', arg: p.id });
      } else T('empty basket', x + w / 2, y + 122, '#8aa0ba', 10, 'center');
    });
    const catPrice = Base.PRICE?.cat ?? 60, canCat = pets.length < pens && Base.cc() >= catPrice;
    _btn(ctx, R.adopt.x, R.adopt.y, R.adopt.w, R.adopt.h, `ADOPT A CAT — ${catPrice} CC`,
         { act: canCat ? 'adoptCat' : null, enabled: canCat, col: '#ffc861', sub: pets.length >= pens ? 'every basket taken' : 'the station keeps cats' });

    /* ── THE MOON DUST CAFÉ, BELOW (update296): a word with Mei — her rumours moved here from every port's bar —
       and the Chronicle, the pages brought home. ── */
    {
      const Cf = R.cafe, L = (typeof Lore !== 'undefined') ? Lore : null;
      ctx.fillStyle = 'rgba(14,8,20,0.94)'; ctx.fillRect(Cf.x, Cf.y, Cf.w, Cf.h);
      ctx.strokeStyle = '#ff9ad866'; ctx.lineWidth = 1; ctx.strokeRect(Cf.x + 0.5, Cf.y + 0.5, Cf.w - 1, Cf.h - 1);
      F(Cf.x, Cf.y, 3, Cf.h, '#ff9ad8');
      T('MOON DUST CAF\u00C9', Cf.x + 10, Cf.y + 15, '#ff9ad8', 10, 'left', true);
      T('Mei', Cf.x + Cf.w - 10, Cf.y + 15, '#9a80b0', 10, 'right');
      const asked = !!Base.meiAsked?.(), price = Base.MEI_PRICE ?? 60;
      const said = asked ? (Base.get().meiAsk?.said ?? '') : String(L?.MEI_ASK?.idle ?? '').replace('{price}', price);
      ctx.font = '9px Share Tech Mono, monospace'; ctx.fillStyle = asked ? '#ffd8f0' : '#c8b8d8';
      _wrap(ctx, `\u201C${said}\u201D`, Cf.x + 10, Cf.y + 30, Cf.w - 20, 11, 3);
      const why = Base.meiAskBlock?.() ?? null;
      _btn(ctx, Cf.x + 10, Cf.y + 66, Cf.w - 20, 20, why ? why : `A WORD WITH MEI \u2014 ${price} CC`,
           { act: why ? null : 'askMei', enabled: !why, col: '#ff9ad8', font: '10px Share Tech Mono, monospace' });
      const ids = Base.chronicleIds?.() ?? [], fresh = Base.unreadPages?.().length ?? 0;
      const all = (L?.chronicleStages?.(ids) ?? []).filter(s => s.open).reduce((n, s) => n + s.of, 0) || (L?.PAGES?.length ?? 0);   // the open stages' pages (update301)
      _btn(ctx, Cf.x + 10, Cf.y + 88, Cf.w - 20, 20, `THE CHRONICLE ${ids.length}/${all}${fresh ? ` \u00B7 ${fresh} NEW` : ''}`,
           { act: 'chronicle', col: '#d8c4ff', font: '10px Share Tech Mono, monospace' });
    }

    }
    // ── READY FOR THE CHAIR ──
    const C = R.card;
    if (kit) UIKit.panel(ctx, C.x, C.y + 12, C.w, C.h - 12 - _foot(), { title: 'READY FOR THE CHAIR', icon: 'crew', accent: KIT_ACC.MESS, glass: 0.9, titleSize: 13 });
    else {
      ctx.fillStyle = 'rgba(8,12,22,0.93)'; ctx.fillRect(C.x, C.y, C.w, C.h);
      ctx.strokeStyle = '#ffb05088'; ctx.lineWidth = 1; ctx.strokeRect(C.x + 0.5, C.y + 0.5, C.w - 1, C.h - 1);
      F(C.x, C.y, 3, C.h, '#ffb050');
      ctx.font = '12px Orbitron, monospace'; ctx.fillStyle = '#ffb050'; ctx.textAlign = 'left';
      ctx.fillText('READY FOR THE CHAIR', C.x + 16, C.y + 24);
    }
    const pool = Base.promotable?.() ?? [];
    /* THE FIRST CHAIR IS THE ACT'S (update310): a new game promotes nobody before the act pays its captain out */
    const held = typeof Story !== 'undefined' && !!Story.captainHeld?.();
    ctx.fillStyle = held ? '#ffb050' : '#9db1c8'; ctx.font = '10px Share Tech Mono, monospace';
    if (kit && _tidy() && !pool.length) _emptyNote(ctx, C, C.y + 62, 'commander', held ? 'NO CAPTAIN YET' : 'NOBODY TO PROMOTE', [      // two lines over an empty sheet (update392)
      held ? ['contract', `Your first captain comes with the end of ACT ${_capRoman()}: the act pays him out.`] : ['crew', 'The barracks are empty. Hire a hand, bring them home, and they can take the chair.'],
      held ? ['crew', 'Till then your crew flies her on its own word.'] : ['commander', 'The RANK is the level a commander starts at, with that many Destiny Tablet cells open.'],
      ['spec', 'A skill filled to 3 of 3 is a trade a commander keeps: that hand is a specialist.']], KIT_ACC.MESS);
    else _wrap(ctx, held ? `Not yet. Your first captain comes with the end of ACT ${_capRoman()} — the act pays him out. Till then your crew flies her on its own word.`
             : pool.length ? 'He leaves the barracks for good. His RANK is what he brings: the commander starts at that level, with that many Destiny Tablet cells open.'
                           : 'The barracks are empty.', C.x + 16, C.y + 42, C.w - 32, 12, 3);
    const RH = 128, top = C.y + 84;
    _promoScroll = Utils.clamp(_promoScroll, 0, Math.max(0, pool.length - PROMO_ROWS));
    const first = _promoScroll;
    pool.slice(first, first + PROMO_ROWS).forEach((c, i) => {
      const y = top + i * RH, x = C.x + 12, w = C.w - 24;
      Renderer.drawCrewCard(ctx, c, x, y, 'M', { w, h: 64, skillStrip: true });
      const mastered = (typeof Commander !== 'undefined') ? Commander.masteredOf(c) : [];
      ctx.font = '9px Share Tech Mono, monospace'; ctx.textAlign = 'left';
      ctx.fillStyle = mastered.length ? '#4dd8c0' : '#ff7c20';
      if (Renderer.SPEC?.on && mastered.length) {                // the star, then each trade with its icon in its colour (update392)
        Renderer.drawSpecStar(ctx, x, y + 67, 12);
        ctx.fillStyle = Renderer.SPEC.gold; ctx.font = '10px Share Tech Mono, monospace'; ctx.fillText('SPECIALIST', x + 17, y + 77);
        let sx = x + 17 + (ctx.measureText?.('SPECIALIST')?.width ?? 52) + 10;
        const wide = (k) => ctx.measureText?.(SKILL_DEFS[k]?.label ?? k)?.width ?? 40;
        const named = mastered.reduce((a, k) => a + 15 + wide(k) + 12, sx) - 12 <= x + w;       // five trades and more: their signs alone, inside the sheet
        mastered.forEach(k => { const D = SKILL_DEFS[k], col = D?.color ?? '#c8d8f0'; Renderer.drawStatIcon(ctx, Renderer.SKILL_ICON?.[k] ?? 'sk_pilot', sx, y + 68, 11, col); ctx.fillStyle = col; if (named) ctx.fillText(D?.label ?? k, sx + 15, y + 77); sx += named ? 15 + wide(k) + 12 : 19; });
        ctx.font = '9px Share Tech Mono, monospace';
      } else ctx.fillText(_clip(ctx, mastered.length ? `specialisations (3/3): ${mastered.map(k => SKILL_DEFS[k]?.label ?? k).join(', ')}` : 'specialisations: none — a skill counts only at 3/3', w), x, y + 76);
      const lvl = (typeof rankLevelOf !== 'undefined') ? Math.max(1, rankLevelOf(c)) : 1;
      ctx.fillStyle = '#9db1c8';
      ctx.fillText(_clip(ctx, `commander level ${lvl} · ${lvl}/25 tablet cells · ${lvl} level-up picks`, w), x, y + 88);
      const price = (typeof Commander !== 'undefined' && Commander.priceFor) ? Commander.priceFor(c) : (Base.PRICE?.promotion ?? 80);
      const room = crews.length < cap, can = !held && room && Base.cc() >= price;
      _btn(ctx, x, y + 94, w, 24, held ? `NOT YET — THE END OF ACT ${_capRoman()}` : room ? `PROMOTE — ${price} CC` : 'NO CHAIR — the cook builds one',
           { act: can ? 'promote' : null, arg: c.id, enabled: can, col: '#ffd700' });
    });
    if (pool.length > PROMO_ROWS) {
      const span = Math.max(1, pool.length - PROMO_ROWS), by = top + PROMO_ROWS * RH;
      _btn(ctx, C.x + 12, by, 84, 20, '▲ EARLIER', { act: first > 0 ? 'scrollPromo' : null, arg: -1, enabled: first > 0, col: '#b8c4d4' });
      _btn(ctx, C.x + 104, by, 84, 20, 'LATER ▼', { act: first < span ? 'scrollPromo' : null, arg: 1, enabled: first < span, col: '#b8c4d4' });
      T(`${first + 1}–${Math.min(pool.length, first + PROMO_ROWS)} of ${pool.length}`, C.x + 196, by + 14, '#7d94b0', 10);
    }
  }

  // ── Tab: SUPPLY ─────────────────────────────────────────
  /* ── THE WAREHOUSE: A RACK AT THE HOLD'S SIZE (update159) ─────────────
   *
   * jj (22.10), on a first mock-up with big painted containers: "za duże —
   * wielkość itemów musi być zachowana, tu byłyby większe niż w magazynie
   * statku; musimy mieć standard; wszędzie ikony rzeczy, przy kupowaniu też —
   * ludzie to wzrokowcy". So the shelf is drawn at the game's ONE cargo size
   * (`LootScreen.CELL` + the 4-px gap) by the ONE cargo painter
   * (`LootScreen.drawCargoItem`): a He2 tank here is the He2 tank in a hold.
   * The rack's frame lives in the gaps — orange beams under the levels, blue
   * uprights every two bays — so it adds nothing to the size of a thing.
   *
   * Left: the hall, the rack on its floor, the next bay dashed with its price
   * (the quartermaster's upgrade, asked first), the DELIVERIES door. Right:
   * the counter — the thing you clicked, the four lines you can buy (each
   * with its own container at its real size), PACK THE HOLD.
   *
   * What you buy goes onto the rack, never into a hold (jj: "nie powinno się
   * ładować do ładowni statku jak kupujemy"); moving things stays on the
   * packing screen. And the forklift brings it (jj: "animacja z
   * podjeżdżaniem fajny pomysł"): the purchase is booked at once, the picture
   * follows — a run per container, out of the door, up to its place, back.
   * `supplyRects()` is the one geometry.
   */
  const SHELF_GAP = 4;                                    // LootScreen's gap: the rack's beams sit in it
  const SHELF_VIS = 10;                                   // bays in view: the hall's width beside her hold (update220)
  const SUPPLY_KEYS = { fuel: 'he2_med', missiles: 'missile_rack', scan: 'survey_probe', food: 'ration_pack', air: 'air_med' };
  /* He2 and air by the 50 L (update250) — by the 100 L since update333, the label from Base.SHOP_LITRES */
  const SUPPLY_LINES = [['fuel', `He2 ${Base.SHOP_LITRES} L`], ['air', `AIR ${Base.SHOP_LITRES} L`], ['missiles', 'MISSILES'], ['scan', 'SURVEY PROBE'], ['food', 'RATIONS']];
  /* HOW MANY (update208, jj: "kupowanie w SUPPLY nie 1 lub 5, a plus i minus — ile gracz będzie chciał") */
  const _buyQty = {};
  const BUY_MAX = 99;
  const buyQty = (kind) => _buyQty[kind] ?? 1;
  const LIFT = { RUN: 2.6, MAX: 6 };                      // one run, and how many wait their turn
  let _shelfSel = null, _rackBay = 0, _lift = [];         // the picked place 'x,y'; the first bay in view; the runs
  /* A place, not an id: the shelf is read back from the save every time
     (`Base.warehouseGrid()`), and every read deals out new ids. */
  const _placeOf = (it) => `${it.x},${it.y}`;

  function supplyRects() {
    const g = Base.warehouseGrid();
    const CELL = (typeof LootScreen !== 'undefined' && LootScreen.CELL) || 36, P = CELL + SHELF_GAP;
    /* SHOP LEFT · SHELF MIDDLE · HER HOLD RIGHT (update222, jj: "w supply sklep zrób po lewej stronie, źle
       napisałem wcześniej, że po prawej; na środku szafka i po prawej załadunek statku"): the counter is the
       left-hand card; the hall right of it holds the rack, the DELIVERIES door with the loader robot, and her
       hold standing on the same floor at the right edge. */
    const card = { x: 16, y: 62, w: 370, h: 530 }, area = { x: 394, y: 62, w: 870, h: 530 };
    const floor = area.y + area.h - 46;
    const cols = g?.cols ?? 0, rows = g?.rows ?? 0;
    const x0 = area.x + 34;
    const vis = Math.min(cols, SHELF_VIS);
    _rackBay = Utils.clamp(_rackBay, 0, Math.max(0, cols - vis));
    const rack = { x: x0, y: floor - (rows * P - SHELF_GAP) - 10, cols, rows, vis, first: _rackBay, cell: CELL, pitch: P,
                   w: vis * P - SHELF_GAP, h: rows * P - SHELF_GAP };
    // the next level: a dashed row over the top one (update220: the shelf grows up)
    const ghost = { x: rack.x, y: rack.y - P - 2, w: rack.w, h: CELL + 1 };
    const door = _v59on('supply') ? _s59(SLOTS59.door) : { x: rack.x + rack.w + 18, y: floor - 130, w: 96, h: 130 };   // the painted one (update363)
    const holdPanel = { x: door.x + door.w + 14, y: area.y, w: area.x + area.w - (door.x + door.w + 14), h: area.h };
    const lines = SUPPLY_LINES.map(([kind, label], i) => {
      const x = card.x + 12, y = card.y + 146 + i * 73, w = card.w - 24;      // the last one clear of the counter's frame (update392)
      /* update374 (jj 22.12: „itemy są zbyt blisko ramki dolnej, łączą się z grafiką”): 68 px a card — the thing and its
         buttons 11 px clear of the steel under them */
      return { kind, label, x, y, w, h: 66,
               /* one row of controls, inside the card's steel (update361, jj 17.12: „przyciski BUY krzywo albo wychodzą
                  poza ramki"): − n + and BUY, all 26 px tall, 9 px clear of the card's right edge and its bottom */
               minus: { x: x + w - 240, y: y + 28, w: 24, h: 26 }, qty: { x: x + w - 214, y: y + 28, w: 26, h: 26 },
               plus: { x: x + w - 186, y: y + 28, w: 24, h: 26 }, buy: { x: x + w - 156, y: y + 28, w: 147, h: 26 } };
    });
    // her hold: the packed hold's grid at the shelf's pitch, standing on the same floor as the rack
    const hg = _hold ?? null, hc = hg?.cols ?? 5, hr = hg?.rows ?? 3;
    const hw = hc * P - SHELF_GAP, hh = hr * P - SHELF_GAP;
    const hold = { x: Math.round(holdPanel.x + (holdPanel.w - hw) / 2), y: floor - hh - 10, cols: hc, rows: hr, pitch: P, cell: CELL, w: hw, h: hh };
    return { area, card, floor, door, rack, ghost, lines, holdPanel, hold,
             thing: { x: card.x + 12, y: card.y + 34, w: 64, h: 62 },
             pack:  _trimOn() ? { x: holdPanel.x + 12, y: holdPanel.y + 76, w: holdPanel.w - 28, h: 40 }        // the same way off both sides of the frame (update392)
                              : { x: holdPanel.x + 10, y: holdPanel.y + 76, w: holdPanel.w - 20, h: 40 },
             combine: { x: area.x + 290, y: area.y + 8, w: 130, h: 20 },
             left:  { x: rack.x - 30, y: floor + 8, w: 22, h: 22 },
             right: { x: rack.x + rack.w + 8, y: floor + 8, w: 22, h: 22 } };
  }

  /** Where a place on the rack is on screen (null off the bays in view). */
  function _rackXY(R, cx, cy) {
    const v = cx - R.rack.first;
    return { x: R.rack.x + v * R.rack.pitch, y: R.rack.y + cy * R.rack.pitch, on: v >= 0 && v < R.rack.vis };
  }

  /** A purchase is booked; the forklift is told what came and where it went. */
  function _deliver(before, g) {
    if (!g) return;
    g.items.forEach(it => {
      const was = before.get(`${it.defKey}@${_placeOf(it)}`);
      if (was !== undefined && was >= (it.isStack ? it.qty : 1)) return;      // nothing new in this one
      if (_lift.length >= LIFT.MAX) return;                                    // the rest just arrive
      _lift.push({ id: _placeOf(it), fresh: was === undefined, key: it.defKey, meta: it.meta ?? null,
                   qty: it.isStack ? it.qty - (was ?? 0) : 1, x: it.x, y: it.y, rot: it.rot ?? 0, t: 0 });
    });
  }
  /** Items still on the forks are not on the rack yet. */
  const _onForks = (id) => _lift.some((l, i) => l.fresh && l.id === id && (i > 0 || l.t < 0.72));
  function _liftUpdate(dt) {
    if (!_lift.length) return;
    _lift[0].t += dt / LIFT.RUN;
    if (_lift[0].t >= 1) _lift.shift();
  }

  function _drawSupply(ctx, px, py, pw, ph, b) {
    if (!_hold && typeof CargoGrid !== 'undefined') _buildHold();
    const R = supplyRects(), A = R.area, C = R.card, K = R.rack;
    const g = Base.warehouseGrid();
    const F = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const T = (s, x, y, col, size, al = 'left', bold = false, font = 'Share Tech Mono') => {
      ctx.font = `${bold ? 'bold ' : ''}${size}px ${font}, monospace`; ctx.fillStyle = col; ctx.textAlign = al; ctx.fillText(s, x, y); };
    if (!g || typeof LootScreen === 'undefined') { T('cargo system not loaded', A.x + 16, A.y + 30, '#9db1c8', 11); return; }
    const CELL = K.cell, P = K.pitch;

    /* THE KIT'S SUPPLY (update337, v40_supply): the painted store shows; the shelf, the shop and her hold each a
       glass panel of their own, the same places and clicks as before */
    const kit = _kit && typeof UIKit !== 'undefined', SH = R.holdPanel.x - 14 - A.x;   // the shelf's panel: up to her hold
    /* THE PAINTED RACK (update363, jj's GPT v60): 10 × 10 cells of 60 px, exactly the shelf's pitch — the goods go into
       its cells; the levels not built yet are dark, the next one carries its price; the door is the painting's */
    const v60 = kit && _v59on('supply');
    if (v60) {
      const U = g.usedCells(), full = U >= g.capacity;
      UIKit.titlePlate(ctx, A.x + 14, A.y + 4, 'THE SHELF', { icon: 'shelf', accent: KIT_ACC.SUPPLY, size: 14, ...(_tidy() ? { count: `${U}/${g.capacity}${full ? ' FULL' : ''}` } : {}) });
    } else
    if (kit) UIKit.panel(ctx, A.x, A.y + 12, SH, A.h - 12, { title: 'THE SHELF', icon: 'shelf', accent: KIT_ACC.SUPPLY, glass: 0.62 });
    // ── the hall: corrugated wall, lamps, the bay's number painted on ──
    if (!kit) {
    F(A.x, A.y, A.w, A.h, 'rgba(7,9,15,0.92)');
    for (let x = A.x; x < A.x + A.w; x += 14) F(x, A.y, 7, A.h, 'rgba(255,215,128,0.025)');
    for (let k = 0; k < 2; k++) {
      const lx = A.x + 130 + k * 240;
      F(lx - 30, A.y + 40, 60, 5, '#3a4458');
      ctx.fillStyle = 'rgba(255,215,128,0.07)';
      ctx.beginPath(); ctx.moveTo(lx - 30, A.y + 45); ctx.lineTo(lx + 30, A.y + 45); ctx.lineTo(lx + 90, R.floor); ctx.lineTo(lx - 90, R.floor); ctx.fill();
    }
    T('SUPPLY · BAY 5', A.x + 30, A.y + 120, 'rgba(255,215,128,0.10)', 38, 'left', true, 'Orbitron');
    }
    const used = g.usedCells(), cap = g.capacity, worth = g.items.reduce((n, it) => n + it.value('general'), 0);
    if (!kit) T('THE SHELF', A.x + 14, A.y + 22, '#ffd780', 13, 'left', false, 'Orbitron');
    if (v60 && _tidy()) {                                                 // one line under the plate, clear of it (update392)
      const s = `worth ~${worth} CC · double-click: into her hold`;
      ctx.font = '10px Share Tech Mono, monospace'; F(A.x + 14, A.y + 37, Math.ceil(ctx.measureText?.(s)?.width ?? 200) + 14, 16, 'rgba(4,6,10,0.78)');
      T(s, A.x + 21, A.y + 49, '#c0cfe0', 10);
    } else {
    if (v60) { ctx.font = '11px Share Tech Mono, monospace'; F(A.x + 8, A.y + 28, Math.ceil(Math.max(ctx.measureText(`${used} / ${cap} places · ~${worth} CC`).width, 130)) + 14, 32, 'rgba(4,6,10,0.78)'); }      // as wide as its words (update391)
    T(`${used} / ${cap} places · ~${worth} CC`, A.x + (kit ? 14 : 120), A.y + (kit ? 42 : 21), used >= cap ? '#ffd700' : '#a8b8cc', 11);
    T('double-click: into her hold', A.x + 14, A.y + (kit ? 55 : 40), '#8aa0ba', 9);
    }
    /* THE SAME THINGS TOGETHER (update220, jj: "w supply powinniśmy mieć również możliwość łączenia tych samych
       przedmiotów ze sobą"): stacks of a kind topped up, bottles of a gas poured into the fullest */
    { const n = supplyCombinable(); const B = R.combine;
      _btn(ctx, kit ? A.x + SH - B.w - 34 : B.x, B.y + (kit ? 20 : 0), B.w + (kit ? 20 : 0), B.h + (kit ? 6 : 0), n ? `⇄ COMBINE ALIKE (${n})` : '⇄ COMBINE ALIKE',
           { act: n ? 'supplyCombine' : null, enabled: n > 0, col: '#ffd780', font: '10px Share Tech Mono, monospace' }); }

    if (v60) {
      const RK = _s59(SLOTS59.rack), PITCH = RK.h / 10, built = K.rows;
      for (let lv = 0; lv < 10 - built; lv++) {                    // the painted levels over the built ones
        const y = RK.y + lv * PITCH;
        if (lv === 10 - built - 1 && upgradeOffer('warehouse')) continue;   // the next: the dashed offer, below
        F(RK.x, y, RK.w, PITCH, 'rgba(2,4,8,0.74)');
      }
      for (let cy = 0; cy < K.rows; cy++) {
        F(K.x - 28, K.y + cy * P + 10, 16, 16, 'rgba(4,6,10,0.8)');
        T(String.fromCharCode(65 + cy), K.x - 20, K.y + cy * P + 23, '#a8b8cc', 10, 'center', true);
      }
    } else {
    // ── the rack: uprights every two bays, a beam under every level, both in the gaps ──
    for (let v = 0; v <= K.vis; v += 2) {
      const edge = v === 0 || v >= K.vis, x = K.x + Math.min(v, K.vis) * P - SHELF_GAP - (v === 0 ? 4 : 0);
      F(x, K.y - 20, edge ? 8 : SHELF_GAP, R.floor - K.y + 20, '#2f4f7a'); F(x, K.y - 20, 1, R.floor - K.y + 20, '#4a73a8');
    }
    if (K.vis % 2) { const x = K.x + K.vis * P - SHELF_GAP; F(x, K.y - 20, 8, R.floor - K.y + 20, '#2f4f7a'); }
    for (let cy = 0; cy <= K.rows; cy++) {
      const y = K.y + cy * P - SHELF_GAP;
      F(K.x - 8, y, K.w + 16, SHELF_GAP, '#d8842a'); F(K.x - 8, y, K.w + 16, 1, '#ffb050');
    }
    for (let cy = 0; cy < K.rows; cy++) {
      for (let v = 0; v < K.vis; v++) F(K.x + v * P, K.y + cy * P, CELL, CELL, 'rgba(18,22,36,0.95)');
      T(String.fromCharCode(65 + cy), K.x - 20, K.y + cy * P + 23, '#7d94b0', 10, 'center', true);
    }
    }
    // the next level: a dashed row over the top one, its price; the quartermaster asks before he builds it (update220)
    const G = R.ghost, offer = upgradeOffer('warehouse');
    if (offer) {
      if (v60) F(G.x, G.y, G.w, G.h, 'rgba(10,8,2,0.62)');
      ctx.setLineDash([5, 4]); ctx.strokeStyle = offer.can ? (v60 ? '#ffd780' : '#8a7448') : '#4a4232'; ctx.lineWidth = 1;
      ctx.strokeRect(G.x + 0.5, G.y + 0.5, G.w - 1, G.h - 1); ctx.setLineDash([]);
      T(`+1 LEVEL · ${offer.cost} CC`, G.x + G.w / 2, G.y + G.h / 2 + 4, offer.can ? '#ffd780' : '#6a5a38', 11, 'center', true);
      if (offer.can) _zones.push({ x: G.x, y: G.y, w: G.w, h: G.h, act: 'upgradeAsk', arg: 'warehouse' });   // poor: nothing to press
    }
    const numY = (offer ? G.y : K.y) - 8;
    if (!v60) for (let v = 0; v < K.vis; v++) T(`${K.first + v + 1}`, K.x + v * P + CELL / 2, numY, '#7d94b0', 9, 'center');

    // the goods — drawn exactly as they are drawn in a ship's hold
    if (!g.items.some(it => _placeOf(it) === _shelfSel)) _shelfSel = null;
    g.items.forEach(it => {
      if (_onForks(_placeOf(it))) return;
      const p = _rackXY(R, it.x, it.y);
      const w = (it.mask?.[0]?.length ?? it.w) * P - SHELF_GAP, h = (it.mask?.length ?? it.h) * P - SHELF_GAP;
      if (p.x + w <= K.x || p.x >= K.x + K.w + 1) return;           // a bay out of view
      ctx.save(); ctx.beginPath(); ctx.rect(K.x - 1, K.y - 1, K.w + 2, K.h + 2); ctx.clip();
      LootScreen.drawCargoItem(ctx, it, p.x, p.y, 1, false, _placeOf(it) === _shelfSel);
      ctx.restore();
      const zx = Math.max(p.x, K.x), zw = Math.min(p.x + w, K.x + K.w) - zx;
      _tipZones.push({ x: zx, y: p.y, w: zw, h, item: it });
      _zones.push({ x: zx, y: p.y, w: zw, h, act: 'shelfPick', arg: _placeOf(it) });
    });
    if (K.cols > K.vis) {
      _btn(ctx, R.left.x, R.left.y, R.left.w, R.left.h, '◀', { act: K.first > 0 ? 'rackScroll' : null, arg: -1, enabled: K.first > 0 });
      _btn(ctx, R.right.x, R.right.y, R.right.w, R.right.h, '▶', { act: K.first + K.vis < K.cols ? 'rackScroll' : null, arg: 1, enabled: K.first + K.vis < K.cols });
      T(`bays ${K.first + 1}-${K.first + K.vis} of ${K.cols}`, R.left.x + R.left.w + 8, R.left.y + 15, '#7d94b0', 9);
    }

    // ── the floor, the DELIVERIES door, the forklift ──
    const FW = kit ? SH : A.w;                                          // the kit: the floor inside the shelf's panel
    if (v60) {                                                          // the painting's floor and door; the door's name over it
      const D = R.door;
      F(D.x + D.w / 2 - 42, D.y - 24, 84, 16, 'rgba(4,6,10,0.8)');
      T('DELIVERIES', D.x + D.w / 2, D.y - 12, '#ffd780', 10, 'center', true);
    } else {
    F(A.x + (kit ? 3 : 0), R.floor, FW - (kit ? 6 : 0), A.y + A.h - R.floor - (kit ? 3 : 0), kit ? 'rgba(20,24,32,0.75)' : '#141820');
    for (let x = A.x + (kit ? 6 : 0); x < A.x + FW - (kit ? 12 : 0); x += 24) {
      ctx.fillStyle = (x / 24) % 2 ? '#ffd700' : '#141820';
      ctx.beginPath(); ctx.moveTo(x, R.floor); ctx.lineTo(x + 12, R.floor); ctx.lineTo(x + 6, R.floor + 5); ctx.lineTo(x - 6, R.floor + 5); ctx.fill();
    }
    const D = R.door;
    F(D.x - 6, D.y - 6, D.w + 12, D.h + 6, '#2a3242');
    for (let y = D.y; y < D.y + D.h * 0.35; y += 10) F(D.x, y, D.w, 8, '#4a5468');
    F(D.x, D.y + D.h * 0.35, D.w, D.h * 0.65, '#0a0d14');
    T('DELIVERIES', D.x + D.w / 2, D.y - 12, '#ffd780', 10, 'center', true);
    }
    _drawSupplyHold(ctx, R, b, F, T);                                   // her hold on the floor, then the robot in front (update220)
    _drawForklift(ctx, R, F);
    { const s = _lift.length ? `delivering — ${_lift.length} run${_lift.length > 1 ? 's' : ''} to go` : 'what you buy comes in at the door and goes up onto the rack';
      if (v60 && _tidy()) { ctx.font = '10px Share Tech Mono, monospace'; F(A.x + 8, A.y + A.h - 25, Math.ceil(ctx.measureText?.(s)?.width ?? 300) + 14, 17, 'rgba(4,6,10,0.72)'); }      // off the painted floor (update392)
      T(s, A.x + 14, A.y + A.h - (v60 && _tidy() ? 13 : 12), _lift.length ? '#ffd780' : v60 && _tidy() ? '#c0cfe0' : '#7d94b0', 10); }

    // ── THE COUNTER ──
    if (kit) UIKit.panel(ctx, C.x, C.y + 12, C.w, C.h - 12 - _foot(), { title: 'THE SHOP', icon: 'cart', accent: KIT_ACC.SUPPLY, glass: 0.88 });
    else {
    F(C.x, C.y, C.w, C.h, 'rgba(8,12,22,0.95)'); F(C.x, C.y, 3, C.h, '#ffd780');
    ctx.strokeStyle = '#ffd78066'; ctx.lineWidth = 1; ctx.strokeRect(C.x + 0.5, C.y + 0.5, C.w - 1, C.h - 1);
    T('THE SHOP', C.x + 14, C.y + 24, '#ffd780', 12, 'left', false, 'Orbitron');
    }
    const sel = _supplySel(g);
    const S = R.thing;
    F(S.x, S.y, S.w, S.h, 'rgba(18,22,36,0.95)');
    if (sel) {
      const iw = (sel.mask?.[0]?.length ?? sel.w) * P - SHELF_GAP, ih = (sel.mask?.length ?? sel.h) * P - SHELF_GAP;
      const sc = Math.min(1, (S.w - 8) / iw, (S.h - 8) / ih);       // a gun crate 3x3 just fits; nothing is drawn bigger
      ctx.save(); ctx.translate(S.x + S.w / 2, S.y + S.h / 2); ctx.scale(sc, sc);
      LootScreen.drawCargoItem(ctx, sel, -iw / 2, -ih / 2, 1, false, false);
      ctx.restore();
      const name = sel.meta && typeof getWeaponDef !== 'undefined' && getWeaponDef(sel.meta) ? getWeaponDef(sel.meta).label : sel.label;
      const TX = S.x + S.w + 8, TW = C.x + C.w - 10 - TX;
      T(_clip(ctx, `${name}${sel.damaged ? ' (spoiled)' : ''}`, TW), TX, C.y + 46, '#f0e2c0', 12, 'left', true);
      T(_supplySelWhere(sel), TX, C.y + 60, '#9db1c8', 9);
      if (sel.isVessel) T(`${Math.round(sel.litres)} of ${Math.round(sel.litresMax)} L in this one`, TX, C.y + 74, '#ffd780', 10);
      else if (sel.isStack) T(`${sel.qty} of ${sel.stackMax} in this one`, TX, C.y + 74, '#ffd780', 10);
      T(`~${sel.value('general')} CC at a broker`, TX, C.y + 88, '#1aff8c', 9);
      ctx.font = '9px Share Tech Mono, monospace'; ctx.fillStyle = '#a8b8cc';
      _wrap(ctx, sel.def.desc || '', C.x + 12, C.y + 105, C.w - 24, 11, 3);       // three lines, clear of the line under them (update392: a crew gun's last one lay on BUY ONTO THE SHELF)
    } else {
      if (_tidy()) UIKit.lineIcon(ctx, 'cargo', S.x + S.w / 2, S.y + S.h / 2, 34, 'rgba(255,215,128,0.35)');
      ctx.font = '10px Share Tech Mono, monospace'; ctx.fillStyle = '#9db1c8'; ctx.textAlign = 'left';
      _wrap(ctx, g.items.length ? 'Click anything on the shelf or in her hold to look at it here. Double-click moves it across.' : 'The shelf is empty. Buy below.',
            S.x + S.w + 8, C.y + 46, C.x + C.w - 18 - (S.x + S.w), 12, 5);
    }

    // buy onto the shelf — every line shows its own container, at its real size
    T('BUY ONTO THE SHELF', C.x + 12, C.y + 139, _tidy() ? '#4db8ff' : '#8aa0ba', 10, 'left', _tidy());      // a heading like the others on these sheets (update392)
    T(`${cap - used} free`, C.x + C.w - 12, C.y + 139, used >= cap ? '#ffd700' : '#7d94b0', 9, 'right');
    const stock = Base.supply();
    R.lines.forEach(L => {
      if (kit) UIKit.card(ctx, L.x, L.y, L.w, L.h, { accent: KIT_ACC.SUPPLY });
      else F(L.x, L.y, L.w, L.h, 'rgba(18,22,36,0.95)');
      const it = new CargoItem(SUPPLY_KEYS[L.kind]); it.qty = it.stackMax;
      if (it.h > 1 && it.w === 1) it.rot = 1;                             // lying on its side: one cell tall, the tile is low (update208)
      const iw = it.w * P - SHELF_GAP, ih = it.h * P - SHELF_GAP;
      /* the thing at most 90 × 30 on the card's left, inside its steel, clear of − (update361) */
      const sc = Math.min(1, 82 / iw, 30 / ih);
      const ix = L.x + 14 + Math.round((82 - iw * sc) / 2), iy = L.y + 26 + Math.round((30 - ih * sc) / 2);
      ctx.save(); ctx.scale(sc, sc);
      LootScreen.drawCargoItem(ctx, it, ix / sc, iy / sc, 1, false, false);
      ctx.restore();
      const price = Base.unitPrice(L.kind), n = buyQty(L.kind);
      T(`${L.label} — ${price} CC`, L.x + 14, L.y + 19, it.def.col, 10, 'left', true);
      const here = L.kind === 'fuel' ? `${stock.fuel * 10} L` : L.kind === 'air' ? `${stock.air ?? 0} L` : stock[L.kind];
      T(`${here} here`, L.x + L.w - 13, L.y + 19, '#9db1c8', 9, 'right');
      const room = used < cap, can = room && Base.cc() >= price * n;
      _btn(ctx, L.minus.x, L.minus.y, L.minus.w, L.minus.h, kit ? '' : '−', { act: n > 1 ? 'buyQty' : null, arg: [L.kind, -1], enabled: n > 1, col: '#4db8ff', font: '11px Share Tech Mono, monospace', icon: 'minus' });
      if (kit) { ctx.fillStyle = 'rgba(6,10,18,0.9)'; ctx.fillRect(L.qty.x + 1, L.qty.y, L.qty.w - 2, L.qty.h); }
      T(`${n}`, L.qty.x + L.qty.w / 2, L.qty.y + 17, '#e8f4ff', 12, 'center', true);
      _btn(ctx, L.plus.x, L.plus.y, L.plus.w, L.plus.h, kit ? '' : '+', { act: n < BUY_MAX ? 'buyQty' : null, arg: [L.kind, 1], enabled: n < BUY_MAX, col: '#4db8ff', font: '11px Share Tech Mono, monospace', icon: 'plus' });
      _btn(ctx, L.buy.x, L.buy.y, L.buy.w, L.buy.h, `BUY — ${price * n} CC`, { act: can ? 'buy' : null, arg: [L.kind, n], enabled: can, col: '#1aff8c', font: '11px Share Tech Mono, monospace', icon: 'cart' });
    });
  }

  /* ── HER HOLD, BESIDE THE SHELF (update211) ── what goes on the trip, packed while you watch: a
     double-click on the shelf puts it in, a double-click in the hold puts it back; the full packing
     screen (rotate, split) is one button away. */
  let _supplyClick = null;        // { arg, t } — the last click on a thing, for the double-click
  const _supplyNow = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
  function _supplySel(g) {
    if (typeof _shelfSel === 'string' && _shelfSel.startsWith('h:')) { const h = _hold; return h?.items.find(it => 'h:' + _placeOf(it) === _shelfSel) ?? null; }
    return g.items.find(it => _placeOf(it) === _shelfSel) ?? null;
  }
  function _supplySelWhere(sel) {
    const inHold = typeof _shelfSel === 'string' && _shelfSel.startsWith('h:');
    return inHold ? `${sel.w}×${sel.h} · in her hold` : `${sel.w}×${sel.h} · bay ${sel.x + 1}, level ${String.fromCharCode(65 + sel.y)}`;
  }
  /** One thing across: shelf → hold (`toHold`) or hold → shelf. Stacks top up first. */
  function _supplyMove(it, from, to) {
    for (const t of to.items) { if (CargoGrid.canMerge?.(it, t)) { CargoGrid.merge(it, t); if (it.qty <= 0) break; } }
    if (it.qty > 0 || !it.isStack) {
      if (from.items.includes(it)) from.remove(it);
      if (!to.autoPlace(it)) { from.autoPlace(it); return false; }
    } else if (from.items.includes(it)) from.remove(it);
    return true;
  }
  /* ── COMBINE ALIKE (update220) ── in one grid: part stacks of a kind topped up (`consolidate`), bottles of a gas
     poured from the emptiest into the fullest (`CargoGrid.pour`) — an empty bottle goes. Returns what moved. */
  function _combineIn(g) {
    if (!g) return 0;
    let moved = g.consolidate?.() ?? 0;
    const kinds = [...new Set(g.items.filter(it => it.isVessel && !it.damaged).map(it => it.def.kind))];
    kinds.forEach(k => {
      const vs = () => g.items.filter(it => it.isVessel && !it.damaged && it.def.kind === k);
      let guard = 64;
      while (guard-- > 0) {
        const list = vs().sort((a, b) => b.qty / b.stackMax - a.qty / a.stackMax || b.stackMax - a.stackMax);
        const dst = list.find(v => v.room > 0);
        const src = [...list].reverse().find(v => v !== dst && v.qty > 0 && CargoGrid.canPour(v, dst));
        if (!dst || !src || list.indexOf(src) <= list.indexOf(dst)) break;
        const m = CargoGrid.pour(src, dst);
        if (m <= 0) break;
        moved += m;
        if (src.qty <= 0) g.remove(src);
      }
    });
    return moved;
  }
  /** How many things COMBINE ALIKE would do on the shelf and in her hold — 0: the button is dark. */
  function supplyCombinable() {
    if (typeof CargoGrid === 'undefined') return 0;
    const g = Base.warehouseGrid(); if (!g) return 0;
    const count = (grid) => { if (!grid) return 0; const c = CargoGrid.deserialise(grid.serialise()), n0 = c.items.length;
      const m = _combineIn(c); return m > 0 ? Math.max(1, n0 - c.items.length) : 0; };
    return count(g) + count(_hold);
  }
  function supplyCombine() {
    const g = Base.warehouseGrid();
    if (!g) return { ok: false, message: 'Nothing to combine.' };
    const n0 = g.items.length + (_hold?.items.length ?? 0);
    const m = _combineIn(g) + _combineIn(_hold);
    if (m <= 0) return { ok: false, message: 'Nothing to combine.' };
    Base.commitWarehouse(g); if (_hold) Base.commitPackedHold?.(_hold); _syncStore();
    _shelfSel = null;
    const gone = n0 - g.items.length - (_hold?.items.length ?? 0);
    return { ok: true, message: gone > 0 ? `Combined — ${gone} container${gone > 1 ? 's' : ''} freed.` : 'Topped up.' };
  }

  /* THE ROBOT CARRIES IT ACROSS TOO (update220, jj: "zrób, że animacja podnośnika działa również na magazyn statku"):
     a move between the shelf and her hold is booked at once; the robot takes it off the one and puts it on the
     other. `from`/`to` are 'rack' or 'hold', places in their grids. */
  function _carry(it, fromKind, fromPlace, toKind, toGrid) {
    if (_lift.length >= LIFT.MAX || !it) return;
    const dst = toGrid?.items.includes(it) ? it : null;
    if (!dst) return;                                                   // poured into another one: nothing to carry
    const [fx, fy] = fromPlace.split(',').map(Number);
    _lift.push({ id: (toKind === 'hold' ? 'h:' : '') + _placeOf(it), fresh: true, key: it.defKey, meta: it.meta ?? null,
                 qty: it.isStack ? it.qty : 1, x: it.x, y: it.y, rot: it.rot ?? 0, t: 0,
                 from: { kind: fromKind, x: fx, y: fy }, to: toKind });
  }
  function supplyToHold(place) {
    if (!_hold) _buildHold();
    const g = Base.warehouseGrid(), it = g?.items.find(q => _placeOf(q) === place);
    if (!it || !_hold) return { ok: false, message: 'Nothing there.' };
    if (!_supplyMove(it, g, _hold)) return { ok: false, message: 'Her hold is full.' };
    Base.commitWarehouse(g); Base.commitPackedHold?.(_hold); _syncStore();
    _carry(it, 'rack', place, 'hold', _hold);
    _shelfSel = null;
    return { ok: true, message: `${it.label} — into her hold.` };
  }
  function supplyToShelf(place) {
    const g = Base.warehouseGrid(), it = _hold?.items.find(q => _placeOf(q) === place);
    if (!it || !g) return { ok: false, message: 'Nothing there.' };
    if (!_supplyMove(it, _hold, g)) return { ok: false, message: 'No room on the shelf.' };
    Base.commitWarehouse(g); Base.commitPackedHold?.(_hold); _syncStore();
    _carry(it, 'hold', place, 'rack', g);
    _shelfSel = null;
    return { ok: true, message: `${it.label} — back on the shelf.` };
  }
  function _drawSupplyHold(ctx, R, b, F, T) {
    if (!_hold) _buildHold();
    /* her hold stands in the hall, on the shelf's floor and at its height (update220): the loading cradle — a
       green frame on legs — with the hold's cells in it; what it says and PACK THE HOLD over it */
    const H = R.holdPanel, K = R.hold, P = K.pitch;
    const kit = _kit && typeof UIKit !== 'undefined';                  // the kit (update337): a glass panel of its own
    const shipDef = b.ships[_shipIdx] ? SHIP_CATALOG[b.ships[_shipIdx].key] : null;
    if (kit) {
      UIKit.panel(ctx, H.x - 4, H.y + 12, H.w + 4, R.area.y + R.area.h - H.y - 12 - _foot(), { title: 'HER HOLD', icon: 'cargo', accent: '#1aff8c', glass: 0.78 });
      T(shipDef ? `the ${shipDef.label}` : 'no ship in the hangar', H.x + H.w - (_trimOn() ? 17 : 10), H.y + 30, '#9db1c8', 10, 'right');
    } else {
      F(H.x - 7, H.y + 6, 1, R.floor - H.y - 6, '#1aff8c33');
      T('HER HOLD', H.x + 10, H.y + 22, '#1aff8c', 13, 'left', false, 'Orbitron');
      T(shipDef ? `the ${shipDef.label}` : 'no ship in the hangar', H.x + 104, H.y + 21, '#9db1c8', 10);
    }
    if (!_hold) return;
    T(`${_hold.usedCells()} / ${_hold.capacity} cells · double-click: back on the shelf`, H.x + (_trimOn() ? 13 : 10), H.y + (kit ? 50 : 40), '#8aa0ba', 9);
    F(K.x - 10, K.y - 10, K.w + 20, K.h + 20, 'rgba(6,20,14,0.9)');
    ctx.strokeStyle = '#1aff8c88'; ctx.lineWidth = 2; ctx.strokeRect(K.x - 9, K.y - 9, K.w + 18, K.h + 18);
    F(K.x - 6, K.y + K.h + 10, 6, R.floor - (K.y + K.h + 10), '#2a4a3a'); F(K.x + K.w, K.y + K.h + 10, 6, R.floor - (K.y + K.h + 10), '#2a4a3a');
    for (let y = 0; y < K.rows; y++) for (let x = 0; x < K.cols; x++) F(K.x + x * P, K.y + y * P, K.cell, K.cell, 'rgba(18,22,36,0.95)');
    _hold.items.forEach(it => {
      if (_onForks('h:' + _placeOf(it))) return;                       // still on the robot's forks (update220)
      const px = K.x + it.x * P, py = K.y + it.y * P;
      const w = (it.mask?.[0]?.length ?? it.w) * P - SHELF_GAP, h = (it.mask?.length ?? it.h) * P - SHELF_GAP;
      LootScreen.drawCargoItem(ctx, it, px, py, 1, false, 'h:' + _placeOf(it) === _shelfSel);
      _tipZones.push({ x: px, y: py, w: (it.mask?.[0]?.length ?? it.w) * P - SHELF_GAP, h: (it.mask?.length ?? it.h) * P - SHELF_GAP, item: it });
      _zones.push({ x: px, y: py, w, h, act: 'holdPick', arg: _placeOf(it) });
    });
    const p = _holdSummary(), y0 = R.pack.y + R.pack.h + 22;
    if (kit && _tidy()) [['he2', 'He2', `${p.fuel * 10} L`, '#ff6b7a'], ['missile', 'MISSILES', p.missiles, '#ffb347'], ['medkit', 'MEDKITS', _hold.countOf('heal') ?? 0, '#1aff8c'],
      ['ration', 'RATIONS', _hold.countOf('food') ?? 0, '#ffd780']].forEach(([ic, k, v, c], i) => {
      const x = H.x + 12 + (i % 2) * 150, y = y0 + 2 + Math.floor(i / 2) * 24;
      UIKit.icon(ctx, ic, x + 8, y - 4, 17, c); T(String(v), x + 22, y + 1, c, 14, 'left', true);
      T(k, x + 28 + (ctx.measureText?.(String(v))?.width ?? 10), y + 1, '#9db1c8', 10);
    });
    else [['He2 PACKED', `${p.fuel * 10} L`, '#ff6b7a'], ['MISSILES', p.missiles, '#ffb347'], ['MEDKITS', _hold.countOf('heal') ?? 0, '#1aff8c'],
     ['RATIONS', _hold.countOf('food') ?? 0, '#ffd780']].forEach(([k, v, c], i) => {
      const x = H.x + 10 + (i % 2) * 150, y = y0 + Math.floor(i / 2) * 18;
      T(k, x, y, '#8aa0ba', 9); T(String(v), x + 84, y, c, 11, 'left', true);
    });
    _btn(ctx, R.pack.x, R.pack.y, R.pack.w, R.pack.h, 'PACK THE HOLD  ▶',
         { act: 'warehouse', col: '#ffd780', font: '11px Orbitron, monospace', sub: `rotate, split · hold ${p.cells}/${p.cap}`, main: kit, icon: kit ? 'cargo' : null });
  }

  /** The loader robot (a forklift until update211): out of the door with the load, up to its place, down, back. */
  function _drawForklift(ctx, R, F) {
    const run = _lift[0], P = R.rack.pitch, CELL = R.rack.cell, D = R.door, FL = R.floor;
    ctx.save(); ctx.beginPath(); ctx.rect(R.area.x, R.area.y, R.area.w, R.area.h); ctx.clip();      // it stays in its hall (update211)
    const home = D.x - 24, low = FL - 14;
    let item = null, fx = home, forkY = low;
    if (run) {
      item = new CargoItem(run.key, run.meta); item.qty = Math.max(1, run.qty); item.rot = run.rot;
      const ih = (item.mask?.length ?? item.def.h) * P - SHELF_GAP, iw = (item.mask?.[0]?.length ?? item.def.w) * P - SHELF_GAP;
      /* where a place is: on the rack or in her hold (update220: the robot works both) */
      const spot = (kind, x, y) => {
        if (kind === 'hold') { const K = R.hold; return { x: K.x + x * P, y: K.y + y * P }; }
        const d = _rackXY(R, x, y); return { x: Utils.clamp(d.x, R.rack.x, R.rack.x + R.rack.w - CELL), y: d.y };
      };
      const src = run.from ? spot(run.from.kind, run.from.x, run.from.y) : null;
      const dst = spot(run.to ?? 'rack', run.x, run.y);
      const sx = src ? src.x + 2 : home, sUp = src ? src.y + ih : low, dx = dst.x + 2, dUp = dst.y + ih;
      const t = run.t, k = (a, b) => Utils.clamp((t - a) / (b - a), 0, 1);
      if (t < 0.2)       { fx = home + (sx - home) * k(0, 0.2); item = src ? null : item; }                 // to the load
      else if (t < 0.35) { fx = sx; forkY = low + (sUp - low) * k(0.2, 0.35); item = src ? null : item; }   // up under it
      else if (t < 0.45) { fx = sx; forkY = sUp + (low - sUp) * k(0.35, 0.45); }                           // lifted off, down
      else if (t < 0.6)  { fx = sx + (dx - sx) * k(0.45, 0.6); }                                           // across
      else if (t < 0.72) { fx = dx; forkY = low + (dUp - low) * k(0.6, 0.72); }                            // up to its place
      else if (t < 0.78) { fx = dx; forkY = dUp - 6 * k(0.72, 0.78); item = null; }                       // set down, off the beam
      else               { fx = dx + (home - dx) * k(0.78, 1); item = null; }                              // home
      if (src && t < 0.35) {                                                                              // still where it stood
        const ghost = new CargoItem(run.key, run.meta); ghost.qty = Math.max(1, run.qty); ghost.rot = run.rot;
        LootScreen.drawCargoItem(ctx, ghost, src.x, src.y, 1, false, false);
      }
      if (t >= 0.45 && t < 0.78) {                                                                        // where it is going
        ctx.setLineDash([3, 3]); ctx.strokeStyle = '#1aff8c'; ctx.lineWidth = 1.2;
        ctx.strokeRect(dst.x - 1.5, dst.y - 1.5, iw + 3, ih + 3); ctx.setLineDash([]);
      }
    }
    const mx = fx + CELL + 4, bx = mx + 8;
    const ih = item ? (item.mask?.length ?? 1) * P - SHELF_GAP : 0;
    const top = Math.min(forkY - ih - 6, FL - 110);
    F(mx, top, 6, FL - top - 4, '#3a3a3a'); F(mx + 1, top, 1, FL - top - 4, '#6a6a6a');          // the mast
    F(fx - 2, forkY, CELL + 8, 3, '#8a8a8a');                                                     // the forks
    if (item) LootScreen.drawCargoItem(ctx, item, fx, forkY - ih + SHELF_GAP - 4, 1, true, false);
    /* A LOADER ROBOT, NOT A FORKLIFT (update211, jj: "zamiast wózka widłowego coś lepszego — robot
       automatyczny na wzór wózka; grafiki później"): tracks, a squat body, a head with one eye that
       glows while it works; the mast and forks are its lifting arm */
    ctx.fillStyle = '#1a1d24'; ctx.beginPath(); ctx.roundRect(bx - 2, FL - 18, 62, 14, 7); ctx.fill();          // the tracks
    for (let k = 0; k < 6; k++) { ctx.fillStyle = '#3a3f4c'; ctx.beginPath(); ctx.arc(bx + 6 + k * 10, FL - 11, 3, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#c87a2a'; ctx.beginPath(); ctx.roundRect(bx + 2, FL - 46, 54, 30, 6); ctx.fill();         // the body
    F(bx + 2, FL - 46, 54, 3, '#ffb050');
    for (let k = 0; k < 4; k++) F(bx + 8 + k * 12, FL - 36, 7, 3, '#7a4a18');                                     // vents
    F(bx + 22, FL - 56, 14, 10, '#3a3f4c');                                                                     // the neck
    ctx.fillStyle = '#d8dee8'; ctx.beginPath(); ctx.roundRect(bx + 14, FL - 74, 30, 20, 6); ctx.fill();         // the head
    ctx.fillStyle = '#10141c'; ctx.beginPath(); ctx.roundRect(bx + 18, FL - 70, 22, 10, 4); ctx.fill();         // its visor
    const eye = run && Math.floor(_blink * 4) % 2 ? '#1aff8c' : run ? '#7affc8' : '#2a6a4a';                   // the eye glows while it works
    ctx.fillStyle = eye; ctx.beginPath(); ctx.arc(bx + 29 + (run ? Math.sin(_blink * 3) * 5 : 0), FL - 65, 3, 0, Math.PI * 2); ctx.fill();
    F(bx + 28, FL - 82, 2, 8, '#8a8a8a'); ctx.fillStyle = run && Math.floor(_blink * 4) % 2 ? '#ffd040' : '#7a5a10';
    ctx.beginPath(); ctx.arc(bx + 29, FL - 83, 2.5, 0, Math.PI * 2); ctx.fill();                               // the beacon
    ctx.restore();
  }

  // ── Tab: MEMORIAL ───────────────────────────────────────
  /* A hill on the moon, and a cross for everyone who did not come back.
     Cannon Fodder had it right: a list of the dead is an inventory, but
     a hillside that visibly fills up over a campaign is a memorial.
     Hover a cross to read who is under it. */

  let _graveZones = [];      // {x,y,w,h,g} — rebuilt every draw, for hover

  /* THE HILL ON THE SKARP (update149) — jj sent a picture of a cemetery
     on an escarpment, then: "nowy wygląd wzgórza, ale stary system
     nagrobków, plus latarnia". The painting is TownView's: terraces of
     the colony's old stones going up the hill, dark; our plot on the
     lower terraces, cleared and kerbed; the monument at the cliff edge.
     The markers on our plot are the ones this screen always drew —
     cross, headstone, pillar, monument, the cat's paw, the enemy's
     stake — each with a lantern lit beside it. The plot grows a terrace
     at a time as the dead come home. */
  const GRAVE_SCALE = 1.45;
  const _buriedGraves = () => ((typeof Save !== 'undefined' && Save.getGraveyard)
    ? Save.getGraveyard() : []).filter(g => g && g.buried);

  /** The hill itself, under the title and the tabs. */
  function _drawHillBack(ctx, W, H) {
    if (typeof TownView !== 'undefined') TownView.drawHill(ctx, _buriedGraves().length, Base.nightLevel?.() ?? 0);   // night too (update294)
    // the title and the tabs sit on a dark band over the sky
    const fade = ctx.createLinearGradient(0, 50, 0, 120);
    fade.addColorStop(0, 'rgba(4,6,12,0.70)'); fade.addColorStop(1, 'rgba(4,6,12,0)');
    ctx.fillStyle = fade; ctx.fillRect(0, 50, W, 70);
  }

  function _drawMemorial(ctx, W, H) {
    _graveZones = [];
    /* ── A CROSS MEANS A GRAVE, AND A GRAVE NEEDS A BODY (update74)
     *
     * The hill used to plant one for EVERY name in the graveyard,
     * including the men nobody carried home — so the same crewman got
     * a headstone here AND a line in NOT RECOVERED two feet to the
     * right, which is the game contradicting itself on one screen.
     *
     * `buried` is written by `Save.markBuried` at the dock, when a
     * body bag actually comes off the ship. The two panels are
     * complementary now: crosses for the ones who came back, a list
     * for the ones who did not, and every name appears exactly once.
     */
    const graves = _buriedGraves();

    // ── our plot: a marker and a lantern for each, back rows first ──
    const slots = (typeof TownView !== 'undefined')
      ? TownView.hillSlots(graves.length)
      : graves.map((g, i) => ({ x: 120 + (i % 24) * 42, y: 690 - Math.floor(i / 24) * 48 }));
    const placed = slots.map((p, i) => ({ p, g: graves[i] }))
      .sort((a, b2) => a.p.y - b2.p.y);
    const hill3 = typeof IsoBase !== 'undefined' && IsoBase.hillHas?.();      // (update412)
    placed.forEach(({ p, g }) => {
      const S = GRAVE_SCALE * (p.s ?? 1);                       // its place's own size (update387)
      const z = { x: Math.round(p.x - 10 * S), y: Math.round(p.y - 27 * S), w: Math.round(20 * S), h: Math.round(31 * S), g };
      const hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, z.x, z.y, z.w, z.h);
      if (hill3) { const kind = GRAVE_ART[_graveArtKey(g)] ?? 'cross'; if (IsoBase.grave(ctx, kind, p.x, p.y, hot)) { if (!g?.enemy && typeof crewColor === 'function') { ctx.fillStyle = hot ? '#ffd700' : crewColor(g); ctx.fillRect(p.x - 3.5, p.y - 3, 7, 1.8); } _graveZones.push(z); return; } }
      if (typeof TownView !== 'undefined') TownView.lantern(ctx, p.x, p.y, _blink, hot, p.s ?? 1);
      ctx.save();
      ctx.translate(p.x, p.y);
      if (p.tilt) ctx.rotate(p.tilt);
      ctx.scale(S, S);
      _drawGrave(ctx, 0, 0, hot, g);
      ctx.restore();
      _graveZones.push(z);
    });

    // ── heading ──
    ctx.textAlign = 'left';
    if (!_tidy()) {                                             // the header says it already (update392)
    ctx.fillStyle = '#ffb84a';
    ctx.font = '13px Orbitron, monospace';
    ctx.fillText('THE HILL', 40, 232);
    }
    ctx.fillStyle = '#c4b08c';                                        // under the planet, not across it (update375)
    ctx.font = '11px Share Tech Mono, monospace';
    /* And the heading counts what is actually on the hill. It said
       "never came home" while drawing a stone for everybody, which was
       the same contradiction written out in words. */
    /* Ours and theirs counted apart (update93a): an NN stake is not one
       of the men this line is about. */
    const ours = graves.filter(g => !g.enemy).length, nn = graves.length - ours;
    /* short lines, one under another: the hill's edge begins 210 px from here (update391) */
    const said = graves.length ? [`${ours} brought home and buried.`, ...(nn ? [`${nn} of theirs, no name.`] : []), 'Hover a marker to read the name.']
                               : ['Nobody is buried here yet.', 'Keep it that way.'];
    if (_tidy()) {                                              // on glass, not on the ridge behind it (update392)
      const w = Math.max(...said.map(s => ctx.measureText?.(s)?.width ?? s.length * 6)) + 26;
      UIKit.panel(ctx, 30, 232, w, 14 + said.length * 16, { accent: '#ffb84a', glass: 0.8 });
      ctx.font = '11px Share Tech Mono, monospace'; ctx.textAlign = 'left';
      said.forEach((s, i) => { ctx.fillStyle = i ? '#c4b08c' : '#ffe0a8'; ctx.fillText(s, 43, 250 + i * 16); });
    } else
    said.forEach((s, i) => ctx.fillText(s, 40, 250 + i * 15));
    if (graves.length > slots.length) {
      ctx.fillStyle = '#8aa0ba';
      ctx.fillText(`(${graves.length - slots.length} more lie further up the hill)`, 40, 251 + said.length * 15);
    }

    /* ── WHO NEVER CAME BACK (update68) ──────────────────────
     *
     * A stone on the hill says a man died. It does NOT say whether
     * anybody carried him home — and a commander lost with his ship
     * had no stone at all until this package, so a player could lose
     * four of them across a campaign with nothing anywhere to show it.
     *
     * The player asked for a list, and this is it: read straight off
     * the graveyard by the one field a burial writes. Not a second
     * register of the dead — the same list, filtered. On the hill
     * (update149) it hangs on the cliff, bottom right.
     */
    {
      const lost = (typeof Save !== 'undefined' && Save.notRecovered)
        ? Save.notRecovered() : [];
      const LW = 220;
      const x = W - LW - 40;
      const rowH = 15;
      const rows = Math.min(lost.length, 14);
      const boxH = 44 + Math.max(1, rows + (lost.length > rows ? 1 : 0)) * rowH;
      const y0 = H - 78 - boxH + 34;                                          // clear of TOWN under it (update375)
      if (_tidy()) UIKit.panel(ctx, x - 12, y0 - 34, LW + 24, boxH, { accent: '#ffb84a', glass: 0.86 });      // update392
      else {
      ctx.fillStyle = 'rgba(6,8,14,0.86)';
      ctx.fillRect(x - 12, y0 - 34, LW + 24, boxH);
      ctx.strokeStyle = 'rgba(138,122,82,0.35)'; ctx.lineWidth = 1;
      ctx.strokeRect(x - 11.5, y0 - 33.5, LW + 23, boxH - 1);
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = _tidy() ? '#e0b86a' : '#8a7a52';
      ctx.font = '11px Orbitron, monospace';
      ctx.fillText('NOT RECOVERED', x, y0 - 14);

      if (!lost.length) {
        ctx.fillStyle = _tidy() ? '#9db1c8' : '#5a6478';
        ctx.font = '10px Share Tech Mono, monospace';
        ctx.fillText('Everybody came home.', x, y0 + 4);
      } else {
        lost.slice(0, rows).forEach((g, i) => {
          const y = y0 + 4 + i * rowH;
          /* A cat, a commander and a hand read differently — losing an
             animal is not losing your commander, and a list that made
             them look the same would be worse than no list. */
          const mark = g.commander ? '★' : g.pet ? '✦' : '·';
          ctx.fillStyle = g.commander ? '#ffd700' : g.pet ? '#c8a06a' : '#9db1c8';
          ctx.font = '10px Share Tech Mono, monospace';
          ctx.fillText(mark, x, y);
          ctx.fillStyle = g.commander ? '#e8d9a8' : '#98a0b8';
          ctx.fillText(_clip(ctx, g.name || 'Unknown', LW - 74), x + 12, y);
          ctx.textAlign = 'right';
          ctx.fillStyle = '#5a5f6e';
          ctx.fillText(g.sector ? `sec ${g.sector}` : '—', x + LW, y);
          ctx.textAlign = 'left';
        });
        if (lost.length > rows) {
          ctx.fillStyle = '#5a6478';
          ctx.font = '9px Share Tech Mono, monospace';
          ctx.fillText(`…and ${lost.length - rows} more`, x, y0 + 4 + rows * rowH);
        }
      }
    }

    // ── the hovered stone's story ──
    const hovered = _graveZones.find(z =>
      Utils.pointInRect(Input.mouse.x, Input.mouse.y, z.x, z.y, z.w, z.h));
    if (hovered) _drawGraveCard(ctx, hovered, 0, 56, W, H - 56);
  }

  /**
   * How much of a soldier was this?
   *
   * Kills weigh most, then victories he was aboard for, then simply
   * having been there. It decides which marker goes over him — a hill
   * where every cross is identical says nothing about who is under it.
   */
  function _heroScore(g) {
    const mastered = Object.values(g.skills || {})
      .filter(v => (v?.level ?? 0) >= ((typeof MAX_SKILL_LEVEL !== 'undefined') ? MAX_SKILL_LEVEL : 3)).length;
    return (g.kills ?? 0) * 3 + (g.wins ?? 0) * 2 + (g.battles ?? 0)
         + (g.escapes ?? 0) + mastered * 2;
  }

  const GRAVE_TIERS = [
    { min: 0,  key: 'cross',   label: 'hand'    },
    { min: 4,  key: 'slab',    label: 'rating'  },
    { min: 10, key: 'obelisk', label: 'veteran' },
    { min: 20, key: 'monument',label: 'hero'    },
  ];
  /* THE CAT GETS ITS OWN LADDER (update45).
     A cat has no battles won, no skills mastered and no ship actions,
     so the crew's hero score puts every animal that ever flew under
     the lowest marker in the yard — a rookie's cross for a cat that
     cleared four hulls of vermin. It is measured on the only thing it
     ever did: what it caught. */
  const CAT_GRAVE_TIERS = [
    { min: 0,  key: 'paw',    label: "ship's cat" },
    { min: 3,  key: 'ratter', label: 'duct cat'   },   // the key stays; no rats on the Moon since update293
    { min: 8,  key: 'hunter', label: 'hunter'     },
    { min: 16, key: 'legend', label: 'legend'     },
  ];
  function _isCatGrave(g) { return !!CORP_DEFS[g?.race]?.pet; }

  function _graveTier(g) {
    if (_isCatGrave(g)) {
      const k = g.kills ?? 0;
      let t = CAT_GRAVE_TIERS[0];
      CAT_GRAVE_TIERS.forEach(x => { if (k >= x.min) t = x; });
      return t;
    }
    const sc = _heroScore(g);
    let t = GRAVE_TIERS[0];
    GRAVE_TIERS.forEach(x => { if (sc >= x.min) t = x; });
    return t;
  }

  /** A cat's marker: a paw cut into the stone, bigger the more it
   *  caught. Nothing like the crosses and obelisks around it — you
   *  should be able to find it on the hill at a glance. */
  function _drawCatGrave(ctx, x, y, hot, g, tier) {
    const scale = { paw: 0.8, ratter: 1.0, hunter: 1.2, legend: 1.45 }[tier.key] ?? 1;
    ctx.save();
    ctx.fillStyle = hot ? 'rgba(200,216,240,0.30)' : 'rgba(10,14,22,0.55)';
    ctx.beginPath(); ctx.ellipse(x, y + 1, 9, 3.5, 0, 0, Math.PI * 2); ctx.fill();

    const col = hot ? '#ffd700' : (crewColor ? crewColor(g) : '#c8d8f0');
    // A low rounded stone…
    ctx.fillStyle = '#20283a';
    ctx.beginPath();
    ctx.roundRect(x - 7 * scale, y - 13 * scale, 14 * scale, 13 * scale, 5 * scale);
    ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x - 7 * scale, y - 13 * scale, 14 * scale, 13 * scale, 5 * scale);
    ctx.stroke();

    // …with a paw print on it: pad and four toes.
    ctx.fillStyle = col;
    const py2 = y - 5 * scale;
    ctx.beginPath(); ctx.ellipse(x, py2, 2.6 * scale, 2.1 * scale, 0, 0, Math.PI * 2); ctx.fill();
    [[-3.1, -3.6], [-1.1, -5.0], [1.1, -5.0], [3.1, -3.6]].forEach(([tx, ty]) => {
      ctx.beginPath();
      ctx.ellipse(x + tx * scale, py2 + ty * scale, 1.1 * scale, 1.35 * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  /** One marker. Four kinds, by service record; lit when hovered. */
  /* ── AN ENEMY'S GRAVE (update93a) ─────────────────────────
   * The player: "grafika musi się różnić tak, żeby było widać, że to
   * ciało wroga". Nothing like our stones — a bare stake with a board
   * nailed across it, in the enemy's red, and NN burnt into the board.
   * No corporation dot: nobody knew whose he was. */
  const ENEMY_GRAVE_COL = '#ff4444';
  function _drawEnemyGrave(ctx, x, y, hot) {
    ctx.save();
    ctx.fillStyle = hot ? 'rgba(255,68,68,0.28)' : 'rgba(10,14,22,0.55)';
    ctx.beginPath(); ctx.ellipse(x, y + 1, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
    // the stake, leaning a little
    ctx.strokeStyle = hot ? '#ffd700' : '#7a3a3a';
    ctx.lineWidth = hot ? 2.2 : 1.8;
    ctx.beginPath(); ctx.moveTo(x + 1, y); ctx.lineTo(x - 1, y - 18); ctx.stroke();
    // the board across it, crooked
    ctx.save();
    ctx.translate(x - 1, y - 14);
    ctx.rotate(-0.12);
    ctx.fillStyle = '#2a1416';
    ctx.fillRect(-8, -5, 16, 9);
    ctx.strokeStyle = hot ? '#ffd700' : ENEMY_GRAVE_COL;
    ctx.lineWidth = 1;
    ctx.strokeRect(-8, -5, 16, 9);
    ctx.fillStyle = hot ? '#ffd700' : ENEMY_GRAVE_COL;
    ctx.font = '7px Share Tech Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('NN', 0, 2.5);
    ctx.restore();
    ctx.restore();
  }

  /* THE STONES FROM GPT (update353, jj 16.12 17:21: „dodaję nagrobki", prompts v56; tools/v56/cut_graves.py): each kind of
     marker its picture, half its file's size on screen, its foot on the terrace. With no picture the drawn ones below. */
  const GRAVE_ART = { cross: 'cross', slab: 'slab', obelisk: 'obelisk', monument: 'monument',
                      paw: 'cat_paw', ratter: 'cat_fish', hunter: 'cat_shape', legend: 'cat_statue', enemy: 'enemy', robot: 'robot' };
  function _graveArtKey(g) { return g?.enemy ? 'enemy' : g?.robot ? 'robot' : _graveTier(g).key; }
  function _drawGraveArt(ctx, x, y, hot, g) {
    const im = _art('grave_' + (GRAVE_ART[_graveArtKey(g)] ?? 'cross'));
    if (!im) return false;
    const k = 0.5 / GRAVE_SCALE, w = im.width * k, h = im.height * k;
    ctx.save();
    ctx.fillStyle = hot ? 'rgba(255,215,0,0.30)' : 'rgba(6,8,14,0.55)';
    ctx.beginPath(); ctx.ellipse(x, y + 0.5, w * 0.5, 2.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(im, x - w / 2, y - h + 1, w, h);
    if (hot) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35; ctx.drawImage(im, x - w / 2, y - h + 1, w, h); }
    ctx.restore();
    /* whose he was: a fleck of his house's colour at the foot (not an enemy's — nobody knew) */
    if (!g?.enemy && typeof crewColor === 'function') {
      ctx.fillStyle = hot ? '#ffd700' : crewColor(g);
      ctx.fillRect(x - 2.5, y - 1.2, 5, 1.6);
    }
    return true;
  }

  function _drawGrave(ctx, x, y, hot, g) {
    if (_drawGraveArt(ctx, x, y, hot, g)) return;            // update353
    if (g && g.enemy) { _drawEnemyGrave(ctx, x, y, hot); return; }
    const tier = _graveTier(g);
    if (_isCatGrave(g)) { _drawCatGrave(ctx, x, y, hot, g, tier); return; }
    ctx.save();
    // mound
    ctx.fillStyle = hot ? 'rgba(200,216,240,0.30)' : 'rgba(10,14,22,0.55)';
    ctx.beginPath(); ctx.ellipse(x, y + 1, 9, 3.5, 0, 0, Math.PI * 2); ctx.fill();

    const corp = hot ? '#ffd700' : (crewColor ? crewColor(g) : '#c8d8f0');
    const stone = hot ? '#ffd700' : 'rgba(200,216,240,0.75)';
    ctx.strokeStyle = stone;
    ctx.fillStyle   = hot ? 'rgba(255,215,0,0.18)' : 'rgba(200,216,240,0.14)';
    ctx.lineWidth   = hot ? 2.2 : 1.6;

    if (tier.key === 'cross') {
      // A green hand: two sticks lashed together.
      ctx.beginPath();
      ctx.moveTo(x, y);          ctx.lineTo(x, y - 17);
      ctx.moveTo(x - 5, y - 11); ctx.lineTo(x + 5, y - 11);
      ctx.stroke();
      ctx.fillStyle = corp;
      ctx.beginPath(); ctx.arc(x, y - 11, hot ? 2.4 : 1.7, 0, Math.PI * 2); ctx.fill();

    } else if (tier.key === 'slab') {
      // A proper headstone: round-topped slab with a carved cross.
      ctx.beginPath();
      ctx.moveTo(x - 6, y);
      ctx.lineTo(x - 6, y - 12);
      ctx.arc(x, y - 12, 6, Math.PI, 0);
      ctx.lineTo(x + 6, y);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = corp; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y - 5);      ctx.lineTo(x, y - 15);
      ctx.moveTo(x - 3, y - 12); ctx.lineTo(x + 3, y - 12);
      ctx.stroke();

    } else if (tier.key === 'obelisk') {
      // A veteran gets a pillar and a plinth.
      ctx.beginPath();
      ctx.moveTo(x - 4.5, y - 2); ctx.lineTo(x - 3, y - 20);
      ctx.lineTo(x, y - 25);      ctx.lineTo(x + 3, y - 20);
      ctx.lineTo(x + 4.5, y - 2); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = stone;
      ctx.fillRect(x - 7, y - 3, 14, 3);
      ctx.fillStyle = corp;
      ctx.beginPath(); ctx.arc(x, y - 15, hot ? 2.4 : 1.8, 0, Math.PI * 2); ctx.fill();

    } else {
      // A hero: a winged stone with a star and a laurel at its foot.
      ctx.beginPath();
      ctx.moveTo(x - 5, y - 2); ctx.lineTo(x - 5, y - 18);
      ctx.lineTo(x, y - 26);    ctx.lineTo(x + 5, y - 18);
      ctx.lineTo(x + 5, y - 2); ctx.closePath();
      ctx.fill(); ctx.stroke();
      // A laurel around the stone, not wings — at this size wings read
      // as little arms and the marker looked like a toy robot.
      ctx.lineWidth = hot ? 1.8 : 1.3;
      ctx.beginPath();
      ctx.moveTo(x - 9, y - 2);  ctx.quadraticCurveTo(x - 12, y - 16, x - 3, y - 25);
      ctx.moveTo(x + 9, y - 2);  ctx.quadraticCurveTo(x + 12, y - 16, x + 3, y - 25);
      ctx.stroke();
      ctx.lineWidth = hot ? 2.2 : 1.6;
      ctx.fillStyle = stone;
      ctx.fillRect(x - 8, y - 3, 16, 3);
      // the star
      ctx.fillStyle = hot ? '#ffd700' : '#ffd700';
      ctx.font = '10px Share Tech Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('★', x, y - 12);
      ctx.textAlign = 'left';
      ctx.fillStyle = corp;
      ctx.beginPath(); ctx.arc(x, y - 21, hot ? 2.2 : 1.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  /** The epitaph card for the marker under the pointer. */
  function _drawGraveCard(ctx, z, px, py, pw, ph) {
    const g = z.g;
    /* AN ENEMY'S CARD (update93a): no name, no record — only what is
       known, which is where and that somebody bothered. */
    if (g && g.enemy) {
      const W = 220, H = 70;
      const x = Utils.clamp(z.x + 20, px + 8, px + pw - W - 8);
      const y = Utils.clamp(z.y - H - 8, py + 8, py + ph - H - 8);
      ctx.fillStyle = 'rgba(18,7,9,0.96)';
      ctx.beginPath(); ctx.roundRect(x, y, W, H, 5); ctx.fill();
      ctx.strokeStyle = ENEMY_GRAVE_COL; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(x, y, W, H, 5); ctx.stroke();
      ctx.textAlign = 'left';
      ctx.fillStyle = ENEMY_GRAVE_COL;
      ctx.font = '13px Share Tech Mono, monospace';
      ctx.fillText('NN — ENEMY', x + 12, y + 22);
      ctx.fillStyle = '#c8a0a0';
      ctx.font = '10px Share Tech Mono, monospace';
      ctx.fillText('buried without a name', x + 12, y + 40);
      ctx.fillStyle = '#7a6a6a';
      ctx.fillText(g.sector ? `sector ${g.sector}` : 'off the charts', x + 12, y + 56);
      return;
    }
    /* AN EPITAPH (update294): a line from the world's mottos, the same one every time for the same stone. */
    const epi = (typeof Lore !== 'undefined') ? Lore.motto('grave', Lore.hash(`${g.id ?? ''}|${g.name ?? ''}`)) : null;
    ctx.font = '10px Share Tech Mono, monospace';
    const epiLines = [];
    if (epi) { let cur = ''; `\u201C${epi.text}\u201D`.split(' ').forEach(w => { const t2 = cur ? cur + ' ' + w : w; if (cur && ctx.measureText(t2).width > 234) { epiLines.push(cur); cur = w; } else cur = t2; }); if (cur) epiLines.push(cur); }
    const EL = epiLines.slice(0, 3);
    const W = 258, H = 158 + (EL.length ? EL.length * 13 + 8 : 0);
    let x = Utils.clamp(z.x + 20, px + 8, px + pw - W - 8);
    let y = Utils.clamp(z.y - H - 8, py + 8, py + ph - H - 8);
    const tier = _graveTier(g);

    ctx.fillStyle = 'rgba(7,10,18,0.96)';
    ctx.beginPath(); ctx.roundRect(x, y, W, H, 5); ctx.fill();
    ctx.strokeStyle = '#ffd700'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x, y, W, H, 5); ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd700';
    ctx.font = '13px Share Tech Mono, monospace';
    ctx.fillText(_clip(ctx, g.name || 'Unknown', W - 80), x + 12, y + 22);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#9db1c8';
    ctx.font = '9px Share Tech Mono, monospace';
    ctx.fillText(tier.label, x + W - 12, y + 22);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#9db1c8';
    ctx.font = '10px Share Tech Mono, monospace';
    const corp = (typeof CORP_DEFS !== 'undefined' && CORP_DEFS[g.race]?.label) || g.race || '—';
    ctx.fillText(corp, x + 12, y + 38);

    ctx.fillStyle = '#ff8a95';
    ctx.fillText(_clip(ctx, `killed by ${g.killer || 'unknown'}`, W - 24), x + 12, y + 54);
    ctx.fillStyle = '#8aa0ba';
    const where = g.sector ? `sector ${g.sector}` : 'off the charts';
    ctx.fillText(g.mission ? `${where} · ${g.mission}` : where, x + 12, y + 68);

    /* HE CAME HOME — and since update74 there is no other kind of man
       on this hill, so this no longer asks.
       
       update65 wrote it as `g.buried ? 'brought home and buried' : 'no
       body recovered'`, which was right while the hill planted a stone
       for everybody. update74 made the cross mean a grave, and a grave
       needs a body — so the second half of that conditional became
       unreachable the moment the filter went in. A branch that cannot
       be taken, with a confident comment over it, is worse than no
       branch: the breaking run found it by reverting the line and
       watching nothing fail.
       
       The men nobody carried back have their own panel, up and to the
       right, and they are named there exactly once. */
    ctx.fillStyle = '#4dd8c0';
    ctx.font = '9px Share Tech Mono, monospace';
    ctx.fillText('brought home and buried', x + 12, y + 80);
    ctx.font = '10px Share Tech Mono, monospace';

    // ── the service record ──
    ctx.strokeStyle = 'rgba(255,215,0,0.25)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x + 12, y + 76); ctx.lineTo(x + W - 12, y + 76); ctx.stroke();
    const rec = [
      ['actions', g.battles ?? 0, '#c8d8f0'],
      ['won',     g.wins    ?? 0, '#1aff8c'],
      ['fled',    g.escapes ?? 0, '#ffb020'],
      ['kills',   g.kills   ?? 0, '#ff5566'],
    ];
    rec.forEach(([k, v, col], i2) => {
      const cx2 = x + 12 + (i2 % 2) * ((W - 24) / 2);
      const cy2 = y + 92 + Math.floor(i2 / 2) * 15;
      ctx.fillStyle = '#8aa0ba';
      ctx.font = '10px Share Tech Mono, monospace';
      ctx.fillText(k, cx2, cy2);
      ctx.fillStyle = col;
      ctx.textAlign = 'right';
      ctx.fillText(String(v), cx2 + (W - 24) / 2 - 12, cy2);
      ctx.textAlign = 'left';
    });

    // What they were good at — the reason losing them stung.
    const sk = Object.entries(g.skills || {})
      .filter(([, v]) => (v?.level ?? 0) > 0)
      .sort((a, b2) => (b2[1].level ?? 0) - (a[1].level ?? 0))
      .slice(0, 4);
    if (sk.length) {
      let sx = x + 12;
      sk.forEach(([key, v]) => {
        const def = (typeof SKILL_DEFS !== 'undefined' && SKILL_DEFS[key]) || { label: key, color: '#9fb4cc' };
        ctx.fillStyle = def.color;
        ctx.font = '9px Share Tech Mono, monospace';
        ctx.fillText(`${Renderer.skillShort ? Renderer.skillShort(key) : def.label.slice(0, 5)} ${v.level}`, sx, y + 132);
        sx += 58;
      });
    } else {
      ctx.fillStyle = '#7d94b0';
      ctx.font = '9px Share Tech Mono, monospace';
      ctx.fillText('green hand — never got the chance', x + 12, y + 132);
    }

    ctx.fillStyle = '#3d4a63';
    ctx.font = '9px Share Tech Mono, monospace';
    ctx.fillText('R.I.P.', x + 12, y + 148);
    if (EL.length) {
      ctx.strokeStyle = 'rgba(255,215,0,0.18)'; ctx.beginPath(); ctx.moveTo(x + 12, y + 156); ctx.lineTo(x + W - 12, y + 156); ctx.stroke();
      ctx.fillStyle = '#b8a98a'; ctx.font = '10px Share Tech Mono, monospace';
      EL.forEach((l, i) => ctx.fillText(l, x + 12, y + 170 + i * 13));
    }
  }

  /** A drawn pictogram for each permanent upgrade. */
  function _upgradeIcon(ctx, kind, x, y, size, col) {
    ctx.save();
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.5;
    const s = size;
    if (kind === 'warehouse') {
      // Stacked crates.
      ctx.strokeRect(x + 1, y + s * 0.45, s * 0.45, s * 0.5);
      ctx.strokeRect(x + s * 0.52, y + s * 0.45, s * 0.45, s * 0.5);
      ctx.strokeRect(x + s * 0.26, y + 1, s * 0.45, s * 0.4);
    } else if (kind === 'mess') {
      // A commander's cap: peak and crown.
      ctx.beginPath();
      ctx.arc(x + s * 0.5, y + s * 0.52, s * 0.3, Math.PI, 0);
      ctx.stroke();
      ctx.strokeRect(x + s * 0.14, y + s * 0.52, s * 0.72, s * 0.16);
      ctx.beginPath();
      ctx.moveTo(x + s * 0.06, y + s * 0.68);
      ctx.lineTo(x + s * 0.94, y + s * 0.68);
      ctx.stroke();
    } else if (kind === 'pets') {
      // A pen with a pair of ears looking over the rail.
      ctx.strokeRect(x + 1, y + s * 0.5, s - 2, s * 0.45);
      ctx.beginPath();
      ctx.moveTo(x + s * 0.3, y + s * 0.5); ctx.lineTo(x + s * 0.38, y + s * 0.26);
      ctx.lineTo(x + s * 0.5, y + s * 0.5);
      ctx.moveTo(x + s * 0.5, y + s * 0.5); ctx.lineTo(x + s * 0.62, y + s * 0.26);
      ctx.lineTo(x + s * 0.7, y + s * 0.5);
      ctx.stroke();
    } else if (kind === 'barracks') {
      // A bunk with a figure.
      ctx.strokeRect(x + 1, y + s * 0.55, s - 2, s * 0.4);
      ctx.beginPath(); ctx.arc(x + s * 0.28, y + s * 0.3, s * 0.14, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + s * 0.28, y + s * 0.44);
      ctx.lineTo(x + s * 0.28, y + s * 0.55);
      ctx.stroke();
    } else if (kind === 'slot') {
      // A hangar arch with a hull inside.
      ctx.beginPath();
      ctx.moveTo(x + 1, y + s - 1);
      ctx.lineTo(x + 1, y + s * 0.35);
      ctx.quadraticCurveTo(x + s / 2, y - s * 0.1, x + s - 1, y + s * 0.35);
      ctx.lineTo(x + s - 1, y + s - 1);
      ctx.stroke();
      ctx.fillRect(x + s * 0.28, y + s * 0.6, s * 0.44, s * 0.22);
    } else {
      // Cargo retrofit: a grid gaining a column.
      for (let c = 0; c < 3; c++) {
        for (let r = 0; r < 3; r++) {
          ctx.strokeRect(x + 1 + c * s * 0.26, y + 1 + r * s * 0.26, s * 0.22, s * 0.22);
        }
      }
      ctx.globalAlpha = 0.55;
      for (let r = 0; r < 3; r++) {
        ctx.strokeRect(x + 1 + 3 * s * 0.26, y + 1 + r * s * 0.26, s * 0.22, s * 0.22);
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  /* ── DISPATCH: THE JOBS OFFICE (update161) ──────────────────────────
   *
   * The old workshop (closed in 154 "for later"). jj (22.10) on the mock-up:
   * the offers on a board, the loading bay under it with what goes aboard at
   * launch, the job's sheet on the right; jobs replace the side objectives. A
   * click on a sheet picks it; TAKE / DROP on the sheet or the card. The model
   * is Base's (`jobs`, `takeJob`, `dropJob`); `dispatchRects()` is the one
   * geometry. Every crate is drawn at the hold's one size.
   */
  let _jobSel = 0;
  function dispatchRects() {
    const area = { x: 16, y: 62, w: 870, h: 530 }, card = { x: 894, y: 62, w: 370, h: 530 };
    const n = Math.max(1, Base.JOB_OFFERS ?? 3);
    if (_v59on('dispatch') && n <= SLOTS59.jobs.length) {
      /* THE PAINTED BOARD (update363, jj's GPT v60): each offer in its frame (8 px in, so the frame shows), the taken
         jobs on the pallets of the bay under it */
      const cards = SLOTS59.jobs.slice(0, n).map((s, i) => { const r = _s59(s), x = r.x + 8, y = r.y + 8, w = r.w - 16, h = r.h - 16;
        return { i, x, y, w, h, btn: { x: x + 12, y: y + h - 36, w: w - 24, h: 26 } }; });
      const pallets = SLOTS59.pallets.map((s, i) => ({ i, ..._s59(s) }));
      const x0 = pallets[0].x, x1 = pallets[pallets.length - 1].x + pallets[pallets.length - 1].w;
      return { area, card, cards, pallets, v60: true, bay: { x: x0, y: pallets[0].y, w: x1 - x0, h: pallets[0].h },
               act: { x: card.x + 14, y: card.y + 446, w: card.w - 28, h: 62 } };             // clear of the frame under it (update392)
    }
    const cw = Math.floor((area.w - 32 - (n - 1) * 14) / n);
    const cards = Array.from({ length: n }, (_, i) => {
      const x = area.x + 16 + i * (cw + 14), y = area.y + 40;
      return { i, x, y, w: cw, h: 270, btn: { x: x + 12, y: y + 270 - 36, w: cw - 24, h: 26 } };
    });
    return { area, card, cards, bay: { x: area.x + 16, y: area.y + 330, w: area.w - 32, h: 186 },
             act: { x: card.x + 14, y: card.y + 448, w: card.w - 28, h: 66 } };
  }
  /** Where its crates would go: the hold of the hull picked in the hangar. */
  function _jobHoldRoom() {
    if (!_hold) _buildHold();
    return _hold ? _hold.capacity - _hold.usedCells() : 0;
  }

  /** A passenger's face: bare, as he boards — not a man in a suit (update162). */
  function _vipFace(ctx, j, x, y, size) {
    const f = (typeof CrewArt !== 'undefined') ? CrewArt.portraitCanvas({ name: j.client, race: j.race ?? 'terra' }, { bare: true }) : null;
    if (!f) return;
    ctx.save(); ctx.imageSmoothingEnabled = f.width > 48; ctx.drawImage(f, x, y, size, size); ctx.restore();
  }

  /** A transport's men, bare faces on the orange of the jumpsuit, side by side (update163). */
  function _convictFaces(ctx, j, x, y, size) {
    const men = j.convicts ?? [], n = Math.max(1, men.length), s = n > 1 ? Math.floor(size * 0.62) : size;
    men.forEach((m, k) => {
      const fx = x + (n > 1 ? k * (size - s) : 0), fy = y + (n > 1 ? k * (size - s) : 0);
      ctx.fillStyle = '#7a3a10'; ctx.fillRect(fx, fy, s, s);
      const f = (typeof CrewArt !== 'undefined') ? CrewArt.portraitCanvas({ name: m.name, race: m.race ?? 'terra' }, { bare: true }) : null;
      if (f) { ctx.save(); ctx.imageSmoothingEnabled = f.width > 48; ctx.drawImage(f, fx, fy, s, s); ctx.restore(); }
      ctx.fillStyle = 'rgba(224,112,32,0.85)'; ctx.fillRect(fx, fy + s - Math.round(s * 0.18), s, Math.round(s * 0.18));
      ctx.strokeStyle = '#c9a6ff'; ctx.lineWidth = 1; ctx.strokeRect(fx + 0.5, fy + 0.5, s - 1, s - 1);
    });
  }
  /** Slabs the convicts on the board need, on the hull picked in the hangar. */
  function _jobSlabs() { return Base.slabsOf?.(Base.get().ships[_shipIdx]) ?? 0; }

  /** The v60 bay (update363): each taken job on a pallet of its own — its crates stacked, the passenger with his bag, the
   *  convicts in their slabs — its client and its port on a plate along the pallet's front. */
  function _drawPallets60(ctx, R, taken, max, T, F, crate, P) {
    const B = R.bay, cells = taken.reduce((n, j) => n + j.crates * 2, 0);
    UIKit.titlePlate(ctx, B.x, B.y - 34, 'LOADING BAY — GOES ABOARD AT LAUNCH', { icon: 'cargo', accent: '#ffd780', size: 12 });
    _hint59(ctx, `${taken.length} of ${max} jobs · ${cells} hold cells`, B.x + B.w, B.y - 14);
    R.pallets.forEach((pl, k) => {
      const j = taken[k];
      if (!j) { if (k === taken.length) { F(pl.x + pl.w / 2 - 90, pl.y + pl.h / 2 - 12, 180, 18, 'rgba(4,6,10,0.7)'); T('a taken job waits here', pl.x + pl.w / 2, pl.y + pl.h / 2, '#c8b890', 10, 'center'); } return; }
      const cx = pl.x + pl.w / 2, by = pl.y + pl.h - 40;            // the stack stands on the pallet's floor
      if (j.kind === 'vip') {
        _vipFace(ctx, j, cx - 30, by - 70, 60);
        F(cx - 26, by - 10, 52, 22, '#3a5a8a'); F(cx - 26, by - 10, 52, 3, '#5a8aba');
        F(cx + 32, by, 20, 14, '#5a4630'); F(cx + 37, by - 4, 10, 4, '#3e2e1e');
      } else if (j.kind === 'convict') {
        const men = j.convicts ?? [], n = Math.max(1, men.length), sw = 50, x0 = cx - (n * (sw + 8) - 8) / 2;
        men.forEach((m, i) => {
          const sx = x0 + i * (sw + 8);
          F(sx, by - 74, sw, 76, '#5a6478'); F(sx + 4, by - 70, sw - 8, 68, 'rgba(127,212,255,0.25)');
          const f = (typeof CrewArt !== 'undefined') ? CrewArt.portraitCanvas({ name: m.name, race: m.race ?? 'terra' }, { bare: true, asleep: true }) : null;
          if (f) { ctx.save(); ctx.globalAlpha = 0.7; ctx.imageSmoothingEnabled = f.width > 48; ctx.drawImage(f, sx + 5, by - 66, 40, 40); ctx.restore(); }
        });
      } else {
        const cw = 2 * P - 4, ch = P - 4, per = Math.max(1, Math.floor((pl.w - 20) / (cw + 4)));
        for (let i = 0; i < j.crates; i++) {
          const col = i % per, row = Math.floor(i / per), inRow = Math.min(per, j.crates - row * per);
          crate(cx - (inRow * (cw + 4) - 4) / 2 + col * (cw + 4), by - ch - row * (ch + 3), j);
        }
      }
      F(pl.x + 8, pl.y + pl.h - 34, pl.w - 16, 30, 'rgba(6,8,12,0.85)');
      ctx.font = 'bold 10px Share Tech Mono, monospace';
      T(_clip(ctx, j.client, pl.w - 28), pl.x + 14, pl.y + pl.h - 21, '#e8f4ff', 10, 'left', true);
      ctx.font = '10px Share Tech Mono, monospace';
      T(_clip(ctx, `→ ${Base.jobWhere(j)}`, pl.w - 28), pl.x + 14, pl.y + pl.h - 9, '#a8b8cc', 10);
    });
  }
  function _drawDispatch(ctx) {
    const R = dispatchRects(), A = R.area, C = R.card, COL = '#7ad0ff';
    const jobs = Base.jobs?.() ?? [];
    const F = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const T = (s, x, y, col, size, al = 'left', bold = false, font = 'Share Tech Mono') => {
      ctx.font = `${bold ? 'bold ' : ''}${size}px ${font}, monospace`; ctx.fillStyle = col; ctx.textAlign = al; ctx.fillText(s, x, y); };
    const P = (typeof LootScreen !== 'undefined' ? LootScreen.CELL : 36) + 4;
    const crate = (x, y, j) => { const it = new CargoItem('sealed_crate', { jobId: j?.id ?? null }); LootScreen.drawCargoItem(ctx, it, x, y, 1, false, false); return it; };
    if (_jobSel >= jobs.length) _jobSel = Math.max(0, jobs.length - 1);
    const taken = jobs.filter(j => j.taken), max = Base.JOB_MAX ?? 3;
    const missions = Base.missions?.() ?? [];
    const entry = Base.get().ships[_shipIdx], hull = entry ? (SHIP_CATALOG[entry.key]?.label ?? entry.key) : null;

    // ── the office wall and the board ──
    /* THE KIT'S DISPATCH (update340, v40_dispatch): no wall over the painted office — the board's title on a plate,
       each offer a panel of its own, the loading bay and the sheet on glass */
    const kit = _kitOn();
    if (kit && _tidy()) UIKit.titlePlate(ctx, A.x + 14, A.y - 4, 'CONTRACTS OUT OF LUNA', { icon: 'pin', accent: COL, size: 13, h: 26 });      // the header says DISPATCH already
    else if (kit) UIKit.titlePlate(ctx, A.x + 14, A.y - 6, 'DISPATCH · CONTRACTS OUT OF LUNA', { icon: 'pin', accent: COL, size: 14 });   // clear of the offers' plates
    else {
      F(A.x, A.y, A.w, A.h, '#0a0e16');
      for (let x = A.x; x < A.x + A.w; x += 48) F(x, A.y, 1, A.h, 'rgba(122,208,255,0.05)');
      T('DISPATCH · CONTRACTS OUT OF LUNA', A.x + 16, A.y + 24, COL, 13, 'left', false, 'Orbitron');
    }
    /* SHUT TILL HAROLD'S CHAPTER (update299, js/story.js 'jobs'): a new game meets the jobs office in chapter 4 */
    if (Base.jobsOpen && !Base.jobsOpen() && _tidy()) {           // in the kit's own window, and the sheet says what will hang here (update392)
      const w = 520, x = A.x + (A.w - w) / 2, y = A.y + 168;
      UIKit.modal(ctx, x, y, w, 128, { title: 'THE JOBS OFFICE IS SHUT', icon: 'padlock', accent: '#ffb84a', titleCol: '#ffb84a', glass: 0.95 });
      T('No captain off the street gets a job here. Carry one crate for Harold first:', x + w / 2, y + 50, '#c8d8f0', 12, 'center');
      T(`${Story.kick?.(Story.teacher('jobs')) ?? 'ACT I \u00B7 CHAPTER 5'} \u00B7 THE PORT`, x + w / 2, y + 80, '#ffd780', 15, 'center', false, 'Orbitron');
      T('it waits with the contracts on the moon: LOADOUT, then START CONTRACT', x + w / 2, y + 106, '#9db1c8', 10, 'center');
      UIKit.panel(ctx, C.x, C.y + 12, C.w, C.h - 12 - _foot(), { title: 'THE JOB', icon: 'cargo', accent: COL, glass: 0.9 });
      _emptyNote(ctx, C, C.y + 62, 'cargo', 'WHAT WILL HANG HERE',
        [['cargo', 'Sealed crates for the ports: they take cells of your hold.'], ['passenger', 'Passengers: a seat on the bridge, and they eat with the crew.'],
         ['handcuffs', 'Convicts, frozen in a carbonite bay.'], ['money', 'Each pays on delivery. The deposit comes back with the pay.']], COL);
      ctx.textAlign = 'left';
      return;
    }
    if (Base.jobsOpen && !Base.jobsOpen()) {
      F(A.x + 120, A.y + 150, A.w - 240, 170, '#141018'); F(A.x + 120, A.y + 150, A.w - 240, 4, '#ffb84a');
      ctx.strokeStyle = '#ffb84a66'; ctx.lineWidth = 1; ctx.strokeRect(A.x + 120.5, A.y + 150.5, A.w - 241, 169);
      T('THE JOBS OFFICE IS SHUT', A.x + A.w / 2, A.y + 200, '#ffb84a', 16, 'center', false, 'Orbitron');
      T('No captain off the street gets a job here. Deliver one for Harold first —', A.x + A.w / 2, A.y + 236, '#c8d8f0', 12, 'center');
      T(`${Story.kick?.(Story.teacher('jobs')) ?? 'ACT I \u00B7 CHAPTER 5'} \u00B7 THE PORT, on the DISPATCH board.`, A.x + A.w / 2, A.y + 256, '#c8d8f0', 12, 'center');   // by its number (update315)
      T('sealed crates, passengers and convicts for the ports of the moon', A.x + A.w / 2, A.y + 292, '#8aa0ba', 10, 'center');
      if (kit) UIKit.panel(ctx, C.x, C.y + 12, C.w, C.h - 12 - _foot(), { title: 'THE JOB', icon: 'cargo', accent: COL, glass: 0.9 });
      else F(C.x, C.y, C.w, C.h, 'rgba(8,12,22,0.95)');
      ctx.textAlign = 'left';
      return;
    }
    if (R.v60) _hint59(ctx, `${jobs.length} offers · new ones after every contract · take up to ${max} for your next run`, A.x + A.w - 16, A.y + 18);
    else T(`${jobs.length} offers · new ones after every contract · take up to ${max} for your next run`, A.x + A.w - 16, A.y + 23, '#8aa0ba', 10, 'right');
    R.cards.forEach(c => {
      const j = jobs[c.i];
      if (!j) {
        ctx.setLineDash([4, 4]); ctx.strokeStyle = '#2a3a5a'; ctx.lineWidth = 1; ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1); ctx.setLineDash([]);
        T('new offers after your next contract', c.x + c.w / 2, c.y + c.h / 2, '#7d94b0', 10, 'center');
        return;
      }
      const sel = c.i === _jobSel;
      const vip = j.kind === 'vip', con = j.kind === 'convict', kc = vip ? '#4db8ff' : con ? '#c9a6ff' : '#ffd780';
      const kindName = vip ? 'PASSENGER' : con ? 'PRISONERS' : 'SEALED CARGO';
      if (kit) {
        if (sel) { ctx.save(); ctx.shadowColor = '#ffd700'; ctx.shadowBlur = 10; ctx.strokeStyle = '#ffd700'; ctx.lineWidth = 2; ctx.strokeRect(c.x - 4, c.y - 4, c.w + 8, c.h + 8); ctx.restore(); }      // under the card (update391): it ran across the tab
        const ki = vip ? 'passenger' : con ? 'handcuffs' : 'cargo', ka = j.taken ? '#1aff8c' : kc;
        if (_tidy()) {                                          // what it is on a band inside the card (update392): the plates on its edge ran into the board's own
          UIKit.panel(ctx, c.x, c.y, c.w, c.h, { accent: ka, glass: 0.94, tight: true });
          _loBand(ctx, c, ka, 28);
          UIKit.icon(ctx, ki, c.x + 21, c.y + 16, 17, ka);
          UIKit.text(ctx, kindName, c.x + 36, c.y + 21, { size: 13, col: ka, title: true });
        } else
        UIKit.panel(ctx, c.x, c.y, c.w, c.h, { title: kindName, icon: vip ? 'crew' : con ? 'padlock' : 'cargo', accent: j.taken ? '#1aff8c' : kc, glass: 0.86, titleSize: 13 });
      } else {
        F(c.x + 3, c.y + 4, c.w, c.h, 'rgba(0,0,0,0.4)');
        F(c.x, c.y, c.w, c.h, j.taken ? '#16261c' : '#121826');
        ctx.strokeStyle = sel ? '#ffd700' : j.taken ? '#1aff8c' : '#2a3a5a'; ctx.lineWidth = sel ? 2 : 1; ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
        F(c.x + c.w / 2 - 22, c.y - 6, 44, 12, '#5a6478');                       // the clip
        F(c.x, c.y, c.w, 26, vip ? 'rgba(77,184,255,0.12)' : con ? 'rgba(201,166,255,0.12)' : 'rgba(255,215,128,0.12)');
        T(kindName, c.x + 12, c.y + 18, kc, 12, 'left', true);
      }
      if (j.taken) T('✓ TAKEN', c.x + c.w - 12, c.y + 18, '#1aff8c', 11, 'right', true);
      F(c.x + 12, c.y + 36, 96, 96, 'rgba(8,12,22,0.95)');
      if (vip) _vipFace(ctx, j, c.x + 14, c.y + 38, 92);
      else if (con) _convictFaces(ctx, j, c.x + 14, c.y + 38, 92);
      else {
        crate(c.x + 12 + Math.round((96 - (2 * P - 4)) / 2), c.y + 36 + Math.round((96 - (P - 4)) / 2), j);
        T(`×${j.crates}`, c.x + 104, c.y + 128, '#ffd780', 12, 'right', true);
      }
      {                                                                       // room for the sector badge (update253); a long name in two lines, whole (update375)
        const w = c.w - 172; ctx.font = 'bold 11px Share Tech Mono, monospace';
        const words = String(j.client).split(' '); let a = j.client, b = '';
        if ((ctx.measureText?.(a)?.width ?? 0) > w && words.length > 1) { b = words.pop(); a = words.join(' '); if ((ctx.measureText(a).width) > w && words.length > 1) { b = `${words.pop()} ${b}`; a = words.join(' '); } }
        if (b) { T(_clip(ctx, a, w), c.x + 118, c.y + 43, '#e8f4ff', 11, 'left', true); T(_clip(ctx, b, w), c.x + 118, c.y + 55, '#e8f4ff', 11, 'left', true); }
        else T(_clip(ctx, a, w), c.x + 118, c.y + 52, '#e8f4ff', 11, 'left', true);
      }
      T('deliver to', c.x + 118, c.y + 72, '#8aa0ba', 10);
      const where = Base.jobWhere(j).split(', ');
      T(where[0], c.x + 118, c.y + 86, '#e8f4ff', 11);
      T(`in ${where[1]}`, c.x + 118, c.y + 100, '#e8f4ff', 11);
      T(`${j.pay} CC`, c.x + 118, c.y + 126, '#1aff8c', 17, 'left', true);
      T(`deposit ${Base.depositOf ? Base.depositOf(j) : j.fine} CC · back with the pay`, c.x + 12, c.y + 152, '#ff7c20', 10);
      const nc = j.convicts?.length ?? 0;
      T(vip ? 'a seat on the bridge' : con ? `${nc} convict${nc > 1 ? 's' : ''} · ${nc} carbonite slab${nc > 1 ? 's' : ''}`
            : `${j.crates} sealed crate${j.crates > 1 ? 's' : ''} · ${j.crates * 2} cells of the hold`,
        c.x + 12, c.y + 172, '#a8b8cc', 10);
      if (vip) T('eats with the crew · has HP', c.x + 12, c.y + 186, '#a8b8cc', 10);
      if (con) T('frozen · no power and they work the door', c.x + 12, c.y + 186, '#a8b8cc', 10);
      /* ITS SECTOR, BIG, AND WHY IT CANNOT BE TAKEN (update253, jj 22.11: „misje więzienne lub transportowe są
         pokazane, że nie można wziąć; info, jaki sektor, powinno być bardziej pokazane — może ikonka sektorów 1, 2"):
         a badge with the sector's number on the card, and the reason in words where the button is. */
      const gateOn = typeof SECTOR_GATE !== 'undefined' && SECTOR_GATE.on && typeof sectorsCleared === 'function';
      const locked = !j.taken && gateOn && (j.sector ?? 1) > sectorsCleared() + 1;
      const noSlabs = !j.taken && con && _jobSlabs() < nc;
      { const bx = c.x + c.w - 46, by = c.y + 32;
        F(bx, by, 36, 36, locked ? 'rgba(255,85,102,0.18)' : 'rgba(122,208,255,0.14)');
        ctx.strokeStyle = locked ? '#ff5566' : '#7ad0ff'; ctx.lineWidth = 1; ctx.strokeRect(bx + 0.5, by + 0.5, 35, 35);
        T('SECTOR', bx + 18, by + 10, locked ? '#ff8899' : '#7ad0ff', 7, 'center', true);
        T(String(j.sector ?? 1), bx + 18, by + 31, locked ? '#ff5566' : '#e8f4ff', 18, 'center', true, 'Orbitron'); }
      T(`needs a run of ${j.sector}+ sector${j.sector > 1 ? 's' : ''}`, c.x + 12, c.y + (vip || con ? 206 : 192), locked ? '#ff5566' : '#9db1c8', 10);
      if (noSlabs) T(`this hull has ${_jobSlabs()} slab${_jobSlabs() === 1 ? '' : 's'} — fit carbonite before launch`, c.x + 12, c.y + 220, '#ffb020', 9);
      _zones.push({ x: c.x, y: c.y, w: c.w, h: c.h - 44, act: 'jobPick', arg: c.i });
      const full = !j.taken && taken.length >= max;
      _btn(ctx, c.btn.x, c.btn.y, c.btn.w, c.btn.h, j.taken ? 'DROP IT' : locked ? `LOCKED — FINISH ${(j.sector ?? 1) - 1}-SECTOR FIRST` : full ? `${max} JOBS ALREADY` : 'TAKE THE JOB',
           { act: full || locked ? null : j.taken ? 'jobDrop' : 'jobTake', arg: j.id, enabled: !full && !locked, col: j.taken ? '#9db1c8' : '#1aff8c', font: '11px Share Tech Mono, monospace' });
    });

    // ── the loading bay: what goes aboard at launch ──
    const L = R.bay;
    if (R.v60) _drawPallets60(ctx, R, taken, max, T, F, crate, P);
    else {
    if (kit) UIKit.panel(ctx, L.x, L.y + 12, L.w, L.h - 12, { title: 'LOADING BAY — GOES ABOARD AT LAUNCH', icon: 'cargo', accent: '#ffd780', glass: 0.8, titleSize: 13 });
    else {
      F(L.x, L.y, L.w, L.h, '#10141c'); F(L.x, L.y, L.w, 3, '#ffd700');
      for (let x = L.x; x < L.x + L.w; x += 24) { ctx.fillStyle = (x / 24) % 2 ? '#ffd700' : '#10141c'; ctx.beginPath(); ctx.moveTo(x, L.y + 3); ctx.lineTo(x + 12, L.y + 3); ctx.lineTo(x + 6, L.y + 9); ctx.lineTo(x - 6, L.y + 9); ctx.fill(); }
      T('LOADING BAY — GOES ABOARD AT LAUNCH', L.x + 12, L.y + 30, '#ffd780', 11, 'left', true);
    }
    const cells = taken.reduce((n, j) => n + j.crates * 2, 0);
    T(`${taken.length} of ${max} jobs · ${cells} hold cells`, L.x + L.w - 12, L.y + 30, '#9db1c8', 10, 'right');
    if (!taken.length) T('Nothing yet — take a job on the board above.', L.x + 12, L.y + 70, '#7d94b0', 11);
    let bx = L.x + 16;
    taken.forEach(j => {
      const w = Math.max(j.crates * (2 * P + 4), j.kind === 'vip' ? 200 : 240);
      if (j.kind === 'vip') {                                       // he waits at the gangway, bag in hand
        F(bx + 6, L.y + 86, 40, 26, '#3a5a8a'); F(bx + 6, L.y + 86, 40, 3, '#5a8aba');
        _vipFace(ctx, j, bx, L.y + 42, 52);
        F(bx + 52, L.y + 96, 18, 14, '#5a4630'); F(bx + 57, L.y + 92, 8, 4, '#3e2e1e');
      }
      if (j.kind === 'convict') {                                   // in irons at the gangway, a guard's slab each (update163)
        (j.convicts ?? []).forEach((m, k) => {
          const sx = bx + k * 58;
          F(sx, L.y + 40, 50, 66, '#5a6478'); F(sx + 4, L.y + 44, 42, 58, 'rgba(127,212,255,0.25)');
          const f = (typeof CrewArt !== 'undefined') ? CrewArt.portraitCanvas({ name: m.name, race: m.race ?? 'terra' }, { bare: true, asleep: true }) : null;
          if (f) { ctx.save(); ctx.globalAlpha = 0.7; ctx.imageSmoothingEnabled = f.width > 48; ctx.drawImage(f, sx + 5, L.y + 48, 40, 40); ctx.restore(); }
          F(sx + 5, L.y + 88, 40, 10, 'rgba(224,112,32,0.6)'); F(sx + 23, L.y + 100, 4, 2, '#9fe8ff');
        });
      }
      for (let k = 0; k < j.crates; k++) crate(bx + k * (2 * P + 4), L.y + 56, j);
      T(_clip(ctx, j.client, w), bx, L.y + 116, '#c8d8f0', 10, 'left', true);
      T(_clip(ctx, `→ ${Base.jobWhere(j)}`, w), bx, L.y + 130, '#a8b8cc', 10);
      bx += w + 20;
    });
    }

    // ── THE SHEET ──
    if (kit) UIKit.panel(ctx, C.x, C.y + 12, C.w, C.h - 12 - _foot(), { title: 'THE JOB', icon: 'cargo', accent: COL, glass: 0.9 });
    else {
      F(C.x, C.y, C.w, C.h, 'rgba(8,12,22,0.95)'); F(C.x, C.y, 3, C.h, COL);
      ctx.strokeStyle = COL + '66'; ctx.lineWidth = 1; ctx.strokeRect(C.x + 0.5, C.y + 0.5, C.w - 1, C.h - 1);
    }
    const j = jobs[_jobSel];
    if (!kit) T('THE JOB', C.x + 16, C.y + 24, COL, 12, 'left', false, 'Orbitron');
    if (!j) { T('No offers on the board.', C.x + 16, C.y + 50, '#9db1c8', 11); return; }
    const vip = j.kind === 'vip', con = j.kind === 'convict', nc = j.convicts?.length ?? 0;
    T(_clip(ctx, `${vip ? 'PASSENGER' : con ? 'PRISONERS' : 'SEALED CARGO'} · ${j.client}`, C.w - 32), C.x + 16, C.y + 50, '#e8f4ff', 13, 'left', true);
    ctx.font = '11px Share Tech Mono, monospace'; ctx.fillStyle = '#a8b8cc'; ctx.textAlign = 'left';
    _wrap(ctx, vip ? `Rides on the bridge — no post, no orders. Feed him with the crew, keep the air in and the boarders off: a dead passenger is the dearest failed job.`
             : con ? `${(j.convicts ?? []).map(m => m.name).join(' and ')}, frozen in your carbonite bay. Keep it powered — a slab gone cold is a cell door he starts working, and a man out of the airlock is on the WANTED board.`
                   : `${j.crates} crate${j.crates > 1 ? 's' : ''} under seal. Do not open them, do not sell them — the seals are checked at the door, and a crate left behind is a failed job.`,
          C.x + 16, C.y + 72, C.w - 32, 14, 4);
    [['deliver to', Base.jobWhere(j), '#e8f4ff'], ['pays', `${j.pay} CC on delivery`, '#1aff8c'],
     ['deposit', `${Base.depositOf ? Base.depositOf(j) : j.fine} CC now — back with the pay`, '#ffd780'],
     ['if it fails', `the deposit is lost · karma ${Base.jobKarma ? Base.jobKarma(j) : vip ? Base.VIP_KARMA : Base.JOB_KARMA}`, '#ff7c20'],
     ['fails when', vip ? 'he dies, or he comes home with you' : con ? 'one gets away, or they come home' : 'a crate is lost, or it comes home', '#a8b8cc']]
      .forEach(([k, v, c], i) => { T(k, C.x + 16, C.y + 146 + i * 22, '#8ea4bd', 10); T(_clip(ctx, v, C.w - 126), C.x + 110, C.y + 146 + i * 22, c, 11); });
    T('WILL IT FIT', C.x + 16, C.y + 258, '#8ea4bd', 11);
    const room = _jobHoldRoom(), need = j.crates * 2, food = _hold?.countOf?.('food') ?? 0;
    const reach = missions.filter(m => (m.sectors ?? 1) >= j.sector).map(m => m.label);
    const short = missions.filter(m => (m.sectors ?? 1) < j.sector).map(m => m.label);
    const slabs = _jobSlabs(), slabNeed = jobs.filter(x => x.taken && x.id !== j.id).reduce((n, x) => n + (Base.convictsOf?.(x) ?? 0), 0) + nc;
    const fit = [vip ? [!!hull, hull ? `a seat on the ${hull}'s bridge` : 'no hull in the hangar']
               : con ? [!!hull && slabs >= slabNeed, !hull ? 'no hull in the hangar' : slabs ? `the ${hull}'s carbonite bay: ${slabs} slab${slabs > 1 ? 's' : ''}, ${slabNeed} needed` : `the ${hull} has no carbonite bay — fit one at a drydock`]
                     : [room >= need, hull ? `the ${hull}'s hold: ${room} cells free, ${need} needed` : 'no hull in the hangar'],
                 ...(vip ? [[food > 0 ? true : null, food > 0 ? `${food} rations packed — he eats with the crew` : 'no rations packed yet — he eats with the crew']] : []),
                 [reach.length > 0, !reach.length ? 'no contract reaches it' : !short.length ? `every contract reaches sector ${j.sector}`
                   : short.length <= reach.length ? _clip(ctx, `every contract but the ${short.join(' and the ')} reaches sector ${j.sector}`, C.w - 52)
                   : _clip(ctx, `only the ${reach.join(' and the ')} reach${reach.length === 1 ? 'es' : ''} sector ${j.sector}`, C.w - 52)],
                 ...(short.length ? [[null, _clip(ctx, `${short.join(', ')}: too short — it waits for a longer run`, C.w - 52)]] : [])];
    fit.forEach(([okk, s], i) => {
      T(okk === true ? '✓' : okk === false ? '✗' : '!', C.x + 18, C.y + 274 + i * 18, okk === true ? '#1aff8c' : okk === false ? '#ff5566' : '#ffb020', 11, 'left', true);
      T(s, C.x + 34, C.y + 274 + i * 18, '#c8d8f0', 10);
    });
    T('ON YOUR NEXT RUN', C.x + 16, C.y + 352, '#8aa0ba', 11);
    T(`${taken.length} of ${max} jobs taken`, C.x + 16, C.y + 372, '#e8f4ff', 12);
    const hs = Save.hunts?.() ?? [];
    if (hs.length) T(`+ ${hs.length} hunt${hs.length > 1 ? 's' : ''} (WANTED)`, C.x + 16, C.y + 390, '#ff9a4d', 11);
    const full = !j.taken && taken.length >= max;
    const shut = !j.taken && typeof SECTOR_GATE !== 'undefined' && SECTOR_GATE.on && typeof sectorsCleared === 'function'
              && (j.sector ?? 1) > sectorsCleared() + 1;                                     // update253
    _btn(ctx, R.act.x, R.act.y, R.act.w, R.act.h, j.taken ? 'DROP THIS JOB' : shut ? `SECTOR ${j.sector} LOCKED` : full ? `${max} JOBS ALREADY` : 'TAKE THIS JOB',
         { act: full || shut ? null : j.taken ? 'jobDrop' : 'jobTake', arg: j.id, enabled: !full && !shut, col: j.taken ? '#c8d8f0' : '#1aff8c',
           font: '14px Orbitron, monospace', ...(_tidy() ? { main: !j.taken } : {}), sub: j.taken ? 'no fine before you launch' : full ? 'drop one first' : con ? 'into your slabs at launch' : vip ? 'he boards at launch' : 'its crates go aboard at launch' });
  }


  /** Wrap `text` and RETURN the y of the last line drawn, so callers can
   *  lay out underneath it instead of guessing and overlapping. */
  /**
   * The bottom bar: pick a contract, then GO.
   *
   * The manifest and a THIRD "PACK HOLD" button used to live here too,
   * which meant SUPPLY showed three buttons that all opened the same
   * screen. The manifest moved into the THIS LAUNCH card where it
   * belongs (next to the hold it describes); this bar is the contract
   * choice and the button that commits it.
   */
  /* ══ THE LOADOUT (update113) ══════════════════════════════════════════
   *
   * jj, 11.10: "na wzór Diablo czy Arc Raiders — na środku statek, z lewej
   * magazyn, z prawej magazyn statku, wszystko można przerzucić; broń też
   * pokazana, żeby można ją dodać". It replaces the briefing of update111
   * (the small hold and its +/− buttons went with it).
   *
   *   LEFT    the base warehouse (filters, scrolls as it grows) and the
   *           armoury rack — the gun crates on that same shelf, as cards
   *   CENTRE  the mounts, the hull at 1:1 with the crew at their posts,
   *           ON BOARD: commander, animal, crew
   *   RIGHT   the ship's hold, and who stays home (barracks and mess)
   *
   * EVERYTHING MOVES THE SAME WAY: click to take it into the hand, click
   * where it goes — or hold the button and drag. Double-click sends it to
   * the other side. Right-click or ESC puts it back. A crewman dropped on a
   * room of the ship is POSTED there (jj: "tak, dobry pomysł").
   *
   * Nothing here owns a second copy of anything: the shelf is liveShelf(),
   * the hold is _hold, the guns are Base's, the people are _picked /
   * _commanderId / _petId — the same variables the tabs set.
   */
  const LO_P = () => (LootScreen.CELL + LootScreen.GAP);

  /** ONE source for the loadout geometry: the drawing, the hit tests and the tests read it. */
  function _loRects(W = Renderer.getWidth(), H = Renderer.getHeight()) {
    const b = Base.get();
    const P = LO_P();
    const store = liveShelf();
    /* THE WHOLE SHELF, NO SCROLLING (update242, jj 17.11: „w loadout półka nie mieści 10 kratek poziomych — ma mieścić,
       i jak dochodzą nowe levele w poziomie, też; żeby nie trzeba było przesuwać, żeby było widać wszystkie przedmioty"):
       every column and row of the warehouse and of her hold in its window — the cells drawn smaller (`k`) when the
       grid is wider or taller than the window holds at full size. */
    const G = LootScreen.GAP;
    const fit = (g, dc, dr, maxW, maxH) => {
      const vc = g?.cols ?? dc, vr = g?.rows ?? dr;
      const k = Math.min(1, (maxW + G) / (vc * P), (maxH + G) / (vr * P));
      return { vc, vr, k, w: vc * P * k - G * k, h: vr * P * k - G * k, pitch: P * k };
    };
    /* THE FRAMES CLEAR OF EACH OTHER (update392): the kit's frame stands 4 px out of its window, so windows 6 and 8 px apart
       had their gold lines one on the other; and her hold in the middle of its own */
    const td = _tidy();
    const SF = fit(store, 8, 6, 336, td ? 254 : 262), HF = fit(_hold, 5, 3, td ? 332 : 316, td ? 184 : 222);
    const slots = Base.shipSlotCount?.(_shipIdx) ?? 0;
    const mW = 496 - 24, mGap = 8;
    /* ONE SIZE OF CARD (update381, jj 23.12: „ten laser jest na całą długość … ustandaryzować”): a gun's card is half the panel
       whether she has one mount or two; only a third and a fourth make them narrower */
    const slotN = LO_CARDS.std ? Math.max(2, slots) : slots;
    const slotW = slots ? Math.floor((mW - mGap * (slotN - 1)) / slotN) : mW;
    return {
      shelfPanel: { x: 16, y: 50, w: 360, h: td ? 336 : 342 },
      filters:    { x: 28, y: 82, w: 44, h: 18, gap: 4 },
      shelf:      { x: 30, y: 110, ...SF },
      rackPanel:  { x: 16, y: 400, w: 360, h: 242 },
      rack:       { x: 28, y: td ? 430 : 432, w: 324, h: 64, pitch: td ? 67 : 68, vis: 3 },
      holdPanel:  { x: 904, y: 50, w: 360, h: td ? 250 : 262 },
      hold:       { x: td ? Math.round(904 + (360 - HF.w) / 2) : 936, y: 84, ...HF },
      /* HER TANKS ON THE LOADOUT TOO (update204, jj: "tankowanie powinno być możliwe
         również w loadout") — a strip between her hold and the barracks */
      tankPanel:  { x: 904, y: td ? 314 : 318, w: 360, h: 62 },
      barrPanel:  { x: 904, y: td ? 390 : 386, w: 360, h: td ? 252 : 256 },
      barr:       { x: 916, y: td ? 422 : 418, w: 324, h: 60, pitch: 64, vis: 3 },
      mountPanel: { x: 392, y: 50, w: 496, h: 76 },
      mounts: Array.from({ length: slots }, (_, i) => ({ x: 404 + i * (slotW + mGap), y: 78, w: slotW, h: 38, slot: i })),
      stage:      { x: 392, y: 134, w: 496, h: 330 },
      deckPanel:  { x: 392, y: 472, w: 496, h: 170 },
      /* the second row of her crew clear of the frame under it (update392: it stood on the gold line) */
      cmdSlot:    { x: 404, y: td ? 500 : 504, w: 300, h: td ? 57 : 60 },
      petSlot:    { x: 712, y: td ? 500 : 504, w: 164, h: td ? 57 : 60 },
      crewArea:   { x: 404, y: td ? 561 : 570, w: 472, h: 68, gap: td ? 4 : 2 },
      footer:     { x: 0, y: 650, w: W, h: H - 650 },
      checks:     { x: 24, y: 662, w: 700, h: 46 },
      back:       { x: 760, y: 662, w: 150, h: 46 },
      start:      { x: 922, y: 662, w: 342, h: 46 },
      _b: b,
    };
  }

  /* ── what the hold carries, in plain numbers (the bar under the tabs reads it too) ── */
  function _holdCounts() {
    const c = { fuel: 0, missiles: 0, heal: 0, food: 0, used: 0, cap: 0 };
    if (!_hold) return c;
    c.used = _hold.usedCells(); c.cap = _hold.capacity;
    ['fuel', 'missiles', 'heal', 'food'].forEach(k => { c[k] = _hold.countOf(k); });
    return c;
  }

  /** The launch as it stands, in words — the bar under the tabs reads this. */
  function _briefSummary() {
    const b = Base.get();
    let m = Base.missions().find(x => x.id === _mission) || null;
    /* a chapter reads as itself on every summary (update297) */
    const ch = (_story && typeof Story !== 'undefined') ? Story.chapterById(_story) : null;
    if (m && ch) m = { ...m, label: `${(Story.actOf?.(ch)?.n ?? 1) > 1 ? `${Story.actOf(ch).roman}.` : ''}CH.${ch.n} \u00B7 ${ch.title}` };   // Act II's: II.CH.3 (update312)
    const entry = b.ships[_shipIdx];
    const cap = _commanderId ? Base.commanderById?.(_commanderId) : null;
    const crew = Base.crew().filter(c => _picked.has(c.id)).length;
    const h = _holdCounts();
    return {
      mission: m, missionClosed: !!(m && typeof missionRefusal === 'function' && missionRefusal(m, null, _story)),
      ship: entry ? (SHIP_CATALOG[entry.key]?.label ?? entry.key) : null,
      commander: cap ? `${cap.name} · L${cap.level}` : null,
      crew, used: h.used, cap: h.cap, fuel: h.fuel, missiles: h.missiles, heal: h.heal, food: h.food,
      he2L: entry ? Math.round(Base.shipTanks?.(_shipIdx)?.he2?.litres ?? 0) : 0,
    };
  }
  /** He2 as the player reads it (update208, the demo review: "He2 0" with 160 L in her tank):
   *  the TANK in litres — what she jumps on — and the bottles in the hold after it, if any. */
  const _he2Text = (S) => `He2 ${S.he2L} L${S.fuel ? ` +${S.fuel} in bottles` : ''}`;

  /**
   * THE CHECKLIST — worst first. 'bad' = it will hurt (or cannot start),
   * 'warn' = think about it, 'ok' = said so you know it was looked at.
   * Nothing here BLOCKS except what Base.launch itself refuses. The
   * contract is chosen on the next screen, so it is not checked here.
   */
  function _briefingChecks() {
    const b = Base.get();
    const out = [];
    const S = _briefSummary();
    if (!b.ships[_shipIdx]) out.push({ level: 'bad', text: 'No ship in the hangar.' });
    if (typeof Save !== 'undefined' && Save.hasShipInFlight?.())
      out.push({ level: 'bad', text: 'A contract is still out there — starting writes it off.' });
    /* HER TANKS, NOT THE HOLD (update201): the He2 she jumps on and the air
       they breathe are in her tanks; empty, she does not leave. */
    {
      const t = Base.shipTanks?.(_shipIdx);
      if (t) {
        const dry = Base.tankRefusal?.(_shipIdx);
        if (dry) out.push({ level: 'bad', text: dry, tanks: true });
        else {
          const low = [['He2', t.he2], ['air', t.air]].filter(([, v]) => v.cap > 0 && v.amount / v.cap < 0.25).map(([n]) => n);
          if (low.length) out.push({ level: 'warn', text: `${low.join(' and ')} tank low — top up in the HANGAR.` });
          else out.push({ level: 'ok', text: `Tanks: He2 ${Math.round(t.he2.litres)} L · air ${Math.round(t.air.litres)} L.` });
        }
      }
    }
    const picked = Base.crew().filter(c => _picked.has(c.id));
    /* the chapter's crew (update312): three houses, two hands armed — said before LAUNCH refuses it */
    {
      const sch = (_story && typeof Story !== 'undefined') ? Story.chapterById(_story) : null;
      const why = (sch && !Story.isDone(sch.id)) ? Base.crewRefusal?.(sch, picked.map(c => c.id), _commanderId ?? null) : null;   // + the captain (update314)
      if (why) out.push({ level: 'bad', text: why });
    }
    const hurt = picked.filter(c => _crewHp(c).pct <= 0.3).length;
    if (hurt) out.push({ level: 'warn', text: `${hurt} wounded crew coming along.` });
    const sick = picked.filter(c => _crewPlague(c)).length;
    if (sick) out.push({ level: 'warn', text: `${sick} infected crew coming along.` });
    if (!S.heal && (liveShelf()?.countOf('heal') ?? 0) > 0)
      out.push({ level: 'warn', text: 'Medkits on the shelf, none packed.' });
    if (!S.food) out.push({ level: 'warn', text: 'No rations packed.' });
    if (!picked.length) out.push({ level: 'warn', text: 'Nobody aboard — green recruits sign on.' });
    { const why = _helmRefusal(); if (why) out.push({ level: 'bad', text: why, helm: true }); }
    /* THE JOBS FROM DISPATCH (update161): the ones this run reaches go aboard,
       their sealed crates need the room; the rest wait at the board. */
    {
      const taken = (Base.jobs?.() ?? []).filter(j => j.taken), reach = MISSIONS[_mission]?.sectors ?? 1;
      const going = taken.filter(j => j.sector <= reach), wait = taken.length - going.length;
      const need = going.reduce((n, j) => n + j.crates * 2, 0), free = _hold ? _hold.capacity - _hold.usedCells() : 0;
      if (going.length && free < need) out.push({ level: 'bad', text: `No room for the sealed crates — ${need} cells needed, ${free} free.` });
      else if (going.length) out.push({ level: 'ok', text: `${going.length} job${going.length > 1 ? 's' : ''} aboard${need ? ` — ${need} cells kept for the crates` : ''}.` });
      const men = going.reduce((n, j) => n + (Base.convictsOf?.(j) ?? 0), 0), slabs = _jobSlabs();
      if (men && slabs < men) out.push({ level: 'bad', text: `${men} convict${men > 1 ? 's' : ''} to carry, ${slabs} carbonite slab${slabs === 1 ? '' : 's'} on this hull.` });
      else if (men) out.push({ level: 'warn', text: `${men} convict${men > 1 ? 's' : ''} in the slabs — keep the carbonite bay powered.` });
      const vips = going.filter(j => j.kind === 'vip');
      if (vips.length && !S.food) out.push({ level: 'warn', text: `${vips[0].client} eats with the crew — no rations packed.` });
      if (wait) out.push({ level: 'warn', text: `${wait} job${wait > 1 ? 's wait' : ' waits'} at DISPATCH — ${MISSIONS[_mission]?.label ?? 'this run'} does not reach ${wait > 1 ? 'their' : 'its'} sector.` });
    }
    if (!S.commander) out.push({ level: 'ok', text: (typeof Story !== 'undefined' && Story.captainHeld?.())
      ? 'No captain yet — the crew flies her on its own word.' : 'No commander — the contract flies without one.' });
    if (S.fuel >= 3) out.push({ level: 'ok', text: `He2 ${S.fuel} packed.` });
    if (!out.length) out.push({ level: 'ok', text: 'Ready. Everything checks out.' });
    const rank = { bad: 0, warn: 1, ok: 2 };
    return out.sort((a, c) => rank[a.level] - rank[c.level]);
  }

  /* ── filters on the shelf: they grey out, they never move anything ── */
  const LO_FILTERS = ['ALL', 'FUEL', 'AMMO', 'FOOD', 'MED', 'GUNS', 'LOOT'];
  function _filterHides(it) {
    const k = it.def.kind;
    switch (_filter) {
      case 'FUEL': return k !== 'fuel';
      case 'AMMO': return k !== 'missiles' && k !== 'torpedo' && k !== 'torpedoes';
      case 'FOOD': return k !== 'food';
      case 'MED':  return k !== 'heal' && k !== 'cure';   // the serum is medicine too (update133)
      case 'GUNS': return k !== 'weapon' && k !== 'sidearm';      // crew sidearms are guns too (update174)
      case 'LOOT': return ['fuel', 'missiles', 'torpedo', 'torpedoes', 'food', 'heal', 'cure', 'weapon', 'sidearm'].includes(k);
      default:     return false;
    }
  }

  /** The window onto the shelf, clamped to what exists. */
  function _shelfWin(R = _loRects()) {
    const g = liveShelf();
    _shelfView.x = Utils.clamp(_shelfView.x, 0, Math.max(0, (g?.cols ?? 0) - R.shelf.vc));
    _shelfView.y = Utils.clamp(_shelfView.y, 0, Math.max(0, (g?.rows ?? 0) - R.shelf.vr));
    return { sx: _shelfView.x, sy: _shelfView.y, vc: R.shelf.vc, vr: R.shelf.vr };
  }
  function _holdWin(R = _loRects()) { return { sx: 0, sy: 0, vc: R.hold.vc, vr: R.hold.vr }; }

  /** The grid cell under a point — { which, grid, cx, cy } or null. */
  function _loCellAt(mx, my, R = _loRects()) {
    const P = LO_P();
    const tries = [['shelf', liveShelf(), R.shelf, _shelfWin(R)], ['hold', _hold, R.hold, _holdWin(R)]];
    for (const [which, g, r, v] of tries) {
      if (!g || !Utils.pointInRect(mx, my, r.x, r.y, r.w, r.h)) continue;
      const pp = r.pitch ?? P;                              // update242: a shelf drawn smaller
      const cx = Math.floor((mx - r.x) / pp) + v.sx, cy = Math.floor((my - r.y) / pp) + v.sy;
      if (cx < 0 || cy < 0 || cx >= g.cols || cy >= g.rows) continue;
      return { which, grid: g, cx, cy };
    }
    return null;
  }

  /** The preview ship's room under a point (the hull drawn in the stage). */
  /* A BIG HULL IS SHOWN WHOLE (update185, jj 31.10: "w loadout statek duży
     jest trochę przycięty po bokach"). The stage scales her down to fit, about
     its centre; the clicks are read back through the same scale. */
  let _loView = { cx: 0, cy: 0, k: 1 };
  function _loFit(sh, S) {
    let F = null;
    try { F = (typeof DockArt !== 'undefined' && DockArt.hullFrame) ? DockArt.hullFrame(sh) : null; } catch (e) { F = null; }
    const b = sh.roomBounds?.();
    const left = F ? F.left : (b?.x ?? 0) - 20, right = F ? F.right : (b ? b.x + b.w : 0) + 20;
    const top = F ? F.top : (b?.y ?? 0) - 40, bot = F ? F.bot : (b ? b.y + b.h : 0) + 20;
    const BRIDGE = 110;                       // a short jet bridge beside her
    const k = Math.min(1, (S.w - 16) / Math.max(1, right - left + BRIDGE), (S.h - 50) / Math.max(1, bot - top + 40));
    return { cx: S.x + S.w / 2, cy: S.y + S.h / 2, k: Math.max(0.5, k) };
  }
  /** Screen → ship space, through the stage's scale. */
  function _loMouse(mx, my, d) {
    const v = _loView;
    if (v.iso && _preview) return IsoBase.hallBack(_preview, v.iso, mx, my, d);      // she stands in 3D: the plane of her open side, or of her roof (update407)
    return v.k === 1 ? { x: mx, y: my } : { x: v.cx + (mx - v.cx) / v.k, y: v.cy + (my - v.cy) / v.k };
  }

  /* ── THE HELM AND A GUN FIRST (update218, the demo review A7: both recruits dropped on LIFE SUPPORT,
   * nobody flying, the gun "NO CREW!"). A man dropped on a room keeps it — unless that would leave the
   * cockpit empty (he takes the helm) or, the helm covered, every gun unmanned and his room no fighting
   * console (he takes a gun; the ENGINES and SHIELDS are kept — a choice the player can mean). Men
   * nobody posted are still seated by `assignStations` (cockpit, then guns), so this only ever bites
   * when the drop is the last free pair of hands. Returns the room id he is posted to. */
  function _autoPost(id, room) {
    const sh = _preview;
    if (!sh || !room) return room?.id;
    const helmId = sh.systems.find(x => x.type === 'piloting')?.roomId ?? null;
    const gunIds = sh.weaponRooms?.map(r => r.id) ?? [];
    if (room.id === helmId || gunIds.includes(room.id)) return room.id;
    const others = [..._picked].filter(o => o !== id);
    const free = others.filter(o => _posts[o] == null).length;          // the ones assignStations will seat
    const posted = others.map(o => _posts[o]).filter(r => r != null);
    const name = Base.crew().find(c => c.id === id)?.name ?? 'He';
    if (helmId != null && free === 0 && !posted.includes(helmId)) {
      _say(`${name} takes the COCKPIT — somebody has to fly her.`, true);   // update333: not HELM
      return helmId;
    }
    const helmFromFree = helmId != null && !posted.includes(helmId) ? 1 : 0;
    /* a gun only instead of a room with no fighting console (air, sickbay, a bare bay) — the drive and the
       shields are a choice the player can mean */
    const fights = sh.systems.some(x => x.roomId === room.id && (x.type === 'engines' || x.type === 'shields'));
    if (!fights && gunIds.length && free - helmFromFree <= 0 && !posted.some(r => gunIds.includes(r))) {
      _say(`${name} takes a GUN — nobody else is on one.`, true);
      return gunIds[0];
    }
    return room.id;
  }

  function _loRoomAt(mx, my) {
    const R = _loRects();
    if (!Utils.pointInRect(mx, my, R.stage.x, R.stage.y, R.stage.w, R.stage.h)) return null;
    const sh = _preview;
    if (!sh) return null;
    ({ x: mx, y: my } = _loMouse(mx, my));
    return sh.rooms.find(r => mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) || null;
  }

  /* ── THE ROOF OF THE SHIP IN THE PICTURE (update128) ─────────────────
   * jj: "co do broni zrób podobnie — można dwa razy kliknąć lub przenieść
   * broń na slot na statku, na dachu". The guns are drawn on the hull's
   * roof; that roof is a place to drop one too. On a fitted gun: that
   * mount. Anywhere else along the roof: the first free mount.
   * Returns { slot } (slot null = first free), or null off the roof. */
  function _loRoofAt(mx, my) {
    const R = _loRects();
    if (!Utils.pointInRect(mx, my, R.stage.x, R.stage.y, R.stage.w, R.stage.h)) return null;
    const sh = _preview;
    if (!sh) return null;
    ({ x: mx, y: my } = _loMouse(mx, my, 0));
    const m = (sh.weaponMounts?.() ?? []).find(q => Utils.pointInRect(mx, my, q.x - 2, q.y - 10, q.w + 4, q.h + 14));
    if (m) return { slot: m.weapon.slot ?? sh.weapons.indexOf(m.weapon), rect: m };
    const r = _loRoofBand(sh);
    return r && Utils.pointInRect(mx, my, r.x, r.y, r.w, r.h) ? { slot: null, rect: null } : null;
  }

  /** The strip over the hull where its guns stand. */
  function _loRoofBand(sh) {
    if (!sh?.roomBounds) return null;
    const b = sh.roomBounds();
    const M = (typeof HULL_GRID !== 'undefined') ? HULL_GRID.MARGIN : 10;
    return { x: b.x, y: b.y - M - 30, w: b.w, h: 30 + 2 * M };
  }

  /* ── THE HAND ─────────────────────────────────────────────────────── */

  function _loDrop(mx, my) {
    const h = _hand;
    if (!h) return false;
    const R = _loRects();
    const P = LO_P();
    if (_loArmDrop(mx, my)) return true;          // a sidearm onto a man (update210)
    if (h.kind === 'cargo') {
      const it = h.item;
      // On a container of its own kind: pour it in.
      const c = _loCellAt(mx, my, R);
      if (c) {
        const target = c.grid.at(c.cx, c.cy);
        if (target && CargoGrid.canMerge(it, target)) {
          CargoGrid.merge(it, target);
          if (it.qty <= 0) { _hand = null; _sel = target; }
          _commitPack();
          return true;
        }
        /* one gas container into another (update201): what fits; the empty one is gone */
        if (target && CargoGrid.canPour?.(it, target)) {
          const moved = CargoGrid.pour(it, target);
          const L = (q) => Math.round(q * (it.def.kind === 'fuel' ? (typeof TANKS !== 'undefined' ? TANKS.HE2_L : 10) : 1));
          if (it.qty <= 0) { _hand = null; _sel = target; _say(`Poured ${L(moved)} L — the empty one is thrown out.`); }
          else _say(`Poured ${L(moved)} L — that one is full.`);
          _commitPack();
          return true;
        }
      }
      for (const [g, r, v] of [[liveShelf(), R.shelf, _shelfWin(R)], [_hold, R.hold, _holdWin(R)]]) {
        const C = LootScreen.CELL * (r.k ?? 1), pp = r.pitch ?? P;     // update242: a shelf drawn smaller
        if (!g || !Utils.pointInRect(mx, my, r.x - C, r.y - C, r.w + C * 2, r.h + C * 2)) continue;
        const gx = Math.round((mx - C / 2 - r.x) / pp) + v.sx;
        const gy = Math.round((my - C / 2 - r.y) / pp) + v.sy;
        if (!g.fits(it, gx, gy)) continue;
        g.place(it, gx, gy);
        _hand = null; _sel = it;
        _commitPack();
        return true;
      }
      _say('It will not go there — right-click puts it back.', false);
      return false;
    }
    if (h.kind === 'gun') {
      let m = R.mounts.find(z => Utils.pointInRect(mx, my, z.x, z.y, z.w, z.h));
      // the roof of the ship in the picture (update128)
      const roof = !m ? _loRoofAt(mx, my) : null;
      if (roof) {
        if (roof.slot != null) m = { slot: roof.slot };
        else {
          const free = R.mounts.find(z => !Base.shipWeapons(_shipIdx).some(f => f.slot === z.slot));
          if (free) m = { slot: free.slot };
          else if (h.from === 'rack') { _say('Every mount on her is taken — drop it on a gun to swap.', false); _hand = null; return false; }
        }
      }
      if (h.from === 'rack' && m) {
        // A gun already on that mount comes off first — onto the shelf.
        const fitted = Base.shipWeapons(_shipIdx).find(f => f.slot === m.slot);
        const key = Base.armoury()[h.index];
        if (fitted) {
          const off = Base.uninstallWeapon(_shipIdx, m.slot);
          if (!off.ok) { _say(off.message, false); _hand = null; return false; }
        }
        // the index may have moved when the old gun went onto the shelf
        const idx = Base.armoury().indexOf(key);
        const r = Base.installWeapon(_shipIdx, idx >= 0 ? idx : h.index, m.slot);
        _say(r.message, r.ok);
        _hand = null; _syncStore(); _buildHold();
        return r.ok;
      }
      if (h.from === 'mount' && Utils.pointInRect(mx, my, R.rackPanel.x, R.rackPanel.y, R.rackPanel.w, R.rackPanel.h)) {
        const r = Base.uninstallWeapon(_shipIdx, h.slot);
        _say(r.message, r.ok);
        _hand = null; _syncStore(); _buildHold();
        return r.ok;
      }
      if (h.from === 'mount' && m && m.slot !== h.slot) {
        // mount to mount: off onto the shelf, then onto the chosen mount
        const key = Base.shipWeapons(_shipIdx).find(f => f.slot === h.slot)?.defKey;
        const occupied = Base.shipWeapons(_shipIdx).some(f => f.slot === m.slot);
        if (key && !occupied) {
          const off = Base.uninstallWeapon(_shipIdx, h.slot);
          if (off.ok) {
            const r = Base.installWeapon(_shipIdx, Base.armoury().indexOf(key), m.slot);
            _say(r.message, r.ok);
          } else _say(off.message, false);
        }
        _hand = null; _syncStore(); _buildHold();
        return true;
      }
      _hand = null;
      return false;
    }
    if (h.kind === 'crew') {
      const room = _loRoomAt(mx, my);
      if (room) {
        _picked.add(h.id);
        _posts[h.id] = _autoPost(h.id, room);
        _hand = null;
        return true;
      }
      if (Utils.pointInRect(mx, my, R.deckPanel.x, R.deckPanel.y, R.deckPanel.w, R.deckPanel.h)) {
        _picked.add(h.id); _hand = null; return true;
      }
      if (Utils.pointInRect(mx, my, R.barrPanel.x, R.barrPanel.y, R.barrPanel.w, R.barrPanel.h)) {
        _picked.delete(h.id); delete _posts[h.id]; _hand = null; return true;
      }
      _hand = null;
      return false;
    }
    return false;
  }

  /** Whatever is in the hand goes back where it came from. Never dropped. */
  function _loReturn() {
    const h = _hand;
    if (!h) return true;
    if (h.kind === 'cargo') {
      const it = h.item;
      it.rot = h.homeRot;
      if (!(h.from.place(it, h.homeX, h.homeY) || h.from.autoPlace(it))) {
        const other = h.from === _hold ? liveShelf() : _hold;
        if (!other?.autoPlace(it)) return false;      // stays in the hand
      }
      _commitPack();
    }
    _hand = null;
    return true;
  }

  /** The crate in the hand goes straight to the other grid (double-click). */
  function _loQuickMove() {
    const h = _hand;
    if (!h || h.kind !== 'cargo') return false;
    const it = h.item, to = h.from === _hold ? liveShelf() : _hold;
    for (const target of to.items) {
      if (!CargoGrid.canMerge(it, target)) continue;
      CargoGrid.merge(it, target);
      if (it.qty <= 0) { _hand = null; _commitPack(); return true; }
    }
    if (to.autoPlace(it)) { _hand = null; _sel = it; _commitPack(); return true; }
    _loReturn();
    _say(to === _hold ? 'The hold is full.' : 'No room on the shelf.', false);
    return false;
  }

  /** Take what is under the cursor into the hand. */
  function _loPick(mx, my) {
    const R = _loRects();
    const c = _loCellAt(mx, my, R);
    if (c) {
      const it = c.grid.at(c.cx, c.cy);
      if (!it) return false;
      c.grid.remove(it);
      _hand = { kind: 'cargo', item: it, from: c.grid, homeX: it.x, homeY: it.y, homeRot: it.rot };
      _sel = it;
      return true;
    }
    for (const z of R.mounts) {
      if (!Utils.pointInRect(mx, my, z.x, z.y, z.w, z.h)) continue;
      const f = Base.shipWeapons(_shipIdx).find(g => g.slot === z.slot);
      if (!f) return false;
      _hand = { kind: 'gun', from: 'mount', slot: z.slot, key: f.defKey };
      return true;
    }
    // …or a gun off the roof of the ship in the picture (update128)
    {
      const roof = _loRoofAt(mx, my);
      const f = roof?.slot != null ? Base.shipWeapons(_shipIdx).find(g => g.slot === roof.slot) : null;
      if (f) { _hand = { kind: 'gun', from: 'mount', slot: roof.slot, key: f.defKey }; return true; }
    }
    const rack = Base.armoury();
    for (let vi = 0; vi < R.rack.vis; vi++) {
      const i = _rackScroll + vi;
      if (i >= rack.length) break;
      const ry = R.rack.y + vi * R.rack.pitch;
      if (Utils.pointInRect(mx, my, R.rack.x, ry, R.rack.w, R.rack.h)) {
        _hand = { kind: 'gun', from: 'rack', index: i, key: rack[i] };
        return true;
      }
    }
    // his weapon's box on his card: a double-click takes it off him (update210)
    {
      const az = _armZones.find(q => Utils.pointInRect(mx, my, q.x, q.y, q.w, q.h));
      if (az) {
        if (_lastArmClick && _lastArmClick.id === az.id && _loClock - _lastArmClick.t <= 0.35) { _lastArmClick = null; _loDisarmAt(mx, my); return 'armed'; }
        _lastArmClick = { id: az.id, t: _loClock };
        return 'armed';
      }
    }
    // a man staying home, or a man on deck
    for (const z of _loBarrZones(R)) {
      if (!Utils.pointInRect(mx, my, z.x, z.y, z.w, z.h)) continue;
      if (z.cmd) { _commanderId = z.id; return 'seat'; }       // a commander is seated by a click
      _hand = { kind: 'crew', from: 'barracks', id: z.id };
      return true;
    }
    for (const z of _loDeckZones(R)) {
      if (!Utils.pointInRect(mx, my, z.x, z.y, z.w, z.h)) continue;
      _hand = { kind: 'crew', from: 'deck', id: z.id };
      return true;
    }
    return false;
  }

  /** Who stays home, in list order: hands first, then commanders not seated. */
  function _loHomeList() {
    const hands = Base.crew().filter(c => !_picked.has(c.id));
    const caps = (Base.commanders?.() ?? []).filter(c => !c.away && c.id !== _commanderId);
    return [...hands.map(c => ({ rec: c, cmd: false })), ...caps.map(c => ({ rec: c, cmd: true }))];
  }
  function _loBarrZones(R = _loRects()) {
    const list = _loHomeList();
    _barrScroll = Utils.clamp(_barrScroll, 0, Math.max(0, list.length - R.barr.vis));
    return list.slice(_barrScroll, _barrScroll + R.barr.vis).map((e, i) => ({
      x: R.barr.x, y: R.barr.y + i * R.barr.pitch, w: R.barr.w, h: R.barr.h, id: e.rec.id, cmd: e.cmd, rec: e.rec,
    }));
  }
  const LO_CARDS = { std: true };
  function _loDeckZones(R = _loRects()) {
    const aboard = Base.crew().filter(c => _picked.has(c.id));
    const cols = LO_CARDS.std || aboard.length > 4 ? 3 : 2;                    // the men's cards one size too (update381)
    const gap = 6, w = Math.floor((R.crewArea.w - gap * (cols - 1)) / cols), h = 32;
    const vis = cols * 2;
    _deckScroll = Utils.clamp(_deckScroll, 0, Math.max(0, Math.ceil((aboard.length - vis) / cols)));
    return aboard.slice(_deckScroll * cols, _deckScroll * cols + vis).map((c, i) => ({
      x: R.crewArea.x + (i % cols) * (w + gap), y: R.crewArea.y + Math.floor(i / cols) * (h + (R.crewArea.gap ?? 2)),
      w, h, id: c.id, rec: c,
    }));
  }

  /** Mouse and keys while the loadout is open. Returns an action or null. */
  function _loUpdate(dt) {
    _loClock += dt;
    const mx = Input.mouse.x, my = Input.mouse.y;
    const R = _loRects();

    if (Input.isPressed('KeyR') && _hand?.kind === 'cargo') {
      const it = _hand.item; it.rot = (it.rot + 1) % 4;
    }
    if ((Input.mouse.rightPressed || Input.isPressed('Escape')) && _hand) { _loReturn(); return null; }
    /* HIS FILE FROM HIS CARD (update308, jj 7.12: „info kapitana powinno zawsze się otwierać, jak klikniemy na niego na liście czy
       w bazie, nie tylko w messie"): a click opens it; a RIGHT-click sends him back to the mess, as the click used to */
    if (Input.mouse.rightPressed && _commanderId && Utils.pointInRect(mx, my, R.cmdSlot.x, R.cmdSlot.y, R.cmdSlot.w, R.cmdSlot.h)) {
      _commanderId = null; Audio.sfx.uiClick?.(); return null;
    }
    if (Input.isPressed('Escape')) { _screen = null; return null; }
    if (Input.isPressed('Enter') || Input.isPressed('NumpadEnter')) { if (!_hand) return _act('toDest'); }

    const wheel = Input.mouse.scrollDelta || 0;
    if (wheel) {
      const step = wheel > 0 ? 1 : -1;
      if (Utils.pointInRect(mx, my, R.shelfPanel.x, R.shelfPanel.y, R.shelfPanel.w, R.shelfPanel.h)) {
        const g = liveShelf();
        if (g && g.rows > R.shelf.vr) _shelfView.y += step; else _shelfView.x += step;
        _shelfWin(R);
      } else if (Utils.pointInRect(mx, my, R.rackPanel.x, R.rackPanel.y, R.rackPanel.w, R.rackPanel.h)) {
        _rackScroll = Utils.clamp(_rackScroll + step, 0, Math.max(0, Base.armoury().length - R.rack.vis));
      } else if (Utils.pointInRect(mx, my, R.barrPanel.x, R.barrPanel.y, R.barrPanel.w, R.barrPanel.h)) {
        _barrScroll += step; _loBarrZones(R);
      } else if (Utils.pointInRect(mx, my, R.deckPanel.x, R.deckPanel.y, R.deckPanel.w, R.deckPanel.h)) {
        _deckScroll += step; _loDeckZones(R);
      }
      return null;
    }

    /* A HELD DRAG: the button went down on something and came up somewhere
       else, more than a few pixels away — that is a drop. A plain click
       (down and up on the spot) leaves the thing in the hand. */
    if (Input.mouse.leftReleased && _hand && _press &&
        Math.hypot(mx - _press.x, my - _press.y) > 8) {
      _press = null;
      _loDrop(mx, my);
      return null;
    }
    if (Input.mouse.leftReleased) _press = null;
    if (!Input.mouse.leftPressed) return null;

    // Buttons and other zones win over the grids.
    for (const z of _zones) {
      if (!Utils.pointInRect(mx, my, z.x, z.y, z.w, z.h)) continue;
      if (_hand && !['scrollShelf', 'loFilter'].includes(z.act)) break;     // a hand drops, it does not press
      Audio.sfx.uiClick?.();
      return _act(z.act, z.arg);
    }
    if (_hand) {
      // Double-click on the spot it came from sends a crate across.
      if (_hand.kind === 'cargo' && _loClock - _lastPick <= 0.35) {
        const c = _loCellAt(mx, my, R);
        if (c && c.grid === _hand.from &&
            c.cx >= _hand.homeX && c.cx < _hand.homeX + _hand.item.w &&
            c.cy >= _hand.homeY && c.cy < _hand.homeY + _hand.item.h) { _loQuickMove(); return null; }
      }
      if (_hand.kind === 'gun' && _hand.from === 'rack' && _loClock - _lastPick <= 0.35) {
        // double-click on a rack card: onto the first free mount
        const r = Base.installWeapon(_shipIdx, _hand.index);
        _say(r.message, r.ok); _hand = null; _syncStore(); _buildHold();
        return null;
      }
      /* …AND THE OTHER WAY (update154, jj: "x2 klik i odinstalujemy jak klikniemy na broń
         na statku albo powyżej w Loadout menu"): double-click on a fitted gun — on her
         roof or on its mount card — takes it off, back onto the shelf. */
      if (_hand.kind === 'gun' && _hand.from === 'mount' && _loClock - _lastPick <= 0.35) {
        const r = Base.uninstallWeapon(_shipIdx, _hand.slot);
        _say(r.message, r.ok); _hand = null; _syncStore(); _buildHold();
        return null;
      }
      if (_hand.kind === 'crew' && _loClock - _lastPick <= 0.35) {
        // double-click on a man: aboard / home
        if (_hand.from === 'barracks') _picked.add(_hand.id);
        else { _picked.delete(_hand.id); delete _posts[_hand.id]; }
        _hand = null;
        return null;
      }
      _loDrop(mx, my);
      return null;
    }
    // Commander slot and animal slot are clicks, not carries.
    if (Utils.pointInRect(mx, my, R.cmdSlot.x, R.cmdSlot.y, R.cmdSlot.w, R.cmdSlot.h)) {
      if (_commanderId) { _dossierId = _commanderId; Audio.sfx.uiClick?.(); }   // update308: his file (right-click: back to the mess)
      return null;
    }
    if (Utils.pointInRect(mx, my, R.petSlot.x, R.petSlot.y, R.petSlot.w, R.petSlot.h)) {
      const pets = Base.pets?.() ?? [];
      const i = pets.findIndex(p => p.id === _petId);
      _petId = i + 1 < pets.length ? pets[i + 1].id : null;
      return null;
    }
    const got = _loPick(mx, my);
    if (got === true) { _lastPick = _loClock; _press = { x: mx, y: my }; Audio.sfx.uiClick?.(); }
    return null;
  }

  /* ── drawing ──────────────────────────────────────────────────────── */

  function _loPanel(ctx, r, title, note, accent = '#4db8ff', ic = null) {
    if (_tidy()) {                                              // the band inside the frame, the window's sign before its name (update392)
      UIKit.panel(ctx, r.x, r.y, r.w, r.h, { accent, glass: 0.9, sun: false, tight: r.h < 400 });      // seven of them side by side in the loadout: the narrow frame
      _loBand(ctx, r, accent);
      const K = UIKit, off = r.h < 400 ? 0 : 7, tx = r.x + 12 + off + (ic ? 19 : 0);      // a tall window has the wide frame: its name off the step in the corner
      if (ic) K.icon(ctx, ic, r.x + 19 + off, r.y + 13, 15, accent);
      K.text(ctx, title, tx, r.y + 17, { size: 12, col: accent, title: true });
      if (note) {
        ctx.font = `12px ${K.FONT.title}`;
        const tw = ctx.measureText?.(title)?.width ?? 80;
        ctx.font = `10px ${K.FONT.data}`;
        K.text(ctx, _clip(ctx, note, r.w - tw - (tx - r.x) - 20), tx + tw + 10, r.y + 17, { size: 10, col: '#a9bdd4' });
      }
      return;
    }
    ctx.save();
    if (_kitOn()) UIKit.panel(ctx, r.x, r.y, r.w, r.h, { accent, glass: 0.88 });   // the kit's frame (update343); the title band as before
    else {
      ctx.fillStyle = 'rgba(10,14,26,0.94)';
      ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 6); ctx.fill();
      ctx.strokeStyle = '#1e2d4a'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 6); ctx.stroke();
    }
    const g = ctx.createLinearGradient ? ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y) : null;
    if (g) { g.addColorStop(0, accent + '30'); g.addColorStop(1, accent + '00'); }
    ctx.fillStyle = g || 'rgba(77,184,255,0.1)';
    ctx.beginPath(); ctx.roundRect(r.x + 1, r.y + 1, r.w - 2, 24, [6, 6, 0, 0]); ctx.fill();
    ctx.fillStyle = accent; ctx.fillRect(r.x + 1, r.y + 6, 2, 14);
    ctx.textAlign = 'left';
    ctx.fillStyle = accent; ctx.font = '11px Orbitron, monospace';
    ctx.fillText(title, r.x + 12, r.y + 17);
    if (note) {
      const tw = ctx.measureText ? ctx.measureText(title).width : 80;
      ctx.fillStyle = '#9fb4cc'; ctx.font = '9px Share Tech Mono, monospace';
      ctx.fillText(_clip(ctx, note, r.w - tw - 34), r.x + 22 + tw, r.y + 17);
    }
    ctx.restore();
  }

  /** The coloured band along a window's top edge. */
  function _loBand(ctx, r, accent, h = 25) {
    ctx.save();
    if (ctx.createLinearGradient) { const g = ctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y); g.addColorStop(0, UIKit.rgba(accent, 0.24)); g.addColorStop(1, UIKit.rgba(accent, 0)); ctx.fillStyle = g; }
    else ctx.fillStyle = UIKit.rgba(accent, 0.1);
    const d = _trimOn() ? 5 : 3;
    ctx.fillRect(r.x + d, r.y + d, r.w - 2 * d, h - d);
    ctx.restore();
  }
  function _drawLoadout(ctx, W, H, b) {
    _kit = KIT.on && KIT_TABS.has('LOADOUT') && typeof UIKit !== 'undefined';     // update343: the kit's loadout
    try { _drawLoadoutIn(ctx, W, H, b); } finally { _kit = false; }
  }
  function _drawLoadoutIn(ctx, W, H, b) {
    const R = _loRects(W, H);
    // A screen of its own: nothing of the base shows through it.
    ctx.fillStyle = '#05070d'; ctx.fillRect(0, 0, W, H);
    const hall = _kitOn() && typeof TownView !== 'undefined' ? TownView.painted?.('HANGAR') : null;
    if (hall) {                                  // the kit (update343): the painted hangar behind the panels, dimmed
      ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(hall, 0, 0, W, H); ctx.restore();
      ctx.fillStyle = 'rgba(5,7,13,0.55)'; ctx.fillRect(0, 0, W, H);
    } else {
      Renderer.drawBackground(0);
      ctx.fillStyle = 'rgba(5,7,13,0.80)'; ctx.fillRect(0, 0, W, H);
    }

    // ── header ──
    ctx.textAlign = 'left';
    const td = _tidy();
    if (td) {                                                   // on one line, clear of the windows under it (update392)
      UIKit.lineIcon(ctx, 'cargo', 34, 25, 22, '#f6d88f');
      UIKit.text(ctx, 'LOADOUT', 52, 33, { size: 21, col: '#f6d88f', title: true });
      ctx.font = `21px ${UIKit.FONT.title}`;
      UIKit.text(ctx, 'drag: shelf ⇄ hold · rack ⇄ mounts · barracks ⇄ deck · a man onto a room', 66 + (ctx.measureText?.('LOADOUT')?.width ?? 120), 32, { size: 10, col: '#8aa0ba' });
    } else {
    ctx.fillStyle = '#e2ecf8'; ctx.font = '20px Orbitron, monospace';
    ctx.fillText('LOADOUT', 24, 28);
    ctx.fillStyle = '#8aa0ba'; ctx.font = '9px Share Tech Mono, monospace';
    ctx.fillText('drag: shelf ⇄ hold · rack ⇄ mounts · barracks ⇄ deck · a man onto a room', 24, 40);   // clear of the toast (update234), and of the panels under it (update391)
    }
    const entry = b.ships[_shipIdx];
    const def = entry ? (SHIP_CATALOG[entry.key] || { label: entry.key }) : null;
    if (b.ships.length > 1) {
      const n = b.ships.length;
      _btn(ctx, 522, 12, 26, 26, '◄', { act: 'ship', arg: (_shipIdx - 1 + n) % n });
      _btn(ctx, 732, 12, 26, 26, '►', { act: 'ship', arg: (_shipIdx + 1) % n });
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#c8e8ff'; ctx.font = '14px Orbitron, monospace';
    ctx.fillText(def ? String(def.label).toUpperCase() : 'NO SHIP', 640, 26);
    if (entry) {
      const sh = _entryShip(entry);
      ctx.fillStyle = '#8aa0ba'; ctx.font = '9px Share Tech Mono, monospace';
      ctx.fillText(`berth ${_shipIdx + 1}/${b.ships.length} · hull ${Math.round(sh?.hull ?? 0)}/${Math.round(sh?.hullMax ?? 0)}`, 640, 39);
    }
    if (td) _purse(ctx, W - 24, 32, 18);
    else {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#1aff8c'; ctx.font = '16px Share Tech Mono, monospace';
    ctx.fillText(`${Base.cc()} CC`, W - 24, 30);
    }
    ctx.textAlign = 'left';

    _armZones = []; Renderer.clearSkillStripHits?.();
    _loShelf(ctx, R);
    _loRack(ctx, R);
    _loHold(ctx, R);
    _loBarracks(ctx, R);
    _loTanks(ctx, R);                    // her tanks, filled here too (update204)
    _loMounts(ctx, R);
    _loStage(ctx, R, entry);
    _loDeck(ctx, R);
    _loFooter(ctx, R, b);
    _loHandDraw(ctx, R);
    if (!_hand) _loTips(ctx);
  }

  /* ── HIS WEAPON ON HIS CARD (update210, jj: "przy załogancie info, jaką ma broń — mała ikonka;
     najedziesz — info o broni; najedziesz na ikonkę i pipsy umiejętności — info o tej umiejętności
     i że od 3 poziomu jest specjalistą, idealny pod kapitana"; "broń z magazynu przeciągnięta na
     załoganta — zakłada; dwa razy klik u załoganta — wraca do magazynu; nowa na starą — stara się
     odkłada") ── */
  const ARM_BOX = { w: 30, h: 15 };
  let _armZones = [];
  let _lastArmClick = null;
  function _armRect(z) { return { x: z.x + z.w - ARM_BOX.w - 4, y: z.y + 3, w: ARM_BOX.w, h: ARM_BOX.h }; }
  function _loArmIcon(ctx, z) {
    if (typeof CrewArms === 'undefined') return;
    const r = _armRect(z), key = CrewArms.of(z.rec), rar = CrewArms.rarityOf(z.rec), col = key ? CrewArms.RARITY[rar].col : '#2a3346';
    const hot = _hand?.kind === 'cargo' && _hand.item?.def?.kind === 'sidearm' && Utils.pointInRect(Input.mouse.x, Input.mouse.y, z.x, z.y, z.w, z.h);
    ctx.save();
    ctx.fillStyle = key ? Utils.rgba(col, 0.18) : 'rgba(8,12,22,0.8)'; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = hot ? '#1aff8c' : col; ctx.lineWidth = hot ? 2 : 1; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    if (key) CrewArms.icon(ctx, key, r.x + r.w / 2, r.y + r.h / 2, CrewArms.iconScale(key, r.w - 4, r.h - 4), { w: r.w - 4, h: r.h - 4 }, rar);
    else { ctx.fillStyle = '#3a4560'; ctx.font = '8px Share Tech Mono, monospace'; ctx.textAlign = 'center'; ctx.fillText('FIST', r.x + r.w / 2, r.y + 10); }
    ctx.restore();
    _armZones.push({ id: z.id, rec: z.rec, card: { x: z.x, y: z.y, w: z.w, h: z.h }, ...r });
  }
  /** A skill's hover (update210; one place for it since update392): what it is good for, and what its third square means. */
  function _skillTipLines(key, level) {
    const D = SKILL_DEFS[key], max = typeof MAX_SKILL_LEVEL !== 'undefined' ? MAX_SKILL_LEVEL : 3;
    return [[`${D.label} — ${level}/${max}`, D.color], [D.tip ?? '', '#c8d8f0'],
            level >= max ? ['SPECIALIST — the skill is full: nobody does it better. Ideal for a commander.', '#ffd24a']
                         : [`At ${max}/${max} the skill is full: a specialist, ideal for a commander.`, '#9fb4cc']];
  }
  /** What a weapon on a card or a skill pip is, under the cursor. */
  function _loTips(ctx) {
    const mx = Input.mouse.x, my = Input.mouse.y;
    const a = _armZones.find(z => Utils.pointInRect(mx, my, z.x, z.y, z.w, z.h));
    let lines = null, col = '#c8d8f0';
    if (a && typeof CrewArms !== 'undefined') {
      const key = CrewArms.of(a.rec), rar = CrewArms.rarityOf(a.rec), d = key ? CrewArms.def(key) : null, R = CrewArms.RARITY[rar];
      if (!d) lines = [[`${a.rec.name}: bare fists`, '#c8d8f0'], ['Drag a sidearm from the warehouse onto him to arm him.', '#9db1c8']];
      else {
        col = R.col;
        const hit = d.kind === 'melee' ? `hand to hand ×${(d.mult * R.mult).toFixed(2)}` : `${Math.round(d.dmg * R.mult)} a shot (+${d.perLvl} a COMBAT level) · ${d.ammo} charges`;
        lines = [[CrewArms.labelOf(key, rar), R.col], [`${R.label} · ${d.kind === 'melee' ? 'blade' : 'gun'} · ${hit}`, '#c8d8f0'],
                 ...(CrewArms.perkOf(key, rar) ? [[`and it ${CrewArms.perkOf(key, rar)}`, CrewArms.RARITY.helium.col]] : []),
                 [d.desc, '#9fb4cc'], ['double-click: back to the warehouse · drop another on him: swap', '#8aa0ba']];
      }
    } else {
      const s = (Renderer.skillStripHits?.() ?? []).find(z => Utils.pointInRect(mx, my, z.x, z.y, z.w, z.h));
      if (s && typeof SKILL_DEFS !== 'undefined') {
        col = SKILL_DEFS[s.key].color;
        lines = _skillTipLines(s.key, s.level);
      }
    }
    if (!lines) return;
    _tipBox(ctx, mx, my, lines, col);
  }
  function _tipBox(ctx, mx, my, lines, col) {
    ctx.save();
    ctx.font = '10px Share Tech Mono, monospace';
    const W = 300, wrapped = [];
    lines.forEach(([t, c]) => { let line = ''; for (const w of String(t).split(' ')) { if (line && ctx.measureText(line + w).width > W - 16) { wrapped.push([line.trim(), c]); line = ''; } line += w + ' '; } if (line.trim()) wrapped.push([line.trim(), c]); });
    const gild = _trimOn(), pad = gild ? 3 : 0, H = 10 + wrapped.length * 13 + 2 * pad;
    const x = Utils.clamp(mx + 14, 6, 1280 - W - 6), y = Utils.clamp(my + 14, 6, 720 - H - 6);
    if (gild) UITrim.bubble(ctx, x, y, W, H, { accent: col, tail: 'none' });      // in the windows' own metal (update392)
    else { ctx.fillStyle = 'rgba(6,9,16,0.96)'; ctx.fillRect(x, y, W, H); }
    if (gild) { /* its frame is on it */ } else if (_tidy()) { ctx.strokeStyle = '#c79a3f'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, W - 1, H - 1); ctx.fillStyle = col; ctx.fillRect(x + 1, y + 1, 3, H - 2); }      // the kit's gold, the thing's colour down its side (update392)
    else {
    ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, W - 1, H - 1);
    }
    ctx.textAlign = 'left';
    wrapped.forEach(([t, c], i) => { ctx.fillStyle = c; ctx.fillText(t, x + 8 + pad, y + 14 + pad + i * 13); });
    ctx.restore();
  }
  /** A sidearm in the hand dropped on a man (staying home or aboard): he takes it. */
  function _loArmDrop(mx, my) {
    const h = _hand;
    if (!h || h.kind !== 'cargo' || h.item?.def?.kind !== 'sidearm') return false;
    const z = _armZones.find(q => Utils.pointInRect(mx, my, q.card.x, q.card.y, q.card.w, q.card.h));
    if (!z) return false;
    const it = h.item, g = h.from;
    it.rot = h.homeRot;
    if (!(g.place(it, h.homeX, h.homeY) || g.autoPlace(it))) return false;
    const r = Base.armCrewFrom(z.id, g, it);
    if (!r.ok) { g.remove(it); _say(r.message, false); _loReturn(); return true; }
    _hand = null; _sel = null; _commitPack(); _say(r.message, true);
    return true;
  }
  /** Double-click on his weapon: off him, onto the warehouse shelf. */
  function _loDisarmAt(mx, my) {
    const z = _armZones.find(q => Utils.pointInRect(mx, my, q.x, q.y, q.w, q.h));
    if (!z || typeof CrewArms === 'undefined' || !CrewArms.of(z.rec)) return false;
    const r = Base.disarmCrewTo(z.id, liveShelf());
    if (r.ok) _commitPack();
    _say(r.message, r.ok);
    return true;
  }


  /** A grid of the loadout at its window's scale (update242). */
  function _loGrid(ctx, g, r, v, opts) {
    const k = r.k ?? 1;
    if (k === 1) { LootScreen.drawCargoGrid(ctx, g, r.x, r.y, v, opts); return; }
    ctx.save(); ctx.translate(r.x, r.y); ctx.scale(k, k);
    LootScreen.drawCargoGrid(ctx, g, 0, 0, v, opts);
    ctx.restore();
  }

  function _loShelf(ctx, R) {
    const g = liveShelf();
    _loPanel(ctx, R.shelfPanel, 'BASE WAREHOUSE', g ? `${g.usedCells()}/${g.capacity} cells` : '', '#ffd780', 'shelf');
    const F = R.filters;
    LO_FILTERS.forEach((f, i) => {
      _btn(ctx, F.x + i * (F.w + F.gap), F.y, F.w, F.h, f,
           { act: 'loFilter', arg: f, on: _filter === f, col: _filter === f ? '#ffd780' : '#7d94b0',
             font: '9px Share Tech Mono, monospace' });
    });
    if (!g) return;
    const v = _shelfWin(R);
    _loGrid(ctx, g, R.shelf, v, { sel: _sel, dim: _filter === 'ALL' ? null : _filterHides });
    // scroll arrows for a shelf bigger than its window
    if (g.cols > v.vc) {
      const y = R.shelf.y + R.shelf.h + 4;
      _btn(ctx, R.shelf.x, y, 18, 12, '◄', { act: v.sx > 0 ? 'scrollShelf' : null, arg: { dx: -1, dy: 0 }, enabled: v.sx > 0, font: '8px Share Tech Mono, monospace' });
      _btn(ctx, R.shelf.x + R.shelf.w - 18, y, 18, 12, '►', { act: v.sx + v.vc < g.cols ? 'scrollShelf' : null, arg: { dx: 1, dy: 0 }, enabled: v.sx + v.vc < g.cols, font: '8px Share Tech Mono, monospace' });
      const tw = R.shelf.w - 44, tx = R.shelf.x + 22;
      ctx.fillStyle = 'rgba(6,9,16,0.9)'; ctx.fillRect(tx, y + 3, tw, 6);
      const ww = Math.max(12, tw * v.vc / g.cols);
      ctx.fillStyle = 'rgba(255,215,128,0.6)';
      ctx.fillRect(tx + (tw - ww) * (v.sx / Math.max(1, g.cols - v.vc)), y + 3, ww, 6);
    }
    if (g.rows > v.vr) {
      const x = R.shelf.x + R.shelf.w + 4;
      _btn(ctx, x, R.shelf.y, 12, 16, '▲', { act: 'scrollShelf', arg: { dx: 0, dy: -1 }, enabled: v.sy > 0, font: '8px Share Tech Mono, monospace' });
      _btn(ctx, x, R.shelf.y + R.shelf.h - 16, 12, 16, '▼', { act: 'scrollShelf', arg: { dx: 0, dy: 1 }, enabled: v.sy + v.vr < g.rows, font: '8px Share Tech Mono, monospace' });
    }
    ctx.fillStyle = '#7d94b0'; ctx.font = '9px Share Tech Mono, monospace'; ctx.textAlign = 'left';
    ctx.fillText('click: take · click: put · double-click: across · R: rotate', R.shelf.x, R.shelfPanel.y + R.shelfPanel.h - 8);
  }

  /** A list longer than its window says so in the window's own head (update392: the rack's „1–3 of 4 · wheel” lay on the words
   *  beside its name, the barracks' stood on the frame, and six of eight men aboard said nothing). */
  const _loMore = (from, vis, n) => `${from + 1}–${Math.min(n, from + vis)} shown, wheel for the rest`;
  function _loRack(ctx, R) {
    const rack = Base.armoury();
    _rackScroll = Utils.clamp(_rackScroll, 0, Math.max(0, rack.length - R.rack.vis));
    const more = rack.length > R.rack.vis, said = more && _tidy();
    _loPanel(ctx, R.rackPanel, 'ARMOURY RACK', said ? `${rack.length} guns · ${_loMore(_rackScroll, R.rack.vis, rack.length)}`
      : `${rack.length} gun${rack.length === 1 ? '' : 's'} on the shelf · drag onto a mount`, '#ff8a95', 'weapon');
    if (!rack.length) {
      ctx.fillStyle = '#7d94b0'; ctx.font = '11px Share Tech Mono, monospace'; ctx.textAlign = 'left';
      ctx.fillText('No spare guns. Guns you bring home land here.', R.rack.x, R.rack.y + 24);
    }
    rack.slice(_rackScroll, _rackScroll + R.rack.vis).forEach((key, vi) => {
      const i = _rackScroll + vi;
      const inHand = _hand?.kind === 'gun' && _hand.from === 'rack' && _hand.index === i;
      ctx.save(); if (inHand) ctx.globalAlpha = 0.35;
      Renderer.drawWeaponCard(ctx, key, R.rack.x, R.rack.y + vi * R.rack.pitch, 'M',
        { w: R.rack.w, h: R.rack.h, corner: 'ON THE RACK' });
      ctx.restore();
    });
    if (more && !said) {
      ctx.fillStyle = '#8aa0ba'; ctx.font = '9px Share Tech Mono, monospace'; ctx.textAlign = 'right';
      ctx.fillText(`${_rackScroll + 1}–${Math.min(rack.length, _rackScroll + R.rack.vis)} of ${rack.length} · wheel`,
                   R.rackPanel.x + R.rackPanel.w - 12, R.rackPanel.y + 17);
      ctx.textAlign = 'left';
    }
  }

  function loadoutSupplyRect(R = _loRects(Renderer.getWidth(), Renderer.getHeight())) {
    const P = R.holdPanel; return _tidy() ? { x: P.x + P.w - 99, y: P.y + 10, w: 88, h: 18 } : { x: P.x + P.w - 92, y: P.y + 3, w: 86, h: 19 };      // inside the frame, not on its corner (update392)
  }
  function _loHold(ctx, R) {
    if (!_hold) _buildHold();
    const hc = _holdCounts();
    _loPanel(ctx, R.holdPanel, 'SHIP HOLD', `${hc.used}/${hc.cap} cells`, '#1aff8c', 'cargo');
    /* TO SUPPLY (update220, jj: "w loadout powinien być przycisk kierujący do supply"): the shelf and the shop,
       one click from her hold */
    { const B = loadoutSupplyRect(R); _btn(ctx, B.x, B.y, B.w, B.h, 'SUPPLY ▶', { act: 'loSupply', col: '#ffd780', font: '10px Share Tech Mono, monospace' }); }
    if (!_hold) return;
    _loGrid(ctx, _hold, R.hold, _holdWin(R), { sel: _sel });
    const row = R.holdPanel.y + R.holdPanel.h - 14;
    if (_tidy()) {
      [['he2', 'He2', 'fuel', '#ff6b7a'], ['missile', 'MISSILES', 'missiles', '#ffb347'], ['medkit', 'MEDKITS', 'heal', '#3aff6a'], ['ration', 'RATIONS', 'food', '#c8d8f0']].forEach(([ic, label, k, col], i) => {
        const x = R.holdPanel.x + 14 + i * 86, n = hc[k], none = k === 'fuel' ? '#ff5566' : '#7f93ab';
        UIKit.icon(ctx, ic, x + 7, row - 4, 15, col);
        UIKit.text(ctx, String(n), x + 19, row + 1, { size: 13, col: n ? '#e9f2ff' : none });
        ctx.font = `13px ${UIKit.FONT.data}`;
        UIKit.text(ctx, label, x + 22 + (ctx.measureText?.(String(n))?.width ?? 8), row + 1, { size: 9, col: n ? col : none });
      });
      return;
    }
    [['He2', 'fuel', '#ff6b7a'], ['MSL', 'missiles', '#ffb347'], ['MED', 'heal', '#3aff6a'], ['FOOD', 'food', '#8fa8c0']]
      .forEach(([label, k, col], i) => {
        const x = R.holdPanel.x + 18 + i * 86;
        const n = hc[k];
        ctx.textAlign = 'left';
        ctx.fillStyle = n ? col : (k === 'fuel' ? '#ff5566' : '#8aa0ba');
        ctx.font = '10px Share Tech Mono, monospace';
        ctx.fillText(label, x, row);
        ctx.fillStyle = n ? '#e2ecf8' : (k === 'fuel' ? '#ff5566' : '#8aa0ba');
        ctx.font = '12px Share Tech Mono, monospace';
        ctx.fillText(String(n), x + 36, row);
      });
  }

  /** Her tanks on the loadout (update204): He2 and air, how full, the bottles in,
   *  the pump. `_loTankRects` — where the buttons are, for the clicks and the tests. */
  function _loTankRects(R) {
    const P = R.tankPanel;
    /* update374 (jj 22.12: „w loadout tanks na pewno wychodzi”): two halves, each tank's bar with its two buttons under it,
       all clear of the frame; what the base gives for nothing is up in the title's line */
    const b = (x) => ({ x, y: P.y + 35, w: 78, h: 17 });
    return { he2: { step: b(P.x + 12), full: b(P.x + 94) }, air: { step: b(P.x + 188), full: b(P.x + 270) },
             beg: { x: P.x + 56, y: P.y + 3, w: 104, h: 16 } };
  }
  function _loTanks(ctx, R) {
    const P = R.tankPanel, t = Base.shipTanks?.(_shipIdx);
    if (!t) return;
    const dry = t.he2.amount <= 0 || t.air.amount <= 0;
    if (_kitOn()) UIKit.panel(ctx, P.x, P.y, P.w, P.h, { accent: dry ? '#ff5566' : '#4db8ff', glass: 0.88, tight: _tidy() });   // update343
    else {
      ctx.fillStyle = 'rgba(8,12,22,0.92)'; ctx.beginPath(); ctx.roundRect(P.x, P.y, P.w, P.h, 5); ctx.fill();
      ctx.strokeStyle = dry ? '#ff5566' : '#1e2d4a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(P.x + 0.5, P.y + 0.5, P.w - 1, P.h - 1, 5); ctx.stroke();
    }
    if (_tidy()) UIKit.text(ctx, 'TANKS', P.x + 12, P.y + 15, { size: 11, col: '#4db8ff', title: true });
    else {
    ctx.font = 'bold 10px Share Tech Mono, monospace'; ctx.textAlign = 'left'; ctx.fillStyle = '#4db8ff';
    ctx.fillText('TANKS', P.x + 12, P.y + 14);
    }
    if (dry) ctx.font = 'bold 10px Share Tech Mono, monospace';
    if (dry) { ctx.fillStyle = '#ff5566'; ctx.textAlign = 'right'; ctx.fillText('EMPTY — SHE CANNOT LEAVE', P.x + P.w - 12, P.y + 14); ctx.textAlign = 'left'; }
    [['he2', 'He2', '#ff6b7a', P.x + 12], ['air', 'AIR', '#8fd4ff', P.x + 188]].forEach(([k, label, col, x]) => {
      const v = t[k], f = v.cap > 0 ? v.amount / v.cap : 0, bw = 70, fc = f <= 0 ? '#ff5566' : f < 0.25 ? '#ffb020' : col;
      if (_kitOn()) UIKit.bar(ctx, x - 4, P.y + 19, bw + 32, 17, f, { col: fc, icon: k, iconCol: col, segments: 8 });   // update351: the v43 holder
      else {
        ctx.font = 'bold 9px Share Tech Mono, monospace'; ctx.fillStyle = col; ctx.fillText(label, x, P.y + 31);
        ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(x + 28, P.y + 23, bw, 9);
        ctx.fillStyle = fc; ctx.fillRect(x + 28, P.y + 23, Math.max(f > 0 ? 2 : 0, bw * f), 9);
      }
      ctx.font = '9px Share Tech Mono, monospace'; ctx.fillStyle = f <= 0 ? '#ff5566' : '#c8d8f0';
      ctx.fillText(`${Math.round(v.litres)}/${Math.round(v.capLitres)}L`, x + 28 + bw + 4, P.y + 31);
    });
    const B = _loTankRects(R), may = !Base.begRefusal?.(_shipIdx, _grids());
    /* what the base gives for nothing, in the place of the two keys that can do nothing there (update392: it stood in the
       title's line, on the frame) */
    const side = !may || !_tidy() ? null : t.he2.amount <= 0 && _stockOf('he2') <= 0 ? 'he2' : 'air';
    [['he2', '#ff6b7a'], ['air', '#8fd4ff']].forEach(([k, col]) => {
      if (k === side) return;
      const v = t[k], room = v.amount < v.cap - 1e-6, can = room && _stockOf(k) > 0, b = B[k];
      _btn(ctx, b.step.x, b.step.y, b.step.w, b.step.h, '+10 L', { act: can ? 'fillTanks' : null, arg: `step:${k}`, enabled: can, col, font: '9px Share Tech Mono, monospace' });
      _btn(ctx, b.full.x, b.full.y, b.full.w, b.full.h, room ? 'FULL' : 'FULL ✓', { act: can ? 'fillTanks' : null, arg: `full:${k}`, enabled: can, col, font: '9px Share Tech Mono, monospace' });
    });
    if (side) B.beg = { x: B[side].step.x, y: B[side].step.y, w: B[side].full.x + B[side].full.w - B[side].step.x, h: B[side].step.h };
    if (may) _btn(ctx, B.beg.x, B.beg.y, B.beg.w, B.beg.h, side ? 'ASK THE BASE — FREE' : 'ASK THE BASE', { act: 'fillTanks', arg: 'beg', enabled: true, col: '#1aff8c', font: '9px Share Tech Mono, monospace',
         sub: null });
  }

  function _loBarracks(ctx, R) {
    const list = _loHomeList();
    _loBarrZones(R);                                                                 // it clamps the scroll
    const more = list.length > R.barr.vis, said = more && _tidy();
    _loPanel(ctx, R.barrPanel, 'STAYING HOME', said ? `${list.length} here · ${_loMore(_barrScroll, R.barr.vis, list.length)}`
      : `${list.filter(e => !e.cmd).length} in the barracks · drag onto ${_tidy() ? 'her deck' : 'the deck or a room'}`, '#4db8ff', 'pod');
    if (!list.length) {
      ctx.fillStyle = '#7d94b0'; ctx.font = '11px Share Tech Mono, monospace'; ctx.textAlign = 'left';
      ctx.fillText('Everyone is aboard.', R.barr.x, R.barr.y + 24);
    }
    _loBarrZones(R).forEach(z => {
      const inHand = _hand?.kind === 'crew' && _hand.id === z.id;
      ctx.save(); if (inHand) ctx.globalAlpha = 0.35;
      Renderer.drawCrewCard(ctx, z.rec, z.x, z.y, 'M',
        { w: z.w, h: z.h, commander: z.cmd, hint: z.cmd ? 'click: in the chair' : null, skillStrip: true, reserve: z.cmd ? KIT_ROOM : ARM_BOX.w + 4 });
      ctx.restore();
      if (!z.cmd) _loArmIcon(ctx, z);
      /* …and a commander staying home has his KIT badge too (update285, jj 1.12: „brakuje jej, jak kapitan nie jest
         przydzielony — powinna być też, jak kapitan jest z boku w staying home") */
      else if (!inHand) _kitBadge(ctx, z.x + z.w - 30, z.y + 6, z.id);
    });
    if (more && !said) {
      ctx.fillStyle = '#8aa0ba'; ctx.font = '9px Share Tech Mono, monospace'; ctx.textAlign = 'right';
      ctx.fillText(`${_barrScroll + 1}–${Math.min(list.length, _barrScroll + R.barr.vis)} of ${list.length} · wheel`,
                   R.barrPanel.x + R.barrPanel.w - 12, R.barrPanel.y + R.barrPanel.h - 6);
      ctx.textAlign = 'left';
    }
  }

  function _loMounts(ctx, R) {
    const fitted = Base.shipWeapons(_shipIdx);
    _loPanel(ctx, R.mountPanel, 'MOUNTS', `${fitted.length} of ${R.mounts.length} fitted · double-click a gun: off`, '#ff8a95', 'weapon');
    if (!R.mounts.length) {
      ctx.fillStyle = '#ff5566'; ctx.font = '11px Share Tech Mono, monospace'; ctx.textAlign = 'left';
      ctx.fillText('This hull has no weapon bay.', 404, 102);
    }
    const carrying = _hand?.kind === 'gun';
    R.mounts.forEach(z => {
      const f = fitted.find(g => g.slot === z.slot);
      const inHand = _hand?.kind === 'gun' && _hand.from === 'mount' && _hand.slot === z.slot;
      if (f && !inHand) {
        Renderer.drawWeaponCard(ctx, f.defKey, z.x, z.y, 'S', { w: z.w, h: z.h, on: true, prefix: `${z.slot + 1}· ` });
        if (carrying) {   // dropping here swaps
          ctx.save(); ctx.strokeStyle = '#ffb347'; ctx.setLineDash([4, 3]);
          ctx.beginPath(); ctx.roundRect(z.x - 1.5, z.y - 1.5, z.w + 3, z.h + 3, 6); ctx.stroke(); ctx.restore();
        }
      } else {
        ctx.save();
        ctx.fillStyle = carrying ? 'rgba(255,179,71,0.08)' : 'rgba(13,17,32,0.6)';
        ctx.beginPath(); ctx.roundRect(z.x, z.y, z.w, z.h, 5); ctx.fill();
        ctx.setLineDash([5, 4]); ctx.strokeStyle = carrying ? '#ffb347' : '#2a3346'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.roundRect(z.x + 0.5, z.y + 0.5, z.w - 1, z.h - 1, 5); ctx.stroke();
        ctx.restore();
        ctx.fillStyle = carrying ? '#ffb347' : '#7d94b0'; ctx.font = '10px Share Tech Mono, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(_clip(ctx, `MOUNT ${z.slot + 1} — drop a gun here`, z.w - 10), z.x + z.w / 2, z.y + z.h / 2 + 4);
        ctx.textAlign = 'left';
      }
    });
  }

  function _loStage(ctx, R, entry) {
    const S = R.stage;
    ctx.save();
    ctx.fillStyle = 'rgba(4,7,14,0.6)';
    ctx.beginPath(); ctx.roundRect(S.x, S.y, S.w, S.h, 6); ctx.fill();
    ctx.strokeStyle = '#1e2d4a';
    ctx.beginPath(); ctx.roundRect(S.x + 0.5, S.y + 0.5, S.w - 1, S.h - 1, 6); ctx.stroke();
    ctx.restore();
    if (!entry) {
      ctx.fillStyle = '#ff5566'; ctx.font = '13px Share Tech Mono, monospace'; ctx.textAlign = 'center';
      ctx.fillText('No ship in the hangar — buy one in HANGAR.', S.x + S.w / 2, S.y + S.h / 2);
      ctx.textAlign = 'left';
      return;
    }
    const loKey = Base.get().ships[_shipIdx]?.key;
    if (_loStage3(ctx, S)) { _loHint(ctx, S); return; }                          // update407
    /* THE SCALE FIRST (update185): her whole hull and a short jet bridge
       must fit the stage — before, the bridge pushed her half off it. */
    const probe = _previewShip(S.x + S.w / 2, S.y + S.h / 2 + 14);
    _loView = probe ? _loFit(probe, S) : { cx: S.x + S.w / 2, cy: S.y + S.h / 2, k: 1 };
    const v = _loView;
    // the bay, in her scale: its walls widen with the scale so the stage stays full
    const bay = v.k === 1 ? { x: S.x + 2, y: S.y + 2, w: S.w - 4, h: S.h - 4 }
      : { x: v.cx - (S.w - 4) / 2 / v.k, y: v.cy - (S.h - 4) / 2 / v.k, w: (S.w - 4) / v.k, h: (S.h - 4) / v.k };
    const loCx = v.cx + (typeof DockArt !== 'undefined' && loKey ? DockArt.shiftFor(loKey, bay, v.cx) : 0);
    /* SHE STANDS AS SHE STANDS IN THE HANGAR (update201, jj: "w loadout statek
       mniejszy i ma dłuższe pistony — powinno być to samo ułożenie"): on her
       gear on the bay's floor, the same drop, not hung in its middle. */
    const loCy0 = S.y + S.h / 2 + 14;
    const loCy = (typeof DockArt !== 'undefined' && DockArt.standFor && loKey) ? DockArt.standFor(loKey, bay, loCy0, bay.y + 30) : loCy0;
    const sh = _previewShip(loCx, loCy);
    if (sh) {
      ctx.save();
      ctx.beginPath(); ctx.rect(S.x + 2, S.y + 2, S.w - 4, S.h - 4); ctx.clip();
      if (v.k !== 1) { ctx.translate(v.cx, v.cy); ctx.scale(v.k, v.k); ctx.translate(-v.cx, -v.cy); }
      const ph = typeof DockArt !== 'undefined' && DockArt.phase ? DockArt.phase() : null;
      // moored in the bay (update148)
      if (typeof DockArt !== 'undefined') { DockArt.bridgeHouse?.(Base.corp?.() ?? null); DockArt.draw(ctx, bay, sh, ph); }
      sh.roofAlpha = 0;              // men are posted to rooms here: always the cutaway (update118)
      if (ph) sh.moored = !ph.engines;
      ctx.save(); if (ph?.lift) ctx.translate(0, -ph.lift);
      try { sh.draw(ctx); } catch (e) { /* a picture never kills the screen */ }
      ctx.restore();
      /* the jet bridge's bellows over her airlock (update153) */
      if (typeof DockArt !== 'undefined') DockArt.drawOver?.(ctx, bay, sh, ph);
      // A gun in the hand lights the roof, and the mount under the cursor (update128).
      if (_hand?.kind === 'gun') {
        const band = _loRoofBand(sh);
        const roof = _loRoofAt(Input.mouse.x, Input.mouse.y);
        if (band) {
          ctx.fillStyle = roof ? 'rgba(255,138,149,0.16)' : 'rgba(255,138,149,0.07)';
          ctx.fillRect(band.x, band.y, band.w, band.h);
          ctx.strokeStyle = 'rgba(255,138,149,0.6)'; ctx.lineWidth = 1; ctx.setLineDash([4, 3]);
          ctx.strokeRect(band.x + 0.5, band.y + 0.5, band.w - 1, band.h - 1);
          ctx.setLineDash([]);
        }
        if (roof?.rect) {
          ctx.strokeStyle = '#ff8a95'; ctx.lineWidth = 2;
          ctx.strokeRect(roof.rect.x - 2, roof.rect.y - 2, roof.rect.w + 4, roof.rect.h + 4);
        }
      }
      // A man in the hand lights the room under the cursor: that is his post.
      if (_hand?.kind === 'crew') {
        const room = _loRoomAt(Input.mouse.x, Input.mouse.y);   // read through the scale
        if (room) {
          ctx.strokeStyle = '#1aff8c'; ctx.lineWidth = 2; ctx.setLineDash([5, 3]);
          ctx.strokeRect(room.x + 1, room.y + 1, room.w - 2, room.h - 2);
          ctx.setLineDash([]);
        }
      }
      ctx.restore();
    }
    _loHint(ctx, S);
  }
  function _loHint(ctx, S) {
    ctx.font = '9px Share Tech Mono, monospace'; ctx.textAlign = 'center';
    { const say = 'drop a man on a room to post him there · a gun on her roof to fit it', sw = Math.ceil(ctx.measureText(say).width) + 14;      // on a strip: over the painted floor nobody could read it (update391)
      ctx.fillStyle = 'rgba(5,8,14,0.72)'; ctx.fillRect(Math.round(S.x + S.w / 2 - sw / 2), S.y + S.h - 18, sw, 14);
      ctx.fillStyle = '#a8bdd6'; ctx.fillText(say, S.x + S.w / 2, S.y + S.h - 8); }
    ctx.textAlign = 'left';
  }
  /** HER IN 3D ON THE LOADOUT'S STAGE (update407): the same hall as in the HANGAR; a room is lit, and taken, as she is seen there. False: the old dock. */
  function _loStage3(ctx, S) {
    const sh = typeof IsoBase !== 'undefined' && IsoBase.on() ? _previewShip(S.x + S.w / 2, S.y + S.h / 2) : null; if (!sh || !IsoBase.hallHas(sh)) return false;
    const ph = typeof DockArt !== 'undefined' && DockArt.phase ? DockArt.phase() : null, box = { x: S.x + 2, y: S.y + 2, w: S.w - 4, h: S.h - 4 }; sh.roofAlpha = 0; if (ph) sh.moored = !ph.engines;
    let V = null; try { V = IsoBase.hall(ctx, box, sh, { lift: ph?.lift ?? 0, gear: ph?.gear ?? 1 }); } catch (e) { return false; } _loView = { cx: S.x + S.w / 2, cy: S.y + S.h / 2, k: V.k, iso: V };
    ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip(); const mx = Input.mouse.x, my = Input.mouse.y;
    if (_hand?.kind === 'gun') { const band = _loRoofBand(sh), roof = _loRoofAt(mx, my); if (band) { IsoBase.hallBox(ctx, sh, V, band, 0); ctx.fillStyle = roof ? 'rgba(255,138,149,0.20)' : 'rgba(255,138,149,0.09)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,138,149,0.7)'; ctx.lineWidth = 1; ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]); } if (roof?.rect) { const q = roof.rect; IsoBase.hallBox(ctx, sh, V, { x: q.x - 2, y: q.y - 2, w: q.w + 4, h: q.h + 4 }, 0); ctx.strokeStyle = '#ff8a95'; ctx.lineWidth = 2; ctx.stroke(); } }
    if (_hand?.kind === 'crew') { const room = _loRoomAt(mx, my); if (room) { IsoBase.hallBox(ctx, sh, V, { x: room.x + 2, y: room.y, w: room.w - 4, h: 56 }); ctx.fillStyle = 'rgba(26,255,140,0.10)'; ctx.fill(); ctx.strokeStyle = '#1aff8c'; ctx.lineWidth = 2; ctx.setLineDash([5, 3]); ctx.stroke(); ctx.setLineDash([]); } }
    ctx.restore(); return true;
  }

  /** The word for where a man stands: his posted room, or where the ship put him. */
  function _loPostWord(id) {
    const sh = _preview;
    const man = sh?.crew.find(c => c.id === id);
    const room = man ? sh.getRoomById(man.homeRoomId ?? man.roomId) : null;
    const sys = room ? sh.systems.find(s => s.roomId === room.id) : null;
    const word = sys ? (MOD_LABEL[sys.type] || sys.type).toUpperCase() : room ? 'DECK' : '';
    return (_posts[id] != null ? '◆ ' : '') + word;
  }

  function _loDeck(ctx, R) {
    const aboard = Base.crew().filter(c => _picked.has(c.id));
    _loDeckZones(R); const from = _deckScroll * 3;                                   // (it clamps the scroll) more than two rows of them: say so (update392)
    _loPanel(ctx, R.deckPanel, 'ON BOARD', _tidy() && aboard.length > 6 ? `${aboard.length} crew · ${_loMore(from, 6, aboard.length)} · ◆ = posted by you`
      : `${aboard.length} crew · commander · animal · ◆ = posted by you`, '#1aff8c', 'crew');
    // commander
    const cap = _commanderId ? Base.commanderById?.(_commanderId) : null;
    const C = R.cmdSlot;
    if (cap) {
      /* the KIT badge has its own room on the right (update285, jj 1.12: „ikonka tablets zasłania napis CMD") */
      Renderer.drawCrewCard(ctx, cap, C.x, C.y, 'M', { w: C.w, h: C.h, commander: true, hint: 'click: his file · right-click: back to the mess', skillStrip: true, reserve: KIT_ROOM });
      /* HIS KIT AND SKILLS, FROM HERE (update253, jj 22.11: „w loadout, jak mamy kapitana, powinien mieć gdzieś ikonkę
         prowadzącą do jego info i aby móc dodać tablety"): the tablet board, which shows him too. */
      _kitBadge(ctx, C.x + C.w - 30, C.y + 6, cap.id);       // update254: small, on his card (jj: „ładniejszy, razem z kapitanem")
    } else {
      ctx.save();
      ctx.fillStyle = 'rgba(40,32,10,0.35)'; ctx.beginPath(); ctx.roundRect(C.x, C.y, C.w, C.h, 5); ctx.fill();
      ctx.setLineDash([5, 4]); ctx.strokeStyle = 'rgba(255,208,96,0.5)';
      ctx.beginPath(); ctx.roundRect(C.x + 0.5, C.y + 0.5, C.w - 1, C.h - 1, 5); ctx.stroke(); ctx.restore();
      ctx.fillStyle = '#a08a5a'; ctx.font = '11px Share Tech Mono, monospace'; ctx.textAlign = 'center';
      const any = (Base.commanders?.() ?? []).some(c => !c.away);
      const held = typeof Story !== 'undefined' && !!Story.captainHeld?.();          // update310
      ctx.fillText(held ? `NO CAPTAIN YET — he comes with the end of ACT ${_capRoman()}` : any ? 'NO COMMANDER — click one under STAYING HOME' : 'NO COMMANDER — promote one in MESS',
                   C.x + C.w / 2, C.y + C.h / 2 + 4);
      ctx.textAlign = 'left';
    }
    // animal
    const Pt = R.petSlot;
    const pet = _petId ? (Base.pets?.() ?? []).find(p => p.id === _petId) : null;
    ctx.save();
    ctx.fillStyle = pet ? 'rgba(40,30,10,0.6)' : 'rgba(13,17,32,0.5)';
    ctx.beginPath(); ctx.roundRect(Pt.x, Pt.y, Pt.w, Pt.h, 5); ctx.fill();
    if (!pet) ctx.setLineDash([5, 4]);
    ctx.strokeStyle = pet ? '#ffc861' : '#3a3320';
    ctx.beginPath(); ctx.roundRect(Pt.x + 0.5, Pt.y + 0.5, Pt.w - 1, Pt.h - 1, 5); ctx.stroke();
    ctx.restore();
    if (pet) {
      Renderer.drawCrewPortrait(ctx, pet, Pt.x + 4, Pt.y + 4, 48, '#ffc861');
      ctx.fillStyle = '#ffe0a0'; ctx.font = '13px Share Tech Mono, monospace'; ctx.textAlign = 'left';
      ctx.fillText(_clip(ctx, pet.name, Pt.w - 64), Pt.x + 60, Pt.y + 22);
      ctx.fillStyle = '#a08a5a'; ctx.font = '9px Share Tech Mono, monospace';
      ctx.fillText('SHIP’S CAT · click: next', Pt.x + 60, Pt.y + 36);
      const hun = Utils.clamp((pet.hunger ?? 100) / 100, 0, 1);
      ctx.fillStyle = '#1a1405'; ctx.fillRect(Pt.x + 60, Pt.y + 44, 90, 4);
      ctx.fillStyle = hun > 0.4 ? '#1aff8c' : hun > 0.12 ? '#ffb020' : '#ff2d44';
      ctx.fillRect(Pt.x + 60, Pt.y + 44, 90 * hun, 4);
    } else {
      ctx.fillStyle = '#5a5030'; ctx.font = '10px Share Tech Mono, monospace'; ctx.textAlign = 'center';
      ctx.fillText((Base.pets?.() ?? []).length ? 'no animal · click' : 'no animal', Pt.x + Pt.w / 2, Pt.y + Pt.h / 2 + 4);
      ctx.textAlign = 'left';
    }
    // crew
    if (!aboard.length) {
      ctx.fillStyle = '#ffb020'; ctx.font = '11px Share Tech Mono, monospace'; ctx.textAlign = 'left';
      /* two short lines inside the panel (update216: one long one ran out of it) */
      ctx.fillText(_clip(ctx, 'Nobody aboard — drag hands in from STAYING HOME,', R.crewArea.w - 8), R.crewArea.x, R.crewArea.y + 20);
      ctx.fillText(_clip(ctx, 'or green recruits sign on at LAUNCH.', R.crewArea.w - 8), R.crewArea.x, R.crewArea.y + 36);
    }
    _loDeckZones(R).forEach(z => {
      const inHand = _hand?.kind === 'crew' && _hand.id === z.id;
      ctx.save(); if (inHand) ctx.globalAlpha = 0.35;
      Renderer.drawCrewCard(ctx, z.rec, z.x, z.y, 'S', { w: z.w, h: z.h, on: true, task: _loPostWord(z.id), skillStrip: true, reserve: ARM_BOX.w + 4 });
      ctx.restore();
      _loArmIcon(ctx, z);
    });
  }

  function _loFooter(ctx, R, b) {
    ctx.fillStyle = 'rgba(8,11,20,0.95)'; ctx.fillRect(R.footer.x, R.footer.y, R.footer.w, R.footer.h);
    ctx.strokeStyle = '#1e2d4a'; ctx.beginPath(); ctx.moveTo(0, R.footer.y + 0.5); ctx.lineTo(R.footer.w, R.footer.y + 0.5); ctx.stroke();
    const checks = _briefingChecks();
    const COL = { bad: '#ff5566', warn: '#ffd700', ok: '#1aff8c' };
    const MARK = { bad: '✖', warn: '!', ok: '✓' };
    const colW = Math.floor(R.checks.w / 2);
    ctx.textAlign = 'left'; ctx.font = '11px Share Tech Mono, monospace';
    checks.slice(0, 4).forEach((c, i) => {
      const x = R.checks.x + Math.floor(i / 2) * colW, y = R.checks.y + 14 + (i % 2) * 18;
      ctx.fillStyle = COL[c.level]; ctx.fillText(MARK[c.level], x, y);
      ctx.fillStyle = c.level === 'ok' ? '#9fb4cc' : COL[c.level];
      ctx.fillText(_clip(ctx, c.text, colW - 22), x + 14, y);
    });
    _btn(ctx, R.back.x, R.back.y, R.back.w, R.back.h, 'BACK',
         { act: 'loClose', col: '#9db1c8', font: '14px Orbitron, monospace', sub: '[ESC]' });
    const ready = !!b.ships[_shipIdx] && !(Base.TANK_GATE?.on && Base.tankRefusal?.(_shipIdx))   // dry tanks: she stays (update201)
               && !(HELM_GATE.on && _helmRefusal());                                          // nobody flies her: she stays (update208)
    const worst = checks.find(c => c.level === 'bad');
    _btn(ctx, R.start.x, R.start.y, R.start.w, R.start.h, 'START CONTRACT  ▶',
         { act: ready ? 'toDest' : null, enabled: ready, col: worst ? '#ffb020' : '#1aff8c',
           font: '16px Orbitron, monospace', sub: 'choose a moon and a contract  [ENTER]', main: true });   // the kit: lit (update343)
  }

  /** HIS KIT (update254): a small gold tablet on the commander's card — his tablets and his skills. */
  const KIT_ROOM = 28;                 // the room a commander's card keeps on its right for the KIT badge (update285)
  function _kitBadge(ctx, x, y, id) {
    const s = 24, hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, x, y, s, s);
    ctx.save();
    ctx.fillStyle = hot ? 'rgba(90,70,20,0.95)' : 'rgba(40,32,10,0.92)';
    ctx.beginPath(); ctx.roundRect(x, y, s, s, 5); ctx.fill();
    ctx.strokeStyle = hot ? '#ffe9a0' : '#ffd060'; ctx.lineWidth = hot ? 1.5 : 1;
    ctx.beginPath(); ctx.roundRect(x + 0.5, y + 0.5, s - 1, s - 1, 5); ctx.stroke();
    /* the tablet: a little slab with a lit screen and two lines on it */
    ctx.fillStyle = '#c9a45a'; ctx.beginPath(); ctx.roundRect(x + 6, y + 4, 12, 16, 2); ctx.fill();
    ctx.fillStyle = hot ? '#bff6ff' : '#7fd8ff'; ctx.fillRect(x + 8, y + 6, 8, 10);
    ctx.fillStyle = 'rgba(10,30,50,0.8)'; ctx.fillRect(x + 9, y + 8, 6, 1); ctx.fillRect(x + 9, y + 11, 4, 1);
    ctx.fillStyle = '#5a4a28'; ctx.fillRect(x + 11, y + 17, 2, 1.5);
    ctx.restore();
    if (hot) {
      ctx.save(); ctx.font = '10px Share Tech Mono, monospace'; ctx.textAlign = 'right';
      const t = 'KIT — tablets & skills', w = ctx.measureText(t).width + 12;
      ctx.fillStyle = 'rgba(8,12,22,0.95)'; ctx.fillRect(x + s - w, y - 20, w, 16);
      ctx.fillStyle = '#ffd060'; ctx.fillText(t, x + s - 6, y - 8); ctx.restore();
      Audio.hoverCue?.(`kit:${id}`);
    }
    _zones.push({ x, y, w: s, h: s, act: 'cpu', arg: id });
  }

  /** What the cursor carries, drawn last, over everything. */
  function _loHandDraw(ctx, R) {
    const h = _hand;
    if (!h) return;
    const mx = Input.mouse.x, my = Input.mouse.y;
    ctx.save();
    ctx.globalAlpha = 0.92;
    if (h.kind === 'cargo') {
      const C = LootScreen.CELL;
      LootScreen.drawCargoItem(ctx, h.item, mx - C / 2, my - C / 2, 0.85, true, true);
    } else if (h.kind === 'gun') {
      Renderer.drawWeaponCard(ctx, h.key, mx - 30, my - 14, 'S', { w: 200, on: true });
    } else if (h.kind === 'crew') {
      const rec = Base.crew().find(c => c.id === h.id);
      if (rec) Renderer.drawCrewCard(ctx, rec, mx - 30, my - 14, 'S', { w: 200, on: true });
    }
    ctx.restore();
  }

  /* ══ DESTINATION (update113) — choose a moon, then a contract ═══════════
   * jj: "START CONTRACT przenosi na mapę wyboru księżyców — wszystkie są
   * zablokowane, ale jest księżyc; gracz daje na niego i ma wyświetlone
   * aktywne kontrakty, wybiera i leci". And: "cały układ wygląda super".
   * The whole system, the Sun off the left edge; only Luna is open in this
   * version, the rest wear a padlock and MOON GATE.
   */
  /* ══ THE ORRERY (update114) ══════════════════════════════════════════
   * jj: "dodać resztę planet układu, łącznie z Plutonem, księżyc na Marsie,
   * i żeby odzwierciedlało ułożenie planet i księżyców w realnym czasie".
   *
   * The planets stand where they really are today: heliocentric ecliptic
   * longitude from the J2000 mean elements (JPL, Standish) through Kepler's
   * equation — good to about a degree, which is far finer than a pixel at
   * this scale. Inclination is ignored (the view is from above the
   * ecliptic). DISTANCES ARE NOT TO SCALE: Pluto is a hundred times further
   * out than Mercury, so the radius is logarithmic; the ANGLES are real.
   *
   * Moons: Luna and the Galilean moons from their real mean longitudes and
   * rates; the rest go round at their real periods from an assumed phase
   * (`real: false`) — their motion is right, their exact place is not.
   */
  const J2000 = Date.UTC(2000, 0, 1, 12);
  const ORRERY_PLANETS = [
    //  key        label      a(AU)    e          L0 (deg)       L rate (deg/century)  ϖ (deg)       size  colours
    { key: 'mercury', label: 'MERCURY', a: 0.38710, e: 0.20563593, L0: 252.25032350, Ld: 149472.67411175, w: 77.45779628,  size: 4,  c1: '#c9b8a6', c2: '#5e5045' },
    { key: 'venus',   label: 'VENUS',   a: 0.72333, e: 0.00677672, L0: 181.97909950, Ld: 58517.81538729,  w: 131.60246718, size: 7,  c1: '#f3e1b0', c2: '#9a7a3e' },
    { key: 'earth',   label: 'EARTH',   a: 1.00000, e: 0.01671123, L0: 100.46457166, Ld: 35999.37244981,  w: 102.93768193, size: 9,  c1: '#a89880', c2: '#2a221c',
      /* the Earth after the fall (update153): ash and scorched land, not blue and green */
      bands: [[-0.2, 0.18, 'rgba(60,44,32,0.6)'], [0.25, 0.14, 'rgba(170,150,120,0.45)']] },
    { key: 'mars',    label: 'MARS',    a: 1.52371, e: 0.09339410, L0: -4.55343205,  Ld: 19140.30268499,  w: -23.94362959, size: 6,  c1: '#e8916a', c2: '#7a2e18' },
    { key: 'jupiter', label: 'JUPITER', a: 5.20289, e: 0.04838624, L0: 34.39644051,  Ld: 3034.74612775,   w: 14.72847983,  size: 18, c1: '#f0d0a8', c2: '#7a4a28',
      bands: [[-0.5, 0.12, 'rgba(160,90,50,0.5)'], [-0.15, 0.14, 'rgba(200,140,90,0.45)'], [0.2, 0.1, 'rgba(150,80,40,0.5)'], [0.42, 0.08, 'rgba(190,120,70,0.4)']] },
    { key: 'saturn',  label: 'SATURN',  a: 9.53668, e: 0.05386179, L0: 49.95424423,  Ld: 1222.49362201,   w: 92.59887831,  size: 14, c1: '#f2e2b0', c2: '#8a6a30', ring: 'rgba(230,210,160,0.55)',
      bands: [[-0.3, 0.12, 'rgba(180,140,80,0.4)'], [0.1, 0.1, 'rgba(170,130,70,0.4)']] },
    { key: 'uranus',  label: 'URANUS',  a: 19.18916, e: 0.04725744, L0: 313.23810451, Ld: 428.48202785,    w: 170.95427630, size: 10, c1: '#c8f2f2', c2: '#3c8a9a' },
    { key: 'neptune', label: 'NEPTUNE', a: 30.06992, e: 0.00859048, L0: -55.12002969, Ld: 218.45945325,    w: 44.96476227,  size: 10, c1: '#8fb8ff', c2: '#1a2c80' },
    { key: 'pluto',   label: 'PLUTO',   a: 39.48211, e: 0.24882730, L0: 238.92903833, Ld: 145.20780515,    w: 224.06891629, size: 3,  c1: '#d8c8b0', c2: '#6a5a48' },
  ];
  const ORRERY_MOONS = [
    //  key         planet     display radius  L0 (deg)   rate (deg/day)  real epoch?  size
    { key: 'luna',      planet: 'earth',   rd: 21, L0: 218.316,   rate: 13.176396,    real: true,  size: 5 },
    { key: 'phobos',    planet: 'mars',    rd: 11, L0: 30,        rate: 1128.8444,    real: false, size: 3 },
    { key: 'deimos',    planet: 'mars',    rd: 18, L0: 210,       rate: 285.1618,     real: false, size: 3 },
    { key: 'io',        planet: 'jupiter', rd: 30, L0: 106.07719, rate: 203.48895579, real: true,  size: 3 },
    { key: 'europa',    planet: 'jupiter', rd: 38, L0: 175.73161, rate: 101.37472473, real: true,  size: 3 },
    { key: 'ganymede',  planet: 'jupiter', rd: 46, L0: 120.55883, rate: 50.31760920,  real: true,  size: 4 },
    { key: 'enceladus', planet: 'saturn',  rd: 32, L0: 80,        rate: 262.7318,     real: false, size: 3 },
    { key: 'titan',     planet: 'saturn',  rd: 40, L0: 300,       rate: 22.5770,      real: false, size: 4 },
    { key: 'triton',    planet: 'neptune', rd: 19, L0: 150,       rate: -61.2573,     real: false, size: 3 },   // retrograde
  ];
  /* BIGGER, AND IT ZOOMS (update333, jj 15.12: „zwiększ grafikę układu słonecznego, zrób zoom — przybliżanie i oddalanie;
     zmniejsz z lewej menu, tam nie potrzeba takiego dużego okna info”): the map takes the screen left of the panel, which
     is narrower now (`ORRERY_PANEL`); the wheel zooms about the cursor (`ORRERY_ZOOM`), a drag moves the zoomed map, and
     − / + / FIT sit by the Gate's button. `_orrView()` is the view of the moment — every position, click and label reads it. */
  const ORRERY_VIEW = { cx: 470, cy: 396, tilt: 0.72, rMin: 54, rMax: 436 };
  const ORRERY_ZOOM = { min: 1, max: 6, step: 1.25 };
  const ORRERY_MAP = { x: 0, y: 92, w: 940, h: 620 };      // where the map is drawn (and its labels may stand)
  let _orrZoom = 1, _orrPan = { x: 0, y: 0 }, _orrDrag = null;
  function _orrView() {
    const V = ORRERY_VIEW, z = _orrZoom;
    return { cx: V.cx + _orrPan.x, cy: V.cy + _orrPan.y, tilt: V.tilt, rMin: V.rMin * z, rMax: V.rMax * z, zoom: z };
  }
  /** Zoom by `f` about the screen point (mx, my): what is under the cursor stays under it. Back to 1: the whole map. */
  function _orrZoomAt(f, mx = ORRERY_VIEW.cx, my = ORRERY_VIEW.cy) {
    const z0 = _orrZoom, z1 = Math.max(ORRERY_ZOOM.min, Math.min(ORRERY_ZOOM.max, z0 * f));
    if (z1 === z0) return z0;
    const V = ORRERY_VIEW, cx = V.cx + _orrPan.x, cy = V.cy + _orrPan.y;
    _orrZoom = z1;
    if (z1 <= ORRERY_ZOOM.min + 1e-6) { _orrPan = { x: 0, y: 0 }; return z1; }
    _orrPan = { x: mx - (z1 / z0) * (mx - cx) - V.cx, y: my - (z1 / z0) * (my - cy) - V.cy };
    _orrClampPan();
    return z1;
  }
  /** The Sun never leaves the map by more than the zoomed system's reach. */
  function _orrClampPan() {
    const V = ORRERY_VIEW, reach = V.rMax * (_orrZoom - 1);
    _orrPan.x = Math.max(-reach, Math.min(reach, _orrPan.x));
    _orrPan.y = Math.max(-reach * V.tilt, Math.min(reach * V.tilt, _orrPan.y));
  }

  /** Heliocentric longitude (deg) and distance (AU) of a planet at `ms`. */
  function _planetAt(p, ms) {
    const T = (ms - J2000) / (36525 * 86400000);              // Julian centuries since J2000
    const deg = Math.PI / 180;
    const L = p.L0 + p.Ld * T;
    let M = ((L - p.w) % 360 + 360) % 360 * deg;
    let E = M;
    for (let i = 0; i < 8; i++) E = M + p.e * Math.sin(E);    // Kepler, by iteration
    const nu = 2 * Math.atan2(Math.sqrt(1 + p.e) * Math.sin(E / 2), Math.sqrt(1 - p.e) * Math.cos(E / 2));
    const lon = ((nu / deg + p.w) % 360 + 360) % 360;
    const r = p.a * (1 - p.e * Math.cos(E));
    return { lon, r, x: r * Math.cos(lon * deg), y: r * Math.sin(lon * deg) };
  }

  /** Where everything is at `date` — angles and screen positions, one source. */
  function orreryLayout(date = new Date()) {
    const ms = +date;
    const V = _orrView(), deg = Math.PI / 180;
    const span = Math.log(ORRERY_PLANETS[ORRERY_PLANETS.length - 1].a / ORRERY_PLANETS[0].a);
    const rd = (a) => V.rMin + (V.rMax - V.rMin) * Math.log(a / ORRERY_PLANETS[0].a) / span;
    const planets = {};
    ORRERY_PLANETS.forEach(p => {
      const at = _planetAt(p, ms);
      const R = rd(p.a);
      planets[p.key] = { ...p, ...at, R,
        sx: V.cx + R * Math.cos(at.lon * deg), sy: V.cy - R * Math.sin(at.lon * deg) * V.tilt };
    });
    const days = (ms - J2000) / 86400000;
    const moons = {};
    ORRERY_MOONS.forEach(m => {
      const host = planets[m.planet];
      const ang = ((m.L0 + m.rate * days) % 360 + 360) % 360;
      const rd = m.rd * Math.sqrt(V.zoom);                    // a moon's ring opens up as the map comes closer (update333)
      moons[m.key] = { ...m, rd, ang,
        sx: host.sx + rd * Math.cos(ang * deg), sy: host.sy - rd * Math.sin(ang * deg) * V.tilt };
    });
    return { date: new Date(ms), planets, moons };
  }

  /** How far a body is from Earth at `date`, in words ("1.52 AU", "384 400 km"). */
  function orreryDistance(key, date = new Date()) {
    const L = orreryLayout(date);
    if (key === 'luna') return '384 400 km';
    const m = L.moons[key];
    const p = L.planets[m ? m.planet : key];
    if (!p) return '';
    const e = L.planets.earth;
    const au = Math.hypot(p.x - e.x, p.y - e.y);
    const lightMin = au * 8.317;
    return `${au.toFixed(2)} AU · ${lightMin < 60 ? Math.round(lightMin) + ' light-min' : (lightMin / 60).toFixed(1) + ' light-h'}`;
  }

  /** The date the map shows: now, unless a test pinned it. */
  function _orreryNow() { return _orreryDate ? new Date(_orreryDate) : new Date(); }

  /* NOX'S KITTEN (update297, chapter 2 — „Nox had kittens. Take one with you"): at the launch, when no animal is
     picked for the run, the one in the pen goes — or Mei hands a kitten over, free. Returns what happened. */
  function _storyKitten() {
    const ch = (_story && typeof Story !== 'undefined') ? Story.chapterById(_story) : null;
    if (!ch?.kitten || _petId) return null;
    const kept = Base.pets?.() ?? [];
    if (kept.length) { _petId = kept[0].id; return 'pen'; }
    const r = Base.adoptCat?.(null, true);
    if (!r?.ok) return null;
    _petId = r.pet.id;
    _say(`Mei: \u201CNox had kittens. This one is ${r.pet.name}. Feed her and she will keep your ducts clean.\u201D`, true);
    return 'gift';
  }

  /* TERRA'S CARRIER (update301, chapter 8): the chapter flies a carrier — the one in the hangar is picked, or
     Terra sends a Geb into a free berth, free. Returns 'picked' | 'gift' | null. */
  /** What the end of Act I lists (update302): chapters, contracts, CC, the Chronicle's open pages, the stone. */
  /** The act whose end brings the first captain, by its numeral (update313). */
  function _capRoman() { return (typeof Story !== 'undefined' && Story.captainAct?.()?.roman) || 'II'; }
  function _actEndInfo(ch, who, face) {
    /* ITS OWN ACT (update313): Act I's rows and stone, Act II's crew and hill */
    const act = Story.actOf?.(ch) ?? { n: 1, roman: 'I', chapters: Story.CHAPTERS };
    const chs = act.chapters ?? Story.CHAPTERS;
    const rows = [['CHAPTERS', `${chs.filter(c => Story.isDone(c.id)).length} of ${chs.length}`]];
    try {
      const st = (typeof Save !== 'undefined' && Save.getRaw) ? (Save.getRaw()?.stats ?? {}) : {};
      if (st.runs) rows.push(['CONTRACTS WON', `${st.victories ?? 0} of ${st.runs}`]);
      if (st.scrapEarned) rows.push(['CC EARNED', `${st.scrapEarned}`]);
      const ids = Base.chronicleIds?.() ?? [];
      const open = (typeof Lore !== 'undefined' && Lore.chronicleStages) ? Lore.chronicleStages(ids).filter(s => s.open) : [];
      if (open.length) rows.push(['THE CHRONICLE', `${open.reduce((n, s) => n + s.have, 0)} of ${open.reduce((n, s) => n + s.of, 0)} pages`]);
      if (act.n === 1) {
        const stone = (Base.warehouseGrid?.()?.items ?? []).some(it => it.defKey === 'lunar_crystal');
        rows.push(['THE STONE', stone ? 'on the shelf' : 'logged, and left on its rock']);
      } else if (act.n === 4) {
        /* the hunter's act (update316): how many came off the board, and what the yard paid for them */
        rows.push(['BROUGHT IN', `${st.wantedIn ?? 0} off the WANTED board`]);
        rows.push(['BOUNTIES', `${st.bountyCC ?? 0} CC`]);
      } else if (act.n === 3) {
        /* the captain's act (update314): who sits in the chair, and where their scale stands */
        const cap = (Base.commanders?.() ?? []).slice().sort((a, b) => (b.level ?? 0) - (a.level ?? 0))[0];
        if (cap) {
          rows.push(['THE CAPTAIN', `${cap.name}, level ${cap.level}`]);
          rows.push(['KARMA', `${Math.round(cap.karma ?? 50)} of 100`]);
        }
      } else {
        rows.push(['THE CREW', `${Base.crew?.().length ?? 0} in the barracks`]);
        const hill = (typeof Save !== 'undefined' && Save.getGraveyard) ? Save.getGraveyard().filter(g => g && g.buried).length : 0;
        rows.push(['THE HILL', hill ? `${hill} buried, a lantern each` : 'nobody yet']);
      }
    } catch (e) { /* the rows we have */ }
    /* what the act paid (update309): every reward, and whether it came */
    const got = Story.actPaidList?.(act.n) ?? [];
    /* the captain's card is his face (update310): the starter the act paid out */
    const cap0 = (Base.commanders?.() ?? []).find(c => c.starter) ?? null;
    const rewards = (Story.actRewards?.(act.n) ?? Story.ACT_REWARDS ?? []).map(r => ({ ...r, got: got.includes(r.label),
      pic: r.kind === 'captain' ? { ...r.pic, rec: cap0 } : r.pic }));
    /* what comes after it (update311): the next act's first chapter, when it is written — or the act being written */
    const nx = Story.next?.();
    const after = nx ? `${Story.kick?.(nx) ?? 'NEXT'} — ${nx.title}, from ${Story.giverName(nx.giver)}, waits on the DISPATCH board.`
                     : `ACT ${Story.nextRoman ? Story.nextRoman(act.n) : 'II'} — being written. The DISPATCH board stays open: contracts, jobs, the wanted board.`;
    /* what is already at the base, said under the cards */
    const inBase = act.n === 1 ? 'In the base already: the CC in the bank, the gun on the ARMOURY rack, the meals on the shelf.'
                 : act.n === 3 ? 'In the base already: the CC in the bank, the tablet and the pistol on the shelf.'
                 : act.n === 4 ? 'In the base already: the CC in the bank, the rifle and the seal on the shelf.'                 // update316
                               : 'In the base already: the CC in the bank, the rifle and the medical supplies on the shelf.';
    return { rows, quote: ch.done, who, face, mouse: Input.mouse, rewards, after, roman: act.roman, n: act.n, title: ch.title, stone: act.n === 1, inBase };
  }

  /* WHERE THE STORY STOPS FOR NOW (update311): an act begun and not yet written to its end */
  function _laterLine() {
    const p = Story.progress?.();
    if (!p || p.complete) return null;
    return `THE REST OF ACT ${p.act.roman} IS BEING WRITTEN — ${p.flown} of ${p.of} chapters flown.`;
  }
  /* MARCUS'S APPRENTICE (update311, Act II chapter 2 `apprentice`): a green hand off the ore docks, into the barracks the
     first time the chapter is picked, and picked to fly it. Once a save (Story.noteGift). */
  function _storyApprentice() {
    const ch = (_story && typeof Story !== 'undefined') ? Story.chapterById(_story) : null;
    if (!ch?.apprentice || Story.gifted?.(ch.id)) return null;
    const r = Base.giftApprentice?.();
    if (!r?.ok) { if (r?.message) _say(r.message, false); return null; }
    Story.noteGift(ch.id);
    _picked.add(r.crew.id);
    _say(`Marcus: \u201CThis is ${r.crew.name}, off the ore docks. Knows nothing. Put them where the work is.\u201D`, true);
    return r.crew;
  }

  /* MARCUS FITS IT (update315, Act I's SHIELDS, TWO KINDS OF GUN and THE CLOAK, `moduleGift`): the hull picked when she has
     the module already; else another in the hangar that has it; else — once a save (Story.noteGift) — fitted free into the
     hull picked if she can take it, or into another that can, or into the yard's rebuilt hauler in a free berth. A launcher goes in with an artillery bay, and a rack of missiles into her hold. The hull with it is picked. */
  function _storyModule() {
    const ch = (_story && typeof Story !== 'undefined') ? Story.chapterById(_story) : null;
    const M = ch?.moduleGift;
    if (!M || Story.isDone(ch.id) || !Base.shipHas) return null;
    const ships = Base.get().ships ?? [];
    const label = (SYSTEM_DEFS[M.type]?.label ?? M.type).toLowerCase();
    const who = Story.giverName(ch.giver);
    if (Base.shipHas(_shipIdx, M.type)) return 'picked';
    let i = ships.findIndex((e, k) => Base.shipHas(k, M.type)), how = 'picked';
    if (i < 0) {
      if (Story.gifted?.(ch.id)) return null;          // given once, and gone since — the yard sells them
      const at = Base.canFitModule(_shipIdx, M.type) ? _shipIdx : ships.findIndex((e, k) => Base.canFitModule(k, M.type));
      if (at >= 0) {
        const r = Base.fitModule(at, M.type, M.gun ?? null);
        if (!r.ok) { _say(r.message, false); return null; }
        i = at; how = 'fitted';
        _say(`${who}: \u201C${r.message.replace(/\.$/, '')} \u2014 on the house.\u201D`, true);
      } else if (M.hull) {
        const h = Base.giftHull(M.hull);
        if (!h.ok) { _say(`${who}: \u201C${h.message}\u201D`, false); return null; }
        const r = Base.fitModule(h.index, M.type, M.gun ?? null);
        if (!r.ok) { _say(r.message, false); return null; }
        i = h.index; how = 'hull';
        _say(`${who}: \u201CThe yard rebuilt a ${SHIP_CATALOG[M.hull]?.label ?? M.hull} out of the scrapyard \u2014 ${r.message.replace(/\.$/, '').toLowerCase()}. She is yours.\u201D`, true);
      } else {
        _say(`${who}: \u201CNot one of your hulls has a free compartment for ${label}. The yard sells bigger ones.\u201D`, false);
        return null;
      }
      Story.noteGift(ch.id);
    }
    if (i !== _shipIdx) _act('ship', i);
    /* the missiles with the launcher, the first time (update315) */
    if (how !== 'picked' && M.ammo && typeof CargoGrid !== 'undefined') {
      if (_hold && _hold.add(M.ammo)) _commitPack();
      else Base.giftItem?.(M.ammo);
    }
    return how;
  }
  /* THE MARSHAL PINS HIM UP (update316, Act IV's `poster`): the chapter's man on the WANTED board when it is picked — again
     if he came down before the chapter closed (Save.pinStoryPoster keeps one of him). Said the first time he goes up. */
  function _storyPoster() {
    const ch = (_story && typeof Story !== 'undefined') ? Story.chapterById(_story) : null;
    if (!ch?.poster || Story.isDone(ch.id) || typeof Save === 'undefined' || !Save.pinStoryPoster || !Story.posterOf) return null;
    const had = !!Save.wantedById?.(Story.posterId(ch));
    const w = Save.pinStoryPoster(Story.posterOf(ch));
    if (w && !had) {
      const who = Story.giverName(ch.giver);
      _say(w.boss ? `${who}: \u201C${w.name} is on the WANTED board \u2014 ${Math.round(w.bounty / 2)} CC for his body. He is the carrier at the end of the ${MISSIONS[w.mission]?.label ?? 'lane'}.\u201D`
                  : `${who}: \u201C${w.name} is on the WANTED board \u2014 ${w.bounty} CC alive, on the ${MISSIONS[w.mission]?.label ?? 'contract'}.\u201D`, true);
    }
    return w;
  }
  /* MARCUS'S TABLET (update314, Act III chapter 4 `tabletGift`): onto the shelf the first time the chapter is picked. */
  function _storyTablet() {
    const ch = (_story && typeof Story !== 'undefined') ? Story.chapterById(_story) : null;
    if (!ch?.tabletGift || Story.gifted?.(ch.id)) return null;
    const r = Base.giftItem?.(ch.tabletGift.key);
    if (!r?.ok) { if (r?.message) _say(r.message, false); return null; }
    Story.noteGift(ch.id);
    _syncStore?.();
    _say(`Marcus: \u201CA ${ch.tabletGift.label ?? r.label} \u2014 on your shelf. KIT in the MESS puts it on the board.\u201D`, true);
    return r.key;
  }
  /* A LEVEL FOR THE CAPTAIN (update314, Act III chapter 2 `levelGift`): the one in the chair, or the first at home. Once. */
  function _storyLevel() {
    const ch = (_story && typeof Story !== 'undefined') ? Story.chapterById(_story) : null;
    if (!ch?.levelGift || Story.gifted?.(ch.id)) return null;
    const r = Base.giftLevel?.(_commanderId);
    if (!r?.ok) { if (r?.message) _say(r.message, false); return null; }
    Story.noteGift(ch.id);
    _say(`Marcus: \u201C${r.cap.name} is a level up \u2014 spend the point on THE CAPTAIN'S PATH before you leave (PATH on their card in the MESS).\u201D`, true);
    return r.cap;
  }
  /* MEI'S CASE (update313, Act II chapter 5 `itemGift`): onto the shelf the first time the chapter is picked. Once a save. */
  function _storyItem() {
    const ch = (_story && typeof Story !== 'undefined') ? Story.chapterById(_story) : null;
    if (!ch?.itemGift || Story.gifted?.(ch.id)) return null;
    const r = Base.giftItem?.(ch.itemGift.key);
    if (!r?.ok) { if (r?.message) _say(r.message, false); return null; }
    Story.noteGift(ch.id);
    _syncStore?.();
    _say(`${Story.giverName(ch.giver)}: \u201C${ch.itemGift.label ?? r.label} \u2014 on your shelf. Pack it.\u201D`, true);
    return r.key;
  }
  /* THE PHOENIX INSPECTOR'S CRATE (update312, Act II chapter 4 `sidearmGift`): onto the shelf the first time the chapter
     is picked. Once a save (Story.noteGift). */
  function _storySidearm() {
    const ch = (_story && typeof Story !== 'undefined') ? Story.chapterById(_story) : null;
    if (!ch?.sidearmGift || Story.gifted?.(ch.id)) return null;
    const r = Base.giftSidearm?.(ch.sidearmGift.key, ch.sidearmGift.rarity);
    if (!r?.ok) { if (r?.message) _say(r.message, false); return null; }
    Story.noteGift(ch.id);
    _syncStore?.();
    _say(`Harold: \u201CThe inspector\u2019s crate \u2014 a ${r.label}. It is on your shelf; LOADOUT puts it in a hand.\u201D`, true);
    return r.crate;
  }

  function _storyCarrier() {
    const ch = (_story && typeof Story !== 'undefined') ? Story.chapterById(_story) : null;
    if (!ch?.needsCarrier) return null;
    const isCarrier = (e) => !!(e && typeof SHIP_LAYOUTS !== 'undefined' && SHIP_LAYOUTS[e.key]?.carrier);
    const ships = Base.get().ships ?? [];
    if (isCarrier(ships[_shipIdx])) return 'picked';
    let i = ships.findIndex(isCarrier), how = 'picked';
    if (i < 0) {
      const r = Base.giftCarrier?.(ch.carrierGift ?? 'enemy_geb');
      _say(r?.ok ? `Marcus: \u201CTerra sent her over. ${r.message}\u201D` : (r?.message ?? 'No carrier.'), !!r?.ok);
      if (!r?.ok) return null;
      i = r.index; how = 'gift';
      /* her robot goes with her (update302): the briefing says he came with her — he was left in the barracks */
      if (r.robot?.id && Base.crew().some(c => c.id === r.robot.id)) _picked.add(r.robot.id);
    }
    _act('ship', i);
    return _shipIdx === i ? how : null;
  }

  function _destRects(W = Renderer.getWidth(), H = Renderer.getHeight()) {
    const list = Base.missions();
    /* THE CHAPTER ON TOP (update297): while one is open, its card leads and the contracts close up under it */
    const ch = typeof Story !== 'undefined' ? Story.next() : null;
    /* …and once the act is flown, a strip in its place that says so (update302) — read, not clicked */
    const fin = !ch && typeof Story !== 'undefined' && !!Story.actDone?.();
    /* update376: under the chapter's card stands what its act pays — the first contract lay over that line */
    const top = ch ? 94 + 64 : fin ? 94 + 54 : 94, step = (ch || fin) ? 75 : 78, h = (ch || fin) ? 71 : 72;
    const end = top + list.length * step;
    /* OVER THE ORRERY: A SMALLER PANEL (update333) — what the moon is, the war, how to get in, who flies, LAUNCH; the
       contracts are on the moon (update329), so the long panel stood half empty. On the moon: the whole height, as before. */
    if (_screen === 'dest' && typeof Moon !== 'undefined' && Moon.get(_destMoon)) {
      const P = ORRERY_PANEL;
      return {
        panel: { ...P }, story: null, actDone: null, cards: [], crew: { x: P.x + 12, y: P.y + P.h, w: P.w - 24, h: 0 },
        back:   { x: P.x + 12, y: P.y + P.h - 64, w: 92, h: 52 },
        launch: { x: P.x + 112, y: P.y + P.h - 64, w: P.w - 124, h: 52 },
        gate:   { x: 24, y: 664, w: 260, h: 40 },
        zoom:   { x: 296, y: 664, w: 280, h: 40 },
        zoomOut: { x: 296, y: 664, w: 40, h: 40 }, zoomIn: { x: 342, y: 664, w: 40, h: 40 }, zoomFit: { x: 388, y: 664, w: 64, h: 40 },
        moons:  _orrMoonZones(),
      };
    }
    return {
      panel: { x: 820, y: 16, w: 444, h: 690 },
      story: ch ? { x: 832, y: 94, w: 420, h: 48, id: ch.id } : null,
      actDone: fin ? { x: 832, y: 94, w: 420, h: 48 } : null,
      cards: list.map((m, i) => ({ x: 832, y: top + i * step, w: 420, h, id: m.id })),
      /* who flies, with what each of them can do (update154) — between the cards and FLYING WITH */
      crew:   { x: 832, y: end + 8, w: 420, h: Math.max(0, (642 - 54 - 12) - (end + 8)) },
      back:   { x: 832, y: 642, w: 140, h: 52 },
      launch: { x: 984, y: 642, w: 268, h: 52 },
      gate:   { x: 24, y: 664, w: 260, h: 40 },
      zoom:   { x: 296, y: 664, w: 280, h: 40 },         // update328: the moon up close
      // Where each moon is TODAY (the orrery) — a small square round it to click.
      moons:  _orrMoonZones(),
    };
  }
  /** Where each moon is TODAY on the orrery, as the map draws it (zoomed too, update333) — a small square round it to click. */
  function _orrMoonZones() {
    return Object.values(orreryLayout(_orreryNow()).moons)
                .map(m => ({ x: m.sx - 9, y: m.sy - 9, w: 18, h: 18, key: m.key }));
  }

  const ORRERY_PANEL = { x: 952, y: 16, w: 312, h: 420 };
  function _destPlanet(ctx, x, y, r, c1, c2, opts = {}) {
    ctx.save();
    const g = ctx.createRadialGradient ? ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r) : null;
    if (g) { g.addColorStop(0, c1); g.addColorStop(1, c2); }
    ctx.fillStyle = g || c1; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    if (opts.bands) {
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
      opts.bands.forEach(([dy, h, col]) => { ctx.fillStyle = col; ctx.fillRect(x - r, y + dy * r, r * 2, h * r); });
    }
    ctx.restore();
    if (opts.ring) {
      ctx.save(); ctx.strokeStyle = opts.ring; ctx.lineWidth = r * 0.12;
      ctx.beginPath(); ctx.ellipse(x, y, r * 1.9, r * 0.5, -0.25, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    ctx.save();
    const s = ctx.createRadialGradient ? ctx.createRadialGradient(x + r * 0.6, y + r * 0.5, r * 0.2, x + r * 0.2, y + r * 0.2, r * 1.3) : null;
    if (s) { s.addColorStop(0, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,0.55)'); ctx.fillStyle = s;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }
  function _destLock(ctx, x, y, col) {
    ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y - 3, 3.5, Math.PI, 0); ctx.stroke();
    ctx.fillRect(x - 5, y - 3, 10, 7); ctx.restore();
  }

  /* THE SYSTEM, PAINTED (update411, jj 1.01: „mapa Układu Słonecznego — jeśli się da, ładniejsza/lepsza”): every body its own ball (tools/orrery.py, art/orrery.webp), its day on the side of the Sun and its night on the
     other; the Sun burning with a corona that breathes; on every orbit the light its planet has left behind it; the belt between Mars and Jupiter; the Milky Way across the sky. */
  const ORR = { cell: 220, r: 0.84, at: ['sun', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'luna', 'phobos', 'deimos', 'io', 'europa', 'ganymede', 'enceladus', 'titan', 'triton', 'ring'] }, SUN_R = 23;
  const ORR_AIR = { venus: '255,232,170', earth: '150,190,230', uranus: '180,240,245', neptune: '110,160,255', titan: '255,190,100', jupiter: '255,220,180', saturn: '255,236,190', mars: '255,170,120' };
  function _orrCell(ctx, key, x, y, r) { const i = ORR.at.indexOf(key), im = _art('orrery'); if (i < 0 || !im) return false; const d = r * 2 / ORR.r, c = ORR.cell; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(im, i % 5 * c, Math.floor(i / 5) * c, c, c, x - d / 2, y - d / 2, d, d); return true; }
  function _orrBody(ctx, key, x, y, r, V, lit = 1) {
    const a = Math.atan2(y - V.cy, x - V.cx), air = ORR_AIR[key]; ctx.save();
    const ring = (front) => { const R = r * 2.35; ctx.save(); ctx.translate(x, y); ctx.rotate(-0.38); ctx.beginPath(); ctx.rect(-R * 1.1, front ? 0 : -R, R * 2.2, R); ctx.clip(); ctx.scale(1, 0.36); ctx.globalAlpha *= 0.92; const c = ORR.cell, i = ORR.at.indexOf('ring'); ctx.drawImage(_art('orrery'), i % 5 * c, Math.floor(i / 5) * c, c, c, -R, -R, R * 2, R * 2); ctx.restore(); };
    if (key === 'saturn') ring(false);
    if (air) { const g = ctx.createRadialGradient(x - Math.cos(a) * r * 0.25, y - Math.sin(a) * r * 0.25, r * 0.85, x, y, r * 1.38); g.addColorStop(0, `rgba(${air},0.42)`); g.addColorStop(1, `rgba(${air},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 1.4, 0, 7); ctx.fill(); }
    ctx.globalAlpha *= lit; ctx.fillStyle = '#05070c'; ctx.beginPath(); ctx.arc(x, y, r * 0.985, 0, 7); ctx.fill(); _orrCell(ctx, key, x, y, r); ctx.globalAlpha /= lit;
    const g = ctx.createLinearGradient(x - Math.cos(a) * r, y - Math.sin(a) * r, x + Math.cos(a) * r, y + Math.sin(a) * r); g.addColorStop(0, 'rgba(255,246,224,0.16)'); g.addColorStop(0.34, 'rgba(0,0,0,0)'); g.addColorStop(0.62, 'rgba(2,4,12,0.62)'); g.addColorStop(1, 'rgba(1,2,8,0.92)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r + 0.3, 0, 7); ctx.fill();
    if (key === 'saturn') ring(true); ctx.restore();
  }
  /** What lies behind the bodies: the orbits with their trails, the belt, the Sun. */
  function _orrBack(ctx, O, V) {
    const t = _blink, deg = Math.PI / 180;
    Object.values(O.planets).forEach(p => {
      const home = p.key === 'earth', th = -p.lon * deg; ctx.lineWidth = 1; ctx.strokeStyle = home ? 'rgba(120,200,255,0.26)' : 'rgba(150,180,225,0.13)'; ctx.beginPath(); ctx.ellipse(V.cx, V.cy, p.R, p.R * V.tilt, 0, 0, 7); ctx.stroke();
      const c = home ? '120,215,255' : '206,220,246', n = 26, arc = 1.9; for (let i = 0; i < n; i++) { const a0 = th + arc * i / n, k = 1 - i / n; ctx.strokeStyle = `rgba(${c},${(home ? 0.75 : 0.42) * k * k})`; ctx.lineCap = 'butt'; ctx.lineWidth = 0.7 + 1.3 * k; ctx.beginPath(); ctx.ellipse(V.cx, V.cy, p.R, p.R * V.tilt, 0, a0, a0 + arc / n); ctx.stroke(); }
    });
    const A = O.planets.mars.R, B = O.planets.jupiter.R; for (let i = 0; i < 340; i++) { const h = (n) => { const v = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); }, R = A + (B - A) * (0.38 + 0.36 * (h(1) + h(2)) / 2), a = h(3) * 6.283 - t * 0.006 * (1 + h(4)), z = 0.5 + 0.9 * h(5) * h(5); ctx.fillStyle = `rgba(${200 + 40 * h(6) | 0},${184 + 30 * h(6) | 0},160,${0.22 + 0.5 * h(7)})`; ctx.fillRect(V.cx + Math.cos(a) * R - z / 2, V.cy + Math.sin(a) * R * V.tilt + (h(8) - 0.5) * 5 - z / 2, z, z); }
    const X = V.cx, Y = V.cy, r = SUN_R * 0.82; ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const [R, a] of [[r * 7.5, 0.16], [r * 3.6, 0.38 + 0.04 * Math.sin(t * 1.3)], [r * 1.9, 0.75]]) { const g = ctx.createRadialGradient(X, Y, r * 0.5, X, Y, R); g.addColorStop(0, `rgba(255,214,130,${a})`); g.addColorStop(0.35, `rgba(255,150,50,${a * 0.45})`); g.addColorStop(1, 'rgba(255,110,20,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X, Y, R, 0, 7); ctx.fill(); }
    ctx.translate(X, Y); for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283 + t * 0.02, l = r * (1.9 + 0.9 * Math.abs(Math.sin(i * 2.7 + t * 0.35))), w = 0.07; const g = ctx.createRadialGradient(0, 0, r, 0, 0, l); g.addColorStop(0, 'rgba(255,200,110,0.20)'); g.addColorStop(1, 'rgba(255,150,60,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(Math.cos(a - w) * r, Math.sin(a - w) * r); ctx.lineTo(Math.cos(a) * l, Math.sin(a) * l); ctx.lineTo(Math.cos(a + w) * r, Math.sin(a + w) * r); ctx.fill(); } ctx.restore();
    ctx.save(); ctx.translate(X, Y); ctx.rotate(t * 0.015); _orrCell(ctx, 'sun', 0, 0, r); ctx.restore();
  }

  function _drawDest(ctx, W, H, b) {
    const R = _destRects(W, H);
    ctx.fillStyle = '#05070d'; ctx.fillRect(0, 0, W, H);
    const fine = !!_art('orrery'), sky = _art('orrery_sky');            // the painted system (update411)
    if (sky) { const z = 1 + 0.05 * (_orrZoom - 1); ctx.drawImage(sky, W / 2 - W * z / 2 + _orrPan.x * 0.05, H / 2 - H * z / 2 + _orrPan.y * 0.05, W * z, H * z); ctx.fillStyle = 'rgba(2,4,10,0.46)'; ctx.fillRect(0, 0, W, H); }
    else { Renderer.drawBackground(0);
    ctx.fillStyle = 'rgba(2,4,9,0.78)'; ctx.fillRect(0, 0, W, H); }
    // ── THE SOLAR SYSTEM, AS IT STANDS TODAY (update114) ──
    const now = _orreryNow();
    const O = orreryLayout(now);
    const V = _orrView();
    const M = ORRERY_MAP;
    ctx.save();
    ctx.beginPath(); ctx.rect(M.x, M.y - 92, M.w, M.h + 92); ctx.clip();   // the zoomed map stays left of the panel
    // the Sun at the centre
    ctx.save();
    if (fine) _orrBack(ctx, O, V); else {
    const sg = ctx.createRadialGradient ? ctx.createRadialGradient(V.cx, V.cy, 2, V.cx, V.cy, 44) : null;
    if (sg) { sg.addColorStop(0, 'rgba(255,240,190,1)'); sg.addColorStop(0.22, 'rgba(255,190,80,0.8)'); sg.addColorStop(1, 'rgba(255,120,30,0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(V.cx, V.cy, 44, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = '#fff3c8'; ctx.beginPath(); ctx.arc(V.cx, V.cy, 9, 0, Math.PI * 2); ctx.fill();
    // the orbits — ellipses only because the view is tilted, not to scale
    ctx.lineWidth = 1;
    Object.values(O.planets).forEach(p => {
      ctx.strokeStyle = p.key === 'earth' ? 'rgba(77,184,255,0.30)' : 'rgba(77,184,255,0.11)';
      ctx.beginPath(); ctx.ellipse(V.cx, V.cy, p.R, p.R * V.tilt, 0, 0, Math.PI * 2); ctx.stroke();
    }); }
    ctx.restore();
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#e2ecf8'; ctx.font = '18px Orbitron, monospace';
    ctx.fillText('CHOOSE A DESTINATION', 24, 34);
    ctx.fillStyle = '#9fb4cc'; ctx.font = '11px Share Tech Mono, monospace';
    ctx.fillText('The Moon Gate opens the outer moons. For now only Luna takes contracts.', 24, 52);
    {
      const d = O.date;
      const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
      ctx.fillStyle = '#4db8ff'; ctx.font = '10px Share Tech Mono, monospace';
      ctx.fillText(`TODAY · ${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()} — the planets where they really are`, 24, 70);
      ctx.fillStyle = '#8fa3bd';
      ctx.fillText('angles are real · distances squeezed (Pluto is 100× further than Mercury)', 24, 84);
    }

    /* LABELS NEVER LAND ON EACH OTHER. The planets move every day, so no
       fixed offset can be trusted: each label tries a few spots and takes
       the first that is clear of every label already placed. */
    const placed = [];
    /* `flip` is how far to jump to put a left-aligned label on the OTHER
       side of its dot — tried before moving further away up or down. */
    const label = (text, x, y, font, col, align = 'center', flip = 0, icon = null) => {
      ctx.font = font;
      const w = (ctx.measureText?.(text)?.width ?? text.length * 6);
      const h = 11, iw = icon ? 10 : 0;
      // Near first: under/beside the dot, then the other side, then further up and down.
      const alts = align === 'center' ? [0, w / 2 + 14, -(w / 2 + 14)] : [0, -(w + iw + (flip || 0))];
      const tries = [];
      [0, 12, -12, 24, -24, 36, -36, 48, -48].forEach(dy => alts.forEach(dx => tries.push([dx, dy, false])));
      /* THE LAST RESORT: a clear spot further out on a ring round the dot,
         tied to it by a hair-line — a label is never simply left off. */
      for (const dist of [70, 95, 120]) for (let k = 0; k < 16; k++) {
        const a = k * Math.PI / 8;
        tries.push([Math.cos(a) * dist, Math.sin(a) * dist * 0.7, true]);
      }
      for (const [dx, dy, lead] of tries) {
        const x0 = (align === 'center' ? x - w / 2 : x) + dx;
        const r = { x: x0 - 2 - iw, y: y + dy - h, w: w + 4 + iw, h: h + 3 };
        if (placed.some(q => r.x < q.x + q.w && q.x < r.x + r.w && r.y < q.y + q.h && q.y < r.y + r.h)) continue;
        if (r.x < 4 || r.x + r.w > M.x + M.w - 4 || r.y < 92 || r.y + r.h > 712) continue;   // stays on the map (update333: its new width)
        placed.push(r);
        if (lead) {
          ctx.strokeStyle = 'rgba(122,144,168,0.45)'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(x - (align === 'center' ? 0 : 6), y - 4);
          ctx.lineTo(x0 + (dx > 0 ? -iw - 2 : w + 2), y + dy - 4); ctx.stroke();
        }
        if (icon) icon(x0 - iw + 3, y + dy - 3);
        ctx.font = font; ctx.fillStyle = col; ctx.textAlign = align; if (fine) { ctx.shadowColor = 'rgba(0,0,0,0.9)'; ctx.shadowBlur = 5; }
        ctx.fillText(text, x + dx, y + dy); ctx.shadowBlur = 0;
        ctx.textAlign = 'left';
        return;
      }
    };

    // Every disc (and the Sun) is ground no label may stand on.
    const big = fine ? 1.5 * Math.pow(V.zoom, 0.35) : 1, sr = fine ? SUN_R : 12;
    placed.push({ x: V.cx - sr, y: V.cy - sr, w: sr * 2, h: sr * 2 });
    Object.values(O.planets).forEach(p => {
      const rr = (p.ring ? p.size * 1.9 : p.size) * big, ph = p.size * big;
      placed.push({ x: p.sx - rr - 1, y: p.sy - ph - 1, w: rr * 2 + 2, h: ph * 2 + 2 });
    });
    const onMap = (x, y, r = 0) => x + r >= M.x && x - r <= M.x + M.w && y + r >= 0 && y - r <= 720;   // zoomed, some are off it
    const sz = Math.pow(V.zoom, 0.35) * (fine ? 1.5 : 1);                      // the discs grow a little as the map comes closer (update333)
    Object.values(O.planets).forEach(p => {
      if (!onMap(p.sx, p.sy, p.size * sz * 2)) return;
      if (fine) _orrBody(ctx, p.key, p.sx, p.sy, p.size * sz, V); else
      _destPlanet(ctx, p.sx, p.sy, p.size * sz, p.c1, p.c2, { bands: p.bands, ring: p.ring });
      label(p.label, p.sx, p.sy + p.size * sz + 14, '9px Orbitron, monospace', p.key === 'earth' ? '#c8d8f0' : '#93a7c2');
    });

    const regions = (typeof Save !== 'undefined' && Save.regions) ? Save.regions() : {};
    Object.values(O.moons).forEach(m => {
      const reg = regions[m.key] || { label: m.key.toUpperCase() };
      const open = (typeof Save !== 'undefined' && Save.regionUnlocked) ? Save.regionUnlocked(m.key) : m.key === 'luna';
      const host = O.planets[m.planet];
      if (!onMap(m.sx, m.sy, 6)) return;
      // its orbit round the planet
      ctx.strokeStyle = open ? 'rgba(77,184,255,0.35)' : 'rgba(120,130,150,0.18)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(host.sx, host.sy, m.rd, m.rd * V.tilt, 0, 0, Math.PI * 2); ctx.stroke();
      if (_destMoon === m.key) {
        ctx.save();
        const g = ctx.createRadialGradient ? ctx.createRadialGradient(m.sx, m.sy, m.size, m.sx, m.sy, m.size * 4) : null;
        if (g) { g.addColorStop(0, 'rgba(77,184,255,0.5)'); g.addColorStop(1, 'rgba(77,184,255,0)'); ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(m.sx, m.sy, m.size * 4, 0, Math.PI * 2); ctx.fill(); }
        ctx.strokeStyle = '#4db8ff'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.arc(m.sx, m.sy, m.size + 6, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        ctx.restore();
      }
      /* OPEN GREEN, SHUT RED (update382, jj 23.12: „kłódki na czerwono, a gdzie już nie mamy kłódek — na zielono”) */
      const lit = typeof UIKit !== 'undefined' && !!UIKit.SKIN?.on;
      if (lit && open) {
        const pu = 0.5 + 0.5 * Math.sin(_blink * 3);
        ctx.save(); ctx.strokeStyle = '#1aff8c'; ctx.lineWidth = 2; ctx.globalAlpha = 0.95; ctx.beginPath(); ctx.arc(m.sx, m.sy, m.size + 3, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 0.45 * (1 - pu); ctx.beginPath(); ctx.arc(m.sx, m.sy, m.size + 5 + pu * 10, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      }
      if (fine) _orrBody(ctx, m.key, m.sx, m.sy, m.size * 1.35 * Math.pow(V.zoom, 0.25), V, open ? 1 : 0.72); else
      _destPlanet(ctx, m.sx, m.sy, m.size, open ? '#f0f2f6' : '#8a93a6', open ? '#7a8496' : '#2c3344');
      const clear = open && _tidy() ? 8 : 0;                  // past her own rings (update392): the last letter lay on them
      const lx = m.sx + m.size + 5 + clear, ly = m.sy + 4;
      if (open) label(reg.label, lx, ly, lit ? '13px Orbitron, monospace' : '11px Orbitron, monospace', lit ? '#1aff8c' : '#e2ecf8', 'left', m.size * 2 + 10 + clear * 2);
      else label(reg.label, lx + 10, ly, '9px Share Tech Mono, monospace', '#a3afc2', 'left', m.size * 2 + 10,
                 (ix, iy) => _destLock(ctx, ix, iy, lit ? '#ff5566' : '#7a8aa0'));
      const z = R.moons.find(q => q.key === m.key);
      _zones.push({ ...z, act: 'destMoon', arg: m.key });
    });
    ctx.textAlign = 'left';

    // the Gate's progress, bottom left
    {
      const parts = GATE_PARTS.filter(p => _gateHave(p) >= p.need).length;
      _btn(ctx, R.gate.x, R.gate.y, R.gate.w, R.gate.h, `MOON GATE  ·  ${parts} / ${GATE_PARTS.length} parts`,
           { act: 'destGate', col: '#7a8aa0', sub: 'build it to open the outer moons' });
    }
    // the zoom, beside it (update333)
    if (R.zoomIn) {
      _btn(ctx, R.zoomOut.x, R.zoomOut.y, R.zoomOut.w, R.zoomOut.h, '−', { act: 'orrZoom', arg: -1, enabled: _orrZoom > ORRERY_ZOOM.min, col: '#9fb4cc', font: '18px Orbitron, monospace', ...(_tidy() ? { main: false } : {}) });      // a small key, not the window's bright one (update392)
      _btn(ctx, R.zoomIn.x, R.zoomIn.y, R.zoomIn.w, R.zoomIn.h, '+', { act: 'orrZoom', arg: 1, enabled: _orrZoom < ORRERY_ZOOM.max, col: '#9fb4cc', font: '18px Orbitron, monospace', ...(_tidy() ? { main: false } : {}) });      // a small key, not the window's bright one (update392)
      _btn(ctx, R.zoomFit.x, R.zoomFit.y, R.zoomFit.w, R.zoomFit.h, 'FIT', { act: 'orrZoom', arg: 0, enabled: _orrZoom > ORRERY_ZOOM.min, col: '#9fb4cc', font: '11px Orbitron, monospace' });
      ctx.fillStyle = '#8fa3bd'; ctx.font = '9px Share Tech Mono, monospace'; ctx.textAlign = 'left';
      ctx.fillText(`wheel to zoom${_orrZoom > 1 ? ' · drag to move' : ''} · ×${_orrZoom.toFixed(1)}`, R.zoomFit.x + R.zoomFit.w + 10, R.zoomFit.y + 24);
    }
    _drawContracts(ctx, b, R, regions, now, 'dest');
  }

  /* THE CONTRACTS LIVE ON THE MOON (update329, jj 13.12 19:41: „na mapie układu słonecznego nie ma misji, one się pojawiają
     na księżycu, jak damy zbliżenie … tam wybierasz i startujesz kontrakt, tam jest LAUNCH — z mapy przerzuć menu misji
     do zbliżenia księżyca”). One panel, two places: over the orrery it says what the moon is and LAUNCH flies you in to
     it (`destZoom`, a double click on the moon does the same); over the globe it holds the chapter, the contracts, who
     flies and LAUNCH for real. A moon without a globe (none yet) keeps its contracts on the orrery as before. */
  /** A chapter's or a contract's card in the kit's steel (update378, `UIKit.V57.jobs`): true when it drew one. */
  function _jobCard(ctx, r, accent, on, locked, wash) {
    if (typeof UIKit === 'undefined' || !UIKit.V57?.jobs) return false;
    const hot = !locked && Utils.pointInRect(Input.mouse.x, Input.mouse.y, r.x, r.y, r.w, r.h);
    ctx.save();
    UIKit.card(ctx, r.x, r.y, r.w, r.h, { accent, sel: on, hot, locked });
    if (wash) { ctx.fillStyle = wash; ctx.fillRect(r.x + 6, r.y + 6, r.w - 12, r.h - 12); }
    ctx.restore();
    return true;
  }
  function _drawContracts(ctx, b, R, regions, now, mode) {
    // ── the selected moon's contracts ──
    const reg = regions[_destMoon] || { label: 'LUNA', blurb: '' };
    const P = R.panel;
    const steel = typeof UIKit !== 'undefined' && !!UIKit.V57?.jobs, up = steel ? 5 : 0, up2 = steel ? 3 : 0;      // the low lines clear of the cards' steel (update378)
    const slim = P.w < 360;                                 // the orrery's own panel: its lines were cut at the edge (update376)
    _loPanel(ctx, P, reg.label, `${reg.body ? reg.body + '’s moon' : ''}${reg.home && !slim ? ' · home region' : ''}`
      + ` · ${orreryDistance(_destMoon, now)}${!slim ? ' from Earth today' : _destMoon === 'luna' ? ' away' : ''}`, '#4db8ff');      // „39 light-min” says it is far: the word more did not fit
    ctx.fillStyle = '#9fb4cc'; ctx.font = '10px Share Tech Mono, monospace'; ctx.textAlign = 'left';
    _wrap(ctx, reg.blurb || '', P.x + 14, P.y + 42, P.w - 28, 12, 2);
    ctx.fillStyle = '#9fb4cc'; ctx.font = '9px Share Tech Mono, monospace';
    // The jobs have an address (update58) — the line the base bar used to carry.
    const globe = typeof Moon !== 'undefined' && typeof MoonView !== 'undefined' && !!Moon.get(_destMoon);
    const onOrrery = mode === 'dest' && globe;            // the contracts are on the globe, not here (update329)
    const open = (typeof Save !== 'undefined' && Save.regionUnlocked) ? Save.regionUnlocked(_destMoon) : _destMoon === 'luna';
    ctx.fillText(!open ? `${reg.label} · BEHIND THE MOON GATE — no missions yet`      // update377: it called you to missions that are not there
                 : onOrrery ? `${reg.label} · THE MISSIONS ARE ON THE MOON — fly in to see them`
                          : `${reg.label} · CONTRACTS — more moons open with the Moon Gate`, P.x + 14, P.y + 68);

    if (onOrrery && open) {
      /* WHAT WAITS DOWN THERE: the war in two lines, the next chapter by name, and how to get in */
      const pr = Moon.progress(_destMoon), M = Moon.get(_destMoon), a = Moon.active(_destMoon);
      const ch = typeof Story !== 'undefined' ? Story.next?.() : null;
      let y = P.y + 100;
      ctx.fillStyle = '#ffd27a'; ctx.font = '13px Orbitron, monospace'; ctx.textAlign = 'left';
      ctx.fillText(`THE WAR FOR ${M.name}`, P.x + 14, y); y += 20;
      ctx.fillStyle = '#c8d8f0'; ctx.font = '11px Share Tech Mono, monospace';
      ctx.fillText(`${pr.taken} / ${pr.total} taken  ·  He3 ${pr.he3 ? '+' + pr.he3 : '—'} every contract home`, P.x + 14, y); y += 26;
      if (ch && a) {
        ctx.fillStyle = '#9fb4cc'; ctx.font = '9px Orbitron, monospace'; ctx.fillText('THE MISSION NOW', P.x + 14, y); y += 16;
        ctx.fillStyle = '#fff2d0'; ctx.font = '12px Share Tech Mono, monospace';
        ctx.fillText(_clip(ctx, `CHAPTER ${ch.n} · ${ch.title}`, P.w - 28), P.x + 14, y); y += 15;
        ctx.fillStyle = '#b8a888'; ctx.font = '10px Share Tech Mono, monospace';
        ctx.fillText(_clip(ctx, `at ${a.name} · ${a.sector.name}`, P.w - 28), P.x + 14, y); y += 26;
      }
      ctx.fillStyle = '#9fb4cc'; ctx.font = '10px Share Tech Mono, monospace';
      _wrap(ctx, 'The contracts and the chapters are taken on the moon itself. LAUNCH — or a double click on the moon — flies you in close.', P.x + 14, y, P.w - 28, 13, 3);
    } else if (!open) {
      _destLock(ctx, P.x + P.w / 2, P.y + 140, '#ff8a95');
      ctx.fillStyle = '#ff8a95'; ctx.font = '12px Share Tech Mono, monospace'; ctx.textAlign = 'center';
      ctx.fillText('Locked — the Moon Gate opens it.', P.x + P.w / 2, P.y + 170);
      ctx.textAlign = 'left';
    } else {
      /* ── THE CHAPTER (update297): who hands it over, what it is, one line — gold, over the contracts ── */
      if (R.story && _destMoon === 'luna') {
        const ch = Story.chapterById(R.story.id), S = R.story, on = _story === ch.id && !_moonUnpicked();
        const who = Story.giverName(ch.giver);          // the marshal's is his keeper's (update301)
        if (!_jobCard(ctx, S, '#ffd27a', on, false, on ? 'rgba(255,210,122,0.16)' : 'rgba(255,190,80,0.08)')) {
        ctx.save();
        ctx.fillStyle = on ? 'rgba(255,210,122,0.16)' : 'rgba(30,24,12,0.95)';
        ctx.beginPath(); ctx.roundRect(S.x, S.y, S.w, S.h, 5); ctx.fill();
        ctx.strokeStyle = on ? '#ffd27a' : '#6a5630'; ctx.lineWidth = on ? 2 : 1;
        ctx.beginPath(); ctx.roundRect(S.x + 0.5, S.y + 0.5, S.w - 1, S.h - 1, 5); ctx.stroke();
        ctx.restore();
        }
        ctx.textAlign = 'left';
        ctx.fillStyle = on ? '#fff2d0' : '#e8d8b0'; ctx.font = '13px Share Tech Mono, monospace';
        ctx.fillText(_clip(ctx, `CHAPTER ${ch.n} \u00B7 ${ch.title}`, S.w - 130), S.x + 14, S.y + 20);
        ctx.textAlign = 'right'; ctx.fillStyle = '#c8a860'; ctx.font = '10px Share Tech Mono, monospace';
        const act = Story.actOf?.(ch) ?? { n: 1, roman: 'I' };                    // its own act (update311)
        ctx.fillText(`ACT ${act.roman} \u00B7 from ${who}`, S.x + S.w - 12, S.y + 19);
        ctx.fillStyle = '#1aff8c'; ctx.font = '9px Share Tech Mono, monospace';
        const mapHint = _tidy() && !on && mode === 'moon' && MOON_PICK.on && !_moonFromTown;      // „pick it on the map” takes STORY's place, and his line is whole (update392)
        if (!mapHint) ctx.fillText('STORY', S.x + S.w - 12, S.y + 38 - up2);
        /* the act's pay, under the card (update309) */
        if (Story.actRewardsLine && !Story.actPaid?.(act.n) && Story.actRewardsLine(act.n)) {          // its own act's (update313)
          ctx.textAlign = 'left'; ctx.fillStyle = '#c8a860'; ctx.font = '9px Share Tech Mono, monospace';
          ctx.fillText(_clip(ctx, `ACT ${act.roman} PAYS: ${Story.actRewardsLine(act.n)}`, S.w - 10), S.x + 4, S.y + S.h + 12);
        }
        ctx.textAlign = 'left'; ctx.fillStyle = '#b8a888'; ctx.font = '10px Share Tech Mono, monospace';
        /* on the moon the chapter is picked on the map (update333): the card turns the globe to its ◈ and says so */
        const onMoon = mode === 'moon' && MOON_PICK.on && !_moonFromTown;
        ctx.fillText(_clip(ctx, ch.line, S.w - (mapHint ? 130 : onMoon && !on ? 200 : 80)), S.x + 14, S.y + 38 - up2);
        if (onMoon && !on) {
          ctx.textAlign = 'right'; ctx.fillStyle = '#ffd27a'; ctx.font = '9px Share Tech Mono, monospace';
          ctx.fillText('◈ pick it on the map', S.x + S.w - (mapHint ? 12 : 52), S.y + 38 - up2); ctx.textAlign = 'left';
        }
        _zones.push({ x: S.x, y: S.y, w: S.w, h: S.h, act: onMoon ? 'moonShow' : 'story', arg: ch.id });
      }
      /* THE ACT BEHIND YOU (update302): no chapter card any more — the strip says why, and what comes */
      if (R.actDone && _destMoon === 'luna') {
        const S = R.actDone;
        if (!_jobCard(ctx, S, '#ffd27a', false, true, 'rgba(255,190,80,0.05)')) {
        ctx.save();
        ctx.fillStyle = 'rgba(30,24,12,0.6)';
        ctx.beginPath(); ctx.roundRect(S.x, S.y, S.w, S.h, 5); ctx.fill();
        ctx.strokeStyle = '#4a3c22'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(S.x + 0.5, S.y + 0.5, S.w - 1, S.h - 1, 5); ctx.stroke();
        ctx.restore();
        }
        ctx.textAlign = 'left'; ctx.fillStyle = '#e8d8b0'; ctx.font = '13px Share Tech Mono, monospace';
        /* the act behind you, or the one being written (update311) */
        const p = Story.progress?.() ?? { act: { roman: 'I' }, flown: Story.CHAPTERS.length, of: Story.CHAPTERS.length, complete: true };
        ctx.fillText(p.complete ? `ACT ${p.act.roman} \u00B7 COMPLETE` : `ACT ${p.act.roman} \u00B7 ${p.flown} OF ${p.of}`, S.x + 14, S.y + 20);
        ctx.textAlign = 'right'; ctx.fillStyle = '#c8a860'; ctx.font = '10px Share Tech Mono, monospace';
        ctx.fillText(`${p.flown} chapters flown`, S.x + S.w - 12, S.y + 19);
        ctx.textAlign = 'left'; ctx.fillStyle = '#b8a888'; ctx.font = '10px Share Tech Mono, monospace';
        ctx.fillText(p.complete ? `ACT ${Story.nextRoman ? Story.nextRoman(p.act.n) : 'II'} \u2014 being written. Until then: contracts, jobs, the wanted board.`
                                : `The rest of ACT ${p.act.roman} \u2014 being written. Until then: contracts, jobs, the wanted board.`, S.x + 14, S.y + 38 - up2);
      }
      Base.missions().forEach((m, i) => {
        const c = R.cards[i];
        const closed = (typeof missionRefusal === 'function') ? missionRefusal(m) : null;
        const on = _mission === m.id && !closed && !_story && !(mode === 'moon' && _moonUnpicked());   // update333: none lit before a pick
        if (!_jobCard(ctx, c, '#4db8ff', on, !!closed, on ? 'rgba(26,140,255,0.16)' : null)) {
        ctx.save();
        ctx.fillStyle = on ? 'rgba(26,140,255,0.16)' : closed ? 'rgba(10,12,20,0.9)' : 'rgba(13,18,32,0.95)';
        ctx.beginPath(); ctx.roundRect(c.x, c.y, c.w, c.h, 5); ctx.fill();
        ctx.strokeStyle = on ? '#4db8ff' : closed ? '#2a2230' : '#22324f'; ctx.lineWidth = on ? 2 : 1;
        ctx.beginPath(); ctx.roundRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1, 5); ctx.stroke();
        ctx.restore();
        }
        ctx.textAlign = 'left';
        ctx.fillStyle = closed ? '#8f9bb0' : on ? '#e2ecf8' : '#9fb4cc'; ctx.font = '13px Share Tech Mono, monospace';
        ctx.fillText(_clip(ctx, m.label, c.w - 90), c.x + 14, c.y + 20);
        if (closed) {
          _destLock(ctx, c.x + c.w - 16, c.y + 16, '#ff8a95');
          ctx.fillStyle = '#ff8a95'; ctx.font = '10px Share Tech Mono, monospace';
          _wrap(ctx, closed, c.x + 14, c.y + 38, c.w - 28, 13, 3);
        } else {
          ctx.textAlign = 'right'; ctx.font = '9px Share Tech Mono, monospace';
          ctx.fillStyle = m.boss ? '#ff5566' : '#1aff8c';
          ctx.fillText(m.boss ? 'BOSS' : 'NO BOSS', c.x + c.w - 12, c.y + 20);
          ctx.textAlign = 'left';
          ctx.fillStyle = '#a8b8cc'; ctx.font = '10px Share Tech Mono, monospace';
          _wrap(ctx, m.blurb, c.x + 14, c.y + 36, c.w - 28, 13, 2);
          // risk: sectors, and one more square for a boss
          ctx.fillStyle = '#9fb4cc'; ctx.font = '9px Share Tech Mono, monospace';
          ctx.fillText('RISK', c.x + 230, c.y + c.h - 9 - up);
          const risk = Math.min(5, m.sectors + (m.boss ? 1 : 0));
          for (let k = 0; k < 5; k++) {
            ctx.fillStyle = k < risk ? '#ff7c20' : 'rgba(74,96,128,0.3)';
            ctx.fillRect(c.x + 258 + k * 10, c.y + c.h - 16 - up, 8, 7);
          }
          ctx.fillStyle = '#ffd700'; ctx.font = '9px Share Tech Mono, monospace';
          ctx.fillText(`${m.sectors} sector${m.sectors > 1 ? 's' : ''}   ·   bonus ${m.ccBonus} CC`, c.x + 14, c.y + c.h - 9 - up);
          _zones.push({ x: c.x, y: c.y, w: c.w, h: c.h, act: 'mission', arg: m.id });
        }
      });
    }

    // WHO FLIES, AND WHAT EACH CAN DO (update154, jj: "tak samo w liście info na mapie
    // kontraktów"): the commander first, then the hands — a name and his skills.
    if (!onOrrery && open) {
      const C = R.crew, cap = _commanderId ? Base.commanderById?.(_commanderId) : null;
      const hands = Base.crew().filter(c => _picked.has(c.id));
      const people = [...(cap ? [{ rec: cap, cmd: true }] : []), ...hands.map(rec => ({ rec, cmd: false }))];
      const rows = Math.floor((C.h - 16) / 17), cols = 2, cw = Math.floor(C.w / cols);
      if (C.h >= 34) {
        ctx.fillStyle = '#9fb4cc'; ctx.font = '9px Orbitron, monospace'; ctx.textAlign = 'left';
        ctx.fillText('ABOARD — WHAT THEY CAN DO', C.x + 2, C.y + 8);
        if (!people.length) { ctx.fillStyle = '#ffb020'; ctx.font = '10px Share Tech Mono, monospace'; ctx.fillText('nobody picked — green hands sign on', C.x + 2, C.y + 26); }
        const shown = people.slice(0, rows * cols);
        shown.forEach((p, i) => {
          const x = C.x + 2 + Math.floor(i / rows) * cw, y = C.y + 16 + (i % rows) * 17;
          ctx.fillStyle = p.cmd ? '#ffe9a8' : '#c8d8f0'; ctx.font = '10px Share Tech Mono, monospace'; ctx.textAlign = 'left';
          ctx.fillText(_clip(ctx, (p.cmd ? '★ ' : '') + (p.rec.name ?? '?'), 78), x, y + 9);
          let got = Renderer.drawSkillStrip?.(ctx, p.rec, x + 84, y + 1, cw - 92) ?? 0;
          if (!got && p.cmd) got = Renderer.drawSpecialties?.(ctx, p.rec, x + 84, y, 10, 3) ?? 0;   // a commander's masteries
          if (!got) { ctx.fillStyle = '#8fa3bd'; ctx.font = '9px Share Tech Mono, monospace'; ctx.fillText('no skills yet', x + 84, y + 9); }
        });
        if (people.length > shown.length) {
          ctx.fillStyle = '#9fb4cc'; ctx.font = '9px Share Tech Mono, monospace'; ctx.textAlign = 'right';
          ctx.fillText(`+${people.length - shown.length} more`, C.x + C.w, C.y + 8); ctx.textAlign = 'left';
        }
      }
    }

    // flying with
    const S = _briefSummary();
    const y0 = R.back.y - 54;
    ctx.strokeStyle = '#1e2d4a'; ctx.beginPath(); ctx.moveTo(P.x + 12, y0 - 6); ctx.lineTo(P.x + P.w - 12, y0 - 6); ctx.stroke();
    ctx.fillStyle = '#9fb4cc'; ctx.font = '9px Orbitron, monospace'; ctx.textAlign = 'left';
    ctx.fillText('FLYING WITH', P.x + 14, y0 + 8);
    ctx.fillStyle = '#c8e8ff'; ctx.font = '11px Share Tech Mono, monospace';
    ctx.fillText(_clip(ctx, `${(S.ship || 'no ship').toUpperCase()}  ·  ${S.crew} crew  ·  ${S.commander ? 'commander ' + S.commander : 'no commander'}`, P.w - 28), P.x + 14, y0 + 24);
    ctx.fillStyle = '#9fb4cc'; ctx.font = '10px Share Tech Mono, monospace';
    _holdLine(ctx, `hold ${S.used}/${S.cap}`, ['', _he2Text(S), `missiles ${S.missiles}`, `rations ${S.food}`].join(slim ? ' · ' : '  ·  '), P.x + 14, y0 + 39, '#9fb4cc', P.w - 28);

    if (onOrrery) {
      /* the smaller panel's buttons (update333): their lines short enough for them */
      _btn(ctx, R.back.x, R.back.y, R.back.w, R.back.h, 'BACK',
           { act: 'toLoadout', col: '#9db1c8', font: '13px Orbitron, monospace', sub: 'loadout' });
      _btn(ctx, R.launch.x, R.launch.y, R.launch.w, R.launch.h, open ? 'LAUNCH  ▶' : 'LOOK CLOSER  ▶',
           { act: 'destZoom', arg: _destMoon, col: open ? '#ffd27a' : '#9fb4cc', font: '18px Orbitron, monospace',
             sub: open ? `fly in to ${reg.label}  [ENTER]` : `up close — nothing flies  [ENTER]` });
      return;
    }
    if (mode === 'moon' && !open) {
      _btn(ctx, R.back.x, R.back.y, R.back.w, R.back.h, 'BACK',
           { act: 'moonBack', col: '#9db1c8', font: '13px Orbitron, monospace', sub: 'to the orrery' });
      _btn(ctx, R.launch.x, R.launch.y, R.launch.w, R.launch.h, 'LAUNCH  ▶',
           { act: null, enabled: false, col: '#5a6478', font: '18px Orbitron, monospace', sub: 'behind the Moon Gate — nothing flies here yet' });
      return;
    }
    const mission = Base.missions().find(m => m.id === _mission);
    const unpicked = mode === 'moon' && _moonUnpicked();             // update333: nothing lit until the map's mark is clicked
    const can = open && !!b.ships[_shipIdx] && mission && !S.missionClosed && !unpicked;
    if (mode === 'moon' && _moonFromTown) {
      _btn(ctx, R.back.x, R.back.y, R.back.w, R.back.h, 'BACK',
           { act: 'moonBack', col: '#9db1c8', font: '13px Orbitron, monospace', sub: 'to the base' });
      _btn(ctx, R.launch.x, R.launch.y, R.launch.w, R.launch.h, 'LOADOUT  ▶',
           { act: 'moonLoadout', col: '#ffd27a', font: '18px Orbitron, monospace', sub: 'the ship and the crew first  [ENTER]' });
      return;
    }
    if (mode === 'moon') _btn(ctx, R.back.x, R.back.y, R.back.w, R.back.h, 'BACK',
         { act: 'moonBack', col: '#9db1c8', font: '13px Orbitron, monospace', sub: 'to the system' });
    else _btn(ctx, R.back.x, R.back.y, R.back.w, R.back.h, 'BACK',
         { act: 'toLoadout', col: '#9db1c8', font: '13px Orbitron, monospace', sub: 'to the loadout' });
    const flying = (typeof Save !== 'undefined' && Save.hasShipInFlight && Save.hasShipInFlight());
    _btn(ctx, R.launch.x, R.launch.y, R.launch.w, R.launch.h, 'LAUNCH  ▶',
         { act: can ? 'launch' : null, enabled: can, col: flying ? '#ffb020' : '#1aff8c',
           font: '18px Orbitron, monospace',
           sub: can ? `${S.mission?.label ?? mission.label} · ${reg.label}  [ENTER]` : unpicked ? 'pick the mission ◈ on the map' : 'pick an open contract' });   // a chapter by its name (update297)
  }

  /* THE MOON UP CLOSE (update328): the globe turns under a drag (MoonView.update); a click that did not drag is a click */
  function _moonUpdate(dt) {
    if (Input.isPressed('Escape')) return _act('moonBack');
    if (Input.isPressed('Enter') || Input.isPressed('NumpadEnter')) return _act(_moonFromTown ? 'moonLoadout' : 'launch');   // the contract, from the moon (update329)
    const click = typeof MoonView !== 'undefined' ? MoonView.update(dt) : null;
    if (!click) return null;
    for (const z of _zones) {
      if (!Utils.pointInRect(click.x, click.y, z.x, z.y, z.w, z.h)) continue;
      Audio.sfx.uiClick?.();
      return _act(z.act, z.arg);
    }
    return null;
  }

  /* A DOUBLE CLICK ON A MOON FLIES IN (update329): the second click on the same moon within DOUBLE_CLICK_MS */
  const DOUBLE_CLICK_MS = 450;
  let _moonClick = { key: null, at: 0 };
  function _destUpdate(dt) {
    if (Input.isPressed('Escape')) { _screen = 'loadout'; return null; }
    if (Input.isPressed('Enter') || Input.isPressed('NumpadEnter')) {
      if (typeof Moon !== 'undefined' && Moon.get(_destMoon)) return _act('destZoom', _destMoon);   // LAUNCH here flies in to the moon (update329)
      return _act('launch');
    }
    /* THE ZOOM (update333): the wheel over the map, about the cursor; a drag on the zoomed map moves it */
    {
      const m = Input.mouse, M = ORRERY_MAP, onMap = m.x >= M.x && m.x < M.x + M.w && m.y >= M.y && m.y < M.y + M.h;
      if (m.scrollDelta && onMap) _orrZoomAt(m.scrollDelta < 0 ? ORRERY_ZOOM.step : 1 / ORRERY_ZOOM.step, m.x, m.y);
      if (_orrDrag && (m.leftDown || m.leftPressed)) {
        const dx = m.x - _orrDrag.x, dy = m.y - _orrDrag.y;
        _orrDrag.moved = Math.max(_orrDrag.moved, Math.hypot(dx, dy));
        if (_orrDrag.moved > 4 && _orrZoom > ORRERY_ZOOM.min) { _orrPan = { x: _orrDrag.px + dx, y: _orrDrag.py + dy }; _orrClampPan(); }
      }
      if (_orrDrag && !m.leftDown && !m.leftPressed) {
        const was = _orrDrag; _orrDrag = null;
        if (was.moved > 4) return null;                       // a drag is not a click
      }
      if (m.leftPressed && onMap && _orrZoom > ORRERY_ZOOM.min && !_zones.some(z => z.act !== 'destMoon' && Utils.pointInRect(m.x, m.y, z.x, z.y, z.w, z.h))) {
        _orrDrag = { x: m.x, y: m.y, px: _orrPan.x, py: _orrPan.y, moved: 0 };
      }
    }
    if (!Input.mouse.leftPressed) return null;
    const mx = Input.mouse.x, my = Input.mouse.y;
    /* MOONS THAT SIT CLOSE (update170): the orrery puts each moon where it
       is TODAY, and some days two of Jupiter's stand so near that their
       click squares overlap — the first on the list took every click and
       the other could not be picked. The nearest centre wins. */
    {
      const hit = _zones.filter(z => z.act === 'destMoon' && Utils.pointInRect(mx, my, z.x, z.y, z.w, z.h));
      const first = _zones.find(z => Utils.pointInRect(mx, my, z.x, z.y, z.w, z.h));
      if (hit.length > 1 && first?.act === 'destMoon') {      // a button over the moons still wins
        const d = z => Math.hypot(mx - (z.x + z.w / 2), my - (z.y + z.h / 2));
        const best = hit.reduce((a, b) => d(b) < d(a) ? b : a);
        Audio.sfx.uiClick?.();
        return _act(best.act, best.arg);
      }
    }
    for (const z of _zones) {
      if (!Utils.pointInRect(mx, my, z.x, z.y, z.w, z.h)) continue;
      Audio.sfx.uiClick?.();
      return _act(z.act, z.arg);
    }
    return null;
  }

  /* ── INSIDE A BUILDING (update152) ─────────────────────────
   * The screen's panel over the room (ROOM_RECT), the building's name in
   * its town colour at the top, and at the foot who keeps the place, the
   * next contract, LOADOUT and ◀ TOWN. One frame for every building. */
  const ROOM_RECT = { x: 16, y: 62, w: 1248, h: 530 };
  const ROOM_BAR = {
    keeper:  { x: 16,   y: 604, w: 600, h: 104 },
    brief:   { x: 628,  y: 604, w: 380, h: 104 },
    loadout: { x: 1020, y: 604, w: 244, h: 58 },
    town:    { x: 1020, y: 668, w: 244, h: 40 },
  };
  /** The ship's rooms, in the order the keys 1-9 have them: [what, tab, key]. */
  /** "hold 3/15 · …" with the cargo icon before it (update283): the icon, then the hold in the line's colour. */
  function _holdLine(ctx, hold, rest, x, y, col, maxW) {
    ctx.save();
    const s = 10;
    if (typeof Renderer !== 'undefined' && Renderer.drawStatIcon) Renderer.drawStatIcon(ctx, 'cargo', x, y - s + 1, s, '#d8b47a');
    ctx.font = '10px Share Tech Mono, monospace'; ctx.fillStyle = col; ctx.textAlign = 'left';
    ctx.fillText(_clip(ctx, hold + rest, maxW - s - 3), x + s + 3, y);
    ctx.restore();
  }
  const NAV_LINKS = [['SHIP', 'HANGAR', 1], ['GUNS', 'ARMOURY', 2], ['CREW', 'CREW', 3], ['COMMAND', 'MESS', 4], ['HOLD', 'SUPPLY', 5]];
  const _building = (tab) => (typeof TownView !== 'undefined' ? TownView.BUILDINGS.find(q => q.tab === tab) : null);

  /* ── EACH BUILDING IS BUILT UP FROM INSIDE (update154) ──────
   * jj: "upgrade budynków powinien być możliwy jak jesteśmy w danym budynku,
   * workshop jest niepotrzebny". The keeper offers it, one button a kind,
   * and the answer is a question first (jj: "coś w stylu potwierdzenia").
   * The prices and the levels are Base's (`upgradeCost` / `buyUpgrade`). */
  const ROOM_UPGRADES = { HANGAR: ['slot'], CREW: ['barracks'], MESS: ['mess', 'pets'], SUPPLY: ['warehouse'] };
  function upgradeOffer(kind) {
    const cost = Base.upgradeCost?.(kind);
    if (cost == null) return null;
    const O = {
      slot:      { label: '+1 HANGAR BERTH', now: `${Base.shipSlots()} berths`, next: `${Base.shipSlots() + 1} berths` },
      barracks:  _tidy() ? { label: '+2 PODS', now: `${Base.barracksCap()} pods`, next: `${Base.barracksCap() + 2} pods` }        // what the room calls them (update392)
                         : { label: '+2 BUNKS', now: `${Base.barracksCap()} bunks`, next: `${Base.barracksCap() + 2} bunks` },
      mess:      { label: '+1 COMMANDER CHAIR', now: `${Base.messCap?.() ?? 1} chairs`, next: `${(Base.messCap?.() ?? 1) + 1} chairs` },
      pets:      { label: '+1 ANIMAL PEN',   now: `${Base.petCap?.() ?? 2} pens`, next: `${(Base.petCap?.() ?? 2) + 1} pens` },
      warehouse: { label: '+1 SHELF LEVEL',  now: `${Base.warehouseCap()} places · ${Base.stashCols()}×${Base.stashRows()}`,
                                             next: `${Base.warehouseCap() + Base.stashCols()} places · ${Base.stashCols()}×${Base.stashRows() + 1}` },
    }[kind];
    if (!isFinite(cost)) return null;                        // nothing more to build (update220: the shelf at the ceiling)
    return O ? { kind, cost, can: Base.cc() >= cost, ...O } : null;
  }
  /** Where a room's upgrade buttons stand: in the keeper's box, under his line. */
  function roomUpgradeRects(tab = _tab) {
    const K = ROOM_BAR.keeper, all = ROOM_UPGRADES[tab] ?? [], kinds = _tidy() ? all.filter(k => upgradeOffer(k)) : all;      // only what is for sale (update392)
    const in_ = _trimOn() ? 8 : 0;                                          // clear of the frame's inner line (update392)
    const w = Math.floor((K.w - 126 - in_ - (kinds.length - 1) * 8) / Math.max(1, kinds.length));
    return kinds.map((kind, i) => ({ kind, x: K.x + 114 + i * (w + 8), y: K.y + (in_ ? 66 : 70), w, h: 28 }));
  }

  /* ── THE WAY ROUND THE SHIP'S ROOMS (update186, jj 31.10: "przyciski
     prowadzące jak hangar do armory-barracks-supply, dodaj mess, powinny być
     zwrotne — w tych oknach to samo, a zamiast danego okna przycisk zwrotny do
     hangaru"). The hangar has its four in the card; each of the four has the
     same strip in its header, its own place taken by ◀ HANGAR. */
  /* ONE STRIP, THE SAME IN ALL FIVE (update211, jj: "przyciski na górze w bazie słabo wyglądają — zrób
     na ten sam wzór co w hangarze, w podobnych miejscach, aby gracz się nie gubił"): HANGAR, ARMOURY,
     BARRACKS, MESS, SUPPLY — always in that order, in the header, the hangar card's buttons (name over
     what it is for), the room you are in lit and not a button. */
  /* THE STRIP, SMALLER, ALL NINE (update220, jj: "te przyciski na górze są OK, zmniejsz je tylko, bo są za duże,
     i dodaj wszystkie od 1-9"): every building of the town in the header, in its number's order, each its
     number and name, the room you are in lit and not a button. */
  const NAV_STRIP = { x0: 344, y: 12, w: 70, h: 22, gap: 4 };
  /* …AND WITH ITS ICON (update392, jj 26.12: „przejrzyj całe menu w bazie i zobacz, co można ulepszyć”): a little taller, each
     building's sign before its name, all nine names in one size (they were 9 to 11 px, whatever fitted), the number small in
     the corner */
  const NAV_TIDY = { x0: 343, y: 11, w: 71, h: 26, gap: 3.5 };
  /** The base's windows as they were gone over in update392? */
  const _tidy = () => typeof UIKit !== 'undefined' && !!UIKit.SKIN?.on && !!UIKit.V57?.tidy;
  /** A WINDOW WITH NOTHING IN IT YET (update392) says what will stand there and how to get it: its sign in a ring, a heading,
   *  the ways, each with its icon. It was a black field with „Nobody to show.” in the corner. */
  function _emptyNote(ctx, C, y, ic, head, rows, acc = '#4db8ff') {
    const K = UIKit, cx = C.x + C.w / 2;
    ctx.save(); ctx.fillStyle = K.rgba(acc, 0.08); ctx.strokeStyle = K.rgba(acc, 0.45); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(cx, y + 34, 34, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
    if (!K.lineIcon(ctx, ic, cx, y + 34, 36, acc)) K.icon(ctx, ic, cx, y + 34, 36, acc);
    K.text(ctx, head, cx, y + 96, { size: 14, col: '#f6d88f', title: true, align: 'center' });
    let ly = y + 126;
    rows.forEach(([ri, s]) => {
      if (ri === 'spec') Renderer.drawSpecStar?.(ctx, C.x + 28, ly - 12, 15, { glow: false }); else K.icon(ctx, ri, C.x + 36, ly - 4, 16, acc);
      ctx.font = `11px ${K.FONT.data}`; ctx.fillStyle = '#c8d8f0';
      ly = _wrap(ctx, s, C.x + 54, ly, C.w - 54 - 26, 15, 3) + 26;
    });
    return ly;
  }
  /** What a window by the foot gives up of its height so that its lower frame shows whole (it ran in under the foot's rail). */
  const _foot = () => _tidy() ? 8 : 0;
  function _navBuildings() {
    return (typeof TownView !== 'undefined' ? TownView.BUILDINGS : []).slice().sort((a, b) => a.n - b.n);
  }
  /** The purse's right edge: clear of its plate's bolt (update373: the last C stood on it). */
  const PURSE_R = 34;
  function navRects(tab = _tab) {
    const B = _navBuildings();
    if (!B.some(b => b.tab === tab)) return [];
    const S = _tidy() ? NAV_TIDY : NAV_STRIP;
    return B.map((b, i) => ({ x: S.x0 + i * (S.w + S.gap), y: S.y, w: S.w, h: S.h, tab: b.tab, n: b.n,
                              what: NAV_LINKS.find(L => L[1] === b.tab)?.[0] ?? '', here: b.tab === tab, back: false }));
  }

  function _drawRoomHeader(ctx, W, H) {
    const bd = _building(_tab), col = bd?.col ?? '#4db8ff';
    /* the band under the title and the building buttons is solid (update218, the demo review C19: the room's
       painting showed through it — yellow dashes under the buttons) */
    const hd = _art('base_ui_header'), TR = _trimOn();        // the painted band (update332)
    if (TR) UITrim.header(ctx, W, ROOM_RECT.y, col);
    else if (hd) ctx.drawImage(hd, 0, 0, W, ROOM_RECT.y);
    else { ctx.fillStyle = 'rgba(5,8,14,0.94)'; ctx.fillRect(0, 0, W, ROOM_RECT.y); }
    if (!hd && !TR) { ctx.fillStyle = col; ctx.fillRect(0, 49, W, 1); }     // the painted band has its own rail (update334)
    if (_tidy()) { _drawHeaderTidy(ctx, W, bd, col); return; }
    ctx.textAlign = 'left';
    /* IN THE PAINTED PLATE (update334, the v39 header): its window runs y 9–38 and x 20–300 — the name smaller and the
       line under it inside the plate, not on its bottom bar */
    /* update361 (jj 17.12: „teksty za blisko boków, za duże"): in the plate's window, off its bolts and its bottom bar */
    const HP = hd ? { x: 42, name: 12, ny: 23, line: [8, 7], ly: 34, room: 246 } : { x: 24, name: 22, ny: 30, line: [11, 10, 9, 8], ly: 44, room: 310 };   // x: clear of the plate's bolts
    ctx.fillStyle = col; ctx.font = `${HP.name}px Orbitron, monospace`;
    ctx.fillText(bd?.name ?? _tab, HP.x, HP.ny);
    ctx.fillStyle = '#9db1c8'; ctx.font = '11px Share Tech Mono, monospace';
    {
      /* short of the building buttons (update218): a smaller hand when the line is long (8 px holds the longest) */
      const line = `HOME BASE — ${bd?.blurb ?? ''}`, room = HP.room;     // short of the strip (update220: it starts at x 344)
      for (const px of HP.line) { ctx.font = `${px}px Share Tech Mono, monospace`; if ((ctx.measureText?.(line)?.width ?? 0) <= room) break; }
      ctx.fillText(line, HP.x, HP.ly);
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8aa0ba'; ctx.font = '10px Share Tech Mono, monospace';
    ctx.fillText('ESC or 0: town', W - 158, 30);
    ctx.fillStyle = '#1aff8c'; ctx.font = '19px Share Tech Mono, monospace';
    ctx.fillText(`${Base.cc()} CC`, W - PURSE_R, 32);
    if (typeof UIKit !== 'undefined') {                       // the coin before the purse (update361)
      const cw = ctx.measureText?.(`${Base.cc()} CC`)?.width ?? 60;
      UIKit.icon(ctx, 'money', W - PURSE_R - cw - 14, 25, 18, '#1aff8c');
      ctx.textAlign = 'right';
    }
    ctx.textAlign = 'left';
    const tb = TR ? null : _art('base_ui_tabs');              // the painted building buttons (update332)
    navRects().forEach(L => {
      if (tb) {
        const hot = !L.here && Utils.pointInRect(Input.mouse.x, Input.mouse.y, L.x, L.y, L.w, L.h);
        const sl = BASE_TAB_SLOTS[L.here ? 2 : hot ? 1 : 0], kx = tb.width / 1024, ky = tb.height / 256;
        ctx.drawImage(tb, sl[0] * kx, sl[1] * ky, 300 * kx, 94 * ky, L.x, L.y, L.w, L.h);
        ctx.save(); ctx.textAlign = 'center'; ctx.font = '9px Share Tech Mono, monospace';
        ctx.fillStyle = L.here ? '#03202c' : hot ? '#ffffff' : '#d5e6fa';      // dark on the lit one (update379)
        ctx.fillText(`${L.n} ${_building(L.tab)?.name ?? L.tab}`, L.x + L.w / 2, L.y + L.h / 2 + 3);
        ctx.restore();
        if (hot) Audio.hoverCue?.(`b:building:${L.tab}:${L.x},${L.y}`);
        if (!L.here) _zones.push({ x: L.x, y: L.y, w: L.w, h: L.h, act: 'building', arg: L.tab });
        return;
      }
      _btn(ctx, L.x, L.y, L.w, L.h, `${L.n} ${_building(L.tab)?.name ?? L.tab}`,
        { act: L.here ? null : 'building', arg: L.tab, on: L.here, main: TR && L.here, col: '#4db8ff', font: '9px Share Tech Mono, monospace', ...(TR ? { icon: false } : {}) });
    });
  }

  /** The next contract at the foot of a room, every thing in it with its icon (update392): the chapter, who flies what, what
   *  is packed — what is missing in red. */
  function _briefTidy(ctx, B, S, flying) {
    const K = UIKit, x0 = B.x + 18, right = B.x + B.w - (flying ? 146 : 16);
    K.lineIcon(ctx, 'contract', x0 + 7, B.y + 18, 15, '#4db8ff');
    K.text(ctx, 'NEXT CONTRACT', x0 + 20, B.y + 23, { size: 12, col: '#4db8ff', title: true });
    ctx.font = `12px ${K.FONT.data}`;
    const m = S.mission ? `${S.mission.label} · ${S.mission.sectors} sector${S.mission.sectors > 1 ? 's' : ''} · ${S.mission.boss ? 'BOSS' : 'NO BOSS'}` : 'none picked yet';
    K.text(ctx, _clip(ctx, m, B.x + B.w - 16 - x0), x0, B.y + 45, { size: 12, col: S.missionClosed ? '#ff8a95' : '#e2efff' });
    const row = (y, items) => {
      let x = x0;
      items.forEach(([ic, s, col]) => {
        ctx.font = `11px ${K.FONT.data}`;
        const w = 19 + (ctx.measureText?.(s)?.width ?? s.length * 6);
        if (x + w > right) return;
        K.icon(ctx, ic, x + 7, y - 4, 14, col); K.text(ctx, s, x + 18, y, { size: 11, col });
        x += w + 15;
      });
    };
    const ink = '#b6c8dd', bad = '#ff6b78';
    row(B.y + 67, [['ship', S.ship || 'no ship', S.ship ? ink : bad], ['commander', S.commander || 'no commander', ink], ['crew', S.crew ? `${S.crew} crew` : 'green hands', S.crew ? ink : '#ffb020']]);
    row(B.y + 88, [['cargo', `${S.used}/${S.cap}`, ink], ['he2', _he2Text(S).replace(/^He2\s*/, ''), (S.he2L || S.fuel) ? ink : bad], ['missile', String(S.missiles), ink], ['medkit', String(S.heal), ink], ['ration', String(S.food ?? 0), (S.food ?? 0) ? ink : '#ffb020']]);
  }

  /** The header's words and keys (update392): the room's sign and its name large enough to read, the nine buildings with
   *  their icons, the purse. */
  function _drawHeaderTidy(ctx, W, bd, col) {
    const K = UIKit, T = K.text;
    ctx.fillStyle = K.rgba(col, 0.13); ctx.fillRect(26, 11, 26, 26);
    ctx.strokeStyle = K.rgba(col, 0.6); ctx.lineWidth = 1; ctx.strokeRect(26.5, 11.5, 25, 25);
    K.lineIcon(ctx, 'b_' + (bd?.key ?? 'hangar'), 39, 24, 19, col);
    T(ctx, bd?.name ?? _tab, 60, 22.5, { size: 15, col, title: true });
    const line = bd?.blurb ?? '';
    let px = 10;
    for (; px > 8; px--) { ctx.font = `${px}px ${K.FONT.data}`; if ((ctx.measureText?.(line)?.width ?? 0) <= 246) break; }
    T(ctx, line, 60, 34, { size: px, col: '#9fb2c8' });      // clear of the frame's inner line
    navRects().forEach(L => {
      const b = _building(L.tab), hot = !L.here && Utils.pointInRect(Input.mouse.x, Input.mouse.y, L.x, L.y, L.w, L.h);
      const state = hot ? (Input.mouse.leftDown ? 'pressed' : 'hover') : 'normal';
      K.button(ctx, L.x, L.y, L.w, L.h, '', { accent: '#4db8ff', state, main: L.here });
      const ink = K.keyLook('#4db8ff', state, { main: L.here }).ink, name = b?.name ?? L.tab;
      ctx.font = `9.5px ${K.FONT.data}`;
      const tw = ctx.measureText?.(name)?.width ?? name.length * 5, x0 = L.x + (L.w - tw - 15) / 2, cy = L.y + L.h / 2 + (state === 'pressed' ? 1 : 0);
      K.lineIcon(ctx, 'b_' + (b?.key ?? 'hangar'), x0 + 5.5, cy + 0.5, 12, ink);
      T(ctx, name, x0 + 15, cy + 4, { size: 9.5, col: ink });
      T(ctx, String(L.n), L.x + L.w - 4, L.y + 7.6, { size: 7, col: ink, align: 'right' });
      if (hot) Audio.hoverCue?.(`b:building:${L.tab}:${L.x},${L.y}`);
      if (!L.here) _zones.push({ x: L.x, y: L.y, w: L.w, h: L.h, act: 'building', arg: L.tab });
    });
    T(ctx, 'ESC or 0: town', W - 158, 28, { size: 10, col: '#8aa0ba', align: 'right' });
    _purse(ctx, W - PURSE_R, 31, 19);
  }
  /** The purse, its coins before it — the same in every window of the base (update392). `x`: its right edge. */
  function _purse(ctx, x, y, size) {
    const s = `${Base.cc()} CC`;
    UIKit.text(ctx, s, x, y, { size, col: '#1aff8c', align: 'right' });
    ctx.font = `${size}px ${UIKit.FONT.data}`;
    UIKit.icon(ctx, 'money', x - (ctx.measureText?.(s)?.width ?? 60) - size * 0.74, y - size * 0.37, size * 0.95, '#1aff8c');
  }

  /** The keeper's line — the hangar chief says how she really is (update208, the demo
   *  review: "She is fuelled" over two empty tanks and an empty cradle). */
  function _keeperLine(kp, b) {
    if (kp.tab === 'DISPATCH' && Base.jobsOpen && !Base.jobsOpen())               // the office shut (update299)
      return `Not yet. Carry one crate for Harold — ${Story.kick?.(Story.teacher('jobs')) ?? 'ACT I · CHAPTER 5'} — and the board is yours.`;   // by its number (update315)
    if (kp.tab !== 'HANGAR') return kp.line;
    if (!b.ships[_shipIdx]) return 'The cradle is empty. Pick a hull from the yard below.';
    const t = Base.shipTanks?.(_shipIdx);
    if (t && (t.he2.amount <= 0 || t.air.amount <= 0)) return 'Her tanks are dry. Fill her from the stock before she flies.';
    if (t && (t.he2.amount < t.he2.cap - 1e-6 || t.air.amount < t.air.cap - 1e-6)) return 'She is half fuelled. Top her up — or fly light.';
    return kp.own ? kp.line : 'She is fuelled and the cradle is warm. Pick a hull — or buy one.';   // Marcus: a tip, once she is ready (update295)
  }
  /** The foot of a room: the keeper and his line, the next contract, LOADOUT, ◀ TOWN. */
  function _drawRoomBar(ctx, W, H, b, onHill = false) {
    const K = ROOM_BAR.keeper, bd = _building(_tab), col = bd?.col ?? '#4db8ff';
    if (!onHill) {
      /* …and so is the foot (update218, C19: yellow dashes between the keeper and NEXT CONTRACT, a grey shape
         over LOADOUT — the room's painting in the gaps between the panels) */
      const fy = ROOM_RECT.y + ROOM_RECT.h;
      const ft = _art('base_ui_footer');                      // the painted foot (update332): its own plates
      if (_trimOn()) UITrim.footer(ctx, fy, W, H - fy, col, K, ROOM_BAR.brief);
      else if (ft) ctx.drawImage(ft, 0, fy, W, H - fy);
      else { ctx.fillStyle = 'rgba(5,8,14,0.94)'; ctx.fillRect(0, fy, W, H - fy); }
      const kp = (typeof TownView !== 'undefined') ? TownView.keeper(_tab) : null;
      if (!ft) {
        ctx.fillStyle = 'rgba(8,12,20,0.9)'; ctx.fillRect(K.x, K.y, K.w, K.h);
        ctx.strokeStyle = col + '66'; ctx.lineWidth = 1; ctx.strokeRect(K.x + 0.5, K.y + 0.5, K.w - 1, K.h - 1);
      }
      if (!_trimOn()) { ctx.fillStyle = col; ctx.fillRect(K.x, K.y, 3, K.h); }      // not across the gold edge and its stones (update392)
      if (kp) {
        const pc = (typeof CrewArt !== 'undefined' && CrewArt.portraitCanvas) ? CrewArt.portraitCanvas(kp) : null;
        if (pc) { ctx.save(); ctx.fillStyle = '#1a2436'; ctx.fillRect(K.x + 12, K.y + 8, 88, 88); ctx.imageSmoothingEnabled = pc.width > 48; ctx.drawImage(pc, K.x + 12, K.y + 8, 88, 88); ctx.restore(); }
        ctx.textAlign = 'left';
        ctx.fillStyle = '#e8f4ff'; ctx.font = '13px Share Tech Mono, monospace';
        ctx.fillText(`"${kp.name}"`, K.x + 114, K.y + 26);
        ctx.fillStyle = col; ctx.font = '10px Share Tech Mono, monospace';
        ctx.fillText(kp.role.toUpperCase(), K.x + 114 + ctx.measureText(`"${kp.name}"  `).width * 1.25, K.y + 26);
        const ups = roomUpgradeRects();
        /* two lines over the upgrade buttons, in a smaller hand (update295: Mei, Marcus and Harold say whole
           sentences, and the hangar and the mess have buttons — one clipped line lost the half of it) */
        ctx.fillStyle = '#c8d8f0'; ctx.font = ups.length ? '11px Share Tech Mono, monospace' : '12px Share Tech Mono, monospace';
        if (ups.length) _wrap(ctx, _keeperLine(kp, b), K.x + 114, K.y + 44, K.w - 130, 14, 2);
        else _wrap(ctx, _keeperLine(kp, b), K.x + 114, K.y + 52, K.w - 130, 17, 3);
        ups.forEach(u => {
          const o = upgradeOffer(u.kind);
          if (!o) return;
          _btn(ctx, u.x, u.y, u.w, u.h, o.can ? `▲ ${o.label} — ${o.cost} CC` : `▲ ${o.label} — need ${o.cost} CC`,
               { act: 'upgradeAsk', arg: u.kind, enabled: o.can, col: '#ffb020', font: '10px Share Tech Mono, monospace' });
        });
      }
      // the next contract, in short
      const B = ROOM_BAR.brief, S = _briefSummary();
      const flying = (typeof Save !== 'undefined' && Save.hasShipInFlight && Save.hasShipInFlight());
      if (!ft) {
        ctx.fillStyle = 'rgba(8,12,20,0.9)'; ctx.fillRect(B.x, B.y, B.w, B.h);
        ctx.strokeStyle = '#1e2d4a'; ctx.strokeRect(B.x + 0.5, B.y + 0.5, B.w - 1, B.h - 1);
      }
      if (_tidy()) _briefTidy(ctx, B, S, flying);
      else {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#4db8ff'; ctx.font = '11px Orbitron, monospace';
      ctx.fillText('NEXT CONTRACT', B.x + 12, B.y + 20);
      ctx.fillStyle = S.missionClosed ? '#ff8a95' : '#c8e8ff'; ctx.font = '11px Share Tech Mono, monospace';
      ctx.fillText(_clip(ctx, S.mission ? `${S.mission.label} · ${S.mission.sectors} sector${S.mission.sectors > 1 ? 's' : ''} · ${S.mission.boss ? 'BOSS' : 'NO BOSS'}` : '—', B.w - 24), B.x + 12, B.y + 40);
      ctx.fillStyle = S.ship ? '#9fb4d0' : '#ff5566'; ctx.font = '10px Share Tech Mono, monospace';
      ctx.fillText(_clip(ctx, `${S.ship || 'no ship'} · ${S.commander ? 'cmdr ' + S.commander : 'no commander'} · ${S.crew ? S.crew + ' crew' : 'green hands'}`, B.w - 24), B.x + 12, B.y + 58);
      ctx.fillStyle = (S.he2L || S.fuel) ? '#9fb4d0' : '#ff5566';
      _holdLine(ctx, `hold ${S.used}/${S.cap}`, ` · ${_he2Text(S)} · missiles ${S.missiles} · medkits ${S.heal}`, B.x + 12, B.y + 76, ctx.fillStyle, flying ? B.w - 150 : B.w - 24);
      }
      if (flying) _btn(ctx, B.x + B.w - 134, B.y + 66, 122, 30, 'CONTINUE', { act: 'continue', col: '#1aff8c', font: '12px Orbitron, monospace', plate: true, ...(_tidy() ? { main: true } : {}) });
      const L = ROOM_BAR.loadout, ready = !!b.ships[_shipIdx];
      const worst = _briefingChecks().find(c => c.level === 'bad');
      _btn(ctx, L.x, L.y, L.w, L.h, 'LOADOUT  ▶',
           { act: 'loadout', col: flying ? '#ffb020' : worst ? '#ffd700' : '#1aff8c', font: '16px Orbitron, monospace', plate: true, ...(_tidy() ? { main: !flying } : {}),      // with a contract in the air the way back to her is the bright one (update392)
             sub: !ready ? 'no ship in the hangar' : flying ? 'a contract is still out there' : 'ship · crew · hold · guns  [ENTER]' });
    }
    const T2 = ROOM_BAR.town;
    _btn(ctx, T2.x, T2.y, T2.w, T2.h, '◀ TOWN  [ESC]', { act: 'town', col: '#c8d8f0', font: '13px Share Tech Mono, monospace', plate: true });
  }

  /* ── THE TOWN (update149) ─────────────────────────────────
   * The painting and its labels come from TownView; what is said under
   * a hovered building comes from here, read off the base every frame
   * — the same records the screen behind the door reads. */
  function _townInfo(b) {
    const say = (fn) => { try { return fn(); } catch (e) { return ''; } };
    const pl = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
    const graves = say(() => Save.getGraveyard().filter(g => g && g.buried && !g.enemy).length) || 0;
    const lost = say(() => Save.notRecovered().length) || 0;
    const gate = say(() => GATE_PARTS.filter(pt => _gateHave(pt) >= pt.need).length);
    const hull = b.ships[_shipIdx];
    /* the named keepers' words on the tip too (update295): Marcus's tip of the visit, Harold's last count */
    const named = (tab) => say(() => { const k = TownView.keeper(tab); return k?.own ? `${k.name}: \u201C${k.line}\u201D` : ''; });
    return {
      hangar:   { status: say(() => `${b.ships.length}/${Base.shipSlots()} berths · ${hull ? (SHIP_CATALOG[hull.key]?.label || hull.key) : 'no ship'}`),
                  quote: named('HANGAR') },
      armoury:  { status: say(() => `${pl(Base.armoury().length, 'gun')} on the rack`) },
      barracks: { status: say(() => `${b.barracks.length}/${Base.barracksCap()} bunks taken`) },
      mess:     { status: say(() => `${pl((b.commanders ?? []).length, 'commander')} · ${Base.promotable().length} ready for promotion`),
                  quote: say(() => { const m = Base.meiSaid?.(); return m?.text ? `Mei: \u201C${m.text}\u201D` : ''; }) },   // update294
      supply:   { status: say(() => `${pl(Base.warehouseGrid().items.length, 'stack')} on the shelf`) },
      works:    { status: say(() => { if (Base.jobsOpen && !Base.jobsOpen()) return `shut — opens after ${Story.kick?.(Story.teacher('jobs')) ?? 'ACT I · CHAPTER 5'}, THE PORT`;   // update299; by its number (update315)
                                      const js = Base.jobs?.() ?? []; return `${pl(js.length, 'offer')} · ${js.filter(j => j.taken).length} taken`; }) },
      wanted:   { status: say(() => `${pl((Save.wanted?.() ?? []).length, 'poster')} on the board`) },
      gate:     { status: say(() => `${gate}/${GATE_PARTS.length} kinds of parts in store · locked in this version`),
                  quote: named('GATE') },
      hill:     { status: `${graves} buried · ${lost} not recovered` },
    };
  }

  /* MEI OVER THE MESS (update294): a new line from her shows over the dome for MEI_SAY seconds of the town being
     on screen — in, held, out — and then it has been seen (Base.meiSeen); after that it lives on the mess's tip. */
  const MEI_SAY = { IN: 0.5, HOLD: 14, OUT: 1.5 };
  let _meiOn = 0;
  function _meiSay(dt) {
    const m = (typeof Base !== 'undefined' && Base.meiSaid) ? Base.meiSaid() : null;
    if (!m || m.seen) { _meiOn = 0; return null; }
    _meiOn += dt;
    const end = MEI_SAY.IN + MEI_SAY.HOLD + MEI_SAY.OUT;
    if (_meiOn >= end) { Base.meiSeen?.(); _meiOn = 0; return null; }
    const a = Math.min(1, _meiOn / MEI_SAY.IN, (end - _meiOn) / MEI_SAY.OUT);
    return { who: 'MEI', where: 'mess', text: m.text, a };
  }
  let _townT = null;

  /* THE CRATE, OPENED (update352, jj: „skrzynki do otwierania z nagrodami, coś w stylu World of Warships"): the crate big
     in the middle, sealed in its house's colours; OPEN — it shakes, a light grows in its seams, the lid gives — and what
     was in it comes up card by card. TAKE closes; NEXT CRATE when more wait in the yard. */
  /** A reward crate's picture (update366, jj's GPT v61 — sharp at its size): the act's gold one or its house's, HD; the old
   *  small ones when the HD is missing. `st`: sealed / cut (while it is being opened) / open. */
  function _crateArt(c, st) {
    const hd = _art(c.tier === 'act' ? `crate_hd_act_${st}` : `crate_hd_${c.house}_${st}`) ?? _art(`crate_hd_terra_${st}`);
    if (hd) return hd;
    const old = st === 'cut' ? 'sealed' : st;
    return _art(`crate_${c.house}_${old}`) ?? _art(`crate_terra_${old}`);
  }
  const CRATE_VIEW = { panel: { x: 300, y: 80, w: 680, h: 560 }, crate: { cx: 640, cy: 270, w: 390, h: 222 },
                       shake: 0.9, deal: 0.32, card: { w: 132, h: 112, gap: 12, y: 412 } };
  function _crateIcon(g) {
    return g.kind === 'cc' ? 'money' : g.kind === 'gun' ? 'weapon' : g.kind === 'lost' ? 'cross'
         : { fuel: 'he2', air: 'air', missiles: 'missile', food: 'ration', scan: 'pin' }[g.key] ?? 'cargo';
  }
  /* THE CRATE IN THE v57 KIT (update358, jj's GPT `v57_skrzynka`): its name on a plate with three slashes either side,
     the house's sign and seal, the crate on a lit plinth (light pouring out of it once open), what was in it as big cards
     fanned out under it — the icon, the amount in its colour, where it went — and TAKE / NEXT CRATE in the kit. */
  const CRATE_KIT = { dy: 38, card: { w: 146, h: 150, gap: 12, y: 404 }, plinth: { rx: 0.64, ry: 30 } };   // dy: clear of the town's notice under its title band
  function _drawCrateViewKit(ctx, W, H) {
    const O = _crateOpen, V = CRATE_VIEW, DY = CRATE_KIT.dy, P = { ...V.panel, y: V.panel.y + DY }, c = O.crate, act = c.tier === 'act', K = UIKit;
    const T = Base.CRATE_TIERS?.[c.tier] ?? { label: 'CRATE' };
    const house = typeof Moon !== 'undefined' ? Moon.houseLabel(c.house).toUpperCase() : c.house.toUpperCase();
    const hcol = typeof Moon !== 'undefined' ? Moon.houseColor(c.house) : '#ffb020';
    const tone = act ? '#ffd27a' : '#1aff8c';
    const t = _blink - O.t0;
    if (O.phase === 'opening' && t >= V.shake) { O.phase = 'open'; O.t0 = _blink; Audio.sfx.levelUp?.(); }
    ctx.fillStyle = 'rgba(2,4,10,0.86)'; ctx.fillRect(0, 0, W, H);
    K.panel(ctx, P.x, P.y, P.w, P.h, { accent: tone, glass: 0.93 });
    // the name on its plate, three slashes either side
    ctx.font = '20px Orbitron, monospace';
    const tw = (ctx.measureText?.(T.label)?.width ?? T.label.length * 14) + 40;
    const plate = K.titlePlate(ctx, Math.round(W / 2 - tw / 2), P.y - 16, T.label, { accent: '#eef4ff', size: 20 });
    ctx.fillStyle = tone;
    [-1, 1].forEach(sd => {
      for (let i = 0; i < 3; i++) {
        const x0 = sd < 0 ? plate.x - 22 - i * 9 : plate.x + plate.w + 10 + i * 9, y0 = P.y - 4;
        ctx.beginPath(); ctx.moveTo(x0 + 4, y0); ctx.lineTo(x0 + 8, y0); ctx.lineTo(x0 + 4, y0 + 8); ctx.lineTo(x0, y0 + 8); ctx.closePath(); ctx.fill();
      }
      ctx.fillRect(sd < 0 ? P.x + 20 : plate.x + plate.w + 40, P.y, sd < 0 ? plate.x - 50 - P.x - 20 : P.x + P.w - 20 - (plate.x + plate.w + 40), 1);
    });
    // the house's sign and what it was for
    let why = '';
    try {
      if (c.tier === 'act') why = `for ACT ${['', 'I', 'II', 'III', 'IV', 'V'][c.from] ?? c.from}, flown to its end`;
      else { const ch = Story.chapterById(c.from); why = ch ? `for ${Story.kick(ch)} — ${ch.title}` : ''; }
    } catch (e) { why = ''; }
    ctx.font = '13px Share Tech Mono, monospace';
    const seal = `${house}'S SEAL  ·  ${why}`, sw = ctx.measureText?.(seal)?.width ?? seal.length * 8;
    const sx = W / 2 - sw / 2 + 14;
    if (Renderer.STAT_ICONS?.[`corp_${c.house}`]) Renderer.drawStatIcon(ctx, `corp_${c.house}`, sx - 30, P.y + 26, 18, hcol);
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(sx - 8, P.y + 25, 1, 20);
    ctx.textAlign = 'left'; ctx.fillStyle = hcol; ctx.fillText(seal, sx, P.y + 40);
    // the plinth, its rim lit; light out of the crate once it is open
    const C = { ...V.crate, cy: V.crate.cy + DY }, k = act ? 1.08 : 1, cw = C.w * k, ch = C.h * k;
    const open = O.phase === 'open';
    const px = C.cx, py = C.cy + ch / 2 - 8, prx = cw * CRATE_KIT.plinth.rx, pry = CRATE_KIT.plinth.ry;
    ctx.save();
    const pg = ctx.createLinearGradient ? ctx.createLinearGradient(0, py - pry, 0, py + pry) : null;
    if (pg) { pg.addColorStop(0, '#2a3242'); pg.addColorStop(1, '#0c1018'); ctx.fillStyle = pg; } else ctx.fillStyle = '#1a2030';
    ctx.beginPath(); ctx.ellipse(px, py + 8, prx, pry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = K.STEEL.hi; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(px, py, prx, pry, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowColor = tone; ctx.shadowBlur = 12; ctx.strokeStyle = K.rgba(tone, 0.85); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(px, py, prx * 0.82, pry * 0.78, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
    for (let i = 0; i < 14; i++) {                                   // the lamps round its rim
      const a = (i / 14) * Math.PI * 2, on = (Math.floor(_blink * 4) + i) % 3 === 0;
      ctx.fillStyle = on ? tone : K.rgba(tone, 0.35);
      ctx.fillRect(Math.round(px + Math.cos(a) * prx * 0.92 - 2), Math.round(py + Math.sin(a) * pry * 0.92 - 1), 4, 2);
    }
    ctx.restore();
    const glow = O.phase === 'opening' ? t / V.shake : open ? Math.max(0.35, 1 - t * 0.6) : 0.15 + 0.1 * Math.sin(_blink * 3);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (open) {                                                       // rays, slowly turning
      ctx.translate(C.cx, C.cy);
      ctx.rotate(_blink * 0.15);
      for (let i = 0; i < 12; i++) {
        ctx.rotate(Math.PI / 6);
        const rg = ctx.createLinearGradient ? ctx.createLinearGradient(0, 0, cw * 0.9, 0) : null;
        if (rg) { rg.addColorStop(0, `rgba(255,210,120,${0.30 * glow})`); rg.addColorStop(1, 'rgba(255,210,120,0)'); ctx.fillStyle = rg; }
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(cw * 0.9, -18); ctx.lineTo(cw * 0.9, 18); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient ? ctx.createRadialGradient(C.cx, C.cy, 10, C.cx, C.cy, cw * 0.75) : null;
    if (g) { g.addColorStop(0, `rgba(255,210,120,${0.55 * glow})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(C.cx - cw, C.cy - ch * 1.2, cw * 2, ch * 2.4); }
    ctx.restore();
    const im = _crateArt(c, open ? 'open' : O.phase === 'opening' ? 'cut' : 'sealed');
    const shake = O.phase === 'opening' ? Math.sin(t * 60) * 5 * (t / V.shake) : 0;
    if (im) ctx.drawImage(im, C.cx - cw / 2 + shake, C.cy - ch / 2 - 10, cw, ch);
    else { ctx.fillStyle = hcol; ctx.fillRect(C.cx - cw / 2 + shake, C.cy - ch / 2 - 10, cw, ch); }
    // what was in it: big cards, fanned
    _crateCards = [];
    if (open && O.res) {
      const got = O.res.got, n = got.length;
      /* as wide as they can be and still all fit the panel: a big act crate brings six */
      const cw0 = Math.min(CRATE_KIT.card.w, Math.floor((P.w - 40 - (n - 1) * CRATE_KIT.card.gap) / Math.max(1, n)));
      const CD = { ...CRATE_KIT.card, w: cw0 }, sc = cw0 / CRATE_KIT.card.w;
      const tw2 = n * CD.w + (n - 1) * CD.gap, x0 = W / 2 - tw2 / 2, mid = (n - 1) / 2;
      got.forEach((q, i) => {
        const a = Utils.clamp((t - i * V.deal) / 0.25, 0, 1);
        if (a <= 0) return;
        const x = x0 + i * (CD.w + CD.gap), y = CD.y + DY + (1 - a) * 30 + Math.abs(i - mid) * 6, ang = (i - mid) * 0.05;
        const col = q.kind === 'gun' ? '#d58bff' : q.kind === 'cc' ? '#ffd27a' : q.kind === 'lost' ? '#ff5566' : '#7fe0ff';
        ctx.save(); ctx.globalAlpha = a;
        ctx.translate(x + CD.w / 2, y + CD.h / 2); ctx.rotate(ang); ctx.translate(-CD.w / 2, -CD.h / 2);
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = '#ffb020'; ctx.shadowBlur = 16;
        ctx.strokeStyle = 'rgba(255,190,90,0.5)'; ctx.lineWidth = 2; ctx.strokeRect(2, 2, CD.w - 4, CD.h - 4); ctx.restore();
        K.card(ctx, 0, 0, CD.w, CD.h, { accent: col, sel: q.kind === 'gun' });
        /* WHAT DID NOT FIT SAYS SO IN TWO LINES (update392): „Ion Cannon I — no…” over a red cross, and nobody knew why */
        const lost = q.kind === 'lost', lostGun = lost && typeof WEAPON_DEFS !== 'undefined' && !!WEAPON_DEFS[q.key];
        if (q.kind === 'gun') Renderer.drawWeaponIcon(ctx, q.key, 10, 22, CD.w - 20, 50, {});
        else if (lostGun) {
          ctx.save(); ctx.globalAlpha = a * 0.45; Renderer.drawWeaponIcon(ctx, q.key, 10, 22, CD.w - 20, 50, {}); ctx.restore();
          K.icon(ctx, 'cross', CD.w - 16, 18, 16, col);
        } else K.icon(ctx, _crateIcon(q), CD.w / 2, 52, Math.round(56 * Math.max(0.7, sc)), col);
        const name = q.kind === 'gun' && typeof WEAPON_DEFS !== 'undefined' && WEAPON_DEFS[q.key]?.label ? WEAPON_DEFS[q.key].label : lost ? String(q.label).split(' — ')[0] : q.label;
        ctx.textAlign = 'center'; ctx.fillStyle = col;
        let nf = sc < 0.8 ? 13 : 15; ctx.font = `bold ${nf}px Share Tech Mono, monospace`;
        while (nf > 9 && (ctx.measureText?.(name)?.width ?? 0) > CD.w - 12) { nf--; ctx.font = `bold ${nf}px Share Tech Mono, monospace`; }      // the whole name (update392): „Ion Cannon I…”
        ctx.fillText(_clip(ctx, name, CD.w - 12), CD.w / 2, 108);
        ctx.fillStyle = '#c8d4e4'; ctx.font = `${sc < 0.8 ? 9 : 11}px Share Tech Mono, monospace`;
        ctx.fillText(_clip(ctx, q.kind === 'cc' ? 'in the purse' : q.kind === 'gun' ? 'on the ARMOURY rack' : lost ? 'no room · stays in it' : q.rest ? 'the rest stays in it' : 'on the SUPPLY shelf', CD.w - 8), CD.w / 2, 130);
        ctx.restore();
        _crateCards.push({ x, y, w: CD.w, h: CD.h, kind: q.kind, label: q.label, key: q.key, name });
      });
    }
    ctx.textAlign = 'left';
    const by = P.y + P.h - 64, more = (Base.crates?.() ?? []).filter(q => q.id !== c.id).length;
    if (O.phase === 'sealed') {
      _kitBtn(ctx, { x: W / 2 - 150, y: by, w: 190, h: 46 }, 'OPEN  ▶', 'yardCrateOpen', tone, true);
      _kitBtn(ctx, { x: W / 2 + 52, y: by, w: 98, h: 46 }, 'LATER', 'yardCrateClose', '#9fb4cc', false);
    } else if (open) {
      _kitBtn(ctx, { x: W / 2 - (more ? 200 : 95), y: by, w: 190, h: 46 }, 'TAKE', 'yardCrateClose', '#1aff8c', true);
      if (more) _kitBtn(ctx, { x: W / 2 + 10, y: by, w: 190, h: 46 }, `NEXT CRATE  (${more})`, 'yardCrateNext', '#7fe0ff', false);
    }
  }
  let _crateCards = [];
  function _drawCrateView(ctx, W, H) {
    if (_v57('crate')) return _drawCrateViewKit(ctx, W, H);         // update358
    const O = _crateOpen, V = CRATE_VIEW, P = V.panel, c = O.crate, act = c.tier === 'act';
    const T = Base.CRATE_TIERS?.[c.tier] ?? { label: 'CRATE' };
    const house = typeof Moon !== 'undefined' ? Moon.houseLabel(c.house).toUpperCase() : c.house.toUpperCase();
    const hcol = typeof Moon !== 'undefined' ? Moon.houseColor(c.house) : '#ffb020';
    const t = _blink - O.t0;
    if (O.phase === 'opening' && t >= V.shake) { O.phase = 'open'; O.t0 = _blink; Audio.sfx.levelUp?.(); }
    ctx.fillStyle = 'rgba(2,4,10,0.86)'; ctx.fillRect(0, 0, W, H);
    if (_kit) UIKit.panel(ctx, P.x, P.y, P.w, P.h, { accent: act ? '#ffd27a' : hcol, house: act ? null : hcol, glass: 0.92 });
    else { ctx.fillStyle = 'rgba(8,12,22,0.96)'; ctx.fillRect(P.x, P.y, P.w, P.h); ctx.strokeStyle = hcol; ctx.strokeRect(P.x + 0.5, P.y + 0.5, P.w - 1, P.h - 1); }
    ctx.textAlign = 'center';
    ctx.fillStyle = act ? '#ffd27a' : '#e8f4ff'; ctx.font = '20px Orbitron, monospace';
    ctx.fillText(T.label, W / 2, P.y + 44);
    let why = '';
    try {
      if (c.tier === 'act') why = `for ACT ${['', 'I', 'II', 'III', 'IV', 'V'][c.from] ?? c.from}, flown to its end`;
      else { const ch = Story.chapterById(c.from); why = ch ? `for ${Story.kick(ch)} — ${ch.title}` : ''; }
    } catch (e) { why = ''; }
    ctx.fillStyle = hcol; ctx.font = '11px Share Tech Mono, monospace';
    ctx.fillText(`${house}'S SEAL  ·  ${why}`, W / 2, P.y + 64);
    // the crate
    const C = V.crate, k = act ? 1.08 : 1, cw = C.w * k, ch = C.h * k;
    const open = O.phase === 'open';
    const im = _crateArt(c, open ? 'open' : O.phase === 'opening' ? 'cut' : 'sealed');
    const shake = O.phase === 'opening' ? Math.sin(t * 60) * 5 * (t / V.shake) : 0;
    const glow = O.phase === 'opening' ? t / V.shake : open ? Math.max(0, 1 - t * 1.2) : 0.15 + 0.1 * Math.sin(_blink * 3);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient ? ctx.createRadialGradient(C.cx, C.cy, 10, C.cx, C.cy, cw * 0.75) : null;
    if (g) { g.addColorStop(0, act ? `rgba(255,210,120,${0.55 * glow})` : `rgba(150,220,255,${0.5 * glow})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(C.cx - cw, C.cy - ch * 1.2, cw * 2, ch * 2.4); }
    ctx.restore();
    if (im) ctx.drawImage(im, C.cx - cw / 2 + shake, C.cy - ch / 2, cw, ch);
    else { ctx.fillStyle = hcol; ctx.fillRect(C.cx - cw / 2 + shake, C.cy - ch / 2, cw, ch); }
    // what was in it, card by card
    if (open && O.res) {
      const got = O.res.got, CD = V.card, n = got.length, tw = n * CD.w + (n - 1) * CD.gap, x0 = W / 2 - tw / 2;
      got.forEach((q, i) => {
        const a = Utils.clamp((t - i * V.deal) / 0.25, 0, 1);
        if (a <= 0) return;
        const x = x0 + i * (CD.w + CD.gap), y = CD.y + (1 - a) * 30;
        ctx.save(); ctx.globalAlpha = a;
        const col = q.kind === 'gun' ? '#ffd27a' : q.kind === 'cc' ? '#1aff8c' : q.kind === 'lost' ? '#ff5566' : '#7fe0ff';
        if (_kit) UIKit.card(ctx, x, y, CD.w, CD.h, { accent: col, sel: q.kind === 'gun' });
        else { ctx.fillStyle = 'rgba(13,18,32,0.95)'; ctx.fillRect(x, y, CD.w, CD.h); ctx.strokeStyle = col; ctx.strokeRect(x + 0.5, y + 0.5, CD.w - 1, CD.h - 1); }
        if (q.kind === 'gun') Renderer.drawWeaponIcon(ctx, q.key, x + 12, y + 16, CD.w - 24, 40, {});
        else if (typeof UIKit !== 'undefined') UIKit.icon(ctx, _crateIcon(q), x + CD.w / 2, y + 38, 40, col);
        ctx.textAlign = 'center'; ctx.fillStyle = col; ctx.font = 'bold 12px Share Tech Mono, monospace';
        ctx.fillText(_clip(ctx, q.label, CD.w - 12), x + CD.w / 2, y + 80);
        ctx.fillStyle = '#9db1c8'; ctx.font = '9px Share Tech Mono, monospace';
        ctx.fillText(q.kind === 'cc' ? 'in the purse' : q.kind === 'gun' ? 'on the ARMOURY rack' : q.kind === 'lost' ? 'left in the crate' : q.rest ? 'the rest stays in it' : 'on the SUPPLY shelf', x + CD.w / 2, y + 98);
        ctx.restore();
      });
    }
    ctx.textAlign = 'left';
    // the buttons
    const by = P.y + P.h - 64, more = (Base.crates?.() ?? []).filter(q => q.id !== c.id).length;
    if (O.phase === 'sealed') {
      _btn(ctx, W / 2 - 150, by, 190, 46, 'OPEN  ▶', { act: 'yardCrateOpen', col: act ? '#ffd27a' : '#1aff8c', font: '17px Orbitron, monospace', main: true });
      _btn(ctx, W / 2 + 52, by, 98, 46, 'LATER', { act: 'yardCrateClose', col: '#9db1c8', font: '12px Orbitron, monospace', sub: '[ESC]' });
    } else if (open) {
      _btn(ctx, W / 2 - (more ? 200 : 95), by, 190, 46, 'TAKE', { act: 'yardCrateClose', col: '#1aff8c', font: '17px Orbitron, monospace', main: true });
      if (more) _btn(ctx, W / 2 + 10, by, 190, 46, `NEXT CRATE  (${more})`, { act: 'yardCrateNext', col: '#7fe0ff', font: '13px Orbitron, monospace' });
    }
  }

  function _drawTown(ctx, W, H, b) {
    const dt = _townT == null ? 0 : Math.max(0, Math.min(0.25, _blink - _townT)); _townT = _blink;
    const night = Base.nightLevel?.() ?? 0, sun = Base.sunPath?.() ?? null;
    /* the title band is the buttons', not the roofs' under it (update351): over it no place is hot */
    const overHead = Input.mouse.y < TOWN_HEAD_H;
    const r = TownView.draw(ctx, { T: _blink, mx: overHead ? -999 : Input.mouse.x, my: overHead ? -999 : Input.mouse.y, info: _townInfo(b), night, sun, say: _meiSay(dt), ship: b.ships[_shipIdx]?.key ?? null, graves: _buriedGraves().length,
                                   crates: Base.crates?.() ?? [] });
    // the title over the sky
    ctx.fillStyle = 'rgba(4,6,12,.72)';
    ctx.fillRect(0, 0, W, TOWN_HEAD_H);
    ctx.textAlign = 'left';
    const td = _tidy();
    if (td) {                                                   // the house's mark by its name, a rail under the band like the rooms' (update392)
      if (_trimOn()) UITrim.rail(ctx, 0, TOWN_HEAD_H - 5, W);
      else { ctx.fillStyle = '#c79a3f'; ctx.fillRect(0, TOWN_HEAD_H - 2, W, 1.5); }
      UIKit.logo(ctx, Base.corp?.() ?? 'terra', 40, 25, 32);
      UIKit.text(ctx, 'HOME BASE', 64, 33, { size: 21, col: '#f6d88f', title: true });
    } else {
    ctx.fillStyle = '#4db8ff';
    ctx.font = '22px Orbitron, monospace';
    ctx.fillText('HOME BASE', 26, 35);
    }
    const flying = (typeof Save !== 'undefined' && Save.hasShipInFlight && Save.hasShipInFlight());
    if (!flying) {
      ctx.fillStyle = '#9db1c8';
      ctx.font = '11px Share Tech Mono, monospace';
      ctx.fillText(_clip(ctx, 'Everything you fly out with can be lost. Everything you bring back is kept.', TOWN_HEAD.menu.x - (td ? 230 : 222)), td ? 222 : 210, td ? 32 : 33);
    }
    /* the hint under the band, on the sky over the hill (update351) */
    ctx.textAlign = 'right';
    ctx.fillStyle = '#8aa0ba';
    ctx.font = '10px Share Tech Mono, monospace';
    ctx.fillText('click a place  ·  keys 1-9', W - 26, TOWN_HEAD_H + 18);
    /* the way out to the main menu (update253) */
    const M = flying ? TOWN_HEAD.menu : TOWN_HEAD.cont;      // beside LOADOUT unless CONTINUE stands there (update391): it lay on the gate's top
    _btn(ctx, M.x, M.y, M.w, M.h, '◂ MAIN MENU', { act: 'mainMenu', col: '#9db1c8', font: '12px Orbitron, monospace', sub: '[ESC]' });
    _drawTownLaunch(ctx, W, H, b, flying);
    if (td) _purse(ctx, W - 26, 33, 19);
    else {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#1aff8c';
    ctx.font = '19px Share Tech Mono, monospace';
    ctx.fillText(`${Base.cc()} CC`, W - 26, 35);
    }
    ctx.textAlign = 'left';
    /* THE DAY OVER CENTRAL DOME (update294): a chip under the title — DAY 10 · 4 to night. */
    if (Renderer.drawLunarClock) {
      ctx.save(); ctx.font = 'bold 12px Share Tech Mono, monospace';
      const L = Renderer.lunarClockText?.(Base.clock?.()), w = L ? 36 + ctx.measureText(L.label + '  ' + L.sub).width : 160;
      ctx.restore();
      ctx.fillStyle = 'rgba(4,6,12,.72)'; ctx.beginPath(); ctx.roundRect(20, 56, w, 22, 4); ctx.fill();
      ctx.strokeStyle = (Base.clock?.()?.night ? '#9fbcff' : '#ffd37a') + '55'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(20.5, 56.5, w - 1, 21, 4); ctx.stroke();
      Renderer.drawLunarClock(ctx, 28, 72, { sub: true, size: 12 });
    }
    if (r.hot) Audio.hoverCue?.(`town:${r.hot}`);
    /* the crates earned, before the roofs (update352): a crate over a roof is the crate */
    (r.crateZones ?? []).forEach(z => { _zones.push({ x: z.x, y: z.y, w: z.w, h: z.h, act: 'yardCrate', arg: z.id }); if (z.hot) Audio.hoverCue?.(`crate:${z.id}`); });
    // after the header's buttons, so a button over a roof is the button
    r.zones.forEach(z => _zones.push({ x: z.x, y: z.y, w: z.w, h: z.h, act: 'building', arg: z.tab }));
  }

  /* THE TOWN'S FOOT IS THE TOWN'S (update351, jj: „te na dole info NEXT CONTRACT zasłania grafikę na dole, gdzie
     będzie dźwig i kontenery — usuń, nie potrzebujemy tego infa tam"). The strip under the town went; LOADOUT and
     CONTINUE are in the title band — the contract itself is read in the LOADOUT and at the foot of every room. */
  const TOWN_HEAD_H = 52;
  /* …and room for a full purse beside them (update392): with five figures in it the coins lay on LOADOUT */
  const TOWN_HEAD = {
    get menu()    { return _tidy() ? { x: 686, y: 10, w: 124, h: 32 } : { x: 676, y: 10, w: 140, h: 32 }; },
    get cont()    { return _tidy() ? { x: 818, y: 10, w: 124, h: 32 } : { x: 826, y: 10, w: 140, h: 32 }; },
    get loadout() { return _tidy() ? { x: 950, y: 8,  w: 164, h: 36 } : { x: 976, y: 8,  w: 180, h: 36 }; },
  };
  function _drawTownLaunch(ctx, W, H, b, flying) {
    const ready = !!b.ships[_shipIdx];
    const worst = _briefingChecks().find(c => c.level === 'bad');
    const L = TOWN_HEAD.loadout, C = TOWN_HEAD.cont;
    _btn(ctx, L.x, L.y, L.w, L.h, 'LOADOUT  ▶',
         { act: 'loadout', col: flying ? '#ffb020' : worst ? '#ffd700' : '#1aff8c',
           font: '14px Orbitron, monospace', plate: true, ...(_tidy() ? { main: !flying } : {}),      // the bright one, as at the foot of every room (update392)
           sub: !ready ? 'no ship in the hangar' : flying ? 'a contract is still out there' : null });
    if (flying) {
      _btn(ctx, C.x, C.y, C.w, C.h, 'CONTINUE',
           { act: 'continue', col: '#1aff8c', font: '13px Orbitron, monospace', sub: 'back to the contract', plate: true, ...(_tidy() ? { main: true } : {}) });
    }
  }

  /* THE BAR UNDER THE TABS (update111) went with the tab bar in update152:
     its summary and its LOADOUT are at the foot of every room
     (`_drawRoomBar`); the town's LOADOUT is in its title band (`_drawTownLaunch`, update351). */

  /* `maxLines` stops a long blurb walking out of its card and onto
     whatever is printed below it (update71). The measuring test in
     section 232 caught exactly that the day a fourth and fifth
     contract made the cards narrower. The last line it can fit is
     clipped with an ellipsis rather than dropped, so the player can
     see that there was more. */
  function _wrap(ctx, text, x, y, maxW, lh, maxLines = 99) {
    const words = String(text).split(' ');
    let line = '', ly = y, used = 1;
    ctx.textAlign = 'left';
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if ((ctx.measureText?.(test)?.width ?? 0) > maxW && line) {
        if (used >= maxLines) { line = _clip(ctx, line + ' ' + w, maxW); break; }
        ctx.fillText(line, x, ly); ly += lh; line = w; used++;
      } else line = test;
    }
    if (line) ctx.fillText(line, x, ly);
    return ly;
  }

  return {
    LO_CARDS, _mountRects: () => _loRects().mounts, open, update, draw, drawTips, consumeLaunch, DEPART, HELM_GATE, MOON_PICK, HANGAR_EXTRAS, keeperLine: (kp) => _keeperLine(kp, Base.get()), helmRefusal: () => _helmRefusal(), departing: () => _departing, consumeCpu, consumeLevelUp, packGrids, commitPack,
    liveShelf,
    // exposed for tests
    _levels: _entryLevels,
    // exposed for tests
    notifBox,
    _storyKitten,                                    // update297 (tests)
    _crateView: () => _crateOpen, CRATE_VIEW,        // update352 (tests)
    _yardOrder,                                      // update353 (tests)
    _briefingChecks,                                 // update316 (tests)
    _crewHp,                                         // update391 (tests)
    _storyCarrier, _storyModule, _storyPoster, _storyApprentice, _storySidearm, _storyItem, _storyTablet, _storyLevel, _laterLine, _news: () => _news, _actEndInfo, _destRects,   // update301/302 (tests), update311
    _state: () => ({ tab: _tab, town: _town, shipIdx: _shipIdx, picked: [..._picked],
                     commanderId: _commanderId, petId: _petId,
                     fuel: _fuel, missiles: _missiles, mission: _mission, story: _story,
                     hold: _hold, store: _store, packed: _holdSummary(),
                     yardScroll: _yardScroll, berthScroll: _berthScroll,
                     yardVis: hangarRects().yardVis, berthVis: hangarRects().berthVis, yardPick: _yardPick,
                     promoScroll: _promoScroll, dossierId: _dossierId,
                     crewScroll: _crewScroll, rackScroll: _rackScroll, crateRow: _crateRow, crateSel: _crateSel,
                     confirm: _confirm ? { ..._confirm } : null,
                     loadout: _screen === 'loadout', dest: _screen === 'dest', screen: _screen,
                     hand: _hand ? { kind: _hand.kind, from: _hand.from ?? null, id: _hand.id ?? null,
                                     key: _hand.key ?? null, item: _hand.item ?? null } : null,
                     interior: _interior, roofs: Object.fromEntries(_roofs),
                     hangarStage: _hangarStage ? { ..._hangarStage } : null,
                     posts: { ..._posts }, filter: _filter, shelfView: { ..._shelfView }, destMoon: _destMoon,
                     rename: _rename ? { ..._rename } : null }),
    _set: (o) => {
      if (o.tab !== undefined) { _tab = o.tab; _town = false; _groupLast[_groupOf(o.tab).key] = o.tab; }
      if (o.town !== undefined) _town = !!o.town;
      if (o.confirm !== undefined) _confirm = o.confirm;
      if (o.screen !== undefined) _screen = o.screen;
      if (o.orreryDate !== undefined) _orreryDate = o.orreryDate;
      if (o.posts !== undefined) _posts = { ...o.posts };
      if (o.interior !== undefined) _interior = !!o.interior;
      if (o.roofStep !== undefined) _roofStep = o.roofStep;
      if (o.roofs !== undefined) { _roofs.clear(); Object.entries(o.roofs).forEach(([k, v]) => _roofs.set(k, v)); }
      if (o.rename !== undefined) _rename = o.rename;
      if (o.shipIdx !== undefined) { _shipIdx = o.shipIdx; _buildHold(); }
      if (o.picked !== undefined) _picked = new Set(o.picked);
      if (o.news !== undefined) _news = o.news;                        // update302
      if (o.commanderId !== undefined) _commanderId = o.commanderId;
      if (o.petId !== undefined) _petId = o.petId;
      if (o.blink !== undefined) _blink = o.blink;          // the animations' clock (update156: the comet)
      if (o.fuel !== undefined) _fuel = o.fuel;
      if (o.missiles !== undefined) _missiles = o.missiles;
      if (o.mission !== undefined) _mission = o.mission;
      if (o.posterSel !== undefined) _posterSel = o.posterSel;
      if (o.yardScroll !== undefined)  { _yardScroll  = o.yardScroll;  _clampScroll(); }
      if (o.berthScroll !== undefined) { _berthScroll = o.berthScroll; _clampScroll(); }
    },
    _clampScroll,
    _act,
    /** The five groups and their screens (update115). */
    TAB_GROUPS, groupOf: (t) => _groupOf(t).key,
    BASE_PLATE_SLOTS, BASE_TAB_SLOTS, _nine,   // update332
    briefingChecks: () => _briefingChecks(),
    briefSummary: () => _briefSummary(),
    loadoutRects: (W, H) => _loRects(W, H),
    loadoutView: () => ({ ..._loView }),          // update185: the stage's scale
    navRects, NAV_LINKS,                           // update186: the way round the ship's rooms
    KIT, KIT_TABS,                                 // update335: the windows drawn with the v40 kit
    supplyCombinable, supplyCombine, loadoutSupplyRect,   // update220
    /** A point of the hull in the loadout picture → where it is on screen. */
    loadoutToScreen: (x, y, d) => { const v = _loView; if (v.iso && _preview) return IsoBase.hallAt(_preview, v.iso, x, y, d); return { x: v.cx + (x - v.cx) * v.k, y: v.cy + (y - v.cy) * v.k }; },
    /** The roof strip of the ship in the loadout picture, and the ship (update128). */
    loadoutRoof: () => (_preview ? { band: _loRoofBand(_preview), ship: _preview } : null),
    destRects: (W, H) => _destRects(W, H),
    /** The barracks' pods (update155) and whose file is open. */
    barracksRects, bunkSel: () => _bunkSel, pickedIds: () => [..._picked],
    /** The commanders' office and the pen (update156). */
    messRects,
    /** The armoury's crates and the gun on its card (update157). */
    armouryRects, crateSel: () => _crateSel,
    /** The Moon Gate: its ring, its signs, its sockets (update158). */
    gateRects, GATE_SIGNS,
    /** The hangar (update154): its geometry, the hull in numbers, her modules, the hull on view. */
    hangarRects, hullFacts, hullModules, yardPick: () => _yardPick,
    /** A building's upgrade, offered inside it (update154). */
    ROOM_UPGRADES, upgradeOffer, roomUpgradeRects,
    wantedRects, posterSel: () => _posterSel,
    dispatchRects, jobSel: () => _jobSel,
    briefingChecks: () => _briefingChecks(),
    supplyRects, supplyToHold, supplyToShelf, _supplyForget: () => { _supplyClick = null; }, SUPPLY_KEYS, liftRuns: () => _lift.map(l => ({ ...l })), shelfSel: () => _shelfSel, LIFT,
    /** The real-time solar system the destination draws (update114). */
    orreryLayout, orreryDistance, ORRERY_PLANETS, ORRERY_MOONS,
    ORRERY_VIEW, ORRERY_ZOOM, ORRERY_PANEL, orrZoom: () => _orrZoom, orrPan: () => ({ ..._orrPan }), orrZoomAt: (f, x, y) => _orrZoomAt(f, x, y),   // update333
    /** The hull drawn in the loadout's stage (rooms in screen coordinates). */
    loadoutShip: () => _preview,
    /* The Gate's parts table and the live count off the shelf — the
       screen and the tests read the same two things (update56). */
    GATE_PARTS,
    gateHave: _gateHave,
    /* ONE SOURCE for the confirm dialog geometry — drawing and hit test
       read this, so the tests can press the very rectangle the player
       sees (the rule from update53). */
    confirmRects: _confirmRects, V59, SLOTS59,
    crateCards: () => _crateCards.map(c => ({ ...c })),     // update358
    renameRects: _renameRects,
    /* The click zones the last draw() produced, so a test can assert
       what a button will actually DO — not just that _act does the
       right thing when handed the right argument. A scrolled list that
       hands back a VISIBLE index is invisible to a test that calls
       _act directly, and that is exactly the bug this catches. */
    _zonesFor: (act) => _zones.filter(z => z.act === act)
                              .map(z => ({ x: z.x, y: z.y, w: z.w, h: z.h, arg: z.arg })),
    _graves: () => _graveZones.map(z => ({ x: z.x, y: z.y, w: z.w, h: z.h,
                                          name: z.g.name, tier: _graveTier(z.g).key,
                                          score: _heroScore(z.g) })),
  };
})();

if (typeof window !== 'undefined') window.BaseScreen = BaseScreen;
