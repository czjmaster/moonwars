/* ============================================================
   MOON WARS — portview.js  (update143)
   The port: a promenade of stalls under a window on the dock.

   jj, 20.10: "zajmijmy się stacją, tam dużo do poprawki, teraz jest
   słabo … fajne może coś na wzór jak jest w Arc Raiders: menu sklep
   i stragany typu bar". The mock-up (mk_port.png) was accepted —
   "reszta chyba ok".

   What it is:
     the top third  — a window on the dock: your own hull (its real
                      picture) on the gantry, the moon, a planet.
     below it       — six stalls, one trade each, with a face behind
                      every counter:
         DRYDOCK        hull plating and modules
         GUNSMITH       guns
         QUARTERMASTER  He2, missiles, torpedoes, medkits, rations, ore —
                        bought by dragging crates off his counter
         THE CRATER     the bar: hands for hire, and what people say
         CLINIC         the sick, the virus, the ducts
         BROKER         selling what is in your hold
     a line of talk from the bar, and DEPART.

   PortView only DRAWS the place and says what was clicked:
       PortView.open(station, ship)
       PortView.update(dt)  → { act: 'stall', key } | { act: 'depart' } | null
       PortView.draw(ctx)
   game.js decides what a stall opens. Nothing here moves money.

   The picture of the place is painted ONCE per port (its seed) at half
   size and blown up twice, the way the hull pictures are: crisp pixels,
   one drawImage a frame.
   ============================================================ */

'use strict';

