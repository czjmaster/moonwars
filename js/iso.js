/* ═════════════════════════════════════════════════════════════════
 * ISO — THE FIGHT IN 3D, ON TRIAL (update397)
 *
 * jj 29.12, with his old pictures of a ship seen from a corner: „mielibyśmy dodatkową powierzchnię, podłogę na statku dla
 * załogantów"; of the scene in view B: „dokładnie tak". One playable fight, Bastet against Bastet, behind a door of its own
 * (index.html?walka3d, OPTIONS → 3D FIGHT); the ordinary game is as it was.
 *
 * NOTHING IN THE RULES KNOWS IT. The ship stays what she is to them: a side view, x along her, y down her decks. The fight's
 * lens (lens.js) already stands between the world and the screen for every hit and every drawing; here it only learns to lean:
 *     screen = O + x·(a, b) + y·(0, d)        one matrix for the whole world, at the depth her people walk at (D0)
 * and what has a depth of its own — a wall, a post, a gun — is moved off that plane by `dep`.
 *
 * THE PICTURES come from her model (tools/blender/iso_scout.py → iso_layers.py → iso_to_game.py), all from one camera, so a
 * layer lies on a layer to the pixel: open, dark, shut, front (what stands nearer than her people), guns, the lift's car, a
 * door's leaf, her shadow, her people (grey, painted here), the Moon (it repeats along her course).
 * ═════════════════════════════════════════════════════════════════ */
'use strict';

