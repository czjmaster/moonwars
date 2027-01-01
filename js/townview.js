/* ============================================================
   MOON WARS — townview.js  (update149)
   The home base as a town, and THE HILL behind it.

   jj, 20.10: "Base powinno wyglądać coś na wzór zamku w Heroes of
   Might and Magic", "cmentarz na skarpie"; after three mock-ups:
   "Ziemia mniejsza i zniszczona, pokryta chmurą — była katastrofa",
   "na cmentarzu stary system nagrobków + latarnia", "małe animacje,
   jak najedziemy na budynek". Then: "no dobra, update".

   Two paintings, each made ONCE at 640×360 and doubled crisp, with a
   glow layer added on top ('lighter'):
     · the TOWN — nine places on a crater plateau in 3/4 view: hangar,
       armoury, barracks, mess, supply yard, workshop, the wanted post,
       the Gate on the far rise, the hill on the cliff to the right.
       Over it, live: the few moving parts (the turret's gun, the reach
       stacker's container, the workshop's trolley), a small animation
       for the place under the pointer, the labels and a tooltip.
     · THE HILL — terraces of the colony's old stones going up the hill
       (dark), our plot on the lower terraces cleared of them and kerbed
       in pale stone, the overlook with the monument at the cliff edge.
       The markers on it are the game's own (basescreen `_drawGrave`);
       this file only says WHERE they stand (`hillSlots`) and draws the
       lantern beside each one.

   A picture and a hit test only — nothing here reads or writes the
   base; basescreen.js passes in the lines it wants shown.
   ============================================================ */

'use strict';

