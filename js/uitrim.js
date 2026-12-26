/* ============================================================
   MOON WARS — uitrim.js  (update392)
   THE FINISH OF THE FRAMES AND THE KEYS (jj 26.12: „UI ramki,
   buttony do ulepszenia”; of three on pictures: „tak, A jest
   najlepsza”): THE GOLDSMITH — polished gold mouldings, a blue
   stone on every corner, the keys gems in gold settings.

   UIKit says what a window is made of and where its words stand;
   this file says how the metal, the glass and the light on it look.
   `UIKit.SKIN.trim` picks the finish — null: the thin gold lines of
   update379. Nothing here moves a word or a click zone.

     panel(ctx, x, y, w, h, o)    a window: its shadow, its glass, its frame
     plate(ctx, x, y, w, h, o)    the plate a title stands on
     card(ctx, x, y, w, h, o)     a card in a list
     key(ctx, x, y, w, h, o)      a button's body
     row(ctx, x, y, w, h, o)      an answer in a conversation, its number in a setting
     bubble(ctx, x, y, w, h, o)   what somebody says, with a tail
     field(ctx, x, y, w, h, o)    where a name is written
     holder / socket              what a bar and its icon lie in
     rail(ctx, x, y, w)           the line under the header and over the foot

   Every piece is drawn once at the screen's own pixels and kept
   (`sprite`), so shadows and glows cost one picture a frame.
   ============================================================ */

'use strict';

