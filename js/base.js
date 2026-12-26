/* ============================================================
   MOON WARS — base.js
   HOME BASE: the meta-layer that survives between runs.

   A run is now a CONTRACT flown out of the base. What you bring
   home is banked; what you lose is gone for good:
     • ships   — the hull you fly is CHECKED OUT of the hangar. It
                 only comes back if you finish the contract and
                 return. Lose it and the hangar slot is empty.
     • crew    — same rule, per crew member.
     • supply  — leftover He2 / missiles go into the warehouse,
                 up to its capacity.
     • cargo   — anything else in the hold (medkits, relics, spare
                 crates...) goes onto the warehouse SHELF (a real
                 CargoGrid — see stashGrid()) instead of being sold
                 outright; only the overflow is liquidated.
     • CC      — banked (this is the same pot as Save's scrapBank).

   Everything here is pure state + rules; the base SCREEN lives in
   basescreen.js so this file stays testable without a canvas.
   ============================================================ */

'use strict';

/** Hulls that can sit in the hangar. `cost: 0` = you start with it. */
const SHIP_CATALOG = {
  scout: {
    key: 'scout', cost: 0,
    label: 'Bastet',
    blurb: 'Free refit of a raider hull. Two decks, no medbay, small reactor.',
  },
  hauler: {
    key: 'hauler', cost: 240,
    label: 'Hapi',
    blurb: 'Bastet\'s bigger sister: eight bays, three of them empty, 8-power reactor.',
  },
  frigate: {
    key: 'frigate', cost: 320,
    label: 'Horus',
    blurb: 'Three decks, medbay, 8-power reactor and room for three guns.',
  },
  /* Three of the eight hulls jj drew (update95); the other five fly
     against you. */
  thoth: {
    key: 'thoth', cost: 280,
    label: 'Thoth',
    blurb: 'Three decks, the basics plus a medbay, burst laser, two empty bays. Hold 6x3.',
  },
  isis: {
    key: 'isis', cost: 380,
    label: 'Isis',
    blurb: 'Ten bays: the basics plus one shield layer, heavy laser, four empty bays. Hold 7x4.',
  },
  osiris: {
    key: 'osiris', cost: 420,
    label: 'Osiris',
    blurb: 'The warship: two gun bays, heavy and burst laser, reactor up to 20, four empty bays. Hold 6x4.',
  },
  /* A CARRIER OF YOUR OWN (update250, jj 21.11: „dodaj zakup jednego z lotniskowców w sklepie w bazie"): Terra's Geb,
     the hull that flies against you from the second sector — the fighter hangar on her lower deck (js/fighters.js),
     a repair bay beside it, one gun. */
  enemy_geb: {
    key: 'enemy_geb', cost: 560,
    label: 'Geb',
    blurb: 'The Terra carrier: a fighter in her hangar and an operator robot for its launch console, two free bays to fit, three decks, one gun.',
  },
};

/* EVERY HOUSE ITS OWN YARD (update329, jj 13.12 19:41: „jeżeli wybieramy na początku korporację, to powinniśmy dostać
   statek z tej korporacji na start … podstawowe statki z danej korporacji”; and on the card: the starter is the house's
   small hull WITHOUT its shields — the shields are Act I's lesson, the same start for all four — and the yard sells
   only your house's hulls). The hulls the other three yards built fly against you from day one; now each is somebody's
   own. `start` is the free hull a new game begins with; `line` what the yard sells, by the act that opens it. */
/* EACH YARD DEARER ACT BY ACT (update348, jj 16.12: Terra's line was 240 · 220 · 560 · 400 — Khnum cheaper than the hauler
   before her, Maat than the carrier): Khnum 300, Maat 640. The other three houses' lines already rose. */
const HOUSE_YARDS = {
  terra:    { start: 'scout',         line: { hauler: 1, enemy_khnum: 2, enemy_geb: 3, customs_cruiser: 4 } },
  aquarius: { start: 'enemy_ra',      line: { thoth: 1, frigate: 2, enemy_nephthys: 3 } },
  /* update333 (jj 15.12: „odkrywanie statków jest w złej kolejności: najsłabszy statek to Hathor do odkrycia akt 1, 2 to Isis
     akt 2, a 3 to Tefnut lotniskowiec”) */
  pegasus:  { start: 'enemy_frigate', line: { enemy_hathor: 1, isis: 2, enemy_tefnut: 3 } },
  phoenix:  { start: 'enemy_raider',  line: { enemy_gunship: 1, osiris: 3 } },   // no Sopdet: the long carrier would stand over the orders panel
};
/** What a house's starter leaves at the yard: one shield layer is Act I's SHIELDS chapter, for every house. */
const STARTER_STRIP = ['shields'];
Object.assign(SHIP_CATALOG, {
  enemy_ra:        { key: 'enemy_ra',        cost: 0,   label: 'Ra',       blurb: 'Aquarius\'s small hull: seven bays with a medbay, the shield bay left empty for you to fit.' },
  enemy_frigate:   { key: 'enemy_frigate',   cost: 0,   label: 'Set',      blurb: 'Pegasus\'s small hull: six bays, quick, the shield bay left empty for you to fit.' },
  enemy_raider:    { key: 'enemy_raider',    cost: 0,   label: 'Anubis',   blurb: 'Phoenix\'s small raider: six bays, a gun forward, the shield bay left empty for you to fit.' },
  enemy_khnum:     { key: 'enemy_khnum',     cost: 300, label: 'Khnum',    blurb: 'Terra\'s patrol hull: six bays with a shield layer, a laser, a deep hold.' },
  enemy_hathor:    { key: 'enemy_hathor',    cost: 230, label: 'Hathor',   blurb: 'Pegasus\'s escort: six bays with a shield layer, nimble, a laser.' },
  enemy_gunship:   { key: 'enemy_gunship',   cost: 300, label: 'Sobek',    blurb: 'Phoenix\'s gunship: seven bays, two gun bays, a shield layer.' },
  enemy_nephthys:  { key: 'enemy_nephthys',  cost: 360, label: 'Nephthys', blurb: 'Aquarius\'s cruiser: eight bays, two gun bays, a shield layer and a medbay.' },
  customs_cruiser: { key: 'customs_cruiser', cost: 640, label: 'Maat',     blurb: 'Terra\'s customs cruiser: nine bays, a tractor beam, two gun bays, shields and a medbay, reactor 14.' },
  enemy_tefnut:    { key: 'enemy_tefnut',    cost: 480, label: 'Tefnut',   blurb: 'Pegasus\'s carrier: a fighter hangar, a shield layer, a medbay — and two free bays on her lower deck: a module in each, or a second hangar across both.' },
});
/** The house whose yard built her (the first that lists her), or null. */
function houseOfHull(key) {
  for (const [h, y] of Object.entries(HOUSE_YARDS)) if (y.start === key || key in y.line) return h;
  return null;
}

/** What the yard pays for a hull you no longer want. */
const SHIP_RESALE = 0.30;

/** Contracts. A run picks one; it decides length and final boss. */
const MISSIONS = {
  // A first job. One sector, no boss, and the map is graded a notch
  // gentler than Border Patrol — somewhere to learn the ship without
  // a warlord's escort waiting at the end of it.
  courier: {
    id: 'courier',
    label: 'Courier Run',
    sectors: 1,
    boss: null,
    difficulty: 'easy',
    ccBonus: 30,
    /* THE FIRST CONTRACT IS FOR LEARNING THE SHIP (update108, jj): no
       wanted pirates on its map, and a two-gun hull only very rarely
       (`twoGunChance`, read by game.js `_spawnEnemy`). */
    noWanted: true,
    twoGunChance: 0.05,
    blurb: 'One sector, no boss. Deliver, keep your head down, come home.',
  },
  patrol: {
    id: 'patrol',
    label: 'Border Patrol',
    sectors: 2,
    boss: 'carrier',                   // update258: Rakh's carrier, the easy one
    ccBonus: 60,
    blurb: 'Two sectors, then break a warlord’s carrier. Short and survivable.',
  },
  mothership: {
    id: 'mothership',
    label: 'Strike on Apophis',
    sectors: 3,
    boss: 'station',
    ccBonus: 150,
    blurb: 'Three sectors ending at Apophis herself. The long contract.',
  },

  /* ── TWO CONTRACTS AT THE EDGES OF KARMA (update71) ──────────
   *
   * The player's call, and the right one (VARIANT A): the three jobs
   * above are a DIFFICULTY LADDER — one, two and three sectors — not a
   * menu of flavours. Putting a karma gate on any of them would take
   * the game away from a commander instead of giving him a choice. So
   * nothing above ever closes, and these two open.
   *
   * They are deliberately the same length as Border Patrol, because
   * the thing being chosen here is WHAT KIND OF WORK you take, not how
   * long you are out. One pays badly and pays you in your name; the
   * other pays well and costs it.
   *
   * The thresholds are `Chips.wallColumn` — the five karma bands the
   * CPU board already runs on. No new numbers: the wall a commander
   * can see on his own board is the same line the yard reads.
   */
  relief: {
    id: 'relief',
    label: 'Relief Run',
    sectors: 2,
    boss: null,
    difficulty: 'easy',
    ccBonus: 20,                 // they have almost nothing to give
    karmaGate: 'high',
    /* PAID IN THE ONLY CURRENCY THEY HAVE. `RESCUE_AT_COST` is the
       existing figure for "saving people at the expense of the run" —
       which is precisely what this contract is. */
    karmaPay: 'RESCUE_AT_COST',
    chipReward: true,            // and whatever was left in their lab
    blurb: 'A moon with no yard and no money. Two sectors, no boss, '
         + 'and they can only thank you.',
  },
  runners: {
    id: 'runners',
    label: 'No Questions Asked',
    sectors: 2,
    boss: 'carrier',               // update258
    ccBonus: 160,                // this is why anybody takes it
    karmaGate: 'low',
    /* WHAT IT COSTS. `ROBBERY` is the table's entry for taking from
       people who cannot stop you, and that is who is at the other end
       of this cargo. Charged on COMPLETION, like the CC: signing is
       not the deed, delivering is. */
    karmaPay: 'ROBBERY',
    blurb: 'Sealed crates, a fixed course and a warlord\'s escort at the '
         + 'end of it. Nobody asks what is in them.',
  },
};

/**
 * WHY A CONTRACT IS NOT ON THE BOARD TODAY (update71).
 *
 * Returns null when it is open, or the sentence to put on screen.
 * A job that is simply missing reads as a bug — the closed dock of
 * update61 taught that lesson already, and this is the same rule:
 * what is refused says so, in words, where the player is looking.
 */
/* ONE LENGTH AT A TIME (update253, jj 22.11: „dopóki nie skończymy 1 sektora, 2 sektor zamknięty, tak samo 3 —
   dopiero jak zrobimy 1, otwiera się 2, a jak 2 zrobimy, otwiera się 3"): a contract of n sectors waits for a finished
   contract of n − 1. `Save` keeps the longest finished (`stats.bestSectors`). */
const SECTOR_GATE = { on: true };
function sectorsCleared() {
  try {
    const st = (typeof Save !== 'undefined' && Save.getRaw?.()?.stats) || {};
    return st.bestSectors ?? ((st.victories ?? 0) > 0 ? 1 : 0);     // a save from before: a won contract counts as one sector
  } catch (e) { return 0; }
}
/* MARCUS FIRST (update381, jj 23.12: „ten tutorial … coś tu jest nie tak”): a new game with the tutorial on could take
   COURIER RUN before chapter 1 and never see the drill nor the two school fights. Every contract waits for FIRST RUN. */
const FIRST_RUN = { on: true };
function firstRunWaits() {
  if (!FIRST_RUN.on) return false;
  try {
    return typeof Story !== 'undefined' && Story.next?.()?.id === 'ch1' && !Story.isDone('ch1')
        && typeof ModuleTips !== 'undefined' && ModuleTips.active();
  } catch (e) { return false; }
}
function missionRefusal(m, karma = null, story = null) {
  if (m && !story && firstRunWaits()) return 'Locked — fly CHAPTER 1 · FIRST RUN first: Marcus shows you the ship.';
  /* TWO SECTORS AND MORE WAIT FOR THEIR CHAPTER (update301, js/story.js 'long'): a new game flies one-sector
     contracts until ACT I · CHAPTER 7 (BORDER PATROL) — except the chapter itself, on its own contract (`story`). */
  if (m && (m.sectors ?? 1) > 1 && typeof Story !== 'undefined' && !Story.on('long')) {
    const ch = story ? Story.chapterById(story) : null;
    if (!(ch && ch.mission === m.id && ch.teaches?.includes('long') && !Story.isDone(ch.id)))
      return `Locked — two sectors and more come with ${Story.kick?.(Story.teacher('long')) ?? 'ACT I · CHAPTER 7'}.`;   // by its number (update315)
  }
  if (m && SECTOR_GATE.on && (m.sectors ?? 1) > sectorsCleared() + 1) {
    const need = (m.sectors ?? 1) - 1;
    return `Locked — finish a ${need}-sector contract first.`;
  }
  if (!m || !m.karmaGate) return null;
  const k = (karma != null) ? karma
    : ((typeof Commander !== 'undefined' && Commander.karmaNow)
        ? Commander.karmaNow() : 50);
  const col = (typeof Chips !== 'undefined' && Chips.wallColumn)
    ? Chips.wallColumn(k) : 3;
  if (m.karmaGate === 'high' && col < 4) {
    return 'They will not hand their people to a commander with your name.';
  }
  if (m.karmaGate === 'low' && col > 2) {
    return 'Nobody offers this to a commander with a clean record.';
  }
  return null;
}