const TownView = (() => {
  const PW = 640, PH = 360;                 // the painting; drawn ×2

  /* THE NINE PLACES — the order is the number on the label and the key
     that opens it. `tab` is the base screen behind the door today. */
  const BUILDINGS = [
    { key: 'hangar',   n: 1, tab: 'HANGAR',   name: 'HANGAR',   col: '#4db8ff', at: [206, 140], body: [142, 150, 142, 100],
      blurb: 'berths, the yard, and the ship you fly' },
    { key: 'armoury',  n: 2, tab: 'ARMOURY',  name: 'ARMOURY',  col: '#ff5566', at: [344, 182], body: [310, 192, 72, 48],
      blurb: 'the rack of guns, and the bays to fit them' },
    { key: 'barracks', n: 3, tab: 'CREW',     name: 'BARRACKS', col: '#9fe4ff', at: [60, 150],  body: [14, 166, 92, 66],
      blurb: 'bunks for the hands you hired' },
    { key: 'mess',     n: 4, tab: 'MESS',     name: 'MESS',     col: '#ffb050', at: [418, 186], body: [384, 198, 72, 40],
      blurb: 'Moon Dust Café below; the commanders\' table and the pen' },   // Mei's café under the dome (update294)
    { key: 'supply',   n: 5, tab: 'SUPPLY',   name: 'SUPPLY',   col: '#ffd780', at: [62, 254],  body: [10, 262, 124, 50],
      blurb: 'the shelf: He2, warheads, medkits and loot' },
    /* DISPATCH (update161): the old workshop, closed in update154 "for later"
       (jj: "w przyszłości użyjemy do czegoś") — the jobs office now: freight,
       passengers and prisoners out of Luna. The same building, a door again. */
    { key: 'works',    n: 6, tab: 'DISPATCH', name: 'DISPATCH', col: '#7ad0ff', at: [304, 96],  body: [258, 104, 88, 86],
      blurb: 'contracts out of Luna: freight, passengers, prisoners' },
    { key: 'wanted',   n: 7, tab: 'WANTED',   name: 'WANTED',   col: '#ff7c20', at: [452, 232], body: [418, 240, 82, 50],
      blurb: 'the board of men with a price on them' },
    { key: 'gate',     n: 8, tab: 'GATE',     name: 'THE GATE', col: '#c06bff', at: [366, 52],  body: [300, 56, 140, 116],
      blurb: 'what opens the other moons, one day' },
    { key: 'hill',     n: 9, tab: 'MEMORIAL', name: 'THE HILL', col: '#ffb84a', at: [596, 36],  body: [496, 26, 144, 170],
      blurb: 'where we bury the ones we carried home' },
  ];
  /* Where two bodies overlap (the workshop's crane over the hangar roof,
     the Gate's rise behind the workshop) the nearer, smaller one wins. */
  const HIT_ORDER = ['armoury', 'mess', 'wanted', 'works', 'hangar', 'barracks', 'supply', 'hill', 'gate'];
  const byKey = (k) => BUILDINGS.find(b => b.key === k);

  /* ══ THE PAINTED TOWN (update349 — jj 16.12, Moon_Wars_v55: „daję nowe grafiki pod główne okno bazy”) ══════════════
     `bg_town` (1920×1080 WebP: the old sky, v55's terraced ground) over the whole screen, then every layer of layout.json in
     its order, each its own sprite `town55_<name>` at its layout size (1920 px, ×K on screen) — tools/v55/cut_v55.py. The
     lift and the connectors are only the town's; the rest are the buildings, clicked on their pictures (THE HILL: the hill
     and its lighthouse). With the art in art/ the generated painting, its moving parts and its glow stay out; the labels,
     the tips, Mei's word and Nox stay, at the painted places. Without it: everything as before. */
  const V55 = {
    K: 2 / 3,
    layers: [                                           // layout.json, in its order (terrain is the backdrop)
      { art: 'gate',            x: 806,  y: 12,  w: 637, h: 449, key: 'gate' },
      /* the marshal's office and its cells up on the Gate's shelf, at its right foot (update353, jj 16.12: „przenieś
         budynek więzienia koło bramy na górną półkę z dolnej") — was on the apron by the hangar (1417, 846) */
      { art: 'wanted',          x: 1452, y: 356, w: 132, h: 104, key: 'wanted' },
      { art: 'lift',            x: 47,   y: 370, w: 91,  h: 453 },
      { art: 'connector_short', x: 120,  y: 599, w: 89,  h: 51 },
      { art: 'connector_short', x: 540,  y: 599, w: 118, h: 51 },
      { art: 'connector_short', x: 742,  y: 599, w: 112, h: 51 },
      { art: 'connector',       x: 1046, y: 599, w: 172, h: 51 },
      { art: 'barracks',        x: 180,  y: 481, w: 376, h: 185, key: 'barracks' },
      { art: 'dispatch',        x: 646,  y: 424, w: 110, h: 242, key: 'works' },
      { art: 'armoury',         x: 837,  y: 539, w: 224, h: 127, key: 'armoury' },
      { art: 'mess',            x: 1196, y: 530, w: 301, h: 136, key: 'mess' },
      /* the hill is a piece of THE HILL's own (update351, tools/v55/hill351.py): jj's picture at 0.68, its top
         terrace past the right edge — the lighthouse on that top, the rest of the hill off the screen */
      { art: 'hill',            x: 1530, y: 481, w: 390, h: 603, key: 'hill' },
      { art: 'lighthouse',      x: 1786, y: 259, w: 128, h: 259, key: 'hill', top: true },
      { art: 'hangar',          x: 419,  y: 709, w: 998, h: 241, key: 'hangar' },
      { art: 'supply',          x: 12,   y: 757, w: 440, h: 193, key: 'supply' },
    ],
    nox: { x: 1180, y: 666 },                           // on the walk beside the mess's door
    /* update361 (jj 17.12: „do hangaru i magazynu supply zrób małą otoczkę osłony i dodaj grafikę statku, który teraz mamy,
       aby nie stał pusty"): the open fronts of the hangar and the store, the place of the ship in the hangar — layout px,
       measured on town55_hangar (998×241) and town55_supply (440×193). */
    bays: {
      hangar: { open: [619, 797, 762, 145], ship: [669, 812, 660, 118] },
      supply: { open: [64, 809, 338, 136] },
    },
  };
  const _artImg = (n) => {
    if (typeof Assets === 'undefined' || !Assets.has || !Assets.has(n)) return null;
    const im = Assets.get(n);
    return im && im.width > 0 ? im : null;
  };
  /** A building's picture in the colours of the house the base belongs to (update384); the hill's rock stays rock. */
  const _house = () => { try { return typeof Base !== 'undefined' ? Base.corp?.() ?? null : null; } catch (e) { return null; } };
  const _houseImg = (n) => { const im = _artImg(n), k = _house();
    return im && k && !/_hill$/.test(n) && typeof UIKit !== 'undefined' && UIKit.housePaint ? UIKit.housePaint(im, k, n) : im; };
  const paintedTown = () => _houseImg('bg_town');            // the lamps' light on the deck is the house's too (update391)
  const paintedHill = () => _artImg('bg_hill');
  const _px = (r) => ({ x: Math.round(r[0] * V55.K), y: Math.round(r[1] * V55.K), w: Math.round(r[2] * V55.K), h: Math.round(r[3] * V55.K) });
  const _layersOf = (key) => V55.layers.filter(L => L.key === key);
  /** A building's picture on screen — THE HILL's the hill and its lighthouse together. */
  function spriteRect(key) {
    const Ls = _layersOf(key);
    if (!Ls.length) return null;
    const x0 = Math.min(...Ls.map(L => L.x)), y0 = Math.min(...Ls.map(L => L.y));
    const x1 = Math.max(...Ls.map(L => L.x + L.w)), y1 = Math.max(...Ls.map(L => L.y + L.h));
    return _px([x0, y0, x1 - x0, y1 - y0]);
  }
  /** Where its label stands: over its roof (THE HILL's over the lighthouse). */
  function labelAt(key) {
    const Ls = _layersOf(key), L = Ls.find(l => l.top) ?? Ls[0];
    return L ? { x: Math.round((L.x + L.w / 2) * V55.K), y: Math.round(L.y * V55.K) } : null;
  }

  /* ══ THE HILL OF GRAVES (update349 — jj's terraced hill, „lepsza skala cmentarza”) ══════════════════════════════
     `bg_hill`: seven terraces and the ground at its foot, a stair zig-zagging up between lanterns. Each row (0 the
     ground, 7 the top) its front edge, its two ends and the stretch the stair takes — measured on the baked backdrop. */
  const HILL55 = [
    { y: 955, x0: 430, x1: 1480, stair: [757, 860] },
    { y: 852, x0: 595, x1: 1590, stair: [767, 1040] },
    { y: 735, x0: 575, x1: 1600, stair: [767, 1035] },
    { y: 652, x0: 580, x1: 1590, stair: [745, 1035] },
    { y: 572, x0: 560, x1: 1500, stair: [745, 985] },
    { y: 495, x0: 530, x1: 1460, stair: [685, 985] },
    { y: 415, x0: 500, x1: 1310, stair: [685, 930] },
    { y: 325, x0: 712, x1: 1030, stair: [750, 930] },    // its left end the lighthouse's (update351: LIGHT_AT in hill351.py)
  ];

  /* ── the painter's kit ─────────────────────────────────── */
  function _canvas(w, h) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
  }
  const hex2 = (hex) => { const n = parseInt(hex.slice(1, 7), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const mix = (a, b, t) => { const A = hex2(a), B2 = hex2(b);
    return '#' + A.map((v, i) => Math.round(v + (B2[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const shade = (hex, f) => f > 0 ? mix(hex, '#ffffff', f) : mix(hex, '#000000', -f);

  /* EARTH AFTER THE FALL: small, under a shroud of ash, no city lights —
     only a few fires still burning on the night side. THE ONLY EARTH IN THE
     GAME (jj, 21.10: "pamiętaj aby zawsze ziemi tej używać po kataklizmie"):
     the town, the hill, the dock and the port window all paint this one.
       ruinedEarth(g, px, py, pr, rnd, glow?)
     `g` a 2D context, `rnd` a 0..1 generator; `glow(x, y, r, col, a)` paints
     the fires' halo on a glow layer — without one it goes on `g` itself. */
  function ruinedEarth(g, px, py, pr, rnd, glow = null) {
    const P = (x, y, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, 1, 1); };
    if (!glow) glow = (x, y, r, col, a = 0.5) => {
      const [rr, gg, bb] = hex2(col), gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${rr},${gg},${bb},${a})`); gr.addColorStop(1, `rgba(${rr},${gg},${bb},0)`);
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    };
    const h = g.createRadialGradient(px, py, pr * 0.9, px, py, pr * 1.3);
    h.addColorStop(0, 'rgba(170,120,80,.28)'); h.addColorStop(1, 'rgba(170,120,80,0)');
    g.fillStyle = h; g.beginPath(); g.arc(px, py, pr * 1.3, 0, 7); g.fill();
    const pg = g.createRadialGradient(px - pr * 0.4, py - pr * 0.35, pr * 0.05, px, py, pr);
    pg.addColorStop(0, '#a89880'); pg.addColorStop(0.4, '#6a5c4c'); pg.addColorStop(0.8, '#3a3028'); pg.addColorStop(1, '#1a1410');
    g.fillStyle = pg; g.beginPath(); g.arc(px, py, pr, 0, 7); g.fill();
    g.save(); g.beginPath(); g.arc(px, py, pr, 0, 7); g.clip();
    for (let i = 0; i < 18; i++) {             // scorched land showing through
      const a = rnd() * 7, d = rnd() * pr * 0.8; g.fillStyle = `rgba(40,30,22,${0.35 + rnd() * 0.3})`;
      g.beginPath(); g.ellipse(px + Math.cos(a) * d, py + Math.sin(a) * d, 2 + rnd() * 6, 1 + rnd() * 3, rnd() * 3, 0, 7); g.fill();
    }
    for (let i = 0; i < 60; i++) {             // the shroud of ash
      const a = rnd() * 7, d = rnd() * pr;
      g.fillStyle = `rgba(${150 + rnd() * 40 | 0},${130 + rnd() * 30 | 0},${110 + rnd() * 25 | 0},${0.18 + rnd() * 0.3})`;
      g.beginPath(); g.ellipse(px + Math.cos(a) * d, py + Math.sin(a) * d, 3 + rnd() * 8, 0.8 + rnd() * 1.6, rnd() * 0.5 - 0.25, 0, 7); g.fill();
    }
    g.strokeStyle = 'rgba(190,170,140,.35)'; g.lineWidth = 0.8;
    for (let j = 0; j < 3; j++) { g.beginPath(); g.arc(px + (rnd() - 0.5) * pr, py + (rnd() - 0.5) * pr, pr * (0.2 + rnd() * 0.2), rnd() * 3, rnd() * 3 + 2.5); g.stroke(); }
    const n = g.createLinearGradient(px - pr * 0.2, py - pr * 0.2, px + pr, py + pr * 0.6);
    n.addColorStop(0, 'rgba(1,1,4,0)'); n.addColorStop(0.55, 'rgba(1,1,4,.78)'); n.addColorStop(1, 'rgba(1,1,4,.96)');
    g.fillStyle = n; g.fillRect(px - pr, py - pr, pr * 2, pr * 2);
    for (let i = 0; i < 7; i++) {
      const a = rnd() * 1.4 - 0.2, d = pr * (0.45 + rnd() * 0.45), x = px + Math.cos(a) * d, y = py + Math.sin(a) * d;
      P(x, y, '#ff5a1a'); glow(x, y, 3, '#ff4a10', 0.5);
    }
    g.restore();
    for (let i = 0; i < 26; i++) {             // debris catching the sun
      const a = rnd() * 7, d = pr * (1.25 + rnd() * 0.5);
      P(px + Math.cos(a) * d, py + Math.sin(a) * d * 0.35, rnd() > 0.5 ? '#8a7a68' : '#4a4038');
    }
  }

  /** A painter over a 640×360 canvas and its 1280×720 glow layer. */
  function _kit() {
    const B = _canvas(PW, PH), GL = _canvas(PW * 2, PH * 2);
    if (!B || !GL) return null;
    const g = B.getContext('2d'), gl = GL.getContext('2d');
    let seed = 9001;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w | 0, h | 0); };
    const P = (x, y, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, 1, 1); };
    const glow = (x, y, r, col, a = 0.5) => {
      const gr = gl.createRadialGradient(x * 2, y * 2, 0, x * 2, y * 2, r * 2);
      const [rr, gg, bb] = hex2(col);
      gr.addColorStop(0, `rgba(${rr},${gg},${bb},${a})`); gr.addColorStop(1, `rgba(${rr},${gg},${bb},0)`);
      gl.fillStyle = gr; gl.fillRect(x * 2 - r * 2, y * 2 - r * 2, r * 4, r * 4);
    };
    const k = { B, GL, g, gl, rnd, R, P, glow };

    k.sky = (hz) => {
      const s = g.createLinearGradient(0, 0, 0, hz);
      s.addColorStop(0, '#010208'); s.addColorStop(0.7, '#070b1c'); s.addColorStop(1, '#141a36');
      g.fillStyle = s; g.fillRect(0, 0, PW, hz);
      for (let i = 0; i < 900; i++) {           // a faint band of the galaxy
        const t = rnd(), x = t * PW, y = 20 + t * 70 + (rnd() - 0.5) * 46;
        g.fillStyle = `rgba(${150 + rnd() * 60 | 0},${140 + rnd() * 50 | 0},${200 + rnd() * 55 | 0},${rnd() * 0.05})`;
        g.fillRect(x, y, 2 + rnd() * 3, 1 + rnd() * 2);
      }
      for (let i = 0; i < 340; i++) {
        const v = rnd(), x = rnd() * PW, y = rnd() * hz;
        P(x, y, v > 0.97 ? '#ffffff' : v > 0.85 ? '#c8d4f8' : v > 0.6 ? '#6a7ab0' : '#2c3660');
        if (v > 0.985) { P(x - 1, y, '#5a6aa0'); P(x + 1, y, '#5a6aa0'); P(x, y - 1, '#5a6aa0'); P(x, y + 1, '#5a6aa0'); }
      }
    };
    /* EARTH AFTER THE FALL — the one Earth of this game (jj, 21.10: "zawsze tej ziemi
       używać po kataklizmie"); painted by `ruinedEarth` above, shared with the dock and the port. */
    k.ruinedEarth = (px, py, pr) => ruinedEarth(g, px, py, pr, rnd, glow);
    k.ridge = (y0, amp, freq, col, rim, ph) => {
      g.fillStyle = col; g.beginPath(); g.moveTo(0, PH);
      const pts = [];
      for (let x = 0; x <= PW; x += 3) {
        const y = y0 - Math.abs(Math.sin(x * freq + ph)) * amp - Math.sin(x * freq * 3.1 + ph * 2) * amp * 0.25;
        pts.push([x, y]); g.lineTo(x, y);
      }
      g.lineTo(PW, PH); g.fill();
      if (rim) pts.forEach(([x, y], i) => { const nx = pts[i + 1]; if (nx && nx[1] < y) R(x, y, 3, 1, rim); });
    };
    k.regolith = (y0, y1, base) => {
      for (let y = y0; y < y1; y++) R(0, y, PW, 1, mix(base, shade(base, -0.35), (y - y0) / (y1 - y0) * 0.8));
      for (let i = 0; i < 5000; i++) P(rnd() * PW, y0 + rnd() * (y1 - y0), rnd() > 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.1)');
    };
    k.crater = (x, y, r) => {
      g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(x, y, r, r * 0.32, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x + r * 0.15, y + r * 0.04, r * 0.8, r * 0.24, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, r, r * 0.32, 0, Math.PI * 0.05, Math.PI * 0.95); g.stroke();
      g.strokeStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x, y, r, r * 0.32, 0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
    };
    /* 3/4 solids, light from the upper left: a block's front (w×h) at
       (x, y) and its depth d going up and to the right. */
    k.block = (x, y, w, h, d, col, o = {}) => {
      const top = shade(col, 0.22), side = shade(col, -0.32);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.moveTo(x + w, y + h); g.lineTo(x + w + h * 0.6 + d, y + h);
      g.lineTo(x + w + d + h * 0.6, y + h - d * 0.5); g.lineTo(x + w + d, y + h - d * 0.5); g.fill();
      R(x, y, w, h, col);
      g.fillStyle = top; g.beginPath(); g.moveTo(x, y); g.lineTo(x + d, y - d * 0.5); g.lineTo(x + w + d, y - d * 0.5); g.lineTo(x + w, y); g.fill();
      g.fillStyle = side; g.beginPath(); g.moveTo(x + w, y); g.lineTo(x + w + d, y - d * 0.5); g.lineTo(x + w + d, y + h - d * 0.5); g.lineTo(x + w, y + h); g.fill();
      R(x, y, w, 1, shade(col, 0.35)); R(x, y + h - 1, w, 1, shade(col, -0.45));
      if (o.panels) for (let px = x + o.panels; px < x + w; px += o.panels) R(px, y + 1, 1, h - 2, shade(col, -0.15));
    };
    k.windows = (x, y, n, step, lit = 0.7, col = '#ffd890') => {
      for (let i = 0; i < n; i++) {
        const on = rnd() < lit; R(x + i * step, y, 2, 2, on ? col : '#1a2030');
        if (on) glow(x + i * step + 1, y + 1, 4, col, 0.25);
      }
    };
    k.dome = (cx, cy, r, glass, glowCol) => {
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(cx + r * 0.5, cy + 1, r * 1.3, r * 0.28, 0, 0, 7); g.fill();
      const d = g.createRadialGradient(cx - r * 0.4, cy - r * 0.7, 1, cx, cy - r * 0.3, r * 1.1);
      d.addColorStop(0, glass ? 'rgba(220,240,255,.55)' : '#9aa6b8'); d.addColorStop(0.6, glass ? 'rgba(120,150,190,.35)' : '#5a6476');
      d.addColorStop(1, glass ? 'rgba(40,60,90,.55)' : '#2a3242');
      g.fillStyle = d; g.beginPath(); g.ellipse(cx, cy, r, r * 0.9, 0, Math.PI, 0); g.fill();
      if (glass) {
        g.strokeStyle = 'rgba(180,200,230,.55)'; g.lineWidth = 0.7;
        for (let j = 1; j < 6; j++) { g.beginPath(); g.ellipse(cx, cy, r * j / 6, r * 0.9, 0, Math.PI, 0); g.stroke(); }
        for (let j = 1; j < 4; j++) { g.beginPath(); g.ellipse(cx, cy, r, r * 0.9 * j / 4, 0, Math.PI, 0); g.stroke(); }
        if (glowCol) glow(cx, cy - r * 0.3, r * 1.6, glowCol, 0.35);
      }
      R(cx - r - 1, cy, r * 2 + 2, 3, '#3a4252'); R(cx - r - 1, cy, r * 2 + 2, 1, '#6a7488');
    };
    k.cylinder = (x, y, w, h, col) => {
      const gr = g.createLinearGradient(x, 0, x + w, 0);
      gr.addColorStop(0, shade(col, 0.25)); gr.addColorStop(0.35, col); gr.addColorStop(1, shade(col, -0.45));
      g.fillStyle = gr; g.fillRect(x, y, w, h);
      g.fillStyle = shade(col, 0.3); g.beginPath(); g.ellipse(x + w / 2, y, w / 2, w * 0.2, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x + w / 2 + w * 0.6, y + h, w * 0.8, w * 0.18, 0, 0, 7); g.fill();
    };
    k.lamp = (x, y, col = '#ffcf7a', r = 10) => { R(x, y, 1, 7, '#3a4252'); R(x - 1, y - 1, 3, 2, col); glow(x, y, r, col, 0.45); };
    k.tube = (x0, y0, x1, y1) => {
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 5; g.beginPath(); g.moveTo(x0 + 3, y0 + 3); g.lineTo(x1 + 3, y1 + 3); g.stroke();
      g.strokeStyle = '#454c5a'; g.lineWidth = 5; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      g.strokeStyle = '#7a8496'; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y0 - 2); g.lineTo(x1, y1 - 2); g.stroke();
      const L = Math.hypot(x1 - x0, y1 - y0);
      for (let t = 6; t < L; t += 7) R(x0 + (x1 - x0) * t / L, y0 + (y1 - y0) * t / L - 2, 1, 5, '#2e3440');
    };
    k.monument = (cx, base) => {
      R(cx - 14, base - 50, 28, 50, '#3a3d47'); R(cx - 14, base - 50, 28, 1, '#6a6d78');
      R(cx - 14, base - 50, 2, 50, '#4a4d57'); R(cx + 12, base - 50, 2, 50, '#26282e');
      R(cx - 17, base - 54, 34, 5, '#4a4d58'); R(cx - 8, base - 66, 16, 12, '#3a3d47'); R(cx - 3, base - 76, 6, 10, '#3a3d47');
      R(cx - 1, base - 80, 2, 4, '#ff4a4a'); glow(cx, base - 79, 6, '#ff3a3a', 0.6);
      R(cx - 10, base - 44, 2, 38, '#ffb84a'); R(cx + 8, base - 44, 2, 38, '#ffb84a');
      glow(cx - 9, base - 25, 14, '#ffb84a', 0.35); glow(cx + 9, base - 25, 14, '#ffb84a', 0.35);
      g.strokeStyle = '#ece4d4'; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, base - 30, 6, Math.PI * 0.3, Math.PI * 1.7); g.stroke();
      P(cx + 5, base - 34, '#ece4d4');
      R(cx - 24, base, 48, 4, '#4a4d58'); R(cx - 24, base, 48, 1, '#7a7d88');
    };
    return k;
  }

  /* ── THE TOWN ──────────────────────────────────────────── */
  /* The windows of the barracks, in the order they light up on hover. */
  const BARRACK_WINDOWS = [];
  [[25, 200], [51, 196], [77, 204], [25, 208], [51, 206], [77, 212]].forEach(([x, y]) => {
    for (let i = 0; i < 4; i++) BARRACK_WINDOWS.push([x + i * 4, y]);
  });

  let _town = null;
  function town() {
    if (_town) return _town;
    const k = _kit();
    if (!k) return null;
    const { g, R, P, rnd, glow } = k;
    const lit = [];               // our lit stones on the little hill, for its flare

    k.sky(170);
    k.ruinedEarth(92, 62, 22);
    k.ridge(150, 26, 0.012, '#1e2230', '#3a4258', 1);
    k.ridge(166, 16, 0.021, '#262a36', '#4a5268', 3);
    const haze = g.createLinearGradient(0, 120, 0, 175);
    haze.addColorStop(0, 'rgba(90,110,160,0)'); haze.addColorStop(1, 'rgba(90,110,160,.16)');
    g.fillStyle = haze; g.fillRect(0, 120, PW, 55);

    // THE GATE on the far rise
    g.fillStyle = '#2a2e3a'; g.beginPath(); g.moveTo(290, 172); g.lineTo(330, 128); g.lineTo(400, 126); g.lineTo(446, 172); g.fill();
    g.strokeStyle = '#2c2238'; g.lineWidth = 9; g.beginPath(); g.arc(366, 96, 32, Math.PI * 0.78, Math.PI * 2.22); g.stroke();
    g.strokeStyle = '#5c4680'; g.lineWidth = 3; g.beginPath(); g.arc(366, 96, 32, Math.PI * 0.8, Math.PI * 1.95); g.stroke();
    g.strokeStyle = 'rgba(192,107,255,.5)'; g.lineWidth = 1; g.beginPath(); g.arc(366, 96, 25, 0, 7); g.stroke(); glow(366, 96, 30, '#a06bff', 0.22);
    for (let j = 0; j < 6; j++) { const a = Math.PI * (1.95 + j * 0.05); R(366 + Math.cos(a) * 32 - 1, 96 + Math.sin(a) * 32, 2, 30 - j * 3, '#3a3f4c'); }
    R(334, 126, 64, 3, '#3a3f4c'); for (let x = 336; x < 398; x += 7) R(x, 112, 1, 14, '#2c3140');
    k.lamp(334, 120, '#c06bff', 8); k.lamp(398, 120, '#c06bff', 8);

    // the plateau
    k.regolith(170, PH, '#5a5d68');
    for (let i = 0; i < 26; i++) k.crater(10 + rnd() * 480, 200 + rnd() * 150, 3 + rnd() * 11);

    // the cliff and the hill on the right, with its terraces of stones
    g.fillStyle = '#1e2026'; g.beginPath(); g.moveTo(492, PH); g.lineTo(500, 250); g.lineTo(514, 196); g.lineTo(520, 150); g.lineTo(PW, 120); g.lineTo(PW, PH); g.fill();
    for (let i = 0; i < 90; i++) { const x = 500 + rnd() * 140, y = 160 + rnd() * 200; R(x, y, 1 + rnd() * 9, 1, '#16181d'); R(x, y + 1, 1, 2 + rnd() * 7, '#2c2e36'); }
    {
      const stone = (x, y, on) => {
        const c = on ? '#7a7d88' : '#4a4d57';
        R(x, y, 4, 6, c); R(x + 1, y - 1, 2, 1, c); R(x, y, 1, 6, shade(c, 0.2)); R(x + 3, y, 1, 6, shade(c, -0.35));
        R(x + 1, y + 2, 2, 1, shade(c, -0.3));
        if (on) R(x + 1, y + 6, 2, 1, ['#ff6680', '#ffd780', '#ffffff'][(x * 7 + y) % 3]);
      };
      const x0 = 524, y0 = 168, rows = 4, rowH = 9, depth = 7, slope = 6;
      for (let t = rows - 1; t >= 0; t--) {
        const y = y0 - t * rowH, x = x0 + t * slope, w = PW - x + 10;
        R(x, y, w, rowH * 0.45, '#2e3038'); for (let q = x; q < x + w; q += 6) R(q, y + 1, 5, rowH * 0.45 - 2, (q / 6) % 2 ? '#34363f' : '#30323a');
        R(x, y, w, 1, '#5a5d68');
        R(x, y - depth, w, depth, '#454852'); for (let i = 0; i < w / 3; i++) P(x + rnd() * w, y - rnd() * depth, rnd() > 0.5 ? '#4e515c' : '#3c3f48');
        const sx = x + 30 + (t % 3) * 70; for (let q = 0; q < 4; q++) R(sx + q, y - q * 2, 9, 2, q % 2 ? '#5a5d68' : '#4a4d58');
        for (let q = x + 6; q < x + w - 4; q += 8) {
          const on = rnd() < 0.22;
          stone(q, y - depth + 1, on);
          if (on) { R(q + 5, y - depth + 3, 1, 4, '#3a2a18'); R(q + 5, y - depth + 1, 2, 2, '#ffb84a'); glow(q + 6, y - depth + 2, 7, '#ffaa4a', 0.55); lit.push([q + 6, y - depth + 2]); }
        }
      }
    }
    k.monument(606, 120);

    // walkways first, under the buildings
    k.tube(98, 230, 150, 232); k.tube(268, 236, 304, 240); k.tube(368, 240, 392, 232); k.tube(80, 268, 96, 244); k.tube(436, 240, 440, 262); k.tube(304, 196, 304, 214);

    // BARRACKS — three habitat cylinders on a deck
    R(16, 224, 86, 6, '#3a4252'); R(16, 224, 86, 1, '#6a7488');
    k.cylinder(22, 194, 22, 30, '#6a7486'); k.cylinder(48, 188, 22, 36, '#6a7486'); k.cylinder(74, 198, 22, 26, '#6a7486');
    [[25, 200], [51, 196], [77, 204]].forEach(([x, y]) => k.windows(x, y, 4, 4, 0.75, '#9fe4ff'));
    [[25, 208], [51, 206], [77, 212]].forEach(([x, y]) => k.windows(x, y, 4, 4, 0.6, '#9fe4ff'));
    R(57, 176, 1, 12, '#6a7486'); R(55, 174, 5, 2, '#8a94a6'); k.lamp(57, 170, '#ff4a4a', 6);

    // HANGAR — a long vaulted shed, doors open, a hull's nose in the bay
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.moveTo(270, 244); g.lineTo(312, 244); g.lineTo(300, 214); g.fill();
    g.fillStyle = '#56607a'; g.beginPath(); g.moveTo(144, 244); g.lineTo(144, 204); g.quadraticCurveTo(206, 154, 268, 204); g.lineTo(268, 244); g.fill();
    g.fillStyle = '#6a7690'; g.beginPath(); g.moveTo(144, 204); g.quadraticCurveTo(206, 154, 268, 204); g.lineTo(282, 196); g.quadraticCurveTo(220, 148, 160, 196); g.closePath(); g.fill();
    g.fillStyle = '#3a4258'; g.beginPath(); g.moveTo(268, 204); g.lineTo(282, 196); g.lineTo(282, 236); g.lineTo(268, 244); g.fill();
    g.strokeStyle = '#4a5468'; g.lineWidth = 1;
    for (let j = 1; j < 8; j++) { const x = 144 + j * 15.5; g.beginPath(); g.moveTo(x, 244); g.lineTo(x, 204 - Math.sin(j / 8 * Math.PI) * 34); g.stroke(); }
    R(164, 208, 84, 36, '#080a12');
    const bay = g.createLinearGradient(0, 208, 0, 244); bay.addColorStop(0, 'rgba(120,170,255,.05)'); bay.addColorStop(1, 'rgba(120,170,255,.22)');
    g.fillStyle = bay; g.fillRect(164, 208, 84, 36);
    R(170, 222, 62, 14, '#a8682f'); R(170, 222, 62, 2, '#d89050'); R(170, 234, 62, 2, '#6a3e1c');
    g.fillStyle = '#a8682f'; g.beginPath(); g.moveTo(232, 222); g.lineTo(246, 229); g.lineTo(232, 236); g.fill();
    for (let j = 0; j < 7; j++) R(176 + j * 7, 226, 3, 2, '#ffcf6a');
    R(160, 204, 92, 5, '#2e3446'); R(160, 204, 92, 1, '#7a849a');
    for (let x = 150; x < 266; x += 10) { R(x, 248, 4, 1, '#ffcf6a'); glow(x + 2, 248, 4, '#ffcf6a', 0.3); }
    glow(206, 230, 40, '#9ac4ff', 0.18);
    k.lamp(150, 200); k.lamp(262, 200);

    // WORKSHOP — a fabricator tower and its gantry crane (the trolley is live)
    k.block(290, 152, 26, 46, 10, '#556072', { panels: 6 });
    for (let y = 160; y < 194; y += 9) { R(292, y, 22, 3, '#2a3240'); R(294, y + 1, 6, 1, '#4dd8ff'); }
    R(301, 116, 3, 36, '#7a8496'); R(262, 114, 80, 3, '#e6b422'); for (let x = 264; x < 340; x += 6) R(x, 115, 3, 1, '#1a1a1a');
    k.lamp(302, 110, '#ff4a4a', 6);
    glow(300, 180, 22, '#4dd8ff', 0.12);

    // ARMOURY — a low armoured bunker with slits; the turret's gun is live
    k.block(312, 214, 58, 24, 12, '#5c5450', { panels: 10 });
    for (let j = 0; j < 4; j++) R(318 + j * 13, 222, 9, 3, '#120c0a');
    R(336, 198, 18, 9, '#6a625e'); R(336, 198, 18, 1, '#8a827e');
    k.lamp(316, 210, '#ff5566', 7);

    // MESS — a glass dome full of warm light, tables outside
    for (let j = 0; j < 7; j++) { R(398 + j * 6, 222, 2, 6, '#2a1a10'); R(397 + j * 6, 219, 4, 3, '#c89060'); }
    R(398, 214, 40, 1, '#ffcf6a');
    k.dome(418, 232, 30, true, '#ffb050');
    k.lamp(386, 226); k.lamp(450, 226);

    // SUPPLY — containers stacked, a reach stacker (its load is live)
    const cont = (x, y, c) => { k.block(x, y, 20, 9, 5, c); for (let q = 3; q < 20; q += 3) R(x + q, y + 2, 1, 6, shade(c, -0.25)); };
    cont(18, 296, '#8a4a3a'); cont(40, 296, '#3a6a8a'); cont(62, 296, '#8a7a3a'); cont(29, 285, '#4a7a4a'); cont(51, 285, '#8a4a3a'); cont(40, 274, '#3a6a8a');
    R(96, 268, 3, 34, '#e6b422'); R(96, 268, 34, 3, '#e6b422'); for (let x = 98; x < 128; x += 5) R(x, 269, 2, 1, '#1a1a1a');
    R(88, 300, 26, 6, '#c8a020'); R(90, 306, 5, 4, '#1a1a1a'); R(106, 306, 5, 4, '#1a1a1a');
    k.lamp(14, 290); k.lamp(132, 292);

    // WANTED — a security post with the board of posters outside
    k.block(422, 266, 40, 22, 10, '#4a4a58', { panels: 8 });
    R(428, 272, 12, 8, '#ff7c20'); glow(434, 276, 10, '#ff7c20', 0.35); R(444, 272, 14, 4, '#0c0c12');
    R(470, 270, 26, 18, '#2a2420'); R(470, 270, 26, 1, '#5a4a3a');
    for (let j = 0; j < 3; j++) { R(472 + j * 8, 272, 6, 8, '#e0d0b0'); R(473 + j * 8, 273, 4, 3, '#8a6a4a'); }
    R(472, 282, 22, 4, '#e0d0b0');
    R(434, 244, 1, 22, '#6a6a78'); R(428, 244, 13, 1, '#6a6a78'); k.lamp(434, 240, '#ff7c20', 7);

    // the apron's lights, and a few people about
    for (let x = 120; x < 480; x += 16) { R(x, 262, 2, 1, '#ffb24a'); glow(x + 1, 262, 5, '#ffb24a', 0.25); }
    [[170, 258], [286, 262], [380, 256], [120, 250]].forEach(([x, y]) => {
      R(x, y, 2, 4, '#c8d0e0'); R(x, y - 2, 2, 2, '#e8eef8'); R(x + 2, y + 3, 3, 1, 'rgba(0,0,0,.4)');
    });

    _town = { img: k.B, glow: k.GL, lit };
    return _town;
  }

  /* ── live parts and the hover animations ───────────────────
     Drawn every frame over the painting, in painting units under a ×2
     scale. `t` is how long the place has been under the pointer,
     `T` the clock. Only the hovered place moves; the three live props
     (gun, container, trolley) are drawn at rest otherwise. */
  function _lglow(ctx, x, y, r, col, a) {
    if (a <= 0 || r <= 0) return;
    const [rr, gg, bb] = hex2(col);
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${rr},${gg},${bb},${a})`); gr.addColorStop(1, `rgba(${rr},${gg},${bb},0)`);
    const was = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = gr; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.globalCompositeOperation = was;
  }
  const _hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

  function _live(ctx, hot, t, T) {
    const R = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
    const on = (k) => hot === k;
    ctx.save();
    ctx.scale(2, 2);

    // ARMOURY: the turret's gun sweeps, its tip blinks, a searchlight
    {
      const a = on('armoury') ? Math.sin(t * 1.6) * 0.45 : 0;
      ctx.save(); ctx.translate(352, 201.5); ctx.rotate(a);
      R(0, -1.5, 18, 3, '#7a726e'); R(0, -1.5, 18, 1, '#9a928e');
      const blink = on('armoury') ? (Math.sin(T * 9) > 0 ? 1 : 0.25) : 0.8;
      ctx.globalAlpha = blink; R(18, -1.5, 2, 3, '#ff5566'); ctx.globalAlpha = 1;
      if (on('armoury')) {
        ctx.fillStyle = 'rgba(255,220,200,0.07)';
        ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(90, -16); ctx.lineTo(90, 16); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      _lglow(ctx, 352 + Math.cos(a) * 19, 201.5 + Math.sin(a) * 19, 6, '#ff5566', on('armoury') ? 0.6 * blink : 0.4);
    }
    // SUPPLY: the reach stacker lifts its container
    {
      const lift = on('supply') ? (0.5 - Math.cos(t * 1.8) * 0.5) * 11 : 0;
      R(124, 271, 1, 12 - lift, '#999999');
      R(120, 283 - lift, 9, 5, '#8a4a3a'); R(120, 283 - lift, 9, 1, '#a86a5a');
      for (let q = 2; q < 9; q += 2) R(120 + q, 284 - lift, 1, 3, '#6a3a2a');
    }
    // WORKSHOP: the trolley runs along the gantry; the welder sparks
    {
      const tx = on('works') ? 264 + (0.5 - Math.cos(t * 0.9) * 0.5) * 66 : 264;
      R(tx - 1, 117, 7, 3, '#4a5262');
      R(tx + 4, 120, 1, 15, '#999999'); R(tx, 135, 9, 6, '#4a5262'); R(tx, 135, 9, 1, '#6a7282');
      if (on('works')) {
        const f = Math.floor(T * 24);
        for (let i = 0; i < 6; i++) {
          const sx = 300 + (_hash(f + i * 7) - 0.5) * 10, sy = 186 + (_hash(f * 3 + i) - 0.5) * 8;
          R(sx, sy, 1, 1, _hash(f + i) > 0.5 ? '#fff4c0' : '#ffd040');
        }
        _lglow(ctx, 300, 186, 9 + _hash(f) * 4, '#9fe8ff', 0.55);
      }
    }
    if (hot) {
      // HANGAR: a bar of light sweeps the bay, the apron lights run
      if (on('hangar')) {
        const x = 164 + ((t * 50) % 96) - 8;
        ctx.save(); ctx.beginPath(); ctx.rect(164, 208, 84, 36); ctx.clip();
        ctx.fillStyle = 'rgba(170,210,255,0.18)'; ctx.fillRect(x, 208, 8, 36);
        ctx.fillStyle = 'rgba(170,210,255,0.10)'; ctx.fillRect(x - 6, 208, 20, 36);
        ctx.restore();
        const run = Math.floor(t * 10) % 12;
        for (let i = 0; i < 12; i++) if (i === run || i === (run + 11) % 12) {
          R(150 + i * 10, 248, 4, 1, '#fff2c0'); _lglow(ctx, 152 + i * 10, 248, 6, '#ffcf6a', 0.6);
        }
      }
      // BARRACKS: the windows come on one by one
      if (on('barracks')) {
        const n = Math.min(BARRACK_WINDOWS.length, Math.floor(t * 14));
        for (let i = 0; i < n; i++) {
          const [x, y] = BARRACK_WINDOWS[i];
          R(x, y, 2, 2, '#c8f4ff'); _lglow(ctx, x + 1, y + 1, 4, '#9fe4ff', 0.35);
        }
      }
      // MESS: the dome breathes warm light, steam over the tables
      if (on('mess')) {
        _lglow(ctx, 418, 216, 44, '#ffb050', 0.16 + 0.1 * Math.sin(t * 3));
        for (let i = 0; i < 5; i++) {
          const ph = ((t * 0.7 + i * 0.2) % 1), x = 400 + i * 8 + Math.sin(t * 2 + i) * 1.5, y = 217 - ph * 16;
          ctx.fillStyle = `rgba(230,236,245,${0.35 * (1 - ph)})`;
          ctx.beginPath(); ctx.arc(x, y, 1 + ph * 2.2, 0, Math.PI * 2); ctx.fill();
        }
      }
      // WANTED: the posters lift in the draught, the beacon turns
      if (on('wanted')) {
        for (let j = 0; j < 3; j++) {
          const lift = Math.max(0, Math.sin(t * 5 + j * 1.3)) * 2;
          ctx.fillStyle = '#f0e2c4';
          ctx.beginPath(); ctx.moveTo(472 + j * 8, 280); ctx.lineTo(478 + j * 8, 280); ctx.lineTo(478 + j * 8 + lift * 0.6, 280 - lift); ctx.closePath(); ctx.fill();
        }
        const b = 0.5 + 0.5 * Math.sin(t * 8);
        _lglow(ctx, 434, 240, 10 + b * 6, '#ff7c20', 0.35 + b * 0.4);
        _lglow(ctx, 434, 276, 12, '#ff7c20', 0.2 * b);
      }
      // THE GATE: the ring pulses violet, sparks on the scaffold
      if (on('gate')) {
        const ph = (t * 0.8) % 1;
        ctx.strokeStyle = `rgba(200,140,255,${0.6 * (1 - ph)})`; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(366, 96, 20 + ph * 14, 0, Math.PI * 2); ctx.stroke();
        _lglow(ctx, 366, 96, 34, '#a06bff', 0.2 + 0.15 * Math.sin(t * 4));
        const f = Math.floor(T * 14);
        for (let i = 0; i < 3; i++) {
          const a = Math.PI * (1.95 + _hash(f + i) * 0.25), r = 32 + _hash(f * 5 + i) * 6;
          R(366 + Math.cos(a) * r, 96 + Math.sin(a) * r + _hash(f + i * 3) * 20, 1, 1, '#e8c8ff');
        }
      }
      // THE HILL: the lanterns flare
      if (on('hill') && _town) {
        _town.lit.forEach(([x, y], i) => _lglow(ctx, x, y, 9 + 3 * Math.sin(t * 4 + i), '#ffaa4a', 0.45 + 0.25 * Math.sin(t * 4 + i)));
        _lglow(ctx, 606, 95, 22, '#ffb84a', 0.25 + 0.1 * Math.sin(t * 3));
      }
    }
    ctx.restore();
  }

  /* ── the labels, the hit test, the tooltip ─────────────── */
  /* THE SIGNS WITH THEIR BUILDINGS' ICONS (update392): a step larger, the icon of the header's keys between the number and the name */
  const _tidy = () => typeof UIKit !== 'undefined' && !!UIKit.SKIN?.on && !!UIKit.V57?.tidy && !!UIKit.lineIcon;
  const LABEL_FONT = (on) => _tidy() ? `${on ? 13 : 11}px Orbitron, monospace` : `${on ? 12 : 10}px Orbitron, monospace`;
  const _trimmed = () => typeof UITrim !== 'undefined' && UITrim.on();
  function _labelRect(ctx, b, on) {
    ctx.font = LABEL_FONT(on);
    const td = _tidy(), tr = td && _trimmed(), tw = (ctx.measureText?.(b.name)?.width ?? b.name.length * 7) + (tr ? 58 : td ? 46 : 30);      // a plate with points needs room for them
    let x = b.at[0] * 2, y = b.at[1] * 2;
    const a = _t3() ? IsoBase.labelAt(b.key) : paintedTown() ? labelAt(b.key) : null; if (a) { x = a.x; y = Math.max(76, a.y - 2); }   // over its picture (update336, update349)
    if (td) return { x: Math.round(Math.max(4, Math.min(PW * 2 - tw - 4, x - tw / 2))), y: y - 18, w: Math.round(tw), h: on ? 24 : 21 };
    return { x: Math.round(x - tw / 2), y: y - 16, w: Math.round(tw), h: on ? 22 : 18 };
  }
  const _in = (mx, my, r) => mx >= r.x && mx < r.x + r.w && my >= r.y && my < r.y + r.h;
  /* THE BASE IN 3D (update407, js/isobase.js): with the option on and its pictures here, the picture, the places' shapes, their labels, what moves there and
     the ship in the hangar are its own; the labels' plates, the tips, what is said, the crates earned are drawn here as before. */
  const _t3 = () => (typeof IsoBase !== 'undefined' && IsoBase.on() ? IsoBase : null);
  const bodyRect = (b) => _t3() ? IsoBase.rect(b.key) : paintedTown() && _layersOf(b.key).length
    ? spriteRect(b.key)
    : { x: b.body[0] * 2, y: b.body[1] * 2, w: b.body[2] * 2, h: b.body[3] * 2 };

  /** Which place is at (mx, my) — a label first, then the buildings. */
  function hitAt(ctx, mx, my) {
    // the lit label is drawn larger — it keeps the pointer it already has
    if (_hotKey && _in(mx, my, _labelRect(ctx, byKey(_hotKey), true))) return _hotKey;
    for (const b of BUILDINGS) if (!b.closed && _in(mx, my, _labelRect(ctx, b, false))) return b.key;
    if (_t3()) { const k = IsoBase.hitAt(mx, my); return k && !byKey(k).closed ? k : null; }      // by its shape, not by a box round it
    for (const k of HIT_ORDER) if (!byKey(k).closed && _in(mx, my, bodyRect(byKey(k)))) return k;
    return null;
  }

  let _hotKey = null, _hotSince = 0;
  let _tipKit = null;                                    // the building's tip this frame, in the v57 kit (update358)

  /**
   * The town, full screen. `o.info[key] = { status }` is the line under
   * the description in the tooltip. Returns the hot place and the click
   * zones: one per place (its label, and its body), arg = its tab.
   */
  /* ══ NIGHT AND DAY OVER THE BASE (update294, the lunar clock — Base.clock) ═════════════════════════════
   * The painting is made once, in daylight. NIGHT is laid over it, not painted into it: a MULTIPLY wash that
   * leaves the black sky alone and takes the ground, the buildings and the ridge down to the blue of earthshine
   * (white at the top of the gradient = no change), then the glow layer is laid on AGAIN, so every lamp, window
   * and beacon reads brighter in the dark. `n` 0 (noon) … 1 (night) — Base.nightLevel. */
  const NIGHT_WASH = { sky: 0.30, edge: 0.43, ground: [88, 100, 148], deep: [66, 76, 120], ridge: [176, 184, 214], relight: 0.8 };
  function nightWash(ctx, n, sky = NIGHT_WASH.sky, edge = NIGHT_WASH.edge) {
    if (!(n > 0)) return false;
    const k = Math.min(1, n), W = PW * 2, H = PH * 2;
    const c = (rgb) => `rgb(${rgb.map(v => Math.round(255 + (v - 255) * k)).join(',')})`;
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#ffffff'); g.addColorStop(sky, '#ffffff');
    g.addColorStop((sky + edge) / 2, c(NIGHT_WASH.ridge));
    g.addColorStop(edge, c(NIGHT_WASH.ground)); g.addColorStop(1, c(NIGHT_WASH.deep));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.restore();
    return true;
  }
  /** Where the Sun stands over the base: `k` 0 (sunrise, left) … 1 (sunset, right); an arc that stays clear of
   *  the ridges and climbs over the Gate's ring. Screen pixels. */
  function sunAt(k) {
    const q = Math.max(0, Math.min(1, k));
    return { x: 200 + q * 880, y: 230 - Math.sin(Math.PI * q) * 170 };
  }
  function _drawSun(ctx, k) {
    const { x, y } = sunAt(k);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y, 0, x, y, 74);
    g.addColorStop(0, 'rgba(255,244,214,0.55)'); g.addColorStop(0.18, 'rgba(255,226,170,0.22)'); g.addColorStop(1, 'rgba(255,210,150,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 74, y - 74, 148, 148);
    ctx.strokeStyle = 'rgba(255,240,210,0.28)'; ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) {                       // the hard four-point glint of an airless sky
      const a = i * Math.PI / 2 + Math.PI / 4, L = i % 2 ? 30 : 40;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); ctx.stroke();
    }
    ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  /* ── IN THE v57 KIT (update358, jj's GPT `v57_miasto_dymki`) ─────────────────────────────────────────────────
     A word over a building: the kit's steel bubble with the speaker's face in a frame on its left, her name and her
     place on the first line, the words in quotes under them, the tail down to the building. A building's tip: the
     same bubble over its label — what it is in white, its numbers in its own colour, its keeper's last word. */
  const _v57town = () => typeof UIKit !== 'undefined' && UIKit.V57 && UIKit.V57.town;
  function _wrapW(ctx, text, maxW, n) {
    const out = []; let cur = '';
    String(text ?? '').split(' ').forEach(w => { const t2 = cur ? cur + ' ' + w : w; if (cur && ctx.measureText(t2).width > maxW) { out.push(cur); cur = w; } else cur = t2; });
    if (cur) out.push(cur);
    return out.slice(0, n);
  }
  function _drawSayKit(ctx, s, b) {
    const a = Math.max(0, Math.min(1, s.a ?? 1));
    if (a <= 0) return null;
    const r = _labelRect(ctx, b, false), K = UIKit, ACC = '#ff9ad8';
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = '13px Share Tech Mono, monospace';
    const L = _wrapW(ctx, `\u201C${s.text}\u201D`, 330, 3);
    const FACE = 58, w = Math.max(...L.map(l => ctx.measureText(l).width), 200) + FACE + 40, h = Math.max(FACE + 18, 34 + L.length * 17);
    const bx = Math.round(Math.max(8, Math.min(PW * 2 - w - 8, r.x + r.w / 2 - w / 2 - 40))), by = r.y - h - 18;
    K.bubble(ctx, bx, by, w, h, { tail: 'down', tx: r.x + r.w / 2, accent: ACC });
    const kp = keeper(b.tab);
    const pc = (kp && typeof CrewArt !== 'undefined' && CrewArt.portraitCanvas) ? CrewArt.portraitCanvas(kp) : null;
    const fx = bx + 10, fy = by + Math.round((h - FACE) / 2);
    K.portraitFrame(ctx, fx + 3, fy + 3, FACE - 6, FACE - 6, { accent: ACC });
    if (pc) { ctx.imageSmoothingEnabled = (pc.width || 48) > 48; ctx.drawImage(pc, fx + 3, fy + 3, FACE - 6, FACE - 6); ctx.imageSmoothingEnabled = true; }
    const tx = fx + FACE + 10;
    ctx.textAlign = 'left';
    ctx.fillStyle = ACC; ctx.font = 'bold 13px Share Tech Mono, monospace';
    const who = s.who ?? 'MEI';
    ctx.fillText(who, tx, by + 22);
    ctx.fillStyle = '#e8d0e8'; ctx.font = '12px Share Tech Mono, monospace';
    ctx.fillText(s.place ?? '· Moon Dust Café', tx + ctx.measureText(who + ' ').width + 10, by + 22);
    ctx.fillStyle = '#f4f8ff'; ctx.font = '13px Share Tech Mono, monospace';
    L.forEach((l, i) => ctx.fillText(l, tx, by + 42 + i * 17));
    ctx.restore();
    return { x: bx, y: by, w, h, lines: L, kit: true };
  }
  /* THE BUILDING CARD (update360, jj's GPT `v57_miasto_dymki`: „BUILDING TOOLTIP card — name plate, one line, a stat
     row, a quote"). update361 (jj 17.12: „w home base jak dajemy na budynek to w info powinna być grafika postaci, nie
     budynku"): the box on the left holds the face of the one who keeps it (`keeper(tab)` — Marcus, Mei, Harold, the
     armourer…), his name and role under the building's name. No face to draw (tests): the building's icon. */
  const TIP_ICON = { hangar: 'cockpit', armoury: 'weapon', barracks: 'crew', mess: 'ration', supply: 'shelf',
                     works: 'cargo', wanted: 'padlock', gate: 'reactor', hill: 'pin' };
  const TIP_CARD = { picW: 92, picH: 92, pad: 12, w: 450 };
  function _drawTipPic(ctx, b, x, y, w, h) {
    const kp = keeper(b.tab);
    const pc = (kp && typeof CrewArt !== 'undefined' && CrewArt.portraitCanvas) ? CrewArt.portraitCanvas(kp) : null;
    if (!pc) { UIKit.icon(ctx, TIP_ICON[b.key] ?? 'pin', x + w / 2, y + h / 2, 40, b.col); return false; }
    ctx.save(); ctx.imageSmoothingEnabled = (pc.width || 48) > 48;
    ctx.drawImage(pc, x, y, w, h);
    ctx.restore();
    return true;
  }
  function _drawTipKit(ctx, b, r, status, quote) {
    const K = UIKit, C = TIP_CARD;
    ctx.save();
    ctx.font = '12px Share Tech Mono, monospace';
    const TX = C.pad + C.picW + 16, textW = C.w - TX - C.pad;
    const BL = _wrapW(ctx, b.blurb, textW, 2);
    const SL = status ? _wrapW(ctx, status, textW - 22, 2) : [];
    const QL = quote ? _wrapW(ctx, quote, textW, 2) : [];
    const textH = 34 + BL.length * 16 + (SL.length ? 6 + SL.length * 16 : 0) + (QL.length ? 6 + QL.length * 15 : 0) + 8;
    const TW = C.w, TH = Math.max(C.picH + 2 * C.pad, textH);
    const tx = Math.max(8, Math.min(PW * 2 - TW - 8, r.x + r.w / 2 - TW / 2));
    const ty = r.y - TH - 16 >= 58 ? r.y - TH - 16 : r.y + r.h + 18;
    const below = ty > r.y;
    K.bubble(ctx, tx, ty, TW, TH, { tail: below ? 'none' : 'down', tx: r.x + r.w / 2, accent: b.col });
    /* the picture */
    const px = tx + C.pad, py = ty + Math.round((TH - C.picH) / 2);
    K.card(ctx, px - 4, py - 4, C.picW + 8, C.picH + 8, { accent: b.col });
    ctx.fillStyle = 'rgba(6,10,18,0.96)'; ctx.fillRect(px, py, C.picW, C.picH);
    const pic = _drawTipPic(ctx, b, px, py, C.picW, C.picH);
    /* the name on its plate */
    const X = tx + TX;
    ctx.font = 'bold 14px Share Tech Mono, monospace';
    const label = `${b.n} \u00B7 ${b.name}`, nw = Math.min(textW, ctx.measureText(label).width + (_trimmed() ? 40 : 26));
    K.namePlate(ctx, X + nw / 2, ty + 10, nw, label, { col: b.col, size: 14, h: 22 });
    const kp = keeper(b.tab);
    if (kp) {                                                                            // update361: who keeps it
      ctx.font = 'bold 12px Share Tech Mono, monospace'; ctx.textAlign = 'left';
      const nm = String(kp.name ?? '').toUpperCase(), nx = X + nw + 12;
      ctx.fillStyle = '#f2f6fa'; ctx.fillText(nm, nx, ty + 25);
      const rx = nx + ctx.measureText(nm).width + 8;
      ctx.fillStyle = '#8a9ab0'; ctx.font = '11px Share Tech Mono, monospace';
      let role = `\u00B7 ${kp.role ?? ''}`;
      while (role.length > 3 && ctx.measureText(role).width > tx + TW - C.pad - rx) role = role.slice(0, -1);
      ctx.fillText(role, rx, ty + 25);
    }
    let y = ty + 50;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#eef4ff'; ctx.font = '12px Share Tech Mono, monospace';
    BL.forEach(l => { ctx.fillText(l, X, y); y += 16; });
    if (SL.length) {
      y += 6;
      K.icon(ctx, TIP_ICON[b.key] ?? 'pin', X + 8, y - 4, 16, b.col);
      ctx.fillStyle = b.col; ctx.font = '12px Share Tech Mono, monospace';
      SL.forEach(l => { ctx.fillText(l, X + 22, y); y += 16; });
    }
    if (QL.length) {
      y += 6;
      ctx.fillStyle = '#ff9ad8'; ctx.font = 'italic 12px Share Tech Mono, monospace';
      QL.forEach(l => { ctx.fillText(l, X, y); y += 15; });
    }
    ctx.restore();
    return { x: tx, y: ty, w: TW, h: TH, pic, card: true };
  }

  /* ── SOMEBODY SAYS SOMETHING OVER A BUILDING (update294): Mei, over the mess, when the base opens ── */
  function _drawSay(ctx, s) {
    const b = byKey(s.where ?? 'mess');
    if (!b || !s.text) return null;
    if (_v57town()) return _drawSayKit(ctx, s, b);                  // update358
    const a = Math.max(0, Math.min(1, s.a ?? 1));
    if (a <= 0) return null;
    const r = _labelRect(ctx, b, false);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = '11px Share Tech Mono, monospace';
    const words = `\u201C${s.text}\u201D`.split(' '), lines = [], MAXW = 340;
    let cur = '';
    words.forEach(w => { const t2 = cur ? cur + ' ' + w : w; if (cur && ctx.measureText(t2).width > MAXW) { lines.push(cur); cur = w; } else cur = t2; });
    if (cur) lines.push(cur);
    const L = lines.slice(0, 3), w = Math.max(...L.map(l => ctx.measureText(l).width), 160) + 24, h = 26 + L.length * 15;
    const bx = Math.round(Math.max(8, Math.min(PW * 2 - w - 8, r.x + r.w / 2 - w / 2 - 40))), by = r.y - h - 12;
    ctx.fillStyle = 'rgba(16,8,20,0.94)';
    ctx.beginPath(); ctx.roundRect(bx, by, w, h, 6); ctx.fill();
    ctx.strokeStyle = '#ff9ad8'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(bx + 0.5, by + 0.5, w - 1, h - 1, 6); ctx.stroke();
    const tx = Math.max(bx + 14, Math.min(bx + w - 14, r.x + r.w / 2));           // the tail, down to the label
    ctx.fillStyle = 'rgba(16,8,20,0.94)';
    ctx.beginPath(); ctx.moveTo(tx - 7, by + h - 1); ctx.lineTo(tx + 7, by + h - 1); ctx.lineTo(tx, by + h + 9); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ff9ad8';
    ctx.beginPath(); ctx.moveTo(tx - 7, by + h); ctx.lineTo(tx, by + h + 9); ctx.lineTo(tx + 7, by + h); ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ff9ad8'; ctx.font = 'bold 10px Share Tech Mono, monospace';
    ctx.fillText(s.who ?? 'MEI', bx + 12, by + 16);
    ctx.fillStyle = '#9a80b0'; ctx.font = '10px Share Tech Mono, monospace';
    ctx.fillText(s.place ?? '· Moon Dust Café', bx + 12 + ctx.measureText((s.who ?? 'MEI') + ' ').width + 4, by + 16);
    ctx.fillStyle = '#ffe8f4'; ctx.font = '11px Share Tech Mono, monospace';
    L.forEach((l, i) => ctx.fillText(l, bx + 12, by + 32 + i * 15));
    ctx.restore();
    return { x: bx, y: by, w, h, lines: L };
  }

  /* NOX (update295 — the book's black cat of the Moon Dust Café): sits in front of the dome, the tail going, a
     blink now and then; at night only the eyes give it away. Pixels of 2, like the rest of the town. */
  /* update303 (jj 5.12: „kot w głównej bazie czarny nie ma hełmu i jest za duży na tle tej bazy"): smaller — pixels of
     1.5 — and in a glass bubble helmet with a collar, like every cat that goes outside on the Moon. */
  const NOX = { x: 802, y: 480, S: 1.5, BLINK: 4.2, HELMET: true };
  function _drawNox(ctx, T = 0, n = 0, at = null) {
    const { x, y } = at ?? NOX, S = NOX.S;
    const R = (px, py, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + px * S), Math.round(y + py * S), w * S, h * S); };
    const fur = '#0b0c10', rim = n > 0.5 ? '#1a1c24' : '#34303a';
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x - 2 * S, y + 9 * S, 11 * S, S);        // her shadow
    // the tail, round the front paws and up, its tip swinging
    const sw = Math.sin(T * 1.7) * 1.2, tip = Math.round(sw);
    R(5, 8, 3, 1, fur); R(7, 7, 1, 1, fur); R(8 + (tip > 0 ? 1 : 0), 6, 1, 1, fur); R(8 + tip, 5, 1, 1, fur);
    // body: sitting, wider at the haunch
    R(1, 4, 4, 2, fur); R(0, 6, 6, 3, fur); R(0, 4, 1, 2, fur);
    R(0, 8, 1, 1, rim); R(5, 6, 1, 2, rim);                                                   // the café light on her edge
    // head and ears
    R(0, 1, 4, 3, fur); R(0, 0, 1, 1, fur); R(3, 0, 1, 1, fur); R(1, 1, 2, 1, fur);
    R(3, 1, 1, 1, rim);
    // the eyes: amber by day, green and glowing at night; shut for a moment every few seconds
    const blink = (T % NOX.BLINK) < 0.14;
    if (!blink) {
      const eye = n > 0.3 ? '#9cff6a' : '#d8b040';
      if (n > 0.3) { ctx.globalAlpha = 0.3 * n; R(0, 1.5, 1.5, 1.5, eye); R(2, 1.5, 1.5, 1.5, eye); ctx.globalAlpha = 1; }
      R(0.5, 2, 0.5, 0.5, eye); R(2.5, 2, 0.5, 0.5, eye);
    }
    if (NOX.HELMET && typeof ctx.arc === 'function') {
      /* the bubble: glass round the head, a steel collar on the shoulders, one glint */
      const hx = x + 1.8 * S, hy = y + 1.9 * S, hr = 3.4 * S;
      ctx.fillStyle = 'rgba(170,215,255,0.16)';
      ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(205,235,255,0.75)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.arc(hx, hy, hr - 1.2, Math.PI * 1.15, Math.PI * 1.45); ctx.stroke();
      R(-0.6, 4.6, 5.2, 0.9, '#7d8796'); R(-0.6, 4.6, 5.2, 0.35, '#b8c2cf');
    }
    ctx.restore();
  }

  /* ══ THE CRANE OVER SUPPLY'S APRON (update351, jj 16.12: „Dźwig magnetyczny do kontenerów — on tam będzie miał
     animacje; kontenery używamy te, co mamy już w grze do lootowania") ══════════════════════════════════════════════
     GPT's gantry (tools/v56/cut_crane.py) straddles SUPPLY's door, its legs on the pillars; the loot crates of the four
     houses stand under it in STACKS, two high at most. The trolley runs along the beam to a stack, the magnet comes
     down on two cables, takes the top crate, lifts it clear of the others, carries it to another stack and lets it go.
     In the painting's 1920 units; `crane()` gives the state (the tests read it), `craneStep(dt)` moves it. */
  /* update365 (jj 17.12: „dźwig — jego nogi miały się poruszać na torach; trochę mniejszy, uchwyt jak jest; kontenery
     większe; animacja, jak najedziemy na supply”): the gantry three quarters of its size, and the WHOLE of it runs on the
     apron's rails — its legs go with it, between `gantry`'s ends; the trolley on its beam takes the rest of the way. The
     magnet as it was. The containers 90 × 46, one high on four spots (three of them, one spot free). It works while the
     pointer is on SUPPLY and stands still otherwise. */
  const CRANE = {
    x: 62, y: 853, w: 287, h: 149, k: 0.75,               // x: where the stacks are counted from; y, w, h: the gantry (its legs on the ground at 1002)
    trolley: { w: 47, h: 31, under: 30 },                 // the trolley, its pads' underside under the gantry's top
    magnet: { w: 110, h: 22, rods: [49, 60], face: 16 },  // the magnet: its two rods, the face a crate sticks to (as before)
    box: { w: 90, h: 46 }, ground: 1000,                  // a container on the apron (update365: 90×46, was 78×44); the apron under the stacks
    stacks: [48, 148, 248, 348],                          // the spots' middles, from x
    gantry: [163, 337],                                   // where the gantry's middle can run on its rails (its legs within x 20–480)
    high: 1,                                              // containers to a spot
    speed: { run: 70, hoist: 46 }, hold: 0.5, rest: 1.6,  // painting units a second; the pauses
  };
  const CRATE_HOUSES = ['terra', 'pegasus', 'phoenix', 'aquarius'];
  let _crane = null;
  function _craneInit() {
    _crane = { stacks: [['terra'], ['phoenix'], [], ['aquarius']], x: CRANE.stacks[1], y: 0, carry: null,
               phase: 'rest', t: 0.8, from: 0, to: 0, seed: 7, moves: 0 };
    return _crane;
  }
  const _craneTopY = () => CRANE.y + CRANE.trolley.under + 2;                 // the magnet right under the trolley
  /** The magnet's top over a stack of `n` crates, to take the top one (`take`) or to set one on it. */
  const _craneDownY = (n, take) => CRANE.ground - CRANE.box.h * (take ? n : n + 1) - CRANE.magnet.face;
  function craneStep(dt) {
    const c = _crane ?? _craneInit(), S = CRANE.speed;
    let left = Math.max(0, Math.min(1, dt));
    const go = (key, target, v) => {                       // move c[key] toward target; true when there
      const d = target - c[key], step = v * left;
      if (Math.abs(d) <= step) { left -= Math.abs(d) / v; c[key] = target; return true; }
      c[key] += Math.sign(d) * step; left = 0; return false;
    };
    for (let guard = 0; guard < 8 && left > 0; guard++) {
      if (c.phase === 'rest' || c.phase === 'grab' || c.phase === 'drop') {
        const used = Math.min(left, c.t); c.t -= used; left -= used;
        if (c.t > 1e-9) break;
        if (c.phase === 'rest') {
          /* the next move: a crate off a stack that has one, onto another with room */
          c.seed = (c.seed * 1103515245 + 12345) & 0x7fffffff;
          const full = c.stacks.map((st, i) => i).filter(i => c.stacks[i].length > 0);
          c.from = full[c.seed % full.length];
          const room = c.stacks.map((st, i) => i).filter(i => i !== c.from && c.stacks[i].length < CRANE.high);
          c.to = room[(c.seed >> 8) % room.length];
          c.phase = 'toFrom';
        } else if (c.phase === 'grab') { c.carry = c.stacks[c.from].pop(); c.phase = 'liftFrom'; }
        else { c.stacks[c.to].push(c.carry); c.carry = null; c.moves++; c.phase = 'liftTo'; }
        continue;
      }
      if (c.phase === 'toFrom') { if (go('x', CRANE.stacks[c.from], S.run)) c.phase = 'downFrom'; }
      else if (c.phase === 'downFrom') { if (go('y', _craneDownY(c.stacks[c.from].length, true) - _craneTopY(), S.hoist)) { c.phase = 'grab'; c.t = CRANE.hold; } }
      else if (c.phase === 'liftFrom') { if (go('y', 0, S.hoist)) c.phase = 'toTo'; }
      else if (c.phase === 'toTo') { if (go('x', CRANE.stacks[c.to], S.run)) c.phase = 'downTo'; }
      else if (c.phase === 'downTo') { if (go('y', _craneDownY(c.stacks[c.to].length, false) - _craneTopY(), S.hoist)) { c.phase = 'drop'; c.t = CRANE.hold; } }
      else if (c.phase === 'liftTo') { if (go('y', 0, S.hoist)) { c.phase = 'rest'; c.t = CRANE.rest; } }
      else { c.phase = 'rest'; c.t = CRANE.rest; }
    }
    return c;
  }
  let _craneT = null, _gantryX = null;
  /** Where the gantry's middle stands for the trolley over `mx` (painting units): as near as its rails let it. */
  const gantryAt = (mx) => Math.max(CRANE.gantry[0], Math.min(CRANE.gantry[1], mx));
  function _drawCrane(ctx, T, hot = null) {
    const g = _houseImg('town55_crane'), tr = _houseImg('town55_crane_trolley'), mg = _houseImg('town55_crane_magnet');
    if (!g || !tr || !mg) return;
    const dt = _craneT == null ? 0 : Math.max(0, Math.min(0.25, T - _craneT)); _craneT = T;
    const c = craneStep(hot === 'supply' ? dt : 0), K = V55.K, C = CRANE, X = (v) => v * K;
    const crate = (house, mx, y) => {
      const im = _artImg(`crate_${house}_sealed`);
      if (im) ctx.drawImage(im, X(mx - C.box.w / 2), X(y), X(C.box.w), X(C.box.h));
    };
    const mx = C.x + c.x, my = _craneTopY() + c.y, gx = gantryAt(mx) - C.w / 2;
    c.stacks.forEach((st, i) => st.forEach((house, lv) => crate(house, C.x + C.stacks[i], C.ground - C.box.h * (lv + 1))));
    ctx.drawImage(g, X(gx), X(C.y), X(C.w), X(C.h));            // the gantry where its rails have taken it
    _gantryX = gx;
    ctx.strokeStyle = '#1c222c'; ctx.lineWidth = Math.max(1, X(1.6));
    ctx.beginPath();
    C.magnet.rods.forEach(r => { const rx = X(mx - C.magnet.w / 2 + r); ctx.moveTo(rx, X(C.y + C.trolley.under - 2)); ctx.lineTo(rx, X(my + 2)); });
    ctx.stroke();
    if (c.carry) crate(c.carry, mx, my + C.magnet.face);
    ctx.drawImage(mg, X(mx - C.magnet.w / 2), X(my), X(C.magnet.w), X(C.magnet.h));
    if (c.carry) {                                           // the magnet on: a glow along its face
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,170,60,0.35)';
      ctx.fillRect(X(mx - C.box.w / 2), X(my + C.magnet.face - 1.5), X(C.box.w), X(2.5)); ctx.restore();
    }
    ctx.drawImage(tr, X(mx - C.trolley.w / 2), X(C.y), X(C.trolley.w), X(C.trolley.h));
  }

  /* THE CRATES EARNED, ON THE APRON (update352): a row along the front of the apron, from the crane's right towards the
     wanted board — each in the colours of the house it was taken from, the act's bigger, all of them glowing until
     opened. Click one: BaseScreen opens it. Painting units; `_crateRects` gives where each stands. */
  /* update365 (jj: „skrzynie, które zdobywamy, większe i odróżnione od tych z animacji”): 120 × 68 and 150 × 84, a bobbing
     arrow over each and a beacon on its lid — the crane's are plain cargo */
  /* update394 (jj 27.12, an arrow on his picture): the first one stood at the hangar's corner, by the crane's cargo — it stands in
     front of the hangar's doors now, a little nearer the rails; five or six of them start further left, so the row ends before the hill */
  const YARD = { x: 700, right: 1530, step: 180, ground: 1036, box: { w: 144, h: 84 }, big: { w: 176, h: 103 }, max: 6 };   // update366: the HD art has a margin — bigger still
  const YARD3 = { x: 735, y: 1062, step: 86, up: -21 };
  function _crateRects(list) {
    const row = (list ?? []).slice(0, YARD.max), x0 = Math.min(YARD.x, YARD.right - row.length * YARD.step);
    if (_t3()) return row.map((c, i) => { const k = c.tier === 'act' ? 0.92 : 0.76, w = YARD.box.w * k, h = YARD.box.h * k; return { c, x: YARD3.x + i * YARD3.step - w / 2, y: YARD3.y + i * YARD3.up - h, w, h }; });      // along the hangar's front
    return row.map((c, i) => {
      const B = c.tier === 'act' ? YARD.big : YARD.box;
      return { c, x: x0 + i * YARD.step + (YARD.step - B.w) / 2, y: YARD.ground - B.h, w: B.w, h: B.h };
    });
  }
  function _drawYardCrates(ctx, list, T, mx, my) {
    const K = V55.K, out = [];
    _crateRects(list).forEach(r => {
      const im = _artImg(r.c.tier === 'act' ? 'crate_hd_act_sealed' : `crate_hd_${r.c.house}_sealed`) ?? _artImg(`crate_${r.c.house}_sealed`) ?? _artImg('crate_terra_sealed');   // update366: the earned ones in HD
      const sx = r.x * K, sy = r.y * K, sw = r.w * K, sh = r.h * K;
      const hot = mx >= sx && mx <= sx + sw && my >= sy && my <= sy + sh;
      const pulse = 0.5 + 0.5 * Math.sin(T * 3 + r.x * 0.05), gold = r.c.tier === 'act';
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient ? ctx.createRadialGradient(sx + sw / 2, sy + sh / 2, 2, sx + sw / 2, sy + sh / 2, sw * 0.8) : null;
      if (g) { g.addColorStop(0, gold ? `rgba(255,200,90,${0.35 + 0.25 * pulse})` : `rgba(120,220,255,${0.22 + 0.2 * pulse})`); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.fillRect(sx - sw * 0.4, sy - sh * 0.8, sw * 1.8, sh * 2.4); }
      ctx.restore();
      if (im) ctx.drawImage(im, sx, sy, sw, sh);
      {                                                     // its beacon, and an arrow bobbing over it: yours to open
        const col = gold ? '#ffd27a' : '#7fe0ff', b = Math.sin(T * 4 + r.x * 0.03) * 3, ax = sx + sw / 2, ay = sy - 12 + b;
        ctx.save();
        ctx.fillStyle = `rgba(${gold ? '255,210,122' : '127,224,255'},${(0.5 + 0.5 * pulse).toFixed(2)})`;
        ctx.beginPath(); ctx.arc(ax, sy + 3, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = col; ctx.strokeStyle = 'rgba(4,8,16,0.9)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(ax - 8, ay - 8); ctx.lineTo(ax + 8, ay - 8); ctx.lineTo(ax, ay + 2); ctx.closePath(); ctx.stroke(); ctx.fill();
        ctx.restore();
      }
      if (hot) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.3; if (im) ctx.drawImage(im, sx, sy, sw, sh); ctx.restore();
        const t = `${gold ? 'ACT CRATE' : 'CHAPTER CRATE'} · CLICK TO OPEN`;
        ctx.font = 'bold 10px Share Tech Mono, monospace'; const w = (ctx.measureText?.(t)?.width ?? t.length * 6) + 12;
        const lx = Math.max(4, Math.min(1276 - w, sx + sw / 2 - w / 2));
        ctx.fillStyle = 'rgba(4,8,16,0.85)'; ctx.fillRect(lx, sy - 40, w, 17);
        ctx.fillStyle = gold ? '#ffd27a' : '#7fe0ff'; ctx.textAlign = 'center'; ctx.fillText(t, lx + w / 2, sy - 28); ctx.textAlign = 'left';
      }
      out.push({ x: sx, y: sy, w: sw, h: sh, id: r.c.id, hot });
    });
    return out;
  }

  /** The v55 town: the backdrop, the Sun, the layers in their order, the night; the building under the pointer lit. */
  /** The ship we fly, parked in the hangar (her hull with its roof on, cold engines), and a thin air shield across the
   *  open fronts of the hangar and the store — a cyan film, slow bands moving over it, its edge lit. Returns what it drew. */
  const BAY_SHIELD = { CUT: 0.16, LINE: 1 };   // the air shield over the hangar and SUPPLY: its cut top corners, its line (update369)
  function _drawBays(ctx, T, ship) {
    const K = V55.K, B = V55.bays, px = (a) => ({ x: a[0] * K, y: a[1] * K, w: a[2] * K, h: a[3] * K });
    const out = { ship: null, shields: [] };
    if (ship && typeof Renderer !== 'undefined' && Renderer.drawShipThumb) {
      const S = px(B.hangar.ship);
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,0.35)';                    // her shadow on the floor
      ctx.beginPath(); ctx.ellipse?.(S.x + S.w / 2, S.y + S.h - 4, S.w * 0.36, 6, 0, 0, Math.PI * 2); ctx.fill();
      try { Renderer.drawShipThumb(ctx, ship, S.x, S.y, S.w, S.h - 8, { roof: 1, engines: false, noFrame: true }); } catch (e) { /* no layout: the bay stays empty */ }
      ctx.restore();
      out.ship = { ...S, key: ship };
    }
    ['hangar', 'supply'].forEach(k => {
      const r = px(B[k].open);
      /* update369 (jj 18.12: „osłony budynków mają grubą ramkę i na rogach kwadraciki — dobrze by było, jakby na górze były ścięte
         jak budynki na rogach górnych”): its top corners cut like the door's, a thin line, no emitters */
      const c = Math.round(Math.min(r.w, r.h) * BAY_SHIELD.CUT);
      const shape = () => {
        ctx.beginPath(); ctx.moveTo(r.x + c, r.y); ctx.lineTo(r.x + r.w - c, r.y); ctx.lineTo(r.x + r.w, r.y + c);
        ctx.lineTo(r.x + r.w, r.y + r.h); ctx.lineTo(r.x, r.y + r.h); ctx.lineTo(r.x, r.y + c); ctx.closePath();
      };
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient ? ctx.createLinearGradient(0, r.y, 0, r.y + r.h) : null;
      if (g) { g.addColorStop(0, 'rgba(90,190,255,0.13)'); g.addColorStop(1, 'rgba(90,190,255,0.04)'); ctx.fillStyle = g; }
      else ctx.fillStyle = 'rgba(90,190,255,0.08)';
      shape(); ctx.fill();
      shape(); ctx.clip();
      for (let i = 0; i < 3; i++) {                          // slow bands drifting across
        const bx = r.x + ((T * 22 + i * r.w / 3) % (r.w + 40)) - 20;
        ctx.fillStyle = 'rgba(140,220,255,0.06)'; ctx.fillRect(bx, r.y, 18, r.h);
      }
      ctx.restore();
      ctx.save();
      const p = 0.5 + 0.5 * Math.sin(T * 2.4 + (k === 'supply' ? 1.3 : 0));
      ctx.strokeStyle = `rgba(130,215,255,${0.22 + 0.16 * p})`; ctx.lineWidth = BAY_SHIELD.LINE;
      shape(); ctx.stroke();
      ctx.restore();
      out.shields.push({ ...r, key: k });
    });
    _bays = out;
    return out;
  }
  let _bays = null;
  function _drawPaintedTown(ctx, art, hot, t, n, sun, T = 0, ship = null) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(art, 0, 0, PW * 2, PH * 2);
    if (sun != null) _drawSun(ctx, sun);
    const K = V55.K;
    V55.layers.forEach(L => { const im = _houseImg('town55_' + L.art); if (im) ctx.drawImage(im, L.x * K, L.y * K, L.w * K, L.h * K); });
    _drawBays(ctx, T, ship);                                 // update361: our ship in the hangar, the air shields
    _drawCrane(ctx, T, hot);                                 // update351: over SUPPLY's apron; update365: it works while SUPPLY is hot
    nightWash(ctx, n * PAINT_NIGHT);
    if (hot) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.16 + 0.08 * Math.sin(t * 4);
      _layersOf(hot).forEach(L => { const im = _houseImg('town55_' + L.art); if (im) ctx.drawImage(im, L.x * K, L.y * K, L.w * K, L.h * K); });
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }
  const PAINT_NIGHT = 0.5;                                   // the painting is a night already: half the wash

  function draw(ctx, o = {}) {
    const T = o.T ?? 0, mx = o.mx ?? -1, my = o.my ?? -1;
    const K0 = V55.K, onCrate = (!!_t3() || !!paintedTown()) && _crateRects(o.crates).some(r => mx >= r.x * K0 && mx <= (r.x + r.w) * K0 && my >= r.y * K0 && my <= (r.y + r.h) * K0);
    const hot = onCrate ? null : hitAt(ctx, mx, my);                  // a crate over a roof is the crate (update352)
    if (hot !== _hotKey) { _hotKey = hot; _hotSince = T; }
    const t = T - _hotSince;
    const t3 = _t3(), art = t3 ? null : paintedTown();
    const p = art || t3 ? null : town();
    const n = Math.max(0, Math.min(1, o.night ?? 0));
    if (t3) t3.town(ctx, { bg: _artImg('bg_town'), T, t, night: n, sun: o.sun ?? null, hot, col: hot ? byKey(hot).col : null, ship: o.ship ?? null, graves: o.graves ?? 0 });      // update407
    else if (art) _drawPaintedTown(ctx, art, hot, t, n, o.sun, T, o.ship ?? null);
    else if (p) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(p.img, 0, 0, PW * 2, PH * 2);
      nightWash(ctx, n);                                   // night over the ground (update294)
      if (o.sun != null) _drawSun(ctx, o.sun);             // the Sun on its arc, by day (update294)
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(p.glow, 0, 0);
      if (n > 0) { ctx.globalAlpha = NIGHT_WASH.relight * n; ctx.drawImage(p.glow, 0, 0); ctx.globalAlpha = 1; }   // the lights, brighter in the dark
      ctx.restore();
    } else {
      ctx.fillStyle = '#0a0e1a'; ctx.fillRect(0, 0, PW * 2, PH * 2);
    }
    const crateZones = art || t3 ? _drawYardCrates(ctx, o.crates, T, mx, my) : [];      // update352: the crates earned
    if (!art && !t3) _live(ctx, hot, t, T);                         // the generated town's moving parts — not on the painting
    if (!t3) _drawNox(ctx, T, n, art ? { x: V55.nox.x * V55.K, y: V55.nox.y * V55.K } : null);   // update295; by the painted mess (update336, update349)

    // a soft outline round the hot place, so the click target reads
    const zones = [];
    BUILDINGS.forEach(b => {
      const on = b.key === hot;
      const r = _labelRect(ctx, b, on);
      if (b.closed) {                       // a building with no door: grey, no number, no zone
        ctx.fillStyle = 'rgba(5,8,14,.55)'; ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = '#3a4252'; ctx.lineWidth = 1; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
        ctx.textAlign = 'center'; ctx.fillStyle = '#5a6478'; ctx.font = LABEL_FONT(false);
        ctx.fillText(b.name, r.x + r.w / 2 + 5, r.y + r.h - 5);
        return;
      }
      if (_tidy()) {
        const TRm = _trimmed(), in0 = TRm ? 6 : 0;
        if (TRm) UITrim.plate(ctx, r.x, r.y, r.w, r.h, { accent: b.col });
        else {
          ctx.fillStyle = on ? 'rgba(5,8,14,.94)' : 'rgba(5,8,14,.78)'; ctx.fillRect(r.x, r.y, r.w, r.h);
          ctx.fillStyle = b.col; ctx.fillRect(r.x, r.y, 2, r.h);
          ctx.strokeStyle = b.col + (on ? 'ff' : '88'); ctx.lineWidth = 1; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
        }
        const ic = TRm ? UITrim.ink(b.col) : b.col, base = r.y + r.h / 2 + (on ? 4.6 : 4);
        ctx.textAlign = 'left'; ctx.font = `${on ? 10 : 9}px Share Tech Mono, monospace`; ctx.fillStyle = b.col + 'cc'; ctx.fillText(String(b.n), r.x + 9 + in0, base - 0.5);
        UIKit.lineIcon(ctx, 'b_' + b.key, r.x + 25 + in0, r.y + r.h / 2 + 0.5, on ? 15 : 13, ic);
        ctx.fillStyle = ic; ctx.font = LABEL_FONT(on); ctx.fillText(b.name, r.x + 36 + in0, base);
        zones.push({ ...r, key: b.key, tab: b.tab });
        return;
      }
      ctx.fillStyle = on ? 'rgba(5,8,14,.94)' : 'rgba(5,8,14,.7)';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.fillStyle = b.col; ctx.fillRect(r.x, r.y, 2, r.h);
      ctx.strokeStyle = b.col + (on ? 'ff' : '66'); ctx.lineWidth = 1;
      ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      ctx.textAlign = 'left';
      ctx.fillStyle = b.col + 'aa'; ctx.font = `${on ? 11 : 9}px Share Tech Mono, monospace`;
      ctx.fillText(String(b.n), r.x + 7, r.y + r.h - (on ? 6 : 5));
      ctx.textAlign = 'center';
      ctx.fillStyle = b.col; ctx.font = LABEL_FONT(on);
      ctx.fillText(b.name, r.x + r.w / 2 + 5, r.y + r.h - (on ? 6 : 5));
      zones.push({ ...r, key: b.key, tab: b.tab });
    });
    if (t3) t3.zones().forEach(z => { const b = byKey(z.key); if (!b.closed) zones.push({ ...z, tab: b.tab }); });
    else HIT_ORDER.forEach(k => { const b = byKey(k); if (!b.closed) zones.push({ ...bodyRect(b), key: k, tab: b.tab }); });

    _tipKit = null;
    if (hot && _v57town()) {
      const b = byKey(hot);
      _tipKit = _drawTipKit(ctx, b, _labelRect(ctx, b, true), o.info?.[hot]?.status || '', o.info?.[hot]?.quote || '');   // update358
    } else if (hot) {
      const b = byKey(hot), r = _labelRect(ctx, b, true);
      const status = o.info?.[hot]?.status || '';
      /* A QUOTE UNDER THE STATUS (update294): what Mei last said, on the mess's tip — two lines at most. */
      const quote = o.info?.[hot]?.quote || '';
      ctx.font = '10px Share Tech Mono, monospace';
      const qLines = [];
      if (quote) { let cur = ''; quote.split(' ').forEach(w => { const t2 = cur ? cur + ' ' + w : w; if (cur && ctx.measureText(t2).width > 316) { qLines.push(cur); cur = w; } else cur = t2; }); if (cur) qLines.push(cur); }
      const QL = qLines.slice(0, 2);
      const TW = 340, TH = (status ? 46 : 30) + QL.length * 14;
      const tx = Math.max(8, Math.min(PW * 2 - TW - 8, r.x + r.w / 2 - TW / 2));
      // over the label, so the place itself (and what it is doing) stays in sight;
      // under it only where the title band would be in the way
      const ty = r.y - TH - 6 >= 58 ? r.y - TH - 6 : r.y + r.h + 6;
      ctx.fillStyle = 'rgba(5,8,14,.94)'; ctx.fillRect(tx, ty, TW, TH);
      ctx.strokeStyle = b.col; ctx.lineWidth = 1; ctx.strokeRect(tx + 0.5, ty + 0.5, TW - 1, TH - 1);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#e8f4ff'; ctx.font = '11px Share Tech Mono, monospace';
      ctx.fillText(b.blurb, tx + TW / 2, ty + 18);
      if (status) { ctx.fillStyle = b.col; ctx.font = '10px Share Tech Mono, monospace'; ctx.fillText(status, tx + TW / 2, ty + 36); }
      if (QL.length) { ctx.fillStyle = '#ff9ad8'; ctx.font = '10px Share Tech Mono, monospace'; QL.forEach((l, i) => ctx.fillText(l, tx + TW / 2, ty + (status ? 50 : 34) + i * 14)); }
    }
    /* Mei's bubble — only while nothing is under the pointer, so it never sits on a tip (update294). */
    const said = (!hot && o.say) ? _drawSay(ctx, o.say) : null;
    ctx.textAlign = 'left';
    return { hot, zones, said, crateZones };
  }

  /* ── THE HILL ──────────────────────────────────────────── */
  /* The terraces, back to front: row 0 is the nearest and lowest. Pure
     geometry — the painting and `hillSlots` read the same numbers. */
  const ROWS = 11;
  const _T = (() => {
    const T = []; let base = 362;
    for (let t = 0; t < ROWS; t++) {
      const s = 1 - t * 0.05, wallH = 14 * s, topD = 22 * s;
      T.push({ t, s, wallH, topD, y: base, x0: -12 + t * 17, x1: 474 - t * 3 });
      base -= wallH + topD * 0.62;
    }
    return T;
  })();
  const _curve = (L, x) => -Math.sin(Math.max(0, Math.min(1, (x - L.x0) / (L.x1 - L.x0))) * Math.PI) * 7 * L.s;
  const _stairX = (i) => 186 + i * 13;

  /* OUR PLOT grows with the dead: two terraces in the middle while there
     are few, four and wider, then most of the hill. */
  const PLOTS = [
    { rows: [2, 3],                   f: [0.29, 0.63] },
    { rows: [2, 3, 1, 4],             f: [0.20, 0.72] },
    { rows: [2, 3, 1, 4, 0, 5, 6, 7], f: [0.08, 0.86] },
  ];
  const SLOT_STEP = 17;                // painting units between two markers

  /** The painted hill's terrace `row` (0 the ground at its foot), in screen pixels: its front edge's y, its two ends, its stair. */
  function paintedRow(row) {
    const R = HILL55[Math.max(0, Math.min(HILL55.length - 1, row))], K = V55.K;
    return { y: R.y * K, x0: R.x0 * K + 14, x1: R.x1 * K - 14, stair: [R.stair[0] * K - 10, R.stair[1] * K + 10] };
  }
  const GRAVE_DEPTH = 12;              // the depth of a terrace's floor the stones stand on, in screen pixels
  const _hill3 = () => (typeof IsoBase !== 'undefined' && IsoBase.hillHas?.() ? IsoBase : null), ROOM3 = [24, 70];      // in 3D (update412): the places are the model's
  function _plotSlots(tier) {
    const B3 = _hill3(); if (B3) return B3.hillSlots(ROOM3[tier] ?? B3.hillRoom());
    const P = PLOTS[tier], out = [];
    if (paintedHill()) {
      /* AS A CHURCHYARD GROWS (update387, jj 26.12: „nagrobki za duże i źle porozmieszczane obok siebie, powinny być
         bardziej naturalnie"): not a rank along the edge — each stone somewhere on the depth of its terrace, a little
         nearer to or farther from the next, a wider gap now and then between families; the ones farther back a touch
         smaller. The dice are the terrace's own number, so a stone never moves. The first ones lie by the stair. */
      P.rows.forEach(row => {
        const L = paintedRow(row), [s0, s1] = L.stair, F = tier === 2 ? [0.03, 0.95] : P.f, a = L.x0 + (L.x1 - L.x0) * F[0] + 10, b = L.x0 + (L.x1 - L.x0) * F[1] - 10;
        let seed = 9301 + row * 7919;
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const line = [];
        let deep = rnd() < 0.5;
        for (let x = a + rnd() * 10; x < b; ) {
          const d = deep ? 0.55 + 0.45 * rnd() : 0.35 * rnd();                    // by turns farther back and nearer
          if (x < s0 - 8 || x > s1 + 8) line.push({ x: Math.round(x), y: Math.round(L.y - 4 + (1 - d) * GRAVE_DEPTH), row, s: (0.62 - 0.09 * d) * (1 - row * 0.012), tilt: (rnd() - 0.5) * 0.09 });
          x += 14 + rnd() * 8 + (rnd() < 0.16 ? 18 + rnd() * 16 : 0);
          deep = !deep;
        }
        const mid = (s0 + s1) / 2;
        out.push(...line.sort((p, q) => Math.abs(p.x - mid) - Math.abs(q.x - mid)));
      });
      return out;
    }
    P.rows.forEach(row => {
      const L = _T[row];
      const a = L.x0 + (L.x1 - L.x0) * P.f[0] + 8, b = L.x0 + (L.x1 - L.x0) * P.f[1] - 8;
      const n = Math.floor((b - a) / SLOT_STEP) + 1;
      const off = (b - a - (n - 1) * SLOT_STEP) / 2;
      const sx = _stairX(row);
      for (let i = 0; i < n; i++) {
        const x = a + off + i * SLOT_STEP;
        if (x > sx - 9 && x < sx + 22) continue;          // the stair comes up here
        const y = L.y + _curve(L, x) - L.topD * 0.38;
        out.push({ x: Math.round(x * 2), y: Math.round(y * 2), row });
      }
    });
    return out;
  }
  const hillCapacity = (tier) => _plotSlots(tier).length;
  function hillTier(n) {
    for (let t = 0; t < PLOTS.length; t++) if (_plotSlots(t).length >= n) return t;
    return PLOTS.length - 1;
  }
  /** Where the first `n` of our dead stand, in screen pixels (the foot of
   *  each marker), in burial order. A hill full beyond its last terrace
   *  gives back fewer than `n`. */
  function hillSlots(n) { return _plotSlots(hillTier(n)).slice(0, Math.max(0, n)); }

  const _hill = new Map();
  function hill(tier) {
    if (_hill.has(tier)) return _hill.get(tier);
    const k = _kit();
    if (!k) return null;
    const { g, R, P, rnd, glow } = k;
    const plot = PLOTS[tier];

    k.sky(200);
    k.ruinedEarth(566, 116, 34);
    k.ridge(184, 30, 0.01, '#1c2030', '#38405a', 7);
    k.ridge(204, 18, 0.018, '#24283a', '#444c66', 9);
    const haze = g.createLinearGradient(0, 150, 0, 215);
    haze.addColorStop(0, 'rgba(90,110,160,0)'); haze.addColorStop(1, 'rgba(90,110,160,.2)');
    g.fillStyle = haze; g.fillRect(0, 150, PW, 65);

    const stoneAt = (x, y, s, kind) => {
      const c = mix('#4a4d57', '#2c2e36', (1 - s) * 1.6);
      const w = Math.max(2, Math.round(4 * s)), h = Math.max(3, Math.round(6 * s));
      if (kind === 0) { R(x, y - h, w, h, c); R(x + 1, y - h - 1, w - 2, 1, c); }
      else if (kind === 1) { R(x + w / 2 - 0.5, y - h - 2, 1, h + 2, c); R(x, y - h + 1, w, 1, c); }
      else if (kind === 2) { R(x, y - h - 2, w, h + 2, c); R(x + 1, y - h - 3, w - 2, 1, c); }
      else R(x, y - h + 1, w + 1, h - 1, c);
      R(x, y - h, 1, h, shade(c, 0.18)); R(x + w - 1, y - h, 1, h, shade(c, -0.35));
      R(x - 1, y, w + 2, 1, 'rgba(0,0,0,.35)');
    };
    const ours = (i, x) => {
      if (!plot.rows.includes(i)) return false;
      const L = _T[i], f = (x - L.x0) / (L.x1 - L.x0);
      return f > plot.f[0] && f < plot.f[1];
    };
    for (let i = ROWS - 1; i >= 0; i--) {
      const L = _T[i];
      for (let x = Math.max(0, L.x0 | 0); x < L.x1; x++) {
        const y = L.y + _curve(L, x), top = y - L.topD;
        g.fillStyle = mix('#474a55', '#2a2c33', i / ROWS * 0.7); g.fillRect(x, top, 1, L.topD);
        g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x, top + L.topD * 0.55, 1, L.topD * 0.2);
        g.fillStyle = mix('#33363f', '#1e2026', i / ROWS * 0.7); g.fillRect(x, y, 1, L.wallH);
        const course = Math.max(3, 4 * L.s);
        for (let q = 0; q < L.wallH; q += course) {
          const off = ((q / course) % 2) * 4;
          if ((x + off) % 8 === 0) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y + q, 1, course); }
          g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, y + q, 1, 1);
        }
        g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x, y, 1, 1);
      }
      // the colony's stones, dark, two ranks a terrace — not on our plot
      for (const rank of [0.35, 0.8]) {
        for (let x = L.x0 + 6 + rank * 4; x < L.x1 - 6; x += 9 * L.s) {
          if (rnd() < 0.08) continue;
          const kind = (rnd() * 4) | 0;
          if (ours(i, x)) continue;
          stoneAt(x, L.y + _curve(L, x) - L.topD * rank, L.s, kind);
        }
      }
      for (let x = L.x0 + 40; x < L.x1 - 20; x += 64) {      // cold path lamps
        const y = L.y + _curve(L, x) - L.topD * 0.55;
        R(x, y - 4 * L.s, 1, 4 * L.s, '#2a2c33'); P(x, y - 4 * L.s - 1, '#6a8ab8'); glow(x, y - 4 * L.s, 5 * L.s, '#5a7ab8', 0.18);
      }
      if (i % 3 === 1 && !plot.rows.includes(i)) {           // a dwarf pine
        const px = L.x0 + 90 + i * 23, y = L.y + _curve(L, px) - L.topD * 0.6, h = 20 * L.s;
        R(px + 2, y - h * 0.45, 2, h * 0.45, '#1a1714');
        g.fillStyle = '#18241c'; g.beginPath(); g.moveTo(px - 5 * L.s, y - h * 0.35); g.lineTo(px + 3, y - h); g.lineTo(px + 7 + 5 * L.s, y - h * 0.35); g.fill();
        g.fillStyle = '#1e2c22'; g.beginPath(); g.moveTo(px - 3 * L.s, y - h * 0.6); g.lineTo(px + 3, y - h * 1.15); g.lineTo(px + 5 + 3 * L.s, y - h * 0.6); g.fill();
      }
      if (i % 4 === 2 && !plot.rows.includes(i)) {           // a bench
        const bx = L.x0 + 300 - i * 9, y = L.y + _curve(L, bx) - L.topD * 0.55;
        R(bx, y - 3, 10 * L.s, 2, '#3a2a1c'); R(bx, y - 1, 1, 2, '#2a1c10'); R(bx + 9 * L.s, y - 1, 1, 2, '#2a1c10');
      }
    }
    // a kerb of pale stone round our plot, so it reads as ours
    plot.rows.forEach(r => {
      const L = _T[r];
      for (let x = L.x0 + (L.x1 - L.x0) * plot.f[0]; x < L.x0 + (L.x1 - L.x0) * plot.f[1]; x++) {
        const y = L.y + _curve(L, x); P(x, y - L.topD + 1, '#6a6d78'); P(x, y - 1, '#6a6d78');
      }
    });
    // one stair up the whole hill
    for (let i = 0; i < ROWS - 1; i++) {
      const L = _T[i], sx = _stairX(i), y = L.y + _curve(L, sx);
      for (let q = 0; q < 5; q++) {
        const yy = y + L.wallH - q * (L.wallH + L.topD * 0.62) / 5;
        R(sx + q * 1.5, yy - 2, 12 * L.s, 2, q % 2 ? '#62656f' : '#50535e');
      }
    }
    // the cliff, and the overlook with the monument at its edge
    g.fillStyle = '#16181d'; g.beginPath(); g.moveTo(448, 150); g.lineTo(524, 148); g.lineTo(566, PH); g.lineTo(446, PH); g.fill();
    for (let i = 0; i < 80; i++) { const x = 452 + rnd() * 100, y = 156 + rnd() * 200; R(x, y, 2 + rnd() * 10, 1, '#0f1014'); R(x, y + 1, 1, 2 + rnd() * 6, '#23252b'); }
    R(420, 142, 108, 9, '#4a4d58'); R(420, 142, 108, 1, '#7a7d88'); R(420, 150, 108, 2, '#26282e');
    for (let x = 422; x < 528; x += 5) R(x, 133, 1, 9, '#6a5a3a');
    R(420, 133, 108, 1, '#8a7a5a');
    [430, 520].forEach(x => {
      R(x, 104, 2, 38, '#3a3d47'); R(x + 2, 106, 10, 22, '#2a2030'); R(x + 3, 108, 8, 18, '#3a2840');
      g.strokeStyle = '#d8c8a8'; g.lineWidth = 1; g.beginPath(); g.arc(x + 7, 116, 3, Math.PI * 0.3, Math.PI * 1.7); g.stroke();
    });
    k.monument(476, 142);

    const p = { img: k.B, glow: k.GL, tier };
    _hill.set(tier, p);
    return p;
  }

  /** The hill for `n` of our dead, full screen. */
  function drawHill(ctx, n, night = 0) {
    if (_hill3()?.hill(ctx, { bg: _artImg('bg_town'), night })) return;      // in 3D (update412)
    const art = paintedHill();
    if (art) {                                            // the v44 hill (update336)
      ctx.save(); ctx.imageSmoothingEnabled = true;
      ctx.drawImage(art, 0, 0, PW * 2, PH * 2);
      nightWash(ctx, Math.max(0, Math.min(1, night)) * 0.85 * PAINT_NIGHT, 0.18, 0.34);
      ctx.restore();
      return;
    }
    const p = hill(hillTier(n));
    if (!p) { ctx.fillStyle = '#0a0e1a'; ctx.fillRect(0, 0, PW * 2, PH * 2); return; }
    const k = Math.max(0, Math.min(1, night));
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(p.img, 0, 0, PW * 2, PH * 2);
    nightWash(ctx, k * 0.85, 0.18, 0.34);                // the hill at night (update294): its lanterns carry it
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(p.glow, 0, 0);
    if (k > 0) { ctx.globalAlpha = NIGHT_WASH.relight * k; ctx.drawImage(p.glow, 0, 0); ctx.globalAlpha = 1; }
    ctx.restore();
  }

  /** The lantern beside a marker whose foot is at (x, y), screen pixels. */
  function lantern(ctx, x, y, T = 0, hot = false, k = 1) {
    if (k < 1) {                                          // beside a small stone: a grave light at its foot (update387)
      const lx = Math.round(x + 17 * k + 1), f = 0.85 + 0.15 * Math.sin(T * 7 + x * 0.37);
      ctx.fillStyle = '#2a1c10'; ctx.fillRect(lx - 1, y - 7, 5, 7);
      ctx.fillStyle = hot ? '#fff0b0' : '#ffc060'; ctx.fillRect(lx, y - 6, 3, 5);
      _lglow(ctx, lx + 1.5, y - 4, (hot ? 20 : 13) * f, '#ffaa4a', (hot ? 0.9 : 0.55) * f);
      return;
    }
    const lx = x + 17, top = y - 18;
    ctx.fillStyle = '#3a2a18'; ctx.fillRect(lx, top, 2, 18);
    ctx.fillStyle = '#2a1c10'; ctx.fillRect(lx - 2, top - 1, 6, 2);
    const flick = 0.85 + 0.15 * Math.sin(T * 7 + x * 0.37);
    ctx.fillStyle = hot ? '#fff0b0' : '#ffc060'; ctx.fillRect(lx - 2, top - 7, 6, 6);
    ctx.fillStyle = '#5a3a18'; ctx.fillRect(lx - 2, top - 8, 6, 1);
    _lglow(ctx, lx + 1, top - 4, (hot ? 34 : 26) * flick, '#ffaa4a', (hot ? 0.9 : 0.7) * flick);
    _lglow(ctx, x, y - 10, 46, '#ff9a3a', 0.12);
  }

  /* ── INSIDE A BUILDING (update152) ──────────────────────────
   * jj: "klikamy w hangar, to idziemy do hangaru, i exit — do
   * wszystkich". Every building's screen stands in its own room, the
   * way the port's stalls do: painted once at 640×360 and doubled, the
   * screen's panels over it, the room showing round them and through
   * them. Each room has someone in it — `KEEPERS` — who says one line.
   */
  const KEEPERS = {
    /* three of them have names from the book (update295): Marcus Hale, the senior engineer, in the dock; Mei, who
       keeps the Moon Dust Café; Harold, a miner once, on the checkpoint at the ring. Their faces are chosen, not
       rolled — `faceSeed`, `race`, `female` — and what they say comes from what has happened (`said`). */
    HANGAR:   { role: 'senior engineer', name: 'Marcus', race: 'terra', female: false, faceSeed: 2579, said: 'marcus',
                line: 'She is fuelled and the cradle is warm. Pick a hull — or buy one.' },
    ARMOURY:  { role: 'armourer',      line: 'Guns on the rack, bays on the hull. Bolt on what she can power.' },
    CREW:     { role: 'sergeant',      line: 'Hands for hire, and bunks for the ones who came home.' },
    MESS:     { role: 'Moon Dust Café', name: 'Mei', race: 'aquarius', female: true, faceSeed: 3159, said: 'mei',
                line: 'This table makes commanders. The pen keeps the cats fed.' },
    SUPPLY:   { role: 'quartermaster', line: 'One shelf for everything. Pack the hold before you fly.' },
    DISPATCH: { role: 'dispatcher',    line: 'Somebody always needs something carried. Pick what fits your hold.' },
    WANTED:   { role: 'marshal',       line: 'Bring them in. Alive pays double, a body pays half.' },
    GATE:     { role: 'checkpoint · ex-miner', name: 'Harold', race: 'terra', female: false, faceSeed: 1066, said: 'harold',
                line: 'One day this ring throws a hull at another moon. Not today.' },
    MEMORIAL: { role: 'groundskeeper', line: 'We light a lamp for every one we carried home.' },
  };
  /** What a named keeper says now (update295): Mei her last line (or her idle one), Harold what he said when the
   *  ship came down, Marcus one of his tips — the same one until a contract ends. */
  function _said(k) {
    try {
      if (typeof Lore === 'undefined') return null;
      if (k.said === 'mei') return (typeof Base !== 'undefined' && Base.meiSaid?.()?.text) || Lore.MEI_IDLE || null;
      if (k.said === 'harold') return (typeof Base !== 'undefined' && Base.haroldSaid?.()?.text) || Lore.HAROLD_IDLE || null;
      if (k.said === 'marcus') {
        const st = (typeof Save !== 'undefined' && Save.getStats) ? (Save.getStats() ?? {}) : {};
        return Lore.marcusTip?.((st.victories ?? 0) + (st.deaths ?? 0)) ?? null;
      }
    } catch (e) { /* a keeper still has his own line */ }
    return null;
  }
  const OURS = { on: true };
  /** Who keeps a building: a name and a face of their own, the same every visit. */
  function keeper(tab) {
    const k = KEEPERS[tab];
    if (!k) return null;
    let h = 2166136261;
    for (const ch of `base:${tab}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    const seed = h >>> 0;
    const pool = (typeof CREW_NAMES !== 'undefined' && CREW_NAMES.length) ? CREW_NAMES : ['Rook'];
    const corps = (typeof CORP_DEFS !== 'undefined') ? Object.keys(CORP_DEFS).filter(c => !CORP_DEFS[c].pet) : [];
    const said = k.said ? _said(k) : null, own = k.name && typeof Story !== 'undefined' ? Story.castOf?.(k.name) : null;      // your house's own (update385)
    return { ...k, tab, name: own?.name ?? k.name ?? pool[seed % pool.length], faceSeed: own?.faceSeed ?? k.faceSeed ?? (seed & 0x7fffffff),
             /* EVERYBODY IN YOUR BASE IS OF YOUR HOUSE (update384, jj: „powinni nas informować nasi … a nie, że ktoś, z kim
                walczymy, mówi nam, co mamy robić”) */
             race: (OURS.on && _house()) || (k.race ?? (corps.length ? corps[seed % corps.length] : null)), isPlayer: true,
             ...(said ? { line: said, own: k.line } : {}) };
  }

  const _rooms = new Map();
  /** The room behind a building's screen, painted once. */
  function room(tab) {
    if (_rooms.has(tab)) return _rooms.get(tab);
    const b = BUILDINGS.find(q => q.tab === tab);
    const k = _kit();
    if (!b || !k) return null;
    const { g, R, P, rnd, glow } = k;
    const col = b.col;
    const wall = mix(col, '#0a0e18', 0.80), wall2 = mix(col, '#0a0e18', 0.74), seam = mix(col, '#05070d', 0.90);
    // the back wall: plates in courses, a dado rail, the floor
    R(0, 0, PW, PH, wall);
    for (let y = 26; y < 296; y += 34) {
      for (let x = ((y / 34) % 2) * 24; x < PW; x += 48) { R(x, y, 47, 33, (x + y) % 3 ? wall : wall2); R(x, y, 47, 1, seam); R(x, y, 1, 33, seam); }
    }
    for (let x = 0; x < PW; x += 48) { P(x + 4, 30, mix(col, '#05070d', 0.7)); P(x + 43, 30, mix(col, '#05070d', 0.7)); }
    R(0, 0, PW, 24, mix(col, '#020306', 0.92));
    for (let x = 0; x < PW; x += 64) { R(x + 20, 4, 24, 16, '#141a26'); R(x + 20, 4, 24, 1, '#2a3346'); }
    // ceiling lamps and their light
    for (let x = 40; x < PW; x += 120) { R(x - 8, 22, 16, 3, '#2a3346'); R(x - 6, 25, 12, 1, '#fff2d0'); glow(x, 30, 40, '#ffe8c0', 0.10); }
    R(0, 296, PW, 64, mix(col, '#05070d', 0.9));
    R(0, 296, PW, 2, mix(col, '#05070d', 0.6));
    for (let y = 300; y < PH; y += 10) R(0, y, PW, 1, mix(col, '#05070d', 0.94));
    for (let x = 0; x < PW; x += 80) R(x, 298, 1, 62, mix(col, '#05070d', 0.94));
    // a stencil on the wall: the building's name, big and faded, high up
    const name = b.name;
    g.font = 'bold 28px monospace'; g.textAlign = 'center'; g.fillStyle = mix(col, '#05070d', 0.62);
    g.fillText(name, PW / 2, 62);
    g.textAlign = 'left';
    // what each room has in it
    const crate = (x, y, w, h, c) => { k.block(x, y, w, h, Math.min(8, w / 3), c); for (let q = 3; q < w; q += 4) R(x + q, y + 2, 1, h - 4, shade(c, -0.25)); };
    const bunk = (x, y) => { R(x, y, 46, 3, '#3a4252'); R(x, y + 20, 46, 3, '#3a4252'); R(x, y - 6, 2, 34, '#2a3242'); R(x + 44, y - 6, 2, 34, '#2a3242'); R(x + 2, y - 3, 42, 3, '#5a6a8a'); R(x + 2, y + 17, 42, 3, '#5a6a8a'); R(x + 4, y - 5, 8, 2, '#c8d0e0'); R(x + 4, y + 15, 8, 2, '#c8d0e0'); };
    const gunRack = (x, y) => { R(x, y, 70, 40, '#1a1416'); R(x, y, 70, 1, '#4a3a3a'); for (let q = 0; q < 4; q++) { R(x + 6 + q * 16, y + 6, 4, 28, '#5c5450'); R(x + 5 + q * 16, y + 4, 6, 4, '#7a726e'); R(x + 6 + q * 16, y + 22, 9, 3, '#3a3230'); } };
    const shelf = (x, y, w) => { R(x, y, w, 3, '#4a4a3a'); R(x, y + 3, 2, 60, '#3a3a2a'); R(x + w - 2, y + 3, 2, 60, '#3a3a2a'); R(x, y + 30, w, 3, '#4a4a3a'); R(x, y + 60, w, 3, '#4a4a3a');
      for (let q = 4; q < w - 10; q += 14) { R(x + q, y - 9, 11, 9, ['#8a4a3a', '#3a6a8a', '#8a7a3a', '#4a7a4a'][(q / 14 | 0) % 4]); R(x + q + 2, y + 21, 10, 9, ['#3a6a8a', '#8a7a3a', '#4a7a4a', '#8a4a3a'][(q / 14 | 0) % 4]); R(x + q, y + 51, 12, 9, '#5a5a4a'); } };
    const table = (x, y) => { R(x, y, 60, 4, '#7a5a3a'); R(x, y, 60, 1, '#a07a50'); R(x + 4, y + 4, 3, 14, '#3a2a1a'); R(x + 53, y + 4, 3, 14, '#3a2a1a'); for (let q = 0; q < 4; q++) { R(x + 2 + q * 16, y + 10, 8, 3, '#5a4a3a'); R(x + 5 + q * 16, y + 13, 2, 6, '#3a2a1a'); } R(x + 10, y - 3, 6, 3, '#e0e8f0'); R(x + 34, y - 3, 6, 3, '#e0e8f0'); };
    const screen = (x, y, w, h, c) => { R(x, y, w, h, '#0a0e16'); R(x, y, w, 1, '#3a4252'); for (let q = 3; q < h - 2; q += 4) R(x + 3, y + q, Math.round((w - 6) * (0.3 + rnd() * 0.7)), 1, c); glow(x + w / 2, y + h / 2, Math.max(w, h) * 0.7, c, 0.12); };
    // high on the wall, where the panel lets it through
    const upper = {
      HANGAR:   () => { for (let x = 30; x < PW; x += 150) { R(x, 80, 90, 6, '#2a3a52'); R(x + 10, 86, 2, 24, '#2a3a52'); R(x + 78, 86, 2, 24, '#2a3a52'); R(x + 30, 100, 30, 14, '#3a4a62'); } },
      ARMOURY:  () => { for (let x = 20; x < PW; x += 130) gunRack(x, 76); },
      CREW:     () => { for (let x = 14; x < PW; x += 104) { bunk(x, 92); bunk(x + 50, 92); } },
      MESS:     () => { for (let x = 30; x < PW; x += 120) { R(x, 84, 70, 24, '#3a2a1c'); R(x, 84, 70, 2, '#7a5a3a'); for (let q = 0; q < 4; q++) R(x + 6 + q * 16, 76, 10, 8, ['#c8c8d0', '#e0b070', '#c89060', '#e8e8f0'][q]); glow(x + 35, 80, 30, '#ffb050', 0.16); } },
      SUPPLY:   () => { for (let x = 14; x < PW; x += 156) shelf(x, 86, 140); },
      DISPATCH: () => { for (let x = 20; x < PW; x += 156) screen(x, 78, 120, 44, '#7ad0ff'); },
      WANTED:   () => { for (let x = 0; x < PW; x += 40) { R(x, 96, 40, 3, '#3a2e26'); R(x + 18, 70, 4, 26, '#2a2420'); glow(x + 20, 70, 14, '#ff7c20', 0.06); } },
      GATE:     () => {},
    };
    upper[tab]?.();
    switch (tab) {
      case 'HANGAR':
        for (let x = 0; x < PW; x += 40) { R(x, 24, 4, 272, '#16243a'); }
        R(170, 30, 300, 6, '#2a3a52'); for (let i = 0; i < 5; i++) { const x = 200 + i * 60; R(x, 36, 8, 6, '#3a4a62'); g.fillStyle = 'rgba(180,220,255,0.05)'; g.beginPath(); g.moveTo(x, 42); g.lineTo(x - 40, 296); g.lineTo(x + 48, 296); g.fill(); }
        for (let x = 10; x < PW; x += 30) R(x, 330, 16, 3, '#e6b422');
        R(30, 306, 40, 14, '#c8a020'); R(34, 320, 6, 5, '#1a1a1a'); R(60, 320, 6, 5, '#1a1a1a');
        crate(560, 300, 30, 18, '#3a6a8a'); crate(596, 306, 24, 12, '#8a4a3a');
        break;
      case 'ARMOURY':
        gunRack(20, 250); gunRack(550, 250);
        for (let x = 0; x < PW; x += 16) R(x, 292, 8, 4, x % 32 ? '#1a1a1a' : '#e6b422');
        crate(100, 306, 26, 16, '#5c5450'); crate(130, 310, 20, 12, '#5c5450'); crate(500, 306, 26, 16, '#5c5450');
        R(300, 300, 40, 20, '#2a1a1c'); R(306, 304, 28, 2, '#ff5566'); glow(320, 305, 18, '#ff5566', 0.25);
        break;
      case 'CREW':
        bunk(16, 252); bunk(70, 252); bunk(524, 252); bunk(578, 252);
        for (let x = 130; x < 510; x += 22) { R(x, 256, 18, 40, '#2a3446'); R(x, 256, 18, 1, '#4a5468'); R(x + 13, 272, 2, 6, '#8a94a6'); }
        break;
      case 'MESS':
        g.strokeStyle = 'rgba(255,207,106,0.10)'; g.lineWidth = 2; for (let r = 260; r > 80; r -= 40) { g.beginPath(); g.ellipse(PW / 2, 300, r * 1.4, r, 0, Math.PI, 0); g.stroke(); }
        table(30, 290); table(110, 300); table(470, 300); table(550, 290);
        for (let x = 60; x < PW; x += 110) glow(x, 40, 60, '#ffb050', 0.12);
        R(280, 300, 80, 24, '#3a2a1c'); R(280, 300, 80, 2, '#7a5a3a'); R(296, 292, 10, 8, '#c8c8d0'); R(330, 290, 12, 10, '#c8c8d0');
        break;
      case 'SUPPLY':
        shelf(14, 230, 110); shelf(516, 230, 110);
        crate(150, 304, 30, 18, '#8a4a3a'); crate(184, 308, 24, 14, '#3a6a8a'); crate(440, 304, 30, 18, '#8a7a3a');
        R(240, 300, 6, 24, '#e6b422'); R(240, 300, 26, 4, '#e6b422'); R(250, 324, 34, 6, '#c8a020'); R(252, 330, 5, 5, '#1a1a1a'); R(276, 330, 5, 5, '#1a1a1a');
        break;
      case 'DISPATCH':
        screen(20, 120, 90, 60, '#7ad0ff'); screen(530, 120, 90, 60, '#7ad0ff');
        k.block(20, 250, 60, 46, 10, '#556072', { panels: 10 }); k.block(560, 250, 60, 46, 10, '#556072', { panels: 10 });
        for (let i = 0; i < 8; i++) P(70 + rnd() * 30, 260 + rnd() * 20, '#fff4c0');
        R(250, 300, 140, 18, '#2a3240'); R(250, 300, 140, 2, '#4a5262'); R(260, 304, 120, 1, '#4dd8ff');
        break;
      case 'WANTED':
        R(20, 120, 120, 140, '#2a2420'); R(20, 120, 120, 2, '#5a4a3a');
        for (let i = 0; i < 6; i++) { const x = 28 + (i % 3) * 38, y = 130 + Math.floor(i / 3) * 64; R(x, y, 32, 52, '#e0d0b0'); R(x + 6, y + 8, 20, 22, '#8a6a4a'); R(x + 4, y + 36, 24, 3, '#3a2a1a'); }
        for (let x = 520; x < 630; x += 8) R(x, 200, 2, 96, '#5a5a68');
        R(520, 198, 110, 3, '#6a6a78');
        R(260, 290, 120, 30, '#3a2e26'); R(260, 290, 120, 2, '#6a5a4a'); glow(300, 288, 20, '#ff7c20', 0.2); R(296, 284, 8, 6, '#ff7c20');
        break;
      case 'GATE':
        R(140, 60, 360, 200, '#02030a'); for (let i = 0; i < 80; i++) P(140 + rnd() * 360, 60 + rnd() * 200, rnd() > 0.8 ? '#c8d4f8' : '#4a5a88');
        g.strokeStyle = '#5c4680'; g.lineWidth = 6; g.beginPath(); g.arc(320, 170, 70, 0, 7); g.stroke();
        g.strokeStyle = 'rgba(192,107,255,.5)'; g.lineWidth = 1; g.beginPath(); g.arc(320, 170, 58, 0, 7); g.stroke(); glow(320, 170, 80, '#a06bff', 0.2);
        R(136, 56, 368, 4, '#3a3f4c'); R(136, 260, 368, 4, '#3a3f4c'); R(136, 56, 4, 208, '#3a3f4c'); R(500, 56, 4, 208, '#3a3f4c'); R(318, 56, 4, 208, '#3a3f4c');
        screen(30, 270, 80, 24, '#c06bff'); screen(530, 270, 80, 24, '#c06bff');
        break;
    }
    const p = { img: k.B, glow: k.GL, tab };
    _rooms.set(tab, p);
    return p;
  }
  /** A building's room, full screen. */
  /* THE PAINTED ROOM (update332, prompts v39): `room_bg_<room>` from art/, 16:9, over the whole screen — the
     generated room below stays the floor. CREW's room is the barracks. */
  const ROOM_ART = { HANGAR: 'room_bg_hangar', ARMOURY: 'room_bg_armoury', CREW: 'room_bg_barracks', MESS: 'room_bg_mess',
                     SUPPLY: 'room_bg_supply', DISPATCH: 'room_bg_dispatch', WANTED: 'room_bg_wanted', GATE: 'room_bg_gate' };
  function painted(tab) {
    const n = ROOM_ART[tab];
    if (!n || typeof Assets === 'undefined' || !Assets.has || !Assets.has(n)) return null;
    const im = Assets.get(n);
    return im && im.width > 0 ? im : null;
  }
  function drawRoom(ctx, tab) {
    const art = painted(tab);
    if (art) { ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(art, 0, 0, PW * 2, PH * 2); ctx.restore(); return; }
    const p = room(tab);
    if (!p) { ctx.fillStyle = '#05070d'; ctx.fillRect(0, 0, PW * 2, PH * 2); return; }
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(p.img, 0, 0, PW * 2, PH * 2);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(p.glow, 0, 0);
    ctx.restore();
  }

  return {
    BAY_SHIELD, BUILDINGS, HIT_ORDER, PLOTS,
    town, draw, hitAt, bodyRect, tipKit: () => _tipKit, bays: () => _bays,
    labelRect: (ctx, key, on = false) => _labelRect(ctx, byKey(key), on),
    hill, drawHill, hillSlots, hillTier, hillCapacity, lantern,
    nightWash, sunAt, NIGHT_WASH, drawSun: _drawSun,                   // update294
    /** Where the stair crosses a terrace, in screen pixels: no marker there. */
    stairSpan: (row) => paintedHill() ? paintedRow(row).stair : [(_stairX(row) - 9) * 2, (_stairX(row) + 22) * 2],
    V55, HILL55, paintedTown, paintedHill, spriteRect, labelAt, paintedRow,
    CRANE, crane: () => _crane ?? _craneInit(), craneStep, craneReset: _craneInit, gantryAt,   // update365: where the gantry stands      // update351: the crane over SUPPLY's apron
    YARD, crateRects: _crateRects,                                                     // update352: the crates earned      // update336; update349: the v55 town, jj's hill
    BARRACK_WINDOWS,
    /** Inside a building (update152). */
    room, drawRoom, painted, ROOM_ART, keeper, KEEPERS, OURS, NOX, drawNox: _drawNox,
    /** The ruined Earth (update153) — the only Earth anywhere in the game. */
    ruinedEarth,
  };
})();

if (typeof window !== 'undefined') window.TownView = TownView;
