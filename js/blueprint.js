/* ═════════════════════════════════════════════════════════════════
 * BLUEPRINT — THE YARD'S DRAWING BOARD (update409)
 *
 * jj 31.12: „jak robię upgrade modułów, okno przerobimy na blueprinty …" The ship and her modules as white lines on blue paper, drawn by the
 * program out of her own pictures, so every hull has hers without a picture more: `ink()` lays a picture over itself a pixel off and keeps the
 * difference — what is left is its edges. No pixel is read, so it works on a page opened from a folder too.
 * WHAT IS BUILT IS IN COLOUR, WHAT IS ONLY DRAWN IS IN LINES: the bay you picked stands out of the paper as she really is, a module's card is coloured
 * as far as its level goes, and the next level is the part that glows.
 * It draws; what may be bought, and what for, is js/portview.js's and the station's.
 * ═════════════════════════════════════════════════════════════════ */
'use strict';

const Blueprint = (() => {
  const LOOK = { on: true, ink: '#dff1ff', dim: '#8dbbe2', faint: 'rgba(170,214,255,0.34)', gold: '#ffd76a', green: '#5dffb0', red: '#ff9aa6', face: 'Share Tech Mono, monospace' };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  /* ── the paper ── */
  let _paper = null;
  /** The sheet lies over all of R: a grid, the frame with its marks along the edges, folds. */
  function paper(ctx, R) {
    const id = [R.x, R.y, R.w, R.h].join();
    if (_paper?.id !== id) {
      const q = 2, c = canvas(R.w * q, R.h * q), g = c.getContext('2d'); g.scale(q, q);
      const b = g.createRadialGradient(R.w * 0.42, R.h * 0.36, 40, R.w * 0.5, R.h * 0.5, R.w * 0.72); b.addColorStop(0, '#17508c'); b.addColorStop(0.55, '#0f3c70'); b.addColorStop(1, '#092850'); g.fillStyle = b; g.fillRect(0, 0, R.w, R.h);
      for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(${i % 2 ? '255,255,255' : '0,10,40'},${0.012 + 0.03 * hash(i)})`; g.fillRect(hash(i + 9) * R.w, hash(i + 77) * R.h, 2 + 40 * hash(i + 5), 1); }
      const lines = (step, a) => { g.strokeStyle = `rgba(190,226,255,${a})`; g.lineWidth = 0.5; g.beginPath(); for (let x = step; x < R.w; x += step) { g.moveTo(x, 0); g.lineTo(x, R.h); } for (let y = step; y < R.h; y += step) { g.moveTo(0, y); g.lineTo(R.w, y); } g.stroke(); };
      lines(10, 0.07); lines(50, 0.13);
      for (const f of [1 / 3, 2 / 3]) { const x = R.w * f, k = g.createLinearGradient(x - 14, 0, x + 14, 0); k.addColorStop(0, 'rgba(0,8,30,0)'); k.addColorStop(0.48, 'rgba(0,8,30,0.16)'); k.addColorStop(0.52, 'rgba(255,255,255,0.07)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(x - 14, 0, 28, R.h); }
      _paper = { id, c };
    }
    ctx.drawImage(_paper.c, R.x, R.y, R.w, R.h);
  }

  /* ── hand lettering and lines ── */
  function text(ctx, s, x, y, o = {}) { ctx.save(); ctx.font = `${o.b ? 'bold ' : ''}${o.size ?? 11}px ${LOOK.face}`; ctx.textAlign = o.align ?? 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = o.col ?? LOOK.ink; ctx.fillText(s, x, y); ctx.restore(); }
  /** A field of the sheet: a thin line round it that crosses itself at the corners, its name let into the upper one. */
  function field(ctx, R, title, o = {}) {
    ctx.save(); ctx.fillStyle = o.fill ?? 'rgba(4,20,48,0.34)'; ctx.fillRect(R.x, R.y, R.w, R.h); ctx.strokeStyle = o.col ?? LOOK.faint; ctx.lineWidth = 1; const e = 5; ctx.beginPath();
    [[R.x - e, R.y, R.x + R.w + e, R.y], [R.x - e, R.y + R.h, R.x + R.w + e, R.y + R.h], [R.x, R.y - e, R.x, R.y + R.h + e], [R.x + R.w, R.y - e, R.x + R.w, R.y + R.h + e]].forEach(([a, b, c, d]) => { ctx.moveTo(a + 0.5, b + 0.5); ctx.lineTo(c + 0.5, d + 0.5); }); ctx.stroke(); ctx.restore();
    if (title) text(ctx, title, R.x + 14, R.y + 20, { b: 1, size: 12, col: o.head ?? LOOK.ink });
    if (o.note) text(ctx, o.note, R.x + R.w - 14, R.y + 20, { size: 10, col: o.noteCol ?? LOOK.dim, align: 'right' });
  }
  /** A line with a dot where it begins and, if asked, a word at its end. */
  function leader(ctx, L, col = LOOK.ink) { ctx.save(); ctx.strokeStyle = ctx.fillStyle = col; ctx.lineWidth = 1; ctx.beginPath(); L.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); ctx.beginPath(); ctx.arc(L[0][0], L[0][1], 2.6, 0, 7); ctx.fill(); ctx.restore(); }
  /** How long something is, as a draughtsman writes it: an arrow at either end, the word in the middle. */
  function measure(ctx, x0, x1, y, word) {
    ctx.save(); ctx.strokeStyle = LOOK.faint; ctx.fillStyle = LOOK.faint; ctx.lineWidth = 1; ctx.font = `10px ${LOOK.face}`; const w = (ctx.measureText?.(word)?.width ?? word.length * 6) + 12, m = (x0 + x1) / 2; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(m - w / 2, y); ctx.moveTo(m + w / 2, y); ctx.lineTo(x1, y); [x0, x1].forEach(x => { ctx.moveTo(x, y - 5); ctx.lineTo(x, y + 5); }); ctx.stroke();
    [[x0, 1], [x1, -1]].forEach(([x, s]) => { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 7 * s, y - 2.6); ctx.lineTo(x + 7 * s, y + 2.6); ctx.fill(); }); ctx.restore(); text(ctx, word, m, y + 3.5, { size: 10, col: LOOK.dim, align: 'center' });
  }
  /** Levels as boxes from the left: built ones full, the next one breathing, the rest only drawn. */
  function levels(ctx, x, y, w, h, l, m, col, t = 0, next = true) {
    const g = 3, pw = Math.min(22, (w - g * (m - 1)) / m); ctx.save(); ctx.lineWidth = 1; for (let i = 0; i < m; i++) { const X = x + i * (pw + g); if (i < l) { ctx.fillStyle = col; ctx.fillRect(X, y, pw, h); } else { if (i === l && next) { ctx.globalAlpha = 0.25 + 0.3 * Math.sin(t * 4); ctx.fillStyle = col; ctx.fillRect(X, y, pw, h); ctx.globalAlpha = 1; } ctx.strokeStyle = i === l && next ? col : LOOK.faint; ctx.strokeRect(X + 0.5, y + 0.5, pw - 1, h - 1); } } ctx.restore(); return m * (pw + g) - g;
  }

  /* ── a picture into lines ── */
  /** The edges of `src` on black, to be laid on paper with 'screen'. `fine`: how far off the second look is taken. */
  function ink(src, fine = 1.5) {
    const w = src.width, h = src.height, base = canvas(w, h), b = base.getContext('2d'); b.fillStyle = '#000'; b.fillRect(0, 0, w, h); if ('filter' in b) b.filter = 'grayscale(1) blur(0.7px)'; b.drawImage(src, 0, 0);
    const out = canvas(w, h), o = out.getContext('2d'); o.fillStyle = '#000'; o.fillRect(0, 0, w, h);
    for (const [x, y] of [[fine, 0], [0, fine]]) { const c = canvas(w, h), g = c.getContext('2d'); g.drawImage(base, 0, 0); g.globalCompositeOperation = 'difference'; g.drawImage(base, x, y); o.globalCompositeOperation = 'lighter'; o.drawImage(c, 0, 0); }
    const again = canvas(w, h), a = again.getContext('2d'); a.drawImage(out, 0, 0); a.globalCompositeOperation = 'lighter'; a.drawImage(out, 0, 0); a.drawImage(out, 0, 0); a.globalCompositeOperation = 'multiply'; a.fillStyle = '#cfe9ff'; a.fillRect(0, 0, w, h); return again;
  }

  /* ── the ship ── */
  const _ships = new Map();
  const iso = (ship) => typeof IsoBase !== 'undefined' && IsoBase.on() && IsoBase.hallHas(ship);
  /** Her two pictures for a window of this size — in colour and in lines — and where her rooms are on it. From her model; where there is none, from the side. */
  function sheetOf(ship, w, h) {
    const three = iso(ship), key = [three ? 3 : 2, ship.layoutKey, ship.rooms.map(r => r.type).join(), w, h].join('|'); let S = _ships.get(key); if (S) return S; const q = 2.4, colour = canvas(w * q, h * q), g = colour.getContext('2d'), was = ship.roofAlpha, men = ship.crew, guns = ship.weapons, heat = guns?.map(g => [g?._isoCh, g?._isoShot]), power = ship.rooms.map(r => r.system?.power), lux = ship._isoLux, moored = ship.moored; let at = null;
    try {
      ship.roofAlpha = 0; ship.crew = []; guns?.forEach(g => { if (g) { g._isoCh = 0; g._isoShot = -99; } }); ship.moored = ship._noPlates = true; ship._isoLux = {}; ship.rooms.forEach(r => { if (r.system) r.system.power = Math.max(1, r.system.power); });
      if (three) { const pad = 14 * q, V = IsoBase.hallFor(ship, { x: 0, y: 0, w: w * q - 2 * pad, h: h * q - 2 * pad, bare: true }); V.X += pad; V.Y += pad; Iso.moored(g, ship, V.X, V.Y, V.k, V.at); at = (x, y, d = -46) => { const p = IsoBase.hallAt(ship, V, x, y, d); return { x: p.x / q, y: p.y / q }; }; }
      else { const b = ship.hullArtGeometry?.()?.box ?? ship.roomBounds(), k = Math.min(w / b.w, h / b.h), ox = (w - b.w * k) / 2 - b.x * k, oy = (h - b.h * k) / 2 - b.y * k; g.scale(q, q); g.translate(ox, oy); g.scale(k, k); g.imageSmoothingEnabled = false; ship.draw(g); at = (x, y) => ({ x: ox + x * k, y: oy + y * k }); }
    } catch (e) { at ??= (x, y) => ({ x, y }); } finally { ship.roofAlpha = was; ship.crew = men; guns?.forEach((g, i) => { if (g) [g._isoCh, g._isoShot] = heat[i]; }); ship._isoLux = lux; ship.moored = moored; ship._noPlates = false; ship.rooms.forEach((r, i) => { if (r.system) r.system.power = power[i]; }); }
    S = { colour, lines: ink(colour, three ? 1.6 : 2.2), at, three }; if (_ships.size > 6) _ships.clear(); _ships.set(key, S); return S;
  }
  /** The corners of a room as she lies on the sheet drawn in R. */
  function poly(ship, room, R) { const S = sheetOf(ship, R.w, R.h); return [[room.x, room.y], [room.x + room.w, room.y], [room.x + room.w, room.y + room.h], [room.x, room.y + room.h]].map(([x, y]) => { const p = S.at(x, y); return { x: R.x + p.x, y: R.y + p.y }; }); }
  /** The same as an upright box for the pointer: as wide as the bay, and as high as one deck, so that no two lie on each other. */
  function boxOf(ship, room, R) { const P = poly(ship, room, R), y = (P[0].y + P[1].y) / 2, y2 = (P[2].y + P[3].y) / 2; return { x: P[0].x, y, w: P[1].x - P[0].x, h: y2 - y }; }
  const path = (ctx, P) => { ctx.beginPath(); P.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); };
  /** Her on the sheet: all of her in lines, `solid` (rooms) as she is. */
  function ship(ctx, her, R, solid = []) {
    const S = sheetOf(her, R.w, R.h); ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.globalAlpha = 0.16; ctx.drawImage(S.colour, R.x, R.y, R.w, R.h); ctx.globalAlpha = 0.95; ctx.globalCompositeOperation = 'screen'; ctx.drawImage(S.lines, R.x, R.y, R.w, R.h); ctx.restore();
    solid.forEach(room => { ctx.save(); path(ctx, poly(her, room, R)); ctx.clip(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(S.colour, R.x, R.y, R.w, R.h); ctx.restore(); }); return S;
  }

  /* ── one module, large ── */
  const _cards = new Map(), BIG = { img: null, at: null, asked: false };
  /** The big pictures (art/iso_cards.webp, js/isodata.js `cards`), sent for when the first card is drawn. */
  function big(house, type) {
    const D = typeof window !== 'undefined' ? window.IsoData?.cards : null; if (!D) return null; if (!BIG.asked && typeof Image !== 'undefined') { BIG.asked = true; const i = new Image(); i.onload = () => { BIG.img = i; _cards.clear(); }; i.src = 'art/iso_cards.webp' + Iso.VER(); }
    const q = D[house]?.[type]; return BIG.img && q ? { img: BIG.img, q } : null;
  }
  /** The module in R: in colour as far as `l` of `m` goes, the next step glowing, the rest in lines. `flat`: how to draw it from the side when there is no model's picture. */
  function module(ctx, house, type, R, l, m, t, flat) {
    const B = iso3() ? big(house, type) : null, key = [B ? 3 : 2, house, type, R.w, R.h].join('|'); let C = _cards.get(key);
    if (!C) { const q = 2.4, colour = canvas(R.w * q, R.h * q), g = colour.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; if (B) { const k = Math.min(R.w * q / B.q[2], R.h * q / B.q[3]); g.drawImage(B.img, B.q[0], B.q[1], B.q[2], B.q[3], (R.w * q - B.q[2] * k) / 2, (R.h * q - B.q[3] * k) / 2, B.q[2] * k, B.q[3] * k); } else { g.scale(q, q); flat?.(g, R.w, R.h); } C = { colour, lines: ink(colour, 2) }; if (_cards.size > 24) _cards.clear(); _cards.set(key, C); }
    const f = Math.max(0, Math.min(1, m ? l / m : 1)), n = Math.max(f, Math.min(1, m ? (l + 1) / m : 1)), part = (a, b, img, how, al) => { if (b <= a) return; ctx.save(); ctx.beginPath(); ctx.rect(R.x + R.w * a, R.y, R.w * (b - a), R.h); ctx.clip(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.globalCompositeOperation = how; ctx.globalAlpha = al; ctx.drawImage(img, R.x, R.y, R.w, R.h); ctx.restore(); };
    part(0, f, C.colour, 'source-over', 1); part(f, 1, C.lines, 'screen', 1); part(f, n, C.colour, 'source-over', 0.30 + 0.16 * Math.sin(t * 4));
    if (f < 1 && m > 1) { ctx.save(); ctx.strokeStyle = LOOK.gold; ctx.setLineDash([5, 4]); ctx.lineWidth = 1; for (const x of n < 1 ? [f, n] : [f]) { ctx.beginPath(); ctx.moveTo(R.x + R.w * x, R.y - 3); ctx.lineTo(R.x + R.w * x, R.y + R.h + 3); ctx.stroke(); } ctx.restore(); }
  }
  const iso3 = () => typeof IsoBase !== 'undefined' && IsoBase.on();

  return { LOOK, paper, text, field, leader, measure, levels, ink, sheetOf, poly, boxOf, path, ship, module, iso, _clear: () => { _ships.clear(); _cards.clear(); _paper = null; } };
})();
if (typeof window !== 'undefined') window.Blueprint = Blueprint;
