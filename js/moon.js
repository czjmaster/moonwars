/* ============================================================
   MOON — the war for a moon, as data and rules (update328)

   jj 12.12 23:26 / 13.12 02:11 / 02:20: „Mapa księżyca à la Dune 2 —
   zbliżenie, sektory/terytoria, misje oczyszczają teren, przejęcie;
   Akt I = przejęcie dużego sektora”; „jeden neutralny, a 2 są wrogie
   zawsze, wrogowie nie mogą odbić terenów”; „akty zrobimy na misje
   sektorowe … chodzi o zdobycie całego księżyca”; „He3 zbiera się
   harvesterami z powierzchni — kopalnie nie mają He3, tylko innych
   minerałów”; „nowe statki odblokowują się za dokończenie aktu”;
   „info o księżycu: grawitacja, temperatura, słońce, cień … zagrożenia:
   mikrometeoryty częste, brak mgławicy, bardzo rzadkie asteroidy”.

   NOTHING HERE IS SAVED. A territory is taken when every chapter of
   it is flown (Story.isDone), a hull is for sale when its act is
   flown, the active mission is the territory that holds Story.next().
   One truth — the story's — so an old save shows the moon it earned
   without a line of migration, and no second record can disagree.

   Drawing lives in moonview.js.
   ============================================================ */

'use strict';

