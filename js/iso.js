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
  const D0 = -4.5, B0 = -46, B1 = 37, FLOOR = 56, DROP = FLOOR - 50;          // the middle row, the open side, the back wall; her deck under a ceiling, and how much lower it lies than in the side view
  /* A ROOM IS FIVE SQUARES BY THREE (update398, jj 29.12 04:30): the row by the wall is the module's, the middle one is the way
     through her, the front one is for standing, fighting and lying. */
  const WALL = 23, MID = D0, FRONT = -32, SQ = 30;
  const PUT = { x: -61, y: -56 }, FAR = { x: 575, y: -34 };                   // where our hull is on the screen against the model's own view; theirs against ours
  const RUSH = 132;                                                           // px of the world the Moon runs by in a second at the chase's own pace
  const HOME = { x: 100, y: 300 };                                            // where our room box stands in the world
  const at3 = (p) => ({ x: 640 + PUT.x + K * (right(p) - right(EYE)), y: 360 + PUT.y - K * (up(p) - up(EYE)) });
  const S0 = at3(M3(OX, OY, D0)), ux = K * 0.015;
  const MX = { a: ux * cA, b: -ux * sA * sE, d: ux * cE / C12 }; MX.e = S0.x - MX.a * HOME.x; MX.f = S0.y - MX.b * HOME.x - MX.d * HOME.y;
  const DEP = { x: -K * 0.01 * sA, y: -K * 0.01 * cA * sE };                  // one pixel deeper
  const toS = (x, y) => ({ x: MX.a * x + MX.e, y: MX.b * x + MX.d * y + MX.f });
  const toW = (X, Y) => { const x = (X - MX.e) / MX.a; return { x, y: (Y - MX.f - MX.b * x) / MX.d }; };
  const FOE = (() => { const s = toS(HOME.x, HOME.y); return toW(s.x + FAR.x, s.y + FAR.y); })();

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
    const r = await Promise.all(['ground', 'vermin', ...Object.keys(META.at), ...Object.keys(META.sheet ?? {})].map(pic));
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
  /** The part of a layer inside a box of her side picture (px, py, depth): the walls are drawn again one by one. */
  function piece(c, ship, n, x0, x1, y0, y1, d0, d1) {
    const i = IMG[n], m = META.at[n]; if (!i) return; const o = at3(LAYER); let a = 1e9, b = 1e9, A = -1e9, B = -1e9;
    for (const x of [x0, x1]) for (const y of [y0, y1]) for (const d of [d0, d1]) { const q = at3(M3(x, y, d)), X = (q.x - o.x) * FHD + m.cx - m.x, Y = (q.y - o.y) * FHD + m.cy - m.y; a = Math.min(a, X); A = Math.max(A, X); b = Math.min(b, Y); B = Math.max(B, Y); }
    a = Math.max(0, Math.floor(a)); b = Math.max(0, Math.floor(b)); A = Math.min(m.w, Math.ceil(A)); B = Math.min(m.h, Math.ceil(B)); if (A <= a || B <= b) return;
    const r = ship.roomBounds(), s = toS(r.x, r.y); c.drawImage(i, a, b, A - a, B - b, o.x - S0.x + s.x + (m.x - m.cx + a) / FHD, o.y - S0.y + s.y + (m.y - m.cy + b) / FHD, (A - a) / FHD, (B - b) / FHD);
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

  /* ── the Moon ── it runs by under them (jj: „musi wyglądać, że podłoże się przesuwa"), and dust over it, quicker */
  const DUST = Array.from({ length: 34 }, (_, i) => ({ a: (i * 397) % 1600, y: (i * 233) % 1040 - 60, l: 26 + (i * 71) % 60, k: 1.5 + ((i * 53) % 10) / 9, w: 0.7 + ((i * 37) % 10) / 12 }));
  let _run = { s: null, t: 0, v: 0 };
  function ground(c, scroll) {
    const i = IMG.ground, G = META.ground; if (!i) return;
    const p = ((scroll * RUSH * MX.a * FHD) % G.dx + G.dx) % G.dx, y = (-G.dy + p * G.dy / G.dx);
    for (const k of [0, 1]) c.drawImage(i, (k * G.dx - p) / FHD, (y - k * G.dy) / FHD, i.width / FHD, i.height / FHD);
    const t = performance.now() / 1000, dt = t - _run.t; if (_run.s != null && dt > 0.004) _run.v += ((scroll - _run.s) / dt - _run.v) * Math.min(1, dt * 4); if (dt > 0.004) { _run.s = scroll; _run.t = t; }
    const v = Math.max(0, Math.min(1.6, _run.v)); if (v < 0.05) return;
    const e = MX.b / MX.a; c.save(); c.lineCap = 'round';
    for (const q of DUST) { const x = 1440 - (((scroll * RUSH * MX.a * q.k + q.a) % 1600) + 1600) % 1600, y0 = q.y + (x - 640) * e, l = q.l * v * q.k; const g = c.createLinearGradient(x, y0, x + l, y0 + l * e); g.addColorStop(0, `rgba(214,218,228,${0.20 * v})`); g.addColorStop(1, 'rgba(214,218,228,0)'); c.strokeStyle = g; c.lineWidth = q.w; c.beginPath(); c.moveTo(x, y0); c.lineTo(x + l, y0 + l * e); c.stroke(); }
    c.restore();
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

  /* ── her people ── one model for the man on her deck and for his face in the list (tools/blender/iso_people.py): a grey body and
     the layers over it — hair, beard, glasses, the cyborg's eye, a helmet — painted once in his own colours. What he looks like is
     CrewArt's to say (his seed), as everywhere. */
  const rgb = (v) => (Array.isArray(v) ? v : (() => { const s = String(v ?? '#8899aa').replace('#', ''), n = parseInt(s.length === 3 ? [...s].map(q => q + q).join('') : s, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; })());
  const _px = new Map(), _done = new Map();
  function look(c) {
    const has = typeof CrewArt !== 'undefined' && CrewArt.faceOf, seed = has ? CrewArt.seedOf(c) : 1, F = has ? CrewArt.faceOf(seed, c.race ?? null) : {}, her = has && CrewArt.femaleSeed ? CrewArt.femaleSeed(seed) : false, cy = !!F.cyborg && (Math.abs(seed) % 100) < 45;
    return { suit: rgb(c.suitColor?.() ?? (typeof CORP_DEFS !== 'undefined' ? CORP_DEFS[c.race]?.color : null) ?? '#4db8ff'), skin: rgb(F.skin ?? [214, 160, 124]), hair: rgb(F.hair ?? [70, 48, 34]), eye: rgb(F.eyes ?? [106, 64, 34]), hairdo: F.hairdo ?? 'short', beard: her ? 'none' : F.beard ?? 'none', glasses: cy ? 'none' : F.glasses ?? 'none', cyborg: cy, her,
      mouth: { smile: 'smile', open: 'smile', frown: 'frown' }[F.mouth] ?? 'flat' };
  }
  const helmeted = (c) => !!c._isoHelm;
  function pixels(n) { if (_px.has(n)) return _px.get(n); const i = IMG[n]; if (!i) return null; const k = document.createElement('canvas'); k.width = i.width; k.height = i.height; const g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, k.width, k.height); _px.set(n, d); return d; }
  /** A layer in a colour: grey `half` of it becomes the colour itself. `mask`: only where its red (green) is. */
  function tint(n, cols, mask = null) {
    const D = pixels(n); if (!D) return null; const M = mask ? pixels(mask)?.data : null, k = document.createElement('canvas'); k.width = D.width; k.height = D.height; const g = k.getContext('2d'), o = g.createImageData(D.width, D.height), q = o.data, a = D.data;
    for (let i = 0; i < a.length; i += 4) {
      const al = a[i + 3]; if (!al) continue; q[i + 3] = al; const f0 = M ? M[i] / 255 : 1, f1 = M && cols[1] ? M[i + 1] / 255 : 0, z = Math.max(0, 1 - f0 - f1);
      for (let j = 0; j < 3; j++) { const v = a[i + j]; let r = v * z; if (cols[0]) r += Math.min(255, v * cols[0][j] / cols[0].half) * f0; else r += v * f0; if (f1) r += Math.min(255, v * cols[1][j] / cols[1].half) * f1; q[i + j] = r; }
    }
    g.putImageData(o, 0, 0); return k;
  }
  const paintOf = (v, half, up = 1) => Object.assign(v.slice(), { half: half / up });
  /** The whole man on one sheet (`s`) or his face (`f`), as he is now: bare-headed or in his helmet. */
  function made(kind, c, helm, blink = false) {
    const F = look(c), key = [kind, helm ? 1 : 0, blink ? 1 : 0, F.suit, F.skin, F.hair, F.eye, F.hairdo, F.beard, F.glasses, F.cyborg, F.her, F.mouth].join('|'); if (_done.has(key)) return _done.get(key);
    const G = META.crew.greys, b = pixels(kind + '_body'); if (!b) return null; const k = document.createElement('canvas'); k.width = b.width; k.height = b.height; const g = k.getContext('2d'), P = kind + '_', H = (up = 1) => [paintOf(F.hair, G[P + 'hair'], up)], put = (i) => { if (i) g.drawImage(i, 0, 0); };
    put(tint(P + 'body', [paintOf(F.suit, G[P + 'suit']), paintOf(F.skin, G[P + 'skin'])], P + 'mask')); if (kind === 'f') put(tint('f_iris', [paintOf(F.eye, G.f_hair, 1.15)]));
    if (blink && kind === 'f') put(tint('f_blink', [paintOf(F.skin, G.f_skin)])); put(tint(P + 'brows', H())); if (F.her) put(IMG[P + 'lash']); if (kind === 'f') put(IMG['f_mouth_' + F.mouth]);
    if (F.beard !== 'none') put(tint(P + 'beard_' + F.beard, F.beard === 'stubble' ? [paintOf(F.hair.map((v, i) => v * 0.45 + F.skin[i] * 0.55), G[P + 'hair'])] : H()));
    if (!helm && F.hairdo !== 'bald') put(tint(P + 'hair_' + F.hairdo, H())); if (F.cyborg) put(IMG[P + 'cyborg']); if (F.glasses !== 'none') put(IMG[P + 'glasses_' + F.glasses]);
    if (helm) { put(tint(P + 'helmet', [paintOf(F.suit, G[P + 'suit'])], P + 'helmet_mask')); g.globalAlpha = 0.55; put(IMG[P + 'visor']); g.globalAlpha = 1; }
    let out = k;
    if (kind === 's') {                                                       // a thin dark line round all of him, so he stands off the deck
      out = document.createElement('canvas'); out.width = k.width; out.height = k.height; const o = out.getContext('2d'); for (let i = 0; i < 8; i++) o.drawImage(k, Math.cos(i * Math.PI / 4) * 1.15, Math.sin(i * Math.PI / 4) * 1.15); o.globalCompositeOperation = 'source-in'; o.fillStyle = 'rgba(9,8,11,0.92)'; o.fillRect(0, 0, k.width, k.height); o.globalCompositeOperation = 'source-over'; o.drawImage(k, 0, 0);
    }
    if (_done.size > 90) _done.clear(); _done.set(key, out); return out;
  }
  const sheet = (c) => made('s', c, helmeted(c));
  /** His picture in the list, in the captain's plate, beside his words: the same head. */
  function face(ctx, who, x, y, s, frame = null) {
    if (!on() || !who || who.isPet || who.isRobot || !META.crew.greys?.f_suit) return false; const t = performance.now() / 1000, n = Math.abs(typeof CrewArt !== 'undefined' ? CrewArt.seedOf(who) : 7) % 97, blink = !who.dead && ((t + n * 0.37) % 4.3) < 0.13, i = made('f', who, helmeted(who), blink); if (!i) return false;
    const col = look(who).suit; ctx.save(); const g = ctx.createLinearGradient(x, y, x, y + s); g.addColorStop(0, `rgb(${col.map(v => Math.round(v * 0.30 + 14)).join()})`); g.addColorStop(1, `rgb(${col.map(v => Math.round(v * 0.10 + 6)).join()})`); ctx.fillStyle = g; ctx.fillRect(x, y, s, s); ctx.beginPath(); ctx.rect(x, y, s, s); ctx.clip();
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; const k = helmeted(who) ? 1.0 : 1.10; ctx.drawImage(i, x + s / 2 - s * k / 2, y - s * (k - 1) * 0.55, s * k, s * k); if (who.dead) { ctx.fillStyle = 'rgba(10,12,18,0.55)'; ctx.fillRect(x, y, s, s); } ctx.restore();
    if (frame) { ctx.save(); ctx.strokeStyle = frame; ctx.lineWidth = 1.5; ctx.strokeRect(x, y, s, s); ctx.restore(); } return true;
  }

  /* what he is doing, on the sheet (iso_people.py, SHEET) */
  const POSE = { walk: 'walk', operate: 'work', repair: 'work', extinguish: 'aim', heal: 'idle', eat: 'idle', salute: 'idle', idle: 'idle', fight: 'fight', shoot: 'aim', die: 'lie', weld: 'weld', fly: 'fly' };
  const BLOW = { wind: 0.30, hit: 0.24, hurt: 0.28, block: 0.32 };           // seconds of a duel's pictures: one blow at a time, seen coming
  function frame(c, state, t) {
    const L = (c._facing ?? 1) === -1 ? 1 : 0, n = Number(c.id) || 0, p = POSE[state] ?? 'idle';
    if (p === 'walk') return L * 8 + (((Math.floor((L ? -1 : 1) * (c._isoP?.px ?? c.x) / 38 * 8)) % 8) + 8) % 8;
    if (p === 'work') return 16 + Math.floor(t * 4 + n * 1.7) % 4;
    if (p === 'aim') return 32 + L * 2 + (t - (c._isoShot ?? -9) < 0.16 || (state === 'extinguish' && Math.floor(t * 9 + n) % 2) ? 1 : 0);
    if (p === 'fight') { const o = 24 + L * 4; return t - (c._isoBlow ?? -9) < BLOW.hit ? o + 1 : t - (c._isoHurt ?? -9) < BLOW.hurt ? o + 3 : t - (c._isoBlock ?? -9) < BLOW.block ? o + 2 : (c._isoNext ?? 9) < BLOW.wind ? o : o + 2; }
    if (p === 'lie') return 36 + (n % 2 ? 2 : L);
    if (p === 'weld') return 40 + L * 2 + Math.floor(t * 3 + n) % 2;
    if (p === 'fly') return 44 + L * 2 + Math.floor(t * 1.6 + n) % 2;
    return 20 + Math.floor(t * 1.2 + n * 0.37) % 2;
  }
  /** What is in his hand in this picture: a layer of the sheet, or none. */
  function inHand(c, state) {
    if (state === 'extinguish') return 's_ext'; if (state === 'weld') return 's_torch'; const d = typeof CrewArms !== 'undefined' && CrewArms.of(c) ? CrewArms.def?.(c.sidearm) ?? null : null; if (!d) return null;
    if (d.kind === 'ranged') return state === 'shoot' || state === 'fight' && c.shooter ? (d.cells > 2 ? 's_rifle' : 's_pistol') : null; return state === 'fight' ? 's_knife' : null;
  }
  const FEET = 14, UP = 1.0;                                                  // his feet under c.y in the side view; a unit of it, standing up, on the screen
  function body(g, c, state, x, y, t) {
    const f = frame(c, state, t), W = META.crew.w, H = META.crew.h, s = 1 / FHD / UP, i = sheet(c), h = inHand(c, state), X = (f % META.crew.cols) * W, Y = Math.floor(f / META.crew.cols) * H; if (!i) return; g.save();
    if ((c._facing ?? 1) === -1 && !c.down) { g.translate(x * 2, 0); g.scale(-1, 1); }      // the side view turns him about; here he has a picture for each way
    g.drawImage(i, X, Y, W, H, x - W / 2 * s, y + FEET - META.crew.foot * s, W * s, H * s); if (h && IMG[h]) g.drawImage(IMG[h], X, Y, W, H, x - W / 2 * s, y + FEET - META.crew.foot * s, W * s, H * s); g.restore();
  }
  let _t0 = 0;
  const DECKS = [[128, 278, 323, 473, 623, 773], [128, 278, 323, 473]];
  const deckOf = (ship, m) => (pyOf(ship, m.y) > 165 ? 1 : 0);
  /** The control he stands at, from the left wall of the bay (iso_scout.py `station`). */
  const deskOf = (room) => (room.system?.type === 'piloting' ? 115 : 69);
  /* WHERE EVERYBODY STANDS: one man to a square. He walks in the middle row; at work he is at the module's desk; otherwise he takes the
     nearest free square of the two rows, a pair in a fight takes two side by side. The rules know only how far along her he is — this
     is where that is shown. */
  const PAIRS = [[1, 2, 0], [3, 4, 1], [3, 4, 0], [1, 2, 1], [0, 0, 1]];
  function stand(ship, t, dt) {
    ship.rooms.forEach(r => {
      const x0 = pxOf(ship, r.x), taken = new Set(), men = ship.crew.filter(m => m && m.roomId === r.id && !m._ridingShaft && !(m.isPet && m._ductY != null)), key = (c, row) => c + ':' + row, sq = (c, row) => ({ px: x0 + SQ * (c + 0.5), d: row ? FRONT : MID });
      const go = (m) => m._waypoints?.length > 0 || (m._animKey ?? m._animState) === 'walk' && !m._duel, state = (m) => m._animKey ?? m._animState;
      men.forEach(m => { m._isoTo = null; m._isoN = 0; });
      men.forEach(m => {
        if (go(m)) { m._isoTo = { px: pxOf(ship, m.x), d: MID, walk: true }; m._isoTile = null; return; }
        if (!m.down && m._duel && state(m) === 'fight' && !m.shooter) { const D = m._duel, P = PAIRS[D.pair % PAIRS.length], k = D.rank ?? 0, c = Math.max(0, Math.min(4, (D.ours ? P[0] : P[1]) + (k ? (D.ours ? -1 : 1) : 0))), row = k % 2 ? 1 - P[2] : P[2]; taken.add(key(c, row)); const q = sq(c, row); m._isoTo = { px: q.px + (k ? 0 : D.ours ? 2.5 : -2.5), d: q.d }; m._isoTile = { r: r.id, c, row }; return; }
        if (!m.down && (state(m) === 'operate' || state(m) === 'repair') && r.system) { const px = x0 + deskOf(r) + (taken.has('desk') ? 26 : 0); taken.add('desk'); taken.add(key(Math.min(4, Math.floor((px - x0) / SQ)), 0)); m._isoTo = { px, d: MID + 3 }; m._isoTile = null; }
      });
      const fires = ship.fires.getFiresInRoom?.(r.id) ?? []; fires.forEach(f => { const q = fireAt(f); if (q.row < 2) taken.add(key(q.c, q.row)); });
      men.forEach(m => {
        if (m._isoTo) return; const T = m._isoTile, st = state(m), want = Math.max(0, Math.min(4, Math.floor((pxOf(ship, m.x) - x0) / SQ)));
        if (T && T.r === r.id && !taken.has(key(T.c, T.row)) && !(m.down && T.row === 0) && Math.abs(T.c - want) <= 2) { taken.add(key(T.c, T.row)); m._isoTo = sq(T.c, T.row); return; }
        const first = m.down || (Number(m.id) || 0) % 3 !== 0 ? 1 : 0, edge = m.shooter && st === 'shoot'; let best = null;
        for (let c = 0; c < Math.max(1, Math.round(r.w * 1.5 / SQ)); c++) for (const row of [0, 1]) { if (taken.has(key(c, row))) continue; const w = Math.abs(c - want) + (row === first ? 0 : edge ? 0.2 : 0.8) + (m.down && row === 0 ? 5 : 0); if (!best || w < best.w) best = { c, row, w }; }
        if (!best) best = { c: want, row: 1 }; taken.add(key(best.c, best.row)); m._isoTile = { r: r.id, c: best.c, row: best.row }; m._isoTo = sq(best.c, best.row);
      });
    });
    ship.crew.forEach(m => {
      if (!m) return; const px = pxOf(ship, m.x), to = m._ridingShaft ? { px: 300, d: WALL - 2 } : m._isoTo ?? { px, d: MID, walk: true };
      if (!m._isoP || Math.abs(m._isoP.deck - pyOf(ship, m.y)) > 60 && !m._ridingShaft) m._isoP = { px: to.px, d: to.d }; const p = m._isoP, dx = to.px - p.px, dd = to.d - p.d, sp = (to.walk ? 150 : 62) * dt; m._isoGo = !to.walk && Math.hypot(dx, dd) > 2.5 && !m._ridingShaft && !m.down;
      if (to.walk) { p.off = (p.off ?? dx) ; const o = p.px + dx - to.px; p.px += Math.abs(dx) <= sp ? dx : Math.sign(dx) * sp; } else { const n = Math.hypot(dx, dd); if (n <= sp || n < 0.01) { p.px = to.px; p.d = to.d; } else { p.px += dx / n * sp; p.d += dd / n * sp; } }
      if (to.walk) p.d += Math.abs(dd) <= 70 * dt ? dd : Math.sign(dd) * 70 * dt; p.deck = pyOf(ship, m.y);
      if (m._isoGo && Math.abs(dx) > 1) m._facing = dx > 0 ? 1 : -1; if (m.attackTimer) m._isoNext = Math.max(0, (m.attackTimer.interval ?? 1) - (m.attackTimer.acc ?? 0));
      const ro = ship.oxygen.getRoom(m.roomId), air = ro ? (ro.level ?? 1) : 1; m._isoHelm = m._isoHelm ? air < 0.75 : air < 0.5;
    });
  }
  function man(c, ship, m, t, arms) {
    const P0 = m._isoP, s = P(ship, P0.px, pyOf(ship, m.y + FEET + DROP - 2), P0.d); m._isoAt = { x: s.x, y: s.y, t }; if (m._isoLift) s.y -= m._isoLift;
    c.save(); c.fillStyle = 'rgba(6,5,8,0.34)'; c.beginPath(); c.ellipse(s.x, s.y - 0.4, m.down ? 15 : 8, m.down ? 4.5 : 3, 0, 0, 7); c.fill();      // he stands on something
    const low = m.down || m.dead ? 10 : 0; c.translate(s.x, s.y + low); c.scale(UP, UP); c.translate(-m.x, -(m.y + FEET));      // the marks over a man who lies come down to him
    const keep = m.anim, realAnim = typeof CrewArt !== 'undefined' ? CrewArt.anim : null, key0 = m.down || m.dead ? 'die' : m._isoGo ? 'walk' : null, still = (key) => ({ native: true, hold: false, done: true, draw: (g, x) => (m.isPet || m.isRobot ? keep.draw(g, x, m.y, 32, 32) : body(g, m, m._isoKey = key0 ?? key, x, m.y - low, t)) });
    try { if (!m.isRobot && !m.isPet) { m.anim = still(m._animKey ?? m._animState ?? 'idle'); m._aimAnim = null; if (realAnim) CrewArt.anim = (key) => still(key); } m.draw(c); if (arms && typeof CrewArms !== 'undefined' && (m.sidearm || m._shot) && !m.dead) CrewArms.drawOver(c, m); }
    finally { m.anim = keep; if (realAnim) CrewArt.anim = realAnim; m._aimAnim = null; c.restore(); }
  }
  /* FIRE GOES SQUARE BY SQUARE (jj): fifteen of them, numbered so that the next one always lies beside the last */
  const fireAt = (f) => { const i = f.cell ?? 7, c = Math.floor(i / 3), k = i % 3; return { c, row: [2, 0, 1][c % 2 ? 2 - k : k] }; };
  function flame(c, ship, f, t) {
    const r = ship.getRoomById(f.roomId); if (!r) return; const q = fireAt(f), s = P(ship, pxOf(ship, r.x) + SQ * (q.c + 0.5), pyOf(ship, r.y) + 84, [MID, FRONT, WALL - 6][q.row]), k = 0.55 + 0.25 * Math.min(2, f.intensity ?? 1), name = f.pixName?.(), hot = f.starved ? '70,130,255' : '255,130,30';
    c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(s.x, s.y, 1, s.x, s.y, 21 * k); g.addColorStop(0, `rgba(${hot},${0.55 + 0.12 * Math.sin(t * 13 + q.c * 2)})`); g.addColorStop(1, `rgba(${hot},0)`); c.fillStyle = g; c.beginPath(); c.ellipse(s.x, s.y, 21 * k, 10 * k, 0, 0, 7); c.fill(); c.restore();
    if (name) PixFX.drawAt(c, name, (f.age ?? t) + (f.id * 0.37 % 1), s.x, s.y + 2, { alpha: 1, scale: 0.72 * k }); else { c.fillStyle = `rgba(${hot},0.8)`; c.beginPath(); c.ellipse(s.x, s.y - 6 * k, 5 * k, 9 * k, 0, 0, 7); c.fill(); }
  }
  /** Everybody and everything that stands on her decks, the far ones first: bay by bay from the bow, after each the wall this side of it. */
  function decks(c, ship, t, dt) {
    const men = ship.crew.filter(m => m && m._isoP && !m._ridingShaft && !(m.isPet && m._ductY != null && !m.dead));
    [1, 0].forEach(k => {
      const E = DECKS[k], yt = 60 + k * 105;
      for (let i = E.length - 2; i >= 0; i--) {
        const inBay = (px) => px > E[i] - 3 && px <= E[i + 1] - 3, L = men.filter(m => deckOf(ship, m) === k && inBay(m._isoP.px) || i === 0 && deckOf(ship, m) === k && m._isoP.px <= E[0] - 3 || i === E.length - 2 && deckOf(ship, m) === k && m._isoP.px > E[i + 1] - 3).map(m => ({ d: m._isoP.d, x: m._isoP.px, go: () => man(c, ship, m, t, true) }));
        const r = ship.rooms.find(q => Math.abs(pxOf(ship, q.x) - E[i]) < 4 && Math.abs(pyOf(ship, q.y) - yt) < 20); if (r) ship.fires.getFiresInRoom?.(r.id).forEach(f => { const q = fireAt(f); L.push({ d: [MID, FRONT, WALL - 6][q.row] - 1, x: E[i] + SQ * (q.c + 0.5), go: () => flame(c, ship, f, t) }); });
        L.sort((a, b) => (b.d * cA + b.x * sA) - (a.d * cA + a.x * sA)).forEach(q => q.go());
        door(c, ship, E[i], yt, t); const left = i ? ship.rooms.find(q => Math.abs(pxOf(ship, q.x) - E[i - 1]) < 4 && Math.abs(pyOf(ship, q.y) - yt) < 20) : null; piece(c, ship, left && !lit(ship, left) ? 'wallsdark' : 'walls', E[i] - 6, E[i] + 5, yt - 2, yt + 107, -49, MID); if (left || E[i] === 323) air(c, ship, E[i], yt);
      }
    });
  }

  /** Is this point of the world on him, as he is drawn? */
  function hits(c, wx, wy, k = 1) { const p = toS(wx, wy), a = c._isoAt, low = c.down || c.dead, dx = (p.x - a.x) / ((low ? 20 : 11) * k), dy = (p.y - a.y + (low ? 4 : 18)) / ((low ? 9 : 21) * k); return dx * dx + dy * dy <= 1; }
  const far = (c, wx, wy) => { const p = toS(wx, wy); return Math.hypot(p.x - c._isoAt.x, p.y - c._isoAt.y + 18); };
  /** The line round the man you picked. */
  const _lines = new WeakMap();
  function outline(ctx, c, col) {
    const a = c._isoAt, t = performance.now() / 1000, f = frame(c, c._isoKey ?? (c.down ? 'die' : c._animKey ?? c._animState), t), W = META.crew.w, H = META.crew.h, k = 1 / FHD, sh = sheet(c); if (t - a.t > 0.5 || !sh) return false;
    let Q = _lines.get(sh); if (!Q) _lines.set(sh, Q = {}); let o = Q[col]; if (!o) { o = Q[col] = document.createElement('canvas'); o.width = sh.width; o.height = sh.height; const g = o.getContext('2d'); for (let i = 0; i < 12; i++) g.drawImage(sh, Math.cos(i * Math.PI / 6) * 2, Math.sin(i * Math.PI / 6) * 2); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, o.width, o.height); g.globalCompositeOperation = 'destination-out'; g.drawImage(sh, 0, 0); g.drawImage(sh, 0, 0); }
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
  const airOf = (ship, r) => { const ro = ship.oxygen.getRoom(r.id), a = ro ? (ro.level ?? ro.o2 ?? ro.oxygen ?? 100) : 100; return a > 1 ? a / 100 : a; };
  /** The colour of a room in trouble lies on all three rows of it (jj): grey without power (the dark picture), red without air. */
  function rooms(c, ship) {
    const dark = ship.rooms.filter(r => !lit(ship, r));
    if (dark.length === ship.rooms.length) layer(c, ship, 'dark'); else dark.forEach(r => { c.save(); opening(c, ship, r); c.clip(); layer(c, ship, 'dark'); c.restore(); });
    ship.rooms.forEach(r => {
      const f = airOf(ship, r); if (f < 0.7) { c.save(); opening(c, ship, r); c.fillStyle = `rgba(255,40,60,${0.44 * (1 - f / 0.7)})`; c.fill(); c.restore(); }
      if (r._hitFlash > 0) { c.save(); opening(c, ship, r); c.fillStyle = `rgba(255,255,255,${0.6 * r._hitFlash})`; c.fill(); c.strokeStyle = `rgba(255,90,110,${r._hitFlash})`; c.lineWidth = 2; c.stroke(); c.restore(); }
    });
  }
  /** On the wall over the module's desk hangs its own screen: the module's sign, its damage; dead when the module is. */
  function screen(c, ship, r, t) {
    const s = r.system; if (!signs.on || !s || typeof drawModuleSign !== 'function') return;
    const o = P(ship, pxOf(ship, r.x) + 57, pyOf(ship, r.y) + 35.4, B1 - 8.6), k = K * 0.01, run = lit(ship, r) && (s.type === 'reactor' || (s.power ?? 0) > 0), n = s.level ?? 0, bad = s.damagedLevels ?? 0, col = typeof ShipConsole !== 'undefined' ? ShipConsole.modColor(s.type) : '#c8e8ff', gone = n > 0 && bad >= n;
    c.save(); c.transform(k * cA, -k * sA * sE, 0, k * cE / C12, o.x, o.y); c.fillStyle = '#04060b'; c.fillRect(0, 0, 24, 18.2);
    if (run) { c.save(); c.globalAlpha = 0.30 + 0.05 * Math.sin(t * 3 + r.x); c.fillStyle = col; c.fillRect(0, 0, 24, 18.2); c.restore(); }
    c.save(); if (gone) c.globalAlpha = Math.sin(t * 9) > -0.3 ? 0.9 : 0.25; try { Renderer.drawSystemIcon(c, s.type, 12, bad ? 7.6 : 9.1, bad ? 14 : 17, gone ? '#ff4a5a' : run ? '#ffffff' : '#76808f', 1, true); } catch (e) { /* a picture */ } c.restore();
    if (bad > 0) for (let i = 0; i < n; i++) { c.fillStyle = i < n - bad ? '#22f08e' : '#ff2d44'; c.fillRect(2 + i * 20 / n, 14.6, 20 / n - 1.2, 2.6); }
    if (run) { c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,255,255,0.07)'; c.fillRect(0, (t * 9 + r.x) % 18, 24, 1.4); }
    c.restore();
    if (run) { const m = P(ship, pxOf(ship, r.x) + 69, pyOf(ship, r.y) + 46, B1 - 8), g = c.createRadialGradient(m.x, m.y, 3, m.x, m.y, 22), q = rgb(col); g.addColorStop(0, `rgba(${q},0.20)`); g.addColorStop(1, `rgba(${q},0)`); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(m.x - 22, m.y - 22, 44, 44); c.restore(); }
  }
  /** The air of the room, five lamps on the wall by its door: blue, then yellow, then the last one red. */
  function air(c, ship, x, yt) {
    const r = ship.rooms.find(q => Math.abs(pxOf(ship, q.x + q.w) - x) < 5 && Math.abs(pyOf(ship, q.y) - yt) < 20) ?? null; if (!r) return;
    const f = airOf(ship, r), n = f <= 0.02 ? 0 : Math.max(1, Math.round(f * 5)), col = n > 3 ? '#5fd0ff' : n > 1 ? '#ffc53a' : '#ff3448', X = x - 5.4, D0_ = -38, D1_ = -28, q = (y, d) => P(ship, X, y, d), low = n < 2 && Math.sin(performance.now() / 110) > 0;
    const quad = (y0, y1, a, b) => { c.beginPath(); [[y0, a], [y0, b], [y1, b], [y1, a]].forEach(([y, d], i) => { const p = q(y, d); i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y); }); c.closePath(); c.fill(); };
    c.save(); c.fillStyle = 'rgba(5,8,13,0.95)'; quad(yt + 32, yt + 72, D0_ - 2, D1_ + 2);
    for (let i = 0; i < 5; i++) { const y = yt + 64.6 - i * 7.6, on_ = i < n && !(low && i === 0); c.fillStyle = on_ ? col : 'rgba(70,84,104,0.55)'; quad(y, y + 5.4, D0_, D1_); } c.restore();
  }
  const near = (x, E) => E.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));
  /** The door in the wall at x: a leaf that goes up; at the bow a hatch as thick as her side, that slides into the wall. */
  function door(c, ship, x, yt, t) {
    ship.doors.forEach(d => {
      const deck = d.y - ship.roomBounds().y > 70 ? 1 : 0, y0 = 60 + deck * 105, px = near(pxOf(ship, d.x), DECKS[deck]); if (px !== x || y0 !== yt) return; const k = Math.max(0, Math.min(1, d.openness ?? (d.open ? 1 : 0)));
      if (d.isAirlock && x === 128) { const m = P(ship, 133, y0 + 44, B0 - 8); c.fillStyle = 'rgba(6,9,16,0.85)'; c.beginPath(); c.roundRect(m.x - 5, m.y - 4, 10, 8, 2); c.fill(); c.fillStyle = k > 0.5 ? '#ff2d44' : '#22f08e'; c.beginPath(); c.arc(m.x, m.y, 2.2, 0, 7); c.fill(); return; }
      const hole = (X, top) => { c.beginPath(); [[-19, y0 + top], [11, y0 + top], [11, y0 + 84], [-19, y0 + 84]].forEach(([dd, y], i) => { const p = P(ship, X, y, dd); i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y); }); c.closePath(); };
      if (d.isAirlock) {
        if (k > 0.02) { const m = P(ship, px + 12, y0 + 56, -4), g = c.createRadialGradient(m.x, m.y, 2, m.x, m.y, 20); g.addColorStop(0, `rgba(255,60,70,${0.50 * k * (0.7 + 0.3 * Math.sin(t * 7))})`); g.addColorStop(1, 'rgba(255,60,70,0)'); c.save(); hole(px - 3, 25); c.clip(); c.fillStyle = g; c.fillRect(m.x - 22, m.y - 30, 44, 60); c.restore(); }
        if (k < 0.995) { const o = P(ship, px, y0, 0), base = P(ship, 773, 60, 0); c.save(); c.beginPath(); [[-19, 25], [11, 25], [11, 84], [-19, 84]].forEach(([dd, y], i) => { const p = P(ship, px - (i === 0 || i === 3 ? 13 : 4), y0 + y, dd); i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y); }); c.closePath(); c.clip(); layer(c, ship, 'hatch', o.x - base.x + DEP.x * 31 * k, o.y - base.y + DEP.y * 31 * k); c.restore(); }
        const l = P(ship, px - 12.6, y0 + 20, -4); lamp(c, l, k > 0.5 ? '#ff2d44' : '#22f08e', 3.2); return;
      }
      if (k < 0.995) { const o = P(ship, px, y0, 0), base = P(ship, 323, 60, 0); c.save(); hole(px, 25); c.lineWidth = 1; c.clip(); layer(c, ship, 'leaf', o.x - base.x, o.y - base.y - k * 59 * 0.688 * cE); c.restore(); }
      lamp(c, P(ship, px - 5, y0 + 22.5, -3), d.hackT > 0 ? '#ffb020' : d.mode === 'closed' ? '#ff2d44' : '#22f08e', 2.4);
    });
  }
  const lamp = (c, p, col, r) => { c.save(); c.fillStyle = col; c.globalAlpha *= 0.28; c.beginPath(); c.ellipse(p.x, p.y, r * 2, r * 1.3, 0, 0, 7); c.fill(); c.globalAlpha /= 0.28; c.beginPath(); c.ellipse(p.x, p.y, r, r * 0.62, 0, 0, 7); c.fill(); c.restore(); };      // no blur: it is the slowest thing a canvas does
  function lift(c, ship) {
    (ship.elevators?.shafts ?? []).forEach(s => { const o = P(ship, pxOf(ship, s.x), pyOf(ship, s._cabinY + FEET + DROP - 2), 0), z = P(ship, pxOf(ship, s.x), 249, 0); c.save(); if (!s.powered) c.globalAlpha = 0.6; layer(c, ship, 'car', o.x - z.x, o.y - z.y); c.restore(); });
  }
  /** Her rats run in the ducts under the decks, behind the bars (the rules keep them in the duct over the room: here it is the one under it). */
  function vermin(c, ship) {
    const L = ship.pests.filter(p => p && !p._climb && !p.big); if (!L.length) return;
    const t = performance.now() / 1000; let any = false;
    L.forEach(p => {
      const r = ship.getRoomById(p.roomId); if (!r || p.dead || (ship.pestVisible && !ship.pestVisible(p.roomId))) return; any = true; const s = P(ship, pxOf(ship, p.x), pyOf(ship, r.y) + 101.5, B0 + 13), sp = /spider/i.test(String(p.kind ?? p.type ?? p.species ?? '')), k = (sp ? 0.74 : 0.98) / FHD, f = Math.floor(t * 9 + (Number(p.id) || 0)) % 4, row = (sp ? 2 : 0) + ((p._facing ?? 1) < 0 ? 1 : 0);
      const g = c.createRadialGradient(s.x, s.y - 4, 1, s.x, s.y - 4, 17); g.addColorStop(0, 'rgba(255,176,90,0.55)'); g.addColorStop(1, 'rgba(255,150,60,0)'); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.beginPath(); c.ellipse(s.x, s.y - 4, 17, 6, -0.18, 0, 7); c.fill(); c.restore();
      if (p.dormant) { if (p.revealed) plane(c, B0 + 12, () => p.draw(c, ship), (pyOf(ship, r.y) + 102 - pyOf(ship, Pest.ductFloor(r))) / 1.5); } else c.drawImage(IMG.vermin, f * 48, row * 32, 48, 32, s.x - 24 * k, s.y - 26 * k, 48 * k, 32 * k);
    });
    if (any) layer(c, ship, 'bars');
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

  /* ── out in the wreckage: the crates she spills, the man who cuts them open ── drawn between Lens.begin and end, upright */
  function thing(ctx, n, x, y, k = 1, turn = 0, hot = false) {
    const i = IMG[n], m = META.at[n]; if (!i) return false; const s = toS(x, y);
    flat(ctx, () => { ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(turn); const X = (m.x - m.cx) / FHD * k, Y = (m.y - m.cy) / FHD * k, W = m.w / FHD * k, H = m.h / FHD * k; if (hot) { ctx.shadowColor = '#ffd700'; ctx.shadowBlur = 14; } ctx.drawImage(i, X, Y, W, H); if (hot) ctx.drawImage(i, X, Y, W, H); ctx.restore(); }); return true;
  }
  /** One of the wreck's crates, as the game's own (`k.state`: sealed, open, taken). Its light blinks while it is shut. */
  function crate(ctx, k, x, y, t, hot) {
    const open = k.state === 'open' || k.state === 'taken'; if (!thing(ctx, open ? 'crate_open' : 'crate', x, y, 1.18, Math.sin(t * 0.7 + (k.phase ?? 0)) * 0.10, hot)) return false;
    if (k.state === 'open') { const s = toS(x, y); flat(ctx, () => { const g = ctx.createRadialGradient(s.x, s.y - 12, 2, s.x, s.y - 12, 46); g.addColorStop(0, `rgba(255,205,90,${0.34 + 0.10 * Math.sin(t * 4)})`); g.addColorStop(1, 'rgba(255,190,60,0)'); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(s.x - 48, s.y - 60, 96, 96); ctx.restore(); }); }
    return true;
  }
  /** A man in the open, in his helmet: `how` fly, weld, drift (a body, turning). The torch throws light on what he cuts. */
  function outside(ctx, c, x, y, how, t, turn = 0) {
    if (!on() || c.isPet || c.isRobot || !META.crew.greys?.s_suit) return false; const was = c._isoHelm; c._isoHelm = true; const s = toS(x, y), k = 1.12 / FHD, W = META.crew.w, H = META.crew.h, f = frame(c, how === 'drift' ? 'fly' : how, t), i = sheet(c); c._isoHelm = was; c._isoAt = { x: s.x, y: s.y + 20, t }; c._isoKey = how === 'drift' ? 'fly' : how; if (!i) return false;
    flat(ctx, () => {
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(turn); const X = (f % META.crew.cols) * W, Y = Math.floor(f / META.crew.cols) * H, put = (q) => ctx.drawImage(q, X, Y, W, H, -W / 2 * k, -44 * k, W * k, H * k); if (how === 'drift') ctx.filter = 'brightness(0.72) saturate(0.6)'; put(i); if (how === 'weld' && IMG.s_torch) put(IMG.s_torch); ctx.restore();
      if (how === 'weld') { const q = (c._facing ?? 1) * 17, on_ = 0.78 + 0.22 * Math.sin(t * 47) * Math.sin(t * 31), g = ctx.createRadialGradient(s.x + q, s.y - 1, 1, s.x + q, s.y - 1, 32); g.addColorStop(0, `rgba(235,250,255,${0.95 * on_})`); g.addColorStop(0.2, `rgba(120,200,255,${0.65 * on_})`); g.addColorStop(1, 'rgba(60,140,255,0)'); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(s.x + q - 32, s.y - 33, 64, 64); ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 1; for (let n = 0; n < 7; n++) { const a = (t * 9 + n * 2.399) % 6.283, l = 5 + ((t * 60 + n * 37) % 16); ctx.globalAlpha = 1 - l / 22; ctx.beginPath(); ctx.moveTo(s.x + q + Math.cos(a) * l * 0.6, s.y - 1 + Math.sin(a) * l * 0.6); ctx.lineTo(s.x + q + Math.cos(a) * l, s.y - 1 + Math.sin(a) * l + l * 0.12); ctx.stroke(); } ctx.restore(); }
    }); return true;
  }

  /* ── she goes down: dropping, breaking in two on the plain, left behind ── */
  const FALL = { drop: 1.35, deep: 92, gone: 6 };
  function _fallOf(ship, scroll) {
    const t = performance.now() / 1000; if (ship._isoDown == null) { ship._isoDown = t; ship._isoScroll = null; ship._isoBoom = 0; }
    const u = t - ship._isoDown, k = Math.min(1, u / FALL.drop); if (k >= 1 && ship._isoScroll == null) ship._isoScroll = scroll;
    const s = ship._isoScroll == null ? 0 : (scroll - ship._isoScroll) * RUSH; return { u, k, x: -s * MX.a, y: FALL.deep * k * k - s * MX.b };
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
        layer(ctx, ship, 'open'); rooms(ctx, ship); ship.rooms.forEach(r => screen(ctx, ship, r, t)); plane(ctx, B1 - 2, () => ship.breaches.draw(ctx), DROP / 2); stand(ship, t, dt);
        lift(ctx, ship); ship.crew.forEach(m => { if (m && m._ridingShaft && m._isoP) man(ctx, ship, m, t, false); }); layer(ctx, ship, 'slab'); door(ctx, ship, 773, 60, t); door(ctx, ship, 473, 165, t); decks(ctx, ship, t, dt);
        plane(ctx, D0, () => { ship.drones.forEach(d => d.draw(ctx, ship)); if (ship.inspectors) ship.inspectors.forEach(q => q?.draw?.(ctx)); if (typeof Particles !== 'undefined') Particles.draw(ctx, 0); }, DROP);
        vermin(ctx, ship); layer(ctx, ship, 'front'); air(ctx, ship, 773, 60); air(ctx, ship, 473, 165); ship.rooms.forEach(r => { const f = airOf(ship, r); if (f < 0.5) { ctx.save(); opening(ctx, ship, r); ctx.fillStyle = `rgba(255,40,60,${0.16 * (1 - f / 0.5)})`; ctx.fill(); ctx.restore(); } });
      }
      if (shut > 0) { ctx.save(); ctx.globalAlpha *= shut; layer(ctx, ship, 'shut'); ctx.restore(); }
      scars(ctx, ship); flames(ctx, ship, t, !W && ship.enginesRunning() && !ship.isMoored()); if (!W) guns(ctx, ship, t); plane(ctx, D0, () => ship._drawShield(ctx)); ctx.restore();
    });
  }

  return { trial, get door() { return DOOR; }, on, has, load, station, draw, drawFall, foeShadow, ground, shadow, mounts, plane, worldOpen, worldShut, signs, hits, far, outline, frameRoom, face, look, crate, outside, stand, fireAt, SQ, MID, FRONT, WALL, get fly() { return _run.v; }, MATRIX: MX, toS, toW, P, HOME, FOE, frame, get img() { return IMG; }, set on3d(v) { _on = !!v; }, get on3d() { return _on; }, _force: (img, meta) => { Object.assign(IMG, img); META = meta; _ready = true; } };
})();
if (typeof window !== 'undefined') window.Iso = Iso;