const PortView = (() => {
  const W = 1280, H = 720;
  const PW = 640, PH = 360;              // the painting, doubled on screen

  /* ── THE SIX STALLS ─────────────────────────────────────── */
  const STALLS = [
    { key: 'drydock', name: 'DRYDOCK',       sub: 'hull · modules',          col: '#4db8ff', awn: '#1d4f7a', icon: 'wrench', suit: '#2a4a6a' },
    { key: 'guns',    name: 'GUNSMITH',      sub: 'weapons',                 col: '#ff5566', awn: '#6e1f2a', icon: 'gun',    suit: '#5a2a30' },
    { key: 'qm',      name: 'QUARTERMASTER', sub: 'He2 · ammo · food',       col: '#ffb020', awn: '#6a4a10', icon: 'crate',  suit: '#5a4a20' },
    { key: 'bar',     name: 'THE CRATER',    sub: 'bar · hire',              col: '#c06bff', awn: '#46205e', icon: 'glass',  suit: '#3a2050' },
    { key: 'clinic',  name: 'CLINIC',        sub: 'heal · cure · fumigate',  col: '#1aff8c', awn: '#145a3a', icon: 'cross',  suit: '#c8e0d8' },
    { key: 'broker',  name: 'BROKER',        sub: 'sell cargo · ore',        col: '#ffd700', awn: '#5a5010', icon: 'coin',   suit: '#4a4420' },
  ];
  const SW = 104, SX0 = 11, SY = 176;    // a stall's width, the first one's x (the row in the middle since update394), their top (painting units)
  /* THE STALLS ARE A ROW UNDER THE WINDOW NOW (update192, jj: "grafiki
     sprzedawców mniejsze"): the painted stalls are shown from their sign
     down to the keeper's face, moved down by STALL_DY — the counter's foot
     is cut — so the window over them can take most of the screen. */
  const STALL_DY = 116, STALL_H = 196;
  const STALL_SRC = { y: (SY - 4) * 2, h: STALL_H };      // the strip of the painting (screen px) the row shows

  /** A stall's rectangle on SCREEN — what is clicked and what lights up. */
  function stallRect(i) {
    if (inHall()) return IsoBase.booth(PAD, i);              // where its booth stands on the hall's floor (update410)
    return { x: (SX0 + i * SW) * 2, y: STALL_SRC.y + STALL_DY, w: (SW - 6) * 2, h: STALL_H };
  }
  /* OUR SHIP, INSIDE (update192, jj: "przycisk podglądu wnętrza naszego
     statku, jak w bazie"): the roof comes off her in the window. */
  const INTERIOR = { x: 14, y: 60, w: 168, h: 26 };
  /* THE PORT IS A HALL (update410, jj 1.01: „porty na wzór okna hangaru w bazie, do tego sklepiki powinny gdzieś być tam porozstawiane"): from the band to the talk all of the screen is the hall our ship
     came down into, and the booths stand on its floor (js/isobase.js `port`). Without her model or the pictures: the window and the row under it, as before. */
  const PAD = { x: 0, y: 46, w: W, h: 610 }, inHall = () => typeof IsoBase !== 'undefined' && !!IsoBase.portHas && IsoBase.portHas(_ship);
  let _interior = false;
  /* THE TANKS FROM THE HOLD, FREE — right on the promenade (update195, jj: "jeżeli
     mamy w inventory wodór lub powietrze, to powinien być przycisk uzupełniający to,
     co mamy, za darmo"). Shown while there is something to pour and room for it. */
  const POUR = { x: 1030, y: 60, w: 236, h: 34 };
  function canPour() {
    if (typeof Tanks === 'undefined' || !_ship) return false;
    const h = Tanks.inHold(_ship);
    return (h.he2 > 0 && Tanks.space(_ship, 'he2') >= 1) || (h.air > 0 && Tanks.space(_ship, 'air') >= 1);
  }
  const DEPART = { x: 1100, y: 664, w: 160, h: 42 };

  /* ── State ──────────────────────────────────────────────── */
  let _st = null, _ship = null;
  let _hot = -1;
  let _zones = [];
  let _t = 0;
  let _scene = null;                     // { seed, base, frame }
  let _view = 'port';                    // 'port' | 'bar' (update146)
  let _barScene = null;                  // { seed, base }

  function open(station, ship) { _st = station; _ship = ship; _hot = -1; _t = 0; _view = 'port'; _interior = false; }
  function close() { _st = null; _ship = null; _view = 'port'; }
  function openBar() { if (_st) _view = 'bar'; }
  function closeBar() { _view = 'port'; }
  /** The clinic and the drydock are rooms too (update147). */
  /* THE DRYDOCK IS THE MODULES (update185, jj 31.10: "drydock od razu
     moduły, nie ma sensu mieć samego okna drydock, a następnie moduły —
     dodaj tylko przycisk naprawy"). Opening the drydock opens the plans,
     the welds are a panel in them. */
  function openRoom(key) {
    if (!_st) return;
    if (key === 'drydock') { openPlans(); return; }
    if (key === 'clinic' || key === 'bar') _view = key;
  }
  function view() { return _st ? _view : null; }
  function isOpen() { return !!_st; }

  /** The stalls that are open for trade — none, when the port has shut
   *  its doors on him (karma: `station.refusal()`). */
  function openStalls() {
    if (!_st) return [];
    return _st.refusal?.() ? [] : STALLS.map(s => s.key);
  }

  /* ── A seeded hand for the painting ─────────────────────── */
  function _rng(seed) {
    let a = (seed >>> 0) || 1;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function _canvas(w, h) {
    if (typeof document === 'undefined' || !document.createElement) return null;
    const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
  }
  const shade = (hex, f) => {
    const n = parseInt(String(hex).slice(1, 7), 16); const r = n >> 16, gg = (n >> 8) & 255, b = n & 255;
    const m = v => Math.max(0, Math.min(255, Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f))));
    return '#' + [m(r), m(gg), m(b)].map(v => v.toString(16).padStart(2, '0')).join('');
  };

  /* ── THE PAINTING ───────────────────────────────────────── */
  function _paint(seed, type) {
    const base = _canvas(PW, PH), frame = _canvas(PW, 160);
    if (!base || !frame) return null;
    const g = base.getContext('2d');
    const rnd = _rng(seed);
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w | 0, h | 0); };

    // ── the window: space, a planet, the moon's horizon, the gantry ──
    const wy0 = 14, wy1 = 150;
    const sky = g.createLinearGradient(0, wy0, 0, wy1);
    sky.addColorStop(0, '#03040c'); sky.addColorStop(1, '#0b1028');
    g.fillStyle = sky; g.fillRect(0, wy0, PW, wy1 - wy0);
    for (let i = 0; i < 220; i++) {
      const x = rnd() * PW, y = wy0 + rnd() * 90;
      g.fillStyle = `rgba(${90 + rnd() * 60 | 0},${70 + rnd() * 40 | 0},${170 + rnd() * 60 | 0},${rnd() * 0.06})`;
      g.beginPath(); g.arc(x, y, 6 + rnd() * 18, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 380; i++) { const v = rnd(); R(rnd() * PW, wy0 + rnd() * (wy1 - wy0), 1, 1, v > 0.93 ? '#ffffff' : v > 0.7 ? '#9fb4ff' : '#4a5680'); }
    // the planet over the moon is the Earth — THE RUINED ONE, always (update153, jj:
    // "pamiętaj aby zawsze ziemi tej używać po kataklizmie"); where it hangs, from the seed
    const px = 520 + rnd() * 60, py = 46 + rnd() * 14, pr = 34 + rnd() * 10;
    if (typeof TownView !== 'undefined' && TownView.ruinedEarth) TownView.ruinedEarth(g, px, py, pr, rnd);
    else { g.fillStyle = '#4a3e32'; g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.fill(); }
    // the moon under the window
    g.fillStyle = '#4b4d57';
    g.beginPath(); g.moveTo(0, 128);
    for (let x = 0; x <= PW; x += 8) g.lineTo(x, 122 + Math.sin(x * 0.021 + seed) * 5 + Math.sin(x * 0.07) * 2);
    g.lineTo(PW, wy1); g.lineTo(0, wy1); g.fill();
    g.fillStyle = '#5d606b';
    g.beginPath(); g.moveTo(0, 136);
    for (let x = 0; x <= PW; x += 6) g.lineTo(x, 132 + Math.sin(x * 0.033 + 1 + seed) * 3);
    g.lineTo(PW, wy1); g.lineTo(0, wy1); g.fill();
    for (let i = 0; i < 26; i++) { const x = rnd() * PW, y = 134 + rnd() * 14, r = 2 + rnd() * 5;
      g.fillStyle = '#3e4049'; g.beginPath(); g.ellipse(x, y, r, r * 0.35, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#6f727d'; g.fillRect(x - r, y - r * 0.35, r * 2, 1); }
    for (let i = 0; i < 18; i++) R(30 + rnd() * 160, 120 + rnd() * 6, 1, 1, rnd() > 0.5 ? '#ffb24a' : '#ffd890');
    // pylon and the boarding tube the ship is moored to
    R(430, 40, 18, 112, '#2a2f3c'); R(432, 40, 2, 112, '#3c4356'); R(446, 40, 2, 112, '#1b1f29');
    for (let y = 46; y < 150; y += 12) R(430, y, 18, 1, '#1b1f29');
    R(424, 36, 30, 6, '#343b4c'); R(437, 28, 4, 8, '#343b4c'); R(438, 24, 2, 4, '#ff4a4a');
    R(312, 86, 118, 10, '#2c3242'); R(312, 86, 118, 2, '#46506a'); R(312, 94, 118, 2, '#1a1e28');
    for (let x = 316; x < 430; x += 8) R(x, 88, 1, 6, '#1d2230');
    for (let x = 318; x < 430; x += 16) R(x, 90, 3, 2, '#ffcf6a');
    R(306, 82, 8, 18, '#343b4c'); R(306, 82, 8, 1, '#56607a');
    R(60, 118, 250, 4, '#2a2f3c'); R(60, 118, 250, 1, '#46506a');      // the cradle under the hull
    R(70, 114, 6, 34, '#2a2f3c'); R(294, 114, 6, 34, '#2a2f3c');

    // ── the promenade ──
    R(0, 160, PW, 170, '#11151f');
    for (let x = 0; x < PW; x += 32) { R(x, 160, 1, 170, '#0b0e15'); R(x + 1, 160, 1, 170, '#171c28'); }
    for (let y = 168; y < 330; y += 22) R(0, y, PW, 1, '#0d1018');
    R(0, 162, PW, 3, '#262d3c'); R(0, 162, PW, 1, '#3a4458'); R(0, 167, PW, 2, '#1d2330');
    for (let x = 20; x < PW; x += 90) R(x, 161, 5, 9, '#30384a');
    R(0, 318, PW, 42, '#191d27');
    for (let y = 318; y < PH; y += 6) R(0, y, PW, 1, '#141821');
    for (let x = 0; x < PW; x += 24) R(x + ((x / 24) % 2) * 6, 318, 1, 42, '#141821');
    R(0, 318, PW, 2, '#2a3140');
    for (let x = 6; x < PW; x += 20) R(x, 344, 8, 1, 'rgba(255,178,74,0.33)');
    STALLS.forEach((s, i) => _paintStall(g, R, rnd, i, s, type));

    // ── the window frame, on its own sheet: it goes OVER the ship ──
    const f = frame.getContext('2d');
    const Fr = (x, y, w, h, c) => { f.fillStyle = c; f.fillRect(x, y, w, h); };
    Fr(0, 0, PW, 14, '#151a24'); Fr(0, 12, PW, 2, '#252c3c');
    Fr(0, 150, PW, 10, '#1a202c'); Fr(0, 150, PW, 1, '#3a4458'); Fr(0, 158, PW, 2, '#0c0f16');
    for (const x of [0, 158, 318, 478, 636]) { Fr(x, 14, 4, 136, '#1a202c'); Fr(x + 1, 14, 1, 136, '#2c3446'); }
    Fr(0, 80, PW, 3, '#1a202c'); Fr(0, 80, PW, 1, '#2c3446');
    f.fillStyle = 'rgba(160,190,255,0.035)';
    for (let k = 0; k < 4; k++) { f.beginPath(); f.moveTo(40 + k * 160, 14); f.lineTo(80 + k * 160, 14); f.lineTo(20 + k * 160, 150); f.lineTo(-20 + k * 160, 150); f.fill(); }
    return { seed, base, frame };
  }

  function _icon(R, kind, x, y, col) {
    const p = (dx, dy, w = 1, h = 1) => R(x + dx, y + dy, w, h, col);
    switch (kind) {
      case 'wrench': p(1, 1, 3, 2); p(3, 3, 2, 2); p(5, 5, 2, 2); p(7, 7, 2, 2); p(0, 0, 1, 2); p(2, 0, 2, 1); break;
      case 'gun':    p(0, 3, 9, 3); p(9, 4, 2, 1); p(2, 6, 2, 3); p(5, 2, 3, 1); break;
      case 'crate':  p(0, 1, 9, 8); R(x + 1, y + 2, 7, 6, 'rgba(0,0,0,0.4)'); p(0, 4, 9, 1); p(4, 1, 1, 8); break;
      case 'glass':  p(0, 0, 8, 1); p(1, 1, 6, 1); p(2, 2, 4, 1); p(3, 3, 2, 3); p(1, 6, 6, 1); p(6, 0, 1, 1); break;
      case 'cross':  p(3, 0, 3, 9); p(0, 3, 9, 3); break;
      case 'coin':   p(2, 0, 5, 1); p(1, 1, 7, 7); p(2, 8, 5, 1); R(x + 3, y + 2, 3, 5, 'rgba(0,0,0,0.3)'); break;
    }
  }

  function _paintStall(g, R, rnd, i, s, type) {
    const x = SX0 + i * SW, w = SW - 6, y = SY;
    R(x, y, w, 142, '#0a0d14');
    R(x, y, 2, 142, '#202738'); R(x + w - 2, y, 2, 142, '#202738');
    const lg = g.createLinearGradient(0, y + 20, 0, y + 120);
    lg.addColorStop(0, s.col + '30'); lg.addColorStop(1, s.col + '05');
    g.fillStyle = lg; g.fillRect(x + 2, y + 20, w - 4, 100);
    // shelves of stock
    for (let k = 0; k < 2; k++) {
      const sy = y + 38 + k * 22;
      R(x + 6, sy + 12, w - 12, 2, '#3a3226'); R(x + 6, sy + 14, w - 12, 1, '#1a160f');
      let cx = x + 8;
      while (cx < x + w - 16) {
        const cw = 5 + (rnd() * 8 | 0), ch = 4 + (rnd() * 8 | 0);
        const cc = [s.col, '#7a6a52', '#4a5a6a', '#8a8f9a', shade(s.col, -0.4)][rnd() * 5 | 0];
        R(cx, sy + 12 - ch, cw, ch, shade(cc, -0.25)); R(cx, sy + 12 - ch, cw, 1, shade(cc, 0.2));
        cx += cw + 1 + (rnd() * 3 | 0);
      }
    }
    // what each trade keeps on the wall behind its counter
    if (s.key === 'guns')    { R(x + 10, y + 26, 40, 3, '#555c6a'); R(x + 48, y + 27, 6, 1, '#888888'); R(x + 54, y + 26, 30, 3, '#4a505c'); }
    if (s.key === 'bar')     { for (let k = 0; k < 7; k++) R(x + 10 + k * 11, y + 50 + (k % 2), 3, 8, ['#ffb020', '#4dd8ff', '#ff5566', '#1aff8c'][k % 4] + 'cc'); }
    if (s.key === 'clinic')  { R(x + w / 2 - 10, y + 22, 20, 22, '#d8f0e6'); R(x + w / 2 - 2, y + 25, 4, 16, '#1aff8c'); R(x + w / 2 - 8, y + 31, 16, 4, '#1aff8c'); }
    if (s.key === 'drydock') { R(x + 12, y + 24, 70, 34, '#0d2236'); for (let k = 0; k < 5; k++) R(x + 14, y + 28 + k * 6, 66, 1, '#1d4f7a'); R(x + 30, y + 32, 30, 12, s.col + '55'); }
    if (s.key === 'broker')  { for (let k = 0; k < 5; k++) R(x + 14 + k * 14, y + 56 - k * 4, 10, 4 + k * 4, '#ffd70088'); }
    // the counter, its front to the floor, a plate for the trade's words
    R(x + 2, y + 94, w - 4, 48, '#232835'); R(x + 2, y + 94, w - 4, 3, shade(s.col, -0.1)); R(x + 2, y + 97, w - 4, 1, '#46506a');
    R(x + 2, y + 98, w - 4, 1, '#151922');
    R(x + 8, y + 110, w - 16, 14, '#0b0e15'); R(x + 8, y + 110, w - 16, 1, s.col + '66'); R(x + 8, y + 123, w - 16, 1, s.col + '33');
    for (let k = x + 6; k < x + w - 6; k += 6) R(k, y + 132, 3, 1, '#2e3546');
    for (let k = 0; k < 3; k++) { const cc = [s.col, '#8a8f9a', shade(s.col, -0.3)][k]; R(x + 10 + k * 7, y + 89, 5, 5, cc); R(x + 10 + k * 7, y + 89, 5, 1, shade(cc, 0.3)); }
    R(x + w - 24, y + 88, 12, 6, '#0d1a12'); R(x + w - 22, y + 90, 8, 2, s.col);
    // the awning
    for (let k = 0; k < w; k += 8) {
      const c = (k / 8) % 2 ? s.awn : shade(s.awn, 0.18);
      R(x + k, y + 10, Math.min(8, w - k), 8, c); R(x + k + 1, y + 18, Math.min(6, w - k - 1), 2, c);
    }
    R(x, y + 9, w, 1, shade(s.awn, 0.4));
    // the sign over it
    R(x + 4, y - 4, w - 8, 13, '#07090e'); R(x + 4, y - 4, w - 8, 1, s.col + '90'); R(x + 4, y + 8, w - 8, 1, s.col + '90');
    _icon(R, s.icon, x + 8, y - 2, s.col);
    R(x + w - 14, y + 20, 6, 3, '#2a2f3c'); R(x + w - 13, y + 23, 4, 2, '#ffe0a0');
    void type;
  }

  /* ── THE PEOPLE BEHIND THE COUNTERS ─────────────────────── */
  /** A stall-keeper's record: the same face every visit to this port. */
  function vendor(i) {
    const s = STALLS[i];
    const corps = (typeof CORP_DEFS !== 'undefined') ? Object.keys(CORP_DEFS).filter(k => !CORP_DEFS[k].pet) : [];
    const seed = ((_st?.seed ?? 0) * 31 + i * 7919) >>> 0;
    const pool = (typeof CREW_NAMES !== 'undefined' && CREW_NAMES.length) ? CREW_NAMES : null;
    return { name: pool ? pool[seed % pool.length] : `${s.name} ${seed % 97}`, faceSeed: seed & 0x7fffffff,
             race: corps.length ? corps[seed % corps.length] : null, isPlayer: true };
  }

  /* ── WHAT EACH STALL HAS TODAY (the line under the pointer) ── */
  function stallLine(key) {
    const s = _st, sh = _ship;
    if (!s) return '';
    const st = s.stock ?? {};
    switch (key) {
      case 'qm': {
        const bits = [];
        if (st.fuel > 0) bits.push(`He2 ${s.fuelCost?.()} CC`);
        if (st.missiles > 0) bits.push(`missiles ${s.missileCost?.()} CC`);
        if ((st.torpedoes ?? 0) > 0) bits.push(`torpedoes ${s.torpedoCost?.()} CC`);
        if ((st.medkits ?? 0) > 0) bits.push('medkits');
        const kinds = Object.values(st.rations ?? {}).filter(n => n > 0).length;
        if (kinds) bits.push(`${kinds} kind${kinds > 1 ? 's' : ''} of rations`);
        return bits.length ? bits.join(' · ') : 'the shelves are bare';
      }
      case 'guns': {
        const left = (st.weapons ?? []).filter(w => !w.sold);
        const arms = (st.sidearms ?? []).filter(a => !a.sold).length;     // update174
        const guns = left.map(w => `${w.def.label} ${s.weaponCost?.(w) ?? w.def.cost} CC`);
        if (arms) guns.push(`${arms} crew sidearm${arms > 1 ? 's' : ''}`);
        return guns.length ? guns.join(' · ') : 'nothing on the rack today';
      }
      case 'drydock': {
        const mods = (st.newModules ?? []).filter(m => !m.sold).length;
        const hurt = sh ? sh.hullMax - sh.hull : 0;
        return `hull ${s.hullRepairCost?.()} CC a point${hurt ? ` — ${hurt} to weld` : ''} · ${mods} new module${mods === 1 ? '' : 's'}`;
      }
      case 'bar': {
        const hands = (st.crew ?? []).filter(c => !c.sold).length;
        return hands ? `${hands} hand${hands > 1 ? 's' : ''} looking for a berth · ${s.crewCost?.()} CC` : 'nobody looking for a berth';
      }
      case 'clinic': {
        const sick = sh ? sh.crew.filter(c => !c.dead && !c.isBeast && (c.hp < c.maxHp || c.state === 'injured' || c.infected || c.virus)).length : 0;
        return sick ? `${sick} of yours need seeing to` : 'every hand is fit';
      }
      case 'broker': {
        // the broker's own price — the same one his counter pays (update144)
        const worth = sh?.cargo ? sh.cargo.items.reduce((n, it) => n + (s.brokerPrice?.(it) ?? 0), 0) : 0;
        return worth ? `your hold is worth ~${worth} CC here` : 'your hold is empty';
      }
    }
    return '';
  }

  /* ── WHAT PEOPLE SAY AT THE BAR ─────────────────────────── */
  const RUMOURS = [
    'The Syndicate sits on the nebula lane. A raider took a hauler\'s cargo last week.',
    'The patrol boss changes course when his shields go down. Hit him early.',
    'A derelict out past the belt still has her hold sealed. Nobody came back.',
    'Somebody is paying in He-3 for bodies. Science post, they say.',
    'Hoppers in the ducts again. Keep the rations stowed or they find them.',
    'The Gate crews want ore, not money. Bring ore.',
    'An ion cannon will strip a shield in one go — if you can feed it the power.',
    'Two hands from the last crew that came through never made it home.',
    'They say a frontier outpost sells He2 cheapest — and asks the fewest questions.',
    'Carry a spare medkit. The clinic does not fly with you.',
  ];
  function rumour() {
    if (!_st) return '';
    return RUMOURS[((_st.seed ?? 0) + (_st.sector ?? 1) * 3) % RUMOURS.length];
  }
  /** What the barkeep has heard: `n` different lines, the promenade's one first. */
  function rumours(n = 3) {
    if (!_st) return [];
    const i0 = ((_st.seed ?? 0) + (_st.sector ?? 1) * 3) % RUMOURS.length;
    return Array.from({ length: Math.min(n, RUMOURS.length) }, (_, k) => RUMOURS[(i0 + k * 3) % RUMOURS.length]);
  }

  /* ── BESIDE A COUNTER (update144) ──────────────────────── */
  const KEEPER_WORDS = {
    qm:     ['Cells, racks, rations.', 'What you take off the counter', 'goes straight into your hold.', 'He buys back at half.'],
    broker: ['Put it on the counter,', 'take the money.', 'He pays what this port pays —', 'no more, no less.'],
    clinic:  ['Lie down.', 'Wounds, the corpse plague,', 'the void-spider virus —', 'and what lives in your ducts.'],
    drydock: ['Plating by the point.', 'Broken modules your crew', 'fix for free, in flight.', 'The plans are under MODULES.'],
    bar:    ['Sit down, have a drink.', 'Hands looking for a berth', 'sit at the tables.', 'Pay the fee, they sign on.'],
    guns:   ['Boxed and ready.', 'Take one, it goes in your hold —', 'UNBOX & FIT a gun, ARM ▸ a hand.', 'He pays half for yours.'],
  };
  const PORT_WORDS = {
    military: 'Fleet yard: contraband is SEIZED, with a fine.',
    science:  'Research post: data cores and relics fetch a premium.',
    outpost:  'Frontier outpost: low prices, no questions.',
    general:  'Trade hub: fair prices across the board.',
  };

  /** What he quotes today, as [label, price] rows. */
  function todayPrices(key) {
    const s = _st, st = s?.stock ?? {};
    if (!s) return [];
    if (key === 'qm') {
      const rows = [];
      if (st.fuel > 0) rows.push(['He2, a unit', `${s.fuelCost(1)} CC`]);
      if (st.missiles > 0) rows.push(['missile', `${s.missileCost(1)} CC`]);
      if ((st.torpedoes ?? 0) > 0) rows.push(['torpedo', `${s.torpedoCost(1)} CC`]);
      if ((st.medkits ?? 0) > 0) rows.push([`medkit (${CARGO_ITEMS.medkit.stackMax} doses)`, `${s.medkitCost(1)} CC`]);
      Object.entries(st.rations ?? {}).filter(([, n]) => n > 0).forEach(([k]) =>
        rows.push([`${(typeof CARGO_ITEMS !== 'undefined' && CARGO_ITEMS[k]?.label) || k}, a meal`, `${s.rationCost(k, 1)} CC`]));
      if ((st.he3 ?? 0) > 0) rows.push(['He-3 ore', `${s.he3Cost(1)} CC`]);
      return rows;
    }
    if (key === 'clinic') {
      return [['a patient', `${s.constructor.CLINIC_EACH ?? 12} CC`],
              ['the virus, a head', s.type === 'science' ? '45 CC' : 'research posts only'],
              ['the ducts', s.offersFumigation ? `${s.constructor.FUMIGATE_BASE} + ${s.constructor.FUMIGATE_EACH} a head` : 'not done here']];
    }
    if (key === 'drydock') {
      return [['plating, a point', `${s.hullRepairCost(1)} CC`], ['in the yard', `${st.hullRepair ?? 0} HP`],
              ['new modules', `${(st.newModules ?? []).filter(m => !m.sold).length}`]];
    }
    if (key === 'guns') {
      return [...(st.weapons ?? []).filter(w => !w.sold).map(w => [w.def?.label ?? w.key, `${s.weaponCost(w)} CC`]),
              ...(st.sidearms ?? []).filter(a => !a.sold)                                  // update174
                .map(a => [`${(typeof CrewArms !== 'undefined' && CrewArms.labelOf?.(a.key, a.rar)) || a.key} (crew)`, `${s.sidearmCost?.(a.key, a.rar)} CC`])];
    }
    if (key === 'broker') {
      // what of YOURS he would pay most for
      const hold = _ship?.cargo?.items ?? [];
      return hold.map(it => [it.label, s.brokerPrice?.(it)]).filter(([, p]) => p != null)
        .sort((a, b) => b[1] - a[1]).slice(0, 7)
        .map(([l, p]) => [l, p === 0 ? 'seized' : `${p} CC`]);
    }
    return [];
  }

  /** The man behind the counter: his face, his name, a few words, today's prices. */
  function drawKeeper(ctx, key, R) {
    const i = STALLS.findIndex(s => s.key === key);
    if (i < 0 || !R) return;
    const s = STALLS[i];
    ctx.save();
    if (!_kpanel(ctx, R.x, R.y, R.w, R.h, s.col + '88')) {   // the kit's glass (update368)
      ctx.fillStyle = 'rgba(8,12,20,0.94)'; ctx.fillRect(R.x, R.y, R.w, R.h);
      ctx.strokeStyle = s.col + '88'; ctx.lineWidth = 1; ctx.strokeRect(R.x + 0.5, R.y + 0.5, R.w - 1, R.h - 1);
    }
    _tab(ctx, R.x, R.y, s.col);
    _text(ctx, s.name, R.x + 12, R.y + (_trimOn() ? 21 : 17), s.col, 13, 'left', 'bold');
    const v = vendor(i);
    const pc = (typeof CrewArt !== 'undefined' && CrewArt.portraitCanvas) ? CrewArt.portraitCanvas(v) : null;
    const size = Math.min(88, R.w - 24);
    let y = R.y + 30;
    if (pc) {
      ctx.fillStyle = s.suit; ctx.fillRect(R.x + R.w / 2 - size / 2, y, size, size);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(pc, R.x + R.w / 2 - size / 2, y, size, size);
      y += size + 16;
    }
    _text(ctx, `"${v.name}"`, R.x + R.w / 2, y, '#e8f4ff', 12, 'center');
    y += 18;
    const words = [...(KEEPER_WORDS[key] ?? [])];
    if (key === 'broker') words.push('', PORT_WORDS[_st?.type] ?? PORT_WORDS.general);
    // wrapped to the panel: a narrow screen leaves a narrow panel
    const per = Math.max(12, Math.floor((R.w - 20) / 6));
    const lines = [];
    words.forEach(l => {
      let cur = '';
      String(l).split(' ').forEach(w => {
        if (cur && (cur + ' ' + w).length > per) { lines.push(cur); cur = w; }
        else cur = cur ? cur + ' ' + w : w;
      });
      lines.push(cur);
    });
    lines.forEach(l => { _text(ctx, l, R.x + R.w / 2, y, '#9fb4d0', 10, 'center'); y += 13; });
    if (key === 'bar' && y < R.y + R.h - 40) {
      y += 10;
      _text(ctx, 'WHAT PEOPLE SAY', R.x + 12, y, s.col, 10, 'left', 'bold');
      y += 15;
      rumours(3).forEach(r => {
        let cur = '';
        const out = [];
        `"${r}"`.split(' ').forEach(w => { if (cur && (cur + ' ' + w).length > per) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; });
        out.push(cur);
        out.forEach(l => { if (y < R.y + R.h - 8) { _text(ctx, l, R.x + 12, y, '#c8d8f0', 10); y += 13; } });
        y += 6;
      });
    }
    const rows = todayPrices(key);
    if (rows.length && y < R.y + R.h - 30) {
      y += 8;
      _text(ctx, key === 'broker' ? 'WHAT HE WOULD PAY YOU' : key === 'guns' ? 'ON THE RACK' : 'TODAY', R.x + 12, y, s.col, 10, 'left', 'bold');
      y += 15;
      for (const [a, b] of rows) {
        if (y > R.y + R.h - 8) break;
        _text(ctx, String(a).slice(0, Math.floor((R.w - 80) / 6)), R.x + 12, y, '#c8d8f0', 10);
        _text(ctx, String(b), R.x + R.w - 12, y, '#ffd700', 10, 'right');
        y += 14;
      }
    }
    // the gunsmith also shows what you have bolted on, bay by bay
    if (key === 'guns' && _ship && y < R.y + R.h - 30) {
      y += 10;
      _text(ctx, 'YOUR MOUNTS', R.x + 12, y, s.col, 10, 'left', 'bold');
      y += 15;
      mountRows().forEach(([a, b]) => {
        if (y > R.y + R.h - 8) return;
        _text(ctx, a, R.x + 12, y, '#7a90a8', 10);
        _text(ctx, b, R.x + R.w - 12, y, b === 'empty' ? '#5a7090' : '#e8f4ff', 10, 'right');
        y += 14;
      });
    }
    ctx.restore();
    ctx.textAlign = 'left';
  }

  /** Your weapon bays and what is in each. */
  function mountRows() {
    const sh = _ship;
    if (!sh) return [];
    return sh.weaponRooms.map((r, i) => [`bay ${i + 1}`, sh.weapons[i]?.def?.label ?? 'empty']);
  }

  /** The receipt: what crossed the counters this visit, and the purse. */
  function drawLedger(ctx, R) {
    if (!R || !_st) return;
    const L = _st.ledger ?? [];
    ctx.save();
    if (!_kpanel(ctx, R.x, R.y, R.w, R.h, '#ffd70066')) {   // the kit's glass (update368)
      ctx.fillStyle = 'rgba(8,12,20,0.94)'; ctx.fillRect(R.x, R.y, R.w, R.h);
      ctx.strokeStyle = '#ffd70066'; ctx.lineWidth = 1; ctx.strokeRect(R.x + 0.5, R.y + 0.5, R.w - 1, R.h - 1);
    }
    _tab(ctx, R.x, R.y, '#ffd700');
    _text(ctx, 'THIS VISIT', R.x + 12, R.y + (_trimOn() ? 21 : 17), '#ffd700', 13, 'left', 'bold');
    let y = R.y + 42;
    if (!L.length) { _text(ctx, 'nothing has changed hands yet', R.x + 12, y, '#5a7090', 10); y += 14; }
    const room = Math.max(1, Math.floor((R.h - 120) / 14));
    const shown = L.slice(-room);
    if (L.length > shown.length) { _text(ctx, `… ${L.length - shown.length} earlier`, R.x + 12, y, '#5a7090', 10); y += 14; }
    const cut = Math.floor((R.w - 80) / 6);
    shown.forEach(e => {
      const what = `${e.qty > 1 ? e.qty + ' × ' : ''}${e.label}`;
      _text(ctx, what.length > cut ? what.slice(0, cut - 1) + '…' : what, R.x + 12, y, '#c8d8f0', 10);
      _text(ctx, `${e.cc > 0 ? '+' : ''}${e.cc} CC`, R.x + R.w - 12, y, e.cc >= 0 ? '#1aff8c' : '#ffd700', 10, 'right');
      y += 14;
    });
    const spent = L.reduce((n, e) => n + (e.cc < 0 ? -e.cc : 0), 0), got = L.reduce((n, e) => n + (e.cc > 0 ? e.cc : 0), 0);
    const by = R.y + R.h - 58;
    ctx.fillStyle = '#26324a'; ctx.fillRect(R.x + 12, by - 12, R.w - 24, 1);
    _text(ctx, 'spent', R.x + 12, by + 2, '#7a90a8', 10); _text(ctx, `${spent} CC`, R.x + R.w - 12, by + 2, '#ffd700', 11, 'right');
    _text(ctx, 'taken in', R.x + 12, by + 18, '#7a90a8', 10); _text(ctx, `${got} CC`, R.x + R.w - 12, by + 18, '#1aff8c', 11, 'right');
    const run = (typeof Save !== 'undefined') ? Save.getRun?.() : null;
    _text(ctx, 'in your purse', R.x + 12, by + 38, '#7a90a8', 10); _text(ctx, `${run?.scrap ?? 0} CC`, R.x + R.w - 12, by + 38, '#e8f4ff', 13, 'right', 'bold');
    ctx.restore();
    ctx.textAlign = 'left';
  }

  /* ── THE CRATER (update146) ────────────────────────────────
   * The bar is its own room: hands looking for a berth sit in three
   * booths, each with his card (the barracks card: face, rank, skills),
   * what his corporation does for you, his fee and SIGN ON. The barkeep
   * on the left has what people say; the receipt on the right. PortView
   * still moves no money: SIGN ON is reported, game.js hires.
   */
  const BOOTH = { x: 330, y: 74, w: 620, h: 168, gap: 12 };
  function boothRect(i) { return { x: BOOTH.x, y: BOOTH.y + i * (BOOTH.h + BOOTH.gap), w: BOOTH.w, h: BOOTH.h }; }
  function hireRect(i) { const b = boothRect(i); return { x: b.x + b.w - 196, y: b.y + b.h - 50, w: 180, h: 36 }; }
  const BAR_BACK = { x: 1100, y: 664, w: 160, h: 42 };
  /* THE BARMAN (update184 → update296). Mei sold a rumour here, at every port's bar; she keeps one café now, in
     Central Dome (jj 3.12 18:23: „Mei tylko w bazę") — the man behind this bar sends you home to her. */
  const BARMAN_PANEL = { x: 966, y: 484, w: 298, h: 112 };

  /** Why a hand cannot be signed on right now, or null when he can. */
  function hireBlock(i) {
    const item = _st?.stock?.crew?.[i];
    if (!item) return 'nobody';
    if (item.sold) return 'HIRED';
    if ((_st.crewRoomLeft?.(_ship) ?? 1) <= 0) return 'NO BUNK FREE';
    const fee = (_st.feeOf ? _st.feeOf(item) : _st.crewCost?.()) ?? 0, cc = (typeof Save !== 'undefined') ? (Save.getRun?.()?.scrap ?? 0) : 0;
    if (cc < fee) return `NEED ${fee - cc} MORE CC`;
    return null;
  }

  function _updateBar() {
    const mx = Input.mouse.x, my = Input.mouse.y;
    if (Input.isPressed?.('Escape')) return { act: 'back' };
    if (!Input.mouse.leftPressed) return null;
    const n = Math.min(3, _st.stock?.crew?.length ?? 0);
    for (let i = 0; i < n; i++) {
      const r = hireRect(i);
      if (Utils.pointInRect(mx, my, r.x, r.y, r.w, r.h) && !hireBlock(i)) { Audio.sfx?.uiClick?.(); return { act: 'hire', idx: i }; }
    }
    if (Utils.pointInRect(mx, my, BAR_BACK.x, BAR_BACK.y, BAR_BACK.w, BAR_BACK.h)) { Audio.sfx?.uiClick?.(); return { act: 'back' }; }
    return null;
  }

  function _paintBar(seed) {
    const base = _canvas(PW, PH);
    if (!base) return null;
    const g = base.getContext('2d'), rnd = _rng(seed ^ 0x5bd1e995);
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w | 0, h | 0); };
    // the room: dark purple walls, a long bar at the back, bottles, a round window on the moon
    R(0, 0, PW, PH, '#120c1a');
    for (let x = 0; x < PW; x += 24) { R(x, 0, 1, 300, '#0d0913'); R(x + 1, 0, 1, 300, '#1a1226'); }
    R(0, 300, PW, 60, '#1a1420');
    for (let y = 300; y < PH; y += 6) R(0, y, PW, 1, '#140f19');
    R(0, 300, PW, 2, '#2e2238');
    // the round window, under the bunk count where nothing covers it
    const wx = 560, wy = 286, wr = 32;
    g.fillStyle = '#05060f'; g.beginPath(); g.arc(wx, wy, wr, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 40; i++) { const a = rnd() * 7, d = rnd() * wr; R(wx + Math.cos(a) * d, wy + Math.sin(a) * d, 1, 1, rnd() > 0.7 ? '#ffffff' : '#6a78a8'); }
    g.save(); g.beginPath(); g.arc(wx, wy, wr, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#5d606b'; g.beginPath(); g.arc(wx, wy + wr + 26, wr + 12, 0, Math.PI * 2); g.fill();
    g.restore();
    g.strokeStyle = '#3a2c48'; g.lineWidth = 5; g.beginPath(); g.arc(wx, wy, wr, 0, Math.PI * 2); g.stroke();
    // the bar itself, along the bottom under the booths: bottles on a shelf, the counter, its neon
    const bx0 = 166, bx1 = 474;
    R(bx0, 312, bx1 - bx0, 2, '#3a2c20');
    for (let x = bx0 + 4; x < bx1 - 6; x += 7 + (rnd() * 4 | 0)) {
      const c = ['#ffb020', '#4dd8ff', '#ff5566', '#1aff8c', '#c06bff', '#d8d0c0'][rnd() * 6 | 0];
      const h = 6 + (rnd() * 5 | 0);
      R(x, 312 - h, 4, h, c + 'aa'); R(x + 1, 312 - h - 2, 2, 2, c);
    }
    R(bx0 - 6, 318, bx1 - bx0 + 12, 22, '#2a1c30'); R(bx0 - 6, 318, bx1 - bx0 + 12, 3, '#c06bff'); R(bx0 - 6, 321, bx1 - bx0 + 12, 1, '#5a3a6a');
    for (let x = bx0; x < bx1; x += 14) R(x, 326, 8, 10, '#22172a');
    for (let x = bx0 + 6; x < bx1; x += 26) { R(x, 340, 6, 3, '#3a2c48'); R(x + 2, 343, 2, 10, '#3a2c48'); R(x, 352, 6, 2, '#3a2c48'); }   // stools
    return { seed, base };
  }

  function _drawBar(ctx) {
    _zones = [];
    if (!_barScene || _barScene.seed !== (_st.seed ?? 0)) _barScene = _paintBar(_st.seed ?? 0) || { seed: _st.seed ?? 0 };
    ctx.save();
    ctx.fillStyle = '#0a0710'; ctx.fillRect(0, 0, W, H);
    const bg = _portBg('bar');                                 // update368: the painted bar, when GPT has drawn it
    if (bg) { ctx.imageSmoothingEnabled = true; ctx.drawImage(bg, 0, 0, W, H); }
    else { ctx.imageSmoothingEnabled = false; if (_barScene.base) ctx.drawImage(_barScene.base, 0, 0, W, H); }
    ctx.restore();
    // the bar at the top
    if (!_counterBand(ctx, 'bar', 'THE CRATER', `${String(_st.name ?? '').toUpperCase()} — the bar`, '#c06bff')) {
    ctx.fillStyle = 'rgba(8,5,12,0.85)'; ctx.fillRect(0, 0, W, 50);
    ctx.fillStyle = '#c06bff'; ctx.fillRect(0, 49, W, 1);
    _text(ctx, 'THE CRATER', 24, 24, '#c06bff', 20, 'left', 'bold');
    _text(ctx, `${String(_st.name ?? '').toUpperCase()} — the bar`, 24, 42, '#9a80b0', 11);
    const run = (typeof Save !== 'undefined') ? Save.getRun?.() : null;
    _text(ctx, `${run?.scrap ?? 0} CC`, 1250, 31, '#ffd700', 18, 'right', 'bold');
    }
    // the barkeep, and the receipt
    drawKeeper(ctx, 'bar', { x: 16, y: 66, w: 298, h: 530 });
    drawLedger(ctx, { x: 966, y: 66, w: 298, h: 330 });
    // bunks aboard
    const alive = (_ship?.crew ?? []).filter(c => !c.dead).length, room = _st.constructor?.CREW_ROOM ?? 8;
    if (!_kpanel(ctx, 966, 408, 298, 64, alive >= room ? '#ff556688' : '#4db8ff66')) {   // the kit's glass (update368)
      ctx.fillStyle = 'rgba(8,12,20,0.94)'; ctx.fillRect(966, 408, 298, 64);
      ctx.strokeStyle = alive >= room ? '#ff556688' : '#4db8ff66'; ctx.lineWidth = 1; ctx.strokeRect(966.5, 408.5, 297, 63);
    }
    _text(ctx, 'ABOARD', 978, 428, '#4db8ff', 11, 'left', 'bold');
    _text(ctx, `${alive} / ${room}`, 1252, 430, alive >= room ? '#ff5566' : '#e8f4ff', 16, 'right', 'bold');
    _text(ctx, alive >= room ? 'no bunk free — nobody else can sign on' : `${room - alive} bunk${room - alive === 1 ? '' : 's'} free`, 978, 456, alive >= room ? '#ff5566' : '#7a90a8', 10);
    // the barman — and where Mei is now (update296)
    {
      const P = BARMAN_PANEL, i = STALLS.findIndex(q => q.key === 'bar'), who = i >= 0 ? vendor(i) : null;
      if (!_kpanel(ctx, P.x, P.y, P.w, P.h, '#c06bff66')) {   // the kit's glass (update368)
        ctx.fillStyle = 'rgba(14,8,20,0.94)'; ctx.fillRect(P.x, P.y, P.w, P.h);
        ctx.strokeStyle = '#c06bff66'; ctx.lineWidth = 1; ctx.strokeRect(P.x + 0.5, P.y + 0.5, P.w - 1, P.h - 1);
      }
      _text(ctx, `"${who?.name ?? 'the barman'}"`, P.x + 12, P.y + 18, '#c06bff', 12, 'left', 'bold');
      _text(ctx, 'behind the bar', P.x + P.w - 12, P.y + 18, '#9a80b0', 10, 'right');
      const said = `"${(typeof Lore !== 'undefined' && Lore.BARMAN_ON_MEI) || 'Rumours? Ask Mei, in Central Dome.'}"`;
      const per = Math.floor((P.w - 24) / 6), out = [];
      let cur = '';
      said.split(' ').forEach(w => { if (cur && (cur + ' ' + w).length > per) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; });
      out.push(cur);
      out.slice(0, 5).forEach((l, k) => _text(ctx, l, P.x + 12, P.y + 40 + k * 14, '#d8c8e8', 10));
    }
    // the booths
    const list = (_st.stock?.crew ?? []).slice(0, 3);
    const fee = _st.crewCost?.() ?? 0;
    for (let i = 0; i < 3; i++) {
      const b = boothRect(i), item = list[i];
      if (!_kpanel(ctx, b.x, b.y, b.w, b.h, item && !item.sold ? '#c06bff66' : '#3a2c48')) {   // the kit's glass (update368)
        ctx.fillStyle = 'rgba(20,12,28,0.92)'; ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = item && !item.sold ? '#c06bff66' : '#3a2c48'; ctx.lineWidth = 1; ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
      }
      // the table edge along the bottom of the booth
      ctx.fillStyle = '#3a2830'; ctx.fillRect(b.x + 10, b.y + b.h - 10, b.w - 20, 6);
      ctx.fillStyle = '#5a4048'; ctx.fillRect(b.x + 10, b.y + b.h - 10, b.w - 20, 1);
      if (!item) {
        _text(ctx, i === 0 && !list.length ? 'Nobody is looking for a berth at this port.' : 'an empty booth', b.x + b.w / 2, b.y + b.h / 2, '#5a4a6a', 12, 'center');
        continue;
      }
      const m = item.member;
      if (typeof Renderer !== 'undefined' && Renderer.drawCrewCard) {
        Renderer.drawCrewCard(ctx, m, b.x + 14, b.y + 14, 'M', { w: 380, h: 66, skills: true, dim: !!item.sold });
      }
      const corp = (typeof CORP_DEFS !== 'undefined' && CORP_DEFS[m.race]) || {};
      const perk = (typeof CORP_PERK_TEXT !== 'undefined' && CORP_PERK_TEXT[m.race]) || 'Steady hand, no special training.';
      const words = (m.isRobot && typeof Robots !== 'undefined') ? Robots.describe(m) : `${corp.fullName || corp.label || m.race || ''}: ${perk}`;   // update257; the full name since update293
      let y = b.y + 100, cur = '';
      const per = 62;
      const lines = [];
      words.split(' ').forEach(w => { if (cur && (cur + ' ' + w).length > per) { lines.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; });
      lines.push(cur);
      lines.slice(0, 3).forEach(l => { _text(ctx, l, b.x + 16, y, '#b8a8cc', 10); y += 13; });
      // the fee and SIGN ON
      const fee1 = _st.feeOf ? _st.feeOf(item) : fee;
      _text(ctx, item.sold ? '' : `${fee1} CC`, b.x + b.w - 20, b.y + 34, '#ffd700', 16, 'right', 'bold');
      if (!item.sold) _text(ctx, item.robot ? 'price · a robot' : 'signing fee', b.x + b.w - 20, b.y + 50, '#7a6a8a', 10, 'right');
      const r = hireRect(i), why = hireBlock(i), can = !why;
      const hot = can && Utils.pointInRect(Input.mouse.x, Input.mouse.y, r.x, r.y, r.w, r.h);
      if (!_kbutton(ctx, r, can ? (item.robot ? 'BUY' : 'SIGN ON') : why, '#1aff8c', can, { main: true })) {
        ctx.fillStyle = hot ? 'rgba(26,255,140,0.18)' : can ? 'rgba(26,255,140,0.08)' : 'rgba(10,10,16,0.8)';
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = can ? '#1aff8c' : '#3a3a4a'; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
        _text(ctx, can ? (item.robot ? 'BUY' : 'SIGN ON') : why, r.x + r.w / 2, r.y + 23, can ? '#1aff8c' : '#6a6a7a', 12, 'center', 'bold');
      }
      if (can) _zones.push({ act: 'hire', arg: i, ...r });
    }
    // back to the promenade
    const bh = Utils.pointInRect(Input.mouse.x, Input.mouse.y, BAR_BACK.x, BAR_BACK.y, BAR_BACK.w, BAR_BACK.h);
    if (!_kbutton(ctx, BAR_BACK, '◀ BACK', '#c06bff')) {
      ctx.fillStyle = bh ? 'rgba(192,107,255,0.16)' : 'rgba(8,5,12,0.88)'; ctx.fillRect(BAR_BACK.x, BAR_BACK.y, BAR_BACK.w, BAR_BACK.h);
      ctx.strokeStyle = '#c06bff'; ctx.lineWidth = 1; ctx.strokeRect(BAR_BACK.x + 0.5, BAR_BACK.y + 0.5, BAR_BACK.w, BAR_BACK.h);
      _text(ctx, '◀ BACK', BAR_BACK.x + BAR_BACK.w / 2, BAR_BACK.y + 27, '#c06bff', 15, 'center');
    }
    _zones.push({ act: 'back', ...BAR_BACK });
    ctx.textAlign = 'left';
  }

  /* ── THE CLINIC AND THE DRYDOCK (update147) ─────────────────
   * Rooms like the bar: the keeper on the left, the receipt on the
   * right, ◀ BACK, and in the middle what the room is for. PortView
   * only says what was pressed — { act: 'svc', key, n } — and game.js
   * calls the station's own service, the one the old panel calls.
   */
  const ROOM = { x: 330, w: 620 };
  const SVC = {
    clinic:  { col: '#1aff8c', wall: '#0e1a16', line: '#16302a', title: 'CLINIC' },
    drydock: { col: '#4db8ff', wall: '#0c1420', line: '#16243a', title: 'DRYDOCK' },
  };
  function svcRect(i) { return { x: ROOM.x, y: 404 + i * 76, w: ROOM.w, h: 66 }; }
  function weldRect(i) { return { x: ROOM.x + 16 + i * 140, y: 492, w: 130, h: 40 }; }
  const MODULES_BTN = { x: ROOM.x + ROOM.w - 170, y: 492, w: 154, h: 40 };

  /** The crew the clinic sees, with what is wrong with each. */
  function patientRows() {
    const sh = _ship;
    if (!sh) return [];
    return sh.crew.filter(c => c.isPlayer && !c.dead).map(c => ({
      c, tag: c.virus ? 'VIRUS' : c.state === 'injured' ? 'DOWN' : c.infected ? 'PLAGUE' : c.hp < c.maxHp ? 'HURT' : 'fit',
    }));
  }

  /** The services the clinic offers him today, with why one cannot be had. */
  function clinicServices() {
    const s = _st, sh = _ship;
    if (!s || !sh) return [];
    const cc = (typeof Save !== 'undefined') ? (Save.getRun?.()?.scrap ?? 0) : 0;
    const pts = s.clinicPatients?.(sh) ?? [];
    const carriers = sh.crew.filter(c => !c.dead && c.virus);
    const vermin = (sh.pests ?? []).filter(p => p.alive);
    const out = [];
    const treat = s.clinicCost?.(sh) ?? 0;
    out.push({ key: 'treat', name: 'MEDICAL CLINIC', what: pts.length ? `${pts.length} patient${pts.length > 1 ? 's' : ''} — full heal, the downed back up, the plague cured` : 'every hand is fit',
               cost: treat, block: !pts.length ? 'NOBODY TO TREAT' : cc < treat ? `NEED ${treat - cc} MORE CC` : null, label: `TREAT ALL — ${treat} CC` });
    const q = s.quarantineCost?.(sh) ?? 0;
    out.push({ key: 'quarantine', name: 'QUARANTINE WARD', what: carriers.length ? `${carriers.length} carrying the void-spider virus: ${carriers.map(c => c.name).join(', ')}` : 'nobody carries the virus',
               cost: q, block: !carriers.length ? 'NOBODY CARRIES IT' : s.type !== 'science' ? 'RESEARCH POSTS ONLY' : cc < q ? `NEED ${q - cc} MORE CC` : null, label: `TREAT — ${q} CC` });
    const f = s.fumigationCost?.(sh) ?? 0;
    out.push({ key: 'fumigate', name: 'DUCT FUMIGATION', what: vermin.length ? `${vermin.length} in the ducts — egg cases stay, they are cargo` : 'your ducts are clean',
               cost: f, block: !vermin.length ? 'DUCTS CLEAN' : !s.offersFumigation ? 'NOT DONE HERE' : cc < f ? `NEED ${f - cc} MORE CC` : null, label: `CLEAR — ${f} CC` });
    return out;
  }

  /** The welds on offer: +1, +5, and all of it — what the yard can supply and the purse can pay for. */
  function weldOptions() {
    const s = _st, sh = _ship;
    if (!s || !sh) return [];
    const missing = sh.hullMax - sh.hull, cc = (typeof Save !== 'undefined') ? (Save.getRun?.()?.scrap ?? 0) : 0;
    const most = Math.min(missing, s.stock?.hullRepair ?? 0, Math.floor(cc / Math.max(1, s.hullRepairCost(1))));
    return [1, 5, most].filter((n, i, a) => n > 0 && n <= most && a.indexOf(n) === i)
      .map(n => ({ n, cost: s.hullRepairCost(n), label: n === most && most > 5 ? `ALL ${n} HP` : `+${n} HP` }));
  }

  function _updateRoom() {
    if (Input.isPressed?.('Escape')) return { act: 'back' };
    if (!Input.mouse.leftPressed) return null;
    const mx = Input.mouse.x, my = Input.mouse.y;
    for (const z of _zones) {
      if (!Utils.pointInRect(mx, my, z.x, z.y, z.w, z.h)) continue;
      Audio.sfx?.uiClick?.();
      if (z.act === 'svc') return { act: 'svc', key: z.arg.key, n: z.arg.n };
      if (z.act === 'modules') return { act: 'modules' };
      if (z.act === 'back') return { act: 'back' };
    }
    return null;
  }

  function _paintRoom(key, seed) {
    const base = _canvas(PW, PH);
    if (!base) return null;
    const g = base.getContext('2d'), S = SVC[key], rnd = _rng(seed ^ (key === 'clinic' ? 0x1234 : 0x9876));
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w | 0, h | 0); };
    R(0, 0, PW, PH, S.wall);
    if (key === 'clinic') {
      for (let y = 0; y < 300; y += 12) for (let x = (y / 12 % 2) * 6; x < PW; x += 12) R(x, y, 11, 11, '#101e19');
      R(0, 300, PW, 60, '#16241f'); for (let y = 300; y < PH; y += 8) R(0, y, PW, 1, '#13201b');
      // a bed and a scanner behind the panels, under the services
      R(170, 316, 120, 10, '#d8f0e6'); R(170, 326, 120, 4, '#5a7a70'); R(176, 330, 4, 18, '#3a4a46'); R(280, 330, 4, 18, '#3a4a46');
      R(300, 300, 30, 52, '#1c2e28'); R(304, 306, 22, 14, '#0a2018'); R(306, 309, 18, 2, '#1aff8c'); R(306, 313, 12, 2, '#1aff8c88');
      R(340, 310, 120, 6, '#d8f0e6'); R(340, 316, 120, 3, '#5a7a70');
    } else {
      // a dock bay: girders, floodlights, the cradle the hull sits in
      for (let x = 0; x < PW; x += 40) { R(x, 0, 4, 300, '#16243a'); for (let y = 0; y < 300; y += 20) { R(x, y, 40, 1, '#122034'); } }
      R(0, 300, PW, 60, '#121c2a'); for (let y = 300; y < PH; y += 6) R(0, y, PW, 1, '#0f1824');
      for (let i = 0; i < 4; i++) { const x = 190 + i * 90; R(x, 28, 10, 6, '#2a3a52'); g.fillStyle = 'rgba(180,220,255,0.05)'; g.beginPath(); g.moveTo(x, 34); g.lineTo(x - 50, 220); g.lineTo(x + 60, 220); g.fill(); }
      R(180, 200, 290, 6, '#2a3a52'); R(180, 200, 290, 1, '#4a5a72');
      R(200, 206, 8, 26, '#2a3a52'); R(442, 206, 8, 26, '#2a3a52');
      for (let i = 0; i < 30; i++) R(170 + rnd() * 300, 236 + rnd() * 60, 1, 1, rnd() > 0.5 ? '#ffd780' : '#4db8ff');
    }
    return { key, seed, base };
  }
  let _roomScene = null;

  function _drawRoom(ctx) {
    _zones = [];
    const key = _view, S = SVC[key];
    if (!_roomScene || _roomScene.key !== key || _roomScene.seed !== (_st.seed ?? 0)) _roomScene = _paintRoom(key, _st.seed ?? 0) || { key, seed: _st.seed ?? 0 };
    ctx.save();
    ctx.fillStyle = '#05070d'; ctx.fillRect(0, 0, W, H);
    const bg = _portBg(key);                                   // update368: the stall's painted room, when GPT has drawn it
    if (bg) { ctx.imageSmoothingEnabled = true; ctx.drawImage(bg, 0, 0, W, H); }
    else { ctx.imageSmoothingEnabled = false; if (_roomScene.base) ctx.drawImage(_roomScene.base, 0, 0, W, H); }
    ctx.restore();
    if (!_counterBand(ctx, key, S.title, `${String(_st.name ?? '').toUpperCase()} — ${key === 'clinic' ? 'the clinic' : 'the yard'}`, S.col)) {
    ctx.fillStyle = 'rgba(5,8,14,0.85)'; ctx.fillRect(0, 0, W, 50);
    ctx.fillStyle = S.col; ctx.fillRect(0, 49, W, 1);
    _text(ctx, S.title, 24, 24, S.col, 20, 'left', 'bold');
    _text(ctx, `${String(_st.name ?? '').toUpperCase()} — ${key === 'clinic' ? 'the clinic' : 'the yard'}`, 24, 42, '#7a90a8', 11);
    const run = (typeof Save !== 'undefined') ? Save.getRun?.() : null;
    _text(ctx, `${run?.scrap ?? 0} CC`, 1250, 31, '#ffd700', 18, 'right', 'bold');
    }
    drawKeeper(ctx, key, { x: 16, y: 66, w: 298, h: 530 });
    drawLedger(ctx, { x: 966, y: 66, w: 298, h: 330 });
    if (key === 'clinic') _drawClinic(ctx); else _drawDrydock(ctx);
    const bh = Utils.pointInRect(Input.mouse.x, Input.mouse.y, BAR_BACK.x, BAR_BACK.y, BAR_BACK.w, BAR_BACK.h);
    if (!_kbutton(ctx, BAR_BACK, '◀ BACK', S.col)) {
      ctx.fillStyle = bh ? S.col + '28' : 'rgba(5,8,14,0.88)'; ctx.fillRect(BAR_BACK.x, BAR_BACK.y, BAR_BACK.w, BAR_BACK.h);
      ctx.strokeStyle = S.col; ctx.lineWidth = 1; ctx.strokeRect(BAR_BACK.x + 0.5, BAR_BACK.y + 0.5, BAR_BACK.w, BAR_BACK.h);
      _text(ctx, '◀ BACK', BAR_BACK.x + BAR_BACK.w / 2, BAR_BACK.y + 27, S.col, 15, 'center');
    }
    _zones.push({ act: 'back', ...BAR_BACK });
    ctx.textAlign = 'left';
  }

  /* THE PORT'S WINDOWS IN THE KIT (update368, jj 18.12: „ich okna — to wszystko trzeba poprawić”): the panels on the
     kit's glass, the buttons the kit's plates; the old flat boxes when the kit is off (the old suites) or its art missing */
  const KIT = { on: true, head: true };      // `head`: the band, the signs and the talk in the finish of the windows (update394)
  const _kitOn = () => KIT.on && typeof UIKit !== 'undefined' && !!UIKit.panel && !!UIKit.button;
  /** The gold finish of update392 (js/uitrim.js): here its windows stand 8–12 px apart, so they wear its narrow frame. */
  const _trimOn = () => _kitOn() && typeof UITrim !== 'undefined' && UITrim.on();
  /** The coloured tab at a window's corner — under the finish the corner is gold already. */
  const _tab = (ctx, x, y, col, h = 24) => { if (_trimOn()) return; ctx.fillStyle = col; ctx.fillRect(x, y, 3, h); };
  /** A panel at x, y, w, h in the kit's glass, its rim in `col`'s hue. False when the kit is off — draw the old box. */
  function _kpanel(ctx, x, y, w, h, col) {
    if (!_kitOn()) return false;
    const m = /#([0-9a-f]{6})/i.exec(String(col ?? ''));
    UIKit.panel(ctx, x, y, w, h, { accent: m ? '#' + m[1] : '#4db8ff', glass: 0.9, tight: true });
    return true;
  }
  /** A button in the kit's plates. False when the kit is off. */
  function _kbutton(ctx, r, label, col, can = true, opts = {}) {
    if (!_kitOn()) return false;
    const hot = can && Utils.pointInRect(Input.mouse.x, Input.mouse.y, r.x, r.y, r.w, r.h);
    UIKit.button(ctx, r.x, r.y, r.w, r.h, label, { accent: col, state: !can ? 'disabled' : hot ? 'hover' : 'normal', ...opts });
    return true;
  }
  /** The stall's own painted backdrop (`room_bg_port_<key>`, GPT v62), or null. */
  function _portBg(key) {
    if (!_kitOn() || typeof Assets === 'undefined' || !Assets.has?.(`room_bg_port_${key}`)) return null;
    const im = Assets.get(`room_bg_port_${key}`);
    return im && im.width > 0 ? im : null;
  }
  function _button(ctx, r, label, can, col, zone) {
    if (_kbutton(ctx, r, label, col, can)) { if (can && zone) _zones.push({ ...zone, ...r }); return; }
    const hot = can && Utils.pointInRect(Input.mouse.x, Input.mouse.y, r.x, r.y, r.w, r.h);
    ctx.fillStyle = hot ? col + '30' : can ? col + '14' : 'rgba(10,10,16,0.8)'; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = can ? col : '#3a3a4a'; ctx.lineWidth = 1; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    _text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 4, can ? col : '#6a6a7a', 11, 'center', 'bold');
    if (can && zone) _zones.push({ ...zone, ...r });
  }

  function _drawClinic(ctx) {
    // the patients: every hand aboard, his card and what is wrong with him
    const rows = patientRows();
    const TAG = { VIRUS: '#ff2d44', DOWN: '#ff2d44', PLAGUE: '#3aff6a', HURT: '#ffd700', fit: '#5a7a70' };
    if (!_kpanel(ctx, ROOM.x, 66, ROOM.w, 326, '#1aff8c44')) {   // the kit's glass (update368)
      ctx.fillStyle = 'rgba(8,16,14,0.9)'; ctx.fillRect(ROOM.x, 66, ROOM.w, 326);
      ctx.strokeStyle = '#1aff8c44'; ctx.lineWidth = 1; ctx.strokeRect(ROOM.x + 0.5, 66.5, ROOM.w - 1, 325);
    }
    _text(ctx, 'ON THE WARD', ROOM.x + 14, 86, '#1aff8c', 12, 'left', 'bold');
    if (!rows.length) _text(ctx, 'nobody aboard', ROOM.x + ROOM.w / 2, 220, '#5a7a70', 12, 'center');
    rows.slice(0, 8).forEach((r, i) => {
      const x = ROOM.x + 12 + (i % 2) * 302, y = 98 + Math.floor(i / 2) * 72;
      if (typeof Renderer !== 'undefined' && Renderer.drawCrewCard) Renderer.drawCrewCard(ctx, r.c, x, y, 'M', { w: 294, h: 64, dim: r.tag === 'fit', skillStrip: true });
      ctx.fillStyle = 'rgba(5,8,14,0.9)'; ctx.fillRect(x + 294 - 56, y + 4, 52, 14);
      _text(ctx, r.tag, x + 294 - 30, y + 15, TAG[r.tag], 10, 'center', 'bold');
    });
    // the services
    clinicServices().forEach((v, i) => {
      const r = svcRect(i);
      if (!_kpanel(ctx, r.x, r.y, r.w, r.h, v.block ? '#2a3a36' : '#1aff8c66')) {   // the kit's glass (update368)
        ctx.fillStyle = 'rgba(8,16,14,0.92)'; ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = v.block ? '#2a3a36' : '#1aff8c66'; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      }
      _text(ctx, v.name, r.x + 14, r.y + 22, v.block ? '#7a9a90' : '#e8f4ff', 12, 'left', 'bold');
      const what = v.what.length > 64 ? v.what.slice(0, 63) + '…' : v.what;
      _text(ctx, what, r.x + 14, r.y + 42, '#9fb4b0', 10);
      _button(ctx, { x: r.x + r.w - 196, y: r.y + 14, w: 180, h: 38 }, v.block || v.label, !v.block, '#1aff8c', { act: 'svc', arg: { key: v.key } });
    });
  }

  function _drawDrydock(ctx) {
    const sh = _ship, s = _st;
    // the hull, in its cradle
    if (!_kpanel(ctx, ROOM.x, 66, ROOM.w, 338, '#4db8ff44')) {   // the kit's glass (update368)
      ctx.fillStyle = 'rgba(8,12,22,0.55)'; ctx.fillRect(ROOM.x, 66, ROOM.w, 338);
      ctx.strokeStyle = '#4db8ff44'; ctx.lineWidth = 1; ctx.strokeRect(ROOM.x + 0.5, 66.5, ROOM.w - 1, 337);
    }
    _text(ctx, 'IN THE CRADLE', ROOM.x + 14, 86, '#4db8ff', 12, 'left', 'bold');
    const art = sh?.hullArt?.(), roof = sh?.roofArt?.(), geom = sh?.hullArtGeometry?.();
    const box = art?.geom?.box ?? geom?.box;
    if (box) {
      const k = Math.min(1, 580 / box.w, 250 / box.h), w = box.w * k, h = box.h * k;
      const x = ROOM.x + (ROOM.w - w) / 2, y = 96 + (260 - h) / 2;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      if (art) { ctx.drawImage(art.img, x, y, w, h); if (roof) ctx.drawImage(roof.img, x, y, w, h); }
      else {
        ctx.translate(x - box.x * k, y - box.y * k); ctx.scale(k, k);
        ctx.fillStyle = '#2a4a70';
        (geom?.plate ?? []).concat(geom?.engines ?? [], geom?.prows ?? []).forEach(r => ctx.fillRect(r.x, r.y, r.w, r.h));
      }
      ctx.restore();
      // the damage, as scorch over the plate — more of it the more is missing
      const hurt = sh.hullMax ? 1 - sh.hull / sh.hullMax : 0;
      const rnd = _rng((s.seed ?? 0) ^ 77);
      for (let i = 0; i < Math.round(hurt * 24); i++) {
        ctx.fillStyle = `rgba(20,10,6,${0.45 + rnd() * 0.3})`;
        ctx.beginPath(); ctx.ellipse(x + rnd() * w, y + h * 0.2 + rnd() * h * 0.6, 6 + rnd() * 8, 3 + rnd() * 4, 0, 0, Math.PI * 2); ctx.fill();
        if (Math.sin(_t * 6 + i) > 0.7) { ctx.fillStyle = '#ffb24a'; ctx.fillRect(x + rnd() * w, y + h * 0.3 + rnd() * h * 0.4, 2, 2); }
      }
    }
    // the hull bar
    const hp = sh?.hull ?? 0, max = sh?.hullMax ?? 1, missing = max - hp;
    const col = hp < max * 0.34 ? '#ff2d44' : hp < max * 0.67 ? '#ffd700' : '#1aff8c';
    if (!_kpanel(ctx, ROOM.x, 412, ROOM.w, 136, '#4db8ff66')) {   // the kit's glass (update368)
      ctx.fillStyle = 'rgba(8,12,22,0.92)'; ctx.fillRect(ROOM.x, 412, ROOM.w, 136);
      ctx.strokeStyle = '#4db8ff66'; ctx.strokeRect(ROOM.x + 0.5, 412.5, ROOM.w - 1, 135);
    }
    _text(ctx, 'HULL', ROOM.x + 16, 436, '#7a90a8', 11, 'left', 'bold');
    _text(ctx, `${hp} / ${max}`, ROOM.x + ROOM.w - 16, 436, col, 13, 'right', 'bold');
    ctx.fillStyle = '#0a1018'; ctx.fillRect(ROOM.x + 16, 444, ROOM.w - 32, 10);
    ctx.fillStyle = col; ctx.fillRect(ROOM.x + 16, 444, (ROOM.w - 32) * hp / Math.max(1, max), 10);
    _text(ctx, missing ? `${missing} HP to weld · the yard has ${s.stock?.hullRepair ?? 0} HP of plate · ${s.hullRepairCost(1)} CC a point`
                       : 'the hull is sound — nothing to weld', ROOM.x + 16, 476, missing ? '#c8d8f0' : '#1aff8c', 10);
    const opts = weldOptions();
    opts.forEach((o, i) => _button(ctx, weldRect(i), `${o.label} — ${o.cost} CC`, true, '#1aff8c', { act: 'svc', arg: { key: 'weld', n: o.n } }));
    if (missing && !opts.length) {
      _text(ctx, (s.stock?.hullRepair ?? 0) <= 0 ? 'This yard has no plate left.' : `You cannot pay for a single point (${s.hullRepairCost(1)} CC).`, ROOM.x + 16, 516, '#ff5566', 11);
    }
    _button(ctx, MODULES_BTN, 'MODULES ▶', true, '#4db8ff', { act: 'modules' });
    const broken = (sh?.systems ?? []).filter(y => y.damagedLevels > 0);
    if (broken.length) _text(ctx, `damaged: ${broken.map(y => y.label).join(', ')} — your crew fix these for free, in flight`, ROOM.x + 16, 540, '#ffd700', 10);
  }

  /* ── THE PLANS: THE DRYDOCK'S MODULE YARD (update151) ─────────
   * jj: "okno upgrade modułów na stacji jest stare, przydałoby się coś
   * fajnego, aby to dobrze wyglądało i łatwo czytelne". The old panel
   * was a DOM blueprint of labelled boxes. This is a room like the
   * others: YOUR SHIP big and roofless, every module with its name and
   * its level in pips; the picked one's card on the right — its picture,
   * NOW → NEXT, and one big UPGRADE with its price; the new modules for
   * sale along the bottom, and the empty bays turn green when one is
   * picked. PortView says what was pressed — { act: 'plan', op, … } —
   * and game.js calls the station's own methods, the ones the old panel
   * called.
   */
  const PLAN = {
    stage:   { x: 16,  y: 62,  w: 846, h: 420 },
    card:    { x: 874, y: 62,  w: 390, h: 420 },
    sale:    { x: 16,  y: 494, w: 846, h: 212 },
    ledger:  { x: 874, y: 494, w: 390, h: 150 },
    reactor: { x: 874, y: 664, w: 210, h: 42 },
  };
  const PLAN_UP = { x: PLAN.card.x + 18, y: PLAN.card.y + 352, w: PLAN.card.w - 36, h: 50 };
  const PLAN_COL = { engines: '#1aff8c', weapons: '#ff7c20', shields: '#4db8ff', piloting: '#ffd700', oxygen: '#8fd4ff',
                     medbay: '#f2f6fa', reactor: '#ffb020', cloaking: '#cc44ff', autorepair: '#7dff9a', carbonite: '#9fe4ff',
                     artillery: '#ff5566', hangar: '#9fb8ff' };
  const PLAN_NAME = { engines: 'ENGINES', weapons: 'WEAPONS', shields: 'SHIELDS', piloting: 'COCKPIT', oxygen: 'O₂',
                      medbay: 'MEDBAY', reactor: 'REACTOR', cloaking: 'CLOAK', autorepair: 'REPAIR', carbonite: 'CARBONITE',
                      artillery: 'ARTILLERY', hangar: 'HANGAR' };
  let _plan = { sel: null, offer: null };

  function openPlans() {
    if (!_st || !_ship) return;
    /* THE REACTOR, PICKED (update185, jj: "zawsze reaktor wskazany do
       upgrade") — the first module from the top only when there is none. */
    const first = _ship.rooms.find(r => r.type === 'reactor') ?? _ship.rooms.find(r => r.type !== 'empty');
    _plan = { sel: first ? first.id : null, offer: null };
    _view = 'plans';
  }
  /** After a module went in: the offer is used up, the new module is the one picked. */
  function planDone(roomId) { _plan.offer = null; if (roomId != null) _plan.sel = roomId; }
  function planState() { return { sel: _plan.sel, offer: _plan.offer, sheet: _plan.sheet ?? 'modules', slot: _plan.slot ?? 0, page: _plan.page ?? 0 }; }
  const _purse = () => ((typeof Save !== 'undefined') ? (Save.getRun?.()?.scrap ?? 0) : 0);

  /** What is for sale today: the station's new modules this hull has not got, and a gun mount while it has room. */
  function planOffers() {
    const s = _st, sh = _ship;
    if (!s || !sh) return [];
    const out = [];
    (s.stock?.newModules ?? []).forEach((m, i) => {
      if (m.sold || sh.getSystem(m.type)) return;
      if (m.type === 'artillery' && !sh.roofHasRoom?.()) return;   // no socket on her roof for it (update262)
      const d = SYSTEM_DEFS[m.type] ?? {};
      out.push({ key: `m${i}`, kind: 'new', idx: i, type: m.type, label: d.label ?? m.type, line: d.description ?? '', cost: s.moduleCost(m), maxLevel: d.maxLevel ?? 1 });
    });
    if (sh.roofHasRoom ? sh.roofHasRoom() : sh.weaponModuleCount < 3) {   // one per socket on her roof (update262)
      out.push({ key: 'wpn', kind: 'wpn', type: 'weapons', label: `Weapon Mount ${sh.weaponModuleCount + 1}`,
                 line: 'A fresh gun mount — one weapon per module.', cost: s.weaponModuleCost(sh), maxLevel: SYSTEM_DEFS.weapons?.maxLevel ?? 8 });
    }
    return out;
  }

  /** A module's level as the player counts it: shields in layers, the reactor in power. */
  function planLevel(room) {
    if (!room || room.type === 'empty' || !_ship) return null;
    if (room.type === 'reactor') return { l: _ship.reactor.level, m: _ship.reactor.maxLevel };
    const sys = room.system;
    if (!sys) return null;
    if (room.type === 'shields' || room.type === 'hangar') return { l: Math.floor(sys.level / 2), m: Math.floor((sys.def?.maxLevel ?? 6) / 2) };
    return { l: sys.level, m: sys.def?.maxLevel ?? 8 };
  }

  /** NOW → NEXT: the numbers one more level changes. `next` is null at the top. */
  function planRows(room) {
    const L = planLevel(room);
    if (!L) return [];
    const top = L.l >= L.m, nx = (v) => (top ? null : v);
    const pct = (v) => `+${Math.round(v * 100)}%`;
    switch (room.type) {
      case 'reactor':  return [{ k: 'POWER', now: `${L.l}`, next: nx(`${L.l + 1}`) }];
      case 'hangar':   return [{ k: 'TIER (best Mk)', now: `${L.l}`, next: nx(`${L.l + 1}`) },
                               { k: 'POWER BARS', now: `${L.l * 2}`, next: nx(`${L.l * 2 + 2}`) }];
      case 'shields':  return [{ k: 'LAYERS', now: `${L.l}`, next: nx(`${L.l + 1}`) },
                               { k: 'POWER BARS', now: `${L.l * 2}`, next: nx(`${L.l * 2 + 2}`) }];
      case 'engines':  return [{ k: 'POWER BARS', now: `${L.l}`, next: nx(`${L.l + 1}`) },
                               { k: 'EVASION', now: pct(L.l * Ship.EVADE_ENGINE), next: nx(pct((L.l + 1) * Ship.EVADE_ENGINE)) }];
      case 'piloting': return [{ k: 'POWER BARS', now: `${L.l}`, next: nx(`${L.l + 1}`) },
                               { k: 'EVASION', now: pct(L.l * Ship.EVADE_PILOT), next: nx(pct((L.l + 1) * Ship.EVADE_PILOT)) }];
      case 'carbonite': return [{ k: 'SLABS', now: `${L.l}`, next: nx(`${L.l + 1}`) }];
      default:         return [{ k: 'POWER BARS', now: `${L.l}`, next: nx(`${L.l + 1}`) }];
    }
  }

  /** The one button on the card: what it does, what it costs, and why not. */
  function planUpgrade(room) {
    const s = _st, sh = _ship, L = planLevel(room);
    if (!s || !sh || !L) return null;
    const cc = _purse(), shut = s.refusal?.() || null;
    if (room.type === 'reactor') {
      const cost = s.reactorCost(sh);
      const block = shut || (L.l >= L.m ? 'MAX LEVEL' : !s.stock?.reactorUpgrade ? 'NOT DONE HERE' : cc < cost ? `NEED ${cost - cc} MORE CC` : null);
      return { op: 'reactor', cost, block, top: L.l >= L.m };
    }
    const cost = s.systemUpgradeCost(room.system);
    const block = shut || (L.l >= L.m ? 'MAX LEVEL' : cc < cost ? `NEED ${cost - cc} MORE CC` : null);
    return { op: 'upgrade', cost, block, top: L.l >= L.m };
  }

  /** The fighter of a hangar at the yard (update256): buy one for an empty bay, or the next Mk. */
  function planFighter(room) {
    const s = _st, sh = _ship, sys = room?.system;
    if (!s || !sh || !sys || typeof Fighters === 'undefined' || !s.fighterCost) return null;
    const cc = _purse(), shut = s.refusal?.() || null, mk = Fighters.markOf(sys), tier = Math.floor(sys.level / 2);
    if (Fighters.isLost(sys)) {
      const cost = s.fighterCost(sys);
      return { op: 'fighterBuy', cost, label: 'BUY A FIGHTER', sub: `Mk 1 — the bay is empty`, block: shut || (cc < cost ? `NEED ${cost - cc} MORE CC` : null) };
    }
    const cost = s.fighterUpgradeCost(sys);
    const block = shut || (mk >= 3 ? 'FIGHTER Mk 3 — TOP' : mk + 1 > tier ? `Mk ${mk + 1}: BAY TIER ${mk + 1} FIRST` : cc < cost ? `NEED ${cost - cc} MORE CC` : null);
    return { op: 'fighterUp', cost, label: `FIGHTER Mk ${mk + 1}`, sub: `now Mk ${mk} · bay tier ${tier}`, block };
  }

  /** Where the hull sits on the stage, and how big: one source for the picture and the clicks. */
  function _planFit() {
    const sh = _ship, S = PLAN.stage;
    const rx0 = Math.min(...sh.rooms.map(r => r.x)), ry0 = Math.min(...sh.rooms.map(r => r.y));
    const rx1 = Math.max(...sh.rooms.map(r => r.x + r.w)), ry1 = Math.max(...sh.rooms.map(r => r.y + r.h));
    const hb = sh.hullArtGeometry?.()?.box ?? { x: rx0 - 30, y: ry0 - 20, w: rx1 - rx0 + 60, h: ry1 - ry0 + 40 };
    const k = Math.min((S.w - 60) / hb.w, (S.h - 90) / hb.h);
    return { k, ox: S.x + (S.w - hb.w * k) / 2 - hb.x * k, oy: S.y + 40 + (S.h - 70 - hb.h * k) / 2 - hb.y * k };
  }
  /** A room of the ship, on the stage, in screen pixels. */
  function planRoomRect(roomId) {
    const room = _ship?.getRoomById?.(roomId);
    if (!room) return null;
    if (_blue()) return Blueprint.boxOf(_ship, room, BLUE.ship);      // on the drawing: her bay as she lies there (update409)
    const f = _planFit();
    return { x: f.ox + room.x * f.k, y: f.oy + room.y * f.k, w: room.w * f.k, h: room.h * f.k };
  }
  function planSaleRect(i, n) {
    const B = PLAN.sale, gap = 10, w = Math.min(196, Math.floor((B.w - 28 - gap * (n - 1)) / Math.max(1, n)));
    return { x: B.x + 14 + i * (w + gap), y: B.y + 34, w, h: 166 };
  }
  /** The key that welds the most the purse pays for, on the plans' ledger (the school's finger, update411); null when nothing can be welded. */
  function weldKey() { const n = weldOptions().length, L = PLAN.ledger; return n ? { x: L.x + 14 + (n - 1) * 122, y: L.y + 70, w: 114, h: 34 } : null; }
  function planRects() { return { ...PLAN, up: PLAN_UP, back: BAR_BACK }; }

  const _planBack = () => { _plan.offer = null; const to = _plan.back; _plan.back = null; return to ? { act: 'stall', key: to } : { act: 'back' }; };      // back to whoever sent him here (update409)
  function _updatePlans() {
    if (Input.isPressed?.('Escape')) {
      if (_plan.offer) { _plan.offer = null; return null; }
      return _planBack();                    // the plans ARE the drydock: out to the promenade (update185)
    }
    if (!Input.mouse.leftPressed) return null;
    const mx = Input.mouse.x, my = Input.mouse.y;
    for (const z of _zones) {
      if (!Utils.pointInRect(mx, my, z.x, z.y, z.w, z.h)) continue;
      Audio.sfx?.uiClick?.();
      if (z.act === 'back') return _planBack();
      if (z.act === 'plSheet') { if (z.arg === 'guns') { const b = _plan.back; openGuns(b); } else { _plan.sheet = 'modules'; _plan.offer = null; } return null; }
      if (z.act === 'plPage') { _plan.page = ((_plan.page ?? 0) + z.arg + _gunPages()) % _gunPages(); return null; }
      if (z.act === 'svc') return { act: 'svc', key: z.arg.key, n: z.arg.n };     // the weld (update185)
      if (z.act === 'plUp') return { act: 'plan', roomId: _plan.sel, ...z.arg };
      if (z.act === 'plReactor') return { act: 'plan', op: 'reactor' };
      if (z.act === 'plOffer') { _plan.offer = _plan.offer === z.arg ? null : z.arg; return null; }
      if (z.act === 'plRoom') {
        const room = _ship.getRoomById(z.arg);
        if (_plan.offer && room?.type === 'empty') return { act: 'plan', op: 'install', offer: _plan.offer, roomId: room.id };
        if (_plan.sheet === 'guns') { const b = _ship.weaponRooms.indexOf(room); if (b >= 0) { _plan.slot = b; _plan.sel = z.arg; } return null; }      // on the guns' sheet only the gun bays answer (update409)
        _plan.offer = null; _plan.sel = z.arg;
        return null;
      }
    }
    return null;
  }

  /* ── THE PUMP (update191, jj: "zbiornik musi być zatankowany tylko na
   * stacjach, w bazach") ── across the drydock's title bar: the air tank
   * and the He2 tank, their pips and litres, FILL for the price of what
   * is missing, and POUR HOLD — the bottles and cells in the hold go in
   * for nothing. `tankStripRects()` is the one geometry. */
  function tankStripRects() {
    return {
      air:  { x: 330, y: 8,  w: 300, h: 34 }, airFill: { x: 546, y: 12, w: 80, h: 26 },
      he2:  { x: 640, y: 8,  w: 300, h: 34 }, he2Fill: { x: 856, y: 12, w: 80, h: 26 },
      pour: { x: 950, y: 12, w: 130, h: 26 },
    };
  }
  function _drawTankStrip(ctx, sh, s, cc) {
    if (typeof Tanks === 'undefined' || !sh) return;
    const R = tankStripRects();
    const one = (kind, B, F) => {
      const col = kind === 'air' ? '#8fd4ff' : '#ff6b7a', f = Tanks.frac(sh, kind), low = f < TANKS.LOW;
      if (_trimOn()) UIKit.card(ctx, B.x, B.y, B.w, B.h, { accent: col });
      else {
      ctx.fillStyle = 'rgba(8,12,22,0.9)'; ctx.fillRect(B.x, B.y, B.w, B.h);
      ctx.strokeStyle = col + '66'; ctx.lineWidth = 1; ctx.strokeRect(B.x + 0.5, B.y + 0.5, B.w - 1, B.h - 1);
      }
      _text(ctx, kind === 'air' ? 'AIR' : 'He2', B.x + 10, B.y + 14, col, 11, 'left', 'bold');
      // the same gauges as on the console (update194): a dial for the air, a sight glass for the He2
      if (kind === 'air') Tanks.drawDial(ctx, B.x + 56, B.y + 17, 12, f, { leak: Tanks.leakRate(sh, kind) > 0 });
      else Tanks.drawSight(ctx, B.x + 40, B.y + 6, 34, 22, f, _t, { leak: Tanks.leakRate(sh, kind) > 0 });
      _text(ctx, `${Math.round(Tanks.litres(sh, kind))} / ${Math.round(Tanks.capLitres(sh, kind))} L`, B.x + 84, B.y + 22, low ? '#ffb020' : '#c8d8f0', 10);
      const r = s.tankRefill?.(sh, kind) ?? { units: 0, cost: 0 };
      const can = r.units > 0 && cc >= r.cost && !s.refusal?.();
      _button(ctx, F, r.units <= 0 ? 'FULL' : `FILL ${r.cost} CC`, can, col, { act: 'svc', arg: { key: kind === 'air' ? 'tankAir' : 'tankHe2', n: 1 } });
    };
    one('air', R.air, R.airFill);
    one('he2', R.he2, R.he2Fill);
    const h = Tanks.inHold(sh), any = (h.he2 > 0 && Tanks.space(sh, 'he2') >= 1) || (h.air > 0 && Tanks.space(sh, 'air') >= 1);
    _button(ctx, R.pour, h.he2 || h.air ? 'FROM HOLD — FREE' : 'HOLD: NONE', any, '#1aff8c', { act: 'svc', arg: { key: 'pour', n: 1 } });
  }

  /* ══ THE SAME YARD ON BLUE PAPER (update409, js/blueprint.js; jj 31.12: „jak robię upgrade modułów, okno przerobimy na blueprinty" and „w stacjach mount broni jest stare okno") ══
     One drawing with two sheets: MODULES — what the plans have shown since update151 — and GUNS, which was a window of the old station panel. The rules are the station's own, as before:
     this says what was pressed. `_plan.sheet`: 'modules' | 'guns'; `_plan.slot`: the gun bay picked. */
  const _blue = () => typeof Blueprint !== 'undefined' && Blueprint.LOOK.on && typeof document !== 'undefined';
  const BLUE = { all: { x: 0, y: 50, w: 1280, h: 670 }, ship: { x: 40, y: 104, w: 798, h: 350 }, tabs: [{ key: 'modules', name: 'MODULES', x: 24, y: 70, w: 158, h: 24 }, { key: 'guns', name: 'GUNS', x: 188, y: 70, w: 138, h: 24 }], per: 6 };
  const HOUSE = () => (typeof Iso !== 'undefined' && Iso.HULLS[_ship?.layoutKey]?.house) || 'terra';
  /** The gunsmith's way in: straight to the sheet with her guns (`back`: to his counter, not to the promenade). */
  function openGuns(back = null) { openPlans(); if (!_ship) return; _plan.sheet = 'guns'; _plan.slot = Math.max(0, _ship.weaponRooms.findIndex((r, i) => !_ship.weapons[i])); _plan.sel = _ship.weaponRooms[_plan.slot]?.id ?? _plan.sel; _plan.back = back; }
  /** What lies under the drawing on the guns' sheet: the crates in the hold first, then his stock. */
  function gunCards() {
    const sh = _ship, s = _st; if (!sh || !s) return []; const L = (sh.cargo?.items ?? []).filter(it => it.def?.kind === 'weapon' && it.meta).map(it => ({ from: 'hold', it, key: it.meta, price: Math.floor((WEAPON_DEFS[it.meta]?.cost ?? 20) * 0.5) }));
    (s.stock?.weapons ?? []).forEach((item, idx) => { if (!item.sold) L.push({ from: 'stock', idx, key: item.key, price: s.weaponCost(item) }); }); return L;
  }
  const _gunPages = () => Math.max(1, Math.ceil(gunCards().length / BLUE.per));
  /** …those on the page that is open. */
  function gunPage() { _plan.page = Math.min(_plan.page ?? 0, _gunPages() - 1); return gunCards().slice(_plan.page * BLUE.per, (_plan.page + 1) * BLUE.per); }
  /** Which bay takes the gun `key`: the one picked, if it is free and fits; else the first that does; -1 none. */
  function gunBay(key) { const sh = _ship, i = _plan.slot ?? 0; if (sh.weaponRooms[i] && !sh.weapons[i] && sh.bayTakes(sh.weaponRooms[i], key)) return i; return sh.freeBayFor(key); }

  function _drawBlue(ctx) {
    _zones = []; const B = Blueprint, K = B.LOOK, sh = _ship, s = _st, cc = _purse(), guns = _plan.sheet === 'guns', hot = (r) => Utils.pointInRect(Input.mouse.x, Input.mouse.y, r.x, r.y, r.w, r.h), T = (t, x, y, o) => B.text(ctx, t, x, y, o);
    const offers = planOffers(), offer = guns ? null : offers.find(o => o.key === _plan.offer) ?? null, pulse = 0.5 + 0.5 * Math.sin(_t * 4); if (_plan.offer && !offer) _plan.offer = null;
    ctx.fillStyle = '#060a12'; ctx.fillRect(0, 0, W, H); B.paper(ctx, BLUE.all);
    if (!_counterBand(ctx, 'drydock', 'DRYDOCK', `${String(s.name ?? '').toUpperCase()} — modules and the hull`, '#4db8ff')) { ctx.fillStyle = 'rgba(5,8,14,0.9)'; ctx.fillRect(0, 0, W, 50); T('DRYDOCK', 24, 26, { size: 20, b: 1 }); T(`${cc} CC`, 1250, 31, { size: 18, b: 1, col: '#ffd700', align: 'right' }); }
    _drawTankStrip(ctx, _ship, s, cc);
    const key = (r, label, col, can, zone, o = {}) => { UIKit.button(ctx, r.x, r.y, r.w, r.h, label, { accent: col, state: !can ? 'disabled' : hot(r) ? 'hover' : 'normal', size: 13, ...o }); if (can && zone) _zones.push({ ...zone, ...r }); };
    const wrap = (t, x, y, w, col, px = 11, lines = 3) => { if (typeof RichText === 'undefined') { T(String(t), x, y, { col, size: px }); return y + px + 5; } const L = RichText.layout(ctx, RichText.auto(String(t)), w, { size: px, col, lineH: px + 5 }), more = L.lines.length > lines, last = L.lines[lines - 1]; if (more && last) last.items.push({ t: '…', col, x: last.w + 1, w: px * 0.6 }); L.lines = L.lines.slice(0, lines); L.h = L.lines.length * L.lh; RichText.drawLayout(ctx, L, x, y - px); return y + L.h; };

    // ── HER ──
    const S = PLAN.stage, R = BLUE.ship, selRoom = sh.getRoomById(_plan.sel), inks = offer ? [] : selRoom ? [selRoom] : [], empties = sh.rooms.filter(r => r.type === 'empty').length;
    B.field(ctx, S, null); B.projector(ctx, { x: S.x + 6, y: S.y + 8, w: S.w - 12, h: S.h - 44 }, _t); BLUE.tabs.forEach(q => { const on = (q.key === 'guns') === guns; UIKit.button(ctx, q.x, q.y, q.w, q.h, q.name, { accent: on ? '#f0c869' : '#4db8ff', state: on ? 'pressed' : hot(q) ? 'hover' : 'normal', size: 11, on }); if (!on) _zones.push({ act: 'plSheet', arg: q.key, x: q.x, y: q.y, w: q.w, h: q.h }); });
    T(offer ? `click a green bay: the ${offer.label} goes in there` : guns ? 'YOUR SHIP — PICK A GUN BAY' : 'YOUR SHIP — PICK A MODULE', S.x + S.w - 14, S.y + 24, { size: 12, b: 1, col: offer ? K.green : K.ink, align: 'right' });
    B.ship(ctx, sh, R, inks, _t);
    const name = (room) => `${PLAN_NAME[room.type] ?? room.type.toUpperCase()}${room.type === 'weapons' ? ` ${sh.weaponRooms.indexOf(room) + 1}` : ''}`;
    sh.rooms.forEach(room => {
      const P = B.poly(sh, room, R), r = B.boxOf(sh, room, R), on = room.id === _plan.sel && !offer, bay = sh.weaponRooms.indexOf(room), dull = guns && bay < 0, lean = (P[1].y - P[0].y) / Math.max(1, P[1].x - P[0].x), empty = room.type === 'empty';
      const edge = (col, w, dash) => { ctx.save(); B.path(ctx, P); ctx.strokeStyle = col; ctx.lineWidth = w; if (dash) ctx.setLineDash(dash); ctx.stroke(); ctx.restore(); };
      if (empty && offer) { ctx.save(); B.path(ctx, P); ctx.fillStyle = `rgba(93,255,176,${0.12 + 0.16 * pulse})`; ctx.fill(); ctx.restore(); edge(K.green, 2, [6, 4]); }
      else if (on) { edge(K.gold, 2); edge('rgba(255,215,106,0.25)', 7); } else if (!dull) edge(hot(r) ? '#ffffff' : 'rgba(207,233,255,0.55)', hot(r) ? 1.6 : 1, empty ? [4, 4] : null);
      if (dull) return;
      /* what it is, written along the deck under it, leaning as she does */
      const L = planLevel(room), col = empty ? (offer ? K.green : K.dim) : on ? K.gold : K.ink; ctx.save(); ctx.transform(1, lean, 0, 1, P[3].x, P[3].y);
      const gun = guns && bay >= 0 ? sh.weapons[bay] : null, tag = empty ? (offer ? 'INSTALL HERE' : 'EMPTY BAY') : guns ? `BAY ${bay + 1}` : name(room), w = r.w - 6; ctx.fillStyle = 'rgba(6,10,18,0.84)'; ctx.fillRect(3, -21, w, 19); ctx.fillStyle = col; ctx.fillRect(3, -21, 2, 19); T(tag, 9, -12.5, { size: 9, b: 1, col });
      if (guns && !empty) T(gun ? gun.label : 'empty', 9, -4, { size: 9, col: gun ? K.green : K.dim }); else if (L) { B.levels(ctx, 9, -9, w - 12, 5, L.l, L.m, on ? K.gold : K.light, _t, false); if (L.l >= L.m) T('MAX', w, -12.5, { size: 8, b: 1, col: K.gold, align: 'right' }); } ctx.restore();
    });
    { const xs = sh.rooms.flatMap(r => B.poly(sh, r, R)).map(p => p.x); B.measure(ctx, Math.min(...xs), Math.max(...xs), S.y + S.h - 28, `${String((typeof SHIP_CATALOG !== 'undefined' ? SHIP_CATALOG[sh.layoutKey]?.label : null) ?? sh.name ?? 'SHIP').toUpperCase()} · ${sh.rooms.length} BAYS`); }
    T(`REACTOR ${sh.reactor.level} power · ${empties} empty bay${empties === 1 ? '' : 's'} · hull ${sh.hull}/${sh.hullMax}`, S.x + 14, S.y + S.h - 9, { size: 10, col: K.dim });

    // ── THE CARD ──
    const C = PLAN.card, A = { x: C.x + 22, y: C.y + 46, w: C.w - 44, h: 150 }, yard = (typeof artYard === 'function') ? artYard(sh.layoutKey) : null, flat = (type) => (g, w, h) => { if (typeof drawModuleCard === 'function' && drawModuleCard(g, type, yard, 0, (h - w / 2) / 2, w, w / 2)) return; const i = typeof moduleArt === 'function' ? moduleArt(type, yard) : null; if (i) g.drawImage(i, 0, (h - w / 2) / 2, w, w / 2); };
    const from = offer ? null : selRoom ? B.poly(sh, selRoom, R) : null; if (from) B.leader(ctx, [[from[1].x, (from[1].y + from[2].y) / 2], [S.x + S.w - 26, C.y + 40], [C.x, C.y + 40]], 'rgba(255,215,106,0.75)');      // from the bay to what is written of it
    if (guns) _blueGun(ctx, { B, K, T, C, A, key, wrap, hot });
    else if (offer) {
      const can = cc >= offer.cost; B.field(ctx, C, `NEW: ${offer.label.toUpperCase()}`, { head: K.green, note: 'LEVEL 1', noteCol: K.ink }); B.projector(ctx, { x: A.x + 16, y: A.y + 4, w: A.w - 32, h: A.h + 12 }, _t, 0.5); B.module(ctx, HOUSE(), offer.type, A, 0, 1, _t, flat(offer.type));
      wrap(offer.line, C.x + 18, C.y + 224, C.w - 36, K.ink); T('NEEDS', C.x + 18, C.y + 292, { size: 10, b: 1, col: K.dim }); T(empties ? 'an empty bay — click a green one on your ship' : 'an empty bay — and this hull has none', C.x + 78, C.y + 292, { col: empties ? K.green : K.red });
      T('LEVELS', C.x + 18, C.y + 314, { size: 10, b: 1, col: K.dim }); T(`starts at 1 · up to ${offer.maxLevel}, upgraded here`, C.x + 78, C.y + 314); key(PLAN_UP, !empties ? 'NO EMPTY BAY' : can ? `PICK A GREEN BAY  ·  ${offer.cost} CC` : `NEED ${offer.cost - cc} MORE CC`, '#1aff8c', can && !!empties, null, { size: 15, on: true, icon: can && empties ? 'arrow' : 'padlock', sub: 'ESC puts the plans back' });
    } else if (selRoom && selRoom.type !== 'empty') {
      const L = planLevel(selRoom), label = selRoom.type === 'reactor' ? 'Reactor' : (selRoom.system?.label ?? selRoom.type), up = planUpgrade(selRoom), can = up && !up.block; B.field(ctx, C, label.toUpperCase(), { head: K.gold, note: `LEVEL ${L.l} / ${L.m}`, noteCol: K.ink });
      B.projector(ctx, { x: A.x + 16, y: A.y + 4, w: A.w - 32, h: A.h + 12 }, _t, 0.5); B.module(ctx, HOUSE(), selRoom.type, A, L.l, L.m, _t, flat(selRoom.type)); T('LEVEL', C.x + 18, C.y + 222, { size: 10, b: 1, col: K.dim }); B.levels(ctx, C.x + 78, C.y + 213, C.w - 96, 9, L.l, L.m, K.gold, _t);
      const rows = planRows(selRoom); T('NOW', C.x + 210, C.y + 246, { size: 9, b: 1, col: K.dim, align: 'center' }); T('NEXT', C.x + 320, C.y + 246, { size: 9, b: 1, col: K.dim, align: 'center' });
      rows.forEach((row, i) => { const y = C.y + 266 + i * 24; ctx.fillStyle = K.faint; ctx.fillRect(C.x + 18, y + 6, C.w - 36, 0.7); T(row.k, C.x + 22, y, { b: 1 }); T(row.now, C.x + 210, y, { size: 13, b: 1, align: 'center' }); T('→', C.x + 265, y, { size: 13, b: 1, align: 'center', col: row.next ? K.gold : K.dim }); T(row.next ?? '—', C.x + 320, y, { size: 13, b: 1, align: 'center', col: row.next ? K.gold : K.dim }); });
      let y = C.y + 272 + rows.length * 24; if (selRoom.type === 'weapons' || selRoom.type === 'artillery') { const g = sh.weapons[sh.weaponRooms.indexOf(selRoom)]; T(g ? `mounted: ${g.label} · ${g.powerCost} power` : 'empty mount — see GUNS above', C.x + 18, y, { col: g ? K.green : K.dim, size: 10 }); y += 16; }
      wrap(selRoom.type === 'reactor' ? 'Powers every module: 1 power per level. Hits knock out power.' : (selRoom.system?.def?.description ?? ''), C.x + 18, y, C.w - 36, K.dim, 10, 2);
      const hangar = selRoom.type === 'hangar' && typeof Fighters !== 'undefined', U = hangar ? { ...PLAN_UP, w: PLAN_UP.w / 2 - 4 } : PLAN_UP;
      key(U, up?.top ? 'MAX LEVEL' : can ? `${hangar ? 'BAY' : 'UPGRADE'}  ▶  ${up.cost} CC` : up?.block ?? '—', '#ffd700', !!can, can ? { act: 'plUp', arg: { op: up.op } } : null, { main: !!can, size: hangar ? 13 : 16, icon: up?.top ? 'check' : can ? 'upgrade' : 'padlock', sub: up?.top ? 'nothing more a yard can do' : can ? `${cc} CC → ${cc - up.cost} CC after` : `${up?.cost ?? 0} CC` });
      if (hangar) { const F = { ...PLAN_UP, x: PLAN_UP.x + PLAN_UP.w / 2 + 4, w: PLAN_UP.w / 2 - 4 }, fp = planFighter(selRoom), fc = fp && !fp.block; key(F, fp ? (fc ? `${fp.label}  ${fp.cost} CC` : fp.block) : '—', '#9fb8ff', !!fc, fc ? { act: 'plUp', arg: { op: fp.op } } : null, { size: 12, sub: fp?.sub ?? '' }); }
    } else { B.field(ctx, C, selRoom ? 'EMPTY BAY' : 'PICK A MODULE'); wrap(selRoom ? 'Nothing fitted here. Pick a new module below, then click this bay to have it fitted.' : 'Click any module on your ship to see what one more level gives.', C.x + 18, C.y + 226, C.w - 36, K.ink); }

    // ── WHAT CAN GO IN ──
    if (guns) _blueRack(ctx, { B, K, T, key, wrap, hot, cc }); else {
      const Q = PLAN.sale, n = Math.min(offers.length, 6); B.field(ctx, Q, offers.length ? `NEW MODULES — ${offers.length} FOR SALE` : 'NEW MODULES', { head: K.green, note: offers.length ? 'pick one, then a green bay on your ship' : '' }); if (!offers.length) T('Nothing new in stock here.', Q.x + Q.w / 2, Q.y + 120, { size: 12, col: K.dim, align: 'center' });
      offers.slice(0, n).forEach((o, i) => { const r = planSaleRect(i, n), sel = o.key === _plan.offer, can = cc >= o.cost, a = { x: r.x + 8, y: r.y + 7, w: r.w - 16, h: 50 }; ctx.fillStyle = sel ? 'rgba(93,255,176,0.14)' : can && hot(r) ? 'rgba(111,227,255,0.12)' : 'rgba(8,12,22,0.72)'; ctx.fillRect(r.x, r.y, r.w, r.h); ctx.strokeStyle = sel ? K.green : K.faint; ctx.lineWidth = 1; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
        B.module(ctx, HOUSE(), o.type, a, sel || (can && hot(r)) ? 1 : 0, 1, 0, flat(o.type)); T(o.label.toUpperCase(), r.x + 10, r.y + 71, { size: 12, b: 1 }); wrap(o.line, r.x + 10, r.y + 85, r.w - 18, K.dim, 9, 4); key({ x: r.x + 10, y: r.y + 133, w: r.w - 20, h: 24 }, sel ? 'PICKED' : can ? `BUY — ${o.cost} CC` : `${o.cost} CC — need more`, '#1aff8c', can, null, { size: 12, on: sel, icon: sel ? 'check' : can ? 'cart' : 'padlock' }); if (can) _zones.push({ act: 'plOffer', arg: o.key, ...r }); }); }

    // ── the hull and its weld, the reactor, BACK ──
    { const L = PLAN.ledger, hp = sh.hull ?? 0, max = sh.hullMax ?? 1, missing = max - hp, col = hp < max * 0.34 ? '#ff5566' : hp < max * 0.67 ? K.gold : K.green, opts = weldOptions(), broken = (sh.systems ?? []).filter(y => y.damagedLevels > 0); B.field(ctx, L, 'HULL — REPAIR', { note: `${hp} / ${max}`, noteCol: col }); B.levels(ctx, L.x + 14, L.y + 30, L.w - 28, 12, hp, Math.min(max, 60), col, _t, false);
      T(missing ? `${missing} HP to weld · ${s.stock?.hullRepair ?? 0} HP of plate here · ${s.hullRepairCost(1)} CC a point` : 'the hull is sound — nothing to weld', L.x + 14, L.y + 58, { size: 10, col: missing ? K.ink : K.green });
      opts.forEach((o, i) => key({ x: L.x + 14 + i * 122, y: L.y + 70, w: 114, h: 34 }, `${o.label} — ${o.cost} CC`, '#1aff8c', true, { act: 'svc', arg: { key: 'weld', n: o.n } }, { size: 11 })); if (missing && !opts.length) T((s.stock?.hullRepair ?? 0) <= 0 ? 'This yard has no plate left.' : `You cannot pay for a point (${s.hullRepairCost(1)} CC).`, L.x + 14, L.y + 88, { col: K.red });
      if (broken.length) T(`damaged: ${broken.map(y => y.label).join(', ')} — crew fix these free`.slice(0, 62), L.x + 14, L.y + 128, { size: 9, col: K.gold }); }
    const rc = s.reactorCost(sh), rTop = sh.reactor.level >= sh.reactor.maxLevel, rCan = !rTop && !s.refusal?.() && !!s.stock?.reactorUpgrade && cc >= rc; key(PLAN.reactor, rTop ? 'REACTOR AT MAX' : `REACTOR +1 — ${rc} CC`, '#ffb020', rCan, { act: 'plReactor' });
    key(BAR_BACK, '◀ BACK', '#4db8ff', true, { act: 'back' }); sh.rooms.forEach(room => _zones.push({ act: 'plRoom', arg: room.id, ...planRoomRect(room.id) })); ctx.textAlign = 'left';
  }
  /** The gun in the bay that is picked, or what an empty one waits for. */
  function _blueGun(ctx, { B, K, T, C, A, key, wrap }) {
    const sh = _ship, i = _plan.slot ?? 0, room = sh.weaponRooms[i], g = sh.weapons[i], lvl = room?.system?.level ?? 1; if (!room) { B.field(ctx, C, 'NO GUN BAY'); wrap('This hull has no gun bay. MODULES sells a WEAPON MOUNT for an empty bay.', C.x + 18, C.y + 226, C.w - 36, K.ink); return; }
    B.field(ctx, C, `BAY ${i + 1} — ${(g?.label ?? 'EMPTY').toUpperCase()}`, { head: K.gold, note: `BAY LEVEL ${lvl}`, noteCol: K.ink }); if (!g) { ctx.save(); ctx.strokeStyle = K.dim; ctx.setLineDash([6, 5]); ctx.strokeRect(A.x + 30.5, A.y + 20.5, A.w - 61, A.h - 41); ctx.restore(); T('no gun in it', A.x + A.w / 2, A.y + A.h / 2 + 4, { size: 13, col: K.dim, align: 'center' }); wrap(gunCards().some(c => c.from === 'hold') ? 'Click FIT on a gun from your hold below.' : 'Buy a gun below: it goes straight into a free bay.', C.x + 18, C.y + 226, C.w - 36, K.ink); return; }
    _gunPic(ctx, g.defKey, A); const def = WEAPON_DEFS[g.defKey] ?? {}, short = (def.powerCost ?? 1) > lvl; _gunLines(ctx, def, C.x + 22, C.y + 222, C.w - 44, T, K); wrap(def.description ?? '', C.x + 18, C.y + 290, C.w - 36, K.dim, 10, 2);
    T(short ? `⚠ needs bay level ${def.powerCost}: it will never fire here` : `bay level ${lvl} feeds it: it needs ${def.powerCost ?? 1}`, C.x + 18, C.y + 338, { col: short ? K.red : K.green, b: short }); key(PLAN_UP, 'UNINSTALL → HOLD', '#ffb020', true, { act: 'plUp', arg: { op: 'gunOff', slot: i } }, { size: 15, icon: 'arrow', sub: 'boxed into your hold' });
  }
  /** Her gun as it stands on the roof, in lines and in colour over them. */
  function _gunPic(ctx, k, A) { const G = typeof Iso !== 'undefined' && Iso.gunCard ? Iso.gunCard(HOUSE(), k) : null; ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; if (G) { const s = Math.min(A.w / G.w, A.h / G.h); ctx.drawImage(G.img, G.x, G.y, G.w, G.h, A.x + (A.w - G.w * s) / 2, A.y + (A.h - G.h * s) / 2, G.w * s, G.h * s); } else Renderer.drawWeaponIcon?.(ctx, k, A.x + A.w * 0.1, A.y + A.h * 0.1, A.w * 0.8, A.h * 0.8); ctx.restore(); }
  /** What it does, two by two. */
  function _gunLines(ctx, d, x, y, w, T, K, size = 11, step = 18) { const L = [['DAMAGE', d.damage ?? 0], ['SHOTS', d.projectiles ?? d.shots ?? 1], ['CHARGE', `${d.chargeTime ?? '—'} s`], ['POWER', d.powerCost ?? 1]]; L.forEach(([k, v], i) => { const X = x + (i % 2) * w / 2, Y = y + Math.floor(i / 2) * step; T(k, X, Y, { size, col: K.dim }); T(String(v), X + w / 2 - 14, Y, { size: size + 1, b: 1, align: 'right' }); }); }
  /** The guns that are not bolted on: yours in their crates, his for sale. */
  function _blueRack(ctx, { B, K, T, key, hot, cc }) {
    const sh = _ship, Q = PLAN.sale, all = gunCards(), L = gunPage(), n = L.length, held = all.filter(c => c.from === 'hold').length, pages = _gunPages(); B.field(ctx, Q, `GUNS — ${held} IN THE HOLD · ${all.length - held} FOR SALE`, { head: K.green, note: sh.cargo && pages < 2 ? `hold ${sh.cargo.usedCells()}/${sh.cargo.capacity} cells` : '' }); if (!n) T('No spare guns aboard, and none in stock here.', Q.x + Q.w / 2, Q.y + 120, { size: 12, col: K.dim, align: 'center' });
    if (pages > 1) { T(`${_plan.page + 1} / ${pages}`, Q.x + Q.w - 60, Q.y + 20, { size: 11, align: 'center' }); [['◀', -1, 112], ['▶', 1, 34]].forEach(([c, d, dx]) => key({ x: Q.x + Q.w - dx, y: Q.y + 6, w: 26, h: 20 }, c, '#4db8ff', true, { act: 'plPage', arg: d }, { size: 11 })); }
    L.forEach((c, i) => { const r = planSaleRect(i, Math.max(4, n)), def = WEAPON_DEFS[c.key] ?? {}, bay = gunBay(c.key), can = c.from === 'hold' || cc >= c.price, bw = (r.w - 24) / 2; ctx.fillStyle = hot(r) ? 'rgba(111,227,255,0.12)' : 'rgba(8,12,22,0.72)'; ctx.fillRect(r.x, r.y, r.w, r.h); ctx.strokeStyle = c.from === 'hold' ? K.green : K.faint; ctx.lineWidth = 1; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      _gunPic(ctx, c.key, { x: r.x + 8, y: r.y + 14, w: r.w - 16, h: 46 }); T(c.from === 'hold' ? `YOURS · ${c.it.w}x${c.it.h}` : 'FOR SALE', r.x + 8, r.y + 12, { size: 9, b: 1, col: c.from === 'hold' ? K.green : K.dim }); T(def.label ?? c.key, r.x + 10, r.y + 74, { size: 12, b: 1 }); _gunLines(ctx, def, r.x + 10, r.y + 91, r.w - 14, T, K, 9, 15); T(bay >= 0 ? `fits BAY ${bay + 1}` : 'no free bay for it', r.x + 10, r.y + 122, { size: 9, col: bay >= 0 ? K.green : K.gold });
      if (c.from === 'hold') { key({ x: r.x + 10, y: r.y + 133, w: bw, h: 24 }, bay >= 0 ? `FIT ${bay + 1}` : 'FULL', '#1aff8c', bay >= 0, { act: 'plUp', arg: { op: 'gunFit', it: c.it, slot: bay } }, { size: 11 }); key({ x: r.x + 14 + bw, y: r.y + 133, w: bw, h: 24 }, `SELL ${c.price}`, '#ff7c20', true, { act: 'plUp', arg: { op: 'gunSell', it: c.it } }, { size: 11 }); } else key({ x: r.x + 10, y: r.y + 133, w: r.w - 20, h: 24 }, can ? `BUY — ${c.price} CC` : `${c.price} CC — need more`, '#1aff8c', can, { act: 'plUp', arg: { op: 'gunBuy', idx: c.idx } }, { size: 12, icon: can ? 'cart' : 'padlock' }); });
  }

  function _drawPlans(ctx) {
    if (_blue()) { _drawBlue(ctx); return; }
    _zones = [];
    const sh = _ship, s = _st, cc = _purse();
    const box = (r, fill, line, kit = true) => { if (kit && line && _kpanel(ctx, r.x, r.y, r.w, r.h, line)) return; ctx.fillStyle = fill; ctx.fillRect(r.x, r.y, r.w, r.h); if (line) { ctx.strokeStyle = line; ctx.lineWidth = 1; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1); } };
    /* her rooms' pictures are her ART yard's (a Pegasus hull wears Aquarius rooms) — update318 */
    const yard = (typeof artYard === 'function') ? artYard(sh.layoutKey) : (typeof hullBuilder === 'function') ? hullBuilder(sh.layoutKey) : null;
    const art = (type) => (typeof moduleArt === 'function' ? moduleArt(type, yard) : null);
    /* the module whole — its machines on the wall, not the bare wall (update318) */
    const card = (type, img, x, y, w, h) => {
      ctx.save(); ctx.imageSmoothingEnabled = typeof moduleArtBig === 'function' && moduleArtBig(img);
      if (typeof drawModuleCard !== 'function' || !drawModuleCard(ctx, type, yard, x, y, w, h)) ctx.drawImage(img, x, y, w, h);
      ctx.restore();
    };
    const hot = (r) => r && Utils.pointInRect(Input.mouse.x, Input.mouse.y, r.x, r.y, r.w, r.h);
    const offers = planOffers();
    const offer = offers.find(o => o.key === _plan.offer) ?? null;
    if (_plan.offer && !offer) _plan.offer = null;

    // the dock bay behind, the title
    ctx.fillStyle = '#060a12'; ctx.fillRect(0, 0, W, H);
    const dbg = _portBg('drydock');                            // update371: the v62 drydock behind the plans
    if (dbg) { ctx.save(); ctx.imageSmoothingEnabled = true; ctx.drawImage(dbg, 0, 0, W, H); ctx.fillStyle = 'rgba(4,7,12,0.35)'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    else for (let x = 0; x < W; x += 80) { ctx.fillStyle = '#0e1828'; ctx.fillRect(x, 50, 8, 560); for (let y = 50; y < 610; y += 40) { ctx.fillStyle = '#0c1522'; ctx.fillRect(x, y, 80, 2); } }
    if (!_counterBand(ctx, 'drydock', 'DRYDOCK', `${String(s.name ?? '').toUpperCase()} — modules and the hull`, '#4db8ff')) {
    ctx.fillStyle = 'rgba(5,8,14,0.9)'; ctx.fillRect(0, 0, W, 50);
    ctx.fillStyle = '#4db8ff'; ctx.fillRect(0, 49, W, 1);
    _text(ctx, 'DRYDOCK', 24, 26, '#4db8ff', 20, 'left', 'bold');
    _text(ctx, `${String(s.name ?? '').toUpperCase()} — modules and the hull`, 24, 42, '#7a90a8', 11);
    _text(ctx, `${cc} CC`, 1250, 31, '#ffd700', 18, 'right', 'bold');
    }
    _drawTankStrip(ctx, sh, s, cc);

    // ── YOUR SHIP, roof off ──
    const S = PLAN.stage;
    box(S, 'rgba(8,12,22,0.82)', '#4db8ff44');
    _text(ctx, 'YOUR SHIP — PICK A MODULE', S.x + 14, S.y + 22, '#4db8ff', 12, 'left', 'bold');
    _text(ctx, offer ? `a green bay takes the ${offer.label}` : 'level pips under every module · gold = picked', S.x + S.w - 14, S.y + 22, offer ? '#1aff8c' : '#5f7893', 10, 'right');
    const f = _planFit();
    ctx.save();
    ctx.beginPath(); ctx.rect(S.x + 1, S.y + 30, S.w - 2, S.h - 50); ctx.clip();
    ctx.translate(f.ox, f.oy); ctx.scale(f.k, f.k);
    ctx.imageSmoothingEnabled = false;
    sh.moored = true;               // in the drydock: engines and shield off (update177)
    try { sh.draw(ctx); } catch (e) { /* a picture only */ }
    sh.moored = false;
    ctx.restore();
    const pulse = 0.5 + 0.5 * Math.sin(_t * 4);
    sh.rooms.forEach(room => {
      const r = planRoomRect(room.id), on = room.id === _plan.sel;
      if (room.type === 'empty') {
        if (offer) {
          ctx.fillStyle = `rgba(26,255,140,${0.10 + 0.14 * pulse})`; ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
          ctx.setLineDash([5, 4]); ctx.strokeStyle = '#1aff8c'; ctx.lineWidth = 2; ctx.strokeRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4); ctx.setLineDash([]);
          _text(ctx, 'INSTALL HERE', r.x + r.w / 2, r.y + r.h / 2 + 4, '#1aff8c', 12, 'center', 'bold');
        } else {
          ctx.setLineDash([4, 4]); ctx.strokeStyle = on ? '#ffd700' : '#5f7893'; ctx.lineWidth = on ? 2 : 1; ctx.strokeRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4); ctx.setLineDash([]);
          _text(ctx, 'EMPTY BAY', r.x + r.w / 2, r.y + r.h / 2 + 4, on ? '#ffd700' : '#7a90a8', 10, 'center', 'bold');
        }
      } else {
        const col = PLAN_COL[room.type] ?? '#4db8ff', L = planLevel(room), th = 22;
        ctx.fillStyle = 'rgba(4,6,12,0.86)'; ctx.fillRect(r.x + 3, r.y + r.h - th - 3, r.w - 6, th);
        ctx.fillStyle = col; ctx.fillRect(r.x + 3, r.y + r.h - th - 3, 2, th);
        let tag = PLAN_NAME[room.type] ?? room.type.toUpperCase();
        if (room.type === 'weapons') tag += ` ${sh.weaponRooms.indexOf(room) + 1}`;
        _text(ctx, tag, r.x + 9, r.y + r.h - th + 9, col, 9, 'left', 'bold');
        if (L) {
          const pw = Math.max(2, Math.min(8, (r.w - 18 - (L.m - 1) * 2) / L.m));
          for (let i = 0; i < L.m; i++) { ctx.fillStyle = i < L.l ? col : 'rgba(255,255,255,0.08)'; ctx.fillRect(r.x + 9 + i * (pw + 2), r.y + r.h - 11, pw, 4); }
          if (L.l >= L.m) _text(ctx, 'MAX', r.x + r.w - 8, r.y + r.h - th + 9, '#ffd700', 8, 'right', 'bold');
        }
        if (on) {
          ctx.strokeStyle = '#ffd700'; ctx.lineWidth = 3; ctx.strokeRect(r.x, r.y, r.w, r.h);
          ctx.strokeStyle = 'rgba(255,215,0,0.25)'; ctx.lineWidth = 8; ctx.strokeRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8);
        }
      }
      if (hot(r) && !on) { ctx.strokeStyle = 'rgba(232,244,255,0.7)'; ctx.lineWidth = 1; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1); }
    });
    const empties = sh.rooms.filter(r => r.type === 'empty').length;
    _text(ctx, `REACTOR ${sh.reactor.level} power · ${empties} empty bay${empties === 1 ? '' : 's'} · hull ${sh.hull}/${sh.hullMax}`, S.x + 14, S.y + S.h - 12, '#7a90a8', 10);

    // ── THE CARD ──
    const C = PLAN.card, selRoom = sh.getRoomById(_plan.sel);
    const wrap = (t, x, y, n, col, px = 11, lines = 3) => {
      /* in the game's colours (update277, C18): the same width, at most the same lines */
      if (typeof RichText !== 'undefined') {
        const L = RichText.layout(ctx, RichText.auto(String(t)), n * px * 0.56, { size: px, col, lineH: px + 5 });
        const cut = L.lines.length > lines, last = L.lines[lines - 1];
        if (cut && last) last.items.push({ t: '…', col, x: last.w + 1, w: px * 0.6 });      // said to go on, not broken off (update391)
        L.lines = L.lines.slice(0, lines);
        L.h = L.lines.length * L.lh;
        RichText.drawLayout(ctx, L, x, y - px);
        return y + L.h;
      }
      const words = String(t).split(' '); let line = '', used = 0;
      for (const w of words) {
        if ((line + w).length > n && line) { _text(ctx, line.trim(), x, y, col, px); y += px + 5; line = ''; if (++used >= lines) return y; }
        line += w + ' ';
      }
      if (line.trim()) { _text(ctx, line.trim(), x, y, col, px); y += px + 5; }
      return y;
    };
    const picture = (type) => {
      box({ x: C.x + 18, y: C.y + 48, w: C.w - 36, h: 150 }, '#05070d', '#1e2d4a', false);
      const img = art(type);
      if (img) { const aw = C.w - 52, ah = aw * img.height / img.width; card(type, img, C.x + 26, C.y + 56 + (134 - ah) / 2, aw, ah); }
    };
    if (offer) {
      const col = PLAN_COL[offer.type] ?? '#1aff8c', can = cc >= offer.cost;
      box(C, 'rgba(8,12,22,0.92)', col + '88'); _tab(ctx, C.x, C.y, col, C.h);
      _text(ctx, `NEW: ${offer.label.toUpperCase()}`, C.x + 18, C.y + 32, col, 18, 'left', 'bold');
      _text(ctx, 'LEVEL 1', C.x + C.w - 18, C.y + 32, '#e8f4ff', 13, 'right', 'bold');
      picture(offer.type);
      wrap(offer.line, C.x + 18, C.y + 224, 52, '#c8d8f0');
      _text(ctx, 'NEEDS', C.x + 18, C.y + 292, '#7a90a8', 10, 'left', 'bold');
      _text(ctx, empties ? 'an empty bay — click a green one on your ship' : 'an empty bay — and this hull has none', C.x + 78, C.y + 292, empties ? '#1aff8c' : '#ff5566', 11);
      _text(ctx, 'LEVELS', C.x + 18, C.y + 314, '#7a90a8', 10, 'left', 'bold');
      _text(ctx, `starts at 1 · up to ${offer.maxLevel}, upgraded here`, C.x + 78, C.y + 314, '#c8d8f0', 11);
      const oHead = !empties ? 'NO EMPTY BAY' : can ? `PICK A GREEN BAY  ·  ${offer.cost} CC` : `NEED ${offer.cost - cc} MORE CC`;
      if (_trimOn()) UIKit.button(ctx, PLAN_UP.x, PLAN_UP.y, PLAN_UP.w, PLAN_UP.h, oHead, { accent: '#1aff8c', on: can && !!empties, state: can && empties ? 'normal' : 'disabled', size: 15, icon: can && empties ? 'arrow' : 'padlock', sub: 'ESC puts the plans back' });
      else {
      box(PLAN_UP, 'rgba(26,255,140,0.10)', can && empties ? '#1aff8c' : '#3a3a4a', false);
      _text(ctx, !empties ? 'NO EMPTY BAY' : can ? `PICK A GREEN BAY  ·  ${offer.cost} CC` : `NEED ${offer.cost - cc} MORE CC`, PLAN_UP.x + PLAN_UP.w / 2, PLAN_UP.y + 23, can && empties ? '#1aff8c' : '#6a6a7a', 15, 'center', 'bold');
      _text(ctx, 'ESC puts the plans back', PLAN_UP.x + PLAN_UP.w / 2, PLAN_UP.y + 41, '#5f7893', 10, 'center');
      }
    } else if (selRoom && selRoom.type !== 'empty') {
      const col = PLAN_COL[selRoom.type] ?? '#4db8ff', L = planLevel(selRoom);
      const label = selRoom.type === 'reactor' ? 'Reactor' : (selRoom.system?.label ?? selRoom.type);
      box(C, 'rgba(8,12,22,0.92)', col + '88'); _tab(ctx, C.x, C.y, col, C.h);
      _text(ctx, label.toUpperCase(), C.x + 18, C.y + 32, col, 20, 'left', 'bold');
      _text(ctx, `LEVEL ${L.l} / ${L.m}`, C.x + C.w - 18, C.y + 32, '#e8f4ff', 13, 'right', 'bold');
      picture(selRoom.type);
      _text(ctx, 'LEVEL', C.x + 18, C.y + 222, '#7a90a8', 10, 'left', 'bold');
      const pw = Math.min(22, Math.floor((C.w - 96 - (L.m - 1) * 4) / L.m));
      for (let i = 0; i < L.m; i++) {
        const x = C.x + 78 + i * (pw + 4);
        if (i < L.l) { ctx.fillStyle = col; ctx.fillRect(x, C.y + 214, pw, 8); }
        else if (i === L.l) { ctx.fillStyle = col + (pulse > 0.5 ? '66' : '33'); ctx.fillRect(x, C.y + 214, pw, 8); ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, C.y + 214.5, pw - 1, 7); }
        else { ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(x, C.y + 214, pw, 8); }
      }
      const rows = planRows(selRoom);
      _text(ctx, 'NOW', C.x + 210, C.y + 248, '#5f7893', 9, 'center', 'bold');
      _text(ctx, 'NEXT', C.x + 320, C.y + 248, '#5f7893', 9, 'center', 'bold');
      rows.forEach((row, i) => {
        const y = C.y + 270 + i * 26;
        ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.02)' : 'rgba(255,255,255,0.04)'; ctx.fillRect(C.x + 18, y - 16, C.w - 36, 22);
        _text(ctx, row.k, C.x + 28, y, '#9fb4d0', 11, 'left', 'bold');
        _text(ctx, row.now, C.x + 210, y, '#c8d8f0', 13, 'center', 'bold');
        _text(ctx, '→', C.x + 265, y, row.next ? col : '#3a4a63', 13, 'center', 'bold');
        _text(ctx, row.next ?? '—', C.x + 320, y, row.next ? col : '#3a4a63', 13, 'center', 'bold');
      });
      let y = C.y + 274 + rows.length * 26;
      if (selRoom.type === 'weapons' || selRoom.type === 'artillery') {
        const gun = sh.weapons[sh.weaponRooms.indexOf(selRoom)];
        _text(ctx, gun ? `mounted: ${gun.label} · ${gun.powerCost} power` : selRoom.type === 'artillery' ? 'empty bay — takes a missile or torpedo launcher' : 'empty mount — the GUNSMITH sells guns', C.x + 18, y, gun ? '#ff7c20' : '#5f7893', 10);
        y += 16;
      }
      const desc = selRoom.type === 'reactor' ? 'Powers every module: 1 power per level. Hits knock out power.' : (selRoom.system?.def?.description ?? '');
      wrap(desc, C.x + 18, y, 56, '#7a90a8', 10, 2);
      const up = planUpgrade(selRoom);
      const can = up && !up.block;
      /* THE HANGAR: the bay's tier on the left, its FIGHTER on the right (update256) */
      const hangar = selRoom.type === 'hangar' && typeof Fighters !== 'undefined';
      const UPB = hangar ? { ...PLAN_UP, w: PLAN_UP.w / 2 - 4 } : PLAN_UP;
      const uh = can && hot(UPB);
      const uHead = up?.top ? 'MAX LEVEL' : can ? `${hangar ? 'BAY' : 'UPGRADE'}  ▶  ${up.cost} CC` : up?.block ?? '—', uSub = up?.top ? 'nothing more a yard can do' : can ? `${cc} CC → ${cc - up.cost} CC after` : `${up?.cost ?? 0} CC`;
      if (_trimOn()) UIKit.button(ctx, UPB.x, UPB.y, UPB.w, UPB.h, uHead, { accent: '#ffd700', main: !!can, state: !can ? 'disabled' : uh ? 'hover' : 'normal', size: hangar ? 13 : 16, icon: up?.top ? 'check' : can ? 'upgrade' : 'padlock', sub: uSub });      // the window's one bright key (update392)
      else {
      box(UPB, uh ? 'rgba(255,215,0,0.24)' : can ? 'rgba(255,215,0,0.14)' : 'rgba(10,10,16,0.8)', can ? '#ffd700' : '#3a3a4a', false);
      _text(ctx, up?.top ? 'MAX LEVEL' : can ? `${hangar ? 'BAY' : 'UPGRADE'}  ▶  ${up.cost} CC` : up?.block ?? '—', UPB.x + UPB.w / 2, UPB.y + 23, can ? '#ffd700' : '#6a6a7a', hangar ? 13 : 16, 'center', 'bold');
      _text(ctx, up?.top ? 'nothing more a yard can do' : can ? `${cc} CC → ${cc - up.cost} CC after` : `${up?.cost ?? 0} CC`, UPB.x + UPB.w / 2, UPB.y + 41, '#9a8a50', 10, 'center');
      }
      if (can) _zones.push({ act: 'plUp', arg: { op: up.op }, ...UPB });
      if (hangar) {
        const F = { ...PLAN_UP, x: PLAN_UP.x + PLAN_UP.w / 2 + 4, w: PLAN_UP.w / 2 - 4 }, fp = planFighter(selRoom);
        const fc = fp && !fp.block, fh = fc && hot(F);
        if (_trimOn()) UIKit.button(ctx, F.x, F.y, F.w, F.h, fp ? (fc ? `${fp.label}  ${fp.cost} CC` : fp.block) : '—', { accent: '#9fb8ff', state: !fc ? 'disabled' : fh ? 'hover' : 'normal', size: 12, sub: fp?.sub ?? '' });
        else {
        box(F, fh ? 'rgba(159,184,255,0.24)' : fc ? 'rgba(159,184,255,0.14)' : 'rgba(10,10,16,0.8)', fc ? '#9fb8ff' : '#3a3a4a', false);
        _text(ctx, fp ? (fc ? `${fp.label}  ${fp.cost} CC` : fp.block) : '—', F.x + F.w / 2, F.y + 23, fc ? '#cfe0ff' : '#6a6a7a', 12, 'center', 'bold');
        _text(ctx, fp?.sub ?? '', F.x + F.w / 2, F.y + 41, '#7a8ab0', 10, 'center');
        }
        if (fc) _zones.push({ act: 'plUp', arg: { op: fp.op }, ...F });
      }
    } else {
      box(C, 'rgba(8,12,22,0.92)', '#4db8ff44');
      _text(ctx, selRoom ? 'EMPTY BAY' : 'PICK A MODULE', C.x + 18, C.y + 32, '#7a90a8', 18, 'left', 'bold');
      picture('empty');
      wrap(selRoom ? 'Nothing fitted here. Pick a new module below, then click this bay to have it fitted.'
                   : 'Click any module on your ship to see what one more level gives.', C.x + 18, C.y + 226, 52, '#c8d8f0');
    }

    // ── NEW MODULES FOR SALE ──
    const B = PLAN.sale;
    box(B, 'rgba(8,12,22,0.88)', '#1aff8c44');
    _text(ctx, offers.length ? `NEW MODULES — ${offers.length} FOR SALE` : 'NEW MODULES', B.x + 14, B.y + 22, '#1aff8c', 12, 'left', 'bold');
    _text(ctx, offers.length ? 'pick one, then a green bay on your ship' : '', B.x + B.w - 14, B.y + 22, '#5f7893', 10, 'right');
    if (!offers.length) _text(ctx, 'Nothing new in stock here.', B.x + B.w / 2, B.y + 120, '#5a7090', 12, 'center');
    const n = Math.min(offers.length, 6);
    offers.slice(0, n).forEach((o, i) => {
      const r = planSaleRect(i, n), col = PLAN_COL[o.type] ?? '#1aff8c', sel = o.key === _plan.offer, can = cc >= o.cost;
      if (_trimOn()) UIKit.card(ctx, r.x, r.y, r.w, r.h, { accent: '#1aff8c', sel, hot: can && hot(r), locked: !can });
      else box(r, sel ? 'rgba(26,255,140,0.12)' : hot(r) && can ? 'rgba(26,40,60,0.95)' : 'rgba(14,20,34,0.95)', sel ? '#1aff8c' : '#1e2d4a');
      /* what it does in three lines, the card's whole width (update391: two were not enough — „tap to vanish for a few seconds, then”) */
      /* …and in four under the finish of update392, its picture a little lower: CARBONITE still broke off */
      const gild = _trimOn(), ph = gild ? 48 : 60;
      ctx.fillStyle = '#05070d'; ctx.fillRect(r.x + 8, r.y + 8, r.w - 16, ph);
      const img = art(o.type);
      if (img) { const ah = ph, aw = Math.min(r.w - 16, ah * img.width / img.height); card(o.type, img, r.x + (r.w - aw) / 2, r.y + 8, aw, aw * img.height / img.width); }
      _text(ctx, o.label.toUpperCase(), r.x + 10, r.y + (gild ? 71 : 84), col, 12, 'left', 'bold');
      wrap(o.line, r.x + 10, r.y + (gild ? 85 : 98), (r.w - 18) / 5.04, gild ? '#b4c4d8' : '#9fb4d0', 9, gild ? 4 : 3);
      const br = { x: r.x + 10, y: r.y + (gild ? 133 : 132), w: r.w - 20, h: gild ? 24 : 26 };
      if (_trimOn()) UIKit.button(ctx, br.x, br.y, br.w, br.h, sel ? 'PICKED' : can ? `BUY — ${o.cost} CC` : `${o.cost} CC — need more`, { accent: '#1aff8c', on: sel, state: !can ? 'disabled' : hot(r) ? 'hover' : 'normal', size: 12, icon: sel ? 'check' : can ? 'cart' : 'padlock' });
      else {
      box(br, sel ? 'rgba(26,255,140,0.25)' : can ? 'rgba(26,255,140,0.08)' : 'rgba(10,10,16,0.8)', can ? '#1aff8c' : '#3a3a4a', false);
      _text(ctx, sel ? '▶ PICKED' : can ? `BUY — ${o.cost} CC` : `${o.cost} CC — need more`, br.x + br.w / 2, br.y + 17, can ? '#1aff8c' : '#6a6a7a', 11, 'center', 'bold');
      }
      if (can) _zones.push({ act: 'plOffer', arg: o.key, ...r });
    });

    // ── the hull and its weld (update185: the drydock's repair, here), the reactor, BACK ──
    {
      const L = PLAN.ledger, hp = sh.hull ?? 0, max = sh.hullMax ?? 1, missing = max - hp;
      const col = hp < max * 0.34 ? '#ff2d44' : hp < max * 0.67 ? '#ffd700' : '#1aff8c';
      box(L, 'rgba(8,12,22,0.92)', '#4db8ff66');
      _text(ctx, 'HULL — REPAIR', L.x + 14, L.y + 22, '#4db8ff', 12, 'left', 'bold');
      _text(ctx, `${hp} / ${max}`, L.x + L.w - 14, L.y + 22, col, 13, 'right', 'bold');
      if (_trimOn()) UIKit.bar(ctx, L.x + 14, L.y + 27, L.w - 28, 18, hp / Math.max(1, max), { col, segments: Math.min(24, max) });
      else {
      ctx.fillStyle = '#0a1018'; ctx.fillRect(L.x + 14, L.y + 32, L.w - 28, 8);
      ctx.fillStyle = col; ctx.fillRect(L.x + 14, L.y + 32, (L.w - 28) * hp / Math.max(1, max), 8);
      }
      _text(ctx, missing ? `${missing} HP to weld · ${s.stock?.hullRepair ?? 0} HP of plate here · ${s.hullRepairCost(1)} CC a point`
                         : 'the hull is sound — nothing to weld', L.x + 14, L.y + 58, missing ? '#c8d8f0' : '#1aff8c', 10);
      const opts = weldOptions();
      opts.forEach((o, i) => _button(ctx, { x: L.x + 14 + i * 122, y: L.y + 70, w: 114, h: 34 }, `${o.label} — ${o.cost} CC`, true, '#1aff8c', { act: 'svc', arg: { key: 'weld', n: o.n } }));
      if (missing && !opts.length) _text(ctx, (s.stock?.hullRepair ?? 0) <= 0 ? 'This yard has no plate left.' : `You cannot pay for a point (${s.hullRepairCost(1)} CC).`, L.x + 14, L.y + 88, '#ff5566', 11);
      const broken = (sh.systems ?? []).filter(y => y.damagedLevels > 0);
      if (broken.length) _text(ctx, `damaged: ${broken.map(y => y.label).join(', ')} — crew fix these free`.slice(0, 62), L.x + 14, L.y + 128, '#ffd700', 9);
    }
    const rc = s.reactorCost(sh), rTop = sh.reactor.level >= sh.reactor.maxLevel;
    const rCan = !rTop && !s.refusal?.() && !!s.stock?.reactorUpgrade && cc >= rc;
    _button(ctx, PLAN.reactor, rTop ? 'REACTOR AT MAX' : `REACTOR +1 — ${rc} CC`, rCan, '#ffb020', { act: 'plReactor' });
    const bh = hot(BAR_BACK);
    if (!_kbutton(ctx, BAR_BACK, '◀ BACK', '#4db8ff')) {
      ctx.fillStyle = bh ? '#4db8ff28' : 'rgba(5,8,14,0.88)'; ctx.fillRect(BAR_BACK.x, BAR_BACK.y, BAR_BACK.w, BAR_BACK.h);
      ctx.strokeStyle = '#4db8ff'; ctx.lineWidth = 1; ctx.strokeRect(BAR_BACK.x + 0.5, BAR_BACK.y + 0.5, BAR_BACK.w, BAR_BACK.h);
      _text(ctx, '◀ BACK', BAR_BACK.x + BAR_BACK.w / 2, BAR_BACK.y + 27, '#4db8ff', 15, 'center');
    }
    _zones.push({ act: 'back', ...BAR_BACK });
    // the rooms last: a button over the stage is the button
    sh.rooms.forEach(room => _zones.push({ act: 'plRoom', arg: room.id, ...planRoomRect(room.id) }));
    ctx.textAlign = 'left';
  }

  /* ── Update ─────────────────────────────────────────────── */
  function update(dt) {
    if (!_st) return null;
    _t += dt;
    if (_view === 'bar') return _updateBar();
    if (_view === 'clinic' || _view === 'drydock') return _updateRoom();
    if (_view === 'plans') return _updatePlans();
    const mx = Input.mouse.x, my = Input.mouse.y;
    const open = openStalls();
    _hot = -1;
    STALLS.forEach((s, i) => {
      const r = stallRect(i);
      if (open.includes(s.key) && Utils.pointInRect(mx, my, r.x, r.y, r.w, r.h)) _hot = i;
    });
    if (_hot >= 0) Audio.hoverCue?.(`port:${STALLS[_hot].key}`);
    // the number keys go straight to a stall
    for (let i = 0; i < STALLS.length; i++) {
      if (Input.isPressed?.(`Digit${i + 1}`) && open.includes(STALLS[i].key)) return { act: 'stall', key: STALLS[i].key };
    }
    if (Input.isPressed?.('KeyI')) { _interior = !_interior; return null; }
    if (Input.mouse.leftPressed) {
      if (_hot >= 0) { Audio.sfx?.uiClick?.(); return { act: 'stall', key: STALLS[_hot].key }; }
      if (Utils.pointInRect(mx, my, INTERIOR.x, INTERIOR.y, INTERIOR.w, INTERIOR.h)) { Audio.sfx?.uiClick?.(); _interior = !_interior; return null; }
      if (canPour() && Utils.pointInRect(mx, my, POUR.x, POUR.y, POUR.w, POUR.h)) { Audio.sfx?.uiClick?.(); return { act: 'svc', key: 'pour', n: 1 }; }
      if (Utils.pointInRect(mx, my, DEPART.x, DEPART.y, DEPART.w, DEPART.h)) { Audio.sfx?.uiClick?.(); return { act: 'depart' }; }
    }
    return null;
  }

  /* ── Draw ───────────────────────────────────────────────── */
  const F = (px, w = '') => `${w} ${px}px Share Tech Mono, monospace`;
  function _text(ctx, t, x, y, col, px, align = 'left', w = '') {
    ctx.font = F(px, w); ctx.fillStyle = col; ctx.textAlign = align; ctx.fillText(t, x, y);
  }

  /** Your hull, moored at the boarding tube: its picture and roof,
   *  scaled into the window, its bow at the tube. */
  function _drawShipInWindow(ctx) {
    const sh = _ship;
    if (!sh) return;
    const art = sh.hullArt?.(), roof = sh.roofArt?.(), geom = sh.hullArtGeometry?.();
    const box = art?.geom?.box ?? geom?.box;
    if (!box) return;
    const s = Math.min(0.7, 560 / box.w, 190 / box.h);
    const w = box.w * s, h = box.h * s;
    const x = 618 - w, y = 182 - h / 2;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 28, W, 272); ctx.clip();
    if (art) {
      ctx.drawImage(art.img, x, y, w, h);
      if (roof) ctx.drawImage(roof.img, x, y, w, h);
    } else {
      // no picture: the plate in the hull's colour, the way the roof falls back
      ctx.translate(x - box.x * s, y - box.y * s); ctx.scale(s, s);
      ctx.fillStyle = sh.isPlayer ? '#2a4a70' : '#6a2a2a';
      (geom?.plate ?? []).concat(geom?.engines ?? [], geom?.prows ?? []).forEach(r => ctx.fillRect(r.x, r.y, r.w, r.h));
    }
    ctx.restore();
    // running lights, blinking
    const on = Math.sin(_t * 3) > 0;
    ctx.fillStyle = on ? '#1aff8c' : '#0a4a2a'; ctx.fillRect(x + 8, y + 10, 3, 3);
    ctx.fillStyle = on ? '#ff3a3a' : '#4a1010'; ctx.fillRect(x + 8, y + h - 13, 3, 3);
    const label = (typeof SHIP_CATALOG !== 'undefined' && SHIP_CATALOG[sh.layoutKey]?.label) || sh.layout?.label || 'YOUR SHIP';
    _text(ctx, `${String(label).toUpperCase()} — docked at gantry ${((_st?.seed ?? 0) % 7) + 1}`, x + w / 2, Math.min(296, y + h + 16), '#9fb4d0', 11, 'center');
  }

  /* THE PAINTED STALLS (update371, jj's GPT v62 `stall_<key>`): the stall's front over the row, the keeper in its dark
     middle. `STALL_ART.gap`: that middle, as parts of the picture (x0, y0, x1, y1). */
  const STALL_ART = { gap: [0.335, 0.34, 0.665, 0.71], face: 62 }, STALL3_GAP = [0.364, 0.399, 0.619, 0.629];
  function _stallArt(i) {
    if (!_kitOn() || typeof Assets === 'undefined') return null;
    const b3 = `stall3_${STALLS[i].key}`; if (Assets.has?.(b3)) { const q = Assets.get(b3); if (q?.width > 0) return q; }      // the booth built in 3D (update409, tools/blender/iso_stalls.py)
    const n = `stall_${STALLS[i].key}`;
    if (!Assets.has?.(n)) return null;
    const im = Assets.get(n);
    return im && im.width > 0 ? im : null;
  }
  /** Where the painted stall i is drawn: its width the stall's, its height its own. */
  function stallArtRect(i) {
    const r = stallRect(i), im = _stallArt(i);
    if (!im) return null;
    const h = Math.round(r.w * im.height / im.width);
    return { x: r.x, y: r.y, w: r.w, h };
  }
  function _drawVendor(ctx, i) {
    if (typeof CrewArt === 'undefined' || !CrewArt.portraitCanvas) return;
    const pc = CrewArt.portraitCanvas(vendor(i));
    if (!pc) return;
    const r = stallRect(i);
    const A = stallArtRect(i);
    if (A) {                                                   // the keeper in the painted stall's dark middle (update371)
      const three = _stallArt(i) === Assets.get(`stall3_${STALLS[i].key}`), [gx0, gy0, gx1, gy1] = three ? STALL3_GAP : STALL_ART.gap, gw = (gx1 - gx0) * A.w, gh = (gy1 - gy0) * A.h;
      const size = Math.round(Math.min(STALL_ART.face, gw - 4, gh - 4));
      ctx.save(); ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = STALLS[i].suit;
      ctx.fillRect(Math.round(A.x + (gx0 + gx1) / 2 * A.w - size * 0.42), Math.round(A.y + gy1 * A.h - 12), Math.round(size * 0.84), 12);
      const fx = Math.round(A.x + (gx0 + gx1) / 2 * A.w - size / 2), fy = Math.round(A.y + gy1 * A.h - size - 4);
      if (!(three && typeof IsoBase !== 'undefined' && IsoBase.on() && Iso.ashore(() => Iso.face(ctx, vendor(i), fx, fy, size)))) ctx.drawImage(pc, Math.round(A.x + (gx0 + gx1) / 2 * A.w - size / 2), Math.round(A.y + gy1 * A.h - size - 4), size, size);      // his face as the crew's are in 3D (update409)
      ctx.restore();
      return;
    }
    const size = 60;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    // shoulders in the trade's colours, then the face over them
    ctx.fillStyle = STALLS[i].suit;
    const up = STALL_DY - 24;              // the face clear of the trade's plate (update192)
    ctx.fillRect(r.x + r.w / 2 - 26, (SY + 80) * 2 + up, 52, 16);
    ctx.drawImage(pc, r.x + r.w / 2 - size / 2, (SY + 94) * 2 - size + up, size, size);
    ctx.restore();
  }

  /* ══ THE PORT'S BAND, ITS SIGNS AND ITS TALK IN THE GAME'S FINISH (update394, jj 27.12, on red: „SCIENCE”, the ship's numbers at the
     right, the stalls' names; „wyrównaj napisy sprzedawców, teraz są nierówno nad stoiskami”) ══ The band is the town's: the port's
     mark, its name in gold with its trade under it, its kind on a plate, a rail below; then what you came with — hull, He2, air, the
     hold — each its icon, its number and how full it is, and the purse as everywhere. Every sign is one plate, one size, hung on the
     middle of its stall; the trade under it has its key in a setting of its own. */
  const KIND = { military: { label: 'FLEET YARD', icon: 'shield' }, science: { label: 'SCIENCE POST', icon: 'reactor' }, general: { label: 'TRADE PORT', icon: 'cart' }, outpost: { label: 'OUTPOST', icon: 'pin' } };
  const SIGN = { w: 176, h: 25, dy: -4, icon: { drydock: 'repair', guns: 'weapon', qm: 'cargo', bar: 'coffee', clinic: 'medkit', broker: 'money' } };
  function shipGauges() {
    const sh = _ship, run = (typeof Save !== 'undefined') ? Save.getRun?.() : null, out = []; if (!sh) return out;
    const hf = sh.hull / Math.max(1, sh.hullMax);
    out.push({ icon: 'hull', label: 'HULL', v: `${sh.hull}/${sh.hullMax}`, f: hf, col: hf < 0.34 ? '#ff2d44' : hf < 0.67 ? '#ffd700' : '#1aff8c' });
    const tank = (k) => { try { const t = Tanks.of ? Tanks.of(sh, k) : null; return { l: Math.round(Tanks.litres(sh, k)), cap: Math.round(Tanks.capLitres?.(sh, k) ?? t?.cap ?? 0) }; } catch (e) { return null; } };
    const h = typeof Tanks !== 'undefined' ? tank('he2') : null, a = typeof Tanks !== 'undefined' ? tank('air') : null;
    if (h) out.push({ icon: 'he2', label: 'He2', v: `${h.l} L`, f: h.cap ? h.l / h.cap : null, col: '#ff6a78' });
    else out.push({ icon: 'he2', label: 'He2', v: `${sh.cargo ? sh.cargo.countOf('fuel') : run?.fuel ?? 0}`, f: null, col: '#ff6a78' });
    if (a) out.push({ icon: 'air', label: 'AIR', v: `${a.l} L`, f: a.cap ? a.l / a.cap : null, col: '#8fd4ff' });
    if (sh.cargo) out.push({ icon: 'cargo', label: 'HOLD', v: `${sh.cargo.usedCells()}/${sh.cargo.capacity}`, f: sh.cargo.usedCells() / Math.max(1, sh.cargo.capacity), col: '#ffb75c' });
    return out;
  }
  function _drawBand(ctx, col, line) { const k = KIND[_st.type] ?? KIND.general; drawHead(ctx, { col, line, icon: k.icon, label: k.label, name: _st.name ?? 'PORT', gauges: shipGauges() }); }
  /** The band over a port — and over a prison block (prisonview.js): the place's mark, its name in gold, a line, its kind on a plate; what you came with; the purse. */
  function drawHead(ctx, o) {
    const K = UIKit, T = K.text, { col, line } = o, k = o;
    ctx.fillStyle = 'rgba(5,7,14,0.86)'; ctx.fillRect(0, 0, W, 50); UITrim.rail(ctx, 0, 45, W);
    K.card(ctx, 18, 7, 34, 34, { accent: col }); K.icon(ctx, k.icon, 35, 24, 22, col);
    const name = String(o.name).toUpperCase();
    T(ctx, name, 64, 25, { size: 19, col: '#f6d88f', title: true }); T(ctx, line, 64, 40, { size: 11, col: '#a9b8cc' });
    ctx.font = `19px ${K.FONT.title}`; const nw = ctx.measureText(name)?.width ?? name.length * 13; ctx.font = `11px ${K.FONT.data}`; const lw = ctx.measureText(line)?.width ?? line.length * 6;
    K.titlePlate(ctx, Math.round(64 + Math.max(nw, lw) + 20), 10, k.label, { accent: col, size: 12, h: 26 });
    const G = o.gauges, GW = 122, x0 = 1130 - G.length * GW;
    G.forEach((g, i) => {
      const x = x0 + i * GW; K.icon(ctx, g.icon, x + 11, 22, 20, g.col);
      T(ctx, g.label, x + 27, 16, { size: 10, col: '#93a4bc' }); T(ctx, g.v, x + 27, 30, { size: 14, col: '#f2f6fc' });
      if (g.f != null) { ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(x + 27, 35, GW - 48, 4); ctx.fillStyle = g.col; ctx.fillRect(x + 27, 35, Math.round((GW - 48) * Math.max(0, Math.min(1, g.f))), 4); ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x + 27, 35, Math.round((GW - 48) * Math.max(0, Math.min(1, g.f))), 1); }
      if (i) { ctx.fillStyle = 'rgba(214,170,84,0.32)'; ctx.fillRect(x - 9, 11, 1, 27); }
    });
    _coins(ctx);
  }
  /** The purse as everywhere: its coins before it, green. */
  function _coins(ctx) {
    const K = UIKit, cc = `${_purse()} CC`; K.text(ctx, cc, W - 24, 31, { size: 19, col: '#1aff8c', align: 'right' });
    ctx.font = `19px ${K.FONT.data}`; K.icon(ctx, 'money', W - 24 - (ctx.measureText(cc)?.width ?? 60) - 15, 24, 19, '#1aff8c');
  }
  /** A counter's own band: the mark of its stall, its name, whose port it stands in, a rail, the purse. False: the old bar. */
  function _counterBand(ctx, key, name, line, col) {
    if (!KIT.head || !_trimOn()) return false;
    const K = UIKit;
    ctx.fillStyle = 'rgba(5,7,14,0.88)'; ctx.fillRect(0, 0, W, 50); UITrim.rail(ctx, 0, 45, W);
    K.card(ctx, 18, 7, 34, 34, { accent: col }); K.icon(ctx, SIGN.icon[key] ?? 'cart', 35, 24, 22, col);
    K.text(ctx, name, 64, 25, { size: 19, col: UITrim.ink(col), title: true }); K.text(ctx, line, 64, 40, { size: 11, col: '#a9b8cc' });
    _coins(ctx);
    return true;
  }
  /** Where the sign of the stall in the rectangle A hangs: every one the same, on the stall's own middle. */
  const signRect = (A) => ({ x: Math.round(A.x + A.w / 2 - SIGN.w / 2), y: A.y + SIGN.dy, w: SIGN.w, h: SIGN.h });
  function _drawSign(ctx, s, i, A, shut, hot) {
    const K = UIKit, S = signRect(A), foot = STALL_SRC.y + STALL_DY + STALL_H - 5, cx = A.x + A.w / 2, ink = shut ? '#8a94a8' : UITrim.ink(s.col);
    if (shut) { ctx.fillStyle = 'rgba(6,9,16,0.66)'; ctx.fillRect(A.x, A.y, A.w, A.h); K.namePlate(ctx, cx, Math.round(A.y + A.h * 0.52), 96, 'CLOSED', { size: 13, col: '#b9c4d4', h: 24 }); }
    else if (hot) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = K.rgba(s.col, 0.10); ctx.fillRect(A.x, A.y, A.w, A.h); ctx.restore();
      ctx.save(); ctx.shadowColor = s.col; ctx.shadowBlur = 12; ctx.strokeStyle = '#f0c869'; ctx.lineWidth = 2; ctx.strokeRect(A.x - 3, A.y + 5, A.w + 6, foot + 8 - A.y - 5); ctx.restore();      // its trade under it inside the frame
    }
    UITrim.plate(ctx, S.x, S.y, S.w, S.h, { accent: shut ? '#6a7488' : s.col });
    ctx.font = `12px ${K.FONT.title}`; const tw = ctx.measureText(s.name)?.width ?? s.name.length * 9, x0 = Math.round(cx - (tw + 21) / 2);
    K.icon(ctx, SIGN.icon[s.key], x0 + 8, S.y + S.h / 2, 16, ink); K.text(ctx, s.name, x0 + 21, S.y + S.h / 2 + 4.5, { size: 12, col: hot ? '#ffffff' : ink, title: true });
    ctx.font = `12px ${K.FONT.data}`; const sw = ctx.measureText(s.sub)?.width ?? s.sub.length * 6.5, fx = Math.round(cx - (sw + 22) / 2);
    K.keyBox(ctx, fx, foot - 13, 16, i + 1, shut ? '#6a7488' : '#e9c46a'); K.text(ctx, s.sub, fx + 23, foot, { size: 12, col: shut ? '#6a7488' : hot ? '#ffffff' : '#c3d0e2' });
  }
  /** The sign over a booth in the hall: its key, its icon, its name on one plate; its trade is said at the foot of the screen. */
  const boothSign = (r, w = 150) => ({ x: Math.round(Utils.clamp(r.x + r.w / 2 - w / 2, 4, W - w - 4)), y: Math.round(r.y - 21), w, h: 22 });
  const boothSignW = (ctx, name) => { ctx.font = `11.5px ${UIKit.FONT.title}`; return Math.round((ctx.measureText(name)?.width ?? name.length * 8.6) + 62); };
  function _boothSign(ctx, s, i, r, shut, hot) {
    const K = UIKit, ink = shut ? '#8a94a8' : UITrim.ink(s.col); ctx.font = `11.5px ${K.FONT.title}`; const S = boothSign(r, boothSignW(ctx, s.name));
    ctx.save(); if (hot) { ctx.shadowColor = s.col; ctx.shadowBlur = 12; } if (_trimOn()) UITrim.plate(ctx, S.x, S.y, S.w, S.h, { accent: shut ? '#6a7488' : s.col }); else { ctx.fillStyle = 'rgba(8,11,18,0.9)'; ctx.fillRect(S.x, S.y, S.w, S.h); } ctx.restore();
    K.keyBox(ctx, S.x + 8, S.y + 3.5, 15, i + 1, shut ? '#6a7488' : '#e9c46a'); K.icon(ctx, SIGN.icon[s.key], S.x + 34, S.y + S.h / 2, 15, ink); K.text(ctx, s.name, S.x + 46, S.y + S.h / 2 + 4.2, { size: 11.5, col: hot ? '#ffffff' : ink, title: true });
    if (shut) K.namePlate(ctx, r.x + r.w / 2, Math.round(r.y + r.h * 0.45), 84, 'CLOSED', { size: 12, col: '#b9c4d4', h: 22 });
  }
  /** The foot: what the stall under the pointer has, why the port is shut, or what the bar is saying. */
  function _drawTalk(ctx, hotLine, refused, label) {
    const K = UIKit, B = { x: 20, y: 662, w: 1060, h: 46 };
    const who = refused ? 'DOCK CLOSED' : hotLine ? hotLine.s.name : label ? 'THEY KNOW YOUR NAME' : 'THE CRATER', col = refused ? '#ff5566' : hotLine ? hotLine.s.col : label ? '#ffb020' : '#c06bff';
    const say = refused || (hotLine ? hotLine.line : label ? `${label} — every price at this port carries a +${Math.round((Commander.priceSurcharge?.() ?? 0) * 100)}% surcharge.` : `“${rumour()}”`);
    K.card(ctx, B.x, B.y, B.w, B.h, { accent: col });
    const ic = refused ? 'warning' : hotLine ? SIGN.icon[hotLine.s.key] : label ? 'warning' : 'coffee';
    K.icon(ctx, ic, B.x + 26, B.y + B.h / 2, 24, col);
    K.text(ctx, who, B.x + 48, B.y + 19, { size: 12, col: UITrim.ink(col), title: true });
    ctx.font = `13px ${K.FONT.data}`;
    if (typeof RichText !== 'undefined' && RichText.drawPlain) RichText.drawPlain(ctx, say, B.x + 48, B.y + 36, refused ? '#ffc0c6' : '#e8f0fb'); else K.text(ctx, say, B.x + 48, B.y + 36, { size: 13, col: '#e8f0fb' });
    if (hotLine && !refused) K.text(ctx, hotLine.s.key === 'qm' ? 'click — his counter: take a crate, put it in your hold' : 'click to go over', B.x + B.w - 16, B.y + 19, { size: 11, col: '#a9b8cc', align: 'right' });
  }

  function draw(ctx) {
    if (!_st) return;
    if (_view === 'bar') { _drawBar(ctx); return; }
    if (_view === 'clinic' || _view === 'drydock') { _drawRoom(ctx); return; }
    if (_view === 'plans') { _drawPlans(ctx); return; }
    _zones = [];
    if (!_scene || _scene.seed !== (_st.seed ?? 0)) _scene = _paint(_st.seed ?? 0, _st.type) || { seed: _st.seed ?? 0 };
    ctx.save();
    ctx.fillStyle = '#05070d'; ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = false;
    if (_scene.base) {
      // the promenade under the window, and the row of stalls — sign to the keeper's face (update192)
      ctx.drawImage(_scene.base, 0, 0, PW, PH, 0, 0, W, H);
      ctx.fillStyle = '#0b0e15'; ctx.fillRect(0, STALL_SRC.y + STALL_DY - 6, W, STALL_H + 12);
      ctx.drawImage(_scene.base, 0, STALL_SRC.y / 2, PW, STALL_SRC.h / 2, 0, STALL_SRC.y + STALL_DY, W, STALL_SRC.h);
    }
    /* THE PORT IS A HULL (update168): the window shows the station — its rooms
       are the stalls — with our ship at its gate (StationScene). The old
       painted window with the ship's picture is the fallback. */
    const openNow = openStalls(), pad = inHall() && IsoBase.port(ctx, _st, _ship, typeof DockArt !== 'undefined' && DockArt.phase && DockArt.PORT_SEQ?.on !== false ? DockArt.phase() : null, PAD, _interior, STALLS.map((q, i) => ({ who: vendor(i), shut: !openNow.includes(q.key), hot: i === _hot })));
    const hull = pad || typeof StationScene !== 'undefined'
      && StationScene.draw(ctx, _st, _ship, _hot >= 0 ? STALLS[_hot].key : null, _t, { interior: _interior });
    if (!hull) {
      _drawShipInWindow(ctx);
      ctx.imageSmoothingEnabled = false;
      if (_scene.frame) ctx.drawImage(_scene.frame, 0, 0, W, 320);
    }
    if (!pad) STALLS.forEach((s, i) => {                                 // update371: the painted fronts over the code-drawn row
      const A = stallArtRect(i);
      if (A) { ctx.save(); ctx.imageSmoothingEnabled = true; ctx.fillStyle = '#0b0e15'; ctx.fillRect(A.x - 2, A.y, A.w + 4, STALL_H); ctx.drawImage(_stallArt(i), A.x, A.y, A.w, A.h); ctx.restore(); }
    });
    if (!pad) STALLS.forEach((s, i) => _drawVendor(ctx, i));
    ctx.restore();
    if (hull) {
      const ih = Utils.pointInRect(Input.mouse.x, Input.mouse.y, INTERIOR.x, INTERIOR.y, INTERIOR.w, INTERIOR.h);
      if (_trimOn()) UIKit.button(ctx, INTERIOR.x, INTERIOR.y, INTERIOR.w, INTERIOR.h, _interior ? 'EXTERIOR  [I]' : 'OUR SHIP INSIDE  [I]', { accent: '#4db8ff', state: ih ? 'hover' : 'normal', size: 11, icon: 'interior' });
      else {
      ctx.fillStyle = ih ? 'rgba(77,184,255,0.25)' : 'rgba(5,8,14,0.82)'; ctx.fillRect(INTERIOR.x, INTERIOR.y, INTERIOR.w, INTERIOR.h);
      ctx.strokeStyle = '#4db8ff'; ctx.lineWidth = 1; ctx.strokeRect(INTERIOR.x + 0.5, INTERIOR.y + 0.5, INTERIOR.w - 1, INTERIOR.h - 1);
      _text(ctx, _interior ? '◉ EXTERIOR  [I]' : '◉ OUR SHIP INSIDE  [I]', INTERIOR.x + INTERIOR.w / 2, INTERIOR.y + 17, '#4db8ff', 11, 'center', 'bold');
      }
      _zones.push({ act: 'interior', ...INTERIOR });
      if (canPour()) {
        const h = Tanks.inHold(_ship), ph = Utils.pointInRect(Input.mouse.x, Input.mouse.y, POUR.x, POUR.y, POUR.w, POUR.h);
        const gild = _trimOn();
        if (!gild) {
        ctx.fillStyle = ph ? 'rgba(26,255,140,0.25)' : 'rgba(5,8,14,0.85)'; ctx.fillRect(POUR.x, POUR.y, POUR.w, POUR.h);
        ctx.strokeStyle = '#1aff8c'; ctx.lineWidth = 1; ctx.strokeRect(POUR.x + 0.5, POUR.y + 0.5, POUR.w - 1, POUR.h - 1);
        }
        const L = (typeof TANKS !== 'undefined' ? TANKS.HE2_L : 10);
        const what = [h.he2 ? `He2 ${h.he2 * L} L` : '', h.air ? `AIR ${Math.round(h.air)} L` : ''].filter(Boolean).join(' · ');
        if (gild) UIKit.button(ctx, POUR.x, POUR.y, POUR.w, POUR.h, 'FILL TANKS FROM HOLD — FREE', { accent: '#1aff8c', state: ph ? 'hover' : 'normal', size: 12, sub: `in the hold: ${what}` });
        else {
        _text(ctx, 'FILL TANKS FROM HOLD — FREE', POUR.x + POUR.w / 2, POUR.y + 14, '#1aff8c', 11, 'center', 'bold');
        _text(ctx, `in the hold: ${what}`, POUR.x + POUR.w / 2, POUR.y + 27, '#9fe8c0', 9, 'center');
        }
        _zones.push({ act: 'pour', ...POUR });
      }
    }

    const port = { military: '#ff5566', science: '#4dd8ff', general: '#1aff8c', outpost: '#ffb020' }[_st.type] || '#1aff8c';
    const LINES = {
      military: 'Fleet yard — heavier guns, plating on tap.',
      science:  'Research post — modules and odd tech.',
      general:  'Trade hub — a bit of everything, fair prices.',
      outpost:  'Frontier outpost — thin stock, cheap fuel.',
    };
    // ── the bar at the top ──
    const gilt = KIT.head && _trimOn();
    if (gilt) _drawBand(ctx, port, LINES[_st.type] || LINES.general);
    else {
    ctx.fillStyle = 'rgba(5,8,14,0.82)'; ctx.fillRect(0, 0, W, 50);
    ctx.fillStyle = port; ctx.fillRect(0, 49, W, 1);
    ctx.strokeStyle = port; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(36, 25, 15, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(36, 13); ctx.lineTo(36, 37); ctx.moveTo(24, 25); ctx.lineTo(48, 25); ctx.stroke();
    _text(ctx, String(_st.name ?? 'PORT').toUpperCase(), 64, 24, '#e8f4ff', 20, 'left', 'bold');
    _text(ctx, LINES[_st.type] || LINES.general, 64, 42, '#7a90a8', 11);
    const badgeX = 64 + Math.max(220, String(_st.name ?? '').length * 13 + 24);
    ctx.lineWidth = 1; ctx.strokeStyle = port; ctx.strokeRect(badgeX + 0.5, 12.5, 92, 22);
    _text(ctx, String(_st.type ?? 'general').toUpperCase(), badgeX + 46, 28, port, 12, 'center');
    const sh = _ship, run = (typeof Save !== 'undefined') ? Save.getRun?.() : null;
    if (sh) {
      const hc = sh.hull < sh.hullMax * 0.34 ? '#ff2d44' : sh.hull < sh.hullMax * 0.67 ? '#ffd700' : '#1aff8c';
      _text(ctx, `HULL ${sh.hull}/${sh.hullMax}`, 820, 30, hc, 13);
      // the He2 TANK (update191/192), litres; the cells in the hold are counted in the drydock
      const he2 = (typeof Tanks !== 'undefined') ? `${Math.round(Tanks.litres(sh, 'he2'))}L` : `${sh.cargo ? sh.cargo.countOf('fuel') : run?.fuel ?? 0}`;
      _text(ctx, `He2 ${he2}`, 935, 30, '#ff5566', 13);
      if (sh.cargo) _text(ctx, `HOLD ${sh.cargo.usedCells()}/${sh.cargo.capacity}`, 1020, 30, '#4db8ff', 13);
    }
    _text(ctx, `${run?.scrap ?? 0} CC`, 1250, 31, '#ffd700', 18, 'right', 'bold');
    }

    // ── the stalls: names on the signs, trades on the counters ──
    const open = openStalls();
    STALLS.forEach((s, i) => {
      const r = stallRect(i), shut = !open.includes(s.key), hot = i === _hot;
      if (pad) { _boothSign(ctx, s, i, r, shut, hot); if (!shut) _zones.push({ act: 'stall', arg: s.key, ...r }); return; }
      if (gilt && stallArtRect(i)) { _drawSign(ctx, s, i, stallArtRect(i), shut, hot); if (!shut) _zones.push({ act: 'stall', arg: s.key, ...r }); return; }      // update394
      if (stallArtRect(i)) {                                   // update371: a dark plate under the name, over the painted awning
        ctx.font = `bold ${s.name.length > 11 ? 12 : 14}px monospace`;
        const tw = ctx.measureText(s.name).width + 18, cx = r.x + r.w / 2 + 10, ny = SY * 2 + 6 + STALL_DY;
        ctx.fillStyle = 'rgba(6,9,15,0.86)'; ctx.fillRect(Math.round(cx - tw / 2), ny - 13, Math.round(tw), 18);
        ctx.fillStyle = shut ? '#4a5568' : s.col; ctx.fillRect(Math.round(cx - tw / 2), ny + 4, Math.round(tw), 1);
      }
      _text(ctx, s.name, r.x + r.w / 2 + 10, SY * 2 + 6 + STALL_DY, shut ? '#4a5568' : s.col, s.name.length > 11 ? 12 : 14, 'center', 'bold');
      // its trade, on a plate across the keeper's chest (the counter is cut off now)
      ctx.fillStyle = 'rgba(8,11,18,0.88)'; ctx.fillRect(r.x + 6, r.y + r.h - 18, r.w - 12, 16);
      _text(ctx, `${i + 1} · ${s.sub}`, r.x + r.w / 2, r.y + r.h - 6, shut ? '#4a5568' : '#b8c8dc', 10, 'center');
      if (shut) {
        // the shutter is down
        const sy0 = (SY + 20) * 2 + STALL_DY, sh0 = r.y + r.h - 20 - sy0;
        ctx.fillStyle = 'rgba(30,34,44,0.92)'; ctx.fillRect(r.x + 4, sy0, r.w - 8, sh0);
        ctx.fillStyle = 'rgba(60,66,80,0.9)';
        for (let y = sy0; y < sy0 + sh0; y += 8) ctx.fillRect(r.x + 4, y, r.w - 8, 2);
        _text(ctx, 'CLOSED', r.x + r.w / 2, sy0 + sh0 / 2 + 4, '#8a94a8', 13, 'center', 'bold');
        return;
      }
      if (hot) {
        ctx.strokeStyle = s.col; ctx.lineWidth = 2;
        ctx.strokeRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2);
        ctx.fillStyle = s.col + '18'; ctx.fillRect(r.x, r.y, r.w, r.h);
      }
      _zones.push({ act: 'stall', arg: s.key, ...r });
    });

    // ── what the stall under the pointer has today: in the foot of the screen (update168),
    //    where the bar's talk is — the window above is the station now, and its rooms light up ──
    const hotLine = _hot >= 0 ? { s: STALLS[_hot], line: stallLine(STALLS[_hot].key) } : null;

    // ── the bottom line: what the bar is saying, or why the port is shut ──
    const refused = _st.refusal?.();
    const label = (typeof Commander !== 'undefined' && Commander.reputationLabel) ? Commander.reputationLabel() : null;
    if (gilt) _drawTalk(ctx, hotLine, refused, label);
    else ctx.fillStyle = 'rgba(5,8,14,0.88)', ctx.fillRect(20, 664, 1060, 42);
    if (gilt) { /* said in the finish (update394) */ }
    else if (hotLine && !refused) {
      ctx.strokeStyle = hotLine.s.col; ctx.lineWidth = 1; ctx.strokeRect(20.5, 664.5, 1060, 42);
      _text(ctx, `${hotLine.s.name}:`, 34, 682, hotLine.s.col, 11, 'left', 'bold');
      if (typeof RichText !== 'undefined') { ctx.font = '11px Share Tech Mono, monospace'; RichText.drawPlain(ctx, hotLine.line, 34, 698, '#e8f4ff'); }   // update277
      else _text(ctx, hotLine.line, 34, 698, '#e8f4ff', 11);
      _text(ctx, hotLine.s.key === 'qm' ? 'click — his counter: take a crate, put it in your hold' : 'click to go over', 1066, 682, hotLine.s.col, 10, 'right');
    } else if (refused) {
      ctx.strokeStyle = '#ff2d44'; ctx.lineWidth = 1; ctx.strokeRect(20.5, 664.5, 1060, 42);
      _text(ctx, 'DOCK CLOSED', 34, 682, '#ff2d44', 11, 'left', 'bold');
      _text(ctx, refused, 34, 698, '#ffb0b8', 11);
    } else {
      const col = label ? '#ffb020' : '#c06bff';
      ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.strokeRect(20.5, 664.5, 1060, 42);
      if (label) {
        _text(ctx, `${label} — every price at this port carries a +${Math.round((Commander.priceSurcharge?.() ?? 0) * 100)}% surcharge.`, 34, 682, '#ffb020', 11, 'left', 'bold');
      } else {
        _text(ctx, 'THE CRATER:', 34, 682, '#c06bff', 11, 'left', 'bold');
      }
      _text(ctx, `"${rumour()}"`, 34, 698, '#c8d8f0', 11);
    }
    const dh = Utils.pointInRect(Input.mouse.x, Input.mouse.y, DEPART.x, DEPART.y, DEPART.w, DEPART.h);
    const off = typeof DockArt !== 'undefined' && DockArt.departing?.();      // she is lifting off (update205)
    if (!_kbutton(ctx, DEPART, off ? 'CASTING OFF…' : 'DEPART ▶', '#ff7c20', true, { main: true, on: !!off })) {
      ctx.fillStyle = dh || off ? 'rgba(255,124,32,0.16)' : 'rgba(5,8,14,0.88)'; ctx.fillRect(DEPART.x, DEPART.y, DEPART.w, DEPART.h);
      ctx.strokeStyle = '#ff7c20'; ctx.lineWidth = 1; ctx.strokeRect(DEPART.x + 0.5, DEPART.y + 0.5, DEPART.w, DEPART.h);
      _text(ctx, off ? 'CASTING OFF…' : 'DEPART ▶', DEPART.x + DEPART.w / 2, DEPART.y + 27, '#ff7c20', 15, 'center');
    }
    _zones.push({ act: 'depart', ...DEPART });
    ctx.textAlign = 'left';
  }

  return {
    KIT, SIGN, signRect, shipGauges, drawHead, trimmed: () => KIT.head && _trimOn(), STALL_ART, stallArtRect, STALLS, open, close, isOpen, update, draw, openStalls, stallLine, stallRect, inHall, boothSign, boothSignW, vendor, rumour,
    INTERIOR, interior: () => _interior, POUR, canPour,
    todayPrices, drawKeeper, drawLedger, mountRows, openGuns, gunCards, gunPage, gunBay,
    openBar, closeBar, view, rumours, boothRect, hireRect, hireBlock,
    BARMAN_PANEL,
    openRoom, patientRows, clinicServices, weldOptions,
    /** The drydock's module yard (update151). */
    tankStripRects,
    openPlans, planDone, planState, planOffers, planLevel, planRows, planUpgrade, planRoomRect, weldKey, planRects, planSaleRect,
    /** For tests: what can be clicked, and where. */
    _zonesFor: (act) => _zones.filter(z => z.act === act),
    _state: () => ({ station: _st, ship: _ship, hot: _hot }),
  };
})();

if (typeof window !== 'undefined') window.PortView = PortView;
