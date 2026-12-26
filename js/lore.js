/* ============================================================
   MOON WARS — lore.js  (update294)
   The words of the world: the mottos and what Mei says.

   jj 3.12: „story musimy mieć też na zajebistym poziomie". The game
   walks beside jj's novel — Kroniki Lunary, Księga II, the same Moon
   around 2054 (`claude/fabula-kroniki-lunary-w-grze-2026-12-03.md`).
   This file holds its VOICE: short lines in the book's style, each
   with who said or wrote it, and a few rules every line here keeps:
     · nothing about HOW the Earth fell, the evacuation lists or who
       survived — that is Book I's, and the reader of Book II does not
       know it yet;
     · nothing that answers what the book asks about Foundation;
     · the universe never judges; the crystals are never named here;
     · Mei OBSERVES — she has no premonitions (MASTER_BIBLE v1.2).
   Lines marked `book` are jj's own epigraphs and lines, in English.

   One table for the mottos (`MOTTOS`, each with the places it fits:
   `jump` — the film of a jump, `load` — the loading screen, `end` —
   the contract's summary, won or lost, `grave` — a stone on the hill)
   and one for Mei. Pickers are seeded, so a grave says the same thing
   every time it is looked at.
   ============================================================ */
'use strict';

const Lore = (() => {
  /* WHO SAID IT — the sources the world has (the book's own, and the
     corporations' schools and saws). */
  const BY = {
    manual:  'MMHe3 Safety Manual',
    archive: 'MMHe3 Archive',
    council: 'a saying of the Corporate Council',
    hale:    'Marcus Hale, senior engineer, MMHe3',
    first:   'a saying of the first colonists',
    dome:    'heard in Central Dome',
    mei:     'Mei, Moon Dust Café',
    pegasus: 'Pegasus Air flight school',
    phoenix: 'a Phoenix Dynamics range instructor',
    aquarius:'an Aquarius proverb',
    terra:   'a saying in Terra City',
    bank:    'Lunar Corporation Bank',
    board:   'chalked on a shift board, Central Dome',
    hill:    'carved on the Hill',
  };

  const MOTTOS = [
    // ── the book's own (jj's epigraphs and lines) ──
    { id: 'routine',    by: 'manual',  at: ['jump', 'load', 'end'], book: true,
      text: 'The most dangerous thing on the Moon is not the vacuum. It is routine.' },
    { id: 'nobodys',    by: 'council', at: ['load'],                book: true,
      text: 'Central Dome belongs to no corporation. That is why each of them thinks it belongs to them.' },
    { id: 'break',      by: 'hale',    at: ['jump', 'end'],         book: true,
      text: 'Machines are allowed to break. So are people. When nothing breaks, you have not noticed something yet.' },
    { id: 'quiet',      by: 'hale',    at: ['jump', 'load'],        book: true,
      text: 'Machines always talk. When they go quiet, stop trusting the gauges and start trusting your gut.' },
    { id: 'beneath',    by: 'archive', at: ['load'],                book: true,
      text: 'Every colony has foundations. The trouble starts when nobody remembers what lies beneath them.' },
    { id: 'erase',      by: 'first',   at: ['load', 'grave'],       book: true,
      text: 'History does not get lost. Somebody has to erase it first.' },
    { id: 'perfect',    by: 'hale',    at: ['jump', 'load'],        book: true,
      text: 'If everything reads perfect, you are looking at the wrong gauges.' },
    { id: 'alive',      by: 'hale',    at: ['jump', 'end'],         book: true,
      text: 'The reactor is alive. Living things are never perfect.' },
    { id: 'dawn',       by: 'dome',    at: ['load', 'jump'],        book: true,
      text: 'On the Moon, dawn is a decision made by a computer.' },
    { id: 'patience',   by: 'dome',    at: ['load', 'grave'],       book: true,
      text: 'Dust has more patience than people. Sooner or later it gets in everywhere.' },
    { id: 'buries',     by: 'first',   at: ['grave'],               book: true,
      text: 'When a man dies on the Moon, nobody needs to bury him. The dust does it for you.' },
    { id: 'quieter',    by: 'mei',     at: ['load', 'end'],         book: true,
      text: 'Some days people drink their coffee. Some days they drink it a little quieter.' },
    { id: 'air_first',  by: 'mei',     at: ['load', 'end'],         book: true,
      text: 'The worst things change the air first. The world comes later.' },
    { id: 'before',     by: 'hale',    at: ['load', 'grave'],       book: true,
      text: 'Before the corporations, nobody was Terra or Aquarius. We were people trying to stay alive on the Moon.' },
    { id: 'market',     by: 'dome',    at: ['load'],                book: true,
      text: 'Nobody shouts at the market in Central Dome. On the Moon, everyone knows what they came for.' },
    { id: 'bar',        by: 'bank',    at: ['load', 'jump'],        book: true,
      text: 'A bar of CC still pays when everything else has stopped working.' },
    { id: 'first_step', by: null,      at: ['jump', 'end'],         book: true,
      text: 'The first step is the hardest. Not because it is dangerous — because you know there is no way back.' },
    { id: 'left',       by: null,      at: ['end', 'grave'],        book: true,
      text: 'Empty places are not frightening. The ones that look as if somebody left a moment ago are.' },
    // ── the world's own ──
    { id: 'seals',      by: 'manual',  at: ['jump', 'load'],
      text: 'Check the seals twice. The vacuum only has to be right once.' },
    { id: 'count',      by: 'manual',  at: ['jump', 'end'],
      text: 'Count your crew before the jump and after it. Write both numbers down.' },
    { id: 'tank',       by: 'pegasus', at: ['jump'],
      text: 'A full tank is a promise. An empty one is a deadline.' },
    { id: 'door',       by: 'pegasus', at: ['jump'],
      text: 'Every jump is a door you cannot close behind you.' },
    { id: 'landing',    by: 'pegasus', at: ['jump', 'end'],
      text: 'A good landing is any landing your crew walks away from.' },
    { id: 'argument',   by: 'phoenix', at: ['jump'],
      text: 'A gun is an argument. A shield is the reply.' },
    { id: 'water',      by: 'aquarius',at: ['load'],
      text: 'Water is the only currency nobody has ever forged.' },
    { id: 'funerals',   by: 'terra',   at: ['load', 'end'],
      text: 'Helium-3 pays for everything on the Moon. Funerals included.' },
    { id: 'fourteen',   by: 'first',   at: ['load', 'jump'],
      text: 'Here the Sun stands in the sky for fourteen days. Then it is the night’s turn, just as long.' },
    { id: 'shift',      by: 'board',   at: ['jump', 'load'],
      text: 'Tenth day. Four to night. Plan accordingly.' },
    { id: 'ducts',      by: 'aquarius',at: ['load'],
      text: 'The ducts are never empty. Ask the hoppers.' },
    { id: 'carry',      by: 'hill',    at: ['grave'],
      text: 'The ones we carry home, we bury. The ones we cannot, we remember.' },
    { id: 'bunk',       by: 'hill',    at: ['grave', 'end'],
      text: 'Every name on a stone was a name on a bunk first.' },
    { id: 'order',      by: 'dome',    at: ['end', 'grave'],
      text: 'Crews come home. Ships come home. Not always in that order.' },
    { id: 'earth',      by: 'dome',    at: ['load'],
      text: 'The Earth still hangs over the dome. Nobody here looks at it for long.' },
  ];

  /* ── MEI (update294; MASTER_BIBLE v1.2: „bez nadprzyrodzonych przeczuć") ──
   * She runs the Moon Dust Café under the mess dome. She notices: boots, coats,
   * empty chairs, the hour. One line each time the base sees a ship come home —
   * picked by what came home, never by what is coming. */
  const MEI = {
    first:   ['New face. Sit where you can see the door — everyone does, at first.',
              'You must be the new commander. Coffee is three Metal CC. Milk is a luxury.'],
    lost:    ['I set out one cup too many. Old habit. I’ll put it back.',
              'Fewer boots on my floor than when you left. The first cup is on the house.',
              'You keep looking at the empty chair. Sit with your back to it today.'],
    defeat:  ['I heard about the ship before you came in. Sit down. Drink it slowly.',
              'You came back. That is more than the ship did. Sit.'],
    hurt:    ['Your coat smells of burnt wiring. Long shift?',
              'There is soot in your collar. Whatever it was, it is over now.'],
    hoppers: ['You brought hoppers home again. I can hear them in your cargo.',
              'Something in your hold is squeaking. I am not selling it coffee.'],
    light:   ['People talk about you at the counter. The good kind of talk.',
              'Somebody paid for your coffee before you came in. Didn’t leave a name.'],
    dark:    ['The table by the window went quiet when you walked in. Just so you know.',
              'Two of my regulars left when you sat down. I still take your money.'],
    rich:    ['You walk like somebody who got paid. Real milk today, then?',
              'Generous tip. Either it went well, or you want me to forget something.'],
    night:   ['Night shift again. The dome lights never fool me.',
              'The long night makes everyone talk less. Nobody is complaining.'],
    dusk:    ['{n} to night. Stock up on whatever keeps you warm.',     // {n}: „Four days" … „One day"
              'Night in {n}. People are already buying more coffee.'],
    any:     ['You look tired. That is not a diagnosis. It is an observation.',
              'Same as always? Same as always.',
              'The coffee machine broke again. I fixed it again. Sit.',
              'You sat down without looking at the menu. Good. It hasn’t changed.',
              'You are holding the cup with both hands. Cold out there?'],
  };

  /* ── HAROLD (update295) — the book's: once a miner, now security at the Central Dome checkpoint; knows
   * everybody, and the cat joke is his („Nadal nie płaci za przejazdy?"). In the game he keeps THE GATE and
   * the landing pad's checkpoint: what he says when a ship comes down is what he COUNTS — who walked down the
   * ramp, what came down with them. {n}/{out}/{back}/{name} are filled in. */
  const HAROLD = {
    first:    ['First landing? Badge to the reader, Commander. I\u2019m Harold. I know everybody here \u2014 now I know you.'],
    missing1: ['I count {back}. You signed out {out}. I don\u2019t see {name} on the ramp.',
               '{name}\u2019s pass stays on my board a while longer. Go on in.'],
    missingN: ['{out} went up the ramp. {back} came down. I\u2019ll leave their passes on the board a while.',
               'I count {back}. I had {out} on the list. Sit down somewhere before you fill in the forms.'],
    hurt:     ['She came in hot. I\u2019ve already called the hangar crew.',
               'That hull has a story on it. Tell it to Marcus, not me.'],
    hoppers:  ['Stowaways in your ducts again. Grey ones. I\u2019ll let Aquarius know.',
               'Your ship is squeaking, Commander. That is not a sound a ship should make.'],
    cat:      ['Welcome back. Your cat still isn\u2019t paying for the ride?',
               'The cat walked off first again. Never shows a pass, that one.'],
    night:    ['Late landing. The dome\u2019s asleep \u2014 mind the lights on the way in.',
               'Night shift. Just me and the cameras. Welcome home.'],
    allback:  ['{n} up the ramp, {n} down. That\u2019s how I like the numbers.',
               'Everybody back. Badges to the reader, one at a time.'],
  };
  /** Harold at THE GATE when no ship has come down yet. */
  const HAROLD_IDLE = 'I used to dig regolith. Now I guard a ring that won\u2019t open. Not today, anyway.';
  /**
   * WHAT HAROLD SAYS when a ship lands. `c`: { first, out (signed out), back (came down), missing [names],
   * hull (0..1), hoppers, cat (a ship's cat aboard), night }. First that holds: first, missing, hurt, hoppers,
   * cat, night, all back.
   */
  function haroldLine(c = {}, seed = Math.random() * 1e9, avoid = null) {
    const miss = (c.missing ?? []).filter(Boolean);
    const k = c.first ? 'first'
      : miss.length === 1 ? 'missing1'
      : miss.length > 1 ? 'missingN'
      : (c.hull ?? 1) < 0.4 ? 'hurt'
      : (c.hoppers ?? 0) > 0 ? 'hoppers'
      : c.cat ? 'cat'
      : c.night ? 'night'
      : 'allback';
    const back = c.back ?? 0, out = c.out ?? (back + miss.length);
    let pool = HAROLD[k].map(s => s.replaceAll('{n}', String(back)).replaceAll('{back}', String(back))
                                    .replaceAll('{out}', String(out)).replaceAll('{name}', miss[0] ?? ''));
    pool = pool.map(s => s[0].toUpperCase() + s.slice(1));
    if (avoid && pool.length > 1) pool = pool.filter(s => s !== avoid);
    return { kind: k === 'missing1' || k === 'missingN' ? 'missing' : k, text: pool[Math.floor(_rng(seed)() * pool.length) % pool.length] };
  }

  /* ── MARCUS HALE (update295) — the book's senior engineer („Maszyny mają prawo się psuć"), here the hangar
   * chief. What he says is TRUE OF THIS GAME: every line below is how the ship really works, so his tip of the
   * day is the game teaching itself in his voice. Keep it that way — a tip that lies is worse than none. */
  const MARCUS = [
    'A fire takes a module a quarter at a time. Catch it before it owns all four and it stays where it is.',
    'Vent a burning room and the fire goes out. Get your people out of it first.',
    'Your crew go for the nearest flame first. Keep a door open behind them.',
    'Hoppers keep air in their cheeks. Vent a deck and they last half a minute longer than you\u2019d like.',
    'A robot doesn\u2019t breathe, doesn\u2019t eat and doesn\u2019t get bitten. Send it where people can\u2019t go.',
    'Docked means quiet: the reactor rests, fires stop spreading and the ducts settle down.',
    'A cat that has eaten won\u2019t go up after a hopper. A hungry one will.',
    'Fill both tanks before you fly. Helium-2 gets you there; air keeps you alive when you arrive.',
    'Missiles cost money. Lasers cost power. Know which one you are short of.',
    'Every module does one job. When it fails, the trouble shows up somewhere else.',
    'A dark module is still worth fixing. Broken is not the same as gone.',
    'If everything reads perfect, you are looking at the wrong gauges.',
  ];
  /** Marcus's tip for this visit: the same until the next ship comes home (`seed` = the runs so far). */
  function marcusTip(seed = 0) {
    const i = ((Math.floor(Number(seed) || 0) % MARCUS.length) + MARCUS.length) % MARCUS.length;
    return MARCUS[i];
  }
  /** Mei in her café when she has said nothing yet. */
  const MEI_IDLE = 'Coffee is three Metal CC. Real milk is extra, and worth it.';

  /** A 0..1 generator from a seed (Park–Miller, as the rest of the game). */
  function _rng(seed) {
    let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  }
  /** A string's hash, for a seed that says the same thing every time. */
  function hash(str) {
    let h = 2166136261;
    for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  /** The mottos that fit a place. */
  function mottosFor(at) { return MOTTOS.filter(m => m.at.includes(at)); }
  /** A motto for a place: { text, by } — `seed` picks it, `avoid` an id not to repeat. */
  function motto(at, seed = Math.random() * 1e9, avoid = null) {
    let pool = mottosFor(at);
    if (avoid && pool.length > 1) pool = pool.filter(m => m.id !== avoid);
    if (!pool.length) return null;
    const m = pool[Math.floor(_rng(seed)() * pool.length) % pool.length];
    return { id: m.id, text: m.text, by: m.by ? BY[m.by] : null, book: !!m.book };
  }
  /** The line under a motto: „— who". */
  function byline(m) { const by = m?.by && typeof Story !== 'undefined' && Story.say ? Story.say(m.by) : m?.by; return by ? `— ${by}` : ''; }

  /**
   * WHAT MEI SAYS when a ship comes home (or on the first day). `c` is what came home:
   *   { first, defeat, lost (crew lost), hull (0..1 left), hoppers (aboard), banked (CC),
   *     karma (0..100, the commander's Ma'at), night (bool), toNight (days, by day) }
   * The FIRST of these that holds decides the kind of line; `seed` picks within it;
   * `avoid` is the last line she said, so she does not repeat herself.
   */
  function meiLine(c = {}, seed = Math.random() * 1e9, avoid = null) {
    const k = c.first ? 'first'
      : c.defeat ? 'defeat'
      : (c.lost ?? 0) > 0 ? 'lost'
      : (c.hoppers ?? 0) > 0 ? 'hoppers'
      : (c.hull ?? 1) < 0.4 ? 'hurt'
      : (c.karma ?? 50) >= 75 ? 'light'
      : (c.karma ?? 50) <= 25 ? 'dark'
      : (c.banked ?? 0) >= 400 ? 'rich'
      : c.night ? 'night'
      : (c.toNight != null && c.toNight <= 4 && c.toNight >= 1) ? 'dusk'
      : 'any';
    let pool = MEI[k];
    if (k === 'dusk') {
      const n = ['', 'one day', 'two days', 'three days', 'four days'][c.toNight];
      pool = pool.map(s => s.replace('{n}', n)).map(s => s[0].toUpperCase() + s.slice(1));
    }
    if (avoid && pool.length > 1) pool = pool.filter(s => s !== avoid);
    return { kind: k, text: pool[Math.floor(_rng(seed)() * pool.length) % pool.length] };
  }

  /* ══ THE CHRONICLE (update296 — plan v3.3 pkt 14–16) ══════════════════════════════════════════════
   * Pages of what the moon was before the game: logs, a note in a glove, readings that are too good, an error
   * that will not go away. They are found (the first contract won, a body searched, a word with Mei) and kept
   * in the base save; the Book reads them (CHRONICLE). Stage by stage, IN ORDER — the next page found is always
   * the first one not yet found, so the story is told the way it was written.
   * THE BOOK'S RULES HOLD HERE MORE THAN ANYWHERE: stage A is THE PHENOMENON ONLY — the builders' years
   * (2029–2033, some two thousand people) and things the instruments do that instruments should not do. No
   * catastrophe, no lists, no survivors, no mineral, no name for what is behind it (pkt 11: phenomenon, then
   * connection, then name). Stages B–E stay nameless and empty until their pages are written. */
  const CHRONICLE_STAGES = [
    { key: 'A', label: 'THE FIRST TWO THOUSAND', years: '2029–2033' },
    /* B (update301): THE CONNECTION — the readings and the glass found side by side; the thing itself unnamed */
    { key: 'B', label: 'THE QUIET SEAM', years: '2031–2033' },
    { key: 'C', label: null }, { key: 'D', label: null }, { key: 'E', label: null },
  ];
  const CHRONICLE_KINDS = {
    log:       { label: 'LOG',       col: '#9fd0ff' },
    telemetry: { label: 'TELEMETRY', col: '#7affc8' },
    note:      { label: 'NOTE',      col: '#ffd27a' },
    scan:      { label: 'SCAN',      col: '#ff8a8a' },
    council:   { label: 'NOTICE',    col: '#c8b0ff' },
  };
  const PAGES = [
    { id: 'a1_frame', stage: 'A', kind: 'log', date: '2029-06-02', title: 'The third ring',
      by: 'Construction log · Central Dome, shift C',
      text: 'Third ring of the dome frame closed today. Two thousand and eleven names on the roster, and every one of them signed the regolith wall by the inner airlock. Somebody drew a cat under the last name. Nobody rubbed it out.' },
    { id: 'a2_water', stage: 'A', kind: 'log', date: '2030-01-19', title: 'Forty litres',
      by: 'Construction log · south pole pumping station',
      text: 'First ice up from the cold traps. Forty litres. We drank a toast with a cupful before the rest went into the tanks. It tasted of nothing at all, which the pump chief says is the best thing water can taste of.' },
    { id: 'a3_perfect', stage: 'A', kind: 'telemetry', date: '2030-08-04', title: 'A perfect sector',
      by: 'Survey telemetry · rover R-12, sector 7',
      text: 'SURFACE 121.0 · 121.0 · 121.0 · 121.0 °C. DUST 0.00 · 0.00 · 0.00. No drift, no noise, no error margin. Technician’s note: no instrument on this moon has ever read perfect. Recalibrated. Same readings.' },
    { id: 'a4_glove', stage: 'A', kind: 'note', date: '2030-11-27', title: 'A note in a glove',
      by: 'Found in a work glove · bay four',
      text: 'If the gauge in bay four says green, check it with your hand anyway. Twice this month it said green with the outer door open. Don’t log it. They’ll only replace the gauge again. — J.' },
    { id: 'a5_rim', stage: 'A', kind: 'scan', date: '2031-03-11', title: 'The crater rim',
      by: 'Orbital scan · relay L2, strip 40',
      text: 'SCAN ERROR · SCAN ERROR · SCAN ERROR. Three passes over the same crater rim; the rest of the strip came back clean. Logged as a lens fault. Lens replaced. Fourth pass: SCAN ERROR.' },
    { id: 'a6_quiet', stage: 'A', kind: 'log', date: '2031-11-23', title: 'Night shift',
      by: 'Construction log · Central Dome, shift A',
      text: 'Fourteen days of dark again. At 02:40 the hum of the air plant stopped for about a minute. Not the plant — the counters prove it ran. The sound stopped. Everyone on shift heard it stop. Nobody wants it in the log, so I am putting it in the log.' },
    { id: 'a7_notice', stage: 'A', kind: 'council', date: '2032-05-01', title: 'Notice to all crews',
      by: 'Corporation Council · notice 14',
      text: 'Crews will not leave sampling equipment outside the marked survey lanes. Equipment left overnight in sector 7 has twice come back with its memory clean: no data, no fault, no error. This is not a reason to stop logging. It is a reason to log more.' },
    { id: 'a8_rollcall', stage: 'A', kind: 'log', date: '2033-08-30', title: 'Roll call',
      by: 'Construction log · Central Dome, end of the building year',
      text: 'Roll call: two thousand and four. Seven went home on the supply shuttle, and one was born in the medbay — the first. The dome lights stayed on all night. First time nobody asked us to save power.' },
    /* ── STAGE B (update301, plan pkt 11 „najpierw zjawisko, potem związek, na końcu nazwa"): the CONNECTION. The
       perfect readings and the silence turn up where a clear, cold stone turns up. Nobody names it. Same years, same
       people (J. of the glove, the shift logs, the Council), no catastrophe, no list, no word for what it is. ── */
    { id: 'b1_core', stage: 'B', kind: 'note', date: '2031-06-14', title: 'Glass in the core',
      by: 'Drill log · core sample 7-114',
      text: 'Sample 7-114 came up with glass in it. Not slag, not quartz: clear, and cold to the touch a long while after it should have warmed. The drill went quiet for the last two metres — not stopped, quiet.' },
    { id: 'b2_corr', stage: 'B', kind: 'telemetry', date: '2031-09-02', title: 'Fourteen sites',
      by: 'Survey telemetry · quarterly summary, sector 7',
      text: 'Perfect readings logged at 14 sites this quarter. 11 of them within 40 m of a clear outcrop. Correlation noted. Cause unknown. Recommend the outcrops are mapped before the next quarter, not after.' },
    { id: 'b3_seam', stage: 'B', kind: 'log', date: '2032-02-20', title: 'The quiet seam',
      by: 'Mining shift log · Mare Imbrium, crew 3',
      text: 'Everything out here hums: the suit, the drill, the lights in your visor. Near the clear seam nothing does. The men call it the quiet seam. They work it fast and they do not stop to talk.' },
    { id: 'b4_notice', stage: 'B', kind: 'council', date: '2032-07-11', title: 'Notice 22: samples',
      by: 'Corporation Council · notice 22',
      text: 'All clear mineral samples from sector 7 are to be logged, sealed and handed to the survey office. No sample leaves the dome in a private pocket. This notice is not a rumour and is not to become one.' },
    { id: 'b5_spec', stage: 'B', kind: 'scan', date: '2033-01-30', title: 'No match',
      by: 'Survey lab · spectrometer run, sample 7-114',
      text: 'SPECTRUM UNRESOLVED. No match in the library. Three labs, three instruments, the same blank line. The sample read 0.0 drift for the whole run — the only thing in the lab that did.' },
    { id: 'b6_box', stage: 'B', kind: 'note', date: '2033-05-08', title: 'A note on a sample box',
      by: 'Taped to a sealed sample box · survey office',
      text: 'It was colder in the box than out of it. Boxes do not do that. Somebody log it before they take it away. — J.' },
  ];
  /* where pages come from, and how often (pkt 15): the first contract won always brings one; after that a
     won contract now and then, a body searched seldom, a word with Mei in her café often */
  const CHRONICLE_DROP = { win: 0.4, body: 0.1, mei: 0.35 };
  function pageById(id) { return PAGES.find(p => p.id === id) ?? null; }
  /** The next page to be found: the first in order that is not among `got` (ids). null when all are found. */
  function nextPage(got = []) { const have = new Set(got); return PAGES.find(p => !have.has(p.id)) ?? null; }
  /** How far each stage is: { key, label, years, have, of, open } — a stage is open once the one before is full. */
  function chronicleStages(got = []) {
    const have = new Set(got);
    let open = true;
    return CHRONICLE_STAGES.map(s => {
      const pages = PAGES.filter(p => p.stage === s.key);
      const n = pages.filter(p => have.has(p.id)).length;
      const row = { key: s.key, label: open && pages.length ? s.label : null, years: open && pages.length ? s.years : null,
                    have: n, of: pages.length, open: open && pages.length > 0 };
      open = open && pages.length > 0 && n === pages.length;
      return row;
    });
  }
  /* What Mei says when she is asked (update296 — the word with her moved from every port's bar to her café). */
  const MEI_ASK = {
    page:   'A crew left this on my counter and never came back for it. It looks old. You keep things like that, don’t you?',
    record: 'Somebody left this with me and never came back. {label} — it’s yours now.',
    recipe: 'There’s a {kind} going round — {label}. They say it works if you put {recipe}.',
    idle:   'Papyri, seals, what the dead wrote down — I hear things. {price} CC and you hear them too.',
    asked:  'That’s all I have this time. Come back after your next contract.',
  };
  /* …and what a barman in a port says now that she is not there */
  const BARMAN_ON_MEI = 'Rumours, papyri, old pages? That’s Mei — the Moon Dust Café in Central Dome. Ask her when you’re home.';

  /* THE LOADING SCREEN (update294): a motto under the bar, while the art is made. */
  function showOnLoading(doc = (typeof document !== 'undefined' ? document : null)) {
    const el = doc?.getElementById?.('loading-motto');
    if (!el) return null;
    const m = motto('load');
    if (!m) return null;
    el.textContent = '';
    const t = doc.createElement('div'); t.className = 'motto-text'; t.textContent = `“${m.text}”`;
    el.appendChild(t);
    if (m.by) { const b = doc.createElement('div'); b.className = 'motto-by'; b.textContent = byline(m); el.appendChild(b); }
    return m;
  }

  return { BY, MOTTOS, MEI, mottosFor, motto, byline, meiLine, hash, showOnLoading,
           HAROLD, HAROLD_IDLE, haroldLine, MARCUS, marcusTip, MEI_IDLE,   // update295
           CHRONICLE_STAGES, CHRONICLE_KINDS, PAGES, CHRONICLE_DROP, pageById, nextPage, chronicleStages,
           MEI_ASK, BARMAN_ON_MEI };   // update296
})();
if (typeof window !== 'undefined') window.Lore = Lore;
try { Lore.showOnLoading(); } catch (e) { /* the loading screen can do without it */ }
