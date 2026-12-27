/* ============================================================
   MOON WARS — uikit.js  (update335)
   THE BASE'S NEW LOOK, ONE KIT (jj 15.12, the v40 mock-ups from GPT:
   „mamy i mi się podoba, ikonki itd. wszystko spoko” — „to działaj”).

   What every rebuilt base window is made of, drawn in code in the
   style of v40_ui_kit.png — and each piece takes its picture from v41
   the moment the file is in art/ (`ui_panel`, `ui_title`, `ui_cards`,
   `ui_buttons`, `ui_bar`, `ui_icons`; prompts in
   claude/prompty-v41-zestaw-ui-2026-12-15.md). The pictures are plain
   steel: the room's colour (`accent`) is laid on by the code.

     panel(ctx, x, y, w, h, { title, icon, accent, glass })   a framed console of dark glass, its title plate on top
     card(ctx, x, y, w, h, { accent, sel, hot, locked })      a card's frame (crew, item, job, hull)
     button(ctx, x, y, w, h, label, { accent, state, sub, icon, font })   normal / hover / pressed / disabled
     bar(ctx, x, y, w, h, pct, { col, segments, icon })       a segmented bar in its holder
     icon(ctx, key, cx, cy, size, col?)                       one of ICONS, centred
     text(ctx, s, x, y, { size, col, font, align, bold })     the kit's two hands: TITLE (Orbitron) and DATA (mono)

   A picture and nothing else: no zones, no state. The windows push
   their own click zones where they draw.
   ============================================================ */

'use strict';