const Base = (() => {

  // ── Tunables ────────────────────────────────────────────
  const START_WAREHOUSE_CAP = 20;   // per resource (He2 AND missiles)
  const START_BARRACKS_CAP  = 5;
  const START_SHIP_SLOTS    = 2;

  const WAREHOUSE_STEP = 10;        // +units per upgrade (legacy, see below)
  const BARRACKS_STEP  = 2;         // +bunks per upgrade

  /* ── ONE WAREHOUSE ────────────────────────────────────────
     There used to be THREE stores in the base and the player could see
     the seams: two integer counters (`warehouse.fuel`, `warehouse.missiles`),
     a flat array of spare guns (`armoury`), and a CargoGrid for everything
     else (`stash`). Same shelf in fiction, three different sets of rules
     in code — and every one of them needed its own reconciliation with a
     packed hold, which is where the duplication bugs kept coming from.

     Now there is ONE grid. He2 rides in canisters, warheads in racks,
     spare guns in crates, and medkits are just medkits — all of them real
     items on real cells, in the same store the ship packs out of. An item
     is in exactly ONE place at any moment: on the shelf, or in the hold.
     That invariant is what makes duplication impossible rather than
     merely unlikely. */
  /* THE SHELF GROWS UP, NOT ALONG (update220, jj: "upgrade jak robię nie dodaje nowego miejsca … ustaw w poziomie
     max kwadratów, ile zmieścisz, a upgrade będzie szafka w górę — pozioma dodatkowa 1 co lev"): as many bays
     as the hall holds beside her hold, six levels, one more level each upgrade, up to the ceiling. (The bay
     added each level before update220 was drawn past the DELIVERIES door — out of view.) */
  const WAREHOUSE_COLS = 10;        // every level
  const WAREHOUSE_ROWS = 6;         // at level 0
  const WAREHOUSE_ROWS_MAX = 10;    // the hall's ceiling
  const PRICE = {
    fuel: 8,                        // CC per He2
    missile: 5,                     // CC per missile
    scan: 35,                       // CC per Survey Probe (55 → 35, update42)
    /* CC per MEAL (update47). Deliberately cheap: rations are not a
       resource to manage, they are the thing you forget to buy once
       and never forget again. */
    food: 3,
    /* CC for a cat out of the station's pens (update47). It used to be
       that the ONLY way to get one was to roll the stowaway event on
       the map, which made the animal impossible to plan around and a
       nuisance to test. The map cat is still free — this one you pay
       for, and it is dearer than a hand because it keeps working when
       the hand is bleeding on the floor. */
    cat: 60,
    recruit: 45,                    // CC for a fresh hand
    /* THE PROMOTION PRICE IS A CURVE, NOT A NUMBER (update52) —
       80 * 1.20^rank, see commanderPrice() in commander.js. What is
       left here is the FLOOR (a Recruit), so an old call site that
       reads PRICE.promotion still gets a truthful minimum rather than
       a lie. Ask Commander.priceFor(rec) for what a man actually costs. */
    promotion: 80,                  // CC — a Recruit; a Master Lord is ~6360
    warehouse: (lvl) => 120 + lvl * 90,
    /* THE COMMANDER'S MESS (update43). Level 0 means it has not been
       built; each level is one more berth for a commander. Flat figures,
       not a formula, because there are only four of them and the
       player is meant to read the whole ladder off one card. */
    mess:      [250, 400, 600],     // levels II, III, IV — I is free
    pets:      (lvl) => 200 + lvl * 200,
    barracks:  (lvl) => 150 + lvl * 120,
    slot:      (lvl) => 400 + lvl * 300,
  };

  function _default() {
    return {
      // LEGACY, kept only so an old save can be migrated on load. Nothing
      // reads these any more — see _migrateStores().
      warehouse: { fuel: 0, missiles: 0 },
      armoury: [],
      stash: null,

      warehouseLvl: 0,
      barracks: [],           // serialised CrewMember data
      barracksLvl: 0,
      ships: [{ key: 'scout', data: null }],   // data null = factory fresh
      slotsLvl: 0,
      lastMission: 'courier',   // update104: the first contract is the default
      // THE MESS (update43). lvl 0 = not built yet. `commanders` holds
      // serialised commander records — see commander.js. A commander out on a
      // contract STAYS in this list, flagged `away`, because the berth
      // is his whether he is home or not.
      // The mess is a BUILDING like the barracks and the hangar: it is
      // simply there, at level 1, with one berth (update44). It used to
      // start unbuilt with its own BUILD button on its own tab, which
      // made it the only structure in the base that worked differently
      // from every other structure in the base.
      messLvl: 1,
      commanders: [],
      starterCaptain: false,  // update278: a new game's first commander is still to come (an older save: true)
      petsLvl: 0,             // extra pens beyond the two you start with
      pets: [],               // serialised animals — filled in update45
      // THE warehouse: one serialised CargoGrid holding everything.
      store: null,            // filled by _migrateStores() on first read
      // What the player has already packed for the next launch. Persisted
      // so that packing the hold and then closing the game cannot make
      // those items evaporate — they left the shelf, they must be SOMEWHERE.
      packedHold: null,
      /* THE LUNAR CLOCK (update294): days since the start of this lunar day, 0…28 — fourteen of sun, fourteen of
         night (the book: „jeden księżycowy dzień trwał prawie czternaście ziemskich dób, po nim równie długa noc").
         A new game starts on the TENTH day, as Księga II does. */
      lunarDay: 9,            // = LUNAR.START (below; a literal here — _default() may run before that line)
      /* WHAT MEI SAID (update294): her last line { text, kind, seen } — shown once over the mess when the base
         opens, then on the mess's tip. */
      mei: null,
      /* WHAT HAROLD SAID (update295): his count at the last landing { text, kind } — THE GATE's keeper says it. */
      harold: null,
      /* THE CHRONICLE (update296): the pages found { id, from, day } in the order found, and those not read yet. */
      chronicle: { got: [], unread: [] },
      /* A WORD WITH MEI (update296 — her rumours moved from every port's bar to her café): what she said when
         last asked, and on which lunar day — once a visit home (the day is the visit: a contract always moves it). */
      meiAsk: null,
      /* THE CHAPTERS OF ACT I (update297, js/story.js): { done: [ids], fresh } — null in a save from before them. */
      story: null,
    };
  }

  /* ══ THE LUNAR CLOCK (update294, jj 3.12: „zróbmy b fabułę" — the plan's point 4) ══════════════════════
   * Central Dome keeps the Moon's own day: DAY 1…14 under the Sun, NIGHT 1…14 after it. A jump costs a quarter
   * of a day; the trip home from a contract, one. The home base is dark at night (TownView), the HUD says which
   * day it is, and Mei notices. One number in the save (`lunarDay`), everything else read off it. */
  const LUNAR = { HALF: 14, CYCLE: 28, START: 9, JUMP: 0.25, HOME: 1 };
  /** Where in the lunar day we are: { night, n (1…14), toNight / toDay (whole days left after today), t (0…28) }. */
  function clock() {
    const raw = Number(get().lunarDay);
    const t = (((Number.isFinite(raw) ? raw : LUNAR.START) % LUNAR.CYCLE) + LUNAR.CYCLE) % LUNAR.CYCLE;
    const night = t >= LUNAR.HALF;
    const n = Math.min(LUNAR.HALF, Math.floor(night ? t - LUNAR.HALF : t) + 1);
    return { t, night, n, toNight: night ? null : LUNAR.HALF - n, toDay: night ? LUNAR.HALF - n : null,
             label: `${night ? 'NIGHT' : 'DAY'} ${n}` };
  }
  /** Time passes: `days` of it (a jump, the trip home). */
  function advanceClock(days) {
    const d = Number(days);
    if (!Number.isFinite(d) || d <= 0) return clock();
    const b = get();
    b.lunarDay = ((Number(b.lunarDay) || 0) + d) % LUNAR.CYCLE;
    Save.save?.();
    return clock();
  }
  /** How dark the base is, 0 (noon) … 1 (night): the first and the last day are the half-light of dawn and dusk. */
  function nightLevel() {
    const { t, night } = clock();
    if (night) {
      const into = t - LUNAR.HALF, left = LUNAR.CYCLE - t;
      return Math.min(1, 0.55 + 0.45 * Math.min(1, into, left));
    }
    const edge = Math.min(t, LUNAR.HALF - t);          // days from sunrise or sunset
    return edge >= 1 ? 0 : 0.45 * (1 - edge);
  }
  /** Where the Sun stands: 0 (rising, the left) … 1 (setting, the right), or null at night. */
  function sunPath() {
    const { t, night } = clock();
    return night ? null : t / LUNAR.HALF;
  }

  /** Mei's last line, or null. */
  function meiSaid() { return get().mei ?? null; }
  /** She says something new (a { text, kind } from Lore.meiLine): shown once over the mess. */
  function setMei(line) {
    if (!line?.text) return null;
    get().mei = { text: String(line.text), kind: line.kind ?? 'any', seen: false };
    Save.save?.();
    return get().mei;
  }
  /** Harold's last word at the checkpoint (update295), or null. */
  function haroldSaid() { return get().harold ?? null; }
  function setHarold(line) {
    if (!line?.text) return null;
    get().harold = { text: String(line.text), kind: line.kind ?? 'allback' };
    Save.save?.();
    return get().harold;
  }
  /** The line has been seen over the mess; from now on it is in the mess's tip only. */
  function meiSeen() {
    const m = get().mei;
    if (!m || m.seen) return false;
    m.seen = true;
    Save.save?.();
    return true;
  }

  /* ══ THE CHRONICLE (update296) ══════════════════════════════════════════════════════════════════════
     The pages live in the base save — what the moon was is the player's to know, not one commander's. */
  function chronicle() {
    const b = get();
    if (!b.chronicle || !Array.isArray(b.chronicle.got)) b.chronicle = { got: [], unread: [] };
    if (!Array.isArray(b.chronicle.unread)) b.chronicle.unread = [];
    return b.chronicle;
  }
  function chronicleIds() { return chronicle().got.map(g => g.id); }
  /** A page found: kept (once), and unread until it is opened. Returns the entry, or null if it was known. */
  function notePage(id, from = null) {
    if (!id) return null;
    const c = chronicle();
    if (c.got.some(g => g.id === id)) return null;
    const e = { id: String(id), from: from ?? null, day: Math.floor(get().lunarDay ?? 0) };
    c.got.push(e);
    c.unread.push(e.id);
    Save.save?.();
    return e;
  }
  /** It has been opened. True when it was unread. */
  function readPage(id) {
    const c = chronicle(), i = c.unread.indexOf(id);
    if (i < 0) return false;
    c.unread.splice(i, 1);
    Save.save?.();
    return true;
  }
  function unreadPages() { return [...chronicle().unread]; }

  /* ══ A WORD WITH MEI (update296, jj 3.12 18:23: „Mei tylko w bazę Central Dome") ═══════════════════════
     The rumour she sold at every port's bar (update184) is hers again, in the Moon Dust Café: once a visit
     home, MEI_PRICE CC from the base's purse. A page for the Chronicle now and then (CHRONICLE_DROP.mei); else
     a record off her shelf (Chips.RECORD_DROP.mei, or when there is nothing left to tell) onto the SUPPLY shelf;
     else the recipe of a record nobody at the commanders' table carries or has heard of — told to all of them. */
  const MEI_PRICE = 60;
  function meiAsked() { const a = get().meiAsk; return !!(a && a.day === get().lunarDay); }
  /** Why she will not talk now (a short reason), or null. */
  function meiAskBlock() {
    if (meiAsked()) return 'ASKED THIS VISIT';
    if (cc() < MEI_PRICE) return `NEED ${MEI_PRICE - cc()} MORE CC`;
    return null;
  }
  function askMei(rnd = Math.random) {
    const why = meiAskBlock();
    if (why) return { ok: false, message: why };
    const L = (typeof Lore !== 'undefined') ? Lore : null;
    const caps = commanders().filter(c => !c.away);
    const owned = new Set(), known = new Set();
    caps.forEach(c => {
      try { (typeof Chips !== 'undefined' ? Chips.recordsOwned(c) : []).forEach(k => { owned.add(k); known.add(k); }); } catch (e) { /* */ }
      (Array.isArray(c.heard) ? c.heard : []).forEach(k => known.add(k));
    });
    const defs = (typeof RECORD_DEFS !== 'undefined') ? RECORD_DEFS : {};
    const unheard = Object.keys(defs).filter(k => !known.has(k));
    const page = L ? L.nextPage(chronicleIds()) : null;
    /* NO RECORDS BEFORE THEIR CHAPTER (update301, 'records'): a page if she has one, else nothing — and nothing paid */
    const recs = typeof Story === 'undefined' || Story.on('records');
    if (!recs && !page) return { ok: false, message: 'She has nothing for you yet — come back after another contract.' };
    let out = null;
    if (page && (!recs || rnd() < (L.CHRONICLE_DROP?.mei ?? 0))) {
      notePage(page.id, 'mei');
      out = { kind: 'page', key: page.id, said: L.MEI_ASK.page };
    } else if (!caps.length || !unheard.length || rnd() < ((typeof Chips !== 'undefined' ? Chips.RECORD_DROP?.mei : null) ?? 0.3)) {
      if (typeof Chips === 'undefined' || !Chips.rollRecord) return { ok: false, message: 'She has nothing for you today.' };
      const key = Chips.rollRecord([...owned]);
      const g = warehouseGrid();
      if (!g || !g.add(key)) return { ok: false, message: 'SUPPLY is full — make room on the shelf first.' };
      commitWarehouse(g);
      const label = (typeof CARGO_ITEMS !== 'undefined' ? CARGO_ITEMS[key]?.label : null) ?? key;
      out = { kind: 'record', key, said: (L?.MEI_ASK.record ?? '{label}').replace('{label}', label) };
    } else {
      const key = unheard[Math.floor(rnd() * unheard.length) % unheard.length];
      const def = defs[key], K = (typeof RECORD_KINDS !== 'undefined') ? RECORD_KINDS[def.kind] : null;
      caps.forEach(c => { c.heard = [...(Array.isArray(c.heard) ? c.heard : []), key]; saveCommander(c); });
      out = { kind: 'recipe', key, said: (L?.MEI_ASK.recipe ?? '{label}').replace('{kind}', String(K?.label ?? 'record').toLowerCase())
                                         .replace('{label}', def.label).replace('{recipe}', def.recipe) };
    }
    spend(MEI_PRICE);
    get().meiAsk = { day: get().lunarDay, ...out };
    _commit();
    return { ok: true, ...out };
  }

  /** A brand-new base is not empty — you start with fuel, warheads and
   *  something to eat. The rations are there so a first-time player
   *  meets the hunger meter with the answer already on his shelf,
   *  rather than watching his gunner starve while he works out where
   *  food comes from. */
  const BASE_START_HE2 = 14;     // He2 cells on the shelf of a new base (×10 L) — update233, was 8
  function _seedStore(g) {
    if (!g) return g;
    /* 14, NOT 8 (update233, przegląd dema 2: „He2 na pierwszy kontrakt: 80 L = 8 skoków, a sektor 1 to ~7
       skoków + AUTO-DOCK przy wraku + wyciek… skończyło się na 0 L przy ostatniej walce"): 140 L. */
    g.addStack('he2_med', BASE_START_HE2);
    if (g.addGas) g.addGas('air', 700);   // and air to breathe: the tanks are filled by hand now (update201)
    g.addStack('missile_rack', 4);
    g.addFood ? g.addFood('ration_pack', 10) : g.addStack('ration_pack', 10);   // in fridges (update272): 8 + 2
    return g;
  }

  /* ONE HELIUM WEAPON A MAN, TO START (update181, jj 30.10: "dodaj na
     start gry po 1 przedmiocie dla załogantów w odmianie helium").
     A knife, a pistol and a rifle — Helium — on the shelf, once per
     save: a new game and an old one alike (`heliumGift` remembers). If
     the shelf is full, what does not fit waits for the next start.
     Given when the GAME starts (Game.init), not on every read of the
     base — a base read is everywhere, and a shelf that fills itself
     behind the player's back would be a bug in waiting. */
  const HELIUM_GIFT = ['laser_knife', 'plasma_pistol', 'laser_rifle'];
  function _heliumGift(b) {
    if (!b || b.heliumGift === true || typeof CargoGrid === 'undefined' || typeof CrewArms === 'undefined' || !b.store) return;
    const g = CargoGrid.deserialise(b.store);
    const given = Array.isArray(b.heliumGift) ? b.heliumGift : [];
    for (const k of HELIUM_GIFT) {
      if (given.includes(k)) continue;
      const it = new CargoItem(CrewArms.crateKey(k, 'helium'));
      if (g.autoPlace(it)) given.push(k);
    }
    b.store = g.serialise();
    b.heliumGift = given.length === HELIUM_GIFT.length ? true : given;
  }
  /* A CAPTAIN TO START WITH (update278, jj 30.11: „dodaj na początek rozgrywki losowego kapitana z jedną losową
     specjalnością"). A new game's mess is not empty: one commander, of a corporation picked at random, a specialist in
     one trade picked at random (that skill at 3/3 — rank 3, three points to spend) — and he flies the first contract,
     as the only one in the mess. Once per save (`starterCaptain`); an older save is left as it is. */
  /** Why the mess promotes nobody yet in a new game (update310). */
  /* the act he comes with (update313: Act II's, Story.captainAct) */
  const _chairHeld = () => `Not yet — your first captain comes with the end of ACT ${(typeof Story !== 'undefined' && Story.captainAct?.()?.roman) || 'II'}.`;
  /* YOUR HOUSE (update327, jj 12.12 23:26: „zróbmy wybór korporacji — wtedy możesz wziąć tylko kapitana z danej korporacji…
     statki z kapitanem tej samej korporacji: nie będzie walk, jak będzie takie spotkanie, będzie można pohandlować").
     One of CORP_KEYS, in the base save; picked before the base first opens (game.js `_openCorpPick`). Null in a save
     from before: nothing is held back until it is picked. */
  function corp() { const k = get()?.corp; return (typeof CORP_KEYS !== 'undefined' && CORP_KEYS.includes(k)) ? k : null; }
  function setCorp(key) {
    if (typeof CORP_KEYS === 'undefined' || !CORP_KEYS.includes(key)) return false;
    const b = get();
    b.corp = key;
    /* THE HOUSE'S OWN FIRST HULL (update329): a game that has flown nothing yet swaps its free hull for its house's */
    if (b.ships.length === 1 && _untouchedStarter(b.ships[0]) && HOUSE_YARDS[key] && b.ships[0].key !== HOUSE_YARDS[key].start) {
      b.ships[0] = starterEntry(key);
    }
    /* …AND HER TANKS FULL FOR THE FIRST FLIGHT (update333, jj 15.12: „na początku gry zrób załadowane statki O2 i H2 na
       pierwszy start do pełna”): once per game, the free hull that has flown nothing goes out to the pad brimmed */
    if (b.ships.length === 1 && _untouchedStarter(b.ships[0]) && !b.starterBrimmed) {
      b.ships[0] = _brimmed(b.ships[0]);
      b.starterBrimmed = true;
    }
    _commit(); return true;
  }
  /** A hangar entry with both tanks to the brim (update333) — the first hull's, at the start of a game. */
  function _brimmed(entry) {
    const sh = _tanked(entry);
    if (!sh) return entry;
    for (const kind of ['he2', 'air']) Tanks.add(sh, kind, Math.floor(Tanks.space(sh, kind) + 1e-9));
    return { ...entry, data: sh.serialise(), starter: true };
  }
  /** The free hull a game starts with, never flown: the old untouched Bastet, or a house starter we made — and no chapter flown, nothing in the air. */
  function _untouchedStarter(e) {
    if (!e) return false;
    const fresh = (e.key === 'scout' && e.data == null) || e.starter === true;
    const flown = (get().story?.done?.length ?? 0) > 0;
    let inAir = false;
    try { inAir = typeof Save !== 'undefined' && !!Save.hasShipInFlight?.(); } catch (e2) { inAir = false; }
    return fresh && !flown && !inAir;
  }
  /** A house's starter, as a hangar entry: its small hull with the shield bay emptied (STARTER_STRIP). */
  function starterEntry(house) {
    const key = HOUSE_YARDS[house]?.start ?? 'scout';
    if (key === 'scout') return { key, data: null };
    try {
      const sh = new Ship(key, true, 0, 0);
      STARTER_STRIP.forEach(t => sh.stripModule?.(t));
      return { key, data: sh.serialise(), starter: true };
    } catch (e) { console.warn('[Base] starter hull:', e); return { key: 'scout', data: null }; }
  }
  /** Why this one cannot take (or keep flying in) your chair, or null. */
  function chairRefusal(rec) {
    const k = corp();
    if (!k || !rec || rec.race === k) return null;
    const name = (typeof CORP_DEFS !== 'undefined' && CORP_DEFS[k]?.label) || k;
    const his = (typeof CORP_DEFS !== 'undefined' && CORP_DEFS[rec.race]?.label) || rec.race;
    return `Only a ${name} hand can sit in your chair — ${rec.name ?? 'this one'} is ${his}.`;
  }
  function giveStarterCaptain(rnd = Math.random) {
    const b = get();
    if (b.starterCaptain !== false || typeof Commander === 'undefined' || typeof CrewMember === 'undefined') return null;
    /* A NEW GAME WAITS FOR HIM (update310): he is the act's pay now (Story.payAct), not the start's gift */
    if (typeof Story !== 'undefined' && Story.captainHeld?.()) return null;
    if ((b.commanders ?? []).length || messCap() <= 0) { b.starterCaptain = true; _commit(); return null; }
    const keys = Object.keys(SKILL_DEFS), spec = keys[Math.floor(rnd() * keys.length) % keys.length];
    const races = (typeof CORP_KEYS !== 'undefined' && CORP_KEYS.length) ? CORP_KEYS : ['terra'];
    const race = corp() ?? races[Math.floor(rnd() * races.length) % races.length];      // of your house (update327)
    const man = new CrewMember({ isPlayer: true, race, name: pickUniqueName(CREW_NAMES, [...takenNames(), ...CrewMember.namesInPlay()]),
                                 skills: { [spec]: { level: MAX_SKILL_LEVEL, xp: 0 } } });
    const cap = Commander.fromCrew(man.serialise());
    /* HIS POINTS ALREADY SPENT (update284, jj 1.12: „rozdaj losowo"): he came with his three points owed, and until the
       player found them in the MESS the Book read „INT 0 reads up to Lv —". They go out at random now, one by one through
       the same door the player uses (spendPoint), bounded by his level; his knowledge pool starts full. */
    const attrs = Commander.ATTRS ?? ['knowledge', 'intelligence', 'leadership', 'endurance'];
    for (let i = 0; i < 20 && Commander.pointsOwed(cap) > 0; i++) {
      Commander.spendPoint(cap, attrs[Math.floor(rnd() * attrs.length) % attrs.length]);
    }
    cap.knowledge = Commander.knowledgeMax(cap);
    cap.starter = true;
    (b.commanders = b.commanders ?? []).push(cap);
    b.starterCaptain = true;
    _commit();
    return cap;
  }

  /** The start-of-game gift (update181), on the live base. Returns how many went on the shelf. */
  /* ══ THE CRATES (update352, jj 16.12 15:33: „kontenery, co mamy już w grze do lootowania, będą też jako skrzynki do
     otwierania z nagrodami, coś w stylu World of Warships; skrzynki dostajemy za akty pojedyncze, jak i za dokończenie
     aktów") ══════════════════════════════════════════════════════════════════════════════════════════════════════════
     Every chapter flown home leaves a crate in the yard, under the crane — sealed in the colours of the house whose
     ground it was; the act's last chapter leaves a big one besides. Opened at the base (the town's yard): CC, stock for
     the shelf, now and then a gun — always one in an act's. Each chapter and act gives its crate once (`crateFrom`). */
  const CRATE_TIERS = {
    chapter: { label: 'CHAPTER CRATE', cc: [40, 90],   stock: 2, gun: 0.15 },
    act:     { label: 'ACT CRATE',     cc: [200, 320], stock: 4, gun: 1 },
  };
  /* what can be in one: the shop's kinds (STOCK_KEY), in the units Base.store takes, and what the card says */
  const CRATE_STOCK = [
    { kind: 'fuel', n: 10, label: (k) => `${k * 10} L He2` },
    { kind: 'air', n: 200, label: (k) => `${k} L of air` },
    { kind: 'missiles', n: 3, label: (k) => `${k} missile${k === 1 ? '' : 's'}` },
    { kind: 'food', n: 4, label: (k) => `${k} ration${k === 1 ? '' : 's'}` },
    { kind: 'scan', n: 1, label: (k) => `${k} survey probe${k === 1 ? '' : 's'}` },
  ];
  function crates() { return [...(get().crates ?? [])]; }
  /** The house a chapter's (or an act's) ground belonged to — its crate's colours. */
  function _crateHouse(tier, from) {
    try {
      if (typeof Moon === 'undefined') return 'terra';
      const s = tier === 'act' ? Moon.sectorOfAct(from) : Moon.territories().find(t => t.chapters.includes(from))?.sector;
      return (s && Moon.houseOfRole(s.role)) || Moon.houses().enemyA || 'terra';
    } catch (e) { return 'terra'; }
  }
  /** A crate into the yard for a chapter (`from` its id) or an act (`from` its number) — once each. */
  function awardCrate(tier, from, house = null) {
    if (!CRATE_TIERS[tier]) return null;
    const b = get(), key = `${tier}:${from}`;
    b.crates = b.crates ?? []; b.crateFrom = b.crateFrom ?? [];
    if (b.crateFrom.includes(key)) return null;
    b.crateFrom.push(key);
    const c = { id: `crate_${b.crateFrom.length}_${String(from)}`, tier, from, house: house ?? _crateHouse(tier, from) };
    b.crates.push(c);
    Save.save?.();
    return c;
  }
  /** Open one: what was in it, all of it put away (the shelf, the rack, the purse) — a full shelf says so.
   *  WHAT DOES NOT FIT STAYS IN IT (update390, jj: „przedmioty znikają z nagród ze skrzyń"): the card said „left in the
   *  crate" while the crate was gone, and a gun with no room was shown as taken and was nowhere. Now the crate keeps the
   *  rest (`left`) and stands in the yard until there is room; opened again it gives only that. */
  function openCrate(id) {
    const b = get(), i = (b.crates ?? []).findIndex(c => c.id === id);
    if (i < 0) return null;
    const c = b.crates[i], T = CRATE_TIERS[c.tier], got = [], left = [];
    const goods = [];                                     // what is in it: rolled when it is first opened, then what stayed
    if (c.left) goods.push(...c.left);
    else {
      const cc = Utils.randInt(T.cc[0], T.cc[1]);
      earn(cc); got.push({ kind: 'cc', n: cc, label: `${cc} CC` });
      const pool = CRATE_STOCK.slice();
      for (let k = 0; k < T.stock && pool.length; k++) { const s = pool.splice(Utils.randInt(0, pool.length - 1), 1)[0]; goods.push({ kind: s.kind, n: s.n }); }
      if (Math.random() < T.gun && typeof randomWeaponDrop === 'function') {
        const sector = (typeof Story !== 'undefined' && Story.next?.()) ? (Story.actOf?.(Story.next())?.n ?? 1) : 1;
        const wk = randomWeaponDrop(Math.max(1, sector));
        if (wk) goods.push({ gun: wk });
      }
    }
    goods.forEach(q => {
      if (q.gun) {
        const D = typeof WEAPON_DEFS !== 'undefined' ? WEAPON_DEFS[q.gun] : null, label = D?.label ?? D?.name ?? q.gun;
        if (storeWeapon(q.gun)) got.push({ kind: 'gun', key: q.gun, label });
        else { left.push(q); got.push({ kind: 'lost', key: q.gun, n: 0, label: `${label} — no room on the shelf` }); }
        return;
      }
      const s = CRATE_STOCK.find(e => e.kind === q.kind), put = s ? store(q.kind, q.n) : 0;
      if (!s) return;
      if (put < q.n) left.push({ kind: q.kind, n: q.n - put });
      got.push(put > 0 ? { kind: 'stock', key: q.kind, n: put, label: s.label(put), ...(put < q.n ? { rest: q.n - put } : {}) }
                       : { kind: 'lost', key: q.kind, n: 0, label: `${s.label(q.n)} — no room on the shelf` });
    });
    if (left.length) c.left = left; else b.crates.splice(i, 1);
    Save.save?.();
    return { crate: c, tier: T, got };
  }

  function giveHeliumGift() {
    const b = get(), before = Array.isArray(b.heliumGift) ? b.heliumGift.length : b.heliumGift === true ? 3 : 0;
    _heliumGift(b);
    _commit();
    const after = Array.isArray(b.heliumGift) ? b.heliumGift.length : b.heliumGift === true ? 3 : 0;
    return after - before;
  }

  /* TWO RECORDS TO START WITH (update182). The places records come from
     (Mei, wrecks, the boss, the research station) are update184; until
     then a captain finds one papyrus and one seal on the shelf, once per
     save, the way the Helium came — enough to try FINISH HER! both ways.
     The commander mounts them at base like a tablet. */
  const RECORD_GIFT = ['meltdown', 'open_hand'];
  function giveRecordGift() {
    const b = get();
    if (!b || b.recordGift === true || typeof CargoGrid === 'undefined' || typeof RECORD_DEFS === 'undefined' || !b.store) return 0;
    if (typeof Story !== 'undefined' && !Story.on('records')) return 0;   // with the captain, in a new game (update310)
    const g = CargoGrid.deserialise(b.store);
    const given = Array.isArray(b.recordGift) ? b.recordGift : [];
    let n = 0;
    for (const k of RECORD_GIFT) {
      if (given.includes(k)) continue;
      if (g.autoPlace(new CargoItem(recordItemKey(k)))) { given.push(k); n++; }
    }
    b.store = g.serialise();
    b.recordGift = given.length === RECORD_GIFT.length ? true : given;
    _commit();
    return n;
  }

  /**
   * Fold the three old stores into the one grid, once, in place.
   *
   * Runs on every read but does real work only while `store` is null, so
   * an old save is converted exactly once and a new one is just seeded.
   */
  function _migrateStores(b) {
    if (b.store || typeof CargoGrid === 'undefined') return;
    const g = new CargoGrid(WAREHOUSE_COLS, Math.min(WAREHOUSE_ROWS_MAX, WAREHOUSE_ROWS + (b.warehouseLvl ?? 0)));

    // Anything the old shelf was holding comes across first — it is the
    // only one of the three that had a shape, so it deserves its cells.
    if (b.stash && Array.isArray(b.stash.items) && b.stash.items.length) {
      CargoGrid.deserialise(b.stash).items.forEach(it => g.autoPlace(it));
    }
    const hadOld = !!(b.warehouse?.fuel || b.warehouse?.missiles || (b.armoury ?? []).length
                      || (b.stash && (b.stash.items ?? []).length));
    g.addStack('he2_med', b.warehouse?.fuel ?? 0);
    g.addStack('missile_rack', b.warehouse?.missiles ?? 0);
    (b.armoury ?? []).forEach(k => {
      const crate = (typeof cargoCrateForWeapon === 'function')
        ? cargoCrateForWeapon(k) : 'gun_crate';
      g.add(crate, k);
    });
    if (!hadOld) _seedStore(g);

    b.store = g.serialise();
    b.warehouse = { fuel: 0, missiles: 0 };
    b.armoury = [];
    b.stash = null;
  }

  /** The base lives inside the normal save blob. */
  function get() {
    const d = Save.getRaw ? Save.getRaw() : null;
    if (!d) return _default();
    if (!d.base) { d.base = _default(); Save.save(); }
    // Forward-compat: fill in anything a newer version added
    const def = _default();
    Object.keys(def).forEach(k => {
      if (d.base[k] === undefined) d.base[k] = k === 'starterCaptain' ? true : def[k];   // an old save had its start already
    });
    _migrateStores(d.base);
    /* THE CHAIR HAS A NEW NAME (update52). "Captain" is now a RANK a
       crewman can hold, so the man who commands the ship is the SHIP
       COMMANDER and the field is `commanders`. Move an older save's
       list across once and delete the old key — leaving both would be
       two registers for one mess, which is the bug this project keeps
       having. */
    /* PICKS BECOME POINTS (update98). Every commander in the mess goes
       through the one migration in commander.js — idempotent, so doing
       it on every read costs nothing and no screen ever meets an old
       record. */
    if (typeof Commander !== 'undefined' && Commander.migrate) {
      (d.base.commanders ?? []).forEach(c => Commander.migrate(c));
    }
    if (Array.isArray(d.base.captains)) {
      if (!(d.base.commanders ?? []).length) d.base.commanders = d.base.captains;
      delete d.base.captains;
      Save.save();
    }
    /* An update43 save has messLvl 0 because the mess had to be bought.
       It is a free building now, so nobody should have to pay 150 CC
       for something the next new game gets for nothing. */
    if (!(d.base.messLvl >= 1)) d.base.messLvl = 1;
    /* GIVE BACK WHAT WAS PAID FOR A DELETED UPGRADE (update46).
       CARGO RETROFIT cost 100 + lvl*110; a save that bought it gets the
       CC back ONCE and the field is cleared, so this can never run
       twice. Nobody should be out of pocket for something we removed. */
    if (d.base.holdLvl > 0) {
      let back = 0;
      for (let i = 0; i < d.base.holdLvl; i++) back += 100 + i * 110;
      d.base.holdRefunded = back;
      delete d.base.holdLvl;
      Save.addScrapBank(back);
      Save.save();
    }
    return d.base;
  }

  function _commit() { Save.save(); }

  // ── Capacities ──────────────────────────────────────────
  /** Cells on the shelf — the only capacity that means anything now. */
  function warehouseCap() { return storeCols() * storeRows(); }
  function storeCols()    { return WAREHOUSE_COLS; }
  function storeRows()    { return Math.min(WAREHOUSE_ROWS_MAX, WAREHOUSE_ROWS + (get().warehouseLvl ?? 0)); }
  /** Can the shelf grow another level (update220)? */
  function shelfCanGrow() { return storeRows() < WAREHOUSE_ROWS_MAX; }
  /* CARGO RETROFIT DELETED (update46).
     The player: "statek ma swoje cargo i tak powinno pozostać".
     He is right, and the deletion also closes a real trap: the hold's
     width was computed in TWO places with DIFFERENT formulas —
     basescreen.js added the retrofit, Ship's constructor did not — so a
     hull built anywhere but the packing screen quietly had one column
     less. Same disease as the reactor price and the weapon charge time,
     same cure as HANDOFF prescribes: delete a register, do not
     reconcile two. A hull's hold is now whatever its LAYOUT says,
     everywhere, full stop. */
  function barracksCap()  { return START_BARRACKS_CAP  + get().barracksLvl  * BARRACKS_STEP; }
  function shipSlots()    { return START_SHIP_SLOTS    + get().slotsLvl; }
  // Old names for the same thing, so nothing that reads them breaks.
  function stashCols()    { return storeCols(); }
  function stashRows()    { return storeRows(); }

  // ── The commander's mess (update43) ────────────────────────

  /** Berths for commanders. 0 until the mess is built. */
  function messCap()   { return get().messLvl ?? 0; }
  function messLevel() { return get().messLvl ?? 0; }
  /** Cost of the NEXT berth, or Infinity when the mess is at IV.
   *  Level I is free — the ladder starts at the SECOND berth. */
  function messCost() {
    const lvl = messLevel();
    return lvl >= 1 + PRICE.mess.length ? Infinity : PRICE.mess[lvl - 1];
  }

  /* ── QUARTERS FOR ANIMALS (update44) ──────────────────────
     Two pens from the start, deliberately NOT bunks: a cat that had to
     compete with a fifth gunner for a bunk would never be taken, and
     the whole point of the animal is that bringing one is a real
     choice rather than an obvious no. */
  function petCap()   { return PETS_START + (get().petsLvl ?? 0); }
  function petLevel() { return get().petsLvl ?? 0; }
  function pets()     { return [...(get().pets ?? [])]; }
  function petById(id) { return (get().pets ?? []).find(p => p.id === id) || null; }

  /** Put an animal in a pen. Refused when they are all full — the cap
   *  is the whole point of the pens. */
  function addPet(data) {
    const b = get();
    b.pets = b.pets ?? [];
    if (b.pets.length >= petCap()) return false;
    b.pets.push(data);
    _commit();
    return true;
  }

  /** It did not come home. */
  function losePet(id) {
    const b = get();
    const before = (b.pets ?? []).length;
    b.pets = (b.pets ?? []).filter(p => p.id !== id);
    _commit();
    return b.pets.length < before;
  }

  /** Write a returning animal's state back — a cat that came home
   *  starving must still be starving tomorrow. */
  function savePet(data) {
    if (!data?.id) return false;
    const b = get();
    const i = (b.pets ?? []).findIndex(p => p.id === data.id);
    if (i < 0) return addPet(data);
    b.pets[i] = data;
    _commit();
    return true;
  }
  function commanders() { return [...(get().commanders ?? [])]; }
  function commanderById(id) { return (get().commanders ?? []).find(c => c.id === id) || null; }

  /** Kept for older call sites; the mess is bought through the one
   *  upgrade ladder now, exactly like the barracks. */
  function buyMess() { return buyUpgrade('mess'); }

  /**
   * PROMOTE A CREWMAN. He leaves the barracks and does not come back.
   *
   * No copy is made anywhere: the barracks record is spliced out and
   * the commander record is built from it. Two registries for one person
   * is the oldest bug in this project and it is not being reinvented
   * for the sake of an "undo" nobody asked for.
   */
  function promote(crewId) {
    const b = get();
    if (typeof Commander === 'undefined') return { ok: false, message: 'Commanders unavailable.' };
    if (messLevel() <= 0) return { ok: false, message: 'Build the mess first.' };
    /* THE FIRST CHAIR IS THE ACT'S (update310): in a new game nobody is promoted before the act pays the captain out */
    if (typeof Story !== 'undefined' && Story.captainHeld?.()) return { ok: false, message: _chairHeld() };
    if ((b.commanders ?? []).length >= messCap())
      return { ok: false, message: 'No free berth in the mess.' };
    const rec = (b.barracks ?? []).find(c => c.id === crewId);
    if (!rec) return { ok: false, message: 'Nobody by that name in the barracks.' };
    if (!Commander.eligible(rec))
      return { ok: false, message: 'This one cannot take the chair.' };
    { const why = chairRefusal(rec); if (why) return { ok: false, message: why }; }        // your house only (update327)

    /* HIS RANK SETS BOTH THE PRICE AND THE LEVEL HE ARRIVES AT.
       One number — rankLevelOf(rec) — decides both, and
       Commander.fromCrew reads the very same one, so the man charged
       for twelve levels is always the man who gets twelve. */
    const price = Commander.priceFor(rec);
    if (cc() < price) return { ok: false, message: `Need ${price} CC.` };

    /* HIS SIDEARM GOES BACK ON THE SHELF (update253, jj 22.11: „jak awansowałem kapitana z bronią, to broń przepadła —
       niech wraca do inventory"). The chair has no holster: before he takes it, his knife or gun is put away — and if
       the shelf has no room for it, he is not promoted yet. */
    let armNote = '';
    if (rec.sidearm && typeof CrewArms !== 'undefined') {
      const label = CrewArms.def?.(rec.sidearm)?.label ?? 'sidearm';
      const r = disarmCrew(crewId);
      if (!r.ok) return { ok: false, message: `No room on the shelf for his ${label} — make room first.` };
      armNote = ` His ${label} is back on the shelf.`;
    }
    spend(price);
    const cap = Commander.fromCrew(rec);
    b.barracks = b.barracks.filter(c => c.id !== crewId);   // out of the bunk, for good
    (b.commanders = b.commanders ?? []).push(cap);
    _commit();
    return { ok: true, commander: cap,
             message: `${cap.name} takes the chair. The barracks is one hand lighter.${armNote}` };
  }

  /** Everyone in the barracks who could take the chair today. */
  function promotable() {
    if (typeof Commander === 'undefined') return [];
    return (get().barracks ?? []).filter(c => Commander.eligible(c) && !chairRefusal(c));   // your house only (update327)
  }

  /** Write a flying commander's progress back into the mess. */
  function saveCommander(cap) {
    if (!cap) return false;
    const b = get();
    const i = (b.commanders ?? []).findIndex(c => c.id === cap.id);
    if (i < 0) return false;
    b.commanders[i] = cap;
    _commit();
    return true;
  }

  /** He did not come home. The berth is freed; the base is untouched. */
  function loseCommander(id) {
    const b = get();
    const before = (b.commanders ?? []).length;
    b.commanders = (b.commanders ?? []).filter(c => c.id !== id);
    _commit();
    return b.commanders.length < before;
  }

  // ── Money (shares Save's bank so there is ONE pot of CC) ──
  function cc()          { return Save.getScrapBank(); }
  function earn(amount)  { Save.addScrapBank(Math.max(0, Math.round(amount))); }
  function spend(amount) { return Save.spendScrapBank(Math.max(0, Math.round(amount))); }

  // ── THE warehouse ───────────────────────────────────────

  /** The live shelf. Mutate it, then hand it to commitWarehouse(). */
  function warehouseGrid() {
    if (typeof CargoGrid === 'undefined') return null;
    const b = get();
    const g = CargoGrid.deserialise(b.store ?? { cols: storeCols(), rows: storeRows(), items: [] });
    // The WAREHOUSE upgrade widens the shelf; never shrink it under
    // whatever is already sitting there.
    if (g.cols < storeCols()) g.cols = storeCols();
    if (g.rows < storeRows()) g.rows = storeRows();
    return g;
  }

  function commitWarehouse(grid) {
    if (!grid) return;
    get().store = grid.serialise();
    _commit();
  }

  // The shelf used to be three separate things; these are the old names.
  const stashGrid   = warehouseGrid;
  const commitStash = commitWarehouse;

  /** How many He2 / warheads are actually ON the shelf right now. */
  function supply() {
    const g = warehouseGrid();
    if (!g) return { fuel: 0, missiles: 0, scan: 0, food: 0 };
    return { fuel: g.countOf('fuel'), missiles: g.countOf('missiles'),
             scan: g.countOf('scan'), food: g.countOf('food'), air: g.countOf('air') };
  }

  /** Which container a loose unit of `kind` is stored in. */
  const STOCK_KEY = { fuel: 'he2_med', missiles: 'missile_rack',
                      scan: 'survey_probe', food: 'ration_pack', air: 'air_med' };
  /* AIR IS BOUGHT BY THE 10 L (update208, jj: "dodaj do SUPPLY do kupienia O₂ średnią butlę"):
     one unit of the shop is ten litres in the cylinder, at the port's air price */
  /* …AND BOTH BY THE 50 L (update250, jj 21.11: „zwiększ w sklepie ilość powietrza i H2 do 50, po 10 litrów to za
     mało"): one unit of SUPPLY is 50 L — five He2 units (10 L each), fifty litres of air — at five times the price. */
  /* …AND BY THE 100 L (update333, jj 15.12: „H2 lub O2 kupuje się min. po 100 litrów, nie 50 jak było”; „cena w bazie O2
     za 20 cc”): one unit of SUPPLY is 100 L — ten He2 units, a hundred litres of air; the air's 100 L is 20 CC */
  const SHOP_UNIT = { air: 100, fuel: 10 };
  /* AIR AT THE BASE: 2 CC THE 10 L (update253, jj 22.11) — 100 L for 20 CC since update333, on the shelf and into her tank alike */
  const BASE_AIR_PER_10 = 2;
  const SHOP_LITRES = 100;

  /** Put units on the shelf as real containers. Returns how many FIT. */
  function store(kind, qty) {
    const g = warehouseGrid();
    if (!g || qty <= 0) return 0;
    const key = STOCK_KEY[kind];
    if (!key) return 0;
    const before = g.countOf(kind);
    if (kind === 'food' && g.addFood) g.addFood(key, Math.floor(qty));       // fridges, the biggest that fits (update272)
    else g.addStack(key, Math.floor(qty));
    const put = g.countOf(kind) - before;
    if (put > 0) commitWarehouse(g);
    return put;
  }

  function take(kind, qty) {
    const g = warehouseGrid();
    if (!g || qty <= 0) return 0;
    const got = g.takeStack(kind, Math.floor(qty));
    if (got > 0) commitWarehouse(g);
    return got;
  }

  function unitPrice(kind) {
    return kind === 'fuel' ? PRICE.fuel * SHOP_UNIT.fuel
         : kind === 'air' ? BASE_AIR_PER_10 * (SHOP_UNIT.air / 10)
         : kind === 'scan' ? PRICE.scan
         : kind === 'food' ? PRICE.food
         : PRICE.missile;
  }

  /** Base shop: buy supply straight onto the shelf. */
  function buySupply(kind, qty = 1) {
    if (!STOCK_KEY[kind]) return { ok: false, message: 'No such stock.' };
    const g = warehouseGrid();
    if (!g) return { ok: false, message: 'Cargo system not loaded.' };
    if (g.usedCells() >= g.capacity) {
      return { ok: false, message: 'Warehouse full — upgrade it first.' };
    }
    const want = Math.max(1, Math.floor(qty));
    const cost = want * unitPrice(kind);
    if (cc() < cost) return { ok: false, message: `Need ${cost} CC.` };
    // Buy what actually fits, and only charge for that.
    const before = g.countOf(kind), per = SHOP_UNIT[kind] ?? 1;
    g.addStack(STOCK_KEY[kind], want * per);
    const added = g.countOf(kind) - before, put = Math.floor(added / per);
    if (added - put * per > 0) g.takeStack(kind, added - put * per);   // a part-pack that fitted is not given away (update250)
    if (put <= 0) return { ok: false, message: 'No room on the shelf.' };
    spend(put * unitPrice(kind));
    commitWarehouse(g);
    const noun = kind === 'fuel' ? 'He2' : kind === 'scan' ? 'survey probe(s)'
               : kind === 'food' ? 'meals' : kind === 'air' ? `× ${SHOP_LITRES} L of air` : 'missiles';
    return { ok: true, message: kind === 'fuel' ? `Bought ${put * per * 10} L of He2 for ${put * unitPrice(kind)} CC.`
                              : kind === 'air' ? `Bought ${put * per} L of air for ${put * unitPrice(kind)} CC.`
                              : `Bought ${put} ${noun} for ${put * unitPrice(kind)} CC.` };
  }

  /** The hold the player has packed for the next launch, or null. */
  function packedHold() {
    if (typeof CargoGrid === 'undefined') return null;
    const raw = get().packedHold;
    return raw ? CargoGrid.deserialise(raw) : null;
  }

  function commitPackedHold(grid) {
    get().packedHold = grid ? grid.serialise() : null;
    _commit();
  }

  // ── Barracks ────────────────────────────────────────────
  /** The barracks, ALWAYS in hiring order. See _stampJoined: a contract
   *  splices people out and pushes them back on the end, so the raw
   *  array order is a record of who flew last, not of who works here. */
  function crew() {
    const b = _stampJoined(get());
    return [...b.barracks].sort((x, y) => (x.joined ?? 0) - (y.joined ?? 0));
  }

  /** Returns true if the bunk was found. Crew above capacity are
   *  turned away — that is what the cap MEANS. */
  function addCrew(data) {
    const b = get();
    if (b.barracks.length >= barracksCap()) return false;
    _stampJoined(b);
    // A returning hand keeps the ticket he already had, so a contract
    // never moves him down the list. Only a NEW face takes a new one.
    if (typeof data.joined !== 'number') data.joined = b.joinedSeq++;
    b.barracks.push(data);
    _commit();
    return true;
  }

  /**
   * RENAME (update54). One door for a hand, a cat and a commander,
   * because the player does not think of them as three lists — he
   * thinks of the name under the portrait he just clicked.
   *
   * The new name is trimmed, capped, and REFUSED if somebody else is
   * already using it: uniqueness that only the random draw respects is
   * not uniqueness. Renaming somebody to what he is already called is
   * allowed and does nothing, so the field can be left alone.
   */
  const NAME_MAX = 14;
  /* ── HIS SIDEARM (update174) ─────────────────────────────
   * The crew's weapons live on the warehouse shelf as crates, like
   * everything else the base keeps; arming a man takes one off it, and
   * the one he held goes back on it (`CrewArms.armFromGrid`). */
  function sidearmsOnShelf() {
    const g = warehouseGrid();
    return (g?.items ?? []).filter(it => it.def?.kind === 'sidearm' && !it.damaged);
  }
  function armCrew(id, defKey) {
    if (typeof CrewArms === 'undefined') return { ok: false, message: 'No armoury.' };
    const rec = (get().barracks ?? []).find(r => r && r.id === id);
    if (!rec) return { ok: false, message: 'Nobody by that number.' };
    const g = warehouseGrid();
    const it = (g?.items ?? []).find(i => i.defKey === defKey && !i.damaged);
    if (!it) return { ok: false, message: 'None of those on the shelf.' };
    const r = CrewArms.armFromGrid(g, it, rec);
    if (r.ok) commitWarehouse(g);
    return r;
  }
  /** Arm him with `item` out of a LIVE grid (the loadout's shelf or packed hold, update210); his
   *  old one goes into that grid. The caller commits the grid; the barracks are saved here. */
  function armCrewFrom(id, grid, item) {
    if (typeof CrewArms === 'undefined') return { ok: false, message: 'No armoury.' };
    const rec = (get().barracks ?? []).find(r => r && r.id === id);
    if (!rec) return { ok: false, message: 'Nobody by that number.' };
    const r = CrewArms.armFromGrid(grid, item, rec);
    if (r.ok) _commit();
    return r;
  }
  /** His weapon off him into a live grid (update210). */
  function disarmCrewTo(id, grid) {
    if (typeof CrewArms === 'undefined') return { ok: false, message: 'No armoury.' };
    const rec = (get().barracks ?? []).find(r => r && r.id === id);
    if (!rec) return { ok: false, message: 'Nobody by that number.' };
    const r = CrewArms.disarmToGrid(grid, rec);
    if (r.ok) _commit();
    return r;
  }
  function disarmCrew(id) {
    if (typeof CrewArms === 'undefined') return { ok: false, message: 'No armoury.' };
    const rec = (get().barracks ?? []).find(r => r && r.id === id);
    if (!rec) return { ok: false, message: 'Nobody by that number.' };
    const g = warehouseGrid();
    const r = CrewArms.disarmToGrid(g, rec);
    if (r.ok) commitWarehouse(g);
    return r;
  }

  function renameCrew(id, name) {
    const clean = String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
    if (!clean) return { ok: false, message: 'A name cannot be empty.' };
    const b = get();
    const lists = [b.barracks ?? [], b.pets ?? [], b.commanders ?? []];
    const rec = lists.map(l => l.find(r => r && r.id === id)).find(Boolean);
    if (!rec) return { ok: false, message: 'Nobody by that number.' };
    if (rec.name === clean) return { ok: true, message: `${clean} it is.`, name: clean };
    const clash = lists.flat().some(r => r && r.id !== id && r.name === clean);
    if (clash) return { ok: false, message: `${clean} is already somebody aboard.` };
    rec.name = clean;
    _commit();
    return { ok: true, message: `Now called ${clean}.`, name: clean };
  }

  /* ── THE BARRACKS KEEPS ITS ORDER (update57) ──────────────
   *
   * Nobody was changing corporation and nobody was vanishing. The LIST
   * was moving: a crewman who flies is spliced out of `barracks` at
   * launch and PUSHED BACK ON THE END when he docks, so after every
   * contract the three who went out reappear at the bottom and the two
   * who stayed home slide to the top. The cards are drawn in barracks
   * order with a corporation colour on each, so the same five people in
   * a different order read as different people — exactly the "he
   * changed corporation / new ones appeared" the player saw.
   *
   * `joined` is a monotonic ticket taken once, when a man first walks
   * into the barracks, and never recomputed. Sorting by it puts the
   * roster back in hiring order and holds it there for good. Records
   * from before update57 get a ticket on first read, in whatever order
   * they are sitting in now, so an existing base does not reshuffle the
   * moment this lands.
   */
  function _stampJoined(b) {
    const list = b.barracks ?? [];
    /* TWO PASSES, and the order matters. Find the highest ticket that
       already exists FIRST, then issue from above it — a single pass
       that numbers as it walks hands 0 and 1 to the two unnumbered men
       at the top and then meets somebody who already holds 0, which is
       a collision, and two men with one ticket sort by whatever order
       the array happens to be in. That is the exact thing this function
       exists to prevent, and the breaking run caught the single-pass
       version doing it. */
    let next = b.joinedSeq ?? 0;
    list.forEach(c => {
      if (typeof c.joined === 'number') next = Math.max(next, c.joined + 1);
    });
    list.forEach(c => { if (typeof c.joined !== 'number') c.joined = next++; });
    b.joinedSeq = next;
    return b;
  }

  function removeCrew(id) {
    const b = get();
    const i = b.barracks.findIndex(c => c.id === id);
    if (i === -1) return null;
    const [out] = b.barracks.splice(i, 1);
    _commit();
    return out;
  }

  /* EVERY NAME THE BASE IS ALREADY USING (update54) — barracks, pens
     and the mess, read fresh each time. A new hand or a new cat is
     drawn against this, so no two rows on a list ever read the same.
     Computed, never stored: a kept list would go stale the first time
     somebody died. */
  function takenNames() {
    const b = get();
    return [
      ...(b.barracks ?? []),
      ...(b.pets ?? []),
      ...(b.commanders ?? []),
    ].map(r => r && r.name).filter(Boolean);
  }

  /**
   * WHAT A FRESH HAND ASKS TODAY (update61).
   *
   * `PRICE.recruit` is the base fee and stays the only stored number;
   * this is the only place karma is applied to it, and every caller —
   * the hiring button's label, its enabled check, and the hire itself
   * — reads THIS, so the price on the button and the price charged
   * cannot drift apart.
   */
  function recruitPrice() {
    const f = (typeof Commander !== 'undefined' && Commander.recruitFactor)
      ? Commander.recruitFactor() : 1;
    return Math.round(PRICE.recruit * f);
  }

  /* MARCUS'S APPRENTICE (update311, Act II chapter 2 LEARNING THE TRADE): a green hand off Terra's ore docks — not one
     square on his sheet — into the barracks, free. The chapter gives him once (basescreen `_storyApprentice`). */
  /* THE PHOENIX INSPECTOR'S CRATE (update312, Act II chapter 4 STEEL IN EVERY HAND `sidearmGift`): a sidearm of that
     metal onto the warehouse shelf, free. Once a save (basescreen `_storySidearm`, Story.noteGift). */
  /* MARCUS'S WORD AT THE DOCK (update314, Act III chapter 2 `levelGift`): the captain one level up — the XP to the next
     level, through Commander.addXP like any. Returns { ok, cap, level } or why not. */
  function giftLevel(capId) {
    if (typeof Commander === 'undefined') return { ok: false, message: '' };
    const cap = (get().commanders ?? []).find(c => c.id === capId) ?? (get().commanders ?? []).find(c => !c.away);
    if (!cap) return { ok: false, message: 'Marcus: \u201CNobody in the mess to put a word in for.\u201D' };
    if (cap.level >= Commander.MAX_LEVEL) return { ok: false, message: `${cap.name} is at the top already.` };
    const need = Math.max(1, Commander.xpToNext(cap) - (cap.xp ?? 0));
    const before = cap.level;
    Commander.addXP(cap, need);
    saveCommander?.(cap);
    _commit();
    return { ok: cap.level > before, cap, level: cap.level, message: `${cap.name} — level ${cap.level}.` };
  }

  /* A CHAPTER'S CASE ON THE SHELF (update313, Act II chapter 5 BREAD AND BANDAGES `itemGift`): one cargo item, free. */
  function giftItem(key) {
    if (typeof CargoItem === 'undefined' || !CARGO_ITEMS[key]) return { ok: false, message: '' };
    const g = warehouseGrid();
    if (!g || !g.autoPlace(new CargoItem(key))) return { ok: false, message: `No room on your shelf for ${CARGO_ITEMS[key].label} — clear a space, then pick the chapter again.` };
    commitWarehouse(g);
    return { ok: true, key, label: CARGO_ITEMS[key].label, message: `${CARGO_ITEMS[key].label} on the shelf.` };
  }

  function giftSidearm(key = 'plasma_pistol', rarity = 'metal') {
    if (typeof CrewArms === 'undefined' || typeof CargoItem === 'undefined') return { ok: false, message: '' };
    const crate = CrewArms.crateKey(key, rarity);
    if (!crate || !CARGO_ITEMS[crate]) return { ok: false, message: 'No such sidearm.' };
    const g = warehouseGrid();
    if (!g || !g.autoPlace(new CargoItem(crate))) return { ok: false, message: 'Harold: \u201CNo room on your shelf for the inspector\u2019s crate — clear a space, then pick the chapter again.\u201D' };
    commitWarehouse(g);
    return { ok: true, crate, label: CrewArms.labelOf ? CrewArms.labelOf(key, rarity) : CARGO_ITEMS[crate].label, message: `${CARGO_ITEMS[crate].label} on the shelf.` };
  }

  function giftApprentice() {
    const b = get();
    if (typeof CrewMember === 'undefined') return { ok: false, message: '' };
    if (b.barracks.length >= barracksCap())
      return { ok: false, message: 'Marcus: \u201CNo bunk for the kid in the barracks — free one, then pick the chapter again.\u201D' };
    const c = new CrewMember({ isPlayer: true, race: 'terra', name: pickUniqueName(CREW_NAMES, [...takenNames(), ...CrewMember.namesInPlay()]) });
    const rec = c.serialise();
    if (!addCrew(rec)) return { ok: false, message: 'No bunk in the barracks.' };
    return { ok: true, crew: rec, message: `${rec.name} joins from the docks.` };
  }

  function hireRecruit() {
    const b = get();
    if (b.barracks.length >= barracksCap()) {
      return { ok: false, message: 'Barracks full — build more bunks.' };
    }
    const fee = recruitPrice();
    if (cc() < fee) return { ok: false, message: `Need ${fee} CC.` };
    spend(fee);
    const c = new CrewMember({ name: pickUniqueName(CREW_NAMES, [...takenNames(), ...CrewMember.namesInPlay()]) });
    b.barracks.push(c.serialise());
    _commit();
    return { ok: true, message: `${c.name} signed on.`, crew: c };
  }

  /**
   * Take a cat out of the station's pens (update47).
   *
   * The same door as hireRecruit, and deliberately the same shape:
   * pay, check the cap, put the record in its own list. It goes into
   * a PEN, never a bunk — a cat is not crew, and the one thing this
   * must not do is what update45's docking bug did, which was let an
   * animal into the barracks where the game would offer it a console.
   */
  function adoptCat(kind = null, free = false) {
    const b = get();
    b.pets = b.pets ?? [];
    if (b.pets.length >= petCap()) {
      return { ok: false, message: 'No free pen — build another.' };
    }
    if (!free && cc() < PRICE.cat) return { ok: false, message: `Need ${PRICE.cat} CC.` };
    if (typeof makeCat !== 'function') return { ok: false, message: 'No cats today.' };
    if (!free) spend(PRICE.cat);              // one of Nox's kittens is a gift (update297, chapter 2)
    const cat = makeCat(kind || Utils.pick(['black', 'ginger']), null, takenNames());
    b.pets.push(cat.serialise());
    _commit();
    return { ok: true, message: `${cat.name} moved into the pens.`, pet: cat };
  }

  // ── Hangar ──────────────────────────────────────────────
  function ships() { return [...get().ships]; }

  /** Terra sells a new game no carrier before Marcus has flown one with you (update301, 'carrier'). */
  function carriersOpen() { return typeof Story === 'undefined' || Story.on('carrier'); }
  function buyShip(key) {
    const b   = get();
    const def = SHIP_CATALOG[key];
    if (!def) return { ok: false, message: 'Unknown hull.' };
    /* THE YARD OPENS ACT BY ACT (update328, jj 13.12: „nowe statki zablokowane na starcie … za dokończenie aktu”) */
    { const lock = typeof Moon !== 'undefined' ? Moon.shipLock(key) : null; if (lock) return { ok: false, locked: true, message: lock.message }; }
    if (typeof SHIP_LAYOUTS !== 'undefined' && SHIP_LAYOUTS[key]?.carrier && !carriersOpen())
      return { ok: false, message: `Terra sells her carriers after ACT I · CHAPTER ${Story.teacher?.('carrier')?.n ?? 7} — Marcus has one for you then.` };   // by its number (update310)
    if (b.ships.length >= shipSlots()) {
      return { ok: false, message: 'No free berth — buy another slot.' };
    }
    if (cc() < def.cost) return { ok: false, message: `Need ${def.cost} CC.` };
    spend(def.cost);
    b.ships.push({ key, data: null });
    _commit();
    /* A CARRIER COMES WITH HER FIGHTER AND A ROBOT (update263, jj 26.11: „dodaj robota jak ktoś kupi lotniskowca — na
       wyposażeniu samolot i robot"): an operator unit of her maker for the launch console, into the barracks. */
    if (typeof SHIP_LAYOUTS !== 'undefined' && SHIP_LAYOUTS[key]?.carrier && typeof Robots !== 'undefined') {
      const race = SHIP_LAYOUTS[key].race ?? 'terra';
      const bot = Robots.make(Robots.MODELS[race] ? race : 'terra', 'operator', { serial: 10 + b.ships.length });
      if (addCrew(bot.serialise())) return { ok: true, robot: bot, message: `${def.label} delivered — her fighter in the bay and ${bot.name}, an operator unit for the launch console, in the barracks.` };
      return { ok: true, message: `${def.label} delivered with her fighter — no bunk for her robot (build more barracks).` };
    }
    return { ok: true, message: `${def.label} delivered to the hangar.` };
  }
  /* TERRA'S CARRIER (update301, chapter 8): free, into a free berth, with her robot like a bought one. */
  function giftCarrier(key = 'enemy_geb') {
    const b = get(), def = SHIP_CATALOG[key];
    if (!def || !(typeof SHIP_LAYOUTS !== 'undefined' && SHIP_LAYOUTS[key]?.carrier)) return { ok: false, message: 'No such carrier.' };
    if (b.ships.length >= shipSlots()) return { ok: false, message: `No free berth for Terra's ${def.label} — free one in the HANGAR.` };
    b.ships.push({ key, data: null });
    _commit();
    let robot = null;
    if (typeof Robots !== 'undefined') {
      const race = SHIP_LAYOUTS[key].race ?? 'terra';
      const bot = Robots.make(Robots.MODELS[race] ? race : 'terra', 'operator', { serial: 10 + b.ships.length });
      if (addCrew(bot.serialise())) robot = bot;
    }
    return { ok: true, index: b.ships.length - 1, robot, message: `Terra's ${def.label} is in the hangar — her fighter in the bay${robot ? ` and ${robot.name} in the barracks` : ''}.` };
  }

  // ── Armoury (spare guns) ────────────────────────────────
  //  Installed guns travel WITH their hull (they live in the ship's
  //  own save data). Only SPARES — anything that came home in cargo —
  //  end up here, where they can be fitted to any hull or sold.

  /** Every gun crate on the shelf, in shelf order. The rack IS the
   *  warehouse now — a spare gun is a crate like any other crate. */
  function _gunCrates(grid) {
    return (grid?.items ?? []).filter(it => it.def.kind === 'weapon' && it.meta);
  }

  function armoury() {
    return _gunCrates(warehouseGrid()).map(it => it.meta);
  }

  function storeWeapon(defKey) {
    if (!defKey || !getWeaponDef(defKey)) return false;
    const g = warehouseGrid();
    if (!g) return false;
    const crate = (typeof cargoCrateForWeapon === 'function')
      ? cargoCrateForWeapon(defKey) : 'gun_crate';
    if (!g.add(crate, defKey)) return false;      // shelf full
    commitWarehouse(g);
    return true;
  }

  function weaponValue(defKey) {
    const def = getWeaponDef(defKey);
    return Math.max(5, Math.round((def?.cost ?? 20) * 0.5));
  }

  function sellWeapon(index) {
    const g = warehouseGrid();
    const crates = _gunCrates(g);
    if (index < 0 || index >= crates.length) return { ok: false, message: 'No such gun.' };
    const it = crates[index];
    const key = it.meta;
    g.remove(it);
    const paid = weaponValue(key);
    earn(paid);
    commitWarehouse(g);
    return { ok: true, message: `Sold ${getWeaponDef(key)?.label ?? key} for ${paid} CC.` };
  }

  /** Fit a spare gun to a hull sitting in the hangar. A factory-fresh
   *  entry gets built once so the change has somewhere to live. */
  function installWeapon(shipIndex, armouryIndex, wantSlot = null) {
    const b = get();
    const entry = b.ships[shipIndex];
    if (!entry) return { ok: false, message: 'Pick a ship first.' };
    const g = warehouseGrid();
    const crate = _gunCrates(g)[armouryIndex];
    if (!crate) return { ok: false, message: 'No such gun.' };
    const key = crate.meta;

    const ship = _materialise(entry);

    /* A SPECIFIC MOUNT (update113): the loadout drops a gun on the mount
       the player chose. Taken only if it exists and is free; otherwise the
       first free one, as before. */
    const slot = ship.freeBayFor(key, wantSlot);       // a bay that takes it (update228)
    if (slot === -1) {
      return { ok: false, message: ship.noBayReason(key) };
    }
    if (!ship.installWeapon(key, slot)) {
      return { ok: false, message: 'That gun will not fit this hull.' };
    }
    // The crate LEAVES the shelf. It cannot also be in a packed hold —
    // it was never in two places to begin with, which is the whole point
    // of there being one store.
    g.remove(crate);
    commitWarehouse(g);
    entry.data = ship.serialise();
    _commit();
    return { ok: true, message: `${getWeaponDef(key)?.label ?? key} fitted.` };
  }

  /** Build a real Ship from a hangar entry. A factory-fresh entry has
   *  no saved data yet — it still has its FACTORY guns, so it must be
   *  built from the layout rather than treated as empty (that bug made
   *  the starting laser impossible to swap out). */
  function _materialise(entry) {
    return entry.data
      ? Ship.deserialise(entry.data, true, 0, 0)
      : new Ship(entry.key, true, 0, 0);
  }

  /* ── A MODULE FOR A CHAPTER (update315, Act I's SHIELDS, TWO KINDS OF GUN, THE CLOAK) ──
     Marcus fits it at the dock, free: into a free compartment of a hangar hull (Ship.addModule — the roof's socket too for an
     artillery bay), with a launcher in it if asked. The hull's saved data is rewritten like a gun fitted. */
  function shipHas(shipIndex, type) {
    const entry = get().ships[shipIndex];
    if (!entry) return false;
    try { return !!_materialise(entry).getSystem(type); } catch (e) { return false; }
  }
  /** Could this hull take one? (a trial on a copy — nothing is saved) */
  function canFitModule(shipIndex, type) {
    const entry = get().ships[shipIndex];
    if (!entry) return false;
    try { const s = _materialise(entry); return !s.getSystem(type) && s.addModule(type); } catch (e) { return false; }
  }
  function fitModule(shipIndex, type, gun = null) {
    const entry = get().ships[shipIndex];
    if (!entry) return { ok: false, message: 'No such ship.' };
    const ship = _materialise(entry);
    const label = SYSTEM_DEFS[type]?.label ?? type;
    if (ship.getSystem(type)) return { ok: true, already: true, message: `She has ${label} already.` };
    if (!ship.addModule(type)) return { ok: false, message: `No free compartment on her for ${label}.` };
    if (gun) {
      const slot = ship.freeBayFor(gun);
      if (slot >= 0) ship.installWeapon(gun, slot);
    }
    entry.data = ship.serialise();
    _commit();
    const gl = gun ? (getWeaponDef(gun)?.label ?? gun) : '';
    return { ok: true, message: `${label} fitted${gun ? ` with ${/^[aeiou]/i.test(gl) ? 'an' : 'a'} ${gl}` : ''}.` };
  }
  /* ── A HANGAR IN TWO FREE BAYS (update347, jj 16.12: „a) miejsce na moduły lub 1 hangar: jak mamy 2 wolne moduły puste
     obok siebie, to można kupić i zainstalować hangar tam”) ── On a carrier (her hull was drawn for fighters), two empty
     bays side by side on one deck take a fighter hangar, bought and fitted at home. A single free bay takes a module at a
     port's DRYDOCK, as ever. */
  const BAY_HANGAR_COST = 320;
  /** What fitting one would be: { cost, ok, why } — or null where the hull has no two bays side by side. */
  function bayHangarOffer(shipIndex) {
    const entry = get().ships[shipIndex];
    if (!entry) return null;
    let s; try { s = _materialise(entry); } catch (e) { return null; }
    if (!s.layout?.carrier || !s.hangarBays()) return null;
    const cost = BAY_HANGAR_COST, rich = cc() >= cost;
    return { cost, ok: rich, why: rich ? null : `Need ${cost} CC for the hangar.` };
  }
  function fitBayHangar(shipIndex) {
    const entry = get().ships[shipIndex];
    const o = bayHangarOffer(shipIndex);
    if (!o) return { ok: false, message: 'She has no two free bays side by side for a hangar.' };
    if (!o.ok) return { ok: false, message: o.why };
    const old = _tanked(entry) ?? _materialise(entry), pair = old.hangarBays();   // a dry hull stays dry: no free fill
    const data = old.serialise();
    data.bayModules = [...(data.bayModules ?? []), { type: 'hangar', rooms: pair }];
    const ship = Ship.deserialise(data, true, 0, 0);
    /* her modules keep their levels and power, by room — the new room put a system in among them */
    old.systems.forEach(o2 => {
      const n = ship.systems.find(x => x.roomId === o2.roomId && x.type === o2.type);
      if (n && o2.type !== 'reactor') { n.level = o2.level; n.power = o2.power; n.desiredPower = o2.desiredPower ?? o2.power; }
    });
    const hg = ship.rooms.find(r => r.id === pair[0])?.system;
    if (!hg || hg.type !== 'hangar') return { ok: false, message: 'The hangar would not fit.' };
    hg.power = hg.desiredPower = 0;                                  // a new module starts unpowered
    if (!spend(o.cost)) return { ok: false, message: o.why ?? 'Not enough CC.' };
    entry.data = ship.serialise();
    _commit();
    return { ok: true, cost: o.cost, message: `A fighter hangar fitted across her two free bays — ${o.cost} CC. Give it power and a pilot.` };
  }

  /** A hull out of the scrapyard into a free berth, free (update315: Marcus's rebuilt hauler). Returns its index. */
  function giftHull(key) {
    const b = get(), def = SHIP_CATALOG[key];
    if (!def) return { ok: false, message: 'No such hull.' };
    if (b.ships.length >= shipSlots()) return { ok: false, message: `No free berth for a ${def.label} — free one in the HANGAR.` };
    b.ships.push({ key, data: null });
    _commit();
    return { ok: true, index: b.ships.length - 1, message: `A ${def.label} in the hangar.` };
  }

  /** Pull a gun off a hangar hull and put it back in the armoury. */
  function uninstallWeapon(shipIndex, slot) {
    const b = get();
    const entry = b.ships[shipIndex];
    if (!entry) return { ok: false, message: 'No such ship.' };
    const ship = _materialise(entry);
    const w = ship.weapons[slot];
    if (!w) return { ok: false, message: 'That mount is empty.' };

    /* THE SHELF IS CHECKED BEFORE THE BOLTS COME OFF (update54).
       This used to unbolt the gun, commit the hull WITHOUT it, and only
       then try to find shelf space — so a full warehouse DESTROYED the
       weapon and reported the failure after the fact.

       Since update75 that rule lives INSIDE `Ship.uninstallWeapon`, and
       this call simply hands it the shelf to box into: the gun comes off
       the mount only if the crate lands. The scratch copy is still a
       scratch copy — nothing is committed until the move succeeded. */
    const g = warehouseGrid();
    if (!g || !getWeaponDef(w.defKey) || !ship.uninstallWeapon(slot, g)) {
      return { ok: false, message: 'No room on the shelf for that gun — clear some space first.' };
    }
    commitWarehouse(g);
    entry.data = ship.serialise();
    _commit();
    return { ok: true, message: `${w.label ?? 'Gun'} stowed in the warehouse.` };
  }

  /** Guns currently bolted to a hangar hull (for the UI). */
  function shipWeapons(shipIndex) {
    const entry = get().ships[shipIndex];
    if (!entry) return [];
    if (!entry.data) {
      const L = SHIP_LAYOUTS[entry.key];
      return (L?.startWeapons ?? []).map((k, i) => ({ slot: i, defKey: k }));
    }
    return (entry.data.weapons ?? []).filter(Boolean).map(w => ({ slot: w.slot, defKey: w.defKey }));
  }

  function shipSlotCount(shipIndex) {
    const entry = get().ships[shipIndex];
    if (!entry) return 0;
    if (entry.data) {
      // extraModules can add weapon bays after the fact
      const extra = (entry.data.extraModules ?? [])
        .filter(e => ['weapons', 'artillery'].includes(typeof e === 'string' ? e : e.type)).length;   // + the artillery bay (update228)
      return (SHIP_LAYOUTS[entry.key]?.weaponSlots ?? 1) + extra;
    }
    return SHIP_LAYOUTS[entry.key]?.weaponSlots ?? 1;
  }

  /** Sell a hull you no longer want — the yard pays 30% of list. */
  function sellShip(index) {
    const b = get();
    const entry = b.ships[index];
    if (!entry) return { ok: false, message: 'No such ship.' };
    if (b.ships.length <= 1) {
      return { ok: false, message: 'That is your last hull — you would have nothing to fly.' };
    }
    const def  = SHIP_CATALOG[entry.key];
    const paid = Math.round((def?.cost ?? 0) * SHIP_RESALE);
    // Anything bolted to her goes back on the rack rather than vanishing.
    // Materialise first: a factory-fresh entry has no saved data but DOES
    // have its factory guns, and reading entry.data directly quietly
    // threw those away.
    const sold = _materialise(entry);
    let lost = 0;
    sold.weapons.filter(Boolean).forEach(w => { if (!storeWeapon(w.defKey)) lost++; });
    /* AND THE GUNS IN HER HOLD (update75). They used to be read off
       `weaponCargo`; a boxed gun is now an ordinary crate in the grid,
       so that is where the yard looks. Selling a hull must not quietly
       scrap the spare gun riding in her. */
    (sold.cargo?.items ?? [])
      .filter(it => it.def?.kind === 'weapon' && it.meta)
      .forEach(it => { if (!storeWeapon(it.meta)) lost++; });
    b.ships.splice(index, 1);
    earn(paid);
    _commit();
    return { ok: true, message: `${def?.label ?? 'Hull'} sold for ${paid} CC`
                              + (lost ? ` — ${lost} gun(s) scrapped, no shelf room` : ' (guns kept)') + '.' };
  }

  /** Take a hull OUT of the hangar for a contract. It is gone from
   *  the base until it comes home — which is exactly why losing it
   *  costs you the ship. */
  function checkoutShip(index) {
    const b = get();
    if (index < 0 || index >= b.ships.length) return null;
    const [entry] = b.ships.splice(index, 1);
    _commit();
    return entry;
  }

  function storeShip(entry, returning = false) {
    const b = get();
    if (!entry) return false;
    /* A HULL COMING HOME HAS A BERTH BY DEFINITION (update56).
       She was CHECKED OUT of this hangar at launch — the slot she left
       is still hers. The capacity test used to apply to her too, so a
       player who bought a hull while another was away could come back
       to a full hangar and simply LOSE the ship he was flying, with a
       one-line notice as the only trace. Buying still respects the
       cap; returning cannot be refused. */
    if (!returning && b.ships.length >= shipSlots()) return false;
    b.ships.push(entry);
    _commit();
    return true;
  }

  // ── Upgrades ────────────────────────────────────────────
  function upgradeCost(kind) {
    const b = get();
    if (kind === 'warehouse') return shelfCanGrow() ? PRICE.warehouse(b.warehouseLvl) : Infinity;   // to the ceiling (update220)
    if (kind === 'barracks')  return PRICE.barracks(b.barracksLvl);
    if (kind === 'slot')      return PRICE.slot(b.slotsLvl);
    if (kind === 'mess')      return messCost();
    if (kind === 'pets')      return PRICE.pets(b.petsLvl ?? 0);
    return Infinity;
  }

  function buyUpgrade(kind) {
    const b = get();
    const cost = upgradeCost(kind);
    if (!isFinite(cost)) return { ok: false, message: 'Unknown upgrade.' };
    if (cc() < cost) return { ok: false, message: `Need ${cost} CC.` };
    spend(cost);
    if (kind === 'warehouse') b.warehouseLvl++;
    if (kind === 'barracks')  b.barracksLvl++;
    if (kind === 'slot')      b.slotsLvl++;
    if (kind === 'mess')       b.messLvl = (b.messLvl ?? 1) + 1;
    if (kind === 'pets')       b.petsLvl = (b.petsLvl ?? 0) + 1;
    _commit();
    const now = kind === 'warehouse' ? `${warehouseCap()} units · ${stashCols()}×${stashRows()} shelf`
              : kind === 'barracks'  ? `${barracksCap()} bunks`
              : kind === 'mess'      ? `${messCap()} commander berths`
              : kind === 'pets'      ? `${petCap()} pens for animals`
              : `${shipSlots()} berths`;
    return { ok: true, message: `Upgraded — now ${now}.` };
  }

  /* ── DISPATCH: JOBS OUT OF LUNA (update161) ─────────────────────────
   *
   * jj (20.10): "okno celów — powinniśmy je brać jak misje do wyboru … trzeba
   * pobrać"; (22.10): a building of its own (the old workshop), a fine when a
   * job fails ("taka misja to nie żarty"). The side objectives (OBJ) are gone.
   *
   * The board holds JOB_OFFERS cards; up to JOB_MAX are taken. A taken job
   * whose port lies within the run's reach goes aboard at launch (its sealed
   * crates into the hold — refused if they do not fit); one that does not
   * stays on the board, taken, for a longer run. Out there it is delivered by
   * docking at the port it names, in the sector it names: paid on the spot.
   * Anything not delivered when the contract ends is a failed job — the fine
   * comes out of the CC, the commander takes the karma, and the crates go back
   * to whoever owns them. New offers after every contract.
   */
  const JOB_MAX = 3, JOB_OFFERS = 3, JOB_KARMA = -2;
  /* A DEPOSIT, NOT A FINE (update213, jj: „przyjęcie kontraktu kosztuje ~50% nagrody,
     może się trochę różnić; po wykonaniu zwrot + nagroda; porażka = kaucja przepada”).
     Paid from the CC when you take the job, back when you drop it before launch; on
     delivery it comes back with the pay; a failed job keeps it. 45–55% of the pay. */
  const JOB_DEPOSIT = 0.5, JOB_DEPOSIT_SWING = 0.05;
  const _deposit = (pay) => Math.max(5, Math.round(pay * (JOB_DEPOSIT + (Math.random() * 2 - 1) * JOB_DEPOSIT_SWING) / 5) * 5);
  /** What a job holds of yours: its deposit (an old save's job: its fine). */
  const depositOf = (j) => j?.deposit ?? j?.fine ?? 0;
  const JOB_CLIENTS = ['Halden Assay Co.', 'Tycho Freight', 'Mare Imbrium Mining', 'Copernicus Medical',
                       'Selene Grain Co-op', 'Kepler Instruments', 'Aitken Deep Drilling', 'Grimaldi Salvage'];
  const JOB_PORTS = ['any', 'general', 'military', 'science', 'outpost'];
  /* THE PASSENGERS (update162): somebody who matters, carried alive. */
  const VIP_NAMES = ['Dr. Ilse Marrow', 'Envoy Teodor Kask', 'Magistrate Ona Vey', 'Prof. Aldo Brin', 'Inspector Tamsin Solt',
                     'Bishop Celso Rane', 'Director Yuki Stavr', 'Captain Ruth Okafor'];
  const VIP_KARMA = -4;
  function _rollVip() {
    const sector = Math.random() < 0.5 ? 1 : 2;
    const port = Utils.pick(JOB_PORTS);
    const taken = new Set((get().jobs ?? []).map(j => j.client));
    const name = Utils.pick(VIP_NAMES.filter(n => !taken.has(n))) ?? VIP_NAMES[0];
    const race = (typeof CORP_KEYS !== 'undefined') ? Utils.pick(CORP_KEYS) : 'terra';
    /* update165 (jj: „zwiększ wynagrodzenie”): 70 + 70 a sector was a crate's pay for a man you keep alive. */
    const pay = Math.round((90 + 80 * sector + (port === 'any' ? 0 : 30)) / 5) * 5;
    const deposit = _deposit(pay);
    return { id: `j${Utils.uid()}`, kind: 'vip', client: name, race, crates: 0, port, sector, pay, deposit, fine: deposit, taken: false };
  }
  /* THE PRISONERS (update163): convicts frozen in your slabs, handed over at
     the prison of the sector the court names. A slab that loses its power is a
     cell door he starts working; out of the airlock, he is on the WANTED board. */
  const CONVICT_KARMA = -3;
  const CONVICT_COURTS = ['Luna Penal Authority', 'Mare Imbrium Court', 'Tycho Circuit Court', 'Copernicus Assizes', 'Fleet Provost Marshal'];
  const CONVICT_NAMES = ['Kerr Duval', 'Dag Morrow', 'Vic Halden', 'Sel Brandt', 'Oona Pike', 'Tor Hallam', 'Ines Coyle', 'Juno Teague',
                         'Brec Ashby', 'Lio Varga', 'Mads Orrin', 'Pell Quist'];
  function _rollConvict() {
    /* THE PRISON IS WHERE THE CONTRACT PUTS IT (update213): the last sector but one of a
       2- or 3-sector run. On the board the job reads "sector 2" — a run that long is what it
       needs; at launch it takes the prison's real sector (`SectorMap.prisonSector`). */
    void Math.random();
    const sector = 2, n = Math.random() < 0.6 ? 1 : 2;
    const used = new Set((get().jobs ?? []).flatMap(j => (j.convicts ?? []).map(c => c.name)));
    const names = Utils.shuffle(CONVICT_NAMES.filter(x => !used.has(x))).slice(0, n);
    const convicts = names.map(name => ({ name, race: (typeof CORP_KEYS !== 'undefined') ? Utils.pick(CORP_KEYS) : 'terra' }));
    const pay = Math.round((60 + 60 * (Math.random() < 0.5 ? 1 : 2) + 50 * convicts.length) / 5) * 5;
    const deposit = _deposit(pay);
    return { id: `j${Utils.uid()}`, kind: 'convict', client: Utils.pick(CONVICT_COURTS), convicts, crates: 0, port: 'prison', sector,
             pay, deposit, fine: deposit, taken: false };
  }
  /** Slabs on a hull in the hangar: its carbonite bay's levels (update163). */
  function slabsOf(entry) {
    if (!entry) return 0;
    const sys = entry.data?.systems;
    if (Array.isArray(sys)) return sys.filter(x => x?.type === 'carbonite').reduce((n, x) => n + (x.level ?? 1), 0);
    const L = (typeof SHIP_LAYOUTS !== 'undefined') ? SHIP_LAYOUTS[entry.key] : null;
    return (L?.rooms ?? []).filter(r => r.type === 'carbonite').length * (L?.systemLevels?.carbonite ?? 1);
  }
  /** How many men a job puts in your slabs. */
  const convictsOf = j => (j?.kind === 'convict' ? (j.convicts?.length ?? 0) : 0);
  /** The shortest run a job rides on: a convict job needs a prison, so two sectors (update213). */
  const jobReach = j => (j?.kind === 'convict' ? 2 : (j?.sector ?? 1));
  function _rollJob() {
    const r = Math.random();
    /* NO CONVICTS FOR A HANGAR WITH NO SLABS (update165, jj: „dodaj A”): with no
       carbonite bay on any hull you own, that share goes to the other two. */
    const slabs = (get().ships ?? []).some(e => slabsOf(e) > 0);
    if (r < 0.28 && slabs) return _rollConvict();
    if (r < 0.53) return _rollVip();
    const sector = Math.random() < 0.55 ? 1 : 2;
    const crates = Utils.randInt(1, 4);                       // 1-3
    const port = Utils.pick(JOB_PORTS);
    const pay = Math.round((30 + 50 * sector + 25 * crates + (port === 'any' ? 0 : 30)) / 5) * 5;
    const deposit = _deposit(pay);
    return { id: `j${Utils.uid()}`, kind: 'cargo', client: Utils.pick(JOB_CLIENTS), crates, port, sector,
             pay, deposit, fine: deposit, taken: false };
  }
  /** Taken ones stay; the rest of the board is new paper. */
  function _refreshJobs() {
    const b = get();
    const keep = (b.jobs ?? []).filter(j => j.taken);
    b.jobs = [...keep];
    while (b.jobs.length < Math.max(JOB_OFFERS, keep.length) && b.jobs.length < JOB_OFFERS) b.jobs.push(_rollJob());
    _commit();
  }
  function jobs() {
    const b = get();
    if (!Array.isArray(b.jobs)) _refreshJobs();
    return get().jobs.map(j => ({ ...j }));
  }
  /** The jobs office is shut in a new game until Harold's chapter (update299, js/story.js 'jobs'). */
  function jobsOpen() { return typeof Story === 'undefined' || Story.on('jobs'); }
  function takeJob(id) {
    const b = get(), j = (b.jobs ?? []).find(x => x.id === id);
    if (!jobsOpen()) return { ok: false, message: `The jobs office is shut — Harold opens it after ${typeof Story !== 'undefined' ? (Story.kick?.(Story.teacher('jobs')) ?? 'ACT I · CHAPTER 5') : 'ACT I · CHAPTER 5'}, THE PORT.` };   // by its number (update315)
    if (!j || j.taken) return { ok: false, message: 'No such job on the board.' };
    if (b.jobs.filter(x => x.taken).length >= JOB_MAX) return { ok: false, message: `${JOB_MAX} jobs already — drop one first.` };
    /* a job deeper than the contracts open to you waits (update253, the sector gate) */
    if (SECTOR_GATE.on && (j.sector ?? 1) > sectorsCleared() + 1)
      return { ok: false, message: `Sector ${j.sector} is not open yet — finish a ${(j.sector ?? 1) - 1}-sector contract first.` };
    const dep = depositOf(j);
    if (cc() < dep) return { ok: false, message: `${j.client} wants a ${dep} CC deposit — you have ${cc()} CC.` };
    if (dep > 0) spend(dep);
    j.taken = true; j.depositPaid = dep; _commit();
    const tail = dep > 0 ? ` Deposit ${dep} CC paid.` : '';
    return { ok: true, message: (j.kind === 'vip' ? `Taken: ${j.client} flies with you.`
      : j.kind === 'convict' ? `Taken: ${convictsOf(j)} convict${convictsOf(j) > 1 ? 's' : ''} for ${j.client} — they go into your slabs at launch.`
      : `Taken: ${j.client} — ${j.crates} sealed crate${j.crates > 1 ? 's' : ''}.`) + tail };
  }
  function dropJob(id) {
    const j = (get().jobs ?? []).find(x => x.id === id);
    if (!j || !j.taken) return { ok: false, message: 'Not taken.' };
    const back = j.depositPaid ?? 0;
    if (back > 0) earn(back);
    j.taken = false; delete j.depositPaid; _commit();
    return { ok: true, message: `Dropped: ${j.client}.${back > 0 ? ` Your ${back} CC deposit is back.` : ''}` };
  }
  /** Where a job's freight is going, in words. */
  function jobWhere(j) {
    const name = (typeof PORT_KIND_LABEL !== 'undefined' && PORT_KIND_LABEL[j.port]) || j.port;
    const kind = j.port === 'any' ? 'any port' : j.port === 'prison' ? 'the prison' : `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name}`;
    /* a convict job on the board: the prison is where the contract puts it (update213) */
    if (j.kind === 'convict' && j.state !== 'aboard' && !j.state) return `${kind}, sector 1 of 2 / 2 of 3`;
    return `${kind}, sector ${j.sector}`;
  }
  /** Does this port sign for it? */
  function jobFitsPort(j, station, sector) {
    if (j.port === 'prison') return !!station?.isPrison && j.sector === sector;     // convicts: the prison only (update163)
    return !!station && !station.blackMarket && !station.isPrison && j.sector === sector && (j.port === 'any' || station.type === j.port);
  }
  /** The jobs riding on this contract (a copy). */
  function runJobs() { return ((typeof Save !== 'undefined' && Save.getRun?.()?.jobs) || []).map(j => ({ ...j })); }

  /**
   * Docked at a port: every job aboard that this port signs for is handed
   * over — whole, it pays into the run's purse; short of a crate, it has
   * failed. Returns what happened, one line each, for the caller to say.
   */
  function deliverJobs(station, ship, sector) {
    const run = Save.getRun?.(); if (!run || !Array.isArray(run.jobs)) return [];
    const out = [];
    let scrap = run.scrap ?? 0;
    run.jobs.forEach(j => {
      if (j.state !== 'aboard' || !jobFitsPort(j, station, sector)) return;
      if (j.kind === 'convict') return;                          // handed over man by man at the intake (`handOver`)
      if (j.kind === 'vip') {                                   // a passenger walks off — alive, or the job is lost
        const man = (ship?.crew ?? []).find(c => c.isPassenger && c.jobId === j.id);
        if (man && man.alive) { ship.crew = ship.crew.filter(c => c !== man); j.state = 'delivered'; scrap += j.pay + (j.depositPaid ?? 0); out.push({ job: { ...j }, ok: true }); }
        else { j.state = 'failed'; j.why = j.why ?? 'he did not live to see the port'; out.push({ job: { ...j }, ok: false }); }
        return;
      }
      const crates = (ship?.cargo?.items ?? []).filter(it => it.meta?.jobId === j.id);
      crates.forEach(it => ship.cargo.remove(it));
      if (crates.length >= j.crates) { j.state = 'delivered'; scrap += j.pay + (j.depositPaid ?? 0); out.push({ job: { ...j }, ok: true }); }
      else { j.state = 'failed'; j.why = 'a crate was lost'; out.push({ job: { ...j }, ok: false }); }
    });
    if (out.length) Save.updateRun({ jobs: run.jobs, scrap });
    return out;
  }

  /** A passenger who has died: his job has failed, now (update162). Returns the
   *  jobs that turned, for the caller to say. */
  function passengerDeaths(ship) {
    const run = Save.getRun?.(); if (!run || !Array.isArray(run.jobs)) return [];
    const out = [];
    run.jobs.forEach(j => {
      if (j.kind !== 'vip' || j.state !== 'aboard') return;
      const man = (ship?.crew ?? []).find(c => c.isPassenger && c.jobId === j.id);
      if (man && man.alive) return;
      j.state = 'failed'; j.why = 'he died aboard'; out.push({ ...j });
    });
    if (out.length) Save.updateRun({ jobs: run.jobs });
    return out;
  }

  /** The karma a failed job costs. */
  function jobKarma(j) { if (j?.story) return 0; return j?.kind === 'vip' ? VIP_KARMA : j?.kind === 'convict' ? CONVICT_KARMA : JOB_KARMA; }   // a chapter's job weighs nothing on the scales (update299)

  /** A convict is out of the airlock (update163): his transport has failed. */
  function convictGone(jobId) {
    const run = Save.getRun?.(); const j = (run?.jobs ?? []).find(x => x.id === jobId);
    if (!j || j.state !== 'aboard') return null;
    j.state = 'failed'; j.why = 'a convict got away';
    Save.updateRun({ jobs: run.jobs });
    return { ...j };
  }

  /* ── THE PRISON'S INTAKE (update163) ─────────────────────────────────
   * Who in your slabs the intake will sign for here: a transport's convict
   * when this is his court's sector (paid as the job, once all of that job's
   * men are in), a man you caught (his bounty, now — the WANTED case closes as
   * it does at the bounty office). Another court's convict is refused. */
  function intakeRows(ship, sector) {
    const run = Save.getRun?.();
    return (ship?.prisoners ?? []).map(p => {
      const j = p.jobId ? (run?.jobs ?? []).find(x => x.id === p.jobId) : null;
      if (p.jobId) {
        const ok = !!j && j.state === 'aboard' && j.sector === sector;
        return { id: p.id, name: p.name, race: p.race ?? 'terra', kind: 'job', job: j ? { ...j } : null, pay: ok ? j.pay : 0,
                 ok, why: ok ? null : !j || j.state !== 'aboard' ? 'his job is over' : `for the prison in sector ${j.sector}` };
      }
      const w = p.wantedId && Save.wantedById ? Save.wantedById(p.wantedId) : null;
      return { id: p.id, name: p.name, race: w?.race ?? p.race ?? 'terra', kind: w ? 'wanted' : 'caught',
               pay: Math.max(0, Math.round(p.bounty ?? 0)), ok: true, why: null, wantedId: p.wantedId ?? null };
    });
  }
  /** Hand one over. Pays into the run's purse; a job is paid when its last man
   *  is in. Returns { ok, message, pay }. */
  function handOver(ship, pid, sector) {
    const row = intakeRows(ship, sector).find(r => r.id === pid);
    if (!row) return { ok: false, message: 'Nobody by that name in your slabs.' };
    if (!row.ok) return { ok: false, message: `The intake will not sign for ${row.name} — ${row.why}.` };
    ship.prisoners = ship.prisoners.filter(p => p.id !== pid);
    const run = Save.getRun?.();
    let pay = 0, message;
    if (row.kind === 'job') {
      const j = run.jobs.find(x => x.id === row.job.id);
      const left = ship.prisoners.filter(p => p.jobId === j.id).length;
      j.handed = (j.handed ?? 0) + 1;
      if (!left) {
        if (j.handed >= convictsOf(j)) { j.state = 'delivered'; pay = j.pay + (j.depositPaid ?? 0); message = `${row.name} is signed in — ${j.client} pays ${j.pay} CC${j.depositPaid ? ` and your ${j.depositPaid} CC deposit back` : ''}.`; }
        else { j.state = 'failed'; j.why = 'a convict got away'; message = `${row.name} is signed in — but the court is a man short: no pay.`; }
      } else message = `${row.name} is signed in — ${left} more for ${j.client}.`;
      Save.updateRun({ jobs: run.jobs, scrap: (run.scrap ?? 0) + pay });
    } else {
      pay = row.pay;
      if (row.wantedId && Save.deliverWanted) Save.deliverWanted(row.wantedId, pay);
      Save.updateRun({ scrap: (run?.scrap ?? 0) + pay });
      message = pay > 0 ? `${row.name} is signed in — ${pay} CC, the full bounty.` : `${row.name} is signed in.`;
    }
    return { ok: true, message, pay };
  }

  /**
   * The contract is over (home, lost, or out by the pod): every job not
   * delivered has failed — the fine from the CC (what there is of it), the
   * karma on the commander, the crates taken off the hull. New offers.
   */
  function settleJobs(ship = null, commander = null) {
    const run = Save.getRun?.();
    const report = [];
    (run?.jobs ?? []).forEach(j => {
      if (j.state === 'delivered') return;
      /* the deposit is the price of failing (update213); only an old save's job, taken
         before deposits, still pays its fine */
      const fine = j.depositPaid != null ? 0 : Math.min(cc(), j.fine ?? 0);
      if (fine > 0) spend(fine);
      if (commander && typeof Commander !== 'undefined' && Commander.shift) Commander.shift(commander, jobKarma(j));
      j.state = 'failed'; j.why = j.why ?? 'not delivered';
      report.push({ job: { ...j }, fine, lost: j.depositPaid ?? 0 });
    });
    if (ship?.cargo?.items) ship.cargo.items.filter(it => it.def?.tag === 'sealed').forEach(it => ship.cargo.remove(it));
    if (ship?.crew) ship.crew = ship.crew.filter(c => !c.isPassenger);     // a passenger leaves with his job, alive or not (update162)
    if (Array.isArray(ship?.prisoners)) ship.prisoners = ship.prisoners.filter(p => !p.jobId);   // the court takes its convicts back (update163)
    if (run?.jobs) Save.updateRun({ jobs: run.jobs });
    _refreshJobs();
    return report;
  }

  // ── Launch / return ─────────────────────────────────────

  /** Validate and pay for a loadout. On success the ship and the
   *  chosen crew LEAVE the base and the supplies are drawn from the
   *  warehouse. Returns everything the run needs to build itself. */
  /**
   * What the ship can be packed FROM.
   *
   * This used to BUILD a throwaway grid out of the fuel/missile counters
   * and the gun array every time it was called, which meant the packing
   * screen was editing a copy and the base had to reconcile the two
   * afterwards (holdCost/pruneHold, and the duplication bugs that came
   * with them). It is simply the shelf now: drag an item out and it is
   * out, because there is only one of it.
   *
   * `reserveFuel` is what the tank stepper has claimed. The canisters
   * stay on the shelf until LAUNCH actually draws them, so this only
   * needs to be honest about what is spoken for.
   */
  function storeGrid() { return warehouseGrid(); }

  /** What a packed hold is worth to the run, in plain units. */
  function holdCost(hold) {
    const cost = { fuel: 0, missiles: 0, guns: [] };
    (hold?.items ?? []).forEach(it => {
      const units = it.isStack ? it.qty : (it.def.amount ?? 0);
      if (it.def.kind === 'fuel')          cost.fuel     += units;
      else if (it.def.kind === 'missiles') cost.missiles += units;
      else if (it.def.kind === 'weapon' && it.meta) cost.guns.push(it.meta);
    });
    return cost;
  }

  /**
   * NOTHING TO PRUNE ANY MORE — kept as a no-op so old call sites and
   * tests keep working.
   *
   * The bug this used to paper over: pack a spare gun into the hold, walk
   * to the ARMOURY tab and fit that same gun to the hull, and you flew
   * with the gun twice — because the armoury array and the packed hold
   * were two independent records of one object. With a single store the
   * crate is either on the shelf or in the hold, so there is no second
   * record to fall out of step.
   */
  function pruneHold() { return []; }

  /* ── Yard repairs ──────────────────────────────────────
     A hull that came home holed used to stay holed until you found a
     station mid-run. The base is a shipyard; it can weld. */

  const HULL_REPAIR_PRICE = 4;         // CC per hull point, dearer than a port
  const PETS_START = 2;                // pens for animals, from day one

  /** {hp, cost} for a hangar entry, or null if it needs nothing. */
  function hullRepairQuote(shipIndex = 0) {
    const b = get();
    const entry = b.ships[shipIndex];
    if (!entry) return null;
    let sh;
    try {
      sh = entry.data ? Ship.deserialise(entry.data, true, 0, 0)
                      : new Ship(entry.key, true, 0, 0);
    } catch (e) { return null; }
    const missing = Math.max(0, sh.hullMax - sh.hull);
    if (missing <= 0) return null;
    return { hp: missing, cost: missing * HULL_REPAIR_PRICE,
             hull: sh.hull, hullMax: sh.hullMax };
  }

  /** Weld a hangar hull back to full, or as far as the CC stretches. */
  function repairHull(shipIndex = 0, hpWanted = Infinity) {
    const b = get();
    const entry = b.ships[shipIndex];
    if (!entry) return { ok: false, message: 'No hull in that berth.' };
    const q = hullRepairQuote(shipIndex);
    if (!q) return { ok: false, message: 'That hull is already sound.' };

    const affordable = Math.floor(cc() / HULL_REPAIR_PRICE);
    const hp = Math.min(q.hp, Math.floor(hpWanted), affordable);
    if (hp <= 0) return { ok: false, message: `Need ${HULL_REPAIR_PRICE} CC per hull point.` };

    const cost = hp * HULL_REPAIR_PRICE;
    spend(cost);
    // A factory-fresh entry has no saved data — materialise it so the
    // repair has somewhere to live.
    if (!entry.data) {
      const sh = new Ship(entry.key, true, 0, 0);
      entry.data = sh.serialise();
    }
    entry.data.hull = Math.min(q.hullMax, (entry.data.hull ?? q.hull) + hp);
    _commit();
    return { ok: true, cost, hp,
      message: `Welded ${hp} hull for ${cost} CC — now ${entry.data.hull}/${q.hullMax}.` };
  }

  /* ══ HER TANKS AT HOME (update201, jj 5.11: "statek przed wyjściem na
     kontrakt powinien mieć info, ile ma wodoru i powietrza w zbiornikach;
     jeżeli jest 0, nie powinien zostać wypuszczony; możliwość zatankowania
     przed wyprawą — coś na wzór w stoczniach; zlikwidujemy automatyczne
     załadowanie przed wyruszeniem"). The tanks are the hull's, kept in her
     record between runs; a factory-fresh hull's are dry. The HANGAR fills
     them: what the warehouse has in bottles, poured in for nothing, or the
     base's pump — He2 at the supply price, air by the 10 L, as at a port. */
  /** The gate (on in the game; the old test suites, written before it, open it). */
  const TANK_GATE = { on: true };
  function _tanked(entry) {
    if (!entry || typeof Tanks === 'undefined') return null;
    const sh = _materialise(entry);
    if (!entry.data?.tanks) sh.tanks = { air: 0, he2: 0 };
    Tanks.ensure(sh);
    return sh;
  }
  function shipTanks(shipIndex) {
    const sh = _tanked(get().ships[shipIndex]);
    if (!sh) return null;
    const k = (kind) => ({ amount: Tanks.amount(sh, kind), cap: Tanks.capacity(sh, kind), litres: Tanks.litres(sh, kind),
                           capLitres: Tanks.capLitres(sh, kind), space: Tanks.space(sh, kind) });
    return { he2: k('he2'), air: k('air') };
  }
  function tankPumpQuote(shipIndex, kind) {
    const t = shipTanks(shipIndex);
    if (!t) return { units: 0, cost: 0 };
    const units = Math.floor(t[kind].space + 1e-9);
    return { units, cost: kind === 'he2' ? units * PRICE.fuel : Math.ceil(units / 10 * BASE_AIR_PER_10) };
  }
  /** Fill her tanks: `how` 'pour' (bottles, free), 'he2' or 'air' (the pump).
   *  POUR takes from HER HOLD first, then the warehouse (update204, jj: "załadowałem
   *  wodór i tlen do magazynu statku i nie mogę zatankować"). `grids` — the live
   *  hold and shelf of the screen that asks ({ hold, store }); it commits them
   *  itself. Without them the saved ones are read and written back here. */
  function fillShipTanks(shipIndex, how, grids = null) {
    const entry = get().ships[shipIndex];
    const sh = _tanked(entry);
    if (!sh) return { ok: false, message: 'No such ship.' };
    let msg;
    if (how === 'pour') {
      const live = !!grids;
      const hold = live ? grids.hold : packedHold();
      const store = live ? grids.store : warehouseGrid();
      const out = { he2: 0, air: 0 }, from = new Set();
      for (const [kind, cargo] of [['he2', 'fuel'], ['air', 'air']]) {
        for (const [g, name] of [[hold, 'her hold'], [store, 'the warehouse']]) {
          if (!g) continue;
          const n = Math.min(Math.floor(Tanks.space(sh, kind) + 1e-9), g.countOf(cargo));
          if (n > 0) { out[kind] += Tanks.add(sh, kind, g.takeStack(cargo, n)); from.add(name); }
        }
      }
      if (!out.he2 && !out.air) {
        const has = [hold, store].reduce((a, g) => a + (g ? g.countOf('fuel') + g.countOf('air') : 0), 0);
        return { ok: false, message: has ? 'The tanks are full — the bottles stay where they are.' : 'No He2 or air bottles in her hold or the warehouse — buy He2 at SUPPLY, or use the pump.' };
      }
      if (!live) { if (store) commitWarehouse(store); if (hold) commitPackedHold(hold); }
      msg = `Poured from ${[...from].join(' and ')}: ${[out.he2 ? `+${out.he2 * TANKS.HE2_L} L He2` : '', out.air ? `+${Math.round(out.air)} L air` : ''].filter(Boolean).join(', ')} — the empty bottles thrown out.`;
    } else if (/^(step|full):(he2|air)$/.test(how)) {
      /* FROM THE STOCK, A LITTLE OR TO THE BRIM (update208, jj: "dwa przyciski: tankuj np. 10 L —
         ktoś kliknie kilka razy i się doładowuje — lub tankuj do pełna; oczywiście, jeżeli masz w
         magazynie zapasy"): her hold first, then the warehouse, as POUR */
      const [mode, kind] = how.split(':'), cargo = kind === 'he2' ? 'fuel' : 'air';
      const live = !!grids;
      const hold = live ? grids.hold : packedHold();
      const store = live ? grids.store : warehouseGrid();
      const step = kind === 'he2' ? 1 : 10;                              // 10 L: one He2, ten litres of air
      let want = Math.floor(Tanks.space(sh, kind) + 1e-9);
      if (mode === 'step') want = Math.min(want, step);
      const name = kind === 'he2' ? 'He2' : 'air';
      if (want <= 0) return { ok: false, message: `The ${name} tank is full.` };
      let got = 0;
      for (const g of [hold, store]) {
        if (!g || got >= want) continue;
        const n = Math.min(want - got, g.countOf(cargo));
        if (n > 0) got += Tanks.add(sh, kind, g.takeStack(cargo, n));
      }
      if (got <= 0) return { ok: false, message: `No ${name} in her hold or the warehouse — buy it at SUPPLY.` };
      if (!live) { if (store) commitWarehouse(store); if (hold) commitPackedHold(hold); }
      const L = kind === 'he2' ? got * TANKS.HE2_L : Math.round(got);
      msg = `${name === 'He2' ? 'He2' : 'Air'} tank: +${L} L from the stock.`;
    } else if (how === 'beg') {
      /* ASK FOR A LITTLE, FREE (update208, jj: "przycisk o darmowe — tylko wyłącznie, jeżeli nie masz
         nic w magazynie ani w bakach; ładuje tylko 50 L H2 i 100 L O₂") */
      const why = begRefusal(shipIndex, grids);
      if (why) return { ok: false, message: why };
      const t0 = { he2: Tanks.amount(sh, 'he2'), air: Tanks.amount(sh, 'air') };
      if (t0.he2 <= 0) Tanks.add(sh, 'he2', BEG.he2 / TANKS.HE2_L);
      if (t0.air <= 0) Tanks.add(sh, 'air', BEG.air);
      msg = `The base spares what it can: ${[t0.he2 <= 0 ? `${BEG.he2} L He2` : '', t0.air <= 0 ? `${BEG.air} L air` : ''].filter(Boolean).join(' and ')}. Free — this once.`;
    } else if (how === 'he2' || how === 'air') {
      const q = tankPumpQuote(shipIndex, how);
      const name = how === 'he2' ? 'He2' : 'air';
      if (q.units <= 0) return { ok: false, message: `The ${name} tank is full.` };
      if (cc() < q.cost) return { ok: false, message: `Need ${q.cost} CC to fill the ${name} tank.` };
      spend(q.cost);
      Tanks.add(sh, how, q.units);
      msg = how === 'he2' ? `He2 tank filled: +${q.units * TANKS.HE2_L} L for ${q.cost} CC.` : `Air tank filled: +${q.units} L for ${q.cost} CC.`;
    } else return { ok: false, message: 'Fill how?' };
    entry.data = sh.serialise();
    _commit();
    return { ok: true, message: msg };
  }
  /** What the base gives for nothing to a hull with dry tanks and no stock (update208). */
  const BEG = { he2: 50, air: 100 };
  /** Why the base will not give her any: null when it will. A kind it gives only when
   *  her tank of it is DRY and there is not one bottle of it in her hold or the warehouse. */
  function begRefusal(shipIndex, grids = null) {
    const t = shipTanks(shipIndex);
    if (!t) return 'No ship.';
    const hold = grids ? grids.hold : packedHold(), store = grids ? grids.store : warehouseGrid();
    const stock = (cargo) => [hold, store].reduce((a, g) => a + (g ? g.countOf(cargo) : 0), 0);
    const he2 = t.he2.amount <= 0 && stock('fuel') <= 0, air = t.air.amount <= 0 && stock('air') <= 0;
    if (he2 || air) return null;
    if (t.he2.amount <= 0 || t.air.amount <= 0) return 'You have the bottles — fill her from the stock.';
    return 'Her tanks are not dry — the base gives only to an empty hull.';
  }
  /** Why she may not leave yet: an empty tank. null when she may. */
  function tankRefusal(shipIndex) {
    const t = shipTanks(shipIndex);
    if (!t) return null;
    if (t.he2.amount <= 0 && t.air.amount <= 0) return 'Her He2 and air tanks are empty — fill them in the HANGAR.';
    if (t.he2.amount <= 0) return 'Her He2 tank is empty — she cannot jump. Fill it in the HANGAR.';
    if (t.air.amount <= 0) return 'Her air tank is empty — nobody breathes. Fill it in the HANGAR.';
    return null;
  }

  /** Why a chapter will not fly with these men (update312) — and this captain (update314): null when it will. */
  function crewRefusal(ch, crewIds = [], commanderId = undefined) {
    if (!ch) return null;
    /* ACT IV'S BOARD (update316, `needsHunt`): the bounty on the chapter's man taken before you leave */
    if (ch.needsHunt && typeof Save !== 'undefined' && typeof Story !== 'undefined' && Story.posterId) {
      const id = Story.posterId(ch), w = Save.wantedById?.(id);
      if (!Save.isHunted?.(id)) {
        const full = (Save.hunts?.() ?? []).length >= (Save.HUNT_MAX ?? 2);
        return `${ch.title} — take the bounty on ${w?.name ?? 'him'} first: ARCHIVE → WANTED, his poster, HUNT HIM.${full ? ` ${Save.HUNT_MAX ?? 2} hunts already: give one up there.` : ''}`;
      }
    }
    /* ACT III'S CHAIR (update314): a captain in it; with no point left to spend; who knows a special order; with a tablet on
       the board. `commanderId` undefined = not asked (a caller about the crew only). */
    if (commanderId !== undefined && (ch.needsCaptain || ch.needsNoPoints || ch.needsSpecial || ch.needsBoardTablet)) {
      const cap = commanderId ? (get().commanders ?? []).find(c => c.id === commanderId && !c.away) : null;
      if (!cap) return `${ch.title} flies with a captain in the chair — in LOADOUT, click one under STAYING HOME.`;
      if (ch.needsNoPoints && typeof Commander !== 'undefined' && Commander.pointsOwed(cap) > 0)
        return `${ch.title} — ${cap.name} has ${Commander.pointsOwed(cap)} point(s) to spend on THE CAPTAIN'S PATH first (PATH on their card in the MESS).`;
      if (ch.needsSpecial && typeof Commander !== 'undefined' && !(Commander.ordersFor(cap) ?? []).length)
        return `${ch.title} — ${cap.name} knows no special order yet: 6 points in a path on THE CAPTAIN'S PATH open one.`;
      if (ch.needsBoardTablet && typeof Chips !== 'undefined' && !(Chips.tablets(cap) ?? []).length)
        return `${ch.title} — no tablet on ${cap.name}'s board. In the MESS: KIT on their card, and drag it onto the board.`;
    }
    const men = (crewIds ?? []).map(id => (get().barracks ?? []).find(x => x.id === id)).filter(c => c && !c.isPet);
    if (ch.houses > 0) {
      const houses = new Set(men.map(c => c.race).filter(r => typeof CORP_DEFS !== 'undefined' && CORP_DEFS[r] && !CORP_DEFS[r].pet));
      if (houses.size < ch.houses)
        return `${ch.title} flies with hands of ${ch.houses} houses aboard — ${houses.size ? `${houses.size} picked (${[...houses].map(h => CORP_DEFS[h].label).join(', ')})` : 'nobody picked'}. Sign on more at a bar, or in the BARRACKS.`;
    }
    /* an old hand aboard (update313, OLD HANDS): a rank of `veteran` squares at least — crew.js rankLevelOf */
    if (ch.veteran > 0) {
      const best = Math.max(0, ...men.filter(c => !c.isRobot).map(c => (typeof rankLevelOf === 'function') ? rankLevelOf(c) : 0));
      if (best < ch.veteran)
        return `${ch.title} flies with an old hand aboard — a ${(typeof rankName === 'function') ? rankName(ch.veteran) : `rank ${ch.veteran}`} at least (the best picked: ${(typeof rankName === 'function') ? rankName(best) : best}).`;
    }
    if (ch.armed > 0) {
      const n = men.filter(c => !c.isRobot && typeof CrewArms !== 'undefined' && CrewArms.def(c.sidearm)).length;
      if (n < ch.armed)
        return `${ch.title} flies with ${ch.armed} hands armed at least — ${n} now. In LOADOUT drag a sidearm off the shelf onto a hand.`;
    }
    return null;
  }

  function launch({ shipIndex = 0, crewIds = [], commanderId = null, petId = null,
                    posts = null,
                    fuel = 0, missiles = 0,
                    mission = 'patrol', weapons = [], hold = null,
                    store: liveStore = null, story = null } = {}) {
    const b = get();
    const entry = b.ships[shipIndex];
    if (!entry) return { ok: false, message: 'Pick a ship first.' };
    if (!MISSIONS[mission]) return { ok: false, message: 'Pick a contract first.' };
    { const dry = TANK_GATE.on ? tankRefusal(shipIndex) : null; if (dry) return { ok: false, message: dry }; }   // update201
    /* AND THE MAN IN THE CHAIR HAS TO BE THE RIGHT MAN FOR IT. Checked
       at the LAUNCH, not only on the card: karma moves during a run, so
       a contract picked yesterday can be one he no longer qualifies
       for — and the reason is the card's own sentence, not a second
       way of saying it. */
    {
      const why = missionRefusal(MISSIONS[mission], null, story);
      if (why) return { ok: false, message: why };
    }
    /* A CHAPTER THAT FLIES A CARRIER (update301, chapter 8) flies one or not at all */
    {
      const ch = (story && typeof Story !== 'undefined') ? Story.chapterById(story) : null;
      if (ch?.needsCarrier && !Story.isDone(ch.id) && !(typeof SHIP_LAYOUTS !== 'undefined' && SHIP_LAYOUTS[entry.key]?.carrier))
        return { ok: false, message: `CHAPTER ${ch.n} flies a carrier — pick her in the HANGAR.` };
      /* a hull with the module it teaches (update315, Act I's SHIELDS, TWO KINDS OF GUN, THE CLOAK) */
      if (ch?.needsModule && !Story.isDone(ch.id) && !shipHas(shipIndex, ch.needsModule))
        return { ok: false, message: `${ch.title} flies a hull with ${(SYSTEM_DEFS[ch.needsModule]?.label ?? ch.needsModule).toLowerCase()} — pick her in the HANGAR.` };
      /* ACT II'S CHAPTERS WITH A CREW TO PICK (update312): who flies is the lesson — three houses (FOUR HOUSES), two hands
         armed (STEEL IN EVERY HAND). Read off the men picked, before anything has left the base. */
      const why = (ch && !Story.isDone(ch.id)) ? crewRefusal(ch, crewIds, commanderId ?? null) : null;   // the captain too (update314)
      if (why) return { ok: false, message: why };
    }

    /* THE HOLD IS ALREADY PACKED — those items physically left the shelf
       when the player dragged them across, so there is nothing to deduct
       for them here.

       AND THERE IS NO TANK LEFT TO FILL (update39). He2 used to be the
       last thing that left the shelf as loose UNITS and arrived as a
       counter — which is precisely why a ship could jump with an empty
       hold. Cells are cargo now, exactly like warheads: if the player
       wants fuel, he packs it. The `fuel` argument is ignored and kept
       only so old call sites and saves do not throw. */
    /* Take the CALLER'S shelf if it has one. BaseScreen holds the live
       grid the player has been dragging out of; re-reading it from the
       save here would resurrect everything they just packed, because the
       save still has it. The one store only stays one store if everybody
       works on the same copy of it. */
    /* THE JOBS GO ABOARD (update161): a taken job whose port this run reaches
       puts its sealed crates in the hold; a crate that does not fit refuses the
       launch before anything has left the base. A job for a farther sector
       stays on the board, taken, for a longer run. */
    const jobsOut = [];
    {
      const reach = MISSIONS[mission].sectors ?? 1, placed = [];
      /* THE CONVICTS NEED SLABS (update163): one each, on this hull. */
      const goes = (x) => x.taken && jobReach(x) <= reach && (x.kind !== 'convict' || SectorMap.prisonSector?.(reach) != null);
      const men = (b.jobs ?? []).filter(goes).reduce((n, j) => n + convictsOf(j), 0);
      if (men > slabsOf(entry)) return { ok: false, message: `${men} convict${men > 1 ? 's' : ''} to carry and ${slabsOf(entry)} carbonite slab${slabsOf(entry) === 1 ? '' : 's'} on this hull — fit a bay, or drop the job at DISPATCH.` };
      for (const j of (b.jobs ?? []).filter(goes)) {
        for (let k = 0; k < (j.crates ?? 0); k++) {
          const it = new CargoItem('sealed_crate', { jobId: j.id, client: j.client });
          if (!hold || !hold.autoPlace(it)) {
            placed.forEach(p => hold?.remove(p));
            return { ok: false, message: `No room in the hold for ${j.client}'s ${j.crates} sealed crate${j.crates > 1 ? 's' : ''} — make room, or drop the job at DISPATCH.` };
          }
          placed.push(it);
        }
        jobsOut.push({ ...j, state: 'aboard', sector: j.kind === 'convict' ? SectorMap.prisonSector(reach) : j.sector });
      }
      /* THE CHAPTER'S OWN JOB (update299, chapter 4): Harold's sealed crate, no deposit, no fine, for a port the
         map is bound to have (update213 reads the run's jobs) — aboard like any job's, or the launch is refused. */
      const chap = (story && typeof Story !== 'undefined') ? Story.chapterById(story) : null;
      if (chap?.job && chap.mission === mission && !Story.isDone(chap.id)) {
        /* a passenger (update313, Act II chapter 6): no crate — she boards at the start (game.js `_boardPassenger`) */
        const vip = chap.job.kind === 'vip';
        /* the court's convict (update316, Act IV's THE PENAL BLOCK): no crate — he goes into a slab at the start (game.js
           `_boardConvicts`), for the Penal Block of the sector the contract puts it in; a slab for each, or no launch */
        const con = chap.job.kind === 'convict';
        if (con) {
          const mine = (chap.job.convicts ?? []).length, have = slabsOf(entry) - men;      // the DISPATCH jobs' men took theirs first
          if (mine > have) return { ok: false, message: `${chap.title} carries ${mine} convict${mine > 1 ? 's' : ''} and this hull has ${Math.max(0, have)} carbonite slab${have === 1 ? '' : 's'} free — pick one with a bay in the HANGAR${men ? ', or drop a convict job at DISPATCH' : ''}.` };
        }
        const sj = { id: `story_${chap.id}`, kind: vip ? 'vip' : con ? 'convict' : 'cargo', story: chap.id, client: chap.job.client, crates: (vip || con) ? 0 : (chap.job.crates ?? 1),
                     ...(vip ? { race: chap.job.race ?? 'aquarius' } : {}),
                     ...(con ? { convicts: (chap.job.convicts ?? []).map(c => ({ ...c })) } : {}),
                     port: chap.job.port ?? 'any', sector: con ? (SectorMap.prisonSector?.(MISSIONS[mission]?.sectors ?? 2) ?? 1) : 1,
                     pay: chap.job.pay ?? 0, deposit: 0, fine: 0, depositPaid: 0, taken: true };
        for (let k = 0; k < sj.crates; k++) {
          const it = new CargoItem('sealed_crate', { jobId: sj.id, client: sj.client });
          if (!hold || !hold.autoPlace(it)) {
            placed.forEach(p => hold?.remove(p));
            return { ok: false, message: `No room in the hold for ${sj.client}'s sealed crate — make room first.` };
          }
          placed.push(it);
        }
        jobsOut.push({ ...sj, state: 'aboard' });
      }
    }
    b.jobs = (b.jobs ?? []).filter(j => !jobsOut.some(o => o.id === j.id));

    const g = liveStore ?? warehouseGrid();

    // Spare guns the player marked to bring along leave the shelf too.
    const carried = [];
    if (g) {
      const crates = _gunCrates(g);
      [...weapons].sort((a, b2) => b2 - a).forEach(i => {
        const crate = crates[i];
        if (crate) { g.remove(crate); carried.push(crate.meta); }
      });
    }
    if (g) commitWarehouse(g);

    // Pull the crew first so a bad id can't half-commit the launch
    const roster = [];
    crewIds.forEach(id => {
      const c = b.barracks.find(x => x.id === id);
      if (c) roster.push(c);
    });
    roster.forEach(c => removeCrew(c.id));

    /* THE COMMANDER IS OPTIONAL (update43) — a contract flies fine
       without one. An id that does not name a commander who is HOME is
       simply dropped: better to launch captainless than to sail with a
       ghost, or with somebody already out on another hull. */
    let flying = commanderId ? (get().commanders ?? []).find(c => c.id === commanderId && !c.away) : null;
    if (flying && chairRefusal(flying)) flying = null;          // another house's captain stays in the mess (update327)

    /* ONE ANIMAL PER HULL (update45), whatever the pens hold. A second
       cat would just halve the work of the first, and the decision the
       pen is meant to create is "do I take one at all". */
    let pet = null;
    if (petId) {
      const rec = (b.pets ?? []).find(p => p.id === petId);
      if (rec) { pet = rec; b.pets = b.pets.filter(p => p.id !== petId); }
    }

    const packedGuns = holdCost(hold).guns;
    /* WHAT WENT OUT LAST TIME (update54).
       The hangar screen used to reset to hull 0 and re-tick the first
       four names in the barracks EVERY time the base opened, so a
       player who flew the Horus with a hand-picked crew came home to
       the starter scout and a roster somebody else had chosen. Worse,
       the list order shifts as people are hired and lost, so the "first
       four" were not even the same four twice — that is the ticking and
       unticking by itself the player saw.
       Two remembered facts, written at the one moment the choice is
       final, and read back as a DEFAULT the player can still change.
       The hull is remembered by KEY, not index: she is spliced out of
       the hangar for the flight and pushed back on the end when she
       docks, so no index survives the trip. */
    b.lastShipKey = b.ships[shipIndex]?.key ?? null;
    b.lastCrew    = roster.map(c => c.id);
    const ship = checkoutShip(shipIndex);
    b.lastMission = mission;
    b.packedHold = null;             // it is aboard now, not waiting
    b.holding = [];                  // the yard takes the men in the cells away (update160)
    _commit();

    return {
      ok: true,
      ship,
      crew: roster,
      commanderId: flying ? flying.id : null,
      pet,
      // Both ride in containers in `hold` now — see above.
      fuel: 0,
      missiles: Math.floor(missiles),
      spareGuns: carried,
      hold: hold ? hold.serialise() : null,
      packedGuns,
      mission: MISSIONS[mission],
      /* the chapter flown (update297): only one still open, and only on its own contract */
      story: (story && typeof Story !== 'undefined' && Story.chapterById(story)?.mission === mission && !Story.isDone(story)) ? story : null,
      jobs: jobsOut,                  // the jobs aboard (update161)
      /* Where the player posted each man in the loadout (update113) —
         only men who are actually flying. */
      // (Object keys are strings; crew ids may be numbers — compare as strings.)
      posts: posts ? Object.fromEntries(Object.entries(posts)
        .filter(([id]) => roster.some(c => String(c.id) === String(id)))) : null,
    };
  }

  /** Contract complete and docked. Everything aboard is banked, up
   *  to capacity; overflow is reported so the UI can say so. */
  function returnFromRun({ shipEntry = null, crew: crewData = [], fuel = 0, missiles = 0, cc: ccEarned = 0 } = {}) {
    const report = { fuelStored: 0, fuelLost: 0, mslStored: 0, mslLost: 0,
                     crewStored: 0, crewTurnedAway: 0, shipStored: false, cc: 0,
                     rescued: 0,
                     bounty: 0, prisoners: 0, bodies: 0, wanted: 0,
                     buried: 0, buriedUnknown: 0, burialKarma: 0 };
    // A hull back in the yard goes cold (update92): heat is a contract's.
    if (shipEntry?.data) shipEntry.data.heat = 0;

    /* THE SPARE-GUN SPECIAL CASE IS GONE (update75). It emptied
       `shipEntry.data.weaponCargo` onto the armoury shelf — a rule
       written just for guns, because guns were the one thing aboard
       that did not live in the hold. They live in the hold now, and
       the hold is sorted onto the shelf at the dock like everything
       else, so the general rule already does this. Deleting the
       special case is the fix; adding a second one would have been
       the bug.

       `report.gunsStored` went with it. It was counted here and read
       NOWHERE — not by the outcome screen, not by a test. A number
       nobody looks at is not a report, it is a place for two truths to
       disagree in private. */

    if (ccEarned > 0) { earn(ccEarned); report.cc = Math.round(ccEarned); }

    /* ── THE BOUNTY OFFICE (update63) ──────────────────────
     *
     * Prisoners and bagged bodies are paid out HERE, at the dock, and
     * are removed from the hull as they are paid — one place where a
     * man stops being cargo and becomes CC. Leaving them on the hull
     * and paying elsewhere would let the same man be handed in twice,
     * which is the shape of every double-count bug in this file's
     * history.
     */
    if (shipEntry && shipEntry.data) {
      const d = shipEntry.data;
      /* THE HOLDING CELLS (update160, jj: "dekoracja, ewentualnie animacja, jak
         ktoś tam zamknięty jest"): the men handed over this time sit in the
         marshal's cells until the next contract leaves. Their house is read
         off the poster before it comes down. Up to four, two to a cell. */
      get().holding = (d.prisoners ?? []).slice(0, 4).map(p => ({
        name: p.name ?? 'Prisoner', race: (p.wantedId && Save.wantedById?.(p.wantedId)?.race) || p.race || 'terra' }));
      (d.prisoners ?? []).forEach(p => {
        const paid = Math.max(0, Math.round(p.bounty ?? 0));
        if (paid > 0) earn(paid);
        report.bounty += paid;
        report.prisoners++;
        /* AND THE CASE IS CLOSED (update64). Handing the man over is
           what takes him off the list — not killing him, and not
           bagging him. `deliverWanted` is a no-op for an id that is
           not on the list any more, which is what makes docking the
           same hull twice pay nothing the second time. */
        if (p.wantedId) { Save.deliverWanted(p.wantedId, paid); report.wanted++; }
      });
      d.prisoners = [];

      // Bagged bodies ride in the hold, and each bag carries its own price.
      const hold = d.cargo;
      if (hold && Array.isArray(hold.items)) {
        const bags = hold.items.filter(it =>
          (CARGO_ITEMS[it.defKey]?.tag) === 'body');
        bags.forEach(it => {
          /* ── TWO REASONS TO BE IN A BAG (update65) ──────────
           *
           * One item, one shelf, one loop — and two entirely
           * different things at the till. A man you brought in for
           * money is paid for. One of YOUR OWN is buried: no CC, and
           * the karma the burial is worth. Splitting these into two
           * cargo items would have been two shapes for one rule and
           * a second place for the dock to forget about.
           */
          /* ONE OF THEIRS, BURIED UNMARKED (update93). No CC, no
             name on the hill — a little karma for doing it at all. */
          if (it.meta?.enemyBody) {
            report.buriedUnknown++;
            Save.addUnknownGrave?.();   // an NN stone on the hill (update93a)
            if (typeof Commander !== 'undefined' && Commander.active && Commander.active()) {
              Commander.shift(Commander.active(), Ship.UNKNOWN_BURIAL_KARMA);
              report.burialKarma += Ship.UNKNOWN_BURIAL_KARMA;
            }
            return;
          }
          if (it.meta?.crewBody) {
            report.buried++;
            if (typeof Commander !== 'undefined' && Commander.active && Commander.active()) {
              Commander.shift(Commander.active(), Ship.BURIAL_KARMA);
              report.burialKarma += Ship.BURIAL_KARMA;
            }
            /* THE MEMORIAL ALREADY KNOWS HE DIED — `addToGraveyard`
               fires the moment a man is killed, not when he is buried.
               What it does not know is that he came HOME, so that is
               the field written here. A second list of "the buried"
               beside the graveyard would be the same men twice. */
            Save.markBuried?.(it.meta.crewId, it.meta.name);
            return;
          }
          const paid = Math.max(0, Math.round(it.meta?.bounty ?? CARGO_ITEMS[it.defKey]?.value ?? 0));
          if (paid > 0) earn(paid);
          report.bounty += paid;
          report.bodies++;
          if (it.meta?.wantedId) {
            Save.deliverWanted(it.meta.wantedId, paid); report.wanted++;
          }
        });
        hold.items = hold.items.filter(it => !bags.includes(it));
      }
    }

    // He2 left in the TANK comes home as canisters; warheads as racks.
    // Whatever the shelf cannot hold is lost, and the UI says so.
    report.fuelStored = store('fuel', fuel);
    report.fuelLost   = Math.max(0, Math.floor(fuel) - report.fuelStored);
    report.mslStored  = store('missiles', missiles);
    report.mslLost    = Math.max(0, Math.floor(missiles) - report.mslStored);

    crewData.forEach(c => {
      /* ── PEOPLE YOU BROUGHT OUT OF SOMEBODY'S CELL (update72) ──
       *
       * Counted on the way into the barracks, where every other hand
       * is counted, because that is what they are now: a rescued man
       * is a hand, and the flag only ever says how he got here. The
       * karma for it is paid by the caller, which is the one place
       * that still has the commander in the chair. */
      if (c && c.rescued) report.rescued++;
      if (addCrew(c)) report.crewStored++;
      else report.crewTurnedAway++;
    });

    // `true` — she is coming home, not being bought. See storeShip.
    if (shipEntry) shipEntry.flown = true;                 // she has been out (update208: 'veteran' is for her, not for a filled tank)
    if (shipEntry) report.shipStored = storeShip(shipEntry, true);
    return report;
  }

  /** A run ended badly (or was abandoned). The checked-out hull and
   *  everyone aboard simply never come back — nothing to do but say
   *  so. Kept as a named call so the intent is obvious at the call site. */
  function loseRun() { /* the hangar/barracks were emptied at launch */ }

  function missions() { return Object.values(MISSIONS); }
  function catalog()  { return Object.values(SHIP_CATALOG); }

  return {
    get, cc, earn, spend,
    holding: () => [...(get().holding ?? [])],          // the men in the marshal's cells (update160)
    JOB_MAX, JOB_OFFERS, JOB_KARMA, VIP_KARMA, JOB_DEPOSIT, depositOf, jobReach, passengerDeaths, jobs, takeJob, dropJob, jobWhere, jobFitsPort, runJobs, deliverJobs, settleJobs,
    CONVICT_KARMA, convictsOf, slabsOf, jobKarma, convictGone, intakeRows, handOver,
    warehouseCap, barracksCap, shipSlots,
    supply, store, take, buySupply, unitPrice, SHOP_UNIT, SHOP_LITRES,
    warehouseGrid, commitWarehouse, storeCols, storeRows, shelfCanGrow,
    packedHold, commitPackedHold,
    stashCols, stashRows, stashGrid, commitStash,
    crew, addCrew, removeCrew, hireRecruit, recruitPrice, adoptCat,
    ships, buyShip, checkoutShip, storeShip, sellShip,
    armoury, storeWeapon, sellWeapon, weaponValue,
    takenNames, renameCrew,
    installWeapon, uninstallWeapon, shipWeapons, shipSlotCount,
    upgradeCost, buyUpgrade,
    messCap, messLevel, messCost, buyMess,
    petCap, petLevel, pets, petById, addPet, losePet, savePet,
    commanders, commanderById, promote, promotable, saveCommander, loseCommander,
    launch, returnFromRun, loseRun,
    storeGrid, holdCost, pruneHold,
    sidearmsOnShelf, armCrew, disarmCrew, armCrewFrom, disarmCrewTo,          // update174, update210
    giveHeliumGift, HELIUM_GIFT,                    // update181
    CRATE_TIERS, CRATE_STOCK, crates, awardCrate, openCrate,   // update352: the reward crates
    giveStarterCaptain,                             // update278
    corp, setCorp, chairRefusal, starterEntry,      // update327; starterEntry update329
    giftApprentice,                                 // update311
    giftSidearm, crewRefusal,                       // update312
    giftItem,                                       // update313
    giftLevel,                                      // update314
    shipHas, canFitModule, fitModule, giftHull,     // update315
    BAY_HANGAR_COST, bayHangarOffer, fitBayHangar,  // update347
    get CHAIR_HELD() { return _chairHeld(); },      // update310 (a getter since update313: the act is Story's)
    giveRecordGift, RECORD_GIFT,                    // update182
    hullRepairQuote, repairHull, HULL_REPAIR_PRICE,
    shipTanks, tankPumpQuote, fillShipTanks, tankRefusal, TANK_GATE, begRefusal, BEG,
    missions, catalog,
    PRICE,
    LUNAR, clock, advanceClock, nightLevel, sunPath,        // update294
    meiSaid, setMei, meiSeen,                               // update294
    chronicle, chronicleIds, notePage, readPage, unreadPages,       // update296
    jobsOpen,                                                       // update299
    carriersOpen, giftCarrier,                                      // update301
    MEI_PRICE, meiAsked, meiAskBlock, askMei,
    haroldSaid, setHarold,                                  // update295
  };
})();

// Classic scripts keep top-level `const` in the script's lexical scope,
// NOT on window — so a loader cannot tell whether this file ran. Publish
// explicitly so game.js can detect a stale index.html and self-heal.
if (typeof window !== 'undefined') {
  window.Base = Base;
  window.SHIP_CATALOG = SHIP_CATALOG;
  window.HOUSE_YARDS = HOUSE_YARDS; window.houseOfHull = houseOfHull;   // update329
  window.MISSIONS = MISSIONS;
  window.missionRefusal = missionRefusal;
  window.SECTOR_GATE = SECTOR_GATE; window.sectorsCleared = sectorsCleared;
}
