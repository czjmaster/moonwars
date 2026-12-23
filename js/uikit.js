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
  const SKIN = { on: true };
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
      ctx.save(); _panelGold(ctx, x, y, w, h, glass, o);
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
    const acc = o.accent ?? '#4db8ff', size = o.size ?? 13, ih = 28;      // update374 (jj: the windows' titles a little smaller): was 15
    ctx.font = `${size}px ${FONT.title}`;
    const tw = ctx.measureText?.(title)?.width ?? title.length * size * 0.7;
    ctx.font = `${size - 2}px ${FONT.data}`;
    const cw = o.count ? (ctx.measureText?.(o.count)?.width ?? 30) + 10 : 0;
    const w = tw + cw + (o.icon ? 34 : 18) + 22;
    const A = SKIN.on ? null : _img(ART.title.name);
    if (SKIN.on) {
      ctx.beginPath(); ctx.moveTo(x, y + ih / 2); ctx.lineTo(x + 9, y + 1); ctx.lineTo(x + w - 9, y + 1); ctx.lineTo(x + w, y + ih / 2); ctx.lineTo(x + w - 9, y + ih - 1); ctx.lineTo(x + 9, y + ih - 1); ctx.closePath();
      ctx.fillStyle = _grad(ctx, x, y, w, ih, '#1e2140', '#0c0e1a'); ctx.fill();
      ctx.strokeStyle = GOLD.hi; ctx.lineWidth = 1.5; ctx.stroke();
      _gem(ctx, x, y + ih / 2, 3); _gem(ctx, x + w, y + ih / 2, 3);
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
    let tx = x + 14;
    if (o.icon) { icon(ctx, o.icon, tx + 8, y + ih / 2 + 1, 16, acc); tx += 22; }
    text(ctx, title, tx, y + ih / 2 + size * 0.36, { size, col: SKIN.on && acc === '#4db8ff' ? '#f6d88f' : acc, title: true });
    if (o.count) text(ctx, o.count, tx + tw + 10, y + ih / 2 + size * 0.36, { size: size - 2, col: '#d8e2f0' });
    return { x, y, w, h: ih };
  }

  /** A card's frame: normal, picked (lit with the room's colour), under the pointer, or locked. */
  function card(ctx, x, y, w, h, o = {}) {
    const acc = o.accent ?? '#4db8ff';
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
    if (L) {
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
      const top = B.chan[1] * s - 2, hh = (B.chan[3] - B.chan[1]) * s + 4;
      ctx.fillStyle = '#0a0b14'; ctx.fillRect(x, y + top, w, hh); ctx.strokeStyle = rgba(GOLD.hi, 0.75); ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + top + 0.5, w - 1, hh - 1);
      if (o.icon) { const r = h * 0.4, cx = x + (B.sock[0] + B.sock[2]) / 2 * s; ctx.fillStyle = '#12142a'; ctx.beginPath(); ctx.arc(cx, y + top + hh / 2, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    }
    const right = (B.W - B.chan[2]) * s;
    let left;
    if (o.icon) { left = B.chan[0] * s; piece(0, B.chan[0], x, left); }
    else {
      const a = B.capL * s, b = (B.chan[0] - B.seamL) * s; left = a + b;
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
    ['AQUARIUS', 'corp_aquarius', '#4db8ff'], ['Aquarius', 'corp_aquarius', '#4db8ff'], ['PHOENIX', 'corp_phoenix', '#ff5544'], ['Phoenix', 'corp_phoenix', '#ff5544'], ['HULL', 'hull', '#c8d8e8'], ['hull', 'hull', '#c8d8e8'],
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
  /* ══ THE FOUR HOUSES' MARKS (update381, jj 23.12: „oprócz tych kolorów wszędzie musimy i loga powsadzać”) ══ A ring in
     the house's colour (always `CORP_DEFS[k].color`) with its sign: Aquarius a drop with two waves, Pegasus a wing,
     Terra a cog with a bolt in it, Phoenix a bird going up. Under 18 px the ring goes and the sign fills the place. */
  const HOUSES = ['aquarius', 'pegasus', 'terra', 'phoenix'];
  const houseCol = (k) => (typeof CORP_DEFS !== 'undefined' && CORP_DEFS[k]?.color) || '#9fb4d0';
  function logo(ctx, k, cx, cy, size, o = {}) {
    if (!HOUSES.includes(k)) return false;
    const col = o.col ?? houseCol(k), small = size < 18, u = size / (small ? 74 : 100), dark = o.dark ?? '#0a0c18';
    ctx.save(); ctx.translate(cx, cy); ctx.scale(u, u); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (!small) {
      ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(0, 0, 47, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = col; ctx.strokeStyle = dark;
    if (k === 'aquarius') {
      ctx.beginPath(); ctx.moveTo(0, -36); ctx.bezierCurveTo(12, -16, 24, -4, 24, 11); ctx.bezierCurveTo(24, 26, 13, 34, 0, 34); ctx.bezierCurveTo(-13, 34, -24, 26, -24, 11); ctx.bezierCurveTo(-24, -4, -12, -16, 0, -36); ctx.closePath(); ctx.fill();
      ctx.lineWidth = 5;
      for (const y of [6, 19]) { ctx.beginPath(); ctx.moveTo(-17, y); ctx.bezierCurveTo(-11, y - 8, -6, y - 8, 0, y); ctx.bezierCurveTo(6, y + 8, 11, y + 8, 17, y); ctx.stroke(); }
    } else if (k === 'pegasus') {
      for (const [x, y, w, h] of [[-30, 20, 62, 40], [-26, 24, 46, 26], [-20, 28, 30, 14]]) {        // three feathers, longest on top
        ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.bezierCurveTo(x + w * 0.1, y - h, x + w * 0.5, y - h * 1.15, x + w, y - h * 1.28);
        ctx.bezierCurveTo(x + w * 0.86, y - h * 0.55, x + w * 0.5, y - 2, x + 6, y + 2); ctx.closePath(); ctx.fill();
        ctx.lineWidth = 3.5; ctx.stroke();
      }
    } else if (k === 'terra') {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {                                                                   // the cog
        const a = i * Math.PI / 4, q = (r, d) => [Math.cos(a + d) * r, Math.sin(a + d) * r];
        [[26, -0.30], [35, -0.20], [35, 0.20], [26, 0.30]].forEach(([r, d], j) => { const [x, y] = q(r, d); (i || j) ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); [[4, -17], [-10, 3], [-1, 3], [-4, 17], [10, -3], [1, -3]].forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill();
    } else {
      for (const s of [-1, 1]) {                                                                      // the wings, up
        ctx.beginPath(); ctx.moveTo(0, 12); ctx.bezierCurveTo(s * 10, 8, s * 15, -4, s * 12, -16); ctx.lineTo(s * 20, -8); ctx.lineTo(s * 21, -26); ctx.lineTo(s * 28, -14); ctx.lineTo(s * 33, -27);
        ctx.bezierCurveTo(s * 37, -4, s * 26, 14, 0, 24); ctx.closePath(); ctx.fill();
      }
      ctx.beginPath(); ctx.moveTo(0, -30); ctx.bezierCurveTo(9, -20, 7, -8, 5, 2); ctx.bezierCurveTo(12, 16, 7, 28, 0, 38); ctx.bezierCurveTo(-7, 28, -12, 16, -5, 2); ctx.bezierCurveTo(-7, -8, -9, -20, 0, -30); ctx.closePath(); ctx.fill();
      ctx.lineWidth = 2.5; ctx.stroke();
    }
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
    [/^SELL/, 'sell'], [/^UPGRADE|^LEVEL UP/, 'upgrade'], [/^INTERIOR/, 'interior'], [/^HUNT/, 'wanted'], [/CHRONICLE/, 'chronicle'],
    [/WORD WITH|COFFEE/, 'coffee'], [/ADOPT|\bCAT\b/, 'cat'], [/^HIRE|RECRUIT/, 'crew'], [/BERTH/, 'berth'], [/BUNK|\bPODS?\b/, 'pod'],
    [/COMMANDER|CHAIR|DESK/, 'commander'], [/SHELF LEVEL|\+1 LEVEL/, 'shelflevel'], [/BRIBE/, 'bribe'], [/CONTRACT/, 'contract'], [/^CANCEL|^NO\b|^KEEP MY|^LATER|^CLOSE/, 'cross'], [/^BUY|^BUY\b/, 'cart'], [/^SELL/, 'money'],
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
  const V57 = { event: true, result: true, confirm: true, crate: true, town: true, radio: true, report: true, chapter: true, chronicle: true, tips: true, prison: true, corp: true, dossier: true, hold: true, tree: true, moon: true, jobs: true, houses: true };      // prison…hold: update375; tree: update376; moon: update377; jobs: update378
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
      R(ctx, close.x, close.y, close.w, close.h, '#141a26');
      ctx.strokeStyle = o.closeHot ? '#ff5566' : _S().mid; ctx.lineWidth = 2; ctx.strokeRect(close.x + 1, close.y + 1, close.w - 2, close.h - 2);
      icon(ctx, 'cross', close.x + close.w / 2, close.y + close.h / 2, 14, '#ff5566');
    }
    return { x, y, w, h, close };
  }

  /** The number key of a choice: a small framed square with its digit. */
  function keyBox(ctx, x, y, s, n, col = '#c8d4e4') {
    R(ctx, x, y, s, s, '#0a0e16');
    ctx.strokeStyle = col; ctx.globalAlpha *= 0.9; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.75, y + 0.75, s - 1.5, s - 1.5); ctx.globalAlpha = Math.min(1, ctx.globalAlpha / 0.9);
    text(ctx, String(n), x + s / 2, y + s / 2 + 4.5, { size: 13, col, align: 'center' });
  }

  /** A choice row: steel edge, dark glass; under the pointer its edge glows (gold, or the row's own `tone`);
   *  `disabled` greys it. The words are the caller's; this draws the row and its key and returns the text's x. */
  function choiceRow(ctx, x, y, w, h, n, o = {}) {
    const st = o.state ?? 'normal', hot = st === 'hover', dis = st === 'disabled';
    const tone = o.tone ?? TONE.gold;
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
    R(ctx, x, y, w, h, '#0e1422');
    ctx.strokeStyle = _S().mid; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5);
    R(ctx, x + 2, y + 1, w - 4, 1, _S().hi);
    R(ctx, x + 3, y + h / 2 - 1, 2, 2, _S().rivet); R(ctx, x + w - 5, y + h / 2 - 1, 2, 2, _S().rivet);
    ctx.font = `bold ${o.size ?? 13}px ${FONT.data}`;
    let s = String(name ?? '');
    while (s.length > 1 && (ctx.measureText?.(s)?.width ?? s.length * 7) > w - 14) s = s.slice(0, -1);
    text(ctx, s, cx, y + h / 2 + 4.5, { size: o.size ?? 13, col: o.col ?? '#f2f6fa', align: 'center', bold: true });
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
    R(ctx, x, y, w, h, '#060a12');
    ctx.save(); ctx.shadowColor = o.accent ?? '#4db8ff'; ctx.shadowBlur = 6;
    ctx.strokeStyle = o.accent ?? '#4db8ff'; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.75, y + 0.75, w - 1.5, h - 1.5); ctx.restore();
    ctx.font = `${o.size ?? 15}px ${FONT.data}`;
    const s = String(value ?? '');
    text(ctx, s, x + 12, y + h / 2 + 5, { size: o.size ?? 15, col: '#eef4ff' });
    if (Math.floor((o.t ?? 0) * 2) % 2 === 0) R(ctx, x + 14 + (ctx.measureText?.(s)?.width ?? s.length * 8), y + 7, 2, h - 14, '#eef4ff');
  }

  return { SKIN, BTN, twoLines, get STEEL() { return _S(); }, FONT, ART, ICONS, ICONS_B, ICONS_H, RICH, rich, richEnd, richPieces, panel, titlePlate, card, button, bar, icon, text, nine, rgba,
           V57, TONE, iconFor, modal, _even, keyBox, choiceRow, portraitFrame, namePlate, pips, bubble, field, keyLook, lineIcon, LINE, logo, HOUSES };
})();
