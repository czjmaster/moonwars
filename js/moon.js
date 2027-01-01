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
        /* ONLY THE STARTING GROUND (update333, jj 15.12: „na początku nie powinniśmy mieć żadnego terenu na mapie księżyca,
           chyba że startowy; jak robimy akty, to zdobywamy następne tereny”): the base and nothing else — Mare Serenitatis, the
           free harvest field, is gone; the He3 comes from the fields the acts take (Sinus Iridum first, Act I) */
        { id: 'tranq', name: 'MARE TRANQUILLITATIS', role: 'home', territories: [
          { id: 'tranq_base', name: 'TRANQUILLITY BASE', type: 'CITY',    lat: 0.7,  lon: 23.5, chapters: [] },
        ] },
        { id: 'imbrium', name: 'MARE IMBRIUM', role: 'enemyA', act: 1, territories: [
          /* update361 (jj 17.12: „misje za dużo nabrane blisko siebie, rozluźnij”): Mare Imbrium's places pulled a few
             degrees apart round Archimedes — the old spots (Plato 51.6/-9.3, Iridum 44.1/-31.5, Lambert 25.8/-21,
             Timocharis 26.7/-13.1, Cassini 40.2/4.6) put five labels on top of each other */
          { id: 'imb_arch',  name: 'ARCHIMEDES',    type: 'INDUSTRY', lat: 29.7, lon: -4,    chapters: ['ch1', 'ch2'] },
          { id: 'imb_plato', name: 'PLATO RIM',     type: 'PORT',     lat: 55,   lon: -10,    chapters: ['ch3', 'a1sh'] },
          { id: 'imb_irid',  name: 'SINUS IRIDUM',  type: 'HARVEST',  lat: 46,   lon: -36,   chapters: ['ch4'] },
          { id: 'imb_lamb',  name: 'LAMBERT FIELD', type: 'HARVEST',  lat: 31,   lon: -27,   chapters: ['ch6', 'ch8'] },
          { id: 'imb_timo',  name: 'TIMOCHARIS',    type: 'MINES',    lat: 19,   lon: -14,   chapters: ['a1ar', 'a1ck'] },
          { id: 'imb_cass',  name: 'CASSINI',       type: 'CITY',     lat: 44,   lon: 9,     chapters: ['ch9'] },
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
          { id: 'nub_bull',  name: 'BULLIALDUS',    type: 'MINES',    lat: -20.7, lon: -22.2, chapters: ['a3c1', 'ch5'] },   // BOARDING, after THE CHAIR (update345)
          { id: 'nub_rupe',  name: 'RUPES RECTA',   type: 'INDUSTRY', lat: -22,   lon: -7.8,  chapters: ['a3c2', 'a3c3'] },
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

  /* THE OTHER MOONS, UP CLOSE (update331, jj 14.12 00:14: „zrób na razie tylko zbliżenie na księżyce wszystkie, bez misji,
     z info tak jak na naszym; na razie nieaktywne dla misji ze względu na gwiezdną bramę — można tylko zerknąć”).
     Real numbers (NASA fact sheets, rounded); `look` is what the globe paints (moonview.js `texture`); the hazards are
     how their skies would read on a chart, shown on the card — no contract flies there yet. No sectors: nothing to take. */
  const _sun = (pct) => ['SUNLIGHT', pct];
  Object.assign(MOONS, {
    phobos: { key: 'phobos', name: 'PHOBOS', sub: 'Mars · a captured rock falling slowly inward', locked: true,
      info: [['GRAVITY', '0.0057 m/s² · a jump leaves it'], ['SURFACE', '−4 °C in sun · −112 °C in shadow'], _sun('43 % of what Luna gets'),
             ['ORBIT', '7 h 39 min round Mars · 9 376 km'], ['ROTATION', 'locked — the same face to Mars'], ['SIZE', '27 × 22 × 18 km'],
             ['ATMOSPHERE', 'none'], ['NOTE', 'Stickney crater — a third of it wide']],
      hazards: { micro: 'frequent', nebula: 'none', asteroids: 'frequent' },
      look: { kind: 'rock', base: [0.36, 0.31, 0.27], craters: 900, big: [[1, -49, 9]] }, sectors: [] },
    deimos: { key: 'deimos', name: 'DEIMOS', sub: 'Mars · the small, smooth outer moon', locked: true,
      info: [['GRAVITY', '0.003 m/s²'], ['SURFACE', 'about −40 °C'], _sun('43 % of what Luna gets'),
             ['ORBIT', '30.3 h round Mars · 23 460 km'], ['ROTATION', 'locked — the same face to Mars'], ['SIZE', '15 × 12 × 11 km'],
             ['ATMOSPHERE', 'none'], ['NOTE', 'dust deep enough to drown its craters']],
      hazards: { micro: 'normal', nebula: 'none', asteroids: 'rare' },
      look: { kind: 'rock', base: [0.46, 0.40, 0.35], craters: 160, smooth: true }, sectors: [] },
    europa: { key: 'europa', name: 'EUROPA', sub: 'Jupiter · ice over an ocean', locked: true,
      info: [['GRAVITY', '1.31 m/s² · 0.13 g'], ['SURFACE', '−160 °C at the equator · −220 °C at the poles'], _sun('3.7 % of what Luna gets'),
             ['ORBIT', '3.55 days round Jupiter · 671 000 km'], ['ROTATION', 'locked — the same face to Jupiter'], ['RADIUS', '1 561 km'],
             ['ATMOSPHERE', 'a trace of oxygen'], ['NOTE', 'an ocean under 15–25 km of ice']],
      hazards: { micro: 'rare', nebula: 'normal', asteroids: 'rare' },
      look: { kind: 'ice', base: [0.86, 0.83, 0.76], lines: [0.56, 0.38, 0.24], craters: 40 }, sectors: [] },
    io: { key: 'io', name: 'IO', sub: 'Jupiter · four hundred volcanoes', locked: true,
      info: [['GRAVITY', '1.80 m/s² · 0.18 g'], ['SURFACE', '−130 °C · lava at 1 600 °C'], _sun('3.7 % of what Luna gets'),
             ['ORBIT', '1.77 days round Jupiter · 421 700 km'], ['ROTATION', 'locked — the same face to Jupiter'], ['RADIUS', '1 822 km'],
             ['ATMOSPHERE', 'thin sulphur dioxide'], ['NOTE', 'the most volcanic body in the system']],
      hazards: { micro: 'normal', nebula: 'frequent', asteroids: 'none' },
      look: { kind: 'io', base: [0.86, 0.78, 0.36] }, sectors: [] },
    ganymede: { key: 'ganymede', name: 'GANYMEDE', sub: 'Jupiter · the largest moon there is', locked: true,
      info: [['GRAVITY', '1.43 m/s² · 0.15 g'], ['SURFACE', '−113 °C to −183 °C'], _sun('3.7 % of what Luna gets'),
             ['ORBIT', '7.15 days round Jupiter · 1 070 400 km'], ['ROTATION', 'locked — the same face to Jupiter'], ['RADIUS', '2 634 km'],
             ['ATMOSPHERE', 'a trace of oxygen'], ['NOTE', 'the only moon with its own magnetic field']],
      hazards: { micro: 'normal', nebula: 'rare', asteroids: 'rare' },
      look: { kind: 'twotone', base: [0.62, 0.59, 0.54], dark: [0.36, 0.33, 0.30], craters: 300, caps: true }, sectors: [] },
    titan: { key: 'titan', name: 'TITAN', sub: 'Saturn · methane seas under an orange sky', locked: true,
      info: [['GRAVITY', '1.35 m/s² · 0.14 g'], ['SURFACE', '−179 °C'], _sun('1.1 % of what Luna gets'),
             ['ORBIT', '15.9 days round Saturn · 1 221 900 km'], ['ROTATION', 'locked — the same face to Saturn'], ['RADIUS', '2 575 km'],
             ['ATMOSPHERE', 'nitrogen, 1.5 × Earth\'s pressure'], ['NOTE', 'rain, rivers and lakes — of methane']],
      hazards: { micro: 'rare', nebula: 'frequent', asteroids: 'rare' },
      look: { kind: 'haze', base: [0.86, 0.56, 0.24], dark: [0.55, 0.34, 0.16] }, sectors: [] },
    enceladus: { key: 'enceladus', name: 'ENCELADUS', sub: 'Saturn · geysers of clean water', locked: true,
      info: [['GRAVITY', '0.11 m/s² · 0.01 g'], ['SURFACE', '−198 °C'], _sun('1.1 % of what Luna gets'),
             ['ORBIT', '1.37 days round Saturn · 237 900 km'], ['ROTATION', 'locked — the same face to Saturn'], ['RADIUS', '252 km'],
             ['ATMOSPHERE', 'water vapour from its own geysers'], ['NOTE', 'the whitest thing in the system']],
      hazards: { micro: 'frequent', nebula: 'normal', asteroids: 'rare' },
      look: { kind: 'stripes', base: [0.95, 0.96, 0.98], lines: [0.55, 0.70, 0.82], craters: 120 }, sectors: [] },
    triton: { key: 'triton', name: 'TRITON', sub: 'Neptune · orbiting backwards', locked: true,
      info: [['GRAVITY', '0.78 m/s² · 0.08 g'], ['SURFACE', '−235 °C'], _sun('0.1 % of what Luna gets'),
             ['ORBIT', '5.88 days round Neptune, retrograde · 354 800 km'], ['ROTATION', 'locked — the same face to Neptune'], ['RADIUS', '1 353 km'],
             ['ATMOSPHERE', 'a whisper of nitrogen'], ['NOTE', 'nitrogen geysers out of a pink polar cap']],
      hazards: { micro: 'normal', nebula: 'rare', asteroids: 'normal' },
      look: { kind: 'cantaloupe', base: [0.76, 0.66, 0.60], cap: [0.92, 0.84, 0.82] }, sectors: [] },
  });
  /** Behind the Moon Gate: there to look at, nothing to fly. */
  function locked(key) {
    if (!get(key)?.locked) return false;
    try { return !(typeof Save !== 'undefined' && Save.regionUnlocked?.(key)); } catch (e) { return true; }
  }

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
  /* EVERY CHAPTER OF THE ACT ON THE MAP, IN ITS ORDER (update351, jj 16.12: „akty powinny być na mapie — każdy akt,
     misja jest na mapie zaznaczona do zrobienia, po kolei"). The act being flown is the act of the next chapter (the last
     one begun when all are flown); its every territory shows, numbered by its chapters — done, the next one, the later ones. */
  function actNow() {
    try {
      const ch = typeof Story !== 'undefined' && Story.next ? Story.next() : null;
      const a = ch ? Story.actOf(ch) : (Story.progress?.().act ?? null);
      return a?.n ?? 1;
    } catch (e) { return 1; }
  }
  /** A territory's chapters as the map reads them: in order, each done / the next / later, with its number in the act. */
  function chapterMarks(t) {
    const nx = typeof Story !== 'undefined' && Story.next ? Story.next() : null;
    return (t.chapters ?? []).map(id => {
      const ch = typeof Story !== 'undefined' ? Story.chapterById?.(id) : null;
      const state = _done(id) ? 'done' : nx && nx.id === id ? 'next' : 'later';
      return { id, n: ch?.n ?? null, act: typeof Story !== 'undefined' ? Story.actOf?.(id)?.n ?? null : null, title: ch?.title ?? id, state };
    }).sort((a, b) => (a.act ?? 0) - (b.act ?? 0) || (a.n ?? 0) - (b.n ?? 0));
  }
  /** Drawn on the globe: your ground, the far side, the act being flown (every chapter of it) — later acts still dark. */
  function visible(t, key = 'luna') {
    const role = t.sector?.role;
    if (role === 'home' || role === 'neutral') return true;
    if (captured(t)) return true;
    const a = active(key);
    if (a && a.id === t.id) return true;
    return !!t.chapters?.length && t.chapters.some(id => { try { return Story.actOf?.(id)?.n === actNow(); } catch (e) { return false; } });
  }

  /* THE CONTRACTS ON THE MAP TOO (update351, jj: „tak samo mamy z dodatkowymi misjami — courier run i te zablokowane —
     one powinny być na mapie Księżyca; jak je damy i mamy odblokowane, to je możemy odpalić"). Each of the base's
     contracts (base.js MISSIONS) flies out of a place of its own on the near side, round home ground — real seas. */
  const CONTRACT_SITES = {
    courier:    { name: 'MARE SERENITATIS',  lat: 22,   lon: 31 },     // its east shore, clear of Archimedes (update361; was 28 / 17.5)
    patrol:     { name: 'MARE CRISIUM',      lat: 17,   lon: 59.1 },
    relief:     { name: 'MARE NECTARIS',     lat: -15.2, lon: 35.5 },
    mothership: { name: 'MARE SMYTHII',      lat: -1.3, lon: 87.5 },
    runners:    { name: 'MARE FECUNDITATIS', lat: -7.8, lon: 51.3 },
  };
  /** The contracts as marks: where each flies from, and the contract itself (null for a contract with no site). */
  function contractSites(key = 'luna') {
    if (key !== 'luna' || typeof MISSIONS === 'undefined') return [];
    return Object.values(MISSIONS).filter(m => CONTRACT_SITES[m.id]).map(m => ({ id: 'contract:' + m.id, mission: m, ...CONTRACT_SITES[m.id] }));
  }
  /** What the war stands at: taken of the takeable (home and far side not counted). */
  function progress(key = 'luna') {
    const war = territories(key).filter(t => t.sector.role === 'enemyA' || t.sector.role === 'enemyB');
    const taken = war.filter(captured).length;
    return { taken, total: war.length, whole: taken === war.length && war.length > 0, locked: locked(key),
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
      /* every moon's, whichever is opened first (update331: a peek at Europa must not start the list empty) */
      if (!Array.isArray(b.moonShown)) { b.moonShown = keys().flatMap(k => territories(k)).filter(t => _war(t) && captured(t)).map(t => t.id); Save.save?.(); }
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
    if (typeof SHIP_LAYOUTS !== 'undefined' && SHIP_LAYOUTS[key]?.carrier) return null;      // her carrier is for sale from the first day (update412, jj 1.01.2027: „daj mi dostęp od razu do lotniskowców, aby nie były zablokowane”)
    const n = y.line[key];
    if (_actDone(n)) return null;
    const s = sectorOfAct(n);
    const roman = ['', 'I', 'II', 'III', 'IV'][n] ?? String(n);
    return { act: n, roman, short: `ACT ${roman}`, message: `Locked — finish ACT ${roman}${s ? ` (take ${s.name})` : ''} and the yard sells her.` };
  }

  return { MOONS, TERRAIN, HAZARD_LEVELS, HAZARD_KINDS, NEUTRAL_OF, shipUnlockAct,
           get, keys, locked, sectors, territories, territoryById, sectorOfAct,
           houses, houseOfRole, houseLabel, houseColor,
           captured, owner, active, visible, progress, actNow, chapterMarks, CONTRACT_SITES, contractSites, he3PerCycle, harvest, pendingCaptures, markShown,
           hazards, hazardLevel, shipLock };
})();

if (typeof window !== 'undefined') window.Moon = Moon;
