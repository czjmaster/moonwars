'use strict';
/* ============================================================
   THE SHIP'S CONSOLE, BY YARD (update196)
   ============================================================

   jj, 4.11: "każda ma w sobie coś fajnego — zróbmy po prostu każdy inny
   panel do każdego rodzaju korporacyjnego statku" — then, on the second
   mock-up: "paipy i info najlepiej wyglądają u Terry" (one standard for
   the pips and the numbers, a yard changes the frame) and, on the third:
   "liczniki pod korpo, nie białe; mniejsze odległości; lampki
   ostrzegawcze (ogień, wyciek…); zbiorniki cienkie, a licznik obok
   swojego zbiornika; motyw dla każdej stoczni — animacja".

   So every hull's console is drawn from the same rows by renderer.js —
   the hull strip, the module columns (lit in the module's own colour,
   the medbay WHITE), the reactor bar — and THIS file dresses it:

     · the FRAME of the yard that built her (Terra copper with screws,
       Pegasus steel blue, Aquarius navy enamel with a teal stripe,
       Phoenix gunmetal with cut corners, rivets and hazard tape);
     · the INSTRUMENTS in the yard's colours — a dark face, its ink, its
       rim; each tank thin, its gauge right beside it, its litres under;
     · the WARNING LAMPS — under the gauge they belong to (LEAK, LOW,
       BURN, HOT, LOW O₂, BREACH) and a WARN block (FIRE, BOARD, PESTS,
       HULL); a live danger flashes, a state just glows;
     · the yard's PIECE, animated: Terra's reactor turbine, Pegasus'
       shield scope, Aquarius' vitals (the hull's pulse), Phoenix' radar.

   And the crew's little HEART (`drawHeart`, `bpm`): on every card in the
   list, beating slow when he is well, fast when he is hurt, ragged when
   he is dying, a flat line when he is gone.

   Nothing here decides anything: `readings(ship)` only reads the ship,
   the drawers only draw what they are handed.
   ============================================================ */