const UITrim = (() => {
  /* ── the kept pictures ── */
  const KEEP = 480, BUDGET = 16e6;                            // so many pictures, and so many pixels in all of them
  const _kept = new Map();
  let _px = 0;
  /** `draw(g, w, h, k)` on a picture of its own, `pad` px of room round it, put down on whole pixels. */
  function sprite(ctx, id, x, y, w, h, pad, draw) {
    const m = ctx.getTransform?.() ?? { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
    if (m.b || m.c || m.a <= 0 || Math.abs(m.a - m.d) > 1e-3 || typeof document === 'undefined' || !document.createElement) {
      ctx.save(); ctx.translate(x, y); draw(ctx, w, h, 1); ctx.restore(); return;
    }
    const k = m.a, W = Math.ceil((w + 2 * pad) * k) + 1, H = Math.ceil((h + 2 * pad) * k) + 1;
    const key = `${id}|${W}|${H}|${k.toFixed(3)}`;
    let c = _kept.get(key);
    if (c) { _kept.delete(key); _kept.set(key, c); }
    else {
      c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d');
      if (!g) return;
      g.setTransform(k, 0, 0, k, pad * k, pad * k);
      draw(g, w, h, k);
      _kept.set(key, c); _px += W * H;
      while (_kept.size > 1 && (_kept.size > KEEP || _px > BUDGET)) {
        const [old, was] = _kept.entries().next().value; _kept.delete(old); _px -= was.width * was.height;
      }
    }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(c, Math.round((x - pad) * k + m.e), Math.round((y - pad) * k + m.f));
    ctx.restore();
  }

  /* ── hands ── */
  /** Whatever a caller says a colour is, as #rrggbb (a word it does not know: the kit's blue). */
  function hex6(c) {
    const s = String(c ?? '');
    if (/^#[0-9a-f]{6}/i.test(s)) return s.slice(0, 7);
    if (/^#[0-9a-f]{3}$/i.test(s)) return '#' + [...s.slice(1)].map(q => q + q).join('');
    const m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i.exec(s);
    return m ? '#' + m.slice(1, 4).map(v => Math.min(255, Math.round(+v)).toString(16).padStart(2, '0')).join('') : '#4db8ff';
  }
  const rgba = (hex, a) => { const n = parseInt(String(hex).slice(1, 7), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  const mix = (a, b, t) => {
    const p = parseInt(a.slice(1, 7), 16), q = parseInt(b.slice(1, 7), 16), f = (s) => Math.round(((p >> s) & 255) + (((q >> s) & 255) - ((p >> s) & 255)) * t);
    return '#' + [16, 8, 0].map(s => f(s).toString(16).padStart(2, '0')).join('');
  };
  function grad(g, x0, y0, x1, y1, ...stops) {
    const q = g.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((c, i) => Array.isArray(c) ? q.addColorStop(c[0], c[1]) : q.addColorStop(stops.length > 1 ? i / (stops.length - 1) : 0, c));
    return q;
  }
  function glow(g, x, y, rx, ry, col, a) {                    // a soft pool of light
    g.save(); g.translate(x, y); g.scale(1, ry / rx);
    const q = g.createRadialGradient(0, 0, 0, 0, 0, rx); q.addColorStop(0, rgba(col, a)); q.addColorStop(1, rgba(col, 0));
    g.fillStyle = q; g.fillRect(-rx, -rx, 2 * rx, 2 * rx); g.restore();
  }
  const poly = (g, pts) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
  /** The key's shape: the upper left and the lower right corner cut. */
  const cut = (g, x, y, w, h, c) => poly(g, [[x + c, y], [x + w, y], [x + w, y + h - c], [x + w - c, y + h], [x, y + h], [x, y + c]]);
  /** A window's shape: any of its corners cut, [tl, tr, br, bl]. */
  const cham = (g, x, y, w, h, [a, b, c, d]) => poly(g, [[x + a, y], [x + w - b, y], [x + w, y + b], [x + w, y + h - c], [x + w - c, y + h], [x + d, y + h], [x, y + h - d], [x, y + a]]);
  const gem = (g, x, y, r, col = '#e9c46a') => {
    poly(g, [[x, y - r], [x + r, y], [x, y + r], [x - r, y]]); g.fillStyle = col; g.fill();
    poly(g, [[x, y - r], [x + r, y], [x, y]]); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fill();
    poly(g, [[x, y - r], [x - r, y], [x, y]]); g.fillStyle = 'rgba(255,255,255,0.22)'; g.fill();
    poly(g, [[x, y + r], [x + r, y], [x, y]]); g.fillStyle = 'rgba(0,0,0,0.28)'; g.fill();
  };
  /* polished gold: the light runs over it from corner to corner */
  const GOLD = ['#6e4d17', '#e9c46a', '#a4772a', '#fff0bf', '#b8873a', '#f3d488', '#7a5719', '#dcb158'];
  const BRONZE = ['#4a3513', '#a8823c', '#6e4f1c', '#c9a052', '#5a4117', '#9b7633', '#4a3513'];
  const DULL = ['#2a241a', '#4d412a', '#2f281b', '#4a3e28', '#2a241a'];
  const metal = (g, w, h, set = GOLD) => grad(g, 0, 0, w, h, ...set);
  /** A house's colour as a metal: dark, itself, light, itself, dark. */
  const houseMetal = (col) => [mix(col, '#000000', 0.55), col, mix(col, '#000000', 0.3), mix(col, '#ffffff', 0.65), mix(col, '#000000', 0.25), col, mix(col, '#000000', 0.5)];

  /** The room's shadow on what is behind the window — outside it only, so its glass stays glass. */
  function dropShadow(g, w, h, k, shape, blur = 16, a = 0.65) {
    g.save();
    g.beginPath(); g.rect(-60, -60, w + 120, h + 120); shape(true); g.clip('evenodd');
    g.shadowColor = `rgba(0,0,0,${a})`; g.shadowBlur = blur * k; g.shadowOffsetY = 4 * k;
    g.beginPath(); shape(true); g.fillStyle = '#000'; g.fill();
    g.restore();
  }
  /** The dark that gathers along the inner edge of a frame. */
  function innerShadow(g, x, y, w, h, d, a) {
    const S = [[x, y, x, y + d, x, y, w, d], [x, y + h, x, y + h - d, x, y + h - d, w, d], [x, y, x + d, y, x, y, d, h], [x + w, y, x + w - d, y, x + w - d, y, d, h]];
    S.forEach(([x0, y0, x1, y1, a0, b0, c0, d0]) => { g.fillStyle = grad(g, x0, y0, x1, y1, `rgba(0,0,0,${a})`, 'rgba(0,0,0,0)'); g.fillRect(a0, b0, c0, d0); });
  }
  let _weave = null;
  /** The stone's fine grain (one small tile, repeated). */
  function weave(g, x, y, w, h, a) {
    if (!_weave) {
      const c = document.createElement('canvas'); c.width = c.height = 12;
      const q = c.getContext('2d'); if (!q) return;
      q.strokeStyle = '#cfe0ff'; q.lineWidth = 1;
      q.beginPath(); q.moveTo(-2, 10); q.lineTo(10, -2); q.moveTo(4, 16); q.lineTo(16, 4); q.stroke();
      _weave = c;
    }
    g.save(); g.globalAlpha *= a; g.fillStyle = g.createPattern(_weave, 'repeat'); g.fillRect(x, y, w, h); g.restore();
  }
  /** The winged sun, solid: two wings of feathers in gold, the red disc between them. */
  function sun(g, cx, cy, w, k) {
    const u = w / 200;
    g.save(); g.translate(cx, cy); g.scale(u, u);
    g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 5 * k; g.shadowOffsetY = 1.5 * k;
    for (const s of [-1, 1]) {
      g.save(); g.scale(s, 1);
      g.beginPath(); g.moveTo(9, -8); g.bezierCurveTo(34, -20, 66, -17, 100, -8);
      g.lineTo(88, -4.5); g.lineTo(91, -1.5); g.lineTo(76, 0.5); g.lineTo(78, 3.5); g.lineTo(62, 4.5); g.lineTo(63, 7.5); g.lineTo(46, 7.5); g.lineTo(45, 10.5); g.lineTo(28, 9.5); g.lineTo(10, 6); g.closePath();
      g.fillStyle = grad(g, 0, -18, 0, 12, '#fff1c4', '#e2b455', '#7c5518'); g.fill();
      g.shadowColor = 'transparent';
      g.strokeStyle = 'rgba(60,36,6,0.75)'; g.lineWidth = 1.1;
      [[14, -4, 40, -11, 86, -6], [14, -1, 40, -5, 74, -1], [14, 2, 38, 0, 60, 3.2], [14, 4.5, 30, 4.5, 44, 7]].forEach(([a, b, c, d, e, f]) => { g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(c, d, e, f); g.stroke(); });
      g.restore();
    }
    g.beginPath(); g.arc(0, 0, 12.5, 0, Math.PI * 2); g.fillStyle = grad(g, 0, -12, 0, 12, '#fff1c4', '#c08f37', '#6e4d17'); g.fill();
    g.beginPath(); g.arc(0, 0, 9.5, 0, Math.PI * 2);
    const q = g.createRadialGradient(-3, -4, 0.5, 0, 0, 10); q.addColorStop(0, '#ffb08a'); q.addColorStop(0.35, '#e0482c'); q.addColorStop(1, '#7a130c'); g.fillStyle = q; g.fill();
    g.restore();
  }

  /* ══ A · THE GOLDSMITH: a polished moulding, three stepped corners, the keys gems in gold settings ══ */
  const A = {
    panel(g, w, h, k, o) {
      const acc = o.accent, set = o.house ? houseMetal(o.house) : GOLD, big = w > 130 && h > 90;
      const R0 = (d) => g.rect(-d, -d, w + 2 * d, h + 2 * d);
      dropShadow(g, w, h, k, () => R0(4));
      if (o.glass > 0) {
        const a = Math.min(1, o.glass + 0.06);
        g.fillStyle = grad(g, 0, 0, 0, h, `rgba(27,32,60,${a})`, `rgba(13,15,29,${a})`, `rgba(6,7,13,${a})`); g.fillRect(-1, -1, w + 2, h + 2);
        g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
        glow(g, w / 2, 0, w * 0.62, Math.min(h * 0.55, 170), acc, 0.15);
        weave(g, 0, 0, w, h, 0.035); innerShadow(g, 0, 0, w, h, 14, 0.5);
        g.restore();
      }
      // the moulding: a dark lip, the polished band, a groove, a thin second line
      g.lineJoin = 'miter';
      g.strokeStyle = '#120c03'; g.lineWidth = 1.2; g.strokeRect(-4.1, -4.1, w + 8.2, h + 8.2);
      g.strokeStyle = metal(g, w, h, set); g.lineWidth = 2.8; g.strokeRect(-2.2, -2.2, w + 4.4, h + 4.4);
      g.strokeStyle = 'rgba(255,248,220,0.55)'; g.lineWidth = 0.6; g.strokeRect(-3.3, -3.3, w + 6.6, h + 6.6);
      g.strokeStyle = '#120c03'; g.lineWidth = 1; g.strokeRect(-0.3, -0.3, w + 0.6, h + 0.6);
      g.strokeStyle = o.house ? rgba(o.house, 0.55) : rgba(acc, 0.42); g.lineWidth = 1;
      const step = big && !o.tight, s = step ? 4.5 : 0, i = o.tight ? 2 : 3.2;      // the inner line steps in at the corners (not in a narrow frame: a word begins there)
      g.beginPath();
      if (step) {
        const X0 = i, Y0 = i, X1 = w - i, Y1 = h - i;
        g.moveTo(X0 + 2 * s, Y0); g.lineTo(X1 - 2 * s, Y0); g.lineTo(X1 - 2 * s, Y0 + s); g.lineTo(X1 - s, Y0 + s); g.lineTo(X1 - s, Y0 + 2 * s); g.lineTo(X1, Y0 + 2 * s);
        g.lineTo(X1, Y1 - 2 * s); g.lineTo(X1 - s, Y1 - 2 * s); g.lineTo(X1 - s, Y1 - s); g.lineTo(X1 - 2 * s, Y1 - s); g.lineTo(X1 - 2 * s, Y1); g.lineTo(X0 + 2 * s, Y1);
        g.lineTo(X0 + 2 * s, Y1 - s); g.lineTo(X0 + s, Y1 - s); g.lineTo(X0 + s, Y1 - 2 * s); g.lineTo(X0, Y1 - 2 * s); g.lineTo(X0, Y0 + 2 * s); g.lineTo(X0 + s, Y0 + 2 * s); g.lineTo(X0 + s, Y0 + s); g.lineTo(X0 + 2 * s, Y0 + s); g.closePath();
      } else g.rect(i, i, w - 2 * i, h - 2 * i);
      g.stroke();
      // the corners: three nested gold L's, a stone in the smallest
      const stones = big && !o.tight, L = big && o.tight ? [[15, 2.6, -4.4]] : big ? [[26, 3.4, -5], [12, 1.7, 0.6]] : [[Math.min(14, w * 0.2, h * 0.3), 2.4, -4.4]];   // within 12 px of the corner: words begin there
      for (const [cx, cy, sx, sy] of [[0, 0, 1, 1], [w, 0, -1, 1], [w, h, -1, -1], [0, h, 1, -1]]) {
        g.save(); g.translate(cx, cy); g.scale(sx, sy);
        const under = o.title && sx > 0 && sy > 0;             // a title's plate stands on this corner: its outer L alone
        L.forEach(([len, t, off], j) => {
          if (under && j) return;
          if (under) len = 15;
          g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(off + 0.8, off + 0.8, len + 0.6, t + 0.8); g.fillRect(off + 0.8, off + 0.8, t + 0.8, len + 0.6);
          g.fillStyle = grad(g, off, off, off + len, off + len, '#fff4cc', o.house ? mix(o.house, '#ffffff', 0.35) : '#e2b455', o.house ?? '#8d6421');
          g.beginPath(); g.moveTo(off, off); g.lineTo(off + len, off); g.lineTo(off + len - t, off + t); g.lineTo(off + t, off + t); g.lineTo(off + t, off + len - t); g.lineTo(off, off + len); g.closePath(); g.fill();
        });
        g.restore();
        if (stones) {                                         // a stone set on the corner itself
          poly(g, [[cx - sx * 1.8, cy - 6.4 - sy * 1.8], [cx + 6.4 - sx * 1.8, cy - sy * 1.8], [cx - sx * 1.8, cy + 6.4 - sy * 1.8], [cx - 6.4 - sx * 1.8, cy - sy * 1.8]]); g.fillStyle = '#120c03'; g.fill();
          gem(g, cx - sx * 1.8, cy - sy * 1.8, 5.4, '#e9c46a'); gem(g, cx - sx * 1.8, cy - sy * 1.8, 3.4, o.house ?? '#2f6be0');
        }
      }
      if (o.sun) sun(g, w / 2, -3, 132, k);
    },
    plate(g, w, h, k, o) {
      const m = h / 2, e = h < 24 ? 7 : 11, hex = (d) => poly(g, [[d * 1.5, m], [e + d * 0.6, d], [w - e - d * 0.6, d], [w - d * 1.5, m], [w - e - d * 0.6, h - d], [e + d * 0.6, h - d]]);
      g.save(); g.shadowColor = 'rgba(0,0,0,0.75)'; g.shadowBlur = 7 * k; g.shadowOffsetY = 2 * k; hex(0); g.fillStyle = '#120c03'; g.fill(); g.restore();
      hex(0.4); g.fillStyle = metal(g, w, h); g.fill();
      hex(2.6); g.fillStyle = '#0a0703'; g.fill();
      hex(3.4); g.fillStyle = grad(g, 0, 0, 0, h, '#2b3f86', '#152152', '#0a1029'); g.fill();
      g.save(); hex(3.4); g.clip(); g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(0, 0, w, h * 0.42); glow(g, w / 2, h, w * 0.5, h * 0.7, o.accent, 0.3); g.restore();
      hex(5.2); g.strokeStyle = 'rgba(246,216,143,0.4)'; g.lineWidth = 0.8; g.stroke();
      const gr = h < 24 ? 3 : 4; gem(g, 0.8, m, gr, '#d8492e'); gem(g, w - 0.8, m, gr, '#d8492e');
    },
    card(g, w, h, k, o) {
      const set = o.sel ? GOLD : BRONZE;
      g.fillStyle = grad(g, 0, 0, 0, h, o.sel ? '#1d3a86' : o.hot ? '#1c2748' : o.locked ? '#0c0d15' : '#151930', o.sel ? '#0f1d49' : o.locked ? '#090a10' : '#0a0c17'); g.fillRect(0, 0, w, h);
      g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
      if (o.sel || o.hot) glow(g, w / 2, 0, w * 0.6, h * 0.8, o.sel ? '#7ab0ff' : o.accent, o.sel ? 0.35 : 0.16);
      if (!o.locked) { g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(0, 0, w, 1.6); }
      g.restore();
      g.globalAlpha = o.locked ? 0.45 : 1;
      g.strokeStyle = '#0a0703'; g.lineWidth = 1; g.strokeRect(0.5, 0.5, w - 1, h - 1);
      g.strokeStyle = metal(g, w, h, set); g.lineWidth = o.sel ? 2 : 1.3; const i = o.sel ? 1.5 : 1.4; g.strokeRect(i, i, w - 2 * i, h - 2 * i);
      if (w > 60 && h > 30) for (const [cx, cy, sx, sy] of [[0, 0, 1, 1], [w, 0, -1, 1], [w, h, -1, -1], [0, h, 1, -1]]) {
        g.save(); g.translate(cx, cy); g.scale(sx, sy); g.fillStyle = o.sel ? '#fff0bf' : '#d9ae55'; g.fillRect(0.6, 0.6, 9, 2); g.fillRect(0.6, 0.6, 2, 9); g.restore();
      }
      if (o.sel && o.accent) { g.globalAlpha = 1; g.fillStyle = o.accent; g.fillRect(3, 3, 3, h - 6); }
    },
    key(g, w, h, k, o) {
      const c = o.c, st = o.state, dis = st === 'disabled', hot = st === 'hover', down = st === 'pressed', t = h < 24 ? 1.3 : 1.9;
      const face = o.look, red = face.edge === '#ff7a70';            // the dangerous one glows red, however main it is
      if (red) o = { ...o, main: false, rim: o.main, accent: '#ff5566' };
      if (!dis) { g.save(); g.shadowColor = o.main ? 'rgba(70,214,255,0.65)' : hot ? rgba(o.accent, 0.6) : 'rgba(0,0,0,0.6)'; g.shadowBlur = (o.main || hot ? 11 : 5) * k; g.shadowOffsetY = o.main || hot ? 0 : 1.5 * k; cut(g, 0, 0, w, h, c); g.fillStyle = '#05060b'; g.fill(); g.restore(); }
      cut(g, 0, 0, w, h, c); g.fillStyle = metal(g, w, h, dis ? DULL : o.main || o.rim || hot || o.on ? GOLD : BRONZE); g.fill();
      cut(g, t, t, w - 2 * t, h - 2 * t, c - t * 0.4); g.fillStyle = '#04050a'; g.fill();
      const q = t + 0.8; cut(g, q, q, w - 2 * q, h - 2 * q, c - q * 0.4);
      g.fillStyle = grad(g, 0, q, 0, h - q, [0, face.a], [0.46, mix(face.a, face.b, 0.55)], [0.5, face.b], [1, mix(face.b, face.a, dis ? 0 : 0.35)]); g.fill();
      g.save(); cut(g, q, q, w - 2 * q, h - 2 * q, c - q * 0.4); g.clip();
      if (dis) weave(g, 0, 0, w, h, 0.05);
      else {
        g.fillStyle = grad(g, 0, q, 0, h * 0.5, `rgba(255,255,255,${o.main ? 0.5 : 0.17})`, `rgba(255,255,255,${o.main ? 0.12 : 0.03})`); g.fillRect(0, q, w, h * 0.5 - q);
        glow(g, w / 2, h, w * 0.55, h * 0.75, face.edge ?? o.accent, down ? 0.1 : hot || o.on ? 0.55 : o.main ? 0.5 : 0.32);
        g.fillStyle = `rgba(255,255,255,${o.main ? 0.85 : 0.3})`; g.fillRect(0, q, w, 0.8);
        if (face.edge && !o.main) { g.fillStyle = face.edge; g.globalAlpha = hot || o.on ? 1 : 0.8; g.fillRect(0, h - q - 1.6, w, 1.6); g.globalAlpha = 1; }
        if (down) { g.fillStyle = grad(g, 0, 0, 0, h * 0.5, 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0)'); g.fillRect(0, 0, w, h * 0.5); }
      }
      if (o.slot) { g.fillStyle = o.main ? 'rgba(3,60,86,0.20)' : 'rgba(0,0,0,0.32)'; g.fillRect(0, 0, o.slot, h); g.fillStyle = dis ? '#3a3222' : metal(g, 2, h, o.main || hot ? GOLD : BRONZE); g.fillRect(o.slot, 0, 1.1, h); }
      g.restore();
    },
    row(g, w, h, k, o) {
      const dis = o.state === 'disabled', hot = o.state === 'hover', c = Math.min(9, h * 0.24), tone = o.tone ?? '#ffb020';
      if (!dis) { g.save(); g.shadowColor = hot ? rgba(tone, 0.6) : 'rgba(0,0,0,0.55)'; g.shadowBlur = (hot ? 11 : 4) * k; g.shadowOffsetY = hot ? 0 : 1.5 * k; cut(g, 0, 0, w, h, c); g.fillStyle = '#05060b'; g.fill(); g.restore(); }
      cut(g, 0, 0, w, h, c); g.fillStyle = metal(g, w, h, dis ? DULL : hot ? GOLD : BRONZE); g.fill();
      cut(g, 1.5, 1.5, w - 3, h - 3, c - 0.6); g.fillStyle = '#04050a'; g.fill();
      cut(g, 2.2, 2.2, w - 4.4, h - 4.4, c - 0.9); g.fillStyle = grad(g, 0, 2, 0, h - 2, ...(dis ? ['#141722', '#0c0e15'] : hot ? ['#2c4483', '#132149'] : ['#1b2347', '#0c1024'])); g.fill();
      g.save(); cut(g, 2.2, 2.2, w - 4.4, h - 4.4, c - 0.9); g.clip();
      if (dis) weave(g, 0, 0, w, h, 0.05);
      else {
        g.fillStyle = grad(g, 0, 2, 0, h * 0.5, 'rgba(255,255,255,0.12)', 'rgba(255,255,255,0.02)'); g.fillRect(0, 2, w, h * 0.5 - 2);
        g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(0, 2.2, w, 0.8);
        if (hot || o.tone) glow(g, w * 0.5, h, w * 0.5, h * 0.9, tone, hot ? 0.45 : 0.22);
        if (o.tone) { g.fillStyle = o.tone; g.globalAlpha = hot ? 1 : 0.8; g.fillRect(0, h - 3.9, w, 1.6); g.globalAlpha = 1; }
      }
      g.fillStyle = 'rgba(0,0,0,0.34)'; g.fillRect(0, 0, o.slot, h); g.fillStyle = dis ? '#3a3222' : metal(g, 2, h, hot ? GOLD : BRONZE); g.fillRect(o.slot, 0, 1.1, h);
      g.restore();
    },
    bubble(g, w, h, k, o) {
      const at = o.at, shape = (d) => {
        g.beginPath(); g.moveTo(-d, -d); g.lineTo(w + d, -d); g.lineTo(w + d, h + d);
        if (o.tail === 'down') { g.lineTo(at + 10 + d * 0.4, h + d); g.lineTo(at, h + 12 + d * 1.5); g.lineTo(at - 10 - d * 0.4, h + d); }
        g.lineTo(-d, h + d);
        if (o.tail === 'left') { g.lineTo(-d, at + 9 + d * 0.4); g.lineTo(-12 - d * 1.5, at); g.lineTo(-d, at - 9 - d * 0.4); }
        g.closePath();
      };
      g.save(); g.shadowColor = 'rgba(0,0,0,0.75)'; g.shadowBlur = 12 * k; g.shadowOffsetY = 3 * k; shape(2.6); g.fillStyle = '#120c03'; g.fill(); g.restore();
      shape(1.8); g.fillStyle = metal(g, w, h); g.fill();
      shape(-0.2); g.fillStyle = '#0a0703'; g.fill();
      shape(-1); g.fillStyle = grad(g, 0, 0, 0, h, '#1c2347', '#0e1124', '#080a13'); g.fill();
      g.save(); shape(-1); g.clip(); glow(g, w / 2, 0, w * 0.6, h * 0.8, o.accent, 0.18); g.restore();
      g.strokeStyle = rgba(o.accent, 0.42); g.lineWidth = 0.9; g.strokeRect(3.6, 3.6, w - 7.2, h - 7.2);
      for (const [cx, cy] of [[0, 0], [w, 0], [w, h], [0, h]]) { gem(g, cx, cy, 5.4, '#120c03'); gem(g, cx, cy, 4.4, '#e9c46a'); gem(g, cx, cy, 2.6, '#2f6be0'); }
    },
    field(g, w, h, k, o) {
      g.fillStyle = '#120c03'; g.fillRect(-1.4, -1.4, w + 2.8, h + 2.8);
      g.fillStyle = grad(g, 0, 0, 0, h, '#03050a', '#0a1020'); g.fillRect(0, 0, w, h);
      g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip(); innerShadow(g, 0, 0, w, h, 7, 0.75); glow(g, w / 2, h, w * 0.5, h * 0.8, o.accent, 0.3); g.restore();
      g.strokeStyle = metal(g, w, h); g.lineWidth = 1.7; g.strokeRect(-0.2, -0.2, w + 0.4, h + 0.4);
      g.strokeStyle = rgba(o.accent, 0.55); g.lineWidth = 0.8; g.strokeRect(2.6, 2.6, w - 5.2, h - 5.2);
    },
    holder(g, w, h) {
      g.fillStyle = '#120c03'; g.fillRect(-1.2, -1.2, w + 2.4, h + 2.4);
      g.fillStyle = '#06070d'; g.fillRect(0, 0, w, h);
      g.strokeStyle = metal(g, w, h, BRONZE); g.lineWidth = 1.3; g.strokeRect(-0.1, -0.1, w + 0.2, h + 0.2);
      for (const x of [-1.6, w - 1.2]) { g.fillStyle = grad(g, 0, -1.6, 0, h + 1.6, '#fff0bf', '#d9ab4c', '#7a5719'); g.fillRect(x, -1.6, 2.8, h + 3.2); }      // a cap at both ends
    },
    socket(g, w, h, k) {
      const r = w / 2, disc = (q, c) => { g.beginPath(); g.arc(r, r, q, 0, Math.PI * 2); g.fillStyle = c; g.fill(); };
      g.save(); g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 4 * k; disc(r, '#120c03'); g.restore();
      disc(r - 0.7, metal(g, w, h)); disc(r - 2.2, '#0a0703'); disc(r - 2.8, grad(g, 0, 0, 0, h, '#22306b', '#0c1230'));
    },
    rail(g, w, h) {
      g.fillStyle = '#0a0703'; g.fillRect(0, 0, w, 6);
      g.fillStyle = grad(g, 0, 0, w, 0, ...GOLD, ...GOLD); g.fillRect(0, 1, w, 2.4);
      g.fillStyle = 'rgba(255,248,220,0.6)'; g.fillRect(0, 1, w, 0.6);
      g.fillStyle = '#5a4117'; g.fillRect(0, 4.8, w, 0.8);
    },
  };

  const SETS = { A };

  /* ── what the kit calls ── */
  /* the regolith palette filters what is painted on the screen, not a kept picture: there the plain lines stay */
  const on = () => typeof UIKit !== 'undefined' && !!UIKit.SKIN?.on && !!SETS[UIKit.SKIN.trim] && !(typeof Palette !== 'undefined' && Palette.on?.());
  const T = () => SETS[UIKit.SKIN.trim];
  const id = () => UIKit.SKIN.trim;
  function panel(ctx, x, y, w, h, o = {}) {
    /* the moulding stands outside its pane: two pixels in, so windows 14 px apart keep a clear gap (jj 23.12: „ramki … za blisko
       siebie”); `tight`: windows closer than that, or many side by side — four in, short corners, no stones */
    const tight = !!o.tight, i = tight ? 4 : 2;
    x += i; y += i; w -= 2 * i; h -= 2 * i;
    const q = { accent: hex6(o.accent), house: o.house ? hex6(o.house) : null, glass: o.glass ?? 0.82, title: !!o.title, tight, sun: o.sun !== false && !tight && (o.glass ?? 0.82) > 0 && !o.title && w >= 270 && h >= 390 };
    sprite(ctx, `p${id()}|${q.accent}|${q.house}|${q.glass}|${+q.title}${+q.sun}${+tight}`, x, y, w, h, 26, (g, W, H, k) => T().panel(g, W, H, k, q));
  }
  function plate(ctx, x, y, w, h, o = {}) {
    const q = { accent: hex6(o.accent) };
    sprite(ctx, `t${id()}|${q.accent}`, x, y, w, h, 12, (g, W, H, k) => T().plate(g, W, H, k, q));
  }
  /** A colour as ink on a plate's blue enamel: the dark ones (red, violet) a shade lighter, or the word sinks into it. */
  function ink(col) {
    const c = hex6(col), n = parseInt(c.slice(1), 16), lum = 0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
    return lum >= 165 ? c : mix(c, '#ffffff', Math.min(0.42, (165 - lum) / 165 * 0.9));
  }
  function card(ctx, x, y, w, h, o = {}) {
    const q = { accent: hex6(o.accent), sel: !!o.sel, hot: !!o.hot && !o.sel, locked: !!o.locked };
    sprite(ctx, `c${id()}|${q.accent}|${+q.sel}${+q.hot}${+q.locked}`, x, y, w, h, 2, (g, W, H, k) => T().card(g, W, H, k, q));
  }
  /** `look`: UIKit.keyLook's glass, edge and ink; `slot`: the px kept at the left for the icon (0: none). */
  function key(ctx, x, y, w, h, o = {}) {
    const q = { accent: hex6(o.accent), state: o.state ?? 'normal', main: !!o.main, on: !!o.on, look: { ...o.look, edge: o.look?.edge ? hex6(o.look.edge) : null }, slot: o.slot ?? 0, c: Math.min(12, h * 0.26, w * 0.2) };
    sprite(ctx, `k${id()}|${q.accent}|${q.state}|${+q.main}${+q.on}|${q.look.a}${q.look.b}|${q.slot}`, x, y, w, h, 16, (g, W, H, k) => T().key(g, W, H, k, q));
  }
  /** `slot`: how wide the setting of its number is. */
  function row(ctx, x, y, w, h, o = {}) {
    const q = { state: o.state ?? 'normal', tone: o.tone ? hex6(o.tone) : null, slot: o.slot ?? 37 };
    sprite(ctx, `w${id()}|${q.state}|${q.tone}|${q.slot}`, x, y, w, h, 14, (g, W, H, k) => T().row(g, W, H, k, q));
  }
  /** `tail` 'down' | 'left' | 'none'; `at`: how far along its side the tail stands. */
  function bubble(ctx, x, y, w, h, o = {}) {
    const q = { accent: hex6(o.accent), tail: o.tail ?? 'none', at: Math.round(o.at ?? 0) };
    sprite(ctx, `b${id()}|${q.accent}|${q.tail}${q.at}`, x, y, w, h, 24, (g, W, H, k) => T().bubble(g, W, H, k, q));
  }
  function field(ctx, x, y, w, h, o = {}) {
    const q = { accent: hex6(o.accent) };
    sprite(ctx, `f${id()}|${q.accent}`, x, y, w, h, 4, (g, W, H, k) => T().field(g, W, H, k, q));
  }
  function holder(ctx, x, y, w, h) { sprite(ctx, `h${id()}`, x, y, w, h, 4, (g, W, H, k) => T().holder(g, W, H, k)); }
  function socket(ctx, cx, cy, d) { sprite(ctx, `s${id()}`, cx - d / 2, cy - d / 2, d, d, 6, (g, W, H, k) => T().socket(g, W, H, k)); }
  function rail(ctx, x, y, w) { sprite(ctx, `r${id()}`, x, y, w, 6, 0, (g, W, H, k) => T().rail(g, W, H, k)); }

  /* THE BAND OVER A ROOM AND THE FOOT UNDER IT: their plates in the same metal (the pictures of 379 are flat gold) */
  const HEAD = [[17, 6, 300, 36], [338, 6, 677, 36], [1038, 6, 227, 36]];
  function band(ctx, x, y, w, h, top, bottom) { const q = ctx.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, top); q.addColorStop(1, bottom); ctx.fillStyle = q; ctx.fillRect(x, y, w, h); }
  function header(ctx, W, h, accent) {
    band(ctx, 0, 0, W, h, '#12152a', '#06070d');
    HEAD.forEach(([x, y, w, hh]) => panel(ctx, x, y, w, hh, { accent, glass: 0.9 }));
    rail(ctx, 0, h - 11, W);
  }
  function footer(ctx, y, W, h, accent, keeper, brief) {
    band(ctx, 0, y, W, h, '#10132a', '#05060b');
    rail(ctx, 0, y - 2, W);
    panel(ctx, keeper.x, keeper.y, keeper.w - 6, keeper.h, { accent, glass: 0.9 });      // the stones on their corners clear of each other
    panel(ctx, brief.x + 4, brief.y, brief.w - 6, brief.h, { accent: '#4db8ff', glass: 0.9 });
  }

  return { on, ink, panel, plate, card, key, row, bubble, field, holder, socket, rail, header, footer, SETS, sprite, hex6,
           get kept() { return _kept.size; }, get pixels() { return _px; }, KEEP, BUDGET, clear: () => { _kept.clear(); _px = 0; } };
})();
