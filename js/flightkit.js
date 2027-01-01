/* ============================================================
   MOON WARS — flightkit.js  (update395)

   THE FLIGHT PANELS IN THE WINDOWS' FINISH.

   jj 27.12, from three looks on pictures: „wybór A najlepiej wygląda".
   A: polished metal in the colour of the house that built her, its name
   on a tab — the same moulding the windows wear (js/uitrim.js). What is
   dressed here:

     captain(…)      his face, his rank, KNOWLEDGE, Ma'at, POD and the Book;
                     his special orders and tablets a row of flat keys under it
     crewRow(…)      a hand of the crew list: face, name, hit points, and
                     beside the row what he does — each a sign of its own
     top(…)          what she carries, the sector, the day
     console(…)      hers: a column a module, the core, the hull, four numbers,
                     the tanks and the core's heat, the orders (the MFD's pages),
                     and only the alarms that ring
     foe(…)          theirs: the same numbers, small; who commands them
     objectives(…)   what the chapter asks
     frame(…)        every other plate of the yard (LOG, CREW FILE) in it

   It only draws and says where things are. The rules are where they were:
   the numbers come from the ship, the click zones go into the renderer's
   own lists with the same keys (`sysIndex`, `pip`, `tankFeed`, `mfdStep` …),
   so a click, a lesson's arrow and the drill's finger find them as before.
   `LOOK.on` off (the old suites), the finish off or the regolith palette on:
   the consoles of update196–394.
   ============================================================ */

'use strict';