const ShipConsole = (() => {
  const TAU = Math.PI * 2;

  /** The module's own colour on its pips — the medbay white (jj). */
  const MOD_COL = {
    engines: '#1aff8c', shields: '#4db8ff', piloting: '#ffd700', oxygen: '#8fd4ff', medbay: '#f2f6fa',
    weapons: '#ff7c20', cloaking: '#cc44ff', autorepair: '#7dff9a', artillery: '#ff5566', carbonite: '#9fe4ff',
    sensors: '#c8a8ff', doors: '#c8d0dc', teleporter: '#ff9adf', drones: '#ffe08a', mind: '#e08aff',
    hacking: '#8aff6a', tractor: '#5fe8ff', hangar: '#9fb8ff',
  };
  function modColor(type) { return MOD_COL[type] ?? '#ffb020'; }

  /** The yards: the frame, the instruments' colours, the piece. */
  const YARDS = {
    terra:    { label: 'TERRA', motif: 'turbine', f0: '#3a2a1e', f1: '#1c140e', edge: '#8a5a32', screws: true, well: '#14100c', pipe: ['#5a2e14', '#b8703c', '#f2b07a'],
                dial: { face: '#20160e', ink: '#ffb060', rim: '#a8703a', needle: '#ff7a2a', unit: '#ffc890' }, lampOff: '#2a1e14', box: '#0e0a06' },
    pegasus:  { label: 'PEGASUS', motif: 'shield', f0: '#2a3846', f1: '#141a22', edge: '#7a9ab4', screws: true, radius: 10, well: '#0a1018', pipe: ['#2a3a4c', '#7f9cb8', '#d4e6f4'],
                dial: { face: '#08141e', ink: '#8fdcff', rim: '#7a9ab4', needle: '#e8f4ff', unit: '#bfe8ff' }, lampOff: '#16202a', box: '#060c12' },
    aquarius: { label: 'AQUARIUS', motif: 'vitals', f0: '#24426e', f1: '#10203a', edge: '#5c8ccc', radius: 12, stripe: '#1fb8c8', well: '#0a1628', pipe: ['#16304e', '#4a84b4', '#a6d8f6'],
                dial: { face: '#0a1a2c', ink: '#5fe8d8', rim: '#5c8ccc', needle: '#f2f6fa', unit: '#a8f4ea' }, lampOff: '#142236', box: '#06101c', manCol: '#1fe0d0' },
    phoenix:  { label: 'PHOENIX', motif: 'radar', f0: '#2e1c1a', f1: '#120c0b', edge: '#8a3a2a', chamfer: true, rivets: '#5a3a34', hazard: true, labelCol: '#ff6a50', well: '#120c0a', pipe: ['#4a1812', '#a24632', '#e8906c'],
                dial: { face: '#160c0a', ink: '#ffcf8a', rim: '#7a3424', needle: '#ff5a2a', unit: '#ffcf8a' }, lampOff: '#2a1614', box: '#0c0606', manCol: '#ffb020' },
  };

  /** …and nobody's yard: a hull that flies for the Crime Syndicate (update383) — black iron, its red, its skull on the plate. */
  const CRIME_YARD = { label: 'CRIME SYNDICATE', logo: 'crime', motif: 'radar', f0: '#2c0f12', f1: '#0c0608', edge: '#b8262c', chamfer: true, rivets: '#6a2a2e', labelCol: '#ff5a5a', well: '#12080a', pipe: ['#3a0e12', '#8a262c', '#e07a7a'],
    dial: { face: '#14080a', ink: '#ff9a9a', rim: '#7a2428', needle: '#ff3b3b', unit: '#ffb0b0' }, lampOff: '#2a1416', box: '#0c0506', manCol: '#ffb020' };

  /** Which yard built her — the one in her layout; a hull nobody built
   *  wears Pegasus on our side and Phoenix on theirs. */
  function yardOf(ship) {
    const b = (typeof hullBuilder === 'function') ? hullBuilder(ship?.layoutKey) : null;
    return YARDS[b] ? b : (ship?.isPlayer ? 'pegasus' : 'phoenix');
  }
  function yard(ship) { return typeof Commander !== 'undefined' && Commander.isSyndicate?.(ship) ? CRIME_YARD : YARDS[yardOf(ship)]; }

  const now = () => (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
  const flash = (t, hz = 2.2) => Math.sin(t * TAU * hz) > -0.2;

  /* ── THE FRAME ─────────────────────────────────────────── */
  function _oct(ctx, x, y, w, h, k) {
    ctx.beginPath(); ctx.moveTo(x + k, y); ctx.lineTo(x + w - k, y); ctx.lineTo(x + w, y + k); ctx.lineTo(x + w, y + h - k);
    ctx.lineTo(x + w - k, y + h); ctx.lineTo(x + k, y + h); ctx.lineTo(x, y + h - k); ctx.lineTo(x, y + k); ctx.closePath();
  }
  function _screw(ctx, x, y) {
    ctx.fillStyle = '#3a4252'; ctx.fillRect(x - 2, y - 2, 4, 4);
    ctx.fillStyle = '#1a1f28'; ctx.fillRect(x - 1, y - 1, 2, 2);
    ctx.fillStyle = '#59637a'; ctx.fillRect(x - 2, y, 4, 1);
  }
  /** The plate the console sits on, in the yard's dress, and its name on the top edge. */
  function drawFrame(ctx, x, y, w, h, Y, opts = {}) {
    ctx.save();
    const gr = ctx.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, Y.f0); gr.addColorStop(1, Y.f1);
    ctx.globalAlpha = opts.alpha ?? 0.94;
    ctx.fillStyle = gr;
    if (Y.chamfer) _oct(ctx, x, y, w, h, 12); else { ctx.beginPath(); ctx.roundRect(x, y, w, h, Y.radius ?? 6); }
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = Y.edge; ctx.lineWidth = Y.chamfer ? 1.5 : 1; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(x + 6, y + 3, w - 12, 1);
    if (Y.screws) { _screw(ctx, x + 6, y + 6); _screw(ctx, x + w - 6, y + 6); _screw(ctx, x + 6, y + h - 6); _screw(ctx, x + w - 6, y + h - 6); }
    if (Y.rivets) {
      ctx.fillStyle = Y.rivets;
      [[x + 22, y + 4], [x + w - 22, y + 4], [x + 4, y + h / 2], [x + w - 4, y + h / 2]].forEach(([rx, ry]) => { ctx.beginPath(); ctx.arc(rx, ry, 2, 0, TAU); ctx.fill(); });
    }
    if (opts.pipe) {                     // ours (update318b): the pipe along the foot, its flanges, the seam, lamps on the top edge
      if (opts.split) {
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(opts.split, y + 7, 2, h - 17);
        ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(opts.split + 2, y + 7, 1, h - 17);
      }
      drawPipe(ctx, x + 6, y + h - 8, w - 12, Y, opts.flanges ?? [], opts.lit !== false);
      (opts.lamps ?? []).forEach(lx => {
        ctx.fillStyle = '#05070a'; ctx.fillRect(lx - 5, y - 1, 10, 4);
        ctx.fillStyle = opts.lit !== false ? '#ffb020' : '#3a2a14'; ctx.fillRect(lx - 4, y, 8, 2);
        if (opts.lit !== false) { ctx.fillStyle = 'rgba(255,176,32,0.18)'; ctx.fillRect(lx - 7, y + 2, 14, 3); }
      });
    }
    if (Y.stripe && !opts.pipe) { ctx.fillStyle = Y.stripe; ctx.fillRect(x + 16, y + h - 6, w - 32, 2); }
    if (Y.hazard && !opts.pipe) {
      ctx.save(); ctx.beginPath(); ctx.rect(x + 14, y + h - 7, w - 28, 4); ctx.clip();
      ctx.fillStyle = '#f0b400';
      for (let hx = x; hx < x + w; hx += 12) { ctx.beginPath(); ctx.moveTo(hx, y + h - 3); ctx.lineTo(hx + 4, y + h - 7); ctx.lineTo(hx + 10, y + h - 7); ctx.lineTo(hx + 6, y + h - 3); ctx.fill(); }
      ctx.restore();
    }
    if (opts.label !== false) {
      const L = Y.label, mark = Y.logo && typeof UIKit !== 'undefined' ? 16 : 0, pw = L.length * 6 + 14;
      ctx.fillStyle = '#0c0f15'; ctx.fillRect(x + w / 2 - pw / 2, y - 5, pw, 10);
      ctx.strokeStyle = Y.edge; ctx.lineWidth = 1; ctx.strokeRect(x + w / 2 - pw / 2 + 0.5, y - 4.5, pw - 1, 9);
      ctx.font = 'bold 7px Share Tech Mono, monospace'; ctx.textAlign = 'center';
      ctx.fillStyle = Y.labelCol ?? '#8a96ac'; ctx.fillText(L, x + w / 2, y + 2.5);
      if (mark) { UIKit.logo(ctx, Y.logo, x + w / 2 - pw / 2 - 9, y + 1, mark); UIKit.logo(ctx, Y.logo, x + w / 2 + pw / 2 + 9, y + 1, mark); }
      ctx.textAlign = 'left';
    }
    ctx.restore();
  }

  /** A PIPE IN THE YARD'S METAL (update318b, jj's mock-up: „połączone jest to fajnie"): a tube lit along its top, a flange
   *  at each x of `flanges` with its two bolts and a small lamp (amber while the ship has power). */
  function drawPipe(ctx, x, y, w, Y, flanges = [], lit = true, th = 5) {
    const [dk, md, lt] = Y.pipe ?? ['#2a2f38', '#6a7488', '#c8d0dc'];
    ctx.save();
    const g = ctx.createLinearGradient(0, y, 0, y + th);
    g.addColorStop(0, md); g.addColorStop(0.3, lt); g.addColorStop(0.65, md); g.addColorStop(1, dk);
    ctx.fillStyle = g; ctx.fillRect(x, y, w, th);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x, y + th, w, 1);
    flanges.forEach(fx => {
      ctx.fillStyle = dk; ctx.fillRect(fx - 3, y - 2, 6, th + 4);
      ctx.fillStyle = md; ctx.fillRect(fx - 2, y - 2, 4, 1); ctx.fillRect(fx - 2, y + th + 1, 4, 1);
      ctx.fillStyle = lit ? '#ffb020' : '#3a2a14'; ctx.fillRect(fx - 1, y + 1, 2, th - 2);
    });
    ctx.restore();
  }
  /** A ROUND GAUGE AS IN jj's MOCK-UP (update318b): a metal bezel, a dark face, a thick neon arc for what it reads (it
   *  glows), its red zone dim on the track, the reading in big digits in the middle, its name in the gap at the foot.
   *  Returns the angle the arc ends at. */
  function drawArcGauge(ctx, cx, cy, r, f, col, Y, o = {}) {
    const A0 = Math.PI * 0.75, A1 = Math.PI * 2.25, ff = Math.max(0, Math.min(1, f || 0)), [dk, md, lt] = Y.pipe ?? ['#2a2f38', '#6a7488', '#c8d0dc'];
    ctx.save();
    const b = ctx.createLinearGradient(0, cy - r - 2, 0, cy + r + 2);
    b.addColorStop(0, lt); b.addColorStop(0.5, md); b.addColorStop(1, dk);
    ctx.fillStyle = b; ctx.beginPath(); ctx.arc(cx, cy, r + 2, 0, TAU); ctx.fill();
    ctx.fillStyle = Y.dial.face; ctx.beginPath(); ctx.arc(cx, cy, r - 0.5, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.beginPath(); ctx.arc(cx, cy - r * 0.35, r * 0.62, Math.PI, TAU); ctx.fill();   // the glass
    const rr = r - 4.5, lw = o.lw ?? Math.max(2.5, r * 0.17);
    ctx.lineWidth = lw; ctx.lineCap = 'butt';
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.beginPath(); ctx.arc(cx, cy, rr, A0, A1); ctx.stroke();
    if (o.red) {
      ctx.strokeStyle = 'rgba(224,48,62,0.3)'; ctx.beginPath();
      if (o.redHi) ctx.arc(cx, cy, rr, A1 - (A1 - A0) * o.red, A1); else ctx.arc(cx, cy, rr, A0, A0 + (A1 - A0) * o.red);
      ctx.stroke();
    }
    const a = A0 + (A1 - A0) * ff;
    if (ff > 0.002) {
      ctx.shadowColor = col; ctx.shadowBlur = 6; ctx.strokeStyle = col;
      ctx.beginPath(); ctx.arc(cx, cy, rr, A0, a); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, lw * 0.38, 0, TAU); ctx.fill();   // its tip
    }
    ctx.textAlign = 'center';
    if (o.value != null) { ctx.font = `bold ${o.px ?? 8.5}px Share Tech Mono, monospace`; ctx.fillStyle = o.ink ?? '#eef4fa'; ctx.fillText(o.value, cx, cy + 3); }
    if (o.label) { ctx.font = 'bold 6px Share Tech Mono, monospace'; ctx.fillStyle = col; ctx.fillText(o.label, cx, cy + r - 1.5); }
    ctx.textAlign = 'left';
    ctx.restore();
    return a;
  }

  /* ── THE INSTRUMENTS ───────────────────────────────────── */
  /** A gauge in the yard's colours: the face, its ink, its rim, the red zone, the needle. */
  function drawDial(ctx, cx, cy, r, f, D, o = {}) {
    const A0 = Math.PI * 0.75, A1 = Math.PI * 2.25;
    ctx.fillStyle = '#0a0c10'; ctx.beginPath(); ctx.arc(cx, cy, r + 2.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = D.rim; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(cx, cy, r + 1.2, 0, TAU); ctx.stroke();
    ctx.fillStyle = D.face; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
    if (o.red != null) {
      ctx.strokeStyle = '#e0303e'; ctx.lineWidth = r > 12 ? 2.5 : 1.8; ctx.beginPath();
      ctx.arc(cx, cy, r * 0.76, o.redHi ? A0 + (A1 - A0) * (1 - o.red) : A0, o.redHi ? A1 : A0 + (A1 - A0) * o.red); ctx.stroke();
    }
    ctx.strokeStyle = D.ink; ctx.lineWidth = 1;
    const ticks = r > 12 ? 8 : 4;
    for (let k = 0; k <= ticks; k++) {
      const a = A0 + (A1 - A0) * k / ticks, l = k % 2 ? 0.8 : 0.66;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r * l, cy + Math.sin(a) * r * l); ctx.lineTo(cx + Math.cos(a) * r * 0.92, cy + Math.sin(a) * r * 0.92); ctx.stroke();
    }
    if (r > 12) {
      ctx.font = 'bold 6px Share Tech Mono, monospace'; ctx.textAlign = 'center'; ctx.fillStyle = D.ink;
      (r >= 18 ? o.marks ?? [] : []).forEach(([t, fr]) => { const a = A0 + (A1 - A0) * fr; ctx.fillText(t, cx + Math.cos(a) * r * 0.46, cy + Math.sin(a) * r * 0.46 + 2.5); });
      if (o.label) { ctx.font = 'bold 5.5px Share Tech Mono, monospace'; ctx.fillText(o.label, cx, cy + r * 0.72); }
      ctx.textAlign = 'left';
    }
    const a = A0 + (A1 - A0) * Math.max(0, Math.min(1, f));
    ctx.strokeStyle = D.needle; ctx.lineWidth = r > 12 ? 1.6 : 1.2;
    ctx.beginPath(); ctx.moveTo(cx - Math.cos(a) * r * 0.15, cy - Math.sin(a) * r * 0.15); ctx.lineTo(cx + Math.cos(a) * r * 0.86, cy + Math.sin(a) * r * 0.86); ctx.stroke();
    ctx.fillStyle = D.rim; ctx.beginPath(); ctx.arc(cx, cy, r > 12 ? 2.2 : 1.5, 0, TAU); ctx.fill();
    return a;
  }
  /** A number in a little dark window under its gauge. */
  function drawReadout(ctx, cx, y, txt, Y, col, w = 38) {
    ctx.fillStyle = Y.box; ctx.fillRect(cx - w / 2, y, w, 10);
    ctx.font = 'bold 7.5px Share Tech Mono, monospace'; ctx.textAlign = 'center';
    ctx.fillStyle = col ?? Y.dial.unit; ctx.fillText(txt, cx, y + 8);
    ctx.textAlign = 'left';
  }
  /* EVERY LAMP ITS PICTURE (update319, jj 8.12 19:07: „te napisy HOT, LEAK itd., aby też ikonkę miały do tego"): a small
     pictogram before the word — the game's own icons where it has one (fire, a breach, a fight, the hull, air, plague),
     drawn here where it has not (a drop, a falling gauge, a thermometer, their burn's chevrons). */
  const LAMP_ICON = { LEAK: 'drop', LOW: 'low', HOT: 'hot', BURN: 'burn', 'LOW O₂': 'air', BREACH: 'breach', BRCH: 'breach',
                      FIRE: 'fire', BOARD: 'fight', PESTS: 'plague', HULL: 'hull' };
  function drawLampIcon(ctx, kind, x, y, s, col) {
    ctx.save();
    ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 1;
    const cx = x + s / 2;
    if (kind === 'drop') {                                   // a drop
      ctx.beginPath(); ctx.moveTo(cx, y); ctx.quadraticCurveTo(x + s, y + s * 0.62, cx, y + s); ctx.quadraticCurveTo(x, y + s * 0.62, cx, y); ctx.fill();
    } else if (kind === 'low') {                             // the level falling to its floor
      ctx.fillRect(cx - 0.6, y, 1.2, s * 0.55);
      ctx.beginPath(); ctx.moveTo(x + 1, y + s * 0.45); ctx.lineTo(x + s - 1, y + s * 0.45); ctx.lineTo(cx, y + s * 0.8); ctx.closePath(); ctx.fill();
      ctx.fillRect(x, y + s - 1, s, 1);
    } else if (kind === 'hot') {                             // a thermometer
      ctx.fillRect(cx - 0.8, y, 1.6, s * 0.7);
      ctx.beginPath(); ctx.arc(cx, y + s * 0.78, s * 0.24, 0, TAU); ctx.fill();
      ctx.fillRect(cx + 1.3, y + 1, 1.2, 0.8); ctx.fillRect(cx + 1.3, y + 3, 1.2, 0.8);
    } else if (kind === 'burn') {                            // their drive at full: two chevrons
      [0, s * 0.42].forEach(dx => { ctx.beginPath(); ctx.moveTo(x + dx, y + 0.5); ctx.lineTo(x + dx + s * 0.45, y + s / 2); ctx.lineTo(x + dx, y + s - 0.5); ctx.lineTo(x + dx + s * 0.22, y + s / 2); ctx.closePath(); ctx.fill(); });
    } else if (typeof Renderer !== 'undefined' && Renderer.drawStatIcon) {
      Renderer.drawStatIcon(ctx, kind, x - 0.5, y - 0.5, s + 1, col);
    }
    ctx.restore();
  }
  /** A warning lamp: off, glowing (`true`) or flashing (`'flash'`). Returns whether it is lit now. */
  function drawLamp(ctx, x, y, w, label, on, col, Y, t = now()) {
    const lit = on === 'flash' ? flash(t) : !!on;
    ctx.fillStyle = '#05070a'; ctx.fillRect(x, y, w, 11);
    ctx.fillStyle = lit ? col : Y.lampOff; ctx.fillRect(x + 1, y + 1, w - 2, 9);
    if (lit) {
      ctx.save(); ctx.shadowColor = col; ctx.shadowBlur = 7; ctx.fillStyle = col; ctx.fillRect(x + 1, y + 1, w - 2, 9); ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(x + 2, y + 2, w - 4, 1);
    }
    const ink = lit ? '#14080a' : '#4f5768', ic = LAMP_ICON[label], icon = ic && w >= 22 ? 6 : 0;
    if (icon) drawLampIcon(ctx, ic, x + 2.5, y + 2.5, icon, ink);
    ctx.font = 'bold 6px Share Tech Mono, monospace'; ctx.textAlign = 'center';
    ctx.fillStyle = ink; ctx.fillText(label, x + (icon ? icon + 2.5 : 0) + (w - (icon ? icon + 2.5 : 0)) / 2, y + 8.5);     // a dark lamp says little (update318)
    ctx.textAlign = 'left';
    _lamps.push({ label, on: !!on, flashing: on === 'flash', x, y, w, h: 11 });
    return lit;
  }
  /** A thin air bottle: valve, shoulder, the gas as a pale column; a leak puffs from the valve. */
  function drawBottle(ctx, x, y, w, h, f, t, leak) {
    ctx.fillStyle = '#8a96ac'; ctx.fillRect(x + w / 2 - 1.5, y - 4, 3, 3);
    ctx.fillStyle = '#c8d0dc'; ctx.fillRect(x + w / 2 - 2.5, y - 5, 5, 1.5);
    ctx.fillStyle = '#2a3242'; ctx.beginPath(); ctx.roundRect(x - 1.5, y - 1.5, w + 3, h + 3, [w / 2 + 1.5, w / 2 + 1.5, 2, 2]); ctx.fill();
    ctx.fillStyle = '#0c1420'; ctx.beginPath(); ctx.roundRect(x, y, w, h, [w / 2, w / 2, 1, 1]); ctx.fill();
    const ff = Math.max(0, Math.min(1, f)), lv = y + h - (h - 3) * ff;
    const gr = ctx.createLinearGradient(x, 0, x + w, 0);
    gr.addColorStop(0, '#5aa8d8'); gr.addColorStop(0.5, '#b8e4ff'); gr.addColorStop(1, '#4a90c0');
    ctx.fillStyle = gr; ctx.fillRect(x + 1, lv, w - 2, y + h - lv - 1);
    ctx.fillStyle = '#e8f6ff'; ctx.fillRect(x + 1, Math.round(lv), w - 2, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(x + 1, y + 4, 1, h - 6);
    if (ff < 0.25) { ctx.fillStyle = '#e0303e'; ctx.fillRect(x, y + h - 3, w, 2); }
    if (leak) for (let k = 0; k < 3; k++) {
      const p = (t * 1.4 + k / 3) % 1;
      ctx.fillStyle = `rgba(200,230,255,${0.6 * (1 - p)})`;
      ctx.beginPath(); ctx.arc(x + w / 2 + 4 + p * 9, y - 5 - p * 5, 1 + p * 2.5, 0, TAU); ctx.fill();
    }
  }
  /** A thin sight glass of liquid He2: the surface rocks, bubbles rise; a leak drips. */
  function drawGlass(ctx, x, y, w, h, f, t, leak) {
    ctx.fillStyle = '#2a3242'; ctx.fillRect(x - 1.5, y - 1.5, w + 3, h + 3);
    ctx.fillStyle = '#10161f'; ctx.fillRect(x, y, w, h);
    const ff = Math.max(0, Math.min(1, f)), low = ff < 0.25, lvl = y + h - h * ff;
    const gr = ctx.createLinearGradient(0, lvl, 0, y + h);
    gr.addColorStop(0, low ? '#ffd27a' : '#ff9aa6'); gr.addColorStop(1, low ? '#8a5a10' : '#a8233a');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(x, y + h);
    for (let k = 0; k <= w; k++) ctx.lineTo(x + k, lvl + Math.sin(k * 0.9 + t * 4) * 0.9);
    ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.fill();
    for (let k = 0; k < 2; k++) {
      const p = (t * 0.7 + k * 0.5) % 1, by = y + h - p * (y + h - lvl);
      ctx.fillStyle = 'rgba(255,240,220,0.6)'; ctx.fillRect(x + 1.5 + k * 3, by, 1.5, 1.5);
    }
    ctx.fillStyle = 'rgba(200,215,235,0.45)';
    for (let k = 1; k < 4; k++) ctx.fillRect(x + w - 3, y + h * k / 4, 3, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(x + 1, y + 1, 1, h - 2);
    if (leak) { const p = (t * 1.6) % 1; ctx.fillStyle = `rgba(255,120,140,${1 - p})`; ctx.fillRect(x + w / 2, y + h + 2 + p * 6, 1.5, 2); }
  }

  /* ── THE YARD'S PIECE — animated ───────────────────────── */
  function drawHeart(ctx, x, y, s, col) {
    ctx.fillStyle = col; ctx.beginPath();
    ctx.moveTo(x, y + s * 1.1);
    ctx.bezierCurveTo(x - s * 1.6, y - s * 0.1, x - s * 0.9, y - s * 1.3, x, y - s * 0.45);
    ctx.bezierCurveTo(x + s * 0.9, y - s * 1.3, x + s * 1.6, y - s * 0.1, x, y + s * 1.1);
    ctx.fill();
  }
  function _led(ctx, x, y, on, col, r = 2.5) {
    ctx.fillStyle = on ? col : '#1a1f28'; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    if (on) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(x - 1, y - r + 0.5, 1, 1); }
  }
  /** The ship's pulse for the Aquarius vitals: a weak hull beats fast. */
  function hullRate(R) { return Math.round(60 + 60 * (1 - Math.max(0, Math.min(1, R.hullFrac)))); }

  function drawMotif(ctx, kind, x, y, w, h, t, R, Y, noHead = false) {
    ctx.save();
    ctx.fillStyle = '#05080a'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = Y.edge; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.beginPath(); ctx.rect(x + 1, y + 1, w - 2, h - 2); ctx.clip();
    const small = h < 50, cx = x + w / 2, cy = y + h / 2 + (small ? 2 : 4);
    const head = (a, b, ca, cb) => {
      _motifHead = { a, b, ca, cb };                   // the MFD's title bar says it instead (update223)
      if (small || noHead) return;
      ctx.font = 'bold 6.5px Share Tech Mono, monospace';
      ctx.textAlign = 'left'; ctx.fillStyle = ca; ctx.fillText(a, x + 5, y + 10);
      ctx.textAlign = 'right'; ctx.fillStyle = cb; ctx.fillText(b, x + w - 5, y + 10);
      ctx.textAlign = 'left';
    };
    if (kind === 'turbine') {
      /* TERRA — the reactor turbine, spun by the power drawn from it. */
      const k = R.powerFrac;
      head('REACTOR', `${Math.round(1200 + 3600 * k)} RPM`, '#ffb060', '#ffc890');
      const r = Math.min(w, h) * (small ? 0.4 : 0.34), ang = t * TAU * (R.reactorOn ? 0.3 + 1.6 * k : 0);
      ctx.fillStyle = '#1a120a'; ctx.beginPath(); ctx.arc(cx, cy, r + 3, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#a8703a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r + 2.5, 0, TAU); ctx.stroke();
      for (let b = 0; b < 7; b++) {
        const a = ang + b * TAU / 7;
        ctx.fillStyle = b % 2 ? '#c88a4a' : '#e0a060';
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 3, cy + Math.sin(a) * 3);
        ctx.lineTo(cx + Math.cos(a + 0.45) * r * 0.62, cy + Math.sin(a + 0.45) * r * 0.62);
        ctx.lineTo(cx + Math.cos(a + 0.38) * r, cy + Math.sin(a + 0.38) * r);
        ctx.lineTo(cx + Math.cos(a + 0.06) * r, cy + Math.sin(a + 0.06) * r);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = R.reactorOn ? `rgba(120,255,140,${0.5 + 0.3 * Math.sin(t * TAU * 1.5)})` : '#3a2a1a';
      ctx.beginPath(); ctx.arc(cx, cy, small ? 2.5 : 4, 0, TAU); ctx.fill();
      if (!small) for (let b = 0; b < 4; b++) _led(ctx, x + 8 + b * 9, y + h - 7, b < Math.round(k * 4), '#1aff8c');
    } else if (kind === 'shield') {
      /* PEGASUS — the bubble round the hull, a ripple running out, the next layer charging. */
      head('SHIELD', `${R.shd}/${R.shdMax}`, '#8fdcff', '#bfe8ff');
      const s = small ? 0.6 : 1;
      ctx.fillStyle = '#6a8aa4'; ctx.beginPath();
      ctx.moveTo(cx + 18 * s, cy); ctx.lineTo(cx + 6 * s, cy - 6 * s); ctx.lineTo(cx - 16 * s, cy - 6 * s); ctx.lineTo(cx - 20 * s, cy - 3 * s);
      ctx.lineTo(cx - 20 * s, cy + 3 * s); ctx.lineTo(cx - 16 * s, cy + 6 * s); ctx.lineTo(cx + 6 * s, cy + 6 * s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#8fdcff'; ctx.fillRect(cx - 22 * s, cy - 2 * s, 3 * s, 4 * s);
      for (let i = 0; i < Math.max(1, R.shdMax); i++) {
        const rx = (28 + i * 8) * s, ry = (16 + i * 6) * s, up = i < R.shd;
        ctx.strokeStyle = up ? `rgba(77,184,255,${0.75 + 0.25 * Math.sin(t * TAU)})` : '#123048'; ctx.lineWidth = small ? 1.5 : 2;
        ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.stroke();
        if (i === R.shd && R.shdMax > 0 && R.shdProg > 0) {
          ctx.strokeStyle = '#4db8ff'; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, -Math.PI / 2, -Math.PI / 2 + TAU * R.shdProg); ctx.stroke();
        }
      }
      if (R.shd > 0) {
        const rp = (t * 0.8) % 1; ctx.strokeStyle = `rgba(160,220,255,${0.6 * (1 - rp)})`; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(cx, cy, (20 + rp * 22) * s, (10 + rp * 16) * s, 0, 0, TAU); ctx.stroke();
      }
    } else if (kind === 'vitals') {
      /* AQUARIUS — the ship's pulse: the hull beats, a weak hull beats fast. */
      const hr = hullRate(R);
      head('VITALS', `HR ${hr}`, '#5fe8d8', R.hullFrac < 0.3 ? '#ff5a6e' : '#3cff9a');
      const per = 60 / hr, span = 3, sweep = (t % span) / span, base = cy + (small ? 4 : 6), amp = small ? 0.6 : 1;
      const yAt = (u) => {
        const ph = ((u * span) / per) % 1;
        return ph > 0.30 && ph < 0.33 ? base - 16 * amp : ph >= 0.33 && ph < 0.355 ? base + 6 * amp : ph >= 0.355 && ph < 0.38 ? base - 3 * amp
             : ph > 0.5 && ph < 0.62 ? base - Math.sin((ph - 0.5) / 0.12 * Math.PI) * 3 * amp : base;
      };
      ctx.strokeStyle = R.hullFrac < 0.3 ? '#ff5a6e' : '#3cff9a'; ctx.lineWidth = 1.3; ctx.beginPath();
      let pen = false;
      for (let i = 0; i < w - 8; i++) {
        const u = i / (w - 8);
        if (Math.abs(u - sweep) < 0.06) { pen = false; continue; }
        const px = x + 4 + i, py = yAt(u);
        if (pen) ctx.lineTo(px, py); else { ctx.moveTo(px, py); pen = true; }
      }
      ctx.stroke();
      ctx.fillStyle = 'rgba(60,255,154,0.5)'; ctx.fillRect(x + 4 + sweep * (w - 8) - 1, base - 18 * amp, 2, 26 * amp);
      const beat = ((t % per) / per) < 0.12 ? 1.25 : 1;
      drawHeart(ctx, x + w - (small ? 7 : 12), y + h - (small ? 6 : 10), (small ? 2.2 : 3.2) * beat, '#ff5a6e');
    } else if (kind === 'radar') {
      /* PHOENIX — the scope: the sweep and its trail, the foe lighting up as it passes. */
      head('SCOPE', R.inChase ? `${Math.round(R.v)}▼${Math.round(R.vFoe)}` : 'TRACK', '#ff6a50', '#ff5566');
      const r = Math.min(w, h) * (small ? 0.42 : 0.38), a = t * TAU * 0.5;
      ctx.strokeStyle = 'rgba(255,120,60,0.3)'; ctx.lineWidth = 1;
      [r * 0.4, r * 0.75, r].forEach(rr => { ctx.beginPath(); ctx.arc(cx, cy, rr, 0, TAU); ctx.stroke(); });
      ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r); ctx.stroke();
      for (let k = 0; k < 12; k++) {
        ctx.fillStyle = `rgba(255,110,50,${0.28 * (1 - k / 12)})`;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, r, a - (k + 1) * 0.08, a - k * 0.08); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = '#ff8a50'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.stroke();
      if (R.hasFoe) {
        const fa = R.foeBearing ?? -0.6, since = ((a - fa) % TAU + TAU) % TAU, fb = Math.max(0.2, 1 - since / TAU * 1.4);
        const fr = r * (R.foeRange ?? 0.7);
        ctx.fillStyle = `rgba(255,58,42,${fb})`; ctx.fillRect(cx + Math.cos(fa) * fr - 2, cy + Math.sin(fa) * fr - 2, 4, 4);
      }
      ctx.fillStyle = '#1aff8c'; ctx.fillRect(cx - 2, cy - 2, 4, 4);
    }
    ctx.restore();
  }

  let _motifHead = null;

  /* ── THE MFD (update223, jj: "rozkazy przerzuć na panel, gdzie jest info — tutaj w Aquariusie VITALS — aby ten
   * panel działał tak jak w Star Citizen: strzałki, żeby się przełączać między systemami i ich info") ──────────
   * The yard's screen on our console is a multi-function display: ◀ and ▶ in its title bar page through
   * ORDERS (the commander's buttons — renderer.js draws them into `body`), the yard's own piece (Terra's turbine,
   * Pegasus' shield, Aquarius' vitals, Phoenix' scope), and one page per module: its power, its level, its
   * damage, the hand at its console. The page is remembered by KEY, so a module lost or gained does not move it. */
  let _mfdKey = 'orders';
  const MFD_HEAD = 12;
  function mfdPages(ship) {
    const mods = (ship?.systems ?? []).filter(s => s.maxPower > 0 && s.type !== 'reactor');
    const seen = new Set();
    const out = ['orders', 'yard'];
    mods.forEach((s, i) => { let k = 'sys:' + s.type; if (seen.has(k)) k += ':' + i; seen.add(k); out.push(k); });
    return out;
  }
  function mfdPage(ship) { const P = mfdPages(ship); return P.includes(_mfdKey) ? _mfdKey : P[0]; }
  function mfdStep(ship, d) {
    const P = mfdPages(ship), i = Math.max(0, P.indexOf(mfdPage(ship)));
    _mfdKey = P[(i + d + P.length) % P.length];
    return _mfdKey;
  }
  function mfdSet(key) { _mfdKey = key; }
  function _mfdSys(ship, key) {
    if (!key.startsWith('sys:')) return null;
    const [, type, idx] = key.split(':');
    const mods = (ship?.systems ?? []).filter(s => s.maxPower > 0 && s.type !== 'reactor');
    return idx != null ? mods[+idx] ?? null : mods.find(s => s.type === type) ?? null;
  }
  /** A page that is not the orders, drawn into `body`; what its title bar has to say comes back (update395: the flight
   *  panels in the windows' finish lay the same pages into a screen of their own — flightkit.js). */
  function drawPage(ctx, ship, page, body, t, R, Y) {
    if (page === 'yard') {
      drawMotif(ctx, Y.motif, body.x, body.y, body.w, body.h, t, R, Y, true);
      const H = _motifHead; return { title: H?.a ?? Y.label, right: H?.b ?? null, col: H?.ca ?? Y.dial.ink };
    }
    const sys = _mfdSys(ship, page);
    if (sys) _drawSysPage(ctx, ship, sys, body, Y);
    return { title: sys ? String(sys.label ?? sys.type).toUpperCase() : '—', right: null, col: sys ? modColor(sys.type) : Y.dial.ink };
  }
  /** The screen: its title bar with the arrows, and the page. Returns where things are. */
  function drawMFD(ctx, ship, x, y, w, h, t, R, Y) {
    const page = mfdPage(ship), P = mfdPages(ship), n = P.indexOf(page);
    ctx.save();
    ctx.fillStyle = '#05080a'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = Y.edge; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    const body = { x: x + 1, y: y + MFD_HEAD + 1, w: w - 2, h: h - MFD_HEAD - 2 };
    let title = page === 'orders' ? 'ORDERS' : '', right = null, tcol = Y.dial.ink;
    if (page === 'orders') {
      // every order costs knowledge (update98); without a commander they are refused — the title says which
      const has = (typeof Game !== 'undefined' && Game.hasCommander) ? Game.hasCommander() : true;
      const crew = !has && !!Game.ordersOpen?.();             // nobody in the chair yet: the crew's own word (update310)
      title = has ? 'ORDERS · 1 KN' : crew ? 'ORDERS · NO CAPTAIN' : 'NO COMMANDER'; tcol = has ? Y.dial.ink : crew ? '#ffb020' : '#ff7c20';   // update345: nothing goes till the captain (a wreck is walked)
    } else ({ title, right, col: tcol } = drawPage(ctx, ship, page, body, t, R, Y));
    // the title bar: ◀ TITLE ▶, and the page dots under it
    ctx.fillStyle = Y.box; ctx.fillRect(x + 1, y + 1, w - 2, MFD_HEAD - 1);
    ctx.fillStyle = Y.edge; ctx.fillRect(x + 1, y + MFD_HEAD, w - 2, 1);
    const left = { x: x + 1, y: y + 1, w: 13, h: MFD_HEAD - 1 }, rightR = { x: x + w - 14, y: y + 1, w: 13, h: MFD_HEAD - 1 };
    ctx.font = 'bold 8px Share Tech Mono, monospace'; ctx.textAlign = 'center'; ctx.fillStyle = Y.dial.rim;
    ctx.fillText('◀', left.x + left.w / 2, y + 9); ctx.fillText('▶', rightR.x + rightR.w / 2, y + 9);
    ctx.font = 'bold 6.5px Share Tech Mono, monospace'; ctx.fillStyle = tcol;
    const tt = right ? `${title} · ${right}` : title;
    ctx.fillText(tt, x + w / 2, y + 8.5);
    const dw = Math.min(5, (w - 34) / Math.max(1, P.length));
    for (let i = 0; i < P.length; i++) {
      ctx.fillStyle = i === n ? Y.dial.ink : 'rgba(255,255,255,0.15)';
      ctx.fillRect(x + w / 2 - P.length * dw / 2 + i * dw, y + MFD_HEAD - 1.5, Math.max(1, dw - 1), 1);
    }
    ctx.textAlign = 'left';
    ctx.restore();
    return { page, pages: P.slice(), title, body, left, right: rightR, x, y, w, h };
  }
  /** A module's page: its icon and state, its power and level, its damage, the hand at its console. */
  function _drawSysPage(ctx, ship, sys, B, Y) {
    const col = modColor(sys.type), ink = Y.dial.unit;
    const broken = sys.workingLevels <= 0, dmg = sys.damagedLevels ?? 0, on = sys.effectivePower() > 0;
    const state = broken ? 'BROKEN' : !on ? 'OFF' : dmg > 0 ? 'DAMAGED' : 'ONLINE';
    const scol = broken || dmg > 0 ? '#ff3a4a' : !on ? '#7a8294' : '#1aff8c';
    const ix = B.x + 12, iy = B.y + 12;
    ctx.fillStyle = '#0d1120'; ctx.fillRect(ix - 9, iy - 9, 18, 18);
    ctx.strokeStyle = broken || dmg > 0 ? '#aa3333' : on ? col : '#4a6080'; ctx.lineWidth = 1; ctx.strokeRect(ix - 8.5, iy - 8.5, 17, 17);
    try { if (typeof Renderer !== 'undefined') Renderer.drawSystemIcon(ctx, sys.type, ix, iy, 18, broken ? '#cc4444' : on ? col : '#7a8294'); } catch (e) { /* a picture */ }
    ctx.textAlign = 'left';
    ctx.font = 'bold 7px Share Tech Mono, monospace'; ctx.fillStyle = scol; ctx.fillText(state, B.x + 25, B.y + 9);
    ctx.font = '6.5px Share Tech Mono, monospace'; ctx.fillStyle = ink;
    ctx.fillText(`LVL ${sys.maxPower}${dmg ? ` · DMG ${dmg}` : ''}${sys.ionDamage > 0 ? ' · ION' : ''}`, B.x + 25, B.y + 18);
    // the power, as pips
    const alloc = Math.min(sys.power ?? 0, sys.workingLevels ?? 0);
    ctx.fillStyle = ink; ctx.fillText('PWR', B.x + 4, B.y + 31);
    const pw = Math.max(3, Math.min(9, (B.w - 46) / Math.max(1, sys.maxPower) - 2));
    for (let p = 0; p < sys.maxPower; p++) {
      const bad = p >= sys.maxPower - dmg;
      ctx.fillStyle = bad ? '#cc2233' : p < alloc ? (ship.isPlayer ? '#ffb020' : '#ff9040') : 'rgba(60,66,84,0.9)';
      ctx.fillRect(B.x + 22 + p * (pw + 2), B.y + 25, pw, 6);
    }
    ctx.textAlign = 'right'; ctx.fillStyle = Y.dial.ink; ctx.fillText(`${alloc}/${sys.maxPower}`, B.x + B.w - 4, B.y + 31);
    // the hand at the console
    const hand = sys.roomId && ship.consoleOperator ? ship.consoleOperator(sys.roomId) : null;
    const ours = !!hand && hand.isPlayer === ship.isPlayer && !hand.isPrisoner && !hand.isPet;
    ctx.textAlign = 'left'; ctx.fillStyle = ours ? (Y.manCol ?? '#1aff8c') : '#7a8294';
    let sk = '';
    if (ours) { try { const v = hand.getSkillLevel?.(sys.type); if (Number.isFinite(v)) sk = ` · SK ${v}`; } catch (e) { /* no skill */ } }
    const who = ours ? `${hand.name}${sk}` : 'NO HAND';
    ctx.fillText('● ' + who, B.x + 4, B.y + 44);
    ctx.fillStyle = 'rgba(200,210,225,0.45)'; ctx.font = '6px Share Tech Mono, monospace';
    ctx.fillText(ours ? 'manned: skill bonus paid' : 'unmanned: no bonus', B.x + 4, B.y + 53);
  }

  /* ── WHAT THE SHIP SAYS — one reading for every instrument and lamp ── */
  function readings(ship, foe = null) {
    const R = { hullFrac: 1, powerFrac: 0, reactorOn: false, shd: 0, shdMax: 0, shdProg: 0, v: 0, vFoe: 0, inChase: false, hasFoe: !!foe };
    if (!ship) return R;
    R.hullFrac = (ship.hull ?? 0) / Math.max(1, ship.hullMax ?? 1);
    const r = ship.reactor;
    const rated = Math.max(1, r?.ratedPower ?? r?.totalPower ?? 1);
    R.reactorOn = !!r && !r.offline;
    R.powerFrac = R.reactorOn ? Math.max(0, Math.min(1, (rated - (ship.availablePower?.() ?? rated)) / rated)) : 0;
    const ss = ship.getSystem?.('shields');
    R.shd = ship.shieldBars ?? 0; R.shdMax = ship.shieldMax ?? 0;
    R.shdProg = ss ? Math.max(0, Math.min(1, ss.shieldChargeProgress ?? 0)) : 0;
    const T = (typeof Tanks !== 'undefined') ? Tanks : null, LOW = (typeof TANKS !== 'undefined') ? TANKS.LOW : 0.25;
    ['air', 'he2'].forEach(kind => {
      const cap = T ? T.capacity(ship, kind) : 0;
      R[kind] = { cap, f: cap > 0 ? T.frac(ship, kind) : 0, litres: cap > 0 ? Math.round(T.litres(ship, kind)) : 0,
                  leak: cap > 0 && T.leakRate(ship, kind) > 0, low: cap > 0 && T.frac(ship, kind) < LOW };
    });
    const ch = (typeof CombatManager !== 'undefined') ? CombatManager.chase : null;
    const mine = typeof CombatManager !== 'undefined' && ship === CombatManager.playerShip;
    R.inChase = !!(ch && ch.on && foe);
    if (R.inChase) { R.v = mine ? ch.vPlayer : ch.vEnemy; R.vFoe = mine ? ch.vEnemy : ch.vPlayer; }
    else if (typeof Chase !== 'undefined') { try { R.v = Chase.speed(ship); } catch (e) { R.v = 0; } }
    const H = (typeof REACTOR_HEAT_CONFIG !== 'undefined') ? REACTOR_HEAT_CONFIG : { warnHeat: 70, criticalHeat: 90, maxCelsius: 100 };
    R.heat = Math.max(0, Math.min(100, ship.reactorHeat ?? 0));
    R.celsius = typeof heatCelsius === 'function' ? heatCelsius(R.heat) : Math.round(R.heat);
    R.hot = R.heat >= H.criticalHeat ? 'flash' : R.heat >= H.warnHeat;
    R.o2 = ship.oxygen?.averageO2?.() ?? 1;
    const fires = ship.fires?.fires?.length ?? 0;
    const holes = (ship.breaches?.breaches ?? []).filter(b => !b.sealed).length;
    const boarders = (ship.crew ?? []).filter(c => !c.dead && c.isPlayer !== ship.isPlayer && !c.isPet && !c.isPrisoner && !c._survivor).length;
    const pests = (ship.pests ?? []).filter(p => !p.dead).length;
    R.warn = {
      fire: fires > 0 ? 'flash' : false,
      breach: holes > 0 ? 'flash' : false,
      board: boarders > 0 ? 'flash' : false,
      pests: pests > 0,
      hull: R.hullFrac <= 0.3 ? (R.hullFrac <= 0.15 ? 'flash' : true) : false,
      lowO2: R.o2 < 0.25 ? 'flash' : R.o2 < 0.5,
    };
    /* their BURN only while there is a fight to run from (update220, jj: "po walce ikonka miga BURN, chyba nie powinna
       w panelu"): a ship that got away, or one that is a wreck, burns nothing on our panel */
    const fighting = typeof CombatManager === 'undefined' || (CombatManager.isActive?.() && !CombatManager.enemyDown);
    R.burn = foe ? (foe.fullBurn && fighting && (foe.hull ?? 1) > 0 ? 'flash' : false) : (ship.fullBurn ? true : false);
    if (foe) {
      R.foeBearing = ship.isPlayer ? -0.35 : Math.PI + 0.35;
      R.foeRange = R.inChase ? Math.max(0.35, Math.min(0.95, 0.4 + (ch.gap ?? 0) / 900)) : 0.7;
    }
    return R;
  }

  /* ── THE TANK LEVER (update242, jj 17.11: „przyciski w konsoli blisko wskaźników wodoru i powietrza — przełącznik
     góra-dół, tank on / tank off") — beside each tank's dial: up FILLS that tank from the canisters in the hold (after
     a fight, on the map, in a port), down stops it. Lit and its arrows running while it is up. Its rectangle goes to
     the click zones (renderer: `tankFeed`). ── */
  const LEVER = { w: 7, h: 34 };
  let _feeds = {};
  /** Where the levers were drawn last: { air, he2 } rectangles. */
  function feeds() { return { ..._feeds }; }
  function drawFeedLever(ctx, x, y, on, kind, t = now()) {
    const W = LEVER.w, H = LEVER.h, col = kind === 'air' ? '#8fd4ff' : '#ff8a95';
    ctx.save();
    ctx.font = 'bold 5px Share Tech Mono, monospace'; ctx.textAlign = 'center';
    ctx.fillStyle = on ? col : '#6a768a'; ctx.fillText('TANK', x + W / 2, y - 1);
    ctx.fillStyle = '#05070b'; ctx.fillRect(x, y, W, H);                          // the slot
    ctx.strokeStyle = '#3a4456'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, W - 1, H - 1);
    ctx.fillStyle = 'rgba(255,255,255,0.06)'; ctx.fillRect(x + 3, y + 3, 1, H - 6);   // the track
    if (on) {                                                                     // filling: the arrows run up
      for (let k = 0; k < 3; k++) {
        const ph = ((t * 1.4 + k / 3) % 1), ay = y + H - 4 - ph * (H - 14);
        ctx.fillStyle = kind === 'air' ? `rgba(143,212,255,${(0.7 * (1 - ph)).toFixed(2)})` : `rgba(255,138,149,${(0.7 * (1 - ph)).toFixed(2)})`;
        ctx.beginPath(); ctx.moveTo(x + W / 2, ay - 2); ctx.lineTo(x + W - 1.5, ay + 1); ctx.lineTo(x + 1.5, ay + 1); ctx.closePath(); ctx.fill();
      }
    }
    const ky = on ? y + 2 : y + H - 10;                                           // the knob: up = on
    ctx.fillStyle = on ? col : '#8a94a6'; ctx.fillRect(x - 1, ky, W + 2, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(x - 1, ky, W + 2, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(x - 1, ky + 7, W + 2, 1);
    ctx.fillStyle = '#05070b'; ctx.fillRect(x + 1, ky + 3, W - 2, 2);
    ctx.restore();
    return { x: x - 2, y: y - 7, w: W + 4, h: H + 8 };
  }

  /* ── THE INSTRUMENT BLOCK — ours, beside the module columns ── */
  /* jj's MOCK-UP, SMALL (update318b, jj 8.12 18:52: „porobiłem parę z GPT… tam są fajne zegary i połączone jest to fajnie"
     and 18:57: „zmniejsz wielkość, jak się da, aby zajmowało jak najmniej, jednak aby było czytelne i dobrze wyglądało"):
     three round gauges with a neon arc — AIR and He2 in litres, each with its TANK lever beside it and its LEAK / LOW lamps
     under it, the CORE in degrees, the speed under it; the gravity on the line below (written by the renderer, at
     `R.gravAt`, with the drive's icon); the MFD on the right as before; every warning one row of small lamps at the foot.
     266 × 86. */
  const BLOCK = { w: 266, h: 86 };
  const GAUGE = { r: 20, cy: 23, xs: [25, 78, 131] };
  let _lamps = [];
  /** The lamps drawn since the last `beginFrame` (for the tests to ask the picture). */
  function lamps() { return _lamps.slice(); }
  function beginFrame() { _lamps = []; }

  let _mfd = null;
  /** Where the MFD was drawn last, and its page (renderer.js lays the orders into `body`). */
  function mfd() { return _mfd; }
  /** The same said by another drawing of the console (flightkit.js, update395). */
  function setMfd(M, feeds = null) { _mfd = M; if (feeds) _feeds = feeds; }
  function drawInstruments(ctx, ship, foe, bx, by, Y, t = now()) {
    const R = readings(ship, foe), D = Y.dial;
    ctx.fillStyle = Y.well; ctx.fillRect(bx, by, BLOCK.w, BLOCK.h);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(bx, by, BLOCK.w, 1);
    const lab = (txt, x, y, col, px = 7, al = 'center') => { ctx.font = `bold ${px}px Share Tech Mono, monospace`; ctx.textAlign = al; ctx.fillStyle = col; ctx.fillText(txt, x, y); ctx.textAlign = 'left'; };
    const cy = by + GAUGE.cy, r = GAUGE.r;
    _feeds = {};
    ['air', 'he2'].forEach((kind, i) => {
      const k = R[kind], cx = bx + GAUGE.xs[i];
      const col = k.leak ? (flash(t) ? '#ff3a4a' : '#8a2a32') : k.low ? '#ffb020' : kind === 'air' ? '#5fd8ff' : '#ff6a7a';
      drawArcGauge(ctx, cx, cy, r, k.cap > 0 ? k.f + (k.leak ? Math.sin(t * 40) * 0.006 : 0) : 0, col, Y,
                   { value: k.cap > 0 ? `${k.litres} L` : '—', label: kind === 'air' ? 'AIR' : 'He2', red: 0.25 });
      drawLamp(ctx, cx - 25, by + 47, 25, 'LEAK', k.leak ? 'flash' : false, '#ff3a4a', Y, t);     // wide enough for its icon (update319)
      drawLamp(ctx, cx + 1, by + 47, 24, 'LOW', k.low, '#ffb020', Y, t);
      _feeds[kind] = drawFeedLever(ctx, cx + 23, by + 6, !!ship.tankFeed?.[kind], kind, t);
    });
    const hc = R.hot === 'flash' ? (flash(t) ? '#ff4a2a' : '#8a3010') : R.hot ? '#ff7a20' : '#ffb020';
    drawArcGauge(ctx, bx + GAUGE.xs[2], cy, r, R.heat / 100, hc, Y, { value: `${R.celsius}°C`, label: 'CORE', red: 0.3, redHi: true });
    // the speed under the core: ours, and theirs beside it in a chase (green when we are the faster)
    const vCol = R.inChase ? (R.v >= R.vFoe ? '#1aff8c' : '#ff5566') : D.unit, sx = bx + GAUGE.xs[2] - 22;
    ctx.fillStyle = Y.box; ctx.fillRect(sx, by + 47, 44, 11);
    lab('SPD', sx + 3, by + 55.5, '#7a8294', 6, 'left');
    lab(`${Math.round(R.v)}`, sx + 18, by + 56, vCol, 8.5, 'left');
    if (R.inChase) lab(`${R.v >= R.vFoe ? '▲' : '▼'}${Math.round(R.vFoe)}`, sx + 42, by + 55.5, '#8a96ac', 6, 'right');
    R.gravAt = { x: bx + 3, y: by + 70, w: 150 };        // the renderer writes the gravity there, with the drive's icon
    _mfd = drawMFD(ctx, ship, bx + 158, by, 106, 72, t, R, Y);     // the yard's screen is an MFD now (update223)
    R.mfd = _mfd;
    // every warning, one row of small lamps — dark till it happens
    const r3 = by + 75, lw = 32;
    [['BURN', R.burn, '#ff3a4a'], ['HOT', R.hot, '#ff7a20'], ['LOW O₂', R.warn.lowO2, '#ff3a4a'], ['BREACH', R.warn.breach, '#ff3a4a'],
     ['FIRE', R.warn.fire, '#ff3a2a'], ['BOARD', R.warn.board, '#ff3a4a'], ['PESTS', R.warn.pests, '#ffd700'], ['HULL', R.warn.hull, '#ff3a4a']]
      .forEach(([L, on, col], k) => drawLamp(ctx, bx + 1 + k * (lw + 1), r3, lw, L, on, col, Y, t));
    return R;
  }

  /* ── THEIR STRIP — the same instruments, small, in their panel ── */
  const STRIP_H = 38;
  function drawFoeStrip(ctx, ship, foe, x, y, w, Y, t = now()) {
    const R = readings(ship, foe), D = Y.dial;
    ctx.fillStyle = Y.well; ctx.fillRect(x, y, w, STRIP_H);
    const cell = (kind, x0) => {
      const k = R[kind];
      if (kind === 'air') drawBottle(ctx, x0 + 2, y + 6, 5, 28, k.f, t, k.leak);
      else drawGlass(ctx, x0 + 2, y + 6, 5, 28, k.f, t, k.leak);
      drawDial(ctx, x0 + 21, y + 17, 9, k.cap > 0 ? k.f : 0, D, { red: 0.25 });
      ctx.font = 'bold 8px Share Tech Mono, monospace'; ctx.textAlign = 'left';
      ctx.fillStyle = kind === 'air' ? '#8fd4ff' : '#ff8a95'; ctx.fillText(kind === 'air' ? 'AIR' : 'He2', x0 + 33, y + 12);
      ctx.fillStyle = k.leak ? '#ff3a4a' : k.low ? '#ffb020' : D.unit; ctx.fillText(k.cap > 0 ? `${k.litres}L` : '—', x0 + 33, y + 22);
      drawLamp(ctx, x0 + 33, y + 25, 26, 'LEAK', k.leak ? 'flash' : false, '#ff3a4a', Y, t);
    };
    cell('air', x + 3);
    cell('he2', x + 66);
    const fx = x + 130;
    drawLamp(ctx, fx, y + 3, 26, 'FIRE', R.warn.fire, '#ff3a2a', Y, t);
    drawLamp(ctx, fx, y + 14, 26, 'BRCH', R.warn.breach, '#ff3a4a', Y, t);
    drawLamp(ctx, fx, y + 25, 26, 'BURN', R.burn, '#ff3a4a', Y, t);
    const mw = Math.max(40, w - (fx + 30 - x) - 3);
    drawMotif(ctx, Y.motif, x + w - mw - 3, y + 3, mw, STRIP_H - 6, t, R, Y);
    return R;
  }

  /* ── THEIR BLOCK (update201, jj: "konsola wroga za wysoka — rozciągnij ją")
     The same instruments as the strip, beside their columns instead of
     over them: the two tanks side by side, under them the lamps in a row
     and their yard's piece. FOE_BLOCK.w × FOE_BLOCK.h. */
  const FOE_BLOCK = { w: 136, h: 80 };
  function drawFoeBlock(ctx, ship, foe, x, y, Y, t = now()) {
    const R = readings(ship, foe), D = Y.dial, w = FOE_BLOCK.w, h = FOE_BLOCK.h;
    ctx.fillStyle = Y.well; ctx.fillRect(x, y, w, h);
    const cell = (kind, x0, y0) => {
      const k = R[kind];
      if (kind === 'air') drawBottle(ctx, x0 + 2, y0 + 6, 5, 28, k.f, t, k.leak);
      else drawGlass(ctx, x0 + 2, y0 + 6, 5, 28, k.f, t, k.leak);
      drawDial(ctx, x0 + 20, y0 + 17, 9, k.cap > 0 ? k.f : 0, D, { red: 0.25 });
      ctx.font = 'bold 8px Share Tech Mono, monospace'; ctx.textAlign = 'left';
      ctx.fillStyle = kind === 'air' ? '#8fd4ff' : '#ff8a95'; ctx.fillText(kind === 'air' ? 'AIR' : 'He2', x0 + 32, y0 + 12);
      ctx.fillStyle = k.leak ? '#ff3a4a' : k.low ? '#ffb020' : D.unit; ctx.fillText(k.cap > 0 ? `${k.litres}L` : '—', x0 + 32, y0 + 22);
      drawLamp(ctx, x0 + 32, y0 + 25, 26, 'LEAK', k.leak ? 'flash' : false, '#ff3a4a', Y, t);
    };
    cell('air', x + 2, y);
    cell('he2', x + 68, y);
    const ly = y + 42;
    drawLamp(ctx, x + 3, ly, 26, 'FIRE', R.warn.fire, '#ff3a2a', Y, t);
    drawLamp(ctx, x + 3, ly + 12, 26, 'BRCH', R.warn.breach, '#ff3a4a', Y, t);
    drawLamp(ctx, x + 3, ly + 24, 26, 'BURN', R.burn, '#ff3a4a', Y, t);
    drawMotif(ctx, Y.motif, x + 34, ly - 1, w - 37, h - 42 - 2, t, R, Y);
    return R;
  }

  /* ── THE CREW'S HEART ─────────────────────────────────── */
  /** His pulse: slow when he is well, fast when hurt; 0 when he is gone. */
  function bpm(c) {
    if (!c || c.dead) return 0;
    const f = Math.max(0, Math.min(1, (c.hp ?? 0) / Math.max(1, c.maxHp ?? 100)));
    return Math.round(62 + 80 * (1 - f));
  }
  /** The little heart on his card, and the trace beside it when there is room. */
  function drawCrewHeart(ctx, c, x, y, t = now(), trace = null) {
    const rate = bpm(c), dead = !rate, f = (c?.hp ?? 0) / Math.max(1, c?.maxHp ?? 100);
    const seed = ((c?.id ?? c?.name ?? '').toString().split('').reduce((a, ch) => a + ch.charCodeAt(0), 0) % 97) / 97;
    const per = rate ? 60 / rate : 1, ph = rate ? ((t + seed * per) % per) / per : 0;
    const beat = rate && ph < 0.14 ? 1.3 : 1;
    const col = dead ? '#3a4252' : f <= 0.25 ? '#ff2d44' : '#ff5a6e';
    drawHeart(ctx, x, y, 2.4 * beat, col);
    if (trace) {
      const lc = dead ? '#3a4252' : f <= 0.25 ? '#ff2d44' : f <= 0.5 ? '#ffb020' : '#3cff9a';
      ctx.strokeStyle = lc; ctx.lineWidth = 1; ctx.beginPath();
      for (let i = 0; i <= trace.w; i++) {
        const u = (i / trace.w + t * 0.8 + seed) % 1, pp = rate ? ((u * 2.4 * rate / 60) % 1) : 0;
        const jit = !dead && f <= 0.25 ? Math.sin(i * 7 + t * 9) * 0.6 : 0;
        const yy = trace.y - (rate && pp > 0.4 && pp < 0.46 ? 4 : rate && pp >= 0.46 && pp < 0.5 ? -1.5 : 0) + jit;
        if (i) ctx.lineTo(trace.x + i, yy); else ctx.moveTo(trace.x, yy);
      }
      ctx.stroke();
    }
    return { bpm: rate, col };
  }

  return { YARDS, CRIME_YARD, MOD_COL, modColor, yardOf, yard, readings, drawFrame, drawDial, drawArcGauge, drawPipe, GAUGE, drawReadout, drawLamp, drawLampIcon, LAMP_ICON, drawBottle, drawGlass, feeds, drawFeedLever, LEVER,
           drawMotif, drawHeart, drawInstruments, drawMFD, drawPage, mfdSys: _mfdSys, setMfd, mfd, mfdPages, mfdPage, mfdStep, mfdSet, MFD_HEAD, drawFoeStrip, drawCrewHeart, bpm, hullRate, lamps, beginFrame, BLOCK, STRIP_H, FOE_BLOCK, drawFoeBlock };
})();

if (typeof window !== 'undefined') window.ShipConsole = ShipConsole;