const Moon = (() => {
  /* HOW OFTEN — the words the info panel says, and the factor the
     sector map puts on that kind of node (map.js `_pickNodeType`). */
  const HAZARD_LEVELS = {
    none:        { label: 'NONE',       pips: 0, factor: 0 },
    'very rare': { label: 'VERY RARE',  pips: 1, factor: 0.34 },
    rare:        { label: 'RARE',       pips: 2, factor: 0.67 },
    normal:      { label: 'NORMAL',     pips: 3, factor: 1 },
    frequent:    { label: 'FREQUENT',   pips: 4, factor: 2 },
  };
  /** The three dangers there are today, in the order the panel lists them. */
  const HAZARD_KINDS = [
    { key: 'micro',     label: 'MICROMETEORITES' },
    { key: 'nebula',    label: 'NEBULAE' },
    { key: 'asteroids', label: 'ASTEROIDS' },
  ];

  /** What a kind of ground is, and what it gives a cycle (a contract flown home). */
  const TERRAIN = {
    CITY:     { label: 'CITY',          he3: 0, blurb: 'people, docks, a market' },
    INDUSTRY: { label: 'INDUSTRY',      he3: 0, blurb: 'foundries and yards' },
    MINES:    { label: 'MINES',         he3: 0, blurb: 'ore and minerals — no He3 underground' },
    HARVEST:  { label: 'HARVEST FIELD', he3: 2, blurb: 'harvesters skim He3 off the regolith' },
    PORT:     { label: 'PORT',          he3: 0, blurb: 'a landing field and its beacons' },
  };

  /* WHO HOLDS WHAT. Your house is jj's pick (Base.corp()); one of the other
     three stands aside, the other two are always at war with you. */
  const NEUTRAL_OF = { aquarius: 'pegasus', pegasus: 'aquarius', terra: 'aquarius', phoenix: 'pegasus' };

  /* LUNA. Real numbers (NASA fact sheet) and real places — lat/lon in degrees,
     0/0 the middle of the face that always looks at Earth, east positive. Every
     chapter of every act is in exactly one territory (sections 516 checks). */
  const MOONS = {
    luna: {
      key: 'luna', name: 'LUNA', sub: 'Earth\'s moon · one face always to the ruin',
      info: [
        ['GRAVITY',      '1.62 m/s² · 0.17 g'],
        ['SURFACE',      '+127 °C in sun · −173 °C in shadow'],
        ['SUN · SHADOW', '14.8 days of light, 14.8 of night'],
        ['DAY',          '29.5 Earth days, dawn to dawn'],
        ['ORBIT',        '27.3 days round Earth · 384 400 km'],
        ['ROTATION',     'locked — the same face to Earth'],
        ['AXIAL TILT',   '1.5° · orbit 5.1° to the ecliptic'],
        ['RADIUS',       '1 737 km'],
        ['ATMOSPHERE',   'none — a trace exosphere'],
      ],
      hazards: { micro: 'frequent', nebula: 'none', asteroids: 'very rare' },
      sectors: [
        { id: 'tranq', name: 'MARE TRANQUILLITATIS', role: 'home', territories: [
          { id: 'tranq_base', name: 'TRANQUILLITY BASE', type: 'CITY',    lat: 0.7,  lon: 23.5, chapters: [] },
          { id: 'tranq_ser',  name: 'MARE SERENITATIS',  type: 'HARVEST', lat: 26,   lon: 17.5, chapters: [] },
        ] },
        { id: 'imbrium', name: 'MARE IMBRIUM', role: 'enemyA', act: 1, territories: [
          { id: 'imb_arch',  name: 'ARCHIMEDES',    type: 'INDUSTRY', lat: 29.7, lon: -4,    chapters: ['ch1', 'ch2'] },
          { id: 'imb_plato', name: 'PLATO RIM',     type: 'PORT',     lat: 51.6, lon: -9.3,  chapters: ['ch3', 'a1sh'] },
          { id: 'imb_irid',  name: 'SINUS IRIDUM',  type: 'HARVEST',  lat: 44.1, lon: -31.5, chapters: ['ch4', 'ch5'] },
          { id: 'imb_lamb',  name: 'LAMBERT FIELD', type: 'HARVEST',  lat: 25.8, lon: -21,   chapters: ['ch6', 'ch8'] },
          { id: 'imb_timo',  name: 'TIMOCHARIS',    type: 'MINES',    lat: 26.7, lon: -13.1, chapters: ['a1ar', 'a1ck'] },
          { id: 'imb_cass',  name: 'CASSINI',       type: 'CITY',     lat: 40.2, lon: 4.6,   chapters: ['ch9'] },
        ] },
        { id: 'procel', name: 'OCEANUS PROCELLARUM', role: 'enemyA', act: 2, territories: [
          { id: 'pro_kepl',  name: 'KEPLER',        type: 'CITY',     lat: 8.1,  lon: -38,   chapters: ['a2c1', 'a2c2'] },
          { id: 'pro_aris',  name: 'ARISTARCHUS',   type: 'MINES',    lat: 23.7, lon: -47.4, chapters: ['a2c3', 'a2c4'] },
          { id: 'pro_mari',  name: 'MARIUS HILLS',  type: 'HARVEST',  lat: 13.3, lon: -55,   chapters: ['a2c5'] },
          { id: 'pro_rein',  name: 'REINER GAMMA',  type: 'HARVEST',  lat: 7.5,  lon: -59,   chapters: ['a2c6'] },
          { id: 'pro_grim',  name: 'GRIMALDI',      type: 'INDUSTRY', lat: -5.2, lon: -68.6, chapters: ['a2c7'] },
          { id: 'pro_cope',  name: 'COPERNICUS',    type: 'PORT',     lat: 9.6,  lon: -20.1, chapters: ['a2c8', 'a2c9'] },
        ] },
        { id: 'nubium', name: 'MARE NUBIUM', role: 'enemyB', act: 3, territories: [
          { id: 'nub_bull',  name: 'BULLIALDUS',    type: 'MINES',    lat: -20.7, lon: -22.2, chapters: ['a3c1', 'a3c2'] },
          { id: 'nub_rupe',  name: 'RUPES RECTA',   type: 'INDUSTRY', lat: -22,   lon: -7.8,  chapters: ['a3c3'] },
          { id: 'nub_ptol',  name: 'PTOLEMAEUS',    type: 'CITY',     lat: -9.3,  lon: -1.9,  chapters: ['a3c4'] },
          { id: 'nub_gass',  name: 'GASSENDI',      type: 'HARVEST',  lat: -17.5, lon: -40,   chapters: ['a3c5'] },
          { id: 'nub_camp',  name: 'CAMPANUS',      type: 'HARVEST',  lat: -28,   lon: -27.8, chapters: ['ch7'] },
          { id: 'nub_frau',  name: 'FRA MAURO',     type: 'PORT',     lat: -6,    lon: -17,   chapters: ['a3c7'] },
        ] },
        { id: 'austral', name: 'SOUTH POLE', role: 'enemyB', act: 4, territories: [
          { id: 'sp_tycho',  name: 'TYCHO',         type: 'CITY',     lat: -43.3, lon: -11.2, chapters: ['a4c1'] },
          { id: 'sp_clav',   name: 'CLAVIUS',       type: 'INDUSTRY', lat: -58.4, lon: -14.4, chapters: ['a4c2'] },
          { id: 'sp_mor',    name: 'MORETUS',       type: 'MINES',    lat: -70.6, lon: -5.5,  chapters: ['a4c3'] },
          { id: 'sp_shack',  name: 'SHACKLETON',    type: 'HARVEST',  lat: -89.7, lon: 0,     chapters: ['a4c4'] },
          { id: 'sp_amund',  name: 'AMUNDSEN',      type: 'HARVEST',  lat: -84.5, lon: 82.8,  chapters: ['a4c5'] },
          { id: 'sp_schr',   name: 'SCHRÖDINGER',   type: 'PORT',     lat: -75,   lon: 132,   chapters: ['a4c6'] },
        ] },
        /* the far side — the house that stands aside; not yours to take, and not counted in "the whole moon" (jj 02:20) */
        { id: 'farside', name: 'THE FAR SIDE', role: 'neutral', territories: [
          { id: 'fs_mosc',   name: 'MARE MOSCOVIENSE', type: 'PORT',     lat: 27,  lon: 147,  chapters: [] },
          { id: 'fs_kor',    name: 'KOROLEV',          type: 'CITY',     lat: -4,  lon: -157, chapters: [] },
          { id: 'fs_tsio',   name: 'TSIOLKOVSKIY',     type: 'INDUSTRY', lat: -20, lon: 129,  chapters: [] },
        ] },
      ],
    },
  };

  /* HULLS FOR SALE BY ACT (jj 02:20: „za zrobienie i dokończenie aktu”) — since update329 each house's own line
     (base.js HOUSE_YARDS); this is your house's, read when asked. The free starter is never locked. */
  function shipUnlockAct() { const y = _yard(); return y ? { ...y.line } : {}; }
  function _yard() { return typeof HOUSE_YARDS !== 'undefined' ? HOUSE_YARDS[houses().mine] ?? null : null; }

  // ── lookups ──────────────────────────────────────────────
  function get(key = 'luna') { return MOONS[key] ?? null; }
  function keys() { return Object.keys(MOONS); }
  function sectors(key = 'luna') { return get(key)?.sectors ?? []; }
  function territories(key = 'luna') { return sectors(key).flatMap(s => s.territories.map(t => ({ ...t, sector: s }))); }
  function territoryById(id, key = 'luna') { return territories(key).find(t => t.id === id) ?? null; }
  function sectorOfAct(n, key = 'luna') { return sectors(key).find(s => s.act === n) ?? null; }

  // ── the houses ───────────────────────────────────────────
  function _corps() { return typeof CORP_KEYS !== 'undefined' ? CORP_KEYS : ['aquarius', 'pegasus', 'terra', 'phoenix']; }
  /** Yours, the one that stands aside, and the two at war with you. */
  function houses() {
    const all = _corps();
    let mine = null;
    try { mine = typeof Base !== 'undefined' && Base.corp ? Base.corp() : null; } catch (e) { mine = null; }
    if (!all.includes(mine)) mine = 'terra';            // before the pick: Terra's yard, where the game starts
    const neutral = NEUTRAL_OF[mine] ?? all.find(k => k !== mine);
    const [enemyA, enemyB] = all.filter(k => k !== mine && k !== neutral);
    return { mine, neutral, enemyA, enemyB };
  }
  /** The house a sector's role stands for, today. */
  function houseOfRole(role) {
    const h = houses();
    return role === 'home' ? h.mine : role === 'neutral' ? h.neutral : role === 'enemyA' ? h.enemyA : role === 'enemyB' ? h.enemyB : null;
  }
  function houseLabel(k) { return (typeof CORP_DEFS !== 'undefined' && CORP_DEFS[k]?.label) || (k ? k[0].toUpperCase() + k.slice(1) : '—'); }
  function houseColor(k) { return (typeof CORP_DEFS !== 'undefined' && CORP_DEFS[k]?.color) || '#9fb4d0'; }

  // ── who holds a territory ────────────────────────────────
  function _done(id) { try { return typeof Story !== 'undefined' && Story.isDone(id); } catch (e) { return false; } }
  /** Taken: home ground always; a chapter territory when every one of its chapters is flown. */
  function captured(t) {
    if (!t) return false;
    const role = t.sector?.role ?? sectors().find(s => s.territories.some(x => x.id === t.id))?.role;
    if (role === 'home') return true;
    if (role === 'neutral' || !t.chapters?.length) return false;
    return t.chapters.every(_done);
  }
  /** Who holds it now: you once it is taken, else the sector's house. Nobody takes it back (jj 02:11). */
  function owner(t) {
    if (captured(t)) return houses().mine;
    const s = t.sector ?? sectors().find(x => x.territories.some(y => y.id === t.id));
    return houseOfRole(s?.role);
  }
  /** THE ONE MISSION (jj 02:11: „mamy jedną misję aktywną”): the territory holding the next chapter. */
  function active(key = 'luna') {
    const ch = typeof Story !== 'undefined' && Story.next ? Story.next() : null;
    if (!ch) return null;
    return territories(key).find(t => t.chapters.includes(ch.id)) ?? null;
  }
  /** Drawn on the globe: your ground, the far side, and the one mission — the rest is still dark. */
  function visible(t, key = 'luna') {
    const role = t.sector?.role;
    if (role === 'home' || role === 'neutral') return true;
    if (captured(t)) return true;
    const a = active(key);
    return !!a && a.id === t.id;
  }
  /** What the war stands at: taken of the takeable (home and far side not counted). */
  function progress(key = 'luna') {
    const war = territories(key).filter(t => t.sector.role === 'enemyA' || t.sector.role === 'enemyB');
    const taken = war.filter(captured).length;
    return { taken, total: war.length, whole: taken === war.length && war.length > 0,
             he3: he3PerCycle(key),
             sectors: sectors(key).filter(s => s.act).map(s => ({ id: s.id, name: s.name, act: s.act, house: houseOfRole(s.role),
               taken: s.territories.filter(t => captured({ ...t, sector: s })).length, of: s.territories.length })) };
  }

  // ── the takings not yet shown (update330) ───────────────
  /* THE GLOBE SHOWS WHAT YOU TOOK (jj 13.12 21:36/22:28: „animacja przejęcia terenu — tak”): the one thing this file
     keeps — which taken grounds the globe has already played. A save that never had the list starts with everything it
     holds today counted as shown (no flood of old victories). */
  function _war(t) { return t.sector.role === 'enemyA' || t.sector.role === 'enemyB'; }
  function _shown(key = 'luna') {
    try {
      const b = Base.get();
      if (!Array.isArray(b.moonShown)) { b.moonShown = territories(key).filter(t => _war(t) && captured(t)).map(t => t.id); Save.save?.(); }
      return b.moonShown;
    } catch (e) { return null; }
  }
  /** Taken, and not yet played on the globe — in the order they were taken. */
  function pendingCaptures(key = 'luna') {
    const seen = _shown(key);
    if (!seen) return [];
    return territories(key).filter(t => _war(t) && captured(t) && !seen.includes(t.id));
  }
  function markShown(id, key = 'luna') {
    const seen = _shown(key);
    if (seen && !seen.includes(id)) { seen.push(id); try { Save.save?.(); } catch (e) { /* */ } }
  }

  // ── He3 ──────────────────────────────────────────────────
  /** He3 a contract home brings in from your harvest fields. */
  function he3PerCycle(key = 'luna') {
    return territories(key).filter(captured).reduce((n, t) => n + (TERRAIN[t.type]?.he3 ?? 0), 0);
  }
  /** THE HARVEST, AT THE DOCK (game.js `_dockAtBase`): the fields' He3 onto the warehouse shelf. */
  function harvest(key = 'luna') {
    const n = he3PerCycle(key);
    if (!n || typeof Base === 'undefined' || !Base.warehouseGrid) return { he3: n, stored: 0, lost: n };
    const g = Base.warehouseGrid();
    if (!g) return { he3: n, stored: 0, lost: n };
    const left = g.addStack('he3_ore', n);
    Base.commitWarehouse(g);
    return { he3: n, stored: n - left, lost: left };
  }

  // ── the hazards ──────────────────────────────────────────
  function hazards(key = 'luna') { return get(key)?.hazards ?? { micro: 'normal', nebula: 'normal', asteroids: 'normal' }; }
  function hazardLevel(kind, key = 'luna') { return HAZARD_LEVELS[hazards(key)[kind]] ?? HAZARD_LEVELS.normal; }

  // ── hulls ────────────────────────────────────────────────
  function _actDone(n) { try { return typeof Story !== 'undefined' && Story.actDone(n); } catch (e) { return false; } }
  /** Why the yard will not sell her — null when she is for sale. `house: true` — another house's hull, never on your yard. */
  function shipLock(key) {
    if (typeof MOONWARS_SHIPS_OPEN !== 'undefined' && MOONWARS_SHIPS_OPEN) return null;   // the economy tests' yard (tests/harness.js); the game never sets it
    const y = _yard();
    if (!y || key === y.start) return null;
    if (!(key in y.line)) {
      const mine = houseLabel(houses().mine), hers = typeof houseOfHull === 'function' ? houseOfHull(key) : null;
      return { house: true, act: null, roman: '', short: 'NOT YOUR HOUSE',
               message: `Not of your house — the ${mine} yard builds only ${mine} hulls${hers ? ` (she is ${houseLabel(hers)}'s)` : ''}.` };
    }
    const n = y.line[key];
    if (_actDone(n)) return null;
    const s = sectorOfAct(n);
    const roman = ['', 'I', 'II', 'III', 'IV'][n] ?? String(n);
    return { act: n, roman, short: `ACT ${roman}`, message: `Locked — finish ACT ${roman}${s ? ` (take ${s.name})` : ''} and the yard sells her.` };
  }

  return { MOONS, TERRAIN, HAZARD_LEVELS, HAZARD_KINDS, NEUTRAL_OF, shipUnlockAct,
           get, keys, sectors, territories, territoryById, sectorOfAct,
           houses, houseOfRole, houseLabel, houseColor,
           captured, owner, active, visible, progress, he3PerCycle, harvest, pendingCaptures, markShown,
           hazards, hazardLevel, shipLock };
})();

if (typeof window !== 'undefined') window.Moon = Moon;
