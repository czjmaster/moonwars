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
  function byline(m) { return m?.by ? `— ${m.by}` : ''; }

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

  return { BY, MOTTOS, MEI, mottosFor, motto, byline, meiLine, hash, showOnLoading };
})();
if (typeof window !== 'undefined') window.Lore = Lore;
try { Lore.showOnLoading(); } catch (e) { /* the loading screen can do without it */ }
