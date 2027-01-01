/* ══ THE HOME BASE AND ITS HANGAR IN 3D (update407, jj 30.12: „trzeba będzie przebudować bazę, grafikę, aby izometryczne budynki wstawić …
 * hangar też do wymiany, coś w stylu, jak pokazywałem na img … coś na wzór wcześniejszych skał pięter, aby pasowało do cmentarza … hangar szerszy”) ══
 *
 * The base is one picture out of Blender (tools/blender/iso_town.py), seen from the corner the 3D fight is seen from, its sky cut out: the old
 * painting's sky lies behind it, with the ruined Earth and the Sun going up from under the ridge. What moves are pictures of their own on
 * `iso_town_bits`: the crane's load, the lift's cabin, the dish, the tugs, the drone — and the men who walk its ways are the fight's own men.
 * The ship you fly stands in the hangar from the pictures she is fought in (js/iso.js `moored`), behind what of the hangar is nearer (`iso_town_front`).
 *
 * Only with FIGHTS IN 3D on (OPTIONS), and only when all of it is here; otherwise js/townview.js paints the base as before. The pictures are no
 * part of the game's list of art: they are fetched when they are wanted, like the fight's. */
const IsoBase = (() => {
  'use strict';
  const K = 2 / 3;                                                            // a pixel of the pictures (1920 wide) on the 1280 screen
  const PICS = ['town', 'town_front', 'town_lamps', 'town_bits', 'town_mask', 'town_lampmask', 'hangar', 'hangar_mask'];
  const KEYS = [null, 'hangar', 'armoury', 'barracks', 'mess', 'supply', 'works', 'wanted', 'gate', 'hill'];      // the order of `ids`
  const IMG = {}; let D = null, _ready = false, _coming = null, _dead = false, _who = null;
  const wanted = () => { try { return typeof Iso !== 'undefined' && !!Iso.door && !Iso.trial && typeof Save !== 'undefined' && Save.getSetting?.('fight3D') !== false; } catch (e) { return false; } };
  const pic = (n) => new Promise((ok) => { const i = new Image(); i.onload = () => { IMG[n] = i; ok(true); }; i.onerror = () => ok(false); i.src = `art/iso_${n}.webp${Iso.VER()}`; });
  async function _fetch() {
    if (!window.IsoTown) await new Promise((ok) => { const e = document.createElement('script'); e.src = 'js/isotown.js' + Iso.VER(); e.onload = e.onerror = ok; document.head.appendChild(e); });
    D = window.IsoTown ?? null; if (!D) return false;
    const r = await Promise.all(PICS.map(pic)); if (!r.every(Boolean)) return false;
    _who = unfold(D.ids); Promise.all(['port', 'port_mask'].map(pic)).then(() => {}); return _ready = true;      // a port's landing pad comes after: without it the port is as it was (update409)
  }
  /** Whose each pixel is, half the picture's size: a letter for the place, how many of it in a row; a row that is the one above it is a dot. */
  function unfold(q) {
    const data = new Uint8Array(q.w * q.h); let y = 0;
    for (const row of q.rows.split('/')) { const at = y * q.w; if (row === '.') data.copyWithin(at, at - q.w, at); else { let x = 0; for (const [id, n] of row.split(' ').map(v => [v.charCodeAt(0) - 97, v.length > 1 ? parseInt(v.slice(1), 36) : 1])) { data.fill(id, at + x, at + x + n); x += n; } } y++; }
    return { width: q.w, height: q.h, data };
  }
  const load = () => (_ready ? Promise.resolve(true) : _coming ??= _fetch().catch(() => false).then((v) => { if (!v) _dead = true; _coming = null; return v; }));
  /** Is the base drawn in 3D now? The first question sends for the pictures. */
  function on() { if (!wanted()) return false; if (_ready) return true; if (!_dead && !_coming) load(); return false; }
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
  const lit = (ctx, fn) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; try { fn(); } finally { ctx.restore(); } };

  /* ── whose colours ── what is Terra's orange on the picture is the house's own on another's base, and nothing else (jj 26.12) */
  const house = () => { try { return Base.corp?.() ?? 'terra'; } catch (e) { return 'terra'; } }, _dyed = new Map();
  function dyed(n, mask = null, at = [0, 0], only = null, h = house()) {
    const P = typeof UIKit !== 'undefined' ? UIKit.HOUSE_PAINT?.[h] : null, im = IMG[n]; if (h === 'terra' || !P) return im; const key = h + '|' + n; if (_dyed.has(key)) return _dyed.get(key);
    const q = canvas(im.width, im.height), g = q.getContext('2d'), over = (op, col) => { g.globalCompositeOperation = op; g.fillStyle = col; g.fillRect(0, 0, q.width, q.height); };
    g.drawImage(im, 0, 0); over('hue', P.hue); if (P.sat) over('saturation', P.sat); if (P.deep) over('multiply', P.deep); g.globalCompositeOperation = 'destination-in'; if (mask) g.drawImage(IMG[mask], at[0], at[1]); else g.drawImage(im, 0, 0);
    const out = canvas(im.width, im.height), o = out.getContext('2d'); o.drawImage(im, 0, 0); if (only) { o.beginPath(); only.forEach(r => o.rect(...r)); o.clip(); o.globalAlpha = 0.75; } o.drawImage(q, 0, 0); _dyed.set(key, out); return out;
  }
  const town_ = () => dyed('town', 'town_mask'), front_ = () => dyed('town_front', 'town_mask', [-D.front.x, -D.front.y]), lamps_ = () => dyed('town_lamps', 'town_lampmask');
  const bits_ = () => dyed('town_bits', null, [0, 0], Object.entries(D.bits).filter(([n]) => !/^cont/.test(n)).flatMap(([, b]) => { const L = []; for (let i = 0; i < b.at.length; i += 2) L.push([b.at[i], b.at[i + 1], b.w, b.h]); return L; }));

  /* ── the model's places on the screen ── x along, d away, h up, in its own measure (100 a metre) */
  const at = (x, d, h = 0) => { const m = D.m; return { x: (m.o[0] + (x * m.x[0] + d * m.d[0] + h * m.h[0]) / 100) * K, y: (m.o[1] + (x * m.x[1] + d * m.d[1] + h * m.h[1]) / 100) * K }; };
  /** One of the moving things, `x`, `d`, `h` from where it was drawn. */
  function bit(ctx, n, x = 0, d = 0, h = 0, f = 0, a = 1) {
    const b = D.bits[n], m = D.m, dx = (x * m.x[0] + d * m.d[0] + h * m.h[0]) / 100, dy = (x * m.x[1] + d * m.d[1] + h * m.h[1]) / 100; if (a < 1) { ctx.save(); ctx.globalAlpha *= a; }
    ctx.drawImage(bits_(), b.at[f * 2], b.at[f * 2 + 1], b.w, b.h, (b.x + dx) * K, (b.y + dy) * K, b.w * K, b.h * K); if (a < 1) ctx.restore();
  }

  /* ── light ── */
  const _glow = new Map();
  function glow(ctx, p, r, col, a) {
    if (a <= 0.01) return; let g = _glow.get(col); if (!g) { g = canvas(64, 64); const c = g.getContext('2d'), q = c.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, `rgba(${col},1)`); q.addColorStop(0.22, `rgba(${col},0.5)`); q.addColorStop(1, `rgba(${col},0)`); c.fillStyle = q; c.fillRect(0, 0, 64, 64); _glow.set(col, g); }
    const was = ctx.globalAlpha; ctx.globalAlpha = was * Math.min(1, a); ctx.drawImage(g, p.x - r, p.y - r, r * 2, r * 2); ctx.globalAlpha = was;
  }
  /** A soft shadow of the shape `L` (points of the screen), blurred `r`: made once under `key`, for a blur a frame costs too much. */
  const _soft = new Map();
  function soft(ctx, key, L, r, a) {
    const x0 = Math.min(...L.map(p => p.x)) - r * 3, y0 = Math.min(...L.map(p => p.y)) - r * 3; let q = _soft.get(key);
    if (!q) { q = canvas(Math.ceil(Math.max(...L.map(p => p.x)) - x0 + r * 3), Math.ceil(Math.max(...L.map(p => p.y)) - y0 + r * 3)); const g = q.getContext('2d'); g.filter = `blur(${r}px)`; g.fillStyle = 'rgb(2,3,6)'; g.beginPath(); L.forEach((p, i) => (i ? g.lineTo(p.x - x0, p.y - y0) : g.moveTo(p.x - x0, p.y - y0))); g.closePath(); g.fill(); if (_soft.size > 24) _soft.clear(); _soft.set(key, q); }
    const was = ctx.globalAlpha; ctx.globalAlpha = was * a; ctx.drawImage(q, x0, y0); ctx.globalAlpha = was;
  }
  const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

  /* ── the sky ── the painting's own, its Earth a little higher, so she stands on the ridge; stars that tremble, one that falls, a freighter's light going over */
  const SKY = { up: 62, h: 330, right: 96 };                              // …and clear of the day's plate in the corner
  function sky(ctx, bg, T, sun) {
    ctx.fillStyle = '#05060c'; ctx.fillRect(0, 0, 1280, 720); if (bg) for (const x of [SKY.right, SKY.right - 1920]) ctx.drawImage(bg, 0, SKY.up * bg.height / 1080, bg.width, SKY.h * bg.height / 1080, x * K, 0, 1280, SKY.h * K);
    lit(ctx, () => {
      for (let i = 0; i < 26; i++) { const a = Math.max(0, Math.sin(T * (0.7 + hash(i) * 1.6) + i * 2.4)); glow(ctx, { x: 20 + hash(i + 40) * 1240, y: 8 + hash(i + 90) * 130 }, 2.2 + 2 * hash(i + 7), '205,225,255', a * 0.55); }
      const S = 17, u = (T % S) / 0.9, n = Math.floor(T / S); if (u < 1) { const x = 260 + hash(n) * 760 + u * 150, y = 14 + hash(n + 3) * 36 + u * 46, g = ctx.createLinearGradient(x - 46, y - 14, x, y); g.addColorStop(0, 'rgba(190,220,255,0)'); g.addColorStop(1, `rgba(235,245,255,${0.9 * (1 - u)})`); ctx.strokeStyle = g; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(x - 46, y - 14); ctx.lineTo(x, y); ctx.stroke(); }
      const f = (T % 74) / 74, p = { x: -30 + f * 1340, y: 74 - Math.sin(f * Math.PI) * 34 }; glow(ctx, p, 3.2, '255,236,200', 0.9); if (T % 1.4 < 0.12) glow(ctx, { x: p.x - 5, y: p.y + 1 }, 6, '255,60,40', 1);
    });
    if (sun != null && typeof TownView !== 'undefined') TownView.drawSun?.(ctx, sun);
  }

  /* ── who walks there ── a little less than in a fight, where they are drawn to be read */
  const MAN = 0.80;
  const SUIT = { terra: '#ff9a40', aquarius: '#4db8ff', pegasus: '#e6eef8', phoenix: '#ff4a38' }; let _men = null, _t = null;
  function men(dt) {
    if (!_men) _men = D.walk.map((w, i) => { const L = [0]; for (let k = 1; k < w.at.length; k++) L.push(L[k - 1] + Math.hypot(...w.at[k].map((v, j) => v - w.at[k - 1][j]))); return { w, L, u: hash(i) * L[L.length - 1], to: i % 2 ? 1 : -1, rest: 0, who: { id: i * 3 + 1, race: w.who, _isoHelm: true, _facing: 1, x: 0, suitColor: () => SUIT[w.who] } }; });
    _men.forEach((m, i) => {
      if (m.rest > 0) { m.rest -= dt; m.key = 'idle'; } else { m.key = 'walk'; m.u += m.to * 74 * dt; const E = m.L[m.L.length - 1]; if (m.u <= 0 || m.u >= E) { m.u = Math.max(0, Math.min(E, m.u)); m.to = -m.to; m.rest = 2 + 6 * hash(i + Math.floor(m.u) + (_t ?? 0)); } }
      let k = 1; while (k < m.L.length - 1 && m.u > m.L[k]) k++; const a = m.w.at[k - 1], b = m.w.at[k], q = (m.u - m.L[k - 1]) / Math.max(1, m.L[k] - m.L[k - 1]); m.p = a.map((v, j) => v + (b[j] - v) * q); m.s = at(...m.p); const dx = at(...b).x - at(...a).x; m.who._facing = dx * m.to >= 0 ? 1 : -1; m.who.x = m.u * m.to * m.who._facing;
    });
    return _men;
  }
  const people = (ctx, inside) => _men.filter(m => !!m.w.into === inside).sort((a, b) => a.s.y - b.s.y).forEach(m => Iso.figure(ctx, m.who, m.s.x, m.s.y, D.man * MAN, m.key));

  /* ── the crane over SUPPLY ── it works while the pointer is on the place (jj 17.12) and stands otherwise: one container, between the two free spots under its beam */
  const LOAD = [208, 84]; let _crane = null;                                   // the middle and the foot of the load as it was drawn
  function crane(dt) {
    const C = D.crane, spot = (i) => ({ x: C.spots[i], h: C.top[C.high[i]] }), c = _crane ??= { x: C.spots[1], h: C.up, on: 1, held: false, phase: 'wait', t: 0.6, house: 0, moves: 0 }, go = (k, to, v) => { const d = to - c[k], s = v * dt; if (Math.abs(d) <= s) { c[k] = to; return true; } c[k] += Math.sign(d) * s; return false; };
    if (dt > 0) switch (c.phase) {
      case 'wait': if ((c.t -= dt) <= 0) c.phase = 'over'; break;
      case 'over': if (go('x', spot(c.on).x, 66)) c.phase = 'down'; break;
      case 'down': if (go('h', spot(c.on).h, 58)) { c.held = true; c.phase = 'up'; } break;
      case 'up': if (go('h', C.up, 46)) { c.to = c.on === 1 ? 2 : 1; c.phase = 'carry'; } break;
      case 'carry': if (go('x', spot(c.to).x, 52)) c.phase = 'set'; break;
      case 'set': if (go('h', spot(c.to).h, 40)) { c.held = false; c.on = c.to; c.moves++; c.phase = 'free'; } break;
      default: if (go('h', C.up, 60)) { c.phase = 'wait'; c.t = 1.4; }
    }
    return { ...c, spot };
  }
  function drawCrane(ctx, c) {
    const C = D.crane, dx = c.x - LOAD[0], dh = c.h - LOAD[1], lay = c.held ? [dx, dh] : [c.spot(c.on).x - LOAD[0], c.spot(c.on).h - LOAD[1]]; bit(ctx, 'cont' + c.house, lay[0], 0, lay[1]);
    ctx.save(); ctx.strokeStyle = '#0d1016'; ctx.lineWidth = 1; [-19, 19].forEach(q => { const a = at(C.x + c.x + q, C.d, 244), b = at(C.x + c.x + q * 0.5, C.d, c.h + 64); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }); ctx.restore(); bit(ctx, 'spread', dx, 0, dh); bit(ctx, 'trolley', dx, 0, 0);
  }

  /* ── the tug, the cabin, the dish, the drone ── */
  const saw = (t, go, rest) => { const P = 2 * (go + rest), u = ((t % P) + P) % P, e = (v) => v * v * (3 - 2 * v); return u < go ? { v: e(u / go), way: 1 } : u < go + rest ? { v: 1, way: 0 } : u < 2 * go + rest ? { v: 1 - e((u - go - rest) / go), way: -1 } : { v: 0, way: 0, back: true }; };      // there, a rest, back, a rest
  function tug(ctx, T) { const [a, b, o] = D.carts, s = saw(T, 15, 5), x = a[0] + (b[0] - a[0]) * s.v; bit(ctx, s.way < 0 || s.back ? 'cartl' : 'cartr', x - o[0], 0, 0); const p = at(x + (s.way < 0 || s.back ? -40 : 40), a[1], 20); if (s.way) lit(ctx, () => glow(ctx, p, 13, '255,190,90', 0.55)); }
  function cabin(ctx, T) { const [, , h0, lo, hi] = D.cab, s = saw(T + 9, 7, 6), z = D.shaft; ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 1280, (z[1] + z[3] - 5) * K); ctx.clip(); bit(ctx, 'cab', 0, 0, lo + (hi - lo) * s.v - h0); ctx.restore(); }      // down behind the edge of the rock
  function dish(ctx, T) { const n = D.bits.dish.at.length / 2, u = Math.abs(((T / 5.5) % 2) - 1), e = u * u * (3 - 2 * u) * (n - 1), f = Math.floor(e), k = e - f; bit(ctx, 'dish', 0, 0, 0, f); if (k > 0.04 && f + 1 < n) bit(ctx, 'dish', 0, 0, 0, f + 1, k); }
  const FLY = [[0, 0, 0], [0, 0, 230], [-250, 150, 430], [-900, 420, 640], [-560, 640, 700], [-120, 260, 470], [0, 0, 230], [0, 0, 0]];      // up from its ring, over the hangar's roof, a turn round DISPATCH, home
  function drone(ctx, T) {
    const P = 46, u = Math.max(0, (T % P) - 9) / (P - 9) * (FLY.length - 1), i = Math.min(FLY.length - 2, Math.floor(u)), f = u - i, e = f * f * (3 - 2 * f), p = FLY[i].map((v, j) => v + (FLY[i + 1][j] - v) * e), up = p[2] > 1, h = p[2] + (up ? Math.sin(T * 2.3) * 5 : 0), o = at(D.drone[0] + p[0], D.drone[1] + p[1], 10), k = Math.max(0, 1 - h / 300);
    if (k > 0) { ctx.save(); ctx.fillStyle = `rgba(3,4,8,${0.4 * k})`; ctx.beginPath(); ctx.ellipse(o.x, o.y, 22, 8, 0, 0, 7); ctx.fill(); ctx.restore(); }
    const s = at(D.drone[0] + p[0], D.drone[1] + p[1], h + 22); bit(ctx, 'drone', p[0], p[1], h); lit(ctx, () => { if (up) glow(ctx, { x: s.x, y: s.y + 7 }, 20, '90,190,255', 0.35 + 0.08 * Math.sin(T * 31)); glow(ctx, { x: s.x + 14, y: s.y - 3 }, 6, T % 1.1 < 0.15 ? '255,70,50' : '120,220,255', T % 1.1 < 0.15 ? 1 : 0.3); });
  }

  /* ── what shines ── */
  function shining(ctx, T, n) {
    lit(ctx, () => {
      ctx.globalAlpha = 0.24 + 0.36 * n + 0.03 * Math.sin(T * 1.7); ctx.drawImage(lamps_(), 0, 0, 1280, 720); ctx.globalAlpha = 1;
      D.blink.forEach(([x, d, h], i) => { const u = (T * 0.8 + i * 0.37) % 1.6; glow(ctx, at(x, d, h), 9, '255,60,40', u < 0.5 ? Math.sin(u / 0.5 * Math.PI) : 0.12); });
      /* THE GATE: a light runs round what is left of the ring; now and then it reaches over the gap */
      const R = D.ring, P = (a, r = R.r) => at(R.at[0] + Math.cos(a) * r, R.at[1], R.at[2] + Math.sin(a) * r); for (let k = 0; k < R.n; k++) { if (k >= R.gap[0] && k <= R.gap[1]) continue; const a = -Math.PI / 2 + 2 * Math.PI * k / R.n, v = Math.pow(Math.max(0, Math.cos(a - T * 0.9)), 14) + Math.pow(Math.max(0, Math.cos(a - T * 0.9 - 2.4)), 20) * 0.6; glow(ctx, P(a), 15, '170,90,255', 0.10 + 0.75 * v); }
      const z = T % 7.3; if (z < 0.55 && Math.sin(T * 60) > -0.4) { const a = -Math.PI / 2 + 2 * Math.PI * (R.gap[1] + 0.6) / R.n, b = -Math.PI / 2 + 2 * Math.PI * (R.gap[0] - 0.6) / R.n, A = P(a, R.r + 26), B = P(b, R.r + 26), s = Math.floor(T * 22); ctx.beginPath(); ctx.moveTo(A.x, A.y); for (let i = 1; i < 9; i++) { const f = i / 9, q = Math.sin(f * Math.PI) * 9; ctx.lineTo(A.x + (B.x - A.x) * f + (hash(s + i) - 0.5) * q, A.y + (B.y - A.y) * f + (hash(s * 3 + i) - 0.5) * q * 2); } ctx.lineTo(B.x, B.y); ctx.strokeStyle = 'rgba(150,80,255,0.55)'; ctx.lineWidth = 4; ctx.stroke(); ctx.strokeStyle = 'rgba(240,225,255,0.95)'; ctx.lineWidth = 1.2; ctx.stroke(); glow(ctx, A, 22, '190,130,255', 0.9); glow(ctx, B, 22, '190,130,255', 0.9); }
      /* THE HILL's light: two beams going round, a flash when one looks at you */
      const O = at(...D.light); for (const s of [0, Math.PI]) { const a = T * 0.55 + s, ray = (q, r = 1500) => at(D.light[0] + Math.cos(a + q) * r, D.light[1] + Math.sin(a + q) * r, D.light[2] - r * 0.10), A = ray(-0.075), B = ray(0.075), M = ray(0), g = ctx.createLinearGradient(O.x, O.y, M.x, M.y), k = 0.10 + 0.14 * n, me = Math.cos(a + 2.129); g.addColorStop(0, `rgba(255,214,140,${k * 2.2})`); g.addColorStop(0.35, `rgba(255,205,130,${k})`); g.addColorStop(1, 'rgba(255,200,120,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(O.x, O.y); ctx.lineTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.closePath(); ctx.fill(); if (me > 0.9) glow(ctx, O, 60, '255,225,165', (me - 0.9) * 9); }
      glow(ctx, O, 26, '255,205,120', 0.55 + 0.1 * Math.sin(T * 5));
    });
  }
  function steam(ctx, T) { D.steam.forEach(([x, d, h], i) => { if (hash(i + 2) < 0.35) return; const p = at(x, d, h); for (let j = 0; j < 3; j++) { const u = (T * 0.16 + hash(i * 5) + j / 3) % 1, r = 3 + 9 * u; glow(ctx, { x: p.x + Math.sin(T * 0.6 + i + j) * 3 * u + 7 * u, y: p.y - 20 * u }, r, '150,168,205', 0.16 * (1 - u) * Math.min(1, u * 5)); } }); }
  /** The film of light that keeps the air in, over the hangar's open side. */
  function shield(ctx, T) {
    const Q = D.open.map(p => at(...p)), path = () => { ctx.beginPath(); Q.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); }; lit(ctx, () => { const g = ctx.createLinearGradient(0, Q[3].y, 0, Q[0].y); g.addColorStop(0, 'rgba(90,190,255,0.10)'); g.addColorStop(1, 'rgba(90,190,255,0.02)'); ctx.fillStyle = g; path(); ctx.fill(); ctx.save(); path(); ctx.clip();
      for (let i = 0; i < 3; i++) { const u = (T * 0.045 + i / 3) % 1, a = at(D.open[0][0] + (D.open[1][0] - D.open[0][0]) * u, D.open[0][1], 0), b = at(D.open[0][0] + (D.open[1][0] - D.open[0][0]) * u, D.open[0][1], D.open[3][2] + 40); ctx.strokeStyle = 'rgba(140,220,255,0.07)'; ctx.lineWidth = 20; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); } ctx.restore(); ctx.strokeStyle = `rgba(130,215,255,${0.20 + 0.12 * Math.sin(T * 2.4)})`; ctx.lineWidth = 1; path(); ctx.stroke(); });
  }

  /* ── a place and its shape ── */
  const idAt = (mx, my) => { const x = Math.floor(mx * _who.width / 1280), y = Math.floor(my * _who.height / 720); return x < 0 || y < 0 || x >= _who.width || y >= _who.height ? 0 : _who.data[y * _who.width + x]; };
  const hitAt = (mx, my) => (_ready ? KEYS[idAt(mx, my)] ?? null : null);
  const rect = (key) => { const a = D?.at[key]; return a ? { x: Math.round(a.x * K), y: Math.round(a.y * K), w: Math.round(a.w * K), h: Math.round(a.h * K) } : null; };
  const labelAt = (key) => { const a = D?.at[key]; return a ? { x: Math.round(a.lx * K), y: Math.round(a.ly * K) } : null; };
  /** Where a click opens what: the shapes cut in strips of eight pixels, once. */
  let _zones = null;
  function zones() {
    if (_zones) return _zones; _zones = []; for (let y = 0; y < 720; y += 8) { let x0 = 0, id = 0; for (let x = 0; x <= 1280; x += 4) { const q = x < 1280 ? idAt(x + 2, y + 4) : 0; if (q === id) continue; if (KEYS[id]) _zones.push({ key: KEYS[id], x: x0, y, w: x - x0, h: 8 }); x0 = x; id = q; } } return _zones;
  }
  const _cut = new Map();
  /** The place cut out of the picture, and the line round it in its own colour. */
  function cut(key, col) {
    const id = house() + '|' + key; if (_cut.has(id)) return _cut.get(id); const a = D.at[key], n = KEYS.indexOf(key), q = _who.width / 1920, x0 = Math.max(0, Math.floor(a.x * q) - 4), y0 = Math.max(0, Math.floor(a.y * q) - 4), w = Math.min(_who.width - x0, Math.ceil(a.w * q) + 8), h = Math.min(_who.height - y0, Math.ceil(a.h * q) + 8), m = canvas(w, h), g = m.getContext('2d'), I = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (_who.data[(y0 + y) * _who.width + x0 + x] === n) I.data.set([255, 255, 255, 255], (y * w + x) * 4); g.putImageData(I, 0, 0);
    const W = Math.round(w / q), H = Math.round(h / q), X = x0 / q, Y = y0 / q, body = canvas(W, H), b = body.getContext('2d'); b.imageSmoothingQuality = 'high'; b.drawImage(m, 0, 0, W, H); b.globalCompositeOperation = 'source-in'; b.drawImage(town_(), -X, -Y);
    const line = canvas(W, H), l = line.getContext('2d'); l.filter = 'blur(0.8px)'; for (let i = 0; i < 12; i++) l.drawImage(m, Math.cos(i * Math.PI / 6) * 2.4, Math.sin(i * Math.PI / 6) * 2.4, W, H); l.filter = 'none'; l.globalCompositeOperation = 'source-in'; l.fillStyle = col; l.fillRect(0, 0, W, H); l.globalCompositeOperation = 'destination-out'; l.drawImage(m, 0, 0, W, H);
    const out = { X, Y, W, H, body, line }; _cut.set(id, out); return out;
  }
  function hotLight(ctx, key, col, t) { const c = cut(key, col); lit(ctx, () => { ctx.globalAlpha = 0.20 + 0.07 * Math.sin(t * 4); ctx.drawImage(c.body, c.X * K, c.Y * K, c.W * K, c.H * K); ctx.globalAlpha = 0.55 + 0.25 * Math.sin(t * 4); ctx.drawImage(c.line, c.X * K, c.Y * K, c.W * K, c.H * K); }); }

  /* ── the ship in the town's hangar ── by her name; a hull with no model of her own (Hapi, Thoth …): her side picture made thick */
  const modelOf = (key) => (Iso.HULLS[key] ? key : null), _thick = new Map();
  function thick(key) {
    if (_thick.has(key)) return _thick.get(key); const A = typeof Renderer !== 'undefined' ? Renderer.shipThumbArt?.(key, true) : null; if (!A?.img) return null; const B = A.box, S = 1.5, w = Math.round(B.w * S), h = Math.round(B.h * S), side = canvas(w, h), g = side.getContext('2d'), dark = canvas(w, h), k = dark.getContext('2d'); try { Renderer.drawShipThumb(g, key, 0, 0, w, h, { roof: 1, engines: false, noFrame: true }); } catch (e) { return null; } k.drawImage(side, 0, 0); k.globalCompositeOperation = 'source-atop'; k.fillStyle = 'rgba(10,11,16,0.62)'; k.fillRect(0, 0, w, h);
    const out = { side, dark, x: B.x * S, y: B.y * S, w, h }; _thick.set(key, out); return out;
  }
  function parked(ctx, key) {
    if (!key || !Iso.ready) return null; const S = D.ship, o = at(...S.at), m = modelOf(key), N = m ? Iso.HULLS[m].decks.length : 2, foot = 314 + 105 * (N - 2); soft(ctx, 'berth', [[60, -44], [600, -44], [600, 44], [60, 44]].map(([x, d]) => at(S.at[0] + x * 0.74, S.at[1] + d * 0.74, 6)), 5, 0.55);
    if (D.bits.gear) bit(ctx, 'gear', 0, 0, 0);                    // what she stands on comes and goes with her (update408)
    if (m && Iso.moored(ctx, m, o.x, o.y, S.k, [0, foot, 0])) return { key, model: m };
    const t = thick(key); if (!t) return null; const M = Iso.MATRIX, q = S.k / 1.5; ctx.save(); ctx.translate(o.x, o.y); for (let d = 34; d >= -46; d -= 2) { ctx.save(); ctx.translate(d * D.m.d[0] / 100 * K * 0.74, d * D.m.d[1] / 100 * K * 0.74); ctx.transform(M.a * q, M.b * q, 0, M.d * q, 0, 0); ctx.drawImage(d > -46 ? t.dark : t.side, 40, -t.h - 8, t.w, t.h); ctx.restore(); } ctx.restore(); return { key, model: null };
  }

  /* THE HILL FILLS WITH WHOEVER LIES THERE (update408, jj 31.12: „cmentarz lub jego kawałek jest pusty, żadnych krzyży, jak nie ma ciał"): the stones are a layer, and as many are cut out
     of it as men have been brought home and buried — the nearest to the light first. Not a man in the ground: bare rock. */
  let _hill = null;
  function graves(ctx, count) {
    const b = D.bits.graves, n = Math.min(count | 0, D.graves?.length ?? 0); if (!b || n < 1) return 0; const id = house() + '|' + n;
    if (_hill?.id !== id) { const c = canvas(b.w, b.h), g = c.getContext('2d'); g.beginPath(); for (let i = 0; i < n; i++) g.rect(D.graves[i][0] - b.x - 17, D.graves[i][1] - b.y - 31, 36, 46); g.clip(); g.drawImage(bits_(), b.at[0], b.at[1], b.w, b.h, 0, 0, b.w, b.h); _hill = { id, c }; }
    ctx.drawImage(_hill.c, b.x * K, b.y * K, b.w * K, b.h * K); return n;
  }

  /** The base: everything under its labels. `o`: bg (the old painting, for its sky), T, t (since the pointer came), night 0…1, sun 0…1 or null, hot, col, ship. */
  function town(ctx, o) {
    const T = o.T ?? 0, dt = _t == null ? 0 : Math.max(0, Math.min(0.1, T - _t)), n = Math.max(0, Math.min(1, o.night ?? 0)); _t = T; Iso.tick(); men(dt);
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; sky(ctx, o.bg, T, o.sun ?? null); ctx.drawImage(town_(), 0, 0, 1280, 720); const lie = graves(ctx, o.graves ?? 0);
    dish(ctx, T); cabin(ctx, T); const her = parked(ctx, o.ship); people(ctx, true); tug(ctx, T); const c = crane(o.hot === 'supply' ? dt : 0); drawCrane(ctx, c); shield(ctx, T);
    ctx.drawImage(front_(), D.front.x * K, D.front.y * K, IMG.town_front.width * K, IMG.town_front.height * K); people(ctx, false); nox(ctx, T, n); steam(ctx, T);
    if (typeof TownView !== 'undefined') TownView.nightWash?.(ctx, n * 0.42, 0.12, 0.24); shining(ctx, T, n); drone(ctx, T); if (o.hot && D.at[o.hot]) hotLight(ctx, o.hot, o.col ?? '#ffffff', o.t ?? 0); ctx.restore(); return { ship: her, crane: c, graves: lie };
  }
  /** Nox by the café's door, in her bubble. */
  function nox(ctx, T, n) { const p = at(...D.nox), who = { isPet: true, id: 2, catKind: 'black', _facing: 1, x: 0, _animState: 'idle' }; if (!Iso.figure(ctx, who, p.x, p.y, D.man * 1.15)) return; ctx.save(); ctx.fillStyle = 'rgba(170,215,255,0.16)'; ctx.strokeStyle = 'rgba(205,235,255,0.75)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(p.x + 3.2, p.y - 9.5, 4.6, 0, 7); ctx.fill(); ctx.stroke(); ctx.restore(); }
  const noxAt = () => at(...D.nox);

  /* ══ THE HANGAR'S HALL ══ (tools/blender/iso_hangar.py `empty`): the fight's own corner and scale, so she stands in it from her own pictures, open or shut, her people
     in her. `S`: the window on the screen. */
  const HALL = { eye: [500, 167.3, 0], floor: 372, most: 0.94 };              // what of her lies in the middle of the picture; its floor in her side picture's pixels
  /** Where she stands in the window `S`, and how big: all of her in it, the hall about her as large as she is. */
  function hallFor(ship, S) {
    const key = Iso.HULLS[ship?.layoutKey] ? ship.layoutKey : 'scout', H = Iso.HULLS[key], N = H.decks.length, sh = Iso.HULLS[ship?.layoutKey] ? ship : { layoutKey: key, roomBounds: () => ({ x: 0, y: 0 }) }, at = [HALL.eye[0] + Math.max(0, H.nose[0] - 900) * 0.5, HALL.eye[1] + 105 * (N - 2), 0], p = Iso.mooring(sh, 0, 0, 1, at);
    const st = Math.min(...[H.drives[0]].flat()), Q = [p(st - 26, 322 + 105 * (N - 2), -60), p(st - 26, 60, 40), p(H.nose[0], H.nose[1], 0), p(H.socks[H.socks.length - 1], -34, 0), ...(S.bare ? [] : [p(300, HALL.floor + 105 * (N - 2), -60)])], x0 = Math.min(...Q.map(q => q.x)), x1 = Math.max(...Q.map(q => q.x)), y0 = Math.min(...Q.map(q => q.y)), y1 = Math.max(...Q.map(q => q.y));
    if (S.bare) { const k = Math.min(S.w / (x1 - x0), S.h / (y1 - y0)); return { k, X: S.w / 2 - k * (x0 + x1) / 2, Y: S.h / 2 - k * (y0 + y1) / 2, at, N }; }
    const k = Math.max(S.w / 1280, S.h / 720, Math.min(HALL.most, (S.w - 24) / (x1 - x0), (S.h - 10) / (y1 - y0))), inside = (v, a, len, half) => Math.max(a + len - half, Math.min(a + half, v)); return { k, X: inside(S.x + S.w / 2 - k * (x0 + x1) / 2, S.x, S.w, 640 * k), Y: inside(S.y + S.h / 2 - k * (y0 + y1) / 2, S.y, S.h, 360 * k), at, N };
  }
  /** A point of her side view (the rules' own x, y) on the screen, she standing at `V`; and back. `d`: how deep. */
  const hallAt = (ship, V, x, y, d = -46) => { const b = ship.roomBounds(); return Iso.mooring(ship, V.X, V.Y, V.k, V.at)(128 + (x - b.x) * 1.5, 60 + (y - b.y) * 1.5, d); };
  function hallBack(ship, V, X, Y, d = -46) { const b = ship.roomBounds(), o = hallAt(ship, V, b.x, b.y, d), i = hallAt(ship, V, b.x + 100, b.y, d), j = hallAt(ship, V, b.x, b.y + 100, d), x = (X - o.x) / (i.x - o.x) * 100; return { x: b.x + x, y: b.y + (Y - o.y - (i.y - o.y) * x / 100) / (j.y - o.y) * 100 }; }
  /** A box of her side view as she stands: its four corners, one path. */
  function hallBox(ctx, ship, V, r, d = -46) { ctx.beginPath(); [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]].forEach(([x, y], i) => { const p = hallAt(ship, V, x, y, d); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }); ctx.closePath(); }
  const hallHas = (ship) => on() && Iso.ready && !!ship && Iso.fits(ship) && !(ship._bayModules?.length);
  /* who is about in it, and what blinks: the points in the pixels of a hull's side picture (along, away), on its floor */
  /* …and on the pad of a port (update409, tools/blender/iso_port.py): `paint` whose colours each kind of port wears */
  const PAINT = { general: 'terra', military: 'phoenix', science: 'aquarius', outpost: 'pegasus' }, PLACES = { hall: { pic: 'hangar', mask: 'hangar_mask' }, port: { pic: 'port', mask: 'port_mask', out: true,
    rounds: [{ at: [[-540, -110], [-90, -110]], who: 'phoenix' }, { at: [[930, -240], [1270, -150]], who: 'terra' }, { at: [[970, 40], [1250, 80]], who: 'pegasus', far: 1 }, { at: [[-210, 305], [560, 305]], who: 'aquarius', far: 1 }] } };
  const ROUNDS = [{ at: [[-190, -300], [880, -290]], who: 'terra' }, { at: [[930, -250], [945, 150]], who: 'phoenix' }, { at: [[-250, 150], [-160, 215], [540, 215]], who: 'aquarius', far: 1 }, { at: [[840, 340], [420, 330]], who: 'terra', far: 1 }]; let _crew = null, _hallT = null, _crewOf = null;
  function hands(p, V, dt, T, rounds = ROUNDS) {
    if (!_crew || _crewOf !== rounds) { _crewOf = rounds; _crew = null; }
    if (!_crew) _crew = rounds.map((w, i) => { const L = [0]; for (let k = 1; k < w.at.length; k++) L.push(L[k - 1] + Math.hypot(w.at[k][0] - w.at[k - 1][0], w.at[k][1] - w.at[k - 1][1])); return { w, L, u: hash(i + 5) * L[L.length - 1], to: i % 2 ? 1 : -1, rest: 0, who: { id: i * 5 + 2, race: w.who, _facing: 1, x: 0, suitColor: () => SUIT[w.who] } }; });
    _crew.forEach((m, i) => {
      if (m.rest > 0) { m.rest -= dt; m.key = m.w.far && i % 2 ? 'repair' : 'idle'; } else { m.key = 'walk'; m.u += m.to * 82 * dt; const E = m.L[m.L.length - 1]; if (m.u <= 0 || m.u >= E) { m.u = Math.max(0, Math.min(E, m.u)); m.to = -m.to; m.rest = 3 + 6 * hash(i + Math.floor(T)); } }
      let k = 1; while (k < m.L.length - 1 && m.u > m.L[k]) k++; const a = m.w.at[k - 1], b = m.w.at[k], q = (m.u - m.L[k - 1]) / Math.max(1, m.L[k] - m.L[k - 1]); m.s = p(a[0] + (b[0] - a[0]) * q, HALL.floor, a[1] + (b[1] - a[1]) * q); m.who._facing = (p(b[0], 0, b[1]).x - p(a[0], 0, a[1]).x) * m.to >= 0 ? 1 : -1; m.who.x = m.u * m.to * m.who._facing;
    });
  }
  function hall(ctx, S, ship, o = {}) {
    Iso.tick(); const T = Iso.now(), dt = _hallT == null ? 0 : Math.max(0, Math.min(0.1, T - _hallT)); _hallT = T; const V = hallFor(ship, S), her = ship ?? { layoutKey: 'scout', roomBounds: () => ({ x: 0, y: 0 }) }, p0 = Iso.mooring(her, V.X, V.Y, V.k, V.at), step = 105 * (V.N - 2), p = (x, y, d) => p0(x, y + step, d), place = PLACES[o.place] ?? PLACES.hall; hands(p, V, dt, T, place.rounds);
    ctx.save(); ctx.beginPath(); ctx.rect(S.x, S.y, S.w, S.h); ctx.clip(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(dyed(place.pic, place.mask, [0, 0], null, o.paint), V.X - 640 * V.k, V.Y - 360 * V.k, 1280 * V.k, 720 * V.k);
    if (place.out) lit(ctx, () => { [[-590, 300], [1290, 290], [330, 372]].forEach(([x, d], i) => { for (const q of [-23, 23]) glow(ctx, p(x + q, HALL.floor - 450, d - 18), 24 * V.k, '255,214,150', 0.42 + 0.03 * Math.sin(T * 9 + i + q)); }); [[500, 670, 190], [1620, 630, 230]].forEach(([x, d, h], i) => { if ((T + i * 0.7) % 1.6 < 0.35) glow(ctx, p(x, 114 - h, d), 16 * V.k, '255,60,40', 0.9); }); });      // the floodlights, the red lamps on her masts
    else lit(ctx, () => {
      [[-80, -180], [0, -200], [118, -222], [160, -350]].forEach(([x, y], i) => glow(ctx, { x: V.X + x * K * V.k, y: V.Y + y * K * V.k }, 34 * V.k, '255,120,40', 0.16 + 0.12 * Math.sin(T * (0.7 + i * 0.31) + i * 2)));      // the fires on the Earth in the gate
      [-590, -280, 30, 330, 1130, 1430].forEach((x, i) => { const u = (T * 0.32 + i * 0.21) % 1.5; if (u < 1) { const q = p(x, HALL.floor - 130 - 660 * u, 473); glow(ctx, q, 26 * V.k, '120,240,255', 0.55 * Math.sin(u * Math.PI)); } });      // a light runs up every pillar
      [[926, -177], [-264, -307]].forEach(([x, d], i) => { if ((T + i * 0.6) % 1.2 < 0.16) glow(ctx, p(x, HALL.floor - 66, d), 16 * V.k, '255,170,50', 0.9); });      // the tugs' lamps
    });
    const crew = (far) => _crew.filter(m => !!m.w.far === far).sort((a, b) => a.s.y - b.s.y).forEach(m => Iso.figure(ctx, m.who, m.s.x, m.s.y, V.k * MAN, m.key)); crew(true); o.under?.(V, p);
    if (ship) {
      const lift = o.lift ?? 0, E = Iso.HULLS[ship.layoutKey].decks, last = E[E.length - 1]; soft(ctx, ['hall', ship.layoutKey, V.X, V.Y, V.k].join(), [[last[0] - 20, -52], [last[last.length - 1] + 30, -52], [last[last.length - 1] + 30, 46], [last[0] - 20, 46]].map(([x, d]) => p(x, HALL.floor, d)), 9, 0.72 * Math.max(0.25, 1 - lift / 260));
      Iso.moored(ctx, ship, V.X, V.Y - lift, V.k, V.at); if (lift < 1 && ship.hull < ship.hullMax) welder(ctx, ship, p0, V, T);
    }
    crew(false); ctx.restore(); return V;
  }
  /* ── SHE LEAVES ── (update409, jj 31.12: „animacja startu 3D również"). The whole screen is the hall; the phases are the dock's own (DockArt: the roof parts, the engines, off her stands, up and
     up), and before them her modules wake (js/preflight.js). Light falls in from above as the roof opens, amber lamps turn on the pillars, her drives press dust along the floor. `ph` null: she stands. */
  function launch(ctx, ship, ph, win, roof = 1, o = {}) {
    if (!hallHas(ship)) return null; const V0 = hallFor(ship, win), N = V0.N, step = 105 * (N - 2), p0 = Iso.mooring(ship, V0.X, V0.Y, V0.k, V0.at), hull = Iso.HULLS[ship.layoutKey], st = Math.min(...[hull.drives[0]].flat()), out = p0(st - 26, 330 + step, -60).y - win.y + 60;
    const fly = ph?.fly ?? 0, lift = fly * out + (ph?.hover ?? 0) * V0.k * 1.3, hatch = ph?.hatch ?? 0, burn = ph?.engines ? 1 : 0, T = Iso.now(), was = [ship.moored, ship.roofAlpha], mid = (st + hull.nose[0]) / 2, near_ = Math.max(0, 1 - lift / 420), shake = burn * near_ * 1.1; ship.moored = !burn; ship.roofAlpha = roof; ctx.save(); if (shake) ctx.translate((hash(Math.floor(T * 40)) - 0.5) * shake, (hash(Math.floor(T * 40) + 9) - 0.5) * shake); let V;
    try {
      V = hall(ctx, win, ship, { ...o, lift, under: (V, p) => { if (!burn) return; lit(ctx, () => { for (const [x, r] of [[st + 60, 150], [mid, 190], [hull.nose[0] - 180, 130]]) { const q = p(x, HALL.floor, 0); ctx.save(); ctx.translate(q.x, q.y); ctx.scale(1, 0.42); glow(ctx, { x: 0, y: 0 }, r * V.k, '110,170,255', (0.42 + 0.05 * Math.sin(T * 31 + x)) * near_); ctx.restore(); } });
        for (let i = 0; i < 34; i++) { const u = (T * (0.5 + 0.3 * hash(i)) + hash(i * 7)) % 1, a = hash(i * 3) * 6.283, r = 60 + 420 * u, q = p(mid + Math.cos(a) * r * 1.5, HALL.floor, Math.sin(a) * r * 0.8), R = (14 + 60 * u) * V.k, g = ctx.createRadialGradient(q.x, q.y, 0, q.x, q.y, R); g.addColorStop(0, `rgba(176,186,205,${0.13 * (1 - u) * near_ * Math.min(1, u * 6)})`); g.addColorStop(1, 'rgba(176,186,205,0)'); ctx.fillStyle = g; ctx.fillRect(q.x - R, q.y - R, 2 * R, 2 * R); } } });
      if (hatch > 0.01 && !PLACES[o.place]?.out) lit(ctx, () => {
        const c = p0(mid, 60, 0).x; ctx.save(); ctx.translate(c, win.y - 30); ctx.scale(1.25, 1.1); glow(ctx, { x: 0, y: 0 }, 640, '165,198,255', 0.46 * hatch); glow(ctx, { x: 0, y: 0 }, 250, '220,235,255', 0.40 * hatch); ctx.restore();
        [-590, -280, 1130, 1430].forEach((x, i) => { const q = p0(x, HALL.floor + step - 330, 440), a = T * 5.2 + i; glow(ctx, q, 20 * V0.k, '255,170,40', 0.8); const k = Math.max(0, Math.cos(a)); glow(ctx, q, (60 + 90 * k) * V0.k, '255,150,30', 0.10 + 0.30 * k); });      // the lamps that say: stand clear
      });
    } finally { ship.moored = was[0]; ship.roofAlpha = was[1]; ctx.restore(); }
    return { ...V, lift, at: (x, y, d) => { const q = hallAt(ship, V, x, y, d); return { x: q.x, y: q.y - lift }; } };
  }
  /** The window of a port: her on the pad, whichever way she comes or goes (`ph`), her roof off if he looks inside. False: no picture of it. */
  function port(ctx, station, ship, ph, win, inside) { if (!on() || !IMG.port || !IMG.port_mask || !hallHas(ship)) return false; return !!launch(ctx, ship, ph, win, inside ? 0 : 1, { place: 'port', paint: PAINT[station?.type] ?? 'terra' }); }
  /** Somebody is at the plates she came home without. */
  function welder(ctx, ship, p, V, T) {
    const L = Iso.HULLS[ship.layoutKey].scars, i = Math.floor(T / 5) % L.length, on_ = T % 5 < 3.6 && Math.sin(T * 37) * Math.sin(T * 23) > -0.35; if (!on_) return; const q = p(L[i][0], L[i][1], -62), k = V.k;
    lit(ctx, () => { glow(ctx, q, 46 * k, '120,190,255', 0.55 + 0.3 * Math.sin(T * 47)); glow(ctx, q, 9 * k, '255,255,255', 1); ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 1; for (let n = 0; n < 9; n++) { const u = (T * 2.2 + hash(n)) % 1, a = -0.4 - 2.3 * hash(n * 3 + Math.floor(T * 2.2 + hash(n))), l = 34 * u * k, x = q.x + Math.cos(a) * l, y = q.y + Math.sin(a) * l + 46 * u * u * k; ctx.globalAlpha = 1 - u; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - Math.cos(a) * 4 * k, y - Math.sin(a) * 4 * k - 4 * u * k); ctx.stroke(); } });
  }

  /** Her small picture on a card of the hangar's strip: shut, and open under the pointer (`roof` 1 … 0); drawn once and kept. False: no model of hers. */
  const _thumbs = new Map();
  function thumb(ctx, ship, x, y, w, h, roof = 1) {
    if (!hallHas(ship)) return false; const one = (open) => {
      const key = [ship.layoutKey, open ? ship.rooms.map(r => r.type).join() : '', w, h].join('|'); if (_thumbs.has(key)) return _thumbs.get(key); const R = 3, c = canvas(w * R, h * R), g = c.getContext('2d'), V = hallFor(ship, { x: 0, y: 0, w: w * R, h: h * R, bare: true }), was = ship.roofAlpha, men = ship.crew;
      try { ship.roofAlpha = open ? 0 : 1; ship.crew = []; Iso.moored(g, ship, V.X, V.Y, V.k, V.at); } finally { ship.roofAlpha = was; ship.crew = men; } if (_thumbs.size > 40) _thumbs.clear(); _thumbs.set(key, c); return c;
    };
    const a = ctx.globalAlpha; ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; if (roof < 1) ctx.drawImage(one(true), x, y, w, h); if (roof > 0) { ctx.globalAlpha = a * roof; ctx.drawImage(one(false), x, y, w, h); } ctx.restore(); return true;
  }

  return { on, load, wanted, thumb, town, hitAt, idAt, zones, rect, labelAt, hall, launch, port, PAINT, hallHas, hallFor, at, crane, noxAt, hallAt, hallBack, hallBox, KEYS, get ready() { return _ready; }, get data() { return D; }, get img() { return IMG; }, _force: (img, data) => { Object.assign(IMG, img); D = data; _who = unfold(data.ids); _ready = true; _dead = false; _men = null; _crane = null; _zones = null; } };
})();
if (typeof window !== 'undefined') window.IsoBase = IsoBase;