const Iso = (() => {
  const DOOR = true;                                                          // the testers' package shuts it (tools/testers/build.js): the trial is jj's
  const trial = DOOR && typeof location !== 'undefined' && /[?&]walka3d\b/i.test(location.search ?? '');
  /* A TRIAL TOUCHES NO SAVE: everything it writes goes to a copy that dies with the page. */
  if (trial && typeof window !== 'undefined') {
    try {
      const real = window.localStorage, M = new Map(); for (let i = 0; i < real.length; i++) M.set(real.key(i), real.getItem(real.key(i)));
      const mem = { getItem: (k) => (M.has(String(k)) ? M.get(String(k)) : null), setItem: (k, v) => { M.set(String(k), String(v)); }, removeItem: (k) => { M.delete(String(k)); }, clear: () => M.clear(), key: (i) => [...M.keys()][i] ?? null, get length() { return M.size; } };
      Object.defineProperty(window, 'localStorage', { value: mem, configurable: true });
    } catch (e) { /* a browser without storage: nothing to keep apart */ }
  }

  /* ── the camera: the same numbers as tools/blender/iso_layers.py ── */
  const RAD = Math.PI / 180, cA = Math.cos(32 * RAD), sA = Math.sin(32 * RAD), cE = Math.cos(24 * RAD), sE = Math.sin(24 * RAD), C12 = Math.cos(12 * RAD);
  const PX = 103.2, FHD = 1.5, K = PX / FHD;                                  // pixels to a metre: on the layers, on the 1280 screen
  const right = (p) => p[0] * cA - p[1] * sA, up = (p) => (p[0] * sA + p[1] * cA) * sE + p[2] * cE;
  const M3 = (px, py, d) => [px * 0.01, d * 0.01, (314 - py) * 0.01 / C12];   // a pixel of her side picture (js/ship.js, HULL_SHAPED) at depth d
  const LAYER = [4.4, 0, 1.55], EYE = [8.7, 1.3, 1.25], OX = 128, OY = 60;     // what the layers and the scene are centred on; her room box in the picture
  const D0 = -12, B0 = -46, B1 = 37, FLOOR = 56, DROP = FLOOR - 50;           // the lane, the open side, the back wall; her deck under a ceiling, and how much lower it lies than in the side view
  const HOME = { x: 100, y: 300 };                                            // where our room box stands in the world
  const at3 = (p) => ({ x: 640 + K * (right(p) - right(EYE)), y: 360 - K * (up(p) - up(EYE)) });
  const S0 = at3(M3(OX, OY, D0)), ux = K * 0.015;
  const MX = { a: ux * cA, b: -ux * sA * sE, d: ux * cE / C12 }; MX.e = S0.x - MX.a * HOME.x; MX.f = S0.y - MX.b * HOME.x - MX.d * HOME.y;
  const DEP = { x: -K * 0.01 * sA, y: -K * 0.01 * cA * sE };                  // one pixel deeper
  const toS = (x, y) => ({ x: MX.a * x + MX.e, y: MX.b * x + MX.d * y + MX.f });
  const toW = (X, Y) => { const x = (X - MX.e) / MX.a; return { x, y: (Y - MX.f - MX.b * x) / MX.d }; };
  /* theirs: 1055 px ahead and 270 px further off than ours, as in the picture he chose */
  const FOE = (() => { const v = [10.55, 2.7, 0], s = toS(HOME.x, HOME.y); return toW(s.x + K * right(v), s.y - K * up(v)); })();

  let _on = trial, _ready = false;
  const HULLS = { scout: 1 };
  const has = (ship) => !!ship && !!HULLS[ship.layoutKey];
  const on = () => _on && _ready;
  /** Where the corner of a hull's room box stands in the world. */
  const station = (isPlayer) => (isPlayer ? { ...HOME } : { ...FOE });

  /* ── the pictures ── */
  const IMG = {}; let META = null;
  const pic = (n) => new Promise((ok) => { const i = new Image(); i.onload = () => { IMG[n] = i; ok(true); }; i.onerror = () => ok(false); i.src = META.sheet[n] ?? `art/iso_${n}.webp`; });
  async function load() {
    if (_ready) return true;
    if (!window.IsoData) await new Promise((ok) => { const e = document.createElement('script'); e.src = 'js/isodata.js'; e.onload = e.onerror = ok; document.head.appendChild(e); });
    META = window.IsoData ?? null; if (!META) { _on = false; return false; }
    const r = await Promise.all(['ground', ...Object.keys(META.at), ...Object.keys(META.sheet)].map(pic));
    _ready = r.every(Boolean); if (!_ready) _on = false; return _ready;
  }

  /* ── drawing on a hull ── */
  const P = (ship, px, py, d = D0) => { const b = ship.roomBounds(), s = toS(b.x, b.y), q = at3(M3(px, py, d)); return { x: q.x - S0.x + s.x, y: q.y - S0.y + s.y }; };
  const pxOf = (ship, x) => OX + (x - ship.roomBounds().x) * 1.5, pyOf = (ship, y) => OY + (y - ship.roomBounds().y) * 1.5;
  /** A layer of hers, `dx`, `dy` further on the screen. */
  function layer(c, ship, n, dx = 0, dy = 0) {
    const i = IMG[n], m = META.at[n]; if (!i) return;
    const b = ship.roomBounds(), s = toS(b.x, b.y), o = at3(LAYER), x = o.x - S0.x + s.x - m.cx / FHD + m.x / FHD, y = o.y - S0.y + s.y - m.cy / FHD + m.y / FHD;
    c.drawImage(i, x + dx, y + dy, m.w / FHD, m.h / FHD);
  }
  /** Things written in the ship's own side view, on the plane at depth `d`. */
  function plane(c, d, fn, dy = 0) { c.save(); c.transform(MX.a, MX.b, 0, MX.d, MX.e + DEP.x * (d - D0), MX.f + DEP.y * (d - D0) + dy * MX.d); try { _straight(c, fn); } finally { c.restore(); } }
  const flat = (c, fn) => (typeof Lens !== 'undefined' && Lens.depth ? Lens.flat(c, fn) : fn());

  /* PICTURES AND WORDS STAND UP. A thing drawn in the world's own pixels leans with her side; a flame, a spark, a number must
     not. While the world is being drawn, drawImage and the words straighten themselves about their own middle. */
  let _depth = 0;
  function _straight(c, fn) {
    if (_depth || !c.getTransform || !c.setTransform || typeof DOMMatrix === 'undefined') return fn();
    _depth = 1; const img = c.drawImage, fT = c.fillText, sT = c.strokeText;
    const stand = (mx, my, go) => {
      const t = c.getTransform(); if (Math.abs(t.c) > 0.02 * Math.abs(t.d) || Math.abs(t.b) < 0.02 * Math.abs(t.a)) return go();
      const X = t.a * mx + t.c * my + t.e, Y = t.b * mx + t.d * my + t.f, k = Math.abs(t.d); c.setTransform(Math.sign(t.a) * k, 0, 0, t.d, X - Math.sign(t.a) * k * mx, Y - t.d * my); try { go(); } finally { c.setTransform(t); }
    };
    c.drawImage = function (i, ...a) { const [x, y, w, h] = a.length >= 8 ? a.slice(4) : a.length >= 4 ? a : [a[0], a[1], i.width, i.height]; stand(x + w / 2, y + h / 2, () => img.call(c, i, ...a)); };
    c.fillText = function (s, x, y, ...r) { stand(x, y, () => fT.call(c, s, x, y, ...r)); };
    c.strokeText = function (s, x, y, ...r) { stand(x, y, () => sT.call(c, s, x, y, ...r)); };
    try { return fn(); } finally { delete c.drawImage; delete c.fillText; delete c.strokeText; _depth = 0; }
  }
  /** The world between Lens.begin and Lens.end: everything stands up for as long as it is drawn. */
  let _undo = null;
  function worldOpen(c) { if (!c.getTransform || _undo) return; let go; _straight(c, () => { go = { i: c.drawImage, f: c.fillText, s: c.strokeText }; }); if (!go || go.i === CanvasRenderingContext2D.prototype.drawImage) return; _undo = c; Object.assign(c, { drawImage: go.i, fillText: go.f, strokeText: go.s }); _depth = 1; }
  function worldShut(c) { if (!_undo) return; delete c.drawImage; delete c.fillText; delete c.strokeText; _undo = null; _depth = 0; }

  /* ── the Moon ── */
  function ground(c, scroll) {
    const i = IMG.ground, G = META.ground; if (!i) return;
    const p = ((scroll * MX.a * FHD) % G.dx + G.dx) % G.dx, y = (-G.dy + p * G.dy / G.dx);
    for (const k of [0, 1]) c.drawImage(i, (k * G.dx - p) / FHD, (y - k * G.dy) / FHD, i.width / FHD, i.height / FHD);
  }

  /* ── fire out of her drives ── */
  function flames(c, ship, t, burning) {
    if (!burning) return;
    const k = 1 + 0.6 * (ship._burnGlow ?? 0); c.save(); c.globalCompositeOperation = 'lighter';
    for (const d of [34, -34]) for (const cy of [102.8, 215.8]) {
      const fl = 0.86 + 0.10 * Math.sin(t * 31 + cy + d) + 0.05 * Math.sin(t * 53 + d * 2), m = P(ship, 24, cy, d), e = P(ship, 24 - 168 * fl * k, cy, d), r = 27 * 0.688, rx = r * sA * 0.98, ry = r * cE;
      for (const [s, l, col] of [[1, 1, ['rgba(70,140,255,0.60)', 'rgba(45,100,255,0.34)']], [0.66, 0.72, ['rgba(190,232,255,0.95)', 'rgba(90,170,255,0.30)']]]) {
        const ex = m.x + (e.x - m.x) * l, ey = m.y + (e.y - m.y) * l, g = c.createLinearGradient(m.x, m.y, ex, ey); g.addColorStop(0, col[0]); g.addColorStop(0.5, col[1]); g.addColorStop(1, 'rgba(30,60,255,0)');
        c.fillStyle = g; c.beginPath(); c.ellipse(m.x, m.y, rx * s, ry * s, 0, -Math.PI / 2, Math.PI / 2); c.moveTo(m.x, m.y - ry * s); c.quadraticCurveTo(m.x + (ex - m.x) * 0.45, m.y - ry * s * 0.82 + (ey - m.y) * 0.45, ex, ey); c.quadraticCurveTo(m.x + (ex - m.x) * 0.45, m.y + ry * s * 0.82 + (ey - m.y) * 0.45, m.x, m.y + ry * s); c.closePath(); c.fill();
      }
    }
    c.restore();
  }

  /* ── her people: the grey sheet painted for each man, once ── */
  const _men = new Map(), HALF = { suit: 150, skin: 158, hair: 175 };         // the greys of the sheet (iso_crew.py: SUITS.sheet, skin, hair) as they come out in the light
  const rgb = (v) => (Array.isArray(v) ? v : (() => { const s = String(v ?? '#8899aa').replace('#', ''), n = parseInt(s.length === 3 ? [...s].map(q => q + q).join('') : s, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; })());
  function sheet(c) {
    const suit = c.suitColor?.() ?? '#4db8ff', F = typeof CrewArt !== 'undefined' && CrewArt.faceOf ? CrewArt.faceOf(CrewArt.seedOf(c), c.race ?? null) : {}, skin = rgb(F.skin ?? [214, 160, 124]), hair = rgb(F.hair ?? [70, 48, 34]), key = `${suit}|${skin}|${hair}`;
    if (_men.has(key)) return _men.get(key);
    const a = IMG.crew, w = a.width, h = a.height, k = document.createElement('canvas'); k.width = w; k.height = h; const g = k.getContext('2d', { willReadFrequently: true });
    g.drawImage(IMG.crew_mask, 0, 0); const m = g.getImageData(0, 0, w, h).data; g.clearRect(0, 0, w, h); g.drawImage(a, 0, 0); const D = g.getImageData(0, 0, w, h), q = D.data, S = rgb(suit);
    for (let i = 0; i < q.length; i += 4) {
      if (!q[i + 3]) continue;
      const s = m[i], f = m[i + 1], r = m[i + 2], n = Math.max(255, s + f + r), z = Math.max(0, 1 - (s + f + r) / 255);
      for (let j = 0; j < 3; j++) { const v = q[i + j]; q[i + j] = Math.min(255, v * z + (v * S[j] / HALF.suit * s + v * skin[j] / HALF.skin * f + v * hair[j] / HALF.hair * r) / n); }
    }
    g.putImageData(D, 0, 0); if (_men.size > 60) _men.clear(); _men.set(key, k); return k;
  }
  const POSE = { walk: 'walk', operate: 'work', repair: 'work', extinguish: 'work', heal: 'idleF', eat: 'idleF', salute: 'idleF', idle: 'idleF', fight: 'fight', shoot: 'shoot', die: 'lie' };
  /** Which picture of the sheet a man is in now. */
  function frame(c, state, t) {
    const L = (c._facing ?? 1) === -1 ? 1 : 0, n = Number(c.id) || 0, p = POSE[state] ?? 'idleF';
    if (p === 'walk') return L * 8 + (((Math.floor((L ? -1 : 1) * c.x / 24 * 8)) % 8) + 8) % 8;
    if (p === 'work') return 16 + Math.floor(t * 5 + n * 1.7) % 4;
    if (p === 'shoot') return 24 + L;
    if (p === 'fight') return 26 + L * 2 + Math.floor(t * 5 + n) % 2;
    if (p === 'lie') return 30 + L;
    return 20 + Math.floor(t * 1.4 + n * 0.37) % 2;
  }
  const FEET = 14, UP = 1.03;                                                 // his feet under c.y in the side view; a unit of it, standing up, on the screen
  function body(g, c, state, x, y, t) {
    const f = frame(c, state, t), W = META.crew.w, H = META.crew.h, s = 1 / FHD / UP; g.save();
    if ((c._facing ?? 1) === -1 && !c.down) { g.translate(x * 2, 0); g.scale(-1, 1); }      // the side view turns him about; here he has a picture for each way
    g.drawImage(sheet(c), (f % META.crew.cols) * W, Math.floor(f / META.crew.cols) * H, W, H, x - W / 2 * s, y + FEET - META.crew.foot * s, W * s, H * s); g.restore();
  }
  let _t0 = 0;
  /** How deep in the room he stands: at his work by the wall's things, idle where there is room, through a door in the lane. */
  function lane(c, i, dt) {
    const k = c._animKey ?? c._animState, still = k !== 'walk' && !c._ridingShaft && !(c._waypoints?.length), want = c._ridingShaft ? -22 : !still ? D0 : c.down ? -20 - (i % 3) * 8 : (k === 'operate' || k === 'repair') ? -7 : k === 'fight' || k === 'shoot' ? D0 : [-24, -34, -14, -29][((Number(c.id) || i) % 4 + 4) % 4];
    if (c._isoD == null) c._isoD = want; const v = want - c._isoD, m = 44 * dt; c._isoD += Math.abs(v) <= m ? v : Math.sign(v) * m; return c._isoD;
  }
  function people(c, ship, t, dt, arms) {
    const L = ship.crew.map((m, i) => m && !(m.isPet && m._ductY != null && !m.dead) ? { m, d: lane(m, i, dt) } : null).filter(Boolean).sort((a, b) => b.d - a.d), realAnim = typeof CrewArt !== 'undefined' ? CrewArt.anim : null;
    for (const { m, d } of L) {
      const s = P(ship, pxOf(ship, m.x), pyOf(ship, m.y + FEET + DROP - 2), d); m._isoAt = { x: s.x, y: s.y, t }; c.save(); c.translate(s.x, s.y); c.scale(UP, UP); c.translate(-m.x, -(m.y + FEET));
      const keep = m.anim, stand = (key) => ({ native: true, hold: false, done: true, draw: (g, x) => (m.isPet || m.isRobot ? keep.draw(g, x, m.y, 32, 32) : body(g, m, key, x, m.y, t)) });
      try { if (!m.isRobot && !m.isPet) { m.anim = stand(m._animKey ?? m._animState ?? 'idle'); m._aimAnim = null; if (realAnim) CrewArt.anim = (key) => stand(key); } m.draw(c); if (arms && typeof CrewArms !== 'undefined' && (m.sidearm || m._shot) && !m.dead) { if (m._shot || m._animKey === 'fight' || m._animKey === 'shoot' || m._aimT > 0) CrewArms.drawHeld(c, m); CrewArms.drawOver(c, m); } }
      finally { m.anim = keep; if (realAnim) CrewArt.anim = realAnim; m._aimAnim = null; c.restore(); }
    }
  }

  /** Is this point of the world on him, as he is drawn? */
  function hits(c, wx, wy, k = 1) { const p = toS(wx, wy), a = c._isoAt, low = c.down || c.dead, dx = (p.x - a.x) / ((low ? 17 : 8.5) * k), dy = (p.y - a.y + (low ? 4 : 14)) / ((low ? 8 : 17) * k); return dx * dx + dy * dy <= 1; }
  const far = (c, wx, wy) => { const p = toS(wx, wy); return Math.hypot(p.x - c._isoAt.x, p.y - c._isoAt.y + 14); };
  /** The line round the man you picked. */
  function outline(ctx, c, col) {
    const a = c._isoAt, t = performance.now() / 1000, f = frame(c, c.down ? 'die' : c._animKey ?? c._animState, t), W = META.crew.w, H = META.crew.h, k = 1 / FHD, sh = sheet(c), key = 'o' + col; if (t - a.t > 0.5) return false;
    let o = sh[key]; if (!o) { o = sh[key] = document.createElement('canvas'); o.width = sh.width; o.height = sh.height; const g = o.getContext('2d'); for (let i = 0; i < 12; i++) g.drawImage(sh, Math.cos(i * Math.PI / 6) * 2, Math.sin(i * Math.PI / 6) * 2); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, o.width, o.height); g.globalCompositeOperation = 'destination-out'; g.drawImage(sh, 0, 0); g.drawImage(sh, 0, 0); }
    flat(ctx, () => { ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 6; ctx.drawImage(o, (f % META.crew.cols) * W, Math.floor(f / META.crew.cols) * H, W, H, a.x - W / 2 * k, a.y - META.crew.foot * k, W * k, H * k); ctx.restore(); }); return true;
  }

  /* ── her rooms ── */
  const lit = (ship, r) => { if (!ship.lightsOn()) return false; const s = r.system; return !s || (s.type === 'reactor' ? s.workingLevels > 0 && !s._offline : !s.isDisabled()); };
  function opening(c, ship, r) {                                              // the hole she is looked into through
    const x0 = pxOf(ship, r.x), x1 = pxOf(ship, r.x + r.w), y0 = pyOf(ship, r.y), y1 = y0 + 106; c.beginPath();
    [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].forEach(([x, y], i) => { const p = P(ship, x, y, B0); i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y); }); c.closePath();
  }
  /** The frame round one of her rooms (the pen is the caller's). False: not in 3D. */
  function frameRoom(c, ship, r, fill = null) { if (!on() || !has(ship) || !r) return false; opening(c, ship, r); c.stroke(); if (fill) { c.fillStyle = fill; c.fill(); } return true; }
  const signs = { on: true };
  function rooms(c, ship) {
    const dark = ship.rooms.filter(r => !lit(ship, r));
    if (dark.length === ship.rooms.length) layer(c, ship, 'dark'); else dark.forEach(r => { c.save(); opening(c, ship, r); c.clip(); layer(c, ship, 'dark'); c.restore(); });
    ship.rooms.forEach(r => {
      const ro = ship.oxygen.getRoom(r.id), air = ro ? (ro.level ?? ro.o2 ?? ro.oxygen ?? 100) : 100, f = air > 1 ? air / 100 : air;
      if (f < 0.7) { c.save(); opening(c, ship, r); c.fillStyle = `rgba(255,40,60,${0.42 * (1 - f / 0.7)})`; c.fill(); c.restore(); }
      if (r._hitFlash > 0) { c.save(); opening(c, ship, r); c.fillStyle = `rgba(255,255,255,${0.6 * r._hitFlash})`; c.fill(); c.strokeStyle = `rgba(255,90,110,${r._hitFlash})`; c.lineWidth = 2; c.stroke(); c.restore(); }
    });
  }
  function marks(c, ship) {
    if (!signs.on) return;
    ship.rooms.forEach(r => {
      const s = r.system; if (!s || typeof drawModuleSign !== 'function') return;
      const p = P(ship, pxOf(ship, r.x) + 15, pyOf(ship, r.y) + 14, B0 - 8), run = lit(ship, r) && (s.type === 'reactor' || (s.power ?? 0) > 0); c.save(); c.shadowColor = 'rgba(0,0,0,0.7)'; c.shadowBlur = 3; drawModuleSign(c, s.type, p.x - 8, p.y - 8, 16, 15, run); c.restore();
      const n = s.level ?? 0, bad = s.damagedLevels ?? 0; if (bad > 0) for (let i = 0; i < n; i++) { c.fillStyle = i < n - bad ? '#22f08e' : '#ff2d44'; c.fillRect(p.x - 8 + i * 17 / n, p.y + 9.5, 17 / n - 1, 3); }
    });
  }
  const COLS = [128, 278, 323, 473, 623, 773], near = (x) => COLS.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
  function doors(c, ship) {
    const base = P(ship, 278, 60, 0);
    ship.doors.forEach(d => {
      const px = near(pxOf(ship, d.x)), deck = d.y - ship.roomBounds().y > 70 ? 1 : 0, y0 = 60 + deck * 105, k = Math.max(0, Math.min(1, d.openness ?? (d.open ? 1 : 0)));
      if (d.isAirlock) {
        const bow = px !== 128, q = bow ? [[-18.4, y0 + 27], [12.4, y0 + 27], [12.4, y0 + 83], [-18.4, y0 + 83]].map(([dd, y]) => P(ship, px - 4, y, dd)) : null;
        if (bow && k > 0.02) { c.save(); c.beginPath(); q.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.closePath(); c.fillStyle = `rgba(3,5,12,${k})`; c.fill(); c.strokeStyle = `rgba(255,60,80,${k})`; c.lineWidth = 1.4; c.stroke(); c.restore(); }
        const m = bow ? P(ship, px - 5, y0 + 16, -3) : P(ship, 133, y0 + 44, B0 - 8); c.fillStyle = 'rgba(6,9,16,0.85)'; c.beginPath(); c.roundRect(m.x - 5, m.y - 4, 10, 8, 2); c.fill(); c.fillStyle = k > 0.5 ? '#ff2d44' : '#22f08e'; c.beginPath(); c.arc(m.x, m.y, 2.2, 0, 7); c.fill(); return;
      }
      if (k < 0.995) {                                                        // the leaf goes up into the wall over the doorway
        const o = P(ship, px, y0, 0), hole = [[-18.4, y0 + 25], [12.4, y0 + 25], [12.4, y0 + 84], [-18.4, y0 + 84]].map(([dd, y]) => P(ship, px, y, dd)); c.save(); c.beginPath(); hole.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y))); c.closePath(); c.lineWidth = 2; c.clip(); layer(c, ship, 'leaf', o.x - base.x, o.y - base.y - k * 59 * 0.688 * cE); c.restore();
      }
      const l = P(ship, px - 5, y0 + 14.5, -3); c.fillStyle = d.hackT > 0 ? '#ffb020' : d.mode === 'closed' ? '#ff2d44' : '#22f08e'; c.beginPath(); c.ellipse(l.x, l.y, 2.4, 1.5, 0, 0, 7); c.fill();
    });
  }
  /** THE HATCH in the upper deck, where the lift goes through it: open while the car is on its way, shut under whoever walks over it. */
  function hatch(ship, dt) {
    const s = ship.elevators?.shafts?.[0]; if (!s) return 0; if (Math.abs(s._cabinY - (ship._isoCar ?? s._cabinY)) > 0.01) ship._isoGo = 0.35; else ship._isoGo = Math.max(0, (ship._isoGo ?? 0) - dt); ship._isoCar = s._cabinY;
    const v = (ship._isoGo > 0 ? 1 : 0) - (ship._isoHatch ?? 0), m = dt * 5; ship._isoHatch = (ship._isoHatch ?? 0) + (Math.abs(v) <= m ? v : Math.sign(v) * m); return ship._isoHatch;
  }
  function lift(c, ship) {
    const base = P(ship, 300, 249, 0); (ship.elevators?.shafts ?? []).forEach(s => {
      const o = P(ship, pxOf(ship, s.x), pyOf(ship, s._cabinY + FEET + DROP - 2), 0), z = P(ship, pxOf(ship, s.x), 249, 0); c.save(); if (!s.powered) c.globalAlpha = 0.6; layer(c, ship, 'car', o.x - z.x, o.y - z.y); c.restore();
    });
  }
  const SOCK = [398, 548, 698];
  /** Her guns where her sockets are, their muzzles where the barrels end: the side view's own list, for the shots (ship.js). */
  function mounts(ship, list) {
    const b = ship.roomBounds(); return list.map((m, i) => {
      const cx = SOCK[SOCK.length - 1 - (i % 3)], dir = m.dir, q = P(ship, cx + dir * 78, 1, 0), w = toW(q.x, q.y), o = toW(P(ship, cx, 10, 0).x, P(ship, cx, 10, 0).y);
      return { ...m, iso: cx, x: o.x - 22, y: o.y - 9, w: 44, h: 18, muzzleX: w.x, muzzleY: w.y, muzzles: [w, w], bx: b.x };
    });
  }
  function guns(c, ship, t) {
    const o = P(ship, 698, 0, 0); ship.weaponMounts().forEach(m => {
      const p = P(ship, m.iso, 0, 0), w = m.weapon; w._isoShot = w._isoShot ?? 0; const was = w._isoCh ?? 0, ch = w.armed ? 1 : Math.max(0, Math.min(1, w.charge > 1 ? w.charge / (w.chargeSeconds?.() ?? w.def.chargeTime ?? 1) : w.charge ?? 0)); if (was > 0.9 && ch < 0.3) w._isoShot = t; w._isoCh = ch;
      const kick = Math.max(0, 1 - (t - w._isoShot) / 0.28), a = P(ship, m.iso - m.dir * 7 * kick, 0, 0); layer(c, ship, m.dir > 0 ? 'gun' : 'gunback', a.x - o.x, a.y - o.y);
      const q = P(ship, m.iso, -24, 0), W = 30; c.fillStyle = 'rgba(5,8,14,0.8)'; c.fillRect(q.x - W / 2 - 1, q.y - 1, W + 2, 5); c.fillStyle = w.armed ? '#1aff8c' : '#ffb52e'; c.fillRect(q.x - W / 2, q.y, W * ch, 3);
    });
  }
  /** What the fight has done to her side. */
  const SCARS = [[690, 262, 1], [330, 294, .8], [826, 74, .9], [492, 214, .7], [230, 34, .8], [180, 296, .8], [792, 254, .9], [604, 50, .7], [806, 142, .8], [440, 296, .7]];
  function scars(c, ship) {
    const f = ship.hull / ship.hullMax, n = Math.round((1 - f) * SCARS.length); c.save();
    SCARS.slice(0, n).forEach(([x, y, k]) => { const p = P(ship, x, y, -62), g = c.createRadialGradient(p.x, p.y, 1, p.x, p.y, 17 * k); g.addColorStop(0, 'rgba(8,6,5,0.92)'); g.addColorStop(0.45, 'rgba(16,11,8,0.62)'); g.addColorStop(1, 'rgba(20,14,10,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(p.x, p.y, 17 * k, 12 * k, -0.2, 0, 7); c.fill(); }); c.restore();
  }

  /* ── she goes down: dropping, breaking in two on the plain, left behind ── */
  const FALL = { drop: 1.35, deep: 92, gone: 6 };
  function _fallOf(ship, scroll) {
    const t = performance.now() / 1000; if (ship._isoDown == null) { ship._isoDown = t; ship._isoScroll = null; ship._isoBoom = 0; }
    const u = t - ship._isoDown, k = Math.min(1, u / FALL.drop); if (k >= 1 && ship._isoScroll == null) ship._isoScroll = scroll;
    const s = ship._isoScroll == null ? 0 : scroll - ship._isoScroll; return { u, k, x: -s * MX.a, y: FALL.deep * k * k - s * MX.b };
  }
  function foeShadow(c, ship, scroll) {
    if (!ship.destroyed) return shadow(c, ship); const f = _fallOf(ship, scroll); if (f.u > FALL.gone) return;
    c.save(); c.translate(f.x + 26 * (1 - f.k) * 0, f.y - FALL.deep * f.k * f.k); shadow(c, ship, 1); c.restore();
  }
  function drawFall(ctx, ship, scroll) {
    if (!has(ship)) return; const f = _fallOf(ship, scroll); if (f.u > FALL.gone) return;
    flat(ctx, () => {
      const cut = P(ship, 560, 170, 0), broke = Math.max(0, Math.min(1, (f.u - FALL.drop * 0.55) / 0.9)), e = broke * (2 - broke);
      [[-1, -0.10, -9, 5], [1, 0.13, 15, 8]].forEach(([side, r, dx, dy]) => {
        ctx.save(); ctx.translate(f.x + dx * e, f.y + dy * e); ctx.translate(cut.x, cut.y); ctx.rotate(r * e + 0.05 * f.k); ctx.beginPath();      // a torn edge
        const Z = [[6, -260], [-10, -96], [9, -60], [-12, -22], [8, 12], [-9, 46], [11, 84], [-6, 260]]; Z.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.lineTo(side * 520, 260); ctx.lineTo(side * 520, -260); ctx.closePath(); ctx.clip(); ctx.translate(-cut.x, -cut.y);
        layer(ctx, ship, 'shut'); scars(ctx, ship); ctx.fillStyle = `rgba(6,5,6,${0.5 * f.k})`; ctx.globalCompositeOperation = 'source-atop'; ctx.restore();
      });
      const glow = Math.max(0, 1 - f.u / 3.2); if (glow > 0 && e > 0) { const x = cut.x + f.x, y = cut.y + f.y, g = ctx.createRadialGradient(x, y, 2, x, y, 90); g.addColorStop(0, `rgba(255,190,90,${0.8 * glow})`); g.addColorStop(0.4, `rgba(255,90,30,${0.35 * glow})`); g.addColorStop(1, 'rgba(255,60,20,0)'); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(x - 90, y - 90, 180, 180); ctx.restore(); }
      const want = Math.min(9, Math.floor(f.u / 0.17)); while (ship._isoBoom < want) { const i = ship._isoBoom++, q = P(ship, 170 + (i * 257) % 640, 90 + (i * 83) % 170, -40), w = toW(q.x + f.x, q.y + f.y); if (typeof PixFX !== 'undefined' && PixFX.explosion) PixFX.explosion(w.x, w.y); else if (typeof Particles !== 'undefined') Particles.explosion?.(w.x, w.y); if (i % 3 === 0) Audio.sfx.explosion?.(); }
    });
  }

  /* ── all of her ── */
  function shadow(c, ship, a = 1) { c.save(); c.globalAlpha *= a; layer(c, ship, 'shadow'); c.restore(); }
  let _last = 0;
  function draw(ctx, ship) {
    const t = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000, dt = Math.min(0.05, Math.max(0, t - _last)); if (!ship.isPlayer || dt > 0.004) _last = t;
    flat(ctx, () => {
      const W = ship._isoFall; ctx.save();
      if (W) { ctx.translate(W.x, W.y); const o = P(ship, 450, 180, 0); ctx.translate(o.x, o.y); ctx.rotate(W.r); ctx.translate(-o.x, -o.y); }
      const shut = Math.max(0, Math.min(1, ship.roofAlpha ?? 0));
      if (shut < 1) {
        const gap = hatch(ship, dt); layer(ctx, ship, 'open'); if (gap > 0) { ctx.save(); ctx.globalAlpha *= gap; layer(ctx, ship, 'hole'); ctx.restore(); } rooms(ctx, ship); plane(ctx, B1 - 2, () => ship.breaches.draw(ctx), DROP / 2); lift(ctx, ship); doors(ctx, ship); people(ctx, ship, t, dt, true);
        plane(ctx, D0 - 4, () => { ship.drones.forEach(d => d.draw(ctx, ship)); if (ship.inspectors) ship.inspectors.forEach(q => q?.draw?.(ctx)); ship.fires.draw(ctx, ship); if (typeof Particles !== 'undefined') Particles.draw(ctx, 0); }, DROP);
        layer(ctx, ship, 'front'); if (gap < 1) { ctx.save(); ctx.globalAlpha *= 1 - gap; layer(ctx, ship, 'fronthatch'); ctx.restore(); } plane(ctx, B0 + 2, () => ship.pests.forEach(p => { if (!p._climb) p.draw(ctx, ship); }), 3); marks(ctx, ship);
      }
      if (shut > 0) { ctx.save(); ctx.globalAlpha *= shut; layer(ctx, ship, 'shut'); ctx.restore(); }
      scars(ctx, ship); flames(ctx, ship, t, !W && ship.enginesRunning() && !ship.isMoored()); if (!W) guns(ctx, ship, t); plane(ctx, D0, () => ship._drawShield(ctx)); ctx.restore();
    });
  }

  return { trial, get door() { return DOOR; }, on, has, load, station, draw, drawFall, foeShadow, ground, shadow, mounts, plane, worldOpen, worldShut, signs, hits, far, outline, frameRoom, MATRIX: MX, toS, toW, P, HOME, FOE, frame, get img() { return IMG; }, set on3d(v) { _on = !!v; }, get on3d() { return _on; }, _force: (img, meta) => { Object.assign(IMG, img); META = meta; _ready = true; } };
})();
if (typeof window !== 'undefined') window.Iso = Iso;
