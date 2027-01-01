/* ═════════════════════════════════════════════════════════════════
 * THE YARD'S HOLOGRAM (update409 as a blueprint, a hologram since update410)
 *
 * jj 1.01: „okno blueprint niby fajnie, ale całe okno niebieskie wygląda, jakby było inne UI, do poprawki, może coś à la hologram". The window is the
 * game's own — dark glass, gold edges — and over a projector in the middle of it stands the ship, in lines of light. The lines are made by the
 * program out of her own pictures, so every hull has hers without a picture more: `ink()` lays a picture over itself a pixel off and keeps the
 * difference — what is left is its edges. No pixel is read, so it works on a page opened from a folder too.
 * WHAT IS BUILT IS IN COLOUR, WHAT IS ONLY THERE IS IN LINES: the bay you picked stands out of the light as she really is, a module's card is coloured
 * as far as its level goes, and the next level is the part that glows.
 * It draws; what may be bought, and what for, is js/portview.js's and the station's.
 * ═════════════════════════════════════════════════════════════════ */
'use strict';

const Blueprint = (() => {
const LOOK = { on: true, ink: '#e4edf8', dim: '#93a6bf', faint: 'rgba(150,172,205,0.30)', light: '#6fe3ff', gold: '#ffd76a', green: '#5dffb0', red: '#ff9aa6', face: 'Share Tech Mono, monospace' };
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  /* ── the room behind it all: the same dark steel as behind every counter ── */
  let _paper = null;
  function paper(ctx, R) {
    const id = [R.x, R.y, R.w, R.h].join();
    if (_paper?.id !== id) {
      const c = canvas(R.w, R.h), g = c.getContext('2d'), b = g.createLinearGradient(0, 0, 0, R.h); b.addColorStop(0, '#10131f'); b.addColorStop(0.5, '#0a0c15'); b.addColorStop(1, '#07080f'); g.fillStyle = b; g.fillRect(0, 0, R.w, R.h);
      g.strokeStyle = 'rgba(200,214,240,0.022)'; g.lineWidth = 6; g.beginPath(); for (let x = -R.h; x < R.w; x += 26) { g.moveTo(x, R.h); g.lineTo(x + R.h, 0); } g.stroke(); _paper = { id, c };
    }
    ctx.drawImage(_paper.c, R.x, R.y, R.w, R.h);
  }
  /* ── the projector ── */
  const lit = (ctx, fn) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; try { fn(); } finally { ctx.restore(); } };
  /** Under what stands in the air: a plate with its ring of lamps at the foot of R, the light that comes up from it. `k`: 1 the ship's, less for a module's. */
  function projector(ctx, R, t, k = 1) {
    const cx = R.x + R.w / 2, y = R.y + R.h - 16 * k, rx = R.w * 0.34, ry = Math.max(4, 15 * k), el = (q, dy = 0) => { ctx.beginPath(); ctx.ellipse(cx, y + dy, rx * q, ry * q, 0, 0, 7); };
    ctx.save(); ctx.beginPath(); ctx.rect(R.x, R.y, R.w, R.h); ctx.clip();
    ctx.fillStyle = '#05070c'; el(1.05, 4 * k); ctx.fill(); const g = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0); g.addColorStop(0, '#1b2130'); g.addColorStop(0.4, '#4a5468'); g.addColorStop(1, '#141925'); ctx.fillStyle = g; el(1); ctx.fill(); ctx.fillStyle = '#0a1018'; el(0.9, -0.6); ctx.fill();
    lit(ctx, () => {
      const flick = 0.92 + 0.05 * Math.sin(t * 13) + 0.03 * Math.sin(t * 31), c = ctx.createLinearGradient(0, y, 0, R.y); c.addColorStop(0, `rgba(70,200,255,${0.20 * flick})`); c.addColorStop(0.55, `rgba(60,170,255,${0.055 * flick})`); c.addColorStop(1, 'rgba(60,170,255,0)'); ctx.fillStyle = c;
      ctx.beginPath(); ctx.moveTo(cx - rx * 0.86, y); ctx.lineTo(R.x - R.w * 0.04, R.y); ctx.lineTo(R.x + R.w * 1.04, R.y); ctx.lineTo(cx + rx * 0.86, y); ctx.closePath(); ctx.fill();
      for (const [q, a] of [[0.86, 0.75], [0.6, 0.35], [0.34, 0.25]]) { ctx.strokeStyle = `rgba(120,225,255,${a * flick})`; ctx.lineWidth = q > 0.8 ? 1.6 : 0.8; el(q, -0.6); ctx.stroke(); }
      for (let i = 0; i < 14; i++) { const a = i * 0.449 + t * 0.25; ctx.fillStyle = `rgba(190,245,255,${0.35 + 0.35 * Math.sin(t * 3 + i * 2)})`; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rx * 0.95, y + Math.sin(a) * ry * 0.95, 1.1, 0, 7); ctx.fill(); }
      for (let i = 0; i < 18 * k; i++) { const u = (t * (0.05 + 0.05 * hash(i)) + hash(i * 7)) % 1, x = cx + (hash(i * 3) - 0.5) * rx * (1.5 + u); ctx.fillStyle = `rgba(150,235,255,${0.5 * Math.sin(u * Math.PI)})`; ctx.fillRect(x, y - u * (R.h - 30), 1.2, 1.2); }
    }); ctx.restore();
  }
  /** What the light does to all that stands in it: fine lines across, and a brighter one that wanders up. */
  let _comb = null;
  function scan(ctx, R, t) {
    if (!_comb) { _comb = canvas(4, 3); const g = _comb.getContext('2d'); g.fillStyle = 'rgba(2,8,16,0.34)'; g.fillRect(0, 0, 4, 1); } ctx.save(); ctx.beginPath(); ctx.rect(R.x, R.y, R.w, R.h); ctx.clip(); const P = ctx.createPattern?.(_comb, 'repeat'); if (P) { ctx.fillStyle = P; ctx.fillRect(R.x, R.y, R.w, R.h); }
    lit(ctx, () => { const y = R.y + R.h - ((t * 0.16) % 1.25) * R.h, g = ctx.createLinearGradient(0, y - 16, 0, y + 3); g.addColorStop(0, 'rgba(120,225,255,0)'); g.addColorStop(0.85, 'rgba(120,225,255,0.10)'); g.addColorStop(1, 'rgba(120,225,255,0)'); ctx.fillStyle = g; ctx.fillRect(R.x, y - 16, R.w, 19); }); ctx.restore();
  }

  /* ── hand lettering and lines ── */
  function text(ctx, s, x, y, o = {}) { ctx.save(); ctx.font = `${o.b ? 'bold ' : ''}${o.size ?? 11}px ${LOOK.face}`; ctx.textAlign = o.align ?? 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = o.col ?? LOOK.ink; ctx.fillText(s, x, y); ctx.restore(); }
  /** A part of the window: the game's own card, its name in the upper left. */
  function field(ctx, R, title, o = {}) {
    if (typeof UIKit !== 'undefined' && UIKit.card) UIKit.card(ctx, R.x, R.y, R.w, R.h, { accent: o.accent ?? '#4db8ff' }); else { ctx.fillStyle = 'rgba(13,15,27,0.94)'; ctx.fillRect(R.x, R.y, R.w, R.h); }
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
    const again = canvas(w, h), a = again.getContext('2d'); a.drawImage(out, 0, 0); a.globalCompositeOperation = 'lighter'; a.drawImage(out, 0, 0); a.drawImage(out, 0, 0); a.globalCompositeOperation = 'multiply'; a.fillStyle = '#8fe6ff'; a.fillRect(0, 0, w, h); return again;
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
    const lines = ink(colour, three ? 1.6 : 2.2), haze = canvas(w, h), z = haze.getContext('2d'); if ('filter' in z) z.filter = 'blur(3px)'; z.drawImage(lines, 0, 0, w, h); S = { colour, lines, haze, at, three }; if (_ships.size > 6) _ships.clear(); _ships.set(key, S); return S;
  }
  /** The corners of a room as she lies on the sheet drawn in R. */
  function poly(ship, room, R) { const S = sheetOf(ship, R.w, R.h); return [[room.x, room.y], [room.x + room.w, room.y], [room.x + room.w, room.y + room.h], [room.x, room.y + room.h]].map(([x, y]) => { const p = S.at(x, y); return { x: R.x + p.x, y: R.y + p.y }; }); }
  /** The same as an upright box for the pointer: as wide as the bay, and as high as one deck, so that no two lie on each other. */
  function boxOf(ship, room, R) { const P = poly(ship, room, R), y = (P[0].y + P[1].y) / 2, y2 = (P[2].y + P[3].y) / 2; return { x: P[0].x, y, w: P[1].x - P[0].x, h: y2 - y }; }
  const path = (ctx, P) => { ctx.beginPath(); P.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); };
  /** Her in the air over the projector: all of her in lines of light, `solid` (rooms) as she is. */
  function ship(ctx, her, R, solid = [], t = 0) {
    const S = sheetOf(her, R.w, R.h); ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; const on = 0.95 + 0.03 * Math.sin(t * 17) + 0.02 * Math.sin(t * 41); ctx.globalAlpha = 0.20; ctx.drawImage(S.colour, R.x, R.y, R.w, R.h); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55 * on; ctx.drawImage(S.haze, R.x, R.y, R.w, R.h); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 0.92 * on; ctx.drawImage(S.lines, R.x, R.y, R.w, R.h); ctx.restore(); scan(ctx, { x: R.x, y: R.y, w: R.w, h: R.h }, t);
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

  return { LOOK, paper, projector, scan, text, field, leader, measure, levels, ink, sheetOf, poly, boxOf, path, ship, module, iso, _clear: () => { _ships.clear(); _cards.clear(); _paper = null; } };
})();
if (typeof window !== 'undefined') window.Blueprint = Blueprint;
