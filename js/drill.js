/* ══════════════════════════════════════════════════════════════════════════════════════════════════
 * DRILL — MARCUS WALKS A NEW CREW THROUGH HER MODULES BEFORE THE FIRST JUMP (update366)
 *
 * jj 17.12 22:23: „w pierwszym chapter powinniśmy się nauczyć o modułach i załodze … pierwszy punkt na mapie to pusty
 * punkt, otwiera się jak walka, ale bez przeciwnika, i wszystkich 3 załogantów nowych ma w pustym module; gra pokazuje,
 * że ma najechać na listę załogantów … wyśle go do kokpitu z całym info … drugiego do silników … trzeci do systemu
 * powietrza, który jest zepsuty — niech go naprawi, jeden pip … powietrze nie na max, a na 70% … o reaktorze i
 * chłodzeniu … wyśle do modułu broni i go tam uruchomi, bo będzie wyłączony … w silniku 2 pipy, jeden wolny — niech
 * dołoży … 1 energia wolna jest potrzebna do działania windy”.
 *
 * WHEN: chapter 1 of a NEW game with the tutorial on (ModuleTips.active), at the start of its contract, on the map's
 * ship view (her decks, no enemy), once a run (`run.drillDone`). The map waits: no jump till it is done or skipped.
 * WHAT IT DOES TO HER: the three hands stand in one spare compartment, the O₂ module has a broken bar and the air is at
 * 70 %, the guns have no power and the engines one bar of two. Each step names one thing, points at it (a gold frame
 * on the crew list, the module, its power column), and waits for the player to do it.
 * ══════════════════════════════════════════════════════════════════════════════════════════════════ */