const UIKit = (() => {
  const STEEL = { dark: '#0b0f18', face: '#1a2232', hi: '#5c687e', mid: '#343e52', lo: '#151b28', rivet: '#8a94a8',
                  copper: '#b8743a', copperHi: '#e0a060' };
  /* ══ OBSIDIAN AND GOLD, WITH THE GLASS KEYS (update379) ══ jj 23.12, off the four pictures: „drugi image ma lepsze
     przyciski, a ostatni image ma najlepszą grafikę … UI też tak jak te z czwartego” — the windows of picture C (black
     stone, a double gold line, lapis under what is picked, the winged sun), the buttons of picture A (dark glass, two
     cut corners, a lit lower edge; the main one filled bright). `SKIN.on` false: the riveted steel of v41. */
  /* `trim` (update392): the finish of the frames and the keys — js/uitrim.js; null is the plain gold line of 379 */
  const SKIN = { on: true, trim: 'A' };
  const _trim = () => (SKIN.on && SKIN.trim && typeof UITrim !== 'undefined' && UITrim.on()) ? UITrim : null;
  const GOLD = { dark: '#07080e', face: '#141626', hi: '#c79a3f', mid: '#7a6231', lo: '#0b0c14', rivet: '#e9c46a',
                 copper: '#c79a3f', copperHi: '#f6d88f' };
  const _S = () => SKIN.on ? GOLD : STEEL;
  const FONT = { title: 'Orbitron, monospace', data: 'Share Tech Mono, monospace' };
  /* the v41 sheets: where each piece sits on its picture (the guides' own numbers) */
  const ART = {
    panel:   { name: 'ui_panel',   border: 40, draw: 12 },
    title:   { name: 'ui_title',   cap: 64 },
    cards:   { name: 'ui_cards',   slot: 256, border: 24, draw: 8, pad: 8 },
    buttons: { name: 'ui_buttons', slots: { normal: [16, 40], hover: [528, 40], pressed: [16, 296], disabled: [528, 296] }, w: 480, h: 112, bx: 28, by: 24, draw: 8 },
    /* update351 (tools/v43/cut_v43.py): the holder at 1024x122 — an icon socket on the left, a long even channel,
       rivets at both ends. Three slices across: the left end (with the socket, or only its first `capL` px and the
       channel's frame `[seamL..chan[0]]` when there is no icon), the even middle `mid` stretched, the right end. */
    bar:     { name: 'ui_bar', W: 1024, H: 122, sock: [39.5, 28.5, 111.5, 92], chan: [134.2, 38.2, 983.2, 81], capL: 38, seamL: 122, mid: [420, 620] },
    icons:   { name: 'ui_icons', cell: 64, cols: 8 },
    iconsB:  { name: 'ui_icons_b', cell: 64, cols: 8 },
    iconsH:  { name: 'ui_icons_hold', cell: 64, cols: 8 },   // update366: jj's GPT v61, the hold's eight      // update362: jj's GPT v59 second sheet (tools/v59/cut_v59.py)
  };
  /* THE SECOND SHEET (update362) — its order, row by row; without its file each draws as the nearest of the first */
  const ICONS_B = ['berth', 'hangar', 'ship', 'pod', 'commander', 'cat', 'wanted', 'handcuffs',
                   'carbonite', 'bodybag', 'town', 'launch', 'interior', 'sell', 'repair', 'upgrade',
                   'level', 'shelflevel', 'tankfill', 'bribe', 'contract', 'chronicle', 'coffee', 'skull',
                   'star', 'shieldplus', 'speed', 'heart', 'info', 'settings', 'back', 'trash'];
  const ICONS_B_FALLBACK = { berth: 'cockpit', hangar: 'cockpit', ship: 'engines', pod: 'crew', commander: 'crew', cat: 'paw',
    wanted: 'pin', handcuffs: 'padlock', carbonite: 'shield', bodybag: 'cargo', town: 'pin', launch: 'engines', interior: 'cockpit',
    sell: 'money', repair: 'hull', upgrade: 'plus', level: 'shelf', shelflevel: 'shelf', tankfill: 'he2', bribe: 'money',
    contract: 'pin', chronicle: 'pencil', coffee: 'ration', skull: 'warning', star: 'check', shieldplus: 'shield',
    speed: 'arrow', heart: 'medbay', info: 'warning', settings: 'reactor', back: 'arrow', trash: 'cross' };
  /* THE HOLD'S ICONS (update366, jj's GPT v61 `ui_icons_hold`): ROTATE … DONE; without the sheet, the nearest of the others */
  const ICONS_H = ['h_rotate', 'h_tidy', 'h_split', 'h_loadall', 'h_use', 'h_sell', 'h_overboard', 'h_done'];
  const ICONS_H_FALLBACK = { h_rotate: 'arrow', h_tidy: 'shelf', h_split: 'minus', h_loadall: 'cargo', h_use: 'medkit',
    h_sell: 'sell', h_overboard: 'trash', h_done: 'check' };
  /* THE ICONS — the order of the v41 sheet (row by row) */
  const ICONS = ['power', 'crew', 'weapon', 'shield', 'cockpit', 'engines', 'oxygen', 'medbay',
                 'money', 'padlock', 'warning', 'cargo', 'passenger', 'pin', 'clock', 'damage',
                 'he2', 'air', 'missile', 'ration', 'medkit', 'hull', 'reactor', 'shelf',
                 'check', 'cross', 'plus', 'minus', 'pencil', 'cart', 'arrow', 'paw'];

  const _img = (n) => {
    if (typeof Assets === 'undefined' || !Assets.has || !Assets.has(n)) return null;
    const im = Assets.get(n);
    return im && im.width > 0 ? im : null;
  };
  const rgba = (hex, a) => {
    const n = parseInt(String(hex).slice(1, 7), 16);
    return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
  };
  const P = (ctx, x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };       // a pip: its exact place (update374)
  const R = (ctx, x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

  /** Nine pieces of `img` (border `b` px on it) into x, y, w, h (border `d` px there). */
  function nine(ctx, img, x, y, w, h, b, d, sx0 = 0, sy0 = 0, sw = img.width, sh = img.height) {
    const xs = [x, x + d, x + w - d, x + w], ys = [y, y + d, y + h - d, y + h];
    const us = [sx0, sx0 + b, sx0 + sw - b, sx0 + sw], vs = [sy0, sy0 + b, sy0 + sh - b, sy0 + sh];
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
      const dw = xs[i + 1] - xs[i], dh = ys[j + 1] - ys[j];
      if (dw > 0 && dh > 0) ctx.drawImage(img, us[i], vs[j], us[i + 1] - us[i], vs[j + 1] - vs[j], xs[i], ys[j], dw, dh);
    }
  }

  function text(ctx, s, x, y, o = {}) {
    ctx.font = `${o.bold ? 'bold ' : ''}${o.size ?? 12}px ${o.title ? FONT.title : FONT.data}`;
    ctx.fillStyle = o.col ?? '#d8e2f0';
    ctx.textAlign = o.align ?? 'left';
    ctx.fillText(String(s), x, y);
    ctx.textAlign = 'left';
  }

  /* ── the steel frame drawn in code: bevel, corner brackets, rivets, a copper inlay ── */
  function _steel(ctx, x, y, w, h, o = {}) {
    const t = o.thick ?? 4, br = o.bracket ?? 16;
    R(ctx, x, y, w, t, _S().mid); R(ctx, x, y + h - t, w, t, _S().mid);
    R(ctx, x, y, t, h, _S().mid); R(ctx, x + w - t, y, t, h, _S().mid);
    R(ctx, x, y, w, 1, _S().hi); R(ctx, x, y, 1, h, _S().hi);                       // light from the top left
    R(ctx, x, y + h - 1, w, 1, _S().dark); R(ctx, x + w - 1, y, 1, h, _S().dark);
    R(ctx, x + t, y + t, w - 2 * t, 1, _S().dark); R(ctx, x + t, y + t, 1, h - 2 * t, _S().dark);
    if (o.copper !== false && w > 120) {                                                // the copper inlay, top and bottom middles
      const cw = Math.min(160, w * 0.28);
      R(ctx, x + w / 2 - cw / 2, y + 1, cw, 2, _S().copper); R(ctx, x + w / 2 - cw / 2, y + 1, cw, 1, _S().copperHi);
      R(ctx, x + w / 2 - cw / 2, y + h - 3, cw, 2, _S().copper);
    }
    // the four corner brackets, a rivet in each
    [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(([cx, cy, sx, sy]) => {
      ctx.fillStyle = _S().mid;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + sx * br, cy); ctx.lineTo(cx + sx * br, cy + sy * (t + 2));
      ctx.lineTo(cx + sx * (t + 2), cy + sy * br); ctx.lineTo(cx, cy + sy * br); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = _S().hi; ctx.lineWidth = 1; ctx.stroke();
      R(ctx, cx + sx * 5 - 1, cy + sy * 5 - 1, 2, 2, _S().rivet);
    });
  }

  /* ── the pieces of the new look ── */
  function _grad(ctx, x, y, w, h, a, b, flat = false) {
    if (!ctx.createLinearGradient) return a;
    const g = ctx.createLinearGradient(x, y, flat ? x + w : x, flat ? y : y + h); g.addColorStop(0, a); g.addColorStop(1, b); return g;
  }
  function _gem(ctx, x, y, r, col = '#e9c46a') {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill();
  }
  /** The winged sun, `w` wide, its disc at cx, cy. */
  function _sun(ctx, cx, cy, w) {
    const k = w / 220;
    ctx.save(); ctx.strokeStyle = '#e9c46a'; ctx.lineWidth = 1; ctx.lineCap = 'round';
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(cx + s * 12 * k, cy + (i * 4 - 5) * k);
      ctx.bezierCurveTo(cx + s * 40 * k, cy + (i * 6 - 13) * k, cx + s * (70 - i * 8) * k, cy + (i * 6 - 11) * k, cx + s * (102 - i * 18) * k, cy + (i * 7 - 7) * k); ctx.stroke();
    }
    ctx.fillStyle = '#c8452e'; ctx.beginPath(); ctx.arc(cx, cy, 8 * k, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, 11 * k, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  function _panelGold(ctx, x, y, w, h, glass, o) {
    if (glass > 0) {
      const a = Math.min(1, glass + 0.06);
      ctx.fillStyle = _grad(ctx, x, y, w, h, `rgba(25,28,50,${a})`, `rgba(8,9,16,${a})`); ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
    }
    /* A HOUSE'S WINDOW WEARS THE HOUSE'S COLOUR (update380, jj 23.12: „kolory korporacyjne zawsze są te same … to jest nasz
       standard i tego się trzymamy zawsze"): `house` — its frame and its gems; else gold, the inner line in the accent */
    ctx.strokeStyle = o.house ?? GOLD.hi; ctx.lineWidth = o.house ? 2 : 1.5; ctx.strokeRect(x - 3.25, y - 3.25, w + 6.5, h + 6.5);
    ctx.strokeStyle = o.house ? rgba(o.house, 0.5) : rgba(o.accent ?? GOLD.hi, 0.4); ctx.lineWidth = 1; ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
    if (w > 60 && h > 40) [[x - 3, y - 3], [x + w + 3, y - 3], [x - 3, y + h + 3], [x + w + 3, y + h + 3]].forEach(([a, b]) => _gem(ctx, a, b, 3, o.house));
    if (glass > 0 && !o.title && w >= 280 && h >= 400) {                          // a big window wears the sun on its top edge
      ctx.fillStyle = '#12142a'; ctx.fillRect(x + w / 2 - 12, y - 6, 24, 6);
      _sun(ctx, x + w / 2, y - 3, 110);
    }
  }
  /** The glass key: the upper left and the lower right corner cut. */
  function _cut(ctx, x, y, w, h, c) {
    ctx.beginPath(); ctx.moveTo(x + c, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h - c); ctx.lineTo(x + w - c, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, y + c); ctx.closePath();
  }
  /** Which key it is: its glass, its lit edge and its ink. Red accents are the dangerous ones. */
  function keyLook(acc, st, o = {}) {
    const n = parseInt(String(acc).slice(1, 7), 16), R0 = n >> 16, G0 = (n >> 8) & 255, B0 = n & 255;
    const red = R0 > 200 && G0 < 110 && B0 < 150, hot = st === 'hover', down = st === 'pressed';
    if (st === 'disabled') return { a: '#1c212d', b: '#141823', edge: null, ink: BTN.OFF, sub: BTN.OFF_SUB };
    if (red) return { a: down ? '#64222a' : hot ? '#b0434a' : '#7c2f34', b: down ? '#64222a' : hot ? '#7a2830' : '#491920', edge: '#ff7a70', ink: '#ffe9e6', sub: '#f3c3bf' };
    if (down) return { a: '#0e5d86', b: '#0b4a6c', edge: acc, ink: '#ffffff', sub: '#c8e6f5' };
    if (o.main) return { a: hot ? '#e2fcff' : '#9df4ff', b: hot ? '#5fd5ff' : '#2cbcf5', edge: '#ffffff', ink: '#03202c', sub: '#0a3a4e' };
    if (o.on) return { a: '#33749c', b: '#1d4a6e', edge: acc, ink: '#ffffff', sub: '#cfe8f7' };
    return { a: hot ? '#31739f' : '#284468', b: hot ? '#1f5480' : '#162640', edge: acc, ink: hot ? '#ffffff' : '#d5ecff', sub: hot ? '#dcefff' : '#a4bcd6' };
  }
  /* line icons for the keys, on a 16-unit square; a word without one keeps the sheet's picture */
  const LINE = {
    launch: 'M8 1.5c2.6 2 3.4 4.8 2.8 8.200H5.200C4.600 6.300 5.400 3.500 8 1.500zM5.200 8 3 10.800l2.300.2M10.800 8 13 10.800l-2.300.2M7 12.500v1.700M9 12.500v1.700',
    back: 'M13 8H3M7 4 3 8l4 4', town: 'M2 14V7l4-3v10M6 14V2.500h5V14M11 7h3v7M1 14h14M8 5.500h1M8 8h1M8 10.500h1',
    padlock: 'M3.500 7h9v6.500h-9zM5.500 7V5a2.500 2.500 0 0 1 5 0v2', pin: 'M8 14s4.500-4.300 4.500-7.500a4.500 4.500 0 0 0-9 0C3.500 9.700 8 14 8 14zM8 5v3M6.500 6.500h3',
    repair: 'M10.500 2.500a3.500 3.500 0 0 0-3.300 4.700L2.500 12l1.500 1.500 4.800-4.700a3.500 3.500 0 0 0 4.500-4.300L11 6.500 9.500 5z',
    cross: 'M4 4l8 8M12 4l-8 8', check: 'M3 8.500l3.500 3.500L13 4.500', plus: 'M8 3v10M3 8h10', minus: 'M3 8h10',
    cart: 'M1.500 3H4l1.500 7.500h7L14 5H4.600M6.500 13h.1M11.500 13h.1', pencil: 'M3 13l.5-2.500L11 3l2 2-7.500 7.500z',
    sell: 'M8 2v12M11 4.500C10 3.300 5 3 5 5.700S11 7.800 11 10.500 6 12.800 5 11.500', money: 'M8 2v12M11 4.500C10 3.300 5 3 5 5.700S11 7.800 11 10.500 6 12.800 5 11.500',
    upgrade: 'M8 13V4M4 8l4-4 4 4M4 14h8', shelflevel: 'M8 13V4M4 8l4-4 4 4M4 14h8', trash: 'M3 4.500h10M6 4.500V3h4v1.500M4.500 4.500l.7 9h5.600l.7-9',
    crew: 'M8 8a2.700 2.700 0 1 0 0-5.400A2.700 2.700 0 0 0 8 8zM3 14c.3-3 2.300-4.500 5-4.500s4.700 1.500 5 4.500', commander: 'M8 8a2.700 2.700 0 1 0 0-5.400A2.700 2.700 0 0 0 8 8zM3 14c.3-3 2.300-4.500 5-4.500s4.700 1.500 5 4.500',
    cargo: 'M2.500 5 8 2.300 13.500 5v6.500L8 14l-5.500-2.500zM2.500 5 8 7.700 13.500 5M8 7.700V14', contract: 'M4 2h6l2.500 2.500V14H4zM6 7h4.500M6 9.500h4.500M6 12h2.500',
    warning: 'M8 2l6.500 11.500h-13zM8 6.500v3.500M8 11.900v.1', wanted: 'M8 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM8 1v4M8 11v4M1 8h4M11 8h4',
    chronicle: 'M3 3h4.200c.5 0 .8.4.8.800V13.500c0-.5-.5-.8-1-.8H3zM13 3H8.800c-.5 0-.8.4-.8.800V13.500c0-.5.5-.8 1-.8h4z', interior: 'M2.500 3h11v10h-11zM8 3v4M8 10v3M2.500 8h3',
    settings: 'M3 4.500h10M3 8h10M3 11.500h10M6 3v3M10.500 6.500v3M5 10v3', arrow: 'M3 8h10M9 4l4 4-4 4',
    /* the nine buildings (update392): the header's keys, the room's own plate, the town's signs */
    b_hangar: 'M2 13.500V7.500a6 6 0 0 1 12 0v6M4.800 13.500V8.500h6.400v5M4.800 11h6.400M1 13.500h14', b_armoury: 'M1.500 6h8.700V4.700h2V6h2.300v2.600h-2.300V10h-2V8.600H8.300l-1.300 4.700H3.700L5 8.600H1.500z',
    b_barracks: 'M2 3v10.500M14 8.500v5M2 11.200h12M2 8.500h12c0-1.500-.8-2.300-2.200-2.300H7.300v2.300M4.700 6.900a1.100 1.100 0 1 0 0-2.200 1.100 1.100 0 0 0 0 2.200z',
    b_mess: 'M3 6h8v4.300a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3zM11 7h1.200a1.700 1.700 0 0 1 0 3.400H11M5.400 4V2.400M8.500 4V2.400', b_supply: 'M2.500 5 8 2.300 13.500 5v6.500L8 14l-5.500-2.500zM2.500 5 8 7.700 13.500 5M8 7.700V14',
    b_works: 'M3 3.200a7.600 7.600 0 0 0 9.300 9.300zM7.600 7.800l3.600-3.600M12.200 3.200h.1M5.800 11.200 4.300 14h5.200l-1.100-1.700', b_wanted: 'M3.500 2h9v12h-9zM8 7.600a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3zM5.600 11.300c.2-1.500 1.100-2.200 2.400-2.200s2.200.700 2.400 2.200',
    b_gate: 'M4.800 13.200a6 6 0 1 1 6.400 0M8 5.400a2.700 2.700 0 1 0 0 5.400 2.700 2.700 0 0 0 0-5.400zM2.500 14.300h11', b_hill: 'M5 13.500V6a3 3 0 0 1 6 0v7.500M2.500 13.500h11M8 5.800v4M6.500 7.300h3',
  };
  const _paths = {};
  /** A key's icon in its own ink; false when there is no line for it (or no Path2D). */
  function lineIcon(ctx, key, cx, cy, size, col) {
    if (!LINE[key] || typeof Path2D === 'undefined') return false;
    const p = _paths[key] ??= new Path2D(LINE[key]), k = size / 16;
    ctx.save(); ctx.translate(cx - size / 2, cy - size / 2); ctx.scale(k, k);
    ctx.strokeStyle = col; ctx.lineWidth = 1.7; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(p);
    ctx.restore();
    return true;
  }

  /** A framed console of dark glass, its title on a plate at the top (the kit's PANEL FRAME). */
  function panel(ctx, x, y, w, h, o = {}) {
    const acc = o.accent ?? '#4db8ff', glass = o.glass ?? 0.82;
    if (SKIN.on) {
      const TR = _trim();
      ctx.save(); if (TR) TR.panel(ctx, x, y, w, h, { ...o, accent: acc, glass }); else _panelGold(ctx, x, y, w, h, glass, o);
      if (o.title) titlePlate(ctx, x + 14, y - 12, o.title, { icon: o.icon, accent: acc, count: o.count, size: o.titleSize });
      ctx.restore();
      return { x, y, w, h, top: y + (o.title ? 30 : 10) };
    }
    ctx.save();
    // the glass: dark, a little lighter at the top, a faint sheen
    if (ctx.createLinearGradient) {
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, `rgba(14,22,38,${glass})`); g.addColorStop(1, `rgba(6,10,18,${Math.min(1, glass + 0.06)})`);
      ctx.fillStyle = g;
    } else ctx.fillStyle = `rgba(8,12,22,${glass})`;
    if (glass > 0) ctx.fillRect(x, y, w, h);                 // glass 0: the frame alone, round a picture (update338)
    if (glass > 0 && ctx.createLinearGradient && w > 200) {
      const s = ctx.createLinearGradient(x, y, x + w * 0.4, y + h * 0.6);
      s.addColorStop(0, 'rgba(160,200,255,0.05)'); s.addColorStop(1, 'rgba(160,200,255,0)');
      ctx.fillStyle = s; ctx.fillRect(x, y, w, h);
    }
    const A = _img(ART.panel.name);
    if (A) nine(ctx, A, x - 4, y - 4, w + 8, h + 8, ART.panel.border, ART.panel.draw);
    else _steel(ctx, x - 3, y - 3, w + 6, h + 6, { thick: 4, bracket: 18 });
    // the room's colour: a thin line inside the frame
    ctx.strokeStyle = rgba(acc, 0.35); ctx.lineWidth = 1; ctx.strokeRect(x + 2.5, y + 2.5, w - 5, h - 5);
    if (o.title) titlePlate(ctx, x + 14, y - 12, o.title, { icon: o.icon, accent: acc, count: o.count, size: o.titleSize });
    ctx.restore();
    return { x, y, w, h, top: y + (o.title ? 30 : 10) };
  }

  /** The bevelled plate a panel's title stands on — its width follows the words. */
  function titlePlate(ctx, x, y, title, o = {}) {
    const acc = o.accent ?? '#4db8ff', size = o.size ?? 13, ih = o.h ?? 28, small = ih < 24;      // update374 (jj: the windows' titles a little smaller): was 15; `h`: a low plate (update392)
    ctx.font = `${size}px ${FONT.title}`;
    const tw = ctx.measureText?.(title)?.width ?? title.length * size * 0.7;
    ctx.font = `${size - 2}px ${FONT.data}`;
    const cw = o.count ? (ctx.measureText?.(o.count)?.width ?? 30) + 10 : 0;
    const w = tw + cw + (small ? (o.icon ? 24 : 8) + 14 : (o.icon ? 34 : 18) + 22), sl = small ? 6 : 9;
    const A = SKIN.on ? null : _img(ART.title.name), TR = _trim();
    if (TR) TR.plate(ctx, x, y, w, ih, { accent: acc });
    else if (SKIN.on) {
      ctx.beginPath(); ctx.moveTo(x, y + ih / 2); ctx.lineTo(x + sl, y + 1); ctx.lineTo(x + w - sl, y + 1); ctx.lineTo(x + w, y + ih / 2); ctx.lineTo(x + w - sl, y + ih - 1); ctx.lineTo(x + sl, y + ih - 1); ctx.closePath();
      ctx.fillStyle = _grad(ctx, x, y, w, ih, '#1e2140', '#0c0e1a'); ctx.fill();
      ctx.strokeStyle = GOLD.hi; ctx.lineWidth = small ? 1.2 : 1.5; ctx.stroke();
      _gem(ctx, x, y + ih / 2, small ? 2.2 : 3); _gem(ctx, x + w, y + ih / 2, small ? 2.2 : 3);
    } else if (A) {
      const c = ART.title.cap, k = ih / A.height, dc = c * k;
      ctx.drawImage(A, 0, 0, c, A.height, x, y, dc, ih);
      ctx.drawImage(A, c, 0, A.width - 2 * c, A.height, x + dc, y, w - 2 * dc, ih);
      ctx.drawImage(A, A.width - c, 0, c, A.height, x + w - dc, y, dc, ih);
    } else {
      ctx.fillStyle = '#121a2a';
      ctx.beginPath(); ctx.moveTo(x, y + ih); ctx.lineTo(x + 10, y); ctx.lineTo(x + w - 10, y); ctx.lineTo(x + w, y + ih); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = _S().hi; ctx.lineWidth = 1.5; ctx.stroke();
      R(ctx, x + 14, y + 3, w - 28, 1, rgba(acc, 0.5));
      R(ctx, x + 6, y + ih - 6, 2, 2, _S().rivet); R(ctx, x + w - 8, y + ih - 6, 2, 2, _S().rivet);
    }
    const is0 = small ? 13 : 16, inner = tw + (o.icon ? is0 + (small ? 4 : 6) : 0) + cw;
    let tx = SKIN.on ? x + (w - inner) / 2 : x + (small ? 9 : 14);      // in the middle of the plate (update392): it has two points now, not a slope
    if (o.icon) { const is = is0; icon(ctx, o.icon, tx + is / 2, y + ih / 2 + (small ? 0.5 : 1), is, acc); tx += is + (small ? 4 : 6); }
    text(ctx, title, tx, y + ih / 2 + size * 0.36, { size, col: SKIN.on && acc === '#4db8ff' ? '#f6d88f' : TR ? TR.ink(acc) : acc, title: true });
    if (o.count) text(ctx, o.count, tx + tw + 10, y + ih / 2 + size * 0.36, { size: size - 2, col: '#d8e2f0' });
    return { x, y, w, h: ih };
  }

  /** A card's frame: normal, picked (lit with the room's colour), under the pointer, or locked. */
  function card(ctx, x, y, w, h, o = {}) {
    const acc = o.accent ?? '#4db8ff';
    if (_trim()) { UITrim.card(ctx, x, y, w, h, { ...o, accent: acc }); return; }
    if (SKIN.on) {
      R(ctx, x, y, w, h, '#0d0f1b');
      ctx.fillStyle = o.sel ? _grad(ctx, x, y, w, h, 'rgba(34,82,184,0.72)', 'rgba(22,48,108,0.72)', w > h) : o.locked ? 'rgba(255,235,190,0.02)' : o.hot ? 'rgba(88,140,235,0.2)' : 'rgba(255,235,190,0.05)';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = o.sel ? '#f0c869' : rgba(GOLD.hi, o.locked ? 0.3 : o.hot ? 0.95 : 0.5); ctx.lineWidth = o.sel ? 2 : 1;
      const i = o.sel ? 1 : 0.5; ctx.strokeRect(x + i, y + i, w - 2 * i, h - 2 * i);
      if (o.sel && acc) { ctx.fillStyle = acc; ctx.fillRect(x + 2, y + 2, 3, h - 4); }
      return;
    }
    const A = _img(ART.cards.name);
    if (A) {
      const s = o.locked ? 2 : (o.sel || o.hot) ? 1 : 0, C = ART.cards;
      nine(ctx, A, x, y, w, h, C.border, C.draw, s * C.slot + C.pad, C.pad, C.slot - 2 * C.pad, C.slot - 2 * C.pad);
    } else {
      R(ctx, x, y, w, h, o.locked ? '#0c1018' : o.hot ? '#1a2436' : '#121a28');
      if (ctx.createLinearGradient && !o.locked) {
        const g = ctx.createLinearGradient(0, y, 0, y + h);
        g.addColorStop(0, 'rgba(120,160,220,0.06)'); g.addColorStop(1, 'rgba(0,0,0,0.15)');
        ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      }
      if (o.locked) {                                                         // the fine hatching of a closed card
        ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
        ctx.strokeStyle = 'rgba(90,100,120,0.18)'; ctx.lineWidth = 1;
        for (let k = -h; k < w; k += 7) { ctx.beginPath(); ctx.moveTo(x + k, y + h); ctx.lineTo(x + k + h, y); ctx.stroke(); }
        ctx.restore();
      }
      ctx.strokeStyle = _S().mid; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      R(ctx, x + 1, y + 1, w - 2, 1, _S().hi);
      [[x + 3, y + 3], [x + w - 5, y + 3], [x + 3, y + h - 5], [x + w - 5, y + h - 5]].forEach(([a, b]) => R(ctx, a, b, 2, 2, _S().rivet));
    }
    if (o.sel) {                                                             // picked: the room's colour, glowing
      ctx.save();
      ctx.shadowColor = acc; ctx.shadowBlur = 10;
      ctx.strokeStyle = acc; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      ctx.restore();
    } else if (o.hot) { ctx.strokeStyle = rgba(acc, 0.55); ctx.lineWidth = 1; ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3); }
  }

  const BTN = { VEIL: 0.62, OFF: '#a3afc2', OFF_SUB: '#8794aa' };
  /* TWO LINES INSIDE THE STEEL (update373): the second line of a low button was written on its lower edge, cut in half
     (HIRE A RECRUIT, ADOPT A CAT, PACK THE HOLD…). The pair is set as one block in the middle, the small line a size
     smaller on a low button. Returns the two baselines and the small line's size. */
  function twoLines(y, h, size) {
    const sub = h >= 42 ? 10 : 9, cap = size * 0.7, cs = sub * 0.7, gap = Math.max(3, Math.min(7, (h - 14 - cap - cs) / 2));
    const top = y + (h - cap - gap - cs) / 2 - 1;
    return { ty: top + cap, sy: top + cap + gap + cs, sub };
  }

  /** A button in one of four states; the room's colour on its edge and its word. */
  function button(ctx, x, y, w, h, label, o = {}) {
    const acc = o.accent ?? '#4db8ff', st = o.state ?? 'normal', dis = st === 'disabled';
    const A = _img(ART.buttons.name), L = SKIN.on ? keyLook(acc, st, o) : null;
    ctx.save();
    if (L && _trim()) {
      const dy = st === 'pressed' ? 1 : 0;
      UITrim.key(ctx, x, y + dy, w, h - dy, { accent: acc, state: st, main: o.main, on: o.on, look: L });
    } else if (L) {
      const c = Math.min(12, h * 0.26, w * 0.2), dy = st === 'pressed' ? 1 : 0;
      _cut(ctx, x, y + dy, w, h - dy, c); ctx.fillStyle = _grad(ctx, x, y, w, h, L.a, L.b); ctx.fill();
      if (L.edge) {
        const e = h >= 26 ? 2 : 1.5;
        ctx.fillStyle = L.edge; ctx.globalAlpha *= st === 'hover' || o.on || o.main ? 1 : 0.75;
        ctx.beginPath(); ctx.moveTo(x, y + h - e); ctx.lineTo(x + w - c + e, y + h - e); ctx.lineTo(x + w - c, y + h); ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill();
        ctx.globalAlpha /= st === 'hover' || o.on || o.main ? 1 : 0.75;
      }
    } else if (A) {
      /* the hover slot of the sheet has a white inner frame (jj 17.12: „hover — biała ramka, brzydko”): the normal plate,
         lit in the room's colour below instead (update365) */
      const B = ART.buttons, [sx, sy] = B.slots[st === 'hover' ? 'normal' : st] ?? B.slots.normal;
      const d = Math.min(B.draw, h / 3);
      const xs = [x, x + d, x + w - d, x + w], ys = [y, y + d, y + h - d, y + h];
      const us = [sx, sx + B.bx, sx + B.w - B.bx, sx + B.w], vs = [sy, sy + B.by, sy + B.h - B.by, sy + B.h];
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) ctx.drawImage(A, us[i], vs[j], us[i + 1] - us[i], vs[j + 1] - vs[j], xs[i], ys[j], xs[i + 1] - xs[i], ys[j + 1] - ys[j]);
    } else {
      R(ctx, x, y, w, h, dis ? '#10141c' : st === 'pressed' ? '#0c1220' : st === 'hover' ? '#1c2a40' : '#141e30');
      if (!dis && ctx.createLinearGradient) {
        const g = ctx.createLinearGradient(0, y, 0, y + h);
        g.addColorStop(0, st === 'pressed' ? 'rgba(0,0,0,0.25)' : 'rgba(160,200,255,0.08)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
      }
      ctx.strokeStyle = dis ? '#252c38' : _S().mid; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
      if (!dis) { R(ctx, x + 2, y + 2, w - 4, 1, _S().hi); R(ctx, x + 3, y + h / 2 - 1, 2, 2, _S().rivet); R(ctx, x + w - 5, y + h / 2 - 1, 2, 2, _S().rivet); }
    }
    /* THE EDGE, QUIETER (update365, jj 17.12: „HIRE A RECRUIT — za gruba zielona ramka”, „ramki na przyciskach i hover —
       tragedia”): one thin line inside the steel in the room's colour — brighter for the main ones, a soft wash of the
       colour over the glass under the pointer, a short glow only while it is on or pressed */
    const ins = Math.max(3, Math.min(6, h / 6));
    if (!L) {
    if (!dis && st === 'hover') { ctx.fillStyle = rgba(acc, 0.10); ctx.fillRect(x + ins, y + ins, w - 2 * ins, h - 2 * ins); }
    if (!dis && (o.on || st === 'pressed')) { ctx.shadowColor = acc; ctx.shadowBlur = 6; }
    if (!dis) {
      ctx.strokeStyle = rgba(acc, st === 'hover' || o.on ? 0.9 : o.main ? 0.7 : 0.35); ctx.lineWidth = 1;
      ctx.strokeRect(x + ins + 0.5, y + ins + 0.5, w - 2 * ins - 1, h - 2 * ins - 1);
    }
    ctx.shadowBlur = 0;
    /* A LOCKED BUTTON SAYS WHY (update373): grey letters on the grey plate could not be read — not the word, not the reason
       under it. The plate goes dark behind them and they are a light, quiet steel. */
    if (dis) { ctx.fillStyle = `rgba(8,11,18,${BTN.VEIL})`; ctx.fillRect(x + ins, y + ins, w - 2 * ins, h - 2 * ins); }
    }
    const size = o.size ?? (h >= 38 ? 14 : h >= 24 ? 12 : 11), col = L ? L.ink : dis ? BTN.OFF : (o.on || st === 'hover' || o.main) ? acc : '#c8d4e4';
    const two = o.sub ? twoLines(y, h, size) : null;
    const ty = two ? two.ty : y + h / 2 + size * 0.36;
    /* THE WORDS FIT THE BUTTON (update361, jj 17.12: „teksty za duże, wychodzą poza ramki"): a long label steps its
       size down to 8 px, then loses letters (…) — never past the steel */
    if (L && o.icon) label = String(label).replace(/^[▲◀◂]\s*/, '');      // its icon says it (update379)
    let fs = size, lw = 0;
    const room = w - 14 - (o.icon ? size + 10 : 0);
    for (;;) {
      ctx.font = o.font ?? `${fs}px ${FONT.data}`;
      lw = ctx.measureText?.(label)?.width ?? label.length * fs * 0.6;
      if (lw <= room || fs <= 8 || o.font) break;
      fs--;
    }
    if (lw > room && room > 12) {
      let s2 = label;
      while (s2.length > 2 && (ctx.measureText?.(s2 + '\u2026')?.width ?? (s2.length + 1) * fs * 0.6) > room) s2 = s2.slice(0, -1);
      label = s2 + '\u2026'; lw = ctx.measureText?.(label)?.width ?? label.length * fs * 0.6;
    }
    let lx = x + w / 2 - lw / 2;
    if (o.icon) { lx += (fs + 8) / 2; if (!(L && lineIcon(ctx, o.icon, lx - fs / 2 - 6, ty - size * 0.36, fs + 3, col))) icon(ctx, o.icon, lx - fs / 2 - 6, ty - size * 0.36, fs + 3, col); }
    ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.fillText(label, lx, ty);
    if (two) {
      let ss = two.sub, sub = o.sub; const wide = () => (ctx.font = `${ss}px ${FONT.data}`, ctx.measureText?.(sub)?.width ?? sub.length * ss * 0.6);
      while (wide() > w - 14 && ss > 8) ss--;
      while (wide() > w - 14 && sub.length > 3) sub = sub.replace(/.\u2026?$/, '') + '\u2026';
      text(ctx, sub, x + w / 2, two.sy, { size: ss, col: L ? L.sub : dis ? BTN.OFF_SUB : '#8a9fb8', align: 'center' });
    }
    ctx.restore();
  }

  /** EVEN PIPS (update365, jj 17.12: „HP w hangarze ma nierówne pipsy, tak samo O2 i He2 w loadout”): `n` segments in
   *  `w` px with gaps of `gap` (a narrower gap when they are many and thin) — every segment the same width. FROM END TO
   *  END (update374, jj 22.12: „bary … mają czarne przestrzenie na początku albo na końcu”): whole pixels left up to a
   *  segment's worth of black at both ends; the width is the exact share now, so the first pip starts at the channel's
   *  wall and the last one ends at the other. Returns [gap, segment width, left margin 0]. */
  function _even(w, n, gap) {
    n = Math.max(1, n | 0);
    let g = gap; if ((w - g * (n - 1)) / n < 3 && g > 1) g = 1;
    if ((w - g * (n - 1)) / n < 1) g = 0;                     // too many for the room: no gaps at all
    return [g, Math.max(0.5, (w - g * (n - 1)) / n), 0];
  }
  /** A segmented bar in its holder; `icon` in the socket on its left. x, y, w, h: the holder (with the art) — the
   *  channel inside it is filled; `segments` 0 is one even fill. Returns the channel's rectangle. */
  function bar(ctx, x, y, w, h, pct, o = {}) {
    const col = o.col ?? '#1aff8c', seg = o.segments ?? 5, p = Math.max(0, Math.min(1, pct));
    const A = _img(ART.bar.name);
    if (A && h >= 14) return _barArt(ctx, A, x, y, w, h, p, col, seg, o);
    let bx = x, bw = w;
    if (o.icon) { icon(ctx, o.icon, x + h / 2 + 1, y + h / 2, h + 4, o.iconCol ?? col); bx += h + 6; bw -= h + 6; }
    R(ctx, bx, y, bw, h, '#0a0e16'); ctx.strokeStyle = _S().mid; ctx.lineWidth = 1; ctx.strokeRect(bx + 0.5, y + 0.5, bw - 1, h - 1);
    const [gap, sw, off] = _even(bw - 2, seg, 2), lit = p * seg;
    for (let i = 0; i < seg; i++) {
      const f = Math.max(0, Math.min(1, lit - i)), sx = bx + 1 + off + i * (sw + gap);
      P(ctx, sx, y + 1, sw, h - 2, rgba(col, 0.2));
      if (f > 0) { P(ctx, sx, y + 1, sw * f, h - 2, col); P(ctx, sx, y + 1, sw * f, 1, 'rgba(255,255,255,0.35)'); }
    }
    return { x: bx, y, w: bw, h };
  }
  /* the holder from the v43 sheet: its ends as they are (scaled to the height), its middle stretched */
  function _barArt(ctx, A, x, y, w, h, p, col, seg, o) {
    const B = ART.bar, k = A.width / B.W, s = h / B.H;
    const piece = SKIN.on ? () => {} : (sx0, sx1, dx, dw) => ctx.drawImage(A, sx0 * k, 0, (sx1 - sx0) * k, A.height, dx, y, dw, h);
    ctx.save(); ctx.imageSmoothingEnabled = true; if (ctx.imageSmoothingQuality !== undefined) ctx.imageSmoothingQuality = 'high';
    if (SKIN.on) {                                          // the same channel in a plain gold holder
      const top = B.chan[1] * s - 2, hh = (B.chan[3] - B.chan[1]) * s + 4, TR = _trim();
      if (TR) {
        const scx = x + (B.sock[0] + B.sock[2]) / 2 * s, r = h * 0.44, x0 = o.icon ? scx : x + 1;      // the holder runs into its socket
        TR.holder(ctx, x0, y + top + 0.5, x + w - 1 - x0, hh - 1);
        if (o.icon) TR.socket(ctx, scx, y + top + hh / 2, r * 2);
      } else {
      ctx.fillStyle = '#0a0b14'; ctx.fillRect(x, y + top, w, hh); ctx.strokeStyle = rgba(GOLD.hi, 0.75); ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + top + 0.5, w - 1, hh - 1);
      if (o.icon) { const r = h * 0.4, cx = x + (B.sock[0] + B.sock[2]) / 2 * s; ctx.fillStyle = '#12142a'; ctx.beginPath(); ctx.arc(cx, y + top + hh / 2, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      }
    }
    const wall = SKIN.on && _trim() ? 3 : 0, right = wall || (B.W - B.chan[2]) * s;      // the channel from wall to wall (update392; jj 22.12: no black at the ends)
    let left;
    if (o.icon) { left = B.chan[0] * s; piece(0, B.chan[0], x, left); }
    else {
      const a = B.capL * s, b = (B.chan[0] - B.seamL) * s; left = wall || a + b;
      piece(0, B.capL, x, a); piece(B.seamL, B.chan[0], x + a, b);
    }
    piece(B.mid[0], B.mid[1], x + left - 0.5, Math.max(0, w - left - right) + 1);
    piece(B.chan[2], B.W, x + w - right, right);
    ctx.restore();
    if (o.icon) {
      const S = B.sock, cx = x + (S[0] + S[2]) / 2 * s, cy = y + (S[1] + S[3]) / 2 * s;
      icon(ctx, o.icon, cx, cy, (S[2] - S[0]) * s * 0.86, o.iconCol ?? col);
    }
    const cx0 = x + left + 0.5, cy0 = y + B.chan[1] * s + 1, cw = w - left - right - 1, ch = (B.chan[3] - B.chan[1]) * s - 2;
    if (cw <= 2 || ch <= 1) return { x: cx0, y: cy0, w: cw, h: ch };
    if (seg > 0) {
      const [gap, sw, off] = _even(cw, seg, Math.max(1, Math.round(ch / 6))), lit = p * seg;
      for (let i = 0; i < seg; i++) {
        const f = Math.max(0, Math.min(1, lit - i)), sx = cx0 + off + i * (sw + gap);
        P(ctx, sx, cy0, sw, ch, f >= 1 ? col : (o.emptyCol ?? rgba(col, 0.2)));
        if (f > 0) { P(ctx, sx, cy0, sw * f, ch, col); P(ctx, sx, cy0, sw * f, Math.max(1, ch / 5), 'rgba(255,255,255,0.32)'); }
      }
    } else if (p > 0) {
      R(ctx, cx0, cy0, Math.max(2, cw * p), ch, col); R(ctx, cx0, cy0, Math.max(2, cw * p), Math.max(1, ch / 5), 'rgba(255,255,255,0.32)');
    }
    return { x: cx0, y: cy0, w: cw, h: ch };
  }

  /* ── THE ICONS, drawn in code (the v41 sheet replaces them) ── */
  /* ── RICH TEXT: A WORD THAT NAMES A THING CARRIES ITS ICON AND ITS COLOUR (update369, jj 18.12: „w instrukcji jak grać …
     umieszczaj ikonki modułów i itemów — jak mówisz o powietrzu, to ikonka i kolor odpowiedni — i tak do wszystkiego;
     wszystkie nasze teksty, dialogi powinny to mieć”). The keywords below, wherever they stand in a line, get the icon of
     the kit's sheet before them and their own colour; everything else keeps the line's colour. Longest first. ── */
  const RICH = [
    ['LIFE SUPPORT', 'oxygen', '#8fd4ff'], ['AIR TANK', 'air', '#8fd4ff'], ['CREW LIST', 'crew', '#1aff8c'],
    ['O₂', 'oxygen', '#8fd4ff'], ['O2', 'oxygen', '#8fd4ff'], ['air', 'air', '#8fd4ff'], ['AIR', 'air', '#8fd4ff'],
    ['COCKPIT', 'cockpit', '#ffd700'], ['PILOT', 'cockpit', '#ffd700'], ['pilot', 'cockpit', '#ffd700'],
    ['ENGINES', 'engines', '#1aff8c'], ['ENGINE', 'engines', '#1aff8c'], ['ENG', 'engines', '#1aff8c'], ['engines', 'engines', '#1aff8c'],
    ['REACTOR', 'reactor', '#ffb020'], ['reactor', 'reactor', '#ffb020'],
    ['WEAPONS', 'weapon', '#ff7c20'], ['WEAPON', 'weapon', '#ff7c20'], ['WPN', 'weapon', '#ff7c20'],
    ['GUNS', 'weapon', '#ff7c20'], ['GUN', 'weapon', '#ff7c20'], ['guns', 'weapon', '#ff7c20'], ['gun', 'weapon', '#ff7c20'],
    ['SHIELDS', 'shield', '#4db8ff'], ['SHIELD', 'shield', '#4db8ff'], ['shields', 'shield', '#4db8ff'],
    ['MEDBAY', 'medbay', '#ff8fa0'], ['medbay', 'medbay', '#ff8fa0'], ['MEDKIT', 'medkit', '#1aff8c'], ['medkit', 'medkit', '#1aff8c'],
    ['HEALS', 'heart', '#ff8fa0'], ['heals', 'heart', '#ff8fa0'], ['HEAL', 'heart', '#ff8fa0'], ['heal', 'heart', '#ff8fa0'], ['suit', 'air', '#8fd4ff'], ['bottle', 'air', '#8fd4ff'],
    ['FEED', 'ration', '#ffb020'], ['rations', 'ration', '#ffb020'],
    /* a house by its name: its mark and its colour, always (update381) */
    ['PEGASUS', 'corp_pegasus', '#9fdcff'], ['Pegasus', 'corp_pegasus', '#9fdcff'], ['TERRA', 'corp_terra', '#ff9a40'], ['Terra', 'corp_terra', '#ff9a40'],
    ['AQUARIUS', 'corp_aquarius', '#4db8ff'], ['Aquarius', 'corp_aquarius', '#4db8ff'], ['PHOENIX', 'corp_phoenix', '#ff5544'], ['SYNDICATE', 'corp_crime', '#ff3b3b'], ['Syndicate', 'corp_crime', '#ff3b3b'], ['Phoenix', 'corp_phoenix', '#ff5544'], ['HULL', 'hull', '#c8d8e8'], ['hull', 'hull', '#c8d8e8'],
    ['power', 'power', '#ffd27a'], ['POWER', 'power', '#ffd27a'],
    ['He2', 'he2', '#ff6b8a'], ['CC', 'money', '#ffd700'],
    ['CREW', 'crew', '#1aff8c'], ['crew', 'crew', '#1aff8c'], ['hands', 'crew', '#1aff8c'], ['hand', 'crew', '#1aff8c'],
    ['repairs', 'repair', '#1aff8c'], ['REPAIR', 'repair', '#1aff8c'],
    ['BROKER', 'sell', '#ffd700'], ['DRYDOCK', 'hull', '#4db8ff'], ['GUNSMITH', 'weapon', '#ff5566'],
    ['PROBE', 'info', '#ffd27a'], ['CARGO', 'cargo', '#c8a860'], ['cargo', 'cargo', '#c8a860'],
  ];
  const RICH_RE = new RegExp('(?<![A-Za-z0-9₂])(' + RICH.map(([k]) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![A-Za-z0-9₂])', 'g');
  const RICH_OF = Object.fromEntries(RICH.map(([k, ic, col]) => [k, { ic, col }]));
  /** The pieces of a line: [{ t, col, ic? }] — a keyword is a piece of its own with its icon. */
  function richPieces(text, col) {
    const out = [], s = String(text ?? '');
    let last = 0;
    s.replace(RICH_RE, (m, k, at) => {
      if (at > last) out.push({ t: s.slice(last, at), col });
      out.push({ t: m, col: RICH_OF[m].col, ic: RICH_OF[m].ic });
      last = at + m.length;
      return m;
    });
    if (last < s.length) out.push({ t: s.slice(last), col });
    return out;
  }
  /**
   * Draw `text` (a string, or runs [[text, colour], …]) from x, y, wrapped at `maxW` (0: no wrap), line height `lh`,
   * in `col`, each keyword with its icon (`size` px) and colour. The font is the caller's. Returns { x, y } where it ended.
   */
  function rich(ctx, text, x, y, o = {}) {
    const maxW = o.maxW ?? 0, lh = o.lh ?? 14, col = o.col ?? '#d8e2f0', size = o.size ?? 12, gap = 2;
    const runs = Array.isArray(text) ? text : [[text, col]];
    const pieces = runs.flatMap(([t, c]) => richPieces(t, c ?? col));
    const W = (t) => ctx.measureText?.(t)?.width ?? String(t).length * 6.6;
    let cx = x, cy = y;
    const ensure = (w) => { if (maxW && cx > x && cx + w > x + maxW) { cx = x; cy += lh; return true; } return false; };
    pieces.forEach(p => {
      if (p.ic) {
        const w = size + gap + W(p.t);
        ensure(w);
        if (o.icons !== false) { icon(ctx, p.ic, cx + size / 2, cy - size * 0.36, size, p.col); cx += size + gap; }
        ctx.fillStyle = p.col; ctx.fillText(p.t, cx, cy); cx += W(p.t);
        return;
      }
      String(p.t).split(/(\s+)/).forEach(word => {
        if (!word) return;
        const w = W(word);
        if (/^\s+$/.test(word)) { if (cx > x) cx += w; return; }
        ensure(w);
        ctx.fillStyle = p.col; ctx.fillText(word, cx, cy); cx += w;
      });
    });
    return { x: cx, y: cy };
  }
  /** How far `rich` would go down from y (the y of its last line) — measured, nothing drawn. */
  function richEnd(ctx, text, x, y, o = {}) {
    const noop = () => {};
    const dry = { measureText: (t) => ctx.measureText?.(t) ?? { width: String(t).length * 6.6 }, fillText: noop, fillRect: noop, drawImage: noop,
                  save: noop, restore: noop, beginPath: noop, closePath: noop, arc: noop, moveTo: noop, lineTo: noop, fill: noop, stroke: noop,
                  font: ctx.font };
    return rich(dry, text, x, y, { ...o, icons: o.icons });
  }
  /* ══ THE HOUSES' LOGOS (update382, jj 23.12: „dam ci nasze stare loga z Phase1 … możesz je robić lepiej, ale aby były
     podobne”) ══ The company's own marks, traced off its Phase 1 pictures into clean outlines (tools/v382): Aquarius the two
     waves, Pegasus the winged horse, Terra the globe in its ring, Phoenix the rising bird — and the CRIME SYNDICATE's skull.
     On a 100-unit square round 0,0; always in the house's colour (`CORP_DEFS[k].color`). */
  const LOGO = {
    aquarius: 'M-44 -5L-20 -24L-12 -10L6 -24L13 -10L31 -24L44 -6L37 -1L29 -14L12 -1L5 -13L-13 -2L-21 -13L-39 0ZM-44 25L-20 6L-12 20L6 6L13 20L31 6L44 24L37 29L29 16L12 29L5 17L-13 28L-21 17L-39 30Z',
    pegasus: 'M-1.2 41.5C-1.3 41.4 -1.6 41.3 -1.9 41.2C-2.3 41 -2.8 40.9 -3.4 40.7C-4 40.6 -4.4 40.5 -4.8 40.3C-5.1 40.2 -5.6 40 -5.8 40C-6.1 39.9 -6.5 39.8 -6.7 39.8C-7.8 39.5 -9.9 38.3 -11.8 36.8C-12.2 36.5 -12.7 36 -13.1 35.8C-14.7 34.7 -15.7 33.7 -16.7 32.2C-16.9 31.9 -17.2 31.4 -17.3 31.2C-18 30.2 -17.8 29.3 -16.5 28.7L-16.2 28.5L-9.1 28.5C-2.9 28.5 -1.8 28.5 -0.6 28.4C2.8 28.2 3 28.1 1.1 27.8C0.6 27.7 -0.3 27.5 -0.8 27.4C-2 27.1 -2.3 27.1 -4.1 26.9C-7 26.7 -7.9 26.6 -9.6 26.6C-12.4 26.5 -12.6 26.4 -13.4 26.3C-14.1 26.2 -15.5 26 -16.4 26C-18.9 25.8 -19.7 25.7 -20.7 25.3C-21.4 25.1 -21.6 25.1 -22.5 25C-24.5 24.8 -24.9 24.5 -27.6 21.8C-29.7 19.7 -30.4 18.9 -30.9 18C-31.1 17.7 -31.4 17.3 -31.6 17C-32.5 16 -32.7 15.8 -32.8 15.4C-32.9 14.9 -32.5 14.4 -32 14.2C-31.2 14 -22.1 13.9 -19.6 14.1C-16.1 14.4 -14.2 14.5 -11.8 14.4C-11 14.4 -10.9 14.4 -10.1 14.6C-8.3 15 -6.9 15 -6.9 14.5C-7 14.2 -8.3 13.9 -9.9 13.9C-10.5 13.9 -11 13.8 -11.8 13.5C-12.5 13.2 -12.6 13.2 -14.9 12.8C-15.6 12.6 -16.8 12.4 -17.5 12.3C-18.2 12.1 -19 12 -19.3 11.9C-19.6 11.9 -20.3 11.8 -20.8 11.7C-21.4 11.6 -22.3 11.5 -22.9 11.5C-23.4 11.4 -24.2 11.3 -24.6 11.3C-25 11.2 -25.9 11.1 -26.6 11C-28.3 10.8 -31 10.5 -32 10.3C-32.4 10.2 -33.3 10.1 -33.8 10C-35 9.9 -35.4 9.8 -36.2 9.5C-36.5 9.3 -37 9.1 -37.2 9.1C-38.1 8.7 -39.5 7.6 -39.9 6.8C-40 6.7 -40.2 6.3 -40.4 6.1C-40.6 5.8 -40.9 5.4 -41 5.1C-41.1 4.8 -41.4 4.3 -41.6 4.1C-41.7 3.9 -41.9 3.5 -42 3.3C-42.3 2.8 -43.2 1.3 -43.9 0.4C-44.4 -0.5 -44.7 -0.9 -45.9 -3.3C-46.2 -3.9 -46.4 -4.3 -46.8 -4.7C-47.3 -5.4 -47.6 -5.8 -47.8 -6.6C-48 -7.3 -48.1 -7.6 -48.5 -8.2C-49.7 -10.2 -48.7 -12.1 -47.1 -11.1C-46.8 -11 -46.3 -10.7 -46 -10.6C-45.4 -10.4 -45.3 -10.3 -44.2 -9.6C-43.9 -9.4 -43.4 -9.1 -43.1 -9C-42.8 -8.8 -42.3 -8.6 -42.1 -8.5C-41.9 -8.4 -41.4 -8.1 -41 -8C-40.7 -7.9 -40.2 -7.6 -40 -7.5C-39.7 -7.4 -39.3 -7.1 -38.9 -7C-38.6 -6.9 -38.1 -6.6 -37.9 -6.5C-37.7 -6.4 -37.3 -6.2 -37.1 -6.1C-36.9 -5.9 -36.3 -5.7 -35.9 -5.5C-35.4 -5.3 -34.8 -5.1 -34.4 -4.9C-34 -4.8 -33.5 -4.6 -33.1 -4.5C-32.8 -4.3 -32.2 -4.1 -31.7 -4C-31.3 -3.8 -30.7 -3.6 -30.3 -3.5C-30 -3.3 -29.4 -3.1 -29.1 -3C-28.8 -2.9 -28.3 -2.7 -27.9 -2.6C-27.5 -2.4 -26.7 -2.2 -26.1 -2C-25.5 -1.8 -24.4 -1.5 -23.8 -1.3C-21.8 -0.7 -20 -0.1 -18.9 0.2C-18.4 0.4 -17.5 0.6 -17 0.8C-16.5 0.9 -15.6 1.2 -15 1.4C-14.3 1.6 -13.5 1.8 -13.3 1.9C-11.8 2.4 -9.6 3.1 -8.8 3.3C-8.3 3.4 -7.5 3.5 -7 3.7C-6.6 3.8 -5.4 4 -4.5 4.2C-3.5 4.4 -2.4 4.6 -2 4.7C-1.6 4.8 -0.9 5 -0.2 5.1C0.7 5.2 1.1 5.3 1.8 5.6C2.3 5.7 3.1 5.9 3.6 6C4.5 6.2 4.9 6.3 5.8 6.7C6.1 6.8 6.6 7 7.1 7.1C7.5 7.2 8.2 7.4 8.5 7.5C8.9 7.7 9.6 7.9 10 8C10.4 8.2 11.1 8.4 11.5 8.5C11.9 8.7 12.6 8.9 13 9C13.4 9.2 13.9 9.4 14.2 9.5C14.5 9.6 15 9.8 15.2 9.9C15.5 10 16 10.3 16.3 10.4C16.6 10.6 17 10.8 17.2 10.9C17.5 11 19.1 11.8 20.8 12.6C24.4 14.4 24.1 14.3 24.7 14.5C24.9 14.6 26.2 15.3 27.7 16.1L30.3 17.4L31.3 18.1C37.1 22.8 38.2 24.7 36.9 28C36.3 29.5 34.5 31.2 31.2 33.6C28.5 35.5 28.3 35.7 26.7 36.5C21.5 39.4 18.7 40.3 15.6 40.5C14.9 40.5 14.1 40.6 13.7 40.7C12.5 40.9 12 40.9 10.5 41C9.7 41.1 8.3 41.2 7.5 41.2C4.6 41.5 -0.4 41.6 -1.2 41.5ZM37.8 18.9C37.6 18.8 37.1 18.5 36.1 17.7C36 17.7 35.3 17.1 34.6 16.6C32.8 15.1 30.3 13.8 27.8 12.8C27.3 12.7 26.8 12.4 26.6 12.3C26.3 12.2 25.8 12 25.5 11.9C25.1 11.8 24.7 11.6 24.4 11.5C24.2 11.3 23.7 11.1 23.3 11C22.9 10.8 22.3 10.6 22 10.4C21.7 10.3 21.1 10 20.7 9.9C20.3 9.8 19.7 9.5 19.3 9.4C19 9.2 18.4 9 18 8.9C17.6 8.8 16.9 8.6 16.6 8.4C16.2 8.3 15.6 8.1 15.2 7.9C14.8 7.8 14.2 7.6 13.9 7.5C13.5 7.4 12.9 7.2 12.6 7.1C12.2 7 11.5 6.7 11 6.6C10.5 6.4 9.7 6.2 9.2 6C8.8 5.9 8.2 5.7 7.9 5.6C7.6 5.5 6.9 5.3 6.3 5.1C3.7 4.4 2.5 3.9 2.1 3.4C1.6 2.6 1.6 2.3 2.1 -3.4C2.2 -5.4 3 -8.3 3.6 -9.8C3.9 -10.3 4.3 -11.2 4.5 -11.7C5.2 -13.2 6.1 -14.9 6.4 -15.5C6.6 -15.7 6.8 -16.2 7 -16.6C7.2 -17 7.6 -17.6 8 -18.2C8.4 -18.8 8.9 -19.5 9.1 -19.8C9.6 -20.7 13.2 -24.5 14.4 -25.4C16 -26.6 16.3 -26.9 18.2 -28C18.7 -28.4 19.4 -28.8 19.7 -28.9C20 -29 20.5 -29.3 20.9 -29.4C21.2 -29.6 21.9 -29.9 22.3 -30.1C22.8 -30.2 23.4 -30.5 23.7 -30.6C25.8 -31.4 28 -31.4 29.7 -30.5C30.6 -30 30.8 -30.1 32.5 -31.9C34 -33.6 34.3 -33.9 34.9 -33.9C35.7 -33.9 36.1 -33.1 36.5 -31.4C36.7 -30.2 37.2 -30.2 38.7 -31.7C40.6 -33.6 41.6 -32.5 41.2 -28.8C41 -27.3 40.6 -26.2 39.6 -24.6C39 -23.7 39.1 -23.2 40 -22.1C40.3 -21.8 40.6 -21.3 40.8 -21.1C41 -20.6 41.3 -20.2 41.9 -19.3C42.7 -18.2 42.8 -17.9 43 -16C43.2 -14.6 43.2 -14.5 43.5 -13.6C43.6 -13.3 43.8 -12.6 43.9 -12.2C44 -11.3 44.7 -9.7 45.4 -8.6C45.6 -8.4 45.8 -8.1 45.8 -7.9C46.1 -7.4 46.3 -7.1 46.9 -6.8C48.4 -6 49.1 -4 48.4 -2.4C48.3 -2.2 48.1 -1.7 47.9 -1.4C47.7 -1 47.5 -0.4 47.4 -0.2C47.2 0.1 47 0.6 46.9 0.9C46 3 43.5 3.8 39.6 3.3C38.1 3.1 36.8 2.2 36.3 1.1C34.6 -2.6 33.9 -3.4 31.7 -4.2C29.7 -4.8 29.5 -4.6 29.9 -0.9C30 -0.3 30.1 0.4 30.1 0.6C30.2 1.3 30.3 1.7 30.9 2.6C31.6 3.7 31.7 3.9 31.9 4.8C32 5.3 32.2 5.8 32.4 6.1C32.5 6.4 32.7 6.9 32.8 7.2C33 7.6 33.2 8 33.4 8.2C34 9.1 35.3 11.6 35.8 12.9C36.2 13.7 36.3 13.9 37 14.9C38.8 17.4 39.3 19.7 37.8 18.9ZM-2.4 2.7C-2.5 2.7 -2.9 2.6 -3.2 2.6C-3.5 2.5 -4.4 2.3 -5.2 2.2C-6 2 -7 1.8 -7.3 1.7C-7.7 1.6 -8.5 1.5 -9 1.4C-10.1 1.2 -10.2 1.2 -12 0.7C-14.7 -0.2 -16.6 -1.8 -16.6 -3.4C-16.6 -4.6 -15.8 -4.9 -13.7 -4.3C-13 -4.2 -12.3 -4 -11.7 -4C-11.2 -3.9 -10.5 -3.8 -10.1 -3.8C-6.1 -3.1 -8.5 -4.9 -13 -6C-13.3 -6.1 -14 -6.3 -14.5 -6.5C-15 -6.7 -15.7 -6.9 -16.2 -7C-18.6 -7.6 -20.1 -8.7 -21 -10.3C-21.2 -10.7 -21.8 -11.8 -22.4 -12.8C-24.9 -17.1 -24.5 -18.9 -21.1 -17.7C-20.8 -17.6 -19.8 -17.2 -18.8 -16.9C-15.8 -15.9 -15.6 -15.8 -14.6 -15.7C-14 -15.7 -14 -15.7 -14.6 -16.2C-15 -16.6 -15.2 -16.7 -16.9 -17.5C-17.8 -18 -19.1 -18.7 -19.7 -19C-20.3 -19.3 -21 -19.8 -21.4 -20C-21.8 -20.2 -22.2 -20.4 -22.4 -20.5C-22.7 -20.8 -24.2 -21.7 -25.1 -22.2C-27 -23.4 -27.7 -24.2 -28.1 -25.7C-28.2 -26.1 -28.4 -26.8 -28.5 -27.1C-28.8 -27.7 -28.9 -28.2 -29.1 -29.1C-29.1 -29.4 -29.2 -29.8 -29.4 -30.2C-29.7 -30.8 -29.8 -31 -30 -32.2C-30 -32.5 -30.2 -32.9 -30.3 -33.2C-30.6 -33.8 -30.6 -34 -30.8 -35.2C-31 -36.8 -31 -36.9 -30.9 -37.2C-30.7 -38.1 -29.8 -38.5 -28.9 -38C-28.4 -37.8 -28.2 -37.6 -26.8 -36.3C-25.9 -35.5 -25.5 -35.2 -25.1 -34.9C-24.5 -34.6 -24.1 -34.2 -22.6 -32.9C-21.2 -31.6 -19.7 -30.4 -18.8 -29.9C-18.5 -29.8 -18 -29.5 -17.6 -29.2C-15.7 -28 -14.5 -27.3 -13.8 -27C-13.3 -26.7 -12.1 -26 -11.1 -25.4C-10.8 -25.2 -10.4 -25 -10.2 -24.9C-10 -24.8 -9.6 -24.6 -9.3 -24.5C-9.1 -24.3 -8.6 -24 -8.3 -23.9C-7.7 -23.6 -7.6 -23.6 -6.6 -22.9C-6.2 -22.5 -5.6 -22.2 -5.2 -22C-4.9 -21.9 -4.4 -21.6 -4.2 -21.4C-3.9 -21.3 -3.5 -21.1 -3.2 -20.9C-2.9 -20.8 -2.4 -20.6 -2.1 -20.4C-1.8 -20.2 -1.4 -20 -1.1 -19.9C-0.9 -19.8 -0.5 -19.6 -0.3 -19.5C-0.1 -19.3 0.4 -19.1 0.7 -19C1.4 -18.7 2.8 -17.9 3.1 -17.6C3.6 -17.2 3.5 -16.8 2.6 -14.6C2.5 -14.3 2.3 -13.6 2.1 -13.1C2 -12.5 1.7 -11.7 1.6 -11.1C1.4 -10.6 1.1 -9.6 0.9 -8.9C0.7 -8.2 0.5 -7.2 0.3 -6.8C0.2 -6.3 0.1 -5.5 -0 -4.9C-0.1 -4.4 -0.3 -3.6 -0.3 -3.1C-0.6 -1.8 -0.9 -0.1 -0.9 0.8C-1.1 2.4 -1.4 2.8 -2.4 2.7ZM15.2 -20.2C15.6 -20.4 16.3 -20.9 17.1 -21.6C17.4 -21.9 18 -22.4 18.3 -22.7C18.7 -23 19 -23.4 19.2 -23.6L19.4 -24.1L19.9 -24.1C20.4 -24.2 20.7 -24.3 21.2 -24.7C21.4 -24.8 22.2 -25.1 22.8 -25.4C24.6 -26.1 25.1 -26.4 25.6 -26.8C26.1 -27.2 26.1 -27.2 25.7 -27.3C24.7 -27.4 23.8 -27.2 22.8 -26.5C22.6 -26.3 22 -26 21.5 -25.7C20.1 -24.9 19.9 -24.7 19.6 -24.4C19.4 -24.1 19.4 -24.1 18.9 -24C18.4 -23.9 18 -23.7 16.9 -23.1C15 -21.9 13.5 -19.4 15.2 -20.2Z',
    terra: 'M-0.5 43.5C-39.7 41.7 -58 -5.5 -30.2 -32.8C-5.9 -56.8 35.4 -45.5 44.2 -12.6C51.9 16.2 29.1 44.9 -0.5 43.5ZM5.1 41.2C37.2 38 54.2 2 36.4 -24.7C19.6 -49.7 -17.4 -49.7 -34.2 -24.7C-52.3 2.4 -34.5 38.8 -1.9 41.3C-0.7 41.4 3.9 41.3 5.1 41.2ZM-1.2 39.2C-31.3 37.5 -49 4.2 -33.6 -21.6C-17.4 -49 22.7 -47.6 37.1 -19.3C51.1 8.4 29.8 41 -1.2 39.2ZM10 36.1C11.1 36 12.6 35.7 13.1 35.3C13.3 35.2 13.5 35.1 13.7 35.1C14.6 34.8 14.7 34.6 15.4 33.3C16.1 31.9 15.9 30.5 14.9 28.5C14.2 27.2 12.6 27.6 11 29.5C10.3 30.3 9.9 30.7 9.1 31.3C8.6 31.7 8.3 31.8 7.3 32.2C4.3 33.4 5.2 35.9 8.7 36.1C8.8 36.1 9.4 36.1 10 36.1ZM23.7 29.9C25.8 28.4 29.9 24.6 29.6 24.5C28.5 23.8 26.9 23.8 25.5 24.5C24.5 25 24.1 25 23.1 24.5C20.2 23.1 17.9 25.4 19.7 27.7C20.4 28.6 22.5 30.1 23.2 30.2C23.3 30.2 23.5 30.1 23.7 29.9ZM-12.7 29.1C-12.1 28.9 -11.4 28.7 -11 28.5C-9.8 28 -9.1 27.9 -7.7 27.9C-6.4 27.9 -6.3 27.9 -5.5 27.1C-4.1 25.7 -4.1 25.1 -5.9 24.7C-7.8 24.2 -8.3 23.6 -7.8 22.3C-7.4 21 -7.5 20.7 -8.7 20.2C-10.4 19.4 -11.1 18 -11 15.8C-10.9 14.7 -10.5 14.3 -9.2 14C-8.6 13.9 -8.3 13.8 -7.8 13.5C-7.5 13.4 -6.9 13.1 -6.6 13C-6.3 12.9 -5.8 12.7 -5.4 12.5C-5 12.3 -4.6 12.1 -4.4 12.1C-4.2 12 -3.8 12 -3.5 11.9C-3.1 11.8 -2.7 11.7 -2.2 11.5C-0.9 10.8 0.9 10.8 2.1 11.5C2.3 11.6 2.8 11.8 3.1 11.9C5.7 12.9 6.6 14 5.9 15.4C5 17 5 17.2 5.6 18.4C6.4 19.9 7.1 20.2 8.6 19.9C9.9 19.6 10.5 20.1 10.9 21.8C11.8 25.2 16.3 26.5 18 23.9C18.2 23.6 18.5 23.2 19 22.7C20.1 21.7 20.3 21.3 20 20.3C19.7 19.4 20 19 20.9 18.5C21.8 18.1 22.4 18.2 23.7 19C24.9 19.8 25.9 19.3 26 17.9C26.3 15.1 22.7 13.7 19.7 15.4C17.3 16.8 16 16 17.6 14C18 13.6 18.1 13.2 18.2 12.7C18.2 12.5 18.4 12.1 18.5 11.8C19.3 9.5 18.2 8.8 16.1 10.3C15.2 10.9 14.7 11.1 14.2 10.8C13.6 10.6 13.5 10.4 13.9 9.3C14.3 7.9 14.2 7.9 16 7.9C17.8 7.9 18.1 8 18.8 8.6C19.2 8.8 19.3 8.9 20.4 9.2C20.9 9.3 21.5 9.4 21.7 9.5C22.7 9.8 23.9 9.4 25.5 8.4C26.6 7.6 26.8 7.4 27 6.4C27.3 5.4 27.3 5.4 28.1 5.6C29 5.8 29.7 5.5 31 4.5C31.3 4.4 31.6 4.1 31.8 4C34.5 2.5 35 1.9 35 -0.1C35 -0.7 35 -2 35 -2.8C35.1 -5.9 35 -7.5 34.5 -9C34.1 -10.1 34.1 -10.3 34 -11.6C33.9 -14 33.7 -14.5 32 -16.4C31.3 -17.1 31.2 -17.4 31 -18.2C30.9 -18.5 30.7 -19 30.5 -19.3C30.3 -19.7 30.1 -20.2 30 -20.4C29.6 -21.2 28.9 -21.7 27 -22.7C25.8 -23.3 24.7 -22.8 23.9 -21.1C22.6 -18.5 21.9 -18.3 19.8 -20C18.4 -21.1 17.6 -21.3 16.7 -20.9C15.9 -20.5 14.5 -19 14 -18C12.3 -14.7 8.9 -13.8 6.5 -16C5.8 -16.7 5.5 -16.9 5.1 -17.1L4.7 -17.3L3.7 -17.3C2.2 -17.4 1.6 -17.9 1 -19.8C0.7 -20.7 0.5 -21 -0.7 -22.3C-3.1 -24.7 -3.4 -24.9 -5.9 -25C-8.1 -25.1 -8.6 -25.2 -8.8 -25.9C-9 -26.3 -8.7 -26.7 -8 -27.1C-7.2 -27.5 -6.7 -28.1 -5.9 -29.5C-5.3 -30.8 -5.3 -31.1 -6.8 -32.3C-8.8 -34 -9.3 -34.1 -10.7 -33.5C-11.9 -32.9 -12.2 -32.6 -13 -31.6C-13.8 -30.5 -14.9 -29.6 -16.1 -29C-16.4 -28.8 -16.8 -28.6 -17 -28.5C-17.3 -28.3 -17.7 -28.1 -17.9 -28C-18.9 -27.6 -19.7 -26.6 -19.8 -25.7C-19.9 -24.6 -18.9 -23.3 -17.8 -23C-17.5 -22.9 -17 -22.7 -16.5 -22.5C-16.1 -22.3 -15.6 -22.1 -15.2 -22.1C-13.3 -21.6 -13.3 -20.1 -15.1 -18.2C-16 -17.3 -16.4 -16.7 -17 -15.4C-17.4 -14.5 -18.1 -13.5 -18.5 -12.9C-20 -10.8 -20.2 -10.1 -19.6 -8.2C-19.2 -7 -19.2 -6.7 -19.8 -5.7C-20.2 -5 -20.3 -4.6 -20.4 -3.8C-20.5 -2.7 -20.8 -2 -21.5 -1.1C-22.2 -0.1 -22.3 0.4 -22.1 2.3C-21.8 4.5 -22.2 5.1 -23.8 5.1C-25.2 5.1 -25.5 4.9 -26.5 3.5C-27.4 2.2 -27.6 2.1 -29 2C-30.5 1.9 -30.6 1.8 -32.4 0.2C-34.5 -1.8 -35.9 -0.8 -35.2 2.1C-35.1 2.5 -35 3.1 -35 3.4C-34.9 4.2 -34.8 4.6 -34.5 5.4C-34.3 5.7 -34.1 6.4 -34 6.9C-33.9 7.4 -33.7 7.9 -33.6 8.3C-33.2 9 -33.1 9.2 -33 10C-32.9 10.4 -32.7 10.9 -32.6 11.2C-32.2 12 -32.1 12.2 -32 13C-31.9 13.5 -31.7 13.8 -31.5 14.3C-31.3 14.7 -31.1 15.2 -31 15.7C-30.9 16.1 -30.7 16.5 -30.6 16.7C-29.9 18.1 -29.6 18.5 -29 19.5C-28.6 20.1 -28.1 20.8 -27.9 21.1C-27 22.9 -24.5 25.2 -22.9 25.9C-22.7 26 -22.3 26.3 -22 26.4C-21.7 26.6 -21.3 26.9 -20.9 27C-20.6 27.1 -20.3 27.3 -20.1 27.4C-19.7 27.7 -19.3 27.9 -18.8 28C-18.5 28.1 -18 28.3 -17.5 28.5C-17 28.8 -16.7 28.9 -15.9 29C-15.4 29.1 -14.9 29.2 -14.7 29.3C-14.2 29.4 -13.8 29.4 -12.7 29.1ZM9.7 9.1C9.2 8.8 9 8.2 9 7.2C9.2 5.2 10.1 4.8 11.9 5.9C13 6.6 13.2 7.3 12.4 7.9C12.2 8 11.8 8.3 11.5 8.6C10.6 9.2 10.2 9.3 9.7 9.1ZM20.8 5.8C20.3 5.7 20.2 5.5 19.4 3.9C18.9 3 19.3 2.4 20.5 2.2C22.5 2 23.4 1.8 24.4 1.4C26.2 0.7 26.9 1.1 27.2 3.2C27.4 4.9 27 5.2 25.9 4.6C25.1 4.1 24.8 4.1 23.8 4.7C21.9 5.9 21.4 6.1 20.8 5.8ZM14.4 3.9C13.5 3.3 13.9 1.2 14.9 0.9C15.6 0.8 16 1.2 16 2.2C16 3.6 15.2 4.4 14.4 3.9ZM14.6 -2.9C13.2 -3.3 10.7 -5.5 10.1 -6.7C9.7 -7.7 10 -8.6 10.9 -9.2C11.7 -9.8 11.7 -9.8 14 -9.9C16.4 -9.9 16.4 -9.9 17.9 -10.7C20.8 -12.2 21.5 -12.7 21.9 -13.9C22.3 -15.1 22.6 -15.1 23.4 -14.3C24.4 -13.3 24.6 -12.7 24.3 -11.5C24.2 -11.1 24 -10.5 24 -10.2C23.9 -9.8 23.8 -9.3 23.6 -8.9C23.2 -7.8 23.3 -7.1 24.2 -5.9C24.9 -4.9 24.9 -4.3 24.1 -3.7C23 -2.9 21.7 -2.8 20.3 -3.4C19.5 -3.7 19.2 -3.7 18.4 -3.4C17.7 -3.1 17.6 -3.1 16.5 -2.9C15.3 -2.8 15.2 -2.8 14.6 -2.9ZM-36.4 -7.2C-34.5 -8.7 -34 -9.7 -34 -11.6C-34 -12.9 -34.1 -13.2 -34.7 -13.9C-35 -14.3 -34.9 -14.3 -35.3 -13.1C-36 -11.2 -36.8 -7.7 -36.8 -7C-36.8 -7 -36.7 -7 -36.4 -7.2ZM-30.9 -20C-30.2 -20.5 -29.5 -21.1 -28.9 -21.9C-28.6 -22.2 -28.1 -22.8 -27.7 -23.2C-26.7 -24.3 -25.7 -25.6 -24.9 -26.7C-24.5 -27.3 -24.1 -27.7 -23.1 -28.5C-22 -29.4 -20.3 -31.4 -20 -32.1C-19.9 -32.3 -19.9 -32.9 -20 -33C-20.1 -33.1 -21.4 -32.2 -22.6 -31.3C-26.8 -27.9 -30.2 -23.9 -32.8 -19C-33.6 -17.6 -33.6 -17.6 -32.5 -18.7C-31.8 -19.3 -31.3 -19.8 -30.9 -20ZM34 -19.8C34.3 -19.9 34.5 -19.9 34.5 -19.9C34.5 -20 33.1 -22.2 32.5 -23.1L32.1 -23.7L31.8 -23.3C31 -22.5 31 -21.7 31.8 -20.6C32.3 -20 32.8 -19.7 33.3 -19.8C33.3 -19.8 33.7 -19.8 34 -19.8ZM28.1 -28.3C26.4 -30.1 23.4 -32.4 22.2 -33C21.8 -33.2 21.3 -33.4 21.1 -33.6C20.9 -33.7 20.4 -34 20.1 -34.1C19.8 -34.2 19.4 -34.5 19.2 -34.6C19 -34.7 18.6 -34.9 18.4 -35C17.9 -35.2 17.5 -35.3 17 -35.6C16.8 -35.8 16.4 -36 16.1 -36.1C15.7 -36.2 15.2 -36.4 14.9 -36.6C14.1 -37 12.9 -37.2 11.6 -37C9 -36.7 10 -35 14 -33C14.4 -32.8 14.9 -32.5 15.1 -32.4C15.2 -32.3 15.7 -32.1 16 -31.9C16.4 -31.8 16.9 -31.5 17.1 -31.4C17.3 -31.3 17.7 -31.1 18 -31C18.2 -30.9 18.6 -30.7 18.8 -30.6C19.4 -30.2 19.7 -30.1 20.5 -30C21.3 -29.9 22.7 -29.3 23.7 -28.6C24.5 -28.1 24.6 -28.1 26 -28.1C26.8 -28.1 27.5 -28 27.8 -28C28.6 -27.8 28.6 -27.8 28.1 -28.3Z',
    phoenix: 'M0.8 46.9C0.4 46.7 -0.9 45.3 -1.2 44.6C-1.5 44.1 -1.5 43.4 -1.2 42.4C-0.4 40 -1.7 38.6 -2.6 41C-3.5 43.4 -6.1 40.7 -5.5 38C-5.1 36.3 -4 32.8 -3.5 31.4C-2.9 30 -2.8 29.2 -3.2 27.1C-3.4 25.7 -3.4 25.6 -3.5 24.3C-3.6 22.2 -4.1 21.8 -5.5 22.8C-6.6 23.6 -7 23.6 -8.6 23.1C-9 22.9 -9.8 22.7 -10.2 22.5C-13.5 21.6 -14 21.1 -12.6 19.9C-10.5 18 -11.3 17.2 -13.9 18.5C-15.7 19.4 -16.3 19.4 -17.7 18.3C-23.7 13.7 -28.3 9.5 -28.2 8.7C-28.2 8.2 -27.7 8.2 -26.5 8.4C-23.8 9 -21.3 8.9 -21.1 8.3C-21 7.7 -21.7 7.2 -23.3 6.9C-23.8 6.7 -24.5 6.5 -24.9 6.4C-25.3 6.2 -26 6 -26.4 5.9C-26.9 5.8 -27.5 5.6 -27.8 5.5C-28.2 5.3 -28.7 5.1 -29.9 4.6C-31.6 4 -32.8 2.4 -33.7 -0.4C-33.8 -0.9 -34.1 -1.7 -34.3 -2.2C-35 -4.1 -35.2 -6.1 -35.2 -9.1C-35.2 -12.5 -34.8 -12.8 -33.2 -10.4C-32.1 -8.8 -31.3 -7.9 -30.1 -6.9C-27 -4.3 -25.1 -3.4 -25.1 -4.6C-25.1 -5.2 -25.3 -5.5 -27.3 -7.5C-30 -10.3 -31.1 -11.9 -32.2 -14.2C-34.2 -18.4 -34.5 -19.2 -34.5 -20.1C-34.4 -21.5 -32.6 -25.4 -30.7 -28.4C-30.4 -28.9 -30.1 -29.5 -29.9 -29.7C-28.7 -31.5 -28 -31.1 -27.9 -28.6C-27.8 -25.1 -27.1 -22.5 -25.6 -20.4C-24.3 -18.5 -23.6 -19.5 -24.3 -22.3C-24.4 -22.8 -24.6 -23.9 -24.7 -24.6C-24.7 -25.3 -24.9 -26.3 -24.9 -26.8C-25.2 -28.4 -24.9 -34.1 -24.6 -35.2C-23.8 -37.3 -14.2 -42.9 -10.1 -43.7C-7.9 -44.1 -8 -43.5 -10.7 -41.8C-11.9 -41.1 -14.2 -39 -15.3 -37.7C-19.7 -32.7 -20.5 -24.7 -17.4 -17.6C-16.7 -16 -16.6 -15.7 -16.9 -13.7C-17.3 -9.4 -16.2 -5.6 -13.3 -2.1C-11.4 0.4 -10.9 0.8 -8.1 2.9C-3.9 6.1 -3.5 6.1 -1.7 2.9C-0.2 0.4 -0.2 -1 -1.4 -3.1C-3.7 -7.1 -3.7 -7.9 -1.7 -7.1C-0.3 -6.7 -0.4 -6.7 0.7 -6.6C2.4 -6.5 2.8 -6.3 4.3 -4.6C5.1 -3.7 5.5 -3.4 6.4 -2.7C8.3 -1.5 8.1 0.2 6.1 -0C3.8 -0.3 3.5 0.2 4.5 3.2C5 4.8 5.5 5.3 6.4 5.2C7.6 5 11.9 1.7 14.4 -1.1C18 -5 19.2 -8.3 18.8 -13.3C18.6 -15.6 18.7 -15.9 19.3 -17.3C23.4 -27.7 20.7 -36.9 11.7 -42.4C9.8 -43.6 9.5 -43.8 9.6 -44.2C9.7 -44.8 12 -44.1 15.3 -42.7C15.7 -42.5 16.4 -42.2 16.9 -42C17.8 -41.6 19 -41 20 -40.4C20.4 -40.1 21.1 -39.7 21.7 -39.3C25.6 -37 26.8 -35.8 27 -34.2C27.4 -32 27.4 -27.1 27 -25.6C26.9 -25.2 26.7 -24.2 26.6 -23.4C26.4 -22.6 26.2 -21.7 26.1 -21.4C25.7 -19.4 26.5 -19 27.6 -20.7C29 -22.8 29.9 -25.3 30.2 -28.6C30.5 -31.1 31.1 -31.1 32.5 -28.8C34.1 -26.3 35 -24.7 35.9 -22.2C36.8 -19.9 36.8 -19.8 35.6 -17.1C33.5 -12.3 32.3 -10.6 29.5 -7.5C27.6 -5.5 27.2 -4.9 27.5 -4.4C27.9 -4 29.1 -4.5 30.9 -5.9C33.6 -8 34.4 -8.9 35.5 -10.7C36.5 -12.3 36.8 -12.6 37.2 -12.5C38.1 -12.3 37.6 -5.6 36.4 -2.5C36.3 -2.1 36 -1.3 35.8 -0.7C34.3 3.4 34.1 3.7 31.1 4.8C30.6 5 30.1 5.2 29.9 5.3C29.3 5.6 28.9 5.7 28.2 5.9C27.8 6 27.2 6.2 26.8 6.3C26.4 6.5 25.7 6.7 25.1 6.9C23.9 7.2 23.3 7.5 23 8C22.7 8.6 23.3 8.8 25 8.8C26.7 8.8 27.5 8.7 29.1 8.2C32.4 7.2 29.6 10.4 21.2 17.2C18.6 19.3 18.4 19.4 16.5 18.5C14.7 17.6 13.6 17.6 13.7 18.3C13.7 18.8 14 19.1 14.9 19.9C16 20.8 15.6 21.3 13.1 22.2C12.4 22.5 11.5 22.8 11.1 23C9 23.8 8.8 23.8 7.7 23.1C6.7 22.5 6.1 22.7 5.8 23.8C4.8 27.3 4.7 29.3 5.4 31C7.5 36.5 7.8 39.9 6.5 41.2C5.8 41.9 5.4 41.7 4.7 40.6C3.6 38.8 2.9 39.7 3.6 42C4.1 43.5 4 43.9 3 45.3C1.9 47 1.4 47.3 0.8 46.9Z',
    crime: 'M-3.2 47.9C-14.4 47.1 -24.7 42.8 -32.1 35.9L-32.5 35.5L-31.6 34.6L-30.7 33.7L-30.1 34.2C-13.3 49 12.3 49 29.1 34.2L29.7 33.7L30.6 34.6L31.5 35.5L31.1 35.9C24.1 42.4 14.1 46.8 3.7 47.8C2.8 47.9 -2.4 48 -3.2 47.9ZM-3.1 42.4C-12.5 41.8 -21.3 38.2 -28.3 32L-28.6 31.7L-25.3 27.7C-21.4 23.1 -21.8 23.9 -22.5 22.6L-23 21.5L-22.7 21.2C-22.3 20.7 -21.7 19.8 -21.8 19.7C-21.8 19.5 -23.5 20 -23.5 20.2C-23.5 20.2 -23.4 20.5 -23.3 20.8C-23.2 21 -23.1 21.3 -23.1 21.3C-23.1 21.4 -25 23 -27.4 25L-31.7 28.6L-32 28.3C-46 12.4 -46 -11.4 -32 -27.3L-31.7 -27.6L-27.1 -23.8C-24.5 -21.6 -22.4 -19.8 -22.4 -19.8C-22.4 -19.8 -22.6 -19.3 -22.9 -18.8C-23.1 -18.3 -23.5 -17.4 -23.7 -16.9L-24.1 -15.9L-24.1 -14C-24.2 -11.1 -24.2 -10.6 -23.7 -9.5C-23.4 -8.8 -23.4 -8.5 -23.2 -7.1C-23.2 -6.6 -23.1 -5.8 -23 -5.3C-22.7 -3.6 -22.6 -1.8 -22.9 -0.4C-23.2 1 -22.6 1.4 -22 0.2C-21.8 -0.1 -21.7 -0.5 -21.6 -0.6C-21.3 -1 -21.1 -1.3 -21 -1.9C-20.8 -2.7 -20.3 -3.4 -19.9 -3.4C-19.5 -3.4 -19.5 -2.2 -19.8 -1C-19.9 -0.5 -20 0.2 -20.1 0.6C-20.2 1.4 -20.3 1.7 -20.6 2.2C-20.7 2.4 -20.9 2.8 -21.1 3.2C-21.2 3.6 -21.6 4.2 -21.8 4.6C-22.7 6 -22.9 6.5 -22.8 7.6C-22.7 9.6 -22.3 10.4 -21.1 11.6C-20 12.7 -19.6 13.1 -19.1 13.9C-18.1 15.4 -17.5 15.6 -15.6 15.5C-14.2 15.5 -13.6 15.2 -12.7 14.4C-11.3 13.1 -10.1 13.7 -11.4 15.1C-12.2 16 -12.1 16.2 -10.5 17.9C-9.8 18.6 -9.1 19.4 -8.9 19.6C-8.5 20.2 -8.4 20.2 -8.1 20.2C-7.9 20.2 -7.8 20.1 -7.9 19.9C-8.1 19.2 -7.7 18.2 -7.3 18.5C-7.1 18.6 -7 19 -7 19.6C-7.1 20.2 -7.1 20.2 -6.2 20.6C-4.8 21.1 -3.9 21.3 -3 21.1C-2.2 21 -2 21 -1.3 21.3C-0.7 21.5 -0.4 21.5 -0 21.3C0.5 20.9 0.8 20.9 1.7 21.2C2.3 21.4 2.4 21.4 3.2 21.2C3.5 21.1 3.9 21 4 20.9C4.5 20.8 4.7 20.7 4.9 20.1C5.4 19.1 5.6 19.1 6.2 20.1C6.7 21 7.8 21 7.9 20C8 19.5 8 19.3 8.3 18.8C8.5 18.5 8.7 18.2 8.8 18C8.9 17.8 9.2 17.4 9.5 17.1C10.2 16.3 10.3 15.9 10 15C9.6 13.7 10.5 13.8 12.4 15.3C14.2 16.6 15.3 16.4 17.5 14.5C17.8 14.2 18.3 13.8 18.6 13.6C19.6 12.9 19.8 12.8 20.3 12.4C20.5 12.1 20.8 11.8 21 11.5C21.1 11.2 21.4 10.9 21.5 10.7C22.6 9.4 22.1 5.9 20.6 3.9C20.4 3.6 20.2 3.3 20.1 3C19.9 2.6 19.8 2.3 19.4 1.8C19.1 1.4 19.1 1.1 19.1 -0.5C19 -2.2 19.2 -2.5 19.8 -1.7C19.9 -1.5 20.2 -1.3 20.3 -1C20.5 -0.8 20.8 -0.5 21 -0.3C21.6 0.6 22 0.3 21.8 -0.9C21.6 -2 21.7 -5.4 21.9 -6.3C22.1 -7.3 22.2 -8.1 22.3 -9.6C22.4 -10.2 22.5 -10.9 22.5 -11.1C22.8 -12.4 22.6 -15.7 22.2 -17.2C22.2 -17.5 22.1 -17.9 22.1 -18.1C22.1 -18.2 22 -18.6 21.8 -19C21.6 -19.4 21.4 -19.8 21.4 -19.8C21.4 -19.8 23.5 -21.6 26.1 -23.8L30.7 -27.6L31 -27.3C45 -11.4 45 12.4 31 28.3L30.7 28.6L26.4 25C24 23 22.1 21.4 22.1 21.3C22.1 21.3 22.2 21 22.3 20.8C22.5 20.2 22.5 20.2 21.9 20C21.7 19.9 21.3 19.8 21.1 19.7C20.2 19.2 20.5 20.1 21.7 21.3L21.9 21.6L21.4 22.6C21 23.6 20.9 23.7 21 23.8C21.1 23.9 22.6 25.7 24.4 27.8L27.6 31.7L27.3 32C18.9 39.3 7.9 43.2 -3.1 42.4ZM3.4 35.7C4.8 35.5 5.1 35.4 5.9 34.6C6.4 34.2 8.6 32.3 9.6 31.6C9.8 31.4 10.5 30.9 11.2 30.5C13.2 29.3 13.9 28.8 14.6 27.7C15.3 26.6 15.3 26.8 15.3 23.3C15.4 20.1 15.3 20.2 15.8 19.3C16.6 17.6 15.4 17 13.3 17.9C12.1 18.4 11.8 19 11.7 20.6C11.6 22.4 11.3 23.3 10.9 24.1C10.7 24.3 10.4 24.9 10.2 25.2C9.8 26.2 9.5 26.5 8.3 27.8L7.3 28.8L6.4 29.2C3.3 30.9 1.8 31.2 0.3 30.6C-0.2 30.4 -0.6 30.4 -1.2 30.6C-2.4 31.1 -4.8 30.9 -5.9 30.3C-6.2 30.2 -6.6 29.9 -6.9 29.8C-8.5 29.3 -10.5 27.5 -11.4 25.9C-11.5 25.7 -11.7 25.3 -11.9 25C-12.2 24.5 -12.3 24.1 -12.5 23.2C-12.6 22.9 -12.8 22.3 -12.9 22C-13.2 21.2 -13.3 21 -13.4 19.9C-13.5 18.5 -14 17.8 -15.4 17.5C-17 17.2 -17.6 18 -16.8 19.6C-16.3 20.6 -16.4 20.4 -16.3 23.3C-16.3 26.1 -16.3 26.1 -15.9 27.1C-15.3 28.8 -14.9 29.1 -11.8 30.8C-10.9 31.3 -10.4 31.7 -8.7 33.4C-7.1 35 -6.7 35.3 -6.2 35.5C-5.8 35.6 -4.5 35.8 -3.7 35.7C-1.7 35.6 0.5 35.6 1.1 35.7C2 35.8 2.4 35.8 3.4 35.7ZM-35.9 32.1C-51.9 14.9 -51.9 -13.9 -35.9 -31.1L-35.5 -31.5L-34.6 -30.6L-33.7 -29.7L-34.2 -29.1C-49 -12.3 -49 13.3 -34.2 30.1L-33.7 30.7L-34.6 31.6L-35.5 32.5L-35.9 32.1ZM33.6 31.6L32.7 30.7L33.2 30.1C48 13.5 48 -12.3 33.2 -29.1L32.7 -29.7L33.6 -30.6L34.5 -31.5L34.9 -31.1C50.8 -13.9 50.8 15.3 34.9 32.1L34.5 32.5L33.6 31.6ZM1.6 29.8C3.1 29.3 3.1 27.5 1.6 27.2C0.6 27 0 27.5 0 28.5C0 29.8 0.5 30.2 1.6 29.8ZM-1.5 29.8C-0.8 29.4 -0.9 27.9 -1.6 27.4C-2.5 26.6 -3.5 27.3 -3.3 28.5C-3.1 29.6 -2.2 30.2 -1.5 29.8ZM-5.4 28.7C-4.6 28.2 -5.6 26.7 -6.5 27C-6.8 27.1 -7 27.3 -6.9 27.7C-6.8 28.6 -5.9 29.2 -5.4 28.7ZM10.5 28.8C10 28.6 10.3 27.9 11.4 26.5C11.8 26 12.1 25.6 12.3 25C13 23.8 13.5 23.4 13.7 24C14.1 25.6 12.5 28.5 11.1 28.8C10.7 28.9 10.7 28.9 10.5 28.8ZM5.1 28.6C5.3 28.4 5.5 28.1 5.5 27.7C5.5 27 4.5 26.6 4.1 27.3C3.6 28 4.4 29 5.1 28.6ZM1.5 25.4C2.7 24.8 2.8 24.1 1.8 23.2C0.4 22.1 0.1 22.1 -0 23.2C-0.3 25 0.4 26 1.5 25.4ZM-2 25.4C-0.9 25.1 -0.7 23.5 -1.5 22.6C-2.2 21.9 -3 22.3 -3.3 23.7C-3.6 24.6 -2.8 25.6 -2 25.4ZM-5.4 24.9C-4.4 24.5 -4.7 22.1 -5.7 22.4C-6 22.4 -6.6 23.1 -6.7 23.4C-7.1 24.3 -6.2 25.3 -5.4 24.9ZM4.9 24.6C5.3 24.3 5.5 23.7 5.3 23.4C4.7 22.1 3.8 22.1 3.8 23.4C3.8 24.5 4.3 25.1 4.9 24.6ZM-3.5 17.3C-4 17 -4.7 15.7 -4.3 15.6C-4.1 15.6 -3.1 16.1 -2.9 16.4C-2.4 16.9 -2.8 17.6 -3.5 17.3ZM-2.2 14.9C-2.7 14.7 -3.5 13.8 -3.8 13.1C-4.4 11.9 -4.3 11 -3.4 9.4C-2.1 6.9 -1.2 7.8 -1 12.1C-0.9 14.6 -1.2 15.3 -2.2 14.9ZM0.3 14.6C-0 14.3 -0.3 9.1 0.1 8.4C0.4 7.6 1 8 1.9 9.8C2.1 10.2 2.3 10.7 2.4 10.8C3 11.6 3 12 2.2 13.3C1.4 14.8 0.9 15.2 0.3 14.6ZM18.5 11.5C18.3 11.5 17.9 11.1 17.5 10.7C15.2 8.5 15.8 8.7 10.7 8.7C10.4 8.7 9.9 8.7 9.6 8.8C8.2 9.1 5.2 8.8 3.9 8.2C3.3 7.9 2.4 7 2.1 6.3C1.9 6 1.7 5.7 1.5 5.5C0.9 5 0.8 4.9 0.9 3.5C0.9 1.6 0.9 0.5 0.8 -1C0.8 -3.3 0.9 -4 1.7 -4.8C2.7 -5.7 2.7 -6 1.8 -6.9C1.5 -7.2 1.1 -7.7 0.9 -8C0.6 -8.4 -0.4 -9.4 -1.6 -10.7C-3 -12.1 -3.9 -13.1 -4.3 -13.6C-5.9 -15.7 -6.3 -16.2 -8.4 -18.4C-9 -19 -10 -20.1 -10.6 -20.8C-11.1 -21.5 -11.8 -22.2 -12 -22.5C-12.2 -22.7 -12.8 -23.4 -13.3 -24C-13.8 -24.5 -14.4 -25.2 -14.6 -25.5C-15.6 -26.6 -15.7 -27.7 -14.7 -27.8C-13.9 -28 -13.4 -27.6 -10.1 -24.1C-8.3 -22.2 -6.6 -20.5 -4.5 -18.6C-3.4 -17.5 -1.4 -15.6 0.5 -13.5C3.2 -10.7 5.2 -8.9 6 -8.7C6.5 -8.4 6.9 -8.2 7.6 -7.6C8.5 -6.8 8.8 -6.7 10.7 -6.7C12.1 -6.8 12.2 -6.7 13.6 -6.2C15.4 -5.5 15.9 -5.1 16.2 -4.2C16.5 -2.7 16 -2.6 14.7 -3.7C14 -4.4 13.5 -4.7 13.1 -4.8C12.5 -4.9 6.1 -4.8 5.6 -4.7C4.3 -4.3 2.6 -2.9 2.2 -1.8C1.9 -1.2 1.8 0.8 1.9 2.2C1.9 2.7 2 3.5 2 4.1C2 4.7 2.1 5.2 2.1 5.3C2.3 5.6 3.3 6.5 4.2 7C4.5 7.1 4.8 7.3 4.9 7.4C5.3 7.7 5.6 7.7 6.3 7.5C7 7.3 7.5 7.2 8.3 7.4C9 7.6 10 7.5 10.7 7.3C11.7 7 11.9 6.9 13.3 6.9L14.7 6.8L15.1 6.6C15.6 6.4 15.7 6.2 16.3 5.1C16.9 3.9 16.9 3.8 16.9 2.3C16.9 0.5 17.1 -0 17.7 0.5C18.3 1.1 18.5 1.9 18.5 3.2L18.4 4.4L18.7 5C19 5.5 19 5.7 19.1 6.4C19.2 7.4 19.2 7.5 19.6 8.2C20.7 10 20.7 10.5 20 11.2C19.5 11.6 18.9 11.8 18.5 11.5ZM-19 8.1C-20.2 7.7 -21.3 6 -20.8 5.5C-20.5 5.1 -20.2 5.2 -19.1 6.4C-17.7 7.8 -17.7 8.6 -19 8.1ZM-10.3 7.7C-10.4 7.7 -11.1 7.6 -11.9 7.5C-12.7 7.4 -13.6 7.2 -13.9 7.2C-16 7 -17.6 6.1 -18.5 4.8C-19 4 -18.9 3.8 -18.2 2.2C-17.8 1.4 -17.6 0.9 -17.4 0.3C-17.2 -0.2 -17 -0.8 -16.9 -1C-16.6 -1.6 -16.6 -1.9 -16.9 -2.7C-17.2 -3.6 -17.2 -4.1 -17 -4.5C-16.7 -5.1 -16.6 -5.1 -16.1 -4.2C-15.5 -3.2 -15.1 -3 -13.7 -2.9C-12.8 -2.8 -12.4 -2.7 -11.7 -2.4C-11.3 -2.2 -10.9 -2.1 -10.1 -1.9C-9.2 -1.8 -7.1 -1.2 -6.5 -0.8C-6 -0.6 -5.1 0.3 -4.8 0.9C-4.7 1.2 -4.3 1.7 -4 2.1C-2.7 3.7 -2.7 4 -3.7 5.6C-4.3 6.5 -4.7 6.7 -5.8 7C-6.1 7.1 -6.6 7.3 -6.9 7.4C-7.7 7.7 -9.2 7.9 -10.3 7.7ZM6.3 4.3C5.7 3.8 5.9 3.2 6.7 2.3C7.5 1.5 7.5 1.3 6.7 0.3C5.5 -1 6.4 -2.2 7.8 -1.1C9 -0.2 9.3 -0.2 10.2 -1.1C12 -2.7 13.4 -1.7 11.8 0.1C11.1 0.9 11.1 1.2 11.8 2C13.4 3.7 12.4 5.2 10.7 3.6C9.6 2.7 9.1 2.7 8.1 3.6C7.2 4.5 6.7 4.6 6.3 4.3ZM-2.2 -3.1C-2.3 -3.1 -2.6 -3.3 -2.8 -3.5C-3 -3.7 -3.5 -4.1 -3.8 -4.4C-5.2 -5.6 -4.5 -7 -2.9 -6.2C-1.5 -5.5 -0.9 -2.5 -2.2 -3.1ZM-25 -26.3L-28.6 -30.7L-28.3 -31C-12.4 -45 11.4 -45 27.3 -31L27.6 -30.7L24 -26.4C22 -24 20.4 -22.1 20.4 -22C20.3 -22 20.2 -22.1 19.9 -22.5C19.1 -23.9 18.6 -24.6 18.2 -24.9C17.4 -25.6 16.8 -26.1 15.9 -26.9C15.4 -27.4 14.8 -28 14.6 -28.2C14.2 -28.6 12.4 -29.7 11.5 -30C11.2 -30.1 10.7 -30.4 10.5 -30.5C10.2 -30.6 9.7 -30.8 9.4 -30.9C9 -31 8.4 -31.2 8 -31.4C7.2 -31.7 6.8 -31.9 5.9 -31.9C5 -32 4.7 -32 3.8 -32.3C2 -32.9 -1.8 -32.9 -3.5 -32.3C-4.5 -32 -4.8 -32 -5.9 -31.9C-6.9 -31.8 -7.4 -31.7 -8.1 -31.4C-8.4 -31.2 -9 -31 -9.4 -30.9C-9.8 -30.8 -10.4 -30.5 -10.8 -30.3C-11.6 -30 -12.2 -29.8 -12.9 -29.7C-13.7 -29.6 -14.7 -29.1 -15.8 -28.4C-16.1 -28.2 -16.5 -28 -16.8 -27.8C-17.5 -27.4 -18.6 -26.2 -19.8 -24.3C-20 -24 -20.3 -23.6 -20.4 -23.4C-20.5 -23.2 -20.8 -22.8 -20.9 -22.5C-21.1 -22.2 -21.3 -22 -21.3 -22C-21.3 -21.9 -22.9 -23.9 -25 -26.3ZM17.3 -22.7C17.2 -22.8 16.8 -23 16.5 -23.2C15.6 -23.6 14.8 -24.5 15 -24.7C15.4 -25.1 16.9 -24 17.6 -22.8C17.7 -22.6 17.5 -22.5 17.3 -22.7ZM-31.6 -33.6L-32.5 -34.5L-32.1 -34.9C-14.9 -50.9 13.9 -50.9 31.1 -34.9L31.5 -34.5L30.6 -33.6L29.7 -32.7L29.1 -33.2C12.3 -48 -13.3 -48 -30.1 -33.2L-30.7 -32.7L-31.6 -33.6Z',
  };
  const HOUSES = ['aquarius', 'pegasus', 'terra', 'phoenix'];
  const SYNDICATE = '#ff3b3b';
  const houseCol = (k) => k === 'crime' ? SYNDICATE : (typeof CORP_DEFS !== 'undefined' && CORP_DEFS[k]?.color) || '#9fb4d0';
  /* ══ A PICTURE IN A HOUSE'S COLOURS (update384, jj 23.12: „outposty … niebieskie z czerwonym się mieszają, zrób, żeby
     kolorystycznie było dobrze do korporacji; tak samo budynki w głównej bazie”) ══ The painted buildings and ports are lit in
     one yard's lamps; here the hue goes to the house's and the paint stays: `housePaint` gives a copy of a picture (kept, one
     a house), `houseWash` turns what is already on the canvas inside a rectangle. Terra is the painting as it is. No pixel is
     read back, so it works from a plain folder too; without a canvas (the suites) the picture itself comes back. */
  /* ONLY WHAT WAS ORANGE (update391, jj 26.12: „oryginał mamy pomarańczowy Terry, ale reszta jest za bardzo przekolorowana —
     powinny być tylko pomarańczowe elementy, nie całe kolory budynków, i zastąpić je odpowiednimi kolorami korporacji, delikatnie”):
     a building with a mask (`mask_<name>`, tools/v391/paint_masks.py: its lamps, windows, stripes and rails) keeps its grey
     steel, and the hue is turned through the mask alone: `sat` pales it (Pegasus is light blue, nearly white), `deep` darkens
     it (red and blue of an orange's brightness are pink and sky). A picture without a mask is washed whole, as before. */
  const HOUSE_PAINT = { on: true, masks: true,
    aquarius: { hue: '#1f7dff', body: 'rgba(20,90,220,0.30)', light: 0, deep: '#c2d8ff', pool: '#7ca4dc' },
    pegasus:  { hue: '#7ab4ff', body: 'rgba(200,222,255,0.34)', light: 0.15, sat: '#8db4dc', pool: '#8db4dc' },
    phoenix:  { hue: '#ff2d1f', body: 'rgba(200,40,30,0.16)', light: 0, deep: '#ff9c8e', pool: '#c08a80' },
    terra:    { hue: '#ff9a40', body: null, light: 0 } };
  const _paints = new Map();
  function housePaint(im, house, key) {
    const H = HOUSE_PAINT[house];
    if (!HOUSE_PAINT.on || !im || !H || house === 'terra' || typeof document === 'undefined' || !document.createElement) return im;
    const id = `${house}|${key ?? im.src}`;
    if (_paints.has(id)) return _paints.get(id);
    let c = im;
    try {
      const w = im.width, h = im.height, q = document.createElement('canvas'), g = (q.width = w, q.height = h, q.getContext('2d'));
      const mask = HOUSE_PAINT.masks && key ? _img('mask_' + key) : null;
      const over = (op, col) => { g.globalCompositeOperation = op; g.fillStyle = col; g.fillRect(0, 0, w, h); };
      g.drawImage(im, 0, 0, w, h);
      over('hue', H.hue);
      if (mask) {                                             // the lamps and the stripes in her colour, over the walls as they are
        const ground = /^bg_/.test(key);                      // the pools those lamps throw on the deck: her light, faint
        if (ground ? H.pool : H.sat) over('saturation', ground ? H.pool : H.sat);
        if (H.deep && !ground) over('multiply', H.deep);
        g.globalCompositeOperation = 'destination-in'; g.drawImage(mask, 0, 0, w, h);
        const c2 = document.createElement('canvas'), g2 = (c2.width = w, c2.height = h, c2.getContext('2d'));
        g2.drawImage(im, 0, 0, w, h); g2.drawImage(q, 0, 0);
        _paints.set(id, c2);
        return c2;
      }
      if (H.body) { g.globalCompositeOperation = 'soft-light'; g.fillStyle = H.body; g.fillRect(0, 0, w, h); g.fillRect(0, 0, w, h); }
      if (H.light) { g.globalCompositeOperation = 'screen'; g.fillStyle = `rgba(160,200,255,${H.light})`; g.fillRect(0, 0, w, h); }
      g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0, w, h);
      c = q;
    } catch (e) { c = im; }
    _paints.set(id, c);
    return c;
  }
  /* ══ A PORT WEARS ITS HOUSE'S COLOUR ONLY WHERE IT IS LIT (update394, jj 27.12: „kolory w stacjach są zbyt mocne, to, co mieliśmy w
     głównym porcie wcześniej … tylko te elementy, co są pomarańczowe, zmienić trzeba na kolor korporacyjny, nie wszystkie elementy”) ══
     The hall, the deck, the station and every room in it used to be washed whole (`houseWash`). Now the walls are steel — the brown
     of Terra's decks turned a cool grey (`DECK_STEEL`), Pegasus's pale blue taken down to it — and the hue is turned through the picture's
     mask (`mask_<name>`, tools/v394/masks.py): lamps, rails, plates. `lit: false`: the steel alone. One copy kept a picture. */
  const DECK_STEEL = { on: true,      // the steel's hue and how much colour is left in it; what is lit: its hue, deepened by `mul`; the light those lamps throw
    aquarius: { hue: '#5f82b8', sat: '#7f8a9b', a: 0.84, lift: 0.05, lit: '#2f8cff', mul: '#86b6ff', glow: [72, 146, 255] },
    pegasus:  { hue: '#7da0d0', sat: '#939fb0', a: 0.82, lift: 0.07, lit: '#5fb2ff', mul: '#bfe0ff', glow: [150, 205, 255] },
    phoenix:  { hue: '#b08a80', sat: '#8f8583', a: 0.82, lit: '#ff3320', mul: '#ff8a76', glow: [255, 84, 56] } };
  function deckPaint(im, house, key) {
    const S = DECK_STEEL[house];
    if (!HOUSE_PAINT.on || !DECK_STEEL.on || !im || !S || typeof document === 'undefined' || !document.createElement) return im;
    const id = `deck|${house}|${key ?? im.src}`;
    if (_paints.has(id)) return _paints.get(id);
    let c = im;
    try {
      const w = im.width, h = im.height, sheet = () => { const q = document.createElement('canvas'); q.width = w; q.height = h; return q.getContext('2d'); };
      const over = (g, op, col, a = 1) => { g.globalAlpha = a; g.globalCompositeOperation = op; g.fillStyle = col; g.fillRect(0, 0, w, h); g.globalAlpha = 1; };
      const own = house === 'phoenix' && /^(port_|hull_)/.test(key ?? '');      // Phoenix's halls are its red already: only their amber lamps turn
      const b = sheet(); b.drawImage(im, 0, 0, w, h); if (!own) { over(b, 'hue', S.hue, S.a); over(b, 'saturation', S.sat, S.a); } if (S.lift && !/^port_/.test(key ?? '')) over(b, 'screen', '#c8dcff', S.lift);      // not the night over a hall
      b.globalCompositeOperation = 'destination-in'; b.drawImage(im, 0, 0, w, h); b.globalCompositeOperation = 'source-over';
      const mask = key ? _img('mask_' + key) : null;
      if (mask) { const q = sheet(); q.drawImage(im, 0, 0, w, h); over(q, 'hue', S.lit); over(q, 'saturation', S.lit, 0.55); over(q, 'multiply', S.mul);
        q.globalCompositeOperation = 'destination-in'; q.drawImage(mask, 0, 0, w, h); b.drawImage(q.canvas, 0, 0); }
      c = b.canvas;
    } catch (e) { c = im; }
    _paints.set(id, c);
    return c;
  }
  function houseWash(ctx, house, x, y, w, h, a = 1) {
    const H = HOUSE_PAINT[house];
    if (!HOUSE_PAINT.on || !H || typeof document === 'undefined') return false;
    ctx.save(); ctx.globalAlpha = a; ctx.globalCompositeOperation = 'hue'; ctx.fillStyle = H.hue; ctx.fillRect(x, y, w, h);
    if (H.body) { ctx.globalAlpha = a * 0.6; ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = H.body; ctx.fillRect(x, y, w, h); }
    ctx.restore();
    return true;
  }
  const _logoOps = {};
  function _logoPath(k) {
    return _logoOps[k] ??= (LOGO[k].match(/[MLCZ][^MLCZ]*/g) ?? []).map(t => [t[0], ...(t.slice(1).match(/-?[\d.]+/g) ?? []).map(Number)]);
  }
  function logo(ctx, k, cx, cy, size, o = {}) {
    if (!LOGO[k]) return false;
    const u = size / 100;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(u, u);
    ctx.fillStyle = o.col ?? houseCol(k); ctx.beginPath();
    for (const c of _logoPath(k)) {
      if (c[0] === 'M') ctx.moveTo(c[1], c[2]); else if (c[0] === 'L') ctx.lineTo(c[1], c[2]);
      else if (c[0] === 'C') ctx.bezierCurveTo(c[1], c[2], c[3], c[4], c[5], c[6]); else ctx.closePath();
    }
    ctx.fill('evenodd');
    ctx.restore();
    return true;
  }

  function icon(ctx, key, cx, cy, size, col = '#d8e2f0') {
    if (typeof key === 'string' && key.startsWith('corp_')) return logo(ctx, key.slice(5), cx, cy, size);
    const h = ICONS_H.indexOf(key);
    if (h >= 0) {                                            // the hold's sheet (update366)
      const S = _img(ART.iconsH.name);
      if (!S) return icon(ctx, ICONS_H_FALLBACK[key], cx, cy, size, col);
      const c = ART.iconsH.cell, k = S.width / (c * ART.iconsH.cols);
      ctx.save(); ctx.imageSmoothingEnabled = true;
      ctx.drawImage(S, h * c * k, 0, c * k, c * k, cx - size / 2, cy - size / 2, size, size);
      ctx.restore();
      return true;
    }
    const j = ICONS_B.indexOf(key);
    if (j >= 0) {                                            // the second sheet (update362)
      const B = _img(ART.iconsB.name);
      if (!B) return icon(ctx, ICONS_B_FALLBACK[key] ?? 'pin', cx, cy, size, col);
      const c = ART.iconsB.cell, k = B.width / (c * ART.iconsB.cols);
      ctx.save(); ctx.imageSmoothingEnabled = true;
      ctx.drawImage(B, (j % ART.iconsB.cols) * c * k, Math.floor(j / ART.iconsB.cols) * c * k, c * k, c * k, cx - size / 2, cy - size / 2, size, size);
      ctx.restore();
      return true;
    }
    const A = _img(ART.icons.name), i = ICONS.indexOf(key);
    if (A && i >= 0) {
      const c = ART.icons.cell, k = A.width / (c * ART.icons.cols);
      ctx.save(); ctx.imageSmoothingEnabled = true;
      ctx.drawImage(A, (i % ART.icons.cols) * c * k, Math.floor(i / ART.icons.cols) * c * k, c * k, c * k, cx - size / 2, cy - size / 2, size, size);
      ctx.restore();
      return true;
    }
    const s = size / 16;                      // drawn on a 16-unit square
    const X = (u) => cx + (u - 8) * s, Y = (v) => cy + (v - 8) * s;
    ctx.save();
    ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, 1.6 * s); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const poly = (pts, fill = true) => { ctx.beginPath(); pts.forEach(([u, v], j) => j ? ctx.lineTo(X(u), Y(v)) : ctx.moveTo(X(u), Y(v))); ctx.closePath(); fill ? ctx.fill() : ctx.stroke(); };
    const line = (...pts) => { ctx.beginPath(); pts.forEach(([u, v], j) => j ? ctx.lineTo(X(u), Y(v)) : ctx.moveTo(X(u), Y(v))); ctx.stroke(); };
    const circ = (u, v, r, fill = false) => { ctx.beginPath(); ctx.arc(X(u), Y(v), r * s, 0, Math.PI * 2); fill ? ctx.fill() : ctx.stroke(); };
    const box = (u, v, w, h) => ctx.fillRect(X(u), Y(v), w * s, h * s);
    const sys = { shield: 'shields', cockpit: 'piloting', engines: 'engines', oxygen: 'oxygen', medbay: 'medbay', reactor: 'reactor' };
    if (sys[key] && typeof Renderer !== 'undefined' && Renderer.drawSystemIcon) { ctx.restore(); Renderer.drawSystemIcon(ctx, sys[key], cx, cy, size, col); return true; }
    switch (key) {
      case 'power':    poly([[9, 1], [3, 9], [7.5, 9], [6, 15], [13, 6], [8.5, 6], [10.5, 1]]); break;
      case 'crew':     circ(5.5, 5, 2.4, true); circ(10.5, 5, 2.4, true); poly([[1.5, 14], [2.5, 9], [8.5, 9], [9.5, 14]]); poly([[6.5, 14], [7.5, 9], [13.5, 9], [14.5, 14]]); break;
      case 'weapon':   circ(8, 8, 4.5); line([8, 1], [8, 5]); line([8, 11], [8, 15]); line([1, 8], [5, 8]); line([11, 8], [15, 8]); circ(8, 8, 1, true); break;
      case 'money':    [[5, 12.5], [11, 12.5], [8, 8.5], [8, 4.5]].forEach(([u, v]) => {           // a stack of gold coins
                         ctx.beginPath(); ctx.ellipse(X(u), Y(v + 1.2), 3.6 * s, 1.6 * s, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
                         ctx.beginPath(); ctx.ellipse(X(u), Y(v), 3.6 * s, 1.6 * s, 0, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill(); }); break;
      case 'padlock':  ctx.beginPath(); ctx.arc(X(8), Y(7), 3 * s, Math.PI, 0); ctx.stroke(); box(3.5, 7, 9, 7); break;
      case 'warning':  poly([[8, 1.5], [15, 14.5], [1, 14.5]], false); line([8, 6], [8, 10]); circ(8, 12.3, 0.6, true); break;
      case 'cargo':    poly([[2, 5], [8, 2], [14, 5], [14, 12], [8, 15], [2, 12]], false); line([2, 5], [8, 8], [14, 5]); line([8, 8], [8, 15]); break;
      case 'passenger': box(4, 2, 2.5, 10); box(4, 10, 9, 2.5); box(10.5, 10, 2.5, 4); break;
      case 'pin':      ctx.beginPath(); ctx.arc(X(8), Y(6), 4 * s, Math.PI * 0.85, Math.PI * 0.15); ctx.lineTo(X(8), Y(15)); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#0a0e16'; circ(8, 6, 1.6, true); break;
      case 'clock':    circ(8, 8, 6); line([8, 4.5], [8, 8], [10.5, 9.5]); break;
      case 'damage':   poly([[8, 1], [9.6, 5.6], [14.5, 4], [11.4, 8], [14.5, 12], [9.6, 10.4], [8, 15], [6.4, 10.4], [1.5, 12], [4.6, 8], [1.5, 4], [6.4, 5.6]]); break;
      case 'he2':      ctx.fillStyle = col; box(5, 3, 6, 11); box(6.5, 1.5, 3, 2); ctx.fillStyle = 'rgba(0,0,0,0.35)'; box(6, 6, 4, 1); box(6, 9, 4, 1); break;
      case 'air':      line([2, 6], [11, 6]); ctx.beginPath(); ctx.arc(X(11), Y(4), 2 * s, Math.PI / 2, -Math.PI * 0.8, true); ctx.stroke(); line([2, 10], [13, 10]); ctx.beginPath(); ctx.arc(X(13), Y(12), 2 * s, -Math.PI / 2, Math.PI * 0.8); ctx.stroke(); break;
      case 'missile':  poly([[2, 14], [10, 6], [13, 3], [14, 2], [13, 5], [10, 10]]); poly([[4, 9], [7, 9], [5, 12]]); poly([[7, 12], [7, 9.5], [9.5, 12]]); break;
      case 'ration':   box(4, 4, 8, 10); ctx.fillStyle = 'rgba(0,0,0,0.35)'; box(4, 7, 8, 2); ctx.fillStyle = col; box(5, 2.5, 6, 1.5); break;
      case 'medkit':   box(2, 4, 12, 10); ctx.fillStyle = '#0a0e16'; box(7, 6, 2, 6); box(5, 8, 6, 2); break;
      case 'hull':     poly([[8, 1.5], [14, 4], [13, 10], [8, 14.5], [3, 10], [2, 4]], false); line([8, 1.5], [8, 14.5]); break;
      case 'shelf':    line([2, 2], [2, 15]); line([14, 2], [14, 15]); line([2, 5.5], [14, 5.5]); line([2, 10], [14, 10]); line([2, 14.5], [14, 14.5]); break;
      case 'check':    line([2.5, 8.5], [6.5, 12.5], [13.5, 3.5]); break;
      case 'cross':    line([3, 3], [13, 13]); line([13, 3], [3, 13]); break;
      case 'plus':     line([8, 2.5], [8, 13.5]); line([2.5, 8], [13.5, 8]); break;
      case 'minus':    line([2.5, 8], [13.5, 8]); break;
      case 'pencil':   poly([[3, 13], [3.5, 10.5], [11, 3], [13, 5], [5.5, 12.5]]); break;
      case 'cart':     line([1.5, 3], [4, 3], [5.5, 10.5], [12.5, 10.5], [14, 5], [4.6, 5]); circ(6.5, 13, 1.3, true); circ(11.5, 13, 1.3, true); break;
      case 'arrow':    poly([[3, 6.5], [9, 6.5], [9, 3], [14, 8], [9, 13], [9, 9.5], [3, 9.5]]); break;
      case 'paw':      circ(8, 10.5, 3, true); circ(4, 6.5, 1.5, true); circ(7, 4.5, 1.5, true); circ(10.5, 4.8, 1.5, true); circ(12.7, 7.5, 1.5, true); break;
      /* the skills, beyond the sheet */
      case 'fire':     ctx.beginPath(); ctx.moveTo(X(8), Y(1.5)); ctx.quadraticCurveTo(X(14), Y(8), X(11.5), Y(12)); ctx.quadraticCurveTo(X(8), Y(16), X(4.5), Y(12)); ctx.quadraticCurveTo(X(2), Y(8), X(6), Y(5)); ctx.quadraticCurveTo(X(6), Y(8), X(8), Y(9)); ctx.closePath(); ctx.fill(); break;
      case 'wrench':   line([3, 13], [9.5, 6.5]); circ(11, 5, 3); break;
      case 'gear':     circ(8, 8, 3.4); for (let a = 0; a < 8; a++) { const t = a * Math.PI / 4; line([8 + Math.cos(t) * 4.4, 8 + Math.sin(t) * 4.4], [8 + Math.cos(t) * 6.4, 8 + Math.sin(t) * 6.4]); } break;
      case 'fist':     box(3, 6, 10, 7); box(3, 4, 2.2, 3); box(5.6, 3.5, 2.2, 3); box(8.2, 3.5, 2.2, 3); box(10.8, 4, 2.2, 3); break;
      case 'bed':      box(1.5, 9, 13, 3); box(1.5, 5, 2, 9); box(12.5, 7, 2, 7); box(3.5, 7, 4, 2); break;
      case 'skills':   circ(8, 8, 5.5); circ(8, 8, 2, true); break;
      default:         circ(8, 8, 5); break;
    }
    ctx.restore();
    return false;
  }

  /* ICONS ON THE BUTTONS (update361, jj 17.12: „każdy albo większość przycisków powinny mieć ikonki”): the icon a
     button's words call for — BUY a cart, BUILD a plus, CANCEL a cross, SELL money… null when nothing fits. */
  const ICON_FOR = [
    [/LOCKED/, 'padlock'], [/^◀?\s*TOWN|^BACK/, 'town'], [/^LAUNCH|^FLY\b/, 'launch'], [/^REPAIR|^PATCH|^WELD/, 'repair'],
    [/^SELL/, 'sell'], [/^UPGRADE|^LEVEL UP/, 'upgrade'], [/^(IN|EX)TERIOR/, 'interior'], [/^HUNT/, 'wanted'], [/CHRONICLE/, 'chronicle'],
    [/WORD WITH|COFFEE/, 'coffee'], [/ADOPT|\bCAT\b/, 'cat'], [/^HIRE|RECRUIT/, 'crew'], [/BERTH/, 'berth'], [/BUNK|\bPODS?\b/, 'pod'],
    [/COMMANDER|CHAIR|DESK/, 'commander'], [/SHELF LEVEL|\+1 LEVEL/, 'shelflevel'], [/BRIBE/, 'bribe'], [/CONTRACT/, 'contract'], [/^CANCEL|^NO\b|^KEEP MY|^LATER$|^CLOSE/, 'cross'], [/^BUY|^BUY\b/, 'cart'], [/^SELL/, 'money'],
    [/^BUILD|^\+\d|UPGRADE|^ADD\b/, 'plus'], [/^WIPE|^SCRAP|^DISMISS|^FIRE\b|^DROP/, 'warning'], [/^RENAME/, 'pencil'],
    [/^HIRE|RECRUIT/, 'crew'], [/^REPAIR|^PATCH/, 'hull'], [/^LAUNCH|^FLY\b/, 'engines'], [/^PACK|LOADOUT|^HOLD/, 'cargo'],
    [/^TAKE|^OK$|^YES|^CONFIRM|^ACCEPT|^OPEN|^CONTINUE/, 'check'], [/He2|^FUEL/, 'he2'], [/\bAIR\b/, 'air'],
    [/MISSILE/, 'missile'], [/RATION|FOOD/, 'ration'], [/MEDKIT/, 'medkit'], [/\bCC\b/, 'money'],
  ];
  function iconFor(label) {
    const s = String(label ?? '').trim().toUpperCase().replace(/^[^A-Z0-9+]+/, '');
    for (const [re, k] of ICON_FOR) if (re.test(s) || re.test(String(label ?? ''))) return k;
    return null;
  }

  /* ══ THE v57 DIALOG KIT (update357, jj's GPT sheet `v57_dialog_kit.png`) ═══════════════════════════════════
     The windows that talk, ask and pay — the conversation, the event and its result, the questions, the name field,
     the crate, the town's bubbles, the radio — out of the same steel as the base's windows. Every piece is a picture
     only: the caller keeps its own rectangles and zones. `V57` says which windows wear it; each `false` keeps that
     window as it was (the suites written before it switch them all off). */
  const V57 = { event: true, result: true, confirm: true, crate: true, town: true, radio: true, report: true, chapter: true, chronicle: true, tips: true, prison: true, corp: true, dossier: true, hold: true, tree: true, moon: true, jobs: true, houses: true, book: true, tidy: true };      // prison…hold: update375; tree: update376; moon: update377; jobs: update378; tidy (update392): the base's windows gone over — the header with its icons, the gaps, the small plates
  const TONE = { ours: '#4db8ff', stranger: '#ffd27a', hostile: '#ff5566', good: '#1aff8c', gold: '#ffb020' };

  /** A modal window: the panel, its title on a plate centred over the top edge, an optional close box (top right).
   *  Returns { x, y, w, h, close } — close is the box's rectangle when asked for. */
  function modal(ctx, x, y, w, h, o = {}) {
    panel(ctx, x, y, w, h, { accent: o.accent, glass: o.glass ?? 0.93 });
    let close = null;
    if (o.title) {
      const size = o.titleSize ?? 15;
      ctx.font = `${size}px ${FONT.title}`;
      const tw = (ctx.measureText?.(o.title)?.width ?? o.title.length * size * 0.7) + (o.icon ? 34 : 18) + 22;
      titlePlate(ctx, Math.round(x + w / 2 - tw / 2), y - 15, o.title, { accent: o.titleCol ?? o.accent ?? '#d8e2f0', size, icon: o.icon });
    }
    if (o.close) {
      close = { x: x + w - 30, y: y + 6, w: 24, h: 24 };
      if (_trim()) {
        const st = o.closeHot ? 'hover' : 'normal', L = keyLook('#ff5566', st);
        UITrim.key(ctx, close.x, close.y, close.w, close.h, { accent: '#ff5566', state: st, look: L });
        lineIcon(ctx, 'cross', close.x + close.w / 2, close.y + close.h / 2, 15, L.ink);
        return { x, y, w, h, close };
      }
      R(ctx, close.x, close.y, close.w, close.h, '#141a26');
      ctx.strokeStyle = o.closeHot ? '#ff5566' : _S().mid; ctx.lineWidth = 2; ctx.strokeRect(close.x + 1, close.y + 1, close.w - 2, close.h - 2);
      icon(ctx, 'cross', close.x + close.w / 2, close.y + close.h / 2, 14, '#ff5566');
    }
    return { x, y, w, h, close };
  }

  /** The number key of a choice: a small framed square with its digit. */
  function keyBox(ctx, x, y, s, n, col = '#c8d4e4') {
    if (_trim()) {
      UITrim.card(ctx, x, y, s, s, { accent: col });
      text(ctx, String(n), x + s / 2, y + s / 2 + 4.5, { size: 13, col, align: 'center' });
      return;
    }
    R(ctx, x, y, s, s, '#0a0e16');
    ctx.strokeStyle = col; ctx.globalAlpha *= 0.9; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.75, y + 0.75, s - 1.5, s - 1.5); ctx.globalAlpha = Math.min(1, ctx.globalAlpha / 0.9);
    text(ctx, String(n), x + s / 2, y + s / 2 + 4.5, { size: 13, col, align: 'center' });
  }

  /** A choice row: steel edge, dark glass; under the pointer its edge glows (gold, or the row's own `tone`);
   *  `disabled` greys it. The words are the caller's; this draws the row and its key and returns the text's x. */
  function choiceRow(ctx, x, y, w, h, n, o = {}) {
    const st = o.state ?? 'normal', hot = st === 'hover', dis = st === 'disabled';
    const tone = o.tone ?? TONE.gold;
    if (_trim()) {                                                       // the number in its own setting, the answer on the glass (update392)
      const ks = Math.min(22, h - 12), kx = x + 10;
      UITrim.row(ctx, x, y, w, h, { state: st, tone: o.tone, slot: ks + 16 });
      text(ctx, String(n), kx + ks / 2 - 1.5, y + h / 2 + 5, { size: 14, col: dis ? BTN.OFF_SUB : hot ? '#fff0bf' : '#e9c46a', align: 'center', bold: true });
      return kx + ks + 12;
    }
    R(ctx, x, y, w, h, dis ? '#0c1018' : hot ? rgba(tone, 0.12) : 'rgba(14,20,34,0.96)');
    R(ctx, x, y, w, 1, 'rgba(255,255,255,0.06)');
    ctx.strokeStyle = dis ? '#252c38' : _S().mid; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    if (hot) { ctx.save(); ctx.shadowColor = tone; ctx.shadowBlur = 10; ctx.strokeStyle = tone; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2); ctx.restore(); }
    else if (o.tone && !dis) { ctx.strokeStyle = rgba(o.tone, 0.6); ctx.lineWidth = 1; ctx.strokeRect(x + 2.5, y + 2.5, w - 5, h - 5); }
    const ks = Math.min(22, h - 12);
    keyBox(ctx, x + 10, y + (h - ks) / 2, ks, n, dis ? '#4a5568' : hot ? tone : '#c8d4e4');
    return x + 10 + ks + 12;
  }

  /** A portrait's frame: the kit's card round it, lit in `accent` while that one speaks. */
  function portraitFrame(ctx, x, y, w, h, o = {}) {
    card(ctx, x - 6, y - 6, w + 12, h + 12, { accent: o.accent, sel: !!o.lit });
  }

  /** The dark plate a name stands on under a portrait. */
  function namePlate(ctx, cx, y, w, name, o = {}) {
    const h = o.h ?? 20, x = Math.round(cx - w / 2);
    if (_trim()) UITrim.plate(ctx, x, y, w, h, { accent: o.col ?? '#4db8ff' });
    else {
    R(ctx, x, y, w, h, '#0e1422');
    ctx.strokeStyle = _S().mid; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
    R(ctx, x + 2, y + 1, w - 4, 1, _S().hi);
    R(ctx, x + 3, y + h / 2 - 1, 2, 2, _S().rivet); R(ctx, x + w - 5, y + h / 2 - 1, 2, 2, _S().rivet);
    }
    ctx.font = `bold ${o.size ?? 13}px ${FONT.data}`;
    let s = String(name ?? '');
    while (s.length > 1 && (ctx.measureText?.(s)?.width ?? s.length * 7) > w - (_trim() ? 26 : 14)) s = s.slice(0, -1);
    const nc = o.col ?? '#f2f6fa';
    text(ctx, s, cx, y + h / 2 + 4.5, { size: o.size ?? 13, col: _trim() ? UITrim.ink(nc) : nc, align: 'center', bold: true });
  }

  /** A row of square pips, `lit` of `n` in `col`. */
  function pips(ctx, x, y, n, lit, col, s = 8, gap = 2) {
    for (let i = 0; i < n; i++) {
      R(ctx, x + i * (s + gap), y, s, s, i < lit ? col : '#0c1018');
      if (i < lit) R(ctx, x + i * (s + gap), y, s, 1, 'rgba(255,255,255,0.45)');
      else { ctx.strokeStyle = '#2a3442'; ctx.lineWidth = 1; ctx.strokeRect(x + i * (s + gap) + 0.5, y + 0.5, s - 1, s - 1); }
    }
    return n * (s + gap) - gap;
  }

  /** A speech bubble of dark glass in steel; `tail` 'down' points at (tx, bottom), 'left' at (left, ty). */
  function bubble(ctx, x, y, w, h, o = {}) {
    const acc = o.accent ?? '#4db8ff', tail = o.tail ?? 'down';
    if (_trim()) {
      const at = tail === 'down' ? Math.max(18, Math.min(w - 18, (o.tx ?? x + w / 2) - x)) : tail === 'left' ? Math.max(14, Math.min(h - 14, (o.ty ?? y + h / 2) - y)) : 0;
      UITrim.bubble(ctx, x, y, w, h, { accent: acc, tail, at });
      return;
    }
    ctx.save();
    ctx.fillStyle = 'rgba(10,16,28,0.95)'; ctx.strokeStyle = _S().hi; ctx.lineWidth = 2;
    ctx.beginPath();
    if (tail === 'none') {
      ctx.rect(x, y, w, h);
    } else if (tail === 'down') {
      const tx = Math.max(x + 18, Math.min(x + w - 18, o.tx ?? x + w / 2));
      ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h); ctx.lineTo(tx + 10, y + h); ctx.lineTo(tx, y + h + 12); ctx.lineTo(tx - 10, y + h); ctx.lineTo(x, y + h);
    } else {
      const ty = Math.max(y + 14, Math.min(y + h - 14, o.ty ?? y + h / 2));
      ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.lineTo(x, ty + 9); ctx.lineTo(x - 12, ty); ctx.lineTo(x, ty - 9);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = _S().dark; ctx.lineWidth = 1; ctx.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7);
    R(ctx, x + 4, y + 2, w - 8, 1, rgba(acc, 0.35));
    [[x + 4, y + 4], [x + w - 6, y + 4], [x + 4, y + h - 6], [x + w - 6, y + h - 6]].forEach(([a, b]) => R(ctx, a, b, 2, 2, _S().rivet));
    ctx.restore();
  }

  /** A name field: a sunk box, its text, a caret blinking with `t`. */
  function field(ctx, x, y, w, h, value, o = {}) {
    if (_trim()) UITrim.field(ctx, x, y, w, h, { accent: o.accent });
    else {
    R(ctx, x, y, w, h, '#060a12');
    ctx.save(); ctx.shadowColor = o.accent ?? '#4db8ff'; ctx.shadowBlur = 6;
    ctx.strokeStyle = o.accent ?? '#4db8ff'; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5); ctx.restore();
    }
    ctx.font = `${o.size ?? 15}px ${FONT.data}`;
    const s = String(value ?? '');
    text(ctx, s, x + 12, y + h / 2 + 5, { size: o.size ?? 15, col: '#eef4ff' });
    if (Math.floor((o.t ?? 0) * 2) % 2 === 0) R(ctx, x + 14 + (ctx.measureText?.(s)?.width ?? s.length * 8), y + 7, 2, h - 14, '#eef4ff');
  }

  return { SKIN, BTN, twoLines, get STEEL() { return _S(); }, FONT, ART, ICONS, ICONS_B, ICONS_H, RICH, rich, richEnd, richPieces, panel, titlePlate, card, button, bar, icon, text, nine, rgba,
           V57, TONE, iconFor, modal, _even, keyBox, choiceRow, portraitFrame, namePlate, pips, bubble, field, keyLook, lineIcon, LINE, logo, LOGO, HOUSES, HOUSE_PAINT, housePaint, houseWash, DECK_STEEL, deckPaint };
})();
