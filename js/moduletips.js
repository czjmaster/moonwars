/* ══════════════════════════════════════════════════════════════════════════════════════════════════
 * MODULETIPS — MARCUS EXPLAINS A MODULE THE FIRST TIME IT MATTERS (update304)
 *
 * jj 5.12: „story powinno tak prowadzić, na początku w grze, aby gracz dowiedział się, jak działa każdy moduł,
 * jakie funkcje". In a NEW game (Story's `fresh`), in a fight, the first time a module of hers matters, a small card
 * from Marcus: what it does, what a hand at its console gives, one thing to do with it. The fight goes on under it;
 * it goes by itself, or with a click on it. Each module once a game (`Base.get().story.modules`); one card at a time,
 * a few seconds between two. Older saves (no `fresh`) are shown nothing — they know their ships.
 *
 * WHEN: weapons as the first fight opens; shields when a shot first takes one of her bars; engines and the helm a
 * little later; the reactor after that; life support when the air in a room first drops; the medbay when one of hers
 * is first hurt; every other module she has, one by one, later in a fight. Only modules she HAS.
 * ══════════════════════════════════════════════════════════════════════════════════════════════════ */
const ModuleTips = (() => {
  const TIPS = {
    weapons:    { name: 'WEAPONS', what: 'Charges your guns while it has power — each gun needs its share.',
                  hand: 'A hand at the console charges them faster.', tip: 'Click a charged gun, then a room on their ship.' },
    shields:    { name: 'SHIELDS', what: 'Each layer stops one shot before it reaches the hull, then comes back.',
                  hand: 'Manned, the layers come back sooner.', tip: 'Ion shots strip layers — keep it powered.' },
    engines:    { name: 'ENGINES', what: 'More power, more of their shots miss you — EVD on its screen.',
                  hand: 'A hand at the drive adds to it.', tip: 'They also carry you out of a fight when you jump.' },
    piloting:   { name: 'THE COCKPIT', what: 'With nobody in the cockpit she cannot dodge at all, and cannot jump.',   // update333: COCKPIT, not HELM
                  hand: 'A pilot at the yokes: the dodge counts.', tip: 'Keep somebody there, always.' },
    reactor:    { name: 'THE REACTOR', what: 'Every module runs on what it makes — the bars under each module.',
                  hand: 'Manned, it holds better when it is hit.', tip: 'Give power to what matters now; take it from what can wait.' },
    oxygen:     { name: 'LIFE SUPPORT', what: 'Keeps the air in her rooms. Stopped — or a hole in the hull — and the air drains.',
                  hand: 'A hand at the console pumps one level more.', tip: 'Thin air hurts the crew: fix the hole, power the O₂.' },
    medbay:     { name: 'THE MEDBAY', what: 'A hurt crewman standing in it heals.', hand: 'The more power, the faster.',
                  tip: 'Send the wounded there — between fights and during them.' },
    artillery:  { name: 'ARTILLERY', what: 'A heavy gun of its own, charging slowly, firing by itself.',
                  hand: 'Manned, it loads faster.', tip: 'Missiles and torpedoes come from its magazine.' },
    autorepair: { name: 'AUTO-REPAIR', what: 'Its drones mend damaged modules without a hand.',
                  hand: 'A mechanic there sends them out sooner.', tip: 'Not for holes in the hull — those want hands.' },
    carbonite:  { name: 'THE CRYO BAY', what: 'Frozen prisoners keep here — alive, quiet, worth money.',
                  hand: 'It needs power, or they thaw.', tip: 'Board, take them, bring them home to the WANTED board.' },
    cloaking:   { name: 'THE CLOAK', what: 'For a few seconds they cannot see you — most shots miss.',
                  hand: 'Manned, it comes back sooner.', tip: 'Use it as their big gun is about to fire.' },
    tractor:    { name: 'THE TRACTOR BEAM', what: 'Holds their ship so it cannot run.', hand: 'More power, stronger hold.',
                  tip: 'Hold a ship you mean to board or finish.' },
    hangar:     { name: 'THE HANGAR', what: 'Your fighter launches from it, and comes back to be repaired.',
                  hand: 'A pilot or a robot flies it.', tip: 'LAUNCH and RECALL on its console.' },
  };
  /* THE CREW'S FIRSTS (update313, Act II plan „karty w trakcie": the first rank, the first 3/3, the first hurt, the first
     hungry, the first dead of a new game) — the same card, from somebody at the base, on the map or in a fight. Each once a
     game (`story.moments`); they wait in line behind a card already up. The words are the game's rules: RANKS is the sum of
     the squares, nobody heals but in a medbay or with a dose (Ship.HEAL_HP), HUNGER.EFFORT, the body menu's BAG. */
  const MOMENTS = {
    rank:     { from: 'harold', head: 'A NEW RANK',   icon: 'squares', title: (o) => `${o.name} — ${o.rank}`,
                lines: ['Rank is the sum of the squares on the skill sheet: every square filled is a step up.',
                        'It is what a hand brings to the chair, if ever promoted in the MESS.'] },
    mastered: { from: 'marcus', head: 'A SPECIALIST', icon: 'spec', title: (o) => `${o.name} — ${o.skill} 3/3`,
                lines: ['A skill full to its third square is a SPECIALISATION.',
                        'Keep them where it counts: that module works best with them in it.'] },
    wounded:  { from: 'mei',    head: 'HURT',         icon: 'medbay',  title: (o) => `${o.name} is hurt`,
                /* what she has aboard says how (update394, jj: „albo med, jak nie mamy, to apteczka”) */
                lines: (o) => (o.how === 'medbay' ? ['Nobody heals by themselves. Pick them, then click the MEDBAY:', 'whoever stands in it heals while it has power.']
                             : o.how === 'kit' ? ['There is no MEDBAY aboard. Right-click them: HEAL —', 'a dose from the medkit in your hold, 25 health.']
                             : ['No MEDBAY aboard and no medkit in the hold. A port\'s CLINIC heals,', 'and sells Medical Supplies: keep some aboard.']) },
    hungry:   { from: 'mei',    head: 'HUNGRY',       icon: 'food',    title: (o) => `${o.name} is hungry`,
                lines: ['Hungry, a hand repairs, patches and fights fires slower; starving, they lose health.',
                        'Right-click them: FEED — a meal from the hold.'] },
    killed:   { from: 'mei',    head: 'FALLEN',       icon: 'crew',    title: (o) => `${o.name} is dead`,
                lines: ['Right-click the body: SEARCH, EJECT or BAG. Bagged and brought home,',
                        'they rest on THE HILL. Left out there, they are NOT RECOVERED.'] },
  };
  const GIVER_NAME = { harold: 'HAROLD', marcus: 'MARCUS', mei: 'MEI' };
  let _queue = [];            // moments waiting for the card

  /** When each comes by itself, seconds into a fight (a trigger can bring it sooner). */
  const AT = { weapons: 1.5, shields: 16, engines: 24, piloting: 30, reactor: 38, oxygen: 48, medbay: 56 };
  /* update366 (jj: „każdy nowy moduł, jak gracz zamontuje 1. raz, powinien mieć info … podczas 1. bitwy z tym modułem”):
     a module beyond the basic seven — one a new hull came with or one fitted at a drydock — is told early in its first fight */
  const OTHER_AT = 6, OTHER_STEP = 12;
  /* top middle, under the top bar — clear of the crew list (left) and the enemy's panel (right) */
  /* update305 (jj 6.12: „tekst za szybko znika, gracz może nie zdążyć przeczytać"): 18 s on screen (was 11), a click still puts it away */
  const CARD = { W: 360, H: 104, X: 460, Y: 68, Y_MAP: 108, LIFE: 18, GAP: 5, FADE: 0.35 };   // Y_MAP: off a fight (update313)

  let _cur = null;            // { type, t }
  /* ══ THE GUNNERY LESSON (update333, jj 15.12: „jak Marcus mówi o strzelaniu, to powinien powiedzieć dokładnie, że aby
     załadować działo, potrzebna jest odpowiednia energia i załogant; ikonki i kolory tekstu — energia, broń, celownik —
     wszystko, co może być pokazane wizualnie; jak mówi, aby kliknąć broń, to powinno być pokazane: zaznaczona broń, gracz
     kliknie i zaznacza się jakiś moduł u przeciwnika, aby strzelił — niech będzie broń — tak gracz się nauczy”).
     The first card of a new game's first fight is this one, in four steps, each waiting for the player:
       load — what a gun needs to charge: ⚡ power in WEAPONS and a hand at its console, each with its ✓ / ✗ now;
       pick — her gun card outlined and pointed at: click it (or 1);
       aim  — their WEAPONS room outlined with a sight on it: click it;
       done — what happens now (it keeps firing there), a few seconds.
     A click on the card ends it; so do 75 s. `_lesson` { step, t, total } — not saved, the fight's. */
  const LESSON = { on: true, LOAD_MIN: 4, DONE_S: 7, MAX_S: 75, H: 124 };   // `on` off: the plain WEAPONS card (the old suites)
  let _lesson = null;
  let _gap = 0;               // seconds since the last went
  let _fightT = 0;
  let _rect = null;

  const _story = () => { try { return (typeof Base !== 'undefined' && Base.get) ? Base.get().story : null; } catch (e) { return null; } };
  /* THE TUTORIAL SWITCH (update333, jj 15.12: „w menu trzeba zrobić przełącznik do tego tutoriala, aby pokazywał lub nie —
     jak gracz zacznie od nowa inną korporacją, to będzie wiedział, jak grać”): OPTIONS → TUTORIAL. On unless turned off. */
  function enabled() { try { return typeof Save === 'undefined' || !Save.getSetting || Save.getSetting('tutorial') !== false; } catch (e) { return true; } }
  /** Do cards show in this game at all? (a new game only — and the tutorial on) */
  function active() { const s = _story(); return !!(s && s.fresh) && enabled(); }
  function seen(type) { return !!_story()?.modules?.includes(type); }
  function _mark(type) {
    const s = _story(); if (!s) return;
    s.modules = s.modules ?? [];
    if (!s.modules.includes(type)) s.modules.push(type);
    try { Save.save?.(); } catch (e) { /* later */ }
  }
  /** A fight began: its clock from zero. */
  function beginFight() { _fightT = 0; }

  function seenMoment(kind) { return !!_story()?.moments?.includes(kind); }
  /** A crew's first, as it happens (update313). Returns true when its card is queued — once a game, a new game only. */
  function moment(kind, info = {}) {
    if (!MOMENTS[kind] || !active() || seenMoment(kind)) return false;
    const s = _story(); if (!s) return false;
    s.moments = [...(s.moments ?? []), kind];
    try { Save.save?.(); } catch (e) { /* later */ }
    _queue.push({ moment: kind, info: { ...info }, t: 0 });
    return true;
  }
  /* the card up now runs its clock; a click on it, or its time, lets it go — shared by the fight and the map */
  function _advance(dt, click) {
    if (!_cur) return false;
    _cur.t += _held && _cur.t < 1 ? STILL : dt;
    const on = click && _rect && click.x >= _rect.x && click.x <= _rect.x + _rect.w && click.y >= _rect.y && click.y <= _rect.y + _rect.h;
    if (_cur.t >= CARD.LIFE || (on && _cur.t > 0.4)) { _cur = null; _gap = 0; }
    return !!(on && _cur === null);
  }
  /** Off a fight (update313): only the crew's firsts come up — on the map, in the hold, at a port. */
  function tick(dt, click = null, ship = null, chart = null) {
    _call = null; _ours = ship ?? chart ?? _ours;
    if (!active()) { _cur = null; _queue = []; _fl = null; return false; }
    _held = !(dt > 0);
    /* her tanks from the hold can be learnt on the map as well (update374) — the only fight lesson that comes up here */
    if (huntOn()) { _hunt.away = !ship; if (!ship) return false; }      // on the chart: the hunt waits (update383)
    if (_fl && _fl.key !== 'hopper' && !FL_MAP.includes(_fl.key)) _fl = null;
    if (_fl && !ship) {                                            // on the chart: a lesson begun on her decks waits there (update394)
      if (_fl.key === 'tanks' || _fl.done || !chart) _fl = null; else { _call = _fl.key; return false; }
    }
    if (_fl) {
      const on = click && _rect && click.x >= _rect.x && click.x <= _rect.x + _rect.w && click.y >= _rect.y && click.y <= _rect.y + _rect.h;
      if (on && (_fl.shown ?? 0) > 0.4) { _fl = null; _gap = 0; return true; }
      flStep(dt, ship);
      return false;
    }
    if (_cur) return _advance(dt, click);
    _gap += dt;
    if (_queue.length && _gap >= 1) _cur = _queue.shift();
    else if ((ship || chart) && FL.on && _gap >= 2 && seen('weapons')) {
      const k = FL_MAP.find(q => !seen('L_' + q) && (ship || FIGHT_LESSONS[q].call) && FIGHT_LESSONS[q].when(ship ?? chart));
      if (k && ship) flBegin(k); else if (k) _call = k;
    }
    return false;
  }

  /** What is due now on this ship: the first unseen module that matters or whose time has come. */
  function due(ship, fightT) {
    if (!ship?.getSystem) return null;
    const has = (t) => !!ship.getSystem(t);
    const order = ['weapons', 'shields', 'engines', 'piloting', 'reactor', 'oxygen', 'medbay'];
    const hit = {
      shields: () => (ship.shieldMax ?? 0) > 0 && ship.shieldBars < ship.shieldMax,
      oxygen: () => { try { return [...(ship.oxygen?._rooms?.values?.() ?? [])].some(r => r.level < 0.92); } catch (e) { return false; } },
      medbay: () => (ship.crew ?? []).some(c => c && !c.isPet && c.alive !== false && c.maxHp > 0 && c.hp < c.maxHp * 0.75),
    };
    /* update369 (jj 18.12: „w pierwszej bitwie miałem info o life support, a powinna być instrukcja strzelania … to wyskoczyło
       dopiero po tym, a powinno pierwsze”): the gunnery comes first — nothing, not even a module that is hit, before it */
    if (has('weapons') && !seen('weapons')) return fightT >= AT.weapons ? 'weapons' : null;
    for (const t of order) {
      if (seen(t) || !has(t)) continue;
      if (fightT >= AT[t] || hit[t]?.()) return t;
    }
    const rest = Object.keys(TIPS).filter(t => !order.includes(t) && has(t) && !seen(t));
    if (rest.length && fightT >= OTHER_AT) return rest[0];
    return null;
  }

  /** Each frame of a fight. `ship`: ours. `click`: {x, y} when the mouse went down this frame. */
  /** What a gun needs, now: { power, hand, armed, gun } of her first gun bay (update333). */
  function gunNeeds(ship) {
    const room = ship?.weaponRooms?.[0] ?? null, sys = room?.system ?? null;
    const power = !!sys && (sys.effectivePower?.() ?? sys.power ?? 0) > 0;
    const hand = !!room && !!ship.consoleOperator?.(room.id);
    const guns = (ship?.weapons ?? []).filter(Boolean);
    return { power, hand, armed: guns.some(w => w.armed), gun: guns[0] ?? null, room };
  }
  /** Their room the lesson points at: their WEAPONS, or the first module they have. */
  function lessonTarget(enemy) {
    const rooms = enemy?.rooms ?? [];
    return rooms.find(r => r.system?.type === 'weapons') ?? rooms.find(r => r.system) ?? rooms[0] ?? null;
  }
  function _lessonStep(dt, ship, ctx2) {
    const L = _lesson; L.t += _held && L.t < LESSON.LOAD_MIN ? STILL : dt; L.total += dt; L.shown = (L.shown ?? 0) + (dt > 0 ? dt : STILL);
    const n = gunNeeds(ship);
    if (L.step === 'load' && L.t >= LESSON.LOAD_MIN && n.power && n.gun) { L.step = 'pick'; L.t = 0; }
    else if (L.step === 'pick' && ctx2.aiming) { L.step = 'aim'; L.t = 0; }
    else if (L.step === 'aim' && !ctx2.aiming && !ctx2.aimed && !L.aimed) { L.step = 'pick'; L.t = 0; }
    if ((L.step === 'pick' || L.step === 'aim') && (ctx2.aimed || L.aimed)) { L.step = 'done'; L.t = 0; }
    if ((L.step === 'done' && L.t >= LESSON.DONE_S) || L.total >= LESSON.MAX_S) { _lesson = null; _cur = null; _gap = 0; }
  }
  /* UNDER A PAUSE THE LESSON GOES ON (update383): the fight's clock stands and `dt` is 0, but the player is giving the very
     orders the card asks for — so the card's own clock runs (`STILL` a frame), up to the gunnery; the time a lesson has
     (`total`) and the fight's own do not. */
  const STILL = 1 / 60;
  let _held = false;
  function update(dt, ship, click = null, ctx2 = {}) {
    if (!active()) { _cur = null; _queue = []; _lesson = null; _fl = null; return; }
    _held = !!ctx2.paused; _call = null; _ours = ship ?? _ours;
    _fightT += _held && _fightT < AT.weapons ? STILL : dt;
    /* THE PAUSE BEFORE THE FIRST SHOT (update383, jj: „taki trik, żeby przed walką nacisnąć spację na pauzę”) */
    if (FL.on && FL.pause && ship && !_fl && !_lesson && !seen('L_pause') && !seen('weapons')) { _cur = null; flBegin('pause'); return false; }
    /* the wreckage does not wait behind another card (update374): the men who could go are free now */
    if (FL.on && _fl?.key !== 'salvage' && !seen('L_salvage') && seen('weapons') && FIGHT_LESSONS.salvage.when(ship)) { _lesson = null; _cur = null; _fl = null; flBegin('salvage'); return false; }
    if (_lesson) {
      const on = click && _rect && click.x >= _rect.x && click.x <= _rect.x + _rect.w && click.y >= _rect.y && click.y <= _rect.y + _rect.h;
      if (on && (_lesson.shown ?? 0) > 0.4) { _lesson = null; _cur = null; _gap = 0; return true; }
      _lessonStep(dt, ship, ctx2);
      return false;
    }
    if (_fl) {                                                   // a fight lesson (update370): its card, its steps
      const on = click && _rect && click.x >= _rect.x && click.x <= _rect.x + _rect.w && click.y >= _rect.y && click.y <= _rect.y + _rect.h;
      if (on && (_fl.shown ?? 0) > 0.4) { _fl = null; _cur = null; _gap = 0; return true; }
      flStep(dt, ship);
      if (!_fl) _gap = 0;
      return false;
    }
    if (_cur) return _advance(dt, click);
    _gap += _held && !seen('weapons') ? STILL : dt;
    if (_queue.length && _gap >= 1) { _cur = _queue.shift(); return false; }      // a crew's first before a module (update313)
    if (_gap < CARD.GAP && _fightT > 2) return false;
    { const k = flDue(ship); if (k) { flBegin(k); return false; } }   // update370: a fight lesson before a module's plain card
    const t = due(ship, _fightT);
    if (t) {
      _cur = { type: t, t: 0 }; _mark(t);
      if (t === 'weapons' && LESSON.on && gunNeeds(ship).gun) { _lesson = { step: 'load', t: 0, total: 0 }; _cur.lesson = true; }   // the lesson, not the card (update333)
    }
    return false;
  }

  /* ── the lesson's drawing ── */
  const COL = { power: '#ffd27a', hand: '#1aff8c', gun: '#ff9a3c', aim: '#ff4a5a', text: '#d8e2f0', dim: '#7a90a8' };
  /** One line of coloured runs: [[text, colour], …] from (x, y). Returns the x it ended at. */
  function _runs(ctx, runs, x, y) {
    /* update369: the kit's rich text — a module, the air, the power … each with its icon and colour */
    if (typeof UIKit !== 'undefined' && UIKit.rich && RICH_ON.on) return UIKit.rich(ctx, runs, x, y, { size: 11 }).x;
    runs.forEach(([s, c]) => { ctx.fillStyle = c; ctx.fillText(s, x, y); x += ctx.measureText(s).width; });
    return x;
  }
  const RICH_ON = { on: true };
  const MARK = '#1aff8c';                       // the one colour of „click here” (see _outline)
  /* ══ THE FIGHT LESSONS, CLICK BY CLICK (update370, jj 18.12: „lekcje walki klik po kliku, w stylu musztry — osłony, uniki
     i pilot, naprawy i pożary, abordaż; każda pojawi się w pierwszej walce, w której jest potrzebna, z ramkami”) ══
     After the gunnery (never before it), in a new game with the tutorial on. Each when it is first needed: the SHIELDS
     when she has the module, THE DODGE (a pilot, the engines) in the first fight after the gunnery, REPAIRS when a module
     of hers is hit, FIRE when a room of hers burns, BOARDERS when theirs stand on her deck. Each step frames what to click
     and goes on by itself when it is done; a click on the card skips the lesson. Seen once a game (`L_<key>`); a module's
     plain card is marked seen with it. */
  const FL = { on: true, pause: true, DONE_S: 6, MAX_S: 70, H: 112, W: 440 };
  const flSys = (ship, t) => ship?.getSystem?.(t) ?? null;
  const flRoom = (ship, t) => { const s = flSys(ship, t); return s?.roomId ? ship.getRoomById(s.roomId) : null; };
  const flHand = (ship, room) => !!room && !!ship.consoleOperator?.(room.id);
  const flSent = (ship, room) => !!room && (ship.crew ?? []).some(c => c && c.isPlayer && !c.dead && !c.isPet && (c.homeRoomId === room.id || c.roomId === room.id));
  /** A module's power column on the console, from the power bar's click zones. */
  /** THE ONE BOX TO CLICK (update385, jj 23.12: the box of the level that will have the power, for the guns and for the
   *  engines): the lowest dark one, or the one that gives `want` bars at once; the whole column when none is dark. */
  function pipZones(z, sys, want = 0) {
    if (!sys || !z.length) return z;
    const top = sys.workingLevels ?? sys.maxPower ?? 99, k = Math.min(Math.max(sys.power ?? 0, want - 1), top - 1);
    const one = (sys.power ?? 0) < top ? z.filter(q => q.pip === k) : [];
    return one.length ? one : z;
  }
  function flPips(ship, t, want = 0) {
    const i = (ship?.systems ?? []).findIndex(s => s.type === t);
    if (i < 0 || typeof Renderer === 'undefined' || !Renderer.getPowerClickZones) return null;
    const z = pipZones(Renderer.getPowerClickZones().filter(q => q.sysIndex === i), ship.systems[i], want);
    if (!z.length) return null;
    const x0 = Math.min(...z.map(q => q.x)), y0 = Math.min(...z.map(q => q.y));
    const m = z.length === 1 ? -2 : 2;
    return { x: x0 - m, y: y0 - m, w: Math.max(...z.map(q => q.x + q.w)) - x0 + 2 * m, h: Math.max(...z.map(q => q.y + q.h)) - y0 + 2 * m };
  }
  const flBroken = (ship) => (ship?.systems ?? []).find(s => (s.damagedLevels ?? 0) > 0 && s.roomId) ?? null;
  const flFire = (ship) => (ship?.rooms ?? []).find(r => ship.fires?.hasFireInRoom?.(r.id)) ?? null;
  const flBoarders = (ship) => (ship?.crew ?? []).filter(c => c && !c.isPlayer && !c.dead && !c.isPet);
  const flBoarderRoom = (ship) => { const b = flBoarders(ship)[0]; return b ? ship.getRoomById(b.roomId) : null; };
  /** A free hand's row on the crew list, for "pick a man" — the first one not at a post of the lesson. */
  function flFreeRow(ship) {
    const c = (ship?.crew ?? []).find(m => m && m.isPlayer && !m.dead && !m.isPet);
    return c && typeof Renderer !== 'undefined' && Renderer.crewRowRect ? Renderer.crewRowRect(c) : null;
  }
  /** ONE CLICK AT A TIME (update374): somebody picked — where he goes; nobody — his row on the crew list. */
  const flPicked = () => { try { return typeof UI !== 'undefined' && (UI.getSelectedCrewAll?.() ?? []).some(c => c && c.isPlayer && !c.isPet && !c.dead); } catch (e) { return false; } };
  const flThen = (s, r, word) => flPicked() && r ? [{ r, col: MARK, word }] : [{ r: flFreeRow(s), col: MARK, word: 'PICK' }];
  /* THE WRECKAGE (update374, jj 22.12: „jeżeli w tutorialu na 1. walce lub 2. zniszczymy przeciwnika, to powinien się otworzyć
     tutorial lutu — jak zaznaczyć załoganta i wysłać go, aby zlutował skrzynie i trupa … info o różnych zbiornikach załogantów i że
     może tam zginąć, jak zabraknie tlenu i HP, lub statek ucieknie i załogant zostanie”) */
  const flSalv = () => (typeof CombatManager !== 'undefined' ? CombatManager.salvage : null) ?? null;
  const flShut = (body) => (flSalv()?.crates ?? []).find(k => k.state === 'sealed' && !k.by && (k.kind === 'body') === !!body) ?? null;
  const flCrateRect = (k) => {
    if (!k) return null;
    const w = typeof EVA !== 'undefined' ? EVA.CRATE_W : 44, h = typeof EVA !== 'undefined' ? EVA.CRATE_H : 30;
    return { x: k.x - w / 2, y: k.y - h / 2, w, h, deck: true };
  };
  const flOut = () => (flSalv()?.men ?? []).length > 0;
  const flAir = (race) => Math.round(typeof SUIT_AIR !== 'undefined' ? (SUIT_AIR.TANK[race] ?? SUIT_AIR.TANK._default) : 16);
  /* HER TANKS FROM THE HOLD (update374: „możemy uzupełnić He2 i O2, jak mamy zapasy w ładowni”) */
  const flLever = (kind) => { const r = typeof ShipConsole !== 'undefined' ? ShipConsole.feeds?.()[kind] : null; return r ? { x: r.x, y: r.y, w: r.w, h: r.h } : null; };
  const flFillable = (s, kind) => { try { return typeof Tanks !== 'undefined' && !Tanks.feedRefusal(s, kind, true); } catch (e) { return false; } };
  const flQuiet = () => typeof CombatManager === 'undefined' || !CombatManager.inProgress?.();
  const tankStep = (kind, name, col, unit) => ({
    key: kind, lines: [[['A ', COL.text], [`bottle of ${name}`, col], [' lies in your hold. Click the ', COL.text], ['TANK', COL.hand], [` lever by the ${name} gauge:`, COL.text]],
                       [[`up — the hold runs into her tank; it drops by itself when she is full. ${unit}`, COL.dim]]],
    ok: (s) => !!s.tankFeed?.[kind] || !flFillable(s, kind),
    marks: () => [{ r: flLever(kind), col: MARK, word: 'CLICK' }] });
  /* ══ WHAT COMES LATER (update375, jj 22.12: „samouczek dla rozdziału 2 … abordaż wroga, więźniowie, myśliwce”) ══ the same way:
     each once, the first time it can be done, one green frame at a time. */
  const flZone = (s, type) => {                                                   // a module's own button on the power bar (the cloak's, the hangar's)
    if (typeof Renderer === 'undefined' || !Renderer.getPowerClickZones) return null;
    const i = (s?.systems ?? []).findIndex(q => q.type === type), z = i < 0 ? [] : Renderer.getPowerClickZones().filter(q => q.sysActivateIndex === i);
    if (!z.length) return null;
    const x0 = Math.min(...z.map(q => q.x)), y0 = Math.min(...z.map(q => q.y));
    return { x: x0, y: y0, w: Math.max(...z.map(q => q.x + q.w)) - x0, h: Math.max(...z.map(q => q.y + q.h)) - y0 };
  };
  const flOrder = (k) => { const q = typeof Renderer !== 'undefined' ? Renderer.orderRects?.()?.[k] : null; return q && q.w > 4 && q.x > 0 ? { x: q.x, y: q.y, w: q.w, h: q.h } : null; };
  const flCM = () => (typeof CombatManager !== 'undefined' ? CombatManager : null);
  const flFighting = () => !!flCM()?.isActive?.();
  const flHole = (s) => (s?.rooms ?? []).find(q => s.breaches?.hasBreachInRoom?.(q.id)) ?? null;
  const flHurt = (s) => (s?.crew ?? []).filter(c => c && c.isPlayer && !c.isPet && !c.isRobot && !c.dead && !c.down && c.maxHp > 0 && c.hp < c.maxHp * 0.6).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] ?? null;
  const flBeaten = (s) => (s?.crew ?? []).find(c => c && !c.isPlayer && !c.isPet && !c.isPrisoner && !c.isPassenger && !c.dead && !c.dying && c.down) ?? null;
  const flMan = (c) => (c ? { x: c.x - 14, y: c.y - 36, w: 28, h: 40, deck: true } : null);
  const flAway = () => (flCM()?.enemyShip?.crew ?? []).filter(c => c && c.isPlayer && !c._survivor && !c.dead).length;
  const flOver = (s) => !!(typeof Game !== 'undefined' && Game.boardingOut?.()) || flAway() > 0;
  const flSelected = (c) => { try { return !!UI.getSelectedCrewAll?.().includes(c); } catch (e) { return false; } };
  const flRow = (c) => (c && typeof Renderer !== 'undefined' && Renderer.crewRowRect ? Renderer.crewRowRect(c) : null);
  const flHangar = (s) => { const sys = flSys(s, 'hangar'); return sys && typeof Fighters !== 'undefined' ? { sys, f: Fighters.of?.(sys), act: Fighters.iconAct?.(s, sys) } : null; };
  /** The craft on her platform, as the right click finds her. */
  const flCraft = (s) => { const h = flHangar(s), q = h?.f ? Fighters.seatRect?.(s, h.sys) ?? null : null; return q ? { ...q, deck: true } : h?.f ? flRoom(s, 'hangar') : null; };
  const LATER = {
    hole: {
      head: 'A HOLE IN THE HULL', module: null,
      when: (s) => !!flHole(s),
      steps: [
        { key: 'send', lines: [[['Her ', COL.text], ['air', '#8fd4ff'], [' runs out through it. Send a ', COL.text], ['hand', COL.hand], [' into that room — he welds it shut.', COL.text]],
                               [['Two weld faster. Shut the doors round it, and only that room goes empty.', COL.dim]]],
          ok: (s) => { const q = flHole(s); return !q || flSent(s, q); },
          marks: (s) => flThen(s, flHole(s), 'PATCH') },
        { key: 'wait', lines: [[['He works on his ', COL.text], ['suit', '#8fd4ff'], [' in there. Empty, he loses HP — call him out before that.', COL.text]],
                               [['Patched, LIFE SUPPORT fills the room again by itself.', COL.dim]]],
          ok: (s) => !flHole(s), wait: 20,
          marks: (s) => { const q = flHole(s); return q ? [{ r: q, col: MARK, word: 'WELDING' }] : []; } },
      ],
      done: [[['Tight again.', COL.hand], [' Heavy guns and missiles make the holes — keep somebody free for them.', COL.text]], []],
    },
    medbay: {
      head: 'A HURT MAN', module: 'medbay',
      when: (s) => !!flRoom(s, 'medbay') && !!flHurt(s) && ![flHurt(s).roomId, flHurt(s).homeRoomId].includes(flRoom(s, 'medbay').id) && !flBoarders(s).length,
      steps: [
        { key: 'send', lines: [[['He does not heal by himself. Pick the ', COL.text], ['hurt', COL.aim], [' one, then click the ', COL.text], ['MEDBAY', '#f2f6fa'], ['.', COL.text]],
                               [['It heals whoever stands in it. No power, no healing.', COL.dim]]],
          ok: (s) => { const c = flHurt(s), q = flRoom(s, 'medbay'); return !c || c.homeRoomId === q?.id || c.roomId === q?.id; },
          marks: (s) => { const c = flHurt(s); return flSelected(c) ? [{ r: flRoom(s, 'medbay'), col: MARK, word: 'CLICK' }] : [{ r: flRow(c), col: MARK, word: 'PICK' }]; } },
      ],
      done: [[['Whole again, send him back to his ', COL.text], ['post', COL.hand], ['.', COL.text]],
             [['No medbay near? Right-click him: HEAL — a dose from the hold.', COL.dim]]],
    },
    beaten: {
      head: 'ONE OF THEIRS IS DOWN', module: null,
      when: (s) => !!flBeaten(s),
      steps: [
        { key: 'menu', lines: [[['He is beaten, not dead. ', COL.text], ['RIGHT-CLICK', COL.hand], [' him: ', COL.text], ['FINISH', COL.aim], [' — or leave him lying.', COL.text]],
                               [['A right click on anybody opens what can be done with him: FEED, HEAL, SEARCH, BAG.', COL.dim]]],
          ok: (s) => !flBeaten(s), wait: 25,
          marks: (s) => [{ r: flMan(flBeaten(s)), col: MARK, word: 'RIGHT-CLICK' }] },
      ],
      done: [[['SEARCH', COL.power], [' a body: his weapon may still be on him.', COL.text]], []],
    },
    board: {
      head: 'GO OVER TO THEM', module: null, max: 180,
      when: (s) => { try { return flFighting() && typeof Story !== 'undefined' && Story.on('boarding') && !!Game.hasCommander?.() && !!Game.ordersOpen?.('board') && !flBoarders(s).length
                                 && !flCM().enemyShip?.isDerelict && (s.crew ?? []).filter(c => c.isPlayer && !c.isPet && !c.dead).length >= 3 && _fightT > 10; } catch (e) { return false; } },
      begin: (s) => { try { ShipConsole.mfdSet?.('orders'); } catch (e) { /* the page stays */ } },
      steps: [
        { key: 'pick', lines: [[['Your captain can send up to ', COL.text], ['three', COL.hand], [' across. Pick who goes — a drag of the mouse takes several.', COL.text]],
                               [['Leave a pilot and a gunner. The best in COMBAT go first.', COL.dim]]],
          ok: () => flPicked(),
          marks: (s) => [{ r: flFreeRow(s), col: MARK, word: 'PICK' }] },
        { key: 'order', lines: [[['Now ', COL.text], ['BOARD', COL.aim], ['. They cross the void and cut their airlock open. It costs the captain ', COL.text], ['5 knowledge', COL.power], ['.', COL.text]],
                                [['Out there only Pegasus and robots go unhurt; the rest lose HP all the way.', COL.dim]]],
          ok: (s) => flOver(s),
          marks: (s) => (flPicked() ? [{ r: flOrder('board'), col: MARK, word: 'CLICK' }] : [{ r: flFreeRow(s), col: MARK, word: 'PICK' }]) },
        { key: 'recall', lines: [[['On their deck: click a room of theirs to send them on. ', COL.text], ['RECALL', '#4db8ff'], [' brings them home.', COL.text]],
                                 [['Her hull gone, or your jump — whoever is still over there is lost. Call them back first.', COL.aim]]],
          ok: (s) => !flOver(s), wait: 45,
          marks: () => (flAway() ? [{ r: flOrder('recall'), col: MARK, word: 'TO CALL THEM BACK' }] : []) },
      ],
      done: [[['A crew beaten to the last man leaves you ', COL.text], ['the whole ship', COL.power], [' to search.', COL.text]], []],
    },
    prisoners: {
      head: 'A PRISONER', module: 'carbonite',
      when: (s) => (s.prisoners ?? []).length > 0 && !!flSys(s, 'carbonite'),
      steps: [
        { key: 'power', lines: [[['He lies frozen in the ', COL.text], ['CRYO BAY', '#8fd4ff'], ['. It needs ', COL.text], ['power', COL.power], [' — click its bars. Without it he thaws and gets out.', COL.text]],
                                [['One level holds one man.', COL.dim]]],
          ok: (s) => (flSys(s, 'carbonite')?.power ?? 0) >= Math.min((s.prisoners ?? []).length, flSys(s, 'carbonite')?.maxPower ?? 1),
          marks: (s) => [{ r: flPips(s, 'carbonite'), col: MARK, word: 'CLICK' }] },
      ],
      done: [[['A PRISON on the map', COL.hand], [' pays for him, and so does home. A face off the ', COL.text], ['WANTED', COL.power], [' board pays most.', COL.text]],
             [['Loose on your deck? Beat him, then right-click: CELL.', COL.dim]]],
    },
    cloak: {
      head: 'THE CLOAK', module: 'cloaking',
      when: (s) => { const c = flSys(s, 'cloaking'); return flFighting() && _fightT > 6 && !!c && (c.effectivePower?.() ?? c.power) > 0 && !c.cloakActive && !(c.cloakCd > 0); },
      steps: [
        { key: 'on', lines: [[['For a few seconds they cannot see her — most shots ', COL.text], ['miss.', COL.hand], [' Click the cloak when their gun is about to fire.', COL.text]],
                             [['Then it has to charge again. A hand at it brings it back sooner.', COL.dim]]],
          ok: (s) => { const c = flSys(s, 'cloaking'); return !c || c.cloakActive || c.cloakCd > 0; },
          marks: (s) => [{ r: flZone(s, 'cloaking'), col: MARK, word: 'CLICK' }] },
      ],
      done: [[['Their charge bars are over their guns', COL.power], [' — wait for the big one.', COL.text]], []],
    },
    fighter: {
      head: 'YOUR FIGHTER', module: 'hangar', max: 180,
      when: (s) => { const h = flHangar(s); return flFighting() && _fightT > 5 && !!h?.f && h.f.state === 'docked'; },
      steps: [
        { key: 'pilot', lines: [[['She needs a ', COL.text], ['pilot', COL.hand], ['. Pick a man, then ', COL.text], ['RIGHT-CLICK', COL.hand], [' the fighter: BOARD.', COL.text]],
                                [['Your best PILOTING after the helmsman. A robot cannot fly her alone.', COL.dim]]],
          ok: (s) => { const f = flHangar(s)?.f; return !f || f.state !== 'docked' || !!(f.pilot && !f.pilot.isRobot); },
          marks: (s) => (flPicked() ? [{ r: flCraft(s), col: MARK, word: 'RIGHT-CLICK' }] : [{ r: flFreeRow(s), col: MARK, word: 'PICK' }]) },
        { key: 'ready', lines: [[['Now a ', COL.text], ['hand', COL.hand], [' at the launch console in the hangar, and ', COL.text], ['2 power', COL.power], ['.', COL.text]],
                                [['The word under its sign on the console says what is missing: NO OP, 2 PWR.', COL.dim]]],
          ok: (s) => { const h = flHangar(s); return !h?.f || h.f.state !== 'docked' || !!h.act?.on; },
          marks: (s) => (flHangar(s)?.act?.text === '2 PWR' ? [{ r: flPips(s, 'hangar', 2), col: MARK, word: 'CLICK' }] : flThen(s, flRoom(s, 'hangar'), 'CLICK')) },
        { key: 'go', lines: [[['LAUNCH', COL.hand], [' — the button of the hangar on the console. The lift takes her down and she flies at them.', COL.text]],
                             [['With a gun picked you can also click one of theirs in the air.', COL.dim]]],
          ok: (s) => { const f = flHangar(s)?.f; return !f || f.state !== 'docked' || f.order === 'launch'; },
          marks: (s) => [{ r: flZone(s, 'hangar'), col: MARK, word: 'LAUNCH' }] },
        { key: 'back', lines: [[['The same button now says ', COL.text], ['RECALL', COL.power], ['. She comes home to mend and to load.', COL.text]],
                               [['Jump with her outside and she is lost, her pilot with her.', COL.aim]]],
          ok: (s) => { const f = flHangar(s)?.f; return !f || (f.state === 'docked' && f.order !== 'launch'); }, wait: 25,
          marks: (s) => [{ r: flZone(s, 'hangar'), col: MARK, word: 'RECALL' }] },
      ],
      done: [[['A won fight brings her home by itself.', COL.text]], []],
    },
  };
  /* ══ FOUR MORE FIRSTS (update394, jj 27.12) ══ „jak zaczyna brakować powietrza 1. raz, powinno być info, że trzeba włączyć na 2 lev
     energię lub posłać gościa do pompowania”; „jak 1. raz mamy przegrzany reaktor … zmniejsz energię z innych modułów i wyślij załoganta,
     aby przy konsoli schłodził dodatkowo”; „jak mamy rannego i apteczkę … info, jak wyleczyć go”; „jak ktoś zginie na statku, to info na
     temat przeszukania, wyrzucenia za burtę ciała, jak schowania w torbę do ładowni”. The numbers are the game's: a hand is one level
     of the pump more (OXYGEN.MANNED_LEVELS), the core cools with 30 % of the power free (REACTOR_HEAT_CONFIG.coolBands). */
  const THIN = 0.8;                                                                     // of a full ship: the air is running out
  const flAirNow = (s) => { try { return s?.oxygen?.averageO2?.() ?? 1; } catch (e) { return 1; } };
  const flHeat = () => (typeof REACTOR_HEAT_CONFIG !== 'undefined' ? REACTOR_HEAT_CONFIG : { warnHeat: 70, coolBands: [{ free: 0.3 }], maxCelsius: 1300 });
  const flFree = () => Math.min(...flHeat().coolBands.map(b => b.free));
  const flBody = (s) => (s?.crew ?? []).find(c => c && c.dead && !c.isPet && !c.isRobot && !c.ejected && !c.bagged) ?? null;
  const flWheel = () => typeof Renderer !== 'undefined' && !!Renderer.RADIAL?.open;
  /** The lit bar to take: of the module that can best wait — never the reactor, the air, the helm. */
  function flSpare(s) {
    const rank = ['artillery', 'cloaking', 'tractor', 'autorepair', 'hangar', 'medbay', 'shields', 'weapons', 'engines'];
    const sys = (s?.systems ?? []).map((q, i) => ({ q, i })).filter(({ q }) => rank.includes(q.type) && (q.power ?? 0) > 0)
      .sort((a, b) => (b.q.power - a.q.power) || rank.indexOf(a.q.type) - rank.indexOf(b.q.type))[0];
    if (!sys || typeof Renderer === 'undefined' || !Renderer.getPowerClickZones) return null;
    const z = Renderer.getPowerClickZones().find(q => q.sysIndex === sys.i && q.pip === sys.q.power - 1);
    return z ? { x: z.x - 2, y: z.y - 2, w: z.w + 4, h: z.h + 4 } : null;
  }
  Object.assign(LATER, {
    air: {
      head: 'THE AIR IS RUNNING OUT', call: 'Her air is running low.', module: 'oxygen', max: 90, at: { x: 420, y: 68, w: 440, h: 112 },
      when: (s) => !!flRoom(s, 'oxygen') && flAirNow(s) < THIN && !flHole(s) && !(flSys(s, 'oxygen').power >= 2 && flHand(s, flRoom(s, 'oxygen'))),
      steps: [
        { key: 'pump', lines: [[['LIFE SUPPORT', '#8fd4ff'], [' pumps too little. Light its ', COL.text], ['second bar', COL.power], [' — or send a ', COL.text], ['hand', COL.hand], [' to it: he pumps one level more.', COL.text]],
                               [['Pick a man, click the framed room. Both together fill her fastest.', COL.dim]]],
          ok: (s) => { const o = flSys(s, 'oxygen'), q = flRoom(s, 'oxygen'); return !o || (o.power ?? 0) >= Math.min(2, o.workingLevels ?? 2) && (o.power ?? 0) >= 2 || flHand(s, q) || flSent(s, q); },
          marks: (s) => [{ r: flPips(s, 'oxygen', 2), col: MARK, word: 'CLICK' }, { r: flRoom(s, 'oxygen'), col: MARK, word: flPicked() ? 'CLICK' : 'OR A HAND HERE' }] },
      ],
      done: [[['It pumps out of her ', COL.text], ['AIR', '#8fd4ff'], [' tank: no litres there, no air in the rooms.', COL.text]],
             [['LOW O₂ on the panel says it is thin. Below that the crew lose HP.', COL.dim]]],
    },
    heat: {
      head: 'THE REACTOR IS TOO HOT', call: 'The reactor is running hot.', module: 'reactor', max: 120, at: { x: 420, y: 68, w: 440, h: 124 },
      when: (s) => !!flSys(s, 'reactor') && (s.reactorHeat ?? 0) >= flHeat().warnHeat,
      steps: [
        { key: 'less', lines: [[['It gives almost all it has, and that heats it. ', COL.text], ['Take power', COL.power], [' from what can wait: click a ', COL.text], ['lit bar', COL.power], ['.', COL.text]],
                               [[`It cools when ${Math.round(flFree() * 100)}% of the power is free. Too hot, it burns out a level of its own.`, COL.dim]]],
          ok: (s) => (s.reactorLoad ?? 0) <= 1 - flFree() + 1e-6,
          marks: (s) => [{ r: flSpare(s), col: MARK, word: 'CLICK' }] },
        { key: 'hand', lines: [[['Now a ', COL.text], ['hand', COL.hand], [' at the ', COL.text], ['REACTOR', COL.power], [' console: he cools the core on top of it.', COL.text]],
                               [['Pick a man, click the reactor room.', COL.dim]]],
          ok: (s) => flHand(s, flRoom(s, 'reactor')) || flSent(s, flRoom(s, 'reactor')),
          marks: (s) => flThen(s, flRoom(s, 'reactor'), 'COOL IT') },
      ],
      done: [[['The gauge ', COL.text], ['CORE', COL.power], [' falls now. Give the power back when it is cool.', COL.text]],
             [['Every shot of your guns warms it too — a long fight runs hot.', COL.dim]]],
    },
    medkit: {
      head: 'A HURT MAN', call: 'One of yours is hurt.', module: null, max: 60, at: { x: 420, y: 68, w: 440, h: 124 },
      when: (s) => !flRoom(s, 'medbay') && !!flHurt(s) && !flBoarders(s).length && (() => { try { return !s.healRefusal(flHurt(s)); } catch (e) { return false; } })(),
      steps: [
        { key: 'dose', lines: [[['No MEDBAY aboard, but a ', COL.text], ['MEDKIT', COL.hand], [' in the hold. ', COL.text], ['RIGHT-CLICK', COL.hand], [' the hurt one and take ', COL.text], ['HEAL', '#ff8fa0'], ['.', COL.text]],
                               [[`One dose gives ${typeof Ship !== 'undefined' ? Ship.HEAL_HP ?? 25 : 25} HP and takes a few seconds. Not while somebody shoots at him.`, COL.dim]]],
          ok: (s) => { const c = flHurt(s); return !c || (c._busyT ?? 0) > 0; },
          marks: (s) => (flWheel() ? [] : [{ r: flMan(flHurt(s)), col: MARK, word: 'RIGHT-CLICK' }]) },
      ],
      done: [[['A ', COL.text], ['MEDBAY', '#f2f6fa'], [' heals for nothing, whoever stands in it — a drydock can fit one.', COL.text]],
             [['Ports sell Medical Supplies. Keep a few doses aboard.', COL.dim]]],
    },
    body: {
      head: 'A BODY ON HER DECK', call: 'There is a body on her deck.', module: null, from: 'mei', max: 90, at: { x: 420, y: 68, w: 440, h: 146 }, doneS: 5,
      when: (s) => !!flBody(s) && !flBoarders(s).length,
      steps: [
        { key: 'menu', lines: [[['RIGHT-CLICK', COL.hand], [' it. Three things can be done:', COL.text]],
                               [['SEARCH', COL.power], [' — his weapon, his pockets.  ', COL.text], ['EJECT', COL.aim], [' — out of the airlock.', COL.text]],
                               [['BAG', '#ffd700'], [' — into the hold: one of ours gets his grave on THE HILL.', COL.text]],
                               [['Left lying it rots, and the crew fall ill.', COL.dim]]],
          ok: (s) => !flBody(s) || (flWheel() && (_fl?.t ?? 0) > 2.5), wait: 40,
          marks: (s) => (flWheel() ? [] : [{ r: ((c) => (c ? { x: c.x - 18, y: c.y - 24, w: 36, h: 28, deck: true } : null))(flBody(s)), col: MARK, word: 'RIGHT-CLICK' }]) },
      ],
      done: [[['A hand walks over and does it. ', COL.text], ['A bag takes room in the hold.', COL.dim]], []],
    },
  });
  const FIGHT_LESSONS = {
    pause: {
      head: 'BEFORE THE FIRST SHOT', module: null, max: 20, doneS: 3.5,
      steps: [
        { key: 'space', cap: true, lines: [[['Press ', COL.text], ['SPACE', COL.power], [': the fight stands still. That is the trick — ', COL.text], ['stop before the first shot', COL.hand], ['.', COL.text]],
                                           [['You lose nothing by it. Do it before every fight.', COL.dim]]],
          ok: () => _held, wait: 14 },
      ],
      done: [[['Now your orders: ', COL.text], ['hands', COL.hand], [' to their posts, ', COL.text], ['power', COL.power], [', a gun and its target.', COL.text]],
             [['They all count while the clock stands. SPACE again — and it runs.', COL.dim]]],
    },
    salvage: {
      head: 'THE WRECKAGE', module: null, max: 240, at: { x: 174, y: 68, w: 380, h: 132 }, first: true,
      when: () => !!flShut(false) || !!flShut(true),
      steps: [
        { key: 'send', lines: [[['She is gone — her ', COL.text], ['CARGO', COL.power], [' drifts. Pick a ', COL.text], ['hand', COL.hand], [', then click a CRATE: he flies out and cuts it open.', COL.text]],
                               [['Take what fits, then DONE. He comes back by himself.', COL.dim]]],
          ok: () => flOut() || !flShut(false),
          marks: (s) => flThen(s, flCrateRect(flShut(false)), 'CLICK') },
        { key: 'air', get lines() {                                 // read when it is told: the bottles are crew.js's numbers
            return [[['Out there he lives on his ', COL.text], ['suit', '#8fd4ff'], [', the blue bar over him: ', COL.text],
                     [`Pegasus ${flAir('pegasus')} s`, '#9fdcff'], [', ', COL.text], [`Terra ${flAir('terra')} s`, '#ff9a40'], [`, others ${flAir('_default')} s of air.`, COL.text]],
                    [['Empty, the void takes his HP — then he is DEAD. Jump while he is out: he is left behind for good.', COL.aim]]]; },
          ok: () => !flOut(), wait: 60,
          marks: () => { const m = (flSalv()?.men ?? []).find(q => q.phase !== 'muster'); return m ? [{ r: { x: m.c.x - 14, y: m.c.y - 40, w: 28, h: 44, deck: true }, col: MARK, word: 'HIS AIR' }] : []; } },
        { key: 'body', lines: [[['Now the ', COL.text], ['BODY', '#ffb0a0'], [': the same way — pick a hand, click him. His weapon may still be on him.', COL.text]],
                               [['Two things on one trip: click the second one while he is out. Mind his air.', COL.dim]]],
          ok: () => !flShut(true) || flOut(),
          marks: (s) => flThen(s, flCrateRect(flShut(true)), 'SEARCH') },
      ],
      done: [[['Wait till everybody is ', COL.text], ['back aboard', COL.hand], [', then JUMP.', COL.text]],
             [['What you leave out there stays there.', COL.dim]]],
    },
    tanks: {
      head: 'FILL HER TANKS', module: null, max: 120, at: { x: 174, y: 68, w: 380, h: 124 },
      when: (s) => flQuiet() && !flOut() && (flFillable(s, 'he2') || flFillable(s, 'air')) && !!(flLever('he2') || flLever('air')),
      steps: [tankStep('he2', 'He2', '#ff8a95', 'No He2, no jump.'), tankStep('air', 'AIR', '#8fd4ff', 'No air, nobody breathes.')],
      done: [[['Any time there is no fight: ', COL.text], ['on the map, in a port, after a win.', COL.hand]],
             [['Buy bottles at the base or a port and keep one of each in the hold.', COL.dim]]],
    },
    shields: {
      head: 'YOUR SHIELDS', module: 'shields',
      when: (s) => !!flSys(s, 'shields'),
      steps: [
        { key: 'power', lines: [[['SHIELDS', '#4db8ff'], [' need ', COL.text], ['2 power', COL.power], [' bars for one layer. Click the dark bars under SHD.', COL.text]],
                                [['No free power? Take a bar from another module — click its lit bar.', COL.dim]]],
          ok: (s) => (flSys(s, 'shields')?.power ?? 0) >= 2,
          marks: (s) => [{ r: flPips(s, 'shields', 2), col: COL.power, word: 'CLICK' }] },
        { key: 'hand', lines: [[['A ', COL.text], ['hand', COL.hand], [' at the SHIELDS console brings a layer back faster. Pick a man, click SHIELDS.', COL.text]],
                               [['He holds it while you fight — power and a hand, like the guns.', COL.dim]]],
          ok: (s) => flHand(s, flRoom(s, 'shields')) || flSent(s, flRoom(s, 'shields')),
          marks: (s) => flThen(s, flRoom(s, 'shields'), 'CLICK') },
      ],
      done: [[['Each layer stops ', COL.text], ['one shot', '#4db8ff'], ['. Their lasers must break it first —', COL.text]],
             [['missiles go through. Hit their SHIELDS first when they have more than you can break.', COL.dim]]],
    },
    evade: {
      head: 'THE DODGE', module: 'piloting',
      when: (s) => !!flSys(s, 'piloting') && !!flSys(s, 'engines'),
      steps: [
        { key: 'pilot', lines: [[['A ', COL.text], ['PILOT', '#ffd700'], [' in the COCKPIT: without one she does not dodge at all.', COL.text]],
                                [['Pick a man, click the COCKPIT. The best pilot of yours flies her best.', COL.dim]]],
          ok: (s) => flHand(s, flRoom(s, 'piloting')) || flSent(s, flRoom(s, 'piloting')),
          marks: (s) => flThen(s, flRoom(s, 'piloting'), 'CLICK') },
        { key: 'engines', lines: [[['ENGINES', '#1aff8c'], [': more ', COL.text], ['power', COL.power], [' in them, more of their shots miss. Light their bars.', COL.text]],
                                  [['A hand at the drive adds a little more.', COL.dim]]],
          ok: (s) => { const e = flSys(s, 'engines'); return !e || e.power >= Math.min(2, e.maxPower ?? 2); },
          marks: (s) => [{ r: flPips(s, 'engines'), col: COL.power, word: 'CLICK' }] },
      ],
      done: [[['EVADE', '#1aff8c'], [' on the panel below: the chance a shot of theirs misses.', COL.text]],
             [['A pilot, power in the engines, a hand at them — each adds to it.', COL.dim]]],
    },
    repair: {
      head: 'A MODULE IS HIT', module: null,
      when: (s) => !!flBroken(s),
      steps: [
        { key: 'send', lines: [[['A ', COL.text], ['red bar', COL.aim], [' under a module: it is broken. Send a ', COL.text], ['hand', COL.hand], [' into that room.', COL.text]],
                               [['Pick a man, click the framed room. He repairs it bar by bar.', COL.dim]]],
          ok: (s) => { const b = flBroken(s); return !b || flSent(s, s.getRoomById(b.roomId)); },
          marks: (s) => { const b = flBroken(s); return flThen(s, b ? s.getRoomById(b.roomId) : null, 'REPAIR'); } },
        { key: 'wait', lines: [[['He ', COL.text], ['repairs', COL.hand], [' it — watch the red bars turn back.', COL.text]],
                               [['Two hands repair faster. A module hit to nothing stops working till then.', COL.dim]]],
          ok: (s) => !flBroken(s), wait: 20,
          marks: (s) => { const b = flBroken(s); return [{ r: b ? s.getRoomById(b.roomId) : null, col: COL.hand, word: 'REPAIRING' }]; } },
      ],
      done: [[['Then send him back to his post', COL.text], [' — a module works best with its hand.', COL.dim]], []],
    },
    fire: {
      head: 'FIRE ABOARD', module: null,
      when: (s) => !!flFire(s),
      steps: [
        { key: 'send', lines: [[['A ', COL.text], ['fire', '#ff8a3c'], [' burns the room, its module and the ', COL.text], ['air', '#8fd4ff'], ['. Send a hand in.', COL.text]],
                               [['Pick a man, click the burning room — he puts it out. It spreads if left.', COL.dim]]],
          ok: (s) => { const r = flFire(s); return !r || flSent(s, r); },
          marks: (s) => flThen(s, flFire(s), 'FIRE') },
      ],
      done: [[['No ', COL.text], ['air', '#8fd4ff'], [', no fire: open its doors to space and it dies too —', COL.text]],
             [['but so does a man left in there. Close them again after.', COL.dim]]],
    },
    boarders: {
      head: 'BOARDERS!', module: null,
      when: (s) => flBoarders(s).length > 0,
      steps: [
        { key: 'send', lines: [[['They are on her ', COL.text], ['deck', COL.aim], ['. Send your ', COL.text], ['hands', COL.hand], [' into their room — more of yours than of them.', COL.text]],
                               [['Pick a man (or drag a box round several), click the framed room.', COL.dim]]],
          ok: (s) => { const r = flBoarderRoom(s); return !r || flSent(s, r); },
          marks: (s) => flThen(s, flBoarderRoom(s), 'FIGHT') },
      ],
      done: [[['Hurt men walk to the ', COL.text], ['MEDBAY', '#f2f6fa'], [' to heal. Boarders go for modules —', COL.text]],
             [['the one they wreck is the one they stand in.', COL.dim]]],
    },
  };
  /* ══ THE CAT AND THE HOPPERS (update383, jj 23.12: „jakoś to usprawnić, żeby gościu zobaczył, o co chodzi z tym kotem i
     łapaniem szczurów”) ══ Begun by the game when the first pair comes aboard, on her decks (game.js `_stowTick`). While the
     first card is read the cat waits (`huntHeld`), then she goes; both are framed. On the chart (no `ship`) it all waits. */
  const flPet = (s) => (s?.crew ?? []).find(c => c && c.isPet && c.alive) ?? null;
  const flHops = (s) => (s?.pests ?? []).filter(p => p && p.isRat && p.alive);
  const flHopBox = (s) => { const p = flHops(s)[0], r = p && s.getRoomById(p.roomId); return r ? { x: p.x - 16, y: Pest.ductFloor(r) - 22, w: 32, h: 26, deck: true } : null; };
  let _hunt = { kills: 0, away: false };
  FIGHT_LESSONS.hopper = {
    head: 'HOPPERS IN THE DUCTS', from: 'mei', module: null, max: 90, at: { x: 420, y: 110, w: 440, h: 124 }, doneS: 9,
    when: () => false,                                          // never by itself: the game begins it
    steps: [
      { key: 'see', lines: [[['Hear the squeaking? ', COL.text], ['DUST HOPPERS', COL.aim], [' in the ', COL.text], ['DUCT', COL.power], [', the crawlway under the deck.', COL.text]],
                            [['They eat the food in your hold, grow, breed — and then they chew the wiring.', COL.dim]]],
        ok: (s) => !flHops(s).length, wait: 10,
        marks: (s) => [{ r: flHopBox(s), col: COL.aim, word: 'HOPPER' }] },
      { key: 'cat', get lines() { return _hunt.cat === false
          ? [[['No ', COL.text], ['CAT', COL.hand], [' aboard, and the crew cannot get in there.', COL.text]], [['Without air in the room the duct empties too — that kills them, slowly.', COL.dim]]]
          : [[['Now watch the ', COL.text], ['CAT', COL.hand], [': hungry, she finds them, goes into the duct and ', COL.text], ['catches them herself', COL.hand], ['.', COL.text]],
             [['Fed, she only sits and stares at the grille. The crew cannot get in there — she can.', COL.dim]]]; },
        ok: (s) => !flHops(s).length || (flPet(s)?.kills ?? 0) > _hunt.kills, wait: 45,
        marks: (s) => { const c = flPet(s); return [{ r: c ? { x: c.x - 14, y: (c._ductY ?? c.y) - 24, w: 28, h: 28, deck: true } : null, col: COL.hand, word: c?._ductPestId ? 'CATCHING' : 'THE CAT' }, { r: c?._ductPestId ? null : flHopBox(s), col: COL.aim, word: 'HOPPER' }]; } },
    ],
    done: [[['Keep her ', COL.text], ['a little hungry', COL.hand], [' and your ducts stay clean.', COL.text]],
           [['Every catch is a meal for her. A hold full of rations draws more hoppers in.', COL.dim]]],
  };
  function beginHunt(ship) {
    if (!FL.on || !active() || seen('L_hopper')) return false;
    _hunt = { kills: flPet(ship)?.kills ?? 0, away: false, cat: !!flPet(ship), sq: 0 };
    _cur = null; flBegin('hopper'); return true;
  }
  const huntOn = () => _fl?.key === 'hopper';
  /** The cat waits while the first card is read, and while the player looks at the chart. */
  const huntHeld = () => huntOn() && !_fl.done && (_fl.i === 0 || _hunt.away);
  Object.assign(FIGHT_LESSONS, LATER);
  const FL_ORDER = ['salvage', 'shields', 'evade', 'boarders', 'fire', 'hole', 'air', 'heat', 'beaten', 'repair', 'medbay', 'medkit', 'body', 'fighter', 'cloak', 'prisoners', 'board', 'tanks'];
  /* OFF A FIGHT TOO (update394): air, heat, wounds and the dead do not wait for the next one. On her decks the lesson itself; on
     the chart, where her rooms are out of sight, a line that calls the player to them (`_call`). */
  const FL_MAP = ['fire', 'hole', 'air', 'heat', 'repair', 'medbay', 'medkit', 'body', 'tanks'];
  let _call = null, _ours = null;                               // `_ours`: the ship last told of
  let _fl = null;    // { key, i, t, total, done }
  function flDue(ship) {
    if (!FL.on || !ship || !seen('weapons')) return null;
    /* her fight is won: only the wreckage, a broken module, a fire, and the tanks are still of use (update374) */
    const after = typeof CombatManager !== 'undefined' && !!CombatManager.isVictory?.();
    return FL_ORDER.find(k => !seen('L_' + k) && !(after && ['shields', 'evade'].includes(k)) && FIGHT_LESSONS[k].when(ship)) ?? null;
  }
  function flBegin(key) {
    _fl = { key, i: 0, t: 0, total: 0, done: false };
    _mark('L_' + key);
    const m = FIGHT_LESSONS[key].module; if (m) _mark(m);
    FIGHT_LESSONS[key].begin?.();
    if (key === 'evade') _mark('engines');
  }
  function flStep(dt, ship) {
    const L = _fl, D = FIGHT_LESSONS[L.key];
    L.t += _held && L.t < LESSON.LOAD_MIN ? STILL : dt; L.total += dt; L.shown = (L.shown ?? 0) + (dt > 0 ? dt : STILL);
    if (L.done) { if (L.t >= (D.doneS ?? FL.DONE_S)) _fl = null; return; }
    const st = D.steps[L.i];
    if (st.key === 'see' && L.t > 3.5 && !_hunt.sq) { _hunt.sq = 1; if (typeof Audio !== 'undefined') Audio.sfx?.squeak?.(0.7); }
    if ((st.ok(ship) && L.t > 0.3) || (st.wait && L.t >= st.wait)) {
      L.i++; L.t = 0;
      if (L.i >= D.steps.length) { L.done = true; }
    }
    if (L.total >= (D.max ?? FL.MAX_S)) _fl = null;
  }
  /** Where a frame goes on the screen (update391): a room, and what is marked `deck` — a man, a crate, a craft — stand among
   *  the hulls, seen through the fight's lens; a row, a pip, a button are the screen's own. */
  const _seen = (r, ship = null) => (ship && r && r.cx !== undefined && typeof Iso !== 'undefined' && Iso.bayRect?.(ship, r)) ? { ...Iso.bayRect(ship, r), id: r.id } : (typeof Lens !== 'undefined' && r && (r.deck || r.cx !== undefined) ? Lens.rect({ x: r.x, y: r.y, w: r.w, h: r.h, id: r.id }) : r);
  /** A module's sign on the screen: the plate on her deck in 3D, the badge in the room's corner from the side (update406). */
  function _badge(ship, sys) { const p = typeof Iso !== 'undefined' && Iso.plateRect?.(ship, sys); if (p) return p; const q = sys?.badgeRect?.(); return q ? _seen({ ...q, deck: true }) : null; }
  function flMarks(ctx, ship, now) {
    if (!_fl || _fl.done || !ship || _call) return [];                    // on the chart her rooms are not there to frame (update394)
    const st = FIGHT_LESSONS[_fl.key].steps[_fl.i], out = [];
    (st.marks?.(ship) ?? []).forEach(m => { if (m?.r) { const r = _seen(m.r, ship); _outline(ctx, r, m.col, m.word, now); out.push({ what: m.word, ...r }); } });
    return out;
  }
  function _drawFight(ctx, face, at = null) {
    const L = _fl, D = FIGHT_LESSONS[L.key];
    if (typeof face === 'function') face = face(D.from ?? 'marcus');
    const a = Math.min(1, (L.shown ?? 0) / CARD.FADE, L.done ? (FL.DONE_S - L.t) / CARD.FADE : 1);
    const w = D.at?.w ?? FL.W, x = D.at?.x ?? Math.round(CARD.X + CARD.W / 2 - w / 2), h = D.at?.h ?? FL.H;     // clear of JUMP after a win (update374)
    const y = at && !['tanks', 'hopper'].includes(L.key) ? Math.max(at.y ?? 0, D.at?.y ?? CARD.Y) + 4 : D.at?.y ?? CARD.Y;      // on the map, under its buttons (update394)
    _rect = { x, y, w, h };
    ctx.save();
    ctx.globalAlpha = Math.max(0, a);
    _frame(ctx, x, y, w, h, face, 0.95);
    ctx.textAlign = 'left';
    const n = D.steps.length, k = L.done ? n : L.i;
    ctx.fillStyle = '#c8a860'; ctx.font = '9px Share Tech Mono, monospace';
    ctx.fillText(`${GIVER_NAME[D.from ?? 'marcus']} · ${D.head} · ${Math.min(n, k + 1)} / ${n}`, x + 70, y + 16);
    ctx.textAlign = 'right'; ctx.fillStyle = '#5f7893'; ctx.fillText('click here to skip', x + w - 10, y + 16); ctx.textAlign = 'left';
    const lines = L.done ? D.done : D.steps[L.i].lines;
    const R = typeof UIKit !== 'undefined' && UIKit.rich;
    let yy = y + 36;
    lines.forEach((runs, i) => {
      if (!runs.length) return;
      ctx.font = i === 0 ? '12px Share Tech Mono, monospace' : '11px Share Tech Mono, monospace';
      yy = (R ? UIKit.rich(ctx, runs, x + 70, yy, { maxW: w - 82, lh: 15, size: 11 }).y : (_runs(ctx, runs, x + 70, yy), yy)) + (i === 0 ? 20 : 16);
    });
    if (!L.done) { ctx.fillStyle = '#7a90a8'; ctx.font = '9px Share Tech Mono, monospace'; ctx.fillText(D.steps[L.i].cap ? 'press the key' : L.key === 'hopper' ? (L.i ? 'watch her' : 'look at the ducts') : (flFighting() ? 'do it — the card goes on by itself · SPACE pauses the fight' : 'do it — the card goes on by itself'), x + 70, y + h - 10);
      if (D.steps[L.i].cap && typeof Drill !== 'undefined') Drill.spaceKey(ctx, x + w - 142, y + h - 32, 130, 24, _held ? 0 : L.total); }
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = i < k ? COL.hand : i === k ? '#ffd27a' : '#2a3448';
      ctx.beginPath(); ctx.arc(x + 22 + i * 14, y + h - 14, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    return { fight: L.key, rect: _rect };
  }

  function _bolt(ctx, cx, cy, s, col) {
    ctx.fillStyle = col; ctx.beginPath();
    ctx.moveTo(cx + s * 0.15, cy - s * 0.5); ctx.lineTo(cx - s * 0.3, cy + s * 0.08); ctx.lineTo(cx - s * 0.02, cy + s * 0.08);
    ctx.lineTo(cx - s * 0.15, cy + s * 0.5); ctx.lineTo(cx + s * 0.3, cy - s * 0.1); ctx.lineTo(cx + s * 0.02, cy - s * 0.1); ctx.closePath(); ctx.fill();
  }
  function _sight(ctx, cx, cy, r, col, lw = 1.5) {
    ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.moveTo(cx - r * 1.5, cy); ctx.lineTo(cx - r * 0.4, cy); ctx.moveTo(cx + r * 0.4, cy); ctx.lineTo(cx + r * 1.5, cy);
    ctx.moveTo(cx, cy - r * 1.5); ctx.lineTo(cx, cy - r * 0.4); ctx.moveTo(cx, cy + r * 0.4); ctx.lineTo(cx, cy + r * 1.5); ctx.stroke();
  }
  function _icon(ctx, kind, cx, cy, s) {
    ctx.save();
    if (kind === 'power') _bolt(ctx, cx, cy, s, COL.power);
    else if (kind === 'hand' && typeof StoryView !== 'undefined' && StoryView.drawHintIcon) StoryView.drawHintIcon(ctx, 'crew', cx, cy, s * 0.8, COL.hand);
    else if (kind === 'gun' && typeof Renderer !== 'undefined' && Renderer.drawSystemIcon) Renderer.drawSystemIcon(ctx, 'weapons', cx, cy, s, COL.gun);
    else if (kind === 'aim') _sight(ctx, cx, cy, s * 0.32, COL.aim);
    ctx.restore();
  }
  /* ONE COLOUR SAYS "CLICK HERE" (update374, jj 22.12: „zawsze ten sam kolor … zielony jest ok”): every frame of every
     lesson — the drill, a fight, a port, the wreckage — is this green, with an arrow and a word. */
  /** A pulsing frame round a rectangle, an arrow onto it with its word: from above, from below (`below`, or when there is no
   *  room over it), or from the right for what stands in the top left corner (the crew list). */
  /* THE FINGER, DRAWN ANEW (update411, jj 1.01: „zielone info, zielona strzałka i napis »pick« słabo graficznie”): corners of light that breathe round the thing, a veil of green on it, a cut stone of an arrow
     with a light running down it, and the word on a plate of the windows' own finish. Still one colour for „click here”: MARK. */
  function _outline(ctx, r, _col, word, now, below = false) {
    const side = r.x < 200 && (r.y < 60 || (r.x < 20 && r.y < 420 && r.w < 200));          // any row of the crew list, not only the first (update375)
    if (!side && r.y < 60) below = true;
    const p = 0.5 + 0.5 * Math.sin(now * 5), G = (a) => `rgba(38,255,150,${a})`;
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const L = r.poly ? r.poly.map(q => ({ x: q.x, y: q.y })) : [[-4 - p * 2, -4 - p * 2], [1, -1], [1, 1], [-1, 1]].map((_, i) => ({ x: i === 1 || i === 2 ? r.x + r.w + 4 + p * 1.5 : r.x - 4 - p * 1.5, y: i > 1 ? r.y + r.h + 4 + p * 1.5 : r.y - 4 - p * 1.5 }));
    const path = () => { ctx.beginPath(); L.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))); ctx.closePath(); };
    path(); ctx.fillStyle = G(0.05 + 0.05 * p); ctx.fill(); ctx.strokeStyle = G(0.16); ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = G(0.45); ctx.lineWidth = 1; ctx.stroke();
    L.forEach((q, i) => {                                            // the corners, bright
      const a = L[(i + L.length - 1) % L.length], b = L[(i + 1) % L.length], arm = (z) => { const d = Math.hypot(z.x - q.x, z.y - q.y) || 1, k = Math.min(16, d * 0.34) / d; return { x: q.x + (z.x - q.x) * k, y: q.y + (z.y - q.y) * k }; }, A = arm(a), C = arm(b);
      const go = (w, col) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(q.x, q.y); ctx.lineTo(C.x, C.y); ctx.stroke(); }; go(6, 'rgba(0,12,6,0.55)'); go(3.2, G(0.75 + 0.25 * p)); go(1.1, 'rgba(232,255,244,0.95)');
    });
    /* the arrow: two facets, its point at the thing */
    const jewel = (x, y, rot) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot); const f = (pts, col) => { ctx.beginPath(); pts.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); };
      const g = ctx.createRadialGradient(0, -12, 1, 0, -12, 24); g.addColorStop(0, G(0.5)); g.addColorStop(1, G(0)); ctx.fillStyle = g; ctx.fillRect(-24, -36, 48, 48);
      f([[0, 2], [-12.5, -14], [-12.5, -19], [0, -11], [12.5, -19], [12.5, -14]], '#03180e'); f([[0, 0], [-11, -14], [-11, -17], [0, -9]], '#7dffc2'); f([[0, 0], [11, -14], [11, -17], [0, -9]], '#16c97c');
      const u = (now * 1.6) % 1; ctx.globalAlpha = 0.55 * (1 - u) + 0.15; f([[0, -8 - 8 * (1 - u)], [-8.5, -18 - 8 * (1 - u)], [-8.5, -20.4 - 8 * (1 - u)], [0, -13 - 8 * (1 - u)], [8.5, -20.4 - 8 * (1 - u)], [8.5, -18 - 8 * (1 - u)]], '#26ff96'); ctx.globalAlpha = 1; f([[0, -1.4], [-10, -14], [-10, -15], [0, -3]], 'rgba(255,255,255,0.75)'); ctx.restore();
    };
    const tag = (x, y, al) => {                                      // `al` -1: to its right, 0: over the middle
      if (!word) return; ctx.font = 'bold 11.5px Orbitron, monospace'; const w = (ctx.measureText(word).width ?? word.length * 8) + 22, X = al < 0 ? x : x - w / 2; ctx.textAlign = 'center';
      if (typeof UITrim !== 'undefined' && UITrim.on?.()) UITrim.plate(ctx, X, y - 11, w, 22, { accent: '#22d58a' }); else { ctx.fillStyle = 'rgba(6,9,16,0.92)'; ctx.fillRect(X, y - 10, w, 20); }
      ctx.fillStyle = '#c9ffe6'; ctx.fillText(word, X + w / 2, y + 4);
    };
    if (side) { const ax = r.x + r.w + 9 + p * 5, ay = r.y + r.h / 2; jewel(ax, ay, -Math.PI / 2 + Math.PI); tag(ax + 32, ay, -1); ctx.restore(); return; }
    const cx = Math.max(60, Math.min(1220, r.x + r.w / 2)), ay = below ? r.y + r.h + 9 + p * 5 : r.y - 9 - p * 5; jewel(r.x + r.w / 2, ay, below ? Math.PI : 0); tag(cx, below ? ay + 42 : ay - 42, 0);
    ctx.restore();
  }
  /** The lesson's marks on the ships and the HUD (the gun card, our gun bay, their room). */
  function drawLessonMarks(ctx, ship, enemy, now = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000) {
    if (_fl) return { step: _fl.key, marks: flMarks(ctx, ship, now) };     // update370
    if (!_lesson) return null;
    const n = gunNeeds(ship), out = { step: _lesson.step, marks: [] };
    if (_lesson.step === 'load' && n.room) {
      const bay = _seen(n.room, ship);
      _outline(ctx, bay, n.power && n.hand ? COL.hand : COL.power, n.power ? (n.hand ? 'CHARGING' : 'A HAND HERE') : '⚡ POWER', now);
      out.marks.push({ what: 'bay', ...bay });
    }
    if (_lesson.step === 'pick') {
      const cards = (typeof Renderer !== 'undefined' && Renderer.weaponCards) ? Renderer.weaponCards() : [];
      const c = cards.find(k => k.i === 0) ?? cards[0];
      if (c) { _outline(ctx, c, COL.gun, 'CLICK YOUR GUN', now); out.marks.push({ what: 'gun', x: c.x, y: c.y, w: c.w, h: c.h }); }
    }
    if (_lesson.step === 'aim') {
      const r = _seen(lessonTarget(enemy), enemy);
      if (r) {
        _outline(ctx, r, COL.aim, 'CLICK — FIRE HERE', now, true);
        ctx.save(); _sight(ctx, r.x + r.w / 2, r.y + r.h / 2, 9 + 2 * Math.sin(now * 6), MARK, 2); ctx.restore();
        out.marks.push({ what: 'target', x: r.x, y: r.y, w: r.w, h: r.h, id: r.id });
      }
    }
    /* update369 (jj: „info niech pokaże, gdzie kliknąć”): the lesson's last word — a module's icon gives what it does — frames
       one icon of hers and one of theirs */
    if (_lesson.step === 'done') {
      [[ship, n.room?.system], [enemy, lessonTarget(enemy)?.system]].forEach(([sh, sys]) => {
        const b = _badge(sh, sys);
        if (b) { _outline(ctx, b, '#4dc8ff', 'INFO', now); out.marks.push({ what: 'badge', ...b }); }
      });
    }
    return out;
  }
  /* IN THE v57 KIT (update360): the card of a lesson, a module, a crew's first — the kit's steel bubble, the teller's
     face in its portrait frame; the words stay where they were. `UIKit.V57.tips` off: the old flat card. */
  function _frame(ctx, x, y, w, h, face, glass = 0.94) {
    if (typeof UIKit !== 'undefined' && UIKit.V57?.tips) {
      UIKit.bubble(ctx, x, y, w, h, { tail: 'none', accent: '#ffd27a' });
      UIKit.portraitFrame(ctx, x + 10, y + 10, 48, 48, { accent: '#ffb020', lit: true });
      ctx.fillStyle = '#0a0e16'; ctx.fillRect(x + 10, y + 10, 48, 48);
      if (face) { ctx.imageSmoothingEnabled = face.width > 48; ctx.drawImage(face, x + 10, y + 10, 48, 48); ctx.imageSmoothingEnabled = true; }
      return true;
    }
    ctx.fillStyle = `rgba(10,14,24,${glass})`; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#c8a860'; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.fillStyle = '#1a2436'; ctx.fillRect(x + 8, y + 8, 52, 52);
    if (face) { ctx.imageSmoothingEnabled = face.width > 48; ctx.drawImage(face, x + 8, y + 8, 52, 52); }
    return false;
  }
  function _drawLesson(ctx, face, ship) {
    if (typeof face === 'function') face = face('marcus');
    const L = _lesson, n = gunNeeds(ship);
    const a = Math.min(1, (L.shown ?? 0) / CARD.FADE, L.step === 'done' ? (LESSON.DONE_S - L.t) / CARD.FADE : 1);
    const x = CARD.X - 30, y = CARD.Y, w = CARD.W + 60, h = LESSON.H;
    _rect = { x, y, w, h };
    ctx.save();
    ctx.globalAlpha = Math.max(0, a);
    _frame(ctx, x, y, w, h, face, 0.95);
    ctx.textAlign = 'left';
    const STEPS = ['load', 'pick', 'aim', 'done'], k = STEPS.indexOf(L.step);
    ctx.fillStyle = '#c8a860'; ctx.font = '9px Share Tech Mono, monospace';
    ctx.fillText(`MARCUS · YOUR GUNS · ${Math.min(3, k + 1)} / 3`, x + 70, y + 16);
    ctx.textAlign = 'right'; ctx.fillStyle = '#5f7893'; ctx.fillText('click here to skip', x + w - 10, y + 16); ctx.textAlign = 'left';
    ctx.font = '12px Share Tech Mono, monospace';
    const X = x + 70;
    if (L.step === 'load') {
      _runs(ctx, [['A gun ', COL.text], ['LOADS', COL.gun], [' only with two things:', COL.text]], X, y + 34);
      ctx.font = '11px Share Tech Mono, monospace';
      [['power', [['POWER', COL.power], [' in WEAPONS — the bars under its column', COL.dim]], n.power],
       ['hand',  [['A HAND', COL.hand], [' at its console — a crewman in the gun bay', COL.dim]], n.hand]].forEach(([ic, runs, ok], i) => {
        const ly = y + 54 + i * 20;
        _icon(ctx, ic, X + 8, ly - 4, 14);
        const ex = _runs(ctx, runs, X + 22, ly);
        ctx.fillStyle = ok ? COL.hand : COL.aim; ctx.fillText(ok ? '  ✓' : '  ✗', ex, ly);
      });
      ctx.fillStyle = '#e8d8b0'; ctx.font = '10px Share Tech Mono, monospace';
      ctx.fillText(n.power ? (n.hand ? 'Both there — watch its bar fill. Next: aim it.' : 'Power is in. A hand at the console loads it faster.')
                           : 'No power in WEAPONS: click its bars on the console (bottom left).', X, y + 104);
    } else if (L.step === 'pick') {
      _icon(ctx, 'gun', X + 8, y + 30, 16);
      _runs(ctx, [['Click ', COL.text], ['YOUR GUN', COL.gun], [' — its card at the bottom', COL.text]], X + 22, y + 34);
      ctx.font = '11px Share Tech Mono, monospace';
      _runs(ctx, [['(or press ', COL.dim], ['1', COL.gun], [') — loaded or charging, both can aim.', COL.dim]], X, y + 56);
      _runs(ctx, [['Its bar: ', COL.dim], ['charging', COL.power], [' → ', COL.dim], ['READY', COL.hand]], X, y + 76);
      ctx.fillStyle = '#e8d8b0'; ctx.font = '10px Share Tech Mono, monospace';
      ctx.fillText('A charging gun fires the moment it is ready.', X, y + 104);
    } else if (L.step === 'aim') {
      _icon(ctx, 'aim', X + 8, y + 30, 16);
      _runs(ctx, [['Now click ', COL.text], ['THEIR WEAPONS', COL.aim], [' on their ship', COL.text]], X + 22, y + 34);
      ctx.font = '11px Share Tech Mono, monospace';
      _runs(ctx, [['Your gun ', COL.dim], ['fires there', COL.aim], [' — and hits their gun bay.', COL.dim]], X, y + 56);
      _runs(ctx, [['Hit ', COL.dim], ['WEAPONS', COL.gun], [' first — then they cannot shoot back.', COL.dim]], X, y + 76);
      ctx.fillStyle = '#e8d8b0'; ctx.font = '10px Share Tech Mono, monospace';
      ctx.fillText('Changed your mind? Click the gun again to let it go.', X, y + 104);
    } else {
      _runs(ctx, [['Good. ', COL.hand], ['It keeps firing at that room', COL.text]], X, y + 34);
      ctx.font = '11px Share Tech Mono, monospace';
      _runs(ctx, [['every time it is ', COL.dim], ['charged', COL.power], [' — until you pick another.', COL.dim]], X, y + 56);
      _runs(ctx, [['Then their ', COL.dim], ['SHIELDS', '#4db8ff'], [': each layer stops one shot.', COL.dim]], X, y + 76);
      /* update366 (jj: „może na sobie i przeciwniku klikać ikonkę modułu i mieć info o nim”) */
      ctx.fillStyle = '#e8d8b0'; ctx.font = '10px Share Tech Mono, monospace';
      ctx.fillText('Any module\'s icon — yours or theirs — click it: what it does.', X, y + 104);
    }
    /* the steps, three dots */
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < k ? COL.hand : i === k ? '#ffd27a' : '#2a3448';
      ctx.beginPath(); ctx.arc(x + 22 + i * 14, y + h - 16, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(200,168,96,0.5)';
    ctx.fillRect(x, y + h - 2, Math.round(w * Math.max(0, 1 - L.total / LESSON.MAX_S)), 2);
    ctx.restore();
    return { lesson: L.step, rect: _rect };
  }

  /** The card, top middle under the HUD. */
  /** The chart's call to her decks (update394): one line, and the key that shows them framed. */
  function _drawCall(ctx, face, at, now) {
    const D = FIGHT_LESSONS[_call], w = 400, h = 72, x = Math.round((at?.key ? at.key.x + at.key.w / 2 + 70 : 640) - w / 2), y = (at?.key ? at.key.y + at.key.h : 108) + 46;      // a little right: the first ships wait on the left
    if (typeof face === 'function') face = face(D.from ?? 'marcus');
    ctx.save(); _frame(ctx, x, y, w, h, face, 0.95); ctx.textAlign = 'left';
    ctx.fillStyle = '#c8a860'; ctx.font = '9px Share Tech Mono, monospace'; ctx.fillText(`${GIVER_NAME[D.from ?? 'marcus']} · ${D.head}`, x + 70, y + 18);
    _runs(ctx, [[D.call, COL.text]], x + 70, y + 38); _runs(ctx, [['Look at her decks: ', COL.text], ['SHOW SHIP [M]', COL.hand]], x + 70, y + 56);
    ctx.restore();
    if (at?.key) _outline(ctx, at.key, MARK, 'CLICK', now, true);
    return { call: _call, rect: { x, y, w, h } };
  }
  function draw(ctx, face = null, at = null, ship = null) {
    if (_call) { _rect = null; return _drawCall(ctx, face, at, (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000); }
    if (_fl && ship) return _drawFight(ctx, face, at);              // update370
    if (_lesson && ship) return _drawLesson(ctx, face, ship);
    if (!_cur) { _rect = null; return null; }
    if (_cur.lesson) { _rect = null; return null; }
    if (_cur.moment) return _drawMoment(ctx, face, at);
    if (typeof face === 'function') face = face('marcus');
    const T = TIPS[_cur.type]; if (!T) return null;
    const a = Math.min(1, _cur.t / CARD.FADE, (CARD.LIFE - _cur.t) / CARD.FADE);
    const x = CARD.X, y = CARD.Y, w = CARD.W, h = CARD.H;
    _rect = { x, y, w, h };
    ctx.save();
    ctx.globalAlpha = Math.max(0, a);
    _frame(ctx, x, y, w, h, face, 0.94);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#c8a860'; ctx.font = '9px Share Tech Mono, monospace';
    ctx.fillText('MARCUS · A MODULE', x + 70, y + 16);
    /* the module's own icon before its name (update305) */
    if (typeof Renderer !== 'undefined' && Renderer.drawSystemIcon) { ctx.save(); Renderer.drawSystemIcon(ctx, _cur.type, x + 78, y + 28, 14, '#ffd27a'); ctx.restore(); }
    ctx.fillStyle = '#fff2d0'; ctx.font = '13px Share Tech Mono, monospace';
    ctx.fillText(T.name, x + 90, y + 32);
    ctx.font = '10px Share Tech Mono, monospace';
    const lines = [[T.what, '#d8e2f0'], [T.hand, '#9fb4d0'], [T.tip, '#e8d8b0']];
    let ly = y + 48;
    lines.forEach(([txt, col]) => {
      ctx.fillStyle = col;
      ly = _iconLines(ctx, txt, x + 70, ly, w - 80, col, y + h - 6);
    });
    /* the time it has left, a thin bar under it */
    ctx.fillStyle = 'rgba(200,168,96,0.5)';
    ctx.fillRect(x, y + h - 2, Math.round(w * Math.max(0, 1 - _cur.t / CARD.LIFE)), 2);
    ctx.restore();
    return { type: _cur.type, rect: _rect };
  }
  /* A CREW'S FIRST (update313): the same card — whoever tells it, the picture, the name, two lines of the game's rules */
  function _drawMoment(ctx, face, at = null) {
    const M = MOMENTS[_cur.moment]; if (!M) return null;
    const pic = (typeof face === 'function') ? face(M.from)
              : (typeof StoryView !== 'undefined' && StoryView.giverFace) ? StoryView.giverFace(M.from) : null;
    const a = Math.min(1, _cur.t / CARD.FADE, (CARD.LIFE - _cur.t) / CARD.FADE);
    const x = CARD.X, y = at?.y ?? CARD.Y, w = CARD.W, h = CARD.H;      // lower on the map, under its buttons
    _rect = { x, y, w, h };
    ctx.save();
    ctx.globalAlpha = Math.max(0, a);
    _frame(ctx, x, y, w, h, pic, 0.94);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#c8a860'; ctx.font = '9px Share Tech Mono, monospace';
    ctx.fillText(`${GIVER_NAME[M.from] ?? 'THE BASE'} · ${M.head}`, x + 70, y + 16);
    if (typeof StoryView !== 'undefined' && StoryView.drawHintIcon) { ctx.save(); StoryView.drawHintIcon(ctx, M.icon, x + 78, y + 28, 14, '#ffd27a'); ctx.restore(); }
    ctx.fillStyle = '#fff2d0'; ctx.font = '13px Share Tech Mono, monospace';
    ctx.fillText(_wrap(ctx, M.title(_cur.info ?? {}), w - 104)[0] ?? '', x + 92, y + 32);
    ctx.font = '10px Share Tech Mono, monospace';
    let ly = y + 48;
    const info = { ...(_cur.info ?? {}), how: flRoom(_ours, 'medbay') ? 'medbay' : _ours?.hasDoses?.(1) ? 'kit' : 'none' };      // what heals aboard this ship (update394)
    (typeof M.lines === 'function' ? M.lines(info) : M.lines).forEach((txt, i) => {
      ctx.fillStyle = i ? '#e8d8b0' : '#d8e2f0';
      ly = _iconLines(ctx, txt, x + 70, ly, w - 80, i ? '#e8d8b0' : '#d8e2f0', y + h - 6);
    });
    ctx.fillStyle = 'rgba(200,168,96,0.5)';
    ctx.fillRect(x, y + h - 2, Math.round(w * Math.max(0, 1 - _cur.t / CARD.LIFE)), 2);
    ctx.restore();
    return { moment: _cur.moment, rect: _rect };
  }
  /** A line of a card with the icon and the colour of every thing it names (update381, jj 23.12: „jak jest medbay, to ikonka
   *  medbayu, heal — ikonka, medkit — ikonka”). Where the icons would not fit the card, the words alone. Returns the next y. */
  const WORDS = { icons: true };
  function _iconLines(ctx, txt, x, y, maxW, col, bottom) {
    if (WORDS.icons && typeof UIKit !== 'undefined' && UIKit.rich && UIKit.richEnd) {
      const o = { maxW, lh: 12, size: 10, col }, end = UIKit.richEnd(ctx, txt, x, y, o).y;
      if (end <= bottom) { UIKit.rich(ctx, txt, x, y, o); return end + 12; }
    }
    ctx.fillStyle = col;
    _wrap(ctx, txt, maxW).slice(0, 2).forEach(l => { ctx.fillText(l, x, y); y += 12; });
    return y;
  }
  function _wrap(ctx, text, maxW) {
    const out = []; let cur = '';
    String(text).split(' ').forEach(wd => { const t = cur ? cur + ' ' + wd : wd; if (cur && ctx.measureText(t).width > maxW) { out.push(cur); cur = wd; } else cur = t; });
    if (cur) out.push(cur);
    return out;
  }

  return { WORDS, TIPS, AT, CARD, active, enabled, seen, due, beginFight, update, draw,
           LESSON, gunNeeds, lessonTarget, drawLessonMarks, lesson: () => (_lesson ? { ..._lesson } : null),   // update333
           /** A gun of ours was just given a room of theirs (game.js, the targeted click). */
           noteAimed: () => { if (_lesson) _lesson.aimed = true; },
           MOMENTS, moment, seenMoment, tick, queued: () => _queue.slice(),                  // update313
           MARK, outline: _outline, seen: _seen, badge: _badge,                                                                               // update374
           pipZones, beginHunt, huntOn, huntHeld,                                                                           // update383
           FL, FIGHT_LESSONS, FL_ORDER, flDue, fight: () => (_fl ? { ..._fl } : null),                       // update370
           call: () => _call,                                                                                   // update394: the chart's call to her decks
           current: () => _cur, _reset: () => { _cur = null; _gap = 0; _fightT = 0; _rect = null; _queue = []; _lesson = null; _fl = null; _call = null; } };
})();

if (typeof window !== 'undefined') window.ModuleTips = ModuleTips;