const Drill = (() => {
  const DRILL = { on: true, AIR: 0.7, CARD: { X: 380, Y: 110, W: 520 }, FADE: 0.3, STILL: 1 / 60 };
  const GOLD = '#ffd27a', TXT = '#d8e2f0', DIM = '#8aa0b8', ACC = { crew: '#1aff8c', power: '#ffd27a', mod: '#4dc8ff' };

  let _d = null;      // { i, t, ids: [a, b, c], spare, rects }
  let _card = null;   // the card's rect, its buttons
  let _boxes = [];    // where the finger points this frame

  const _run = () => { try { return Save.getRun?.() ?? null; } catch (e) { return null; } };
  /** Is this the run that gets the drill? Chapter 1, a new game, the tutorial on, not yet done. */
  function wanted() {
    if (!DRILL.on) return false;
    try {
      const ch = typeof Story !== 'undefined' ? Story.current?.() : null;
      const run = _run();
      return !!(ch && ch.id === 'ch1' && run && !run.drillDone && typeof ModuleTips !== 'undefined' && ModuleTips.active());
    } catch (e) { return false; }
  }
  const sys = (ship, t) => ship?.getSystem?.(t) ?? null;
  const roomOf = (ship, t) => { const s = sys(ship, t); return s?.roomId ? ship.getRoomById(s.roomId) : null; };
  const men = (ship) => (ship?.crew ?? []).filter(c => c && c.isPlayer !== false && !c.isPet && !c.isPassenger && !c.dead);
  const man = (ship, k) => (ship?.crew ?? []).find(c => c.id === _d?.ids?.[k]) ?? null;

  /** Her state for the lesson: the hands in the spare compartment, O₂ hit and thin, the guns dark, one engine bar. */
  function begin(ship) {
    if (!ship || !wanted()) return false;
    const crew = men(ship).slice(0, 3);
    if (crew.length < 3) { Save.updateRun?.({ drillDone: true }); return false; }
    const spare = ship.rooms.find(r => r.type === 'empty' || (!r.system && !r.isShaft && !r.shaft))
               ?? ship.rooms.find(r => !r.system) ?? ship.rooms[0];
    const sorted = typeof Renderer !== 'undefined' && Renderer.crewRoster ? Renderer.crewRoster({ playerShip: ship }) : null;
    const order = (sorted && sorted.length ? sorted.filter(c => crew.includes(c)) : crew).slice(0, 3);
    if (spare) {
      order.forEach((c, i) => {
        const [sx, sy] = ship.stationSpot ? ship.stationSpot(spare, c) : [spare.x + spare.w / 2, spare.y + spare.h - 8];
        c.x = sx + (i - 1) * 12; c.y = sy; c.targetX = c.x; c.targetY = c.y;
        c.roomId = spare.id; c.homeRoomId = spare.id; c.inRoom = true;
        c.task = null;
      });
    }
    const o2 = sys(ship, 'oxygen');
    if (o2) { o2.damagedLevels = Math.max(1, o2.damagedLevels ?? 0); o2.power = Math.min(o2.power, Math.max(0, o2.level - o2.damagedLevels)); }
    try { (ship.oxygen?._rooms ?? new Map()).forEach(r => { r.level = Math.min(r.level, DRILL.AIR); }); } catch (e) { /* */ }
    ship.systems.filter(s => s.type === 'weapons').forEach(s => { s.power = 0; s.desiredPower = 0; });
    const eng = sys(ship, 'engines');
    if (eng && eng.maxPower >= 2) { eng.power = 1; eng.desiredPower = 1; }
    _d = { i: 0, t: 0, ids: order.map(c => c.id), spare: spare?.id ?? null };
    return true;
  }
  /** Chapter 1's chart laid out to teach (map.js `_drillLane`): a new game, the tutorial on — the drill done or not. */
  const ROUTE = { 1: 'combat', 2: 'combat', 3: 'store', 4: 'event' };
  function routeWanted() {
    if (!DRILL.on) return false;
    try {
      const ch = typeof Story !== 'undefined' ? Story.current?.() : null;
      return !!(ch && ch.id === 'ch1' && typeof ModuleTips !== 'undefined' && ModuleTips.active());
    } catch (e) { return false; }
  }
  /** Which fight of the school run this is (1 or 2) — by the column of the node she stands on — or 0. */
  function schoolFight(map) {
    const n = map?.getNode?.(map.currentId);
    return map?.drillLane && n && n.type === 'combat' && ROUTE[n.col] === 'combat' ? n.col : 0;
  }
  const active = () => !!_d;
  /** The map waits for it (game.js `_travelTo`). */
  const blocksJump = () => !!_d;

  /* THE STEPS. `who`: the hand to pick (0–2); `room`: the module to send him to; `pips`: the power column to click;
     `ok`: done when true. Info steps have `next` and wait for NEXT. */
  const STEPS = [
    { key: 'hello', head: 'BEFORE THE FIRST JUMP', next: true,
      lines: [[['Three green hands, all standing in the spare compartment. A module works better — some work at all — only with ', TXT], ['somebody at its console', ACC.crew], ['.', TXT]],
              [['Let us put them where she needs them. Nothing out here shoots yet.', DIM]]] },
    /* THE PAUSE FIRST (update383, jj 23.12: „na samym początku … powinno być na temat pauzy — wcisnąć pauzę i wtedy wydawać
       rozkazy”): SPACE, the first two orders given with the clock stopped, SPACE again — and she carries them out */
    { key: 'pause', head: 'STOP THE CLOCK — SPACE', cap: true,
      lines: [[['Press ', TXT], ['SPACE', GOLD], [' now. Everything stands still — and your ', TXT], ['orders still work', ACC.crew], ['.', TXT]],
              [['Any time, on the map or in a fight. The best trick out here: stop, think, give every order, let it run.', DIM]]],
      ok: (s, paused) => paused },
    { key: 'pick', head: 'YOUR CREW', who: 0,
      lines: [[['The ', TXT], ['CREW LIST', ACC.crew], [' is top left. Click the first name on it — or the man himself on her deck.', TXT]],
              [['Selected, his row lights up. Q walks down the list.', DIM]]],
      ok: (s) => UI.getSelectedCrew?.() === man(s, 0) },
    { key: 'cockpit', head: 'THE COCKPIT', who: 0, room: 'piloting',
      lines: [[['Now click the ', TXT], ['COCKPIT', ACC.mod], ['. A pilot at the yokes: she ', TXT], ['dodges', ACC.mod], [' (EVD) and she can ', TXT], ['jump', ACC.mod], ['.', TXT]],
              [['Nobody in the cockpit: no dodging at all, and no jump — in a fight and on the map.', DIM]]],
      ok: (s) => man(s, 0)?.homeRoomId === roomOf(s, 'piloting')?.id },
    { key: 'run', head: 'LET IT RUN — SPACE', cap: true,
      lines: [[['The order is given, and he has not moved a step. Press ', TXT], ['SPACE', GOLD], [' again and ', TXT], ['he goes', ACC.crew], ['.', TXT]],
              [['Do the same before every fight: SPACE before the first shot, all your orders, SPACE.', DIM]]],
      ok: (s, paused) => !paused },
    { key: 'engines', head: 'THE ENGINES', who: 1, room: 'engines',
      lines: [[['Pick the second man, then click the ', TXT], ['ENGINES', ACC.mod], ['. More power in them — more of their shots ', TXT], ['miss you', ACC.mod], ['.', TXT]],
              [['A hand at the drive adds to it. They also carry her out of a fight when you jump away.', DIM]]],
      ok: (s) => man(s, 1)?.homeRoomId === roomOf(s, 'engines')?.id },
    { key: 'oxygen', head: 'LIFE SUPPORT — BROKEN', who: 2, room: 'oxygen',
      lines: [[['The third man to ', TXT], ['LIFE SUPPORT (O₂)', ACC.mod], ['. It is hit — a ', TXT], ['red bar', '#ff5566'], [' under it. A man inside ', TXT], ['repairs', ACC.crew], [' it, bar by bar.', TXT]],
              [['It keeps the air in every compartment. The air is at 70% now — see the O₂ gauge. A hand at its console pumps more.', DIM]]],
      ok: (s) => (sys(s, 'oxygen')?.damagedLevels ?? 0) === 0 },
    { key: 'air', head: 'THE AIR', next: true,
      lines: [[['Repaired. The module makes air out of the ', TXT], ['AIR TANK', ACC.mod], [' — and every jump costs some. Empty tank, no air.', TXT]],
              [['Thin air hurts the crew. Keep O₂ powered, and patch every hole in the hull.', DIM]]] },
    { key: 'reactor', head: 'THE REACTOR', who: 2, room: 'reactor',
      lines: [[['The ', TXT], ['REACTOR', ACC.power], [' feeds every module — the bars bottom left. It runs ', TXT], ['hot', '#ff8a4a'], [': the CORE gauge. It cools itself;', TXT]],
              [['a hand at it cools it more, and it holds better when hit. Send the same man there now.', DIM]]],
      ok: (s) => !roomOf(s, 'reactor') || man(s, 2)?.homeRoomId === roomOf(s, 'reactor')?.id },
    { key: 'guns', head: 'THE GUNS — NO POWER', who: 2, room: 'weapons', pips: 'weapons',
      lines: [[['Now him to ', TXT], ['WEAPONS', ACC.mod], [', and give it ', TXT], ['power', ACC.power], [': click the framed box under its sign. A gun charges only with ', TXT], ['both', GOLD], ['.', TXT]],
              [['Power AND a hand at the gun console. No power: the gun stays cold.', DIM]]],
      ok: (s) => { const w = s.weaponRooms?.[0]; const ws = s.systems.find(x => x.type === 'weapons');
                   return !!w && man(s, 2)?.homeRoomId === w.id && (ws?.power ?? 0) > 0; } },
    { key: 'engpower', head: 'ONE BAR FREE', pips: 'engines',
      lines: [[['The ', TXT], ['ENGINES', ACC.mod], [' have two bars and only one lit. Click the framed box under ENG — the second bar.', TXT]],
              [['Leave ', DIM], ['ONE unit of the reactor free', GOLD], [' — the LIFT runs on it. Without it nobody rides between decks.', DIM]]],
      ok: (s) => { const e = sys(s, 'engines'); return !e || e.power >= Math.min(2, e.maxPower); } },
    { key: 'done', head: 'THAT IS HER', next: true, last: true, badge: 'piloting',
      lines: [[['Point at a module: its ', TXT], ['plate', ACC.mod], [' comes up under it — sign and levels. Point at the plate: what it does. ', TXT], ['TAB', GOLD], [' shows them all, hers and theirs.', TXT]],
              [['Open the MAP (M) and jump. When she meets somebody: SPACE first, then your orders.', DIM]]] },
  ];

  function _finish(skipped = false, ship = null) {
    /* skipped: she is put back as she was before it — every hand to his post, the broken bar mended, the power split */
    if (skipped && ship) {
      try {
        const o2 = sys(ship, 'oxygen'); if (o2) o2.damagedLevels = 0;
        ship.assignStations?.();
        (ship.crew ?? []).forEach(c => {                    // there at once — nobody waits for a walk to fly
          const r = c.homeRoomId ? ship.getRoomById(c.homeRoomId) : null;
          if (!r || c.isPet) return;
          const [sx, sy] = ship.stationSpot ? ship.stationSpot(r, c) : [r.x + r.w / 2, r.y + r.h - 8];
          c.x = sx; c.y = sy; c.targetX = sx; c.targetY = sy; c.roomId = r.id; c.inRoom = true; c.path = null;
        });
        ship._allocateDefaultPower?.();
      } catch (e) { /* */ }
    }
    _d = null; _card = null; _boxes = [];
    try { Save.updateRun?.({ drillDone: true }); } catch (e) { /* */ }
    if (skipped && typeof UI !== 'undefined') UI.notify?.('Drill skipped — the map is yours.', 'info');
  }
  /** Each frame on the map's ship view. `click`: {x, y} when the mouse went down. Returns true when it took the click. */
  function update(dt, ship, click = null, paused = false) {
    if (!_d) return false;
    if (!ship) { _d = null; return false; }
    _d.t += dt > 0 ? dt : DRILL.STILL;                 // the card's own clock runs on under a pause (update383)
    const st = STEPS[_d.i];
    const hit = (r) => r && click && click.x >= r.x && click.x <= r.x + r.w && click.y >= r.y && click.y <= r.y + r.h;
    if (click && _card) {
      if (hit(_card.skip)) { _finish(true, ship); return true; }
      if (st.next && hit(_card.next) && _d.t > 0.3) {
        if (st.last) { _finish(); return true; }
        _d.i++; _d.t = 0; return true;
      }
      if (hit(_card)) return true;                   // a click on the card is not a click on her deck
    }
    if (!st.next && st.ok && st.ok(ship, paused) && _d.t > 0.2) { _d.i++; _d.t = 0; }
    return false;
  }

  /** Where each thing is on screen now. */
  function _roomRect(ship, type) {
    const r = type === 'weapons' ? ship.weaponRooms?.[0] : roomOf(ship, type);
    return r ? { x: r.x, y: r.y, w: r.w, h: r.h } : null;
  }
  function _pipRect(ship, type) {
    const i = ship.systems.findIndex(s => s.type === type);
    if (i < 0 || typeof Renderer === 'undefined' || !Renderer.getPowerClickZones) return null;
    const all = Renderer.getPowerClickZones().filter(q => q.sysIndex === i);
    const z = typeof ModuleTips !== 'undefined' && ModuleTips.pipZones ? ModuleTips.pipZones(all, ship.systems[i]) : all;
    if (!z.length) return null;
    const x0 = Math.min(...z.map(q => q.x)), y0 = Math.min(...z.map(q => q.y));
    const x1 = Math.max(...z.map(q => q.x + q.w)), y1 = Math.max(...z.map(q => q.y + q.h));
    const m = z.length === 1 ? 1 : 3;                        // one box: its own frame, not its neighbour's
    return { x: x0 - m, y: y0 - m, w: x1 - x0 + 2 * m, h: y1 - y0 + 2 * m };
  }
  /** What the finger points at in this step: the man's row until he is picked, then the module, then its power. */
  function targets(ship) {
    if (!_d || !ship) return [];
    const T = typeof ModuleTips !== 'undefined' ? ModuleTips : null, bayAt = (r) => T?.seen ? T.seen(r, ship) : { x: r.x, y: r.y, w: r.w, h: r.h };      // in 3D the bay as it leans (update406)
    const manAt = (c) => (typeof Iso !== 'undefined' && Iso.on() && c._isoAt ? { x: c._isoAt.x - 13, y: c._isoAt.y - 42, w: 26, h: 46 } : { x: c.x - 12, y: c.y - 34, w: 24, h: 36 });
    const st = STEPS[_d.i], out = [];
    const who = st.who != null ? man(ship, st.who) : null;
    const picked = !!who && typeof UI !== 'undefined' && !!UI.getSelectedCrewAll?.().includes(who);
    const dest = st.room ? (st.room === 'weapons' ? ship.weaponRooms?.[0] : roomOf(ship, st.room)) : null;
    const sent = !!who && !!dest && who.homeRoomId === dest.id;
    if (who && !picked && !sent) {
      const r = typeof Renderer !== 'undefined' && Renderer.crewRowRect ? Renderer.crewRowRect(who) : null;
      if (r) out.push({ x: r.x - 3, y: r.y - 3, w: r.w + 6, h: r.h + 6, col: ACC.crew, tag: 'CLICK' });
      out.push({ ...manAt(who), col: ACC.crew, tag: '' });
    }
    if (dest && !sent && (picked || !who)) out.push({ ...bayAt(dest), col: ACC.crew, tag: 'CLICK' });     // one click at a time (update374)
    if (st.pips && (!dest || sent)) { const r = _pipRect(ship, st.pips); if (r) out.push({ ...r, col: ACC.crew, tag: 'CLICK' }); }
    if (st.key === 'oxygen' && sent) out.push({ ...bayAt(dest), col: ACC.crew, tag: 'REPAIRING…' });
    /* update369 (jj: „info niech pokaże, gdzie kliknąć, jak jest info o modułach”): the module's icon in its corner, framed */
    if (st.badge) { const b = T?.badge ? T.badge(ship, sys(ship, st.badge)) : sys(ship, st.badge)?.badgeRect?.(); if (b) out.push({ x: b.x - 2, y: b.y - 2, w: b.w + 4, h: b.h + 4, poly: b.poly, col: ACC.crew, tag: 'INFO' }); }
    return out;
  }

  function _runs(ctx, runs, x, y, maxW, lh) {
    let cx = x, cy = y;
    runs.forEach(([text, col]) => {
      ctx.fillStyle = col;
      String(text).split(/(\s+)/).forEach(word => {
        if (!word) return;
        const w = ctx.measureText?.(word)?.width ?? word.length * 7;
        if (cx + w > x + maxW && word.trim()) { cx = x; cy += lh; }
        if (cx === x && !word.trim()) return;
        ctx.fillText(word, cx, cy); cx += w;
      });
    });
    return cy;
  }
  /** The finger (update374): ModuleTips' own green frame, arrow and word — one look for every lesson. */
  function _point(ctx, b, t) {
    if (typeof ModuleTips !== 'undefined' && ModuleTips.outline) { ModuleTips.outline(ctx, { x: b.x + 3, y: b.y + 3, w: b.w - 6, h: b.h - 6, poly: b.poly }, null, b.tag || null, t); return; }
    ctx.strokeStyle = ACC.crew; ctx.lineWidth = 2; ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w, b.h);
  }
  /** The SPACE bar, going down and up (update383): what to press, as a key. */
  function spaceKey(ctx, x, y, w, h, t = 0) {
    const down = (t % 1.2) < 0.25 ? 2 : 0;
    ctx.save();
    ctx.fillStyle = '#6a4f1c'; ctx.beginPath(); ctx.roundRect(x, y + 3, w, h, 5); ctx.fill();
    ctx.fillStyle = down ? '#ffe2a0' : GOLD; ctx.beginPath(); ctx.roundRect(x, y + down, w, h, 5); ctx.fill();
    ctx.fillStyle = '#1a1206'; ctx.font = 'bold 13px Orbitron, monospace'; ctx.textAlign = 'center'; ctx.fillText('SPACE', x + w / 2, y + down + h / 2 + 5);
    ctx.textAlign = 'left'; ctx.restore();
  }
  function draw(ctx, faceFn = null, ship = null) {
    if (!_d) return null;
    const st = STEPS[_d.i], C = DRILL.CARD, T = _d.t;
    _boxes = targets(ship);
    /* the finger: a frame that breathes round each target, and its word */
    ctx.save(); _boxes.forEach(b => _point(ctx, b, _d.t)); ctx.restore();
    /* the card */
    const x = C.X, y = C.Y, w = C.W;
    ctx.font = '11px Share Tech Mono, monospace';
    const R = typeof UIKit !== 'undefined' && UIKit.rich;
    let hy = y + 54;                                            // how tall its lines make it (update369: icons in them)
    st.lines.forEach((runs, k) => { hy = (R ? UIKit.richEnd(ctx, runs, x + 72, hy, { maxW: w - 84, lh: 15 }).y : _runs(ctx, runs, x + 72, hy, w - 84, 14)) + (k === 0 ? 18 : 15); });
    const kit = typeof UIKit !== 'undefined' && !!UIKit.button;
    const h = Math.max(118, hy - y + (st.next || st.cap ? 32 : 18));                 // its last row clear of the lines over it and the frame under it (update392)
    const a = Math.min(1, T / DRILL.FADE);
    ctx.save(); ctx.globalAlpha = a;
    if (typeof UIKit !== 'undefined' && UIKit.panel) UIKit.panel(ctx, x, y, w, h, { accent: GOLD, glass: 0.95 });
    else { ctx.fillStyle = 'rgba(10,14,24,0.95)'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = GOLD; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); }
    const face = typeof faceFn === 'function' ? faceFn('marcus') : null;
    ctx.fillStyle = '#1a2436'; ctx.fillRect(x + 10, y + 12, 52, 52);
    if (face) { ctx.imageSmoothingEnabled = (face.width || 48) > 48; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(face, x + 10, y + 12, 52, 52); ctx.imageSmoothingEnabled = true; }
    ctx.textAlign = 'left'; ctx.font = '9px Share Tech Mono, monospace'; ctx.fillStyle = '#c8a860';
    ctx.fillText(`MARCUS · THE DRILL · ${_d.i + 1} / ${STEPS.length}`, x + 72, y + 18);
    ctx.font = 'bold 13px Orbitron, monospace'; ctx.fillStyle = GOLD; ctx.fillText(st.head, x + 72, y + 36);
    ctx.font = '11px Share Tech Mono, monospace';
    let yy = y + 54;
    st.lines.forEach((runs, k) => { yy = (R ? UIKit.rich(ctx, runs, x + 72, yy, { maxW: w - 84, lh: 15 }).y : _runs(ctx, runs, x + 72, yy, w - 84, 14)) + (k === 0 ? 18 : 15); });
    const over = (r) => typeof Input !== 'undefined' && Utils.pointInRect(Input.mouse.x, Input.mouse.y, r.x, r.y, r.w, r.h);
    /* a small quiet key, off the corner of the frame (update392: a dim word whose end lay on the gold step) */
    const skip = kit ? { x: x + w - 118, y: y + 12, w: 104, h: 18 } : { x: x + w - 86, y: y + 6, w: 78, h: 16 };
    if (kit) UIKit.button(ctx, skip.x, skip.y, skip.w, skip.h, 'SKIP THE DRILL', { accent: '#8aa0ba', size: 9, icon: false, state: over(skip) ? 'hover' : 'normal' });
    else { ctx.font = '9px Share Tech Mono, monospace'; ctx.textAlign = 'right'; ctx.fillStyle = '#5f7893'; ctx.fillText('SKIP THE DRILL', x + w - 10, y + 18); }
    ctx.textAlign = 'left';
    let next = null;
    if (st.next) {
      next = { x: x + w - 122, y: y + h - 35, w: 108, h: 22 };
      if (kit) UIKit.button(ctx, next.x, next.y, next.w, next.h, st.last ? 'GOT IT' : 'NEXT  ▶', { accent: GOLD, main: true, state: over(next) ? 'hover' : 'normal' }); else { ctx.strokeStyle = GOLD; ctx.strokeRect(next.x, next.y, next.w, next.h); ctx.fillStyle = GOLD; ctx.fillText(st.last ? 'GOT IT' : 'NEXT ▶', next.x + 30, next.y + 15); }
    } else {
      ctx.font = '9px Share Tech Mono, monospace'; ctx.fillStyle = '#7a90a8';
      ctx.fillText(st.cap ? 'press the key — the card goes on by itself' : 'do it on her deck — the card goes on by itself', x + 72, y + h - 14);
      if (st.cap) spaceKey(ctx, x + w - 144, y + h - 38, 130, 24, T);
    }
    ctx.restore();
    _card = { x, y, w, h, skip, next };
    return _card;
  }

  /* ── MARCUS'S NOTES AFTER THE DRILL (update366): over a surrender, the school run's event, its port ── */
  /** A note at the top of the screen: [head, text]. */
  function drawNote(ctx, note, faceFn = null, at = {}) {
    if (!note) return null;
    const [head, text] = note, x = at.x ?? 330, y = at.y ?? 96, w = at.w ?? 620;
    ctx.save();
    ctx.font = '11px Share Tech Mono, monospace';
    const R = typeof UIKit !== 'undefined' && UIKit.rich;
    const words = String(text).split(' '), lines = [];
    let line = '';
    words.forEach(wd => { const t = line ? line + ' ' + wd : wd; if ((ctx.measureText?.(t)?.width ?? t.length * 6.6) > w - 84 && line) { lines.push(line); line = wd; } else line = t; });
    if (line) lines.push(line);
    const endY = R ? UIKit.richEnd(ctx, text, x + 70, y + 47, { maxW: w - 84, lh: 15 }).y : y + 47 + (lines.length - 1) * 14;
    const h = Math.max(66, endY - y + 16);
    if (typeof UIKit !== 'undefined' && UIKit.panel) UIKit.panel(ctx, x, y, w, h, { accent: GOLD, glass: 0.95 });
    else { ctx.fillStyle = 'rgba(10,14,24,0.95)'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = GOLD; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); }
    const face = typeof faceFn === 'function' ? faceFn('marcus') : null;
    ctx.fillStyle = '#1a2436'; ctx.fillRect(x + 10, y + 8, 48, 48);
    if (face) { ctx.imageSmoothingEnabled = (face.width || 48) > 48; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(face, x + 10, y + 8, 48, 48); ctx.imageSmoothingEnabled = true; }
    ctx.textAlign = 'left'; ctx.fillStyle = '#c8a860'; ctx.font = '9px Share Tech Mono, monospace'; ctx.fillText(at.who ?? 'MARCUS', x + 70, y + 16);
    ctx.fillStyle = GOLD; ctx.font = 'bold 12px Orbitron, monospace'; ctx.fillText(head, x + 70, y + 31);
    ctx.fillStyle = TXT; ctx.font = '11px Share Tech Mono, monospace';
    if (R) UIKit.rich(ctx, text, x + 70, y + 47, { maxW: w - 84, lh: 15, col: TXT });
    else lines.forEach((l, i) => ctx.fillText(l, x + 70, y + 47 + i * 14));
    ctx.restore();
    return { x, y, w, h };
  }
  /** The school run's event (its 4th column): what an event is. */
  function eventNote(map) {
    const n = map?.getNode?.(map.currentId);
    if (!map?.drillLane || !n || ROUTE[n.col] !== 'event') return null;
    return ['AN EVENT', 'Somebody out here wants something — or has something. Every answer costs or pays: He2, CC, hull, a hand, your name. '
                      + 'Read who is asking, then pick. What you answered is remembered.'];
  }
  /* THE SCHOOL PORT'S LIST: what was aboard when she docked, and three things to do here */
  let _port = null;
  function portArrive(ship, map) {
    const n = map?.getNode?.(map.currentId);
    _port = map?.drillLane && n && ROUTE[n.col] === 'store' && ship
      ? { guns: (ship.weapons ?? []).filter(Boolean).length, shields: !!ship.getSystem?.('shields'), rx: ship.reactor?.level ?? 0,
          mods: (ship.systems ?? []).length }
      : null;
    return !!_port;
  }
  /* the school port has what the list asks for (update367): a SHIELD module first on its yard, a reactor bar */
  function stockSchoolPort(station) {
    if (!_port || !station?.stock) return;
    /* update369 (jj 18.12: „moduły tylko 2 — broń lub osłony — są w 1. porcie”): its yard sells the SHIELD module and nothing
       else; the yard adds the WEAPON MOUNT by itself while her hull has room (PortView.planOffers) */
    const sh = station.stock.newModules?.find(m => m.type === 'shields');
    station.stock.newModules = _port.shields ? [] : [sh && !sh.sold ? sh : { type: 'shields', cost: 70 + (station.sector ?? 1) * 12, sold: false }];
    station.stock.reactorUpgrade = true;
  }
  const isSchoolPort = () => !!_port;

  /* ── MARCUS AT EACH STALL OF THE SCHOOL PORT (update367, jj 18.12: „2 zrób” — wskazówki w stoiskach, klik po kliku) ──
     What to click next, by what she has done: a note and gold frames. The plans are PortView's canvas (its own rects);
     the broker and the gunsmith are the cargo screen — a note in its help box (LootScreen `coach`). */
  function plansCoach(ship) {
    if (!_port || !ship || typeof PortView === 'undefined' || PortView.view?.() !== 'plans') return null;
    const L = portList(ship), st = PortView.planState?.() ?? {}, offers = PortView.planOffers?.() ?? [];
    const boxes = [];
    if (!L[1].ok) {
      const k = offers.findIndex(o => (o.type ?? o.kind) === 'shields');
      if (k >= 0 && !st.offer) {
        const r = PortView.planSaleRect(k, offers.length); boxes.push({ ...r, col: ACC.crew, tag: 'CLICK' });
        return { head: 'A SHIELD MODULE', text: 'Click SHIELDS under NEW MODULES. Short of CC? The BROKER first — sell the goods from the fights.', boxes };
      }
      if (st.offer) {
        (ship.rooms ?? []).filter(r => r.type === 'empty').forEach(r => {
          const q = PortView.planRoomRect(r.id); if (q) boxes.push({ ...q, col: ACC.crew, tag: 'CLICK' });
        });
        return { head: 'NOW A FREE BAY', text: 'Click an EMPTY BAY on her plan — the module is built into it. Power it in a fight from the bars, like the others.', boxes };
      }
    }
    if (!L[2].ok) {
      const rx = ship.getSystem?.('reactor') ? ship.getRoomById(ship.getSystem('reactor').roomId) : (ship.rooms ?? []).find(r => r.type === 'reactor');
      const sel = st.sel != null && rx && (st.sel === rx.id || st.sel?.id === rx.id);
      if (!sel && rx) { const q = PortView.planRoomRect(rx.id); if (q) boxes.push({ ...q, col: ACC.crew, tag: 'CLICK' }); }
      else { const up = PortView.planRects?.().up; if (up) boxes.push({ ...up, col: ACC.crew, tag: 'CLICK' }); }
      return { head: 'ONE MORE REACTOR BAR', text: sel ? 'Now the upgrade button on the right: one more bar of power for every module.'
                                                       : 'Click the REACTOR on her plan. Every module levels up the same way — pick it, then the button.', boxes };
    }
    if (!L[1].ok) return { head: 'A MODULE OR A GUN', text: 'No shields here today — the GUNSMITH sells guns; a WEAPON MOUNT from this yard gives one a place.', boxes };
    /* HER HULL, WHILE WE ARE HERE (update411, jj 1.01: „pierwszy raz w porcie, po zakupach i ulepszeniu modułów: jeżeli kadłub stracił HP, samouczek powinien pokazać przycisk do naprawy”) */
    const weld = (ship.hull ?? 0) < (ship.hullMax ?? 0) ? PortView.weldKey?.() : null;
    if (weld) { boxes.push({ ...weld, col: ACC.crew, tag: 'REPAIR' }); return { head: 'NOW THE HULL', text: `She is ${ship.hullMax - ship.hull} HP short of whole. This key has the yard weld it — do it at every port, before you fly on.`, boxes }; }
    const back = PortView.planRects?.().back; if (back) boxes.push({ ...back, col: ACC.crew, tag: '' });
    return { head: 'DONE HERE', text: 'BACK to the promenade. The DRYDOCK also welds the hull — every port, when she is hit.', boxes };
  }
  function drawPlansCoach(ctx, ship, t = 0) {
    const c = plansCoach(ship);
    if (!c) return null;
    const x = 26, y = 420, w = 826, h = 40;
    ctx.save();
    ctx.fillStyle = 'rgba(6,9,16,0.88)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.textAlign = 'left'; ctx.fillStyle = '#c8a860'; ctx.font = '9px Share Tech Mono, monospace'; ctx.fillText('MARCUS', x + 10, y + 15);
    ctx.fillStyle = GOLD; ctx.font = 'bold 11px Orbitron, monospace'; ctx.fillText(c.head, x + 62, y + 15);
    ctx.fillStyle = TXT; ctx.font = '11px Share Tech Mono, monospace';
    if (typeof UIKit !== 'undefined' && UIKit.rich) UIKit.rich(ctx, c.text, x + 10, y + 32, { col: TXT, size: 11 }); else ctx.fillText(c.text, x + 10, y + 32);
    c.boxes.forEach(b => _point(ctx, b, t));
    ctx.restore();
    return c;
  }
  /** The cargo screen's note at the broker's and the gunsmith's: [head, lines]. */
  function lootCoach(where, ship) {
    if (!_port || !ship) return null;
    const L = portList(ship), hold = (ship.cargo?.items ?? []);
    if (where === 'broker') {
      if (!L[0].ok) return ['SELL THE GOODS', 'Click the DRONE CORE in YOUR HOLD (right), then any cell of HIS COUNTER (left): sold, the CC in your purse.\n'
                                             + 'Then the DATA CORES the same way. Double-click sends a crate straight across.'];
      return ['SOLD', 'The purse is full enough. Now the DRYDOCK: a SHIELD module and a reactor bar.'];
    }
    if (where === 'guns') {
      const boxed = hold.some(i => /^gun_crate/.test(i.defKey ?? ''));
      const mounts = (ship.weaponRooms ?? []).length, guns = (ship.weapons ?? []).filter(Boolean).length;
      if (guns >= mounts) return ['NO FREE MOUNT', 'Every gun mount of hers is taken. A WEAPON MOUNT at the DRYDOCK gives a new gun a place —\n'
                                                 + 'or take the SHIELD module there instead.'];
      if (!boxed) return ['BUY A GUN', 'Click a gun on HIS RACK (left), then a cell of YOUR HOLD (right): bought, boxed.'];
      return ['FIT IT', 'Click the boxed gun in YOUR HOLD, then USE (UNBOX & FIT): it is bolted onto the free mount.'];
    }
    return null;
  }

  function portList(ship) {
    if (!_port || !ship) return null;
    const goods = ['drone_core', 'data_core'];
    const sold = !(ship.cargo?.items ?? []).some(it => goods.includes(it.defKey));
    const fitted = (ship.weapons ?? []).filter(Boolean).length > _port.guns || (!_port.shields && !!ship.getSystem?.('shields'))
                || (ship.systems ?? []).length > _port.mods;
    const rx = (ship.reactor?.level ?? 0) > _port.rx;
    return [
      { ok: sold,   text: 'BROKER — sell what the two fights left in the hold.' },
      { ok: fitted, text: 'DRYDOCK — a SHIELD module into a free bay, or GUNSMITH — a gun on a free mount.' },
      { ok: rx,     text: 'DRYDOCK — one more REACTOR bar. Every module levels up the same way.' },
    ];
  }
  function drawPortList(ctx, ship, faceFn = null) {
    const L = portList(ship);
    if (!L) return null;
    const x = 860, y = 96, w = 404, h = 40 + L.length * 34 + 10;
    ctx.save();
    if (typeof UIKit !== 'undefined' && UIKit.panel) UIKit.panel(ctx, x, y, w, h, { accent: GOLD, glass: 0.95 });
    else { ctx.fillStyle = 'rgba(10,14,24,0.95)'; ctx.fillRect(x, y, w, h); }
    ctx.textAlign = 'left'; ctx.fillStyle = '#c8a860'; ctx.font = '9px Share Tech Mono, monospace'; ctx.fillText('MARCUS · AT THE PORT', x + 14, y + 18);
    ctx.fillStyle = GOLD; ctx.font = 'bold 12px Orbitron, monospace'; ctx.fillText('A PORT PAYS FOR THE CONTRACT', x + 14, y + 34);
    L.forEach((it, i) => {
      const yy = y + 56 + i * 34;
      ctx.fillStyle = it.ok ? '#1aff8c' : '#5f7893'; ctx.font = 'bold 14px Share Tech Mono, monospace';
      ctx.fillText(it.ok ? '✓' : '□', x + 14, yy);
      ctx.fillStyle = it.ok ? '#8aa0b8' : TXT; ctx.font = '11px Share Tech Mono, monospace';
      if (typeof UIKit !== 'undefined' && UIKit.rich) UIKit.rich(ctx, it.text, x + 34, yy - 4, { maxW: w - 50, lh: 14, col: it.ok ? '#8aa0b8' : TXT, icons: !it.ok });
      else {
        const words = it.text.split(' '); let line = '', ly = yy - 4;
        words.forEach(wd => { const t = line ? line + ' ' + wd : wd; if ((ctx.measureText?.(t)?.width ?? t.length * 6.6) > w - 50 && line) { ctx.fillText(line, x + 34, ly); line = wd; ly += 13; } else line = t; });
        ctx.fillText(line, x + 34, ly);
      }
    });
    ctx.restore();
    void faceFn;
    return { x, y, w, h };
  }

  /* ── CHAPTER 2 OPENS WITH THE SCANNER (update366, jj: „ważne: chapter 2 — aby gracz zabrał skaner i na początku
     chaptera zeskanował mapę”): a new game with the tutorial on — a probe in her hold if she has none, and Marcus's note
     over the chart, the PROBE button framed, till the sector is lit. Once a run. ── */
  function probeWanted() {
    if (!DRILL.on) return false;
    try {
      const ch = typeof Story !== 'undefined' ? Story.current?.() : null, run = _run();
      return !!(ch && ch.id === 'ch2' && run && !run.probeDone && (run.sector ?? 1) === 1 && typeof ModuleTips !== 'undefined' && ModuleTips.active());
    } catch (e) { return false; }
  }
  const PROBE_NOTE = ['THE SCANNER FIRST', 'Before the first jump of a sector, open the MAP (M) and click PROBE: it lights the whole sector — '
                    + 'the fights, the ports, the events — and you pick your way. I put one in your hold.'];
  function drawProbe(ctx, rect, faceFn = null, t = 0) {
    drawNote(ctx, PROBE_NOTE, faceFn, { x: 330, y: 640, w: 620 });
    if (!rect) return;
    ctx.save(); _point(ctx, { x: rect.x - 3, y: rect.y - 3, w: rect.w + 6, h: rect.h + 6, tag: 'CLICK' }, t); ctx.restore();
  }

  return { DRILL, STEPS, spaceKey, ROUTE, probeWanted, drawProbe, PROBE_NOTE, routeWanted, schoolFight, drawNote, eventNote, portArrive, portList, drawPortList, stockSchoolPort, isSchoolPort, plansCoach, drawPlansCoach, lootCoach, wanted, begin, active, blocksJump, update, draw, targets, step: () => (_d ? STEPS[_d.i].key : null), _jump: (i) => { if (_d) { _d.i = Math.min(STEPS.length - 1, i); _d.t = 0; } },
           _reset: () => { _d = null; _card = null; _boxes = []; }, card: () => _card };
})();

if (typeof window !== 'undefined') window.Drill = Drill;