const FlightKit = (() => {
  const LOOK = { on: true };
  let B = null;                                              // what the renderer lends: its lists of zones and a few of its hands
  let _chart = false;                                        // the sector chart is up: a narrower column beside it
  function bind(b) { B = b; }
  const on = () => LOOK.on && !!B && typeof UITrim !== 'undefined' && UITrim.on() && typeof ShipConsole !== 'undefined';

  /* ── colours, letters, small shapes ── */
  const HC = { terra: '#ff9d3a', aquarius: '#3f97ff', pegasus: '#a9d4ff', phoenix: '#ff4b3a', crime: '#e0444a', patrol: '#5fe8ff' };
  const TTL = 'Orbitron, monospace', DAT = 'Share Tech Mono, monospace';
  const now = () => (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
  const c01 = (v) => Math.max(0, Math.min(1, v || 0));
  const rgba = (h, a) => { const n = parseInt(UITrim.hex6(h).slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  const mix = (a, b, k) => { const p = (h) => { const n = parseInt(UITrim.hex6(h).slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }, A = p(a), Q = p(b); return '#' + A.map((v, i) => Math.round(v + (Q[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
  const lg = (c, x0, x1, ...st) => { const g = c.createLinearGradient(x0, 0, x1, 0); st.forEach((s, i) => g.addColorStop(i / (st.length - 1), s)); return g; };
  const wid = (c, s, z, ttl = false, b = false) => { c.font = `${b ? 'bold ' : ''}${z}px ${ttl ? TTL : DAT}`; return c.measureText?.(String(s))?.width ?? String(s).length * z * 0.55; };
  /** Words: `s` size, `b` bold, `ttl` the titles' face, `a` align, `c` colour, `sh` 0 no shadow; `w` the most room they may take. */
  function t(c, s, x, y, o = {}) {
    c.save();
    let z = o.s ?? 12, w = wid(c, s, z, o.ttl, o.b);
    while (o.w && w > o.w && z > 6) { z -= 0.5; w = wid(c, s, z, o.ttl, o.b); }
    c.textAlign = o.a ?? 'left';
    if (o.sh !== 0) { c.shadowColor = 'rgba(0,0,0,0.85)'; c.shadowBlur = 3; }
    c.fillStyle = o.c ?? '#e8eef8'; c.fillText(String(s), x, y);
    c.restore();
    return w;
  }
  /** Whose metal she wears, and what stands on her tab. */
  function houseOf(ship) {
    if (typeof Commander !== 'undefined' && Commander.isSyndicate?.(ship)) return { key: 'crime', col: HC.crime, name: 'CRIME SYNDICATE' };
    if (!ship?.isPlayer && ship?.layout?.customs && typeof Patrol !== 'undefined' && Patrol.active?.()) return { key: 'patrol', col: HC.patrol, name: 'LUNAR PATROL' };
    const k = ShipConsole.yardOf(ship);
    return { key: k, col: HC[k] ?? '#8aa0c0', name: String((typeof CORP_DEFS !== 'undefined' ? CORP_DEFS[k]?.label : null) ?? k).toUpperCase() };
  }
  const _pt = (r) => { const m = typeof Input !== 'undefined' ? Input.mouse : { x: -1, y: -1 }; return m.x >= r.x && m.x < r.x + r.w && m.y >= r.y && m.y < r.y + r.h; };

  /** A panel in the finish; `title` on a tab in the middle of its top edge (it stands TAB px over `y`). */
  const TAB = 11;
  /** The 3D fight (update398, jj: „zmniejsz ikonę listy załogantów i kapitana … bardziej sexy"): his plate and the crew's rows are small there. */
  const _iso = () => typeof Iso !== 'undefined' && Iso.on() && typeof Lens !== 'undefined' && Lens.live();
  function panel(c, x, y, w, h, col, o = {}) {
    UITrim.panel(c, x, y, w, h, { accent: col, house: col, glass: o.glass ?? 0.84, tight: o.tight ?? (h < 60 || w < 100), sun: false });
    if (!o.title) return;
    const tw = Math.round(wid(c, o.title, 11.5, true) + 34);
    UITrim.plate(c, Math.round(x + w / 2 - tw / 2), y - TAB, tw, 21, { accent: col });
    t(c, o.title, x + w / 2, y + 3.6, { s: 11.5, ttl: true, c: UITrim.ink(col), a: 'center', sh: 0 });
  }
  function cell(c, x, y, w, h, col, lit = false) {
    c.fillStyle = lit ? rgba(col, 0.16) : 'rgba(2,4,10,0.55)'; c.fillRect(x, y, w, h);
    c.strokeStyle = rgba(col, lit ? 0.9 : 0.35); c.lineWidth = 1; c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  }
  function pips(c, x, y, w, h, f, n, col) {
    const g = n > 24 ? 1 : 2, b = (w - g * (n - 1)) / n, lit = f > 0 ? Math.max(1, Math.round(f * n)) : 0;
    for (let i = 0; i < n; i++) {
      const X = x + i * (b + g);
      if (i < lit) { c.fillStyle = col; c.fillRect(X, y, b, h); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(X, y, b, 1.4); c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(X, y + h - 1.6, b, 1.6); }
      else { c.fillStyle = 'rgba(14,20,32,0.95)'; c.fillRect(X, y, b, h); c.strokeStyle = 'rgba(150,172,205,0.30)'; c.lineWidth = 1; c.strokeRect(X + 0.5, y + 0.5, b - 1, h - 1); }
    }
    return lit;
  }
  const hpc = (f) => f > 0.5 ? '#22f08e' : f > 0.25 ? '#ffd23a' : '#ff3b4e';
  function portrait(c, who, x, y, s, col, gold = false, sel = false) {
    c.save();
    c.fillStyle = '#0a0703'; c.fillRect(x - 3, y - 3, s + 6, s + 6);
    c.strokeStyle = sel ? '#4db8ff' : gold ? '#e9c46a' : col; c.lineWidth = 1.6; c.strokeRect(x - 2, y - 2, s + 4, s + 4);
    c.fillStyle = sel ? '#c8e8ff' : gold ? '#fff0bf' : mix(col, '#ffffff', 0.55);
    for (const [a, b] of [[x - 3, y - 3], [x + s - 3, y - 3], [x - 3, y + s - 3], [x + s - 3, y + s - 3]]) c.fillRect(a, b, 6, 2);
    c.fillStyle = '#080d16'; c.fillRect(x, y, s, s);
    c.restore();
    Renderer.drawCrewPortrait(c, who, x, y, s, null, true);
  }
  /** A sign beside a row: a module's (`sysType`), or a mark's icon in its colour. */
  function sign(c, m, x, y, s) {
    if (m.sysType && typeof drawModuleSign === 'function') { drawModuleSign(c, m.sysType, x, y, s, s - 1, true); return; }
    c.save();
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.roundRect(x - 1, y + 1, s + 2, s, 4); c.fill();
    c.fillStyle = '#070a11'; c.beginPath(); c.roundRect(x, y, s, s - 1, 4); c.fill();
    c.fillStyle = rgba(m.col, 0.2); c.fill();
    c.strokeStyle = m.col; c.lineWidth = 1.5; c.beginPath(); c.roundRect(x + 0.75, y + 0.75, s - 1.5, s - 2.5, 3.4); c.stroke();
    c.restore();
    const q = s * 0.62, X = x + (s - q) / 2, Y = y + (s - 1 - q) / 2, ink = mix(m.col, '#ffffff', 0.25);
    if (m.kit) UIKit.icon(c, m.kit, x + s / 2, y + (s - 1) / 2, s * 0.7, ink);
    else if (m.icon) { c.save(); c.strokeStyle = ink; Renderer.drawStatIcon(c, m.icon, X, Y, q, ink); c.restore(); }
    else t(c, m.glyph ?? '?', x + s / 2, y + s * 0.7, { s: s * 0.55, b: true, a: 'center', c: ink, sh: 0 });
  }

  /* ══ THE CAPTAIN ══ */
  const KEY2 = { w: 31, h: 17, gap: 3 };                       // his orders and tablets: flat keys, a row of their own
  function capRects() {
    if (_iso()) return _capMini();
    const cap = (typeof Commander !== 'undefined' && Commander.active) ? Commander.active() : null;
    const list = cap ? Commander.ordersFor(cap) : [], quick = (cap && typeof Chips !== 'undefined' && Chips.quick) ? Chips.quick(cap) : [];
    const x = 10, y = _chart ? 8 : 12, w = 296, h = _chart ? 60 : 62, P = _chart ? 4 : 8;
    const out = { kit: true, compact: true, bar: { x, y, w, h }, portrait: { x: x + 10, y: y + 8, w: h - 16, h: h - 16 }, who: { x: x + 5, y: y + 5, w: 212, h: h - 10 },
                  knowledge: { x: x + 68, y: y + 29, w: 116, h: 9 }, pod: { x: x + w - 67, y: y + 8, w: 28, h: h - 16 }, book: { x: x + w - 36, y: y + 8, w: 28, h: h - 16 }, specials: [], tablets: [], seps: [] };
    const at = (i) => ({ x: x + (i % P) * (KEY2.w + KEY2.gap), y: y + h + 6 + Math.floor(i / P) * (KEY2.h + KEY2.gap), w: KEY2.w, h: KEY2.h, flat: true });
    list.forEach((def, i) => out.specials.push({ key: def.key, def, ...at(i) }));
    quick.forEach((q, i) => out.tablets.push({ key: q.key, t: q, ...at(list.length + i) }));
    const n = list.length + quick.length;
    out.specialsX = x; out.tabletsX = x;
    out.bottom = n ? at(n - 1).y + KEY2.h : y + h;
    return out;
  }
  /** The small plate: a face, a name, KNOWLEDGE and Ma'at as two thin lines, POD and the Book as two little keys. */
  function _capMini() {
    const cap = (typeof Commander !== 'undefined' && Commander.active) ? Commander.active() : null, list = cap ? Commander.ordersFor(cap) : [], quick = (cap && typeof Chips !== 'undefined' && Chips.quick) ? Chips.quick(cap) : [];
    const x = 10, y = 10, w = 186, h = 40, out = { kit: true, compact: true, mini: true, bar: { x, y, w, h }, portrait: { x: x + 5, y: y + 5, w: 30, h: 30 }, who: { x: x + 3, y: y + 3, w: 132, h: h - 6 }, knowledge: { x: x + 42, y: y + 20, w: 92, h: 6 }, pod: { x: x + w - 45, y: y + 6, w: 19, h: h - 12 }, book: { x: x + w - 24, y: y + 6, w: 19, h: h - 12 }, specials: [], tablets: [], seps: [] };
    const P = 5, at = (i) => ({ x: x + (i % P) * (KEY2.w + KEY2.gap), y: y + h + 5 + Math.floor(i / P) * (KEY2.h + KEY2.gap), w: KEY2.w, h: KEY2.h, flat: true });
    list.forEach((def, i) => out.specials.push({ key: def.key, def, ...at(i) })); quick.forEach((q, i) => out.tablets.push({ key: q.key, t: q, ...at(list.length + i) })); const n = list.length + quick.length; out.specialsX = out.tabletsX = x; out.bottom = n ? at(n - 1).y + KEY2.h : y + h; return out;
  }
  function _capFace(c, cap, R, col, have, max) {
    const { x, y } = R.bar, k = R.knowledge; c.fillStyle = lg(c, x, x + R.bar.w, 'rgba(12,16,34,0.92)', 'rgba(12,16,34,0.60)'); c.beginPath(); c.roundRect(x, y, R.bar.w, R.bar.h, 5); c.fill(); c.strokeStyle = rgba(col, 0.75); c.lineWidth = 1.2; c.stroke(); c.fillStyle = '#e9c46a'; c.fillRect(x, y + 6, 2.4, R.bar.h - 12);
    Renderer.drawCrewPortrait(c, cap, R.portrait.x, R.portrait.y, 30, null, true); c.strokeStyle = _pt(R.who) ? '#ffffff' : '#e9c46a'; c.lineWidth = 1.2; c.strokeRect(R.portrait.x - 0.5, R.portrait.y - 0.5, 31, 31);
    const n = t(c, String(cap.name || '—').toUpperCase(), k.x, y + 15, { s: 11, ttl: true, c: '#f6d88f', w: 58 }); Renderer.drawRankInsignia(c, cap.level ?? 1, k.x + n + 5, y + 7, 8); t(c, cap.level ?? 1, k.x + n + 25, y + 15, { s: 9.5, c: '#a9b8cc' });
    pips(c, k.x, k.y, k.w - 26, 5, max ? have / max : 0, Math.max(5, Math.min(14, Math.round(max / 2))), have <= 0 ? '#ff7c20' : '#a878ff'); t(c, `${Math.floor(have)}/${max}`, k.x + k.w - 22, k.y + 6.5, { s: 9.5, b: true, c: have <= 0 ? '#ff9a4d' : '#dccbff', w: 26 }); Renderer.drawMaatMini?.(c, k.x, k.y + 9, k.w - 26, cap.karma ?? 50);
    UIKit.button(c, R.book.x, R.book.y, R.book.w, R.book.h, '', { accent: '#b9a6e8', state: _pt(R.book) ? 'hover' : 'normal' }); UIKit.icon(c, 'chronicle', R.book.x + R.book.w / 2, R.book.y + R.book.h / 2, 13, '#d8c4ff');
  }
  /** THE CAPTAIN'S CARD (update399, jj 29.12 06:32: „nie działa info kapitana okno, jak najadę na niego"): the small plate has room for his
   *  face and two lines — the pointer on it opens the rest: his level, his skills, KNOWLEDGE and Ma'at in words, what his orders do. */
  let _capCol = '#ff8a1e';
  function capCard(c) {
    const cap = typeof Commander !== 'undefined' && Commander.active ? Commander.active() : null; if (!cap) return null; const R = capRects(); if (!R.mini || !_pt(R.who)) return null;
    const L = Commander.ordersFor(cap), have = Commander.knowledge(cap), max = Commander.knowledgeMax(cap), k = Math.round(cap.karma ?? 50), A = (Commander.ATTRS ?? []).filter(a => Commander.attr(cap, a) > 0), w = 318, x = R.bar.x + R.bar.w + 8, y = R.bar.y, h = 122 + (A.length + L.length) * 30;
    c.fillStyle = '#0a0d18'; c.beginPath(); c.roundRect(x - 2, y - 2, w + 4, h + 4, 6); c.fill(); panel(c, x, y, w, h, _capCol, { tight: false }); portrait(c, cap, x + 12, y + 12, 54, '#e9c46a', true, false);
    const n = t(c, String(cap.name || '—').toUpperCase(), x + 78, y + 28, { s: 16, ttl: true, c: '#f6d88f', w: 110 }); Renderer.drawRankInsignia(c, cap.level ?? 1, x + 78 + n + 8, y + 17, 12); t(c, `LVL ${cap.level ?? 1}`, x + w - 14, y + 28, { s: 11, a: 'right', c: '#a9b8cc' });
    const corp = typeof CORP_DEFS !== 'undefined' ? CORP_DEFS[cap.race] : null; t(c, `CAPTAIN${corp?.label ?? corp?.name ? ' · ' + String(corp.label ?? corp.name).toUpperCase() : ''}`, x + 78, y + 44, { s: 10.5, c: corp?.color ?? '#a9b8cc', w: w - 92 });
    if (Renderer.drawSkillStrip) Renderer.drawSkillStrip(c, cap, x + w - 14, y + 52, w - 92, { right: true });
    Renderer.drawStatIcon(c, 'knowledge', x + 12, y + 76, 13, '#b98cff'); t(c, 'KNOWLEDGE', x + 30, y + 86, { s: 10.5, c: '#cdbbf2' }); pips(c, x + 104, y + 78, 150, 9, max ? have / max : 0, Math.max(5, Math.min(14, Math.round(max / 2))), have <= 0 ? '#ff7c20' : '#a878ff'); t(c, `${Math.floor(have)}/${max}`, x + w - 14, y + 86.5, { s: 11.5, b: true, a: 'right', c: have <= 0 ? '#ff9a4d' : '#dccbff' });
    t(c, "MA'AT", x + 30, y + 104, { s: 10.5, c: '#cfc8a8' }); Renderer.drawMaatMini?.(c, x + 104, y + 97, 150, k); t(c, String(k), x + w - 14, y + 104.5, { s: 11.5, b: true, a: 'right', c: '#e9dcae' });
    let Y = y + 116; const row = (col, glyph, name, line, end, endCol) => { c.fillStyle = 'rgba(8,12,24,0.75)'; c.beginPath(); c.roundRect(x + 10, Y, w - 20, 27, 4); c.fill(); t(c, glyph, x + 24, Y + 18, { s: 13, a: 'center', c: col }); t(c, name, x + 40, Y + 11.5, { s: 10.5, c: '#e6eef8', w: 190 }); t(c, line, x + 40, Y + 22.5, { s: 9, c: '#93a4bc', w: w - 92 }); if (end != null) t(c, end, x + w - 18, Y + 17, { s: 11, b: true, a: 'right', c: endCol }); Y += 30; };
    A.forEach(a => row('#f6d88f', '\u25C6', String(Commander.ATTR_LABEL?.[a] ?? a).toUpperCase(), Commander.attrLine?.(cap, a) ?? '', `+${Commander.attr(cap, a)}`, '#f6d88f'));
    L.forEach(def => { const cost = Commander.orderCost(def.key), used = Commander.orderUsed(def.key), no = used || have < cost; row(no ? '#5a7a78' : '#4dd8c0', def.glyph, String(def.label ?? def.key).toUpperCase(), String(def.desc ?? '').split(/\.\s/)[0], used ? 'USED' : cost, no ? '#ff9a4d' : '#b9a0ff'); });
    return { x, y, w, h };
  }
  function _flat(c, r, col, o) {
    c.fillStyle = o.run ? rgba(col, 0.28) : 'rgba(7,10,20,0.92)'; c.beginPath(); c.roundRect(r.x, r.y, r.w, r.h, 3); c.fill();
    c.strokeStyle = _pt(r) ? '#ffffff' : col; c.lineWidth = o.run ? 2 : 1.2; c.stroke();
    t(c, o.glyph, r.x + 9, r.y + r.h / 2 + 4.5, { s: String(o.glyph).length > 1 ? 9.5 : 12.5, a: 'center', c: col, sh: 0 });
    if (o.cost != null) t(c, o.cost, r.x + r.w - 4, r.y + r.h / 2 + 4, { s: 10, b: true, a: 'right', c: o.costCol, sh: 0 });
    if (o.level) t(c, o.level, r.x + 17, r.y + r.h - 4, { s: 7.5, c: col, sh: 0 });
    if (o.used) { c.strokeStyle = '#8a94a8'; c.lineWidth = 1; c.beginPath(); c.moveTo(r.x + 4, r.y + r.h - 4); c.lineTo(r.x + r.w - 4, r.y + 4); c.stroke(); }
  }
  function captain(c, state) {
    const cap = Commander.active(), R = capRects(), b = R.bar, H = houseOf(state.playerShip), col = H.col, x = b.x, y = b.y;
    const has = (typeof Game !== 'undefined' && Game.hasCommander) ? Game.hasCommander() : true, inFight = !!state.enemyShip; _capCol = col;
    if (R.mini) _capFace(c, cap, R, col, Commander.knowledge(cap), Commander.knowledgeMax(cap));
    if (!R.mini) panel(c, x, y, b.w, b.h, col, { tight: false });
    if (!R.mini) portrait(c, cap, R.portrait.x, R.portrait.y, R.portrait.w, col, true, _pt(R.who));
    const have = Commander.knowledge(cap), max = Commander.knowledgeMax(cap), k = R.knowledge;
    if (!R.mini) {
    const n = t(c, String(cap.name || '—').toUpperCase(), x + 68, y + 21, { s: 15, ttl: true, c: '#f6d88f', w: 84 });
    Renderer.drawRankInsignia(c, cap.level ?? 1, x + 68 + n + 8, y + 10, 12);
    t(c, `LVL ${cap.level ?? 1}`, x + 68 + n + 38, y + 21, { s: 11, c: '#a9b8cc' });
    Renderer.drawStatIcon(c, 'knowledge', k.x, k.y - 1, 12, '#b98cff');
    pips(c, k.x + 17, k.y + 0.5, k.w - 17, 9, max ? have / max : 0, Math.max(5, Math.min(14, Math.round(max / 2))), have <= 0 ? '#ff7c20' : '#a878ff');
    t(c, `${Math.floor(have)}/${max}`, k.x + k.w + 6, k.y + 9, { s: 12, b: true, c: have <= 0 ? '#ff9a4d' : '#dccbff', w: 34 });
    Renderer.drawMaatMini?.(c, k.x, k.y + 15, k.w - 18, cap.karma ?? 50);
    t(c, Math.round(cap.karma ?? 50), k.x + k.w + 6, k.y + 22, { s: 10.5, c: '#9fb0c6' });
    /* the Book: a key like the windows' */
    UIKit.button(c, R.book.x, R.book.y, R.book.w, R.book.h, '', { accent: '#b9a6e8', state: _pt(R.book) ? 'hover' : 'normal' });
    UIKit.icon(c, 'chronicle', R.book.x + R.book.w / 2, R.book.y + R.book.h * 0.36, 18, '#d8c4ff'); t(c, 'B', R.book.x + R.book.w / 2, R.book.y + R.book.h - 7, { s: 11, b: true, a: 'center', c: '#e8dcff' });
    }
    B.zones.push({ ...R.book, bookOpen: true });
    /* his special orders, his tablets */
    R.specials.forEach(sp => {
      const used = Commander.orderUsed(sp.key), cost = Commander.orderCost(sp.key), afford = have >= cost, live = has && !used && afford && inFight, run = sp.def.effect ? Commander.orderLeft(sp.def.effect) > 0 : false;
      _flat(c, sp, run || live ? '#4dd8c0' : used ? '#4a566c' : '#2f7d72', { glyph: sp.def.glyph, cost, costCol: used ? '#5a667c' : afford ? '#b9a0ff' : '#ff7c20', run, used });
      B.zones.push({ ...sp, specialOrder: sp.key });
    });
    R.tablets.forEach(sl => {
      const q = sl.t, def = q.def, fam = Chips.FAMILIES[def.family] || {}, no = Chips.useRefusal(cap, q.key, inFight ? 'combat' : 'map'), run = Chips.running(q.key);
      const colr = q.eff <= 0 ? '#4a566c' : has && !no || run ? fam.col ?? '#b9a0ff' : '#6a7186', cost = q.eff > 0 ? Chips.costOf(q.key, q.eff) : null;
      _flat(c, sl, colr, { glyph: def.glyph, cost, costCol: have >= (cost ?? 0) ? '#b9a0ff' : '#ff7c20', run, level: q.eff > 0 ? Chips.roman(q.eff) : null });
      B.zones.push({ ...sl, tablet: q.key });
    });
    return R;
  }
  /** The escape pod's key in his plate: `st` 'run' (with the seconds and how much is left), 'live', 'dark', 'none'. */
  function podKey(c, st, secs = 0, frac = 0) {
    const R = capRects(), r = R.pod, live = st === 'live', run = st === 'run', col = run ? '#ff2d44' : live ? '#ff8adf' : '#6a7488', cx = r.x + r.w / 2;
    UIKit.button(c, r.x, r.y, r.w, r.h, '', { accent: col, state: run || live ? (_pt(r) ? 'hover' : 'normal') : 'disabled' });
    if (run) { c.fillStyle = 'rgba(255,45,68,0.45)'; c.fillRect(r.x + 3, r.y + 3 + (r.h - 6) * (1 - c01(frac)), r.w - 6, (r.h - 6) * c01(frac)); }
    const cy = r.y + r.h * 0.38, ink = run || live ? mix(col, '#ffffff', 0.35) : '#77829a';
    if (R.mini) { if (run) t(c, Math.ceil(secs), cx, r.y + r.h / 2 + 4, { s: 11, b: true, a: 'center', c: '#ffd7d7' }); else { c.save(); c.strokeStyle = ink; c.fillStyle = ink; c.lineWidth = 1.3; c.beginPath(); c.ellipse(cx, r.y + r.h / 2 - 2, 3.4, 6, 0, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.arc(cx, r.y + r.h / 2 - 3.4, 1.4, 0, 7); c.fill(); c.beginPath(); c.moveTo(cx - 2.2, r.y + r.h / 2 + 4); c.lineTo(cx, r.y + r.h / 2 + 7.4); c.lineTo(cx + 2.2, r.y + r.h / 2 + 4); c.stroke(); c.restore(); } return r; }
    c.save(); c.strokeStyle = ink; c.fillStyle = ink; c.lineWidth = 1.5;
    c.beginPath(); c.ellipse(cx, cy, 4.6, 7.6, 0, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.arc(cx, cy - 1.8, 1.8, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(cx - 2.8, cy + 7.6); c.lineTo(cx, cy + 11.5); c.lineTo(cx + 2.8, cy + 7.6); c.stroke(); c.restore();
    t(c, run ? `${Math.ceil(secs)}s` : 'POD', cx, r.y + r.h - 6, { s: run ? 12 : 9, b: true, a: 'center', c: run ? '#ffd7d7' : live ? '#ffd0f0' : '#8fa0b8' });
    return r;
  }

  /* ══ THE CREW ══ one column of big rows while it ends over her hull; more hands than that: lower rows, then a second column and
     a third — the list never lies on the ship. Beside the chart one narrow column, down to the console. */
  const ROW = {
    big:   { w: 168, h: 34, gap: 4, face: 28, fx: 7, tx: 44, name: 13, ny: 14.5, gl: 11, rank: 9, py: 20, ph: 8, heart: 11, sign: 25, side: 7, most: 9 },
    small: { w: 124, h: 30, gap: 3, face: 24, fx: 6, tx: 37, name: 11, ny: 12, gl: 9, rank: 8, py: 17, ph: 7, heart: 9, sign: 21, side: 5, most: 9 },
    iso:   { w: 116, h: 24, gap: 3, face: 21, fx: 4, tx: 30, name: 10.5, ny: 10.5, gl: 8, rank: 7, py: 14.5, ph: 5, heart: 7.5, sign: 17, side: 4, most: 4 },      // the 3D fight's (update398)
    chart: { w: 118, h: 30, gap: 3, face: 24, fx: 6, tx: 37, name: 11, ny: 12, gl: 9, rank: 8, py: 17, ph: 7, heart: 9, sign: 18, side: 4, most: 2 },
  };
  /** Her hull's place in flight (Ship.stationFor): under four big rows of the list, its foot clear of the console's tab. */
  let _right = 0;                                            // where the last row's signs ended
  const HULL = { top: 238, clear: 14 };
  const hullTop = (h) => Math.min(HULL.top, conTop() - TAB - HULL.clear - h);
  /** Where the list starts under what stands over it. */
  const crewTop = (capUp) => (capUp ? capRects().bottom + 10 : _chart ? 12 : 14);
  /** How `roster` lies: the row, its columns, how many to a column, where the i-th stands. `floor`: how far down it may go. */
  function crewLayout(roster, ship, capUp, floor) {
    const n = roster.length, top = crewTop(capUp), fit = (K, to) => Math.max(1, Math.floor((to - top + K.gap) / (K.h + K.gap)));
    let K, cols = 1, rows;
    if (_chart) { K = ROW.chart; rows = fit(K, floor); }
    else if (_iso()) { K = ROW.iso; rows = fit(K, Math.min(floor, HULL.top + 40)); cols = Math.max(1, Math.min(3, Math.ceil(n / rows))); }
    else {
      const over = Math.min(floor, HULL.top), B1 = fit(ROW.big, over), S1 = fit(ROW.small, over);
      [K, cols] = n <= B1 ? [ROW.big, 1] : n <= S1 ? [ROW.small, 1] : n <= 2 * B1 ? [ROW.big, 2] : n <= 2 * S1 ? [ROW.small, 2] : [ROW.small, 3];
      rows = K === ROW.big ? B1 : S1;
    }
    if (n > rows * cols && !_chart) rows = Math.max(1, Math.floor((HULL.top - 14 - top + K.gap) / (K.h + K.gap)));      // …and a line under it says how many more
    /* a column as wide as the signs in it: two at least, so nothing walks when a man takes a second one */
    const xs = [10], per = Math.min(rows, Math.max(1, Math.ceil(Math.min(n, rows * cols) / cols)));
    for (let k = 1; k < cols; k++) {
      const most = Math.max(cols > 2 ? 1 : 2, ...roster.slice((k - 1) * per, k * per).map(m => signsOf(m, ship).length));
      xs.push(xs[k - 1] + K.w + K.side + most * (K.sign + 4) + 4);
    }
    _right = 0;
    return { K, cols, rows: per, top, fits: per * cols, at: (i) => ({ x: xs[Math.min(cols - 1, Math.floor(i / per))], y: top + (i % per) * (K.h + K.gap) }), w: xs[cols - 1] - 10 + K.w };
  }
  /** What a man's signs say: the marks as everywhere, and HURT when he is under half (the picture jj chose shows it). */
  function signsOf(c, ship) {
    const L = B.crewMarks(c, ship).slice(), f = c.hp / Math.max(1, c.maxHp);
    if (!c.dead && !c.down && !c.frozen && !c.isRobot && f < 0.5 && !L.some(m => ['bleeding', 'stable', 'aiding'].includes(m.key)))
      L.push({ key: 'hurt', kit: 'medkit', glyph: '✚', col: f < 0.25 ? '#ff2d44' : '#ff5566', pulse: f < 0.25, tip: 'HURT — a medbay, or a dose: right click, HEAL' });
    /* the console he works first: it is the answer to „who is where” */
    return L.sort((a, b) => (b.key === 'console') - (a.key === 'console'));
  }
  function crewRow(c, m, ship, x, y, K, sel, away) {
    const H = houseOf(ship), col = H.col, f = c01(m.hp / Math.max(1, m.maxHp)), out = m.dead || m.decaying;
    c.fillStyle = sel ? lg(c, x, x + K.w, 'rgba(20,70,130,0.94)', 'rgba(14,40,80,0.80)') : lg(c, x, x + K.w, 'rgba(12,16,34,0.92)', 'rgba(12,16,34,0.72)'); c.fillRect(x, y, K.w, K.h);
    const edge = sel ? '#4db8ff' : away ? '#ff7c20' : col;
    c.fillStyle = edge; c.fillRect(x, y, 3, K.h); c.fillStyle = rgba(edge, sel || away ? 0.95 : 0.5); c.fillRect(x, y, K.w, 1); c.fillRect(x, y + K.h - 1, K.w, 1);
    if (sel || away) c.fillRect(x + K.w - 1, y, 1, K.h);
    const fy = y + Math.round((K.h - K.face) / 2), fx = x + K.fx;
    portrait(c, m, fx, fy, K.face, col, false, sel);
    if (out) { c.fillStyle = 'rgba(10,12,18,0.62)'; c.fillRect(fx, fy, K.face, K.face); }
    /* what he holds, over the corner of his face */
    if (!m.isPet && !m.dead && typeof CrewArms !== 'undefined' && CrewArms.of(m)) {
      const key = CrewArms.of(m), rar = CrewArms.rarityOf(m), gw = K.face * 0.68, gh = K.face * 0.4, gx = fx + K.face - gw + 4, gy = fy + K.face - gh + 1;
      const sh = c.createRadialGradient(gx + gw / 2, gy + gh / 2, 1, gx + gw / 2, gy + gh / 2, gw * 0.62);
      sh.addColorStop(0, 'rgba(4,6,12,0.88)'); sh.addColorStop(0.6, 'rgba(4,6,12,0.62)'); sh.addColorStop(1, 'rgba(4,6,12,0)');
      c.fillStyle = sh; c.fillRect(gx - 4, gy - 4, gw + 8, gh + 6);
      try { CrewArms.icon(c, key, gx + gw / 2, gy + gh / 2, CrewArms.iconScale(key, gw, gh), { w: gw, h: gh }, rar); } catch (e) { /* a picture */ }
      B.marks.push({ x: gx, y: gy, w: gw, h: gh, tip: CrewArms.labelOf(key, rar), arm: key });
    }
    const tx = x + K.tx, rx = x + K.w, g = Renderer.drawCorpGlyph(c, m, tx, y + (K === ROW.big ? 5 : 4), K.gl) ? K.gl + 4 : 0;
    t(c, m.name, tx + g, y + K.ny, { s: K.name, b: true, c: m.dead ? '#8a94a8' : '#eef4fc', w: K.w - K.tx - g - (m.isRobot ? 6 : K.rank * 2 + 9) });
    if (!m.isRobot && !m.isPet) {
      const iw = K.rank * 2, ix = rx - iw - 5, iy = y + 5;
      Renderer.drawRankInsignia(c, m.rankLevel ? m.rankLevel() : 0, ix, iy, K.rank);
      B.ranks.push({ x: ix - 1, y: iy - 1, w: iw + 2, h: K.rank + 2, tip: B.rankTip(m), crew: m });
    }
    if (m._rosterTag) t(c, m._rosterTag.t, tx, y + K.py + K.ph - 0.5, { s: K.name - 1.5, b: true, c: m._rosterTag.col });
    else pips(c, tx, y + K.py, K.w - K.tx - K.heart * 2, K.ph, f, B.crewPips(m), hpc(f));
    if (m.isRobot && (!m._rosterTag || m.dead)) { m._heart = null; Renderer.drawRobotCell?.(c, m, rx - K.heart - 3, y + K.py - 1); }
    else if (!m._rosterTag || m.dead) m._heart = ShipConsole.drawCrewHeart(c, m, rx - K.heart, y + K.py + K.ph / 2);
    /* what he is doing, beside the row */
    const L = signsOf(m, ship).slice(0, K.most), sy = y + Math.round((K.h - K.sign) / 2);
    L.forEach((q, i) => {
      const sx = rx + K.side + i * (K.sign + 4);
      if (q.pulse) { c.save(); c.globalAlpha = 0.6 + 0.4 * Math.sin(now() * 6); }
      sign(c, q, sx, sy, K.sign);
      if (q.pulse) c.restore();
      B.marks.push({ x: sx, y: sy, w: K.sign, h: K.sign, tip: q.tip, key: q.key });
    });
    _right = Math.max(_right, rx + K.side + Math.max(1, L.length) * (K.sign + 4) - 4);
  }
  /** Where his card opens: past the signs beside the rows. */
  const cardX = () => (_right || 10 + ROW.big.w + ROW.big.side + ROW.big.sign) + 8;

  /* ══ WHAT SHE CARRIES, WHERE SHE IS ══ */
  /* ICONS AND NUMBERS, NO WORDS (update411, jj 1.01: „górny pasek — same ikony, bez tekstu, węższy”): every well is as wide as its number, the plate as wide as its wells, in the middle of the screen.
     `all`, `right`: as they came out last (the faces of the hunted and the work under the plate stand by them). The name of a thing comes up under the pointer. */
  const TOP = { y: 9, h: 32, right: 860, tail: 96, all: 330, hunt: 30 };
  let _top = null, _ours = '#8aa0c0';                        // …and the colour of her house, for the plates drawn later (the log, a file)
  /** Where the faces of the hunted stand: wells of the plate, before the sector (they stood beside it, where the captain is now). */
  function huntRects(n) { return Array.from({ length: n }, (_, i) => ({ x: TOP.right - 8 - TOP.tail - (n - i) * TOP.hunt + 1, y: TOP.y + 3, size: 26 })); }
  const plateX = () => TOP.right - TOP.all - TOP.tail - 16;
  function top(c, ship, run, H) {
    _ours = H.col;
    const col = H.col, med = ship.doseCount?.() ?? 0, food = ship.cargo?.countOfTag?.('food') ?? 0, ore = ship.cargo?.countOfTag?.('he3') ?? 0;
    const he2 = Renderer.he2Litres ? Renderer.he2Litres(run, ship) : 0, hasT = typeof Tanks !== 'undefined', air = hasT ? Math.round(Tanks.litres(ship, 'air')) : 0;
    const beat = 0.6 + 0.4 * Math.sin(now() * 8), lowF = run.fuel <= 2, lowA = hasT && Tanks.capacity(ship, 'air') > 0 && Tanks.frac(ship, 'air') < TANKS.LOW;
    const G = [['money', 'CC', 'CC', run.scrap, '#22f08e', 1], ['he2', 'He2', 'He2', `${he2} L`, lowF ? '#ff2d44' : '#ff7a86', 1, lowF], ['air', 'AIR', 'AIR', `${air} L`, lowA ? '#ff5566' : '#8fd4ff', 1, lowA],
      ['missile', 'MISSILES', 'MSL', run.missiles ?? 0, '#ffa14d'], ['medkit', 'MEDKITS', 'MED', med, '#ff9aa6'], ['ration', 'RATIONS', 'FOOD', food, '#ffd27a'], ['cargo', 'He-3', 'He-3', ore, '#cfe4ff']];
    const trp = ship.cargo?.countOf?.('torpedoes') ?? 0;
    if (trp > 0 || (ship.weapons ?? []).some(w => w && w.def?.torpedoUse)) G.splice(4, 0, ['missile', 'TORPEDO', 'TORP', trp, '#4dd8c0']);
    const cells = ship.carboniteCapacity?.() ?? 0, held = (ship.prisoners?.length ?? 0) + (ship.frozenCrew ? ship.frozenCrew().length : 0);
    if (cells > 0 || held > 0) {
      const brig = ship.getSystem('carbonite'), slip = (ship.prisoners?.length ?? 0) > 0 && (!brig || brig.isDisabled());
      const left = slip ? Math.max(0, Math.ceil(Ship.ESCAPE_SECONDS - Math.max(...ship.prisoners.map(p => p.escapeT ?? 0)))) : 0;
      G.push(['carbonite', slip ? 'ESCAPE' : 'CARBON', slip ? 'ESCAPE' : 'CARB', slip ? `${left}s!` : `${held}/${cells}`, slip ? '#ff2d44' : held > 0 ? '#ffd700' : '#8fa8c4', 0, slip, held === 0]);
    }
    const hs = B.hunts(), cws = G.map(([, , , v]) => Math.round(Math.max(38, 27 + wid(c, v, 15, false, true) + 9))), y = TOP.y, h = TOP.h;
    TOP.all = cws.reduce((a, b) => a + b, 0) + hs * TOP.hunt; const W = TOP.all + TOP.tail + 16; TOP.right = Math.round(640 + W / 2); const x = plateX();
    panel(c, x, y, W, h, col, { tight: true });
    _top = { x, y, w: W, h, wells: [] };
    let X = x + 8, named = null;
    G.forEach(([ic, long, , v, k, , alarm, dimmed], i) => {
      const cw = cws[i], dim = dimmed || v === 0 || v === '0', r = { x: X, y: y + 2, w: cw, h: h - 4, key: long };
      if (i) { c.fillStyle = rgba(col, 0.35); c.fillRect(X, y + 8, 1, h - 16); }
      c.save(); c.globalAlpha = dim && !alarm ? 0.42 : alarm ? beat : 1;
      UIKit.icon(c, ic, X + 14, y + h / 2, 19, k);
      t(c, v, X + 27, y + h / 2 + 5.4, { s: 15, b: true, c: alarm ? k : dim ? '#8794a8' : '#ffffff' });
      c.restore();
      _top.wells.push(r); if (_pt(r)) named = [long, X + cw / 2, k];
      X += cw;
    });
    X += hs * TOP.hunt;
    c.fillStyle = rgba(col, 0.8); c.fillRect(X + 2, y + 6, 1.5, h - 12);
    if (named) { const w = wid(c, named[0], 10, false, true) + 14; c.fillStyle = 'rgba(6,9,16,0.92)'; c.beginPath(); c.roundRect(named[1] - w / 2, y + h + 3, w, 16, 3); c.fill(); t(c, named[0], named[1], y + h + 14.5, { s: 10, b: true, a: 'center', c: mix(named[2], '#ffffff', 0.3), sh: 0 }); }
    t(c, `SECTOR ${run.sector}`, X + 12, y + 14.5, { s: 11, ttl: true, c: mix(col, '#ffffff', 0.45), w: 88 });
    const d = Renderer.lunarClockText?.(typeof Base !== 'undefined' ? Base.clock?.() : null), night = !!(typeof Base !== 'undefined' && Base.clock?.()?.night);
    c.fillStyle = night ? '#a8c0e8' : '#ffd27a'; c.beginPath(); c.arc(X + 16.5, y + 22.5, 3.6, 0, 7); c.fill();
    if (night) { c.fillStyle = '#0c1226'; c.beginPath(); c.arc(X + 18.3, y + 21.2, 3, 0, 7); c.fill(); }
    t(c, d?.label ?? 'DAY 1', X + 24, y + 26.5, { s: 11.5, b: true, c: night ? '#a8c0e8' : '#ffd27a', w: 74 });
    return _top;
  }

  /* ══ HER CONSOLE ══ */
  const CON = { h: 150, right: 304, x: 10, foot: 10, line: 90 };
  const SHORT = { engines: 'ENG', shields: 'SHD', medbay: 'MED', oxygen: 'O₂', piloting: 'COCKPIT', weapons: 'GUNS', cloaking: 'CLOAK', carbonite: 'CARB', autorepair: 'REPAIR', artillery: 'ART', tractor: 'TRACTOR', hangar: 'HANGAR',
                  sensors: 'SENS', doors: 'DOOR', teleporter: 'TELE', drones: 'DRON', mind: 'MIND', hacking: 'HACK' };
  let _rects = {};                                           // the orders' keys as laid out last
  let _con = null;
  const conTop = () => 720 - CON.h - CON.foot;
  /* A MODULE IS A LINE, NOT A COLUMN (update408, jj 31.12: „mamy w panelu góra dół, a może zmienimy właśnie od lewej do prawej … nie będzie tak jak w FTL”): its sign on the left,
     its name over its power, and the power runs from left to right. They stand in a small table, so eight of them take less room than four did.
     A module: its sign (a click switches it), who is at it and what burns there, its power, its name. `o`: ic the sign's size, ph a box's height. */
  function line(c, ship, sys, x, y, w, h, o) {
    const ic = o.ic, i = ship.systems.indexOf(sys), st = Renderer.moduleIconState(sys), broken = st === 'broken', run = st === 'running', sy = Math.round(y + (h - ic) / 2), r = { x, y: sy, w: ic, h: ic };
    if (o.click && _pt(r)) { c.fillStyle = 'rgba(255,255,255,0.22)'; c.beginPath(); c.roundRect(x - 1, sy - 1, ic + 2, ic + 2, 4); c.fill(); }
    if (typeof drawModuleSign === 'function') drawModuleSign(c, sys.type, x, sy, ic, ic, run);
    if (broken) { c.save(); c.strokeStyle = '#ff3b4e'; c.lineWidth = 1.8; c.beginPath(); c.roundRect(x + 0.5, sy + 0.5, ic - 1, ic - 1, 4); c.stroke(); c.restore(); }
    const act = sys.type === 'cloaking' || (sys.type === 'hangar' && ship.isPlayer && typeof Fighters !== 'undefined');
    if (o.click) B.zones.push({ ...r, ...(act ? { sysActivateIndex: i } : { sysToggleIndex: i }) });
    /* who stands at it, and what is wrong in there: at the end of its name */
    const hand = sys.roomId && ship.consoleOperator ? ship.consoleOperator(sys.roomId) : null, manned = !!hand && hand.isPlayer === ship.isPlayer && !hand.isPrisoner && !hand.isPet, here = B.roomStatus(ship, sys), S = [];
    if (here.includes('fire')) S.push('fire'); if (here.includes('noO2')) S.push('air'); if (manned) S.push('man'); else if (here.includes('crew')) S.push('guest');
    const px = x + ic + 4, R = x + w - 2, ph = o.ph, top = y + (h - ph - 11) / 2, foot = top + 11;
    /* its name — or what the cloak and the hangar have to say instead */
    const L = B.sysLabel(sys, o.guns, ship), own = act && o.click, word = own ? L.text : sys.type === 'weapons' && o.guns.length > 1 ? `GUN ${o.guns.indexOf(sys) + 1}` : SHORT[sys.type] ?? L.text, room = R - px - S.length * 9, ww = Math.min(room, wid(c, word, 9) + (own ? 6 : 0));
    if (own) { const K = { x: px - 1, y: top - 2, w: ww, h: 11 }; c.strokeStyle = rgba(L.col, _pt(K) ? 0.95 : 0.45); c.lineWidth = 1; c.strokeRect(K.x + 0.5, K.y + 0.5, K.w - 1, K.h - 1); B.zones.push({ ...K, sysActivateIndex: i, label: true }); }
    t(c, word, px + (own ? 2 : 0), top + 7.2, { s: 9, c: own ? L.col : broken ? '#ff8a95' : run ? '#c3d0e2' : '#7a8aa0', w: room - (own ? 4 : 0) });
    let q = px + ww + 7;
    S.forEach(k => {
      if (k === 'man' || k === 'guest') { c.fillStyle = k === 'man' ? '#6cc4ff' : '#5a7088'; c.beginPath(); c.arc(q, top + 2, 2.1, 0, 7); c.fill(); c.beginPath(); c.roundRect(q - 3, top + 4.4, 6, 3.8, 1.8); c.fill(); }
      else if (Math.sin(now() * 9) > -0.4) Renderer.drawStatIcon(c, k === 'fire' ? 'fire' : 'air', q - 4.5, top - 0.6, 9, k === 'fire' ? '#ff7c20' : '#ff5566');
      q += 9;
    });
    /* its power, from the left */
    const n = Math.max(1, sys.maxPower), g = SLIM.g, pw = Math.min(o.pw, (R - px - g * (n - 1)) / n), alloc = Math.min(sys.power, sys.workingLevels), core = sys.reactorDraw(alloc), his = sys.ionDamage <= 0 && sys.effectivePower() > core;
    for (let p = 0; p < n; p++) {
      const X = px + p * (pw + g), bad = p >= n - sys.damagedLevels, lit = !bad && p < core, cyb = !bad && his && p === core, ion = sys.ionDamage > 0 && !bad && p < alloc && p >= alloc - sys.ionDamage;
      pip(c, X, foot, pw, ph, bad ? '#8a1624' : ion ? '#4db8ff' : cyb ? '#4dffd8' : lit ? (ship.isPlayer ? '#ffb52e' : '#ff9a4a') : 'rgba(18,25,40,0.95)', lit || cyb || ion, bad ? '#ff5566' : 'rgba(150,172,205,0.38)');
      if (bad && p === n - sys.damagedLevels) Renderer.repairFill?.(c, X, foot, pw, ph, sys.repairProgress);
      if (!bad && p === n - sys.damagedLevels - 1) Renderer.sabotageFill?.(c, X, foot, pw, ph, Renderer.sabotageOf?.(ship, sys));
      if (o.click && !bad) B.zones.push({ x: X - 1, y: foot - 1, w: pw + g, h: ph + 3, sysIndex: i, pip: p });
    }
  }
  /** How big a module's line is on her console: the sign, a bar of power and the gap after it (update410: „ikonki na panelu sterowania, paski i moduły mniejsze, bardziej sexy"). */
  const SLIM = { ic: 18, pw: 9.5, ph: 4.6, g: 1.8 };
  /** One bar of power: slim, a little leaning, alight when it is on. */
  function pip(c, x, y, w, h, fill, on, edge) {
    const k = Math.min(1.8, h * 0.4), path = (q = 0) => { c.beginPath(); c.moveTo(x + k + q, y + q); c.lineTo(x + w - q, y + q); c.lineTo(x + w - k - q, y + h - q); c.lineTo(x + q, y + h - q); c.closePath(); };
    if (on) { c.save(); c.globalAlpha *= 0.28; c.fillStyle = fill; c.beginPath(); c.roundRect(x - 1, y - 1.2, w + 2, h + 2.4, 2); c.fill(); c.restore(); } path(); c.fillStyle = fill; c.fill();
    if (on) { c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(x + k, y, w - k, 1); } else { path(0.4); c.strokeStyle = edge; c.lineWidth = 0.8; c.stroke(); }
  }
  /** How far a gun is charged: five small squares, filling one after another, all green when it may fire (update411; on the turret itself: Iso's gauge). */
  function gunPips(c, x, y, f, armed, tt, col = '#ffb52e', s = 7, h = 5, g = 2.2) {
    for (let i = 0; i < 5; i++) { const k = armed ? 1 : c01((f ?? 0) * 5 - i), X = x + i * (s + g); c.fillStyle = 'rgba(4,7,13,0.9)'; c.fillRect(X - 0.6, y - 0.6, s + 1.2, h + 1.2); c.fillStyle = 'rgba(120,140,170,0.26)'; c.fillRect(X, y, s, h); if (k <= 0) continue; c.save(); c.globalAlpha *= armed ? 0.82 + 0.18 * Math.sin(tt * 6) : k >= 1 ? 1 : 0.7; c.fillStyle = armed ? '#2dffa0' : col; c.fillRect(X, y, s * k, h); c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(X, y, s * k, 1); c.restore(); }
    return 5 * (s + g) - g;
  }
  /** How the lines stand: so many across, so many down. */
  const table = (n, rows) => { const across = Math.max(1, Math.ceil(n / rows)); return { across, down: Math.ceil(n / across) }; };
  function _core(c, ship, x, y, w, col) {
    /* one more line of the table, its sign and its bars the size of every module's (update410, jj 1.01: „reaktor, ikona i paski taka sama wielkość co reszta modułów") */
    const r = ship.reactor, off = !!r.offline, P = Renderer.reactorPips(ship), n = P.length, rated = r.ratedPower ?? r.totalPower, ic = SLIM.ic, s = { x, y, w: ic, h: ic };
    if (_pt(s)) { c.fillStyle = 'rgba(255,255,255,0.22)'; c.beginPath(); c.roundRect(s.x - 1, s.y - 1, ic + 2, ic + 2, 4); c.fill(); }
    if (typeof drawModuleSign === 'function') drawModuleSign(c, 'reactor', s.x, s.y, ic, ic, !off);
    B.zones.push({ ...s, reactorToggle: true });
    const num = off ? 'SCRAM' : `${ship.availablePower()}/${rated}`, pen = r.penalty ?? 0, bx = x + ic + 4, bw = w - ic - 4, g = SLIM.g, rows = Math.ceil(n / Math.max(8, Math.floor((bw + g) / (SLIM.pw + g)))), per = Math.ceil(n / rows), pw = Math.min(SLIM.pw, (bw - (per - 1) * g) / per), ph = rows > 1 ? 3.6 : SLIM.ph, top = y + (ic - SLIM.ph - 11) / 2, foot = top + 11 - (rows > 1 ? 1 : 0);
    t(c, 'REACTOR', bx, top + 7.2, { s: 9, c: off ? '#ff8a95' : '#c3d0e2' }); t(c, num, bx + wid(c, 'REACTOR', 9) + 7, top + 7.6, { s: 11, b: true, c: off ? '#ff5566' : '#ffc65c' });
    if (pen > 0) t(c, `−${pen}`, bx + wid(c, 'REACTOR', 9) + 12 + wid(c, num, 11, false, true), top + 7.6, { s: 10, b: true, c: '#d58aff' });        // the nebula's hold on it
    P.forEach((p, i) => {
      const X = bx + (i % per) * (pw + g), Y = foot + Math.floor(i / per) * (ph + 1.4), on = ['free', 'cyborg', 'lift'].includes(p.kind); pip(c, X, Y, pw, ph, p.fill, on, p.kind === 'spent' ? 'rgba(150,172,205,0.35)' : p.edge);
      if (p.repairing) Renderer.repairFill?.(c, X, Y, pw, ph, r.sys?.repairProgress);
    });
    return { x: bx, y: foot, w: per * (pw + g) - g, h: ph * rows + 1.4 * (rows - 1), n };
  }
  /** A number with its name over it and the module behind it as a small icon (red when hurt, grey when off). */
  function _stat(c, ship, x, y, w, h, type, lab, v, vc, col) {
    cell(c, x, y, w, h, col);
    const lw = wid(c, lab, 8.5), all = lw + 11, X = x + (w - all) / 2;
    if (type && ship) Renderer.drawSystemIcon(c, type, X + 4, y + 7.5, 10, Renderer.statIconCol(ship, type), 1, true);
    t(c, lab, X + 11, y + 10.5, { s: 8.5, c: '#a9b8cc', sh: 0 });
    t(c, v, x + w / 2, y + h - 3.5, { s: 13, b: true, a: 'center', c: vc, w: w - 6 });
  }
  function gauge(c, cx, cy, r, f, col, val, lab, labCol) {
    c.save(); c.lineCap = 'butt'; const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
    c.fillStyle = 'rgba(2,4,10,0.7)'; c.beginPath(); c.arc(cx, cy, r + 3, 0, 7); c.fill();
    c.lineWidth = 4.5; c.strokeStyle = 'rgba(120,140,170,0.22)'; c.beginPath(); c.arc(cx, cy, r, a0, a1); c.stroke();
    c.shadowColor = col; c.shadowBlur = 6; c.strokeStyle = col; c.beginPath(); c.arc(cx, cy, r, a0, a0 + (a1 - a0) * Math.max(0.02, c01(f))); c.stroke(); c.restore();
    t(c, val, cx, cy + 4.5, { s: 12.5, b: true, a: 'center', w: r * 1.75 }); t(c, lab, cx, cy + r + 6, { s: 9.5, b: lab.length > 3, c: labCol ?? col, a: 'center' });
  }
  /** The TANK lever: up, and the canisters in the hold go into that tank. */
  function _lever(c, x, y, isOn, kind) {
    const W = 7, H = 27, col = kind === 'air' ? '#8fd4ff' : '#ff8a95', tt = now(), z = { x: x - 4, y: y - 5, w: W + 8, h: H + 11 }, hot = _pt(z);
    c.fillStyle = '#04060b'; c.beginPath(); c.roundRect(x, y, W, H, 3); c.fill(); c.strokeStyle = hot ? '#ffffff' : rgba(col, isOn ? 0.9 : 0.45); c.lineWidth = 1; c.stroke();
    if (isOn) for (let k = 0; k < 3; k++) { const ph = (tt * 1.4 + k / 3) % 1, ay = y + H - 4 - ph * (H - 12); c.fillStyle = rgba(col, 0.8 * (1 - ph)); c.beginPath(); c.moveTo(x + W / 2, ay - 2); c.lineTo(x + W - 1.5, ay + 1); c.lineTo(x + 1.5, ay + 1); c.fill(); }
    const ky = isOn ? y + 1.5 : y + H - 9.5; c.fillStyle = isOn ? col : '#93a0b6'; c.beginPath(); c.roundRect(x - 1.5, ky, W + 3, 8, 2); c.fill(); c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(x + 0.5, ky + 3.4, W - 1, 1.2);
    B.zones.push({ ...z, tankFeed: kind });
    return z;
  }
  const ALARMS = [['fire', 'FIRE'], ['breach', 'BREACH'], ['board', 'BOARDED'], ['lowO2', 'LOW O₂'], ['hull', 'HULL LOW'], ['zero', 'ZERO-G'], ['hot', 'CORE HOT'], ['burn', 'THEY RUN'], ['pests', 'PESTS']];
  function console_(c, ship, systems, foe) {
    const Hs = houseOf(ship), col = Hs.col, n = systems.length, G = table(n, 4), cw = G.across > 1 ? CON.line : 112;
    const LW = Math.max(158, G.across * cw + 22), W = LW + CON.right, h = CON.h, x = CON.x, y = conTop(), tt = now();
    panel(c, x, y, W, h, col, { title: Hs.name });
    const guns = systems.filter(s => s.type === 'weapons'), x0 = x + 11 + Math.round((LW - 22 - G.across * cw) / 2), lh = Math.min(30, 106 / G.down), y0 = y + 12 + (106 - lh * G.down) / 2;
    systems.forEach((s, i) => line(c, ship, s, x0 + (i % G.across) * cw, y0 + Math.floor(i / G.across) * lh, cw, lh, { ...SLIM, click: true, guns }));
    const bar = _core(c, ship, x0, y + h - 30, x + LW - 8 - x0, col);
    c.fillStyle = rgba(col, 0.45); c.fillRect(x + LW + 2, y + 14, 1, h - 28);
    /* the hull */
    const X = x + LW + 14, R = x + W - 14, hf = ship.hull / Math.max(1, ship.hullMax), low = hf <= 0.3, nt = `${ship.hull}/${ship.hullMax}`, nw = wid(c, nt, 15, false, true);
    UIKit.icon(c, 'hull', X + 7, y + 20, 17, low ? '#ff8a95' : '#cfd9e8');
    if (low) { c.save(); c.globalAlpha = 0.75 + 0.25 * Math.sin(tt * 8); }
    pips(c, X + 20, y + 14.5, R - X - 20 - nw - 8, 11, hf, Math.min(30, Math.max(1, ship.hullMax)), low ? '#ff2d44' : hpc(hf));
    t(c, nt, R, y + 25.5, { s: 15, b: true, a: 'right', c: low ? '#ff5566' : hpc(hf) });
    if (low) c.restore();
    /* four numbers */
    const Q = ShipConsole.readings(ship, foe), o2 = Q.o2, w4 = (R - X + 4) / 4, cy = y + 33, ch = 26;
    _stat(c, ship, X, cy, w4 - 4, ch, 'piloting', 'EVADE', `${Math.round(ship.evasion * 100)}%`, '#22f08e', col);
    _stat(c, ship, X + w4, cy, w4 - 4, ch, 'oxygen', 'O₂', `${Math.round(o2 * 100)}%`, o2 < 0.25 ? '#ff2d44' : o2 < 0.6 ? '#ffd700' : '#8fd4ff', col);
    _shieldStat(c, ship, X + 2 * w4, cy, w4 - 4, ch, col);
    const vc = Q.inChase ? (Q.v >= Q.vFoe ? '#22f08e' : '#ff5566') : '#ffd27a';
    _stat(c, ship, X + 3 * w4, cy, w4 - 4, ch, 'engines', 'SPEED', Q.inChase ? `${Math.round(Q.v)} ${Q.v >= Q.vFoe ? '▲' : '▼'} ${Math.round(Q.vFoe)}` : Math.round(Q.v), vc, col);
    /* the tanks and the core */
    const gy = y + 88, gx = [X + 21, X + 78, X + 135], blink = Math.sin(tt * 13) > -0.2, feeds = {};
    ['air', 'he2'].forEach((k, i) => {
      const q = Q[k], base = k === 'air' ? '#5fc8ff' : '#ff6a78', kc = q.leak ? (blink ? '#ff3a4a' : '#8a2a32') : q.low ? '#ffb020' : base;
      gauge(c, gx[i], gy, 18.5, q.cap > 0 ? q.f : 0, kc, q.cap > 0 ? q.litres : '—', q.leak ? 'LEAK' : q.low ? 'LOW' : k === 'air' ? 'AIR' : 'He2', kc);
      if (q.cap > 0 && ship.isPlayer) feeds[k] = _lever(c, gx[i] + 25, gy - 16, !!ship.tankFeed?.[k], k);
    });
    const hc = Q.hot === 'flash' ? (blink ? '#ff4a2a' : '#8a3010') : Q.hot ? '#ff7a20' : '#ffb52e';
    gauge(c, gx[2], gy, 18.5, Q.heat / 100, hc, `${Q.celsius}°`, Q.hot ? 'HOT' : 'CORE', hc);
    /* the screen: the orders, the yard's own piece, a page a module */
    const mx = X + 164, my = y + 63, mw = R - mx;
    const M = _screen(c, ship, mx, my, mw, 74, Q, col, !!foe);
    ShipConsole.setMfd(M, feeds);
    /* only the alarms that ring; none: it says so, and whether she has gravity */
    const W2 = { ...Q.warn, zero: !ship.gravityActive, hot: Q.hot === 'flash', burn: !!Q.burn && !!foe }, AL = ALARMS.filter(([k]) => W2[k]), ay = y + h - 15;
    let ax = X, shown = 0;
    for (const [, s] of AL) {
      const q = wid(c, s, 10, false, true) + 23;
      if (ax + q > mx - 6) break;
      c.fillStyle = Math.sin(tt * 7) > -0.3 ? 'rgba(140,16,30,0.94)' : 'rgba(74,10,18,0.94)'; c.beginPath(); c.roundRect(ax, ay - 9, q, 15, 3); c.fill(); c.strokeStyle = 'rgba(255,110,125,0.8)'; c.lineWidth = 1; c.stroke();
      UIKit.icon(c, 'warning', ax + 9, ay - 1.5, 11, '#ffd0d5'); t(c, s, ax + 17, ay + 2, { s: 10, b: true, c: '#ffe3e6', sh: 0 }); ax += q + 4; shown++;
    }
    if (AL.length > shown) t(c, `+${AL.length - shown}`, ax + 1, ay + 2, { s: 10, b: true, c: '#ff9aa4' });
    if (!AL.length) { c.fillStyle = '#22f08e'; c.beginPath(); c.arc(X + 5, ay - 2, 3, 0, 7); c.fill(); t(c, 'ALL QUIET · GRAVITY ON', X + 13, ay + 2, { s: 10, c: '#93a6bf', w: mx - X - 18 }); }
    if ((ship._overheatFlashT ?? 0) > 0) t(c, 'REACTOR OVERHEAT', x + 12, y - 5, { s: 12, b: true, c: `rgba(255,70,90,${0.6 + 0.4 * Math.sin(tt * 14)})` });
    _con = { x, y, w: W, h, tab: TAB, right: X, mfd: M, core: bar, alarms: AL.map(a => a[1]), cw, columns: { x: x0, n, ...G }, readings: Q };
    return _con;
  }
  function _shieldStat(c, ship, x, y, w, h, col) {
    const ss = ship.getSystem('shields'), max = ship.shieldMax ?? 0, up = ship.shieldBars ?? 0, dead = !ss || ss.effectivePower() <= 0, full = max > 0 && up >= max, p = ss ? c01(ss.shieldChargeProgress ?? 0) : 0;
    _stat(c, ship, x, y, w, h, 'shields', 'SHIELD', !ss ? '—' : dead && up <= 0 ? 'OFF' : `${up}/${max}`, !ss || dead ? '#7a8aa0' : up > 0 ? '#5fb0ff' : '#ff8a95', col);
    if (max > 0 && !dead && !full) { c.fillStyle = 'rgba(16,40,70,0.95)'; c.fillRect(x + 3, y + h - 3, w - 6, 2); c.fillStyle = '#4db8ff'; c.fillRect(x + 3, y + h - 3, (w - 6) * p, 2); }      // the next layer on its way
  }
  /** The console's screen (the MFD of update223): ◀ its page ▶, and the page. */
  const HEAD = 12, KEYS = { h: 14, pitch: 15.4 };
  function _screen(c, ship, x, y, w, h, R, col, inFight) {
    const page = ShipConsole.mfdPage(ship), P = ShipConsole.mfdPages(ship), i = P.indexOf(page), Y = ShipConsole.yard(ship);
    const left = { x: x, y, w: 15, h: HEAD }, right = { x: x + w - 15, y, w: 15, h: HEAD }, body = { x, y: y + HEAD + 1, w, h: h - HEAD - 1 };
    let title = 'ORDERS', tcol = mix(col, '#ffffff', 0.45);
    if (page === 'orders') {
      const cap = (typeof Game !== 'undefined' && Game.hasCommander) ? Game.hasCommander() : true, crew = !cap && !!Game.ordersOpen?.();
      title = cap ? 'ORDERS · 1 KN' : crew ? 'NO CAPTAIN' : 'NO CAPTAIN'; if (!cap) tcol = '#ffb020';
    } else {
      c.fillStyle = 'rgba(2,4,10,0.75)'; c.fillRect(body.x, body.y, body.w, body.h);
      c.save(); c.beginPath(); c.rect(body.x, body.y, body.w, body.h); c.clip();
      const sys = page.startsWith('sys:') ? ShipConsole.mfdSys(ship, page) : null, q = sys ? _sysPage(c, ship, sys, body) : ShipConsole.drawPage(c, ship, page, body, now(), R, Y); c.restore();
      title = q.right ? `${q.title} · ${q.right}` : q.title; tcol = q.col;
      c.strokeStyle = rgba(col, 0.45); c.lineWidth = 1; c.strokeRect(body.x + 0.5, body.y + 0.5, body.w - 1, body.h - 1);
    }
    [[left, '◀'], [right, '▶']].forEach(([r, s]) => { const hot = _pt(r); c.fillStyle = hot ? rgba(col, 0.45) : rgba(col, 0.16); c.beginPath(); c.roundRect(r.x, r.y - 1, r.w, r.h, 2); c.fill(); t(c, s, r.x + r.w / 2, r.y + 8.5, { s: 9, a: 'center', c: hot ? '#ffffff' : mix(col, '#ffffff', 0.35), sh: 0 }); });
    t(c, title, x + w / 2, y + 8.5, { s: 9, b: true, a: 'center', c: tcol, w: w - 34, sh: 0 });
    B.zones.push({ ...left, y: y - 2, h: HEAD + 2, mfdStep: -1 }, { ...right, y: y - 2, h: HEAD + 2, mfdStep: 1 });
    const M = { page, pages: P.slice(), title, body, left, right, x, y, w, h, kit: true };
    _rects = page === 'orders' ? _orderRects(body) : {};
    if (page === 'orders') _orders(c, ship, inFight);
    return M;
  }
  /** A module's page, in letters that read: how it is, its levels, its power, the hand at it and what he is worth there. */
  function _sysPage(c, ship, sys, b) {
    const dmg = sys.damagedLevels ?? 0, dead = sys.workingLevels <= 0, run = sys.effectivePower() > 0, st = dead ? 'BROKEN' : sys.ionDamage > 0 ? 'IONISED' : !run ? 'OFF' : dmg > 0 ? 'DAMAGED' : 'ONLINE';
    const sc = dead || dmg > 0 ? '#ff5566' : sys.ionDamage > 0 ? '#4db8ff' : run ? '#22f08e' : '#93a0b6', x = b.x + 6, R = b.x + b.w - 6, a = Math.min(sys.power ?? 0, sys.workingLevels ?? 0);
    t(c, st, x, b.y + 13, { s: 11, b: true, c: sc }); t(c, `LVL ${sys.maxPower}`, R, b.y + 13, { s: 10.5, a: 'right', c: '#c3d0e2' });
    const n = Math.max(1, sys.maxPower), w = Math.min(16, (R - x - 30 - (n - 1) * 2) / n);
    for (let i = 0; i < n; i++) {
      const X = x + i * (w + 2), bad = i >= n - dmg; c.fillStyle = bad ? '#8a1624' : i < a ? '#ffb52e' : 'rgba(18,25,40,0.95)'; c.fillRect(X, b.y + 20, w, 8);
      if (bad || i >= a) { c.strokeStyle = bad ? '#ff5566' : 'rgba(150,172,205,0.35)'; c.lineWidth = 1; c.strokeRect(X + 0.5, b.y + 20.5, w - 1, 7); }
    }
    t(c, `${a}/${sys.maxPower}`, R, b.y + 28, { s: 11, b: true, a: 'right', c: '#ffc65c' });
    const hand = sys.roomId && ship.consoleOperator ? ship.consoleOperator(sys.roomId) : null, ours = !!hand && hand.isPlayer === ship.isPlayer && !hand.isPrisoner && !hand.isPet;
    let sk = null; if (ours) { try { const v = hand.getSkillLevel?.(sys.type); if (Number.isFinite(v)) sk = v; } catch (e) { /* no such skill */ } }
    c.fillStyle = ours ? '#6cc4ff' : '#5a7088'; c.beginPath(); c.arc(x + 3.5, b.y + 37, 2.6, 0, 7); c.fill(); c.beginPath(); c.roundRect(x, b.y + 40, 7.2, 4.6, 2); c.fill();
    t(c, ours ? hand.name : 'NOBODY AT IT', x + 12, b.y + 43.5, { s: 10.5, c: ours ? '#dcecff' : '#93a0b6', w: R - x - 12 });
    t(c, !ours ? 'no bonus of a hand' : sk > 0 ? `his skill ${sk} counts` : 'mans it, no skill yet', x, b.y + 56, { s: 9, c: '#8fa0b8', w: R - x });
    return { title: String(sys.label ?? sys.type).toUpperCase(), right: null, col: ShipConsole.modColor(sys.type) };
  }
  function _orderRects(b) {
    const g = 4, bw = (b.w - g) / 2, xa = b.x, xb = b.x + bw + g, row = (r) => b.y + r * KEYS.pitch, k = (x, r, w = bw) => ({ x, y: row(r), w, h: KEYS.h });
    return { crewSave: k(xa, 0), crewReturn: k(xb, 0), doorsOpen: k(xa, 1), doorsClose: k(xb, 1), board: k(xa, 2), recall: k(xb, 2), retreat: k(xa, 3, b.w), inMFD: true };
  }
  const NOWHERE = { x: -9999, y: -9999, w: 0, h: 0 };
  /** Where the commander's keys are (NOWHERE on another page of the screen): the renderer's `orderRects`. */
  function orderRects() {
    if (_rects.retreat) return _rects;
    return { crewSave: NOWHERE, crewReturn: NOWHERE, doorsOpen: NOWHERE, doorsClose: NOWHERE, board: NOWHERE, recall: NOWHERE, retreat: NOWHERE, inMFD: true };
  }
  function _key(c, r, s, col, live, o = {}) {
    UIKit.button(c, r.x, r.y, r.w, r.h, s, { accent: col, size: o.s ?? 9, state: live ? (_pt(r) ? 'hover' : 'normal') : 'disabled' });
  }
  function _orders(c, ship, inFight) {
    const R = _rects, has = (typeof Game !== 'undefined' && Game.hasCommander) ? (Game.ordersOpen ? Game.ordersOpen() : Game.hasCommander()) : true;
    const crewWord = has && typeof Game !== 'undefined' && Game.hasCommander && !Game.hasCommander(), open = (key) => has && (!crewWord || !Game.ordersOpen || Game.ordersOpen(key));
    const cap = (typeof Commander !== 'undefined' && Commander.active) ? Commander.active() : null, pays = (key) => !cap || Commander.knowledge(cap) >= Commander.orderCost(key), CM = typeof CombatManager !== 'undefined' ? CombatManager : null;
    _key(c, R.crewSave, 'SAVE POS', '#4db8ff', open('save') && pays('save')); _key(c, R.crewReturn, 'RETURN', '#22f08e', open('return') && pays('return'));
    _key(c, R.doorsOpen, 'OPEN', '#22f08e', open('doorsOpen') && pays('doorsOpen')); _key(c, R.doorsClose, 'CLOSE', '#ff5566', open('doorsClose') && pays('doorsClose'));
    B.zones.push({ ...R.crewSave, crewSave: true }, { ...R.crewReturn, crewReturn: true }, { ...R.doorsOpen, doorsOpen: true }, { ...R.doorsClose, doorsClose: true });
    const sel = (typeof UI !== 'undefined' && UI.getSelectedCrewAll) ? UI.getSelectedCrewAll().filter(q => q.alive).length : 0;
    _key(c, R.board, sel ? `BOARD ${Math.min(sel, 3)}` : 'BOARD', '#ff5566', open('board') && inFight && pays('board')); _key(c, R.recall, 'RECALL', '#4db8ff', open('recall') && inFight && pays('recall'));
    const E = CM?.enemyShip;
    if (inFight && CM?.tractorLocked?.()) _key(c, R.retreat, 'TRACTOR LOCK', '#5fe8ff', true, { s: 9.5 });
    else if (inFight && E?.isDerelict) _key(c, R.retreat, 'CAST OFF [R]', '#ff9d3a', true, { s: 9.5 });
    else if (inFight && E?._scuttleReady && !E.destroyed) {
      const left = E._scuttleT;
      if (left != null) { c.save(); c.globalAlpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(now() * 11)); c.fillStyle = '#ff2d44'; c.fillRect(R.retreat.x - 2, R.retreat.y - 2, R.retreat.w + 4, R.retreat.h + 4); c.restore(); }
      _key(c, R.retreat, left != null ? `SELF-DESTRUCT · ${Math.max(0, Math.ceil(left))}` : 'SELF-DESTRUCT [R]', '#ff2d44', left == null, { s: 9.5 });
    } else _key(c, R.retreat, 'RETREAT [R]', '#ff9d3a', has && inFight, { s: 9.5 });
  }

  /* ══ THEIRS ══ */
  const FOE = { y: 16, h: 72, foot: 23 };
  let _foe = null;
  function foe(c, state, e) {
    const Hs = houseOf(e), col = Hs.col, systems = e.systems.filter(s => s.maxPower > 0 && s.type !== 'reactor'), n = systems.length, G = table(n, 3), cw = Math.max(70, Math.floor(208 / G.across)), lh = 22;
    const cap = !!(typeof Commander !== 'undefined' && Commander.enemy && Commander.enemy()) && !e.isDerelict, arm = e.armor ?? 0, extra = cap || arm > 0 ? FOE.foot : 0;
    const w = Math.max(232, G.across * cw + 24), h = FOE.h + G.down * lh + extra, x = 1280 - w - 12, y = FOE.y;
    panel(c, x, y, w, h, col, { title: Hs.name });
    const X = x + 14, R = x + w - 14, hf = e.hull / Math.max(1, e.hullMax), nt = `${e.hull}/${e.hullMax}`, nw = wid(c, nt, 14, false, true);
    UIKit.icon(c, 'hull', X + 6, y + 21, 15, '#ffb9a0'); pips(c, X + 18, y + 16, R - X - 18 - nw - 8, 10, hf, Math.min(26, Math.max(1, e.hullMax)), hf <= 0.3 ? '#ff2d44' : '#ff7a3c'); t(c, nt, R, y + 26, { s: 14, b: true, a: 'right', c: hf <= 0.3 ? '#ff5566' : '#ff9a6a' });
    const Q = ShipConsole.readings(e, null), w4 = (R - X + 4) / 4, cy = y + 32, ch = 26, o2 = Q.o2;
    _stat(c, e, X, cy, w4 - 4, ch, 'piloting', 'EVADE', `${Math.round(e.evasion * 100)}%`, '#ff9a6a', col);
    _stat(c, e, X + w4, cy, w4 - 4, ch, 'oxygen', 'O₂', `${Math.round(o2 * 100)}%`, o2 < 0.25 ? '#ff2d44' : o2 < 0.6 ? '#ffd700' : '#8fd4ff', col);
    _shieldStat(c, e, X + 2 * w4, cy, w4 - 4, ch, col);
    const run = typeof CombatManager !== 'undefined' ? CombatManager.chase : null, v = run?.on ? run.vEnemy : Q.v;
    _stat(c, e, X + 3 * w4, cy, w4 - 4, ch, 'engines', e.gravityActive === false ? '0-G' : 'SPEED', Math.round(v), e.gravityActive === false ? '#ff9a4d' : '#ffd27a', col);
    const guns = systems.filter(s => s.type === 'weapons'), x0 = x + (w - G.across * cw) / 2;
    systems.forEach((s, i) => line(c, e, s, x0 + (i % G.across) * cw, y + 63 + Math.floor(i / G.across) * lh, cw, lh, { ...SLIM, ic: 17, pw: 8.5, click: false, guns }));
    if (extra) {
      const fy = y + FOE.h + G.down * lh - 5; c.fillStyle = rgba(col, 0.4); c.fillRect(X, fy, R - X, 1);
      if (cap) {                                                  // his house's sign and his level, no box round them
        const F = Commander.enemy(), crime = Commander.isSyndicate?.(F) || Commander.isSyndicate?.(e);
        if (crime) Commander.skull(c, X + 7, fy + 12, 16); else Renderer.drawCorpGlyph(c, F, X, fy + 5, 14);
        t(c, `${crime ? 'SYNDICATE' : String((typeof CORP_DEFS !== 'undefined' && CORP_DEFS[F.race]?.label) || F.race || '?')} L${F.level}`, X + 19, fy + 16.5, { s: 12, b: true, c: '#ffb0b6', w: arm > 0 ? 96 : 150 });
        Renderer.drawRankInsignia(c, F.level ?? 1, arm > 0 ? X + 118 : R - 22, fy + 7, 11);
      }
      if (arm > 0) t(c, `ARMOUR −${arm}`, R, fy + 16.5, { s: 11.5, b: true, a: 'right', c: '#c8d8f0' });
    }
    _foe = { x, y, w, h, tab: TAB };
    return _foe;
  }

  /* ══ WHAT THE CHAPTER ASKS ══ */
  function _wrap(c, s, w, z) { c.font = `${z}px ${DAT}`; const out = []; let l = ''; for (const q of String(s).split(' ')) { const n = l ? l + ' ' + q : q; if ((c.measureText?.(n)?.width ?? n.length * 6) > w && l) { out.push(l); l = q; } else l = n; } if (l) out.push(l); return out; }
  function objectives(c, ch, list, kick) {
    const col = _ours, w = 292, x = 1280 - w - 12, y = 100, rows = list.map(q => ({ q, L: _wrap(c, q.text, w - 62, 13) })), h = 64 + rows.reduce((s, r) => s + r.L.length * 17 + 9, 0);
    panel(c, x, y, w, h, col, { title: 'OBJECTIVES' });
    const lx = x + 16; t(c, kick ?? '', lx, y + 21, { s: 10.5, c: '#d9b36a' }); t(c, ch.title, lx, y + 41, { s: 17, ttl: true, c: '#f6d88f', w: w - 32 });
    let yy = y + 50; c.fillStyle = rgba(col, 0.5); c.fillRect(lx, yy, w - 32, 1); yy += 9;
    rows.forEach(({ q, L }) => {
      const done = q.done; c.save(); c.fillStyle = done ? '#12573a' : 'rgba(6,9,16,0.9)'; c.beginPath(); c.roundRect(lx, yy, 16, 16, 3); c.fill(); c.strokeStyle = done ? '#22f08e' : '#e9c46a'; c.lineWidth = 1.6; c.stroke();
      if (done) { c.strokeStyle = '#d8ffe9'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(lx + 4, yy + 8); c.lineTo(lx + 7, yy + 11.5); c.lineTo(lx + 12.5, yy + 4.5); c.stroke(); } c.restore();
      L.forEach((l, i) => t(c, l, lx + 26, yy + 13 + i * 17, { s: 13, c: done ? '#8fa0b8' : '#eef3fb' })); yy += L.length * 17 + 9;
    });
    return { x, y, w, h, framed: true, kit: true };
  }

  /** Any other plate of the yard in the finish: the log, a man's file. `lab` false: a small key's setting. True when drawn. */
  function frame(c, x, y, w, h, Y, o = {}) {
    if (!on()) return false;
    const col = _ours, lab = o.label === false ? null : Y.label;
    if (h < 26) { cell(c, x, y, w, h, col, true); return true; }
    panel(c, x, y, w, h, col, { title: lab === 'LOG' ? null : lab, glass: lab === 'LOG' ? 0.78 : 0.93, tight: true });
    return true;
  }

  return { LOOK, gunPips, HC, on, bind, houseOf, capRects, captain, capCard, podKey, ROW, HULL, hullTop, crewTop, crewLayout, crewRow, signsOf, cardX, top, TOP, plateX, huntRects, topRect: () => _top, ink: () => mix(_ours, '#ffffff', 0.5), console: console_, consoleRect: () => _con, conTop, CON, orderRects, foe, FOE, foeRect: () => _foe,
           objectives, frame, panel, ALARMS, TAB, get chart() { return _chart; }, set chart(v) { _chart = !!v; } };
})();

if (typeof window !== 'undefined') window.FlightKit = FlightKit;
if (typeof Renderer !== 'undefined' && Renderer.flightHands) FlightKit.bind(Renderer.flightHands);      // loaded after it: an index.html older than this file (game.js `_ensureModules`)
